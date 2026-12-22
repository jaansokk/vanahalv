// How Elli answers Interact with her body: one action a press, a reach, a hesitation, a short step, and where she holds what she carries.
import { describe, expect, it } from "vitest";
import type { ObjectState, WorldState } from "./contract";
import { APPROACH_S, HESITATE_S, HOLD, MOVE, REACH_S, STEP_SPEED, approach, busy, createPressGate, gesturePose, handedAt, handedWeight, handover, handsMeet, heldAt, hesitate, reachFor, squatFor, stepApproach, stepGesture, type Gesture } from "./gesture";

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
    expect(gesturePose(g)).toEqual({ reach: 0, crouch: 0, lift: 1, look: "held" });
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

describe("taking and putting down", () => {
  const feet = { x: 0, y: 0.5, z: 0 };
  const hold = heldAt(feet, 0, 0);
  const meets = (g: Gesture) => {
    let t = 0;
    for (let x: Gesture | null = g; x; x = stepGesture(x, DT), t += DT) if (handsMeet(x, DT)) return t + DT;
    return null;
  };

  it("squats for what lies below her hips, as far as it is low, and only reaches for what is at her hips or above", () => {
    expect(squatFor(feet, { x: 0.3, y: 0.5 + MOVE.ground, z: 0 })).toBeCloseTo(1, 10);
    expect(squatFor(feet, { x: 0.3, y: 0.5, z: 0 })).toBe(1);
    expect(squatFor(feet, { x: 0.3, y: 0.5 + 0.6, z: 0 })).toBeCloseTo(0.5, 10);
    expect(squatFor(feet, { x: 0.3, y: 0.5 + MOVE.hip, z: 0 })).toBe(0);
    expect(squatFor(feet, { x: 0.3, y: 0.5 + 1.4, z: 0 })).toBe(0);
    // In the air or the water she only reaches.
    expect(reachFor({ x: 0.3, y: 0.6, z: 0 }).kind === "reach" && reachFor({ x: 0.3, y: 0.6, z: 0 })).toMatchObject({ low: 0 });
  });

  it("goes down by the time her hand arrives, when the thing changes hands, and comes back up, a squat taking longer", () => {
    const squat = reachFor({ x: 0.3, y: 0.8, z: 0 }, feet, { way: "take", thing: { x: 0.3, y: 0.5, z: 0 }, yaw: 0 });
    const reach = reachFor({ x: 0.3, y: 1.7, z: 0 }, feet, { way: "take", thing: { x: 0.3, y: 1.4, z: 0 }, yaw: 0 });
    expect(meets(squat)).toBeCloseTo(MOVE.squat.contact, 1);
    expect(meets(reach)).toBeCloseTo(MOVE.reach.contact, 1);
    const atContact = (g: Gesture, c: number) => gesturePose(run(g, c + DT));
    expect(atContact(squat, MOVE.squat.contact).reach).toBe(1);
    expect(atContact(squat, MOVE.squat.contact).crouch).toBeCloseTo(1, 10);
    expect(atContact(reach, MOVE.reach.contact)).toMatchObject({ reach: 1, crouch: 0 });
    expect(gesturePose(run(squat, MOVE.squat.contact / 2)).crouch).toBeGreaterThan(0.3);
    expect(busy(run(squat, MOVE.reach.s))).toBe(true);
    expect(run(squat, MOVE.squat.s)).toBeNull();
    // It happens once, however the frames fall.
    let n = 0;
    for (let g: Gesture | null = squat; g; g = stepGesture(g, 0.07)) if (handsMeet(g, 0.07)) n++;
    expect(n).toBe(1);
  });

  it("leaves a thing she takes where it rests until her hand arrives, then brings it up into her hold", () => {
    const thing = { x: 0.3, y: 0.5, z: 0.4 };
    const g = reachFor({ x: 0.3, y: 0.8, z: 0.4 }, feet, { way: "take", thing, yaw: 0 });
    expect(handedAt(run(g, MOVE.squat.contact / 2), hold)).toEqual(thing);
    expect(handedWeight(run(g, MOVE.squat.contact / 2))).toBe(0);
    const after = handedAt(run(g, (MOVE.squat.contact + MOVE.squat.s) / 2), hold)!;
    expect(after.y).toBeGreaterThan(thing.y);
    expect(after.y).toBeLessThan(hold.y);
    expect(handedAt(run(g, MOVE.squat.s - 2 * DT), hold)!.y).toBeCloseTo(hold.y, 1);
  });

  it("takes a thing she puts down from her hold to where it comes to rest, and leaves it there", () => {
    const thing = { x: 0.6, y: 0.5, z: 0 };
    const g = reachFor({ x: 0.6, y: 0.8, z: 0 }, feet, { way: "put", thing, yaw: 0 });
    expect(handedAt(run(g, DT), hold)!.y).toBeCloseTo(hold.y, 1);
    expect(handedAt(run(g, MOVE.squat.contact + DT), hold)).toEqual(thing);
    expect(handedAt(run(g, MOVE.squat.s - 0.05), hold)).toEqual(thing);
    expect(handedAt(reachFor({ x: 0, y: 1, z: 0 }), hold)).toBeNull();
  });

  it("knows what changes hands: a thing taken from where it rests, one put down where it comes to rest, or given away, held out", () => {
    const at = { x: 1, y: 1.4, z: 0 };
    const feet = { x: 0, y: 0, z: 0 };
    const rest = { location: "yard", x: 1, z: 2 };
    const world = (carrying: string | null, place: ObjectState["place"]) => ({ objects: { sack: { state: "rest", place, yaw: 0 } }, carrying, solved: [], facts: {}, ending: null }) as unknown as WorldState;
    expect(handover(world(null, rest), world("sack", "carried"), at, feet)).toEqual({ way: "take", thing: { x: 1, y: 0, z: 2 }, yaw: 0 });
    expect(handover(world("sack", "carried"), world(null, { ...rest, y: 0.95 }), at, feet)).toEqual({ way: "put", thing: { x: 1, y: 0.95, z: 2 }, yaw: 0 });
    expect(handover(world("sack", "carried"), world(null, "gone"), at, feet)).toMatchObject({ way: "give", thing: at });
    // Given to someone whose feet are the point, she holds it out, not down.
    expect(handover(world("sack", "carried"), world(null, "gone"), { x: 1, y: 0.2, z: 0 }, feet)).toMatchObject({ way: "give", thing: { x: 1, y: HOLD.height, z: 0 } });
    expect(handover(world(null, rest), world(null, rest), at, feet)).toBeNull();
  });

  it("squats only to take or put down a thing, never to use something or give it away", () => {
    const low = { x: 0.4, y: 0.8, z: 0 };
    const of = (g: Gesture) => (g.kind === "reach" ? g.low : -1);
    expect(of(reachFor(low, feet, { way: "take", thing: low, yaw: 0 }))).toBeCloseTo(1, 10);
    expect(of(reachFor(low, feet, { way: "put", thing: low, yaw: 0 }))).toBeCloseTo(1, 10);
    expect(of(reachFor(low, feet, { way: "give", thing: low, yaw: NaN }))).toBe(0);
    expect(of(reachFor(low, feet))).toBe(0);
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
