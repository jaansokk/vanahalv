import { describe, expect, it } from "vitest";
import { presetFor, showsClearSky } from "./atmosphere";
import { PLATES, SETTINGS } from "./backdrops";
import { BUILDINGS, footprint, inRect, type BuildingId } from "./buildings";
import { ASSETS } from "./casting";
import { FIXTURE_SCENES } from "./fixtures";
import { HERITAGE } from "./heritage";
import { openExits, type SceneSpec } from "./sceneSpec";
import { REACH, stageFor, subjectFigure, type Spot, type Stage } from "./stage";
import {
  LAYOUTS,
  NO_CAMP,
  OFFSETS_X,
  OFFSETS_Z,
  STAGES,
  backdropOf,
  barrenOf,
  buildingPlacement,
  clearingsOf,
  episodeKey,
  layoutOf,
  lightOf,
  obstaclesOf,
  readStagePin,
  sceneryOf,
  stageById,
  stageOfSetting,
  stagePickOf,
  variantOf,
  type Obstacle,
  type StageDef,
} from "./stages";
import { TIMES_OF_DAY, WEATHERS } from "./timeOfDay";

const forest = FIXTURE_SCENES["fx-forest"]!;

/** A hide scene with four exits, four others and three items: as full as a stage gets in play. */
const full: SceneSpec = {
  ...forest,
  template: "hide",
  cast: [
    ...forest.cast,
    ...["a", "b", "c"].map((id) => ({ id, seto_name: "[invented]", gloss_en: id, type_en: "man", kind: "human", role: "other" })),
  ],
  items: ["i1", "i2", "i3"].map((id) => ({ id, seto_name: "[invented]", gloss_en: "a stone", function: "token", magic: false })),
  slots: { hider: "girl", seeker: "fox", hiding_place_en: "behind a stone", threat_en: "[invented]" },
  exits: [0, 1, 2, 3].map((i) => ({ ...forest.exits[0]!, id: `e${i}` })),
};

const views = ["iso", "side"] as const;

/** How far a point stands outside an obstacle, 0 or less inside it. */
function clearance(p: Spot, o: Obstacle): number {
  if ("circle" in o) return Math.hypot(p.x - o.circle.x, p.z - o.circle.z) - o.circle.r;
  const dx = Math.max(o.rect.minX - p.x, 0, p.x - o.rect.maxX);
  const dz = Math.max(o.rect.minZ - p.z, 0, p.z - o.rect.maxZ);
  if (dx === 0 && dz === 0) return -Math.min(p.x - o.rect.minX, o.rect.maxX - p.x, p.z - o.rect.minZ, o.rect.maxZ - p.z);
  return Math.hypot(dx, dz);
}

/** Where Elli can walk without scenery: the clearing's circle and the side lane's strip, inside the edges of the world. */
function walkable(p: Spot): boolean {
  const inClearing = Math.hypot(p.x, p.z) < 8.5 - 0.3;
  const inLane = p.z > -2.6 + 0.3 && p.z < 13 - 0.5 && Math.abs(p.x) < 34 - 0.5;
  return inClearing || inLane;
}

function spotsOf(s: Stage): { name: string; spot: Spot; clear: number }[] {
  return [
    { name: "start", spot: s.start, clear: 1 },
    ...s.figures.map((f) => ({ name: f.key, spot: f as Spot, clear: 1 })),
    ...(s.hiding ? [{ name: "hiding", spot: s.hiding, clear: REACH.hide }] : []),
    ...s.exits.map((e) => ({ name: e.id, spot: e as Spot, clear: REACH.exit })),
  ];
}

const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

describe("stages", () => {
  it("give every setting of the scene contract exactly one stage", () => {
    for (const setting of SETTINGS) {
      expect(STAGES.filter((s) => s.settings.includes(setting))).toHaveLength(1);
      expect(stageOfSetting(setting).settings).toContain(setting);
    }
  });

  it("are the issue's seven, each with a default variant and unique variant ids", () => {
    expect(STAGES.map((s) => s.id)).toEqual(["farmyard", "forest-clearing", "forest-road", "kings-court", "lakeshore", "dark-forest", "bog-field"]);
    for (const s of STAGES) {
      expect(s.variants.length).toBeGreaterThan(0);
      expect(new Set(s.variants.map((v) => v.id)).size).toBe(s.variants.length);
    }
  });

  it("keep their keywords generic: lower-case words, never a full place name", () => {
    for (const s of STAGES) {
      for (const v of s.variants) {
        expect(v.keywords.length).toBeGreaterThan(0);
        for (const k of v.keywords) expect(k).toMatch(/^[a-z]+( [a-z]+)?$/);
      }
    }
  });
});

