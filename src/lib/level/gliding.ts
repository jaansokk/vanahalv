// How something goes that glides in a staged moment (./contract.ts `GlideDef`): evenly, as a raft, or
// heave by heave, as what two carry who hardly can, and how it tilts on the way. What lies on it goes with
// it (./companions.ts), and those who carry it have it by its grips (./holding.ts). Pure, so it can be
// tested. See ./README.md, Staged moments.

import { Quaternion, Vector3 } from "three";
import type { Vec3 } from "../traversal/body";

const DEG = Math.PI / 180;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

/** How far its own +x end and its own +z side are down, in degrees. */
export type Tilt = readonly [ahead: number, aside: number];

/** Where a thing lies: the middle of its base, and how it is tilted about it. */
export interface Lying extends Vec3 {
  tilt?: Tilt;
}

/** Its way in one beat. */
export interface Way {
  from: Lying;
  to: Lying;
  heaves?: number;
}

/** One heave, as trial values. */
export const HEAVE = Object.freeze({
  /** The shares of it through which it doesn't give yet, and by which it stands again. */
  gives: 0.28,
  stands: 0.84,
  /** How far it dips on the way, in metres, and how far it sways, in degrees: to one side, and in the next to the other. */
  dips: 0.012,
  sways: 1.3,
});

/** From 0 to 1, slowly at either end. */
export const eased = (u: number): number => {
  const t = Math.min(1, Math.max(0, u));
  return t * t * (3 - 2 * t);
};

/** The share of its way that what glides has gone, `u` of the time it takes: setting off and stopping gently. */
export const glideAt = eased;

/** Which of `heaves` it is in, `u` of the time they take, and how far through that one, from 0 to 1. */
export function heaveAt(u: number, heaves: number): { i: number; v: number } {
  const at = Math.min(1, Math.max(0, u)) * heaves;
  const i = Math.min(heaves - 1, Math.floor(at + 1e-9));
  return { i, v: Math.min(1, Math.max(0, at - i)) };
}

/** The share of one heave's way that is gone, `v` of the way through it. */
export const givesAt = (v: number): number => eased((v - HEAVE.gives) / (HEAVE.stands - HEAVE.gives));

/** Where a thing is, `u` of the time its way takes. */
export function lyingAt({ from, to, heaves }: Way, u: number): Lying {
  const { i, v } = heaveAt(u, heaves ?? 1);
  const gives = givesAt(v);
  const k = heaves ? (i + gives) / heaves : glideAt(u);
  // None as it stands, to the last digit: the next beat goes on from there.
  const swing = heaves && gives < 1 ? Math.sin(Math.PI * gives) : 0;
  const mix = (a: number, b: number) => a + (b - a) * k;
  const at = { x: mix(from.x, to.x), y: mix(from.y, to.y) - HEAVE.dips * swing, z: mix(from.z, to.z) };
  if (!from.tilt && !to.tilt && !heaves) return at;
  const [a, b] = [from.tilt ?? [0, 0], to.tilt ?? [0, 0]];
  return { ...at, tilt: [mix(a[0], b[0]), mix(a[1], b[1]) + (i % 2 ? -1 : 1) * HEAVE.sways * swing] };
}

/** That tilt as a turn in the world, of a thing turned by `yaw` degrees. */
export function leanOf(tilt: Tilt | undefined, yaw: number): Quaternion {
  const lean = new Quaternion();
  if (!tilt || (tilt[0] === 0 && tilt[1] === 0)) return lean;
  const faces = new Quaternion().setFromAxisAngle(Y, yaw * DEG);
  lean.setFromAxisAngle(X, tilt[1] * DEG).multiply(new Quaternion().setFromAxisAngle(Z, -tilt[0] * DEG));
  return faces.clone().multiply(lean).multiply(faces.invert());
}

/** Where a thing's own point `p` is in the world, as it lies `at` turned by `yaw` degrees. */
export function pointOn(at: Lying, yaw: number, [x, y, z]: readonly [number, number, number]): Vec3 {
  const p = new Vector3(x, y, z).applyAxisAngle(Y, yaw * DEG).applyQuaternion(leanOf(at.tilt, yaw));
  return { x: at.x + p.x, y: at.y + p.y, z: at.z + p.z };
}

/** Where something that lay at `was` on a thing that lay at `from` is once that lies at `now`, both turned by `yaw` degrees. */
export function alongWith(was: Vec3, from: Lying, now: Lying, yaw: number): Vec3 {
  const p = new Vector3(was.x - from.x, was.y - from.y, was.z - from.z);
  if (from.tilt || now.tilt) p.applyQuaternion(leanOf(from.tilt, yaw).invert()).applyQuaternion(leanOf(now.tilt, yaw));
  return { x: now.x + p.x, y: now.y + p.y, z: now.z + p.z };
}
