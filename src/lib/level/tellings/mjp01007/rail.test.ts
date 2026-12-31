// The rail by the level's rules: who can lift it from where, for whom, and that it falls on nobody.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01007.level";
import { comes, does, offered, resumed } from "../../playTesting";
import { STANDS, through } from "./through";
import { FENCE } from "./way";
import { BEFORE_THE_RAIL, THROUGH } from "./yard";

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
    const through = comes(level, propped, HOUSE).state;
    expect([rail(through), through.world.solved.includes("rail-home")]).toEqual(["low-marked", true]);
  });

  it("doesn't come down on her", () => {
    const propped = does(level, home, "lift-the-rail", HOUSE);
    const under: Place = { location: "poor-yard", x: FENCE, z: 0 };
    expect(rail(comes(level, propped, under).state)).toBe("high");
    expect(rail(comes(level, propped, GAP).state)).toBe("low-marked");
  });

  it("rocks out of its notch again when nobody has to get through", () => {
    const idle = does(level, at("he-is-through"), "lift-the-rail", HOUSE);
    expect(rail(idle)).toBe("high");
    expect(rail(comes(level, idle, HOUSE, { stays: 5 }).state)).toBe("high");
    expect(rail(comes(level, idle, HOUSE, { stays: 7 }).state)).toBe("low-marked");
  });

  it("is as it was, and can still be lifted, after she has left and come back with him before it", () => {
    const back = resumed(level, home);
    expect(offered(level, back, HOUSE)).toBe("lift-the-rail");
    expect(rail(does(level, back, "lift-the-rail", HOUSE))).toBe("high");
  });
});
