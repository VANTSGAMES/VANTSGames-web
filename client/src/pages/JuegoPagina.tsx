/**
 * Página de cada juego (/juegos/:slug), traída de nueva.vants.cc (astro/src/components/PaginaJuego.astro)
 * para que viva dentro de vants.cc: portada con buscador, podio, torneos activos, clips y «lo último».
 */
import { lazy, Suspense, useMemo, useState, type FormEvent } from "react";
import { Link, useLocation, useParams } from "wouter";
import { useApi } from "@/lib/useApi";
import { pub, type Tournament } from "@/lib/api";
import { JUEGOS } from "@/lib/juegos";
import { rangoDeXp } from "@/lib/rangos";
import { Empty } from "@/components/ui-vants";

const MisEstadisticasJuego = lazy(() => import("./Estadisticas").then((m) => ({ default: m.MisEstadisticasJuego })));

type FilaXp = { pos: number; nick: string; xp: number; pid?: string | null };
type ClipCom = { id: string; titulo: string | null; juego: string | null; autor: string | null; miniatura: string | null; video?: string | null };

const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("es-VE", { day: "numeric", month: "short" }) : "Por definir");
const premio = (p: Tournament["prize"]) => (p && p.value ? `${p.value.toLocaleString("es-VE")} ${p.currency}` : "—");

