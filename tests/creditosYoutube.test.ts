import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calcularBono, costeAccion, reclamarBono, gastarCreditos, reembolsarCreditos, PLAN_CREDITOS } from "../integraciones/src/creditos.js";
import { cifrar, descifrar, normalizarMetadatos, extraerJson, urlConsentimiento, completarCallback, subirClip, optimizarClip, SCOPES_YOUTUBE } from "../integraciones/src/youtube.js";
import { descuentosPlan, textoRenovacion, textoMotivo, claveBonoLocal } from "../client/src/lib/creditos";

/** D1 en memoria con lo justo para estas tablas (SQL interpretado por patrones). */
function memDb() {
  const creditos = new Map<string, { saldo: number; ultimo_bono: string | null; racha: number }>();
  const movs: any[] = [];
  const yt = new Map<string, any>();
  const subidas: any[] = [];
  const clips = new Map<string, any>([["clip0001", { id: "clip0001", auth0_sub: "u1", titulo: "Ace con Jett", juego: "valorant" }]]);
  const db = {
    creditos, movs, yt, subidas,
    prepare(sql: string) {
      let b: any[] = [];
      const st: any = {
        bind(...x: any[]) { b = x; return st; },
        async first() {
          if (sql.includes("RETURNING valor")) return { valor: "1" }; // contador de vidIQ
          if (sql.includes("FROM players")) return null; // nadie es owner
          if (sql.includes("FROM vants_links")) return null;
          if (sql.includes("FROM entitlements")) return null;
          if (sql.startsWith("SELECT saldo, ultimo_bono, racha FROM integ_creditos")) return creditos.get(b[0]) || null;
          if (sql.startsWith("SELECT saldo FROM integ_creditos")) { const c = creditos.get(b[0]); return c ? { saldo: c.saldo } : null; }
          if (sql.includes("FROM integ_clips")) return clips.get(b[0]) || null;
          if (sql.includes("SELECT refresh_cifrado FROM integ_youtube")) return yt.get(b[0]) || null;
          if (sql.includes("COUNT(*) AS n FROM integ_youtube_subidas")) return { n: subidas.filter((s) => s.sub === b[0] && s.estado === "publicado").length };
          return null;
        },
        async all() { return { results: [] }; },
        async run() {
          let changes = 0;
          if (sql.startsWith("INSERT INTO integ_creditos (")) { if (!creditos.has(b[0])) { creditos.set(b[0], { saldo: 0, ultimo_bono: null, racha: 0 }); changes = 1; } }
          else if (sql.startsWith("UPDATE integ_creditos SET saldo = MIN")) {
            const [tope, bono, hoy, racha, sub, hoy2] = b; const c = creditos.get(sub)!;
            if (c.ultimo_bono !== hoy2) { c.saldo = Math.min(tope, c.saldo + bono); c.ultimo_bono = hoy; c.racha = racha; changes = 1; }
          } else if (sql.startsWith("UPDATE integ_creditos SET saldo = saldo - ?")) {
            const [coste, sub, min] = b; const c = creditos.get(sub)!; if (c.saldo >= min) { c.saldo -= coste; changes = 1; }
          } else if (sql.startsWith("UPDATE integ_creditos SET saldo = saldo + ?")) { creditos.get(b[1])!.saldo += b[0]; changes = 1; }
          else if (sql.startsWith("INSERT INTO integ_creditos_mov")) movs.push({ sub: b[0], delta: b[1], motivo: b[2] });
          else if (sql.startsWith("INSERT INTO integ_youtube (")) yt.set(b[0], { canal_id: b[1], canal_titulo: b[2], refresh_cifrado: b[3] });
          else if (sql.startsWith("INSERT INTO integ_youtube_subidas")) subidas.push({ sub: b[1], clip: b[2], video: sql.includes("'publicado'") ? b[3] : null, estado: sql.includes("'publicado'") ? "publicado" : "error" });
          else if (sql.startsWith("INSERT INTO integ_estado")) return { meta: { changes: 1 } };
          return { meta: { changes } };
        },
      };
      return st;
    },
  };
  return db;
}

function kv(contenido: Uint8Array) {
  const m = new Map<string, any>([["m:clip0001", { mime: "video/mp4", size: contenido.length, partes: 1, dur: 30 }], ["v:clip0001:0", contenido.buffer]]);
  return { async get(k: string, o?: any) { const v = m.get(k); return o && (o.type === "json" || o === "json") ? v : v; } };
}

