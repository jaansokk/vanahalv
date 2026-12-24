import { describe, expect, it } from "vitest";
import { bendOf, facing, go, round, shareOf, stand, steers, TURNING, turnsOf, type Heading } from "./turning";

const DT = 1 / 60;
const wolf = turnsOf("library:animal_wolf", 1)!;
const cow = turnsOf("animal_cow", 1.3)!;
const duck = turnsOf("animal_duck", 0.3)!;

/** `h` turned by `rule` for `seconds`, with every heading on the way. */
function run(h: Heading, seconds: number, rule: (h: Heading) => Heading): Heading[] {
  const all = [h];
  for (let t = 0; t < seconds; t += DT) all.push((h = rule(h)));
  return all;
}
const last = (all: Heading[]) => all[all.length - 1]!;

describe("turnsOf", () => {
  it("is for the library's animals only", () => {
    expect(turnsOf("library:human_farmer", 1.7)).toBeNull();
    expect(turnsOf("level:my-own", 1)).toBeNull();
    expect(turnsOf("animal_wolf", 1)).toEqual(wolf);
  });

  it("has a larger one turn slower and wider", () => {
    expect(cow.rate).toBeLessThan(wolf.rate);
    expect(cow.radius).toBeGreaterThan(wolf.radius);
  });

  it("lets a bird turn freely on the wing, and on the ground not", () => {
    expect(turnsOf("animal_tit", 0.2)!.free).toBe(false);
    expect(turnsOf("animal_tit", 0.2, true)!.free).toBe(true);
    expect(duck.free).toBe(true);
  });
});

describe("an animal that stands", () => {
  it("looks with its head alone while its neck reaches", () => {
    const all = run(facing(10), 3, (h) => stand(h, 10 + wolf.head - 5, DT, wolf));
    for (const h of all) expect(h.yaw).toBe(10);
    expect(all.some((h) => h.turning)).toBe(false);
    expect(last(all).look).toBeCloseTo(wolf.head - 5, 0);
  });

  it("turns its head first and then steps round, no faster than its feet take it, until it faces what it looks at", () => {
    const all = run(facing(0), 3, (h) => stand(h, 170, DT, wolf));
    // Its head is always ahead of its body, and its chest between them.
    const half = all.find((h) => h.yaw > 60)!;
    expect(half.turning).toBe(true);
    expect(half.look).toBeGreaterThan(bendOf(half, 0, wolf));
    expect(bendOf(half, 0, wolf)).toBeGreaterThan(wolf.bend / 2);
    all.slice(1).forEach((h, i) => expect(Math.abs(round(all[i]!.yaw, h.yaw))).toBeLessThanOrEqual(wolf.rate * DT + 1e-9));
    const end = last(all);
    expect(end.turning).toBe(false);
    expect(Math.abs(round(end.yaw, 170))).toBeLessThanOrEqual(TURNING.enough);
    expect(Math.abs(end.yaw + end.look - 170)).toBeLessThan(1.5);
    expect(bendOf(end, 0, wolf)).toBeCloseTo(0, 1);
  });

  it("goes the shorter way round, over 0 too", () => {
    const all = run(facing(20), 0.5, (h) => stand(h, 260, DT, wolf));
    expect(last(all).spin).toBeLessThan(0);
    expect(round(20, 260)).toBe(-120);
    expect(round(350, 10)).toBe(20);
  });

  it("doesn't shuffle at what goes to and fro before it", () => {
    let t = 0;
    const all = run(facing(0), 6, (h) => stand(h, 40 * Math.sin((t += DT) * 2), DT, wolf));
    for (const h of all) expect(h.yaw).toBe(0);
  });

  it("swims round without a step", () => {
    const all = run(facing(0), 2, (h) => stand(h, 60, DT, duck));
    expect(all.some((h) => h.turning)).toBe(false);
    expect(last(all).yaw).toBeCloseTo(60, 0);
  });
});

describe("an animal that goes", () => {
  it("turns on an arc no tighter than its build, and wider the faster it goes", () => {
    for (const turns of [wolf, cow]) {
      const radius = (speed: number) => speed / ((steers(speed, turns) * Math.PI) / 180);
      expect(radius(1.3)).toBeGreaterThanOrEqual(turns.radius - 1e-9);
      expect(radius(4)).toBeGreaterThan(radius(1.3));
    }
  });

  it("stands and steps round before it goes the other way, and slows into a turn", () => {
    expect(shareOf(0, 180, wolf)).toBe(0);
    expect(shareOf(0, 45, wolf)).toBeGreaterThan(0);
    expect(shareOf(0, 45, wolf)).toBeLessThan(1);
    expect(shareOf(0, 10, wolf)).toBe(1);
    expect(shareOf(0, 180, duck)).toBe(1);
    const all = run(facing(0), 3, (h) => go(h, 180, 1.3, DT, wolf));
    expect(all[10]!.turning).toBe(true);
    expect(last(all)).toMatchObject({ turning: false });
    expect(last(all).yaw).toBeCloseTo(180, 0);
    expect(last(all).look).toBeCloseTo(0, 0);
  });
});
