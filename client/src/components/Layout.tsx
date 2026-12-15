import { GuiaAviso } from "./GuiaAviso";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useRol } from "@/lib/rol";
import { Link, useLocation } from "wouter";
import { NAV_INVITADO, NAV_SUPERIOR, PERFIL_LINKS, SITE_SEARCH_LINKS } from "@/lib/nav";
import { JUEGOS } from "@/lib/juegos";
import { useRangoVants } from "@/lib/panel";
import { PREVIA_SIN_LOGIN } from "@/lib/previa";
import { iniciarMovimiento, transicionPagina } from "@/lib/movimiento";
import { useAuth } from "@/lib/auth";
import { Wordmark, AvatarImg } from "./ui-vants";
import { pub } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/useApi";
import { api } from "@/lib/api";
import { OfflineIndicator } from "./PWAInstallButton";
import { LoginGateOverlay } from "./LoginGateOverlay";
import { useDirectosLive } from "./DirectosLive";
import { BonoDiarioAuto } from "./BonoDiario";
import { CookieConsent } from "./CookieConsent";
import { CursorDottedTrail } from "./CursorDottedTrail";
import { ShadersFondo } from "./ShadersFondo";
import { openCookieSettings } from "@/lib/cookieConsent";
import {
  Activity,
  Award,
  BarChart3,
  Briefcase,
  Calendar,
  CalendarCheck,
  ChevronDown,
  Compass,
  CreditCard,
  Crosshair,
  Crown,
  Film,
  Gamepad2,
  Gift,
  Handshake,
  History,
  Home as HomeIcon,
  LayoutGrid,
  LifeBuoy,
  Medal,
  MessageSquare,
  Monitor,
  Plus,
  PlusCircle,
  Radio,
  Receipt,
  Search,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
  Swords,
  Trophy,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  Vote,
} from "lucide-react";
import { createPortal } from "react-dom";
import "@/launcher/panelValorant.css";
import "@/launcher/menu-web.css";

const VantsAiAssistant = lazy(() => import("./VantsAiAssistant"));

type Notif = { id: number; tipo: string; titulo: string; cuerpo: string | null; url: string | null; creada: string; leida: boolean };

/** Campana: notificaciones reales de vants-integraciones (partidas FACEIT, directos). */
function Campana() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const q = useApi<{ sin_leer: number; notificaciones: Notif[] }>("/int/notificaciones", { auth: true, refetchMs: 60_000 });
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  const n = q.data?.sin_leer || 0;
  const abrir = async () => {
    const nuevo = !open;
    setOpen(nuevo);
    if (nuevo && n > 0) {
      try { await api("/int/notificaciones/leer", { method: "POST", auth: true, body: {} }); } catch { /* se reintenta al abrir otra vez */ }
      qc.invalidateQueries({ queryKey: ["/int/notificaciones", true] });
    }
  };
  const fecha = (s: string) => { const d = new Date(s.replace(" ", "T") + "Z"); return isNaN(d.getTime()) ? "" : d.toLocaleString("es", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); };
  return (
    <div className="nav-item" ref={ref}>
      <button className="btn btn-sm btn-ghost relative" onClick={abrir} aria-expanded={open} aria-label={"Notificaciones" + (n ? " (" + n + " sin leer)" : "")} data-testid="button-notificaciones">
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 01-3.4 0" /></svg>
        {n > 0 && <span style={{ position: "absolute", top: -4, right: -4, background: "var(--rojo)", color: "#fff", borderRadius: 999, fontSize: 10, minWidth: 16, height: 16, lineHeight: "16px", textAlign: "center", padding: "0 4px" }} data-testid="badge-notificaciones">{n > 9 ? "9+" : n}</span>}
      </button>
      {open && (
        <div className="nav-menu" role="menu" style={{ right: 0, left: "auto", width: "min(320px, calc(100vw - 2 * var(--gutter)))", maxHeight: 420, overflowY: "auto" }}>
          {q.isLoading ? <div className="small muted p-3">Cargando…</div> : q.error ? <div className="small muted p-3">No se pudieron cargar las notificaciones.</div> :
            (q.data?.notificaciones || []).length === 0 ? <div className="small muted p-3">Sin notificaciones. Aquí verás tus partidas de FACEIT y quién entra en directo.</div> :
            q.data!.notificaciones.map((x) => (
              <a key={x.id} href={x.url || "#"} target={x.url ? "_blank" : undefined} rel="noopener noreferrer" role="menuitem" style={{ opacity: x.leida ? 0.7 : 1 }} data-testid={"notif-" + x.id}>
                <span style={{ fontWeight: x.leida ? 400 : 700 }}>{x.titulo}</span>
                <small>{[x.cuerpo, fecha(x.creada)].filter(Boolean).join(" · ")}</small>
              </a>
            ))}
        </div>
      )}
    </div>
  );
}

function EnlacePublicar() {
  const rol = useRol();
  if (!rol.data?.owner) return null;
  return <Link href="/publicar" className="btn btn-sm btn-rojo hidden sm:inline-flex" data-testid="link-publicar">Publicar</Link>;
}

