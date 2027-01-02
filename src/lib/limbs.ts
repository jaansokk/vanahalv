// Measuring the body in the pose it is bound in: where its joints are, how thick an arm or a leg is
// along its length, and which bones a point of it follows. What she wears is cut from these measures
// (./drape.ts, ./wellies.ts, ./sleeves.ts), so clothing fits the body it is given and follows a
// reshaped body's bones (./reshape.ts) as the body itself does. Pure three.js, so it can be tested
// without a renderer.

import { Matrix4, Vector3, type BufferAttribute, type BufferGeometry, type Object3D, type SkinnedMesh } from "three";

const m = new Matrix4();

/** Where a bone's joint is in the pose the body is bound in, in the mesh's own space. */
export function bindPlace(mesh: SkinnedMesh, bone: number, to = new Vector3()): Vector3 {
  // A point at the bone in bind space is what the bone's inverse takes to the bone's own origin.
  m.multiplyMatrices(mesh.skeleton.boneInverses[bone]!, mesh.bindMatrix).invert();
  return to.setFromMatrixPosition(m);
}

/** The number of a bone in the mesh's skeleton by its name, or -1. */
export function boneIndex(mesh: SkinnedMesh, name: string): number {
  return mesh.skeleton.bones.findIndex((bone) => bone.name === name);
}

/**
 * What takes a point from the pose the body is bound in to where a bone holds it now, in the mesh's
 * own space: the bone's share of the skinning. `meshInverse` is the inverse of the mesh's place in
 * the world, worked out once for a pose.
 */
export function skinMatrix(mesh: SkinnedMesh, bone: number, meshInverse: Matrix4, to: Matrix4): Matrix4 {
  return to.multiplyMatrices(meshInverse, mesh.skeleton.bones[bone]!.matrixWorld).multiply(mesh.skeleton.boneInverses[bone]!).multiply(mesh.bindMatrix);
}

/**
 * For a copy of the body standing at rest, what takes a point from the pose it is bound in to where
 * each bone holds it, by the bone's name. A reshaped body's bones each have a scale of their own
 * (./reshape.ts), so at rest it is not where it is bound.
 */
export function restOf(model: Object3D): (bone: string) => Matrix4 | undefined {
  model.updateMatrixWorld(true);
  const held = new Map<string, Matrix4>();
  model.traverse((o) => {
    const mesh = o as SkinnedMesh;
    if (!mesh.isSkinnedMesh || held.size) return;
    const meshInverse = new Matrix4().copy(mesh.matrixWorld).invert();
    mesh.skeleton.bones.forEach((bone, i) => held.set(bone.name, skinMatrix(mesh, i, meshInverse, new Matrix4())));
  });
  return (bone) => held.get(bone);
}

/** How much of a point of the mesh follows any of `bones`, by their numbers. */
export function weightOn(geometry: BufferGeometry, point: number, bones: readonly number[]): number {
  const skinIndex = geometry.getAttribute("skinIndex") as BufferAttribute;
  const skinWeight = geometry.getAttribute("skinWeight") as BufferAttribute;
  let weight = 0;
  for (let k = 0; k < 4; k++) if (bones.includes(skinIndex.getComponent(point, k))) weight += skinWeight.getComponent(point, k);
  return weight;
}

/** The points of the mesh that mainly follow `bones`: more than `share` of each. */
export function pointsOn(geometry: BufferGeometry, bones: readonly number[], share = 0.5): number[] {
  const count = geometry.getAttribute("position").count;
  const points: number[] = [];
  for (let i = 0; i < count; i++) if (weightOn(geometry, i, bones) > share) points.push(i);
  return points;
}

/**
 * A limb as something cloth lies over: a rounded rod that follows one bone, in the pose the body is
 * bound in. It is measured at stations evenly spaced along `axis` from `from`, the first `start`
 * along it and each `step` after the last. A station's cross-section is an ellipse about its own
 * centre, with one radius along `across` and one along `along`, both square to the axis. Both ends
 * are rounded off.
 */
export interface Limb {
  /** The bone it follows, by its number in the skeleton. */
  bone: number;
  from: Vector3;
  axis: Vector3;
  across: Vector3;
  along: Vector3;
  start: number;
  step: number;
  /** For each station: its centre across and along, and its radius across and along. */
  stations: Float32Array;
  /** A sphere that holds all of it: its centre, and its radius. */
  centre: Vector3;
  reach: number;
}

const v = new Vector3();

