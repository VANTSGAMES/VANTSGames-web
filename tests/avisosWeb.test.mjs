// Pruebas de los avisos de la web al staff en Discord (sin red: fetch y D1 simulados).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mensajeAviso, avisarCanal, avisarErrorWeb, registrarIA, resumenIA, vigilarNovedades, correoOculto, importe, FUENTES } from '../integraciones/src/avisosWeb.js';

const CANALES = { pagos: '111', solicitudes: '222', contratos: '333', errores: '444', ia: '555' };

// D1 simulado: discord_channels + filas por fuente (según el FROM de la consulta).
function dbFalsa(filas = {}) {
  return {
    prepare(sql) {
      let args = [];
      const st = {
        bind(...a) { args = a; return st; },
        async first() {
          if (sql.includes('FROM discord_channels')) return CANALES[args[0]] ? { channel_id: CANALES[args[0]] } : null;
          return null;
        },
        async all() {
          const tabla = /FROM (\w+)/.exec(sql)[1];
          const [desde] = args;
          return { results: (filas[tabla] || []).filter((r) => r.creado > desde) };
        },
      };
      return st;
    },
  };
}
const memoria = () => { const m = new Map(); return async (_env, k, v) => { if (v === undefined) return m.has(k) ? m.get(k) : null; m.set(k, v); }; };
const fetchQueGuarda = (lista, status = 200) => async (url, init) => { lista.push({ url, body: JSON.parse(init.body), auth: init.headers.Authorization }); return new Response('{}', { status }); };

test('mensajeAviso: neutraliza menciones y omite campos vacíos', () => {
  const m = mensajeAviso('pagos', { titulo: 'Hola @everyone <@123>', campos: [{ nombre: 'A', valor: '' }, { nombre: 'B', valor: 'x' }] });
  assert.match(m.embeds[0].title, /^💳 Hola @​everyone @usuario$/);
  assert.deepEqual(m.embeds[0].fields.map((f) => f.name), ['B']);
  assert.deepEqual(m.allowed_mentions, { parse: [] });
});

test('correoOculto e importe', () => {
  assert.equal(correoOculto('feispla@gmail.com'), 'fe***@gmail.com');
  assert.equal(correoOculto('no-es-correo'), '—');
  assert.equal(importe(999, 'usd'), '9.99 USD');
});

test('avisarCanal: publica en el canal de la categoría con el token del bot', async () => {
  const env = { DB: dbFalsa(), DISCORD_BOT_TOKEN: 'tok' };
  const enviados = [];
  const r = await avisarCanal(env, 'errores', { titulo: 'x' }, { fetchImpl: fetchQueGuarda(enviados) });
  assert.equal(r.enviado, true);
  assert.equal(enviados[0].url, 'https://discord.com/api/v10/channels/444/messages');
  assert.equal(enviados[0].auth, 'Bot tok');
  assert.deepEqual(await avisarCanal({ DB: dbFalsa() }, 'errores', {}), { enviado: false, motivo: 'falta_DISCORD_BOT_TOKEN' });
  assert.equal((await avisarCanal(env, 'nada', {}, { fetchImpl: fetchQueGuarda([]) })).motivo, 'sin_canal_nada');
});

test('avisarErrorWeb: agrupa por ruta (un aviso cada 15 min)', async () => {
  const env = { DB: dbFalsa(), DISCORD_BOT_TOKEN: 'tok' };
  const estado = memoria();
  const enviados = [];
  const opts = { fetchImpl: fetchQueGuarda(enviados), ahora: new Date('2026-12-10T05:00:00Z') };
  await avisarErrorWeb(env, estado, { metodo: 'GET', ruta: '/clips/archivo/0123456789abcdef', error: 'boom' }, opts);
  const r2 = await avisarErrorWeb(env, estado, { metodo: 'GET', ruta: '/clips/archivo/fedcba9876543210', error: 'boom' }, opts);
  assert.equal(enviados.length, 1);
  assert.equal(r2.motivo, 'repetido');
  assert.match(enviados[0].body.embeds[0].fields[0].value, /GET \/clips\/archivo\/:id/);
  await avisarErrorWeb(env, estado, { ruta: '/x', error: 'boom' }, { ...opts, ahora: new Date('2026-12-10T05:20:00Z') });
  assert.equal(enviados.length, 2);
});

