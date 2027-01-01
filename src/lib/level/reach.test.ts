// What Elli can reach, which target Interact means, where she sets a thing down and where a short
// step may take her, on a small invented yard. The expectations are stated in the grown Elli's
// numbers, which the rules are written in: each test starts from her body, and puts Elli's in play
// where it says. ./stature.test.ts states the same rules at Elli's size.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ADULT, ELLI, body, setBody, sized } from "../traversal/body";
import { roomFor, segmentBlocked } from "../traversal/terrain";
import type { LevelModule, ObjectDef, Place, WorldState } from "./contract";
import { ARM, FACE_CONE, PUT_AHEAD, PUT_CLEAR, carriedOf, choose, clearReach, footprint, liftable, objectSolids, ownerOf, reachPoint, spotFor, stepToward, walkToward, worldTerrain } from "./reach";

import { initialWorld, offerAt, offers, startLevel } from "./state";

beforeEach(() => setBody(ADULT.scale));
afterEach(() => setBody(ELLI.scale));

const crate = (over: Partial<ObjectDef> = {}): ObjectDef => ({
  id: "crate",
  name: "crate",
  location: "yard",
  at: { x: 2, z: 0 },
  state: "closed",
  solidIn: ["closed"],
  boxes: [{ at: [0.5, 0.5, 0], size: [1, 1, 0.2] }],
  ...over,
});

function yard(objects: ObjectDef[] = [], extra: Partial<LevelModule> = {}): LevelModule {
  return {
    format: 1,
    id: "reach-yard",
    revision: 1,
    title: "t",
    languages: ["en"],
    strings: { en: { t: "Yard" } },
    locations: [
      { id: "yard", name: "t", kind: "exterior", view: "iso", area: { x: [-10, 10], z: [-10, 10] } },
      { id: "room", name: "t", kind: "interior", view: "iso", area: { x: [4, 8], z: [-2, 2] } },
    ],
    shapes: [
      { id: "ground", at: [0, -0.5, 0], size: [20, 1, 20] },
      // A wall across x = 4 with a doorway at z -0.6 to 0.6, the roof hidden from the room.
      { id: "wall-north", at: [4, 1.2, -1.3], size: [0.2, 2.4, 1.4] },
      { id: "wall-south", at: [4, 1.2, 1.3], size: [0.2, 2.4, 1.4] },
      { id: "roof", at: [6, 2.5, 0], size: [4.4, 0.2, 4.4], hiddenFrom: ["room"] },
      { id: "step", at: [-4, 0.25, 0], size: [2, 0.5, 2] },
      { id: "pond", at: [0, 0.3, -6], size: [4, 0.6, 3], water: true },
    ],
    objects,
    hazards: [{ id: "nettles", area: { x: [-1, 1], z: [5, 7] }, fail: "t" }],
    checkpoints: [{ id: "start", location: "yard", at: { x: 0, z: 0 } }],
    start: "start",
    endings: [{ id: "end", text: "t" }],
    ...extra,
  };
}

const feet = (x: number, z: number, y = 0) => ({ x, y, z });
const safe = (level: LevelModule) => (p: { x: number; z: number }) => !level.hazards!.some((h) => p.x >= h.area.x[0] && p.x <= h.area.x[1] && p.z >= h.area.z[0] && p.z <= h.area.z[1]);

