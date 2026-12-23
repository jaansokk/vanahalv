// What a person has in their hands. A tool for one of their movements, as an axe for chopping or a
// shovel, goes from hand to hand, so both hands stay on the shaft however the arms swing. A stick of
// their own goes with them as they stand and walk, from the ground through the right hand. Each is
// part of their mesh and follows a joint of its own, laid each frame. While it isn't in use it is
// drawn as nothing.

import { Matrix4, Quaternion, Vector3 } from "three";
import type { Rig } from "../gait";
import { bent, box, cut, merged, put, rod, sheet, type Drawn, type V3 } from "../made/kit";
import { IN_HAND } from "./posture";
import type { Performer } from "./performer";
import { HELD } from "./tables";

/** How thick a branch is `t` of the way along, with a swelling at each of its knots. */
const knotted = (r0: number, r1: number, knots: readonly number[], swell: number) => (t: number): number =>
  (r0 + (r1 - r0) * t) * (1 + knots.reduce((s, k) => s + swell * Math.exp(-(((t - k) / 0.025) ** 2)), 0));

/** The shovel's pan, from the hand behind: where its back and its front are, and half its width. As the long fire shovel's (../made/things/fire.ts). */
const PAN = { back: 0.88, front: 1.205, wide: 0.1, high: 0.066 };

/**
 * A tool as it is held: along y from the lower hand, the left, to the upper one, which is at the
 * origin, with its edge or its open side towards +z. A thing in the left hand alone goes up along y
 * from between its fingers.
 */
const TOOLS = {
  axe: (): Drawn[] => [
    { surface: "woodPale", geometry: rod([0, -0.36, 0], [0, 0.36, 0], 0.017, 0.015, 8) },
    // The head from the side: its back behind the shaft, its edge longer than its neck.
    { surface: "ironWorn", geometry: put(cut([[-0.03, -0.028], [0.03, -0.026], [0.095, -0.062], [0.13, -0.072], [0.138, 0.0], [0.13, 0.052], [0.08, 0.036], [-0.03, 0.03]], 0.026, [], 0.004), [0, 0.325, 0], [0, -Math.PI / 2, 0]) },
    { surface: "ironWorn", geometry: put(box(0.034, 0.05, 0.05), [0, 0.325, 0]) },
  ],
  shovel: (): Drawn[] => [
    { surface: "wood", geometry: rod([0, 0.1, 0], [0, -0.77, 0], 0.0175, 0.0155, 9) },
    { surface: "ironWorn", geometry: merged([rod([0, -0.66, 0], [0, -0.8, 0], 0.021, 0.02, 8), rod([0, -0.79, 0], [0, -0.9, 0.0], 0.012, 0.012, 7)]) },
    // One sheet of iron, its back and its sides bent up, its sides lower towards the front.
    {
      surface: "ironWorn",
      geometry: sheet(12, 6, (u, v): V3 => {
        const s = 2 * u - 1;
        const side = Math.max(0, (Math.abs(s) - 0.72) / 0.28);
        const rear = Math.max(0, 1 - v * 6);
        return [s * PAN.wide * (0.88 + 0.16 * v), -(PAN.back + (PAN.front - PAN.back) * v), -0.022 + Math.max(side * PAN.high * (1 - 0.6 * v), rear * PAN.high)];
      }, { thick: 0.005, way: [0, 0, -1] }),
    },
  ],
  twig: (): Drawn[] => [{ surface: "wood", geometry: bent([[0, -0.05, 0], [0.003, 0.02, 0.002], [-0.002, 0.08, -0.002], [0.001, 0.15, 0.003]], knotted(0.0085, 0.0065, [0.35, 0.68], 0.3), 7, 18) }],
} as const;
export type Tool = keyof typeof TOOLS;

/** A person's own stick, and how they hold it. Lengths are in metres. */
export interface Stick {
  /** A walking stick for the hand's height, a crooked branch full of knots, or a long straight one with its bark off. */
  kind: keyof typeof STICKS;
  long: number;
  /** How high the hand is on it. */
  hand: number;
  /** Where it stands on the ground: out to the right of the person's middle, and ahead. */
  out: number;
  ahead: number;
}

