// What a bone's scale cannot do for a reshaped child (./reshape.ts): change the line of her body, not
// only its widths. The grown body has a hero's figure, the small of her back drawn in and her seat
// and her tummy standing out from it, muscles under the skin, a neck with its tendons showing and a
// grown woman's face, and scaling her bones scales all of that with them. Here her mesh is changed
// point by point where it stands at rest, reshaped: her skin is smoothed, her back and her front are
// brought nearer one line, and her face is made shorter, rounder and flatter. Each point is then
// taken back to the pose the body is bound in, so her bones carry it in every clip as they did.
//
// Everything is measured from her own joints and in shares of her own trunk and head, so it fits a
// child of any age. Placeholder work: it softens a grown face and does not make a child's, which
// wants a head sculpted as one. No mesh was made by a model; the numbers are Claude's, for Jaan to
// judge. Pure three.js, so it can be tested without a renderer.

import { BufferAttribute, Matrix4, Vector3, type BufferGeometry, type SkinnedMesh } from "three";
import { boneIndex, skinMatrix } from "./limbs";
import { childGeometry } from "./reshape";

/** A place up her trunk, from 0 at her hip joints to 1 at the foot of her neck, and how far her front and her back move there, forwards, as shares of her trunk's length. */
type Line = readonly [up: number, front: number, back: number];

/** What the sculpting does, as trial values. */
export const SCULPT = {
  /**
   * The line of her trunk. Her front comes back most at her waist, so her tummy lies low and nearly
   * under her chest, and the hollow over her chest is filled. The small of her back is filled out
   * and her seat drawn in, so her back is one long shallow curve and not a shelf.
   */
  trunk: [
    [-0.4, 0, 0],
    [-0.12, 0, 0],
    [0.04, 0, 0.034],
    [0.18, -0.014, 0.012],
    [0.42, -0.046, -0.05],
    [0.62, -0.036, -0.022],
    [0.78, -0.03, 0.005],
    [0.92, 0.02, 0.012],
    [1.04, 0.01, 0],
    [1.2, 0, 0],
  ] as readonly Line[],
  /** How much of her trunk each place on that line is evened out over, to either side, as a share of its length: a bend and not a corner. */
  even: 0.1,
  /** How many times her skin is smoothed, which takes the grown muscles out of it: her trunk and limbs, her neck and her face. */
  skin: 10,
  neck: 24,
  face: 5,
  /**
   * Her face, in shares of her head above its joint. How far her nose is drawn in towards her
   * cheeks and how much narrower it is, how far her nose, her mouth and her chin come up, which
   * shortens the lower half of her face, how full her cheeks are, how wide her mouth and how full
   * her lips are, how much larger her eyes and how far they come out from under her brow.
   */
  nose: 0.42,
  noseWidth: 0.8,
  noseUp: 0.032,
  mouthUp: 0.03,
  chinUp: 0.014,
  cheeks: 0.045,
  mouth: 0.84,
  lips: 0.45,
  eyes: 1.12,
  eyesOut: 0.016,
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 1 at `at`, falling smoothly to 0 `wide` to either side of it. */
const near = (at: number, wide: number, x: number) => 1 - smooth(0, wide, Math.abs(x - at));

/** How far her front and her back move at a place up her trunk, evened out over the places round it. */
function lineAt(up: number): readonly [number, number] {
  const line = SCULPT.trunk;
  const sum: [number, number] = [0, 0];
  const steps = 8;
  for (let n = 0; n <= steps; n++) {
    const place = up + ((2 * n) / steps - 1) * SCULPT.even;
    const next = line.findIndex(([at]) => at > place);
    if (next <= 0) continue;
    const [a, b] = [line[next - 1]!, line[next]!];
    const t = (place - a[0]) / (b[0] - a[0]);
    sum[0] += (a[1] + (b[1] - a[1]) * t) / (steps + 1);
    sum[1] += (a[2] + (b[2] - a[2]) * t) / (steps + 1);
  }
  return sum;
}

/** The mesh's points joined where two stand at one place, as a seam's two sides do, and which joined points each lies next to. */
function weld(geometry: BufferGeometry): { of: Int32Array; count: number; beside: number[][] } {
  const position = geometry.getAttribute("position") as BufferAttribute;
  const index = geometry.getIndex()!;
  const seen = new Map<string, number>();
  const of = new Int32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1e5)).join();
    if (!seen.has(key)) seen.set(key, seen.size);
    of[i] = seen.get(key)!;
  }
  const beside = Array.from({ length: seen.size }, () => new Set<number>());
  for (let f = 0; f < index.count; f += 3) {
    const [a, b, c] = [of[index.getX(f)]!, of[index.getX(f + 1)]!, of[index.getX(f + 2)]!];
    beside[a]!.add(b).add(c);
    beside[b]!.add(a).add(c);
    beside[c]!.add(a).add(b);
  }
  return { of, count: seen.size, beside: beside.map((set) => [...set]) };
}

