import { useEffect, useState, type ReactNode } from "react";
import { PageHead } from "@/components/ui-vants";
import { useApi } from "@/lib/useApi";
import { ANDROID_APK, esAndroid } from "@/lib/androidApp";

/**
 * Descargas oficiales:
 *   - VANTS PC + Clipper (Windows): un solo instalador; el Clipper viene incluido dentro de VANTS PC.
 *   - VANTS Android: app nativa solo para Android (APK), sin funciones de PC.
 * Versiones, fechas y tamaños reales vía GET /int/descargas (GitHub Releases).
 */
const RELEASES = "https://github.com/feispla/Vants-Releases/releases";
/** Respaldo si la API no responde: alias estable del último instalador de VANTS PC. */
const PC_RESPALDO = RELEASES + "/latest/download/VANTS-Install.exe";
const WINGET_PC = "winget install VANTSGAMES.Banter";

type Release = { version: string; tag: string; fecha: string | null; archivo: string; url: string; bytes: number | null; sha256_url: string | null; notas_url: string };
type Descargas = { pc: Release | null; android: Release | null };

const mb = (b: number | null) => (b ? Math.round(b / 1_048_576) + " MB" : null);
const fecha = (s: string | null) => (s ? new Date(s).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" }) : null);

function Copiar({ texto }: { texto: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="comando"
      onClick={async () => { try { await navigator.clipboard.writeText(texto); setOk(true); setTimeout(() => setOk(false), 1600); } catch { /* sin portapapeles */ } }}
      aria-label={"Copiar comando: " + texto}
    >
      <code>{texto}</code>
      <span className="small">{ok ? "Copiado" : "Copiar"}</span>
    </button>
  );
}

function Version({ r, cargando }: { r: Release | null | undefined; cargando: boolean }) {
  if (cargando) return <span className="tag">Comprobando versión…</span>;
  if (!r) return null;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className="tag tag-ok">v{r.version}</span>
      {fecha(r.fecha) && <span className="small muted">{fecha(r.fecha)}</span>}
      {mb(r.bytes) && <span className="small muted">· {mb(r.bytes)}</span>}
    </span>
  );
}

function Verificacion({ r }: { r: Release | null | undefined }) {
  if (!r) return null;
  return (
    <span className="flex flex-wrap gap-3 small">
      {r.sha256_url && <a href={r.sha256_url} target="_blank" rel="noopener noreferrer" className="link-arrow">SHA-256 →</a>}
      <a href={r.notas_url} target="_blank" rel="noopener noreferrer" className="link-arrow">Notas de la versión →</a>
    </span>
  );
}

function Lista({ items }: { items: [string, string][] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map(([t, x]) => (
        <li key={t} className="juntos">
          <strong className="small">{t}</strong>
          <span className="small muted">{x}</span>
        </li>
      ))}
    </ul>
  );
}

function Seccion({ id, icono, etiqueta, titulo, children, lista }: { id: string; icono: ReactNode; etiqueta: ReactNode; titulo: ReactNode; children: ReactNode; lista: [string, string][] }) {
  return (
    <section id={id} className="suite scroll-mt-24" data-testid={"apps-" + id}>
      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr] items-start">
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="app-icono" aria-hidden>{icono}</span>
            {etiqueta}
          </div>
          <h2 className="d-2">{titulo}</h2>
          {children}
        </div>
        <Lista items={lista} />
      </div>
    </section>
  );
}

const IcoWin = <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M3 5.5l7.5-1v7H3zM11.5 4.4L21 3v8.5h-9.5zM3 12.5h7.5v7L3 18.5zM11.5 12.5H21V21l-9.5-1.4z" /></svg>;
const IcoAndroid = <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M17.6 9.48l1.84-3.18a.38.38 0 00-.66-.38l-1.86 3.22a11.4 11.4 0 00-9.84 0L5.22 5.92a.38.38 0 00-.66.38l1.84 3.18A10.8 10.8 0 001 18h22a10.8 10.8 0 00-5.4-8.52zM7 15.25a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5zm10 0a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5z" /></svg>;

