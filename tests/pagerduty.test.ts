import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  getPagerDutyStatus,
  sendPagerDutyChangeEvent,
  sendPagerDutyEvent,
  validatePagerDutyEventInput,
} from "../server/lib/pagerduty.ts";

const ROOT = path.resolve(import.meta.dirname, "..");

describe("PagerDuty server & Worker integrations", () => {
  it("validates trigger, acknowledge, and resolve payloads strictly", () => {
    const ok = validatePagerDutyEventInput({
      action: "trigger",
      severity: "critical",
      summary: "Caída en /api/torneos",
      component: "torneos",
      url: "https://vants.cc/torneos",
    });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.data.action, "trigger");
      assert.equal(ok.data.severity, "critical");
      assert.equal(ok.data.url, "https://vants.cc/torneos");
    }

    const badAction = validatePagerDutyEventInput({ action: "delete", summary: "test" });
    assert.equal(badAction.ok, false);

    const badUrl = validatePagerDutyEventInput({
      action: "trigger",
      summary: "Alerta con URL insegura",
      url: "javascript:alert(1)",
    });
    assert.equal(badUrl.ok, false);

    const missingDedup = validatePagerDutyEventInput({ action: "resolve" });
    assert.equal(missingDedup.ok, false);
  });

  it("skips cleanly without throwing when PAGERDUTY_ROUTING_KEY is unset", async () => {
    const prevKey = process.env.PAGERDUTY_ROUTING_KEY;
    const prevChangeKey = process.env.PAGERDUTY_CHANGE_ROUTING_KEY;
    delete process.env.PAGERDUTY_ROUTING_KEY;
    delete process.env.PAGERDUTY_CHANGE_ROUTING_KEY;
    try {
      const status = getPagerDutyStatus();
      assert.equal(status.configured, false);
      assert.equal(status.changeEventsConfigured, false);

      const res1 = await sendPagerDutyEvent({ action: "trigger", summary: "Prueba sin clave" });
      assert.equal(res1.sent, false);
      assert.equal(res1.skipped, true);

      const res2 = await sendPagerDutyChangeEvent({ summary: "Deploy sin clave" });
      assert.equal(res2.sent, false);
      assert.equal(res2.skipped, true);
    } finally {
      if (prevKey !== undefined) process.env.PAGERDUTY_ROUTING_KEY = prevKey;
      if (prevChangeKey !== undefined) process.env.PAGERDUTY_CHANGE_ROUTING_KEY = prevChangeKey;
    }
  });

  it("dispatches valid Events API v2 payload when routing key is present in env", async () => {
    const prevKey = process.env.PAGERDUTY_ROUTING_KEY;
    process.env.PAGERDUTY_ROUTING_KEY = "test-routing-key-placeholder";
    let capturedUrl = "";
    let capturedBody: Record<string, any> = {};
    const mockFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedBody = JSON.parse(String(init?.body || "{}"));
      return new Response(JSON.stringify({ status: "success", dedup_key: "vants-test-1" }), {
        status: 202,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    try {
      const res = await sendPagerDutyEvent(
        {
          action: "trigger",
          severity: "warning",
          summary: "Latencia elevada en torneos",
          dedupKey: "vants-test-1",
          url: "https://vants.cc/torneos",
        },
        mockFetch,
      );
      assert.equal(res.sent, true);
      assert.equal(res.status, 202);
      assert.equal(capturedUrl, "https://events.pagerduty.com/v2/enqueue");
      assert.equal(capturedBody.routing_key, "test-routing-key-placeholder");
      assert.equal(capturedBody.event_action, "trigger");
      assert.equal(capturedBody.payload.severity, "warning");
    } finally {
      if (prevKey !== undefined) process.env.PAGERDUTY_ROUTING_KEY = prevKey;
      else delete process.env.PAGERDUTY_ROUTING_KEY;
    }
  });

  it("wires Cloudflare Worker and GitHub Actions workflows without hardcoding secrets", () => {
    const envExample = fs.readFileSync(path.join(ROOT, ".env.example"), "utf8");
    assert.match(envExample, /^PAGERDUTY_ROUTING_KEY=$/m);
    assert.match(envExample, /^PAGERDUTY_CHANGE_ROUTING_KEY=$/m);

    const workerIndex = fs.readFileSync(path.join(ROOT, "integraciones/src/index.js"), "utf8");
    assert.match(workerIndex, /alertarPagerDuty/);

    const webDeploy = fs.readFileSync(path.join(ROOT, ".github/workflows/web-deploy.yml"), "utf8");
    assert.match(webDeploy, /events\.pagerduty\.com\/v2\/change\/enqueue/);
    assert.match(webDeploy, /events\.pagerduty\.com\/v2\/enqueue/);

    const intDeploy = fs.readFileSync(
      path.join(ROOT, ".github/workflows/integraciones-deploy.yml"),
      "utf8",
    );
    assert.match(intDeploy, /events\.pagerduty\.com\/v2\/change\/enqueue/);
    assert.match(intDeploy, /events\.pagerduty\.com\/v2\/enqueue/);

    const pdChanges = fs.readFileSync(
      path.join(ROOT, ".github/workflows/pagerduty-changes.yml"),
      "utf8",
    );
    assert.match(pdChanges, /events\.pagerduty\.com\/v2\/change\/enqueue/);
    assert.match(pdChanges, /PAGERDUTY_CHANGE_ROUTING_KEY/);
  });

  it("verifies PagerDuty v3 HMAC signatures and relays formatted Discord embeds safely", async () => {
    const mod = await import("../integraciones/src/pagerduty.js");
    const secret = "test-pd-webhook-signing-secret";
    const discordUrl = "https://discord.com/api/webhooks/123456789012345678/AbCdEfGhIjKlMnOpQrStUvWxYz";

    assert.equal(mod.isValidDiscordWebhookUrl(discordUrl), true);
    assert.equal(mod.isValidDiscordWebhookUrl("https://evil.example/api/webhooks/1/abc"), false);
    assert.equal(mod.isValidDiscordWebhookUrl("http://127.0.0.1/api/webhooks/1/abc"), false);

    const payload = {
      event: {
        event_type: "incident.triggered",
        occurred_at: "2026-11-24T20:00:00Z",
        data: {
          number: 42,
          title: "Latencia crítica en vants.cc",
          urgency: "high",
          status: "triggered",
          service: { summary: "vants core" },
          html_url: "https://vants.pagerduty.com/incidents/Q12345",
        },
      },
    };
    const rawBody = JSON.stringify(payload);
    const validSig = await mod.computePagerDutyV1Signature(rawBody, secret);
    assert.equal(await mod.verifyPagerDutyV3Signature(rawBody, validSig, secret), true);
    assert.equal(
      await mod.verifyPagerDutyV3Signature(rawBody, `v1=${"0".repeat(64)},${validSig}`, secret),
      true,
    );
    assert.equal(await mod.verifyPagerDutyV3Signature(rawBody, `v1=${"a".repeat(64)}`, secret), false);

    const jsonHelper = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      });

    // Fail closed when webhook secret is missing
    const unconfiguredReq = new Request("https://int.vants.cc/pagerduty/discord", {
      method: "POST",
      body: rawBody,
    });
    const unconfiguredRes = await mod.handlePagerDutyDiscordWebhook(
      unconfiguredReq,
      {},
      { json: jsonHelper },
    );
    assert.equal(unconfiguredRes.status, 503);

    // Reject invalid signature with 401
    const forgedReq = new Request("https://int.vants.cc/pagerduty/discord", {
      method: "POST",
      headers: { "x-pagerduty-signature": `v1=${"f".repeat(64)}` },
      body: rawBody,
    });
    const forgedRes = await mod.handlePagerDutyDiscordWebhook(
      forgedReq,
      { PAGERDUTY_WEBHOOK_SECRET: secret, DISCORD_ALERTS_WEBHOOK_URL: discordUrl },
      { json: jsonHelper },
    );
    assert.equal(forgedRes.status, 401);

    // Forward valid signed request to Discord as rich embed
    let forwardedUrl = "";
    let forwardedBody: any = null;
    const mockFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      forwardedUrl = String(url);
      forwardedBody = JSON.parse(String(init?.body || "{}"));
      return new Response(null, { status: 204 });
    }) as typeof fetch;

    const validReq = new Request("https://int.vants.cc/pagerduty/discord", {
      method: "POST",
      headers: { "x-pagerduty-signature": validSig },
      body: rawBody,
    });
    const okRes = await mod.handlePagerDutyDiscordWebhook(
      validReq,
      { PAGERDUTY_WEBHOOK_SECRET: secret, DISCORD_ALERTS_WEBHOOK_URL: discordUrl },
      { json: jsonHelper },
      mockFetch,
    );
    assert.equal(okRes.status, 200);
    assert.equal(forwardedUrl, discordUrl);
    assert.equal(forwardedBody.username, "VANTS · PagerDuty");
    assert.match(forwardedBody.embeds[0].title, /#42 · Latencia crítica en vants\.cc/);
    assert.equal(forwardedBody.embeds[0].color, 0xe11d48);
  });
});
