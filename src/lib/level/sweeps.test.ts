// Sweeps: the rhythm of one that goes over the ground like the hand of a clock, how it waits through
// the reaction window, comes out and draws back, where it touches Elli and where it doesn't, how it is
// held, and what an interaction reads of it. And that it can be jumped: her real jump against it, from
// where it starts to catch her out to its tip.
import { afterEach, describe, expect, it } from "vitest";
import { ELLI, body, setBody, type Vec3 } from "../traversal/body";
import { DT, keys, levelWith, play, simOn } from "../traversal/testing";
import { terrainOf } from "../traversal/terrain";
import { NO_INTENT } from "../traversal/intent";
import { defineLevel, type LevelModule, type LevelState, type SweepDef, type WorldState } from "./contract";
import { REACTION_S } from "./movers";
import { interact, offerAt, offers, startLevel } from "./state";
import { SWEEPS, WHIP, deathOf, fairFrom, grappled, gripOf, jumpWindow, knotAt, readSweeps, restartSweeps, spineOf, stepHeld, stepSweeps, stillSweeps, sweptBy, takes, tipLift, type Sweeps } from "./sweeps";
import { validateLevel } from "./validate";

const ROPE: SweepDef = {
  id: "rope",
  name: "rope",
  location: "yard",
  root: { x: 0, y: 0.25, z: -2 },
  length: 2.8,
  from: -75,
  to: 75,
  catches: { fail: "caught" },
  active: (ctx) => ctx.world.facts.rope !== "in",
  held: (ctx) => (typeof ctx.world.facts.at === "number" ? { angle: ctx.world.facts.at, along: 2, taut: ctx.world.facts.taut === true, pulls: ctx.world.facts.pulls as number } : null),
};

const yard = (rope: Partial<SweepDef> = {}): LevelModule =>
  defineLevel({
    format: 1,
    id: "test-yard",
    revision: 1,
    title: "t",
    languages: ["en"],
    strings: { en: { t: "Yard", rope: "Rope", caught: "Caught", peg: "Peg it", pull: "Pull" } },
    locations: [{ id: "yard", name: "t", kind: "exterior", view: "iso", area: { x: [-3, 3], z: [-2, 2] } }],
    shapes: [{ id: "ground", at: [0, -0.1, 0], size: [8, 0.2, 8], colour: "#888", solid: true }],
    sweeps: [{ ...ROPE, ...rope }],
    interactions: [
      { id: "peg", target: { sweep: "rope" }, prompt: "peg", offered: (ctx) => !ctx.sweep("rope")!.held, act: (ctx) => ({ facts: { at: ctx.sweep("rope")!.angle, along: ctx.sweep("rope")!.near!.along } }) },
      { id: "pull", target: { sweep: "rope" }, prompt: "pull", offered: (ctx) => ctx.sweep("rope")!.held, act: (ctx) => ({ facts: { pulls: ((ctx.world.facts.pulls as number) ?? 0) + 1 } }) },
    ],
    checkpoints: [{ id: "start", location: "yard", at: { x: 0, z: 1.8 } }],
    start: "start",
    endings: [{ id: "end", text: "t" }],
    facts: { pulls: 0 },
  });

const begin = (module: LevelModule): LevelState => {
  const started = startLevel(module);
  if (!started.ok) throw new Error(started.message);
  return started.state;
};
const withFacts = (s: LevelState, facts: WorldState["facts"]): LevelState => ({ ...s, world: { ...s.world, facts: { ...s.world.facts, ...facts } } });

/** The sweeps `seconds` of play on, frame by frame. */
function run(module: LevelModule, s: Sweeps, seconds: number, state: LevelState, grip: string | null = null): Sweeps {
  for (let i = 0; i < Math.round(seconds / DT); i++) s = stepSweeps(module, s, DT, state, grip);
  return s;
}

const level = yard();
const state = begin(level);
const def = level.sweeps![0]!;
const OUT = REACTION_S + SWEEPS.out;
const now = (s: Sweeps) => readSweeps(level, s, null).rope!;
/** A spot on the ground `r` metres from its root, `angle` degrees round. */
const spot = (r: number, angle: number, y = 0) => ({ x: Math.sin((angle * Math.PI) / 180) * r, y, z: -2 + Math.cos((angle * Math.PI) / 180) * r });

