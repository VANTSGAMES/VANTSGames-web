// VANTS · Integraciones · Créditos de usuario
// -----------------------------------------------------------------------------
// Saldo por cuenta con tope según plan, bono diario al iniciar sesión (con racha)
// y gasto atómico para funciones de pago en créditos (optimización con vidIQ,
// transcripción, subida a YouTube). El owner no gasta créditos.
//
// Rutas (sesión obligatoria):
//   GET  /creditos        → saldo, tope, %, racha, bono de hoy, costes, plan y movimientos
//   POST /creditos/bono   → reclama el bono diario (una vez por día UTC; idempotente)
//
// Los valores por plan son la configuración por defecto de VANTS y se pueden
// ajustar aquí sin migración.

import { esOwner } from './comunidad.js';
import { membresiaDe } from './extras.js';

/** Tope de saldo, bono diario base y descuento (%) en costes de créditos por plan. */
export const PLAN_CREDITOS = {
  gratis: { tope: 100, bono: 10, descuento: 0 },
  pase: { tope: 250, bono: 15, descuento: 10 },
  pro: { tope: 500, bono: 20, descuento: 15 },
  creator: { tope: 1000, bono: 35, descuento: 30 },
  socio: { tope: 2000, bono: 50, descuento: 50 },
};

export const NOMBRE_PLAN = { gratis: 'Gratis', pase: 'PASE S4', pro: 'VANTS PRO', creator: 'VANTS CREATOR', socio: 'SOCIO VANTS' };

/** Coste base en créditos de cada acción (antes del descuento del plan). */
export const COSTES = { transcribir: 4, optimizar_vidiq: 8, subir_youtube: 12 };

/** Extra por racha: +2 por cada día seguido, hasta +12 (7 días). */
export const RACHA_MAX = 7;

export const hoyUtc = (d = new Date()) => d.toISOString().slice(0, 10);
export const ayerUtc = (d = new Date()) => hoyUtc(new Date(d.getTime() - 86_400_000));

export function configPlan(plan) {
  return PLAN_CREDITOS[plan] || PLAN_CREDITOS.gratis;
}

export function costeAccion(plan, accion, owner = false) {
  const base = COSTES[accion];
  if (base == null) throw new Error('accion_desconocida');
  if (owner) return 0;
  return Math.max(1, Math.ceil((base * (100 - configPlan(plan).descuento)) / 100));
}

/** Calcula el bono de hoy a partir del estado anterior (puro, para pruebas). */
export function calcularBono({ plan, ultimoBono, racha, saldo }, ahora = new Date()) {
  const hoy = hoyUtc(ahora);
  if (ultimoBono === hoy) return { concedido: false, hoy };
  const nuevaRacha = ultimoBono === ayerUtc(ahora) ? Math.min((racha || 0) + 1, 365) : 1;
  const cfg = configPlan(plan);
  const extra = Math.min(nuevaRacha, RACHA_MAX) * 2 - 2;
  const bono = cfg.bono + extra;
  const nuevoSaldo = Math.min(cfg.tope, (saldo || 0) + bono);
  return { concedido: true, hoy, bono, extra, racha: nuevaRacha, saldo: nuevoSaldo, abonado: nuevoSaldo - (saldo || 0) };
}

/** Plan efectivo del usuario + datos de renovación. */
export async function planDe(env, sub) {
  const m = await membresiaDe(env, sub).catch(() => ({ activo: false }));
  const plan = m && m.activo && m.plan ? m.plan : 'gratis';
  const caduca = m && m.caduca ? String(m.caduca) : null;
  const recurrente = !!(m && (m.periodo === 'mo' || m.periodo === 'yr'));
  let dias = null;
  if (caduca) {
    const t = Date.parse(caduca.includes('T') ? caduca : caduca.replace(' ', 'T') + 'Z');
    if (!isNaN(t)) dias = Math.max(0, Math.ceil((t - Date.now()) / 86_400_000));
  }
  return {
    id: plan,
    nombre: (m && m.nombre) || NOMBRE_PLAN[plan] || plan,
    activo: plan !== 'gratis',
    owner: !!(m && m.origen === 'owner'),
    periodo: (m && m.periodo) || null,
    origen: (m && m.origen) || null,
    caduca,
    recurrente,
    dias_restantes: dias,
  };
}

async function filaCreditos(db, sub) {
  await db.prepare('INSERT INTO integ_creditos (auth0_sub, saldo, racha) VALUES (?, 0, 0) ON CONFLICT(auth0_sub) DO NOTHING').bind(sub).run();
  return (await db.prepare('SELECT saldo, ultimo_bono, racha FROM integ_creditos WHERE auth0_sub = ?').bind(sub).first()) || { saldo: 0, ultimo_bono: null, racha: 0 };
}

async function movimiento(db, sub, delta, motivo, ref = null) {
  await db.prepare('INSERT INTO integ_creditos_mov (auth0_sub, delta, motivo, ref) VALUES (?, ?, ?, ?)').bind(sub, delta, motivo, ref).run().catch(() => null);
}