const JWK = JSON.stringify({ kty: "RSA", n: "x" });
const baseEnv = (extra: any = {}) => ({ DB: memDb(), GOOGLE_OAUTH_CLIENT_ID: "cid", GOOGLE_OAUTH_CLIENT_SECRET: "csec", VANTS_AUTH_PRIVATE_JWK: JWK, SITE_URL: "https://vants.cc", ...extra });
const resp = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

describe("Créditos", () => {
  it("el bono crece con la racha y respeta el tope del plan", () => {
    const d = new Date("2026-12-02T10:00:00Z");
    const a = calcularBono({ plan: "gratis", ultimoBono: null, racha: 0, saldo: 0 }, d);
    assert.deepEqual([a.bono, a.racha], [10, 1]);
    const b = calcularBono({ plan: "pro", ultimoBono: "2026-12-01", racha: 3, saldo: 0 }, d);
    assert.deepEqual([b.bono, b.racha], [20 + 6, 4]);
    const c = calcularBono({ plan: "pro", ultimoBono: "2026-12-01", racha: 30, saldo: 0 }, d);
    assert.equal(c.bono, 20 + 12, "la racha extra se limita a +12");
    assert.equal(calcularBono({ plan: "gratis", ultimoBono: "2026-11-28", racha: 9, saldo: 0 }, d).racha, 1, "saltarse un día reinicia la racha");
    assert.equal(calcularBono({ plan: "gratis", ultimoBono: "2026-12-02", racha: 1, saldo: 0 }, d).concedido, false);
    assert.equal(calcularBono({ plan: "gratis", ultimoBono: null, racha: 0, saldo: 95 }, d).saldo, PLAN_CREDITOS.gratis.tope);
  });

  it("los costes aplican el descuento del plan y el owner no paga", () => {
    assert.equal(costeAccion("gratis", "subir_youtube"), 12);
    assert.equal(costeAccion("creator", "subir_youtube"), 9);
    assert.equal(costeAccion("socio", "transcribir"), 2);
    assert.equal(costeAccion("pro", "optimizar_vidiq", true), 0);
    assert.throws(() => costeAccion("pro", "otra"));
  });

  it("el bono diario solo se concede una vez por día aunque lleguen dos peticiones", async () => {
    const env = baseEnv();
    const d = new Date("2026-12-02T10:00:00Z");
    const [x, y] = await Promise.all([reclamarBono(env, "u1", "gratis", d), reclamarBono(env, "u1", "gratis", d)]);
    assert.equal([x, y].filter((r) => r.concedido).length, 1);
    assert.equal(env.DB.creditos.get("u1")!.saldo, 10);
    assert.equal(env.DB.movs.length, 1);
  });

  it("gastar exige saldo y el reembolso lo devuelve", async () => {
    const env = baseEnv();
    env.DB.creditos.set("u1", { saldo: 10, ultimo_bono: null, racha: 0 });
    const ko = await gastarCreditos(env, "u1", "subir_youtube");
    assert.deepEqual([ko.ok, ko.error], [false, "creditos_insuficientes"]);
    const ok = await gastarCreditos(env, "u1", "optimizar_vidiq");
    assert.deepEqual([ok.ok, ok.coste, env.DB.creditos.get("u1")!.saldo], [true, 8, 2]);
    await reembolsarCreditos(env, "u1", ok, "optimizar_vidiq");
    assert.equal(env.DB.creditos.get("u1")!.saldo, 10);
  });
});