describe("a sweep's rhythm", () => {
  it("waits in its root through the reaction window, comes out, and lies still where it starts", () => {
    let s = run(level, restartSweeps(level, state), REACTION_S - 0.1, state);
    expect(now(s)).toMatchObject({ out: 0, resting: false, angle: -75 });
    s = run(level, s, 0.4, state);
    expect(now(s).out).toBeGreaterThan(0.3);
    expect(now(s).out).toBeLessThan(0.7);
    expect(now(s).resting).toBe(false);
    s = run(level, s, SWEEPS.out, state);
    expect(now(s)).toMatchObject({ out: 1, resting: true, telling: false, held: false, angle: -75 });
  });

  it("goes across in its pass, rests, and comes back, over and over", () => {
    const at = (seconds: number) => now(run(level, restartSweeps(level, state), OUT + seconds, state)).angle;
    const { pass, rest } = SWEEPS;
    expect(at(rest - 0.1)).toBe(-75);
    expect(Math.abs(at(rest + pass / 2))).toBeLessThan(5);
    expect(at(rest + pass + 0.1)).toBe(75);
    expect(at(2 * rest + pass - 0.1)).toBe(75);
    expect(Math.abs(at(2 * rest + 1.5 * pass))).toBeLessThan(5);
    expect(at(2 * (rest + pass) + 0.1)).toBe(-75);
    expect(Math.abs(at(2 * (rest + pass) + rest + pass / 2))).toBeLessThan(5);
  });

  it("goes evenly, and never past either end, its tip no further than its root", () => {
    let s = run(level, restartSweeps(level, state), OUT, state);
    let was = now(s).angle;
    let fastest = 0;
    for (let i = 0; i < 12 / DT; i++) {
      s = stepSweeps(level, s, DT, state);
      const is = now(s).angle;
      fastest = Math.max(fastest, Math.abs(is - was) / DT);
      was = is;
      for (const k of spineOf(def, s.going.rope!)) {
        const angle = (Math.atan2(k.x, k.z + 2) * 180) / Math.PI;
        if (k.r > 0) expect(Math.abs(angle)).toBeLessThanOrEqual(75 + 1e-6);
      }
    }
    expect(fastest).toBeGreaterThan(150 / SWEEPS.pass);
    expect(fastest).toBeLessThan((150 / SWEEPS.pass) * 1.2);
  });

  it("lifts its tip at the end of each rest, and has it down again as it goes", () => {
    const lift = (seconds: number) => tipLift(def, run(level, restartSweeps(level, state), OUT + seconds, state).going.rope!);
    expect(lift(SWEEPS.rest - SWEEPS.tell - 0.1)).toBe(0);
    expect(lift(SWEEPS.rest - 0.1)).toBe(1);
    expect(lift(SWEEPS.rest + SWEEPS.ramp + 0.1)).toBe(0);
    expect(lift(2 * SWEEPS.rest + SWEEPS.pass - 0.1)).toBe(1);
  });

  it("starts the same after every restart, and stands still while no play runs", () => {
    const again = (first: number) => run(level, restartSweeps(level, state), first, state);
    const s = again(7.3);
    expect(restartSweeps(level, state)).toEqual(restartSweeps(level, state));
    expect(run(level, restartSweeps(level, state), 7.3, state)).toEqual(s);
    expect(stepSweeps(level, s, 0, state)).toEqual(s);
  });

  it("keeps the level's own pass and rest", () => {
    const quick = yard({ pass: 1.5, rest: 1 });
    const s = run(quick, restartSweeps(quick, state), OUT + 1 + 1.5 + 0.1, state);
    expect(readSweeps(quick, s, null).rope).toMatchObject({ angle: 75, resting: true });
  });
});

describe("a sweep that is there only while the level says", () => {
  it("draws back into its root as it stops, touching no one, and starts again when it is back", () => {
    const gone = withFacts(state, { rope: "in" });
    let s = run(level, restartSweeps(level, state), OUT + SWEEPS.rest + 1, state);
    expect(sweptBy(level, state, spot(2, now(s).angle), s)).not.toBeNull();
    s = run(level, s, SWEEPS.out / 2, gone);
    expect(now(s).out).toBeCloseTo(0.5, 1);
    expect(now(s).resting).toBe(false);
    expect(sweptBy(level, gone, spot(1, now(s).angle), s)).toBeNull();
    // Called back halfway in, it goes all the way in first, so it never sets off again without its sign.
    s = run(level, s, SWEEPS.out / 2 + 0.05, state);
    expect(now(s).out).toBeLessThan(0.15);
    s = run(level, s, SWEEPS.out, state);
    expect(now(s)).toMatchObject({ out: 1, resting: true, angle: -75 });
  });

  it("stays in its root while it isn't there", () => {
    const gone = withFacts(state, { rope: "in" });
    expect(now(run(level, restartSweeps(level, gone), 5, gone)).out).toBe(0);
  });

  it("holds a check that throws as false", () => {
    const broken = yard({
      active: () => {
        throw new Error("no");
      },
    });
    expect(readSweeps(broken, run(broken, restartSweeps(broken, state), 5, state), null).rope!.out).toBe(0);
  });
});

