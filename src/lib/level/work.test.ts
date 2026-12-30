// What Elli does with her whole body, by the rules alone: when it takes effect, how a blow falls and
// where it lands with each tool, and how she heaves and bores. ../workPose.test.ts lays it on her bones.
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Vec3 } from "../traversal/body";
import type { GestureKind, ObjectDef } from "./contract";
import { APPROACH_S, busy, gesturePose, handedAt, handsMeet, hurried, stepGesture, workFor, type Gesture } from "./gesture";
import type { Hoop } from "./onArm";
import { PLUCKS, WORK, toolOf, topOf, workAt, type Task, type Tool, type WorkPose, boredAt } from "./work";

const KINDS = Object.keys(WORK) as GestureKind[];
const thing = (more: Partial<ObjectDef>): ObjectDef => ({ id: "thing", name: "thing", location: "yard", at: { x: 0, z: 0 }, ...more });
const axe = toolOf(thing({ asset: "library:item_axe_hand", size: 0.45 }));
const nail = toolOf(thing({ asset: "made:long-nail" }));
const box = toolOf(thing({ boxes: [{ at: [0, 0.1, 0], size: [0.2, 0.2, 0.2] }] }));
const strike = (tool: Tool | null, more: Partial<Task> = {}): Task => ({ how: "strike", ahead: 0.44, height: 0.45, tool, ...more });
const { contact } = WORK.strike;

/** Where the point `at` of the tool is as she swings it, and which way `way` of it points. */
const where = ({ tool }: WorkPose, at: Vec3) => new Vector3(at.x, at.y, at.z).applyQuaternion(tool!.turn).add(new Vector3(tool!.at.x, tool!.at.y, tool!.at.z));
const pointing = ({ tool }: WorkPose, way: Vec3) => new Vector3(way.x, way.y, way.z).applyQuaternion(tool!.turn);
const mid = ({ hands: { l, r } }: WorkPose, k: "x" | "y" | "z") => (l.wrist[k] + r.wrist[k]) / 2;

describe.each(KINDS)("to %s", (how) => {
  const g = workFor(how, { x: 1, y: 0.4, z: 0 });

  it("takes effect once, after her turn and her short step are over", () => {
    let now: Gesture | null = g;
    let met = 0;
    let at = 0;
    for (let i = 0; now && i < 300; i++) {
      if (handsMeet(now, 1 / 60)) [met, at] = [met + 1, i / 60];
      now = stepGesture(now, 1 / 60);
    }
    expect(met).toBe(1);
    expect(at).toBeCloseTo(WORK[how].contact, 1);
    expect(at).toBeGreaterThan(APPROACH_S);
  });

  it("lasts some two seconds, or a little more for both hands full of gold and for berries into a basket, during which further presses wait and she looks at it", () => {
    expect(WORK[how].s).toBeLessThanOrEqual(how === "scoop" || how === "pick" ? 2.6 : 2.1);
    expect(busy(g)).toBe(true);
    expect(gesturePose(g)).toEqual({ reach: 0, crouch: 0, toes: 0, lift: 0, heave: 0, look: "point" });
    expect(stepGesture(g, WORK[how].s)).toBeNull();
  });

  it("is played through to its effect, or until her hands have what they came for, and then lets her go as soon as she is asked to", () => {
    const { contact, out, free = contact } = WORK[how];
    expect(free).toBeGreaterThanOrEqual(contact);
    expect(hurried({ ...g, t: free - 0.01 })).toMatchObject({ t: free - 0.01 });
    expect(hurried({ ...g, t: free })).toMatchObject({ t: out });
    expect(hurried({ ...g, t: out + 0.1 })).toMatchObject({ t: out + 0.1 });
  });

  it("comes over her from how she stands and leaves her as smoothly", () => {
    const task: Task = { how, ahead: 0.35, height: 0.45, tool: null };
    expect(workAt(task, 0).weight).toBe(0);
    expect(workAt(task, WORK[how].contact).weight).toBe(1);
    expect(workAt(task, WORK[how].s).weight).toBe(0);
  });
});

