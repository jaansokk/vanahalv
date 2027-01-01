// What Elli does with her whole body when Interact asks for more than a reach: she strikes, heaves,
// bores, eats, scoops, picks, knocks, shows her hem, beckons, hoists or lifts a latch (./contract.ts
// `InteractionDef.gesture`). Each movement is written here as
// where her hips, her back and her two hands are at every moment of it, and where what she strikes
// with is, sized to her; ../workPose.ts lays it on her bones. A stand-in posed by code over the clips,
// like the reach and the squat, until clips replace it. With a basket on her left arm (./onArm.ts) that arm
// keeps it wherever one hand will do. Pure, so it can be tested. See ./README.md, Work.

import { Matrix4, Quaternion, Vector3 } from "three";
import { sized, type Vec3 } from "../traversal/body";
import type { GestureKind, HaftDef, ObjectDef } from "./contract";
import { basketHand, type Bearing, type Hoop } from "./onArm";
import { boxesIn, carriedOf } from "./reach";

/** What she strikes with, in its own space as it is drawn, in metres: its base's middle at the origin. */
export interface Tool {
  /**
   * How it comes down: swung over like an axe with its edge first (`chop`), driven down point first
   * like a spike (`stab`), or as it stands (`whole`), as anything else she carries.
   */
  swing: "chop" | "stab" | "whole";
  /** Where on it each hand takes hold. */
  grips: { l: Vec3; r: Vec3 };
  /** The way along it from her hands to the end that strikes, and the side of it that leads. */
  along: Vec3;
  edge: Vec3;
  /** The point of it that lands. */
  lands: Vec3;
}

const vec = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

/** The library's hand axe, `size` metres long: it stands on the end of its handle, its edge towards -x. Measured from the model. */
const axe = (size: number): Tool => ({
  swing: "chop",
  grips: { l: vec(0.125 * size, 0.1 * size, 0), r: vec(0.115 * size, 0.36 * size, 0) },
  along: vec(0, 1, 0),
  edge: vec(-1, 0, 0),
  lands: vec(-0.18 * size, 0.8 * size, 0),
});

/** The long forged nail (../made/things/iron.ts): it lies along x, propped on its head, its point towards +x. */
const NAIL: Tool = {
  swing: "stab",
  grips: { l: vec(-0.045, 0.024, 0), r: vec(-0.105, 0.032, 0) },
  along: vec(0.99, -0.141, 0),
  edge: vec(-0.141, -0.99, 0),
  lands: vec(0.15, 0, 0),
};

const at = ([x, y, z]: readonly [number, number, number]): Vec3 => ({ x, y, z });
const unit = (v: readonly [number, number, number]): Vec3 => {
  const long = Math.hypot(...v);
  return { x: v[0] / long, y: v[1] / long, z: v[2] / long };
};

/** A tool that says where its handle is (./contract.ts `HaftDef`). */
export const haftTool = ({ swing = "chop", grips, along, edge, lands }: HaftDef): Tool => ({ swing, grips: { l: at(grips.l), r: at(grips.r) }, along: unit(along), edge: unit(edge), lands: at(lands) });

/** What `o`, as it is in `state`, is to strike with: one that says where its handle is, a tool the game knows the handle of, or a thing held by its two sides. */
export function toolOf(o: ObjectDef, state?: string): Tool {
  if (o.haft) return haftTool(o.haft);
  if (o.asset === "library:item_axe_hand") return axe(o.size ?? 0.4);
  if (o.asset === "made:long-nail") return NAIL;
  const { height, width } = carriedOf(o, state);
  const side = Math.min(width, sized(0.2));
  const up = Math.min(height / 2, sized(0.15));
  return { swing: "whole", grips: { l: vec(side, up, 0), r: vec(-side, up, 0) }, along: vec(0, -1, 0), edge: vec(0, 0, 1), lands: vec(0, 0, 0) };
}

/**
 * The movements, as trial values. Each lasts `s` seconds, the same under reduced motion, during which
 * she stands where she is and further presses wait, and what it does takes effect `contact` seconds
 * in, by when her turn and her short step are over: as the blow lands, as what she heaves at gives
 * and she goes back with it, at the end of the second turn, as a piece comes off in her hand, as
 * she lifts what she has scooped up, or as what she has picked falls into the basket. She is on her way back from `out` on. Asked to go on, she is so
 * from the effect on, or from `free` on, as her hand has left her mouth, or has what it came for.
 */
export const WORK: Readonly<Record<GestureKind, { s: number; contact: number; out: number; free?: number }>> = {
  strike: { s: 1.25, contact: 0.66, out: 0.84 },
  heave: { s: 1.95, contact: 1.0, out: 1.45 },
  bore: { s: 1.95, contact: 1.42, out: 1.52 },
  eat: { s: 2.1, contact: 0.64, out: 1.74, free: 1.4 },
  scoop: { s: 2.6, contact: 0.95, out: 2.15, free: 1.35 },
  pick: { s: 2.5, contact: 1.6, out: 1.95, free: 1.72 },
  knock: { s: 1.45, contact: 0.92, out: 1.05 },
  hem: { s: 2.35, contact: 1.2, out: 1.85 },
  beckon: { s: 1.7, contact: 1.2, out: 1.3 },
  hoist: { s: 2.1, contact: 1.45, out: 1.6, free: 1.52 },
  latch: { s: 2.6, contact: 0.6, out: 2.15, free: 2.1 },
};
/** How long she takes with a rail that is still too high for her as she has it over her head: she lets it down again first, and nothing hurries her. */
const SINKS = { s: 2.95, contact: WORK.hoist.contact, out: 2.55, free: 2.55 } as const;
/** How long the work `how` takes, and when it does what, a rail coming down again if it `sinks`. */
export const spanOf = ({ how, sinks }: { how: GestureKind; sinks?: true }): (typeof WORK)[GestureKind] => (how === "hoist" && sinks ? SINKS : WORK[how]);
/** From when until when the piece she eats is in her hand, in seconds: from as she breaks it off until it is in her mouth. */
export const BITES = [WORK.eat.contact, 1.16] as const;
/** How far into showing her hem she is while a staged moment has her go on holding it. */
export const HELD_UP = 1.5;

/** How near she steps to what she works at: nearer than she reaches for a thing, as her weight does it, or both her hands. The grown Elli's, `sized`. */
export const WORK_ARM: Partial<Record<GestureKind, number>> = { heave: 0.5, bore: 0.42, eat: 0.6, scoop: 0.58, pick: 0.74, knock: 0.56, hem: 1.2, hoist: 0.36, latch: 0.6 };

/**
 * What she works at, from where she stands: how far ahead of her it is, how high above her feet, and
 * what she strikes with, null for her bare hands.
 */
export interface Task {
  how: GestureKind;
  ahead: number;
  height: number;
  tool: Tool | null;
  /** The basket that hangs from her left elbow, if one does. */
  basket?: Hoop | null;
  /** That what she hoists is too high for her, so that she lets it down again. */
  sinks?: true;
}

/**
 * How high the thing `o`, in `state`, is over its middle, for a blow to land on or her hands to take
 * hold of: the top of its boxes there. Nothing for one with no box over its middle, as a library model.
 */
export function topOf(o: ObjectDef, state: string): number {
  if (!o.boxes) return 0;
  return boxesIn(o, state).reduce((top, { at: [x, y, z], size: [w, h, d] }) => (Math.abs(x) <= w / 2 && Math.abs(z) <= d / 2 ? Math.max(top, y + h / 2) : top), 0);
}