/** A stick by its length, up along y from its foot. */
const STICKS = {
  plain: (long: number): Drawn[] => [{ surface: "woodScrubbed", geometry: bent([[0, 0.004, 0], [0.006, long * 0.3, -0.005], [-0.005, long * 0.62, 0.004], [0.002, long * 0.9, 0], [0, long, 0]], (t) => knotted(0.0125, 0.0165, [0.22, 0.47, 0.71], 0.13)(t) * (t > 0.96 ? 1.3 : 1), 8, 40) }],
  gnarled: (long: number): Drawn[] => [
    { surface: "woodDark", geometry: bent([[0, 0.004, 0], [0.026, long * 0.14, 0.012], [-0.016, long * 0.31, -0.02], [0.022, long * 0.47, 0.016], [0, long * 0.62, 0], [-0.004, long * 0.74, 0.004], [0.034, long * 0.86, 0.02], [0.006, long * 0.95, 0.052], [-0.036, long, 0.03]], knotted(0.0145, 0.026, [0.13, 0.3, 0.46, 0.8, 0.9], 0.38), 8, 64) },
    // The stubs of two branches.
    { surface: "woodDark", geometry: bent([[0.022, long * 0.47, 0.016], [0.05, long * 0.495, 0.03], [0.062, long * 0.52, 0.038]], (t) => 0.013 - 0.006 * t, 7, 6) },
    { surface: "woodDark", geometry: bent([[0.034, long * 0.85, 0.02], [0.068, long * 0.885, 0.012], [0.08, long * 0.92, 0.01]], (t) => 0.016 - 0.007 * t, 7, 6) },
  ],
  staff: (long: number): Drawn[] => [{ surface: "woodPale", geometry: bent([[0, 0.004, 0], [0.007, long * 0.25, 0.004], [-0.006, long * 0.55, -0.005], [0.004, long * 0.8, 0.003], [0, long, 0]], knotted(0.0165, 0.0185, [0.17, 0.38, 0.56, 0.83], 0.12), 8, 48) }],
} as const;

/** What a person ever has in their hands, each with a joint of its own, in this order. */
export type Held = Tool | "stick";
export const drawHeld = (held: Held, stick?: Stick): Drawn[] => (held === "stick" ? STICKS[stick!.kind](stick!.long) : TOOLS[held]());

const [upper, lower, along, edge, side] = Array.from({ length: 5 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3];
const [turn, rest] = [new Quaternion(), new Quaternion()];

/** The middle of what a closed hand holds. */
function inHand(rig: Rig, s: "l" | "r", to: Vector3): Vector3 {
  const [hand, fingers] = [rig.bones.get(`hand_${s}`)!, rig.bones.get(`fingers_${s}`)!];
  // The palm faces down as the skeleton rests.
  hand.getWorldQuaternion(turn).multiply(rest.copy(rig.world.get(`hand_${s}`)!).invert());
  side.set(0, -1, 0).applyQuaternion(turn);
  return to.setFromMatrixPosition(hand.matrixWorld).lerp(edge.setFromMatrixPosition(fingers.matrixWorld), IN_HAND[0]).addScaledVector(side, IN_HAND[1]);
}

/** Lays the joint of everything a person ever holds: what they hold now in their hands, and the rest as nothing. */
export function takeUp(rig: Rig, performer: Performer, held: readonly Held[], joints: readonly Matrix4[]): void {
  for (let i = 0; i < held.length; i++) {
    const [what, joint] = [held[i]!, joints[i]!];
    if (what !== performer.holds) joint.makeScale(0, 0, 0).setPosition(inHand(rig, "r", upper));
    else if (what === "stick") {
      // From its foot on the ground up through the hand.
      lower.fromArray(performer.pose, HELD);
      stand(joint, lower, along.copy(inHand(rig, "r", upper)).sub(lower).normalize());
    } else if (what === "twig") {
      // Between the thumb and the fingers, and on past them.
      inHand(rig, "l", lower);
      const [hand, fingers] = [rig.bones.get("hand_l")!, rig.bones.get("fingers_l")!];
      along.setFromMatrixPosition(fingers.matrixWorld).sub(edge.setFromMatrixPosition(hand.matrixWorld)).normalize();
      stand(joint, lower, along);
    } else {
      inHand(rig, "r", upper);
      along.copy(upper).sub(inHand(rig, "l", lower)).normalize();
      if (what === "shovel") {
        // Its open side is up, but for how far it is turned over.
        edge.set(0, 1, 0).addScaledVector(along, -along.y).normalize().applyAxisAngle(along, performer.pose[HELD + 3]!);
        side.crossVectors(along, edge);
      } else {
        // Its edge goes the way it is swung: down and ahead.
        side.set(1, 0, 0).addScaledVector(along, -along.x).normalize();
        edge.crossVectors(side, along);
      }
      joint.makeBasis(side, along, edge).setPosition(upper);
    }
  }
}

/** Stands a joint at a point with its y along a line, turned as the person is. */
function stand(joint: Matrix4, at: Vector3, y: Vector3): void {
  edge.set(0, 0, 1).addScaledVector(y, -y.z).normalize();
  side.crossVectors(y, edge);
  joint.makeBasis(side, y, edge).setPosition(at);
}
