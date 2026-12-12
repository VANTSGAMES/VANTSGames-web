// VANTS · Integraciones · VALORANT con la API oficial de Riot Games
// -----------------------------------------------------------------------------
// El jugador conecta su cuenta con «Iniciar sesión con Riot» (RSO). Con su PUUID
// y la clave de producción de la app de Riot (App ID 907444), el cron lee sus
// partidas (VAL-MATCH-V1) y guarda en integ_riot.datos:
//   · las últimas partidas con kills, muertes, asistencias, ACS, daño, disparos…
//   · totales acumulados de todo el historial que devuelve Riot
//   · el rango exacto (competitiveTier de su última competitiva) y su pico
// Solo API oficial: nada de APIs de terceros ni de la caché de otras apps.
//
// Secretos (wrangler secret put … --name vants-integraciones):
//   RIOT_API_KEY             clave de producción (X-Riot-Token)
//   RIOT_RSO_CLIENT_ID       cliente RSO
//   RIOT_RSO_CLIENT_SECRET   secreto RSO
//   RIOT_REDIRECT_URI        opcional; por defecto https://vants.cc/auth/riot/callback
//
// Rutas:
//   POST /riot/conectar        (sesión) → { url } de inicio de sesión con Riot
//   GET  /auth/riot/callback   (Riot)   → guarda la cuenta y redirige a /auth/riot/listo
//   GET  /auth/riot/listo      página final («ya puedes cerrar esta ventana»)
//   POST /riot/desconectar     (sesión)
//   GET  /riot/estado          (sesión) → conectado, Riot ID, última sincronización
//   POST /riot/sincronizar     (sesión) → sincroniza ahora sus partidas

export const RSO_AUTORIZAR = 'https://auth.riotgames.com/authorize';
export const RSO_TOKEN = 'https://auth.riotgames.com/token';
const CUENTAS = 'https://americas.api.riotgames.com';
export const REGIONES_VAL = ['na', 'latam', 'br', 'eu', 'ap', 'kr'];
export const CADA_MS = 10 * 60_000; // ronda del cron cada 10 min
const JUGADORES_POR_RONDA = 6;
const PARTIDAS_POR_JUGADOR = 8; // partidas nuevas que se leen por jugador y ronda
const PARTIDAS_GUARDADAS = 20;
const CONTADAS_MAX = 1000;
const ESTADO_TTL_MIN = 10;

// Nombres internos de mapas por si el catálogo de contenido no responde.
const MAPAS_CODIGO = {
  ascent: 'Ascent', duality: 'Bind', bonsai: 'Split', triad: 'Haven', port: 'Icebox', foxtrot: 'Breeze',
  canyon: 'Fracture', pitt: 'Pearl', jam: 'Lotus', juliett: 'Sunset', infinity: 'Abyss', rook: 'Corrode',
  range: 'Campo de tiro',
};

export const configurado = (env) => !!(env.RIOT_API_KEY && env.RIOT_RSO_CLIENT_ID && env.RIOT_RSO_CLIENT_SECRET);
const siteBase = (env) => (env.SITE_URL || 'https://vants.cc').replace(/\/$/, '');
const redirectUri = (env) => env.RIOT_REDIRECT_URI || siteBase(env) + '/auth/riot/callback';

export async function asegurarRiot(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS integ_riot_rso (
      state TEXT PRIMARY KEY, auth0_sub TEXT NOT NULL, creado TEXT NOT NULL DEFAULT (datetime('now')))`),
  ]);
}

function aleatorio(n = 24) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/* ================================================================ API de Riot */

async function riotGet(env, url, fetchImpl = fetch) {
  const r = await fetchImpl(url, { headers: { 'X-Riot-Token': env.RIOT_API_KEY, Accept: 'application/json' }, signal: AbortSignal.timeout(10_000) });
  if (r.status === 404) return null;
  if (!r.ok) {
    const e = new Error('riot_' + r.status);
    e.status = r.status;
    throw e;
  }
  return r.json();
}

/** Catálogo oficial (agentes y mapas en español), cacheado un día en integ_estado. */
export async function contenidoVal(env, region, estado, fetchImpl = fetch) {
  const prev = estado ? await estado(env, 'riot_contenido').catch(() => null) : null;
  if (prev) {
    try {
      const c = JSON.parse(prev);
      if (Date.now() - c.at < 86_400_000) return c;
    } catch { /* se vuelve a pedir */ }
  }
  const d = await riotGet(env, `https://${region}.api.riotgames.com/val/content/v1/contents?locale=es-MX`, fetchImpl).catch(() => null);
  if (!d) return { agentes: {}, mapas: {} };
  const c = { at: Date.now(), agentes: {}, mapas: {} };
  for (const a of d.characters || []) if (a.id && a.name) c.agentes[String(a.id).toLowerCase()] = a.name;
  for (const m of d.maps || []) if (m.assetPath && m.name) c.mapas[m.assetPath] = m.name;
  if (estado) await estado(env, 'riot_contenido', JSON.stringify(c)).catch(() => null);
  return c;
}

