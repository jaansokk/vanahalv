import { describe, expect, it } from "vitest";
import manifest from "../../assets/library/manifest.v1.json";
import { SETTINGS } from "./backdrops";
import { ASSETS, words } from "./casting";
import { FIXTURE_SCENES } from "./fixtures";
import {
  DEFAULT_HIDING,
  HIDING_BY_SETTING,
  HIDING_CHOICES,
  HIDING_PLACES,
  HIDING_PROPS,
  HIDING_SIZES,
  castHidingPlace,
  hidingFor,
  hidingPlaceOf,
  hidingSize,
} from "./hidingPlaces";

// Every hiding place below is invented for the test.
const asset = (id: string) => ASSETS.find((a) => a.id === id);
const fallbacks = manifest.setting_fallbacks as Record<string, string>;

describe("the hiding-place table", () => {
  it("names only props of the library that one can hide in", () => {
    for (const row of HIDING_PLACES) {
      expect(asset(row.prop), row.prop).toBeDefined();
      expect(asset(row.prop)!.affordances, row.prop).toContain("hide_in");
    }
    expect(HIDING_PROPS).toHaveLength(35);
  });

  it("keys on generic English words, each in one row only", () => {
    const seen = new Set<string>();
    for (const row of HIDING_PLACES) {
      for (const k of row.keywords) {
        expect(words(k).join(" "), k).toBe(k);
        expect(seen.has(k), k).toBe(false);
        seen.add(k);
      }
    }
  });

  it("lets no row take another's keyword: each keyword alone picks its own row", () => {
    for (const row of HIDING_PLACES) {
      for (const k of row.keywords) expect(castHidingPlace(k, "other"), k).toEqual({ id: row.prop, by: "table" });
    }
    expect(castHidingPlace("behind the fallen tree", "forest").id).toBe("forest_fallen_log_moss");
  });

  it("picks the prop the hiding place names, as whole words", () => {
    expect(castHidingPlace("behind the big stove", "house")).toEqual({ id: "house_hearth_fireplace", by: "table" });
    expect(castHidingPlace("under an upturned boat", "road")).toEqual({ id: "water_rowboat", by: "table" });
    expect(castHidingPlace("up in the hayloft", "yard").id).toBe("house_hay_bale");
    expect(castHidingPlace("up in an old oak", "forest").id).toBe("forest_broadleaf_tree");
    expect(castHidingPlace("the apple tree by the gate", "yard").id).toBe("forest_broadleaf_tree");
    expect(castHidingPlace("the tall pine tree", "forest").id).toBe("forest_pine_tree_1");
    expect(castHidingPlace("a castle on the hill", "castle").id).toBe("castle_tower_large");
  });

  it("reads a plural as its singular", () => {
    expect(castHidingPlace("among the bushes", "road").id).toBe("forest_bush_green");
    expect(castHidingPlace("under the willows", "water").id).toBe("water_willow_tree");
  });

  it("takes the first row it names, so a thing beats the building it stands in", () => {
    expect(castHidingPlace("the miller's house, behind the stove", "house").id).toBe("house_hearth_fireplace");
    expect(castHidingPlace("a barrel in the barn", "yard").id).toBe("item_wooden_barrel");
    expect(castHidingPlace("the ferryman's hut across the river", "water").id).toBe("house_cottage_1");
    expect(castHidingPlace("the reeds by the river", "water").id).toBe("water_willow_tree");
  });

  it("reads leaves as a place to hide only when nothing else is named", () => {
    expect(castHidingPlace("a heap of leaves", "forest")).toEqual({ id: "forest_bush_green", by: "table" });
    expect(castHidingPlace("the sauna where the maid leaves her broom", "sauna").id).toBe("house_cottage_2");
  });

  it("doesn't match part of a word", () => {
    expect(castHidingPlace("a bushel basket", "field").id).toBe("item_cloth_sack");
    expect(castHidingPlace("the wellhouse", "forest")).toEqual({ id: HIDING_BY_SETTING.forest, by: "setting" });
    expect(castHidingPlace("a boathouse", "water")).toEqual({ id: HIDING_BY_SETTING.water, by: "setting" });
  });

  it("gives a hiding place missing from the table a prop that suits the scene's setting", () => {
    expect(castHidingPlace("a dry ditch", "road")).toEqual({ id: "forest_bush_green", by: "setting" });
    expect(castHidingPlace(null, "house")).toEqual({ id: "house_hearth_fireplace", by: "setting" });
    expect(castHidingPlace("", "water")).toEqual({ id: "water_rowboat", by: "setting" });
    expect(castHidingPlace("a dry ditch", "the moon")).toEqual({ id: DEFAULT_HIDING, by: "setting" });
  });
});

describe("the props by setting", () => {
  it("has one for every setting, that one can hide in and that suits it", () => {
    for (const setting of SETTINGS) {
      const id = HIDING_BY_SETTING[setting];
      expect(asset(id)?.affordances, setting).toContain("hide_in");
      const suits = asset(id)!.settings.includes(setting) || asset(id)!.settings.includes(fallbacks[setting] ?? setting);
      expect(suits, `${setting}: ${id}`).toBe(true);
    }
    expect(asset(DEFAULT_HIDING)?.affordances).toContain("hide_in");
  });
});

describe("the props a hiding place can be cast as", () => {
  it("are the table's, the settings' and the default, all of them props one can hide in", () => {
    for (const id of HIDING_CHOICES) expect(HIDING_PROPS, id).toContain(id);
    expect(HIDING_CHOICES.has(DEFAULT_HIDING)).toBe(true);
    expect(HIDING_CHOICES.has("house_hearth_fireplace")).toBe(true);
    // The oven is a modern kitchen range, so the hearth stands in for it.
    expect(HIDING_CHOICES.has("house_oven_stove")).toBe(false);
  });
});

describe("hiding sizes", () => {
  it("has a size for every prop one can hide in, large enough to hide in", () => {
    expect(Object.keys(HIDING_SIZES).sort()).toEqual([...HIDING_PROPS].sort());
    for (const id of HIDING_PROPS) {
      expect(hidingSize(id), id).toBeGreaterThanOrEqual(1.2);
      expect(hidingSize(id), id).toBeLessThanOrEqual(4);
    }
  });
});

describe("hidingFor", () => {
  it("reads the hide template's hiding place, and the setting without one", () => {
    const road = FIXTURE_SCENES["fx-road"]!;
    expect(hidingPlaceOf(road)).toBe("the ditch by the road");
    expect(hidingFor(road)).toEqual({ id: "forest_bush_green", by: "setting" });
    expect(hidingFor({ ...road, slots: { hiding_place_en: "a stack of hay" } })).toEqual({ id: "house_hay_bale", by: "table" });
  });

  it("reads no hiding place from a slot that isn't text", () => {
    expect(hidingPlaceOf({ slots: {} })).toBeNull();
    expect(hidingPlaceOf({ slots: { hiding_place_en: 3 } })).toBeNull();
    expect(hidingPlaceOf({ slots: { hiding_place_en: "  " } })).toBeNull();
  });
});
