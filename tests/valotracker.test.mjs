// Pruebas de VALORANT desde ValoTracker (roles del Discord de VANTS).
// D1 se simula con node:sqlite y la API de Discord con un fetch falso que usa
// los nombres de rol reales del servidor «VANTS Creators».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import {
  rangoDeRol, regionDeRol, nombreRango, leerServidor, sincronizarValotracker,
  valotrackerDe, rankingValorant, cronValotracker, rutasValotracker, CADA_MS,
} from '../integraciones/src/valotracker.js';
import { datosValorant, metricasValorant } from '../integraciones/src/juegos.js';

// ------------------------------------------------------------ D1 simulado
function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../integraciones/migraciones/009_valotracker.sql', import.meta.url), 'utf8'));
  db.exec(`
    CREATE TABLE vants_links (auth0_sub TEXT, platform TEXT, handle TEXT, platform_user_id TEXT, avatar_url TEXT);
    CREATE TABLE players (id INTEGER PRIMARY KEY, auth0_sub TEXT, discord_user_id TEXT, auth_user_id TEXT, stats TEXT);
    CREATE TABLE integ_riot (auth0_sub TEXT PRIMARY KEY, nombre TEXT NOT NULL, tag TEXT NOT NULL, region TEXT, puuid TEXT, verificado INTEGER NOT NULL DEFAULT 0, datos TEXT, actualizado TEXT);
    CREATE TABLE integ_estado (clave TEXT PRIMARY KEY, valor TEXT);
  `);
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => db.prepare(sql).run(...args),
  });
  return { raw: db, prepare: (sql) => stmt(sql), batch: async (ss) => { for (const s of ss) await s.run(); } };
}
const estado = async (env, clave, valor) => {
  if (valor === undefined) return (await env.DB.prepare('SELECT valor FROM integ_estado WHERE clave = ?').bind(clave).first())?.valor ?? null;
  await env.DB.prepare('INSERT INTO integ_estado (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor').bind(clave, String(valor)).run();
};

// ------------------------------------------------------------ Discord simulado
const ROLES = [
  { id: 'r0', name: '@everyone' }, { id: 'rvt', name: 'ValoTracker' }, { id: 'rown', name: 'Owner' },
  { id: 'rrad', name: 'Radiante' }, { id: 'rinm', name: 'Inmortal' }, { id: 'rasc', name: 'Ascendente' },
  { id: 'rdia', name: 'Diamante' }, { id: 'rpla', name: 'Platino' }, { id: 'roro', name: 'Oro' },
  { id: 'rpta', name: 'Plata' }, { id: 'rbro', name: 'Bronce' }, { id: 'rhie', name: 'Hierro' },
  { id: 'rlat', name: 'Latinoamerica' }, { id: 'rfc', name: 'FACEIT' },
];
const MIEMBROS = [
  { user: { id: '100' }, roles: ['rpta', 'rlat'] },
  { user: { id: '200' }, roles: ['rbro', 'rasc'] }, // dos rangos: gana el más alto
  { user: { id: '300' }, roles: ['rlat'] }, // sin rango
  { user: { id: '999', bot: true }, roles: ['rvt'] },
];
function discordFalso({ roles = ROLES, miembros = MIEMBROS, llamadas = [] } = {}) {
  return async (url, init) => {
    llamadas.push({ url: String(url), auth: init.headers.Authorization });
    if (String(url).endsWith('/roles')) return Response.json(roles);
    if (String(url).includes('/members?')) return Response.json(miembros);
    return new Response('no', { status: 404 });
  };
}
const ENV = (DB) => ({ DB, DISCORD_BOT_TOKEN: 'x' });

// ------------------------------------------------------------ pruebas
test('rangoDeRol reconoce los roles de ValoTracker en español e inglés, con y sin división', () => {
  assert.deepEqual(rangoDeRol('Plata'), { tier_id: 9, division: null, grupo: 'Plata' });
  assert.deepEqual(rangoDeRol('Plata 2'), { tier_id: 10, division: 2, grupo: 'Plata' });
  assert.deepEqual(rangoDeRol('Ascendant 3'), { tier_id: 23, division: 3, grupo: 'Ascendente' });
  assert.equal(rangoDeRol('💎 Diamante').tier_id, 18);
  assert.equal(rangoDeRol('Radiante').tier_id, 27);
  assert.equal(rangoDeRol('Inmortal').tier_id, 24);
  assert.equal(rangoDeRol('Owner'), null);
  assert.equal(rangoDeRol('Platino Fan Club'), null);
  assert.equal(rangoDeRol('VANTS PRO'), null);
});