const nombreMapa = (mapId, c) => (c.mapas && c.mapas[mapId]) || MAPAS_CODIGO[String(mapId || '').split('/').filter(Boolean).pop()?.toLowerCase()] || null;

/** Convierte una partida de VAL-MATCH-V1 en la fila que usa VANTS (pura, para pruebas). */
export function resumirPartida(match, puuid, contenido = { agentes: {}, mapas: {} }) {
  const info = match && match.matchInfo;
  const yo = match && (match.players || []).find((x) => x.puuid === puuid);
  if (!info || !yo || !yo.stats) return null;
  const equipos = match.teams || [];
  const mio = equipos.find((t) => t.teamId === yo.teamId);
  const rival = equipos.find((t) => t.teamId !== yo.teamId);
  let cabeza = 0, cuerpo = 0, piernas = 0, dano = 0, primeras = 0;
  for (const r of match.roundResults || []) {
    const ps = (r.playerStats || []).find((x) => x.puuid === puuid);
    if (ps) {
      for (const d of ps.damage || []) {
        cabeza += d.headshots || 0; cuerpo += d.bodyshots || 0; piernas += d.legshots || 0; dano += d.damage || 0;
      }
    }
    // Primera baja de la ronda.
    const bajas = (r.playerStats || []).flatMap((x) => (x.kills || []).map((k) => ({ ...k, de: x.puuid })));
    bajas.sort((a, b) => (a.timeSinceRoundStartMillis ?? a.roundTime ?? 0) - (b.timeSinceRoundStartMillis ?? b.roundTime ?? 0));
    if (bajas[0] && (bajas[0].killer || bajas[0].de) === puuid) primeras++;
  }
  const rondas = yo.stats.roundsPlayed || (match.roundResults || []).length || 0;
  const cola = String(info.queueId || '').toLowerCase();
  return {
    id: info.matchId,
    fecha: info.gameStartMillis ? new Date(info.gameStartMillis).toISOString() : null,
    cola,
    competitiva: cola === 'competitive' || info.isRanked === true,
    mapa: nombreMapa(info.mapId, contenido),
    agente: (contenido.agentes && contenido.agentes[String(yo.characterId || '').toLowerCase()]) || null,
    victoria: !!(mio && mio.won),
    empate: !!(mio && rival && !mio.won && !rival.won),
    marcador: mio && rival ? `${mio.roundsWon}-${rival.roundsWon}` : null,
    tier: yo.competitiveTier || 0,
    kills: yo.stats.kills || 0,
    muertes: yo.stats.deaths || 0,
    asistencias: yo.stats.assists || 0,
    acs: rondas ? Math.round((yo.stats.score || 0) / rondas) : null,
    rondas,
    dano,
    headshots: cabeza,
    disparos: cabeza + cuerpo + piernas,
    cuerpo,
    piernas,
    primeras,
  };
}

/** Suma una partida a los totales (pura). */
export function sumarTotales(t, p) {
  const n = { ...t };
  const s = (k, v) => { n[k] = (n[k] || 0) + (v || 0); };
  s('partidas', 1);
  if (p.competitiva) { s('competitivas', 1); if (p.victoria) s('victorias', 1); else if (!p.empate) s('derrotas', 1); }
  s('kills', p.kills); s('muertes', p.muertes); s('asistencias', p.asistencias); s('dano', p.dano); s('rondas', p.rondas);
  s('headshots', p.headshots); s('cuerpo', p.cuerpo); s('piernas', p.piernas); s('disparos', p.disparos); s('primeras', p.primeras);
  n.max_kills = Math.max(n.max_kills || 0, p.kills || 0);
  n.max_acs = Math.max(n.max_acs || 0, p.acs || 0);
  if (p.agente) {
    n.agentes = { ...(n.agentes || {}) };
    const a = n.agentes[p.agente] || { partidas: 0, victorias: 0, kills: 0, muertes: 0 };
    n.agentes[p.agente] = { partidas: a.partidas + 1, victorias: a.victorias + (p.victoria ? 1 : 0), kills: a.kills + p.kills, muertes: a.muertes + p.muertes };
  }
  return n;
}

