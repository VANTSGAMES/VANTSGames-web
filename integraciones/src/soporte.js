// VANTS · Integraciones · Soporte desde la web (/perfil/soporte)
// -----------------------------------------------------------------------------
//   POST /soporte        → guarda la consulta en D1 (integ_soporte) y la publica
//                          con el bot de VANTS en el canal de staff de Discord
//                          (discord_channels 'staff' = 🎫・tickets-staff),
//                          mencionando al rol «🛟 Soporte».
//   GET  /soporte/mios   → consultas del usuario con su estado.
// Requiere sesión. Límite: 5 consultas por usuario cada 24 h.

import { GUILD_VANTS, discordIdsDe } from './valotracker.js';

const API = 'https://discord.com/api/v10';
export const CATEGORIAS = ['Cuenta y acceso', 'Cuentas vinculadas', 'Torneos y equipos', 'Planes y pagos', 'Reportar jugador', 'Otro'];
export const MAX_DIA = 5;
const ESTADOS = { abierta: 'Recibida', en_revision: 'En revisión', resuelta: 'Resuelta' };

const limpio = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').replace(/@(everyone|here)/gi, '@​$1').trim().slice(0, n);
const isoD1 = (v) => (v && !/[TZ]/.test(v) ? v.replace(' ', 'T') + 'Z' : v);

export function validarConsulta(b) {
  const categoria = CATEGORIAS.includes(b && b.categoria) ? b.categoria : null;
  const asunto = limpio(b && b.asunto, 120);
  const mensaje = limpio(b && b.mensaje, 1200);
  if (!categoria) return { error: 'categoria_invalida' };
  if (asunto.length < 4) return { error: 'asunto_corto' };
  if (mensaje.length < 10) return { error: 'mensaje_corto' };
  return { categoria, asunto, mensaje };
}

export function nuevoId(rand = Math.random) {
  return 'VNT-' + String(Math.floor(rand() * 900000) + 100000);
}

async function asegurarTabla(db) {
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS integ_soporte (id TEXT PRIMARY KEY, auth0_sub TEXT NOT NULL, nick TEXT, categoria TEXT NOT NULL, asunto TEXT NOT NULL, mensaje TEXT NOT NULL, estado TEXT NOT NULL DEFAULT 'abierta', discord_msg TEXT, creado TEXT NOT NULL DEFAULT (datetime('now')))"
  ).run();
}

// Mensaje para el canal de staff (puro, sin red).
export function mensajeStaff(c, { rolSoporte = null, discordId = null, perfilUrl = null } = {}) {
  return {
    ...(rolSoporte ? { content: `<@&${rolSoporte}> nueva consulta desde la web` } : {}),
    embeds: [{
      title: `🎫 ${c.id} · ${c.asunto}`,
      description: c.mensaje,
      color: 0xff0d2e,
      fields: [
        { name: 'Categoría', value: c.categoria, inline: true },
        { name: 'Usuario', value: (c.nick || 'Jugador') + (perfilUrl ? ` · [perfil](${perfilUrl})` : ''), inline: true },
        { name: 'Discord', value: discordId ? `<@${discordId}>` : 'No vinculado', inline: true },
      ],
      footer: { text: 'Soporte web · vants.cc/perfil/soporte' },
      timestamp: new Date().toISOString(),
    }],
    allowed_mentions: { parse: [], roles: rolSoporte ? [rolSoporte] : [], users: [] },
  };
}

async function rolSoporte(env, fetchImpl) {
  const r = await fetchImpl(API + '/guilds/' + (env.VALOTRACKER_GUILD_ID || GUILD_VANTS) + '/roles', { headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) return null;
  const roles = await r.json();
  const s = (roles || []).find((x) => x && x.name === '🛟 Soporte');
  return s ? String(s.id) : null;
}

export async function avisarStaff(env, consulta, extra = {}, fetchImpl = fetch) {
  if (!env.DISCORD_BOT_TOKEN) return { enviado: false, motivo: 'falta_DISCORD_BOT_TOKEN' };
  const c = await env.DB.prepare("SELECT channel_id FROM discord_channels WHERE category = 'staff' LIMIT 1").first().catch(() => null);
  if (!c || !c.channel_id) return { enviado: false, motivo: 'sin_canal_staff' };
  const rol = await rolSoporte(env, fetchImpl).catch(() => null);
  const r = await fetchImpl(API + '/channels/' + c.channel_id + '/messages', {
    method: 'POST',
    headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify(mensajeStaff(consulta, { rolSoporte: rol, ...extra })),
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) return { enviado: false, motivo: 'http_' + r.status };
  const m = await r.json().catch(() => null);
  return { enviado: true, mensaje: m && m.id ? String(m.id) : null };
}

export async function rutasSoporte(req, env, url, p, m, H, opts = {}) {
  if (p !== '/soporte' && p !== '/soporte/mios') return null;
  const sub = await H.usuario(req, env);
  const db = env.DB;
  await asegurarTabla(db);

  if (p === '/soporte/mios' && m === 'GET') {
    const rs = await db.prepare('SELECT id, categoria, asunto, mensaje, estado, creado FROM integ_soporte WHERE auth0_sub = ? ORDER BY creado DESC LIMIT 30').bind(sub).all();
    return H.json({ ok: true, consultas: (rs.results || []).map((r) => ({ ...r, creado: isoD1(r.creado), estado_txt: ESTADOS[r.estado] || r.estado })) });
  }
  if (p !== '/soporte' || m !== 'POST') return H.json({ ok: false, error: 'metodo' }, 405);

  const v = validarConsulta(await req.json().catch(() => ({})));
  if (v.error) return H.json({ ok: false, error: v.error }, 400);
  const hoy = await db.prepare("SELECT COUNT(*) n FROM integ_soporte WHERE auth0_sub = ? AND creado > datetime('now', '-1 day')").bind(sub).first();
  if (hoy && hoy.n >= MAX_DIA) return H.json({ ok: false, error: 'demasiadas_consultas', max: MAX_DIA }, 429);

  const nick = opts.nickDe ? await opts.nickDe(db, sub).catch(() => null) : null;
  let id = nuevoId();
  for (let i = 0; i < 3 && (await db.prepare('SELECT 1 FROM integ_soporte WHERE id = ?').bind(id).first()); i++) id = nuevoId();
  await db.prepare('INSERT INTO integ_soporte (id, auth0_sub, nick, categoria, asunto, mensaje) VALUES (?, ?, ?, ?, ?, ?)').bind(id, sub, nick, v.categoria, v.asunto, v.mensaje).run();

  const ids = await discordIdsDe(db, sub).catch(() => []);
  const pid = opts.pidDe ? await opts.pidDe(sub).catch(() => null) : null;
  const aviso = await avisarStaff(env, { id, nick, ...v }, { discordId: ids[0] || null, perfilUrl: pid ? 'https://vants.cc/u/' + pid : null }, opts.fetchImpl || fetch)
    .catch((e) => ({ enviado: false, motivo: String(e) }));
  if (aviso.enviado && aviso.mensaje) await db.prepare('UPDATE integ_soporte SET discord_msg = ? WHERE id = ?').bind(aviso.mensaje, id).run();
  else console.log(JSON.stringify({ tipo: 'soporte_discord', id, ...aviso }));
  return H.json({ ok: true, id, avisado: !!aviso.enviado });
}
