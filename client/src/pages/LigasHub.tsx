import { useMemo, useState } from "react";
import { Ico } from "@/components/Ico";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { pub, type Paged, type Tournament, type Match } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { obtenerArtePorJuego } from "@/lib/juegoArte";
import { ImagenPixelReveal } from "@/components/ImagenPixelReveal";
import { JuegoShaderFondo } from "@/components/JuegoShaderFondo";
import { useMisInscripciones, type FilaFaceit } from "./Vants";
import { useMisInsignias } from "./Membresias";
import { NivelFaceit } from "./PerfilFaceit";
import "./ligas-hub.css";

/**
 * Cabecera de /ligas con el diseño «Leagues & Tournaments»: clasificación de la
 * liga (calculada con los resultados oficiales y los equipos inscritos), tu
 * división, la liga con inscripción abierta y la actividad reciente.
 */

type Juego = "valorant" | "cs2" | "fortnite";
type TorneoDet = Tournament & { participantes?: { name: string; tag: string | null }[] };
type FilaValo = { pid: string; nick: string; avatar: string | null; tier: string | null; icono: string | null; region: string | null; tier_id: number | null };
export type Fila = { nombre: string; tag: string | null; pl: number; v: number; d: number; pts: number; forma: ("V" | "D" | "E")[] };