describe("the geometry of a world", () => {
  it("adds each solid object's boxes where it stands and as it is turned, and none when it isn't solid", () => {
    const level = yard([crate({ yaw: 90 })]);
    const world = initialWorld(level);
    const [box] = objectSolids(level, world);
    expect(box!.id).toBe("crate#0");
    expect(ownerOf(box!.id)).toBe("crate");
    expect(ownerOf("wall-north")).toBe("wall-north");
    // The box sits 0.5 m along the crate's own x, which a quarter turn takes to -z.
    expect(box!.center.x).toBeCloseTo(2);
    expect(box!.center.z).toBeCloseTo(-0.5);
    expect(box!.center.y).toBeCloseTo(0.5);
    const t = worldTerrain(level, world);
    // Its long side, along its own x, now runs along z: a line along z through it is blocked, one beside it isn't.
    expect(segmentBlocked(t, feet(2, -2, 0.5), feet(2, 2, 0.5))).toBe(true);
    expect(segmentBlocked(t, feet(2.4, -2, 0.5), feet(2.4, 2, 0.5))).toBe(false);
    expect(segmentBlocked(t, feet(0, 0.3, 0.5), feet(4, 0.3, 0.5))).toBe(false);
    const open: WorldState = { ...world, objects: { ...world.objects, crate: { ...world.objects.crate!, state: "open" } } };
    expect(objectSolids(level, open)).toEqual([]);
    const hidden = yard([crate({ hiddenIn: ["closed"] })]);
    expect(objectSolids(hidden, initialWorld(hidden))).toEqual([]);
    const carried: WorldState = { ...world, carrying: "crate", objects: { ...world.objects, crate: { ...world.objects.crate!, place: "carried" } } };
    expect(objectSolids(level, carried)).toEqual([]);
  });

  it("keeps a shape hidden from view solid, and reads each world once", () => {
    const level = yard();
    const world = initialWorld(level);
    const t = worldTerrain(level, world);
    expect(worldTerrain(level, world)).toBe(t);
    expect(roomFor(t, feet(5.5, -0.2, 2.3), feet(6.5, 0.2, 2.45))).toBe(false);
  });
});

describe("what Elli can reach", () => {
  const level = yard([crate()]);
  const t = worldTerrain(level, initialWorld(level));

  it("reaches through a doorway, not through a wall, and over a low thing but not a tall one", () => {
    const inside = reachPoint({ x: 4.6, z: 0 });
    expect(clearReach(t, feet(3.6, 0), inside)).toBe(true);
    expect(clearReach(t, feet(3.6, -1.3), reachPoint({ x: 4.6, z: -1.3 }))).toBe(false);
    // The crate stands 1 m tall from x 2 to 3: a thing just behind it is out of reach, unless it is its own.
    expect(clearReach(t, feet(1.5, 0), reachPoint({ x: 3.2, z: 0 }))).toBe(false);
    expect(clearReach(t, feet(1.5, 0), reachPoint({ x: 2.5, z: 0 }), new Set(["crate"]))).toBe(true);
    // A thing on the crate's top is in reach over it.
    expect(clearReach(t, feet(1.5, 0), reachPoint({ x: 2.4, z: 0, y: 1 }))).toBe(true);
  });

  it("doesn't reach through one box of an object to a point inside another of its boxes", () => {
    // A cabinet: a back wall, and a hook's mount on its far side.
    const cabinet = crate({
      id: "cabinet",
      at: { x: 2, z: 5 },
      boxes: [
        { at: [0, 0.75, 0], size: [0.1, 1.5, 1] },
        { at: [0.4, 1, 0], size: [0.2, 0.2, 0.2] },
      ],
    });
    const level = yard([cabinet]);
    const t = worldTerrain(level, initialWorld(level));
    const hook = reachPoint({ x: 2.4, z: 5, y: 0.7 });
    expect(clearReach(t, feet(1.5, 5), hook)).toBe(false);
    expect(clearReach(t, feet(2.9, 5), hook)).toBe(true);
    // As the cabinet's own target, its boxes don't block.
    expect(clearReach(t, feet(1.5, 5), hook, new Set(["cabinet"]))).toBe(true);
  });

  it("reaches neither too high nor too low, but does reach into the post a hook is on", () => {
    expect(clearReach(t, feet(0, 0), reachPoint({ x: 0.5, z: 0, y: 1.9 }))).toBe(true);
    expect(clearReach(t, feet(0, 0), reachPoint({ x: 0.5, z: 0, y: 2.0 }))).toBe(false);
    expect(clearReach(t, feet(0, 0, 1.4), reachPoint({ x: 0.5, z: 0 }))).toBe(false);
    expect(clearReach(t, feet(3.5, -1.3), { x: 3.95, y: 1.2, z: -1.3 })).toBe(true);
  });
});

