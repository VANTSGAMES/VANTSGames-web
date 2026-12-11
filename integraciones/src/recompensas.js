// VANTS · Integraciones · Recompensas automáticas en créditos
// -----------------------------------------------------------------------------
// El cron (cada 2 min) revisa torneos y clips y abona créditos una sola vez por
// cada logro (clave única en integ_recompensas). Los premios se suman por encima
// del tope del plan. Cada abono deja movimiento en Créditos y una notificación.
//
// Además: cambiar créditos por días de PASE S4.
//
// Rutas (sesión obligatoria):
//   GET  /recompensas            → tabla de premios, lo ganado y lo que cuesta el PASE
//   POST /recompensas/pase       → cambia PASE_COSTE créditos por PASE_DIAS días de PASE S4

import { planDe } from './creditos.js';

/** Créditos por cada logro. Ajustables aquí sin migración. */
export const PREMIOS = {
  inscripcion: 20, // equipo confirmado en un torneo (a quien lo inscribió)
  partido: 10, // cada partido de torneo ganado
  finalista: 100, // perder la final
  campeon: 250, // ganar la final (más la insignia CHAMPION, que ya es automática)
  clip: 5, // clip publicado en clips.vants.cc
};
export const CLIPS_DIA = 3;
export const PASE_COSTE = 500;
export const PASE_DIAS = 7;

export const TEXTO_MOTIVO = {
  inscripcion: 'Inscripción en torneo',
  partido: 'Partido de torneo ganado',
  finalista: 'Finalista de torneo',
  campeon: 'Campeón de torneo',
  clip: 'Clip publicado',
};

