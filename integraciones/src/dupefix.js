// VANTS · dupefix — HERRAMIENTA TEMPORAL (una sola vez, se elimina del repo tras usarla).
// Limpia la cuenta duplicada de FEISS en D1 vants-db:
//   · GET  /dupefix?t=…  → análisis enmascarado de los grupos de identidad (sin emails ni subs completos).
//   · POST /dupefix?t=…&confirmar=1 → elimina SOLO el grupo del pid objetivo, con guardas:
//       1) aborta si algún sub del grupo tiene el email del owner,
//       2) aborta si tras borrar no quedaría ningún player con role='owner',
//       3) aborta si el grupo capitanea equipos,
//       4) traslada el XP máximo del duplicado a la cuenta conservada,
//       5) reasigna a la cuenta conservada los vínculos (FACEIT/Discord/Twitch/Steam) del duplicado,
//          para que no se pierdan y para que esos accesos se fusionen automáticamente en el futuro.
import { identidades, invalidarIdentidades } from './perfiles.js';

const TOKEN = 'b8fcdb7d1cbc91d84b37ba928462f1e7';
const PID_DUPLICADO = '9cc208a98cf7cb15'; // FEISS · "Se unió a VANTS el 28 de octubre de 2026"
const PID_CONSERVAR = 'a8a8e1459d18d86b'; // FE1SS · correo geimerjhoan099@gmail.com, foto, clips, CEO
const EMAIL_OWNER = 'geimerjhoan099@gmail.com';

const todas = async (db, sql, ...a) => ((await db.prepare(sql).bind(...a).all().catch(() => ({ results: [] }))).results || []);

// Enmascara identificadores de proveedor (google-oauth2|123456… → google-oauth2|1234…15) para no volcar PII.
function mask(s) {
  if (s == null || s === '') return null;
  const partes = String(s).split('|');
  return partes.map((x, i) => (i === 0 ? x : x.slice(0, 4) + '…(' + x.length + ')')).join('|');
}

const emailPorSub = async (db) => new Map(
  (await todas(db, 'SELECT auth0_sub, email FROM integ_email_sub')).map((r) => [r.auth0_sub, String(r.email || '').trim().toLowerCase()]),
);

export async function analisisDuplicado(env, token) {
  if (token !== TOKEN) return { status: 403, body: { ok: false, error: 'token_malo' } };
  const db = env.DB;
  const { lista } = await identidades(db);
  const emails = await emailPorSub(db);
  const [fotos, roster, clips, capitanias, perfilesPub, esquemaLinks, tablaLinks, tablaPlayers] = await Promise.all([
    todas(db, 'SELECT pid, actualizado FROM integ_foto'),
    todas(db, 'SELECT id, nombre, rol, pid FROM integ_roster'),
    todas(db, 'SELECT auth0_sub, COUNT(*) n FROM integ_clips GROUP BY auth0_sub'),
    todas(db, 'SELECT slug, capitan_sub FROM integ_equipos'),
    todas(db, 'SELECT auth0_sub, nickname, updated_at FROM perfiles_publicos'),
    todas(db, "PRAGMA table_info(vants_links)"),
    todas(db, 'SELECT COUNT(*) n FROM vants_links'),
    todas(db, 'SELECT COUNT(*) n FROM players'),
  ]);
  const out = {
    ok: true, herramienta: 'dupefix', objetivo: PID_DUPLICADO, conservar: PID_CONSERVAR,
    esquema_vants_links: esquemaLinks.map((c) => ({ name: c.name, notnull: c.notnull, dflt: c.dflt_value, pk: c.pk })),
    filas: { vants_links: tablaLinks[0] && tablaLinks[0].n, players: tablaPlayers[0] && tablaPlayers[0].n },
    identidades: [],
  };
  for (const id of lista) {
    out.identidades.push({
      pid: id.pid,
      nick: id.nick,
      desde: id.desde,
      fundador: id.fundador,
      xp: id.xp,
      es_objetivo: id.pid === PID_DUPLICADO,
      email_owner_en_grupo: id.subs.some((s) => emails.get(s) === EMAIL_OWNER),
      subs: id.subs.map(mask),
      players: id.players.map((p) => ({
        id: p.id, sub: mask(p.auth0_sub), display_name: p.display_name, username: p.username,
        xp: p.xp, role: p.role, creado_at: p.creado_at,
        discord_user_id: mask(p.discord_user_id), auth_user_id: mask(p.auth_user_id),
      })),
      links: id.links.map((l) => ({ platform: l.platform, handle: l.handle, platform_user_id: mask(l.platform_user_id) })),
      perfiles: perfilesPub.filter((p) => id.subs.includes(p.auth0_sub)).map((p) => ({ nickname: p.nickname, updated_at: p.updated_at })),
      ranking: id.ranking ? { nick: id.ranking.nick, nivel: id.ranking.nivel, elo: id.ranking.elo } : null,
      fotos: fotos.filter((f) => f.pid === id.pid).map((f) => f.actualizado),
      clips: clips.filter((c) => id.subs.includes(c.auth0_sub)).reduce((a, c) => a + (c.n || 0), 0),
      roster: roster.filter((r) => r.pid === id.pid).map((r) => ({ nombre: r.nombre, rol: r.rol })),
      capitanea: capitanias.filter((e) => id.subs.includes(e.capitan_sub)).map((e) => e.slug),
    });
  }
  return { status: 200, body: out };
}

