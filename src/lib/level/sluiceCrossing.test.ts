// The invented sluice crossing played through its pure steps: the race refused before the sluice
// opens, the same water and log changed for both views once it does, a failure by the race that
// returns before the danger, the basket carried from the yard onto the lane, the elk that catches
// Elli on the path but not in the shed, and the gate.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "./contract";
import crossing from "./fixtures/sluice-crossing.level";
import { caughtBy, freeRounds, REACTION_S } from "./movers";
import { encounterAt, failAttempt, footing, interact, objective, offerAt, reach, restartPoint, startLevel } from "./state";
import { validateLevel } from "./validate";

function start(choices: Record<string, string> = {}): LevelState {
  const started = startLevel(crossing, choices);
  if (!started.ok) throw new Error(started.message);
  return started.state;
}
const SLUICE: Place = { location: "yard", x: -6, z: -5.6 };
const BASKET: Place = { location: "yard", x: -9, z: 3.2 };
const LANE: Place = { location: "lane", x: 11, z: 0 };
const IN_THE_RACE = { location: "lane", x: 16, y: -2.4, z: 0 };
const PATH: Place = { location: "meadow", x: 40, z: 1 };
const SHED: Place = { location: "shed", x: 39.5, z: -3 };
const GATE: Place = { location: "meadow", x: 46.8, z: -0.45 };

describe("the sluice crossing", () => {
  it("is valid, with its turns, lights and a time that follows the player's", () => {
    const v = validateLevel(crossing, { file: "sluice-crossing" });
    expect(v.problems).toEqual([]);
    expect(v.variations).toEqual({ time: ["sunrise", "daytime", "sunset", "evening"] });
    expect(crossing.turns!.map((t) => t.id)).toEqual(["onto-the-lane", "into-the-meadow", "into-the-shed"]);
  });

  it("refuses the race until the sluice is opened, and returns Elli by it before the danger", () => {
    let s = reach(crossing, start(), "by-the-race").state;
    expect(objective(crossing, s)).toBe("race");
    expect(encounterAt(crossing, IN_THE_RACE)).toBe("race");
    const f = footing(crossing, s, IN_THE_RACE, new Set());
    expect(f.kind === "fail" && f.by).toBe("deep-race");
    s = failAttempt(s, "deep-race", "race-fail", { encounter: "race", module: crossing }).state;
    expect(restartPoint(crossing, s)).toMatchObject({ location: "lane", view: "side", place: { x: 11, z: 0 }, light: { time: "daytime" } });
    expect(s.kept.tries).toEqual({ race: 1 });
    // The place it returns to stands before the race, outside its hazard.
    expect(footing(crossing, s, LANE, new Set(["by-the-race"])).kind).not.toBe("fail");
  });

  it("changes the same water and log for both views when the sluice opens above", () => {
    const s = start();
    expect(offerAt(crossing, s, SLUICE)?.id).toBe("open-sluice");
    const step = interact(crossing, s, "open-sluice", SLUICE);
    const w = step.state.world;
    expect(w.objects.sluice!.state).toBe("open");
    expect(w.objects["race-low"]!.state).toBe("high");
    expect(w.objects["race-high"]!.state).toBe("high");
    expect(w.objects.log).toEqual({ place: { location: "lane", x: 16.5, z: 0, y: -0.2 }, state: "afloat", yaw: 0 });
    expect(crossing.objects!.find((o) => o.id === "log")!.solidIn).toEqual(["afloat"]);
    expect(step.state.world.solved).toEqual(["race"]);
    expect(step.state.checkpoint).toBe("by-the-sluice");
    expect(objective(crossing, step.state)).toBe("past-the-elk");
    // A spent sluice withdraws its prompt.
    expect(offerAt(crossing, step.state, SLUICE)).toBeNull();
  });

  it("keeps the basket in Elli's hands from the yard onto the lane, and puts it down there", () => {
    let s = interact(crossing, start(), "take:basket", BASKET).state;
    expect(s.world.carrying).toBe("basket");
    s = reach(crossing, s, "by-the-race").state;
    expect(s.world.carrying).toBe("basket");
    s = interact(crossing, s, "put:basket", LANE).state;
    expect(s.world.carrying).toBeNull();
    expect(s.world.objects.basket!.place).toEqual(LANE);
  });

  it("lets the elk catch Elli on the path but not in the shed", () => {
    const s = reach(crossing, start(), "by-the-meadow").state;
    // At the west end of its round the elk stands by the shed's door some 4 s after the restart.
    const when = REACTION_S + (39.5 - 35.5) / 1.2;
    expect(caughtBy(crossing, s, { ...PATH, x: 39.5 }, freeRounds(crossing, "by-the-meadow", when))).toEqual({ by: "elk", text: "elk-caught" });
    expect(caughtBy(crossing, s, SHED, freeRounds(crossing, "by-the-meadow", when))).toBeNull();
    // Waiting in the reaction window, or at the meadow's edge out of its reach, she isn't caught.
    expect(caughtBy(crossing, s, { ...PATH, x: 39.5 }, freeRounds(crossing, "by-the-meadow", 1))).toBeNull();
    expect(caughtBy(crossing, s, { location: "meadow", x: 33, z: 0 }, freeRounds(crossing, "by-the-meadow", REACTION_S))).toBeNull();
    const caught = failAttempt(s, "elk", "elk-caught", { as: "capture", encounter: "past-the-elk", module: crossing }).state;
    expect(restartPoint(crossing, caught)).toMatchObject({ location: "lane", view: "side", place: { x: 26 } });
  });

  it("ends through the gate", () => {
    const s = interact(crossing, start(), "go-through", GATE).state;
    expect(s.world.ending).toBe("through-the-gate");
  });
});
