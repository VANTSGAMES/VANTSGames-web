import test from "node:test";
import assert from "node:assert/strict";
import { parchear, parchearCsp, CSP_ANCLA, GTM, MARCA, MARCA_V2, MARCA_V3, ANCLA, bloque } from "../script/ci/parchear-rutas-unicas.mjs";

// Fragmento real del Worker `vants` en producción (08/12/2026), alrededor del ancla.
const REAL = `async function fetchWorker(request, env, ctx) {
    /* VANTS_DOWNLOADS_SPLIT_V1 */
    if (_vantsInt && __redir301.pathname === "/VANTSMovil.apk") {
      return _vantsInt.fetch(request);
    }

${ANCLA}
    const rInicial = await manejarRutasSeoYKick(request, env);
    if (rInicial) return rInicial;
    return new Response("web");
}`;

function cargar(codigo: string) {
  const f = new Function("_vantsInt", "__redir301", "manejarRutasSeoYKick", codigo + "\nreturn fetchWorker;");
  return (url: string, env: Record<string, unknown>, init?: RequestInit) =>
    f(null, new URL(url), async () => null)(new Request(url, init), env, {});
}

function servicio(nombre: string, vistos: Request[]) {
  return { fetch: async (r: Request) => { vistos.push(r); return new Response(nombre, { status: 302, headers: { location: "https://x" } }); } };
}

test("añade /int, /fn, /clipper, /bot, /ai y /lxic una sola vez", () => {
  const { codigo, cambios } = parchear(REAL);
  assert.equal(cambios, 6);
  assert.ok(codigo.includes(MARCA_V3));
  assert.ok(codigo.includes(MARCA));
  assert.ok(codigo.includes(MARCA_V2));
  assert.equal(parchear(codigo).cambios, 0, "segunda pasada no cambia nada");
});

test("cada ruta llega a su Worker con la ruta y la consulta correctas, sin seguir redirecciones", async () => {
  const fetchWorker = cargar(parchear(REAL).codigo);
  const vistos: Request[] = [];
  const env = { VANTS_INT: servicio("int", vistos), VANTS_FN: servicio("fn", vistos), VANTS_CLIPS: servicio("clips", vistos) };

  assert.equal(await (await fetchWorker("https://vants.cc/int/perfil/yo?x=1", env)).text(), "int");
  assert.equal(vistos.at(-1)!.url, "https://int.vants.cc/perfil/yo?x=1");
  assert.equal(vistos.at(-1)!.redirect, "manual");

  await fetchWorker("https://vants.cc/fn/linker/api/link/start", env, { method: "POST", body: "{}", headers: { authorization: "Bearer t" } });
  assert.equal(vistos.at(-1)!.url, "https://fn.vants.cc/fn/linker/api/link/start");
  assert.equal(vistos.at(-1)!.method, "POST");
  assert.equal(vistos.at(-1)!.headers.get("authorization"), "Bearer t");
  assert.equal(await vistos.at(-1)!.text(), "{}");

  await fetchWorker("https://vants.cc/clipper/v1/clips", env);
  assert.equal(vistos.at(-1)!.url, "https://clips.vants.cc/v1/clips");
});

test("las demás rutas y la web no cambian", async () => {
  const fetchWorker = cargar(parchear(REAL).codigo);
  const vistos: Request[] = [];
  const env = { VANTS_INT: servicio("int", vistos), VANTS_FN: servicio("fn", vistos), VANTS_CLIPS: servicio("clips", vistos) };
  for (const p of ["/", "/clips", "/clips/biblioteca", "/integraciones", "/fnx", "/api/tournaments"]) {
    assert.equal(await (await fetchWorker("https://vants.cc" + p, env)).text(), "web", p);
  }
  assert.equal(vistos.length, 0);
});

test("sin el binding, sigue como antes", async () => {
  const fetchWorker = cargar(parchear(REAL).codigo);
  assert.equal(await (await fetchWorker("https://vants.cc/int/salud", {})).text(), "web");
});

test("si el código base cambia, falla en vez de desplegar a medias", () => {
  assert.throws(() => parchear("const x = 1;"), /Código base inesperado/);
});

