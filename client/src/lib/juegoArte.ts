import { JUEGO_POR_SLUG } from "./juegos";

/**
 * Registro central de arte y tema visual por juego (CS2, VALORANT, Fortnite y resto del circuito).
 * Garantiza que cada torneo, liga, copa, evento y módulo del inicio autenticado
 * muestre exclusivamente imágenes de su juego correspondiente.
 */

export type JuegoDestacadoSlug = "valorant" | "cs2" | "fortnite";

export interface PiezaArteJuego {
  /** Ruta relativa a `client/public/` (para usar con `pub(...)`). */
  src: string;
  alt: string;
  titulo: string;
  etiqueta: string;
  objectPosition: string;
}

export interface TemaVisualJuego {
  slug: string;
  nombre: string;
  etiqueta: string;
  subtitulo: string;
  accent: string;
  accentSoft: string;
  accentBorder: string;
  shaderColorA: string;
  shaderColorB: string;
  shaderColorC: string;
  fallbackGradient: string;
  banner: PiezaArteJuego;
  destacado: PiezaArteJuego;
  modos: [PiezaArteJuego, PiezaArteJuego, PiezaArteJuego];
  galeria: PiezaArteJuego[];
}

export const JUEGOS_PRINCIPALES_CIRCUITO: readonly JuegoDestacadoSlug[] = [
  "valorant",
  "cs2",
  "fortnite",
] as const;

const ARTE_VALORANT: TemaVisualJuego = {
  slug: "valorant",
  nombre: "VALORANT",
  etiqueta: "VALORANT",
  subtitulo: "Shooter táctico 5v5 · Circuito LATAM",
  accent: "#ff0d2e",
  accentSoft: "rgba(255, 13, 46, 0.16)",
  accentBorder: "rgba(255, 70, 85, 0.45)",
  shaderColorA: "#ff0d2e",
  shaderColorB: "#101724",
  shaderColorC: "#2ee6d6",
  fallbackGradient:
    "radial-gradient(70% 60% at 84% 22%, rgba(255, 13, 46, 0.3), transparent 68%), radial-gradient(50% 50% at 15% 84%, rgba(46, 230, 214, 0.16), transparent 70%), linear-gradient(135deg, #0b0d14 0%, #140b12 58%, #0a0a0c 100%)",
  banner: {
    src: "img/juegos/valorant/fade.webp",
    alt: "VALORANT · Competitivo Fade y rangos del circuito VANTS",
    titulo: "Fade · Ascenso Competitivo",
    etiqueta: "Ranked & Torneos",
    objectPosition: "center 24%",
  },
  destacado: {
    src: "img/juegos/valorant/neon.webp",
    alt: "VALORANT · Neon en velocidad eléctrica",
    titulo: "Neon · Velocidad de Circuito",
    etiqueta: "Duelista",
    objectPosition: "center 28%",
  },
  modos: [
    {
      src: "img/juegos/valorant/neon.webp",
      alt: "Torneos oficiales de VALORANT",
      titulo: "Neon · Torneos",
      etiqueta: "5v5 Oficial",
      objectPosition: "center 25%",
    },
    {
      src: "img/juegos/valorant/fade.webp",
      alt: "Ligas competitivas de VALORANT",
      titulo: "Fade · Ligas",
      etiqueta: "Divisiones S4",
      objectPosition: "center 22%",
    },
    {
      src: "img/juegos/valorant/jett.webp",
      alt: "Copas comunitarias de VALORANT",
      titulo: "Jett · Copas",
      etiqueta: "Comunidad LATAM",
      objectPosition: "center 25%",
    },
  ],
  galeria: [
    {
      src: "img/juegos/valorant/neon.webp",
      alt: "VALORANT · Neon en combate eléctrico",
      titulo: "Neon · Overdrive",
      etiqueta: "VALORANT",
      objectPosition: "center 28%",
    },
    {
      src: "img/juegos/valorant/fade.webp",
      alt: "VALORANT · Fade frente a rangos competitivos",
      titulo: "Fade · ELO & Rangos",
      etiqueta: "VALORANT",
      objectPosition: "center 22%",
    },
    {
      src: "img/juegos/valorant/jett.webp",
      alt: "VALORANT · Jett con Tormenta de Cuchillas",
      titulo: "Jett · Bladestorm",
      etiqueta: "VALORANT",
      objectPosition: "center 26%",
    },
    {
      src: "img/juegos/valorant/killjoy.webp",
      alt: "VALORANT · Killjoy y su torreta táctica",
      titulo: "Killjoy · Defensa de Sitio",
      etiqueta: "VALORANT",
      objectPosition: "center 25%",
    },
    {
      src: "img/juegos/valorant/iso.webp",
      alt: "VALORANT · Iso con Vandal en duelo 1v1",
      titulo: "Iso · Duelo Directo",
      etiqueta: "VALORANT",
      objectPosition: "center 22%",
    },
    {
      src: "img/juegos/valorant/gekko.webp",
      alt: "VALORANT · Gekko y Wingman entrando al sitio",
      titulo: "Gekko · Escuadra",
      etiqueta: "VALORANT",
      objectPosition: "center 24%",
    },
    {
      src: "img/juegos/valorant/clove.webp",
      alt: "VALORANT · Clove controlando el mapa",
      titulo: "Clove · Controlador",
      etiqueta: "VALORANT",
      objectPosition: "center 20%",
    },
  ],
};

