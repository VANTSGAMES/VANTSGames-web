// VANTS · Integraciones · Conectores de VANTS Control
// -----------------------------------------------------------------------------
// Herramientas extra para la IA de control (control.js). Reutilizan las
// credenciales que el Worker ya tiene y se activan solas cuando existe la clave:
//
//   Datos propios (D1)  : métricas, directos Twitch/Kick, ranking FACEIT, eventos
//   FACEIT              : FACEIT_API_KEY
//   IGDB                : IGDB_CLIENT_ID + IGDB_CLIENT_SECRET (vía igdb.js)
//   Resend              : RESEND_API_KEY (correos enviados y dominios)
//   Discord (bot)       : DISCORD_BOT_TOKEN (servidores y miembros)
//   Hugging Face Hub    : público (HF_TOKEN opcional)
//   Cloudflare          : CLOUDFLARE_API_TOKEN (opcional, lectura de despliegues)
//   PagerDuty REST      : PAGERDUTY_API_KEY (opcional, incidentes abiertos)
//   YouTube Data API    : YOUTUBE_API_KEY (opcional, estadísticas del canal)
//   vidIQ (MCP)         : VIDIQ_MCP_TOKEN (canal, keywords, tendencias; tope diario) — vidiq.js
//
// Propuestas con efectos (se ejecutan solo tras confirmación del owner):
//   notificacion (campana global de la web), evento (agenda de comunidad), email (Resend).

import { igdbQuery, normalizeIgdbGame } from './igdb.js';
import { enviarEmail, plantillaEmail } from './email.js';
import { HERRAMIENTAS_VIDIQ, ejecutarVidiq } from './vidiq.js';

export const CF_ACCOUNT = '8f2424e95fec4860e19257226f209fbc';
export const WORKERS_VANTS = ['vants', 'vants-integraciones', 'vants-ai', 'vants-functions', 'vants-recursos', 'vants-bus'];
export const YOUTUBE_HANDLE_POR_DEFECTO = 'feispla';

const sinArgs = { type: 'object', properties: {}, additionalProperties: false };
const fn = (name, description, parameters = sinArgs) => ({ type: 'function', function: { name, description, parameters } });

export const HERRAMIENTAS_CONECTORES = [
  fn('metricas_plataforma', 'Métricas reales de la plataforma en D1: jugadores, equipos, clips, eventos próximos, directos y notificaciones.'),
  fn('directos_en_vivo', 'Canales de Twitch y Kick del circuito que están en directo ahora (datos del cron).'),
  fn('ranking_faceit', 'Top del ranking VANTS por ELO de FACEIT.', { type: 'object', properties: { limite: { type: 'integer', minimum: 1, maximum: 25 } }, additionalProperties: false }),
  fn('proximos_eventos', 'Eventos y torneos de comunidad que empiezan desde hoy.'),
  fn('faceit_jugador', 'Busca un jugador en FACEIT por nickname (nivel, ELO, país).', { type: 'object', properties: { nickname: { type: 'string' } }, required: ['nickname'], additionalProperties: false }),
  fn('igdb_buscar_juego', 'Busca un videojuego en IGDB (nombre, plataformas, fecha, portada).', { type: 'object', properties: { nombre: { type: 'string' } }, required: ['nombre'], additionalProperties: false }),
  fn('resend_correos', 'Últimos correos enviados por Resend y estado de los dominios de envío.'),
  fn('discord_servidores', 'Servidores de Discord donde está el bot de VANTS, con miembros y conectados.'),
  fn('huggingface_modelos', 'Busca modelos en el Hugging Face Hub (para elegir modelos de IA).', { type: 'object', properties: { busqueda: { type: 'string' }, tarea: { type: 'string', description: 'p. ej. text-generation' } }, required: ['busqueda'], additionalProperties: false }),
  fn('cloudflare_despliegues', 'Último despliegue de cada Worker de VANTS en Cloudflare (vants, integraciones, ai…).'),
  fn('pagerduty_incidentes', 'Incidentes abiertos (triggered/acknowledged) en PagerDuty.'),
  fn('youtube_canal', 'Suscriptores, vistas y vídeos del canal de YouTube de VANTS.', { type: 'object', properties: { handle: { type: 'string', description: 'sin @; por defecto feispla' } }, additionalProperties: false }),
  ...HERRAMIENTAS_VIDIQ,
  fn('proponer_notificacion', 'Propone enviar una notificación a la campana de TODOS los usuarios de la web. Requiere confirmación.', { type: 'object', properties: { titulo: { type: 'string' }, cuerpo: { type: 'string' }, url: { type: 'string' } }, required: ['titulo'], additionalProperties: false }),
  fn('proponer_evento', 'Propone crear un evento en la agenda de comunidad. Fechas ISO 8601. Requiere confirmación.', { type: 'object', properties: { titulo: { type: 'string' }, empieza: { type: 'string' }, termina: { type: 'string' }, juego: { type: 'string' }, descripcion: { type: 'string' }, url: { type: 'string' } }, required: ['titulo', 'empieza'], additionalProperties: false }),
  fn('proponer_email', 'Propone enviar un correo con Resend a una dirección concreta. Requiere confirmación.', { type: 'object', properties: { para: { type: 'string' }, asunto: { type: 'string' }, mensaje: { type: 'string' } }, required: ['para', 'asunto', 'mensaje'], additionalProperties: false }),
];

