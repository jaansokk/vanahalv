// Her pace and what the keys and the stick ask for. The speeds are stated in the grown Elli's
// numbers, which the rules are written in, so every test here runs with her body in play.
// ./stature.test.ts states her pace at Elli's size.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { moveDirection, readInput } from "../controls";
import { SPEED } from "../locomotion";
import { ADULT, ELLI, setBody } from "./body";
import {
  NO_INTENT,
  STEALTH_SPEED,
  STICK_DEAD,
  STICK_RADIUS,
  STILL,
  SUSTAIN_AFTER,
  SUSTAIN_RAMP,
  carryHeld,
  combine,
  groundIntent,
  keysIntent,
  stepGait,
  stickVector,
  type Gait,
  type Intent,
  type Pace,
} from "./intent";
import { divePush } from "./step";

const DT = 1 / 60;

beforeEach(() => setBody(ADULT.scale));
afterEach(() => setBody(ELLI.scale));

/** The speeds of `frames` frames of `intent`, starting still. */
function speeds(intent: Intent | ((i: number) => Intent), frames: number, view: "iso" | "side" = "iso", pace: Pace | null = null): number[] {
  let g: Gait = STILL;
  const out: number[] = [];
  for (let i = 0; i < frames; i++) {
    const it = typeof intent === "function" ? intent(i) : intent;
    const step = stepGait(g, it, groundIntent(it, view), pace, DT);
    g = step.gait;
    out.push(step.speed);
  }
  return out;
}

const keys = (...codes: string[]) => keysIntent(new Set(codes));
const stick = (x: number, y: number): Intent => combine(keys(), { x, y }, false);

describe("what the player asks", () => {
  it("reads the keys as the regular game does, as a whole direction", () => {
    for (const set of [["KeyW"], ["KeyD", "KeyS"], ["ArrowLeft", "ArrowUp"], []]) {
      const mine = groundIntent(keys(...set), "iso").dir;
      const game = moveDirection(readInput(new Set(set)), "iso");
      expect(mine.x).toBeCloseTo(game.x);
      expect(mine.z).toBeCloseTo(game.z);
    }
    expect(keys("ShiftLeft", "Space")).toMatchObject({ run: true, jump: true });
    // The side view moves only along the lane.
    expect(groundIntent(keys("KeyW", "KeyD"), "side").dir).toEqual({ x: 1, z: 0 });
  });

  it("gives a stick nothing inside its dead zone and up to a whole push at its reach", () => {
    expect(stickVector(STICK_RADIUS * STICK_DEAD * 0.9, 0)).toEqual({ x: 0, y: 0 });
    expect(stickVector(STICK_RADIUS, 0)).toEqual({ x: 1, y: -0 });
    // Beyond its reach it stays whole, and up on screen is up.
    const far = stickVector(0, -STICK_RADIUS * 3);
    expect(far.x).toBeCloseTo(0);
    expect(far.y).toBeCloseTo(1);
    const half = stickVector(STICK_RADIUS * 0.575, 0);
    expect(half.x).toBeCloseTo(0.5);
  });

  it("prefers a pushed stick to the keys, and takes Jump from either", () => {
    expect(combine(keys("KeyA"), { x: 0, y: 0 }, true)).toMatchObject({ x: -1, source: "keys", jump: true });
    expect(combine(keys("KeyA", "ShiftLeft"), { x: 0.4, y: 0 }, false)).toMatchObject({ x: 0.4, source: "stick", run: true });
  });
});