test('regionDeRol y nombreRango', () => {
  assert.equal(regionDeRol('Latinoamérica'), 'latam');
  assert.equal(regionDeRol('Europe'), 'eu');
  assert.equal(regionDeRol('FACEIT'), null);
  assert.equal(nombreRango(9, null), 'Plata');
  assert.equal(nombreRango(10, 2), 'Plata 2');
  assert.equal(nombreRango(27, null), 'Radiante');
  assert.equal(nombreRango(99, null), null);
});

test('leerServidor: rango más alto, región, ignora bots y usa el token del bot', async () => {
  const llamadas = [];
  const s = await leerServidor(ENV(null), { fetchImpl: discordFalso({ llamadas }) });
  assert.equal(s.guild, '1546641331927908472');
  assert.equal(s.roles_rango, 9);
  assert.deepEqual(s.miembros, [
    { discord_id: '100', tier_id: 9, division: null, region: 'latam' },
    { discord_id: '200', tier_id: 21, division: null, region: null },
    { discord_id: '300', tier_id: null, division: null, region: 'latam' },
  ]);
  assert.ok(llamadas.every((l) => l.auth === 'Bot x'));
});

test('sincronizar guarda en D1 y marca fuera a quien ya no está', async () => {
  const DB = d1();
  let r = await sincronizarValotracker(ENV(DB), { fetchImpl: discordFalso() });
  assert.deepEqual(r, { ok: true, miembros: 3, con_rango: 2, roles_rango: 9 });
  assert.equal(DB.raw.prepare('SELECT tier_id FROM integ_valotracker WHERE discord_id = ?').get('100').tier_id, 9);
  await new Promise((ok) => setTimeout(ok, 5));
  r = await sincronizarValotracker(ENV(DB), { fetchImpl: discordFalso({ miembros: [MIEMBROS[1]] }) });
  const fuera = DB.raw.prepare('SELECT tier_id, fuera FROM integ_valotracker WHERE discord_id = ?').get('100');
  assert.deepEqual({ ...fuera }, { tier_id: null, fuera: 1 });
});

test('si ValoTracker renombra los roles no se borra nada', async () => {
  const DB = d1();
  await sincronizarValotracker(ENV(DB), { fetchImpl: discordFalso() });
  const r = await sincronizarValotracker(ENV(DB), { fetchImpl: discordFalso({ roles: [{ id: 'rpta', name: 'Rango ???' }] }) });
  assert.equal(r.ok, false);
  assert.equal(r.error, 'sin_roles_de_rango');
  assert.equal(DB.raw.prepare('SELECT tier_id FROM integ_valotracker WHERE discord_id = ?').get('100').tier_id, 9);
});

test('sin token del bot no llama a Discord', async () => {
  const r = await sincronizarValotracker({ DB: d1() }, { fetchImpl: () => { throw new Error('no debería'); } });
  assert.deepEqual(r, { ok: false, error: 'falta_DISCORD_BOT_TOKEN' });
});

test('datosValorant: rango de ValoTracker por el Discord vinculado + Riot ID opcional', async () => {
  const DB = d1();
  await sincronizarValotracker(ENV(DB), { fetchImpl: discordFalso() });
  DB.raw.prepare("INSERT INTO vants_links VALUES ('google-oauth2|a', 'discord', 'feiss', '100', NULL)").run();
  DB.raw.prepare("INSERT INTO integ_riot (auth0_sub, nombre, tag, actualizado) VALUES ('google-oauth2|a', 'feistv', '000', datetime('now'))").run();
  const d = await datosValorant({ DB }, 'google-oauth2|a');
  assert.equal(d.fuente, 'valotracker');
  assert.equal(d.tier, 'Plata');
  assert.equal(d.tier_id, 9);
  assert.equal(d.region, 'latam');
  assert.equal(d.riot, 'feistv#000');
  assert.match(d.actualizado, /Z$/);
  // métricas para los logros: solo rango
  const v = metricasValorant(d);
  assert.equal(v.tier, 9);
  assert.equal(v.pico, 9);
  // acceso directo con Discord (sub discord|id) sin vants_links
  assert.equal((await datosValorant({ DB }, 'oauth2|discord|200')).tier, 'Ascendente');
});