/** A hand in the work: her wrist, the way from it to her middle knuckle, and from her first finger's knuckle to her little one's. */
export interface WorkHand {
  wrist: Vec3;
  along: Vec3;
  across: Vec3;
  /** How far her fingers close round what she holds: all the way by default, and 0 with them straight. */
  curl?: number;
  /**
   * That it is on its way to her mouth, or at it, `by` of the way from where the rest of this has it:
   * there its `wrist` is so far from her mouth, and all of it turned with her face, wherever her back
   * and her look have taken that.
   */
  mouth?: { by: number; wrist: Vec3; along: Vec3; across: Vec3; elbow: Vec3 };
  /** That it is on its way to the basket on her other arm, or over it, in the same way: there its `wrist` is so far from where that hangs from her arm, wherever that is. */
  basket?: { by: number; wrist: Vec3; along: Vec3; across: Vec3 };
  /** The way her elbow goes from her shoulder, where that isn't out and back. */
  elbow?: Vec3;
}

/** Where one of her ankles goes, how far its toes hang down, and how far the foot is turned from the way she faces, to her left, in radians. */
export interface FootPose {
  at: Vec3;
  toes: number;
  turn?: number;
}

/**
 * How she stands at one moment of the work, in her own space: x to her left, y up from the ground, z
 * the way she faces, in metres and radians.
 */
export interface WorkPose {
  /** How far she is in it, from 0, as the clips have her, to 1. */
  weight: number;
  /** How far her hips are lowered and drawn back, her feet kept where they stand. */
  down: number;
  back: number;
  /** How far she leans ahead, below 0 back, and how far her chest turns about the way she faces, her left shoulder up. */
  lean: number;
  roll: number;
  /** How far her heels and her shoulders are up. */
  heels: number;
  shrug: number;
  /** How far her head is bowed, in radians, below 0 raised, and what she looks at, where that isn't what she works at. */
  nod?: number;
  look?: Vec3;
  /** Where her feet go, when they don't stay where they stand, as sitting (./sitting.ts). */
  feet?: { l: FootPose; r: FootPose };
  hands: { l: WorkHand; r: WorkHand };
  /** That her left arm keeps the basket that hangs from it, and how: then its hand goes with that, and not where `hands` has it. */
  bears?: Bearing;
  /** How far the front of her gown is gathered up into her two hands by its hem, from 0, as it hangs, to 1 (../drape.ts). */
  hem?: number;
  /** What she hoists: how far she has hold of it, from 0 to 1, and where between her palms it is. It goes with her hands as far (./hoisting.ts). */
  hoists?: { by: number; at: Vec3 };
  /** Where what she strikes with is, and how it is turned from the way it stands before her as she carries it. */
  tool: { at: Vec3; turn: Quaternion } | null;
}

/**
 * Her body, as this works out where her shoulders come: her hips' joint and the first of her back's,
 * and her shoulders from there, each as [ahead, up], how far each shoulder is from her middle, and her
 * arm from shoulder to wrist. The grown Elli's in the code's way of writing, `sized` to what Elli's own
 * body measures.
 */
const FRAME = { hips: [-0.074, 0.795], back: [0.02, 0.124], shoulders: [-0.036, 0.351], half: 0.137, arm: 0.469 } as const;
/** The part of a lean that is at her hips; the rest is in her back. */
export const LEAN_HIPS = 0.4;
/** How far her palm's middle is from her wrist, and how far to its side of a handle a wrist is, the grown Elli's, `sized`. */
export const PALM = { out: 0.072, side: 0.026 } as const;

/** [ahead, up] turned `by` radians ahead. */
const tipped = ([z, y]: readonly [number, number], by: number): [number, number] => [z * Math.cos(by) + y * Math.sin(by), y * Math.cos(by) - z * Math.sin(by)];

/** Where the middle between her shoulders is, as [ahead, up], with her hips `down` and `back` and leaning `lean`. */
export function shouldersAt(down: number, back: number, lean: number): [number, number] {
  const [a, b] = [tipped(FRAME.back, lean * LEAN_HIPS), tipped(FRAME.shoulders, lean)];
  return [sized(FRAME.hips[0] + a[0] + b[0]) - back, sized(FRAME.hips[1] + a[1] + b[1]) - down];
}

/** How much of her arms' length she uses at most: a little is left in her elbows. */
const STRAIGHT = 0.95;
/** How far from the middle between her shoulders her wrists reach in front of her, each `side` from her middle. */
const armSpan = (side: number) => Math.sqrt((sized(FRAME.arm) * STRAIGHT) ** 2 - (sized(FRAME.half) - side) ** 2);

interface Stance {
  down: number;
  back: number;
  lean: number;
}
/** How far she stoops at most: her hips lowered, and drawn back as she bends her back. The grown Elli's, `sized`. */
const STOOP: Stance = { down: 0.42, back: 0.1, lean: 1.25 };
/** In how many steps from standing to all the way down a stoop is looked for. */
const STOOPS = 24;

/** How far short of `wrists` her arms are with her body at `s`: 0 as she reaches them both. */
function short({ down, back, lean }: Stance, wrists: { l: Vec3; r: Vec3 }): number {
  const [z, y] = shouldersAt(down, back, lean);
  const off = (w: Vec3, side: 1 | -1) => Math.hypot(w.x - side * sized(FRAME.half), w.y - y, w.z - z);
  return Math.max(0, off(wrists.l, 1) - sized(FRAME.arm) * STRAIGHT, off(wrists.r, -1) - sized(FRAME.arm) * STRAIGHT);
}

/** The least she must bend, in her legs rather than in her back, for her wrists to come to `wrists`, or as near as she can, her hips drawn back by `drawn` more. */
export function stoopFor(wrists: { l: Vec3; r: Vec3 }, leastLean = 0, drawn = 0): Stance {
  let best: Stance = { down: 0, back: drawn, lean: leastLean };
  let least = Infinity;
  for (let i = 0; i <= STOOPS; i++)
    for (let j = 0; j <= STOOPS; j++) {
      const lean = leastLean + ((STOOP.lean - leastLean) * j) / STOOPS;
      const s = { down: (sized(STOOP.down) * i) / STOOPS, back: sized(STOOP.back) * (lean / STOOP.lean) + drawn, lean };
      const cost = 1000 * short(s, wrists) + (i * i + 2 * j * j) / STOOPS ** 2;
      if (cost < least) [best, least] = [s, cost];
    }
  return best;
}

/** How far her hips go down for her wrists to come to `wrists`, her back leaning so and drawn back so far: her arms are straight then. */
export function sinkFor(wrists: { l: Vec3; r: Vec3 }, back: number, lean: number): number {
  const [z, y] = shouldersAt(0, back, lean);
  const arm = sized(FRAME.arm) * STRAIGHT;
  const from = (w: Vec3, side: 1 | -1) => y - w.y - Math.sqrt(Math.max(0, arm * arm - (w.z - z) ** 2 - (w.x - side * sized(FRAME.half)) ** 2));
  return Math.max(0, from(wrists.l, 1), from(wrists.r, -1));
}

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
/** From 0 to 1 as `t` goes from `from` to `to`, slowly at either end. */
const ease = (t: number, from: number, to: number) => {
  const u = clamp((t - from) / (to - from), 0, 1);
  return u * u * (3 - 2 * u);
};
const between = (a: Stance, b: Stance, u: number): Stance => ({ down: mix(a.down, b.down, u), back: mix(a.back, b.back, u), lean: mix(a.lean, b.lean, u) });
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => vec(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k);

/** A hand `u` of the way from how it is in one place to how it is in another. */
const handsMixed = (a: WorkHand, b: WorkHand, u: number): WorkHand => {
  const mixed = (p: Vec3, q: Vec3) => add(p, add(q, p, -1), u);
  return { wrist: mixed(a.wrist, b.wrist), along: mixed(a.along, b.along), across: mixed(a.across, b.across), curl: mix(a.curl ?? 1, b.curl ?? 1, u), elbow: mixed(vec(1, -0.7, -0.6), b.elbow ?? vec(1, -0.7, -0.6)) };
};

