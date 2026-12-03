// VANTS · Integraciones · extras
// -----------------------------------------------------------------------------
// - Foto de equipo: el capitán (o el dueño) sube una imagen; se guarda en D1
//   (integ_equipo_logo) y se sirve en GET /equipos/logo/<slug>. pt_teams.logo_url
//   apunta a esa URL, así la ven todas las fichas de equipo.
// - Clips: biblioteca del jugador. Publicar por enlace (YouTube, Twitch, Kick,
//   Medal, Streamable, Outplayed) y los clips de su canal de Twitch se añaden
//   solos (Helix /clips). GET /clips/comunidad lista los públicos.
// - Membresía: plan activo leído de D1 (entitlements). El dueño tiene el plan
//   máximo (todos los planes) sin caducidad.

import { esOwner } from './comunidad.js';
import { identidadDe, invalidarIdentidades, perfilPublico, jugadoresPublicos, rosterOficial, editarRoster } from './perfiles.js';
import { rutasInsignias, invalidarInsignias } from './insignias.js';
import { avisarClipDiscord } from './avisosDiscord.js';

// Dominio oficial de este Worker (ruta int.vants.cc/*). Se guarda en las URLs de los clips.
const INT_URL = 'https://int.vants.cc';

 claude/clips-a-discord
// Anuncia en el canal de clips de Discord un clip público recién publicado (best-effort).
async function anunciarClip(env, sub, id) {
  try {
    const clip = await env.DB.prepare('SELECT id, nick, url, plataforma, miniatura, titulo, juego, publico FROM integ_clips WHERE id = ?').bind(id).first();
    if (!clip || !clip.publico) return;
    const ident = await identidadDe(env.DB, sub).catch(() => null);
    const r = await avisarClipDiscord(env, clip, { pid: ident ? ident.pid : null });
    if (!r.enviado) console.log(JSON.stringify({ tipo: 'clip_discord', id, ...r }));
  } catch (e) { console.error('clip_discord', String(e)); }
}

// Clips que se muestran en la web: solo los vídeos subidos a VANTS (desde el
// launcher VANTS PC → clips.vants.cc, o desde la web). Los enlaces de YouTube,
// Twitch, Kick, FACEIT… se guardan pero no se muestran.
export const SQL_CLIP_VISIBLE = "plataforma = 'subido'";
 main
const JUEGOS = ['valorant', 'cs2', 'fortnite', 'fc27', 'smash', 'warzone', 'freefire', 'lol', 'wildrift', 'mlbb', 'clashroyale', 'otro'];
const normalizarJuego = (v) => {
  const s = String(v || '').trim().toLowerCase();
  return JUEGOS.includes(s) ? s : 'otro';
};
const PLANES = ['pro', 'creator', 'pase', 'socio'];

async function asegurar(db) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS integ_equipo_logo (slug TEXT PRIMARY KEY, mime TEXT NOT NULL, datos TEXT NOT NULL, actualizado TEXT NOT NULL DEFAULT (datetime(\'now\')))'),
    db.prepare(`CREATE TABLE IF NOT EXISTS integ_clips (
      id TEXT PRIMARY KEY, auth0_sub TEXT NOT NULL, nick TEXT, url TEXT NOT NULL, plataforma TEXT NOT NULL,
      embed TEXT, miniatura TEXT, titulo TEXT, juego TEXT, publico INTEGER NOT NULL DEFAULT 1,
      creado TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE (auth0_sub, url))`),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_integ_clips_sub ON integ_clips (auth0_sub, creado)'),
    db.prepare("CREATE TABLE IF NOT EXISTS integ_foto (pid TEXT PRIMARY KEY, mime TEXT, datos TEXT, url TEXT, actualizado TEXT NOT NULL DEFAULT (datetime('now')))"),
  ]);
}
let listo = false;
async function preparar(env) {
  if (listo) return;
  await asegurar(env.DB);
  await env.DB.prepare('ALTER TABLE integ_clips ADD COLUMN video TEXT').run().catch(() => null); // ya existe
  await env.DB.prepare('ALTER TABLE perfiles_publicos ADD COLUMN banner TEXT').run().catch(() => null); // ya existe
  listo = true;
}

