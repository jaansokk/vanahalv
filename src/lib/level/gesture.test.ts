// How Elli answers Interact with her body: one action a press, a reach, a hesitation, a short step, and where she holds what she carries.
import { describe, expect, it } from "vitest";
import { APPROACH_S, HESITATE_S, HOLD, REACH_S, STEP_SPEED, approach, busy, createPressGate, gesturePose, heldAt, hesitate, reachFor, stepApproach, stepGesture, type Gesture } from "./gesture";

const DT = 1 / 60;
const run = (g: Gesture | null, seconds: number) => {
  for (let t = 0; t < seconds - 1e-9; t += DT) g = stepGesture(g, DT);
  return g;
};

describe("one action a press", () => {
  it("acts as a key or a touch goes down, and not again until it is let go", () => {
    const gate = createPressGate();
    expect(gate.down("KeyE")).toBe(true);
    // Held: the browser's repeats, and a second finger on the held button, do nothing.
    expect(gate.down("KeyE")).toBe(false);
    expect(gate.down("touch")).toBe(true);
    expect(gate.down("touch")).toBe(false);
    gate.up("KeyE");
    expect(gate.down("KeyE")).toBe(true);
    gate.clear();
    expect(gate.down("touch")).toBe(true);
  });

  it("keeps each finger's touch apart, so another finger's taps don't free a held one", () => {
    const gate = createPressGate();
    expect(gate.down("touch:1")).toBe(true);
    expect(gate.down("touch:2")).toBe(true);
    gate.up("touch:2");
    expect(gate.down("touch:1")).toBe(false);
    expect(gate.down("touch:2")).toBe(true);
  });
});

describe("a reach and a hesitation", () => {
  it("reaches for a moment, during which further presses wait", () => {
    let g: Gesture | null = reachFor({ x: 1, y: 1, z: 0 });
    expect(busy(g)).toBe(true);
    g = run(g, 0.2);
    expect(gesturePose(g)).toMatchObject({ reach: 1, look: "point" });
    g = run(g, REACH_S);
    expect(g).toBeNull();
    expect(busy(g)).toBe(false);
  });

  it("lifts what she carries and looks at it when a carried thing rules a move out, and holds the pose while it is asked again", () => {
    let g: Gesture | null = hesitate(null, "dive");
    expect(busy(g)).toBe(false);
    g = run(g, 0.5);
    expect(gesturePose(g)).toEqual({ reach: 0, lift: 1, look: "held" });
    for (let i = 0; i < 120; i++) g = stepGesture(hesitate(g, "dive"), DT);
    expect(gesturePose(g).lift).toBe(1);
    expect(run(g, HESITATE_S)).toBeNull();
  });

  it("lowers it a little and draws it back, looking where it would have gone, when she keeps it", () => {
    let g: Gesture | null = hesitate(null, "keep", { x: 1, y: 0, z: 0 });
    g = run(g, 0.3);
    const pose = gesturePose(g);
    expect(pose.lift).toBeLessThan(0);
    expect(pose.look).toBe("point");
    expect(gesturePose(run(g, HESITATE_S / 2)).lift).toBe(0);
  });
});

describe("what she carries", () => {
  const feet = { x: 2, y: 0.5, z: -1 };
  const ahead = (yaw: number) => {
    const h = heldAt(feet, yaw, 0);
    return { x: h.x - feet.x, y: h.y - feet.y, z: h.z - feet.z };
  };

  it("is held in front of her, the way she faces, never towards the camera whatever her way", () => {
    // Facing +z, towards both cameras; away from them, -z; and along a side lane either way.
    for (const [yaw, x, z] of [
      [0, 0, 1],
      [Math.PI, 0, -1],
      [Math.PI / 2, 1, 0],
      [-Math.PI / 2, -1, 0],
    ] as const) {
      const h = ahead(yaw);
      expect(h.x).toBeCloseTo(x * HOLD.out, 10);
      expect(h.z).toBeCloseTo(z * HOLD.out, 10);
      expect(h.y).toBeCloseTo(HOLD.height, 10);
    }
    // Turning her turns it about her, at the same reach.
    for (let yaw = -Math.PI; yaw <= Math.PI; yaw += 0.3) expect(Math.hypot(ahead(yaw).x, ahead(yaw).z)).toBeCloseTo(HOLD.out, 10);
  });

  it("rises as she lifts it, as when a move is ruled out or she swims, and sinks as she keeps it", () => {
    expect(heldAt(feet, 1, 1).y - heldAt(feet, 1, 0).y).toBeCloseTo(HOLD.lift, 10);
    expect(heldAt(feet, 1, HOLD.swim).y).toBeGreaterThan(feet.y + 1.5);
    expect(heldAt(feet, 1, -0.5).y).toBeLessThan(heldAt(feet, 1, 0).y);
    expect(heldAt(feet, 1, 1).x).toBeCloseTo(heldAt(feet, 1, 0).x, 10);
  });
});

describe("a short approach", () => {
  it("turns her towards the target and steps to the end without passing it, then ends", () => {
    let a: ReturnType<typeof approach> | null = approach({ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 0.6, z: 0 });
    let feet = { x: 0, z: 0 };
    let first = true;
    while (a) {
      const s = stepApproach(a, feet, DT);
      expect(s.face).toEqual({ x: 1, z: 0 });
      if (first) expect(s.velocity.x).toBeCloseTo(STEP_SPEED);
      first = false;
      feet = { x: feet.x + s.velocity.x * DT, z: feet.z + s.velocity.z * DT };
      expect(feet.x).toBeLessThanOrEqual(0.6 + 1e-9);
      a = s.next;
    }
    expect(feet.x).toBeCloseTo(0.6, 1);
  });

  it("only turns her where no step is safe, for no longer than an approach lasts", () => {
    let a: ReturnType<typeof approach> | null = approach({ x: 0, z: 0 }, { x: 0, z: -3 }, null);
    let frames = 0;
    while (a) {
      const s = stepApproach(a, { x: 0, z: 0 }, DT);
      expect(s.velocity).toEqual({ x: 0, z: 0 });
      expect(s.face).toEqual({ x: 0, z: -1 });
      a = s.next;
      frames += 1;
    }
    expect(frames).toBeLessThanOrEqual(Math.ceil(APPROACH_S / DT) + 1);
  });
});
