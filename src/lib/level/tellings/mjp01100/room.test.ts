// The room by the level's rules: what she can choose at the keyhole, what comes of the finger, the oven
// and the gold, in order and out of it. And that everyone gets to where each staged moment has them go.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01100.level";
import { gather } from "../../companions";
import { actOut } from "../../companionsTesting";
import { lengthOf } from "../../moments";
import { does, offered, resumed, together } from "../../playTesting";
import { beforeSeat, wayToSeat } from "../../sitting";
import { arrivalAt, arrive, commitStaged, interact, type Staged } from "../../state";
import { STANDS, through } from "./through";
import { by } from "./way";

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
const here = ([x, z]: readonly [number, number]): Place => ({ location: "room", x, z });
const [HAT, PLATE, DOOR, OVEN, WOOD, HANDLE, STICK, LOW] = [STANDS.byTheHat, STANDS.byThePlate, STANDS.atTheDoor, STANDS.byTheOven, STANDS.byTheWood, STANDS.byTheHandle, STANDS.byTheStick, STANDS.byTheLowDoor].map(here) as [Place, Place, Place, Place, Place, Place, Place, Place];
const SEAT = level.moments!.find((m) => m.id === "they-empty-the-bowl")!.beats.find((b) => b.elli?.sit)!.elli!.sit!;
const STOOL = { location: "room", ...beforeSeat(SEAT) };
const everywhere = [HAT, PLATE, DOOR, OVEN, WOOD, HANDLE, STICK, LOW, STOOL];

/** The moment that doing `id` at `where` stages. */
function stages(s: LevelState, id: string, where: Place): Staged {
  const staged = interact(level, s, id, where, undefined, together(s, where)).events.find((e) => e.kind === "staged");
  if (!staged) throw new Error(`${id} stages nothing`);
  return staged.staged;
}

describe("what is held out to her", () => {
  const first = at("the-bowl-is-empty");
  const second = does(level, at("the-twig-is-shown"), "eat-the-bird", STOOL);

  it("is asked for only once they have eaten", () => {
    expect(everywhere.map((p) => offered(level, at("in-the-house"), p)).filter((id) => id !== null && id !== "empty-the-bowl" && id !== "eat-the-wall")).toEqual([]);
  });

  it("is the player's to choose: nothing is offered where she has sat", () => {
    expect([offered(level, first, STOOL), offered(level, first, HAT), offered(level, first, DOOR)]).toEqual([null, "give-the-twig", "give-the-finger"]);
    expect([offered(level, second, STOOL), offered(level, second, PLATE), offered(level, second, DOOR)]).toEqual([null, "give-the-bone", "give-the-finger"]);
  });

  it("is offered all along the table's near side, however she comes to it", () => {
    const alongside = [-0.65, -0.45, -0.25, 0, 0.25, 0.5].map((x) => ({ location: "room", ...by(0.25 + x, 1.1 + 0.62) }));
    expect(alongside.map((p) => [offered(level, first, p), offered(level, second, p)])).toEqual(alongside.map(() => ["give-the-twig", "give-the-bone"]));
  });

  it.each([
    ["twig", first, "give-the-twig", HAT],
    ["bone", second, "give-the-bone", PLATE],
  ] as const)("puts them back at the table after the finger, and she can still hold out the %s", (what, before, right, where) => {
    expect(stages(before, "give-the-finger", DOOR).moment).toBe(`finger-given-${what}`);
    let s = does(level, before, "give-the-finger", DOOR);
    expect(s.world).toEqual(before.world);
    expect(s.checkpoint).toBe("at-the-table");
    // The next time only its end is shown, also after a break.
    s = resumed(level, s);
    expect(stages(s, "give-the-finger", DOOR).moment).toBe(`only-the-hat-${what}`);
    s = does(level, does(level, s, "give-the-finger", DOOR), "give-the-finger", DOOR);
    expect(s.world).toEqual(before.world);
    expect(does(level, s, right, where).world.solved.length).toBe(before.world.solved.length + 1);
  });

  it("shows the finger's end much sooner the second time", () => {
    const seconds = (id: string) => lengthOf(level.moments!.find((m) => m.id === id)!);
    for (const what of ["twig", "bone"]) expect(seconds(`only-the-hat-${what}`)).toBeLessThan(seconds(`finger-given-${what}`) / 2);
  });
});

