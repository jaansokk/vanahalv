// The guests at the rail, with everybody walking and the time running: Elli has lifted it for them already,
// and calls them in sooner or later. It would slip out of its notch by itself after a while with nobody by it.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01007.level";
import { join, standsOf } from "../../companions";
import { actOut, DT, frame, goTo, outing, RUN, walker, type Outing } from "../../companionsTesting";
import { does, goes } from "../../playTesting";
import { arrivalAt, arrive, commitStaged, dueFor, interact, type Due, type Step } from "../../state";
import { STANDS, through } from "./through";
import { FENCE, HE_WAITS } from "./way";

const enough = through(level).find((s) => s.name === "enough")!.state;
const here = (x: number, z: number): Place => ({ location: "poor-yard", x, z });
const [HOUSE, STEP] = [here(...STANDS.houseSide), here(...STANDS.onTheStep)];
const GUESTS = ["rich", "kinsman", "kinswoman"] as const;

/** Play with Elli on the step: everybody walks, the time runs, and what it brings about happens. */
function onTheStep(state: LevelState) {
  const o: Outing = { ...outing(level, state.checkpoint, 16 / 9, state), feet: { x: STEP.x, y: 0, z: STEP.z } };
  const happened: { id: string; rail: string }[] = [];
  let due: Due = {};
  const rail = () => o.state.world.objects.rail!.state;
  const takes = (step: Step): void => {
    const held = step.events.find((e) => e.kind === "staged")?.staged;
    if (!held) {
      o.state = step.state;
      o.company = join(o.company, step.events);
      return;
    }
    const end = actOut(level, step.state, join(o.company, step.events), held.moment, STEP, DT);
    [o.company, o.feet] = [end.company, end.feet];
    takes(commitStaged(level, step.state, held, standsOf(level, end.company)));
  };
  const at = (): Place => here(o.feet.x, o.feet.z);
  return {
    o,
    rail,
    happened,
    does: (id: string) => takes(interact(level, o.state, id, at(), undefined, standsOf(level, o.company))),
    /** So many seconds of it, or until something is so. */
    runs(seconds: number, until: () => boolean = () => false) {
      for (let t = 0; t < seconds - 1e-6 && !until(); t += DT) {
        frame(o, 0, 0);
        const stands = standsOf(level, o.company);
        due = dueFor(level, o.state, at(), true, due, DT, stands);
        const next = arrivalAt(level, o.state, at(), true, null, stands, due);
        if (!next) continue;
        happened.push({ id: next.id, rail: rail() });
        takes(arrive(level, o.state, next.id, at(), stands));
      }
    },
  };
}

describe("the guests, with the rail lifted for them before she calls them in", () => {
  const lifted = goes(level, does(level, goes(level, enough, here(-2.125, -3), STEP), "lift-the-rail", HOUSE), STEP);

  for (const delay of [0, 2, 4, 5.5, 7])
    it(`come in under it, all three, when she calls them ${delay} s after`, { timeout: 60_000 }, () => {
      const play = onTheStep(lifted);
      play.runs(delay);
      // It has slipped by itself after a while with nobody by it, and he lifts it himself as they come.
      expect(play.rail()).toBe(delay > 6 ? "slipped" : "high");
      const before = play.happened.length;
      play.does("beckon");
      const isIn = () => play.o.state.world.facts["he-is-in"] === true;
      play.runs(40, isIn);
      expect(isIn()).toBe(true);
      // Nothing brings it down but him, and he only behind the last of them.
      const since = play.happened.slice(before);
      expect(since.map((h) => h.id)).not.toContain("it-slips");
      expect(since.find((h) => h.id === "he-comes-in-after-them")!.rail).toBe("high");
      // And once his kin are both indoors, the talk with him begins.
      const talks = () => play.happened.some((h) => h.id === "the-confidence");
      play.runs(25, talks);
      expect(talks()).toBe(true);
      for (const id of GUESTS) expect(walker(play.o, id).x, id).toBeGreaterThan(FENCE + 1);
    });
});

describe("the talk by the window", () => {
  const out = goes(level, enough, here(-2.125, -3), STEP);
  const { x, z } = HE_WAITS;
  it.each([
    ["to the right of the two, close by the wall", [[x + 0.8, z + 2.2], [x + 0.8, z + 0.4], [x + 0.7, z - 0.05]]],
    ["where he is to stand", [[x, z + 2.2], [x, z]]],
    ["along the wall from them", [[x + 2.6, z + 2.2], [x + 2.6, z - 0.1]]],
    ["out by the rail", [[-5, 0.2], [FENCE + 1.5, 0.5]]],
    ["on the far side of the yard", [[x, z + 2.2], [x + 4.5, z + 5]]],
  ] as const)("begins with her %s, where she ran as soon as they were called in", { timeout: 60_000 }, (_, way) => {
    const play = onTheStep(out);
    play.does("beckon");
    for (const [x, z] of way) goTo(play.o, { x, z }, RUN());
    const talks = () => play.happened.some((h) => h.id === "the-confidence");
    play.runs(50, talks);
    expect(talks(), JSON.stringify({ at: play.o.feet, happened: play.happened })).toBe(true);
  });
});
