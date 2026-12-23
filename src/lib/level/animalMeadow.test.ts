// The invented animal meadow: that it is valid, holds every animal made for the game in both views,
// and ends at its bell.
import { describe, expect, it } from "vitest";
import manifest from "../../../assets/library/manifest.v1.json";
import meadow from "./fixtures/animal-meadow.level";
import { validateLevel } from "./validate";

describe("the animal meadow", () => {
  it("is a valid level", () => {
    const v = validateLevel(meadow, { file: "animal-meadow" });
    expect(v.problems).toEqual([]);
    expect(v.languages).toEqual(["en", "et"]);
    expect(v.endings).toEqual(["bell-rung"]);
  });

  it("shows every animal the project shaped, in both views", () => {
    const shaped = manifest.assets.filter((a) => a.id.startsWith("animal_") && a.sources.some((s) => s.title.startsWith("Reference: "))).map((a) => `library:${a.id}`);
    for (const location of ["meadow", "lane"]) {
      const shown = meadow.actors!.filter((a) => a.location === location).map((a) => a.asset);
      expect(shown.sort()).toEqual([...shaped].sort());
    }
  });
});
