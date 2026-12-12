import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import path from "node:path";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      // registerSW.js con defer: no bloquea la primera pintura.
      injectRegister: "script-defer",
      includeAssets: ["brand/vants-mark.svg", "apple-touch-icon.png", "pwa-192x192.png", "pwa-512x512.png", "pwa-maskable-512x512.png"],
      manifest: {
        id: "/",
        name: "VANTS GAMES — Esports & Torneos",
        short_name: "VANTS",
        description: "Plataforma competitiva de 11 videojuegos con torneos, rankings, clips y Centro Workspace en Venezuela y Latinoamérica.",
        theme_color: "#0A0A0B",
        background_color: "#0A0A0B",
        display: "standalone",
        start_url: "/",
        scope: "/",
        lang: "es",
        icons: [
          {
            src: "./pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "./pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "./pwa-maskable-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // index.html NO se precachea: el precache servía la portada vieja en «/» tras cada despliegue
        // (pedía /assets/ de la versión anterior, que ya no existen, y la web salía sin estilos).
        // Las páginas usan la ruta NetworkFirst de abajo (red primero; copia solo sin conexión).
        globPatterns: [],
        // Desactiva NavigationRoute precacheado para que el SW JAMÁS intercepte
        // /auth/google/start, /auth/google/callback, /api/* ni sirva versiones viejas.
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) => {
              if (request.mode !== "navigate") return false;
              return ![
                /^\/auth\//,
                /^\/api\//,
                /^\/int\//,
                /^\/fn\//,
                /^\/pro\//,
                /^\/\.well-known\//,
                /^\/assets\//,
                /^\/riot\.txt$/,
                /^\/sitemap\.xml$/,
              ].some((re) => re.test(url.pathname));
            },
            handler: "NetworkFirst",
            options: {
              cacheName: "vants-paginas",
              networkTimeoutSeconds: 10,
              cacheableResponse: { statuses: [200] },
              plugins: [{ cacheKeyWillBeUsed: async () => "/index.html" }],
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-cache",
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "gstatic-fonts-cache",
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: true,
        type: "module",
      },
    }),
  ],
  envDir: path.resolve(import.meta.dirname),
  define: {
    "import.meta.env.VITE_GOOGLE_MAPS_API_KEY": JSON.stringify(
      process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || "",
    ),
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  root: path.resolve(import.meta.dirname, "client"),
  base: "./",
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    fs: {
      strict: true,
      allow: [path.resolve(import.meta.dirname)],
      deny: ["**/.*"],
    },
  },
});
