import type { BufferGeometry } from "three";
import { expect, it } from "vitest";
import { shared } from "../geometry";
import { blades } from "./plants";

/** Every corner of every triangle, with all that is said of it. */
const corners = (g: BufferGeometry): number[][] =>
  Array.from({ length: g.index?.count ?? g.attributes.position!.count }, (_, k) => {
    const i = g.index ? g.index.getX(k) : k;
    return ["position", "normal", "color"].flatMap((name) => [0, 1, 2].map((c) => g.attributes[name]!.getComponent(i, c)));
  });

it("sends a blade's corners to the chip once each, and draws the same tuft", () => {
  const tuft = blades(101, 7, 0.24, 0.0145, 0.16, 0.5);
  const once = shared(tuft);
  expect(tuft.attributes.position!.count).toBe(7 * 9);
  expect(once.attributes.position!.count).toBe(7 * 5);
  const [was, is] = [corners(tuft), corners(once)];
  expect(is.length).toBe(was.length);
  is.forEach((corner, k) => corner.forEach((v, c) => expect(v).toBeCloseTo(was[k]![c]!, 4)));
  expect(shared(once)).toBe(once);
});
