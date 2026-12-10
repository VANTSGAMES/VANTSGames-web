// VANTS · Integraciones · avisos de la web al staff en Discord, un canal por tema
// -----------------------------------------------------------------------------
// El bot oficial de VANTS publica en el canal configurado para cada categoría
// (tabla discord_channels, la misma que gestiona /vants canal):
//   pagos        → compras de Stripe (tabla purchases)
//   solicitudes  → formularios de la web y solicitudes de VANTS PC
//   contratos    → formularios de empresas, patrocinios y servicios
//   errores      → errores 5xx del Worker de API (agrupados por ruta)
//   ia           → asistente de IA (Gemini): fallos, cambio de modelo y resumen por hora
// Nunca se envía el texto que escribe el usuario a la IA, ni correos completos.
// Best-effort: si Discord falla o no hay canal, la web sigue funcionando.

const API = 'https://discord.com/api/v10';
const WEB = 'https://vants.cc';

export const COLORES = { pagos: 0x57f287, solicitudes: 0x5865f2, contratos: 0xfaa61a, errores: 0xe30613, ia: 0x9b59b6 };
const EMOJI = { pagos: '💳', solicitudes: '📥', contratos: '📄', errores: '⚠️', ia: '🧠' };

const corto = (s, n) => {
  const t = String(s ?? '').replace(/@(everyone|here)/gi, '@​$1').replace(/<@[!&]?\d+>/g, '@usuario').trim();
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
};

// Oculta la parte local de un correo: «fe***@gmail.com».
export function correoOculto(email) {
  const m = /^([^@\s]{1,64})@([^@\s]+)$/.exec(String(email || '').trim());
  if (!m) return '—';
  return m[1].slice(0, 2) + '***@' + m[2];
}

export function importe(cents, moneda) {
  const n = Number(cents);
  if (!Number.isFinite(n)) return '—';
  return (n / 100).toFixed(2) + ' ' + String(moneda || '').toUpperCase();
}