describe("the backdrop table", () => {
  it("names only plates that exist, and uses every scene plate", () => {
    const named = new Set(STAGES.flatMap((s) => s.backdrops));
    for (const id of named) expect(PLATES.map((p) => p.id)).toContain(id);
    for (const p of PLATES) expect(named.has(p.id)).toBe(true);
  });

  it("is many to many: a stage can have several plates and a plate several stages", () => {
    expect(STAGES.some((s) => s.backdrops.length > 1)).toBe(true);
    for (const p of PLATES) {
      if (STAGES.filter((s) => s.backdrops.includes(p.id)).length > 1) return;
    }
    throw new Error("no plate matches more than one stage");
  });

  it("lets a scene show only a plate that matches its stage, the same for the same seed and index", () => {
    for (const stage of STAGES) {
      const shown = new Set<string>();
      for (let seed = 0; seed < 40; seed++) {
        for (let index = 0; index < 6; index++) {
          const plate = backdropOf(stage, seed, index);
          expect(stage.backdrops).toContain(plate);
          expect(backdropOf(stage, seed, index)).toBe(plate);
          shown.add(plate);
        }
      }
      // Each matching plate shows in some session.
      expect(shown.size).toBe(stage.backdrops.length);
    }
  });
});

describe("variants", () => {
  const court = stageById("kings-court");
  const farm = stageById("farmyard");

  it("are picked by a keyword in the place name, matched as a whole word, a plural for its singular", () => {
    expect(variantOf(court, "the king's town").variant.id).toBe("town");
    expect(variantOf(court, "the royal court").variant.id).toBe("court");
    expect(variantOf(court, "towns of the kingdom").variant.id).toBe("town");
    expect(variantOf(farm, "the sauna beside the house").variant.id).toBe("sauna");
    expect(variantOf(farm, "the saunas").variant.id).toBe("sauna");
    // "bathroom" is no bath, nor "downtown" a town.
    expect(variantOf(farm, "a bathroom").by).toBe("default");
    expect(variantOf(court, "downtown").by).toBe("default");
  });

  it("fall back to the stage's default, for a name with no keyword or none at all", () => {
    expect(variantOf(court, "somewhere far away")).toEqual({ variant: court.variants[0], by: "default" });
    expect(variantOf(farm, null).variant.id).toBe("farm");
  });

  it("let another variant's keyword win over the default's", () => {
    // "house" is the farm's, and "storehouse" is an outbuilding's: the more particular wins.
    expect(variantOf(farm, "the storehouse by the house").variant.id).toBe("outbuildings");
    expect(variantOf(stageById("forest-clearing"), "a hut under a great oak").variant.id).toBe("hut");
  });
});

