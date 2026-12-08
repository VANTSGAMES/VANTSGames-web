// Inicio de sesión con Discord en VANTS Identity (/auth/discord/start y /auth/discord/callback).
import { test } from "node:test";
import assert from "node:assert/strict";
import { rutasAuth } from "../integraciones/src/auth.js";
import { buildDiscordStartUrl, formatVantsAuthError } from "../client/src/lib/vantsIdentity.ts";

async function claveJwk() {
  const k = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  );
  return JSON.stringify({ ...(await crypto.subtle.exportKey("jwk", k.privateKey)), kid: "test" });
}

function dbFalsa({ vinculo = null, correo = null } = {}) {
  const log = [];
  const stmt = (sql) => {
    const s = {
      args: [],
      bind(...a) { s.args = a; return s; },
      async first() {
        log.push({ sql, args: s.args });
        if (/FROM vants_links/.test(sql)) return vinculo;
        if (/FROM integ_email_sub/.test(sql)) return correo;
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
  return { DB: db, SITE_URL: "https://vants.cc", DISCORD_CLIENT_ID: "123", DISCORD_CLIENT_SECRET: "s", VANTS_AUTH_PRIVATE_JWK: await claveJwk() };
}

function cookieDe(res, nombre) {
  const all = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get("set-cookie")];
  const c = all.find((x) => x && x.startsWith(nombre + "="));
  return c ? c.split(";")[0] : null;
}

test("sin claves de Discord, /auth/discord/start vuelve a /entrar con aviso", async () => {
  const res = await llamar({ DB: dbFalsa() }, "/auth/discord/start?returnTo=/perfil");
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), "https://vants.cc/entrar?auth_error=discord_no_configurado");
});

test("start redirige a Discord con state firmado y la URL de vuelta de vants.cc", async () => {
  const res = await llamar(await envBase(dbFalsa()), "/auth/discord/start?returnTo=/torneos");
  assert.equal(res.status, 302);
  const loc = new URL(res.headers.get("location"));
  assert.equal(loc.origin + loc.pathname, "https://discord.com/oauth2/authorize");
  assert.equal(loc.searchParams.get("redirect_uri"), "https://vants.cc/auth/discord/callback");
  assert.equal(loc.searchParams.get("scope"), "identify email");
  assert.ok(loc.searchParams.get("state"));
  assert.ok(cookieDe(res, "vants_oidc"));
});

async function flujoCompleto(db, usuario) {
  const env = await envBase(db);
  const ini = await llamar(env, "/auth/discord/start?returnTo=/torneos");
  const state = new URL(ini.headers.get("location")).searchParams.get("state");
  const cookie = cookieDe(ini, "vants_oidc");
  const fetchReal = globalThis.fetch;
  globalThis.fetch = async (u) => {
    const s = String(u);
    if (s === "https://discord.com/api/oauth2/token") return new Response(JSON.stringify({ access_token: "tok" }), { status: 200 });
    if (s === "https://discord.com/api/users/@me") return new Response(JSON.stringify(usuario), { status: 200 });
    throw new Error("fetch inesperado " + s);
  };
  try {
    return await llamar(env, `/auth/discord/callback?code=abc&state=${encodeURIComponent(state)}`, { cookie });
  } finally {
    globalThis.fetch = fetchReal;
  }
}

test("callback crea sesión y vuelve a la página pedida", async () => {
  const db = dbFalsa();
  const res = await flujoCompleto(db, { id: "111122223333444455", username: "jugador", global_name: "Jugador", email: "a@b.cc", verified: true, avatar: "abc123" });
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), "https://vants.cc/torneos");
  assert.ok(cookieDe(res, "vants_rt"));
  const alta = db.log.find((l) => /INSERT INTO integ_auth_identities/.test(l.sql));
  assert.equal(alta.args[0], "discord");
  assert.equal(alta.args[1], "111122223333444455");
  assert.match(alta.args[2], /^vants\|/);
});

test("un Discord ya vinculado entra en la cuenta de VANTS de ese vínculo", async () => {
  const db = dbFalsa({ vinculo: { auth0_sub: "google-oauth2|999" } });
  await flujoCompleto(db, { id: "111122223333444455", username: "jugador", verified: false });
  const alta = db.log.find((l) => /INSERT INTO integ_auth_identities/.test(l.sql));
  assert.equal(alta.args[2], "google-oauth2|999");
});

test("un correo sin verificar en Discord no une cuentas", async () => {
  const db = dbFalsa({ correo: { auth0_sub: "google-oauth2|ajeno" } });
  await flujoCompleto(db, { id: "111122223333444455", username: "x", email: "victima@b.cc", verified: false });
  assert.equal(db.log.some((l) => /FROM integ_email_sub/.test(l.sql)), false);
  const alta = db.log.find((l) => /INSERT INTO integ_auth_identities/.test(l.sql));
  assert.match(alta.args[2], /^vants\|/);
  assert.equal(alta.args[3], null);
});

test("callback rechaza un state que no coincide", async () => {
  const env = await envBase(dbFalsa());
  const ini = await llamar(env, "/auth/discord/start");
  const res = await llamar(env, "/auth/discord/callback?code=abc&state=otro", { cookie: cookieDe(ini, "vants_oidc") });
  assert.equal(res.headers.get("location"), "https://vants.cc/entrar?auth_error=estado_mismatch");
});

test("cliente: URL de inicio y mensajes de error de Discord", () => {
  assert.equal(buildDiscordStartUrl("/perfil"), "/auth/discord/start?returnTo=%2Fperfil");
  assert.equal(buildDiscordStartUrl("//malo.com"), "/auth/discord/start?returnTo=%2Fperfil");
  assert.match(formatVantsAuthError("discord_cancelado") || "", /Discord/);
  assert.match(formatVantsAuthError("intercambio_discord") || "", /Discord/);
});
