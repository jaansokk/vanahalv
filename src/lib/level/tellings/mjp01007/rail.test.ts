// The rail by the level's rules: who can lift it from where, for whom, and that it falls on nobody.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01007.level";
import { comes, does, offered, resumed } from "../../playTesting";
import { frame, outing, WALK, walker, type Outing } from "../../companionsTesting";
import { plays } from "./plays";
import { STANDS, through } from "./through";
import { FENCE, GAP as THE_GAP, HE_WAITS } from "./way";
import { BEFORE_THE_RAIL, LOWERS, THROUGH } from "./yard";

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
const here = ([x, z]: readonly [number, number]): Place => ({ location: "poor-yard", x, z });
const [HOUSE, LANE, GAP] = [here(STANDS.houseSide), here(STANDS.laneSide), here(STANDS.gap)];
const rail = (s: LevelState) => s.world.objects.rail!.state;
const place = (s: LevelState, id: string) => s.world.companions![id]!.place;

/** One frame of pushing at (`vx`, `vz`): along whatever stops her, as she slides along it in play, and the slower the squarer she pushes at it. */
function pushes(o: Outing, vx: number, vz: number): void {
  for (const degrees of [0, 8, -8, 16, -16, 24, -24, 32, -32, 45, -45, 60, -60, 75, -75, 83, -83]) {
    const [c, n] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
    const [x, z] = [(vx * c - vz * n) * c, (vx * n + vz * c) * c];
    const then = { ...o };
    frame(then, x, z);
    if (Math.hypot(then.feet.x - o.feet.x, then.feet.z - o.feet.z) > 0.95 * Math.hypot(x, z) / 60) return void Object.assign(o, then);
  }
  o.t += 1 / 60;
}

