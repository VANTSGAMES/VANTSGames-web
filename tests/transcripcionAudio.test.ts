import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { aMono, codificarWav, tieneSonido, FRECUENCIA } from "../client/src/lib/audioClip";
import { transcribirAudio, optimizarClip, MAX_AUDIO_BYTES } from "../integraciones/src/youtube.js";

const resp = (b: unknown, s = 200, h: Record<string, string> = {}) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json", ...h } });

describe("Audio del clip en el navegador", () => {
  it("codifica WAV PCM16 mono 16 kHz con cabecera correcta", () => {
    const wav = codificarWav(new Float32Array([0, 1, -1, 0.5]));
    const v = new DataView(wav.buffer);
    const txt = (o: number, n: number) => String.fromCharCode(...wav.subarray(o, o + n));
    assert.equal(txt(0, 4) + txt(8, 4) + txt(36, 4), "RIFFWAVEdata");
    assert.equal(v.getUint16(22, true), 1, "mono");
    assert.equal(v.getUint32(24, true), FRECUENCIA);
    assert.equal(wav.length, 44 + 4 * 2);
    assert.equal(v.getInt16(46, true), 32767);
    assert.equal(v.getInt16(48, true), -32768);
  });
  it("un minuto de audio pesa ~1,9 MB (cabe de sobra en el límite)", () => {
    assert.ok(codificarWav(new Float32Array(60 * FRECUENCIA)).length < MAX_AUDIO_BYTES / 4);
  });
  it("mezcla a mono y detecta silencio", () => {
    assert.deepEqual(Array.from(aMono([new Float32Array([1, 0]), new Float32Array([0, 1])])), [0.5, 0.5]);
    assert.equal(tieneSonido(new Float32Array(16000)), false);
    assert.equal(tieneSonido(new Float32Array(16000).fill(0.2)), true);
  });
});

describe("POST /youtube/transcribir (servidor)", () => {
  it("solo reenvía WAV a Whisper", async () => {
    let enviado: any = null;
    const f = (async (_u: string, init: any) => { enviado = init; return resp({ text: " gg ez ace " }); }) as any;
    const wav = codificarWav(new Float32Array(1600).fill(0.3));
    assert.equal(await transcribirAudio({ HF_TOKEN: "hf" }, wav, f), "gg ez ace");
    assert.equal(enviado.headers["content-type"], "audio/wav");
    await assert.rejects(() => transcribirAudio({ HF_TOKEN: "hf" }, new TextEncoder().encode("<html>no soy audio</html>".padEnd(60)), f), /audio_no_wav/);
    await assert.rejects(() => transcribirAudio({ HF_TOKEN: "hf" }, new Uint8Array(MAX_AUDIO_BYTES + 1), f), /audio_demasiado_largo/);
    await assert.rejects(() => transcribirAudio({}, wav, f), /falta_HF_TOKEN/);
  });
});

describe("Optimizar un clip grande sin transcripción", () => {
  it("no falla: usa título, juego y palabra clave y avisa", async () => {
    const creditos = new Map([["u1", { saldo: 50, ultimo_bono: null, racha: 0 }]]);
    const db = {
      prepare(sql: string) {
        let b: any[] = [];
        const st: any = {
          bind(...x: any[]) { b = x; return st; },
          async first() {
            if (sql.includes("RETURNING valor")) return { valor: "1" };
            if (sql.includes("FROM integ_clips")) return { id: "clip0001", auth0_sub: "u1", titulo: "2kill 20261122194004", juego: "valorant" };
            if (sql.startsWith("SELECT saldo, ultimo_bono")) return creditos.get(b[0]);
            if (sql.startsWith("SELECT saldo FROM")) return { saldo: creditos.get(b[0])!.saldo };
            return null;
          },
          async all() { return { results: [] }; },
          async run() {
            if (sql.startsWith("UPDATE integ_creditos SET saldo = saldo - ?")) { const c = creditos.get(b[1])!; if (c.saldo >= b[2]) { c.saldo -= b[0]; return { meta: { changes: 1 } }; } return { meta: { changes: 0 } }; }
            return { meta: { changes: 1 } };
          },
        };
        return st;
      },
    };
    // Clip de 2 trozos (> 20 MB): el servidor no puede transcribirlo y no debe intentarlo.
    const kv = { async get(k: string) { return k.startsWith("m:") ? { mime: "video/mp4", partes: 2, dur: 40 } : null; } };
    const llamadas: string[] = [];
    let resumenEnviado = "";
    const f = (async (url: string, init: any) => {
      llamadas.push(new URL(url).host);
      if (url.includes("hf-inference")) throw new Error("no debería transcribir");
      if (url.includes("mcp.vidiq.com")) {
        const body = JSON.parse(init.body);
        if (body.method === "initialize") return resp({ jsonrpc: "2.0", id: 1, result: {} }, 200, { "mcp-session-id": "s" });
        if (body.method === "tools/call") {
          if (body.params.name === "vidiq_generate_titles") resumenEnviado = body.params.arguments.analysisSummary;
          return resp({ jsonrpc: "2.0", id: 2, result: { content: [{ type: "text", text: "datos" }] } });
        }
        return new Response(null, { status: 202 });
      }
      return resp({ choices: [{ message: { content: '{"titulos":["Clutch 1v2 en VALORANT"],"descripcion":"d","etiquetas":["valorant"]}' } }] });
    }) as any;
    const r: any = await optimizarClip({ DB: db, CLIPS_KV: kv, HF_TOKEN: "hf", VIDIQ_MCP_TOKEN: "vq" }, "u1", { clip_id: "clip0001", palabra_clave: "CLAUTCH" }, f);
    assert.equal(r.ok, true);
    assert.equal(r.aviso, "sin_transcripcion");
    assert.match(resumenEnviado, /2kill 20261122194004 · VALORANT · CLAUTCH/);
    assert.ok(!llamadas.includes("router.huggingface.co") || !llamadas.some((h) => h.includes("hf-inference")));
    assert.equal(creditos.get("u1")!.saldo, 42, "solo cobra la optimización, no una transcripción que no hubo");
  });
});
