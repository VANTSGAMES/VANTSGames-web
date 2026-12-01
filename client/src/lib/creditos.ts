import { PLANES } from "./planes";

/** Respuesta de GET /int/creditos (Worker vants-integraciones · creditos.js). */
export type PlanCreditos = {
  id: string; nombre: string; activo: boolean; owner: boolean; periodo: "mo" | "yr" | "one_time" | null;
  origen: string | null; caduca: string | null; recurrente: boolean; dias_restantes: number | null;
};
export type ResumenCreditos = {
  saldo: number; tope: number; porcentaje: number; racha: number; bono_hoy: boolean; bono_base: number;
  proximo_bono: { en: string; creditos: number }; descuento_creditos: number; ilimitado: boolean;
  costes: Record<string, { base: number; final: number }>; plan: PlanCreditos;
  movimientos: { delta: number; motivo: string; ref: string | null; creado: string }[];
};

export const NOMBRE_ACCION: Record<string, string> = {
  transcribir: "Transcripción automática del clip",
  optimizar_vidiq: "Optimización SEO con vidIQ",
  subir_youtube: "Publicar en YouTube",
};

export function textoMotivo(m: string): string {
  if (m.startsWith("bono_diario")) return m.includes("racha") ? "Bono diario · " + m.slice(m.indexOf("(") + 1, -1) : "Bono diario";
  if (m.startsWith("reembolso_")) return "Reembolso · " + (NOMBRE_ACCION[m.slice(10)] || m.slice(10));
  return NOMBRE_ACCION[m] || m;
}

/** Fecha de la base de datos (UTC "YYYY-MM-DD HH:MM:SS" o ISO) → Date. */
export function fechaDb(s: string | null | undefined): Date | null {
  if (!s) return null;
  const d = new Date(s.includes("T") ? s : s.replace(" ", "T") + "Z");
  return isNaN(d.getTime()) ? null : d;
}

/** Descripción de la renovación o caducidad del plan. */
export function textoRenovacion(p: PlanCreditos, locale = "es"): string {
  if (p.owner) return "Acceso total de la organización, sin caducidad.";
  if (!p.activo) return "Sin plan activo: tienes el nivel gratuito.";
  const f = fechaDb(p.caduca);
  const fecha = f ? f.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }) : null;
  const dias = p.dias_restantes != null ? ` (${p.dias_restantes === 0 ? "hoy" : p.dias_restantes === 1 ? "mañana" : "en " + p.dias_restantes + " días"})` : "";
  if (!fecha) return p.recurrente ? "Renovación automática activa." : "Sin fecha de caducidad.";
  return (p.recurrente ? "Se renueva el " : "Caduca el ") + fecha + dias + ".";
}

export type Descuento = { titulo: string; detalle: string };

/** Descuentos aplicables: los del plan en créditos y el ahorro real del pago anual del catálogo. */
export function descuentosPlan(r: Pick<ResumenCreditos, "plan" | "descuento_creditos">): Descuento[] {
  const out: Descuento[] = [];
  if (r.plan.owner) return [{ titulo: "Créditos ilimitados", detalle: "La cuenta de la organización no gasta créditos." }];
  if (r.descuento_creditos > 0) out.push({ titulo: `-${r.descuento_creditos}% en créditos`, detalle: `Tu plan ${r.plan.nombre} rebaja el coste de transcribir, optimizar y publicar.` });
  const def = PLANES.find((p) => p.id === r.plan.id);
  if (def?.monthlyPrice && def.annualPrice) {
    const ahorro = Math.round((1 - def.annualPrice / (def.monthlyPrice * 12)) * 100);
    if (r.plan.periodo === "yr") out.push({ titulo: `Pago anual · ahorras ${ahorro}%`, detalle: `Pagas ${def.annualPrice.toFixed(2).replace(".", ",")} € al año en lugar de ${(def.monthlyPrice * 12).toFixed(2).replace(".", ",")} €.` });
    else out.push({ titulo: `Pásate a anual: -${ahorro}%`, detalle: `${def.annualPrice.toFixed(2).replace(".", ",")} € al año frente a ${def.monthlyPrice.toFixed(2).replace(".", ",")} € al mes.` });
  }
  if (!r.plan.activo) out.push({ titulo: "Mejora tu plan", detalle: "PRO -15%, CREATOR -30% y SOCIO -50% en créditos, con más bono diario y mayor tope." });
  return out;
}

/** Clave local para no repetir la petición del bono en el mismo día (el servidor ya es idempotente). */
export const claveBonoLocal = (uid: string | null | undefined, hoy = new Date().toISOString().slice(0, 10)) => `vants:bono:${uid || "anon"}:${hoy}`;
