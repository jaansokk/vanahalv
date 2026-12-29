// Sitting down in a staged moment (./contract.ts `SeatDef`): how Elli comes to stand before a seat,
// how she gets up onto it and is posed on it, and where a companion's figure is as it sits beside her.
// Only how they are drawn: she stands before the seat, and they where they walked to, for everything
// else, so nothing is left over once it ends. Her pose is one of ../workPose.ts's, a stand-in posed
// by code until a clip replaces it. Pure, so it can be tested. See ./README.md, Staged moments.

import { body, paced, sized, type Flat, type Vec3 } from "../traversal/body";
import { BODY, type Post } from "./bodies";
import type { LevelModule, LevelState, SeatDef } from "./contract";
import { STEP_SPEED } from "./gesture";
import { groundOf, wayRound } from "./ground";
import type { WorkHand, WorkPose } from "./work";

/** Trial values. Lengths are the grown Elli's, `sized` for Elli, and times are in seconds. */
export const SIT = Object.freeze({
  /** How far before the seat's edge she stands to sit down, clear of it, and how far behind it her hip joints then are. */
  before: 0.35,
  deep: 0.19,
  /** How high a seat she can sit down on, in metres. */
  high: [0.15, 0.6],
  /** How near its seat a companion must stand, and how far the seat's height may be from what it sits down on. */
  near: 1,
  slack: 0.05,
  /** How long she takes to sit down, or to get up, and how long she walks at most before she sits down from where she is. */
  s: 1.1,
  walk: 6,
  /** How much further she walks to keep clear of others. */
  about: 1,
  /** How high her hip joints are over what she sits on, and how far her calves hang ahead of straight down, in radians. */
  over: 0.085,
  hang: 0.16,
  /** How far she leans ahead once she sits, and as she goes down, and how far her toes hang down, in radians. */
  lean: 0.08,
  bow: 0.4,
  toes: 0.35,
  /** How fast a companion steps from where it stands to its place on a seat, in metres a second, and how nearly it faces the way it will sit before it does, in degrees. */
  step: 0.7,
  turned: 20,
  /** Her hands on her lap: how far over her hip joints and ahead of them her wrists are, and how far to each side. */
  lap: { up: 0.155, ahead: 0.22, side: 0.1 },
} as const);

/**
 * Her legs as she stands, as ../workPose.ts bends them: how high her hip joints are and how far
 * behind her place, how long each part of a leg is, and how high her ankles are. The grown Elli's in
 * the code's way of writing, `sized` to what Elli's own body measures.
 */
const LEGS = { hips: 0.807, behind: 0.081, thigh: 0.346, calf: 0.394, ankle: 0.068, side: 0.105 } as const;

const DEG = Math.PI / 180;
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const ease = (u: number) => {
  const v = clamp(u, 0, 1);
  return v * v * (3 - 2 * v);
};

/** The way someone on `seat` faces, a unit direction on the ground. */
export const seatAhead = ({ yaw }: SeatDef): Flat => ({ x: Math.sin(yaw * DEG), z: Math.cos(yaw * DEG) });

/** Where Elli stands before `seat`. */
export function beforeSeat(seat: SeatDef): Flat {
  const ahead = seatAhead(seat);
  return { x: seat.x + ahead.x * sized(SIT.before), z: seat.z + ahead.z * sized(SIT.before) };
}

/**
 * The corners Elli walks round, from `feet`, on her way to stand before `seat`, clear of what stands
 * still: from behind a bench, round its end. And clear of `others`, unless that is a long way about:
 * then she goes close by them. None where there is no way to find.
 */