const ARTE_CS2: TemaVisualJuego = {
  slug: "cs2",
  nombre: "Counter-Strike 2",
  etiqueta: "CS2",
  subtitulo: "Shooter táctico 5v5 · FACEIT & ELO",
  accent: "#f59e0b",
  accentSoft: "rgba(245, 158, 11, 0.16)",
  accentBorder: "rgba(245, 158, 11, 0.45)",
  shaderColorA: "#f59e0b",
  shaderColorB: "#0f0d0b",
  shaderColorC: "#ff5500",
  fallbackGradient:
    "radial-gradient(68% 58% at 84% 24%, rgba(245, 158, 11, 0.28), transparent 68%), radial-gradient(50% 48% at 14% 85%, rgba(255, 85, 0, 0.16), transparent 70%), linear-gradient(135deg, #0d0b09 0%, #171009 58%, #0a0a0b 100%)",
  banner: {
    src: "img/juegos/cs2/banner.webp",
    alt: "Counter-Strike 2 · Agente con AWP Dragon Lore al atardecer",
    titulo: "CS2 · AWP Dragon Lore",
    etiqueta: "Arena CS2",
    objectPosition: "center 34%",
  },
  destacado: {
    src: "img/juegos/cs2/awp.webp",
    alt: "Counter-Strike 2 · Agente con AWP Dragon Lore",
    titulo: "CS2 · Precisión Táctica",
    etiqueta: "5v5 Competitivo",
    objectPosition: "center 24%",
  },
  modos: [
    {
      src: "img/juegos/cs2/awp.webp",
      alt: "Torneos oficiales de Counter-Strike 2",
      titulo: "AWP · Torneos CS2",
      etiqueta: "Circuito Oficial",
      objectPosition: "center 22%",
    },
    {
      src: "img/juegos/cs2/darryl.webp",
      alt: "Ligas competitivas de Counter-Strike 2",
      titulo: "Miami Darryl · Ligas",
      etiqueta: "FACEIT ELO",
      objectPosition: "center 24%",
    },
    {
      src: "img/juegos/cs2/duo.webp",
      alt: "Copas comunitarias de Counter-Strike 2",
      titulo: "Escuadra AK-47 · Copas",
      etiqueta: "Comunidad LATAM",
      objectPosition: "center 22%",
    },
  ],
  galeria: [
    {
      src: "img/juegos/cs2/awp.webp",
      alt: "Counter-Strike 2 · AWP Dragon Lore en atardecer dorado",
      titulo: "AWP Dragon Lore · Clutch",
      etiqueta: "CS2",
      objectPosition: "center 22%",
    },
    {
      src: "img/juegos/cs2/darryl.webp",
      alt: "Counter-Strike 2 · Sir Bloody Miami Darryl",
      titulo: "Sir Bloody Darryl · Major",
      etiqueta: "CS2",
      objectPosition: "center 25%",
    },
    {
      src: "img/juegos/cs2/duo.webp",
      alt: "Counter-Strike 2 · Dúo táctico con AK-47",
      titulo: "Escuadra AK-47 · Tactical",
      etiqueta: "CS2",
      objectPosition: "center 22%",
    },
    {
      src: "img/juegos/cs2/banner.webp",
      alt: "Counter-Strike 2 · Panorámica de agente con AWP",
      titulo: "Horizonte Dorado · Arena",
      etiqueta: "CS2",
      objectPosition: "center 35%",
    },
    {
      src: "img/juegos/cs2/palms.webp",
      alt: "Counter-Strike 2 · Agente Guerrilla Warfare",
      titulo: "Guerrilla · Zona Caliente",
      etiqueta: "CS2",
      objectPosition: "center 18%",
    },
    {
      src: "img/juegos/cs2/arcade.webp",
      alt: "Counter-Strike 2 · Darryl y arcade comunitario",
      titulo: "Darryl · Sala Comunitaria",
      etiqueta: "CS2",
      objectPosition: "center 35%",
    },
  ],
};

