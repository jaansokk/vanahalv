// The nightgown's skirt as cloth that her legs push out, so a leg never comes through it. A skirt
// skinned to her bones cannot do that: a point that follows both thighs lies between them, and the
// thigh that swings forward comes through. So this skirt is placed here, point by point, for each
// pose, in three steps.
//
// A point hangs from her trunk alone, below her hips straight down from them, however they are
// tipped, and never further in than the cloth above it: where she leans forward the cloth falls
// straight from the furthest part of her chest, and does not follow her in under it. Where a leg is
// in its way, the place it makes for is straight out from her middle, level, just beyond the leg; the
// cloth under such a point makes for nearly as far out, and the cloth beside and above it part of the
// way, so a knee makes a tent and not a spike.
// Then each line of points down the skirt is laid from the top as a cord that does not stretch: a
// point goes towards the place it makes for, but no further from the point above it than the cloth
// between them is long. So the cloth over a raised knee rides up a little, as cloth does, and over a
// calf lifted behind her it lies on the calf with the rest of the calf showing under the hem, instead
// of the skirt being thrown out to the heel. A point that would end inside a leg is moved out of it.
//
// What it hangs as with no leg in its way is ./gown.ts's cut of it. Where she sits, what would hang
// through the seat lies on it instead, and what is over its edge hangs down before it.
//
// Nothing is remembered from one pose to the next: the same pose gives the same skirt. Pure
// three.js, so it can be tested without a renderer.

import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector3, type SkinnedMesh } from "three";
import { bodyLimb, boneIndex, insideLimb, outOfLimb, skinMatrix, type Limb } from "./limbs";
import { AROUND, TRUNK, type Pattern } from "./gown";
import type { SeatDef } from "./level/contract";

/** The front of the skirt taken up by its hem: where each hand has it, in the world, and how far it is there, from 0, hanging, to 1. */
export interface Gather {
  l: Vector3;
  r: Vector3;
  by: number;
}

/** How the cloth behaves, as trial values, in the body's own units. */
export const DRAPE = {
  /** How far the cloth stays off a leg. */
  margin: 0.022,
  /** The furthest out a point ever makes for. */
  most: 0.3,
  /** How finely a leg's far side is looked for along a point's way out. */
  step: 0.012,
  /** How fast the cloth under a pushed point comes back in, for each unit it hangs below: little, so it hangs from a knee. */
  hang: 0.2,
  /** How fast the cloth above a pushed point comes back in, for each unit above it. */
  lift: 2,
  /** How fast the cloth beside a pushed point comes back in, for each unit round the hoop. */
  round: 0.6,
  /**
   * How much of her hips' tilt the skirt is hung out of: cloth hangs straight down from her hips
   * whichever way they are tipped. 1 is all of it. And how many rings below her hips it takes to be so.
   */
  plumb: 0.85,
  plumbOver: 3,
  /** How much longer than at rest the cloth between two points may be drawn: its give. */
  give: 0.06,
  /** How far the cloth lies over a seat, how far before its edge it begins to be held up by it, and how much of what is left of it there spreads out. */
  lies: 0.012,
  edge: 0.05,
  spread: 0.12,
  /** Gathered up: as far round from the front as this it goes up whole, and from that on less and less, to none, in degrees; and how much of its way from her hips to the hem stays as it hangs, over her thighs. */
  front: [38, 108],
  stays: 0.5,
};

/** The furthest the cloth is swung from hanging straight down to lie on a leg: nearly straight up. */
const SWING = Math.PI * 0.95;

/** A skirt that is hung afresh for each pose. */
export interface Skirt {
  /** Its mesh's geometry, in the body mesh's own space. `hang` moves its points. */
  geometry: BufferGeometry;
  /** How many rings it has, top to hem, each of `AROUND` points. */
  rings: number;
  /** Places every point for the pose the body's skeleton is in now, on `seat` if she sits, or its front in her hands as far as she has `gathered` it. Its bones' places in the world must be up to date. */
  hang(seat?: SeatDef | null, gathered?: Gather | null): void;
  /** How far each point is from where it would hang with no leg in its way, after the last `hang`. */
  moved: Float32Array;
  /** How long the cloth is at rest between each point and the one above it in its line, and 0 for the top ring. */
  length: Float32Array;
}

