// Skeletons and poses. A pose turns bones by degrees about the animal's own axes as it stands: x to
// its left, y up, z ahead. So `[20, 0, 0]` on any bone nods it down, whatever way the bone points, and
// a pack's skeleton is posed the same way as one made here. Legs are set by where their feet are.

import { Matrix4, Quaternion, Vector3 } from "three";

const DEG = Math.PI / 180;
const quat = (turn) => {
  if (turn instanceof Quaternion) return turn.clone();
  const [x = 0, y = 0, z = 0] = turn;
  // Nod, then turn, then tilt, each about the animal's axes.
  const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), y * DEG);
  q.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), x * DEG));
  return q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), z * DEG));
};

/** A skeleton from `{ name: { parent, at: [x, y, z] } }`, each joint where it stands, parents before children. */
export function makeRig(bones) {
  const names = Object.keys(bones);
  const rest = {};
  for (const n of names) {
    const { parent = null, at } = bones[n];
    if (parent && !rest[parent]) throw new Error(`${n} comes before its parent ${parent}`);
    const world = new Vector3(...at);
    rest[n] = { parent, t: parent ? world.clone().sub(rest[parent].wt) : world.clone(), q: new Quaternion(), s: new Vector3(1, 1, 1), wt: world, wq: new Quaternion() };
  }
  return { names, rest };
}

/** A pose of every bone: its place, turn and size in its parent, as a clip's keys hold them. */
export const restPose = (rig) => Object.fromEntries(rig.names.map((n) => [n, { t: rig.rest[n].t.clone(), q: rig.rest[n].q.clone(), s: rig.rest[n].s.clone() }]));

/** Where every bone of a pose stands, in the animal's space. */
export function worldOf(rig, pose) {
  const world = {};
  for (const n of rig.names) {
    const m = new Matrix4().compose(pose[n].t, pose[n].q, pose[n].s);
    const parent = rig.rest[n].parent;
    world[n] = parent ? new Matrix4().multiplyMatrices(world[parent], m) : rig.outer ? new Matrix4().multiplyMatrices(rig.outer, m) : m;
  }
  return world;
}

const placeOf = (m) => new Vector3().setFromMatrixPosition(m);
const turnOf = (m) => {
  const q = new Quaternion();
  m.decompose(new Vector3(), q, new Vector3());
  return q;
};

/** Turns bone `n` by `turn` about the animal's axes, carried along by the bones above it. */
export function turnBone(rig, pose, n, turn) {
  const r = rig.rest[n];
  if (!r) throw new Error(`no bone ${n}`);
  const local = r.wq.clone().invert().multiply(quat(turn)).multiply(r.wq);
  pose[n].q.multiply(local);
}

/** Turns bone `n` so that `child`, a joint further along it, points at `to`. */
function aim(rig, pose, n, child, to) {
  const world = worldOf(rig, pose);
  const at = placeOf(world[n]);
  const now = placeOf(world[child]).sub(at).normalize();
  const want = to.clone().sub(at).normalize();
  const turn = new Quaternion().setFromUnitVectors(now, want);
  const parent = rig.rest[n].parent;
  const pq = parent ? turnOf(world[parent]) : new Quaternion();
  const wq = turnOf(world[n]);
  pose[n].q.copy(pq.invert().multiply(turn.multiply(wq)));
}

/** Sets the way bone `n` faces to its turn at rest, turned by `turn` about the animal's axes. */
export function faceBone(rig, pose, n, turn) {
  const world = worldOf(rig, pose);
  const parent = rig.rest[n].parent;
  const pq = parent ? turnOf(world[parent]) : new Quaternion();
  pose[n].q.copy(pq.invert().multiply(quat(turn).multiply(rig.rest[n].wq)));
}

/**
 * Bends a leg so its foot stands at `foot.at`.
 * `leg` is `{ upper, lower, ankle, foot, bend }`: `upper` and `lower` are the two bones that bend, `bend`
 * is 1 where the joint between them points ahead, as a hind knee, and -1 where it points back, as an
 * elbow. `foot` is the last bone, the paw or hoof. A leg with one more bone between, a hind leg's
 * long foot bone, names it as `ankle`.
 * `foot` in the pose is `{ at: [x, y, z], pitch, ankle }`: where the foot's joint stands, how far its toes
 * tip down from how they stand at rest, and how far the ankle's bone leans from rest, in degrees.
 * Returns how far, in metres, the foot fell short of where it was to stand.
 */