describe("which target Interact means", () => {
  const at = { x: 0, z: 0 };
  const a = { id: "a", place: { x: 0.8, z: 0 } };
  const b = { id: "b", place: { x: -0.9, z: 0 } };

  it("is the nearest, or the one she faces when they are near alike", () => {
    expect(choose([a, b], at, null)?.id).toBe("a");
    expect(choose([a, b], at, { x: 1, z: 0 })?.id).toBe("a");
    expect(choose([a, b], at, { x: -1, z: 0 })?.id).toBe("b");
  });

  it("keeps the one shown until another is clearly nearer", () => {
    expect(choose([a, b], at, { x: 0, z: 1 })?.id).toBe("a");
    expect(choose([a, b], at, { x: 0, z: 1 }, "b")?.id).toBe("b");
    expect(choose([a, b], { x: 0.3, z: 0 }, { x: 0, z: 1 }, "b")?.id).toBe("a");
  });

  it("offers a consequential target only while she faces it, even alone", () => {
    const gift = { id: "gift", place: { x: 0.5, z: 0 }, consequential: true };
    expect(choose([gift, b], at, { x: 1, z: 0 })?.id).toBe("gift");
    expect(choose([gift, b], at, { x: 0, z: 1 })?.id).toBe("b");
    expect(choose([gift], at, { x: -1, z: 0 })).toBeNull();
    const edge = Math.cos(((FACE_CONE + 5) * Math.PI) / 180);
    expect(choose([gift], at, { x: edge, z: Math.sqrt(1 - edge * edge) })).toBeNull();
    expect(choose([gift], at, null)?.id).toBe("gift");
  });
});

