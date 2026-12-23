// A town's stone bridge: one big arch, high enough for a man to fight under, and a humped deck.

import { BufferAttribute, BufferGeometry } from "three";
import { hash3, mulberry32 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { cut, grained, hewn, own, put, rod, type Drawn, type V2, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";

/** Half its width, over the walls. */
const WIDE = 2;
/** The deck's height along the bridge, for x from 0 out to either end. It is what she walks on. */
const HUMP: readonly V2[] = [[0, 3.2], [1.3, 3.2], [3.4, 2.12], [7, 0]];
/** The arch: half its span, its rise, and how deep the ring of dressed blocks round it is. */
const ARCH = { a: 2.5, b: 2.6, ring: 0.42 };
/** The parapets' height over the deck: the near one low, so that it hides nobody. */
const NEAR = 0.42;
const FAR = 0.8;
/** Where the near parapet has a wooden board instead of stone, to either side of the middle. */
const GAP = 0.95;

function deck(x: number): number {
  const at = Math.min(Math.abs(x), 7);
  const i = HUMP.findIndex(([to], k) => k > 0 && at <= to);
  const [[x0, y0], [x1, y1]] = [HUMP[i - 1]!, HUMP[i]!];
  return y0 + ((y1 - y0) * (at - x0)) / (x1 - x0);
}

/** The arch's line, `out` metres outside its opening, `t` of the way over from +x to -x. */
const over = (t: number, out = 0): V2 => [Math.cos(t * Math.PI) * (ARCH.a + out), Math.sin(t * Math.PI) * (ARCH.b + out)];

// The six faces of a block, by its corners: 1 is +x, 2 is +y, 4 is +z.
const FACES = [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]] as const;

/**
 * A dressed block between eight corners, its edges taken off by `bevel`, and each corner out of true
 * by `rough`. A corner's place in the list has 1 for +x, 2 for +y and 4 for +z.
 */
function block(corners: readonly V3[], bevel: number, rough: number, seed: number): BufferGeometry {
  const c = corners.map((p, i) => p.map((n, k) => n + (hash3(seed * 1.7 + i, k * 3.1, seed) - 0.5) * 2 * rough) as unknown as V3);
  const step = (from: V3, to: V3): V3 => {
    const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]] as const;
    const long = Math.hypot(...d) || 1;
    const b = Math.min(bevel, long * 0.4) / long;
    return [d[0] * b, d[1] * b, d[2] * b];
  };
  // Each face draws in from its edges, and strips and corners join the faces up again.
  const inset = FACES.map((f) => new Map(f.map((v, i) => {
    const [a, b] = [step(c[v]!, c[f[(i + 1) % 4]!]!), step(c[v]!, c[f[(i + 3) % 4]!]!)];
    return [v as number, [c[v]![0] + a[0] + b[0], c[v]![1] + a[1] + b[1], c[v]![2] + a[2] + b[2]] as V3];
  })));
  const points: V3[] = [];
  const quad = (p: V3, q: V3, r: V3, s: V3) => points.push(p, q, r, p, r, s);
  FACES.forEach((f, i) => {
    const mine = inset[i]!;
    quad(mine.get(f[0])!, mine.get(f[1])!, mine.get(f[2])!, mine.get(f[3])!);
    f.forEach((a, k) => {
      const b = f[(k + 1) % 4]!;
      const j = FACES.findIndex((g, n) => n > i && (g as readonly number[]).includes(a) && (g as readonly number[]).includes(b));
      if (j >= 0) quad(mine.get(b)!, mine.get(a)!, inset[j]!.get(a)!, inset[j]!.get(b)!);
    });
  });
  for (let v = 0; v < 8; v++) {
    const [p, q, r] = inset.filter((m) => m.has(v)).map((m) => m.get(v)!) as [V3, V3, V3];
    const odd = ((v & 1) + ((v >> 1) & 1) + ((v >> 2) & 1)) % 2 === 1;
    points.push(...(odd ? [p, q, r] : [p, r, q]));
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points.flat()), 3));
  return own(grained(g, seed, 0.2));
}

