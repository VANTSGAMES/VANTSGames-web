import test from 'node:test';
import assert from 'node:assert/strict';
import {
  igdbImageUrl,
  sanitizeApicalypseString,
  normalizeIgdbGame,
  rutasIgdb,
} from '../integraciones/src/igdb.js';

function jsonHelper(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

test('igdbImageUrl construye URLs seguras para todos los tamaños permitidos', () => {
  assert.equal(
    igdbImageUrl('co2mvt', 't_cover_big'),
    'https://images.igdb.com/igdb/image/upload/t_cover_big/co2mvt.jpg',
  );
  assert.equal(
    igdbImageUrl('co2mvt', 't_thumb'),
    'https://images.igdb.com/igdb/image/upload/t_thumb/co2mvt.jpg',
  );
  assert.equal(
    igdbImageUrl('co2mvt', 't_invalid'),
    'https://images.igdb.com/igdb/image/upload/t_cover_big/co2mvt.jpg',
  );
  assert.equal(igdbImageUrl(null), null);
});

test('sanitizeApicalypseString evita inyección de comillas y punto y coma', () => {
  assert.equal(sanitizeApicalypseString('Valorant"; where id > 0;'), 'Valorant\\" where id > 0');
});

test('normalizeIgdbGame normaliza respuesta cruda de IGDB y genera cover/thumb/banner', () => {
  const g = normalizeIgdbGame({
    id: 126459,
    name: 'VALORANT',
    slug: 'valorant',
    cover: { image_id: 'co2mvt' },
    artworks: [{ image_id: 'ar1234' }],
    platforms: [{ name: 'PC (Microsoft Windows)', abbreviation: 'PC' }],
    genres: [{ name: 'Shooter' }],
    first_release_date: 1591056000,
  });
  assert.equal(g.igdb_id, 126459);
  assert.equal(g.cover_url, 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2mvt.jpg');
  assert.equal(g.thumb_url, 'https://images.igdb.com/igdb/image/upload/t_thumb/co2mvt.jpg');
  assert.equal(g.banner_url, 'https://images.igdb.com/igdb/image/upload/t_1080p/ar1234.jpg');
  assert.deepEqual(g.platforms, ['PC']);
  assert.deepEqual(g.genres, ['Shooter']);
});

test('GET /api/igdb/search sirve primero desde D1 si hay caché fresca', async () => {
  const nowSec = Math.floor(Date.now() / 1000);
  const fakeDb = {
    prepare() {
      return {
        bind() {
          return {
            async all() {
              return {
                results: [
                  {
                    igdb_id: 126459,
                    name: 'VALORANT',
                    slug: 'valorant',
                    cover_image_id: 'co2mvt',
                    cover_url: 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2mvt.jpg',
                    banner_url: 'https://images.igdb.com/igdb/image/upload/t_1080p/ar1234.jpg',
                    platforms_json: '["PC"]',
                    genres_json: '["Shooter"]',
                    first_release_date: 1591056000,
                    updated_at: nowSec,
                  },
                ],
              };
            },
          };
        },
      };
    },
  };
  const url = new URL('https://int.vants.cc/api/igdb/search?q=valorant&size=t_thumb');
  const res = await rutasIgdb(new Request(url), { DB: fakeDb }, url, '/api/igdb/search', 'GET', { json: jsonHelper });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.source, 'd1');
  assert.equal(data.games[0].igdb_id, 126459);
  assert.equal(data.games[0].cover_url, 'https://images.igdb.com/igdb/image/upload/t_thumb/co2mvt.jpg');
});