test("sobre el Worker vivo (que ya trae V1) añade solo V2 y V3: /bot, /ai y /lxic", async () => {
  const vivo = REAL.replace(ANCLA, bloque() + ANCLA);
  const { codigo, cambios } = parchear(vivo);
  assert.equal(cambios, 3);
  assert.equal(codigo.split(MARCA).length - 1, 1, "V1 no se repite");
  assert.equal(parchear(codigo).cambios, 0);

  const fetchWorker = cargar(codigo);
  const vistos: Request[] = [];
  const env = { VANTS_INT: servicio("int", vistos), VANTS_BOT: servicio("bot", vistos), VANTS_AI: servicio("ai", vistos) };

  await fetchWorker("https://vants.cc/bot/", env, { method: "POST", body: "{\"type\":1}", headers: { "x-signature-ed25519": "f" } });
  assert.equal(vistos.at(-1)!.url, "https://bot.vants.cc/");
  assert.equal(vistos.at(-1)!.headers.get("x-signature-ed25519"), "f");
  assert.equal(await vistos.at(-1)!.text(), "{\"type\":1}");

  await fetchWorker("https://vants.cc/bot/kick", env, { method: "POST", body: "x" });
  assert.equal(vistos.at(-1)!.url, "https://bot.vants.cc/kick");

  await fetchWorker("https://vants.cc/ai/assets/app.js", env);
  assert.equal(vistos.at(-1)!.url, "https://ai.vants.cc/ai/assets/app.js");

  const r = await fetchWorker("https://vants.cc/ai?x=1", env);
  assert.equal(r.status, 301);
  assert.equal(r.headers.get("location"), "https://vants.cc/ai/?x=1");

  await fetchWorker("https://vants.cc/int/salud", env);
  assert.equal(vistos.at(-1)!.url, "https://int.vants.cc/salud");

  for (const p of ["/aimbot", "/bots", "/apps"]) assert.equal(await (await fetchWorker("https://vants.cc" + p, env)).text(), "web", p);
});

test("/lxic va a Google tag gateway con la misma ruta, consulta, país-región e IP", async () => {
  const fetchWorker = cargar(parchear(REAL).codigo);
  const original = globalThis.fetch;
  const vistos: { url: string; init: RequestInit }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => { vistos.push({ url, init }); return new Response("ok"); }) as typeof fetch;
  try {
    const peticion = (url: string, init?: RequestInit) => {
      const r = new Request(url, init);
      Object.defineProperty(r, "cf", { value: { country: "VE", regionCode: "A" } });
      return r;
    };
    const f = new Function("_vantsInt", "__redir301", "manejarRutasSeoYKick", parchear(REAL).codigo + "\nreturn fetchWorker;");
    const correr = (url: string, init?: RequestInit) => f(null, new URL(url), async () => null)(peticion(url, init), {}, {});

    assert.equal(await (await correr("https://vants.cc/lxic/?id=GTM-MZPW89N2&l=dataLayer", { headers: { "CF-Connecting-IP": "1.2.3.4", "X-Forwarded-Country": "US" } })).text(), "ok");
    assert.equal(vistos.at(-1)!.url, "https://gtm-mzpw89n2.fps.goog/lxic/?id=GTM-MZPW89N2&l=dataLayer");
    const h = vistos.at(-1)!.init.headers as Headers;
    assert.equal(h.get("x-forwarded-countryregion"), "VE-A");
    assert.equal(h.get("x-forwarded-for"), "1.2.3.4");
    assert.equal(h.get("x-forwarded-country"), null, "no se fía del país que manda el cliente");
    assert.equal(vistos.at(-1)!.init.redirect, "manual");

    await correr("https://vants.cc/lxic");
    assert.equal(vistos.at(-1)!.url, "https://gtm-mzpw89n2.fps.goog/lxic/");

    await correr("https://vants.cc/lxic/g/collect?v=2", { method: "POST", body: "x" });
    assert.equal(vistos.at(-1)!.init.method, "POST");

    const antes = vistos.length;
    assert.equal(await (await fetchWorker("https://vants.cc/lxicx", {})).text(), "web");
    assert.equal(vistos.length, antes);
  } finally {
    globalThis.fetch = original;
  }
});

test("la CSP permite Google Tag Manager una sola vez y falla si no encuentra la CSP", () => {
  const csp = `const H = { "Content-Security-Policy": "default-src 'self'; ${CSP_ANCLA} https://cdn.auth0.com; img-src 'self'" };`;
  const { codigo, cambios } = parchearCsp(csp);
  assert.equal(cambios, 1);
  assert.ok(codigo.includes(CSP_ANCLA + " " + GTM + " https://cdn.auth0.com"));
  assert.ok(codigo.includes("https://analytics.ahrefs.com https://unpkg.com"), "la comprobación del despliegue sigue encontrando su texto");
  assert.equal(parchearCsp(codigo).cambios, 0);
  assert.throws(() => parchearCsp("const x = 1;"), /CSP inesperada/);
});
