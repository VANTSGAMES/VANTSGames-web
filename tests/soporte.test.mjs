// Pruebas del soporte web (/soporte): D1 con node:sqlite, Discord simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { validarConsulta, mensajeStaff, rutasSoporte, MAX_DIA } from '../integraciones/src/soporte.js';

function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../integraciones/migraciones/010_soporte.sql', import.meta.url), 'utf8'));
  db.exec(`CREATE TABLE discord_channels (category TEXT, channel_id TEXT);
           INSERT INTO discord_channels VALUES ('staff', '777');
           CREATE TABLE vants_links (auth0_sub TEXT, platform TEXT, handle TEXT, platform_user_id TEXT, avatar_url TEXT);
           CREATE TABLE players (id INTEGER PRIMARY KEY, auth0_sub TEXT, discord_user_id TEXT, auth_user_id TEXT);
           INSERT INTO vants_links VALUES ('g|a', 'discord', 'feiss', '123', NULL);`);
  const st = (sql, a = []) => ({ bind: (...x) => st(sql, x), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => db.prepare(sql).run(...a) });
  return { raw: db, prepare: (sql) => st(sql) };
}
const H = { json: (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } }), usuario: async () => 'g|a' };
const url = new URL('https://int.vants.cc/soporte');
const post = (body) => new Request(url, { method: 'POST', body: JSON.stringify(body) });
const BUENA = { categoria: 'Torneos y equipos', asunto: 'No me sale el bracket', mensaje: 'Me inscribí en la copa y no aparezco en el bracket @everyone' };

test('validarConsulta: categoría, longitudes y limpieza de @everyone', () => {
  assert.equal(validarConsulta({ ...BUENA, categoria: 'Hackeo' }).error, 'categoria_invalida');
  assert.equal(validarConsulta({ ...BUENA, asunto: 'ab' }).error, 'asunto_corto');
  assert.equal(validarConsulta({ ...BUENA, mensaje: 'corto' }).error, 'mensaje_corto');
  const ok = validarConsulta(BUENA);
  assert.equal(ok.categoria, 'Torneos y equipos');
  assert.match(ok.mensaje, /@​everyone/);
});

test('mensajeStaff: menciona solo el rol de soporte y enlaza al usuario', () => {
  const m = mensajeStaff({ id: 'VNT-123456', nick: 'FE1SS', ...validarConsulta(BUENA) }, { rolSoporte: '99', discordId: '123', perfilUrl: 'https://vants.cc/u/x' });
  assert.equal(m.content, '<@&99> nueva consulta desde la web');
  assert.deepEqual(m.allowed_mentions, { parse: [], roles: ['99'], users: [] });
  assert.match(m.embeds[0].title, /^🎫 VNT-123456 · /);
  assert.deepEqual(m.embeds[0].fields.map((f) => f.value), ['Torneos y equipos', 'FE1SS · [perfil](https://vants.cc/u/x)', '<@123>']);
});

test('POST /soporte guarda, avisa al canal de staff y aparece en /soporte/mios', async () => {
  const DB = d1();
  const llamadas = [];
  const fetchImpl = async (u, init = {}) => {
    llamadas.push({ u: String(u), body: init.body ? JSON.parse(init.body) : null });
    if (String(u).endsWith('/roles')) return Response.json([{ id: '99', name: '🛟 Soporte' }]);
    return Response.json({ id: 'msg1' });
  };
  const env = { DB, DISCORD_BOT_TOKEN: 't' };
  const r = await rutasSoporte(post(BUENA), env, url, '/soporte', 'POST', H, { fetchImpl, nickDe: async () => 'FE1SS', pidDe: async () => 'pid1' });
  const j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.avisado, true);
  assert.match(j.id, /^VNT-\d{6}$/);
  const msg = llamadas.find((l) => l.u.endsWith('/channels/777/messages'));
  assert.ok(msg, 'publica en el canal de staff');
  assert.equal(msg.body.content, '<@&99> nueva consulta desde la web');
  assert.equal(DB.raw.prepare('SELECT discord_msg FROM integ_soporte WHERE id = ?').get(j.id).discord_msg, 'msg1');
  const mios = await (await rutasSoporte(new Request(url), env, url, '/soporte/mios', 'GET', H)).json();
  assert.equal(mios.consultas.length, 1);
  assert.equal(mios.consultas[0].estado_txt, 'Recibida');
  assert.match(mios.consultas[0].creado, /Z$/);
});

test('si Discord falla la consulta se guarda igual (avisado: false)', async () => {
  const DB = d1();
  const r = await rutasSoporte(post(BUENA), { DB, DISCORD_BOT_TOKEN: 't' }, url, '/soporte', 'POST', H, { fetchImpl: async () => new Response('', { status: 503 }) });
  const j = await r.json();
  assert.equal(j.ok, true);
  assert.equal(j.avisado, false);
  assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM integ_soporte').get().n, 1);
});

test('límite de consultas por día y datos inválidos', async () => {
  const DB = d1();
  const env = { DB };
  for (let i = 0; i < MAX_DIA; i++) assert.equal((await rutasSoporte(post(BUENA), env, url, '/soporte', 'POST', H)).status, 200);
  const r = await rutasSoporte(post(BUENA), env, url, '/soporte', 'POST', H);
  assert.equal(r.status, 429);
  assert.equal((await rutasSoporte(post({ ...BUENA, asunto: '' }), { DB: d1() }, url, '/soporte', 'POST', H)).status, 400);
  assert.equal(await rutasSoporte(new Request(url), env, url, '/otra', 'GET', H), null);
});
