// How the grown body becomes a child's on the shared rig, as a trial of the character's design
// (./figure.ts). The grown body is about 7.6 heads tall, with long legs, wide hips, a narrow waist
// and a bust, so a smaller copy of it is a small woman, not a child. A child keeps a head near the
// grown size on a much smaller body, with shorter legs for her height, narrow hips, no waist, a flat
// chest and thin limbs. Each bone is given its own scale, along it and across it, which shapes the
// part of the body that follows it and moves the joints below it, and the chest is smoothed in the
// mesh itself. The clips still fit: they turn bones, and the one place they move, the hips, is
// brought to her leg length. No mesh was made by a model; the shape numbers are Claude's, from
// growth tables and figure-drawing guides, for Jaan to judge.

import { BufferAttribute, Vector3, type AnimationClip, type Bone, type BufferGeometry, type Object3D, type SkinnedMesh } from "three";
import type { FigureId, Weight } from "./figure";

/**
 * A child's shape, as trial values. The widths and lengths are shares of the grown body's at her
 * size: 1 leaves a part as it is on a body scaled to her trunk.
 */
export interface Shape {
  /** Her height in heads, chin to crown. The grown body is about 7.6. */
  heads: number;
  /** How high her hip joints are, as a share of her height. The grown body's are at 0.53. */
  legs: number;
  /** Her hips, across and front to back. */
  hips: number;
  seat: number;
  /** Her waist, across and front to back: more than 1 fills the grown body's waist in. */
  waist: number;
  belly: number;
  /** Her ribs, across and front to back. */
  ribs: number;
  /** How far her shoulders stand out from her neck. */
  shoulders: number;
  /** Her neck's thickness and its length. */
  neck: number;
  neckLength: number;
  /** Her head across, as a share of the grown head's shape at her head's size: more than 1 is a rounder face. */
  face: number;
  /** Her arms' thickness and length, and her hands. */
  arm: number;
  armLength: number;
  hand: number;
  /** Her fingers' length and their thickness, each as a share of what her hand's size gives them. */
  finger: number;
  fingerThick: number;
  /** Her thighs' and calves' thickness, and her feet. */
  thigh: number;
  calf: number;
  foot: number;
}

export const SHAPES: Readonly<Record<Exclude<FigureId, "adult">, Shape>> = Object.freeze({
  "child-10": { heads: 6.7, legs: 0.52, hips: 0.78, seat: 0.84, waist: 1.06, belly: 1.03, ribs: 0.94, shoulders: 0.9, neck: 0.82, neckLength: 0.92, face: 1, arm: 0.76, armLength: 0.99, hand: 0.94, finger: 0.92, fingerThick: 1.05, thigh: 0.78, calf: 0.82, foot: 0.97 },
  "child-8": { heads: 6.3, legs: 0.505, hips: 0.76, seat: 0.83, waist: 1.08, belly: 1.06, ribs: 0.93, shoulders: 0.88, neck: 0.8, neckLength: 0.88, face: 1, arm: 0.74, armLength: 0.97, hand: 0.93, finger: 0.86, fingerThick: 1.1, thigh: 0.76, calf: 0.8, foot: 0.96 },
  "child-6": { heads: 5.9, legs: 0.49, hips: 0.75, seat: 0.82, waist: 1.1, belly: 1.09, ribs: 0.92, shoulders: 0.86, neck: 0.78, neckLength: 0.7, face: 1, arm: 0.72, armLength: 0.96, hand: 0.92, finger: 0.8, fingerThick: 1.18, thigh: 0.74, calf: 0.78, foot: 0.95 },
});

/**
 * The body-mass index a fuller child is tuned towards, in kg/m²: the median for girls of six in the
 * WHO 2007 growth reference, 15.3, whose weight is 20.2 kg at 1.15 m. The body's weight is its
 * mesh's volume at about a child's density, `DENSITY` kilograms a litre.
 */
export const MEDIAN_INDEX = 15.3;
export const DENSITY = 1.04;

/**
 * What a fuller build is, as trial values: each width of the slight shape times its number here,
 * and the rest of the shape as it is. The slight six-year-old's mesh weighs about 15 kg, an index
 * of 11.7, far under the median. A child of six carries more as a round tummy, soft upper arms and
 * thighs and a rounder face, not as a grown woman's waist and hips, so her belly and her limbs gain
 * more than her hips, and her lengths nothing: her height and her joints' heights stay. Her neck
 * gains most of all, not for weight: a child's is about half as far round as her head, and the grown
 * body's scaled to her size is a stalk under it. Where her tummy lies, front to back, is ./sculpt.ts's.
 */
