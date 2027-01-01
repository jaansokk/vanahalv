// Arrivals and staged moments. An arrival happens once, as Elli reaches a place or lands there, and
// never again in a world saved after it. An outcome that stages a moment changes nothing until the
// moment ends, and then all of it at once, so nothing is ever saved halfway. A moment lasts exactly
// as long as its beats, whatever its walks do, and its companions act without passing through Elli,
// one another or anything solid.
import { describe, expect, it } from "vitest";
import { SPEED } from "../locomotion";
import { paced } from "../traversal/body";
import { companyParts, gather, join, standsOf, stepCompany, type Walker } from "./companions";
import { actOut, FIVE, started, walkLevel } from "./companionsTesting";
import { elliParts, nearest } from "./bodies";
import type { ArrivalDef, Id, LevelModule, MomentDef, Outcome, Place, ShapeDef, WorldState } from "./contract";
import { createLifecycle, running, staging } from "./lifecycle";
import { asideFor, countedOf, glidingIn, lengthOf, MOMENTS, play, heldIn, shakeIn, shownIn, stage, watched, type Staging } from "./moments";
import { applyOutcome, arrivalAt, arrive, commitStaged, dueFor, failAttempt, HANGS_S, interact, reach, restoreSave, returnToCheckpoint, snapshot, startLevel } from "./state";

const ALL = FIVE.map((c) => c.id);
const everyone = (doing: "away" | "following") => Object.fromEntries(ALL.map((id) => [id, { doing }]));

/** Beyond a ditch she jumps, the others leap after her and are gone. */
const LEAP: MomentDef = {
  id: "leap-after",
  beats: [
    { seconds: 0.8, say: "t", walk: { ash: { x: 17.5, z: -0.75 } } },
    { seconds: 1.2, leap: Object.fromEntries(ALL.map((id) => [id, { x: 2.4, z: 0 }])), vanish: ALL },
    { seconds: 0.5 },
  ],
};
const LANDING: ArrivalDef = {
  id: "far-bank",
  area: { x: [21.5, 24], z: [-2, 2] },
  landed: true,
  act: () => ({ stage: "leap-after", facts: { alone: true }, companions: everyone("away"), solve: "ditch-crossed", checkpoint: "on-green" }),
};
const level = (extra: Partial<LevelModule> = {}) =>
  walkLevel({
    facts: { alone: false, greeted: 0 },
    hazards: [{ id: "ditch", area: { x: [20, 21.5], z: [-9, 9] }, below: 0.02, fail: "t" }],
    arrivals: [
      LANDING,
      { id: "gate", area: { x: [8, 10], z: [-2, 2] }, act: (ctx) => ({ say: "t", facts: { greeted: (ctx.world.facts.greeted as number) + 1 }, companions: { elm: { doing: "waiting" } } }) },
      { id: "late", area: { x: [8, 10], z: [-2, 2] }, active: (ctx) => ctx.solved("ditch-crossed"), act: () => ({ solve: "late-arrival" }) },
    ],
    moments: [LEAP],
    ...extra,
  });
const on = (x: number, y = 0): Place => ({ location: "lane", x, z: 0, ...(y !== 0 && { y }) });