/** `wrist`, or as near it as her arm on that `side` goes from her shoulders at [ahead, up]. */
export function inArmsReach(wrist: Vec3, [z, y]: readonly [number, number], side: 1 | -1): Vec3 {
  const from = vec(side * sized(FRAME.half), y, z);
  const way = add(wrist, from, -1);
  const far = Math.hypot(way.x, way.y, way.z);
  return far <= sized(FRAME.arm) * STRAIGHT ? wrist : add(from, way, (sized(FRAME.arm) * STRAIGHT) / far);
}

/** Her wrist where the middle of her palm is at `grip`, on the `side` of it that is 1 for her left. */
function handAt(grip: Vec3, along: Vec3, across: Vec3, side: 1 | -1): WorkHand {
  const wrist = add(grip, along, -sized(PALM.out));
  return { wrist: vec(wrist.x + side * sized(PALM.side), wrist.y, wrist.z), along, across };
}

/** Along a handle raised `angle` radians from the way she faces, and the side of it that leads as it comes down. */
const handleAt = (angle: number) => ({ along: vec(0, Math.sin(angle), Math.cos(angle)), edge: vec(0, -Math.cos(angle), Math.sin(angle)) });

const DEG = Math.PI / 180;
/**
 * How a blow goes: her hands raised to `over`, [ahead, up] of her feet, what she holds at `raised`
 * degrees up from the way she faces, and down to `lands`, or steeper, to `steep`, where what she
 * strikes is near. Her hands never come nearer than `near` ahead of her, nor lower than `low`. The
 * lengths are the grown Elli's, `sized`.
 */
const BLOW = {
  chop: { over: [0.25, 1.62], raised: 122, lands: -6, steep: -48 },
  stab: { over: [0.06, 1.8], raised: 8, lands: -86, steep: -90 },
  near: 0.31,
  low: 0.2,
  /** How far a point goes into what it strikes. */
  sinks: 0.15,
  /** How far ahead of her a blow lands, at least and at most: with a tool, and with her bare hands. */
  reach: [0.52, 0.76],
  bare: [0.36, 0.48],
} as const;
/** Her bare hands, as a thing to strike with: her two fists side by side. */
const FISTS = { apart: 0.05, under: 0.05 } as const;

const three = (v: Vec3) => new Vector3(v.x, v.y, v.z);
/** The turn that takes the tool's own `along` and `edge` to these. */
export function turnTo(tool: Pick<Tool, "along" | "edge">, along: Vec3, edge: Vec3): Quaternion {
  const basis = (a: Vector3, e: Vector3) => new Matrix4().makeBasis(a, e, new Vector3().crossVectors(a, e));
  const own = basis(three(tool.along), three(tool.edge));
  return new Quaternion().setFromRotationMatrix(basis(three(along), three(edge)).multiply(own.transpose()));
}

type Grasp = Pick<WorkPose, "hands" | "tool">;
const tidy = ({ x, y, z }: Vector3): Vec3 => vec(x, y, z);

/** Her hands, and what is in them, with the middle between them at `point` and the handle `angle` radians up from the way she faces. */
function graspAt(tool: Tool | null, point: Vec3, angle: number): Grasp {
  const { along: d, edge: e } = handleAt(angle);
  const back = (v: Vec3) => add(vec(0, 0, 0), v, -1);
  if (!tool) {
    const x = sized(FISTS.apart) - sized(PALM.side);
    return { hands: { l: handAt(vec(x, point.y, point.z), e, back(d), 1), r: handAt(vec(-x, point.y, point.z), e, back(d), -1) }, tool: null };
  }
  const middle = middleOf(tool);
  if (tool.swing === "whole") {
    const at = add(point, middle, -1);
    const hand = (g: Vec3): WorkHand => ({ wrist: add(at, vec(g.x, g.y, g.z - sized(PALM.out) * 0.6)), along: vec(0, 0, 1), across: vec(0, -1, 0) });
    return { hands: { l: hand(tool.grips.l), r: hand(tool.grips.r) }, tool: { at, turn: new Quaternion() } };
  }
  const turn = turnTo(tool, d, e);
  const at = add(point, tidy(three(middle).applyQuaternion(turn)), -1);
  const grip = (g: Vec3) => add(at, tidy(three(g).applyQuaternion(turn)));
  // A handle in her fists, her thumbs towards the end that strikes, or a spike, her thumbs towards its head.
  const [fingers, little] = tool.swing === "stab" ? [back(e), d] : [e, back(d)];
  return { hands: { l: handAt(grip(tool.grips.l), fingers, little, 1), r: handAt(grip(tool.grips.r), fingers, little, -1) }, tool: { at, turn } };
}

/** The middle between her hands on it. */
const middleOf = ({ grips: { l, r } }: Tool): Vec3 => vec((l.x + r.x) / 2, (l.y + r.y) / 2, (l.z + r.z) / 2);

function strike(t: number, { ahead, height, tool }: Task): Omit<WorkPose, "weight"> {
  const swing = tool?.swing ?? "chop";
  const middle = tool ? middleOf(tool) : vec(0, 0, 0);
  // How far past her hands it lands, along it and to the side that leads.
  const off = tool && add(tool.lands, middle, -1);
  const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
  const [out, side] = off && tool ? [dot(off, tool.along), dot(off, tool.edge)] : [0, sized(FISTS.under)];
  const [least, most] = tool ? BLOW.reach : BLOW.bare;
  const lands = { z: clamp(ahead, sized(least), sized(most)), y: height - (swing === "stab" ? sized(BLOW.sinks) : 0) };
  const how = swing === "stab" ? BLOW.stab : BLOW.chop;
  const handsFor = (angle: number): [number, number] => {
    if (swing === "whole") return [lands.z, lands.y + middle.y];
    const h = handleAt(angle);
    return [lands.z - h.along.z * out - h.edge.z * side, lands.y - h.along.y * out - h.edge.y * side];
  };
  // As level as it can be with her hands clear of her.
  let to = how.lands * DEG;
  while (to > how.steep * DEG && handsFor(to)[0] < sized(BLOW.near)) to -= DEG;
  const down: [number, number] = [Math.max(handsFor(to)[0], sized(BLOW.near)), Math.max(handsFor(to)[1], sized(BLOW.low))];
  const up: [number, number] = [sized(how.over[0]), sized(how.over[1])];

  // Up over her head, a breath, and down hard, faster and faster until it lands.
  const { contact } = WORK.strike;
  const raise = ease(t, 0, 0.37);
  const fall = clamp((t - 0.42) / (contact - 0.42), 0, 1) ** 1.4;
  // Over in front of her face, as far out as her arms go.
  const over: [number, number] = [Math.max(up[0], down[0]) + sized(0.14), up[1] - sized(0.16)];
  const along = (i: 0 | 1) => (1 - fall) ** 2 * up[i] + 2 * fall * (1 - fall) * over[i] + fall ** 2 * down[i];
  // From where she carries it, low before her, up past her chest.
  const ready: [number, number] = [sized(0.34), sized(1.12)];
  const mid: [number, number] = [mix(ready[0], along(0), raise), mix(ready[1], along(1), raise)];
  const angle = mix(mix(how === BLOW.stab ? 0 : 80 * DEG, how.raised * DEG, raise), to, fall);
  const end = graspAt(tool, vec(0, down[1], down[0]), to).hands;
  const stoop = stoopFor({ l: end.l.wrist, r: end.r.wrist });
  const stance = between({ down: 0, back: -sized(0.02) * raise, lean: -0.2 * raise }, stoop, fall ** 0.8);
  // Her hands go no further from her shoulders than her arms are long, and what she holds goes with them.
  let point = vec(0, mid[1], mid[0]);
  let grasp = graspAt(tool, point, angle);
  for (let i = 0; i < 4; i++) {
    const far = short(stance, { l: grasp.hands.l.wrist, r: grasp.hands.r.wrist });
    if (far <= 0) break;
    const [z, y] = shouldersAt(stance.down, stance.back, stance.lean);
    const off = Math.hypot(point.z - z, point.y - y);
    point = vec(0, point.y - ((point.y - y) / off) * far, point.z - ((point.z - z) / off) * far);
    grasp = graspAt(tool, point, angle);
  }
  return { ...stance, roll: 0, heels: sized(0.05) * raise * (1 - fall), shrug: sized(0.05) * raise * (1 - fall), ...grasp };
}

