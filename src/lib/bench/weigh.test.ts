import { describe, expect, it } from "vitest";
import { SETTLES_MS, SLOTS, SLOT_MS, TRIED, WEIGHS_MS, slotOf, weighReport, type Weighed } from "./weigh";

/** A run in which the chip takes `cost(slot)` ms for each picture, and twice that while the change settles. */
function run(cost: (slot: number) => number): Weighed[] {
  const out: Weighed[] = [];
  for (let at = 0; at < WEIGHS_MS; ) {
    const slot = Math.floor(at / SLOT_MS);
    const chip = cost(slot) * (at - slot * SLOT_MS < SETTLES_MS ? 2 : 1);
    at += chip + 2;
    out.push({ at, chip, work: 5, calls: 270, triangles: 800_000 });
  }
  return out;
}
const lineOf = (report: string[], label: string) => report.find((l) => l.trim().startsWith(label))!;

describe("weighing the picture's parts", () => {
  it("draws the picture as it is before and after everything it tries", () => {
    expect(SLOTS).toHaveLength(TRIED.length * 2 + 1);
    SLOTS.forEach((s, i) => expect(s === null).toBe(i % 2 === 0));
  });

  it("leaves out the time a change takes to settle", () => {
    const s = slotOf(run(() => 20), 3);
    expect(s.chip).toBeCloseTo(20, 5);
    expect(s.rate).toBeGreaterThan(44);
    expect(s.rate).toBeLessThan(47);
  });

  it("says what each saves, though the chip slows down as it goes", () => {
    const grass = SLOTS.indexOf("grass");
    // Half a ms more in every slot, and 6 ms less without the grass.
    const report = weighReport({ place: "the clearing", by: "WebGPU", pictures: run((slot) => 20 + slot * 0.5 - (slot === grass ? 6 : 0)), trouble: [] });
    expect(lineOf(report, "No grass")).toContain("6.0 of");
    expect(lineOf(report, "No leaves")).toMatch(/ -?0\.0 of/);
    expect(lineOf(report, "As it is, each time")).toContain("20.0  21.0  22.0");
  });
});
