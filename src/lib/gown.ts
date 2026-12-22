// How the nightgown is cut, for the body it hangs on. A nightgown is one garment that hangs from
// her shoulders, so it is cut here as one: rings of points from a small collar at the foot of her
// neck, over her shoulders and down to the hem. Each ring is measured round the body itself as it
// stands with its arms lowered, and stands a little off it. Under her arms the cloth falls: it never
// comes back in under a part of her that stands out, so it shows neither her tummy nor her waist nor
// her seat, and widens a little on its way down into shallow folds. ./drape.ts then hangs it for
// each pose, and ./sleeves.ts puts its sleeves on. A placeholder, not from a pack or a model, and
// not Seto dress. Pure three.js, so it can be tested without a renderer.

import { Matrix4, Vector3, type BufferAttribute, type Object3D, type SkinnedMesh } from "three";
import { bindPlace, boneIndex, skinMatrix } from "./limbs";
import { aimLimb } from "./pose";
import { bonesByName } from "./rig";

/** The nightgown's cut, as trial values. Lengths are shares of her trunk, from her hip joints to the foot of her neck. */
export const CUT = {
  /** How far the cloth stands off her: at the collar and on her shoulders, and from her armpits down. */
  collar: 0.014,
  ease: 0.036,
  /** How many times the cut is evened out, since cloth has no corners, and how near her skin that may bring it. */
  even: 60,
  near: 0.011,
  /** The collar: how tall it is, how far its top at the back is above the foot of her neck, and how steeply it slopes down to the front. */
  collarTall: 0.04,
  collarUp: 0.03,
  slope: 0.42,
  /** Where her armpits are, up her trunk: above this the gown lies on her shoulders, below it falls. */
  armpit: 0.74,
  /** How gently the cloth comes round over her chest in front, from sloping down from the collar to hanging straight: the length that bend is spread over. */
  over: 0.11,
  /** Where its shoulders end and the sleeves take over: at the part of her that follows her arms by more than this. */
  shoulder: 0.3,
  /** How much wider the gown is for each unit it falls: at her sides, in front and behind. */
  flareSide: 0.085,
  flareFront: 0.045,
  flareBack: 0.06,
  /** How far below her knee the hem hangs, as a share of her shin. */
  hem: 0.27,
  /** How far apart its rings are on her shoulders, over the bend of her chest just below them and as far down as `bend`, and from there down. */
  close: 0.03,
  closer: 0.045,
  bend: 0.18,
  spacing: 0.085,
  /** Its folds: how many go round it, and how deep they are at the hem. */
  folds: 9,
  foldDepth: 0.024,
  /** How far her upper arms hang out from straight down as she is measured, in radians. */
  armOut: 0.3,
};

/** How many points go round each ring. */
export const AROUND = 48;

/** The bones the gown hangs from, from the top down. */
export const TRUNK = ["spine_03", "spine_02", "spine_01", "pelvis"] as const;