export const FULLER: Readonly<Partial<Record<keyof Shape, number>>> = Object.freeze({
  belly: 1.3,
  waist: 1.15,
  seat: 1.18,
  hips: 1.06,
  ribs: 1.13,
  shoulders: 1.04,
  neck: 1.58,
  face: 1.04,
  arm: 1.32,
  thigh: 1.2,
  calf: 1.14,
});

/** A shape with a fuller build: `FULLER` over the slight one. */
export function fuller(shape: Shape): Shape {
  const to = { ...shape };
  for (const [part, more] of Object.entries(FULLER) as [keyof Shape, number][]) to[part] = shape[part] * more;
  return to;
}

/** A figure's shape at a weight, or null for the grown Elli, who is the body as it is whatever the weight. */
export function shapeOf(id: FigureId, weight: Weight): Shape | null {
  if (id === "adult") return null;
  return weight === "fuller" ? fuller(SHAPES[id]) : SHAPES[id];
}

/** The grown body is 1.77 m tall, and the grown Elli about 1.66 m: this much of it. */
export const GROWN_SCALE = 0.94;

/** How much of a head, chin to crown, lies below the head's joint, as a share of what lies above it. */
const CHIN = 0.07;

/** A bone's own scale: across it, along it, and across it front to back. */
export type BoneScale = readonly [number, number, number];

/** What turns the grown body into a figure. */
export interface Reshape {
  /** The scale of the whole model, to stand at her height. */
  scale: number;
  /** Each bone's own scale, by name. A bone left out keeps the grown body's. */
  bones: ReadonlyMap<string, BoneScale>;
  /** Her hips' height in the clips and at rest, as a share of the grown body's. */
  hips: number;
}

/** The grown Elli: the body as it is. */
export const GROWN: Reshape = Object.freeze({ scale: GROWN_SCALE, bones: new Map<string, BoneScale>(), hips: 1 });

const FINGERS = ["index", "middle", "pinky", "ring", "thumb"].flatMap((f) => ["01", "02", "03", "04_leaf"].map((n) => `${f}_${n}`));

/** The scales a shape gives the bones, with her legs `leg` long and her head `head` large for her size. */
function boneScales(shape: Shape, leg: number, head: number): Map<string, BoneScale> {
  const bones = new Map<string, BoneScale>([
    ["pelvis", [shape.hips, 1, shape.seat]],
    ["spine_01", [shape.waist, 1, shape.belly]],
    ["spine_02", [(shape.waist + shape.ribs) / 2, 1, (shape.belly + shape.ribs) / 2]],
    ["spine_03", [shape.ribs, 1, shape.ribs]],
    ["neck_01", [shape.neck, shape.neckLength, shape.neck]],
    ["Head", [head * shape.face, head, head]],
  ]);
  for (const side of ["l", "r"]) {
    bones.set(`clavicle_${side}`, [1, shape.shoulders, 1]);
    bones.set(`upperarm_${side}`, [shape.arm, shape.armLength, shape.arm]);
    bones.set(`lowerarm_${side}`, [shape.arm, shape.armLength, shape.arm]);
    bones.set(`hand_${side}`, [shape.hand, shape.hand, shape.hand]);
    const thick = shape.hand * shape.fingerThick;
    for (const finger of FINGERS) bones.set(`${finger}_${side}`, [thick, shape.hand * shape.finger, thick]);
    bones.set(`thigh_${side}`, [shape.thigh, leg, shape.thigh]);
    bones.set(`calf_${side}`, [shape.calf, leg, shape.calf]);
    for (const bone of ["foot", "ball", "ball_leaf"]) bones.set(`${bone}_${side}`, [shape.foot, shape.foot, shape.foot]);
  }
  return bones;
}

function bonesOf(model: Object3D): Map<string, Bone> {
  const bones = new Map<string, Bone>();
  model.traverse((o) => {
    if ((o as Bone).isBone) bones.set(o.name, o as Bone);
  });
  return bones;
}

function bodyMesh(model: Object3D): SkinnedMesh | null {
  let found: SkinnedMesh | null = null;
  model.traverse((o) => {
    if (!found && (o as SkinnedMesh).isSkinnedMesh) found = o as SkinnedMesh;
  });
  return found;
}

const at = new Vector3();

/** How high a bone stands in the model's own frame, as it is posed now. */
function heightOf(model: Object3D, bone: Bone): number {
  return model.worldToLocal(bone.getWorldPosition(at)).y;
}

