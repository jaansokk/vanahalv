// The boy keeps up with Elli wherever she goes: over each place the two walk in by themselves, and
// through every door of the house, which is hardly wider than he is.
import { describe, expect, it } from "vitest";
import type { LevelContext, LevelState } from "@vanahalv/level";
import level from "../mjp01100.level";
import { goTo, outing, stand, strolls, walker, WALK, type Outing } from "../../companionsTesting";
import { STANDS, through } from "./through";
import { by } from "./way";

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
const apart = (o: Outing) => Math.hypot(walker(o, "boy").x - o.feet.x, walker(o, "boy").z - o.feet.z);
const walks = (o: Outing, ...spots: readonly (readonly [number, number])[]) => {
  for (const [x, z] of spots) expect(goTo(o, { x, z }, WALK(), 5)).toBeLessThan(0.3);
};
const spot = (x: number, z: number) => [by(x, z).x, by(x, z).z] as const;
const DOORWAY = [spot(3.8, 1.6), spot(2.2, 1.6)] as const;

describe("the boy, going with Elli", () => {
  it("comes in after her through the front door", () => {
    const o = outing(level, "by-the-house", 1.6, at("the-walls-are-torn"));
    walks(o, ...DOORWAY, STANDS.inTheRoom);
    stand(o, 3);
    expect(walker(o, "boy").x).toBeLessThan(by(2.7, 0).x);
    expect(o.wrong).toEqual([]);
  });

  it("comes with her into the gold room, round the table and out of the house", () => {
    const o = outing(level, "by-the-low-door", 1.6, at("the-way-out"));
    walks(o, STANDS.inTheGold);
    stand(o, 3);
    walks(o, STANDS.byTheLowDoor, STANDS.byTheStick, STANDS.atTheDoor, DOORWAY[1], DOORWAY[0], spot(8, 1.6));
    stand(o, 8);
    expect(apart(o)).toBeLessThan(3);
    expect(o.wrong).toEqual([]);
  });

  it("goes into the gold room by himself, through the low door", () => {
    const o = outing(level, "by-the-low-door", 1.6, at("the-oven-is-shut"));
    walks(o, STANDS.byTheStick);
    stand(o, 2);
    const told = level.arrivals!.find((a) => a.id === "he-goes-in-by-himself")!.act({} as LevelContext).companions!.boy!;
    const open = at("the-gold-is-open");
    o.state = { ...open, world: { ...open.world, companions: { ...open.world.companions, boy: { doing: "waiting", place: told.place } } } };
    stand(o, 6);
    expect(Math.hypot(walker(o, "boy").x - told.place!.x, walker(o, "boy").z - told.place!.z)).toBeLessThan(0.2);
    expect(o.wrong).toEqual([]);
  });

  it("comes out of the gold room by himself, wherever Elli has got to by then", () => {
    const told = (id: string) => level.arrivals!.find((a) => a.id === id)!.act({} as LevelContext).companions!.boy!;
    const open = at("the-gold-is-open");
    const [fills, comes] = [told("he-fills-his-hat"), told("enough-gold")];
    const saying = (boy: typeof fills): LevelState => ({ ...open, world: { ...open.world, companions: { ...open.world.companions, boy: { doing: boy.doing, place: boy.place, stays: boy.stays } } } });
    const o = outing(level, "by-the-low-door", 1.6, saying(fills));
    expect(walker(o, "boy").z).toBeLessThan(by(0, -1.35).z);
    walks(o, STANDS.byTheStick, STANDS.atTheDoor);
    o.state = saying(comes);
    stand(o, 6);
    expect(walker(o, "boy").z).toBeGreaterThan(by(0, -1.05).z);
    expect(o.wrong).toEqual([]);
  });

  it.each([
    // Wide, so few walks through it already lead past much that is in the way.
    ["the wood", "wood", "home-over-the-lake", [1, 8], 3],
    ["the clearing", "clearing", "out-in-the-night", [1, 4, 8], 5],
    ["the room", "room", "the-way-out", [1, 4, 8], 5],
  ] as const)("never stays stuck in %s", { timeout: 120_000 }, (_, place, step, seeds, legs) => {
    const state = at(step);
    const { area } = level.locations.find((l) => l.id === place)!;
    for (const seed of seeds) {
      const o = outing(level, state.checkpoint, 1.6, { ...state });
      expect(strolls(o, area, seed, legs)).toEqual([]);
      expect(o.wrong).toEqual([]);
    }
  });
});
