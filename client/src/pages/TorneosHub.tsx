import { useEffect, useRef, useState } from "react";
import { Ico } from "@/components/Ico";
import { Link } from "wouter";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Plus, Radio, Swords } from "lucide-react";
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
 * Cabecera full-bleed de /torneos (Figma 132:133 / nodo 134:486 «Todos os torneios - Jogo selecionado»)
 * adaptada a la identidad oficial VANTS GAMES (#0a0a0b + #ff0d2e) con datos reales del circuito.
 */

const SECCIONES = [
  { to: "/torneos", t: "Torneos" },
  { to: "/ligas", t: "Ligas" },
  { to: "/agenda", t: "Próximos partidos" },
  { to: "/resultados", t: "Resultados" },
  { to: "/mi-calendario", t: "Mis eventos" },
];
const ESTADO: Record<string, string> = {
  upcoming: "Inscripción abierta",
  ongoing: "En curso",
  live: "En curso",
  finished: "Finalizado",
  archive: "Finalizado",
};

function falta(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400),
    h = Math.floor((s % 86400) / 3600),
    m = Math.floor((s % 3600) / 60);
  const dos = (n: number) => String(n).padStart(2, "0");
  return d > 0 ? `${dos(d)}d ${dos(h)}h ${dos(m)}m` : `${dos(h)}h ${dos(m)}m`;
}
function useAhora(cada = 30_000) {
  const [t, setT] = useState(Date.now());
  useEffect(() => {
    const i = setInterval(() => setT(Date.now()), cada);
    return () => clearInterval(i);
  }, [cada]);
  return t;
}
const dia = (iso: string) =>
  new Date(iso).toLocaleDateString("es-VE", { day: "numeric", month: "short" }).replace(".", "");
