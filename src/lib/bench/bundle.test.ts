// The measuring mode is in a build only when it is asked for, so the public site carries none of it.
import { fileURLToPath } from "node:url";
import { build, type Rollup } from "vite";
import { afterEach, expect, it, vi } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));

/** All the text of a production build, made as `npm run build` makes it. */
async function bundle(bench: string): Promise<string> {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("VANAHALV_BENCH", bench);
  const result = await build({ root, configFile: `${root}vite.config.ts`, mode: "production", logLevel: "silent", build: { write: false } });
  const files = ((Array.isArray(result) ? result : [result]) as Rollup.RollupOutput[]).flatMap((o) => o.output);
  return files.map((f) => `${f.fileName}\n${f.type === "chunk" ? f.code : f.fileName.endsWith(".css") ? String(f.source) : ""}`).join("\n");
}

afterEach(() => void vi.unstubAllEnvs());

it("is left out of a build unless VANAHALV_BENCH=1 asks for it", async () => {
  const marks = ["Vanahalv bench", "vanahalv:bench", "data-bench", "?bench names no checkpoint"];
  const [without, asked] = [await bundle(""), await bundle("1")];
  for (const mark of marks) {
    expect(without.includes(mark), `the public build contains ${mark}`).toBe(false);
    expect(asked.includes(mark), `the test site's build lacks ${mark}`).toBe(true);
  }
}, 180_000);