describe("what touches Elli", () => {
  const resting = run(level, restartSweeps(level, state), OUT + 0.2, state);

  it("is its body against hers, and nothing beside it", () => {
    expect(sweptBy(level, state, spot(2, -75), resting)).toEqual({ by: "rope", text: "caught" });
    expect(sweptBy(level, state, spot(2, -65), resting)).toBeNull();
    expect(sweptBy(level, state, spot(2.8 + body.radius - 0.1, -75), resting)).not.toBeNull();
    expect(sweptBy(level, state, spot(2.8 + body.radius, -75), resting)).toBeNull();
  });

  it("is only what is higher than her feet", () => {
    const top = knotAt(def, resting.going.rope!, 2 / 2.8);
    expect(top.y + top.high / 2).toBeLessThan(0.15);
    expect(sweptBy(level, state, spot(2, -75, top.y + top.high / 2), resting)).toBeNull();
    expect(sweptBy(level, state, spot(2, -75, 0.02), resting)).not.toBeNull();
  });

  it("is nothing near its root, where no jump would clear it", () => {
    const fair = fairFrom(def);
    expect(sweptBy(level, state, spot(fair - 0.02, -75), resting)).toBeNull();
    expect(sweptBy(level, state, spot(fair + 0.02, -75), resting)).not.toBeNull();
    // Unless the level says it catches there too.
    const close = yard({ catches: { fail: true, close: true } });
    for (const r of [0.4, fair - 0.02, fair + 0.02]) expect(sweptBy(close, state, spot(r, -75), resting), `${r}`).not.toBeNull();
  });

  it("is nothing while it comes out, once it is held, once the level has ended, or without a catch", () => {
    const coming = run(level, restartSweeps(level, state), REACTION_S + SWEEPS.out * 0.9, state);
    expect(sweptBy(level, state, spot(1.5, -75), coming)).toBeNull();
    const held = withFacts(state, { at: -75 });
    // At once, before the next frame has it lie held.
    expect(sweptBy(level, held, spot(2, -75), resting)).toBeNull();
    expect(sweptBy(level, held, spot(2, -75), stepSweeps(level, resting, DT, held))).toBeNull();
    expect(sweptBy(level, { ...state, world: { ...state.world, ending: "end" } }, spot(2, -75), resting)).toBeNull();
    const tame = yard({ catches: undefined });
    expect(sweptBy(tame, state, spot(2, -75), resting)).toBeNull();
  });
});

describe("a sweep that is held", () => {
  it("lies still at the angle the level holds it, and is back there at once after a restore", () => {
    const held = withFacts(state, { at: 75 });
    let s = run(level, restartSweeps(level, state), OUT + SWEEPS.rest + SWEEPS.pass + 0.3, state);
    s = run(level, s, 10, held);
    expect(now(s)).toMatchObject({ out: 1, held: true, resting: true, telling: false, angle: 75 });
    expect(now(restartSweeps(level, held))).toMatchObject({ out: 1, held: true, angle: 75 });
    expect(tipLift(def, s.going.rope!)).toBe(0);
  });

  it("comes round to that angle in a moment, wherever it was", () => {
    const held = withFacts(state, { at: 0 });
    let s = run(level, restartSweeps(level, state), OUT + 0.2, state);
    s = stepSweeps(level, s, DT, held);
    expect(now(s).angle).toBeGreaterThan(-75);
    expect(now(s).angle).toBeLessThan(-65);
    expect(now(run(level, s, 0.5, held)).angle).toBe(0);
  });

  it("runs straight from its root to where it is fixed once it is pulled taut, and lies slack after a pull", () => {
    const held = withFacts(state, { at: 0 });
    const high = (s: Sweeps) => knotAt(def, s.going.rope!, 1 / 2.8).y;
    let s = restartSweeps(level, held);
    const slack = high(s);
    expect(slack).toBeLessThan(0.08);
    const taut = run(level, s, 0.3, withFacts(held, { taut: true }));
    expect(high(taut)).toBeGreaterThan(slack + 0.05);
    // Straight: halfway to where it is fixed it is halfway down from its hole.
    const [hole, mid, end] = [0, 1, 2].map((r) => knotAt(def, taut.going.rope!, r / 2.8).y) as [number, number, number];
    expect(mid).toBeCloseTo((hole + end) / 2, 1);
    // Slack, it lies in a bend beside that line, but not where it is fixed.
    const beside = (now: Sweeps, r: number) => Math.abs(knotAt(def, now.going.rope!, r / 2.8).x);
    expect(beside(s, 1)).toBeGreaterThan(0.1);
    expect(beside(s, 2)).toBeLessThan(0.01);
    expect(beside(taut, 1)).toBeLessThan(0.01);
    // One pull more: taut for a moment, then slack.
    const pulled = withFacts(held, { pulls: 1 });
    s = run(level, s, 0.3, pulled);
    expect(s.going.rope!.taut).toBe(1);
    s = run(level, s, 1, pulled);
    expect(s.going.rope!.taut).toBe(0);
    // A restore after the pull doesn't pull again.
    expect(run(level, restartSweeps(level, pulled), 0.3, pulled).going.rope!.taut).toBe(0);
  });

  it("draws back once it is let go, and starts again from its root", () => {
    let s = restartSweeps(level, withFacts(state, { at: 0 }));
    s = run(level, s, SWEEPS.out + REACTION_S + SWEEPS.out + 0.1, state);
    expect(now(s)).toMatchObject({ held: false, resting: true, angle: -75 });
  });
});

