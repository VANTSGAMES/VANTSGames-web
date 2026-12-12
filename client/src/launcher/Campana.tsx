import { useEffect, useRef, useState } from "react";
import { leerNotificaciones, marcarNotificacionesLeidas, openInApp, type NotificacionVants } from "./vantsApi";

/**
 * Campana de la barra superior: avisos de la cuenta (recompensas, códigos enviados, torneos…).
 * Se actualiza cada minuto; al abrirla se marcan como leídos.
 */
export function Campana({ token, irVista }: { token: string | null; irVista: (v: string) => void }) {
  const [items, setItems] = useState<NotificacionVants[]>([]);
  const [sinLeer, setSinLeer] = useState(0);
  const [abierta, setAbierta] = useState(false);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!token) { setItems([]); setSinLeer(0); return; }
    let vivo = true;
    const cargar = () => void leerNotificaciones(token).then((r) => { if (vivo && r) { setItems(r.notificaciones); setSinLeer(r.sin_leer); } });
    cargar();
    const t = window.setInterval(cargar, 60_000);
    return () => { vivo = false; window.clearInterval(t); };
  }, [token]);

  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: MouseEvent) => { if (caja.current && !caja.current.contains(e.target as Node)) setAbierta(false); };
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, [abierta]);

  const abrir = () => {
    const ahora = !abierta;
    setAbierta(ahora);
    if (ahora && token && sinLeer) {
      setSinLeer(0);
      void marcarNotificacionesLeidas(token);
    }
  };

  const ir = (n: NotificacionVants) => {
    setAbierta(false);
    const u = n.url || "";
    if (u === "/canjear") irVista("canjear");
    else if (u.startsWith("/perfil/creditos")) irVista("transacciones");
    else if (u.startsWith("/")) openInApp("https://vants.cc" + u);
  };

  return (
    <div className="vp-campana-caja" ref={caja}>
      <button type="button" className="vp-campana" onClick={abrir} aria-label={sinLeer ? `Avisos (${sinLeer} sin leer)` : "Avisos"} aria-expanded={abierta} data-testid="campana">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" /></svg>
        {sinLeer > 0 && <b className="vp-campana-n">{sinLeer > 9 ? "9+" : sinLeer}</b>}
      </button>
      {abierta && (
        <div className="vp-campana-panel" role="dialog" aria-label="Avisos">
          <div className="vp-campana-cab">AVISOS</div>
          {!token ? (
            <p className="vp-campana-vacio">Inicia sesión para ver tus avisos.</p>
          ) : items.length ? (
            <ul>
              {items.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => ir(n)} className={n.leida ? "" : "nueva"}>
                    <strong>{n.titulo}</strong>
                    {n.cuerpo && <span>{n.cuerpo}</span>}
                    <small>{new Date(n.creada.replace(" ", "T") + "Z").toLocaleString("es", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</small>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="vp-campana-vacio">No tienes avisos todavía.</p>
          )}
        </div>
      )}
    </div>
  );
}
