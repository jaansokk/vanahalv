// The yard's posts and its fence are drawn as things, and stop her as plain shapes: each shape stands
// in what is drawn for it.
import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import level from "../mjp01006.level";
import { findThing, layersOf, madeId } from "../../../made/catalogue";

/** The points of the thing an object shows, where the level has it. */
function drawn(id: string): Vector3[] {
  const o = level.objects!.find((x) => x.id === id)!;
  return layersOf(findThing(madeId(o.asset!)!)!).flatMap(({ geometry }) => {
    const p = geometry.getAttribute("position");
    return Array.from({ length: p.count }, (_, i) => new Vector3(p.getX(i) + o.at.x, p.getY(i) + (o.at.y ?? 0), p.getZ(i) + o.at.z));
  });
}
const solids = (name: string) => level.shapes!.filter((s) => s.id.startsWith(name));

describe("the yard's posts and fence", () => {
  it.each([["yard-posts", "post-", 5], ["yard-poles", "fence-post-", 10]] as const)("%s stands round each of its solid posts, about as high", (thing, name, count) => {
    const [points, posts] = [drawn(thing), solids(name)];
    expect(posts).toHaveLength(count);
    for (const { at: [x, y, z], size } of posts) {
      expect(level.shapes!.find((s) => s.at[0] === x && s.at[2] === z)!.undrawn).toBe(true);
      const here = new Box3().setFromPoints(points.filter((p) => Math.hypot(p.x - x, p.z - z) < 0.13));
      const middle = here.getCenter(new Vector3());
      expect(Math.hypot(middle.x - x, middle.z - z)).toBeLessThan(0.1);
      // Rooted in the ground, and never so low that she stops at nothing.
      expect(here.min.y).toBeLessThan(-0.1);
      expect(Math.abs(here.max.y - (y + size[1] / 2))).toBeLessThan(0.25);
    }
  });

  it("has its rails where the solid ones are, sagging and lying unevenly by no more than a hand", () => {
    const points = drawn("yard-poles");
    for (const { at: [x, y, z], size } of solids("fence-rail-")) {
      const here = points.filter((p) => Math.abs(p.x - x) < size[0] / 2 && Math.abs(p.z - z) < 0.06 && Math.abs(p.y - y) < 0.15);
      expect(here.length).toBeGreaterThan(20);
    }
  });
});
