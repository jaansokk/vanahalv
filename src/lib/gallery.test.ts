import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "../../assets/library/manifest.v1.json";
import { backdropUrl, libraryUrl } from "./assets";
import { DREAM_PLATE, LEVEL_PLATES, PLATES, SETTINGS } from "./backdrops";
import { CATEGORIES, GALLERY, VIEW_DIRECTION, filterGallery, findEntry, fitDistance, framing, isCategory, isSetting, mutedTone, sceneSizes, sizeLabel } from "./gallery";
import { HERITAGE } from "./heritage";
import { PEOPLE } from "./made/catalogue";
import { WALK_INS } from "./walkIn";
import { TIMES_OF_DAY } from "./timeOfDay";

const of = (collection: string) => GALLERY.filter((e) => e.collection === collection);

describe("the gallery", () => {
  // Counted from the manifest, so a new model needs no change here.
  it("shows every model of the library's manifest, in its order", () => {
    expect(manifest.assets.length).toBeGreaterThan(0);
    expect(of("library").map((e) => e.id)).toEqual(manifest.assets.map((a) => a.id));
  });

  it("can load every library model, from the build too", () => {
    for (const e of of("library")) expect(libraryUrl(e.path!)).toMatch(/\.glb$/);
  });

  it("shows every heritage asset", () => {
    expect(of("heritage").map((e) => e.id)).toEqual([...HERITAGE.map((h) => h.id), ...WALK_INS.filter((b) => b.about).map((b) => b.id)]);
    for (const e of of("heritage")) expect(e.status).toMatch(/Kaisa Langer's review.*never used on villains/i);
  });

  it("shows every backdrop in assets/backdrops/, the dream's night sky and the variants for each time of day included", () => {
    const root = new URL("../../assets/backdrops/", import.meta.url);
    const plates = readdirSync(root).filter((f) => f.endsWith(".jpg"));
    const variants = TIMES_OF_DAY.flatMap((t) => readdirSync(new URL(`${t}/`, root)).filter((f) => f.endsWith(".jpg")).map((f) => `${t}/${f}`));
    const paths = of("backdrops").map((e) => e.path!);
    expect([...paths].sort()).toEqual([...plates, ...variants].map((f) => f.replace(/\.jpg$/, "")).sort());
    expect(paths).toContain(DREAM_PLATE);
    // A variant of each scene plate for each time of day.
    expect(paths).toHaveLength((PLATES.length + LEVEL_PLATES.length) * (1 + TIMES_OF_DAY.length) + 1);
    for (const e of of("backdrops")) expect(backdropUrl(e.path!)).toMatch(/\.jpg$/);
  });

  it("gives every asset a unique id, a category and settings from the scene contract", () => {
    expect(new Set(GALLERY.map((e) => e.id)).size).toBe(GALLERY.length);
    for (const e of GALLERY) {
      expect(isCategory(e.category)).toBe(true);
      for (const s of e.settings) expect(isSetting(s)).toBe(true);
    }
  });

  it("gives every library model its licence and a linked source", () => {
    for (const e of of("library")) {
      expect(e.licence?.name).toBeTruthy();
      expect(e.sources.length).toBeGreaterThan(0);
      for (const s of [...e.sources, ...e.follows]) expect(s.url).toMatch(/^https:\/\//);
    }
  });

  it("lists what a model made for the game follows apart from its sources", () => {
    const hare = findEntry("animal_hare")!;
    expect(hare.sources.map((s) => s.title)).toEqual(["Brown hare, built in code"]);
    expect(hare.follows.length).toBeGreaterThan(1);
    for (const s of hare.follows) expect(s.title).not.toMatch(/^Reference/);
    expect(findEntry("human_king")!.follows).toEqual([]);
  });

  it("names each backdrop's painter, and states no licence its credits don't give", () => {
    for (const e of of("backdrops")) {
      expect(e.licence).toBeNull();
      expect(e.sources[0]?.title).toMatch(/gpt-image-2\.6-(sunburst|flare)/);
    }
  });

  it("finds an asset by its id, and nothing by an unknown one", () => {
    expect(findEntry("animal_fox")?.name).toBeTruthy();
    expect(findEntry("heritage_mortar")?.collection).toBe("heritage");
    expect(findEntry("lake")?.category).toBe("backdrop");
    expect(findEntry("nonsense")).toBeNull();
    expect(findEntry(null)).toBeNull();
  });
});

describe("filterGallery", () => {
  it("shows everything with no filter", () => {
    expect(filterGallery(GALLERY, { category: "all", setting: "all" })).toHaveLength(GALLERY.length);
  });

  it("filters by category", () => {
    const characters = [...manifest.assets, ...HERITAGE, ...PEOPLE].filter((a) => a.category === "character").map((a) => a.id);
    expect(filterGallery(GALLERY, { category: "character", setting: "all" }).map((e) => e.id).sort()).toEqual(characters.sort());
    expect(filterGallery(GALLERY, { category: "backdrop", setting: "all" })).toHaveLength((PLATES.length + LEVEL_PLATES.length) * (1 + TIMES_OF_DAY.length) + 1);
    for (const c of CATEGORIES) expect(filterGallery(GALLERY, { category: c, setting: "all" }).length).toBeGreaterThan(0);
  });

  it("filters by setting, across the library, the heritage assets and the backdrops", () => {
    const water = filterGallery(GALLERY, { category: "all", setting: "water" });
    expect(water.map((e) => e.id)).toContain("water_rowboat");
    expect(water.map((e) => e.id)).toContain("lake");
    expect(water.every((e) => e.settings.includes("water"))).toBe(true);
    expect(filterGallery(GALLERY, { category: "all", setting: "yard" }).map((e) => e.id)).toContain("heritage_tub");
  });

  it("combines the two, and can find nothing", () => {
    const both = filterGallery(GALLERY, { category: "building", setting: "castle" });
    expect(both.length).toBeGreaterThan(0);
    expect(both.every((e) => e.category === "building" && e.settings.includes("castle"))).toBe(true);
    expect(filterGallery(GALLERY, { category: "backdrop", setting: "underworld" })).toEqual([]);
  });

  it("knows every setting of the scene contract", () => {
    for (const s of SETTINGS) expect(isSetting(s)).toBe(true);
    expect(isSetting("moon")).toBe(false);
    expect(isCategory("vehicle")).toBe(false);
  });
});

describe("mutedTone", () => {
  it("gives a figure its first kind's material, as a cast member of that kind gets", () => {
    expect(mutedTone(findEntry("animal_fox")!)).toBe("animal");
    expect(mutedTone({ ...findEntry("animal_fox")!, kinds: ["supernatural", "human"] })).toBe("supernatural");
    expect(mutedTone(findEntry("human_king")!)).toBe("human");
  });

  it("gives an item the items' material, as a scene casts it", () => {
    expect(mutedTone(findEntry("item_wooden_barrel")!)).toBe("item");
    for (const e of of("library").filter((e) => e.category === "item")) expect(mutedTone(e)).toBe("item");
  });

  it("gives anything else the props' material, as the hiding place has", () => {
    for (const category of ["prop", "building", "foliage", "terrain"]) {
      for (const e of of("library").filter((e) => e.category === category)) expect(mutedTone(e)).toBe("prop");
    }
    expect(mutedTone(findEntry("heritage_chest")!)).toBe("prop");
  });
});

describe("sceneSizes", () => {
  it("says the height a figure is scaled to", () => {
    expect(sceneSizes(findEntry("animal_fox")!)).toEqual(["In a scene: scaled to 0.55 m tall, or 1.35 times that for a giant"]);
  });

  it("says the size of an item, a hiding place, or both, and nothing for what a scene never casts", () => {
    expect(sceneSizes(findEntry("item_iron_key")!)).toEqual(["As an item: scaled to 0.45 m at its largest"]);
    expect(sceneSizes(findEntry("forest_bush_green")!)).toEqual(["As a hiding place: scaled to 1.70 m at its largest"]);
    expect(sceneSizes(findEntry("item_wooden_barrel")!)).toHaveLength(2);
    expect(sceneSizes(findEntry("road_path_straight")!)).toEqual([]);
    // One can hide in the oven, but a scene's hiding place never stands as it.
    expect(sceneSizes(findEntry("house_oven_stove")!).some((line) => line.startsWith("As a hiding place"))).toBe(false);
    expect(sceneSizes(findEntry("heritage_chest")!)).toEqual([]);
    expect(sceneSizes(findEntry("night-sky")!)).toEqual([]);
  });
});

describe("framing", () => {
  it("looks at the middle of the model from where it fits the view", () => {
    const min = { x: -0.5, y: 0, z: -0.3 };
    const max = { x: 0.5, y: 1.8, z: 0.3 };
    const f = framing(min, max, 35);
    expect(f.target).toEqual({ x: 0, y: 0.9, z: 0 });
    const offset = { x: f.position.x - f.target.x, y: f.position.y - f.target.y, z: f.position.z - f.target.z };
    const distance = Math.hypot(offset.x, offset.y, offset.z);
    const radius = Math.hypot(1, 1.8, 0.6) / 2;
    expect(distance * Math.sin((35 * Math.PI) / 360)).toBeGreaterThanOrEqual(radius);
    expect(offset.x / distance).toBeCloseTo(VIEW_DIRECTION.x);
    expect(offset.y / distance).toBeCloseTo(VIEW_DIRECTION.y);
    expect(offset.z / distance).toBeCloseTo(VIEW_DIRECTION.z);
    expect(f.near).toBeLessThan(distance - radius);
    expect(f.far).toBeGreaterThan(distance + radius);
  });

  it("stands further back for a view narrower than it is high, and no closer for a wide one", () => {
    const min = { x: -1, y: 0, z: -1 };
    const max = { x: 1, y: 2, z: 1 };
    const away = (aspect: number) => {
      const f = framing(min, max, 35, aspect);
      return Math.hypot(f.position.x - f.target.x, f.position.y - f.target.y, f.position.z - f.target.z);
    };
    expect(away(0.6)).toBeGreaterThan(away(1));
    expect(away(2)).toBeCloseTo(away(1));
    const half = Math.atan(Math.tan((35 * Math.PI) / 360) * 0.6);
    expect(away(0.6) * Math.sin(half)).toBeGreaterThanOrEqual(Math.hypot(2, 2, 2) / 2);
  });

  it("stands as far back as fitDistance says, so a resized view can be fitted again", () => {
    const min = { x: -2, y: 0, z: -0.5 };
    const max = { x: 2, y: 0.1, z: 0.5 };
    for (const aspect of [0.4, 0.7, 1, 1.6]) {
      const f = framing(min, max, 35, aspect);
      const away = Math.hypot(f.position.x - f.target.x, f.position.y - f.target.y, f.position.z - f.target.z);
      expect(away).toBeCloseTo(fitDistance(min, max, 35, aspect));
    }
    expect(fitDistance(min, max, 35, 0.4)).toBeGreaterThan(fitDistance(min, max, 35, 0.7));
  });

  it("keeps a camera back from a model with no size", () => {
    const p = { x: 0, y: 0, z: 0 };
    const f = framing(p, p, 35);
    expect(Math.hypot(f.position.x, f.position.y, f.position.z)).toBeGreaterThan(0);
  });
});

describe("sizeLabel", () => {
  it("gives width, height and depth", () => {
    expect(sizeLabel({ x: -0.25, y: 0, z: -0.1 }, { x: 0.25, y: 1.72, z: 0.1 })).toBe("0.50 × 1.72 × 0.20 m");
    expect(sizeLabel({ x: 0, y: 0, z: 0 }, { x: 12.34, y: 3, z: 40 })).toBe("12.3 × 3.00 × 40.0 m");
  });
});