export const PROPUESTAS_CONECTORES = { proponer_notificacion: 'notificacion', proponer_evento: 'evento', proponer_email: 'email' };

/** Qué conectores están activos (sin exponer valores). */
export function clavesConectores(env) {
  return {
    d1: !!env.DB,
    faceit: !!env.FACEIT_API_KEY,
    igdb: !!(env.IGDB_CLIENT_ID && env.IGDB_CLIENT_SECRET),
    resend: !!env.RESEND_API_KEY,
    discord_bot: !!env.DISCORD_BOT_TOKEN,
    cloudflare: !!env.CLOUDFLARE_API_TOKEN,
    pagerduty_api: !!env.PAGERDUTY_API_KEY,
    youtube: !!env.YOUTUBE_API_KEY,
    vidiq: !!env.VIDIQ_MCP_TOKEN,
  };
}

const t = (ms = 9000) => AbortSignal.timeout(ms);
const primero = async (db, sql, ...b) => { try { return await db.prepare(sql).bind(...b).first(); } catch { return null; } };
const todos = async (db, sql, ...b) => { try { return (await db.prepare(sql).bind(...b).all()).results || []; } catch { return []; } };
const n = (r) => (r && typeof r.n === 'number' ? r.n : null);

// ---------------------------------------------------------------- lecturas
export async function metricasPlataforma(env) {
  const db = env.DB;
  if (!db) return { error: 'sin_D1' };
  const [jugadores, equipos, clips, clips7, eventos, directos, notif24] = await Promise.all([
    primero(db, 'SELECT COUNT(*) AS n FROM players'),
    primero(db, 'SELECT COUNT(*) AS n FROM integ_equipos'),
    primero(db, 'SELECT COUNT(*) AS n FROM integ_clips'),
    primero(db, "SELECT COUNT(*) AS n FROM integ_clips WHERE creado >= datetime('now','-7 days')"),
    primero(db, "SELECT COUNT(*) AS n FROM integ_eventos WHERE empieza >= datetime('now')"),
    primero(db, 'SELECT COUNT(*) AS n FROM integ_directos WHERE en_vivo = 1'),
    primero(db, "SELECT COUNT(*) AS n FROM integ_notificaciones WHERE creada >= datetime('now','-1 day')"),
  ]);
  return { jugadores: n(jugadores), equipos: n(equipos), clips: n(clips), clips_ultimos_7_dias: n(clips7), eventos_proximos: n(eventos), directos_ahora: n(directos), notificaciones_24h: n(notif24) };
}

export async function directosEnVivo(env) {
  const rs = await todos(env.DB, 'SELECT plataforma, nombre, titulo, juego, espectadores, url, desde FROM integ_directos WHERE en_vivo = 1 ORDER BY espectadores DESC LIMIT 20');
  return { en_vivo: rs.length, directos: rs };
}

export async function rankingFaceit(env, limite) {
  const l = Math.min(Math.max(Number(limite) || 10, 1), 25);
  const rs = await todos(env.DB, 'SELECT nick, pais, nivel, elo, partidas, winrate, kd FROM integ_ranking ORDER BY elo DESC LIMIT ?', l);
  return { top: rs.map((r, i) => ({ puesto: i + 1, ...r })) };
}

