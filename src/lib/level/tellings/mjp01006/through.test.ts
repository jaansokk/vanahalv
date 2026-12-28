// The whole of Room for six, in order: every scene hands her on to the next, the five are with her,
// away or waiting as the telling has it, the light goes on, and each step is kept.
import { describe, expect, it } from "vitest";
import level from "../mjp01006.level";
import { lightAt } from "../..";
import { objective, restoreSave, snapshot } from "../../state";
import { FIVE } from "./six";
import { resumed } from "../../playTesting";
import { through } from "./through";

const steps = through(level);
const at = (name: string) => steps.find((s) => s.name === name)!.state;
const doing = (name: string) => [...new Set(FIVE.map((id) => at(name).world.companions?.[id]?.doing))];

describe("Room for six, from the stream to the bench", () => {
  it("comes to its ending with everything solved, and nothing failed on the way", () => {
    const end = at("the-end");
    expect(end.world.ending).toBe("room-for-six");
    expect(end.world.solved).toEqual(level.encounters!.map((e) => e.id));
    expect(end.kept.restored).toBe(0);
  });

  it("has its encounters in the order they are met", () => {
    const met = steps.map((s) => objective(level, s.state)).filter((id, i, all) => id !== null && id !== all[i - 1]);
    const order = level.encounters!.map((e) => e.id);
    expect(met.map((id) => order.indexOf(id!))).toEqual(met.map((id) => order.indexOf(id!)).sort((a, b) => a - b));
  });

  it("shows every passage of the telling once, and each is in a book or acted out", () => {
    expect(new Set(at("the-end").kept.passages)).toEqual(new Set(level.passages!.map((p) => p.id)));
  });

  it("keeps the five with her until the forest, and gives them back at the smithy", () => {
    expect(doing("start")).toEqual(["away"]);
    for (const name of ["the-five-have-come", "the-plan-is-heard", "by-the-pond", "the-pond-is-drained", "the-bench-is-broken"]) expect(doing(name), name).toEqual(["following"]);
    for (const name of ["at-the-fire", "in-the-clearing", "on-the-brow"]) expect(doing(name), name).toEqual(["waiting"]);
    for (const name of ["the-five-are-gone", "on-the-shore", "by-the-smithy", "the-tongue-is-nailed"]) expect(doing(name), name).toEqual(["away"]);
    for (const name of ["pulled-3", "the-end"]) expect(doing(name), name).not.toContain("away");
  });

  it("goes from evening to night, in one change", () => {
    const light = ["start", "the-five-have-come", "at-the-fire", "the-plan-is-heard", "the-pond-is-drained", "in-the-clearing", "on-the-brow", "the-five-are-gone", "on-the-shore", "by-the-smithy", "the-end"].map((name) => lightAt(level, at(name), null).time);
    expect(light).toEqual(["evening", "evening", "evening", "evening", "evening", "evening", "evening", "evening", "night", "night", "night"]);
  });

  it("restores a save from before there was a culvert, wherever it was made", () => {
    for (const { name, state } of steps) {
      const save = JSON.parse(JSON.stringify(snapshot(state)));
      save.revision = 2;
      delete save.world.objects.culvert;
      const back = restoreSave(level, save);
      expect(back.ok, name).toBe(true);
      if (back.ok) expect(back.state.world.objects, name).toEqual(state.world.objects);
    }
  });

  it("is resumed at any step with its solved work solved", () => {
    for (const { name, state } of steps) {
      const back = resumed(level, state);
      expect(back.checkpoint, name).toBe(state.checkpoint);
      expect(back.world.solved, name).toEqual(state.world.solved);
      expect(back.world.ending, name).toBe(state.world.ending);
    }
  });
});
