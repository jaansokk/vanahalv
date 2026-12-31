// The guests at the rail, with everybody walking and the time running: from her beckoning, or from the rail
// that she lays up for them, until the brothers talk.
import { describe, expect, it } from "vitest";
import type { Place } from "@vanahalv/level";
import level from "../mjp01007.level";
import { goTo, RUN, walker } from "../../companionsTesting";
import { goes, offered } from "../../playTesting";
import { plays } from "./plays";
import { STANDS, through } from "./through";
import { FENCE, HE_WAITS, POOR_DOOR } from "./way";

const enough = through(level).find((s) => s.name === "enough")!.state;
const here = (x: number, z: number): Place => ({ location: "poor-yard", x, z });
const [HOUSE, STEP] = [here(...STANDS.houseSide), here(...STANDS.onTheStep)];
const GUESTS = ["rich", "kinsman", "kinswoman"] as const;

const out = goes(level, enough, here(-2.125, -3), STEP);

describe("the guests, asked in", () => {
  it("are whom she waves to, out by the rail, and not the porch beside her", () => {
    const { calls } = level.interactions!.find((i) => i.id === "beckon")!;
    const to = (at: { x: number; z: number }) => Math.atan2(at.x - STEP.x, at.z - STEP.z);
    for (const id of GUESTS) {
      const { place } = out.world.companions![id]!;
      expect(Math.cos(to(place!) - to(calls!)), id).toBeGreaterThan(0.95);
    }
    expect(Math.cos(to(POOR_DOOR) - to(calls!))).toBeLessThan(0.7);
  });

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
    const play = plays(out, STEP);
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
    const play = plays(out, STEP);
    play.does("beckon");
    for (const [x, z] of way) goTo(play.o, { x, z }, RUN());
    const talks = () => play.happened.some((h) => h.id === "the-confidence");
    play.runs(50, talks);
    expect(talks(), JSON.stringify({ at: play.o.feet, happened: play.happened })).toBe(true);
  });
});
