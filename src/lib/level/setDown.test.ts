// Elli setting down her basket and taking it up again, by the rules alone: what state it is in then, how she
// goes to do it in a staged moment, how long the moment waits for her, and how the basket goes between
// her arm and its place. ../armBasket.test.ts has it on her own bones.
import { describe, expect, it } from "vitest";
import { placeMade } from "../made/place";
import type { Vec3 } from "../traversal/body";
import { NO_COMPANY } from "./companions";
import { started, walkLevel } from "./companionsTesting";
import type { LevelModule, MomentDef } from "./contract";
import { MOVE, STEP_SPEED, handedWeight, handsMeet, reachFor } from "./gesture";
import { play, shownIn } from "./moments";
import { basketNow } from "./onArm";
import { SETS, basketAfter, basketHanded, handing, setsIn, stepSetting } from "./setDown";

const DOWN = { x: 3, y: 0.75, z: 1.4, yaw: 90 };
const STAND = { x: 3, z: 1 };
const PUT: MomentDef = { id: "puts", beats: [{ seconds: 0.5, basket: { stand: STAND, down: DOWN } }, { seconds: 1 }] };
const TAKE: MomentDef = { id: "takes", beats: [{ seconds: 0.5 }, { seconds: 0.5, basket: { stand: STAND } }] };
const module: LevelModule = walkLevel({
  objects: [placeMade("berry-basket", { id: "basket", name: "t", location: "yard", at: { x: 0, z: 0 }, state: "full", solidIn: [] }).object],
  basket: { object: "basket", hung: ["half-full", "full", "gold"], stands: { "half-full": "half-full-down", full: "full-down" } },
  moments: [PUT, TAKE],
});
const state = started(module);
const hung = state.world;
const stood = { ...hung, objects: { basket: basketAfter(module, hung.objects.basket!, DOWN) } };
const FEET: Vec3 = { x: 0, y: 0, z: 0 };

describe("her basket", () => {
  it("stands where she set it down with what is in it, and hangs from her arm again as before", () => {
    expect(stood.objects.basket).toEqual({ state: "full-down", yaw: 90, place: { location: "yard", x: 3, y: 0.75, z: 1.4 } });
    expect([basketNow(module, hung)?.state, basketNow(module, stood)]).toEqual(["full", null]);
    expect(basketAfter(module, stood.objects.basket!).state).toBe("full");
    // One the level has no such state for stays on her arm.
    const gold = { ...hung.objects.basket!, state: "gold" };
    expect(basketAfter(module, gold, DOWN)).toBe(gold);
    expect(basketAfter(module, gold)).toBe(gold);
  });

  it("changes hands only where it goes from her arm to its place or back, and she takes it by the middle of its handle", () => {
    expect(basketHanded(module, hung, stood)).toMatchObject({ hands: { way: "put", thing: { x: 3, y: 0.75, z: 1.4 }, yaw: Math.PI / 2, basket: true }, at: { x: 3, z: 1.4 } });
    expect(basketHanded(module, stood, hung)!.hands.way).toBe("take");
    expect(basketHanded(module, stood, hung)!.at.y).toBeGreaterThan(0.95);
    expect([basketHanded(module, hung, hung), basketHanded(module, stood, stood), basketHanded({ ...module, basket: undefined }, hung, stood)]).toEqual([null, null, null]);
  });
});

