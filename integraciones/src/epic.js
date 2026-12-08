// VANTS · Epic Games / Fortnite
// -----------------------------------------------------------------------------
// Vinculación oficial con Epic Account Services (OAuth 2.0, scope basic_profile)
// y estadísticas de Fortnite (Battle Royale) vía fortnite-api.com.
//
//   POST /epic/inicio        (Auth0) → { url } de autorización de Epic
//   GET  /epic/callback      (Epic redirige aquí) → guarda accountId y vuelve a /perfil/cuentas
//   GET  /epic/yo            (Auth0) → cuenta vinculada + estadísticas
//   POST /epic/desvincular   (Auth0)
//   GET  /epic/jugador?sub=  (pública) → cuenta + estadísticas para el perfil público
//
// Variables: EPIC_CLIENT_ID. Secretos: EPIC_CLIENT_SECRET, FORTNITE_API_KEY (opcional).
// URL de retorno que hay que registrar en el Epic Developer Portal:
//   https://int.vants.cc/epic/callback

const AUTORIZAR = 'https://www.epicgames.com/id/authorize';
const TOKEN = 'https://api.epicgames.dev/epic/oauth/v2/token';
const CUENTAS = 'https://api.epicgames.dev/epic/id/v2/accounts';
const STATS = 'https://fortnite-api.com/v2/stats/br/v2/';

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const desB64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return atob(s); };

async function firma(env, datos) {
  const k = await crypto.subtle.importKey('raw', enc.encode('epic-state:' + env.EPIC_CLIENT_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, enc.encode(datos)));
}
async function crearState(env, sub) {
  const datos = b64u(enc.encode(JSON.stringify({ s: sub, e: Date.now() + 10 * 60_000, n: crypto.randomUUID() })));
  return datos + '.' + (await firma(env, datos));
}
async function leerState(env, st) {
  const [datos, f] = String(st || '').split('.');
  if (!datos || !f || f !== (await firma(env, datos))) return null;
  const o = JSON.parse(desB64u(datos));
  return o.e > Date.now() ? o.s : null;
}

// Redirect URI fijo (debe coincidir EXACTAMENTE con el registrado en el Epic
// Developer Portal). Se puede sobreescribir con la variable EPIC_REDIRECT_URI.
const callbackUrl = (env, url) => env.EPIC_REDIRECT_URI || (url.origin + '/epic/callback');
const epicScope = (env) => (env.EPIC_SCOPE || 'basic_profile country').trim();
const volver = (env, q) => Response.redirect((env.SITE_URL || 'https://vants.cc') + '/perfil/cuentas?' + q, 302);
const esContinuationEpic = (u) => typeof u === 'string' && /^https:\/\/(www\.)?epicgames\.com\//i.test(u);
const escHtml = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function crearContinuacion(env, payload) {
  const datos = b64u(enc.encode(JSON.stringify({ ...payload, e: Date.now() + 10 * 60_000 })));
  return datos + '.' + (await firma(env, datos));
}
async function leerContinuacion(env, tok) {
  const [datos, f] = String(tok || '').split('.');
  if (!datos || !f || f !== (await firma(env, datos))) return null;
  const o = JSON.parse(desB64u(datos));
  return o && o.e > Date.now() ? o : null;
}

