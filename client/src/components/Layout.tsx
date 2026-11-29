import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useRol } from "@/pages/Vants";
import { Link, useLocation } from "wouter";
import { NAV } from "@/lib/nav";
import { useAuth } from "@/lib/auth";
import { Wordmark } from "./ui-vants";
import { useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/useApi";
import { api } from "@/lib/api";
import { PWAInstallButton, OfflineIndicator } from "./PWAInstallButton";
import { LoginGateOverlay } from "./LoginGateOverlay";
import { useDirectosLive } from "./DirectosLive";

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

function Dropdown({ label, base, links, path }: { label: string; base: string; links: { label: string; to: string; hint?: string; privado?: boolean }[]; path: string }) {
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
  const visibles = links.filter((l) => !l.privado || status === "autenticado");
  return (
    <div className="nav-item" ref={ref} onMouseLeave={() => setOpen(false)}>
      <button
        className={"nav-btn" + (activo ? " activo" : "")}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        data-testid={"nav-" + base.slice(1)}
      >
        {label}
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

function AccountButton() {
  const { status, user, login, logout, signingIn } = useAuth();
  if (status === "autenticado") {
    return (
      <div className="flex items-center gap-2">
        <Campana />
        <EnlacePublicar />
        <Link href="/perfil" className="btn btn-sm btn-rojo" data-testid="link-perfil">Mi perfil</Link>
        <button className="btn btn-sm btn-ghost" onClick={() => logout()} data-testid="button-logout" aria-label={"Cerrar sesión" + (user?.nickname ? " de " + user.nickname : "")}>Salir</button>
      </div>
    );
  }
  return (
    <button
      type="button"
      className="btn btn-sm btn-rojo"
      onClick={() => login()}
      disabled={status === "cargando" || signingIn}
      data-testid="button-login"
    >
      {signingIn ? "Conectando…" : "Iniciar sesión"}
    </button>
  );
}

export function Header() {
  const [path] = useLocation();
  const { liveCount } = useDirectosLive();
  const navItems = [
    { label: "Inicio", base: "/" },
    ...NAV.map((g) => ({ label: g.label, base: g.base })),
  ];
  const liveBadge =
    liveCount > 0 ? (
      <span
        className="inline-flex items-center gap-1 ml-1.5 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider leading-none"
        style={{
          background: "rgba(255,13,46,.2)",
          border: "1px solid rgba(255,13,46,.7)",
          color: "#ff5468",
        }}
        data-testid="nav-comunidad-live-alert"
        title={`${liveCount} en vivo en Comunidad`}
      >
        <span className="dot-live" aria-hidden="true" />
        LIVE
      </span>
    ) : null;
  return (
    <header className="hdr">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 btn btn-sm">Saltar al contenido</a>
      <div className="wrap hdr-in">
        <Wordmark />
        <nav className="hidden lg:flex items-center ml-4" aria-label="Principal">
          <Link href="/" className={"nav-btn" + (path === "/" ? " activo" : "")} data-testid="nav-inicio">Inicio</Link>
          {NAV.map((g) => (
            g.links.length === 0 ? (
              <Link
                key={g.base}
                href={g.base}
                className={"nav-btn" + (path === g.base || path.startsWith(g.base + "/") ? " activo" : "")}
                data-testid={"nav-" + g.base.slice(1)}
              >
                {g.label}
                {g.base === "/comunidad" ? liveBadge : null}
              </Link>
            ) : (
              <Dropdown key={g.base} {...g} path={path} />
            )
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden sm:inline-flex"><PWAInstallButton /></span>
          <AccountButton />
        </div>
      </div>
      <nav
        className="lg:hidden border-t overflow-x-auto"
        style={{ borderColor: "var(--linea-suave)" }}
        aria-label="Navegación móvil"
        data-testid="nav-movil"
      >
        <div className="wrap flex items-center gap-1">
          {navItems.map((item) => {
            const activo = item.base === "/" ? path === "/" : path === item.base || path.startsWith(item.base + "/");
            return (
              <Link
                key={item.base}
                href={item.base}
                className={"nav-btn shrink-0 whitespace-nowrap" + (activo ? " activo" : "")}
                style={{ height: 42, fontSize: "0.88rem", padding: "0 0.65rem" }}
                data-testid={"nav-mob-" + (item.base === "/" ? "inicio" : item.base.slice(1))}
              >
                {item.label}
                {item.base === "/comunidad" ? liveBadge : null}
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}

export function Footer() {
  const { status } = useAuth();
  return (
    <footer className="mt-16 border-t" style={{ borderColor: "var(--linea-suave)", background: "var(--grafito-1)" }}>
      <div className="wrap py-12 grid gap-10 md:grid-cols-[1.6fr_1fr_1fr]">
        <div className="grid gap-4 content-start">
          <Wordmark />
          <p className="d-3" style={{ letterSpacing: "0.12em" }}>Compete. Connect. <span style={{ color: "var(--rojo)" }}>Dominate.</span></p>
          <p className="muted small" style={{ maxWidth: "40ch" }}>Plataforma competitiva de siete videojuegos, desde Venezuela para Latinoamérica.</p>
        </div>
        <div>
          <div className="eyebrow mb-3">Plataforma</div>
          <ul className="grid gap-1.5 small">
            {NAV.map((g) => <li key={g.base}><Link href={g.base} className="muted hover:text-white">{g.label}</Link></li>)}
          </ul>
        </div>
        <div>
          <div className="eyebrow mb-3">Cuenta de jugador</div>
          <ul className="grid gap-1.5 small">
            {status === "autenticado" ? (
              <>
                <li><Link href="/perfil" className="muted hover:text-white">Mi perfil</Link></li>
                <li><Link href="/perfil/membresia" className="muted hover:text-white">Planes</Link></li>
                <li><Link href="/perfil/estadisticas" className="muted hover:text-white">Estadísticas</Link></li>
                <li><Link href="/perfil/ajustes" className="muted hover:text-white">Configuración</Link></li>
              </>
            ) : (
              <>
                <li><Link href="/entrar" className="muted hover:text-white">Iniciar sesión</Link></li>
                <li><Link href="/registro" className="muted hover:text-white">Crear cuenta</Link></li>
                <li><Link href="/perfil" className="muted hover:text-white">Mi perfil</Link></li>
              </>
            )}
          </ul>
        </div>
      </div>
      <div className="wrap py-5 flex flex-wrap gap-x-6 gap-y-2 justify-between small muted border-t" style={{ borderColor: "var(--linea-suave)" }}>
        <span>© {new Date().getFullYear()} VANTS GAMES. VALORANT, League of Legends y Wild Rift son marcas de Riot Games; Counter-Strike 2 es marca de Valve; Fortnite es marca de Epic Games; EA SPORTS FC es marca de EA y Free Fire es marca de Garena.</span>
        <span className="flex gap-4">
          <Link href="/privacidad" className="hover:text-white">Privacidad</Link>
          <Link href="/terminos" className="hover:text-white">Términos</Link>
          <a href="https://www.twitch.tv/feisreal" target="_blank" rel="noopener noreferrer" className="hover:text-white">Twitch</a>
          <a href="https://www.youtube.com/@feispla" target="_blank" rel="noopener noreferrer" className="hover:text-white">YouTube</a>
        </span>
      </div>
    </footer>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [path] = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [path]);
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main id="contenido" className="flex-1">{children}</main>
      <Footer />
      <LoginGateOverlay />
      <Suspense fallback={null}>
        <VantsAiAssistant />
      </Suspense>
      <OfflineIndicator />
    </div>
  );
}