export default function JuegoPagina() {
  const { slug = "" } = useParams<{ slug: string }>();
  const [, navegar] = useLocation();
  const [q, setQ] = useState("");
  const j = JUEGOS.find((x) => x.slug === slug);

  const enCurso = useApi<{ data: { items: Tournament[] } }>(j ? "/api/tournaments?estado=ongoing&pag=1&porPagina=50" : null);
  const proximos = useApi<{ data: { items: Tournament[] } }>(j ? "/api/tournaments?estado=upcoming&pag=1&porPagina=50" : null);
  const ranking = useApi<{ xp: FilaXp[] }>(j ? "/int/ranking" : null);
  const clips = useApi<{ clips: ClipCom[] }>(j ? "/int/clips/comunidad?juego=" + encodeURIComponent(slug) : null);

  const activos = useMemo(() => {
    const todos = [...(enCurso.data?.data?.items || []), ...(proximos.data?.data?.items || [])];
    return todos.filter((t) => !t.is_demo && t.game?.slug === slug);
  }, [enCurso.data, proximos.data, slug]);
  const podio = (ranking.data?.xp || []).slice(0, 3);
  const clipsJuego = (clips.data?.clips || []).filter((c) => !c.juego || c.juego === slug);

  if (!j) {
    return (
      <section className="wrap py-20">
        <Empty code="juego · 404" title="Ese juego no está en el circuito" text="Mira los 9 juegos de VANTS en VANTS Track." action={<Link href="/track#juegos" className="btn btn-rojo">Ver juegos</Link>} />
      </section>
    );
  }

  const buscar = (e: FormEvent) => {
    e.preventDefault();
    navegar("/rankeds" + (q.trim() ? "?q=" + encodeURIComponent(q.trim()) : ""));
  };

  return (
    <>
      <nav className="jp-subnav" aria-label={`Secciones de ${j.nombre}`}>
        <div className="wrap jp-subnav-in">
          {[["Inicio", "#inicio"], ["Mis estadísticas", "#mis-estadisticas"], ["Torneos", "#torneos"], ["Clips", "#clips"], ["Lo último", "#ultimo"]].map(([t, h]) => (
            <a key={h} href={h}>{t}</a>
          ))}
          <Link href="/rankeds">Ranking</Link>
        </div>
      </nav>

      <section id="inicio" className="jp-hero" data-foco data-testid="juego-hero">
        <img className="jp-hero-fondo" src={pub(j.img || "")} alt="" aria-hidden />
        <div className="wrap jp-hero-in">
          <div className="grid gap-5">
            <span className="a5-ceja" style={{ justifyContent: "flex-start" }}>{j.genero} · {j.plataforma}</span>
            <h1 className="jp-titulo" data-testid="juego-titulo">{j.nombre}</h1>
            <form className="jp-buscar" role="search" onSubmit={buscar}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Buscar jugador de ${j.label}`} aria-label={`Buscar jugador de ${j.nombre}`} />
            </form>
            <div className="flex flex-wrap gap-3">
              <Link href={`/torneos?juego=${j.slug}`} className="btn btn-rojo">Torneos de {j.label}</Link>
              <Link href="/apps" className="btn">Descargar VANTS PC</Link>
            </div>
            <div className="jp-cifras">
              <span><b className="num">{(ranking.data?.xp || []).length}</b> jugadores en VANTS</span>
              <span><b className="num">{activos.length}</b> torneos activos</span>
              <span><b className="num">{clipsJuego.length}</b> clips</span>
            </div>
          </div>
          <div className="jp-podio" data-testid="juego-podio">
            {[0, 1, 2].map((i) => {
              const p = podio[i];
              return (
                <div key={i} className={"jp-podio-c" + (i === 0 ? " oro" : i === 1 ? " p2" : " p3")} data-inclina>
                  <span className="jp-podio-pos">#{i + 1}</span>
                  {p ? (
                    <>
                      <span className="jp-podio-av">{p.nick.slice(0, 2).toUpperCase()}</span>
                      <span className="jp-podio-rango">{rangoDeXp(p.xp).actual.nombre}</span>
                      <span className="jp-podio-nick">{p.nick}</span>
                      <span className="jp-podio-xp num">{p.xp.toLocaleString("es-VE")} XP</span>
                    </>
                  ) : (
                    <>
                      <span className="jp-podio-av vacio">?</span>
                      <span className="jp-podio-rango">Puesto libre</span>
                    </>
                  )}
                  <Link href="/rankeds" className="jp-podio-pie">Ranking</Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <Suspense fallback={null}>
        <MisEstadisticasJuego slug={j.slug} />
      </Suspense>

      <section className="wrap jp-dos">
        <div id="torneos" className="jp-panel">
          <div className="jp-panel-cab">
            <h2 className="a5-titulo-seccion" style={{ textAlign: "left", fontSize: "1.6rem" }}>Torneos</h2>
            <p className="small muted">Torneos de {j.nombre} en curso y con inscripción abierta.</p>
          </div>
          {activos.length ? (
            <table className="jp-tabla">
              <thead><tr><th>Torneo</th><th>Fecha</th><th style={{ textAlign: "right" }}>Premio</th></tr></thead>
              <tbody>
                {activos.slice(0, 6).map((t) => (
                  <tr key={t.slug}>
                    <td><Link href={`/torneos/${t.slug}`}>{t.nombre}</Link>{t.estado === "ongoing" && <span className="jp-vivo">● En curso</span>}</td>
                    <td>{fecha(t.starts_at)}</td>
                    <td style={{ textAlign: "right" }}>{premio(t.prize)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="jp-vacio">{enCurso.isLoading || proximos.isLoading ? "Cargando torneos…" : `No hay torneos activos de ${j.nombre} ahora mismo.`}</p>
          )}
          <Link href={`/torneos?juego=${j.slug}`} className="jp-panel-pie">Ver torneos</Link>
        </div>

        <div id="clips" className="jp-panel">
          <div className="jp-panel-cab">
            <h2 className="a5-titulo-seccion" style={{ textAlign: "left", fontSize: "1.6rem" }}>Clips</h2>
            <p className="small muted">Las mejores jugadas de {j.nombre} que sube la comunidad con VANTS Clipper.</p>
          </div>
          {clipsJuego.length ? (
            <ul className="jp-clips">
              {clipsJuego.slice(0, 4).map((c) => (
                <li key={c.id}>
                  <span className="jp-mini">{c.miniatura ? <img src={c.miniatura} alt="" loading="lazy" /> : null}<i aria-hidden>▶</i></span>
                  <span className="min-w-0">
                    <span className="jp-clip-t">{c.titulo || "Clip"}</span>
                    <span className="small muted">{c.autor || "VANTS"} · {j.label}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="jp-vacio">{clips.isLoading ? "Cargando clips…" : <>Aún no hay clips de {j.nombre}. <Link href="/clipper" className="roja">Sube el primero</Link>.</>}</p>
          )}
          <Link href="/clips" className="jp-panel-pie">Ver clips</Link>
        </div>
      </section>

      <section id="ultimo" className="wrap pb-20">
        <p className="text-center muted" style={{ fontSize: "1.1rem" }}><b style={{ color: "#fff" }}>Lo último,</b> mira lo nuevo de {j.nombre} en VANTS.</p>
        <div className="jp-ultimo">
          {[
            { t: `Torneos de ${j.label}`, href: `/torneos?juego=${j.slug}`, img: j.img || "" },
            { t: "Sube en el ranking", href: "/rankeds", img: "img/mascota.webp" },
            { t: "Sube tus clips", href: "/clipper", img: "img/setup.webp" },
          ].map((x) => (
            <Link key={x.t} href={x.href} className="jp-ultimo-c" data-inclina>
              <img src={pub(x.img)} alt="" loading="lazy" />
              <span>{x.t}</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
