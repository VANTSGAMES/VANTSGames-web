// VANTS · Cliente Central IGDB API v4 (OAuth2 + Rate Limit + Retry 401/429 + Caché D1)
// -------------------------------------------------------------------------------------
// Regla de seguridad: IGDB_CLIENT_ID e IGDB_CLIENT_SECRET SOLO viven en este Worker
// (Cloudflare Secrets / .dev.vars local). Ningún cliente llama directo a api.igdb.com.

const TWITCH_OAUTH_URL = 'https://id.twitch.tv/oauth2/token';
const IGDB_API_BASE = 'https://api.igdb.com/v4';
const IGDB_IMAGE_BASE = 'https://images.igdb.com/igdb/image/upload';

const ALLOWED_IMAGE_SIZES = new Set(['t_thumb', 't_cover_big', 't_720p', 't_1080p']);
const DEFAULT_CACHE_TTL_SEC = 7 * 24 * 60 * 60; // 7 días
const TOKEN_KV_KEY = 'igdb:oauth:token';
const TOKEN_STATE_KEY = 'igdb_oauth_token';

// Circuito oficial de juegos VANTS para sincronización inicial / periódica
export const VANTS_CIRCUIT_GAMES = [
  'VALORANT',
  'Counter-Strike 2',
  'Fortnite',
  'EA Sports FC 25',
  'Super Smash Bros. Ultimate',
  'Call of Duty: Warzone',
  'Garena Free Fire',
  'League of Legends',
  'League of Legends: Wild Rift',
  'Mobile Legends: Bang Bang',
  'Clash Royale',
];

// Control de rate limit en el isolate: máx. 4 req/s y máx. 8 concurrentes
const MAX_CONCURRENT = 8;
const MIN_INTERVAL_MS = 260; // ~3.84 req/s (< 4 req/s límite oficial IGDB)
let activeRequests = 0;
let lastRequestAt = 0;
const waitQueue = [];

let memToken = null; // { access_token, expires_at }

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function acquireSlot() {
  while (activeRequests >= MAX_CONCURRENT) {
    await new Promise((resolve) => waitQueue.push(resolve));
  }
  activeRequests += 1;
  const now = Date.now();
  const waitMs = Math.max(0, lastRequestAt + MIN_INTERVAL_MS - now);
  lastRequestAt = now + waitMs;
  if (waitMs > 0) await sleep(waitMs);
}

function releaseSlot() {
  activeRequests = Math.max(0, activeRequests - 1);
  const next = waitQueue.shift();
  if (next) next();
}

export function igdbImageUrl(imageId, size = 't_cover_big') {
  if (!imageId) return null;
  const cleanId = String(imageId).replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanId) return null;
  const safeSize = ALLOWED_IMAGE_SIZES.has(size) ? size : 't_cover_big';
  return `${IGDB_IMAGE_BASE}/${safeSize}/${cleanId}.jpg`;
}

