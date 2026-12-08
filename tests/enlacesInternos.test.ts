import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

/** Todo vive dentro de vants.cc: ninguna página manda a otras webs de VANTS (subdominios). */
test("Las páginas no enlazan a otras webs de VANTS (track., nueva., clipper., etc.)", () => {
  const dir = path.resolve("client/src");
  const archivos: string[] = [];
  const recorrer = (d: string) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) recorrer(p); else if (/\.tsx$/.test(e.name)) archivos.push(p);
  });
  recorrer(dir);
  for (const f of archivos) {
    const src = fs.readFileSync(f, "utf8");
    const malos = src.match(/href=\{?["'`]https?:\/\/(?!vants\.cc)[a-z0-9-]+\.vants\.cc[^"'`]*/g) || [];
    assert.deepEqual(malos, [], `${path.relative(process.cwd(), f)} enlaza a otra web de VANTS`);
  }
  const track = fs.readFileSync(path.resolve("client/src/pages/Track.tsx"), "utf8");
  assert.equal(track.includes("track.vants.cc"), false, "/track no debe mandar a track.vants.cc");
});
