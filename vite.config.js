import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const siscomexProxy = {
  "/api/siscomex": {
    target: "https://portalunico.siscomex.gov.br",
    changeOrigin: true,
    secure: true,
    rewrite: (path) => path.replace(/^\/api\/siscomex/, ""),
  },
};

// API própria (pasta server/). A ordem importa: /api/siscomex precisa vir antes de /api.
const apiProxy = {
  ...siscomexProxy,
  "/api": {
    target: process.env.API_URL || "http://localhost:3001",
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: apiProxy },
  preview: { port: 4173, proxy: apiProxy },
  build: { chunkSizeWarningLimit: 1600 },
});