export interface SkirtCut {
  /** Its rings of points where they are with the body at rest. */
  pattern: Pattern;
  /**
   * What takes a point from the pose the body is bound in to its place at rest, for each bone by
   * name, where that is not the same place: a reshaped body's bones each have a scale of their own.
   */
  rest?: (bone: string) => Matrix4 | undefined;
  /** What the cloth lies over: her legs, and what she wears on them. */
  limbs: readonly Limb[];
}

const IDENTITY = new Matrix4();
const UP = new Vector3(0, 1, 0);
const v = new Vector3();
const upright = new Matrix4();
const NO_TURN = new Quaternion();

/** `to` = the sum of `shares` of `matrices`. */
function blend(matrices: readonly Matrix4[], shares: ArrayLike<number>, to: Matrix4): Matrix4 {
  const e = to.elements;
  e.fill(0);
  matrices.forEach((matrix, k) => {
    const share = shares[k]!;
    if (share !== 0) for (let i = 0; i < 16; i++) e[i] = e[i]! + matrix.elements[i]! * share;
  });
  return to;
}

/** Writes `matrix` times the point at `i` of `from` to the same place in `to`. */
function place(matrix: Matrix4, from: ArrayLike<number>, to: Float32Array, i: number): void {
  const e = matrix.elements;
  const x = from[i]!;
  const y = from[i + 1]!;
  const z = from[i + 2]!;
  to[i] = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!;
  to[i + 1] = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!;
  to[i + 2] = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!;
}

/**
 * The nightgown's cloth for the body `mesh`, or null where its skeleton lacks a bone it hangs from.
 * At rest it is as it is cut; posed, it hangs from her trunk's bones alone and her legs push it out.
 */