export function wayToSeat(module: LevelModule, state: LevelState, feet: Vec3, seat: SeatDef, others: readonly Post[]): readonly Flat[] {
  const ground = groundOf(module, state, body.height);
  // Nothing fits between a table and a stool pulled up to it: then she comes to the stool's side.
  const way = (clear: (p: Vec3) => boolean) => wayRound(ground, feet, beforeSeat(seat), clear, 0.5) ?? wayRound(ground, feet, beforeSeat(seat), clear, 0.85) ?? [];
  const long = (corners: readonly Flat[]) => corners.reduce((sum, p, i) => sum + Math.hypot(p.x - (corners[i - 1] ?? feet).x, p.z - (corners[i - 1] ?? feet).z), 0);
  const straight = way(() => true);
  const about = way((p) => !others.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + body.radius + BODY.ground));
  return about.length > 0 && long(about) < long(straight) + SIT.about ? about : straight;
}

/** Elli on her way to a seat, down on it, or up from it again. */
export interface Sitting {
  seat: SeatDef;
  /** The corners still before her on the way there. */
  way: readonly Flat[];
  /** How long she has walked, and then where she began to sit down, null until she does. */
  walked: number;
  from: Vec3 | null;
  /** How long she has been sitting down, up to `SIT.s`, and back to 0 as she gets up. */
  t: number;
}

/** What `stepSitting` has her do in a frame: walk on, or stay at `place` and be `down` of the way, from 0 to 1, onto the seat. */
export interface SitStep {
  next: Sitting | null;
  velocity: Flat | null;
  place: Vec3 | null;
  face: Flat | null;
  down: number;
}

/**
 * One frame of sitting down on `seat`, or of getting up where it is null, with her feet at `feet`
 * and facing `yaw`, in radians. She walks round the corners of `way` to before the seat, turns her
 * back to it and sits down. One that something keeps from it sits down from where she is in the end.
 */
export function stepSitting(now: Sitting | null, seat: SeatDef | null, feet: Vec3, yaw: number, dt: number, way: readonly Flat[] = []): SitStep {
  const s = now ?? (seat && { seat, way, walked: 0, from: null, t: 0 });
  if (!s) return { next: null, velocity: null, place: null, face: null, down: 0 };
  const ahead = seatAhead(s.seat);
  const spot = beforeSeat(s.seat);
  const stays = s.seat === seat;
  if (!s.from) {
    if (!stays) return { next: null, velocity: null, place: null, face: null, down: 0 };
    const left = s.way.length > 0 && Math.hypot(s.way[0]!.x - feet.x, s.way[0]!.z - feet.z) < 0.15 ? s.way.slice(1) : s.way;
    const to = left[0] ?? spot;
    const [dx, dz] = [to.x - feet.x, to.z - feet.z];
    const d = Math.hypot(dx, dz);
    const walked = s.walked + dt;
    if ((left.length > 0 || d >= 0.03) && walked < SIT.walk) {
      const speed = Math.min(paced(STEP_SPEED), d / Math.max(dt, 1e-3));
      return { next: { ...s, way: left, walked }, velocity: { x: (dx / d) * speed, z: (dz / d) * speed }, place: null, face: null, down: 0 };
    }
    const off = Math.atan2(ahead.x, ahead.z) - yaw;
    const turned = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.25 || walked >= SIT.walk;
    return { next: { ...s, walked, from: turned ? { ...feet } : null }, velocity: { x: 0, z: 0 }, place: null, face: ahead, down: 0 };
  }
  const t = clamp(s.t + (stays ? dt : -dt), 0, SIT.s);
  const down = ease(t / SIT.s);
  const { from } = s;
  const place = stays ? { x: from.x + (spot.x - from.x) * down, y: from.y, z: from.z + (spot.z - from.z) * down } : { ...feet };
  return { next: stays || t > 0 ? { ...s, t } : null, velocity: { x: 0, z: 0 }, place, face: ahead, down };
}

/** What takes her and her seat along doesn't wait until she has got to it: from `feet` on, where she was as it set off, she sits down onto it. */
export const takenAlong = (now: Sitting | null, feet: Vec3): Sitting | null => (now && !now.from ? { ...now, way: [], from: { ...feet } } : now);

/**
 * How she is on `seat`, `down` of the way onto it, standing before it on ground `floor` high: her hips
 * over it, her thighs level, her calves hanging, or her feet on the ground where they reach it, her
 * back upright and her hands on her lap.
 */
