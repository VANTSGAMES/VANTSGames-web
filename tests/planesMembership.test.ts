import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_OWNER_PLAN_PREVIEW,
  PLANES,
  formatCheckoutButtonLabel,
  formatPlanPrice,
  getPlanBadge,
  getPlanById,
  isCheckoutCurrency,
  resolveMembershipView,
} from "../client/src/lib/planes";

test("SOCIO VANTS otorga la insignia PARTNER y no la insignia VANTS de Owner", () => {
  const socio = getPlanById("socio");
  assert.ok(socio, "Debe existir el plan socio");
  assert.equal(socio.nombre, "SOCIO VANTS");
  assert.equal(socio.badge, "PARTNER");
  assert.equal(getPlanBadge("socio"), "PARTNER");
  assert.ok(
    socio.beneficios.includes("Insignia PARTNER en tu ficha"),
    "SOCIO VANTS debe listar Insignia PARTNER en tu ficha",
  );
  assert.equal(
    socio.beneficios.includes("Insignia VANTS"),
    false,
    "SOCIO VANTS no debe listar Insignia VANTS (reservada para Owner)",
  );
  assert.equal(getPlanBadge("pro"), "PRO");
  assert.equal(getPlanBadge("creator"), "CREATOR");
  assert.equal(getPlanBadge("pase"), "PLUS");
});

test("Cuando un jugador tiene un plan activo, solo se muestra ese plan y se ocultan los demás", () => {
  const socioView = resolveMembershipView({
    isOwner: false,
    apiState: { activo: true, plan: "socio", planes: ["socio"], origen: "invite", todos: false },
  });
  assert.equal(socioView.mode, "active_plan");
  assert.equal(socioView.activePlanId, "socio");
  assert.equal(socioView.visiblePlans.length, 1);
  assert.equal(socioView.visiblePlans[0].id, "socio");
  assert.equal(socioView.unlockedPlanBadge, "PARTNER");
  assert.equal(socioView.hasFullAccess, true);

  const proView = resolveMembershipView({
    isOwner: false,
    apiState: { activo: true, plan: "pro", planes: ["pro"], origen: "stripe", todos: false },
  });
  assert.equal(proView.mode, "active_plan");
  assert.equal(proView.activePlanId, "pro");
  assert.equal(proView.visiblePlans.length, 1);
  assert.equal(proView.visiblePlans[0].id, "pro");
  assert.equal(proView.unlockedPlanBadge, "PRO");
  assert.equal(proView.hasFullAccess, true);
});

test("El Owner tiene acceso total sin planes comerciales en modo owner, y prueba SOCIO VANTS (PARTNER) por defecto", () => {
  assert.equal(DEFAULT_OWNER_PLAN_PREVIEW, "socio");

  const ownerTestSocio = resolveMembershipView({
    isOwner: true,
    ownerPreviewMode: "socio",
    apiState: { activo: true, plan: "socio", planes: ["pro", "creator", "pase", "socio"], origen: "owner", todos: true },
  });
  assert.equal(ownerTestSocio.mode, "active_plan");
  assert.equal(ownerTestSocio.activePlanId, "socio");
  assert.equal(ownerTestSocio.visiblePlans.length, 1);
  assert.equal(ownerTestSocio.unlockedPlanBadge, "PARTNER");
  assert.equal(ownerTestSocio.hasFullAccess, true);
  assert.equal(ownerTestSocio.isPreviewingAsOwner, true);

  const ownerReal = resolveMembershipView({
    isOwner: true,
    ownerPreviewMode: "owner",
    apiState: { activo: true, plan: "socio", planes: ["pro", "creator", "pase", "socio"], origen: "owner", todos: true },
  });
  assert.equal(ownerReal.mode, "owner_full");
  assert.equal(ownerReal.activePlanId, null);
  assert.equal(ownerReal.activePlan, null);
  assert.equal(ownerReal.visiblePlans.length, 0);
  assert.equal(ownerReal.unlockedPlanBadge, "SOCIO");
  assert.equal(ownerReal.hasFullAccess, true);
});

test("Un jugador sin plan activo ve los 4 planes comerciales disponibles", () => {
  const noPlan = resolveMembershipView({
    isOwner: false,
    apiState: { activo: false, plan: null, planes: [], origen: null, todos: false },
  });
  assert.equal(noPlan.mode, "no_plan");
  assert.equal(noPlan.activePlanId, null);
  assert.equal(noPlan.visiblePlans.length, PLANES.length);
  assert.equal(noPlan.visiblePlans.length, 4);
  assert.equal(noPlan.unlockedPlanBadge, null);
  assert.equal(noPlan.hasFullAccess, false);
});

test("Solo se admiten USD y EUR en el checkout y los precios se formatean correctamente en ambas monedas", () => {
  assert.equal(isCheckoutCurrency("usd"), true);
  assert.equal(isCheckoutCurrency("eur"), true);
  assert.equal(isCheckoutCurrency("nzd"), false);
  assert.equal(formatPlanPrice(4.99, "usd"), "$4.99 USD");
  assert.equal(formatPlanPrice(4.99, "eur"), "4,99 €");
  const pro = getPlanById("pro")!;
  assert.equal(formatCheckoutButtonLabel(pro.checkout![0], pro, "usd"), "Mensual · $4.99 USD");
  assert.equal(formatCheckoutButtonLabel(pro.checkout![0], pro, "eur"), "Mensual · 4,99 €");
});
