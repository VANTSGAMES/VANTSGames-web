export type PlanId = "pro" | "creator" | "pase" | "socio";
export type PlanBadgeCode = "PRO" | "CREATOR" | "PLUS" | "PARTNER";
export type OwnerPlanMode = "owner" | PlanId;
export type CheckoutCurrency = "usd" | "eur";

const CHECKOUT_CURRENCY_KEY = "vants_checkout_currency";

export function isCheckoutCurrency(v: string | null | undefined): v is CheckoutCurrency {
  return v === "usd" || v === "eur";
}

export function getCheckoutCurrency(): CheckoutCurrency {
  if (typeof window === "undefined") return "usd";
  try {
    const saved = window.localStorage.getItem(CHECKOUT_CURRENCY_KEY);
    if (isCheckoutCurrency(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return "usd";
}

export function setCheckoutCurrency(currency: CheckoutCurrency): CheckoutCurrency {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CHECKOUT_CURRENCY_KEY, currency);
    } catch {
      // ignore storage errors
    }
  }
  return currency;
}

export function formatPlanPrice(amount: number, currency: CheckoutCurrency): string {
  if (currency === "usd") {
    return `$${amount.toFixed(2)} USD`;
  }
  return `${amount.toFixed(2).replace(".", ",")} €`;
}

export function formatCheckoutButtonLabel(
  option: PlanCheckoutOption,
  plan: PlanDef,
  currency: CheckoutCurrency,
): string {
  if (option.period === "mo" && plan.monthlyPrice != null) {
    return `Mensual · ${formatPlanPrice(plan.monthlyPrice, currency)}`;
  }
  if (option.period === "yr" && plan.annualPrice != null) {
    return `Anual · ${formatPlanPrice(plan.annualPrice, currency)}`;
  }
  if (option.period === "one_time" && plan.oneTimePrice != null) {
    return `Comprar pase · ${formatPlanPrice(plan.oneTimePrice, currency)}`;
  }
  return option.label;
}

export interface PlanCheckoutOption {
  period: "mo" | "yr" | "one_time";
  label: string;
}

export interface PlanDef {
  id: PlanId;
  badge: PlanBadgeCode;
  kicker: string;
  nombre: string;
  precio: string;
  monthlyPrice?: number;
  annualPrice?: number;
  oneTimePrice?: number;
  lema: string;
  beneficios: readonly string[];
  checkout: readonly PlanCheckoutOption[] | null;
}

/** Planes del catálogo live de Stripe (vants-functions/stripe-checkout). El alta la confirma el webhook. */
export const PLANES: readonly PlanDef[] = [
  {
    id: "pro",
    badge: "PRO",
    kicker: "Competitivo",
    nombre: "VANTS PRO",
    precio: "4,99 € / mes · 39,99 € / año",
    monthlyPrice: 4.99,
    annualPrice: 39.99,
    lema: "Todo lo competitivo desbloqueado para subir de rango.",
    beneficios: [
      "Insignia PRO en tu ficha",
      "Sello PRO junto a tu nick",
      "Cola prioritaria en VANTS Ranked",
      "Inscripciones sin fee en torneos abiertos",
      "Marcos y tarjetas premium",
    ],
    checkout: [
      { period: "mo", label: "Mensual · 4,99 €" },
      { period: "yr", label: "Anual · 39,99 €" },
    ],
  },
  {
    id: "creator",
    badge: "CREATOR",
    kicker: "Creadores",
    nombre: "VANTS CREATOR",
    precio: "9,99 € / mes · 79,99 € / año",
    monthlyPrice: 9.99,
    annualPrice: 79.99,
    lema: "Para quienes muestran la arena: clips, streams y comunidad.",
    beneficios: [
      "Insignia y sello CREATOR",
      "Canal de clips verificado",
      "Destacado en la sala de jugadores",
      "Soporte directo con el equipo",
      "Kit de overlays de marca",
    ],
    checkout: [
      { period: "mo", label: "Mensual · 9,99 €" },
      { period: "yr", label: "Anual · 79,99 €" },
    ],
  },
  {
    id: "pase",
    badge: "PLUS",
    kicker: "Temporada",
    nombre: "PASE S4",
    precio: "7,99 € · pago único",
    oneTimePrice: 7.99,
    lema: "Un solo pago para toda la temporada S4 (180 días).",
    beneficios: [
      "Insignia PLUS en tu ficha",
      "Sello PRO junto a tu nick",
      "Inscripciones sin fee en torneos abiertos",
    ],
    checkout: [{ period: "one_time", label: "Comprar pase · 7,99 €" }],
  },
  {
    id: "socio",
    badge: "PARTNER",
    kicker: "Invitación",
    nombre: "SOCIO VANTS",
    precio: "Solo por invitación",
    lema: "El programa de socios de la marca.",
    beneficios: [
      "Insignia PARTNER en tu ficha",
      "Voto en decisiones del circuito",
      "Acceso al Discord privado",
      "Descuentos en la tienda oficial",
    ],
    checkout: null,
  },
];

