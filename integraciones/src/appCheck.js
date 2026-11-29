// VANTS · Integraciones · Verificación de Firebase App Check (reCAPTCHA Enterprise)
// -----------------------------------------------------------------------------
// Verifica criptográficamente los JWT RS256 emitidos por Firebase App Check
// (cabecera `X-Firebase-AppCheck`) contra el JWKS oficial:
//   https://firebaseappcheck.googleapis.com/v1/jwks
// Sin dependencias externas: usa Web Crypto API nativo de Cloudflare Workers.

const APP_CHECK_JWKS_URL = 'https://firebaseappcheck.googleapis.com/v1/jwks';
const JWKS_TTL_MS = 6 * 3600_000;
const JWKS_RETRY_COOLDOWN_MS = 60_000;

const enc = new TextEncoder();
const dec = new TextDecoder();

let jwksCache = { at: 0, lastForceAt: 0, keys: [] };

export function resetAppCheckCacheForTests() {
  jwksCache = { at: 0, lastForceAt: 0, keys: [] };
}

function b64uToBytes(s) {
  let b = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  while (b.length % 4) b += '=';
  return Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
}

function b64uToJson(s) {
  return JSON.parse(dec.decode(b64uToBytes(s)));
}

async function fetchAppCheckJwks(fetchImpl = fetch, force = false) {
  const now = Date.now();
  if (!force && jwksCache.keys.length > 0 && now - jwksCache.at < JWKS_TTL_MS) {
    return jwksCache.keys;
  }
  if (force && jwksCache.keys.length > 0 && now - jwksCache.lastForceAt < JWKS_RETRY_COOLDOWN_MS) {
    return jwksCache.keys;
  }
  const res = await fetchImpl(APP_CHECK_JWKS_URL, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error('appcheck_jwks_' + res.status);
  const data = await res.json().catch(() => null);
  const keys = Array.isArray(data?.keys) ? data.keys : [];
  if (keys.length === 0) throw new Error('appcheck_jwks_vacio');
  jwksCache = {
    at: now,
    lastForceAt: force ? now : jwksCache.lastForceAt,
    keys,
  };
  return keys;
}

function expectedConfig(env) {
  const projectNumber = String((env && (env.FIREBASE_PROJECT_NUMBER || env.GCP_PROJECT_NUMBER)) || '238603325169').trim();
  const projectId = String((env && (env.FIREBASE_PROJECT_ID || env.GCP_PROJECT_ID)) || 'semiotic-ion-508913-r1').trim();
  const appId = String((env && env.FIREBASE_APP_ID) || '').trim();
  const enforce = String((env && env.APPCHECK_ENFORCE) || '') === '1';
  return { projectNumber, projectId, appId, enforce };
}

/**
 * Verifica un JWT de Firebase App Check según la guía oficial:
 * - alg === 'RS256' y typ === 'JWT'
 * - firma válida contra https://firebaseappcheck.googleapis.com/v1/jwks
 * - iss === 'https://firebaseappcheck.googleapis.com/<projectNumber>'
 * - aud incluye 'projects/<projectNumber>' o 'projects/<projectId>'
 * - exp > ahora y sub no vacío (coincide con FIREBASE_APP_ID si está configurado)
 */
export async function verificarAppCheckToken(rawToken, env, opts = {}) {
  const fetchImpl = opts.fetchImpl || fetch;
  const nowMs = typeof opts.nowMs === 'number' ? opts.nowMs : Date.now();
  const token = String(rawToken || '').trim();
  const partes = token.split('.');
  if (partes.length !== 3) throw new Error('appcheck_malo');

  let cab;
  let cuerpo;
  try {
    cab = b64uToJson(partes[0]);
    cuerpo = b64uToJson(partes[1]);
  } catch {
    throw new Error('appcheck_malo');
  }

  if (cab.alg !== 'RS256') throw new Error('appcheck_alg');
  if (cab.typ && String(cab.typ).toUpperCase() !== 'JWT') throw new Error('appcheck_typ');

  const cfg = expectedConfig(env);
  const expectedIss = `https://firebaseappcheck.googleapis.com/${cfg.projectNumber}`;
  if (String(cuerpo.iss || '').replace(/\/+$/, '') !== expectedIss) {
    throw new Error('appcheck_iss');
  }

  const auds = Array.isArray(cuerpo.aud) ? cuerpo.aud.map(String) : [String(cuerpo.aud || '')];
  const validAuds = new Set([`projects/${cfg.projectNumber}`, `projects/${cfg.projectId}`]);
  if (!auds.some((a) => validAuds.has(a))) {
    throw new Error('appcheck_aud');
  }

  if (!cuerpo.exp || Number(cuerpo.exp) * 1000 <= nowMs) {
    throw new Error('appcheck_exp');
  }

  const sub = String(cuerpo.sub || '').trim();
  if (!sub) throw new Error('appcheck_sub');
  if (cfg.appId && sub !== cfg.appId) {
    throw new Error('appcheck_app_id');
  }

  let keys = await fetchAppCheckJwks(fetchImpl, false);
  let jwk = keys.find((k) => (k.kid ? cab.kid && k.kid === cab.kid : true));
  if (!jwk && cab.kid) {
    keys = await fetchAppCheckJwks(fetchImpl, true);
    jwk = keys.find((k) => k.kid === cab.kid);
  }
  if (!jwk) throw new Error('appcheck_kid');

  const pubKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const ok = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    pubKey,
    b64uToBytes(partes[2]),
    enc.encode(`${partes[0]}.${partes[1]}`),
  );
  if (!ok) throw new Error('appcheck_firma');

  return {
    appId: sub,
    projectNumber: cfg.projectNumber,
    exp: Number(cuerpo.exp),
    iat: Number(cuerpo.iat || 0),
  };
}

/**
 * Valida la cabecera `X-Firebase-AppCheck` de un Request entrante.
 * - Si viene presente: siempre se verifica y rechaza tokens falsificados/expirados.
 * - Si falta: solo rechaza cuando `required` o `env.APPCHECK_ENFORCE === '1'`.
 */
export async function verificarAppCheckRequest(req, env, opts = {}) {
  const cfg = expectedConfig(env);
  const required = Boolean(opts.required || cfg.enforce);
  const token = (req.headers.get('x-firebase-appcheck') || '').trim();

  if (!token) {
    if (required) {
      return { ok: false, verified: false, error: 'appcheck_requerido', status: 401 };
    }
    return { ok: true, verified: false, appId: null };
  }

  try {
    const claims = await verificarAppCheckToken(token, env, opts);
    return { ok: true, verified: true, appId: claims.appId, exp: claims.exp };
  } catch (err) {
    return {
      ok: false,
      verified: false,
      error: String((err && err.message) || 'appcheck_invalido'),
      status: 401,
    };
  }
}

export async function rutasAppCheck(req, env, url, p, m, H, opts = {}) {
  if (p !== '/appcheck/estado' || (m !== 'GET' && m !== 'HEAD')) return null;
  const cfg = expectedConfig(env);
  const check = await verificarAppCheckRequest(req, env, { required: false, fetchImpl: opts.fetchImpl });
  return H.json({
    ok: true,
    enabled: true,
    provider: 'recaptcha_enterprise',
    project_id: cfg.projectId,
    project_number: cfg.projectNumber,
    app_id_expected: cfg.appId || null,
    enforce: cfg.enforce,
    jwks_url: APP_CHECK_JWKS_URL,
    token_present: Boolean((req.headers.get('x-firebase-appcheck') || '').trim()),
    verified: Boolean(check.verified),
    app_id: check.appId || null,
    error: check.ok ? null : check.error,
  });
}
