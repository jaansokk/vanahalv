import { describe, expect, it } from "vitest";
import { FIXTURE_LINKS, FIXTURE_SCENES, FIXTURE_START } from "./fixtures";
import { nextInteraction, openExits, plateForScene, viewFor } from "./sceneSpec";

const forest = FIXTURE_SCENES["fx-forest"]!;

describe("openExits", () => {
  it("shows no option-bound exits before a choice", () => {
    expect(openExits(forest, [])).toEqual([]);
  });

  it("opens only the exits of the chosen option", () => {
    expect(openExits(forest, ["share-yes"]).map((e) => e.id)).toEqual(["follow-fox"]);
    expect(openExits(forest, ["share-no"]).map((e) => e.id)).toEqual(["to-lake"]);
  });

  it("keeps exits without opened_by open from the start", () => {
    expect(openExits(FIXTURE_SCENES["fx-lake"]!, []).map((e) => e.id)).toEqual(["to-castle"]);
  });
});

describe("nextInteraction", () => {
  it("returns the first unanswered interaction, then null", () => {
    expect(nextInteraction(forest, [])?.id).toBe("share");
    expect(nextInteraction(forest, ["share-no"])).toBeNull();
  });
});

describe("view and plate", () => {
  it("lets the setting pick the view: side for places one travels through", () => {
    expect(viewFor("road")).toBe("side");
    expect(viewFor("water")).toBe("side");
    expect(viewFor("forest")).toBe("iso");
    expect(viewFor("castle")).toBe("iso");
  });

  it("picks a plate for the setting", () => {
    expect(plateForScene(FIXTURE_SCENES["fx-lake"]!)).toBe("lake");
    expect(plateForScene(FIXTURE_SCENES["fx-castle"]!)).toBe("far-castle");
  });
});

describe("fixtures", () => {
  it("link every exit to a fixture or back to the dream, starting from a fixture", () => {
    expect(FIXTURE_SCENES[FIXTURE_START]).toBeDefined();
    for (const spec of Object.values(FIXTURE_SCENES)) {
      for (const exit of spec.exits) {
        expect(exit.id in FIXTURE_LINKS).toBe(true);
        const to = FIXTURE_LINKS[exit.id];
        if (to) expect(FIXTURE_SCENES[to]).toBeDefined();
      }
    }
  });

  it("carry no corpus passage", () => {
    for (const spec of Object.values(FIXTURE_SCENES)) {
      expect(spec.episode.seto).toMatch(/Invented placeholder/);
      expect(spec.episode.archive_ref).toMatch(/^INVENTED/);
    }
  });
});