describe("where a carried thing goes down", () => {
  const lamp: ObjectDef = { id: "lamp", name: "lamp", location: "yard", at: { x: -8, z: -8 }, carry: true, boxes: [{ at: [0, 0.15, 0], size: [0.2, 0.3, 0.2] }] };
  const level = yard([lamp, { ...lamp, id: "pail", at: { x: 0.5, z: 3 } }]);
  const world = initialWorld(level);
  const put = (x: number, z: number, facing: { x: number; z: number } | null, y = 0) => spotFor(level, world, feet(x, z, y), facing, lamp, safe(level));

  it("goes a little ahead on level ground, or at her feet without a facing", () => {
    expect(put(0, 0, { x: 1, z: 0 })).toEqual({ location: "yard", x: PUT_AHEAD, z: 0 });
    expect(put(0, 0, null)).toEqual({ location: "yard", x: 0, z: 0 });
  });

  it("goes at her feet when ahead is a wall, a step up, water, a hazard or another carried thing", () => {
    const here = (x: number, z: number) => ({ location: "yard", x, z });
    expect(put(3.6, -1.3, { x: 1, z: 0 })).toEqual(here(3.6, -1.3));
    expect(put(-5.4, 0, { x: 1, z: 0 })).toEqual(here(-5.4, 0));
    expect(put(-2.8, 0, { x: -1, z: 0 })).toEqual(here(-2.8, 0));
    expect(put(0, -4.2, { x: 0, z: -1 })).toEqual(here(0, -4.2));
    expect(put(0, 4.5, { x: 0, z: 1 })).toEqual(here(0, 4.5));
    expect(put(0.5, 2.3, { x: 0, z: 1 })).toEqual(here(0.5, 2.3));
  });

  it("goes nowhere where she can't set it down safely: in water, or on a hazard", () => {
    expect(put(0, -6, { x: 1, z: 0 })).toBeNull();
    expect(put(0, 6, { x: 1, z: 0 })).toBeNull();
  });

  it("goes into the room ahead, through the doorway, in the room's location", () => {
    expect(put(3.6, 0, { x: 1, z: 0 })).toEqual({ location: "room", x: 4.2, z: 0 });
  });

  it("goes only where it clears her body when it is solid as it is", () => {
    const box: ObjectDef = { ...lamp, id: "box", state: "closed", solidIn: ["closed"], boxes: [{ at: [0, 0.2, 0], size: [0.3, 0.4, 0.3] }] };
    const solid = yard([box]);
    const w = initialWorld(solid);
    const down = (x: number, z: number, facing: { x: number; z: number } | null) => spotFor(solid, w, feet(x, z), facing, box, safe(solid));
    expect(down(0, 0, { x: 1, z: 0 })).toEqual({ location: "yard", x: PUT_AHEAD, z: 0 });
    // Facing a wall, or with no way to face, there is nowhere but where she stands: she keeps it.
    expect(down(3.6, -1.3, { x: 1, z: 0 })).toBeNull();
    expect(down(0, 0, null)).toBeNull();
  });

  it("lets her put down a solid thing she can pick up, as far ahead as clears her body, at either size", () => {
    const box: ObjectDef = { ...lamp, id: "box", state: "closed", solidIn: ["closed"], boxes: [{ at: [0, 0.2, 0], size: [0.3, 0.4, 0.3] }] };
    const solid = yard([box]);
    const w = initialWorld(solid);
    const reaches = footprint(box).radius;
    for (const [who, scale] of [["grown", ADULT.scale], ["Elli", ELLI.scale]] as const) {
      setBody(scale);
      const spot = spotFor(solid, w, feet(0, 0), { x: 1, z: 0 }, box, safe(solid));
      // Ahead of her, clear of her body: as far as her arms set anything down, or as far as its clearance needs.
      const clearance = reaches + body.radius + PUT_CLEAR;
      expect(spot, who).not.toBeNull();
      expect(spot!.x, who).toBeGreaterThanOrEqual(clearance);
      expect(spot!.x, who).toBeCloseTo(Math.max(sized(PUT_AHEAD), clearance + 0.01), 9);
      // Her hands on its near side, a hand's breadth from her body: well within her arm.
      expect(spot!.x - reaches - body.radius).toBeLessThan(sized(ARM));
      // And she picks it up again from where she stands: it is within the reach she steps and stretches to.
      expect(spot!.x).toBeLessThan(1.2 - (ARM - sized(ARM)));
      // With no way to face there is still nowhere but where she stands.
      expect(spotFor(solid, w, feet(0, 0), null, box, safe(solid))).toBeNull();
    }
    // A body the grown Elli's size sets it down where it sets anything, 0.6 m ahead. Elli's arms set
    // things down nearer, 0.42 m ahead, which this box doesn't clear: it goes as far ahead as it needs.
    const ahead = (scale: number) => (setBody(scale), spotFor(solid, w, feet(0, 0), { x: 1, z: 0 }, box, safe(solid))!.x);
    expect(ahead(ADULT.scale)).toBe(PUT_AHEAD);
    expect(+ahead(ELLI.scale).toFixed(3)).toBe(0.466);
    expect(ahead(ELLI.scale)).toBeGreaterThan(PUT_AHEAD * ELLI.scale);
    // A thing that isn't solid goes down where her arms set anything down.
    expect(spotFor(level, world, feet(0, 0), { x: 1, z: 0 }, lamp, safe(level))!.x).toBeCloseTo(PUT_AHEAD * ELLI.scale, 9);
  });

  it("doesn't offer her a solid thing too wide for her to put down and take again", () => {
    // A solid plank 1.5 m long: its middle, set down clear of her, is 1.1 m from a body the grown Elli's size, within its 1.2 m, and 1.02 m from Elli, beyond her 0.98 m.
    const plank: ObjectDef = { ...lamp, id: "plank", at: { x: 0.9, z: 0 }, state: "whole", solidIn: ["whole"], boxes: [{ at: [0, 0.1, 0], size: [1.5, 0.2, 0.3] }] };
    const loose: ObjectDef = { ...plank, id: "loose", at: { x: -0.9, z: 0 }, solidIn: [] };
    const planks = yard([plank, loose]);
    const state = (() => {
      const started = startLevel(planks);
      if (!started.ok) throw new Error(started.message);
      return started.state;
    })();
    // What Interact offers her standing between the two, facing each in turn.
    const taken = () => [1, -1].map((x) => offerAt(planks, state, { location: "yard", x: 0, z: 0.3 }, { facing: { x, z: -0.3 } })?.id ?? null);
    expect(liftable(plank, "whole")).toBe(true);
    expect(taken()).toEqual(["take:plank", "take:loose"]);
    // And a body the grown Elli's size does put it down, further ahead than it sets other things, and within its reach.
    const down = spotFor(planks, state.world, feet(-4, 4), { x: 1, z: 0 }, plank, safe(planks))!;
    expect(down.x + 4).toBeCloseTo(footprint(plank).radius + 0.28 + PUT_CLEAR + 0.01, 9);
    expect(down.x + 4).toBeLessThan(1.2);
    setBody(ELLI.scale);
    expect(liftable(plank, "whole")).toBe(false);
    // The same plank where it isn't solid is hers: it goes down where she stands or ahead, like anything else.
    expect(liftable(loose, "whole")).toBe(true);
    expect(taken()).toEqual(["take:loose", "take:loose"]);
  });

  it("reads how tall, deep and wide a carried thing is from its boxes, or a model's from its size", () => {
    expect(carriedOf(lamp)).toEqual({ height: 0.3, depth: 0.1, width: 0.1 });
    expect(carriedOf({ ...lamp, boxes: [{ at: [0, 0.18, 0], size: [0.45, 0.36, 0.35] }, { at: [0.1, 0.4, -0.05], size: [0.1, 0.1, 0.1] }] })).toEqual({ height: 0.45, depth: 0.175, width: 0.225 });
    expect(carriedOf({ ...lamp, boxes: undefined, asset: "library:item_cloth_sack", size: 0.55 })).toEqual({ height: 0.55, depth: 0.275, width: 0.275 });
  });

  it("measures a thing as it is in its state, so a folded coat is carried and set down as a folded coat", () => {
    const coat: ObjectDef = { ...lamp, id: "coat", boxes: [{ at: [0, 0.05, 0], size: [0.4, 0.1, 0.3], in: ["folded"] }, { at: [0, 0.8, 0], size: [1.4, 1.6, 0.4], in: ["hung"] }] };
    expect(carriedOf(coat, "folded")).toEqual({ height: 0.1, depth: 0.15, width: 0.2 });
    expect(carriedOf(coat, "hung")).toEqual({ height: 1.6, depth: 0.2, width: 0.7 });
    expect(footprint(coat, "folded")).toEqual({ radius: 0.25, height: 0.1 });
    // A state with no box of its own, or none named, is measured by all of them.
    expect(carriedOf(coat, "gone")).toEqual(carriedOf(coat));
    expect(carriedOf(coat).height).toBe(1.6);
  });
});

