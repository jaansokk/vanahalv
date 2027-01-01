// The finder of offers that compete, on an invented level: two things side by side, one of which may cost an attempt.
import { describe, expect, it } from "vitest";
import { walkLevel } from "./companionsTesting";
import type { InteractionDef, LevelModule } from "./contract";
import { changesIn } from "./offersTesting";
import { playthrough } from "./playTesting";

const post = (id: string, x: number, more: Partial<InteractionDef> = {}): InteractionDef => ({ id, target: { place: { location: "yard", x, z: 2, y: 0.8 } }, prompt: id, act: () => ({ facts: { [id]: true } }), ...more });
const yard = (...interactions: InteractionDef[]): LevelModule => {
  const level = walkLevel({ companions: [], interactions, begin: () => ({ facts: { bell: false, rope: false } }) });
  return { ...level, strings: { en: { t: "Test", bell: "Ring", rope: "Pull" } } };
};
const changes = (level: LevelModule) => changesIn(level, (l) => void playthrough(l).step("start"));

describe("two things on offer within one step of each other", () => {
  it("are found, with where and which", () => {
    const [found, ...others] = changes(yard(post("bell", 0), post("rope", 1)));
    expect(others).toEqual([]);
    expect(found).toMatchObject({ between: ["bell", "rope"], costs: [] });
    expect(found!.spots).toBeGreaterThan(3);
    expect(Math.abs(found!.at.x - 0.5)).toBeLessThan(0.5);
  });

  it("aren't, once each has a place of its own, or where both are the same to do", () => {
    expect(changes(yard(post("bell", 0), post("rope", 3)))).toEqual([]);
    expect(changes(yard(post("bell", 0), post("rope", 1, { prompt: "bell" })))).toEqual([]);
  });

  it("say which of them costs an attempt, at once or by what comes of it", () => {
    const fails = post("rope", 1, { act: () => ({ fail: true }) });
    expect(changes(yard(post("bell", 0), fails))[0]!.costs).toEqual(["rope"]);
    const later: LevelModule = {
      ...yard(post("bell", 0), post("rope", 1)),
      arrivals: [{ id: "falls", area: { x: [-14, 6], z: [-8, 8] }, active: (ctx) => ctx.world.facts.rope === true, act: () => ({ fail: true }) }],
    };
    expect(changes(later)[0]!.costs).toEqual(["rope"]);
  });
});