/** Páginas que encuentra el buscador lateral (además de los jugadores del circuito). */
const PAGINAS_BUSCADOR: { label: string; to: string; keywords?: string }[] = [
  ...SITE_SEARCH_LINKS.map((l) => ({ label: l.label, to: l.to, keywords: [l.group, l.hint, ...(l.keywords || [])].filter(Boolean).join(" ") })),
  ...PERFIL_LINKS.map((l) => ({ label: l.label, to: l.to })),
];
const sinAcentos = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Buscador lateral: páginas de VANTS, juegos (/track/:juego) y jugadores (perfil público). */
function Buscador({ enLateral = false, onNavigate }: { enLateral?: boolean; onNavigate?: () => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [, navegar] = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  const jug = useApi<{ jugadores?: { pid: string; nick: string; avatar?: string | null }[] }>("/int/jugadores", { enabled: open });
  useEffect(() => {
    if (!open) return;
    const cerrar = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", cerrar);
    return () => document.removeEventListener("mousedown", cerrar);
  }, [open]);
  const t = sinAcentos(q.trim());
  const paginas = t
    ? PAGINAS_BUSCADOR.filter((p) => sinAcentos(p.label + " " + (p.keywords || "")).includes(t))
        .filter((p, idx, arr) => arr.findIndex((x) => x.to === p.to) === idx)
        .slice(0, 6)
    : [];
  const jugadores = t ? (jug.data?.jugadores || []).filter((j) => sinAcentos(j.nick || "").includes(t)).slice(0, 5) : [];
  const ir = (to: string) => { setOpen(false); setQ(""); navegar(to); onNavigate?.(); };
  const primero = paginas[0]?.to || (jugadores[0] ? "/u/" + jugadores[0].pid : null);
  return (
    <div className={enLateral ? "pv-buscar pv-buscar-rail" : "pv-buscar"} ref={ref}>
      <form role="search" onSubmit={(e) => { e.preventDefault(); if (primero) ir(primero); }}>
        <svg viewBox="0 0 24 24" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          type="search"
          value={q}
          placeholder="Búsqueda"
          aria-label="Buscar páginas y jugadores"
          onFocus={() => setOpen(true)}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
          data-testid="input-buscar"
        />
      </form>
      {open && t && (
        <div className="pv-buscar-menu" role="listbox">
          {paginas.map((p) => (
            <button key={p.to} type="button" role="option" aria-selected={false} onClick={() => ir(p.to)}>
              <span>{p.label}</span><small>{p.to}</small>
            </button>
          ))}
          {jugadores.map((j) => (
            <button key={j.pid} type="button" role="option" aria-selected={false} onClick={() => ir("/u/" + j.pid)}>
              <AvatarImg src={j.avatar || undefined} name={j.nick} size={20} shape="round" />
              <span>{j.nick}</span><small>Jugador</small>
            </button>
          ))}
          {!paginas.length && !jugadores.length && <div className="pv-buscar-vacio">{jug.isLoading ? "Buscando…" : "Sin resultados"}</div>}
        </div>
      )}
    </div>
  );
}

/** Tarjeta de perfil de la barra: foto, nombre y rango VANTS, con el menú de la cuenta. */
function PerfilMenu() {
  const { user, logout } = useAuth();
  const { estado } = useRangoVants();
  const [open, setOpen] = useState(false);
  const [path] = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const cerrar = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", cerrar); document.removeEventListener("keydown", esc); };
  }, [open]);
  const nick = user?.nickname || "Jugador";
  return (
    <div className="pv-perfil" ref={ref}>
      <button type="button" className="pv-perfil-btn" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)} data-testid="button-perfil-menu">
        <span className="pv-perfil-foto">
          <AvatarImg src={user?.picture} name={nick} size={30} shape="round" />
          <span className="pv-perfil-on" aria-hidden />
        </span>
        <span className="pv-perfil-txt hidden md:grid">
          <span className="pv-perfil-nick">{nick}</span>
          <span className="pv-perfil-rango" style={{ color: estado?.actual.color }}>{estado ? estado.actual.nombre : "Rango VANTS"}</span>
        </span>
        <svg className="hidden md:block" width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M1 3l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" /></svg>
      </button>
      {open && (
        <div className="nav-menu pv-perfil-menu" role="menu">
          {PERFIL_LINKS.map((l) => (
            <Link key={l.to} href={l.to} role="menuitem" data-testid={l.to === "/perfil" ? "link-perfil" : undefined}>{l.label}</Link>
          ))}
          <button type="button" role="menuitem" onClick={() => logout()} data-testid="button-logout">Cerrar sesión</button>
        </div>
      )}
    </div>
  );
}

