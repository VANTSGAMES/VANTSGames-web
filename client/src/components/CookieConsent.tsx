import { useEffect, useState } from "react";
import { Link } from "wouter";
import {
  COOKIE_SETTINGS_EVENT,
  applyGoogleConsent,
  readCookieConsent,
  saveCookieConsent,
  type CookiePrefs,
} from "@/lib/cookieConsent";
import { pub } from "@/lib/api";
import { VANTS_LOGO_PNG } from "./ui-vants";

type Vista = "cerrado" | "banner" | "ajustes";

function Switch({
  checked,
  disabled = false,
  onChange,
  label,
  testId,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange?: (next: boolean) => void;
  label: string;
  testId: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => !disabled && onChange?.(!checked)}
      data-testid={testId}
      className="relative inline-flex shrink-0 items-center rounded-full transition-colors"
      style={{
        width: 44,
        height: 24,
        padding: 2,
        background: checked ? "var(--rojo)" : "rgba(255,255,255,0.14)",
        opacity: disabled ? 0.65 : 1,
        cursor: disabled ? "not-allowed" : "pointer",
      }}
    >
      <span
        aria-hidden="true"
        className="block rounded-full bg-white transition-transform"
        style={{
          width: 20,
          height: 20,
          transform: checked ? "translateX(20px)" : "translateX(0px)",
        }}
      />
    </button>
  );
}

/**
 * Gestión de privacidad y cookies de VANTS GAMES:
 * - Primera visita: barra inferior discreta estilo esports (Ajustes / Solo esenciales / Aceptar todo).
 * - En cualquier momento: accesible desde «Configuración de cookies» en el pie de página.
 */