const ARTE_FORTNITE: TemaVisualJuego = {
  slug: "fortnite",
  nombre: "Fortnite",
  etiqueta: "FORTNITE",
  subtitulo: "Battle Royale · Zero Build & Build Cups",
  accent: "#38bdf8",
  accentSoft: "rgba(56, 189, 248, 0.16)",
  accentBorder: "rgba(56, 189, 248, 0.45)",
  shaderColorA: "#38bdf8",
  shaderColorB: "#0b0d18",
  shaderColorC: "#8b5cf6",
  fallbackGradient:
    "radial-gradient(68% 58% at 82% 20%, rgba(56, 189, 248, 0.28), transparent 68%), radial-gradient(50% 48% at 18% 84%, rgba(139, 92, 246, 0.24), transparent 70%), linear-gradient(135deg, #090c16 0%, #120e24 58%, #0a0a0d 100%)",
  banner: {
    src: "img/juegos/fortnite/fncs-champion.webp",
    alt: "Fortnite · Campeón FNCS con trofeo dorado",
    titulo: "FNCS · Copa de Campeones",
    etiqueta: "Arena Fortnite",
    objectPosition: "center 22%",
  },
  destacado: {
    src: "img/juegos/fortnite/manic-highground.webp",
    alt: "Fortnite · Manic dominando altura en partida competitiva",
    titulo: "High Ground · Build & Zero Build",
    etiqueta: "Battle Royale",
    objectPosition: "center 20%",
  },
  modos: [
    {
      src: "img/juegos/fortnite/manic-highground.webp",
      alt: "Torneos oficiales de Fortnite",
      titulo: "Torneos Fortnite",
      etiqueta: "Duos & Squads",
      objectPosition: "center 20%",
    },
    {
      src: "img/juegos/fortnite/unreal-rank.webp",
      alt: "Ligas competitivas y rango Unreal de Fortnite",
      titulo: "Rango Unreal · Ligas",
      etiqueta: "Divisiones S4",
      objectPosition: "center 18%",
    },
    {
      src: "img/juegos/fortnite/shadow-pro.webp",
      alt: "Copas comunitarias de Fortnite",
      titulo: "Copas Fortnite",
      etiqueta: "Zero Build & Build",
      objectPosition: "center 18%",
    },
  ],
  galeria: [
    {
      src: "img/juegos/fortnite/fncs-champion.webp",
      alt: "Fortnite · Campeón FNCS con trofeo dorado",
      titulo: "FNCS · Trofeo de Temporada",
      etiqueta: "FORTNITE",
      objectPosition: "center 22%",
    },
    {
      src: "img/juegos/fortnite/manic-highground.webp",
      alt: "Fortnite · Manic en construcciones competitivas",
      titulo: "Manic · Control de Altura",
      etiqueta: "FORTNITE",
      objectPosition: "center 20%",
    },
    {
      src: "img/juegos/fortnite/unreal-rank.webp",
      alt: "Fortnite · Rango Unreal competitivo",
      titulo: "Unreal · Clasificatorio",
      etiqueta: "FORTNITE",
      objectPosition: "center 18%",
    },
    {
      src: "img/juegos/fortnite/shadow-pro.webp",
      alt: "Fortnite · Competidor encapuchado en modo competitivo",
      titulo: "Shadow · Cash Cup",
      etiqueta: "FORTNITE",
      objectPosition: "center 18%",
    },
    {
      src: "img/juegos/fortnite/fncs-trophy.webp",
      alt: "Fortnite · Competidora con trofeo FNCS",
      titulo: "FNCS · Finales LATAM",
      etiqueta: "FORTNITE",
      objectPosition: "center 20%",
    },
    {
      src: "img/juegos/fortnite/aura-build.webp",
      alt: "Fortnite · Aura editando construcciones en partida",
      titulo: "Aura · Arena Build",
      etiqueta: "FORTNITE",
      objectPosition: "center 20%",
    },
    {
      src: "img/juegos/fortnite/action-car.webp",
      alt: "Fortnite · Acción competitiva en rotación",
      titulo: "Rotación · Escuadrón",
      etiqueta: "FORTNITE",
      objectPosition: "center 20%",
    },
  ],
};