function AccountButton() {
  const { status } = useAuth();
  if (status === "autenticado" || PREVIA_SIN_LOGIN) {
    return (
      <div className="flex items-center gap-2">
        <Campana />
        <EnlacePublicar />
        <PerfilMenu />
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Link href="/entrar" className="btn btn-sm btn-ghost" data-testid="button-login">Entrar</Link>
      <Link href="/registro" className="btn btn-sm btn-rojo btn-cuenta" data-testid="button-registro">Crear cuenta</Link>
    </div>
  );
}

function EnlaceControl() {
  const rol = useRol();
  const [path] = useLocation();
  if (!rol.data?.owner) return null;
  return (
    <Link href="/control" className={"btn btn-sm hidden md:inline-flex" + (path === "/control" ? " btn-rojo" : "")} data-testid="link-control" title="VANTS Control · IA">
      <span className="ia-orbe" style={{ width: 12, height: 12 }} aria-hidden /> Control
    </Link>
  );
}

const esActivo = (path: string, base: string) => (base === "/" ? path === "/" : path === base || path.startsWith(base + "/"));

/** Selector de juego del lateral (estilo FACEIT): recuerda el último juego y navega a su hub. */
function SelectorJuego({ onNavigate }: { onNavigate?: () => void }) {
  const [path, navegar] = useLocation();
  const [open, setOpen] = useState(false);
  const [slug, setSlug] = useState<string>(() => {
    try { return localStorage.getItem("vants_rail_juego") || "valorant"; } catch { return "valorant"; }
  });
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const m = path.match(/^\/(?:juegos|track)\/([a-z0-9]+)/i);
    if (m && JUEGOS.some((j) => j.slug === m[1])) {
      setSlug(m[1]);
      try { localStorage.setItem("vants_rail_juego", m[1]); } catch { /* sin storage */ }
    }
  }, [path]);
  useEffect(() => {
    if (!open) return;
    const cerrar = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", cerrar); document.removeEventListener("keydown", esc); };
  }, [open]);
  const actual = JUEGOS.find((j) => j.slug === slug) || JUEGOS[0];
  const elegir = (s: string) => {
    setSlug(s);
    setOpen(false);
    try { localStorage.setItem("vants_rail_juego", s); } catch { /* sin storage */ }
    navegar(`/torneos?juego=${s}`);
    onNavigate?.();
  };
  const verTodos = () => {
    setOpen(false);
    navegar("/resumen");
    onNavigate?.();
  };
  return (
    <div className="pv-rail-game" ref={ref}>
      <button
        type="button"
        className="pv-rail-game-btn"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
        data-testid="sidebar-game-selector"
      >
        <span className="pv-rail-game-ico">
          {actual.img ? <img src={pub(actual.img)} alt="" loading="lazy" /> : actual.label.slice(0, 2)}
        </span>
        <span className="pv-rail-game-name">{actual.label}</span>
        <ChevronDown size={14} className={"pv-rail-chev" + (open ? " open" : "")} aria-hidden />
      </button>
      {open && (
        <div className="pv-rail-game-menu" role="listbox" aria-label="Juegos del circuito">
          {JUEGOS.map((j) => (
            <button
              key={j.slug}
              type="button"
              role="option"
              aria-selected={j.slug === actual.slug}
              className={j.slug === actual.slug ? "activo" : undefined}
              onClick={() => elegir(j.slug)}
            >
              <span className="pv-rail-game-ico sm">
                {j.img ? <img src={pub(j.img)} alt="" loading="lazy" /> : j.label.slice(0, 2)}
              </span>
              <span className="truncate">{j.nombre}</span>
            </button>
          ))}
          <button
            type="button"
            role="option"
            aria-selected={path === "/resumen"}
            className={"pv-rail-game-all" + (path === "/resumen" ? " activo" : "")}
            onClick={verTodos}
            data-testid="sidebar-game-all"
          >
            <Activity size={14} aria-hidden />
            <span className="truncate">Ver resumen general</span>
          </button>
        </div>
      )}
    </div>
  );
}

type ItemMenu = { label: string; to: string; Icon: typeof HomeIcon; testid: string; badge?: string; sutil?: boolean };
type Categoria = { id: string; titulo: string; Icon: typeof HomeIcon; img?: string; items?: ItemMenu[]; especial?: "buscar" | "juego"; testid: string };

