// VANTS · Integraciones · VALORANT desde ValoTracker (Discord)
// -----------------------------------------------------------------------------
// ValoTracker («Valorant Stats | ValoTracker») no tiene API pública. Lo que sí
// hace es repartir roles de rango y de región en el servidor de Discord de VANTS
// a quien vincula y verifica su Riot ID con /link + /verify (los actualiza cada
// vez que el miembro usa /stats general o el panel de #ROLES).
//
// Este módulo lee esos roles con el bot de VANTS (DISCORD_BOT_TOKEN, intent
// Server Members), los traduce a rango/región y los guarda en D1
// (integ_valotracker, clave = Discord ID). La web cruza el Discord ID con la
// cuenta de VANTS (Discord vinculado) y pinta «Fuente: ValoTracker».
//
// Tolerante a cambios: si ValoTracker renombra los roles y no se reconoce
// ninguno de rango, NO se borra nada (los datos quedan como antiguos) y se
// devuelve un aviso.

const API = 'https://discord.com/api/v10';
export const GUILD_VANTS = '1546641331927908472'; // «VANTS Creators»
export const CADA_MS = 10 * 60_000; // sincronización cada 10 min

// Rango por grupo → tier id competitivo de la primera división (iconos y logros).
const GRUPOS = [
  { base: 3, nombre: 'Hierro', alias: ['hierro', 'iron', 'ferro'] },
  { base: 6, nombre: 'Bronce', alias: ['bronce', 'bronze'] },
  { base: 9, nombre: 'Plata', alias: ['plata', 'silver', 'prata'] },
  { base: 12, nombre: 'Oro', alias: ['oro', 'gold', 'ouro'] },
  { base: 15, nombre: 'Platino', alias: ['platino', 'platinum', 'platina'] },
  { base: 18, nombre: 'Diamante', alias: ['diamante', 'diamond'] },
  { base: 21, nombre: 'Ascendente', alias: ['ascendente', 'ascendant'] },
  { base: 24, nombre: 'Inmortal', alias: ['inmortal', 'immortal', 'imortal'] },
  { base: 27, nombre: 'Radiante', alias: ['radiante', 'radiant'] },
];
const REGIONES = [
  { r: 'latam', alias: ['latinoamerica', 'latam', 'latin america', 'latinoamerica norte', 'latinoamerica sur'] },
  { r: 'eu', alias: ['europa', 'europe', 'eu'] },
  { r: 'na', alias: ['norteamerica', 'north america', 'na'] },
  { r: 'br', alias: ['brasil', 'brazil', 'br'] },
  { r: 'ap', alias: ['asia pacifico', 'asia pacific', 'ap', 'asia'] },
  { r: 'kr', alias: ['corea', 'korea', 'kr'] },
];

const norm = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

// Nombre de rol → { tier_id, division } | null. Acepta «Plata», «Plata 2», «Silver 3»,
// emojis alrededor, etc. Sin número se toma la primera división y division = null.
export function rangoDeRol(nombre) {
  const n = norm(nombre);
  if (!n) return null;
  for (const g of GRUPOS) {
    for (const a of g.alias) {
      const m = n.match(new RegExp('^(?:rango )?' + a + '(?: ([1-3]))?$'));
      if (!m) continue;
      if (g.base === 27) return { tier_id: 27, division: null, grupo: g.nombre };
      const d = m[1] ? Number(m[1]) : null;
      return { tier_id: g.base + (d ? d - 1 : 0), division: d, grupo: g.nombre };
    }
  }
  return null;
}

export function regionDeRol(nombre) {
  const n = norm(nombre);
  for (const x of REGIONES) if (x.alias.includes(n)) return x.r;
  return null;
}

async function dget(env, ruta, fetchImpl) {
  const r = await fetchImpl(API + ruta, { headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN }, signal: AbortSignal.timeout(10000) });
  if (r.status === 429) throw new Error('discord_429');
  if (!r.ok) throw new Error('discord_' + r.status);
  return r.json();
}

// Lee roles + miembros del servidor y devuelve las filas a guardar (sin tocar D1).
export async function leerServidor(env, { fetchImpl = fetch, guild } = {}) {
  const g = guild || env.VALOTRACKER_GUILD_ID || GUILD_VANTS;
  const roles = await dget(env, '/guilds/' + g + '/roles', fetchImpl);
  const porRol = new Map();
  for (const r of roles || []) {
    const rango = rangoDeRol(r.name);
    const region = rango ? null : regionDeRol(r.name);
    if (rango || region) porRol.set(r.id, { rango, region });
  }
  const conRango = [...porRol.values()].filter((x) => x.rango).length;
  const miembros = [];
  let after = '0';
  for (let i = 0; i < 20; i++) { // hasta 20 000 miembros
    const lote = await dget(env, '/guilds/' + g + '/members?limit=1000&after=' + after, fetchImpl);
    if (!Array.isArray(lote) || !lote.length) break;
    miembros.push(...lote);
    if (lote.length < 1000) break;
    after = lote[lote.length - 1].user.id;
  }
  const filas = [];
  for (const m of miembros) {
    if (!m.user || m.user.bot) continue;
    let mejor = null, region = null;
    for (const id of m.roles || []) {
      const x = porRol.get(id);
      if (!x) continue;
      if (x.rango && (!mejor || x.rango.tier_id > mejor.tier_id)) mejor = x.rango;
      if (x.region) region = x.region;
    }
    filas.push({ discord_id: m.user.id, tier_id: mejor ? mejor.tier_id : null, division: mejor ? mejor.division : null, region });
  }
  return { guild: g, roles_rango: conRango, miembros: filas };
}

