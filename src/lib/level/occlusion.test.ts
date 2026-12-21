// What stands between the camera and Elli: a large figure or a wall in front of her, but never one
// behind her, beside her or one she stands in.
import { describe, expect, it } from "vitest";
import { blocksSight, type Bounds } from "./occlusion";

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Bounds => ({ min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } });
const elli = { x: 0, y: 0.83, z: 0 };
// The isometric camera, up and to the east and south of her.
const iso = { x: 9.4, y: 11, z: 11.5 };
// The side camera, level with her and to the south.
const side = { x: 0, y: 2.3, z: 11.5 };

describe("blocksSight", () => {
  it("finds a large creature between the camera and Elli, in either view", () => {
    expect(blocksSight(iso, elli, box(0.5, 0, 0.6, 2.5, 2.8, 2))).toBe(true);
    expect(blocksSight(side, elli, box(-1.3, 0, 1, 1.3, 2.2, 2))).toBe(true);
  });

  it("leaves alone what stands behind her or to one side", () => {
    expect(blocksSight(iso, elli, box(-3, 0, -3, -1, 2.8, -1))).toBe(false);
    expect(blocksSight(side, elli, box(-1, 0, -3, 1, 3, -1))).toBe(false);
    expect(blocksSight(side, elli, box(4, 0, 1, 6, 3, 3))).toBe(false);
  });

  it("doesn't fade a wall she leans her back on, nor the ground she stands on", () => {
    // A wall just north of her, behind her from both cameras.
    expect(blocksSight(iso, elli, box(-2, 0, -0.4, 2, 2.4, -0.15))).toBe(false);
    expect(blocksSight(side, elli, box(-2, 0, -0.4, 2, 2.4, -0.15))).toBe(false);
    expect(blocksSight(iso, elli, box(-5, -0.5, -5, 5, 0, 5))).toBe(false);
  });

  it("finds a wall she touches on the camera's side", () => {
    expect(blocksSight(side, elli, box(-2, 0, 0.15, 2, 2.4, 0.4))).toBe(true);
  });

  it("doesn't count a box that holds her", () => {
    expect(blocksSight(iso, elli, box(-1, 0, -1, 1, 2, 1))).toBe(false);
  });
});
