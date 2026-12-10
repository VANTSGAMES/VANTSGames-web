// VANTS · Integraciones · Asistente IA de Ayuda Web (/ai/estado y /ai/asistente)
// -----------------------------------------------------------------------------
// Resuelve dudas de usuarios y visitantes sobre el funcionamiento de https://vants.cc
// usando Gemini en servidor (con respaldo para Firebase AI Logic + App Check).
// Valida `X-Firebase-AppCheck` cuando está presente y aplica límite por IP/usuario.

import { verificarAppCheckRequest } from './appCheck.js';

const DEFAULT_GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const FAST_MODEL = (env) => String((env && env.GEMINI_ROUTER_MODEL) || 'gemini-3.5-flash-lite').trim();
const SMART_MODEL = (env) => String((env && env.GEMINI_EXPERT_MODEL) || 'gemini-3.8-flash').trim();

const RATE_WINDOW_MS = 10 * 60_000;
const RATE_MAX_REQ = 25;
const rateBuckets = new Map();

export function resetAssistantRateLimitForTests() {
  rateBuckets.clear();
}

export const VANTS_WEB_KNOWLEDGE_PROMPT = [
  'Eres VANTS AI, el asistente oficial de soporte y guía interactiva de VANTS GAMES (https://vants.cc).',
  'Tu objetivo es resolver cualquier duda sobre cómo usar la web, las cuentas, los torneos, el ranking, los clips, los planes y las herramientas del ecosistema VANTS.',
  'Responde siempre en español claro, amigable, directo y conciso (máximo 5-7 líneas salvo que el usuario pida un tutorial paso a paso).',
  'Cuando recomiendes una sección de la web, escribe la ruta exacta entre barras (por ejemplo: /perfil/cuentas, /ranked, /torneos, /clips, /perfil/soporte) para que el usuario pueda hacer clic.',
  '',
  'MAPA OFICIAL DE VANTS GAMES (https://vants.cc):',
  '- Juegos competitivos oficiales (7): VALORANT, Counter-Strike 2 (CS2), Fortnite, EA SPORTS FC 27, Free Fire, League of Legends y Wild Rift.',
  '- Inicio (/): portada oficial, acceso rápido a las secciones competitivas.',
  '- Ranked (/ranked): ranking competitivo verificado (podio, tabla FACEIT CS2 y XP de VANTS).',
  '- Equipos (/equipos y /equipo-vants): equipos registrados, plantillas y fichas oficiales.',
  '- Sala (/sala): cuentas registradas de jugadores, perfiles públicos (/u/:pid) y estado en vivo.',
  '- Comunidad (/comunidad): directos en vivo de Twitch y Kick, Mis clips privados, Torneos y Tienda.',
  '- Acceso e inicio de sesión (/entrar y botón "Continuar con Google"): usa VANTS Identity con Google OAuth first-party. Iniciar sesión desbloquea perfil, clips privados, torneos, planes y tienda.',
  '- Mi perfil (/perfil): resumen del jugador, bandera de país, fecha de ingreso a VANTS, avatar e insignias.',
  '- Estadísticas (/perfil/estadisticas): rendimiento en FACEIT, VALORANT y Fortnite.',
  '- Cuentas vinculadas (/perfil/cuentas): conectar FACEIT, VALORANT (Riot ID), Discord, Steam, Twitch, Kick y Epic Games (Fortnite).',
  '- Configuración (/perfil/ajustes): nombre público, canales de directo Twitch/Kick, foto de perfil, banner subido desde tu PC y redes sociales.',
  '- Planes y Membresías (/perfil/membresia y /membresias): estado del plan activo y mejoras (Pase S4, VANTS Pro, VANTS Creator, Socio/VANTS).',
  '- Insignias y Logros (/perfil/logros): Vitrina de Insignias para elegir qué insignia se ve en tu avatar, logros conseguidos y progreso.',
  '- VANTS Cloud (/nube): preferencias competitivas, notas tácticas y seguimiento de torneos sincronizados en la nube (Firebase Firestore + App Check).',
  '- Clips privados (/clips): biblioteca privada y publicación de clips propios.',
  '- Torneos (/torneos, /torneos/crear, /agenda, /bracket, /ligas): torneos con bracket, inscripciones, calendario y resultados.',
  '- Tienda (/tienda): tienda oficial de VANTS GAMES.',
  '- Soporte (/perfil/soporte): envío de tickets para ayuda con cuentas, torneos, vínculos o pagos.',
  '- Apps oficiales (/apps): VANTS PC + Clipper para Windows (un solo instalador; el Clipper con Instant Replay F8, Medal y montajes 9:16 viene incluido dentro de VANTS PC; winget install VANTSGAMES.VANTS) y VANTS Android (app nativa solo para Android, APK). La app Android no tiene funciones de PC. También existe el Bot de Discord VANTS.',
  '',
  'REGLAS ESTRICTAS:',
  '- Nunca inventes precios, fechas de torneos concretos ni funciones que no estén en la lista anterior.',
  '- Nunca pidas contraseñas ni tokens privados al usuario.',
  '- Si hay un problema técnico de cuenta o pago que requiera intervención humana, sugiere abrir un ticket en /perfil/soporte.',
].join('\n');

function checkRateLimit(actorKey, nowMs = Date.now()) {
  if (rateBuckets.size > 1000) rateBuckets.clear();
  const cur = rateBuckets.get(actorKey);
  if (!cur || nowMs - cur.start >= RATE_WINDOW_MS) {
    rateBuckets.set(actorKey, { start: nowMs, count: 1 });
    return { allowed: true, remaining: RATE_MAX_REQ - 1 };
  }
  if (cur.count >= RATE_MAX_REQ) {
    return { allowed: false, remaining: 0 };
  }
  cur.count += 1;
  return { allowed: true, remaining: RATE_MAX_REQ - cur.count };
}

function sanitizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  const out = [];
  for (const item of rawHistory.slice(-8)) {
    if (!item || typeof item !== 'object') continue;
    const role = item.role === 'model' || item.role === 'assistant' ? 'model' : 'user';
    const text = String(item.text || item.content || '').trim().slice(0, 800);
    if (!text) continue;
    out.push({ role, parts: [{ text }] });
  }
  return out;
}

async function callGeminiAssistant(env, model, payload, fetchImpl = fetch) {
  const key = String((env && env.GEMINI_API_KEY) || '').trim();
  if (!key) throw new Error('gemini_no_configurado');
  const base = String((env && env.AI_GATEWAY_URL) || DEFAULT_GEMINI_BASE).replace(/\/+$/, '');
  const res = await fetchImpl(`${base}/${model}:generateContent?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) {
    const errTxt = await res.text().catch(() => '');
    throw new Error(`gemini_${res.status}:${errTxt.slice(0, 120)}`);
  }
  const data = await res.json().catch(() => null);
  const text = (data?.candidates?.[0]?.content?.parts || [])
    .map((p) => (typeof p?.text === 'string' ? p.text : ''))
    .join('')
    .trim();
  if (!text) throw new Error('gemini_respuesta_vacia');
  return text;
}

export async function rutasAsistenteAi(req, env, url, p, m, H, opts = {}) {
  if (p !== '/ai/estado' && p !== '/ai/asistente') return null;

  const fetchImpl = opts.fetchImpl || fetch;

  // Mantiene el contrato verificado por web-deploy.yml: sin sesión devuelve 401 sin_sesion.
  if (p === '/ai/estado' && m === 'GET') {
    const claims = await H.usuarioClaims(req, env);
    const appCheck = await verificarAppCheckRequest(req, env, { required: false, fetchImpl });
    return H.json({
      ok: true,
      sub: claims.sub,
      assistant: true,
      gemini_configured: Boolean(env && env.GEMINI_API_KEY),
      models: {
        fast: FAST_MODEL(env),
        smart: SMART_MODEL(env),
      },
      appcheck: {
        enabled: true,
        enforce: String((env && env.APPCHECK_ENFORCE) || '') === '1',
        verified: Boolean(appCheck.verified),
        app_id: appCheck.appId || null,
      },
    });
  }

  if (p === '/ai/asistente' && m === 'POST') {
    // Verifica Firebase App Check si viene en cabecera (rechaza tokens manipulados/expirados)
    // o de forma obligatoria si APPCHECK_ENFORCE=1.
    const appCheck = await verificarAppCheckRequest(req, env, { fetchImpl });
    if (!appCheck.ok) {
      return H.json({ ok: false, error: appCheck.error }, appCheck.status || 401);
    }

    const claims = await H.usuarioClaims(req, env).catch(() => null);
    const ip =
      (req.headers.get('cf-connecting-ip') ||
        req.headers.get('x-forwarded-for') ||
        'anon')
        .split(',')[0]
        .trim();
    const actorKey = claims?.sub ? `u:${claims.sub}` : `ip:${ip}`;
    const rl = checkRateLimit(actorKey);
    if (!rl.allowed) {
      return H.json({ ok: false, error: 'demasiadas_consultas_ai' }, 429);
    }

    const body = await req.json().catch(() => ({}));
    const message = String(body.message || body.prompt || '').trim().slice(0, 1200);
    if (message.length < 2) {
      return H.json({ ok: false, error: 'mensaje_vacio' }, 400);
    }
    const currentPath = String(body.currentPath || '/').trim().slice(0, 120);
    const history = sanitizeHistory(body.history);

    const userContext =
      `[Página actual del usuario: ${currentPath} | Sesión iniciada: ${claims ? 'sí' : 'no'}]\n` +
      message;

    const payload = {
      system_instruction: {
        parts: [{ text: VANTS_WEB_KNOWLEDGE_PROMPT }],
      },
      contents: [
        ...history,
        { role: 'user', parts: [{ text: userContext }] },
      ],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 650,
      },
    };

    const primaryModel = FAST_MODEL(env);
    const fallbackModel = SMART_MODEL(env);
    let reply = '';
    let usedModel = primaryModel;
    // Aviso al canal de IA del staff (solo métricas y errores, nunca el texto del usuario).
    const alUsar = typeof opts.alUsar === 'function' ? (d) => Promise.resolve(opts.alUsar(d)).catch(() => null) : async () => null;
    let respaldo = false;
    try {
      reply = await callGeminiAssistant(env, primaryModel, payload, fetchImpl);
    } catch (err) {
      if (fallbackModel !== primaryModel && String(err?.message || '') !== 'gemini_no_configurado') {
        usedModel = fallbackModel;
        respaldo = true;
        try {
          reply = await callGeminiAssistant(env, fallbackModel, payload, fetchImpl);
        } catch (err2) {
          await alUsar({ ok: false, modelo: fallbackModel, respaldo: true, error: String(err2?.message || err2) });
          throw err2;
        }
      } else {
        const code = String(err?.message || 'ai_no_disponible');
        await alUsar({ ok: false, modelo: primaryModel, error: code });
        return H.json({ ok: false, error: code === 'gemini_no_configurado' ? code : 'ai_no_disponible' }, 503);
      }
    }
    await alUsar({ ok: true, modelo: usedModel, respaldo });

    return H.json({
      ok: true,
      reply,
      model: usedModel,
      source: 'cloudflare_gemini',
      appcheck_verified: Boolean(appCheck.verified),
      remaining: rl.remaining,
    });
  }

  return H.json({ ok: false, error: 'metodo_no_permitido' }, 405);
}
