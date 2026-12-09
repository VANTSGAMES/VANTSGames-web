/**
 * Marcas y plataformas oficiales mostradas en «Nos respaldan» (portada) y en /patrocinadores.
 */
export type MarcaVants = {
  nombre: string;
  rol: string;
  logo: string;
  color: string;
  redondeado?: boolean;
};

export const MARCAS_VANTS: readonly MarcaVants[] = [
  { nombre: "Cloudflare", rol: "Infraestructura global", logo: "brand/cloudflare.png", color: "#F38020", redondeado: true },
  { nombre: "Discord", rol: "Comunidad oficial", logo: "brand/logo-discord-blanco.png", color: "#5865F2" },
  { nombre: "Twitch", rol: "Streaming en VANTS", logo: "brand/logo-twitch.svg", color: "#A970FF" },
  { nombre: "FACEIT", rol: "Competitivo", logo: "brand/logo-faceit-hd.png", color: "#FF5500" },
  { nombre: "Riot Games", rol: "Esports", logo: "brand/logo-riot.svg", color: "#FF1F3D" },
  { nombre: "Epic Games", rol: "Juegos y cuentas", logo: "brand/logo-epic.svg", color: "#F4F4F5" },
  { nombre: "Steam", rol: "Ecosistema PC", logo: "brand/logo-steam.svg", color: "#66C0F4" },
];