/**
 * How she heaves: her hands take hold no lower than `low` and no higher than `high`, and no nearer than
 * `near` or further than `far`, a shoulder's width apart. Her hips drawn back by up to `strain`, she hangs
 * her weight on her straight arms until it gives, and then she rocks back to `over`, her hands coming with
 * her. The grown Elli's, `sized`.
 */
const PULL = { low: 0.2, high: 0.72, near: 0.38, far: 0.52, apart: 0.1, strain: 0.12, over: { down: 0.32, back: 0.3, lean: -0.6 } } as const;

function heave(t: number, { ahead, height, basket }: Task): Omit<WorkPose, "weight"> {
  const [z, y] = [clamp(ahead, sized(PULL.near), sized(PULL.far)), clamp(height, sized(PULL.low), sized(PULL.high))];
  const [apart, palm] = [sized(PULL.apart), sized(PALM.out)];
  const { contact } = WORK.heave;
  const down = ease(t, 0, 0.44);
  // Strains, a little more at each of two tugs, and over backwards as it gives.
  const tug = 0.75 * ease(t, 0.5, 0.68) + 0.25 * ease(t, 0.76, 0.94);
  const gives = ease(t, contact - 0.04, contact + 0.26);
  // Down to it with a little slack in her arms, and then with none.
  const wrists = (slack: number) => ({ l: vec(apart, y + palm * 0.7, z + slack), r: vec(-apart, y + palm * 0.7, z + slack) });
  const low = stoopFor(wrists(sized(0.03)));
  // As far back as she can be with her hands still on it.
  let [strain, drawn] = [stoopFor(wrists(0), 0, sized(PULL.strain)), PULL.strain as number];
  while (drawn > 0 && short(strain, wrists(0)) > 0) strain = stoopFor(wrists(0), 0, sized((drawn -= 0.02)));
  const over: Stance = { down: sized(PULL.over.down), back: sized(PULL.over.back), lean: PULL.over.lean };
  const stance = between(between(between({ down: 0, back: 0, lean: 0 }, low, down), strain, tug), over, gives);
  // Her hands stay on it, as far from her shoulders as her arms are long at most, and once it gives, all that way.
  const [sz, sy] = shouldersAt(stance.down, stance.back, stance.lean);
  const [dz, dy] = [z - sz, y + palm * 0.7 - sy];
  const reach = Math.min(armSpan(apart), Math.hypot(dz, dy)) / Math.hypot(dz, dy);
  const wrist = vec(0, sy + dy * reach, sz + dz * reach);
  const along = tidy(three(vec(0, mix(-0.75, -0.35, gives), 0.8)).normalize());
  const hand = (s: 1 | -1): WorkHand => ({ wrist: add(wrist, vec(s * apart, 0, 0)), along, across: vec(s, 0, 0) });
  // With a basket on that arm her left hand lets go as it gives, or the basket would lie on her knees.
  const lets = basket ? ease(t, contact - 0.02, contact + 0.24) : 0;
  const l = lets > 0 ? handsMixed(hand(1), basketHand(vec(sized(FRAME.half), sy, sz)), lets) : hand(1);
  return { ...stance, roll: 0, heels: 0, shrug: 0, hands: { l, r: hand(-1) }, tool: null };
}

/**
 * How she bores: a crossbar before her chest, `height` up and between `near` and `far` ahead, her hands
 * `apart` from its middle. She takes it as it lies, level, leans on it and turns it a quarter round, her
 * right hand down, and lets it run on the next quarter while she takes it anew; and that twice. The
 * grown Elli's, `sized`.
 */
const BAR = { height: 0.97, near: 0.36, far: 0.47, apart: 0.15, lean: [0.1, 0.24], from: 0.34, half: 1, till: 1.84 } as const;
const QUARTER = Math.PI / 2;
/**
 * How far what she bores with has turned `t` seconds in, clockwise as she sees it, in radians: once
 * round in all, so that it lies as it did. The thing itself is drawn by this (../made/contract.ts
 * `Cranked`), so that it goes with her hands.
 */
export const boredAt = (t: number): number => 2 * QUARTER * (ease(t, BAR.from, BAR.half) + ease(t, BAR.half, BAR.till));
function bore(t: number, { ahead }: Task): Omit<WorkPose, "weight"> {
  const { contact } = WORK.bore;
  const middle = (BAR.from + BAR.half) / 2;
  const first = Math.min(QUARTER, boredAt(Math.min(t, middle))) / QUARTER;
  const again = ease(t, middle + 0.02, BAR.half - 0.03);
  const second = Math.min(QUARTER, Math.max(0, boredAt(Math.min(t, contact)) - 2 * QUARTER)) / QUARTER;
  const angle = QUARTER * (t < BAR.half ? first * (1 - again) : second);
  // Her weight on it as it turns, and off it as she takes it anew.
  const push = first * (1 - again) + second;
  const z = clamp(ahead, sized(BAR.near), sized(BAR.far));
  const handsAt = (angle: number, off: number) => {
    const hand = (s: 1 | -1): WorkHand => {
      const [c, n] = [Math.cos(angle), Math.sin(angle)];
      const grip = vec(s * c * sized(BAR.apart), sized(BAR.height) + s * n * sized(BAR.apart), z - off);
      // Her palms on it from behind, her fingers over it.
      const along = tidy(three(vec(-n * 0.7, c * 0.7, 0.71)).normalize());
      return { wrist: add(grip, along, -sized(PALM.out)), along, across: vec(s * c, s * n, 0) };
    };
    return { l: hand(1), r: hand(-1) };
  };
  const [start, end] = [handsAt(0, 0), handsAt(QUARTER, 0)];
  const upright = stoopFor({ l: start.l.wrist, r: start.r.wrist }, BAR.lean[0]);
  const leant = stoopFor({ l: end.l.wrist, r: end.r.wrist }, Math.max(upright.lean, BAR.lean[1]));
  // Off the bar a little on the way back round it.
  const hands = handsAt(angle, sized(0.05) * Math.sin(again * Math.PI));
  return { ...between(upright, { ...leant, down: leant.down + sized(0.05) }, push), roll: angle * 0.2, heels: 0, shrug: 0, hands, tool: null };
}

/**
 * A hand at her mouth with something in it, `by` of the way there, on her left with `side` at 1: before
 * her lips and a little under them, its palm to her face, and her elbow out, so that it is seen from
 * behind her too. The lengths are the grown Elli's, `sized`.
 */
export const toMouth = (side: 1 | -1, by: number): NonNullable<WorkHand["mouth"]> => ({
  by,
  wrist: vec(side * sized(0.036), -sized(0.046), sized(0.116)),
  along: vec(-side * 0.55, 0.42, -0.72),
  across: vec(-side * 0.35, -0.9, -0.25),
  elbow: vec(side, 0, -0.15),
});

/**
 * Her right hand over the basket on her left arm, `by` of the way there: over the front of it on her side,
 * under the arm it hangs from, her palm up as she brings something in it, and turned down as far as it
 * `tips`, from 0 to 1. The lengths over the basket's rim are the grown Elli's, `sized`.
 */
const OVER = { rim: 0.075, long: 0.58, wide: 0.3, tips: 2.4 } as const;
export function overBasket({ height, long, wide, deep }: Hoop, by: number, tips = 1): NonNullable<WorkHand["basket"]> {
  const along = tidy(three(vec(0.8, -0.35, 0.5)).normalize());
  const palm = vec(-OVER.wide * wide, deep - height + sized(OVER.rim), OVER.long * long);
  const turned = tips * OVER.tips;
  // Her thumb comes up and over, as one pours from a hand.
  return { by, wrist: add(palm, along, -sized(PALM.out)), along, across: vec(0.2 * Math.cos(turned), -Math.sin(turned), -Math.cos(turned)) };
}

