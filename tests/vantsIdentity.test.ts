import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildGoogleStartUrl,
  formatVantsAuthError,
  safeAuthReturnTo,
  shouldUseVantsIdentity,
} from "../client/src/lib/vantsIdentity";

test("shouldUseVantsIdentity activa VANTS Identity en vants.cc y preserva Firebase en AI Studio / localhost", () => {
  assert.equal(shouldUseVantsIdentity("vants.cc", "1"), true);
  assert.equal(shouldUseVantsIdentity("www.vants.cc", "1"), true);
  assert.equal(shouldUseVantsIdentity("vants.cc", undefined), true);
  assert.equal(shouldUseVantsIdentity("ais-pre-rs4thvm7tseci4wos6fowb-282820132639.us-west2.run.app", "1"), false);
  assert.equal(shouldUseVantsIdentity("ais-dev-rs4thvm7tseci4wos6fowb-282820132639.us-west2.run.app", undefined), false);
  assert.equal(shouldUseVantsIdentity("semiotic-ion-508913-r1.web.app", "1"), false);
  assert.equal(shouldUseVantsIdentity("localhost", "1"), false);
  assert.equal(shouldUseVantsIdentity("127.0.0.1", "1"), false);
});

test("safeAuthReturnTo y buildGoogleStartUrl sanean rutas y redirigen a /auth/google/start", () => {
  assert.equal(safeAuthReturnTo("/"), "/perfil");
  assert.equal(safeAuthReturnTo("/entrar"), "/perfil");
  assert.equal(safeAuthReturnTo("/registro"), "/perfil");
  assert.equal(safeAuthReturnTo("https://evil.example"), "/perfil");
  assert.equal(safeAuthReturnTo("//evil.example/foo"), "/perfil");
  assert.equal(safeAuthReturnTo("/torneos/copa-vants"), "/torneos/copa-vants");
  assert.equal(
    buildGoogleStartUrl("/torneos/copa-vants"),
    "/auth/google/start?returnTo=%2Ftorneos%2Fcopa-vants",
  );
  assert.equal(
    buildGoogleStartUrl("/"),
    "/auth/google/start?returnTo=%2Fperfil",
  );
});

test("formatVantsAuthError traduce errores conocidos del callback OAuth de Google", () => {
  assert.equal(formatVantsAuthError(null), null);
  assert.equal(formatVantsAuthError(""), null);
  assert.match(formatVantsAuthError("access_denied") || "", /canceló/i);
  assert.match(formatVantsAuthError("estado_invalido") || "", /cookies|expiró/i);
  assert.match(formatVantsAuthError("intercambio_google") || "", /validar/i);
  assert.match(formatVantsAuthError("google_email_no_verificado") || "", /correo verificado/i);
});

test("AuthProvider usa VANTS Identity (/auth/refresh, /auth/logout, buildGoogleStartUrl) y mantiene la sincronización de foto", () => {
  const src = fs.readFileSync(path.resolve("client/src/lib/auth.tsx"), "utf8");
  assert.ok(src.includes("/auth/refresh"), "auth.tsx debe restaurar sesión con /auth/refresh");
  assert.ok(src.includes("/auth/logout"), "auth.tsx debe cerrar sesión con /auth/logout");
  assert.ok(src.includes("buildGoogleStartUrl"), "auth.tsx debe redirigir a /auth/google/start en producción");
  assert.ok(src.includes('credentials: "include"'), "auth.tsx debe enviar cookies HttpOnly first-party");
  assert.ok(src.includes("/int/perfil/foto"), "auth.tsx debe preservar la sincronización automática de foto");
});

test("Service Worker en vite.config.ts excluye /auth/* y main.tsx autorrecupera SW antiguos", () => {
  const viteCfg = fs.readFileSync(path.resolve("vite.config.ts"), "utf8");
  assert.ok(viteCfg.includes("navigateFallback: null"), "vite.config.ts debe desactivar navigateFallback para no interceptar /auth/google/start");
  assert.ok(viteCfg.includes("/^\\/auth\\//"), "vite.config.ts debe excluir /auth/ del caché de navegación");
  assert.ok(viteCfg.includes("skipWaiting: true"), "vite.config.ts debe activar skipWaiting");
  assert.ok(viteCfg.includes("clientsClaim: true"), "vite.config.ts debe activar clientsClaim");

  const mainSrc = fs.readFileSync(path.resolve("client/src/main.tsx"), "utf8");
  assert.ok(mainSrc.includes('pathname.startsWith("/auth/")'), "main.tsx debe autorrecuperar navegaciones /auth/ atrapadas por un SW obsoleto");
});