/** Lee lo nuevo de un jugador y devuelve sus datos actualizados (no escribe en D1). */
export async function sincronizarJugador(env, fila, { estado = null, fetchImpl = fetch } = {}) {
  const region = REGIONES_VAL.includes(fila.region) ? fila.region : 'na';
  let datos = {};
  try { datos = fila.datos ? JSON.parse(fila.datos) : {}; } catch { datos = {}; }
  const lista = await riotGet(env, `https://${region}.api.riotgames.com/val/match/v1/matchlists/by-puuid/${encodeURIComponent(fila.puuid)}`, fetchImpl);
  const historial = ((lista && lista.history) || []).slice().sort((a, b) => (b.gameStartTimeMillis || 0) - (a.gameStartTimeMillis || 0));
  const contadas = new Set(datos.contadas || []);
  const pendientes = historial.filter((h) => !contadas.has(h.matchId)).slice(0, PARTIDAS_POR_JUGADOR);
  const contenido = pendientes.length ? await contenidoVal(env, region, estado, fetchImpl) : { agentes: {}, mapas: {} };
  let totales = datos.totales || {};
  const partidas = [...(datos.partidas || [])];
  let pico = datos.pico_id || 0;
  for (const h of pendientes) {
    const m = await riotGet(env, `https://${region}.api.riotgames.com/val/match/v1/matches/${encodeURIComponent(h.matchId)}`, fetchImpl);
    contadas.add(h.matchId);
    const p = m && resumirPartida(m, fila.puuid, contenido);
    if (!p) continue;
    totales = sumarTotales(totales, p);
    if (p.competitiva && p.tier >= 3) pico = Math.max(pico, p.tier);
    partidas.push(p);
  }
  partidas.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const unicas = [];
  const vistos = new Set();
  for (const p of partidas) if (!vistos.has(p.id)) { vistos.add(p.id); unicas.push(p); }
  const ultimaComp = unicas.find((p) => p.competitiva && p.tier >= 3);
  return {
    ...datos,
    region,
    tier_id: ultimaComp ? ultimaComp.tier : datos.tier_id || null,
    pico_id: pico || null,
    totales,
    partidas: unicas.slice(0, PARTIDAS_GUARDADAS),
    contadas: [...contadas].slice(-CONTADAS_MAX),
    historial: historial.length,
    sincronizado: new Date().toISOString(),
    pendientes_historial: Math.max(0, historial.filter((h) => !contadas.has(h.matchId)).length),
  };
}

async function guardarSync(env, fila, opts) {
  const datos = await sincronizarJugador(env, fila, opts);
  await env.DB.prepare("UPDATE integ_riot SET datos = ?, region = ?, actualizado = datetime('now') WHERE auth0_sub = ?")
    .bind(JSON.stringify(datos), datos.region, fila.auth0_sub).run();
  return datos;
}

/** Cron: cada CADA_MS sincroniza a los jugadores conectados que llevan más tiempo sin actualizar. */
export async function cronRiot(env, estado, opts = {}) {
  if (!configurado(env)) return { omitido: true, motivo: 'sin_claves' };
  const prev = await estado(env, 'riot_sync').catch(() => null);
  const ahora = opts.ahora || Date.now();
  if (!opts.forzar && prev && ahora - Number(prev) < CADA_MS) return { omitido: true };
  await estado(env, 'riot_sync', String(ahora));
  const filas = (await env.DB.prepare('SELECT auth0_sub, puuid, region, datos FROM integ_riot WHERE verificado = 1 AND puuid IS NOT NULL ORDER BY actualizado ASC LIMIT ?').bind(JUGADORES_POR_RONDA).all()).results || [];
  let ok = 0;
  const errores = [];
  for (const f of filas) {
    try { await guardarSync(env, f, { estado, fetchImpl: opts.fetchImpl }); ok++; } catch (e) {
      errores.push(String((e && e.message) || e));
      // Sin poder leerlo, se pasa al final de la cola para no bloquear a los demás.
      await env.DB.prepare("UPDATE integ_riot SET actualizado = datetime('now') WHERE auth0_sub = ?").bind(f.auth0_sub).run().catch(() => null);
      if (e && e.status === 429) break;
    }
  }
  return { ok, jugadores: filas.length, errores };
}

