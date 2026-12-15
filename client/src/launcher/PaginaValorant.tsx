import { useEffect, useState, type ReactNode } from "react";
import { conectarRiot, estadoRiot, fetchProgresoValorant, openInApp, sincronizarRiot, type EstadoRiot, type InsigniaCatalogItem, type JugadorItem, type ProgresoValorant } from "./vantsApi";
import { CATEGORIAS, PESTANAS_CLASIF, PanelValorant, ROLES, VISTAS, type Vista } from "./PanelValorant";
import { VistaClips, VistaDirectos, VistaTienda, VistaTorneos, type ClipPortada } from "./PortadaExtras";
import type { DirectoItem, EquipoFaceitItem, TorneoDesktopItem } from "./vantsApi";
import { AccesosPie, type MenuAppProps } from "./MenuApp";
import { Campana } from "./Campana";
import { VistaAgenda, VistaCanjear, VistaCopas, VistaEquipo, VistaEventos, VistaHistorial, VistaInventario, VistaLigas, VistaModo, VistaPartidos, VistaRecargar, VistaSoporte, VistaTransacciones, type DatosMas, type Modo, type PlanPortada } from "./PortadaMas";

/**
 * Portada del launcher: tracker de VALORANT a pantalla completa.
 * Menú de iconos a la izquierda (Resumen, Combate, Agentes, Mapas, Armas, Clasificación),
 * barra superior que cambia con cada sección y el panel a la derecha.
 */

type Extra = "directos" | "clips" | "torneos" | "tienda" | "historial" | "equipo";
type Sub = Modo | "recargar" | "canjear" | "transacciones" | "inventario" | "soporte" | "partidos" | "ligas" | "copas" | "agenda" | "eventos";
type VistaP = Vista | Extra | Sub;
/** Pantallas que cuelgan de un icono del menú (se eligen con las pestañas de arriba). */
const PADRE: Partial<Record<VistaP, VistaP>> = {
  unrated: "combate", deathmatch: "combate", spikerush: "combate", escalada: "combate",
  recargar: "tienda", canjear: "tienda", transacciones: "tienda", inventario: "tienda", soporte: "tienda",
  partidos: "torneos", ligas: "torneos", copas: "torneos", agenda: "torneos", eventos: "torneos",
};
const MODOS_TAB: [VistaP, string][] = [["combate", "COMPETITIVO"], ["unrated", "SIN CLASIFICACIÓN"], ["deathmatch", "DEATHMATCH"], ["spikerush", "SPIKE RUSH"], ["escalada", "ESCALADA"]];
const TIENDA_TAB: [VistaP, string][] = [["tienda", "COLECCIONES"], ["recargar", "RECARGAR"], ["canjear", "CANJEAR CÓDIGOS"], ["transacciones", "TRANSACCIONES"], ["inventario", "INVENTARIO"], ["soporte", "SOPORTE"]];
const TORNEOS_TAB: [VistaP, string][] = [["torneos", "TORNEOS"], ["partidos", "PARTIDOS"], ["ligas", "LIGAS"], ["copas", "COPAS"], ["agenda", "AGENDA"], ["eventos", "MIS EVENTOS"]];

