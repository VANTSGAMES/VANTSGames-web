import { useEffect, useMemo, useState, type ReactNode } from "react";
import { cambiarCreditosPorPase, canjearCodigo, leerRecompensas, misCanjes, misCreditos, misPagos, openInApp, type RecompensasVants, type CanjeCodigo, type MovCreditos, type PagoVants, type EquipoFaceitItem, type InsigniaCatalogItem, type JugadorItem, type PartidaValo, type ProgresoValorant, type TorneoDesktopItem } from "./vantsApi";
import { cargarCatalogo, clave, type Catalogo } from "./valorantCatalogo";

/**
 * Más pantallas de la portada (modos, historial, equipo, tienda y torneos).
 * Mismo marco y estilo que el tracker. Solo datos reales: donde VANTS no tiene el dato
 * se dice claramente en vez de inventarlo.
 */

export interface PlanPortada {
  id: string;
  nombre: string;
  badge: string;
  sub: string;
  color: string;
  destacado?: boolean;
  precio: string;
  checkout: { period: "mo" | "yr" | "one_time"; label: string }[] | null;
  beneficios: string[];
}

export interface DatosMas {
  v: ProgresoValorant | null;
  jugadores: JugadorItem[];
  miNick: string;
  foto: string | null;
  torneos: TorneoDesktopItem[];
  equipos: EquipoFaceitItem[];
  planes: PlanPortada[];
  pagar: (plan: PlanPortada, period: "mo" | "yr" | "one_time") => void;
  pagando: string | null;
  insigniasCat: InsigniaCatalogItem[];
  misInsignias: string[];
  jugar: (() => void) | null;
  abrirIA: () => void;
  ir: (tab: "lfg" | "planes" | "legal") => void;
  irVista: (v: string) => void;
  token: string | null;
  entrar: () => void;
}

/* ───────────── utilidades ───────────── */
const fmt = (n: number | null | undefined, d = 0) => (n == null || Number.isNaN(n) ? "—" : n.toLocaleString("es-ES", { maximumFractionDigits: d, minimumFractionDigits: d }));
const iniciales = (s: string) => s.replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase() || "V";

function Img({ src, alt, className }: { src: string | null | undefined; alt: string; className: string }) {
  const [mal, setMal] = useState(false);
  useEffect(() => setMal(false), [src]);
  if (!src || mal) return <span className={className + " vx-sin-arte"}>{iniciales(alt)}</span>;
  return <img src={src} alt={alt} className={className} referrerPolicy="no-referrer" onError={() => setMal(true)} />;
}

function useCatalogo() {
  const [c, setC] = useState<Catalogo | null>(null);
  useEffect(() => { void cargarCatalogo().then(setC); }, []);
  return c;
}

function Titulo({ t, pill, extra }: { t: string; pill: string; extra?: ReactNode }) {
  return <div className="vx-titulo-seccion"><h2>{t}</h2><span className="vx-pill">{pill}</span>{extra && <div className="vx-titulo-extra">{extra}</div>}</div>;
}

function Anillo({ pct, color = "#1fd3a4", label, valor }: { pct: number; color?: string; label: string; valor: string }) {
  const r = 42, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return (
    <div className="vx-anillo grande">
      <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r={r} className="vx-anillo-fondo" /><circle cx="50" cy="50" r={r} className="vx-anillo-valor" stroke={color} strokeDasharray={`${(p / 100) * c} ${c}`} transform="rotate(-90 50 50)" /></svg>
      <div><small>{label}</small><strong>{valor}</strong></div>
    </div>
  );
}

function Kpi({ k, v, tono }: { k: string; v: ReactNode; tono?: string }) {
  return <div className={"vx-kpi caja" + (tono ? " " + tono : "")}><small>{k}</small><strong>{v}</strong></div>;
}

function Vacio({ t, p, children }: { t: string; p: string; children?: ReactNode }) {
  return <div className="vx-mas-vacio"><strong>{t}</strong><p>{p}</p>{children}</div>;
}

/** Cartas de partida (como «Últimas partidas» del tracker). */
function Partidas({ partidas, cat, rango, max = 6 }: { partidas: PartidaValo[]; cat: Catalogo | null; rango: string | null; max?: number }) {
  if (!partidas.length) return <Vacio t="Sin partidas todavía" p="Juega una competitiva con VantsTracker activo y aparecerá aquí." />;
  return (
    <ul className="vx-mas-partidas">
      {partidas.slice(0, max).map((p, i) => {
        const ag = cat?.agentes.find((a) => clave(a.nombre) === clave(p.agente || ""));
        return (
          <li key={i} className={p.victoria ? "gana" : "pierde"}>
            <span className="vx-mp-res"><strong>{p.victoria ? "VICTORIA" : "DERROTA"}</strong><small>{p.marcador || "—"}</small><em>{(p.mapa || "").toUpperCase()}</em></span>
            <Img src={ag?.icono} alt={p.agente || "?"} className="vx-ico-agente lg" />
            <span className="vx-mp-kda"><small>K / D / A</small><strong>{p.kills} / {p.muertes} / {p.asistencias}</strong></span>
            <span className="vx-mp-kda"><small>ACS</small><strong>{p.acs ?? "—"}</strong></span>
            {rango ? <img src={rango} alt="" className="vx-rango-mini" /> : <span />}
          </li>
        );
      })}
    </ul>
  );
}

function BotonJugar({ jugar, t, s }: { jugar: (() => void) | null; t: string; s: string }) {
  return (
    <button type="button" className="vx-jugar vx-mas-jugar" onClick={jugar ?? undefined} disabled={!jugar} title={jugar ? undefined : "Abre VALORANT desde VANTS PC"}>
      <strong>✕ {t}</strong><small>{jugar ? s : "Disponible en VANTS PC con VALORANT instalado"}</small>
    </button>
  );
}

function Grupo({ foto, miNick }: { foto: string | null; miNick: string }) {
  return (
    <div className="vx-mas-grupo">
      <div className="vx-mas-slot yo">
        <span className="vx-mas-lider">LÍDER</span>
        {foto ? <img src={foto} alt="" referrerPolicy="no-referrer" /> : <span className="vx-sin-arte">{iniciales(miNick || "Tú")}</span>}
        <strong>{miNick || "Tú"}</strong>
      </div>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="vx-mas-slot" title="El grupo se forma dentro de VALORANT">
          <b>+</b><small>INVITAR</small>
        </div>
      ))}
    </div>
  );
}

/* ───────────── 10–13 · Modos de juego ───────────── */
export type Modo = "unrated" | "deathmatch" | "spikerush" | "escalada";
const NOMBRE_MODO: Record<Modo, string> = { unrated: "SIN CLASIFICACIÓN", deathmatch: "DEATHMATCH", spikerush: "SPIKE RUSH", escalada: "ESCALADA" };

