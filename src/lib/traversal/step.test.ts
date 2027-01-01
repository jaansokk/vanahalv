// The traversal rules driven frame by frame over invented terrain, with the toy physics of
// ./testing.ts. The expectations are stated in the grown Elli's numbers, which the rules are written
// in, so every test here runs with her body in play. ./stature.test.ts states the same rules at
// Elli's size, and the fixtures' tests play her.

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ISO_OFFSET, type View } from "../controls";
import { SPEED } from "../locomotion";
import type { ShapeDef } from "../level/contract";
import { BANK_NEAR, CATCH_REACH, HANDS, climbsOut, findCatch, handsOn, type Catch } from "./catch";
import { NO_INTENT, combine, type Intent } from "./intent";
import { BASKET_FROM, CLIMB_TIME, DIVE_HOLD, FLOAT, JUMP, SLIDE_MAX, SWIM_FROM, SWIM_SPEED, WADE_JUMP, WADE_SHARE, restart, standing, whileHeld, type Drive } from "./step";
import { clearAhead, terrainOf, topAt, waterAt } from "./terrain";
import { keys, last, levelWith, play, seconds, simOn, stick, untilHang, type Sim } from "./testing";
import { ADULT, ELLI, setBody, type Flat, type Vec3 } from "./body";

beforeEach(() => setBody(ADULT.scale));
afterEach(() => setBody(ELLI.scale));

function sim(shapes: ShapeDef[], feet: Vec3, view: View = "iso", facing: Flat = { x: 1, z: 0 }): Sim {
  return simOn(terrainOf(levelWith(shapes, view)), feet, view, facing);
}

const FLOOR: ShapeDef = { id: "floor", at: [0, -0.5, 0], size: [40, 1, 40] };

describe("walking, running and jumping", () => {
  it("walks, runs and stops on the ground", () => {
    const w = play(sim([FLOOR], { x: 0, y: 0, z: 0 }, "side"), keys("KeyD"), 30);
    expect(w.v.x).toBeCloseTo(SPEED.walk);
    play(w, keys("KeyD", "ShiftLeft"), 10);
    expect(w.v.x).toBeCloseTo(SPEED.run);
    play(w, NO_INTENT, 1);
    expect(w.v.x).toBe(0);
    expect(w.s.mode.kind).toBe("ground");
  });

  it("leaves her lane with up only where she may", () => {
    const w = play(sim([FLOOR], { x: 0, y: 0, z: 0 }, "side"), keys("KeyW"), 30);
    expect(w.v).toMatchObject({ x: 0, z: 0 });
    w.across = true;
    play(w, keys("KeyW"), 30);
    expect(w.v.x).toBeCloseTo(0);
    expect(w.v.z).toBeCloseTo(-SPEED.walk);
  });

  it("jumps once for a held key, and lands", () => {
    const w = play(sim([FLOOR], { x: 0, y: 0, z: 0 }), keys("Space"), 1);
    expect(last(w)).toMatchObject({ jumped: true, velocity: { y: JUMP } });
    play(w, keys("Space"), seconds(2));
    // Held all the while, it jumped once: she has landed and stays down.
    expect(w.drives.filter((d) => d.jumped)).toHaveLength(1);
    expect(w.feet.y).toBeCloseTo(0);
  });

  it("doesn't jump again for a Jump held through a restore", () => {
    const w = play(sim([FLOOR], { x: 0, y: 0, z: 0 }), keys("Space"), seconds(0.3));
    // A restore puts her back on her feet while Space is still down.
    w.s = restart(w.s);
    w.feet = { x: 0, y: 0, z: 0 };
    w.v = { x: 0, y: 0, z: 0 };
    w.drives = [];
    play(w, keys("Space"), seconds(1));
    expect(w.drives.some((d) => d.jumped)).toBe(false);
    expect(w.s.mode.kind).toBe("ground");
    // Let go and pressed again, it jumps.
    play(w, NO_INTENT, 1);
    play(w, keys("Space"), 1);
    expect(last(w).jumped).toBe(true);
  });

  it("forgives a jump pressed a moment late, after walking off an edge", () => {
    const shapes: ShapeDef[] = [{ id: "step", at: [-2, -0.5, 0], size: [4, 1, 4] }, { id: "low", at: [4, -2.5, 0], size: [8, 1, 4] }];
    const late = (frames: number) => {
      const w = play(sim(shapes, { x: -0.05, y: 0, z: 0 }, "side"), keys("KeyD"), 2);
      // Off the edge now. Wait, then press.
      play(w, keys("KeyD"), frames);
      play(w, keys("KeyD", "Space"), 1);
      return last(w).jumped;
    };
    expect(late(4)).toBe(true);
    expect(late(12)).toBe(false);
  });

  it("forgives a jump pressed a moment early, before landing", () => {
    const w = play(sim([FLOOR], { x: 0, y: 0, z: 0 }), keys("Space"), 1);
    // Fall until just above the ground, then press.
    let i = 0;
    while (!(w.v.y < 0 && w.feet.y < 0.25) && i++ < 200) play(w, NO_INTENT, 1);
    play(w, keys("Space"), 1);
    expect(last(w).jumped).toBe(false);
    play(w, keys("Space"), 8);
    expect(w.drives.filter((d) => d.jumped)).toHaveLength(2);
  });

  it("comes to stand for a frame where something happens as she lands, before a jump pressed early goes off", () => {
    for (const matters of [false, true]) {
      const w = sim([FLOOR], { x: 0, y: 0, z: 0 });
      w.lands = () => matters;
      play(w, keys("Space"), 1);
      let i = 0;
      while (!(w.v.y < 0 && w.feet.y < 0.25) && i++ < 200) play(w, NO_INTENT, 1);
      play(w, keys("Space"), 1);
      let stood = 0;
      while (w.drives.filter((d) => d.jumped).length < 2 && i++ < 400) {
        play(w, keys("Space"), 1);
        if (standing(w.s)) stood++;
      }
      expect(stood).toBe(matters ? 1 : 0);
      expect(w.drives.filter((d) => d.jumped)).toHaveLength(2);
    }
  });

  it("takes a Jump held through a hold for no new press, and nothing pressed in it for later", () => {
    const w = play(sim([FLOOR], { x: 0, y: 0, z: 0 }), keys("Space"), seconds(2));
    const jumps = () => w.drives.filter((d) => d.jumped).length;
    expect(jumps()).toBe(1);
    const hold = (held: Intent, frames: number) => {
      for (let i = 0; i < frames; i++) {
        w.s = whileHeld(w.s, held);
        play(w, NO_INTENT, 1);
        w.s = whileHeld(w.s, held);
      }
    };
    hold(keys("Space"), 60);
    play(w, keys("Space", "KeyD"), 30);
    expect(jumps()).toBe(1);
    expect(Math.hypot(w.v.x, w.v.z)).toBeGreaterThan(0.5);
    // Pressed while she is held, and let go: she doesn't jump as it ends.
    play(w, NO_INTENT, 5);
    hold(keys("Space"), 3);
    hold(NO_INTENT, 1);
    play(w, NO_INTENT, 5);
    expect(jumps()).toBe(1);
    play(w, keys("Space"), 2);
    expect(jumps()).toBe(2);
  });

  it("steers in the air and keeps to the lane in the side view", () => {
    const w = play(sim([FLOOR], { x: 0, y: 0, z: 0 }, "side"), keys("Space", "KeyW"), 1);
    play(w, keys("KeyA", "KeyW"), 10);
    expect(w.v.x).toBeCloseTo(-SPEED.walk);
    expect(w.v.z).toBe(0);
    expect(w.feet.z).toBe(0);
  });
});