/**
 * Measures a limb from points in bind space: `count` stations along the line from `a` to `b`, from
 * the first of the points along it to the last. Each station's ellipse holds every point near it.
 * `across` is a direction to measure its width in, made square to the line.
 */
export function limbOf(bone: number, a: Vector3, b: Vector3, across: Vector3, points: ArrayLike<number>, count = 7): Limb {
  const axis = b.clone().sub(a).normalize();
  const u = across.clone().addScaledVector(axis, -across.dot(axis)).normalize();
  const w = axis.clone().cross(u);
  const total = points.length / 3;
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < total; i++) {
    const t = v.set(points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!).sub(a).dot(axis);
    low = Math.min(low, t);
    high = Math.max(high, t);
  }
  const step = (high - low) / (count - 1);
  const stations = new Float32Array(count * 4);
  const box = Array.from({ length: count }, () => [Infinity, -Infinity, Infinity, -Infinity] as [number, number, number, number]);
  // A point counts for the stations either side of it, so no station is measured from too few.
  const near = (t: number) => [Math.max(0, Math.floor((t - low) / step)), Math.min(count - 1, Math.ceil((t - low) / step))];
  const each = (visit: (k: number, x: number, y: number) => void) => {
    for (let i = 0; i < total; i++) {
      v.set(points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!).sub(a);
      for (const k of near(v.dot(axis))) visit(k, v.dot(u), v.dot(w));
    }
  };
  each((k, x, y) => {
    const s = box[k]!;
    s[0] = Math.min(s[0], x);
    s[1] = Math.max(s[1], x);
    s[2] = Math.min(s[2], y);
    s[3] = Math.max(s[3], y);
  });
  box.forEach((s, k) => stations.set([(s[0] + s[1]) / 2, (s[2] + s[3]) / 2, Math.max(1e-4, (s[1] - s[0]) / 2), Math.max(1e-4, (s[3] - s[2]) / 2)], k * 4));
  // An ellipse as wide and as deep as the points still leaves their corners out: grow it to hold them.
  const grow = new Float32Array(count).fill(1);
  each((k, x, y) => {
    grow[k] = Math.max(grow[k]!, Math.hypot((x - stations[k * 4]!) / stations[k * 4 + 2]!, (y - stations[k * 4 + 1]!) / stations[k * 4 + 3]!));
  });
  let wide = 0;
  for (let k = 0; k < count; k++) {
    stations[k * 4 + 2] = stations[k * 4 + 2]! * grow[k]!;
    stations[k * 4 + 3] = stations[k * 4 + 3]! * grow[k]!;
    wide = Math.max(wide, Math.hypot(stations[k * 4]!, stations[k * 4 + 1]!) + Math.max(stations[k * 4 + 2]!, stations[k * 4 + 3]!));
  }
  const centre = a.clone().addScaledVector(axis, (low + high) / 2);
  return { bone, from: a.clone(), axis, across: u, along: w, start: low, step, stations, centre, reach: Math.hypot((high - low) / 2 + wide, wide) };
}

/**
 * Measures the limb that follows `bone` towards `child` from the body's own mesh: from its points
 * that mainly follow `bone`, or any of `family` with it. Null where the skeleton lacks either bone.
 */
export function bodyLimb(mesh: SkinnedMesh, bone: string, child: string, family: readonly string[] = [], count = 7): Limb | null {
  const [b, c] = [boneIndex(mesh, bone), boneIndex(mesh, child)];
  if (b < 0 || c < 0) return null;
  const position = mesh.geometry.getAttribute("position") as BufferAttribute;
  const bones = [b, ...family.map((name) => boneIndex(mesh, name)).filter((i) => i >= 0)];
  const points = pointsOn(mesh.geometry, bones).flatMap((i) => [position.getX(i), position.getY(i), position.getZ(i)]);
  if (points.length < 9) return null;
  const [from, to] = [bindPlace(mesh, b), bindPlace(mesh, c)];
  // Width is measured side to side unless the limb itself lies that way, as an arm held out does.
  const across = Math.abs(to.clone().sub(from).normalize().x) > 0.7 ? new Vector3(0, 0, 1) : new Vector3(1, 0, 0);
  return limbOf(b, from, to, across, points, count);
}

/**
 * Whether a point in bind space is inside a limb, or within `margin` of it. Past either end the limb
 * is rounded off over the length of its radius there. It runs thousands of times for a picture, so it
 * makes nothing, not even a list to take numbers apart from.
 */
