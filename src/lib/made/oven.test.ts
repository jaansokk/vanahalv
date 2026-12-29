// The baking oven (./things/oven.ts): a peel slides into it past the fire, its flames stay behind its
// front, and its board goes from where it leans to the mouth without passing through anything.
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { findThing, layersOf, poseOf, shownState } from "./catalogue";
import { changeOf, during, placing, type Placing } from "./moving";
import { BOARD, FREE, HOLLOW, LIP, MOUTH, OVEN } from "./things/oven";

const oven = findThing("baking-oven")!;
const peel = findThing("bread-peel")!;

/** Every point of some parts, each where `at` has its part. */
function points(parts: readonly string[], at: (part: string) => Placing): Vector3[] {
  return parts.flatMap((part) => {
    const { at: to, turn, scale } = at(part);
    return layersOf(oven).filter((l) => l.part === part).flatMap((l) => {
      const p = l.geometry.getAttribute("position");
      return Array.from({ length: p.count }, (_, i) => new Vector3(p.getX(i), p.getY(i), p.getZ(i)).multiply(scale).applyQuaternion(turn).add(to));
    });
  });
}
const inState = (state: string) => (part: string) => placing(poseOf(oven, state, part));
const least = (of: readonly Vector3[], k: "x" | "y" | "z") => of.reduce((n, p) => Math.min(n, p[k]), Infinity);
const most = (of: readonly Vector3[], k: "x" | "y" | "z") => of.reduce((n, p) => Math.max(n, p[k]), -Infinity);

/** The peel's blade, which lies along x with its broad end at +x. */
const blade = layersOf(peel).filter((l) => l.part === "peel").flatMap((l) => {
  const p = l.geometry.getAttribute("position");
  return Array.from({ length: p.count }, (_, i) => new Vector3(p.getX(i), p.getY(i), p.getZ(i)));
}).filter((p) => p.x > -0.3);

/** The embers, which are part of the glow, by their own surface. */
function embers(): Vector3[] {
  const p = layersOf(oven).find((l) => l.part === "glow" && l.surface === "emberCrust")!.geometry.getAttribute("position");
  return Array.from({ length: p.count }, (_, i) => new Vector3(p.getX(i), p.getY(i), p.getZ(i)));
}

describe("the baking oven", () => {
  it("starts cold, with its board beside the mouth", () => {
    expect(shownState(oven, undefined)).toBe("cold");
    const board = points(["board"], inState("cold"));
    expect(most(board, "x")).toBeLessThan(-MOUTH.half - 0.02);
    expect(least(board, "y")).toBeGreaterThan(-0.005);
    expect(least(board, "y")).toBeLessThan(0.02);
    expect(least(board, "z")).toBeGreaterThan(OVEN.front);
  });

  it("fills its place and no more, so that it can stand in a corner", () => {
    const all = points(["body", "wood", "glow", "flames"], inState("burning"));
    expect(least(all, "z")).toBeGreaterThan(OVEN.back - 0.02);
    expect(most(all, "z")).toBeLessThan(OVEN.front + LIP.out + 0.01);
    expect(least(all, "x")).toBeGreaterThan(-OVEN.wide / 2 - 0.02);
    expect(most(all, "x")).toBeLessThan(OVEN.wide / 2 + 0.02);
    expect(most(points(["body"], inState("burning")), "y")).toBeCloseTo(OVEN.flue, 1);
  });

  it("lets the peel slide in level, over its floor and under its arch", () => {
    expect(least(blade, "y")).toBeGreaterThan(MOUTH.floor);
    expect(most(blade, "z") - least(blade, "z")).toBeLessThan(2 * MOUTH.half - 0.1);
    // The bricks of its floor, inside and on the lip.
    const floor = points(["body"], () => placing(null)).filter((p) => Math.abs(p.x) < 0.29 && p.y > 0.2 && p.y < 0.4 && p.z > HOLLOW.back + 0.02 && p.z < OVEN.front + LIP.out + 0.02);
    expect(floor.length).toBeGreaterThan(100);
    expect(most(floor, "y")).toBeLessThan(least(blade, "y"));
  });

  it("burns on the left of its floor, and leaves the peel's way free", () => {
    expect(FREE.half).toBeGreaterThan(most(blade, "z"));
    const fire = [...points(["wood", "flames"], inState("burning")), ...embers()];
    expect(fire.filter((p) => p.x > -FREE.half + 0.005 && p.y < FREE.high)).toEqual([]);
  });

  it("keeps its flames behind its front, however high they flicker", () => {
    for (const [wide, high] of [[1, 1], [1.05, 1.26], [0.95, 0.74]] as const) {
      const flames = points(["flames"], (part) => {
        const p = inState("burning")(part);
        return { ...p, scale: new Vector3(wide, high, wide) };
      });
      expect(most(flames, "z")).toBeLessThan(OVEN.front);
      expect(most(flames, "y")).toBeLessThan(OVEN.high);
    }
    expect(most(points(["wood", "glow"], inState("burning")), "z")).toBeLessThan(OVEN.front);
  });

  it("is shut by its board, which covers the mouth and leaves a line of light round it", () => {
    const board = points(["board"], inState("shut"));
    expect(most(board, "x")).toBeCloseTo(MOUTH.half + BOARD.more, 2);
    expect(most(board, "y")).toBeCloseTo(MOUTH.top + BOARD.more, 2);
    expect(least(board, "y")).toBeLessThan(MOUTH.floor + 0.01);
    const chink = points(["chink"], inState("shut"));
    for (const k of ["x", "y"] as const) {
      const over = most(chink, k) - most(board, k);
      expect(over).toBeGreaterThan(0.01);
      expect(over).toBeLessThan(0.04);
    }
    expect(least(chink, "z")).toBeGreaterThan(OVEN.front);
    for (const part of ["wood", "glow", "flames"]) expect(inState("shut")(part).shown, part).toBe(false);
  });

  it("brings its board to the mouth and back without going through the front or the floor", () => {
    for (const [from, to] of [["burning", "shut"], ["cold", "shut"], ["shut", "cold"]] as const) {
      const change = changeOf(inState(from)("board"), poseOf(oven, from, "board"), poseOf(oven, to, "board"));
      for (let u = 0; u <= 1; u += 0.05) {
        const board = points(["board"], () => during(change, u));
        const says = `${from} to ${to} at ${u.toFixed(2)}`;
        expect(least(board, "z"), says).toBeGreaterThan(OVEN.front + 0.005);
        expect(least(board, "y"), says).toBeGreaterThan(-0.02);
        // Below the lip's top it stays before the lip.
        const low = board.filter((p) => p.y < MOUTH.floor - 0.01 && Math.abs(p.x) < LIP.half);
        if (low.length) expect(least(low, "z"), says).toBeGreaterThan(OVEN.front + LIP.out - 0.01);
      }
    }
  });
});
