import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_FN_ORIGIN,
  DEFAULT_GCP_PROJECT_ID,
  DEFAULT_GCP_PROJECT_NUMBER,
  DEFAULT_GOOGLE_OAUTH_CLIENT_ID,
  DEFAULT_INT_ORIGIN,
  DEFAULT_SITE_URL,
  resolveCommunityApiUrl,
  resolveGcpProjectId,
  resolveGoogleOAuthClientId,
  resolveIntegrationsOrigin,
  resolveProApiUrl,
} from "../client/src/lib/gcpConfig";

test("GCP project defaults point to semiotic-ion-508913-r1 and project number 238603325169", () => {
  assert.equal(DEFAULT_GCP_PROJECT_ID, "semiotic-ion-508913-r1");
  assert.equal(DEFAULT_GCP_PROJECT_NUMBER, "238603325169");
  assert.ok(DEFAULT_GOOGLE_OAUTH_CLIENT_ID.startsWith("238603325169-"));
  assert.equal(resolveGcpProjectId(undefined), "semiotic-ion-508913-r1");
  assert.equal(resolveGcpProjectId("   "), "semiotic-ion-508913-r1");
  assert.equal(resolveGoogleOAuthClientId(""), DEFAULT_GOOGLE_OAUTH_CLIENT_ID);
  assert.notEqual(DEFAULT_GCP_PROJECT_ID, "gen-lang-client-0825603513");
});

test("Cloudflare Workers origins default to official vants.cc subdomains", () => {
  assert.equal(DEFAULT_SITE_URL, "https://vants.cc");
  assert.equal(DEFAULT_INT_ORIGIN, "https://int.vants.cc");
  assert.equal(DEFAULT_FN_ORIGIN, "https://fn.vants.cc");
  assert.equal(resolveIntegrationsOrigin("https://int.vants.cc///"), "https://int.vants.cc");
  assert.equal(resolveIntegrationsOrigin(undefined), "https://int.vants.cc");
});

test("resolveProApiUrl routes to int.vants.cc in production and stays relative in dev", () => {
  assert.equal(resolveProApiUrl("/api/pro/me", true), "https://int.vants.cc/pro/me");
  assert.equal(
    resolveProApiUrl("/api/pro/notes", true, "https://int.vants.cc/"),
    "https://int.vants.cc/pro/notes",
  );
  assert.equal(resolveProApiUrl("/api/pro/me", false), "/api/pro/me");
  assert.equal(resolveProApiUrl("/api/other", true), "/api/other");
});

test("resolveCommunityApiUrl routes all 5 community phases to int.vants.cc in production", () => {
  const routes = [
    "/api/community/lfg?game=valorant",
    "/api/community/forum",
    "/api/community/missions",
    "/api/community/voting",
    "/api/community/polls/poll-1/vote",
    "/api/community/pickem/m1/predict",
    "/api/community/events",
  ];
  for (const r of routes) {
    assert.equal(resolveCommunityApiUrl(r, true), `https://int.vants.cc${r.slice(4)}`);
    assert.equal(resolveCommunityApiUrl(r, false), r);
  }
  assert.equal(resolveCommunityApiUrl("/api/runtime/config", true), "/api/runtime/config");
});
