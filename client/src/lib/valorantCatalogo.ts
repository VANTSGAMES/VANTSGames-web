/**
 * Catálogo público de VALORANT (agentes, armas y mapas) desde valorant-api.com, en español.
 * Se pide una sola vez por sesión; si falla, todo queda vacío y el panel usa iniciales.
 */

export interface Habilidad { slot: string; nombre: string; icono: string | null; descripcion: string }
export interface AgenteCat { nombre: string; rol: string; rolIcono: string | null; retrato: string | null; busto: string | null; icono: string | null; descripcion: string; habilidades: Habilidad[] }
export interface DanoRango { desde: number; hasta: number; cabeza: number; cuerpo: number; piernas: number }
export interface ArmaCat {
  nombre: string; categoria: string; icono: string | null; coste: number | null;
  cadencia: number | null; cargador: number | null; recarga: number | null; danos: DanoRango[];
  penetracion: string | null; skins: { nombre: string; icono: string }[];
}
export interface MapaCat { nombre: string; splash: string | null; icono: string | null; coordenadas: string | null; descripcion: string | null }
export interface Catalogo { agentes: AgenteCat[]; armas: ArmaCat[]; mapas: MapaCat[] }

const API = "https://valorant-api.com/v1";
const LANG = "language=es-MX";

export const clave = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();

const SLOTS: Record<string, string> = { Ability1: "Q", Ability2: "E", Grenade: "C", Ultimate: "X", Passive: "P" };
const PEN: Record<string, string> = { Low: "Baja", Medium: "Media", High: "Alta" };
export const CATEGORIAS_ARMA: Record<string, string> = {
  Sidearm: "Pistolas", SMG: "Subfusiles", Shotgun: "Escopetas", Rifle: "Rifles", Sniper: "Francotiradores", Heavy: "Pesadas", Melee: "Cuerpo a cuerpo",
};

async function pedir<T>(ruta: string): Promise<T[]> {
  try {
    const r = await fetch(`${API}/${ruta}${ruta.includes("?") ? "&" : "?"}${LANG}`);
    if (!r.ok) return [];
    const j = (await r.json()) as { data?: T[] };
    return j.data || [];
  } catch {
    return [];
  }
}

interface AgenteApi { displayName: string; description: string; fullPortrait: string | null; bustPortrait: string | null; displayIconSmall: string | null; role: { displayName: string; displayIcon: string | null } | null; abilities: { slot: string; displayName: string; description: string; displayIcon: string | null }[] }
interface ArmaApi {
  displayName: string; category: string; displayIcon: string | null; shopData: { cost: number } | null;
  skins: { displayName: string; displayIcon: string | null }[] | null;
  weaponStats: { wallPenetration: string; fireRate: number; magazineSize: number; reloadTimeSeconds: number; damageRanges: { rangeStartMeters: number; rangeEndMeters: number; headDamage: number; bodyDamage: number; legDamage: number }[] } | null;
}
interface MapaApi { displayName: string; splash: string | null; listViewIcon: string | null; coordinates: string | null; tacticalDescription: string | null; narrativeDescription: string | null }

let cache: Promise<Catalogo> | null = null;
export function cargarCatalogo(): Promise<Catalogo> {
  if (!cache) {
    cache = Promise.all([
      pedir<AgenteApi>("agents?isPlayableCharacter=true"),
      pedir<ArmaApi>("weapons"),
      pedir<MapaApi>("maps"),
    ]).then(([ag, ar, ma]) => ({
      agentes: ag
        .map((a) => ({
          nombre: a.displayName, rol: a.role?.displayName || "", rolIcono: a.role?.displayIcon || null, retrato: a.fullPortrait, busto: a.bustPortrait || a.fullPortrait,
          icono: a.displayIconSmall, descripcion: a.description,
          habilidades: a.abilities.filter((h) => h.slot !== "Passive").map((h) => ({ slot: SLOTS[h.slot] || h.slot, nombre: h.displayName, icono: h.displayIcon, descripcion: h.description })),
        }))
        .sort((x, y) => x.nombre.localeCompare(y.nombre)),
      armas: ar.map((w) => ({
        nombre: w.displayName, categoria: w.category.replace("EEquippableCategory::", ""), icono: w.displayIcon, coste: w.shopData?.cost ?? null,
        cadencia: w.weaponStats?.fireRate ?? null, cargador: w.weaponStats?.magazineSize ?? null, recarga: w.weaponStats?.reloadTimeSeconds ?? null,
        penetracion: PEN[(w.weaponStats?.wallPenetration || "").split("::")[1] || ""] || null,
        skins: (w.skins || [])
          .filter((k): k is { displayName: string; displayIcon: string } => Boolean(k.displayIcon) && !/est[aá]ndar|standard|aleatori|random/i.test(k.displayName))
          .slice(0, 8)
          .map((k) => ({ nombre: k.displayName, icono: k.displayIcon })),
        danos: (w.weaponStats?.damageRanges || []).map((d) => ({ desde: d.rangeStartMeters, hasta: d.rangeEndMeters, cabeza: d.headDamage, cuerpo: d.bodyDamage, piernas: d.legDamage })),
      })),
      // Solo mapas jugables en competitivo (los que tienen descripción táctica).
      mapas: ma
        .filter((m) => m.tacticalDescription)
        .map((m) => ({ nombre: m.displayName, splash: m.splash, icono: m.listViewIcon, coordenadas: m.coordinates, descripcion: m.narrativeDescription || m.tacticalDescription }))
        .sort((x, y) => x.nombre.localeCompare(y.nombre)),
    }));
  }
  return cache;
}

/** Colecciones (bundles) de VALORANT para la tienda: solo arte y nombre, sin precios. */
export interface ColeccionCat { nombre: string; icono: string | null; vertical: string | null }
interface ColeccionApi { displayName: string; displayIcon: string | null; displayIcon2: string | null; verticalPromoImage: string | null }
let cacheCol: Promise<ColeccionCat[]> | null = null;
export function cargarColecciones(): Promise<ColeccionCat[]> {
  if (!cacheCol) {
    cacheCol = pedir<ColeccionApi>("bundles").then((l) =>
      l.filter((b) => b.displayIcon).map((b) => ({ nombre: b.displayName, icono: b.displayIcon2 || b.displayIcon, vertical: b.verticalPromoImage })).reverse(),
    );
  }
  return cacheCol;
}

/** Todas las skins con icono (para enseñar el contenido de una colección). */
export interface SkinCat { nombre: string; icono: string }
interface SkinApi { displayName: string; displayIcon: string | null; chromas?: { displayIcon: string | null; fullRender: string | null }[] }
let cacheSkins: Promise<SkinCat[]> | null = null;
export function cargarSkins(): Promise<SkinCat[]> {
  if (!cacheSkins) {
    cacheSkins = pedir<SkinApi>("weapons/skins").then((l) =>
      l.map((s) => ({ nombre: s.displayName, icono: s.displayIcon || s.chromas?.[0]?.fullRender || s.chromas?.[0]?.displayIcon || "" })).filter((s) => s.icono),
    );
  }
  return cacheSkins;
}
