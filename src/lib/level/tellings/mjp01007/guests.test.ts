// The guests at the rail, with everybody walking and the time running: from her beckoning, or from the rail
// that she lays up for them, until the brothers talk.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01007.level";
import { join, standsOf } from "../../companions";
import { actOut, DT, frame, goTo, outing, RUN, walker, type Outing } from "../../companionsTesting";
import { goes, offered } from "../../playTesting";
import { arrivalAt, arrive, commitStaged, dueFor, interact, type Due, type Step } from "../../state";
import { STANDS, through } from "./through";
import { FENCE, HE_WAITS } from "./way";

const enough = through(level).find((s) => s.name === "enough")!.state;
const here = (x: number, z: number): Place => ({ location: "poor-yard", x, z });
const [HOUSE, STEP] = [here(...STANDS.houseSide), here(...STANDS.onTheStep)];
const GUESTS = ["rich", "kinsman", "kinswoman"] as const;

/** Play with Elli on the step, or `from` elsewhere: everybody walks, the time runs, and what it brings about happens. */
function plays(state: LevelState, from: Place = STEP) {
  const o: Outing = { ...outing(level, state.checkpoint, 16 / 9, state), feet: { x: from.x, y: from.y ?? 0, z: from.z } };
  const happened: { id: string; t: number }[] = [];
  let t = 0;
  let due: Due = {};
  const rail = () => o.state.world.objects.rail!.state;
  const takes = (step: Step): void => {
    const held = step.events.find((e) => e.kind === "staged")?.staged;
    if (!held) {
      o.state = step.state;
      o.company = join(o.company, step.events);
      return;
    }
    const end = actOut(level, step.state, join(o.company, step.events), held.moment, at(), DT);
    [o.company, o.feet] = [end.company, end.feet];
    t += end.seconds;
    takes(commitStaged(level, step.state, held, standsOf(level, end.company)));
  };
  const at = (): Place => ({ ...here(o.feet.x, o.feet.z), y: o.feet.y });
  return {
    o,
    rail,
    happened,
    /** How long it has gone on, with all that was staged. */
    time: () => t,
    does: (id: string) => takes(interact(level, o.state, id, at(), undefined, standsOf(level, o.company))),
    /** So many seconds of it, or until something is so. */
    runs(seconds: number, until: () => boolean = () => false) {
      for (let ran = 0; ran < seconds - 1e-6 && !until(); ran += DT) {
        frame(o, 0, 0);
        t += DT;
        const stands = standsOf(level, o.company);
        due = dueFor(level, o.state, at(), true, due, DT, stands);
        const next = arrivalAt(level, o.state, at(), true, null, stands, due);
        if (!next) continue;
        happened.push({ id: next.id, t });
        takes(arrive(level, o.state, next.id, at(), stands));
      }
    },
  };
}

const out = goes(level, enough, here(-2.125, -3), STEP);

describe("the guests, asked in", () => {
  it.each([
    ["by her hand from the step", STEP, "beckon"],
    ["by the rail that she lays up for them", HOUSE, "lift-the-rail-for-them"],
  ] as const)("%s, are in and the brothers talk within 20 seconds, with the staged part of it", { timeout: 60_000 }, (_, from, asks) => {
    const play = plays(goes(level, out, from), from);
    const [began, stood] = [play.time(), { ...play.o.feet }];
    play.does(asks);
    play.runs(1, () => play.o.state.world.solved.includes("guests-in"));
    // It has come down behind them, and nobody has to see to it any more.
    expect([play.rail(), play.o.state.world.facts["he-is-in"]]).toEqual(["slipped", true]);
    for (const id of GUESTS) expect(walker(play.o, id).x, id).toBeGreaterThan(FENCE + 0.8);
    expect(offered(level, play.o.state, HOUSE)).toBeNull();
    // She stays about where she was, and hasn't to come up to them.
    expect(Math.hypot(play.o.feet.x - stood.x, play.o.feet.z - stood.z)).toBeLessThan(1.8);
    const talk = () => play.happened.find((h) => h.id === "the-confidence");
    play.runs(25, () => talk() !== undefined);
    expect(play.happened.map((h) => h.id).filter((id) => /goes-in|confidence/.test(id))).toEqual(["the-first-goes-in", "the-second-goes-in", "the-confidence"]);
    expect(talk()!.t - began).toBeLessThan(20);
    // By the end of it both of his kin sit at the table, whichever way they had come by then.
    for (const id of ["kinsman", "kinswoman"]) expect(walker(play.o, id).sit, id).toBeDefined();
  });

  it.each([
    ["on the step", STEP.x, -1.6, 0.2],
    ["on the porch", -1.6, -2.7, 0.45],
  ])("get in past her too, who has gone to stand %s: she steps aside", { timeout: 60_000 }, (_, x, z, y) => {
    const play = plays(out);
    play.does("beckon");
    play.o.feet = { x, y, z };
    const talks = () => play.happened.some((h) => h.id === "the-confidence");
    play.runs(40, talks);
    expect(talks(), JSON.stringify({ at: play.o.feet, happened: play.happened })).toBe(true);
    expect(play.happened.filter((h) => h.id === "she-lets-them-by")).toHaveLength(1);
  });
});

describe("the talk by the window", () => {
  const { x, z } = HE_WAITS;
  it.each([
    ["to the right of the two, close by the wall", [[x + 0.8, z + 2.2], [x + 0.8, z + 0.4], [x + 0.7, z - 0.5]]],
    ["where he is to stand", [[x, z + 2.2], [x, z]]],
    ["along the wall from them", [[x + 2.6, z + 2.2], [x + 2.6, z - 0.5]]],
    ["out by the rail", [[-5, 0.2], [FENCE + 1.5, 0.5]]],
    ["on the far side of the yard", [[x, z + 2.2], [x + 4.5, z + 5]]],
  ] as const)("begins with her %s, where she ran as soon as they were called in", { timeout: 60_000 }, (_, way) => {
    const play = plays(out);
    play.does("beckon");
    for (const [x, z] of way) goTo(play.o, { x, z }, RUN());
    const talks = () => play.happened.some((h) => h.id === "the-confidence");
    play.runs(50, talks);
    expect(talks(), JSON.stringify({ at: play.o.feet, happened: play.happened })).toBe(true);
  });
});