function renderPuenteEpic({ continuationUrl, signedToken, actionPath, cancelUrl, retryUrl, accion, aviso }) {
  const accionTxt = escHtml(accion || 'SCOPE_CONSENT');
  const avisoHtml = aviso
    ? `<div class="aviso">${escHtml(aviso)}</div>`
    : '';
  const paso2 = signedToken
    ? `<form method="POST" action="${escHtml(actionPath)}" style="margin:0">
        <input type="hidden" name="token" value="${escHtml(signedToken)}">
        <button type="submit" class="btn btn-primary">2. Ya acepté en Epic · Completar vinculación</button>
      </form>`
    : `<a class="btn btn-primary" href="${escHtml(retryUrl || cancelUrl)}">2. Ya acepté en Epic · Reintentar vinculación</a>`;

  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Confirmar vinculación con Epic Games · VANTS</title>
<style>
  :root{color-scheme:dark}
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0b0e;color:#f3f4f6;font-family:Inter,system-ui,-apple-system,sans-serif;padding:24px}
  .card{width:100%;max-width:460px;background:#12141a;border:1px solid #242834;border-radius:16px;padding:28px;box-shadow:0 24px 60px rgba(0,0,0,.45)}
  .tag{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#a5b4fc;background:rgba(99,102,241,.14);border:1px solid rgba(99,102,241,.3);padding:4px 10px;border-radius:999px;margin-bottom:14px}
  h1{margin:0 0 10px;font-size:21px;line-height:1.25}
  p{margin:0 0 18px;font-size:14px;line-height:1.55;color:#9ca3af}
  .steps{display:grid;gap:10px;margin:18px 0}
  .btn{display:block;width:100%;box-sizing:border-box;text-align:center;text-decoration:none;font:600 14px/1.2 inherit;padding:13px 16px;border-radius:10px;border:1px solid transparent;cursor:pointer;transition:transform .12s,opacity .12s}
  .btn:hover{opacity:.92}
  .btn-epic{background:#1f232e;color:#fff;border-color:#343a4c}
  .btn-primary{background:#e11d48;color:#fff}
  .aviso{background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.35);color:#fcd34d;border-radius:10px;padding:12px 14px;font-size:13px;line-height:1.45;margin-bottom:16px}
  .foot{margin-top:16px;text-align:center}
  .foot a{color:#9ca3af;font-size:13px;text-decoration:none}
  .foot a:hover{color:#fff}
</style>
</head>
<body>
  <main class="card">
    <div class="tag">Epic Games · ${accionTxt}</div>
    <h1>Confirma los permisos en Epic Games</h1>
    <p>Epic solicita una confirmación adicional antes de entregar tu cuenta a VANTS. Como la página de Epic termina en <strong>activate/complete</strong> sin redirigir de vuelta, mantén esta pestaña abierta:</p>
    ${avisoHtml}
    <div class="steps">
      <a class="btn btn-epic" href="${escHtml(continuationUrl)}" target="_blank" rel="noopener noreferrer">1. Abrir confirmación en Epic Games ↗</a>
      ${paso2}
    </div>
    <div class="foot"><a href="${escHtml(cancelUrl)}">Cancelar y volver a VANTS</a></div>
  </main>
</body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

async function completarVinculoEpic(env, sub, t) {
  let nombre = null;
  try {
    const a = await fetch(CUENTAS + '?accountId=' + encodeURIComponent(t.account_id), { headers: { Authorization: 'Bearer ' + t.access_token } });
    const lista = await a.json();
    nombre = (Array.isArray(lista) && lista[0] && lista[0].displayName) || null;
  } catch { /* el nombre es opcional */ }
  const otro = await env.DB.prepare('SELECT auth0_sub FROM integ_epic WHERE account_id = ?').bind(t.account_id).first();
  if (otro && otro.auth0_sub !== sub) return volver(env, 'linkerr=epic_ya_vinculada');
  await env.DB.prepare("INSERT INTO integ_epic (auth0_sub, account_id, display_name) VALUES (?, ?, ?) ON CONFLICT(auth0_sub) DO UPDATE SET account_id=excluded.account_id, display_name=excluded.display_name, actualizado=datetime('now')")
    .bind(sub, t.account_id, nombre).run();
  // No guardamos el token: solo hace falta el accountId. Se revoca en Epic.
  fetch('https://api.epicgames.dev/epic/oauth/v2/revoke', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + btoa(env.EPIC_CLIENT_ID + ':' + env.EPIC_CLIENT_SECRET), 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token: t.access_token }),
  }).catch(() => {});
  return volver(env, 'linked=epic');
}

function resumen(d) {
  const s = d && d.stats && d.stats.all && d.stats.all.overall;
  const bp = d && d.battlePass;
  if (!s) return null;
  return {
    victorias: s.wins ?? null, partidas: s.matches ?? null, kills: s.kills ?? null,
    kd: s.kd ?? null, winrate: s.winRate ?? null, top10: s.top10 ?? null,
    nivel_pase: bp ? bp.level : null, minutos: s.minutesPlayed ?? null,
  };
}

const cacheLocal = new Map();
async function cacheLocalFn(clave, ms, fn) {
  const c = cacheLocal.get(clave);
  if (c && Date.now() - c.at < ms) return c.v;
  const v = await fn();
  if (cacheLocal.size > 300) cacheLocal.clear();
  cacheLocal.set(clave, { at: Date.now(), v });
  return v;
}

async function estadisticas(env, accountId, cacheado = cacheLocalFn) {
  if (!env.FORTNITE_API_KEY) return { stats: null, error_stats: 'sin_clave' };
  return cacheado('fn:' + accountId, 10 * 60_000, async () => {
    const r = await fetch(STATS + encodeURIComponent(accountId), { headers: { Authorization: env.FORTNITE_API_KEY }, signal: AbortSignal.timeout(9000) });
    if (r.status === 403) return { stats: null, error_stats: 'privadas' };
    if (r.status === 404) return { stats: null, error_stats: 'sin_partidas' };
    if (!r.ok) return { stats: null, error_stats: 'fortnite_' + r.status };
    const j = await r.json();
    return { stats: resumen(j.data), error_stats: null };
  });
}

async function cuenta(env, sub, cacheado) {
  const c = await env.DB.prepare('SELECT account_id, display_name, desde FROM integ_epic WHERE auth0_sub = ?').bind(sub).first();
  if (!c) return { vinculada: false };
  return { vinculada: true, account_id: c.account_id, nombre: c.display_name, desde: c.desde, ...(await estadisticas(env, c.account_id, cacheado)) };
}

// Para la ficha pública /u/<pid>: la primera cuenta de Epic de cualquiera de sus subs.
export async function fortnitePublico(env, subs) {
  if (!subs || !subs.length) return null;
  const c = await env.DB.prepare(`SELECT account_id, display_name FROM integ_epic WHERE auth0_sub IN (${subs.map(() => '?').join(',')}) ORDER BY actualizado DESC LIMIT 1`).bind(...subs).first().catch(() => null);
  if (!c) return null;
  const st = await estadisticas(env, c.account_id).catch(() => ({ stats: null, error_stats: 'error' }));
  return { nombre: c.display_name, ...st };
}

export async function rutasEpic(req, env, url, p, m, { json, cacheado, usuario }) {
  if (!p.startsWith('/epic/')) return null;

  if (p === '/epic/callback' && m === 'GET') {
    if (url.searchParams.get('error')) return volver(env, 'linkerr=epic_cancelado');
    const sub = await leerState(env, url.searchParams.get('state')).catch(() => null);
    if (!sub) return volver(env, 'linkerr=epic_state');
    const code = url.searchParams.get('code');
    if (!code) return volver(env, 'linkerr=epic_sin_codigo');
    const redirect = callbackUrl(env, url);
    const scope = epicScope(env);
    const tokenParams = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirect,
      scope,
    });
    if (env.EPIC_DEPLOYMENT_ID) tokenParams.set('deployment_id', env.EPIC_DEPLOYMENT_ID);
    const r = await fetch(TOKEN, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + btoa(env.EPIC_CLIENT_ID + ':' + env.EPIC_CLIENT_SECRET), 'content-type': 'application/x-www-form-urlencoded' },
      body: tokenParams,
    });
    const t = await r.json().catch(() => ({}));
    if (!r.ok || !t.account_id) {
      // Si Epic requiere una acción correctiva (p. ej. SCOPE_CONSENT, políticas o permisos)
      // y devuelve continuationUrl oficial de epicgames.com, abrimos nuestro puente VANTS
      // para que el usuario confirme en nueva pestaña (sin quedar atrapado en /id/activate/complete)
      // y luego intercambiamos continuation_token al pulsar "Completar vinculación".
      if (esContinuationEpic(t.continuationUrl)) {
        console.warn(JSON.stringify({
          tipo: 'epic_continuation',
          accion: t.correctiveAction || null,
          hasContinuation: !!t.continuation,
          scope,
          redirect,
          desc: t.errorDescription || t.errorMessage || null,
        }));
        const signedToken = t.continuation
          ? await crearContinuacion(env, { s: sub, c: t.continuation, u: t.continuationUrl, a: t.correctiveAction || 'SCOPE_CONSENT' })
          : null;
        return renderPuenteEpic({
          continuationUrl: t.continuationUrl,
          signedToken,
          actionPath: '/epic/continuar',
          cancelUrl: (env.SITE_URL || 'https://vants.cc') + '/perfil/cuentas',
          retryUrl: (env.SITE_URL || 'https://vants.cc') + '/perfil/cuentas',
          accion: t.correctiveAction,
        });
      }
      // El motivo real del fallo viaja en el código: intercambio_epic_<status>_<errorCode>
      // Epic usa códigos con puntos (errors.com.epicgames.oauth.xxx): nos quedamos con el último tramo.
      // corrective_action_required trae además correctiveAction (p. ej. PRIVACY_POLICY_ACCEPTANCE).
      const codigo = String(t.errorCode || t.error || 'desconocido').split('.').pop();
      const accion = t.correctiveAction ? '_' + String(t.correctiveAction) : '';
      const motivo = (codigo + accion).replace(/[^a-zA-Z0-9_]/g, '').slice(0, 60);
      console.error(JSON.stringify({
        tipo: 'epic_token',
        status: r.status,
        error: t.errorCode || t.error,
        accion: t.correctiveAction || null,
        continuacion: !!t.continuation,
        hasContinuationUrl: !!t.continuationUrl,
        desc: t.errorDescription || t.errorMessage || null,
        scope,
        redirect,
      }));
      return volver(env, 'linkerr=intercambio_epic_' + r.status + '_' + motivo);
    }
    return completarVinculoEpic(env, sub, t);
  }

  if (p === '/epic/continuar' && m === 'POST') {
    const fd = await req.formData().catch(() => null);
    const rawTok = fd ? fd.get('token') : null;
    const st = await leerContinuacion(env, rawTok).catch(() => null);
    if (!st || !st.s || !st.c) return volver(env, 'linkerr=epic_state');
    const scope = epicScope(env);
    const tokenParams = new URLSearchParams({
      grant_type: 'continuation_token',
      continuation_token: st.c,
      scope,
    });
    if (env.EPIC_DEPLOYMENT_ID) tokenParams.set('deployment_id', env.EPIC_DEPLOYMENT_ID);
    const r = await fetch(TOKEN, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + btoa(env.EPIC_CLIENT_ID + ':' + env.EPIC_CLIENT_SECRET), 'content-type': 'application/x-www-form-urlencoded' },
      body: tokenParams,
    });
    const t = await r.json().catch(() => ({}));
    if (r.ok && t.account_id) {
      return completarVinculoEpic(env, st.s, t);
    }
    console.warn(JSON.stringify({
      tipo: 'epic_continuation_retry',
      status: r.status,
      error: t.errorCode || t.error || null,
      accion: t.correctiveAction || null,
      hasContinuation: !!t.continuation,
      hasContinuationUrl: !!t.continuationUrl,
      desc: t.errorDescription || t.errorMessage || null,
      scope,
    }));
    const nextUrl = esContinuationEpic(t.continuationUrl) ? t.continuationUrl : st.u;
    const nextCont = t.continuation || st.c;
    const nextAction = t.correctiveAction || st.a || 'SCOPE_CONSENT';
    if (esContinuationEpic(nextUrl)) {
      const signedToken = await crearContinuacion(env, { s: st.s, c: nextCont, u: nextUrl, a: nextAction });
      const detalle = t.errorDescription || t.errorMessage || t.correctiveAction || 'Aún falta confirmar los permisos en Epic.';
      return renderPuenteEpic({
        continuationUrl: nextUrl,
        signedToken,
        actionPath: '/epic/continuar',
        cancelUrl: (env.SITE_URL || 'https://vants.cc') + '/perfil/cuentas',
        retryUrl: (env.SITE_URL || 'https://vants.cc') + '/perfil/cuentas',
        accion: nextAction,
        aviso: `Epic aún no confirmó el acceso (${detalle}). Abre el Paso 1, acepta los permisos hasta ver la confirmación de Epic y vuelve a pulsar el Paso 2.`,
      });
    }
    const codigo = String(t.errorCode || t.error || 'desconocido').split('.').pop();
    const accion = t.correctiveAction ? '_' + String(t.correctiveAction) : '';
    const motivo = (codigo + accion).replace(/[^a-zA-Z0-9_]/g, '').slice(0, 60);
    return volver(env, 'linkerr=intercambio_epic_' + r.status + '_' + motivo);
  }

  if (p === '/epic/jugador' && m === 'GET') {
    const sub = url.searchParams.get('sub') || '';
    if (!sub || sub.length > 128) return json({ ok: false, error: 'sub_invalido' }, 400);
    return json({ ok: true, ...(await cuenta(env, sub, cacheado)) }, 200, { 'Cache-Control': 'public, max-age=120' });
  }

  const sub = await usuario(req, env);

  if (p === '/epic/inicio' && m === 'POST') {
    if (!env.EPIC_CLIENT_ID || !env.EPIC_CLIENT_SECRET) return json({ ok: false, error: 'epic_sin_configurar' }, 503);
    const q = new URLSearchParams({ client_id: env.EPIC_CLIENT_ID, redirect_uri: callbackUrl(env, url), response_type: 'code', scope: epicScope(env), state: await crearState(env, sub) });
    return json({ ok: true, url: AUTORIZAR + '?' + q });
  }
  if (p === '/epic/yo' && m === 'GET') return json({ ok: true, ...(await cuenta(env, sub, cacheado)) });
  if (p === '/epic/desvincular' && m === 'POST') {
    await env.DB.prepare('DELETE FROM integ_epic WHERE auth0_sub = ?').bind(sub).run();
    return json({ ok: true });
  }
  return json({ ok: false, error: 'no_encontrado' }, 404);
}
