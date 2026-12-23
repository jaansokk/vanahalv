// Log walls with gaps: every gap stays open and none is wide enough to climb through, light passes
// straight through them, and the logs still meet at the corners.
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { courseHeight, wallLogs, type Wall } from "../buildings";
import { courseOf, gapOver, logAt, looseLogs, type LooseLogs } from "./looseLogs";

const style: LooseLogs = { diameter: 0.17, rise: 0.21, overhang: 0.2, through: 0.13 };
const gap = style.rise - style.diameter;
const long: Wall = { axis: "x", at: 2, from: -3, to: 3, base: 0.1, courses: 10, offset: 0, openings: [{ from: -0.5, to: 0.5, bottom: 0.4, top: 1.9 }] };
const end: Wall = { axis: "z", at: 3, from: -2, to: 2, base: 0.1, courses: 10, offset: 0.5 };
const places = (w: Wall) => Array.from({ length: 41 }, (_, i) => w.from + ((w.to - w.from) * i) / 40);

describe("log walls laid with gaps", () => {
  it.each([["x", long], ["z", end]] as const)("leaves a gap over every log of a wall along %s, wider here and narrower there", (_, wall) => {
    const all = places(wall).flatMap((s) => Array.from({ length: wall.courses - 1 }, (_, k) => gapOver(wall, style, k, s))).filter((g) => g !== null);
    expect(all.length).toBeGreaterThan(200);
    expect(Math.min(...all)).toBeGreaterThanOrEqual(0.25 * gap - 1e-9);
    expect(Math.max(...all)).toBeLessThanOrEqual(1.75 * gap + 1e-9);
    expect(Math.max(...all) - Math.min(...all)).toBeGreaterThan(0.3 * gap);
  });

  it("lets light straight through the gaps and stops it at the logs", () => {
    const mesh = new Mesh(looseLogs(long, style, { inward: -1 }), new MeshBasicMaterial({ side: DoubleSide }));
    const hits = (x: number, y: number) => new Raycaster(new Vector3(x, y, 5), new Vector3(0, 0, -1)).intersectObject(mesh).length;
    for (const x of [-2.4, -1.1, 0.9, 2.2])
      for (let k = 0; k < 9; k++) {
        const l = wallLogs(long, style).find((q) => courseOf(long, style, q) === k && x > q.from && x < q.to)!;
        const { y, r } = logAt(long, style, l, x);
        expect(hits(x, y), `the log of course ${k} at ${x}`).toBeGreaterThan(0);
        expect(hits(x, y + r + gapOver(long, style, k, x)! / 2), `over course ${k} at ${x}`).toBe(0);
      }
    expect(hits(0, 1.2), "the doorway").toBe(0);
  });

  it("lays the logs of two walls into each other where they cross", () => {
    for (let k = 0; k < 9; k++) {
      const between = courseHeight(end, style, k) - courseHeight(long, style, k);
      expect(between).toBeGreaterThan(0);
      expect(between).toBeLessThan(style.diameter - gap);
    }
  });

  it("draws only the courses it is asked for", () => {
    const all = looseLogs(end, style, { inward: -1 }).getAttribute("position").count;
    const [low, high] = [looseLogs(end, style, { inward: -1, only: (k) => k < 2 }), looseLogs(end, style, { inward: -1, only: (k) => k >= 2 })].map((g) => g.getAttribute("position").count);
    expect(low! + high!).toBe(all);
    expect(low!).toBeLessThan(high!);
  });
});
