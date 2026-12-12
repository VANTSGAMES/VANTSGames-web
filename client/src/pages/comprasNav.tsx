import { useEffect, useState } from "react";
import { Ico } from "@/components/Ico";
import { Link } from "wouter";
import { cargarCatalogo } from "@/launcher/valorantCatalogo";

/** Pestañas comunes de Tienda › Recarga › Historial de compras › Soporte. */
const SECCIONES = [
  { to: "/tienda", t: "Tienda", i: "t-tienda" },
  { to: "/inventario", t: "Inventario", i: "t-inventario" },
  { to: "/recargar", t: "Recargar", i: "t-tienda" },
  { to: "/transacciones", t: "Historial de compras", i: "t-transacciones" },
  { to: "/soporte", t: "Soporte", i: "t-soporte" },
];

export function SeccionesCompras({ actual }: { actual: string }) {
  return (
    <nav className="iv-secciones" aria-label="Secciones de la tienda">
      {SECCIONES.map((s) => (
        <Link key={s.to} href={s.to} className={"iv-sec" + (s.to === actual ? " on" : "")} aria-current={s.to === actual ? "page" : undefined}>{s.to === actual && <Ico n={s.i} className="iv-sec-ico" />}{s.t}</Link>
      ))}
    </nav>
  );
}

/** Retrato oficial de un agente (catálogo de valorant-api, con caché local). */
export function useArteAgente(nombre: string) {
  const [arte, setArte] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    void cargarCatalogo().then((c) => { if (vivo) setArte(c.agentes.find((a) => a.nombre === nombre)?.retrato || null); }).catch(() => {});
    return () => { vivo = false; };
  }, [nombre]);
  return arte;
}

export const num = (n: number) => n.toLocaleString("es-VE");
export function dinero(cents: number, moneda: string) {
  try {
    return (cents / 100).toLocaleString("es-ES", { style: "currency", currency: (moneda || "EUR").toUpperCase() });
  } catch {
    return (cents / 100).toFixed(2) + " " + moneda;
  }
}