describe("water", () => {
  // A bank, a shelf in the shallows, then deep water down to a bed, and a far bank with an edge to catch.
  const POND: ShapeDef[] = [
    { id: "bank", at: [-4, -0.5, 0], size: [8, 1, 4] },
    { id: "shelf", at: [1, -1, 0], size: [2, 1, 4] },
    { id: "bed", at: [5, -3.5, 0], size: [10, 1, 4] },
    { id: "far-bank", at: [11, -1, 0], size: [2, 2, 4], grip: "ledge" },
    { id: "pond", at: [5, -1.5, 0], size: [10, 3, 4], water: true },
  ];

  it("wades in the shallows at a slower stride, and jumps lower there", () => {
    const w = play(sim(POND, { x: -1, y: 0, z: 0 }, "side"), keys("KeyD"), 10);
    expect(last(w).pose).toBe("stand");
    // On the shelf, half a metre under the surface.
    w.feet = { x: 0.6, y: -0.5, z: 0 };
    play(w, keys("KeyD"), 10);
    expect(last(w).pose).toBe("wade");
    expect(w.v.x).toBeCloseTo(SPEED.walk * WADE_SHARE);
    play(w, keys("Space"), 1);
    expect(last(w).velocity.y).toBe(WADE_JUMP);
  });

  it("swims at the surface where it is deep, and never dives in the shallows", () => {
    const w = play(sim(POND, { x: 1.5, y: -0.5, z: 0 }, "side"), keys("KeyS"), seconds(2));
    // Down held on the shelf: wading, no dive.
    expect(last(w).pose).toBe("wade");
    play(w, keys("KeyD"), seconds(1.5));
    expect(w.s.mode.kind).toBe("swim");
    expect(last(w).gravity).toBe(0);
    play(w, keys("KeyD"), seconds(2));
    expect(w.feet.y).toBeCloseTo(-FLOAT, 1);
    expect(w.v.x).toBeCloseTo(SWIM_SPEED);
  });

  it("dives only in the side view, only on a deliberate push down, and surfaces by itself", () => {
    const deep = (view: View) => play(sim(POND, { x: 5, y: -FLOAT, z: 0 }, view), NO_INTENT, 10);
    // In the isometric view down only swims towards the camera.
    const iso = play(deep("iso"), keys("KeyS"), seconds(2));
    expect(iso.s.mode.kind).toBe("swim");
    // A brief press, a push at 45°, or a light push of the stick, doesn't dive.
    expect(play(deep("side"), (i) => (i < seconds(DIVE_HOLD) - 3 ? keys("KeyS") : NO_INTENT), seconds(1)).s.mode.kind).toBe("swim");
    expect(play(deep("side"), keys("KeyS", "KeyD"), seconds(2)).s.mode.kind).toBe("swim");
    expect(play(deep("side"), stick(0.5, -0.5), seconds(2)).s.mode.kind).toBe("swim");
    expect(play(deep("side"), stick(0, -0.4), seconds(2)).s.mode.kind).toBe("swim");
    // Held down: a dive, steered down, then let go: she floats back up and swims.
    const w = play(deep("side"), keys("KeyS"), seconds(DIVE_HOLD) + 2);
    expect(w.s.mode.kind).toBe("dive");
    play(w, keys("KeyS"), seconds(1));
    expect(w.feet.y).toBeLessThan(-FLOAT - 0.8);
    expect(play(w, stick(0.3, -0.9), seconds(0.5)).s.mode.kind).toBe("dive");
    play(w, NO_INTENT, seconds(5));
    expect(w.s.mode.kind).toBe("swim");
    expect(w.feet.y).toBeCloseTo(-FLOAT, 1);
  });

  it("stays in a dive under a barrier that reaches almost to the surface", () => {
    // A barrier from 1 m down to just under the surface, with 2.2 m of water under it.
    const pool: ShapeDef[] = [
      { id: "pool-bed", at: [5, -3.7, 0], size: [20, 1, 4] },
      { id: "deep", at: [5, -1.6, 0], size: [20, 3.2, 4], water: true },
      { id: "barrier", at: [5, -0.525, 0], size: [1, 0.95, 4] },
    ];
    const w = play(sim(pool, { x: 2, y: -FLOAT, z: 0 }, "side"), keys("KeyS"), seconds(3));
    expect(w.s.mode.kind).toBe("dive");
    const modes: string[] = [];
    for (let i = 0; i < seconds(7); i++) {
      play(w, keys("KeyS", "KeyD"), 1);
      if (Math.abs(w.feet.x - 5) < 0.5) modes.push(w.s.mode.kind);
    }
    expect(modes.length).toBeGreaterThan(5);
    expect(new Set(modes)).toEqual(new Set(["dive"]));
    expect(w.feet.x).toBeGreaterThan(6);
  });

  it("can't dive through the bed", () => {
    const w = play(sim(POND, { x: 5, y: -FLOAT, z: 0 }, "side"), keys("KeyS"), seconds(6));
    expect(w.feet.y).toBeGreaterThanOrEqual(-3 - 1e-9);
  });

  it("climbs out over a bank's edge with a hop from the water", () => {
    const w = play(sim(POND, { x: 9.5, y: -FLOAT, z: 0 }, "side"), keys("KeyD"), 20);
    play(w, keys("KeyD", "Space"), 1);
    untilHang(w, keys("KeyD"));
    expect(w.s.mode.kind).toBe("hang");
    play(w, keys("KeyD", "KeyW"), seconds(CLIMB_TIME) + 10);
    expect(w.s.mode.kind).toBe("ground");
    expect(w.feet.y).toBeCloseTo(0, 1);
    expect(w.feet.x).toBeGreaterThan(10);
  });
});

