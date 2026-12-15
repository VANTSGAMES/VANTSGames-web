import { useEffect, useRef, useState } from "react";
import { Ico } from "@/components/Ico";
import { Link } from "wouter";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useApi } from "@/lib/useApi";
import { pub, type Paged, type Tournament, type Match } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dinero } from "@/lib/format";
import { JUEGO_POR_SLUG } from "@/lib/juegos";
import { obtenerArteTorneo } from "@/lib/juegoArte";
import { ImagenPixelReveal } from "@/components/ImagenPixelReveal";
import { JuegoShaderFondo } from "@/components/JuegoShaderFondo";
import { useMisInscripciones } from "./Vants";
import "./torneos-hub.css";

gsap.registerPlugin(useGSAP);

/**
 * Cabecera de /torneos con el diseño «Matches & Tournaments»: torneo destacado,
 * próximos eventos y la agenda de partidos. Solo datos reales del circuito VANTS.
 */

const SECCIONES = [
  { to: "/torneos", t: "Torneos" },
  { to: "/ligas", t: "Ligas" },
  { to: "/agenda", t: "Próximos partidos" },
  { to: "/resultados", t: "Resultados" },
  { to: "/mi-calendario", t: "Mis eventos" },
];
const ESTADO: Record<string, string> = { upcoming: "Inscripción abierta", ongoing: "En curso", live: "En curso", finished: "Finalizado", archive: "Finalizado" };