/* ================================================================ RSO */

async function intercambiar(env, code, fetchImpl = fetch) {
  const r = await fetchImpl(RSO_TOKEN, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      Authorization: 'Basic ' + btoa(env.RIOT_RSO_CLIENT_ID + ':' + env.RIOT_RSO_CLIENT_SECRET),
    },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(env) }),
  }).catch(() => null);
  if (!r || !r.ok) return null;
  const t = await r.json().catch(() => null);
  if (!t || !t.access_token) return null;
  const c = await fetchImpl(CUENTAS + '/riot/account/v1/accounts/me', { headers: { Authorization: 'Bearer ' + t.access_token } }).catch(() => null);
  if (!c || !c.ok) return null;
  const cuenta = await c.json().catch(() => null);
  if (!cuenta || !cuenta.puuid) return null;
  const sh = await riotGet(env, `${CUENTAS}/riot/account/v1/active-shards/by-game/val/by-puuid/${encodeURIComponent(cuenta.puuid)}`, fetchImpl).catch(() => null);
  const region = sh && REGIONES_VAL.includes(String(sh.activeShard).toLowerCase()) ? String(sh.activeShard).toLowerCase() : 'na';
  return { puuid: cuenta.puuid, nombre: cuenta.gameName || '', tag: cuenta.tagLine || '', region };
}

const ERRORES_LISTO = {
  cancelado: 'Cancelaste el inicio de sesión con Riot.',
  estado_invalido: 'El enlace caducó. Vuelve a pulsar «Conectar con Riot».',
  intercambio: 'Riot no confirmó tu cuenta. Inténtalo de nuevo.',
  no_configurado: 'La conexión con Riot todavía no está activa en VANTS.',
  cuenta_en_uso: 'Esa cuenta de Riot ya está conectada a otro perfil de VANTS.',
};

