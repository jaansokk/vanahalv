// The mill pond and its dam (./things/millpond.ts, milldam.ts): the measures a level counts on, that
// the beam, the gate and the water go together, and that a pond she walks into lets her walk out.
import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { bodyIn, findThing, layersOf, poseOf, statesOf } from "./catalogue";
import type { BodyBox } from "./contract";
import { placing } from "./moving";
import { BELOW, BROOK, BROOK_ON, FOOTPRINT, HANG } from "./things/milldam";
import { GATE, RUNS_OUT, STONES, WATER, kneelers, openings, outOf, shoreAt } from "./things/millpond";

const [pond, dam] = [findThing("mill-pond")!, findThing("mill-dam")!];
/** A part's points as a state has them. */
function points(id: string, state: string, part: string): Vector3[] {
  const { at, turn, scale } = placing(poseOf(findThing(id)!, state, part));
  return layersOf(findThing(id)!).filter((l) => l.part === part).flatMap((l) => {
    const p = l.geometry.getAttribute("position");
    return Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i).multiply(scale).applyQuaternion(turn).add(at));
  });
}
const boxOf = (ps: readonly Vector3[]) => new Box3().setFromPoints(ps as Vector3[]);
const solid = (b: BodyBox) => new Box3().setFromCenterAndSize(new Vector3(...b.at), new Vector3(...b.size));

