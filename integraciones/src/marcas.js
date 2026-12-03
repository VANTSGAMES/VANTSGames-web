// VANTS · Integraciones · Propuestas de marcas (vants.cc/patrocinadores)
// -----------------------------------------------------------------------------
//   POST /marcas → guarda la propuesta en D1 (integ_marcas) y la publica con el
//                  bot de VANTS en el canal de marcas de Discord
//                  (discord_channels 'marcas' = 🚨・alertas-marcas; si falta, 'staff').
// Público (sin sesión). Anti-spam: campo trampa oculto, tiempo mínimo de
// relleno, 3 propuestas por IP y hora, 10 por IP y día y 60 en total al día.

const API = 'https://discord.com/api/v10';
export const TIPOS = ['Patrocinio', 'Colaboración', 'Idea o propuesta', 'Otro'];
export const NIVELES = ['Socio principal', 'Oro', 'Plata', 'Comunidad', 'Aún no lo sé'];
export const LIMITES = { ipHora: 3, ipDia: 10, totalDia: 60, minMs: 3000 };

const limpio = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').replace(/@(everyone|here)/gi, '@​$1').trim().slice(0, n);
const EMAIL = /^[^\s@<>()"',;]{1,64}@[^\s@<>()"',;]+\.[a-z]{2,24}$/i;

export function validarPropuesta(b, ahora = Date.now()) {
  if (!b || typeof b !== 'object') return { error: 'datos_invalidos' };
  if (limpio(b.sitio, 200)) return { error: 'spam' }; // campo trampa: un humano lo deja vacío
  const abierto = Number(b.abierto);
  if (!Number.isFinite(abierto) || ahora - abierto < LIMITES.minMs) return { error: 'demasiado_rapido' };
  const empresa = limpio(b.empresa, 100);
  const contacto = limpio(b.contacto, 80);
  const email = limpio(b.email, 120).toLowerCase();
  const tipo = TIPOS.includes(b.tipo) ? b.tipo : null;
  const nivel = NIVELES.includes(b.nivel) ? b.nivel : null;
  const mensaje = limpio(b.mensaje, 2000);
  let web = limpio(b.web, 200);
  if (empresa.length < 2) return { error: 'empresa_corta' };
  if (contacto.length < 2) return { error: 'contacto_corto' };
  if (!EMAIL.test(email)) return { error: 'email_invalido' };
  if (!tipo) return { error: 'tipo_invalido' };
  if (mensaje.length < 20) return { error: 'mensaje_corto' };
  if (web) {
    if (!/^https?:\/\//i.test(web)) web = 'https://' + web;
    try { const u = new URL(web); if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return { error: 'web_invalida' }; web = u.toString().slice(0, 200); } catch { return { error: 'web_invalida' }; }
  }
  return { empresa, contacto, email, web: web || null, tipo, nivel, mensaje };
}

export function nuevoId(rand = Math.random) { return 'MRC-' + String(Math.floor(rand() * 900000) + 100000); }

async function hashIp(ip) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('vants-marcas:' + String(ip || '')));
  return [...new Uint8Array(b)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
}

async function asegurarTabla(db) {
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS integ_marcas (id TEXT PRIMARY KEY, empresa TEXT NOT NULL, contacto TEXT NOT NULL, email TEXT NOT NULL, web TEXT, tipo TEXT NOT NULL, nivel TEXT, mensaje TEXT NOT NULL, ip_hash TEXT, estado TEXT NOT NULL DEFAULT 'nueva', discord_msg TEXT, creado TEXT NOT NULL DEFAULT (datetime('now')))"
  ).run();
}