describe("an arrival", () => {
  it("happens as her feet come into its area, and one that asks for a landing only once she stands there", () => {
    const m = level();
    const s = started(m);
    expect(arrivalAt(m, s, on(7), true)).toBeNull();
    expect(arrivalAt(m, s, on(9, 0.6), false)?.id).toBe("gate");
    expect(arrivalAt(m, s, on(22, 0.6), false)).toBeNull();
    expect(arrivalAt(m, s, on(22), true)?.id).toBe("far-bank");
  });

  it("sets facts, moves companions, solves work and saves, once", () => {
    const m = level();
    const step = arrive(m, started(m), "gate", on(9), { elm: { location: "lane", x: 6.5, z: -0.75 } });
    expect(step.state.world).toMatchObject({ facts: { greeted: 1 }, arrived: ["gate"], companions: { elm: { doing: "waiting", place: { location: "lane", x: 6.5, z: -0.75 } }, ash: { doing: "following" } } });
    expect(step.events).toContainEqual(expect.objectContaining({ kind: "said", text: "t" }));
    expect(arrivalAt(m, step.state, on(9), true)).toBeNull();
    expect(arrive(m, step.state, "gate", on(9)).state).toBe(step.state);
  });

  it("doesn't happen again after a restore from after it, and does after one from before", () => {
    const m = level();
    let s = arrive(m, started(m), "gate", on(9)).state;
    // Not saved yet, so a failure takes it back.
    const back = returnToCheckpoint(failAttempt(s, "ditch", "t").state).state;
    expect(back.world.arrived).toBeUndefined();
    expect(arrivalAt(m, back, on(9), true)?.id).toBe("gate");
    s = reach(m, s, "on-lane").state;
    const saved = restoreSave(m, JSON.parse(JSON.stringify(snapshot(s))));
    if (!saved.ok) throw new Error(saved.message);
    for (const after of [returnToCheckpoint(failAttempt(s, "ditch", "t").state).state, saved.state]) {
      expect(after.world).toMatchObject({ arrived: ["gate"], facts: { greeted: 1 } });
      expect(arrivalAt(m, after, on(9), true)).toBeNull();
    }
  });

  it("can fail the attempt, and can happen again after the restore", () => {
    const m = level({ arrivals: [{ id: "too-near", area: { x: [8, 10], z: [-2, 2] }, act: () => ({ fail: "t", as: "capture" }) }] });
    const step = arrive(m, started(m), "too-near", on(9));
    expect(step.events[0]).toMatchObject({ kind: "failed", by: "too-near" });
    const back = returnToCheckpoint(step.state).state;
    expect(back.kept.attempts).toEqual({ "too-near": 1 });
    expect(arrivalAt(m, back, on(9), true)?.id).toBe("too-near");
  });

  it("waits for its own check, and one that throws does nothing and isn't asked again", () => {
    const m = level();
    const s = started(m);
    const solved = { ...s, world: { ...s.world, solved: ["ditch-crossed"], arrived: ["gate"] } };
    expect(arrivalAt(m, solved, on(9), true)?.id).toBe("late");
    const broken = level({ arrivals: [{ id: "gate", area: { x: [8, 10], z: [-2, 2] }, act: () => { throw new Error("no"); } }] });
    const step = arrive(broken, started(broken), "gate", on(9));
    expect(step.events).toEqual([expect.objectContaining({ kind: "error" })]);
    expect(arrivalAt(broken, step.state, on(9), true)).toBeNull();
  });

  it("that waits a while happens once she has been there for so long at a stretch, and it could have all along", () => {
    const m = level({ arrivals: [{ id: "slow", area: { x: [8, 10], z: [-2, 2] }, after: 2, active: (ctx) => ctx.world.facts.alone !== true, act: () => ({ solve: "too-late" }) }] });
    const s = started(m);
    const away = { ...s, world: { ...s.world, facts: { ...s.world.facts, alone: true } } };
    const wait = (due: ReturnType<typeof dueFor>, seconds: number, now = s, x = 9) => dueFor(m, now, on(x), true, due, seconds);
    const happens = (due: ReturnType<typeof dueFor>, x = 9) => arrivalAt(m, s, on(x), true, null, undefined, due)?.id ?? null;
    expect([happens({}), happens(wait({}, 1.9)), happens(wait(wait({}, 1.9), 0.1))]).toEqual([null, null, "slow"]);
    // It starts over once she has been elsewhere, or it couldn't have happened.
    expect([wait(wait({}, 1.9), 0.1, s, 12), wait(wait({}, 1.9), 0.1, away)]).toEqual([{}, {}]);
    expect(happens(wait({}, 5), 12)).toBeNull();
  });

  it("that happens every time happens as often as it can, and once each time", () => {
    const [ahead, home] = [{ x: [10, 12], z: [-2, 2] }, { x: [-2, 2], z: [-2, 2] }] as const;
    const m = level({
      arrivals: [
        { id: "comes-along", again: true, area: ahead, active: (ctx) => ctx.world.facts.alone !== true, act: () => ({ facts: { alone: true } }) },
        { id: "goes-back", again: true, area: home, active: (ctx) => ctx.world.facts.alone === true, act: () => ({ facts: { alone: false } }) },
      ],
    });
    let s = started(m);
    for (let i = 0; i < 3; i++) for (const [x, id] of [[11, "comes-along"], [0, "goes-back"]] as const) {
      expect(arrivalAt(m, s, on(x), true)?.id).toBe(id);
      s = arrive(m, s, id, on(x)).state;
      expect(arrivalAt(m, s, on(x), true)).toBeNull();
    }
    expect(s.world.arrived).toBeUndefined();
  });

  it("leaves a level without any with the world it had, and an older save still loads", () => {
    const bare = walkLevel({ companions: undefined });
    const s = started(bare);
    expect(Object.keys(s.world).sort()).toEqual(["carrying", "ending", "facts", "objects", "solved"]);
    // A level that gains companions brings an older save up to them in its restore.
    const old = JSON.parse(JSON.stringify(snapshot(s)));
    const grown = { ...walkLevel(), revision: 2, restores: [{ from: 1, upgrade: (w: WorldState): WorldState => ({ ...w, companions: everyone("following") }) }] };
    const back = restoreSave(grown, old);
    expect(back.ok && back.state.world.companions).toEqual(everyone("following"));
    // Without it, the save is refused rather than half read.
    expect(restoreSave({ ...grown, restores: [{ from: 1 }] }, old).ok).toBe(false);
  });
});

describe("a save", () => {
  it("is refused where it names companions or doings the level doesn't have", () => {
    const m = level();
    const good = JSON.parse(JSON.stringify(snapshot(started(m))));
    expect(restoreSave(m, good).ok).toBe(true);
    const spoil = (change: (w: { companions: Record<string, unknown>; arrived?: unknown }) => void) => {
      const bad = JSON.parse(JSON.stringify(good));
      change(bad.world);
      return restoreSave(m, bad).ok;
    };
    expect(spoil((w) => (w.companions.fir = { doing: "following" }))).toBe(false);
    expect(spoil((w) => (w.companions.ash = { doing: "asleep" }))).toBe(false);
    expect(spoil((w) => delete w.companions.ash)).toBe(false);
    expect(spoil((w) => (w.companions.ash = { doing: "waiting", place: { location: "nowhere", x: 0, z: 0 } }))).toBe(false);
    expect(spoil((w) => (w.arrived = "gate"))).toBe(false);
  });
});

