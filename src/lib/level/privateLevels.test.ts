// Private levels load from a folder outside the repository, on the dev server only: a build gets
// none, and a folder inside the repository is refused. See ./README.md.
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createLogger, isFileLoadingAllowed, resolveConfig } from "vite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { isOutside, privateLevels, privateLevelsDir } from "../../../vite.config";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const VIRTUAL = "\0virtual:vanahalv-private-levels";

let dir: string;
beforeAll(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), "vanahalv-private-")));
  writeFileSync(join(dir, "secret-room.level.ts"), "export default {};\n");
  mkdirSync(join(dir, "drafts"));
  writeFileSync(join(dir, "drafts", "second-room.level.ts"), "export default {};\n");
  writeFileSync(join(dir, "notes.md"), "Not a level.\n");
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** The private levels module the plugin writes for a dev server or a build. */
function moduleFor(command: "serve" | "build", folder: string | null) {
  const plugin = privateLevels(folder);
  const warn = vi.fn();
  (plugin.configResolved as (c: unknown) => void)({ command, logger: { warn } });
  return { code: (plugin.load as (id: string) => string)(VIRTUAL), warn };
}

describe("privateLevelsDir", () => {
  it("is off without VANAHALV_PRIVATE_LEVELS", () => {
    expect(privateLevelsDir(undefined)).toBeNull();
    expect(privateLevelsDir("")).toBeNull();
  });

  it("takes a folder outside the repository", () => {
    expect(privateLevelsDir(dir)).toBe(dir);
  });

  it("refuses a folder that doesn't exist", () => {
    expect(() => privateLevelsDir(join(dir, "missing"))).toThrow(/doesn't exist/);
  });

  it("refuses the repository and any folder in it, so a private level can't be committed here", () => {
    expect(() => privateLevelsDir(root)).toThrow(/outside this repository/);
    expect(() => privateLevelsDir(join(root, "src"))).toThrow(/outside this repository/);
  });

  it("tells a folder outside the repository from one in it whose name starts with two dots", () => {
    const repo = join(tmpdir(), "repo");
    expect(isOutside(repo, join(repo, "..notes"))).toBe(false);
    expect(isOutside(repo, join(repo, "src", "..drafts"))).toBe(false);
    expect(isOutside(repo, repo)).toBe(false);
    expect(isOutside(repo, join(tmpdir(), "levels"))).toBe(true);
    expect(isOutside(repo, tmpdir())).toBe(true);
  });
});

describe("the private levels module", () => {
  it("lists each level file in the folder on the dev server", () => {
    const { code } = moduleFor("serve", dir);
    expect(code).toContain(`"secret-room.level.ts": () => import(${JSON.stringify(join(dir, "secret-room.level.ts"))})`);
    expect(code).toContain(JSON.stringify(join(dir, "drafts", "second-room.level.ts")));
    expect(code).not.toContain("notes.md");
  });

  it("is empty in a build, which could be published, and says so", () => {
    const { code, warn } = moduleFor("build", dir);
    expect(code).toBe("export const PRIVATE_LEVELS = {\n\n};\n");
    expect(code).not.toContain(dir);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("ignored in a build"));
  });

  it("is empty without a folder", () => {
    expect(moduleFor("serve", null).code).toBe("export const PRIVATE_LEVELS = {\n\n};\n");
  });
});

describe("the configuration", () => {
  const configWith = async (value: string | undefined, command: "serve" | "build" = "serve", warn = vi.fn()) => {
    const was = process.env.VANAHALV_PRIVATE_LEVELS;
    if (value === undefined) delete process.env.VANAHALV_PRIVATE_LEVELS;
    else process.env.VANAHALV_PRIVATE_LEVELS = value;
    try {
      return await resolveConfig({ root, configFile: `${root}vite.config.ts`, customLogger: { ...createLogger(), warn } }, command);
    } finally {
      if (was === undefined) delete process.env.VANAHALV_PRIVATE_LEVELS;
      else process.env.VANAHALV_PRIVATE_LEVELS = was;
    }
  };

  it("serves the private folder only when it is named, and still refuses what it refused", async () => {
    const named = await configWith(dir);
    expect(isFileLoadingAllowed(named, join(dir, "secret-room.level.ts"))).toBe(true);
    expect(isFileLoadingAllowed(named, `${root}src/main.tsx`)).toBe(true);
    expect(isFileLoadingAllowed(named, `${root}backend/dataset/tale.txt`)).toBe(false);
    expect(isFileLoadingAllowed(named, join(dir, ".env"))).toBe(false);
    const unnamed = await configWith(undefined);
    expect(isFileLoadingAllowed(unnamed, join(dir, "secret-room.level.ts"))).toBe(false);
  });

  it("lets a build go ahead when the named folder has gone, with the warning", async () => {
    const warn = vi.fn();
    await expect(configWith(join(dir, "moved-away"), "build", warn)).resolves.toBeDefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("ignored in a build"));
  });
});