describe("with a basket on her left arm", () => {
  const BASKET: Hoop = { height: 0.25, long: 0.13, wide: 0.09, deep: 0.14 };
  const each = (how: GestureKind, at: (bare: WorkPose, with_: WorkPose, t: number) => void) => {
    const task: Task = { how, ahead: 0.4, height: 0.4, tool: null };
    for (let t = 0; t <= WORK[how].s; t += 1 / 30) at(workAt(task, t), workAt({ ...task, basket: BASKET }, t), t);
  };

  it.each(KINDS)("changes nothing of how she plays %s without one", (how) => {
    each(how, (bare, _, t) => {
      expect(bare).toEqual(workAt({ how, ahead: 0.4, height: 0.4, tool: null, basket: null }, t));
      expect(bare.bears).toBeUndefined();
      expect(bare.hands.r.basket ?? bare.hands.l.elbow).toBeUndefined();
    });
  });

  it.each(["strike", "bore"] as const)("leaves both her hands to it as she plays %s", (how) => each(how, (bare, with_) => expect(with_).toEqual(bare)));

  it("eats as she does without one, but for her left arm, which keeps it", () => {
    each("eat", ({ hands, ...bare }, { hands: now, bears, ...with_ }) => {
      expect(bears).toEqual({});
      expect(with_).toEqual(bare);
      expect(now.r).toEqual(hands.r);
    });
  });

  it("heaves with both hands, and lets go with the left one only once it gives", () => {
    each("heave", (bare, with_, t) => {
      expect(with_.hands.r).toEqual(bare.hands.r);
      if (t < WORK.heave.contact - 0.03) expect(with_).toEqual(bare);
    });
  });

  it.each(["pick", "scoop"] as const)("has her right hand over it as %s takes effect, and offers it to that", (how) => {
    const p = workAt({ how, ahead: 0.45, height: 0.35, tool: null, basket: BASKET }, WORK[how].contact);
    expect(p.hands.r.basket!.by).toBeGreaterThan(0.95);
    expect(p.bears!.offers).toBeGreaterThan(0.95);
    expect(workAt({ how, ahead: 0.45, height: 0.35, tool: null, basket: BASKET }, 0.6).hands.r.basket!.by).toBe(0);
  });

  it.each(KINDS)("goes through %s without a jump", (how) => {
    let was: WorkPose | null = null;
    for (let t = 0; t <= WORK[how].s; t += 1 / 60) {
      const p = workAt({ how, ahead: 0.45, height: 0.35, tool: null, basket: BASKET }, t);
      if (was) {
        for (const k of ["down", "back"] as const) expect(Math.abs(p[k] - was[k]), `${k} at ${t.toFixed(2)}`).toBeLessThan(0.045);
        expect(Math.abs(p.lean - was.lean), `lean at ${t.toFixed(2)}`).toBeLessThan(0.16);
        // What a hand is on its way to is told by what it goes over to, not by where it comes from.
        if (!p.hands.r.basket || p.hands.r.basket.by < 0.9) expect(Math.hypot(...(["x", "y", "z"] as const).map((k) => p.hands.r.wrist[k] - was!.hands.r.wrist[k])), `her hand at ${t.toFixed(2)}`).toBeLessThan(how === "strike" ? 0.12 : 0.1);
      }
      was = p;
    }
  });
});

describe("picking", () => {
  it("goes down to a low shrub from her hips, plucks here and there, and is up again", () => {
    const task: Task = { how: "pick", ahead: 0.5, height: 0.3, tool: null };
    const plucks = PLUCKS.map(({ at }) => workAt(task, at));
    for (const p of plucks) {
      expect(p.lean).toBeGreaterThan(0.7);
      expect(p.down).toBeGreaterThan(0.05);
    }
    expect(PLUCKS.length).toBeGreaterThanOrEqual(3);
    // Not all alike, and not at an even beat.
    const beats = PLUCKS.slice(1).map((p, i) => p.at - PLUCKS[i]!.at);
    expect(Math.max(...beats) - Math.min(...beats)).toBeGreaterThan(0.04);
    expect(workAt(task, WORK.pick.s).lean).toBeLessThan(0.05);
  });
});

