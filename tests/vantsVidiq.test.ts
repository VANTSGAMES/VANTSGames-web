import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ejecutarVidiq, leerRpc, mapearVidiq, VIDIQ_MCP_URL } from "../integraciones/src/vidiq.js";
import { HERRAMIENTAS } from "../integraciones/src/control.js";

function fakeDb() {
  const kv = new Map<string, string>();
  return {
    kv,
    prepare(sql: string) {
      let b: any[] = [];
      const st = {
        bind(...x: any[]) { b = x; return st; },
        async first() {
          if (sql.includes("RETURNING")) { const v = String(Number(kv.get(b[0]) || 0) + 1); kv.set(b[0], v); return { valor: v }; }
          return kv.has(b[0]) ? { valor: kv.get(b[0]) } : null;
        },
        async run() { if (sql.startsWith("INSERT")) kv.set(b[0], b[1]); return {}; },
      };
      return st;
    },
  };
}

/** Servidor MCP simulado: sesión en initialize y respuestas SSE. */
function fakeMcp(registro: any[]) {
  return (async (url: string, init: any) => {
    assert.equal(url, VIDIQ_MCP_URL);
    assert.equal(init.headers.authorization, "Bearer vq");
    const body = JSON.parse(init.body);
    registro.push({ method: body.method, sesion: init.headers["mcp-session-id"], params: body.params });
    if (body.method === "initialize") return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { protocolVersion: "2025-06-18" } }), { headers: { "mcp-session-id": "s-1", "content-type": "application/json" } });
    if (body.method === "notifications/initialized") return new Response(null, { status: 202 });
    const sse = 'event: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"content":[{"type":"text","text":"FEIS VI: 1200 suscriptores"}]}}\n\n';
    return new Response(sse, { headers: { "content-type": "text/event-stream" } });
  }) as any;
}

describe("vidIQ (MCP) en VANTS Control", () => {
  it("expone sus herramientas al chat", () => {
    const n = HERRAMIENTAS.map((h: any) => h.function.name);
    for (const t of ["vidiq_canal", "vidiq_palabras_clave", "vidiq_tendencias"]) assert.ok(n.includes(t));
  });

  it("mapea argumentos a las herramientas oficiales de vidIQ", () => {
    assert.deepEqual(mapearVidiq("vidiq_canal", {})!.args.channelId, "@feispla");
    assert.equal(mapearVidiq("vidiq_canal", { canal: "bad handle!" })!.error, "canal_invalido");
    const r = mapearVidiq("vidiq_palabras_clave", { keyword: "valorant", modo: "rising" })!;
    assert.equal(r.tool, "vidiq_keyword_research");
    assert.equal(r.args.niche, "valorant");
    assert.equal(r.args.keyword, undefined);
    const t = mapearVidiq("vidiq_tendencias", { tema: "cs2", formato: "short" })!;
    assert.deepEqual([t.tool, t.args.videoFormat, t.args.videoTitleLanguage], ["vidiq_trending_videos", "short", "es"]);
    assert.equal(mapearVidiq("otra", {}), null);
  });

  it("lee JSON-RPC en JSON plano y en SSE", () => {
    assert.equal(leerRpc('{"jsonrpc":"2.0","id":2,"result":{}}', 2).id, 2);
    assert.equal(leerRpc('data: {"jsonrpc":"2.0","method":"x"}\n\ndata: {"jsonrpc":"2.0","id":2,"result":{"ok":1}}\n', 2).result.ok, 1);
  });

  it("hace el handshake MCP con sesión y devuelve el texto", async () => {
    const reg: any[] = [];
    const r: any = await ejecutarVidiq({ VIDIQ_MCP_TOKEN: "vq", DB: fakeDb() }, "vidiq_canal", {}, fakeMcp(reg));
    assert.match(r.resultado, /FEIS VI/);
    assert.deepEqual(reg.map((x) => x.method), ["initialize", "notifications/initialized", "tools/call"]);
    assert.equal(reg[2].sesion, "s-1");
    assert.equal(reg[2].params.name, "vidiq_channel_stats");
  });

  it("sin token no llama a la red y respeta el tope diario de créditos", async () => {
    let n = 0;
    const cuenta = (async () => { n++; return new Response("{}"); }) as any;
    assert.equal((await ejecutarVidiq({ DB: fakeDb() }, "vidiq_canal", {}, cuenta) as any).error, "falta_VIDIQ_MCP_TOKEN");
    const db = fakeDb();
    const env = { VIDIQ_MCP_TOKEN: "vq", DB: db, VIDIQ_DAILY_GLOBAL_CAP: "2" };
    const reg: any[] = [];
    await ejecutarVidiq(env, "vidiq_canal", {}, fakeMcp(reg));
    await ejecutarVidiq(env, "vidiq_canal", {}, fakeMcp(reg));
    const tercero: any = await ejecutarVidiq(env, "vidiq_canal", {}, cuenta);
    assert.equal(tercero.error, "vidiq_tope_diario");
    assert.equal(n, 0);
  });
});