// Sincroniza D1 con lo que hay en Discord. Devuelve un resumen.
export async function sincronizarValotracker(env, opts = {}) {
  if (!env.DISCORD_BOT_TOKEN) return { ok: false, error: 'falta_DISCORD_BOT_TOKEN' };
  const s = await leerServidor(env, opts);
  if (!s.roles_rango) return { ok: false, error: 'sin_roles_de_rango', miembros: s.miembros.length };
  const db = env.DB;
  const ahora = new Date().toISOString();
  const st = db.prepare(
    'INSERT INTO integ_valotracker (discord_id, tier_id, division, region, visto) VALUES (?, ?, ?, ?, ?) '
    + 'ON CONFLICT(discord_id) DO UPDATE SET tier_id = excluded.tier_id, division = excluded.division, region = excluded.region, visto = excluded.visto, '
    + 'cambiado = CASE WHEN integ_valotracker.tier_id IS excluded.tier_id THEN integ_valotracker.cambiado ELSE excluded.visto END'
  );
  for (let i = 0; i < s.miembros.length; i += 50) {
    await db.batch(s.miembros.slice(i, i + 50).map((f) => st.bind(f.discord_id, f.tier_id, f.division, f.region, ahora)));
  }
  // Quien ya no está en el servidor deja de tener rango (no se borra: se marca fuera).
  await db.prepare('UPDATE integ_valotracker SET tier_id = NULL, division = NULL, fuera = 1 WHERE visto < ?').bind(ahora).run();
  await db.prepare('UPDATE integ_valotracker SET fuera = 0 WHERE visto = ?').bind(ahora).run();
  return { ok: true, miembros: s.miembros.length, con_rango: s.miembros.filter((f) => f.tier_id).length, roles_rango: s.roles_rango };
}

// Discord IDs asociados a una o varias cuentas de VANTS.
export async function discordIdsDe(db, subs) {
  const lista = (Array.isArray(subs) ? subs : [subs]).filter(Boolean);
  const ids = new Set();
  for (const s of lista) {
    const m = String(s).match(/^(?:oauth2\|)?discord\|(\d+)$/);
    if (m) ids.add(m[1]);
  }
  if (!lista.length) return [];
  const q = lista.map(() => '?').join(',');
  const links = await db.prepare(`SELECT platform_user_id FROM vants_links WHERE platform = 'discord' AND platform_user_id IS NOT NULL AND auth0_sub IN (${q})`).bind(...lista).all().catch(() => ({ results: [] }));
  for (const l of links.results || []) ids.add(String(l.platform_user_id));
  const idents = await db.prepare(`SELECT provider_sub FROM integ_auth_identities WHERE provider = 'discord' AND provider_sub IS NOT NULL AND canonical_sub IN (${q})`).bind(...lista).all().catch(() => ({ results: [] }));
  for (const i of idents.results || []) if (/^\d{5,25}$/.test(String(i.provider_sub))) ids.add(String(i.provider_sub));
  const pl = await db.prepare(`SELECT discord_user_id, auth_user_id FROM players WHERE auth0_sub IN (${q})`).bind(...lista).all().catch(() => ({ results: [] }));
  for (const p of pl.results || []) {
    if (p.discord_user_id) ids.add(String(p.discord_user_id));
    const a = String(p.auth_user_id || '').match(/^discord:(\d+)$/);
    if (a) ids.add(a[1]);
  }
  return [...ids];
}

// Estado de ValoTracker para una cuenta: { discord, en_servidor, tier_id, division, region, visto, cambiado }.
export async function valotrackerDe(db, subs) {
  const ids = await discordIdsDe(db, subs);
  if (!ids.length) return { discord: false };
  const q = ids.map(() => '?').join(',');
  const r = await db.prepare(`SELECT discord_id, tier_id, division, region, visto, cambiado, fuera FROM integ_valotracker WHERE discord_id IN (${q}) ORDER BY tier_id IS NULL, tier_id DESC LIMIT 1`).bind(...ids).first().catch(() => null);
  if (!r) return { discord: true, en_servidor: null };
  return { discord: true, en_servidor: !r.fuera, tier_id: r.tier_id, division: r.division, region: r.region, visto: r.visto, cambiado: r.cambiado };
}

