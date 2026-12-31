// The hints where she can't get on by doing one more thing in the same room: what stirs has to stir where she is,
// and lead on from there. A hint isn't asked where she stands, so the level notes it, and that is easily broken.
import { describe, expect, it } from "vitest";
import type { Id, LevelState, Spot } from "@vanahalv/level";
import level from "../mjp01007.level";
import { inputFor, stepFor, timingOf } from "../../guidance";
import { locationAt } from "../../place";
import { arrivalAt, arrive } from "../../state";
import { FLOOR, TABLE } from "./room";
import { STANDS, through } from "./through";
import { by, FENCE, HE_WAITS, POOR_DOOR, STEP } from "./way";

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

describe("the hints about the feast", () => {
  it.each([
    ["out in the yard before any bowl is filled, with one or without", "the-new-house", byTheStep, "back-in-with-it-first-bowl"],
    ["by the rail between two bowls", "the-first-bowl", byTheRail, "back-in-with-it-enough"],
    ["by the coals, with all the bowls laid", "enough", byTheCoals!, "go-out-to-them"],
    ["at the table's far end then", "enough", atTheFarEnd, "go-out-to-them"],
    ["by the step then", "enough", byTheStep, "call-them-in"],
    ["by the rail then, where nothing but the rail is offered", "enough", byTheRail, "back-to-the-step"],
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

  it("lead whoever has gone up to the guests back to the step, where they are beckoned from", () => {
    const { hint, state } = hintAt(at("enough"), byTheRail);
    const { stir, target } = level.guidance!.steps.find((s) => s.id === hint)!;
    const step = "place" in target ? target.place : null;
    const far = (p: Spot) => Math.hypot(p.x - step!.x, p.z - step!.z);
    const way = [stir!.at as Spot, ...stir!.drift!];
    expect(way.map(far)).toEqual([...way.map(far)].sort((a, b) => b - a));
    expect(Math.hypot(way[0]!.x - byTheRail.x, way[0]!.z - byTheRail.z)).toBeLessThan(1.5);
    expect(hintAt(state, byTheStep).hint).toBe("call-them-in");
  });

  it("don't keep her waiting", () => {
    expect(timingOf(level).stir).toBe(10);
  });
});