describe("layouts", () => {
  it("are the same for the same episode, and vary between episodes", () => {
    const keys = Array.from({ length: 200 }, (_, i) => `mjp${String(i).padStart(5, "0")}.${(i % 7) + 1}`);
    for (const k of keys) expect(layoutOf(k)).toEqual(layoutOf(k));
    const layouts = keys.map(layoutOf);
    expect(new Set(layouts.map((l) => l.mirror)).size).toBe(2);
    expect(new Set(layouts.map((l) => l.dx)).size).toBe(OFFSETS_X.length);
    expect(new Set(layouts.map((l) => l.dz)).size).toBe(OFFSETS_Z.length);
  });

  it("are keyed by the record and episode, or the scene's ID where there is no record", () => {
    expect(episodeKey({ id: "x", episode: { record_id: "mjp00001", episode: 3 } })).toBe("mjp00001.3");
    expect(episodeKey({ id: "fx-forest", episode: {} })).toBe("fx-forest");
  });

  it("keep the subject, the exits and the hiding place in the rules of stage.ts, in every layout and view", () => {
    for (const view of views) {
      for (const layout of LAYOUTS) {
        const s = stageFor(full, view, layout);
        const subject = s.spots["character:fox"]!;
        for (const e of s.exits) expect(dist(e, subject)).toBeGreaterThan(REACH.leave + REACH.exit + 0.8);
        // Walking into the hiding place from the subject comes before walking away.
        expect(dist(s.hiding!, subject) + REACH.hide).toBeLessThan(REACH.leave);
        expect(dist(s.start, subject)).toBeGreaterThan(REACH.engage);
        expect(dist(s.start, s.hiding!)).toBeGreaterThan(REACH.hide + 1);
        for (const e of s.exits) expect(dist(s.start, e)).toBeGreaterThan(REACH.exit + 1);
      }
    }
  });

  it("keep seven items apart, and in the side view apart along the lane, where labels part", () => {
    const seven = { ...full, items: ["1", "2", "3", "4", "5", "6", "7"].map((id) => ({ ...full.items[0]!, id: `i${id}` })) };
    for (const view of views) {
      for (const layout of LAYOUTS) {
        const items = stageFor(seven, view, layout).figures.filter((f) => f.kind === "item");
        expect(items).toHaveLength(7);
        for (let i = 0; i < items.length; i++)
          for (let j = i + 1; j < items.length; j++) {
            const apart = view === "side" ? Math.abs(items[i]!.x - items[j]!.x) : dist(items[i]!, items[j]!);
            expect(apart, `${view} items ${i} and ${j}`).toBeGreaterThanOrEqual(1.4);
          }
      }
    }
  });

  it("stand side-view exits that can be open together on opposite sides of the subject", () => {
    // In the side lane, walking to the farther of two exits on one side would cross the nearer.
    const [yes, no] = ["share-yes", "share-no"];
    const gates = [
      [[no], [yes], [no]],
      [[yes], [no], [yes]],
      [[yes], [no], [no]],
      [[yes, no], [yes], [no]],
      [[yes], [yes]],
      [[], [yes], [no]],
    ];
    for (const gate of gates) {
      const spec = { ...forest, exits: gate.map((opened_by, i) => ({ ...forest.exits[0]!, id: `e${i}`, opened_by })) };
      for (const layout of LAYOUTS) {
        const s = stageFor(spec, "side", layout);
        const subject = s.spots[subjectFigure(s, "character:fox")!]!;
        for (const chosen of [yes, no]) {
          const open = openExits(spec, [chosen]).map((x) => s.exits.find((e) => e.id === x.id)!);
          const sides = open.map((e) => Math.sign(e.x - subject.x));
          expect(new Set(sides).size, `${JSON.stringify(gate)} after ${chosen}`).toBe(open.length);
        }
      }
    }
  });

  it("keep figures apart, so neither they nor their labels overlap", () => {
    // Items 1.5 m apart beside the subject; in the side view, a figure behind the lane passes 1 m from another.
    for (const view of views) {
      for (const layout of LAYOUTS) {
        const s = stageFor({ ...full, cast: full.cast.slice(0, 4), items: full.items.slice(0, 2) }, view, layout);
        const f = s.figures;
        for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) expect(dist(f[i]!, f[j]!)).toBeGreaterThanOrEqual(view === "iso" ? 1.4 : 1.4);
      }
    }
  });

  it("keep every figure within reach of the side lane", () => {
    for (const layout of LAYOUTS) for (const f of stageFor(full, "side", layout).figures) expect(Math.abs(f.z)).toBeLessThan(REACH.near);
  });

  it("keep every spot reachable on every stage and variant: on open ground, clear of the scenery, and in a straight line from the start", () => {
    const failures: string[] = [];
    for (const stage of STAGES) {
      for (const variant of stage.variants) {
        const obstacles = obstaclesOf(stage, variant);
        for (const view of views) {
          for (const layout of LAYOUTS) {
            const s = stageFor(full, view, layout);
            for (const { name, spot, clear } of spotsOf(s)) {
              const where = `${stage.id}/${variant.id} ${view} ${JSON.stringify(layout)} ${name}`;
              if (!walkable(spot)) failures.push(`${where} off the open ground`);
              for (const o of obstacles) if (clearance(spot, o) < clear) failures.push(`${where} too near ${JSON.stringify(o)}`);
              // Elli, about 0.3 m wide, walks there straight from the start.
              for (let t = 0; t <= 1; t += 0.05) {
                const p = { x: s.start.x + (spot.x - s.start.x) * t, z: s.start.z + (spot.z - s.start.z) * t };
                for (const o of obstacles) if (clearance(p, o) <= 0.4) failures.push(`${where} blocked by ${JSON.stringify(o)}`);
              }
            }
          }
        }
      }
    }
    expect(failures.slice(0, 5)).toEqual([]);
  });
});

