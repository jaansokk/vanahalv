// What passes between Elli and a sweep in a staged moment (./contract.ts `BeatDef.elli`): how she takes
// hold of one that is held and hauls at it with all her weight, and how one that has caught her winds
// round her, lifts her and carries her off into its root. Where she stands, how she is posed, and where
// her hands and the coils are, so that the one that is drawn (../../world/LevelSweeps.tsx) and she agree.
// Only how they are drawn: nothing of it is saved. Pure, so it can be tested. See ./README.md, Sweeps.

import { body, paced, sized, type Flat, type Vec3 } from "../traversal/body";
import type { Id, LevelModule, SweepDef } from "./contract";
import { STEP_SPEED } from "./gesture";
import type { Staging } from "./moments";
import { shouldersAt, stoopFor, type WorkHand, type WorkPose } from "./work";

const DEG = Math.PI / 180;
const TURN = 2 * Math.PI;
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const ease = (t: number, from: number, to: number) => {
  const u = clamp((t - from) / (to - from), 0, 1);
  return u * u * (3 - 2 * u);
};

// Hauling.

/** How she hauls, as trial values: the grown Elli's lengths, `sized` for Elli, seconds and radians. */
export const HAUL = Object.freeze({
  /** How far from the root she stands, in metres of the level, and how far round from where it is held, towards the middle of its arc, in degrees: clear of the walls, and of the end that slaps about. */
  stand: 1.55,
  round: 36,
  /** How long she walks there at most, before she takes hold from where she is. */
  walk: 3,
  /** How long she takes to stoop to it, and to come up with it, and to let go at the end. */
  stoop: 0.42,
  rise: 0.5,
  lets: 0.5,
  /** One pull: how long it takes to come to its strongest, how long she holds that, and to ease off. */
  pull: { to: 0.3, holds: 0.5, off: 0.6 },
  /** How she stands with her weight on it between pulls, at a pull, and when she pulls with all her strength: her hips lowered and drawn back, and how far she leans back. */
  leans: { down: 0.16, back: 0.14, lean: -0.3 },
  pulls: { down: 0.27, back: 0.27, lean: -0.55 },
  hard: { down: 0.36, back: 0.34, lean: -0.78 },
  /** How high she holds it, and how far to each side of its middle each wrist is, one hand before the other. */
  high: 0.8,
  apart: 0.085,
  after: 0.075,
  /** Her feet, one braced before the other. */
  feet: { side: 0.13, ahead: 0.16, behind: 0.12, ankle: 0.068 },
} as const);

/** What a moment has her haul at: which sweep, whether with all her strength, and how many pulls it has had her give by now. */
export interface HaulNow {
  sweep: Id;
  hard: boolean;
  pulls: number;
}

/** What Elli hauls at in the beat the moment is in, or null: from a beat that says so until one that says null. */
export function haulIn(module: LevelModule, staging: Staging): HaulNow | null {
  const beats = module.moments?.find((m) => m.id === staging.moment)?.beats.slice(0, staging.beat + 1) ?? [];
  let now: HaulNow | null = null;
  let pulls = 0;
  for (const { elli } of beats) {
    if (elli?.haul === undefined) continue;
    now = elli.haul && { sweep: elli.haul.sweep, hard: elli.haul.hard === true, pulls: ++pulls };
  }
  return now;
}

/** Where she stands to haul at `def`, held at `angle` degrees, and the way she faces: towards the root, so that what she pulls at runs from there to her hands. */
export function haulSpot(def: SweepDef, angle: number): { stand: Flat; face: Flat } {
  const middle = (def.from + def.to) / 2;
  const way = (angle + clamp(middle - angle, -HAUL.round, HAUL.round)) * DEG;
  const out = { x: Math.sin(way), z: Math.cos(way) };
  return { stand: { x: def.root.x + out.x * HAUL.stand, z: def.root.z + out.z * HAUL.stand }, face: { x: -out.x, z: -out.z } };
}

/** Elli at it: on her way there, with it in her hands, or letting go. */
export interface Hauling {
  now: HaulNow;
  stand: Flat;
  face: Flat;
  walked: number;
  /** How long she has had hold of it, or null on her way there, how long ago this pull began, and how far she has let go, from 0 to 1. */
  held: number | null;
  pull: number;
  gone: number;
}

