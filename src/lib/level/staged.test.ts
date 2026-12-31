// What a staged moment does beyond the spot Elli stands on: the picture leaves her, as for the outside
// of a house she is in, and comes back; things glide with whoever is on them; and a companion stays
// seated, or lying, after the moment for as long as the world says, through play, a save and a restore.
import { describe, expect, it } from "vitest";
import { gather, stepCompany, type Company, type Walker } from "./companions";
import { actOut, FIVE, goTo, outing, started, WALK, walker, walkLevel } from "./companionsTesting";
import type { BeatDef, LevelModule, LevelState, ObjectDef, Outcome, PassageDef, Place, SeatDef } from "./contract";
import { awayIn, carriedIn, darkIn, glidersOf, glidingIn, quoteIn, type Staging } from "./moments";
import { loadLevel } from "./registry";
import { applyOutcome, restoreSave, snapshot } from "./state";
import { awayPose, cuts, hiddenIn, shotAt, shotAway, shotPose } from "./turns";
import { checkQuotes, TOO_SOON, validateLevel } from "./validate";

const RAFT: ObjectDef = { id: "raft", name: "t", location: "yard", at: { x: 2, z: 5 }, boxes: [{ at: [0, 0.05, 0], size: [2, 0.1, 2] }] };
const BENCH: SeatDef = { x: 3, y: 0.45, z: -4, yaw: 0 };
const level = (beats: BeatDef[], extra: Partial<LevelModule> = {}) => walkLevel({ objects: [RAFT], moments: [{ id: "it", beats }], ...extra });
const at = (beat: number, seconds: number): Staging => ({ moment: "it", beat, at: seconds, ran: 0 });
const here: Place = { location: "yard", x: 0, z: 0 };
const step = (m: LevelModule, s: LevelState, o: Outcome) => applyOutcome(m, s, o, here, "test");
const codes = (m: LevelModule) => {
  const v = validateLevel(m);
  return v.ok ? [] : v.problems.map((p) => [p.code, p.path]);
};

describe("a picture that leaves Elli", () => {
  const green = { at: { x: 50, y: 1.1, z: 2 }, location: "green", distance: 0.4 };
  const m = level([{ seconds: 1 }, { seconds: 1, away: green }, { seconds: 1 }, { seconds: 1, away: null }]);

  it("stays away from the beat that sends it until one brings it back", () => {
    expect([0, 1, 2, 3].map((beat) => awayIn(m, at(beat, 0)))).toEqual([null, green, green, null]);
    expect(awayIn(m, null)).toBeNull();
  });

  it("looks at the spot itself, from as near as it asks, at the view's own angle", () => {
    const near = awayPose(m, green);
    const far = awayPose(m, { ...green, distance: 1 });
    for (const pose of [near, far]) for (const k of ["x", "y", "z"] as const) expect(pose.target[k]).toBeCloseTo(green.at[k], 9);
    for (const k of ["x", "y", "z"] as const) expect(near.position[k] - near.target[k]).toBeCloseTo(0.4 * (far.position[k] - far.target[k]), 9);
  });

  it("shows what stands there as it is seen from there, and not from where she is", () => {
    // A roof hidden from the room she is in is whole again, seen from the green.
    expect(hiddenIn(shotAway(m, green), ["yard"])).toBe(0);
    expect(hiddenIn(shotAway(m, green), ["green"])).toBe(1);
  });

  it("glides to what is near for what the two pictures show, and cuts to what is far off", () => {
    const her = (x: number) => shotPose(shotAt(m, "green", { x, y: 0, z: 0 }), { x, y: 0, z: 0 });
    const [wide, close] = [1, 0.2].map((distance) => (x: number) => awayPose(m, { ...green, at: { x, z: 0 }, distance }));
    const glides = (from: Parameters<typeof cuts>[0], to: Parameters<typeof cuts>[0]) => !cuts(from, to) && !cuts(to, from);
    // Out to something near by and back, and between two pictures that both take in a lot.
    expect(glides(her(42), close!(56))).toBe(true);
    expect(glides(wide!(42), wide!(58))).toBe(true);
    // From close by one thing to close by another, that far apart, it would go through whatever stands between them.
    expect(glides(close!(42), close!(47))).toBe(true);
    expect(cuts(close!(42), close!(56))).toBe(true);
    // And as she goes along it never does.
    expect(cuts(her(42), her(42.2))).toBe(false);
  });

  it("is refused for a place the level doesn't have, a spot outside it, or a camera too near", () => {
    const wrong = (away: unknown) => codes(level([{ seconds: 1, away: away as never }]));
    expect(codes(m)).toEqual([]);
    expect(wrong({ ...green, location: "attic" })).toEqual([["unknown-reference", "moments[0].beats[0].away.location"]]);
    expect(wrong({ ...green, at: { x: 0, z: 0 } })).toEqual([["bad-geometry", "moments[0].beats[0].away.at"]]);
    expect(wrong({ ...green, distance: 0.05 })).toEqual([["bad-geometry", "moments[0].beats[0].away.distance"]]);
    expect(codes(level([{ seconds: 1, away: green, camera: { x: 1, z: 1 } }]))).toEqual([["bad-moment", "moments[0].beats[0].camera"]]);
  });
});