test('registrarIA: cuenta el uso y solo avisa al momento si falla o usa el respaldo', async () => {
  const env = { DB: dbFalsa(), DISCORD_BOT_TOKEN: 'tok' };
  const estado = memoria();
  const enviados = [];
  const ahora = new Date('2026-12-10T05:10:00Z');
  const opts = { fetchImpl: fetchQueGuarda(enviados), ahora };
  await registrarIA(env, estado, { ok: true, modelo: 'gemini-rapido' }, opts);
  assert.equal(enviados.length, 0);
  await registrarIA(env, estado, { ok: true, modelo: 'gemini-experto', respaldo: true }, opts);
  await registrarIA(env, estado, { ok: false, modelo: 'gemini-experto', respaldo: true, error: 'gemini_503' }, opts);
  assert.equal(enviados.length, 2);
  assert.match(enviados[1].body.embeds[0].title, /Gemini no respondió/);
  const uso = JSON.parse(await estado(env, 'ia_uso:2026-12-10T05'));
  assert.deepEqual(uso, { consultas: 3, respaldo: 2, fallos: 1, modelos: { 'gemini-rapido': 1, 'gemini-experto': 2 } });

  // Resumen de la hora anterior, una sola vez.
  const despues = { fetchImpl: fetchQueGuarda(enviados), ahora: new Date('2026-12-10T06:05:00Z') };
  const r = await resumenIA(env, estado, despues);
  assert.equal(r.enviado, true);
  assert.match(enviados[2].body.embeds[0].title, /resumen 05:00 UTC/);
  assert.equal(enviados[2].body.embeds[0].fields[0].value, '3');
  assert.equal((await resumenIA(env, estado, despues)).motivo, 'hecho');
});

test('vigilarNovedades: arranca en «ahora», luego reparte pagos, solicitudes y contratos', async () => {
  const filas = { purchases: [], vants_formularios_envios: [], banter_requests: [] };
  const env = { DB: dbFalsa(filas), DISCORD_BOT_TOKEN: 'tok' };
  const estado = memoria();
  const enviados = [];
  const inicio = await vigilarNovedades(env, estado, { fetchImpl: fetchQueGuarda(enviados), ahora: new Date('2026-12-10T05:00:00Z') });
  assert.deepEqual(inicio, { pagos: 'inicio', formularios: 'inicio', solicitudes_pc: 'inicio' });
  assert.equal(JSON.parse(await estado(env, 'avisos_pagos')).creado, '2026-12-10 05:00:00');
  assert.equal(JSON.parse(await estado(env, 'avisos_formularios')).creado, '2026-12-10T05:00:00Z');

  filas.purchases.push({ id: 'p1', product: 'VANTS Nitro', tier: 'nitro', amount_cents: 499, currency: 'usd', payment_provider: 'stripe', payment_status: 'paid', period: 'mo', creado: '2026-12-10 05:01:00' });
  filas.vants_formularios_envios.push(
    { id: 'f1', tipo: 'inscripcion', nombre: 'Ana', email: 'ana@vants.cc', torneo_slug: 'copa-1', creado: '2026-12-10T05:02:00Z' },
    { id: 'f2', tipo: 'patrocinio', nombre: 'Marca SA', email: 'hola@marca.com', organizacion: 'Marca SA', creado: '2026-12-10T05:03:00Z' },
  );
  filas.banter_requests.push({ id: 'b1', requester: 'Luis', email: 'luis@x.com', request_type: 'Soporte', summary: 'No abre', creado: '2026-12-10T05:04:00Z' });
  const r = await vigilarNovedades(env, estado, { fetchImpl: fetchQueGuarda(enviados) });
  assert.deepEqual(r, { pagos: 1, formularios: 2, solicitudes_pc: 1 });
  const canales = enviados.map((e) => e.url.split('/')[6]);
  assert.deepEqual(canales, ['111', '222', '333', '222']);
  assert.match(enviados[0].body.embeds[0].title, /Pago recibido: VANTS Nitro/);
  assert.ok(!JSON.stringify(enviados).includes('ana@vants.cc'), 'no publica correos completos');
  assert.equal(JSON.parse(await estado(env, 'avisos_formularios')).id, 'f2');
});

test('vigilarNovedades: si Discord falla, el cursor no avanza', async () => {
  const filas = { purchases: [{ id: 'p1', product: 'X', amount_cents: 100, currency: 'usd', payment_provider: 'stripe', payment_status: 'paid', creado: '2026-12-10 05:01:00' }] };
  const env = { DB: dbFalsa(filas), DISCORD_BOT_TOKEN: 'tok' };
  const estado = memoria();
  await estado(env, 'avisos_pagos', JSON.stringify({ creado: '2026-12-10 05:00:00', id: '' }));
  const r = await vigilarNovedades(env, estado, { fetchImpl: fetchQueGuarda([], 401), fuentes: FUENTES.slice(0, 1) });
  assert.equal(r.pagos, 'http_401');
  assert.equal(JSON.parse(await estado(env, 'avisos_pagos')).creado, '2026-12-10 05:00:00');
});