export interface HaulStep {
  next: Hauling | null;
  velocity: Flat | null;
  face: Flat | null;
  pose: WorkPose | null;
}

/** One frame of hauling as `ask` says, or of letting go where it is null, with her feet at `feet` and facing `yaw`, in radians. */
export function stepHaul(was: Hauling | null, ask: (HaulNow & { stand: Flat; face: Flat }) | null, feet: Vec3, yaw: number, dt: number): HaulStep {
  const none: HaulStep = { next: null, velocity: null, face: null, pose: null };
  if (!was && !ask) return none;
  const h: Hauling = was ?? { now: ask!, stand: ask!.stand, face: ask!.face, walked: 0, held: null, pull: 0, gone: 0 };
  if (h.held === null) {
    if (!ask) return none;
    const [dx, dz] = [h.stand.x - feet.x, h.stand.z - feet.z];
    const d = Math.hypot(dx, dz);
    const walked = h.walked + dt;
    if (d >= 0.03 && walked < HAUL.walk) {
      const speed = Math.min(paced(STEP_SPEED), d / Math.max(dt, 1e-3));
      return { next: { ...h, now: ask, walked }, velocity: { x: (dx / d) * speed, z: (dz / d) * speed }, face: null, pose: null };
    }
    const off = Math.atan2(h.face.x, h.face.z) - yaw;
    const turned = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.2 || walked >= HAUL.walk;
    return { next: { ...h, now: ask, walked, held: turned ? 0 : null }, velocity: { x: 0, z: 0 }, face: h.face, pose: null };
  }
  const gone = clamp(h.gone + (ask ? -dt : dt) / HAUL.lets, 0, 1);
  if (!ask && gone >= 1) return none;
  const held = h.held + dt;
  // A beat's pull begins once she is up with it.
  const up = held >= HAUL.stoop + HAUL.rise * 0.6;
  const pull = ask && ask.pulls !== h.now.pulls ? 0 : up ? h.pull + dt : 0;
  const next: Hauling = { ...h, now: ask ?? h.now, held, pull, gone };
  return { next, velocity: { x: 0, z: 0 }, face: h.face, pose: haulPose(next) };
}

/** How strong the pull is now, from 0, as she only leans on it, to 1. With all her strength she never quite eases off. */
export function strain({ pull, now }: Hauling): number {
  const { to, holds, off } = HAUL.pull;
  const first = ease(pull, 0, to) * (1 - ease(pull, to + holds, to + holds + off));
  if (!now.hard) return first;
  // Again and again, a little faster than she could for long.
  const after = pull - to - holds;
  return Math.max(first, after > 0 ? 0.62 + 0.38 * Math.sin((TURN * after) / 0.95) : 0);
}

/** How she stands with it in her hands: down to where it lies, up again with it, and back with all her weight at each pull. */
export function haulPose(h: Hauling): WorkPose {
  const held = h.held ?? 0;
  const { leans, pulls, hard, feet, apart, after } = HAUL;
  const most = h.now.hard ? hard : pulls;
  const pull = strain(h);
  const up = ease(held, HAUL.stoop, HAUL.stoop + HAUL.rise);
  // Down to it: it lies before her feet.
  const lies = { y: 0.17, z: sized(0.42) };
  const wristsAt = (y: number, z: number) => ({ l: { x: sized(apart), y, z: z + sized(after) }, r: { x: -sized(apart), y, z: z - sized(after) } });
  const low = stoopFor(wristsAt(lies.y, lies.z));
  const down = ease(held, 0, HAUL.stoop);
  // A tremble in her arms as she pulls.
  const shakes = 0.012 * pull * Math.sin(TURN * 6.5 * h.pull);
  const back = {
    down: sized(mix(leans.down, most.down, pull)),
    back: sized(mix(leans.back, most.back, pull)),
    lean: mix(leans.lean, most.lean, pull) + shakes,
  };
  const stance = { down: mix(low.down * down, back.down, up), back: mix(low.back * down, back.back, up), lean: mix(low.lean * down, back.lean, up) };
  // Her arms are straight between her shoulders and it: it comes up and back with her.
  const [sz, sy] = shouldersAt(stance.down, stance.back, stance.lean);
  const to = { y: mix(lies.y, sized(HAUL.high) - 0.1 * pull * body.scale, up), z: mix(lies.z, sz + sized(0.42), up) };
  const [dy, dz] = [to.y - sy, to.z - sz];
  const long = Math.min(sized(0.44), Math.hypot(dy, dz)) / Math.hypot(dy, dz);
  const { l, r } = wristsAt(sy + dy * long, sz + dz * long);
  // Her fingers go under it and close over it from both sides.
  const hand = (s: 1 | -1, wrist: Vec3): WorkHand => ({ wrist, along: { x: -s * 0.35, y: mix(-0.72, -0.2, up), z: 0.8 }, across: { x: s * 0.8, y: -0.25, z: 0.35 } });
  const foot = (s: 1 | -1, z: number) => ({ at: { x: s * sized(feet.side), y: sized(feet.ankle), z: sized(z) }, toes: 0 });
  return {
    weight: ease(held, 0, HAUL.stoop * 0.8) * (1 - ease(h.gone, 0, 1)),
    ...stance,
    roll: 0.05 * pull * Math.sin(TURN * 1.05 * h.pull),
    heels: 0,
    shrug: 0,
    feet: { l: foot(1, feet.ahead * (0.4 + 0.6 * up)), r: foot(-1, -feet.behind * up) },
    hands: { l: hand(1, l), r: hand(-1, r) },
    tool: null,
  };
}

