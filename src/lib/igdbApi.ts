// Cliente ligero de catálogo IGDB para vantsgames-web (vants.cc)
// Consume exclusivamente los endpoints cacheados de vants-integraciones (cero credenciales en cliente).

export type IgdbImageSize = 't_thumb' | 't_cover_big' | 't_720p' | 't_1080p';

export interface IgdbGame {
  igdb_id: number;
  name: string;
  slug: string;
  cover_image_id: string | null;
  cover_url: string | null;
  thumb_url: string | null;
  banner_url: string | null;
  platforms: string[];
  genres: string[];
  first_release_date: number | null;
  updated_at: number;
}

const INT_BASE = (import.meta.env?.VITE_VANTS_INT_URL || 'https://int.vants.cc').replace(/\/+$/, '');

export async function searchIgdbGames(
  query: string,
  options: { limit?: number; size?: IgdbImageSize; signal?: AbortSignal } = {},
): Promise<IgdbGame[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const params = new URLSearchParams({
    q,
    limit: String(options.limit ?? 10),
    size: options.size ?? 't_cover_big',
  });
  const res = await fetch(`${INT_BASE}/api/igdb/search?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    signal: options.signal,
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { ok?: boolean; games?: IgdbGame[] };
  return Array.isArray(data.games) ? data.games : [];
}

export async function getIgdbGame(
  igdbId: number,
  options: { size?: IgdbImageSize; signal?: AbortSignal } = {},
): Promise<IgdbGame | null> {
  if (!Number.isInteger(igdbId) || igdbId <= 0) return null;
  const params = new URLSearchParams({ size: options.size ?? 't_cover_big' });
  const res = await fetch(`${INT_BASE}/api/igdb/game/${igdbId}?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    signal: options.signal,
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { ok?: boolean; game?: IgdbGame };
  return data.game ?? null;
}

export function filterIgdbGames(
  games: IgdbGame[],
  filters: { platform?: string; genre?: string },
): IgdbGame[] {
  const plat = filters.platform?.trim().toLowerCase();
  const gen = filters.genre?.trim().toLowerCase();
  return games.filter((g) => {
    if (plat && !g.platforms.some((p) => p.toLowerCase().includes(plat))) return false;
    if (gen && !g.genres.some((x) => x.toLowerCase().includes(gen))) return false;
    return true;
  });
}
