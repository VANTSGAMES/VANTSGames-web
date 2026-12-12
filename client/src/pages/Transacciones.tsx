import { useState } from "react";
import { Ico } from "@/components/Ico";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { useAuth } from "@/lib/auth";
import { fechaDb, textoMotivo, type ResumenCreditos } from "@/lib/creditos";
import { SeccionesCompras, useArteAgente, num, dinero } from "./comprasNav";
import "./inventario.css";
import "./compras.css";

/**
 * /transacciones · «Historial de compras» (diseño «Transaction History»):
 * tus pagos reales (GET /int/pagos/mios) y los movimientos de créditos
 * (GET /int/creditos) en una sola tabla.
 */

type Pago = { referencia: string; concepto: string; plan: string | null; periodo: string | null; importe_cents: number; moneda: string; metodo: string | null; estado: string | null; fecha: string };
type Fila = { k: string; tipo: "pago" | "credito"; fecha: Date | null; ref: string; concepto: string; metodo: string; importe: string; signo: "mas" | "menos" | ""; estado: { t: string; c: "ok" | "mal" | "esp" } };

const PERIODO: Record<string, string> = { mo: "mensual", yr: "anual", one_time: "pago único" };
const METODO: Record<string, string> = { stripe: "Stripe", paypal: "PayPal", creditos: "Créditos VANTS", manual: "Manual" };
const MOTIVO: Record<string, string> = { pase_creditos: "Pase S4 canjeado con créditos", inscripcion: "Inscripción en torneo", clip: "Clip publicado" };