function paginaListo(ok, error, nick) {
  const titulo = ok ? '¡Cuenta de Riot conectada!' : 'No se pudo conectar tu cuenta de Riot';
  const texto = ok
    ? `${nick ? nick + ' ya está' : 'Ya está'} vinculado a VANTS. Tus partidas se importan en unos minutos. Ya puedes cerrar esta ventana.`
    : ERRORES_LISTO[error] || 'Inténtalo de nuevo en unos minutos.';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return new Response(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VANTS · Riot</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0c10;color:#fff;font:15px/1.5 Inter,system-ui,sans-serif}
main{max-width:420px;padding:32px;border-radius:16px;background:#15161d;border:1px solid #ffffff14;text-align:center}
h1{font-size:20px;margin:0 0 10px;color:${ok ? '#2ee6a6' : '#ff4655'}}p{color:#b5b8c4;margin:0 0 18px}a{color:#fff;background:#ff4655;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:700}</style></head>
<body><main><h1>${esc(titulo)}</h1><p>${esc(texto)}</p><a href="https://vants.cc/perfil">Ir a mi perfil</a></main></body></html>`,
    { status: ok ? 200 : 400, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-vants-riot': ok ? 'ok' : String(error || 'error') } },
  );
}

export async function rutasRiot(req, env, url, p, m, H) {
  const db = env.DB;
  if (p === '/auth/riot/listo' && m === 'GET') {
    return paginaListo(url.searchParams.get('ok') === '1', url.searchParams.get('error'), url.searchParams.get('nick'));
  }
  if (p === '/auth/riot/callback' && m === 'GET') {
    const listo = (q) => new Response(null, { status: 302, headers: { location: siteBase(env) + '/auth/riot/listo?' + new URLSearchParams(q), 'cache-control': 'no-store' } });
    if (!configurado(env)) return listo({ error: 'no_configurado' });
    if (url.searchParams.get('error')) return listo({ error: url.searchParams.get('error') === 'access_denied' ? 'cancelado' : 'intercambio' });
    const state = url.searchParams.get('state') || '';
    const code = url.searchParams.get('code') || '';
    await asegurarRiot(db);
    const st = await db.prepare(`SELECT auth0_sub FROM integ_riot_rso WHERE state = ? AND creado > datetime('now', '-${ESTADO_TTL_MIN} minutes')`).bind(state).first();
    await db.prepare(`DELETE FROM integ_riot_rso WHERE state = ? OR creado < datetime('now', '-${ESTADO_TTL_MIN} minutes')`).bind(state).run();
    if (!st || !code) return listo({ error: 'estado_invalido' });
    const cuenta = await intercambiar(env, code, H.fetchImpl);
    if (!cuenta) return listo({ error: 'intercambio' });
    const otro = await db.prepare('SELECT auth0_sub FROM integ_riot WHERE puuid = ? AND auth0_sub != ?').bind(cuenta.puuid, st.auth0_sub).first();
    if (otro) return listo({ error: 'cuenta_en_uso' });
    await db.prepare(
      `INSERT INTO integ_riot (auth0_sub, nombre, tag, region, puuid, verificado, datos, actualizado) VALUES (?, ?, ?, ?, ?, 1, NULL, '1970-01-01 00:00:00')
       ON CONFLICT(auth0_sub) DO UPDATE SET nombre = excluded.nombre, tag = excluded.tag, region = excluded.region,
         datos = CASE WHEN integ_riot.puuid = excluded.puuid THEN integ_riot.datos ELSE NULL END,
         puuid = excluded.puuid, verificado = 1, actualizado = '1970-01-01 00:00:00'`,
    ).bind(st.auth0_sub, cuenta.nombre, cuenta.tag, cuenta.region, cuenta.puuid).run();
    return listo({ ok: '1', nick: cuenta.nombre + '#' + cuenta.tag });
  }

  if (!['/riot/conectar', '/riot/desconectar', '/riot/estado', '/riot/sincronizar'].includes(p)) return null;
  const sub = await H.usuario(req, env);

  if (p === '/riot/estado' && m === 'GET') {
    const f = await db.prepare('SELECT nombre, tag, region, puuid, verificado, datos FROM integ_riot WHERE auth0_sub = ?').bind(sub).first();
    let d = null;
    try { d = f && f.datos ? JSON.parse(f.datos) : null; } catch { d = null; }
    return H.json({
      ok: true, disponible: configurado(env),
      conectado: !!(f && f.verificado && f.puuid), riot: f ? f.nombre + '#' + f.tag : null, region: f ? f.region : null,
      sincronizado: d ? d.sincronizado || null : null, partidas: d && d.totales ? d.totales.partidas || 0 : 0, pendientes: d ? d.pendientes_historial || 0 : null,
    });
  }
  if (p === '/riot/conectar' && m === 'POST') {
    if (!configurado(env)) return H.json({ ok: false, error: 'riot_no_configurado' }, 503);
    await asegurarRiot(db);
    const state = aleatorio();
    await db.prepare('INSERT INTO integ_riot_rso (state, auth0_sub) VALUES (?, ?)').bind(state, sub).run();
    const u = new URL(RSO_AUTORIZAR);
    u.searchParams.set('client_id', env.RIOT_RSO_CLIENT_ID);
    u.searchParams.set('redirect_uri', redirectUri(env));
    u.searchParams.set('response_type', 'code');
    u.searchParams.set('scope', 'openid');
    u.searchParams.set('state', state);
    return H.json({ ok: true, url: u.toString() });
  }
  if (p === '/riot/desconectar' && m === 'POST') {
    await db.prepare('UPDATE integ_riot SET puuid = NULL, verificado = 0, datos = NULL WHERE auth0_sub = ?').bind(sub).run();
    return H.json({ ok: true });
  }
  if (p === '/riot/sincronizar' && m === 'POST') {
    if (!configurado(env)) return H.json({ ok: false, error: 'riot_no_configurado' }, 503);
    const f = await db.prepare('SELECT auth0_sub, puuid, region, datos, actualizado FROM integ_riot WHERE auth0_sub = ? AND verificado = 1 AND puuid IS NOT NULL').bind(sub).first();
    if (!f) return H.json({ ok: false, error: 'riot_no_conectado' }, 409);
    // Como mucho una vez por minuto por jugador.
    const reciente = await db.prepare("SELECT 1 FROM integ_riot WHERE auth0_sub = ? AND actualizado > datetime('now', '-1 minute')").bind(sub).first();
    if (reciente) return H.json({ ok: false, error: 'espera_un_minuto' }, 429);
    try {
      const d = await guardarSync(env, f, { estado: H.estado, fetchImpl: H.fetchImpl });
      return H.json({ ok: true, partidas: d.totales.partidas || 0, pendientes: d.pendientes_historial });
    } catch (e) {
      return H.json({ ok: false, error: String((e && e.message) || e) }, 502);
    }
  }
  return H.json({ ok: false, error: 'no_encontrado' }, 404);
}