describe("a moment she does it in", () => {
  const begins = (moment: string, beat: number, shown = hung) => setsIn(module, state, shown, { moment, beat, at: 0, ran: 0 }, FEET, []);

  it("has her walk up to it, turn to it, and stretch out her arm only then", () => {
    let now = begins("puts", 0)!;
    expect(now.hands.way).toBe("put");
    let [feet, yaw, t] = [{ ...FEET }, Math.PI, 0];
    for (; t < SETS.waits; t += 1 / 60) {
      const { next, velocity, face, reaches } = stepSetting(now, feet, yaw, 1 / 60);
      now = next;
      expect(Math.hypot(velocity.x, velocity.z)).toBeLessThanOrEqual(STEP_SPEED);
      feet = { ...feet, x: feet.x + velocity.x / 60, z: feet.z + velocity.z / 60 };
      if (reaches) break;
      if (face) yaw += Math.sign(Math.atan2(face.x, face.z) - yaw) * 0.1;
      else yaw = Math.atan2(velocity.x, velocity.z);
    }
    expect(t).toBeLessThan(SETS.walk);
    expect(Math.hypot(feet.x - STAND.x, feet.z - STAND.z)).toBeLessThan(0.05);
    expect(Math.abs(yaw)).toBeLessThan(SETS.turned);
  });

  it("asks nothing of her in its other beats, nor where the basket is as it is to be", () => {
    expect([begins("puts", 1), begins("takes", 0, stood), begins("takes", 1), begins("puts", 0, stood)]).toEqual([null, null, null, null]);
    expect(begins("takes", 1, stood)!.hands.way).toBe("take");
  });

  it("lasts until she has done it, but never longer than it may, and shows it done from then on", () => {
    const at = { moment: "puts", beat: 0, at: 0.45, ran: 0 };
    const once = (from: typeof at, dt: number, sets: boolean) => play(module, state, NO_COMPANY, from, dt, [], sets).staging;
    expect(once(at, 0.1, true)).toMatchObject({ beat: 0 });
    expect(once(at, 0.1, false)).toMatchObject({ beat: 1 });
    expect(once({ ...at, at: 0.5 + SETS.waits - 0.01 }, 0.1, true)).toMatchObject({ beat: 1 });
    expect(shownIn(module, hung, at)).toBe(hung);
    expect(shownIn(module, hung, { moment: "puts", beat: 1, at: 0, ran: 0 }).objects.basket).toEqual(stood.objects.basket);
  });
});

describe("the way between her arm and its place", () => {
  const { hands, at } = basketHanded(module, hung, stood)!;
  const [{ s, contact }, takes] = [MOVE.sets, MOVE.takes];
  const at_ = (way: "put" | "take", t: number) => handing({ ...reachFor(at, null, { ...hands, way }), t } as ReturnType<typeof reachFor>)!;

  it("is a movement of its own, and no thing in both her hands", () => {
    const gesture = reachFor(at, null, hands);
    expect([handsMeet({ ...gesture, t: contact - 0.02 } as typeof gesture, 0.01), handsMeet({ ...gesture, t: contact - 0.005 } as typeof gesture, 0.01)]).toEqual([false, true]);
    expect(handedWeight(gesture)).toBeNull();
    expect([handing(null), handing(reachFor(at, null))]).toEqual([null, null]);
  });

  it("begins and ends on her arm, and is at rest as her hand has done it", () => {
    expect(at_("put", 0)).toMatchObject({ hand: 0, slid: 0, rests: 0 });
    expect(at_("put", contact)).toMatchObject({ hand: 1, over: 0, slid: 1, rests: 1 });
    expect(at_("put", s)).toMatchObject({ hand: 0, back: 1 });
    expect(at_("take", takes.contact - 1e-6)).toMatchObject({ slid: 1, rests: 1 });
    expect(at_("take", takes.contact).hand).toBeCloseTo(1, 6);
    expect(at_("take", takes.s)).toMatchObject({ hand: 0, slid: 0, rests: 0 });
  });

  it.each(["put", "take"] as const)("never jumps as she has it to %s", (way) => {
    for (let t = 1 / 60; t <= s; t += 1 / 60) {
      const [was, now] = [at_(way, t - 1 / 60), at_(way, t)];
      for (const k of ["hand", "over", "back", "open", "slid", "rests"] as const) if (was.hand > 0.05) expect(Math.abs(now[k] - was[k]), `${k} at ${t.toFixed(2)}`).toBeLessThan(0.2);
    }
  });
});
