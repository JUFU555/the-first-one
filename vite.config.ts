import { defineConfig } from "vite";

export default defineConfig({
  base: "./", // relative paths so the build works at any subpath (GitHub Pages)
  server: { port: 5199 },
  build: { target: "es2020", assetsInlineLimit: 8192 },
});
