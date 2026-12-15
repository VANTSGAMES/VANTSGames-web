// Inicio de sesión con Steam OpenID 2.0 en VANTS Identity (/auth/steam/start y /auth/steam/callback).
import { test } from "node:test";
import assert from "node:assert/strict";
import { rutasAuth } from "../integraciones/src/auth.js";
import { buildSteamStartUrl, formatVantsAuthError } from "../client/src/lib/vantsIdentity.ts";

async function claveJwk() {
  const k = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  );
  return JSON.stringify({ ...(await crypto.subtle.exportKey("jwk", k.privateKey)), kid: "test" });
}

function dbFalsa({ vinculo = null } = {}) {
  const log = [];
  const stmt = (sql) => {
    const s = {
      args: [],
      bind(...a) { s.args = a; return s; },
      async first() {
        log.push({ sql, args: s.args });
        if (/FROM vants_links/.test(sql)) return vinculo;
        return null;
      },
      async run() { log.push({ sql, args: s.args }); return { success: true }; },
      async all() { log.push({ sql, args: s.args }); return { results: [] }; },
    };
    return s;
  };
  return { log, prepare: stmt, batch: async (l) => Promise.all(l.map((x) => x.run())), exec: async () => ({}) };
}

const H = { json: (b, st = 200) => new Response(JSON.stringify(b), { status: st, headers: { "content-type": "application/json" } }) };

async function llamar(env, ruta, { cookie } = {}) {
  const url = new URL("https://vants.cc" + ruta);
  const req = new Request(url, { headers: cookie ? { cookie } : {} });
  return rutasAuth(req, env, url, url.pathname, "GET", H);
}

async function envBase(db) {
  return { DB: db, SITE_URL: "https://vants.cc", VANTS_AUTH_PRIVATE_JWK: await claveJwk() };
}

function cookieDe(res, nombre) {
  const all = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get("set-cookie")];
  const c = all.find((x) => x && x.startsWith(nombre + "="));
  return c ? c.split(";")[0] : null;
}

test("start redirige a Steam OpenID 2.0 con state firmado y return_to de vants.cc", async () => {
  const res = await llamar(await envBase(dbFalsa()), "/auth/steam/start?returnTo=/torneos");
  assert.equal(res.status, 302);
  const loc = new URL(res.headers.get("location"));
  assert.equal(loc.origin + loc.pathname, "https://steamcommunity.com/openid/login");
  assert.equal(loc.searchParams.get("openid.mode"), "checkid_setup");
  assert.equal(loc.searchParams.get("openid.realm"), "https://vants.cc/");
  const ret = new URL(loc.searchParams.get("openid.return_to"));
  assert.equal(ret.origin + ret.pathname, "https://vants.cc/auth/steam/callback");
  assert.ok(ret.searchParams.get("state"));
  assert.ok(cookieDe(res, "vants_oidc"));
});

async function flujoSteam(db, { steamId = "76561198012345678", valid = true, xml = "<profile><steamID><![CDATA[FeissSteam]]></steamID><avatarFull><![CDATA[https://avatars.steamstatic.com/abc.jpg]]></avatarFull></profile>" } = {}) {
  const env = await envBase(db);
  const ini = await llamar(env, "/auth/steam/start?returnTo=/torneos");
  const retUrl = new URL(new URL(ini.headers.get("location")).searchParams.get("openid.return_to"));
  const state = retUrl.searchParams.get("state");
  const cookie = cookieDe(ini, "vants_oidc");
  const fetchReal = globalThis.fetch;
  globalThis.fetch = async (u, init) => {
    const s = String(u);
    if (s === "https://steamcommunity.com/openid/login" && init?.method === "POST") {
      return new Response(`ns:http://specs.openid.net/auth/2.0\nis_valid:${valid ? "true" : "false"}\n`, { status: 200 });
    }
    if (s.includes("steamcommunity.com/profiles/")) {
      return new Response(xml, { status: 200 });
    }
    throw new Error("fetch inesperado " + s);
  };
  try {
    const qs = new URLSearchParams({
      state,
      "openid.ns": "http://specs.openid.net/auth/2.0",
      "openid.mode": "id_res",
      "openid.claimed_id": `https://steamcommunity.com/openid/id/${steamId}`,
      "openid.sig": "firma-test",
    });
    return await llamar(env, `/auth/steam/callback?${qs.toString()}`, { cookie });
  } finally {
    globalThis.fetch = fetchReal;
  }
}

test("callback de Steam crea sesión, sincroniza vants_links y vuelve a returnTo", async () => {
  const db = dbFalsa();
  const res = await flujoSteam(db);
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), "https://vants.cc/torneos");
  assert.ok(cookieDe(res, "vants_rt"));
  const alta = db.log.find((l) => /INSERT INTO integ_auth_identities/.test(l.sql));
  assert.equal(alta.args[0], "steam");
  assert.equal(alta.args[1], "76561198012345678");
  assert.equal(alta.args[4], "FeissSteam");
});

test("un Steam ya vinculado entra en la misma cuenta de VANTS", async () => {
  const db = dbFalsa({ vinculo: { auth0_sub: "google-oauth2|888" } });
  await flujoSteam(db);
  const alta = db.log.find((l) => /INSERT INTO integ_auth_identities/.test(l.sql));
  assert.equal(alta.args[2], "google-oauth2|888");
});

test("callback de Steam rechaza firma inválida y cancelación", async () => {
  const db = dbFalsa();
  const res = await flujoSteam(db, { valid: false });
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), "https://vants.cc/entrar?auth_error=steam_no_verificado");

  const env = await envBase(db);
  const cancelRes = await llamar(env, "/auth/steam/callback?openid.mode=cancel");
  assert.equal(cancelRes.status, 302);
  assert.equal(cancelRes.headers.get("location"), "https://vants.cc/entrar?auth_error=steam_cancelado");
});

test("cliente: buildSteamStartUrl y mensajes de error de Steam", () => {
  assert.equal(buildSteamStartUrl("/torneos"), "/auth/steam/start?returnTo=%2Ftorneos");
  assert.equal(buildSteamStartUrl("/entrar"), "/auth/steam/start?returnTo=%2Fperfil");
  assert.match(formatVantsAuthError("steam_cancelado") || "", /Steam/i);
  assert.match(formatVantsAuthError("steam_no_verificado") || "", /Steam/i);
});