describe("words that belong to a picture", () => {
  const PAGE = { id: "it-is-said", original: "Välja mõeldud.", readings: {}, ref: "INVENTED 1", credit: "Invented", permission: "text", invented: true } as const;

  it("come with their beat, and are the last until another's", () => {
    const m = level([{ seconds: 1 }, { seconds: 3, quote: "it-is-said" }, { seconds: 1 }], { passages: [{ ...PAGE, after: { ending: "end" } }] });
    expect(codes(m)).toEqual([]);
    expect([0, 1, 2].map((beat) => quoteIn(m, at(beat, 0)))).toEqual([null, "it-is-said", "it-is-said"]);
  });

  it("are refused where the level has no such passage to act out", () => {
    expect(codes(level([{ seconds: 1, quote: "it-is-said" }]))).toEqual([["unknown-reference", "moments[0].beats[0].quote"]]);
  });

  describe("are there until they can be read", () => {
    const reading = (letters: number) => ({ text: "x".repeat(letters), by: "person", review: { status: "unreviewed" } }) as const;
    const pages = [{ ...PAGE, after: { solved: "work" } }, { ...PAGE, id: "then", after: { solved: "work" } }, { ...PAGE, id: "last", after: { ending: "end" } }];
    const said = (beats: BeatDef[], passages: readonly PassageDef[] = pages) => codes(level(beats, { passages }));

    it("for 4 seconds at least before the next, counted over every beat until then", () => {
      expect(said([{ seconds: 3.9, quote: "it-is-said" }, { seconds: 1, quote: "then" }])).toEqual([["bad-moment", "moments[0].beats[0].quote"]]);
      expect(said([{ seconds: 1, quote: "it-is-said" }, { seconds: 3 }, { seconds: 1, quote: "then" }])).toEqual([]);
      // What a beat may wait doesn't count: nobody may be late.
      expect(said([{ seconds: 1, waits: 5, walk: { ash: { x: 1, z: 1 } }, quote: "it-is-said" }, { seconds: 1, quote: "then" }])).toEqual([["bad-moment", "moments[0].beats[0].quote"]]);
    });

    it("for longer where any language they may be shown in is longer", () => {
      const long = (p: Partial<PassageDef>) => said([{ seconds: 4.5, quote: "it-is-said" }, { seconds: 1, quote: "then" }], [{ ...pages[0]!, ...p }, pages[1]!]);
      expect(long({ readings: { en: reading(39), et: reading(20) } })).toEqual([]);
      const problem = [["bad-moment", "moments[0].beats[0].quote"]];
      expect(long({ readings: { en: reading(20), et: reading(45) } })).toEqual(problem);
      expect(long({ original: "x".repeat(45) })).toEqual(problem);
    });

    it("until the ending, for one that the level ends with, while the last of another moment has its time after it", () => {
      expect(said([{ seconds: 1, quote: "then" }])).toEqual([]);
      expect(said([{ seconds: 1, quote: "last" }])).toEqual([["bad-moment", "moments[0].beats[0].quote"]]);
      expect(said([{ seconds: 4, quote: "last" }])).toEqual([]);
    });

    it("but for those known not to be, each of which still isn't", async () => {
      for (const known of TOO_SOON) {
        const [id, moment, passage] = known.split("/");
        const loaded = await loadLevel(id!);
        if (!loaded.ok) throw new Error(loaded.message);
        const found: string[] = [];
        checkQuotes(loaded.module as LevelModule, (_, path, message) => found.push(`${path} ${message}`), new Set());
        const i = (loaded.module as LevelModule).moments!.findIndex((m) => m.id === moment);
        expect(found.some((f) => f.startsWith(`moments[${i}].`) && f.includes(`"${passage}"`)), `${known} can be read now: take it out of TOO_SOON in validate.ts`).toBe(true);
      }
    });
  });
});

describe("a picture that goes dark", () => {
  it("is dark for as long as its beat, and no longer", () => {
    const m = level([{ seconds: 1 }, { seconds: 1, dark: true }, { seconds: 1 }]);
    expect(codes(m)).toEqual([]);
    expect([0, 1, 2].map((beat) => darkIn(m, at(beat, 0.5)))).toEqual([false, true, false]);
    expect(codes(level([{ seconds: 1, dark: false as never }]))).toEqual([["malformed", "moments[0].beats[0].dark"]]);
  });
});

