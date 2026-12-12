/**
 * Arte público de los agentes de VALORANT (retrato, icono y habilidades) desde valorant-api.com, en español.
 * Mismo origen que el panel de VANTS PC. Se pide una vez por sesión; si falla, el panel usa iniciales.
 */

export interface HabilidadArte { slot: string; nombre: string; icono: string | null }
export interface AgenteArte { nombre: string; retrato: string | null; icono: string | null; habilidades: HabilidadArte[] }

const SLOTS: Record<string, string> = { Ability1: "Q", Ability2: "E", Grenade: "C", Ultimate: "X" };

export const clave = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();

interface AgenteApi { displayName: string; fullPortrait: string | null; displayIconSmall: string | null; abilities: { slot: string; displayName: string; displayIcon: string | null }[] }

let cache: Promise<AgenteArte[]> | null = null;
export function cargarAgentes(): Promise<AgenteArte[]> {
  if (!cache) {
    cache = fetch("https://valorant-api.com/v1/agents?isPlayableCharacter=true&language=es-MX")
      .then((r) => (r.ok ? (r.json() as Promise<{ data?: AgenteApi[] }>) : { data: [] }))
      .then((j) =>
        (j.data || []).map((a) => ({
          nombre: a.displayName,
          retrato: a.fullPortrait,
          icono: a.displayIconSmall,
          habilidades: a.abilities.filter((h) => SLOTS[h.slot]).map((h) => ({ slot: SLOTS[h.slot], nombre: h.displayName, icono: h.displayIcon })),
        })),
      )
      .catch(() => {
        cache = null;
        return [];
      });
  }
  return cache;
}
