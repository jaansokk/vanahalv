// The room by the level's rules: what she can choose at the keyhole, what comes of the finger, the oven
// and the gold, in order and out of it. And that everyone gets to where each staged moment has them go.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01100.level";
import { elliParts, nearest } from "../../bodies";
import { companyParts, gather, stepCompany, type Company } from "../../companions";
import { actOut, goTo, outing, WALK } from "../../companionsTesting";
import { comes, does, offered, resumed, together } from "../../playTesting";
import { worldTerrain } from "../../reach";
import { body } from "../../../traversal/body";
import { roomFor } from "../../../traversal/terrain";
import { walkable } from "../../walking";
import { beforeSeat, stepSeated, UPRIGHT, wayToSeat } from "../../sitting";
import { arrivalAt, arrive, commitStaged, interact, type Staged } from "../../state";
import { SHE_LIES_FOR } from "./room";
import { STANDS, through } from "./through";
import { by } from "./way";

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
const here = ([x, z]: readonly [number, number]): Place => ({ location: "room", x, z });
const [HAT, PLATE, DOOR, OVEN, WOOD, HANDLE, STICK, LOW] = [STANDS.byTheHat, STANDS.byThePlate, STANDS.atTheDoor, STANDS.byTheOven, STANDS.byTheWood, STANDS.byTheHandle, STANDS.byTheStick, STANDS.byTheLowDoor].map(here) as [Place, Place, Place, Place, Place, Place, Place, Place];
const SEAT = level.moments!.find((m) => m.id === "they-empty-the-bowl")!.beats.find((b) => b.elli?.sit)!.elli!.sit!;
const STOOL = { location: "room", ...beforeSeat(SEAT) };
/** A spot this far from the table's middle. */
const spotAt = (x: number, z: number) => [by(0.25 + x, 0).x, by(0, 1.1 + z).z] as const;
const everywhere = [HAT, PLATE, DOOR, OVEN, WOOD, HANDLE, STICK, LOW, STOOL];

/** The moment that doing `id` at `where` stages. */
function stages(s: LevelState, id: string, where: Place): Staged {
  const staged = interact(level, s, id, where, undefined, together(s, where)).events.find((e) => e.kind === "staged");
  if (!staged) throw new Error(`${id} stages nothing`);
  return staged.staged;
}

/** The boy gives his finger, and all that comes of it. */
const gives = (s: LevelState): LevelState => comes(level, does(level, s, "give-the-finger", DOOR), DOOR).state;

