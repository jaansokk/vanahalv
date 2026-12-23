// Loose hay: a heap with a wandering, thinning foot, covered in stalks, and the single stalks that
// sheaves are bound from too. Each building says where its heap lies and how large it is.

import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import { hash3 } from "../random";

/** A heap of loose hay, in the building's metres. */
export interface HayHeap {
  /** Its middle, or the corner of two walls it leans into. */
  x: number;
  z: number;
  /** How far it reaches along x and z from there to its foot. */
  wide: number;
  long: number;
  high: number;
  floor: number;
  /** It leans into a corner, and spreads from there towards +x and +z. */
  corner?: boolean;
}

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const chance = (seed: number, i: number, k = 0) => hash3(seed * 7.13 + i * 1.31, k * 2.17 + 0.5, seed + i * 0.77);
/** Soft lumps: waves of several lengths, about -1 to 1. */
export const lumps = (x: number, z: number, size: number) => (Math.sin(x / size + 1.3 * Math.sin(z / size)) + Math.sin(z / (size * 0.8) + 2.1 + Math.sin(x / (size * 1.7))) + 0.6 * Math.sin((x + z) / (size * 0.43))) / 2.6;

/** How far in from the heap's foot a spot lies, as a share: 1 at its middle or in its corner, 0 and less outside. */
export function hayDepth(h: HayHeap, x: number, z: number): number {
  const away = (d: number) => (h.corner ? Math.max(0, d) : Math.abs(d));
  const [u, w] = [away(x - h.x) / h.wide, away(z - h.z) / h.long];
  const turn = h.corner ? Math.atan2(w, u) : Math.atan2(z - h.z, x - h.x);
  // Its foot wanders in and out.
  const edge = 1 + 0.045 * Math.sin(turn * 4 + 2.2) + 0.05 * Math.sin(turn * 11 + 2) + 0.03 * Math.sin(turn * 23);
  const r = (u ** 2.3 + w ** 2.3) ** (1 / 2.3);
  return 1 - r / (1 + (edge - 1) * Math.min(1, r) ** 4);
}

/** The height of the heap's surface at a spot, or just under the floor beyond its foot. */
export function hayTop(h: HayHeap, x: number, z: number): number {
  const d = hayDepth(h, x, z);
  if (d <= 0) return h.floor - 0.02;
  // It rises slowly from a thin foot, then steeply, and is rounded and sunken here and there on top.
  const foot = Math.min(1, d / 0.24);
  const rise = (1 - (1 - d) ** 2.6) * foot * foot * (3 - 2 * foot);
  const lump = Math.min(1, h.high / 1.5);
  return h.floor - 0.02 + h.high * rise + lump * (0.1 * lumps(x, z, 0.5) + 0.07 * lumps(x + 5, z - 2, 0.19)) * foot;
}

/** The way the heap's surface looks at a spot. */
function hayFace(h: HayHeap, x: number, z: number): Vector3 {
  const e = 0.06;
  return V(hayTop(h, x - e, z) - hayTop(h, x + e, z), 2 * e, hayTop(h, x, z - e) - hayTop(h, x, z + e)).normalize();
}

/** The heap's darker inside, which shows between its stalks: `cells` along x and z. Draw it in `hay`. */
export function hayInside(h: HayHeap, [nx, nz]: readonly [number, number]): BufferGeometry {
  const reach = 1.16;
  const back = h.corner ? 0 : reach;
  const at = (i: number, j: number) => {
    const [x, z] = [h.x + h.wide * (-back + ((reach + back) * i) / nx), h.z + h.long * (-back + ((reach + back) * j) / nz)];
    return V(x, hayTop(h, x, z), z);
  };
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const [a, b, c, d] = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)];
      // Nothing where all of it lies under the floor.
      if ([a, b, c, d].every((q) => q.y < h.floor)) continue;
      for (const q of [a, b, c, a, c, d]) {
        const n = hayFace(h, q.x, q.z);
        const k = 0.55 + 0.25 * hash3(q.x, q.z, 7);
        pos.push(q.x, q.y, q.z);
        nor.push(n.x, n.y, n.z);
        col.push(k, k, k);
      }
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  return g;
}

/** Stalks gathered into one geometry: each a thin strip that bends once and ends in a point, seen from the side `out` looks to. */
export class Straw {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];

  stalk(a: Vector3, b: Vector3, c: Vector3, out: Vector3, wide: number, tone: readonly [number, number, number], end = 0.15) {
    const s1 = new Vector3().crossVectors(out, b.clone().sub(a)).normalize().multiplyScalar(wide / 2);
    const s2 = s1.clone().multiplyScalar(end);
    const soft = out.clone().add(V(0, 0.5, 0)).normalize();
    const p = (q: Vector3, s: Vector3, k: 1 | -1) => q.clone().addScaledVector(s, k);
    const [a0, a1, b0, b1, c0, c1] = [p(a, s1, -1), p(a, s1, 1), p(b, s1, -1), p(b, s1, 1), p(c, s2, -1), p(c, s2, 1)];
    for (const [q, dark] of [[a0, 1], [b0, 0], [b1, 0], [a0, 1], [b1, 0], [a1, 1], [b0, 0], [c0, 0], [c1, 0], [b0, 0], [c1, 0], [b1, 0]] as const) {
      this.pos.push(q.x, q.y, q.z);
      this.nor.push(soft.x, soft.y, soft.z);
      // Darker where it goes into the heap.
      for (const t of tone) this.col.push(t * (dark ? 0.62 : 1));
    }
  }

  done(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.col, 3));
    return g;
  }
}

