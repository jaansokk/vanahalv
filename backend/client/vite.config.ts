/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Node runs this file. The client's types leave out Node's, so declare the one global it reads.
declare const process: { env: Record<string, string | undefined> };

// The dev server proxies the API to the service, `uv run python -m service`, on localhost only.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // TEXT_CLIENT_BASE serves the build under a path, /proto/ on the hosted site, where the 3D game
  // has the root. The service serves the build at the root, so a local build keeps the default.
  base: process.env.TEXT_CLIENT_BASE ?? "/",
  server: {
    host: "127.0.0.1",
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test-setup.ts"],
  },
});
