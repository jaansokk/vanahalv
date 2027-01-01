// The prints that whoever walks on snow leaves: when a foot leaves one, where the ground takes it, and
// how many are kept. A figure whose feet are drawn on bones leaves them where those stand, and one
// without at each step of the way it has gone. They belong to the page: they stay while Elli is indoors
// and after a failure, and are never saved. Pure, so it can be tested. They are drawn by
// ../../world/LevelTracks.tsx. See ./README.md, Tracks.

import type { Flat, Vec3 } from "../traversal/body";
import { isOn } from "../traversal/ice";
import { groundBelow, type Terrain } from "../traversal/terrain";
import type { LevelModule } from "./contract";
import { LAND_KINDS } from "./landscape/contract";
import { landOf, outside, type Land } from "./landscape/land";
import { drawsIn } from "./landscape/mesh";

/** Trial values. Lengths that are shares are of the walker's height. */
export const TRACKS = {
  /** How many are kept: the oldest go first. */
  most: 3000,
  /** A print's length, a little larger than life, and its width as a share of that. */
  long: 0.2,
  wide: 0.44,
  /** An animal's, which is round. */
  paw: 0.09,
  /** The least share of snow a print needs, and how far something else may lie over the land there, in metres. */
  snow: 0.5,
  over: 0.015,
  /** A foot stands when it is this near the ground, and goes at less than this share of the walker's pace or, in metres a second, this. */
  low: 0.05,
  stands: 0.45,
  still: 0.12,
  /** It has swung, and may leave its next print, once it went faster than this share of the walker's pace, or came this many times as high. */
  swings: 1.15,
  lifts: 2,
  /** How far a foot has to be from its own last print for another, as a share of the print's length. */
  again: 0.7,
  /** Having gone this far without a print, a walker leaves one all the same, as where frames are few. */
  missed: 0.85,
  /** From one print to the next of a figure whose feet aren't known, and how far to each side they lie. */
  step: 0.42,
  side: 0.055,
  /** Further than this in one frame, in metres, nobody walked: they were put there. */
  put: 1,
  /** How many prints may lie on one spot, no further apart than this share of their length: the next takes the oldest's place, so that a trodden spot grows no darker. */
  heaped: 2,
  near: 0.45,
} as const;

/** One foot as it is drawn: its middle, how high its ball is over the ground the walker stands on, and the way it points, in radians, as a yaw. */
export interface Foot {
  x: number;
  z: number;
  up: number;
  yaw: number;
}

/** Somebody as they are now, with the left foot first. */
export interface Treading {
  at: Vec3;
  /** The way they face, in radians. */
  yaw: number;
  height: number;
  /** Whether they are there and go on their own feet, and not on what carries them. */
  walks: boolean;
  /** Whether they are on the ground, and whether they glide over ice. */
  ground: boolean;
  glides: boolean;
  /** Their feet, where they are drawn on bones. */
  feet: readonly [Foot, Foot] | null;
  /** An animal, whose prints are round. */
  paws: boolean;
}

/** A print as it is left: whose foot it is, 1 for the left and -1 for the right, 0 for a paw. */
export interface Print {
  x: number;
  z: number;
  yaw: number;
  long: number;
  side: -1 | 0 | 1;
}

/** What is remembered of a walker from one frame to the next. */
export interface Tread {
  at: Flat;
  ground: boolean;
  glides: boolean;
  /** How far they have gone since a print, and which foot's it was. */
  gone: number;
  side: 0 | 1;
  /** Where each foot was, and where it left its last print. */
  was: readonly [Flat, Flat] | null;
  left: readonly [Flat | null, Flat | null];
  /** Whether each foot has swung since: one that only drags leaves no second print. */
  swung: readonly [boolean, boolean];
}

const NONE = [null, null] as const;
const apart = (a: Flat, b: Flat) => Math.hypot(a.x - b.x, a.z - b.z);

