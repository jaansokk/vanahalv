// How Elli carries a tool with a long handle (./contract.ts `HaftDef`), such as an axe: in her right
// hand, by her side, its head low ahead of her, her left arm free. The tool goes with her hand,
// however her arm moves, so it is never anywhere but in her palm: here is where her hand is as she
// stands, walks, runs and jumps, and where in a hand the tool lies. ../workPose.ts lays the hand on
// her bones. Pure, so it can be tested. See ./README.md, Carrying.

import { Quaternion, Vector3 } from "three";
import { sized, type Vec3 } from "../traversal/body";
import { PALM, turnTo, type Tool, type WorkHand } from "./work";

/**
 * How her arm hangs with it, as trial values, the lengths the grown Elli's and `sized` for her: her
 * wrist `out` to her side of her shoulder and `down` from it, nearly as far as her arm is long. The
 * handle points ahead, `tilt` degrees down, and `splay` degrees out, clear of her legs. Her arm swings
 * `swing` of what it would with nothing in it, never more than `most` radians: it is heavy for her. She
 * leans `lean` radians to her other side, against its weight.
 */
export const BESIDE = { out: 0.12, down: 0.425, tilt: 40, splay: 10, swing: 0.4, most: 0.24, lean: 0.07, raise: 1.35 } as const;

const DEG = Math.PI / 180;

/**
 * Her right hand with a tool by her side, in her own space: x to her left, y up and z the way she
 * faces, her shoulder at `shoulder`, her arm swung `swing` radians ahead of hanging, and what she has
 * lifted `lift`, from -0.5 to 1, as she hesitates over it.
 */
export function besideHand(shoulder: Vec3, swing = 0, lift = 0): WorkHand {
  const ahead = Math.max(-BESIDE.most, Math.min(BESIDE.most, swing * BESIDE.swing)) + lift * BESIDE.raise;
  const [out, down] = [sized(BESIDE.out), sized(BESIDE.down)];
  // The whole arm goes about her shoulder, and the tool with it.
  const wrist = { x: shoulder.x - out, y: shoulder.y - down * Math.cos(ahead), z: shoulder.z + down * Math.sin(ahead) };
  const angle = ahead - BESIDE.tilt * DEG;
  const splay = BESIDE.splay * DEG;
  // Along the handle to its head, and the side of it that is down, which her knuckles are on.
  const level = { x: -Math.sin(splay), z: Math.cos(splay) };
  const handle = { x: level.x * Math.cos(angle), y: Math.sin(angle), z: level.z * Math.cos(angle) };
  const under = { x: level.x * Math.sin(angle), y: -Math.cos(angle), z: level.z * Math.sin(angle) };
  // Her thumb is towards its head, her little finger towards its end.
  return { wrist, along: under, across: { x: -handle.x, y: -handle.y, z: -handle.z } };
}

/** Where a tool's base is, and how it is turned, in the space its hand is given in. */
export interface Lies {
  at: Vec3;
  turn: Quaternion;
}

/**
 * Where `tool` is with its right-hand grip in the palm of her right hand, `hand`: as it is for a blow
 * too (./work.ts), so that it stays in her hand all the way. An axe's head is on the side of her
 * thumb, and a spike's point on the side of her little finger.
 */
export function inHand(tool: Tool, { wrist, along, across }: WorkHand): Lies {
  const [out, little] = [new Vector3(along.x, along.y, along.z).normalize(), new Vector3(across.x, across.y, across.z).normalize()];
  const palm = out.clone().cross(little).normalize();
  const back = (v: Vector3) => v.clone().negate();
  const [handle, edge] = tool.swing === "stab" ? [little, back(out)] : [back(little), out];
  const turn = turnTo(tool, handle, edge);
  const grip = new Vector3(wrist.x, wrist.y, wrist.z).addScaledVector(out, sized(PALM.out)).addScaledVector(palm, sized(PALM.side));
  const { r } = tool.grips;
  const at = grip.sub(new Vector3(r.x, r.y, r.z).applyQuaternion(turn));
  return { at: { x: at.x, y: at.y, z: at.z }, turn };
}

/** Where it is by her side, near enough for her eyes and for whoever would stand there, she at `feet` facing `yaw`: higher and further ahead the more she lifts it. */
export function besideAt(feet: Vec3, yaw: number, lift: number): Vec3 {
  const shoulder = { x: -sized(0.145), y: sized(1.26), z: 0 };
  const { wrist, across } = besideHand(shoulder, 0, lift);
  const along = sized(0.2);
  const [x, y, z] = [wrist.x - across.x * along, wrist.y - across.y * along, wrist.z - across.z * along];
  return { x: feet.x + Math.cos(yaw) * x + Math.sin(yaw) * z, y: feet.y + y, z: feet.z - Math.sin(yaw) * x + Math.cos(yaw) * z };
}
