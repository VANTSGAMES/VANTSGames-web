import { useEffect, useState } from "react";
import { Ico } from "@/components/Ico";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/lib/useApi";
import { api, pub, type Paged, type Tournament, type Match } from "@/lib/api";
import { dinero } from "@/lib/format";
import { JUEGO_POR_SLUG } from "@/lib/juegos";
import { obtenerArteTorneo } from "@/lib/juegoArte";
import { ImagenPixelReveal } from "@/components/ImagenPixelReveal";
import { JuegoShaderFondo } from "@/components/JuegoShaderFondo";
import { useMisInscripciones } from "./Vants";
import "./mis-eventos.css";

/**
 * /mi-calendario con el diseño «My Events»: el próximo evento en el que estás
 * inscrito, la semana con tus eventos y partidos, y todas tus inscripciones.
 * Solo datos reales (inscripciones, torneos y partidos).
 */

type Ins = { id: string; slug: string; name: string; tag: string; status: string; created_at: string; torneo: string | null; starts_at: string | null; estado: string | null; game_slug: string | null };

const SECCIONES = [
  { to: "/mi-calendario", t: "Inscritos" },
  { to: "/torneos", t: "Descubrir" },
  { to: "/agenda", t: "Calendario" },
  { to: "/resultados", t: "Historial" },
  { to: "/copas", t: "Copas" },
];
const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const norm = (s?: string | null) => (s || "").trim().toLowerCase();
const ms = (iso: string | null) => (iso ? new Date(iso).getTime() : NaN);
const fechaLarga = (iso: string | null) => (iso ? new Date(iso).toLocaleString("es-VE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).replace(".", "") : "Por anunciar");
const juegoDe = (slug: string | null) => (slug && JUEGO_POR_SLUG[slug]?.nombre) || (slug ? slug.toUpperCase() : "");
const dos = (n: number) => String(n).padStart(2, "0");
function cuenta(d: number) {
  const s = Math.max(0, Math.floor(d / 1000));
  const dd = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return dd > 0 ? `${dd}d ${dos(h)}h ${dos(m)}m` : `${dos(h)}h ${dos(m)}m ${dos(s % 60)}s`;
}

/** Estado del evento para la lista (como en el diseño: inscrito, en curso, finalizado…). */
function etiqueta(i: Ins, ahora: number) {
  if (i.status === "rechazado") return { t: "Rechazada", c: "rech" };
  if (i.estado === "ongoing" || i.estado === "live") return { t: "En curso", c: "vivo" };
  if (i.estado === "finished" || i.estado === "archive" || i.estado === "completed") return { t: "Finalizado", c: "fin" };
  if (i.starts_at && ms(i.starts_at) - ahora < 86400_000 && ms(i.starts_at) > ahora) return { t: "Empieza hoy", c: "vivo" };
  return { t: i.status === "confirmado" ? "Inscrito" : "Pendiente", c: i.status === "confirmado" ? "ok" : "pend" };
}

export function MisEventos() {
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 1000); return () => clearInterval(t); }, []);
  const q = useMisInscripciones();
  const prox = useApi<{ data: Paged<Match> }>("/api/matches?estado=upcoming&pag=1&porPagina=50");
  const vivo = useApi<{ data: Paged<Match> }>("/api/matches?estado=live&pag=1&porPagina=20", { refetchMs: 30_000 });

  const ins = q.data?.inscripciones || [];
  const activas = ins.filter((i) => i.status !== "rechazado" && !["finished", "archive", "completed"].includes(i.estado || ""));
  // Próximo evento: el que está en curso, o el que empieza antes (los que no tienen fecha, al final).
  const orden = activas.slice().sort((a, b) => ((a.estado === "ongoing" ? -1 : 0) - (b.estado === "ongoing" ? -1 : 0)) || ((isNaN(ms(a.starts_at)) ? Infinity : ms(a.starts_at)) - (isNaN(ms(b.starts_at)) ? Infinity : ms(b.starts_at))));
  const dest = orden[0] || null;
  const det = useQuery({
    queryKey: ["evento-destacado", dest?.slug],
    enabled: !!dest?.slug,
    staleTime: 60_000,
    queryFn: () => api<{ data: Tournament & { participantes?: unknown[] } }>("/api/tournaments/" + dest!.slug).then((r) => r.data),
  });
  const t = det.data;

  // Partidos de mis equipos inscritos (por nombre o tag del equipo en ese torneo).
  const partidos = [...(vivo.data?.data?.items || []), ...(prox.data?.data?.items || [])].filter((m) => !m.is_demo && activas.some((i) =>
    m.tournament_slug === i.slug && [norm(i.name), norm(i.tag)].some((n) => n && (norm(m.equipos.a) === n || norm(m.equipos.b) === n))));
  const primero = partidos.find((m) => m.estado === "live") || partidos.filter((m) => m.empieza_at).sort((a, b) => ms(a.empieza_at) - ms(b.empieza_at))[0] || null;

  // Semana: hoy y los 6 días siguientes.
  const hoy = new Date(ahora); hoy.setHours(0, 0, 0, 0);
  const dias = Array.from({ length: 7 }, (_, k) => { const d = new Date(hoy); d.setDate(hoy.getDate() + k); return d; });
  const mismoDia = (iso: string | null, d: Date) => !!iso && new Date(iso).toDateString() === d.toDateString();
  const marcas = (d: Date) => [
    ...activas.filter((i) => mismoDia(i.starts_at, d)).map(() => "e"),
    ...partidos.filter((m) => mismoDia(m.empieza_at, d)).map(() => "p"),
  ].slice(0, 3);
  const semana = activas.filter((i) => i.starts_at && ms(i.starts_at) >= hoy.getTime() && ms(i.starts_at) < hoy.getTime() + 7 * 86400_000);
  const chips = (semana.length ? semana : orden).slice(0, 2);
  const mes = dias[0].toLocaleDateString("es-VE", { month: "long" });

  const inicio = dest ? ms(dest.starts_at) : NaN;
  const premio = t?.prize && t.prize.value > 0 ? dinero(t.prize.value, t.prize.currency) : null;
  const arteEv = obtenerArteTorneo(
    dest ? { slug: dest.slug, nombre: dest.torneo || t?.nombre, game_slug: dest.game_slug || t?.game?.slug } : null,
    "featured",
  );

  return (
    <section className="ev wrap" data-testid="mis-eventos">
      <div className="ev-cab">
        <h1 className="ev-h1"><Ico n="t-eventos" className="vi-titulo" />Mis eventos</h1>
        <span className="ev-chip">Inscritos y próximos · {activas.length} {activas.length === 1 ? "evento" : "eventos"}</span>
      </div>
      <nav className="ev-secciones" aria-label="Secciones de eventos">
        {SECCIONES.map((s) => <Link key={s.to} href={s.to} className={"ev-sec" + (s.to === "/mi-calendario" ? " on" : "")} aria-current={s.to === "/mi-calendario" ? "page" : undefined}>{s.t}</Link>)}
      </nav>

      <div className="ev-grid">
        <div className="ev-izq">
          <article
            className="ev-caja ev-dest"
            data-testid="evento-destacado"
            data-juego-arte={arteEv.tema.slug}
            style={{ borderColor: arteEv.tema.accentBorder }}
          >
            <JuegoShaderFondo juego={arteEv.tema.slug} opacity={0.55} />
            <ImagenPixelReveal
              key={arteEv.src}
              src={pub(arteEv.src)}
              alt={arteEv.alt}
              objectPosition={arteEv.objectPosition}
              gridSize={18}
              duration={0.95}
              direction="left"
              className="ev-arte !absolute"
            />
            <div className="ev-dest-scrim" aria-hidden="true" />
            <div className="ev-dest-in">
              <h2 className="ev-h2">Próximo evento</h2>
              {q.isLoading ? <p className="ev-vacio">Cargando…</p> : dest ? (
                <>
                  <small className="ev-sub">{juegoDe(dest.game_slug)}{t?.formato ? ` · ${t.formato}` : ""}</small>
                  <Link href={"/torneos/" + dest.slug} className="ev-titulo">{dest.torneo || t?.nombre || dest.slug}</Link>
                  <div className="ev-datos">
                    <div><small>Fecha</small><b>{fechaLarga(dest.starts_at)}</b></div>
                    <div><small>Tu equipo</small><b>{dest.name}{dest.tag ? ` [${dest.tag}]` : ""}</b></div>
                    <div><small>Premio</small><b>{premio || "Sin premio"}</b></div>
                    <div className="ev-estado"><small>Estado</small>
                      <b className={dest.status === "confirmado" ? "ok" : "pend"} data-testid="estado-destacado">{dest.status === "confirmado" ? "Confirmado" : "Pendiente"}</b>
                      <span>{dest.estado === "ongoing" ? "El torneo está en curso" : !isNaN(inicio) && inicio > ahora ? `Empieza en ${cuenta(inicio - ahora)}` : dest.status === "confirmado" ? "Esperando la fecha de inicio" : "La organización revisa tu inscripción"}</span>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <p className="ev-titulo">Aún no estás inscrito en ningún evento</p>
                  <p className="ev-vacio">Inscribe a tu equipo en un torneo del circuito o en una copa de la comunidad y lo verás aquí, con su fecha y el estado de la inscripción.</p>
                  <div className="ev-acc"><Link href="/torneos" className="ev-cta ev-cta-sm"><Ico n="espadas" className="vi-btn" />Descubrir torneos</Link><Link href="/copas" className="ev-link">Ver copas comunitarias →</Link></div>
                </>
              )}
            </div>
          </article>

          <section className="ev-caja">
            <h2 className="ev-h2">Calendario de la semana</h2>
            <div className="ev-semana" role="list">
              <div className="ev-mes" role="listitem">{mes}</div>
              {dias.map((d, k) => {
                const mk = marcas(d);
                return (
                  <div key={k} role="listitem" className={"ev-dia" + (k === 0 ? " hoy" : "") + (mk.length ? " con" : "")} aria-label={`${DIAS[d.getDay()]} ${d.getDate()}${mk.length ? `: ${mk.length} ${mk.length === 1 ? "evento" : "eventos"}` : ""}`} data-testid="dia-semana">
                    <small>{DIAS[d.getDay()]}</small><b>{d.getDate()}</b>
                    <span className="ev-puntos" aria-hidden>{mk.map((x, j) => <i key={j} className={x} />)}</span>
                  </div>
                );
              })}
            </div>
            <div className="ev-pie">
              {chips.map((i, k) => (
                <Link key={i.id} href={"/torneos/" + i.slug} className={"ev-chip-ev c" + k}>
                  <b>{i.torneo || i.slug}</b><span>{juegoDe(i.game_slug)} · {i.status === "confirmado" ? "Equipo inscrito" : "Inscripción pendiente"}</span>
                </Link>
              ))}
              {!chips.length && <p className="ev-vacio">Sin eventos esta semana.</p>}
              {primero ? (
                <Link href={primero.tournament_slug ? "/torneos/" + primero.tournament_slug : "/agenda"} className="ev-cta" data-testid="cta-partido">
                  <b><Ico n="espadas" className="vi-btn" />{primero.estado === "live" ? "Partido en vivo" : "Mi próximo partido"}</b>
                  <span>{primero.equipos.a} vs {primero.equipos.b}{primero.estado !== "live" && primero.empieza_at ? ` · en ${cuenta(ms(primero.empieza_at) - ahora)}` : ""}</span>
                </Link>
              ) : (
                <Link href="/agenda" className="ev-cta ev-cta-off" data-testid="cta-partido"><b>Sin partidos asignados</b><span>Aparecen al generarse el bracket</span></Link>
              )}
            </div>
          </section>
        </div>

        <aside className="ev-caja ev-lista">
          <div className="ev-caja-cab"><h2 className="ev-h2">Mis inscripciones</h2><small>{ins.length} en total</small></div>
          {q.isLoading ? <p className="ev-vacio">Cargando…</p> : ins.length ? (
            <ul>
              {ins.slice(0, 8).map((i) => {
                const e = etiqueta(i, ahora);
                return (
                  <li key={i.id} className={"ev-item " + e.c} data-testid="inscripcion">
                    <div className="ev-it-top"><b className="ev-it-e">{e.t}</b><Link href={"/torneos/" + i.slug} className="ev-it-n">{i.torneo || i.slug}</Link></div>
                    <span>{juegoDe(i.game_slug)} · {i.name}{i.tag ? ` [${i.tag}]` : ""}</span>
                    <div className="ev-it-pie"><small>{fechaLarga(i.starts_at)}</small>
                      <em className={"ev-badge " + (i.status === "confirmado" ? "ok" : i.status === "rechazado" ? "rech" : "pend")}>{i.status === "confirmado" ? "Confirmada" : i.status === "rechazado" ? "Rechazada" : "Pendiente"}</em>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : <p className="ev-vacio">Tus inscripciones y su estado (pendiente, confirmada o rechazada) aparecerán aquí.</p>}
        </aside>
      </div>
    </section>
  );
}
