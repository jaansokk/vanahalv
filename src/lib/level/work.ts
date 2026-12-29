// What Elli does with her whole body when Interact asks for more than a reach: she strikes, heaves,
// bores, eats or scoops (./contract.ts `InteractionDef.gesture`). Each movement is written here as
// where her hips, her back and her two hands are at every moment of it, and where what she strikes
// with is, sized to her; ../workPose.ts lays it on her bones. A stand-in posed by code over the clips,
// like the reach and the squat, until clips replace it. Pure, so it can be tested. See ./README.md, Work.

import { Matrix4, Quaternion, Vector3 } from "three";
import { sized, type Vec3 } from "../traversal/body";
import type { GestureKind, HaftDef, ObjectDef } from "./contract";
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
 * and she goes back with it, at the end of the second turn, as a piece comes off in her hand, or as
 * she lifts what she has scooped up. She is on her way back from `out` on. Asked to go on, she is so
 * from the effect on, or from `free` on, as her hand has left her mouth, or has what it came for.
 */
export const WORK: Readonly<Record<GestureKind, { s: number; contact: number; out: number; free?: number }>> = {
  strike: { s: 1.25, contact: 0.66, out: 0.84 },
  heave: { s: 1.95, contact: 1.0, out: 1.45 },
  bore: { s: 1.95, contact: 1.42, out: 1.52 },
  eat: { s: 2.1, contact: 0.64, out: 1.74, free: 1.4 },
  scoop: { s: 2.6, contact: 0.95, out: 2.15, free: 1.35 },
};

/** How near she steps to what she works at: nearer than she reaches for a thing, as her weight does it, or both her hands. The grown Elli's, `sized`. */
export const WORK_ARM: Partial<Record<GestureKind, number>> = { heave: 0.5, bore: 0.42, eat: 0.6, scoop: 0.58 };

/**
 * What she works at, from where she stands: how far ahead of her it is, how high above her feet, and
 * what she strikes with, null for her bare hands.
 */
export interface Task {
  how: GestureKind;
  ahead: number;
  height: number;
  tool: Tool | null;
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
  /** Where her ankles go, and how far her toes hang down, in radians, when her feet don't stay where they stand, as sitting (./sitting.ts). */
  feet?: { l: { at: Vec3; toes: number }; r: { at: Vec3; toes: number } };
  hands: { l: WorkHand; r: WorkHand };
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

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
/** From 0 to 1 as `t` goes from `from` to `to`, slowly at either end. */
const ease = (t: number, from: number, to: number) => {
  const u = clamp((t - from) / (to - from), 0, 1);
  return u * u * (3 - 2 * u);
};
const between = (a: Stance, b: Stance, u: number): Stance => ({ down: mix(a.down, b.down, u), back: mix(a.back, b.back, u), lean: mix(a.lean, b.lean, u) });
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => vec(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k);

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

function heave(t: number, { ahead, height }: Task): Omit<WorkPose, "weight"> {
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
  return { ...stance, roll: 0, heels: 0, shrug: 0, hands: { l: hand(1), r: hand(-1) }, tool: null };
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
function eat(t: number, { ahead, height }: Task): Omit<WorkPose, "weight"> {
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
  return { ...stance, roll: 0, heels: 0, shrug: 0, nod, look: face, hands: { l: hanging(1, shoulders, 0.18 + 0.06 * stance.down), r }, tool: null };
}

/**
 * How she scoops: her hands `apart` over the heap, no nearer than `near` nor further than `far`, no
 * lower than `low` nor higher than `high`, `deep` into it and side by side, up before her chest with
 * what is in them, and open again. The grown Elli's, `sized`.
 */
const HEAP = { near: 0.44, far: 0.62, low: 0.32, high: 0.95, apart: 0.12, deep: 0.1, close: 0.05, chest: [0.21, 0.3] } as const;
function scoop(t: number, { ahead, height }: Task): Omit<WorkPose, "weight"> {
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

const HOW = { strike, heave, bore, eat, scoop } as const;

/** How she stands `t` seconds into `task`, or, asked to go on when she was `kept` seconds into it, as she then stood on her way back from there. */
export function workAt(task: Task, t: number, kept?: number): WorkPose {
  const { s, out } = WORK[task.how];
  const weight = ease(t, 0, task.how === "strike" ? 0.26 : 0.34) * (1 - ease(t, out, s));
  return { weight, ...HOW[task.how](kept ?? t, task) };
}
