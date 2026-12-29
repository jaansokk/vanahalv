// Finding and loading levels, and the check of every level there is: those made from tellings and the
// fixtures always, and the private levels too when VANAHALV_PRIVATE_LEVELS names their folder (see ./README.md).
import { describe, expect, it } from "vitest";
import type { LevelModule } from "./contract";
import { levelSources, loadLevel, loadStep } from "./registry";
import { validateLevel } from "./validate";

const fake = (value: unknown) => () => Promise.resolve({ default: value });

describe("levelSources", () => {
  it("finds the invented fixtures by their files' names", () => {
    expect(levelSources().filter((s) => s.origin === "fixture").map((s) => s.id)).toContain("practice-yard");
  });

  it("names private levels by their files, in subfolders too", () => {
    const sources = levelSources({ "./fixtures/a.level.ts": fake(1) }, { "first/b.level.ts": fake(2) });
    expect(sources.map((s) => [s.id, s.origin])).toEqual([
      ["a", "fixture"],
      ["b", "private"],
    ]);
  });

  it("lists the levels made from tellings first, and finds this repository's own beside its own fixtures alone", () => {
    const sources = levelSources({ "./fixtures/a.level.ts": fake(1) }, { "first/b.level.ts": fake(2) }, { "./tellings/c.level.ts": fake(3) });
    expect(sources.map((s) => [s.id, s.origin])).toEqual([
      ["c", "telling"],
      ["a", "fixture"],
      ["b", "private"],
    ]);
    const all = levelSources().map((s) => s.origin);
    expect(all.lastIndexOf("telling")).toBeLessThan(all.indexOf("fixture"));
  });
});

describe("loadLevel", () => {
  const sources = levelSources({ "./fixtures/a.level.ts": fake("module a") }, { "a.level.ts": fake("other a"), "c.level.ts": () => Promise.reject(new Error("syntax")) });

  it("loads a module's default export", async () => {
    const [first] = levelSources({ "./fixtures/a.level.ts": fake("module a") }, {});
    expect(await loadLevel("a", [first!])).toMatchObject({ ok: true, module: "module a" });
  });

  it("refuses a missing level, two files with one id and a module that doesn't load", async () => {
    expect(await loadLevel("z", sources)).toEqual({ ok: false, message: 'There is no level "z".' });
    expect(await loadLevel("a", sources)).toEqual({ ok: false, message: 'More than one file is the level "a": ./fixtures/a.level.ts, a.level.ts.' });
    expect(await loadLevel("c", sources)).toEqual({ ok: false, message: 'The level "c" didn\'t load: Error: syntax' });
  });
});

describe("every level there is", () => {
  it.each(levelSources().map((s) => [s.origin, s.id] as const))("%s level %s validates", async (_origin, id) => {
    const loaded = await loadLevel(id);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(validateLevel(loaded.module, { file: id }).problems).toEqual([]);
  });
});

describe("the public fixtures", () => {
  it.each(levelSources().filter((s) => s.origin === "fixture").map((s) => [s.id] as const))("%s quotes no tale: its passages are invented placeholders", async (id) => {
    const loaded = await loadLevel(id);
    if (!loaded.ok) throw new Error(loaded.message);
    const passages = ((loaded.module as { passages?: { invented?: boolean }[] }).passages ?? []);
    expect(passages.every((p) => p.invented === true)).toBe(true);
  });
});

describe("loadStep", () => {
  const level = { id: "mjp01006" } as LevelModule;
  const ways = { "./tellings/mjp01006/through.ts": () => Promise.resolve({ through: () => [{ name: "start", state: "at the start" }, { name: "the-end", state: "at the end" }] }) };

  it("gives the state at a step of the level's way through", async () => {
    expect(await loadStep(level, "the-end", ways)).toEqual({ ok: true, state: "at the end" });
  });

  it("says which steps there are for one that isn't, and for a level without any", async () => {
    expect(await loadStep(level, "midway", ways)).toEqual({ ok: false, message: '"mjp01006" has no step "midway", but start, the-end.' });
    expect(await loadStep({ id: "other" } as LevelModule, "start", ways)).toMatchObject({ ok: false });
  });
});