describe("ledges and branches", () => {
  // A block whose top is 2.6 m up, with ground in front.
  const WALL: ShapeDef = { id: "block", at: [3, 1.3, 0], size: [2, 2.6, 4], grip: "ledge" };

  /** Walks at the block and jumps, holding `toward` until she hangs or lands, then lets her settle. */
  function jumpAt(shapes: ShapeDef[], view: View = "side", toward: Intent = keys("KeyD"), from = 1.2): Sim {
    const w = play(sim([FLOOR, ...shapes], { x: from, y: 0, z: 0 }, view), keys("KeyD"), 5);
    play(w, keys("KeyD", "Space"), 1);
    return untilHang(w, toward);
  }

  it("catches an edge it jumps into, and hangs below it facing the wall", () => {
    const w = jumpAt([WALL]);
    expect(w.s.mode.kind).toBe("hang");
    expect(last(w)).toMatchObject({ pose: "hang", gravity: 0, solid: false, face: { x: 1 } });
    expect(w.feet.x).toBeLessThan(2);
    expect(w.feet.y).toBeCloseTo(2.6 - HANDS);
    // She hangs until asked.
    play(w, NO_INTENT, seconds(3));
    expect(w.s.mode.kind).toBe("hang");
  });

  it("pulls up with up or Jump pressed afresh, onto the top", () => {
    for (const pull of [keys("KeyW"), keys("Space"), stick(0.1, 0.9)]) {
      const w = jumpAt([WALL], "side", NO_INTENT);
      play(w, pull, seconds(CLIMB_TIME) + 5);
      expect(w.s.mode.kind).toBe("ground");
      expect(w.feet.y).toBeCloseTo(2.6, 1);
      expect(w.feet.x).toBeGreaterThan(2);
    }
  });

  it("doesn't pull up for a key held through the catch, nor in the moment of the catch", () => {
    const w = play(sim([FLOOR, WALL], { x: 1.2, y: 0, z: 0 }, "side"), keys("KeyD"), 5);
    play(w, keys("KeyD", "Space", "KeyW"), 1);
    play(w, keys("KeyD", "KeyW"), seconds(2));
    expect(w.s.mode.kind).toBe("hang");
    const quick = play(sim([FLOOR, WALL], { x: 1.2, y: 0, z: 0 }, "side"), keys("KeyD"), 5);
    play(quick, keys("KeyD", "Space"), 1);
    let i = 0;
    while (quick.s.mode.kind !== "hang" && i++ < 120) play(quick, keys("KeyD"), 1);
    play(quick, keys("KeyW"), 1);
    expect(quick.s.mode.kind).toBe("hang");
  });

  it("drops with down, and doesn't catch the same edge again on the way", () => {
    const w = jumpAt([WALL], "side", NO_INTENT);
    play(w, keys("KeyS"), seconds(1));
    expect(w.s.mode.kind).toBe("ground");
    expect(w.feet.y).toBeCloseTo(0);
    expect(w.drives.filter((d) => d.pose === "hang").length).toBeGreaterThan(0);
    expect(w.drives.slice(-seconds(1)).some((d) => d.pose === "hang")).toBe(false);
  });

  it("misses predictably: too far, facing away, or an edge out of reach", () => {
    expect(jumpAt([WALL], "side", keys("KeyD"), -1.5).s.mode.kind).not.toBe("hang");
    expect(jumpAt([{ ...WALL, at: [3, 2, 0], size: [2, 4, 4] }]).s.mode.kind).not.toBe("hang");
    const away = play(sim([FLOOR, WALL], { x: 1.6, y: 0, z: 0 }, "side", { x: -1, z: 0 }), keys("Space"), 1);
    play(away, keys("KeyA"), seconds(1));
    expect(away.s.mode.kind).not.toBe("hang");
    // Repeated, the same jump does the same thing.
    expect(jumpAt([WALL]).feet).toEqual(jumpAt([WALL]).feet);
  });

  it("catches nothing through a wall", () => {
    expect(jumpAt([WALL, { id: "screen", at: [1.85, 2, 0], size: [0.1, 4, 4] }], "side", keys("KeyD"), 1.2).s.mode.kind).not.toBe("hang");
  });

  it("hangs under a ceiling, a lintel or a hazard, and is refused a pull-up into it, once a press", () => {
    const roofs: ShapeDef[] = [
      { id: "ceiling", at: [3, 3.6, 0], size: [2, 0.2, 4] },
      // A lintel over the edge, clear of where she hangs and where she stands, is in the way of the climb.
      { id: "lintel", at: [2.1, 3.55, 0], size: [0.16, 0.3, 4] },
    ];
    const hung = roofs.map((roof) => jumpAt([WALL, roof]));
    const w = play(sim([FLOOR, WALL], { x: 1.2, y: 0, z: 0 }, "side"), keys("KeyD"), 5);
    w.safe = (feet) => feet.y < 1;
    play(w, keys("KeyD", "Space"), 1);
    untilHang(w, keys("KeyD"));
    for (const at of [...hung, w]) {
      expect(at.s.mode.kind).toBe("hang");
      expect(last(at).canClimb).toBe(false);
      for (const up of [keys("KeyW"), keys("Space")]) {
        const from = at.drives.length;
        play(at, up, seconds(1));
        expect(at.s.mode.kind).toBe("hang");
        expect(at.drives.slice(from).filter((d) => d.refused === "room")).toHaveLength(1);
        play(at, NO_INTENT, 5);
      }
      play(at, keys("KeyS"), seconds(1.5));
      expect(at.feet.y).toBeCloseTo(0, 1);
    }
  });

  it("catches nothing where a slab lies flat on the edge, or where she would hang in a hazard", () => {
    expect(jumpAt([WALL, { id: "slab", at: [3, 2.7, 0], size: [2, 0.2, 4] }]).s.mode.kind).not.toBe("hang");
    const w = play(sim([FLOOR, WALL], { x: 1.2, y: 0, z: 0 }, "side"), keys("KeyD"), 5);
    w.safe = (feet) => feet.x < 1.5;
    play(w, keys("KeyD", "Space"), 1);
    play(w, keys("KeyD"), seconds(1));
    expect(w.s.mode.kind).not.toBe("hang");
  });

  it("catches only the edges along the lane in the side view, and any it faces in the isometric view", () => {
    const across = { ...WALL, at: [0, 1.3, 3] as const, size: [4, 2.6, 2] as const };
    const side = play(sim([FLOOR, across], { x: 0, y: 0, z: 1.3 }, "side", { x: 0, z: 1 }), stick(0, 1, true), 1);
    play(side, stick(0, 1), seconds(1));
    expect(side.s.mode.kind).not.toBe("hang");
    // In the isometric view, up on the keys moves away from the camera: towards -x and -z.
    const west = stick(-0.774, 0.633);
    const iso = play(sim([FLOOR, { ...WALL, at: [-3, 1.3, 0], size: [2, 2.6, 2] }], { x: -1.4, y: 0, z: 0 }, "iso"), combine(keys("Space"), west, false), 1);
    untilHang(iso, west);
    expect(iso.s.mode.kind).toBe("hang");
    expect(iso.facing.x).toBeCloseTo(-1);
  });

  it("catches a branch from below, hangs under it, and climbs onto it", () => {
    const bough: ShapeDef = { id: "bough", at: [0.3, 2.2, 0], size: [3, 0.2, 0.5], grip: "branch" };
    const w = play(sim([FLOOR, bough], { x: 0, y: 0, z: 0 }, "side"), keys("Space"), 1);
    untilHang(w, NO_INTENT);
    expect(w.s.mode.kind).toBe("hang");
    expect(w.feet).toMatchObject({ x: 0, z: 0 });
    // As far below its top, which her hands are on, as they reach.
    expect(w.feet.y).toBeCloseTo(2.3 - HANDS);
    play(w, keys("Space"), seconds(CLIMB_TIME) + 5);
    expect(w.feet.y).toBeCloseTo(2.3, 1);
  });

  it("holds a branch by the edge of its top on the side she comes from", () => {
    const bough: ShapeDef = { id: "bough", at: [0, 2.2, 0], size: [3, 0.2, 0.3], grip: "branch" };
    const holdFrom = (z: number, view: "iso" | "side", toward: number, more: ShapeDef[] = []) =>
      findCatch(terrainOf(levelWith([FLOOR, bough, ...more])), { feet: { x: 0, y: 0.5, z }, toward: { x: 0, z: toward }, rising: 0 }, view, () => true);
    const near = holdFrom(0.3, "iso", -1)!;
    expect(handsOn(near).x).toBeCloseTo(0);
    expect(handsOn(near).y).toBeCloseTo(2.3);
    expect(handsOn(near).z).toBeCloseTo(0.15);
    expect(near.deep).toBeCloseTo(0.3);
    expect(handsOn(holdFrom(-0.3, "iso", 1)!).z).toBeCloseTo(-0.15);
    // On a side view's lane, the edge nearest the camera, wherever under it her lane is.
    for (const z of [0, 0.1, -0.1]) expect(handsOn(holdFrom(z, "side", 0)!).z).toBeCloseTo(0.15);
    // She needs room beside it, where she hangs, and not over its far side, where an arm may hold it up.
    const wall: ShapeDef = { id: "wall", at: [0, 1.5, 0.7], size: [3, 3, 0.4] };
    expect(holdFrom(0.3, "iso", -1, [wall])).toBeNull();
    const arm: ShapeDef = { id: "arm", at: [0, 2.36, -0.8], size: [0.2, 0.2, 1.4] };
    expect(holdFrom(0.3, "iso", -1, [arm])).not.toBeNull();
  });

  it("stands where the ground is high under a low ledge, so a low wall can be climbed", () => {
    const low: ShapeDef = { id: "low-wall", at: [3, 0.7, 0], size: [2, 1.4, 4], grip: "ledge" };
    // Jumping straight up against it, without moving on, she catches its edge on the way down.
    const w = play(sim([FLOOR, low], { x: 1.7, y: 0, z: 0 }, "side"), keys("KeyD"), 3);
    play(w, keys("Space"), 1);
    untilHang(w, NO_INTENT);
    expect(w.s.mode.kind).toBe("hang");
    expect(w.feet.y).toBeGreaterThanOrEqual(0);
    play(w, keys("KeyW"), seconds(CLIMB_TIME) + 5);
    expect(w.feet.y).toBeCloseTo(1.4, 1);
  });
});