const uid = () => crypto.randomUUID().replace(/-/g, '');
const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

export async function nickDe(db, sub) {
  const id = await identidadDe(db, sub).catch(() => null);
  if (id && id.nick) return id.nick;
  const p = await db.prepare('SELECT nickname FROM perfiles_publicos WHERE auth0_sub = ?').bind(sub).first().catch(() => null);
  if (p && p.nickname) return p.nickname;
  const pl = await db.prepare('SELECT display_name, username FROM players WHERE auth0_sub = ?').bind(sub).first().catch(() => null);
  return (pl && (pl.display_name || pl.username)) || 'Jugador';
}

/* ------------------------------------------------------------ clips */

const UA_NAV = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
// Clips subidos desde el ordenador (vitrina vants-clips del Worker principal).
async function clipsSubidos(env, H, subs) {
  const j = await H.cacheado('featured', 60_000, async () => {
    // Worker a Worker en la misma zona: por Service Binding (VANTS), no por URL pública
    // (un fetch a vants.cc desde int.vants.cc lo bloquea Cloudflare con el error 1042).
    const pedir = env && env.VANTS ? (u, i) => env.VANTS.fetch(u, i) : fetch;
    const r = await pedir('https://vants.cc/api/clips/featured', { headers: { 'User-Agent': UA_NAV, Accept: 'application/json' } });
    return r.ok ? r.json() : { clips: [] };
  }).catch(() => ({ clips: [] }));
  return ((j && j.clips) || []).filter((c) => c && subs.includes(c.sub)).map((c) => ({
    id: c.id, origen: 'subido', plataforma: 'vants', url: c.video, titulo: c.titulo, juego: normalizarJuego(c.juego),
    miniatura: c.thumb || null, embed: null, video: c.video, duracion: c.dur, creado: c.fecha, autor: c.nick, propio: true,
  }));
}

const isoD1 = (v) => (v && !/[TZ]/.test(v) ? v.replace(' ', 'T') + 'Z' : v);
const filaClip = (r) => ({ id: r.id, origen: r.plataforma === 'subido' ? 'subido' : 'vants', kv: r.plataforma === 'subido', plataforma: r.plataforma, url: r.url, titulo: r.titulo, juego: r.juego, miniatura: r.miniatura, embed: r.embed, video: r.video || null, creado: isoD1(r.creado), autor: r.nick, publico: !!r.publico, propio: true });

/* ------------------------------------------------------------ foto de equipo */

async function puedeEditarEquipo(db, slug, sub) {
  const e = await db.prepare('SELECT slug, capitan_sub FROM integ_equipos WHERE slug = ?').bind(slug).first();
  if (!e) {
    // Equipos sin capitán en la web (p. ej. el roster oficial «vants»): solo el dueño.
    if (!(await esOwner(db, sub))) return null;
    let t = await db.prepare('SELECT slug FROM pt_teams WHERE slug = ?').bind(slug).first();
    if (!t && slug === 'vants') {
      await db.prepare("INSERT INTO pt_teams (id, slug, nombre, tag) VALUES (?, 'vants', 'VANTS', 'VTS')").bind(crypto.randomUUID()).run();
      t = { slug };
    }
    return t ? { slug } : null;
  }
  if (e.capitan_sub === sub || (await esOwner(db, sub))) return e;
  return null;
}

function b64aBytes(b64) {
  const s = atob(b64);
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}

/* ------------------------------------------------------------ membresía */

