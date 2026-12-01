import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { unirMisClips } from "../client/src/lib/clipFiltering";

const c = (id: string, creado: string, origen: any = "vants", url = "https://x/" + id) => ({ id, origen, plataforma: "kick", url, titulo: id, juego: null, miniatura: null, embed: null, creado, autor: null, propio: true }) as any;

test("Mis clips une subidos y por enlace, sin duplicados y del más reciente al más antiguo", () => {
  const subidos = [c("s1", "2026-11-20 10:00:00", "subido"), c("s2", "2026-11-28 10:00:00", "subido")];
  const enlace = [c("e1", "2026-11-25T10:00:00Z"), c("s2", "2026-11-28 10:00:00", "subido")];
  assert.deepEqual(unirMisClips(subidos, enlace).map((x) => x.id), ["s2", "e1", "s1"]);
  assert.deepEqual(unirMisClips(), []);
});

test("la biblioteca ya no muestra los clips de los canales de Twitch y Kick", () => {
  const src = fs.readFileSync(path.resolve("client/src/pages/MisClips.tsx"), "utf8");
  assert.ok(!src.includes("Clips de tu canal de Twitch"));
  assert.ok(!src.includes("Clips de tu canal de Kick"));
  assert.ok(!src.includes("Publicados por enlace <"), "ya no es una sección aparte");
});
