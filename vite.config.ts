import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: {
    port: 5173,
    host: true,
  },
  build: { rollupOptions: { input: ["index.html", "prototype.html"] } },
  publicDir: "public",
});
