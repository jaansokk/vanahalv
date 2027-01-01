// Sitting down in a staged moment (./contract.ts `SeatDef`): how Elli comes to stand before a seat,
// how she gets up onto it and is posed on it, and where a companion's figure is as it sits beside her.
// Only how they are drawn: she stands before the seat, and they where they walked to, for everything
// else, so nothing is left over once it ends. Only one that stays seated in play is on its seat for
// everybody (./companions.ts `bodyAt`). Her pose is one of ../workPose.ts's, a stand-in posed
// by code until a clip replaces it. Pure, so it can be tested. See ./README.md, Staged moments.

import { body, paced, sized, type Flat, type Vec3 } from "../traversal/body";
import { groundBelow } from "../traversal/terrain";
import { BODY, elliParts, heights, nearest, type Post } from "./bodies";
import type { LevelModule, LevelState, SeatDef, WorldState } from "./contract";
import { STEP_SPEED } from "./gesture";
import { groundOf, wayRound } from "./ground";
import type { Staging } from "./moments";
import { worldTerrain } from "./reach";
import { PALM, inArmsReach, shouldersAt, toMouth, type WorkHand, type WorkPose } from "./work";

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
  /** How far to the side of a seat she steps once she is up, at least and at most, how long she takes over it at most, and how much room she needs there. */
  aside: [0.4, 1.1],
  asideS: 1.5,
  asideRoom: 0.12,
  /** How far before where she stands up there has to be room for her, or she steps aside. */
  on: 0.35,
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
export const seatAhead = ({ yaw }: Pick<SeatDef, "yaw">): Flat => ({ x: Math.sin(yaw * DEG), z: Math.cos(yaw * DEG) });

/** Where Elli stands before `seat`. */
export function beforeSeat(seat: SeatDef): Flat {
  const ahead = seatAhead(seat);
  return { x: seat.x + ahead.x * sized(SIT.before), z: seat.z + ahead.z * sized(SIT.before) };
}

/** How high above her feet what is under her can be without her stepping up on it, and how far she keeps from what is higher. */
const [STEPS_UP, CLEAR_OF] = [0.1, 0.05];

/**
 * The corners Elli walks round, from `feet`, on her way to stand at `spot`, clear of what stands
 * still. And clear of `others`, unless that is a long way about: then she goes close by them. None
 * where there is no way to find. With `round` she goes round what she could step up on too, as what she
 * goes to lift.
 */
export function wayTo(module: LevelModule, state: LevelState, feet: Vec3, spot: Flat, others: readonly Post[], round = false): readonly Flat[] {
  const ground = groundOf(module, state, body.height);
  // What she could step up on is ground to that, so here it is in her way instead.
  const low = round ? worldTerrain(module, state.world).solids.filter((o) => heights(o)[1] > feet.y + STEPS_UP) : [];
  const clear = (p: Vec3) => low.every((o) => nearest(elliParts({ ...p, y: feet.y }), o) > CLEAR_OF);
  // Nothing fits between a table and a stool pulled up to it: then she comes to the stool's side.
  const way = (free: (p: Vec3) => boolean) => {
    const passes = (p: Vec3) => clear(p) && free(p);
    return wayRound(ground, feet, spot, passes, 0.5) ?? wayRound(ground, feet, spot, passes, 0.85) ?? [];
  };
  const long = (corners: readonly Flat[]) => corners.reduce((sum, p, i) => sum + Math.hypot(p.x - (corners[i - 1] ?? feet).x, p.z - (corners[i - 1] ?? feet).z), 0);
  const straight = way(() => true);
  const about = way((p) => !others.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + body.radius + BODY.ground));
  return about.length > 0 && long(about) < long(straight) + SIT.about ? about : straight;
}

/** Those corners on her way to stand before `seat`: from behind a bench, round its end. */
export const wayToSeat = (module: LevelModule, state: LevelState, feet: Vec3, seat: SeatDef, others: readonly Post[]): readonly Flat[] => wayTo(module, state, feet, beforeSeat(seat), others);

/**
 * The corners of her way out once she has got up from `seat`: to the nearer side of it, in line with its
 * edge. None where there is no room, nor where there is open ground before the seat.
 */