/** A hand that hangs by her side, her shoulders at [ahead, up]. */
function hanging(side: 1 | -1, [z, y]: readonly [number, number], out = 0.18): WorkHand {
  return { wrist: vec(side * sized(out), y - sized(0.435), z + sized(0.05)), along: vec(0, -1, 0.12), across: vec(0, -0.12, -1), curl: 0.3 };
}
const UPRIGHT: Stance = { down: 0, back: 0, lean: 0 };
/** Once up and down again between `from` and `to`, as a nod. */
const once = (t: number, from: number, to: number) => Math.sin(Math.PI * clamp((t - from) / (to - from), 0, 1)) ** 2;

/**
 * How she eats: one hand goes to the place, no nearer than `near` nor further than `far`, no lower than
 * `low` nor higher than `high`, the middle of her palm `short` of it, tugs a piece off and brings it to
 * her mouth, which comes down to meet it. She chews with two nods. The grown Elli's, `sized`.
 */
const BITE = { near: 0.42, far: 0.7, low: 0.3, high: 1.35, short: 0.035, tug: 0.07, strain: 0.03 } as const;
function eat(t: number, { ahead, height, basket }: Task): Omit<WorkPose, "weight"> {
  const { contact } = WORK.eat;
  const [z, y] = [clamp(ahead, sized(BITE.near), sized(BITE.far)), clamp(height, sized(BITE.low), sized(BITE.high))];
  const goes = ease(t, 0, 0.5);
  const free = ease(t, contact, contact + 0.14);
  const up = ease(t, contact + 0.06, 1.05);
  const leaves = ease(t, 1.26, 1.5);
  // Fingers down into what is low, and ahead into a wall.
  const level = clamp((y - sized(0.4)) / sized(0.6), 0, 1);
  const along = tidy(three(vec(0.12, mix(-0.95, 0.05, level), mix(0.5, 1, level))).normalize());
  const short = sized(PALM.out + BITE.short);
  const at = add(vec(-sized(0.02), y, z), along, -short);
  const slack = at.z + sized(BITE.strain);
  const taking = stoopFor({ l: vec(-at.x, at.y, slack), r: vec(at.x, at.y, slack) }, 0.14);
  // She holds back a little as it sticks, and is up, or most of the way from the ground, as it gets to her mouth.
  const strains = { ...taking, back: taking.back + sized(BITE.strain) };
  const biting = between({ ...UPRIGHT, lean: 0.16 }, taking, 0.25);
  const stance = between(between(between(UPRIGHT, taking, goes), strains, once(t, 0.48, contact + 0.12)), between(biting, UPRIGHT, leaves), up);
  const shoulders = shouldersAt(stance.down, stance.back, stance.lean);
  // Off it with a jerk, up to her mouth, and down before her chest.
  const took = add(at, vec(-0.35, 0.35, -1), sized(BITE.tug) * free);
  const chest = vec(-sized(0.17), shoulders[1] - sized(0.27), shoulders[0] + sized(0.26));
  const from = vec(mix(-sized(0.16), at.x, goes), mix(shoulders[1] - sized(0.3), took.y, goes), mix(shoulders[0] + sized(0.16), took.z, goes));
  const down = ease(t, 1.08, 1.3);
  const wrist = vec(mix(from.x, chest.x, down), mix(from.y, chest.y, down), mix(from.z, chest.z, down));
  const closes = ease(t, 0.42, contact);
  const r: WorkHand = {
    wrist: inArmsReach(wrist, shoulders, -1),
    along: tidy(three(vec(mix(along.x, 0.4, down), mix(along.y, 0.1, down), mix(along.z, 0.9, down))).normalize()),
    across: vec(-0.8, mix(-0.2, -0.6, down), 0),
    curl: mix(mix(0.12, 0.62, closes), 0.35, ease(t, 1.3, 1.5)),
    mouth: toMouth(-1, up * (1 - leaves)),
  };
  // Her face up as she stoops, so that it is seen, down to her hand, and two nods as she chews.
  const bows = ease(t, 0.86, 1.06) * (1 - ease(t, 1.26, 1.4));
  const nod = -0.55 * taking.lean * goes * (1 - up) + 0.12 * bows + 0.26 * (once(t, 1.38, 1.62) + once(t, 1.62, 1.86));
  // Her look comes after what it is asked for, so it is asked for before she is up.
  const lifts = ease(t, 0.5, 0.8);
  const face = vec(0, mix(mix(y, shoulders[1], 0.5), shoulders[1] + sized(0.12), lifts), mix(z + sized(0.2), sized(1.4), lifts));
  return { ...stance, roll: 0, heels: 0, shrug: 0, nod, look: face, hands: { l: hanging(1, shoulders, 0.18 + 0.06 * stance.down), r }, ...(basket && { bears: {} }), tool: null };
}

/**
 * How she scoops: her hands `apart` over the heap, no nearer than `near` nor further than `far`, no
 * lower than `low` nor higher than `high`, `deep` into it and side by side, up before her chest with
 * what is in them, and open again. The grown Elli's, `sized`.
 */
const HEAP = { near: 0.44, far: 0.62, low: 0.32, high: 0.95, apart: 0.12, deep: 0.1, close: 0.05, chest: [0.21, 0.3] } as const;
function scoop(t: number, task: Task): Omit<WorkPose, "weight"> {
  if (task.basket) return scoopInto(t, task, task.basket);
  const { ahead, height } = task;
  const [z, y] = [clamp(ahead, sized(HEAP.near), sized(HEAP.far)), clamp(height, sized(HEAP.low), sized(HEAP.high))];
  const goes = ease(t, 0, 0.52);
  const digs = ease(t, 0.46, 0.84);
  const up = ease(t, 0.84, 1.34);
  const runs = ease(t, 1.68, 2.05);
  const palm = sized(PALM.out);
  // Down into it before her, and under it, her hands less steep in a higher one.
  const steep = 1 - 0.55 * clamp((y - sized(0.5)) / sized(0.4), 0, 1);
  const over = vec(sized(HEAP.apart), y + palm * 1.3, z - palm * 0.9);
  const under = vec(sized(HEAP.close), y + palm * 0.8 - sized(HEAP.deep), z - palm * 0.35);
  const low = stoopFor({ l: under, r: vec(-under.x, under.y, under.z) }, 0.2);
  const stance = between(between(UPRIGHT, low, goes * mix(0.9, 1, digs)), { down: 0, back: sized(0.02), lean: 0.1 }, up);
  const shoulders = shouldersAt(stance.down, stance.back, stance.lean);
  const chest = vec(sized(HEAP.close), shoulders[1] - sized(HEAP.chest[0]), shoulders[0] + sized(HEAP.chest[1]));
  const heap = vec(mix(over.x, under.x, digs), mix(over.y, under.y, digs), mix(over.z, under.z, digs));
  // Up in a bow away from her, clear of her knees.
  const bow = sized(0.07) * Math.sin(Math.PI * up);
  const wrist = vec(mix(heap.x, chest.x, up) + sized(0.07) * runs, mix(heap.y, chest.y, up) - sized(0.05) * runs, mix(heap.z, chest.z, up) + bow);
  const along = tidy(three(vec(-0.12 * (1 - runs), mix(mix(-0.95, -0.55, digs) * steep, mix(0.12, -0.6, runs), up), mix(mix(0.4, 0.8, digs), 1, up))).normalize());
  const hand = (s: 1 | -1): WorkHand => ({
    wrist: inArmsReach(vec(s * wrist.x, wrist.y, wrist.z), shoulders, s),
    along: vec(s * along.x, along.y, along.z),
    across: vec(-s * 0.9, mix(-0.45, 0, runs) * up, mix(0.25, 0, up)),
    curl: mix(mix(0.15, 0.34, digs), 0, runs),
  });
  // Her face up as she stoops, and down to what is in her hands.
  const nod = -0.5 * low.lean * goes * (1 - up) + 0.25 * up * (1 - 0.35 * runs);
  const look = vec(0, mix(mix(y, shoulders[1], 0.5), wrist.y, up), mix(z + sized(0.2), wrist.z + palm, up));
  return { ...stance, roll: 0, heels: 0, shrug: 0, nod, look, hands: { l: hand(1), r: hand(-1) }, tool: null };
}

