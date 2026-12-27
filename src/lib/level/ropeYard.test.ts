// The invented rope yard, played through: the rope catches Elli, she comes back and jumps over it to
// the peg, pegs the rope while it lies still, and pulls it until the gate is open. And what a save
// keeps of it.
import { describe, expect, it } from "vitest";
import { NO_INTENT } from "../traversal/intent";
import { DT, keys, play, simOn, stick, type Sim } from "../traversal/testing";
import { terrainOf } from "../traversal/terrain";
import type { LevelState, Place } from "./contract";
import yard from "./fixtures/rope-yard.level";
import { REACTION_S } from "./movers";
import { arrivalAt, arrive, failAttempt, interact, objective, offerAt, restoreSave, snapshot, startLevel, type Step } from "./state";
import { SWEEPS, fairFrom, readSweeps, restartSweeps, stepSweeps, sweptBy, type Sweeps } from "./sweeps";
import { validateLevel } from "./validate";

const rope = yard.sweeps![0]!;
const placeOf = (at: { x: number; z: number; y?: number }): Place => ({ location: "yard", x: at.x, z: at.z, ...(at.y ? { y: at.y } : {}) });
const PEG = placeOf(yard.objects!.find((o) => o.id === "peg")!.at);

function start(): LevelState {
  const started = startLevel(yard);
  if (!started.ok) throw new Error(started.message);
  return started.state;
}

/** Elli, the rope and the level's state, stepped together a frame at a time as play does it. */
interface Play {
  elli: Sim;
  sweeps: Sweeps;
  state: LevelState;
}
const begin = (state: LevelState): Play => {
  const c = yard.checkpoints.find((x) => x.id === state.checkpoint)!;
  return { elli: play(simOn(terrainOf(yard), { x: c.at.x, y: 0, z: c.at.z }), NO_INTENT, 2), sweeps: restartSweeps(yard, state), state };
};
const now = (p: Play) => readSweeps(yard, p.sweeps, placeOf(p.elli.feet)).rope!;
const touched = (p: Play) => sweptBy(yard, p.state, p.elli.feet, p.sweeps);

/** Plays on, a frame at a time, until `done`, she is caught or `most` seconds have gone. Says whether it was done. */
function on(p: Play, move: (p: Play) => ReturnType<typeof keys>, done: (p: Play) => boolean, most = 12): boolean {
  for (let i = 0; i < most / DT; i++) {
    if (done(p)) return true;
    p.sweeps = stepSweeps(yard, p.sweeps, DT, p.state);
    play(p.elli, move(p), 1);
    if (touched(p)) return false;
  }
  return false;
}

/** A player who walks to `to`, in the iso view's keys, and jumps each time the rope is nearly there. */
const walker =
  (to: { x: number; z: number }) =>
  (p: Play): ReturnType<typeof keys> => {
    const { x, z } = p.elli.feet;
    const [dx, dz] = [to.x - x, to.z - z];
    const near = now(p).near;
    const r = Math.hypot(x - rope.root.x, z - rope.root.z);
    const close = near !== null && !now(p).resting && r < rope.length + 0.3 && Math.hypot(near.x - x, near.z - z) < 0.75;
    const d = Math.hypot(dx, dz);
    // Up the stick is away from the camera, which looks along (-9.4, -11.5).
    const [fx, fz] = [-0.633, -0.774];
    const want = d < 0.1 ? { x: 0, y: 0 } : { x: (dx * -fz + dz * fx) / d, y: (dx * fx + dz * fz) / d };
    return stick(want.x * 0.5, want.y * 0.5, close);
  };
const there = (to: { x: number; z: number }, within = 0.15) => (p: Play) => Math.hypot(p.elli.feet.x - to.x, p.elli.feet.z - to.z) < within;
const did = (step: Step) => {
  expect(step.events.filter((e) => e.kind === "ignored" || e.kind === "error")).toEqual([]);
  return step.state;
};

