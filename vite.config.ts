import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// Назва, іконки й кольори застосунку — з набору бренду. Лише поворот власний: у
// телефона боком ширина вже як у ПК, і меню перемикалося б на інший вигляд.
const manifest = {
  ...JSON.parse(readFileSync(new URL("./public/OurBranding/manifest.webmanifest", import.meta.url), "utf8")),
  orientation: "portrait",
};

// https://vite.dev/config/
export default defineConfig({
  // Збережені на пристрої екрани дійсні лише для тієї збірки, яка їх записала.
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      devOptions: {
        enabled: false,
      },
      workbox: {
        // Назва збереженої копії. Файли в ній упізнаються за адресою, тож зіпсований
        // пережив би й оновлення сайту; нова назва змушує завантажити все наново.
        cacheId: "wegas-2",
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        importScripts: ["/push-sw.js"],
        // Документ активу відкривається окремою сторінкою: без цього замість нього був би застосунок.
        navigateFallbackDenylist: [/^\/wegasfinance\//, /^\/api\//],
        globPatterns: [
          "**/*.{js,css,html}",
          "assets/onest-*.woff2",
          // Без мережі мають бути видні логотип і Гасик, який про це каже.
          "OurBranding/logo/{mark,row}-on-*.svg",
          "OurBranding/hasyk-lottie/nema-internetu.json",
          "OurBranding/hasyk/avatar-*.svg",
          "hasyk/*.svg",
        ],
        // Логотип завантажується, коли його вперше показали, а далі береться з пристрою.
        // Усі наперед не зберігаємо: їх півтори сотні, і вони затримували б оновлення сайту.
        runtimeCaching: [
          {
            urlPattern: /\/(?:banks|brands)\/[^/]+\.svg$/,
            handler: "StaleWhileRevalidate",
            options: { cacheName: "wegas-logos", cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 300 } },
          },
        ],
        // Потрібне лише для експорту: завантажиться, коли людина його натисне.
        globIgnores: ["**/jspdf*", "**/exceljs*", "**/html2canvas*", "**/roboto*", "**/index.es*", "**/purify*", "push-sw.js"],
      },
      includeManifestIcons: false,
      manifest,
    }),
  ],
  server: {
    // 👇 ДОДАЙТЕ ЦЕЙ БЛОК
    proxy: {
      "/uploads": {
        target: "http://localhost:8080", // Адреса вашого Go сервера
        changeOrigin: true,
      },
      // Якщо у вас API теж на 8080, можна і його проксувати:
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
    },
    // 👆 КІНЕЦЬ БЛОКУ
  },
  build: {
    rollupOptions: {
      output: {
        // PDF, Excel і графіки сюди не додавати: у ручному файлі опиняється
        // спільний код збірки, і бібліотека вантажиться ще до першого екрана.
        manualChunks: {
          "vendor-react": ["react", "react-dom", "react-router-dom"],
          "vendor-utils": ["date-fns"],
          "vendor-ui": ["styled-components", "react-icons", "react-hot-toast"],
          "vendor-data": ["@tanstack/react-query", "axios"],
        },
      },
    },
  },
});
