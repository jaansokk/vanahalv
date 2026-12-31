// The hints where she can't get on by doing one more thing in the same room: what stirs has to stir where she is,
// and lead on from there. A hint isn't asked where she stands, so the level notes it, and that is easily broken.
import { describe, expect, it } from "vitest";
import type { Id, LevelState, Spot } from "@vanahalv/level";
import level from "../mjp01007.level";
import { guideTurns, guideWay, hasLanded, inputFor, routeFor, runAt, startRun, stepFor, stepRun, timingOf, type GuideRun } from "../../guidance";
import { locationAt } from "../../place";
import { arrivalAt, arrive } from "../../state";
import { FLOOR, TABLE } from "./room";
import { STANDS, through } from "./through";
import { BLOCK, by, FENCE, FIRE, HE_WAITS, POOR_DOOR, RICH_DOOR, STEP } from "./way";

const steps = through(level);
const at = (name: string) => steps.find((s) => s.name === name)!.state;
const [byTheCoals, byTheStool] = [STANDS.byTheCoals, STANDS.byTheStool].map(([x, z]) => ({ x, z, y: FLOOR }));
const atTheFarEnd = { ...by(TABLE.right + 0.6, TABLE.z + 1), y: FLOOR };
const byTheStep = { x: STEP.x - 0.6, z: STEP.z + 0.9 };
const byTheRail = { x: FENCE + 1.2, z: 1 };

/** The world once she has come to `feet`, and what hints there. */
function hintAt(from: LevelState, feet: Spot): { hint: Id | null; seen: boolean; state: LevelState } {
  const place = { location: locationAt(level.locations, { y: 0, ...feet })!, y: 0, ...feet };
  let state = from;
  // One thing comes after another, up to a staged moment: the rich brother may set off with her first.
  for (;;) {
    const next = arrivalAt(level, state, place, true);
    const then = next ? arrive(level, state, next.id, place).state : state;
    if (then === state) break;
    state = then;
  }
  return { hint: stepFor(level, state)?.id ?? null, seen: inputFor(level, state, place).stirReady(), state };
}

describe("the raven", () => {
  /** Where it comes down with her standing at `feet`, when something held it up, whether it is gone in the end, and from how high up. */
  function flies(id: string, step: string, feet: Spot) {
    const state = at(step);
    const place = { location: locationAt(level.locations, { y: 0, ...feet })!, y: 0, ...feet };
    const guide = level.guidance!.guides.find((g) => g.id === id)!;
    const way = guideWay(level, state.world, []);
    let run: GuideRun | null = startRun(routeFor(level, state, guide, place, new Set(), () => true)!, guide.speed, guideTurns(guide));
    const stood: Spot[] = [];
    const held: number[] = [];
    let high = 0;
    for (let t = 0; run && t < 60; t += 1 / 30) {
      const { x, y, z } = runAt(run, place);
      high = y;
      if (run.held) held.push(t);
      if (hasLanded(run) && !stood.some((s) => Math.hypot(s.x - x, s.z - z) < 0.1)) stood.push({ x, y, z });
      run = stepRun(run, 1 / 30, place, way);
    }
    return { stood, held, gone: run === null, high };
  }

  it.each([
    ["on the lane", { x: -20, z: 0 }],
    ["in the yard", { x: -34, z: -5 }],
    ["still by the rail", { x: FENCE - 1, z: 0 }],
  ])("comes down on the fence by the lane and on the block before his porch, and is off over the forest, with her %s", (_, feet) => {
    const { stood, held, gone, high } = flies("raven-to-the-windows", "on-the-lane", feet);
    // On a stake of the low fence, and on the block's top.
    expect(stood).toMatchObject([{ y: 0.97, z: -3.4 }, { ...BLOCK, y: 0.56 }]);
    expect([held, gone]).toEqual([[], true]);
    expect(high).toBeGreaterThan(5);
  });

  it("goes on from his porch to the snow under his windows and to the spruce by the fire", () => {
    const { stood, held, gone } = flies("raven-to-the-fire", "refused", { x: RICH_DOOR.x, z: RICH_DOOR.z + 1.4 });
    expect(stood).toHaveLength(2);
    expect(Math.hypot(stood[1]!.x - FIRE.x, stood[1]!.z - FIRE.z)).toBeLessThan(7);
    expect([held, gone]).toEqual([[], true]);
  });
});

describe("the hints about the feast", () => {
  it.each([
    ["out in the yard before any bowl is filled, with one or without", "the-new-house", byTheStep, "back-in-with-it-first-bowl"],
    ["by the rail between two bowls", "the-first-bowl", byTheRail, "back-in-with-it-enough"],
    ["by the coals, with all the bowls laid", "enough", byTheCoals!, "go-out-to-them"],
    ["at the table's far end then", "enough", atTheFarEnd, "go-out-to-them"],
    ["by the step then", "enough", byTheStep, "call-them-in"],
    ["by the rail then, where they come in under it once she lays it up", "enough", byTheRail, "lift-it-for-them"],
    ["by the step, with the choice before her", "the-choice", byTheStep, "in-at-the-door-or-out"],
    ["by the stool then", "the-choice", byTheStool!, "his-place-or-the-rail"],
    ["by the rail then", "the-choice", byTheRail, "the-rail-or-his-place"],
  ])("stir where she sees it: %s", (_, step, feet, hint) => {
    const now = hintAt(at(step), feet);
    expect(now).toMatchObject({ hint, seen: true });
  });

  it("start over as she goes out at the door, and not as she goes to and fro by it or halfway to the rail", () => {
    const outside = hintAt(at("enough"), byTheStep).state;
    expect(hintAt(outside, { x: POOR_DOOR.x, z: POOR_DOOR.z, y: FLOOR }).hint).toBe("call-them-in");
    const choice = hintAt(at("the-choice"), byTheRail).state;
    expect(hintAt(choice, { x: FENCE + 5, z: 1 }).hint).toBe("the-rail-or-his-place");
    expect(hintAt(choice, { x: HE_WAITS.x, z: HE_WAITS.z + 1.4 }).hint).toBe("in-at-the-door-or-out");
  });

  it("point whoever has gone up to the guests to the rail between them, and to the step once she is back there", () => {
    const { hint, state } = hintAt(at("enough"), byTheRail);
    const { target } = level.guidance!.steps.find((s) => s.id === hint)!;
    const rail = "place" in target ? target.place : null;
    expect(Math.hypot(rail!.x - byTheRail.x, rail!.z - byTheRail.z)).toBeLessThan(1.5);
    expect(hintAt(state, byTheStep).hint).toBe("call-them-in");
  });

  it("don't keep her waiting", () => {
    expect(timingOf(level).stir).toBe(10);
  });
});