describe("a blow", () => {
  it.each([["the axe", axe], ["the nail", nail], ["anything else", box], ["her bare hands", null]] as const)("with %s goes up over her head and comes down hard", (_, tool) => {
    const [up, down] = [workAt(strike(tool), 0.4), workAt(strike(tool), contact)];
    // Her head's top is 1.15 m up, and her shoulders about 0.88 m.
    expect(mid(up, "y")).toBeGreaterThan(1);
    expect(mid(up, "y") - mid(down, "y")).toBeGreaterThan(0.3);
    expect(up.heels).toBeGreaterThan(0);
    // Faster and faster until it lands, and then it stays a moment.
    const at = [0.46, 0.52, 0.58, 0.64].map((t) => mid(workAt(strike(tool), t), "y"));
    expect(at[1]! - at[0]!).toBeGreaterThan(at[3]! - at[2]!);
    expect(mid(workAt(strike(tool), WORK.strike.out), "y")).toBeCloseTo(mid(down, "y"), 5);
  });

  it("lands the axe's edge on the top of what she strikes, its edge down and its handle nearly level", () => {
    for (const height of [0.15, 0.45, 0.6]) {
      const p = workAt(strike(axe, { height }), contact);
      const edge = where(p, axe.lands);
      expect(edge.x).toBeCloseTo(0, 1);
      expect(edge.y).toBeCloseTo(height, 1);
      expect(edge.z).toBeCloseTo(0.44, 1);
      expect(pointing(p, axe.edge).y).toBeLessThan(-0.75);
      expect(pointing(p, axe.along).z).toBeGreaterThan(0.65);
    }
  });

  it("drives the nail straight down into what lies on the floor, held by its upper half", () => {
    const p = workAt(strike(nail, { height: 0.05 }), contact);
    const tip = where(p, nail.lands);
    expect(tip.y).toBeLessThan(0.02);
    expect(tip.y).toBeGreaterThan(-0.12);
    expect(tip.z).toBeCloseTo(0.44, 1);
    expect(pointing(p, nail.along).y).toBeLessThan(-0.95);
    expect(mid(p, "y")).toBeGreaterThan(0.1);
    // Raised, it points ahead, over her head.
    expect(pointing(workAt(strike(nail), 0.4), nail.along).z).toBeGreaterThan(0.9);
  });

  it("keeps both hands on the tool all the way", () => {
    for (const tool of [axe, nail])
      for (let t = 0; t < WORK.strike.s; t += 0.02) {
        const p = workAt(strike(tool), t);
        for (const side of ["l", "r"] as const) {
          const { wrist, along } = p.hands[side];
          const palm = new Vector3(wrist.x, wrist.y, wrist.z).addScaledVector(new Vector3(along.x, along.y, along.z), 0.05);
          expect(palm.distanceTo(where(p, tool.grips[side]))).toBeLessThan(0.03);
        }
      }
  });

  it("strikes short of what is too far, and clear of herself when she stands against it", () => {
    expect(where(workAt(strike(axe, { ahead: 1.2 }), contact), axe.lands).z).toBeLessThan(0.6);
    const near = workAt(strike(axe, { ahead: 0.05 }), contact);
    expect(where(near, axe.lands).z).toBeGreaterThan(0.3);
    expect(mid(near, "z")).toBeGreaterThan(0.1);
  });
});

describe("what she strikes, and with what", () => {
  it("takes the top of its boxes over its middle, as they are in its state", () => {
    const chest = thing({ boxes: [{ at: [0, 0.2, 0], size: [0.6, 0.4, 0.4] }, { at: [0, 0.6, 0], size: [0.6, 0.05, 0.4], in: ["open"] }, { at: [0.6, 0.5, 0], size: [0.1, 1, 0.1] }] });
    expect(topOf(chest, "open")).toBeCloseTo(0.625);
    expect(topOf(chest, "shut")).toBeCloseTo(0.4);
    expect(topOf(thing({ asset: "library:item_axe_hand" }), "rest")).toBe(0);
  });

  it("knows the axe by its size, and holds what it doesn't know by its two sides", () => {
    const small = toolOf(thing({ asset: "library:item_axe_hand" }));
    expect(small.lands.y / axe.lands.y).toBeCloseTo(0.4 / 0.45);
    expect(box.swing).toBe("whole");
    expect(box.grips.l.x).toBeCloseTo(-box.grips.r.x);
    expect(box.grips.l.x).toBeGreaterThan(0.05);
  });

  it("keeps the thing in her hands until it lands, and then it is where the world has it", () => {
    const g = workFor("strike", { x: 1, y: 0.05, z: 0 }, nail, { thing: { x: 1, y: 0, z: 0 }, way: "give", yaw: 0 });
    expect(handedAt({ ...g, t: 0.3 }, { x: 0, y: 0.8, z: 0 })).toBeNull();
    expect(handedAt({ ...g, t: 0.9 }, { x: 0, y: 0.8, z: 0 })).toBeNull();
  });
});

describe("a heave", () => {
  const task: Task = { how: "heave", ahead: 0.35, height: 0.2, tool: null };

  it("has her hands low on it, both, until it gives, and then far back with her", () => {
    const held = workAt(task, 0.5).hands.l.wrist;
    for (let t = 0.5; t < WORK.heave.contact - 0.05; t += 0.02) {
      const { l, r } = workAt(task, t).hands;
      expect(Math.hypot(l.wrist.y - held.y, l.wrist.z - held.z)).toBeLessThan(0.01);
      expect(r.wrist).toEqual({ ...l.wrist, x: -l.wrist.x });
    }
    expect(held.y).toBeLessThan(0.3);
    expect(mid(workAt(task, WORK.heave.out), "z")).toBeLessThan(held.z - 0.2);
  });

  it("leans her far back as it gives, her hips behind her heels and her knees bent", () => {
    const [strains, back] = [workAt(task, 0.9), workAt(task, WORK.heave.out)];
    expect(strains.lean).toBeGreaterThan(0.2);
    expect(back.lean).toBeLessThan(-0.5);
    expect(back.back).toBeGreaterThan(0.15);
    expect(back.down).toBeGreaterThan(0.15);
  });

  it("takes hold no lower than her hands go, and no higher than she can pull from", () => {
    const low = (height: number) => mid(workAt({ ...task, height }, 0.5), "y");
    expect(low(-1)).toBeCloseTo(low(0), 5);
    expect(low(0)).toBeGreaterThan(0.12);
    expect(low(3)).toBeLessThan(0.6);
  });
});

