// Rules that wait for the people who go with Elli: "once both are inside" (LevelContext.companion), with
// companions who really walk, in the invented walk of ./companionsTesting.ts.
import { describe, expect, it } from "vitest";
import { goTo, outing, stand, started, walker, walkLevel, WALK, type Outing } from "./companionsTesting";
import { standsOf } from "./companions";
import type { LevelContext, LevelModule } from "./contract";
import { comes, does, offered, together } from "./playTesting";
import { arrivalAt, offerAt } from "./state";

const both = (ctx: LevelContext) => ctx.at?.location === "lane" && ctx.companion("ash")?.location === "lane";
const walk = (extra: Partial<LevelModule> = {}): LevelModule =>
  walkLevel({
    companions: [{ id: "ash", name: "t", asset: "made:man-plain", height: 1.2 }],
    arrivals: [{ id: "both-in", area: { x: [6, 40], z: [-2.5, 2.5] }, active: both, act: () => ({ solve: "in" }) }],
    objects: [{ id: "bell", name: "t", boxes: [{ at: [0, 0.5, 0], size: [0.3, 1, 0.3] }], location: "lane", at: { x: 7.4, z: -0.7 } }],
    interactions: [{ id: "ring", target: { object: "bell" }, prompt: "t", offered: (ctx) => ctx.companion("ash")?.location === "lane", act: (ctx) => ({ facts: { by: ctx.companion("ash")!.location } }) }],
    ...extra,
  });
const at = (o: Outing) => ({ location: o.feet.x < 6 ? "yard" : "lane", x: o.feet.x, z: o.feet.z });
const arrives = (o: Outing) => arrivalAt(o.module, o.state, at(o), true, null, standsOf(o.module, o.company))?.id ?? null;
const offers = (o: Outing) => offerAt(o.module, o.state, at(o), { stands: standsOf(o.module, o.company) })?.id ?? null;

describe("a rule that waits until everybody is there", () => {
  it("holds once the one behind Elli has come in after her, and not as she comes in", () => {
    const o = outing(walk());
    goTo(o, { x: 6.4, z: 0 }, WALK(), 0.1);
    expect(walker(o, "ash").x).toBeLessThan(6);
    expect([arrives(o), offers(o)]).toEqual([null, null]);
    // She needn't move on: it is asked again for as long as she is there.
    goTo(o, { x: 7.6, z: 0 }, WALK(), 0.1);
    stand(o, 2);
    expect(walker(o, "ash").x).toBeGreaterThan(6);
    expect([arrives(o), offers(o)]).toEqual(["both-in", "ring"]);
  });

  it("doesn't hold with him left waiting outside, or away, or where nobody says where he is", () => {
    const outside = { doing: "waiting" as const, place: { location: "yard", x: 2, z: 0 } };
    const inside = { location: "lane", x: 7, z: 0 };
    const [module, s] = [walk(), started(walk())];
    const now = (ash: { doing: "waiting" | "away" | "following"; place?: typeof inside }) => ({ ...s, world: { ...s.world, companions: { ash } } });
    expect(comes(module, now(outside), inside).happened).toEqual([]);
    expect(arrivalAt(module, now({ doing: "away" }), inside, true, null, { ash: inside })).toBeNull();
    expect(arrivalAt(module, s, inside, true)).toBeNull();
    expect(offerAt(module, s, inside)).toBeNull();
  });

  it("is played by a level's tests with whoever follows beside her, unless they say otherwise", () => {
    const [module, inside] = [walk(), { location: "lane", x: 7, z: 0 }];
    const s = started(module);
    expect(together(s, inside)).toEqual({ ash: inside });
    expect(comes(module, s, inside).state.world.solved).toEqual(["in"]);
    expect(comes(module, s, inside, "standing", { ash: { location: "yard", x: 5, z: 0 } }).happened).toEqual([]);
    expect(offered(module, s, inside, undefined, {})).toBeNull();
    expect(does(module, s, "ring", inside).world.facts).toEqual({ by: "lane" });
  });
});