export function wayBeside(module: LevelModule, state: LevelState, seat: SeatDef, floor: number, others: readonly Post[]): readonly Flat[] {
  const ground = groundOf(module, state, body.height);
  const [ahead, spot] = [seatAhead(seat), beforeSeat(seat)];
  const feet = { ...spot, y: floor };
  // With open ground a step before it she walks on as she likes.
  if (ground.room(spot.x + ahead.x * SIT.on, spot.z + ahead.z * SIT.on, floor) !== null) return [];
  for (let d = SIT.aside[0] as number; d <= SIT.aside[1]; d += 0.05) for (const side of [1, -1]) {
    const p = { x: seat.x + side * ahead.z * d, z: seat.z - side * ahead.x * d };
    const y = ground.room(p.x, p.z, floor);
    if (y === null || ground.gap(p.x, p.z, y) < SIT.asideRoom || others.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + body.radius + BODY.gap)) continue;
    const way = wayTo(module, state, feet, p, others);
    return way.length > 0 ? way : [p];
  }
  return [];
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
  /** Up again, for how long she has walked out from before the seat. */
  out?: number;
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
 * back to it and sits down. One that something keeps from it sits down from where she is in the end. Up
 * again, she walks on round the corners of `out`, out from between the seat and its table.
 */
export function stepSitting(now: Sitting | null, seat: SeatDef | null, feet: Vec3, yaw: number, dt: number, way: readonly Flat[] = [], out: readonly Flat[] = []): SitStep {
  const s = (now?.out !== undefined && seat ? null : now) ?? (seat && { seat, way, walked: 0, from: null, t: 0 });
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
  if (s.out !== undefined) {
    const left = s.way.length > 0 && Math.hypot(s.way[0]!.x - feet.x, s.way[0]!.z - feet.z) < 0.05 ? s.way.slice(1) : s.way;
    if (left.length === 0 || out.length === 0 || s.out >= SIT.asideS) return { next: null, velocity: null, place: null, face: null, down: 0 };
    const [dx, dz] = [left[0]!.x - feet.x, left[0]!.z - feet.z];
    const d = Math.hypot(dx, dz);
    const speed = Math.min(paced(STEP_SPEED), d / Math.max(dt, 1e-3));
    return { next: { ...s, way: left, out: s.out + dt }, velocity: { x: (dx / d) * speed, z: (dz / d) * speed }, place: null, face: null, down: 0 };
  }
  const t = clamp(s.t + (stays ? dt : -dt), 0, SIT.s);
  const down = ease(t / SIT.s);
  const { from } = s;
  const place = stays ? { x: from.x + (spot.x - from.x) * down, y: from.y, z: from.z + (spot.z - from.z) * down } : { ...feet };
  const up = out.length > 0 ? { ...s, t, way: out, out: 0 } : null;
  return { next: stays || t > 0 ? { ...s, t } : up, velocity: { x: 0, z: 0 }, place, face: ahead, down };
}

/** What takes her and her seat along doesn't wait until she has got to it: from `feet` on, where she was as it set off, she sits down onto it. */
export const takenAlong = (now: Sitting | null, feet: Vec3): Sitting | null => (now && !now.from ? { ...now, way: [], from: { ...feet } } : now);

/**
 * Eating at a table as she sits (./contract.ts `BeatDef.elli`), as trial values. Lengths over the table are
 * in metres, as it is, and others the grown Elli's, `sized`; times are in seconds and angles in radians.
 */
export const EATS = Object.freeze({
  /** How long one hand takes from her lap to the table, to her mouth and back, the other half of that after it, and how long she takes to begin and to stop. */
  round: 3.2,
  eases: 0.5,
  /** How long that round is with a basket on her left arm, when only her right hand eats. */
  alone: 2.7,
  /** Where a table is looked for before a seat: how far from its edge, and how high over it its top is. */
  far: 0.8,
  high: [0.15, 0.5],
  /** Where one is taken to be with none there: before her knees. */
  table: { edge: 0.16, over: 0.33 },
  /** How far onto the table her palm goes, how high over it her wrist is, and how far to her side. */
  onto: 0.05,
  over: 0.06,
  side: 0.17,
  /** How far she leans at least and at most as she takes something, and how far ahead on the seat she comes for a table she can't reach from where she sat. */
  lean: [0.2, 0.62],
  perch: 0.19,
} as const);

/** Whether the beat the moment is in has Elli eat. */
export const eatsIn = (module: LevelModule, { moment, beat }: Staging): boolean => module.moments?.find((m) => m.id === moment)?.beats[beat]?.elli?.eats === true;