const ICONOS: Partial<Record<VistaP, ReactNode>> = {
  resumen: <svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>,
  combate: <svg viewBox="0 0 24 24"><path d="M4 4l9 9M4 4h4M4 4v4M20 4l-9 9M20 4h-4M20 4v4M7 15l-3 3 2 2 3-3M17 15l3 3-2 2-3-3" /></svg>,
  agentes: <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4.5 4.5-7 8-7s7 2.5 8 7" /></svg>,
  mapas: <svg viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" /><path d="M9 4v14M15 6v14" /></svg>,
  armas: <svg viewBox="0 0 24 24"><path d="M4 7h14v4h-5l-1 2H9l-1 5H5l1-5H4z" /></svg>,
  clasificacion: <svg viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8" /></svg>,
  directos: <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2.5" /><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14" /></svg>,
  clips: <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 9h18M7 5l2 4M12 5l2 4M17 5l2 4" /></svg>,
  torneos: <svg viewBox="0 0 24 24"><path d="M4 5h4v4H4zM4 15h4v4H4zM8 7h3v10H8M11 12h4M15 10h5v4h-5z" /></svg>,
  tienda: <svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2" /></svg>,
  historial: <svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4M12 8v4l3 2" /></svg>,
  equipo: <svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20c.8-3.5 3.2-5.5 6-5.5s5.2 2 6 5.5M15 14.6c2.6-.4 5 1.3 6 4.4" /></svg>,
};
const EXTRAS: { id: Extra; label: string }[] = [
  { id: "historial", label: "Historial" },
  { id: "equipo", label: "Mi equipo" },
  { id: "directos", label: "Directos" },
  { id: "clips", label: "Clips" },
  { id: "torneos", label: "Torneos" },
  { id: "tienda", label: "Tienda" },
];
const ORDEN: Vista[] = ["resumen", "combate", "agentes", "mapas", "armas", "clasificacion"];
const MODOS = ["COMPETITIVO", "SIN CLASIFICACIÓN", "DEATHMATCH", "SPIKE RUSH", "ESCALADA"];

interface Props {
  token: string | null;
  jugadores: JugadorItem[];
  miNick: string;
  foto: string | null;
  insignias: number;
  insigniasCat: InsigniaCatalogItem[];
  misInsignias: string[];
  jugar: (() => void) | null;
  entrar: () => void;
  directos: DirectoItem[];
  verDirecto: (d: DirectoItem) => void;
  torneos: TorneoDesktopItem[];
  clips: ClipPortada[];
  espacioClipsMb: number;
  /** Vista de clips del launcher (reproductor, recientes, captura y voz). */
  vistaClips?: (filtro: string) => ReactNode;
  ir: (tab: "clips" | "planes" | "torneos" | "lfg") => void;
  menu: MenuAppProps;
  equipos: EquipoFaceitItem[];
  planes: PlanPortada[];
  pagar: (plan: PlanPortada, period: "mo" | "yr" | "one_time") => void;
  pagando: string | null;
  abrirIA: () => void;
  /** Solo web: el menú de vants.cc por categorías, debajo de los iconos de la portada. */
  extraNav?: ReactNode;
  /** Solo web: el panel muestra únicamente extraNav (los iconos de secciones son del launcher). */
  soloExtraNav?: boolean;
  /** Solo web: oculta el rail interno cuando la navegación lateral vive en el Shell global. */
  sinNav?: boolean;
}

const MAS = new Set(["unrated", "deathmatch", "spikerush", "escalada", "recargar", "canjear", "transacciones", "inventario", "soporte", "partidos", "ligas", "copas", "agenda", "eventos", "historial", "equipo"]);
const SUB_O_MAS = (x: string) => MAS.has(x);
function renderMas(x: Sub | "historial" | "equipo", d: DatosMas): ReactNode {
  switch (x) {
    case "unrated": case "deathmatch": case "spikerush": case "escalada": return <VistaModo key={x} modo={x} d={d} />;
    case "historial": return <VistaHistorial d={d} />;
    case "equipo": return <VistaEquipo d={d} />;
    case "recargar": return <VistaRecargar d={d} />;
    case "canjear": return <VistaCanjear d={d} />;
    case "transacciones": return <VistaTransacciones d={d} />;
    case "inventario": return <VistaInventario d={d} />;
    case "soporte": return <VistaSoporte d={d} />;
    case "partidos": return <VistaPartidos d={d} />;
    case "ligas": return <VistaLigas d={d} />;
    case "copas": return <VistaCopas d={d} />;
    case "agenda": return <VistaAgenda d={d} />;
    case "eventos": return <VistaEventos d={d} />;
  }
}

