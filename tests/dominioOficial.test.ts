import test from "node:test";
import assert from "node:assert/strict";
import { parchear, MARCA } from "../script/ci/parchear-dominio-oficial.mjs";
import { construirConfig } from "../script/ci/vants-config.mjs";

// Fragmentos reales del Worker `vants` en producción (01/12/2026).
const REAL = `function busCliente(env) {
  if (!env || !env.VANTS_BUS_URL || !env.VANTS_BUS_SECRET) return null;
  if (!_busCli) {
    _busCli = new VantsBus({
      busUrl: env.VANTS_BUS_URL,
      projectId: "playvants-web",
      secret: env.VANTS_BUS_SECRET
    });
  }
  return _busCli;
}
const botUrl = String(env && env.VANTS_BOT_URL || "").replace(/\\/+$/, "");
ctx.waitUntil( fetch(botUrl + "/evento-discord", { method: "POST" }).catch(() => { }) );`;

test("parchea el bus y el bot para usar Service Bindings, de forma idempotente", () => {
  const { codigo, cambios } = parchear(REAL);
  assert.equal(cambios, 2);
  assert.ok(codigo.startsWith(MARCA));
  assert.match(codigo, /fetchImpl: env\.VANTS_BUS \? \(u, i\) => env\.VANTS_BUS\.fetch\(u, i\) : void 0/);
  assert.match(codigo, /\(env\.VANTS_BOT \? \(u, i\) => env\.VANTS_BOT\.fetch\(u, i\) : fetch\)\(botUrl \+ "\/evento-discord"/);
  assert.equal(parchear(codigo).cambios, 0, "segunda pasada no cambia nada");
  new Function("env", "ctx", "VantsBus", "_busCli", codigo.replace(MARCA, ""));
});

test("si el código base cambia, falla en vez de desplegar a medias", () => {
  assert.throws(() => parchear("const x = 1;"), /Código base inesperado/);
});

test("la config de vants mezcla vars y servicios sin perder los existentes y apaga workers.dev", () => {
  const set = { compatibility_date: "2026-09-22", bindings: [
    { type: "plain_text", name: "VANTS_BUS_URL", text: "https://vants-bus.vants.workers.dev" },
    { type: "plain_text", name: "OTRA", text: "se conserva" },
    { type: "service", name: "VANTS_INT", service: "vants-integraciones" },
  ] };
  const ver = { resources: { script_runtime: { assets: {} } } };
  const extra = { workers_dev: false, services: [{ binding: "VANTS_INT", service: "vants-integraciones" }, { binding: "VANTS_BUS", service: "vants-bus" }], vars: { VANTS_BUS_URL: "https://bus.vants.cc" } };
  const cfg: any = construirConfig(set, ver, "dist", { WRANGLER_EXTRA: JSON.stringify(extra) } as any);
  assert.equal(cfg.workers_dev, false);
  assert.deepEqual(cfg.vars, { VANTS_BUS_URL: "https://bus.vants.cc", OTRA: "se conserva" });
  assert.deepEqual(cfg.services.map((s: any) => s.binding), ["VANTS_INT", "VANTS_BUS"]);
});
