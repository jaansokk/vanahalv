import { describe, expect, it } from "vitest";
import { INTERFACE } from "../language/catalogue";
import { plain } from "../language/text";
import type { LevelModule } from "./contract";
import yard from "./fixtures/practice-yard.level";
import { hasFogSwitch, readLevelOptions, withFog } from "./options";
import { controlHint, textOf } from "./text";

describe("textOf", () => {
  const thin: LevelModule = { ...yard, strings: { en: yard.strings.en!, et: { title: "Harjutusõu" } } };

  it("shows a level's text in the player's language", () => {
    expect(textOf(yard, "et", "hang-bell")).toEqual([{ text: "Riputa kell posti külge", lang: "et", fallback: false }]);
    expect(textOf(yard, "en", "hang-bell")).toEqual([{ text: "Hang the bell on the post", lang: "en", fallback: false }]);
  });

  it("falls back to English, marked, where the level lacks the player's language, then to the key itself", () => {
    expect(textOf(thin, "et", "hang-bell")).toEqual([{ text: "Hang the bell on the post", lang: "en", fallback: true }]);
    expect(textOf(yard, "seto", "hang-bell")).toEqual([{ text: "Hang the bell on the post", lang: "en", fallback: true }]);
    expect(textOf(thin, "et", "nowhere")).toEqual([{ text: "nowhere", lang: "en", fallback: true }]);
  });

  it("falls back to the level's default when it has no English", () => {
    const estonian: LevelModule = { ...yard, languages: ["et"], strings: { et: yard.strings.et! } };
    expect(textOf(estonian, "en", "hang-bell")).toEqual([{ text: "Riputa kell posti külge", lang: "et", fallback: true }]);
  });

  it("fills the runtime's prompts with the object's name, keeping a fallback name marked", () => {
    expect(plain(textOf(yard, "en", "@put", "bell"))).toBe("Put down the bell");
    expect(plain(textOf(yard, "et", "@put", "bell"))).toBe("Pane kell maha");
    expect(textOf(thin, "et", "@put", "bell")).toEqual([
      { text: "Pane ", lang: "et", fallback: false },
      { text: "the bell", lang: "en", fallback: true },
      { text: " maha", lang: "et", fallback: false },
    ]);
  });
});

