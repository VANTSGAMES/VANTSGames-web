/**
 * Rangos VANTS por XP de plataforma (torneos, misiones, comunidad).
 * Cada rango tiene su emblema en el motor de insignias V1 (lib/emblemaV1.ts, código "RANGO …").
 */
export type Rango = { code: string; nombre: string; desde: number; color: string; lema: string };

export const RANGOS: Rango[] = [
  { code: "RANGO RECLUTA", nombre: "Recluta", desde: 0, color: "#8d949e", lema: "Tu primera partida en el circuito." },
  { code: "RANGO BRONCE", nombre: "Bronce", desde: 250, color: "#D08A52", lema: "Ya compites con regularidad." },
  { code: "RANGO PLATA", nombre: "Plata", desde: 750, color: "#C9D3DE", lema: "Constancia en torneos y misiones." },
  { code: "RANGO ORO", nombre: "Oro", desde: 1500, color: "#F5C044", lema: "Referente de tu comunidad." },
  { code: "RANGO PLATINO", nombre: "Platino", desde: 3000, color: "#3FE0C5", lema: "Competidor de alto nivel." },
  { code: "RANGO DIAMANTE", nombre: "Diamante", desde: 6000, color: "#4CC9F0", lema: "Élite del circuito VANTS." },
  { code: "RANGO MAESTRO", nombre: "Maestro", desde: 10000, color: "#B44CFF", lema: "Pocos llegan hasta aquí." },
  { code: "RANGO LEYENDA", nombre: "Leyenda VANTS", desde: 20000, color: "#FF0D2E", lema: "Historia viva de VANTS." },
];

export type EstadoRango = { actual: Rango; siguiente: Rango | null; progreso: number; faltan: number };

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
