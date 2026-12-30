// The whole level played by its rules: to its end, resumed at each step, with all its passages, and
// with no edge to walk off.
import { describe, expect, it } from "vitest";
import { walkedFrom } from "../../edgesTesting";
import { comes, resumed } from "../../playTesting";
import level from "../mjp01100.level";
import { through } from "./through";

const steps = through(level);
const end = steps.at(-1)!.state;

describe("the hole in the box, from its start to its end", () => {
  it("comes home with everything solved, and nothing failed on the way", () => {
    expect(end.world.ending).toBe("home");
    expect(end.world.solved).toEqual(level.encounters!.map((e) => e.id));
    expect(end.kept.restored).toBe(0);
  });

  it("shows every passage", () => {
    expect(new Set(end.kept.passages)).toEqual(new Set(level.passages!.map((p) => p.id)));
  });

  it.each(steps.map((s) => [s.name, s.state] as const))("is resumed, and holds her in: %s", (_, state) => {
    const back = resumed(level, state);
    expect([back.checkpoint, back.world.ending]).toEqual([state.checkpoint, state.world.ending]);
    const { at } = level.checkpoints.find((c) => c.id === state.checkpoint)!;
    expect(walkedFrom(level, state, { x: at.x, y: at.y ?? 0, z: at.z }).off).toBeNull();
  });

  it.each(steps.map((s) => [s.name, s.state] as const))("loses nobody while she only stands where she is put back: %s", (_, state) => {
    const { location, at } = level.checkpoints.find((c) => c.id === state.checkpoint)!;
    expect(comes(level, resumed(level, state), { location, ...at }, { stays: 600 }).state.kept.restored).toBe(state.kept.restored);
  });
});
