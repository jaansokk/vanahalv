// Helpers for the shared humanoid rig: binding parts to one skeleton and measuring clips.
import { AnimationClip, AnimationMixer, Bone, Object3D, Skeleton, SkinnedMesh, Vector3 } from "three";

/** Every bone under `root`, by name. */
export function bonesByName(root: Object3D): Map<string, Bone> {
  const bones = new Map<string, Bone>();
  root.traverse((o) => {
    if ((o as Bone).isBone) bones.set(o.name, o as Bone);
  });
  return bones;
}

/**
 * Rebinds a skinned part, such as hair or clothing, that was exported on its own copy of
 * the rig, so it follows the body's bones. Returns the names of any bones the body lacks.
 */
export function bindToSkeleton(part: SkinnedMesh, bones: Map<string, Bone>): string[] {
  const missing: string[] = [];
  const mapped = part.skeleton.bones.map((b) => {
    const found = bones.get(b.name);
    if (!found) missing.push(b.name);
    return found ?? b;
  });
  part.bind(new Skeleton(mapped, part.skeleton.boneInverses), part.bindMatrix);
  return missing;
}

const a = new Vector3();
const b = new Vector3();

/**
 * How fast the ground would have to move under an in-place loop for its feet not to slide,
 * in the model's units per second. Samples the clip, and takes the speed of whichever foot is
 * lower, the one bearing weight, along the model's forward axis (+z).
 */
export function clipGroundSpeed(model: Object3D, clip: AnimationClip, feet: [string, string] = ["ball_l", "ball_r"], samples = 90): number {
  const left = model.getObjectByName(feet[0]);
  const right = model.getObjectByName(feet[1]);
  if (!left || !right) return 0;
  const mixer = new AnimationMixer(model);
  const action = mixer.clipAction(clip);
  action.play();
  const dt = clip.duration / samples;
  let travel = 0;
  let prev: { l: Vector3; r: Vector3 } | null = null;
  for (let i = 0; i <= samples; i++) {
    mixer.setTime(i * dt);
    model.updateMatrixWorld(true);
    const l = model.worldToLocal(left.getWorldPosition(a.clone()));
    const r = model.worldToLocal(right.getWorldPosition(b.clone()));
    if (prev) {
      const planted = l.y < r.y ? "l" : "r";
      travel += Math.abs(planted === "l" ? l.z - prev.l.z : r.z - prev.r.z);
    }
    prev = { l, r };
  }
  action.stop();
  mixer.uncacheRoot(model);
  return travel / clip.duration;
}
