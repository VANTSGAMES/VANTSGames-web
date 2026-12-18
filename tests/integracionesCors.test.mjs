import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { cors } from "../integraciones/src/index.js";

const wranglerToml = fs.readFileSync(path.resolve("integraciones/wrangler.toml"), "utf8");
const siteOriginsMatch = wranglerToml.match(/^SITE_ORIGINS\s*=\s*"([^"]+)"/m);
const SITE_ORIGINS = siteOriginsMatch?.[1] || "";

test("integraciones/wrangler.toml incluye vants.prod.page y preview.vants.cc en SITE_ORIGINS", () => {
  const lista = SITE_ORIGINS.split(",").map((s) => s.trim());
  assert.ok(lista.includes("https://vants.cc"), "Falta https://vants.cc");
  assert.ok(lista.includes("https://www.vants.cc"), "Falta https://www.vants.cc");
  assert.ok(lista.includes("https://vants.prod.page"), "Falta https://vants.prod.page");
  assert.ok(lista.includes("https://preview.vants.cc"), "Falta https://preview.vants.cc");
});

test("cors() permite vants.prod.page, vants.cc y localhost/127.0.0.1 sin abrir orígenes ajenos", () => {
  const env = { SITE_ORIGINS };
  for (const origin of [
    "https://vants.cc",
    "https://www.vants.cc",
    "https://vants.prod.page",
    "https://preview.vants.cc",
    "http://localhost:5000",
    "http://127.0.0.1:5173",
  ]) {
    const req = new Request("https://int.vants.cc/ranking", { headers: { origin } });
    const h = cors(env, req);
    assert.equal(h["Access-Control-Allow-Origin"], origin, `Debe permitir ${origin}`);
    assert.equal(h.Vary, "Origin");
  }

  const ajeno = new Request("https://int.vants.cc/ranking", { headers: { origin: "https://malicioso.example" } });
  const hAjeno = cors(env, ajeno);
  assert.equal(hAjeno["Access-Control-Allow-Origin"], "https://vants.cc");
});
