/**
 * Rangos VANTS por XP de plataforma (torneos, misiones, comunidad y partidas).
 * Nueve rangos: Hierro, Bronce, Plata, Oro, Platino, Diamante, Maestro, Legend e Inmortal.
 * Cada rango tiene su emblema en EmblemaRango y en el motor V1 (lib/emblemaV1.ts).
 */
export type Rango = { code: string; nombre: string; desde: number; hasta: number | null; color: string; lema: string };

export const RANGOS: Rango[] = [
  { code: "RANGO HIERRO", nombre: "Hierro", desde: 0, hasta: 799, color: "#98A2B3", lema: "Tu primera partida en el circuito." },
  { code: "RANGO BRONCE", nombre: "Bronce", desde: 800, hasta: 1199, color: "#D08A52", lema: "Ya compites con regularidad." },
  { code: "RANGO PLATA", nombre: "Plata", desde: 1200, hasta: 1599, color: "#D0DAE5", lema: "Constancia en torneos y misiones." },
  { code: "RANGO ORO", nombre: "Oro", desde: 1600, hasta: 1999, color: "#F5C044", lema: "Referente de tu comunidad." },
  { code: "RANGO PLATINO", nombre: "Platino", desde: 2000, hasta: 2599, color: "#3FE0C5", lema: "Competidor de alto nivel." },
  { code: "RANGO DIAMANTE", nombre: "Diamante", desde: 2600, hasta: 3199, color: "#A855F7", lema: "Élite táctica del circuito VANTS." },
  { code: "RANGO MAESTRO", nombre: "Maestro", desde: 3200, hasta: 3999, color: "#22C55E", lema: "Dominio competitivo comprobado." },
  { code: "RANGO LEGEND", nombre: "Legend", desde: 4000, hasta: 4999, color: "#F43F5E", lema: "Pocos jugadores alcanzan esta cima." },
  { code: "RANGO INMORTAL", nombre: "Inmortal", desde: 5000, hasta: null, color: "#FFD166", lema: "La cumbre absoluta de VANTS." },
];

export type EstadoRango = { actual: Rango; siguiente: Rango | null; progreso: number; faltan: number };

/** Formatea el rango de XP (ej. "2.600 - 3.199 XP" o "5.000+ XP"). */
export function rangoTextoXp(r: Rango): string {
  const fmt = (n: number) => n.toLocaleString("es-VE");
  return r.hasta != null ? `${fmt(r.desde)} - ${fmt(r.hasta)} XP` : `${fmt(r.desde)}+ XP`;
}

/** Rango para una XP dada, con progreso (0–1) hacia el siguiente. */
export function rangoDeXp(xp: number): EstadoRango {
  const v = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  let i = 0;
  for (let k = 0; k < RANGOS.length; k++) if (v >= RANGOS[k].desde) i = k;
  const actual = RANGOS[i], siguiente = RANGOS[i + 1] || null;
  if (!siguiente) return { actual, siguiente: null, progreso: 1, faltan: 0 };
  const tramo = siguiente.desde - actual.desde;
  return { actual, siguiente, progreso: Math.min(1, (v - actual.desde) / tramo), faltan: siguiente.desde - v };
}
