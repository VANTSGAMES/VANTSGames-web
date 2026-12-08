import test from "node:test";
import assert from "node:assert/strict";
import { avisoValotracker, explicarErrorValotracker } from "../client/src/lib/valotrackerEstado";

const AHORA = Date.parse("2026-12-08T01:00:00Z");

test("sin datos → aviso", () => {
  assert.equal(avisoValotracker(null, AHORA).nivel, "aviso");
  assert.equal(avisoValotracker({ ultima: null }, AHORA).nivel, "aviso");
});

test("discord_401 → error que menciona el token", () => {
  const a = avisoValotracker({ cada_min: 10, ultima: { at: "2026-12-08T00:26:47Z", ok: false, error: "discord_401", miembros: null, con_rango: null, ultimo_ok: "2026-12-03T07:42:47Z" } }, AHORA);
  assert.equal(a.nivel, "error");
  assert.match(a.detalle, /DISCORD_BOT_TOKEN/);
  assert.match(a.detalle, /Última buena/);
});

test("ok reciente → ok con recuento", () => {
  const a = avisoValotracker({ cada_min: 10, ultima: { at: "2026-12-08T00:50:00Z", ok: true, error: null, miembros: 28, con_rango: 25, ultimo_ok: "2026-12-08T00:50:00Z" } }, AHORA);
  assert.equal(a.nivel, "ok");
  assert.match(a.detalle, /25 de 28/);
});

test("ok pero viejo (más de 3 ciclos) → aviso", () => {
  const a = avisoValotracker({ cada_min: 10, ultima: { at: "2026-12-08T00:20:00Z", ok: true, error: null, miembros: 28, con_rango: 25, ultimo_ok: "2026-12-08T00:20:00Z" } }, AHORA);
  assert.equal(a.nivel, "aviso");
});

test("errores conocidos y desconocidos tienen explicación", () => {
  for (const e of ["discord_403", "discord_429", "discord_502", "falta_DISCORD_BOT_TOKEN", "sin_roles_de_rango"]) {
    assert.ok(!explicarErrorValotracker(e).startsWith("Error inesperado"), e);
  }
  assert.match(explicarErrorValotracker("raro"), /Error inesperado: raro/);
});
