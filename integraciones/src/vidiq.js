// VANTS · Integraciones · vidIQ (MCP) para VANTS Control
// -----------------------------------------------------------------------------
// Cliente MCP mínimo (Streamable HTTP, JSON-RPC 2.0) contra el servidor oficial
// de vidIQ: https://mcp.vidiq.com/mcp con Authorization: Bearer VIDIQ_MCP_TOKEN.
// Flujo: initialize → notifications/initialized → tools/call (con Mcp-Session-Id
// si el servidor lo devuelve). Las respuestas pueden llegar como JSON o como SSE.
//
// Cada llamada de vidIQ gasta créditos: se aplica un tope diario global
// (VIDIQ_DAILY_GLOBAL_CAP, por defecto 20) contado en D1 (integ_estado).

export const VIDIQ_MCP_URL = 'https://mcp.vidiq.com/mcp';
export const VIDIQ_CANAL_POR_DEFECTO = '@feispla';
const PROTOCOLO = '2025-06-18';

const fn = (name, description, properties, required = []) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required, additionalProperties: false } } });

export const HERRAMIENTAS_VIDIQ = [
  fn('vidiq_canal', 'vidIQ: crecimiento y estadísticas de un canal de YouTube (suscriptores, vistas, vídeos) en los últimos 30 días. Gasta créditos.', { canal: { type: 'string', description: 'handle (@feispla) o ID UC…; por defecto el canal de VANTS' } }),
  fn('vidiq_palabras_clave', 'vidIQ: investigación de palabras clave de YouTube (volumen, competencia, preguntas o tendencias al alza). Gasta créditos.', {
    keyword: { type: 'string' },
    modo: { type: 'string', enum: ['research', 'questions', 'rising'], description: 'research por defecto; rising usa keyword como nicho' },
    pais: { type: 'string', description: 'código ISO de 2 letras, p. ej. VE' },
  }, ['keyword']),
  fn('vidiq_tendencias', 'vidIQ: vídeos de YouTube que más crecen ahora sobre un tema (vistas por hora). Gasta créditos.', {
    tema: { type: 'string' },
    formato: { type: 'string', enum: ['long', 'short'] },
    idioma: { type: 'string', description: 'es, en, pt… o all' },
  }, ['tema']),
];

/** Traduce la herramienta de VANTS Control a la herramienta MCP de vidIQ y sus argumentos. */
export function mapearVidiq(nombre, a = {}, env = {}) {
  const goal = 'Ayudar al canal de esports VANTS GAMES a crecer en YouTube';
  if (nombre === 'vidiq_canal') {
    const canal = String(a.canal || env.YOUTUBE_HANDLE || VIDIQ_CANAL_POR_DEFECTO).trim();
    const c = /^UC[\w-]{22}$/.test(canal) ? canal : '@' + canal.replace(/^@/, '');
    if (!/^(@[\w.\-]{2,40}|UC[\w-]{22})$/.test(c)) return { error: 'canal_invalido' };
    return { tool: 'vidiq_channel_stats', args: { channelId: c, userGoal: goal } };
  }
  if (nombre === 'vidiq_palabras_clave') {
    const kw = String(a.keyword || '').trim().slice(0, 150);
    if (kw.length < 2) return { error: 'keyword_vacia' };
    const modo = ['research', 'questions', 'rising'].includes(a.modo) ? a.modo : 'research';
    const args = { mode: modo, limit: 15, userGoal: goal };
    if (modo === 'rising') args.niche = kw; else args.keyword = kw;
    if (/^[A-Za-z]{2}$/.test(String(a.pais || '')) && modo === 'research') args.country = String(a.pais).toUpperCase();
    return { tool: 'vidiq_keyword_research', args };
  }
  if (nombre === 'vidiq_tendencias') {
    const tema = String(a.tema || '').trim().slice(0, 200);
    if (tema.length < 2) return { error: 'tema_vacio' };
    const idiomas = ['all', 'en', 'es', 'pt', 'ja', 'ru', 'ko', 'de', 'fr', 'it', 'tr', 'pl'];
    return { tool: 'vidiq_trending_videos', args: { titleQuery: tema, videoFormat: a.formato === 'short' ? 'short' : 'long', sortBy: 'recentVph', limit: 10, videoTitleLanguage: idiomas.includes(a.idioma) ? a.idioma : 'es', userGoal: goal } };
  }
  return null;
}