export const OWNER_ACCOUNT_EMAIL = "geimerjhoan099@gmail.com";

/**
 * Modo de prueba inicial para el Owner: arranca probando SOCIO VANTS (que otorga la insignia PARTNER)
 * y permite alternar con un clic a "owner" (acceso total sin ninguno de los 4 planes comerciales).
 */
export const DEFAULT_OWNER_PLAN_PREVIEW: OwnerPlanMode = "socio";

export const OWNER_PLAN_MODES: readonly { id: OwnerPlanMode; label: string }[] = [
  { id: "socio", label: "SOCIO VANTS (PARTNER)" },
  { id: "owner", label: "Owner · Acceso total (sin planes)" },
  { id: "pro", label: "VANTS PRO" },
  { id: "creator", label: "VANTS CREATOR" },
  { id: "pase", label: "PASE S4" },
];

export function isPlanId(value: string | null | undefined): value is PlanId {
  return value === "pro" || value === "creator" || value === "pase" || value === "socio";
}

export function isOwnerPlanMode(value: string | null | undefined): value is OwnerPlanMode {
  return value === "owner" || isPlanId(value);
}

export function getPlanById(planId: string | null | undefined): PlanDef | null {
  if (!isPlanId(planId)) return null;
  return PLANES.find((p) => p.id === planId) || null;
}

export function getPlanBadge(planId: string | null | undefined): PlanBadgeCode | null {
  return getPlanById(planId)?.badge || null;
}

function ownerPreviewStorageKey(uid: string | null | undefined): string {
  return `vants_owner_plan_preview_${uid || "owner"}`;
}

