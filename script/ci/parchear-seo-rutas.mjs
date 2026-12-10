// Parche del Worker de producción `vants`: título, descripción, Open Graph, Twitter y canonical por ruta
// en el HTML INICIAL. Hasta ahora todas las páginas servían los metadatos de la portada y solo el JavaScript
// del cliente (client/src/lib/seo.ts → useSeo) los cambiaba después de cargar; las vistas previas al compartir
// un enlace (Discord, WhatsApp, X…) y los buscadores que no ejecutan JS veían siempre la portada.
//
// La tabla sale de client/src/lib/seo.ts (la misma que usa el cliente), así que solo hay un sitio que editar.
// Se inserta dentro del bloque del Worker vivo que ya reescribe el HTML (dominio, moneda, JSON-LD).
// No toca las páginas que el Worker ya personaliza él mismo (cabecera x-vants-shell, p. ej. /es/torneos/…)
// ni las rutas que no están en la tabla.
// Idempotente: el bloque va entre marcas y se sustituye entero en cada deploy (recoge cambios de seo.ts).
// Falla ruidosamente si el código base cambió.
//
// Uso: node parchear-seo-rutas.mjs src/worker.js [ruta/a/seo.ts]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const INICIO = "/* VANTS_SEO_RUTAS_V1:inicio */";
export const FIN = "/* VANTS_SEO_RUTAS_V1:fin */";
export const ANCLA = 'html = html.replace("</head>", schemaSeo);';
export const SITIO = "https://vants.cc";

const SEO_TS = resolve(dirname(fileURLToPath(import.meta.url)), "../../client/src/lib/seo.ts");

/** Lee la tabla SEO de seo.ts: [[RegExp, título, descripción], ...]. */
export function leerTabla(fuente) {
  const cab = "export const SEO: [RegExp, string, string][] = [";
  const i = fuente.indexOf(cab);
  if (i < 0) throw new Error("seo.ts: no se encontró la tabla SEO");
  const j = fuente.indexOf("\n];", i);
  if (j < 0) throw new Error("seo.ts: la tabla SEO no está cerrada");
  const tabla = new Function(`return [${fuente.slice(i + cab.length, j)}\n];`)();
  for (const f of tabla) {
    if (!(f[0] instanceof RegExp) || typeof f[1] !== "string" || typeof f[2] !== "string") {
      throw new Error("seo.ts: fila inválida " + JSON.stringify(f));
    }
  }
  if (tabla.length < 10) throw new Error(`seo.ts: tabla demasiado corta (${tabla.length})`);
  return tabla;
}

export function bloque(tabla) {
  const filas = tabla.map(([re, t, d]) => `        [${re.toString()}, ${JSON.stringify(t)}, ${JSON.stringify(d)}]`).join(",\n");
  return String.raw`
        ${INICIO}
        if (!__r301.headers.get("x-vants-shell")) {
          const __seoRutas = [
${filas}
          ];
          const __seoRuta = __redir301.pathname.replace(/\/+$/, "") || "/";
          const __seoHit = __seoRutas.find((f) => f[0].test(__seoRuta));
          if (__seoHit) {
            const __seoEsc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
            const __seoAttr = (h, etiqueta, sel, attr, valor) =>
              h.replace(new RegExp("(<" + etiqueta + "\\s+" + sel + "\\s+" + attr + "=\")[^\"]*(\")"), (_, a, b) => a + __seoEsc(valor) + b);
            const __seoUrl = ${JSON.stringify(SITIO)} + (__seoRuta === "/" ? "/" : __seoRuta);
            const [, __seoT, __seoD] = __seoHit;
            html = html.replace(/<title>[^<]*<\/title>/, () => "<title>" + __seoEsc(__seoT) + "</title>");
            html = __seoAttr(html, "meta", 'name="description"', "content", __seoD);
            html = __seoAttr(html, "meta", 'property="og:title"', "content", __seoT);
            html = __seoAttr(html, "meta", 'property="og:description"', "content", __seoD);
            html = __seoAttr(html, "meta", 'property="og:url"', "content", __seoUrl);
            html = __seoAttr(html, "meta", 'name="twitter:title"', "content", __seoT);
            html = __seoAttr(html, "meta", 'name="twitter:description"', "content", __seoD);
            html = __seoAttr(html, "link", 'rel="canonical"', "href", __seoUrl);
          }
        }
        ${FIN}
`;
}

export function parchear(codigo, tabla) {
  // "\n        INICIO … FIN": desde el salto de línea antes de la marca de inicio hasta el final de la de fin.
  const nuevo = bloque(tabla).replace(/\n$/, "");
  const a = codigo.indexOf(INICIO);
  if (a >= 0) {
    const b = codigo.indexOf(FIN, a);
    if (b < 0) throw new Error("Marca de fin del bloque SEO no encontrada");
    const desde = codigo.lastIndexOf("\n", a);
    const hasta = b + FIN.length;
    if (codigo.slice(desde, hasta) === nuevo) return { codigo, cambios: 0 };
    return { codigo: codigo.slice(0, desde) + nuevo + codigo.slice(hasta), cambios: 1 };
  }
  const n = codigo.split(ANCLA).length - 1;
  if (n !== 1) throw new Error(`Código base inesperado; el ancla "${ANCLA}" aparece ${n} veces (se esperaba 1)`);
  return { codigo: codigo.replace(ANCLA, () => ANCLA + nuevo), cambios: 1 };
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const f = process.argv[2];
  const tabla = leerTabla(readFileSync(process.argv[3] || SEO_TS, "utf8"));
  const { codigo, cambios } = parchear(readFileSync(f, "utf8"), tabla);
  writeFileSync(f, codigo);
  console.log(cambios ? `SEO por ruta: ${tabla.length} rutas con título y descripción propios en el HTML inicial` : "SEO por ruta: ya aplicado");
}
