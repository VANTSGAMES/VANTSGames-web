/**
 * Worker de VISTA PREVIA AISLADO (PR-0 · PREVIEW_SAFETY_CHECKLIST).
 * -----------------------------------------------------------------------------
 * Regla fail-closed:
 *   - NUNCA proxea peticiones ni activos a producción (vants.cc / int / fn).
 *   - Solo reenvía a Service Bindings explícitos de Preview/Staging:
 *       PREVIEW_INT, PREVIEW_FN, PREVIEW_API, PREVIEW_GATEWAY.
 *   - Si falta el binding de Preview, devuelve HTTP 503 PREVIEW_BACKEND_NOT_CONFIGURED.
 *   - Añade siempre X-Robots-Tag: noindex, nofollow y X-Vants-Preview.
 */

const PREVIEW_ORIGIN = "https://preview.internal";

function failClosed(pathname, backend) {
  return new Response(
    JSON.stringify({
      ok: false,
      error: "PREVIEW_BACKEND_NOT_CONFIGURED",
      backend,
      route: pathname,
      preview: true,
    }),
    {
      status: 503,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "x-robots-tag": "noindex, nofollow",
        "x-vants-preview": "isolated",
      },
    },
  );
}

async function proxyPreview(req, targetPath, search, binding, backendName) {
  if (!binding || typeof binding.fetch !== "function") {
    return failClosed(targetPath, backendName);
  }
  const h = new Headers(req.headers);
  h.delete("origin");
  h.delete("referer");
  h.delete("cookie");
  h.delete("host");
  const isWrite = !["GET", "HEAD"].includes(req.method);
  const init = {
    method: req.method,
    headers: h,
    body: isWrite ? await req.arrayBuffer() : undefined,
    redirect: "manual",
  };
  const r = await binding.fetch(new Request(PREVIEW_ORIGIN + targetPath + search, init));
  const out = new Headers(r.headers);
  out.delete("set-cookie");
  out.set("x-robots-tag", "noindex, nofollow");
  out.set("x-vants-preview", "isolated-proxy");
  return new Response(r.body, { status: r.status, headers: out });
}

export default {
  async fetch(req, env = {}) {
    const url = new URL(req.url);
    const p = url.pathname;

    if (p.startsWith("/int/")) {
      return proxyPreview(req, p.slice(4), url.search, env.PREVIEW_INT, "PREVIEW_INT");
    }
    if (p.startsWith("/__int/")) {
      return proxyPreview(req, p.slice(6), url.search, env.PREVIEW_INT, "PREVIEW_INT");
    }
    if (p.startsWith("/fn/")) {
      return proxyPreview(req, p, url.search, env.PREVIEW_FN, "PREVIEW_FN");
    }
    if (p === "/gateway") {
      return new Response(null, {
        status: 302,
        headers: {
          location: "/gateway/" + url.search,
          "cache-control": "no-store",
          "x-robots-tag": "noindex, nofollow",
          "x-vants-preview": "isolated",
        },
      });
    }
    if (p.startsWith("/gateway/")) {
      return proxyPreview(req, p.slice(8), url.search, env.PREVIEW_GATEWAY, "PREVIEW_GATEWAY");
    }
    if (p.startsWith("/api/") || p.startsWith("/auth/") || p.startsWith("/.well-known/")) {
      return proxyPreview(req, p, url.search, env.PREVIEW_API, "PREVIEW_API");
    }

    if (!env.ASSETS || typeof env.ASSETS.fetch !== "function") {
      return failClosed(p, "ASSETS");
    }

    const res = await env.ASSETS.fetch(req);
    const out = new Response(res.body, res);
    out.headers.set("x-robots-tag", "noindex, nofollow");
    out.headers.set("x-vants-preview", "isolated");
    return out;
  },
};