const hayTone = (t: number): [number, number, number] => (t < 0.2 ? [0.62, 0.6, 0.45] : t < 0.75 ? [0.92, 0.88, 0.72] : [1.12, 1.06, 0.84]).map((c) => c * (0.85 + 0.3 * ((t * 7) % 1))) as [number, number, number];

/**
 * Tufts over the whole heap, one to each `step` metres, thicker along its foot, and `beyond` of them
 * thinning out over the floor before it, where `free` lets them lie. Draw it in `straw`, over the
 * heap's darker inside in `hay`.
 */
export function hayStalks(h: HayHeap, { step = 0.21, beyond = 260, free = () => true }: { step?: number; beyond?: number; free?: (x: number, z: number) => boolean } = {}): BufferGeometry {
  const straw = new Straw();
  let i = 0;
  const tuft = (x: number, z: number, count: number, long: number) => {
    const seed = i++;
    const at = V(x, Math.max(hayTop(h, x, z), h.floor + 0.004), z);
    const out = hayDepth(h, x, z) > 0.02 ? hayFace(h, x, z) : V(0, 1, 0);
    const down = V(out.x, 0, out.z);
    const lie = chance(91, seed, 1) * 2 * Math.PI;
    for (let k = 0; k < count; k++) {
      const c = (n: number) => chance(92 + n, seed, k * 0.37 + n);
      // Stalks of a tuft lie much the same way, and hang down a slope.
      const turn = lie + (c(1) - 0.5) * 2.6;
      const way = V(Math.cos(turn), 0, Math.sin(turn)).addScaledVector(down, 0.9);
      way.addScaledVector(out, -way.dot(out)).normalize();
      const l = long * (0.5 + 0.8 * c(2));
      const from = at.clone().add(V((c(3) - 0.5) * 0.16, 0, (c(4) - 0.5) * 0.16));
      if (hayDepth(h, from.x, from.z) > 0.02) from.y = hayTop(h, from.x, from.z);
      const lift = 0.02 + 0.07 * c(5) * Math.min(1, long * 3);
      const mid = from.clone().addScaledVector(way, l * 0.55).addScaledVector(out, lift);
      const end = from.clone().addScaledVector(way, l).addScaledVector(out, lift * (0.2 + 0.9 * c(6)));
      for (const q of [from, mid, end]) {
        if (h.corner) q.set(Math.max(h.x + 0.01, q.x), q.y, Math.max(h.z + 0.01, q.z));
        q.y = Math.max(q.y, h.floor + 0.004, hayTop(h, q.x, q.z) + (q === from ? -0.01 : 0.008));
      }
      straw.stalk(from, mid, end, out, 0.016 + 0.01 * c(7), hayTone(c(8)));
    }
  };
  // One tuft to each cell of a grid, so that no bare patch is left.
  const back = h.corner ? 0 : 1.15;
  for (let x = h.x - back * h.wide + step / 2; x < h.x + h.wide * 1.15; x += step)
    for (let z = h.z - back * h.long + step / 2; z < h.z + h.long * 1.15; z += step) {
      const [jx, jz] = [x + (chance(3, x, z) - 0.5) * step, z + (chance(4, x, z) - 0.5) * step];
      const d = hayDepth(h, jx, jz);
      if (d < 0) continue;
      const n = d < 0.28 ? 7 : 5;
      // A steep side shows more of itself than its ground does.
      tuft(jx, jz, Math.round(n * Math.min(1.7, 1 / Math.max(0.35, hayFace(h, jx, jz).y) ** 0.5)), 0.3);
    }
  // Beyond its foot, fewer and fewer.
  for (let k = 0; k < beyond; k++) {
    const turn = chance(5, k) * (h.corner ? Math.PI / 2 : 2 * Math.PI);
    const side = (c: number) => Math.sign(c) * Math.abs(c) ** 0.87;
    const r = 0.97 + 0.42 * chance(6, k) ** 2.2;
    const x = h.x + side(Math.cos(turn)) * h.wide * r;
    const z = h.z + side(Math.sin(turn)) * h.long * r;
    if (free(x, z)) tuft(x, z, chance(7, k) > 0.5 ? 5 : 2, 0.2);
  }
  return straw.done();
}
