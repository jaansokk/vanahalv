// How Elli answers Interact with her body: one action a press, a reach, a hesitation, a short step, and where she holds what she carries.
// The expectations of the rules' arithmetic are stated in the grown Elli's numbers, which the rules
// are written in: each test starts from her body, and puts Elli's in play where it says, as for all
// that the fixtures let her carry.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ADULT, ELLI, setBody } from "../traversal/body";
import type { LevelModule, ObjectDef, ObjectState, WorldState } from "./contract";
import cottageYard from "./fixtures/cottage-yard.level";
import encounterTrail from "./fixtures/encounter-trail.level";
import ferryLanding from "./fixtures/ferry-landing.level";
import figureYard from "./fixtures/figure-yard.level";
import guidedWood from "./fixtures/guided-wood.level";
import practiceYard from "./fixtures/practice-yard.level";
import sluiceCrossing from "./fixtures/sluice-crossing.level";
import traversalCourse from "./fixtures/traversal-course.level";
import { APPROACH_S, CARRY, HESITATE_S, HOLD, MOVE, READING, REACH_S, STEP_SPEED, approach, busy, createPressGate, gesturePose, gripsAt, handedAt, handedWeight, handover, handsMeet, heldAt, hesitate, holdOf, reachFor, readAt, readingWay, squatFor, stepApproach, stepGesture, toesFor, walkUp, type Gesture } from "./gesture";
import { THINGS } from "../made/catalogue";
import type { Vec3 } from "../traversal/body";
import { REACH_HIGH, TIPTOE, carriedOf, tiptoeGain } from "./reach";