describe("a staged moment", () => {
  const m = level();
  const at = on(22.5);

  it("changes nothing until it ends, and then everything at once, the save included", () => {
    const s = started(m);
    const step = arrive(m, s, "far-bank", at);
    expect(step.state).toBe(s);
    expect(step.events).toHaveLength(1);
    const e = step.events[0]!;
    if (e.kind !== "staged") throw new Error("nothing staged");
    // Closed now, play resumes from before it: the arrival is still to come.
    const before = restoreSave(m, JSON.parse(JSON.stringify(snapshot(step.state))));
    expect(before.ok && arrivalAt(m, before.state, at, true)?.id).toBe("far-bank");
    const after = commitStaged(m, step.state, e.staged);
    expect(after.state.world).toMatchObject({ facts: { alone: true }, solved: ["ditch-crossed"], arrived: ["far-bank"], companions: everyone("away") });
    expect(after.state.checkpoint).toBe("on-green");
    expect(after.events.filter((x) => x.kind === "left")).toHaveLength(5);
    const saved = restoreSave(m, JSON.parse(JSON.stringify(snapshot(after.state))));
    expect(saved.ok && saved.state.world).toEqual(after.state.world);
    expect(saved.ok && arrivalAt(m, saved.state, at, true)).toBeNull();
  });

  it("lasts as long as its beats, to the frame, at any frame rate", () => {
    expect(lengthOf(LEAP)).toBeCloseTo(2.5);
    const s = started(m);
    for (const dt of [1 / 144, 1 / 60, 1 / 24]) {
      const { seconds, said } = actOut(m, s, gather(m, s, on(18), "on-lane"), "leap-after", at, dt);
      expect(seconds).toBeGreaterThan(2.5 - 1e-6);
      expect(seconds).toBeLessThan(2.5 + dt + 1e-6);
      expect(said).toEqual(["t"]);
    }
  });

  it("has them leap over the ditch together and vanish, and leaves nobody and no body behind", () => {
    const s = started(m);
    let highest = 0;
    let beat = -1;
    const shown: number[] = [];
    const { company } = actOut(m, s, gather(m, s, on(18), "on-lane"), "leap-after", at, 1 / 60, (c, st) => {
      highest = Math.max(highest, ...c.walkers.map((w) => w.y));
      if (st.beat === 1) shown.push(Math.max(...c.walkers.map((w) => w.shown)));
      if (st.beat !== beat && (beat = st.beat) === 2) {
        expect(companyParts(m, c)).toEqual([]);
        for (const w of c.walkers) expect(w.shown).toBe(0);
      }
    });
    expect(highest).toBeCloseTo(0.6, 1);
    // All of them whole through the first half of the leap, and fading only after it.
    expect(Math.min(...shown.slice(0, 30))).toBe(1);
    expect(shown.at(-1)).toBeLessThan(0.2);
    expect(company.walkers).toEqual([]);
    // The outcome takes them from the level, so nobody walks in again.
    const step = arrive(m, s, "far-bank", at);
    const e = step.events[0]!;
    const after = commitStaged(m, s, (e as Extract<typeof e, { kind: "staged" }>).staged);
    const next = stepCompany(m, join(company, after.events), 1 / 60, { state: after.state, elli: { feet: { x: 22.5, y: 0, z: 0 }, going: { x: 0, z: 0 }, held: null, ground: true }, others: [], seen: () => false });
    expect(next.walkers).toEqual([]);
    expect(next.coming).toEqual([]);
  });

  it("never has one that another holds up in the air make up for it in a hop", () => {
    // The one behind leaps further, and comes up against the one before it.
    const crash: MomentDef = { id: "crash", beats: [{ seconds: 1, leap: { ash: { x: 0.2, z: 0 }, birch: { x: 3, z: 0 } } }, { seconds: 0.5 }] };
    const level = walkLevel({ moments: [crash] });
    const s = applyOutcome(level, started(level), { companions: { cedar: { doing: "away" }, dogwood: { doing: "away" }, elm: { doing: "away" }, ash: { doing: "waiting", place: { location: "lane", x: 17, z: -0.75 } }, birch: { doing: "waiting", place: { location: "lane", x: 16.2, z: -0.75 } } } }, null, "word").state;
    let was = new Map<Id, Walker>();
    let furthest = 0;
    const { company } = actOut(level, s, gather(level, s, on(18), "on-lane"), "crash", on(20), 1 / 60, (c) => {
      for (const w of c.walkers) if (was.has(w.id)) furthest = Math.max(furthest, Math.abs(w.x - was.get(w.id)!.x));
      was = new Map(c.walkers.map((w) => [w.id, w]));
    });
    expect(furthest).toBeLessThan(3 / 60 + 1e-6);
    for (const w of company.walkers) expect(w.y).toBeCloseTo(0);
  });

  it("brings one in clear of Elli and of whoever stands where it would come in", () => {
    const m = walkLevel({ moments: [{ id: "come", beats: [{ seconds: 1, enter: { ash: { x: 46, z: -1 }, birch: { x: 50, z: 2 } } }] }] });
    const s = applyOutcome(m, started(m), { companions: { ...everyone("away"), cedar: { doing: "waiting", place: { location: "green", x: 50, z: 2 } } } }, null, "word").state;
    const here: Place = { location: "green", x: 46, z: -1 };
    const her = elliParts({ x: 46, y: 0, z: -1 });
    const { company } = actOut(m, s, gather(m, s, here, "on-green"), "come", here, 1 / 60, (c) => {
      const posts = companyParts(m, c);
      for (const p of posts) expect(nearest(her, p), p.id).toBeGreaterThanOrEqual(0);
      posts.forEach((p, i) => posts.slice(i + 1).forEach((q) => expect(nearest([p], q), `${p.id} and ${q.id}`).toBeGreaterThanOrEqual(0)));
    });
    expect(company.walkers.map((w) => w.id).sort()).toEqual(["ash", "birch", "cedar"]);
  });

  it("stops a leap at a roof, and lands it all the same", () => {
    const m = walkLevel({ shapes: [{ id: "roof", at: [17, 1.5, -0.75], size: [6, 0.2, 2] }], moments: [{ id: "up", beats: [{ seconds: 1, leap: { ash: { x: 1, z: 0, height: 0.8 } } }] }] });
    const s = applyOutcome(m, started(m), { companions: { ...everyone("away"), ash: { doing: "waiting", place: { location: "lane", x: 16, z: -0.75 } } } }, null, "word").state;
    let highest = 0;
    const { company } = actOut(m, s, gather(m, s, on(18), "on-lane"), "up", on(20), 1 / 60, (c) => (highest = Math.max(highest, c.walkers[0]!.y)));
    // Ash is 1.2 m tall, and the roof begins at 1.4 m.
    expect(highest).toBeLessThanOrEqual(0.2 + 1e-6);
    expect(company.walkers[0]!.y).toBe(0);
    expect(company.walkers[0]!.x).toBeCloseTo(17, 1);
  });

  it("has one come down below where it began, and be gone where nobody can stand", () => {
    const leapFrom = (extra: Partial<LevelModule>, fall: number) => {
      const m = walkLevel({ ...extra, moments: [{ id: "down", beats: [{ seconds: 1, leap: { ash: { x: 2, z: 0, height: 0.5, fall } } }, { seconds: 0.5 }] }] });
      const s = applyOutcome(m, started(m), { companions: { ...everyone("away"), ash: { doing: "waiting", place: { location: "lane", x: 16, z: -0.75, y: 0.3 } } } }, null, "word").state;
      const heights: number[] = [];
      const { company } = actOut(m, s, gather(m, s, on(18), "on-lane"), "down", on(20), 1 / 60, (c, st) => { if (st.beat === 0 && c.walkers[0]) heights.push(c.walkers[0].y); });
      return { heights, company };
    };
    const step: ShapeDef = { id: "step", at: [15.5, 0.15, -0.75], size: [2, 0.3, 1.5] };
    const { heights, company } = leapFrom({ shapes: [step] }, 0.3);
    expect(heights[0]).toBeCloseTo(0.3, 1);
    expect(Math.max(...heights)).toBeGreaterThan(0.6);
    expect(heights.at(-1)).toBeLessThan(0.1);
    expect(company.walkers[0]).toMatchObject({ x: expect.closeTo(18, 1), y: 0 });
    // The ground holds it up, however far down it is told to go.
    expect(Math.min(...leapFrom({ shapes: [step] }, 2).heights)).toBeGreaterThanOrEqual(0);
    // In a hazard nobody can stand: it is gone as it comes down.
    const over: Partial<LevelModule> = { shapes: [step], hazards: [{ id: "mire", area: { x: [17.4, 19], z: [-3, 3] }, below: 0.1, fail: "t" }] };
    expect(leapFrom(over, 0.6).company.walkers.filter((w) => w.id === "ash" && !w.vanish)).toEqual([]);
  });

  it("waits in a beat for those it has walk, as long as it says and no longer, and not for one who is there", () => {
    const here: Place = { location: "green", x: 48, z: 0 };
    const lasts = (from: number, waits?: number) => {
      const beats = [{ seconds: 0.5, enter: { ash: { x: from, z: -4 } }, walk: { ash: { x: 45, z: -4 } }, waits }, { seconds: 0.5 }];
      const m = walkLevel({ companions: FIVE.map((c) => ({ ...c, walks: true })), moments: [{ id: "come", beats }] });
      const s = applyOutcome(m, started(m), { companions: everyone("away") }, null, "word").state;
      const { company, seconds } = actOut(m, s, gather(m, s, here, "on-green"), "come", here);
      return { seconds, x: company.walkers[0]!.x };
    };
    expect(lasts(41).seconds).toBeCloseTo(1, 1);
    const waited = lasts(41, 5);
    expect(waited.x).toBeCloseTo(45, 0);
    expect(waited.seconds).toBeGreaterThan(2.5);
    expect(waited.seconds).toBeLessThan(4.5);
    expect(lasts(41, 1).seconds).toBeCloseTo(2, 1);
    expect(lasts(45, 5).seconds).toBeCloseTo(1, 1);
  });

  it("waits in a beat for Elli to step off the ground she leaves, and not where she stands clear of it", () => {
    const leaves = { x: [47, 49], z: [-1, 1] } as const;
    const lasts = (x: number, waits?: number) => {
      const beats = [{ seconds: 0.5, elli: { face: { x: 47, z: 0 }, leaves }, waits }, { seconds: 0.5 }];
      const m = walkLevel({ moments: [{ id: "back", beats }] });
      const s = applyOutcome(m, started(m), { companions: everyone("away") }, null, "word").state;
      const here: Place = { location: "green", x, z: 0 };
      return actOut(m, s, gather(m, s, here, "on-green"), "back", here);
    };
    expect(lasts(48).seconds).toBeCloseTo(1, 1);
    const waited = lasts(48, 5);
    expect(waited.feet.x).toBeGreaterThan(49);
    expect(waited.seconds).toBeGreaterThan(1.5);
    expect(waited.seconds).toBeLessThan(4);
    expect(lasts(48, 0.4).seconds).toBeCloseTo(1.4, 1);
    expect(lasts(50, 5)).toMatchObject({ seconds: expect.closeTo(1, 1), feet: { x: 50, z: 0 } });
  });

  it("has one that only walks walk in a beat that runs, and keep walking into the next until it is there", () => {
    const beats = [{ seconds: 1, enter: { ash: { x: 41, z: -4 } }, walk: { ash: { x: 45, z: -4 } }, run: true }, { seconds: 3.5 }];
    const here: Place = { location: "green", x: 48, z: 0 };
    const come = (walks: boolean) => {
      const m = walkLevel({ companions: FIVE.map((c) => ({ ...c, walks })), moments: [{ id: "come", beats }] });
      const s = applyOutcome(m, started(m), { companions: everyone("away") }, null, "word").state;
      let fastest = 0;
      const { company, seconds } = actOut(m, s, gather(m, s, here, "on-green"), "come", here, 1 / 60, (c) => (fastest = Math.max(fastest, c.walkers[0]!.speed)));
      return { fastest, seconds, x: company.walkers[0]!.x };
    };
    expect(come(false).fastest).toBeCloseTo(paced(SPEED.run), 1);
    const walked = come(true);
    expect(walked.fastest).toBeCloseTo(paced(SPEED.walk), 1);
    expect(walked.x).toBeGreaterThan(44.8);
    expect(walked.seconds).toBeCloseTo(come(false).seconds, 1);
  });

  it("keeps where one it brought in stands, for one then told to wait there", () => {
    const m = walkLevel({ moments: [{ id: "come", beats: [{ seconds: 1.5, enter: { ash: { x: 41, z: -4 } }, walk: { ash: { x: 44, z: -4 } }, run: true }] }] });
    const s = applyOutcome(m, started(m), { companions: everyone("away") }, null, "word").state;
    const here: Place = { location: "green", x: 48, z: 0 };
    const { company } = actOut(m, s, gather(m, s, here, "on-green"), "come", here);
    const stood = company.walkers[0]!;
    const told = commitStaged(m, s, { moment: "come", by: "word", at: here, outcome: { companions: { ash: { doing: "waiting", from: { location: "green", x: 41, z: -4 } } } } }, standsOf(m, company)).state;
    const back = gather(m, told, here, "on-green").walkers[0]!;
    expect(Math.hypot(back.x - stood.x, back.z - stood.z)).toBeLessThan(0.01);
  });

  it("brings one back in the beat after it vanished, whatever the frames", () => {
    const m = walkLevel({ moments: [{ id: "blink", beats: [{ seconds: 0.5, vanish: ["ash"] }, { seconds: 0.5, enter: { ash: { x: 50, z: 3 } } }] }] });
    const s = started(m);
    const here: Place = { location: "green", x: 48, z: 0 };
    for (const fps of [20, 24, 30, 50, 60, 75, 90, 120, 144]) {
      const { company } = actOut(m, s, gather(m, s, here, "on-green"), "blink", here, 1 / fps);
      const w = company.walkers.find((x) => x.id === "ash");
      expect(w && [w.x, w.z], `${fps} frames a second`).toEqual([50, 3]);
    }
  });

  it("turns one to water where it stands, clear first and then away, and has it gone from the level once it is over", () => {
    const pool = { x: 45, y: -0.1, z: -5 };
    const m = walkLevel({ moments: [{ id: "drink", beats: [{ seconds: 0.4, walk: { ash: { x: 50, z: 3 }, birch: { x: 50, z: -3 } } }, { seconds: 1, clear: ["ash"] }, { seconds: 1, melt: { ash: pool, elm: pool } }, { seconds: 0.5 }] }] });
    const s = started(m);
    const here: Place = { location: "green", x: 48, z: 0 };
    let stood: { x: number; z: number } | null = null;
    const seen = new Set<string>();
    const { company, seconds } = actOut(m, s, gather(m, s, here, "on-green"), "drink", here, 1 / 60, (c) => {
      const w = c.walkers.find((x) => x.id === "ash")!;
      if (w.clear && !stood) stood = { x: w.x, z: w.z };
      // Ice goes nowhere, nor does what melts.
      if (stood) expect([w.x, w.z]).toEqual([stood.x, stood.z]);
      for (const x of c.walkers) if (x.melt) seen.add(`${x.id} ${x.melt.clears ? "clears first" : "is clear"}`);
    });
    expect([...seen].sort()).toEqual(["ash is clear", "elm clears first"]);
    expect(seconds).toBeCloseTo(2.9, 1);
    expect(company.walkers.map((w) => w.id).sort()).toEqual(ALL.filter((id) => id !== "ash" && id !== "elm").sort());
  });

  it("has one leap and vanish in the beat it comes in", () => {
    const m = walkLevel({ moments: [{ id: "through", beats: [{ seconds: 1, enter: { ash: { x: 44, z: -4 } }, leap: { ash: { x: 2, z: 0 } }, vanish: ["ash"] }, { seconds: 0.2 }] }] });
    const s = applyOutcome(m, started(m), { companions: everyone("away") }, null, "word").state;
    const here: Place = { location: "green", x: 48, z: 0 };
    let highest = 0;
    let furthest = 0;
    const { company } = actOut(m, s, gather(m, s, here, "on-green"), "through", here, 1 / 60, (c) => {
      for (const w of c.walkers) (highest = Math.max(highest, w.y)), (furthest = Math.max(furthest, w.x));
    });
    expect(highest).toBeCloseTo(0.6, 1);
    expect(furthest).toBeCloseTo(46, 1);
    expect(company.walkers).toEqual([]);
  });

  it("steps from a company without changing it", () => {
    const m = level();
    const s = started(m);
    const around = { state: s, elli: { feet: { x: 22.5, y: 0, z: 0 }, going: { x: 0, z: 0 }, held: null, ground: true }, others: [], seen: () => true };
    const first = stage(m, s, gather(m, s, on(18), "on-lane"), "leap-after")!;
    const leaping = play(m, s, stepCompany(m, first.company, 0.8, around, true), first.staging, 0.8).company;
    const kept = JSON.stringify(leaping);
    const once = stepCompany(m, leaping, 0.25, around, true);
    expect(stepCompany(m, leaping, 0.25, around, true)).toEqual(once);
    expect(JSON.stringify(leaping)).toBe(kept);
  });

  it("lasts as long however slowly the frames come, but never counts the time a page was hidden", () => {
    for (const fps of [4, 10, 15, 60]) {
      let ran = 0;
      let frames = 0;
      while (ran < 3.4 - 1e-9) (ran += countedOf(1 / fps, false).reduce((a, b) => a + b, 0)), frames++;
      expect(Math.abs(frames / fps - 3.4), `${fps} frames a second`).toBeLessThanOrEqual(1 / fps);
    }
    for (const dt of countedOf(0.25, false)) expect(dt).toBeLessThanOrEqual(1 / 20 + 1e-9);
    // The first frame after a pause brings all the time it lasted.
    expect(countedOf(40, true)).toEqual([1 / 20]);
    expect(countedOf(40, false).reduce((a, b) => a + b, 0)).toBeCloseTo(0.25);
  });

  it("brings companions in, walks them round Elli to their places, and leaves them there when they are told to wait", () => {
    const COME: MomentDef = {
      id: "they-come",
      beats: [
        { seconds: 1.5, enter: { ash: { x: 41, z: -4 } }, walk: { ash: { x: 50, z: 0 } } },
        { seconds: 1, enter: { birch: { x: 41, z: -4 } }, walk: { birch: { x: 46, z: 2 } }, run: true, face: { ash: { x: 41, z: -4 } } },
      ],
    };
    const places: Outcome["companions"] = { ash: { doing: "waiting", place: { location: "green", x: 50, z: 0 } }, birch: { doing: "waiting", place: { location: "green", x: 46, z: 2 } } };
    const come = walkLevel({ moments: [COME] });
    const s = applyOutcome(come, started(come), { companions: everyone("away") }, null, "word").state;
    const here: Place = { location: "green", x: 46, z: -1 };
    const her = elliParts({ x: 46, y: 0, z: -1 });
    const { company } = actOut(come, s, gather(come, s, here, "on-green"), "they-come", here, 1 / 60, (c) => {
      for (const p of companyParts(come, c)) expect(nearest(her, p)).toBeGreaterThan(0);
    });
    expect(company.walkers.map((w) => w.id)).toEqual(["ash", "birch"]);
    const told = applyOutcome(come, s, { companions: places }, here, "word");
    let c = join(company, told.events);
    // Those already in the level stay where they stand and walk on to their places: nobody comes in twice.
    expect(c.coming).toEqual([]);
    const around = { state: told.state, elli: { feet: { x: 46, y: 0, z: -1 }, going: { x: 0, z: 0 }, held: null, ground: true }, others: [], seen: () => true };
    for (let i = 0; i < 900; i++) c = stepCompany(come, c, 1 / 60, around);
    expect(c.walkers).toHaveLength(2);
    for (const w of c.walkers) expect(Math.hypot(w.x - places![w.id]!.place!.x, w.z - places![w.id]!.place!.z)).toBeLessThan(0.15);
  });

  it("does its outcome at once, and says so, where the level has no such moment", () => {
    const step = applyOutcome(m, started(m), { stage: "nowhere", facts: { alone: true } }, null, "word");
    expect(step.state.world.facts.alone).toBe(true);
    expect(step.events).toContainEqual({ kind: "error", message: 'There is no moment "nowhere".' });
  });

  it("is never staged by a door, nor by what sets a playthrough up", () => {
    const door = walkLevel({
      moments: [LEAP],
      locations: [...walkLevel().locations, { id: "hut", name: "t", kind: "interior", view: "iso", area: { x: [45, 50], z: [2, 6] }, doors: ["hut-door"] }],
      objects: [{ id: "hut-door", name: "t", location: "green", at: { x: 45, z: 4 }, boxes: [{ at: [0, 1, 0], size: [0.1, 2, 1] }], state: "shut", solidIn: ["shut"] }],
      interactions: [{ id: "open", prompt: "t", target: { object: "hut-door" }, act: () => ({ objects: { "hut-door": { state: "open" } }, stage: "leap-after", companions: { ash: { doing: "away" } } }) }],
    });
    const step = interact(door, started(door), "open", { location: "green", x: 44.4, z: 4 });
    expect(step.state.world.objects["hut-door"]!.state).toBe("open");
    expect(step.state.world.companions!.ash).toEqual({ doing: "following" });
    expect(step.events.map((e) => e.kind)).not.toContain("staged");
    expect(step.events.some((e) => e.kind === "error")).toBe(true);
    const begun = startLevel({ ...m, begin: () => ({ stage: "leap-after", companions: { ash: { doing: "away" } } }) });
    expect(begun.ok && begun.state.world.companions!.ash).toEqual({ doing: "away" });
  });
});

