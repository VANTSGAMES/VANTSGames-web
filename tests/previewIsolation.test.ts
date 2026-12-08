import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import previewWorker from "../preview/worker.js";

describe("PR-0: Aislamiento de Preview (fail-closed, cero llamadas a producción)", () => {
  it("preview/worker.js no referencia dominios ni Service Bindings de producción", () => {
    const src = fs.readFileSync(path.resolve(import.meta.dirname, "../preview/worker.js"), "utf8");
    assert.doesNotMatch(src, /https:\/\/vants\.cc/i);
    assert.doesNotMatch(src, /https:\/\/int\.vants\.cc/i);
    assert.doesNotMatch(src, /https:\/\/fn\.vants\.cc/i);
    assert.doesNotMatch(src, /\benv\.VANTS\b/);
    assert.doesNotMatch(src, /\benv\.VANTS_INT\b/);
    assert.doesNotMatch(src, /\benv\.VANTS_FN\b/);
  });

  it("falla cerrado con 503 en rutas /api, /auth, /.well-known, /int, /fn y /gateway sin bindings preview", async () => {
    const rutas = [
      ["GET", "/api/tournaments"],
      ["POST", "/api/tournaments"],
      ["GET", "/auth/refresh"],
      ["GET", "/.well-known/jwks.json"],
      ["POST", "/int/control/chat"],
      ["POST", "/fn/linker/api/link/start"],
      ["POST", "/gateway/api/v1/missions"],
    ] as const;

    for (const [method, ruta] of rutas) {
      const req = new Request(`https://preview.vants.cc${ruta}`, {
        method,
        body: method === "POST" ? JSON.stringify({ test: true }) : undefined,
      });
      const res = await previewWorker.fetch(req, {});
      assert.equal(res.status, 503, `${method} ${ruta} debe responder 503 sin binding preview`);
      assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
      assert.equal(res.headers.get("x-vants-preview"), "isolated");
      const body = (await res.json()) as { ok: boolean; error: string; preview: boolean };
      assert.equal(body.ok, false);
      assert.equal(body.error, "PREVIEW_BACKEND_NOT_CONFIGURED");
      assert.equal(body.preview, true);
    }
  });

  it("sirve activos desde ASSETS con noindex y nunca hace fallback a producción si falta un archivo", async () => {
    const assets = {
      async fetch(req: Request) {
        const u = new URL(req.url);
        if (u.pathname === "/missing.png") return new Response("not found", { status: 404 });
        return new Response("<html><div id='root'></div></html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        });
      },
    };

    const okRes = await previewWorker.fetch(new Request("https://preview.vants.cc/"), { ASSETS: assets });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.headers.get("x-robots-tag"), "noindex, nofollow");
    assert.equal(okRes.headers.get("x-vants-preview"), "isolated");

    const missRes = await previewWorker.fetch(new Request("https://preview.vants.cc/missing.png"), { ASSETS: assets });
    assert.equal(missRes.status, 404);
    assert.equal(missRes.headers.get("x-robots-tag"), "noindex, nofollow");
  });

  it("cuando existe binding PREVIEW_GATEWAY, reenvía solo al servicio preview y limpia cookies", async () => {
    let seenUrl = "";
    let seenCookie: string | null = "untouched";
    const fakeGateway = {
      async fetch(req: Request) {
        seenUrl = req.url;
        seenCookie = req.headers.get("cookie");
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json", "set-cookie": "sid=leak" },
        });
      },
    };
    const res = await previewWorker.fetch(
      new Request("https://preview.vants.cc/gateway/healthz", { headers: { cookie: "prod=1" } }),
      { PREVIEW_GATEWAY: fakeGateway },
    );
    assert.equal(res.status, 200);
    assert.equal(seenUrl, "https://preview.internal/healthz");
    assert.equal(seenCookie, null);
    assert.equal(res.headers.get("set-cookie"), null);
    assert.equal(res.headers.get("x-vants-preview"), "isolated-proxy");
  });

  it("redirige /gateway sin barra final hacia /gateway/ preservando query string y noindex", async () => {
    const res = await previewWorker.fetch(new Request("https://preview.vants.cc/gateway?tab=agents"), {});
    assert.equal(res.status, 302);
    assert.equal(res.headers.get("location"), "/gateway/?tab=agents");
    assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
    assert.equal(res.headers.get("x-vants-preview"), "isolated");
  });
});