/** Where in the level she has hold of it, as the middle between her palms, and how far it has come up with her hands, from 0 to 1. */
export interface Hold extends Vec3 {
  share: number;
}

/** That for `pose`, she standing at `feet` and facing `yaw`, in radians. */
export function holdAt(pose: WorkPose, h: Hauling, feet: Vec3, yaw: number): Hold {
  const { l, r } = pose.hands;
  const [x, y, z] = [(l.wrist.x + r.wrist.x) / 2, (l.wrist.y + r.wrist.y) / 2 - 0.02, (l.wrist.z + r.wrist.z) / 2 + sized(0.05)];
  const [ahead, across] = [{ x: Math.sin(yaw), z: Math.cos(yaw) }, { x: Math.cos(yaw), z: -Math.sin(yaw) }];
  return { x: feet.x + across.x * x + ahead.x * z, y: feet.y + y, z: feet.z + across.z * x + ahead.z * z, share: ease(h.held ?? 0, HAUL.stoop * 0.8, HAUL.stoop + 0.15) * (1 - ease(h.gone, 0, 0.7)) };
}

// Being caught.

/** How one that has caught her carries her off, as trial values: shares of the time it is given, metres and turns. */
export const TAKE = Object.freeze({
  /** From when to when it winds round her, lifts her, and drags her to its root. */
  winds: [0, 0.42],
  lifts: [0.3, 0.5],
  drags: [0.48, 0.93],
  /** How many times it goes round her, from how high above her feet to how high, as shares of her height, and how far from her middle beyond her body and its own. */
  turns: 2.6,
  round: [0.12, 0.62],
  clear: -0.045,
  /** How high it lifts her, and how near its root it brings her. */
  lift: 0.34,
  near: 0.36,
  /** How wide its coils are, as a share of how wide it is where it lies. */
  thin: 0.72,
} as const);

/** Elli in the coils: how far on it is, from 0 to 1, how long, where she stood as it caught her, and which side of her it came from, 1 or -1. */
export interface Taken {
  sweep: Id;
  u: number;
  seconds: number;
  from: Vec3;
  side: 1 | -1;
}

/** What a beat has take her, and how long the moment gives it: from that beat to the moment's end. */
export function takenIn(module: LevelModule, staging: Staging): { sweep: Id; seconds: number } | null {
  const beats = module.moments?.find((m) => m.id === staging.moment)?.beats ?? [];
  const first = beats.findIndex((b) => b.elli?.taken !== undefined);
  if (first < 0 || first > staging.beat) return null;
  return { sweep: beats[first]!.elli!.taken!, seconds: beats.slice(first).reduce((sum, b) => sum + b.seconds, 0) };
}

/** The way out from the root to where it caught her, a unit direction on the ground, and how far that is. */
function outTo(def: SweepDef, from: Flat): Flat & { d: number } {
  const [x, z] = [from.x - def.root.x, from.z - def.root.z];
  const d = Math.hypot(x, z) || 1;
  return { x: x / d, z: z / d, d };
}

