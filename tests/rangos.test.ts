import test from "node:test";
import assert from "node:assert/strict";
import { RANGOS, rangoDeXp, rangoTextoXp } from "../client/src/lib/rangos";
import { DEF_V1, GL } from "../client/src/lib/emblemaV1";

test("rangoDeXp: 9 rangos (Hierro a Inmortal), límites, progreso y último rango", () => {
  assert.equal(RANGOS.length, 9);
  assert.deepEqual(
    RANGOS.map((r) => r.nombre),
    ["Hierro", "Bronce", "Plata", "Oro", "Platino", "Diamante", "Maestro", "Legend", "Inmortal"],
  );
  assert.equal(rangoDeXp(0).actual.nombre, "Hierro");
  assert.equal(rangoDeXp(799).actual.nombre, "Hierro");
  assert.equal(rangoDeXp(800).actual.nombre, "Bronce");
  assert.equal(rangoDeXp(1200).actual.nombre, "Plata");
  assert.equal(rangoDeXp(1600).actual.nombre, "Oro");
  const plat = rangoDeXp(2090);
  assert.equal(plat.actual.nombre, "Platino");
  assert.equal(plat.siguiente?.nombre, "Diamante");
  assert.equal(plat.faltan, 510);
  assert.ok(plat.progreso > 0.14 && plat.progreso < 0.16);
  assert.equal(rangoDeXp(2600).actual.nombre, "Diamante");
  assert.equal(rangoDeXp(3200).actual.nombre, "Maestro");
  assert.equal(rangoDeXp(4000).actual.nombre, "Legend");
  const top = rangoDeXp(5000);
  assert.equal(top.actual.nombre, "Inmortal");
  assert.equal(top.siguiente, null);
  assert.equal(rangoDeXp(999999).actual.nombre, "Inmortal");
  assert.equal(rangoDeXp(-5).actual.nombre, "Hierro");
  assert.equal(rangoDeXp(NaN).actual.nombre, "Hierro");
  assert.match(rangoTextoXp(RANGOS[0]), /0 - 799 XP/);
  assert.match(rangoTextoXp(RANGOS[8]), /5[.,]000\+ XP/);
});

test("cada rango tiene emblema en el motor V1 con glifo existente y umbrales crecientes", () => {
  RANGOS.forEach((r, i) => {
    const d = DEF_V1[r.code];
    assert.ok(d, "falta emblema " + r.code);
    assert.ok(GL[d.gl], "glifo " + d.gl);
    assert.notEqual(d.gl, "v", "ningún rango debe usar el logo VANTS en su glifo 3D");
    if (i > 0) assert.ok(r.desde > RANGOS[i - 1].desde);
  });
});
