import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          // Split existing SDK/runtime code without changing initialization or providers.
          const moduleId = id.replaceAll("\\", "/");
          if (/node_modules\/(?:@firebase\/|firebase\/)/.test(moduleId)) return "firebase";
          if (/node_modules\/(?:react|react-dom|scheduler)\//.test(moduleId)) return "react-runtime";
        },
      },
    },
  },
  server: {
    proxy: { "/api": "http://localhost:8000" },
  },
});