/** Lee un cuerpo JSON-RPC que puede venir como JSON plano o como eventos SSE. */
export function leerRpc(texto, id) {
  const t = String(texto || '').trim();
  if (!t) return null;
  if (t.startsWith('{') || t.startsWith('[')) {
    const d = JSON.parse(t);
    const arr = Array.isArray(d) ? d : [d];
    return arr.find((m) => m && m.id === id) || arr[0];
  }
  let ultimo = null;
  for (const linea of t.split(/\r?\n/)) {
    if (!linea.startsWith('data:')) continue;
    try { const m = JSON.parse(linea.slice(5).trim()); if (m && m.id === id) return m; ultimo = m; } catch { /* evento no JSON */ }
  }
  return ultimo;
}

async function rpc(env, fetchImpl, sesion, cuerpo) {
  const headers = {
    authorization: 'Bearer ' + env.VIDIQ_MCP_TOKEN,
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'mcp-protocol-version': PROTOCOLO,
  };
  if (sesion) headers['mcp-session-id'] = sesion;
  const r = await fetchImpl(env.VIDIQ_MCP_URL || VIDIQ_MCP_URL, { method: 'POST', headers, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(30_000) });
  return r;
}

/** Llama a una herramienta MCP de vidIQ y devuelve el texto del resultado. */
export async function llamarVidiq(env, tool, args, fetchImpl = fetch) {
  const init = await rpc(env, fetchImpl, null, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: PROTOCOLO, capabilities: {}, clientInfo: { name: 'vants-control', version: '1.0.0' } } });
  if (init.status === 401 || init.status === 403) return { error: 'vidiq_no_autorizado' };
  if (!init.ok) return { error: 'vidiq_' + init.status };
  const sesion = init.headers.get('mcp-session-id');
  const ri = leerRpc(await init.text(), 1);
  if (!ri || ri.error) return { error: 'vidiq_initialize' };
  await rpc(env, fetchImpl, sesion, { jsonrpc: '2.0', method: 'notifications/initialized' }).catch(() => null);
  const r = await rpc(env, fetchImpl, sesion, { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: tool, arguments: args } });
  if (!r.ok) return { error: 'vidiq_' + r.status };
  const m = leerRpc(await r.text(), 2);
  if (!m) return { error: 'vidiq_sin_respuesta' };
  if (m.error) return { error: 'vidiq_' + (m.error.code || 'error'), detalle: String(m.error.message || '').slice(0, 200) };
  const res = m.result || {};
  const texto = (res.content || []).filter((c) => c && c.type === 'text').map((c) => c.text).join('\n').slice(0, 5000);
  return res.isError ? { error: 'vidiq_herramienta', detalle: texto.slice(0, 300) } : { herramienta: tool, resultado: texto };
}

/** Tope diario global de llamadas (créditos). Devuelve false si se alcanzó. */
export async function reservarCupoVidiq(env, hoy = new Date().toISOString().slice(0, 10)) {
  const tope = Math.max(0, Number(env.VIDIQ_DAILY_GLOBAL_CAP ?? 20) || 0);
  if (!env.DB) return true;
  const clave = 'vidiq_uso:' + hoy;
  // Incremento atómico: una sola sentencia que suma y devuelve el nuevo valor.
  const fila = await env.DB.prepare(
    "INSERT INTO integ_estado (clave, valor) VALUES (?, '1') ON CONFLICT(clave) DO UPDATE SET valor = CAST(valor AS INTEGER) + 1 RETURNING valor",
  ).bind(clave).first().catch(() => null);
  if (!fila) return false;
  if (Number(fila.valor) > tope) return false;
  return true;
}

/** Punto de entrada para control.js. undefined si el nombre no es de vidIQ. */
export async function ejecutarVidiq(env, nombre, args, fetchImpl = fetch) {
  const m = mapearVidiq(nombre, args, env);
  if (m === null) return undefined;
  if (m.error) return m;
  if (!env.VIDIQ_MCP_TOKEN) return { error: 'falta_VIDIQ_MCP_TOKEN' };
  if (!(await reservarCupoVidiq(env))) return { error: 'vidiq_tope_diario', tope: Number(env.VIDIQ_DAILY_GLOBAL_CAP ?? 20) };
  return llamarVidiq(env, m.tool, m.args, fetchImpl);
}