describe("Interact with a sweep", () => {
  const at = { location: "yard", ...spot(2, -60) };
  const resting = run(level, restartSweeps(level, state), OUT + 0.2, state);

  it("is offered at the nearest point of its body, while it lies still", () => {
    const offer = offerAt(level, state, at, { sweeps: resting })!;
    expect(offer).toMatchObject({ id: "peg", sweep: "rope" });
    expect(offer.place!.x).toBeCloseTo(spot(2 * Math.cos((15 * Math.PI) / 180), -75).x, 1);
    expect(offer.place!.z).toBeCloseTo(spot(2 * Math.cos((15 * Math.PI) / 180), -75).z, 1);
    // Out of her reach she is offered nothing, and nothing while it goes, comes out, or is about to go.
    expect(offerAt(level, state, { location: "yard", ...spot(2, 0) }, { sweeps: resting })).toBeNull();
    const going = run(level, restartSweeps(level, state), OUT + SWEEPS.rest + 0.4, state);
    expect(offerAt(level, state, { location: "yard", ...spot(2, now(going).angle + 15) }, { sweeps: going })).toBeNull();
    expect(offers(level, state, going)).toEqual([]);
    const coming = run(level, restartSweeps(level, state), REACTION_S + 0.5, state);
    expect(offerAt(level, state, at, { sweeps: coming })).toBeNull();
    const telling = run(level, restartSweeps(level, state), OUT + SWEEPS.rest - 0.3, state);
    expect(now(telling)).toMatchObject({ resting: true, telling: true });
    expect(offerAt(level, state, at, { sweeps: telling })).toBeNull();
  });

  it("keeps the angle it lies at and the point she reached, and then offers what is for a held one", () => {
    const step = interact(level, state, "peg", at, undefined, undefined, resting);
    expect(step.state.world.facts.at).toBe(-75);
    expect(step.state.world.facts.along).toBeCloseTo(2 * Math.cos((15 * Math.PI) / 180), 1);
    const held = stepSweeps(level, resting, DT, step.state);
    expect(offerAt(level, step.state, at, { sweeps: held })?.id).toBe("pull");
    expect(interact(level, step.state, "pull", at, undefined, undefined, held).state.world.facts.pulls).toBe(1);
    expect(interact(level, step.state, "peg", at, undefined, undefined, held).events[0]).toMatchObject({ kind: "ignored" });
  });

  it("always lands once her hand is on its way: it lies still until then", () => {
    let s = run(level, restartSweeps(level, state), OUT + SWEEPS.rest - SWEEPS.tell - 0.02, state);
    expect(offerAt(level, state, at, { sweeps: s })?.id).toBe("peg");
    s = run(level, s, 1.5, state, "rope");
    expect(now(s)).toMatchObject({ resting: true, angle: -75 });
    expect(interact(level, state, "peg", at, undefined, undefined, s).state.world.facts.at).toBe(-75);
    // Let go, it goes on with its rhythm.
    expect(now(run(level, s, SWEEPS.tell, state)).resting).toBe(false);
  });

  it("is taken as lying still where no play runs, as in a check", () => {
    expect(readSweeps(level, stillSweeps(level, state), null).rope).toMatchObject({ out: 1, resting: true, angle: -75 });
    expect(offerAt(level, state, at)?.id).toBe("peg");
    expect(interact(level, state, "peg", at).state.world.facts.at).toBe(-75);
    expect(offers(level, withFacts(state, { rope: "in" }))).toEqual([]);
  });
});

describe("a staged moment", () => {
  it("moves only one that is held, so that a pull shows in it", () => {
    const state = begin(level);
    const free = run(level, restartSweeps(level, state), REACTION_S + 2, state);
    expect(stepHeld(level, free, 1, state)).toBe(free);
    const pegged = withFacts(state, { at: 10 });
    let held = run(level, free, 3, pegged);
    expect(held.going.rope).toMatchObject({ out: 1, held: 10, taut: 0 });
    for (let i = 0; i < 60; i++) held = stepHeld(level, held, DT, withFacts(pegged, { taut: true }));
    expect(held.going.rope!.taut).toBe(1);
  });

  it("says how high its back is, where a hand takes hold of it", () => {
    expect(gripOf(ROPE, SWEEPS.near)).toBeGreaterThan(gripOf(ROPE, ROPE.length));
    expect(gripOf(ROPE, ROPE.length)).toBeGreaterThan(0.05);
  });
});

