import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { InsigniaCatalogItem, JugadorItem, PartidaValo, ProgresoValorant } from "./vantsApi";
import { CATEGORIAS_ARMA, cargarCatalogo, clave, type AgenteCat, type ArmaCat, type Catalogo } from "./valorantCatalogo";

/**
 * Pantallas del tracker de VALORANT (portada del launcher y panel del perfil):
 * Resumen · Combate · Agentes · Mapas · Armas · Clasificación.
 * Cifras del jugador: /int/progreso (VantsTracker). Agentes, armas, skins y mapas: valorant-api.com.
 * Nada es inventado: lo que no tiene datos lo dice.
 */

export type Vista = "resumen" | "combate" | "agentes" | "mapas" | "armas" | "clasificacion";
export const VISTAS: { id: Vista; label: string }[] = [
  { id: "resumen", label: "RESUMEN" },
  { id: "combate", label: "COMBATE" },
  { id: "agentes", label: "AGENTES" },
  { id: "mapas", label: "MAPAS" },
  { id: "armas", label: "ARMAS" },
  { id: "clasificacion", label: "CLASIFICACIÓN" },
];

export const ROLES: [string, string][] = [["Todos", "TODOS"], ["Duelista", "DUELISTAS"], ["Iniciador", "INICIADORES"], ["Controlador", "CONTROLADORES"], ["Centinela", "CENTINELAS"]];
export const CATEGORIAS: [string, string][] = [
  ["Todas", "TODAS"], ["Sidearm", "PISTOLAS"], ["SMG", "SUBFUSILES"], ["Shotgun", "ESCOPETAS"], ["Rifle", "RIFLES"], ["Sniper", "FRANCOS"], ["Heavy", "PESADAS"], ["Melee", "CUCHILLO"],
];
export const PESTANAS_CLASIF: [string, string][] = [["clasificacion", "CLASIFICACIÓN"], ["insignias", "INSIGNIAS"]];

interface Resumen { nombre: string; partidas: number; victorias: number; kills: number; muertes: number; asistencias: number; acs: number[] }

const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null);
const media = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const num = (v: number | null | undefined, dec = 0, suf = "") =>
  v == null || Number.isNaN(v) ? "—" : v.toLocaleString("es-VE", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;

export function agrupar(partidas: PartidaValo[], campo: "agente" | "mapa"): Resumen[] {
  const m = new Map<string, Resumen>();
  for (const p of partidas) {
    const k = p[campo];
    if (!k) continue;
    const a = m.get(clave(k)) || { nombre: k, partidas: 0, victorias: 0, kills: 0, muertes: 0, asistencias: 0, acs: [] };
    a.partidas++; if (p.victoria) a.victorias++;
    a.kills += p.kills; a.muertes += p.muertes; a.asistencias += p.asistencias;
    if (p.acs != null) a.acs.push(p.acs);
    m.set(clave(k), a);
  }
  return [...m.values()].sort((a, b) => b.partidas - a.partidas || b.victorias - a.victorias);
}

function Anillo({ valor, etiqueta = "% victorias", color = "#1fd3a4", texto, grande = false }: { valor: number | null; etiqueta?: string; color?: string; texto?: string; grande?: boolean }) {
  const r = 34, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, valor ?? 0));
  return (
    <div className={"vx-anillo" + (grande ? " grande" : "")}>
      <svg viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r={r} className="vx-anillo-fondo" />
        <circle cx="42" cy="42" r={r} className="vx-anillo-valor" style={{ stroke: color }} strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 42 42)" />
      </svg>
      <div>{etiqueta && <small>{etiqueta}</small>}<strong>{texto ?? num(valor, 1, "%")}</strong></div>
    </div>
  );
}

function Img({ src, alt = "", className, texto }: { src?: string | null; alt?: string; className: string; texto: string }) {
  const [fallo, setFallo] = useState(false);
  useEffect(() => setFallo(false), [src]);
  if (src && !fallo) return <img className={className} src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFallo(true)} />;
  return <span className={className + " vx-sin-arte"} aria-hidden="true">{texto.slice(0, 2).toUpperCase()}</span>;
}

const Vacio = ({ children }: { children: ReactNode }) => <p className="vx-vacio">{children}</p>;
const Cab = ({ titulo, children }: { titulo: string; children?: ReactNode }) => (
  <div className="vx-cab"><h3>{titulo}</h3>{children}</div>
);
const Kpi = ({ k, v, tono }: { k: string; v: ReactNode; tono?: string }) => (
  <div className={"vx-kpi" + (tono ? " " + tono : "")}><small>{k}</small><strong>{v}</strong></div>
);

interface Props {
  v: ProgresoValorant | null;
  cargando: boolean;
  propio: boolean;
  jugadores?: JugadorItem[];
  miNick?: string;
  insignias?: number;
  /** Catálogo de insignias VANTS y las que tiene el jugador (códigos). */
  insigniasCat?: InsigniaCatalogItem[];
  misInsignias?: string[];
  /** Abre VALORANT desde la biblioteca del launcher (null fuera de VANTS PC). */
  jugar?: (() => void) | null;
  /** Sección y filtro controlados desde la portada (su barra superior). */
  vista?: Vista;
  filtro?: string;
  irA?: (v: Vista) => void;
  sinPestanas?: boolean;
}

