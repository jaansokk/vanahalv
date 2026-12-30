// Elli's basket while they are in the house: set down as she sits down to eat, taken up again once the
// witch is in the oven, and needed for the gold, without which she doesn't leave. So whatever she does
// and leaves undone in there, she is never outside without it.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "../../contract";
import { basketNow } from "../../onArm";
import { applyOutcome } from "../../state";
import { after, comes, does, offered, resumed } from "../../playTesting";
import level from "../mjp01100.level";
import { STANDS, through } from "./through";
import { by, SEAM } from "./way";

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
const inside = ([x, z]: readonly [number, number]): Place => ({ location: "room", x, y: 0, z });
const [TABLE, BY_IT, DOOR, GOLD] = [inside(STANDS.atTheTable), inside(STANDS.byTheBasket), inside(STANDS.atTheDoor), { ...inside(STANDS.inTheGold), location: "gold-room" }];
const basket = ({ world }: LevelState) => world.objects.basket! as { state: string; place: Place };
const holds = (state: LevelState) => basketNow(level, state.world) !== null;

/** `state`, with her basket heaped full, as after some picking. */
const heaped = (state: LevelState): LevelState => after(level, applyOutcome(level, state, { objects: { basket: { state: "full" } } }, null, "before"));

describe("her basket in the house", () => {
  it.each([["half full", "half-full", at("in-the-house")], ["full", "full", heaped(at("in-the-house"))]])("is set down %s on the table as she sits down to eat, and stays there with its berries, also after a mistake or a break", (_, held, start) => {
    expect(basket(start).state).toBe(held);
    let s = does(level, start, "empty-the-bowl", TABLE);
    const down = basket(s);
    expect(down).toMatchObject({ state: `${held}-down`, place: { location: "room", y: 0.75 } });
    s = gives(resumed(level, s));
    expect(basket(s)).toEqual(down);
    s = does(level, does(level, s, "give-the-twig", inside(STANDS.byTheHat)), "eat-the-bird", TABLE);
    s = does(level, gives(s), "give-the-bone", inside(STANDS.byThePlate));
    s = comes(level, does(level, s, "eat-the-pie", TABLE), inside(STANDS.beyondTheTable)).state;
    s = comes(level, does(level, resumed(level, s), "put-wood-in-the-oven", inside(STANDS.byTheWood)), inside(STANDS.byTheHandle)).state;
    expect(basket(s)).toEqual(down);
    expect(basket(resumed(level, does(level, s, "push-the-peel", inside(STANDS.byTheHandle))))).toEqual(down);
  });

  it("is hers to take once the witch is in the oven, not before, and hangs from her arm as it did", () => {
    for (const name of ["the-bowl-is-empty", "the-twig-is-shown", "the-bone-is-shown", "the-witch-is-in"]) expect(offered(level, at(name), BY_IT), name).not.toBe("take-the-basket");
    const taken = does(level, at("the-oven-is-shut"), "take-the-basket", BY_IT);
    expect(basket(taken).state).toBe(basket(at("in-the-house")).state);
    expect(offered(level, taken, BY_IT)).not.toBe("take-the-basket");
  });

  it("is what she gets the gold in: without it she only lifts some and lets it go, and the front door has nothing for her", () => {
    const open = at("the-gold-is-open");
    let s = without(open);
    for (const times of [1, 2]) {
      s = comes(level, does(level, s, "scoop-gold", GOLD), GOLD).state;
      expect([s.world.facts.scooped, s.world.solved]).toEqual([times, open.world.solved]);
    }
    expect(basket(s)).toEqual(basket(without(open)));
    expect(offered(level, s, DOOR)).not.toBe("open-the-house-door");
    // She looks round to it, and is offered it anywhere on the way from the one door to the other.
    expect(level.moments!.find((m) => m.id === "nothing-to-put-it-in")!.beats.at(-1)!.elli!.face).toMatchObject({ x: basket(s).place.x, z: basket(s).place.z });
    expect([-0.2, 0.2, 0.6, 1, 1.4].map((x) => offered(level, s, inside([by(x, 0).x, by(0, 0.05 + 0.35 * x).z])))).toContain("take-the-basket");
    // She goes back for it.
    s = does(level, s, "take-the-basket", BY_IT);
    s = does(level, comes(level, s, GOLD).state, "fill-the-basket", GOLD);
    expect(basket(s).state).toBe("gold");
    expect(basket(does(level, resumed(level, s), "open-the-house-door", DOOR)).state).toBe("gold");
    // And as often as she likes.
    expect(offered(level, s, GOLD)).toBe("fill-the-basket");
  });
});

/** The boy gives his finger, and all that comes of it. */
const gives = (s: LevelState): LevelState => comes(level, does(level, s, "give-the-finger", DOOR), DOOR).state;

/** `state` as it would be had she left her basket where it stood when the oven was shut. */
function without(state: LevelState): LevelState {
  const { basket: stood } = at("the-oven-is-shut").world.objects;
  return { ...state, world: { ...state.world, objects: { ...state.world.objects, basket: stood! } } };
}

describe("whatever she does in the house", () => {
  const OUT: readonly Place[] = [
    { location: "clearing", x: STANDS.atTheWall[0], y: 0, z: STANDS.atTheWall[1] },
    { location: "clearing", x: SEAM.farBank - 3, y: 0, z: 0 },
  ];
  const ROOM = Object.entries(STANDS).filter(([name]) => name !== "atTheWall" && name !== "inTheGold").map(([, s]) => inside(s));

  it("is on her arm in every state she can be outside in", () => {
    // Every state there is from her coming in, by all she can be offered wherever she may stand, and by breaks and mistakes. What only counts, how often she has bitten or scooped, is left out.
    const key = ({ world, checkpoint, kept }: LevelState) => {
      const { key: has } = world.facts;
      return JSON.stringify([has, world.objects, world.solved, world.companions, world.arrived, checkpoint, Object.keys(kept.attempts).sort()]);
    };
    const seen = new Map<string, LevelState>();
    const next: LevelState[] = [at("in-the-house"), heaped(at("in-the-house"))];
    const [doors, withoutIt] = [new Set<string>(), new Set<string>()];
    while (next.length > 0) {
      const s = next.pop()!;
      const id = key(s);
      if (seen.has(id)) continue;
      seen.set(id, s);
      if (seen.size > 4000) throw new Error("there is no end to them");
      const open = (what: string) => s.world.objects[what]!.state === "open";
      if (open("house-door")) doors.add(basket(s).state);
      if (!holds(s)) withoutIt.add(basket(s).state);
      // Out is where she gets only through the open door.
      const places = [...ROOM, ...(open("low-door") ? [GOLD] : []), ...(open("house-door") ? OUT : [])];
      for (const place of places) {
        const came = comes(level, s, place).state;
        if (OUT.includes(place)) expect(holds(came), `outside with it ${basket(came).state}`).toBe(true);
        next.push(came);
        const what = offered(level, came, place);
        // What goes on by itself does so where she stands.
        if (what !== null) next.push(comes(level, does(level, came, what, place), place).state);
      }
      next.push(resumed(level, s));
    }
    // She got everywhere, with it and without.
    expect([...withoutIt].sort()).toEqual(["full-down", "half-full-down"]);
    expect([...doors]).toEqual(["gold"]);
    expect(seen.size).toBeGreaterThan(50);
  });
});
