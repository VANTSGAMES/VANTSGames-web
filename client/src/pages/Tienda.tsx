import { useMemo, useState } from "react";
import { Link, useParams } from "wouter";
import { pub } from "@/lib/api";
import { AuthGate, Empty, VANTS_LOGO_PNG } from "@/components/ui-vants";

type ShopCat = "" | "pases" | "recompensas" | "merch";

type ShopItem = {
  id: string;
  nombre: string;
  subtitulo: string;
  cat: Exclude<ShopCat, "">;
  juego: string;
  badge: string;
  badgeColor: string;
  img: string;
  precio: string;
  antes?: string;
  orden: number;
  precioNum: number;
  cta: string;
  href: string;
};

const CATS_UI: { id: ShopCat; label: string; slug?: string }[] = [
  { id: "", label: "Todos los productos" },
  { id: "pases", label: "Pases y Suscripciones", slug: "pases" },
  { id: "recompensas", label: "Recompensas y Créditos", slug: "recompensas" },
  { id: "merch", label: "Merch y Accesorios", slug: "merch" },
];

const CATALOGO_VANTS: ShopItem[] = [
  {
    id: "pase-s4",
    nombre: "PASE S4 · Temporada",
    subtitulo: "250 créditos de tope · 10% dto. + insignia exclusiva",
    cat: "pases",
    juego: "valorant",
    badge: "MÁS VENDIDO",
    badgeColor: "#FF1F3D",
    img: "img/juegos/valorant.jpg",
    precio: "Ver plan",
    orden: 1,
    precioNum: 1,
    cta: "Ver plan",
    href: "/perfil/membresia",
  },
  {
    id: "vants-pro",
    nombre: "VANTS PRO",
    subtitulo: "500 créditos · Cola prioritaria y torneos propios",
    cat: "pases",
    juego: "cs2",
    badge: "RECOMENDADO",
    badgeColor: "#8B5CF6",
    img: "img/juegos/cs2.webp",
    precio: "Ver plan",
    orden: 2,
    precioNum: 2,
    cta: "Ver plan",
    href: "/perfil/membresia",
  },
  {
    id: "vants-creator",
    nombre: "VANTS CREATOR",
    subtitulo: "1.000 créditos · 30% dto. en clips IA y YouTube",
    cat: "pases",
    juego: "fortnite",
    badge: "NUEVO",
    badgeColor: "#22C55E",
    img: "img/juegos/fortnite.webp",
    precio: "Ver plan",
    orden: 3,
    precioNum: 3,
    cta: "Ver plan",
    href: "/perfil/membresia",
  },
  {
    id: "socio-vants",
    nombre: "SOCIO VANTS",
    subtitulo: "2.000 créditos · 50% dto. y beneficios máximos",
    cat: "pases",
    juego: "multi",
    badge: "OFERTA",
    badgeColor: "#3B82F6",
    img: "img/patrocinadores-arena.jpg",
    precio: "Ver plan",
    orden: 4,
    precioNum: 4,
    cta: "Ver plan",
    href: "/perfil/membresia",
  },
  {
    id: "creditos-bono",
    nombre: "Bono Diario y Créditos",
    subtitulo: "Canjea créditos en transcripción, vidIQ y YouTube",
    cat: "recompensas",
    juego: "multi",
    badge: "RECOMPENSA",
    badgeColor: "#F5C044",
    img: "img/social-connect-hero.jpg",
    precio: "Gratis diario",
    orden: 5,
    precioNum: 0,
    cta: "Ir a créditos",
    href: "/perfil/creditos",
  },
  {
    id: "insignias-3d",
    nombre: "Catálogo de Insignias 3D",
    subtitulo: "Desbloquea sellos oficiales para tu perfil VANTS",
    cat: "recompensas",
    juego: "multi",
    badge: "EXCLUSIVO",
    badgeColor: "#A855F7",
    img: "img/juegos/warzone.webp",
    precio: "Por logros",
    orden: 6,
    precioNum: 0,
    cta: "Ver catálogo",
    href: "/insignias",
  },
];