export function CookieConsent() {
  const [saved, setSaved] = useState<CookiePrefs | null>(() => readCookieConsent());
  const [vista, setVista] = useState<Vista>(() => (readCookieConsent() ? "cerrado" : "banner"));
  const [preferences, setPreferences] = useState<boolean>(() => readCookieConsent()?.preferences ?? true);
  const [analytics, setAnalytics] = useState<boolean>(() => readCookieConsent()?.analytics ?? true);

  useEffect(() => {
    if (saved) applyGoogleConsent(saved);
  }, [saved]);

  useEffect(() => {
    const onOpen = () => {
      const actual = readCookieConsent();
      setPreferences(actual?.preferences ?? true);
      setAnalytics(actual?.analytics ?? true);
      setVista("ajustes");
    };
    window.addEventListener(COOKIE_SETTINGS_EVENT, onOpen);
    return () => window.removeEventListener(COOKIE_SETTINGS_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (vista !== "ajustes") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setVista(saved ? "cerrado" : "banner");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [vista, saved]);

  const confirmar = (next: { preferences: boolean; analytics: boolean }) => {
    const res = saveCookieConsent(next);
    setSaved(res);
    setPreferences(res.preferences);
    setAnalytics(res.analytics);
    setVista("cerrado");
  };

  if (vista === "cerrado") return null;

  if (vista === "banner") {
    return (
      <aside
        role="dialog"
        aria-label="Configuración de privacidad y cookies"
        data-testid="cookie-banner"
        className="fixed inset-x-0 bottom-0 z-[70] border-t"
        style={{
          background: "rgba(11, 11, 15, 0.97)",
          borderColor: "rgba(255, 13, 46, 0.35)",
          boxShadow: "0 -18px 42px rgba(0, 0, 0, 0.72)",
          backdropFilter: "blur(14px)",
          WebkitBackdropFilter: "blur(14px)",
        }}
      >
        <div className="wrap py-5 grid gap-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <img src={pub(VANTS_LOGO_PNG)} alt="" width={24} height={24} style={{ width: 24, height: 24, objectFit: "contain" }} />
              <span className="d-3" style={{ letterSpacing: "0.14em", fontSize: "1rem" }}>
                VANTS <span style={{ color: "var(--gris-2)", fontWeight: 600 }}>GAMES</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => confirmar({ preferences: false, analytics: false })}
              className="btn btn-sm btn-ghost"
              aria-label="Cerrar y mantener solo cookies esenciales"
              title="Solo esenciales"
              data-testid="cookie-close"
              style={{ paddingInline: 8 }}
            >
              ✕
            </button>
          </div>

          <div className="grid gap-1.5">
            <h2 className="font-bold text-sm text-white">Configuración de privacidad</h2>
            <p className="small muted" style={{ lineHeight: 1.55, maxWidth: "105ch" }}>
              En VANTS GAMES usamos cookies técnicas esenciales para tu sesión segura (VANTS Identity) y, si lo permites, almacenamiento local para recordar tus preferencias y métricas agregadas (Cloudflare, Ahrefs y Google Tag Gateway) para mejorar la plataforma. No mostramos publicidad de terceros ni vendemos tus datos. Puedes cambiar o retirar tu consentimiento en cualquier momento desde «Configuración de cookies» en el pie de página.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex flex-wrap items-center gap-4 text-xs muted">
              <Link href="/privacidad" className="hover:text-white underline-offset-4 hover:underline">
                Política de privacidad
              </Link>
              <Link href="/terminos" className="hover:text-white underline-offset-4 hover:underline">
                Términos de servicio
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 ml-auto">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setVista("ajustes")}
                data-testid="cookie-btn-ajustes"
              >
                Ajustes
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => confirmar({ preferences: false, analytics: false })}
                data-testid="cookie-btn-esenciales"
              >
                Solo esenciales
              </button>
              <button
                type="button"
                className="btn btn-sm btn-rojo"
                onClick={() => confirmar({ preferences: true, analytics: true })}
                data-testid="cookie-btn-aceptar"
              >
                Aceptar todo
              </button>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cookie-modal-title"
      data-testid="cookie-modal"
      className="fixed inset-0 z-[80] flex items-center justify-center p-4"
      style={{ background: "rgba(4, 4, 7, 0.78)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) setVista(saved ? "cerrado" : "banner");
      }}
    >
      <div
        className="w-full max-w-xl rounded-xl border p-6 grid gap-5"
        style={{
          background: "#0f0f15",
          borderColor: "rgba(255, 255, 255, 0.12)",
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.75)",
          maxHeight: "90svh",
          overflowY: "auto",
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="grid gap-1">
            <div className="flex items-center gap-2">
              <img src={pub(VANTS_LOGO_PNG)} alt="" width={20} height={20} style={{ width: 20, height: 20, objectFit: "contain" }} />
              <span className="eyebrow">VANTS GAMES · Privacidad</span>
            </div>
            <h2 id="cookie-modal-title" className="d-3">Configuración de cookies</h2>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setVista(saved ? "cerrado" : "banner")}
            aria-label="Cerrar configuración de cookies"
            data-testid="cookie-modal-cerrar"
            style={{ paddingInline: 8 }}
          >
            ✕
          </button>
        </div>

        <p className="small muted">
          Elige qué categorías quieres activar en <code>vants.cc</code>. Tus cambios se aplican al instante y puedes modificarlos cuando quieras.
        </p>

        <div className="grid gap-3">
          <div className="p-4 rounded-lg border flex items-start justify-between gap-4" style={{ borderColor: "var(--linea-suave)", background: "var(--negro)" }}>
            <div className="grid gap-1">
              <div className="flex items-center gap-2">
                <strong className="text-sm text-white">Esenciales y seguridad</strong>
                <span className="tag tag-ok">Siempre activas</span>
              </div>
              <p className="text-xs muted">
                Necesarias para iniciar sesión con VANTS Identity (cookie <code>HttpOnly</code>), proteger la web con Cloudflare y verificar tráfico legítimo con App Check / reCAPTCHA Enterprise.
              </p>
            </div>
            <Switch checked disabled label="Cookies esenciales siempre activas" testId="cookie-toggle-essential" />
          </div>

          <div className="p-4 rounded-lg border flex items-start justify-between gap-4" style={{ borderColor: "var(--linea-suave)", background: "var(--negro)" }}>
            <div className="grid gap-1">
              <strong className="text-sm text-white">Preferencias del sitio</strong>
              <p className="text-xs muted">
                Permite recordar ajustes locales como país, orden del catálogo, vitrina de insignias y estado de avisos de interfaz en tu navegador.
              </p>
            </div>
            <Switch
              checked={preferences}
              onChange={setPreferences}
              label="Activar cookies de preferencias del sitio"
              testId="cookie-toggle-preferences"
            />
          </div>

          <div className="p-4 rounded-lg border flex items-start justify-between gap-4" style={{ borderColor: "var(--linea-suave)", background: "var(--negro)" }}>
            <div className="grid gap-1">
              <strong className="text-sm text-white">Analítica agregada</strong>
              <p className="text-xs muted">
                Mide visitas y rendimiento de forma agregada mediante Cloudflare Web Analytics, Ahrefs Web Analytics y Google Tag Gateway (<code>/lxic</code>). Sin anuncios ni seguimiento publicitario.
              </p>
            </div>
            <Switch
              checked={analytics}
              onChange={setAnalytics}
              label="Activar analítica agregada"
              testId="cookie-toggle-analytics"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: "var(--linea-suave)" }}>
          <div className="flex items-center gap-3 text-xs muted">
            <Link href="/privacidad" onClick={() => setVista("cerrado")} className="hover:text-white underline-offset-4 hover:underline">
              Privacidad
            </Link>
            <Link href="/terminos" onClick={() => setVista("cerrado")} className="hover:text-white underline-offset-4 hover:underline">
              Términos
            </Link>
          </div>
          <div className="flex flex-wrap gap-2 ml-auto">
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => confirmar({ preferences: false, analytics: false })}
              data-testid="cookie-modal-rechazar"
            >
              Solo esenciales
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => confirmar({ preferences, analytics })}
              data-testid="cookie-modal-guardar"
            >
              Guardar preferencias
            </button>
            <button
              type="button"
              className="btn btn-sm btn-rojo"
              onClick={() => confirmar({ preferences: true, analytics: true })}
              data-testid="cookie-modal-aceptar"
            >
              Aceptar todo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