/** A block with upright ends that lies along the deck: from `x0` to `x1`, between two heights over the deck and two depths. */
const along = (x0: number, x1: number, low: number, high: number, z0: number, z1: number, bevel: number, rough: number, seed: number): BufferGeometry =>
  block([0, 1, 2, 3, 4, 5, 6, 7].map((i): V3 => {
    const x = i & 1 ? x1 : x0;
    return [x, deck(x) + (i & 2 ? high : low), i & 4 ? z1 : z0];
  }), bevel, rough, seed);

/** Cuts a convex shape along a line: keeps the side where `nx * x + ny * y <= d`. */
function clipped(shape: readonly V2[], nx: number, ny: number, d: number): V2[] {
  const out: V2[] = [];
  shape.forEach((p, i) => {
    const q = shape[(i + 1) % shape.length]!;
    const [a, b] = [nx * p[0] + ny * p[1] - d, nx * q[0] + ny * q[1] - d];
    if (a <= 0) out.push(p);
    if (a * b < 0) out.push([p[0] + ((q[0] - p[0]) * a) / (a - b), p[1] + ((q[1] - p[1]) * a) / (a - b)]);
  });
  return out;
}

const area = (s: readonly V2[]) => Math.abs(s.reduce((n, [x, y], i) => n + x * s[(i + 1) % s.length]![1] - y * s[(i + 1) % s.length]![0], 0)) / 2;

/** The shapes of the field stones in one side wall: rough rows of unlike stones, each reaching halfway to its neighbours. */
function stones(seed: number): V2[][] {
  const random = mulberry32(seed);
  const middles: V2[] = [];
  for (let y = 0.17, row = 0; y < 3.3; y += 0.36, row++) {
    for (let x = -7.2 + random() * 0.4; x < 7.2; x += 0.34 + random() * 0.38) middles.push([x, y + (random() - 0.5) * 0.24]);
  }
  const out: V2[][] = [];
  for (const [x, y] of middles) {
    if (y > deck(x) + 0.15 || (x / (ARCH.a + ARCH.ring)) ** 2 + (y / (ARCH.b + ARCH.ring)) ** 2 < 0.93) continue;
    let s: V2[] = [[x - 1, y - 1], [x + 1, y - 1], [x + 1, y + 1], [x - 1, y + 1]];
    for (const [u, v] of middles) {
      const [dx, dy] = [u - x, v - y];
      const far = Math.hypot(dx, dy);
      if (far > 0 && far < 1.6) s = clipped(s, dx / far, dy / far, (x * dx + y * dy) / far + far / 2 - 0.014);
    }
    s = clipped(s, 0, -1, 0.02);
    for (const side of [1, -1]) {
      for (let i = 1; i < HUMP.length; i++) {
        const [[x0, y0], [x1, y1]] = [HUMP[i - 1]!, HUMP[i]!];
        const long = Math.hypot(x1 - x0, y1 - y0);
        const [nx, ny] = [(side * (y0 - y1)) / long, (x1 - x0) / long];
        s = clipped(s, nx, ny, nx * side * x0 + ny * y0 - 0.1);
      }
    }
    // Round the arch, up to the line that touches its ring nearest this stone.
    const t = Math.atan2(y / (ARCH.b + ARCH.ring), x / (ARCH.a + ARCH.ring)) / Math.PI;
    const [px, py] = over(t, ARCH.ring + 0.012);
    const [nx, ny] = [px / (ARCH.a + ARCH.ring) ** 2, py / (ARCH.b + ARCH.ring) ** 2];
    s = clipped(s, -nx, -ny, -nx * px - ny * py);
    const round = s.reduce((n, [u, v], i) => n + Math.hypot(u - s[(i + 1) % s.length]![0], v - s[(i + 1) % s.length]![1]), 0);
    // A sliver between two stones is left to the mortar.
    if (s.length > 2 && area(s) > 0.012 && area(s) > 0.034 * round ** 2) out.push(s);
  }
  return out;
}

