// What the boy does by himself, where he is and not where Elli is, and the owl on the way home.
import { describe, expect, it } from "vitest";
import type { LevelContext, LevelState, Place } from "@vanahalv/level";
import level from "../mjp01100.level";
import { playGuided } from "../../guidanceTesting";
import { does, offered } from "../../playTesting";
import { arrivalAt, arrive } from "../../state";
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
  it("is in his hands with the berries, then on the table and on his head, and full of gold in his hands from the gold room to his door", () => {
    const hat = (step: string) => at(step).world.objects.hat!.state;
    expect(["over-the-lake", "in-the-house", "the-oven-is-shut", "the-way-out", "out-in-the-night", "the-end"].map(hat)).toEqual(["with-berries", "twig", "worn", "in-his-hands", "in-his-hands", "in-his-hands"]);
  });
});

describe("Elli at the wall of bread", () => {
  it("calls the boy with every bite, if something held him up on his way", () => {
    const { world: was, kept } = at("over-the-lake");
    const bite = (bites: number, boy: Place) => {
      const world = { ...was, facts: { ...was.facts, bites }, companions: { ...was.companions, boy: { doing: "waiting" as const } } };
      const ctx: LevelContext = { world, kept, variation: {}, at: null, solved: (x) => world.solved.includes(x), sweep: () => null, companion: () => boy };
      return level.interactions!.find((i) => i.id === "break-off-a-piece")!.act(ctx).companions?.boy;
    };
    const [first, second] = [0, 1].map((n) => bite(n, { location: "clearing", x: -4, z: -2 })!.place!);
    expect(first).not.toEqual(second);
    for (const p of [first!, second!]) expect(happens("the-boy-eats-the-house", "over-the-lake", p)).toBe(true);
    // He is at it already.
    expect(bite(1, { location: "clearing", x: second!.x, z: second!.z })).toBeUndefined();
  });
});

describe("the basket on Elli's arm", () => {
  const holding = (id: string, step: string, facts: Record<string, number> = {}) => {
    const { world: was, kept } = at(step);
    const world = { ...was, facts: { ...was.facts, ...facts } };
    const ctx: LevelContext = { world, kept, variation: {}, at: null, solved: (x) => world.solved.includes(x), sweep: () => null, companion: () => null };
    return level.interactions!.find((i) => i.id === id)!.act(ctx).objects?.basket?.state;
  };
  it("is half full to begin with, full after a few handfuls, and has gold in it once she scoops some up", () => {
    expect(at("start").world.objects.basket!.state).toBe("half-full");
    expect(holding("pick-wood-berries-4", "start")).toBeUndefined();
    expect(holding("pick-wood-berries-4", "start", { picked: 2 })).toBe("full");
    // What she eats isn't in it.
    expect(holding("pick-wood-berries-5", "start", { picked: 2 })).toBeUndefined();
    expect(holding("fill-the-basket", "the-gold-is-open")).toBe("gold");
  });
  it("is on her arm in every scene, but while they are at the table and until she takes it up from there", () => {
    const down = ["the-bowl-is-empty", "the-twig-is-shown", "the-bone-is-shown", "the-witch-is-in", "the-oven-is-shut"];
    expect(steps.filter(({ state }) => !level.basket!.hung.includes(state.world.objects.basket!.state)).map(({ name }) => name)).toEqual(down);
  });
});

describe("the gold", () => {
  it("can be scooped from just inside the door, and not from its threshold, over nothing but floor", () => {
    const state = at("the-gold-is-open");
    const offers = (x: number, z: number) => offered(level, state, { location: z < by(0, -1.17).z ? "gold-room" : "room", x, y: 0, z });
    expect(offers(-14.4, -4)).toBe("fill-the-basket");
    expect(offers(-13.8, -4.5)).toBe("fill-the-basket");
    expect(offers(-14.5, -3)).toBeNull();
    expect(offers(-14.5, -3.4)).toBeNull();
  });
});

describe("the boy with his gold", () => {
  const IN_THE_ROOM = { location: "room", ...by(-1.5, -0.7) };
  const AT_THE_HEAP = { location: "gold-room", ...by(-0.22, -1.88) };
  const inTheGold: Place = { location: "gold-room", ...by(-1.4, -2) };

  /** Elli's basket is full, so that she can go. */
  const filled = (state: LevelState): LevelState => (state.world.solved.includes("gold-found") ? state : does(level, state, "fill-the-basket", inTheGold));

  /** What comes of it with Elli and the boy standing there, one arrival after another. */
  const goesOn = (state: LevelState, elli: Place, boy: Place): { state: LevelState; came: string[] } => {
    const came: string[] = [];
    const stands = { boy: { ...boy } };
    for (let a = arrivalAt(level, state, elli, true, null, stands); a && came.length < 5; a = arrivalAt(level, state, elli, true, null, stands)) {
      came.push(a.id);
      state = arrive(level, state, a.id, elli, stands).state;
    }
    return { state, came };
  };

  it.each([
    ["the room", { location: "room", ...by(1.6, 1.5) }],
    ["the clearing", { location: "clearing", ...by(4.2, 1.6) }],
  ] as const)("fills his hat first, then comes after her, with her by then: %s", (_, elli) => {
    // She has gone in ahead of him, and he after her.
    const inFirst = goesOn(at("the-gold-is-open"), inTheGold, IN_THE_ROOM);
    expect(inFirst.state.world.companions!.boy!.doing).toBe("following");
    // She has run out again before he is at the heap, so he goes there by himself.
    const early = goesOn(filled(inFirst.state), elli, IN_THE_ROOM);
    expect(early.state.world.companions!.boy).toMatchObject({ doing: "waiting", place: { location: "gold-room" } });
    const full = goesOn(early.state, elli, AT_THE_HEAP);
    expect(full.came.slice(-2)).toEqual(["he-fills-his-hat", "enough-gold"]);
    expect(full.state.world.objects.hat!.state).toBe("in-his-hands");
    expect(full.state.world.companions!.boy!.doing).toBe("waiting");
    const out = goesOn(full.state, elli, IN_THE_ROOM);
    expect(out.came).toEqual(["he-comes-with-the-gold"]);
    expect(out.state.world.companions!.boy!.doing).toBe("following");
  });

  it("comes to the lake whatever held him up at the house", () => {
    const seen = goesOn(at("the-gold-is-open"), inTheGold, IN_THE_ROOM);
    for (const boy of [IN_THE_ROOM, AT_THE_HEAP, { location: "gold-room", ...by(-1.2, -1.3) }]) {
      const { state } = goesOn(filled(seen.state), { location: "clearing", x: SEAM.farBank + 1, z: 0 }, boy);
      expect(state.world.companions!.boy!.doing).toBe("following");
      expect(state.world.objects.hat!.state).toBe("in-his-hands");
    }
  });

  it("stays at the heap for as long as she is in there, or has nothing in her basket yet", () => {
    const { came, state } = goesOn(goesOn(at("the-gold-is-open"), inTheGold, IN_THE_ROOM).state, inTheGold, AT_THE_HEAP);
    expect(came).toEqual(["he-goes-to-the-heap", "he-fills-his-hat"]);
    expect(state.world.companions!.boy!.stays?.does).toBe("fill");
    const { came: more } = goesOn(state, { location: "room", ...by(1.2, 0.9) }, AT_THE_HEAP);
    expect(more).toEqual([]);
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
