import { describe, expect, it } from "vitest";
import { ISO_OFFSET, SIDE_OFFSET } from "../controls";
import type { LevelModule, WorldState } from "../level/contract";
import { hiddenBy, occluders } from "../level/occlusion";
import { ELLI } from "../traversal/body";
import type { Vec3 } from "../traversal/body";
import { findThing } from "./catalogue";
import { coverOf, coversOf, madeCover } from "./cover";
import { placeMade } from "./place";

/** The points up the middle of her body, standing at (x, z). */
const elli = (x: number, z: number): Vec3[] => [0.1, 0.4, 0.7, 1].map((u) => ({ x, y: 0.05 + u * (ELLI.height - 0.1), z }));
const eyeOf = (at: Vec3, view: Vec3): Vec3 => ({ x: at.x + view.x, y: view.y, z: at.z + view.z });

/** How many of her points a made thing at the origin hides, seen from above or from the side. */
function hidden(id: string, x: number, z: number, { state, view = ISO_OFFSET, yaw = 0, hiddenIn }: { state?: string; view?: Vec3; yaw?: number; hiddenIn?: string[] } = {}): number {
  const { object } = placeMade(id, { id: "it", name: "it", location: "yard", at: { x: 0, z: 0 }, carry: false, ...(state ? { state } : {}), ...(hiddenIn ? { hiddenIn } : {}) });
  const module = { objects: [object] } as unknown as LevelModule;
  const world = { objects: { it: { place: { location: "yard", x: 0, z: 0 }, state: object.state, yaw } } } as unknown as WorldState;
  // Its body is no part of it.
  expect(occluders(module, world, new Map())).toEqual([]);
  const sight = madeCover(module, world);
  const points = elli(x, z);
  return points.filter((p) => sight(eyeOf(points[0]!, view), p)).length;
}

describe("what a made thing hides", () => {
  it("is what it draws over her, though its body leaves it out: a crown, a gate's roof, a house's", () => {
    // Behind each, away from a camera at +x and +z.
    expect(hidden("snowy-spruce", -1.5, -1.8)).toBe(4);
    expect(hidden("manor-house", -4, -7)).toBe(4);
    const behindGate = [-3, -2.5, -2, -1.5].map((x) => hidden("farm-gate", x, -2.5));
    expect(Math.max(...behindGate)).toBe(4);
  });

  it("is nothing on her side of it, whichever way it is turned", () => {
    for (const yaw of [0, 90, 205]) {
      expect(hidden("snowy-spruce", 3, 3.7, { yaw }), `${yaw}`).toBe(0);
      expect(hidden("snowy-spruce", 0, 4, { yaw, view: SIDE_OFFSET }), `${yaw}`).toBe(0);
    }
  });

  it("isn't a ladder's rungs, with the air between them", () => {
    for (const [x, z] of [[-0.6, -0.8], [-0.3, -0.4], [0, -0.7]] as const) expect(hidden("ladder", x, z), `${x},${z}`).toBeLessThan(4);
  });

  it("is no wider than what is drawn, though it is far slighter than a cell", () => {
    // Behind the left post of a door frame, 8 cm wide, and a hand's breadth to either side of that.
    const [post, front, back] = [-2.585, 1.4, 0.8];
    const behind = (aside: number) => hidden("farmhouse-doorway", post - (back * ISO_OFFSET.x) / ISO_OFFSET.z + aside, front - back);
    expect(behind(0)).toBe(4);
    // But for her feet, behind the log by the sill.
    for (const aside of [-0.3, -0.2, -0.12, 0.12, 0.2, 0.3]) expect(behind(aside), `${aside}`).toBeLessThanOrEqual(1);
  });

  it("isn't beside a post, which is thinner than she is", () => {
    // The rail's post at its pin, and the rail in its high fork across her.
    const behind = (aside: number) => hidden("lane-rail", 1.15 - 0.6 - aside / Math.SQRT2, -0.6 + aside / Math.SQRT2, { state: "up" });
    expect(behind(0)).toBeGreaterThan(0);
    for (const aside of [-0.3, -0.22, 0.22, 0.3]) expect(behind(aside), `${aside}`).toBeLessThan(4);
  });

  it("goes with the thing's state, and with one that isn't shown", () => {
    // The apple tree's crown, up and lying on the ground.
    const standing = hidden("apple-tree", -1.3, -1.6);
    expect(standing).toBeGreaterThan(0);
    expect(hidden("apple-tree", -1.3, -1.6, { state: "fruit", hiddenIn: ["fruit"] })).toBe(0);
    // A name of the level's own shows the first state.
    expect(hidden("apple-tree", -1.3, -1.6, { state: "of the level's own" })).toBe(standing);
  });
});

describe("what made things hide, worked out beforehand", () => {
  it("is asked for once for each thing of a level, and kept", () => {
    const objects = ["plain-bench", "plain-bench", undefined].map((id, i) => ({ id: `it-${i}`, ...(id ? { asset: `made:${id}` } : {}) }));
    const works = coversOf({ objects } as unknown as LevelModule);
    expect(works).toHaveLength(1);
    works[0]!();
    const bench = findThing("plain-bench")!;
    expect(coverOf(bench).length).toBeGreaterThan(0);
    expect(coverOf(bench)).toBe(coverOf(bench));
  });
});

describe("a rough box beside it", () => {
  it("still hides by its own shape", () => {
    const wall = { id: "wall", name: "wall", location: "yard", at: { x: 0, z: 0 }, boxes: [{ at: [0, 1, 0], size: [4, 2, 0.2] }] };
    const module = { objects: [wall] } as unknown as LevelModule;
    const world = { objects: { wall: { place: { location: "yard", x: 0, z: 0 }, state: "rest", yaw: 0 } } } as unknown as WorldState;
    const sight = hiddenBy(occluders(module, world, new Map()));
    expect(sight({ x: 0, y: 2, z: 11 }, { x: 0, y: 0.6, z: -0.6 })).toBe(true);
    expect(madeCover(module, world)({ x: 0, y: 2, z: 11 }, { x: 0, y: 0.6, z: -0.6 })).toBe(false);
  });
});
