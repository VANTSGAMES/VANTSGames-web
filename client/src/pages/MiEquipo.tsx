import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { type Match, type Team } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { gameLabel } from "@/lib/format";
import { AvatarImg } from "@/components/ui-vants";
import { NivelFaceit } from "./PerfilFaceit";
import { useMisEquipos, useMisInscripciones, MisEquiposPanel, type MiEquipo as Equipo } from "./Vants";
import "./mi-equipo.css";

/**
 * /mi-equipo con el diseño «My Team»: plantilla, porcentaje de victorias,
 * estadísticas y partidas del equipo. Solo datos reales del sistema de equipos.
 */

type MiembroVants = { nick: string; rol: string; nivel: number | null; elo: number | null; slug: string | null; pid?: string | null; avatar?: string | null };

const SECCIONES = [
  { to: "/mi-equipo", t: "Plantilla" },
  { to: "/equipos", t: "Equipos" },
  { to: "/torneos", t: "Torneos" },
  { to: "/mi-calendario", t: "Mis eventos" },
];
const norm = (s?: string | null) => (s || "").trim().toLowerCase();
const fechaCorta = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("es-VE", { day: "numeric", month: "short", year: "numeric" }).replace(".", "") : "Fecha por anunciar");

/** Resultado de una partida desde el punto de vista del equipo. */
function resultado(m: Match, e: Equipo) {
  const nombres = [norm(e.nombre), norm(e.tag)];
  const soyA = nombres.includes(norm(m.equipos.a));
  const soyB = !soyA && nombres.includes(norm(m.equipos.b));
  if (!soyA && !soyB) return null;
  const rival = soyA ? m.equipos.b : m.equipos.a;
  if (!m.score || m.estado !== "finished") return { rival, nuestro: null, suyo: null, gano: null as boolean | null };
  const nuestro = soyA ? m.score.a : m.score.b, suyo = soyA ? m.score.b : m.score.a;
  return { rival, nuestro, suyo, gano: nuestro === suyo ? null : nuestro > suyo };
}

