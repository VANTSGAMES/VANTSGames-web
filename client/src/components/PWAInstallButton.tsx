import { Link } from "wouter";
import { useOnlineStatus } from "@/lib/usePWAInstall";
import { ANDROID_APK, esAndroid } from "@/lib/androidApp";

/**
 * Acceso directo a VANTS Android (APK nativa, solo Android).
 * En un móvil Android descarga la APK directamente; en otros dispositivos lleva
 * a la sección de la app Android en /clipper#android. Muestra solo el icono de Android.
 */
export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const android = esAndroid();
  const clase = compact ? "btn btn-sm w-full justify-center" : "btn btn-sm btn-ghost";
  const icono = (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.6 9.48l1.84-3.18a.38.38 0 00-.66-.38l-1.86 3.22a11.4 11.4 0 00-9.84 0L5.22 5.92a.38.38 0 00-.66.38l1.84 3.18A10.8 10.8 0 001 18h22a10.8 10.8 0 00-5.4-8.52zM7 15.25a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5zm10 0a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5z" />
    </svg>
  );
  if (android) {
    return (
      <a
        href={ANDROID_APK}
        className={clase}
        title="Descargar VANTS Android (APK)"
        aria-label="Descargar VANTS Android (APK)"
        data-testid="button-app-android"
      >
        {icono}
      </a>
    );
  }
  return (
    <Link
      href="/clipper#android"
      className={clase}
      title="App VANTS para Android"
      aria-label="App VANTS para Android"
      data-testid="button-app-android"
    >
      {icono}
    </Link>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 px-3.5 py-2 border text-xs font-medium"
      style={{
        background: "var(--grafito-1)",
        borderColor: "rgba(245,192,68,0.5)",
        color: "var(--aviso)",
        fontFamily: "var(--f-mono)",
      }}
      data-testid="offline-indicator"
    >
      <span>Sin conexión — Mostrando datos en caché</span>
    </div>
  );
}
