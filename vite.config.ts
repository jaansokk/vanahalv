/// <reference types="vitest/config" />
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { configDefaults } from "vitest/config";
import { defineConfig, searchForWorkspaceRoot, type Plugin } from "vite";
import { APP_ICONS, APP_LANGUAGES, manifestFile, manifestOf } from "./src/lib/app/manifest";

const ROOT = fileURLToPath(new URL(".", import.meta.url));

// The dev server serves the whole repository, so it has to refuse the backend's private files: the
// tales with their annotations, the session logs and what players did. Git ignores them. Setting this list
// replaces Vite's own, so it starts with Vite's four patterns.
const DENIED = [
  ".env", ".env.*", "*.{crt,pem}", "**/.git/**",
  "**/backend/dataset/**", "**/backend/prototype/local/**", "**/backend/analytics/local/**",
];

/** The commit the game is built from, for what it tells the analytics service, or `dev` outside a repository. */
function release(): string {
  try {
    return execFileSync("git", ["rev-parse", "--short=12", "HEAD"], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "dev";
  }
}

/** The module through which the app finds private levels: see src/lib/level/README.md. */
const PRIVATE_LEVELS = "virtual:vanahalv-private-levels";

/** Whether `dir` lies outside `root`, both resolved. A folder named "..notes" inside it doesn't. */
export function isOutside(root: string, dir: string): boolean {
  const path = relative(root, dir);
  return isAbsolute(path) || path === ".." || path.startsWith(`..${sep}`);
}

/**
 * The folder of private level modules that VANAHALV_PRIVATE_LEVELS names, or null. It must lie
 * outside this repository, so a private level can never be committed here.
 */
export function privateLevelsDir(value: string | undefined = process.env.VANAHALV_PRIVATE_LEVELS): string | null {
  if (!value) return null;
  if (!existsSync(value)) throw new Error(`VANAHALV_PRIVATE_LEVELS names a folder that doesn't exist: ${value}`);
  const dir = realpathSync(value);
  if (!isOutside(realpathSync(ROOT), dir)) {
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
 * gets an empty list, so no private level can enter a bundle. `named` says whether a folder was
 * named, for the warning a build gives.
 */
export function privateLevels(dir: string | null, named = dir !== null): Plugin {
  let serving = false;
  return {
    name: "vanahalv-private-levels",
    configResolved(config) {
      serving = config.command === "serve";
      if (named && !serving) config.logger.warn(`VANAHALV_PRIVATE_LEVELS is ignored in a build: private levels play on the dev server only.`);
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

/**
 * Lets a phone install the game: writes the web app manifests (src/lib/app/manifest.ts) beside the page,
 * for the path the game is served at, with their icons among the hashed assets. The page names the first
 * of them, and src/installing.ts the one in the player's language.
 */
export function webApp(): Plugin {
  let base = "/";
  const written = (icon: (file: string) => string) => APP_LANGUAGES.map((language) => ({ file: manifestFile(language), source: JSON.stringify(manifestOf(language, base, icon), null, 2) }));
  return {
    name: "vanahalv-web-app",
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: () => [{ tag: "link", attrs: { rel: "manifest", href: `${base}${manifestFile("en")}` }, injectTo: "head" }],
    configureServer(server) {
      const files = written((file) => `${base}assets/app/${file}`);
      server.middlewares.use((req, res, next) => {
        const found = files.find(({ file }) => req.url?.split("?")[0] === `${base}${file}`);
        if (!found) return next();
        res.setHeader("Content-Type", "application/json");
        res.end(found.source);
      });
    },
    generateBundle() {
      const drawn = new Map(APP_ICONS.map(({ file }) => [file, this.emitFile({ type: "asset", name: file, source: readFileSync(join(ROOT, "assets/app", file)) })]));
      for (const { file, source } of written((icon) => `${base}${this.getFileName(drawn.get(icon as (typeof APP_ICONS)[number]["file"])!)}`)) this.emitFile({ type: "asset", fileName: file, source });
    },
  };
}

/** Puts the typefaces' licences beside the page of a build, as they ask of whoever passes them on (assets/fonts/CREDITS.md). */
export function fontLicences(): Plugin {
  return {
    name: "vanahalv-font-licences",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "font-licences.txt", source: readFileSync(join(ROOT, "assets/fonts/font-licences.txt")) });
    },
  };
}

// The app imports what it uses from assets/, so a build carries only those files. Nothing
// is served from a public folder: assets/ also holds generation scripts, prompts and credits.
export default defineConfig(({ command }) => {
  // Only the dev server reads the private levels' folder, so a stale one can't stop a build.
  const privateDir = command === "serve" ? privateLevelsDir() : null;
  return {
    plugins: [react(), webApp(), fontLicences(), privateLevels(privateDir, Boolean(process.env.VANAHALV_PRIVATE_LEVELS))],
    // A level module imports the level contract as @vanahalv/level, inside this repository or outside it.
    resolve: { alias: { "@vanahalv/level": fileURLToPath(new URL("./src/lib/level/index.ts", import.meta.url)) } },
    // The game is at /p/ on every site and on the dev server, which sends / there with its options. A
    // site's root is left for a landing page. VANAHALV_BASE builds the game for another path.
    base: process.env.VANAHALV_BASE ?? "/p/",
    publicDir: false,
    define: {
      "import.meta.env.VITE_RELEASE": JSON.stringify(command === "build" ? release() : "dev"),
      // The measuring mode, ?bench: on the dev server, and in a build only when it is asked for with
      // VANAHALV_BENCH=1, as for a test site. Otherwise none of its code is in the build.
      __BENCH__: JSON.stringify(command === "serve" || process.env.VANAHALV_BENCH === "1"),
    },
    // The selection prototype's service, on localhost only. VANAHALV_SERVICE points elsewhere, such
    // as http://127.0.0.1:8001 for the service run with --defaults.
    server: {
      host: "127.0.0.1",
      // What players do goes to a service of its own (backend/analytics), on port 8010.
      proxy: { "/api/analytics": process.env.VANAHALV_ANALYTICS ?? "http://127.0.0.1:8010", "/api/notes": process.env.VANAHALV_ANALYTICS ?? "http://127.0.0.1:8010", "/api": process.env.VANAHALV_SERVICE ?? "http://127.0.0.1:8000" },
      // Vite's own allow list, and the private levels' folder when one is named.
      fs: { deny: DENIED, ...(privateDir ? { allow: [searchForWorkspaceRoot(ROOT), privateDir] } : {}) },
    },
    // The asset library's checks run under node --test, as its README says, not vitest. The text client
    // in backend/client/ has its own tests and settings.
    // A test fails for what it finds and not for how long it takes: Vitest's own 5 s is too short for some on a busy computer.
    test: { environment: "node", testTimeout: 120_000, exclude: [...configDefaults.exclude, "assets/**", "backend/**"] },
  };
});
