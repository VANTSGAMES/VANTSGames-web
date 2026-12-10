import { lazy, Suspense, useMemo, useState, type FormEvent } from "react";
import { Link, useLocation, useParams } from "wouter";
import { useApi } from "@/lib/useApi";
import { useAuth } from "@/lib/auth";
import { pub, type Tournament } from "@/lib/api";
import { JUEGOS, ordenarJuegos, torneosPorJuego, type DefJuego, type OrdenJuegos } from "@/lib/juegos";
import { rangoDeXp } from "@/lib/rangos";

const MisEstadisticasJuego = lazy(() => import("./Estadisticas").then((m) => ({ default: m.MisEstadisticasJuego })));

/**
 * VANTS TRACK (/track y /track/:juego), con el diseño del Figma «Game Tracker»
 * (TrackX, de Ayush Bhattarai) adaptado a la marca VANTS:
 *  - /track        → portada: titular, cifras, descarga y catálogo «Todos los juegos» ordenable.
 *  - /track/mis-estadisticas → tus estadísticas (FACEIT, VALORANT, Fortnite), con sesión.
 *  - /track/:juego → tracker del juego: subnav, portada con buscador y podio,
 *                    tabla de clasificación + clips, «Lo último», funciones con
 *                    vista de perfil y llamada a descargar.
 * Todo vive en vants.cc. Los números salen de la API (ranking de VantsTracker para
 * VALORANT, XP de VANTS para el resto); el panel de perfil de ejemplo dice «Vista demo».
 */

const RELEASES = "https://github.com/feispla/Vants-Releases/releases";
/** Respaldo si la API no responde: alias estable del último instalador de VANTS PC. */
const PC_RESPALDO = RELEASES + "/latest/download/VANTS-Install.exe";

type Descargas = { pc: { version: string; url: string } | null };
type FilaXp = { pos: number; nick: string; xp: number; pid?: string | null };
type FilaValo = { pid: string; nick: string; avatar: string | null; tier: string | null; icono: string | null; region: string | null; tier_id: number };
type ClipCom = { id: string; titulo: string | null; juego: string | null; autor: string | null; miniatura: string | null };

/** Juegos con estadísticas conectadas en VANTS (el resto muestra el ranking de XP). */
const CON_STATS: Record<string, string> = {
  valorant: "Rango de VantsTracker",
  cs2: "ELO y partidas de FACEIT",
  fortnite: "Estadísticas de Epic",
};

const ORDENES: { v: OrdenJuegos; l: string }[] = [
  { v: "popularidad", l: "Popularidad" },
  { v: "nombre", l: "Nombre (A-Z)" },
  { v: "genero", l: "Género" },
];

function useDescarga() {
  const q = useApi<Descargas>("/int/descargas");
  const pc = q.data?.pc || null;
  return { url: pc?.url || PC_RESPALDO, version: pc ? ` v${pc.version}` : "" };
}

function IcoWin() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <rect x="1" y="1" width="6.5" height="6.5" /><rect x="8.5" y="1" width="6.5" height="6.5" />
      <rect x="1" y="8.5" width="6.5" height="6.5" /><rect x="8.5" y="8.5" width="6.5" height="6.5" />
    </svg>
  );
}

function BotonDescargar({ grande }: { grande?: boolean }) {
  const d = useDescarga();
  return (
    <a href={d.url} className={"tk-descargar" + (grande ? " grande" : "")} data-testid="track-descargar">
      <IcoWin /> Descargar VANTS PC{d.version}
    </a>
  );
}

function Buscador({ j }: { j?: DefJuego }) {
  const [, navegar] = useLocation();
  const [q, setQ] = useState("");
  const buscar = (e: FormEvent) => {
    e.preventDefault();
    navegar("/rankeds" + (q.trim() ? "?q=" + encodeURIComponent(q.trim()) : ""));
  };
  return (
    <form className="jp-buscar tk-buscar" role="search" onSubmit={buscar}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={j ? `Buscar en ${j.label}` : "Buscar jugador de VANTS"} aria-label={j ? `Buscar jugador de ${j.nombre}` : "Buscar jugador"} />
    </form>
  );
}

