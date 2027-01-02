// Puts a tool Elli carries by her side into her hand as she is drawn: it hangs from the bone of her
// hand, so that it moves with her in the same frame, and lies where her palm is closed round it
// (../lib/level/oneHand.ts). As it changes hands it comes from where it rested, or goes there.

import { Group, Matrix4, Quaternion, Vector3, type Object3D } from "three";
import { inHand } from "../lib/level/oneHand";
import type { Tool } from "../lib/level/work";
import type { Vec3 } from "../lib/traversal/body";
import { handNow } from "../lib/workPose";

/** On its way between her hand and where it rests: how far it is in her hand, from 0 to 1, where it is then, given where her hand has it, and the turn it rests at. */
export interface Handing {
  weight: number;
  at: (held: Vec3) => Vec3;
  yaw: number;
}

const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);
const place = new Vector3();
const turn = new Quaternion();
const rests = new Quaternion();
/** Where the tool was last laid, in the world. */
const world = new Matrix4();

/** Hangs `g`, which draws `tool`, from her right hand and lays it there. False where her hand isn't there to hang it from yet. */
export function layInHand(g: Group, bones: ReadonlyMap<string, Object3D>, tool: Tool, handing: Handing | null): boolean {
  const bone = bones.get("hand_r");
  if (!bone) return false;
  bone.updateWorldMatrix(true, true);
  const hand = handNow(bones);
  if (!hand) return false;
  const lies = inHand(tool, hand);
  place.set(lies.at.x, lies.at.y, lies.at.z);
  turn.copy(lies.turn);
  if (handing) {
    const { x, y, z } = handing.at(lies.at);
    place.set(x, y, z);
    turn.slerpQuaternions(rests.setFromAxisAngle(UP, handing.yaw), lies.turn, handing.weight);
  }
  if (g.parent !== bone) bone.add(g);
  g.matrixAutoUpdate = false;
  g.matrix.copy(bone.matrixWorld).invert().multiply(world.compose(place, turn, ONE));
  g.matrixWorldNeedsUpdate = true;
  return true;
}

/** Keeps `g` where it was last laid, if it hangs from her hand, which goes on without it. */
export function leaveThere(g: Group): void {
  if (g.matrixAutoUpdate || !g.parent) return;
  g.parent.updateWorldMatrix(true, false);
  g.matrix.copy(g.parent.matrixWorld).invert().multiply(world);
  g.matrixWorldNeedsUpdate = true;
}
