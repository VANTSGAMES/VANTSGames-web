// VANTS · Integraciones · Buscador de Equipo y Scrims (LFG / LFT / Scrim)
// -----------------------------------------------------------------------------
// Rutas montadas bajo /int/community/lfg (resueltas desde /api/community/lfg):
//   GET    /community/lfg                          → anuncios activos (público; opcional JWT para isOwner/hasApplied)
//   POST   /community/lfg                          → publicar anuncio LFT/LFG/Scrim (expira a 7 días)
//   DELETE /community/lfg/:id                      → eliminar anuncio propio (o owner)
//   POST   /community/lfg/:id/apply                → enviar solicitud a un anuncio
//   GET    /community/lfg/:id/applications         → ver solicitudes recibidas (autor u owner)
//   PATCH  /community/lfg/applications/:appId      → aceptar o rechazar solicitud (autor u owner)

import { esOwner, nickDe } from './comunidad.js';

const VALID_TYPES = new Set(['lft', 'lfg', 'scrim']);
const VALID_REGIONS = new Set(['VE', 'LATAM-N', 'LATAM-S', 'BR', 'NA', 'LATAM', 'EU', 'GLOBAL']);
const VALID_GAMES = new Set([
  'valorant', 'cs2', 'fortnite', 'fc27', 'freefire', 'lol', 'wildrift', 'warzone', 'mlbb',
  'smash', 'clashroyale',
]);

