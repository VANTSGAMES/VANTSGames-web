import test from "node:test";
import assert from "node:assert/strict";
import { parchear, MARCA, ANCLA_V1 } from "../script/ci/parchear-absorber-servicios.mjs";
import { mapearBindings, construirConfig } from "../script/ci/vants-config.mjs";

const REAL = `async function fetchWorker(request, env, ctx) {
${ANCLA_V1}
    const __rutaUnica = __redir301.pathname;
    return new Response("web");
}
//# sourceMappingURL=worker.js.map`;

function cargar(codigo: string) {
  const limpio = codigo.replace(/\n\/\/# sourceMappingURL=.*$/, "");
  const f = new Function("__redir301", limpio + "\nreturn fetchWorker;");
  return (url: string, env: Record<string, unknown>, init?: RequestInit) =>
    f(new URL(url))(new Request(url, init), env, {});
}

test("parchear-absorber-servicios inyecta /clipper/* y /ai/* una sola vez (idempotente)", () => {
  const r1 = parchear(REAL);
  assert.equal(r1.cambios, 2);
  assert.ok(r1.codigo.includes(MARCA));
  assert.ok(r1.codigo.endsWith("//# sourceMappingURL=worker.js.map"));
  assert.equal(parchear(r1.codigo).cambios, 0);
});

test("/clipper/* funciona integrado con CLIPS_KV, DB y VANTS_INT bajo vants.cc/clipper", async () => {
  const fetchWorker = cargar(parchear(REAL).codigo);
  const env = {
    CLIPS_KV: {
      get: async () => null,
      put: async () => {},
      delete: async () => {},
    },
    DB: { prepare: () => ({ bind: () => ({ first: async () => ({ n: 0 }), run: async () => {}, all: async () => ({ results: [] }) }) }) },
    VANTS_INT: { fetch: async () => new Response(JSON.stringify({ ok: false }), { status: 401 }) },
  };

  const saludRes = await fetchWorker("https://vants.cc/clipper/salud", env);
  assert.equal(saludRes.status, 200);
  const salud = await saludRes.json();
  assert.equal(salud.ok, true);
  assert.equal(salud.modo, "integrado");
  assert.equal(salud.kv, true);
  assert.equal(salud.identidad, true);

  const sinSesion = await fetchWorker("https://vants.cc/clipper/v1/clips", env);
  assert.equal(sinSesion.status, 401);

  const web = await fetchWorker("https://vants.cc/clips", env);
  assert.equal(await web.text(), "web");
});

test("/ai y /ai/* funcionan integrados con proxy /ai/gw/* hacia VANTS_GATEWAY sin preview.vants.cc", async () => {
  const fetchWorker = cargar(parchear(REAL).codigo);
  const vistos: Request[] = [];
  const env = {
    VANTS_GATEWAY: {
      fetch: async (r: Request) => {
        vistos.push(r);
        return new Response(JSON.stringify({ ok: true, storeMode: "d1-production" }), {
          status: 200,
          headers: { "content-type": "application/json", "set-cookie": "x=1" },
        });
      },
    },
  };

  const redir = await fetchWorker("https://vants.cc/ai?x=1", env);
  assert.equal(redir.status, 301);
  assert.equal(redir.headers.get("location"), "https://vants.cc/ai/?x=1");

  const hz = await fetchWorker("https://vants.cc/ai/healthz", env);
  assert.equal(hz.status, 200);
  const hzJson = await hz.json();
  assert.equal(hzJson.ok, true);
  assert.equal(hzJson.modo, "integrado");
  assert.equal(hzJson.gatewayBound, true);

  const htmlRes = await fetchWorker("https://vants.cc/ai/", env);
  assert.equal(htmlRes.status, 200);
  const html = await htmlRes.text();
  assert.ok(html.includes("VANTS Command"));
  assert.ok(!html.includes("preview.vants.cc"), "no debe referenciar preview.vants.cc");

  const gwRes = await fetchWorker("https://vants.cc/ai/gw/readyz?a=1", env, {
    headers: { authorization: "Bearer tok" },
  });
  assert.equal(gwRes.status, 200);
  assert.equal(gwRes.headers.get("set-cookie"), null);
  assert.equal(vistos.at(-1)!.url, "https://gateway.internal/readyz?a=1");
  assert.equal(vistos.at(-1)!.headers.get("authorization"), "Bearer tok");
});

test("vants-config soporta kv_namespace, kv_namespaces extra y remove_services", () => {
  const mapped = mapearBindings([
    { type: "kv_namespace", name: "CLIPS_KV", namespace_id: "kv-123" },
    { type: "service", name: "VANTS_CLIPS", service: "vants-clipper-cloud" },
    { type: "service", name: "VANTS_INT", service: "vants-integraciones" },
  ]);
  assert.deepEqual(mapped.kvs, [{ binding: "CLIPS_KV", id: "kv-123" }]);

  const cfg = construirConfig(
    {
      compatibility_date: "2026-09-22",
      compatibility_flags: [],
      bindings: [
        { type: "d1", name: "DB", id: "d1-1" },
        { type: "service", name: "VANTS_CLIPS", service: "vants-clipper-cloud" },
        { type: "service", name: "VANTS_AI", service: "vants-ai" },
        { type: "service", name: "VANTS_INT", service: "vants-integraciones" },
      ],
    },
    { resources: { script_runtime: { assets: {} } } },
    "../dist-web",
    {
      CRONS: "[]",
      WRANGLER_EXTRA: JSON.stringify({
        remove_services: ["VANTS_CLIPS", "VANTS_AI"],
        services: [{ binding: "VANTS_GATEWAY", service: "vants-ai-gateway" }],
        kv_namespaces: [{ binding: "CLIPS_KV", id: "kv-123" }],
      }),
    },
  );
  assert.deepEqual(
    cfg.services?.map((s: { binding: string }) => s.binding),
    ["VANTS_INT", "VANTS_GATEWAY"],
  );
  assert.deepEqual(cfg.kv_namespaces, [{ binding: "CLIPS_KV", id: "kv-123" }]);
});
