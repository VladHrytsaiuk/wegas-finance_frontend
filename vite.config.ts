import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      devOptions: {
        enabled: false,
      },
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        // Потрібне лише для експорту: завантажиться, коли людина його натисне.
        globIgnores: ["**/jspdf*", "**/exceljs*", "**/html2canvas*", "**/roboto*", "**/index.es*", "**/purify*"],
      },
      includeAssets: ["favicon.svg", "Logo.svg", "Logo_full.svg", "apple-icon-180.png", "icon-512.png"],
      manifest: {
        name: "FERP Finance System",
        short_name: "FERP",
        description: "Financial Enterprise Resource Planning System",
        theme_color: "#ffffff",
        background_color: "#ffffff",
        display: "standalone",
        orientation: "portrait",
        scope: "/",
        start_url: "/",
        icons: [
          {
            src: "apple-icon-180.png?v=2",
            sizes: "180x180",
            type: "image/png",
          },
          {
            src: "icon-512.png?v=2",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "icon-512.png?v=2",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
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
