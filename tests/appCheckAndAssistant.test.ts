import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  resetAppCheckCacheForTests,
  rutasAppCheck,
  verificarAppCheckRequest,
  verificarAppCheckToken,
} from "../integraciones/src/appCheck.js";
import {
  resetAssistantRateLimitForTests,
  rutasAsistenteAi,
} from "../integraciones/src/vantsHelpAi.js";
import {
  buildOfflineHelpReply,
  getSuggestedQuestions,
} from "../client/src/lib/vantsAssistant";

const enc = new TextEncoder();

function b64u(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function jsonB64u(obj: unknown): string {
  return b64u(enc.encode(JSON.stringify(obj)));
}

async function createMockAppCheckFixture() {
  const kp = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );
  const pubJwk = (await crypto.subtle.exportKey("jwk", kp.publicKey)) as Record<string, unknown>;
  const jwks = {
    keys: [
      {
        ...pubJwk,
        alg: "RS256",
        use: "sig",
        kid: "test-appcheck-kid-1",
      },
    ],
  };

  async function signToken(payloadOverrides: Record<string, unknown> = {}, headerOverrides: Record<string, unknown> = {}) {
    const now = Math.floor(Date.now() / 1000);
    const header = { alg: "RS256", typ: "JWT", kid: "test-appcheck-kid-1", ...headerOverrides };
    const payload = {
      iss: "https://firebaseappcheck.googleapis.com/238603325169",
      aud: ["projects/238603325169", "projects/semiotic-ion-508913-r1"],
      sub: "1:238603325169:web:532490a91118bcbd236350",
      iat: now,
      exp: now + 3600,
      ...payloadOverrides,
    };
    const input = `${jsonB64u(header)}.${jsonB64u(payload)}`;
    const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", kp.privateKey, enc.encode(input));
    return `${input}.${b64u(new Uint8Array(sig))}`;
  }

  const mockFetch = async () =>
    new Response(JSON.stringify(jwks), {
      status: 200,
      headers: { "content-type": "application/json" },
    });

  return { signToken, mockFetch };
}

test("verificarAppCheckToken valida JWT RS256 legítimo y rechaza tokens inválidos/expirados", async () => {
  resetAppCheckCacheForTests();
  const { signToken, mockFetch } = await createMockAppCheckFixture();
  const env = {
    GCP_PROJECT_ID: "semiotic-ion-508913-r1",
    GCP_PROJECT_NUMBER: "238603325169",
    FIREBASE_APP_ID: "1:238603325169:web:532490a91118bcbd236350",
  };

  const valid = await signToken();
  const res = await verificarAppCheckToken(valid, env, { fetchImpl: mockFetch });
  assert.equal(res.appId, "1:238603325169:web:532490a91118bcbd236350");
  assert.equal(res.projectNumber, "238603325169");

  const expired = await signToken({ exp: Math.floor(Date.now() / 1000) - 10 });
  await assert.rejects(() => verificarAppCheckToken(expired, env, { fetchImpl: mockFetch }), /appcheck_exp/);

  const wrongIss = await signToken({ iss: "https://evil.example/238603325169" });
  await assert.rejects(() => verificarAppCheckToken(wrongIss, env, { fetchImpl: mockFetch }), /appcheck_iss/);

  const wrongAud = await signToken({ aud: ["projects/999999"] });
  await assert.rejects(() => verificarAppCheckToken(wrongAud, env, { fetchImpl: mockFetch }), /appcheck_aud/);

  const wrongApp = await signToken({ sub: "1:238603325169:web:other" });
  await assert.rejects(() => verificarAppCheckToken(wrongApp, env, { fetchImpl: mockFetch }), /appcheck_app_id/);

  const tampered = valid.slice(0, -4) + "AAAA";
  await assert.rejects(() => verificarAppCheckToken(tampered, env, { fetchImpl: mockFetch }), /appcheck_firma/);
});

test("verificarAppCheckRequest y /appcheck/estado validan cabecera X-Firebase-AppCheck y respetan APPCHECK_ENFORCE", async () => {
  resetAppCheckCacheForTests();
  const { signToken, mockFetch } = await createMockAppCheckFixture();
  const env = {
    GCP_PROJECT_ID: "semiotic-ion-508913-r1",
    GCP_PROJECT_NUMBER: "238603325169",
    FIREBASE_APP_ID: "1:238603325169:web:532490a91118bcbd236350",
  };
  const jsonHelper = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  // Sin cabecera en modo no estricto: permitido con verified=false
  const noHeaderReq = new Request("https://int.vants.cc/appcheck/estado");
  const r1 = await verificarAppCheckRequest(noHeaderReq, env, { fetchImpl: mockFetch });
  assert.equal(r1.ok, true);
  assert.equal(r1.verified, false);

  // Sin cabecera en modo APPCHECK_ENFORCE=1: 401 appcheck_requerido
  const r2 = await verificarAppCheckRequest(noHeaderReq, { ...env, APPCHECK_ENFORCE: "1" }, { fetchImpl: mockFetch });
  assert.equal(r2.ok, false);
  assert.equal(r2.error, "appcheck_requerido");

  // Con cabecera válida en /appcheck/estado
  const valid = await signToken();
  const okReq = new Request("https://int.vants.cc/appcheck/estado", {
    headers: { "X-Firebase-AppCheck": valid },
  });
  const statusRes = await rutasAppCheck(okReq, env, new URL(okReq.url), "/appcheck/estado", "GET", { json: jsonHelper }, { fetchImpl: mockFetch });
  assert.ok(statusRes);
  const statusJson = (await statusRes.json()) as Record<string, unknown>;
  assert.equal(statusJson.ok, true);
  assert.equal(statusJson.verified, true);
  assert.equal(statusJson.app_id, "1:238603325169:web:532490a91118bcbd236350");
});

