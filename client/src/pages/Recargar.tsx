import { useState } from "react";
import { Ico } from "@/components/Ico";
import { Link } from "wouter";
import { useApi } from "@/lib/useApi";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  PLANES,
  formatPlanPrice,
  getCheckoutCurrency,
  setCheckoutCurrency,
  type CheckoutCurrency,
  type PlanId,
} from "@/lib/planes";
import { type ResumenCreditos } from "@/lib/creditos";
import { useFeedback } from "@/components/FeedbackProvider";
import { SeccionesCompras, useArteAgente, num } from "./comprasNav";
import "./inventario.css";
import "./compras.css";

/**
 * /recargar · «Recarga y tienda» (diseño «Top-up & Store»): los planes
 * oficiales del catálogo de Stripe como paquetes, el pase canjeable con
 * créditos (POST /int/recompensas/pase) y el canje de códigos
 * (POST /int/codigos/canjear). Los precios salen de lib/planes.ts.
 */

type Paquete = { id: string; plan: PlanId; period?: "mo" | "yr"; nombre: string; sub: string; precio: number; extra: string | null; tag: string | null; desc: string };
type Recompensas = { pase?: { coste: number; dias: number } };

const ARTE_PAQ = ["sobre", "monedas-2", "monedas-3", "monedas-4", "monedas-5"];
const PAQUETES: Paquete[] = PLANES.flatMap((p): Paquete[] => {
  if (!p.checkout) return [];
  if (p.oneTimePrice) return [{ id: p.id, plan: p.id, nombre: p.nombre, sub: "Pago único", precio: p.oneTimePrice, extra: "180 días de temporada", tag: null, desc: p.beneficios.slice(0, 2).join(" · ") }];
  const out: Paquete[] = [];
  if (p.monthlyPrice) out.push({ id: p.id + "-mo", plan: p.id, period: "mo", nombre: p.nombre, sub: "Mensual", precio: p.monthlyPrice, extra: null, tag: null, desc: p.beneficios.slice(0, 2).join(" · ") });
  if (p.annualPrice) {
    const ahorro = p.monthlyPrice ? Math.round((1 - p.annualPrice / (p.monthlyPrice * 12)) * 100) : 0;
    out.push({ id: p.id + "-yr", plan: p.id, period: "yr", nombre: p.nombre, sub: "Anual", precio: p.annualPrice, extra: ahorro > 0 ? `Ahorras un ${ahorro}% frente al mensual` : null, tag: ahorro > 0 ? "Mejor precio" : null, desc: p.beneficios.slice(0, 2).join(" · ") });
  }
  return out;
});

const ERR_CODIGO: Record<string, string> = {
  codigo_invalido: "Escribe un código válido.",
  codigo_no_existe: "Ese código no existe. Revisa que esté bien escrito.",
  codigo_caducado: "Ese código ya caducó.",
  codigo_agotado: "Ese código ya no tiene usos disponibles.",
  ya_canjeado: "Ya canjeaste este código con tu cuenta.",
  demasiados_intentos: "Demasiados intentos en la última hora. Prueba más tarde.",
  sin_perfil: "Completa tu perfil de VANTS antes de canjear este código.",
};
const ERR_PASE: Record<string, string> = {
  creditos_insuficientes: "No tienes créditos suficientes para el pase.",
  owner_sin_coste: "Tu cuenta de la organización ya tiene acceso total.",
  plan_superior: "Ya tienes un plan superior activo.",
  pase_comprado: "Ya tienes el PASE S4 comprado y vigente.",
};

