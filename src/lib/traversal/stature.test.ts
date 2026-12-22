// The traversal rules with a smaller figure in play: a six-year-old's body, 1.15 m tall. Every
// length the rules measure from her body follows her size and every speed of hers its square root,
// and the grown Elli's come back exactly when she does. On invented terrain, with the toy physics of
// ./testing.ts.

import { afterEach, describe, expect, it } from "vitest";
import type { View } from "../controls";
import { SPEED } from "../locomotion";
import type { ShapeDef } from "../level/contract";
import { ADULT, asAdult, body, paced, setBody, sized, type Vec3 } from "./body";
import { CATCH_HIGH, CATCH_LOW, HANDS, findCatch, type Reacher } from "./catch";
import { NO_INTENT, STEALTH_SPEED, STILL, groundIntent, stepGait, type Gait, type Intent, type Pace } from "./intent";
import { CLIMB_TIME, DIVE_FROM, DIVE_HOLD, FLOAT, JUMP, SWIM_FROM, SWIM_SPEED, WADE_FROM, WADE_JUMP, WADE_SHARE } from "./step";
import { terrainOf } from "./terrain";
import { DT, keys, last, levelWith, play, seconds, simOn, untilHang, type Sim } from "./testing";

/** A six-year-old's height as a share of the grown Elli's 1.66 m. */
const SIX = 1.15 / 1.66;

afterEach(() => setBody(1));

function sim(shapes: ShapeDef[], feet: Vec3, view: View = "iso"): Sim {
  return simOn(terrainOf(levelWith(shapes, view)), feet, view);
}

const FLOOR: ShapeDef = { id: "floor", at: [0, -0.5, 0], size: [40, 1, 40] };

describe("a smaller figure's body", () => {
  it("is the grown Elli's capsule in proportion", () => {
    setBody(SIX);
    expect(body.height).toBeCloseTo(1.15);
    expect(body.radius).toBeCloseTo(0.28 * SIX);
    expect(body.half).toBeCloseTo(0.55 * SIX);
    expect(body.center).toBeCloseTo(body.height / 2);
    // A length of hers goes with her size, a speed with its square root.
    expect(sized(2)).toBeCloseTo(2 * SIX);
    expect(paced(2)).toBeCloseTo(2 * Math.sqrt(SIX));
  });

  it("gives way to the grown Elli's, exactly, when she is back in play", () => {
    setBody(SIX);
    setBody(1);
    expect(body).toEqual(ADULT);
    expect(sized(1.3)).toBe(1.3);
    expect(paced(JUMP)).toBe(JUMP);
  });

  it("stands aside while a rule is read for the grown Elli, and comes back", () => {
    setBody(SIX);
    expect(asAdult(() => [body.height, sized(1), paced(1)])).toEqual([ADULT.height, 1, 1]);
    expect(body.height).toBeCloseTo(1.15);
    // Also when the rule throws.
    expect(() =>
      asAdult(() => {
        throw new Error("no");
      }),
    ).toThrow("no");
    expect(body.height).toBeCloseTo(1.15);
  });
});

describe("a smaller figure's pace", () => {
  /** The speed she settles at under `intent`. */
  function speed(intent: Intent, pace: Pace | null = null): number {
    let g: Gait = STILL;
    let out = 0;
    for (let i = 0; i < 30; i++) {
      const step = stepGait(g, intent, groundIntent(intent, "iso"), pace, DT);
      g = step.gait;
      out = step.speed;
    }
    return out;
  }

  it("walks, runs and creeps slower, by the square root of her size", () => {
    setBody(SIX);
    expect(speed(keys("KeyD"))).toBeCloseTo(SPEED.walk * Math.sqrt(SIX));
    expect(speed(keys("KeyD", "ShiftLeft"))).toBeCloseTo(SPEED.run * Math.sqrt(SIX));
    expect(speed(keys("KeyD", "ShiftLeft"), "stealth")).toBeCloseTo(STEALTH_SPEED * Math.sqrt(SIX));
    // About 1.1 and 2.8 m/s, for the grown Elli's 1.3 and 3.4.
    expect(speed(keys("KeyD"))).toBeCloseTo(1.08, 2);
    expect(speed(keys("KeyD", "ShiftLeft"))).toBeCloseTo(2.83, 2);
  });

  it("is the grown Elli's again, exactly, once she is back", () => {
    setBody(SIX);
    setBody(1);
    expect(speed(keys("KeyD"))).toBe(SPEED.walk);
    expect(speed(keys("KeyD", "ShiftLeft"))).toBe(SPEED.run);
    expect(speed(keys("KeyD", "ShiftLeft"), "stealth")).toBe(STEALTH_SPEED);
  });
});