const ERRORES_RIOT: Record<string, string> = {
  riot_no_configurado: "La conexión con Riot todavía no está activa en VANTS.",
  cuenta_en_uso: "Esa cuenta de Riot ya está conectada a otro perfil de VANTS.",
  estado_invalido: "El enlace caducó. Vuelve a intentarlo.",
  intercambio: "Riot no confirmó tu cuenta. Inténtalo de nuevo.",
  red_no_disponible: "Sin conexión. Inténtalo de nuevo.",
};

export function PaginaValorant({ token, jugadores, miNick, foto, insignias, insigniasCat, misInsignias, jugar, entrar, directos, verDirecto, torneos, clips, vistaClips, espacioClipsMb, ir, menu, equipos, planes, pagar, pagando, abrirIA, extraNav, soloExtraNav, sinNav }: Props) {
  const [vista, setVista] = useState<VistaP>("resumen");
  const [filtros, setFiltros] = useState<Record<string, string>>({ agentes: "Todos", armas: "Todas", clasificacion: "clasificacion", directos: "todos", clips: "todos", torneos: "todos", tienda: "colecciones" });
  const [v, setV] = useState<ProgresoValorant | null>(null);
  const [cargando, setCargando] = useState(false);

  const [riot, setRiot] = useState<EstadoRiot | null>(null);
  const [riotMsg, setRiotMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [conectando, setConectando] = useState(false);

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    const cargar = async () => {
      setCargando(true);
      const [r, er] = await Promise.all([fetchProgresoValorant(token), estadoRiot(token)]);
      if (vivo) { setV(r); setRiot(er); setCargando(false); }
    };
    void cargar();
    const t = window.setInterval(() => void cargar(), 120_000);
    return () => { vivo = false; window.clearInterval(t); };
  }, [token]);

  const conectar = async () => {
    if (!token) return;
    setConectando(true);
    setRiotMsg(null);
    const r = await conectarRiot(token);
    if (r.ok) {
      setRiotMsg({ ok: true, texto: `${r.riot ? r.riot + " conectado" : "Cuenta de Riot conectada"}. Importando tus partidas…` });
      await sincronizarRiot(token);
      const [p, er] = await Promise.all([fetchProgresoValorant(token), estadoRiot(token)]);
      setV(p);
      setRiot(er);
    } else if (r.error !== "cancelado") {
      setRiotMsg({ ok: false, texto: ERRORES_RIOT[r.error || ""] || "No se pudo conectar con Riot (" + (r.error || "error") + ")." });
    }
    setConectando(false);
  };

  const filtro = filtros[vista];
  const datos: DatosMas = {
    v, jugadores, miNick, foto, torneos, equipos, planes, pagar, pagando,
    insigniasCat, misInsignias, jugar, abrirIA, token, entrar,
    ir: (t) => (t === "legal" ? menu.ir("legal") : ir(t)), irVista: (x) => setVista(x as VistaP),
  };
  const ponerFiltro = (f: string) => setFiltros((x) => ({ ...x, [vista]: f }));
  const pestanas = (lista: [string, string][]) => (
    <div className="vp-tabs">
      {lista.map(([id, l]) => <button key={id} type="button" className={filtro === id ? "activo" : undefined} onClick={() => ponerFiltro(id)}>{l}</button>)}
    </div>
  );

  const grupo = PADRE[vista] || vista;
  const navTabs = (lista: [VistaP, string][]) => (
    <div className="vp-tabs">
      {lista.map(([id, l]) => <button key={id} type="button" className={vista === id ? "activo" : undefined} onClick={() => setVista(id)}>{l}</button>)}
    </div>
  );
  let barra: ReactNode;
  if (grupo === "combate" || vista === "resumen" || vista === "mapas" || vista === "historial") {
    barra = navTabs(MODOS_TAB);
  } else if (grupo === "tienda") {
    barra = navTabs(TIENDA_TAB);
  } else if (grupo === "torneos") {
    barra = navTabs(TORNEOS_TAB);
  } else if (vista === "equipo") {
    barra = <div className="vp-tabs"><button type="button" className="activo">MI EQUIPO</button><button type="button" onClick={() => ir("lfg")}>SCRIMS Y LFG</button></div>;
  } else if (vista === "agentes") {
    barra = (
      <>
        <div className="vp-titulo"><strong>AGENTES</strong><small>ROSTER // VALORANT</small></div>
        {pestanas(ROLES)}
      </>
    );
  } else if (vista === "armas") {
    barra = pestanas(CATEGORIAS);
  } else if (vista === "clasificacion") {
    barra = pestanas(PESTANAS_CLASIF);
  } else if (vista === "directos") {
    barra = pestanas([["todos", "TODOS LOS CANALES"], ["vivo", "EN VIVO"]]);
  } else if (vista === "clips") {
    barra = pestanas([["todos", "TODOS"], ["mis", "MIS CLIPS"], ["comunidad", "COMUNIDAD"]]);

  } else {
    barra = (
      <div className="vp-tabs">
        {MODOS.map((m, i) => (
          <button key={m} type="button" className={i === 0 ? "activo" : "apagado"} disabled={i !== 0} title={i === 0 ? undefined : "VantsTracker solo registra partidas competitivas"}>{m}</button>
        ))}
      </div>
    );
  }

  return (
    <div className={"vp" + (soloExtraNav ? " vp-solo" : "") + (sinNav ? " vp-sin-nav" : "")} data-testid="pagina-valorant">
      {!sinNav && (
      <nav className="vp-nav" aria-label="Secciones de VALORANT">
        <span className="vp-logo" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M2 4l9 12h5L4 4zM22 4l-8 10h5l3-4z" /></svg></span>
        <div className="vp-nav-iconos">
          {!soloExtraNav && <>
          {ORDEN.map((id) => {
            const label = VISTAS.find((x) => x.id === id)?.label;
            return (
              <button key={id} type="button" className={"vp-nav-btn" + (grupo === id ? " activo" : "")} onClick={() => setVista(id)} title={label} aria-label={label} aria-current={grupo === id ? "page" : undefined}>
                {ICONOS[id]}
              </button>
            );
          })}
          <span className="vp-nav-sep" aria-hidden="true" />
          {EXTRAS.map(({ id, label }) => (
            <button key={id} type="button" className={"vp-nav-btn" + (grupo === id ? " activo" : "")} onClick={() => setVista(id)} title={label} aria-label={label} aria-current={grupo === id ? "page" : undefined}>
              {ICONOS[id]}
            </button>
          ))}
          </>}
          {extraNav}
        </div>
        <div className="vp-nav-pie">
          {jugar && (
            <button type="button" className="vp-nav-btn vp-nav-jugar" onClick={jugar} title="Jugar VALORANT" aria-label="Jugar VALORANT">
              <svg viewBox="0 0 24 24"><path d="M14 4h5v16h-5M10 8l4 4-4 4M14 12H4" /></svg>
            </button>
          )}
          <AccesosPie p={menu} />
        </div>
      </nav>
      )}

      <div className="vp-cuerpo">
        <header className="vp-barra">
          <div className="vp-barra-izq">{barra}</div>
          <div className="vp-yo">
            <Campana token={token} irVista={(x) => setVista(x as VistaP)} />
            {v?.icono && <img src={v.icono} alt="" className="vp-yo-rango" />}
            <div>
              <strong>{v?.riot ? v.riot.split("#")[0] : miNick || "Invitado"}{v?.riot?.includes("#") && <em> #{v.riot.split("#")[1]}</em>}</strong>
              <small>{v?.tier ? `${v.tier}${v.rr != null ? ` · ${v.rr} RR` : ""}` : token ? "Sin rango" : "Sin sesión"}</small>
            </div>
            <button type="button" className="vp-yo-av" onClick={() => menu.ir("perfil")} title="Mi perfil" aria-label="Mi perfil">{foto ? <img src={foto} alt="" referrerPolicy="no-referrer" /> : <img src="/brand/vants-mark.png" alt="" />}</button>
          </div>
        </header>

        {SUB_O_MAS(vista) ? renderMas(vista as Sub | "historial" | "equipo", datos)
        : vista === "directos" ? <VistaDirectos directos={directos} ver={verDirecto} filtro={filtro} />
                : vista === "clips" && vistaClips ? <div className="vp-clips-estudio">{vistaClips(filtro)}</div>
        : vista === "clips" ? <VistaClips clips={clips} filtro={filtro} irClipper={() => ir("clips")} espacioMb={espacioClipsMb} />
        : vista === "torneos" ? <VistaTorneos torneos={torneos} filtro="todos" crear={() => openInApp("https://vants.cc/torneos/crear")} />
        : vista === "tienda" ? <VistaTienda irPlanes={() => ir("planes")} />
        : <>
        {!token ? (
          <div className="vp-aviso">
            <div><strong>Inicia sesión para ver tu VALORANT</strong><p>Tus partidas, agentes, mapas y rango salen de tu cuenta de VANTS con tu Riot ID vinculado.</p></div>
            <button type="button" className="fc-btn-red" onClick={entrar}>Iniciar sesión</button>
          </div>
        ) : riot?.disponible && !riot.conectado ? (
          <div className="vp-aviso">
            <div>
              <strong>Conecta tu cuenta de Riot</strong>
              <p>Entra una vez con Riot y VANTS importará tus partidas: rango exacto, victorias, K/D, headshot %, agentes y mapas.</p>
              <p><b>Aviso de privacidad:</b> al conectar aceptas compartir tus datos de VALORANT con VANTS y tus estadísticas se verán en tu perfil de VANTS. Puedes desconectarla cuando quieras en vants.cc/riot.</p>
            </div>
            <div className="vp-aviso-botones">
              <button type="button" className="fc-btn-ghost" onClick={() => openInApp("https://vants.cc/riot")}>Cómo funciona</button>
              <button type="button" className="fc-btn-red" disabled={conectando} onClick={() => void conectar()} data-testid="conectar-riot">{conectando ? "Conectando…" : "Acepto y conecto"}</button>
            </div>
          </div>
        ) : riot?.conectado && v?.fuente !== "riot" ? (
          <div className="vp-aviso">
            <div><strong>Importando tus partidas de Riot</strong><p>{riot.riot} está conectado. Tus estadísticas aparecerán en unos minutos.</p></div>
            <button type="button" className="fc-btn-ghost" onClick={() => openInApp("https://vants.cc/riot")}>Gestionar</button>
          </div>
        ) : !cargando && v && !v.riot ? (
          <div className="vp-aviso">
            <div><strong>VALORANT sin vincular</strong><p>Vincula tu Riot ID en vants.cc para ver tu rango, RR y tus partidas. Agentes, armas y mapas ya los puedes ver.</p></div>
            <button type="button" className="fc-btn-red" onClick={() => openInApp("https://vants.cc/perfil")}>Vincular Riot ID</button>
          </div>
        ) : null}
        {riotMsg && <p className={"vx-canje-aviso" + (riotMsg.ok ? " ok" : "")} role="status">{riotMsg.texto}</p>}

        <PanelValorant
          v={v}
          cargando={cargando}
          propio
          jugadores={jugadores}
          miNick={miNick}
          insignias={insignias}
          insigniasCat={insigniasCat}
          misInsignias={misInsignias}
          jugar={jugar}
          vista={vista as Vista}
          filtro={filtro}
          irA={setVista}
          sinPestanas
        />
        </>}
      </div>
    </div>
  );
}