describe("YouTube: OAuth, metadatos y subida", () => {
  it("cifra el refresh token (AES-GCM) y lo recupera", async () => {
    const env = baseEnv();
    const c = await cifrar(env, "1//refresh-token");
    assert.ok(!c.includes("refresh"));
    assert.equal(await descifrar(env, c), "1//refresh-token");
    await assert.rejects(() => descifrar({ ...env, VANTS_AUTH_PRIVATE_JWK: "otra" }, c));
  });

  it("la URL de consentimiento pide solo subida + lectura, offline y con estado firmado", async () => {
    const u = new URL(await urlConsentimiento(baseEnv(), "u1"));
    assert.equal(u.searchParams.get("scope"), SCOPES_YOUTUBE.join(" "));
    assert.equal(u.searchParams.get("access_type"), "offline");
    assert.equal(u.searchParams.get("redirect_uri"), "https://int.vants.cc/youtube/callback");
    assert.ok((u.searchParams.get("state") || "").includes("."));
  });

  it("el callback rechaza estados falsos y guarda el canal con token cifrado", async () => {
    const env = baseEnv();
    const malo = await completarCallback(env, new URL("https://int.vants.cc/youtube/callback?code=x&state=falso.firma"));
    assert.match(malo.headers.get("location")!, /youtube=error/);
    const state = new URL(await urlConsentimiento(env, "u1")).searchParams.get("state")!;
    const f = (async (url: string) => url.includes("oauth2.googleapis.com/token")
      ? resp({ access_token: "at", refresh_token: "rt-secreto", scope: SCOPES_YOUTUBE.join(" ") })
      : resp({ items: [{ id: "UCxyz", snippet: { title: "FEIS VI" } }] })) as any;
    const ok = await completarCallback(env, new URL("https://int.vants.cc/youtube/callback?code=abc&state=" + encodeURIComponent(state)), f);
    assert.equal(ok.headers.get("location"), "https://vants.cc/perfil/creditos?youtube=conectado");
    const fila = env.DB.yt.get("u1");
    assert.equal(fila.canal_titulo, "FEIS VI");
    assert.ok(!String(fila.refresh_cifrado).includes("rt-secreto"));
  });

  it("normaliza metadatos a los límites de YouTube", () => {
    const m = normalizarMetadatos({ titulo: "<b>" + "x".repeat(150), descripcion: "a<script>", etiquetas: ["#Valorant", "valorant", "clutch, ace", ...Array(60).fill("etiqueta larga de prueba")], privacidad: "todos" });
    assert.equal(m.titulo.length, 100);
    assert.ok(!m.titulo.includes("<") && !m.descripcion.includes("<"));
    assert.deepEqual(m.etiquetas.slice(0, 2), ["Valorant", "clutch ace"]);
    assert.ok(m.etiquetas.join(",").length <= 500);
    assert.equal(m.privacidad, "private");
  });

  it("extrae JSON aunque el modelo añada texto alrededor", () => {
    assert.deepEqual(extraerJson('Claro:\n{"titulos":["a"]}\nFin'), { titulos: ["a"] });
    assert.equal(extraerJson("sin json"), null);
  });

  it("optimizar cobra, consulta vidIQ y devuelve sugerencias; si vidIQ falla, reembolsa", async () => {
    const env: any = baseEnv({ CLIPS_KV: kv(new Uint8Array([1, 2, 3])), VIDIQ_MCP_TOKEN: "vq", HF_TOKEN: "hf" });
    env.DB.creditos.set("u1", { saldo: 50, ultimo_bono: null, racha: 0 });
    const herramientas: string[] = [];
    const f = (async (url: string, init: any) => {
      if (url.includes("mcp.vidiq.com")) {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") return resp({ jsonrpc: "2.0", id: 1, result: {} }, 200, { "mcp-session-id": "s" });
        if (body.method === "tools/call") { herramientas.push(body.params.name); return resp({ jsonrpc: "2.0", id: 2, result: { content: [{ type: "text", text: "valorant ace · vol 12k · comp 30" }] } }); }
        return new Response(null, { status: 202 });
      }
      if (url.includes("/v1/chat/completions")) return resp({ choices: [{ message: { content: '{"titulos":["ACE de Jett en 5 segundos","Clutch imposible"],"descripcion":"Un ace de Jett. https://vants.cc #VALORANT","etiquetas":["valorant","ace","jett"],"palabras_clave":[{"kw":"valorant ace","motivo":"volumen alto"}]}' } }] });
      throw new Error("no esperado " + url);
    }) as any;
    const r: any = await optimizarClip(env, "u1", { clip_id: "clip0001", transcripcion: "y ahí cae el quinto" }, f);
    assert.equal(r.ok, true);
    assert.deepEqual(herramientas.sort(), ["vidiq_generate_titles", "vidiq_keyword_research"]);
    assert.equal(r.titulos[0], "ACE de Jett en 5 segundos");
    assert.equal(r.formato, "short");
    assert.equal(env.DB.creditos.get("u1")!.saldo, 42);

    const caido = (async () => new Response("caído", { status: 500 })) as any;
    const r2: any = await optimizarClip(env, "u1", { clip_id: "clip0001", transcripcion: "texto" }, caido);
    assert.equal(r2.ok, false);
    assert.equal(env.DB.creditos.get("u1")!.saldo, 42, "reembolso tras fallo de vidIQ");
  });

  it("subir hace la subida reanudable a YouTube y registra el vídeo", async () => {
    const env: any = baseEnv({ CLIPS_KV: kv(new Uint8Array([9, 9, 9, 9])) });
    env.DB.creditos.set("u1", { saldo: 30, ultimo_bono: null, racha: 0 });
    env.DB.yt.set("u1", { refresh_cifrado: await cifrar(env, "rt") });
    const pasos: string[] = [];
    const f = (async (url: string, init: any) => {
      if (url.includes("oauth2.googleapis.com/token")) { assert.match(init.body, /refresh_token=rt/); return resp({ access_token: "at" }); }
      if (url.startsWith("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable")) {
        pasos.push("inicio");
        const meta = JSON.parse(init.body);
        assert.equal(meta.snippet.categoryId, "20");
        assert.equal(init.headers["x-upload-content-length"], "4");
        return new Response(null, { status: 200, headers: { location: "https://www.googleapis.com/upload/youtube/v3/videos?upload_id=abc" } });
      }
      if (url.includes("upload_id=abc")) { pasos.push("put"); assert.equal(init.body.length, 4); return resp({ id: "VID123" }); }
      throw new Error("no esperado " + url);
    }) as any;
    const r: any = await subirClip(env, "u1", { clip_id: "clip0001", titulo: "ACE de Jett", descripcion: "desc", etiquetas: ["valorant"], privacidad: "unlisted", formato: "short" }, f);
    assert.deepEqual([r.ok, r.url, r.privacidad], [true, "https://youtu.be/VID123", "unlisted"]);
    assert.deepEqual(pasos, ["inicio", "put"]);
    assert.equal(env.DB.creditos.get("u1")!.saldo, 18);
    assert.equal(env.DB.subidas[0].estado, "publicado");
  });

  it("no publica clips de otro usuario ni sin canal conectado (y reembolsa)", async () => {
    const env: any = baseEnv({ CLIPS_KV: kv(new Uint8Array([1])) });
    await assert.rejects(() => subirClip(env, "intruso", { clip_id: "clip0001", titulo: "Robado" }), /clip_no_encontrado/);
    env.DB.creditos.set("u1", { saldo: 30, ultimo_bono: null, racha: 0 });
    const r: any = await subirClip(env, "u1", { clip_id: "clip0001", titulo: "Sin canal" }, (async () => resp({})) as any);
    assert.deepEqual([r.ok, r.error, env.DB.creditos.get("u1")!.saldo], [false, "youtube_no_conectado", 30]);
  });
});