describe("slopes", () => {
  const RAMP: ShapeDef = { id: "ramp", at: [4, 1.5, 0], size: [6, 0.4, 4], slope: { down: "+x", degrees: 25 } };
  const SLIDE: ShapeDef = { ...RAMP, id: "chute", slippery: true };
  const onRamp = (shape: ShapeDef, x: number) => topAt(terrainOf(levelWith([shape])).solids[0]!, x, 0)!;

  it("walks up and down a plain slope, and stands still on it", () => {
    const w = sim([FLOOR, RAMP], { x: 4, y: onRamp(RAMP, 4), z: 0 }, "side");
    play(w, NO_INTENT, seconds(1));
    expect(w.feet.x).toBeCloseTo(4);
    expect(last(w)).toMatchObject({ gravity: 0, velocity: { y: 0 } });
    play(w, keys("KeyA"), 30);
    expect(last(w).velocity.y).toBeGreaterThan(0);
    expect(w.feet.y).toBeCloseTo(onRamp(RAMP, w.feet.x), 1);
  });

  it("slides down a slippery slope, faster as it goes, the same way each time", () => {
    const slide = () => play(sim([FLOOR, SLIDE], { x: 2, y: onRamp(SLIDE, 2), z: 0 }, "iso"), NO_INTENT, seconds(2.5));
    const w = slide();
    const sliding = w.drives.filter((d) => d.pose === "slide");
    expect(sliding.length).toBeGreaterThan(10);
    const speed = (d: Drive) => Math.hypot(d.velocity.x, d.velocity.y ?? 0);
    expect(speed(sliding.at(-1)!)).toBeGreaterThan(speed(sliding[0]!));
    expect(Math.max(...sliding.map(speed))).toBeLessThanOrEqual(SLIDE_MAX + 0.3);
    // It leaves her on the ground beyond, her speed fading, and repeats exactly.
    expect(w.s.mode.kind).toBe("ground");
    expect(w.feet.x).toBeGreaterThan(6);
    expect(slide().feet).toEqual(w.feet);
  });

  it("can't climb a slippery slope, and can be steered a little across it in the isometric view only", () => {
    const up = play(sim([FLOOR, SLIDE], { x: 3, y: onRamp(SLIDE, 3), z: 0 }, "iso"), keys("KeyA", "KeyW"), seconds(0.5));
    expect(up.feet.x).toBeGreaterThan(3);
    const across = play(sim([FLOOR, SLIDE], { x: 2, y: onRamp(SLIDE, 2), z: 0 }, "iso"), stick(-0.7, -0.7), seconds(0.5));
    expect(Math.abs(across.feet.z)).toBeGreaterThan(0.1);
    const lane = play(sim([FLOOR, SLIDE], { x: 2, y: onRamp(SLIDE, 2), z: 0 }, "side"), stick(0, -1), seconds(0.5));
    expect(lane.feet.z).toBe(0);
  });

  describe("jumping out of a slide", () => {
    // A slope 14 m long, and a branch over its foot, as over a ditch.
    const LONG: ShapeDef = { id: "long", at: [6, 3, 0], size: [16, 0.4, 4], slope: { down: "+x", degrees: 35 }, slippery: true };
    const start = { x: 0, y: topAt(terrainOf(levelWith([LONG])).solids[0]!, 0, 0)!, z: 0 };
    const kind = (w: Sim) => w.s.mode.kind;
    const onLong = (shapes: ShapeDef[] = []) => sim([LONG, ...shapes], start, "side");

    it("takes off with the speed of the slide and keeps it until she lands, whatever is held", () => {
      const jump = (held: string[]) => {
        const w = play(onLong(), NO_INTENT, seconds(0.8));
        expect(w.s.mode.kind).toBe("slide");
        const speed = last(w).velocity.x;
        play(w, keys("Space", ...held), 1);
        expect(last(w)).toMatchObject({ jumped: true, pose: "stand", velocity: { y: JUMP } });
        expect(last(w).velocity.x).toBeCloseTo(speed, 0);
        const kept = last(w).velocity.x;
        play(w, keys(...held), seconds(0.5));
        expect(w.s.mode.kind).toBe("air");
        expect(last(w).velocity.x).toBeCloseTo(kept, 6);
        return w.feet.x;
      };
      expect(jump(["KeyA"])).toBeCloseTo(jump([]), 6);
      expect(jump(["KeyD", "ShiftLeft"])).toBeCloseTo(jump([]), 6);
    });

    it("goes on sliding as fast where she comes down on the slope again, and never up it", () => {
      const w = play(onLong(), NO_INTENT, seconds(0.8));
      let far = w.feet.x;
      // Jumping again and again with back held down.
      play(w, (i) => {
        expect(w.feet.x).toBeGreaterThanOrEqual(far);
        far = w.feet.x;
        return keys("KeyA", ...(i % 20 < 10 ? ["Space"] : []));
      }, seconds(1));
      expect(w.drives.filter((d) => d.jumped).length).toBeGreaterThan(0);
      expect(far).toBeGreaterThan(start.x + 4);
    });

    it("jumps once for a held key, and takes a press a moment before she comes down on the slope again", () => {
      const w = play(onLong(), keys("Space"), seconds(0.8));
      expect(w.drives.filter((d) => d.jumped).length).toBe(1);
      expect(w.s.mode.kind).toBe("air");
      play(w, NO_INTENT, 1);
      while (w.s.mode.kind === "air" && w.feet.y - topAt(w.t.solids[0]!, w.feet.x, 0)! > 0.35) play(w, NO_INTENT, 1);
      play(w, keys("Space"), 1);
      expect(w.s.mode.kind).toBe("air");
      play(w, NO_INTENT, 8);
      expect(w.drives.filter((d) => d.jumped).length).toBe(2);
    });

    it("catches a branch over the foot of the slope for a jump within half a second and more, on a slow device too", () => {
      // The slope ends at about x 12.4. The branch reaches out from a stride beyond, 3.6 m over its foot:
      // as high above it as a jump lifts her hands, near enough.
      const foot = topAt(terrainOf(levelWith([LONG])).solids[0]!, 12.4, 0)!;
      const branch: ShapeDef = { id: "bough", at: [18, foot + 3.6, 0], size: [8, 0.2, 0.6], grip: "branch" };
      for (const fps of [60, 30, 15, 10]) {
        const caught: number[] = [];
        for (let i = 1; i < 6 * fps; i++) {
          const w = onLong([branch]);
          w.fps = fps;
          play(w, NO_INTENT, i);
          if (kind(w) !== "slide") break;
          play(w, keys("Space"), 1);
          for (let k = 0; k < 2 * fps && kind(w) === "air"; k++) play(w, NO_INTENT, 1);
          if (kind(w) === "hang") caught.push(i);
        }
        // Every jump from the first that reaches it on, with no gaps in between.
        expect(caught.length, `${fps} frames a second`).toBe(caught.at(-1)! - caught[0]! + 1);
        expect(caught.length / fps, `${fps} frames a second`).toBeGreaterThanOrEqual(0.5);
      }
    });
  });

  it("comes down onto a plain slope after jumping on it, and doesn't hang above it", () => {
    const gentle: ShapeDef = { ...RAMP, slope: { down: "+x", degrees: 20 } };
    const w = sim([FLOOR, gentle], { x: 4, y: onRamp(gentle, 4), z: 0 }, "side");
    play(w, keys("Space"), 1);
    play(w, NO_INTENT, seconds(2));
    expect(w.feet.y - onRamp(gentle, w.feet.x)).toBeLessThan(0.03);
  });

  it("doesn't take a jump off a slope for a slide", () => {
    const w = sim([FLOOR, RAMP], { x: 4, y: onRamp(RAMP, 4), z: 0 }, "side");
    play(w, keys("Space"), 10);
    expect(w.feet.y).toBeGreaterThan(onRamp(RAMP, 4) + 0.3);
  });
});

