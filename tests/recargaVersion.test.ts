import test from "node:test";
import assert from "node:assert/strict";
import { esErrorDeVersion, recargarPorVersion } from "../client/src/lib/recargaVersion";

test("reconoce los errores de archivos de una versión anterior", () => {
  assert.equal(esErrorDeVersion("Failed to fetch dynamically imported module: https://vants-preview.vants.workers.dev/assets/Apps-CWcCa0zK.js"), true);
  assert.equal(esErrorDeVersion("Importing a module script failed."), true);
  assert.equal(esErrorDeVersion("Cannot read properties of undefined"), false);
});

test("recarga una sola vez para no entrar en bucle", () => {
  const mem = new Map<string, string>();
  const almacen = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
  let recargas = 0;
  const r = () => { recargas++; };
  assert.equal(recargarPorVersion(1_000, almacen, r), true);
  assert.equal(recargarPorVersion(5_000, almacen, r), false, "dentro de 30 s no repite");
  assert.equal(recargarPorVersion(40_000, almacen, r), true, "pasado el margen puede volver a intentarlo");
  assert.equal(recargas, 2);
});