describe("Créditos en el perfil (cliente)", () => {
  const plan = (p: any) => ({ id: "pro", nombre: "VANTS PRO", activo: true, owner: false, periodo: "mo", origen: "stripe", caduca: "2026-12-31 00:00:00", recurrente: true, dias_restantes: 30, ...p });
  it("describe renovación y caducidad", () => {
    assert.match(textoRenovacion(plan({})), /^Se renueva el .*2026.*\(en 30 días\)\.$/);
    assert.match(textoRenovacion(plan({ id: "pase", recurrente: false, periodo: "one_time", dias_restantes: 1 })), /^Caduca el .*\(mañana\)\.$/);
    assert.match(textoRenovacion(plan({ id: "gratis", activo: false, caduca: null })), /gratuito/);
  });
  it("calcula los descuentos reales del catálogo (anual vs mensual)", () => {
    const d = descuentosPlan({ plan: plan({}), descuento_creditos: 15 });
    assert.equal(d[0].titulo, "-15% en créditos");
    assert.equal(d[1].titulo, "Pásate a anual: -33%");
    const anual = descuentosPlan({ plan: plan({ periodo: "yr" }), descuento_creditos: 15 });
    assert.match(anual[1].titulo, /^Pago anual · ahorras 33%$/);
  });
  it("traduce movimientos y separa el bono por usuario y día", () => {
    assert.equal(textoMotivo("bono_diario (racha 4)"), "Bono diario · racha 4");
    assert.equal(textoMotivo("reembolso_subir_youtube"), "Reembolso · Publicar en YouTube");
    assert.notEqual(claveBonoLocal("a", "2026-12-01"), claveBonoLocal("a", "2026-12-02"));
  });
});
