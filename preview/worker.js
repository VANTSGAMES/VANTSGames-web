/**
 * Worker de VISTA PREVIA (https://preview.vants.cc, dominio oficial; sin workers.dev).
 * Sirve la web de una rama claude/* sin tocar producción:
 *   - estáticos de la rama (binding ASSETS, SPA fallback)
 *   - /api/*, /auth/*, /.well-known/*  → https://vants.cc (API real, solo lectura en la práctica)
 *   - /__int/*                         → https://int.vants.cc (servidor a servidor: sin CORS)
 *   - imágenes o rutas que la rama no trae → https://vants.cc
 * No guarda datos ni credenciales. La sesión de Google vuelve siempre a vants.cc.
 */
const PROD = "https://vants.cc";
const INT = "https://int.vants.cc";

async function proxy(req, destino) {
  const h = new Headers(req.headers);
  h.delete("origin"); h.delete("referer"); h.delete("cookie"); h.delete("host");
  const write = !["GET", "HEAD"].includes(req.method);
  const r = await fetch(destino, { method: req.method, headers: h, body: write ? await req.arrayBuffer() : undefined, redirect: "manual" });
  const out = new Headers(r.headers);
  out.delete("set-cookie");
  out.set("x-vants-preview", "proxy");
  return new Response(r.body, { status: r.status, headers: out });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname;
    if (p.startsWith("/__int/")) return proxy(req, INT + p.slice(6) + url.search);
    if (p.startsWith("/api/") || p.startsWith("/auth/") || p.startsWith("/.well-known/")) return proxy(req, PROD + p + url.search);
    const res = await env.ASSETS.fetch(req);
    // Lo que la rama no trae (p. ej. imágenes de producción) se pide a vants.cc.
    if (res.status === 404 && /\.[a-z0-9]{2,5}$/i.test(p)) return proxy(req, PROD + p + url.search);
    const out = new Response(res.body, res);
    out.headers.set("x-robots-tag", "noindex, nofollow");
    out.headers.set("x-vants-preview", "rama");
    return out;
  },
};
