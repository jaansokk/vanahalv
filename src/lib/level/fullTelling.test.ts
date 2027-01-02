// The whole tellings: each level made from a telling has one, and where the level or the camp quotes it,
// the words are the same. So is each sentence that closes a tale the same at the camp as in its level.
import { describe, expect, it } from "vitest";
import { TELLINGS } from "../journey/paths";
import { SETO_TAG } from "../language/modes";
import type { FullTelling, LevelModule, PassageDef } from "./contract";
import { hasFull, loadFull, sceneText } from "./fullTelling";
import { levelSources } from "./registry";

const LEVELS = levelSources().filter((s) => s.origin === "telling");
const load = async (id: string) => ((await LEVELS.find((s) => s.id === id)!.load()) as { default: LevelModule }).default;

/** Letters and digits alone: a quote may end where the telling goes on, and has its own quotation marks. */
const bare = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
const whole = (full: FullTelling, column: 0 | 1 | 2) => bare(full.scenes.flat().map((line) => line[column]).join(" "));

function sameWords(full: FullTelling, passages: readonly PassageDef[]): void {
  for (const p of passages) {
    expect(whole(full, 0), `${p.id}, the original`).toContain(bare(p.original!));
    expect(whole(full, 1), `${p.id}, in English`).toContain(bare(p.readings!.en!.text));
    expect(whole(full, 2), `${p.id}, in Estonian`).toContain(bare(p.readings!.et!.text));
  }
}

describe("the whole telling", () => {
  it("is there for every level made from one, and for no other", () => {
    expect(LEVELS.length).toBeGreaterThan(0);
    for (const s of levelSources()) expect(hasFull(s.id), s.id).toBe(s.origin === "telling");
  });

  it.each(LEVELS.map((s) => s.id))("of %s has the words its level quotes, and its source", async (id) => {
    const [module, full] = [await load(id), await loadFull(id)];
    expect(module.passages!.length).toBeGreaterThan(0);
    sameWords(full, module.passages!);
    for (const p of module.passages!) expect([p.ref, p.credit]).toEqual([full.ref, full.credit]);
    expect(full.ref.endsWith(String(full.year))).toBe(true);
    expect(full.credit).toContain(full.teller);
    for (const line of full.scenes.flat()) for (const text of line) expect(text.trim()).toBe(text);
    expect(full.scenes.flat().every((line) => line.every((text) => text !== ""))).toBe(true);
  });

  it.each(TELLINGS.map((t) => [t.id, t] as const))("of %s has the words the camp promises", async (_, { level, promise }) => sameWords(await loadFull(level), [promise]));

  it("shows its scenes in the original, in the player's language, or in both", async () => {
    const full = await loadFull("mjp01100");
    const shown = (mode: "en" | "et" | "seto", choice: "both" | "seto" | "reading") => sceneText(full, mode, choice).map((scene) => scene.map((p) => p.lang).join());
    expect(new Set(shown("en", "both"))).toEqual(new Set([`${SETO_TAG},en`]));
    expect(new Set(shown("et", "reading"))).toEqual(new Set(["et"]));
    expect(new Set(shown("et", "seto"))).toEqual(new Set([SETO_TAG]));
    expect(new Set(shown("seto", "both"))).toEqual(new Set([SETO_TAG]));
    expect(shown("en", "both")).toHaveLength(full.scenes.length);
  });

  it("isn't there for a level of another name", async () => await expect(loadFull("practice-yard")).rejects.toThrow("no whole telling"));
});

describe("a tale's closing sentence", () => {
  it.each(TELLINGS.map((t) => [t.id, t] as const))("is known at the camp for each ending of %s, as the level has it", async (_, { level, closings }) => {
    const module = await load(level);
    expect(Object.keys(closings).sort()).toEqual(module.endings.map((e) => e.id).sort());
    for (const { id, text } of module.endings) expect([module.strings.en![text], module.strings.et![text]], id).toEqual([...closings[id]!]);
  });
});