describe("Elli's pace", () => {
  it("walks on the keys, and stops the moment they are let go", () => {
    const s = speeds((i) => (i < 12 ? keys("KeyD") : keys()), 20);
    expect(s[0]).toBe(SPEED.walk);
    expect(s[11]).toBe(SPEED.walk);
    expect(s[12]).toBe(0);
    // A short tap moves her a hand's breadth, for precise positioning.
    expect(s.reduce((a, b) => a + b * DT, 0)).toBeLessThan(0.3);
  });

  it("runs with Shift at once", () => {
    expect(speeds(keys("KeyD", "ShiftLeft"), 2)).toEqual([SPEED.run, SPEED.run]);
  });

  it("gathers into a run after sustained movement on the keys", () => {
    const s = speeds(keys("KeyD"), Math.round((SUSTAIN_AFTER + SUSTAIN_RAMP + 0.2) / DT));
    expect(s[Math.round(SUSTAIN_AFTER / DT) - 2]).toBe(SPEED.walk);
    expect(s[Math.round((SUSTAIN_AFTER + SUSTAIN_RAMP / 2) / DT)]).toBeGreaterThan(SPEED.walk);
    expect(s[Math.round((SUSTAIN_AFTER + SUSTAIN_RAMP / 2) / DT)]).toBeLessThan(SPEED.run);
    expect(s.at(-1)).toBe(SPEED.run);
  });

  it("starts the sustained run again after a stop or a turn back", () => {
    const run = Math.round((SUSTAIN_AFTER + SUSTAIN_RAMP) / DT) + 5;
    const stopped = speeds((i) => (i === run ? keys() : keys("KeyD")), run + 3);
    expect(stopped[run - 1]).toBe(SPEED.run);
    expect(stopped[run + 1]).toBe(SPEED.walk);
    const turned = speeds((i) => (i < run ? keys("KeyD") : keys("KeyA")), run + 3);
    expect(turned[run]).toBe(SPEED.walk);
    // A quarter turn keeps the pace.
    const quarter = speeds((i) => (i < run ? keys("KeyD") : keys("KeyD", "KeyW")), run + 3);
    expect(quarter[run + 1]).toBe(SPEED.run);
  });

  it("sets its speed by how far the stick is pushed, and holds a run while it eases back a little", () => {
    const [slight] = speeds(stick(0.2, 0), 1);
    const [half] = speeds(stick(0.5, 0), 1);
    const [far] = speeds(stick(0.9, 0), 1);
    expect(slight).toBeGreaterThan(0);
    expect(slight).toBeLessThan(half!);
    expect(half).toBeLessThan(SPEED.walk);
    expect(far).toBe(SPEED.run);
    const eased = speeds((i) => stick(i < 5 ? 0.95 : 0.75, 0), 8);
    expect(eased.at(-1)).toBe(SPEED.run);
    const back = speeds((i) => stick(i < 5 ? 0.95 : 0.6, 0), 8);
    expect(back.at(-1)).toBeLessThan(SPEED.walk);
    // The stick never gathers into a run by itself.
    expect(speeds(stick(0.6, 0), 200).at(-1)).toBeLessThan(SPEED.walk);
  });

  it("runs whenever she moves in pursuit, and creeps in stealth even with Shift", () => {
    expect(speeds(stick(0.2, 0), 1, "iso", "pursuit")).toEqual([SPEED.run]);
    expect(speeds(keys("KeyD"), 1, "side", "pursuit")).toEqual([SPEED.run]);
    expect(speeds(keys(), 1, "iso", "pursuit")).toEqual([0]);
    expect(speeds(keys("KeyD", "ShiftLeft"), 1, "iso", "stealth")).toEqual([STEALTH_SPEED]);
    expect(speeds(stick(1, 0), 1, "iso", "stealth")).toEqual([STEALTH_SPEED]);
    expect(speeds(stick(0.2, 0), 1, "iso", "stealth")[0]).toBeLessThan(STEALTH_SPEED);
  });
});