/** A field stone in the wall, seen from +z: a shape with its corners worn round, that swells out to `proud`. */
function fieldstone(shape: readonly V2[], proud: number, seed: number): BufferGeometry {
  const worn = shape.flatMap(([x, y], i): V2[] => {
    const [u, v] = shape[(i + 1) % shape.length]!;
    return [[x + (u - x) * 0.22, y + (v - y) * 0.22], [x + (u - x) * 0.78, y + (v - y) * 0.78]];
  });
  const [cx, cy] = [worn.reduce((n, p) => n + p[0], 0) / worn.length, worn.reduce((n, p) => n + p[1], 0) / worn.length];
  const size = Math.sqrt(area(shape));
  const points: number[] = [];
  const n = worn.length;
  // Its foot in the mortar, its shoulder, and a broad face that is nearly flat.
  for (const [k, z] of [[1, 0], [0.95, 0.62], [0.74, 0.94]] as const) {
    worn.forEach(([x, y], i) => points.push(cx + (x - cx) * k, cy + (y - cy) * k, z * proud + (z > 0.7 ? (hash3(seed, i, 2.2) - 0.5) * 0.09 * size : 0)));
  }
  points.push(cx, cy, proud * 1.02 + (hash3(seed, 5.5, 1) - 0.4) * 0.06 * size);
  const faces: number[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    for (const r of [0, n]) faces.push(r + i, r + j, r + n + i, r + j, r + n + j, r + n + i);
    faces.push(2 * n + i, 2 * n + j, 3 * n);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setIndex(faces);
  return own(grained(g, seed, 0.26));
}

/** Which stone it is: mostly grey, some reddish, some dark, as fields give them. */
const kindOf = (seed: number): SurfaceId => {
  const n = hash3(seed, 9.1, 4.4);
  return n < 0.62 ? "fieldstone" : n < 0.76 ? "fieldstoneRed" : "fieldstoneDark";
};

/** Places from `from` to `to`, about `each` apart, a little uneven. */
function joints(from: number, to: number, each: number, seed: number): number[] {
  const n = Math.max(1, Math.round((to - from) / each));
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * (i + (i > 0 && i < n ? (hash3(seed, i, 7.3) - 0.5) * 0.5 : 0))) / n);
}

