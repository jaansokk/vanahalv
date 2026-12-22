import { BufferAttribute, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { OUTFITS } from "./figure";
import { GOWN_BONES, HEM, PAINT, gownGeometry } from "./outfit";

const indexOf = (bone: string) => GOWN_BONES.indexOf(bone) + 10;

describe("what she wears", () => {
  it("is painted for every outfit, bare above the neck and at the hands", () => {
    for (const outfit of OUTFITS) {
      const paint = PAINT[outfit];
      expect(paint.neck).toBeGreaterThan(1.4);
      expect(paint.neck).toBeLessThan(1.5);
      expect(paint.wrist).toBeGreaterThan(0.55);
      expect(paint.bootTop).toBeLessThan(paint.waist);
      for (const colour of [paint.top, paint.legs, paint.boots, paint.skin]) for (const c of colour) expect(c).toBeGreaterThanOrEqual(0);
    }
  });

  it("keeps the dark outfit as it was", () => {
    expect(PAINT.dark).toMatchObject({ top: [0.105, 0.078, 0.052], legs: [0.032, 0.031, 0.036], boots: [0.018, 0.014, 0.012], waist: 0.8, bootTop: 0.17, neck: 1.475, wrist: 0.645 });
  });

  it("leaves her legs bare under the nightgown, with boots to the calf", () => {
    expect(PAINT.nightgown.legs).toEqual(PAINT.nightgown.skin);
    expect(PAINT.nightgown.bootTop).toBeGreaterThan(PAINT.dark.bootTop);
    expect(PAINT.nightgown.bootTop).toBeLessThan(HEM);
  });
});

describe("the nightgown's skirt", () => {
  const geometry = gownGeometry(indexOf);
  const position = geometry.getAttribute("position") as BufferAttribute;
  const skinIndex = geometry.getAttribute("skinIndex") as BufferAttribute;
  const skinWeight = geometry.getAttribute("skinWeight") as BufferAttribute;

  it("hangs from under her arms to below her knees, widening all the way", () => {
    const box = geometry.boundingBox!;
    expect(box.max.y).toBeCloseTo(1.37);
    expect(box.min.y).toBeCloseTo(HEM);
    // The grown body's knees are at 0.535, and its ankles at 0.07.
    expect(HEM).toBeLessThan(0.535);
    expect(HEM).toBeGreaterThan(0.3);
    const widthAt = (y: number) => {
      let wide = 0;
      for (let i = 0; i < position.count; i++) if (Math.abs(position.getY(i) - y) < 1e-6) wide = Math.max(wide, Math.abs(position.getX(i)));
      return wide;
    };
    const heights = [...new Set(Array.from({ length: position.count }, (_, i) => position.getY(i)))].sort((a, b) => b - a);
    const widths = heights.map(widthAt);
    expect(widths).toEqual([...widths].sort((a, b) => a - b));
  });

  it("gives every point weights that add up to 1, on bones the skeleton has", () => {
    for (let i = 0; i < position.count; i++) {
      let total = 0;
      for (let k = 0; k < 4; k++) {
        const w = skinWeight.getComponent(i, k);
        total += w;
        if (w > 0) expect(skinIndex.getComponent(i, k)).toBeGreaterThanOrEqual(10);
      }
      expect(total).toBeCloseTo(1, 5);
    }
  });

  it("follows her chest at the top and her thighs at the hem, each side its own", () => {
    const weightOn = (i: number, bone: string) => {
      let w = 0;
      for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === indexOf(bone)) w += skinWeight.getComponent(i, k);
      return w;
    };
    for (let i = 0; i < position.count; i++) {
      const [x, y] = [position.getX(i), position.getY(i)];
      if (y > 1.3) expect(weightOn(i, "thigh_l") + weightOn(i, "thigh_r")).toBe(0);
      if (Math.abs(y - HEM) < 1e-6 && x > 0.1) {
        expect(weightOn(i, "thigh_l")).toBeCloseTo(0.75, 5);
        expect(weightOn(i, "thigh_r")).toBe(0);
      }
      if (Math.abs(y - HEM) < 1e-6 && x < -0.1) expect(weightOn(i, "thigh_r")).toBeCloseTo(0.75, 5);
    }
  });

  it("faces outwards", () => {
    const normal = geometry.getAttribute("normal") as BufferAttribute;
    const n = new Vector3();
    for (let i = 0; i < position.count; i += 5) {
      n.fromBufferAttribute(normal, i);
      expect(n.x * position.getX(i) + n.z * position.getZ(i)).toBeGreaterThan(0);
    }
  });
});
