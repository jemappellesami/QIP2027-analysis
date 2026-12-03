import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// BASE_PATH lets the same build run locally ("/") and under a GitHub Pages subpath ("/repo-name/").
export default defineConfig({
  base: process.env.BASE_PATH || "./",
  plugins: [react()],
  build: { chunkSizeWarningLimit: 2500 },
});