export async function borrarDuplicado(env, token, confirmar) {
  if (token !== TOKEN) return { status: 403, body: { ok: false, error: 'token_malo' } };
  if (!confirmar) return { status: 400, body: { ok: false, error: 'falta_confirmar_1' } };
  const db = env.DB;
  const { porPid } = await identidades(db);
  const id = porPid.get(PID_DUPLICADO);
  if (!id) return { status: 200, body: { ok: true, ya_borrado: true, pid: PID_DUPLICADO } };
  const subs = [...id.subs];
  if (!subs.length) return { status: 409, body: { ok: false, guardia: 'grupo_sin_subs' } };
  const en = subs.map(() => '?').join(',');
  const emails = await emailPorSub(db);

  // ---- guardas de seguridad
  if (subs.some((s) => emails.get(s) === EMAIL_OWNER)) {
    return { status: 409, body: { ok: false, guardia: 'email_owner_en_duplicado', mensaje: 'El grupo objetivo contiene el correo del owner: NO se borra.' } };
  }
  const ownersFuera = await todas(db, "SELECT COUNT(*) n FROM players WHERE role = 'owner' AND auth0_sub NOT IN (" + en + ')', ...subs);
  if (!ownersFuera[0] || !ownersFuera[0].n) {
    return { status: 409, body: { ok: false, guardia: 'sin_owner_restante' } };
  }
  const cap = await todas(db, 'SELECT slug FROM integ_equipos WHERE capitan_sub IN (' + en + ')', ...subs);
  if (cap.length) {
    return { status: 409, body: { ok: false, guardia: 'capitanea_equipos', equipos: cap.map((c) => c.slug) } };
  }

  const conservada = porPid.get(PID_CONSERVAR);
  const conservadaSub = conservada && conservada.subs.length ? conservada.subs[0] : null;
  const ops = [];
  const resumen = { vinculos_reasignados: 0, vinculos_extra_borrados: 0, vinculos_nuevos: 0, canales: 'n/a' };

  // ---- XP: el máximo del duplicado pasa a la cuenta conservada (misma persona).
  const xpDup = Math.max(0, ...id.players.map((p) => p.xp || 0));
  if (xpDup > 0 && conservadaSub) {
    ops.push(db.prepare('UPDATE players SET xp = COALESCE(xp, 0) + ? WHERE auth0_sub IN (' + conservada.subs.map(() => '?').join(',') + ')').bind(xpDup, ...conservada.subs));
  }

  // ---- vínculos del duplicado → cuenta conservada (evita perder FACEIT/Discord/Twitch/Steam y futuros duplicados)
  if (conservadaSub) {
    const linksDup = await todas(db, 'SELECT auth0_sub, platform, handle, platform_user_id FROM vants_links WHERE auth0_sub IN (' + en + ')', ...subs);
    const existentes = new Set(
      (await todas(db, 'SELECT platform, platform_user_id FROM vants_links WHERE auth0_sub = ?', conservadaSub)).map((r) => r.platform + ':' + r.platform_user_id),
    );
    const vistas = new Set();
    for (const l of linksDup) {
      if (!l.platform_user_id) continue;
      const clave = l.platform + ':' + l.platform_user_id;
      if (existentes.has(clave) || vistas.has(clave)) {
        ops.push(db.prepare('DELETE FROM vants_links WHERE auth0_sub = ? AND platform = ? AND platform_user_id = ?').bind(l.auth0_sub, l.platform, l.platform_user_id));
        resumen.vinculos_extra_borrados++;
        continue;
      }
      vistas.add(clave);
      ops.push(db.prepare('UPDATE vants_links SET auth0_sub = ? WHERE auth0_sub = ? AND platform = ? AND platform_user_id = ?').bind(conservadaSub, l.auth0_sub, l.platform, l.platform_user_id));
      resumen.vinculos_reasignados++;
    }
    // Accesos (subs) del duplicado sin fila de vínculo (p. ej. segundo Twitch): crear uno para que
    // esos logins se fusionen con la cuenta conservada en el futuro en lugar de duplicarse.
    const esquema = await todas(db, 'PRAGMA table_info(vants_links)');
    const obligatorias = esquema.filter((c) => c.notnull && c.dflt_value === null).map((c) => c.name);
    const permitido = obligatorias.every((c) => ['auth0_sub', 'platform', 'handle'].includes(c) || c.name === 'platform_user_id');
    const handlePlat = {};
    for (const l of linksDup) if (l.handle) handlePlat[l.platform] = handlePlat[l.platform] || l.handle;
    for (const s of subs) {
      const m = String(s).match(/^(?:oauth2\|)?(twitch|discord)\|(\d+)$/);
      if (!m) continue;
      const clave = m[1] + ':' + m[2];
      if (existentes.has(clave) || vistas.has(clave)) continue;
      if (!permitido) { resumen.vinculos_nuevos = 'omitido_esquema'; continue; }
      vistas.add(clave);
      ops.push(db.prepare('INSERT INTO vants_links (id, auth0_sub, platform, handle, platform_user_id) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING')
        .bind(crypto.randomUUID(), conservadaSub, m[1], handlePlat[m[1]] || '', m[2]));
      resumen.vinculos_nuevos = (resumen.vinculos_nuevos || 0) + 1;
    }
    // Canales Twitch/Kick guardados: si la cuenta conservada no tenía, hereda los del duplicado.
    const canDup = await todas(db, 'SELECT auth0_sub FROM integ_canales WHERE auth0_sub IN (' + en + ')', ...subs);
    const canKept = await todas(db, 'SELECT auth0_sub FROM integ_canales WHERE auth0_sub = ?', conservadaSub);
    if (canDup.length && !canKept.length) {
      ops.push(db.prepare('UPDATE integ_canales SET auth0_sub = ? WHERE auth0_sub IN (' + en + ')').bind(conservadaSub, ...subs));
      resumen.canales = 'heredados';
    } else if (canDup.length) {
      resumen.canales = 'conservada_ya_tenía';
    }
  }

  // ---- borrado de todas las filas restantes del grupo duplicado
  ops.push(db.prepare('DELETE FROM players WHERE auth0_sub IN (' + en + ')').bind(...subs));
  ops.push(db.prepare('DELETE FROM vants_links WHERE auth0_sub IN (' + en + ')').bind(...subs));
  ops.push(db.prepare('DELETE FROM perfiles_publicos WHERE auth0_sub IN (' + en + ')').bind(...subs));
  ops.push(db.prepare('DELETE FROM integ_ranking WHERE auth0_sub IN (' + en + ')').bind(...subs));
  ops.push(db.prepare('DELETE FROM integ_canales WHERE auth0_sub IN (' + en + ')').bind(...subs));
  ops.push(db.prepare('DELETE FROM integ_notificaciones WHERE auth0_sub IN (' + en + ')').bind(...subs));
  ops.push(db.prepare('DELETE FROM integ_notif_lectura WHERE auth0_sub IN (' + en + ')').bind(...subs));
  ops.push(db.prepare('DELETE FROM integ_riot WHERE auth0_sub IN (' + en + ')').bind(...subs));
  ops.push(db.prepare('DELETE FROM integ_logros_ok WHERE auth0_sub IN (' + en + ')').bind(...subs));
  ops.push(db.prepare('DELETE FROM integ_faceit_equipo WHERE auth0_sub IN (' + en + ')').bind(...subs));
  ops.push(db.prepare('DELETE FROM integ_epic WHERE auth0_sub IN (' + en + ')').bind(...subs));
  ops.push(db.prepare('DELETE FROM integ_email_sub WHERE auth0_sub IN (' + en + ')').bind(...subs));
  ops.push(db.prepare('DELETE FROM integ_equipo_miembros WHERE auth0_sub IN (' + en + ')').bind(...subs));
  ops.push(db.prepare('DELETE FROM integ_clips WHERE auth0_sub IN (' + en + ')').bind(...subs));
  ops.push(db.prepare('DELETE FROM integ_foto WHERE pid = ?').bind(PID_DUPLICADO));
  ops.push(db.prepare('UPDATE integ_roster SET pid = NULL WHERE pid = ?').bind(PID_DUPLICADO));
  for (const p of id.players.filter((x) => !x.auth0_sub)) {
    ops.push(db.prepare('DELETE FROM players WHERE id = ? AND (auth0_sub IS NULL OR auth0_sub = \'\')').bind(p.id));
  }
  // pt_players creados a partir de los subs del duplicado (equipos), por si existieran.
  const ptPlayers = await todas(db, "SELECT id, external_id FROM pt_players WHERE source = 'vants'");
  for (const r of ptPlayers) {
    const dueño = String(r.external_id || '').split('|')[0];
    if (subs.includes(dueño)) ops.push(db.prepare('DELETE FROM pt_players WHERE id = ?').bind(r.id));
  }

  const res = await db.batch(ops);
  invalidarIdentidades();
  return {
    status: 200,
    body: { ok: true, borrado_pid: PID_DUPLICADO, conservado_pid: PID_CONSERVAR, conservado_sub_reasignado: mask(conservadaSub), subs_borrados: subs.length, xp_transferido: xpDup, ...resumen, operaciones: res.length },
  };
}