let lfgReady = false;
async function ensureLfgTables(db) {
  if (lfgReady || !db) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS integ_lfg_listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_sub TEXT NOT NULL,
      author_nick TEXT NOT NULL,
      type TEXT NOT NULL,
      game_slug TEXT NOT NULL,
      title TEXT NOT NULL,
      team_name TEXT,
      role_needed TEXT NOT NULL,
      rank_level TEXT NOT NULL,
      schedule TEXT NOT NULL,
      region TEXT NOT NULL,
      slots_open INTEGER NOT NULL DEFAULT 1,
      contact TEXT NOT NULL,
      notes TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_integ_lfg_expires ON integ_lfg_listings (expires_at)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS integ_lfg_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL,
      applicant_sub TEXT NOT NULL,
      applicant_nick TEXT NOT NULL,
      role TEXT NOT NULL,
      contact TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_integ_lfg_apps_listing ON integ_lfg_applications (listing_id)`),
  ]);
  lfgReady = true;
}

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

function formatListing(row, countsMap, appliedSet, currentSub, isAdmin) {
  return {
    id: Number(row.id),
    userId: 0,
    authorNick: row.author_nick || 'Jugador',
    type: row.type,
    gameSlug: row.game_slug,
    title: row.title,
    teamName: row.team_name || null,
    roleNeeded: row.role_needed,
    rankLevel: row.rank_level,
    schedule: row.schedule,
    region: row.region,
    slotsOpen: Number(row.slots_open || 1),
    contact: row.contact,
    notes: row.notes || null,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    applicationsCount: Number(countsMap.get(Number(row.id)) || 0),
    isOwner: Boolean(currentSub && (row.author_sub === currentSub || isAdmin)),
    hasApplied: Boolean(currentSub && appliedSet.has(Number(row.id))),
  };
}

function formatApp(row) {
  return {
    id: Number(row.id),
    listingId: Number(row.listing_id),
    applicantUserId: 0,
    applicantNick: row.applicant_nick || 'Jugador',
    role: row.role,
    contact: row.contact,
    message: row.message,
    status: row.status || 'pending',
    createdAt: row.created_at,
  };
}

async function optionalSub(req, env, usuario) {
  if (!req.headers.get('authorization')) return null;
  try {
    return await usuario(req, env);
  } catch {
    return null;
  }
}

export async function rutasLfg(req, env, url, p, m, { json, usuario, notificar }) {
  if (!p.startsWith('/community/lfg')) return null;
  if (!env.DB) return json({ ok: false, error: 'Base de datos no configurada' }, 503);
  await ensureLfgTables(env.DB);

  // GET /community/lfg — listado público de anuncios activos (expiración automática 7d)
  if (p === '/community/lfg' && m === 'GET') {
    const sub = await optionalSub(req, env, usuario);
    const isAdmin = sub ? await esOwner(env.DB, sub).catch(() => false) : false;
    const nowIso = new Date().toISOString();

    const rowsRes = await env.DB.prepare(
      `SELECT id, author_sub, author_nick, type, game_slug, title, team_name, role_needed, rank_level, schedule, region, slots_open, contact, notes, expires_at, created_at
       FROM integ_lfg_listings
       WHERE expires_at > ?
       ORDER BY id DESC
       LIMIT 100`,
    ).bind(nowIso).all();
    const rows = rowsRes.results || [];

    const countsMap = new Map();
    const appliedSet = new Set();
    if (rows.length > 0) {
      const cntRes = await env.DB.prepare(
        `SELECT listing_id, COUNT(*) AS n FROM integ_lfg_applications GROUP BY listing_id`,
      ).all().catch(() => ({ results: [] }));
      for (const r of cntRes.results || []) countsMap.set(Number(r.listing_id), Number(r.n || 0));

      if (sub) {
        const appRes = await env.DB.prepare(
          `SELECT listing_id FROM integ_lfg_applications WHERE applicant_sub = ?`,
        ).bind(sub).all().catch(() => ({ results: [] }));
        for (const r of appRes.results || []) appliedSet.add(Number(r.listing_id));
      }
    }

    const listings = rows.map((r) => formatListing(r, countsMap, appliedSet, sub, isAdmin));
    return json({ ok: true, listings }, 200, { 'Cache-Control': 'no-store' });
  }

  // POST /community/lfg — publicar anuncio (requiere sesión)
  if (p === '/community/lfg' && m === 'POST') {
    const sub = await usuario(req, env);
    const b = await req.json().catch(() => ({}));

    const type = clean(b.type, 16).toLowerCase();
    const gameSlug = clean(b.gameSlug, 32).toLowerCase();
    const title = clean(b.title, 120);
    const teamName = clean(b.teamName, 60) || null;
    const roleNeeded = clean(b.roleNeeded, 60);
    const rankLevel = clean(b.rankLevel, 50);
    const schedule = clean(b.schedule, 80);
    const region = clean(b.region, 20).toUpperCase();
    const contact = clean(b.contact, 80);
    const notes = clean(b.notes, 400) || null;
    const rawSlots = Number(b.slotsOpen ?? 1);
    const slotsOpen = Number.isFinite(rawSlots) ? Math.min(10, Math.max(1, Math.round(rawSlots))) : 1;

    if (!VALID_TYPES.has(type)) return json({ ok: false, error: 'Tipo de anuncio inválido (lft, lfg o scrim).' }, 400);
    if (!VALID_GAMES.has(gameSlug)) return json({ ok: false, error: 'Videojuego fuera del catálogo VANTS.' }, 400);
    if (title.length < 4) return json({ ok: false, error: 'Escribe un título de al menos 4 caracteres.' }, 400);
    if (roleNeeded.length < 2) return json({ ok: false, error: 'Indica el rol o formato requerido.' }, 400);
    if (rankLevel.length < 2) return json({ ok: false, error: 'Indica tu rango o nivel competitivo.' }, 400);
    if (schedule.length < 2) return json({ ok: false, error: 'Indica el horario habitual.' }, 400);
    if (!VALID_REGIONS.has(region)) return json({ ok: false, error: 'Región inválida.' }, 400);
    if (contact.length < 2) return json({ ok: false, error: 'Indica un contacto (ej. Discord).' }, 400);

    const nowIso = new Date().toISOString();
    const activos = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM integ_lfg_listings WHERE author_sub = ? AND expires_at > ?`,
    ).bind(sub, nowIso).first();
    if (activos && Number(activos.n) >= 5) {
      return json({ ok: false, error: 'Ya tienes 5 anuncios activos. Elimina uno antes de publicar otro.' }, 429);
    }

    const authorNick = await nickDe(env.DB, sub).catch(() => 'Jugador');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const ins = await env.DB.prepare(
      `INSERT INTO integ_lfg_listings
         (author_sub, author_nick, type, game_slug, title, team_name, role_needed, rank_level, schedule, region, slots_open, contact, notes, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(sub, authorNick, type, gameSlug, title, teamName, roleNeeded, rankLevel, schedule, region, slotsOpen, contact, notes, expiresAt).run();

    const insertedId = Number(ins.meta?.last_row_id || 0);
    const created = await env.DB.prepare(`SELECT * FROM integ_lfg_listings WHERE id = ?`).bind(insertedId).first();
    return json({
      ok: true,
      listing: created ? formatListing(created, new Map(), new Set(), sub, false) : { id: insertedId },
    }, 201);
  }

  // PATCH /community/lfg/applications/:appId — aceptar o rechazar solicitud
  const mApp = p.match(/^\/community\/lfg\/applications\/(\d+)$/);
  if (mApp && m === 'PATCH') {
    const sub = await usuario(req, env);
    const appId = Number(mApp[1]);
    const b = await req.json().catch(() => ({}));
    const status = String(b.status || '').toLowerCase();
    if (status !== 'accepted' && status !== 'declined') {
      return json({ ok: false, error: 'Estado inválido (accepted o declined).' }, 400);
    }

    const app = await env.DB.prepare(
      `SELECT a.*, l.author_sub, l.title AS listing_title
       FROM integ_lfg_applications a
       JOIN integ_lfg_listings l ON l.id = a.listing_id
       WHERE a.id = ?`,
    ).bind(appId).first();
    if (!app) return json({ ok: false, error: 'Solicitud no encontrada.' }, 404);

    const admin = await esOwner(env.DB, sub).catch(() => false);
    if (app.author_sub !== sub && !admin) {
      return json({ ok: false, error: 'Solo el autor del anuncio puede responder esta solicitud.' }, 403);
    }

    await env.DB.prepare(`UPDATE integ_lfg_applications SET status = ? WHERE id = ?`).bind(status, appId).run();

    if (typeof notificar === 'function' && app.applicant_sub) {
      await notificar(
        env,
        app.applicant_sub,
        'lfg_estado',
        status === 'accepted' ? 'Solicitud LFG aceptada' : 'Solicitud LFG rechazada',
        `Tu solicitud en «${app.listing_title}» fue ${status === 'accepted' ? 'aceptada' : 'rechazada'}.`,
        '/comunidad/lfg',
      ).catch(() => null);
    }

    return json({ ok: true, id: appId, status });
  }

  // Rutas con listingId: DELETE /community/lfg/:id, POST /:id/apply, GET /:id/applications
  const mListing = p.match(/^\/community\/lfg\/(\d+)(\/(apply|applications))?$/);
  if (mListing) {
    const listingId = Number(mListing[1]);
    const subAction = mListing[3] || '';

    // DELETE /community/lfg/:id
    if (!subAction && m === 'DELETE') {
      const sub = await usuario(req, env);
      const listing = await env.DB.prepare(`SELECT id, author_sub FROM integ_lfg_listings WHERE id = ?`).bind(listingId).first();
      if (!listing) return json({ ok: false, error: 'Anuncio no encontrado.' }, 404);
      const admin = await esOwner(env.DB, sub).catch(() => false);
      if (listing.author_sub !== sub && !admin) {
        return json({ ok: false, error: 'No puedes eliminar el anuncio de otro jugador.' }, 403);
      }
      await env.DB.batch([
        env.DB.prepare(`DELETE FROM integ_lfg_applications WHERE listing_id = ?`).bind(listingId),
        env.DB.prepare(`DELETE FROM integ_lfg_listings WHERE id = ?`).bind(listingId),
      ]);
      return json({ ok: true, id: listingId });
    }

    // POST /community/lfg/:id/apply
    if (subAction === 'apply' && m === 'POST') {
      const sub = await usuario(req, env);
      const listing = await env.DB.prepare(`SELECT * FROM integ_lfg_listings WHERE id = ?`).bind(listingId).first();
      if (!listing) return json({ ok: false, error: 'Este anuncio ya no está disponible.' }, 404);
      if (listing.author_sub === sub) {
        return json({ ok: false, error: 'No puedes postularte a tu propio anuncio.' }, 400);
      }
      const prev = await env.DB.prepare(
        `SELECT id FROM integ_lfg_applications WHERE listing_id = ? AND applicant_sub = ?`,
      ).bind(listingId, sub).first();
      if (prev) return json({ ok: false, error: 'Ya enviaste una solicitud a este anuncio.' }, 409);

      const b = await req.json().catch(() => ({}));
      const role = clean(b.role, 60);
      const contact = clean(b.contact, 80);
      const message = clean(b.message, 320);
      if (role.length < 2) return json({ ok: false, error: 'Indica tu rol o disponibilidad.' }, 400);
      if (contact.length < 2) return json({ ok: false, error: 'Indica tu contacto (Discord / Riot / Steam).' }, 400);
      if (message.length < 5) return json({ ok: false, error: 'Escribe un mensaje breve (mín. 5 caracteres).' }, 400);

      const applicantNick = await nickDe(env.DB, sub).catch(() => 'Jugador');
      const ins = await env.DB.prepare(
        `INSERT INTO integ_lfg_applications (listing_id, applicant_sub, applicant_nick, role, contact, message)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).bind(listingId, sub, applicantNick, role, contact, message).run();

      if (typeof notificar === 'function' && listing.author_sub) {
        await notificar(
          env,
          listing.author_sub,
          'lfg_solicitud',
          'Nueva solicitud en tu anuncio LFG',
          `${applicantNick} (${role}) solicitó unirse a «${listing.title}».`,
          '/comunidad/lfg',
        ).catch(() => null);
      }

      const appId = Number(ins.meta?.last_row_id || 0);
      const created = await env.DB.prepare(`SELECT * FROM integ_lfg_applications WHERE id = ?`).bind(appId).first();
      return json({ ok: true, application: created ? formatApp(created) : { id: appId } }, 201);
    }

    // GET /community/lfg/:id/applications
    if (subAction === 'applications' && m === 'GET') {
      const sub = await usuario(req, env);
      const listing = await env.DB.prepare(`SELECT id, author_sub FROM integ_lfg_listings WHERE id = ?`).bind(listingId).first();
      if (!listing) return json({ ok: false, error: 'Anuncio no encontrado.' }, 404);
      const admin = await esOwner(env.DB, sub).catch(() => false);
      if (listing.author_sub !== sub && !admin) {
        return json({ ok: false, error: 'Solo el autor puede ver las solicitudes.' }, 403);
      }
      const rs = await env.DB.prepare(
        `SELECT * FROM integ_lfg_applications WHERE listing_id = ? ORDER BY id DESC`,
      ).bind(listingId).all();
      return json({ ok: true, applications: (rs.results || []).map(formatApp) });
    }
  }

  return json({ ok: false, error: 'Ruta LFG no encontrada.' }, 404);
}
