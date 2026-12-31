// How a made asset's part goes from one of its poses to another. A part turns and grows about a
// point of its own, as a lid about its hinge, so a pose becomes a place, a turn and a size here, and
// a change goes from where the part is now to exactly where the new pose has it. Pure, so it can be
// tested; ../../world/made/Made.tsx puts it on the part. See ./README.md.

import { Euler, Quaternion, Vector3 } from "three";
import type { Before, Cranked, PartPose, PiecePose, Stir, Swarm } from "./contract";

/** Where a part's group is: its place, turn and size, and whether it shows. */
export interface Placing {
  at: Vector3;
  turn: Quaternion;
  scale: Vector3;
  shown: boolean;
}

/** The point of the part itself that `pose` turns it about, as it was built. */
const pivotOf = (pose: PartPose | null): Vector3 => new Vector3(...(pose?.about ?? [0, 0, 0]));

/** Where a part's point `p`, as it was built, is with the part placed so. */
const pointAt = ({ at, turn, scale }: Placing, p: Vector3): Vector3 => p.clone().multiply(scale).applyQuaternion(turn).add(at);

/** Where a part's group goes for a pose: about the pose's own point, so a lid turns on its hinge. */
export function placing(pose: PartPose | null): Placing {
  const turn = new Quaternion().setFromEuler(new Euler(...(pose?.turn ?? [0, 0, 0])));
  const s = pose?.scale ?? 1;
  const scale = typeof s === "number" ? new Vector3(s, s, s) : new Vector3(...s);
  const about = pivotOf(pose);
  const at = about.clone().sub(about.clone().multiply(scale).applyQuaternion(turn)).add(new Vector3(...(pose?.at ?? [0, 0, 0])));
  return { at, turn, scale, shown: pose?.hidden !== true };
}

/** Whether a pose says where the part is, or how it is turned or how large. */
const places = (pose: PartPose | null): boolean => pose?.at !== undefined || pose?.turn !== undefined || pose?.scale !== undefined;

/** A change of a part from where it is to a pose. */
export interface Change {
  from: Placing;
  to: Placing;
  /** The part's own point it turns about on the way. */
  pivot: Vector3;
  /** How far off the straight line that point goes half-way. */
  arc?: Vector3;
  /** The part's own way there, with so much of the time gone. */
  goes?: (u: number) => PartPose | null;
}

/**
 * The change of a part that is at `now` from the pose `from` to the pose `to`. What comes in is where
 * it will be from the start, and what goes stays where it is until it is gone, so neither crosses the
 * scene: unless the hidden pose says a place, as soup sinks in its bowl. A change begun before the
 * last one is done goes on from where the part has come to. An arc is for whatever goes from one place to another, shown or coming in.
 */
export function changeOf(now: Placing, from: PartPose | null, to: PartPose | null): Change {
  const end = placing(to);
  const pivot = pivotOf(to?.about ? to : from);
  const arc = to?.arc && { arc: new Vector3(...to.arc) };
  if (!now.shown) return places(from) ? { from: placing(from), to: end, pivot, ...arc } : { from: end, to: end, pivot };
  if (!end.shown && !places(to)) return { from: now, to: { ...now, shown: false }, pivot };
  return { from: now, to: end, pivot, ...arc };
}

/** Where the part is `u` of the way through a change, from 0 to 1. It turns about its point as that point goes over, so a lid swings rather than cuts across. */
export function during({ from, to, pivot, arc }: Change, u: number): Placing {
  if (u >= 1) return to;
  const turn = from.turn.clone().slerp(to.turn, u);
  const scale = from.scale.clone().lerp(to.scale, u);
  const point = pointAt(from, pivot).lerp(pointAt(to, pivot), u);
  if (arc) point.addScaledVector(arc, 4 * u * (1 - u));
  return { at: point.sub(pivot.clone().multiply(scale).applyQuaternion(turn)), turn, scale, shown: from.shown || to.shown };
}