export function PanelValorant(props: Props) {
  const { v, cargando, propio, jugadores = [], miNick = "", insignias = 0, insigniasCat = [], misInsignias = [], jugar = null, sinPestanas = false } = props;
  const [vistaPropia, setVista] = useState<Vista>("resumen");
  const vista = props.vista ?? vistaPropia;
  const irA = props.irA ?? setVista;
  const [cat, setCat] = useState<Catalogo>({ agentes: [], armas: [], mapas: [] });
  useEffect(() => { void cargarCatalogo().then(setCat); }, []);

  const partidas: PartidaValo[] = v?.partidas || [];
  const porAgente = useMemo(() => agrupar(partidas, "agente"), [partidas]);
  const porMapa = useMemo(() => agrupar(partidas, "mapa"), [partidas]);
  const agenteCat = useMemo(() => new Map(cat.agentes.map((a) => [clave(a.nombre), a])), [cat.agentes]);
  const arte = (nombre: string | null) => (nombre ? agenteCat.get(clave(nombre)) : undefined);

  const s = v?.stats || {};
  const ultimas = partidas.reduce((t, p) => ({ k: t.k + p.kills, d: t.d + p.muertes, a: t.a + p.asistencias, w: t.w + (p.victoria ? 1 : 0) }), { k: 0, d: 0, a: 0, w: 0 });
  // Con la cuenta de Riot conectada, el servidor manda totales de todo el historial leído.
  const conTotales = v?.fuente === "riot" && s.kills != null && s.muertes != null;
  const tot = conTotales ? { k: s.kills ?? 0, d: s.muertes ?? 0, a: s.asistencias ?? 0, w: ultimas.w } : ultimas;
  const acsLista = partidas.map((p) => p.acs).filter((x): x is number => x != null);
  const comp = v?.competitivas ?? null;
  const vic = v?.victorias ?? null;
  const d: Datos = {
    v, partidas, porAgente, porMapa, arte, cat, jugar, irA, cargando,
    winRate: conTotales && s.winrate != null ? s.winrate : comp && vic != null ? pct(vic, comp) : pct(tot.w, partidas.length),
    ganadas: vic ?? tot.w,
    perdidas: conTotales && s.derrotas != null ? s.derrotas : comp != null && vic != null ? comp - vic : partidas.length - tot.w,
    kd: s.kd ?? (tot.d ? tot.k / tot.d : null),
    hs: s.hs ?? null,
    acsLista, acsMedio: media(acsLista), tot,
    sinPartidas: propio ? (cargando ? "Cargando tus partidas…" : "Sin partidas recientes. Conecta tu cuenta de Riot para importarlas.") : "Las partidas solo se ven en el perfil propio.",
  };

  return (
    <div className="vx">
      {!sinPestanas && (
        <div className="vx-pestanas" role="tablist" aria-label="Secciones de VALORANT">
          {VISTAS.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={vista === x.id} className={vista === x.id ? "activo" : undefined} onClick={() => setVista(x.id)}>{x.label}</button>
          ))}
        </div>
      )}
      {vista === "resumen" && <VistaResumen d={d} />}
      {vista === "combate" && <VistaCombate d={d} />}
      {vista === "agentes" && <VistaAgentes d={d} rolFuera={props.filtro} />}
      {vista === "mapas" && <VistaMapas d={d} />}
      {vista === "armas" && <VistaArmas d={d} catFuera={props.filtro} />}
      {vista === "clasificacion" && <VistaClasificacion d={d} jugadores={jugadores} miNick={miNick} insignias={insignias} insigniasCat={insigniasCat} misInsignias={misInsignias} pestana={props.filtro || "clasificacion"} />}
    </div>
  );
}

interface Datos {
  v: ProgresoValorant | null; partidas: PartidaValo[]; porAgente: Resumen[]; porMapa: Resumen[];
  arte: (n: string | null) => AgenteCat | undefined; cat: Catalogo; jugar: (() => void) | null; irA: (v: Vista) => void; cargando: boolean;
  winRate: number | null; ganadas: number; perdidas: number; kd: number | null; hs: number | null;
  acsLista: number[]; acsMedio: number | null; tot: { k: number; d: number; a: number; w: number }; sinPartidas: string;
}

const TIERS_ID: [string, number][] = [["hierro", 3], ["bronce", 6], ["plata", 9], ["oro", 12], ["platino", 15], ["diamante", 18], ["ascendente", 21], ["inmortal", 24], ["radiante", 27]];
/** Icono oficial (valorant-api) de un rango por su nombre en español: «Bronce», «Oro 2», «Radiante»… */
export function iconoRango(nombre: string | null | undefined): string | null {
  const n = (nombre || "").toLowerCase().trim();
  const base = TIERS_ID.find(([k]) => n.startsWith(k));
  if (!base) return null;
  const div = Number(n.match(/\b([123])\b/)?.[1] || 1);
  const id = base[1] === 27 ? 27 : base[1] + div - 1;
  return `https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04/${id}/largeicon.png`;
}

/** Agentes del diseño de la portada mientras no hay partidas: Omen al centro, Jett y Reyna al lado. */
const AGENTES_PORTADA = ["Omen", "Jett", "Reyna"];