test('datosValorant: avisos cuando falta algo', async () => {
  const DB = d1();
  await sincronizarValotracker(ENV(DB), { fetchImpl: discordFalso() });
  assert.equal((await datosValorant({ DB }, 'google-oauth2|sin')).aviso, 'sin_discord');
  DB.raw.prepare("INSERT INTO vants_links VALUES ('g|fuera', 'discord', 'x', '555', NULL)").run();
  assert.equal((await datosValorant({ DB }, 'g|fuera')).aviso, 'no_en_servidor');
  DB.raw.prepare("INSERT INTO vants_links VALUES ('g|norol', 'discord', 'x', '300', NULL)").run();
  const d = await datosValorant({ DB }, 'g|norol');
  assert.equal(d.fuente, 'pendiente');
  assert.equal(d.aviso, 'sin_rol_valotracker');
  assert.equal(metricasValorant(d), null);
  const vt = await valotrackerDe(DB, 'g|norol');
  assert.equal(vt.en_servidor, true);
  assert.equal(vt.tier_id, null);
  assert.equal(vt.region, 'latam');
});

test('rankingValorant ordena por rango y solo incluye cuentas de VANTS', async () => {
  const DB = d1();
  await sincronizarValotracker(ENV(DB), { fetchImpl: discordFalso() });
  const identidades = async () => ({ lista: [
    { pid: 'p1', nick: 'Ana', subs: ['google-oauth2|a'], links: [{ platform: 'discord', platform_user_id: '100' }], players: [] },
    { pid: 'p2', nick: 'Beto', subs: ['oauth2|discord|200'], links: [], players: [] },
    { pid: 'p3', nick: 'Caro', subs: ['g|c'], links: [], players: [{ auth_user_id: 'discord:300' }] },
    { pid: 'p4', nick: 'Dani', subs: ['g|d'], links: [], players: [] },
  ] });
  const r = await rankingValorant({ DB }, identidades);
  assert.deepEqual(r.map((x) => [x.nick, x.tier]), [['Beto', 'Ascendente'], ['Ana', 'Plata']]);
  assert.match(r[0].icono, /competitivetiers\/.+\/21\/largeicon\.png$/);
});

test('cronValotracker respeta el intervalo y guarda el estado', async () => {
  const DB = d1();
  const env = ENV(DB);
  const ahora = Date.parse('2026-12-01T10:00:00Z');
  const a = await cronValotracker(env, estado, { fetchImpl: discordFalso(), ahora });
  assert.equal(a.ok, true);
  const b = await cronValotracker(env, estado, { fetchImpl: discordFalso(), ahora: ahora + 60_000 });
  assert.equal(b.omitido, true);
  const c = await cronValotracker(env, estado, { fetchImpl: async () => new Response('', { status: 503 }), ahora: ahora + CADA_MS + 1 });
  assert.equal(c.ok, false);
  assert.equal(c.error, 'discord_503');
  assert.equal(c.ultimo_ok, new Date(ahora).toISOString());
});

test('rutas: ranking y estado públicos, sincronizar solo owner', async () => {
  const DB = d1();
  const env = ENV(DB);
  await cronValotracker(env, estado, { fetchImpl: discordFalso() });
  const H = {
    json: (b, s = 200, h = {}) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', ...h } }),
    cacheado: async (_k, _ms, fn) => fn(),
    usuario: async () => 'g|nadie',
    esOwner: async () => false,
    estado,
    identidades: async () => ({ lista: [] }),
  };
  const url = new URL('https://int.vants.cc/x');
  const rk = await rutasValotracker(new Request(url), env, url, '/valorant/ranking', 'GET', H);
  assert.equal(rk.status, 200);
  assert.deepEqual((await rk.json()).jugadores, []);
  const es = await (await rutasValotracker(new Request(url), env, url, '/valorant/estado', 'GET', H)).json();
  assert.equal(es.ultima.ok, true);
  assert.equal(es.ultima.con_rango, 2);
  const s = await rutasValotracker(new Request(url, { method: 'POST' }), env, url, '/valorant/sincronizar', 'POST', H);
  assert.equal(s.status, 403);
  assert.equal(await rutasValotracker(new Request(url), env, url, '/valorant', 'GET', H), null);
});