describe("a held direction across a change of view", () => {
  const keys = (...codes: string[]) => keysIntent(new Set(codes));
  const stick = (x: number, y: number) => combine(NO_INTENT, { x, y }, false);
  /** Holds `intent` in `from`, then in `to`, and gives the ground direction it moves Elli in each. */
  function through(intent: Intent, from: "iso" | "side", to: "iso" | "side") {
    const first = carryHeld(null, intent, from);
    const then = carryHeld(first.held, intent, to);
    return { before: groundIntent(first.intent, from).dir, after: groundIntent(then.intent, to).dir, intent: then.intent, held: then.held };
  }

  it("carries a held key on along the lane the way it was taking her", () => {
    // Screen right in the isometric view goes east and a little north; on the lane, east.
    const right = through(keys("KeyD"), "iso", "side");
    expect(right.before.x).toBeGreaterThan(0);
    expect(right.after).toEqual({ x: 1, z: 0 });
    // Up goes north-west from above: on the lane she keeps going west rather than stopping.
    const up = through(keys("KeyW"), "iso", "side");
    expect(up.after).toEqual({ x: -1, z: 0 });
    expect(groundIntent(keys("KeyW"), "side").push).toBe(0);
  });

  it("carries a held diagonal onto the lane without asking to dive or drop", () => {
    const diagonal = through(keys("KeyS", "KeyD"), "iso", "side");
    expect(diagonal.after).toEqual({ x: 1, z: 0 });
    expect(diagonal.intent.y).toBe(0);
    expect(divePush(diagonal.intent)).toBe(false);
  });

  it("carries a direction held off the lane on the way it went, and then the new view's keys apply", () => {
    const back = through(keys("KeyA"), "side", "iso");
    expect(back.after.x).toBeCloseTo(-1, 9);
    expect(back.after.z).toBeCloseTo(0, 9);
    // Let go, and the next press is the isometric view's.
    expect(carryHeld(back.held, NO_INTENT, "iso").held).toBeNull();
    const fresh = carryHeld(null, keys("KeyA"), "iso");
    expect(groundIntent(fresh.intent, "iso").dir.z).toBeGreaterThan(0);
    // Pressing another key ends the carry at once.
    const changed = carryHeld(back.held, keys("KeyA", "KeyW"), "iso");
    expect(changed.intent).toEqual(keys("KeyA", "KeyW"));
    expect(changed.held?.view).toBe("iso");
  });

  it("holds a stick's direction while it wanders a little, and lets go of it past that", () => {
    const first = carryHeld(null, stick(0.9, -0.3), "iso");
    const a = Math.atan2(-0.3, 0.9);
    const near = carryHeld(first.held, stick(Math.cos(a + 0.3), Math.sin(a + 0.3)), "side");
    expect(near.held?.view).toBe("iso");
    expect(groundIntent(near.intent, "side").dir).toEqual({ x: 1, z: 0 });
    const far = carryHeld(first.held, stick(0, 1), "side");
    expect(far.held?.view).toBe("side");
  });

  it("carries on the way the stick last took her, after it wandered before the view changed", () => {
    // Pressed at 60° above screen-right, Elli goes a little west; eased to 45°, a little east. Taken
    // over into the side view, east it stays, so she doesn't turn back across the turn's middle.
    const at = (deg: number) => stick(Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180));
    let held = carryHeld(null, at(60), "iso").held;
    expect(groundIntent(at(60), "iso").dir.x).toBeLessThan(0);
    held = carryHeld(held, at(52), "iso").held;
    held = carryHeld(held, at(45), "iso").held;
    expect(groundIntent(at(45), "iso").dir.x).toBeGreaterThan(0);
    const side = carryHeld(held, at(45), "side");
    expect(groundIntent(side.intent, "side").dir).toEqual({ x: 1, z: 0 });
    // And back in the isometric view, the same way still.
    expect(groundIntent(carryHeld(side.held, at(45), "iso").intent, "iso").dir.x).toBeGreaterThan(0);
  });

  it("takes her off the lane with up where the camera turns, and on the same way once it has", () => {
    // Nowhere else on a lane.
    expect(groundIntent(keys("KeyW"), "side").push).toBe(0);
    const up = carryHeld(null, keys("KeyW"), "side", true);
    expect(groundIntent(up.intent, "side", true)).toEqual({ dir: { x: 0, z: -1 }, push: 1 });
    const from = carryHeld(up.held, keys("KeyW"), "iso");
    expect(groundIntent(from.intent, "iso").dir.x).toBeCloseTo(0, 9);
    expect(groundIntent(from.intent, "iso").dir.z).toBeCloseTo(-1, 9);
    // Pressed already as she came along the lane, it counts from where she may leave it.
    const before = carryHeld(null, keys("KeyW", "KeyA"), "side");
    const there = carryHeld(before.held, keys("KeyW", "KeyA"), "side", true);
    expect(carryHeld(there.held, keys("KeyW", "KeyA"), "iso").intent.y).toBeGreaterThan(0.9);
    // Carried onto a lane it still asks for neither up nor down.
    expect(carryHeld(carryHeld(null, keys("KeyS"), "iso").held, keys("KeyS"), "side", true).intent.y).toBe(0);
  });

  it("changes nothing while the view stays the same", () => {
    const first = carryHeld(null, keys("KeyD"), "iso");
    expect(carryHeld(first.held, keys("KeyD"), "iso").intent).toEqual(keys("KeyD"));
  });
});
