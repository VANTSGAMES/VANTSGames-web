import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { resumirPartida, sumarTotales, sincronizarJugador, rutasRiot } from "../integraciones/src/riot.js";
import { statsRiot, agenteTop } from "../integraciones/src/juegos.js";

const YO = "puuid-yo";
function partida(id: string, opts: { gana?: boolean; cola?: string; tier?: number; kills?: number } = {}) {
  const gana = opts.gana ?? true;
  return {
    matchInfo: { matchId: id, mapId: "/Game/Maps/Triad/Triad", queueId: opts.cola ?? "competitive", isRanked: (opts.cola ?? "competitive") === "competitive", gameStartMillis: Date.parse("2026-12-10T20:00:00Z") + Number(id.replace(/\D/g, "")) * 1000 },
    players: [
      { puuid: YO, teamId: "Red", characterId: "AGENTE-HUSH", competitiveTier: opts.tier ?? 8, stats: { score: 4000, roundsPlayed: 20, kills: opts.kills ?? 18, deaths: 15, assists: 6 } },
      { puuid: "otro", teamId: "Blue", characterId: "x", competitiveTier: 8, stats: { score: 3000, roundsPlayed: 20, kills: 15, deaths: 18, assists: 3 } },
    ],
    teams: [{ teamId: "Red", won: gana, roundsWon: gana ? 13 : 7 }, { teamId: "Blue", won: !gana, roundsWon: gana ? 7 : 13 }],
    roundResults: [
      { playerStats: [
        { puuid: YO, kills: [{ killer: YO, timeSinceRoundStartMillis: 5000 }], damage: [{ damage: 150, headshots: 2, bodyshots: 3, legshots: 1 }] },
        { puuid: "otro", kills: [{ killer: "otro", timeSinceRoundStartMillis: 9000 }], damage: [] },
      ] },
    ],
  };
}
const contenido = { agentes: { "agente-hush": "Hush" }, mapas: {} };

describe("VALORANT con la API de Riot", () => {
  it("resume una partida con todas sus estadísticas", () => {
    const p = resumirPartida(partida("m1"), YO, contenido)!;
    assert.equal(p.mapa, "Haven");
    assert.equal(p.agente, "Hush");
    assert.equal(p.victoria, true);
    assert.equal(p.marcador, "13-7");
    assert.equal(p.acs, 200);
    assert.equal(p.tier, 8);
    assert.deepEqual([p.kills, p.muertes, p.asistencias, p.headshots, p.disparos, p.dano, p.primeras], [18, 15, 6, 2, 6, 150, 1]);
    assert.equal(resumirPartida(partida("m2"), "nadie", contenido), null);
  });

  it("acumula totales, winrate, precisión y agente principal", () => {
    let t: any = {};
    t = sumarTotales(t, resumirPartida(partida("m1"), YO, contenido)!);
    t = sumarTotales(t, resumirPartida(partida("m2", { gana: false }), YO, contenido)!);
    t = sumarTotales(t, resumirPartida(partida("m3", { cola: "unrated" }), YO, contenido)!);
    assert.deepEqual([t.partidas, t.competitivas, t.victorias, t.derrotas], [3, 2, 1, 1]);
    const s = statsRiot(t);
    assert.equal(s.winrate, 50);
    assert.equal(s.cabeza, 33.33);
    assert.equal(agenteTop(t)!.nombre, "Hush");
    assert.equal(agenteTop(t)!.partidas, 3);
  });

  it("sincroniza solo partidas nuevas y toma el rango de la última competitiva", async () => {
    const pedidas: string[] = [];
    const fetchImpl = async (u: string) => {
      pedidas.push(u);
      const body = u.includes("/matchlists/")
        ? { history: [{ matchId: "m1", gameStartTimeMillis: 1 }, { matchId: "m2", gameStartTimeMillis: 2 }] }
        : u.includes("/contents") ? { characters: [{ id: "AGENTE-HUSH", name: "Hush" }], maps: [] }
        : partida(u.split("/").pop()!, { tier: u.endsWith("m2") ? 9 : 8 });
      return new Response(JSON.stringify(body), { status: 200 });
    };
    const env = { RIOT_API_KEY: "k" };
    const d1 = await sincronizarJugador(env, { puuid: YO, region: "latam", datos: null }, { fetchImpl: fetchImpl as any });
    assert.equal(d1.totales.partidas, 2);
    assert.equal(d1.tier_id, 9, "rango de la partida más reciente");
    assert.equal(d1.pico_id, 9);
    assert.ok(pedidas.every((u) => u.startsWith("https://latam.api.riotgames.com/")));
    pedidas.length = 0;
    const d2 = await sincronizarJugador(env, { puuid: YO, region: "latam", datos: JSON.stringify(d1) }, { fetchImpl: fetchImpl as any });
    assert.equal(d2.totales.partidas, 2, "no vuelve a contar");
    assert.equal(pedidas.filter((u) => u.includes("/matches/")).length, 0);
  });

  it("sin claves no ofrece conectar y la vuelta avisa", async () => {
    const env: any = { DB: {} };
    const H = { json: (b: any, s = 200) => new Response(JSON.stringify(b), { status: s }), usuario: async () => "sub1" };
    const r = await rutasRiot(new Request("https://x/riot/conectar", { method: "POST" }), env, new URL("https://x/riot/conectar"), "/riot/conectar", "POST", H);
    assert.equal(r!.status, 503);
    const c = await rutasRiot(new Request("https://x/auth/riot/callback"), env, new URL("https://x/auth/riot/callback?code=a&state=b"), "/auth/riot/callback", "GET", H);
    assert.equal(c!.status, 302);
    assert.match(c!.headers.get("location")!, /error=no_configurado/);
    assert.equal(await rutasRiot(new Request("https://x/otra"), env, new URL("https://x/otra"), "/otra", "GET", H), null);
  });
});
