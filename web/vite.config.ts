import { defineConfig } from "vite";

// In development the Python API runs on :8000; Vite forwards /api to it.
export default defineConfig({
  server: {
    port: 5174,
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
  build: {
    outDir: "dist",
    target: "es2020",
  },
});
