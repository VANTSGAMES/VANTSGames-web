import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { descargasOficiales, elegirRelease, compararVersion, descargarBinarioPc, rutasDescargas } from "../integraciones/src/descargas.js";

// Copia real de la API de GitHub de feispla/Vants-Releases (01/12/2026) y una de VANTSmobile (antes App-Android).
const fx = (n: string) => fs.readFileSync(path.resolve(import.meta.dirname, "fixtures", n), "utf8");
const fetchFalso = (async (u: string) => new Response(u.includes("VANTSmobile") ? fx("app-android-releases.json") : fx("vants-releases.json"))) as any;

describe("Descargas oficiales", () => {
  it("elige el instalador NSIS de VANTS PC, el de Clipper y la APK release", async () => {
    const d = await descargasOficiales({}, fetchFalso);
    assert.equal(d.pc!.version, "1.3.5");
    assert.match(d.pc!.archivo, /^VANTS-Setup-1\.3\.5\.exe$/);
    assert.match(d.pc!.url, /releases\/download\/v1\.3\.5\/VANTS-Setup-1\.3\.5\.exe$/);
    assert.match(d.pc!.sha256_url!, /SHA256SUMS\.txt$/);
    assert.equal(d.clipper!.version, "1.3.2");
    assert.match(d.clipper!.archivo, /^VANTS-Clipper-Setup-1\.3\.2\.exe$/);
    assert.match(d.clipper!.sha256_url!, /CLIPPER-SHA256SUMS\.txt$/);
    assert.equal(d.android!.version, "1.0.0", "ignora la pre-release latest-release y la APK debug");
    assert.match(d.android!.archivo, /^VANTS-Android-release\.apk$/);
  });

  it("no confunde los tags clipper-v* con versiones de VANTS PC", () => {
    const rel = [{ tag_name: "clipper-v9.9.9", draft: false, prerelease: false, assets: [{ name: "VANTS-Setup-9.9.9.exe", size: 1, browser_download_url: "u" }] }];
    assert.equal(elegirRelease(rel, "v", /^VANTS-Setup-[\d.]+\.exe$/i, /SHA/), null);
  });

  it("si el repo de origen tiene una versión más nueva que Vants-Releases, gana la más nueva", async () => {
    const rel = (tag: string, archivo: string, sha: string) => [{ tag_name: tag, draft: false, prerelease: false, html_url: "h", published_at: null, assets: [{ name: archivo, size: 9, browser_download_url: "https://x/" + tag + "/" + archivo }, { name: sha, browser_download_url: "https://x/" + sha }] }];
    const fake = (async (u: string) => {
      if (u.includes("VANTS-desktop")) return Response.json(rel("v1.3.6", "VANTS-Setup-1.3.6.exe", "SHA256SUMS.txt"));
      if (u.includes("VANTS-Clipper")) return Response.json(rel("v1.3.3", "VANTS-Clipper-Setup-1.3.3.exe", "SHA256SUMS.txt"));
      return new Response(u.includes("VANTSmobile") ? fx("app-android-releases.json") : fx("vants-releases.json"));
    }) as any;
    const d = await descargasOficiales({}, fake);
    assert.equal(d.pc!.version, "1.3.6");
    assert.equal(d.clipper!.version, "1.3.3");
    assert.ok(compararVersion("1.3.10", "1.3.9") > 0);
    assert.equal(compararVersion("1.3.6", "1.3.6"), 0);
  });

  it("si GitHub falla devuelve null sin romper la página", async () => {
    const d = await descargasOficiales({}, (async () => new Response("x", { status: 503 })) as any);
    assert.deepEqual([d.pc, d.clipper, d.android], [null, null, null]);
    assert.match(d.suite_ps1, /install\.ps1$/);
  });

  it("descargarBinarioPc sirve el instalador con HTTP 200 directo sin redirecciones (GET y HEAD)", async () => {
    const calls: Array<{ url: string; method: string; redirect?: string }> = [];
    const fake = (async (u: string, init?: RequestInit) => {
      calls.push({ url: u, method: init?.method || "GET", redirect: init?.redirect });
      return new Response(init?.method === "HEAD" ? null : new Uint8Array([77, 90, 144, 0]), {
        status: 200,
        headers: { "content-length": "4", etag: '"abc"' },
      });
    }) as any;

    const rHead = await descargarBinarioPc(new Request("https://vants.cc/int/descargas/vants-pc/1.4.0/VANTS-Setup-1.4.0.exe", { method: "HEAD" }), "1.4.0", "VANTS-Setup-1.4.0.exe", fake);
    assert.equal(rHead.status, 200);
    assert.equal(rHead.headers.get("content-type"), "application/octet-stream");
    assert.equal(rHead.headers.get("content-length"), "4");
    assert.equal(rHead.headers.get("location"), null);
    assert.equal(calls[0].redirect, "follow");
    assert.match(calls[0].url, /feispla\/Vants-Releases\/releases\/download\/v1\.4\.0\/VANTS-Setup-1\.4\.0\.exe$/);

    const rGet = await descargarBinarioPc(new Request("https://vants.cc/int/descargas/vants-pc/1.4.0/VANTS-Setup-1.4.0.exe"), "1.4.0", "VANTS-Setup-1.4.0.exe", fake);
    assert.equal(rGet.status, 200);
    const bytes = new Uint8Array(await rGet.arrayBuffer());
    assert.deepEqual([...bytes], [77, 90, 144, 0]);
  });

  it("rutasDescargas rechaza rutas arbitrarias fuera de VANTS-Setup/Install", async () => {
    const res = await rutasDescargas(new Request("https://vants.cc/descargas/vants-pc/1.4.0/otro.exe"), {}, new URL("https://vants.cc/descargas/vants-pc/1.4.0/otro.exe"), "/descargas/vants-pc/1.4.0/otro.exe", "GET", { json: () => new Response(), cacheado: async (_k: string, _t: number, fn: () => unknown) => fn() });
    assert.equal(res, null);
  });
});
