import { GuiaAviso } from "./GuiaAviso";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useRol } from "@/lib/rol";
import { Link, useLocation } from "wouter";
import { NAV, NAV_INVITADO, PERFIL_LINKS } from "@/lib/nav";
import { useRangoVants } from "@/lib/panel";
import { PREVIA_SIN_LOGIN } from "@/lib/previa";
import { iniciarMovimiento, transicionPagina } from "@/lib/movimiento";
import { useAuth } from "@/lib/auth";
import { Wordmark, AvatarImg } from "./ui-vants";
import { useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/useApi";
import { api } from "@/lib/api";
import { PWAInstallButton, OfflineIndicator } from "./PWAInstallButton";
import { LoginGateOverlay } from "./LoginGateOverlay";
import { useDirectosLive } from "./DirectosLive";
import { BonoDiarioAuto } from "./BonoDiario";
import { CookieConsent } from "./CookieConsent";
import { openCookieSettings } from "@/lib/cookieConsent";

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

/** Icono de cada grupo de la navegación (v5, estilo circuito). */
function Dropdown({ label, base, links, path, badge }: { label: string; base: string; links: { label: string; to: string; hint?: string; privado?: boolean }[]; path: string; badge?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { status } = useAuth();
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  useEffect(() => setOpen(false), [path]);
  const activo = links.some((l) => path === l.to || (l.to !== "/" && path.startsWith(l.to + "/"))) || path.startsWith(base);
  const visibles = links.filter((l) => !l.privado || status === "autenticado" || PREVIA_SIN_LOGIN);
  return (
    <div className="nav-item" ref={ref} onMouseLeave={() => setOpen(false)}>
      <button
        className={"nav-hud-item" + (activo ? " activo" : "")}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        data-testid={base === "/" ? "nav-inicio" : "nav-" + base.slice(1)}
      >
        {label}
        {badge}
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M1 3l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" /></svg>
      </button>
      {open && (
        <div className="nav-menu" role="menu">
          {visibles.map((l) => (
            <Link key={l.to} href={l.to} role="menuitem" data-testid={"navlink-" + l.to.replace(/\//g, "-")}>
              {l.label}
              {l.hint && <small>{l.hint}</small>}
            </Link>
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

/** Páginas que encuentra el buscador de la barra (además de los jugadores del circuito). */
const PAGINAS_BUSCADOR: { label: string; to: string }[] = [
  ...NAV.flatMap((g) => (g.links.length ? g.links.map((l) => ({ label: l.label, to: l.to })) : [{ label: g.label, to: g.base }])),
  ...PERFIL_LINKS.map((l) => ({ label: l.label, to: l.to })),
  { label: "Insignias", to: "/insignias" },
  { label: "Guía del jugador", to: "/guia" },
  { label: "Servicios web", to: "/servicios" },
];
const sinAcentos = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Buscador de la barra: páginas de VANTS y jugadores (perfil público). */
function Buscador() {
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
  const paginas = t ? PAGINAS_BUSCADOR.filter((p) => sinAcentos(p.label).includes(t)).slice(0, 5) : [];
  const jugadores = t ? (jug.data?.jugadores || []).filter((j) => sinAcentos(j.nick || "").includes(t)).slice(0, 5) : [];
  const ir = (to: string) => { setOpen(false); setQ(""); navegar(to); };
  const primero = paginas[0]?.to || (jugadores[0] ? "/u/" + jugadores[0].pid : null);
  return (
    <div className="pv-buscar" ref={ref}>
      <form role="search" onSubmit={(e) => { e.preventDefault(); if (primero) ir(primero); }}>
        <svg viewBox="0 0 24 24" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          type="search"
          value={q}
          placeholder="Buscar"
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
  if (status === "autenticado") {
    return (
      <div className="flex items-center gap-2">
        <Buscador />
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

export function Header() {
  const [path] = useLocation();
  const autenticado = useAuth().status === "autenticado" || PREVIA_SIN_LOGIN;
  const { liveCount } = useDirectosLive();
  const liveBadge =
    liveCount > 0 ? (
      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider leading-none" style={{ color: "#ff5468" }} data-testid="nav-comunidad-live-alert" title={`${liveCount} en vivo en Comunidad`}>
        <span className="dot-live" aria-hidden="true" />
        LIVE
      </span>
    ) : null;
  return (
    <header className="hdr">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 btn btn-sm">Saltar al contenido</a>
      <div className="wrap hdr-in">
        <Wordmark />
        {autenticado ? (
          <nav className="hidden lg:flex mx-auto" aria-label="Principal">
            <div className="nav-hud pv-nav">
              {NAV.map((g) =>
                g.links.length === 0 ? (
                  <Link
                    key={g.base}
                    href={g.base}
                    className={"nav-hud-item" + (esActivo(path, g.base) ? " activo" : "")}
                    data-testid={g.base === "/" ? "nav-inicio" : "nav-" + g.base.slice(1)}
                  >
                    {g.label}
                    {g.base === "/comunidad" ? liveBadge : null}
                  </Link>
                ) : (
                  <Dropdown key={g.base} {...g} path={path} badge={g.base === "/comunidad" ? liveBadge : null} />
                ),
              )}
            </div>
          </nav>
        ) : (
          <nav className="hidden lg:flex mx-auto nav-simple" aria-label="Principal">
            {NAV_INVITADO.map((l) => (
              <Link
                key={l.to}
                href={l.to}
                className={esActivo(path, l.to) ? "activo" : undefined}
                data-testid={"nav-invitado-" + l.to.slice(1)}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        )}
        <div className="ml-auto lg:ml-0 flex items-center gap-2">
          <EnlaceControl />
          {autenticado ? <span className="hidden 2xl:contents"><PWAInstallButton /></span> : null}
          <AccountButton />
        </div>
      </div>
    </header>
  );
}

const ICONOS: Record<string, JSX.Element> = {
  "/": <path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" />,
  "/rankeds": <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3" />,
  "/sala": <path d="M16 11a4 4 0 10-8 0M4 21a8 8 0 0116 0M12 3v4" />,
  "/comunidad": <path d="M21 12a8 8 0 01-11.6 7.1L4 21l1.9-5.4A8 8 0 1121 12z" />,
  "/clipper": <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />,
};

/** Barra de pestañas inferior en móvil y tablet: navegación al pulgar. */
export function TabBar() {
  const [path] = useLocation();
  const { liveCount } = useDirectosLive();
  const items = [
    { label: "Inicio", base: "/" },
    { label: "Rankeds", base: "/rankeds" },
    { label: "Sala", base: "/sala" },
    { label: "Comunidad", base: "/comunidad" },
    { label: "VANTS PC", base: "/clipper" },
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
  return (
    <footer className="mt-20 border-t" style={{ borderColor: "var(--linea-suave)", background: "linear-gradient(180deg, var(--grafito-1), var(--negro))" }}>
      <div className="wrap py-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_0.85fr_1fr]">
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
          <div className="eyebrow mb-3">Plataforma</div>
          <ul className="grid gap-1.5 small" data-testid="footer-plataforma">
            {NAV.filter((g) => g.base !== "/").map((g) => <li key={g.base}><Link href={g.base} className="muted hover:text-white">{g.label}</Link></li>)}
          </ul>
        </div>
        <div>
          <div className="eyebrow mb-3">Juegos</div>
          <ul className="grid gap-1.5 small" data-testid="footer-juegos">
            <li><Link href="/track/valorant" className="muted hover:text-white">VALORANT</Link></li>
            <li><Link href="/track/cs2" className="muted hover:text-white">CS2</Link></li>
            <li><Link href="/track/fortnite" className="muted hover:text-white">Fortnite</Link></li>
            <li><Link href="/track/fc27" className="muted hover:text-white">EA SPORTS FC 27</Link></li>
            <li><Link href="/track#juegos" className="muted hover:text-white">y muchos más...</Link></li>
          </ul>
        </div>
        <div>
          <div className="eyebrow mb-3">Apps</div>
          <ul className="grid gap-1.5 small">
            <li><Link href="/clipper" className="muted hover:text-white">VANTS PC</Link></li>
          </ul>
        </div>
        <div>
          <div className="eyebrow mb-3">Cuenta de jugador</div>
          <ul className="grid gap-1.5 small" data-testid="footer-cuenta-jugador">
            <li><Link href="/perfil" className="muted hover:text-white">Mi perfil</Link></li>
            <li><Link href="/" className="muted hover:text-white">Explorar</Link></li>
            <li><Link href="/servicios" className="muted hover:text-white">Servicios</Link></li>
            <li><Link href="/entrar" className="muted hover:text-white">Iniciar sesión</Link></li>
            <li><Link href="/registro" className="muted hover:text-white">Crear cuenta</Link></li>
            <li><Link href="/guia" className="muted hover:text-white">Guía del jugador</Link></li>
          </ul>
        </div>
      </div>
      <div className="wrap py-5 flex flex-wrap gap-x-6 gap-y-2 justify-between small muted border-t" style={{ borderColor: "var(--linea-suave)" }}>
        <span>© {new Date().getFullYear()} VANTS Group Limited. Todos los derechos reservados.</span>
        <span className="flex flex-wrap gap-4">
          <Link href="/privacidad" className="hover:text-white">Privacidad</Link>
          <Link href="/terminos" className="hover:text-white">Términos</Link>
          <Link href="/eula" className="hover:text-white">EULA</Link>
          <button type="button" onClick={openCookieSettings} className="hover:text-white cursor-pointer" data-testid="footer-cookies">Configuración de cookies</button>
        </span>
      </div>
    </footer>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [path] = useLocation();
  const primera = useRef(true);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    // La primera carga no se anima (no retrasa la primera pintura); los cambios de página, sí.
    if (primera.current) primera.current = false;
    else transicionPagina();
  }, [path]);
  useEffect(() => iniciarMovimiento(), []);
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      {/* Alto mínimo de una pantalla: mientras carga la página, el pie queda fuera de la vista y no salta (CLS). */}
      <main id="contenido" className="flex-1" style={{ minHeight: "100svh" }}><GuiaAviso />{children}</main>
      <Footer />
      <TabBar />
      <LoginGateOverlay />
      <BonoDiarioAuto />
      <CookieConsent />
      <Suspense fallback={null}>
        <VantsAiAssistant />
      </Suspense>
      <OfflineIndicator />
    </div>
  );
}