/**
 * How she scoops with a basket on her arm: twice, from `from` seconds on, her right hand digs into the heap,
 * `aside` of its middle, comes up full and over the basket, and is turned over there.
 */
const SCOOPS = [
  { from: 0.36, aside: 0.04 },
  { from: 1.34, aside: -0.09 },
] as const;
function scoopInto(t: number, { ahead, height }: Task, basket: Hoop): Omit<WorkPose, "weight"> {
  const [z, y] = [clamp(ahead, sized(HEAP.near), sized(HEAP.far)), clamp(height, sized(HEAP.low), sized(HEAP.high))];
  const now = t < SCOOPS[1].from ? 0 : 1;
  const { from, aside } = SCOOPS[now];
  const digs = ease(t, from, from + 0.25);
  const up = ease(t, from + 0.28, from + 0.57);
  const tips = ease(t, from + 0.55, from + 0.72);
  // Back to the heap after the first of them, and down before her after the last.
  const back = ease(t, from + 0.76, from + 0.98);
  const by = up * (1 - back);
  // How deep her hand is: out again on the way to the second.
  const dug = now === 0 ? digs * (1 - back) : digs;
  const palm = sized(PALM.out);
  const at = (deep: number) => vec(sized(aside), y + palm * 0.9 - sized(HEAP.deep) * deep, z - palm * (0.9 - 0.5 * deep));
  const under = at(1);
  const low = stoopFor({ l: vec(-under.x, under.y, under.z), r: under }, 0.3);
  const over = between(low, { ...UPRIGHT, lean: 0.22 }, 0.45);
  const goes = now === 0 ? ease(t, 0, 0.44) : 1;
  const stance = between(between(UPRIGHT, low, goes * mix(0.88, 1, dug)), now === 0 ? over : { ...UPRIGHT, lean: 0.12 }, now === 0 ? by : up);
  const shoulders = shouldersAt(stance.down, stance.back, stance.lean);
  const heap = { ...at(dug), ...(back > 0 && { x: sized(SCOOPS[1].aside) }) };
  const chest = vec(-sized(0.17), shoulders[1] - sized(0.27), shoulders[0] + sized(0.26));
  const wrist = now === 1 && back > 0 ? chest : heap;
  const r: WorkHand = {
    wrist: inArmsReach(wrist, shoulders, -1),
    along: tidy(three(vec(0.1, mix(-0.85, -0.3, dug), mix(0.5, 1, dug))).normalize()),
    across: vec(-0.9, mix(-0.35, 0.1, dug), 0),
    curl: mix(mix(0.15, 0.42, dug), 0.05, tips * (1 - back)),
    basket: overBasket(basket, by, tips),
  };
  const nod = -0.45 * low.lean * goes * (1 - by) + 0.2 * by;
  // Down at the heap, and then into the basket as it fills.
  const look = vec(sized(0.24) * by, mix(mix(y, shoulders[1], 0.5), shoulders[1] - sized(0.3), by), mix(z + sized(0.2), shoulders[0] + sized(0.3), by));
  return { ...stance, roll: 0, heels: 0, shrug: 0, nod, look, hands: { l: hanging(1, shoulders), r }, bears: { offers: by }, tool: null };
}

/**
 * How she picks: she gets down to it, from her hips more than in her knees, `lean` at least, her hand no nearer
 * than `near` nor further than `far`, on the near side of it, `short` of its middle, no lower than `low` nor higher than `high`. She plucks a few times,
 * quick and small, `PLUCKS` being when her fingers close, in seconds, and where, from there: to her
 * left, up and ahead. Each time she tugs it off by `tug`. Then her hand goes over to the basket and opens there. The
 * lengths are the grown Elli's, `sized`.
 */
const BUSH = { near: 0.44, far: 0.62, short: 0.22, low: 0.24, high: 1.1, lean: 0.8, tug: 0.045 } as const;
export const PLUCKS = [
  { at: 0.5, x: -0.11, y: -0.06, z: -0.04 },
  { at: 0.75, x: 0.02, y: -0.12, z: 0.03 },
  { at: 0.94, x: -0.05, y: -0.1, z: -0.07 },
  { at: 1.2, x: 0.06, y: -0.07, z: 0.02 },
] as const;
function pick(t: number, { ahead, height, basket }: Task): Omit<WorkPose, "weight"> {
  const { contact } = WORK.pick;
  const [z, y] = [clamp(ahead - sized(BUSH.short), sized(BUSH.near), sized(BUSH.far)), clamp(height, sized(BUSH.low), sized(BUSH.high))];
  const goes = ease(t, 0, PLUCKS[0].at - 0.06);
  const over = ease(t, 1.28, contact - 0.04);
  const opens = ease(t, contact - 0.03, contact + 0.1);
  const leaves = ease(t, contact + 0.14, 2.1);
  // Which she is at, tugged off and on the way to the next in a small bow.
  const i = Math.max(1, PLUCKS.filter((p) => t >= p.at).length) - 1;
  const [here, next] = [PLUCKS[i]!, PLUCKS[i + 1] ?? PLUCKS[i]!];
  const on = next === here ? 0 : ease(t, here.at + 0.07, next.at - 0.02);
  const tugs = t < here.at ? 0 : ease(t, here.at, here.at + 0.07) * (1 - on);
  const bow = Math.sin(Math.PI * on);
  const along = tidy(three(vec(0.14, mix(-0.9, -0.1, clamp((y - sized(0.4)) / sized(0.6), 0, 1)), 0.6)).normalize());
  const spot = vec(sized(mix(here.x, next.x, on)), y + sized(mix(here.y, next.y, on) + 0.03 * bow + 0.6 * BUSH.tug * tugs), z + sized(mix(here.z, next.z, on) - 0.03 * bow - BUSH.tug * tugs));
  const at = add(spot, along, -sized(PALM.out + 0.05));
  const middle = add(vec(0, y - sized(0.09), z), along, -sized(PALM.out + 0.05));
  const low = stoopFor({ l: vec(sized(0.12), middle.y, middle.z), r: vec(-sized(0.12), middle.y, middle.z) }, BUSH.lean);
  const rises = between(low, { ...UPRIGHT, lean: 0.3 }, 0.4);
  const stance = between(between(between(UPRIGHT, low, goes), rises, over), UPRIGHT, leaves);
  const shoulders = shouldersAt(stance.down, stance.back, stance.lean);
  // With no basket she brings them up before her, to look at.
  const chest = vec(-sized(0.1), shoulders[1] - sized(0.25), shoulders[0] + sized(0.28));
  const before = basket ? leaves : over;
  const r: WorkHand = {
    wrist: inArmsReach(vec(mix(at.x, chest.x, before), mix(at.y, chest.y, before), mix(at.z, chest.z, before)), shoulders, -1),
    along: tidy(three(vec(mix(along.x, 0.4, before), mix(along.y, 0.15, before), mix(along.z, 0.9, before))).normalize()),
    across: vec(-0.8, mix(-0.25, -0.5, before), 0),
    // Her fingers close on each, and what is in them fills her hand.
    curl: mix(mix(0.24 + 0.08 * i, 0.72, Math.max(...PLUCKS.map((p) => once(t, p.at - 0.1, p.at + 0.13)), over)), basket ? 0.1 : 0.6, opens),
    ...(basket && { basket: overBasket(basket, over * (1 - leaves)) }),
  };
  // Her face up as she stoops, so that it is seen, and down into the basket.
  const nod = -0.8 * low.lean * goes * (1 - over) + 0.1 * over * (1 - leaves);
  const aside = basket ? over * (1 - leaves) : 0;
  const look = vec(sized(0.26) * aside, mix(mix(y, shoulders[1], 0.4), shoulders[1] - sized(0.25), over), mix(z + sized(0.2), shoulders[0] + sized(0.36), over));
  return { ...stance, roll: 0, heels: 0, shrug: 0, nod, look, hands: { l: hanging(1, shoulders, 0.18 + 0.06 * stance.down), r }, ...(basket && { bears: { offers: aside } }), tool: null };
}