export async function asegurarRecompensas(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS integ_recompensas (
      clave TEXT PRIMARY KEY, auth0_sub TEXT NOT NULL, motivo TEXT NOT NULL, creditos INTEGER NOT NULL,
      ref TEXT, creado TEXT NOT NULL DEFAULT (datetime('now')))`),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_recompensas_sub ON integ_recompensas (auth0_sub, creado)'),
  ]);
}

/**
 * Abona una recompensa una sola vez (la clave la hace idempotente).
 * Devuelve true si se ha abonado ahora.
 */
export async function otorgar(env, { sub, clave, motivo, creditos, ref = null, detalle = null }, notificar = null) {
  if (!sub || !clave || !(creditos > 0)) return false;
  const db = env.DB;
  const r = await db
    .prepare('INSERT OR IGNORE INTO integ_recompensas (clave, auth0_sub, motivo, creditos, ref) VALUES (?, ?, ?, ?, ?)')
    .bind(clave, sub, motivo, creditos, ref)
    .run();
  if (!r.meta || !r.meta.changes) return false;
  await db.batch([
    db.prepare('INSERT INTO integ_creditos (auth0_sub, saldo, racha) VALUES (?, 0, 0) ON CONFLICT(auth0_sub) DO NOTHING').bind(sub),
    db.prepare("UPDATE integ_creditos SET saldo = saldo + ?, actualizado = datetime('now') WHERE auth0_sub = ?").bind(creditos, sub),
    db.prepare('INSERT INTO integ_creditos_mov (auth0_sub, delta, motivo, ref) VALUES (?, ?, ?, ?)').bind(sub, creditos, 'premio_' + motivo, ref),
  ]);
  if (notificar) {
    await notificar(env, sub, 'recompensa', `+${creditos} créditos · ${TEXTO_MOTIVO[motivo] || motivo}`, detalle, '/perfil/creditos').catch(() => null);
  }
  return true;
}

const todas = async (db, sql, ...a) => ((await db.prepare(sql).bind(...a).all().catch(() => ({ results: [] }))).results || []);

/** Lista de premios pendientes a partir de los datos (pura, para pruebas). */
export function calcularPremios({ equipos, partidos, clips }) {
  const porEquipo = new Map(equipos.map((t) => [t.id, t]));
  const premios = [];
  for (const t of equipos) {
    if (t.status === 'confirmado' && t.auth0_sub) {
      premios.push({ sub: t.auth0_sub, clave: `insc:${t.id}`, motivo: 'inscripcion', creditos: PREMIOS.inscripcion, ref: t.tournament_id, detalle: `Equipo ${t.name || ''} confirmado.` });
    }
  }
  for (const m of partidos) {
    if (m.estado !== 'final' || !m.ganador) continue;
    const g = porEquipo.get(m.ganador);
    if (!g || !g.auth0_sub) continue;
    const final = m.ronda === 'f' || m.ronda === 'lf';
    premios.push({ sub: g.auth0_sub, clave: `partido:${m.id}`, motivo: 'partido', creditos: PREMIOS.partido, ref: m.tournament_id, detalle: `${g.name || 'Tu equipo'} ganó un partido.` });
    if (final) {
      premios.push({ sub: g.auth0_sub, clave: `campeon:${m.tournament_id}:${g.id}`, motivo: 'campeon', creditos: PREMIOS.campeon, ref: m.tournament_id, detalle: `${g.name || 'Tu equipo'} ganó el torneo.` });
      const perdedorId = m.team_a === m.ganador ? m.team_b : m.team_a;
      const p = porEquipo.get(perdedorId);
      if (p && p.auth0_sub) {
        premios.push({ sub: p.auth0_sub, clave: `finalista:${m.tournament_id}:${p.id}`, motivo: 'finalista', creditos: PREMIOS.finalista, ref: m.tournament_id, detalle: `${p.name || 'Tu equipo'} llegó a la final.` });
      }
    }
  }
  // Clips: como mucho CLIPS_DIA por cuenta y día (UTC).
  const cuenta = new Map();
  for (const c of [...clips].sort((a, b) => String(a.creado).localeCompare(String(b.creado)))) {
    if (!c.auth0_sub || !c.publico) continue;
    const k = c.auth0_sub + '|' + String(c.creado).slice(0, 10);
    const n = cuenta.get(k) || 0;
    if (n >= CLIPS_DIA) continue;
    cuenta.set(k, n + 1);
    premios.push({ sub: c.auth0_sub, clave: `clip:${c.id}`, motivo: 'clip', creditos: PREMIOS.clip, ref: c.id, detalle: c.titulo || null });
  }
  return premios;
}

/** Cron: abona lo que falte. Solo mira lo reciente (14 días) para no repasar todo el historial. */
export async function procesarRecompensas(env, notificar = null) {
  const db = env.DB;
  await asegurarRecompensas(db);
  const [equipos, partidos, clips, ya] = await Promise.all([
    todas(db, "SELECT id, tournament_id, name, auth0_sub, status FROM tournament_teams WHERE created_at > datetime('now', '-120 days')"),
    todas(db, "SELECT id, tournament_id, ronda, team_a, team_b, estado, ganador FROM tournament_matches WHERE estado = 'final' AND updated_at > datetime('now', '-14 days')"),
    todas(db, "SELECT id, auth0_sub, titulo, publico, creado FROM integ_clips WHERE creado > datetime('now', '-14 days')"),
    todas(db, "SELECT clave FROM integ_recompensas WHERE creado > datetime('now', '-150 days')"),
  ]);
  // Los clips que ya cuentan para el máximo diario también deben pesar: se pasan todos y se filtran los ya pagados después.
  const hechas = new Set(ya.map((x) => x.clave));
  const pendientes = calcularPremios({ equipos, partidos, clips }).filter((p) => !hechas.has(p.clave));
  let abonadas = 0;
  for (const p of pendientes.slice(0, 200)) {
    if (await otorgar(env, p, notificar)) abonadas++;
  }
  return { abonadas, pendientes: pendientes.length };
}

/** Cambia créditos por días de PASE S4 (no si ya tiene un plan superior o el PASE comprado). */
export async function cambiarPorPase(env, sub) {
  const db = env.DB;
  const plan = await planDe(env, sub);
  if (plan.owner) return { ok: false, error: 'owner_sin_coste', status: 409 };
  if (plan.activo && plan.id !== 'pase') return { ok: false, error: 'plan_superior', status: 409 };
  const propia = await db
    .prepare("SELECT id, expires_at FROM entitlements WHERE auth0_sub = ? AND tier = 'pase' AND source = 'creditos' AND is_active = 1 ORDER BY expires_at DESC LIMIT 1")
    .bind(sub)
    .first();
  if (plan.activo && plan.id === 'pase' && !propia) return { ok: false, error: 'pase_comprado', status: 409 };
  // Cobro atómico.
  await db.prepare('INSERT INTO integ_creditos (auth0_sub, saldo, racha) VALUES (?, 0, 0) ON CONFLICT(auth0_sub) DO NOTHING').bind(sub).run();
  const cobro = await db.prepare("UPDATE integ_creditos SET saldo = saldo - ?, actualizado = datetime('now') WHERE auth0_sub = ? AND saldo >= ?").bind(PASE_COSTE, sub, PASE_COSTE).run();
  if (!cobro.meta || !cobro.meta.changes) return { ok: false, error: 'creditos_insuficientes', status: 402, coste: PASE_COSTE };
  const base = propia && propia.expires_at && Date.parse(propia.expires_at.replace(' ', 'T') + (propia.expires_at.includes('Z') ? '' : 'Z')) > Date.now()
    ? new Date(Date.parse(propia.expires_at.replace(' ', 'T') + (propia.expires_at.includes('Z') ? '' : 'Z')))
    : new Date();
  const hasta = new Date(base.getTime() + PASE_DIAS * 86_400_000).toISOString().replace('T', ' ').slice(0, 19);
  if (propia) {
    await db.prepare("UPDATE entitlements SET expires_at = ?, updated_at = datetime('now') WHERE id = ?").bind(hasta, propia.id).run();
  } else {
    await db
      .prepare("INSERT INTO entitlements (id, auth0_sub, entitlement_type, tier, source, is_active, expires_at, period) VALUES (?, ?, 'plan', 'pase', 'creditos', 1, ?, 'one_time')")
      .bind('cred_' + crypto.randomUUID(), sub, hasta)
      .run();
  }
  await db.prepare('INSERT INTO integ_creditos_mov (auth0_sub, delta, motivo, ref) VALUES (?, ?, ?, ?)').bind(sub, -PASE_COSTE, 'pase_creditos', PASE_DIAS + ' días').run();
  const fila = await db.prepare('SELECT saldo FROM integ_creditos WHERE auth0_sub = ?').bind(sub).first();
  return { ok: true, dias: PASE_DIAS, hasta, saldo: fila ? fila.saldo : null };
}

export async function rutasRecompensas(req, env, url, p, m, H) {
  if (p !== '/recompensas' && p !== '/recompensas/pase') return null;
  const sub = await H.usuario(req, env);
  if (p === '/recompensas' && m === 'GET') {
    await asegurarRecompensas(env.DB);
    const r = await todas(env.DB, 'SELECT motivo, creditos, creado FROM integ_recompensas WHERE auth0_sub = ? ORDER BY creado DESC LIMIT 30', sub);
    const total = r.reduce((a, x) => a + (Number(x.creditos) || 0), 0);
    return H.json({
      ok: true,
      premios: Object.entries(PREMIOS).map(([motivo, creditos]) => ({ motivo, texto: TEXTO_MOTIVO[motivo], creditos })),
      clips_dia: CLIPS_DIA,
      pase: { coste: PASE_COSTE, dias: PASE_DIAS },
      ganadas: r.map((x) => ({ ...x, texto: TEXTO_MOTIVO[x.motivo] || x.motivo })),
      total_reciente: total,
    });
  }
  if (p === '/recompensas/pase' && m === 'POST') {
    const r = await cambiarPorPase(env, sub);
    const { status, ...cuerpo } = r;
    return H.json(cuerpo, r.ok ? 200 : status || 400);
  }
  return H.json({ ok: false, error: 'no_encontrado' }, 404);
}