export async function membresiaDe(env, sub) {
  const owner = await esOwner(env.DB, sub);
  if (owner) {
    return { plan: 'socio', planes: PLANES, nombre: 'SOCIO VANTS · Dueño', origen: 'owner', caduca: null, activo: true, todos: true };
  }
  const ident = await identidadDe(env.DB, sub).catch(() => null);
  const subs = ident ? ident.subs : [sub];
  const rs = await env.DB.prepare(
    "SELECT tier, period, expires_at, source FROM entitlements WHERE auth0_sub IN (" + subs.map(() => '?').join(',') + ") AND is_active = 1 AND (expires_at IS NULL OR expires_at > datetime('now'))"
  ).bind(...subs).all().catch(() => ({ results: [] }));
  const act = (rs.results || []).filter((r) => PLANES.includes(String(r.tier || '').toLowerCase()));
  if (!act.length) return { plan: null, planes: [], activo: false };
  const orden = ['socio', 'creator', 'pro', 'pase'];
  act.sort((a, b) => orden.indexOf(a.tier) - orden.indexOf(b.tier));
  const top = act[0];
  return { plan: top.tier, planes: act.map((r) => r.tier), nombre: null, origen: top.source, caduca: top.expires_at || null, periodo: top.period || null, activo: true, todos: false };
}


/* ------------------------------------------------------------ clips subidos (KV) */
// R2 no está activado en la cuenta y el repositorio de clips no tiene token: los
// vídeos subidos desde el ordenador se guardan en KV (CLIPS_KV) en trozos de
// 20 MB (límite de valor de KV: 25 MiB) y se sirven con soporte de Range.
const MAX_CLIP = Math.round(50.5 * 1024 * 1024);
const TROZO = 20 * 1024 * 1024;