test("rutasAsistenteAi conserva 401 sin_sesion en /ai/estado y responde dudas en /ai/asistente", async () => {
  resetAppCheckCacheForTests();
  resetAssistantRateLimitForTests();
  const { signToken, mockFetch: jwksFetch } = await createMockAppCheckFixture();
  const env = {
    GCP_PROJECT_ID: "semiotic-ion-508913-r1",
    GCP_PROJECT_NUMBER: "238603325169",
    FIREBASE_APP_ID: "1:238603325169:web:532490a91118bcbd236350",
    GEMINI_API_KEY: "test-gemini-key",
  };
  const jsonHelper = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  // /ai/estado sin sesión debe lanzar sin_sesion (capturado por index.js como 401)
  await assert.rejects(
    () =>
      rutasAsistenteAi(
        new Request("https://int.vants.cc/ai/estado"),
        env,
        new URL("https://int.vants.cc/ai/estado"),
        "/ai/estado",
        "GET",
        {
          json: jsonHelper,
          usuarioClaims: async () => {
            throw new Error("sin_sesion");
          },
        },
      ),
    /sin_sesion/,
  );

  // /ai/asistente rechaza token App Check inválido
  const badReq = new Request("https://int.vants.cc/ai/asistente", {
    method: "POST",
    headers: { "content-type": "application/json", "X-Firebase-AppCheck": "not.a.jwt" },
    body: JSON.stringify({ message: "¿Cómo vinculo FACEIT?" }),
  });
  const badRes = await rutasAsistenteAi(
    badReq,
    env,
    new URL(badReq.url),
    "/ai/asistente",
    "POST",
    {
      json: jsonHelper,
      usuarioClaims: async () => {
        throw new Error("sin_sesion");
      },
    },
    { fetchImpl: jwksFetch },
  );
  assert.equal(badRes?.status, 401);

  // /ai/asistente con App Check válido y Gemini mockeado
  const validToken = await signToken();
  const combinedFetch = async (url: string | URL | Request) => {
    const s = String(url);
    if (s.includes("firebaseappcheck.googleapis.com")) return jwksFetch();
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [{ text: "Puedes vincular FACEIT en /perfil/cuentas tras iniciar sesión." }],
            },
          },
        ],
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  };

  const goodReq = new Request("https://int.vants.cc/ai/asistente", {
    method: "POST",
    headers: { "content-type": "application/json", "X-Firebase-AppCheck": validToken },
    body: JSON.stringify({ message: "¿Cómo vinculo FACEIT?", currentPath: "/perfil" }),
  });
  const goodRes = await rutasAsistenteAi(
    goodReq,
    env,
    new URL(goodReq.url),
    "/ai/asistente",
    "POST",
    {
      json: jsonHelper,
      usuarioClaims: async () => {
        throw new Error("sin_sesion");
      },
    },
    { fetchImpl: combinedFetch as typeof fetch },
  );
  assert.equal(goodRes?.status, 200);
  const body = (await goodRes!.json()) as Record<string, unknown>;
  assert.equal(body.ok, true);
  assert.equal(body.appcheck_verified, true);
  assert.match(String(body.reply), /\/perfil\/cuentas/);
});

test("vantsAssistant expone sugerencias contextuales, guía local y conexión con Firebase AI Logic + App Check", () => {
  assert.ok(getSuggestedQuestions("/perfil").some((q) => /FACEIT|Riot/i.test(q)));
  assert.ok(getSuggestedQuestions("/torneos").some((q) => /torneo/i.test(q)));
  assert.match(buildOfflineHelpReply("¿Cómo conecto mi cuenta de Riot y FACEIT?"), /\/perfil\/cuentas/);
  assert.match(buildOfflineHelpReply("¿Dónde veo los torneos?"), /\/torneos/);
  assert.match(buildOfflineHelpReply("¿Cómo uso VANTS Cloud?"), /\/nube/);

  const src = fs.readFileSync(path.resolve("client/src/lib/vantsAssistant.ts"), "utf8");
  assert.ok(src.includes('import("firebase/ai")'), "Debe integrar Firebase AI Logic (firebase/ai)");
  assert.ok(src.includes("GoogleAIBackend"), "Debe usar GoogleAIBackend con Firebase App Check");
  assert.ok(src.includes("/int/ai/asistente"), "Debe incluir respaldo en Worker con X-Firebase-AppCheck");
});