const SECCIONES = [
  { to: "/ligas", t: "Ligas" },
  { to: "/torneos", t: "Torneos" },
  { to: "/clasificacion", t: "Clasificación" },
  { to: "/mi-equipo", t: "Mi equipo" },
  { to: "/resultados", t: "Historial" },
];
const JUEGOS: { v: Juego; t: string }[] = [
  { v: "valorant", t: "VALORANT" },
  { v: "cs2", t: "CS2" },
  { v: "fortnite", t: "FORTNITE" },
];
const TIER_URL = (id: number) => `https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04/${id}/largeicon.png`;
const DIVISIONES = ["Hierro", "Bronce", "Plata", "Oro", "Platino", "Diamante", "Ascendente", "Inmortal", "Radiante"];
/** Primer tier de cada división en valorant-api (Hierro 1 = 3 … Radiante = 27). */
const PRIMER_TIER = [3, 6, 9, 12, 15, 18, 21, 24, 27];
/** ELO mínimo de cada nivel de FACEIT (1 a 10). */
const ELO_NIVEL = [100, 501, 751, 901, 1051, 1201, 1351, 1531, 1751, 2001];
const norm = (s?: string | null) => (s || "").trim().toLowerCase();
const diaHora = (iso: string | null) => (iso ? new Date(iso).toLocaleString("es-VE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Hora por anunciar");

export function tabla(partidos: Match[], inscritos: { name: string; tag: string | null }[]): Fila[] {
  const m = new Map<string, Fila>();
  const fila = (nombre: string, tag: string | null = null) => {
    const k = norm(nombre);
    if (!m.has(k)) m.set(k, { nombre, tag, pl: 0, v: 0, d: 0, pts: 0, forma: [] });
    return m.get(k)!;
  };
  for (const x of inscritos) fila(x.name, x.tag);
  const orden = partidos.filter((p) => p.score && p.estado === "finished")
    .sort((a, b) => (a.empieza_at ? new Date(a.empieza_at).getTime() : 0) - (b.empieza_at ? new Date(b.empieza_at).getTime() : 0));
  for (const p of orden) {
    const A = fila(p.equipos.a), B = fila(p.equipos.b);
    const sa = p.score!.a, sb = p.score!.b;
    A.pl++; B.pl++;
    if (sa === sb) { A.pts++; B.pts++; A.forma.push("E"); B.forma.push("E"); }
    else { const [g, q] = sa > sb ? [A, B] : [B, A]; g.v++; g.pts += 3; q.d++; g.forma.push("V"); q.forma.push("D"); }
  }
  return Array.from(m.values()).sort((a, b) => b.pts - a.pts || (b.v - b.d) - (a.v - a.d) || b.v - a.v || a.nombre.localeCompare(b.nombre));
}

function Division({ juego }: { juego: Juego }) {
  const { status } = useAuth();
  const yo = useMisInsignias();
  const pid = yo.data?.pid || null;
  const valo = useApi<{ jugadores: FilaValo[] }>(juego === "valorant" ? "/int/valorant/ranking" : null);
  const fx = useApi<{ faceit: FilaFaceit[] }>(juego === "cs2" ? "/int/ranking" : null);
  if (status !== "autenticado") return <p className="lg-vacio">Inicia sesión para ver tu división.</p>;
  if (yo.isLoading || valo.isLoading || fx.isLoading) return <p className="lg-vacio">Cargando…</p>;

  if (juego === "valorant") {
    const f = (valo.data?.jugadores || []).find((j) => j.pid === pid);
    if (!f || !f.tier_id) return <p className="lg-vacio">Aún no tenemos tu rango de VALORANT. <Link href="/riot">Conecta tu cuenta de Riot →</Link></p>;
    const grupo = Math.max(0, PRIMER_TIER.filter((t) => t <= f.tier_id!).length - 1);
    const desde = Math.min(Math.max(0, grupo - 2), DIVISIONES.length - 4);
    return (
      <>
        <div className="lg-div-top">
          <img src={f.icono || TIER_URL(f.tier_id)} alt="" className="lg-div-ico" />
          <div><small>Tu división</small><b>{f.tier || DIVISIONES[grupo]}</b><span>Rango competitivo en VALORANT{f.region ? ` · ${f.region.toUpperCase()}` : ""}</span></div>
        </div>
        <small className="lg-mini-t">Escalera de divisiones</small>
        <ol className="lg-escalera">
          {DIVISIONES.slice(desde, desde + 4).map((d, i) => (
            <li key={d} className={desde + i === grupo ? "on" : ""}><img src={TIER_URL(PRIMER_TIER[desde + i])} alt="" /><span>{d}</span></li>
          ))}
        </ol>
      </>
    );
  }

  if (juego === "fortnite") {
    return (
      <div className="grid gap-3">
        <p className="lg-vacio">
          Las divisiones de <b>Fortnite</b> se calculan con tus puntos en copas y torneos Zero Build / Build del circuito VANTS Temporada 4.
        </p>
        <Link href="/torneos?juego=fortnite" className="link-arrow small">
          Explorar torneos de Fortnite →
        </Link>
      </div>
    );
  }

  const f = (fx.data?.faceit || []).find((j) => j.pid === pid);
  if (!f || !f.nivel) return <p className="lg-vacio">Aún no tenemos tu nivel de FACEIT. <Link href="/perfil/cuentas">Vincula FACEIT →</Link></p>;
  const n = f.nivel, elo = f.elo ?? null;
  const min = ELO_NIVEL[n - 1], max = n < 10 ? ELO_NIVEL[n] : null;
  const pct = elo !== null && max ? Math.max(0, Math.min(100, ((elo - min) / (max - min)) * 100)) : 100;
  const desde = Math.min(Math.max(1, n - 2), 7);
  return (
    <>
      <div className="lg-div-top">
        <span className="lg-div-ico"><NivelFaceit n={n} size={72} /></span>
        <div className="lg-div-txt">
          <small>Tu división</small>
          <b>Nivel {n} <em>{elo !== null ? (max ? `${elo} / ${max} ELO` : `${elo} ELO`) : ""}</em></b>
          <span className="lg-barra"><i style={{ width: pct + "%" }} /></span>
        </div>
      </div>
      <small className="lg-mini-t">Escalera de niveles FACEIT</small>
      <ol className="lg-escalera">
        {[desde, desde + 1, desde + 2, desde + 3].map((x) => <li key={x} className={x === n ? "on" : ""}><NivelFaceit n={x} size={38} /><span>Nivel {x}</span></li>)}
      </ol>
    </>
  );
}

export function LigasHub() {
  const [juego, setJuego] = useState<Juego>("valorant");
  const arteLiga = obtenerArtePorJuego(juego, "league");
  const prox = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=upcoming&pag=1&porPagina=100");
  const curso = useApi<{ data: Paged<Tournament> }>("/api/tournaments?estado=ongoing&pag=1&porPagina=100");
  const fin = useApi<{ data: Paged<Match> }>(`/api/matches?estado=finished&pag=1&porPagina=100&juego=${juego}`);
  const sig = useApi<{ data: Paged<Match> }>(`/api/matches?estado=upcoming&pag=1&porPagina=5&juego=${juego}`);
  const vivo = useApi<{ data: Paged<Match> }>(`/api/matches?estado=live&pag=1&porPagina=5&juego=${juego}`, { refetchMs: 30_000 });
  const ins = useMisInscripciones();

  const activas = [...(curso.data?.data?.items || []), ...(prox.data?.data?.items || [])].filter((t) => !t.is_demo && t.game?.slug === juego);
  const liga = activas[0] || null;
  const det = useApi<{ data: TorneoDet }>(liga ? "/api/tournaments/" + liga.slug : null);
  const participantes = det.data?.data?.participantes || [];
  const partidos = (fin.data?.data?.items || []).filter((m) => !m.is_demo);
  const filas = useMemo(() => tabla(partidos, participantes), [partidos, participantes]);
  const siguiente = [...(vivo.data?.data?.items || []), ...(sig.data?.data?.items || [])].find((m) => !m.is_demo) || null;
  const recientes = partidos.slice().sort((a, b) => (b.empieza_at ? new Date(b.empieza_at).getTime() : 0) - (a.empieza_at ? new Date(a.empieza_at).getTime() : 0)).slice(0, 3);
  const inscrito = liga && (ins.data?.inscripciones || []).some((x) => x.slug === liga.slug && x.status !== "rechazado");
  const nombreJuego = JUEGOS.find((j) => j.v === juego)!.t;

  return (
    <section className="lg wrap" data-testid="ligas-hub">
      <nav className="lg-secciones" aria-label="Secciones de ligas">
        {SECCIONES.map((s) => <Link key={s.to} href={s.to} className={"lg-sec" + (s.to === "/ligas" ? " on" : "")} aria-current={s.to === "/ligas" ? "page" : undefined}>{s.t}</Link>)}
      </nav>

      <div className="lg-cab">
        <h1 className="lg-h1"><Ico n="t-ligas" className="vi-titulo" />Ligas y torneos</h1>
        <span className="lg-chip">Circuito VANTS · {nombreJuego}</span>
        <div className="lg-juegos" role="tablist" aria-label="Juego">
          {JUEGOS.map((j) => <button key={j.v} type="button" role="tab" aria-selected={juego === j.v} className={"lg-juego" + (juego === j.v ? " on" : "")} onClick={() => setJuego(j.v)} data-testid={"liga-" + j.v}>{j.t}</button>)}
        </div>
      </div>

      <div className="lg-grid">
        <div className="lg-izq">
          <section
            className="lg-caja lg-tabla-caja"
            data-juego-arte={arteLiga.tema.slug}
            style={{ borderColor: arteLiga.tema.accentBorder }}
          >
            <JuegoShaderFondo juego={juego} opacity={0.55} />
            <ImagenPixelReveal
              key={arteLiga.src}
              src={pub(arteLiga.src)}
              alt={arteLiga.alt}
              objectPosition={arteLiga.objectPosition}
              gridSize={18}
              duration={0.95}
              direction="left"
              className="lg-arte !absolute"
            />
            <div className="lg-tabla-scrim" aria-hidden="true" />
            <h2 className="lg-h2">Clasificación de la liga <span>({liga ? liga.nombre : nombreJuego})</span></h2>
            {fin.isLoading || det.isLoading ? <p className="lg-vacio">Cargando…</p> : filas.length ? (
              <div className="lg-tabla-wrap">
                <table className="lg-tabla">
                  <thead><tr><th>Pos.</th><th>Equipo</th><th className="d">PJ</th><th className="d">V - D</th><th className="d">Pts</th><th>Racha</th></tr></thead>
                  <tbody>
                    {filas.slice(0, 8).map((f, i) => (
                      <tr key={f.nombre} className={i < 3 && f.pl > 0 ? "p" + (i + 1) : ""} data-testid="fila-liga">
                        <td className="lg-pos">{String(i + 1).padStart(2, "0")}</td>
                        <td className="lg-equipo"><b>{f.nombre}</b>{f.tag ? <small>{f.tag}</small> : null}</td>
                        <td className="d">{f.pl}</td>
                        <td className="d">{f.v} - {f.d}</td>
                        <td className="d lg-pts">{f.pts}</td>
                        <td>{f.forma.length ? <span className="lg-forma">{f.forma.slice(-5).map((r, k) => <i key={k} className={r}>{r}</i>)}</span> : <span className="lg-sin">Sin partidas</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="lg-vacio">Todavía no hay equipos en la liga de {nombreJuego}. La tabla se llena con los equipos inscritos y los resultados oficiales.</p>}
            <p className="lg-nota">3 puntos por victoria y 1 por empate, con los resultados que registra la organización.</p>
          </section>

          <div className="lg-dos">
            <section className="lg-caja">
              <h2 className="lg-h2">Divisiones y rango</h2>
              <Division juego={juego} />
            </section>

            <section className="lg-caja lg-cola">
              <h2 className="lg-h2">Liga activa</h2>
              {prox.isLoading || curso.isLoading ? <p className="lg-vacio">Cargando…</p> : liga ? (
                <>
                  <div className="lg-cola-datos">
                    <div><small>Liga</small><b>{liga.nombre}</b></div>
                    <div><small>Formato</small><b>{liga.formato || "Por anunciar"}</b></div>
                    <div><small>Equipos</small><b>{participantes.length}{liga.max_teams ? ` / ${liga.max_teams}` : ""}</b></div>
                    <div><small>Estado</small><b className={"lg-estado " + liga.estado}>{liga.estado === "upcoming" ? "Inscripción abierta" : "En curso"}</b></div>
                  </div>
                  <Link href={"/torneos/" + liga.slug} className="lg-cta" data-testid="cta-liga">
                    <b><Ico n="espadas" className="vi-btn" />{inscrito ? "Ver mi inscripción" : liga.estado === "upcoming" ? "Unirme a la liga" : "Ver la liga"}</b>
                    <span>{nombreJuego}{liga.region ? ` · ${liga.region}` : ""}{liga.fee ? "" : " · Inscripción gratis"}</span>
                  </Link>
                </>
              ) : <p className="lg-vacio">No hay ninguna liga de {nombreJuego} abierta ahora mismo. <Link href="/torneos/crear">Crea tu torneo →</Link></p>}
            </section>
          </div>
        </div>

        <aside className="lg-caja lg-actividad">
          <h2 className="lg-h2">Detalles y actividad reciente</h2>
          <div className="lg-prox">
            <small>{siguiente?.estado === "live" ? "En vivo" : "Próximo partido"}</small>
            {siguiente ? (
              <>
                <div className="lg-prox-vs"><b>{siguiente.equipos.a}</b><span>{siguiente.score && siguiente.estado === "live" ? `${siguiente.score.a} : ${siguiente.score.b}` : "vs"}</span><b>{siguiente.equipos.b}</b></div>
                <em>{diaHora(siguiente.empieza_at)}{siguiente.best_of ? ` · BO${siguiente.best_of}` : ""}</em>
              </>
            ) : <p className="lg-vacio">Sin partidos programados. Aparecen en cuanto se genera el bracket.</p>}
          </div>
          {recientes.length ? (
            <ul className="lg-recientes">
              {recientes.map((m, i) => {
                const ga = m.score!.a > m.score!.b, emp = m.score!.a === m.score!.b;
                return (
                  <li key={i} className={emp ? "e" : "v"} data-testid="resultado-liga">
                    <small>Finalizado · {diaHora(m.empieza_at)}</small>
                    <b className="lg-marc">{m.score!.a} : {m.score!.b}</b>
                    <span><em className={ga ? "g" : ""}>{m.equipos.a}</em> vs <em className={!ga && !emp ? "g" : ""}>{m.equipos.b}</em></span>
                    {m.tournament_slug && <Link href={"/torneos/" + m.tournament_slug}>Ver torneo →</Link>}
                  </li>
                );
              })}
            </ul>
          ) : <p className="lg-vacio lg-pad">Todavía no hay resultados oficiales de {nombreJuego}.</p>}
        </aside>
      </div>
    </section>
  );
}
