import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  clavesConectores,
  ejecutarAccionConector,
  ejecutarConector,
  metricasPlataforma,
  validarPropuestaConector,
  HERRAMIENTAS_CONECTORES,
} from "../integraciones/src/conectores.js";
import { ejecutarHerramienta, HERRAMIENTAS, validarPropuesta } from "../integraciones/src/control.js";

/** D1 mínimo: responde según el SQL y registra las escrituras. */
function fakeDb(responder: (sql: string, binds: unknown[]) => any) {
  const escritos: { sql: string; binds: unknown[] }[] = [];
  return {
    escritos,
    prepare(sql: string) {
      let binds: unknown[] = [];
      const st = {
        bind(...b: unknown[]) { binds = b; return st; },
        async first() { return responder(sql, binds); },
        async all() { return { results: responder(sql, binds) || [] }; },
        async run() { escritos.push({ sql, binds }); return { success: true }; },
      };
      return st;
    },
  };
}
const resp = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("Conectores de VANTS Control", () => {
  it("todas las herramientas tienen nombre único y están registradas en el chat", () => {
    const nombres = HERRAMIENTAS.map((h: any) => h.function.name);
    assert.equal(new Set(nombres).size, nombres.length);
    for (const h of HERRAMIENTAS_CONECTORES) assert.ok(nombres.includes(h.function.name));
  });

  it("indica qué conectores están activos sin exponer valores", () => {
    const c = clavesConectores({ DB: {}, FACEIT_API_KEY: "x", RESEND_API_KEY: "y" });
    assert.deepEqual(c, { d1: true, faceit: true, igdb: false, resend: true, discord_bot: false, cloudflare: false, pagerduty_api: false, youtube: false, vidiq: false });
    assert.ok(!JSON.stringify(c).includes("x"));
  });

  it("métricas de D1 toleran tablas ausentes", async () => {
    const db = fakeDb((sql) => { if (sql.includes("integ_clips")) throw new Error("no such table"); return { n: 3 }; });
    const m = await metricasPlataforma({ DB: db });
    assert.equal(m.jugadores, 3);
    assert.equal(m.clips, null);
  });

  it("ranking limita el tamaño y numera puestos", async () => {
    let limite: unknown;
    const db = fakeDb((_sql, b) => { limite = b[0]; return [{ nick: "a", elo: 2000 }, { nick: "b", elo: 1900 }]; });
    const r: any = await ejecutarConector({ DB: db }, "ranking_faceit", { limite: 500 });
    assert.equal(limite, 25);
    assert.deepEqual(r.top.map((x: any) => x.puesto), [1, 2]);
  });

  it("los conectores sin clave devuelven falta_X sin llamar a la red", async () => {
    let llamadas = 0;
    const f = (async () => { llamadas++; return resp({}); }) as any;
    for (const [nombre, error] of [["cloudflare_despliegues", "falta_CLOUDFLARE_API_TOKEN"], ["youtube_canal", "falta_YOUTUBE_API_KEY"], ["pagerduty_incidentes", "falta_PAGERDUTY_API_KEY"], ["discord_servidores", "falta_DISCORD_BOT_TOKEN"], ["resend_correos", "falta_RESEND_API_KEY"]]) {
      const r: any = await ejecutarConector({}, nombre, {}, f);
      assert.equal(r.error, error);
    }
    assert.equal(llamadas, 0);
  });

  it("Discord y Cloudflare usan sus cabeceras de autenticación", async () => {
    const vistos: Record<string, string> = {};
    const f = (async (url: string, init: any) => {
      vistos[new URL(url).host] = init.headers.authorization;
      if (url.includes("discord.com")) return resp([{ name: "VANTS", approximate_member_count: 120, approximate_presence_count: 30 }]);
      return resp({ result: { deployments: [{ created_on: "2026-12-01T00:00:00Z", source: "wrangler" }] } });
    }) as any;
    const d: any = await ejecutarConector({ DISCORD_BOT_TOKEN: "bot" }, "discord_servidores", {}, f);
    assert.equal(d.servidores[0].miembros, 120);
    const c: any = await ejecutarConector({ CLOUDFLARE_API_TOKEN: "cf" }, "cloudflare_despliegues", {}, f);
    assert.ok(c.workers.every((w: any) => w.fecha));
    assert.equal(vistos["discord.com"], "Bot bot");
    assert.equal(vistos["api.cloudflare.com"], "Bearer cf");
  });

  it("valida propuestas de notificación, evento y correo", () => {
    assert.equal(validarPropuestaConector("notificacion", { titulo: "Hola", url: "javascript:alert(1)" })!.datos.url, null);
    assert.equal(validarPropuestaConector("evento", { titulo: "Copa", empieza: "no-fecha" })!.ok, false);
    assert.equal(validarPropuestaConector("evento", { titulo: "Copa", empieza: "2026-12-06T20:00:00Z", termina: "2026-12-06T18:00:00Z" })!.error, "fechas_invertidas");
    assert.equal(validarPropuestaConector("email", { para: "no-es-correo", asunto: "Hola", mensaje: "Mensaje" })!.ok, false);
    assert.equal(validarPropuesta({}, "evento", { titulo: "Copa VANTS", empieza: "2026-12-06T20:00:00Z" }).ok, true);
  });

  it("proponer_evento solo encola; la acción confirmada escribe en D1", async () => {
    const propuestas: any[] = [];
    const db = fakeDb(() => null);
    const r: any = await ejecutarHerramienta({ DB: db }, "proponer_evento", { titulo: "Copa VALORANT", empieza: "2026-12-06T20:00:00Z", juego: "valorant" }, propuestas);
    assert.equal(r.pendiente_de_confirmacion, true);
    assert.equal(db.escritos.length, 0);
    const v = validarPropuestaConector(propuestas[0].tipo, propuestas[0].datos)!;
    const hecho: any = await ejecutarAccionConector({ DB: db }, v);
    assert.equal(hecho.ok, true);
    assert.match(db.escritos[0].sql, /INSERT INTO integ_eventos/);
    assert.equal(db.escritos[0].binds[6], "2026-12-06 20:00:00");
  });

  it("solo envía correos a destinatarios permitidos (por defecto @vants.cc)", () => {
    const base = { asunto: "Hola equipo", mensaje: "Mensaje de prueba" };
    assert.equal(validarPropuestaConector("email", { ...base, para: "atacante@evil.com" }, {})!.error, "destinatario_no_permitido");
    assert.equal(validarPropuestaConector("email", { ...base, para: "contacto@vants.cc" }, {})!.ok, true);
    assert.equal(validarPropuestaConector("email", { ...base, para: "x@vants.cc.evil.com" }, {})!.ok, false);
    assert.equal(validarPropuestaConector("email", { ...base, para: "socio@gmail.com" }, { CONTROL_EMAIL_DESTINOS: "@vants.cc,socio@gmail.com" })!.ok, true);
    assert.equal(validarPropuesta({}, "email", { ...base, para: "otro@gmail.com" }).ok, false);
  });

  it("la notificación confirmada va a la campana global (auth0_sub NULL)", async () => {
    const db = fakeDb(() => null);
    await ejecutarAccionConector({ DB: db }, validarPropuestaConector("notificacion", { titulo: "Mantenimiento", url: "/comunidad" })!);
    assert.match(db.escritos[0].sql, /VALUES \(NULL/);
    assert.equal(db.escritos[0].binds[3], "/comunidad");
  });
});