/* ====================================================================== */
/* /track · portada                                                        */
/* ====================================================================== */
function Portada() {
  const ranking = useApi<{ xp: FilaXp[] }>("/int/ranking");
  const valo = useApi<{ jugadores: FilaValo[] }>("/int/valorant/ranking");
  const enCurso = useApi<{ data: { items: Pick<Tournament, "game" | "is_demo">[] } }>("/api/tournaments?estado=ongoing&pag=1&porPagina=50");
  const proximos = useApi<{ data: { items: Pick<Tournament, "game" | "is_demo">[] } }>("/api/tournaments?estado=upcoming&pag=1&porPagina=50");
  const [orden, setOrden] = useState<OrdenJuegos>("popularidad");

  const jugadores = (ranking.data?.xp || []).length;
  const conRango = (valo.data?.jugadores || []).length;
  const activos = useMemo(
    () => torneosPorJuego(enCurso.data?.data?.items, proximos.data?.data?.items),
    [enCurso.data, proximos.data],
  );
  const lista = useMemo(() => ordenarJuegos(JUEGOS, orden, activos), [orden, activos]);

  return (
    <>
      <section className="tk-portada" data-testid="track-hero">
        <div className="wrap grid gap-10 py-14 md:py-20">
          <div className="tk-cab">
            <div className="grid gap-5">
              <span className="a5-ceja" style={{ justifyContent: "flex-start" }}>VANTS Track</span>
              <h1 className="tk-titular">Estadísticas y análisis personalizados de <span className="roja">tus partidas reales</span></h1>
              <div className="tk-cifras">
                <div><b className="num">{jugadores || "—"}</b><span>Jugadores en el ranking</span></div>
                <div><b className="num">{conRango || "—"}</b><span>Rangos de VALORANT verificados</span></div>
                <div><b className="num">{JUEGOS.length}</b><span>Juegos del circuito</span></div>
                <div><b>✓</b><span>Verificado con Discord</span></div>
              </div>
            </div>
            <div className="grid gap-3 justify-items-start md:justify-items-end">
              <BotonDescargar />
              <Link href="/track/mis-estadisticas" className="tk-enlace" data-testid="track-abrir">Ver mis estadísticas →</Link>
            </div>
          </div>

          <div className="grid gap-5" id="juegos" data-testid="track-juegos">
            <div className="a5-cat-barra">
              <div className="grid gap-2">
                <span className="a5-ceja" style={{ justifyContent: "flex-start" }}>Catálogo</span>
                <h2 className="a5-titulo-seccion" style={{ textAlign: "left" }}>Todos <span className="roja">los juegos</span></h2>
                <p className="small muted">{JUEGOS.length} juegos en el circuito. La popularidad se mide por torneos activos: en curso o con inscripción abierta.</p>
              </div>
              <label className="a5-ordenar">
                Ordenar por
                <select value={orden} onChange={(e) => setOrden(e.target.value as OrdenJuegos)} data-testid="track-juegos-orden">
                  {ORDENES.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
                </select>
              </label>
            </div>
            {/* Sin key por orden: React reordena las mismas tarjetas en vez de remontar la lista (remontar la hacía parpadear). */}
            <ul className="a5-cat" data-testid="track-juegos-lista">
              {lista.map((j) => {
                const n = activos[j.slug] || 0;
                return (
                  <li key={j.slug}>
                    <Link href={`/track/${j.slug}`} className="a5-cat-enlace" data-juego={j.slug}>
                      <span className="a5-portada">
                        <img src={pub(j.img || "")} alt="" loading="lazy" />
                        {n > 0 && <span className="a5-cat-activos"><i aria-hidden />{n} {n === 1 ? "torneo" : "torneos"}</span>}
                      </span>
                      <span className="a5-cat-n">{j.nombre}</span>
                      <span className="a5-cat-g">{j.genero} · {j.plataforma}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>
      <Cta />
    </>
  );
}

/* ====================================================================== */
/* /track/:juego · tracker de un juego                                     */
/* ====================================================================== */
type FilaPodio = { nick: string; sub: string; valor: string; avatar?: string | null; icono?: string | null; pid?: string | null };

function TrackerJuego({ j }: { j: DefJuego }) {
  const { status } = useAuth();
  const autenticado = status === "autenticado";
  const esValo = j.slug === "valorant";
  const ranking = useApi<{ xp: FilaXp[] }>(esValo ? null : "/int/ranking");
  const valo = useApi<{ jugadores: FilaValo[] }>(esValo ? "/int/valorant/ranking" : null);
  const clips = useApi<{ clips: ClipCom[] }>("/int/clips/comunidad?juego=" + encodeURIComponent(j.slug));

  const filas: FilaPodio[] = useMemo(() => {
    if (esValo) return (valo.data?.jugadores || []).map((p) => ({ nick: p.nick, sub: p.region ? p.region.toUpperCase() : "VANTS", valor: p.tier || "—", avatar: p.avatar, icono: p.icono, pid: p.pid }));
    return (ranking.data?.xp || []).map((p) => ({ nick: p.nick, sub: rangoDeXp(p.xp).actual.nombre, valor: p.xp.toLocaleString("es-VE") + " XP", pid: p.pid }));
  }, [esValo, valo.data, ranking.data]);
  const cargando = esValo ? valo.isLoading : ranking.isLoading;
  const clipsJuego = (clips.data?.clips || []).filter((c) => !c.juego || c.juego === j.slug);
  const podio = [filas[0], filas[1], filas[2]];

  return (
    <>
      <nav className="jp-subnav tk-subnav" aria-label={`Secciones de ${j.nombre}`}>
        <div className="wrap jp-subnav-in">
          {[["Inicio", "#inicio"], ["Mis estadísticas", "#mis-estadisticas"], ["Clasificación", "#estadisticas"], ["Clips", "#clips"], ["Lo último", "#ultimo"]].map(([t, h], i) => (
            <a key={h} href={h} className={i === 0 ? "on" : undefined}>{t}</a>
          ))}
        </div>
      </nav>

      <section id="inicio" className="jp-hero tk-hero" data-testid="track-hero">
        <img className="jp-hero-fondo" src={pub(j.img || "")} alt="" aria-hidden />
        <div className="wrap jp-hero-in">
          <div className="grid gap-6">
            <h1 className="tk-logo" data-testid="juego-titulo">{j.nombre}</h1>
            <Buscador j={j} />
            <div><BotonDescargar /></div>
            <div className="jp-cifras">
              <span><b className="num">{filas.length}</b> {esValo ? "jugadores con rango" : "jugadores en VANTS"}</span>
              <span><b className="num">{clipsJuego.length}</b> clips</span>
            </div>
          </div>
          <div className="jp-podio" id="clasificacion" data-testid="track-podio">
            {podio.map((p, i) => (
              <div key={i} className={"jp-podio-c" + (i === 0 ? " oro" : i === 1 ? " p2" : " p3")} data-inclina>
                <span className="jp-podio-pos">#{i + 1}</span>
                {p ? (
                  <>
                    <span className="jp-podio-rango">{p.sub}</span>
                    {p.icono ? <img className="tk-podio-ico" src={p.icono} alt="" /> : <span className="jp-podio-av">{p.nick.slice(0, 2).toUpperCase()}</span>}
                    <span className="jp-podio-nick">{p.nick}</span>
                    <span className="jp-podio-xp num">{p.valor}</span>
                  </>
                ) : (
                  <>
                    <span className="jp-podio-av vacio">?</span>
                    <span className="jp-podio-rango">{cargando ? "Cargando…" : "Puesto libre"}</span>
                  </>
                )}
                <Link href={p?.pid ? `/u/${p.pid}` : "/rankeds"} className="jp-podio-pie">Clasificación</Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Suspense fallback={null}>
        <MisEstadisticasJuego slug={j.slug} />
      </Suspense>

      <section className="wrap jp-dos">
        <div id="estadisticas" className="jp-panel" data-testid="track-tabla">
          <div className="jp-panel-cab">
            <h2 className="tk-h2">Estadísticas</h2>
            <p className="small muted">{esValo ? "Rangos de VALORANT de los jugadores de VANTS, sincronizados desde VantsTracker en Discord." : `Clasificación de jugadores de VANTS por experiencia. ${CON_STATS[j.slug] ? CON_STATS[j.slug] + " en tu perfil." : ""}`}</p>
          </div>
          {filas.length ? (
            <table className="jp-tabla">
              <thead><tr><th>#</th><th>Jugador</th><th>{esValo ? "Región" : "Rango"}</th><th style={{ textAlign: "right" }}>{esValo ? "Rango" : "XP"}</th></tr></thead>
              <tbody>
                {filas.slice(0, 6).map((f, i) => (
                  <tr key={f.nick + i}>
                    <td className="num">{i + 1}</td>
                    <td>{f.pid ? <Link href={`/u/${f.pid}`}>{f.nick}</Link> : <b style={{ color: "#fff" }}>{f.nick}</b>}</td>
                    <td>{f.sub}</td>
                    <td style={{ textAlign: "right" }} className="num">{f.valor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="jp-vacio">{cargando ? "Cargando clasificación…" : `Aún no hay jugadores de ${j.nombre} en la clasificación.`}</p>
          )}
          <Link href="/rankeds" className="jp-panel-pie">Ver clasificación completa</Link>
        </div>

        <div id="clips" className="jp-panel">
          <div className="jp-panel-cab">
            <h2 className="tk-h2">Clips de la comunidad</h2>
            <p className="small muted">Jugadas de {j.nombre} que sube la comunidad con VANTS Clipper.</p>
          </div>
          {clipsJuego.length ? (
            <ul className="jp-clips">
              {clipsJuego.slice(0, 4).map((c) => (
                <li key={c.id}>
                  <span className="jp-mini">{c.miniatura ? <img src={c.miniatura} alt="" loading="lazy" /> : null}<i aria-hidden>▶</i></span>
                  <span className="min-w-0">
                    <span className="jp-clip-t">{c.titulo || "Clip"}</span>
                    <span className="tk-etiquetas"><span>{c.autor || "VANTS"}</span><span>{j.label}</span></span>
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

      <section id="ultimo" className="wrap pb-16">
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

      {autenticado ? null : <Funciones j={j} />}
      <Cta />
    </>
  );
}

/* Funciones + vista de perfil (sección «Unleash your winning potential» del diseño). */
const FUNCIONES: [string, string][] = [
  ["Página de perfil", "/track/mis-estadisticas"], ["Clasificación", "/rankeds"], ["Estadísticas en vivo", "/track/mis-estadisticas"],
  ["Cuentas vinculadas", "/perfil/cuentas"], ["Torneos", "/torneos"], ["Clips e Instant Replay", "/clipper"],
  ["Rankeds", "/rankeds"], ["Launcher VANTS PC", "/apps"], ["Verificación anti-cheat", "/apps"],
];
const DEMO_PARTIDAS: { r: "Victoria" | "Derrota"; m: string; k: number; w: number; kd: string; s: string }[] = [
  { r: "Victoria", m: "13-8", k: 21, w: 55, kd: "1.23", s: "248" },
  { r: "Victoria", m: "13-11", k: 18, w: 55, kd: "1.12", s: "231" },
  { r: "Derrota", m: "9-13", k: 14, w: 45, kd: "0.88", s: "196" },
  { r: "Victoria", m: "13-2", k: 25, w: 60, kd: "2.11", s: "322" },
];

function Funciones({ j }: { j: DefJuego }) {
  return (
    <section id="perfil" className="tk-funciones" data-testid="track-demo">
      <div className="wrap grid gap-8 py-14 md:py-20">
        <h2 className="tk-h2 text-center">Saca tu mejor nivel con VANTS Track</h2>
        <div className="tk-pildoras">
          {FUNCIONES.map(([t, h]) => <Link key={t} href={h} className="tk-pildora">{t}</Link>)}
        </div>
        <div className="tk-demo">
          <div className="grid gap-3">
            <div className="tk-caja">
              <div className="flex gap-2"><span className="tk-tab on">General</span><span className="tk-tab">Temporada actual</span></div>
              <div className="flex items-center gap-3 mt-4">
                <span className="tk-insignia" aria-hidden>DT</span>
                <div><div style={{ color: "#fff", fontWeight: 700 }}>Jugador DEMO</div><div className="small muted">{j.label} · LATAM</div></div>
              </div>
              <dl className="tk-kv">
                <div><dt>K/D</dt><dd>1.24</dd></div><div><dt>Daño/ronda</dt><dd>142</dd></div>
                <div><dt>HS</dt><dd>27%</dd></div><div><dt>Partidas</dt><dd>132</dd></div>
              </dl>
            </div>
            <div className="tk-caja">
              <div className="small muted" style={{ textTransform: "uppercase", letterSpacing: ".1em", fontSize: ".65rem" }}>Precisión · últimas 20</div>
              <div className="flex items-center gap-4 mt-3">
                <span className="tk-donut" aria-hidden />
                <ul className="tk-leyenda"><li><i style={{ background: "#3ddc84" }} />27% cabeza</li><li><i style={{ background: "#f2f2f2" }} />58% cuerpo</li><li><i style={{ background: "var(--rojo)" }} />15% piernas</li></ul>
              </div>
            </div>
          </div>
          <div className="grid gap-3 content-start">
            <div className="tk-caja tk-resumen">
              <span><b className="num">20</b> Últimas</span><span><b className="num">55%</b> Winrate</span><span><b className="num">1.23</b> K/D</span><span><b className="num">249</b> Puntuación media</span>
              <i className="tk-barra" style={{ ["--p" as string]: "55%" }} />
            </div>
            <div className="tk-caja grid gap-0 p-0">
              {DEMO_PARTIDAS.map((p, i) => (
                <div key={i} className="tk-partida">
                  <span className={"tk-res " + (p.r === "Victoria" ? "ok" : "ko")}>{p.r}<small className="num">{p.m}</small></span>
                  <span><b className="num">{p.k}</b>Kills</span>
                  <span><b className="num">{p.w}%</b>Winrate</span>
                  <span><b className="num">{p.kd}</b>K/D</span>
                  <span><b className="num">{p.s}</b>Punt.</span>
                  <i className="tk-barra" style={{ ["--p" as string]: p.w + "%" }} />
                </div>
              ))}
            </div>
            <span className="tag tag-aviso justify-self-end" data-testid="track-demo-tag">Vista demo · datos de demostración</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function Cta() {
  return (
    <section id="launcher" className="tk-cta" data-testid="track-launcher">
      <div className="wrap grid justify-items-center gap-5 py-14 text-center">
        <p className="muted">Sigue tus números a lo largo del tiempo y mide tu rendimiento con el launcher VANTS PC.</p>
        <BotonDescargar grande />
        <Link href="/apps" className="small muted underline">Versión, SHA-256 y notas en /apps</Link>
      </div>
    </section>
  );
}

/* ====================================================================== */
/* /track/mis-estadisticas · estadísticas del jugador con sesión          */
/* ====================================================================== */
/** Solo se descarga al abrir /track/mis-estadisticas: la portada pública de /track no lo carga. */
const EstadisticasCircuito = lazy(() => import("./Estadisticas").then((m) => ({ default: m.EstadisticasCircuito })));

export function MisEstadisticas() {
  return (
    <>
      <section className="tk-portada" data-testid="track-mias">
        <div className="wrap grid gap-5 pt-14 pb-6 md:pt-20">
          <Link href="/track" className="tk-enlace">← VANTS Track</Link>
          <span className="a5-ceja" style={{ justifyContent: "flex-start" }}>VANTS Track</span>
          <h1 className="tk-titular">Mis <span className="roja">estadísticas</span></h1>
        </div>
      </section>
      <div className="pb-16">
        <Suspense fallback={<div className="wrap"><div className="sk" style={{ height: 240 }} /></div>}><EstadisticasCircuito /></Suspense>
      </div>
    </>
  );
}

export default function Track() {
  const { juego } = useParams<{ juego?: string }>();
  if (!juego) return <Portada />;
  const j = JUEGOS.find((x) => x.slug === juego);
  if (!j) return <Portada />;
  return <TrackerJuego j={j} />;
}