describe("the rail", () => {
  // Home from the fire, his shirt full, and she still beside him.
  const home = comes(level, at("the-gift"), LANE).state;

  it("stays down for whoever stands on the lane's side, and he waits before it", () => {
    const tried = does(level, home, "try-the-rail", LANE);
    expect(rail(tried)).toBe("low-marked");
    expect(tried.world.solved).not.toContain("rail-home");
    expect(place(tried, "poor")).toMatchObject(BEFORE_THE_RAIL);
    // And as often as she likes.
    expect(offered(level, tried, LANE)).toBe("try-the-rail");
  });

  it("keeps him in the yard while she runs on by herself, until she comes back or gives him a hand from there", () => {
    const out = comes(level, at("the-door-is-open"), here([-2, 1])).state;
    const ahead = comes(level, out, here([-14, 0.4])).state;
    expect([ahead.world.companions!.poor!.doing, rail(ahead)]).toEqual(["waiting", "low"]);
    expect(place(ahead, "poor")!.x).toBeGreaterThan(FENCE);
    expect(comes(level, ahead, here([-9, 1])).state.world.companions!.poor!.doing).toBe("following");
    expect(offered(level, ahead, LANE)).toBe("lift-it-from-the-lane");
    const up = comes(level, does(level, ahead, "lift-it-from-the-lane", LANE), LANE).state;
    expect([rail(up), up.world.solved.includes("rail-up")]).toEqual(["high", true]);
  });

  it("goes up from the house's side, and only then does he come through", () => {
    const propped = does(level, home, "lift-the-rail", HOUSE);
    expect(rail(propped)).toBe("high");
    expect(place(propped, "poor")).toMatchObject(THROUGH.house);
    // Nobody lays a hand on it: a while after he is through it slips by itself, and not as she steps down.
    const at = comes(level, propped, HOUSE).state;
    expect([rail(at), at.world.solved.includes("rail-home")]).toEqual(["high", false]);
    const through = comes(level, propped, HOUSE, { stays: 2 }).state;
    expect([rail(through), through.world.solved.includes("rail-home")]).toEqual(["slipped", true]);
    expect(offered(level, through, HOUSE)).toBe("lift-the-rail");
  });

  it("is lifted from the stump once his shirt is full, however he got out, and never by the two of them", () => {
    const gift = at("the-gift");
    // As if he had come past it while it was low.
    const slipped: LevelState = { ...gift, world: { ...gift.world, facts: { ...gift.world.facts, crossed: null, crossing: null }, solved: gift.world.solved.filter((id) => id !== "rail-up") } };
    const waits = comes(level, slipped, HOUSE).state;
    expect(offered(level, waits, HOUSE)).toBe("lift-the-rail");
    expect(offered(level, waits, LANE)).toBe("try-the-rail");
    const through = comes(level, does(level, waits, "lift-the-rail", HOUSE), HOUSE, { stays: 2 }).state;
    expect([through.world.solved.includes("rail-home"), through.world.companions!.poor!.place?.location]).toEqual([true, "poor-room"]);
  });

  it("lets him through where she has propped it before he came to it", () => {
    const early = does(level, { ...home, world: { ...home.world, solved: home.world.solved.filter((id) => id !== "gift") } }, "lift-the-rail", HOUSE);
    expect(rail(early)).toBe("high");
    const later: LevelState = { ...early, world: { ...early.world, solved: [...early.world.solved, "gift"] } };
    expect(place(comes(level, later, HOUSE).state, "poor")).toMatchObject(THROUGH.house);
  });

  it("is up when she comes back after leaving, and he on his way through", () => {
    const [him, other] = [resumed(level, does(level, home, "lift-the-rail", HOUSE)), resumed(level, does(level, at("the-choice"), "lift-the-rail-for-him", HOUSE))];
    expect([rail(him), rail(other)]).toEqual(["high", "high"]);
    expect(place(him, "poor")).toMatchObject(THROUGH.house);
    expect(place(other, "rich")).toMatchObject(THROUGH.lane);
  });

  it("is let down behind him by whoever has his hands free, before her eyes where she is near", () => {
    const up = at("the-rail-is-up");
    const past = here([FENCE - 1, 1]);
    const out = comes(level, up, past, "standing", { poor: { ...LANE, ...LOWERS.lane } });
    expect(out.happened).toEqual(["she-is-through", "he-lets-it-down"]);
    expect([rail(out.state), out.state.world.companions!.poor!.doing]).toEqual(["low-marked", "following"]);
    // She has run on: he does it all the same, in his own time, and comes after her.
    const far: Place = { location: "lane", x: -24, z: 0 };
    const him = { poor: { ...LANE, ...LOWERS.lane } };
    const alone = comes(level, comes(level, up, past, "standing", { poor: HOUSE }).state, far, "standing", him);
    expect(alone.happened).toEqual(["he-lets-it-down-alone"]);
    expect([rail(alone.state), alone.state.world.companions!.poor!.stays?.does]).toEqual(["lowered", "lower-rail"]);
    const done = comes(level, alone.state, far, { stays: 5 }, him).state;
    expect([rail(done), done.world.companions!.poor!.doing, done.world.facts.crossed]).toEqual(["low-marked", "following", true]);
  });

  it.each([
    ["on the very spot where he is to do it from", LOWERS.lane],
    ["right beside it", { x: LOWERS.lane.x - 0.3, z: LOWERS.lane.z + 0.3 }],
    ["under it", { x: FENCE, z: -0.2 }],
    ["close by the fence, in nobody's way", { x: FENCE - 0.35, z: -3 }],
  ])("is let down behind him with her %s, from where she steps back onto the lane if she has to", (_, { x, z }) => {
    for (const comes of [0.1, 1]) {
      // She is through, and back on that spot before he is, or just as he comes.
      const play = plays(at("the-rail-is-up"), here([FENCE - 1, 0.8]));
      play.runs(comes);
      play.o.feet = { x, y: 0, z };
      play.runs(3, () => play.rail() === "low-marked");
      expect(play.happened.map((h) => h.id), `after ${comes} s`).toEqual(["she-is-through", "he-lets-it-down"]);
      const him = walker(play.o, "poor");
      expect(Math.hypot(him.x - LOWERS.lane.x, him.z - LOWERS.lane.z), `after ${comes} s`).toBeLessThan(0.15);
      expect(play.o.feet.x, `after ${comes} s`).toBeLessThan(FENCE - 0.3);
    }
  });

  it("has come down behind the guests once they are in, also for whoever left while he was still to let it down himself", () => {
    const now = at("the-guests-come");
    expect([rail(now), place(now, "rich")]).toEqual(["slipped", expect.objectContaining(HE_WAITS)]);
    // As it was saved before he came in within the staged moment.
    const { yaw: _, ...before } = LOWERS.house;
    const { facts, objects, companions } = now.world;
    const then: LevelState = { ...now, world: { ...now.world, facts: { ...facts, "he-is-in": null }, objects: { ...objects, rail: { ...objects.rail!, state: "high" } }, companions: { ...companions, rich: { doing: "waiting", place: { location: "poor-yard", ...before } } } } };
    const kin = (x: number) => ({ rich: { ...HOUSE, ...before }, kinsman: { ...HOUSE, x }, kinswoman: { ...HOUSE, x: x + 1 } });
    const step = here(STANDS.onTheStep);
    expect(rail(comes(level, then, step, { stays: 9 }, kin(FENCE + 0.4)).state)).toBe("high");
    const done = comes(level, then, step, "standing", kin(FENCE + 3)).state;
    expect([rail(done), place(done, "rich")!.x, done.world.facts["he-is-in"]]).toEqual(["slipped", HE_WAITS.x, true]);
  });

  it("doesn't come down on her", () => {
    const propped = does(level, home, "lift-the-rail", HOUSE);
    const under: Place = { location: "poor-yard", x: FENCE, z: 0 };
    expect(rail(comes(level, propped, under, { stays: 9 }).state)).toBe("high");
    expect(rail(comes(level, propped, GAP, { stays: 9 }).state)).toBe("slipped");
  });

  it("rocks out of its notch again when nobody has to get through", () => {
    const idle = does(level, at("he-is-through"), "lift-the-rail", HOUSE);
    expect(rail(idle)).toBe("high");
    expect(rail(comes(level, idle, HOUSE, { stays: 5 }).state)).toBe("high");
    expect(rail(comes(level, idle, HOUSE, { stays: 7 }).state)).toBe("slipped");
    // And as often as she lifts it.
    expect(rail(comes(level, does(level, comes(level, idle, HOUSE, { stays: 7 }).state, "lift-the-rail", HOUSE), HOUSE, { stays: 7 }).state)).toBe("slipped");
  });

  it("is as it was, and can still be lifted, after she has left and come back with him before it", () => {
    const back = resumed(level, home);
    expect(offered(level, back, HOUSE)).toBe("lift-the-rail");
    expect(rail(does(level, back, "lift-the-rail", HOUSE))).toBe("high");
  });

  it("isn't hers to lift with something in her hands, from either side", () => {
    for (const from of [home, at("enough"), at("the-choice")])
      for (const spot of [HOUSE, LANE, GAP]) {
        const low: LevelState = { ...from, world: { ...from.world, objects: { ...from.world.objects, rail: { ...from.world.objects.rail!, state: "low" } } } };
        expect(offered(level, low, spot) ?? "nothing", `${spot.x}, ${spot.z}, ${JSON.stringify(from.world.solved)}`).toMatch(/rail/);
        const carries: LevelState = { ...low, world: { ...low.world, carrying: "bowl" } };
        expect(offered(level, carries, spot) ?? "").not.toMatch(/rail/);
      }
  });

  it("is offered from wherever she can stand by it, on the side that she stands on", () => {
    const early = comes(level, at("the-door-is-open"), here([-2, 1])).state;
    const ahead = comes(level, early, here([-14, 0.4])).state;
    // On the lane, in the gap and in the yard, once it is hers to lift with him and once by herself.
    for (const [state, onTheLane, inTheYard] of [[ahead, /^lift-it-from-the-lane/, /^lift-it-together/], [home, /^try-the-rail/, /^lift-the-rail$/], [at("enough"), /^try-the-rail/, /^lift-the-rail-for-them$/]] as const)
      for (let z = 0.1; z <= THE_GAP.middle + 0.05; z += 0.12)
        for (const x of [-0.75, -0.6, -0.45, -0.3, -0.15, -0.02, 0.02, 0.15, 0.3]) {
          // Not where the rail, the post or the stump is.
          if (z < THE_GAP.from + 0.19 && x > -0.35) continue;
          expect(offered(level, state, here([FENCE + x, z])) ?? "nothing", `${(FENCE + x).toFixed(2)}, ${z.toFixed(2)}`).toMatch(x < 0 ? onTheLane : inTheYard);
        }
  });

  it("holds nobody by its pin either, with him waiting there: whoever pushes on is off, or by pushing a little to one side", () => {
    for (const x of [-0.7, -0.5, -0.36])
      for (const z of [-0.8, -0.55, -0.3, -0.2]) {
        // To the right, down and to the right, down, and on round, as it is seen from above.
        const held = Array.from({ length: 16 }, (_, i) => {
          const [c, n] = [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)];
          const o = { ...outing(level, "by-the-fire", 852 / 393, home), feet: { x: FENCE + x, y: 0, z } };
          const off = () => Math.hypot(o.feet.x - FENCE - x, o.feet.z - z) >= 0.8;
          while (o.t < 3 && !off()) pushes(o, (0.774 * c + 0.633 * n) * WALK(), (-0.633 * c + 0.774 * n) * WALK());
          return !off();
        });
        // Only squarely onto the post, or onto what keeps her off the rail.
        expect(held.flatMap((h, i) => (h && held[(i + 1) % 16] ? [i * 22.5] : [])), `from ${x}, ${z}`).toEqual([]);
        expect(held.filter(Boolean).length, `from ${x}, ${z}`).toBeLessThanOrEqual(2);
        // Nor by the keys: up, down, left, right and between them, but for the post.
        expect(held.flatMap((h, i) => (h && i % 2 === 0 && i !== 0 ? [i * 22.5] : [])), `from ${x}, ${z}`).toEqual([]);
      }
  });

  it("holds nobody who comes along the lane and pushes on: she goes through the gap by it, or under it", () => {
    // Right and down on the keyboard, and as a thumb has it, more to the right or more down. Seen from above that is about along the lane, and she comes from the middle of it or a step to either side.
    for (const down of [35, 45, 55])
      for (let z = -0.4; z <= 0.8; z += 0.3) {
        const [c, n] = [Math.cos((down * Math.PI) / 180), Math.sin((down * Math.PI) / 180)];
        const [x, along] = [0.774 * c + 0.633 * n, -0.633 * c + 0.774 * n];
        const o = { ...outing(level, "by-the-fire", 852 / 393, home), feet: { x: FENCE - 1.8, y: 0, z } };
        o.company = { ...o.company, walkers: [] };
        while (o.t < 8 && o.feet.x < FENCE + 0.6) pushes(o, x * WALK(), along * WALK());
        expect(o.feet.x, `pushing ${down} degrees down from ${z.toFixed(1)}, she is at ${o.feet.x.toFixed(2)}, ${o.feet.z.toFixed(2)}`).toBeGreaterThan(FENCE + 0.5);
      }
  });
});