/**
 * Gives each bone its own scale, in place. A bone's scale shapes what follows that bone and moves
 * the joints below it, and goes no further: each bone below takes its parent's scale off again
 * before its own turn, so a thin thigh does not shear the calf that bends under it. Bones not named
 * keep a scale of 1.
 */
export function scaleBones(model: Object3D, scales: ReadonlyMap<string, BoneScale>): void {
  for (const bone of bonesOf(model).values()) {
    const s = scales.get(bone.name);
    bone.scale.set(s?.[0] ?? 1, s?.[1] ?? 1, s?.[2] ?? 1);
    const parent = bone.parent as Bone | null;
    if (!parent?.isBone) continue;
    // matrix = T · S(parent)⁻¹ · R · S: placed by the parent's scale, turned and shaped free of it.
    bone.updateMatrix = function updateMatrix(this: Bone) {
      const e = this.matrix.compose(at.set(0, 0, 0), this.quaternion, this.scale).elements;
      const p = parent.scale;
      for (let column = 0; column < 3; column++) {
        e[column * 4] = e[column * 4]! / p.x;
        e[column * 4 + 1] = e[column * 4 + 1]! / p.y;
        e[column * 4 + 2] = e[column * 4 + 2]! / p.z;
      }
      this.matrix.setPosition(this.position);
      this.matrixWorldNeedsUpdate = true;
    };
  }
}

/**
 * Works out what turns the grown body into a figure `height` metres tall with `shape`, or the grown
 * Elli without one. `model` is a copy of the body at rest, which this poses and measures and leaves
 * reshaped. Her trunk sets the model's scale, and her legs and her head are then made as long and as
 * large as her height in heads and the height of her hips ask.
 */
export function reshape(model: Object3D, height: number, shape: Shape | null): Reshape {
  if (!shape) return { ...GROWN, scale: (height / 1.66) * GROWN_SCALE };
  const mesh = bodyMesh(model);
  const bones = bonesOf(model);
  const [pelvis, hip, ankle, head] = ["pelvis", "thigh_l", "foot_l", "Head"].map((name) => bones.get(name));
  if (!mesh || !pelvis || !hip || !ankle || !head) return GROWN;
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox!;

  // At rest, as the grown body: how far her soles are under her ankles, and her crown over her head's joint.
  scaleBones(model, new Map());
  model.updateMatrixWorld(true);
  const sole = (heightOf(model, ankle) - box.min.y) * shape.foot;
  const crown = box.max.y - heightOf(model, head);
  const hipsAtRest = heightOf(model, pelvis) - box.min.y;

  // With her shape, but her legs and head not yet fitted: her legs below the ankle, and her trunk.
  scaleBones(model, boneScales(shape, 1, 1));
  model.updateMatrixWorld(true);
  const shin = heightOf(model, hip) - heightOf(model, ankle);
  const trunk = heightOf(model, head) - heightOf(model, hip);

  const above = height / shape.heads / (1 + CHIN);
  const legs = shape.legs * height;
  const scale = (height - legs - above) / trunk;
  const leg = (legs / scale - sole) / shin;
  const scales = boneScales(shape, leg, above / (crown * scale));
  scaleBones(model, scales);
  model.updateMatrixWorld(true);
  // Her hips come down by as much as her legs are shorter, so her soles stay on the ground.
  const hips = (heightOf(model, pelvis) - (heightOf(model, ankle) - sole)) / hipsAtRest;
  pelvis.position.multiplyScalar(hips);
  model.updateMatrixWorld(true);
  return { scale, bones: scales, hips };
}

/** Reshapes another copy of the body the same way, as a spare one that clips are measured on. */
export function applyReshape(model: Object3D, plan: Reshape): void {
  if (plan.bones.size === 0) return;
  scaleBones(model, plan.bones);
  bonesOf(model).get("pelvis")?.position.multiplyScalar(plan.hips);
  model.updateMatrixWorld(true);
}

/** The clips with her hips at `hips` of the grown body's height, so shorter legs still reach the ground. */
export function reshapeClips(clips: readonly AnimationClip[], hips: number): AnimationClip[] {
  if (hips === 1) return [...clips];
  return clips.map((clip) => {
    const copy = clip.clone();
    for (const track of copy.tracks) {
      if (track.name !== "pelvis.position") continue;
      for (let i = 0; i < track.values.length; i++) track.values[i] = track.values[i]! * hips;
    }
    return copy;
  });
}

