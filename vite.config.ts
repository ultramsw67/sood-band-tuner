import basicSsl from "@vitejs/plugin-basic-ssl"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"
import { VitePWA } from "vite-plugin-pwa"

const BASE = "/sood-bandtune-lite/"

export default defineConfig(({ mode }) => ({
  base: BASE,
  plugins: [
    react(),
    ...(mode === "https" ? [basicSsl()] : []),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "icons/*.png", "img/*.jpg", "fonts/*.woff2", "robots.txt"],
      manifest: {
        name: "수드 밴드튠 Lite (SOOD BandTune Lite)",
        short_name: "수드 밴드튠",
        description: "수드 밴드튠 Lite. 관악 단원을 위한 초간편 튜너와 롱톤 연습. 기록은 이 기기에만 남아요.",
        lang: "ko",
        id: BASE,
        start_url: BASE,
        scope: BASE,
        display: "standalone",
        orientation: "portrait",
        background_color: "#07110f",
        theme_color: "#07110f",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          {
            src: "icons/icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,jpg,woff2,webmanifest}"],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: `${BASE}index.html`,
      },
    }),
  ],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    testTimeout: 20000,
  },
}))