describe("a smaller figure's jump", () => {
  /** How high a jump on the spot takes her feet, and how far a running jump carries her. */
  function jump(): { speed: number; high: number; far: number } {
    const up = play(sim([FLOOR], { x: 0, y: 0, z: 0 }), keys("Space"), 1);
    const speed = last(up).velocity.y!;
    let high = 0;
    for (let i = 0; i < seconds(1.5); i++) high = Math.max(high, play(up, NO_INTENT, 1).feet.y);
    const along = play(sim([FLOOR], { x: 0, y: 0, z: 0 }, "side"), keys("KeyD", "ShiftLeft"), seconds(1));
    const from = along.feet.x;
    play(along, keys("KeyD", "ShiftLeft", "Space"), 1);
    play(along, keys("KeyD", "ShiftLeft"), 2);
    while (along.feet.y > 0) play(along, keys("KeyD", "ShiftLeft"), 1);
    return { speed, high, far: along.feet.x - from };
  }

  it("leaves the ground slower, and rises and carries in proportion to her height", () => {
    const grown = jump();
    setBody(SIX);
    const child = jump();
    expect(child.speed).toBeCloseTo(JUMP * Math.sqrt(SIX));
    // About 1.1 m up and 2.7 m along, for the grown Elli's 1.6 and 3.9: the same in body heights.
    expect(child.high / grown.high).toBeCloseTo(SIX, 1);
    expect(child.far / grown.far).toBeCloseTo(SIX, 1);
    expect(child.high).toBeLessThan(1.15);
    expect(grown.high).toBeGreaterThan(1.5);
  });

  it("is the grown Elli's again, exactly, once she is back", () => {
    const grown = jump();
    setBody(SIX);
    setBody(1);
    expect(jump()).toEqual(grown);
    expect(grown.speed).toBe(JUMP);
  });
});

describe("a smaller figure in water", () => {
  /** Level water `depth` deep over a flat bed, its surface at 0. */
  const water = (depth: number): ShapeDef[] => [
    { id: "bed", at: [0, -depth - 0.5, 0], size: [40, 1, 40] },
    { id: "water", at: [0, -depth / 2, 0], size: [40, depth, 40], water: true },
  ];
  /** Her on the bed of water `depth` deep, walking on for a second. */
  const wadeIn = (depth: number) => play(sim(water(depth), { x: 0, y: -depth, z: 0 }, "side"), keys("KeyD"), seconds(1));

  it("wades and swims where the water is as deep on her as it would be on the grown Elli", () => {
    // 0.2 m: under the grown Elli's wading depth of 0.25 m, over a six-year-old's 0.17 m.
    expect(last(wadeIn(0.2)).pose).toBe("stand");
    // 1 m: under the grown Elli's swimming depth of 1.2 m, over a six-year-old's 0.83 m.
    expect(last(wadeIn(1)).pose).toBe("wade");
    setBody(SIX);
    expect(sized(WADE_FROM)).toBeCloseTo(0.173, 3);
    expect(sized(SWIM_FROM)).toBeCloseTo(0.831, 3);
    expect(last(wadeIn(0.15)).pose).toBe("stand");
    expect(last(wadeIn(0.2)).pose).toBe("wade");
    expect(last(wadeIn(0.8)).pose).toBe("wade");
    expect(wadeIn(1).s.mode.kind).toBe("swim");
  });

  it("wades at her own walk's share, and jumps lower there", () => {
    setBody(SIX);
    const w = wadeIn(0.5);
    expect(w.v.x).toBeCloseTo(SPEED.walk * Math.sqrt(SIX) * WADE_SHARE);
    play(w, keys("Space"), 1);
    expect(last(w).velocity.y).toBeCloseTo(WADE_JUMP * Math.sqrt(SIX));
  });

  it("floats as deep as her own body does, and swims at her own speed", () => {
    setBody(SIX);
    const w = play(wadeIn(3), keys("KeyD"), seconds(2));
    expect(w.s.mode.kind).toBe("swim");
    // Her feet 0.76 m under the surface, for the grown Elli's 1.1 m.
    expect(w.feet.y).toBeCloseTo(-FLOAT * SIX, 1);
    expect(w.v.x).toBeCloseTo(SWIM_SPEED * Math.sqrt(SIX));
  });

  it("dives where the water is deep enough for her", () => {
    /** Her afloat in water `depth` deep, in the side view, holding down. */
    const pushDown = (depth: number) => play(play(sim(water(depth), { x: 0, y: -sized(FLOAT), z: 0 }, "side"), NO_INTENT, 10), keys("KeyS"), seconds(DIVE_HOLD) + 2);
    // 1.6 m: under the grown Elli's diving depth of 2 m, over a six-year-old's 1.39 m.
    expect(pushDown(1.6).s.mode.kind).toBe("swim");
    expect(pushDown(2.2).s.mode.kind).toBe("dive");
    setBody(SIX);
    expect(sized(DIVE_FROM)).toBeCloseTo(1.386, 3);
    expect(pushDown(1.3).s.mode.kind).toBe("swim");
    expect(pushDown(1.6).s.mode.kind).toBe("dive");
  });
});

