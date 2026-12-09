import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { JUEGOS, ordenarJuegos, torneosPorJuego } from "../client/src/lib/juegos";

const slugs = (j: { slug: string }[]) => j.map((x) => x.slug);
const torneo = (slug: string, demo = false) => ({ game: { slug }, is_demo: demo });

test("torneosPorJuego suma en curso y próximos por juego, sin contar demos ni juegos fuera del catálogo", () => {
  const n = torneosPorJuego(
    [torneo("valorant"), torneo("valorant"), torneo("lol", true)],
    [torneo("valorant"), torneo("freefire"), torneo("clashroyale")],
    undefined,
    [null, { game: null }, { game: { slug: null } }],
  );
  assert.deepEqual(n, { valorant: 3, freefire: 1 });
  assert.deepEqual(torneosPorJuego(), {});
});

test("ordenarJuegos por popularidad: más torneos activos primero, empates en el orden del catálogo y sin tocar el original", () => {
  const original = slugs(JUEGOS);
  const populares = ordenarJuegos(JUEGOS, "popularidad", { freefire: 2, valorant: 3, mlbb: 3, clashroyale: 9 });
  assert.deepEqual(slugs(populares).slice(0, 4), ["valorant", "mlbb", "freefire", "cs2"]);
  assert.deepEqual(slugs(populares).slice(4), ["fortnite", "fc27", "lol", "wildrift", "warzone"]);
  assert.equal(slugs(populares).length, JUEGOS.length, "El orden debe conservar todos los juegos");
  assert.deepEqual(slugs(JUEGOS), original, "ordenarJuegos no debe mutar el catálogo");
  // Sin torneos activos, la popularidad deja el orden del catálogo tal cual.
  assert.deepEqual(slugs(ordenarJuegos(JUEGOS, "popularidad")), original);
});

test("ordenarJuegos por nombre va de la A a la Z sin distinguir mayúsculas", () => {
  assert.deepEqual(slugs(ordenarJuegos(JUEGOS, "nombre")), [
    "warzone", "cs2", "fc27", "fortnite", "freefire", "lol", "wildrift", "mlbb", "valorant",
  ]);
});

test("ordenarJuegos por género agrupa el mismo género y dentro lo ordena por nombre", () => {
  const porGenero = ordenarJuegos(JUEGOS, "genero");
  assert.deepEqual(slugs(porGenero), [
    "warzone", "fortnite", "freefire", "fc27", "lol", "wildrift", "mlbb", "cs2", "valorant",
  ]);
  // Los juegos de un mismo género quedan juntos y "Fútbol" se cuela entre los géneros con F.
  const generos = porGenero.map((j) => j.genero);
  assert.deepEqual(generos, [
    "Battle royale", "Battle royale", "Battle royale móvil", "Fútbol", "MOBA 5v5", "MOBA móvil", "MOBA móvil", "Shooter táctico 5v5", "Shooter táctico 5v5",
  ]);
  for (const j of JUEGOS) assert.ok(j.genero.length > 0, `${j.slug} debe tener género`);
});

test("El catálogo de la portada tiene los mismos juegos y géneros que nueva.vants.cc", { skip: !fs.existsSync(path.resolve("astro/src/lib/vants.ts")) && "astro/ no está en este checkout" }, () => {
  const astro = fs.readFileSync(path.resolve("astro/src/lib/vants.ts"), "utf8");
  const inicio = astro.indexOf("export const JUEGOS = [");
  assert.ok(inicio >= 0, "vants.ts de astro debe declarar JUEGOS");
  const bloque = astro.slice(inicio, astro.indexOf("];", inicio));
  const filas = [...bloque.matchAll(/\{\s*slug:\s*"([^"]+)"[^\n]*?genero:\s*"([^"]+)"\s*\}/g)].map((m) => [m[1], m[2]]);
  assert.equal(filas.length, 9, "astro debe listar 9 juegos");
  assert.deepEqual(JUEGOS.map((j) => [j.slug, j.genero]), filas);
});

test("La portada incluye VANTS Shield y el catálogo «Todos los juegos» ordenable vive en Track", () => {
  const home = fs.readFileSync(path.resolve("client/src/pages/Home.tsx"), "utf8");
  // Franja de juego limpio: los 4 anti-cheats que detecta VANTS Shield y la descarga de VANTS PC.
  for (const texto of [
    'data-testid="home-shield"',
    "Juego limpio · VANTS Shield",
    '"Vanguard"',
    '"FACEIT"',
    '"EAC"',
    '"BattlEye"',
    '<Link href="/clipper" className="btn btn-sm a5-shield-cta">',
    "Descargar VANTS PC",
    "Torneos activos",
  ]) {
    assert.ok(home.includes(texto), `Home.tsx debe incluir ${texto}`);
  }
  assert.equal(home.includes('data-testid="home-juegos"'), false, "Home.tsx no debe mostrar el catálogo Todos los juegos");
  assert.equal(home.includes("<Catalogo"), false, "Home.tsx no debe renderizar Catalogo");

  // Catálogo ordenable por popularidad, nombre y género ahora vive en /track.
  const track = fs.readFileSync(path.resolve("client/src/pages/Track.tsx"), "utf8");
  for (const texto of [
    'id="juegos"',
    'data-testid="track-juegos"',
    'data-testid="track-juegos-orden"',
    'data-testid="track-juegos-lista"',
    'v: "popularidad"',
    'v: "nombre"',
    'v: "genero"',
    "ordenarJuegos(JUEGOS, orden, activos)",
    "torneosPorJuego(",
    "estado=ongoing",
    "estado=upcoming",
    "href={`/track/${j.slug}`}",
  ]) {
    assert.ok(track.includes(texto), `Track.tsx debe incluir ${texto}`);
  }
});

test("Cada juego tiene su página dentro de vants.cc (/juegos/:slug), traída de nueva.vants.cc", () => {
  const app = fs.readFileSync(path.resolve("client/src/App.tsx"), "utf8");
  assert.ok(app.includes('path="/juegos/:slug"'), "Falta la ruta /juegos/:slug");
  assert.ok(app.includes('path="/app"'), "/app (enlace de nueva.vants.cc) debe llevar a /apps");
  const pag = fs.readFileSync(path.resolve("client/src/pages/JuegoPagina.tsx"), "utf8");
  for (const t of ['data-testid="juego-hero"', 'data-testid="juego-podio"', 'id="torneos"', 'id="clips"', 'id="ultimo"']) assert.ok(pag.includes(t), `JuegoPagina debe incluir ${t}`);
  assert.equal(/https?:\/\/[a-z.]*vants\.cc/.test(pag), false, "La página de juego no debe enlazar a otras webs");
});
