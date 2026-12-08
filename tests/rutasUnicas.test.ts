import test from "node:test";
import assert from "node:assert/strict";
import { parchear, MARCA, ANCLA } from "../script/ci/parchear-rutas-unicas.mjs";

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

test("añade /int, /fn y /clipper una sola vez", () => {
  const { codigo, cambios } = parchear(REAL);
  assert.equal(cambios, 3);
  assert.ok(codigo.includes(MARCA));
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
