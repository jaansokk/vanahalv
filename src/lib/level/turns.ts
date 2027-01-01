// The camera in a level: each location's lens (its view, its lane and its distance), and the turns
// between them, where the camera follows how far along Elli is rather than the time since she
// crossed a line. Also where Elli may stand across a side lane as she nears it, so she is led onto
// it rather than put there. Pure, so it can be tested. See ./README.md.

import { FOV, ISO_OFFSET, SIDE_OFFSET, type Vec3, type View } from "../controls";
import { sized } from "../traversal/body";
import type { AwayDef, Id, LevelModule, LocationDef, Spot, TurnDef } from "./contract";
import { inArea, LOCATION_MARGIN } from "./place";

/** A location's camera: its view, the z of its lane in a side view, and its distance as a share of the view's. */
export interface Lens {
  view: View;
  lane: number;
  distance: number;
}

export function lensOf(l: LocationDef): Lens {
  return { view: l.view, lane: l.lane ?? 0, distance: l.distance ?? 1 };
}

/**
 * What the camera shows with Elli where she is: `from`'s lens and `to`'s, blended by `blend` from 0
 * to 1, in the turn `turn`, `progress` of the way along it. Outside a turn both lenses are her
 * location's and the blend is 0.
 */
export interface Shot {
  from: Lens;
  to: Lens;
  blend: number;
  turn: Id | null;
  progress: number;
  /** The turn's ground across a side lane: how far from the lane its far edge lies, for the band. */
  span: number;
  /** The locations whose lenses it blends, `from`'s and `to`'s: outside a turn, one location twice. */
  places: { from: Id; to: Id };
}

const smooth = (u: number) => u * u * (3 - 2 * u);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));

/** How far along the line from where `turn` begins to where it settles `p` lies, unclamped. */
function along(turn: TurnDef, p: Spot): number {
  const dx = turn.settles.x - turn.begins.x;
  const dz = turn.settles.z - turn.begins.z;
  const len2 = dx * dx + dz * dz;
  if (len2 === 0) return 1;
  return ((p.x - turn.begins.x) * dx + (p.z - turn.begins.z) * dz) / len2;
}

/** How far along `turn` the spot `p` is: 0 at its beginning, 1 where it settles, along the line between them. */
export function turnProgress(turn: TurnDef, p: Spot): number {
  return clamp01(along(turn, p));
}

/**
 * The location whose camera shows Elli at `p` outside every turn, her location being `location` as
 * the camera last followed it. Just past a turn's end, before her location has changed, that is
 * already the end's: past where it settles, `to`'s, and back past where it begins, `from`'s. So
 * leaving a turn never turns the camera back.
 */
function handedTo(module: LevelModule, location: Id, p: Spot): Id {
  for (const t of module.turns ?? []) {
    if (!inArea(t.area, p, LOCATION_MARGIN)) continue;
    const u = along(t, p);
    if (location === t.from && u >= 1) return t.to;
    if (location === t.to && u <= 0) return t.from;
  }
  return location;
}

/** The turn whose ground holds `p`, or null. */
export function turnAt(module: LevelModule, p: Spot): TurnDef | null {
  return module.turns?.find((t) => inArea(t.area, p)) ?? null;
}

/** The shot with Elli at `p`, her location `location` as the camera last followed it. */
export function shotAt(module: LevelModule, location: Id, p: Spot): Shot {
  const turn = turnAt(module, p);
  const find = (id: Id) => module.locations.find((l) => l.id === id)!;
  if (!turn) {
    const id = handedTo(module, location, p);
    const lens = lensOf(find(id));
    return { from: lens, to: lens, blend: 0, turn: null, progress: 0, span: 0, places: { from: id, to: id } };
  }
  const from = lensOf(find(turn.from));
  const to = lensOf(find(turn.to));
  const progress = turnProgress(turn, p);
  const lane = to.view === "side" ? to.lane : from.lane;
  const span = Math.max(Math.abs(turn.area.z[0] - lane), Math.abs(turn.area.z[1] - lane));
  return { from, to, blend: smooth(progress), turn: turn.id, progress, span, places: { from: turn.from, to: turn.to } };
}

/**
 * How much of `shot` is a location's of `hiddenFrom`, from 0 to 1. Outside a turn that is all or
 * nothing, with the camera's location, and through a turn over a sill it follows how far in Elli is,
 * as the camera does. It decides when a roof hidden from the room goes and comes back. The fade
 * itself runs at its own pace (./fading.ts).
 */
