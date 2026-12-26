// A beard many times longer than its wearer: a thick rope of hair from the chin down to the ground
// and away behind them. It is a chain of joints laid along a line, and its points follow the joints
// on the graphics card as cloth follows its net (./hang.ts). The line is worked out anew for each
// pose: down the front, round the left foot, and winding behind, drawn straighter the faster they
// go, or up to where the beard is caught. The chain is as long whatever the line does. Pure
// three.js, and nothing is made as it runs.

import { Matrix4, Vector3 } from "three";
import type { Rig } from "../gait";
import type { SurfaceId } from "../made/surfaces";
import { TURN, headPlace } from "./body";
import { boneNumber, type Frame } from "./frame";
import { curve, mix, smooth, type Knot, type Weave } from "./weave";

export interface Trail {
  of: SurfaceId;
  /** How long it is from the chin, and how thick at its thickest, as a radius, in metres. */
  long: number;
  thick: number;
}

/** How high above the ground a beard that is caught hangs from, as a share of the height of its wearer. */
export const CAUGHT = 1.95;

const JOINTS = 34;
/** Rings of points from one joint to the next, and points round a ring. */
const RINGS = 3;
const SIDES = 20;
/** The points the line goes through, and how many short straight pieces it is measured in. */
const KNOTS = 16;
const PIECES = 160;

/** How thick it is along its length, from 0 at the chin to 1 at its end, as a share of its thickest. */
const swells = curve([0, 0.03, 0.12, 0.5, 0.85, 0.96, 1], [0.6, 0.85, 1, 0.8, 0.55, 0.32, 0.06]);

/** Weaves the rope, which hangs on its joints from the number `first`. Gives what takes its points to each joint. */
export function weaveTrail(weave: Weave, { of, long, thick }: Trail, first: number): Matrix4[] {
  const step = long / (JOINTS - 1);
  const rows = (JOINTS - 1) * RINGS;
  weave.sheet(of, Array.from({ length: rows + 1 }, (_, r) => {
    const s = (r / rows) * long;
    const k = Math.min(JOINTS - 2, Math.floor(r / RINGS));
    const part = r / RINGS - k;
    return Array.from({ length: SIDES }, (_, i): Knot => {
      const a = (i / SIDES) * TURN;
      // Five locks that wind slowly round each other, with deep furrows between them, and thicker and thinner places.
      const wide = thick * swells(r / rows) * (0.76 + 0.38 * Math.abs(Math.sin(a * 2.5 + s * 1.9 + 0.5 * Math.sin(s * 1.7))) ** 0.75 + 0.09 * Math.sin(s * 4.3 + 2) + 0.07 * Math.sin(a * 2 - s * 2.6) + 0.05 * Math.sin(a * 9 + s * 5));
      return { at: new Vector3(Math.sin(a) * wide, -s, Math.cos(a) * wide), follows: [[first + k, 1 - part], [first + k + 1, part]] };
    });
  }), { round: true, closed: "both" });
  return Array.from({ length: JOINTS }, (_, i) => new Matrix4().makeTranslation(0, i * step, 0));
}

export const trailJoints = (): Matrix4[] => Array.from({ length: JOINTS }, () => new Matrix4());