describe("what things and Elli do in a moment", () => {
  const door = { location: "green", boxes: [{ at: [0, 1, 0], size: [1, 2, 0.1] }], solidIn: ["shut"] } as const;
  const m = walkLevel({
    objects: [
      { ...door, id: "gate", name: "t", at: { x: 50, z: 3 }, state: "shut" },
      { ...door, id: "lamp", name: "t", at: { x: 52, z: 3 }, state: "dull" },
    ],
    moments: [
      {
        id: "it-opens",
        beats: [
          { seconds: 0.5 },
          { seconds: 0.5, objects: { gate: { state: "ajar" } }, elli: { face: { x: 50, y: 1, z: 3 } } },
          { seconds: 0.5, objects: { lamp: { state: "lit" } } },
          { seconds: 0.5, objects: { gate: { state: "open" } }, elli: { face: { x: 52, z: 3 } } },
        ],
      },
      { id: "nobody-moves", beats: [{ seconds: 1 }] },
    ],
    interactions: [{ id: "push", target: { object: "gate" }, prompt: "t", act: () => ({ stage: "it-opens", objects: { gate: { state: "open" } }, solve: "gate-open" }) }],
  });
  const here: Place = { location: "green", x: 48, z: 0 };

  it("has each object show what the last beat to name it gave it, and Elli watch the last spot she was given", () => {
    const s = started(m);
    const seen: unknown[] = [];
    let beat = -1;
    const note = (st: Staging) => {
      if (st.beat === beat || st.beat > 3) return;
      beat = st.beat;
      const w = shownIn(m, s.world, st);
      seen.push([w.objects.gate!.state, w.objects.lamp!.state, watched(m, st)?.x ?? null]);
    };
    note(stage(m, s, gather(m, s, here, "on-green"), "it-opens")!.staging);
    actOut(m, s, gather(m, s, here, "on-green"), "it-opens", here, 1 / 60, (_c, st) => note(st));
    expect(seen).toEqual([
      ["shut", "dull", null],
      ["ajar", "dull", 50],
      ["ajar", "lit", 50],
      ["open", "lit", 52],
    ]);
    // A moment that shows nothing of the kind shows the world itself.
    const plain = stage(m, s, gather(m, s, here, "on-green"), "nobody-moves")!.staging;
    expect(shownIn(m, s.world, plain)).toBe(s.world);
    expect(watched(m, plain)).toBeNull();
  });

  it("shows an object where a beat puts it, at once, and has it glide on from there", () => {
    const m = walkLevel({
      objects: [{ id: "flock", name: "t", location: "green", at: { x: 49, z: 0 }, state: "about" }],
      moments: [{ id: "called", beats: [{ seconds: 1 }, { seconds: 1, objects: { flock: { state: "closed", at: { x: 45, z: 1 } } } }, { seconds: 1, glides: { flock: { to: { x: 41, z: 1 } } } }] }],
    });
    const { world } = started(m);
    const place = (beat: number) => shownIn(m, world, { moment: "called", beat, at: 0, ran: 0 }).objects.flock!.place;
    expect(place(0)).toEqual(world.objects.flock!.place);
    expect(place(1)).toMatchObject({ location: "green", x: 45, z: 1 });
    expect(glidingIn(m, world, { moment: "called", beat: 2, at: 0, ran: 2 }).flock).toMatchObject({ x: 45, z: 1 });
    expect(glidingIn(m, world, { moment: "called", beat: 2, at: 1, ran: 3 }).flock).toMatchObject({ x: 41, z: 1 });
  });

  it("shakes the place in the beats that say so, and only in those", () => {
    const shaken = walkLevel({ moments: [{ id: "blows", beats: [{ seconds: 1 }, { seconds: 0.5, shake: 0.6 }, { seconds: 0.5, shake: 1 }, { seconds: 1 }] }] });
    expect([0, 1, 2, 3].map((beat) => shakeIn(shaken, { moment: "blows", beat, at: 0, ran: 0 }))).toEqual([0, 0.6, 1, 0]);
  });

  it("takes what she carries out of her hands once a beat shows it in a state it is hidden in", () => {
    const pinned = walkLevel({
      objects: [{ id: "pin", name: "t", location: "green", at: { x: 49, z: 0 }, state: "whole", carry: true, hiddenIn: ["home"] }],
      moments: [{ id: "pinned", beats: [{ seconds: 0.5 }, { seconds: 0.5, objects: { pin: { state: "home" } } }] }],
    });
    const world = { ...started(pinned).world, carrying: "pin" };
    const at = (beat: number) => shownIn(pinned, world, { moment: "pinned", beat, at: 0, ran: 0 });
    expect(heldIn(pinned, world, null)).toBe("pin");
    expect(heldIn(pinned, world, at(0))).toBe("pin");
    expect(heldIn(pinned, world, at(1))).toBeNull();
    expect(heldIn(pinned, { ...world, carrying: null }, at(1))).toBeNull();
  });

  it("changes nothing in the world until the moment ends, and brings the world before it back after a reload or a return", () => {
    const s = started(m);
    const kept = JSON.stringify(s);
    const step = interact(m, s, "push", here);
    const e = step.events[0]!;
    if (e.kind !== "staged") throw new Error("nothing staged");
    const shown = shownIn(m, step.state.world, { moment: "it-opens", beat: 3, at: 0, ran: 1.5 });
    expect(shown.objects.gate).toEqual({ ...s.world.objects.gate, state: "open" });
    expect(JSON.stringify(step.state)).toBe(kept);
    const reloaded = restoreSave(m, JSON.parse(JSON.stringify(snapshot(step.state))));
    expect(reloaded.ok && reloaded.state.world.objects.gate!.state).toBe("shut");
    expect(returnToCheckpoint(step.state).state.world.objects.gate!.state).toBe("shut");
    // What the outcome says is what stays: the lamp it doesn't name is as it was.
    const after = commitStaged(m, step.state, e.staged).state.world;
    expect([after.objects.gate!.state, after.objects.lamp!.state, after.solved]).toEqual(["open", "dull", ["gate-open"]]);
  });
});