describe("the rope yard", () => {
  it("passes the level check", () => {
    expect(validateLevel(yard, { file: "rope-yard" }).problems).toEqual([]);
  });

  it("has its peg where the rope catches her, and its checkpoints where it can't", () => {
    const from = (at: { x: number; z: number }) => Math.hypot(at.x - rope.root.x, at.z - rope.root.z);
    expect(from(PEG)).toBeGreaterThan(fairFrom(rope) + 0.2);
    expect(from(PEG)).toBeLessThan(rope.length);
    for (const c of yard.checkpoints) expect(from(c.at), c.id).toBeGreaterThan(rope.length + 0.3);
  });

  it("catches one who only stands by the peg, and puts everything back as it was", () => {
    const p = begin(start());
    p.elli.feet = { x: PEG.x, y: 0, z: PEG.z };
    expect(on(p, () => NO_INTENT, () => false)).toBe(false);
    expect(touched(p)).toEqual({ by: "rope", text: "rope-hits" });
    // Not before it has come out, lain still and set off.
    expect(p.sweeps.seconds).toBeGreaterThan(REACTION_S + SWEEPS.out + SWEEPS.rest);
    const step = failAttempt(p.state, "rope", "rope-hits", { as: "capture", encounter: "peg-the-rope", module: yard });
    expect(step.events.map((e) => e.kind)).toEqual(["failed", "restored"]);
    expect(step.state.kept).toMatchObject({ attempts: { rope: 1 }, tries: { "peg-the-rope": 1 } });
    expect(step.state.world).toEqual(start().world);
    expect(restartSweeps(yard, step.state)).toEqual(restartSweeps(yard, start()));
  });

  it("can be jumped for as long as she likes", () => {
    const p = begin(start());
    p.elli.feet = { x: PEG.x, y: 0, z: PEG.z };
    // Twelve passes, one jump each.
    expect(on(p, walker(PEG), (q) => q.sweeps.seconds > REACTION_S + SWEEPS.out + 12 * (SWEEPS.rest + SWEEPS.pass), 60)).toBe(true);
    expect(p.elli.drives.filter((d) => d.jumped)).toHaveLength(12);
  });

  it("is played to its end: over the rope to the peg, the rope pegged, pulled twice, and out by the gate", () => {
    const p = begin(start());
    expect(on(p, walker(PEG), there(PEG, 0.4), 30)).toBe(true);
    expect(offerAt(yard, p.state, placeOf(p.elli.feet), { sweeps: p.sweeps })?.id).toBe("take:peg");
    p.state = did(interact(yard, p.state, "take:peg", placeOf(p.elli.feet), undefined, undefined, p.sweeps));
    // Nothing to peg while it is out of her reach, or while it goes.
    expect(offerAt(yard, p.state, placeOf(p.elli.feet), { sweeps: p.sweeps })?.id).not.toBe("drive-peg");
    // She goes and stands beside where it comes to rest, and pegs it there.
    const beside = { x: 1.5, z: -0.95 };
    const offered = (q: Play) => offerAt(yard, q.state, placeOf(q.elli.feet), { sweeps: q.sweeps })?.id;
    expect(on(p, walker(beside), (q) => offered(q) === "drive-peg", 40)).toBe(true);
    expect(now(p)).toMatchObject({ resting: true, telling: false, held: false });
    const angle = now(p).angle;
    expect(Math.abs(angle)).toBe(75);
    p.state = did(interact(yard, p.state, "drive-peg", placeOf(p.elli.feet), undefined, undefined, p.sweeps));
    expect(p.state.world.facts.pegged).toMatchObject({ angle });
    expect(p.state.world.carrying).toBeNull();
    expect(p.state.checkpoint).toBe("rope-pegged");
    expect(objective(yard, p.state)).toBe("open-the-gate");

    // The peg stands in the rope where it lies, and from now on it catches no one.
    const peg = p.state.world.objects["driven-peg"]!.place as Place;
    p.sweeps = stepSweeps(yard, p.sweeps, 0.5, p.state);
    const on2 = readSweeps(yard, p.sweeps, peg).rope!.near!;
    expect(Math.hypot(on2.x - peg.x, on2.z - peg.z)).toBeLessThan(0.02);
    p.elli.feet = { x: peg.x, y: 0, z: peg.z };
    expect(on(p, () => NO_INTENT, () => false, 10)).toBe(false);
    expect(touched(p)).toBeNull();

    // A save finds it pegged, lying where it lay from the first moment.
    const restored = restoreSave(yard, JSON.parse(JSON.stringify(snapshot(p.state))));
    if (!restored.ok) throw new Error(restored.message);
    expect(readSweeps(yard, restartSweeps(yard, restored.state), null).rope).toMatchObject({ out: 1, held: true, resting: true, angle });

    for (const say of ["gate-stirs", "gate-opens"]) {
      expect(offered(p)).toBe("pull-rope");
      expect(arrivalAt(yard, p.state, placeOf({ x: -2.7, z: 0.95 }), true)).toBeNull();
      const step = interact(yard, p.state, "pull-rope", placeOf(p.elli.feet), undefined, undefined, p.sweeps);
      expect(step.events).toContainEqual({ kind: "said", text: say });
      p.state = did(step);
      // It comes taut for a moment, and lies slack again.
      p.sweeps = stepSweeps(yard, p.sweeps, 0.2, p.state);
      expect(p.sweeps.going.rope!.taut).toBe(1);
      for (let i = 0; i < 60; i++) p.sweeps = stepSweeps(yard, p.sweeps, DT, p.state);
      expect(p.sweeps.going.rope!.taut).toBe(0);
    }
    expect(offered(p)).toBeUndefined();
    const out = placeOf({ x: -2.7, z: 0.95 });
    expect(arrivalAt(yard, p.state, out, true)?.id).toBe("out");
    expect(arrive(yard, p.state, "out", out).state.world.ending).toBe("out-of-the-yard");
  });
});
