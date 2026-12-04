import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// Relative base keeps the build portable: it runs from any static host or sub-path,
// and the hash router never needs server-side rewrites.
export default defineConfig({
  base: "./",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: null,
      includeAssets: ["icon.svg", "apple-touch-icon.png"],
      workbox: {
        clientsClaim: true,
        skipWaiting: true,
        cleanupOutdatedCaches: true,
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
      },
      manifest: {
        name: "Forge — Home Strength Coach",
        short_name: "Forge",
        description: "Coach-built workouts for your bench, dumbbell, power tower and bands.",
        theme_color: "#0b090a",
        background_color: "#0b090a",
        display: "standalone",
        orientation: "portrait",
        start_url: "./",
        scope: "./",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "icon.svg", sizes: "any", type: "image/svg+xml" },
        ],
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 1000 },
  server: { port: 5180 },
  preview: { port: 4180 },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