export function getOwnerPlanPreview(uid: string | null | undefined): OwnerPlanMode {
  if (typeof window === "undefined") return DEFAULT_OWNER_PLAN_PREVIEW;
  try {
    const raw = window.localStorage.getItem(ownerPreviewStorageKey(uid));
    if (isOwnerPlanMode(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_OWNER_PLAN_PREVIEW;
}

export function setOwnerPlanPreview(uid: string | null | undefined, mode: OwnerPlanMode): OwnerPlanMode {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(ownerPreviewStorageKey(uid), mode);
      window.dispatchEvent(new CustomEvent("vants:plan-preview-updated", { detail: { uid: uid || "owner", mode } }));
    } catch {
      // ignore storage errors
    }
  }
  return mode;
}

export interface MembershipApiLike {
  activo?: boolean;
  plan?: string | null;
  planes?: string[];
  nombre?: string | null;
  origen?: string | null;
  caduca?: string | null;
  periodo?: string | null;
  todos?: boolean;
}

export interface ResolvedMembershipView {
  mode: "owner_full" | "active_plan" | "no_plan";
  activePlanId: PlanId | null;
  activePlan: PlanDef | null;
  visiblePlans: readonly PlanDef[];
  unlockedPlanBadge: PlanBadgeCode | "SOCIO" | null;
  hasFullAccess: boolean;
  isPreviewingAsOwner: boolean;
}

/**
 * Resuelve qué debe ver el jugador en Planes y Membresías:
 * - Si un jugador tiene un plan activo, SOLO se muestra el plan comprado/activo y se ocultan los demás.
 * - El Owner tiene acceso total a toda la plataforma sin tener ninguno de los planes comerciales ("owner_full"),
 *   y además puede probar cómo se ve cualquier plan activo (por defecto SOCIO VANTS con insignia PARTNER).
 * - Si el jugador no tiene plan activo, se muestra el catálogo completo de 4 planes.
 */
export function resolveMembershipView(params: {
  isOwner: boolean;
  ownerPreviewMode?: OwnerPlanMode | null;
  apiState?: MembershipApiLike | null;
}): ResolvedMembershipView {
  const { isOwner, ownerPreviewMode, apiState } = params;

  if (isOwner) {
    const modeChoice: OwnerPlanMode = isOwnerPlanMode(ownerPreviewMode)
      ? ownerPreviewMode
      : DEFAULT_OWNER_PLAN_PREVIEW;
    if (modeChoice === "owner") {
      return {
        mode: "owner_full",
        activePlanId: null,
        activePlan: null,
        visiblePlans: [],
        unlockedPlanBadge: "SOCIO",
        hasFullAccess: true,
        isPreviewingAsOwner: false,
      };
    }
    const plan = getPlanById(modeChoice)!;
    return {
      mode: "active_plan",
      activePlanId: plan.id,
      activePlan: plan,
      visiblePlans: [plan],
      unlockedPlanBadge: plan.badge,
      hasFullAccess: true,
      isPreviewingAsOwner: true,
    };
  }

  if (apiState?.activo) {
    const candidate = isPlanId(apiState.plan)
      ? apiState.plan
      : (apiState.planes || []).find((p): p is PlanId => isPlanId(p)) || null;
    if (candidate) {
      const plan = getPlanById(candidate)!;
      return {
        mode: "active_plan",
        activePlanId: plan.id,
        activePlan: plan,
        visiblePlans: [plan],
        unlockedPlanBadge: plan.badge,
        hasFullAccess: true,
        isPreviewingAsOwner: false,
      };
    }
  }

  if (apiState?.todos || apiState?.origen === "owner") {
    return {
      mode: "owner_full",
      activePlanId: null,
      activePlan: null,
      visiblePlans: [],
      unlockedPlanBadge: "SOCIO",
      hasFullAccess: true,
      isPreviewingAsOwner: false,
    };
  }

  return {
    mode: "no_plan",
    activePlanId: null,
    activePlan: null,
    visiblePlans: PLANES,
    unlockedPlanBadge: null,
    hasFullAccess: false,
    isPreviewingAsOwner: false,
  };
}

export interface ComparisonRow {
  feature: string;
  gratis: string;
  pro: string;
  creator: string;
  pase: string;
}

export const PLAN_COMPARISON: readonly ComparisonRow[] = [
  { feature: "Perfil competitivo y ranking FACEIT / Riot", gratis: "Incluido", pro: "Incluido", creator: "Incluido", pase: "Incluido" },
  { feature: "Inscripción a torneos abiertos", gratis: "Estándar", pro: "Sin fee", creator: "Sin fee", pase: "Sin fee" },
  { feature: "Crear torneos propios de comunidad", gratis: "—", pro: "Incluido", creator: "Incluido", pase: "Temporada S4" },
  { feature: "Cola prioritaria en VANTS Ranked", gratis: "—", pro: "Prioritaria", creator: "Prioritaria", pase: "—" },
  { feature: "Insignia 3D y sello junto al nick", gratis: "Miembro", pro: "PRO", creator: "CREATOR", pase: "PLUS / PRO" },
  { feature: "Canal de clips verificado y destacado en sala", gratis: "—", pro: "—", creator: "Incluido", pase: "—" },
  { feature: "Kit de overlays oficiales y soporte directo", gratis: "—", pro: "—", creator: "Incluido", pase: "—" },
];