describe("a mouthful", () => {
  const task: Task = { how: "eat", ahead: 0.38, height: 0.67, tool: null };

  it("goes with one hand to its place, to her mouth as it comes off, and away before she may go on", () => {
    const by = (t: number) => workAt(task, t).hands.r.mouth!.by;
    expect([by(0.3), by(WORK.eat.contact), by(1.1)]).toEqual([0, 0, 1]);
    expect(by(WORK.eat.free!)).toBeLessThan(0.5);
    expect(by(WORK.eat.out)).toBe(0);
    for (let t = 0; t < WORK.eat.s; t += 0.05) expect(workAt(task, t).hands.l.mouth).toBeUndefined();
  });

  it("has her stoop for what is low, and chew with two nods", () => {
    const low = workAt({ ...task, height: 0.3 }, 0.5);
    expect(low.down).toBeGreaterThan(workAt(task, 0.5).down + 0.05);
    expect(low.lean).toBeGreaterThan(0.4);
    const nods = Array.from({ length: 200 }, (_, i) => workAt(task, 1.38 + (i / 200) * (WORK.eat.s - 1.38)).nod!);
    expect(nods.filter((n, i) => i > 0 && i < 199 && n > nods[i - 1]! && n >= nods[i + 1]!)).toHaveLength(2);
  });

  it("holds her as she was once she is asked to go on", () => {
    const [then, kept] = [workAt(task, 1.45), workAt(task, 1.8, 1.45)];
    expect(kept).toEqual({ ...then, weight: kept.weight });
    expect(kept.weight).toBeLessThan(1);
  });
});

describe("a scoop", () => {
  it("takes both hands alike down to the heap and up to her chest, as high in the one as in the other", () => {
    for (const height of [0.3, 0.6]) {
      const task: Task = { how: "scoop", ahead: 0.4, height, tool: null };
      const { l, r } = workAt(task, 0.84).hands;
      expect(l.wrist.y).toBeLessThan(height + 0.05);
      expect(r.wrist).toEqual({ ...l.wrist, x: -l.wrist.x });
      expect(mid(workAt(task, WORK.scoop.free!), "y")).toBeGreaterThan(0.65);
      // She lifts as it takes effect.
      expect(mid(workAt(task, WORK.scoop.contact + 0.1), "y")).toBeGreaterThan(l.wrist.y + 0.02);
    }
  });
});

describe("a bore", () => {
  it("turns what she bores with as her hands go while they are on it, and once round in all", () => {
    for (const [from, to, round] of [[0.36, 0.66, 0], [1.02, WORK.bore.contact, Math.PI]] as const) {
      for (let t = from; t <= to; t += 0.04) expect(boredAt(t) - round, `${t}`).toBeCloseTo(turn(t), 0.8);
    }
    expect(boredAt(0)).toBe(0);
    expect(boredAt(WORK.bore.s)).toBeCloseTo(2 * Math.PI, 5);
  });

  const task: Task = { how: "bore", ahead: 0.25, height: 0.67, tool: null };
  const turn = (t: number) => {
    const { l, r } = workAt(task, t).hands;
    return Math.atan2(l.wrist.y - r.wrist.y, l.wrist.x - r.wrist.x);
  };

  it("holds a bar at her chest by both ends, wherever its place is", () => {
    for (let t = 0.4; t < WORK.bore.out; t += 0.05) {
      const p = workAt(task, t);
      expect(mid(p, "y")).toBeGreaterThan(0.55);
      expect(mid(p, "y")).toBeLessThan(0.75);
      expect(mid(p, "x")).toBeCloseTo(0, 1);
    }
    expect(mid(workAt({ ...task, height: 0 }, 1), "y")).toBeCloseTo(mid(workAt(task, 1), "y"), 5);
  });

  it("turns it twice the same way, taking it anew between, and leans in as it turns", () => {
    expect(turn(0.67) - turn(0.34)).toBeGreaterThan(1.2);
    expect(turn(0.67) - turn(1)).toBeGreaterThan(1.2);
    expect(turn(WORK.bore.contact) - turn(1)).toBeGreaterThan(1.2);
    expect(workAt(task, WORK.bore.contact).lean).toBeGreaterThan(workAt(task, 1).lean + 0.05);
  });
});