const eased = (u: number): number => u * u * (3 - 2 * u);

/** Where the part is with `u` of a change's time gone: on a way of its own if it has one, and else straight there, easing at both ends. */
export function under(change: Change, u: number): Placing {
  const own = u < 1 ? change.goes?.(u) : null;
  return own ? placing(own) : during(change, eased(u));
}

/** Where a part that is at `now` is once it has been turned by `turned` radians, clockwise as Elli sees it. */
export function cranked(now: Placing, { about, out }: Cranked, turned: number): Placing {
  const way = new Vector3(...out).normalize();
  const turn = new Quaternion().setFromAxisAngle(way, -turned);
  const middle = new Vector3(...about);
  const at = middle.clone().sub(middle.clone().applyQuaternion(turn));
  return { ...now, at: pointAt(now, at), turn: now.turn.clone().multiply(turn) };
}

/** How long a blink takes, in seconds, and how far down it draws. */
const BLINK = { seconds: 0.2, to: 0.06 };

/** How open eyes that blink about every `every` seconds are, from 0.06 to 1, `on` of the way on when others start: never at even times, so that they look alive. */
export function openAt(seconds: number, every: number, on = 0): number {
  const turns = seconds / every + on;
  const n = Math.floor(turns);
  const late = Math.abs(Math.sin(n * 12.9898 + on * 78.233) * 43758.5453) % 1;
  const into = (turns - n) * every - late * (every - BLINK.seconds);
  if (into <= 0 || into >= BLINK.seconds) return 1;
  return Math.max(BLINK.to, Math.abs((2 * into) / BLINK.seconds - 1));
}

/** Where a part that stirs round `rest`, where `pose` has it, is after `seconds`. `share` of the way in, from 0 to 1, it stirs as much less. */
export function stirred(rest: Placing, pose: PartPose | null, stir: Stir, seconds: number, share = 1): Placing {
  const k = Math.sin((seconds / stir.every + (stir.on ?? 0)) * Math.PI * 2) * share;
  const pivot = pivotOf(pose);
  const [x, y, z] = stir.turn ?? [0, 0, 0];
  const turn = new Quaternion().setFromEuler(new Euler(x * k, y * k, z * k)).multiply(rest.turn);
  const scale = rest.scale.clone().multiplyScalar(1 + (stir.swell ?? 0) * k);
  if (stir.blink) scale.y *= openAt(seconds, stir.blink, stir.on);
  const point = pointAt(rest, pivot).add(new Vector3(...(stir.at ?? [0, 0, 0])).multiplyScalar(k));
  return { at: point.sub(pivot.multiply(scale).applyQuaternion(turn)), turn, scale, shown: rest.shown };
}

const pieceOf = ({ at, turn, size = 1 }: PiecePose): Placing => ({ at: new Vector3(...at), turn: new Quaternion(...turn), scale: typeof size === "number" ? new Vector3(size, size, size) : new Vector3(...size), shown: true });

/**
 * Where piece `i` of a swarm is, `seconds` into `state`, which it takes `takes` seconds to come into from where it was, `from`.
 * A swarm that finds ways of its own takes them where it was all there in the state before, `was`.
 */
export function swarming(swarm: Swarm, i: number, from: Placing | null, state: string, seconds: number, takes: number, was: Before | null = null): Placing {
  if (!from || seconds >= takes) return pieceOf(swarm.at(i, state, seconds));
  const u = Math.max(0, seconds / takes);
  const goes = was && swarm.goes?.(i, state, u, was);
  if (goes) return pieceOf(goes);
  const to = pieceOf(swarm.at(i, state, seconds));
  const k = swarm.comes ? swarm.comes(i, state, u) : u * u * (3 - 2 * u);
  if (k >= 1) return to;
  return { at: from.at.clone().lerp(to.at, k), turn: from.turn.clone().slerp(to.turn, k), scale: from.scale.clone().lerp(to.scale, k), shown: true };
}