const ARTE_DEFAULT: TemaVisualJuego = {
  slug: "vants",
  nombre: "Circuito VANTS",
  etiqueta: "VANTS",
  subtitulo: "Esports competitivos · Latinoamérica",
  accent: "#ff0d2e",
  accentSoft: "rgba(255, 13, 46, 0.16)",
  accentBorder: "rgba(255, 13, 46, 0.45)",
  shaderColorA: "#ff0d2e",
  shaderColorB: "#0a0a0b",
  shaderColorC: "#ff4655",
  fallbackGradient:
    "radial-gradient(66% 56% at 82% 20%, rgba(255, 13, 46, 0.28), transparent 68%), radial-gradient(48% 48% at 16% 84%, rgba(255, 13, 46, 0.12), transparent 72%), linear-gradient(135deg, #0a0a0d 0%, #150b10 58%, #0a0a0b 100%)",
  banner: {
    src: "img/juegos/valorant/neon.webp",
    alt: "Circuito competitivo VANTS Games",
    titulo: "Circuito VANTS · Temporada 4",
    etiqueta: "Esports LATAM",
    objectPosition: "center 28%",
  },
  destacado: {
    src: "img/juegos/cs2/banner.webp",
    alt: "Arena competitiva VANTS Games",
    titulo: "Arena Oficial VANTS",
    etiqueta: "Circuito S4",
    objectPosition: "center 34%",
  },
  modos: [
    ARTE_VALORANT.modos[0],
    ARTE_CS2.modos[1],
    ARTE_FORTNITE.modos[2],
  ],
  galeria: [
    ARTE_VALORANT.galeria[0],
    ARTE_CS2.galeria[0],
    ARTE_FORTNITE.galeria[0],
  ],
};

const TEMAS_DESTACADOS: Record<JuegoDestacadoSlug, TemaVisualJuego> = {
  valorant: ARTE_VALORANT,
  cs2: ARTE_CS2,
  fortnite: ARTE_FORTNITE,
};

/** Hash determinista ligero para elegir siempre la misma pieza de galería para un torneo dado. */
function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Resuelve el slug normalizado del juego a partir de `game.slug`, `game.nombre` o del título del torneo.
 */
