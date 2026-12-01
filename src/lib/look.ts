// Where Elli looks: pure maths, kept apart from React and the rig so it can be tested.
import { Quaternion, Vector3 } from "three";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface LookTarget {
  id: string;
  /** The point to look at, in world space. */
  position: Vec3;
}

const DEG = Math.PI / 180;

export const LOOK = {
  /** Targets further than this, measured on the ground, are ignored. */
  range: 4,
  /** Another target must be this much nearer before Elli looks away from the current one. */
  keepMargin: 0.5,
  maxYaw: 75 * DEG,
  maxPitchUp: 25 * DEG,
  maxPitchDown: 40 * DEG,
  /** Targets further behind her than this are let go rather than twisted towards. */
  behind: 125 * DEG,
  /** How the turn is shared along the chain, from the chest up. The shares add up to one. */
  chain: [
    ["spine_03", 0.2],
    ["neck_01", 0.35],
    ["Head", 0.45],
  ] as const,
};

/**
 * The nearest target within range of `from`, measured on the ground. The current target is
 * kept unless another is clearly nearer, so Elli doesn't flick between two close targets.
 */
export function pickTarget(
  from: Vec3,
  targets: readonly LookTarget[],
  currentId: string | null,
  range = LOOK.range,
  margin = LOOK.keepMargin,
): LookTarget | null {
  let best: LookTarget | null = null;
  let bestDist = Infinity;
  let current: { target: LookTarget; dist: number } | null = null;
  for (const t of targets) {
    const d = Math.hypot(t.position.x - from.x, t.position.z - from.z);
    if (d > range) continue;
    if (t.id === currentId) current = { target: t, dist: d };
    if (d < bestDist) {
      best = t;
      bestDist = d;
    }
  }
  if (current && best && best.id !== current.target.id && bestDist > current.dist - margin) return current.target;
  return best;
}

/** Wraps an angle to (-π, π]. */
export function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/**
 * The head's turn towards `target`, relative to the way Elli faces. Yaw follows the slice's
 * convention: a yaw of 0 faces +z and positive yaw turns towards +x. Pitch is positive up.
 * Weight falls to zero for targets behind her.
 */
export function lookAngles(head: Vec3, facingYaw: number, target: Vec3): { yaw: number; pitch: number; weight: number } {
  const dx = target.x - head.x;
  const dz = target.z - head.z;
  const flat = Math.hypot(dx, dz);
  if (flat < 1e-4) return { yaw: 0, pitch: 0, weight: 0 };
  const rel = wrapAngle(Math.atan2(dx, dz) - facingYaw);
  const elevation = Math.atan2(target.y - head.y, flat);
  return {
    yaw: Math.max(-LOOK.maxYaw, Math.min(LOOK.maxYaw, rel)),
    pitch: Math.max(-LOOK.maxPitchDown, Math.min(LOOK.maxPitchUp, elevation)),
    weight: Math.abs(rel) > LOOK.behind ? 0 : 1,
  };
}

const UP = new Vector3(0, 1, 0);
const right = new Vector3();
const qYaw = new Quaternion();
const qPitch = new Quaternion();

/**
 * The world-space rotation that turns a head facing `facingYaw` by `yaw`, then tilts it by
 * `pitch` about its new right-hand axis.
 */
export function lookRotation(facingYaw: number, yaw: number, pitch: number, out = new Quaternion()): Quaternion {
  qYaw.setFromAxisAngle(UP, yaw);
  // The local +x axis after the turn. Rotating about it by -pitch lifts the gaze.
  const turned = facingYaw + yaw;
  right.set(Math.cos(turned), 0, -Math.sin(turned));
  qPitch.setFromAxisAngle(right, -pitch);
  return out.multiplyQuaternions(qPitch, qYaw);
}

/** Frame-rate independent easing of `current` towards `target`. */
export function damp(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}
