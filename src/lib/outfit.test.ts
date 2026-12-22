import { BufferAttribute, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { OUTFITS } from "./figure";
import { BETWEEN, GOWN_BONES, HEM, HOOPS, PAINT, booted, gownGeometry, hoopsAt } from "./outfit";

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

  it("paints no boots under real ones, and draws nothing of her below a height inside them", () => {
    const paint = booted(PAINT.nightgown, 0.21);
    expect(paint.hidden).toBe(0.21);
    // No height of her body is under the line her boots would be painted to.
    expect(paint.bootTop).toBeLessThan(-0.5);
    expect(paint).toMatchObject({ top: PAINT.nightgown.top, legs: PAINT.nightgown.legs, waist: PAINT.nightgown.waist, neck: PAINT.nightgown.neck, wrist: PAINT.nightgown.wrist });
    // The outfits as they are painted without real boots hide nothing.
    for (const outfit of OUTFITS) expect(PAINT[outfit].hidden).toBeUndefined();
    expect(PAINT.nightgown.bootTop).toBe(0.3);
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

describe("the skirt on a body of its own", () => {
  // A smaller body, whose chest is behind the line of her feet.
  const sizes = HOOPS.map((hoop, i) => ({ y: hoop.y * 0.8, side: hoop.side * 0.7, front: hoop.front * 0.7, back: hoop.back * 0.7, middle: -0.04 + i * 0.002 }));
  const hoops = hoopsAt(sizes);

  it("takes the body's sizes and keeps the bones and shares it follows", () => {
    expect(hoops).toHaveLength(HOOPS.length);
    hoops.forEach((hoop, i) => {
      expect(hoop).toMatchObject(sizes[i]!);
      expect(hoop.bones).toEqual(HOOPS[i]!.bones);
      expect(hoop.legs).toBe(HOOPS[i]!.legs);
    });
    // A body that brings fewer sizes keeps the grown body's for the rest.
    expect(hoopsAt(sizes.slice(0, 2))[2]).toEqual(HOOPS[2]);
  });

  it("is drawn round each hoop's own middle, and is the grown body's when none is given", () => {
    const own = gownGeometry(indexOf, hoops, 0.05);
    const box = own.boundingBox!;
    expect(box.max.y).toBeCloseTo(sizes[0]!.y);
    expect(box.min.y).toBeCloseTo(sizes[sizes.length - 1]!.y);
    const position = own.getAttribute("position") as BufferAttribute;
    const top = Array.from({ length: position.count }, (_, i) => i).filter((i) => Math.abs(position.getY(i) - sizes[0]!.y) < 1e-6);
    const z = top.map((i) => position.getZ(i));
    expect((Math.max(...z) + Math.min(...z)) / 2).toBeCloseTo((sizes[0]!.front - sizes[0]!.back) / 2 - 0.04, 5);
    const grown = gownGeometry(indexOf).getAttribute("position") as BufferAttribute;
    expect(Array.from(gownGeometry(indexOf, HOOPS, BETWEEN).getAttribute("position").array)).toEqual(Array.from(grown.array));
  });

  it("splits between her thighs nearer her middle on a narrower body", () => {
    const own = gownGeometry(indexOf, hoops, 0.03);
    const position = own.getAttribute("position") as BufferAttribute;
    const skinIndex = own.getAttribute("skinIndex") as BufferAttribute;
    const skinWeight = own.getAttribute("skinWeight") as BufferAttribute;
    const hem = sizes[sizes.length - 1]!.y;
    for (let i = 0; i < position.count; i++) {
      if (Math.abs(position.getY(i) - hem) > 1e-6 || position.getX(i) < 0.03) continue;
      // Past the split, the hem follows the left thigh only, of the two.
      for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === indexOf("thigh_r")) expect(skinWeight.getComponent(i, k)).toBe(0);
    }
  });
});
