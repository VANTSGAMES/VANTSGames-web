import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calcularPremios, otorgar, PREMIOS, CLIPS_DIA } from "../integraciones/src/recompensas.js";

const equipos = [
  { id: "t1", tournament_id: "T", name: "Alfa", auth0_sub: "uA", status: "confirmado" },
  { id: "t2", tournament_id: "T", name: "Beta", auth0_sub: "uB", status: "confirmado" },
  { id: "t3", tournament_id: "T", name: "Gamma", auth0_sub: "uC", status: "pendiente" },
];

describe("recompensas automáticas", () => {
  it("premia inscripción confirmada, partidos, final y campeón", () => {
    const partidos = [
      { id: "m1", tournament_id: "T", ronda: "sf", team_a: "t1", team_b: "t3", estado: "final", ganador: "t1" },
      { id: "m2", tournament_id: "T", ronda: "f", team_a: "t1", team_b: "t2", estado: "final", ganador: "t1" },
      { id: "m3", tournament_id: "T", ronda: "sf", team_a: "t2", team_b: "t3", estado: "pendiente", ganador: null },
    ];
    const p = calcularPremios({ equipos, partidos, clips: [] });
    const de = (sub: string) => p.filter((x) => x.sub === sub).map((x) => x.motivo).sort();
    assert.deepEqual(de("uA"), ["campeon", "inscripcion", "partido", "partido"]);
    assert.deepEqual(de("uB"), ["finalista", "inscripcion"]);
    assert.deepEqual(de("uC"), [], "un equipo pendiente no cobra inscripción");
    const total = p.filter((x) => x.sub === "uA").reduce((a, x) => a + x.creditos, 0);
    assert.equal(total, PREMIOS.inscripcion + 2 * PREMIOS.partido + PREMIOS.campeon);
    assert.equal(new Set(p.map((x) => x.clave)).size, p.length, "claves únicas");
  });

  it("paga como mucho CLIPS_DIA clips públicos por día", () => {
    const clips = Array.from({ length: 5 }, (_, i) => ({ id: "c" + i, auth0_sub: "uA", publico: 1, creado: "2026-12-11 10:0" + i }));
    clips.push({ id: "priv", auth0_sub: "uA", publico: 0, creado: "2026-12-11 11:00" });
    clips.push({ id: "otro", auth0_sub: "uA", publico: 1, creado: "2026-12-12 09:00" });
    const p = calcularPremios({ equipos: [], partidos: [], clips });
    assert.deepEqual(p.map((x) => x.ref), ["c0", "c1", "c2", "otro"]);
    assert.equal(CLIPS_DIA, 3);
  });

  it("abona una sola vez por clave, por encima del tope", async () => {
    const claves = new Set<string>();
    let saldo = 0;
    const notas: string[] = [];
    const db: any = {
      prepare(sql: string) {
        let b: any[] = [];
        const st: any = {
          bind(...x: any[]) { b = x; return st; },
          async run() {
            if (sql.startsWith("INSERT OR IGNORE INTO integ_recompensas")) { if (claves.has(b[0])) return { meta: { changes: 0 } }; claves.add(b[0]); return { meta: { changes: 1 } }; }
            return { meta: { changes: 1 } };
          },
          _sql: sql, get _b() { return b; },
        };
        return st;
      },
      async batch(sts: any[]) { for (const s of sts) if (s._sql.startsWith("UPDATE integ_creditos SET saldo")) saldo += s._b[0]; },
    };
    const notificar = async (_e: any, _s: string, _t: string, titulo: string) => { notas.push(titulo); };
    const premio = { sub: "uA", clave: "campeon:T:t1", motivo: "campeon", creditos: 250 };
    assert.equal(await otorgar({ DB: db }, premio, notificar), true);
    assert.equal(await otorgar({ DB: db }, premio, notificar), false);
    assert.equal(saldo, 250);
    assert.deepEqual(notas, ["+250 créditos · Campeón de torneo"]);
  });
});
