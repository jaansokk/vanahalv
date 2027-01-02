// A production build, run for real: a private level's passages never reach it, even with
// VANAHALV_PRIVATE_LEVELS naming their folder, while the public fixtures' invented placeholders do.
// See ./README.md, Private levels.
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, type Rollup } from "vite";
import { afterAll, describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));
// Text that would only be in the bundle if the private level were: an invented stand-in for a
// restricted original and its reading.
const ORIGINAL = "PRIVATE-PASSAGE-MARKER õ š ž t́ not for any bundle";
const READING = "PRIVATE-READING-MARKER not for any bundle";

const dir = realpathSync(mkdtempSync(join(tmpdir(), "vanahalv-private-")));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("a production build", () => {
  it("carries no private level, nor its passages, and carries the fixtures' invented ones", async () => {
    writeFileSync(
      join(dir, "secret-room.level.ts"),
      `export default { id: "secret-room", passages: [{ id: "kept", original: ${JSON.stringify(ORIGINAL)}, readings: { en: { text: ${JSON.stringify(READING)} } } }] };\n`,
    );
    const was = { levels: process.env.VANAHALV_PRIVATE_LEVELS, env: process.env.NODE_ENV };
    process.env.VANAHALV_PRIVATE_LEVELS = dir;
    // As `npm run build` makes it, rather than the test runner's own environment.
    process.env.NODE_ENV = "production";
    let result: Awaited<ReturnType<typeof build>>;
    try {
      result = await build({ root, configFile: `${root}vite.config.ts`, mode: "production", logLevel: "silent", build: { write: false } });
    } finally {
      if (was.levels === undefined) delete process.env.VANAHALV_PRIVATE_LEVELS;
      else process.env.VANAHALV_PRIVATE_LEVELS = was.levels;
      if (was.env === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = was.env;
    }
    const outputs = (Array.isArray(result) ? result : [result]) as Rollup.RollupOutput[];
    const files = outputs.flatMap((o) => o.output);
    const text = files
      .filter((f) => f.type === "chunk" || /\.(html|css|js|json|txt|md)$/.test(f.fileName))
      .map((f) => (f.type === "chunk" ? f.code : typeof f.source === "string" ? f.source : Buffer.from(f.source).toString("utf8")))
      .join("\n");
    expect(files.length).toBeGreaterThan(1);
    // What a private level holds is nowhere in the build: its original, its reading, its name, its folder.
    for (const marker of ["PRIVATE-PASSAGE-MARKER", READING, "secret-room", dir]) expect(text.includes(marker), `the build contains ${marker}`).toBe(false);
    // The typefaces go with their licences.
    expect(files.filter((f) => f.fileName.endsWith(".woff2")).length).toBeGreaterThanOrEqual(4);
    expect(text.match(/SIL OPEN FONT LICENSE Version 1\.1/g)).toHaveLength(2);
    // The check finds what is there: a fixture's invented placeholder ships.
    expect(text.includes("INVENTED 1, no archive"), "the build lacks the fixture's placeholder").toBe(true);
  }, 180_000);
});
