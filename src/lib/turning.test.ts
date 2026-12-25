import { describe, expect, it } from "vitest";
import { bankOf, bendOf, facing, go, round, shareOf, stand, steers, sweepOf, TURNING, turnsOf, type Heading } from "./turning";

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

describe("what flies", () => {
  const owl = turnsOf("animal_owl", 0.45, true)!;
  const stork = turnsOf("animal_stork", 3.6)!;
  const G = 9.8;

  it("leans as far as balances its speed and the arc it goes round", () => {
    const h = run(facing(0), 0.8, (h) => go(h, 179, 3.5, DT, owl)).pop()!;
    const radius = 3.5 / ((h.spin * Math.PI) / 180);
    expect(Math.tan((bankOf(h, 3.5, owl) * Math.PI) / 180)).toBeCloseTo(3.5 ** 2 / (G * radius), 5);
    expect(bankOf(h, 3.5, owl)).toBeGreaterThan(30);
  });

  it("leans further at the same turn the faster it goes, to the side it turns to, and not at all flying straight", () => {
    const h = { ...facing(0), spin: 60 };
    expect(bankOf(h, 6, owl)).toBeGreaterThan(bankOf(h, 3, owl));
    expect(bankOf({ ...h, spin: -60 }, 3, owl)).toBeCloseTo(-bankOf(h, 3, owl));
    expect(bankOf(facing(0), 6, owl)).toBe(0);
  });

  it("turns wider the faster it goes, and never leans past its most", () => {
    const radius = (speed: number) => speed / ((steers(speed, owl) * Math.PI) / 180);
    expect(radius(6)).toBeGreaterThan(radius(3.5));
    expect(sweepOf(6, owl)).toBeGreaterThan(sweepOf(3.5, owl));
    expect(sweepOf(0, stork)).toBe(stork.radius);
    for (const [speed, turns] of [[2, owl], [6, owl], [5, stork], [9, stork]] as const)
      for (const h of run(facing(0), 3, (h) => go(h, 170, speed, DT, turns))) expect(Math.abs(bankOf(h, speed, turns))).toBeLessThanOrEqual(TURNING.bank + 1e-9);
  });

  it("leans over less at once the larger it is, and leans on the spot too, as it is drawn flying", () => {
    const leans = (turns: typeof owl) => run(facing(0), 6, (h) => stand(h, 120, DT, turns)).map((h) => bankOf(h, 0, turns));
    const first = (all: number[]) => all.findIndex((b) => b > Math.max(...all) / 2);
    expect(first(leans(stork))).toBeGreaterThan(first(leans(owl)));
    for (const turns of [owl, stork]) {
      expect(Math.max(...leans(turns))).toBeGreaterThan(10);
      expect(Math.abs(leans(turns).pop()!)).toBeLessThan(1);
    }
  });

  it("is a bird on the wing only: nothing on the ground or in the water leans", () => {
    for (const turns of [wolf, duck, turnsOf("animal_owl", 0.45)!]) expect(bankOf({ ...facing(0), spin: 90 }, 4, turns)).toBe(0);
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