describe("what glides", () => {
  const m = level([
    { seconds: 1, enter: { ash: { x: 2, z: 4.6 } } },
    { seconds: 2, glides: { raft: { to: { x: 5, z: 5 }, with: ["ash"], elli: true } } },
    { seconds: 1, glides: { raft: { to: { x: 5, z: 2 }, with: ["ash"] } } },
  ], { companions: walkLevel().companions!.map((c) => ({ ...c, starts: "away" as const })) });
  const world = started(m).world;

  it("sets off and stops gently, from where the last beat left it", () => {
    expect(glidingIn(m, world, at(0, 0.5))).toEqual({});
    expect(glidingIn(m, world, at(1, 0)).raft).toEqual({ x: 2, y: 0, z: 5 });
    expect(glidingIn(m, world, at(1, 1)).raft!.x).toBeCloseTo(3.5, 9);
    expect(glidingIn(m, world, at(1, 0.2)).raft!.x - 2).toBeLessThan(0.1 * 3);
    expect(glidingIn(m, world, at(2, 1)).raft).toEqual({ x: 5, y: 0, z: 2 });
    expect([...glidersOf(m)]).toEqual(["raft"]);
  });

  it("takes Elli along only in the beats that say so, and leaves her where it brought her", () => {
    expect(carriedIn(m, world, at(0, 1))).toBeNull();
    expect(carriedIn(m, world, at(1, 1))!.x).toBeCloseTo(1.5, 9);
    expect(carriedIn(m, world, at(2, 1))).toEqual({ x: 3, y: 0, z: 0 });
  });

  it("takes along whoever is on it, by as much as it goes", () => {
    const s = started(m);
    let was: Walker | undefined;
    let apart = 0;
    const end = actOut(m, s, gather(m, s, here, "start"), "it", here, 1 / 60, (c, st) => {
      const w = c.walkers.find((x) => x.id === "ash")!;
      const raft = glidingIn(m, s.world, st).raft;
      if (raft && was) apart = Math.max(apart, Math.hypot(w.x - raft.x - 0, w.z - raft.z + 0.4));
      was = w;
    });
    // Never more than a frame's way from its place on it.
    expect(apart).toBeLessThan(0.06);
    expect(end.company.walkers.find((w) => w.id === "ash")).toMatchObject({ x: expect.closeTo(5, 6), z: expect.closeTo(1.6, 6) });
  });

  it("is refused for what the level doesn't have, and for one that walks while it is taken along", () => {
    const wrong = (b: Partial<BeatDef>) => codes(level([{ seconds: 1, ...b }]));
    expect(codes(m)).toEqual([]);
    expect(wrong({ glides: { boat: { to: { x: 1, z: 1 } } } })).toEqual([["unknown-reference", "moments[0].beats[0].glides.boat"]]);
    expect(wrong({ glides: { raft: { to: { x: 5, z: 5 }, with: ["oak"] } } })).toEqual([["unknown-reference", "moments[0].beats[0].glides.raft.with[0]"]]);
    expect(wrong({ glides: { raft: { to: { x: 5, z: 5 }, with: ["ash"] } }, walk: { ash: { x: 1, z: 1 } } })).toEqual([["bad-moment", "moments[0].beats[0].glides.raft.with[0]"]]);
  });
});

describe("a door in a moment", () => {
  // A wall across the yard, and the one way through it.
  const across = (id: string, z: number, long: number) => ({ id, at: [-6, 1, z] as const, size: [0.4, 2, long] as const });
  const DOOR: ObjectDef = { id: "door", name: "t", location: "yard", at: { x: -6, z: 0 }, state: "shut", boxes: [{ at: [0, 1, 0], size: [0.2, 2, 1.2], in: ["shut"] }, { at: [-0.7, 1, -0.7], size: [1, 2, 0.1], in: ["open"] }], solidIn: ["shut", "open"] };
  const behind = (beats: BeatDef[], door: ObjectDef = DOOR) => level(beats, { objects: [door], shapes: [across("north", -4.3, 7.4), across("south", 4.3, 7.4)], companions: [{ ...FIVE[0]!, starts: "away" }] });
  const out = (beats: BeatDef[]) => {
    const m = behind(beats);
    const s = started(m);
    return actOut(m, s, gather(m, s, here, "start"), "it", here).company.walkers.find((w) => w.id === FIVE[0]!.id)!;
  };
  const comes: BeatDef = { seconds: 4, enter: { [FIVE[0]!.id]: { x: -8, z: 0 } }, walk: { [FIVE[0]!.id]: { x: -4, z: 0 } } };

  it("lets through whoever walks once it has opened, and nobody before", () => {
    expect(out([{ seconds: 1, objects: { door: { state: "open" } } }, comes]).x).toBeCloseTo(-4, 0);
    expect(out([{ seconds: 1 }, comes]).x).toBeLessThan(-6);
  });

  it("can have somebody come in where it stood shut, but not in what never moves", () => {
    const within = (door: ObjectDef) => codes(behind([{ seconds: 1, enter: { [FIVE[0]!.id]: { x: -6, z: 0 } } }], door));
    expect(within(DOOR)).toEqual([]);
    expect(within({ ...DOOR, boxes: [{ at: [0, 1, 0], size: [0.2, 2, 1.2] }] })).toEqual([["bad-moment", `moments[0].beats[0].enter.${FIVE[0]!.id}`]]);
  });
});

