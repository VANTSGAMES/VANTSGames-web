// VANTS · Integraciones · Códigos canjeables
// -----------------------------------------------------------------------------
// El owner crea códigos (créditos o una insignia manual) y los jugadores los
// canjean desde VANTS PC o vants.cc. Cada cuenta canjea un código una sola vez,
// y cada código tiene un número de usos y una fecha de caducidad opcionales.
//
// Rutas (sesión obligatoria):
//   POST /codigos/canjear   {codigo}  → aplica la recompensa
//   GET  /codigos/mios                → últimos canjes de la cuenta
// Solo owner:
//   POST /codigos           {tipo, valor, usos_max?, caduca?, nota?, codigo?} → crea un código
//   GET  /codigos                     → lista de códigos con sus usos
//   POST /codigos/desactivar {codigo}

import { esOwner } from './comunidad.js';
import { identidades } from './perfiles.js';
import { CATALOGO, MANUALES, invalidarInsignias } from './insignias.js';

export const TIPOS = ['creditos', 'insignia'];
/** Intentos fallidos por cuenta y hora antes de bloquear (evita probar códigos a ciegas). */
export const INTENTOS_MAX_HORA = 10;
export const CREDITOS_MAX_CODIGO = 5000;
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I

/** Mayúsculas, sin espacios; acepta «vants 1234 abcd» o «VANTS-1234-ABCD». */
export function normalizarCodigo(texto) {
  const limpio = String(texto || '').toUpperCase().replace(/[\s_]+/g, '-').replace(/[^A-Z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return /^[A-Z0-9][A-Z0-9-]{3,31}$/.test(limpio) ? limpio : null;
}

/** Código aleatorio VANTS-XXXX-XXXX. */
export function generarCodigo(aleatorio = crypto.getRandomValues.bind(crypto)) {
  const bytes = aleatorio(new Uint8Array(8));
  const c = Array.from(bytes, (b) => ALFABETO[b % ALFABETO.length]).join('');
  return `VANTS-${c.slice(0, 4)}-${c.slice(4)}`;
}

/** Valida los datos de un código nuevo. Devuelve {ok, datos} o {ok:false, error}. */
export function validarNuevo(b) {
  const tipo = String((b && b.tipo) || '');
  if (!TIPOS.includes(tipo)) return { ok: false, error: 'tipo_invalido' };
  let valor;
  if (tipo === 'creditos') {
    const n = Math.floor(Number(b.valor));
    if (!Number.isFinite(n) || n < 1 || n > CREDITOS_MAX_CODIGO) return { ok: false, error: 'valor_invalido' };
    valor = String(n);
  } else {
    valor = String(b.valor || '').toUpperCase();
    if (!MANUALES.includes(valor)) return { ok: false, error: 'insignia_no_manual' };
  }
  const usos = b.usos_max == null || b.usos_max === '' ? 1 : Math.floor(Number(b.usos_max));
  if (!Number.isFinite(usos) || usos < 1 || usos > 100000) return { ok: false, error: 'usos_invalidos' };
  let caduca = null;
  if (b.caduca) {
    const t = Date.parse(String(b.caduca));
    if (isNaN(t) || t < Date.now()) return { ok: false, error: 'caducidad_invalida' };
    caduca = new Date(t).toISOString();
  }
  const codigo = b.codigo ? normalizarCodigo(b.codigo) : generarCodigo();
  if (!codigo) return { ok: false, error: 'codigo_invalido' };
  return { ok: true, datos: { codigo, tipo, valor, usos_max: usos, caduca, nota: String(b.nota || '').slice(0, 200) || null } };
}

/** Texto de la recompensa para mostrar al jugador. */
export function describirRecompensa(tipo, valor) {
  if (tipo === 'creditos') return `${valor} créditos VANTS`;
  const b = CATALOGO.find((x) => x.code === valor);
  return `Insignia ${b ? b.name || b.nombre || valor : valor}`;
}

export async function asegurarCodigos(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS integ_codigos (
      codigo TEXT PRIMARY KEY, tipo TEXT NOT NULL, valor TEXT NOT NULL, usos_max INTEGER NOT NULL DEFAULT 1,
      usos INTEGER NOT NULL DEFAULT 0, caduca TEXT, activo INTEGER NOT NULL DEFAULT 1, nota TEXT, creado_por TEXT,
      creado TEXT NOT NULL DEFAULT (datetime('now')))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS integ_codigos_canjes (
      codigo TEXT NOT NULL, auth0_sub TEXT NOT NULL, recompensa TEXT NOT NULL, creado TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (codigo, auth0_sub))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS integ_insignias_manual (
      pid TEXT NOT NULL, code TEXT NOT NULL, por TEXT, creado TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (pid, code))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS integ_codigos_intentos (
      auth0_sub TEXT NOT NULL, creado TEXT NOT NULL DEFAULT (datetime('now')))`),
  ]);
}

async function fallo(db, sub, error, status = 400) {
  await db.prepare('INSERT INTO integ_codigos_intentos (auth0_sub) VALUES (?)').bind(sub).run().catch(() => null);
  return { ok: false, error, status };
}

/** Canjea un código para la cuenta `sub` (atómico: un uso por cuenta y nunca más usos que usos_max). */
export async function canjear(env, sub, texto) {
  const db = env.DB;
  await asegurarCodigos(db);
  const recientes = await db
    .prepare("SELECT COUNT(*) AS n FROM integ_codigos_intentos WHERE auth0_sub = ? AND creado > datetime('now', '-1 hour')")
    .bind(sub)
    .first();
  if (recientes && recientes.n >= INTENTOS_MAX_HORA) return { ok: false, error: 'demasiados_intentos', status: 429 };

  const codigo = normalizarCodigo(texto);
  if (!codigo) return fallo(db, sub, 'codigo_invalido');
  const c = await db.prepare('SELECT codigo, tipo, valor, usos_max, usos, caduca, activo FROM integ_codigos WHERE codigo = ?').bind(codigo).first();
  if (!c || !c.activo) return fallo(db, sub, 'codigo_no_existe', 404);
  if (c.caduca && Date.parse(c.caduca) < Date.now()) return { ok: false, error: 'codigo_caducado', status: 410 };

  // Para una insignia hace falta el perfil (pid) de la cuenta.
  let pid = null;
  if (c.tipo === 'insignia') {
    const ident = (await identidades(db)).porSub.get(sub);
    if (!ident || !ident.pid) return { ok: false, error: 'sin_perfil', status: 409 };
    pid = ident.pid;
  }

  const recompensa = describirRecompensa(c.tipo, c.valor);
  // 1) Reserva el canje de esta cuenta (la clave primaria impide repetirlo).
  const reserva = await db
    .prepare('INSERT OR IGNORE INTO integ_codigos_canjes (codigo, auth0_sub, recompensa) VALUES (?, ?, ?)')
    .bind(codigo, sub, recompensa)
    .run();
  if (!reserva.meta || !reserva.meta.changes) return { ok: false, error: 'ya_canjeado', status: 409 };
  // 2) Gasta un uso solo si quedan.
  const uso = await db
    .prepare('UPDATE integ_codigos SET usos = usos + 1 WHERE codigo = ? AND activo = 1 AND usos < usos_max')
    .bind(codigo)
    .run();
  if (!uso.meta || !uso.meta.changes) {
    await db.prepare('DELETE FROM integ_codigos_canjes WHERE codigo = ? AND auth0_sub = ?').bind(codigo, sub).run();
    return { ok: false, error: 'codigo_agotado', status: 410 };
  }
  // 3) Recompensa.
  if (c.tipo === 'creditos') {
    const n = Number(c.valor);
    await db.batch([
      db.prepare('INSERT INTO integ_creditos (auth0_sub, saldo, racha) VALUES (?, 0, 0) ON CONFLICT(auth0_sub) DO NOTHING').bind(sub),
      db.prepare("UPDATE integ_creditos SET saldo = saldo + ?, actualizado = datetime('now') WHERE auth0_sub = ?").bind(n, sub),
      db.prepare('INSERT INTO integ_creditos_mov (auth0_sub, delta, motivo, ref) VALUES (?, ?, ?, ?)').bind(sub, n, 'codigo', codigo),
    ]);
  } else {
    await db.prepare('INSERT OR IGNORE INTO integ_insignias_manual (pid, code, por) VALUES (?, ?, ?)').bind(pid, c.valor, 'codigo:' + codigo).run();
    invalidarInsignias();
  }
  return { ok: true, codigo, tipo: c.tipo, valor: c.tipo === 'creditos' ? Number(c.valor) : c.valor, recompensa };
}

export async function rutasCodigos(req, env, url, p, m, H) {
  if (p !== '/codigos' && !p.startsWith('/codigos/')) return null;
  const sub = await H.usuario(req, env);
  const db = env.DB;

  if (p === '/codigos/canjear' && m === 'POST') {
    const b = await req.json().catch(() => ({}));
    const r = await canjear(env, sub, b && b.codigo);
    const { status, ...cuerpo } = r;
    return H.json(cuerpo, r.ok ? 200 : status || 400);
  }
  if (p === '/codigos/mios' && m === 'GET') {
    await asegurarCodigos(db);
    const r = await db
      .prepare('SELECT codigo, recompensa, creado FROM integ_codigos_canjes WHERE auth0_sub = ? ORDER BY creado DESC LIMIT 20')
      .bind(sub)
      .all();
    return H.json({ ok: true, canjes: r.results || [] });
  }

  // A partir de aquí, solo el owner.
  if (!(await esOwner(db, sub))) return H.json({ ok: false, error: 'solo_owner' }, 403);
  await asegurarCodigos(db);
  if (p === '/codigos' && m === 'POST') {
    const v = validarNuevo(await req.json().catch(() => ({})));
    if (!v.ok) return H.json(v, 400);
    const d = v.datos;
    const r = await db
      .prepare('INSERT OR IGNORE INTO integ_codigos (codigo, tipo, valor, usos_max, caduca, nota, creado_por) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(d.codigo, d.tipo, d.valor, d.usos_max, d.caduca, d.nota, sub)
      .run();
    if (!r.meta || !r.meta.changes) return H.json({ ok: false, error: 'codigo_existe' }, 409);
    return H.json({ ok: true, ...d, recompensa: describirRecompensa(d.tipo, d.valor) });
  }
  if (p === '/codigos' && m === 'GET') {
    const r = await db.prepare('SELECT codigo, tipo, valor, usos_max, usos, caduca, activo, nota, creado FROM integ_codigos ORDER BY creado DESC LIMIT 200').all();
    return H.json({ ok: true, codigos: r.results || [] });
  }
  if (p === '/codigos/desactivar' && m === 'POST') {
    const b = await req.json().catch(() => ({}));
    const codigo = normalizarCodigo(b && b.codigo);
    if (!codigo) return H.json({ ok: false, error: 'codigo_invalido' }, 400);
    await db.prepare('UPDATE integ_codigos SET activo = 0 WHERE codigo = ?').bind(codigo).run();
    return H.json({ ok: true });
  }
  return H.json({ ok: false, error: 'no_encontrado' }, 404);
}