export function plant(rig, pose, leg, { at, pitch = 0, ankle = 0, yaw = 0, splay = 0 }) {
  const goal = new Vector3(...at);
  let end = goal.clone();
  const last = leg.ankle ?? leg.foot;
  if (leg.ankle) {
    const arm = rig.rest[leg.foot].wt.clone().sub(rig.rest[leg.ankle].wt);
    end = goal.clone().sub(arm.applyQuaternion(quat([ankle, yaw, splay])));
  }
  let world = worldOf(rig, pose);
  const hip = placeOf(world[leg.upper]);
  const [a, b] = [placeOf(world[leg.lower]).distanceTo(hip), placeOf(world[last]).distanceTo(placeOf(world[leg.lower]))];
  const to = end.clone().sub(hip);
  const full = (a + b) * 0.999;
  const d = Math.min(Math.max(to.length(), Math.abs(a - b) * 1.001), full);
  const short = Math.max(0, to.length() - full);
  to.normalize();
  const along = (a * a - b * b + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, a * a - along * along));
  // The joint stands out ahead or behind, square to the line from hip to ankle, and turns out with the leg.
  const pole = new Vector3(Math.sin((leg.out ?? 0) * DEG), 0, Math.cos((leg.out ?? 0) * DEG)).multiplyScalar(leg.bend);
  if (leg.pole) pole.set(...leg.pole);
  pole.addScaledVector(to, -pole.dot(to)).normalize();
  const knee = hip.clone().addScaledVector(to, along).addScaledVector(pole, out);
  aim(rig, pose, leg.upper, leg.lower, knee);
  aim(rig, pose, leg.lower, last, hip.clone().addScaledVector(to, d));
  if (leg.ankle) faceBone(rig, pose, leg.ankle, [ankle, yaw, splay]);
  if (leg.foot) faceBone(rig, pose, leg.foot, [pitch, yaw, splay]);
  return short;
}

/**
 * A pose from what a clip says at a moment:
 * - `move`: `{ bone: [x, y, z] }`, metres from where it stands at rest, along the animal's axes. For the root or hips.
 * - `turn`: `{ bone: [nod, turn, tilt] }`, degrees. Nod is about x, and tips what is ahead down.
 * - `size`: `{ bone: number or [x, y, z] }`, a scale. Use it only to tuck something away.
 * - `feet`: `{ leg: { at, pitch, ankle } }`, as `plant` takes it, set after everything else.
 * `from` is the pose it starts from, the rest pose by default.
 */
export function poseOf(rig, legs, { move = {}, turn = {}, size = {}, feet = {} }, from = null, trouble = null) {
  const pose = from ? Object.fromEntries(rig.names.map((n) => [n, { t: from[n].t.clone(), q: from[n].q.clone(), s: from[n].s.clone() }])) : restPose(rig);
  for (const [n, by] of Object.entries(move)) {
    const parent = rig.rest[n].parent;
    const pq = parent ? rig.rest[parent].wq.clone() : rig.outer ? turnOf(rig.outer) : new Quaternion();
    const scale = parent || rig.outer ? (rig.rest[parent]?.ws ?? rig.outerScale ?? 1) : 1;
    pose[n].t.add(new Vector3(...by).applyQuaternion(pq.invert()).divideScalar(scale));
  }
  for (const [n, by] of Object.entries(turn)) turnBone(rig, pose, n, by);
  for (const [n, by] of Object.entries(size)) pose[n].s.multiply(Array.isArray(by) ? new Vector3(...by) : new Vector3(by, by, by));
  for (const [name, foot] of Object.entries(feet)) {
    if (!legs[name]) throw new Error(`no leg ${name}`);
    const short = plant(rig, pose, legs[name], foot);
    if (short > 1e-4) trouble?.(name, short);
  }
  return pose;
}
