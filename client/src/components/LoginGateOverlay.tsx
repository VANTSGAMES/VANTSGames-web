import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { buildDiscordStartUrl, buildSteamStartUrl } from "@/lib/vantsIdentity";
import { Mark } from "./ui-vants";
import { pub } from "@/lib/api";
import { LOGIN_PROMPT_STORAGE_KEY, shouldShowLoginPrompt } from "@/lib/loginPrompt";

function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(LOGIN_PROMPT_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function saveDismissed(): void {
  try {
    sessionStorage.setItem(LOGIN_PROMPT_STORAGE_KEY, "1");
  } catch {
    // Entornos sin sessionStorage disponible
  }
}

export function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.56-5.15 3.56-8.66z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.29 14.28A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.28V6.62H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l4-3.1z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l4 3.1c.94-2.84 3.59-4.95 6.71-4.95z" />
    </svg>
  );
}

/**
 * Apartado de inicio de sesión inmediato al entrar en la página.
 * Pide iniciar sesión nada más abrir VANTS GAMES y permite continuar con cuenta VANTS (Auth0) o Google.
 */
export function LoginGateOverlay() {
  const [path] = useLocation();
  const { status, login, signingIn, authError } = useAuth();
  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed());

  const visible = shouldShowLoginPrompt({
    authStatus: status,
    firebaseSignedIn: status === "autenticado",
    firebaseReady: status !== "cargando",
    path,
    dismissed,
  });

  useEffect(() => {
    if (!visible) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        saveDismissed();
        setDismissed(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [visible]);

  if (!visible) return null;

  const cerrarVisitante = () => {
    saveDismissed();
    setDismissed(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
      style={{ background: "rgba(5, 5, 7, 0.9)", backdropFilter: "blur(10px)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-entry-title"
      data-testid="login-entry-gate"
    >
      <div
        className="relative w-full max-w-md chamfer border overflow-hidden my-auto"
        style={{
          background: "var(--grafito-1)",
          borderColor: "var(--linea)",
          boxShadow: "0 28px 80px rgba(0, 0, 0, 0.85), inset 0 2px 0 var(--rojo)",
        }}
      >
        <div className="hero-fondo absolute inset-0 opacity-45 pointer-events-none" aria-hidden="true" />
        <div className="gate-mascota" aria-hidden="true" data-testid="gate-mascota">
          <img src={pub("img/mascota.webp")} alt="" />
        </div>
        <div className="relative p-7 sm:p-8 pt-2 sm:pt-3 grid gap-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Mark size={30} />
              <span className="d-3" style={{ letterSpacing: "0.14em", fontSize: "1.1rem" }}>
                VANTS<span style={{ color: "var(--gris-2)", fontWeight: 600 }}> GAMES</span>
              </span>
            </div>
            <span className="eyebrow">Acceso</span>
          </div>

          <div className="grid gap-2">
            <h2 id="login-entry-title" className="d-2">
              Inicia sesión para entrar a <span style={{ color: "var(--rojo)" }}>VANTS</span>
            </h2>
            <p className="small muted">
              Conecta tu cuenta para acceder a tu perfil de jugador, clips privados, torneos, planes, recargas y estadísticas del circuito.
            </p>
          </div>

          <div className="grid gap-2.5">
            <a
              href={buildSteamStartUrl(path)}
              className="ac-btn ac-steam w-full justify-center flex items-center gap-2.5"
              data-testid="entry-login-steam"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-9.9 8.6l5.3 2.2a2.9 2.9 0 0 1 1.7-.5h.2l2.4-3.4v-.1a4 4 0 1 1 4 4h-.1l-3.4 2.4v.2a2.9 2.9 0 0 1-5.8.6L2.4 14.3A10 10 0 1 0 12 2zm-3.2 14.8a2.2 2.2 0 0 0 2.9-1.1 2.2 2.2 0 0 0-1.1-2.9l-1.3-.5a1.6 1.6 0 0 1 2.1.8 1.6 1.6 0 0 1-.8 2.1 1.6 1.6 0 0 1-1.6-.1l-.2.7zm7-6.1a2.7 2.7 0 1 0-2.7-2.7 2.7 2.7 0 0 0 2.7 2.7zm0-4.4a1.7 1.7 0 1 1-1.7 1.7 1.7 1.7 0 0 1 1.7-1.7z" /></svg>
              <span>Continuar con Steam</span>
            </a>
            <button
              type="button"
              className="ac-btn ac-google w-full justify-center flex items-center gap-2.5"
              disabled={signingIn}
              onClick={() => login()}
              data-testid="entry-login-google"
            >
              <GoogleIcon />
              <span>{signingIn ? "Conectando con Google…" : "Continuar con Google"}</span>
            </button>
            <a
              href={buildDiscordStartUrl(path)}
              className="ac-btn ac-discord w-full justify-center flex items-center gap-2.5"
              data-testid="entry-login-discord"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.3 4.4A19.8 19.8 0 0015.9 3l-.2.4c1.6.4 2.9 1 4.2 1.8a16.2 16.2 0 00-14 0c1.3-.8 2.7-1.5 4.2-1.8L9.9 3a19.7 19.7 0 00-4.4 1.4C2.8 8.3 2.1 12.1 2.4 15.8a19.9 19.9 0 005.5 2.8l1.1-1.8a12.9 12.9 0 01-1.9-.9l.5-.4a14.2 14.2 0 0011 0l.5.4c-.6.4-1.3.7-1.9.9l1.1 1.8a19.8 19.8 0 005.5-2.8c.4-4.3-.7-8-2.5-11.4zM9 13.6c-.9 0-1.6-.8-1.6-1.8S8.1 10 9 10s1.6.8 1.6 1.8-.7 1.8-1.6 1.8zm6 0c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.6.8 1.6 1.8-.7 1.8-1.6 1.8z" /></svg>
              <span>Continuar con Discord</span>
            </a>
            <Link
              href="/entrar"
              className="ac-btn ac-primary-btn w-full justify-center"
              onClick={cerrarVisitante}
              data-testid="entry-login-email"
            >
              Entrar con código al correo
            </Link>
          </div>

          {authError && (
            <p className="small" role="alert" style={{ color: "#ff5468" }} data-testid="entry-login-error">
              {authError}
            </p>
          )}

          <div
            className="pt-4 border-t flex flex-wrap items-center justify-between gap-3 text-xs"
            style={{ borderColor: "var(--linea-suave)" }}
          >
            <button
              type="button"
              className="underline muted hover:text-white cursor-pointer"
              onClick={cerrarVisitante}
              data-testid="entry-continue-guest"
            >
              Explorar sin cuenta
            </button>
            <div className="flex items-center gap-3 muted">
              <Link href="/privacidad" className="hover:text-white" onClick={cerrarVisitante}>
                Privacidad
              </Link>
              <Link href="/terminos" className="hover:text-white" onClick={cerrarVisitante}>
                Términos
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
