// Elli stepping off ground a staged moment needs clear: she backs off with her face to what she
// watches where she can, turns and walks where the way leads aside, stays where she stands clear, keeps
// out of walls, water and people, and stops by herself when something is in her way.
import { describe, expect, it } from "vitest";
import { SPEED } from "../locomotion";
import { body, paced, type Vec3 } from "../traversal/body";
import type { Post } from "./bodies";
import { FIVE, started, walkLevel } from "./companionsTesting";
import type { Area, LevelModule, ShapeDef, Spot } from "./contract";
import { hasToLeave, isOff, LEAVES, setOff, stepLeaving, wayOff } from "./leaving";

const DT = 1 / 60;
/** Before a door in a wall at x 44, that opens towards +x. */
const GROUND: Area = { x: [44, 46], z: [-1, 1] };
const DOOR: Spot = { x: 44, z: 0 };
const WALL: ShapeDef = { id: "wall", at: [43.9, 1, 0], size: [0.2, 2, 16] };
const level = (extra: Partial<LevelModule> = {}) => walkLevel({ companions: FIVE, ...extra, shapes: [WALL, ...(extra.shapes ?? [])] });
const facing = (from: Spot, to: Spot) => Math.atan2(to.x - from.x, to.z - from.z);
const post = (x: number, z: number): Post => ({ id: "ash", x, z, r: 0.3, y0: 0, y1: 1.2 });

interface Case {
  ground?: Area;
  watch?: Spot;
  others?: Post[];
  blocked?: (p: Vec3) => boolean;
}

/** Has her leave `ground` from `from`, turning as the game turns her, with `blocked` standing for whatever is solid. */
function leave(m: LevelModule, from: Spot, { ground = GROUND, watch = DOOR, others = [], blocked = () => false }: Case = {}) {
  let yaw = facing(from, watch);
  let feet: Vec3 = { x: from.x, y: 0, z: from.z };
  const way = wayOff(m, started(m), feet, ground, watch, others);
  let now = setOff(way, feet, watch);
  const trod: { feet: Vec3; speed: number; backs: boolean; yaw: number }[] = [];
  let seconds = 0;
  for (; now && seconds < 12; seconds += DT) {
    const step = stepLeaving(now, feet, yaw, watch, DT);
    now = step.next;
    if (step.face) {
      const d = Math.atan2(step.face.x, step.face.z) - yaw;
      yaw += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-DT * 6));
    }
    if (!step.velocity) continue;
    const next = { x: feet.x + step.velocity.x * DT, y: 0, z: feet.z + step.velocity.z * DT };
    if (!blocked(next)) feet = next;
    trod.push({ feet, speed: Math.hypot(step.velocity.x, step.velocity.z), backs: step.backs, yaw });
  }
  return { way, feet, trod, seconds };
}