// «Plata», «Plata 2», «Radiante» a partir del tier id competitivo.
export function nombreRango(tierId, division) {
  const t = Number(tierId);
  if (t === 27) return 'Radiante';
  const g = GRUPOS.find((x) => t >= x.base && t < x.base + 3);
  if (!g) return null;
  return division == null ? g.nombre : g.nombre + ' ' + (t - g.base + 1);
}
export function iconoRango(tierId) {
  return tierId ? 'https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04/' + tierId + '/largeicon.png' : null;
}

// Discord IDs de una identidad agrupada (perfiles.js → identidades()).
function discordDeIdentidad(id) {
  const ids = new Set();
  for (const s of id.subs || []) { const m = String(s).match(/^(?:oauth2\|)?discord\|(\d+)$/); if (m) ids.add(m[1]); }
  for (const l of id.links || []) if (l.platform === 'discord' && l.platform_user_id) ids.add(String(l.platform_user_id));
  for (const p of id.players || []) {
    if (p.discord_user_id) ids.add(String(p.discord_user_id));
    const a = String(p.auth_user_id || '').match(/^discord:(\d+)$/);
    if (a) ids.add(a[1]);
  }
  return ids;
}

// Ranking público de VALORANT: miembros de VANTS con rango de ValoTracker.
export async function rankingValorant(env, identidades) {
  const db = env.DB;
  const filas = (await db.prepare('SELECT discord_id, tier_id, division, region, visto FROM integ_valotracker WHERE tier_id IS NOT NULL AND fuera = 0').all().catch(() => ({ results: [] }))).results || [];
  if (!filas.length) return [];
  const porDiscord = new Map(filas.map((f) => [String(f.discord_id), f]));
  const { lista } = await identidades(db);
  const out = [];
  for (const id of lista) {
    let mejor = null;
    for (const d of discordDeIdentidad(id)) {
      const f = porDiscord.get(d);
      if (f && (!mejor || f.tier_id > mejor.tier_id)) mejor = f;
    }
    if (!mejor) continue;
    out.push({
      pid: id.pid, nick: id.nick, avatar: id.avatar || null,
      tier_id: mejor.tier_id, division: mejor.division ?? null, tier: nombreRango(mejor.tier_id, mejor.division), icono: iconoRango(mejor.tier_id),
      region: mejor.region || null, actualizado: mejor.visto,
    });
  }
  return out.sort((a, b) => b.tier_id - a.tier_id || String(a.nick).localeCompare(String(b.nick), 'es'));
}

// Cron: sincroniza como mucho cada CADA_MS y deja el resultado en integ_estado.
export async function cronValotracker(env, estado, opts = {}) {
  const prev = await estado(env, 'valotracker_sync').catch(() => null);
  let ultimo = null;
  try { ultimo = prev ? JSON.parse(prev) : null; } catch { ultimo = null; }
  const ahora = opts.ahora || Date.now();
  if (!opts.forzar && ultimo && ahora - Date.parse(ultimo.at) < CADA_MS) return { omitido: true, ultimo };
  let r;
  try { r = await sincronizarValotracker(env, opts); } catch (e) { r = { ok: false, error: String((e && e.message) || e) }; }
  const guardado = { ...r, at: new Date(ahora).toISOString(), ultimo_ok: r.ok ? new Date(ahora).toISOString() : (ultimo && ultimo.ultimo_ok) || null };
  await estado(env, 'valotracker_sync', JSON.stringify(guardado));
  return guardado;
}

// Rutas públicas /valorant/ranking y /valorant/estado; /valorant/sincronizar (owner).
export async function rutasValotracker(req, env, url, p, m, H) {
  if (p === '/valorant/ranking' && m === 'GET') {
    const jugadores = await H.cacheado('valo:ranking', 120_000, () => rankingValorant(env, H.identidades));
    return H.json({ ok: true, fuente: 'valotracker', jugadores }, 200, { 'Cache-Control': 'public, max-age=120' });
  }
  if (p === '/valorant/estado' && m === 'GET') {
    let e = null;
    try { e = JSON.parse(await H.estado(env, 'valotracker_sync')); } catch { e = null; }
    return H.json({
      ok: true, fuente: 'valotracker', cada_min: CADA_MS / 60_000,
      ultima: e ? { at: e.at, ok: !!e.ok, error: e.error || null, miembros: e.miembros ?? null, con_rango: e.con_rango ?? null, ultimo_ok: e.ultimo_ok || null } : null,
    }, 200, { 'Cache-Control': 'public, max-age=60' });
  }
  if (p === '/valorant/sincronizar' && m === 'POST') {
    const sub = await H.usuario(req, env);
    if (!(await H.esOwner(env.DB, sub))) return H.json({ ok: false, error: 'solo_owner' }, 403);
    return H.json(await cronValotracker(env, H.estado, { forzar: true }));
  }
  return null;
}
