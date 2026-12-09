import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  COOKIE_CONSENT_KEY,
  applyGoogleConsent,
  readCookieConsent,
  saveCookieConsent,
} from "../client/src/lib/cookieConsent";

function memStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
}

test("cookieConsent: lee null sin decisión previa y guarda/recupera preferencias con essential siempre true", () => {
  const st = memStorage();
  const win: { dataLayer?: unknown[] } = {};

  assert.equal(readCookieConsent(st), null);

  const saved = saveCookieConsent({ preferences: true, analytics: false }, st, win);
  assert.equal(saved.essential, true);
  assert.equal(saved.preferences, true);
  assert.equal(saved.analytics, false);
  assert.ok(saved.updatedAt.length > 0);

  const loaded = readCookieConsent(st);
  assert.deepEqual(loaded, saved);

  // Aunque el JSON guardado intente desactivar essential, siempre se fuerza a true.
  st.setItem(COOKIE_CONSENT_KEY, JSON.stringify({ essential: false, preferences: false, analytics: true }));
  const normalized = readCookieConsent(st);
  assert.equal(normalized?.essential, true);
  assert.equal(normalized?.preferences, false);
  assert.equal(normalized?.analytics, true);

  // JSON corrupto devuelve null sin romper.
  st.setItem(COOKIE_CONSENT_KEY, "{invalido");
  assert.equal(readCookieConsent(st), null);
});

test("cookieConsent: applyGoogleConsent emite Consent Mode v2 sin habilitar publicidad", () => {
  const win: { dataLayer?: unknown[] } = {};
  applyGoogleConsent({ preferences: false, analytics: true }, win);
  assert.equal(win.dataLayer?.length, 1);
  assert.deepEqual(win.dataLayer?.[0], [
    "consent",
    "update",
    {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "granted",
      functionality_storage: "denied",
      personalization_storage: "denied",
      security_storage: "granted",
    },
  ]);
});

test("Layout monta CookieConsent y expone Configuración de cookies en el pie de página", () => {
  const layout = fs.readFileSync(path.resolve("client/src/components/Layout.tsx"), "utf8");
  assert.ok(layout.includes("<CookieConsent />"), "Shell debe montar <CookieConsent />");
  assert.ok(layout.includes('data-testid="footer-cookies"'), "Footer debe incluir botón Configuración de cookies");
  assert.ok(layout.includes("Configuración de cookies"), "Footer debe mostrar el texto Configuración de cookies");
  assert.ok(layout.includes("openCookieSettings"), "Footer debe abrir el modal con openCookieSettings");

  const comp = fs.readFileSync(path.resolve("client/src/components/CookieConsent.tsx"), "utf8");
  assert.ok(comp.includes('data-testid="cookie-banner"'), "CookieConsent debe renderizar la barra inicial");
  assert.ok(comp.includes('data-testid="cookie-modal"'), "CookieConsent debe renderizar el modal de ajustes");
  assert.ok(comp.includes("Aceptar todo") && comp.includes("Solo esenciales") && comp.includes("Ajustes"), "CookieConsent debe ofrecer Ajustes, Solo esenciales y Aceptar todo");
});
