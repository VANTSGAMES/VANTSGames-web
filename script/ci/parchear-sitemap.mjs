// Parche del Worker de producción `vants`: /sitemap.xml generado desde la lista de páginas públicas activas.
// El sitemap del Worker vivo seguía enviando a Google páginas retiradas que solo redirigen (/sala, /equipos,
// /ranking, /creadores, /tienda…) y no incluía las actuales (Clasificación, Copas, Agenda, Resultados, Ligas,
// Marcas…). Aquí hay una sola lista que editar.
// Se inserta antes del bloque del Worker vivo que sirve el sitemap (mismo punto que parchear-rutas-unicas).
// Idempotente: el bloque va entre marcas y se sustituye entero en cada deploy. Falla ruidosamente si el
// código base cambió.
//
// Uso: node parchear-sitemap.mjs src/worker.js
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const INICIO = "/* VANTS_SITEMAP_V1:inicio */";
export const FIN = "/* VANTS_SITEMAP_V1:fin */";
export const ANCLA = "    // 2. Activar Sitemap para Google y rutas de Kick";
export const SITIO = "https://vants.cc";

// Páginas públicas (sin iniciar sesión) que interesa que encuentren los buscadores. [ruta, frecuencia, prioridad]
export const PAGINAS = [
  ["/", "daily", "1.0"],
  ["/torneos", "daily", "0.9"],
  ["/torneos/competir", "daily", "0.8"],
  ["/agenda", "daily", "0.8"],
  ["/resultados", "daily", "0.7"],
  ["/bracket", "daily", "0.6"],
  ["/ligas", "weekly", "0.7"],
  ["/copas", "weekly", "0.7"],
  ["/clasificacion", "daily", "0.8"],
  ["/comunidad", "daily", "0.7"],
  ["/en-vivo", "hourly", "0.7"],
  ["/marcas", "monthly", "0.8"],
  ["/recargar", "monthly", "0.5"],
  ["/soporte", "monthly", "0.5"],
  ["/terminos", "yearly", "0.2"],
  ["/privacidad", "yearly", "0.2"],
  ["/eula", "yearly", "0.2"],
];

// Calendario por juego que el Worker vivo sirve con su propio título y canonical (/es|/en/tournaments/…).
export const JUEGOS = ["valorant", "cs2", "fortnite", "lol", "fc27", "freefire", "wildrift", "mlbb", "warzone", "smash", "clashroyale"];
export const ESTADOS = ["upcoming", "ongoing", "archive"];
export const IDIOMAS = ["es", "en"];

export function urls() {
  const lista = PAGINAS.map(([ruta, frecuencia, prioridad]) => ({ loc: SITIO + ruta, frecuencia, prioridad }));
  for (const idioma of IDIOMAS) {
    for (const juego of JUEGOS) {
      for (const estado of ESTADOS) {
        lista.push({ loc: `${SITIO}/${idioma}/tournaments/${juego}/${estado}`, frecuencia: estado === "archive" ? "weekly" : "daily", prioridad: idioma === "es" ? "0.6" : "0.4" });
      }
    }
  }
  return lista;
}

export function xml() {
  const filas = urls().map((u) => `  <url><loc>${u.loc}</loc><changefreq>${u.frecuencia}</changefreq><priority>${u.prioridad}</priority></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${filas.join("\n")}\n</urlset>\n`;
}

export function bloque() {
  return `    ${INICIO}
    if (__redir301.pathname === "/sitemap.xml" && (request.method === "GET" || request.method === "HEAD")) {
      return new Response(request.method === "HEAD" ? null : ${JSON.stringify(xml())}, {
        status: 200,
        headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" },
      });
    }
    ${FIN}
`;
}

export function parchear(codigo) {
  const nuevo = bloque();
  const a = codigo.indexOf(INICIO);
  if (a >= 0) {
    const b = codigo.indexOf(FIN, a);
    if (b < 0) throw new Error("Marca de fin del bloque del sitemap no encontrada");
    const desde = codigo.lastIndexOf("\n", a) + 1;
    const hasta = codigo.indexOf("\n", b) + 1;
    if (codigo.slice(desde, hasta) === nuevo) return { codigo, cambios: 0 };
    return { codigo: codigo.slice(0, desde) + nuevo + codigo.slice(hasta), cambios: 1 };
  }
  const n = codigo.split(ANCLA).length - 1;
  if (n !== 1) throw new Error(`Código base inesperado; el ancla "${ANCLA}" aparece ${n} veces (se esperaba 1)`);
  return { codigo: codigo.replace(ANCLA, () => nuevo + ANCLA), cambios: 1 };
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const f = process.argv[2];
  const { codigo, cambios } = parchear(readFileSync(f, "utf8"));
  writeFileSync(f, codigo);
  console.log(cambios ? `Sitemap: ${urls().length} páginas públicas activas` : "Sitemap: ya aplicado");
}