/**
 * How she sets the basket on her left arm down, or takes it up (./setDown.ts): her left hand over its
 * handle, whose middle is at `handle`, up to `over` above it while it is on its way there, up to `back`
 * from it nearer to her, and `up` from it as she lets go of it. The grown Elli's, `sized`.
 */
const HANDLE = { over: 0.18, back: 0.2, up: 0.06, low: 0.35 } as const;
export function atHandle(handle: Vec3, { hand, over, back, open }: { hand: number; over: number; back: number; open: number }): WorkPose {
  const at = vec(handle.x, handle.y + sized(HANDLE.over * over + HANDLE.up * open), handle.z - sized(HANDLE.back * back));
  // Down on it from above where it is low, and from this side where it is high.
  const low = 1 - clamp((handle.y - sized(HANDLE.low)) / sized(0.8), 0, 1);
  const along = tidy(three(vec(0, mix(-0.08, -0.8, low), mix(0.95, 0.6, low))).normalize());
  const wrist = add(add(at, along, -sized(PALM.out)), vec(0, along.z, -along.y), sized(PALM.side));
  const stance = stoopFor({ l: wrist, r: vec(-wrist.x, wrist.y, wrist.z) });
  const shoulders = shouldersAt(stance.down, stance.back, stance.lean);
  const l: WorkHand = { wrist: inArmsReach(wrist, shoulders, 1), along, across: vec(1, 0, 0), curl: mix(1, 0.3, open) };
  return { weight: hand, ...stance, roll: 0, heels: 0, shrug: 0, hands: { l, r: hanging(-1, shoulders) }, tool: null };
}

/**
 * How she knocks: her right fist, `high` up at most and at least `low`, its knuckles on the boards, which
 * are `boards` nearer than the middle of what she knocks at, a first time at `first` seconds and twice more,
 * `every` so long. Between two it is `back` from them. The lengths are the grown Elli's, `sized`.
 */
const RAP = { low: 1.05, high: 1.36, near: 0.4, far: 0.54, boards: 0.04, back: 0.19, first: 0.42, every: 0.25, over: 0.115 } as const;
function knock(t: number, { ahead, height, basket }: Task): Omit<WorkPose, "weight"> {
  const [z, y] = [clamp(ahead - RAP.boards, sized(RAP.near), sized(RAP.far)), clamp(height, sized(RAP.low), sized(RAP.high))];
  // Its knuckles lead, a fist's depth from her wrist.
  const at = vec(-sized(0.05), y, z - sized(PALM.out + 0.035));
  const stance = { ...stoopFor({ l: vec(-at.x, at.y, at.z), r: at }, 0.08), roll: 0 };
  const shoulders = shouldersAt(stance.down, stance.back, stance.lean);
  const raps = [0, 1, 2].reduce((most, i) => Math.max(most, once(t, RAP.first + i * RAP.every - RAP.over, RAP.first + i * RAP.every + RAP.over)), 0);
  const off = sized(RAP.back) * (1 - raps);
  const r: WorkHand = {
    wrist: inArmsReach(vec(at.x - off * 0.15, at.y + off * 0.25, at.z - off), shoulders, -1),
    along: tidy(three(vec(0.1, mix(0.45, 0.05, raps), 1)).normalize()),
    across: vec(-0.8, -0.6, 0),
    elbow: vec(-0.75, -0.8, -0.25),
  };
  // Up at the door, and still, to hear.
  return { ...stance, heels: 0, shrug: 0, look: vec(0, sized(1.45), z + sized(0.2)), hands: { l: hanging(1, shoulders), r }, ...(basket && { bears: {} }), tool: null };
}

/**
 * How she lifts a latch: her right hand comes up under it, palm up, and lies there from when it takes effect, so that a
 * moment staged by it shows her hand on it. Then she lifts it, `up` so far as a latch goes and not `sized`, from
 * `lifts` on for `takes` long, pushes the door from her with the back of her fingers, and lets go. The rest is the grown Elli's, `sized`.
 */
export const LATCH = { lifts: 1.4, takes: 0.25, up: 0.06 } as const;
const UNDER = { low: 0.8, high: 1.6, near: 0.36, far: 0.62, from: 0.16, pushes: 0.2 } as const;
function latch(t: number, { ahead, height, basket }: Task): Omit<WorkPose, "weight"> {
  const [z, y] = [clamp(ahead, sized(UNDER.near), sized(UNDER.far)), clamp(height, sized(UNDER.low), sized(UNDER.high))];
  const comes = ease(t, 0.2, WORK.latch.contact);
  const lifted = LATCH.up * ease(t, LATCH.lifts, LATCH.lifts + LATCH.takes);
  const pushes = ease(t, LATCH.lifts + LATCH.takes, WORK.latch.out);
  const at = vec(-sized(0.03), y - sized(0.035) - sized(UNDER.from) * (1 - comes) + lifted, z - sized(PALM.out) - sized(0.08) * (1 - comes) + sized(UNDER.pushes) * pushes);
  const stance = { ...stoopFor({ l: vec(-at.x, at.y, at.z), r: at }, 0.05), roll: 0 };
  const shoulders = shouldersAt(stance.down, stance.back, stance.lean);
  const r: WorkHand = {
    wrist: inArmsReach(at, shoulders, -1),
    along: tidy(three(vec(0, mix(0.3, 0.75, pushes), 1)).normalize()),
    across: vec(1, 0, 0),
    curl: mix(0.3, 0.15, pushes),
    elbow: vec(-0.75, -0.9, -0.2),
  };
  return { ...stance, heels: 0, shrug: 0, look: vec(0, y, z), hands: { l: hanging(1, shoulders), r }, ...(basket && { bears: {} }), tool: null };
}

/**
 * How she shows her hem: she bends to the front of her gown, `low` up, takes it in both hands, `apart`
 * from her middle, and lifts it before her to `high`, `out` from her middle, so that it hangs between her and
 * them as a shallow lap. She looks up over it, and lets it fall. The grown Elli's, `sized`.
 */
const LAP = { low: 0.58, high: 0.68, near: 0.2, out: 0.3, narrow: 0.1, apart: 0.17, lean: 0.34, up: 1.95 } as const;
function hem(t: number): Omit<WorkPose, "weight"> {
  const { contact, out } = WORK.hem;
  const goes = ease(t, 0, 0.42);
  const lifts = ease(t, 0.5, contact - 0.12);
  const falls = ease(t, out, out + 0.22);
  const stance = between(between(UPRIGHT, { down: sized(0.05), back: sized(0.03), lean: LAP.lean }, goes), { down: 0, back: 0, lean: -0.05 }, lifts);
  const shoulders = shouldersAt(stance.down, stance.back, stance.lean);
  const wrist = vec(sized(mix(LAP.narrow, LAP.apart, lifts)), sized(mix(LAP.low, LAP.high, lifts)), sized(mix(LAP.near, LAP.out, lifts)) - sized(PALM.out));
  const hand = (s: 1 | -1): WorkHand => ({
    wrist: inArmsReach(vec(s * wrist.x, wrist.y, wrist.z), shoulders, s),
    along: tidy(three(vec(-s * 0.35 * lifts, mix(-0.75, 0.05, lifts), mix(0.65, 1, lifts))).normalize()),
    // Her thumbs up on the edge of it.
    across: vec(s * mix(0.9, 0.35, lifts), -0.8, 0),
    curl: mix(mix(0.25, 1, ease(t, 0.36, 0.52)), 0.25, falls),
    elbow: vec(s, -0.55, -0.7),
  });
  // Down at it as she takes it, and up at whom she shows it to.
  const up = ease(t, 0.72, contact - 0.05);
  const look = vec(0, mix(sized(0.5), sized(LAP.up), up), mix(sized(0.5), sized(1.7), up));
  return { ...stance, roll: 0, heels: 0, shrug: sized(0.02) * lifts * (1 - falls), look, hem: ease(t, 0.42, 0.66) * (1 - falls), hands: { l: hand(1), r: hand(-1) }, tool: null };
}

