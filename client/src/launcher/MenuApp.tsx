import type { TabLauncher } from "./tipos";

/**
 * Iconos fijos al pie del menú: Biblioteca, VANTS Shield y la sesión.
 * Es todo lo que quedaba del menú lateral antiguo; el resto vive en la portada.
 */
export interface MenuAppProps {
  ir: (tab: TabLauncher) => void;
  isPc: boolean;
  conSesion: boolean;
  shieldAlerta: boolean;
  entrar: () => void;
  cerrarSesion: () => void;
}

const ICO = {
  juegos: "M6 9h12a4 4 0 0 1 0 8l-2-2H8l-2 2a4 4 0 0 1 0-8zM8 11v3M6.5 12.5h3M15 12h.01M17 14h.01",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  salir: "M10 4H5v16h5M14 8l4 4-4 4M18 12H9",
  entrar: "M14 4h5v16h-5M10 8l4 4-4 4M14 12H4",
};

function Btn({ d, img, label, activo, alerta, onClick }: { d: string; img?: string; label: string; activo?: boolean; alerta?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={"vp-nav-btn" + (activo ? " activo" : "") + (alerta ? " alerta" : "")} onClick={onClick} title={label} aria-label={label} aria-current={activo ? "page" : undefined}>
      {img
        ? <span className="mw-ico" style={{ ["--ico" as string]: `url(/iconos-vp/${img}.webp)` }} aria-hidden />
        : <svg viewBox="0 0 24 24"><path d={d} /></svg>}
    </button>
  );
}

export function AccesosPie({ p, tab }: { p: MenuAppProps; tab?: TabLauncher }) {
  return (
    <>
      {p.isPc && <Btn d={ICO.juegos} label="Biblioteca de juegos" activo={tab === "juegos"} onClick={() => p.ir("juegos")} />}
      {p.isPc && <Btn d={ICO.shield} label={p.shieldAlerta ? "VANTS Shield · revisar alerta" : "VANTS Shield"} activo={tab === "shield"} alerta={p.shieldAlerta} onClick={() => p.ir("shield")} />}
      {p.conSesion
        ? <Btn d={ICO.salir} img="m-salir" label="Cerrar sesión" onClick={p.cerrarSesion} />
        : <Btn d={ICO.entrar} label="Iniciar sesión" onClick={p.entrar} />}
    </>
  );
}

/** Menú de iconos fuera de la portada: logo para volver al inicio y los accesos fijos. */
export function RailIconos(p: MenuAppProps & { tab: TabLauncher }) {
  return (
    <nav className="vp-nav ri" aria-label="Menú de VANTS">
      <button type="button" className="vp-logo ri-logo" onClick={() => p.ir("inicio")} aria-label="Volver al inicio" title="Volver al inicio">
        <svg viewBox="0 0 24 24"><path d="M2 4l9 12h5L4 4zM22 4l-8 10h5l3-4z" /></svg>
      </button>
      <div className="vp-nav-iconos">
        <Btn d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" label="Inicio" onClick={() => p.ir("inicio")} />
      </div>
      <div className="vp-nav-pie"><AccesosPie p={p} tab={p.tab} /></div>
    </nav>
  );
}