export function insideLimb(limb: Limb, x: number, y: number, z: number, margin = 0): boolean {
  const { from, axis, across, along, stations } = limb;
  const dx = x - from.x;
  const dy = y - from.y;
  const dz = z - from.z;
  const last = stations.length / 4 - 1;
  const t = (dx * axis.x + dy * axis.y + dz * axis.z - limb.start) / limb.step;
  const k = Math.min(last - 1, Math.max(0, Math.floor(t)));
  const f = Math.min(1, Math.max(0, t - k));
  const p = k * 4;
  const q = k * 4 + 4;
  let ru = stations[p + 2]! + (stations[q + 2]! - stations[p + 2]!) * f + margin;
  let rv = stations[p + 3]! + (stations[q + 3]! - stations[p + 3]!) * f + margin;
  // Past an end: a cap as long as the limb is thick there.
  const past = (t < 0 ? -t : t > last ? t - last : 0) * limb.step;
  if (past > 0) {
    const cap = Math.min(ru, rv);
    if (past >= cap) return false;
    const less = Math.sqrt(1 - (past / cap) ** 2);
    ru *= less;
    rv *= less;
  }
  const a = (dx * across.x + dy * across.y + dz * across.z - (stations[p]! + (stations[q]! - stations[p]!) * f)) / ru;
  const b = (dx * along.x + dy * along.y + dz * along.z - (stations[p + 1]! + (stations[q + 1]! - stations[p + 1]!) * f)) / rv;
  return a * a + b * b < 1;
}

/**
 * Moves a point in bind space, given as three numbers in `point`, straight out from a limb's middle
 * line to `margin` beyond its surface, where it is nearer than that. Says whether it moved.
 */
export function outOfLimb(limb: Limb, point: Float32Array | number[], margin = 0): boolean {
  const { from, axis, across, along, stations } = limb;
  const dx = point[0]! - from.x;
  const dy = point[1]! - from.y;
  const dz = point[2]! - from.z;
  const last = stations.length / 4 - 1;
  const t = (dx * axis.x + dy * axis.y + dz * axis.z - limb.start) / limb.step;
  const k = Math.min(last - 1, Math.max(0, Math.floor(t)));
  const f = Math.min(1, Math.max(0, t - k));
  const p = k * 4;
  const q = k * 4 + 4;
  let ru = stations[p + 2]! + (stations[q + 2]! - stations[p + 2]!) * f + margin;
  let rv = stations[p + 3]! + (stations[q + 3]! - stations[p + 3]!) * f + margin;
  const past = (t < 0 ? -t : t > last ? t - last : 0) * limb.step;
  if (past > 0) {
    const cap = Math.min(ru, rv);
    if (past >= cap) return false;
    const less = Math.sqrt(1 - (past / cap) ** 2);
    ru *= less;
    rv *= less;
  }
  const a = dx * across.x + dy * across.y + dz * across.z - (stations[p]! + (stations[q]! - stations[p]!) * f);
  const b = dx * along.x + dy * along.y + dz * along.z - (stations[p + 1]! + (stations[q + 1]! - stations[p + 1]!) * f);
  const depth = Math.hypot(a / ru, b / rv);
  if (depth >= 1) return false;
  // From the very middle there is no way out to prefer: take the limb's own `along`.
  const more = depth > 1e-6 ? 1 / depth - 1 : 0;
  const [ma, mb] = depth > 1e-6 ? [a * more, b * more] : [0, rv];
  point[0] = point[0]! + across.x * ma + along.x * mb;
  point[1] = point[1]! + across.y * ma + along.y * mb;
  point[2] = point[2]! + across.z * ma + along.z * mb;
  return true;
}

/** A limb's centre and its radius across and along at `t`, a distance along its axis from `from`: for cutting clothing round it. */
export function limbAt(limb: Limb, t: number): { centre: Vector3; across: number; along: number } {
  const last = limb.stations.length / 4 - 1;
  const at = Math.min(last, Math.max(0, (t - limb.start) / limb.step));
  const k = Math.min(last - 1, Math.floor(at));
  const f = at - k;
  const s = limb.stations;
  const mix = (i: number) => s[k * 4 + i]! + (s[k * 4 + 4 + i]! - s[k * 4 + i]!) * f;
  const centre = limb.from.clone().addScaledVector(limb.axis, t).addScaledVector(limb.across, mix(0)).addScaledVector(limb.along, mix(1));
  return { centre, across: mix(2), along: mix(3) };
}
