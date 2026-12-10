import { useApi } from "./useApi";
import { rangoDeXp, type EstadoRango } from "./rangos";

/** Rango VANTS del jugador con sesión (XP real de /api/account/progreso). */
export function useRangoVants(activo = true): { cargando: boolean; xp: number | null; estado: EstadoRango | null } {
  const q = useApi<{ xp?: number }>("/api/account/progreso", { auth: true, enabled: activo });
  const xp = typeof q.data?.xp === "number" ? q.data.xp : null;
  return { cargando: q.isLoading, xp, estado: xp == null ? null : rangoDeXp(xp) };
}

export type Cifra = { valor: number | null; cargando: boolean };

/** Cifras globales reales del circuito, a partir de las APIs públicas que ya usa la web. */
export function useCifrasGlobales(): { jugadores: Cifra; torneos: Cifra; equipos: Cifra; enDirecto: Cifra } {
  const jug = useApi<{ jugadores?: unknown[] }>("/int/jugadores");
  const tor = useApi<{ data?: { total?: number } }>("/api/tournaments");
  const eq = useApi<{ data?: unknown[] }>("/api/teams");
  const dir = useApi<{ directos?: { en_vivo?: boolean }[] }>("/int/directos", { refetchMs: 120_000 });
  const c = (cargando: boolean, valor: number | null | undefined): Cifra => ({ cargando, valor: valor ?? null });
  return {
    jugadores: c(jug.isLoading, jug.data?.jugadores?.length),
    torneos: c(tor.isLoading, tor.data?.data?.total),
    equipos: c(eq.isLoading, eq.data?.data?.length),
    enDirecto: c(dir.isLoading, dir.data?.directos ? dir.data.directos.filter((d) => d.en_vivo).length : null),
  };
}

/** 1234 → "1.2K"; 999 → "999". */
export function cifraCorta(n: number | null): string {
  if (n == null) return "—";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, "") + "K";
  return String(n);
}

/** Abre el asistente VANTS IA (componente flotante) y, si se da, le envía la pregunta. */
export const EVENTO_IA = "vants-ai:abrir";
export function abrirAsistente(pregunta?: string) {
  window.dispatchEvent(new CustomEvent(EVENTO_IA, { detail: { pregunta: pregunta?.trim() || "" } }));
}