describe("the mill pond", () => {
  it("has a shore that is no oval: no two stretches of it alike, and blunt by the dam", () => {
    const far = Array.from({ length: 72 }, (_, i) => Math.hypot(...shoreAt(i * 5)));
    expect(Math.max(...far) / Math.min(...far)).toBeGreaterThan(1.4);
    expect(far.slice(1, 35).some((r, i) => Math.abs(r - far[71 - i]!) > 0.1)).toBe(true);
    for (let deg = 0; deg < 360; deg += 15) expect(outOf(...shoreAt(deg)), `${deg}`).toBeCloseTo(0, 6);
    expect(outOf(0, 0)).toBeLessThan(-1.5);
  });

  it("has six stones on its near side, each on the grass by the water, with room for one between it and the next", () => {
    expect(kneelers).toHaveLength(6);
    kneelers.forEach((k, i) => {
      expect(outOf(k.x, k.z)).toBeGreaterThan(0.2);
      expect(outOf(k.x, k.z)).toBeLessThan(0.6);
      // Whoever kneels there faces the water.
      const yaw = (k.yaw * Math.PI) / 180;
      expect(outOf(k.x + Math.sin(yaw) * STONES.out * 2, k.z + Math.cos(yaw) * STONES.out * 2)).toBeLessThan(0);
      const next = kneelers[i + 1];
      if (next) expect(Math.hypot(k.x - next.x, k.z - next.z)).toBeGreaterThan(0.75);
    });
  });

  it("asks a level to leave its ground out under all of its water, and its mud goes on past that", () => {
    const strips = openings();
    for (let x = -3.4; x < 3.7; x += 0.1)
      for (let z = -2.6; z < 2.6; z += 0.1) if (outOf(x, z) < 0) expect(strips.some((s) => x >= s.x[0] - 1e-6 && x <= s.x[1] + 1e-6 && z >= s.z[0] && z <= s.z[1]), `${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
    const mud = boxOf(layersOf(pond).filter((l) => l.part === "body").flatMap((l) => Array.from({ length: l.geometry.getAttribute("position").count }, (_, i) => new Vector3().fromBufferAttribute(l.geometry.getAttribute("position") as never, i))));
    for (const s of strips) {
      expect(mud.min.x).toBeLessThan(s.x[0]);
      expect(mud.min.z).toBeLessThan(s.z[0]);
      expect(mud.max.z).toBeGreaterThan(s.z[1]);
    }
  });

  it("hides its bed until it is drained, and takes as long to run out as she has to hold on", () => {
    expect(boxOf(points("mill-pond", "full", "water")).max.y).toBeLessThan(-0.05);
    expect(boxOf(points("mill-pond", "full", "water")).max.y).toBeCloseTo(WATER, 1);
    expect(boxOf(points("mill-pond", "draining", "water")).max.y).toBeLessThan(-0.8);
    expect(statesOf(pond).draining!.seconds).toBe(RUNS_OUT);
    expect(poseOf(pond, "dry", "water")?.hidden).toBe(true);
    // Let go early, it fills more slowly than it ran out.
    expect(statesOf(pond).watching!.takes!.water).toBeGreaterThan(RUNS_OUT * 1.5);
  });

  it("lets anybody walk to its rim, down into it and out again without a jump", () => {
    for (const b of pond.body) expect(solid(b).max.y).toBeLessThanOrEqual(0.2);
    const flat = pond.body.filter((b) => !b.slope).map(solid);
    expect(Math.max(...flat.map((b) => b.max.y))).toBeLessThanOrEqual(0.001);
    // Towards the road, every strip of it has a slope to walk up, none as steep as a slide.
    const slopes = pond.body.filter((b) => b.slope);
    expect(slopes.length).toBeGreaterThan(10);
    for (const b of slopes) expect(b.slope!.degrees).toBeLessThan(40);
  });
});

describe("the mill dam", () => {
  const beam = (state: string) => points("mill-dam", state, "beam").filter((p) => p.z >= HANG.from && p.z <= HANG.to);
  const middle = (state: string, part: string) => boxOf(part === "beam" ? beam(state) : points("mill-dam", state, part)).getCenter(new Vector3()).y;

  it("brings its beam down as its gate comes up, and shows both plainly", () => {
    expect(middle("shut", "beam") - middle("lifted", "beam")).toBeGreaterThan(0.6);
    expect(middle("lifted", "gate") - middle("shut", "gate")).toBeGreaterThan(0.3);
    // By hand, a finger's breadth or two, and the beam dips with it.
    const byHand = middle("tried", "gate") - middle("shut", "gate");
    expect(byHand).toBeGreaterThan(0.05);
    expect(byHand).toBeLessThan(0.15);
    expect(middle("shut", "beam") - middle("tried", "beam")).toBeGreaterThan(0.1);
    // Hanging on once the pond is gone, she stays where she is, and no water runs.
    expect(middle("emptied", "beam")).toBeCloseTo(middle("lifted", "beam"), 6);
    for (const s of ["jammed", "emptied"]) for (const part of ["gush", "spate", "veil"]) expect(poseOf(dam, s, part)?.hidden, `${s} ${part}`).toBe(true);
  });

  it("drops its gate in under half a second as she lets go, with foam that flies up and comes down again", () => {
    const { takes } = statesOf(dam).shut!;
    expect(takes!.gate).toBeLessThan(0.5);
    expect(takes!.beam).toBeLessThan(0.5);
    for (const part of ["splash", "splash-far"]) {
      const { arc, at } = poseOf(dam, "shut", part)!;
      expect(arc![1]).toBeGreaterThan(0.5);
      expect(boxOf(points("mill-dam", "shut", part)).max.y, part).toBeLessThan(WATER + 0.12);
      expect(at![1]).toBeLessThan(0);
    }
  });

  it("holds its beam where hands reach it from the stone, with room to hang under it all the way down", () => {
    for (const p of [HANG.from + 0.1, HANG.to - 0.1]) {
      const near = beam("shut").filter((q) => Math.abs(q.z - p) < 0.12).map((q) => q.y);
      expect(Math.abs(Math.max(...near) - HANG.top)).toBeLessThan(0.15);
    }
    const room = new Box3(new Vector3(-0.45, 0.02, HANG.from), new Vector3(0.45, HANG.top - 0.3, HANG.to));
    for (const s of Object.keys(statesOf(dam))) for (const b of bodyIn(dam, s)) expect(solid(b).intersectsBox(room), s).toBe(false);
  });

  it("stands across the pond's end, and its brook goes on from its floor, down and away", () => {
    // Its gate is on the water, and the floor behind it below the grass and the water both.
    expect(outOf(GATE.x - 0.4, GATE.z)).toBeLessThan(0);
    expect(BROOK).toBeLessThan(WATER - 0.4);
    expect(BELOW).toBeLessThan(BROOK);
    const [first, last] = [BROOK_ON[0]!, BROOK_ON[BROOK_ON.length - 1]!];
    expect(first[0]).toBeGreaterThan(FOOTPRINT.x[0]);
    expect(first[0]).toBeLessThan(FOOTPRINT.x[1]);
    expect(last[1]).toBeGreaterThan(10);
    // It bends, and runs in no line.
    const turns = BROOK_ON.slice(1, -1).map(([x, z], i) => {
      const [a, b] = [BROOK_ON[i]!, BROOK_ON[i + 2]!];
      return (x - a[0]) * (b[1] - z) - (z - a[1]) * (b[0] - x);
    });
    expect(turns.filter((t) => Math.abs(t) > 0.1).length).toBeGreaterThan(4);
  });
});