describe("what is held out to her", () => {
  const first = at("the-bowl-is-empty");
  const second = does(level, at("the-twig-is-shown"), "eat-the-bird", STOOL);

  it("is asked for only once they have eaten", () => {
    expect(everywhere.map((p) => offered(level, at("in-the-house"), p)).filter((id) => id !== null && id !== "empty-the-bowl" && id !== "eat-the-wall")).toEqual([]);
  });

  it("is offered all round the table, from its far side and the oven's too, and the finger right at the door", () => {
    // A step off each side of it, and where she has sat.
    const round = [...[-0.6, 0, 0.6].flatMap((x) => [here(spotAt(x, 0.9)), here(spotAt(x, -0.75))]), here(spotAt(1.1, 0)), here(spotAt(1.1, 0.35)), STOOL, HAT, PLATE];
    expect(round.map((p) => [offered(level, first, p), offered(level, second, p)])).toEqual(round.map(() => ["give-the-twig", "give-the-bone"]));
    expect([offered(level, first, DOOR), offered(level, second, DOOR)]).toEqual(["give-the-finger", "give-the-finger"]);
  });

  it("never turns from the one into the other at one small step", () => {
    for (const [s, right] of [[first, "give-the-twig"], [second, "give-the-bone"]] as const) {
      const [table, door]: [Place[], Place[]] = [[], []];
      for (let x = -0.9; x <= 2.3; x += 0.1) for (let z = 0; z <= 2.6; z += 0.1) {
        const p = here([by(x, z).x, by(x, z).z]);
        const id = offered(level, s, p);
        if (id === right) table.push(p);
        if (id === "give-the-finger") door.push(p);
      }
      expect(Math.min(...door.flatMap((a) => table.map((b) => Math.hypot(a.x - b.x, a.z - b.z))))).toBeGreaterThan(0.15);
    }
  });

  it("is what the boy looks at from his finger, for as long as it is hers to choose", () => {
    const boy = (s: LevelState) => s.world.companions!.boy!.stays;
    expect([boy(first)?.does, boy(second)?.does]).toEqual(["finger-or-hat", "finger-or-plate"]);
    expect(boy(resumed(level, first))).toEqual(boy(first));
    // Seated all the while, and no longer at it once she has chosen.
    expect(boy(first)?.sit).toEqual(boy(at("the-twig-is-shown"))?.sit);
    expect([boy(at("in-the-house"))?.does, boy(at("the-twig-is-shown"))?.does, boy(at("the-bone-is-shown"))?.does]).toEqual([undefined, undefined, undefined]);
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
    let s = gives(before);
    expect(s.world).toEqual(before.world);
    expect(s.checkpoint).toBe("at-the-table");
    // The next time it is shown from the peel on, also after a break.
    s = resumed(level, s);
    expect(stages(s, "give-the-finger", DOOR).moment).toBe(`he-is-lost-again-${what}`);
    s = gives(gives(s));
    expect(s.world).toEqual(before.world);
    expect(does(level, s, right, where).world.solved.length).toBe(before.world.solved.length + 1);
  });

  it("shows all of what the finger brings on once at each dish", () => {
    const wiser = does(level, does(level, gives(first), "give-the-twig", HAT), "eat-the-bird", STOOL);
    expect(stages(wiser, "give-the-finger", DOOR).moment).toBe("finger-given-bone");
  });

  it("has the boy lie down on the peel every time, and sooner once it has been shown", () => {
    const beats = (id: string) => level.moments!.find((m) => m.id === id)!.beats;
    const until = (id: string) => beats(id).slice(0, beats(id).findIndex((b) => b.does?.boy === "lie")).reduce((sum, b) => sum + b.seconds, 0);
    for (const what of ["twig", "bone"]) {
      // They are indoors for a while before that, with the walls gone from before them.
      expect(until(`he-is-lost-${what}`)).toBeGreaterThan(3);
      expect(until(`he-is-lost-again-${what}`)).toBeLessThan(until(`he-is-lost-${what}`));
      for (const id of [`he-is-lost-${what}`, `he-is-lost-again-${what}`]) expect(beats(id).find((b) => b.does?.boy === "lie")!.seconds).toBeGreaterThan(3);
    }
  });

  const lying = comes(level, does(level, at("the-witch-is-in"), "put-wood-in-the-oven", WOOD), WOOD).state;
  it.each([["he-is-lost-twig", first], ["he-is-lost-bone", second], ["he-is-lost-again-twig", first], ["he-is-lost-again-bone", second], ["she-gets-up", lying]] as const)("has him on top of the peel as he lies there, in its middle: %s", (id, before) => {
    const s = id === "she-gets-up" ? lying : id.includes("again") ? gives(before) : does(level, before, "give-the-finger", DOOR);
    const { beats } = level.moments!.find((m) => m.id === id)!;
    const lay: { y: number; off: number }[] = [];
    actOut(level, s, gather(level, s, DOOR, s.checkpoint), id, DOOR, 1 / 60, (company, staging) => {
      if (beats[staging.beat]?.does?.boy !== "lie") return;
      const boy = company.walkers.find((w) => w.id === "boy")!;
      lay.push({ y: boy.y, off: Math.hypot(boy.x - by(0.12, 2.6).x, boy.z - by(0.12, 2.6).z) });
    });
    expect(lay.length).toBeGreaterThan(20);
    for (const { y, off } of lay) {
      expect(y).toBeGreaterThan(0.25);
      expect(off).toBeLessThan(0.1);
    }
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
    expect(can(inside)).toEqual(new Set(["take-the-basket", "take-the-key", "try-the-low-door"]));
    expect([inside.world.companions!.witch!.doing, inside.world.objects.oven!.state]).toEqual(["away", "shut"]);
  });

  describe("with the witch on the peel", () => {
    const lit = does(level, s, "put-wood-in-the-oven", WOOD);
    const down = comes(level, lit, WOOD).state;

    it("gives them five seconds to take hold of it, wherever she stands, and then it is he who is lost, and they are back before the wood went in", () => {
      for (const where of [WOOD, HANDLE, HAT, DOOR, STOOL]) {
        expect(comes(level, down, where, { stays: SHE_LIES_FOR - 0.1 }).state).toBe(down);
        const late = comes(level, down, where, { stays: SHE_LIES_FOR });
        expect(late.happened).toEqual(["nobody-takes-hold"]);
        expect([late.state.checkpoint, late.state.world]).toEqual(["at-the-table", s.world]);
        // Nothing goes on until she puts the wood in, however long that takes, so nobody is lost over and over.
        for (const now of [late.state, resumed(level, late.state)]) for (const p of [STOOL, WOOD]) expect(comes(level, now, p, { stays: 600 }).happened).toEqual([]);
        const again = comes(level, does(level, late.state, "put-wood-in-the-oven", WOOD), WOOD).state;
        expect(again.world).toEqual(down.world);
        expect(offered(level, again, HANDLE)).toBe("push-the-peel");
      }
    });

    it("doesn't have her get up once they have pushed", () => {
      const inside = does(level, down, "push-the-peel", HANDLE);
      expect(comes(level, inside, WOOD, { stays: 60 }).state).toBe(inside);
    });

    it("can be told from wherever she is as the witch lies down", () => {
      for (const where of [WOOD, OVEN, HANDLE, here(STANDS.beyondTheTable)]) expect(offered(level, down, where)).toBe("push-the-peel");
    });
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

  it("fills her basket once, and then there is no more to do", () => {
    const filled = does(level, at("the-gold-is-open"), "fill-the-basket", here(STANDS.inTheGold));
    expect(filled.world.objects.basket!.state).toBe("gold");
    expect(offered(level, filled, { ...here(STANDS.inTheGold), location: "gold-room" })).toBeNull();
  });

  it("leaves nowhere among its heaps where she stands and can't walk away from", () => {
    const s = at("the-gold-is-open");
    const start = by(-1.4, -2.2);
    const walks = walkable(level, s.world, start, { x: [by(-2.5, 0).x, by(2.5, 0).x], z: [by(0, -3.84).z, by(0, -1.2).z] });
    const near = (p: { x: number; z: number }) => walks.some((w) => Math.hypot(w.x - p.x, w.z - p.z) < 0.15);
    const [t, r] = [worldTerrain(level, s.world), body.radius];
    for (let x = -2.5; x <= 2.5; x += 0.05) for (let z = -3.8; z <= -1.4; z += 0.05) {
      const p = by(x, z);
      const fits = roomFor(t, { x: p.x - r, y: 0.06, z: p.z - r }, { x: p.x + r, y: body.height, z: p.z + r }, new Set());
      if (fits) expect(near(p), `${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(true);
    }
  });

  it("comes before the way out", () => {
    for (const s of [shut, at("the-gold-is-open")]) expect(offered(level, s, DOOR)).not.toBe("open-the-house-door");
    expect(offered(level, at("the-way-out"), DOOR)).toBeNull();
    expect(at("the-way-out").world.objects["house-door"]!.state).toBe("open");
  });
});

describe("the wall from inside", () => {
  it("can be eaten, but not while the witch is in", () => {
    const wall = { location: "room", ...by(2.05, 3.1) };
    expect(["in-the-house", "the-bone-is-shown", "the-witch-is-in", "the-oven-is-shut"].map((name) => offered(level, at(name), wall))).toEqual(["eat-the-wall", "eat-the-wall", null, "eat-the-wall"]);
  });
});

describe("the boy on his stool", () => {
  const first = at("the-bowl-is-empty");
  const second = does(level, at("the-twig-is-shown"), "eat-the-bird", STOOL);
  /** Where he stood before he sat down, and gets up again. */
  const { place, stays } = first.world.companions!.boy! as { place: Place; stays: { sit: { x: number; y: number; z: number } } };

  it("is in Elli's way where he is seen, and not where he stood before he sat down", () => {
    const o = outing(level, "at-the-table", 16 / 9, first);
    for (const [x, z] of [STANDS.beyondTheTable, STANDS.byTheHat]) goTo(o, { x, z }, WALK());
    expect(goTo(o, place, WALK())).toBeLessThan(0.05);
    // On towards him she comes no further than his body lets her.
    expect(goTo(o, stays.sit, WALK())).toBeGreaterThan(0.45);
    expect(o.wrong).toEqual([]);
  });

  it.each([
    ["twig", first, "give-the-twig"],
    ["bone", second, "give-the-bone"],
  ] as const)("gets up for the %s only once Elli has stepped off the ground he gets up on", (_, state, id) => {
    const where = { ...place, y: 0 };
    const now = stages(state, id, where);
    // He sat down while she was elsewhere, and she has come to where he stood since.
    const company = gather(level, state, here(STANDS.beyondTheTable), state.checkpoint);
    expect(company.walkers.find((w) => w.id === "boy")).toMatchObject({ sit: stays.sit, x: place.x, z: place.z });
    let up = 0;
    actOut(level, state, company, now.moment, where, 1 / 60, (c, st, feet) => {
      const boy = c.walkers.find((w) => w.id === "boy")!;
      if (boy.sit) return;
      up++;
      if (st.beat < 3) expect(nearest(elliParts(feet), companyParts(level, c).find((p) => p.id === "boy")!), `beat ${st.beat}`).toBeGreaterThan(-0.02);
    });
    expect(up).toBeGreaterThan(60);
  });

  /** How deep the boy is seen in the table on his way to his stool or from it, at most, with the picture inside: through `staged` in `s`, from `company`, with Elli at `where`, and for some seconds after. */
  const inTheTable = (s: LevelState, staged: Staged, company: Company, where: Place): number => {
    const height = level.companions!.find((c) => c.id === "boy")!.height!;
    const { beats } = level.moments!.find((m) => m.id === staged.moment)!;
    const table = by(0.25, 1.1);
    let [seated, deep, first] = [UPRIGHT, 0, true];
    const see = (c: Company, hidden: boolean) => {
      const boy = c.walkers.find((w) => w.id === "boy");
      if (!boy) return;
      seated = stepSeated(seated, boy, height, stays.sit.y, first ? Infinity : 1 / 60);
      first = false;
      // A body 0.16 m round, and the table 1.3 by 0.75 m.
      const [x, z] = [Math.abs(boy.x + seated.off.x - table.x), Math.abs(boy.z + seated.off.z - table.z)];
      if (!seated.sits && !hidden) deep = Math.max(deep, Math.min(0.65 + 0.16 - x, 0.375 + 0.16 - z));
    };
    // As it is before anything begins: a moment may have him get up at once.
    see(company, false);
    const done = actOut(level, s, company, staged.moment, { ...where, y: 0 }, 1 / 60, (c, st) => {
      const begun = beats.slice(0, st.beat + 1);
      see(c, !!begun.reduce<unknown>((now, b) => (b.away === undefined ? now : b.away), null) || begun.at(-1)!.dark === true);
    });
    const after = commitStaged(level, s, staged).state;
    let c = done.company;
    for (let i = 0; i < 360; i++) see((c = stepCompany(level, c, 1 / 60, { state: after, elli: { feet: done.feet, going: { x: 0, z: 0 }, held: null, ground: true }, others: [], seen: () => true })), false);
    return deep;
  };

  it.each([
    ["the bowl", at("in-the-house"), "empty-the-bowl", [here(STANDS.beyondTheTable), here(STANDS.atTheTable), HAT]],
    ["the twig", first, "give-the-twig", [HAT, PLATE, { ...place }]],
    ["the bird", at("the-twig-is-shown"), "eat-the-bird", [here(STANDS.beyondTheTable), HAT]],
    ["the bone", second, "give-the-bone", [HAT, PLATE, { ...place }]],
    ["the pie", at("the-bone-is-shown"), "eat-the-pie", [here(STANDS.beyondTheTable), PLATE]],
    ["his finger at the first dish", first, "give-the-finger", [DOOR]],
    ["his finger at the second", second, "give-the-finger", [DOOR]],
  ] as const)("goes round the table and never through it, before and after: %s", (_, state, id, spots) => {
    for (const where of spots) {
      const company = gather(level, state, here(STANDS.beyondTheTable), state.checkpoint);
      expect(inTheTable(state, stages(state, id, where), company, where), `from ${where.x}, ${where.z}`).toBeLessThan(0.02);
    }
  });

  it("goes round it as he comes in, wherever he was by the door", () => {
    const torn = at("the-walls-are-torn");
    const where = here(STANDS.inTheRoom);
    for (const p of [by(2.6, 1.6), by(1.9, 1.6), by(1.4, 0.4), by(0.9, 2.5), by(1.2, 3.2)]) {
      const people = { boy: { location: "room", ...p }, "old-woman": torn.world.companions!["old-woman"]!.place! };
      const { staged } = arrive(level, torn, arrivalAt(level, torn, where, true, null, people)!.id, where, people).events.find((e) => e.kind === "staged")!;
      const company = gather(level, torn, { location: "clearing", ...by(3.8, 1.6) }, torn.checkpoint);
      const inside = { ...company, walkers: company.walkers.map((w) => (w.id === "boy" ? { ...w, ...p, y: 0 } : w)) };
      expect(inTheTable(torn, staged, inside, where), `from ${p.x}, ${p.z}`).toBeLessThan(0.02);
    }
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
