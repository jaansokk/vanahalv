// The board that is bored through and its auger, in the hatch of the tall log smithy they are made for.
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { HATCH } from "../walkIn/smithyLogTall";
import { bodyIn, findThing, layersOf, poseOf, statesOf } from "./catalogue";
import { cranked, placing } from "./moving";

const board = findThing("bored-board")!;
const auger = findThing("auger-standing")!;
/** How high the smithy's floor is over its yard. */
const FLOOR = 0.06;

/** Every point that shows of a thing in a state, in one part or all. */
function points(thing: typeof board, state: string, part?: string): Vector3[] {
  return layersOf(thing).flatMap((l) => {
    const p = placing(poseOf(thing, state, l.part));
    if (!p.shown || (part && l.part !== part)) return [];
    const at = l.geometry.getAttribute("position");
    return Array.from({ length: at.count }, (_, i) => new Vector3().fromBufferAttribute(at, i).multiply(p.scale).applyQuaternion(p.turn).add(p.at));
  });
}
const across = (ps: readonly Vector3[], k: "x" | "y" | "z") => [Math.min(...ps.map((p) => p[k])), Math.max(...ps.map((p) => p[k]))] as const;

describe("the bored board", () => {
  it("fills the smithy's hatch, and stands in it as a body until it bursts", () => {
    for (const state of Object.keys(statesOf(board))) {
      const boxes = bodyIn(board, state);
      if (state === "burst") {
        expect(boxes).toHaveLength(0);
        continue;
      }
      expect(boxes, state).toHaveLength(1);
      const { at, size } = boxes[0]!;
      expect(size[0] / 2, state).toBeCloseTo(HATCH.half, 2);
      expect(at[1] - size[1] / 2 + FLOOR, state).toBeCloseTo(HATCH.bottom, 2);
      expect(at[1] + size[1] / 2 + FLOOR, state).toBeCloseTo(HATCH.top, 2);
    }
  });

  it("has its hole 0.35 m up in the middle, and light in it in one state only", () => {
    const [low, high] = across(points(board, "dark", "behind"), "y");
    expect((low + high) / 2).toBeCloseTo(0.35, 1);
    for (const state of Object.keys(statesOf(board))) {
      if (state !== "through") expect(points(board, state, "light"), state).toHaveLength(0);
    }
  });

  it("lies in halves on the floor of the room when it has burst", () => {
    for (const side of ["left", "right"]) {
      const ps = points(board, "burst", side);
      const [low, high] = across(ps, "y");
      expect(low, side).toBeGreaterThan(-0.01);
      expect(high, side).toBeLessThan(0.06);
      expect(across(ps, "z")[0], side).toBeGreaterThan(-0.02);
    }
  });
});

describe("the auger in the board", () => {
  it("is turned clockwise by whoever stands in the room, its tip staying in the hole", () => {
    const crank = auger.cranked!;
    const bar = points(auger, "standing", "auger").reduce((a, p) => (p.x > a.x ? p : a));
    const after = (p: Vector3, by: number) => {
      const { at, turn } = cranked(placing(null), crank, by);
      return p.clone().applyQuaternion(turn).add(at);
    };
    expect(after(bar, Math.PI / 2).y).toBeLessThan(bar.y - 0.08);
    expect(after(bar, 2 * Math.PI).distanceTo(bar)).toBeLessThan(1e-6);
    const tip = new Vector3(...crank.about);
    expect(after(tip, 1).distanceTo(tip)).toBeLessThan(1e-6);
  });

  it("has its crossbar 0.6 to 0.75 m up while it is turned, and its tip in the hole", () => {
    for (const state of ["standing", "turned", "deep"]) {
      const ps = points(auger, state, "auger");
      const out = across(ps, "z")[1];
      const bar = ps.filter((p) => Math.abs(p.x) > 0.12);
      const [low, high] = across(bar, "y");
      expect(low, state).toBeGreaterThan(0.58);
      expect(high, state).toBeLessThan(0.75);
      expect(out, state).toBeLessThan(0.6);
      const tip = ps.reduce((a, p) => (p.z < a.z ? p : a));
      expect(Math.hypot(tip.x, tip.y - 0.35), state).toBeLessThan(0.08);
    }
  });

  it("lies on the floor when it has fallen, clear of the board's halves, and stops nobody", () => {
    const ps = points(auger, "fallen", "auger");
    expect(across(ps, "y")[0]).toBeGreaterThan(-0.01);
    expect(across(ps, "y")[1]).toBeLessThan(0.1);
    expect(across(ps, "x")[0]).toBeGreaterThan(across(points(board, "burst", "right"), "x")[1]);
    expect(bodyIn(auger, "fallen")).toHaveLength(0);
  });
});