/** A walker `dt` seconds on, telling `leave` of each print, or null of one who doesn't walk there. */
export function tread(t: Tread | null, now: Treading, dt: number, leave: (p: Print) => void): Tread | null {
  if (!now.walks || dt <= 0) return now.walks ? t : null;
  const { at, height, feet } = now;
  const was = feet && ([{ x: feet[0].x, z: feet[0].z }, { x: feet[1].x, z: feet[1].z }] as const);
  const moved = t ? apart(at, t.at) : Infinity;
  if (!t || moved > TRACKS.put) return { at: { x: at.x, z: at.z }, ground: now.ground, glides: now.glides, gone: 0, side: 0, was, left: NONE, swung: [true, true] };
  const long = height * (now.paws ? TRACKS.paw : TRACKS.long);
  const next = { at: { x: at.x, z: at.z }, ground: now.ground, glides: now.glides, gone: t.gone, side: t.side, was, left: [...t.left] as [Flat | null, Flat | null], swung: [...t.swung] as [boolean, boolean] };
  const print = (i: 0 | 1, x: number, z: number, yaw: number) => {
    leave({ x, z, yaw, long, side: now.paws ? 0 : i === 0 ? 1 : -1 });
    next.left[i] = { x, z };
    next.swung[i] = false;
    next.gone = 0;
    next.side = i;
  };
  // Her left, as a yaw turns it.
  const beside = (i: 0 | 1, ahead: number) => {
    const out = (i === 0 ? 1 : -1) * height * TRACKS.side;
    return [at.x + Math.cos(now.yaw) * out + Math.sin(now.yaw) * ahead, at.z - Math.sin(now.yaw) * out + Math.cos(now.yaw) * ahead] as const;
  };
  if (now.glides || !now.ground) {
    // The last push, from the foot that is still nearest the ground.
    if (t.ground && !now.ground && !t.glides && t.gone > 0.3 * long) {
      const i: 0 | 1 = feet ? (feet[0].up <= feet[1].up ? 0 : 1) : t.side === 0 ? 1 : 0;
      const last = t.left[i];
      const [x, z] = feet && t.was ? [t.was[i].x, t.was[i].z] : beside(i, 0);
      if (!last || apart(last, { x, z }) > TRACKS.again * long) print(i, x, z, feet?.[i].yaw ?? now.yaw);
    }
    return { ...next, gone: 0, left: NONE, swung: [true, true] };
  }
  if (t.glides || !t.ground) {
    // Back on her feet: both at once, one hardly ahead of the other.
    for (const i of [0, 1] as const) print(i, ...beside(i, (i === 0 ? 0.35 : 0) * long), now.yaw);
    return next;
  }
  next.gone += moved;
  if (!feet || !t.was) {
    if (next.gone >= height * TRACKS.step * (now.paws ? 0.6 : 1)) {
      const i = t.side === 0 ? 1 : 0;
      print(i, ...beside(i, 0), Math.atan2(at.x - t.at.x, at.z - t.at.z));
    }
    return next;
  }
  const most = Math.max(TRACKS.still, (moved / dt) * TRACKS.stands) * dt;
  for (const i of [0, 1] as const) {
    const foot = feet[i];
    if ((moved / dt > TRACKS.still && apart(foot, t.was[i]) > moved * TRACKS.swings) || foot.up > TRACKS.low * TRACKS.lifts * height) next.swung[i] = true;
    if (!next.swung[i]) continue;
    if (foot.up > TRACKS.low * height || apart(foot, t.was[i]) > most) continue;
    const last = next.left[i];
    if (!last || apart(foot, last) > TRACKS.again * long) print(i, foot.x, foot.z, foot.yaw);
  }
  if (next.gone > height * TRACKS.missed) {
    const i = next.side === 0 ? 1 : 0;
    print(i, ...beside(i, 0), now.yaw);
  }
  return next;
}

const SNOW = LAND_KINDS.indexOf("snow");

/** Whether the level keeps prints at all: it has snow, and doesn't turn them off. */
export function keepsTracks(module: LevelModule): boolean {
  const land = module.landscape && module.landscape.tracks !== false ? landOf(module) : null;
  return land !== null && drawsIn(land).snowy;
}

/** Whether the ground takes a print there from one whose feet are at height `y`: snow out of doors, with no ice, no boards and nothing else over it. */
export function takesPrint(module: LevelModule, land: Land, terrain: Terrain, p: Print, y: number): boolean {
  if (land.kinds(p.x, p.z)[SNOW]! < TRACKS.snow || land.gap(p.x, p.z)) return false;
  if (module.locations.some((l) => l.kind === "interior" && outside(l.area, p.x, p.z) === 0)) return false;
  if (module.buildings?.some((b) => outside(b.area, p.x, p.z) === 0)) return false;
  const walked = land.walked(p.x, p.z);
  if (walked === null || groundBelow(terrain, p.x, p.z, y + 0.3) - walked > TRACKS.over) return false;
  // Its toe and its heel too, so that none hangs over the edge of a sheet.
  return ![-0.5, 0, 0.5].some((k) => terrain.ice.some((i) => isOn(i, p.x + Math.sin(p.yaw) * p.long * k, p.z + Math.cos(p.yaw) * p.long * k)));
}

/** How many numbers a print has in a trail: its place, its yaw, its length, its foot, how deep it is, and how the ground rises there along x and z. */
export const PRINT = 9;

/** Every print kept, in a ring: `next` is where the next goes, over the oldest once it is full. */
export interface Trail {
  data: Float32Array;
  count: number;
  next: number;
}

export const newTrail = (most: number = TRACKS.most): Trail => ({ data: new Float32Array(most * PRINT), count: 0, next: 0 });

/** Keeps a print, and says in which place of the trail. */
export function keep(trail: Trail, land: Land, p: Print): number {
  const { data } = trail;
  const near = TRACKS.near * p.long;
  // Those there already, the oldest first.
  let heaped = 0;
  let oldest = -1;
  const from = trail.count * PRINT < data.length ? 0 : trail.next;
  for (let n = 0; n < trail.count; n++) {
    const i = (from + n) % trail.count;
    if (Math.abs(data[i * PRINT]! - p.x) > near || Math.abs(data[i * PRINT + 2]! - p.z) > near) continue;
    if (oldest < 0) oldest = i;
    heaped++;
  }
  let at = oldest;
  if (heaped < TRACKS.heaped) {
    at = trail.next;
    trail.next = (trail.next + 1) % (data.length / PRINT);
    trail.count = Math.max(trail.count, at + 1);
  }
  const d = 0.12;
  const way = land.way(p.x, p.z);
  // Packed snow gives less.
  const deep = way && Math.abs(way.side) < way.half ? 0.8 : 1;
  const rise = (dx: number, dz: number) => (land.height(p.x + dx, p.z + dz) - land.height(p.x - dx, p.z - dz)) / (2 * d);
  data.set([p.x, land.height(p.x, p.z), p.z, p.yaw, p.long, p.side, deep, rise(d, 0), rise(0, d)], at * PRINT);
  return at;
}