/** Where her feet are, and the way she faces, in radians: away from the hole that she is dragged into, backwards. */
export function takenPlace(def: SweepDef, t: Taken): { feet: Vec3; yaw: number } {
  const out = outTo(def, t.from);
  const lifted = ease(t.u, ...TAKE.lifts);
  const pulled = clamp((t.u - TAKE.drags[0]) / (TAKE.drags[1] - TAKE.drags[0]), 0, 1);
  // It gives a jerk, and another, and then she goes.
  const gone = clamp(0.1 * ease(pulled, 0, 0.16) + 0.14 * ease(pulled, 0.26, 0.42) + 0.76 * ease(pulled, 0.46, 1) ** 1.3, 0, 1);
  const r = mix(out.d, Math.min(out.d, TAKE.near), gone);
  const sways = 0.05 * lifted * (1 - gone);
  const swing = Math.sin(TURN * 0.9 * t.u * t.seconds);
  return {
    feet: { x: def.root.x + out.x * r + out.z * sways * swing, y: t.from.y + TAKE.lift * lifted * (1 + 0.12 * swing) * (1 - 0.45 * gone), z: def.root.z + out.z * r - out.x * sways * swing },
    yaw: Math.atan2(out.x, out.z) + 0.25 * swing * lifted * (1 - gone),
  };
}

/** How she is in it: bent back over the coils, her arms out for something to hold, her legs kicking once they are off the ground. */
export function takenPose(t: Taken): WorkPose {
  const s = t.u * t.seconds;
  const bound = ease(t.u, 0.02, 0.2);
  const lifted = ease(t.u, ...TAKE.lifts);
  const pulled = ease(t.u, ...TAKE.drags);
  const lean = mix(0.12 * Math.sin(TURN * 1.3 * s), 0.42, pulled) - 0.12 * lifted * (1 - pulled);
  const [sz, sy] = shouldersAt(0, 0, lean);
  // Out and up, and then reaching back for the room as it takes her out of it.
  const hand = (side: 1 | -1): WorkHand => {
    const beat = Math.sin(TURN * (1.55 * s + (side === 1 ? 0 : 0.42)));
    const up = mix(0.2 + 0.14 * beat, 0.05 + 0.05 * beat, pulled);
    const ahead = mix(0.16 + 0.08 * beat, 0.4, pulled);
    const wide = mix(0.34 + 0.05 * beat, 0.16, pulled);
    return { wrist: { x: side * sized(wide), y: sy + sized(up), z: sz + sized(ahead) }, along: { x: side * mix(0.6, 0.15, pulled), y: mix(0.7, 0.2, pulled), z: mix(0.45, 1, pulled) }, across: { x: side * 0.5, y: 0, z: -0.8 }, curl: 0.18 };
  };
  const foot = (side: 1 | -1) => {
    const kick = Math.sin(TURN * (1.7 * s + (side === 1 ? 0 : 0.5)));
    return { at: { x: side * sized(0.09), y: sized(0.068 + lifted * (0.05 + 0.1 * Math.max(0, kick))), z: sized(lifted * (0.1 * kick + 0.14 * pulled)) }, toes: 0.75 * lifted };
  };
  return { weight: bound, down: 0, back: 0, lean, roll: 0.1 * lifted * Math.sin(TURN * 0.9 * s), heels: 0, shrug: sized(0.03) * lifted, feet: { l: foot(1), r: foot(-1) }, hands: { l: hand(1), r: hand(-1) }, tool: null };
}

/** Where in the level what she carries is as it takes her: in her right hand, which never lets go of it. */
export function inTakenHand(pose: WorkPose, feet: Vec3, yaw: number): Vec3 {
  const { wrist, along } = pose.hands.r;
  const [x, y, z] = [wrist.x + along.x * sized(0.08), wrist.y + along.y * sized(0.08), wrist.z + along.z * sized(0.08)];
  return { x: feet.x + Math.cos(yaw) * x + Math.sin(yaw) * z, y: feet.y + y, z: feet.z - Math.sin(yaw) * x + Math.cos(yaw) * z };
}

/** A point of the spine of one that is taking her, and how wide it is there, as a share of its own width. */
export interface Coil extends Vec3 {
  share: number;
}