describe("an arrival by hanging", () => {
  const m = walkLevel({
    shapes: [{ id: "bough", at: [50, 2.25, 0], size: [2, 0.1, 0.1], grip: "branch" }, { id: "rail", at: [50, 2.25, 4], size: [2, 0.1, 0.1], grip: "branch" }],
    moments: [{ id: "it-gives", beats: [{ seconds: 1 }] }],
    arrivals: [{ id: "pulls-it-down", area: { x: [50, 51], z: [-0.5, 0.5] }, hangs: "bough", act: () => ({ stage: "it-gives", solve: "bough-down" }) }],
  });
  const s = started(m);
  const under: Place = { location: "green", x: 50.5, y: 0.91, z: 0 };
  const from = (shape: string, time: number, still = true) => arrivalAt(m, s, under, false, { shape, time, still })?.id ?? null;

  it("happens once she has hung there a moment and holds on, not as she catches it, moves along, passes or stands under it", () => {
    expect(from("bough", HANGS_S)).toBe("pulls-it-down");
    expect(from("bough", HANGS_S - 0.05)).toBeNull();
    expect(from("bough", 3, false)).toBeNull();
    expect(from("rail", 3)).toBeNull();
    expect(arrivalAt(m, s, under, false)).toBeNull();
    expect(arrivalAt(m, s, { ...under, y: 0 }, true)).toBeNull();
    // Nearer the bough's other end, she hangs from it but not over the area.
    expect(arrivalAt(m, s, { ...under, x: 49.2 }, false, { shape: "bough", time: 3, still: true })).toBeNull();
  });

  it("happens after as long as it says, where a moment isn't enough", () => {
    const long = walkLevel({ ...m, arrivals: [{ ...m.arrivals![0]!, hangsFor: 4 }] });
    const after = (time: number) => arrivalAt(long, started(long), under, false, { shape: "bough", time, still: true })?.id ?? null;
    expect([after(HANGS_S), after(3.9), after(4)]).toEqual([null, null, "pulls-it-down"]);
  });

  it("stages its moment as any does, and happens once", () => {
    const step = arrive(m, s, "pulls-it-down", under);
    const e = step.events[0]!;
    if (e.kind !== "staged") throw new Error("nothing staged");
    const after = commitStaged(m, step.state, e.staged).state;
    expect(after.world).toMatchObject({ solved: ["bough-down"], arrived: ["pulls-it-down"] });
    expect(arrivalAt(m, after, under, false, { shape: "bough", time: 3, still: true })).toBeNull();
  });
});