beforeEach(() => setBody(ADULT.scale));
afterEach(() => setBody(ELLI.scale));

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
  it("keeps her hand on what goes on turning under it, and arrives no later for it", () => {
    const short = reachFor({ x: 0, y: 0.6, z: 0.4 });
    const long = { ...short, stays: 0.6 } as Gesture;
    const at = (g: Gesture | null, t: number) => gesturePose(g && { ...g, t }).reach;
    expect(at(long, MOVE.reach.contact)).toBe(1);
    expect(at(short, REACH_S)).toBe(0);
    expect(at(long, REACH_S)).toBe(1);
    expect(at(long, REACH_S + 0.6)).toBe(0);
    expect(stepGesture({ ...long, t: REACH_S }, 0.1)).not.toBeNull();
    expect(stepGesture({ ...long, t: REACH_S + 0.55 }, 0.1)).toBeNull();
  });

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
    let g: Gesture | null = hesitate(null, "climb");
    expect(busy(g)).toBe(false);
    g = run(g, 0.5);
    expect(gesturePose(g)).toEqual({ reach: 0, crouch: 0, toes: 0, lift: 1, heave: 0, look: "held" });
    for (let i = 0; i < 120; i++) g = stepGesture(hesitate(g, "climb"), DT);
    expect(gesturePose(g).lift).toBe(1);
    expect(run(g, HESITATE_S)).toBeNull();
  });

  it("lifts it and looks at it once when she presses on into water too deep to wade with it, and is done", () => {
    // The rules refuse the deep once for a press (../traversal/step.ts), so the movement plays through
    // while the direction is still held: up, a look, and down again.
    let g: Gesture | null = hesitate(null, "swim");
    expect(busy(g)).toBe(false);
    g = run(g, 0.5);
    expect(gesturePose(g)).toEqual({ reach: 0, crouch: 0, toes: 0, lift: 1, heave: 0, look: "held" });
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

  it("rises as she lifts it, as when a move is ruled out, and sinks as she keeps it", () => {
    expect(heldAt(feet, 1, 1).y - heldAt(feet, 1, 0).y).toBeCloseTo(HOLD.lift, 10);
    // She never swims with it, so there is no hold for the water.
    expect(Object.keys(HOLD)).toEqual(["height", "out", "lift"]);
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

  it("walks her all the way up to a spot further off, and only then her hand goes out", () => {
    const [target, to] = [{ x: 2.4, z: 0 }, { x: 1.9, z: 0 }];
    const { approach: a, before } = walkUp({ x: 0, z: 0 }, target, to);
    let on: ReturnType<typeof approach> | null = a;
    let g: Gesture | null = { ...reachFor({ ...target, y: 0.1 }, { x: 0, y: 0, z: 0 }, { way: "put", thing: { ...target, y: 0.1 }, yaw: 0 }), t: -before } as Gesture;
    let feet = { x: 0, z: 0 };
    while (g && !handsMeet(g, DT)) {
      if (feet.x < 1.8) expect([handedWeight(g), gesturePose(g).crouch]).toEqual([1, 0]);
      const s: ReturnType<typeof stepApproach> | null = on && stepApproach(on, feet, DT);
      if (s) feet = { x: feet.x + s.velocity.x * DT, z: feet.z + s.velocity.z * DT };
      on = s?.next ?? null;
      g = stepGesture(g, DT);
    }
    expect(feet.x).toBeCloseTo(1.9, 1);
  });
});

/** Elli's height, a six-year-old's, as a share of the grown Elli's. */
const SIX = ELLI.scale;
const FIXTURES: readonly LevelModule[] = [cottageYard, encounterTrail, ferryLanding, figureYard, guidedWood, practiceYard, sluiceCrossing, traversalCourse];
/** Everything a fixture lets her carry, as `level thing`. */
const CARRIED: readonly (readonly [string, ObjectDef])[] = FIXTURES.flatMap((m) => (m.objects ?? []).filter((o) => o.carry).map((o) => [`${m.id} ${o.id}`, o] as const));
const thing = (name: string) => carriedOf(CARRIED.find(([n]) => n === name)![1]);

describe("how low Elli carries", () => {
  const feet = { x: 2, y: 0.5, z: -1 };

  it("leaves the hold of a body the grown Elli's size exactly as the rule writes it, for everything the fixtures have to carry", () => {
    expect(CARRIED.map(([name]) => name)).toEqual(["cottage-yard sack", "ferry-landing lamp", "ferry-landing bucket", "figure-yard sack", "figure-yard jar", "practice-yard bell", "sluice-crossing basket"]);
    for (const [, object] of CARRIED) {
      const carried = carriedOf(object);
      expect(holdOf(carried)).toEqual({ height: HOLD.height, out: HOLD.out });
      for (const yaw of [0, 1, Math.PI / 2, -2.5])
        for (const lift of [-0.5, 0, 0.3, 0.8, 1]) {
          // The hold as it was before a thing's size was asked: 0.93 m up, 0.3 m ahead, lifted by 0.75 m.
          const was = { x: feet.x + Math.sin(yaw) * HOLD.out, y: feet.y + HOLD.height + HOLD.lift * lift, z: feet.z + Math.cos(yaw) * HOLD.out };
          expect(heldAt(feet, yaw, lift, carried)).toEqual(was);
          expect(heldAt(feet, yaw, lift)).toEqual(was);
        }
      // And her hands go to her hold, as they did.
      expect(gripsAt(heldAt(feet, 1, 0, carried), feet, 1, carried)).toBeNull();
    }
  });

  it("has her carry each thing with its top no higher than her collar, and its base above her knees", () => {
    setBody(SIX);
    const collar = CARRY.collar * SIX;
    expect(collar).toBeCloseTo(0.887, 3);
    const heights = Object.fromEntries(CARRIED.map(([name, object]) => [name, +holdOf(carriedOf(object)).height.toFixed(3)]));
    // The grown Elli's hold for her size would be 0.644 m for each.
    expect(heights).toEqual({
      "cottage-yard sack": 0.43,
      "ferry-landing lamp": 0.467,
      "ferry-landing bucket": 0.492,
      "figure-yard sack": 0.43,
      "figure-yard jar": 0.644,
      "practice-yard bell": 0.537,
      "sluice-crossing basket": 0.527,
    });
    for (const [name, object] of CARRIED) {
      const carried = carriedOf(object);
      const hold = holdOf(carried);
      expect(hold.height).toBeGreaterThanOrEqual(CARRY.low * SIX - 1e-9);
      expect(hold.height).toBeLessThanOrEqual(HOLD.height * SIX + 1e-9);
      // A model is taken as tall as its largest size, so a sack's top is a bound, and the lowest hold decides.
      if (object.boxes) expect(hold.height + carried.height, name).toBeLessThanOrEqual(collar + 1e-9);
      // Its near side clear of her middle, and its middle no further ahead than her arms hold it.
      expect(hold.out).toBeGreaterThanOrEqual(HOLD.out * SIX - 1e-9);
      expect(hold.out).toBeLessThanOrEqual(CARRY.far * SIX + 1e-9);
      if (CARRY.clear * SIX + carried.depth <= CARRY.far * SIX) expect(hold.out - carried.depth, name).toBeGreaterThanOrEqual(CARRY.clear * SIX - 1e-9);
    }
    // The basket that hid her face: 0.36 m tall, its top was 1 m up, at her eyes, and is now at her collar.
    expect(HOLD.height * SIX + thing("sluice-crossing basket").height).toBeCloseTo(1.004, 3);
    expect(holdOf(thing("sluice-crossing basket")).height + 0.36).toBeCloseTo(collar, 9);
    // The lamp's pane, 0.04 to 0.28 m up it, sits by her tummy, below her collar.
    expect(holdOf(thing("ferry-landing lamp")).height + 0.28).toBeLessThan(0.76);
  });

  it("carries the more lowly the smaller she is, and nothing lower than her knees", () => {
    const basket = thing("sluice-crossing basket");
    const tops = [ADULT.scale, 0.85, SIX].map((scale) => (setBody(scale), holdOf(basket).height + basket.height));
    expect(tops).toEqual([...tops].sort((a, b) => b - a));
    setBody(SIX);
    expect(holdOf({ height: 2, depth: 0.1, width: 0.1 }).height).toBeCloseTo(CARRY.low * SIX);
    // With nothing said of what she carries, her hold is the grown Elli's for her size.
    expect(holdOf()).toEqual({ height: HOLD.height * SIX, out: HOLD.out * SIX });
  });

  it("raises it as high as the grown Elli's hold would go for her size, however low she carries it", () => {
    setBody(SIX);
    const lamp = thing("ferry-landing lamp");
    expect(heldAt(feet, 0, 1, lamp).y - feet.y).toBeCloseTo((HOLD.height + HOLD.lift) * SIX);
    expect(heldAt(feet, 0, -0.5, lamp).y).toBeLessThan(heldAt(feet, 0, 0, lamp).y);
    expect(heldAt(feet, 0, -0.5, lamp).y).toBeGreaterThan(feet.y);
  });

  it("puts her hands on its two sides, level with each other, towards its near side and within her arms", () => {
    setBody(SIX);
    for (const [name, object] of CARRIED) {
      const carried = carriedOf(object);
      for (const yaw of [0, Math.PI / 2, 2]) {
        const hold = heldAt(feet, yaw, 0, carried);
        const grips = gripsAt(hold, feet, yaw, carried)!;
        // Either side of its middle line, as far apart as it is wide, or as her arms spread.
        const across = { x: Math.cos(yaw), z: -Math.sin(yaw) };
        const side = (p: { x: number; z: number }) => (p.x - hold.x) * across.x + (p.z - hold.z) * across.z;
        expect(side(grips.l), name).toBeCloseTo(Math.min(carried.width, CARRY.wide * SIX));
        expect(side(grips.r), name).toBeCloseTo(-Math.min(carried.width, CARRY.wide * SIX));
        // On it: between its base and its top.
        expect(grips.l.y).toBe(grips.r.y);
        expect(grips.l.y, name).toBeGreaterThan(hold.y);
        expect(grips.l.y, name).toBeLessThanOrEqual(hold.y + carried.height + 1e-9);
        // No further from her shoulder than her arm is long.
        const shoulder = { x: feet.x + across.x * CARRY.shoulder.half * SIX, y: feet.y + CARRY.shoulder.height * SIX, z: feet.z + across.z * CARRY.shoulder.half * SIX };
        const far = Math.hypot(grips.l.x - shoulder.x, grips.l.y - shoulder.y, grips.l.z - shoulder.z);
        if (grips.l.y < hold.y + carried.height - 1e-6) expect(far, name).toBeLessThanOrEqual(CARRY.arm * SIX + 1e-9);
      }
    }
  });
});

describe("a handle, held where it says", () => {
  const feet = { x: 2, y: 0.4, z: -1 };
  const staff = { height: 0.05, depth: 0.03, width: 0.7, hands: { l: [0.18, 0.02, 0], r: [-0.12, 0.03, 0.01] } } as const;

  it("has a palm on each place, whichever way she faces, with her wrists above and behind", () => {
    setBody(SIX);
    for (const yaw of [0, Math.PI / 2, 2]) {
      const hold = heldAt(feet, yaw, 0, staff);
      const grips = gripsAt(hold, feet, yaw, staff)!;
      for (const side of ["l", "r"] as const) {
        const [x, y, z] = staff.hands[side];
        const from = { x: grips[side].x - hold.x, y: grips[side].y - hold.y, z: grips[side].z - hold.z };
        expect(from.x * Math.cos(yaw) - from.z * Math.sin(yaw)).toBeCloseTo(x);
        expect(from.x * Math.sin(yaw) + from.z * Math.cos(yaw)).toBeCloseTo(z - CARRY.palm.back * SIX);
        expect(from.y).toBeCloseTo(y + CARRY.palm.up * SIX);
      }
    }
  });
});

describe("on her toes", () => {
  const feet = { x: 0, y: 0.2, z: 0 };
  const at = (above: number) => ({ x: 0.4, y: feet.y + above, z: 0 });

  it("never has a body the grown Elli's size on its toes", () => {
    expect(tiptoeGain()).toBe(0);
    for (const above of [1, REACH_HIGH, REACH_HIGH + 0.1, 3]) expect(toesFor(feet, at(above))).toBe(0);
    expect(reachFor(at(REACH_HIGH + 0.1), feet)).toEqual({ kind: "reach", at: at(REACH_HIGH + 0.1), t: 0, low: 0, hands: null });
  });

  it("has her rise for what is above her flat-footed reach, as far as it is above it", () => {
    setBody(SIX);
    const flat = REACH_HIGH * SIX;
    expect(tiptoeGain()).toBeCloseTo((TIPTOE.heels + TIPTOE.stretch) * SIX);
    expect(tiptoeGain()).toBeCloseTo(0.121, 3);
    expect(toesFor(feet, at(1))).toBe(0);
    expect(toesFor(feet, at(flat))).toBe(0);
    // A hair above it she is already well up on them, so that it shows.
    expect(toesFor(feet, at(flat + 0.005))).toBe(TIPTOE.least);
    expect(toesFor(feet, at(flat + tiptoeGain() * 0.8))).toBeCloseTo(0.8);
    expect(toesFor(feet, at(flat + tiptoeGain()))).toBeCloseTo(1);
    expect(toesFor(feet, at(flat + 1))).toBe(1);
  });

  it("goes up as her hand arrives and comes down with it, and not at all off the ground", () => {
    setBody(SIX);
    const high = at(REACH_HIGH * SIX + 0.1);
    let g: Gesture | null = reachFor(high, feet);
    expect(g).toMatchObject({ kind: "reach", low: 0 });
    expect((g as { toes?: number }).toes).toBeCloseTo(0.1 / tiptoeGain());
    expect(gesturePose(g).toes).toBe(0);
    g = run(g, MOVE.reach.contact);
    expect(gesturePose(g).toes).toBeCloseTo(0.1 / tiptoeGain(), 1);
    expect(gesturePose(g).crouch).toBe(0);
    expect(gesturePose(run(g, REACH_S)).toes).toBe(0);
    // In the air or in water there is no ground to rise from: her feet aren't given.
    expect(gesturePose(run(reachFor(high), MOVE.reach.contact)).toes).toBe(0);
  });
});

describe("a thing that rests higher than she holds it", () => {
  const hold = { x: 0, y: 0.5, z: 0.3 };
  const table = { x: 0, y: 0.75, z: 0.8 };
  const at = (g: Gesture, t: number) => handedAt({ ...g, t } as Gesture, hold)!;

  it("is lifted beside her before it goes across, so it comes over the edge of what it rests on", () => {
    const put = reachFor({ ...table, y: 1.05 }, { x: 0, y: 0, z: 0 }, { way: "put", thing: table, yaw: 0 });
    const way = [0.02, 0.05, 0.08, 0.11, 0.14].map((t) => at(put, t));
    // It never comes down on the way, and is as high as the table before it is over it.
    for (let i = 1; i < way.length; i++) expect(way[i]!.y).toBeGreaterThanOrEqual(way[i - 1]!.y - 1e-9);
    for (const p of way) if (p.z > 0.7) expect(p.y).toBeCloseTo(table.y, 9);
    for (const k of ["x", "y", "z"] as const) expect(at(put, 0)[k]).toBeCloseTo(hold[k], 9);
    expect(at(put, MOVE.reach.contact)).toEqual(table);
    expect(at(put, 0.3)).toEqual(table);
  });

  it("comes off across before it comes down, as it is taken", () => {
    const take = reachFor({ ...table, y: 1.05 }, { x: 0, y: 0, z: 0 }, { way: "take", thing: table, yaw: 0 });
    expect(at(take, 0.1)).toEqual(table);
    const way = [0.2, 0.25, 0.3, 0.35, 0.4].map((t) => at(take, t));
    for (let i = 1; i < way.length; i++) expect(way[i]!.y).toBeLessThanOrEqual(way[i - 1]!.y + 1e-9);
    for (const p of way) if (p.z > 0.7) expect(p.y).toBeCloseTo(table.y, 9);
  });

  it("goes straight where it rests no higher than her hold, as it always has", () => {
    const low = { x: 0, y: 0, z: 0.8 };
    const put = reachFor({ ...low, y: 0.3 }, { x: 0, y: 0, z: 0 }, { way: "put", thing: low, yaw: 0 });
    const p = at(put, 0.2);
    // On the line between them.
    expect((p.y - low.y) / (hold.y - low.y)).toBeCloseTo((p.z - low.z) / (hold.z - low.z), 9);
  });
});

describe("reading a book", () => {
  it("turns her aside from the camera, to the side she already faces", () => {
    for (const camera of [0, 0.7, 2.5, -1.9]) {
      for (const yaw of [-3, -1, 0.2, 1.4, 3]) {
        const way = readingWay({ x: Math.sin(camera) * 9, z: Math.cos(camera) * 9 }, yaw);
        const off = (a: number) => Math.atan2(Math.sin(a - camera), Math.cos(a - camera));
        const turned = off(Math.atan2(way.x, way.z));
        expect(Math.abs(turned)).toBeCloseTo(READING.aside, 9);
        expect(Math.sign(turned)).toBe(off(yaw) < 0 ? -1 : 1);
      }
    }
  });

  it("raises the book from where she would carry it to before her face, tilted, with a palm under each side", () => {
    const book = { width: 0.21, depth: 0.28, height: 0.06 } as ReturnType<typeof carriedOf>;
    const feet = { x: 2, y: 0.5, z: -1 };
    const hold = { x: 2, y: 1.2, z: -0.7 };
    const grips = { l: { x: 2.1, y: 1.2, z: -0.7 }, r: { x: 1.9, y: 1.2, z: -0.7 } };
    expect(readAt(hold, grips, feet, 0, 0, book)).toMatchObject({ hold, tilt: 0, grips, palms: { l: { weight: 0 }, r: { weight: 0 } } });
    const open = readAt(hold, grips, feet, 0, 1, book);
    expect(open.hold.y).toBeCloseTo(feet.y + READING.height);
    expect(open.hold.z).toBeCloseTo(feet.z + READING.out);
    expect(open.tilt).toBe(READING.tilt);
    // Her left hand is on her left, which is +x as she faces +z, both the same way from its gutter.
    expect(open.grips!.l.x - open.hold.x).toBeCloseTo(open.hold.x - open.grips!.r.x);
    expect(open.grips!.l.x).toBeGreaterThan(open.hold.x);
    expect(readAt(hold, null, feet, 0, 1, book).grips).toBeNull();
  });

  it("lays her palms flat against the boards, however she faces, where the open book's boards are", () => {
    // The made book's own halves stand up as far as her hands take them to.
    expect(THINGS.find((t) => t.id === "book")!.states!.open!.parts!.back!.turn![2]).toBeCloseTo(-READING.splay);
    const book = { width: 0.21, depth: 0.14, height: 0.062 } as ReturnType<typeof carriedOf>;
    const feet = { x: 2, y: 0.5, z: -1 };
    const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
    for (const yaw of [0, 1.2, -2.5]) {
      const none = { x: 0, y: 0, z: 0 };
      const { hold, grips, palms } = readAt(none, { l: none, r: none }, feet, yaw, 1, book);
      for (const side of ["l", "r"] as const) {
        const { along, up, out, weight } = palms[side];
        expect(weight).toBe(1);
        for (const [a, b] of [[along, up], [up, out], [out, along]] as const) expect(dot(a, b)).toBeCloseTo(0);
        for (const v of [along, up, out]) expect(dot(v, v)).toBeCloseTo(1);
        // Her wrist is under the board, near its edge, by no more than her palm is thick.
        const from = { x: grips![side].x - hold.x, y: grips![side].y - hold.y, z: grips![side].z - hold.z };
        expect(dot(from, up)).toBeLessThan(0);
        expect(dot(from, up)).toBeGreaterThan(-0.025);
        expect(dot(from, out)).toBeLessThan(book.width);
        expect(-dot(from, along)).toBeLessThan(book.depth);
        // Her left hand is on her left.
        expect(Math.sign(dot(from, { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) }))).toBe(side === "l" ? 1 : -1);
      }
    }
    expect(readAt(feet, null, feet, 0, 0.25, book).palms.l.weight).toBe(0.25);
  });
});