describe("a sweep that is a whip", () => {
  const lash = yard({ whip: true, rest: 2.4 });
  const whip = lash.sweeps![0]!;
  const start = begin(lash);
  const [REST, PASS] = [2.4, SWEEPS.pass];
  const after = (seconds: number) => run(lash, restartSweeps(lash, start), OUT + seconds, start);
  const end = (s: Sweeps) => knotAt(whip, s.going.rope!, 1);
  /** The way a point of it lies from its root, in degrees. */
  const wayOf = (p: { x: number; z: number }) => (Math.atan2(p.x, p.z + 2) * 180) / Math.PI;

  it("keeps the rhythm of any other, its tip well behind its root as it goes", () => {
    const [plain, lashed] = [yard({ rest: 2.4 }), lash];
    for (const t of [REST - 0.1, REST + PASS / 2, REST + PASS + 0.1, 2 * REST + PASS - 0.1]) {
      const [a, b] = [plain, lashed].map((m) => readSweeps(m, run(m, restartSweeps(m, start), OUT + t, start), null).rope!);
      expect(b!.angle).toBeCloseTo(a!.angle, 6);
    }
    const going = after(REST + PASS / 2);
    const near = knotAt(whip, going.going.rope!, 0.15);
    expect(wayOf(near) - wayOf(end(going))).toBeGreaterThan(12);
  });

  it("bends to and fro as it goes, and shoots past the end before it lies down", () => {
    let furthest = 0;
    let bends = 0;
    for (let t = REST + 0.6; t < REST + PASS + 0.6; t += 0.05) {
      const s = after(t);
      furthest = Math.max(furthest, wayOf(end(s)));
      const line = spineOf(whip, s.going.rope!);
      // How often it bends the other way along its length.
      const turns = line.slice(2).map((p, i) => Math.sign((line[i + 1]!.x - line[i]!.x) * (p.z - line[i + 1]!.z) - (line[i + 1]!.z - line[i]!.z) * (p.x - line[i + 1]!.x)));
      bends = Math.max(bends, turns.slice(1).filter((v, i) => v !== turns[i]).length);
    }
    expect(furthest).toBeGreaterThan(78);
    expect(furthest).toBeLessThan(75 + WHIP.over + 6);
    expect(bends).toBeGreaterThanOrEqual(2);
  });

  it("lies still enough to be struck while its tip searches the air and is never still", () => {
    const rest = [0.7, 0.9, 1.1, 1.3, 1.5].map((t) => after(REST + PASS + t));
    const body = rest.map((s) => knotAt(whip, s.going.rope!, 0.5));
    const tips = rest.map(end);
    const wide = (ps: readonly { x: number; z: number }[]) => Math.max(...ps.flatMap((p) => ps.map((q) => Math.hypot(p.x - q.x, p.z - q.z))));
    expect(wide(body)).toBeLessThan(0.05);
    expect(wide(tips)).toBeGreaterThan(0.15);
    expect(Math.max(...tips.map((p) => p.y))).toBeGreaterThan(0.2);
    for (const s of rest) expect(readSweeps(lash, s, null).rope!.resting).toBe(true);
    // As it comes to rest it still swings, and can't be struck.
    expect(readSweeps(lash, after(REST + PASS + WHIP.settle / 2), null).rope!.resting).toBe(false);
    // It rears before it goes.
    expect(end(after(2 * REST + PASS - 0.1)).y).toBeGreaterThan(0.35);
  });

  it("is reached only where the level says, or anywhere but at its restless end", () => {
    const s = after(1);
    const [tip, root] = [end(s), { x: 0, z: -2 }];
    expect(readSweeps(lash, s, tip).rope!.near!.along).toBeLessThanOrEqual(whip.length - WHIP.end + 0.01);
    const some = yard({ whip: true, reach: [1.2, 1.6] });
    const t = run(some, restartSweeps(some, start), OUT + 1, start);
    expect(readSweeps(some, t, tip).rope!.near!.along).toBeCloseTo(1.6, 2);
    expect(readSweeps(some, t, root).rope!.near!.along).toBeCloseTo(1.2, 2);
  });

  const pegged = withFacts(start, { at: 60 });

  it("slaps about beyond where it is held, and lies still before it, touching no one", () => {
    let s = restartSweeps(lash, pegged);
    const tips: { x: number; y: number; z: number }[] = [];
    const held: { x: number; y: number; z: number }[] = [];
    for (let i = 0; i < 240; i++) {
      s = stepSweeps(lash, s, DT, pegged);
      tips.push(end(s));
      held.push(knotAt(whip, s.going.rope!, 2 / whip.length));
      expect(sweptBy(lash, pegged, { ...end(s), y: 0 }, s)).toBeNull();
    }
    const spread = (ps: typeof tips, k: "x" | "y" | "z") => Math.max(...ps.map((p) => p[k])) - Math.min(...ps.map((p) => p[k]));
    expect(Math.hypot(spread(tips, "x"), spread(tips, "z"))).toBeGreaterThan(0.5);
    expect(spread(tips, "y")).toBeGreaterThan(0.1);
    expect(Math.hypot(spread(held, "x"), spread(held, "z"))).toBeLessThan(0.02);
    // It gets no further away than it is long beyond there.
    for (const p of tips) expect(Math.hypot(p.x - held[0]!.x, p.z - held[0]!.z)).toBeLessThan(0.82);
  });

  it("goes limp, dries and falls to dust once it has died, and is gone once the level takes it away", () => {
    const dying = yard({ whip: true, held: ({ world }) => ({ angle: 60, along: 2, dead: world.facts.dead === true }) });
    const dead = withFacts(pegged, { dead: true });
    let s = run(dying, restartSweeps(dying, pegged), 1, pegged);
    expect(deathOf(s.going.rope!)).toEqual({ limp: 0, dry: 0, dust: 0 });
    s = run(dying, s, SWEEPS.dies * 0.2, dead);
    expect(deathOf(s.going.rope!)).toMatchObject({ limp: 1, dust: 0 });
    const still = knotAt(whip, s.going.rope!, 1);
    s = run(dying, s, SWEEPS.dies * 0.25, dead);
    const then = knotAt(whip, s.going.rope!, 1);
    expect(Math.hypot(then.x - still.x, then.z - still.z)).toBeLessThan(0.02);
    expect(then.wide).toBeLessThan(still.wide * 0.8);
    s = run(dying, s, SWEEPS.dies, dead);
    expect(deathOf(s.going.rope!)).toEqual({ limp: 1, dry: 1, dust: 1 });
    // A save from after it finds it dead already.
    expect(restartSweeps(dying, dead).going.rope!.dead).toBe(1);
    const gone = { ...dying, sweeps: [{ ...dying.sweeps![0]!, active: () => false }] };
    expect(stepSweeps(gone, s, DT, { ...dead }).going.rope!.out).toBe(0);
  });

  it("goes to her hands where she has hold of it, and back as she lets go", () => {
    const s = run(lash, restartSweeps(lash, pegged), 1, pegged);
    const at = { ...spot(1.4, 40, 0.6), share: 1 };
    const inHand = grappled(s, { hold: { sweep: "rope", at } });
    const nearest = Math.min(...spineOf(whip, inHand.going.rope!, 60).map((p) => Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z)));
    expect(nearest).toBeLessThan(0.07);
    // Still fixed where it is held.
    const [a, b] = [s, inHand].map((x) => knotAt(whip, x.going.rope!, 2 / whip.length));
    expect(Math.hypot(a!.x - b!.x, a!.y - b!.y, a!.z - b!.z)).toBeLessThan(0.03);
    expect(grappled(inHand, {})).toEqual(s);
  });

  it("winds round whoever it caught, from the side it touched her on", () => {
    const s = after(REST + PASS / 2);
    const feet = spot(2, readSweeps(lash, s, null).rope!.angle + 3);
    const taken = { ...takes(whip, s.going.rope!, feet, 4), u: 0.42 };
    expect(taken).toMatchObject({ sweep: "rope", seconds: 4 });
    const round = spineOf(whip, grappled(s, { taken }).going.rope!, 90);
    // On every side of her, close to her, and from her shins to her chest.
    const coils = round.filter((p) => Math.hypot(p.x - feet.x, p.z - feet.z) < body.radius + 0.12);
    const sides = new Set(coils.map((p) => Math.floor(((Math.atan2(p.x - feet.x, p.z - feet.z) + Math.PI) / (2 * Math.PI)) * 7.999)));
    expect(sides.size).toBe(8);
    expect(Math.min(...coils.map((p) => p.y))).toBeLessThan(0.45);
    expect(Math.max(...coils.map((p) => p.y))).toBeGreaterThan(0.6 * body.height);
  });
});