export function skirt(mesh: SkinnedMesh, cut: SkirtCut): Skirt | null {
  const trunk = TRUNK.map((bone) => boneIndex(mesh, bone));
  if (trunk.some((bone) => bone < 0)) return null;
  const { rings, places: atRest, trunk: hangsFrom } = cut.pattern;
  const count = rings * AROUND;
  const trunkRest = trunk.map((bone) => cut.rest?.(mesh.skeleton.bones[bone]!.name) ?? IDENTITY);

  // Each point where it is at rest, taken back through its trunk bones to the pose they are bound
  // in: what it hangs from them by.
  const rest = new Float32Array(count * 3);
  const out = new Float32Array(count * 3);
  const shares = new Float32Array(rings * trunk.length);
  const back = new Matrix4();
  hangsFrom.forEach((share, r) => {
    shares.set(share, r * trunk.length);
    blend(trunkRest, share, back).invert();
    let [cx, cz] = [0, 0];
    for (let a = 0; a < AROUND; a++) {
      const i = (r * AROUND + a) * 3;
      place(back, atRest, rest, i);
      cx += rest[i]! / AROUND;
      cz += rest[i + 2]! / AROUND;
    }
    // A point's way out: level, straight away from the ring's middle.
    for (let a = 0; a < AROUND; a++) {
      const i = (r * AROUND + a) * 3;
      const [dx, dz] = [rest[i]! - cx, rest[i + 2]! - cz];
      const far = Math.hypot(dx, dz) || 1;
      out[i] = dx / far;
      out[i + 2] = dz / far;
    }
  });
  // At rest: how long the cloth is from each point to the one above it, how far each ring is below
  // the one above, and how far apart a ring's points are round it.
  const length = new Float32Array(count);
  const drop = new Float32Array(rings);
  const apart = new Float32Array(rings);
  const between3 = (p: number, q: number) => Math.hypot(atRest[q * 3]! - atRest[p * 3]!, atRest[q * 3 + 1]! - atRest[p * 3 + 1]!, atRest[q * 3 + 2]! - atRest[p * 3 + 2]!);
  for (let r = 0; r < rings; r++) {
    for (let a = 0; a < AROUND; a++) {
      const p = r * AROUND + a;
      if (r > 0) length[p] = between3(p, p - AROUND);
      if (r > 0) drop[r] = drop[r]! + length[p]! / AROUND;
      apart[r] = apart[r]! + between3(p, r * AROUND + ((a + 1) % AROUND)) / AROUND;
    }
  }

  const index: number[] = [];
  for (let r = 0; r < rings - 1; r++) {
    for (let a = 0; a < AROUND; a++) {
      const next = (a + 1) % AROUND;
      const [p, q, s, t] = [r * AROUND + a, r * AROUND + next, (r + 1) * AROUND + a, (r + 1) * AROUND + next];
      index.push(p, s, q, q, s, t);
    }
  }
  const position = new BufferAttribute(new Float32Array(count * 3), 3);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", position);
  geometry.setIndex(index);

  const limbs = cut.limbs;
  /** How far out each point makes for. */
  const push = new Float32Array(count);
  const moved = new Float32Array(count);
  /** Where each point hangs from her trunk, and its way out from there, for the pose. */
  const base = new Float32Array(count * 3);
  const way = new Float32Array(count * 3);
  const meshInverse = new Matrix4();
  const held = trunk.map(() => new Matrix4());
  /** For each limb: what takes a point from where its bone holds it now back to the pose it is bound in, and the other way. */
  const under = limbs.map(() => new Matrix4());
  const over = limbs.map(() => new Matrix4());
  const ring = new Matrix4();
  // The skirt's first ring that hangs from her hips alone, and the middle it is hung straight about.
  const hips = trunk.length - 1;
  const first = hangsFrom.findIndex((share) => share[hips]! > 0.999);
  const middle = new Vector3();
  if (first >= 0) for (let a = 0; a < AROUND; a++) middle.add(v.fromArray(rest, (first * AROUND + a) * 3));
  middle.divideScalar(AROUND);
  const pivot = new Vector3();
  const tip = new Quaternion();
  const point = new Float32Array(3);
  /** Which way is up for each ring, as her trunk holds it. */
  const rise = new Float32Array(rings * 3);

  /** What she sits on, in the mesh's space: the middle of its front edge, on top, the way out over it, and how high it is. */
  const edge = new Vector3();
  const off = new Vector3();
  let high = 0;

  /** Lays `point`, `long` from the one above it at `above` and on its way out at `i`, on the seat where it would be in it or under it. What cloth is left spreads out a little. */
  function onSeat(i: number, above: number, long: number): void {
    const array = position.array as Float32Array;
    const before = (point[0]! - edge.x) * off.x + (point[2]! - edge.z) * off.z;
    const u = Math.min(1, Math.max(0, 1 - before / DRAPE.edge));
    const floor = edge.y + DRAPE.lies - high * (1 - u * u * (3 - 2 * u));
    if (u === 0 || point[1]! >= floor) return;
    const ax = array[above]!;
    const ay = array[above + 1]!;
    const az = array[above + 2]!;
    const reached = ay > floor ? (ay - floor) / (ay - point[1]!) : 0;
    const left = long * (1 - reached) * DRAPE.spread;
    point[0] = ax + (point[0]! - ax) * reached + way[i]! * left;
    point[1] = floor;
    point[2] = az + (point[2]! - az) * reached + way[i + 2]! * left;
  }

  /** How far along its way out the point at `i` must go to be beyond every limb: 0 where none is in its way. */
  function beyond(i: number): number {
    const px = base[i]!;
    const py = base[i + 1]!;
    const pz = base[i + 2]!;
    const dx = way[i]!;
    const dy = way[i + 1]!;
    const dz = way[i + 2]!;
    let most = 0;
    for (let l = 0; l < limbs.length; l++) {
      const limb = limbs[l]!;
      const e = under[l]!.elements;
      // The point and its way out, in the pose the limb's bone is bound in.
      const x = e[0]! * px + e[4]! * py + e[8]! * pz + e[12]!;
      const y = e[1]! * px + e[5]! * py + e[9]! * pz + e[13]!;
      const z = e[2]! * px + e[6]! * py + e[10]! * pz + e[14]!;
      const u = e[0]! * dx + e[4]! * dy + e[8]! * dz;
      const v = e[1]! * dx + e[5]! * dy + e[9]! * dz;
      const w = e[2]! * dx + e[6]! * dy + e[10]! * dz;
      // Where its way out is within the sphere that holds the limb, if anywhere.
      const fx = x - limb.centre.x;
      const fy = y - limb.centre.y;
      const fz = z - limb.centre.z;
      const reach = limb.reach + DRAPE.margin;
      const a = u * u + v * v + w * w;
      const b = fx * u + fy * v + fz * w;
      const inside = b * b - a * (fx * fx + fy * fy + fz * fz - reach * reach);
      if (inside <= 0) continue;
      const root = Math.sqrt(inside);
      const last = Math.min(DRAPE.most, (-b + root) / a);
      const first = Math.max(most, (-b - root) / a);
      if (last <= first) continue;
      // Back along it from the far side, to the first place inside the limb, and then finer.
      for (let s = last; s > first - DRAPE.step; s -= DRAPE.step) {
        const at = Math.max(s, first);
        if (!insideLimb(limb, x + u * at, y + v * at, z + w * at, DRAPE.margin)) continue;
        let low = at;
        let high = Math.min(last, at + DRAPE.step);
        if (at === last) low = high;
        for (let n = 0; n < 3 && high > low; n++) {
          const mid = (low + high) / 2;
          if (insideLimb(limb, x + u * mid, y + v * mid, z + w * mid, DRAPE.margin)) low = mid;
          else high = mid;
        }
        most = Math.max(most, high);
        break;
      }
    }
    return most;
  }

  /** Draws the cloth round each pushed point after it: under it nearly all the way, beside and above it part of the way. */
  function soften(): void {
    const total = rings;
    for (let pass = 0; pass < 2; pass++) {
      for (let r = 1; r < total; r++) {
        const less = DRAPE.hang * drop[r]!;
        for (let a = 0; a < AROUND; a++) push[r * AROUND + a] = Math.max(push[r * AROUND + a]!, push[(r - 1) * AROUND + a]! - less);
      }
      for (let r = 0; r < total; r++) {
        const less = DRAPE.round * apart[r]!;
        const at = r * AROUND;
        // Twice round each way, so a push carries past where the ring begins.
        for (let a = 1; a < AROUND * 2; a++) push[at + (a % AROUND)] = Math.max(push[at + (a % AROUND)]!, push[at + ((a - 1) % AROUND)]! - less);
        for (let a = AROUND * 2 - 2; a >= 0; a--) push[at + (a % AROUND)] = Math.max(push[at + (a % AROUND)]!, push[at + ((a + 1) % AROUND)]! - less);
      }
      for (let r = total - 2; r >= 0; r--) {
        const less = DRAPE.lift * drop[r + 1]!;
        for (let a = 0; a < AROUND; a++) push[r * AROUND + a] = Math.max(push[r * AROUND + a]!, push[(r + 1) * AROUND + a]! - less);
      }
    }
  }

  /** Whether a place in the mesh's space is inside a limb, or nearer it than the cloth stays. */
  function caught(x: number, y: number, z: number): boolean {
    for (let l = 0; l < limbs.length; l++) {
      const limb = limbs[l]!;
      const e = under[l]!.elements;
      const u = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!;
      const v = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!;
      const w = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!;
      const reach = limb.reach + DRAPE.margin;
      if ((u - limb.centre.x) ** 2 + (v - limb.centre.y) ** 2 + (w - limb.centre.z) ** 2 > reach * reach) continue;
      if (insideLimb(limb, u, v, w, DRAPE.margin)) return true;
    }
    return false;
  }

  /** Moves `point`, a place in the mesh's space, straight out of any limb it is in: the last resort. */
  function clear(): void {
    for (let l = 0; l < limbs.length; l++) {
      place(under[l]!, point, point, 0);
      outOfLimb(limbs[l]!, point, DRAPE.margin);
      place(over[l]!, point, point, 0);
    }
  }

  /**
   * Puts `point` at the end of cloth `long` from the place (`ax`, `ay`, `az`), swung to `angle` from
   * hanging straight down towards straight out, in the plane of the line the point at `i` is in, on
   * the ring whose way up is at `r`. Says whether that is inside a limb.
   */
  function swing(i: number, r: number, ax: number, ay: number, az: number, long: number, angle: number): boolean {
    const down = Math.cos(angle) * long;
    const out = Math.sin(angle) * long;
    point[0] = ax + out * way[i]! - down * rise[r]!;
    point[1] = ay + out * way[i + 1]! - down * rise[r + 1]!;
    point[2] = az + out * way[i + 2]! - down * rise[r + 2]!;
    return caught(point[0]!, point[1]!, point[2]!);
  }

  /**
   * Lays each line of points from the top, as a cord: every point where it makes for, or as near it
   * as the cloth from the point above reaches. Where that would be inside a leg, the cloth from the
   * point above is swung outwards and upwards, in the plane of its line, until it lies on the leg.
   */
  function lay(): void {
    const array = position.array as Float32Array;
    for (let p = 0; p < count; p++) {
      const i = p * 3;
      const far = push[p]!;
      for (let c = 0; c < 3; c++) point[c] = base[i + c]! + way[i + c]! * far;
      if (p >= AROUND) {
        const above = i - AROUND * 3;
        const ax = array[above]!;
        const ay = array[above + 1]!;
        const az = array[above + 2]!;
        let dx = point[0]! - ax;
        let dy = point[1]! - ay;
        let dz = point[2]! - az;
        const gap = Math.hypot(dx, dy, dz) || 1e-9;
        const long = Math.min(gap, length[p]! * (1 + DRAPE.give));
        dx = (dx * long) / gap;
        dy = (dy * long) / gap;
        dz = (dz * long) / gap;
        point[0] = ax + dx;
        point[1] = ay + dy;
        point[2] = az + dz;
        // Short of where it makes for, or making for as far as any point does, it may be inside a leg.
        if ((long < gap || far >= DRAPE.most) && caught(point[0]!, point[1]!, point[2]!)) {
          // The cloth's direction as an angle in its line's plane: 0 hangs straight down, a quarter turn is straight out.
          const r = Math.floor(p / AROUND) * 3;
          const from = Math.atan2(dx * way[i]! + dy * way[i + 1]! + dz * way[i + 2]!, -(dx * rise[r]! + dy * rise[r + 1]! + dz * rise[r + 2]!));
          let held = from;
          let free = from;
          while (free < SWING && swing(i, r, ax, ay, az, long, (free += SWING / 16))) held = free;
          for (let n = 0; n < 4; n++) {
            const mid = (held + free) / 2;
            if (swing(i, r, ax, ay, az, long, mid)) held = mid;
            else free = mid;
          }
          swing(i, r, ax, ay, az, long, free);
        }
        if (caught(point[0]!, point[1]!, point[2]!)) clear();
        if (high > 0) onSeat(i, above, long);
      }
      array.set(point, i);
      moved[p] = Math.hypot(point[0]! - base[i]!, point[1]! - base[i + 1]!, point[2]! - base[i + 2]!);
    }
  }

  /** Turns a ring below her hips, about the middle of them, out of their tilt: `share` of what `DRAPE.plumb` asks. */
  function plumb(ring: Matrix4, share: number): void {
    const e = ring.elements;
    tip.setFromUnitVectors(v.set(e[4]!, e[5]!, e[6]!).normalize(), UP);
    tip.slerp(NO_TURN, 1 - DRAPE.plumb * share);
    upright.makeRotationFromQuaternion(tip);
    upright.setPosition(v.copy(pivot).applyQuaternion(tip).negate().add(pivot));
    ring.premultiply(upright);
  }

  /** Moves the place where the point at `i` hangs out, level, until it is no further in than where the point above it hangs. */
  function fall(i: number): void {
    const above = i - AROUND * 3;
    const level = Math.hypot(way[i]!, way[i + 2]!) || 1;
    const dx = way[i]! / level;
    const dz = way[i + 2]! / level;
    const short = (base[above]! - base[i]!) * dx + (base[above + 2]! - base[i + 2]!) * dz;
    if (short <= 0) return;
    base[i] = base[i]! + dx * short;
    base[i + 2] = base[i + 2]! + dz * short;
  }

  const [left, right, across, hem, top] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  /**
   * Takes the front of the skirt up into her hands by its hem: each line of points there goes from over her thighs to
   * the edge between her two hands, and what cloth is left over hangs between as a lap. What is beside it is
   * drawn part of the way, and its back hangs as it did.
   */
  function gather({ l, r, by }: Gather): void {
    const array = position.array as Float32Array;
    left.copy(l).applyMatrix4(meshInverse);
    right.copy(r).applyMatrix4(meshInverse);
    const wide = across.copy(left).sub(right).length();
    if (wide < 1e-4) return;
    across.divideScalar(wide);
    const from = Math.round(Math.max(0, first) + (rings - 1 - Math.max(0, first)) * DRAPE.stays);
    const [whole, none] = [DRAPE.front[0]!, DRAPE.front[1]!];
    for (let a = 0; a < AROUND; a++) {
      const round = Math.abs(((a / AROUND + 0.5) % 1) - 0.5) * 360;
      const share = Math.min(1, Math.max(0, (none - round) / (none - whole)));
      const much = by * share * share * (3 - 2 * share);
      if (much === 0) continue;
      const above = (from * AROUND + a) * 3;
      top.fromArray(array, above);
      let long = 0;
      for (let k = from + 1; k < rings; k++) long += length[k * AROUND + a]!;
      // Its own place along the edge between her hands, or as near it as they are.
      const along = hem.fromArray(array, ((rings - 1) * AROUND + a) * 3).sub(right).dot(across);
      hem.copy(right).addScaledVector(across, Math.min(wide, Math.max(0, along)));
      const straight = Math.min(long, hem.sub(top).length());
      hem.setLength(straight);
      // As deep as a cord of that length hangs between two places so far apart.
      const deep = Math.sqrt((3 * straight * (long - straight)) / 8);
      let gone = 0;
      for (let k = from + 1; k < rings; k++) {
        const i = (k * AROUND + a) * 3;
        gone += length[k * AROUND + a]!;
        const u = gone / long;
        for (let c = 0; c < 3; c++) point[c] = array[i + c]! + (top.getComponent(c) + hem.getComponent(c) * u - (c === 1 ? 4 * deep * u * (1 - u) : 0) - array[i + c]!) * much;
        if (caught(point[0]!, point[1]!, point[2]!)) clear();
        array.set(point, i);
      }
    }
  }

  function hang(seat: SeatDef | null = null, gathered: Gather | null = null): void {
    meshInverse.copy(mesh.matrixWorld).invert();
    high = 0;
    if (seat) {
      const yaw = (seat.yaw * Math.PI) / 180;
      edge.set(seat.x, seat.y, seat.z).applyMatrix4(meshInverse);
      off.set(Math.sin(yaw), 0, Math.cos(yaw)).transformDirection(meshInverse);
      high = Math.max(0, edge.y);
    }
    trunk.forEach((bone, k) => skinMatrix(mesh, bone, meshInverse, held[k]!));
    limbs.forEach((limb, l) => under[l]!.copy(skinMatrix(mesh, limb.bone, meshInverse, over[l]!)).invert());
    if (first >= 0) pivot.copy(middle).applyMatrix4(held[hips]!);
    for (let r = 0; r < rings; r++) {
      blend(held, shares.subarray(r * trunk.length, (r + 1) * trunk.length), ring);
      if (first >= 0 && r > first) plumb(ring, Math.min(1, (r - first) / DRAPE.plumbOver));
      const e = ring.elements;
      for (let a = 0; a < AROUND; a++) {
        const i = (r * AROUND + a) * 3;
        place(ring, rest, base, i);
        if (a === 0) {
          const tall = Math.hypot(e[4]!, e[5]!, e[6]!) || 1;
          rise[r * 3] = e[4]! / tall;
          rise[r * 3 + 1] = e[5]! / tall;
          rise[r * 3 + 2] = e[6]! / tall;
        }
        const ox = out[i]!;
        const oz = out[i + 2]!;
        const wx = e[0]! * ox + e[8]! * oz;
        const wy = e[1]! * ox + e[9]! * oz;
        const wz = e[2]! * ox + e[10]! * oz;
        const long = Math.hypot(wx, wy, wz) || 1;
        way[i] = wx / long;
        way[i + 1] = wy / long;
        way[i + 2] = wz / long;
        if (r > 0) fall(i);
        push[r * AROUND + a] = beyond(i);
      }
    }
    soften();
    // The top ring is sewn to her bodice: it stays where it hangs.
    push.fill(0, 0, AROUND);
    lay();
    if (gathered && gathered.by > 0) gather(gathered);
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  hang();
  return { geometry, rings, hang, moved, length };
}

/**
 * Her legs as what the skirt lies over: each thigh and calf the body's skeleton has, and each foot,
 * unless she wears boots that stand in for her `feet`.
 */
export function legsOf(mesh: SkinnedMesh, feet = true): Limb[] {
  return ["l", "r"].flatMap((side) => {
    const foot = feet ? bodyLimb(mesh, `foot_${side}`, `ball_${side}`, [`ball_${side}`, `ball_leaf_${side}`], 4) : null;
    return [bodyLimb(mesh, `thigh_${side}`, `calf_${side}`), bodyLimb(mesh, `calf_${side}`, `foot_${side}`), foot].flatMap((limb) => limb ?? []);
  });
}