function bridge(): Drawn[] {
  const out: Drawn[] = [];
  let seed = 100;
  const add = (surface: SurfaceId, geometry: BufferGeometry, part?: string) => out.push({ surface, geometry, ...(part ? { part } : {}) });

  // The body behind the stones: mortar and rubble, with the arch left open.
  const mortar: V2[] = [[-7, -0.05], ...[-7, -3.4, -1.3, 1.3, 3.4, 7].map((x): V2 => [x, deck(x) - 0.045]), [7, -0.05]];
  for (let i = 0; i <= 28; i++) {
    const [x, y] = over(i / 28, 0.03);
    mortar.push([x, i === 0 || i === 28 ? -0.05 : y]);
  }
  add("mortar", cut(mortar, 2 * WIDE - 0.13));

  // Field stones over both sides.
  for (const side of [1, -1]) {
    for (const s of stones(side === 1 ? 41 : 87)) {
      const g = fieldstone(s, 0.085 + 0.035 * hash3(++seed, 1, 1), seed);
      add(kindOf(seed), side === 1 ? put(g, [0, 0, WIDE - 0.085]) : put(g, [0, 0, -WIDE + 0.085], [0, Math.PI, 0]));
    }
  }

  // The arch: long dressed blocks on both faces with a keystone, and rows of shorter ones between them overhead.
  const ROWS = 21;
  for (let i = 0; i < ROWS; i++) {
    const key = i === (ROWS - 1) / 2;
    const wedge = (z0: number, z1: number, deep: number, gap: number, low: number) => {
      const [t0, t1] = [i / ROWS, (i + 1) / ROWS];
      const corner = (k: number): V3 => {
        const t = k & 1 ? t0 : t1;
        const [x, y] = over(t, k & 2 ? deep : low);
        // A joint's width off each side, along the arch.
        const off = (k & 1 ? 1 : -1) * gap;
        return [x - Math.sin(t * Math.PI) * off, y + Math.cos(t * Math.PI) * off, k & 4 ? z1 : z0];
      };
      return block([0, 1, 2, 3, 4, 5, 6, 7].map(corner), 0.018, 0.006, ++seed);
    };
    const deep = key ? ARCH.ring + 0.05 : ARCH.ring - 0.03 * (i % 2);
    const front = WIDE + (key ? 0.06 : 0.035);
    const back = 1.62 - 0.22 * (i % 2);
    add("cutStone", wedge(back, front, deep, 0.007, key ? -0.02 : 0));
    add("cutStone", wedge(-front, -back, deep, 0.007, key ? -0.02 : 0));
    const cuts = joints(-back + 0.014, back, 0.62, i * 3.3 + 1);
    for (let k = 0; k + 1 < cuts.length; k++) add(hash3(i, k, 3) < 0.7 ? "cutStone" : "fieldstone", wedge(cuts[k]!, cuts[k + 1]! - 0.014, 0.2, 0.008, 0.004 + 0.022 * hash3(i, k, 8)));
  }

  for (const side of [1, -1] as const) {
    const wall = side === 1 ? NEAR : FAR;
    const z = (from: number, to: number): [number, number] => (side === 1 ? [from, to] : [-to, -from]);
    // A band of slabs at the deck's height, standing out from the wall.
    const band = joints(-6.98, 6.98, 0.85, side * 5);
    for (let k = 0; k + 1 < band.length; k++) add("cutStone", along(band[k]! + 0.006, band[k + 1]! - 0.006, -0.12, 0.015, ...z(1.6, WIDE + 0.07), 0.02, 0.006, ++seed));
    // The parapet: courses of squared field stone under a coping that reaches over both its faces.
    const runs: V2[] = side === 1 ? [[-6.32, -GAP], [GAP, 6.32]] : [[-6.32, 6.32]];
    const rows = side === 1 ? 1 : 2;
    const top = wall - 0.13;
    for (const [from, to] of runs) {
      // Mortar in the middle of the wall, so that no light comes through its joints.
      const bends = [from + 0.03, ...[-3.4, -1.3, 1.3, 3.4].filter((x) => x > from && x < to), to - 0.03];
      for (let k = 0; k + 1 < bends.length; k++) add("mortar", along(bends[k]!, bends[k + 1]!, -0.03, top + 0.04, ...z(1.7, 1.95), 0.002, 0, ++seed));
      for (let r = 0; r < rows; r++) {
        const cuts = joints(from, to, 0.52, side * 11 + r * 2.7 + from);
        for (let k = 0; k + 1 < cuts.length; k++) {
          const face = 0.012 * hash3(k, r, side);
          add(hash3(++seed, 2, 2) < 0.68 ? "fieldstone" : "fieldstoneDark", along(cuts[k]! + 0.007, cuts[k + 1]! - 0.007, 0.01 + (r * top) / rows, ((r + 1) * top) / rows - 0.008, ...z(1.66 + face, 1.99 - face), 0.03, 0.009, seed));
        }
      }
      const cope = joints(from - 0.02, to + 0.02, 0.95, side * 17 + from);
      for (let k = 0; k + 1 < cope.length; k++) add("cutStone", along(cope[k]! + 0.006, cope[k + 1]! - 0.006, top, wall, ...z(1.61, 2.04), 0.03, 0.006, ++seed));
    }
    // A squat post ends it at each foot of the bridge.
    for (const end of [1, -1]) {
      const x = end * 6.58;
      const high = side === 1 ? deck(6.33) + 0.45 : 1.3;
      const post = (half: number, low: number, up: number) => {
        const [z0, z1] = z(1.825 - half, 1.825 + half);
        return block([0, 1, 2, 3, 4, 5, 6, 7].map((i): V3 => [x + (i & 1 ? half : -half), i & 2 ? up : low, i & 4 ? z1 : z0]), 0.025, 0.007, ++seed);
      };
      add("cutStone", post(0.25, -0.04, side === 1 ? high - 0.13 : 0.6));
      if (side === -1) add("cutStone", post(0.245, 0.608, high - 0.15));
      add("cutStone", post(0.29, high - (side === 1 ? 0.125 : 0.145), high));
    }
  }

  // Paving in rows across the deck, from parapet to parapet, each stone a little higher or lower.
  const lines = joints(-6.97, 6.97, 0.245, 2.2);
  for (let r = 0; r + 1 < lines.length; r++) {
    const row = joints(-1.6, 1.6, 0.27, r * 1.9 + 3);
    for (let k = 0; k + 1 < row.length; k++) {
      const [x0, x1, z0, z1] = [lines[r]! + 0.008, lines[r + 1]! - 0.008, row[k]! + 0.008, row[k + 1]! - 0.008];
      const up = (hash3(r, k, 6) - 0.5) * 0.024;
      const tilt = (hash3(r, k, 9) - 0.5) * 0.012;
      const p = (x: number, z: number, y: number): V3 => [x, deck(x) + y, z];
      const b = 0.028;
      const low = [p(x0, z0, -0.05), p(x0, z1, -0.05), p(x1, z1, -0.05), p(x1, z0, -0.05)];
      const high = [p(x0 + b, z0 + b, up - tilt), p(x0 + b, z1 - b, up + tilt), p(x1 - b, z1 - b, up + tilt), p(x1 - b, z0 + b, up - tilt)];
      const points: V3[] = [high[0]!, high[1]!, high[2]!, high[0]!, high[2]!, high[3]!];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        points.push(low[i]!, low[j]!, high[j]!, low[i]!, high[j]!, high[i]!);
      }
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(new Float32Array(points.flat()), 3));
      add(hash3(r, k, 1) < 0.07 ? "fieldstoneRed" : hash3(r, k, 2) < 0.45 ? "fieldstone" : "cutStone", own(grained(g, ++seed, 0.24)));
    }
  }

  // In the middle of the near parapet a board stands in for the stone, pegged to two oak posts.
  for (const x of [-PEG, PEG]) {
    add("woodDark", put(hewn(0.13, 0.5, 0.13, 0.015, 0.005), [x, 3.2 + 0.18, 1.97]));
    add("iron", rod([x, 3.2 + RAIL, 1.9], [x, 3.2 + RAIL, 2.135], 0.016, 0.016, 8));
    add("iron", rod([x, 3.2 + RAIL, 2.13], [x, 3.2 + RAIL, 2.145], 0.034, 0.026, 8));
  }
  add("woodGrey", put(hewn(2 * PEG + 0.3, 0.19, 0.055, 0.012, 0.006), [0, 3.2 + RAIL, 2.0725]), "rail");
  return out;
}

