import { lazy, Suspense, useMemo, useState, type FormEvent } from "react";
import { Link, useLocation, useParams } from "wouter";
import { useApi } from "@/lib/useApi";
import { useAuth } from "@/lib/auth";
import { pub, type Tournament } from "@/lib/api";
import { JUEGOS, ordenarJuegos, torneosPorJuego, type DefJuego, type OrdenJuegos } from "@/lib/juegos";
import { rangoDeXp } from "@/lib/rangos";
import { VANTS_LOGO_PNG } from "@/components/ui-vants";
import { useYo } from "./PerfilFaceit";
import { useProgresoJuegos } from "./Juegos";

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
          {[["Inicio", "#inicio"], ["Tu perfil", "#perfil"], ["Clasificación", "#estadisticas"], ["Clips", "#clips"], ["Lo último", "#ultimo"]].map(([t, h], i) => (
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

      <Funciones j={j} />

      {j.slug === "fortnite" && autenticado ? (
        <Suspense fallback={null}>
          <MisEstadisticasJuego slug={j.slug} />
        </Suspense>
      ) : null}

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

      <Cta />
    </>
  );
}

/* Funciones + vista de perfil: datos reales cuando el jugador vincula VALORANT o CS2,
   y datos oficiales de marca VANTS GAMES para visitantes, cuentas nuevas o sin vincular. */
const FUNCIONES: [string, string][] = [
  ["Página de perfil", "/track/mis-estadisticas"], ["Clasificación", "/rankeds"], ["Estadísticas en vivo", "/track/mis-estadisticas"],
  ["Cuentas vinculadas", "/perfil/cuentas"], ["Torneos", "/torneos"], ["Clips e Instant Replay", "/clipper"],
  ["Rankeds", "/rankeds"], ["Launcher VANTS PC", "/apps"], ["Verificación anti-cheat", "/apps"],
];
type FilaDemo = { r: "Victoria" | "Derrota"; m: string; c1v: string; c1l: string; c2v: string; c2l: string; c3v: string; c3l: string; c4v: string; c4l: string; p: number; href?: string | null };

const MARCA_GENERAL: FilaDemo[] = [
  { r: "Victoria", m: "13-8 · VANTS Cup", c1v: "21", c1l: "Kills", c2v: "55%", c2l: "Winrate", c3v: "1.23", c3l: "K/D", c4v: "248", c4l: "Punt.", p: 55 },
  { r: "Victoria", m: "13-11 · Circuito", c1v: "18", c1l: "Kills", c2v: "55%", c2l: "Winrate", c3v: "1.12", c3l: "K/D", c4v: "231", c4l: "Punt.", p: 55 },
  { r: "Derrota", m: "9-13 · Ranked", c1v: "14", c1l: "Kills", c2v: "45%", c2l: "Winrate", c3v: "0.88", c3l: "K/D", c4v: "196", c4l: "Punt.", p: 45 },
  { r: "Victoria", m: "13-2 · Scrim", c1v: "25", c1l: "Kills", c2v: "60%", c2l: "Winrate", c3v: "2.11", c3l: "K/D", c4v: "322", c4l: "Punt.", p: 60 },
];
const MARCA_TEMPORADA: FilaDemo[] = [
  { r: "Victoria", m: "13-6 · S4", c1v: "24", c1l: "Kills", c2v: "64%", c2l: "Winrate", c3v: "1.52", c3l: "K/D", c4v: "279", c4l: "Punt.", p: 64 },
  { r: "Victoria", m: "13-9 · S4", c1v: "19", c1l: "Kills", c2v: "61%", c2l: "Winrate", c3v: "1.28", c3l: "K/D", c4v: "241", c4l: "Punt.", p: 61 },
  { r: "Victoria", m: "13-10 · S4", c1v: "22", c1l: "Kills", c2v: "60%", c2l: "Winrate", c3v: "1.41", c3l: "K/D", c4v: "262", c4l: "Punt.", p: 60 },
];

type DatosTarjetaTrack = {
  esReal: boolean;
  fuenteTag: string;
  avatar?: string | null;
  nombre: string;
  subtitulo: string;
  tab1Label: string;
  tab2Label: string;
  kpis: [string, string][];
  donutTitulo: string;
  donutBg: string;
  leyenda: [string, string][];
  resumen: [string, string][];
  resumenPct: number;
  partidas: FilaDemo[];
  mensajeVacio?: string;
};

function TarjetaMarca({ j, tab, autenticado }: { j: DefJuego; tab: "general" | "temporada"; autenticado: boolean }): DatosTarjetaTrack {
  const temp = tab === "temporada";
  return {
    esReal: false,
    fuenteTag: autenticado
      ? "Vista previa VANTS · vincula tu cuenta para ver tus datos reales"
      : "Vista previa VANTS · inicia sesión y vincula tu cuenta",
    avatar: VANTS_LOGO_PNG,
    nombre: "VANTS GAMES",
    subtitulo: `${j.label} · LATAM · Circuito Oficial`,
    tab1Label: "General",
    tab2Label: "Temporada actual",
    kpis: temp
      ? [["K/D", "1.38"], ["Daño/ronda", "156"], ["HS", "31%"], ["Partidas", "28"]]
      : [["K/D", "1.24"], ["Daño/ronda", "142"], ["HS", "27%"], ["Partidas", "132"]],
    donutTitulo: temp ? "Precisión · Temporada S4" : "Precisión · Referencia VANTS",
    donutBg: temp
      ? "conic-gradient(#3ddc84 0 31%, #f2f2f2 31% 87%, var(--rojo) 87%)"
      : "conic-gradient(#3ddc84 0 27%, #f2f2f2 27% 85%, var(--rojo) 85%)",
    leyenda: temp
      ? [["#3ddc84", "31% cabeza"], ["#f2f2f2", "56% cuerpo"], ["var(--rojo)", "13% piernas"]]
      : [["#3ddc84", "27% cabeza"], ["#f2f2f2", "58% cuerpo"], ["var(--rojo)", "15% piernas"]],
    resumen: temp
      ? [["28", "Temporada"], ["61%", "Winrate"], ["1.38", "K/D"], ["261", "Puntuación media"]]
      : [["20", "Últimas"], ["55%", "Winrate"], ["1.23", "K/D"], ["249", "Puntuación media"]],
    resumenPct: temp ? 61 : 55,
    partidas: temp ? MARCA_TEMPORADA : MARCA_GENERAL,
  };
}

function VistaTarjeta({ datos, autenticado, onTab, tab }: { datos: DatosTarjetaTrack; autenticado: boolean; onTab?: (t: "general" | "temporada") => void; tab?: "general" | "temporada" }) {
  return (
    <div className="tk-demo">
      <div className="grid gap-3">
        <div className="tk-caja">
          <div className="flex gap-2">
            <button type="button" className={"tk-tab" + (tab !== "temporada" ? " on" : "")} onClick={() => onTab?.("general")}>{datos.tab1Label}</button>
            <button type="button" className={"tk-tab" + (tab === "temporada" ? " on" : "")} onClick={() => onTab?.("temporada")}>{datos.tab2Label}</button>
          </div>
          <div className="flex items-center gap-3 mt-4">
            <span className="tk-insignia" aria-hidden>
              {datos.avatar ? <img src={datos.avatar} alt="" /> : "V"}
            </span>
            <div className="min-w-0">
              <div className="truncate" style={{ color: "#fff", fontWeight: 700 }}>{datos.nombre}</div>
              <div className="small muted truncate">{datos.subtitulo}</div>
            </div>
          </div>
          <dl className="tk-kv">
            {datos.kpis.map(([k, val]) => (
              <div key={k}><dt>{k}</dt><dd>{val}</dd></div>
            ))}
          </dl>
        </div>
        <div className="tk-caja">
          <div className="small muted" style={{ textTransform: "uppercase", letterSpacing: ".1em", fontSize: ".65rem" }}>{datos.donutTitulo}</div>
          <div className="flex items-center gap-4 mt-3">
            <span className="tk-donut" style={{ background: datos.donutBg }} aria-hidden />
            <ul className="tk-leyenda">
              {datos.leyenda.map(([color, txt]) => (
                <li key={txt}><i style={{ background: color }} />{txt}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <div className="grid gap-3 content-start">
        <div className="tk-caja tk-resumen">
          {datos.resumen.map(([v, l]) => (
            <span key={l}><b className="num">{v}</b>{l}</span>
          ))}
          <i className="tk-barra" style={{ ["--p" as string]: `${datos.resumenPct}%` }} />
        </div>
        {datos.partidas.length > 0 ? (
          <div className="tk-caja grid gap-0 p-0">
            {datos.partidas.map((p, i) => (
              <div key={i} className="tk-partida">
                <span className={"tk-res " + (p.r === "Victoria" ? "ok" : "ko")}>
                  {p.href ? <a href={p.href} target="_blank" rel="noopener noreferrer" className="hover:underline">{p.r}</a> : p.r}
                  <small className="num">{p.m}</small>
                </span>
                <span><b className="num">{p.c1v}</b>{p.c1l}</span>
                <span><b className="num">{p.c2v}</b>{p.c2l}</span>
                <span><b className="num">{p.c3v}</b>{p.c3l}</span>
                <span><b className="num">{p.c4v}</b>{p.c4l}</span>
                <i className="tk-barra" style={{ ["--p" as string]: `${p.p}%` }} />
              </div>
            ))}
          </div>
        ) : (
          <div className="tk-caja grid gap-3">
            <p className="small muted">{datos.mensajeVacio}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/track/mis-estadisticas" className="btn btn-sm btn-rojo">Ver mis estadísticas</Link>
              <Link href="/perfil/cuentas" className="btn btn-sm">Cuentas vinculadas</Link>
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {datos.esReal ? (
            <>
              <Link href="/track/mis-estadisticas" className="link-arrow">Ver mis estadísticas completas →</Link>
              <span className="tag tag-ok" data-testid="track-real-tag">{datos.fuenteTag}</span>
            </>
          ) : (
            <>
              <Link href={autenticado ? "/perfil/cuentas" : "/entrar"} className="link-arrow">{autenticado ? "Vincular cuenta ahora →" : "Iniciar sesión para ver tus datos →"}</Link>
              <span className="tag tag-aviso" data-testid="track-demo-tag">{datos.fuenteTag}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Funciones({ j }: { j: DefJuego }) {
  const { status } = useAuth();
  const autenticado = status === "autenticado";
  const [tab, setTab] = useState<"general" | "temporada">("general");

  return (
    <section id="perfil" className="tk-funciones" data-testid="track-demo">
      <div className="wrap grid gap-8 py-14 md:py-20">
        <h2 className="tk-h2 text-center">Saca tu mejor nivel con VANTS Track</h2>
        <div className="tk-pildoras">
          {FUNCIONES.map(([t, h]) => <Link key={t} href={h} className="tk-pildora">{t}</Link>)}
        </div>
        {autenticado && j.slug === "cs2" ? (
          <TarjetaCs2RealWrapper j={j} tab={tab} onTab={setTab} />
        ) : autenticado && j.slug === "valorant" ? (
          <TarjetaValorantRealWrapper j={j} tab={tab} onTab={setTab} />
        ) : (
          <VistaTarjeta datos={TarjetaMarca({ j, tab, autenticado })} autenticado={autenticado} tab={tab} onTab={setTab} />
        )}
      </div>
    </section>
  );
}

function TarjetaCs2RealWrapper({ j, tab, onTab }: { j: DefJuego; tab: "general" | "temporada"; onTab: (t: "general" | "temporada") => void }) {
  const yo = useYo();
  const faceit = yo.data?.faceit_vinculado ? yo.data.faceit : null;
  if (!faceit) return <VistaTarjeta datos={TarjetaMarca({ j, tab, autenticado: true })} autenticado tab={tab} onTab={onTab} />;

  const { jugador, estadisticas: e, partidas } = faceit;
  const recientes = partidas.slice(0, 6);
  const nRec = recientes.length;
  const winsRec = recientes.filter((p) => p.victoria).length;
  const wrRec = nRec ? Math.round((winsRec / nRec) * 100) : (e?.winrate ?? 0);
  const avg = (vals: (number | null)[], dec = 2) => {
    const ok = vals.filter((x): x is number => typeof x === "number" && !isNaN(x));
    return ok.length ? (ok.reduce((a, b) => a + b, 0) / ok.length).toFixed(dec) : "—";
  };
  const temp = tab === "temporada" && nRec > 0;
  const kdTxt = temp ? avg(recientes.map((p) => p.kd), 2) : (e?.kd != null ? String(e.kd) : "—");
  const adrTxt = temp ? avg(recientes.map((p) => p.adr), 1) : (e?.adr != null ? String(e.adr) : "—");
  const hsNum = temp ? Number(avg(recientes.map((p) => p.hs), 0)) || 0 : (e?.hs ?? 0);
  const wrNum = temp ? wrRec : (e?.winrate ?? wrRec);
  const hsClamp = Math.max(0, Math.min(100, Math.round(hsNum)));
  const wrClamp = Math.max(0, Math.min(100, Math.round(wrNum)));
  const p2 = Math.min(100, hsClamp + Math.round((100 - hsClamp) * (wrClamp / 100)));

  const filas: FilaDemo[] = recientes.map((p) => ({
    r: p.victoria ? "Victoria" : "Derrota",
    m: [p.marcador || "—", (p.mapa || "").replace(/^de_/, "")].filter(Boolean).join(" · "),
    c1v: p.kills != null ? String(p.kills) : "—",
    c1l: "Kills",
    c2v: p.hs != null ? `${p.hs}%` : "—",
    c2l: "HS",
    c3v: p.kd != null ? String(p.kd) : "—",
    c3l: "K/D",
    c4v: p.adr != null ? String(p.adr) : "—",
    c4l: "ADR",
    p: p.hs != null ? Math.max(10, Math.min(100, Math.round(p.hs))) : (p.victoria ? 65 : 35),
    href: p.url,
  }));

  const datos: DatosTarjetaTrack = {
    esReal: true,
    fuenteTag: "Datos reales · FACEIT conectado",
    avatar: jugador.avatar || VANTS_LOGO_PNG,
    nombre: jugador.nickname,
    subtitulo: `CS2 · FACEIT${jugador.region ? " · " + jugador.region : ""}${jugador.nivel ? " · Nv " + jugador.nivel : ""}${jugador.elo != null ? " · " + jugador.elo + " ELO" : ""}`,
    tab1Label: "General",
    tab2Label: "Recientes",
    kpis: [
      ["K/D", kdTxt],
      ["ADR", adrTxt],
      ["HS", hsClamp ? `${hsClamp}%` : "—"],
      ["Partidas", temp ? String(nRec) : (e?.partidas != null ? String(e.partidas) : String(nRec))],
    ],
    donutTitulo: temp ? `Rendimiento · últimas ${nRec}` : "Rendimiento · FACEIT CS2",
    donutBg: `conic-gradient(#3ddc84 0 ${hsClamp}%, #f2f2f2 ${hsClamp}% ${p2}%, var(--rojo) ${p2}%)`,
    leyenda: [
      ["#3ddc84", `${hsClamp}% headshot (HS)`],
      ["#f2f2f2", `${wrClamp}% victorias`],
      ["var(--rojo)", `${Math.max(0, 100 - wrClamp)}% derrotas`],
    ],
    resumen: [
      [String(e?.partidas ?? nRec), "Partidas"],
      [`${wrClamp}%`, "Winrate"],
      [kdTxt, "K/D"],
      [adrTxt, "ADR medio"],
    ],
    resumenPct: wrClamp,
    partidas: filas,
    mensajeVacio: "Tu cuenta de FACEIT está conectada, pero aún no registra partidas recientes de CS2.",
  };
  return <VistaTarjeta datos={datos} autenticado tab={tab} onTab={onTab} />;
}

function TarjetaValorantRealWrapper({ j, tab, onTab }: { j: DefJuego; tab: "general" | "temporada"; onTab: (t: "general" | "temporada") => void }) {
  const { user } = useAuth();
  const prog = useProgresoJuegos();
  const v = prog.data?.valorant;
  const vinculado = Boolean(v && (v.activo || v.tier || v.riot));
  if (!vinculado || !v) return <VistaTarjeta datos={TarjetaMarca({ j, tab, autenticado: true })} autenticado tab={tab} onTab={onTab} />;

  const partidas = (v.partidas || []).slice(0, 6);
  const nPart = partidas.length;
  const winsP = partidas.filter((p) => p.victoria).length;
  const wrValo = nPart
    ? Math.round((winsP / nPart) * 100)
    : (v.competitivas && v.victorias != null ? Math.round((v.victorias / Math.max(1, v.competitivas)) * 100) : null);
  const pctLogros = Math.min(100, Math.round((v.logros.conseguidos / Math.max(1, v.logros.total)) * 100));
  const kdReal = v.stats?.kd != null ? String(v.stats.kd) : null;
  const hsReal = v.stats?.hs != null ? Math.round(v.stats.hs) : null;
  const acsProm = nPart
    ? Math.round(partidas.reduce((a, p) => a + (p.acs || 0), 0) / Math.max(1, partidas.filter((p) => p.acs != null).length))
    : null;
  const region = (v.region || "LATAM").toUpperCase();
  const fuente = v.fuente || "VantsTracker";

  const filas: FilaDemo[] = partidas.map((p) => {
    const kdP = p.muertes > 0 ? (p.kills / p.muertes).toFixed(2) : String(p.kills);
    return {
      r: p.victoria ? "Victoria" : "Derrota",
      m: [p.marcador || "—", p.mapa || ""].filter(Boolean).join(" · "),
      c1v: `${p.kills}/${p.muertes}/${p.asistencias}`,
      c1l: "K/D/A",
      c2v: p.agente || "—",
      c2l: "Agente",
      c3v: kdP,
      c3l: "K/D",
      c4v: p.acs != null ? String(p.acs) : "—",
      c4l: "ACS",
      p: p.victoria ? 68 : 34,
    };
  });

  const donutPct = hsReal ?? Math.max(4, pctLogros);
  const donutP2 = Math.min(100, donutPct + (wrValo != null ? Math.round((100 - donutPct) * (wrValo / 100)) : 28));

  const datos: DatosTarjetaTrack = {
    esReal: true,
    fuenteTag: `Datos reales · VALORANT (${fuente})`,
    avatar: v.icono || VANTS_LOGO_PNG,
    nombre: v.riot || user?.nickname || "Jugador VANTS",
    subtitulo: `VALORANT · ${region}${v.tier ? " · " + v.tier : ""}`,
    tab1Label: "General",
    tab2Label: "Temporada actual",
    kpis: [
      ["Rango", v.tier || "Sin rango"],
      [kdReal ? "K/D" : "RR", kdReal || (v.rr != null ? `${v.rr} RR` : "—")],
      [hsReal != null ? "HS" : "Pico", hsReal != null ? `${hsReal}%` : (v.pico || v.tier || "—")],
      ["Logros", `${v.logros.conseguidos}/${v.logros.total}`],
    ],
    donutTitulo: hsReal != null ? "Precisión · VALORANT" : "Progreso · Logros VALORANT",
    donutBg: `conic-gradient(#3ddc84 0 ${donutPct}%, #f2f2f2 ${donutPct}% ${donutP2}%, var(--rojo) ${donutP2}%)`,
    leyenda: hsReal != null
      ? [
          ["#3ddc84", `${hsReal}% headshot`],
          ["#f2f2f2", `${wrValo ?? 50}% victorias`],
          ["var(--rojo)", `${v.logros.conseguidos}/${v.logros.total} logros`],
        ]
      : [
          ["#3ddc84", `${v.logros.conseguidos} logros conseguidos`],
          ["#f2f2f2", `${Math.max(0, v.logros.total - v.logros.conseguidos)} por desbloquear`],
          ["var(--rojo)", `Fuente: ${fuente}`],
        ],
    resumen: nPart > 0
      ? [
          [String(nPart), "Últimas"],
          [wrValo != null ? `${wrValo}%` : "—", "Winrate"],
          [kdReal || "—", "K/D"],
          [acsProm ? String(acsProm) : "—", "ACS medio"],
        ]
      : [
          [v.tier || "—", "Rango actual"],
          [`${v.logros.conseguidos}/${v.logros.total}`, "Logros"],
          [region, "Región"],
          [fuente, "Fuente"],
        ],
    resumenPct: wrValo ?? Math.max(8, pctLogros),
    partidas: filas,
    mensajeVacio: `Cuenta ${v.riot || "VALORANT"} sincronizada con ${fuente} (Rango: ${v.tier || "Sin rango"}). Para refrescar tu rango usa /stats general en el Discord de VANTS.`,
  };
  return <VistaTarjeta datos={datos} autenticado tab={tab} onTab={onTab} />;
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
