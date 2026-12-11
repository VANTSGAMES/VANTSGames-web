/** Datos públicos de VANTS (mismas APIs que vants.cc). Solo lectura y sin credenciales. */

export const ORIGEN_WEB = "https://vants.cc";
export const ORIGEN_INT = "https://int.vants.cc";
/** VANTS PC en la Microsoft Store (forma recomendada de instalarlo). */
export const MS_STORE = "https://apps.microsoft.com/detail/9N88GJGSS77F";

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
  { slug: "valorant", nombre: "VALORANT", corto: "VALORANT", genero: "Shooter táctico 5v5" },
  { slug: "cs2", nombre: "Counter-Strike 2", corto: "CS2", genero: "Shooter táctico 5v5" },
  { slug: "fortnite", nombre: "Fortnite", corto: "Fortnite", genero: "Battle royale" },
  { slug: "fc27", nombre: "EA SPORTS FC 27", corto: "FC 27", genero: "Fútbol" },
  { slug: "freefire", nombre: "Free Fire", corto: "Free Fire", genero: "Battle royale móvil" },
  { slug: "lol", nombre: "League of Legends", corto: "LoL", genero: "MOBA 5v5" },
  { slug: "wildrift", nombre: "Wild Rift", corto: "Wild Rift", genero: "MOBA móvil" },
  { slug: "warzone", nombre: "Warzone", corto: "Warzone", genero: "Battle royale" },
  { slug: "mlbb", nombre: "Mobile Legends", corto: "MLBB", genero: "MOBA móvil" },
];
/** Rangos de VANTS por XP (los mismos que vants.cc/rankeds). */
export const RANGOS = [["Leyenda", 20000], ["Maestro", 10000], ["Diamante", 6000], ["Platino", 3000], ["Oro", 1500], ["Plata", 750], ["Bronce", 250], ["Recluta", 0]] as const;
export const rango = (xp: number) => RANGOS.find(([, d]) => xp >= d)![0];
export const juego = (slug: string) => JUEGOS.find((j) => j.slug === slug) || null;

export interface Release { version: string; url: string; archivo: string; bytes: number | null; fecha: string | null }
/** Últimas versiones publicadas (VANTS PC, Clipper, Android). */
export async function descargas(): Promise<{ pc: Release | null; clipper: Release | null; android: Release | null }> {
  const r = await json<{ pc?: Release | null; clipper?: Release | null; android?: Release | null }>(`${ORIGEN_INT}/descargas`, 8000, 600);
  return { pc: r?.pc ?? null, clipper: r?.clipper ?? null, android: r?.android ?? null };
}

export const fecha = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("es", { day: "numeric", month: "short", timeZone: "America/Caracas" }) : "Por anunciar";
export const premio = (p: Torneo["prize"]) => (p && p.value ? `${p.value.toLocaleString("es")} ${p.currency}` : "Sin premio en metálico");