/** The table that someone on `seat` eats from: the point of its near edge straight ahead of them, at its top, or null without one. */
export function tableBefore(module: LevelModule, world: WorldState, seat: SeatDef): Vec3 | null {
  const [terrain, ahead] = [worldTerrain(module, world), seatAhead(seat)];
  for (let d = 0.02; d <= EATS.far; d += 0.01) {
    const [x, z] = [seat.x + ahead.x * d, seat.z + ahead.z * d];
    const y = groundBelow(terrain, x, z, seat.y + EATS.high[1]);
    if (y >= seat.y + EATS.high[0]) return { x, y, z };
  }
  return null;
}

/** How long she has been eating, and how far she is in it, from 0 to 1, as she begins and stops. */
export interface Eating {
  t: number;
  weight: number;
}

/** One frame of eating, or of stopping where `eats` no longer holds, null while she doesn't. */
export function stepEating(now: Eating | null, eats: boolean, dt: number): Eating | null {
  if (!now && !eats) return null;
  const weight = clamp((now?.weight ?? 0) + (eats ? dt : -dt) / EATS.eases, 0, 1);
  return eats || weight > 0 ? { t: (now?.t ?? 0) + dt, weight } : null;
}

/** How far one hand is with its round, `u` of the way through it: out over the table, at her mouth, closed on what it took, and she leaning ahead for it, bowed to it and chewing. */
function mouthful(u: number) {
  const between = (from: number, to: number) => ease((u - from) / (to - from));
  const nod = (from: number, to: number) => Math.sin(Math.PI * clamp((u - from) / (to - from), 0, 1)) ** 2;
  return {
    out: between(0, 0.2) * (1 - between(0.44, 0.52)),
    by: between(0.26, 0.42) * (1 - between(0.54, 0.7)),
    holds: between(0.18, 0.25) * (1 - between(0.6, 0.72)),
    leans: between(0.02, 0.2) * (1 - between(0.26, 0.42)),
    bows: between(0.32, 0.43) * (1 - between(0.54, 0.62)),
    chews: nod(0.62, 0.72) + nod(0.72, 0.82),
  };
}

const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const mixed = (a: Vec3, b: Vec3, u: number): Vec3 => ({ x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), z: mix(a.z, b.z, u) });

/**
 * How she eats, from `pose`, in which she only sits: with one hand and then the other she takes from
 * the table, whose edge is `edge` ahead of her place and whose top is `top` high, and brings it to her
 * mouth. Her hand comes up from her lap before the table's edge and goes out over it. With a basket on her
 * left arm only her right hand does.
 */
function eatingAt(pose: WorkPose, { t, weight }: Eating, table: { edge: number; top: number }): WorkPose {
  const w = ease(weight);
  const rounds = pose.bears ? { r: mouthful((t / EATS.alone) % 1), l: mouthful(0) } : { r: mouthful((t / EATS.round) % 1), l: mouthful((t / EATS.round + 0.5) % 1) };
  const wrist = { y: table.top + EATS.over, z: table.edge + EATS.onto - sized(PALM.out) };
  // As little as she must lean and come ahead for her hand to get there, and no more than she can.
  let [k, perch, lean] = [0, 0, EATS.lean[0] as number];
  const over = { x: sized(EATS.side), ...wrist };
  while (k < 1 && inArmsReach(over, shouldersAt(pose.down, pose.back - perch, lean), 1) !== over) {
    k = Math.min(1, k + 0.04);
    [perch, lean] = [sized(EATS.perch) * Math.min(1, k * 2), mix(EATS.lean[0], EATS.lean[1], k)];
  }
  const back = pose.back - perch * w;
  const { l, r } = rounds;
  const leans = mix(pose.lean, mix(SIT.lean, lean, l.leans + r.leans) + 0.06 * (l.bows + r.bows), w);
  const shoulders = shouldersAt(pose.down, back, leans);
  const hand = (s: 1 | -1, now: ReturnType<typeof mouthful>, lap: WorkHand): WorkHand => {
    const u = now.out * w;
    const lies = { ...lap.wrist, z: lap.wrist.z + perch * w };
    // No further than her arm goes, where the table is further than that.
    const there = inArmsReach({ ...over, x: s * over.x }, shoulders, s);
    const up = { x: s * sized(EATS.side + 0.05), y: table.top + EATS.over + 0.03, z: Math.min(lies.z, table.edge - sized(0.24)) };
    const at = mixed(mixed(lies, up, u), mixed(up, there, u), u);
    const raised = Math.sin(Math.PI * u);
    const along = mixed(lap.along, { x: -s * 0.15, y: -0.12, z: 1 }, u);
    return {
      wrist: at,
      along: { x: along.x - s * 0.5 * raised, y: along.y + 1.4 * raised, z: along.z },
      across: mixed(lap.across, { x: s, y: -0.15, z: 0.2 }, u),
      curl: mix(lap.curl ?? 1, mix(0.25, 0.62, now.holds), Math.max(u, now.by * w)),
      mouth: toMouth(s, now.by * w),
    };
  };
  return {
    ...pose,
    back,
    lean: leans,
    nod: w * (0.26 * (l.bows + r.bows) + 0.13 * (l.chews + r.chews) - 0.25 * lean * (l.leans + r.leans)),
    look: { x: 0, y: table.top, z: table.edge + 0.45 },
    hands: { l: hand(1, l, pose.hands.l), r: hand(-1, r, pose.hands.r) },
  };
}

