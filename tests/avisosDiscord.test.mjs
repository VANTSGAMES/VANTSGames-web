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