const knots = Array.from({ length: KNOTS }, () => new Vector3());
const other = new Vector3();
const line = new Float32Array((PIECES + 1) * 3);
const [chin, belly, at, before, way, side, out] = Array.from({ length: 7 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
const turned = new Matrix4();

/** Lays the beard for the pose a rig is in. `pull` is how far it is drawn out straight behind, and `caught` how far it hangs from what is above, from 0 to 1. */
export function trailFor(frame: Frame, { long, thick }: Trail): (rig: Rig, pull: number, caught: number, joints: readonly Matrix4[]) => void {
  const { height } = frame.build;
  // All of the line is given for somebody 1.6 m tall.
  const k = height / 1.6;
  const [chinAt, bellyAt] = [headPlace(frame, [0, -0.42, 0.3]), new Vector3(0, frame.at("pelvis").y, 0.36 * k)];
  const [head, hips] = [boneNumber("Head"), boneNumber("pelvis")];
  const follow = (rig: Rig, bone: string, n: number, from: Vector3, to: Vector3) => to.copy(from).applyMatrix4(turned.multiplyMatrices(rig.bones.get(bone)!.matrixWorld, frame.inverses[n]!));

  return (rig, pull, caught, joints) => {
    follow(rig, "Head", head, chinAt, chin);
    follow(rig, "pelvis", hips, bellyAt, belly);
    const set = (i: number, x: number, y: number, z: number) => knots[i]!.set(x, y, z);
    const go = (a: number, b: number) => mix(a, b, pull) * k;
    set(0, chin.x, chin.y, chin.z);
    set(1, mix(chin.x, belly.x, 0.35), chin.y - 0.22 * k, Math.max(chin.z + 0.11 * k, mix(chin.z, belly.z, 0.5)));
    set(2, belly.x + 0.05 * k, Math.min(belly.y + 0.08 * k, chin.y - 0.4 * k), belly.z);
    set(3, belly.x + go(0.14, 0.3), Math.min(go(0.3, 0.5), belly.y - 0.1 * k), Math.max(belly.z, 0.36 * k) + go(0.08, -0.12));
    set(4, go(0.36, 0.5), go(0, 0.24), go(0.42, -0.1));
    set(5, go(0.6, 0.52), go(0, 0.04), go(0.06, -0.6));
    set(6, go(0.5, 0.42), 0, go(-0.5, -1.15));
    for (let i = 7; i < KNOTS; i++) {
      const n = i - 6;
      set(i, go(0.12 + 0.42 * Math.sin(n * 1.5 + 1.3) * (1 - 0.03 * n), 0.3 * 0.75 ** n + 0.09 * Math.sin(n * 1.5 + 1.3)), 0, go(-0.5, -1.15) - 0.72 * k * n);
    }
    if (caught > 0) {
      const high = CAUGHT * height;
      const hung = (i: number, x: number, y: number, z: number) => knots[i]!.lerp(other.set(x, y, z), caught);
      // Out from under the chin and up before the face, over what holds it, and down again to the ground.
      hung(1, chin.x, chin.y - 0.04 * k, chin.z + 0.17 * k);
      hung(2, mix(chin.x, 0, 0.3), mix(chin.y, high, 0.3), chin.z + 0.28 * k);
      hung(3, mix(chin.x, 0, 0.7), mix(chin.y, high, 0.7), mix(chin.z + 0.28 * k, 0.3 * k, 0.7));
      hung(4, 0, high, 0.34 * k);
      hung(5, 0.03 * k, high + 0.1 * k, 0.5 * k);
      hung(6, 0.07 * k, high - 0.12 * k, 0.68 * k);
      hung(7, 0.1 * k, high * 0.72, 0.74 * k);
      hung(8, 0.1 * k, high * 0.42, 0.75 * k);
      hung(9, 0.12 * k, high * 0.12, 0.78 * k);
      for (let i = 10; i < KNOTS; i++) hung(i, (0.3 + 0.32 * (i - 10)) * k, 0, (0.86 + 0.3 * Math.sin((i - 10) * 1.4 + 0.4)) * k);
    }

    // The line through the points, measured along.
    for (let i = 0; i <= PIECES; i++) {
      const u = (i / PIECES) * (KNOTS - 1);
      const n = Math.min(KNOTS - 2, Math.floor(u));
      through(knots[Math.max(0, n - 1)]!, knots[n]!, knots[n + 1]!, knots[Math.min(KNOTS - 1, n + 2)]!, u - n, at).toArray(line, i * 3);
    }
    let [i, gone] = [0, 0];
    const step = long / (JOINTS - 1);
    side.set(1, 0, 0);
    for (let j = 0; j < JOINTS; j++) {
      const s = j * step;
      let piece = apart(i);
      while (i < PIECES - 1 && gone + piece < s) {
        gone += piece;
        piece = apart(++i);
      }
      // It lies on the ground, as thick as it is there.
      const u = (s - gone) / (piece || 1);
      before.fromArray(line, i * 3);
      way.fromArray(line, i * 3 + 3).sub(before);
      at.copy(before).addScaledVector(way, u);
      const low = thick * swells(j / (JOINTS - 1)) * 1.24;
      at.y = Math.max(at.y, low) + (at.y < low ? 0 : 0.25 * low * smooth(low * 2, low, at.y));
      joints[j]!.setPosition(at);
    }
    for (let j = 0; j < JOINTS; j++) {
      before.setFromMatrixPosition(joints[Math.max(0, j - 1)]!);
      way.setFromMatrixPosition(joints[Math.min(JOINTS - 1, j + 1)]!).sub(before).negate().normalize();
      side.addScaledVector(way, -side.dot(way)).normalize();
      out.crossVectors(side, way);
      at.setFromMatrixPosition(joints[j]!);
      joints[j]!.makeBasis(side, way, out).setPosition(at);
    }
  };
}

const apart = (i: number) => Math.hypot(line[i * 3 + 3]! - line[i * 3]!, line[i * 3 + 4]! - line[i * 3 + 1]!, line[i * 3 + 5]! - line[i * 3 + 2]!);

/** A place on a smooth line through four points, `u` of the way from the second to the third. */
function through(a: Vector3, b: Vector3, c: Vector3, d: Vector3, u: number, to: Vector3): Vector3 {
  const [u2, u3] = [u * u, u * u * u];
  const [p, q, r, s] = [(-u3 + 2 * u2 - u) / 2, (3 * u3 - 5 * u2 + 2) / 2, (-3 * u3 + 4 * u2 + u) / 2, (u3 - u2) / 2];
  return to.set(a.x * p + b.x * q + c.x * r + d.x * s, a.y * p + b.y * q + c.y * r + d.y * s, a.z * p + b.z * q + c.z * r + d.z * s);
}
