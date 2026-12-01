/**
 * Lógica pura de la portada (sin React) para poder probarla:
 * cuenta atrás, elección del próximo torneo/evento y la cinta de resultados.
 */
import type { Match, Tournament } from "./api";
import type { LiveChannelItem } from "./liveStreams";

export type Restante = { d: number; h: number; m: number; s: number; terminado: boolean };

/** Tiempo que falta hasta `objetivo` (ISO). Nunca negativo. */
export function restante(objetivo: string | null | undefined, ahora = Date.now()): Restante {
  const t = objetivo ? Date.parse(objetivo) : NaN;
  if (!Number.isFinite(t) || t <= ahora) return { d: 0, h: 0, m: 0, s: 0, terminado: true };
  let x = Math.floor((t - ahora) / 1000);
  const d = Math.floor(x / 86400); x -= d * 86400;
  const h = Math.floor(x / 3600); x -= h * 3600;
  const m = Math.floor(x / 60);
  return { d, h, m, s: x - m * 60, terminado: false };
}

export type Destacado = { tipo: "torneo" | "evento"; titulo: string; juego: string | null; empieza: string; href: string; premio: string | null; formato: string | null; plazas: number | null };
type EventoLite = { id: string; titulo: string; juego: string | null; url: string | null; empieza: string };

/** El próximo torneo real (no demo) que aún no ha empezado; si no hay, el próximo evento de la comunidad. */
export function proximoDestacado(torneos: Tournament[] | undefined, eventos: EventoLite[] | undefined, ahora = Date.now()): Destacado | null {
  const t = (torneos || [])
    .filter((x) => !x.is_demo && x.starts_at && Date.parse(x.starts_at) > ahora)
    .sort((a, b) => Date.parse(a.starts_at!) - Date.parse(b.starts_at!))[0];
  if (t) {
    return {
      tipo: "torneo", titulo: t.nombre, juego: t.game?.nombre ?? null, empieza: t.starts_at!, href: "/torneos/" + t.slug,
      premio: t.prize && t.prize.value > 0 ? `${t.prize.value.toLocaleString("es-VE")} ${t.prize.currency}` : null,
      formato: t.formato, plazas: t.max_teams,
    };
  }
  const e = (eventos || []).filter((x) => Date.parse(x.empieza) > ahora).sort((a, b) => Date.parse(a.empieza) - Date.parse(b.empieza))[0];
  return e ? { tipo: "evento", titulo: e.titulo, juego: e.juego, empieza: e.empieza, href: "/comunidad/eventos", premio: null, formato: null, plazas: null } : null;
}

export type ItemCinta = { k: string; texto: string; vivo: boolean; href: string };

/** Cinta superior: partidos en vivo primero, luego directos y próximos partidos. Máx. 12. */
export function itemsCinta(vivos: Match[] = [], proximos: Match[] = [], canales: LiveChannelItem[] = []): ItemCinta[] {
  const marcador = (m: Match) => (m.score ? `${m.score.a} : ${m.score.b}` : "vs");
  const items: ItemCinta[] = [
    ...vivos.filter((m) => !m.is_demo).map((m, i) => ({ k: "v" + i, texto: `${m.game?.nombre ?? ""} · ${m.equipos.a} ${marcador(m)} ${m.equipos.b}`.trim(), vivo: true, href: "/agenda" })),
    ...canales.filter((c) => c.enVivo).map((c) => ({ k: "c" + c.key, texto: `${c.nombre} en directo${c.juego ? " · " + c.juego : ""}`, vivo: true, href: "/en-vivo" })),
    ...proximos.filter((m) => !m.is_demo).map((m, i) => ({ k: "p" + i, texto: `${m.game?.nombre ?? ""} · ${m.equipos.a} vs ${m.equipos.b}${m.empieza_at ? " · " + horaCorta(m.empieza_at) : ""}`.trim(), vivo: false, href: "/agenda" })),
  ];
  return items.slice(0, 12);
}

export function horaCorta(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("es-VE", { weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** Compacta cifras grandes: 1234 → "1,2 mil". */
export function compacto(n: number): string {
  return n >= 1000 ? (n / 1000).toLocaleString("es-VE", { maximumFractionDigits: 1 }) + " mil" : String(n);
}
