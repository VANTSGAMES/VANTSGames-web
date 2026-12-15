import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  JUEGOS_PRINCIPALES_CIRCUITO,
  obtenerArtePorJuego,
  obtenerArteTorneo,
  obtenerTemaJuego,
  resolverSlugJuego,
} from "../client/src/lib/juegoArte";

const PUBLIC_DIR = path.resolve("client/public");

test("Todos los assets de VALORANT, CS2 y Fortnite declarados en juegoArte existen en client/public", () => {
  for (const slug of JUEGOS_PRINCIPALES_CIRCUITO) {
    const tema = obtenerTemaJuego(slug);
    assert.equal(tema.slug, slug);
    const rutas = [
      tema.banner.src,
      tema.destacado.src,
      ...tema.modos.map((m) => m.src),
      ...tema.galeria.map((g) => g.src),
    ];
    for (const rel of rutas) {
      const full = path.join(PUBLIC_DIR, rel);
      assert.ok(fs.existsSync(full), `Falta el asset de ${slug}: ${rel}`);
    }
  }
});

test("Un torneo de VALORANT siempre recibe imágenes de VALORANT y nunca de CS2 ni Fortnite", () => {
  const torneoVal = {
    slug: "torneo-apertura-cs2-circuito-vants",
    nombre: "Torneo Apertura Valorant· Circuito VANTS",
    game: { slug: "valorant", nombre: "VALORANT" },
  };
  for (const variante of ["banner", "featured", "card", "league", "cup"] as const) {
    const arte = obtenerArteTorneo(torneoVal, variante);
    assert.equal(arte.tema.slug, "valorant");
    assert.ok(arte.src.startsWith("img/juegos/valorant/"), `Esperaba arte de valorant para ${variante}, obtuvo ${arte.src}`);
  }
});

test("Un torneo de CS2 siempre recibe imágenes de CS2 y nunca de VALORANT ni Fortnite", () => {
  const torneoCs2 = {
    slug: "torneo-apertura-cs2-circuito-van-2",
    nombre: "Torneo Apertura CS2 · Circuito VANTS",
    game: { slug: "cs2", nombre: "Counter-Strike 2" },
  };
  for (const variante of ["banner", "featured", "card", "league", "cup"] as const) {
    const arte = obtenerArteTorneo(torneoCs2, variante);
    assert.equal(arte.tema.slug, "cs2");
    assert.ok(arte.src.startsWith("img/juegos/cs2/"), `Esperaba arte de cs2 para ${variante}, obtuvo ${arte.src}`);
  }
});

test("Un torneo de Fortnite siempre recibe imágenes de Fortnite y nunca de VALORANT ni CS2", () => {
  const torneoFn = {
    slug: "copa-latam-fortnite-s4",
    nombre: "Copa LATAM Fortnite Zero Build",
    game: { slug: "fortnite", nombre: "Fortnite" },
  };
  for (const variante of ["banner", "featured", "card", "league", "cup"] as const) {
    const arte = obtenerArteTorneo(torneoFn, variante);
    assert.equal(arte.tema.slug, "fortnite");
    assert.ok(
      arte.src.startsWith("img/juegos/fortnite/") || arte.src === "img/juegos/fortnite.webp",
      `Esperaba arte de fortnite para ${variante}, obtuvo ${arte.src}`,
    );
  }
});

test("resolverSlugJuego deduce correctamente el juego desde alias o título cuando falta el slug", () => {
  assert.equal(resolverSlugJuego("counter-strike-2"), "cs2");
  assert.equal(resolverSlugJuego("val"), "valorant");
  assert.equal(resolverSlugJuego("fn"), "fortnite");
  assert.equal(resolverSlugJuego(null, "Torneo Apertura CS2 · LATAM"), "cs2");
  assert.equal(resolverSlugJuego(null, "Copa Oficial VALORANT S4"), "valorant");
  assert.equal(resolverSlugJuego(null, "Cash Cup Fortnite Duos"), "fortnite");
});

test("TorneosHub, LigasHub, CopasComunidad y MisEventos ya no fijan agentes de VALORANT para otros juegos", () => {
  for (const rel of [
    "client/src/pages/TorneosHub.tsx",
    "client/src/pages/LigasHub.tsx",
    "client/src/pages/CopasComunidad.tsx",
    "client/src/pages/MisEventos.tsx",
  ]) {
    const src = fs.readFileSync(path.resolve(rel), "utf8");
    assert.equal(src.includes("valorantCatalogo"), false, `${rel} no debe cargar agentes fijos de VALORANT`);
    assert.ok(src.includes("juegoArte"), `${rel} debe usar el registro dinámico juegoArte`);
  }
});

test("obtenerArtePorJuego devuelve un resultado determinista para la misma semilla", () => {
  const a = obtenerArtePorJuego("cs2", "card", "major-caracas-1");
  const b = obtenerArtePorJuego("cs2", "card", "major-caracas-1");
  assert.equal(a.src, b.src);
});

test("Fortnite usa solo las imágenes originales y Home no incluye el bloque demo de galería Shaders/Pixel Reveal", () => {
  for (const old of ["banner.webp", "duel.webp", "champion.webp"]) {
    assert.equal(
      fs.existsSync(path.join(PUBLIC_DIR, "img/juegos/fortnite", old)),
      false,
      `La imagen generada ${old} debe estar eliminada`,
    );
  }
  const home = fs.readFileSync(path.resolve("client/src/pages/Home.tsx"), "utf8");
  assert.equal(home.includes("ARENA VISUAL"), false);
  assert.equal(home.includes("Repetir Pixel Reveal"), false);
  assert.equal(home.includes("home-shader-arena"), false);
});
