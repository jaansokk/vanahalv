// Posing figures that come without clips. Pure three.js, so it can be tested without a renderer.

import { Quaternion, Vector3, type Object3D } from "three";

const DOWN = new Vector3(0, -1, 0);

/**
 * Lowers a figure's arms from the T-pose its rig rests in, most of the way to its sides, so a
 * figure without clips stands rather than spreads its arms. Works in world space, so it doesn't
 * depend on each rig's bone axes. The glTF loader drops the dot from names such as UpperArm.L.
 */
export function relaxArms(model: Object3D, amount = 0.85): void {
  model.updateMatrixWorld(true);
  for (const side of ["L", "R"]) {
    const upper = model.getObjectByName(`UpperArm${side}`) ?? model.getObjectByName(`UpperArm.${side}`);
    const lower = model.getObjectByName(`LowerArm${side}`) ?? model.getObjectByName(`LowerArm.${side}`);
    if (!upper?.parent || !lower) continue;
    const dir = lower.getWorldPosition(new Vector3()).sub(upper.getWorldPosition(new Vector3())).normalize();
    const turn = new Quaternion().slerp(new Quaternion().setFromUnitVectors(dir, DOWN), amount);
    const parent = upper.parent.getWorldQuaternion(new Quaternion()).invert();
    const world = upper.getWorldQuaternion(new Quaternion());
    upper.quaternion.copy(parent.multiply(turn.multiply(world)));
    model.updateMatrixWorld(true);
  }
}