const diaHora = (iso: string) =>
  new Date(iso).toLocaleString("es-VE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const premio = (t: Tournament) => (t.prize && t.prize.value > 0 ? dinero(t.prize.value, t.prize.currency) : null);
const juego = (t: { game?: { slug?: string; nombre?: string } | null }) =>
  (t.game?.slug && JUEGO_POR_SLUG[t.game.slug]?.nombre) || t.game?.nombre || "";

function etiquetaPartido(m: Match, ahora: number) {
  if (m.estado === "live") return { t: "En vivo", c: "vivo" };
  if (!m.empieza_at) return { t: "Por anunciar", c: "prox" };
  const ms = new Date(m.empieza_at).getTime() - ahora;
  if (ms < 0) return { t: "Pendiente", c: "prox" };
  const hoy = new Date(ahora),
    dt = new Date(m.empieza_at);
  const manana = new Date(hoy);
  manana.setDate(hoy.getDate() + 1);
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
  const abiertos = real(prox.data?.data?.items).sort(
    (a, b) =>
      (a.starts_at ? new Date(a.starts_at).getTime() : Infinity) -
      (b.starts_at ? new Date(b.starts_at).getTime() : Infinity),
  );
  const destacado = enCurso.find((t) => t.major) || enCurso[0] || abiertos.find((t) => t.major) || abiertos[0] || null;
  const partidos = [...(vivo.data?.data?.items || []), ...(proximos.data?.data?.items || [])]
    .filter((m) => !m.is_demo)
    .slice(0, 4);
  const misIns = (inscr.data?.inscripciones || []).slice(0, 3);
  const cargando = prox.isLoading || curso.isLoading;

  const juegoSeleccionado = juegoFiltro ? JUEGO_POR_SLUG[juegoFiltro] || null : null;
  const arteHero = juegoFiltro
    ? obtenerArteTorneo({ game_slug: juegoFiltro }, "banner")
    : destacado
      ? obtenerArteTorneo(destacado, "featured")
      : obtenerArteTorneo({ game_slug: "valorant" }, "banner");
  const inicio = destacado?.starts_at ? new Date(destacado.starts_at).getTime() : null;
  const crearHref = juegoFiltro ? `/torneos/crear?juego=${encodeURIComponent(juegoFiltro)}` : "/torneos/crear";
  const inscritoDest = destacado
    ? (inscr.data?.inscripciones || []).some((x) => x.slug === destacado.slug && x.status !== "rechazado")
    : false;

  useGSAP(
    () => {
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      if (reduced) return;
      gsap.from(".th-anim", {
        y: 14,
        opacity: 0,
        duration: 0.45,
        stagger: 0.06,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    },
    { scope: hubRef },
  );

  return (
    <section ref={hubRef} className="th-full" data-testid="torneos-hub">
      {/* 1. HERO FULL-BLEED (Figma 134:486 · 1440×594) */}
      <div
        className="th-hero-stage"
        data-testid="torneo-destacado"
        data-juego-arte={arteHero.tema.slug}
      >
        <JuegoShaderFondo juego={arteHero.tema.slug} opacity={0.45} />
        <ImagenPixelReveal
          key={arteHero.tema.slug === "valorant" ? "img/figma-valorant-hero.png" : arteHero.src}
          src={pub(arteHero.tema.slug === "valorant" ? "img/figma-valorant-hero.png" : arteHero.src)}
          alt={arteHero.alt}
          objectPosition={arteHero.tema.slug === "valorant" ? "center 20%" : arteHero.objectPosition}
          gridSize={20}
          duration={0.95}
          direction="left"
          className="th-hero-art !absolute"
        />
        <div className="th-hero-scrim" aria-hidden="true" />
        <div className="th-hero-beams" aria-hidden="true" />

        <div className="wrap th-hero-wrap">
          <nav className="th-secciones th-anim" aria-label="Secciones de torneos">
            {SECCIONES.map((s) => (
              <Link
                key={s.to}
                href={s.to}
                className={"th-sec" + (s.to === "/torneos" ? " on" : "")}
                aria-current={s.to === "/torneos" ? "page" : undefined}
              >
                {s.t}
              </Link>
            ))}
          </nav>

          <div className="th-hero-grid">
            <div className="th-hero-copy">
              <div className="th-hero-kicker th-anim">
                <span className="th-hero-kicker-tag">
                  {juegoSeleccionado ? juegoSeleccionado.label : arteHero.tema.etiqueta}
                </span>
                <span className="th-chip">
                  Circuito VANTS ·{" "}
                  {enCurso.length
                    ? `${enCurso.length} en curso`
                    : `${abiertos.length} ${abiertos.length === 1 ? "próximo" : "próximos"}`}
                </span>
              </div>

              <h1 className="th-hero-h1 th-anim">
                {juegoSeleccionado ? (
                  <>
                    <span>{juegoSeleccionado.nombre}</span>
                    <span className="th-hero-h1-accent">TORNEOS</span>
                  </>
                ) : (
                  <>
                    <span>TORNEOS</span>
                    <span className="th-hero-h1-accent">VANTS GAMES</span>
                  </>
                )}
              </h1>

              <p className="th-hero-lead th-anim">
                Arma tu equipo o únete a un torneo oficial para competir en brackets verificados y demostrar tu potencial en toda Latinoamérica.
              </p>

              <div className="th-hero-actions th-anim">
                <Link href={crearHref} className="th-cta" data-testid="cta-crear-torneo-hero">
                  <Plus size={16} aria-hidden />
                  Crear torneo
                </Link>
                {destacado && (
                  <Link
                    href={"/torneos/" + destacado.slug}
                    className="th-cta-secondary"
                    data-testid="cta-destacado"
                  >
                    <Swords size={15} aria-hidden />
                    {inscritoDest
                      ? "Ver mi inscripción"
                      : destacado.estado === "upcoming"
                        ? "Inscribir a mi equipo"
                        : "Ver torneo destacado"}
                  </Link>
                )}
              </div>
            </div>

            {/* Tarjeta flotante del torneo destacado / estado en vivo */}
            <aside className="th-hero-spotlight th-anim" aria-label="Torneo destacado">
              <div className="th-spot-head">
                <span className="th-spot-eyebrow">
                  <Radio size={12} aria-hidden />
                  {destacado ? "Torneo destacado" : "Circuito LATAM"}
                </span>
                {destacado && (
                  <span className={"th-estado " + destacado.estado}>
                    {ESTADO[destacado.estado] || destacado.estado}
                  </span>
                )}
              </div>

              {cargando ? (
                <div className="th-spot-title">Cargando torneos…</div>
              ) : destacado ? (
                <>
                  <h2 className="th-spot-title">{destacado.nombre}</h2>
                  <div className="th-spot-stats">
                    <div>
                      <small>Fecha</small>
                      <b>
                        {destacado.starts_at
                          ? dia(destacado.starts_at) + (destacado.ends_at ? " – " + dia(destacado.ends_at) : "")
                          : "Por anunciar"}
                      </b>
                    </div>
                    <div>
                      <small>Premio</small>
                      <b className="th-premio">{premio(destacado) || (destacado.fee ? "—" : "Gratis")}</b>
                    </div>
                    <div>
                      <small>{inicio && inicio > ahora ? "Empieza en" : "Cupo"}</small>
                      <b className="num">
                        {inicio && inicio > ahora
                          ? falta(inicio - ahora)
                          : destacado.max_teams
                            ? `${destacado.max_teams} eq.`
                            : juego(destacado) || "—"}
                      </b>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="th-spot-title">
                    {juegoSeleccionado
                      ? `Sin torneos abiertos de ${juegoSeleccionado.nombre}`
                      : "Temporada 4 abierta"}
                  </h2>
                  <p className="th-vacio">
                    Propón tu torneo o vuelve pronto: los torneos oficiales del circuito aparecen aquí en cuanto abren inscripción.
                  </p>
                </>
              )}
            </aside>
          </div>
        </div>
      </div>

      {/* 2. Franja compacta de Agenda de partidos y Mis inscripciones (solo si hay datos o sesión) */}
      {(partidos.length > 0 || (status === "autenticado" && misIns.length > 0)) && (
        <div className="wrap th-strip-wrap">
          {partidos.length > 0 && (
            <section className="th-caja">
              <div className="th-caja-cab">
                <h3>
                  <Ico n="cronometro" className="vi-h3" />
                  Agenda de partidos
                </h3>
                <Link href="/agenda">Ver agenda →</Link>
              </div>
              <ul className="th-partidos-row">
                {partidos.map((m, i) => {
                  const e = etiquetaPartido(m, ahora);
                  return (
                    <li key={i} className={"th-partido " + e.c} data-testid="partido">
                      <span className={"th-pill " + e.c}>{e.t}</span>
                      <div className="th-vs">
                        <b>{m.equipos.a}</b>
                        <span>{m.score ? `${m.score.a} : ${m.score.b}` : "vs"}</span>
                        <b>{m.equipos.b}</b>
                      </div>
                      <small>
                        {m.empieza_at ? diaHora(m.empieza_at) : "Hora por anunciar"}
                        {m.best_of ? ` · BO${m.best_of}` : ""}
                        {juego(m) ? ` · ${juego(m)}` : ""}
                      </small>
                      {m.tournament_slug && (
                        <Link
                          href={"/torneos/" + m.tournament_slug}
                          className="th-partido-link"
                          aria-label="Ver torneo"
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {status === "autenticado" && misIns.length > 0 && (
            <section className="th-caja">
              <div className="th-caja-cab">
                <h3>
                  <Ico n="usuarios-ok" className="vi-h3" />
                  Mis inscripciones
                </h3>
                <Link href="/mi-calendario">Mis eventos →</Link>
              </div>
              <ul className="th-mias">
                {misIns.map((x) => (
                  <li key={x.id}>
                    <Link href={"/torneos/" + x.slug}>
                      <b>{x.torneo}</b>
                    </Link>
                    <small>
                      {x.name}
                      {x.tag ? ` [${x.tag}]` : ""} · {x.starts_at ? diaHora(x.starts_at) : "Fecha por anunciar"}
                    </small>
                    <span className={"th-mia-estado " + x.status}>
                      {x.status === "confirmado"
                        ? "Confirmada"
                        : x.status === "pendiente"
                          ? "Pendiente"
                          : x.status === "rechazado"
                            ? "Rechazada"
                            : x.status}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </section>
  );
}