export function seatedAt(seat: SeatDef, floor: number, down: number): WorkPose {
  const hips = { y: seat.y - floor + sized(SIT.over), z: -sized(SIT.before + SIT.deep) };
  const knee = hips.z + sized(LEGS.thigh);
  const calf = sized(LEGS.calf);
  const drop = Math.min(calf * Math.cos(SIT.hang), Math.max(0, hips.y - sized(LEGS.ankle)));
  const hangs = hips.y - drop - sized(LEGS.ankle) > 0.02;
  const ankle = { y: hips.y - drop, z: knee + Math.sqrt(calf * calf - drop * drop) * 0.98 };
  // One foot a little before the other, as nobody sits quite even.
  const foot = (side: 1 | -1) => ({ at: { x: side * sized(LEGS.side), y: ankle.y, z: ankle.z + (hangs ? side * sized(0.03) : 0) }, toes: hangs ? SIT.toes : 0 });
  const { up, ahead, side } = SIT.lap;
  const hand = (s: 1 | -1): WorkHand => ({ wrist: { x: s * sized(side), y: hips.y + sized(up), z: hips.z + sized(ahead) }, along: { x: -s * 0.35, y: -0.2, z: 1 }, across: { x: s, y: 0, z: 0.35 }, curl: 0.12 });
  return {
    weight: down,
    down: sized(LEGS.hips) - hips.y,
    back: -hips.z - sized(LEGS.behind),
    // She bows as she goes down, and comes up straight.
    lean: SIT.lean + SIT.bow * Math.sin(Math.PI * down) ** 2,
    roll: 0,
    heels: 0,
    shrug: 0,
    feet: { l: foot(1), r: foot(-1) },
    hands: { l: hand(1), r: hand(-1) },
    tool: null,
  };
}

/** How far before a seat's edge a made person's place is as they sit on it, for each metre of their height: their hips are that far over it (../figures/moves.ts `sitting`). */
const PLACE_AHEAD = 0.1;

/** A companion's figure as it goes to sit: how far it is drawn from where the companion stands, how fast it steps there now, and whether it sits. */
export interface Seated {
  off: Vec3;
  speed: number;
  sits: boolean;
}
export const UPRIGHT: Seated = Object.freeze({ off: Object.freeze({ x: 0, y: 0, z: 0 }), speed: 0, sits: false });

/**
 * A companion's figure `dt` seconds on, `height` metres tall, for a person who sits down on something
 * `high` metres high. Once the companion stands where it walked to, its figure steps to its place on
 * its seat, turns its back to it and sits down. With no seat any more it gets up and steps back.
 */
export function stepSeated(now: Seated, w: Vec3 & { yaw: number; sit?: SeatDef; walk?: unknown }, height: number, high: number, dt: number): Seated {
  const seat = w.walk ? undefined : w.sit;
  if (!seat && now === UPRIGHT) return now;
  const ahead = seat && seatAhead(seat);
  const to = seat && ahead ? { x: seat.x + ahead.x * PLACE_AHEAD * height - w.x, y: seat.y - high - w.y, z: seat.z + ahead.z * PLACE_AHEAD * height - w.z } : UPRIGHT.off;
  const d = { x: to.x - now.off.x, y: to.y - now.off.y, z: to.z - now.off.z };
  const far = Math.hypot(d.x, d.z);
  const share = far < 1e-4 ? 1 : Math.min(1, (SIT.step * dt) / far);
  const off = { x: now.off.x + d.x * share, y: now.off.y + d.y * share, z: now.off.z + d.z * share };
  if (!seat && share === 1) return UPRIGHT;
  const turned = seat !== undefined && Math.abs(((seat.yaw - w.yaw + 540) % 360) - 180) < SIT.turned;
  return { off, speed: far < 1e-4 ? 0 : (far * share) / dt, sits: turned && share === 1 };
}
