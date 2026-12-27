// The invented work yard played through its rules, as the player would: each thing done with Elli's
// whole body, what the staged moments show and what they leave when they are cut short, and the gate
// lifted by hanging from its pole, driven by the traversal rules with the toy physics of
// ../traversal/testing.ts.
import { describe, expect, it } from "vitest";
import { NO_INTENT } from "../traversal/intent";
import type { Hanging } from "../traversal/step";
import { groundBelow, roomFor } from "../traversal/terrain";
import { keys, last, play as playSim, seconds, simOn, untilHang, type Sim } from "../traversal/testing";
import { gather } from "./companions";
import type { GestureKind, Id, LevelState, Place } from "./contract";
import yard from "./fixtures/work-yard.level";
import { heldIn, lengthOf, play, shownIn, stage, watched, type Staging } from "./moments";
import { worldTerrain } from "./reach";
import { HANGS_S, arrivalAt, arrive, commitStaged, interact, offerAt, restoreSave, returnToCheckpoint, snapshot, startLevel, type Staged, type Step } from "./state";
import { validateLevel } from "./validate";
import { topOf } from "./work";

const BY_THE_AXE: Place = { location: "yard", x: -5.4, z: 3.6 };
const BY_THE_BENCH: Place = { location: "yard", x: -3.4, z: 3.1 };
const BY_THE_CHEST: Place = { location: "yard", x: -1.6, z: -3 };
const BY_THE_AUGER: Place = { location: "yard", x: -5.4, z: -3.2 };
const UNDER_THE_POLE: Place = { location: "yard", x: 7.4, z: 3.4 };
const BY_THE_NAIL: Place = { location: "lane", x: 10.2, z: 0 };
const BY_THE_BOARD: Place = { location: "lane", x: 12.6, z: 0 };
const BY_THE_PEG: Place = { location: "lane", x: 16.6, z: 0 };
const BY_THE_POST: Place = { location: "lane", x: 22.6, z: 0 };

function start(): LevelState {
  const s = startLevel(yard);
  if (!s.ok) throw new Error(s.message);
  return s.state;
}
const states = (s: LevelState["world"]) => Object.fromEntries(Object.entries(s.objects).map(([id, o]) => [id, o.state]));
const gestureOf = (id: Id): GestureKind | undefined => yard.interactions!.find((i) => i.id === id)!.gesture;
/** Presses Interact at `at`, facing what it is offered, which must be `id`. */
function press(s: LevelState, id: Id, at: Place): Step {
  const target = yard.interactions!.find((i) => i.id === id)?.target;
  const to = target && "object" in target ? s.world.objects[target.object]!.place : null;
  const facing = to && typeof to === "object" ? { x: to.x - at.x, z: to.z - at.z } : null;
  expect(offerAt(yard, s, at, { facing })?.id).toBe(id);
  const step = interact(yard, s, id, at);
  expect(step.events.filter((e) => e.kind === "ignored" || e.kind === "error")).toEqual([]);
  return step;
}
function staged(step: Step): Staged {
  const e = step.events.find((x) => x.kind === "staged");
  if (e?.kind !== "staged") throw new Error("nothing staged");
  return e.staged;
}
/** Plays what `held` waits for to its end from `s`, and gives what each of its beats showed, and the world after it. */
function watch(s: LevelState, held: Staged) {
  const company = gather(yard, s, UNDER_THE_POLE, "start");
  let now: Staging = stage(yard, s, company, held.moment)!.staging;
  const beats = [{ staging: now, shown: shownIn(yard, s.world, now), faces: watched(yard, now) }];
  for (let i = 0; i < 60 * 20; i++) {
    const next = play(yard, s, company, now, 1 / 60);
    if (next.over) break;
    if (next.staging.beat !== now.beat) beats.push({ staging: next.staging, shown: shownIn(yard, s.world, next.staging), faces: watched(yard, next.staging) });
    now = next.staging;
  }
  return { beats, after: commitStaged(yard, s, held).state };
}
const opened = () => watch(start(), staged(arrive(yard, start(), "pole-pulled", UNDER_THE_POLE))).after;