/** Funciones del menú lateral, agrupadas por categoría (solo vistas nuevas). */
const CATEGORIAS: Categoria[] = [
  { id: "buscar", img: "m-buscar", titulo: "Búsqueda", Icon: Search, especial: "buscar", testid: "menu-buscar" },
  { id: "juego", img: "m-juego", titulo: "Juego", Icon: Gamepad2, especial: "juego", testid: "menu-juego" },
  {
    id: "jugar", img: "m-jugar", titulo: "Competir", Icon: Swords, testid: "menu-jugar",
    items: [
      { label: "Inicio", to: "/", Icon: HomeIcon, testid: "nav-inicio" },
      { label: "Torneos", to: "/torneos", Icon: Trophy, testid: "nav-torneos" },
      { label: "Ligas", to: "/ligas", Icon: Shield, testid: "nav-ligas" },
      { label: "Copas comunitarias", to: "/copas", Icon: Award, testid: "nav-copas" },
      { label: "Rankeds", to: "/rankeds", Icon: Crosshair, testid: "nav-rankeds" },
      { label: "Agenda", to: "/agenda", Icon: Calendar, testid: "nav-agenda" },
      { label: "Resultados", to: "/resultados", Icon: Award, testid: "nav-resultados" },
      { label: "Mis eventos", to: "/mi-calendario", Icon: CalendarCheck, testid: "nav-mi-calendario" },
      { label: "Crear torneo", to: "/torneos/crear", Icon: PlusCircle, testid: "nav-crear-torneo", badge: "ORGANIZA" },
    ],
  },
  {
    id: "stats", img: "m-stats", titulo: "Estadísticas", Icon: BarChart3, testid: "menu-stats",
    items: [
      { label: "Resumen general", to: "/resumen", Icon: BarChart3, testid: "nav-resumen" },
      { label: "Historial de partidas", to: "/perfil/partidas", Icon: History, testid: "nav-partidas" },
      { label: "Clasificación y logros", to: "/clasificacion", Icon: Medal, testid: "nav-ranking" },
    ],
  },
  {
    id: "equipo", img: "m-equipo", titulo: "Equipo", Icon: UserPlus, testid: "menu-equipo",
    items: [
      { label: "Mi equipo", to: "/mi-equipo", Icon: Users, testid: "nav-mi-equipo" },
      { label: "Gestión de plantilla", to: "/mi-equipo/plantilla", Icon: UserCog, testid: "nav-plantilla" },
      { label: "Buscar compañeros", to: "/comunidad/lfg", Icon: Plus, testid: "nav-lfg" },
    ],
  },
  {
    id: "comunidad", img: "m-comunidad", titulo: "En vivo y Comunidad", Icon: Users, testid: "menu-comunidad",
    items: [
      { label: "En vivo", to: "/en-vivo", Icon: Radio, testid: "nav-en-vivo" },
      { label: "Comunidad", to: "/comunidad", Icon: Users, testid: "nav-comunidad" },
      { label: "Patrocinantes", to: "/patrocinadores", Icon: Handshake, testid: "nav-patrocinadores" },
    ],
  },
  {
    id: "clips", img: "m-clips", titulo: "Clips y Apps", Icon: Film, testid: "menu-clips",
    items: [
      { label: "Clips", to: "/clips", Icon: Film, testid: "nav-clips" },
      { label: "VANTS PC", to: "/clipper", Icon: Monitor, testid: "nav-clipper", badge: "APP", sutil: true },
    ],
  },
  {
    id: "market", img: "m-market", titulo: "Tienda", Icon: Store, testid: "menu-market",
    items: [
      { label: "Marketplace", to: "/tienda", Icon: ShoppingBag, testid: "nav-tienda" },
      { label: "Inventario", to: "/inventario", Icon: Gift, testid: "nav-inventario" },
      { label: "Recargar", to: "/recargar", Icon: CreditCard, testid: "nav-recargar" },
      { label: "Historial de compras", to: "/transacciones", Icon: Receipt, testid: "nav-transacciones" },
      { label: "VANTS PRO", to: "/membresias", Icon: Crown, testid: "nav-membresias", badge: "PRO" },
    ],
  },
  {
    id: "ayuda", titulo: "Ayuda y servicios", Icon: LifeBuoy, testid: "menu-ayuda",
    items: [
      { label: "Soporte", to: "/soporte", Icon: LifeBuoy, testid: "nav-soporte" },
      { label: "Guía del jugador", to: "/guia", Icon: Compass, testid: "nav-guia" },
      { label: "Servicios", to: "/servicios", Icon: Briefcase, testid: "nav-servicios" },
      { label: "Conectar con Riot", to: "/riot", Icon: Shield, testid: "nav-riot" },
    ],
  },
];

/** Secciones públicas para el cajón móvil de visitantes sin sesión. */
const CATEGORIAS_INVITADO: { titulo: string; items: ItemMenu[] }[] = [
  {
    titulo: "Explorar",
    items: [
      { label: "Inicio", to: "/", Icon: HomeIcon, testid: "guest-nav-inicio" },
      { label: "Copas comunitarias", to: "/copas", Icon: Award, testid: "guest-nav-copas" },
      { label: "Rankeds", to: "/rankeds", Icon: Crosshair, testid: "guest-nav-rankeds" },
      { label: "Resumen general", to: "/resumen", Icon: BarChart3, testid: "guest-nav-resumen" },
      { label: "Clasificación y logros", to: "/clasificacion", Icon: Medal, testid: "guest-nav-clasificacion" },
    ],
  },
  {
    titulo: "Comunidad",
    items: [
      { label: "En vivo", to: "/en-vivo", Icon: Radio, testid: "guest-nav-en-vivo" },
      { label: "Comunidad", to: "/comunidad", Icon: Users, testid: "guest-nav-comunidad" },
      { label: "Buscar compañeros", to: "/comunidad/lfg", Icon: Plus, testid: "guest-nav-lfg" },
    ],
  },
  {
    titulo: "Apps y ayuda",
    items: [
      { label: "VANTS PC", to: "/clipper", Icon: Monitor, testid: "guest-nav-clipper", badge: "APP", sutil: true },
      { label: "Servicios", to: "/servicios", Icon: Briefcase, testid: "guest-nav-servicios" },
      { label: "Patrocinantes", to: "/patrocinadores", Icon: Handshake, testid: "guest-nav-patrocinadores" },
      { label: "Guía del jugador", to: "/guia", Icon: Compass, testid: "guest-nav-guia" },
      { label: "Soporte", to: "/soporte", Icon: LifeBuoy, testid: "guest-nav-soporte" },
    ],
  },
];

function useRutaActiva() {
  const [path] = useLocation();
  return (to: string) =>
    to === "/" ? path === "/"
      : to === "/torneos" ? path === "/torneos" || (path.startsWith("/torneos/") && path !== "/torneos/crear")
      : to === "/comunidad" ? path === "/comunidad"
      : path === to || path.startsWith(to + "/");
}