/**
 * The spine of `def` as it takes her, `k` of the way from its root to its tip: straight from its hole to
 * her side, round and round her up to her chest, and what isn't wound yet lashing round after it. It
 * gives as much as it needs to reach her and go round her: a tongue has no one length.
 * `low` is how high its middle is as it lies on the ground, and `hole` as it comes out.
 */
export function coilAt(def: SweepDef, t: Taken, k: number, low: number, hole: number): Coil {
  const { feet } = takenPlace(def, t);
  const out = outTo(def, t.from);
  const thick = def.thick?.tip ?? 0.17;
  const round = body.radius + (thick * TAKE.thin) / 2 + TAKE.clear;
  const wound = TAKE.turns * ease(t.u, ...TAKE.winds);
  const d = Math.hypot(feet.x - def.root.x, feet.z - def.root.z);
  const whole = Math.max(def.length + 0.3, out.d + TURN * round * TAKE.turns + 0.25);
  // What it has let out as it wound is taken back as it draws her in.
  const s = k * (whole - (out.d - d));
  const [y0, y1] = [mix(low - t.from.y, TAKE.round[0] * body.height, ease(t.u, 0.04, 0.24)), TAKE.round[1] * body.height];
  const side = { x: out.z * t.side, z: -out.x * t.side };
  const at = (along: number, aside: number, y: number): Vec3 => ({ x: feet.x + out.x * along + side.x * aside, y, z: feet.z + out.z * along + side.z * aside });
  if (s <= d) {
    // Off the ground between its hole and her as it lifts her, and hanging a little until it pulls.
    const u = s / Math.max(d, 1e-3);
    const from = { x: def.root.x, y: hole, z: def.root.z };
    const to = at(0, round, feet.y + y0);
    const lifted = ease(t.u, ...TAKE.lifts);
    const lies = mix(hole, low, ease(u, 0, 0.35));
    const taut = mix(from.y, to.y, u) - 0.1 * Math.sin(Math.PI * u) * (1 - ease(t.u, ...TAKE.drags));
    const loose = 0.13 * Math.sin(TURN * (1.2 * u - 1.6 * t.u * t.seconds)) * Math.sin(Math.PI * u) * (1 - ease(t.u, 0.3, 0.6));
    return { x: mix(from.x, to.x, u) + side.x * loose, y: mix(mix(lies, to.y, ease(u, 0.6, 1)), taut, lifted), z: mix(from.z, to.z, u) + side.z * loose, share: mix(1, TAKE.thin, ease(u, 0.55, 1)) };
  }
  const goes = (s - d) / round;
  const last = Math.min(goes, TURN * wound);
  // As it is wound, from its far side round behind her and up. It presses closer where it is wound twice.
  // No two turns lie alike: each is tilted another way, and some lie on the one below.
  const y = feet.y + mix(y0, y1, last / (TURN * TAKE.turns)) + Math.min(1, last / 2) * (0.045 * Math.sin(last + 0.7) + 0.03 * Math.sin(0.62 * last + 2));
  const hugs = round * (1 + 0.09 * Math.sin(1.4 * last + 0.4) + 0.05 * Math.sin(2.3 * last) + 0.03 * Math.sin(TURN * 1.1 * t.u * t.seconds + last));
  const p = at(hugs * Math.sin(last), hugs * Math.cos(last), y);
  const free = (goes - last) * round;
  if (free <= 0) return { ...p, share: TAKE.thin };
  // The rest of it flies round after it, straight out from where it leaves her, its end behind.
  const way = last - 0.5 * Math.min(1, free) * (1 - ease(t.u, TAKE.winds[1] - 0.06, TAKE.winds[1]));
  const fly = at(hugs * Math.sin(last) + free * Math.cos(way), hugs * Math.cos(last) - free * Math.sin(way), y);
  const flicks = 0.06 * Math.sin(TURN * (2.2 * t.u * t.seconds - free)) * Math.min(1, free * 3);
  return { x: fly.x, y: Math.max(low, mix(y - 0.25 * free * free, y + free * 0.3, ease(t.u, 0.3, 0.45))) + flicks, z: fly.z, share: mix(TAKE.thin, 0.85, Math.min(1, free)) };
}