describe("the work yard", () => {
  it("is a valid level", () => {
    expect(validateLevel(yard, { file: "work-yard" }).problems).toEqual([]);
  });

  it("has every gesture, each tried once in play", () => {
    expect(new Set(yard.interactions!.map((i) => i.gesture))).toEqual(new Set(["strike", "heave", "bore", undefined]));
  });

  it("splits the bench at the second blow of the axe, which only a moment shows until it is over", () => {
    let s = start();
    expect(offerAt(yard, s, BY_THE_BENCH)).toBeNull();
    s = interact(yard, s, "take:axe", BY_THE_AXE).state;
    expect(gestureOf("strike-bench")).toBe("strike");
    s = press(s, "strike-bench", BY_THE_BENCH).state;
    expect(s.world.objects.bench!.state).toBe("whole");
    const blow = press(s, "strike-bench", BY_THE_BENCH);
    expect(blow.state.world.objects.bench!.state).toBe("whole");
    const { beats, after } = watch(blow.state, staged(blow));
    expect(beats.map((b) => b.shown.objects.bench!.state)).toEqual(["split", "split"]);
    expect(beats[0]!.faces).toMatchObject({ x: -3.4, z: 2.6 });
    expect(after.world.objects.bench!.state).toBe("split");
    // She carries the axe all through it, and still does.
    expect(beats.every((b) => heldIn(yard, blow.state.world, b.shown) === "axe")).toBe(true);
    expect(after.world.carrying).toBe("axe");
  });

  it("brings back the whole bench when the moment that splits it is cut short", () => {
    const s = press(interact(yard, start(), "take:axe", BY_THE_AXE).state, "strike-bench", BY_THE_BENCH).state;
    const cut = press(s, "strike-bench", BY_THE_BENCH).state;
    const reloaded = restoreSave(yard, JSON.parse(JSON.stringify(snapshot(cut))));
    if (!reloaded.ok) throw new Error(reloaded.message);
    for (const back of [returnToCheckpoint(cut).state, reloaded.state]) {
      expect(back.world.objects.bench!.state).toBe("whole");
      expect(states(back.world)).toEqual(states(start().world));
    }
  });

  it("shuts the chest with bare fists, and offers that only with her hands empty", () => {
    const s = start();
    expect(gestureOf("strike-lid")).toBe("strike");
    const done = press(s, "strike-lid", BY_THE_CHEST);
    expect(done.state.world.objects.chest!.state).toBe("shut");
    expect(done.events.some((e) => e.kind === "staged")).toBe(false);
    expect(offerAt(yard, interact(yard, s, "take:axe", BY_THE_AXE).state, BY_THE_CHEST)?.id).not.toBe("strike-lid");
    // The blow lands on the lid as it stands.
    const chest = yard.objects!.find((o) => o.id === "chest")!;
    expect(topOf(chest, "ajar")).toBeCloseTo(0.55);
    expect(topOf(chest, "shut")).toBeCloseTo(0.48);
  });

  it("bores the barrel, which runs beat by beat into the trough she turns to", () => {
    const s = start();
    expect(gestureOf("bore")).toBe("bore");
    const { beats, after } = watch(s, staged(press(s, "bore", BY_THE_AUGER)));
    expect(beats.map((b) => [b.shown.objects.jet!.state, b.shown.objects.trough!.state])).toEqual([["running", "empty"], ["running", "full"]]);
    expect(states(after.world)).toMatchObject({ jet: "running", trough: "full" });
    expect(offerAt(yard, after, BY_THE_AUGER)?.id).not.toBe("bore");
  });

  it("strikes the nail in: it goes from her hands as it lands, and from the world as the moment ends", () => {
    const s = interact(yard, opened(), "take:nail", BY_THE_NAIL).state;
    expect(gestureOf("strike-nail")).toBe("strike");
    const blow = press(s, "strike-nail", BY_THE_BOARD);
    const { beats, after } = watch(blow.state, staged(blow));
    expect(blow.state.world.carrying).toBe("nail");
    expect(heldIn(yard, blow.state.world, beats[0]!.shown)).toBeNull();
    expect(beats[0]!.shown.objects.board!.state).toBe("nailed");
    expect(after.world.carrying).toBeNull();
    expect(after.world.objects.nail!.place).toBe("gone");
    expect(after.world.objects.board!.state).toBe("nailed");
  });

  it("heaves the peg out in two pulls, and the bar goes up a beat later", () => {
    let s = opened();
    expect(gestureOf("heave")).toBe("heave");
    s = press(s, "heave", BY_THE_PEG).state;
    expect(s.world.objects.peg!.state).toBe("loose");
    const { beats, after } = watch(s, staged(press(s, "heave", BY_THE_PEG)));
    expect(beats.map((b) => [b.shown.objects.peg!.state, b.shown.objects.bar!.state, b.faces?.x])).toEqual([["out", "down", undefined], ["out", "up", 19]]);
    expect(after.world.objects.bar!.state).toBe("up");
    expect(interact(yard, after, "finish", BY_THE_POST).events).toContainEqual({ kind: "ended", ending: "at-the-post" });
  });

  it("has moments short enough to watch, and none that never end", () => {
    for (const m of yard.moments!) expect(lengthOf(m)).toBeLessThan(3);
  });
});

