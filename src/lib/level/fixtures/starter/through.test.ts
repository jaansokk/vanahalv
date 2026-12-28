// What every level is tested for, whatever happens in it: that it can be played to its end, resumed at
// each step, shows all its passages, uses no name it doesn't have, and has no edge to walk off.
import { describe, expect, it } from "vitest";
import { walkedFrom } from "../../edgesTesting";
import { slipsIn } from "../../namesTesting";
import { resumed } from "../../playTesting";
import level from "../starter.level";
import { through } from "./through";

const steps = through(level);
const end = steps.at(-1)!.state;

describe("the starter, from its start to its end", () => {
  it("comes to an ending with everything solved, and nothing failed on the way", () => {
    expect(end.world.ending).toBe("rest");
    expect(end.world.solved).toEqual(level.encounters!.map((e) => e.id));
    expect(end.kept.restored).toBe(0);
  });

  it("shows every passage", () => {
    expect(new Set(end.kept.passages)).toEqual(new Set(level.passages!.map((p) => p.id)));
  });

  it("uses no name that it doesn't have", () => {
    expect(slipsIn(level, through)).toEqual([]);
  });

  it.each(steps.map((s) => [s.name, s.state] as const))("is resumed, and holds her in: %s", (_, state) => {
    const back = resumed(level, state);
    expect([back.checkpoint, back.world.solved, back.world.ending]).toEqual([state.checkpoint, state.world.solved, state.world.ending]);
    const { at } = level.checkpoints.find((c) => c.id === state.checkpoint)!;
    expect(walkedFrom(level, state, { x: at.x, y: at.y ?? 0, z: at.z }).off).toBeNull();
  });
});