describe("a short step after a press", () => {
  const level = yard([crate({ at: { x: 2, z: 3 } })]);
  const t = worldTerrain(level, initialWorld(level));
  const go = (x: number, z: number, to: Place | { x: number; z: number }, alongX = false) => stepToward(level, t, feet(x, z), to, safe(level), alongX);

  it("takes her to within reach of her hands, at most a short step, and not at all if she reaches already", () => {
    const step = go(0, 0, { x: 1.2, z: 0 })!;
    expect(step.x).toBeCloseTo(1.2 - ARM + 0.05);
    expect(go(0, 0, { x: 0.6, z: 0 })).toBeNull();
    expect(go(0, 0, { x: 3, z: 0 })!.x).toBeCloseTo(0.6);
    // Nearer than her arm's length where what she does there takes her nearer.
    expect(stepToward(level, t, feet(0, 0), { x: 0.6, z: 0 }, safe(level), false, 0.4)!.x).toBeCloseTo(0.25);
    // Or all the way, where she walks up to it.
    expect(stepToward(level, t, feet(0, 0), { x: 1.8, z: 0 }, safe(level), false, undefined, Infinity)!.x).toBeCloseTo(1.8 - ARM + 0.05);
  });

  it("checks the whole step, so it never ends just inside a hazard", () => {
    // A 0.14 m step whose end is 3.5 cm into the nettles, which start 10.5 cm along it.
    expect(go(0, 4.895, { x: 0, z: 5.685 })).toBeNull();
    expect(go(0, 4.8, { x: 0, z: 5.5 })).not.toBeNull();
  });

  it("never steps up, into water or a hazard, or into something solid", () => {
    expect(go(-2.8, 0, { x: -4, z: 0 })).toBeNull();
    expect(go(0, -4.2, { x: 0, z: -5.4 })).toBeNull();
    expect(go(0, 4.5, { x: 0, z: 5.7 })).toBeNull();
    // The crate's side, 1 m tall, stands from x 2 to 3 at z 2.9 to 3.1: not stepped into.
    expect(go(2.5, 2.3, { x: 2.5, z: 3.6 })).toBeNull();
    expect(go(2.5, 1.8, { x: 2.5, z: 3.0 })).not.toBeNull();
  });

  it("walks up to a place beside the straight way where a corner is in that, and not through a wall", () => {
    // The crate stands from x 2 to 3 at z 2.9 to 3.1, and the target is behind it.
    const up = (x: number, to: { x: number; z: number }, alongX = false) => walkToward(level, t, feet(x, 2.2), to, safe(level), alongX);
    const past = { x: 1.75, z: 4 };
    expect(stepToward(level, t, feet(1.9, 2.2), past, safe(level), false, undefined, Infinity)).toBeNull();
    const to = up(1.9, past)!;
    expect(Math.hypot(to.x - past.x, to.z - past.z)).toBeCloseTo(ARM - 0.05);
    expect(to.x).toBeLessThan(past.x);
    // With the crate's whole width before her there is no way, nor beside it in a side view.
    expect(up(2.5, { x: 2.5, z: 4 })).toBeNull();
    expect(up(1.9, past, true)).toBeNull();
    // Straight there where that is clear.
    expect(up(0, { x: 0, z: 4 })!.x).toBeCloseTo(0);
  });

  it("steps along the lane only in a side view", () => {
    const step = go(0, 0, { x: 1.2, z: 0.6 }, true)!;
    expect(step.z).toBe(0);
    expect(step.x).toBeGreaterThan(0);
  });
});

describe("what is offered to pick up", () => {
  it("is only what she can see: a thing hidden in its state isn't offered until it shows", () => {
    const pail: ObjectDef = { id: "pail", name: "t", location: "yard", at: { x: 1, z: 1 }, carry: true, state: "buried", hiddenIn: ["buried"], boxes: [{ at: [0, 0.15, 0], size: [0.3, 0.3, 0.3] }] };
    const level = yard([pail]);
    const started = startLevel(level);
    if (!started.ok) throw new Error(started.message);
    const s = started.state;
    expect(offers(level, s).some((o) => o.id === "take:pail")).toBe(false);
    const dug = { ...s, world: { ...s.world, objects: { ...s.world.objects, pail: { ...s.world.objects.pail!, state: "rest" } } } };
    expect(offers(level, dug).some((o) => o.id === "take:pail")).toBe(true);
  });
});
