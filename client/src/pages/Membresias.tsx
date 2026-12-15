import { useState } from "react";
import { Link } from "wouter";
import { api, assetUrl, type Badge } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { LogrosJuegos, InsigniasVants1000, ProgresoJuegos, ResumenLogros } from "./Juegos";
import { Insignia3D, DetalleInsignia, FilaInsignias, pngInsignia, useCatalogoInsignias, rareza, type Insignia, type EstadoInsignia } from "@/components/Insignia3D";
import { VitrinaInsignias } from "@/components/VitrinaInsignias";
import { useRol } from "./Vants";
import { getGrantedBadges } from "@/lib/playerProfileMeta";

import { useAuth, AUTH_ENABLED } from "@/lib/auth";
import { useMembresia } from "@/lib/useMembresia";
import { PageHead, Section, Empty, Skel, ErrorBox, AuthGate } from "@/components/ui-vants";
import {
  OWNER_PLAN_MODES,
  PLANES,
  PLAN_COMPARISON,
  formatCheckoutButtonLabel,
  formatPlanPrice,
  getCheckoutCurrency,
  setCheckoutCurrency,
  type CheckoutCurrency,
  type PlanDef,
} from "@/lib/planes";
import { computeAnnualSavingsPercent } from "@/lib/discovery";

export { PLANES };

type BillingCycle = "mo" | "yr";

