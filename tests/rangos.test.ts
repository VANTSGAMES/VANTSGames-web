import test from "node:test";
import assert from "node:assert/strict";
import { RANGOS, rangoDeXp } from "../client/src/lib/rangos";
import { DEF_V1, GL } from "../client/src/lib/emblemaV1";

test("rangoDeXp: límites, progreso y último rango", () => {
  assert.equal(rangoDeXp(0).actual.nombre, "Recluta");
  assert.equal(rangoDeXp(249).actual.nombre, "Recluta");
  assert.equal(rangoDeXp(250).actual.nombre, "Bronce");
  const oro = rangoDeXp(2090);
  assert.equal(oro.actual.nombre, "Oro");
  assert.equal(oro.siguiente?.nombre, "Platino");
  assert.equal(oro.faltan, 910);
  assert.ok(oro.progreso > 0.39 && oro.progreso < 0.4);
  const top = rangoDeXp(999999);
  assert.equal(top.actual.nombre, "Leyenda VANTS");
  assert.equal(top.siguiente, null);
  assert.equal(rangoDeXp(-5).actual.nombre, "Recluta");
  assert.equal(rangoDeXp(NaN).actual.nombre, "Recluta");
});

test("cada rango tiene emblema en el motor V1 con glifo existente y umbrales crecientes", () => {
  RANGOS.forEach((r, i) => {
    const d = DEF_V1[r.code];
    assert.ok(d, "falta emblema " + r.code);
    assert.ok(GL[d.gl] || d.gl === "v", "glifo " + d.gl);
    if (i > 0) assert.ok(r.desde > RANGOS[i - 1].desde);
  });
});