function ListaCategoria({ c, cerrar }: { c: Categoria; cerrar: () => void }) {
  const activa = useRutaActiva();
  const { estado } = useRangoVants();
  if (c.especial === "buscar") return <Buscador enLateral onNavigate={cerrar} />;
  if (c.especial === "juego") return <SelectorJuego onNavigate={cerrar} />;
  return (
    <div className="mw-lista-items">
      {c.id === "jugar" && (
        <Link href="/rankeds" className="mw-rango" onClick={cerrar} title="Tu rango VANTS">
          <span className="pv-rail-rank-dot" style={{ background: estado?.actual.color || "var(--gris-2)" }} aria-hidden />
          <span>{estado?.actual.nombre || "Sin rango"}</span>
        </Link>
      )}
      {c.items?.map(({ label, to, Icon, testid, badge, sutil }) => (
        <Link key={to} href={to} className={"mw-link" + (activa(to) ? " activo" : "")} onClick={cerrar} data-testid={testid}>
          <Icon size={16} strokeWidth={2} aria-hidden />
          <span>{label}</span>
          {badge && <span className={"mw-pill" + (sutil ? " sutil" : "")}>{badge}</span>}
        </Link>
      ))}
    </div>
  );
}

/**
 * Menú de la web dentro del panel de iconos de VANTS PC: un icono por categoría
 * (Búsqueda, Juego, Jugar, Estadísticas, Clips, Comunidad, Equipo y Marketplace)
 * que abre sus funciones al lado. En el cajón del móvil se muestran todas en lista.
 */
export function MenuCategorias({ modo = "iconos", onNavigate }: { modo?: "iconos" | "lista"; onNavigate?: () => void }) {
  const [path] = useLocation();
  const activa = useRutaActiva();
  const { liveCount } = useDirectosLive();
  const [abierta, setAbierta] = useState<string | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const pop = useRef<HTMLDivElement>(null);
  const botones = useRef<Record<string, HTMLButtonElement | null>>({});
  const cerrar = () => { setAbierta(null); onNavigate?.(); };

  useEffect(() => setAbierta(null), [path]);
  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: MouseEvent) => {
      const t = e.target as Node;
      if (pop.current?.contains(t) || botones.current[abierta]?.contains(t)) return;
      setAbierta(null);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierta(null); };
    const recolocar = () => {
      const r = botones.current[abierta]?.getBoundingClientRect();
      if (r) setPos({ left: r.right + 10, top: Math.max(70, Math.min(r.top - 8, window.innerHeight - (pop.current?.offsetHeight || 320) - 12)) });
    };
    recolocar();
    const raf = requestAnimationFrame(recolocar);
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", esc);
    window.addEventListener("resize", recolocar);
    window.addEventListener("scroll", recolocar, true);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("resize", recolocar);
      window.removeEventListener("scroll", recolocar, true);
    };
  }, [abierta]);

  if (modo === "lista") {
    return (
      <nav className="mw-lista" aria-label="Menú de VANTS">
        {CATEGORIAS.map((c) => (
          <section key={c.id} className="mw-lista-sec">
            {!c.especial && <h3>{c.titulo}</h3>}
            <ListaCategoria c={c} cerrar={() => onNavigate?.()} />
          </section>
        ))}
      </nav>
    );
  }

  const actual = CATEGORIAS.find((c) => c.id === abierta);
  return (
    <>
      <span className="vp-nav-sep" aria-hidden="true" />
      {CATEGORIAS.map((c) => {
        const enRuta = c.items?.some((i) => activa(i.to) && i.to !== "/") ?? false;
        return (
          <button
            key={c.id}
            ref={(el) => { botones.current[c.id] = el; }}
            type="button"
            className={"vp-nav-btn mw-btn" + (abierta === c.id || enRuta ? " activo" : "")}
            title={c.titulo}
            aria-label={c.titulo}
            aria-expanded={abierta === c.id}
            aria-haspopup="menu"
            data-testid={c.testid}
            onClick={() => setAbierta((a) => (a === c.id ? null : c.id))}
          >
            {c.img ? (
              <span className="mw-ico" style={{ ["--ico" as string]: `url(/iconos-vp/${c.img}.webp)` }} aria-hidden />
            ) : (
              <c.Icon size={19} strokeWidth={1.9} aria-hidden />
            )}
            {c.id === "comunidad" && liveCount > 0 && <span className="mw-live" title={`${liveCount} en vivo`} aria-hidden />}
          </button>
        );
      })}
      {actual && createPortal(
        <div ref={pop} className="mw-pop" style={{ left: pos.left, top: pos.top }} role="menu" aria-label={actual.titulo} data-testid="menu-pop">
          <div className="mw-pop-tit">{actual.titulo}{actual.id === "comunidad" && liveCount > 0 && <span className="pv-rail-live"><span className="dot-live" aria-hidden />LIVE</span>}</div>
          <ListaCategoria c={actual} cerrar={cerrar} />
        </div>,
        document.body,
      )}
    </>
  );
}

/** Panel de iconos de VANTS PC fuera de la portada: logo para volver al Inicio y el menú por categorías. */
function RailWeb({ abierto }: { abierto: boolean }) {
  if (!abierto) return null;
  return (
    <aside className="pv-rail-iconos" aria-label="Navegación lateral" data-testid="sidebar-nav">
      <nav className="vp-nav ri">
        <Link href="/" className="vp-logo" aria-label="Volver al inicio" title="Inicio">
          <svg viewBox="0 0 24 24"><path d="M2 4l9 12h5L4 4zM22 4l-8 10h5l3-4z" /></svg>
        </Link>
        <div className="vp-nav-iconos"><MenuCategorias /></div>
        <div className="vp-nav-pie" />
      </nav>
    </aside>
  );
}

