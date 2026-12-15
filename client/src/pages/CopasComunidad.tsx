import { useMemo } from "react";
import { Ico } from "@/components/Ico";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/lib/useApi";
import { api, pub, type Paged, type Tournament, type Match } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dinero } from "@/lib/format";
import { JUEGO_POR_SLUG } from "@/lib/juegos";
import { obtenerArteTorneo } from "@/lib/juegoArte";
import { ImagenPixelReveal } from "@/components/ImagenPixelReveal";
import { JuegoShaderFondo } from "@/components/JuegoShaderFondo";
import { useMisEquipos, useMisInscripciones } from "./Vants";
import { tabla } from "./LigasHub";
import "./copas.css";

/**
 * /copas con el diseño «Community Cups»: los torneos que proponen los jugadores
 * (source «comunidad») y aprueba la organización, su clasificación y el estado
 * de tu equipo. Solo datos reales.
 */

type Copa = Tournament & { source?: string | null; participantes?: { name: string; tag: string | null }[] };

const SECCIONES = [
  { to: "/copas", t: "Copas activas" },
  { to: "/mi-calendario", t: "Mis torneos" },
  { to: "/clasificacion", t: "Clasificación" },
  { to: "/torneos/crear", t: "Crear copa" },
  { to: "/resultados", t: "Historial" },
];
const ESTADO: Record<string, string> = { upcoming: "Inscripción abierta", ongoing: "En curso", live: "En curso", finished: "Finalizada", archive: "Finalizada" };
const juegoDe = (t: Tournament) => (t.game?.slug && JUEGO_POR_SLUG[t.game.slug]?.nombre) || t.game?.nombre || "—";
const premio = (t: Copa) => (t.prize && t.prize.value > 0 ? dinero(t.prize.value, t.prize.currency) : (t.descripcion || "").match(/^Premio:\s*(.+)$/m)?.[1]?.trim() || null);
const fechaHora = (iso: string | null) => (iso ? new Date(iso).toLocaleString("es-VE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Por anunciar");
const ms = (t: Tournament) => (t.starts_at ? new Date(t.starts_at).getTime() : Infinity);

export default function CopasComunidad() {
  const { status } = useAuth();
  const prox = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=upcoming&pag=1&porPagina=100");
  const curso = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=ongoing&pag=1&porPagina=100");
  const arch = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=archive&pag=1&porPagina=100");
  const fin = useApi<{ data: Paged<Match> }>("/api/matches?estado=finished&pag=1&porPagina=100");
  const eqs = useMisEquipos();
  const ins = useMisInscripciones();

  const todos = [...(curso.data?.data?.items || []), ...(prox.data?.data?.items || []), ...(arch.data?.data?.items || [])].filter((t) => !t.is_demo).slice(0, 60);
  const slugs = todos.map((t) => t.slug).join(",");
  // El listado no trae el origen del torneo: la ficha sí (y los equipos inscritos).
  const det = useQuery({
    queryKey: ["copas-detalle", slugs],
    enabled: !!slugs,
    staleTime: 60_000,
    queryFn: async () => (await Promise.all(todos.map((t) => api<{ data: Copa }>("/api/tournaments/" + t.slug).then((r) => r.data).catch(() => null)))).filter((x): x is Copa => !!x),
  });
  const copas = (det.data || []).filter((t) => t.source === "comunidad");
  const activas = copas.filter((t) => t.estado === "upcoming" || t.estado === "ongoing").sort((a, b) => (a.estado === "ongoing" ? -1 : 0) - (b.estado === "ongoing" ? -1 : 0) || ms(a) - ms(b));
  const destacada = activas[0] || null;
  const resto = activas.slice(1, 4);
  const slugsCopa = new Set(copas.map((t) => t.slug));
  const partidos = (fin.data?.data?.items || []).filter((m) => !m.is_demo && m.tournament_slug && slugsCopa.has(m.tournament_slug));
  const top = useMemo(() => tabla(partidos, []).filter((f) => f.pl > 0).slice(0, 5), [partidos]);
  const cargando = prox.isLoading || curso.isLoading || arch.isLoading || (!!slugs && det.isLoading);

  const miEq = eqs.data?.equipos?.[0] || null;
  const inscripciones = ins.data?.inscripciones || [];
  const insDe = (t: Copa) => inscripciones.find((x) => x.slug === t.slug && x.status !== "rechazado");
  const insDest = destacada ? insDe(destacada) : null;
  const arteDest = obtenerArteTorneo(destacada, "cup");

  return (
    <section className="cp wrap" data-testid="copas">
      <nav className="cp-secciones" aria-label="Secciones de copas">
        {SECCIONES.map((s) => <Link key={s.to} href={s.to} className={"cp-sec" + (s.to === "/copas" ? " on" : "")} aria-current={s.to === "/copas" ? "page" : undefined}>{s.t}</Link>)}
      </nav>

      <div className="cp-cab">
        <h1 className="cp-h1"><Ico n="t-copas" className="vi-titulo" />Copas comunitarias</h1>
        <span className="cp-chip">{activas.length} {activas.length === 1 ? "copa activa" : "copas activas"} · Creadas por la comunidad</span>
      </div>

      <div className="cp-grid">
        <div className="cp-izq">
          <article
            className="cp-destacada"
            data-testid="copa-destacada"
            data-juego-arte={arteDest.tema.slug}
            style={{ borderColor: arteDest.tema.accentBorder }}
          >
            <JuegoShaderFondo juego={arteDest.tema.slug} opacity={0.58} />
            <ImagenPixelReveal
              key={arteDest.src}
              src={pub(arteDest.src)}
              alt={arteDest.alt}
              objectPosition={arteDest.objectPosition}
              gridSize={20}
              duration={1.05}
              direction="left"
              className="cp-arte !absolute"
            />
            <div className="cp-dest-scrim" aria-hidden="true" />
            <div className="cp-dest-in">
              <small className="cp-sub" style={{ color: arteDest.tema.accent }}>
                Copa destacada{destacada ? ` · ${arteDest.tema.etiqueta}` : ""}
              </small>
              {cargando ? <h2 className="cp-h2">Cargando…</h2> : destacada ? (
                <>
                  <h2 className="cp-h2">{destacada.nombre}</h2>
                  <div className="cp-datos">
                    <div><small>Estado</small><b>{ESTADO[destacada.estado] || destacada.estado}</b></div>
                    <div><small>Fecha</small><b>{fechaHora(destacada.starts_at)}</b></div>
                    <div><small>Premio</small><b className="cp-premio">{premio(destacada) || "Sin premio"}</b></div>
                  </div>
                  <div className="cp-datos cp-datos-2">
                    <div><small>Juego</small><b>{juegoDe(destacada)}</b></div>
                    <div><small>Formato</small><b>{destacada.formato || "Por anunciar"}</b></div>
                    <div><small>Entrada</small><b>{destacada.fee ? dinero(destacada.fee) : "Gratis"}</b></div>
                    <div><small>Plazas</small><b>{(destacada.participantes || []).length}{destacada.max_teams ? `/${destacada.max_teams}` : ""} equipos</b></div>
                    <Link href={"/torneos/" + destacada.slug} className="cp-cta" data-testid="cta-copa"><Ico n="espadas" className="vi-btn" />{insDest ? "Ver mi inscripción" : destacada.estado === "upcoming" ? "Inscribir equipo" : "Ver copa"}</Link>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="cp-h2">Aún no hay copas de la comunidad</h2>
                  <p className="cp-vacio">Las copas las organizan los propios jugadores: propón la tuya con tu plan VANTS y, cuando la organización la apruebe, aparecerá aquí con sus inscripciones.</p>
                  <div className="cp-datos-2"><Link href="/torneos/crear" className="cp-cta" data-testid="cta-crear-copa"><Ico n="espadas" className="vi-btn" />Crear mi copa</Link></div>
                </>
              )}
            </div>
          </article>

          <section className="cp-caja">
            <h2 className="cp-h3">Próximas copas</h2>
            {cargando ? <p className="cp-vacio">Cargando…</p> : resto.length ? (
              <div className="cp-copas">
                {resto.map((t, i) => {
                  const mia = insDe(t);
                  const arteCopa = obtenerArteTorneo(t, "card");
                  return (
                    <article key={t.slug} className={"cp-copa c" + (i % 3)} data-testid="copa" data-juego-arte={arteCopa.tema.slug}>
                      <img
                        src={pub(arteCopa.src)}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        className="cp-copa-bg"
                        style={{ objectPosition: arteCopa.objectPosition }}
                      />
                      <div className="cp-copa-scrim" aria-hidden="true" />
                      <div className="cp-copa-in"><b>{t.nombre}</b><span>Premio: <em>{premio(t) || "Sin premio"}</em></span></div>
                      <div className="cp-copa-fila cp-copa-in"><span>Juego: <em>{juegoDe(t)}</em></span><span>{fechaHora(t.starts_at)}</span></div>
                      <div className="cp-copa-pie cp-copa-in">
                        <Link href={"/torneos/" + t.slug} className="cp-btn">{mia ? "Inscrito" : t.estado === "upcoming" ? "Inscribir" : "Ver"}</Link>
                        <span><em>{(t.participantes || []).length}</em>{t.max_teams ? `/${t.max_teams}` : ""} equipos</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : <p className="cp-vacio">{destacada ? "No hay más copas programadas por ahora." : "Cuando haya copas aprobadas, verás aquí las siguientes."} <Link href="/torneos">Ver torneos oficiales del circuito →</Link></p>}
          </section>
        </div>

        <aside className="cp-der">
          <section className="cp-caja">
            <div className="cp-caja-cab"><h2 className="cp-h3">Clasificación de la comunidad</h2><small>Top equipos</small></div>
            {fin.isLoading || cargando ? <p className="cp-vacio">Cargando…</p> : top.length ? (
              <ol className="cp-top">
                {top.map((f, i) => (
                  <li key={f.nombre} className={"p" + (i + 1)} data-testid="top-copa">
                    <span className="cp-pos">#{i + 1}</span>
                    <span className="cp-escudo">{(f.tag || f.nombre).slice(0, 3).toUpperCase()}</span>
                    <b>{f.nombre}</b>
                    <span className="cp-pts"><strong>{f.pts}</strong> pts<small>{f.v}V · {f.d}D</small></span>
                  </li>
                ))}
              </ol>
            ) : <p className="cp-vacio">Todavía no hay resultados de copas. La tabla suma 3 puntos por victoria y 1 por empate en las copas de la comunidad.</p>}
          </section>

          <section className="cp-caja cp-estado" data-testid="estado-equipo">
            <h2 className="cp-h3">Estado de mi equipo</h2>
            {status !== "autenticado" ? <p className="cp-vacio">Inicia sesión para ver si tu equipo está inscrito.</p>
              : eqs.isLoading ? <p className="cp-vacio">Cargando…</p>
              : miEq ? (
                <p className="cp-linea"><b>{miEq.nombre}</b> · {destacada ? (insDest ? (insDest.status === "confirmado" ? "Inscrito y confirmado" : "Inscripción pendiente") : "No inscrito en la copa destacada") : "Sin copas abiertas"} ({miEq.miembros.length} {miEq.miembros.length === 1 ? "jugador" : "jugadores"})</p>
              ) : <p className="cp-linea">Aún no tienes equipo · <Link href="/mi-equipo">Crear o unirme →</Link></p>}
          </section>
        </aside>
      </div>
    </section>
  );
}