export async function proximosEventos(env) {
  const rs = await todos(env.DB, "SELECT id, titulo, tipo, juego, empieza, termina, url FROM integ_eventos WHERE COALESCE(termina, empieza) >= datetime('now') ORDER BY empieza LIMIT 15");
  return { eventos: rs };
}

async function faceitJugador(env, nickname, fetchImpl) {
  if (!env.FACEIT_API_KEY) return { error: 'falta_FACEIT_API_KEY' };
  const nick = String(nickname || '').trim();
  if (!/^[\w.\-]{2,32}$/.test(nick)) return { error: 'nickname_invalido' };
  const r = await fetchImpl('https://open.faceit.com/data/v4/players?nickname=' + encodeURIComponent(nick), { headers: { authorization: 'Bearer ' + env.FACEIT_API_KEY }, signal: t() });
  if (r.status === 404) return { error: 'no_encontrado' };
  if (!r.ok) return { error: 'faceit_' + r.status };
  const d = await r.json();
  const cs2 = (d.games && d.games.cs2) || {};
  return { nickname: d.nickname, pais: d.country, nivel_cs2: cs2.skill_level ?? null, elo_cs2: cs2.faceit_elo ?? null, url: d.faceit_url ? String(d.faceit_url).replace('{lang}', 'es') : null };
}