describe("the pole", () => {
  const under = (): Sim => simOn(worldTerrain(yard, start().world), { ...UNDER_THE_POLE, y: 0 }, "iso", { x: 0, z: 1 });
  /** How long she has hung still at each frame from where `w` is, held by `intent`, until the arrival comes. */
  function untilArrival(w: Sim, intent = NO_INTENT, limit = seconds(4)): number | null {
    let time = 0;
    for (let i = 0; i < limit; i++) {
      playSim(w, intent, 1);
      const mode = w.s.mode;
      time = mode.kind === "hang" ? time + 1 / 60 : 0;
      const hanging = mode.kind === "hang" ? { shape: mode.hold.shape, time, still: (mode as Hanging).pace === 0 } : null;
      if (arrivalAt(yard, start(), { location: "yard", ...w.feet }, w.s.mode.kind === "ground", hanging)) return time;
    }
    return null;
  }

  it("is out of a standing reach, and she catches its end by jumping", () => {
    expect(untilArrival(under(), NO_INTENT, seconds(2))).toBeNull();
    const w = under();
    playSim(w, keys("Space"), 1);
    untilHang(w, NO_INTENT);
    expect(w.s.mode).toMatchObject({ kind: "hang", hold: { shape: "pole-end" } });
  });

  it("dips once she hangs from it a moment, not as she catches it", () => {
    const w = under();
    playSim(w, keys("Space"), 1);
    untilHang(w, NO_INTENT);
    const after = untilArrival(w);
    expect(after).not.toBeNull();
    expect(after!).toBeGreaterThanOrEqual(HANGS_S - 0.02);
    expect(after!).toBeLessThan(HANGS_S + 0.3);
  });

  it("doesn't dip while she goes along it, and does once she stops", () => {
    const w = simOn(worldTerrain(yard, start().world), { x: 7.4, y: 0, z: 2.75 }, "iso", { x: 0, z: 1 });
    playSim(w, keys("Space"), 1);
    untilHang(w, NO_INTENT);
    expect(last(w).canMove).toBe(true);
    const from = w.feet.z;
    expect(untilArrival(w, keys("KeyS", "KeyA"), seconds(1.4))).toBeNull();
    expect(w.s.mode.kind).toBe("hang");
    expect(Math.abs(w.feet.z - from)).toBeGreaterThan(0.3);
    expect(untilArrival(w)).not.toBeNull();
  });

  it("lifts the gate at its other end, and the way is free once the moment is over", () => {
    const held = staged(arrive(yard, start(), "pole-pulled", UNDER_THE_POLE));
    const { beats, after } = watch(start(), held);
    expect(beats.map((b) => [b.shown.objects.pole!.state, b.shown.objects.gate!.state])).toEqual([["dipped", "down"], ["dipped", "up"]]);
    const closed = (s: LevelState) => !roomFor(worldTerrain(yard, s.world), { x: 7.5, y: 0.1, z: -0.2 }, { x: 8.2, y: 1.2, z: 0.2 });
    expect(closed(start())).toBe(true);
    expect(closed(after)).toBe(false);
    expect(groundBelow(worldTerrain(yard, after.world), 7.8, 0, 1)).toBeCloseTo(0);
    // It happens once.
    expect(arrivalAt(yard, after, UNDER_THE_POLE, false, { shape: "pole-end", time: 3, still: true })).toBeNull();
  });
});