async function servirClipKv(req, env, tipo, id) {
  if (!env.CLIPS_KV) return new Response('no disponible', { status: 503 });
  const cab = { 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=604800, immutable', 'x-content-type-options': 'nosniff' };
  if (tipo === 'mini') {
    const t = await env.CLIPS_KV.get('t:' + id, { type: 'arrayBuffer', cacheTtl: 86400 });
    return t ? new Response(t, { headers: { ...cab, 'content-type': 'image/jpeg' } }) : new Response('no encontrado', { status: 404 });
  }
  const meta = await env.CLIPS_KV.get('m:' + id, { type: 'json', cacheTtl: 3600 });
  if (!meta) return new Response('no encontrado', { status: 404 });
  const total = meta.size;
  let ini = 0, fin = total - 1, parcial = false;
  const rg = (req.headers.get('range') || '').match(/^bytes=(\d*)-(\d*)$/);
  if (rg) {
    parcial = true;
    if (rg[1] === '' && rg[2] !== '') { ini = Math.max(0, total - Number(rg[2])); }
    else { ini = Number(rg[1] || 0); if (rg[2] !== '') fin = Math.min(total - 1, Number(rg[2])); }
    if (ini >= total || ini > fin) return new Response(null, { status: 416, headers: { ...cab, 'content-range': 'bytes */' + total } });
  }
  const h = { ...cab, 'content-type': meta.mime, 'accept-ranges': 'bytes', 'content-length': String(fin - ini + 1) };
  if (parcial) h['content-range'] = 'bytes ' + ini + '-' + fin + '/' + total;
  if (req.method === 'HEAD') return new Response(null, { status: parcial ? 206 : 200, headers: h });
  const p0 = Math.floor(ini / TROZO), p1 = Math.floor(fin / TROZO);
  const { readable, writable } = new TransformStream();
  (async () => {
    const w = writable.getWriter();
    try {
      for (let i = p0; i <= p1; i++) {
        const b = await env.CLIPS_KV.get('v:' + id + ':' + i, { type: 'arrayBuffer', cacheTtl: 3600 });
        if (!b) break;
        const base = i * TROZO;
        const a = Math.max(ini, base) - base, z = Math.min(fin, base + b.byteLength - 1) - base + 1;
        await w.write(new Uint8Array(b, a, z - a));
      }
    } catch { /* cliente cerró */ }
    await w.close().catch(() => null);
  })();
  return new Response(readable, { status: parcial ? 206 : 200, headers: h });
}

/* ------------------------------------------------------------ rutas */

export async function rutasExtras(req, env, url, p, m, H) {
  // ---- públicas
  let mm;
  if ((mm = p.match(/^\/equipos\/logo\/([a-z0-9-]{1,80})$/)) && m === 'GET') {
    await preparar(env);
    const r = await env.DB.prepare('SELECT mime, datos FROM integ_equipo_logo WHERE slug = ?').bind(mm[1]).first();
    if (!r) return new Response('no encontrado', { status: 404 });
    return new Response(b64aBytes(r.datos), { headers: { 'content-type': r.mime, 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' } });
  }
  if ((mm = p.match(/^\/foto\/([0-9a-f]{16})$/)) && m === 'GET') {
    await preparar(env);
    const r = await env.DB.prepare('SELECT mime, datos FROM integ_foto WHERE pid = ? AND datos IS NOT NULL').bind(mm[1]).first();
    if (!r) return new Response('no encontrado', { status: 404 });
    return new Response(b64aBytes(r.datos), { headers: { 'content-type': r.mime, 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*' } });
  }
  if ((mm = p.match(/^\/clips\/(archivo|mini)\/([0-9a-f]{32})$/)) && (m === 'GET' || m === 'HEAD')) {
    return servirClipKv(req, env, mm[1], mm[2]);
  }
  if (p === '/clips/comunidad' && m === 'GET') {
    await preparar(env);
    const juego = url.searchParams.get('juego');
    const rs = await env.DB.prepare(
      'SELECT id, nick, url, plataforma, embed, miniatura, titulo, juego, publico, creado, video FROM integ_clips WHERE publico = 1 AND ' + SQL_CLIP_VISIBLE + ' ' + (juego && JUEGOS.includes(juego) ? 'AND juego = ? ' : '') + 'ORDER BY creado DESC LIMIT 48'
    ).bind(...(juego && JUEGOS.includes(juego) ? [juego] : [])).all();
    return H.json({ ok: true, clips: (rs.results || []).map((r) => ({ ...filaClip(r), propio: false })) }, 200, { 'Cache-Control': 'public, max-age=60' });
  }

  if (p === '/jugadores' && m === 'GET') return H.json({ ok: true, jugadores: await jugadoresPublicos(env) }, 200, { 'Cache-Control': 'public, max-age=60' });
  if ((mm = p.match(/^\/u\/([0-9a-f]{16})$/)) && m === 'GET') {
    await preparar(env);
    const d = await perfilPublico(env, mm[1]);
    return d ? H.json({ ok: true, perfil: d }, 200, { 'Cache-Control': 'public, max-age=60' }) : H.json({ ok: false, error: 'no_encontrado' }, 404);
  }
  if (p === '/insignias' || p.startsWith('/insignias/')) {
    const subI = p === '/insignias' ? null : await H.usuario(req, env).catch(() => null);
    const ri = await rutasInsignias(req, env, p, m, H, subI);
    if (ri) return ri;
  }
  if (p === '/roster-oficial' && m === 'GET') return H.json({ ok: true, ...(await rosterOficial(env)) });
  if (p.startsWith('/roster-oficial/') && m === 'POST') {
    const sub = await H.usuario(req, env);
    if (!(await esOwner(env.DB, sub))) return H.json({ ok: false, error: 'solo_owner' }, 403);
    const r = await editarRoster(env, p, await req.json().catch(() => ({})));
    invalidarInsignias();
    const st = r.status || 200; delete r.status;
    return H.json(r, r.ok ? 200 : st);
  }

  const privadas = ['/clips/mios', '/clips', '/clips/borrar', '/clips/subir', '/clips/editar', '/equipos/logo', '/membresia', '/perfil/foto', '/perfil/publico'];
  if (!privadas.includes(p)) return null;
  await preparar(env);
  const sub = await H.usuario(req, env);

  if (p === '/membresia' && m === 'GET') return H.json({ ok: true, ...(await membresiaDe(env, sub)) });

  // Perfil público editable: banner (URL https) y redes sociales del jugador.
  const REDES_OK = ['twitch', 'youtube', 'x', 'tiktok', 'instagram'];
  if (p === '/perfil/publico') {
    if (m === 'GET') {
      const fila = await env.DB.prepare('SELECT banner, redes FROM perfiles_publicos WHERE auth0_sub = ?').bind(sub).first().catch(() => null);
      let redes = null;
      try { redes = fila && fila.redes ? JSON.parse(fila.redes) : null; } catch { redes = null; }
      return H.json({ ok: true, banner: fila ? fila.banner : null, redes });
    }
    if (m !== 'POST') return H.json({ ok: false, error: 'metodo' }, 405);
    const b = await req.json().catch(() => ({}));
    // Banner: URL https válida o null (quitar).
    let banner = null;
    if (typeof b.banner === 'string' && b.banner.trim()) {
      if (!/^https:\/\/[^\s"'<>]{4,600}$/.test(b.banner.trim())) return H.json({ ok: false, error: 'banner_invalido' }, 400);
      banner = b.banner.trim();
    }
    // Redes: solo claves permitidas, valores usuario/url de hasta 120 chars.
    const redes = {};
    if (b.redes && typeof b.redes === 'object') {
      for (const k of REDES_OK) {
        const v = txt(b.redes[k], 120);
        if (v) redes[k] = v;
      }
    }
    const nick = await nickDe(env.DB, sub);
    await env.DB.prepare(
      `INSERT INTO perfiles_publicos (auth0_sub, nickname, redes, banner, updated_at) VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(auth0_sub) DO UPDATE SET redes = excluded.redes, banner = excluded.banner, updated_at = datetime('now')`
    ).bind(sub, nick, JSON.stringify(redes), banner).run();
    invalidarIdentidades();
    return H.json({ ok: true, banner, redes });
  }

  // Foto del perfil principal: subida (data URL ≤ 300 KB), enlace https (p. ej. la foto de Google/Twitch) o quitar.
  if (p === '/perfil/foto') {
    const ident = await identidadDe(env.DB, sub).catch(() => null);
    if (m === 'GET') {
      const f = ident ? await env.DB.prepare('SELECT url, datos IS NOT NULL AS tiene FROM integ_foto WHERE pid = ?').bind(ident.pid).first() : null;
      return H.json({ ok: true, pid: ident ? ident.pid : null, avatar: ident ? ident.avatar : null, propia: !!f });
    }
    if (m !== 'POST') return H.json({ ok: false, error: 'metodo' }, 405);
    if (!ident) return H.json({ ok: false, error: 'sin_perfil' }, 409);
    const b = await req.json().catch(() => ({}));
    if (b.quitar) {
      await env.DB.prepare('DELETE FROM integ_foto WHERE pid = ?').bind(ident.pid).run();
    } else if (typeof b.imagen === 'string') {
      const mt = b.imagen.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
      if (!mt) return H.json({ ok: false, error: 'imagen_invalida' }, 400);
      if (mt[2].length > 400_000) return H.json({ ok: false, error: 'imagen_grande' }, 413);
      await env.DB.prepare("INSERT INTO integ_foto (pid, mime, datos, url, actualizado) VALUES (?, ?, ?, NULL, datetime('now')) ON CONFLICT(pid) DO UPDATE SET mime = excluded.mime, datos = excluded.datos, url = NULL, actualizado = excluded.actualizado").bind(ident.pid, mt[1], mt[2]).run();
    } else if (typeof b.url === 'string' && /^https:\/\/[^\s"'<>]{4,600}$/.test(b.url)) {
      await env.DB.prepare("INSERT INTO integ_foto (pid, mime, datos, url, actualizado) VALUES (?, NULL, NULL, ?, datetime('now')) ON CONFLICT(pid) DO UPDATE SET mime = NULL, datos = NULL, url = excluded.url, actualizado = excluded.actualizado").bind(ident.pid, b.url).run();
    } else return H.json({ ok: false, error: 'falta_imagen' }, 400);
    invalidarIdentidades();
    const nuevo = await identidadDe(env.DB, sub).catch(() => null);
    return H.json({ ok: true, avatar: nuevo ? nuevo.avatar : null });
  }

  if (p === '/equipos/logo' && m === 'POST') {
    const b = await req.json().catch(() => ({}));
    const slug = String(b.slug || '');
    const e = await puedeEditarEquipo(env.DB, slug, sub);
    if (!e) return H.json({ ok: false, error: 'solo_capitan' }, 403);
    if (b.quitar) {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM integ_equipo_logo WHERE slug = ?').bind(slug),
        env.DB.prepare('UPDATE pt_teams SET logo_url = NULL WHERE slug = ?').bind(slug),
      ]);
      return H.json({ ok: true, logo_url: null });
    }
    let logo;
    const dm = String(b.imagen || '').match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
    if (dm) {
      if (dm[2].length > 700_000) return H.json({ ok: false, error: 'imagen_grande' }, 413);
      await env.DB.prepare("INSERT INTO integ_equipo_logo (slug, mime, datos, actualizado) VALUES (?, ?, ?, datetime('now')) ON CONFLICT(slug) DO UPDATE SET mime = excluded.mime, datos = excluded.datos, actualizado = excluded.actualizado").bind(slug, dm[1], dm[2]).run();
      logo = INT_URL + '/equipos/logo/' + slug + '?v=' + Date.now().toString(36);
    } else {
      let u;
      try { u = new URL(String(b.url || '')); } catch { return H.json({ ok: false, error: 'imagen_invalida' }, 400); }
      if (u.protocol !== 'https:') return H.json({ ok: false, error: 'imagen_invalida' }, 400);
      logo = u.toString().slice(0, 400);
    }
    await env.DB.prepare('UPDATE pt_teams SET logo_url = ? WHERE slug = ?').bind(logo, slug).run();
    return H.json({ ok: true, logo_url: logo });
  }

  if (p === '/clips/mios' && m === 'GET') {
    const ident = await identidadDe(env.DB, sub).catch(() => null);
    const subs = ident ? ident.subs : [sub];
    const rs = await env.DB.prepare('SELECT id, nick, url, plataforma, embed, miniatura, titulo, juego, publico, creado, video FROM integ_clips WHERE ' + SQL_CLIP_VISIBLE + ' AND auth0_sub IN (' + subs.map(() => '?').join(',') + ') ORDER BY creado DESC LIMIT 200').bind(...subs).all();
    // Solo vídeos subidos a VANTS (launcher o web): ya no se listan clips de canales de Twitch/Kick.
    const subidos = await clipsSubidos(env, H, subs);
    const filas = (rs.results || []).map(filaClip);
    return H.json({ ok: true, clips: [], subidos: [...filas, ...subidos], twitch: [], kick: [] });
  }

  if (p === '/clips' && m === 'POST') {
claude/clips-a-discord
    const b = await req.json().catch(() => ({}));
    const info = analizarClip(b.url);
    if (!info) return H.json({ ok: false, error: 'enlace_invalido' }, 400);
    let juego = normalizarJuego(b.juego);
    let titulo = txt(b.titulo, 100), miniatura = info.miniatura, video = null, juegoDet = null;
    if (info.plataforma === 'kick') {
      const d = await datosClipKick(info.id).catch(() => null);
      if (d) { titulo = titulo || txt(d.titulo, 100); miniatura = d.miniatura || miniatura; video = d.video; juegoDet = d.juego; }
      // Kick bloquea a los servidores: el navegador lee el clip (CORS abierto para la web) y manda sus datos.
      const deKick = (v) => { try { const x = new URL(String(v || '')); return x.protocol === 'https:' && /(^|\.)kick\.com$/.test(x.hostname) ? x.toString().slice(0, 400) : null; } catch { return null; } };
      if (!video) video = deKick(b.video);
      if (!miniatura) miniatura = deKick(b.miniatura);
      if (!titulo && b.titulo_kick) titulo = txt(b.titulo_kick, 100);
    }
    if (info.plataforma === 'faceit') {
      const d = await datosClipFaceit(info.id).catch(() => null);
      if (d) { titulo = titulo || txt(d.title, 100); miniatura = d.thumbnail_url || miniatura; }
      if (juego === 'otro') juego = 'cs2';
    }
    if (info.plataforma === 'twitch' && !/^\d+$/.test(info.id)) {
      const d = await datosClipTwitch(env, H, info.id).catch(() => null);
      if (d) { titulo = titulo || txt(d.title, 100); miniatura = d.thumbnail_url || miniatura; }
    }
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM integ_clips WHERE auth0_sub = ?').bind(sub).first();
    if (n && n.n >= 200) return H.json({ ok: false, error: 'limite_clips' }, 409);
    const id = uid();
    const limpio = String(b.url).trim().slice(0, 400);
    const r = await env.DB.prepare(
      'INSERT INTO integ_clips (id, auth0_sub, nick, url, plataforma, embed, miniatura, titulo, juego, publico, video) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(auth0_sub, url) DO NOTHING'
    ).bind(id, sub, await nickDe(env.DB, sub), limpio, info.plataforma, info.embed, miniatura, titulo || 'Clip de ' + (info.plataforma === 'faceit' ? 'FACEIT' : info.plataforma), juego === 'otro' && juegoDet ? juegoDet : juego, b.publico === false ? 0 : 1, video).run();
    if (!r.meta || !r.meta.changes) return H.json({ ok: false, error: 'clip_repetido' }, 409);
    await anunciarClip(env, sub, id);
    return H.json({ ok: true, id });

    // Publicar por enlace (YouTube, Twitch, Kick…) desactivado: los clips se suben desde VANTS PC.
    return H.json({ ok: false, error: 'enlaces_desactivados' }, 410);
main
  }
  if (p === '/clips/subir' && m === 'POST') {
    if (!env.CLIPS_KV) return H.json({ ok: false, error: 'gh_no_config' }, 503);
    const len = parseInt(req.headers.get('content-length') || '0', 10);
    if (len > MAX_CLIP + 1_500_000) return H.json({ ok: false, error: 'clip_demasiado_grande', max_mb: 50.5 }, 413);
    const hoy = await env.DB.prepare("SELECT COUNT(*) n FROM integ_clips WHERE auth0_sub = ? AND plataforma = 'subido' AND creado > datetime('now', '-1 day')").bind(sub).first();
    if (hoy && hoy.n >= 15 && !(await esOwner(env.DB, sub))) return H.json({ ok: false, error: 'demasiadas_subidas' }, 429);
    let form;
    try { form = await req.formData(); } catch { return H.json({ ok: false, error: 'cuerpo_vacio' }, 400); }
    const video = form.get('video'), thumb = form.get('thumb');
    if (!video || typeof video === 'string' || !video.size) return H.json({ ok: false, error: 'falta_video' }, 400);
    if (video.size > MAX_CLIP) return H.json({ ok: false, error: 'clip_demasiado_grande', max_mb: 50.5 }, 413);
    const ext = ['mp4', 'webm', 'mov', 'mkv', 'm4v'].includes(String(form.get('ext') || '').toLowerCase()) ? String(form.get('ext')).toLowerCase() : 'mp4';
    const mime = { mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska' }[ext];
    const id = uid();
    // Se lee por streaming y se guarda en trozos de 20 MB (memoria acotada).
    let partes = 0, total = 0, llenos = 0, trozo = new Uint8Array(Math.min(TROZO, video.size));
    const lector = video.stream().getReader();
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      let off = 0;
      while (off < value.length) {
        const n = Math.min(value.length - off, trozo.length - llenos);
        trozo.set(value.subarray(off, off + n), llenos);
        llenos += n; off += n; total += n;
        if (llenos === trozo.length) {
          await env.CLIPS_KV.put('v:' + id + ':' + partes++, trozo);
          llenos = 0;
          trozo = new Uint8Array(Math.min(TROZO, Math.max(1, video.size - total)));
        }
      }
    }
    if (llenos) await env.CLIPS_KV.put('v:' + id + ':' + partes++, trozo.subarray(0, llenos));
    const buf = { byteLength: total };
    let hayMini = false;
    if (thumb && typeof thumb !== 'string' && thumb.size && thumb.size <= 400_000) { await env.CLIPS_KV.put('t:' + id, await thumb.arrayBuffer()); hayMini = true; }
    const dur = Math.max(0, Math.min(3600, parseInt(form.get('dur'), 10) || 0));
    await env.CLIPS_KV.put('m:' + id, JSON.stringify({ mime, size: buf.byteLength, partes, dur }));
    const juego = normalizarJuego(form.get('juego'));
    const vurl = INT_URL + '/clips/archivo/' + id;
    await env.DB.prepare(
      "INSERT INTO integ_clips (id, auth0_sub, nick, url, plataforma, embed, miniatura, titulo, juego, publico, video) VALUES (?, ?, ?, ?, 'subido', NULL, ?, ?, ?, ?, ?)"
    ).bind(id, sub, await nickDe(env.DB, sub), vurl, hayMini ? INT_URL + '/clips/mini/' + id : null, txt(form.get('titulo'), 100) || 'Clip', juego, form.get('publico') === '0' ? 0 : 1, vurl).run();
    await anunciarClip(env, sub, id);
    return H.json({ ok: true, id, video: vurl });
  }

  if (p === '/clips/editar' && m === 'POST') {
    const b = await req.json().catch(() => ({}));
    const ident = await identidadDe(env.DB, sub).catch(() => null);
    const subs = ident ? ident.subs : [sub];
    const fila = await env.DB.prepare('SELECT id, auth0_sub FROM integ_clips WHERE id = ?').bind(String(b.id || '')).first();
    if (!fila || !(subs.includes(fila.auth0_sub) || (await esOwner(env.DB, sub)))) return H.json({ ok: false, error: 'no_encontrado' }, 404);
    const sets = [], vals = [];
    if (b.juego !== undefined) { sets.push('juego = ?'); vals.push(normalizarJuego(b.juego)); }
    if (b.titulo !== undefined) { sets.push('titulo = ?'); vals.push(txt(b.titulo, 100) || 'Clip'); }
    if (b.publico !== undefined) { sets.push('publico = ?'); vals.push(b.publico ? 1 : 0); }
    if (!sets.length) return H.json({ ok: false, error: 'sin_cambios' }, 400);
    await env.DB.prepare('UPDATE integ_clips SET ' + sets.join(', ') + ' WHERE id = ?').bind(...vals, fila.id).run();
    return H.json({ ok: true });
  }

  if (p === '/clips/borrar' && m === 'POST') {
    const b = await req.json().catch(() => ({}));
    const owner = await esOwner(env.DB, sub);
    const ident = await identidadDe(env.DB, sub).catch(() => null);
    const subs = ident ? ident.subs : [sub];
    const fila = await env.DB.prepare('SELECT id, auth0_sub, plataforma FROM integ_clips WHERE id = ?').bind(String(b.id || '')).first();
    if (fila && fila.plataforma === 'subido' && (owner || subs.includes(fila.auth0_sub)) && env.CLIPS_KV) {
      const meta = await env.CLIPS_KV.get('m:' + fila.id, 'json').catch(() => null);
      for (let i = 0; i < ((meta && meta.partes) || 3); i++) await env.CLIPS_KV.delete('v:' + fila.id + ':' + i).catch(() => null);
      await env.CLIPS_KV.delete('t:' + fila.id).catch(() => null);
      await env.CLIPS_KV.delete('m:' + fila.id).catch(() => null);
    }
    if (fila && subs.includes(fila.auth0_sub)) { await env.DB.prepare('DELETE FROM integ_clips WHERE id = ?').bind(fila.id).run(); return H.json({ ok: true }); }
    const r = owner
      ? await env.DB.prepare('DELETE FROM integ_clips WHERE id = ?').bind(String(b.id || '')).run()
      : await env.DB.prepare('DELETE FROM integ_clips WHERE id = ? AND auth0_sub = ?').bind(String(b.id || ''), sub).run();
    if (!r.meta || !r.meta.changes) return H.json({ ok: false, error: 'no_encontrado' }, 404);
    return H.json({ ok: true });
  }

  return H.json({ ok: false, error: 'no_encontrado' }, 404);
}
