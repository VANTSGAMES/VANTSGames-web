import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ANCLA, FIN, INICIO, leerTabla, parchear } from "../script/ci/parchear-seo-rutas.mjs";

const raiz = new URL("../", import.meta.url);
const tabla = leerTabla(readFileSync(new URL("client/src/lib/seo.ts", raiz), "utf8"));
const indexHtml = readFileSync(new URL("client/index.html", raiz), "utf8").replaceAll("%VITE_SITE_URL%", "https://vants.cc");

// Imitación mínima del bloque del Worker vivo que reescribe el HTML.
const BASE = `(async function (__r301, __redir301) {
  if (__r301.status === 200) {
    let html = __r301.html;
    const schemaSeo = "<script type=\\"application/ld+json\\">{}</script></head>";
    ${ANCLA}

    return html;
  }
})`;

const worker = (codigo) => new Function(`return ${codigo}`)();
const servir = (fn, ruta, cabeceras = {}) =>
  fn({ status: 200, html: indexHtml, headers: new Headers(cabeceras) }, new URL("https://vants.cc" + ruta));

const meta = (html, sel) => (html.match(new RegExp(`${sel}\\s+(?:content|href)="([^"]*)"`)) || [])[1];
const titulo = (html) => (html.match(/<title>([^<]*)<\/title>/) || [])[1];

test("la tabla sale de seo.ts y cubre la portada", () => {
  assert.ok(tabla.length > 30);
  assert.ok(tabla[0][0].test("/"));
});

test("cada ruta lleva su título, descripción, Open Graph, Twitter y canonical", async () => {
  const fn = worker(parchear(BASE, tabla).codigo);
  const html = await servir(fn, "/torneos");
  assert.equal(titulo(html), "Torneos — VANTS GAMES");
  const desc = tabla.find(([re]) => re.test("/torneos"))[2];
  assert.equal(meta(html, 'name="description"'), desc);
  assert.equal(meta(html, 'property="og:title"'), "Torneos — VANTS GAMES");
  assert.equal(meta(html, 'property="og:description"'), desc);
  assert.equal(meta(html, 'property="og:url"'), "https://vants.cc/torneos");
  assert.equal(meta(html, 'name="twitter:title"'), "Torneos — VANTS GAMES");
  assert.equal(meta(html, 'name="twitter:description"'), desc);
  assert.equal(meta(html, 'rel="canonical"'), "https://vants.cc/torneos");
});

test("respeta el orden de la tabla (lo más específico primero) y la barra final", async () => {
  const fn = worker(parchear(BASE, tabla).codigo);
  assert.equal(titulo(await servir(fn, "/torneos/crear")), "Crear mi torneo — VANTS GAMES");
  const html = await servir(fn, "/mi-equipo/plantilla/");
  assert.equal(titulo(html), "Plantilla del equipo — VANTS GAMES");
  assert.equal(meta(html, 'rel="canonical"'), "https://vants.cc/mi-equipo/plantilla");
});

test("escapa el texto para HTML", async () => {
  const fn = worker(parchear(BASE, [[/^\/x/, 'A & B "C" <d>', "e"], ...tabla]).codigo);
  const html = await servir(fn, "/x");
  assert.equal(titulo(html), "A &amp; B &quot;C&quot; &lt;d&gt;");
});

test("no toca rutas fuera de la tabla ni páginas que el Worker ya personaliza", async () => {
  const fn = worker(parchear(BASE, tabla).codigo);
  const portada = titulo(indexHtml);
  assert.equal(titulo(await servir(fn, "/no-existe")), portada);
  assert.equal(titulo(await servir(fn, "/torneos", { "x-vants-shell": "torneos-html-v2" })), portada);
});

test("idempotente y actualiza el bloque si cambia seo.ts", () => {
  const una = parchear(BASE, tabla);
  assert.equal(una.cambios, 1);
  const dos = parchear(una.codigo, tabla);
  assert.equal(dos.cambios, 0);
  assert.equal(dos.codigo, una.codigo);
  const otra = parchear(una.codigo, [[/^\/nueva/, "Nueva", "d"], ...tabla]);
  assert.equal(otra.cambios, 1);
  assert.equal(otra.codigo.split(INICIO).length - 1, 1);
  assert.equal(otra.codigo.split(FIN).length - 1, 1);
  assert.ok(otra.codigo.includes('"Nueva"'));
  assert.equal(parchear(otra.codigo, tabla).codigo, una.codigo);
});

test("falla si el código base cambió", () => {
  assert.throws(() => parchear("sin ancla", tabla), /ancla/);
});