describe("the playthrough while a moment is staged", () => {
  it("moves the picture halfway to what a beat names, from then on, and never so far that Elli leaves it", () => {
    const m = level({ moments: [{ id: "leap-after", beats: [{ seconds: 1 }, { seconds: 1, camera: { x: 28, z: -3 } }, { seconds: 1 }, { seconds: 1, camera: { x: 60, z: 0 } }] }] });
    const her = { x: 22, z: 1 };
    const now = (beat: number) => asideFor(m, { moment: "leap-after", beat, at: 0, ran: beat }, her);
    expect(now(0)).toEqual({ x: 0, z: 0 });
    expect(now(1)).toEqual({ x: 3, z: -2 });
    expect(now(2)).toEqual({ x: 3, z: -2 });
    expect(Math.hypot(now(3).x, now(3).z)).toBeCloseTo(MOMENTS.aside);
    expect(asideFor(m, null, her)).toEqual({ x: 0, z: 0 });
  });

  it("is held: no second of it counts as play, and the menu or a hidden page freezes the moment", () => {
    const life = createLifecycle();
    life.emit({ kind: "begin", how: "new", checkpoint: "start", objective: null, ending: null });
    life.tick(1);
    expect([running(life.watch), staging(life.watch)]).toEqual([true, false]);
    life.emit({ kind: "hold", why: "moment" });
    life.tick(5);
    expect(life.watch.active).toBe(1);
    expect([running(life.watch), staging(life.watch)]).toEqual([false, true]);
    for (const why of ["menu", "hidden"] as const) {
      life.emit({ kind: "hold", why });
      expect(staging(life.watch)).toBe(false);
      life.emit({ kind: "release", why });
      expect(staging(life.watch)).toBe(true);
    }
    // Interrupted, as by a return to the checkpoint, play begins again without it.
    life.emit({ kind: "begin", how: "resumed", checkpoint: "start", objective: null, ending: null });
    expect(running(life.watch)).toBe(true);
  });
});