describe("what she carries", () => {
  // A bank, a shelf half a metre under the surface from x 0 to 2, then water 3 m deep to x 10: wide
  // enough across to walk along the shelf in the isometric view.
  const POND: ShapeDef[] = [
    { id: "bank", at: [-4, -0.5, 0], size: [8, 1, 40] },
    { id: "shelf", at: [1, -1, 0], size: [2, 1, 40] },
    { id: "bed", at: [5, -3.5, 0], size: [10, 1, 40] },
    { id: "pond", at: [5, -1.5, 0], size: [10, 3, 40], water: true },
  ];
  const WALL: ShapeDef = { id: "block", at: [3, 1.3, 0], size: [2, 2.6, 4], grip: "ledge" };
  const bucket = new Set(["climb"] as const);
  /** Her on the shelf with her hands full, or empty. */
  const onShelf = (view: View, laden = true): Sim => Object.assign(sim(POND, { x: 0.6, y: -0.5, z: 0 }, view), { laden });
  // In the isometric view, the stick's directions for due east and due west on the ground, pushed all the way.
  const away = Math.hypot(ISO_OFFSET.x, ISO_OFFSET.z);
  const EAST = stick(ISO_OFFSET.z / away, -ISO_OFFSET.x / away);
  const WEST = stick(-ISO_OFFSET.z / away, ISO_OFFSET.x / away);
  /** The shelf's edge, less her radius: as far as her middle goes with her hands full. */
  const HELD_AT = 2 - ADULT.radius;

  it("wades with her hands full but doesn't swim: the deep holds her at the shelf's edge, in both views", () => {
    for (const [view, east] of [["side", keys("KeyD")], ["iso", EAST]] as const) {
      const w = play(onShelf(view), east, seconds(6));
      // Her whole body stands on the shelf, in water she wades, her middle her own radius from the deep.
      expect(w.s.mode.kind).toBe("ground");
      expect(last(w)).toMatchObject({ pose: "wade", tooDeep: true, letsGo: false });
      expect(w.feet.y).toBeCloseTo(-0.5);
      expect(w.feet.x).toBeLessThanOrEqual(HELD_AT);
      // Within a step of it: a run in the shallows covers 0.034 m a frame.
      expect(w.feet.x).toBeGreaterThan(HELD_AT - 0.035);
      expect(w.drives.some((d) => d.pose === "swim" || d.letsGo)).toBe(false);
      // She has turned to the deep she presses on into.
      expect(w.facing.x).toBeCloseTo(1);
      // With empty hands the same press swims.
      const free = play(onShelf(view, false), east, seconds(6));
      expect(free.s.mode.kind).toBe("swim");
      expect(free.feet.x).toBeGreaterThan(3);
    }
  });

  it("stands still at the boundary for as long as the direction is held, and never starts to swim", () => {
    for (const [view, east] of [["side", keys("KeyD")], ["iso", EAST]] as const) {
      const w = play(onShelf(view), east, seconds(6));
      const at = { ...w.feet };
      for (let i = 0; i < 400; i++) {
        play(w, east, 1);
        expect(w.feet).toEqual(at);
        expect(last(w)).toMatchObject({ pose: "wade", velocity: { x: 0, z: 0 } });
      }
    }
    // The same on a bed that slopes into the deep, where the depth she would swim at comes gradually.
    const slope: ShapeDef[] = [
      { id: "bank", at: [-4, -0.5, 0], size: [8, 1, 40] },
      { id: "ramp", at: [5, -2.2, 0], size: [10.4, 1, 40], slope: { down: "+x", degrees: 15 } },
      { id: "lake", at: [6, -1.75, 0], size: [12, 3.5, 40], water: true },
    ];
    const laden = Object.assign(sim(slope, { x: 0.5, y: -0.4, z: 0 }, "side"), { laden: true });
    play(laden, keys("KeyD"), seconds(8));
    const xs: number[] = [];
    for (let i = 0; i < 400; i++) xs.push(play(laden, keys("KeyD"), 1).feet.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBe(0);
    expect(laden.drives.some((d) => d.pose === "swim" || d.letsGo)).toBe(false);
    // She stands where the water a radius ahead of her is as deep as she swims in, and no deeper herself.
    expect(waterAt(laden.t, laden.feet)!.depth).toBeLessThan(SWIM_FROM);
    expect(waterAt(laden.t, { ...laden.feet, x: laden.feet.x + ADULT.radius + 0.03 })!.depth).toBeGreaterThanOrEqual(SWIM_FROM);
    // Empty-handed she walks on down it and swims.
    const free = play(sim(slope, { x: 0.5, y: -0.4, z: 0 }, "side"), keys("KeyD"), seconds(8));
    expect(free.s.mode.kind).toBe("swim");
  });

  it("can always turn back from the deep, and walks along it as along a wall", () => {
    const side = play(onShelf("side"), keys("KeyD"), seconds(6));
    play(side, keys("KeyA"), seconds(1));
    expect(side.feet.x).toBeLessThan(HELD_AT - 0.5);
    expect(last(side).tooDeep).toBe(false);
    const iso = play(onShelf("iso"), EAST, seconds(6));
    play(iso, WEST, seconds(1));
    expect(iso.feet.x).toBeLessThan(HELD_AT - 0.5);
    // Pushed at the deep at a slant, she slides along it and comes no nearer.
    const along = play(onShelf("iso"), keys("KeyD"), seconds(6));
    expect(along.s.mode.kind).toBe("ground");
    expect(along.feet.x).toBeLessThanOrEqual(HELD_AT);
    expect(Math.abs(along.feet.z)).toBeGreaterThan(1);
    expect(along.drives.some((d) => d.pose === "swim" || d.letsGo)).toBe(false);
  });

  it("refuses the deep once for each time she presses on into it, not every frame the direction is held", () => {
    const w = play(onShelf("side"), keys("KeyD"), seconds(6));
    const refusals = () => w.drives.filter((d) => d.refused === "swim").length;
    expect(refusals()).toBe(1);
    play(w, keys("KeyD"), seconds(5));
    expect(refusals()).toBe(1);
    // Let go, the deep still ahead of her: the controls go on saying why, and nothing is refused.
    play(w, NO_INTENT, seconds(1));
    expect(last(w)).toMatchObject({ tooDeep: true, refused: null });
    // Pressed again, it is refused again, once.
    play(w, keys("KeyD"), seconds(1));
    expect(refusals()).toBe(2);
    // Away from the deep, or with empty hands, nothing is refused and nothing said.
    const dry = play(Object.assign(sim([FLOOR], { x: 0, y: 0, z: 0 }, "side"), { laden: true }), keys("KeyD"), seconds(2));
    expect(dry.drives.some((d) => d.refused !== null || d.tooDeep)).toBe(false);
    const free = play(onShelf("side", false), keys("KeyD"), seconds(6));
    expect(free.drives.some((d) => d.refused !== null || d.tooDeep)).toBe(false);
  });

  it("lets go when she comes into the deep another way: off a bank, or by a jump from the shallows", () => {
    // Off a jetty over the deep, walking.
    const jetty: ShapeDef[] = [...POND, { id: "jetty", at: [3, 0.25, 0], size: [2, 0.1, 2] }];
    const off = Object.assign(sim(jetty, { x: 2.5, y: 0.3, z: 0 }, "side"), { laden: true });
    play(off, keys("KeyD"), seconds(3));
    expect(off.s.mode.kind).toBe("swim");
    // Nothing held her on the jetty, over the water: the deep holds back only a wader.
    expect(off.drives.some((d) => d.refused !== null || d.tooDeep)).toBe(false);
    const first = off.drives.findIndex((d) => d.pose === "swim");
    // From the first frame she swims, and for as long as her hands are still full.
    expect(off.drives.slice(0, first).some((d) => d.letsGo)).toBe(false);
    expect(off.drives.slice(first).every((d) => d.letsGo)).toBe(true);
    // The level takes the thing from her: with empty hands she swims on as ever, and can dive.
    off.laden = false;
    play(off, keys("KeyD"), seconds(1));
    expect(last(off)).toMatchObject({ pose: "swim", letsGo: false, canDive: true });
    expect(play(off, keys("KeyS"), seconds(DIVE_HOLD) + 2).s.mode.kind).toBe("dive");
    // A jump from the shelf clears what holds a wader back: she comes down in the deep, and lets go.
    const jump = play(onShelf("side"), keys("KeyD"), seconds(6));
    play(jump, keys("KeyD", "Space"), 1);
    play(jump, keys("KeyD"), seconds(2));
    expect(jump.s.mode.kind).toBe("swim");
    expect(last(jump).letsGo).toBe(true);
  });

  it("won't catch a ledge with a bucket in hand: she falls back as from a miss, and the refusal shows", () => {
    const w = play(sim([FLOOR, WALL], { x: 1.2, y: 0, z: 0 }, "side"), keys("KeyD"), 5);
    w.prevents = bucket;
    play(w, keys("KeyD", "Space"), 1);
    const refused: (string | null)[] = [];
    for (let i = 0; i < seconds(1.5); i++) refused.push(play(w, keys("KeyD"), 1).drives.at(-1)!.refused);
    expect(w.s.mode.kind).toBe("ground");
    expect(w.feet.y).toBeCloseTo(0, 2);
    expect(refused).toContain("climb");
    // The same jump empty-handed catches.
    const free = play(sim([FLOOR, WALL], { x: 1.2, y: 0, z: 0 }, "side"), keys("KeyD"), 5);
    play(free, keys("KeyD", "Space"), 1);
    expect(untilHang(free, keys("KeyD")).s.mode.kind).toBe("hang");
  });

  describe("with a basket on her arm", () => {
    const withBasket = (shapes: ShapeDef[], feet: { x: number; y: number; z: number }, view: View = "side") => Object.assign(sim(shapes, feet, view), { basket: true });
    const swam = (w: Sim) => w.drives.some((d) => d.pose === "swim" || d.pose === "dive");

    it("wades and never swims: the deep holds her, and she looks at it once for each press", () => {
      for (const [view, east] of [["side", keys("KeyD")], ["iso", EAST]] as const) {
        const w = play(withBasket(POND, { x: 0.6, y: -0.5, z: 0 }, view), east, seconds(6));
        expect([w.s.mode.kind, last(w).pose, swam(w)]).toEqual(["ground", "wade", false]);
        expect(w.feet.x).toBeLessThanOrEqual(HELD_AT);
        expect(w.feet.x).toBeGreaterThan(HELD_AT - 0.035);
        expect(w.drives.filter((d) => d.refused === "swim")).toHaveLength(1);
        // Nothing to put down, so the controls have nothing to say, and nothing to let go of.
        expect(w.drives.some((d) => d.tooDeep || d.letsGo)).toBe(false);
        // She can turn back.
        expect(play(w, view === "side" ? keys("KeyA") : WEST, seconds(1)).feet.x).toBeLessThan(HELD_AT - 0.5);
      }
    });

    it("doesn't jump into the deep either, from the shallows or off the bank, running", () => {
      const wading = play(withBasket(POND, { x: 0.6, y: -0.5, z: 0 }), keys("KeyD"), seconds(4));
      const steep: ShapeDef[] = [{ id: "bank", at: [-4, -0.5, 0], size: [8, 1, 40] }, { id: "bed", at: [5, -3.5, 0], size: [10, 1, 40] }, { id: "pond", at: [5, -1.6, 0], size: [10, 2.8, 40], water: true }];
      const running = play(withBasket(steep, { x: -3, y: 0, z: 0 }), keys("KeyD"), seconds(0.6));
      for (const w of [wading, running]) {
        for (let i = 0; i < 4; i++) {
          play(w, keys("KeyD", "Space"), 1);
          play(w, keys("KeyD"), seconds(1.5));
        }
        expect([w.s.mode.kind, swam(w)]).toEqual(["ground", false]);
      }
      expect(running.feet.x).toBeLessThanOrEqual(-ADULT.radius + 1e-6);
      // With empty hands the same run ends in the water.
      expect(play(play(sim(steep, { x: -3, y: 0, z: 0 }, "side"), keys("KeyD"), seconds(1)), keys("KeyD"), seconds(3)).s.mode.kind).toBe("swim");
    });

    it("goes no deeper than the basket hangs dry, where the bed slopes, and is free to move if she is put in deeper", () => {
      const slope: ShapeDef[] = [{ id: "bank", at: [-4, -0.5, 0], size: [8, 1, 40] }, { id: "ramp", at: [5, -2.2, 0], size: [10.4, 1, 40], slope: { down: "+x", degrees: 15 } }, { id: "lake", at: [6, -1.75, 0], size: [12, 3.5, 40], water: true }];
      const w = play(withBasket(slope, { x: 0.5, y: -0.4, z: 0 }), keys("KeyD"), seconds(6));
      expect(waterAt(w.t, w.feet)!.depth).toBeLessThan(BASKET_FROM);
      expect(waterAt(w.t, { ...w.feet, x: w.feet.x + ADULT.radius + 0.03 })!.depth).toBeGreaterThanOrEqual(BASKET_FROM);
      const put = play(withBasket(slope, { x: 3.5, y: -1.2, z: 0 }), keys("KeyA"), seconds(6));
      expect(put.feet.x).toBeLessThan(1);
    });

    it("gets no deeper once she has slipped past that line, however she presses on, and comes out as she turns back", () => {
      const slope: ShapeDef[] = [{ id: "bank", at: [-4, -0.5, 0], size: [8, 1, 40] }, { id: "ramp", at: [5, -2.2, 0], size: [10.4, 1, 40], slope: { down: "+x", degrees: 15 } }, { id: "lake", at: [6, -1.75, 0], size: [12, 3.5, 40], water: true }];
      const slipped = () => {
        const w = play(withBasket(slope, { x: 0.5, y: -0.4, z: 0 }, "iso"), EAST, seconds(5));
        // As a sloping shore has her slip while she is held.
        while (waterAt(w.t, w.feet)!.depth < BASKET_FROM + 0.03) w.feet = { ...w.feet, x: w.feet.x + 0.01, y: w.feet.y - 0.01 * Math.tan((15 * Math.PI) / 180) };
        return w;
      };
      for (const on of [EAST, keys("KeyD"), keys("KeyS"), keys("KeyW")]) {
        const w = slipped();
        const from = waterAt(w.t, w.feet)!.depth;
        play(w, on, seconds(5));
        expect(swam(w)).toBe(false);
        expect(waterAt(w.t, w.feet)?.depth ?? 0).toBeLessThan(from + 0.02);
      }
      expect(play(slipped(), WEST, seconds(5)).feet.x).toBeLessThan(0.5);
    });

    it("jumps over a gap that is dry or shallow, and stands on what lies over the deep", () => {
      const ditch: ShapeDef[] = [{ id: "near", at: [-4, -0.5, 0], size: [8, 1, 40] }, { id: "far", at: [5.2, -0.5, 0], size: [8, 1, 40] }, { id: "bottom", at: [0.6, -1.2, 0], size: [1.2, 1, 40] }, { id: "ditch-water", at: [0.6, -0.4, 0], size: [1.2, 0.6, 40], water: true }];
      const over = withBasket(ditch, { x: -2, y: 0, z: 0 });
      while (over.feet.x < -0.5) play(over, keys("KeyD"), 1);
      play(over, keys("KeyD", "Space"), 1);
      play(over, keys("KeyD"), seconds(1.5));
      expect(over.feet.x).toBeGreaterThan(1.2);
      expect(over.feet.y).toBeCloseTo(0, 1);
      // A jetty over the deep: she walks out on it, and no further than its end.
      const jetty = play(withBasket([...POND, { id: "jetty", at: [3, -0.05, 0], size: [6, 0.1, 2] }], { x: 0.5, y: 0, z: 0 }), keys("KeyD"), seconds(6));
      expect([jetty.s.mode.kind, swam(jetty)]).toEqual(["ground", false]);
      expect(jetty.feet.x).toBeGreaterThan(5);
      expect(jetty.feet.y).toBeCloseTo(0, 1);
    });

    it("won't catch a ledge: she falls back as from a miss, and it shows why", () => {
      const w = play(withBasket([FLOOR, WALL], { x: 1.2, y: 0, z: 0 }), keys("KeyD"), 5);
      play(w, keys("KeyD", "Space"), 1);
      play(w, keys("KeyD"), seconds(1.5));
      expect(w.s.mode.kind).toBe("ground");
      expect(w.feet.y).toBeCloseTo(0, 2);
      expect(w.drives.some((d) => d.pose === "hang")).toBe(false);
      expect(w.drives.some((d) => d.refused === "climb")).toBe(true);
    });
  });
});

describe("a way out of the water", () => {
  // A pond 3 m deep from x 0 to 10 with its surface at 0: a bank with an edge to catch at its east
  // end, level with the water, and a plain bank at its west end.
  const POND: ShapeDef[] = [
    { id: "bed", at: [5, -3.5, 0], size: [10, 1, 4] },
    { id: "water", at: [5, -1.5, 0], size: [10, 3, 4], water: true },
    { id: "west", at: [-2, -1.5, 0], size: [4, 3, 4] },
    { id: "east", at: [12, -1.5, 0], size: [4, 3, 4], grip: "ledge" },
  ];
  const t = terrainOf(levelWith(POND, "side"));
  const afloat = (x: number): Vec3 => ({ x, y: -FLOAT, z: 0 });
  const hop = 3.6 ** 2 / (2 * 9.81);
  const out = (x: number, safe = () => true) => climbsOut(t, afloat(x), hop, "side", safe);

  it("is by a bank whose edge a hop would catch, and up to a stroke from it", () => {
    // Against the east bank, and within a metre of where her hands reach its edge.
    const reach = ADULT.radius + CATCH_REACH;
    expect(out(10 - ADULT.radius)).toBe(true);
    expect(out(10 - reach - BANK_NEAR + 0.05)).toBe(true);
    expect(out(10 - reach - BANK_NEAR - 0.05)).toBe(false);
    expect(out(5)).toBe(false);
  });

  it("is not by a bank with no edge to catch, nor by one whose top isn't safe", () => {
    expect(out(ADULT.radius)).toBe(false);
    expect(out(10 - ADULT.radius, () => false)).toBe(false);
  });

  it("is not by an edge too high above the water for a hop to bring into her hands", () => {
    const high = terrainOf(levelWith([...POND.slice(0, 3), { id: "east", at: [12, 0.5, 0], size: [4, 7, 4], grip: "ledge" }], "side"));
    expect(climbsOut(high, afloat(10 - ADULT.radius), hop, "side", () => true)).toBe(false);
  });

  it("is told to the controls while she swims", () => {
    const by = play(sim(POND, afloat(9.5), "side"), NO_INTENT, 5);
    expect(last(by)).toMatchObject({ pose: "swim", canClimb: true });
    expect(last(play(sim(POND, afloat(5), "side"), NO_INTENT, 5))).toMatchObject({ pose: "swim", canClimb: false });
    // And the hop does catch it there: the hint is true.
    play(by, keys("KeyD", "Space"), 1);
    untilHang(by, keys("KeyD"));
    expect(by.s.mode.kind).toBe("hang");
    // On land nothing is said of it.
    expect(last(play(sim([FLOOR], { x: 0, y: 0, z: 0 }), NO_INTENT, 2)).canClimb).toBe(false);
  });
});

describe("where her hands and arms go", () => {
  it("puts her hands on the edge of the top, a ledge's or a bough's", () => {
    const ledge: Catch = { shape: "block", kind: "ledge", hang: { x: 1.68, y: 0.6, z: 0 }, grip: 2.6, top: { x: 2.5, y: 2.6, z: 0 }, facing: { x: 1, z: 0 } };
    const on = handsOn(ledge);
    // On the face she hangs against, 0.04 m beyond her body, at the height of the edge.
    expect(on.x).toBeCloseTo(1.68 + ADULT.radius + 0.04);
    expect(on).toMatchObject({ y: 2.6, z: 0 });
    // A bough 0.3 m across, its top 2.4 m up: the edge behind her as the rules have her, under its middle.
    const bough: Catch = { shape: "bough", kind: "branch", hang: { x: 0, y: 0.4, z: 5 }, grip: 2.4, top: { x: 0, y: 2.4, z: 5 }, facing: { x: 0, z: 1 }, out: -0.15, deep: 0.3 };
    expect(handsOn(bough)).toMatchObject({ x: 0, y: 2.4 });
    expect(handsOn(bough).z).toBeCloseTo(4.85);
  });

  it("measures the clear way ahead of a swimmer, up to as far as she reaches", () => {
    const t = terrainOf(levelWith([FLOOR, { id: "bank", at: [3, 0.5, 0], size: [2, 3, 4] }]));
    const ahead = (x: number, y: number) => clearAhead(t, { x, y, z: 0 }, { x: 1, y: 0, z: 0 }, 1.1);
    expect(ahead(0, 1)).toBe(1.1);
    expect(ahead(1.5, 1)).toBeCloseTo(0.5, 2);
    expect(ahead(1.72, 1)).toBeCloseTo(0.28, 2);
    // Over its top, and away from it, nothing is in the way.
    expect(ahead(1.5, 2.2)).toBe(1.1);
    expect(clearAhead(t, { x: 1.5, y: 1, z: 0 }, { x: -1, y: 0, z: 0 }, 1.1)).toBe(1.1);
  });
});
