// Turning to water by the moment's clock: clear from the feet up, down, away over the ground and into
// the water, with nothing left over and nothing jumping on the way.
import { describe, expect, it } from "vitest";
import type { BeatDef } from "./contract";
import { MELTING, elliWater, runOf, runnel, startOf, waterOf, whoMelts } from "./melting";

const POOL = { x: 3, y: -0.1, z: 1 };

describe("someone who turns to water", () => {
  it("goes clear over the beat it is asked to, and stays clear", () => {
    expect(waterOf(undefined, undefined)).toBeNull();
    const at = (t: number) => waterOf({ seconds: 2, at: t }, undefined)!;
    expect([at(0).clear, at(1).clear, at(2).clear, at(9).clear]).toEqual([0, 0.5, 1, 1]);
    expect(at(2)).toMatchObject({ melt: 0, to: null });
  });

  it("melts from clear, or goes clear in the first part of its melting where nothing had it do so before", () => {
    const clear = { seconds: 1, at: 1 };
    expect(waterOf(clear, { seconds: 2, at: 0, to: POOL, clears: false })).toMatchObject({ clear: 1, melt: 0, to: POOL });
    expect(waterOf(clear, { seconds: 2, at: 1, to: POOL, clears: false })!.melt).toBeCloseTo(0.5);
    const alone = (at: number) => waterOf(undefined, { seconds: 2, at, to: POOL, clears: true })!;
    expect(alone(MELTING.clears)).toMatchObject({ clear: 0.5, melt: 0 });
    expect(alone(2 * MELTING.clears)).toMatchObject({ clear: 1, melt: 0 });
    expect(alone(2).melt).toBeCloseTo(1);
  });

  it("sinks and runs away without a jump, its water never ahead of its tail, and all of it gone at the end", () => {
    let was = runOf(0);
    expect(was).toEqual({ sunk: 0, tail: 0, front: 0 });
    for (let i = 1; i <= 200; i++) {
      const now = runOf(i / 200);
      for (const k of ["sunk", "tail", "front"] as const) {
        expect(now[k]).toBeGreaterThanOrEqual(was[k] - 1e-9);
        expect(now[k] - was[k], `${k} at ${i / 200}`).toBeLessThan(0.04);
      }
      expect(now.tail).toBeLessThanOrEqual(now.front + 1e-9);
      was = now;
    }
    expect(was).toEqual({ sunk: 1, tail: 1, front: 1 });
  });

  it("makes rings from when its water comes there, which go on after it is gone", () => {
    const at = (t: number) => waterOf({ seconds: 0, at: 0 }, { seconds: 2, at: t, to: POOL, clears: false })!;
    expect(at(1).since).toBeCloseTo(1 - 2 * MELTING.reaches);
    expect(at(0.5).since).toBeLessThan(0);
    expect(at(5).since).toBeGreaterThan(MELTING.rings);
  });

  it("is Elli's own too, by the beats begun so far", () => {
    const beats: BeatDef[] = [{ seconds: 1 }, { seconds: 1, elli: { clear: true } }, { seconds: 1 }, { seconds: 2, elli: { melt: POOL } }, { seconds: 1 }];
    const on = (n: number, at: number) => elliWater(beats.slice(0, n + 1), at);
    expect(on(0, 0.5)).toBeNull();
    expect(on(1, 0.5)).toMatchObject({ clear: 0.5, melt: 0 });
    expect(on(2, 0.5)).toMatchObject({ clear: 1, melt: 0, to: null });
    expect(on(3, 1)).toMatchObject({ clear: 1, melt: 0.5, to: POOL });
    expect(on(4, 0.5)).toMatchObject({ melt: 1 });
    expect(on(4, 0.5)!.since).toBeCloseTo(2.5 - 2 * MELTING.reaches);
  });

  it("is known before play from the level's moments, whoever it is", () => {
    const moment = (id: string, ...beats: BeatDef[]) => ({ id, beats });
    expect(whoMelts({})).toEqual(new Set());
    expect(whoMelts({ moments: [moment("a", { seconds: 1, elli: { face: POOL } })] })).toEqual(new Set());
    const melts = { moments: [moment("a", { seconds: 1, clear: ["anne"] }, { seconds: 1, melt: { anne: POOL, mart: POOL } }), moment("b", { seconds: 1, elli: { melt: POOL } })] };
    expect(whoMelts(melts)).toEqual(new Set(["anne", "mart", "elli"]));
  });
});

describe("the way water runs", () => {
  const from = { x: 0.4, z: -0.6 };
  const runs = runnel(from, POOL, 40);

  it("starts in a puddle round where they stood and ends just past the spot, crooked and never wide", () => {
    const [first, last] = [runs[0]!, runs[runs.length - 1]!];
    expect(Math.hypot(first.x - from.x, first.z - from.z)).toBeLessThan(0.45);
    expect(Math.hypot(last.x - POOL.x, last.z - POOL.z)).toBeCloseTo(MELTING.past, 1);
    for (const r of runs) expect(r.half).toBeLessThan(0.6);
    const [dx, dz] = [POOL.x - from.x, POOL.z - from.z];
    const off = runs.map((r) => ((r.x - from.x) * dz - (r.z - from.z) * dx) / Math.hypot(dx, dz));
    expect(Math.max(...off) - Math.min(...off)).toBeGreaterThan(0.05);
    expect(startOf(runs, from)).toBeGreaterThan(0);
    expect(startOf(runs, from)).toBeLessThan(0.3);
  });

  it("isn't the same for any two, and is for the same one again", () => {
    expect(runnel(from, POOL, 40)).toEqual(runs);
    const other = runnel({ x: from.x + 1, z: from.z }, { ...POOL, x: POOL.x + 1 }, 40);
    expect(other.some((r, i) => Math.abs(r.z - runs[i]!.z) > 0.01)).toBe(true);
  });
});