async function igdbBuscar(env, nombre) {
  if (!(env.IGDB_CLIENT_ID && env.IGDB_CLIENT_SECRET)) return { error: 'falta_IGDB' };
  const q = String(nombre || '').replace(/["\\;]/g, '').trim().slice(0, 60);
  if (q.length < 2) return { error: 'nombre_corto' };
  const rs = await igdbQuery(env, 'games', `search "${q}"; fields name,first_release_date,platforms.name,cover.image_id,total_rating,slug,parent_game; where parent_game = null; limit 5;`);
  return { juegos: (rs || []).map((g) => normalizeIgdbGame(g)) };
}

async function resendCorreos(env, fetchImpl) {
  if (!env.RESEND_API_KEY) return { error: 'falta_RESEND_API_KEY' };
  const h = { authorization: 'Bearer ' + env.RESEND_API_KEY };
  const [e, d] = await Promise.all([
    fetchImpl('https://api.resend.com/emails?limit=10', { headers: h, signal: t() }).then((r) => (r.ok ? r.json() : { error: r.status })).catch(() => null),
    fetchImpl('https://api.resend.com/domains', { headers: h, signal: t() }).then((r) => (r.ok ? r.json() : { error: r.status })).catch(() => null),
  ]);
  return {
    correos: ((e && e.data) || []).map((x) => ({ asunto: x.subject, estado: x.last_event, fecha: x.created_at, destinatarios: Array.isArray(x.to) ? x.to.length : 1 })),
    dominios: ((d && d.data) || []).map((x) => ({ nombre: x.name, estado: x.status, region: x.region })),
    aviso: e && e.error ? 'la clave puede ser solo de envío (sending_access): lectura no permitida' : undefined,
  };
}

async function discordServidores(env, fetchImpl) {
  if (!env.DISCORD_BOT_TOKEN) return { error: 'falta_DISCORD_BOT_TOKEN' };
  const r = await fetchImpl('https://discord.com/api/v10/users/@me/guilds?with_counts=true', { headers: { authorization: 'Bot ' + env.DISCORD_BOT_TOKEN }, signal: t() });
  if (!r.ok) return { error: 'discord_' + r.status };
  const d = await r.json();
  return { servidores: (d || []).map((g) => ({ nombre: g.name, miembros: g.approximate_member_count ?? null, conectados: g.approximate_presence_count ?? null })) };
}

async function hfModelos(env, busqueda, tarea, fetchImpl) {
  const q = new URLSearchParams({ search: String(busqueda || '').slice(0, 60), sort: 'downloads', direction: '-1', limit: '8' });
  if (tarea) q.set('pipeline_tag', String(tarea).slice(0, 40));
  const headers = env.HF_TOKEN ? { authorization: 'Bearer ' + env.HF_TOKEN } : {};
  const r = await fetchImpl('https://huggingface.co/api/models?' + q.toString(), { headers, signal: t() });
  if (!r.ok) return { error: 'hf_' + r.status };
  const d = await r.json();
  return { modelos: (d || []).map((m) => ({ id: m.id, tarea: m.pipeline_tag, descargas: m.downloads, likes: m.likes, url: 'https://huggingface.co/' + m.id })) };
}

async function cloudflareDespliegues(env, fetchImpl) {
  if (!env.CLOUDFLARE_API_TOKEN) return { error: 'falta_CLOUDFLARE_API_TOKEN' };
  const h = { authorization: 'Bearer ' + env.CLOUDFLARE_API_TOKEN };
  const workers = await Promise.all(WORKERS_VANTS.map(async (w) => {
    try {
      const r = await fetchImpl(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT}/workers/scripts/${w}/deployments`, { headers: h, signal: t() });
      if (!r.ok) return { worker: w, error: 'cf_' + r.status };
      const d = await r.json();
      const ult = d && d.result && d.result.deployments && d.result.deployments[0];
      return ult ? { worker: w, fecha: ult.created_on, origen: ult.source, autor: ult.author_email ? 'sí' : undefined, mensaje: ult.annotations && ult.annotations['workers/message'] } : { worker: w, error: 'sin_despliegues' };
    } catch (e) { return { worker: w, error: String((e && e.name) || e) }; }
  }));
  return { workers };
}

async function pagerdutyIncidentes(env, fetchImpl) {
  if (!env.PAGERDUTY_API_KEY) return { error: 'falta_PAGERDUTY_API_KEY' };
  const r = await fetchImpl('https://api.pagerduty.com/incidents?statuses[]=triggered&statuses[]=acknowledged&limit=15', {
    headers: { authorization: 'Token token=' + env.PAGERDUTY_API_KEY, accept: 'application/vnd.pagerduty+json;version=2' }, signal: t(),
  });
  if (!r.ok) return { error: 'pagerduty_' + r.status };
  const d = await r.json();
  return { incidentes: (d.incidents || []).map((i) => ({ numero: i.incident_number, titulo: i.title, estado: i.status, urgencia: i.urgency, servicio: i.service && i.service.summary, creado: i.created_at, url: i.html_url })) };
}

async function youtubeCanal(env, handle, fetchImpl) {
  if (!env.YOUTUBE_API_KEY) return { error: 'falta_YOUTUBE_API_KEY' };
  const hnd = String(handle || env.YOUTUBE_HANDLE || YOUTUBE_HANDLE_POR_DEFECTO).replace(/^@/, '').trim();
  if (!/^[\w.\-]{2,40}$/.test(hnd)) return { error: 'handle_invalido' };
  const q = new URLSearchParams({ part: 'statistics,snippet', forHandle: '@' + hnd, key: env.YOUTUBE_API_KEY });
  const r = await fetchImpl('https://www.googleapis.com/youtube/v3/channels?' + q.toString(), { signal: t() });
  if (!r.ok) return { error: 'youtube_' + r.status };
  const d = await r.json();
  const c = d.items && d.items[0];
  if (!c) return { error: 'canal_no_encontrado' };
  const s = c.statistics || {};
  return { canal: c.snippet && c.snippet.title, suscriptores: Number(s.subscriberCount) || null, vistas: Number(s.viewCount) || null, videos: Number(s.videoCount) || null, url: 'https://www.youtube.com/@' + hnd };
}

/** Ejecuta un conector de lectura. Devuelve undefined si el nombre no es de este módulo. */
export async function ejecutarConector(env, nombre, args, fetchImpl = fetch) {
  const a = args || {};
  switch (nombre) {
    case 'metricas_plataforma': return metricasPlataforma(env);
    case 'directos_en_vivo': return directosEnVivo(env);
    case 'ranking_faceit': return rankingFaceit(env, a.limite);
    case 'proximos_eventos': return proximosEventos(env);
    case 'faceit_jugador': return faceitJugador(env, a.nickname, fetchImpl);
    case 'igdb_buscar_juego': return igdbBuscar(env, a.nombre);
    case 'resend_correos': return resendCorreos(env, fetchImpl);
    case 'discord_servidores': return discordServidores(env, fetchImpl);
    case 'huggingface_modelos': return hfModelos(env, a.busqueda, a.tarea, fetchImpl);
    case 'cloudflare_despliegues': return cloudflareDespliegues(env, fetchImpl);
    case 'pagerduty_incidentes': return pagerdutyIncidentes(env, fetchImpl);
    case 'youtube_canal': return youtubeCanal(env, a.handle, fetchImpl);
    default: return ejecutarVidiq(env, nombre, a, fetchImpl);
  }
}

// ---------------------------------------------------------------- propuestas
const urlSegura = (u) => { const s = String(u || '').trim(); return /^https:\/\/[^\s]{3,300}$/.test(s) || /^\/[\w\-/?=&#.%]{0,200}$/.test(s) ? s : null; };
const fechaIso = (v) => { const d = new Date(String(v || '')); return isNaN(d.getTime()) ? null : d.toISOString().replace('T', ' ').slice(0, 19); };

/** Destinatarios permitidos para correos de VANTS Control: CONTROL_EMAIL_DESTINOS (correos o @dominios, coma); por defecto solo @vants.cc. */
export function destinoPermitido(env, para) {
  const reglas = String((env && env.CONTROL_EMAIL_DESTINOS) || '@vants.cc').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  return reglas.some((r) => (r.startsWith('@') ? para.endsWith(r) : para === r));
}

export function validarPropuestaConector(tipo, d = {}, env = {}) {
  if (tipo === 'notificacion') {
    const titulo = String(d.titulo || '').trim().slice(0, 120);
    if (titulo.length < 3) return { ok: false, error: 'titulo_vacio' };
    return { ok: true, tipo, datos: { titulo, cuerpo: String(d.cuerpo || '').trim().slice(0, 300) || null, url: urlSegura(d.url) } };
  }
  if (tipo === 'evento') {
    const titulo = String(d.titulo || '').trim().slice(0, 140);
    const empieza = fechaIso(d.empieza);
    const termina = d.termina ? fechaIso(d.termina) : null;
    if (titulo.length < 3 || !empieza) return { ok: false, error: 'evento_incompleto' };
    if (termina && termina < empieza) return { ok: false, error: 'fechas_invertidas' };
    return { ok: true, tipo, datos: { titulo, empieza, termina, juego: String(d.juego || '').trim().slice(0, 40) || null, descripcion: String(d.descripcion || '').trim().slice(0, 1500) || null, url: urlSegura(d.url) } };
  }
  if (tipo === 'email') {
    const para = String(d.para || '').trim().toLowerCase();
    const asunto = String(d.asunto || '').trim().slice(0, 150);
    const mensaje = String(d.mensaje || '').trim().slice(0, 5000);
    if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/.test(para)) return { ok: false, error: 'email_invalido' };
    if (asunto.length < 3 || mensaje.length < 5) return { ok: false, error: 'email_incompleto' };
    if (!destinoPermitido(env, para)) return { ok: false, error: 'destinatario_no_permitido' };
    return { ok: true, tipo, datos: { para, asunto, mensaje } };
  }
  return null;
}

export async function ejecutarAccionConector(env, v) {
  if (v.tipo === 'notificacion') {
    await env.DB.prepare('INSERT INTO integ_notificaciones (auth0_sub, tipo, titulo, cuerpo, url) VALUES (NULL, ?, ?, ?, ?)').bind('aviso', v.datos.titulo, v.datos.cuerpo, v.datos.url).run();
    return { ok: true };
  }
  if (v.tipo === 'evento') {
    const id = 'ctl-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    await env.DB.prepare('INSERT INTO integ_eventos (id, titulo, tipo, descripcion, juego, url, empieza, termina) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, v.datos.titulo, 'comunidad', v.datos.descripcion, v.datos.juego, v.datos.url, v.datos.empieza, v.datos.termina).run();
    return { ok: true, id, url: '/eventos' };
  }
  if (v.tipo === 'email') {
    if (!env.RESEND_API_KEY) return { ok: false, error: 'falta_RESEND_API_KEY' };
    const html = plantillaEmail({ titulo: v.datos.asunto, parrafos: v.datos.mensaje.split(/\n{2,}/).map((x) => x.trim()).filter(Boolean), planes: false });
    const r = await enviarEmail(env, { to: v.datos.para, asunto: v.datos.asunto, html });
    return r && r.ok ? { ok: true } : { ok: false, error: 'resend_fallo' };
  }
  return { ok: false, error: 'tipo_desconocido' };
}
