import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const leer = (p: string) => fs.readFileSync(path.resolve(p), "utf8");

test("La mascota se ve en la portada de invitado y en la ventana de acceso", () => {
  assert.ok(fs.existsSync(path.resolve("client/public/img/mascota.webp")), "Falta img/mascota.webp");
  assert.ok(leer("client/src/pages/Home.tsx").includes('data-testid="home-mascota"'), "La portada debe mostrar la mascota");
  assert.ok(leer("client/src/components/LoginGateOverlay.tsx").includes('data-testid="gate-mascota"'), "La ventana de acceso debe mostrar la mascota");
});

test("Los efectos de movimiento de Astro están activos en la web principal", () => {
  const mov = leer("client/src/lib/movimiento.ts");
  for (const f of ["apariciones", "inclinaciones", "focos", "prefers-reduced-motion"]) assert.ok(mov.includes(f), `movimiento.ts debe incluir ${f}`);
  assert.ok(leer("client/src/components/Layout.tsx").includes("iniciarMovimiento()"), "El Shell debe arrancar los efectos");
  const css = leer("client/src/index.css");
  for (const c of [".mv-aparece", ".mv-inclina", ".mv-foco", "@keyframes mv-flotar"]) assert.ok(css.includes(c), `Falta ${c} en index.css`);
});