const PEG = 0.82;
const RAIL = 0.31;

/** A tilted box whose top runs from one point of the bridge's length to another, `thick` through. */
function ramp([x0, y0]: V2, [x1, y1]: V2, thick: number, z: number, deep: number): BodyBox {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const long = Math.hypot(dx, dy);
  const down = dy > 0 ? -1 : 1;
  const [nx, ny] = [-dy / long, dx / long];
  return {
    at: [(x0 + x1) / 2 - (nx * thick) / 2, (y0 + y1) / 2 - (ny * thick) / 2, z],
    size: [long, thick, deep],
    slope: { down: down === 1 ? "+x" : "-x", degrees: (Math.atan2(Math.abs(dy), dx) * 180) / Math.PI },
  };
}

function body(): BodyBox[] {
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, more: Partial<BodyBox> = {}): BodyBox => ({
    at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
    size: [x1 - x0, y1 - y0, z1 - z0],
    ...more,
  });
  const out: BodyBox[] = [box(-1.3, 1.3, 2.66, 3.2, -WIDE, WIDE)];
  for (const s of [1, -1]) {
    // Always from the lower x to the higher.
    const span = (a: number, b: number): [number, number] => (s === 1 ? [a, b] : [-b, -a]);
    const way = (a: V2, b: V2): [V2, V2] => (s === 1 ? [a, b] : [[-b[0], b[1]], [-a[0], a[1]]]);
    // What she walks on, and under it the two feet of the arch, in steps. The arch itself is open.
    for (let i = 2; i < HUMP.length; i++) out.push(ramp(...way(HUMP[i - 1]!, HUMP[i]!), 0.45, 0, 2 * WIDE));
    out.push(box(...span(1.3, 1.95), 2.05, 2.72, -WIDE, WIDE), box(...span(1.95, 2.38), 1.4, 2.4, -WIDE, WIDE));
    for (const [a, b] of [[2.38, 3.4], [3.4, 4.4], [4.4, 5.4], [5.4, 6.4]] as const) out.push(box(...span(a, b), 0, deck(b), -WIDE, WIDE));
    // The parapets, and the posts at their ends.
    for (const [z, high] of [[1.825, NEAR], [-1.825, FAR]] as const) {
      const up = ([x, y]: V2): V2 => [x, y + high];
      out.push(ramp(...way(up(HUMP[1]!), up(HUMP[2]!)), high, z, 0.42), ramp(...way(up(HUMP[2]!), up([6.32, deck(6.32)])), high, z, 0.42));
      const top = z > 0 ? deck(6.33) + 0.45 : 1.3;
      out.push(box(...span(6.29, 6.87), 0, top, z - 0.29, z + 0.29));
    }
    out.push(box(...span(GAP, 1.3), 3.2, 3.2 + NEAR, 1.615, 2.035));
  }
  out.push(box(-1.3, 1.3, 3.2, 3.2 + FAR, -2.035, -1.615));
  out.push(box(-GAP, GAP, 3.2, 3.2 + NEAR, 1.9, 2.1, { in: ["whole"] }));
  return out;
}

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;