export function hiddenIn(shot: Shot, hiddenFrom: readonly Id[] | undefined): number {
  if (!hiddenFrom || hiddenFrom.length === 0) return 0;
  const from = hiddenFrom.includes(shot.places.from) ? 1 - shot.blend : 0;
  const to = hiddenFrom.includes(shot.places.to) ? shot.blend : 0;
  return Math.min(1, from + to);
}

/**
 * The view Elli's movement follows: the nearer end of a turn's. A direction held across the change
 * carries on (../traversal/intent.ts `carryHeld`).
 */
export function movementView(shot: Shot): View {
  return shot.blend < 0.5 ? shot.from.view : shot.to.view;
}

/**
 * Where Elli may stand across a side lane: within `half` metres of `center` in z. Null where she is
 * free to go anywhere, as in an isometric view. In a side view it is the lane itself. Through a turn
 * onto a lane it narrows onto it as she nears where the turn settles, and widens again as she
 * leaves, so she is led onto the lane and off it without being put there.
 */
export interface Band {
  center: number;
  half: number;
}

export function bandOf(shot: Shot): Band | null {
  const { from, to, blend } = shot;
  const fromSide = from.view === "side";
  const toSide = to.view === "side";
  if (fromSide && toSide) return { center: from.lane + (to.lane - from.lane) * blend, half: 0 };
  // At its wide end, all turned, nothing holds her any more: held to the edge of the turn's ground, she could never step over it.
  if ((toSide && blend <= 0) || (fromSide && blend >= 1)) return null;
  if (toSide) return blend >= 1 ? { center: to.lane, half: 0 } : { center: to.lane, half: (1 - blend) * shot.span };
  if (fromSide) return blend <= 0 ? { center: from.lane, half: 0 } : { center: from.lane, half: blend * shot.span };
  return null;
}

/** How fast Elli is led back towards the band from outside it, per metre away, and at most, in m/s. */
export const BAND_RATE = 6;
export const BAND_MAX = 2.5;
/** How near the lane she is before she is held on it, in metres. */
export const ON_LANE = 0.005;

/**
 * Elli's velocity across the lane this frame, given what her movement asks (`vz`): within the band
 * she moves as asked but not out of it, and outside it she is led back, never faster than
 * `BAND_MAX`, so she glides onto a lane rather than snapping. Unchanged where there is no band.
 */
export function bandVelocity(band: Band | null, z: number, vz: number, dt: number): number {
  if (!band) return vz;
  const lo = band.center - band.half;
  const hi = band.center + band.half;
  let v = vz;
  if (z < lo) v = Math.max(Math.min(vz, BAND_MAX), Math.min(BAND_MAX, (lo - z) * BAND_RATE));
  else if (z > hi) v = Math.min(Math.max(vz, -BAND_MAX), Math.max(-BAND_MAX, (hi - z) * BAND_RATE));
  if (dt <= 0) return 0;
  // Never past the band's far side in one frame, nor out of it once inside.
  if (z <= hi) v = Math.min(v, (hi - z) / dt);
  if (z >= lo) v = Math.max(v, (lo - z) / dt);
  return v;
}

/** Whether Elli is on a lane she is held to: the band has no width and she is within `ON_LANE` of it. */
export function onLane(band: Band | null, z: number): boolean {
  return band !== null && band.half === 0 && Math.abs(z - band.center) < ON_LANE;
}

/** A camera pose: where it stands, where it looks and its field of view. */
export interface Pose {
  position: Vec3;
  target: Vec3;
  fov: number;
}

/**
 * A lens's camera about the point it looks at, `lift` above Elli: its angles, its distance from
 * that point and its field of view. A closer lens comes nearer along the same sightline, so its
 * angle stays the view's. The angles and the distance are the view's, worked out for the grown Elli.
 * Only the lift is `sized`, so the camera looks at the same part of Elli, from as far and at the
 * same angle.
 */
function orbit(lens: Lens) {
  const o = lens.view === "iso" ? ISO_OFFSET : SIDE_OFFSET;
  const lift = lens.view === "iso" ? 0.6 : 1.2;
  const flat = Math.hypot(o.x, o.z);
  return {
    yaw: Math.atan2(o.x, o.z),
    pitch: Math.atan2(o.y - lift, flat),
    distance: Math.hypot(o.x, o.y - lift, o.z) * lens.distance,
    lift: sized(lift),
    fov: FOV[lens.view],
  };
}

/** How near the camera may come to what it leaves Elli for, and how far from it stay, as shares of the view's distance. */
export const AWAY = Object.freeze({ near: 0.15, far: 1.25 });