/** A nightgown cut for one body, before it is hung. */
export interface Pattern {
  /** How many rings it has, collar to hem, each of `AROUND` points, the first in front and the next towards her left. */
  rings: number;
  /** Where each point is with the body at rest, in the body mesh's own space. */
  places: Float32Array;
  /** The share of each `TRUNK` bone each ring hangs from, in that order. */
  trunk: number[][];
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

type Flat = readonly [x: number, z: number];

/** The line drawn tight round some points, seen from above. */
function around(points: readonly Flat[]): Flat[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (from: readonly Flat[]) => {
    const line: Flat[] = [];
    for (const p of from) {
      while (line.length > 1) {
        const [a, b] = [line[line.length - 2]!, line[line.length - 1]!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        line.pop();
      }
      line.push(p);
    }
    return line.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** How far it is from `from` to a line drawn round it, along the direction (`dx`, `dz`). */
function reach(line: readonly Flat[], from: Flat, dx: number, dz: number): number {
  let far = 0;
  line.forEach((a, i) => {
    const b = line[(i + 1) % line.length]!;
    const [ax, az, ex, ez] = [a[0] - from[0], a[1] - from[1], b[0] - a[0], b[1] - a[1]];
    const across = dx * ez - dz * ex;
    if (Math.abs(across) < 1e-12) return;
    const t = (ax * ez - az * ex) / across;
    const along = (ax * dz - az * dx) / across;
    if (along >= -1e-6 && along <= 1 + 1e-6) far = Math.max(far, t);
  });
  return far;
}

/** The value at `x` of the straight line that best fits `line` near there, counting its points for less the further off they are, over about `width`: a line stays as it is and a corner is rounded. */
function bent(line: readonly (readonly [x: number, value: number])[], x: number, width: number): number {
  let [n, sx, sv, sxx, sxv] = [0, 0, 0, 0, 0];
  line.forEach(([at, value], k) => {
    // Each point stands for the cloth halfway to its neighbours.
    const share = Math.abs(line[Math.max(0, k - 1)]![0] - line[Math.min(line.length - 1, k + 1)]![0]) / 2;
    const off = at - x;
    const weight = share * Math.exp(-0.5 * (off / width) ** 2);
    n += weight;
    sx += weight * off;
    sv += weight * value;
    sxx += weight * off * off;
    sxv += weight * off * value;
  });
  return (sxx * sv - sx * sxv) / (n * sxx - sx * sx);
}

/**
 * Cuts a nightgown for the body in `model`, a spare copy standing at rest, whose arms this lowers.
 * Null where its skeleton lacks a bone the gown is measured from.
 */
export function cutGown(model: Object3D): Pattern | null {
  const mesh = model.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh | undefined;
  const bones = bonesByName(model);
  if (!mesh || [...TRUNK, "neck_01", "thigh_l", "calf_l", "foot_l"].some((bone) => boneIndex(mesh, bone) < 0)) return null;
  for (const [side, out] of [["l", 1], ["r", -1]] as const) {
    const [upper, lower] = [bones.get(`upperarm_${side}`), bones.get(`lowerarm_${side}`)];
    if (upper && lower) aimLimb(upper, lower, new Vector3(Math.sin(CUT.armOut) * out, -Math.cos(CUT.armOut), 0));
  }
  model.updateMatrixWorld(true);
  const meshInverse = new Matrix4().copy(mesh.matrixWorld).invert();
  const held = mesh.skeleton.bones.map((_, bone) => skinMatrix(mesh, bone, meshInverse, new Matrix4()));
  const joint = (name: string) => {
    const bone = boneIndex(mesh, name);
    return bindPlace(mesh, bone).applyMatrix4(held[bone]!);
  };
  const [hip, neck, knee, ankle] = ["thigh_l", "neck_01", "calf_l", "foot_l"].map(joint) as [Vector3, Vector3, Vector3, Vector3];
  const trunk = neck.y - hip.y;
  /** How far the cloth stands off her at a height. */
  const easeAt = (y: number) => trunk * mix(CUT.ease, CUT.collar, smooth(CUT.armpit + 0.04, CUT.armpit + 0.24, (y - hip.y) / trunk));

  // Her body with her arms lowered, but for the arms themselves, made fuller by how far the cloth stands off it.
  const position = mesh.geometry.getAttribute("position") as BufferAttribute;
  const normal = mesh.geometry.getAttribute("normal") as BufferAttribute;
  const skinIndex = mesh.geometry.getAttribute("skinIndex") as BufferAttribute;
  const skinWeight = mesh.geometry.getAttribute("skinWeight") as BufferAttribute;
  const arms = mesh.skeleton.bones.map((bone) => /^(upperarm|lowerarm|hand|index|middle|pinky|ring|thumb)_/.test(bone.name));
  const at = Array.from({ length: position.count }, () => new Vector3());
  const arm = new Float32Array(position.count);
  const [p, n, v] = [new Vector3(), new Vector3(), new Vector3()];
  at.forEach((to, i) => {
    n.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const [bone, weight] = [skinIndex.getComponent(i, k), skinWeight.getComponent(i, k)];
      if (weight === 0) continue;
      to.addScaledVector(p.fromBufferAttribute(position, i).applyMatrix4(held[bone]!), weight);
      n.addScaledVector(v.fromBufferAttribute(normal, i).transformDirection(held[bone]!), weight);
      if (arms[bone]) arm[i] = arm[i]! + weight;
    }
    to.addScaledVector(n.normalize(), easeAt(to.y));
  });
  const index = mesh.geometry.getIndex()!;

  // Each ring's height in front of and behind her neck: sloping at the collar, level under her arms.
  const top = neck.y + CUT.collarUp * trunk;
  const armpit = hip.y + CUT.armpit * trunk;
  const hem = knee.y - CUT.hem * (knee.y - ankle.y);
  const heights = [top];
  const down = (to: number, step: number) => {
    const from = heights[heights.length - 1]!;
    const count = Math.max(1, Math.round((from - to) / (step * trunk)));
    for (let k = 1; k <= count; k++) heights.push(mix(from, to, k / count));
  };
  down(armpit, CUT.close);
  down(armpit - CUT.bend * trunk, CUT.closer);
  down(hem, CUT.spacing);

  const rings = heights.length;
  const places = new Float32Array(rings * AROUND * 3);
  const slopes = heights.map((y) => CUT.slope * smooth(armpit, top - CUT.collarTall * trunk, y));
  const way = (a: number): Flat => [Math.sin((a / AROUND) * Math.PI * 2), Math.cos((a / AROUND) * Math.PI * 2)];
  // The line round her where each ring's plane cuts her.
  const lines = heights.map((y, r) => {
    const over = (q: Vector3) => q.y + slopes[r]! * (q.z - neck.z) - y;
    const cut: Flat[] = [];
    for (let f = 0; f < index.count; f += 3) {
      const corners = [index.getX(f), index.getX(f + 1), index.getX(f + 2)];
      if (corners.some((corner) => arm[corner]! > CUT.shoulder)) continue;
      for (let k = 0; k < 3; k++) {
        const [a, b] = [at[corners[k]!]!, at[corners[(k + 1) % 3]!]!];
        const [ya, yb] = [over(a), over(b)];
        if (ya < 0 === yb < 0) continue;
        const t = ya / (ya - yb);
        cut.push([mix(a.x, b.x, t), mix(a.z, b.z, t)]);
      }
    }
    return around(cut);
  });
  // The middle each ring is measured from: from her neck's to her chest's, and that one all the way down, so a line down the gown falls straight.
  const under = heights.findIndex((y) => y <= armpit + 1e-9);
  const deep = (r: number) => {
    const z = lines[r]!.map((q) => q[1]);
    return (Math.max(...z) + Math.min(...z)) / 2;
  };
  const [neckZ, chestZ] = [deep(0), deep(under)];
  const middles = heights.map((_, r): Flat => [0, mix(neckZ, chestZ, Math.min(1, r / under))]);
  const wide = heights.map((_, r) => Float32Array.from({ length: AROUND }, (_, a) => reach(lines[r]!, middles[r]!, ...way(a))));
  const closest = wide.map((ring, r) => ring.map((far) => far - Math.max(0, easeAt(heights[r]!) - CUT.near * trunk)));
  // The cloth falls from the widest place above, a little wider all the way.
  for (let r = under + 1; r < rings; r++) {
    const drop = heights[r - 1]! - heights[r]!;
    for (let a = 0; a < AROUND; a++) {
      const [dx, dz] = way(a);
      const flare = Math.hypot(CUT.flareSide * dx, (dz > 0 ? CUT.flareFront : CUT.flareBack) * dz);
      wide[r]![a] = Math.max(wide[r]![a]!, wide[r - 1]![a]! + flare * drop);
    }
  }
  // Evened out along each line and round each ring, and never drawn in to her skin.
  const even = (get: (was: readonly Float32Array[], r: number, a: number) => number) => {
    const was = wide.map((ring) => ring.slice());
    for (let r = 1; r < rings - 1; r++) for (let a = 0; a < AROUND; a++) wide[r]![a] = Math.max(closest[r]![a]!, get(was, r, a));
  };
  for (let pass = 0; pass < CUT.even; pass++) {
    even((was, r, a) => (was[r]![a]! + mix(was[r - 1]![a]!, was[r + 1]![a]!, (heights[r - 1]! - heights[r]!) / (heights[r - 1]! - heights[r + 1]!))) / 2);
    even((was, r, a) => (was[r]![(a + 1) % AROUND]! + 2 * was[r]![a]! + was[r]![(a + AROUND - 1) % AROUND]!) / 4);
  }

  // Over her chest the rings lie close, so there the cloth is rounded by how far apart they are in
  // height, and where that would draw it in to her skin it is lifted off with the cloth round it.
  for (let a = 0; a < AROUND; a++) {
    const [, dz] = way(a);
    if (dz <= 0) continue;
    const width = CUT.over * trunk;
    const line = wide.map((ring, r) => [heights[r]! - slopes[r]! * (middles[r]![1] + dz * ring[a]! - neck.z), ring[a]!] as const);
    const round = line.map(([y]) => bent(line, y, width));
    const short = round.map((far, r) => Math.max(0, closest[r]![a]! - far));
    for (let r = 1; r < rings - 1; r++) {
      const lifted = Math.max(...short.map((far, k) => far * Math.exp(-0.5 * ((line[k]![0] - line[r]![0]) / width) ** 2)));
      wide[r]![a] = Math.max(closest[r]![a]!, mix(line[r]![1], round[r]! + lifted, dz * dz));
    }
  }

  heights.forEach((y, r) => {
    const fold = CUT.foldDepth * trunk * smooth(armpit, hem, y);
    for (let a = 0; a < AROUND; a++) {
      const [dx, dz] = way(a);
      // Folds stand out from the cloth and are not cut into it. They are not all alike, or it is a fluted column.
      const turn = (a / AROUND) * Math.PI * 2;
      const wave = 0.5 + 0.5 * Math.cos(CUT.folds * turn + 0.9 * Math.sin(2 * turn + 0.6));
      const far = wide[r]![a]! + fold * wave * (0.7 + 0.3 * Math.cos(3 * turn + 1));
      const [x, z] = [middles[r]![0] + dx * far, middles[r]![1] + dz * far];
      places.set([x, y - slopes[r]! * (z - neck.z), z], (r * AROUND + a) * 3);
    }
  });

  // Which bones a ring hangs from, by its height among their joints.
  const joints = ["spine_03", "spine_02", "spine_01"].map((name) => joint(name).y);
  const marks: readonly (readonly [number, readonly number[]])[] = [
    [mix(joints[0]!, neck.y, 0.45), [1, 0, 0, 0]],
    [joints[0]!, [0.5, 0.5, 0, 0]],
    [joints[1]!, [0, 0.55, 0.45, 0]],
    [joints[2]!, [0, 0, 0.4, 0.6]],
    [hip.y, [0, 0, 0, 1]],
  ];
  const shares = heights.map((y) => {
    const low = marks.findIndex(([height]) => height <= y);
    if (low === 0) return [...marks[0]![1]];
    if (low < 0) return [...marks[marks.length - 1]![1]];
    const [a, b] = [marks[low - 1]!, marks[low]!];
    const t = (a[0] - y) / (a[0] - b[0]);
    return a[1].map((share, k) => mix(share, b[1][k]!, t));
  });
  return { rings, places, trunk: shares };
}