function falta(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  const dos = (n: number) => String(n).padStart(2, "0");
  return d > 0 ? `${dos(d)}d ${dos(h)}h ${dos(m)}m` : `${dos(h)}h ${dos(m)}m`;
}
function useAhora(cada = 30_000) {
  const [t, setT] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setT(Date.now()), cada); return () => clearInterval(i); }, [cada]);
  return t;
}
const dia = (iso: string) => new Date(iso).toLocaleDateString("es-VE", { day: "numeric", month: "short" }).replace(".", "");
const diaHora = (iso: string) => new Date(iso).toLocaleString("es-VE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const premio = (t: Tournament) => (t.prize && t.prize.value > 0 ? dinero(t.prize.value, t.prize.currency) : null);
const juego = (t: { game?: { slug?: string; nombre?: string } | null }) => (t.game?.slug && JUEGO_POR_SLUG[t.game.slug]?.nombre) || t.game?.nombre || "";

function etiquetaPartido(m: Match, ahora: number) {
  if (m.estado === "live") return { t: "En vivo", c: "vivo" };
  if (!m.empieza_at) return { t: "Por anunciar", c: "prox" };
  const ms = new Date(m.empieza_at).getTime() - ahora;
  if (ms < 0) return { t: "Pendiente", c: "prox" };
  const hoy = new Date(ahora), dt = new Date(m.empieza_at);
  const manana = new Date(hoy); manana.setDate(hoy.getDate() + 1);
  if (dt.toDateString() === hoy.toDateString()) return { t: "Hoy · " + falta(ms), c: "hoy" };
  if (dt.toDateString() === manana.toDateString()) return { t: "Mañana", c: "prox" };
  return { t: "En " + falta(ms).split(" ")[0], c: "prox" };
}

export function TorneosHub({ juegoFiltro }: { juegoFiltro?: string } = {}) {
  const { status } = useAuth();
  const ahora = useAhora();
  const hubRef = useRef<HTMLElement>(null);
  const prox = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=upcoming&pag=1&porPagina=100");
  const curso = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=ongoing&pag=1&porPagina=100");
  const vivo = useApi<{ data: Paged<Match> }>("/api/matches?estado=live&pag=1&porPagina=6", { refetchMs: 30_000 });
  const proximos = useApi<{ data: Paged<Match> }>("/api/matches?estado=upcoming&pag=1&porPagina=6");
  const inscr = useMisInscripciones();

  const real = (l?: Tournament[]) =>
    (l || []).filter((t) => !t.is_demo && (!juegoFiltro || t.game?.slug === juegoFiltro));
  const enCurso = real(curso.data?.data?.items);
  const abiertos = real(prox.data?.data?.items).sort((a, b) => (a.starts_at ? new Date(a.starts_at).getTime() : Infinity) - (b.starts_at ? new Date(b.starts_at).getTime() : Infinity));
  const destacado = enCurso.find((t) => t.major) || enCurso[0] || abiertos.find((t) => t.major) || abiertos[0] || null;
  const otros = [...enCurso, ...abiertos].filter((t) => t !== destacado).slice(0, 2);
  const partidos = [...(vivo.data?.data?.items || []), ...(proximos.data?.data?.items || [])].filter((m) => !m.is_demo).slice(0, 4);
  const misIns = (inscr.data?.inscripciones || []).slice(0, 3);
  const cargando = prox.isLoading || curso.isLoading;

  const arteDestacado = destacado
    ? obtenerArteTorneo(destacado, "featured")
    : obtenerArteTorneo(juegoFiltro ? { game_slug: juegoFiltro } : null, "banner");
  const inicio = destacado?.starts_at ? new Date(destacado.starts_at).getTime() : null;

  useGSAP(
    () => {
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      if (reduced) return;
      gsap.from(".th-anim", {
        y: 16,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    },
    { scope: hubRef },
  );

  return (
    <section ref={hubRef} className="th wrap" data-testid="torneos-hub">
      <nav className="th-secciones" aria-label="Secciones de torneos">
        {SECCIONES.map((s) => <Link key={s.to} href={s.to} className={"th-sec" + (s.to === "/torneos" ? " on" : "")} aria-current={s.to === "/torneos" ? "page" : undefined}>{s.t}</Link>)}
      </nav>

      <div className="th-grid">
        <div className="th-izq">
          <div className="th-cab th-anim">
            <h1 className="th-h1"><Ico n="t-torneos" className="vi-titulo" />Torneos y partidos</h1>
            <span className="th-chip">Circuito VANTS · {enCurso.length ? `${enCurso.length} en curso` : `${abiertos.length} ${abiertos.length === 1 ? "próximo" : "próximos"}`}</span>
          </div>

          <article
            className="th-destacado th-anim"
            data-testid="torneo-destacado"
            data-juego-arte={arteDestacado.tema.slug}
            style={{ borderColor: arteDestacado.tema.accentBorder }}
          >
            <JuegoShaderFondo juego={arteDestacado.tema.slug} opacity={0.62} />
            <ImagenPixelReveal
              key={arteDestacado.src}
              src={pub(arteDestacado.src)}
              alt={arteDestacado.alt}
              objectPosition={arteDestacado.objectPosition}
              gridSize={20}
              duration={1.05}
              direction="left"
              className="th-arte !absolute"
            />
            <div className="th-destacado-scrim" aria-hidden="true" />
            <div className="th-destacado-in">
              <small className="th-sub" style={{ color: arteDestacado.tema.accent }}>
                Torneo destacado · {arteDestacado.tema.etiqueta}
              </small>
              {cargando ? <h2 className="th-h2">Cargando…</h2> : destacado ? (
                <>
                  <h2 className="th-h2">{destacado.nombre}</h2>
                  <div className="th-datos">
                    <div><small>Fecha</small><b>{destacado.starts_at ? dia(destacado.starts_at) + (destacado.ends_at ? " – " + dia(destacado.ends_at) : "") : "Por anunciar"}</b></div>
                    <div><small>Premio</small><b className="th-premio">{premio(destacado) || (destacado.fee ? "—" : "Gratis")}</b></div>
                    <div><small>Estado</small><span className={"th-estado " + destacado.estado}>{ESTADO[destacado.estado] || destacado.estado}</span></div>
                  </div>
                  <div className="th-pie">
                    <Link href={"/torneos/" + destacado.slug} className="th-cta" data-testid="cta-destacado"><Ico n="espadas" className="vi-btn" />{(inscr.data?.inscripciones || []).some((x) => x.slug === destacado.slug && x.status !== "rechazado") ? "Ver mi inscripción" : destacado.estado === "upcoming" ? "Inscribir a mi equipo" : "Ver torneo"}</Link>
                    <div>
                      <small>{inicio && inicio > ahora ? "Empieza en" : "Juego · Cupo"}</small>
                      <b className="th-cuenta num">{inicio && inicio > ahora ? falta(inicio - ahora) : `${juego(destacado) || "—"} · ${destacado.max_teams ? destacado.max_teams + " equipos" : "—"}`}</b>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="th-h2">No hay torneos abiertos ahora mismo</h2>
                  <p className="th-vacio">Crea el tuyo o vuelve pronto: los torneos del circuito aparecen aquí en cuanto abren inscripción.</p>
                  <div className="th-pie"><Link href="/torneos/crear" className="th-cta"><Ico n="espadas" className="vi-btn" />Crear mi torneo</Link></div>
                </>
              )}
            </div>
          </article>

          <section className="th-caja th-anim">
            <div className="th-caja-cab"><h3><Ico n="cuadro" className="vi-h3" />Próximos eventos</h3><Link href="/torneos/crear">Crear mi torneo →</Link></div>
            {otros.length ? (
              <div className="th-eventos">
                {otros.map((t, i) => {
                  const ini = t.starts_at ? new Date(t.starts_at).getTime() : null;
                  const arteEv = obtenerArteTorneo(t, "card");
                  return (
                    <Link
                      key={t.slug}
                      href={"/torneos/" + t.slug}
                      className={"th-evento " + (i === 0 ? "cian" : "rojo")}
                      data-testid="evento"
                      data-juego-arte={arteEv.tema.slug}
                    >
                      <img
                        src={pub(arteEv.src)}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        className="th-evento-bg"
                        style={{ objectPosition: arteEv.objectPosition }}
                      />
                      <div className="th-evento-scrim" aria-hidden="true" />
                      <div className="th-evento-cab">
                        <div>
                          <span className="th-evento-tag" style={{ color: arteEv.tema.accent }}>{arteEv.tema.etiqueta}</span>
                          <b>{t.nombre}</b>
                        </div>
                        {t.estado === "upcoming" && <span className="th-abierta"><i aria-hidden />Inscripción abierta</span>}
                      </div>
                      <div className="th-evento-pie">
                        <div className="th-fecha"><small>{t.starts_at ? new Date(t.starts_at).toLocaleDateString("es-VE", { month: "short" }).replace(".", "") : "Fecha"}</small><b>{t.starts_at ? new Date(t.starts_at).getDate() : "—"}</b></div>
                        <div><small>{premio(t) ? "Premio" : "Cupo"}</small><b>{premio(t) || (t.max_teams ? `${t.max_teams} equipos` : "—")}</b></div>
                        <div className="th-dcha"><small>{ini && ini > ahora ? "Empieza en" : "Juego"}</small><b className="num">{ini && ini > ahora ? falta(ini - ahora).split(" ").slice(0, 2).join(" ") : juego(t) || "—"}</b></div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : <p className="th-vacio">{cargando ? "Cargando…" : "No hay más torneos programados por ahora."}</p>}
          </section>
        </div>

        <aside className="th-der">
          <h2 className="th-h1 th-h1-der">Agenda de partidos</h2>
          <section className="th-caja">
            <div className="th-caja-cab"><h3><Ico n="cronometro" className="vi-h3" />Próximos partidos</h3><Link href="/agenda">Ver agenda →</Link></div>
            {vivo.isLoading || proximos.isLoading ? <p className="th-vacio">Cargando…</p> : partidos.length ? (
              <ul className="th-partidos">
                {partidos.map((m, i) => {
                  const e = etiquetaPartido(m, ahora);
                  return (
                    <li key={i} className={"th-partido " + e.c} data-testid="partido">
                      <span className={"th-pill " + e.c}>{e.t}</span>
                      <div className="th-vs"><b>{m.equipos.a}</b><span>{m.score ? `${m.score.a} : ${m.score.b}` : "vs"}</span><b>{m.equipos.b}</b></div>
                      <small>{m.empieza_at ? diaHora(m.empieza_at) : "Hora por anunciar"}{m.best_of ? ` · BO${m.best_of}` : ""}{juego(m) ? ` · ${juego(m)}` : ""}</small>
                      {m.tournament_slug && <Link href={"/torneos/" + m.tournament_slug} className="th-partido-link" aria-label="Ver torneo" />}
                    </li>
                  );
                })}
              </ul>
            ) : <p className="th-vacio">Todavía no hay partidos programados. Aparecen aquí en cuanto se genera el bracket de un torneo.</p>}
          </section>

          {status === "autenticado" && (
            <section className="th-caja">
              <div className="th-caja-cab"><h3><Ico n="usuarios-ok" className="vi-h3" />Mis inscripciones</h3><Link href="/mi-calendario">Mis eventos →</Link></div>
              {misIns.length ? (
                <ul className="th-mias">
                  {misIns.map((x) => (
                    <li key={x.id}>
                      <Link href={"/torneos/" + x.slug}><b>{x.torneo}</b></Link>
                      <small>{x.name}{x.tag ? ` [${x.tag}]` : ""} · {x.starts_at ? diaHora(x.starts_at) : "Fecha por anunciar"}</small>
                      <span className={"th-mia-estado " + x.status}>{x.status === "confirmado" ? "Confirmada" : x.status === "pendiente" ? "Pendiente" : x.status === "rechazado" ? "Rechazada" : x.status}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="th-vacio">{inscr.isLoading ? "Cargando…" : "Tu equipo aún no está inscrito en ningún torneo."}</p>}
            </section>
          )}
        </aside>
      </div>
    </section>
  );
}
