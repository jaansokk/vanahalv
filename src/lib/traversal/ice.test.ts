// Level ice, on invented ground with the same toy physics as ./step.test.ts: short slow steps, a glide
// only from a run-up on firmer ground, and firm ground that holds her again.

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { View } from "../controls";
import type { ShapeDef } from "../level/contract";
import { SPEED } from "../locomotion";
import { ADULT, ELLI, paced, setBody, type Flat } from "./body";
import { ICE, edgeAt, edgePoint, iceAt, iceOf, isOn, stepGlide } from "./ice";
import { NO_INTENT, type Intent } from "./intent";
import { terrainOf } from "./terrain";
import { JUMP, stepTraverse } from "./step";
import { keys, last, levelWith, play, simOn, stick, type Sim } from "./testing";

const FLOOR: ShapeDef = { id: "floor", at: [0, -0.5, 0], size: [60, 1, 40] };
/** A sheet far longer than any glide, and a puddle shorter than hers. */
const SHEET: ShapeDef = { id: "sheet", at: [10, -0.04, 0], size: [20, 0.08, 8], ice: true };
const PUDDLE: ShapeDef = { id: "puddle", at: [4.5, -0.04, 0], size: [3, 0.08, 4], ice: true };
const POST: ShapeDef = { id: "post", at: [4, 1, 0], size: [0.4, 2, 6] };

const RUN = keys("KeyD", "ShiftLeft");
/** A stick never gathers a run, as a key held for long does. */
const WALK = stick(0.7, 0);
const speed = (w: Sim) => Math.hypot(w.v.x, w.v.z);
const sim = (shapes: ShapeDef[], x: number, view: View = "side", z = 0, facing: Flat = { x: 1, z: 0 }): Sim => simOn(terrainOf(levelWith(shapes, view)), { x, y: 0, z }, view, facing);
/** Plays `intent` until `done`, at most ten seconds. */
function until(w: Sim, intent: Intent, done: (w: Sim) => boolean): Sim {
  for (let i = 0; i < 10 * (w.fps ?? 60) && !done(w); i++) play(w, intent, 1);
  expect(done(w)).toBe(true);
  return w;
}
const glides = (w: Sim) => last(w)?.pose === "glide";
/** Running at the ice along x until she glides. */
const onto = (shapes: ShapeDef[], fps = 60, view: View = "side") => {
  const w = sim(shapes, view === "side" ? -2 : -1.5, view, view === "side" ? 0 : 2.5);
  w.fps = fps;
  return until(w, view === "side" ? RUN : stick(1, 0), glides);
};
const FRAMES = [30, 60] as const;

describe("a sheet of ice", () => {
  const ice = iceOf("puddle", [2, -0.04, 1], [6, 0.08, 2]);
  it("has a ragged edge, near its shape's box and nowhere outside it", () => {
    const outs = Array.from({ length: 360 }, (_, i) => edgeAt(ice, (i * Math.PI) / 180));
    for (let i = 0; i < 360; i++) {
      const p = edgePoint(ice, (i * Math.PI) / 180);
      expect(Math.abs(p.x - 2)).toBeLessThanOrEqual(3);
      expect(Math.abs(p.z - 1)).toBeLessThanOrEqual(1);
    }
    expect(Math.min(...outs)).toBeGreaterThan(0.75);
    expect(Math.max(...outs) - Math.min(...outs)).toBeGreaterThan(0.1);
  });

  it("is there within its edge, at its own height, and not at its box's corners", () => {
    expect(isOn(ice, 2, 1)).toBe(true);
    expect(isOn(ice, 4.95, 1.97)).toBe(false);
    expect(isOn(ice, 5.2, 1)).toBe(false);
    expect(iceAt([ice], { x: 2, y: 0, z: 1 })).toBe(ice);
    expect(iceAt([ice], { x: 2, y: 0.5, z: 1 })).toBeNull();
  });

  it("differs from the next one in its edge, and is the same each time", () => {
    const other = iceOf("another", [2, -0.04, 1], [6, 0.08, 2]);
    expect(edgeAt(other, 1)).not.toBeCloseTo(edgeAt(ice, 1), 3);
    expect(iceOf("puddle", [2, -0.04, 1], [6, 0.08, 2])).toEqual(ice);
  });
});

describe("a glide's own rules", () => {
  it("takes her as far at any number of frames a second", () => {
    const far = (dt: number) => {
      let [g, x] = [{ dir: { x: 1, z: 0 }, speed: 2.83 } as { dir: Flat; speed: number } | null, 0];
      while (g) {
        const step = stepGlide(g, dt);
        x += step.speed * dt;
        g = step.next;
      }
      return x;
    };
    for (const fps of [20, 30, 60, 144]) expect(far(1 / fps)).toBeCloseTo((2.83 * 2.83) / 2 / ICE.slows, 6);
  });
});

