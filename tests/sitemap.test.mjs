import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ANCLA, INICIO, PAGINAS, parchear, urls, xml } from "../script/ci/parchear-sitemap.mjs";

const raiz = new URL("../", import.meta.url);
const app = readFileSync(new URL("client/src/App.tsx", raiz), "utf8");

// Imitación mínima del punto del Worker vivo donde se inserta (igual que parchear-rutas-unicas).
const BASE = `(async function (request, __redir301) {
${ANCLA}
    return new Response("sitemap viejo");
})`;
const worker = (codigo) => new Function(`return ${codigo}`)();
const pedir = (fn, ruta, method = "GET") => fn(new Request("https://vants.cc" + ruta, { method }), new URL("https://vants.cc" + ruta));

test("sirve el sitemap nuevo en /sitemap.xml y deja pasar lo demás", async () => {
  const fn = worker(parchear(BASE).codigo);
  const r = await pedir(fn, "/sitemap.xml");
  assert.equal(r.headers.get("content-type"), "application/xml; charset=utf-8");
  const cuerpo = await r.text();
  assert.equal(cuerpo, xml());
  assert.match(cuerpo, /<loc>https:\/\/vants\.cc\/marcas<\/loc>/);
  assert.match(cuerpo, /<loc>https:\/\/vants\.cc\/es\/tournaments\/valorant\/upcoming<\/loc>/);
  assert.equal(await (await pedir(fn, "/sitemap.xml", "HEAD")).text(), "");
  assert.equal(await (await pedir(fn, "/torneos")).text(), "sitemap viejo");
});

test("es idempotente y falla si cambia el código base", () => {
  const una = parchear(BASE).codigo;
  const dos = parchear(una);
  assert.equal(dos.cambios, 0);
  assert.equal(dos.codigo.split(INICIO).length - 1, 1);
  assert.throws(() => parchear("sin ancla"), /ancla/);
});

test("solo lista páginas públicas activas: ni redirecciones antiguas ni páginas con sesión", () => {
  const antiguas = new Set([...app.matchAll(/\["(\/[^"]*)", "\/[^"]*"\]/g)].map((m) => m[1]));
  for (const [ruta] of PAGINAS) {
    assert.equal(antiguas.has(ruta), false, `${ruta} es una URL retirada que redirige`);
    if (ruta === "/") continue;
    const linea = app.split("\n").find((l) => l.includes(`path="${ruta}"`));
    assert.ok(linea, `${ruta} no es una ruta de la web`);
    assert.equal(linea.includes("<Privado"), false, `${ruta} pide sesión: no va en el sitemap`);
  }
  for (const vieja of ["/sala", "/equipos", "/ranking", "/creadores", "/tienda", "/partidos", "/jugadores"]) {
    assert.equal(urls().some((u) => u.loc === "https://vants.cc" + vieja), false, vieja);
  }
});
