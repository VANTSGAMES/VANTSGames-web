import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalizarCodigo, generarCodigo, validarNuevo, canjear, INTENTOS_MAX_HORA } from "../integraciones/src/codigos.js";

/** D1 en memoria con lo justo para los códigos (SQL interpretado por patrones). */
function memDb() {
  const codigos = new Map<string, any>();
  const canjes = new Map<string, any>();
  const intentos: string[] = [];
  const creditos = new Map<string, number>();
  const insignias = new Set<string>();
  const run = (sql: string, b: any[]) => {
    let changes = 0;
    if (sql.startsWith("INSERT INTO integ_codigos_intentos")) { intentos.push(b[0]); changes = 1; }
    else if (sql.startsWith("INSERT OR IGNORE INTO integ_codigos_canjes")) { const k = b[0] + "|" + b[1]; if (!canjes.has(k)) { canjes.set(k, { recompensa: b[2] }); changes = 1; } }
    else if (sql.startsWith("UPDATE integ_codigos SET usos")) { const c = codigos.get(b[0]); if (c && c.activo && c.usos < c.usos_max) { c.usos++; changes = 1; } }
    else if (sql.startsWith("DELETE FROM integ_codigos_canjes")) { canjes.delete(b[0] + "|" + b[1]); changes = 1; }
    else if (sql.startsWith("INSERT INTO integ_creditos ")) { if (!creditos.has(b[0])) creditos.set(b[0], 0); }
    else if (sql.startsWith("UPDATE integ_creditos SET saldo")) { creditos.set(b[1], (creditos.get(b[1]) || 0) + b[0]); changes = 1; }
    else if (sql.startsWith("INSERT OR IGNORE INTO integ_insignias_manual")) { insignias.add(b[0] + "|" + b[1]); changes = 1; }
    return { meta: { changes } };
  };
  const db: any = {
    codigos, canjes, creditos, insignias, intentos,
    prepare(sql: string) {
      let b: any[] = [];
      const st: any = {
        bind(...x: any[]) { b = x; return st; },
        async run() { return run(sql, b); },
        async all() { return { results: [] }; },
        async first() {
          if (sql.includes("FROM integ_codigos_intentos")) return { n: intentos.filter((s) => s === b[0]).length };
          if (sql.includes("FROM integ_codigos WHERE codigo")) return codigos.get(b[0]) || null;
          if (sql.includes("FROM players")) return null;
          if (sql.includes("FROM vants_links")) return null;
          return null;
        },
        _sql: sql, get _b() { return b; },
      };
      return st;
    },
    async batch(sts: any[]) { return sts.map((s) => (s._sql.startsWith("CREATE") ? { meta: { changes: 0 } } : run(s._sql, s._b))); },
  };
  return db;
}
const env = (db: any) => ({ DB: db });

describe("códigos canjeables", () => {
  it("normaliza lo que escribe el jugador", () => {
    assert.equal(normalizarCodigo(" vants 12ab cd34 "), "VANTS-12AB-CD34");
    assert.equal(normalizarCodigo("VANTS--1234__abcd"), "VANTS-1234-ABCD");
    assert.equal(normalizarCodigo("ab"), null);
    assert.equal(normalizarCodigo(""), null);
  });

  it("genera códigos VANTS-XXXX-XXXX sin caracteres confusos", () => {
    for (let i = 0; i < 50; i++) assert.match(generarCodigo(), /^VANTS-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  });

  it("valida los códigos nuevos del owner", () => {
    assert.equal(validarNuevo({ tipo: "creditos", valor: 50 }).ok, true);
    assert.equal(validarNuevo({ tipo: "creditos", valor: 0 }).error, "valor_invalido");
    assert.equal(validarNuevo({ tipo: "insignia", valor: "PRO" }).error, "insignia_no_manual");
    assert.equal(validarNuevo({ tipo: "insignia", valor: "verified" }).ok, true);
    assert.equal(validarNuevo({ tipo: "creditos", valor: 10, caduca: "2001-01-01" }).error, "caducidad_invalida");
    assert.equal(validarNuevo({ tipo: "otra", valor: 1 }).error, "tipo_invalido");
  });

  it("abona créditos una sola vez por cuenta y respeta los usos", async () => {
    const db = memDb();
    db.codigos.set("VANTS-AAAA-BBBB", { codigo: "VANTS-AAAA-BBBB", tipo: "creditos", valor: "50", usos_max: 1, usos: 0, caduca: null, activo: 1 });
    const r1 = await canjear(env(db), "u1", "vants aaaa bbbb");
    assert.equal(r1.ok, true);
    assert.equal(db.creditos.get("u1"), 50);
    assert.equal((await canjear(env(db), "u1", "VANTS-AAAA-BBBB")).error, "ya_canjeado");
    const r3 = await canjear(env(db), "u2", "VANTS-AAAA-BBBB");
    assert.equal(r3.error, "codigo_agotado");
    assert.equal(db.canjes.has("VANTS-AAAA-BBBB|u2"), false, "el canje fallido se deshace");
    assert.equal(db.creditos.get("u1"), 50);
  });

  it("rechaza códigos inexistentes, caducados o desactivados", async () => {
    const db = memDb();
    db.codigos.set("VANTS-CADU-CADO", { codigo: "VANTS-CADU-CADO", tipo: "creditos", valor: "5", usos_max: 9, usos: 0, caduca: "2001-01-01T00:00:00Z", activo: 1 });
    db.codigos.set("VANTS-APAG-ADOO", { codigo: "VANTS-APAG-ADOO", tipo: "creditos", valor: "5", usos_max: 9, usos: 0, caduca: null, activo: 0 });
    assert.equal((await canjear(env(db), "u1", "VANTS-NOEX-ISTE")).error, "codigo_no_existe");
    assert.equal((await canjear(env(db), "u1", "VANTS-CADU-CADO")).error, "codigo_caducado");
    assert.equal((await canjear(env(db), "u1", "VANTS-APAG-ADOO")).error, "codigo_no_existe");
  });

  it("bloquea tras demasiados intentos fallidos en una hora", async () => {
    const db = memDb();
    for (let i = 0; i < INTENTOS_MAX_HORA; i++) await canjear(env(db), "u1", "VANTS-MAL0-" + String(1000 + i));
    assert.equal((await canjear(env(db), "u1", "VANTS-OTRO-COD9")).error, "demasiados_intentos");
  });
});

import { referenciaCorta } from "../integraciones/src/pagos.js";
describe("historial de pagos", () => {
  it("muestra una referencia corta sin exponer el id completo", () => {
    assert.equal(referenciaCorta("cs_live_a1B2c3D4e5F6g7H8"), "VNT-E5F6G7H8");
    assert.equal(referenciaCorta(42), "VNT-42");
  });
});
