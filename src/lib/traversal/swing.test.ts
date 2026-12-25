// How Elli swings on what she has caught, over small invented terrain with the toy physics of
// ./testing.ts, as Elli herself: on the way she came, back and forth, and still, and never into a wall.
import { describe, expect, it } from "vitest";
import type { ShapeDef, View } from "../level/contract";
import { sized } from "./body";
import { NO_INTENT, type Intent } from "./intent";
import { SWING, settled, stepSwing, type Swing } from "./swing";
import { terrainOf } from "./terrain";
import { DT, keys, levelWith, play, seconds, simOn, type Sim } from "./testing";

const FLOOR: ShapeDef = { id: "floor", at: [0, -0.25, 0], size: [40, 0.5, 40] };
/** A bough across the lane, 2.3 m up, and one along it. */
const ACROSS: ShapeDef = { id: "bough", at: [0, 2.3, 0], size: [0.3, 0.2, 4], grip: "branch" };
const ALONG: ShapeDef = { id: "bough", at: [0, 2.3, 0], size: [6, 0.2, 0.3], grip: "branch" };
const BLOCK: ShapeDef = { id: "block", at: [2, 1.2, 0], size: [3, 2.4, 4], grip: "ledge" };

/** The swing, frame by frame, from the catch on: she goes `on` from `x`, jumps after `run` seconds, and lets go of the direction as she hangs. */
function swings(shapes: ShapeDef[], x: number, on: Intent, run: number, view: View = "side", s = 8): { w: Sim; frames: Swing[] } {
  const w = play(simOn(terrainOf(levelWith([FLOOR, ...shapes], view)), { x, y: 0, z: 0 }, view), on, seconds(run));
  play(w, { ...on, jump: true }, 1);
  for (let i = 0; i < seconds(1.5) && w.s.mode.kind !== "hang"; i++) play(w, on, 1);
  if (w.s.mode.kind !== "hang") throw new Error("She doesn't hang.");
  const frames = [w.s.mode.swing];
  for (let i = 0; i < seconds(s); i++) {
    play(w, NO_INTENT, 1);
    if (w.s.mode.kind === "hang") frames.push(w.s.mode.swing);
  }
  return { w, frames };
}

const run = keys("KeyD", "ShiftLeft");
const walk = keys("KeyD");
const peak = (frames: Swing[], of: (s: Swing) => number) => Math.max(...frames.map(of));

describe("the swing after a catch", () => {
  it("carries on the way she came, comes back, and settles within a few swings", () => {
    const { w, frames } = swings([ACROSS], -2.6, run, 0.2);
    const ahead = frames.map((f) => f.ahead.at);
    const top = Math.max(...ahead);
    expect(top).toBeGreaterThan(0.25);
    expect(top).toBeLessThanOrEqual(SWING.most);
    // Back past the middle, less far, and less again.
    const first = ahead.indexOf(top);
    const low = Math.min(...ahead.slice(first));
    const second = Math.max(...ahead.slice(ahead.indexOf(low, first)));
    expect(low).toBeLessThan(-0.05);
    expect(-low).toBeLessThan(top);
    expect(second).toBeLessThan(-low);
    expect(frames.findIndex(settled) * DT).toBeGreaterThan(1.5);
    expect(settled(frames.at(-1)!)).toBe(true);
    // The rules hold her where she hangs all along.
    expect(w.feet.x).toBeCloseTo(0, 5);
  });

  it("is as long as a pendulum of her size takes", () => {
    const { frames } = swings([ACROSS], -2.6, run, 0.2);
    const ahead = frames.map((f) => f.ahead.at);
    const downs = ahead.flatMap((a, i) => (i > 0 && ahead[i - 1]! > 0 !== a > 0 ? [i] : []));
    const period = 2 * (downs[1]! - downs[0]!) * DT;
    expect(period).toBeCloseTo((2 * Math.PI * Math.sqrt(sized(SWING.length) / 9.81)) / Math.sqrt(1 - SWING.damping ** 2), 1);
  });

  it("goes further the faster she came, and hardly at all from a jump straight up", () => {
    // On past the bough: she starts as far behind it as she caught it from.
    const from = (on: Intent, x: number, r: number) => peak(swings([ACROSS], x, on, r).frames, (f) => f.ahead.at);
    const [ran, walked, still] = [from(run, -2.6, 0.2), from(walk, -1, 0.2), from(keys("Space"), 0, 0)];
    expect(ran).toBeGreaterThan(walked);
    expect(walked).toBeGreaterThan(still);
    expect(still).toBeLessThan(0.05);
  });

  it("starts from where she was, with no leap", () => {
    for (const { frames } of [swings([ACROSS], -2.6, run, 0.2), swings([ALONG], -2.5, run, 0.2), swings([BLOCK], -1, run, 0.1)]) {
      for (let i = 1; i < frames.length; i++) {
        for (const k of ["ahead", "side", "legsAhead", "legsSide"] as const) expect(Math.abs(frames[i]![k].at - frames[i - 1]![k].at)).toBeLessThan(0.12);
        expect(Math.abs(frames[i]!.drop.at - frames[i - 1]!.drop.at)).toBeLessThan(0.06);
      }
    }
  });

  it("goes to her side along a bough that runs the way she came, and her legs follow late", () => {
    const { frames } = swings([ALONG], -2.5, run, 0.2);
    expect(peak(frames, (f) => f.side.at)).toBeGreaterThan(0.12);
    expect(peak(frames, (f) => Math.abs(f.ahead.at))).toBeLessThan(0.05);
    const at = (of: (s: Swing) => number) => frames.findIndex((f) => of(f) === peak(frames, of));
    expect(at((f) => f.legsSide.at)).toBeGreaterThan(at((f) => f.side.at));
  });

  it("stops at the face of a ledge, and settles sooner than on a free bough", () => {
    const wall = swings([BLOCK], -1, run, 0.1).frames;
    const free = swings([ACROSS], -2.6, run, 0.2).frames;
    expect(peak(wall, (f) => Math.max(f.ahead.at, f.legsAhead.at))).toBeLessThan(0.13);
    expect(wall.findIndex(settled)).toBeLessThan(free.findIndex(settled));
  });

  it("stays clear of a post beside or behind her", () => {
    const post: ShapeDef = { id: "post", at: [0.7, 1, 0], size: [0.1, 2, 0.4] };
    const near = peak(swings([ACROSS, post], -2.6, run, 0.2).frames, (f) => Math.max(f.ahead.at, f.legsAhead.at));
    // Its near side is 0.65 m from her middle, and her body reaches 0.14 m ahead of it.
    expect(near).toBeLessThan(Math.asin((0.65 - sized(SWING.body)) / sized(SWING.length)) + 0.01);
  });

  it("comes out the same at any frame rate", () => {
    const start = swings([ACROSS], -2.6, run, 0.2, "side", 0).frames[0]!;
    const room = { ahead: SWING.most, behind: SWING.most, right: SWING.most, left: SWING.most };
    const after = (fps: number) => {
      let s = start;
      for (let i = 0; i < fps; i++) s = stepSwing(s, room, 1 / fps);
      return s;
    };
    for (const k of ["ahead", "legsAhead", "drop"] as const) expect(after(20)[k].at).toBeCloseTo(after(120)[k].at, 1);
  });
});