const PC_FUNCIONES: [string, string][] = [
  ["Clipper incluido", "Instant Replay con F8 en GPU, auto-clipping con Medal y montajes 9:16. Viene dentro de VANTS PC: nada que instalar aparte."],
  ["Guardar clip desde el Launcher", "Un botón en VANTS PC guarda el Instant Replay y te avisa con una notificación de Windows."],
  ["Lanzador y VANTS Shield", "Juegos en 1 clic y verificación anti-cheat pre-torneo con comprobante."],
  ["Se actualiza solo", "VANTS PC y su Clipper se actualizan juntos desde las releases oficiales."],
];

const ANDROID_FUNCIONES: [string, string][] = [
  ["Hecha para tu móvil", "App nativa en Kotlin + Jetpack Compose con tema VANTS, rápida y ligera."],
  ["Consola de agentes IA", "Órdenes a los agentes de VANTS con cola de aprobación desde el teléfono."],
  ["Torneos y ranking", "Sigue eventos y la clasificación pública de la comunidad."],
  ["Protegida con huella", "Confirma decisiones sensibles con huella, rostro o el bloqueo del dispositivo."],
];

export default function Apps() {
  const q = useApi<Descargas>("/int/descargas");
  const d = q.data;
  const android = esAndroid();
  // El enlace #android de la cabecera lleva directo a la sección de la app Android.
  useEffect(() => {
    if (window.location.hash.endsWith("#android")) document.getElementById("android")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [q.isSuccess]);

  const pc = (
    <Seccion
      id="pc"
      icono={IcoWin}
      etiqueta={<><span className="tag tag-rojo">Windows 10/11</span><Version r={d?.pc} cargando={q.isLoading} /></>}
      titulo={<>VANTS PC <span style={{ color: "var(--rojo)" }}>+</span> Clipper</>}
      lista={PC_FUNCIONES}
    >
      <p className="muted" style={{ maxWidth: "58ch" }}>Un solo instalador: el cliente de escritorio de VANTS con el Clipper ya integrado. Instálalo una vez y graba, guarda y gestiona tus clips desde el Launcher.</p>
      <div className="flex flex-wrap gap-2">
        <a href={d?.pc?.url || PC_RESPALDO} className="btn btn-rojo" data-testid="descargar-pc">Descargar VANTS PC + Clipper{d?.pc ? ` v${d.pc.version}` : ""}</a>
      </div>
      <Copiar texto={WINGET_PC} />
      <Verificacion r={d?.pc} />
    </Seccion>
  );

  const app = (
    <Seccion
      id="android"
      icono={IcoAndroid}
      etiqueta={<><span className="tag tag-ok">Solo Android</span><Version r={d?.android} cargando={q.isLoading} /></>}
      titulo={<>VANTS <span style={{ color: "var(--rojo)" }}>Android</span></>}
      lista={ANDROID_FUNCIONES}
    >
      <p className="muted" style={{ maxWidth: "58ch" }}>La app oficial de VANTS para teléfonos y tablets Android (8.0 o superior). Descarga la APK firmada e instálala en tu dispositivo.</p>
      <div className="flex flex-wrap gap-2">
        <a href={d?.android?.url || ANDROID_APK} className="btn btn-rojo" data-testid="descargar-android">Descargar APK{d?.android ? ` v${d.android.version}` : ""}</a>
      </div>
      {!android && <p className="small muted">Abre esta página desde tu móvil Android para descargarla directamente.</p>}
      <Verificacion r={d?.android} />
    </Seccion>
  );

  return (
    <>
      <PageHead eyebrow="Descargas oficiales" title={<>Apps de <span style={{ color: "var(--rojo)" }}>VANTS</span></>} lead="Instaladores oficiales verificados con SHA-256: VANTS PC + Clipper para Windows y la app nativa para Android." />
      {/* En un Android se muestra primero su app. */}
      <div className="wrap grid gap-6 pb-16">{android ? <>{app}{pc}</> : <>{pc}{app}</>}</div>
    </>
  );
}
