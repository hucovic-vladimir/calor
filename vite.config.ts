import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";
import { PHOTOS_URL } from "./src/photos.ts";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // Never updates by itself: the app shows a prompt. See src/offline.ts.
      registerType: "prompt",
      injectRegister: false,
      workbox: {
        // Everything the app needs offline, including the food lists.
        globPatterns: ["**/*.{html,js,css,json,svg,png,wasm}"],
        // Read by Azure and not served. One missing file would make the whole offline install fail.
        globIgnores: ["staticwebapp.config.json"],
        // The default limit is 2 MiB, and larger files would be left out of the offline copy.
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        importScripts: ["push-worker.js"],
        // Photos are too many to store up front, so only those already seen work offline.
        runtimeCaching: [
          {
            urlPattern: new RegExp(`^${RegExp.escape(PHOTOS_URL)}/`),
            handler: "CacheFirst",
            options: {
              cacheName: "photos",
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 1000, purgeOnQuotaError: true },
            },
          },
        ],
      },
      manifest: {
        id: "/",
        name: "Calor",
        short_name: "Calor",
        description: "Personal tracker for calories, macros and daily habits.",
        lang: "en",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#f3f4f6",
        theme_color: "#f3f4f6",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
  test: { include: ["{src,scripts,server/src}/**/*.test.ts"] },
});
