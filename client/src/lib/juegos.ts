/**
 * Registro central de juegos de VANTS.
 * Un solo lugar define los juegos que admite la web: torneos, equipos, roster,
 * clips, eventos y filtros. Los datos (D1 en Cloudflare) guardan el slug;
 * aquí se declara cómo se muestra cada uno.
 *
 * Los juegos con integración de estadísticas (FACEIT / Riot) tienen
 * `integrado: true` y sus logros viven en el catálogo de 1000.
 */
export type PlataformaJuego = "PC" | "Consola" | "Móvil";

export type DefJuego = {
  /** Slug guardado en la base de datos (D1) y la API. */
  slug: string;
  /** Etiqueta corta para tags y filtros. */
  label: string;
  /** Nombre completo para títulos de sección. */
  nombre: string;
  /** Género con que se presenta en el catálogo (el mismo de nueva.vants.cc). */
  genero: string;
  plataforma: PlataformaJuego;
  /** Tiene integración de estadísticas/logros (FACEIT, Riot…). */
  integrado?: boolean;
  /** Portada del juego (client/public/img/juegos/{slug}.webp (WebP; el .jpg se conserva)). */
  img?: string;
};

export const JUEGOS: DefJuego[] = [
  { slug: "valorant", label: "VALORANT", nombre: "VALORANT", genero: "Shooter táctico 5v5", plataforma: "PC", integrado: true, img: "img/juegos/valorant.webp" },
  { slug: "cs2", label: "CS2", nombre: "Counter-Strike 2", genero: "Shooter táctico 5v5", plataforma: "PC", integrado: true, img: "img/juegos/cs2.webp" },
  { slug: "fortnite", label: "FORTNITE", nombre: "Fortnite", genero: "Battle royale", plataforma: "PC", img: "img/juegos/fortnite.webp" },
  { slug: "fc27", label: "FC 27", nombre: "EA SPORTS FC 27", genero: "Fútbol", plataforma: "Consola", img: "img/juegos/fc27.webp" },
  { slug: "freefire", label: "FREE FIRE", nombre: "Free Fire", genero: "Battle royale móvil", plataforma: "Móvil", img: "img/juegos/freefire.webp" },
  { slug: "lol", label: "LOL", nombre: "League of Legends", genero: "MOBA 5v5", plataforma: "PC", img: "img/juegos/lol.webp" },
  { slug: "wildrift", label: "WILD RIFT", nombre: "League of Legends: Wild Rift", genero: "MOBA móvil", plataforma: "Móvil", img: "img/juegos/wildrift.webp" },
  { slug: "warzone", label: "WARZONE", nombre: "Call of Duty: Warzone", genero: "Battle royale", plataforma: "PC", img: "img/juegos/warzone.webp" },
  { slug: "mlbb", label: "MLBB", nombre: "Mobile Legends: Bang Bang", genero: "MOBA móvil", plataforma: "Móvil", img: "img/juegos/mlbb.webp" },
];

/** Criterios de orden del catálogo «Todos los juegos» de la portada. */
export type OrdenJuegos = "popularidad" | "nombre" | "genero";

type TorneoEnLista = { game?: { slug?: string | null } | null; is_demo?: boolean } | null;

/**
 * Torneos activos por juego: suma las listas que se le pasen (en curso, próximos…),
 * descarta las demos y solo cuenta juegos del catálogo.
 */
export function torneosPorJuego(...listas: (TorneoEnLista[] | undefined)[]): Record<string, number> {
  const n: Record<string, number> = {};
  for (const t of listas.flat()) {
    const slug = t?.game?.slug || "";
    if (!slug || t?.is_demo || !JUEGO_POR_SLUG[slug]) continue;
    n[slug] = (n[slug] || 0) + 1;
  }
  return n;
}

/**
 * Ordena una copia del catálogo sin tocar el original.
 * «Popularidad» son los torneos activos; los empates (y el resto de criterios)
 * se deshacen por nombre y, al final, por el orden del catálogo.
 */
export function ordenarJuegos(juegos: DefJuego[], orden: OrdenJuegos, activos: Record<string, number> = {}): DefJuego[] {
  const posicion = new Map(juegos.map((j, i) => [j.slug, i]));
  const delCatalogo = (a: DefJuego, b: DefJuego) => (posicion.get(a.slug) ?? 0) - (posicion.get(b.slug) ?? 0);
  const texto = (x: string, y: string) => x.localeCompare(y, "es", { sensitivity: "base" });
  return [...juegos].sort((a, b) => {
    if (orden === "popularidad") return (activos[b.slug] || 0) - (activos[a.slug] || 0) || delCatalogo(a, b);
    if (orden === "genero") return texto(a.genero, b.genero) || texto(a.nombre, b.nombre) || delCatalogo(a, b);
    return texto(a.nombre, b.nombre) || delCatalogo(a, b);
  });
}

/** Mapa slug → definición. */
export const JUEGO_POR_SLUG: Record<string, DefJuego> = Object.fromEntries(JUEGOS.map((j) => [j.slug, j]));

/** Portada de un juego por slug (fallback: cadena vacía). */
export const portadaJuego = (slug?: string | null) => (slug ? JUEGO_POR_SLUG[slug]?.img || "" : "");

/** Nombre completo de un juego por slug (fallback: el slug en mayúsculas). */
export const nombreJuego = (slug?: string | null) => (slug ? JUEGO_POR_SLUG[slug]?.nombre || slug : "");

/** Etiqueta corta de un juego por slug. */
export const etiquetaJuego = (slug?: string | null) => (slug ? JUEGO_POR_SLUG[slug]?.label || slug.toUpperCase() : "");

/** Opciones `<option>` para selects con todos los juegos. */
export const opcionesJuegos = (extra?: { value: string; label: string }[]) => [
  ...JUEGOS.map((j) => ({ value: j.slug, label: j.nombre })),
  ...(extra || []),
];

/** Filtros de juego con "Todos" primero: [{ v: "", l: "Todos" }, …]. */
export const filtrosJuegos = () => [{ v: "", l: "Todos" }, ...JUEGOS.map((j) => ({ v: j.slug, l: j.label }))];
