// Pruebas del formulario de marcas (/marcas): D1 con node:sqlite, Discord simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { validarPropuesta, mensajeMarca, rutasMarcas, LIMITES } from '../integraciones/src/marcas.js';

function d1(canales = [['marcas', '555'], ['staff', '777']]) {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../integraciones/migraciones/011_marcas.sql', import.meta.url), 'utf8'));
  db.exec('CREATE TABLE discord_channels (category TEXT, channel_id TEXT);');
  for (const [c, id] of canales) db.prepare('INSERT INTO discord_channels VALUES (?, ?)').run(c, id);
  const st = (sql, a = []) => ({ bind: (...x) => st(sql, x), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => db.prepare(sql).run(...a) });
  return { raw: db, prepare: (sql) => st(sql) };
}
const H = { json: (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } }) };
const url = new URL('https://int.vants.cc/marcas');
const AHORA = 1_800_000_000_000;
const BUENA = { empresa: 'Marca Test', contacto: 'Ana Pérez', email: 'ana@marca.test', web: 'marca.test', tipo: 'Patrocinio', nivel: 'Oro', mensaje: 'Queremos patrocinar un torneo de VALORANT @everyone', sitio: '', abierto: AHORA - 10_000 };
const post = (body, ip = '1.2.3.4') => new Request(url, { method: 'POST', body: JSON.stringify(body), headers: { 'cf-connecting-ip': ip } });

test('validarPropuesta: campos, web normalizada y anti-spam', () => {
  const ok = validarPropuesta(BUENA, AHORA);
  assert.equal(ok.web, 'https://marca.test/');
  assert.match(ok.mensaje, /@​everyone/);
  assert.equal(validarPropuesta({ ...BUENA, email: 'no-es-email' }, AHORA).error, 'email_invalido');
  assert.equal(validarPropuesta({ ...BUENA, tipo: 'Venta' }, AHORA).error, 'tipo_invalido');
  assert.equal(validarPropuesta({ ...BUENA, mensaje: 'hola' }, AHORA).error, 'mensaje_corto');
  assert.equal(validarPropuesta({ ...BUENA, sitio: 'http://spam' }, AHORA).error, 'spam');
  assert.equal(validarPropuesta({ ...BUENA, abierto: AHORA - 500 }, AHORA).error, 'demasiado_rapido');
  assert.equal(validarPropuesta({ ...BUENA, nivel: 'Diamante' }, AHORA).nivel, null);
});

test('mensajeMarca: embed con todos los datos y sin menciones', () => {
  const m = mensajeMarca({ id: 'MRC-123456', ...validarPropuesta(BUENA, AHORA) });
  assert.equal(m.embeds[0].title, '🤝 MRC-123456 · Patrocinio: Marca Test');
  assert.deepEqual(m.embeds[0].fields.map((f) => f.value), ['[Marca Test](https://marca.test/)', 'Ana Pérez', 'ana@marca.test', 'Patrocinio', 'Oro']);
  assert.deepEqual(m.allowed_mentions, { parse: [] });
});

test('POST /marcas guarda y publica en el canal de marcas', async () => {
  const DB = d1();
  const llamadas = [];
  const fetchImpl = async (u, init) => { llamadas.push({ u: String(u), body: JSON.parse(init.body) }); return Response.json({ id: 'msg9' }); };
  const r = await rutasMarcas(post(BUENA), { DB, DISCORD_BOT_TOKEN: 't' }, url, '/marcas', 'POST', H, { fetchImpl, ahora: AHORA });
  const j = await r.json();
  assert.equal(r.status, 200);
  assert.match(j.id, /^MRC-\d{6}$/);
  assert.equal(llamadas[0].u, 'https://discord.com/api/v10/channels/555/messages');
  const fila = DB.raw.prepare('SELECT empresa, email, discord_msg, ip_hash FROM integ_marcas').get();
  assert.equal(fila.discord_msg, 'msg9');
  assert.notEqual(fila.ip_hash, '1.2.3.4'); // la IP se guarda como hash
});

test('sin canal de marcas usa el de staff; si Discord falla se guarda igual', async () => {
  const DB = d1([['staff', '777']]);
  let canal = null;
  await rutasMarcas(post(BUENA), { DB, DISCORD_BOT_TOKEN: 't' }, url, '/marcas', 'POST', H, { fetchImpl: async (u) => { canal = String(u); return Response.json({ id: 'x' }); }, ahora: AHORA });
  assert.match(canal, /channels\/777\//);
  const DB2 = d1();
  const r = await rutasMarcas(post(BUENA), { DB: DB2, DISCORD_BOT_TOKEN: 't' }, url, '/marcas', 'POST', H, { fetchImpl: async () => new Response('', { status: 503 }), ahora: AHORA });
  assert.equal((await r.json()).ok, true);
  assert.equal(DB2.raw.prepare('SELECT COUNT(*) n FROM integ_marcas').get().n, 1);
});

test('spam: el campo trampa responde ok sin guardar; límite por IP', async () => {
  const DB = d1();
  const r = await rutasMarcas(post({ ...BUENA, sitio: 'bot' }), { DB }, url, '/marcas', 'POST', H, { ahora: AHORA });
  assert.equal((await r.json()).ok, true);
  assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM integ_marcas').get().n, 0);
  for (let i = 0; i < LIMITES.ipHora; i++) assert.equal((await rutasMarcas(post(BUENA), { DB }, url, '/marcas', 'POST', H, { ahora: AHORA })).status, 200);
  assert.equal((await rutasMarcas(post(BUENA), { DB }, url, '/marcas', 'POST', H, { ahora: AHORA })).status, 429);
  assert.equal((await rutasMarcas(post(BUENA, '9.9.9.9'), { DB }, url, '/marcas', 'POST', H, { ahora: AHORA })).status, 200); // otra IP sí
  assert.equal((await rutasMarcas(new Request(url), { DB }, url, '/marcas', 'GET', H)).status, 405);
  assert.equal(await rutasMarcas(new Request(url), { DB }, url, '/otra', 'GET', H), null);
});