/** Concede el bono diario de forma atómica (solo una petición gana por día). */
export async function reclamarBono(env, sub, plan, ahora = new Date()) {
  const fila = await filaCreditos(env.DB, sub);
  const b = calcularBono({ plan, ultimoBono: fila.ultimo_bono, racha: fila.racha, saldo: fila.saldo }, ahora);
  if (!b.concedido) return { concedido: false, saldo: fila.saldo, racha: fila.racha };
  // Atómico: solo una petición por día cambia la fila; el saldo se suma en SQL con tope.
  const tope = configPlan(plan).tope;
  const r = await env.DB.prepare(
    "UPDATE integ_creditos SET saldo = MIN(?, saldo + ?), ultimo_bono = ?, racha = ?, actualizado = datetime('now') WHERE auth0_sub = ? AND (ultimo_bono IS NULL OR ultimo_bono <> ?)",
  ).bind(tope, b.bono, b.hoy, b.racha, sub, b.hoy).run();
  if (!r.meta || !r.meta.changes) {
    const actual = await filaCreditos(env.DB, sub);
    return { concedido: false, saldo: actual.saldo, racha: actual.racha };
  }
  const tras = await env.DB.prepare('SELECT saldo FROM integ_creditos WHERE auth0_sub = ?').bind(sub).first();
  b.saldo = tras ? tras.saldo : b.saldo;
  b.abonado = Math.max(0, b.saldo - fila.saldo);
  await movimiento(env.DB, sub, b.abonado, b.extra > 0 ? `bono_diario (racha ${b.racha})` : 'bono_diario');
  return { concedido: true, bono: b.bono, abonado: b.abonado, extra: b.extra, racha: b.racha, saldo: b.saldo };
}

/** Descuenta créditos si hay saldo suficiente (atómico). Devuelve {ok, saldo, coste}. */
export async function gastarCreditos(env, sub, accion, ref = null) {
  const owner = await esOwner(env.DB, sub).catch(() => false);
  const plan = (await planDe(env, sub)).id;
  const coste = costeAccion(plan, accion, owner);
  if (coste === 0) return { ok: true, coste: 0, saldo: null };
  await filaCreditos(env.DB, sub);
  const r = await env.DB.prepare("UPDATE integ_creditos SET saldo = saldo - ?, actualizado = datetime('now') WHERE auth0_sub = ? AND saldo >= ?").bind(coste, sub, coste).run();
  const fila = await env.DB.prepare('SELECT saldo FROM integ_creditos WHERE auth0_sub = ?').bind(sub).first();
  if (!r.meta || !r.meta.changes) return { ok: false, error: 'creditos_insuficientes', coste, saldo: fila ? fila.saldo : 0 };
  await movimiento(env.DB, sub, -coste, accion, ref);
  return { ok: true, coste, saldo: fila ? fila.saldo : null };
}

/** Devuelve créditos de una acción que falló después del cobro. */
export async function reembolsarCreditos(env, sub, cobro, accion, ref = null) {
  if (!cobro || !cobro.coste) return;
  await env.DB.prepare("UPDATE integ_creditos SET saldo = saldo + ?, actualizado = datetime('now') WHERE auth0_sub = ?").bind(cobro.coste, sub).run().catch(() => null);
  await movimiento(env.DB, sub, cobro.coste, 'reembolso_' + accion, ref);
}

export async function resumenCreditos(env, sub, ahora = new Date()) {
  const owner = await esOwner(env.DB, sub).catch(() => false);
  const plan = await planDe(env, sub);
  const cfg = configPlan(plan.id);
  const fila = await filaCreditos(env.DB, sub);
  const movs = await env.DB.prepare('SELECT delta, motivo, ref, creado FROM integ_creditos_mov WHERE auth0_sub = ? ORDER BY id DESC LIMIT 15').bind(sub).all().catch(() => ({ results: [] }));
  const manana = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate() + 1));
  const costes = Object.fromEntries(Object.keys(COSTES).map((k) => [k, { base: COSTES[k], final: costeAccion(plan.id, k, owner) }]));
  const prox = calcularBono({ plan: plan.id, ultimoBono: hoyUtc(ahora), racha: fila.racha, saldo: 0 }, manana);
  return {
    saldo: fila.saldo,
    tope: cfg.tope,
    porcentaje: Math.min(100, Math.round((fila.saldo / cfg.tope) * 100)),
    racha: fila.racha,
    bono_hoy: fila.ultimo_bono === hoyUtc(ahora),
    bono_base: cfg.bono,
    proximo_bono: { en: manana.toISOString(), creditos: prox.bono },
    descuento_creditos: cfg.descuento,
    ilimitado: owner,
    costes,
    plan,
    movimientos: movs.results || [],
  };
}

export async function rutasCreditos(req, env, url, p, m, H) {
  if (p !== '/creditos' && p !== '/creditos/bono') return null;
  const sub = await H.usuario(req, env);
  if (p === '/creditos' && m === 'GET') return H.json({ ok: true, ...(await resumenCreditos(env, sub)) });
  if (p === '/creditos/bono' && m === 'POST') {
    const plan = (await planDe(env, sub)).id;
    return H.json({ ok: true, ...(await reclamarBono(env, sub, plan)) });
  }
  return H.json({ ok: false, error: 'no_encontrado' }, 404);
}