export default function Recargar() {
  const { status, login } = useAuth();
  const dentro = status === "autenticado";
  const { toast } = useFeedback();
  const arte = useArteAgente("Sage");
  const cred = useApi<ResumenCreditos>(dentro ? "/int/creditos" : null, { auth: true });
  const rec = useApi<Recompensas>(dentro ? "/int/recompensas" : null, { auth: true });
  const [sel, setSel] = useState<string>(PAQUETES.find((p) => p.tag)?.id || PAQUETES[0]?.id || "");
  const [currency, setCurrencyState] = useState<CheckoutCurrency>(getCheckoutCurrency);
  const [pagando, setPagando] = useState(false);

  const cambiarMoneda = (next: CheckoutCurrency) => {
    setCurrencyState(setCheckoutCurrency(next));
  };
  const [errPago, setErrPago] = useState<string | null>(null);
  const [codigo, setCodigo] = useState("");
  const [canje, setCanje] = useState<{ k: "idle" | "enviando" | "ok" | "mal"; m?: string }>({ k: "idle" });
  const [paseBusy, setPaseBusy] = useState(false);

  const c = cred.data;
  const paq = PAQUETES.find((p) => p.id === sel) || null;
  const pase = rec.data?.pase || null;
  // El servidor rechaza el canje si ya tienes un plan superior o acceso de la organización.
  const paseBloqueo = !c ? null : c.plan.owner ? "Acceso total" : c.plan.activo && c.plan.id !== "pase" ? "Tu plan ya lo incluye" : null;
  const puedePase = !!(c && pase && !paseBloqueo && (c.ilimitado || c.saldo >= pase.coste));

  async function pagar() {
    if (!paq) return;
    if (!dentro) { login({ returnTo: "/recargar" }); return; }
    setPagando(true); setErrPago(null);
    try {
      const r = await api<{ url: string }>("/fn/stripe-checkout/api/checkout/start", {
        method: "POST", auth: true,
        body: { plan: paq.plan, period: paq.period, currency, return_to: window.location.origin + "/transacciones" },
      });
      if (r && r.url && /^https:\/\/checkout\.stripe\.com\//.test(r.url)) window.location.href = r.url;
      else setErrPago("Stripe no devolvió una sesión de pago válida.");
    } catch (e: any) {
      setErrPago("No se pudo abrir el pago (" + (e?.code || "error") + ").");
    } finally { setPagando(false); }
  }

  async function canjear(e: React.FormEvent) {
    e.preventDefault();
    const v = codigo.trim();
    if (!v) return;
    if (!dentro) { login({ returnTo: "/recargar" }); return; }
    setCanje({ k: "enviando" });
    try {
      const r = await api<{ recompensa?: string }>("/int/codigos/canjear", { method: "POST", auth: true, body: { codigo: v } });
      setCodigo("");
      setCanje({ k: "ok", m: `Código canjeado: ${r.recompensa || "recompensa aplicada"}.` });
      void cred.refetch();
    } catch (err: any) {
      setCanje({ k: "mal", m: ERR_CODIGO[err?.code] || "No se pudo canjear (" + (err?.code || "error") + ")." });
    }
  }

  async function canjearPase() {
    if (!pase || paseBusy) return;
    setPaseBusy(true);
    try {
      await api("/int/recompensas/pase", { method: "POST", auth: true, body: {} });
      toast({ kind: "ok", title: `PASE S4 activado · ${pase.dias} días`, description: `Se descontaron ${num(pase.coste)} créditos.` });
      void cred.refetch();
    } catch (err: any) {
      toast({ kind: "error", title: "No se pudo canjear el pase", description: ERR_PASE[err?.code] || "Inténtalo de nuevo en unos minutos." });
    } finally { setPaseBusy(false); }
  }

  return (
    <section className="iv wrap" data-testid="recargar">
      <SeccionesCompras actual="/recargar" />
      <div className="iv-cab">
        <h1 className="iv-h1"><Ico n="t-tienda" className="vi-titulo" />Recarga y tienda</h1>
        <span className="iv-chip">Planes oficiales · USD y EUR</span>
        <div
          className="inline-flex border p-0.5 gap-1 rounded-lg"
          style={{ borderColor: "rgba(255,255,255,0.14)", background: "rgba(17,17,22,0.85)" }}
          role="group"
          aria-label="Moneda de pago"
          data-testid="recargar-currency-toggle"
        >
          {(["usd", "eur"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => cambiarMoneda(m)}
              aria-pressed={currency === m}
              className="px-3 h-7 text-xs font-extrabold uppercase tracking-wider rounded-md cursor-pointer transition-colors"
              style={{
                background: currency === m ? "#ff0d2e" : "transparent",
                color: currency === m ? "#fff" : "#9ba3b4",
              }}
              data-testid={"recargar-currency-" + m}
            >
              {m === "usd" ? "USD $" : "EUR €"}
            </button>
          ))}
        </div>
        {c && (
          <span className="cp-saldo" data-testid="recargar-saldo">
            <span><Ico n="credito" className="cp-saldo-ico" /><em>{c.ilimitado ? "∞" : num(c.saldo)}</em> créditos</span>
            <span>Plan <em>{c.plan.nombre}</em></span>
          </span>
        )}
      </div>

      <div className="iv-grid">
        <div className="iv-izq">
          <div className="iv-caja iv-resumen">
            {arte && <img className="iv-arte" src={arte} alt="" />}
            <div className="iv-res-in">
              <div className="cp-cab"><h2 className="iv-h2">Paquetes</h2><span className="iv-chip">Elige uno</span></div>
              <div className="cp-paquetes" role="radiogroup" aria-label="Paquetes disponibles">
                {PAQUETES.map((p, i) => (
                  <button key={p.id} type="button" role="radio" aria-checked={sel === p.id} className={"cp-paq" + (sel === p.id ? " on" : "")} onClick={() => setSel(p.id)} data-testid={"paquete-" + p.id}>
                    {p.tag && <span className="cp-tag">{p.tag}</span>}
                    <small>{p.sub}</small>
                    <b>{p.nombre}</b>
                    <span className="cp-precio">{formatPlanPrice(p.precio, currency)}</span>
                    {p.extra && <span className="cp-extra">{p.extra}</span>}
                    <Ico n={ARTE_PAQ[i % ARTE_PAQ.length]} className="cp-paq-arte" />
                    <span className="cp-desc">{p.desc}</span>
                    <span className="cp-sel">{sel === p.id ? "Elegido" : "Elegir"}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="iv-caja">
            <div className="cp-cab"><h2 className="iv-h2">Pase con créditos</h2><span className="iv-chip">Sin pagar dinero</span></div>
            {!dentro ? (
              <p className="iv-vacio">Inicia sesión para canjear tus créditos por días de PASE S4.</p>
            ) : pase ? (
              <div className="cp-form-pie">
                <p className="iv-vacio" style={{ margin: 0 }}>Cambia <b style={{ color: "#fff" }}>{num(pase.coste)} créditos</b> por <b style={{ color: "#fff" }}>{pase.dias} días de PASE S4</b>. {c && !c.ilimitado && `Tienes ${num(c.saldo)}.`}</p>
                <button type="button" className="cp-btn" disabled={!puedePase || paseBusy} onClick={canjearPase} data-testid="button-pase-creditos">
                  {paseBusy ? "Canjeando…" : paseBloqueo || (puedePase ? "Canjear créditos" : "Créditos insuficientes")}
                </button>
              </div>
            ) : <p className="iv-vacio">{rec.isLoading ? "Cargando…" : "El canje de pase no está disponible ahora mismo."}</p>}
          </div>
        </div>

        <aside className="iv-caja" data-testid="resumen-pago">
          <h2 className="iv-h2">Pago</h2>
          <div className="cp-resumen-pago">
            <div className="cp-linea"><span>Paquete</span><b>{paq ? `${paq.nombre} · ${paq.sub}` : "—"}</b></div>
            {paq?.extra && <div className="cp-linea"><span>Ventaja</span><b>{paq.extra}</b></div>}
            <div className="cp-linea total"><span>Total</span><b>{paq ? formatPlanPrice(paq.precio, currency) : "—"}</b></div>
            <small className="iv-vacio" style={{ margin: 0 }}>Impuestos incluidos. {paq?.period ? "Se renueva automáticamente; puedes cancelarlo cuando quieras desde Stripe." : "Pago único, sin renovación."}</small>
            <div>
              <small style={{ color: "#93a0ab", fontWeight: 800, textTransform: "uppercase", fontSize: "0.72rem" }}>Método de pago</small>
              <div className="cp-tarjetas" style={{ marginTop: 8 }}><span><Ico n="visa" alt="Visa" /></span><span><Ico n="mastercard" alt="Mastercard" /></span></div>
              <div className="cp-metodos" style={{ marginTop: 8 }}><span>Pago seguro con Stripe</span><span>Tarjeta de débito o crédito</span></div>
            </div>
            <button type="button" className="cp-cta" disabled={!paq || pagando} onClick={pagar} data-testid="button-ir-al-pago">
              <span className="cp-cta-txt"><Ico n="rayo" className="cp-cta-ico" />{pagando ? "Abriendo Stripe…" : dentro ? "Ir al pago" : "Inicia sesión para pagar"}</span>
              <small>Pago cifrado · VANTS no guarda los datos de tu tarjeta</small>
            </button>
            {errPago && <p className="cp-msg mal" role="alert">{errPago}</p>}
          </div>

          <form onSubmit={canjear} style={{ marginTop: 22 }}>
            <h2 className="iv-h2" style={{ marginBottom: 10 }}>Canjear código</h2>
            <div className="cp-fila">
              <input className="cp-input" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} placeholder="Escribe el código" maxLength={40} aria-label="Código promocional" data-testid="input-codigo" />
              <button className="cp-btn" disabled={!codigo.trim() || canje.k === "enviando"} data-testid="button-canjear-codigo">{canje.k === "enviando" ? "…" : "Canjear"}</button>
            </div>
            {canje.m && <p className={"cp-msg " + (canje.k === "ok" ? "ok" : "mal")} role={canje.k === "ok" ? "status" : "alert"}>{canje.m}</p>}
          </form>
          <p className="iv-vacio" style={{ marginTop: 16 }}>¿Dudas con un pago? <Link href="/soporte" style={{ color: "#2ee6d6" }}>Abre un ticket</Link> o revisa tu <Link href="/transacciones" style={{ color: "#2ee6d6" }}>historial de compras</Link>.</p>
        </aside>
      </div>
    </section>
  );
}
