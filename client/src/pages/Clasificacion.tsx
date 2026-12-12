import { useMemo, useState } from "react";
import { Ico } from "@/components/Ico";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { useAuth } from "@/lib/auth";
import { AvatarImg } from "@/components/ui-vants";
import { pngInsignia, useCatalogoInsignias } from "@/components/Insignia3D";
import { useMisInsignias } from "./Membresias";
import type { FilaFaceit, FilaXp } from "./Vants";
import type { LogroCat } from "./Juegos";
import "./perfil-ficha.css";

/**
 * Clasificación y logros (diseño «Leaderboards»): resumen de logros del jugador,
 * insignias conseguidas, últimos logros y la clasificación de la comunidad VANTS.
 * Solo datos reales: cada tabla muestra las columnas que de verdad existen.
 */

type FilaValo = { pid: string; nick: string; avatar: string | null; tier: string | null; icono: string | null; region: string | null; tier_id: number };
type Estado = { conseguidos: Record<string, string>; valorant: { conseguidos: number; total: number }; faceit: { conseguidos: number; total: number } };

const TABLAS = [
  { k: "valorant", t: "VALORANT" },
  { k: "faceit", t: "FACEIT CS2" },
  { k: "xp", t: "XP VANTS" },
] as const;
type Tabla = (typeof TABLAS)[number]["k"];
const GRUPOS: { t: string; ico: string; j: "valorant" | "faceit"; cats: string[] | null; color: string }[] = [
  { t: "Rango y competitivo", ico: "m-stats", j: "valorant", cats: ["Rango", "Competitivo", "Cuenta"], color: "cian" },
  { t: "Combate", ico: "m-jugar", j: "valorant", cats: ["Totales", "Partida", "Rendimiento"], color: "morado" },
  { t: "Agentes y mapas", ico: "m-equipo", j: "valorant", cats: ["Agentes", "Mapas"], color: "rojo" },
  { t: "FACEIT CS2", ico: "m-juego", j: "faceit", cats: null, color: "oro" },
];
const num = (v: number | null | undefined, dec = 0, suf = "") =>
  v == null || Number.isNaN(v) ? "—" : v.toLocaleString("es-VE", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;

type Fila = { pos: number; pid?: string | null; nick: string; avatar?: string | null; sub: string; cols: (string | number)[]; icono?: string | null };

export default function Clasificacion() {
  const { status } = useAuth();
  const dentro = status === "autenticado";
  const [tabla, setTabla] = useState<Tabla>("valorant");
  const rk = useApi<{ faceit: FilaFaceit[]; xp: FilaXp[] }>("/int/ranking");
  const rv = useApi<{ jugadores: FilaValo[] }>("/int/valorant/ranking");
  const cat = useApi<{ logros: LogroCat[] }>("/int/logros/catalogo");
  const est = useApi<Estado>(dentro ? "/int/logros/estado" : null, { auth: true });
  const mias = useMisInsignias();
  const catIns = useCatalogoInsignias();
  const yo = mias.data?.pid || null;

  // Logros: progreso por grupo, total y últimos conseguidos.
  const logros = cat.data?.logros || [];
  const ok = est.data?.conseguidos || {};
  const total = logros.length;
  const hechos = logros.filter((l) => ok[l.c]).length;
  const grupos = GRUPOS.map((g) => {
    const ls = logros.filter((l) => l.j === g.j && (!g.cats || g.cats.includes(l.cat)));
    const h = ls.filter((l) => ok[l.c]).length;
    return { ...g, h, n: ls.length, p: ls.length ? (h / ls.length) * 100 : 0 };
  });
  const recientes = useMemo(() => {
    const porCode = new Map(logros.map((l) => [l.c, l]));
    return Object.entries(ok).sort((a, b) => b[1].localeCompare(a[1])).map(([c, f]) => ({ l: porCode.get(c), f })).filter((x) => x.l).slice(0, 3);
  }, [logros, ok]);
  const insignias = useMemo(() => {
    const porCode = new Map((catIns.data?.catalogo || []).map((i) => [i.code, i]));
    return (mias.data?.insignias || []).filter((e) => e.ok).map((e) => porCode.get(e.code)).filter(Boolean).slice(0, 6) as { code: string; nombre: string }[];
  }, [catIns.data, mias.data]);
  const nIns = (mias.data?.insignias || []).filter((e) => e.ok).length;
  const pctTotal = total ? (hechos / total) * 100 : null;

  // Clasificación: columnas reales de cada tabla.
  const cab: string[] = tabla === "valorant" ? ["Rango", "Región"] : tabla === "faceit" ? ["ELO", "Nivel", "% Victorias", "K/D", "Partidas"] : ["XP"];
  const filas: Fila[] = tabla === "valorant"
    ? (rv.data?.jugadores || []).map((f, i) => ({ pos: i + 1, pid: f.pid, nick: f.nick, avatar: f.avatar, sub: f.tier || "—", icono: f.icono, cols: [f.tier || "—", f.region ? f.region.toUpperCase() : "—"] }))
    : tabla === "faceit"
      ? (rk.data?.faceit || []).map((f) => ({ pos: f.pos, pid: f.pid, nick: f.vants || f.nick, avatar: f.avatar, sub: f.nivel ? `Nivel ${f.nivel}` : "FACEIT", cols: [num(f.elo), num(f.nivel), num(f.winrate, 0, "%"), num(f.kd, 2), num(f.partidas)] }))
      : (rk.data?.xp || []).map((f) => ({ pos: f.pos, pid: f.pid, nick: f.nick, avatar: f.avatar, sub: f.fundador ? "Fundador" : "Jugador VANTS", cols: [num(f.xp) + " XP"] }));
  const cargandoTabla = tabla === "valorant" ? rv.isLoading : rk.isLoading;
  const podio = filas.slice(0, 3);
  const propia = yo ? filas.find((f) => f.pid === yo) : undefined;
  const visibles = filas.slice(0, 25);
  const fueraDeLista = propia && propia.pos > 25;
  const principal = (f: Fila) => (tabla === "valorant" ? f.sub : String(f.cols[0]));

  return (
    <div className="wrap pn-wrap pt-8 pb-16 cl" data-testid="clasificacion">
      <nav className="hp-modos" aria-label="Secciones">
        <span className="hp-modo on" aria-current="page">Clasificación</span>
        <Link href="/logros" className="hp-modo">Logros</Link>
        <Link href="/insignias" className="hp-modo">Insignias</Link>
        <Link href="/rankeds" className="hp-modo">Rankeds</Link>
      </nav>

      <div className="cl-grid">
        {/* Logros */}
        <div className="cl-izq">
          <h2 className="cl-h">Resumen de logros</h2>
          <section className="pn-caja cl-progreso">
            {dentro ? (
              <>
                <div className="cl-progreso-top">
                  <svg viewBox="0 0 120 120" className="cl-anillo" aria-hidden>
                    <circle cx="60" cy="60" r="50" className="hp-anillo-fondo" />
                    {pctTotal ? <circle cx="60" cy="60" r="50" className="hp-anillo-valor" stroke="#2ee6d6" strokeDasharray={`${2 * Math.PI * 50 * (pctTotal / 100)} 999`} transform="rotate(-90 60 60)" /> : null}
                    <text x="60" y="67" textAnchor="middle" className="cl-anillo-v">{pctTotal == null ? "—" : num(pctTotal, pctTotal < 10 ? 1 : 0, "%")}</text>
                  </svg>
                  <div>
                    <small className="cl-mini">Progreso de logros</small>
                    <b className="cl-cifra num"><span>{num(hechos)}</span> / {num(total)}</b>
                    <small className="cl-mini">VALORANT {num(est.data?.valorant.conseguidos)} · FACEIT {num(est.data?.faceit.conseguidos)}</small>
                  </div>
                </div>
                <ul className="cl-barras">
                  {grupos.map((g) => (
                    <li key={g.t} title={`${g.h} de ${g.n}`}>
                      <span className="pn-mask" style={{ ["--ico" as string]: `url(/iconos-vp/${g.ico}.webp)` }} aria-hidden />
                      <span className="cl-barra-t">{g.t}</span>
                      <span className="cl-barra"><span className={g.color} style={{ width: Math.max(g.p, g.h ? 2 : 0) + "%" }} /></span>
                      <b className={"num " + g.color}>{num(g.p, g.p > 0 && g.p < 10 ? 1 : 0, "%")}</b>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="pn-vacio">Inicia sesión para ver tu progreso: hay {num(total || 1000)} logros de VALORANT y FACEIT CS2 que se desbloquean solos con tus partidas.</p>
            )}
          </section>

          <section className="pn-caja">
            <h3 className="cl-h3">Insignias conseguidas <small>{dentro ? num(nIns) : ""}</small></h3>
            {insignias.length ? (
              <div className="cl-insignias">
                {insignias.map((i) => (
                  <Link key={i.code} href="/insignias" className="cl-insignia" title={i.nombre}>
                    <img src={pngInsignia(i.code, 128)} alt="" loading="lazy" />
                    <span>{i.nombre}</span>
                  </Link>
                ))}
              </div>
            ) : dentro && (catIns.isLoading || mias.isLoading) ? <p className="pn-vacio">Cargando…</p> : <p className="pn-vacio">{dentro ? "Todavía no tienes insignias." : "—"} <Link href="/insignias">Ver todas →</Link></p>}
          </section>

          <section className="pn-caja">
            <h3 className="cl-h3">Últimos logros <Link href="/logros">Ver todos →</Link></h3>
            {recientes.length ? (
              <ul className="cl-recientes">
                {recientes.map(({ l, f }) => (
                  <li key={l!.c}>
                    <img src={`/iconos/${l!.j === "faceit" ? "copa-laurel" : "k-mira"}.webp`} alt="" />
                    <div><b>{l!.n}</b><small>{l!.j === "faceit" ? "FACEIT CS2" : "VALORANT"} · {new Date(/[TZ]/.test(f) ? f : f.replace(" ", "T") + "Z").toLocaleDateString("es-VE", { day: "numeric", month: "short", year: "numeric" })}</small></div>
                  </li>
                ))}
              </ul>
            ) : dentro && (est.isLoading || cat.isLoading) ? <p className="pn-vacio">Cargando…</p> : <p className="pn-vacio">{dentro ? "Aún no has conseguido logros. Se desbloquean solos al conectar Riot o FACEIT." : "—"}</p>}
          </section>
        </div>

        {/* Clasificación */}
        <div className="cl-der">
          <div className="cl-der-cab">
            <h2 className="cl-h">Clasificación de la comunidad</h2>
            <div className="cl-tablas" role="tablist">
              {TABLAS.map((t) => (
                <button key={t.k} type="button" role="tab" aria-selected={tabla === t.k} className={"cl-tabla-btn" + (tabla === t.k ? " on" : "")} onClick={() => setTabla(t.k)} data-testid={"tabla-" + t.k}>{t.t}</button>
              ))}
            </div>
          </div>
          <section className="pn-caja cl-ranking">
            {podio.length > 0 && (
              <div className="cl-podio">
                {[podio[1], podio[0], podio[2]].map((f, i) => f && (
                  <Link key={f.pos} href={f.pid ? `/u/${f.pid}` : "#"} className={"cl-podio-c p" + f.pos + (i === 1 ? " centro" : "")} data-testid="podio">
                    <span className="cl-podio-av"><AvatarImg src={f.avatar} name={f.nick} size={58} shape="round" /><i>#{f.pos}</i></span>
                    <span className="cl-podio-txt"><b>{f.nick}</b><small>{f.sub}</small><strong className="num">{principal(f)}</strong></span>
                    {f.icono ? <img className="cl-podio-ico" src={f.icono} alt="" /> : <img className="cl-podio-ico" src={`/iconos/${f.pos === 1 ? "corona" : "copa-plata"}.webp`} alt="" />}
                  </Link>
                ))}
              </div>
            )}
            {cargandoTabla ? <p className="pn-vacio">Cargando clasificación…</p> : !filas.length ? <p className="pn-vacio">Todavía no hay jugadores en esta clasificación.</p> : (
              <div className="cl-tabla-wrap">
                <table className="cl-tabla">
                  <thead><tr><th>Pos.</th><th>Jugador</th>{cab.map((c) => <th key={c} className="d">{c}</th>)}</tr></thead>
                  <tbody>
                    {visibles.map((f) => <FilaTabla key={f.pos + f.nick} f={f} yo={f.pid === yo} />)}
                    {fueraDeLista && propia && <><tr className="cl-sep"><td colSpan={2 + cab.length}>⋯</td></tr><FilaTabla f={propia} yo /></>}
                  </tbody>
                </table>
              </div>
            )}
            <p className="cl-nota">
              {tabla === "valorant" ? "Rango competitivo de los jugadores VANTS que lo comparten en Discord (VALOTRACKER)." : tabla === "faceit" ? "Jugadores VANTS con FACEIT vinculado, por ELO." : "Experiencia ganada en VANTS (torneos, rankeds y actividad)."}
              {dentro && !propia && !cargandoTabla && filas.length > 0 && <> Aún no apareces en esta tabla.</>}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function FilaTabla({ f, yo }: { f: Fila; yo: boolean }) {
  return (
    <tr className={(yo ? "yo " : "") + (f.pos <= 3 ? "top p" + f.pos : "")} data-testid="clasificacion-fila">
      <td className="cl-pos num">#{f.pos}</td>
      <td>
        <span className="cl-jugador">
          <AvatarImg src={f.avatar} name={f.nick} size={34} shape="round" />
          <span>{f.pid ? <Link href={`/u/${f.pid}`}>{f.nick}</Link> : <b>{f.nick}</b>}<small>{f.sub}</small></span>
        </span>
      </td>
      {f.cols.map((c, i) => (
        <td key={i} className="d num">{i === 0 && f.icono ? <span className="cl-rango"><img src={f.icono} alt="" />{c}</span> : c}</td>
      ))}
    </tr>
  );
}
