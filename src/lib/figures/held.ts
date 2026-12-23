// What a person has in both hands for one of their movements, as an axe for chopping. It is part of
// their mesh and follows a joint of its own, laid each frame from hand to hand, so both hands stay
// on the shaft however the arms swing. While they do anything else it is drawn as nothing.

import { Matrix4, Quaternion, Vector3 } from "three";
import type { Rig } from "../gait";
import { box, cut, put, rod, type Drawn } from "../made/kit";

/** A tool as it is held: along y from the lower hand to the upper one, which is at the origin, with its edge towards +z. */
const TOOLS = {
  axe: (): Drawn[] => [
    { surface: "woodPale", geometry: rod([0, -0.36, 0], [0, 0.36, 0], 0.017, 0.015, 8) },
    // The head from the side: its back behind the shaft, its edge longer than its neck.
    { surface: "ironWorn", geometry: put(cut([[-0.03, -0.028], [0.03, -0.026], [0.095, -0.062], [0.13, -0.072], [0.138, 0.0], [0.13, 0.052], [0.08, 0.036], [-0.03, 0.03]], 0.026, [], 0.004), [0, 0.325, 0], [0, -Math.PI / 2, 0]) },
    { surface: "ironWorn", geometry: put(box(0.034, 0.05, 0.05), [0, 0.325, 0]) },
  ],
} as const;
export type Tool = keyof typeof TOOLS;

export const drawTool = (tool: Tool): Drawn[] => TOOLS[tool]();

const [upper, lower, along, edge, side] = Array.from({ length: 5 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3];
const [turn, rest] = [new Quaternion(), new Quaternion()];

/** The middle of what a closed hand holds. */
function inHand(rig: Rig, s: "l" | "r", to: Vector3): Vector3 {
  const [hand, fingers] = [rig.bones.get(`hand_${s}`)!, rig.bones.get(`fingers_${s}`)!];
  // The palm faces down as the skeleton rests.
  hand.getWorldQuaternion(turn).multiply(rest.copy(rig.world.get(`hand_${s}`)!).invert());
  side.set(0, -1, 0).applyQuaternion(turn);
  return to.setFromMatrixPosition(hand.matrixWorld).lerp(edge.setFromMatrixPosition(fingers.matrixWorld), 0.85).addScaledVector(side, 0.034);
}

/** Lays the tool's joint in the hands, or makes it nothing. */
export function takeUp(rig: Rig, shown: boolean, joint: Matrix4): void {
  if (!shown) {
    joint.makeScale(0, 0, 0).setPosition(inHand(rig, "r", upper));
    return;
  }
  inHand(rig, "r", upper);
  along.copy(upper).sub(inHand(rig, "l", lower)).normalize();
  // Its edge goes the way it is swung: down and ahead.
  side.set(1, 0, 0).addScaledVector(along, -along.x).normalize();
  edge.crossVectors(side, along);
  joint.makeBasis(side, along, edge).setPosition(upper);
}