function Linea({ serie }: { serie: number[] }) {
  if (serie.length < 2) return null;
  const w = 220, h = 70;
  const pts = serie.map((v, i) => `${(i / (serie.length - 1)) * w},${h - (v / 100) * (h - 8) - 4}`).join(" ");
  return (
    <svg className="me-linea" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden>
      <defs><linearGradient id="me-relleno" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2ee6d6" stopOpacity="0.35" /><stop offset="1" stopColor="#2ee6d6" stopOpacity="0" /></linearGradient></defs>
      <polygon points={`0,${h} ${pts} ${w},${h}`} fill="url(#me-relleno)" />
      <polyline points={pts} fill="none" stroke="#2ee6d6" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

function PanelEquipo({ e }: { e: Equipo }) {
  const [gestion, setGestion] = useState(false);
  const vq = useApi<{ vants: boolean; miembros: MiembroVants[] }>("/int/equipos/" + e.slug);
  const tq = useApi<{ data: Team }>("/api/teams/" + e.slug);
  const ins = useMisInscripciones();
  const extra = new Map<string, MiembroVants>();
  for (const m of vq.data?.miembros || []) extra.set(norm(m.nick), m);

  const partidas = (tq.data?.data?.partidas || []).filter((m) => !m.is_demo)
    .map((m) => ({ m, r: resultado(m, e) }))
    .filter((x): x is { m: Match; r: NonNullable<ReturnType<typeof resultado>> } => !!x.r)
    .sort((a, b) => (b.m.empieza_at ? new Date(b.m.empieza_at).getTime() : 0) - (a.m.empieza_at ? new Date(a.m.empieza_at).getTime() : 0));
  const jugadas = partidas.filter((x) => x.r.gano !== null);
  const v = jugadas.filter((x) => x.r.gano).length, d = jugadas.length - v;
  const wr = jugadas.length ? Math.round((v / jugadas.length) * 1000) / 10 : null;
  const serie: number[] = [];
  jugadas.slice().reverse().reduce((acc, x, i) => { const g = acc + (x.r.gano ? 1 : 0); serie.push((g / (i + 1)) * 100); return g; }, 0);

  const niveles = e.miembros.map((m) => extra.get(norm(m.nick))?.nivel).filter((n): n is number => typeof n === "number");
  const elos = e.miembros.map((m) => extra.get(norm(m.nick))?.elo).filter((n): n is number => typeof n === "number");
  const eloMedio = elos.length ? Math.round(elos.reduce((a, b) => a + b, 0) / elos.length) : null;
  const nivelMedio = niveles.length ? Math.round(niveles.reduce((a, b) => a + b, 0) / niveles.length) : null;
  const misIns = (ins.data?.inscripciones || []).filter((x) => (e.tag && norm(x.tag) === norm(e.tag)) || norm(x.name) === norm(e.nombre));
  const activas = misIns.filter((x) => x.status !== "rechazado" && x.estado !== "finished" && x.estado !== "archive");

  return (
    <>
      <div className="me-cab">
        <h1 className="me-h1">Mi equipo</h1>
        <span className="me-chip">Equipo: <b>{e.nombre}</b>{e.tag ? ` [${e.tag}]` : ""} · {gameLabel(e.juego) || "—"}{e.region ? ` · ${e.region}` : ""}</span>
      </div>

      <div className="me-grid">
        <div className="me-izq">
          <section className="me-caja me-plantilla">
            <div className="me-plantilla-in">
              <h2 className="me-h2">Plantilla</h2>
              <ul className="me-jugadores">
                {e.miembros.map((m) => {
                  const x = extra.get(norm(m.nick));
                  const cap = m.rol === "capitan";
                  const cuerpo = (
                    <>
                      <AvatarImg src={x?.avatar || null} name={m.nick} size={56} />
                      <div className="me-jug-txt">
                        <b><small>{e.tag || ""}</small> {m.nick}</b>
                        <span>{cap ? "Capitán" : "Jugador"}{x?.elo ? ` · ${x.elo} ELO` : ""}</span>
                      </div>
                      {m.yo ? <i className="me-badge tu">Tú</i> : cap ? <i className="me-badge cap">Capitán</i> : null}
                      {x?.nivel ? <span className="me-nivel"><NivelFaceit n={x.nivel} size={26} /></span> : null}
                    </>
                  );
                  return (
                    <li key={m.nick + m.unido} className={"me-jug" + (m.yo ? " yo" : cap ? " cap" : "")} data-testid="miembro">
                      {x?.pid ? <Link href={"/u/" + x.pid} className="me-jug-in">{cuerpo}</Link> : <div className="me-jug-in">{cuerpo}</div>}
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="me-escudo-col">
              <div className="me-escudo">
                {e.logo_url ? <img src={e.logo_url} alt={"Escudo de " + e.nombre} /> : <span>{(e.tag || e.nombre).slice(0, 4).toUpperCase()}</span>}
              </div>
              <Linea serie={serie} />
              <small className="me-wr">{wr !== null ? `Victorias del equipo (${wr.toLocaleString("es-VE")} %)` : "Sin partidas oficiales todavía"}</small>
            </div>
          </section>

          <section className="me-caja">
            <h2 className="me-h2">Estadísticas y gestión</h2>
            <div className="me-ops">
              <div className="me-op">
                <img src="/iconos-vp/b-escudo.webp" alt="" aria-hidden />
                <div><b>Nivel del equipo</b><span>{nivelMedio ? `FACEIT ${nivelMedio}${eloMedio ? ` · ${eloMedio} ELO medio` : ""}` : "Sin FACEIT vinculado"}</span></div>
              </div>
              <Link href="/torneos/competir" className="me-op">
                <img src="/iconos-vp/b-espadas.webp" alt="" aria-hidden />
                <div><b>Inscribir en torneo</b><span>Torneos con inscripción abierta</span></div>
              </Link>
              <Link href="/mi-calendario" className="me-op">
                <img src="/iconos-vp/b-trofeo.webp" alt="" aria-hidden />
                <div><b>Torneos</b><span>{ins.isLoading ? "Cargando…" : activas.length ? `${activas.length} ${activas.length === 1 ? "inscripción activa" : "inscripciones activas"}` : "Sin inscripciones activas"}</span></div>
              </Link>
              <div className="me-op">
                <span className="me-flechas" aria-hidden><i>▲</i><i>▼</i></span>
                <div><b>Victorias / Derrotas</b><span className="me-vd">{jugadas.length ? <><em className="v">{v}V</em> / <em className="d">{d}D</em></> : "—"}</span></div>
              </div>
              <button type="button" className="me-gestionar" onClick={() => setGestion((g) => !g)} aria-expanded={gestion} data-testid="gestionar-equipo">
                <b>{gestion ? "Cerrar gestión" : "Gestionar equipo"}</b>
                <span>{e.capitan ? "Plantilla, código de invitación y salida" : "Plantilla y salida del equipo"}</span>
              </button>
            </div>
          </section>
        </div>

        <aside className="me-caja me-partidas">
          <div className="me-partidas-cab"><h2 className="me-h2">Partidas del equipo</h2><Link href={"/equipos/" + e.slug}>Ficha pública →</Link></div>
          {tq.isLoading ? <p className="me-vacio">Cargando…</p> : partidas.length ? (
            <ul>
              {partidas.slice(0, 6).map(({ m, r }, i) => {
                const c = r.gano === true ? "v" : r.gano === false ? "d" : "p";
                return (
                  <li key={i} className={"me-partida " + c} data-testid="partida-equipo">
                    <div>
                      <b className="me-res">{r.gano === true ? "Victoria" : r.gano === false ? "Derrota" : m.estado === "live" ? "En vivo" : m.estado === "finished" ? "Empate" : "Próxima"}</b>
                      <span className="me-marcador">{r.nuestro !== null ? <><em>{r.nuestro} : {r.suyo}</em> vs {r.rival}</> : <>vs {r.rival}</>}</span>
                    </div>
                    <div className="me-partida-dcha">
                      <small>{fechaCorta(m.empieza_at)}{m.best_of ? ` · BO${m.best_of}` : ""}</small>
                      {m.tournament_slug && <Link href={"/torneos/" + m.tournament_slug}>Ver torneo →</Link>}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : <p className="me-vacio">Tu equipo aún no ha jugado partidas oficiales. Aparecen aquí en cuanto la organización registra los resultados de un torneo.</p>}
        </aside>
      </div>

      {gestion && <section className="me-gestion" data-testid="panel-gestion"><MisEquiposPanel /></section>}
    </>
  );
}

export default function MiEquipo() {
  const { status, login } = useAuth();
  const q = useMisEquipos();
  const equipos = q.data?.equipos || [];
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => { if (!sel && equipos[0]) setSel(equipos[0].slug); }, [equipos, sel]);
  const e = equipos.find((x) => x.slug === sel) || equipos[0] || null;

  return (
    <section className="me wrap" data-testid="mi-equipo">
      <div className="me-arriba">
        <nav className="me-secciones" aria-label="Secciones de equipo">
          {SECCIONES.map((s) => <Link key={s.to} href={s.to} className={"me-sec" + (s.to === "/mi-equipo" ? " on" : "")} aria-current={s.to === "/mi-equipo" ? "page" : undefined}>{s.t}</Link>)}
        </nav>
        {equipos.length > 1 && (
          <div className="me-selector" role="tablist" aria-label="Tus equipos">
            {equipos.map((x) => <button key={x.slug} type="button" role="tab" aria-selected={x.slug === e?.slug} className={"me-sel" + (x.slug === e?.slug ? " on" : "")} onClick={() => setSel(x.slug)}>{x.tag || x.nombre}</button>)}
          </div>
        )}
      </div>

      {status === "anonimo" ? (
        <div className="me-caja me-intro">
          <h1 className="me-h1">Mi equipo</h1>
          <p className="me-vacio">Inicia sesión para ver tu equipo, su plantilla y sus partidas, o para crear uno e invitar a tus compañeros con un código.</p>
          <button type="button" className="me-gestionar me-boton" onClick={() => login({ returnTo: "/mi-equipo" })}><b>Iniciar sesión</b></button>
        </div>
      ) : q.isLoading || status !== "autenticado" ? <p className="me-vacio">Cargando…</p> : e ? <PanelEquipo key={e.slug} e={e} /> : (
        <>
          <div className="me-caja me-intro">
            <h1 className="me-h1">Mi equipo</h1>
            <p className="me-vacio">Todavía no perteneces a ningún equipo. Crea el tuyo (serás el capitán y tendrás un código para invitar a tus compañeros) o únete con el código que te pase tu capitán.</p>
          </div>
          <section className="me-gestion"><MisEquiposPanel sinVacio /></section>
        </>
      )}
    </section>
  );
}
