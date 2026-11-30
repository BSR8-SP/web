import react from '@vitejs/plugin-react'
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from 'vite'
import path from "node:path";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{js,jsx}"],
    coverage: {
      provider: "v8",
      // Meta do plano de testes: 80% só nos módulos com lógica (utils, services, hooks).
      // routePath.js, transitData.js e useTransitData.js não são usados por nenhuma tela.
      include: ["src/utils/**/*.js", "src/services/**/*.js", "src/hooks/**/*.js"],
      exclude: ["**/*.test.js", "src/utils/routePath.js", "src/services/transitData.js", "src/hooks/useTransitData.js"],
      reporter: ["text", "json-summary"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "src"),
    },
  },
  server: {
    proxy: {
      "/maps": {
        target: "https://ranked-brunch-send.ngrok-free.dev",
        changeOrigin: true,
        headers: { "ngrok-skip-browser-warning": "true" },
      },
      "/ratings": {
        target: "https://ranked-brunch-send.ngrok-free.dev",
        changeOrigin: true,
        headers: { "ngrok-skip-browser-warning": "true" },
      },
      "/statistics": {
        target: "https://ranked-brunch-send.ngrok-free.dev",
        changeOrigin: true,
        headers: { "ngrok-skip-browser-warning": "true" },
      },
    },
  },
});