describe("the check of a level's sweeps", () => {
  const found = (module: LevelModule) => validateLevel(module).problems.map((p) => `${p.code} ${p.path}`);
  const wall = { id: "wall", at: [1.5, 0.5, 0.5] as const, size: [0.4, 1, 0.4] as const, colour: "#888", solid: true };

  it("passes one over clear ground, and what is for it", () => {
    expect(validateLevel(level).problems).toEqual([]);
  });

  it("refuses numbers that can't be played, and what isn't there", () => {
    expect(found(yard({ length: 9 }))).toEqual(["bad-sweep sweeps[0].length"]);
    expect(found(yard({ pass: 0.4, rest: 0 }))).toEqual(["bad-sweep sweeps[0].pass", "bad-sweep sweeps[0].rest"]);
    expect(found(yard({ from: 0, to: 10 }))).toEqual(["bad-sweep sweeps[0].to"]);
    expect(found(yard({ thick: { root: 0.1, tip: 0.2 } }))).toEqual(["bad-sweep sweeps[0].thick"]);
    for (const along of [Number.NaN, 0, -1, 9]) expect(found(yard({ held: () => ({ angle: 0, along }) }))).toContain("behaviour-error sweeps[0].held");
    expect(found(yard({ held: () => ({ angle: 0, along: 2 }) }))).not.toContain("behaviour-error sweeps[0].held");
    expect(found(yard({ location: "barn" }))).toContain("unknown-reference sweeps[0].root.location");
    expect(found(yard({ catches: { fail: "nothing" } }))).toContain("missing-string sweeps[0].catches.fail");
    expect(found({ ...level, interactions: [{ id: "peg", target: { sweep: "chain" }, prompt: "peg", act: () => ({}) }] })).toEqual(["unknown-reference interactions[0].target"]);
  });

  it("refuses a whip and a reach that are none, and a whip whose bends go through something", () => {
    expect(found(yard({ whip: "yes" as unknown as boolean }))).toEqual(["malformed sweeps[0].whip"]);
    for (const reach of [[0.1, 1], [1.5, 1.2], [1, 9], [1]] as unknown as [number, number][]) expect(found(yard({ reach }))).toEqual(["bad-sweep sweeps[0].reach"]);
    expect(found(yard({ whip: true, reach: [1.2, 1.8] }))).toEqual([]);
    // Just past the end of its arc, where only a whip comes.
    const post = { ...wall, id: "post", at: [2.67, 0.5, -1.62] as const, size: [0.12, 1, 0.12] as const };
    expect(found({ ...level, shapes: [...level.shapes!, post] })).toEqual([]);
    expect(validateLevel({ ...yard({ whip: true }), shapes: [...level.shapes!, post] }).problems).toEqual([{ code: "bad-sweep", path: "sweeps[0]", message: expect.stringContaining('through "post" as it goes to and fro') }]);
  });

  it("refuses one that no jump clears over most of its length, unless it catches no one", () => {
    const slow = { pass: 7, thick: { root: 0.4, tip: 0.4 } };
    expect(validateLevel(yard(slow)).problems).toEqual([{ code: "bad-sweep", path: "sweeps[0]", message: expect.stringContaining("to begin a jump") }]);
    expect(found(yard({ ...slow, catches: undefined }))).toEqual([]);
  });

  it("refuses an arc with something solid in it, out of its location, or over no level ground", () => {
    const blocked = validateLevel({ ...level, shapes: [...level.shapes!, wall] });
    expect(blocked.problems).toEqual([{ code: "bad-sweep", path: "sweeps[0]", message: expect.stringContaining('through "wall"') }]);
    // Over its tip, or behind it, the same wall is in no one's way.
    expect(found({ ...level, shapes: [...level.shapes!, { ...wall, at: [1.5, 1.7, 0.5] }] })).toEqual([]);
    expect(found({ ...level, shapes: [...level.shapes!, { ...wall, at: [2.6, 0.5, 1.6] }] })).toEqual([]);
    expect(found(yard({ length: 4.4 }))).toContain("bad-sweep sweeps[0]");
    expect(found({ ...level, shapes: [{ ...level.shapes![0]!, at: [2, -0.1, 0], size: [5, 0.2, 8] }] })).toEqual(["bad-sweep sweeps[0].floor"]);
    expect(found(yard({ floor: 0.3 }))).toContain("bad-sweep sweeps[0].floor");
  });

  it("doesn't count what can get out of the way of one that comes out later", () => {
    const crate = (states: readonly string[]) => ({ id: "crate", name: "rope", location: "yard", at: { x: 1.5, z: 0.5 }, state: "whole", solidIn: states, boxes: [{ at: [0, 0.3, 0] as const, size: [0.4, 0.6, 0.4] as const }], hiddenIn: ["away"] });
    const later = { active: ({ world }: { world: WorldState }) => world.facts.out === true };
    const through = [{ code: "bad-sweep", path: "sweeps[0]", message: expect.stringContaining('through "crate"') }];
    expect(validateLevel({ ...yard(later), objects: [crate(["whole"])] }).problems).toEqual([]);
    expect(validateLevel({ ...yard({}), objects: [crate(["whole"])] }).problems).toEqual(through);
    expect(validateLevel({ ...yard(later), objects: [{ ...crate(["whole"]), hiddenIn: undefined }] }).problems).toEqual(through);
  });

  it("asks it of every state the level starts with", () => {
    const module: LevelModule = {
      ...level,
      variations: [{ id: "cart", scope: "playthrough", options: ["away", "in-the-way"], default: "away" }],
      objects: [{ id: "cart", name: "rope", boxes: [{ at: [0, 0.4, 0], size: [0.6, 0.8, 0.6] }], location: "yard", at: { x: 2.6, z: 1.6 }, state: "still", solidIn: ["still"] }],
      begin: (ctx) => (ctx.variation.cart === "away" ? {} : { objects: { cart: { place: { location: "yard", x: 0, z: 0 } } } }),
    };
    expect(validateLevel(module).problems).toEqual([{ code: "bad-sweep", path: "sweeps[0]", message: expect.stringMatching(/through "cart".* with cart in-the-way\.$/) }]);
  });

  it("refuses a checkpoint where it comes out and lies, and a hold that says no angle of its arc", () => {
    const under = { ...level, checkpoints: [{ id: "start", location: "yard", at: { x: spot(2, -75).x, z: spot(2, -75).z } }] };
    expect(found(under)).toEqual(["bad-checkpoint checkpoints[0].at"]);
    expect(found(yard({ held: () => ({ angle: 120 }) }))).toEqual(["behaviour-error sweeps[0].held"]);
    expect(found(yard({ held: () => ({ angle: 30 }) }))).toEqual([]);
  });
});

