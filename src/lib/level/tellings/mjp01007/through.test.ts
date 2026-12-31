// The whole level played by its rules: to each of its two endings, resumed at each step, with all its
// passages, and with no edge to walk off.
import { describe, expect, it } from "vitest";
import { walkedFrom } from "../../edgesTesting";
import { resumed } from "../../playTesting";
import level from "../mjp01007.level";
import { through, throughTheStool } from "./through";

const steps = through(level);
const end = steps.at(-1)!.state;
const shared = throughTheStool(level).at(-1)!.state;

describe("a shirtful of fire, from its start to its end", () => {
  it("brings his own fire home with everything solved, and nothing failed on the way", () => {
    expect(end.world.ending).toBe("own-fire");
    expect(end.world.solved).toEqual(level.encounters!.map((e) => e.id));
    expect(end.kept.restored).toBe(0);
  });

  it("shows every passage", () => {
    expect(new Set(end.kept.passages)).toEqual(new Set(level.passages!.map((p) => p.id)));
  });

  it("ends as well with his stool pulled out for him, and without the second gift", () => {
    expect([shared.world.ending, shared.world.solved.includes("second-gift"), shared.world.objects.windows!.state]).toEqual(["shared-table", false, "lit"]);
  });

  it.each(steps.map((s) => [s.name, s.state] as const))("is resumed, and holds her in: %s", (_, state) => {
    const back = resumed(level, state);
    expect([back.checkpoint, back.world.ending]).toEqual([state.checkpoint, state.world.ending]);
    const { at } = level.checkpoints.find((c) => c.id === state.checkpoint)!;
    expect(walkedFrom(level, state, { x: at.x, y: at.y ?? 0, z: at.z }).off).toBeNull();
  });
});