describe("scenery", () => {
  const heritageIds = new Set<string>(HERITAGE.map((h) => h.id));

  it("uses only credited pieces: models of the asset library and heritage assets", () => {
    for (const stage of STAGES) {
      for (const variant of stage.variants) {
        for (const p of sceneryOf(stage, variant)) {
          if (p.kind === "model") expect(ASSETS.map((a) => a.id), p.id).toContain(p.id);
          else if (p.kind === "building") expect(heritageIds.has(p.id)).toBe(true);
          else for (const id of ["heritage_mortar", "heritage_tub", "heritage_bucket", "heritage_chest"]) expect(heritageIds.has(id)).toBe(true);
        }
      }
    }
  });

  it("stands the farmyard's heritage buildings and household props, each building once in a variant", () => {
    const farmyard = stageById("farmyard");
    const farm = sceneryOf(farmyard, farmyard.variants[0]!);
    expect(farm.filter((p) => p.kind === "building").map((p) => p.id).sort()).toEqual(["heritage_farmhouse", "heritage_granary", "heritage_sauna"]);
    expect(farm.some((p) => p.kind === "household")).toBe(true);
    for (const v of farmyard.variants) {
      const ids = sceneryOf(farmyard, v).flatMap((p) => (p.kind === "building" ? [p.id] : []));
      expect(ids.length).toBeGreaterThan(0);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("stands heritage only in the farmyard, and keeps the camp for the dream", () => {
    for (const stage of STAGES) {
      if (stage.id === "farmyard") continue;
      for (const v of stage.variants) for (const p of sceneryOf(stage, v)) expect(p.kind).toBe("model");
    }
    const camp = ["forest_camp_tent", "forest_campfire_lit"];
    for (const stage of STAGES) for (const v of stage.variants) for (const p of sceneryOf(stage, v)) expect(camp).not.toContain(p.kind === "model" ? p.id : "");
  });

  it("keeps the buildings' footprints apart, and clear of trees and grass", () => {
    for (const stage of STAGES) {
      for (const v of stage.variants) {
        const placed = sceneryOf(stage, v).flatMap((p) => (p.kind === "building" ? [footprint(BUILDINGS[p.id as BuildingId], buildingPlacement(p))] : []));
        for (let i = 0; i < placed.length; i++) {
          for (let j = i + 1; j < placed.length; j++) {
            const a = placed[i]!;
            const b = placed[j]!;
            expect(a.maxX < b.minX || b.maxX < a.minX || a.maxZ < b.minZ || b.maxZ < a.minZ).toBe(true);
          }
        }
        const clear = clearingsOf(stage, v);
        const barren = barrenOf(stage, v);
        for (const f of placed) {
          for (const [x, z] of [[f.minX, f.minZ], [f.maxX, f.maxZ]] as const) {
            expect(clear.some((r) => inRect(r, x, z))).toBe(true);
            expect(barren.some((r) => inRect(r, x, z))).toBe(true);
          }
        }
      }
    }
  });

  it("stands behind the play area or at the ends of the side lane, where both views frame it", () => {
    for (const stage of STAGES) {
      for (const v of stage.variants) {
        for (const p of sceneryOf(stage, v)) expect(p.z <= -9 || Math.abs(p.x) >= 12, `${stage.id}/${v.id} ${JSON.stringify(p)}`).toBe(true);
      }
    }
  });
});

describe("a scene's stage", () => {
  it("is the same for the same episode, whatever the session", () => {
    const spec = { id: "s1", episode: { setting: "castle" as const, place_en: "the king's town", record_id: "mjp00042", episode: 2 } };
    const a = stagePickOf(spec);
    expect(a.stage.id).toBe("kings-court");
    expect(a.variant.id).toBe("town");
    expect(stagePickOf({ ...spec, id: "s2" })).toEqual(a);
  });

  it("can be pinned by the address, to a stage or one of its variants", () => {
    expect(readStagePin("?stage=farmyard")).toEqual({ stage: "farmyard", variant: null });
    expect(readStagePin("?stage=farmyard/sauna")).toEqual({ stage: "farmyard", variant: "sauna" });
    expect(readStagePin("?stage=farmyard/nowhere")).toEqual({ stage: "farmyard", variant: null });
    expect(readStagePin("?stage=moon")).toBeNull();
    expect(readStagePin("")).toBeNull();
    const pinned = stagePickOf(forest, { stage: "lakeshore", variant: "river" });
    expect([pinned.stage.id, pinned.variant.id]).toEqual(["lakeshore", "river"]);
  });
});

describe("a stage's light", () => {
  it("never clears the sky, at any time of day or weather", () => {
    for (const stage of STAGES as readonly StageDef[]) {
      for (const time of TIMES_OF_DAY) for (const weather of WEATHERS) expect(showsClearSky(presetFor({ time, weather }, lightOf(stage))), `${stage.id} ${time} ${weather}`).toBe(false);
    }
  });

  it("adds more fill from the sky on every stage, for the camp's fire it lacks, on top of the stage's own", () => {
    const moment = { time: "sunset" as const, weather: "fog" as const };
    const plain = presetFor(moment);
    expect(presetFor(moment, lightOf(stageById("farmyard"))).hemiIntensity).toBeCloseTo(plain.hemiIntensity * NO_CAMP.scale!.hemiIntensity!);
    const dark = stageById("dark-forest");
    expect(lightOf(dark).scale!.hemiIntensity).toBeCloseTo(dark.adjustment!.scale!.hemiIntensity! * NO_CAMP.scale!.hemiIntensity!);
    expect(lightOf(dark).tint).toEqual(dark.adjustment!.tint);
  });
});