/**
 * How she beckons: her right arm out before her and up, and her hand in to her shoulder, twice, bent at the
 * elbow, her palm to herself. `far` and `near` are where her wrist is from her right shoulder. The grown Elli's, `sized`.
 */
const WAVE = { far: [0.13, 0.3, 0.3], near: [0.1, 0.16, 0.12], ins: [0.42, 0.95], takes: 0.25, back: 0.28 } as const;
function beckon(t: number, { basket }: Task): Omit<WorkPose, "weight"> {
  // How far in it is: in for the first time, out again, and in for the second.
  const [one, two] = WAVE.ins;
  const near = ease(t, one, one + WAVE.takes) * (1 - ease(t, one + WAVE.takes, one + WAVE.takes + WAVE.back)) + ease(t, two, two + WAVE.takes);
  const stance = { down: 0, back: 0, lean: 0.1 - 0.12 * near };
  const shoulders = shouldersAt(stance.down, stance.back, stance.lean);
  const at = (i: 0 | 1 | 2) => sized(mix(WAVE.far[i], WAVE.near[i], near));
  // Over the top on its way in, so that it is seen to wave.
  const wrist = vec(-sized(FRAME.half) - at(0), shoulders[1] + at(1) + sized(0.07) * Math.sin(Math.PI * near), shoulders[0] + at(2));
  const r: WorkHand = {
    wrist: inArmsReach(wrist, shoulders, -1),
    along: tidy(three(vec(0.1, mix(0.75, 0.75, near), mix(0.7, -0.65, near))).normalize()),
    across: vec(1, 0, 0),
    curl: mix(0.08, 0.42, near),
    elbow: vec(-0.7, -1, 0.1),
  };
  return { ...stance, roll: 0.05 * near, heels: 0, shrug: 0, nod: -0.1 * near, look: vec(0, sized(1.7), sized(2.4)), hands: { l: hanging(1, shoulders), r }, ...(basket && { bears: {} }), tool: null };
}

/**
 * How she hoists one end of a rail: she takes hold of it in both hands, `apart` from its middle and no nearer
 * than `near`, wherever between `low` and `high` it is, and lifts it past her face, `clear` of it, to over her
 * head, on her toes, her arms straight. There she lets go of it, or, if it is still too high for where it is to
 * go, strains a little and lets it down to where it was. To one that is low from where she stands, as from up on
 * a stump, she `bends` over from her hips. The grown Elli's, `sized`.
 */
const RAIL = { low: 0.2, high: 1.3, near: 0.32, far: 0.5, apart: 0.12, clear: 0.33, over: 0.12, heels: 0.09, shrug: 0.05, under: 0.03, bends: 1.05 } as const;
/** How high she lifts it at most, from her feet, if her arms were straight up: they aren't quite. */
const HOISTED = FRAME.hips[1] + FRAME.back[1] + FRAME.shoulders[1] + FRAME.arm * STRAIGHT + RAIL.heels + RAIL.shrug + PALM.out * 0.6;
function hoist(t: number, { ahead, height, sinks }: Task): Omit<WorkPose, "weight"> {
  const { contact, out } = spanOf({ how: "hoist", sinks });
  const [z, y] = [clamp(ahead, sized(RAIL.near), sized(RAIL.far)), clamp(height, sized(RAIL.low), sized(RAIL.high))];
  const goes = ease(t, 0, 0.4);
  const up = ease(t, 0.5, contact - 0.05);
  const down = sinks ? ease(t, contact + 0.35, out - 0.05) : 0;
  const by = up * (1 - down);
  const top = sized(HOISTED);
  // Straight up before her, out past her face, and in over her head at the last.
  const palms = vec(0, mix(y, top, by), mix(mix(z, sized(RAIL.clear), ease(by, 0, 0.55)), sized(RAIL.over), ease(by, 0.62, 1)));
  const over = ease(by, 0.35, 0.8);
  // Under it from below: her palms up, and at the top turned up and ahead.
  const along = tidy(three(vec(0, mix(0.15, 0.75, over), mix(1, 0.55, over))).normalize());
  const grip = (s: 1 | -1, open: number) => add(add(vec(s * sized(RAIL.apart), palms.y - sized(RAIL.under + 0.05 * open), palms.z), along, -sized(PALM.out)), vec(0, 0, -sized(0.03) * open));
  const low = stoopFor({ l: add(vec(sized(RAIL.apart), y, z), vec(0, 0, 1), -sized(PALM.out)), r: add(vec(-sized(RAIL.apart), y, z), vec(0, 0, 1), -sized(PALM.out)) }, mix(RAIL.bends, 0.1, ease(y, sized(0.4), sized(0.85))));
  // It is heavy: her knees give a little as it comes off, and at the top she strains.
  const strains = sinks ? once(t, contact - 0.1, contact + 0.4) : 0;
  const stance = between(between(UPRIGHT, low, goes), { down: 0, back: 0, lean: -0.06 }, ease(by, 0.1, 0.8));
  const tall = ease(by, 0.6, 1);
  const shrug = sized(RAIL.shrug) * tall;
  const heels = sized(RAIL.heels) * tall * (1 + 0.08 * strains);
  const shoulders = shouldersAt(stance.down, stance.back, stance.lean);
  // Her heels take her whole body up, and her hands with it.
  const reaches = [shoulders[0], shoulders[1] + shrug + heels] as const;
  const lets = sinks ? ease(t, out - 0.05, out + 0.1) : ease(t, contact + 0.02, contact + 0.16);
  const hand = (s: 1 | -1): WorkHand => ({ wrist: inArmsReach(grip(s, lets), reaches, s), along, across: vec(s, 0, 0), curl: mix(mix(0.3, 0.95, ease(t, 0.3, 0.46)), 0.25, lets), elbow: vec(s, mix(-0.7, 0.1, over), mix(-0.5, 0.8, over)) });
  // Her face up after it.
  const nod = -0.3 * by;
  const held = inArmsReach(grip(1, 0), reaches, 1);
  const at = add(vec(0, held.y + sized(RAIL.under), held.z), vec(0, along.y, along.z), sized(PALM.out));
  return { ...stance, roll: 0, heels, shrug, nod, look: vec(0, palms.y + sized(0.1), Math.max(palms.z, sized(0.3)) + sized(0.25)), hoists: { by: ease(t, 0.38, 0.46) * (1 - lets), at }, hands: { l: hand(1), r: hand(-1) }, tool: null };
}

const HOW = { strike, heave, bore, eat, scoop, pick, knock, hem, beckon, hoist, latch } as const;

/** How she stands `t` seconds into `task`, or, asked to go on when she was `kept` seconds into it, as she then stood on her way back from there. */
export function workAt(task: Task, t: number, kept?: number): WorkPose {
  const { s, out } = spanOf(task);
  const weight = ease(t, 0, task.how === "strike" ? 0.26 : 0.34) * (1 - ease(t, out, s));
  return { weight, ...HOW[task.how](kept ?? t, task) };
}