function CheckoutButtons({
  plan,
  billing,
  currency,
}: {
  plan: PlanDef;
  billing: BillingCycle;
  currency: CheckoutCurrency;
}) {
  const { status, login } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (!plan.checkout) return <p className="small muted">La organización contacta directamente a los socios.</p>;
  if (status !== "autenticado") {
    return (
      <div className="grid gap-2">
        {AUTH_ENABLED && status === "anonimo" ? (
          <button className="btn btn-rojo w-full" onClick={() => login({ returnTo: "/membresias" })} data-testid={"button-plan-login-" + plan.id}>Inicia sesión para suscribirte</button>
        ) : (
          <p className="small muted">El pago requiere una cuenta con sesión iniciada en el dominio de VANTS.</p>
        )}
      </div>
    );
  }
  const go = async (period: string) => {
    setBusy(period); setErr(null);
    try {
      const r = await api<{ url: string }>("/fn/stripe-checkout/api/checkout/start", {
        method: "POST", auth: true,
        body: {
          plan: plan.id,
          period: period === "one_time" ? undefined : period,
          currency,
          return_to: window.location.origin + "/membresias",
        },
      });
      if (r && r.url && /^https:\/\/checkout\.stripe\.com\//.test(r.url)) window.location.href = r.url;
      else setErr("Stripe no devolvió una sesión de pago válida.");
    } catch (e: any) {
      setErr("No se pudo abrir el pago (" + (e.code || "error") + ").");
    } finally { setBusy(null); }
  };
  return (
    <div className="grid gap-2">
      {plan.checkout.map((c) => {
        const primary = c.period === "one_time" || c.period === billing;
        return (
          <button
            key={c.period}
            className={"btn w-full " + (primary ? "btn-rojo" : "")}
            disabled={!!busy}
            onClick={() => go(c.period)}
            data-testid={"button-checkout-" + plan.id + "-" + c.period}
          >
            {busy === c.period ? "Abriendo Stripe…" : formatCheckoutButtonLabel(c, plan, currency)}
          </button>
        );
      })}
      {err && <p className="small" style={{ color: "#ff5468" }} role="alert">{err}</p>}
    </div>
  );
}

function OwnerPlanSwitcher() {
  const mem = useMembresia();
  if (!mem.isOwner) return null;
  return (
    <div
      className="panel panel-pad grid gap-3"
      style={{ borderColor: "rgba(255,13,46,.35)", background: "var(--grafito-1)" }}
      data-testid="owner-plan-switcher"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="eyebrow">Control de Owner · Acceso total</div>
          <p className="small muted mt-1">
            Como Owner tienes acceso completo a toda la plataforma sin tener ninguno de estos planes. Cambia la vista para probar cómo se muestra un plan activo (por defecto probando <strong>SOCIO VANTS</strong> con insignia <strong>PARTNER</strong>).
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Vista de plan para Owner">
        {OWNER_PLAN_MODES.map((opt) => {
          const active = mem.ownerMode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => mem.setOwnerMode(opt.id)}
              aria-pressed={active}
              className={"px-3.5 h-9 text-xs font-bold uppercase tracking-wider border cursor-pointer transition-colors"}
              style={{
                fontFamily: "var(--f-display)",
                borderColor: active ? "var(--rojo)" : "var(--linea)",
                background: active ? "var(--rojo)" : "var(--negro)",
                color: active ? "#fff" : "var(--gris-1)",
              }}
              data-testid={"owner-mode-" + opt.id}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PlanesCatalogo({ embedded = false }: { embedded?: boolean }) {
  const mem = useMembresia();
  const [billing, setBilling] = useState<BillingCycle>("yr");
  const [currency, setCurrencyState] = useState<CheckoutCurrency>(getCheckoutCurrency);
  const ahorroPro = computeAnnualSavingsPercent(4.99, 39.99);

  const cambiarMoneda = (next: CheckoutCurrency) => {
    setCurrencyState(setCheckoutCurrency(next));
  };

  const precioVisible = (p: PlanDef) => {
    if (p.monthlyPrice && p.annualPrice) {
      if (billing === "yr") {
        const equivMes = p.annualPrice / 12;
        return (
          <div className="mt-2">
            <div className="d-2 num" style={{ color: "var(--blanco)" }}>
              {formatPlanPrice(p.annualPrice, currency)} <span className="small muted font-normal">/ año</span>
            </div>
            <div className="text-xs muted num mt-0.5">
              Equivale a {formatPlanPrice(equivMes, currency)} / mes · Ahorras {computeAnnualSavingsPercent(p.monthlyPrice, p.annualPrice)}%
            </div>
          </div>
        );
      }
      return (
        <div className="mt-2">
          <div className="d-2 num" style={{ color: "var(--blanco)" }}>
            {formatPlanPrice(p.monthlyPrice, currency)} <span className="small muted font-normal">/ mes</span>
          </div>
          <div className="text-xs muted num mt-0.5">Facturación mensual · Cancela cuando quieras</div>
        </div>
      );
    }
    if (p.oneTimePrice) {
      return (
        <div className="mt-2">
          <div className="d-2 num" style={{ color: "var(--blanco)" }}>
            {formatPlanPrice(p.oneTimePrice, currency)} <span className="small muted font-normal">· pago único</span>
          </div>
          <div className="text-xs muted num mt-0.5">Sin renovación automática · 180 días</div>
        </div>
      );
    }
    return <div className="d-3 num mt-2" style={{ color: "var(--gris-1)" }}>{p.precio}</div>;
  };

  if (mem.cargando) {
    return (
      <div className="wrap py-6">
        <div className="sk" style={{ height: 220 }} />
      </div>
    );
  }

  // Modo Owner sin planes comerciales: acceso total a toda la plataforma sin mostrar los 4 planes.
  if (mem.mode === "owner_full") {
    return (
      <div className="grid gap-6">
        {!embedded && (
          <PageHead
            eyebrow="Membresías"
            title={<>Acceso <span style={{ color: "var(--rojo)" }}>Owner</span></>}
            lead="Tu cuenta es Owner oficial de la organización VANTS y tiene acceso total a todas las funciones sin requerir ningún plan comercial."
          />
        )}
        <div className="wrap grid gap-6">
          <OwnerPlanSwitcher />
          <article
            className="panel panel-pad chamfer grid gap-6"
            style={{ boxShadow: "inset 0 2px 0 var(--rojo)" }}
            data-testid="membresia-owner-total"
          >
            <div className="flex flex-wrap items-center gap-5">
              <div
                className="w-20 h-20 grid place-items-center border shrink-0"
                style={{ borderColor: "rgba(255,13,46,.45)", background: "var(--negro)" }}
              >
                <img
                  src={pngInsignia("SOCIO", 96, true)}
                  alt="Insignia VANTS Owner"
                  width={60}
                  height={60}
                  style={{ width: 60, height: 60 }}
                  draggable={false}
                />
              </div>
              <div className="grid gap-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="eyebrow">Owner oficial de la organización</span>
                  <span className="tag tag-ok">Acceso total</span>
                  <span className="tag tag-rojo">Sin planes comerciales</span>
                </div>
                <h2 className="d-1">ACCESO TOTAL VANTS</h2>
                <p className="small muted max-w-2xl">
                  No tienes ninguno de los planes comerciales activos ni los necesitas: como Owner tienes desbloqueados todos los torneos, clips, herramientas de sala, ranked e insignia oficial <strong>VANTS</strong> sin caducidad.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/clasificacion" className="btn btn-rojo" data-testid="link-owner-insignias">
                Ver mis insignias y vitrina
              </Link>
            </div>
          </article>
        </div>
      </div>
    );
  }

  // Cuando el jugador ya tiene un plan activo: SOLO se muestra el plan que activó/compró y se ocultan todos los demás.
  if (mem.mode === "active_plan" && mem.activePlan) {
    const plan = mem.activePlan;
    const estadoNota = mem.isPreviewingAsOwner
      ? "Modo prueba activo para Owner (tu cuenta conserva acceso total a toda la plataforma)."
      : mem.data?.caduca
        ? "Se renueva o caduca el " + new Date(mem.data.caduca).toLocaleDateString("es", { day: "2-digit", month: "long", year: "numeric" }) + "."
        : "Plan activo sin fecha de caducidad.";

    return (
      <div className="grid gap-6">
        {!embedded && (
          <PageHead
            eyebrow="Tu plan activo"
            title={<>{plan.nombre}</>}
            lead="Tu suscripción está activa. Solo se muestra el plan contratado en tu cuenta."
          />
        )}
        <div className="wrap grid gap-6">
          <OwnerPlanSwitcher />
          <article
            className="panel panel-pad chamfer grid gap-6"
            style={{ boxShadow: "inset 0 2px 0 var(--rojo)" }}
            data-testid="plan-activo-unico"
            data-plan-id={plan.id}
          >
            <div className="flex flex-wrap items-start justify-between gap-6">
              <div className="flex flex-wrap items-center gap-5 min-w-0 flex-1">
                <div
                  className="w-24 h-24 grid place-items-center border shrink-0"
                  style={{ borderColor: "rgba(255,13,46,.45)", background: "var(--negro)" }}
                  data-testid={"plan-activo-badge-" + plan.badge}
                >
                  <img
                    src={pngInsignia(plan.badge, 96, true)}
                    alt={`Insignia ${plan.badge}`}
                    width={68}
                    height={68}
                    style={{ width: 68, height: 68 }}
                    draggable={false}
                  />
                </div>
                <div className="grid gap-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="eyebrow">{plan.kicker}</span>
                    <span className="tag tag-ok">Plan activo</span>
                    <span className="tag tag-rojo">Insignia {plan.badge}</span>
                  </div>
                  <h2 className="d-1" data-testid={"plan-" + plan.id}>{plan.nombre}</h2>
                  <p className="small muted">{plan.lema}</p>
                  <p className="text-xs muted">{estadoNota}</p>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <div className="eyebrow mb-1">Estado</div>
                <div className="d-3" style={{ color: "var(--blanco)" }}>{plan.precio}</div>
              </div>
            </div>

            <div className="border-t pt-5 grid gap-3" style={{ borderColor: "var(--linea-suave)" }}>
              <div className="eyebrow">Beneficios incluidos en tu plan</div>
              <ul className="grid sm:grid-cols-2 gap-2.5 small">
                {plan.beneficios.map((b) => (
                  <li key={b} className="flex gap-2 items-start">
                    <span style={{ color: "var(--rojo)" }} aria-hidden>▸</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1 border-t" style={{ borderColor: "var(--linea-suave)" }}>
              <p className="small muted">
                Tu insignia <strong>{plan.badge}</strong> ya está desbloqueada y puedes colocarla sobre tu avatar en tu vitrina.
              </p>
              <Link href="/clasificacion" className="btn btn-rojo" data-testid="link-equipar-insignia-plan">
                Equipar insignia {plan.badge} en Insignias y logros
              </Link>
            </div>
          </article>
        </div>
      </div>
    );
  }

  const billingToggle = (
    <div className="flex flex-wrap items-center gap-2">
      <div
        className="inline-flex border p-1 gap-1"
        style={{ borderColor: "var(--linea)", background: "var(--grafito-1)" }}
        role="group"
        aria-label="Moneda de pago"
        data-testid="currency-toggle"
      >
        {(["usd", "eur"] as const).map((m) => (
          <button
            key={m}
            type="button"
            className="px-3.5 h-9 text-sm font-bold uppercase tracking-wider cursor-pointer transition-colors"
            style={{
              fontFamily: "var(--f-display)",
              background: currency === m ? "var(--rojo)" : "transparent",
              color: currency === m ? "#fff" : "var(--gris-2)",
            }}
            aria-pressed={currency === m}
            onClick={() => cambiarMoneda(m)}
            data-testid={"currency-toggle-" + m}
          >
            {m === "usd" ? "USD $" : "EUR €"}
          </button>
        ))}
      </div>
      <div
        className="inline-flex border p-1 gap-1"
        style={{ borderColor: "var(--linea)", background: "var(--grafito-1)" }}
        role="group"
        aria-label="Ciclo de facturación"
        data-testid="billing-toggle"
      >
        <button
          type="button"
          className="px-4 h-9 text-sm font-bold uppercase tracking-wider cursor-pointer transition-colors"
          style={{
            fontFamily: "var(--f-display)",
            background: billing === "mo" ? "var(--rojo)" : "transparent",
            color: billing === "mo" ? "#fff" : "var(--gris-2)",
          }}
          aria-pressed={billing === "mo"}
          onClick={() => setBilling("mo")}
          data-testid="billing-toggle-mo"
        >
          Mensual
        </button>
        <button
          type="button"
          className="px-4 h-9 text-sm font-bold uppercase tracking-wider cursor-pointer transition-colors"
          style={{
            fontFamily: "var(--f-display)",
            background: billing === "yr" ? "var(--rojo)" : "transparent",
            color: billing === "yr" ? "#fff" : "var(--gris-2)",
          }}
          aria-pressed={billing === "yr"}
          onClick={() => setBilling("yr")}
          data-testid="billing-toggle-yr"
        >
          Anual · -{ahorroPro}%
        </button>
      </div>
    </div>
  );

  return (
    <>
      {embedded ? (
        <div className="wrap flex flex-wrap items-end justify-between gap-4 pt-6">
          <div>
            <div className="eyebrow mb-2">Planes disponibles</div>
            <h2 className="d-2">Elige cómo <span style={{ color: "var(--rojo)" }}>competir</span></h2>
            <p className="small muted mt-2 max-w-2xl">
              Pagos procesados por Stripe con impuestos incluidos. El plan se activa cuando Stripe confirma el pago al servidor.
            </p>
          </div>
          {billingToggle}
        </div>
      ) : (
        <PageHead
          eyebrow="Membresías"
          title={<>Elige cómo <span style={{ color: "var(--rojo)" }}>competir</span></>}
          lead="Pagos procesados por Stripe con impuestos incluidos. El plan se activa cuando Stripe confirma el pago al servidor; la web nunca da de alta un plan por su cuenta."
          actions={billingToggle}
        />
      )}
      <div className="wrap grid gap-10 mt-6">
        <div>
          <div className="grid-auto grid md:grid-cols-2 xl:grid-cols-4">
            {PLANES.map((p) => (
              <article key={p.id} className="p-6 flex flex-col gap-5" data-testid={"plan-" + p.id} style={p.id === "pro" ? { boxShadow: "inset 0 2px 0 var(--rojo)" } : undefined}>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="eyebrow">{p.kicker}</span>
                    {p.id === "pro" && <span className="tag tag-rojo">Más elegido</span>}
                  </div>
                  <h2 className="d-2">{p.nombre}</h2>
                  {precioVisible(p)}
                  <p className="muted small mt-3">{p.lema}</p>
                </div>
                <ul className="grid gap-2 small flex-1">
                  {p.beneficios.map((b) => <li key={b} className="flex gap-2"><span style={{ color: "var(--rojo)" }} aria-hidden>▸</span>{b}</li>)}
                </ul>
                <CheckoutButtons plan={p} billing={billing} currency={currency} />
              </article>
            ))}
          </div>
          {!embedded && <p className="small muted mt-4">¿Ya tienes un plan? Consulta su estado en <Link href="/inventario" className="underline">Mi inventario y plan</Link>.</p>}
        </div>

        <section aria-labelledby="comparativa-planes-t" data-testid="plan-comparison-table">
          <div className="eyebrow mb-2">Comparativa directa</div>
          <h2 id="comparativa-planes-t" className="d-2 mb-5">Qué desbloquea cada plan</h2>
          <div className="panel overflow-x-auto">
            <table className="w-full text-left border-collapse small">
              <thead>
                <tr className="border-b" style={{ borderColor: "var(--linea)", background: "var(--grafito-2)" }}>
                  <th className="p-4 font-semibold" style={{ minWidth: 220 }}>Ventaja competitiva</th>
                  <th className="p-4 font-semibold">Gratis</th>
                  <th className="p-4 font-semibold" style={{ color: "var(--rojo)" }}>VANTS PRO</th>
                  <th className="p-4 font-semibold">VANTS CREATOR</th>
                  <th className="p-4 font-semibold">PASE S4</th>
                </tr>
              </thead>
              <tbody>
                {PLAN_COMPARISON.map((row) => (
                  <tr key={row.feature} className="border-b last:border-b-0" style={{ borderColor: "var(--linea-suave)" }}>
                    <td className="p-4 font-medium">{row.feature}</td>
                    <td className="p-4 muted">{row.gratis}</td>
                    <td className="p-4 font-semibold" style={{ color: row.pro === "—" ? "var(--gris-3)" : "var(--blanco)" }}>{row.pro}</td>
                    <td className="p-4" style={{ color: row.creator === "—" ? "var(--gris-3)" : "var(--blanco)" }}>{row.creator}</td>
                    <td className="p-4" style={{ color: row.pase === "—" ? "var(--gris-3)" : "var(--gris-1)" }}>{row.pase}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <BadgeGrid />
    </>
  );
}

export default function Membresias() {
  return (
    <AuthGate what="los planes y membresías">
      <PlanesCatalogo />
    </AuthGate>
  );
}

const CATEGORIAS: [string, string][] = [["membresia", "Membresías"], ["identidad", "Identidad"], ["competitivo", "Competitivo"], ["comunidad", "Comunidad"]];

export function useMisInsignias() {
  const { status } = useAuth();
  return useApi<{ sello: string | null; insignias: EstadoInsignia[]; conseguidas: string[]; pid?: string }>("/int/insignias/mias", { auth: true, enabled: status === "autenticado" });
}

/** Catálogo de insignias VANTS en 3D. Se conceden solas al cumplir el requisito. */
export function BadgeGrid({ standalone = false }: { standalone?: boolean }) {
  const q = useCatalogoInsignias();
  const mias = useMisInsignias();
  const mem = useMembresia();
  const [abierta, setAbierta] = useState<Insignia | null>(null);
  const estado = new Map((mias.data?.insignias || []).map((e) => [e.code, e]));
  const logueado = !!mias.data;
  const todas = q.data?.catalogo || [];
  const lista = standalone ? todas : todas.filter((b) => b.categoria === "membresia");
  const isUnlocked = (code: string) => {
    const e = estado.get(code);
    return Boolean(e?.ok || (mem.unlockedPlanBadge && mem.unlockedPlanBadge === code.toUpperCase()));
  };
  return (
    <Section id="insignias" eyebrow="Insignias" title={standalone ? "Catálogo completo" : "Insignias de los planes"} more={standalone ? undefined : { to: "/insignias", label: "Ver las " + (todas.length || 18) }}>
      {standalone && <p className="small muted -mt-3 mb-6 max-w-3xl">Las insignias se colocan solas en tu perfil en cuanto cumples el requisito: al comprar un plan, vincular cuentas, conseguir logros, ganar torneos o subir al Top 10. Si una suscripción caduca, su insignia se retira. Pulsa una para verla en 3D.</p>}
      {logueado && standalone && <p className="small mb-6"><span style={{ color: "var(--ok)" }}>{mias.data!.conseguidas.length}</span> <span className="muted">de {todas.length} conseguidas</span></p>}
      {q.isLoading ? <Skel n={2} /> : q.error ? <ErrorBox error={q.error} what="las insignias" /> : lista.length === 0 ? (
        <Empty code="insignias · 0" title="Catálogo vacío" />
      ) : (
        <div className="grid gap-10">
          {CATEGORIAS.filter(([c]) => lista.some((b) => b.categoria === c)).map(([c, t]) => (
            <div key={c} className="grid gap-4">
              {standalone && <h3 className="eyebrow">{t}</h3>}
              <div className="grid-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {lista.filter((b) => b.categoria === c).map((b) => {
                  const e = estado.get(b.code);
                  const ok = logueado ? isUnlocked(b.code) : true;
                  return (
                    <button key={b.code} type="button" onClick={() => setAbierta(b)} className="p-5 grid gap-3 content-start text-left hover:bg-[var(--grafito-2)] transition-colors group" data-testid={"badge-" + b.code}>
                      <div className="flex justify-center py-1 group-hover:scale-105 transition-transform"><Insignia3D d={b} size={104} conseguida={ok} titulo={b.nombre} /></div>
                      <div>
                        <div className="d-3" style={{ color: b.color }}>{b.nombre}</div>
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          <span className="tag">{rareza(b.rareza)}</span>
                          {logueado && (ok ? <span className="tag" style={{ color: "var(--ok)", borderColor: "var(--ok)" }}>Conseguida</span> : <span className="tag">Bloqueada</span>)}
                        </div>
                      </div>
                      <p className="small muted">{b.descripcion}</p>
                      <p className="small" style={{ color: "var(--gris-3)" }}>Requisito: {b.requisito}</p>
                      {logueado && e?.progreso && !e.ok && (
                        <div className="grid gap-1"><div className="flex justify-between text-xs muted"><span>Progreso</span><span className="num">{e.progreso.actual}/{e.progreso.meta}</span></div><div style={{ height: 4, background: "var(--grafito-3, #222)" }}><div style={{ height: 4, width: (100 * e.progreso.actual) / e.progreso.meta + "%", background: b.color }} /></div></div>
                      )}
                      <p className="text-xs muted">{b.titulares === 1 ? "1 jugador" : (b.titulares || 0) + " jugadores"}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      {abierta && <DetalleInsignia b={abierta} conseguida={logueado ? isUnlocked(abierta.code) : true} estado={estado.get(abierta.code)} sinEstado={!logueado} onCerrar={() => setAbierta(null)} />}
    </Section>
  );
}

export function Insignias() {
  return (
    <>
      <PageHead eyebrow="Insignias" title="Insignias VANTS" lead="Insignias oficiales en 3D que se colocan solas en tu perfil al cumplir el requisito, más 1000 insignias VANTS, una por cada logro de FACEIT y VALORANT." />
      <BadgeGrid standalone />
      <Section id="insignias-vants" eyebrow="Colección" title="1000 insignias VANTS"><InsigniasVants1000 /></Section>
    </>
  );
}

export function Logros() {
  return (
    <>
      <PageHead eyebrow="Insignias y logros" title="Insignias y logros" lead="Tus insignias oficiales y logros de juego, validados en el servidor." />
      <AuthGate what="tus insignias y logros"><MisLogros /></AuthGate>
    </>
  );
}

export function MisLogros() {
  const q = useMisInsignias();
  const rol = useRol();
  const mem = useMembresia();
  const esFundador = !!rol.data?.owner || mem.isOwner;
  const extraBadges = mem.unlockedPlanBadge ? [mem.unlockedPlanBadge] : [];
  const misInsignias = getGrantedBadges({
    apiBadges: [...(q.data?.conseguidas || []), ...extraBadges],
    fundador: esFundador,
    sello: q.data?.sello,
    registered: true,
  });
  return (
    <div className="wrap grid gap-8">
      <VitrinaInsignias
        apiBadges={q.data?.conseguidas}
        extraBadges={extraBadges}
        sello={q.data?.sello}
        fundador={esFundador}
      />
      <div className="panel panel-pad grid gap-4" data-testid="logros-mis-insignias">
        <div className="flex justify-between items-center gap-3">
          <h2 className="d-3">Mis insignias</h2>
          <Link href="/clasificacion" className="link-arrow">Clasificación y logros →</Link>
        </div>
        <FilaInsignias codes={misInsignias} size={76} vacio="Sin insignias todavía." />
        <p className="text-xs muted">Los primeros 1000 jugadores registrados en VANTS reciben automáticamente las insignias FOUNDER y MEMBER. El resto se desbloquea al cumplir cada requisito.</p>
      </div>
      <div className="panel panel-pad grid gap-4" data-testid="logros-resumen">
        <div className="flex justify-between items-center gap-3">
          <h2 className="d-3">Logros conseguidos</h2>
          <span className="eyebrow">1000 logros</span>
        </div>
        <ResumenLogros />
      </div>
      <div className="grid gap-4">
        <h2 className="d-2">Logros de juego</h2>
        <p className="small muted -mt-2">1000 logros: 500 de FACEIT CS2 (se activan al vincular FACEIT) y 500 de VALORANT (se activan con tu Riot ID). Se calculan con tus datos reales.</p>
        <LogrosJuegos />
      </div>
    </div>
  );
}

export function Progreso() {
  return (
    <>
      <PageHead eyebrow="Progreso" title="Mi progreso" lead="Tu progreso de jugador en VANTS, FACEIT y VALORANT. FACEIT se activa al vincular la cuenta y VALORANT al conectar tu Riot ID." />
      <AuthGate what="tu progreso"><MiProgreso /></AuthGate>
    </>
  );
}

function MiProgreso() {
  return <div className="wrap"><ProgresoJuegos /></div>;
}