describe("readLevelOptions", () => {
  it("reads the level, the language, how quotes appear and the variations", () => {
    expect(readLevelOptions("?level=practice-yard&lang=et&quotes=seto&vary=time:evening,wind:west")).toEqual({
      dream: false,
      level: "practice-yard",
      lang: "et",
      quotes: "seto",
      vary: { time: "evening", wind: "west" },
      fog: true,
      detail: null,
    });
  });

  it("offers the characters' own detail only when it is asked for", () => {
    expect(readLevelOptions("?level=x").detail).toBeNull();
    expect(readLevelOptions("?level=x&detail").detail).toBe(true);
    expect(readLevelOptions("?level=x&detail=off").detail).toBe(false);
  });

  it("clears the fog with ?fog=off, which the switch writes and takes away, leaving the rest as it was", () => {
    expect(readLevelOptions("?level=x&fog=off").fog).toBe(false);
    expect(withFog("?level=x&debug&vary=time:night,wind:west", false)).toBe("?level=x&debug&vary=time:night,wind:west&fog=off");
    expect(withFog("?level=x&debug&fog=off", true)).toBe("?level=x&debug");
    expect(withFog("?fog=off", true)).toBe("");
  });

  it("offers the switch in the invented test levels with buildings alone", () => {
    const buildings = [{ id: "house", building: "heritage_farmhouse", at: { x: 0, z: 0 }, area: { x: [0, 1], z: [0, 1] } }] as const;
    expect(hasFogSwitch("fixture", { buildings })).toBe(true);
    expect(hasFogSwitch("private", { buildings })).toBe(false);
    expect(hasFogSwitch("fixture", {})).toBe(false);
    expect(hasFogSwitch("fixture", { buildings: [] })).toBe(false);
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
  it("explain hanging, swimming and diving on the keys or by touch, in each offered language", () => {
    expect(controlHint("hang", false, "keys")).toBe("@hint-hang-keys");
    expect(controlHint("swim", false, "touch")).toBe("@hint-swim-touch");
    expect(controlHint("swim", true, "keys")).toBe("@hint-dive-keys");
    expect(controlHint("dive", true, "touch")).toBe("@hint-under-touch");
    expect(controlHint("stand", false, "keys")).toBeNull();
    expect(controlHint("slide", false, "touch")).toBeNull();
    for (const pose of ["hang", "swim", "dive"])
      for (const input of ["keys", "touch"] as const)
        for (const dive of [false, true])
          for (const climb of [false, true])
            for (const move of [false, true]) {
              const key = controlHint(pose, dive, input, climb, false, move);
              if (key === null) continue;
              expect(INTERFACE.en.strings[key]).toBeTypeOf("string");
              expect(INTERFACE.et.strings[key]).toBeTypeOf("string");
            }
  });

  it("say how to climb out only by a bank she can climb out over", () => {
    // In a pool with no edge to catch, nothing; where she can only dive, only that.
    expect(controlHint("swim", false, "keys", false)).toBeNull();
    expect(controlHint("swim", true, "keys", false)).toBe("@hint-plunge-keys");
    expect(controlHint("swim", true, "touch", false)).toBe("@hint-plunge-touch");
    expect(controlHint("swim", false, "keys", true)).toBe("@hint-swim-keys");
    expect(controlHint("swim", true, "keys", true)).toBe("@hint-dive-keys");
    expect(INTERFACE.en.strings["@hint-plunge-keys"]).not.toMatch(/climb/);
    // Hanging and diving are as they were.
  });

  it("say how to move along and to pull up only where she can, as she hangs", () => {
    expect(controlHint("hang", false, "touch", false)).toBe("@hint-drop-touch");
    expect(controlHint("hang", false, "keys", true, false, true)).toBe("@hint-along-keys");
    expect(controlHint("hang", false, "keys", false, false, true)).toBe("@hint-along-drop-keys");
    expect(INTERFACE.en.strings["@hint-along-drop-keys"]).not.toMatch(/climb/);
    expect(INTERFACE.en.strings["@hint-hang-keys"]).not.toMatch(/along/);
    expect(controlHint("dive", true, "keys", false)).toBe("@hint-under-keys");
  });

  it("say to put the thing down where the deep holds her back with her hands full, on the keys and by touch", () => {
    for (const pose of ["wade", "stand"]) {
      expect(controlHint(pose, false, "keys", false, true)).toBe("@hint-laden-keys");
      expect(controlHint(pose, false, "touch", false, true)).toBe("@hint-laden-touch");
      // Wading elsewhere, or with empty hands, nothing needs saying.
      expect(controlHint(pose, false, "keys", false, false)).toBeNull();
    }
    for (const lang of ["en", "et"] as const) {
      for (const input of ["keys", "touch"] as const) expect(INTERFACE[lang].strings[`@hint-laden-${input}`]).toBeTypeOf("string");
      // Each names its own control, and says where: in the water she keeps what she carries.
      expect(INTERFACE[lang].strings["@hint-laden-keys"]).toMatch(/\bE\b/);
      expect(INTERFACE[lang].strings["@hint-laden-touch"]).toContain(INTERFACE[lang].strings["@interact"]);
    }
    expect(INTERFACE.en.strings["@hint-laden-keys"]).toMatch(/dry ground/);
    // The line for a thing she let go of to swim names it, in each language.
    expect(plain(textOf(yard, "en", "@slipped", "bell"))).toBe("Elli lets go of the bell to swim. It is back where she picked it up.");
    expect(plain(textOf(yard, "et", "@slipped", "bell"))).toBe("Elli laseb lahti, et ujuda: kell on tagasi seal, kust ta selle võttis.");
  });
});