describe("jumping over a sweep", () => {
  afterEach(() => setBody(ELLI.scale));

  /** How high her feet are each frame from the one she jumps in, as the movement rules move her on flat ground. */
  function jump(): number[] {
    const ground = terrainOf(levelWith([{ id: "ground", at: [0, -0.5, 0], size: [40, 1, 40], colour: "#888", solid: true }]));
    const sim = play(simOn(ground, { x: 0, y: 0, z: 0 }), NO_INTENT, 10);
    const feet: Vec3[] = [];
    for (let i = 0; i < 90; i++) {
      play(sim, i === 0 ? keys("Space") : NO_INTENT, 1);
      feet.push({ ...sim.feet });
    }
    return feet.map((f) => f.y);
  }

  /** How it lies in each frame from the last rest before a pass, or the way back, to the end of the rest after it, and which frame the pass begins in. */
  function passOf(module: LevelModule, back: boolean): { poses: Sweeps[]; begins: number } {
    const sweep = module.sweeps![0]!;
    const [pass, rest] = [sweep.pass ?? SWEEPS.pass, sweep.rest ?? SWEEPS.rest];
    // The rest before it, from when it can have settled.
    const before = rest - (sweep.whip ? WHIP.settle : 0) - 0.02;
    let s = run(module, restartSweeps(module, state), OUT + (back ? 2 * rest + pass : rest) - before, state);
    return { poses: Array.from({ length: Math.round((before + pass + rest - 0.02) / DT) }, () => (s = stepSweeps(module, s, DT, state))), begins: Math.round(before / DT) };
  }

  /**
   * The longest run of frames in which she can begin the jump `heights` at `feet` and not be touched as it
   * goes by, in seconds. NaN where it lies against her, or its end finds her, as it rests: there she has to move.
   */
  function windowAt(module: LevelModule, { poses, begins }: ReturnType<typeof passOf>, feet: { x: number; z: number }, heights: number[]): number {
    const sweep = module.sweeps![0]!;
    // How high her feet must be at each frame for it not to touch her: 0 while it isn't under her.
    const caught = (p: Sweeps, y: number) => sweptBy(module, state, { ...feet, y }, p) !== null;
    const rests = begins + Math.round(((sweep.pass ?? SWEEPS.pass) + (sweep.whip ? WHIP.settle : 0)) / DT);
    // It searches slowly, so now and then is enough.
    if (poses.some((p, i) => (i < begins - 1 || i > rests) && i % 8 === 0 && caught(p, 0))) return NaN;
    const need = poses.map((p, i) => {
      if (i < begins - 1 || i > rests || !caught(p, 0)) return 0;
      let [low, high] = [0, 1];
      for (let i = 0; i < 12; i++) caught(p, (low + high) / 2) ? (low = (low + high) / 2) : (high = (low + high) / 2);
      return high;
    });
    const under = need.flatMap((y, i) => (y > 0 ? [i] : []));
    if (under.length === 0) return Infinity;
    // Where it comes back once she could have landed and jumped again, that is another jump.
    const aloft = heights.findIndex((y, i) => i > 2 && y <= 0);
    const jumps: number[][] = [];
    for (const i of under) jumps.length > 0 && i - jumps.at(-1)!.at(-1)! <= aloft ? jumps.at(-1)!.push(i) : jumps.push([i]);
    const windows = jumps.map((frames) => {
      let [longest, sofar] = [0, 0];
      for (let begin = frames[0]! - 60; begin <= frames[0]!; begin++) {
        sofar = frames.every((i) => i >= begin && (heights[i - begin] ?? 0) >= need[i]!) ? sofar + 1 : 0;
        longest = Math.max(longest, sofar);
      }
      return (longest - 1) * DT;
    });
    return Math.min(...windows);
  }

  const cases: [string, Partial<SweepDef>][] = [
    ["as thick, as long and as quick as they come by default", {}],
    ["thick and slow", { thick: { root: 0.3, tip: 0.18 }, pass: 2.8 }],
    ["long and quick, over a short arc", { length: 3.6, from: 100, to: -10, pass: 2 }],
    ["a whip, with its waves, its tip behind and past the end, and its swinging back", { whip: true }],
    ["a long whip that rests long", { whip: true, length: 3.3, from: 70, to: -70, rest: 2.8 }],
  ];
  it.each(cases)("clears it in a jump begun within a third of a second or more, everywhere it can catch her: %s", (_, rope) => {
    const module = yard(rope);
    const sweep = module.sweeps![0]!;
    const heights = jump();
    const fair = fairFrom(sweep);
    // It catches her over most of its length.
    expect(fair).toBeLessThan(sweep.length * SWEEPS.harmless);
    const passes = [false, true].map((back) => passOf(module, back));
    let tried = 0;
    let least = Infinity;
    for (let r = 0.1; r <= sweep.length + body.radius + 0.1; r += 0.1) {
      // A whip goes past both ends of its arc.
      const past = sweep.whip ? [-0.06, 1.06] : [];
      for (const share of [0.05, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 0.95, ...past]) {
        const angle = sweep.from + (sweep.to - sweep.from) * share;
        for (const pass of passes) {
          const w = windowAt(module, pass, spot(r, angle), heights);
          // Where it lies against her at rest she has to move: no jump lasts that long.
          if (Number.isNaN(w)) continue;
          expect(w, `${r.toFixed(1)} m out, at ${angle.toFixed(0)} degrees`).toBeGreaterThanOrEqual(SWEEPS.window);
          if (r < fair - 0.01) expect(w).toBe(Infinity);
          if (w < Infinity) {
            tried++;
            least = Math.min(least, w);
          }
        }
      }
    }
    expect(tried).toBeGreaterThan(100);
    // What the rule reckons is no more than what her jump has.
    expect(least).toBeGreaterThanOrEqual(SWEEPS.window);
    expect(least).toBeLessThan(SWEEPS.window + 0.25);
  });

  it("is harmless further out the thicker and slower it is, and can be made unfair altogether", () => {
    expect(fairFrom({ ...ROPE, thick: { root: 0.4, tip: 0.3 } })).toBeGreaterThan(fairFrom(ROPE));
    expect(fairFrom({ ...ROPE, pass: 4 })).toBeGreaterThan(fairFrom(ROPE));
    expect(fairFrom({ ...ROPE, pass: 9, length: 1.5 })).toBe(Infinity);
    expect(jumpWindow(ROPE, 2.4)).toBeGreaterThan(jumpWindow(ROPE, 1.2));
    expect(jumpWindow(ROPE, 0.2)).toBe(0);
  });
});