describe("a companion that stays", () => {
  const m = walkLevel();
  const place: Place = { location: "yard", x: 3, z: -3.7 };
  const seated: Outcome = { companions: { ash: { doing: "waiting", place, stays: { sit: BENCH } } } };
  const company = (s: LevelState): Company => gather(m, s, here, "start");
  const ash = (c: Company) => c.walkers.find((w) => w.id === "ash")!;
  const plays = (s: LevelState, c: Company, seconds = 1) => {
    let now = c;
    for (let i = 0; i < seconds * 60; i++) now = stepCompany(m, now, 1 / 60, { state: s, elli: { feet: { x: 0, y: 0, z: 0 }, going: { x: 0, z: 0 }, held: null, ground: true }, others: [], seen: () => true });
    return now;
  };

  it("sits on through play, facing the way of its seat, and gets up when it is told something else", () => {
    const s = step(m, started(m), seated).state;
    const c = plays(s, company(s));
    expect(ash(c)).toMatchObject({ sit: BENCH, x: 3, z: -3.7 });
    expect(Math.abs(((ash(c).yaw + 180) % 360) - 180)).toBeLessThan(1);
    const up = step(m, s, { companions: { ash: { doing: "following" } } }).state;
    expect(up.world.companions!.ash).toEqual({ doing: "following" });
    expect(ash(plays(up, c)).sit).toBeUndefined();
  });

  it("does one of its movements where it lies, and turns the way it is told", () => {
    const s = step(m, started(m), { companions: { ash: { doing: "waiting", place, stays: { does: "lie", yaw: 90 } } } }).state;
    const w = ash(plays(s, company(s)));
    expect(w.does).toBe("lie");
    expect(w.yaw).toBeCloseTo(90, 0);
  });

  it("does on its seat what is done on one, through play and a restore", () => {
    const does: Outcome = { companions: { ash: { doing: "waiting", place, stays: { sit: BENCH, does: "eat-sitting" } } }, checkpoint: "start" };
    const s = step(m, started(m), does).state;
    expect(ash(plays(s, company(s)))).toMatchObject({ sit: BENCH, does: "eat-sitting", x: 3, z: -3.7 });
    const back = restoreSave(m, JSON.parse(JSON.stringify(snapshot(s))));
    if (!back.ok) throw new Error(back.message);
    expect(ash(company(back.state))).toMatchObject({ sit: BENCH, does: "eat-sitting" });
  });

  it("comes back seated after a save and a restore", () => {
    const s = step(m, started(m), { ...seated, checkpoint: "start" }).state;
    const back = restoreSave(m, JSON.parse(JSON.stringify(snapshot(s))));
    if (!back.ok) throw new Error(back.message);
    expect(back.state.world.companions!.ash).toEqual({ doing: "waiting", place, stays: { sit: BENCH } });
    expect(ash(company(back.state)).sit).toEqual(BENCH);
  });

  it("doesn't step aside for Elli, who can't walk through it", () => {
    const s = step(m, started(m), seated).state;
    const o = outing(m, "start", 16 / 9, s);
    goTo(o, { x: 3, z: -1 }, WALK());
    const from = { ...walker(o, "ash") };
    // Straight at it, and stopped before it.
    expect(goTo(o, { x: 3, z: -6 }, WALK())).toBeGreaterThan(1.5);
    expect(walker(o, "ash")).toMatchObject({ x: from.x, z: from.z });
    expect(o.wrong).toEqual([]);
  });

  it("is refused where it doesn't wait, or doesn't say how", () => {
    for (const change of [{ doing: "following", stays: { sit: BENCH } }, { doing: "waiting", stays: {} }]) {
      const r = step(m, started(m), { companions: { ash: change as never } });
      expect(r.events).toContainEqual(expect.objectContaining({ kind: "error" }));
      expect(r.state.world.companions!.ash).toEqual({ doing: "following" });
    }
  });
});
