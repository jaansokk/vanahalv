// What comes once and is gone: the smoke a thing appears out of, the dust a shaken ceiling lets fall,
// what is left in the air of something that crumbles, and the jolt of the picture at a blow.
import { describe, expect, it } from "vitest";
import { APPEARS, appearing, crumble, dustFall, grainAt, joltAt, JOLT, lastsFor, puff } from "./bursts";

const every = (seconds: number, n = 60) => Array.from({ length: n + 1 }, (_, i) => (seconds * i) / n);

describe("a thing that appears", () => {
  it("comes from nothing to whole, all light at first and none at the end", () => {
    const { seconds } = APPEARS;
    expect(appearing(0, seconds)).toEqual({ shows: 0, glows: 1 });
    expect(appearing(seconds, seconds)).toEqual({ shows: 1, glows: 0 });
    // Smoke first: its shape begins to show within it.
    expect(appearing(seconds * 0.15, seconds).shows).toBe(0);
    const all = every(seconds).map((t) => appearing(t, seconds));
    all.slice(1).forEach((a, i) => {
      expect(a.shows).toBeGreaterThanOrEqual(all[i]!.shows);
      expect(a.glows).toBeLessThanOrEqual(all[i]!.glows);
    });
    expect(appearing(-1, seconds)).toEqual(appearing(0, seconds));
    expect(appearing(9, seconds)).toEqual(appearing(seconds, seconds));
  });

  it("is hidden by its smoke about as long as it takes, and the smoke goes out over the ground and up", () => {
    const grains = puff(0.4, 2.6);
    expect(lastsFor(grains)).toBeGreaterThan(2);
    expect(lastsFor(grains)).toBeLessThan(3.2);
    const at = grains.flatMap((g) => grainAt(g, 1.2)?.at ?? []);
    expect(Math.max(...at.filter((_, i) => i % 3 === 1))).toBeGreaterThan(0.5);
    for (const g of grains) for (const t of every(3, 12)) expect(grainAt(g, t)?.at[1] ?? 0).toBeGreaterThanOrEqual(0);
    // The same each time.
    expect(puff(0.4, 2.6)).toEqual(grains);
  });

  it("moves nothing for who asks for less motion", () => {
    for (const g of puff(0.4, 2.6, true)) expect(g.drifts).toEqual([0, 0, 0]);
  });
});

describe("dust", () => {
  const room = { min: [-2, 0, -4], max: [2, 2.4, 4], fade: 0 } as unknown as Parameters<typeof dustFall>[0];

  it("falls from the ceiling to the floor, inside the room, and more of it the harder the blow", () => {
    const [soft, hard] = [0.3, 1].map((h) => dustFall(room, { x: -1.8, y: 0, z: 3.5 }, h, 1)) as [ReturnType<typeof dustFall>, ReturnType<typeof dustFall>];
    expect(hard.length).toBeGreaterThan(soft.length);
    for (const g of hard) {
      expect(g.from[1]).toBeGreaterThan(2.2);
      for (const t of every(4, 10)) {
        const at = grainAt(g, t)?.at;
        if (!at) continue;
        expect(at[1]).toBeGreaterThan(0);
        expect(Math.abs(at[0])).toBeLessThan(2.3);
        expect(Math.abs(at[2])).toBeLessThan(4.3);
      }
    }
    expect(lastsFor(hard)).toBeLessThan(4);
    expect(dustFall(room, { x: 0, y: 0, z: 0 }, 1, 1)).not.toEqual(dustFall(room, { x: 0, y: 0, z: 0 }, 1, 2));
  });

  it("comes off what crumbles from its tip to its root", () => {
    const line = [0, 1, 2, 3].map((x) => ({ x, y: 0.1, z: 0, wide: 0.2 }));
    const grains = crumble(line, 2);
    const born = (x: number) => Math.min(...grains.filter((g) => Math.abs(g.from[0] - x) < 0.11).map((g) => g.born));
    expect(born(3)).toBeLessThan(born(2));
    expect(born(2)).toBeLessThan(born(0));
  });
});

describe("a blow", () => {
  it("jolts the picture hardest at once, and is over in about a second", () => {
    const size = (t: number, hard = 1) => Math.hypot(...(joltAt(t, hard) ?? [0, 0, 0]));
    const most = (from: number, to: number) => Math.max(...every(to - from).map((s) => size(from + s)));
    expect(most(0, 0.2)).toBeLessThan(JOLT.far * 1.3);
    expect(most(0, 0.2)).toBeGreaterThan(3 * most(0.5, 0.7));
    expect(size(0.1, 0.5)).toBeCloseTo(size(0.1) / 2, 9);
    expect(joltAt(JOLT.seconds, 1)).toBeNull();
    expect(joltAt(-0.1, 1)).toBeNull();
  });
});