/**
 * A child's chest in the grown body's rest pose and units, by height: how far its front stands out
 * and half its width. Between them her chest is rounded, as an ellipse seen from above.
 */
const CHEST: readonly (readonly [number, number, number])[] = [
  [1.12, 0.094, 0.115],
  [1.2, 0.1, 0.118],
  [1.26, 0.1, 0.132],
  [1.32, 0.096, 0.148],
  [1.37, 0.084, 0.162],
  [1.42, 0.06, 0.19],
  [1.47, 0.022, 0.2],
];

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function chestAt(y: number): { front: number; half: number } {
  for (let i = 1; i < CHEST.length; i++) {
    const [y0, f0, h0] = CHEST[i - 1]!;
    const [y1, f1, h1] = CHEST[i]!;
    if (y <= y1) {
      const t = Math.max(0, (y - y0) / (y1 - y0));
      return { front: f0 + (f1 - f0) * t, half: h0 + (h1 - h0) * t };
    }
  }
  const last = CHEST[CHEST.length - 1]!;
  return { front: last[1], half: last[2] };
}

/**
 * The body's mesh with a child's chest: a copy in which the front of the chest, between the waist
 * and the collarbones, is brought onto one rounded front, drawing in what stands out and filling
 * what lies under it. Each point moves towards or away from the middle of her chest, seen from
 * above. Her back and sides stay as they are, and so does what follows the bones in `arms`, by
 * their numbers in the mesh's skeleton. Normals are worked out again over the whole body, across
 * its seams.
 */
export function childGeometry(grown: BufferGeometry, arms: readonly number[] = []): BufferGeometry {
  const geometry = grown.clone();
  const position = geometry.getAttribute("position") as BufferAttribute;
  const skinIndex = geometry.getAttribute("skinIndex") as BufferAttribute | undefined;
  const skinWeight = geometry.getAttribute("skinWeight") as BufferAttribute | undefined;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    if (z <= 0) continue;
    const angle = Math.atan2(Math.abs(x), z);
    let much = smooth(1.16, 1.24, y) * (1 - smooth(1.4, 1.47, y)) * (1 - smooth(1.15, 1.5, angle));
    if (much <= 0) continue;
    if (skinIndex && skinWeight) for (let k = 0; k < 4; k++) if (arms.includes(skinIndex.getComponent(i, k))) much *= 1 - skinWeight.getComponent(i, k);
    const { front, half } = chestAt(y);
    const round = 1 / Math.hypot(Math.sin(angle) / half, Math.cos(angle) / front);
    const out = Math.hypot(x, z);
    const to = (out + much * (round - out)) / out;
    position.setXYZ(i, x * to, y, z * to);
  }
  position.needsUpdate = true;
  smoothNormals(geometry);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Normals from the faces, shared by vertices at one place, so a seam in the mesh doesn't show. */
function smoothNormals(geometry: BufferGeometry): void {
  const position = geometry.getAttribute("position") as BufferAttribute;
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const corner = (i: number) => (index ? index.getX(i) : i);
  const place = new Map<string, number>();
  const group: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const key = `${Math.round(position.getX(i) * 1e4)},${Math.round(position.getY(i) * 1e4)},${Math.round(position.getZ(i) * 1e4)}`;
    let g = place.get(key);
    if (g === undefined) {
      g = place.size;
      place.set(key, g);
    }
    group.push(g);
  }
  const sum = new Float32Array(place.size * 3);
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  for (let i = 0; i < count; i += 3) {
    const corners = [corner(i), corner(i + 1), corner(i + 2)];
    a.fromBufferAttribute(position, corners[0]!);
    b.fromBufferAttribute(position, corners[1]!);
    c.fromBufferAttribute(position, corners[2]!);
    // The cross product's length is twice the face's area, so a larger face counts for more.
    b.sub(a);
    c.sub(a);
    b.cross(c);
    for (const v of corners) {
      const g = group[v]! * 3;
      sum[g] = sum[g]! + b.x;
      sum[g + 1] = sum[g + 1]! + b.y;
      sum[g + 2] = sum[g + 2]! + b.z;
    }
  }
  const normal = new BufferAttribute(new Float32Array(position.count * 3), 3);
  for (let i = 0; i < position.count; i++) {
    const g = group[i]! * 3;
    a.set(sum[g]!, sum[g + 1]!, sum[g + 2]!).normalize();
    normal.setXYZ(i, a.x, a.y, a.z);
  }
  geometry.setAttribute("normal", normal);
}
