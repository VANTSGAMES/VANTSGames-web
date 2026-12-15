import { useEffect, useState } from "react";
import { Ico } from "@/components/Ico";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { pub, type Paged, type Tournament, type Match } from "@/lib/api";
import { dinero } from "@/lib/format";
import { JUEGO_POR_SLUG } from "@/lib/juegos";
import { obtenerArteTorneo } from "@/lib/juegoArte";
import "./agenda-hub.css";

/**
 * Cabecera de /agenda con el diseño «Upcoming Matches»: partido destacado con
 * cuenta atrás, torneos en juego y la agenda de partidos. Solo datos reales.
 */

const SECCIONES = [
  { to: "/agenda", t: "Todos los partidos" },
  { to: "/torneos", t: "Torneos" },
  { to: "/mi-calendario", t: "Mi calendario" },
  { to: "/ligas", t: "Ligas" },
  { to: "/resultados", t: "Resultados" },
];
const dos = (n: number) => String(n).padStart(2, "0");
function cuenta(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return d > 0 ? `${dos(d)}d ${dos(h)}h ${dos(m)}m` : `${dos(h)}h ${dos(m)}m ${dos(x)}s`;
}
const hora = (d: Date) => d.toLocaleTimeString("es-VE", { hour: "2-digit", minute: "2-digit" });
const juegoDe = (g?: { slug?: string; nombre?: string } | null) => (g?.slug && JUEGO_POR_SLUG[g.slug]?.nombre) || g?.nombre || "";

function cuando(m: Match, ahora: number) {
  if (m.estado === "live") return { t: "En vivo", s: "", c: "vivo" };
  if (!m.empieza_at) return { t: "Por anunciar", s: "", c: "prox" };
  const dt = new Date(m.empieza_at), ms = dt.getTime() - ahora;
  if (ms <= 0) return { t: "Pendiente", s: hora(dt), c: "prox" };
  if (ms < 3_600_000) return { t: `En ${Math.max(1, Math.round(ms / 60_000))} min`, s: hora(dt), c: "pronto" };
  const hoy = new Date(ahora), man = new Date(ahora); man.setDate(hoy.getDate() + 1);
  if (dt.toDateString() === hoy.toDateString()) return { t: "Hoy", s: hora(dt), c: "hoy" };
  if (dt.toDateString() === man.toDateString()) return { t: "Mañana", s: hora(dt), c: "pronto" };
  return { t: dt.toLocaleDateString("es-VE", { weekday: "short", day: "numeric", month: "short" }).replace(".", ""), s: hora(dt), c: "prox" };
}

