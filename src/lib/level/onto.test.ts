// Elli getting up onto something low in a staged moment: a hop to the nearest place on it, whole on its
// top, over its edge and not through it, and none at all where she stands on it already.
import { describe, expect, it } from "vitest";
import { body, type Vec3 } from "../traversal/body";
import { actOut, FIVE, started, walkLevel } from "./companionsTesting";
import { gather } from "./companions";
import { groundOf } from "./ground";
import { hopOnto, ONTO, stepHop, upTo, wayToStand, wayUpTo } from "./onto";

const RAFT = { area: { x: [46, 48.4], z: [-1, 1] }, y: 0.2 } as const;

describe("getting up onto something", () => {
  it.each([
    ["its side", { x: 47, y: 0, z: 1.2 }],
    ["its end, from lower down", { x: 45.8, y: -0.4, z: 0.3 }],
    ["its corner", { x: 48.6, y: 0, z: -1.2 }],
    ["its very edge", { x: 47, y: 0, z: 1.02 }],
  ])("brings her whole onto it from %s, up over its edge", (_, from) => {
    let hop = hopOnto(RAFT, from);
    expect(hop).not.toBeNull();
    const { to } = hop!;
    for (const [v, [a, b]] of [[to.x, RAFT.area.x], [to.z, RAFT.area.z]] as const) {
      expect(v).toBeGreaterThanOrEqual(a + body.radius);
      expect(v).toBeLessThanOrEqual(b - body.radius);
    }
    const trod: Vec3[] = [from];
    for (let i = 0; hop && i < 100; i++) {
      const step = stepHop(hop, 1 / 60);
      hop = step.next;
      trod.push(step.place);
    }
    expect(hop).toBeNull();
    expect(trod.length / 60).toBeLessThan(ONTO.s + 0.05);
    expect(trod.at(-1)).toEqual(to);
    expect(Math.max(...trod.map((p) => p.y))).toBeCloseTo(RAFT.y + ONTO.up, 1);
    trod.reduce((a, b) => (expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.09), b));
  });

  it("leaves her be where she stands on it", () => {
    expect(hopOnto(RAFT, { x: 47, y: 0.2, z: 0.4 })).toBeNull();
    // But for one who stands beside it as high as it is, or below it.
    expect(hopOnto(RAFT, { x: 47, y: 0.2, z: 1.4 })).not.toBeNull();
    expect(hopOnto(RAFT, { x: 47, y: 0, z: 0.4 })).not.toBeNull();
  });

  it("comes down an arm's length from what a press has her do there, and stays put once she is on it", () => {
    const top = { area: { x: [0, 0.6], z: [0, 0.6] }, y: 0.45 } as const;
    const rail = { x: 0.3, z: 0.6 };
    const hop = upTo(top, { x: -0.8, y: 0, z: 0.3 }, rail, 0.25)!;
    expect(hop.from).toEqual({ x: -0.8, y: 0, z: 0.3 });
    expect(hop.to.y).toBe(0.45);
    expect(Math.hypot(hop.to.x - rail.x, hop.to.z - rail.z)).toBeGreaterThan(0.2);
    expect(hop.to.x).toBeGreaterThan(0);
    expect(upTo(top, { ...hop.to }, rail, 0.25)).toBeNull();
  });

  it("is walked up to for a press from further off, round what stands in the way, and hopped onto from beside it", () => {
    const top = { area: { x: [2, 2.5], z: [0, 0.5] }, y: 0.45 } as const;
    const wall = { id: "wall", at: [1, 1, 0.25], size: [0.2, 2, 3] } as const;
    const m = walkLevel({ shapes: [...walkLevel().shapes!, wall] });
    const ground = groundOf(m, started(m), body.height);
    const way = wayUpTo(top, ground, { x: -0.5, y: 0, z: 0.25 }, () => true)!;
    const far = (p: { x: number; z: number }) => Math.hypot(p.x - 2.25, p.z - 0.25);
    expect(way.length).toBeGreaterThan(1);
    expect(Math.max(...way.map((p) => Math.abs(p.z - 0.25)))).toBeGreaterThan(1.5);
    expect(far(way.at(-1)!)).toBeLessThan(0.95);
    expect(wayUpTo(top, ground, { ...way.at(-1)!, y: 0 }, () => true)).toEqual([]);
    expect(wayUpTo(top, ground, { x: -0.5, y: 0, z: 0.25 }, (p) => p.x < 0.5)).toBeNull();
  });

  it("has her walk to where she is to stand for a press, round what is in the way, and none where she is there", () => {
    const wall = { id: "wall", at: [1, 1, 0.25], size: [0.2, 2, 3] } as const;
    const m = walkLevel({ shapes: [...walkLevel().shapes!, wall] });
    const ground = groundOf(m, started(m), body.height);
    // Nearer to the wall than a way is looked for.
    const stand = { x: 1.35, z: 0.25 };
    const way = wayToStand(stand, ground, { x: -0.5, y: 0, z: 0.25 }, () => true)!;
    expect(way.length).toBeGreaterThan(2);
    expect(way.at(-1)).toEqual(stand);
    expect(wayToStand(stand, ground, { x: 1.4, y: 0, z: 0.2 }, () => true)).toEqual([]);
  });

  it("is done as the beat that asks for it begins, and once", () => {
    const m = walkLevel({ companions: FIVE, moments: [{ id: "up", beats: [{ seconds: 0.5, elli: { face: { x: 40, z: 0 } } }, { seconds: 1, elli: { face: { x: 40, z: 0 }, onto: RAFT } }, { seconds: 1, elli: { face: { x: 40, z: 0 } } }] }] });
    const s = started(m);
    const here = { location: m.locations[0]!.id, x: 47, y: 0, z: 1.2 };
    const heights = new Map<number, number[]>();
    actOut(m, s, gather(m, s, here, s.checkpoint), "up", here, 1 / 60, (_, st, feet) => heights.set(st.beat, [...(heights.get(st.beat) ?? []), feet.y]));
    expect(new Set(heights.get(0))).toEqual(new Set([0]));
    expect(heights.get(1)!.at(-1)).toBe(RAFT.y);
    expect(new Set(heights.get(2))).toEqual(new Set([RAFT.y]));
  });
});
