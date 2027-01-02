import { describe, expect, it } from "vitest";
import { KEY_WORDS, controlsGuide } from "../dev";
import { INTERFACE, copyStatus, isDraft, type Copy } from "./catalogue";
import { DEFAULT_MODE, MODES, OFFERED, SETO_TAG, isMode, type ModeId } from "./modes";
import { LANGUAGE_KEY, QUOTES_KEY, keepLanguage, keepQuotes, startLanguage, startQuotes, type PreferenceStore } from "./preference";
import { QUOTES, isQuotes } from "./quotes";
import { fill, plain, uiText } from "./text";

const placeholders = (s: string) => [...s.matchAll(/\{[a-z]+\}/g)].map((m) => m[0]).sort();

describe("the modes", () => {
  it("offer English and Estonian, and prepare entirely Seto without offering it", () => {
    expect(OFFERED).toEqual(["en", "et"]);
    expect(DEFAULT_MODE).toBe("en");
    expect(MODES.seto.offered).toBe(false);
    expect(MODES.en.reading).toBe("en");
    expect(MODES.et.reading).toBe("et");
    expect(MODES.seto.reading).toBeNull();
    expect(MODES.seto.tag).toBe(SETO_TAG);
    expect(isMode("et")).toBe(true);
    expect(isMode("fi")).toBe(false);
    expect(isMode("toString")).toBe(false);
  });
});

describe("the interface copy", () => {
  const en = Object.keys(INTERFACE.en.strings).sort();

  it("has every English string in Estonian, with the same {names}, and nothing more", () => {
    expect(Object.keys(INTERFACE.et.strings).sort()).toEqual(en);
    for (const key of en) expect(placeholders(INTERFACE.et.strings[key]!), key).toEqual(placeholders(INTERFACE.en.strings[key]!));
  });

  it("holds Estonian as a model's draft, every string unreviewed until a person lists it", () => {
    expect(INTERFACE.et.by).toBe("model");
    // So far only what a player is asked about their data, but for what the notice says of notes, and the words for getting the app.
    const notes = ["ask.notice-not-text", "ask.notice-notes", "ask.notice-notes-text"];
    const asked = Object.keys(INTERFACE.et.strings).filter((k) => (k.startsWith("ask.") && !notes.includes(k)) || k.startsWith("app.") || ["menu.records", "menu.app"].includes(k));
    expect([...INTERFACE.et.reviewed].sort()).toEqual(asked.sort());
    expect(isDraft("et")).toBe(true);
    expect(isDraft("en")).toBe(false);
    expect(copyStatus("en", "menu.resume")).toBe("source");
    expect(copyStatus("et", "menu.resume")).toBe("unreviewed");
    expect(copyStatus("seto", "menu.resume")).toBe("missing");
    const reviewed: Record<ModeId, Copy> = { ...INTERFACE, et: { ...INTERFACE.et, reviewed: ["menu.resume"] } };
    expect(copyStatus("et", "menu.resume", reviewed)).toBe("reviewed");
    expect(copyStatus("et", "menu.back", reviewed)).toBe("unreviewed");
  });

  it("has no Seto strings yet, so every key shows in English, marked", () => {
    expect(INTERFACE.seto.strings).toEqual({});
    for (const key of en) expect(uiText("seto", key).every((w) => w.fallback && w.lang === "en"), key).toBe(true);
  });

  it("names every control the guide lists, and every key named in words", () => {
    for (const line of controlsGuide(true)) expect(INTERFACE.en.strings[`guide.${line.id}`], line.id).toBeTypeOf("string");
    for (const key of Object.values(KEY_WORDS)) expect(INTERFACE.en.strings[key], key).toBeTypeOf("string");
  });

  it("writes Estonian's letters as single, composed characters", () => {
    for (const text of Object.values(INTERFACE.et.strings)) expect(text).toBe(text.normalize("NFC"));
  });
});

