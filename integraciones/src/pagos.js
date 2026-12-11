// VANTS · Integraciones · Historial de pagos del jugador
// -----------------------------------------------------------------------------
// GET /pagos/mios (sesión obligatoria) → últimos pagos de la cuenta (todas sus
// cuentas vinculadas) para la pantalla Transacciones de VANTS PC.
// Nunca devuelve datos de tarjeta ni la referencia externa de Stripe completa.

import { identidadDe } from './perfiles.js';

export function referenciaCorta(id) {
  return 'VNT-' + String(id || '').replace(/[^A-Za-z0-9]/g, '').slice(-8).toUpperCase();
}

export async function rutasPagos(req, env, url, p, m, H) {
  if (p !== '/pagos/mios') return null;
  if (m !== 'GET') return H.json({ ok: false, error: 'metodo_no_permitido' }, 405);
  const sub = await H.usuario(req, env);
  const ident = await identidadDe(env.DB, sub).catch(() => null);
  const subs = ident && ident.subs && ident.subs.length ? ident.subs : [sub];
  const r = await env.DB.prepare(
    'SELECT id, product, tier, amount_cents, currency, payment_provider, payment_status, period, created_at FROM purchases WHERE auth0_sub IN (' +
      subs.map(() => '?').join(',') +
      ') ORDER BY created_at DESC LIMIT 30',
  )
    .bind(...subs)
    .all()
    .catch(() => ({ results: [] }));
  const pagos = (r.results || []).map((x) => ({
    referencia: referenciaCorta(x.id),
    concepto: x.product || x.tier || 'Compra',
    plan: x.tier || null,
    periodo: x.period || null,
    importe_cents: Number(x.amount_cents) || 0,
    moneda: String(x.currency || 'usd').toUpperCase(),
    metodo: x.payment_provider || null,
    estado: x.payment_status || null,
    fecha: x.created_at,
  }));
  return H.json({ ok: true, pagos });
}