const stoneBridge: MadeThing = {
  id: "stone-bridge",
  name: "Stone bridge with one arch",
  category: "building",
  settings: ["road", "village", "water"],
  draw: bridge,
  states: {
    whole: { label: "Whole" },
    // One peg gives, and the board swings down on the other, outside the wall.
    loose: { label: "Board loose", seconds: 0.5, parts: { rail: { at: [0, 0, 0.012], turn: [0, 0, -1.02], about: [-PEG, 3.2 + RAIL, 2.0725] } } },
  },
  body: body(),
  references: [
    { title: "Tartu-Kivisild-drawing", maker: "Michael Declan Walsh", year: "2004", collection: "Wikimedia Commons", url: commons("Tartu-Kivisild-drawing.jpg"), licence: "CC BY 3.0", took: "The Stone Bridge of Tartu's whole outline: a round arch in a ring of long dressed blocks, a band of stone at the deck, a low parapet with a coping and a post at its end" },
    { title: "Tartu Kivisild, c 1913", maker: "maker unknown", year: "about 1913", collection: "Wikimedia Commons", url: commons("Tartu_Kivisild,_c_1913.jpg"), licence: "Public domain", took: "The arch seen from the bank: its blocks' length and number, and the dressed stone overhead inside it" },
    { title: "TKM 1247G, Tartu Kivisild", maker: "Georg Friedrich Schlater", year: "about 1832", collection: "Tartu Art Museum", url: commons("TKM_1247G,_Tartu_Kivisild,_Georg_Friedrich_Schlater.jpg"), licence: "Public domain", took: "The parapet's height against the people on the bridge" },
    { title: "Albu mõisa sild 2012", maker: "Ivar Leidus", year: "2012", collection: "Wikimedia Commons", url: commons("Albu_m%C3%B5isa_sild_2012.jpg"), licence: "CC BY-SA 3.0 ee", took: "The walls: field stones of unlike size and colour in pale mortar, and a deck that rises to a hump" },
  ],
  changed: "One arch of the town's bridge by itself, without its gateways, piers and drawbridge, and much smaller. The walls are the country bridge's field stone. The deck is steeper than either, to clear the arch in a short length, and the near parapet is lower than the far one, so that it hides nobody.",
  guessed: "The stonework overhead inside the arch, the paving, and the wooden board where the parapet is open, with how it comes loose. The measures.",
};

export default [stoneBridge];
