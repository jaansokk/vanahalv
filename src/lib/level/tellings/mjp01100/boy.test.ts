// What the boy does by himself, where he is and not where Elli is, and the owl on the way home.
import { describe, expect, it } from "vitest";
import type { LevelContext, Place } from "@vanahalv/level";
import level from "../mjp01100.level";
import { playGuided } from "../../guidanceTesting";
import { through } from "./through";
import { by, SEAM } from "./way";

const steps = through(level);
const at = (name: string) => steps.find((s) => s.name === name)!.state;
/** Whether the arrival `id` happens in `step` with the boy waiting at (x, z). */
const happens = (id: string, step: string, boy: Omit<Place, "location"> & { location?: string }): boolean => {
  const { world: was, kept } = at(step);
  const world = { ...was, companions: { ...was.companions, boy: { doing: "waiting" as const } } };
  const ctx: LevelContext = { world, kept, variation: {}, at: null, solved: (x) => world.solved.includes(x), sweep: () => null, companion: (x) => (x === "boy" ? { location: "clearing", ...boy } : null) };
  return level.arrivals!.find((a) => a.id === id)!.active!(ctx);
};

describe("the boy at the house of bread", () => {
  it("finds its wall whole, and bites it only once he stands there", () => {
    expect(at("over-the-lake").world.objects["boys-hole"]!.state).toBe("whole");
    const sees = level.arrivals!.find((a) => a.id === "the-boy-sees-the-house")!;
    expect(sees.act({} as LevelContext).objects).toBeUndefined();
    const { x, z } = sees.act({} as LevelContext).companions!.boy!.place!;
    expect(happens("the-boy-eats-the-house", "over-the-lake", { x: x + 3, z })).toBe(false);
    expect(happens("the-boy-eats-the-house", "over-the-lake", { x: x + 0.2, z })).toBe(true);
  });
});

describe("the boy's hat", () => {
  it("is on his head, then on the table, and full of gold in his hands from the gold room to his door", () => {
    const hat = (step: string) => at(step).world.objects.hat!.state;
    expect(["over-the-lake", "in-the-house", "the-oven-is-shut", "the-way-out", "out-in-the-night", "the-end"].map(hat)).toEqual(["worn", "twig", "worn", "in-his-hands", "in-his-hands", "in-his-hands"]);
  });
});

describe("the boy with his gold", () => {
  it("comes after her wherever she has got to, in the house or out of it", () => {
    const comes = level.arrivals!.find((a) => a.id === "he-comes-with-the-gold")!;
    for (const [x, z] of [[-1.4, -2.2], [1.6, 1.5], [4.2, 1.6], [20, 0]] as const) {
      const elli = by(x, z);
      expect(elli.x > comes.area.x[0] && elli.x < comes.area.x[1] && elli.z > comes.area.z[0] && elli.z < comes.area.z[1], `${x}, ${z}`).toBe(true);
    }
    expect(happens("he-comes-with-the-gold", "the-way-out", { location: "room", ...by(-1.5, -0.7) })).toBe(true);
    expect(happens("he-comes-with-the-gold", "the-way-out", { location: "gold-room", ...by(-0.2, -1.9) })).toBe(false);
  });
});

describe("the owl on the way home", () => {
  it("comes four seconds after they are ashore, and never again", () => {
    const h = playGuided(level, { location: "wood", x: SEAM.bank - 1, z: 0 });
    h.state = at("home-over-the-lake");
    h.begin("resumed");
    h.play(3);
    h.at(SEAM.bank + 1.2, 0);
    h.play(3.75);
    expect(h.starts()).toEqual([]);
    h.play(1);
    expect(h.starts().map((s) => s.guide)).toEqual(["owl"]);
    h.play(300);
    expect(h.starts().filter((s) => s.kind === "guide")).toHaveLength(1);
  });

  it("has nothing to show before that", () => {
    for (const step of steps.filter((s) => !s.state.world.solved.includes("home-over-the-lake"))) {
      const h = playGuided(level, { location: "clearing", ...by(8, 0) });
      h.state = step.state;
      h.begin("resumed");
      h.play(30);
      expect(h.starts(), step.name).toEqual([]);
    }
  });
});
