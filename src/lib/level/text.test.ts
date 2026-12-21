import { describe, expect, it } from "vitest";
import yard from "./fixtures/practice-yard.level";
import { readLevelOptions } from "./options";
import { RUNTIME_TEXT, controlHint, languageOf, textOf } from "./text";

describe("textOf", () => {
  const thin = { ...yard, strings: { en: yard.strings.en!, et: { title: "Harjutusõu" } } };

  it("shows a level's text in its language, and falls back to the default, then the key", () => {
    expect(textOf(yard, "et", "hang-bell")).toBe("Riputa kell posti külge");
    expect(textOf(thin, "et", "hang-bell")).toBe("Hang the bell on the post");
    expect(textOf(thin, "et", "nowhere")).toBe("nowhere");
  });

  it("fills the runtime's own prompts with the object's name", () => {
    expect(textOf(yard, "en", "@put", "bell")).toBe("Put down the bell");
    expect(textOf(yard, "et", "@put", "bell")).toBe("Pane kell maha");
    expect(textOf(yard, "fi", "@again")).toBe("Play again");
  });

  it("has every runtime string in every runtime language", () => {
    for (const strings of Object.values(RUNTIME_TEXT)) expect(Object.keys(strings).sort()).toEqual(Object.keys(RUNTIME_TEXT.en!).sort());
  });
});

describe("languageOf", () => {
  it("picks a language the level covers, or its default", () => {
    expect(languageOf(yard, "et")).toBe("et");
    expect(languageOf(yard, "fi")).toBe("en");
    expect(languageOf(yard, null)).toBe("en");
  });
});

describe("readLevelOptions", () => {
  it("reads the level, the language and the variations", () => {
    expect(readLevelOptions("?level=practice-yard&lang=et&vary=time:evening,wind:west")).toEqual({
      level: "practice-yard",
      lang: "et",
      vary: { time: "evening", wind: "west" },
    });
  });

  it("lists the levels for ?level alone, and is off without it", () => {
    expect(readLevelOptions("?level").level).toBe("");
    expect(readLevelOptions("?fixtures").level).toBeNull();
  });

  it("skips variation pairs it can't read", () => {
    expect(readLevelOptions("?level=x&vary=time,wind:west:east,:night,time:evening").vary).toEqual({ time: "evening" });
  });
});

describe("the controls' hints", () => {
  it("explain hanging, swimming and diving on the keys or by touch, in every runtime language", () => {
    expect(controlHint("hang", false, "keys")).toBe("@hint-hang-keys");
    expect(controlHint("swim", false, "touch")).toBe("@hint-swim-touch");
    expect(controlHint("swim", true, "keys")).toBe("@hint-dive-keys");
    expect(controlHint("dive", true, "touch")).toBe("@hint-under-touch");
    expect(controlHint("stand", false, "keys")).toBeNull();
    expect(controlHint("slide", false, "touch")).toBeNull();
    const keys = Object.keys(RUNTIME_TEXT.en!);
    for (const lang of Object.keys(RUNTIME_TEXT)) expect(Object.keys(RUNTIME_TEXT[lang]!)).toEqual(keys);
    for (const pose of ["hang", "swim", "dive"]) for (const input of ["keys", "touch"] as const) for (const dive of [false, true]) expect(keys).toContain(controlHint(pose, dive, input));
  });
});
