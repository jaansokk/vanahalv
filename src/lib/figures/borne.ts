// What a made person bears before them in both hands (../level/bearing.ts): where it is, from where
// the movement has their palms, and their arms put right so that each palm is on its own place on it.
// So hands and thing meet however wide it is and however they walk, turn or breathe. A movement
// that has their hands at something else is left as it is, and the thing goes with their hands. Pure
// three.js, so it can be tested without a renderer.

import { Matrix4, Quaternion, Vector3 } from "three";
import type { Rig } from "../gait";
import { bendLeg } from "../pose";
import { inHand } from "./held";

type V3 = readonly [x: number, y: number, z: number];
/** Where on a thing two palms go, the left one on its +x, in its own space. */
export interface Palms {
  l: V3;
  r: V3;
}

/** How far off the palm's middle the thing is: a hand half closed on an edge, or under a side. */
const OFF = 0.024;
/** How long their arms take to come right for it, and to let it go with them, in seconds. */
const TAKES = 0.35;
/** How near the right palm has to be to its place on what the left one has for a share in it, and how near for its whole share, in metres. */
const [LOOSE, FIRM] = [0.16, 0.06];
/** Hands nearer each other than this, in metres, lean what is in their cloth as if they were this far apart. */
const NARROW = 0.12;
const [UP, ACROSS, AHEAD] = [new Vector3(0, 1, 0), new Vector3(1, 0, 0), new Vector3(0, 0, 1)];
const large = new Vector3();
const [chest, tipped, hand, parent] = [new Quaternion(), new Quaternion(), new Quaternion(), new Quaternion()];
const [l, r, onL, onR, at, by, middle, elbow, wrist, shoulder, ahead] = Array.from({ length: 11 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];

export class Bearing {
  /** Where the thing is, in the person's own space. */
  readonly at = new Matrix4();
  /** How far their arms are right for it, from 0 to 1, or null while they bear nothing. */
  private firm: number | null = null;
  /** What they have now, or have just let go of. */
  private palms: Palms | null = null;

  /**
   * Lays the thing with `palms` on it in the hands of `rig`, `dt` seconds on, and puts the arms right for
   * it, or lets them go once it is null. `steady` while they go about with it, and false while they do
   * something else with those hands. `tip` is how far it is turned over ahead about the line between their
   * hands, in radians, and `size` how large they are drawn, so that the thing is as large as it was
   * made. Taken by somebody who already stands with it, as after a restore, it is right `atOnce`.
   * `cloth` is how far they have the front of their own clothes gathered up under it, from 0 to 1: it
   * lies in that, midway between their hands and leaning as the cloth does, however far those part.
   */
  lay(rig: Rig, palms: Palms | null, dt: number, steady: boolean, tip = 0, size = 1, atOnce = false, cloth = 0): void {
    if (!palms && !this.firm) return void (this.firm = null);
    this.palms = palms ?? this.palms!;
    const to = steady && palms ? 1 : 0;
    this.firm ??= atOnce ? to : 0;
    this.firm = this.firm < to ? Math.min(to, this.firm + dt / TAKES) : Math.max(to, this.firm - dt / TAKES);
    const firm = this.firm * this.firm * (3 - 2 * this.firm);
    // Upright, and turned as their chest is.
    rig.bones.get("spine_03")!.getWorldQuaternion(chest).multiply(hand.copy(rig.world.get("spine_03")!).invert());
    ahead.set(0, 0, 1).applyQuaternion(chest);
    chest.setFromAxisAngle(UP, Math.atan2(ahead.x, ahead.z));
    inHand(rig, "l", l, OFF);
    inHand(rig, "r", r, OFF);
    if (cloth > 0 && firm < 1) {
      by.copy(l).sub(r);
      const wide = Math.max(NARROW, by.dot(ahead.copy(ACROSS).applyQuaternion(chest)));
      chest.multiply(tipped.setFromAxisAngle(AHEAD, Math.atan2(by.y, wide) * cloth * (1 - firm)));
    }
    if (tip) chest.multiply(tipped.setFromAxisAngle(ACROSS, tip));
    onL.set(...this.palms.l).divideScalar(size).applyQuaternion(chest);
    onR.set(...this.palms.r).divideScalar(size).applyQuaternion(chest);
    // By their left hand, and by the right one too for as much as that is on it, or has the cloth under it.
    at.copy(l).sub(onL);
    by.copy(r).sub(onR).sub(at);
    const share = Math.max(cloth, 1 - Math.min(1, Math.max(0, (by.length() - FIRM) / (LOOSE - FIRM))));
    middle.copy(at).addScaledVector(by, 0.5);
    at.addScaledVector(by, share / 2).lerp(middle, firm);
    this.at.compose(at, chest, large.setScalar(1 / size));
    if (firm === 0) return;
    put(rig, "l", onL.add(at).sub(l), firm);
    put(rig, "r", onR.add(at).sub(r), firm);
  }
}

/** Moves a hand by `off`, `firm` of the way, turned as it is, its elbow where the movement has it. */
function put(rig: Rig, s: "l" | "r", off: Vector3, firm: number): void {
  const [upper, lower, end] = [rig.bones.get(`upperarm_${s}`)!, rig.bones.get(`lowerarm_${s}`)!, rig.bones.get(`hand_${s}`)!];
  end.getWorldQuaternion(hand);
  end.getWorldPosition(wrist);
  upper.getWorldPosition(shoulder);
  lower.getWorldPosition(elbow).sub(shoulder).addScaledVector(shoulder.sub(wrist), 0.5);
  bendLeg(upper, lower, end, wrist.addScaledVector(off, firm), elbow);
  end.quaternion.copy(end.parent!.getWorldQuaternion(parent).invert().multiply(hand));
  end.updateWorldMatrix(false, true);
}