// Mensaje de Discord a partir de un aviso (puro, sin red).
export function mensajeAviso(categoria, aviso) {
  const embed = {
    title: corto((EMOJI[categoria] ? EMOJI[categoria] + ' ' : '') + (aviso.titulo || categoria), 240),
    color: COLORES[categoria] ?? 0xe30613,
    footer: { text: 'VANTS · ' + categoria + ' · vants.cc' },
    timestamp: (aviso.fecha ? new Date(aviso.fecha) : new Date()).toISOString(),
  };
  if (aviso.descripcion) embed.description = corto(aviso.descripcion, 1500);
  const campos = (aviso.campos || []).filter((c) => c && c.valor != null && String(c.valor).trim() !== '');
  if (campos.length) embed.fields = campos.slice(0, 10).map((c) => ({ name: corto(c.nombre, 60), value: corto(c.valor, 300), inline: c.enLinea !== false }));
  if (aviso.url && /^https:\/\//.test(aviso.url)) embed.url = aviso.url;
  return { embeds: [embed], allowed_mentions: { parse: [] } };
}

async function canalDe(env, categoria) {
  const c = await env.DB.prepare('SELECT channel_id FROM discord_channels WHERE category = ? LIMIT 1').bind(categoria).first().catch(() => null);
  return c && c.channel_id ? String(c.channel_id) : null;
}

// Publica un aviso en el canal de su categoría con el token del bot de VANTS.
export async function avisarCanal(env, categoria, aviso, { fetchImpl = fetch } = {}) {
  if (!env.DISCORD_BOT_TOKEN) return { enviado: false, motivo: 'falta_DISCORD_BOT_TOKEN' };
  const canal = await canalDe(env, categoria);
  if (!canal) return { enviado: false, motivo: 'sin_canal_' + categoria };
  const r = await fetchImpl(API + '/channels/' + canal + '/messages', {
    method: 'POST',
    headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify(mensajeAviso(categoria, aviso)),
    signal: AbortSignal.timeout(6000),
  });
  return { enviado: r.ok, status: r.status, canal };
}

// Evita repetir el mismo aviso: como mucho uno por clave cada `minutos`.
async function primeraVez(env, estado, clave, minutos, ahora) {
  const previo = Number(await estado(env, 'aviso:' + clave).catch(() => 0)) || 0;
  if (ahora.getTime() - previo < minutos * 60000) return false;
  await estado(env, 'aviso:' + clave, String(ahora.getTime()));
  return true;
}

// ── errores ─────────────────────────────────────────────────────────────────
export async function avisarErrorWeb(env, estado, { metodo, ruta, error }, { fetchImpl = fetch, ahora = new Date() } = {}) {
  const rutaBase = String(ruta || '/').replace(/\/[0-9a-f-]{8,}(?=\/|$)/gi, '/:id').slice(0, 120);
  if (!(await primeraVez(env, estado, 'error:' + rutaBase, 15, ahora))) return { enviado: false, motivo: 'repetido' };
  return avisarCanal(env, 'errores', {
    titulo: 'Error 502 en la API de la web',
    descripcion: '`' + corto(error, 900) + '`',
    campos: [{ nombre: 'Ruta', valor: String(metodo || 'GET') + ' ' + rutaBase }, { nombre: 'Worker', valor: 'vants-integraciones' }],
    fecha: ahora,
  }, { fetchImpl });
}

// ── IA (Gemini) ─────────────────────────────────────────────────────────────
const horaDe = (d) => d.toISOString().slice(0, 13); // «2026-12-10T05»

// Se llama tras cada consulta al asistente. Cuenta el uso de la hora y avisa al
// momento si Gemini falla o hubo que pasar al modelo de respaldo.
export async function registrarIA(env, estado, { ok, modelo, respaldo = false, error = null }, { fetchImpl = fetch, ahora = new Date() } = {}) {
  const clave = 'ia_uso:' + horaDe(ahora);
  let uso = {};
  try { uso = JSON.parse((await estado(env, clave)) || '{}') || {}; } catch { uso = {}; }
  uso.consultas = (uso.consultas || 0) + 1;
  if (!ok) uso.fallos = (uso.fallos || 0) + 1;
  if (respaldo) uso.respaldo = (uso.respaldo || 0) + 1;
  if (modelo) uso.modelos = { ...(uso.modelos || {}), [modelo]: ((uso.modelos || {})[modelo] || 0) + 1 };
  await estado(env, clave, JSON.stringify(uso));
  if (ok && !respaldo) return { enviado: false, motivo: 'normal' };
  const tipo = ok ? 'respaldo' : 'fallo';
  if (!(await primeraVez(env, estado, 'ia:' + tipo, 10, ahora))) return { enviado: false, motivo: 'repetido' };
  return avisarCanal(env, 'ia', {
    titulo: ok ? 'Gemini: se usó el modelo de respaldo' : 'Gemini no respondió',
    descripcion: error ? '`' + corto(error, 600) + '`' : null,
    campos: [{ nombre: 'Modelo', valor: modelo || '—' }, { nombre: 'Modo', valor: 'Gemini (Cloudflare Worker)' }],
    fecha: ahora,
  }, { fetchImpl });
}

// Cron: publica una vez el resumen de la hora anterior (solo si hubo consultas).
export async function resumenIA(env, estado, { fetchImpl = fetch, ahora = new Date() } = {}) {
  const hora = horaDe(new Date(ahora.getTime() - 3600000));
  if ((await estado(env, 'ia_resumen')) === hora) return { enviado: false, motivo: 'hecho' };
  let uso = null;
  try { uso = JSON.parse((await estado(env, 'ia_uso:' + hora)) || 'null'); } catch { uso = null; }
  if (!uso || !uso.consultas) { await estado(env, 'ia_resumen', hora); return { enviado: false, motivo: 'sin_uso' }; }
  const r = await avisarCanal(env, 'ia', {
    titulo: 'Asistente IA · resumen ' + hora.slice(11) + ':00 UTC',
    campos: [
      { nombre: 'Consultas', valor: String(uso.consultas) },
      { nombre: 'Fallos', valor: String(uso.fallos || 0) },
      { nombre: 'Respaldo', valor: String(uso.respaldo || 0) },
      { nombre: 'Modelos', valor: Object.entries(uso.modelos || {}).map(([m, n]) => m + ': ' + n).join('\n') || '—', enLinea: false },
    ],
    fecha: ahora,
  }, { fetchImpl });
  if (r.enviado || /^sin_canal|^falta_/.test(r.motivo || '')) await estado(env, 'ia_resumen', hora);
  return r;
}

// ── pagos, solicitudes y contratos (cron sobre D1) ──────────────────────────
const ES_CONTRATO = /contrat|patrocin|sponsor|empresa|marca|servici|corporat|acuerdo|alianza|b2b/i;

export const FUENTES = [
  {
    id: 'pagos', categoria: 'pagos',
    sql: "SELECT id, product, tier, amount_cents, currency, payment_provider, payment_status, period, created_at AS creado FROM purchases WHERE (created_at > ? OR (created_at = ? AND id > ?)) ORDER BY created_at, id LIMIT ?",
    aviso: (r) => ({
      titulo: 'Pago ' + (r.payment_status === 'paid' ? 'recibido' : r.payment_status) + ': ' + (r.product || 'compra'),
      campos: [
        { nombre: 'Importe', valor: importe(r.amount_cents, r.currency) },
        { nombre: 'Plan', valor: [r.tier, r.period === 'mo' ? 'mensual' : r.period === 'yr' ? 'anual' : r.period === 'one_time' ? 'pago único' : null].filter(Boolean).join(' · ') },
        { nombre: 'Proveedor', valor: r.payment_provider },
      ],
      fecha: r.creado,
    }),
  },
  {
    id: 'formularios', categoria: null, iso: true,
    sql: "SELECT id, tipo, nombre, email, juego, torneo_slug, organizacion, asunto, creado_en AS creado FROM vants_formularios_envios WHERE (creado_en > ? OR (creado_en = ? AND id > ?)) ORDER BY creado_en, id LIMIT ?",
    categoriaDe: (r) => (ES_CONTRATO.test(String(r.tipo) + ' ' + String(r.asunto || '')) ? 'contratos' : 'solicitudes'),
    aviso: (r) => ({
      titulo: 'Formulario «' + (r.tipo || 'web') + '»' + (r.asunto ? ': ' + r.asunto : ''),
      campos: [
        { nombre: 'Nombre', valor: r.nombre },
        { nombre: 'Correo', valor: correoOculto(r.email) },
        { nombre: 'Organización', valor: r.organizacion },
        { nombre: 'Juego', valor: r.juego },
        { nombre: 'Torneo', valor: r.torneo_slug },
      ],
      url: r.torneo_slug ? WEB + '/torneos/' + encodeURIComponent(r.torneo_slug) : null,
      fecha: r.creado,
    }),
  },
  {
    id: 'solicitudes_pc', categoria: 'solicitudes', iso: true,
    sql: "SELECT id, requester, email, request_type, platform, priority, summary, created_at AS creado FROM banter_requests WHERE (created_at > ? OR (created_at = ? AND id > ?)) ORDER BY created_at, id LIMIT ?",
    aviso: (r) => ({
      titulo: 'Solicitud de VANTS PC: ' + (r.request_type || 'general'),
      descripcion: r.summary,
      campos: [
        { nombre: 'Quién', valor: r.requester },
        { nombre: 'Correo', valor: correoOculto(r.email) },
        { nombre: 'Prioridad', valor: r.priority },
        { nombre: 'Plataforma', valor: r.platform },
      ],
      fecha: r.creado,
    }),
  },
];

const fechaSql = (d) => d.toISOString().slice(0, 19).replace('T', ' ');

// Igual que los clips: cursor {creado, id} por fuente en integ_estado. La primera
// vez arranca en «ahora» para no anunciar lo antiguo; si Discord falla, el cursor
// no avanza y se reintenta en el siguiente ciclo.
export async function vigilarNovedades(env, estado, { fetchImpl = fetch, ahora = new Date(), max = 5, fuentes = FUENTES } = {}) {
  const out = {};
  for (const f of fuentes) {
    const clave = 'avisos_' + f.id;
    let cur = null;
    try { cur = JSON.parse((await estado(env, clave)) || 'null'); } catch { cur = null; }
    if (!cur || !cur.creado) {
      // Cada tabla guarda la fecha en su formato («2026-12-10 05:00:00» o ISO con Z).
      const creado = f.iso ? ahora.toISOString().slice(0, 19) + 'Z' : fechaSql(ahora);
      await estado(env, clave, JSON.stringify({ creado, id: '' }));
      out[f.id] = 'inicio';
      continue;
    }
    let filas = [];
    try {
      filas = (await env.DB.prepare(f.sql).bind(cur.creado, cur.creado, String(cur.id || ''), max).all()).results || [];
    } catch (e) {
      out[f.id] = 'db:' + String(e).slice(0, 60);
      continue;
    }
    let n = 0;
    for (const fila of filas) {
      const categoria = f.categoria || f.categoriaDe(fila);
      const r = await avisarCanal(env, categoria, f.aviso(fila), { fetchImpl }).catch((e) => ({ enviado: false, motivo: String(e) }));
      if (!r.enviado) { out[f.id] = r.motivo || 'http_' + r.status; break; }
      n++;
      await estado(env, clave, JSON.stringify({ creado: fila.creado, id: String(fila.id) }));
    }
    if (!out[f.id]) out[f.id] = n;
  }
  return out;
}