export function sanitizeApicalypseString(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/[\r\n;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

function parseJsonArray(val) {
  if (Array.isArray(val)) return val;
  if (!val) return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function normalizeIgdbGame(raw, coverSize = 't_cover_big') {
  const coverImageId = raw.cover_image_id || (raw.cover && raw.cover.image_id) || null;
  const bannerImageId =
    (Array.isArray(raw.artworks) && raw.artworks[0] && raw.artworks[0].image_id) ||
    (Array.isArray(raw.screenshots) && raw.screenshots[0] && raw.screenshots[0].image_id) ||
    coverImageId;

  const coverUrl = coverImageId ? igdbImageUrl(coverImageId, coverSize) : (raw.cover_url || null);
  const thumbUrl = coverImageId ? igdbImageUrl(coverImageId, 't_thumb') : coverUrl;
  const bannerUrl =
    raw.banner_url ||
    (bannerImageId ? igdbImageUrl(bannerImageId, 't_1080p') : null) ||
    coverUrl;

  const platforms = raw.platforms_json
    ? parseJsonArray(raw.platforms_json)
    : Array.isArray(raw.platforms)
      ? raw.platforms.map((p) => (typeof p === 'string' ? p : p && (p.abbreviation || p.name))).filter(Boolean)
      : [];

  const genres = raw.genres_json
    ? parseJsonArray(raw.genres_json)
    : Array.isArray(raw.genres)
      ? raw.genres.map((g) => (typeof g === 'string' ? g : g && g.name)).filter(Boolean)
      : [];

  const id = Number(raw.igdb_id ?? raw.id);
  return {
    igdb_id: id,
    name: String(raw.name || ''),
    slug: String(raw.slug || ''),
    cover_image_id: coverImageId,
    cover_url: coverUrl,
    thumb_url: thumbUrl,
    banner_url: bannerUrl,
    platforms,
    genres,
    first_release_date: raw.first_release_date != null ? Number(raw.first_release_date) : null,
    updated_at: Number(raw.updated_at || Math.floor(Date.now() / 1000)),
  };
}

// ---------------------------------------------------------------- OAuth2 Token (KV + D1 + mem)
async function loadCachedToken(env) {
  const nowSec = Math.floor(Date.now() / 1000);
  if (memToken && memToken.expires_at > nowSec + 300) {
    return memToken.access_token;
  }
  if (env.CLIPS_KV) {
    try {
      const raw = await env.CLIPS_KV.get(TOKEN_KV_KEY, 'json');
      if (raw && raw.access_token && Number(raw.expires_at) > nowSec + 300) {
        memToken = { access_token: raw.access_token, expires_at: Number(raw.expires_at) };
        return memToken.access_token;
      }
    } catch { /* fallback a D1 */ }
  }
  if (env.DB) {
    try {
      const row = await env.DB.prepare('SELECT valor FROM integ_estado WHERE clave = ?').bind(TOKEN_STATE_KEY).first();
      if (row && row.valor) {
        const parsed = JSON.parse(row.valor);
        if (parsed.access_token && Number(parsed.expires_at) > nowSec + 300) {
          memToken = { access_token: parsed.access_token, expires_at: Number(parsed.expires_at) };
          return memToken.access_token;
        }
      }
    } catch { /* ignorar */ }
  }
  return null;
}

async function saveCachedToken(env, token, expiresIn) {
  const ttl = Math.max(60, Number(expiresIn || 3600) - 300);
  const expiresAt = Math.floor(Date.now() / 1000) + ttl + 300;
  memToken = { access_token: token, expires_at: expiresAt };
  const payload = JSON.stringify(memToken);

  if (env.CLIPS_KV) {
    await env.CLIPS_KV.put(TOKEN_KV_KEY, payload, { expirationTtl: ttl }).catch(() => null);
  }
  if (env.DB) {
    await env.DB.prepare(
      'INSERT INTO integ_estado (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor',
    ).bind(TOKEN_STATE_KEY, payload).run().catch(() => null);
  }
}

async function invalidateCachedToken(env) {
  memToken = null;
  if (env.CLIPS_KV) {
    await env.CLIPS_KV.delete(TOKEN_KV_KEY).catch(() => null);
  }
  if (env.DB) {
    await env.DB.prepare('DELETE FROM integ_estado WHERE clave = ?').bind(TOKEN_STATE_KEY).run().catch(() => null);
  }
}

export async function getIgdbAccessToken(env, forceRefresh = false) {
  if (!env.IGDB_CLIENT_ID || !env.IGDB_CLIENT_SECRET) {
    throw new Error('igdb_credentials_missing');
  }
  if (!forceRefresh) {
    const cached = await loadCachedToken(env);
    if (cached) return cached;
  }
  const params = new URLSearchParams({
    client_id: env.IGDB_CLIENT_ID,
    client_secret: env.IGDB_CLIENT_SECRET,
    grant_type: 'client_credentials',
  });
  const res = await fetch(`${TWITCH_OAUTH_URL}?${params.toString()}`, { method: 'POST' });
  if (!res.ok) {
    throw new Error(`igdb_oauth_http_${res.status}`);
  }
  const data = await res.json();
  if (!data || !data.access_token) {
    throw new Error('igdb_oauth_invalid_response');
  }
  await saveCachedToken(env, data.access_token, data.expires_in);
  return data.access_token;
}

// ---------------------------------------------------------------- Cliente IGDB v4 con retry 401/429
export async function igdbQuery(env, endpoint, apicalypseBody, maxRetries = 3) {
  let token = await getIgdbAccessToken(env, false);
  let refreshedOn401 = false;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    await acquireSlot();
    let res;
    try {
      res = await fetch(`${IGDB_API_BASE}/${endpoint.replace(/^\/+/, '')}`, {
        method: 'POST',
        headers: {
          'Client-ID': env.IGDB_CLIENT_ID,
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'Content-Type': 'text/plain',
        },
        body: apicalypseBody,
      });
    } finally {
      releaseSlot();
    }

    if (res.ok) {
      return res.json();
    }

    if (res.status === 401 && !refreshedOn401) {
      refreshedOn401 = true;
      await invalidateCachedToken(env);
      token = await getIgdbAccessToken(env, true);
      continue;
    }

    if (res.status === 429 && attempt < maxRetries) {
      const retryAfter = Number(res.headers.get('retry-after'));
      const backoffMs = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 4000)
        : 350 * (2 ** attempt);
      await sleep(backoffMs);
      continue;
    }

    throw new Error(`igdb_api_http_${res.status}`);
  }
  throw new Error('igdb_api_retries_exhausted');
}

// ---------------------------------------------------------------- D1 Cache helpers
function cacheTtlSec(env) {
  const n = Number(env.IGDB_CACHE_TTL_SEC);
  return Number.isFinite(n) && n >= 60 ? n : DEFAULT_CACHE_TTL_SEC;
}

async function upsertGamesD1(env, games) {
  if (!env.DB || !Array.isArray(games) || !games.length) return;
  const nowSec = Math.floor(Date.now() / 1000);
  const stmts = games.map((g) => {
    const norm = normalizeIgdbGame(g, 't_cover_big');
    return env.DB.prepare(`
      INSERT INTO igdb_games_cache (
        igdb_id, name, slug, cover_image_id, cover_url, banner_url,
        platforms_json, genres_json, first_release_date, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(igdb_id) DO UPDATE SET
        name = excluded.name,
        slug = excluded.slug,
        cover_image_id = excluded.cover_image_id,
        cover_url = excluded.cover_url,
        banner_url = excluded.banner_url,
        platforms_json = excluded.platforms_json,
        genres_json = excluded.genres_json,
        first_release_date = excluded.first_release_date,
        updated_at = excluded.updated_at
    `).bind(
      norm.igdb_id,
      norm.name,
      norm.slug,
      norm.cover_image_id,
      norm.cover_url,
      norm.banner_url,
      JSON.stringify(norm.platforms),
      JSON.stringify(norm.genres),
      norm.first_release_date,
      nowSec,
    );
  });
  await env.DB.batch(stmts);
}

async function searchD1(env, q, limit, coverSize) {
  if (!env.DB) return [];
  const minUpdated = Math.floor(Date.now() / 1000) - cacheTtlSec(env);
  const like = `%${q.toLowerCase()}%`;
  const rs = await env.DB.prepare(`
    SELECT igdb_id, name, slug, cover_image_id, cover_url, banner_url,
           platforms_json, genres_json, first_release_date, updated_at
    FROM igdb_games_cache
    WHERE updated_at >= ? AND (lower(name) LIKE ? OR lower(slug) LIKE ?)
    ORDER BY CASE WHEN lower(name) = ? THEN 0 WHEN lower(name) LIKE ? THEN 1 ELSE 2 END, updated_at DESC
    LIMIT ?
  `).bind(minUpdated, like, like, q.toLowerCase(), `${q.toLowerCase()}%`, limit).all();
  return (rs.results || []).map((row) => normalizeIgdbGame(row, coverSize));
}

async function getGameByIdD1(env, id, coverSize) {
  if (!env.DB) return null;
  const minUpdated = Math.floor(Date.now() / 1000) - cacheTtlSec(env);
  const row = await env.DB.prepare(`
    SELECT igdb_id, name, slug, cover_image_id, cover_url, banner_url,
           platforms_json, genres_json, first_release_date, updated_at
    FROM igdb_games_cache
    WHERE igdb_id = ? AND updated_at >= ?
  `).bind(id, minUpdated).first();
  return row ? normalizeIgdbGame(row, coverSize) : null;
}

const IGDB_FIELDS = 'fields id,name,slug,cover.image_id,artworks.image_id,screenshots.image_id,platforms.name,platforms.abbreviation,genres.name,first_release_date;';

async function fetchGamesFromIgdbByQuery(env, q, limit, coverSize) {
  const safeQ = sanitizeApicalypseString(q);
  const fetchLimit = Math.min(50, Math.max(limit * 4, 15));
  const body = `${IGDB_FIELDS} search "${safeQ}"; where version_parent = null & parent_game = null & cover != null; limit ${fetchLimit};`;
  let rows = await igdbQuery(env, 'games', body);
  if (!Array.isArray(rows) || !rows.length) {
    rows = await igdbQuery(env, 'games', `${IGDB_FIELDS} search "${safeQ}"; limit ${fetchLimit};`);
  }
  const needle = q.trim().toLowerCase();
  const ranked = [...(rows || [])].sort((a, b) => {
    const an = String(a.name || '').toLowerCase();
    const bn = String(b.name || '').toLowerCase();
    const score = (n) => (n === needle ? 0 : n.startsWith(needle) ? 1 : n.includes(needle) ? 2 : 3);
    const diff = score(an) - score(bn);
    return diff !== 0 ? diff : an.length - bn.length;
  }).slice(0, limit);

  const normalized = ranked.map((r) => normalizeIgdbGame(r, coverSize));
  await upsertGamesD1(env, ranked);
  return normalized;
}

async function fetchGameFromIgdbById(env, id, coverSize) {
  const rows = await igdbQuery(env, 'games', `${IGDB_FIELDS} where id = ${id}; limit 1;`);
  if (!Array.isArray(rows) || !rows.length) return null;
  await upsertGamesD1(env, rows);
  return normalizeIgdbGame(rows[0], coverSize);
}

// ---------------------------------------------------------------- Rutas HTTP centralizadas
export async function rutasIgdb(req, env, url, p, m, { json }) {
  // 1) GET /api/igdb/search?q=<query>&limit=10&size=t_cover_big
  if (p === '/api/igdb/search' && m === 'GET') {
    const q = String(url.searchParams.get('q') || '').trim();
    if (q.length < 2) {
      return json({ ok: false, error: 'query_demasiado_corta' }, 400);
    }
    const limit = Math.min(20, Math.max(1, Number(url.searchParams.get('limit') || 10) || 10));
    const size = url.searchParams.get('size') || 't_cover_big';
    const forceRefresh = url.searchParams.get('refresh') === '1';

    if (!forceRefresh) {
      const cached = await searchD1(env, q, limit, size);
      if (cached.length > 0) {
        return json({ ok: true, source: 'd1', count: cached.length, games: cached }, 200, {
          'Cache-Control': 'public, max-age=300',
        });
      }
    }

    const games = await fetchGamesFromIgdbByQuery(env, q, limit, size);
    return json({ ok: true, source: 'igdb', count: games.length, games }, 200, {
      'Cache-Control': 'public, max-age=300',
    });
  }

  // 2) GET /api/igdb/game/:id
  const gameMatch = p.match(/^\/api\/igdb\/game\/(\d+)$/);
  if (gameMatch && m === 'GET') {
    const id = Number(gameMatch[1]);
    const size = url.searchParams.get('size') || 't_cover_big';
    const forceRefresh = url.searchParams.get('refresh') === '1';

    if (!forceRefresh) {
      const cached = await getGameByIdD1(env, id, size);
      if (cached) {
        return json({ ok: true, source: 'd1', game: cached }, 200, {
          'Cache-Control': 'public, max-age=600',
        });
      }
    }

    const game = await fetchGameFromIgdbById(env, id, size);
    if (!game) return json({ ok: false, error: 'juego_no_encontrado' }, 404);
    return json({ ok: true, source: 'igdb', game }, 200, {
      'Cache-Control': 'public, max-age=600',
    });
  }

  // 3) POST /api/igdb/sync — Refresca juegos activos en torneos (interno / admin)
  if (p === '/api/igdb/sync' && m === 'POST') {
    const internalSecret = env.VANTS_INTERNAL_SECRET || env.VANTS_BOT_SECRET;
    if (internalSecret) {
      const provided =
        req.headers.get('x-vants-internal-secret') ||
        (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      if (provided !== internalSecret) {
        return json({ ok: false, error: 'no_autorizado' }, 401);
      }
    }

    let body = {};
    try { body = await req.json(); } catch { body = {}; }
    const ids = Array.isArray(body.ids)
      ? body.ids.map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50)
      : [];
    const queries = Array.isArray(body.queries) && body.queries.length
      ? body.queries.map((q) => String(q).trim()).filter(Boolean).slice(0, 25)
      : (!ids.length ? VANTS_CIRCUIT_GAMES : []);

    const synced = [];
    if (ids.length) {
      const rows = await igdbQuery(env, 'games', `${IGDB_FIELDS} where id = (${ids.join(',')}); limit ${ids.length};`);
      await upsertGamesD1(env, rows || []);
      for (const r of rows || []) synced.push(normalizeIgdbGame(r, 't_cover_big'));
    }
    for (const q of queries) {
      const found = await fetchGamesFromIgdbByQuery(env, q, 1, 't_cover_big');
      if (found[0]) synced.push(found[0]);
    }

    return json({ ok: true, synced: synced.length, games: synced }, 200);
  }

  return null;
}