export function resolverSlugJuego(
  slug?: string | null,
  textoFallback?: string | null,
): string {
  const limpiar = (v?: string | null) =>
    (v || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();

  const rawSlug = limpiar(slug);
  if (rawSlug) {
    if (rawSlug === "valorant" || rawSlug === "val") return "valorant";
    if (rawSlug === "cs2" || rawSlug === "csgo" || rawSlug.includes("counter-strike") || rawSlug.includes("counter strike") || rawSlug === "faceit") {
      return "cs2";
    }
    if (rawSlug === "fortnite" || rawSlug === "fn") return "fortnite";
    if (JUEGO_POR_SLUG[rawSlug]) return rawSlug;
  }

  const rawText = limpiar(textoFallback);
  if (rawText) {
    if (rawText.includes("valorant")) return "valorant";
    if (/\bcs2\b|\bcs:go\b|counter[\s-]?strike/.test(rawText)) return "cs2";
    if (rawText.includes("fortnite")) return "fortnite";
    for (const def of Object.values(JUEGO_POR_SLUG)) {
      if (rawText.includes(limpiar(def.nombre)) || rawText.includes(limpiar(def.label))) {
        return def.slug;
      }
    }
  }

  return rawSlug || "";
}

/** Devuelve el tema visual completo de un juego (CS2, VALORANT, Fortnite u otro del catálogo). */
export function obtenerTemaJuego(
  slug?: string | null,
  textoFallback?: string | null,
): TemaVisualJuego {
  const resuelto = resolverSlugJuego(slug, textoFallback);
  if (resuelto === "valorant" || resuelto === "cs2" || resuelto === "fortnite") {
    return TEMAS_DESTACADOS[resuelto];
  }

  const def = resuelto ? JUEGO_POR_SLUG[resuelto] : undefined;
  if (def && def.img) {
    const pieza: PiezaArteJuego = {
      src: def.img,
      alt: `${def.nombre} · Circuito VANTS`,
      titulo: def.nombre,
      etiqueta: def.label,
      objectPosition: "center 24%",
    };
    return {
      ...ARTE_DEFAULT,
      slug: def.slug,
      nombre: def.nombre,
      etiqueta: def.label,
      subtitulo: `${def.genero} · ${def.plataforma}`,
      banner: pieza,
      destacado: pieza,
      modos: [pieza, pieza, pieza],
      galeria: [pieza],
    };
  }

  return ARTE_DEFAULT;
}

export type VarianteArteJuego = "banner" | "featured" | "card" | "league" | "cup";

export interface ArteResuelto {
  src: string;
  alt: string;
  titulo: string;
  etiqueta: string;
  objectPosition: string;
  tema: TemaVisualJuego;
}

/**
 * Obtiene la imagen exacta correspondiente a un juego y variante de interfaz.
 * Si se pasa `seed` (por ejemplo el slug del torneo), rota de forma determinista
 * entre las piezas curadas de ESE mismo juego.
 */
export function obtenerArtePorJuego(
  slug?: string | null,
  variante: VarianteArteJuego = "card",
  seed?: string | null,
  textoFallback?: string | null,
): ArteResuelto {
  const tema = obtenerTemaJuego(slug, textoFallback);

  let pieza: PiezaArteJuego;
  if (variante === "banner") {
    pieza = tema.banner;
  } else if (variante === "featured") {
    pieza = tema.destacado;
  } else if (variante === "league") {
    pieza = tema.modos[1] || tema.banner;
  } else if (variante === "cup") {
    pieza = tema.modos[2] || tema.destacado;
  } else {
    const gal = tema.galeria;
    const idx = seed && gal.length > 1 ? hashSeed(seed) % gal.length : 0;
    pieza = gal[idx] || tema.banner;
  }

  return {
    src: pieza.src,
    alt: pieza.alt,
    titulo: pieza.titulo,
    etiqueta: pieza.etiqueta,
    objectPosition: pieza.objectPosition,
    tema,
  };
}

/** Atajo directo para cualquier objeto torneo/evento que traiga `slug`, `nombre` y `game`. */
export function obtenerArteTorneo(
  torneo?: {
    slug?: string | null;
    nombre?: string | null;
    game?: { slug?: string | null; nombre?: string | null } | null;
    game_slug?: string | null;
  } | null,
  variante: VarianteArteJuego = "card",
): ArteResuelto {
  if (!torneo) return obtenerArtePorJuego(null, variante);
  const slug = torneo.game?.slug || torneo.game_slug || null;
  const fallback = [torneo.game?.nombre, torneo.nombre].filter(Boolean).join(" ");
  return obtenerArtePorJuego(slug, variante, torneo.slug || torneo.nombre || null, fallback);
}
