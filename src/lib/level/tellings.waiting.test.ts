// Every scene that somebody waits for, in every level made from a telling, tried with Elli all over the
// location where they wait (./waitingTesting.ts): it begins wherever she stands, or it is listed here with
// what tells the player to come nearer. Tried first on an invented level. A new level needs nothing here.
import { describe, expect, it } from "vitest";
import { walkLevel } from "./companionsTesting";
import type { Area, Id, LevelModule } from "./contract";
import { playthrough, type Passed } from "./playTesting";
import { levelSources, loadLevel } from "./registry";
import { waitingScenes, type Waiting } from "./waitingTesting";

/**
 * The scenes that don't begin from everywhere, by level: how large a share of the places they may not begin
 * from, at the most, and why that is right. She doesn't have to guess it: somebody she can see waits for her
 * there, or she has something else to do where she is. Take a line out once it is put right: the check says so.
 */
const KNOWN: Readonly<Record<Id, Readonly<Record<string, { most: number; why: string }>>>> = {
  mjp01007: {
    "he-lets-it-down or he-lets-it-down-alone": { most: 0.96, why: "He holds the rail up for her, and lets it down once she has come through under it." },
    "back-to-the-lane": { most: 0.1, why: "He stands in the yard until she comes down from the porch, where nothing else is to be done." },
    "he-cant-stoop": { most: 0.82, why: "It only shows that he can't get under the rail. She can prop it up for him without having seen it." },
    "she-goes-out-to-them or the-confidence": { most: 0.1, why: "She is indoors with the guests as they eat, and the brothers talk out in the yard. It begins once she is out." },
    "out-through-the-rail": { most: 0.02, why: "She stands under the rail, which can't come down on her." },
    "he-steps-up": { most: 0.52, why: "At the near end of the field she only passes, and behind the two by the fire she would be hidden." },
    "he-tries-the-latch": { most: 0.95, why: "He stands before his door, and it is to be seen from near: it begins as she comes up to the steps." },
  },
  mjp01100: {
    "the-boy-eats-the-house": { most: 0.48, why: "It only shows the boy at the wall, for when she is on that side of the house. Nothing waits for it." },
    "both-eat-the-house": { most: 0.48, why: "She has to have eaten of the house herself, and the door is on the side where it begins." },
  },
};

const WAYS = import.meta.glob<{ through: (level: LevelModule) => Passed[] }>("./tellings/*/through.ts");
const TELLINGS = levelSources().filter((s) => s.origin === "telling");
const share = ({ never, tried }: Waiting) => (tried === 0 ? 0 : never.length / tried);
const told = (w: Waiting) =>
  `${w.scene}, after "${w.after}": ${w.who.join(" and ")} can wait for ever with Elli at ${w.never.length} of ${w.tried} places, as ${w.never.slice(0, 6).map((p) => `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).join("; ")}`;

describe("a scene that somebody waits for", () => {
  const YARD: Area = { x: [-14, 6], z: [-8, 8] };
  /** A yard where somebody waits, and says something with Elli in `area`, or wherever she has gone to if they don't `wait` for it. */
  const yard = (area: Area, waits = true): LevelModule =>
    walkLevel({
      companions: [{ id: "ash", name: "t", asset: "made:man-plain", height: 1.2, starts: "waiting", waits: { location: "yard", x: 4, z: -4 } }],
      arrivals: [{ id: "ash-speaks", area, active: (ctx) => !waits || ctx.companion("ash")?.x === 4, act: () => ({ solve: "heard" }) }],
      encounters: [{ id: "heard", area: YARD }],
    });
  const through = (level: LevelModule): Passed[] => {
    const her = playthrough(level);
    her.come({ location: "yard", x: 1, z: 0 });
    return her.passed;
  };

  it("is found where it begins only from some of the places", () => {
    const [scene, ...others] = waitingScenes(yard({ x: [-2, 2], z: [-2, 2] }), through);
    expect(others).toEqual([]);
    expect(scene).toMatchObject({ scene: "ash-speaks", who: ["ash"] });
    expect(share(scene!)).toBeGreaterThan(0.8);
    for (const p of scene!.never) expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeGreaterThan(2);
  });

  it("is right where it begins from all of them", () => {
    expect(waitingScenes(yard(YARD), through)).toMatchObject([{ scene: "ash-speaks", never: [] }]);
  });

  it("isn't one where nobody waits, and she only has to come somewhere", () => {
    expect(waitingScenes(yard({ x: [-2, 2], z: [-2, 2] }, false), through)).toEqual([]);
  });

  it.each(TELLINGS.map(({ id }) => id))("begins wherever she stands in %s", async (id) => {
    const loaded = await loadLevel(id);
    if (!loaded.ok) throw new Error(loaded.message);
    const way = await WAYS[`./tellings/${id}/through.ts`]!();
    const scenes = waitingScenes(loaded.module as LevelModule, way.through).filter((w) => w.never.length > 0);
    const known = KNOWN[id] ?? {};
    expect(scenes.filter((w) => share(w) > (known[w.scene]?.most ?? 0)).map(told)).toEqual([]);
    expect(Object.keys(known).filter((name) => !scenes.some((w) => w.scene === name)), "put right: take it out of KNOWN").toEqual([]);
  }, 600_000);
});
