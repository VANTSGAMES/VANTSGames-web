// Pruebas del aviso de clips a Discord (sin red: fetch y D1 simulados).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mensajeClip, avisarClipDiscord } from '../integraciones/src/avisosDiscord.js';

const CLIP = { id: 'c1', nick: 'FE1SS', url: 'https://int.vants.cc/clips/archivo/c1', plataforma: 'subido', miniatura: 'https://int.vants.cc/clips/mini/c1', titulo: 'Ace en Bind @everyone', juego: 'valorant', publico: 1 };
const db = (canal) => ({ prepare: () => ({ first: async () => (canal ? { channel_id: canal } : null) }) });

test('mensajeClip: embed con juego, miniatura, botones y sin menciones', () => {
  const m = mensajeClip(CLIP, 'https://vants.cc/u/abc');
  const e = m.embeds[0];
  assert.match(e.title, /^🎬 Ace en Bind @​everyone$/); // @everyone neutralizado
  assert.equal(e.author.name, 'FE1SS');
  assert.equal(e.url, 'https://vants.cc/u/abc');
  assert.deepEqual(e.fields.map((f) => f.value), ['VALORANT', 'Subido a VANTS']);
  assert.equal(e.image.url, CLIP.miniatura);
  assert.deepEqual(m.components[0].components.map((b) => b.url), [CLIP.url, 'https://vants.cc/u/abc']);
  assert.deepEqual(m.allowed_mentions, { parse: [] });
});

test('avisarClipDiscord publica en el canal de clips con el token del bot', async () => {
  let llamada = null;
  const r = await avisarClipDiscord({ DB: db('1565139248485630083'), DISCORD_BOT_TOKEN: 'tok' }, CLIP, {
    pid: 'abc',
    fetchImpl: async (url, init) => { llamada = { url, init }; return new Response('{}', { status: 200 }); },
  });
  assert.equal(r.enviado, true);
  assert.equal(llamada.url, 'https://discord.com/api/v10/channels/1565139248485630083/messages');
  assert.equal(llamada.init.headers.Authorization, 'Bot tok');
  assert.equal(JSON.parse(llamada.init.body).embeds[0].author.name, 'FE1SS');
});

test('no publica clips privados, sin token o sin canal', async () => {
  const nunca = () => { throw new Error('no debería llamar a Discord'); };
  assert.equal((await avisarClipDiscord({ DB: db('1'), DISCORD_BOT_TOKEN: 't' }, { ...CLIP, publico: 0 }, { fetchImpl: nunca })).motivo, 'privado');
  assert.equal((await avisarClipDiscord({ DB: db('1') }, CLIP, { fetchImpl: nunca })).motivo, 'falta_DISCORD_BOT_TOKEN');
  assert.equal((await avisarClipDiscord({ DB: db(null), DISCORD_BOT_TOKEN: 't' }, CLIP, { fetchImpl: nunca })).motivo, 'sin_canal_clips');
});
 claude/clips-a-discord


// ---------------------------------------------------------------- cron de clips
import { DatabaseSync } from 'node:sqlite';
import { avisarClipsNuevos } from '../integraciones/src/avisosDiscord.js';

function d1Clips() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE integ_clips (id TEXT PRIMARY KEY, auth0_sub TEXT, nick TEXT, url TEXT, plataforma TEXT, embed TEXT, miniatura TEXT, titulo TEXT, juego TEXT, publico INTEGER, creado TEXT, video TEXT);
           CREATE TABLE discord_channels (category TEXT, channel_id TEXT);
           CREATE TABLE integ_estado (clave TEXT PRIMARY KEY, valor TEXT);
           INSERT INTO discord_channels VALUES ('clips', '999');`);
  const st = (sql, a = []) => ({ bind: (...x) => st(sql, x), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => db.prepare(sql).run(...a) });
  return { raw: db, prepare: (sql) => st(sql) };
}
const estadoMem = async (env, k, v) => {
  if (v === undefined) return (await env.DB.prepare('SELECT valor FROM integ_estado WHERE clave = ?').bind(k).first())?.valor ?? null;
  await env.DB.prepare('INSERT INTO integ_estado VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor').bind(k, v).run();
};
const clipFila = (db, id, plat, creado, url, publico = 1) => db.raw.prepare('INSERT INTO integ_clips (id, auth0_sub, nick, url, plataforma, titulo, juego, publico, creado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, 'g|a', 'FE1SS', url, plat, 'Clip ' + id, 'valorant', publico, creado);

test('cron de clips: arranca sin backlog y anuncia solo clips subidos y públicos, una vez', async () => {
  const DB = d1Clips();
  const enviados = [];
  const fetchImpl = async (_u, init) => { enviados.push(JSON.parse(init.body)); return new Response('{}', { status: 200 }); };
  const env = { DB, DISCORD_BOT_TOKEN: 't' };
  clipFila(DB, 'viejo', 'subido', '2026-12-01 10:00:00', 'https://clips.vants.cc/v1/archivo/viejo');
  assert.equal((await avisarClipsNuevos(env, estadoMem, { fetchImpl, ahora: new Date('2026-12-02T04:00:00Z') })).motivo, 'inicio');
  clipFila(DB, 'a', 'subido', '2026-12-02 05:00:00', 'https://clips.vants.cc/v1/archivo/a');
  clipFila(DB, 'b', 'youtube', '2026-12-02 05:01:00', 'https://www.youtube.com/shorts/x');
  clipFila(DB, 'c', 'subido', '2026-12-02 05:02:00', 'https://int.vants.cc/clips/archivo/c', 0);
  clipFila(DB, 'd', 'subido', '2026-12-02 05:02:00', 'https://int.vants.cc/clips/archivo/d');
  const r = await avisarClipsNuevos(env, estadoMem, { fetchImpl, pidDe: async () => 'pid1' });
  assert.equal(r.anunciados, 2);
  assert.deepEqual(enviados.map((m) => m.embeds[0].title), ['🎬 Clip a', '🎬 Clip d']);
  assert.equal(enviados[0].embeds[0].fields[1].value, 'VANTS PC');
  assert.equal(enviados[0].embeds[0].url, 'https://vants.cc/u/pid1');
  assert.equal((await avisarClipsNuevos(env, estadoMem, { fetchImpl })).anunciados, 0); // no repite
});

test('cron de clips: si Discord falla no avanza el cursor', async () => {
  const DB = d1Clips();
  const env = { DB, DISCORD_BOT_TOKEN: 't' };
  await avisarClipsNuevos(env, estadoMem, { ahora: new Date('2026-12-02T04:00:00Z') });
  clipFila(DB, 'a', 'subido', '2026-12-02 05:00:00', 'https://clips.vants.cc/v1/archivo/a');
  const r = await avisarClipsNuevos(env, estadoMem, { fetchImpl: async () => new Response('', { status: 503 }) });
  assert.deepEqual(r, { anunciados: 0, motivo: 'http_503' });
  let n = 0;
  await avisarClipsNuevos(env, estadoMem, { fetchImpl: async () => { n++; return new Response('{}', { status: 200 }); } });
  assert.equal(n, 1);
});
 main
