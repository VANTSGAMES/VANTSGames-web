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

import { env } from "cloudflare:workers";

type Servicio = { fetch: (r: Request) => Promise<Response> };
/** En producción usa los Service Bindings (INT → vants-integraciones, WEB → vants); si no, internet. */
function via(url: string): Servicio | null {
  const e = env as unknown as { INT?: Servicio; WEB?: Servicio };
  if (url.startsWith(ORIGEN_INT)) return e.INT ?? null;
  if (url.startsWith(ORIGEN_WEB)) return e.WEB ?? null;
  return null;
}

/** Caché de Cloudflare (caches.default) para no recalcular en cada visita. */
const cache = (): Cache | null => (typeof caches !== "undefined" && "default" in caches ? (caches as unknown as { default: Cache }).default : null);

async function json<T>(url: string, ms = 6000, cacheSeg = 60): Promise<T | null> {
  const clave = new Request(url);
  try {
    const guardada = await cache()?.match(clave);
    if (guardada) return (await guardada.json()) as T;
  } catch { /* sin caché */ }
  try {
    const req = new Request(url, { headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; vants-astro/1.0; +https://vants.cc)" }, signal: AbortSignal.timeout(ms) });
    const s = via(url);
    const r = s ? await s.fetch(req) : await fetch(req);
    if (!r.ok) return null;
    const cuerpo = await r.text();
    try {
      await cache()?.put(clave, new Response(cuerpo, { headers: { "content-type": "application/json", "cache-control": `public, max-age=${cacheSeg}` } }));
    } catch { /* sin caché */ }
    return JSON.parse(cuerpo) as T;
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
  // /jugadores evalúa hasta 200 perfiles: puede tardar; se espera más y se guarda 3 minutos.
  const r = await json<{ jugadores?: Jugador[] }>(`${ORIGEN_INT}/jugadores`, 20000, 180);
  return (r?.jugadores || []).map((j) => ({ ...j, xp: Number(j.xp) || 0 })).sort((a, b) => b.xp - a.xp);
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
