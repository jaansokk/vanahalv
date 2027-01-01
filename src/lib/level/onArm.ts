// The basket on Elli's arm (./contract.ts `BasketDef`): it hangs by its hoop in the crook of her left
// elbow, her forearm raised before her. Here is where her arm is for it, and how it hangs: plumb from
// where its hoop lies on her sleeve, whatever her arm does, swinging a little as that point speeds up,
// slows down or lands, and coming to rest. Leant on by her gown it hangs off it a little, never in it, and it
// never goes into the ground. ../workPose.ts lays the arm on her bones, and ../../world/hangOnArm.ts draws
// it. Pure, so it can be tested. See ./README.md, A basket on her arm.

import { Quaternion, Vector3 } from "three";
import { sized, type Flat, type Vec3 } from "../traversal/body";
import type { LevelModule, ObjectDef, WorldState } from "./contract";
import { boxesIn } from "./reach";
import type { WorkHand } from "./work";

/** The basket on her arm as `world` has it, and the state it shows, or null where she has none or has set it down. */
export function basketNow(module: LevelModule, world: WorldState): { object: ObjectDef; state: string } | null {
  const { basket } = module;
  const object = basket && module.objects?.find((o) => o.id === basket.object);
  const now = object && world.objects[object.id];
  return object && now && now.place !== "gone" && basket.hung.includes(now.state) ? { object, state: now.state } : null;
}

/** What hangs from her arm, in metres: how high the top of its hoop is, and its bowl, half as long and as wide as that is, up to its rim. */
export interface Hoop {
  height: number;
  long: number;
  wide: number;
  deep: number;
}

/** What `object` is as it hangs in `state`, read from its boxes: its bowl is the longest of them. */
export function hoopOf(object: ObjectDef, state: string): Hoop {
  const boxes = boxesIn(object, state);
  const top = ({ at, size }: (typeof boxes)[number]) => at[1] + size[1] / 2;
  const bowl = boxes.reduce((a, b) => (b.size[0] > a.size[0] ? b : a), boxes[0]!);
  return { height: Math.max(...boxes.map(top)), long: bowl.size[0] / 2, wide: bowl.size[2] / 2, deep: top(bowl) };
}

/**
 * Her arm with it, as trial values: the ways her upper arm and her forearm go, x to her left, y up and z
 * ahead. She `carries` it out from her side and ahead of her hip. She `offers` it to her other hand, her own
 * hand up out of the way, to put something in it. And it hangs beside her seat as her hand `rests` on her lap.
 * She `lifts` her whole arm with it, before her shoulder, as she hesitates over it. `upper` and `fore` are how
 * long both are, the grown Elli's, `sized`.
 */
export const ARM = {
  carries: { upper: [0.74, -0.55, 0.42], fore: [-0.46, 0.14, 0.87] },
  offers: { upper: [0.62, -0.6, 0.5], fore: [-0.14, 0.58, 0.8] },
  rests: { upper: [0.82, -0.5, 0.28], fore: [-0.72, -0.34, 0.6] },
  lifts: { upper: [0.74, 0.38, 0.56], fore: [-0.5, 0.36, 0.79] },
  upper: 0.229,
  fore: 0.235,
  /** How much of her arm's swing it keeps, and never more than `most`, in radians. */
  swing: 0.14,
  most: 0.07,
} as const;

/** What she does with it: how far she offers it to her right hand, how far her hand rests on her lap, and how far she lifts it, from 0 to 1. */
export interface Bearing {
  offers?: number;
  rests?: number;
  lifts?: number;
}

type Way = readonly [number, number, number];
const blend = (a: Way, b: Way, u: number): Way => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const unit = ([x, y, z]: Way): Vec3 => {
  const long = Math.hypot(x, y, z);
  return { x: x / long, y: y / long, z: z / long };
};

/**
 * Her left hand with the basket on that arm, in her own space, her shoulder at `shoulder`, and her other arm
 * swung `swing` radians ahead by the clip: she steadies it, so it swings much less.
 */
export function basketHand(shoulder: Vec3, { offers = 0, rests = 0, lifts = 0 }: Bearing = {}, swing = 0): WorkHand {
  const part = (which: "upper" | "fore") => unit(blend(blend(blend(ARM.carries[which], ARM.offers[which], offers), ARM.rests[which], rests), ARM.lifts[which], lifts));
  const [upper, fore] = [part("upper"), part("fore")];
  // The whole arm goes about her shoulder.
  const by = Math.max(-ARM.most, Math.min(ARM.most, swing * ARM.swing));
  const swung = ({ x, y, z }: Vec3): Vec3 => ({ x, y: y * Math.cos(by) + z * Math.sin(by), z: z * Math.cos(by) - y * Math.sin(by) });
  const [a, b] = [swung(upper), swung(fore)];
  const [long, further] = [sized(ARM.upper), sized(ARM.fore)];
  const wrist = { x: shoulder.x + a.x * long + b.x * further, y: shoulder.y + a.y * long + b.y * further, z: shoulder.z + a.z * long + b.z * further };
  // Her hand goes on as her forearm does, loosely closed, her palm in and up, or down on her lap.
  return {
    wrist,
    along: { x: b.x - 0.12, y: b.y + 0.12 * (1 - rests), z: b.z },
    across: rests > 0.5 ? { x: 0.9, y: -0.2, z: 0.35 } : { x: 0.35, y: -0.94, z: 0.1 },
    curl: 0.5 - 0.35 * rests,
    elbow: a,
  };
}