/**
 * How she is on `seat`, `down` of the way onto it, standing before it on ground `floor` high: her hips
 * over it, her thighs level, her calves hanging, or her feet on the ground where they reach it, her
 * back upright and her hands on her lap, or `eating` from `table`. With a `basket` on her left arm it
 * hangs beside her.
 */
export function seatedAt(seat: SeatDef, floor: number, down: number, eating: Eating | null = null, table: Vec3 | null = null, basket = false): WorkPose {
  const pose: WorkPose = { ...sitsAt(seat, floor, down), ...(basket && { bears: { rests: 1 } }) };
  if (!eating) return pose;
  const ahead = seatAhead(seat);
  const edge = table ? (table.x - seat.x) * ahead.x + (table.z - seat.z) * ahead.z : EATS.table.edge;
  return eatingAt(pose, eating, { edge: edge - sized(SIT.before), top: (table?.y ?? seat.y + EATS.table.over) - floor });
}

function sitsAt(seat: SeatDef, floor: number, down: number): WorkPose {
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

/**
 * What a companion's figure does that is told to do `does`, or nothing: on its seat only what is done
 * on one (`seats`), else it just sits there, and on its feet, as on its way to the seat, nothing that
 * is done on one.
 */
export function doesSeated(sits: boolean, does: string | null, seats: (does: string) => boolean): string {
  const fits = does !== null && seats(does) === sits;
  return fits ? does : sits ? "sit" : "stand";
}

/** How far a companion `height` metres tall that stands at `w` is from its place on `seat`, over the floor. */
export function toSeat(seat: SeatDef, w: Flat, height: number): Flat {
  const ahead = seatAhead(seat);
  return { x: seat.x + ahead.x * PLACE_AHEAD * height - w.x, z: seat.z + ahead.z * PLACE_AHEAD * height - w.z };
}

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
 * its seat, turns its back to it and sits down. With no seat any more it gets up and steps back, and
 * goes nowhere until it is back (./companions.ts `Walker.seatward`). With no end to `dt` it is there at once.
 */
export function stepSeated(now: Seated, w: Vec3 & { yaw: number; sit?: SeatDef; walk?: unknown }, height: number, high: number, dt: number): Seated {
  const seat = w.walk ? undefined : w.sit;
  if (!seat && now === UPRIGHT) return now;
  const to = seat ? { ...toSeat(seat, w, height), y: seat.y - high - w.y } : UPRIGHT.off;
  const d = { x: to.x - now.off.x, y: to.y - now.off.y, z: to.z - now.off.z };
  const far = Math.hypot(d.x, d.z);
  const share = far < 1e-4 ? 1 : Math.min(1, (SIT.step * dt) / far);
  const off = { x: now.off.x + d.x * share, y: now.off.y + d.y * share, z: now.off.z + d.z * share };
  if (!seat && share === 1) return UPRIGHT;
  const turned = seat !== undefined && Math.abs(((seat.yaw - w.yaw + 540) % 360) - 180) < SIT.turned;
  return { off, speed: far < 1e-4 ? 0 : (far * share) / dt, sits: turned && share === 1 };
}