function estadoPago(s: string | null): Fila["estado"] {
  const v = String(s || "").toLowerCase();
  if (["paid", "succeeded", "complete", "completed", "active", "recibido"].includes(v)) return { t: "Completado", c: "ok" };
  if (v.includes("refund")) return { t: "Reembolsado", c: "mal" };
  if (["failed", "canceled", "cancelled", "expired"].includes(v)) return { t: "Fallido", c: "mal" };
  return { t: v ? "Pendiente" : "Sin estado", c: "esp" };
}
function textoMov(m: string) {
  if (MOTIVO[m]) return MOTIVO[m];
  if (m.startsWith("codigo")) return "Código canjeado";
  const t = textoMotivo(m);
  return t === m ? m.replace(/_/g, " ").replace(/^./, (x) => x.toUpperCase()) : t;
}
const fechaTxt = (d: Date | null) => (d ? d.toLocaleString("es-ES", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");

export default function Transacciones() {
  const { status, login } = useAuth();
  const dentro = status === "autenticado";
  const arte = useArteAgente("Cypher");
  const pagos = useApi<{ pagos: Pago[] }>(dentro ? "/int/pagos/mios" : null, { auth: true });
  const cred = useApi<ResumenCreditos>(dentro ? "/int/creditos" : null, { auth: true });
  const [filtro, setFiltro] = useState<"todo" | "pago" | "credito">("todo");

  const ps = pagos.data?.pagos || [];
  const c = cred.data;
  const completados = ps.filter((p) => estadoPago(p.estado).c === "ok");
  // Total gastado por moneda (normalmente una sola: EUR).
  const porMoneda = new Map<string, number>();
  for (const p of completados) porMoneda.set(p.moneda, (porMoneda.get(p.moneda) || 0) + p.importe_cents);
  const monedas = Array.from(porMoneda.entries()).sort((a, b) => b[1] - a[1]);
  const ultimo = ps[0] ? fechaDb(ps[0].fecha) : null;

  const filas: Fila[] = [
    ...ps.map((p, i) => ({
      k: "p" + i, tipo: "pago" as const, fecha: fechaDb(p.fecha), ref: p.referencia,
      concepto: (p.concepto || "Compra") + (p.periodo && PERIODO[p.periodo] ? ` · ${PERIODO[p.periodo]}` : ""),
      metodo: METODO[String(p.metodo || "").toLowerCase()] || p.metodo || "—",
      importe: dinero(p.importe_cents, p.moneda), signo: "" as const, estado: estadoPago(p.estado),
    })),
    ...(c?.movimientos || []).map((m, i) => ({
      k: "c" + i, tipo: "credito" as const, fecha: fechaDb(m.creado), ref: m.ref ? String(m.ref).slice(0, 18) : "—",
      concepto: textoMov(m.motivo), metodo: "Créditos VANTS",
      importe: (m.delta > 0 ? "+" : "") + num(m.delta) + " cr", signo: (m.delta >= 0 ? "mas" : "menos") as Fila["signo"], estado: { t: "Completado", c: "ok" as const },
    })),
  ].sort((a, b) => (b.fecha?.getTime() || 0) - (a.fecha?.getTime() || 0));
  const vista = filas.filter((f) => filtro === "todo" || f.tipo === filtro);
  // Mini gráfico: importe de los últimos pagos completados (más antiguo a la izquierda).
  const mini = completados.slice(0, 12).reverse().map((p) => p.importe_cents);
  const maxMini = Math.max(1, ...mini);
  const cargando = dentro && (pagos.isLoading || cred.isLoading);

  return (
    <section className="iv wrap" data-testid="transacciones">
      <SeccionesCompras actual="/transacciones" />
      <div className="iv-cab">
        <h1 className="iv-h1"><Ico n="t-transacciones" className="vi-titulo" />Historial de compras</h1>
        <span className="iv-chip">Compras y saldos{dentro && pagos.data ? ` · ${ps.length} ${ps.length === 1 ? "compra" : "compras"}` : ""}</span>
      </div>

      {!dentro ? (
        <div className="iv-caja iv-anon">
          <p className="iv-titulo">Inicia sesión para ver tus compras</p>
          <p className="iv-vacio">Aquí aparecen tus pagos de planes, el pase de temporada y todos los movimientos de créditos de tu cuenta.</p>
          <button type="button" className="iv-cta iv-cta-sm" onClick={() => login({ returnTo: "/transacciones" })}>Iniciar sesión</button>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 22 }}>
          <div className="cp-top">
            <div className="iv-caja">
              <div className="cp-cab">
                <h2 className="iv-h2">Resumen de compras</h2>
                <Ico n="tendencia" className="cp-tend" />
                {mini.length > 1 && <span className="cp-mini" aria-hidden="true">{mini.map((v, i) => <span key={i} style={{ height: `${Math.max(12, (v / maxMini) * 100)}%` }} />)}</span>}
              </div>
              <div className="cp-kpis">
                <div className="iv-stat" data-testid="kpi-gastado">
                  <small>Total gastado</small>
                  <b>{pagos.data ? (monedas.length ? dinero(monedas[0][1], monedas[0][0]) : dinero(0, "EUR")) : "—"}</b>
                  <em>{monedas.length > 1 ? `+ ${monedas.length - 1} moneda${monedas.length > 2 ? "s" : ""} más` : `${completados.length} ${completados.length === 1 ? "pago completado" : "pagos completados"}`}</em>
                </div>
                <div className="iv-stat">
                  <small>Saldo de créditos</small>
                  <b>{c ? (c.ilimitado ? "∞" : num(c.saldo)) : "—"}</b>
                  <em>{c ? (c.ilimitado ? "Créditos ilimitados" : `de ${num(c.tope)} de tope`) : ""}</em>
                </div>
                <div className="iv-stat">
                  <small>Plan actual</small>
                  <b style={{ fontSize: "1.35rem" }}>{c ? c.plan.nombre : "—"}</b>
                  <em>{c ? (c.plan.owner ? "Organización" : c.plan.activo ? (c.plan.dias_restantes != null ? `Quedan ${c.plan.dias_restantes} días` : "Activo") : "Nivel gratuito") : ""}</em>
                </div>
                <div className="iv-stat">
                  <small>Última compra</small>
                  <b style={{ fontSize: "1.35rem" }}>{ultimo ? ultimo.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : pagos.data ? "Ninguna" : "—"}</b>
                  <em>{ps[0] ? ps[0].concepto : ""}</em>
                </div>
              </div>
            </div>
            <div className="iv-caja cp-arte-caja">
              {arte && <img src={arte} alt="" />}
              <Ico n="monedas-5" className="cp-cofre" />
              <div className="cp-arte-txt">
                <b>Tu historial, sin sorpresas</b>
                <small>Pagos con Stripe y créditos ganados o gastados en VANTS. Nunca guardamos datos de tu tarjeta.</small>
                <Link href="/recargar" className="iv-cta iv-cta-sm" style={{ display: "inline-block", marginTop: 12 }}>Recargar</Link>
              </div>
            </div>
          </div>

          <div className="iv-caja">
            <div className="cp-cab">
              <h2 className="iv-h2">Movimientos</h2>
              <div className="cp-filtros" role="group" aria-label="Filtrar movimientos">
                {([["todo", "Todo"], ["pago", "Pagos"], ["credito", "Créditos"]] as const).map(([v, t]) => (
                  <button key={v} type="button" className={"cp-filtro" + (filtro === v ? " on" : "")} aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{t}</button>
                ))}
              </div>
            </div>
            {cargando ? <p className="cp-vacio">Cargando tus movimientos…</p> : vista.length ? (
              <div className="cp-tabla-w">
                <table className="cp-tabla" data-testid="tabla-transacciones">
                  <thead><tr><th>Fecha</th><th>Referencia</th><th>Concepto</th><th>Método</th><th>Importe</th><th>Estado</th></tr></thead>
                  <tbody>
                    {vista.map((f) => (
                      <tr key={f.k}>
                        <td>{fechaTxt(f.fecha)}</td>
                        <td className="ref">{f.ref}</td>
                        <td><span className="cp-concepto"><Ico n={f.tipo === "credito" ? "credito" : "vp"} className="cp-concepto-ico" />{f.concepto}</span></td>
                        <td><span className="cp-metodo"><Ico n={f.tipo === "credito" ? "radianita" : f.metodo === "PayPal" ? "paypal" : "tarjeta"} className="cp-metodo-ico" />{f.metodo}</span></td>
                        <td className={"imp " + f.signo}>{f.importe}</td>
                        <td><span className={"cp-estado " + f.estado.c}>{f.estado.t}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="cp-vacio">
                <b>{filtro === "pago" ? "Todavía no tienes pagos" : filtro === "credito" ? "Sin movimientos de créditos" : "Todavía no hay movimientos"}</b>
                {filtro === "credito" ? "Cobra el bono diario o publica clips para ganar créditos." : "Cuando compres un plan o el pase de temporada aparecerá aquí con su referencia."}
              </div>
            )}
            {(pagos.isError || cred.isError) && <p className="cp-msg mal">No se pudo cargar parte del historial. Recarga la página en unos minutos.</p>}
          </div>
        </div>
      )}
    </section>
  );
}
