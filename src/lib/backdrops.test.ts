import { describe, expect, it } from "vitest";
import { backdropUrl, textureUrl } from "./assets";
import { DEFAULT_PLATE, DREAM_PLATE, PLATES, SETTINGS, isPlate, nextPlate, plateFor } from "./backdrops";

describe("backdrop plates", () => {
  it("each have an image in assets/backdrops/", () => {
    for (const p of PLATES) expect(backdropUrl(p.id)).toMatch(/\.jpg$/);
    expect(backdropUrl(DREAM_PLATE)).toMatch(/\.jpg$/);
  });

  it("have unique ids and belong to settings of the scene spec", () => {
    expect(new Set(PLATES.map((p) => p.id)).size).toBe(PLATES.length);
    for (const p of PLATES) expect(SETTINGS).toContain(p.setting);
  });

  it("cover the five most common settings", () => {
    for (const s of ["house", "castle", "forest", "road", "water"] as const) expect(plateFor(s)).not.toBeNull();
    expect(plateFor("underworld")).toBeNull();
  });

  it("default to the look slice's clearing", () => {
    expect(isPlate(DEFAULT_PLATE)).toBe(true);
    expect(plateFor("forest")?.id).toBe(DEFAULT_PLATE);
    expect(isPlate("night-sky")).toBe(false);
    expect(isPlate(null)).toBe(false);
  });

  it("cycle in both directions and wrap round", () => {
    const first = PLATES[0]!.id;
    const last = PLATES[PLATES.length - 1]!.id;
    expect(nextPlate(last)).toBe(first);
    expect(nextPlate(first, -1)).toBe(last);
    expect(nextPlate("missing")).toBe(first);
  });
});

describe("photo textures", () => {
  it("have colour, normal and roughness maps", () => {
    for (const id of ["pine_bark", "lichen_rock", "forrest_ground_03"]) {
      for (const map of ["diff", "nor_gl", "rough"] as const) expect(textureUrl(id, map)).toMatch(/\.jpg$/);
    }
  });

  it("fail loudly when missing", () => {
    expect(() => textureUrl("granite", "diff")).toThrow(/Missing asset/);
  });
});
