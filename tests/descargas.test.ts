import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { descargasOficiales, elegirRelease, compararVersion } from "../integraciones/src/descargas.js";

// Copia real de la API de GitHub de feispla/Vants-Releases (01/12/2026) y una de App-Android.
const fx = (n: string) => fs.readFileSync(path.resolve(import.meta.dirname, "fixtures", n), "utf8");
const fetchFalso = (async (u: string) => new Response(u.includes("App-Android") ? fx("app-android-releases.json") : fx("vants-releases.json"))) as any;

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
      return new Response(u.includes("App-Android") ? fx("app-android-releases.json") : fx("vants-releases.json"));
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
});
