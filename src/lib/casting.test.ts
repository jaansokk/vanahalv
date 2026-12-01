import { describe, expect, it } from "vitest";
import { DEFAULT_FIGURE, FIGURES, castFigure, heightFor } from "./casting";

const member = (type_en: string, gloss_en: string, kind = "human", role = "helper") => ({ type_en, gloss_en, kind, role });

describe("castFigure", () => {
  it("reads the library's character figures", () => {
    expect(FIGURES.length).toBeGreaterThanOrEqual(20);
    expect(FIGURES.every((f) => f.path.startsWith("models/characters/"))).toBe(true);
  });

  it("casts by the type noun first", () => {
    expect(castFigure(member("fox", "fox", "animal"))).toBe("animal_fox");
    expect(castFigure(member("king", "the first king", "human", "princess_father"))).toBe("human_king");
    expect(castFigure(member("mouse", "the little mouse", "animal"))).toBe("animal_rat");
  });

  it("falls back to the gloss when the type names nothing", () => {
    expect(castFigure(member("animal", "the bear's two cubs", "animal"))).toBe("animal_wolf");
  });

  it("prefers a longer tag", () => {
    expect(castFigure(member("person", "a wise woman", "human"))).toBe("supernatural_witch");
  });

  it("keeps to the character's kind", () => {
    // "devil" tags both the knight and the bull; an animal devil gets the bull.
    expect(castFigure(member("devil", "the devil", "animal", "antagonist"))).toBe("animal_bull");
  });

  it("uses a stand-in of the right kind when nothing matches", () => {
    const id = castFigure(member("zzz", "zzz", "animal", "helper"));
    expect(FIGURES.find((f) => f.id === id)).toMatchObject({ stand_in: true });
    expect(FIGURES.find((f) => f.id === id)!.character_kinds).toContain("animal");
    expect(castFigure(member("zzz", "zzz", "nonsense"))).toBe(DEFAULT_FIGURE);
  });
});

describe("heightFor", () => {
  it("makes giants taller than the figure", () => {
    expect(heightFor("human_knight", member("giant", "the giant"))).toBeGreaterThan(heightFor("human_knight", member("knight", "a knight")));
  });
});
