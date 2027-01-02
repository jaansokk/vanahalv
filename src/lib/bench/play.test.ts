import { describe, expect, it } from "vitest";
import { playReport, rates, type Timed } from "./play";

const run = (gap: number, count: number): Timed[] => Array.from({ length: count }, (_, i) => ({ at: 500 + (i + 1) * gap, work: 7, waits: 2, rest: 10, steps: 2, physics: 0.4 }));

describe("the report of play", () => {
  it("counts the finished pictures in each whole ten seconds", () => {
    expect(rates(run(25, 900).map((p) => p.at), 500)).toEqual([40, 40]);
  });

  it("sees a place slow down", () => {
    const quick = run(25, 400);
    const slow = Array.from({ length: 150 }, (_, i) => ({ ...quick[0]!, at: quick.at(-1)!.at + (i + 1) * 100 }));
    expect(rates([...quick, ...slow].map((p) => p.at), 500)).toEqual([40, 10]);
  });

  it("says when it flickered, what was wrong, and what the chip waited for", () => {
    const text = playReport({ place: "the bench", from: 500, pictures: run(25, 900), flickers: [12_400], size: [1704, 658], by: "WebGPU", calls: 300, triangles: 1_740_000, trouble: ["lost"], shaders: [{ name: "leaves", at: 9500, veiled: false }] }).join("\n");
    expect(text).toContain("40  40");
    expect(text).toContain("had each for, in ms:\n   17  17");
    expect(text).toContain("FLICKER at 12 s");
    expect(text).toContain("(the game's work 7, the chip after it 10, handing over 2)");
    expect(text).toContain("TROUBLE: lost");
    expect(text).toContain("Shaders first made during play: 1, which the chip was held up for (leaves at 9 s)");
    expect(text).toContain("The chip waits while the picture is handed over and shown: 2.0 ms");
  });

  it("tells a shader made in plain sight from those made behind the veil between two scenes", () => {
    const made = (...veiled: boolean[]) => playReport({ place: "the camp", from: 0, pictures: run(25, 900), flickers: [], size: [1704, 658], by: "WebGPU", calls: 1, triangles: 1, trouble: [], shaders: veiled.map((v, i) => ({ name: `s${i}`, at: 1000 * i, veiled: v })) }).join("\n");
    expect(made()).toContain("  No shader was first made during play.\n");
    expect(made(true, true)).toContain("  No shader was first made during play. Behind the veil between two scenes: 2.");
    expect(made(true, false)).toContain("Shaders first made during play: 1, which the chip was held up for (s1 at 1 s). Behind the veil between two scenes: 1.");
  });
});