/** The shot of what a staged moment leaves Elli for: its location's lens, from as near as it asks, wherever she is. */
export function shotAway(module: LevelModule, away: AwayDef): Shot {
  const own = lensOf(module.locations.find((l) => l.id === away.location) ?? module.locations[0]!);
  // Seen from the side, it is looked at where it is and not on the lane.
  const lens = { ...own, lane: away.at.z, distance: away.distance ?? own.distance };
  return { from: lens, to: lens, blend: 0, turn: null, progress: 0, span: 0, places: { from: away.location, to: away.location } };
}

/** Where the camera wants to be for `away`: looking at its spot, at the height it gives. */
export function awayPose(module: LevelModule, away: AwayDef): Pose {
  const { position, target, fov } = shotPose(shotAway(module, away), { x: away.at.x, y: 0, z: away.at.z });
  const up = away.at.y === undefined ? 0 : away.at.y - target.y;
  return { position: { ...position, y: position.y + up }, target: { ...target, y: target.y + up }, fov };
}

/**
 * Whether the picture cuts from one place to the next, and doesn't glide there: where the two spots it
 * looks at lie further apart than its two cameras together stand off from them. All that such a glide
 * would show is what happens to be on the way, as the inside of a tree and a roof from close by. From
 * nearer the one place comes into the picture as the other leaves it, and it is seen how they lie.
 */
export function cuts(from: Pick<Pose, "position" | "target">, to: Pick<Pose, "position" | "target">): boolean {
  const off = ({ position: p, target: t }: Pick<Pose, "position" | "target">) => Math.hypot(p.x - t.x, p.y - t.y, p.z - t.z);
  return Math.hypot(to.target.x - from.target.x, to.target.z - from.target.z) > off(from) + off(to);
}

/** The camera while Elli reads a book, as trial values: how near it comes, as a share of its distance, and how far down the screen she moves, as a share of its height, so that she stands in the lower third of it, and the page clear above her. */
export const BOOK_VIEW = { near: 0.72, down: 0.22 } as const;

/** How much of Elli's height over the level's ground the camera follows: only partly, so that the frame stays calm as she jumps. */
const FOLLOWS = 0.4;

/**
 * `pose` for reading a book with her feet at height `y`: nearer along the same sightline, and raised, so
 * that what it looked at lies lower on the screen at the same angle. She stands still, so the camera
 * goes all the way to her height, or in a stream's bed she would lie under the picture's edge.
 */
export function readingPose({ position, target, fov }: Pose, y = 0): Pose {
  const from = { x: position.x - target.x, y: position.y - target.y, z: position.z - target.z };
  const flat = Math.hypot(from.x, from.z);
  const distance = Math.hypot(flat, from.y) * BOOK_VIEW.near;
  const pitch = Math.atan2(from.y, flat);
  // Along the picture's own upright, which leans away from the camera as it looks down.
  const up = 2 * distance * Math.tan((fov * Math.PI) / 360) * BOOK_VIEW.down;
  const lean = flat === 0 ? { x: 0, z: 0 } : { x: (-from.x / flat) * Math.sin(pitch), z: (-from.z / flat) * Math.sin(pitch) };
  const at = { x: target.x + lean.x * up, y: target.y + (1 - FOLLOWS) * y + Math.cos(pitch) * up, z: target.z + lean.z * up };
  return { position: { x: at.x + from.x * BOOK_VIEW.near, y: at.y + from.y * BOOK_VIEW.near, z: at.z + from.z * BOOK_VIEW.near }, target: at, fov };
}

/**
 * Where the camera wants to be for Elli at `p` in `shot`, which the rig eases towards. With one
 * lens at its full distance it is the game's `cameraPose`. Through a turn it swings round her, its
 * angles, distance, height and field of view blended by how far along she is, and looks from her
 * own place across the lane towards the lane as the side view nears.
 */
export function shotPose(shot: Shot, p: Vec3): Pose {
  const a = orbit(shot.from);
  const b = orbit(shot.to);
  const w = shot.blend;
  const mix = (u: number, v: number) => u + (v - u) * w;
  const yaw = mix(a.yaw, b.yaw);
  const pitch = mix(a.pitch, b.pitch);
  const distance = mix(a.distance, b.distance);
  const y = p.y * FOLLOWS;
  const zOf = (lens: Lens) => (lens.view === "side" ? lens.lane : p.z);
  const z = mix(zOf(shot.from), zOf(shot.to));
  const flat = distance * Math.cos(pitch);
  const target = { x: p.x, y: y + mix(a.lift, b.lift), z };
  return {
    position: { x: target.x + flat * Math.sin(yaw), y: target.y + distance * Math.sin(pitch), z: target.z + flat * Math.cos(yaw) },
    target,
    fov: mix(a.fov, b.fov),
  };
}
