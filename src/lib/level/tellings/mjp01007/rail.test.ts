// The rail by the level's rules: who can lift it from where, for whom, and that it falls on nobody.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01007.level";
import { comes, does, offered, resumed } from "../../playTesting";
import { STANDS, through } from "./through";
import { FENCE, HE_WAITS } from "./way";
import { BEFORE_THE_RAIL, LOWERS, THROUGH } from "./yard";

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
const here = ([x, z]: readonly [number, number]): Place => ({ location: "poor-yard", x, z });
const [HOUSE, LANE, GAP] = [here(STANDS.houseSide), here(STANDS.laneSide), here(STANDS.gap)];
const rail = (s: LevelState) => s.world.objects.rail!.state;
const place = (s: LevelState, id: string) => s.world.companions![id]!.place;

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
    const up = does(level, ahead, "lift-it-from-the-lane", LANE);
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
});
