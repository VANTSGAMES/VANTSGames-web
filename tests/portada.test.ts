import test from "node:test";
import assert from "node:assert/strict";
import { restante, proximoDestacado, itemsCinta, compacto } from "../client/src/lib/portada";

const AHORA = Date.parse("2026-12-01T10:00:00Z");
const torneo = (slug: string, starts: string | null, extra: any = {}) => ({ slug, nombre: "Copa " + slug, descripcion: null, game: { slug: "valorant", nombre: "VALORANT" }, estado: "upcoming", major: false, region: null, location_type: null, prize: null, fee: 0, max_teams: 16, starts_at: starts, ends_at: null, logo_url: null, formato: "BO3", is_demo: false, ...extra }) as any;
const partido = (a: string, b: string, extra: any = {}) => ({ game: { slug: "cs2", nombre: "CS2" }, tournament_slug: "t", equipos: { a, b }, score: null, estado: "upcoming", best_of: 3, empieza_at: null, is_demo: false, ...extra }) as any;

test("restante: descompone días, horas, minutos y segundos", () => {
  const r = restante("2026-12-02T12:30:15Z", AHORA);
  assert.deepEqual(r, { d: 1, h: 2, m: 30, s: 15, terminado: false });
});

test("restante: fecha pasada o inválida queda terminada", () => {
  assert.equal(restante("2026-11-30T00:00:00Z", AHORA).terminado, true);
  assert.equal(restante(null, AHORA).terminado, true);
  assert.equal(restante("no-fecha", AHORA).terminado, true);
});

test("proximoDestacado: elige el torneo futuro más cercano e ignora demos y pasados", () => {
  const d = proximoDestacado([
    torneo("lejos", "2026-12-20T00:00:00Z"),
    torneo("demo", "2026-12-02T00:00:00Z", { is_demo: true }),
    torneo("pasado", "2026-11-01T00:00:00Z"),
    torneo("cerca", "2026-12-05T00:00:00Z", { prize: { value: 500, currency: "USD" } }),
  ], [], AHORA);
  assert.equal(d?.href, "/torneos/cerca");
  assert.equal(d?.tipo, "torneo");
  assert.match(d!.premio!, /500 USD/);
});

test("proximoDestacado: sin torneos usa el próximo evento; sin nada devuelve null", () => {
  const ev = [{ id: "1", titulo: "Noche de clips", juego: null, url: null, empieza: "2026-12-03T00:00:00Z" }];
  assert.equal(proximoDestacado([], ev, AHORA)?.tipo, "evento");
  assert.equal(proximoDestacado(undefined, undefined, AHORA), null);
});

test("itemsCinta: vivos primero con marcador, sin demos y máximo 12", () => {
  const vivos = [partido("ALFA", "BETA", { estado: "live", score: { a: 1, b: 0 } }), partido("X", "Y", { is_demo: true })];
  const prox = Array.from({ length: 20 }, (_, i) => partido("A" + i, "B" + i));
  const canal = { key: "tw:foo", plataforma: "twitch", canal: "foo", nombre: "foo", enVivo: true, titulo: null, juego: "VALORANT", espectadores: 10, miniatura: null, avatar: null, url: "https://twitch.tv/foo" } as any;
  const items = itemsCinta(vivos, prox, [canal]);
  assert.equal(items.length, 12);
  assert.equal(items[0].vivo, true);
  assert.match(items[0].texto, /ALFA 1 : 0 BETA/);
  assert.match(items[1].texto, /foo en directo/);
  assert.ok(!items.some((i) => i.texto.includes("X vs Y")));
});

test("compacto: abrevia miles", () => {
  assert.equal(compacto(950), "950");
  assert.match(compacto(1250), /^1,3 mil$|^1,2 mil$/);
});
