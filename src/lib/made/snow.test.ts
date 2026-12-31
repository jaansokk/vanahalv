import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { bodyIn, findThing, layersOf } from "./catalogue";

describe("the snowy ash beside a lane", () => {
  const ash = findThing("ash-by-the-lane-snow")!;
  /** The lane beside it, as wide as those go who walk there, and as high as a tall man with something on his shoulder. */
  const inLane = (z: number, y: number) => z > -1 && z < 2 && y < 2.4;

  it("has nothing solid in the lane, or low over it", () => {
    for (const { at, size } of bodyIn(ash, "rest")) expect(inLane(at[2] + size[2] / 2, at[1] - size[1] / 2), at.join(", ")).toBe(false);
  });

  it("is drawn clear of the lane too, but for thin snow on the ground", () => {
    const p = new Vector3();
    for (const { surface, geometry } of layersOf(ash)) {
      const points = geometry.getAttribute("position");
      let worst = 0;
      for (let i = 0; i < points.count; i++) if (inLane(p.fromBufferAttribute(points as never, i).z, p.y)) worst = Math.max(worst, p.y);
      expect(worst, surface).toBeLessThan(0.1);
    }
  });

  it("leaves a hollow for a fire between its two great roots", () => {
    // The boxes of the roots stand behind the hollow and beside it, and none in it.
    const [x, z, r] = [-2, -1.2, 0.35];
    const near = bodyIn(ash, "rest").filter(({ at, size }) => Math.abs(at[0] - x) < size[0] / 2 + r && Math.abs(at[2] - z) < size[2] / 2 + r);
    expect(near).toEqual([]);
  });
});
