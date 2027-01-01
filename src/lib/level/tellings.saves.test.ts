// At every save of every level made from a telling Elli can stand still for as long as she likes
// (./savesTesting.ts). Tried first on an invented level that saves too late. A new level needs nothing here.
import { describe, expect, it } from "vitest";
import { walkLevel } from "./companionsTesting";
import type { LevelModule } from "./contract";
import { playthrough, type Passed } from "./playTesting";
import { levelSources, loadLevel } from "./registry";
import { lostAtSaves } from "./savesTesting";

/** A yard where a bell, once rung, brings somebody after 5 seconds who fails her unless she has barred the gate, and which saves as the bell is rung, or as the gate is barred. */
const yard = (saves: "bell" | "gate"): LevelModule => {
  const at = (id: string, x: number) => ({ id, target: { place: { location: "yard", x, z: 2, y: 0.8 } }, prompt: "t" });
  const level = walkLevel({ companions: [], begin: () => ({ facts: { rung: false, barred: false } }) });
  const [checkpoint] = level.checkpoints;
  const save = (what: typeof saves) => (saves === what ? { checkpoint: checkpoint!.id } : {});
  return {
    ...level,
    interactions: [
      { ...at("bell", 0), offered: (ctx) => ctx.world.facts.rung !== true, act: () => ({ facts: { rung: true }, ...save("bell") }) },
      { ...at("gate", 3), offered: (ctx) => ctx.world.facts.rung === true, act: () => ({ facts: { barred: true }, ...save("gate") }) },
    ],
    arrivals: [{ id: "somebody", area: { x: [-14, 14], z: [-8, 8] }, after: 5, active: (ctx) => ctx.world.facts.rung === true && ctx.world.facts.barred !== true, act: () => ({ fail: true }) }],
  };
};
const through = (level: LevelModule): Passed[] => {
  const her = playthrough(level);
  her.at = { location: "yard", x: 0, z: 1.4 };
  her.act("bell");
  her.step("the-bell-is-rung");
  her.at = { location: "yard", x: 3, z: 1.4 };
  her.act("gate");
  her.step("the-gate-is-barred");
  return her.passed;
};

const WAYS = import.meta.glob<{ through: (level: LevelModule) => Passed[] }>("./tellings/*/through.ts");
const TELLINGS = levelSources().filter((s) => s.origin === "telling");

describe("a save where she only stands", () => {
  it("loses her where it comes after what brings the loss, and not where it comes before", () => {
    expect(lostAtSaves(yard("gate"), through)).toEqual([]);
    expect(lostAtSaves(yard("bell"), through)).toEqual([expect.stringMatching(/somebody loses her/)]);
  });

  it.each(TELLINGS.map(({ id }) => id))("loses nobody in %s", async (id) => {
    const loaded = await loadLevel(id);
    if (!loaded.ok) throw new Error(loaded.message);
    const way = await WAYS[`./tellings/${id}/through.ts`]!();
    expect(lostAtSaves(loaded.module as LevelModule, way.through)).toEqual([]);
  });
});
