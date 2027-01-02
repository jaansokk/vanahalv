import { Mesh, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { built, complaints } from "./gpu/building";
import { materialOf } from "./made/materials";
import { seeThrough, showsBy } from "./seeThrough";

describe("what things wear while they fade", () => {
  it("is one copy for all that wear the same, and leaves that as it is", () => {
    const linen = new MeshStandardMaterial({ color: "#aabbcc" });
    const copy = seeThrough(linen);
    expect(seeThrough(linen)).toBe(copy);
    expect(copy).not.toBe(linen);
    expect([copy.transparent, linen.transparent]).toEqual([true, false]);
    expect(copy.color.getHex()).toBe(0xaabbcc);
  });

  it("is built as what it is a copy of", () => {
    expect(built(seeThrough(materialOf("linen")), { grain: 4 }).fragment).toContain("fn main(");
    expect(complaints).toEqual([]);
  });

  it("shows each thing by itself, and all of it until it is told", () => {
    const shows = (seeThrough(new MeshStandardMaterial()) as unknown as { opacityNode: { update: (frame: object) => void; value: number } }).opacityNode;
    const [near, far] = [new Mesh(), new Mesh()];
    showsBy(near, 0.25);
    const seen = [near, far, near].map((object) => (shows.update({ object }), shows.value));
    expect(seen).toEqual([0.25, 1, 0.25]);
  });
});