describe("uiText", () => {
  it("shows a key in the player's language", () => {
    expect(uiText("en", "menu.resume")).toEqual([{ text: "Resume", lang: "en", fallback: false }]);
    expect(uiText("et", "menu.resume")).toEqual([{ text: "Jätka", lang: "et", fallback: false }]);
  });

  it("falls back to English, marked, where the language lacks a key, and shows a key English lacks as itself, marked", () => {
    const thin: Record<ModeId, Copy> = { ...INTERFACE, et: { ...INTERFACE.et, strings: {} } };
    expect(uiText("et", "menu.resume", {}, thin)).toEqual([{ text: "Resume", lang: "en", fallback: true }]);
    expect(uiText("en", "no.such.key")).toEqual([{ text: "no.such.key", lang: "en", fallback: true }]);
  });

  it("fills {names}, keeping a fallback inside a sentence marked", () => {
    expect(plain(uiText("en", "reading.reviewed", { name: "A. Reviewer", date: "2026-12-21" }))).toBe("Reviewed by A. Reviewer, 2026-12-21.");
    const runs = fill("Võta {name}", { lang: "et", fallback: false }, { name: [{ text: "the bell", lang: "en", fallback: true }] });
    expect(runs).toEqual([
      { text: "Võta ", lang: "et", fallback: false },
      { text: "the bell", lang: "en", fallback: true },
    ]);
    expect(plain(fill("{missing} stays", { lang: "en", fallback: false }))).toBe("{missing} stays");
  });
});

/** A storage that keeps values in a map, or throws on every call. */
function memory(throws = false): PreferenceStore & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (k) => {
      if (throws) throw new Error("storage refused");
      return values.get(k) ?? null;
    },
    setItem: (k, v) => {
      if (throws) throw new Error("storage refused");
      values.set(k, v);
    },
  };
}

describe("the language preference", () => {
  it("starts in English, so the game looks the same until a player chooses", () => {
    expect(startLanguage(null, memory())).toBe("en");
    expect(startLanguage(null, null)).toBe("en");
  });

  it("takes ?lang for an offered mode, then the kept choice", () => {
    const store = memory();
    expect(startLanguage("et", store)).toBe("et");
    expect(keepLanguage(store, "et")).toBe(true);
    expect(store.values.get(LANGUAGE_KEY)).toBe("et");
    expect(startLanguage(null, store)).toBe("et");
    expect(startLanguage("en", store)).toBe("en");
    expect(startLanguage("fi", store)).toBe("et");
  });

  it("takes entirely Seto from ?lang only as a preview, and never keeps it", () => {
    const store = memory();
    expect(startLanguage("seto", store)).toBe("en");
    expect(startLanguage("seto", store, true)).toBe("seto");
    expect(keepLanguage(store, "seto")).toBe(false);
    store.values.set(LANGUAGE_KEY, "seto");
    expect(startLanguage(null, store, true)).toBe("en");
  });

  it("goes on in English when the storage refuses", () => {
    expect(startLanguage(null, memory(true))).toBe("en");
    expect(keepLanguage(memory(true), "et")).toBe(false);
  });
});

describe("how quotes appear", () => {
  it("is the Seto with its translation until a player chooses, and each choice has a name in every language", () => {
    expect(startQuotes(null, memory())).toBe("both");
    expect(startQuotes(null, null)).toBe("both");
    for (const q of QUOTES) for (const mode of OFFERED) expect(uiText(mode, `quotes.${q}`).every((w) => !w.fallback), `${mode} ${q}`).toBe(true);
    expect(isQuotes("toString")).toBe(false);
  });

  it("takes ?quotes, then the kept choice, apart from the language", () => {
    const store = memory();
    expect(startQuotes("reading", store)).toBe("reading");
    expect(keepQuotes(store, "seto")).toBe(true);
    expect([...store.values]).toEqual([[QUOTES_KEY, "seto"]]);
    expect(startQuotes(null, store)).toBe("seto");
    expect(startQuotes("both", store)).toBe("both");
    expect(startQuotes("nonsense", store)).toBe("seto");
    expect(startLanguage(null, store)).toBe("en");
    store.values.set(QUOTES_KEY, "nonsense");
    expect(startQuotes(null, store)).toBe("both");
  });

  it("goes on as it was when the storage refuses", () => {
    expect(startQuotes(null, memory(true))).toBe("both");
    expect(keepQuotes(memory(true), "seto")).toBe(false);
  });
});
