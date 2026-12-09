export type ShopCat = "" | "pases" | "recompensas" | "merch";

export type ShopItem = {
  id: string;
  nombre: string;
  subtitulo: string;
  cat: Exclude<ShopCat, "">;
  badge: string;
  badgeColor: string;
  glow: string;
  precio: string;
  orden: number;
  cta: string;
  href: string;
};

export const CATALOGO_VANTS: ShopItem[] = [
  {
    id: "pase-s4",
    nombre: "PASE S4 · Temporada",
    subtitulo: "Recompensas de temporada, beneficios exclusivos e insignia oficial.",
    cat: "pases",
    badge: "MUY PRONTO",
    badgeColor: "#FF1F3D",
    glow: "rgba(255, 31, 61, 0.28)",
    precio: "Muy pronto",
    orden: 1,
    cta: "Muy pronto",
    href: "/perfil/membresia",
  },
  {
    id: "vants-pro",
    nombre: "VANTS PRO",
    subtitulo: "Cola prioritaria, torneos propios y ventajas competitivas.",
    cat: "pases",
    badge: "MUY PRONTO",
    badgeColor: "#8B5CF6",
    glow: "rgba(139, 92, 246, 0.26)",
    precio: "Muy pronto",
    orden: 2,
    cta: "Muy pronto",
    href: "/perfil/membresia",
  },
  {
    id: "vants-creator",
    nombre: "VANTS CREATOR",
    subtitulo: "Herramientas para creadores, clips IA y recompensas especiales.",
    cat: "pases",
    badge: "MUY PRONTO",
    badgeColor: "#22C55E",
    glow: "rgba(34, 197, 94, 0.24)",
    precio: "Muy pronto",
    orden: 3,
    cta: "Muy pronto",
    href: "/perfil/membresia",
  },
  {
    id: "socio-vants",
    nombre: "SOCIO VANTS",
    subtitulo: "Beneficios máximos en todo el ecosistema competitivo VANTS.",
    cat: "pases",
    badge: "MUY PRONTO",
    badgeColor: "#3B82F6",
    glow: "rgba(59, 130, 246, 0.24)",
    precio: "Muy pronto",
    orden: 4,
    cta: "Muy pronto",
    href: "/perfil/membresia",
  },
  {
    id: "creditos-bono",
    nombre: "Packs de Créditos VANTS",
    subtitulo: "Créditos y recompensas digitales para tu cuenta de jugador.",
    cat: "recompensas",
    badge: "MUY PRONTO",
    badgeColor: "#F5C044",
    glow: "rgba(245, 192, 68, 0.24)",
    precio: "Muy pronto",
    orden: 5,
    cta: "Muy pronto",
    href: "/perfil/creditos",
  },
  {
    id: "insignias-3d",
    nombre: "Insignias 3D Exclusivas",
    subtitulo: "Sellos coleccionables y personalización para tu perfil VANTS.",
    cat: "recompensas",
    badge: "MUY PRONTO",
    badgeColor: "#A855F7",
    glow: "rgba(168, 85, 247, 0.26)",
    precio: "Muy pronto",
    orden: 6,
    cta: "Muy pronto",
    href: "/insignias",
  },
];
