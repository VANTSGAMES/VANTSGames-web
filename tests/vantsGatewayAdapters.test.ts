import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildSafeMissionBody, createVantsGatewayClient } from "../client/src/lib/vantsGatewayApi.ts";
import { createGrowthAnalytics, isWcauCompetitiveEvent, sanitizeAnalyticsProps } from "../client/src/lib/analytics.ts";
import { JUEGOS } from "../client/src/lib/juegos.ts";

describe("PR-3: Cliente VANTS AI Gateway, analítica WCAU y coherencia de catálogo", () => {
  it("buildSafeMissionBody jamás envía campos de confianza del cliente ni excede límites", () => {
    const body = buildSafeMissionBody({
      prompt: "  Analiza torneo VALORANT  ",
      game: "valorant",
      context: { torneo: "cup-1" },
    });
    assert.equal(body.prompt, "Analiza torneo VALORANT");
    assert.equal(body.sourceApp, "web");
    assert.equal(body.language, "es");
    assert.equal("userRole" in body, false);
    assert.equal("tenantId" in body, false);
    assert.equal("permissions" in body, false);
  });

  it("createVantsGatewayClient envía Bearer + Idempotency-Key a /gateway/api/v1/*", async () => {
    const seen: Array<{ url: string; method: string; auth: string | null; idem: string | null }> = [];
    const client = createVantsGatewayClient({
      baseUrl: "/gateway",
      getToken: () => "preview-owner-token",
      fetchImpl: (async (url: string, init?: RequestInit) => {
        const h = new Headers(init?.headers);
        seen.push({
          url: String(url),
          method: init?.method || "GET",
          auth: h.get("authorization"),
          idem: h.get("idempotency-key"),
        });
        return new Response(JSON.stringify({ missionId: "msn_1", status: "queued", traceId: "tr_1" }), { status: 202 });
      }) as typeof fetch,
    });

    const accepted = await client.createMission({ prompt: "Recomienda torneo de CS2", game: "cs2" });
    assert.equal(accepted.missionId, "msn_1");
    assert.equal(seen[0].url, "/gateway/api/v1/missions");
    assert.equal(seen[0].method, "POST");
    assert.equal(seen[0].auth, "Bearer preview-owner-token");
    assert.ok(seen[0].idem && seen[0].idem.length >= 16);
  });

  it("analytics WCAU limpia PII, respeta opt-out y marca eventos competitivos", async () => {
    assert.equal(isWcauCompetitiveEvent("tournament_joined"), true);
    assert.equal(isWcauCompetitiveEvent("clip_published"), true);
    assert.equal(isWcauCompetitiveEvent("player_registered"), false);

    const clean = sanitizeAnalyticsProps({
      game: "valorant",
      email: "user@example.com",
      token: "secret123",
      region: "LATAM",
    });
    assert.deepEqual(clean, { game: "valorant", region: "LATAM" });

    const optedOut = createGrowthAnalytics({ apiKey: "phc_test", optOut: true });
    assert.deepEqual(await optedOut.track("tournament_joined", "u1"), { sent: false, wcau: true, reason: "opted_out" });

    let capturedBody = "";
    const active = createGrowthAnalytics({
      apiKey: "phc_test",
      apiHost: "https://analytics.preview.local",
      fetchImpl: (async (_u: string, init?: RequestInit) => {
        capturedBody = String(init?.body || "");
        return new Response(JSON.stringify({ status: 1 }), { status: 200 });
      }) as typeof fetch,
    });
    const res = await active.track("clip_published", "pid_1", { game: "cs2", email: "nope@x.com" });
    assert.equal(res.sent, true);
    assert.equal(res.wcau, true);
    assert.doesNotMatch(capturedBody, /nope@x\.com/);
    assert.match(capturedBody, /"vants_wcau":true/);
  });

  it("el catálogo oficial tiene 9 juegos y las páginas clave ya no dicen 7 u 11", () => {
    assert.equal(JUEGOS.length, 9);
    const files = [
      "../client/index.html",
      "../client/src/pages/BuscadorEquipo.tsx",
      "../client/src/pages/ForoComunidad.tsx",
      "../client/src/pages/NubeFirebase.tsx",
      "../client/src/pages/Torneos.tsx",
    ];
    for (const rel of files) {
      const txt = fs.readFileSync(path.resolve(import.meta.dirname, rel), "utf8");
      assert.doesNotMatch(txt, /\b7 títulos\b|\b11 juegos\b|\bonce juegos\b/i, `${rel} no debe contradecir el catálogo de 9 juegos`);
    }
  });
});
