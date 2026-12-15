// Checks that the dev server, which serves the whole repository, refuses the backend's private files.
// Only paths are checked, so the files need not exist.
import { fileURLToPath } from "node:url";
import { isFileLoadingAllowed, type ResolvedConfig, resolveConfig } from "vite";
import { beforeAll, describe, expect, it } from "vitest";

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
