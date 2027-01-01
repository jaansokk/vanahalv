// Checks that the dev server, which serves the whole repository, refuses the backend's private files,
// and that the game is at the same path there and in a build. Only paths are checked, so the files need
// not exist.
import { fileURLToPath } from "node:url";
import { isFileLoadingAllowed, type ResolvedConfig, resolveConfig } from "vite";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const root = fileURLToPath(new URL("../../", import.meta.url));

let config: ResolvedConfig;
beforeAll(async () => {
  config = await resolveConfig({ root, configFile: `${root}vite.config.ts` }, "serve");
});

describe("the dev server", () => {
  it.each([
    "backend/dataset/en-annotation/index.sqlite",
    "backend/dataset/en-annotation/runs/invented-run/mjp99999.records.jsonl",
    "backend/dataset/.hidden/tale.txt",
    "backend/prototype/local/sessions/invented.jsonl",
    "backend/prototype/local/.hidden",
    "Backend/Dataset/tale.txt",
  ])("refuses %s", (path) => {
    expect(isFileLoadingAllowed(config, root + path)).toBe(false);
  });

  it("still refuses what Vite refuses by default", async () => {
    const defaults = await resolveConfig({ root, configFile: false }, "serve");
    expect(defaults.server.fs.deny).not.toHaveLength(0);
    expect(config.server.fs.deny).toEqual(expect.arrayContaining(defaults.server.fs.deny));
    expect(config.server.fs.strict).toBe(true);
  });

  it.each(["index.html", "src/main.tsx", "assets/backdrops/lake.jpg", "backend/prototype/examples/invented.json"])(
    "serves %s",
    (path) => {
      expect(isFileLoadingAllowed(config, root + path)).toBe(true);
    },
  );
});

describe("the game's path", () => {
  const baseOf = async (command: "serve" | "build") => (await resolveConfig({ root, configFile: `${root}vite.config.ts` }, command)).base;
  afterEach(() => void vi.unstubAllEnvs());

  it.each(["serve", "build"] as const)("is /p/ without a setting (%s)", async (command) => {
    vi.stubEnv("VANAHALV_BASE", undefined);
    expect(await baseOf(command)).toBe("/p/");
  });

  it.each(["serve", "build"] as const)("is what VANAHALV_BASE says (%s)", async (command) => {
    vi.stubEnv("VANAHALV_BASE", "/elsewhere/");
    expect(await baseOf(command)).toBe("/elsewhere/");
  });
});