/** Cajón del móvil con el mismo menú, en lista. */
function CajonMovil({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  return (
    <aside id="vants-sidebar" className={"pv-rail desktop-closed" + (abierto ? " mobile-open" : "")} aria-label="Navegación lateral" data-testid="sidebar-movil">
      <div className="pv-rail-frame mw-cajon"><MenuCategorias modo="lista" onNavigate={onCerrar} /></div>
    </aside>
  );
}

/** Cajón móvil público para visitantes sin sesión. */
function CajonInvitado({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const activa = useRutaActiva();
  return (
    <aside id="vants-sidebar" className={"pv-rail desktop-closed" + (abierto ? " mobile-open" : "")} aria-label="Navegación pública" data-testid="sidebar-invitado">
      <div className="pv-rail-frame mw-cajon">
        <nav className="mw-lista" aria-label="Explorar VANTS">
          {CATEGORIAS_INVITADO.map((sec) => (
            <section key={sec.titulo} className="mw-lista-sec">
              <h3>{sec.titulo}</h3>
              <div className="mw-lista-items">
                {sec.items.map(({ label, to, Icon, testid, badge, sutil }) => (
                  <Link key={to} href={to} className={"mw-link" + (activa(to) ? " activo" : "")} onClick={onCerrar} data-testid={testid}>
                    <Icon size={16} strokeWidth={2} aria-hidden />
                    <span>{label}</span>
                    {badge && <span className={"mw-pill" + (sutil ? " sutil" : "")}>{badge}</span>}
                  </Link>
                ))}
              </div>
            </section>
          ))}
          <div className="mw-guest-ctas">
            <Link href="/entrar" className="btn btn-sm btn-ghost text-center" onClick={onCerrar}>Entrar</Link>
            <Link href="/registro" className="btn btn-sm btn-rojo text-center" onClick={onCerrar}>Crear cuenta</Link>
          </div>
        </nav>
      </div>
    </aside>
  );
}

export function Header({
  railAbierto = true,
  onToggleRail,
}: {
  railAbierto?: boolean;
  onToggleRail?: () => void;
} = {}) {
  const [path] = useLocation();
  const autenticado = useAuth().status === "autenticado" || PREVIA_SIN_LOGIN;
  return (
    <header className={"hdr" + (autenticado ? " pv-hdr" : "")}>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 btn btn-sm">Saltar al contenido</a>
      <div className={autenticado ? "pv-hdr-in" : "wrap hdr-in"}>
        <div className="flex items-center gap-3 shrink-0">
          <Wordmark />
          {onToggleRail ? (
            <button
              type="button"
              className={"pv-rail-toggle" + (railAbierto ? " activo" : "") + (autenticado ? "" : " lg:hidden")}
              aria-expanded={railAbierto}
              aria-controls="vants-sidebar"
              aria-label={railAbierto ? "Ocultar navegación lateral" : "Abrir navegación lateral"}
              title={railAbierto ? "Ocultar navegación lateral" : "Abrir navegación lateral"}
              onClick={onToggleRail}
              data-testid="button-sidebar-toggle"
            >
              <LayoutGrid size={18} strokeWidth={2} aria-hidden />
            </button>
          ) : null}
        </div>
        {autenticado ? (
          <nav className="hidden lg:flex pv-top-nav" aria-label="Interfaces principales" data-testid="nav-superior-auth">
            {NAV_SUPERIOR.map((l) => {
              const activo = l.to === "/" ? path === "/"
                : l.to === "/resumen" ? path === "/resumen" || path === "/track" || path.startsWith("/track/") || path === "/perfil/partidas" || path === "/clasificacion"
                : l.to === "/tienda" ? path === "/tienda" || path.startsWith("/tienda/") || path === "/inventario" || path === "/recargar" || path === "/transacciones"
                : l.to === "/mi-equipo" ? path === "/mi-equipo" || path.startsWith("/mi-equipo/") || path === "/equipos"
                : esActivo(path, l.to);
              return (
                <Link
                  key={l.to}
                  href={l.to}
                  className={"pv-top-pill" + (activo ? " activo" : "")}
                  aria-current={activo ? "page" : undefined}
                  data-testid={"nav-top-" + (l.to === "/" ? "inicio" : l.to.slice(1).replace(/\//g, "-"))}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>
        ) : (
          <nav className="hidden lg:flex mx-auto pv-top-nav" aria-label="Principal">
            {NAV_INVITADO.map((l) => (
              <Link
                key={l.to}
                href={l.to}
                className={"pv-top-pill" + (esActivo(path, l.to) ? " activo" : "")}
                data-testid={"nav-invitado-" + l.to.slice(1)}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        )}
        <div className="ml-auto flex items-center gap-2 shrink-0">
          <EnlaceControl />
          <AccountButton />
        </div>
      </div>
    </header>
  );
}

const ICONOS: Record<string, JSX.Element> = {
  "/": <path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" />,
  "/torneos": <path d="M6 9H4.5a2.5 2.5 0 010-5H6M18 9h1.5a2.5 2.5 0 000-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0012 0V2z" />,
  "/rankeds": <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />,
  "/comunidad": <path d="M21 12a8 8 0 01-11.6 7.1L4 21l1.9-5.4A8 8 0 1121 12z" />,
  "/perfil": <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z" />,
  "/clipper": <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />,
};

/** Barra de pestañas inferior en móvil y tablet: navegación al pulgar. */
export function TabBar() {
  const [path] = useLocation();
  const autenticado = useAuth().status === "autenticado" || PREVIA_SIN_LOGIN;
  const { liveCount } = useDirectosLive();
  const items = [
    { label: "Inicio", base: "/" },
    { label: "Torneos", base: "/torneos" },
    { label: "Rankeds", base: "/rankeds" },
    { label: "Comunidad", base: "/comunidad" },
    autenticado ? { label: "Perfil", base: "/perfil" } : { label: "VANTS PC", base: "/clipper" },
  ];
  return (
    <nav className="tabbar" aria-label="Navegación móvil" data-testid="nav-movil">
      {items.map((it) => (
        <Link key={it.base} href={it.base} className={esActivo(path, it.base) ? "activo" : ""} data-testid={"nav-mob-" + (it.base === "/" ? "inicio" : it.base.slice(1))}>
          <span className="relative">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONOS[it.base]}</svg>
            {it.base === "/comunidad" && liveCount > 0 && <span className="dot-live absolute -top-0.5 -right-1" aria-label="En vivo" />}
          </span>
          {it.label}
        </Link>
      ))}
    </nav>
  );
}

const REDES: [string, string, string][] = [
  ["Twitch", "https://www.twitch.tv/vantsgg", "/brand/logo-twitch.svg"],
  ["YouTube", "https://www.youtube.com/@vantsgg", "/brand/logo-youtube.svg"],
  ["Instagram", "https://www.instagram.com/vantsgames", "/brand/logo-instagram.svg"],
  ["X (Twitter)", "https://x.com/vantsgg", "/brand/logo-x.svg"],
  ["TikTok", "https://www.tiktok.com/@vantsgg", "/brand/logo-tiktok.svg"],
  ["Discord", "https://discord.gg/7HdrQffZUj", "/brand/logo-discord.png"],
  ["GitHub", "https://github.com/VANTSGAMES", "/brand/logo-github.svg"],
];

export function Footer() {
  const autenticado = useAuth().status === "autenticado" || PREVIA_SIN_LOGIN;
  return (
    <footer className="mt-20 border-t" style={{ borderColor: "var(--linea-suave)", background: "linear-gradient(180deg, var(--grafito-1), var(--negro))" }}>
      <div className="wrap py-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_0.9fr_1fr]">
        <div className="grid gap-4 content-start sm:col-span-2 lg:col-span-1">
          <Wordmark />
          <p className="d-3" style={{ letterSpacing: "0.12em" }}>Compete. Connect. <span style={{ color: "var(--rojo)" }}>Dominate.</span></p>
          <p className="muted small" style={{ maxWidth: "40ch" }}>Plataforma competitiva de esports desde Venezuela para Latinoamérica.</p>
          <div className="flex flex-wrap gap-2" data-testid="footer-redes">
            {REDES.map(([n, href, ico]) => (
              <a key={n} href={href} target="_blank" rel="noopener noreferrer" className="pie-social" aria-label={n} title={n}><img src={ico} alt="" /></a>
            ))}
          </div>
        </div>
        <div>
          <div className="eyebrow mb-3">Competir</div>
          <ul className="grid gap-1.5 small" data-testid="footer-competir">
            <li><Link href="/torneos" className="muted hover:text-white">Torneos</Link></li>
            <li><Link href="/ligas" className="muted hover:text-white">Ligas</Link></li>
            <li><Link href="/copas" className="muted hover:text-white">Copas comunitarias</Link></li>
            <li><Link href="/rankeds" className="muted hover:text-white">Rankeds</Link></li>
            <li><Link href="/agenda" className="muted hover:text-white">Agenda y partidos</Link></li>
            <li><Link href="/mi-equipo" className="muted hover:text-white">Mi equipo</Link></li>
          </ul>
        </div>
        <div>
          <div className="eyebrow mb-3">Ecosistema</div>
          <ul className="grid gap-1.5 small" data-testid="footer-plataforma">
            <li><Link href="/resumen" className="muted hover:text-white">Resumen y estadísticas</Link></li>
            <li><Link href="/en-vivo" className="muted hover:text-white">En vivo y comunidad</Link></li>
            <li><Link href="/clips" className="muted hover:text-white">Clips</Link></li>
            <li><Link href="/clipper" className="muted hover:text-white">VANTS PC</Link></li>
            <li><Link href="/tienda" className="muted hover:text-white">Marketplace</Link></li>
            <li><Link href="/membresias" className="muted hover:text-white">VANTS Pro</Link></li>
          </ul>
        </div>
        <div>
          <div className="eyebrow mb-3">Juegos</div>
          <ul className="grid gap-1.5 small" data-testid="footer-juegos">
            <li><Link href="/torneos?juego=valorant" className="muted hover:text-white">VALORANT</Link></li>
            <li><Link href="/torneos?juego=cs2" className="muted hover:text-white">CS2</Link></li>
            <li><Link href="/torneos?juego=fortnite" className="muted hover:text-white">Fortnite</Link></li>
            <li><Link href="/torneos?juego=fc27" className="muted hover:text-white">EA SPORTS FC 27</Link></li>
            <li><Link href="/torneos" className="muted hover:text-white">Ver todos los torneos</Link></li>
          </ul>
        </div>
        <div>
          <div className="eyebrow mb-3">{autenticado ? "Tu cuenta y ayuda" : "Cuenta y ayuda"}</div>
          <ul className="grid gap-1.5 small" data-testid="footer-cuenta-jugador">
            {autenticado ? (
              <>
                <li><Link href="/perfil" className="muted hover:text-white">Mi perfil</Link></li>
                <li><Link href="/resumen" className="muted hover:text-white">Resumen general</Link></li>
                <li><Link href="/inventario" className="muted hover:text-white">Inventario</Link></li>
                <li><Link href="/soporte" className="muted hover:text-white">Soporte</Link></li>
                <li><Link href="/guia" className="muted hover:text-white">Guía del jugador</Link></li>
                <li><Link href="/servicios" className="muted hover:text-white">Servicios</Link></li>
              </>
            ) : (
              <>
                <li><Link href="/entrar" className="muted hover:text-white">Iniciar sesión</Link></li>
                <li><Link href="/registro" className="muted hover:text-white">Crear cuenta</Link></li>
                <li><Link href="/patrocinadores" className="muted hover:text-white">Patrocinantes</Link></li>
                <li><Link href="/servicios" className="muted hover:text-white">Servicios</Link></li>
                <li><Link href="/guia" className="muted hover:text-white">Guía del jugador</Link></li>
                <li><Link href="/soporte" className="muted hover:text-white">Soporte</Link></li>
              </>
            )}
          </ul>
        </div>
      </div>
      <div className="wrap py-5 flex flex-wrap gap-x-6 gap-y-2 justify-between small muted border-t" style={{ borderColor: "var(--linea-suave)" }}>
        <span>© {new Date().getFullYear()} VANTS Group Limited. Todos los derechos reservados.</span>
        <span className="flex flex-wrap gap-4">
          <Link href="/privacidad" className="hover:text-white">Privacidad</Link>
          <Link href="/terminos" className="hover:text-white">Términos</Link>
          <Link href="/eula" className="hover:text-white">EULA</Link>
          <Link href="/riot" className="hover:text-white">Riot</Link>
          <button type="button" onClick={openCookieSettings} className="hover:text-white cursor-pointer" data-testid="footer-cookies">Configuración de cookies</button>
        </span>
      </div>
      <p className="wrap pb-6 m-0 text-xs muted" data-testid="footer-riot-legal">
        VANTS isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
      </p>
    </footer>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [path] = useLocation();
  const autenticado = useAuth().status === "autenticado" || PREVIA_SIN_LOGIN;
  const primera = useRef(true);
  const [esMovil, setEsMovil] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 1023px)").matches : false,
  );
  const [desktopAbierto, setDesktopAbierto] = useState<boolean>(() => {
    try { return localStorage.getItem("vants_rail_open") !== "0"; } catch { return true; }
  });
  const [movilAbierto, setMovilAbierto] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 1023px)");
    const sync = () => setEsMovil(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    setMovilAbierto(false);
    // La primera carga no se anima (no retrasa la primera pintura); los cambios de página, sí.
    if (primera.current) primera.current = false;
    else transicionPagina();
  }, [path]);
  useEffect(() => iniciarMovimiento(), []);
  useEffect(() => {
    if (!movilAbierto) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMovilAbierto(false); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [movilAbierto]);

  // Rail lateral unificado en toda la web (incluido Inicio).
  const railVisible = desktopAbierto;

  const toggleRail = () => {
    if (esMovil || !autenticado) {
      setMovilAbierto((v) => !v);
      return;
    }
    setDesktopAbierto((v) => {
      const next = !v;
      try { localStorage.setItem("vants_rail_open", next ? "1" : "0"); } catch { /* sin storage */ }
      return next;
    });
  };

  return (
    <div className="relative isolate min-h-screen flex flex-col">
      {path !== "/" ? <ShadersFondo /> : null}
      <Header
        railAbierto={esMovil || !autenticado ? movilAbierto : desktopAbierto}
        onToggleRail={toggleRail}
      />
      {autenticado ? (
        <div className={"pv-app-shell relative z-[1]" + (railVisible ? " con-rail" : " sin-rail")}>
          {movilAbierto ? (
            <button
              type="button"
              className="pv-rail-backdrop"
              aria-label="Cerrar navegación lateral"
              onClick={() => setMovilAbierto(false)}
            />
          ) : null}
          {esMovil
            ? <CajonMovil abierto={movilAbierto} onCerrar={() => setMovilAbierto(false)} />
            : <RailWeb abierto={railVisible} />}
          <div className="pv-app-body">
            {/* Alto mínimo de una pantalla: mientras carga la página, el pie queda fuera de la vista y no salta (CLS). */}
            <main id="contenido" className="flex-1" style={{ minHeight: "100svh" }}><GuiaAviso />{children}</main>
            <Footer />
          </div>
        </div>
      ) : (
        <>
          {movilAbierto ? (
            <button
              type="button"
              className="pv-rail-backdrop"
              aria-label="Cerrar navegación pública"
              onClick={() => setMovilAbierto(false)}
            />
          ) : null}
          {esMovil ? <CajonInvitado abierto={movilAbierto} onCerrar={() => setMovilAbierto(false)} /> : null}
          <main id="contenido" className="relative z-[1] flex-1" style={{ minHeight: "100svh" }}><GuiaAviso />{children}</main>
          <Footer />
        </>
      )}
      <TabBar />
      <LoginGateOverlay />
      <BonoDiarioAuto />
      <CookieConsent />
      <Suspense fallback={null}>
        <VantsAiAssistant />
      </Suspense>
      <CursorDottedTrail />
      <OfflineIndicator />
    </div>
  );
}