/** Moves each point towards the middle of those beside it, `much` of the way, by how much `share` of it is smoothed. */
function relax(at: Float32Array, beside: readonly number[][], share: Float32Array, much: number): void {
  const was = at.slice();
  for (let p = 0; p < beside.length; p++) {
    const by = share[p]! * much;
    if (by === 0 || !beside[p]!.length) continue;
    for (let c = 0; c < 3; c++) {
      let sum = 0;
      for (const q of beside[p]!) sum += was[q * 3 + c]!;
      at[p * 3 + c] = was[p * 3 + c]! + (sum / beside[p]!.length - was[p * 3 + c]!) * by;
    }
  }
}

/**
 * A copy of the reshaped body's geometry with a child's lines, for `mesh` standing at rest: its
 * bones scaled (./reshape.ts), unturned, and their places in the world up to date. The mesh itself
 * is left as it was. Null where its skeleton lacks a bone this measures from.
 */
export function sculpt(mesh: SkinnedMesh): BufferGeometry | null {
  const [hip, neck, head] = ["thigh_l", "neck_01", "Head"].map((name) => boneIndex(mesh, name)) as [number, number, number];
  if (hip < 0 || neck < 0 || head < 0) return null;
  const geometry = mesh.geometry.clone();
  const position = geometry.getAttribute("position") as BufferAttribute;
  const skinIndex = geometry.getAttribute("skinIndex") as BufferAttribute;
  const skinWeight = geometry.getAttribute("skinWeight") as BufferAttribute;
  const { of, count, beside } = weld(geometry);

  // Where her joints and her skin are at rest, in the mesh's own space.
  const meshInverse = new Matrix4().copy(mesh.matrixWorld).invert();
  const held = mesh.skeleton.bones.map((_, bone) => skinMatrix(mesh, bone, meshInverse, new Matrix4()));
  const joint = (bone: number) => mesh.skeleton.bones[bone]!.getWorldPosition(new Vector3()).applyMatrix4(meshInverse);
  const kind = mesh.skeleton.bones.map((bone) => (/^(upperarm|lowerarm)/.test(bone.name) ? "arm" : /^(hand|index|middle|pinky|ring|thumb)/.test(bone.name) ? "hand" : /^(foot|ball)/.test(bone.name) ? "foot" : bone.name === "Head" ? "head" : bone.name === "neck_01" ? "neck" : "body"));
  const blends = Array.from({ length: position.count }, () => new Matrix4());
  const at = new Float32Array(count * 3);
  const shares = { arm: new Float32Array(count), hand: new Float32Array(count), foot: new Float32Array(count), head: new Float32Array(count), neck: new Float32Array(count) };
  const v = new Vector3();
  for (let i = 0; i < position.count; i++) {
    const e = blends[i]!.elements.fill(0);
    const p = of[i]!;
    for (const share of Object.values(shares)) share[p] = 0;
    for (let k = 0; k < 4; k++) {
      const weight = skinWeight.getComponent(i, k);
      const bone = skinIndex.getComponent(i, k);
      const m = held[bone]!.elements;
      for (let n = 0; n < 16; n++) e[n] = e[n]! + m[n]! * weight;
      const part = kind[bone]!;
      if (part !== "body") shares[part as keyof typeof shares][p] = shares[part as keyof typeof shares][p]! + weight;
    }
    v.fromBufferAttribute(position, i).applyMatrix4(blends[i]!).toArray(at, p * 3);
  }

  const [hipAt, neckAt, headAt] = [joint(hip), joint(neck), joint(head)];
  const trunk = neckAt.y - hipAt.y;
  let crown = -Infinity;
  for (let p = 0; p < count; p++) crown = Math.max(crown, at[p * 3 + 1]!);
  const tall = crown - headAt.y;
  /** A point's place on her head, in shares of her head above its joint. */
  const onHead = (p: number) => [at[p * 3]! / tall, (at[p * 3 + 1]! - headAt.y) / tall, (at[p * 3 + 2]! - headAt.z) / tall] as const;

  // Her skin: all of her but her hands and her feet, whose shape is in their detail, and her head.
  const skin = new Float32Array(count);
  const throat = new Float32Array(count);
  const face = new Float32Array(count);
  for (let p = 0; p < count; p++) {
    const [x, y, z] = onHead(p);
    skin[p] = Math.max(0, 1 - shares.hand[p]! * 2 - shares.foot[p]! * 2 - shares.head[p]!);
    // Her neck, up to the line of her jaw.
    throat[p] = smooth(0.15, 0.6, shares.neck[p]!);
    // Her face, from her chin to her brow and out to her cheeks, short of her ears and her hair.
    face[p] = smooth(0.5, 0.9, shares.head[p]!) * smooth(0.12, 0.26, z) * smooth(-0.06, 0.02, y) * (1 - smooth(0.62, 0.74, y)) * (1 - smooth(0.3, 0.36, Math.abs(x)));
  }
  for (let n = 0; n < SCULPT.skin; n++) {
    // Smoothed, and then drawn back out by nearly as much, so she loses her muscles and not her size.
    relax(at, beside, skin, 0.5);
    relax(at, beside, skin, -0.52);
  }
  for (let n = 0; n < SCULPT.neck; n++) relax(at, beside, throat, 0.5);
  for (let n = 0; n < SCULPT.face; n++) {
    relax(at, beside, face, 0.5);
    relax(at, beside, face, -0.35);
  }

  // The line of her trunk: how far a point moves goes from her back's to her front's across her.
  const middle = hipAt.z + 0.05 * trunk;
  for (let p = 0; p < count; p++) {
    const up = (at[p * 3 + 1]! - hipAt.y) / trunk;
    const body = Math.max(0, 1 - (shares.arm[p]! + shares.hand[p]!) * 1.5);
    if (up < -0.5 || up > 1.3 || body === 0) continue;
    const [front, back] = lineAt(up);
    const ahead = smooth(-0.22, 0.22, (at[p * 3 + 2]! - middle) / trunk);
    at[p * 3 + 2] = at[p * 3 + 2]! + (back + (front - back) * ahead) * trunk * body;
  }

  // Her face.
  for (let p = 0; p < count; p++) {
    if (face[p] === 0) continue;
    const [x, y, z] = onHead(p);
    let [dx, dy, dz] = [0, 0, 0];
    // Her nose, drawn in towards the plane of her cheeks, and narrower.
    const nose = near(0, 0.13, x) * smooth(0.2, 0.26, y) * (1 - smooth(0.38, 0.52, y));
    const plane = 0.41;
    if (z > plane) dz -= (z - plane) * SCULPT.nose * nose;
    dx += x * (SCULPT.noseWidth - 1) * nose;
    // What is under her eyes comes up: her nose most, then her mouth, and her chin least.
    const up = y < 0.06 ? SCULPT.chinUp : y < 0.17 ? SCULPT.chinUp + (SCULPT.mouthUp - SCULPT.chinUp) * smooth(0.06, 0.17, y) : y < 0.27 ? SCULPT.mouthUp + (SCULPT.noseUp - SCULPT.mouthUp) * smooth(0.17, 0.27, y) : SCULPT.noseUp * (1 - smooth(0.27, 0.42, y));
    dy += up;
    // Her cheeks, fuller to the side and in front.
    const cheek = near(0.23, 0.15, Math.abs(x)) * near(0.2, 0.2, y);
    dx += Math.sign(x) * SCULPT.cheeks * 0.7 * cheek;
    dz += SCULPT.cheeks * cheek;
    // Her mouth, narrower, with thinner lips.
    const mouth = near(0, 0.22, x) * near(0.175, 0.11, y);
    dx += x * (SCULPT.mouth - 1) * mouth;
    dy += (y - 0.175) * (SCULPT.lips - 1) * 0.4 * mouth;
    if (z > 0.44) dz += (z - 0.44) * (SCULPT.lips - 1) * mouth;
    // Her eyes, larger about their own middles, and less sunk.
    const [ex, ey] = [Math.abs(x) - 0.17, y - 0.455];
    const eye = 1 - smooth(0.03, 0.12, Math.hypot(ex, ey * 1.3));
    dx += Math.sign(x) * ex * (SCULPT.eyes - 1) * eye;
    dy += ey * (SCULPT.eyes - 1) * eye;
    dz += SCULPT.eyesOut * eye;
    at[p * 3] = at[p * 3]! + dx * tall * face[p]!;
    at[p * 3 + 1] = at[p * 3 + 1]! + dy * tall * face[p]!;
    at[p * 3 + 2] = at[p * 3 + 2]! + dz * tall * face[p]!;
  }

  // Her lips and her lids once more, whose edges are left sharp by drawing them in and out.
  const edges = new Float32Array(count);
  for (let p = 0; p < count; p++) {
    const [x, y] = onHead(p);
    const lids = 1 - smooth(0.05, 0.14, Math.hypot(Math.abs(x) - 0.17, (y - 0.455) * 1.3));
    edges[p] = face[p]! * Math.max(near(0, 0.24, x) * near(0.2, 0.1, y), lids * 0.7);
  }
  for (let n = 0; n < SCULPT.face; n++) relax(at, beside, edges, 0.5);

  // Which way her skin faces at rest, from the faces round each point, a larger one counting for more.
  const facing = new Float32Array(count * 3);
  const index = geometry.getIndex()!;
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let f = 0; f < index.count; f += 3) {
    const corners = [0, 1, 2].map((k) => of[index.getX(f + k)]!);
    a.fromArray(at, corners[0]! * 3);
    b.fromArray(at, corners[1]! * 3).sub(a);
    c.fromArray(at, corners[2]! * 3).sub(a);
    b.cross(c);
    for (const p of corners) for (let k = 0; k < 3; k++) facing[p * 3 + k] = facing[p * 3 + k]! + b.getComponent(k);
  }

  // Back to the pose the body is bound in, for each point by the bones it follows.
  const normal = new BufferAttribute(new Float32Array(position.count * 3), 3);
  const back = new Matrix4();
  for (let i = 0; i < position.count; i++) {
    const p = of[i]! * 3;
    back.copy(blends[i]!).invert();
    v.fromArray(at, p).applyMatrix4(back);
    position.setXYZ(i, v.x, v.y, v.z);
    // A turn without a place, as the renderer turns it back.
    const e = back.elements;
    a.fromArray(facing, p);
    v.set(e[0]! * a.x + e[4]! * a.y + e[8]! * a.z, e[1]! * a.x + e[5]! * a.y + e[9]! * a.z, e[2]! * a.x + e[6]! * a.y + e[10]! * a.z).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
  }
  position.needsUpdate = true;
  geometry.setAttribute("normal", normal);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** The mesh a reshaped child is drawn with, for `mesh` standing at rest in the grown body's: a child's chest (./reshape.ts), and then her lines. Leaves the mesh as it was. */
export function childBody(mesh: SkinnedMesh): BufferGeometry {
  const grown = mesh.geometry;
  const arms = mesh.skeleton.bones.flatMap((bone, i) => (bone.name.startsWith("upperarm") ? [i] : []));
  const chest = childGeometry(grown, arms);
  mesh.geometry = chest;
  const child = sculpt(mesh);
  mesh.geometry = grown;
  return child ?? chest;
}
