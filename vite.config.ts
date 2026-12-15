/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { configDefaults } from "vitest/config";
import { defineConfig } from "vite";

// The dev server serves the whole repository, so it has to refuse the backend's private files: the
// tales with their annotations, and the session logs. Git ignores both folders. Setting this list
// replaces Vite's own, so it starts with Vite's four patterns.
const DENIED = [
  ".env", ".env.*", "*.{crt,pem}", "**/.git/**",
  "**/backend/dataset/**", "**/backend/prototype/local/**",
];

// The app imports what it uses from assets/, so a build carries only those files. Nothing
// is served from a public folder: assets/ also holds generation scripts, prompts and credits.
export default defineConfig({
  plugins: [react()],
  // The hosted game is served at the root of its site, so its build keeps the default base.
  // VANAHALV_BASE builds it for a path instead, such as /game/.
  base: process.env.VANAHALV_BASE ?? "/",
  publicDir: false,
  // The selection prototype's service, on localhost only. VANAHALV_SERVICE points elsewhere, such
  // as http://127.0.0.1:8001 for the service run with --defaults.
  server: {
    host: "127.0.0.1",
    proxy: { "/api": process.env.VANAHALV_SERVICE ?? "http://127.0.0.1:8000" },
    fs: { deny: DENIED },
  },
  // The asset library's checks run under node --test, as its README says, not vitest. The text client
  // in backend/client/ has its own tests and settings.
  test: { environment: "node", exclude: [...configDefaults.exclude, "assets/**", "backend/**"] },
});