function CatIcon({ id }: { id: ShopCat }) {
  if (id === "") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />
      </svg>
    );
  }
  if (id === "pases") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M3 17L5 7l5 5 2-6 2 6 5-5 2 10H3z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === "recompensas") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M20 12v8H4v-8M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 110-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 100-5C13 2 12 7 12 7z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4zM3 6h18M16 10a4 4 0 01-8 0" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function normalizeCat(raw?: string): ShopCat {
  if (raw === "pases" || raw === "recompensas" || raw === "merch") return raw;
  if (raw === "camisetas" || raw === "hoodies" || raw === "jerseys" || raw === "accesorios") return "merch";
  return "";
}

/**
 * Contenido reutilizable de Tienda VANTS (vive en /tienda y embebido en Comunidad → Tienda).
 * Muestra planes oficiales, créditos e insignias reales de VANTS sin inventar checkout físico.
 */
export function TiendaContenido({ embedded = false, cat }: { embedded?: boolean; cat?: string }) {
  const [catLocal, setCatLocal] = useState<ShopCat>(() => normalizeCat(cat));
  const [busqueda, setBusqueda] = useState("");
  const [juego, setJuego] = useState("");
  const [orden, setOrden] = useState<"pop" | "nombre">("pop");
  const activa: ShopCat = embedded ? catLocal : normalizeCat(cat) || catLocal;

  const items = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const list = CATALOGO_VANTS.filter((it) => {
      if (activa && it.cat !== activa) return false;
      if (juego && it.juego !== juego) return false;
      if (!q) return true;
      return it.nombre.toLowerCase().includes(q) || it.subtitulo.toLowerCase().includes(q);
    });
    if (orden === "nombre") return [...list].sort((a, b) => a.nombre.localeCompare(b.nombre));
    return list;
  }, [activa, busqueda, juego, orden]);

  return (
    <div id="catalogo-tienda" className={(embedded ? "" : "wrap ") + "grid gap-6 pb-12"} data-testid="tienda-contenido">
      <div className="v5-shop-shell">
        {/* SIDEBAR IZQUIERDO */}
        <aside className="v5-shop-sidebar">
          <div className="v5-shop-box">
            <div className="v5-shop-box-head">
              <span className="v5-pat-bar" aria-hidden="true" />
              <span>CATEGORÍAS</span>
            </div>
            <nav className="grid gap-1.5" role="tablist" aria-label="Categorías de tienda">
              {CATS_UI.map((c) => {
                const on = activa === c.id;
                return (
                  <button
                    key={c.id || "all"}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    className={"v5-shop-cat" + (on ? " activo" : "")}
                    onClick={() => setCatLocal(c.id)}
                    data-testid={"tienda-cat-" + (c.id || "todos")}
                  >
                    <CatIcon id={c.id} />
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="v5-shop-code-box">
            <div className="flex items-start gap-3">
              <span className="v5-pat-idea-ico" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="var(--rojo)">
                  <path d="M3 17L5 7l5 5 2-6 2 6 5-5 2 10H3zm1 2h16v2H4v-2z" />
                </svg>
              </span>
              <div>
                <div className="font-bold text-sm text-white">¿Tienes un plan o código?</div>
                <p className="text-xs muted mt-0.5">Gestiona tu suscripción y recibe créditos diarios exclusivos.</p>
              </div>
            </div>
            <Link href="/perfil/membresia" className="v5-soc-outline-btn w-full justify-center" data-testid="tienda-ir-planes">
              <span>Ver mis planes</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </aside>

        {/* CATÁLOGO PRINCIPAL */}
        <div className="grid gap-5 content-start">
          <div className="v5-shop-toolbar">
            <div className="v5-mem-search-wrap" style={{ maxWidth: "none" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                className="v5-mem-search"
                placeholder="Buscar pases, recompensas o beneficios…"
                aria-label="Buscar en tienda"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                data-testid="input-buscar-tienda"
              />
            </div>
            <select
              className="input h-10 w-full sm:w-44"
              aria-label="Filtrar por juego"
              value={juego}
              onChange={(e) => setJuego(e.target.value)}
            >
              <option value="">Todos los juegos</option>
              <option value="valorant">VALORANT</option>
              <option value="cs2">CS2</option>
              <option value="fortnite">Fortnite</option>
              <option value="multi">Ecosistema VANTS</option>
            </select>
            <select
              className="input h-10 w-full sm:w-44"
              aria-label="Ordenar productos"
              value={orden}
              onChange={(e) => setOrden(e.target.value as "pop" | "nombre")}
            >
              <option value="pop">Ordenar: Popularidad</option>
              <option value="nombre">Ordenar: Nombre</option>
            </select>
          </div>

          {activa === "merch" ? (
            <Empty
              code="tienda · merch · próximamente"
              title="Colección 01 de Merch físico próximamente"
              text="Camisetas, hoodies y jerseys oficiales de VANTS se activarán aquí cuando se abra el sistema de envíos físicos. Mientras tanto puedes acceder a los pases y recompensas digitales."
              action={
                <button type="button" className="btn btn-sm btn-rojo" onClick={() => setCatLocal("")}>
                  Ver pases y recompensas →
                </button>
              }
            />
          ) : items.length === 0 ? (
            <Empty
              code="tienda · filtro"
              title="Sin resultados para tu búsqueda"
              action={<button type="button" className="btn btn-sm" onClick={() => { setBusqueda(""); setJuego(""); setCatLocal(""); }}>Limpiar filtros</button>}
            />
          ) : (
            <div className="v5-shop-grid" data-testid="tienda-catalogo-grid">
              {items.map((item) => (
                <article key={item.id} className="v5-shop-card" data-testid={"tienda-item-" + item.id}>
                  <div className="v5-shop-thumb">
                    <img src={pub(item.img)} alt={item.nombre} loading="lazy" />
                    <div className="v5-shop-thumb-scrim" aria-hidden="true" />
                    <span className="v5-shop-badge" style={{ background: item.badgeColor }}>
                      ★ {item.badge}
                    </span>
                  </div>
                  <div className="v5-shop-card-body">
                    <h3 className="font-bold text-base text-white leading-tight">{item.nombre}</h3>
                    <p className="text-xs muted line-clamp-2">{item.subtitulo}</p>
                    <div className="v5-shop-card-foot">
                      <span className="flex items-center gap-1.5 text-sm font-bold text-white">
                        <img src={pub(VANTS_LOGO_PNG)} alt="" width={18} height={18} style={{ width: 18, height: 18, objectFit: "contain" }} />
                        <span>{item.precio}</span>
                      </span>
                      <Link href={item.href} className="v5-shop-buy-btn">
                        <span>{item.cta}</span>
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* BANNER INFERIOR SUSCRÍBETE A VANTS */}
          <div className="v5-shop-banner">
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="v5-pat-idea-ico" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--rojo)" strokeWidth="2">
                  <path d="M20 12v8H4v-8M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 110-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 100-5C13 2 12 7 12 7z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <div className="min-w-0">
                <div className="v5-soc-bento-title">SUSCRÍBETE A VANTS</div>
                <p className="text-xs muted">Desbloquea pases, créditos diarios, torneos propios e insignias 3D exclusivas.</p>
              </div>
            </div>
            <Link href="/perfil/membresia" className="btn btn-rojo btn-sm shrink-0">
              Ver planes →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Tienda oficial: acceso privado solo con cuenta de jugador.
 */
export default function Tienda() {
  const { cat } = useParams<{ cat?: string }>();
  return (
    <div className="v5-soc-page">
      <section className="v5-soc-hero v5-mem-hero mb-6">
        <img src={pub("img/social-connect-hero.jpg")} alt="" className="v5-soc-hero-bg" aria-hidden="true" />
        <div className="v5-soc-hero-scrim" aria-hidden="true" />
        <div className="wrap v5-soc-hero-in">
          <div className="v5-soc-hero-copy">
            <div className="v5-rk-eyebrow">Tienda</div>
            <h1 className="v5-soc-title">
              TIENDA <span style={{ color: "var(--rojo)" }}>VANTS</span>
            </h1>
            <p className="v5-soc-lead">
              Consigue pases, recompensas, créditos y contenido exclusivo del ecosistema competitivo VANTS.
            </p>
            <div className="flex flex-wrap gap-3 mt-6">
              <a href="#catalogo-tienda" className="btn btn-rojo">
                Comprar ahora →
              </a>
              <Link href="/perfil/creditos" className="v5-pat-ghost-btn">
                Ver créditos
              </Link>
            </div>
          </div>
          <div className="v5-soc-callout" aria-hidden="true">
            <span>COMPRA</span>
            <span className="rojo">Y DISFRUTA</span>
          </div>
        </div>
      </section>

      <AuthGate what="la tienda oficial">
        <TiendaContenido cat={cat} />
      </AuthGate>
    </div>
  );
}