function RangoMini({ v }: { v: ProgresoValorant | null }) {
  return v?.icono ? <img className="vx-rango-mini" src={v.icono} alt="" /> : <span className="vx-rango-mini vx-sin-arte" aria-hidden="true" />;
}

/* ───────────── 1 · Resumen ───────────── */
function VistaResumen({ d }: { d: Datos }) {
  const top = d.porAgente[0];
  const topCat = top ? d.arte(top.nombre) : undefined;
  return (
    <div className="vx-resumen">
      <section className="vx-card vx-heroe">
        <div className="vx-heroe-txt">
          <small className="vx-eti">AGENTE PRINCIPAL</small>
          {top ? (
            <>
              <h2 className="vx-nombre">{top.nombre.toUpperCase()} <span>{top.partidas} PARTIDAS RECIENTES</span></h2>
              <hr />
              <div className="vx-fila-cifras">
                <Kpi k="% victorias" v={num(pct(top.victorias, top.partidas), 1, "%")} />
                <Kpi k="K/D" v={num(top.muertes ? top.kills / top.muertes : null, 2)} />
                <Kpi k="ACS medio" v={num(media(top.acs), 0)} />
              </div>
              {topCat && (
                <>
                  <small className="vx-sub">Habilidades</small>
                  <div className="vx-habs-mini">
                    {topCat.habilidades.map((h) => (
                      <span key={h.slot + h.nombre} title={h.nombre}><Img className="vx-hab-mini" src={h.icono} texto={h.slot} /><b>{h.slot}</b></span>
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <Vacio>{d.cargando ? "Cargando tus partidas…" : "Juega competitivas para ver tu agente principal."}</Vacio>
          )}
        </div>
        {top
          ? <Img className="vx-heroe-arte" src={topCat?.retrato} texto={top.nombre} />
          : d.arte(AGENTES_PORTADA[0])?.retrato && <img className="vx-heroe-arte vx-arte-guia" src={d.arte(AGENTES_PORTADA[0])!.retrato!} alt="" aria-hidden="true" />}
      </section>

      <div className="vx-secundarios">
        {[1, 2].map((i) => {
          const a = d.porAgente[i];
          return (
            <section key={i} className={"vx-card vx-agente-mini" + (i === 2 ? " alt" : "")}>
              {a ? (
                <>
                  <div><h4>{a.nombre.toUpperCase()}</h4><small>% victorias</small><strong>{num(pct(a.victorias, a.partidas), 2, "%")}</strong></div>
                  <Img className="vx-agente-mini-arte" src={d.arte(a.nombre)?.retrato} texto={a.nombre} />
                </>
              ) : (
                <>
                  <div><h4>{AGENTES_PORTADA[i].toUpperCase()}</h4><small>% victorias</small><strong>—</strong></div>
                  {d.arte(AGENTES_PORTADA[i])?.retrato && <img className="vx-agente-mini-arte vx-arte-guia" src={d.arte(AGENTES_PORTADA[i])!.retrato!} alt="" aria-hidden="true" />}
                </>
              )}
            </section>
          );
        })}
      </div>

      <section className="vx-card vx-ultimas">
        <Cab titulo="ÚLTIMAS PARTIDAS"><button type="button" className="vx-link" onClick={() => d.irA("combate")}>Ver todas</button></Cab>
        <small className="vx-grupo"><i /> RECIENTES</small>
        {d.partidas.length === 0 ? <Vacio>{d.sinPartidas}</Vacio> : (
          <ul className="vx-lista">
            {d.partidas.slice(0, 8).map((p, i) => (
              <li key={i} className={p.victoria ? "gana" : "pierde"}>
                <Img className="vx-ico-agente" src={d.arte(p.agente)?.icono} texto={p.agente || "?"} />
                <div className="vx-lista-mapa"><strong>{(p.mapa || "—").toUpperCase()}</strong><span>{p.marcador || (p.victoria ? "Victoria" : "Derrota")}</span></div>
                <div className="vx-lista-kda"><small>K / D / A</small><strong>{p.kills} / {p.muertes} / {p.asistencias}</strong></div>
                <RangoMini v={d.v} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="vx-card vx-overview">
        <Cab titulo="RESUMEN COMPETITIVO"><span className="vx-pill">{d.v?.region ? `COMPETITIVO · ${d.v.region.toUpperCase()}` : "COMPETITIVO"}</span></Cab>
        <div className="vx-overview-top">
          <Anillo valor={d.winRate} grande />
          <div className="vx-wl gana"><strong>{num(d.ganadas)}</strong> VICTORIAS</div>
          <div className="vx-wl pierde"><strong>{num(d.perdidas)}</strong> DERROTAS</div>
        </div>
        <div className="vx-kpis3">
          <Kpi k="Kills" v={num(d.tot.k)} tono="barra" />
          <Kpi k="% headshot" v={num(d.hs, 1, "%")} tono="barra" />
          <Kpi k="Muertes" v={num(d.tot.d)} tono="barra" />
          <Kpi k="K/D" v={num(d.kd, 2)} tono="barra" />
          <Kpi k="Asistencias" v={num(d.tot.a)} tono="barra" />
          <Kpi k="ACS medio" v={num(d.acsMedio, 0)} tono="barra" />
        </div>
      </section>

      <div className="vx-rangos">
        <section className="vx-card vx-rango">
          <small className="vx-eti">RANGO</small>
          {d.v?.icono ? <img src={d.v.icono} alt="" /> : <span className="vx-rango-sin" aria-hidden="true" />}
          <strong>{(d.v?.tier || "Sin rango").toUpperCase()}</strong>
          {d.v?.rr != null && <span>{d.v.rr} RR</span>}
        </section>
        <section className="vx-card vx-pico">
          <small className="vx-eti">RANGO MÁXIMO</small>
          {(() => {
            // El rango máximo nunca es menor que el actual: sin dato de pico se usa el rango de ahora.
            const pico = d.v?.pico || d.v?.tier || null;
            const ico = d.v?.pico ? iconoRango(d.v.pico) : d.v?.icono || iconoRango(d.v?.tier);
            return <>{ico ? <img src={ico} alt="" /> : null}<strong>{(pico || "—").toUpperCase()}</strong></>;
          })()}
          <span>Logros {d.v?.logros ? `${d.v.logros.conseguidos}/${d.v.logros.total}` : "—"}</span>
        </section>
      </div>
    </div>
  );
}

/* ───────────── 2 · Combate ───────────── */
function Linea({ valores }: { valores: number[] }) {
  if (valores.length < 2) return <span className="vx-linea-vacia">Faltan partidas</span>;
  const w = 220, h = 70, min = Math.min(...valores), max = Math.max(...valores), r = max - min || 1;
  const pts = [...valores].reverse().map((y, i, l) => `${(i / (l.length - 1)) * w},${h - ((y - min) / r) * (h - 12) - 6}`);
  return (
    <svg className="vx-linea" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-label="ACS de tus últimas partidas">
      <polyline points={pts.join(" ")} />
    </svg>
  );
}

const MODOS = [
  { id: "comp", nombre: "COMPETITIVO", sub: "5v5 · partidas con rango", real: true },
  { id: "unr", nombre: "SIN CLASIFICACIÓN", sub: "No lo registra VantsTracker", real: false },
  { id: "dm", nombre: "DEATHMATCH", sub: "No lo registra VantsTracker", real: false },
  { id: "spike", nombre: "SPIKE RUSH", sub: "No lo registra VantsTracker", real: false },
];

function VistaCombate({ d }: { d: Datos }) {
  const mejor = d.partidas.reduce<PartidaValo | null>((m, x) => (x.acs != null && (!m || (m.acs ?? 0) < x.acs) ? x : m), null);
  const racha = (() => { let n = 0; for (const x of d.partidas) { if (x.victoria) n++; else break; } return n; })();
  const top = d.porAgente[0];
  return (
    <div className="vx-combate">
      <div className="vx-combate-izq">
        <div className="vx-titulo-seccion"><h2>COMBATE Y PARTIDAS</h2><span className="vx-pill">COMPETITIVO · ÚLTIMAS {d.partidas.length}</span></div>
        <section className="vx-card vx-cmb-over">
          <Cab titulo="RESUMEN DE COMBATE" />
          <div className="vx-cmb-cuerpo">
            <div className="vx-cmb-kpis">
              <Kpi k="ACS medio" v={num(d.acsMedio, 0)} tono="caja" />
              <Kpi k="K/D" v={num(d.kd, 2)} tono="caja" />
              <Kpi k="% headshot" v={num(d.hs, 1, "%")} tono="caja" />
              <Kpi k="Mejor ACS" v={num(mejor?.acs ?? null)} tono="caja" />
              <Kpi k="Racha de victorias" v={racha} tono="caja" />
              <div className="vx-kpi caja vx-cmb-graf"><small>ACS por partida</small><Linea valores={d.acsLista} /></div>
            </div>
            {top && <Img className="vx-cmb-arte" src={d.arte(top.nombre)?.retrato} texto={top.nombre} />}
          </div>
        </section>
        <section className="vx-card vx-cmb-modos">
          <Cab titulo="MODOS DE JUEGO"><small className="vx-link-gris">VantsTracker</small></Cab>
          <div className="vx-modos-grid">
            {MODOS.map((m) => (
              <div key={m.id} className={"vx-modo" + (m.real ? " activo" : "")}>
                {m.real ? <RangoMini v={d.v} /> : <span className="vx-modo-ico" aria-hidden="true" />}
                <div><strong>{m.nombre}</strong><small>{m.real && d.v?.tier ? `${d.v.tier}${d.v.rr != null ? ` · ${d.v.rr} RR` : ""}` : m.sub}</small></div>
                {m.real && <i aria-hidden="true" />}
              </div>
            ))}
            {d.jugar ? (
              <button type="button" className="vx-jugar" onClick={d.jugar}>
                <strong>✕ JUGAR VALORANT</strong>
                <small>Abre el juego desde tu biblioteca de VANTS PC</small>
              </button>
            ) : (
              <p className="vx-nota vx-jugar-nota">Abre VALORANT desde VANTS PC para jugar desde aquí.</p>
            )}
          </div>
        </section>
      </div>
      <section className="vx-card vx-cartas">
        <Cab titulo="PARTIDAS"><small className="vx-link-gris">Recientes</small></Cab>
        {d.partidas.length === 0 ? <Vacio>{d.sinPartidas}</Vacio> : (
          <ul>
            {d.partidas.map((x, i) => (
              <li key={i} className={x.victoria ? "gana" : "pierde"}>
                <div className="vx-carta-res">
                  <strong>{x.victoria ? "VICTORIA" : "DERROTA"}</strong>
                  <small>{x.marcador || "—"}</small>
                  <small className="mapa">{(x.mapa || "").toUpperCase()}</small>
                  {mejor === x && <em>MEJOR PARTIDA</em>}
                </div>
                <Img className="vx-ico-agente lg" src={d.arte(x.agente)?.icono} texto={x.agente || "?"} />
                <div className="vx-lista-kda"><small>K / D / A</small><strong>{x.kills} / {x.muertes} / {x.asistencias}</strong></div>
                <div className="vx-lista-kda"><small>ACS</small><strong>{x.acs ?? "—"}</strong></div>
                <RangoMini v={d.v} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ───────────── 3 · Agentes ───────────── */
function VistaAgentes({ d, rolFuera }: { d: Datos; rolFuera?: string }) {
  const [rolPropio, setRol] = useState("Todos");
  const rol = rolFuera ?? rolPropio;
  const [sel, setSel] = useState<string | null>(null);
  const agentes = d.cat.agentes;
  const mio = useMemo(() => new Map(d.porAgente.map((a) => [clave(a.nombre), a])), [d.porAgente]);
  if (!agentes.length) return <section className="vx-card"><Vacio>Cargando agentes…</Vacio></section>;
  const lista = agentes.filter((a) => rol === "Todos" || clave(a.rol).startsWith(clave(rol)));
  const elegido = agentes.find((a) => a.nombre === sel) || (d.porAgente[0] && agentes.find((a) => clave(a.nombre) === clave(d.porAgente[0].nombre))) || agentes[0];
  const st = mio.get(clave(elegido.nombre));
  const totalRecientes = d.partidas.length;
  return (
    <div className="vx-agentes">
      <section className="vx-ag-lista">
        {rolFuera == null && (
          <div className="vx-filtros">
            {ROLES.map(([r, l]) => <button key={r} type="button" className={rol === r ? "activo" : undefined} onClick={() => setRol(r)}>{l}</button>)}
          </div>
        )}
        <div className="vx-ag-grid">
          {lista.map((a) => {
            const m = mio.get(clave(a.nombre));
            const activo = elegido.nombre === a.nombre;
            return (
              <button key={a.nombre} type="button" className={"vx-ag-carta" + (activo ? " activo" : "")} onClick={() => setSel(a.nombre)}>
                <Img className="vx-ag-busto" src={a.busto} texto={a.nombre} />
                {activo && <span className="vx-ag-chip">SELECCIONADO</span>}
                {!activo && m && <span className="vx-ag-chip gris">{m.partidas} PARTIDAS</span>}
                {a.rolIcono && <img className="vx-ag-rol-ico" src={a.rolIcono} alt="" />}
                <span className="vx-ag-txt"><strong>{a.nombre.toUpperCase()}</strong><small>{a.rol.toUpperCase()}</small></span>
              </button>
            );
          })}
        </div>
      </section>
      <section className="vx-card vx-ag-detalle">
        <Img className="vx-ag-det-arte" src={elegido.retrato} texto={elegido.nombre} />
        <div className="vx-ag-det-txt">
          <h2 className="vx-nombre grande">{elegido.nombre.toUpperCase()}</h2>
          <small className="vx-ag-rol">{elegido.rol.toUpperCase()}</small>
          <span className="vx-pill oscuro">{st ? `${st.partidas} PARTIDAS RECIENTES` : "SIN PARTIDAS RECIENTES"}</span>
          <small className="vx-sub">HABILIDADES</small>
          <div className="vx-habs">
            {elegido.habilidades.map((h) => (
              <div key={h.slot + h.nombre} className="vx-hab" title={h.descripcion}>
                <Img className="vx-hab-ico" src={h.icono} texto={h.slot} />
                <b>{h.slot}</b>
                <small>{h.nombre}</small>
              </div>
            ))}
          </div>
          <small className="vx-sub">TUS ESTADÍSTICAS</small>
          {st ? (
            <>
              <div className="vx-ag-stats">
                <Anillo valor={pct(st.victorias, st.partidas)} />
                <Kpi k="K/D" v={num(st.muertes ? st.kills / st.muertes : null, 2)} />
                <Kpi k="ACS medio" v={num(media(st.acs), 0)} />
                <Kpi k="Uso" v={num(pct(st.partidas, totalRecientes), 1, "%")} />
              </div>
              <div className="vx-barra-wl">
                <span className="gana" style={{ flex: st.victorias || 0.0001 }} />
                <span className="pierde" style={{ flex: st.partidas - st.victorias || 0.0001 }} />
              </div>
              <div className="vx-wl-txt"><span className="gana">{st.victorias} VICTORIAS</span><span className="pierde">{st.partidas - st.victorias} DERROTAS</span></div>
            </>
          ) : (
            <Vacio>No jugaste con {elegido.nombre} en tus partidas recientes.</Vacio>
          )}
          {d.jugar && <button type="button" className="vx-btn-teal" onClick={d.jugar}>JUGAR VALORANT <span aria-hidden="true">→</span></button>}
        </div>
      </section>
    </div>
  );
}

/* ───────────── 4 · Mapas ───────────── */
function VistaMapas({ d }: { d: Datos }) {
  const mapas = d.cat.mapas;
  const mio = useMemo(() => new Map(d.porMapa.map((m) => [clave(m.nombre), m])), [d.porMapa]);
  const [sel, setSel] = useState<string | null>(null);
  if (!mapas.length) return <section className="vx-card"><Vacio>Cargando mapas…</Vacio></section>;
  const elegido = mapas.find((m) => m.nombre === sel) || mapas.find((m) => clave(m.nombre) === clave(d.porMapa[0]?.nombre || "")) || mapas[0];
  const st = mio.get(clave(elegido.nombre));
  const jugados = mapas.filter((m) => mio.has(clave(m.nombre))).length;
  const mejor = [...d.porMapa].sort((a, b) => (pct(b.victorias, b.partidas) ?? 0) - (pct(a.victorias, a.partidas) ?? 0))[0];
  return (
    <div className="vx-mapas">
      <section className="vx-card">
        <Cab titulo="MAPAS DE COMPETITIVO"><span className="vx-pill">JUGADOS {jugados} / {mapas.length}</span></Cab>
        <div className="vx-mp-grid">
          {mapas.map((m) => {
            const r = mio.get(clave(m.nombre));
            return (
              <button key={m.nombre} type="button" className={"vx-mp-carta" + (elegido.nombre === m.nombre ? " activo" : "")} onClick={() => setSel(m.nombre)}>
                <Img className="vx-mp-img" src={m.icono} texto={m.nombre} />
                <span className="vx-mp-txt"><strong>{m.nombre.toUpperCase()}</strong><small>{r ? `${r.victorias}V · ${r.partidas - r.victorias}D · ${num(pct(r.victorias, r.partidas), 0, "%")}` : "Sin partidas recientes"}</small></span>
              </button>
            );
          })}
        </div>
      </section>
      <section className="vx-card vx-mp-detalle">
        <Img className="vx-mp-splash" src={elegido.splash} texto={elegido.nombre} />
        <div className="vx-mp-det-txt">
          <small className="vx-eti">MAPA</small>
          <h2 className="vx-nombre">{elegido.nombre.toUpperCase()}</h2>
          {elegido.coordenadas && <small className="vx-ag-rol">{elegido.coordenadas}</small>}
          {elegido.descripcion && <p className="vx-mp-desc">{elegido.descripcion}</p>}
          <small className="vx-sub">TUS PARTIDAS AQUÍ</small>
          {st ? (
            <div className="vx-kpis2">
              <Kpi k="% victorias" v={num(pct(st.victorias, st.partidas), 1, "%")} tono="barra" />
              <Kpi k="Victorias / derrotas" v={`${st.victorias} / ${st.partidas - st.victorias}`} tono="barra" />
              <Kpi k="K/D" v={num(st.muertes ? st.kills / st.muertes : null, 2)} tono="barra" />
              <Kpi k="ACS medio" v={num(media(st.acs), 0)} tono="barra" />
            </div>
          ) : <Vacio>No jugaste {elegido.nombre} en tus partidas recientes.</Vacio>}
          {mejor && <p className="vx-nota">Tu mejor mapa reciente: <strong>{mejor.nombre}</strong> ({num(pct(mejor.victorias, mejor.partidas), 0, "%")} de victorias).</p>}
        </div>
      </section>
    </div>
  );
}

/* ───────────── 5 · Armas ───────────── */
function VistaArmas({ d, catFuera }: { d: Datos; catFuera?: string }) {
  const [catPropia, setCat] = useState("Todas");
  const categoria = catFuera ?? catPropia;
  const [sel, setSel] = useState("Vandal");
  const [skin, setSkin] = useState(0);
  const armas = d.cat.armas;
  useEffect(() => setSkin(0), [sel]);
  if (!armas.length) return <section className="vx-card"><Vacio>Cargando armas…</Vacio></section>;
  const orden = Object.keys(CATEGORIAS_ARMA);
  const visibles = armas.filter((a) => categoria === "Todas" || a.categoria === categoria);
  const elegida: ArmaCat = armas.find((a) => a.nombre === sel && (categoria === "Todas" || a.categoria === categoria)) || visibles[0] || armas[0];
  const cats = orden.filter((c) => visibles.some((a) => a.categoria === c));
  const r0 = elegida.danos[0];
  const letal = [...elegida.danos].sort((a, b) => b.cuerpo - a.cuerpo)[0];
  const sk = elegida.skins[skin];
  const maxTot = Math.max(d.tot.k, d.tot.d, d.tot.a, 1);
  return (
    <div className="vx-armas">
      {catFuera == null && (
        <div className="vx-filtros vx-armas-filtros">
          {CATEGORIAS.map(([c, l]) => <button key={c} type="button" className={categoria === c ? "activo" : undefined} onClick={() => setCat(c)}>{l}</button>)}
        </div>
      )}
      <section className="vx-card vx-ar-top">
        <div className="vx-ar-top-txt">
          <small className="vx-eti">ARMA SELECCIONADA</small>
          <h2 className="vx-nombre grande">{elegida.nombre.toUpperCase()}</h2>
          <small className="vx-ag-rol">{(CATEGORIAS_ARMA[elegida.categoria] || elegida.categoria).toUpperCase()}{elegida.coste ? ` · ${elegida.coste.toLocaleString("es-VE")} CRÉDITOS` : ""}</small>
          <div className="vx-fila-cifras">
            <Kpi k="Cadencia" v={num(elegida.cadencia, 2, "/s")} />
            <Kpi k="Cargador" v={num(elegida.cargador)} />
            <Kpi k="Recarga" v={num(elegida.recarga, 2, " s")} />
            <Kpi k="Precio" v={num(elegida.coste)} />
          </div>
          {r0 && (
            <div className="vx-ar-dano">
              <span><b>☻</b><small>Cabeza</small><strong>{num(r0.cabeza)}</strong></span>
              <span><b>▮</b><small>Cuerpo</small><strong>{num(r0.cuerpo)}</strong></span>
              <span><b>∥</b><small>Piernas</small><strong>{num(r0.piernas)}</strong></span>
              {elegida.penetracion && <span><b>▦</b><small>Penetración</small><strong>{elegida.penetracion}</strong></span>}
            </div>
          )}
        </div>
        <Img className="vx-ar-arte" src={elegida.icono} texto={elegida.nombre} />
      </section>

      <section className="vx-card vx-ar-precision">
        <Cab titulo="TU PRECISIÓN" />
        <Anillo valor={d.hs} etiqueta="% headshot" grande color="#1fd3a4" />
        {([["Kills", d.tot.k], ["Muertes", d.tot.d], ["Asistencias", d.tot.a]] as [string, number][]).map(([k, val]) => (
          <div key={k} className="vx-barra-dato">
            <div><small>{k}</small><strong>{num(val)}</strong></div>
            <span><i style={{ width: `${(val / maxTot) * 100}%` }} /></span>
          </div>
        ))}
        <p className="vx-nota">Totales de tus partidas recientes. Las kills por arma no las registra VantsTracker.</p>
      </section>

      <section className="vx-card vx-ar-skins">
        <Cab titulo={`SKINS DE ${elegida.nombre.toUpperCase()}`} />
        {sk ? (
          <>
            <div className="vx-skin-grande"><img src={sk.icono} alt="" loading="lazy" /></div>
            <strong className="vx-skin-nombre">{sk.nombre.toUpperCase()}</strong>
            <small className="vx-sub">VARIANTES</small>
            <div className="vx-skin-mini">
              {elegida.skins.map((k, i) => (
                <button key={k.nombre} type="button" className={i === skin ? "activo" : undefined} onClick={() => setSkin(i)} title={k.nombre}><img src={k.icono} alt="" loading="lazy" /></button>
              ))}
            </div>
          </>
        ) : <Vacio>Esta arma no tiene skins en el catálogo.</Vacio>}
      </section>

      <section className="vx-card vx-ar-arsenal">
        <Cab titulo="ARSENAL"><span className="vx-pill">{visibles.length} ARMAS</span></Cab>
        <div className="vx-arsenal-cols">
          {cats.map((c) => (
            <div key={c} className="vx-arsenal-col">
              <small className="vx-sub">{(CATEGORIAS_ARMA[c] || c).toUpperCase()}</small>
              {visibles.filter((a) => a.categoria === c).sort((a, b) => (a.coste ?? 0) - (b.coste ?? 0)).map((a) => (
                <button key={a.nombre} type="button" className={"vx-arma-mini" + (elegida.nombre === a.nombre ? " activo" : "")} onClick={() => setSel(a.nombre)}>
                  <span><strong>{a.nombre.toUpperCase()}</strong>{a.coste ? <em>{a.coste.toLocaleString("es-VE")}</em> : null}</span>
                  <Img className="vx-arma-mini-img" src={a.icono} texto={a.nombre} />
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="vx-card vx-ar-dato">
        <span className="vx-dato-ico" aria-hidden="true">⌖</span>
        <div><small>ALCANCE MÁS LETAL</small><strong>{letal ? `${letal.desde}m – ${letal.hasta}m` : "Cuerpo a cuerpo"}</strong></div>
      </section>
      <section className="vx-card vx-ar-dato">
        <span className="vx-dato-ico" aria-hidden="true">✦</span>
        <div><small>SKINS EN EL CATÁLOGO</small><strong>{elegida.skins.length}{elegida.skins.length === 8 ? "+" : ""}</strong></div>
      </section>
    </div>
  );
}

/* ───────────── 6 · Clasificación, logros e insignias ───────────── */
const COLOR_RAREZA: Record<string, string> = { common: "#8d949e", rare: "#2bb3ff", epic: "#b07cff", legendary: "#f5c542", mythic: "#ff4655" };

function Escudo({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 40 44" className="vx-escudo" aria-hidden="true">
      <path d="M20 2 37 9v13c0 10-7 17-17 20C10 39 3 32 3 22V9z" fill={color} fillOpacity="0.18" stroke={color} strokeWidth="2" />
      <path d="M12 21l6 6 10-11" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function VistaClasificacion({ d, jugadores, miNick, insignias, insigniasCat, misInsignias, pestana }: {
  d: Datos; jugadores: JugadorItem[]; miNick: string; insignias: number; insigniasCat: InsigniaCatalogItem[]; misInsignias: string[]; pestana: string;
}) {
  const orden = [...jugadores].sort((a, b) => b.xp - a.xp);
  const miPos = orden.findIndex((j) => clave(j.nick) === clave(miNick));
  const podio = orden.slice(0, 3);
  const logros = d.v?.logros;
  const mias = insigniasCat.filter((b) => misInsignias.includes(b.code));

  const izquierda = (
    <div className="vx-clasif-izq">
      <small className="vx-sub grande">RESUMEN DE LOGROS</small>
      <section className="vx-card">
        <div className="vx-logros">
          <Anillo valor={logros && logros.total ? pct(logros.conseguidos, logros.total) : null} etiqueta="" texto={logros && logros.total ? num(pct(logros.conseguidos, logros.total), 0, "%") : "—"} grande />
          <div>
            <small className="vx-eti">LOGROS DE VALORANT</small>
            <strong className="vx-logros-n">{logros ? logros.conseguidos : "—"} <span>/ {logros ? logros.total : "—"}</span></strong>
            <small>Logros de VantsTracker conseguidos</small>
          </div>
        </div>
      </section>
      <section className="vx-card">
        <Cab titulo="INSIGNIAS DESBLOQUEADAS"><span className="vx-pill">{insignias}</span></Cab>
        {mias.length ? (
          <div className="vx-insignias">
            {mias.slice(0, 6).map((b) => (
              <div key={b.code} title={b.descripcion}><Escudo color={COLOR_RAREZA[b.rareza] || b.color || "#1fd3a4"} /><small>{b.nombre.toUpperCase()}</small></div>
            ))}
          </div>
        ) : <Vacio>Aún no tienes insignias.</Vacio>}
      </section>
      <section className="vx-card">
        <Cab titulo="TU POSICIÓN" />
        {miPos >= 0 ? (
          <div className="vx-logros"><strong className="vx-logros-n">#{miPos + 1}</strong><small>de {orden.length} jugadores de VANTS por XP</small></div>
        ) : <Vacio>Todavía no apareces en la clasificación de VANTS.</Vacio>}
      </section>
    </div>
  );

  if (pestana === "insignias") {
    return (
      <div className="vx-clasif">
        {izquierda}
        <section className="vx-card vx-tabla">
          <Cab titulo="INSIGNIAS VANTS"><span className="vx-pill">{mias.length} / {insigniasCat.length}</span></Cab>
          <div className="vx-insignias todas">
            {insigniasCat.map((b) => {
              const tiene = misInsignias.includes(b.code);
              return (
                <div key={b.code} className={tiene ? "tiene" : "bloqueada"} title={b.requisito || b.descripcion}>
                  <Escudo color={tiene ? COLOR_RAREZA[b.rareza] || b.color || "#1fd3a4" : "#4a4f58"} />
                  <small>{b.nombre.toUpperCase()}</small>
                  <em>{tiene ? "DESBLOQUEADA" : b.requisito || "Bloqueada"}</em>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="vx-clasif">
      {izquierda}
      <div className="vx-clasif-der">
        <div className="vx-titulo-fila"><small className="vx-sub grande">CLASIFICACIÓN VANTS</small><span className="vx-pill">POR XP</span></div>
        <section className="vx-card vx-tabla">
          {orden.length === 0 ? <Vacio>Cargando jugadores…</Vacio> : (
            <>
              <div className="vx-podio">
                {[1, 0, 2].map((i) => podio[i] && (
                  <div key={podio[i].pid} className={"vx-podio-p p" + (i + 1)}>
                    <Img className="vx-podio-av" src={podio[i].avatar} texto={podio[i].nick} />
                    <div><strong>{podio[i].nick}</strong><small>{podio[i].xp.toLocaleString("es-VE")} XP</small><small>Nivel {podio[i].nivel ?? "—"}</small></div>
                    <span className="vx-podio-n">#{i + 1}</span>
                  </div>
                ))}
              </div>
              <table>
                <thead><tr><th>Puesto</th><th>Jugador</th><th>XP</th><th>Nivel</th><th>ELO</th></tr></thead>
                <tbody>
                  {orden.slice(0, 12).map((j, i) => (
                    <tr key={j.pid} className={(i < 3 ? "top" + (i + 1) : "") + (i === miPos ? " yo" : "")}>
                      <td><span className="vx-puesto">#{i + 1}</span></td>
                      <td><span className="vx-tabla-j"><Img className="vx-tabla-av" src={j.avatar} texto={j.nick} /><span><b>{j.nick}</b><small>{j.fundador ? "Fundador" : "Jugador VANTS"}</small></span></span></td>
                      <td>{j.xp.toLocaleString("es-VE")} XP</td>
                      <td>{j.nivel ?? "—"}</td>
                      <td>{j.elo ?? "—"}</td>
                    </tr>
                  ))}
                  {miPos >= 12 && (
                    <tr className="yo">
                      <td><span className="vx-puesto">#{miPos + 1}</span></td>
                      <td><span className="vx-tabla-j"><Img className="vx-tabla-av" src={orden[miPos].avatar} texto={orden[miPos].nick} /><span><b>{orden[miPos].nick}</b><small>Tú</small></span></span></td>
                      <td>{orden[miPos].xp.toLocaleString("es-VE")} XP</td>
                      <td>{orden[miPos].nivel ?? "—"}</td>
                      <td>{orden[miPos].elo ?? "—"}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
