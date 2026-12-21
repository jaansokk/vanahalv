/// <reference types="vitest/config" />
import { existsSync, readdirSync, realpathSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { configDefaults } from "vitest/config";
import { defineConfig, searchForWorkspaceRoot, type Plugin } from "vite";

const ROOT = fileURLToPath(new URL(".", import.meta.url));

// The dev server serves the whole repository, so it has to refuse the backend's private files: the
// tales with their annotations, and the session logs. Git ignores both folders. Setting this list
// replaces Vite's own, so it starts with Vite's four patterns.
const DENIED = [
  ".env", ".env.*", "*.{crt,pem}", "**/.git/**",
  "**/backend/dataset/**", "**/backend/prototype/local/**",
];

/** The module through which the app finds private levels: see src/lib/level/README.md. */
const PRIVATE_LEVELS = "virtual:vanahalv-private-levels";

/**
 * The folder of private level modules that VANAHALV_PRIVATE_LEVELS names, or null. It must lie
 * outside this repository, so a private level can never be committed here.
 */
export function privateLevelsDir(value: string | undefined = process.env.VANAHALV_PRIVATE_LEVELS): string | null {
  if (!value) return null;
  if (!existsSync(value)) throw new Error(`VANAHALV_PRIVATE_LEVELS names a folder that doesn't exist: ${value}`);
  const dir = realpathSync(value);
  const inside = relative(realpathSync(ROOT), dir);
  if (inside === "" || (!inside.startsWith("..") && !isAbsolute(inside))) {
    throw new Error(`VANAHALV_PRIVATE_LEVELS must name a folder outside this repository, so a private level never enters its Git history: ${dir}`);
  }
  return dir;
}

/** Every `*.level.ts` in `dir` and its subfolders, by its path from `dir`. */
function levelFiles(dir: string): string[] {
  return (readdirSync(dir, { recursive: true }) as string[])
    .filter((f) => f.endsWith(".level.ts") && !f.split(/[\\/]/).includes("node_modules"))
    .sort();
}

/**
 * Lists the private levels in `dir` for the dev server alone. A build, which could be published,
 * gets an empty list, so no private level can enter a bundle.
 */
export function privateLevels(dir: string | null): Plugin {
  let serving = false;
  return {
    name: "vanahalv-private-levels",
    configResolved(config) {
      serving = config.command === "serve";
      if (dir && !serving) config.logger.warn(`VANAHALV_PRIVATE_LEVELS is ignored in a build: private levels play on the dev server only.`);
    },
    resolveId(id) {
      return id === PRIVATE_LEVELS ? `\0${PRIVATE_LEVELS}` : undefined;
    },
    load(id) {
      if (id !== `\0${PRIVATE_LEVELS}`) return undefined;
      const files = serving && dir ? levelFiles(dir) : [];
      const entries = files.map((f) => `  ${JSON.stringify(f)}: () => import(${JSON.stringify(join(dir!, f))}),`);
      return `export const PRIVATE_LEVELS = {\n${entries.join("\n")}\n};\n`;
    },
  };
}

const privateDir = privateLevelsDir();

// The app imports what it uses from assets/, so a build carries only those files. Nothing
// is served from a public folder: assets/ also holds generation scripts, prompts and credits.
export default defineConfig({
  plugins: [react(), privateLevels(privateDir)],
  // A level module imports the level contract as @vanahalv/level, inside this repository or outside it.
  resolve: { alias: { "@vanahalv/level": fileURLToPath(new URL("./src/lib/level/index.ts", import.meta.url)) } },
  // The hosted game is served at the root of its site, so its build keeps the default base.
  // VANAHALV_BASE builds it for a path instead, such as /game/.
  base: process.env.VANAHALV_BASE ?? "/",
  publicDir: false,
  // The selection prototype's service, on localhost only. VANAHALV_SERVICE points elsewhere, such
  // as http://127.0.0.1:8001 for the service run with --defaults.
  server: {
    host: "127.0.0.1",
    proxy: { "/api": process.env.VANAHALV_SERVICE ?? "http://127.0.0.1:8000" },
    // Vite's own allow list, and the private levels' folder when one is named.
    fs: { deny: DENIED, ...(privateDir ? { allow: [searchForWorkspaceRoot(ROOT), privateDir] } : {}) },
  },
  // The asset library's checks run under node --test, as its README says, not vitest. The text client
  // in backend/client/ has its own tests and settings.
  test: { environment: "node", exclude: [...configDefaults.exclude, "assets/**", "backend/**"] },
});