/** Archivo .ics para añadir el partido al calendario del dispositivo. */
function descargarIcs(m: Match, torneo: string) {
  if (!m.empieza_at) return;
  const ini = new Date(m.empieza_at), fin = new Date(ini.getTime() + (m.best_of || 1) * 60 * 60_000);
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (s: string) => s.replace(/([,;\\])/g, "\\$1");
  const url = m.tournament_slug ? `https://vants.cc/torneos/${m.tournament_slug}` : "https://vants.cc/agenda";
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//VANTS GAMES//Agenda//ES", "BEGIN:VEVENT",
    `UID:${f(ini)}-${esc(m.equipos.a)}-${esc(m.equipos.b)}@vants.cc`.replace(/\s+/g, ""), `DTSTAMP:${f(new Date())}`, `DTSTART:${f(ini)}`, `DTEND:${f(fin)}`,
    `SUMMARY:${esc(`${m.equipos.a} vs ${m.equipos.b}`)}`, `DESCRIPTION:${esc(`${torneo || "Circuito VANTS"}${m.best_of ? ` · BO${m.best_of}` : ""}`)}`, `URL:${url}`,
    "BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY", "DESCRIPTION:El partido empieza en 15 minutos", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = `${m.equipos.a}-vs-${m.equipos.b}.ics`.replace(/[^\w.-]+/g, "-");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function AgendaHub() {
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setAhora(Date.now()), 1000); return () => clearInterval(i); }, []);
  const vivo = useApi<{ data: Paged<Match> }>("/api/matches?estado=live&pag=1&porPagina=10", { refetchMs: 30_000 });
  const prox = useApi<{ data: Paged<Match> }>("/api/matches?estado=upcoming&pag=1&porPagina=20");
  const tCurso = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=ongoing&pag=1&porPagina=100");
  const tProx = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=upcoming&pag=1&porPagina=100");

  const torneos = [...(tCurso.data?.data?.items || []), ...(tProx.data?.data?.items || [])].filter((t) => !t.is_demo);
  const porSlug = new Map(torneos.map((t) => [t.slug, t] as const));
  const futuros = (prox.data?.data?.items || []).filter((m) => !m.is_demo)
    .sort((a, b) => (a.empieza_at ? new Date(a.empieza_at).getTime() : Infinity) - (b.empieza_at ? new Date(b.empieza_at).getTime() : Infinity));
  const partidos = [...(vivo.data?.data?.items || []).filter((m) => !m.is_demo), ...futuros];
  // Como en el diseño: el destacado es el próximo con hora (cuenta atrás); si no hay, el que esté en vivo.
  const dest = futuros.find((m) => m.empieza_at && new Date(m.empieza_at).getTime() > Date.now()) || partidos[0] || null;
  const tDest = dest?.tournament_slug ? porSlug.get(dest.tournament_slug) : undefined;
  const inicio = dest?.empieza_at ? new Date(dest.empieza_at).getTime() : null;
  const cargando = vivo.isLoading || prox.isLoading;
  const premio = (t?: Tournament) => (t?.prize && t.prize.value > 0 ? dinero(t.prize.value, t.prize.currency) : null);
  const nombreTorneo = (m: Match) => (m.tournament_slug && porSlug.get(m.tournament_slug)?.nombre) || juegoDe(m.game) || "Circuito VANTS";

  return (
    <section className="ag wrap" data-testid="agenda-hub">
      <nav className="ag-secciones" aria-label="Secciones de partidos">
        {SECCIONES.map((s) => <Link key={s.to} href={s.to} className={"ag-sec" + (s.to === "/agenda" ? " on" : "")} aria-current={s.to === "/agenda" ? "page" : undefined}>{s.t}</Link>)}
      </nav>
      <div className="ag-cab">
        <h1 className="ag-h1"><Ico n="t-agenda" className="vi-titulo" />Próximos partidos</h1>
        <span className="ag-chip">Agenda del circuito · {partidos.length} {partidos.length === 1 ? "partido" : "partidos"}</span>
      </div>

      <div className="ag-grid">
        <div className="ag-izq">
          <article className="ag-dest" data-testid="partido-destacado">
            <div className="ag-dest-izq">
              <small className="ag-sub">Partido destacado</small>
              {cargando ? <h2 className="ag-vs-vacio">Cargando…</h2> : dest ? (
                <>
                  <div className="ag-vs">
                    <b>{dest.equipos.a}</b>
                    <span className="ag-vs-x">{dest.estado === "live" && dest.score ? `${dest.score.a}:${dest.score.b}` : "VS"}{dest.best_of ? <i>BO{dest.best_of}</i> : null}</span>
                    <b>{dest.equipos.b}</b>
                  </div>
                  <div className="ag-datos">
                    <div><small>Torneo</small><b>{tDest?.nombre || nombreTorneo(dest)}</b></div>
                    <div><small>Formato</small><b>{tDest?.formato || (dest.best_of ? `Al mejor de ${dest.best_of}` : "—")}</b></div>
                    <div><small>Premio</small><b>{premio(tDest) || "—"}</b></div>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="ag-vs-vacio">Sin partidos programados</h2>
                  <p className="ag-vacio">Los partidos aparecen aquí en cuanto se genera el bracket de un torneo. Mientras tanto, revisa los torneos con inscripción abierta.</p>
                </>
              )}
            </div>
            <div className="ag-dest-der">
              <Ico n="copa-laurel" className="ag-copa" />
              <small className="ag-sub">Cuenta atrás</small>
              {dest?.estado === "live" ? (
                <><span className="ag-en-vivo"><i aria-hidden />En vivo</span><Link href="/en-vivo" className="ag-link">Ver directo →</Link></>
              ) : inicio ? (
                <>
                  <small>{inicio > ahora ? "Empieza en" : "Hora prevista"}</small>
                  <b className="ag-cuenta num" data-testid="cuenta-atras">{inicio > ahora ? cuenta(inicio - ahora) : "Pendiente"}</b>
                  <small>{new Date(inicio).toLocaleString("es-VE", { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small>
                </>
              ) : <b className="ag-cuenta">—</b>}
            </div>
          </article>

          <section className="ag-caja">
            <div className="ag-caja-cab"><h2 className="ag-h3">Torneos activos</h2><Link href="/torneos">Ver torneos →</Link></div>
            <div className="ag-torneos">
              {torneos.slice(0, 3).map((t) => {
                const arteT = obtenerArteTorneo(t, "card");
                return (
                  <Link key={t.slug} href={"/torneos/" + t.slug} className="ag-torneo" data-testid="torneo-agenda" data-juego-arte={arteT.tema.slug}>
                    <img
                      src={pub(arteT.src)}
                      alt={arteT.alt}
                      className="ag-torneo-thumb"
                      style={{ objectPosition: arteT.objectPosition, borderColor: arteT.tema.accentBorder }}
                      loading="lazy"
                    />
                    <div><b>{t.nombre}</b><span>{t.max_teams ? `${t.max_teams} equipos · ` : ""}{t.estado === "ongoing" ? <em className="vivo">En juego</em> : <em>Inscripción abierta</em>}</span></div>
                    {t.estado === "ongoing" && <i className="ag-punto" aria-hidden />}
                  </Link>
                );
              })}
              {!torneos.length && <p className="ag-vacio">{tCurso.isLoading || tProx.isLoading ? "Cargando…" : "No hay torneos abiertos ahora mismo."}</p>}
              <button type="button" className="ag-recordar" disabled={!dest?.empieza_at || dest.estado === "live"} onClick={() => dest && descargarIcs(dest, tDest?.nombre || nombreTorneo(dest))} data-testid="recordatorio">
                <b>Añadir al calendario</b>
                <span>{dest?.empieza_at && dest.estado !== "live" ? "Aviso 15 minutos antes del partido destacado" : "Disponible cuando haya un partido con hora"}</span>
              </button>
            </div>
          </section>
        </div>

        <aside className="ag-caja ag-agenda">
          <div className="ag-caja-cab"><h2 className="ag-h3">Agenda</h2><small>En vivo y próximos</small></div>
          {cargando ? <p className="ag-vacio">Cargando…</p> : partidos.length ? (
            <ul>
              {partidos.slice(0, 6).map((m, i) => {
                const c = cuando(m, ahora);
                return (
                  <li key={i} className={"ag-partido " + c.c} data-testid="partido-agenda">
                    <div className="ag-p-izq"><b className="ag-p-t">{c.t}</b>{c.s && <span>{c.s}</span>}<small>{nombreTorneo(m)}</small></div>
                    <div className="ag-p-der">
                      <b>{m.equipos.a} <span>{m.estado === "live" && m.score ? `${m.score.a}:${m.score.b}` : "vs"}</span> {m.equipos.b}</b>
                      <div className="ag-p-pie">{m.best_of ? <i>BO{m.best_of}</i> : <span />}{m.estado === "live" ? <Link href="/en-vivo">Ver directo</Link> : m.empieza_at ? <button type="button" onClick={() => descargarIcs(m, nombreTorneo(m))} aria-label={`Añadir ${m.equipos.a} contra ${m.equipos.b} al calendario`}>Recordar</button> : null}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : <p className="ag-vacio">No hay partidos en vivo ni programados. Se llenará en cuanto la organización publique los cruces de un torneo.</p>}
        </aside>
      </div>
    </section>
  );
}