describe("a smaller figure at a ledge", () => {
  // A block with its face at x = 2, and ground in front.
  const wall = (top: number): ShapeDef => ({ id: "block", at: [3, top / 2, 0], size: [2, top, 4], grip: "ledge" });
  /** The catch of the 2.6 m block with her feet `below` its edge, just short of its face, near the top of a jump. */
  function reach(below: number) {
    const who: Reacher = { feet: { x: 2 - body.radius - 0.05, y: 2.6 - below, z: 0 }, toward: { x: 1, z: 0 }, rising: 0 };
    return findCatch(terrainOf(levelWith([FLOOR, wall(2.6)], "side")), who, "side", () => true);
  }
  /** Walks at a block `top` high and jumps, until she hangs or lands. */
  function jumpAt(top: number): Sim {
    const w = play(sim([FLOOR, wall(top)], { x: 1.2, y: 0, z: 0 }, "side"), keys("KeyD"), 5);
    play(w, keys("KeyD", "Space"), 1);
    return untilHang(w, keys("KeyD"));
  }

  it("catches an edge within her own hands' range above her feet", () => {
    // The grown Elli: from 1.2 to 2.1 m above her feet.
    expect([1.1, 1.3, 2.0, 2.2].map((h) => reach(h) !== null)).toEqual([false, true, true, false]);
    setBody(SIX);
    // A six-year-old: from 0.83 to 1.45 m.
    expect(sized(CATCH_LOW)).toBeCloseTo(0.831, 3);
    expect(sized(CATCH_HIGH)).toBeCloseTo(1.455, 3);
    expect([0.8, 0.9, 1.4, 1.5].map((h) => reach(h) !== null)).toEqual([false, true, true, false]);
  });

  it("hangs by her own arms' length, and stands as far onto the top as her own body needs", () => {
    setBody(SIX);
    const c = reach(1.2)!;
    expect(c.hang.y).toBeCloseTo(2.6 - HANDS * SIX);
    expect(c.hang.x).toBeCloseTo(2 - body.radius - 0.04);
    expect(c.top.x).toBeCloseTo(2 + body.radius + 0.22 * SIX);
  });

  it("can't catch an edge the grown Elli can, where it is beyond her jump and her hands", () => {
    // 2.6 m up: the grown Elli's jump of 1.6 m and her hands' 2.1 m make it; a six-year-old's 1.1 and 1.45 m don't.
    expect(jumpAt(2.6).s.mode.kind).toBe("hang");
    setBody(SIX);
    const w = jumpAt(2.6);
    expect(w.s.mode.kind).not.toBe("hang");
    expect(w.feet.y).toBeCloseTo(0);
  });

  it("catches and climbs an edge within them", () => {
    setBody(SIX);
    const w = jumpAt(2);
    expect(w.s.mode.kind).toBe("hang");
    expect(w.feet.y).toBeCloseTo(2 - HANDS * SIX);
    play(w, keys("KeyW"), seconds(CLIMB_TIME) + 5);
    expect(w.s.mode.kind).toBe("ground");
    expect(w.feet.y).toBeCloseTo(2, 1);
    expect(w.feet.x).toBeGreaterThan(2);
  });

  it("catches as the grown Elli does, exactly, once she is back", () => {
    const grown = reach(2);
    setBody(SIX);
    setBody(1);
    expect(reach(2)).toEqual(grown);
    expect(grown!.hang.y).toBeCloseTo(2.6 - HANDS);
  });
});
