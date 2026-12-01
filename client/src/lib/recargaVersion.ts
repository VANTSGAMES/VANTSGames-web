/**
 * Tras cada despliegue cambian los nombres de los archivos JS (Apps-xxxx.js). Una pestaña
 * abierta o una copia en caché del service worker puede pedir el archivo viejo, que ya no
 * existe: «Failed to fetch dynamically imported module». Se recarga la página UNA vez para
 * traer la versión nueva (con guarda en sessionStorage para no entrar en bucle).
 */
const CLAVE = "vants:recarga-version";
const VENTANA_MS = 30_000;

export function esErrorDeVersion(msg: unknown): boolean {
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|Loading chunk \S+ failed/i.test(String(msg || ""));
}

/** Recarga una sola vez por ventana de 30 s. Devuelve true si va a recargar. */
export function recargarPorVersion(ahora = Date.now(), almacen: Pick<Storage, "getItem" | "setItem"> | null = typeof sessionStorage !== "undefined" ? sessionStorage : null, recargar = () => window.location.reload()): boolean {
  try {
    const previa = Number(almacen?.getItem(CLAVE) || 0);
    if (previa && ahora - previa < VENTANA_MS) return false;
    almacen?.setItem(CLAVE, String(ahora));
  } catch { /* sin almacenamiento: se recarga igualmente una vez */ }
  recargar();
  return true;
}

/** Escucha el evento de Vite para fallos al precargar módulos dinámicos. */
export function instalarRecargaPorVersion() {
  if (typeof window === "undefined") return;
  window.addEventListener("vite:preloadError", (ev) => {
    if (recargarPorVersion()) ev.preventDefault();
  });
}
