/** Datos públicos de VANTS (mismas APIs que vants.cc). Solo lectura y sin credenciales. */

export const ORIGEN_WEB = "https://vants.cc";
export const ORIGEN_INT = "https://int.vants.cc";

export interface Torneo {
  slug: string; nombre: string; descripcion: string | null; game: { slug: string; nombre: string };
  estado: string; major: boolean; region: string | null; prize: { value: number; currency: string } | null;
  fee: number; max_teams: number | null; starts_at: string | null; formato: string | null; logo_url: string | null; is_demo: boolean;
}
export interface Clip { id: string; titulo: string | null; juego: string | null; autor: string | null; miniatura: string | null; video: string | null; creado: string | null }
export interface Jugador { pid: string; nick: string; avatar: string | null; xp: number; fundador: boolean; sello: string | null; nivel: number | null; elo: number | null }

async function json<T>(url: string, ms = 6000): Promise<T | null> {
  try {
    const r = await fetch(url, { headers: { accept: "application/json", "user-agent": "vants-astro" }, signal: AbortSignal.timeout(ms) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function torneos(estado: "upcoming" | "ongoing" | "archive", porPagina = 12): Promise<Torneo[]> {
  const r = await json<{ data?: { items?: Torneo[] } }>(`${ORIGEN_WEB}/api/tournaments?estado=${estado}&pag=1&porPagina=${porPagina}`);
  return (r?.data?.items || []).filter((t) => !t.is_demo);
}
export async function clips(): Promise<Clip[]> {
  const r = await json<{ clips?: Clip[] }>(`${ORIGEN_INT}/clips/comunidad`);
  return (r?.clips || []).filter((c) => c.video);
}
export async function jugadores(): Promise<Jugador[]> {
  const r = await json<{ jugadores?: Jugador[] }>(`${ORIGEN_INT}/jugadores`);
  return (r?.jugadores || []).sort((a, b) => b.xp - a.xp);
}

export const JUEGOS = [
  { slug: "valorant", nombre: "VALORANT" },
  { slug: "cs2", nombre: "Counter-Strike 2" },
  { slug: "fortnite", nombre: "Fortnite" },
  { slug: "fc27", nombre: "EA SPORTS FC 27" },
  { slug: "freefire", nombre: "Free Fire" },
  { slug: "lol", nombre: "League of Legends" },
  { slug: "wildrift", nombre: "Wild Rift" },
  { slug: "warzone", nombre: "Warzone" },
  { slug: "mlbb", nombre: "Mobile Legends" },
];

export const fecha = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("es", { day: "numeric", month: "short", timeZone: "America/Caracas" }) : "Por anunciar";
export const premio = (p: Torneo["prize"]) => (p && p.value ? `${p.value.toLocaleString("es")} ${p.currency}` : "Sin premio en metálico");