describe("the oven", () => {
  const s = at("the-witch-is-in");

  it("takes the wood and then the push, and nothing before its time", () => {
    const can = (now: LevelState) => new Set(everywhere.map((p) => offered(level, now, p)).filter((id) => id !== null && id !== "eat-the-wall"));
    expect(can(s)).toEqual(new Set(["put-wood-in-the-oven"]));
    const lit = does(level, s, "put-wood-in-the-oven", WOOD);
    const lying = arrive(level, lit, arrivalAt(level, lit, WOOD, true, null, together(lit, WOOD))!.id, WOOD, together(lit, WOOD));
    const staged = lying.events.find((e) => e.kind === "staged")!.staged;
    const down = commitStaged(level, lying.state, staged).state;
    expect(can(down)).toEqual(new Set(["push-the-peel"]));
    const inside = does(level, down, "push-the-peel", HANDLE);
    expect(can(inside)).toEqual(new Set(["take-the-key", "try-the-low-door"]));
    expect([inside.world.companions!.witch!.doing, inside.world.objects.oven!.state]).toEqual(["away", "shut"]);
  });

  it("has Elli out of the peel's way as she puts the wood in", () => {
    const { x } = by(0.35, 0);
    for (let dx = -0.6; dx <= 2; dx += 0.2) expect(offered(level, s, here([x + dx, by(0, 2.6).z]))).not.toBe("put-wood-in-the-oven");
  });
});

describe("the gold", () => {
  const shut = at("the-oven-is-shut");

  it("is behind a door that gives only to the key", () => {
    const tried = does(level, shut, "try-the-low-door", LOW);
    expect([tried.world.objects["low-door"]!.state, tried.world.solved]).toEqual(["shut", shut.world.solved]);
    const keyed = does(level, tried, "take-the-key", STICK);
    expect(does(level, keyed, "open-the-low-door", LOW).world.objects["low-door"]!.state).toBe("open");
  });

  it("comes before the way out", () => {
    for (const s of [shut, at("the-gold-is-open")]) expect(offered(level, s, DOOR)).toBeNull();
    expect(offered(level, at("the-way-out"), DOOR)).toBeNull();
    expect(at("the-way-out").world.objects["house-door"]!.state).toBe("open");
  });
});

describe("each moment in the room", () => {
  const eaten = does(level, at("the-twig-is-shown"), "eat-the-bird", STOOL);
  const lit = does(level, at("the-witch-is-in"), "put-wood-in-the-oven", WOOD);
  const comesTo = (s: LevelState, where: Place): Staged => {
    const people = together(s, where);
    return arrive(level, s, arrivalAt(level, s, where, true, null, people)!.id, where, people).events.find((e) => e.kind === "staged")!.staged;
  };
  const cases: readonly (readonly [string, LevelState, Place, () => Staged])[] = [
    ["the bowl", at("in-the-house"), here(STANDS.beyondTheTable), () => stages(at("in-the-house"), "empty-the-bowl", here(STANDS.beyondTheTable))],
    ["the twig", at("the-bowl-is-empty"), HAT, () => stages(at("the-bowl-is-empty"), "give-the-twig", HAT)],
    ["the bird", at("the-twig-is-shown"), here(STANDS.beyondTheTable), () => stages(at("the-twig-is-shown"), "eat-the-bird", here(STANDS.beyondTheTable))],
    ["the bone", eaten, PLATE, () => stages(eaten, "give-the-bone", PLATE)],
    ["the pie", at("the-bone-is-shown"), PLATE, () => stages(at("the-bone-is-shown"), "eat-the-pie", PLATE)],
    ["the wood", at("the-witch-is-in"), WOOD, () => stages(at("the-witch-is-in"), "put-wood-in-the-oven", WOOD)],
    ["how she lies down", lit, WOOD, () => comesTo(lit, WOOD)],
  ];

  it.each(cases)("has everyone get to where it leaves them: %s", (_, state, where, staged) => {
    const now = staged();
    const { company } = actOut(level, state, gather(level, state, where, state.checkpoint), now.moment, where);
    const left = commitStaged(level, state, now).state.world.companions!;
    for (const w of company.walkers) {
      const place = left[w.id]?.doing === "waiting" ? left[w.id]!.place! : null;
      if (place) expect([w.id, Math.hypot(w.x - place.x, w.z - place.z) < 0.6]).toEqual([w.id, true]);
    }
  });

  it("has a way to her stool from wherever she stands", () => {
    for (const p of [HAT, PLATE, DOOR, OVEN, WOOD, HANDLE, here(STANDS.beyondTheTable)]) expect(wayToSeat(level, at("in-the-house"), { ...p, y: 0 }, SEAT, []).length).toBeGreaterThan(0);
  });
});
