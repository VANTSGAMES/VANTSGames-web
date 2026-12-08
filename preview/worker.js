/**
 * Worker de VISTA PREVIA (https://preview.vants.cc, dominio oficial; sin workers.dev).
 * Sirve la web de una rama claude/* sin tocar producción:
 *   - estáticos de la rama (binding ASSETS, SPA fallback)
 *   - /api/*, /auth/*, /.well-known/*  → https://vants.cc (API real, solo lectura en la práctica)
 *   - /int/* (y el antiguo /__int/*)   → vants-integraciones, como vants.cc/int/* en producción
 *   - /fn/*                            → vants-functions, como vants.cc/fn/* en producción
 *   - imágenes o rutas que la rama no trae → https://vants.cc
 * No guarda datos ni credenciales. La sesión de Google vuelve siempre a vants.cc.
 */
const PROD = "https://vants.cc";
const INT = "https://int.vants.cc";
const FN = "https://fn.vants.cc";

/**
 * Dentro de la zona vants.cc un Worker no puede pedir vants.cc ni int.vants.cc por URL
 * (Cloudflare lo bloquea: error 1042/522). Se usan Service Bindings: VANTS → vants,
 * VANTS_INT → vants-integraciones. Sin binding (p. ej. en local) se usa fetch normal.
 */
async function proxy(req, destino, servicio) {
  const h = new Headers(req.headers);
  h.delete("origin"); h.delete("referer"); h.delete("cookie"); h.delete("host");
  const write = !["GET", "HEAD"].includes(req.method);
  const init = { method: req.method, headers: h, body: write ? await req.arrayBuffer() : undefined, redirect: "manual" };
  const r = servicio ? await servicio.fetch(new Request(destino, init)) : await fetch(destino, init);
  const out = new Headers(r.headers);
  out.delete("set-cookie");
  out.set("x-vants-preview", "proxy");
  return new Response(r.body, { status: r.status, headers: out });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname;
    if (p.startsWith("/int/")) return proxy(req, INT + p.slice(4) + url.search, env.VANTS_INT);
    if (p.startsWith("/__int/")) return proxy(req, INT + p.slice(6) + url.search, env.VANTS_INT);
    if (p.startsWith("/fn/")) return proxy(req, FN + p + url.search, env.VANTS_FN);
    if (p.startsWith("/api/") || p.startsWith("/auth/") || p.startsWith("/.well-known/")) return proxy(req, PROD + p + url.search, env.VANTS);
    const res = await env.ASSETS.fetch(req);
    // Lo que la rama no trae (p. ej. imágenes de producción) se pide a vants.cc.
    if (res.status === 404 && /\.[a-z0-9]{2,5}$/i.test(p)) return proxy(req, PROD + p + url.search, env.VANTS);
    const out = new Response(res.body, res);
    out.headers.set("x-robots-tag", "noindex, nofollow");
    out.headers.set("x-vants-preview", "rama");
    return out;
  },
};
