/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The app imports what it uses from assets/, so a build carries only those files. Nothing
// is served from a public folder: assets/ also holds generation scripts, prompts and credits.
export default defineConfig({
  plugins: [react()],
  publicDir: false,
  server: { host: "127.0.0.1" },
  test: { environment: "node" },
});
