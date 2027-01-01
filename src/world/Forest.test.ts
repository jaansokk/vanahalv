import { BoxGeometry, Color, Matrix4 } from "three";
import { expect, it } from "vitest";
import { FIRE_POSITION, FIRE_REACH, litFirst } from "./Forest";

it("puts the trees that the fire's shadows reach first, by their nearest branch", () => {
  const [fx, , fz] = FIRE_POSITION;
  const tree = (x: number, z: number, scale = 1) => ({ matrix: new Matrix4().makeScale(scale, scale, scale).setPosition(fx + x, 0, fz + z), color: new Color(), x, z, scale });
  // A metre to each side, and so 1.73 m from its middle to a corner.
  const box = new BoxGeometry(2, 2, 2);
  const [far, near, corner, edge, large] = [tree(40, 0), tree(3, 4), tree(-24, 24), tree(0, FIRE_REACH + 1.8), tree(0, FIRE_REACH + 1.8, 2)];
  const { items, lit } = litFirst([far, near, corner, edge, large], box);
  expect(items).toEqual([near, corner, large, far, edge]);
  expect(lit).toBe(3);
});