/**
 * How it hangs, as trial values. Its hoop lies `on` the middle line of her forearm by so much, `along` it from
 * her elbow, or right at the elbow where her forearm goes down and it would slide off. `swings` times a second there and back,
 * `dies` how fast that comes to rest, as a share of the slowest that does so without swinging, and never further than `most`
 * radians. It is `loose` by so much, for her arm gives with it, and `calm` is how much of it is left under reduced motion. `turns` is how fast it comes round with her
 * arm, each second. The lengths are the grown Elli's, `sized`.
 */
export const HANGS = {
  on: 0.07,
  along: 0.05,
  slides: -0.012,
  /** How thick its hoop is, which lies on her sleeve from below its top. */
  hoop: 0.015,
  swings: 1.25,
  dies: 0.35,
  most: 0.3,
  loose: 0.48,
  calm: 0.12,
  turns: 9,
  /** How much of a jolt upwards, as she lands, throws it ahead or behind. */
  jolts: 0.16,
  /** How far off her gown it stays, in metres, and how fast it is pushed off it and comes back, each second. */
  clear: 0.006,
  /** The furthest it leans off it, as a share of how far it hangs down. */
  leans: 0.55,
  off: 30,
  back: 7,
  /** How much narrower its bowl is at its bottom than at its rim. */
  narrows: 0.82,
} as const;

/** How it hangs now, in the world: where its hoop is held, how fast that goes, how far its middle is off plumb and how fast, the way it is turned, and how far her gown holds it off. */
export interface Hanging {
  from: Vec3;
  goes: Vec3;
  off: Flat;
  speed: Flat;
  yaw: number;
  held: number;
}

