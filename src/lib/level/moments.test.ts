// Arrivals and staged moments. An arrival happens once, as Elli reaches a place or lands there, and
// never again in a world saved after it. An outcome that stages a moment changes nothing until the
// moment ends, and then all of it at once, so nothing is ever saved halfway. A moment lasts exactly
// as long as its beats, whatever its walks do, and its companions act without passing through Elli,
// one another or anything solid.
import { describe, expect, it } from "vitest";
import { companyParts, gather, join, stepCompany, type Walker } from "./companions";
import { actOut, FIVE, started, walkLevel } from "./companionsTesting";
import { elliParts, nearest } from "./bodies";
import type { ArrivalDef, Id, LevelModule, MomentDef, Outcome, Place, WorldState } from "./contract";
import { createLifecycle, running, staging } from "./lifecycle";
import { lengthOf } from "./moments";
import { applyOutcome, arrivalAt, arrive, commitStaged, failAttempt, interact, reach, restoreSave, returnToCheckpoint, snapshot, startLevel } from "./state";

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

describe("the playthrough while a moment is staged", () => {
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
