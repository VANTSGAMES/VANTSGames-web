// @ts-check
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import tailwindcss from "@tailwindcss/vite";

// vants.cc en Astro · Cloudflare Workers.
// Las páginas con datos en vivo (torneos, clips, ranking) se renderizan en el Worker;
// las informativas se generan en el build (prerender) y se sirven como estáticos.
export default defineConfig({
  site: "https://vants.cc",
  output: "server",
  adapter: cloudflare({ imageService: "passthrough" }),
  vite: { plugins: [tailwindcss()] },
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  // /membresias se sirve tal cual (sin redirigir a /membresias/).
  build: { format: "file" },
  trailingSlash: "never",
});