describe("Elli stepping off ground that is needed", () => {
  it("backs off with her face to what she watches, slower than she walks, without a jump, and stops gently", () => {
    const { feet, trod, seconds } = leave(level(), { x: 45, z: 0 });
    expect(isOff(GROUND, feet)).toBe(true);
    expect(feet.x).toBeGreaterThan(46 + body.radius);
    expect(feet.x).toBeLessThan(46.8);
    expect(trod.every((t) => t.backs)).toBe(true);
    // Facing the door all the way.
    for (const t of trod) expect(Math.cos(t.yaw - facing(t.feet, DOOR))).toBeGreaterThan(0.9);
    const speeds = trod.map((t) => t.speed);
    expect(Math.max(...speeds)).toBeLessThanOrEqual(paced(SPEED.walk) * LEAVES.back + 1e-9);
    expect(speeds[0]).toBeLessThan(0.3);
    expect(speeds.at(-1)).toBeLessThan(0.6);
    expect(seconds).toBeLessThan(4);
  });

  it("turns and walks where the way leads aside", () => {
    // Her back is to the wall, and the ground's side is beside her.
    const { feet, trod } = leave(level(), { x: 44.3, z: 0.85 }, { watch: { x: 46, z: 0.85 } });
    expect(isOff(GROUND, feet)).toBe(true);
    expect(feet.z).toBeGreaterThan(1);
    expect(trod.some((t) => !t.backs)).toBe(true);
    // She has turned before she goes at any pace.
    for (const [i, t] of trod.entries()) {
      const was = trod[i - 1]?.feet ?? { x: 44.3, z: 0.85 };
      if (t.backs || t.speed < 0.3) continue;
      expect(Math.cos(t.yaw - facing(was, t.feet))).toBeGreaterThan(0.5);
    }
  });

  it("stays where she stands clear of it already, and is waited for only while she isn't", () => {
    const m = level();
    expect(leave(m, { x: 46.3, z: 0 })).toMatchObject({ way: [], seconds: 0, feet: { x: 46.3, z: 0 } });
    const her = (x: number): Post => ({ id: "@elli", x, z: 0, r: body.radius, y0: 0, y1: 1.2 });
    expect(hasToLeave(GROUND, [post(45, 0), her(45)])).toBe(true);
    // A foot still in it.
    expect(hasToLeave(GROUND, [her(46.1)])).toBe(true);
    expect(hasToLeave(GROUND, [post(45, 0), her(46.3)])).toBe(false);
    expect(hasToLeave(GROUND, [post(45, 0)])).toBe(false);
    expect(hasToLeave(undefined, [her(45)])).toBe(false);
  });

  it("goes round people and walls and never into water", () => {
    const behind = [post(46.6, 0), post(46.6, 0.8)];
    const crowded = leave(level(), { x: 45, z: 0 }, { others: behind });
    expect(isOff(GROUND, crowded.feet)).toBe(true);
    for (const t of crowded.trod) for (const o of behind) expect(Math.hypot(t.feet.x - o.x, t.feet.z - o.z)).toBeGreaterThan(o.r + body.radius);
    // Water from the ground's edge on, where straight back would lead.
    const wet = leave(level({ shapes: [{ id: "pond", at: [50, 0.2, 0], size: [7.8, 0.4, 16], water: true }] }), { x: 45, z: 0 });
    expect(isOff(GROUND, wet.feet)).toBe(true);
    for (const t of wet.trod) expect(t.feet.x).toBeLessThan(46.1);
    const fence: ShapeDef = { id: "fence", at: [46.6, 1, 0], size: [0.2, 2, 5] };
    const fenced = leave(level({ shapes: [fence] }), { x: 45, z: 0 });
    expect(isOff(GROUND, fenced.feet)).toBe(true);
    for (const t of fenced.trod) expect(t.feet.x > 46.5 - body.radius && t.feet.x < 46.7 + body.radius && Math.abs(t.feet.z) < 2.5 + body.radius).toBe(false);
  });

  it("goes along her lane in a side view, away from what she watches", () => {
    const ground: Area = { x: [20, 22], z: [-2.5, 2.5] };
    const { feet, trod } = leave(walkLevel(), { x: 21.2, z: 0 }, { ground, watch: { x: 20, z: 0 } });
    expect(feet.x).toBeGreaterThan(22 + body.radius);
    for (const t of trod) expect(t.feet.z).toBe(0);
    expect(trod.every((t) => t.backs)).toBe(true);
  });

  it("stops by herself when something keeps her from going on, and has no way where there is none", () => {
    const held = leave(level(), { x: 45, z: 0 }, { blocked: (p) => p.x > 45.3 });
    expect(held.feet.x).toBeLessThanOrEqual(45.3);
    expect(held.seconds).toBeLessThan(LEAVES.gives + 1.5);
    const all: Area = { x: [40, 60], z: [-8, 8] };
    const none = leave(walkLevel(), { x: 50, z: 0 }, { ground: all });
    expect(none).toMatchObject({ way: [], seconds: 0 });
  });
});