describe.each([["the grown", ADULT.scale], ["the child's", ELLI.scale]])("ice under %s feet", (_, scale) => {
  beforeEach(() => setBody(scale));
  afterEach(() => setBody(ELLI.scale));

  it.each(FRAMES)("is walked and run on at a share of her pace, on short steps, at %i frames a second", (fps) => {
    const w = sim([FLOOR, SHEET], 5);
    w.fps = fps;
    play(w, WALK, 5);
    expect(speed(w)).toBeCloseTo(paced(SPEED.walk) * ICE.share, 5);
    expect(last(w)).toMatchObject({ short: true, pose: "stand" });
    play(w, RUN, fps);
    expect(speed(w)).toBeCloseTo(paced(SPEED.run) * ICE.share, 5);
    expect(w.drives.some((d) => d.pose === "glide")).toBe(false);
    play(w, NO_INTENT, 2);
    expect(speed(w)).toBe(0);
  });

  it("has her walk onto it without a glide", () => {
    const w = until(sim([FLOOR, SHEET], -1), WALK, (s) => s.s.ice);
    play(w, WALK, 60);
    expect(w.drives.some((d) => d.pose === "glide")).toBe(false);
    expect(speed(w)).toBeCloseTo(paced(SPEED.walk) * ICE.share, 5);
  });

  it.each(FRAMES)("has her glide from a run, let go of or not, until she stands, at %i frames a second", (fps) => {
    const from = onto([FLOOR, SHEET], fps);
    const x = from.feet.x;
    play(from, NO_INTENT, 6 * fps);
    const far = from.feet.x - x;
    expect(far).toBeCloseTo(Math.min(paced(ICE.most), paced(SPEED.run)) ** 2 / 2 / ICE.slows, 0);
    if (scale === ELLI.scale) {
      expect(far).toBeGreaterThan(3.5);
      expect(far).toBeLessThan(5);
    }
    expect(speed(from)).toBeCloseTo(0, 3);
    const gliding = from.drives.filter((d) => d.pose === "glide");
    // She slows evenly: never faster than the frame before.
    for (let i = 1; i < gliding.length; i++) expect(gliding[i]!.velocity.x).toBeLessThanOrEqual(gliding[i - 1]!.velocity.x + 1e-9);
    expect(gliding.every((d) => !d.short && d.face?.x === 1)).toBe(true);
  });

  it("takes her as far at 30 frames a second as at 60", () => {
    const [a, b] = FRAMES.map((fps) => {
      const w = onto([FLOOR, SHEET], fps);
      const x = w.feet.x;
      return play(w, NO_INTENT, 6 * fps).feet.x - x;
    });
    expect(Math.abs(a! - b!)).toBeLessThan(0.08);
  });

  it("has her step on once the glide is slow, if a direction is held, and go no faster for running", () => {
    const w = onto([FLOOR, SHEET]);
    until(w, RUN, (s) => !glides(s));
    const n = w.drives.length;
    play(w, RUN, 90);
    // Evenly, from as slow as she had become.
    const steps = w.drives.slice(n - 1).map((d) => d.velocity.x);
    for (let i = 1; i < steps.length; i++) expect(Math.abs(steps[i]! - steps[i - 1]!)).toBeLessThan(0.3);
    expect(speed(w)).toBeCloseTo(paced(SPEED.run) * ICE.share, 1);
    expect(w.drives.slice(n).some((d) => d.pose === "glide")).toBe(false);
  });

  it("holds her again on firm ground, where she comes to stand in a step or two", () => {
    const w = onto([FLOOR, PUDDLE]);
    until(w, NO_INTENT, (s) => !glides(s));
    expect(w.feet.x).toBeGreaterThan(5.4);
    const [x, fast] = [w.feet.x, speed(w)];
    expect(fast).toBeGreaterThan(0.3);
    play(w, NO_INTENT, 90);
    expect(speed(w)).toBeLessThan(0.05);
    expect(w.feet.x - x).toBeGreaterThan(0.1);
    expect(w.feet.x - x).toBeLessThan(1);
  });

  it("lets her run on over firm ground without a lurch", () => {
    const w = onto([FLOOR, PUDDLE]);
    until(w, RUN, (s) => !glides(s));
    const most = Math.max(...Array.from({ length: 60 }, () => speed(play(w, RUN, 1))));
    expect(most).toBeLessThanOrEqual(paced(SPEED.run) + 0.01);
    expect(speed(w)).toBeCloseTo(paced(SPEED.run), 1);
  });

  it("has her glide too when the rim sends her up a little as she comes onto it", () => {
    const run = until(sim([FLOOR, SHEET], -2), RUN, (s) => s.feet.x > -0.3 && speed(s) > paced(SPEED.run) - 0.01);
    const on = { x: 0.6, y: 0.04, z: 0 };
    const sense = (y: number) => ({ feet: on, velocity: { ...run.v, y }, grounded: true, view: "side" as const, pace: null, facing: { x: 1, z: 0 } });
    // As it is in play: on the ground still, and rising by more than half a metre a second for a frame or two.
    let state = run.s;
    for (const up of [0.63, 0.55]) {
      const rising = stepTraverse(run.t, state, RUN, sense(up), run.safe, 1 / 60);
      expect(rising.drive.pose).toBe("stand");
      expect(rising.drive.velocity.x).toBeCloseTo(paced(SPEED.run), 2);
      state = rising.state;
    }
    expect(stepTraverse(run.t, state, RUN, sense(0.2), run.safe, 1 / 60).drive.pose).toBe("glide");
  });

  it("needs a new run-up after a glide", () => {
    const w = onto([FLOOR, SHEET]);
    play(w, NO_INTENT, 240);
    const n = w.drives.length;
    play(w, keys("KeyA", "ShiftLeft"), 60);
    expect(w.drives.slice(n).some((d) => d.pose === "glide")).toBe(false);
    until(w, keys("KeyA", "ShiftLeft"), (s) => s.feet.x < -1);
    until(w, RUN, glides);
  });

  it("isn't turned back in a glide by the other direction, and steps back once it is slow", () => {
    const w = onto([FLOOR, SHEET]);
    const back = keys("KeyA");
    play(w, back, 20);
    expect(w.v.x).toBeGreaterThan(1);
    until(w, back, (s) => !glides(s));
    expect(speed(w)).toBeLessThanOrEqual(paced(SPEED.walk) * ICE.share + 0.01);
    play(w, back, 30);
    expect(w.v.x).toBeLessThan(-0.5);
  });

  it("lets a held direction steer her a little from above, and not on a lane", () => {
    const w = onto([FLOOR, SHEET], 60, "iso");
    const dir = { ...w.s.glide!.dir };
    const from = { ...w.feet };
    play(w, stick(0, 1), 60);
    const [dx, dz] = [w.feet.x - from.x, w.feet.z - from.z];
    const across = Math.abs(dx * -dir.z + dz * dir.x);
    expect(across).toBeGreaterThan(0.1);
    expect(across).toBeLessThan(0.7);
    const lane = onto([FLOOR, SHEET]);
    play(lane, stick(0, -1), 60);
    expect(lane.feet.z).toBe(0);
  });

  it("is stopped by something solid without a bounce, and stays there", () => {
    const w = onto([FLOOR, SHEET, POST]);
    play(w, NO_INTENT, 240);
    expect(w.feet.x).toBeLessThan(3.8);
    expect(w.feet.x).toBeGreaterThan(3);
    expect(speed(w)).toBeCloseTo(0, 3);
    expect(w.drives.every((d) => d.velocity.x >= 0)).toBe(true);
    expect(glides(w)).toBe(false);
  });

  it("has her glide as she comes down on it from a running jump", () => {
    const w = until(sim([FLOOR, SHEET], -3), RUN, (s) => s.feet.x > -0.5);
    play(w, keys("KeyD", "ShiftLeft", "Space"), 1);
    expect(last(w).jumped).toBe(true);
    until(w, RUN, glides);
    expect(w.feet.y).toBeCloseTo(0, 1);
    expect(speed(w)).toBeGreaterThan(paced(ICE.from) * 0.95);
  });

  it("gives her no glide for a jump taken on it", () => {
    const w = sim([FLOOR, SHEET], 6);
    play(w, RUN, 20);
    play(w, keys("KeyD", "ShiftLeft", "Space"), 1);
    expect(last(w)).toMatchObject({ jumped: true, velocity: { y: paced(JUMP) } });
    play(w, RUN, 120);
    expect(w.drives.some((d) => d.pose === "glide")).toBe(false);
  });

  it("lets her jump out of a glide with its speed, and glide on where she comes down", () => {
    const w = onto([FLOOR, SHEET]);
    const fast = w.v.x;
    play(w, keys("Space"), 1);
    expect(last(w).jumped).toBe(true);
    play(w, NO_INTENT, 10);
    expect(w.s.mode.kind).toBe("air");
    expect(w.v.x).toBeCloseTo(fast, 1);
    play(w, NO_INTENT, 60);
    expect(w.s.mode.kind).toBe("ground");
  });

  it("ends a glide as something other than the player says what she does", () => {
    const w = onto([FLOOR, SHEET]);
    w.busy = true;
    play(w, NO_INTENT, 1);
    expect(glides(w)).toBe(false);
    play(w, NO_INTENT, 90);
    expect(speed(w)).toBeLessThan(0.05);
    w.busy = false;
    play(w, NO_INTENT, 30);
    expect(glides(w)).toBe(false);
  });

  it("is glided over with her hands full, too", () => {
    const w = sim([FLOOR, SHEET], -2);
    w.laden = true;
    until(w, RUN, glides);
  });
});