export function VistaModo({ modo, d }: { modo: Modo; d: DatosMas }) {
  const cat = useCatalogo();
  const v = d.v;
  const top = useMemo(() => {
    const cuenta = new Map<string, number>();
    for (const p of v?.partidas || []) if (p.agente) cuenta.set(p.agente, (cuenta.get(p.agente) || 0) + 1);
    const nombre = [...cuenta.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    return cat?.agentes.find((a) => clave(a.nombre) === clave(nombre || "")) || cat?.agentes.find((a) => a.nombre === "Omen") || null;
  }, [v, cat]);
  const kd = v?.stats?.kd, hs = v?.stats?.hs;
  const arma = (n: string) => cat?.armas.find((a) => clave(a.nombre) === clave(n)) || null;

  let resumen: ReactNode, lobby: ReactNode;
  if (modo === "deathmatch") {
    resumen = (
      <>
        <div className="vx-mas-kpis"><Kpi k="Objetivo" v="40 BAJAS" /><Kpi k="Tiempo límite" v="9:00 MIN" /><Kpi k="Jugadores" v="14 · FFA" /></div>
        <div className="vx-mas-kpis dos"><Kpi k="Tu K/D (competitivo)" v={fmt(kd, 2)} /><Kpi k="Tu % headshot" v={hs == null ? "—" : `${fmt(hs, 1)}%`} /></div>
      </>
    );
    lobby = (
      <div className="vx-mas-opciones">
        <div className="vx-modo activo"><span className="vx-modo-ico" /><div><strong>DEATHMATCH</strong><small>Todos contra todos</small></div><i /></div>
        <div className="vx-modo"><span className="vx-modo-ico" /><div><strong>CALENTAMIENTO</strong><small>Ideal antes de una competitiva</small></div></div>
        <div className="vx-modo"><span className="vx-modo-ico" /><div><strong>MAPAS</strong><small>Rotación de VALORANT</small></div></div>
        <div className="vx-modo"><span className="vx-modo-ico" /><div><strong>PARTIDA PERSONALIZADA</strong><small>Se crea dentro de VALORANT</small></div></div>
        <BotonJugar jugar={d.jugar} t="JUGAR DEATHMATCH" s="Abre VALORANT para buscar partida" />
      </div>
    );
  } else if (modo === "spikerush") {
    const orbes = [["PISTOLA DORADA", "Mata de un disparo", "oro"], ["PARANOIA", "Ciega a los enemigos", "lila"], ["ESTIMULANTE", "Más velocidad de combate", "rojo"], ["ULTIMATE COMPLETA", "Carga tu definitiva", "teal"]];
    resumen = (
      <>
        <div className="vx-mas-kpis"><Kpi k="Para ganar" v="4 RONDAS" /><Kpi k="Ataque" v="TODOS CON SPIKE" /><Kpi k="Armas" v="IGUALES POR RONDA" /></div>
        <div className="vx-mas-kpis dos"><Kpi k="Tu K/D (competitivo)" v={fmt(kd, 2)} /><Kpi k="Partidas en tu historial" v={fmt(v?.competitivas)} /></div>
      </>
    );
    lobby = (
      <div className="vx-mas-dos">
        <div className="vx-mas-sub"><div className="vx-cab"><h3>ORBES</h3><span className="vx-link-gris">Ejemplos</span></div>
          <div className="vx-mas-orbes">{orbes.map(([n, s, c]) => <div key={n} className={"vx-mas-orbe " + c}><i /><strong>{n}</strong><small>{s}</small></div>)}</div>
        </div>
        <div className="vx-mas-sub"><div className="vx-cab"><h3>TU GRUPO</h3></div><Grupo foto={d.foto} miNick={d.miNick} /><BotonJugar jugar={d.jugar} t="JUGAR SPIKE RUSH" s="Abre VALORANT para buscar partida" /></div>
      </div>
    );
  } else if (modo === "escalada") {
    const nivs = ["Odin", "Ares", "Vandal", "Phantom", "Spectre", "Judge", "Bucky", "Marshal", "Sheriff", "Ghost", "Classic", ""];
    resumen = (
      <>
        <div className="vx-mas-niveles">
          {nivs.map((n, i) => {
            const a = n ? arma(n) : cat?.armas.find((x) => x.categoria === "Melee");
            return <div key={i} className={"vx-mas-nivel n" + (i % 6)}><Img src={a?.icono} alt={a?.nombre || "?"} className="vx-mas-nivel-img" /><small>NIVEL {i + 1}</small><strong>{a?.nombre || "—"}</strong></div>;
          })}
        </div>
        <p className="vx-nota">12 niveles, 5 contra 5: cada baja te sube de arma. Las armas de cada nivel cambian en cada partida; esto es un ejemplo.</p>
      </>
    );
    lobby = (
      <div className="vx-mas-dos">
        <div className="vx-mas-sub"><div className="vx-cab"><h3>TU GRUPO (5V5)</h3></div><Grupo foto={d.foto} miNick={d.miNick} /></div>
        <div className="vx-mas-sub"><div className="vx-modo activo"><span className="vx-modo-ico" /><div><strong>ESCALADA</strong><small>Progresión de armas por equipos</small></div><i /></div><BotonJugar jugar={d.jugar} t="JUGAR ESCALADA" s="Abre VALORANT para buscar partida" /></div>
      </div>
    );
  } else {
    resumen = <><div className="vx-cab"><h3>TU GRUPO (1/5)</h3></div><Grupo foto={d.foto} miNick={d.miNick} /></>;
    lobby = (
      <>
        <div className="vx-cab"><h3>MAPAS</h3><span className="vx-link-gris">{cat?.mapas.length ?? "—"} mapas</span></div>
        <div className="vx-mas-mapas">{(cat?.mapas || []).slice(0, 4).map((m) => <div key={m.nombre} className="vx-mas-mapa"><Img src={m.splash} alt={m.nombre} className="vx-mas-mapa-img" /><strong>{m.nombre.toUpperCase()}</strong></div>)}</div>
        <BotonJugar jugar={d.jugar} t="JUGAR SIN CLASIFICACIÓN" s="Abre VALORANT para buscar partida 5v5" />
      </>
    );
  }

  return (
    <div className="vx vx-mas">
      <Titulo t={modo === "unrated" ? "SIN CLASIFICACIÓN" : NOMBRE_MODO[modo]} pill={modo === "unrated" ? "CASUAL · 5V5" : modo === "spikerush" ? "RÁPIDO · AL MEJOR DE 4" : "MODO DE VALORANT"} />
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <section className="vx-card vx-mas-heroe">
            <div className="vx-mas-heroe-txt">
              {modo !== "unrated" && <div className="vx-cab"><h3>{NOMBRE_MODO[modo]} · RESUMEN</h3></div>}
              {resumen}
            </div>
            {top?.retrato && <img src={top.retrato} alt="" className="vx-mas-heroe-arte" />}
          </section>
          <section className="vx-card">
            {modo !== "unrated" && <div className="vx-cab"><h3>{modo === "deathmatch" ? "AJUSTES Y COLA" : modo === "spikerush" ? "ORBES Y GRUPO" : "GRUPO Y COLA"}</h3><span className="vx-link-gris">Cola de VALORANT</span></div>}
            {lobby}
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          {modo === "unrated" ? (
            <>
              <div className="vx-cab"><h3>JUGADORES VANTS</h3><span className="vx-link-gris">{d.jugadores.length}</span></div>
              <ul className="vx-mas-amigos">
                {d.jugadores.slice(0, 8).map((j) => (
                  <li key={j.pid}>
                    <Img src={j.avatar} alt={j.nick} className="vx-mas-amigo-av" />
                    <span><strong>{j.nick}</strong><em className={j.fundador ? "fundador" : ""}>{j.fundador ? "FUNDADOR" : `NIVEL ${j.nivel ?? "—"}`}</em></span>
                    <button type="button" onClick={() => openInApp(`https://vants.cc/u/${encodeURIComponent(j.nick)}`)}>PERFIL</button>
                  </li>
                ))}
                {!d.jugadores.length && <li className="vx-vacio">Sin jugadores.</li>}
              </ul>
            </>
          ) : (
            <>
              <div className="vx-cab"><h3>TUS ÚLTIMAS PARTIDAS</h3><span className="vx-link-gris">Competitivo</span></div>
              <p className="vx-nota">VantsTracker solo registra partidas competitivas; las de {NOMBRE_MODO[modo].toLowerCase()} no se guardan.</p>
              <Partidas partidas={v?.partidas || []} cat={cat} rango={v?.icono || null} max={4} />
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

/* ───────────── 17 · Historial ───────────── */
export function VistaHistorial({ d }: { d: DatosMas }) {
  const cat = useCatalogo();
  const v = d.v;
  const [agente, setAgente] = useState("");
  const [mapa, setMapa] = useState("");
  const ps = v?.partidas || [];
  const lista = ps.filter((p) => (!agente || p.agente === agente) && (!mapa || p.mapa === mapa));
  const wr = v?.competitivas ? ((v.victorias || 0) / v.competitivas) * 100 : ps.length ? (ps.filter((p) => p.victoria).length / ps.length) * 100 : 0;
  const acs = ps.filter((p) => p.acs != null);
  const usos = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of ps) if (p.agente) m.set(p.agente, (m.get(p.agente) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  }, [ps]);
  const agentes = [...new Set(ps.map((p) => p.agente).filter(Boolean))] as string[];
  const mapas = [...new Set(ps.map((p) => p.mapa).filter(Boolean))] as string[];
  const colores = ["#1fd3a4", "#ff4655", "#b07cff"];
  return (
    <div className="vx vx-mas">
      <Titulo t="HISTORIAL DE PARTIDAS" pill="COMPETITIVO · VANTSTRACKER" extra={
        <>
          <select value={agente} onChange={(e) => setAgente(e.target.value)} className="vx-mas-select"><option value="">TODOS LOS AGENTES</option>{agentes.map((a) => <option key={a}>{a}</option>)}</select>
          <select value={mapa} onChange={(e) => setMapa(e.target.value)} className="vx-mas-select"><option value="">TODOS LOS MAPAS</option>{mapas.map((a) => <option key={a}>{a}</option>)}</select>
        </>
      } />
      <div className="vx-mas-hist">
        <section className="vx-card vx-mas-temporada">
          <div className="vx-cab"><h3>RESUMEN</h3><span className="vx-link-gris">Carrera</span></div>
          <div className="vx-mas-temp-top">
            <Anillo pct={wr} label="% victorias" valor={`${fmt(wr, 1)}%`} />
            <div className="vx-mas-temp-col"><Kpi k="Partidas jugadas" v={fmt(v?.competitivas ?? ps.length)} /><Kpi k="Victorias / derrotas" v={<><span className="gana">{fmt(v?.victorias ?? ps.filter((p) => p.victoria).length)}V</span> / <span className="pierde">{fmt((v?.competitivas ?? ps.length) - (v?.victorias ?? ps.filter((p) => p.victoria).length))}D</span></>} /></div>
          </div>
          <div className="vx-mas-kpis dos"><Kpi k="K/D" v={fmt(v?.stats?.kd, 2)} /><Kpi k="ACS medio" v={acs.length ? fmt(acs.reduce((s, p) => s + (p.acs || 0), 0) / acs.length) : "—"} /></div>
          <span className="vx-sub">AGENTES MÁS JUGADOS</span>
          <div className="vx-mas-usos">
            {usos.map(([n, c], i) => {
              const ag = cat?.agentes.find((a) => clave(a.nombre) === clave(n));
              const pct = ps.length ? Math.round((c / ps.length) * 100) : 0;
              return <div key={n}><Img src={ag?.icono} alt={n} className="vx-ico-agente lg" /><strong style={{ color: colores[i] }}>{pct}%</strong><span><i style={{ width: `${pct}%`, background: colores[i] }} /></span></div>;
            })}
            {!usos.length && <p className="vx-vacio">Sin partidas.</p>}
          </div>
        </section>
        <section className="vx-card">
          <div className="vx-cab"><h3>PARTIDAS RECIENTES</h3><span className="vx-link-gris">{lista.length} partidas</span></div>
          <Partidas partidas={lista} cat={cat} rango={v?.icono || null} max={20} />
        </section>
      </div>
    </div>
  );
}

/* ───────────── 16 · Mi equipo ───────────── */
export function VistaEquipo({ d }: { d: DatosMas }) {
  const mio = d.equipos.find((e) => e.jugadores?.some((j) => j.nickname.toLowerCase() === d.miNick.toLowerCase()));
  const [sel, setSel] = useState<string | null>(null);
  const eq = d.equipos.find((e) => e.id === sel) || mio || d.equipos[0] || null;
  const js = eq?.jugadores || [];
  const elos = js.map((j) => j.elo).filter((x): x is number => x != null);
  const nivs = js.map((j) => j.nivel).filter((x): x is number => x != null);
  return (
    <div className="vx vx-mas">
      <Titulo t={mio ? "MI EQUIPO" : "EQUIPOS VANTS"} pill={eq ? `EQUIPO: ${eq.nombre.toUpperCase()}` : "SIN EQUIPOS"} />
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <section className="vx-card vx-mas-roster">
            <div className="vx-cab"><h3>PLANTILLA</h3>{!mio && <span className="vx-link-gris">No estás en ningún equipo de VANTS</span>}</div>
            {eq ? (
              <div className="vx-mas-roster-cuerpo">
                <div className="vx-mas-jugadores">
                  {js.map((j, i) => (
                    <div key={j.id} className={"vx-mas-jugador" + (i === 0 ? " lider" : "") + (j.nickname.toLowerCase() === d.miNick.toLowerCase() ? " yo" : "")}>
                      <span className="vx-sin-arte vx-mas-jugador-av">{iniciales(j.nickname)}</span>
                      <span><strong>{eq.tag ? `${eq.tag} ` : ""}{j.nickname}</strong><small>{i === 0 ? "CAPITÁN" : "JUGADOR"}{j.nivel != null ? ` · NIVEL ${j.nivel}` : ""}</small></span>
                      {j.elo != null && <em>{j.elo} ELO</em>}
                    </div>
                  ))}
                  {!js.length && <p className="vx-vacio">Este equipo no tiene jugadores publicados.</p>}
                </div>
                <div className="vx-mas-escudo"><Img src={eq.avatar} alt={eq.nombre} className="vx-mas-escudo-img" /><strong>{eq.nombre.toUpperCase()}</strong></div>
              </div>
            ) : <Vacio t="Todavía no hay equipos" p="Crea o únete a un equipo en vants.cc y aparecerá aquí." />}
          </section>
          <section className="vx-card">
            <div className="vx-cab"><h3>ESTADÍSTICAS Y GESTIÓN</h3></div>
            <div className="vx-mas-opciones">
              <div className="vx-modo"><span className="vx-modo-ico" /><div><strong>ELO MEDIO</strong><small>{elos.length ? fmt(elos.reduce((a, b) => a + b, 0) / elos.length) : "—"}</small></div></div>
              <button type="button" className="vx-modo boton" onClick={() => d.ir("lfg")}><span className="vx-modo-ico" /><div><strong>BUSCAR SCRIMS</strong><small>Scrims y LFG</small></div></button>
              <button type="button" className="vx-modo boton" onClick={() => d.irVista("torneos")}><span className="vx-modo-ico" /><div><strong>TORNEOS</strong><small>Torneos abiertos</small></div></button>
              <div className="vx-modo"><span className="vx-modo-ico" /><div><strong>JUGADORES</strong><small>{js.length} · nivel medio {nivs.length ? fmt(nivs.reduce((a, b) => a + b, 0) / nivs.length, 1) : "—"}</small></div></div>
              <button type="button" className="vx-jugar vx-mas-jugar" onClick={() => openInApp(eq?.url || "https://vants.cc/perfil")}><strong>✕ GESTIONAR EQUIPO</strong><small>Plantilla, ajustes y fichajes</small></button>
            </div>
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>EQUIPOS VANTS</h3><span className="vx-link-gris">{d.equipos.length}</span></div>
          <ul className="vx-to-lista">
            {d.equipos.map((e) => (
              <li key={e.id}>
                <button type="button" className={eq?.id === e.id ? "activo" : undefined} onClick={() => setSel(e.id)}>
                  <span><strong>{e.nombre}</strong><small>{e.jugadores?.length ?? 0} jugadores{e.tag ? ` · ${e.tag}` : ""}</small></span>
                  {e.id === mio?.id && <em>TU EQUIPO</em>}
                </button>
              </li>
            ))}
            {!d.equipos.length && <li className="vx-vacio">Sin equipos.</li>}
          </ul>
          <p className="vx-nota">Las partidas de equipo todavía no se registran en VANTS.</p>
        </aside>
      </div>
    </div>
  );
}

/* ───────────── 14 · Recargar (planes VANTS con Stripe) ───────────── */
export function VistaRecargar({ d }: { d: DatosMas }) {
  const [sel, setSel] = useState<string>(d.planes.find((p) => p.destacado)?.id || d.planes[0]?.id || "");
  const plan = d.planes.find((p) => p.id === sel) || null;
  const [periodo, setPeriodo] = useState<"mo" | "yr" | "one_time">("mo");
  useEffect(() => { if (plan?.checkout?.length) setPeriodo(plan.checkout[0].period); }, [plan]);
  return (
    <div className="vx vx-mas">
      <Titulo t="RECARGAR Y PLANES" pill="PLANES VANTS · PAGO SEGURO CON STRIPE" />
      <div className="vx-dir-grid">
        <section className="vx-card">
          <div className="vx-cab"><h3>PLANES DISPONIBLES</h3><span className="vx-link-gris">Elige uno</span></div>
          <div className="vx-mas-planes">
            {d.planes.map((p) => (
              <button key={p.id} type="button" className={"vx-mas-plan" + (sel === p.id ? " activo" : "") + (p.destacado ? " destacado" : "")} style={{ ["--c" as string]: p.color }} onClick={() => setSel(p.id)}>
                {p.badge && <span className="vx-mas-plan-badge">{p.badge}</span>}
                <strong>{p.nombre}</strong>
                <small>{p.sub}</small>
                <ul>{p.beneficios.slice(0, 3).map((b) => <li key={b}>{b}</li>)}</ul>
                <span className="vx-mas-plan-pie"><b>{p.precio}</b><em>{sel === p.id ? "ELEGIDO" : "ELEGIR"}</em></span>
              </button>
            ))}
          </div>
        </section>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>RESUMEN Y PAGO</h3></div>
          {plan ? (
            <>
              <div className="vx-mas-resumen"><small>PLAN</small><strong>{plan.nombre}</strong><span>{plan.precio}</span></div>
              {plan.checkout ? (
                <>
                  <span className="vx-sub">MODALIDAD</span>
                  <div className="vx-mas-periodos">{plan.checkout.map((c) => <button key={c.period} type="button" className={periodo === c.period ? "activo" : undefined} onClick={() => setPeriodo(c.period)}>{c.label}</button>)}</div>
                  <div className="vx-mas-resumen"><small>MÉTODO DE PAGO</small><strong>Stripe</strong><span>Se abre la página segura de Stripe dentro del launcher.</span></div>
                  <button type="button" className="vx-btn-rojo grande" disabled={d.pagando !== null} onClick={() => d.pagar(plan, periodo)}>{d.pagando ? "ABRIENDO PAGO…" : "⚡ IR AL PAGO"}<small>Pago seguro · tu plan se activa al confirmar</small></button>
                </>
              ) : <Vacio t="Solo por invitación" p="Este plan no se compra; lo concede el equipo de VANTS." />}
            </>
          ) : <Vacio t="Sin planes" p="No hay planes disponibles ahora mismo." />}
          <button type="button" className="vx-link" onClick={() => d.ir("planes")}>Ver todos los detalles de los planes →</button>
        </aside>
      </div>
    </div>
  );
}

/* ───────────── 18 · Canjear códigos ───────────── */
const ERRORES_CANJE: Record<string, string> = {
  codigo_invalido: "Ese código no tiene un formato válido.",
  codigo_no_existe: "Ese código no existe o ya no está activo.",
  codigo_caducado: "Ese código ha caducado.",
  codigo_agotado: "Ese código ya se ha usado todas las veces posibles.",
  ya_canjeado: "Ya canjeaste este código con tu cuenta.",
  demasiados_intentos: "Demasiados intentos fallidos. Prueba dentro de una hora.",
  sin_perfil: "Para recibir una insignia, completa primero tu perfil de jugador en vants.cc.",
  sin_sesion: "Tu sesión caducó. Vuelve a iniciar sesión.",
  red_no_disponible: "Sin conexión. Revisa tu internet.",
};

export function VistaCanjear({ d }: { d: DatosMas }) {
  const [codigo, setCodigo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [canjes, setCanjes] = useState<CanjeCodigo[]>([]);

  useEffect(() => {
    if (!d.token) { setCanjes([]); return; }
    void misCanjes(d.token).then(setCanjes);
  }, [d.token]);

  const canjear = async () => {
    if (!d.token) { d.entrar(); return; }
    const c = codigo.trim();
    if (c.length < 4) { setAviso({ ok: false, texto: "Escribe el código completo." }); return; }
    setEnviando(true);
    setAviso(null);
    const r = await canjearCodigo(d.token, c);
    setEnviando(false);
    if (r.ok) {
      setAviso({ ok: true, texto: "¡Canjeado! Has recibido: " + (r.recompensa || "tu recompensa") + "." });
      setCodigo("");
      void misCanjes(d.token).then(setCanjes);
    } else {
      setAviso({ ok: false, texto: ERRORES_CANJE[r.error || ""] || "No se pudo canjear (" + (r.error || "error") + ")." });
    }
  };

  return (
    <div className="vx vx-mas">
      <Titulo t="CANJEAR CÓDIGOS" pill="CENTRO DE CÓDIGOS" />
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <section className="vx-card vx-mas-heroe canjear">
            <div className="vx-mas-heroe-txt">
              <div className="vx-cab"><h3>CANJEA TU CÓDIGO</h3></div>
              <p className="vx-nota">Canjea aquí los códigos de VANTS: créditos e insignias de eventos y sorteos. Cada código se puede canjear una vez por cuenta.</p>
              <input
                className="vx-mas-input"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === "Enter" && !enviando && void canjear()}
                placeholder="ESCRIBE TU CÓDIGO (EJ. VANTS-1234-ABCD)"
                maxLength={32}
                aria-label="Código"
                data-testid="canjear-input"
              />
              <button type="button" className="vx-btn-rojo grande" disabled={enviando} onClick={() => void canjear()} data-testid="canjear-boton">
                {!d.token ? "INICIA SESIÓN PARA CANJEAR" : enviando ? "CANJEANDO…" : "CANJEAR"}
              </button>
              {aviso && <p className={"vx-canje-aviso" + (aviso.ok ? " ok" : "")} role="status">{aviso.texto}</p>}
            </div>
            <img src="/brand/vants-mark.png" alt="" className="vx-mas-marca" />
          </section>
          <section className="vx-card">
            <div className="vx-cab"><h3>CÓMO CANJEAR</h3></div>
            <div className="vx-mas-pasos">
              <div><b>01</b><strong>ESCRIBE EL CÓDIGO</strong><small>Escríbelo o pégalo arriba</small></div>
              <button type="button" onClick={() => d.irVista("transacciones")}><b>02</b><strong>RECIBE LA RECOMPENSA</strong><small>Créditos al saldo o insignia en tu perfil</small></button>
              <button type="button" onClick={() => d.irVista("soporte")}><b>03</b><strong>¿NECESITAS AYUDA?</strong><small>Abre Soporte</small></button>
            </div>
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>CANJEADOS RECIENTEMENTE</h3></div>
          {!d.token ? (
            <Vacio t="Inicia sesión" p="Entra con tu cuenta para ver los códigos que has canjeado." />
          ) : canjes.length ? (
            <ul className="vx-canjes">
              {canjes.map((c) => (
                <li key={c.codigo}><strong>{c.recompensa}</strong><small>{c.codigo} · {new Date(c.creado.replace(" ", "T") + "Z").toLocaleDateString("es")}</small></li>
              ))}
            </ul>
          ) : (
            <Vacio t="Aún no has canjeado códigos" p="Lo que canjees aparecerá aquí." />
          )}
        </aside>
      </div>
    </div>
  );
}

/* ───────────── 19 · Transacciones ───────────── */
const fechaCorta = (f: string) => {
  const t = Date.parse(f.includes("T") ? f : f.replace(" ", "T") + "Z");
  return isNaN(t) ? f : new Date(t).toLocaleDateString("es", { day: "2-digit", month: "short", year: "numeric" });
};
const ESTADO_PAGO: Record<string, string> = { paid: "Pagado", complete: "Pagado", succeeded: "Pagado", pending: "Pendiente", open: "Pendiente", failed: "Fallido", refunded: "Reembolsado", canceled: "Cancelado" };
const MOTIVO_CREDITOS: Record<string, string> = { bono_diario: "Bono diario", codigo: "Código canjeado", transcribir: "Transcripción", optimizar_vidiq: "Optimización con vidIQ", subir_youtube: "Subida a YouTube" };
const PREMIO_TXT: Record<string, string> = { inscripcion: "Inscripción en torneo", partido: "Partido de torneo ganado", finalista: "Finalista de torneo", campeon: "Campeón de torneo", clip: "Clip publicado" };
const textoMotivo = (m: string) =>
  MOTIVO_CREDITOS[m] ||
  (m.startsWith("premio_") ? "Premio · " + (PREMIO_TXT[m.slice(7)] || m.slice(7)) : m === "pase_creditos" ? "Cambio por días de PASE S4" : m.startsWith("bono_diario") ? "Bono diario" + m.slice(11) : m.startsWith("reembolso_") ? "Reembolso" : m);
const ERRORES_PASE: Record<string, string> = {
  creditos_insuficientes: "No tienes créditos suficientes.",
  plan_superior: "Ya tienes un plan superior al PASE.",
  pase_comprado: "Ya tienes el PASE S4 comprado.",
  owner_sin_coste: "Como dueño ya tienes todos los planes.",
};

export function VistaTransacciones({ d }: { d: DatosMas }) {
  const [pagos, setPagos] = useState<PagoVants[] | null>(null);
  const [cred, setCred] = useState<{ saldo: number; tope: number; movimientos: MovCreditos[] } | null>(null);
  const [cargando, setCargando] = useState(false);
  const [rec, setRec] = useState<RecompensasVants | null>(null);
  const [cambio, setCambio] = useState<{ ok: boolean; texto: string } | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const cargar = (token: string) => {
    setCargando(true);
    void Promise.all([misPagos(token), misCreditos(token), leerRecompensas(token)]).then(([p, c, r]) => { setPagos(p); setCred(c); setRec(r); setCargando(false); });
  };
  useEffect(() => {
    if (!d.token) { setPagos(null); setCred(null); setRec(null); return; }
    cargar(d.token);
  }, [d.token]);
  const cambiarPase = async () => {
    if (!d.token || !rec) return;
    if (!window.confirm(`¿Cambiar ${rec.pase.coste} créditos por ${rec.pase.dias} días de PASE S4?`)) return;
    setCambiando(true);
    const r = await cambiarCreditosPorPase(d.token);
    setCambiando(false);
    if (r.ok) {
      setCambio({ ok: true, texto: `¡Listo! Tienes PASE S4 hasta el ${new Date((r.hasta || "").replace(" ", "T") + "Z").toLocaleDateString("es")}.` });
      cargar(d.token);
    } else {
      setCambio({ ok: false, texto: ERRORES_PASE[r.error || ""] || "No se pudo hacer el cambio (" + (r.error || "error") + ")." });
    }
  };
  const total = (pagos || []).filter((p) => ESTADO_PAGO[p.estado || ""] === "Pagado").reduce((a, p) => a + p.importe_cents, 0);
  const moneda = pagos && pagos[0] ? pagos[0].moneda : "USD";
  return (
    <div className="vx vx-mas">
      <Titulo t="TRANSACCIONES" pill="PAGOS Y SALDO" />
      <div className="vx-mas-trans-top">
        <section className="vx-card">
          <div className="vx-cab"><h3>RESUMEN</h3></div>
          {!d.token ? (
            <>
              <p className="vx-nota">Inicia sesión para ver tus pagos de planes y tu saldo de créditos VANTS.</p>
              <button type="button" className="vx-btn-rojo" onClick={d.entrar}>INICIAR SESIÓN</button>
            </>
          ) : (
            <>
              <p className="vx-nota">
                {cargando ? "Cargando tus movimientos…" : pagos === null ? <>Pagos: no disponibles ahora mismo{cred ? <> · Créditos: <b>{cred.saldo}</b> / {cred.tope}</> : null}</> : <>Pagos completados: <b>{(pagos || []).filter((p) => ESTADO_PAGO[p.estado || ""] === "Pagado").length}</b> · Total: <b>{(total / 100).toLocaleString("es", { style: "currency", currency: moneda })}</b>{cred ? <> · Créditos: <b>{cred.saldo}</b> / {cred.tope}</> : null}</>}
              </p>
              <button type="button" className="vx-btn-rojo" onClick={() => openInApp("https://vants.cc/perfil/membresia")}>FACTURAS Y MEMBRESÍA →</button>
            </>
          )}
        </section>
        <section className="vx-card vx-mas-trans-arte"><img src="/img/ui/hero-vants.jpg" alt="" /></section>
      </div>
      <section className="vx-card">
        <div className="vx-cab"><h3>PAGOS</h3></div>
        <table className="vx-mas-tabla">
          <thead><tr><th>Fecha</th><th>Referencia</th><th>Concepto</th><th>Método</th><th>Importe</th><th>Estado</th></tr></thead>
          <tbody>
            {pagos && pagos.length ? pagos.map((p) => (
              <tr key={p.referencia + p.fecha}>
                <td>{fechaCorta(p.fecha)}</td>
                <td>{p.referencia}</td>
                <td>{p.concepto}{p.periodo ? (p.periodo === "mo" ? " · mensual" : p.periodo === "yr" ? " · anual" : " · pago único") : ""}</td>
                <td>{p.metodo === "stripe" ? "Stripe" : p.metodo || "—"}</td>
                <td>{(p.importe_cents / 100).toLocaleString("es", { style: "currency", currency: p.moneda })}</td>
                <td>{ESTADO_PAGO[p.estado || ""] || p.estado || "—"}</td>
              </tr>
            )) : (
              <tr><td colSpan={6} className="vx-mas-tabla-vacia">{!d.token ? "Inicia sesión para ver tus pagos." : cargando ? "Cargando…" : pagos === null ? "No se pudieron cargar los pagos. Prueba de nuevo más tarde." : "Todavía no tienes pagos en VANTS."}</td></tr>
            )}
          </tbody>
        </table>
      </section>
      {d.token && rec && (
        <section className="vx-card">
          <div className="vx-cab"><h3>CÓMO GANAR CRÉDITOS</h3><span className="vx-link-gris">Se abonan solos</span></div>
          <div className="vx-premios">
            {rec.premios.map((p) => (
              <div key={p.motivo}><b>+{p.creditos}</b><span>{p.texto}{p.motivo === "clip" ? ` (hasta ${rec.clips_dia} al día)` : ""}</span></div>
            ))}
            <div><b>+</b><span>Bono diario al entrar, mayor con racha</span></div>
            <div><b>🎁</b><span>Códigos de sorteos, directos y eventos</span></div>
          </div>
          <div className="vx-pase">
            <div>
              <strong>Cambia {rec.pase.coste} créditos por {rec.pase.dias} días de PASE S4</strong>
              <small>{cred ? `Tienes ${cred.saldo} créditos.` : ""} El PASE se suma a los días que ya tengas.</small>
            </div>
            <button type="button" className="vx-btn-rojo" disabled={cambiando || !cred || cred.saldo < rec.pase.coste} onClick={() => void cambiarPase()} data-testid="cambiar-pase">
              {cambiando ? "CAMBIANDO…" : cred && cred.saldo < rec.pase.coste ? `TE FALTAN ${rec.pase.coste - cred.saldo}` : "CAMBIAR"}
            </button>
          </div>
          {cambio && <p className={"vx-canje-aviso" + (cambio.ok ? " ok" : "")} role="status">{cambio.texto}</p>}
        </section>
      )}
      {d.token && cred && (
        <section className="vx-card">
          <div className="vx-cab"><h3>CRÉDITOS VANTS</h3><span className="vx-link-gris">Últimos movimientos</span></div>
          <table className="vx-mas-tabla">
            <thead><tr><th>Fecha</th><th>Concepto</th><th>Créditos</th></tr></thead>
            <tbody>
              {cred.movimientos.length ? cred.movimientos.map((m, i) => (
                <tr key={i}><td>{fechaCorta(m.creado)}</td><td>{textoMotivo(m.motivo)}{m.motivo === "codigo" && m.ref ? " · " + m.ref : ""}</td><td style={{ color: m.delta >= 0 ? "#2ee6a6" : "#ff4655" }}>{m.delta >= 0 ? "+" : ""}{m.delta}</td></tr>
              )) : <tr><td colSpan={3} className="vx-mas-tabla-vacia">Sin movimientos de créditos todavía.</td></tr>}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

/* ───────────── 20 · Inventario (insignias VANTS) ───────────── */
const PESO_RAREZA: Record<string, number> = { mitica: 5, mítica: 5, legendaria: 4, epica: 3, épica: 3, rara: 2, comun: 1, común: 1 };
export function VistaInventario({ d }: { d: DatosMas }) {
  const mias = d.insigniasCat.filter((b) => d.misInsignias.includes(b.code));
  const pct = d.insigniasCat.length ? (mias.length / d.insigniasCat.length) * 100 : 0;
  const peso = (b: InsigniaCatalogItem) => PESO_RAREZA[(b.rareza || "").toLowerCase()] || 0;
  const equipadas = [...mias].sort((a, b) => peso(b) - peso(a)).slice(0, 3);
  const orden = [...d.insigniasCat].sort((a, b) => Number(d.misInsignias.includes(b.code)) - Number(d.misInsignias.includes(a.code)) || peso(b) - peso(a));
  return (
    <div className="vx vx-mas">
      <Titulo t="INVENTARIO" pill="INSIGNIAS VANTS" />
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <section className="vx-card vx-mas-heroe">
            <div className="vx-mas-heroe-txt">
              <div className="vx-cab"><h3>RESUMEN DEL INVENTARIO</h3></div>
              <div className="vx-mas-kpis"><Kpi k="Insignias tuyas" v={fmt(mias.length)} /><Kpi k="Completado" v={`${fmt(pct, 1)}%`} /><Kpi k="En el catálogo" v={fmt(d.insigniasCat.length)} /></div>
              <span className="vx-to-barra"><i style={{ width: `${pct}%` }} /></span>
            </div>
            <img src="/brand/vants-mark.png" alt="" className="vx-mas-marca" />
          </section>
          <section className="vx-card">
            <div className="vx-cab"><h3>TUS MEJORES INSIGNIAS</h3></div>
            <div className="vx-mas-opciones">
              {equipadas.map((b) => (
                <div key={b.code} className="vx-modo"><span className="vx-modo-ico" style={{ borderColor: b.color || undefined }} /><div><strong>{b.nombre.toUpperCase()}</strong><small style={{ color: b.color || undefined }}>{(b.rareza || "").toUpperCase()}</small></div></div>
              ))}
              {!equipadas.length && <p className="vx-vacio">Aún no tienes insignias. Juega y participa para conseguirlas.</p>}
              <button type="button" className="vx-jugar vx-mas-jugar" onClick={() => d.irVista("clasificacion")}><strong>✕ VER TODAS LAS INSIGNIAS</strong><small>{mias.length} conseguidas de {d.insigniasCat.length}</small></button>
            </div>
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>CATÁLOGO</h3><span className="vx-link-gris">Por rareza</span></div>
          <ul className="vx-mas-insig">
            {orden.slice(0, 20).map((b) => {
              const tiene = d.misInsignias.includes(b.code);
              return (
                <li key={b.code} className={tiene ? "tiene" : "bloqueada"} style={{ ["--c" as string]: b.color || "#8d949e" }}>
                  <span><em>{tiene ? "CONSEGUIDA" : "BLOQUEADA"}</em><strong>{b.nombre.toUpperCase()}</strong><small>RAREZA: <b>{(b.rareza || "—").toUpperCase()}</b></small></span>
                  <small className="vx-mas-insig-req">{b.requisito || b.descripcion || ""}</small>
                </li>
              );
            })}
            {!orden.length && <li className="vx-vacio">Catálogo no disponible.</li>}
          </ul>
        </aside>
      </div>
    </div>
  );
}

/* ───────────── 21 · Soporte ───────────── */
const FAQ: [string, string][] = [
  ["El launcher no abre un juego", "Comprueba en Biblioteca que el juego está detectado y pulsa Actualizar juegos."],
  ["No veo mis partidas de VALORANT", "Vincula tu Riot ID en vants.cc/perfil y juega una competitiva con VantsTracker activo."],
  ["¿Cómo activo VANTS PRO?", "En Recargar elige el plan y paga con Stripe; se activa al confirmar el pago."],
  ["VANTS Shield marca una alerta", "Abre VANTS Shield y revisa qué programa la causa antes de jugar un torneo."],
];
export function VistaSoporte({ d }: { d: DatosMas }) {
  const [abierta, setAbierta] = useState<number | null>(0);
  const cats: [string, string][] = [["JUEGO Y LAUNCHER", "Errores, instalación y juegos"], ["CUENTA Y SEGURIDAD", "Acceso, Riot ID y VANTS Shield"], ["PAGOS Y PLANES", "Membresía, facturas y reembolsos"], ["REPORTES Y SUGERENCIAS", "Reporta jugadores o propón ideas"]];
  return (
    <div className="vx vx-mas">
      <Titulo t="SOPORTE" pill="AYUDA DE VANTS" />
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <section className="vx-card">
            <div className="vx-cab"><h3>CATEGORÍAS DE AYUDA</h3></div>
            <div className="vx-mas-cats">{cats.map(([t, s]) => <button key={t} type="button" onClick={() => openInApp("https://vants.cc/soporte")}><span className="vx-modo-ico" /><span><strong>{t}</strong><small>{s}</small></span></button>)}</div>
          </section>
          <section className="vx-card">
            <div className="vx-cab"><h3>ABRIR UN TICKET</h3></div>
            <p className="vx-nota">Los tickets se abren en la página de soporte de vants.cc, con tu cuenta. El equipo responde allí.</p>
            <button type="button" className="vx-btn-rojo grande" onClick={() => openInApp("https://vants.cc/soporte")}>ABRIR SOPORTE<small>Se abre dentro del launcher</small></button>
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>PREGUNTAS FRECUENTES</h3></div>
          <ul className="vx-mas-faq">
            {FAQ.map(([q, a], i) => (
              <li key={q}><button type="button" onClick={() => setAbierta(abierta === i ? null : i)}><strong>{q}</strong><b>{abierta === i ? "−" : "›"}</b></button>{abierta === i && <p>{a}</p>}</li>
            ))}
          </ul>
          <div className="vx-mas-chat">
            <div><strong>AYUDA IA</strong><em>● Disponible</em></div>
            <small>Respuesta al momento sobre el launcher, tus juegos y VANTS.</small>
            <button type="button" onClick={d.abrirIA}>ABRIR AYUDA IA</button>
          </div>
          <button type="button" className="vx-link" onClick={() => d.ir("legal")}>Términos y privacidad →</button>
        </aside>
      </div>
    </div>
  );
}

/* ───────────── 15, 22–25 · Torneos y competición ───────────── */
function premio(p?: TorneoDesktopItem["prize"]) {
  if (!p) return "Puntos VANTS";
  if (p.label) return p.label;
  if (p.value && p.value > 0) return `${p.value.toLocaleString("es-ES")} ${p.currency || "USD"}`;
  return "Puntos VANTS";
}
function falta(iso?: string | null) {
  if (!iso) return "Por anunciar";
  const ms = Date.parse(iso) - Date.now();
  if (Number.isNaN(ms)) return "Por anunciar";
  if (ms <= 0) return "Ya empezó";
  const dd = Math.floor(ms / 86_400_000), h = Math.floor((ms % 86_400_000) / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000);
  return dd ? `${String(dd).padStart(2, "0")}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m` : `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
}
const fecha = (iso?: string | null, op: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) => (iso && !Number.isNaN(Date.parse(iso)) ? new Date(iso).toLocaleDateString("es-ES", op).toUpperCase() : "POR ANUNCIAR");
const ESTADO: Record<string, string> = { ongoing: "EN CURSO", upcoming: "INSCRIPCIÓN ABIERTA", finished: "FINALIZADO" };
const abrirT = (t: TorneoDesktopItem) => openInApp(`https://vants.cc/torneos/${t.slug}`);

function useOrden(torneos: TorneoDesktopItem[]) {
  return useMemo(() => {
    const peso = (t: TorneoDesktopItem) => (t.estado === "ongoing" ? 0 : t.estado === "upcoming" ? 1 : 2);
    return [...torneos].sort((a, b) => peso(a) - peso(b) || (Date.parse(a.inicia_at || "") || 0) - (Date.parse(b.inicia_at || "") || 0));
  }, [torneos]);
}

function HeroeTorneo({ t, etiqueta }: { t: TorneoDesktopItem | null; etiqueta: string }) {
  if (!t) return <section className="vx-card vx-to-heroe"><Vacio t="No hay torneos publicados" p="Crea el tuyo en vants.cc con brackets automáticos y resultados en vivo."><button type="button" className="vx-btn-rojo" onClick={() => openInApp("https://vants.cc/torneos/crear")}>CREAR TORNEO</button></Vacio></section>;
  return (
    <section className="vx-card vx-to-heroe">
      <div className="vx-to-heroe-txt">
        <span className="vx-sub">{etiqueta}</span>
        <strong className="vx-to-nombre grande">{t.nombre.toUpperCase()}</strong>
        <div className="vx-mas-fila">
          <div><small>FECHA</small><strong>{fecha(t.inicia_at)}</strong></div>
          <div><small>PREMIO</small><strong className="oro">{premio(t.prize)}</strong></div>
          <div><small>ESTADO</small><em className={t.estado}>{ESTADO[t.estado] || t.estado}</em></div>
        </div>
        <div className="vx-mas-fila">
          <button type="button" className="vx-btn-rojo" onClick={() => abrirT(t)}>{t.estado === "finished" ? "VER RESULTADOS" : t.estado === "ongoing" ? "VER EN VIVO" : "INSCRIBIRSE"}</button>
          {t.estado === "upcoming" && <div><small>EMPIEZA EN</small><strong className="grande">{falta(t.inicia_at)}</strong></div>}
        </div>
      </div>
      <img src="/img/ui/hero-vants.jpg" alt="" className="vx-to-arte" />
    </section>
  );
}

function TarjetaTorneo({ t, i }: { t: TorneoDesktopItem; i: number }) {
  return (
    <div className={"vx-mas-evento c" + (i % 3)}>
      <div className="vx-cab"><strong>{t.nombre.toUpperCase()}</strong><em className={t.estado}>{ESTADO[t.estado] || t.estado}</em></div>
      <small>Premio: {premio(t.prize)} · {(t.formato || "5v5")} · {t.region || "LATAM"}</small>
      <div className="vx-mas-evento-pie"><span><b>{fecha(t.inicia_at)}</b> · {t.inscritos ?? 0}/{t.max_equipos ?? 16} equipos</span><button type="button" onClick={() => abrirT(t)}>{t.estado === "upcoming" ? "INSCRIBIRSE" : "VER"}</button></div>
    </div>
  );
}

function Agenda({ lista, vacio }: { lista: TorneoDesktopItem[]; vacio: string }) {
  if (!lista.length) return <p className="vx-vacio">{vacio}</p>;
  return (
    <ul className="vx-mas-agenda">
      {lista.map((t) => {
        const ms = Date.parse(t.inicia_at || "") - Date.now();
        const etiqueta = t.estado === "ongoing" ? "EN VIVO" : t.estado === "finished" ? "FINALIZADO" : !Number.isNaN(ms) && ms < 86_400_000 ? `EN ${falta(t.inicia_at)}` : fecha(t.inicia_at);
        return (
          <li key={t.slug} className={t.estado}>
            <button type="button" onClick={() => abrirT(t)}>
              <em>{etiqueta}</em>
              <strong>{t.nombre}</strong>
              <small>{(t.game?.nombre || t.game?.slug || "VANTS")} · {t.formato || "5v5"} · {premio(t.prize)}</small>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function VistaPartidos({ d }: { d: DatosMas }) {
  const o = useOrden(d.torneos);
  const abiertos = o.filter((t) => t.estado !== "finished");
  return (
    <div className="vx vx-mas">
      <Titulo t="PARTIDOS Y TORNEOS" pill="TEMPORADA · PRÓXIMOS" />
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <HeroeTorneo t={abiertos[0] || o[0] || null} etiqueta="TORNEO DESTACADO" />
          <section className="vx-card">
            <div className="vx-cab"><h3>PRÓXIMOS EVENTOS</h3></div>
            <div className="vx-mas-eventos">{abiertos.slice(1, 3).map((t, i) => <TarjetaTorneo key={t.slug} t={t} i={i} />)}{abiertos.length < 2 && <p className="vx-vacio">No hay más eventos publicados.</p>}</div>
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>CALENDARIO</h3><span className="vx-link-gris">Por fecha</span></div>
          <Agenda lista={abiertos} vacio="No hay torneos próximos." />
        </aside>
      </div>
    </div>
  );
}

export function VistaLigas({ d }: { d: DatosMas }) {
  const o = useOrden(d.torneos);
  const tabla = [...d.jugadores].filter((j) => j.elo != null).sort((a, b) => (b.elo || 0) - (a.elo || 0)).slice(0, 6);
  const sig = o.find((t) => t.estado !== "finished") || null;
  const rr = d.v?.rr ?? null;
  return (
    <div className="vx vx-mas">
      <Titulo t="LIGAS Y CLASIFICACIÓN" pill="TEMPORADA VANTS" />
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <section className="vx-card">
            <div className="vx-cab"><h3>CLASIFICACIÓN POR ELO</h3><span className="vx-link-gris">Jugadores VANTS</span></div>
            {tabla.length ? (
              <table className="vx-mas-tabla liga">
                <thead><tr><th>#</th><th>Jugador</th><th>Nivel</th><th>XP</th><th>ELO</th></tr></thead>
                <tbody>{tabla.map((j, i) => <tr key={j.pid} className={"p" + (i + 1) + (j.nick === d.miNick ? " yo" : "")}><td>{String(i + 1).padStart(2, "0")}</td><td><span className="vx-tabla-j"><Img src={j.avatar} alt={j.nick} className="vx-tabla-av" /><b>{j.nick}</b></span></td><td>{j.nivel ?? "—"}</td><td>{fmt(j.xp)}</td><td><b>{fmt(j.elo)}</b></td></tr>)}</tbody>
              </table>
            ) : <Vacio t="Todavía no hay ELO" p="La clasificación aparece cuando los jugadores tengan ELO en VANTS." />}
          </section>
          <div className="vx-mas-dos">
            <section className="vx-card">
              <div className="vx-cab"><h3>TU RANGO</h3></div>
              <div className="vx-mas-rango">
                {d.v?.icono ? <img src={d.v.icono} alt="" /> : <span className="vx-rango-sin" />}
                <div><small>TU RANGO</small><strong>{d.v?.tier || "Sin rango"}</strong>{rr != null && <><span className="vx-to-barra"><i style={{ width: `${Math.min(100, rr)}%` }} /></span><small>{rr} / 100 RR</small></>}</div>
              </div>
              <small className="vx-nota">Rango máximo: <b>{d.v?.pico || "—"}</b></small>
            </section>
            <section className="vx-card">
              <div className="vx-cab"><h3>APÚNTATE</h3></div>
              {sig ? (
                <>
                  <div className="vx-mas-resumen"><small>PRÓXIMO TORNEO</small><strong>{sig.nombre.toUpperCase()}</strong><span>{sig.formato || "5v5"} · {ESTADO[sig.estado] || sig.estado}</span></div>
                  <button type="button" className="vx-btn-rojo grande" onClick={() => abrirT(sig)}>✕ {sig.estado === "ongoing" ? "VER TORNEO" : "INSCRIBIRSE"}<small>{sig.inscritos ?? 0}/{sig.max_equipos ?? 16} equipos</small></button>
                </>
              ) : <p className="vx-vacio">No hay torneos abiertos.</p>}
            </section>
          </div>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>ACTIVIDAD RECIENTE</h3></div>
          <Agenda lista={[...o.filter((t) => t.estado !== "finished").slice(0, 1), ...o.filter((t) => t.estado === "finished")].slice(0, 5)} vacio="Sin actividad todavía." />
        </aside>
      </div>
    </div>
  );
}

export function VistaCopas({ d }: { d: DatosMas }) {
  const o = useOrden(d.torneos);
  const abiertos = o.filter((t) => t.estado !== "finished");
  const top = [...d.jugadores].sort((a, b) => (b.xp || 0) - (a.xp || 0)).slice(0, 4);
  const mio = d.equipos.find((e) => e.jugadores?.some((j) => j.nickname.toLowerCase() === d.miNick.toLowerCase()));
  return (
    <div className="vx vx-mas">
      <Titulo t="COPAS DE LA COMUNIDAD" pill="TORNEOS ACTIVOS" />
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <HeroeTorneo t={abiertos[0] || null} etiqueta="COPA DESTACADA" />
          <section className="vx-card">
            <div className="vx-cab"><h3>TODAS LAS COPAS</h3><span className="vx-link-gris">{abiertos.length} abiertas</span></div>
            <div className="vx-mas-eventos tres">{abiertos.slice(0, 3).map((t, i) => <TarjetaTorneo key={t.slug} t={t} i={i} />)}{!abiertos.length && <p className="vx-vacio">No hay copas abiertas.</p>}</div>
          </section>
        </div>
        <div className="vx-dir-izq">
          <aside className="vx-card vx-dir-lado">
            <div className="vx-cab"><h3>CLASIFICACIÓN DE LA COMUNIDAD</h3><span className="vx-link-gris">Por XP</span></div>
            <ul className="vx-mas-top">{top.map((j, i) => <li key={j.pid} className={"p" + (i + 1)}><b>#{i + 1}</b><Img src={j.avatar} alt={j.nick} className="vx-tabla-av" /><strong>{j.nick}</strong><span>{fmt(j.xp)} XP</span></li>)}</ul>
          </aside>
          <section className="vx-card">
            <div className="vx-cab"><h3>MI EQUIPO</h3></div>
            <small className="vx-nota">{mio ? `${mio.nombre.toUpperCase()} · ${mio.jugadores?.length ?? 0} jugadores` : "No estás en ningún equipo de VANTS."}</small>
          </section>
        </div>
      </div>
    </div>
  );
}

export function VistaAgenda({ d }: { d: DatosMas }) {
  const o = useOrden(d.torneos);
  const sig = o.find((t) => t.estado !== "finished") || null;
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => { const t = window.setInterval(() => setAhora(Date.now()), 1000); return () => window.clearInterval(t); }, []);
  const ms = sig ? Date.parse(sig.inicia_at || "") - ahora : NaN;
  const reloj = Number.isNaN(ms) ? "--:--:--" : ms <= 0 ? "EN VIVO" : `${String(Math.floor(ms / 3_600_000)).padStart(2, "0")}h ${String(Math.floor((ms % 3_600_000) / 60_000)).padStart(2, "0")}m ${String(Math.floor((ms % 60_000) / 1000)).padStart(2, "0")}s`;
  return (
    <div className="vx vx-mas">
      <Titulo t="PRÓXIMOS PARTIDOS" pill="AGENDA DE TORNEOS" />
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <section className="vx-card vx-mas-vs">
            {sig ? (
              <>
                <div className="vx-mas-vs-izq">
                  <span className="vx-sub">PRÓXIMO TORNEO</span>
                  <strong className="vx-to-nombre grande">{sig.nombre.toUpperCase()}</strong>
                  <div className="vx-mas-kpis"><Kpi k="Juego" v={(sig.game?.nombre || sig.game?.slug || "VANTS").toUpperCase()} /><Kpi k="Formato" v={(sig.formato || "5v5").toUpperCase()} /><Kpi k="Premio" v={premio(sig.prize)} tono="oro" /></div>
                </div>
                <div className="vx-mas-vs-der"><small>EMPIEZA EN</small><strong>{reloj}</strong><span>{fecha(sig.inicia_at, { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></div>
              </>
            ) : <Vacio t="No hay partidos programados" p="Los cruces de equipos todavía no se publican en el launcher; aquí verás los próximos torneos." />}
          </section>
          <section className="vx-card">
            <div className="vx-cab"><h3>TORNEOS</h3></div>
            <div className="vx-mas-opciones">
              {o.slice(0, 3).map((t) => <button key={t.slug} type="button" className="vx-modo boton" onClick={() => abrirT(t)}><span className="vx-modo-ico" /><div><strong>{t.nombre.toUpperCase()}</strong><small>{t.max_equipos ?? 16} equipos · {ESTADO[t.estado] || t.estado}</small></div>{t.estado === "ongoing" && <i />}</button>)}
              {sig && <button type="button" className="vx-jugar vx-mas-jugar" onClick={() => abrirT(sig)}><strong>✕ VER TORNEO</strong><small>Brackets y resultados en vants.cc</small></button>}
            </div>
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>AGENDA</h3><span className="vx-link-gris">Próximos</span></div>
          <Agenda lista={o.filter((t) => t.estado !== "finished")} vacio="Nada programado." />
        </aside>
      </div>
    </div>
  );
}

export function VistaEventos({ d }: { d: DatosMas }) {
  const o = useOrden(d.torneos);
  const sig = o.find((t) => t.estado !== "finished") || null;
  const hoy = new Date();
  const lunes = new Date(hoy); lunes.setHours(0, 0, 0, 0); lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
  const dias = Array.from({ length: 7 }, (_, i) => { const x = new Date(lunes); x.setDate(lunes.getDate() + i); return x; });
  const delDia = (x: Date) => o.filter((t) => { const f = t.inicia_at ? new Date(t.inicia_at) : null; return f && f.toDateString() === x.toDateString(); });
  return (
    <div className="vx vx-mas">
      <Titulo t="MIS EVENTOS" pill="CALENDARIO Y PRÓXIMOS" />
      <div className="vx-dir-grid">
        <div className="vx-dir-izq">
          <HeroeTorneo t={sig} etiqueta="PRÓXIMO EVENTO" />
          <section className="vx-card">
            <div className="vx-cab"><h3>CALENDARIO DE LA SEMANA</h3><span className="vx-link-gris">{hoy.toLocaleDateString("es-ES", { month: "long" }).toUpperCase()}</span></div>
            <div className="vx-mas-semana">
              {dias.map((x) => {
                const ev = delDia(x);
                return (
                  <div key={x.toISOString()} className={(x.toDateString() === hoy.toDateString() ? "hoy " : "") + (ev.length ? "con" : "")} title={ev.map((t) => t.nombre).join(", ")}>
                    <small>{x.toLocaleDateString("es-ES", { weekday: "short" }).toUpperCase()}</small><strong>{x.getDate()}</strong><i>{ev.map((t) => <b key={t.slug} />)}</i>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
        <aside className="vx-card vx-dir-lado">
          <div className="vx-cab"><h3>EVENTOS</h3><span className="vx-link-gris">{o.length}</span></div>
          <p className="vx-nota">Tus inscripciones se gestionan en vants.cc; aquí ves todos los eventos y su estado.</p>
          <Agenda lista={o} vacio="No hay eventos." />
        </aside>
      </div>
    </div>
  );
}