// Mensaje para el canal de marcas (puro, sin red).
export function mensajeMarca(p) {
  const color = { Patrocinio: 0xf5c044, 'Colaboración': 0x3b82f6, 'Idea o propuesta': 0x3ddc84 }[p.tipo] || 0xff0d2e;
  return {
    embeds: [{
      title: `🤝 ${p.id} · ${p.tipo}: ${p.empresa}`,
      description: p.mensaje,
      color,
      fields: [
        { name: 'Empresa', value: p.web ? `[${p.empresa}](${p.web})` : p.empresa, inline: true },
        { name: 'Contacto', value: p.contacto, inline: true },
        { name: 'Email', value: p.email, inline: true },
        { name: 'Tipo', value: p.tipo, inline: true },
        { name: 'Nivel de interés', value: p.nivel || '—', inline: true },
      ],
      footer: { text: 'Propuesta de marca · vants.cc/patrocinadores' },
      timestamp: new Date().toISOString(),
    }],
    allowed_mentions: { parse: [] },
  };
}

export async function avisarMarcas(env, p, fetchImpl = fetch) {
  if (!env.DISCORD_BOT_TOKEN) return { enviado: false, motivo: 'falta_DISCORD_BOT_TOKEN' };
  const c = await env.DB.prepare("SELECT channel_id FROM discord_channels WHERE category IN ('marcas', 'staff') ORDER BY category = 'marcas' DESC LIMIT 1").first().catch(() => null);
  if (!c || !c.channel_id) return { enviado: false, motivo: 'sin_canal_marcas' };
  const r = await fetchImpl(API + '/channels/' + c.channel_id + '/messages', {
    method: 'POST',
    headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify(mensajeMarca(p)),
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) return { enviado: false, motivo: 'http_' + r.status };
  const m = await r.json().catch(() => null);
  return { enviado: true, mensaje: m && m.id ? String(m.id) : null };
}

export async function rutasMarcas(req, env, url, p, m, H, opts = {}) {
  if (p !== '/marcas') return null;
  if (m !== 'POST') return H.json({ ok: false, error: 'metodo' }, 405);
  const db = env.DB;
  await asegurarTabla(db);
  const v = validarPropuesta(await req.json().catch(() => null), opts.ahora || Date.now());
  // Al spam se le contesta «ok» sin guardar nada (no le damos pistas).
  if (v.error === 'spam') return H.json({ ok: true, id: nuevoId() });
  if (v.error) return H.json({ ok: false, error: v.error }, 400);

  const ip = await hashIp(req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '');
  const cnt = async (sql, ...a) => ((await db.prepare(sql).bind(...a).first()) || {}).n || 0;
  if (await cnt("SELECT COUNT(*) n FROM integ_marcas WHERE ip_hash = ? AND creado > datetime('now', '-1 hour')", ip) >= LIMITES.ipHora
    || await cnt("SELECT COUNT(*) n FROM integ_marcas WHERE ip_hash = ? AND creado > datetime('now', '-1 day')", ip) >= LIMITES.ipDia
    || await cnt("SELECT COUNT(*) n FROM integ_marcas WHERE creado > datetime('now', '-1 day')") >= LIMITES.totalDia) {
    return H.json({ ok: false, error: 'demasiadas_propuestas' }, 429);
  }

  let id = nuevoId();
  for (let i = 0; i < 3 && (await db.prepare('SELECT 1 FROM integ_marcas WHERE id = ?').bind(id).first()); i++) id = nuevoId();
  await db.prepare('INSERT INTO integ_marcas (id, empresa, contacto, email, web, tipo, nivel, mensaje, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, v.empresa, v.contacto, v.email, v.web, v.tipo, v.nivel, v.mensaje, ip).run();
  const aviso = await avisarMarcas(env, { id, ...v }, opts.fetchImpl || fetch).catch((e) => ({ enviado: false, motivo: String(e) }));
  if (aviso.enviado && aviso.mensaje) await db.prepare('UPDATE integ_marcas SET discord_msg = ? WHERE id = ?').bind(aviso.mensaje, id).run();
  else console.log(JSON.stringify({ tipo: 'marcas_discord', id, ...aviso }));
  return H.json({ ok: true, id });
}