const damped = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));
const turned = (from: number, to: number, share: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;
/** How far under where it is held its middle is, for how far a turn off plumb takes it: its bowl's, with what is in it. */
export const lever = ({ height, deep }: Hoop) => height - HANGS.hoop - deep * 0.5;

/** Where on her arm it is held, in the world: her elbow at `elbow`, her wrist at `wrist`. */
export function heldFrom(elbow: Vec3, wrist: Vec3): Vec3 {
  const [x, y, z] = [wrist.x - elbow.x, wrist.y - elbow.y, wrist.z - elbow.z];
  const long = Math.hypot(x, y, z) || 1;
  const steep = Math.min(1, Math.max(0, -y / long / 0.55));
  const along = (sized(HANGS.along) * (1 - steep) + sized(HANGS.slides) * steep) / long;
  // On top of her arm, which is as thick however it is turned.
  return { x: elbow.x + x * along, y: elbow.y + y * along + sized(HANGS.on), z: elbow.z + z * along };
}

/** A frame of it, `dt` seconds on, held at `from`, her arm turned `yaw`. Where there is no last frame, or she has been put elsewhere, it hangs still. */
export function stepHanging(now: Hanging | null, from: Vec3, yaw: number, dt: number, calm = false): Hanging {
  if (!now || dt <= 0 || Math.hypot(from.x - now.from.x, from.y - now.from.y, from.z - now.from.z) > 0.6) return now && dt <= 0 ? now : { from: { ...from }, goes: { x: 0, y: 0, z: 0 }, off: { x: 0, z: 0 }, speed: { x: 0, z: 0 }, yaw, held: 0 };
  // How fast it is held goes in steps of a frame, so it is smoothed before what changes in it is read.
  const goes = (k: "x" | "y" | "z") => damped(now.goes[k], (from[k] - now.from[k]) / dt, 28, dt);
  const next: Hanging = { ...now, from: { ...from }, goes: { x: goes("x"), y: goes("y"), z: goes("z") }, off: { ...now.off }, speed: { ...now.speed }, yaw: turned(now.yaw, yaw, 1 - Math.exp(-HANGS.turns * dt)) };
  const pull = { x: (next.goes.x - now.goes.x) / dt, y: (next.goes.y - now.goes.y) / dt, z: (next.goes.z - now.goes.z) / dt };
  // A jolt from below, as her feet land, throws it on the way it lies.
  const jolt = Math.max(0, pull.y - 6) * HANGS.jolts;
  const w = HANGS.swings * Math.PI * 2;
  const share = calm ? HANGS.calm : HANGS.loose;
  const steps = Math.max(1, Math.ceil(dt * 120));
  const h = dt / steps;
  for (let i = 0; i < steps; i++)
    for (const [k, way] of [["x", Math.cos(yaw)], ["z", -Math.sin(yaw)]] as const) {
      next.speed[k] += (-w * w * next.off[k] - 2 * (calm ? 1 : HANGS.dies) * w * next.speed[k] - (pull[k] - jolt * way) * share) * h;
      next.off[k] += next.speed[k] * h;
    }
  return next;
}

/** Where a thing's base is and how it is turned. */
export interface Hung {
  at: Vec3;
  turn: Quaternion;
}

const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
const hangs = new Vector3();
const tilt = new Quaternion();

/** Where it is, `out` being the way off her body, on ground no lower than `floor`: there it stands, her arm in its hoop. */
export function hungAt(h: Hanging, hoop: Hoop, out: Flat, floor = -Infinity): Hung {
  const long = lever(hoop);
  const most = Math.sin(HANGS.most) * long;
  let { x, z } = h.off;
  const far = Math.hypot(x, z);
  // Never further than it may, and slower the nearer it is to that. What leans on it comes on top.
  if (far > 1e-6) [x, z] = [(x / far) * most * Math.tanh(far / most), (z / far) * most * Math.tanh(far / most)];
  const leant = Math.min(h.held, long * HANGS.leans);
  [x, z] = [x + out.x * leant, z + out.z * leant];
  const turn = new Quaternion().setFromAxisAngle(UP, h.yaw);
  const drop = Math.sqrt(long * long - x * x - z * z);
  turn.premultiply(tilt.setFromUnitVectors(DOWN, hangs.set(x, -drop, z).normalize()));
  hangs.set(0, HANGS.hoop - hoop.height, 0).applyQuaternion(turn);
  const at = { x: h.from.x + hangs.x, y: h.from.y + hangs.y, z: h.from.z + hangs.z };
  if (at.y >= floor) return { at, turn };
  // It stands on the ground, upright the more the lower her arm is.
  const up = Math.min(1, (floor - at.y) / 0.03);
  return { at: { ...at, y: floor }, turn: turn.slerp(tilt.setFromAxisAngle(UP, h.yaw), up) };
}

const back = new Quaternion();
const spot = new Vector3();
const aside = new Vector3();

/** How far within its bowl, or within `HANGS.clear` of it, the point at `spot` of its own space is: below 1 inside. */
function within({ long, wide, deep }: Hoop, p: Vector3): number {
  if (p.y < -HANGS.clear || p.y > deep) return Infinity;
  const narrow = HANGS.narrows + (1 - HANGS.narrows) * Math.max(0, p.y / deep);
  return Math.abs(p.x / (long * narrow + HANGS.clear)) ** 3 + Math.abs(p.z / (wide * narrow + HANGS.clear)) ** 3;
}

/**
 * How far its middle must go further off plumb the way `out` for its bowl, at `hung`, to be clear of the
 * cloth whose points are `cloth`, three numbers each, in the world.
 */
export function intoGown({ at, turn }: Hung, from: Vec3, hoop: Hoop, cloth: ArrayLike<number>, out: Flat): number {
  back.copy(turn).invert();
  aside.set(-out.x, 0, -out.z).applyQuaternion(back);
  const reach = Math.hypot(hoop.long, hoop.wide) + HANGS.clear;
  let most = 0;
  for (let i = 0; i < cloth.length; i += 3) {
    const [x, y, z] = [cloth[i]! - at.x, cloth[i + 1]! - at.y, cloth[i + 2]! - at.z];
    if (y < -0.05 || y > hoop.deep + 0.05 || Math.abs(x) > reach || Math.abs(z) > reach) continue;
    spot.set(x, y, z).applyQuaternion(back);
    if (within(hoop, spot) >= 1) continue;
    // How far it must go, so that the cloth comes out of it on her side.
    let [low, high] = [0, 2 * reach];
    for (let n = 0; n < 7; n++) {
      const mid = (low + high) / 2;
      const { x: px, y: py, z: pz } = spot;
      if (within(hoop, spot.addScaledVector(aside, mid)) < 1) low = mid;
      else high = mid;
      spot.set(px, py, pz);
    }
    most = Math.max(most, (high * lever(hoop)) / Math.max(0.06, from.y - cloth[i + 1]!));
  }
  return most;
}

/** It, with her gown pushing it off, or letting it come back. */
export function heldOff(h: Hanging, further: number, dt: number): Hanging {
  const to = Math.max(0, further);
  return { ...h, held: damped(h.held, to, to > h.held ? HANGS.off : HANGS.back, dt) };
}
