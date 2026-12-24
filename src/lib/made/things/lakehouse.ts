// A fishing household on the shore of a wide lake, left by its people, and what stands by the water
// before it: a landing stage, and nets hung out to dry.

import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { hash3, mulberry32 } from "../../random";
import type { BodyBox, MadeState, MadeThing, PartPose } from "../contract";
import { ball, bent, box as block, cut, hewn, merged, mirrored, own, put, ring, rod, smooth, type Drawn, type V2, type V3 } from "../kit";
import { beam, between, courses, frame, logWall, moved, pitched, plankDoor, ridgeBoards, roofPoles, toned, type Hole } from "../logs";

/** A box of a body between two corners. */
const box = (xa: number, xb: number, ya: number, yb: number, za: number, zb: number, more: Partial<BodyBox> = {}): BodyBox => ({
  at: [(xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2],
  size: [xb - xa, yb - ya, zb - za],
  ...more,
});
/** Smooth noise about 0, from -1 to 1. */
const rolls = (x: number, y: number, z: number) => (smooth(x + 50, y + 50, z + 50) - 0.5) * 2;

// ---- The landing stage.

/** Its shore end, where the way up ends, and its far end. The way up is as steep as `TOP` over that. */
const JETTY = { from: -3.5, up: -1.85, to: 3.5, half: 0.9 };
const TOP = 0.6;
const PLANK = 0.06;

function jetty(): Drawn[] {
  const out: Drawn[] = [];
  const { from, up, to, half } = JETTY;
  /** Wet and dark at the foot, and bleached above. */
  const wet = (d: Drawn): Drawn => ({ ...d, geometry: toned(d.geometry, (_x, y) => 0.5 + 0.5 * Math.min(1, Math.max(0, y + 0.1) / 0.45)) });
  // Pairs of posts driven into the bed, none quite upright. Some stand up past the deck, and boats are tied to them.
  const rows = [up + 0.08, 0.05, 1.75, to - 0.28];
  rows.forEach((x, i) => {
    for (const side of [1, -1]) {
      const high = i === 3 ? 1.18 + 0.1 * side : i === 1 && side < 0 ? 1.02 : TOP - PLANK - 0.05;
      const lean = 0.05 * (hash3(i, side, 3) - 0.5);
      out.push(...beam([x + lean, -0.28, side * (half + 0.04)], [x - lean, high, side * (half + 0.02)], 0.095 + 0.015 * hash3(i, side, 1), { seed: 10 + 2 * i + side, taper: 0.12 }).map(wet));
    }
    // The log across each pair, which the planks lie on.
    out.push(...beam([x + 0.02, TOP - PLANK - 0.085, -half - 0.2 - 0.08 * hash3(i, 1, 1)], [x - 0.01, TOP - PLANK - 0.085, half + 0.2 + 0.08 * hash3(i, 2, 1)], 0.085, { seed: 30 + i }).map((d) => ({ ...d, geometry: toned(d.geometry, 0.85) })));
  });

  // Broad planks along it, two to a length, worn at their ends. One has been replaced by a paler one.
  const random = mulberry32(41);
  const n = 6;
  const cuts = Array.from({ length: n + 1 }, (_, i) => -half + 0.06 + ((2 * half - 0.12) * (i + (i > 0 && i < n ? (random() - 0.5) * 0.3 : 0))) / n);
  const rise = Math.atan2(TOP, up - from);
  for (let i = 0; i < n; i++) {
    const [w, z] = [cuts[i + 1]! - cuts[i]! - 0.014, (cuts[i]! + cuts[i + 1]!) / 2];
    const joint = rows[i % 2 ? 1 : 2]!;
    for (const [a, b] of [[up + 0.01, joint - 0.004], [joint + 0.004, to + 0.02 + 0.14 * random()]] as const) {
      const g = put(hewn(b - a, PLANK, w, 0.012, 0.004), [(a + b) / 2, TOP - PLANK / 2 + (random() - 0.5) * 0.008, z], [(random() - 0.5) * 0.02, 0, 0]);
      const light = i === 4 && a > 0 ? 1.13 : 0.92 + 0.14 * random();
      out.push({ surface: "plankOld", geometry: toned(g, (x) => light * (0.8 + 0.2 * Math.min(1, Math.min(x - a, b - x) / 0.18))) });
    }
    // The way up from the shore, its planks' feet on the sand.
    const long = Math.hypot(up - from, TOP) - 0.02 - 0.08 * random();
    const g = put(hewn(long, PLANK, w, 0.012, 0.004), [0, 0, 0], [0, 0, rise]);
    const light = 0.86 + 0.14 * random();
    out.push({ surface: "plankOld", geometry: toned(put(g, [up - (Math.cos(rise) * long) / 2 + Math.sin(rise) * 0.03, TOP - (Math.sin(rise) * long) / 2 - Math.cos(rise) * 0.03, z]), (_x, y) => light * (0.72 + 0.28 * Math.min(1, y / 0.3))) });
  }
  // Slats across the way up, to keep a foot from slipping, on two poles that carry it.
  const on = (t: number, over: number): readonly [number, number] => [from + (up - from) * t - Math.sin(rise) * over, TOP * t + Math.cos(rise) * over];
  for (const [i, t] of [0.22, 0.42, 0.62, 0.82].entries()) {
    const [x, y] = on(t, 0.012);
    out.push({ surface: "plankOld", geometry: toned(put(put(hewn(2 * half - 0.16 - 0.1 * hash3(i, 1, 2), 0.035, 0.07, 0.008, 0.003), [0, 0, 0], [0, Math.PI / 2, 0]), [x, y, 0.03 * (hash3(i, 2, 2) - 0.5)], [0, 0, rise]), 0.9) });
  }

  // A pole along each edge, tied down to the logs under it, as a kerb.
  for (const side of [1, -1]) {
    const z = side * (half - 0.07);
    out.push(...beam([up - 0.05, TOP + 0.055, z], [to - 0.02, TOP + 0.05, z - side * 0.015], 0.062, { seed: 50 + side, taper: 0.16, tone: 1.05 }));
    for (const [i, x] of [up + 0.08, 0.05, 1.75, to - 0.28].entries()) {
      const a = x + 0.1 * (hash3(i, side, 7) - 0.5) + (i === 3 ? -0.16 : 0.17);
      const loop = Array.from({ length: 9 }, (_, k): V3 => {
        const t = (k / 9) * Math.PI * 2;
        return [a + 0.012 * Math.cos(2 * t), TOP + 0.025 + Math.sin(t) * 0.112, z + Math.cos(t) * 0.076];
      });
      out.push({ surface: "rope", geometry: toned(bent(loop, 0.014, 6, 22, true), 0.7) });
    }
  }
  // The end of a boat's rope, left round the last post.
  const post: V3 = [to - 0.28, 0, half + 0.02];
  const turns = Array.from({ length: 26 }, (_, k): V3 => {
    const t = (k / 8) * Math.PI * 2;
    return [post[0] + Math.cos(t) * 0.112, 0.86 + 0.03 * (k / 8) * 1.2, post[2] + Math.sin(t) * 0.112];
  });
  out.push({ surface: "rope", geometry: bent([...turns, [post[0] - 0.02, 0.92, post[2] - 0.17], [post[0] - 0.05, 0.75, post[2] - 0.22], [post[0] - 0.12, 0.632, post[2] - 0.3], [post[0] - 0.45, 0.625, post[2] - 0.42], [post[0] - 0.7, 0.625, post[2] - 0.25]], 0.017, 7, 120) });
  return out;
}

function jettyBody(): BodyBox[] {
  const { from, up, to, half } = JETTY;
  const degrees = (Math.atan2(TOP, up - from) * 180) / Math.PI;
  const [s, c] = [Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)];
  const thick = 0.2;
  const posts = [[to - 0.28, 1, 1.28], [to - 0.28, -1, 1.08], [0.05, -1, 1.02]] as const;
  return [
    box(up, to + 0.08, 0, TOP, -half, half),
    { at: [(from + up) / 2 + (s * thick) / 2, TOP / 2 - (c * thick) / 2, 0], size: [Math.hypot(up - from, TOP), thick, 2 * half - 0.1], slope: { down: "-x", degrees } },
    ...posts.map(([x, side, high]) => box(x - 0.1, x + 0.1, TOP, high, side * (half + 0.02) - 0.1, side * (half + 0.02) + 0.1)),
  ];
}

// ---- Nets.

/**
 * A net of real threads, `across` meshes by `down`, standing on their corners as a net's do when it
 * hangs. `at` gives a knot's place for a share across and down, and `r` is half a thread's thickness,
 * several times life's, so that one sees threads and not a haze.
 */
function net(across: number, down: number, at: (u: number, v: number) => V3, r = 0.0055): BufferGeometry {
  const points: number[] = [];
  const normals: number[] = [];
  const [a, b, way, side, other] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const knot = (i: number, j: number) => at(Math.min(1, Math.max(0, (i + (j % 2) / 2) / across)), j / down);
  const thread = (from: V3, to: V3) => {
    a.set(...from);
    b.set(...to);
    way.subVectors(b, a);
    if (way.length() < 1e-4) return;
    way.normalize();
    side.set(Math.abs(way.y) > 0.9 ? 1 : 0, Math.abs(way.y) > 0.9 ? 0 : 1, 0).cross(way).normalize();
    other.crossVectors(way, side);
    const corner = (k: number) => {
      const t = (k / 3) * Math.PI * 2;
      return side.clone().multiplyScalar(Math.cos(t)).addScaledVector(other, Math.sin(t));
    };
    for (let k = 0; k < 3; k++) {
      const [n, m] = [corner(k), corner(k + 1)];
      for (const [end, out] of [[a, n], [a, m], [b, n], [b, n], [a, m], [b, m]] as const) {
        points.push(end.x + out.x * r, end.y + out.y * r, end.z + out.z * r);
        normals.push(out.x, out.y, out.z);
      }
    }
  };
  for (let j = 0; j < down; j++) for (let i = 0; i <= across; i++) {
    const odd = j % 2 === 1;
    // From each knot one thread goes down to the left and one to the right.
    if (!odd) {
      if (i < across) thread(knot(i, j), knot(i, j + 1));
      if (i > 0) thread(knot(i, j), knot(i - 1, j + 1));
    } else if (i < across) {
      thread(knot(i, j), knot(i, j + 1));
      thread(knot(i, j), knot(i + 1, j + 1));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  return own(g);
}

/** A float of pine bark on a net's upper line: a thick little board, the line through it. */
const float = (at: V3, seed: number): BufferGeometry => put(hewn(0.055, 0.13 + 0.03 * hash3(seed, 1, 1), 0.035, 0.012, 0.004), at, [0.5 * (hash3(seed, 2, 1) - 0.5), 2 * hash3(seed, 3, 1), 0.7 * (hash3(seed, 4, 1) - 0.5)]);

/** The poles the nets hang on: where each stands, how high, and how it leans. */
const POLES = [
  { x: -2.9, high: 2.05, tie: 1.84, lean: -0.13 },
  { x: -1.3, high: 2.28, tie: 1.96, lean: 0.09 },
  { x: 0.12, high: 1.98, tie: 1.76, lean: -0.05 },
  { x: 1.72, high: 2.2, tie: 1.92, lean: 0.07 },
  { x: 2.92, high: 2.02, tie: 1.7, lean: 0.12 },
] as const;

/** How deep the line hangs between each two of them. */
const SAG = [0.42, 0.3, 0.5, 0.24] as const;

function netPoles(): Drawn[] {
  const out: Drawn[] = [];
  const top = (p: (typeof POLES)[number]) => p.x + p.lean * (p.tie / p.high);
  POLES.forEach((p, i) => {
    // Young trees with the bark off, knotty and never straight.
    const bend = 0.05 * (hash3(i, 3, 3) - 0.5);
    const g = bent([[p.x, 0, 0], [p.x + p.lean * 0.4 + bend, p.high * 0.42, bend], [top(p), p.tie, 0], [p.x + p.lean, p.high, -0.01]], (t) => 0.036 - 0.013 * t + 0.004 * Math.sin(t * 21 + i), 8, 16);
    out.push({ surface: "woodGrey", geometry: toned(g, (_x, y) => 0.7 + 0.3 * Math.min(1, y / 0.5)) });
    // A small stone or two hold its foot.
    for (const k of i % 2 ? [0] : [0, 1]) out.push({ surface: "fieldstone", geometry: toned(put(ball(0.075 + 0.03 * hash3(i, k, 2), [1.2, 0.7, 1], 0.2, 2), [p.x + (k ? -0.08 : 0.085), 0.035, k ? 0.05 : -0.045]), 0.7) });
  });

  // The line along its upper edge hangs in a deep bow from pole to pole.
  const bay = (x: number) => Math.max(0, Math.min(POLES.length - 2, POLES.findIndex((p, k) => k > 0 && x <= top(p)) - 1));
  const line = (x: number): number => {
    const i = bay(x);
    const [a, b] = [POLES[i]!, POLES[i + 1]!];
    const t = (x - top(a)) / (top(b) - top(a));
    return a.tie + (b.tie - a.tie) * t - SAG[i]! * (4 * t * (1 - t)) ** 0.8;
  };
  const [x0, x1] = [top(POLES[0]), top(POLES[4])];
  /** How near a pole, from 1 at it to 0. */
  const near = (x: number) => Math.max(...POLES.map((p) => Math.exp(-(((x - top(p)) / 0.26) ** 2))));
  /** Where the line is for a share along the net, which is wider than the gaps it hangs in: it crowds at the poles, and falls from them in folds that spread. */
  const crowd = (x: number): number => {
    const i = bay(x);
    const [a, b] = [top(POLES[i]!), top(POLES[i + 1]!)];
    const t = (x - a) / (b - a);
    return a + (b - a) * (t - 0.115 * Math.sin(2 * Math.PI * t));
  };
  const hang = (u: number, v: number): V3 => {
    const wide = x0 + (x1 - x0) * u;
    const x = crowd(wide) + (wide - crowd(wide)) * Math.min(1, v * 1.6);
    const high = line(crowd(wide));
    // It is longer than the poles are high, so its foot lies on the ground, except where the poles hold it up.
    const long = high + 0.16 - 0.3 * near(wide) + 0.1 * rolls(wide * 1.3, 2, 2);
    const fallen = long * v - (high - 0.035);
    const y = fallen > 0 ? 0.035 + 0.015 * Math.abs(rolls(wide * 5, v * 9, 1)) : high - long * v;
    const fold = Math.min(1, v * 1.5) * (0.085 * Math.sin(wide * 10.5 + 1.6 * Math.sin(wide * 1.7)) + 0.12 * rolls(wide * 1.1, v * 1.5, 4)) + Math.max(0, fallen) * 1.1;
    return [x + 0.05 * rolls(wide * 2, v * 2.5, 9) * v, y, 0.045 + fold];
  };
  out.push({ surface: "netTwine", geometry: net(42, 16, hang, 0.008) });
  // Its lines, upper and lower, as thick as a finger, and the floats on the upper.
  const edge = (v: number, dy: number) => Array.from({ length: 49 }, (_, i): V3 => {
    const [x, y, z] = hang(i / 48, v);
    return [x, y + dy, z];
  });
  out.push({ surface: "rope", geometry: toned(bent(edge(0, 0.004), 0.013, 6, 130), 0.72) });
  out.push({ surface: "rope", geometry: toned(bent(edge(1, 0), 0.012, 6, 130), 0.6) });
  const floats = [];
  for (let i = 0; i < 17; i++) {
    const [x, y, z] = hang((i + 0.5 + 0.3 * (hash3(i, 1, 8) - 0.5)) / 17, 0);
    floats.push(float([x, y - 0.035, z + 0.012], i));
  }
  out.push({ surface: "bark", geometry: merged(floats) });
  // Stones tied along the lower line, which sink it in the water.
  const sinkers = [];
  for (let i = 0; i < 11; i++) {
    const [x, y, z] = hang((i + 0.5) / 11, 1);
    sinkers.push(put(ball(0.04, [1.25, 0.85, 0.9], 0.2, 1), [x, Math.max(0.03, y - 0.03), z], [0, i, 0]));
  }
  out.push({ surface: "fieldstone", geometry: merged(sinkers) });
  // Where the line is tied round each pole.
  for (const p of POLES) {
    const loop = Array.from({ length: 20 }, (_, k): V3 => [top(p) + Math.cos(k * 0.9) * 0.034, p.tie - 0.03 + 0.0035 * k, Math.sin(k * 0.9) * 0.034]);
    out.push({ surface: "rope", geometry: toned(bent([...loop, [top(p) + 0.05, p.tie - 0.02, 0.04], [top(p) + 0.055, p.tie - 0.16, 0.05]], 0.011, 5, 70), 0.75) });
  }
  return out;
}

// ---- The house, its covered yard and the net store, in one row.

/** The row's walls by their middles, from the left: the kitchen, the partition, the back room, the yard, the net store. */
const X = { left: -9, partition: -5.3, house: -1.6, store: 2.7, right: 9 } as const;
/** Front and back. The store's front stands a little further back, so that the gate shows from its side too. */
const Z = { front: 3.25, store: 2.75, back: -3.25 } as const;
/** Three roofs: where each starts and ends, how high and how steep it is, and how far its ridge is from the middle. */
const ROOFS = {
  house: { from: X.left - 0.45, to: X.house + 0.2, y: 4.42, pitch: 0.54, z: 0, front: 3.8, back: 3.72 },
  yard: { from: X.house + 0.16, to: X.store + 0.26, y: 3.5, pitch: 0.36, z: -0.25, front: 3.3, back: 3.35 },
  store: { from: X.store - 0.24, to: X.right + 0.42, y: 3.2, pitch: 0.36, z: -0.25, front: 3.45, back: 3.4 },
} as const;
type Roof = (typeof ROOFS)[keyof typeof ROOFS];
/** How high a roof's boards lie over a point. */
const under = (r: Roof, z: number) => r.y - Math.abs(z - r.z) * Math.tan(r.pitch);
/** The tops of the house's walls and the store's. */
const TOPS = { house: 2.42, store: 2.04 } as const;
/** The gate's opening between its posts, how high it is, and where it stands. */
const GATE = { from: -1.1, to: 2.2, high: 2.2, z: 3.3, post: 0.3 } as const;
const LEAF = (GATE.to - GATE.from) / 2;
/** The doors inside, all alike: along z, and as high as a man. */
const DOOR_HIGH = 1.97;
const DOORS = { partition: [0.55, 1.55], house: [-0.35, 0.65], store: [-0.35, 0.65] } as const;
/** Windows in the front, by their middles, and in the kitchen's end wall: how wide, and from where to where. */
const WINDOWS = [-7.5, -4.25, -2.75] as const;
const PANE = { wide: 0.72, low: 0.98, high: 1.83 } as const;
const END_WINDOW = 0.9;

/** Walls that are hidden to look in stay this high. */
const STUB = 0.27;
const over = (part: string) => (y: number) => (y > STUB ? part : undefined);
const HOUSE = courses(0.02, TOPS.house, 0.24, 13);
const STORE = courses(0.02, TOPS.store, 0.225, 17);

/** Moss pressed into the grooves between a wall's logs, where birds and years have left it. `face` is which side of the wall. */
function moss(runs: "x" | "z", at: number, from: number, to: number, lines: readonly number[], holes: readonly Hole[], seed: number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  lines.slice(1, -1).forEach((y, i) => {
    for (let s = from + 0.3 * hash3(seed, i, 1), k = 0; s < to - 0.3; k++) {
      const e = Math.min(to - 0.1, s + 0.15 + 0.6 * hash3(seed, i, k + 10) ** 2);
      if (!holes.some((h) => e > h.from - 0.1 && s < h.to + 0.1 && y > h.low - 0.1 && y < h.high + 0.25)) {
        const g = block(e - s, 0.018 + 0.022 * hash3(seed, i, k + 70), 0.034);
        out.push(runs === "x" ? put(g, [(s + e) / 2, y, at], [0.5, 0, 0]) : put(g, [at, y, (s + e) / 2], [0, Math.PI / 2, 0]));
      }
      // It lies in clumps, close together here and there.
      s = e + 0.02 + 2.6 * hash3(seed, i, k + 40) ** 3;
    }
  });
  return out;
}

/** A window: a plain frame of planks, a cross of bars, and its pane. It faces +z, its opening's foot at y 0. */
function windowIn(seed: number, pane: "paneDark" | "glass"): Drawn[] {
  const [w, h] = [PANE.wide, PANE.high - PANE.low];
  const bars = [put(hewn(0.04, h, 0.045, 0.006, 0.002), [0.01, h / 2, 0.03]), put(hewn(w, 0.036, 0.045, 0.006, 0.002), [0, h * 0.62, 0.03])];
  return [
    ...frame({ wide: w, high: h, deep: 0.33, plank: 0.115, lintel: 0.13, sill: 0.05, seed }).map((d) => ({ ...d, geometry: toned(d.geometry, 1.1) })),
    { surface: "plankOld", geometry: toned(merged(bars), 1.1) },
    { surface: pane, geometry: put(block(w + 0.02, h, 0.012), [0, h / 2, 0.005]) },
  ];
}

/** Upright boards that close a gable under a roof, from `low` up. They face +x or, with `side` -1, -x. */
function gable(at: number, side: 1 | -1, r: Roof, z0: number, z1: number, low: number, seed: number): Drawn[] {
  const random = mulberry32(seed * 131 + 7);
  const n = Math.round((z1 - z0) / 0.21);
  const boards = [];
  for (let i = 0; i < n; i++) {
    const w = (z1 - z0) / n;
    const [a, b] = [z0 + i * w + 0.003, z0 + (i + 1) * w + 0.004];
    const top = (z: number) => under(r, z) - 0.05;
    const foot = low - 0.05 * random();
    const points: V2[] = [[-b, foot], [-a, foot], [-a, top(a)], ...(a < r.z && b > r.z ? [[-r.z, top(r.z)] as V2] : []), [-b, top(b)]];
    const g = put(cut(points, 0.03), [at + side * (0.005 * (i % 2)), 0, 0], [0, Math.PI / 2, 0]);
    const light = 0.86 + 0.16 * random();
    boards.push(toned(g, (_x, y) => light * (0.8 + 0.2 * Math.min(1, (y - low) / 0.6))));
  }
  return [{ surface: "plankOld", geometry: merged(boards) }];
}

/** A slope of split shingles in rows, each lying over the one below, on close boards. Laid flat, as the slopes in ../logs are. */
function shingleSlope(long: number, down: number, seed: number, wide: number): Drawn[] {
  const random = mulberry32(seed * 419 + 3);
  const rows = Math.round(down / 0.29);
  const step = down / rows;
  const out: BufferGeometry[] = [];
  for (let k = 0; k < rows; k++) {
    for (let x = -long / 2; x < long / 2 - 0.02; ) {
      const w = Math.min(long / 2 - x, wide * (0.7 + 0.6 * random()));
      const thick = 0.022 + 0.01 * random();
      const slipped = random() < 0.02 ? 0.09 : 0;
      const lip = -(k + 1) * step - (k === rows - 1 ? 0.05 : 0.03) + (random() - 0.5) * 0.05 - slipped;
      const tall = step * 1.5;
      const g = put(block(w - 0.006, tall, thick), [x + w / 2, lip + tall / 2, 0.052 + 0.008 * random()], [-0.075, 0, (random() - 0.5) * 0.035]);
      const light = 0.72 + 0.11 * random() + 0.07 * rolls(x * 0.5, k * 0.4, seed);
      out.push(toned(g, (_x, y) => light * (y < lip + step * 0.5 ? 1 : 0.7)));
      x += w;
    }
  }
  return [{ surface: "plankOld", geometry: merged(out) }, { surface: "plankOld", geometry: toned(put(block(long - 0.04, down - 0.03, 0.024), [0, -down / 2, 0.012]), 0.5) }];
}

/** A slope of long boards in two layers, laid flat as those in ../logs are. The roofs here are wide, so only the upper boards towards the front have worn edges and the rest are plain. */
function longBoards(long: number, down: number, seed: number, front: boolean): Drawn[] {
  const random = mulberry32(seed * 311 + 17);
  const n = Math.round(long / 0.25);
  const each = long / n;
  const out: BufferGeometry[] = [];
  for (const upper of [false, true]) for (let i = 0; i < (upper ? n + 1 : n); i++) {
    const w = each * (upper ? 0.7 + 0.24 * random() : 0.9 + 0.07 * random());
    const middle = upper ? Math.min(long / 2 - w / 2 + 0.03, Math.max(-long / 2 + w / 2 - 0.03, -long / 2 + i * each)) : -long / 2 + (i + 0.5) * each;
    const high = down + (upper ? 0.03 : -0.02) + (random() - 0.35) * 0.14;
    const board = upper && front ? hewn(w, high, 0.03, 0.007, 0.0035) : block(w, high, 0.03);
    const g = put(board, [middle + (random() - 0.5) * 0.02, -high / 2 + 0.01, (upper ? 0.05 : 0.016) + random() * 0.006], [upper ? 0.004 : 0, (random() - 0.5) * 0.05, (random() - 0.5) * 0.013]);
    const light = 0.86 * (0.93 + 0.14 * random());
    out.push(toned(g, (_x, y) => light * (0.92 + 0.12 * Math.min(1, -y / down)) * (upper ? 1 : 0.82)));
  }
  return [{ surface: "plankOld", geometry: merged(out) }];
}

/** One of the three roofs: poles and rafters, its cover, boards along the ridge, and at an open gable a plain board along each edge. */
function roofed(r: Roof, cover: "shingles" | "boards", edges: readonly (1 | -1)[], seed: number): Drawn[] {
  const long = r.to - r.from;
  const out: Drawn[] = [];
  for (const back of [false, true]) {
    const down = (back ? r.back : r.front) / Math.cos(r.pitch);
    const slope: Drawn[] = [...roofPoles({ long, down, seed: seed + (back ? 1 : 0), each: back ? 1.6 : 0.8, rafter: back ? 2.6 : 1.7, r: 0.036 })];
    slope.push(...(cover === "shingles" ? shingleSlope(long, down, seed + (back ? 1 : 0), back ? 0.27 : 0.16) : longBoards(long, down, seed + (back ? 1 : 0), !back)));
    for (const e of edges) slope.push({ surface: "plankOld", geometry: toned(put(hewn(0.036, down - 0.02, 0.17, 0.008, 0.004), [e * (back ? -1 : 1) * (long / 2 + 0.022), -down / 2, -0.035]), 0.95) });
    out.push(...pitched(slope, r.pitch, r.y, back));
  }
  out.push(...moved(ridgeBoards({ long: long + 0.06, pitch: r.pitch, seed, wide: 0.22 }), [0, r.y + 0.09, 0]));
  return moved(out, [(r.from + r.to) / 2, 0, r.z], [0, 0, 0], "roof");
}

/** One leaf of the gate: heavy boards laid flat on uprights and a brace, with three long iron hinges and nothing to take hold of. It hangs at the origin and reaches to +x, its front facing +z. */
function gateLeaf(wide: number, high: number, seed: number): Drawn[] {
  const random = mulberry32(seed * 577 + 9);
  const n = 8;
  const cuts = Array.from({ length: n + 1 }, (_, i) => (high * (i + (i > 0 && i < n ? (random() - 0.5) * 0.34 : 0))) / n);
  const out: Drawn[] = [];
  for (let i = 0; i < n; i++) {
    const h = cuts[i + 1]! - cuts[i]! - 0.008;
    const g = put(hewn(wide - 0.012 * random(), h, 0.062, 0.013, 0.005), [wide / 2, (cuts[i]! + cuts[i + 1]!) / 2, (random() - 0.5) * 0.014], [0, 0, (random() - 0.5) * 0.006]);
    const light = 0.78 + 0.12 * random();
    out.push({ surface: "plankOld", geometry: toned(g, (_x, y) => light * (0.72 + 0.28 * Math.min(1, y / 0.7))) });
  }
  for (const x of [0.1, wide - 0.13]) out.push({ surface: "plankOld", geometry: toned(put(hewn(0.17, high - 0.06, 0.07, 0.014, 0.005), [x, high / 2, -0.064]), 0.8) });
  const [dx, dy] = [wide - 0.4, high - 0.4];
  out.push({ surface: "plankOld", geometry: toned(put(hewn(0.14, Math.hypot(dx, dy), 0.055, 0.012, 0.004), [wide / 2, high / 2, -0.056], [0, 0, -Math.atan2(dx, dy)]), 0.8) });
  for (const y of [0.3, high * 0.5, high - 0.28]) {
    const reach = wide * 0.84;
    const strap = put(hewn(reach, 0.1, 0.02, 0.006, 0.002), [reach / 2 - 0.03, y, 0.045]);
    const at = strap.getAttribute("position");
    for (let i = 0; i < at.count; i++) at.setY(i, y + (at.getY(i) - y) * (1.12 - 0.6 * Math.max(0, at.getX(i) / reach)));
    out.push({ surface: "iron", geometry: strap }, { surface: "iron", geometry: rod([-0.02, y - 0.1, 0.05], [-0.02, y + 0.11, 0.05], 0.03, 0.03, 8) });
    for (const k of [0.1, 0.34, 0.6, 0.86]) out.push({ surface: "iron", geometry: rod([reach * k, y, 0.05], [reach * k, y, 0.072], 0.021, 0.013, 6) });
  }
  return out;
}

function walls(out: Drawn[]): void {
  const past: V2 = [0.26, 0.19];
  const hole = ([from, to]: readonly [number, number] | readonly number[], low = -0.1, high: number = DOOR_HIGH): Hole => ({ from: from! - 0.05, to: to! + 0.05, low, high });
  const panes = (at: readonly number[]) => at.map((x) => hole([x - PANE.wide / 2, x + PANE.wide / 2], PANE.low, PANE.high + 0.02));
  const green: BufferGeometry[] = [];
  const greenFront: BufferGeometry[] = [];
  // The house. Its front and its cross walls can be hidden above a stub.
  const front = panes(WINDOWS);
  const end = panes([END_WINDOW]);
  out.push(...logWall({ runs: "x", at: Z.front, from: X.left, to: X.house, lines: HOUSE, past, holes: front, part: over("front"), seed: 11, tone: 0.86 }));
  out.push(...logWall({ runs: "x", at: Z.back, from: X.left, to: X.house, lines: HOUSE, past, seed: 12, tone: 0.95 }));
  const cross = between(HOUSE);
  out.push(...logWall({ runs: "z", at: X.left, from: Z.back, to: Z.front, lines: cross, past: [0.26, 0.26], holes: end, seed: 13, tone: 0.92 }));
  out.push(...logWall({ runs: "z", at: X.house, from: Z.back, to: Z.front, lines: cross, past: [0.26, 0.22], holes: [hole(DOORS.house)], part: over("partitions"), seed: 14, tone: 0.92 }));
  out.push(...logWall({ runs: "z", at: X.partition, from: Z.back, to: Z.front, lines: cross, deep: 0.11, past: [0.22, 0.2], holes: [hole(DOORS.partition)], part: over("partitions"), seed: 15, tone: 0.95 }));
  greenFront.push(...moss("x", Z.front + 0.078, X.left, X.house, HOUSE, front, 1));
  green.push(...moss("z", X.left - 0.078, Z.back, Z.front, cross, end, 2));
  // The net store, of poorer logs.
  const low = between(STORE);
  out.push(...logWall({ runs: "x", at: Z.store, from: X.store, to: X.right, lines: STORE, deep: 0.115, past: [0.2, 0.3], part: over("front"), seed: 21, tone: 0.8 }));
  out.push(...logWall({ runs: "x", at: Z.back, from: X.store, to: X.right, lines: STORE, deep: 0.115, past: [0.2, 0.3], seed: 22, tone: 0.88 }));
  out.push(...logWall({ runs: "z", at: X.right, from: Z.back, to: Z.store, lines: low, deep: 0.115, past: [0.28, 0.28], part: over("right"), seed: 23, tone: 0.8 }));
  out.push(...logWall({ runs: "z", at: X.store, from: Z.back, to: Z.store, lines: low, deep: 0.115, past: [0.28, 0.2], holes: [hole(DOORS.store)], part: over("partitions"), seed: 24, tone: 0.9 }));
  greenFront.push(...moss("x", Z.store + 0.07, X.store, X.right, STORE, [], 3));
  out.push({ surface: "moss", geometry: toned(merged(green), 0.52) }, { surface: "moss", geometry: toned(merged(greenFront.filter((g) => (g.computeBoundingBox(), g.boundingBox!.min.y > STUB))), 0.52), part: "front" });

  // The yard's back: upright boards on a sill, between the two.
  const boards = [];
  const n = 19;
  for (let i = 0; i < n; i++) {
    const w = (X.store - X.house - 0.24) / n;
    const h = under(ROOFS.yard, Z.back + 0.25) - 0.1 - 0.02 * hash3(i, 1, 6);
    boards.push(toned(put(hewn(w - 0.006, h, 0.04, 0.007, 0.003), [X.house + 0.12 + (i + 0.5) * w, h / 2 + 0.01, Z.back + 0.2 + 0.008 * (i % 2)]), (_x, y) => (0.84 + 0.14 * hash3(i, 2, 6)) * (0.72 + 0.28 * Math.min(1, y / 0.8))));
  }
  for (const y of [0.55, 1.75]) boards.push(put(hewn(X.store - X.house - 0.26, 0.13, 0.07, 0.012, 0.005), [(X.house + X.store) / 2, y, Z.back + 0.26]));
  out.push({ surface: "plankOld", geometry: merged(boards) });

  // Doors between the rooms, each with its frame. They hang by the edge that is further from the camera.
  for (const [at, part, [from, to], seed, deep] of [[X.partition, "door-partition", DOORS.partition, 41, 0.26], [X.house, "door-house", DOORS.house, 42, 0.3], [X.store, "door-store", DOORS.store, 43, 0.27]] as const) {
    out.push(...moved(frame({ wide: to - from, high: DOOR_HIGH, deep, plank: 0.11, lintel: 0.14, seed }), [at, 0, (from + to) / 2], [0, Math.PI / 2, 0]));
    const leaf = plankDoor({ wide: to - from - 0.02, high: DOOR_HIGH - 0.03, thick: 0.045, pull: [0.12, 1], seed, tone: 0.86 });
    const faces = part === "door-store" ? leaf : leaf.map((d) => ({ ...d, geometry: mirrored(d.geometry, "z") }));
    out.push(...moved(faces, [at, 0.02, from + 0.01], [0, -Math.PI / 2, 0], part));
  }

  // Windows.
  WINDOWS.forEach((x, i) => out.push(...moved(windowIn(51 + i, "paneDark"), [x, PANE.low, Z.front], [0, 0, 0], "front")));
  out.push(...moved(windowIn(55, "glass"), [X.left, PANE.low, END_WINDOW], [0, -Math.PI / 2, 0]));

  // Field stones under the corners.
  const stones = [];
  for (const [i, [x, z, r]] of ([[X.left, Z.front, 0.24], [X.left, Z.back, 0.24], [-5.3, Z.front, 0.2], [X.house, Z.front, 0.22], [X.store, Z.store, 0.2], [X.right, Z.store, 0.24], [X.right, Z.back, 0.22], [5.7, Z.store, 0.17], [X.right, -0.3, 0.18], [X.left, -0.6, 0.18]] as const).entries()) {
    stones.push(put(ball(r, [1.2, 0.5, 1.05], 0.16, 2), [x + (Math.abs(x) > 8 ? Math.sign(x) * 0.09 : 0), 0.02, z + Math.sign(z) * 0.08], [0, i * 2.1, 0]));
  }
  out.push({ surface: "fieldstone", geometry: toned(merged(stones), 0.7) });
}

function roofs(out: Drawn[]): void {
  out.push(...roofed(ROOFS.house, "shingles", [1, -1], 31));
  out.push(...roofed(ROOFS.yard, "boards", [1], 33));
  out.push(...roofed(ROOFS.store, "boards", [1], 35));
  // Gables of upright boards. The house's has a hatch to the loft.
  const shut = (d: Drawn[]) => out.push(...d.map((p) => ({ ...p, part: "roof" })));
  shut(gable(X.left - 0.14, -1, ROOFS.house, Z.back - 0.3, Z.front + 0.3, TOPS.house - 0.14, 1));
  shut(gable(X.house + 0.14, 1, ROOFS.house, Z.back - 0.3, Z.front + 0.3, TOPS.house - 0.14, 2));
  shut(gable(X.store + 0.02, 1, ROOFS.yard, Z.back + 0.2, Z.store - 0.1, TOPS.store - 0.06, 3));
  shut(gable(X.right + 0.13, 1, ROOFS.store, Z.back - 0.2, Z.store + 0.2, TOPS.store - 0.16, 4));
  shut(moved(frame({ wide: 0.46, high: 0.56, deep: 0.09, plank: 0.09, lintel: 0.1, sill: 0.04, seed: 5 }), [X.left - 0.17, 3.02, 0], [0, -Math.PI / 2, 0]));
  shut([{ surface: "dark", geometry: put(block(0.02, 0.58, 0.5), [X.left - 0.165, 3.3, 0]) }]);

  // The chimney, of bricks, with a course that stands out near the top.
  const bricks = [];
  const [cx, cz, w] = [STOVE.x, -0.62, 0.56];
  for (let i = 0; i < 17; i++) {
    const out_ = i === 14 || i === 15 ? 0.05 : 0;
    const y = 3.72 + i * 0.082;
    for (let k = 0; k < 8; k++) {
      // Four sides of two bricks each. Each side's last brick meets the next side's face, and the joints lie in turn.
      const side = Math.floor(k / 2);
      const half = w / 2 + out_;
      const joint = i % 2 ? 0.02 : -0.13;
      const [a, b] = k % 2 ? [joint + 0.006, half - 0.126] : [-half, joint - 0.006];
      const g = put(block(b - a, 0.07, 0.12), [(a + b) / 2, 0, half - 0.06]);
      bricks.push(toned(put(put(g, [0, 0, 0], [0, (side * Math.PI) / 2, 0]), [cx, y, cz]), 0.55 + 0.14 * hash3(i, k, 3)));
    }
  }
  shut([{ surface: "brick", geometry: merged(bricks) }, { surface: "mortar", geometry: put(block(w - 0.03, 1.38, w - 0.03), [cx, 4.38, cz]) }, { surface: "soot", geometry: put(block(0.26, 0.02, 0.26), [cx, 5.08, cz]) }]);
}

/** The gate between the house and the store: two heavy posts, a beam over them, the two leaves, and a small roof of its own. */
function gate(out: Drawn[]): void {
  const { from, to, high, z, post } = GATE;
  const middle = (from + to) / 2;
  for (const [i, x] of [from - post / 2, to + post / 2].entries()) {
    out.push({ surface: "plankOld", geometry: toned(put(hewn(post, high + 0.08, post + 0.03, 0.03, 0.011), [x, high / 2 + 0.02, z - 0.04], [0, 0.03 * (i ? 1 : -1), 0]), (_x, y) => 0.72 + 0.2 * Math.min(1, Math.max(0, y) / 0.8)) });
  }
  const wide = to - from + 2 * post;
  out.push({ surface: "plankOld", geometry: toned(put(hewn(wide + 0.02, 0.24, 0.3, 0.03, 0.011), [middle, high + 0.14, z - 0.04]), 0.9) });
  // What is left between a post and the wall beside it, closed with boards.
  for (const [a, b, at] of [[X.house + 0.1, from - post + 0.02, z - 0.06], [to + post - 0.02, X.store - 0.06, z - 0.12]] as const) {
    if (b - a > 0.05) out.push({ surface: "plankOld", geometry: toned(put(hewn(b - a, high + 0.1, 0.05, 0.008, 0.004), [(a + b) / 2, high / 2 + 0.06, at]), 0.8) });
  }
  out.push({ surface: "plankOld", geometry: toned(put(hewn(0.05, high + 0.06, z - Z.store, 0.008, 0.004), [to + post + 0.06, high / 2 + 0.04, (z + Z.store) / 2 - 0.06]), 0.8) });
  // The leaves, a finger into the posts, so that no light shows round them.
  const hang = (d: Drawn[], x: number, part: string) => out.push(...moved(d, [x, 0.045, z], [0, 0, 0], part));
  hang(gateLeaf(LEAF + 0.002, high - 0.055, 1), from - 0.004, "gate-l");
  hang(gateLeaf(LEAF + 0.002, high - 0.055, 2).map((d) => ({ ...d, geometry: mirrored(d.geometry, "x") })), to + 0.004, "gate-r");
  // Its roof: short boards down both sides from a ridge pole, on short posts.
  const [ridge, pitch] = [3.04, 0.5];
  const top: Drawn[] = [];
  for (const back of [false, true]) {
    const down = (back ? 0.72 : 0.5) / Math.cos(pitch);
    top.push(...pitched([...longBoards(wide - 0.02, down, back ? 62 : 61, true), { surface: "logOld", geometry: toned(rod([-wide / 2 + 0.05, -down + 0.16, -0.045], [wide / 2 - 0.05, -down + 0.16, -0.045], 0.045, 0.04, 8, 0.004), 0.8) }], pitch, ridge, back));
  }
  top.push(...moved(ridgeBoards({ long: wide + 0.04, pitch, seed: 63, wide: 0.2 }), [0, ridge + 0.085, 0]));
  top.push(...beam([-wide / 2 + 0.03, ridge - 0.13, 0], [wide / 2 - 0.03, ridge - 0.13, 0], 0.065, { seed: 64 }));
  for (const x of [-wide / 2 + 0.16, 0, wide / 2 - 0.16]) {
    top.push({ surface: "plankOld", geometry: put(hewn(0.13, ridge - high - 0.3, 0.13, 0.014, 0.005), [x, (ridge + high + 0.1) / 2, -0.04]) });
    top.push({ surface: "plankOld", geometry: put(hewn(0.12, 0.12, 0.92, 0.014, 0.005), [x, high + 0.3, -0.06]) });
  }
  out.push(...moved(top, [middle, 0, z], [0, 0, 0], "roof"));
}

/** The kitchen's stove: a broad block of clay and brick with a deep mouth, a hearth before it, and its chimney. */
const STOVE = { x: -6.35, z: -2.2, wide: 1.62, deep: 1.7, high: 1.42 } as const;

function stove(): Drawn[] {
  const { wide, deep, high } = STOVE;
  const w = wide / 2;
  const arch = (a: number, foot: number, spring: number, rise: number): V2[] => [[-a, foot], ...Array.from({ length: 11 }, (_, i): V2 => {
    const t = Math.PI * (1 - i / 10);
    return [Math.cos(t) * a, spring + Math.sin(t) * rise];
  }), [a, foot]];
  const body = cut([[-w, 0], [w, 0], [w, high], [-w, high]], deep, [arch(0.36, 0.62, 0.86, 0.2), arch(0.24, 0.1, 0.3, 0.1)], 0.03);
  const d = deep / 2;
  return [
    { surface: "clayOven", geometry: toned(body, (_x, y) => 0.82 + 0.18 * Math.min(1, y / 0.6)) },
    { surface: "soot", geometry: put(block(0.8, 0.6, 0.04), [0, 0.88, -d + 0.5]) },
    { surface: "soot", geometry: put(cut(arch(0.35, 0.63, 0.86, 0.19).reverse(), deep - 0.5, [arch(0.33, 0.645, 0.85, 0.18)]), [0, 0, 0.2]) },
    { surface: "dark", geometry: put(block(0.6, 0.4, 0.04), [0, 0.26, -d + 0.9]) },
    // The hearth's stone before the mouth, and the top, where people slept.
    { surface: "fieldstoneDark", geometry: put(hewn(wide + 0.06, 0.08, 0.36, 0.02, 0.006), [0, 0.58, d + 0.1]) },
    { surface: "clayOven", geometry: put(hewn(wide - 0.02, 0.53, 0.25, 0.02, 0.006), [0, 0.275, d + 0.09]) },
    { surface: "clayOven", geometry: toned(put(hewn(wide + 0.07, 0.09, deep + 0.05, 0.025, 0.008), [0, high + 0.03, 0]), 1.05) },
    { surface: "clayOven", geometry: toned(put(hewn(0.62, TOPS.house - high - 0.02, 0.56, 0.03, 0.01), [0, (TOPS.house + high) / 2 + 0.05, -d + 0.3]), 0.95) },
  ];
}

/** Boards of a floor between two corners, along x, darker towards the walls. */
function floor(x0: number, x1: number, z0: number, z1: number, seed: number, tone: number): BufferGeometry[] {
  const n = Math.round((z1 - z0) / 0.24);
  return Array.from({ length: n }, (_, i) => {
    const w = (z1 - z0) / n;
    const g = put(hewn(x1 - x0, 0.045, w - 0.005, 0.006, 0.0025), [(x0 + x1) / 2, 0.006 + 0.005 * (hash3(seed, i, 4) - 0.5), z0 + (i + 0.5) * w]);
    const light = tone * (0.95 + 0.1 * hash3(seed, i, 5));
    return toned(g, (x, _y, z) => light * (0.64 + 0.36 * Math.min(1, Math.max(0, Math.min(x - x0, x1 - x, z - z0, z1 - z)) / 0.6)));
  });
}

/** A bench built along a wall: a thick plank on short blocks of log. It runs along x or z. */
function bench(from: V3, to: V3, seed: number): Drawn[] {
  const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
  const long = Math.hypot(dx, dz);
  const out: Drawn[] = [{ surface: "plankOld", geometry: put(hewn(long, 0.065, 0.36, 0.014, 0.006), [long / 2, 0.42, 0]) }];
  const n = Math.max(2, Math.round(long / 1.4) + 1);
  for (let i = 0; i < n; i++) {
    const x = 0.2 + ((long - 0.4) * i) / (n - 1);
    out.push(...beam([x, 0.02, 0], [x, 0.39, 0], 0.11, { seed: seed + i }));
  }
  return moved(out, from, [0, -Math.atan2(dz, dx), 0]);
}

/** A net taken down and gathered, hung on a peg by its middle: a skein of threads, with its floats at the ends. */
function skein(at: V3, long: number, seed: number): Drawn[] {
  const threads = [];
  const floats = [];
  for (let i = 0; i < 20; i++) {
    const a = hash3(seed, i, 1) * Math.PI * 2;
    const r = 0.03 + 0.12 * hash3(seed, i, 2);
    const drop = long * (0.72 + 0.28 * hash3(seed, i, 3));
    const side = (t: number): V3 => [at[0] + Math.cos(a) * r * t + 0.05 * rolls(i, t * 3, seed) * t, at[1] - drop * t, at[2] + Math.sin(a) * r * t * 0.8];
    threads.push(bent([at, side(0.25), side(0.6), side(1)], (t) => 0.019 - 0.008 * t, 4, 6));
    if (i % 4 === 0) floats.push(float([side(1)[0], side(1)[1] - 0.05, side(1)[2]], seed + i));
  }
  return [{ surface: "netTwine", geometry: merged(threads) }, { surface: "bark", geometry: merged(floats) }];
}

/** Where the hoop trap lies in the store's corner: its wide mouth, and its narrow end. */
const TRAP = { mouth: 6.5, end: 8.45, z: -2.55, r: 0.47 } as const;

/** Where the posts stand that carry the logs the nets hang from. */
const STORE_POST = -1.2;

/** What was left behind: nets on their pole, a hoop trap, and what the trap was set with. */
function store(out: Drawn[]): void {
  // Two logs across the store at the height of its walls, each on a post, and a pole on them. What reaches on to the front wall is hidden with it.
  for (const [i, x] of [4.55, 7.3].entries()) {
    out.push(...beam([x, TOPS.store - 0.02, Z.back - 0.1], [x, TOPS.store - 0.03, STORE_POST + 0.14], 0.085, { seed: 71 + i, tone: 0.95 }));
    out.push(...moved(beam([x, TOPS.store - 0.03, STORE_POST + 0.15], [x, TOPS.store - 0.05, Z.store + 0.1], 0.084, { seed: 71 + i, tone: 0.95 }), [0, 0, 0], [0, 0, 0], "front"));
    out.push(...beam([x, 0.02, STORE_POST], [x, TOPS.store - 0.08, STORE_POST], 0.085, { seed: 73 + i, tone: 0.95 }));
  }
  const y = TOPS.store + 0.1;
  out.push(...beam([4.2, y, -1.75], [7.75, y - 0.02, -1.7], 0.05, { seed: 75, taper: 0.2 }));
  // A long net thrown over the pole, one end lower than the other.
  const [a, b] = [4.75, 6.65];
  const hang = (u: number, v: number): V3 => {
    const x = a + (b - a) * u;
    const drop = 1.15 + 0.5 * u + 0.12 * rolls(u * 4, 1, 1);
    const fold = Math.min(1, v * 3) * (0.1 * Math.sin(u * 19 + Math.sin(u * 7)) + 0.05 * rolls(u * 5, v * 2, 3));
    return [x + 0.06 * rolls(u * 3, v * 2, 8) * v + 0.1 * (0.5 - u) * v, y + 0.055 - drop * v, -1.66 + 0.05 * Math.min(1, v * 6) + fold];
  };
  out.push({ surface: "netTwine", geometry: net(17, 15, hang, 0.0075) });
  const edge = (v: number) => Array.from({ length: 25 }, (_, i) => hang(i / 24, v));
  out.push({ surface: "rope", geometry: toned(bent(edge(1), 0.014, 6, 70), 0.75) }, { surface: "rope", geometry: toned(bent(edge(0), 0.014, 6, 70), 0.75) });
  const floats = [];
  for (let i = 0; i < 8; i++) {
    const [x, h, z] = hang((i + 0.5) / 8, 1);
    floats.push(float([x, h - 0.05, z + 0.01], 80 + i));
  }
  out.push({ surface: "bark", geometry: merged(floats) });
  for (const [x, long, seed] of [[4.45, 1.2, 5], [6.95, 1.0, 6], [7.35, 1.3, 7]] as const) out.push(...skein([x, y - 0.02, -1.66], long, seed));

  // The trap: hoops of bent wood, each smaller than the last, in a sleeve of net drawn shut at its end.
  const hoops: readonly (readonly [number, number])[] = [[0, 1], [0.27, 0.93], [0.52, 0.8], [0.76, 0.62]];
  const r = (t: number) => TRAP.r * (t < 0.76 ? 1 - 0.5 * t ** 2 * 1.14 : Math.max(0.06, 0.67 - ((t - 0.76) / 0.24) * 0.61));
  const at = (t: number, angle: number, sag = 0): V3 => [TRAP.mouth + (TRAP.end - TRAP.mouth) * t, r(t) + 0.02 + Math.sin(angle) * r(t) * (1 - sag), TRAP.z + Math.cos(angle) * r(t) * (1 - sag)];
  for (const [t] of hoops) {
    const loop = Array.from({ length: 16 }, (_, k) => at(t, (k / 16) * Math.PI * 2 + 0.1));
    out.push({ surface: "wood", geometry: bent(loop, 0.017, 6, 36, true) });
  }
  out.push({ surface: "netTwine", geometry: net(17, 14, (u, v) => at(v, u * Math.PI * 2, 0.09 * Math.sin(Math.min(1, v / 0.76) * Math.PI * 3) ** 2), 0.0065) });
  // Lines coiled on the floor, and a heap of floats beside them.
  const coil = [];
  for (let i = 0; i < 5; i++) coil.push(put(ring(0.25 - 0.012 * i + 0.02 * hash3(i, 1, 2), 0.021, 7, 26), [5.4 + 0.02 * hash3(i, 2, 2), 0.05 + 0.034 * i, -2.55 + 0.03 * hash3(i, 3, 2)], [0.05 * (hash3(i, 4, 2) - 0.5), i, 0]));
  out.push({ surface: "rope", geometry: toned(merged(coil), 0.8) });
  const heap = [];
  for (let i = 0; i < 9; i++) heap.push(put(hewn(0.075, 0.16, 0.045, 0.014, 0.005), [4.55 + 0.4 * hash3(i, 1, 3), 0.055 + 0.07 * hash3(i, 2, 3) * (i % 2), -2.7 + 0.3 * hash3(i, 3, 3)], [Math.PI / 2 + 0.3 * (hash3(i, 4, 3) - 0.5), 0, 6 * hash3(i, 5, 3)]));
  out.push({ surface: "bark", geometry: merged(heap) });
}

function inside(out: Drawn[]): void {
  out.push({ surface: "plankOld", geometry: merged([...floor(X.left + 0.04, X.partition - 0.04, Z.back + 0.04, Z.front - 0.04, 1, 0.98), ...floor(X.partition + 0.04, X.house - 0.04, Z.back + 0.04, Z.front - 0.04, 2, 1.02)]) });
  out.push({ surface: "plankOld", geometry: merged(floor(X.store + 0.04, X.right - 0.04, Z.back + 0.04, Z.store - 0.04, 3, 0.85)) });
  // Thresholds, and a walk of planks over the yard's bare ground, from door to door and in from the gate.
  for (const [x, [from, to]] of [[X.partition, DOORS.partition], [X.house, DOORS.house], [X.store, DOORS.store]] as const) out.push({ surface: "plankOld", geometry: toned(put(hewn(0.3, 0.07, to - from, 0.012, 0.004), [x, 0.02, (from + to) / 2]), 0.85) });
  const walk = [];
  for (let i = 0; i < 4; i++) walk.push(toned(put(hewn(X.store - X.house - 0.36, 0.04, 0.24, 0.01, 0.004), [(X.house + X.store) / 2 + 0.05 * hash3(i, 1, 4), 0.01, -0.26 + 0.262 * i], [0, 0.012 * (hash3(i, 2, 4) - 0.5), 0]), 0.75 + 0.12 * hash3(i, 3, 4)));
  for (let i = 0; i < 5; i++) walk.push(toned(put(hewn(0.24, 0.04, 2.1 + 0.12 * hash3(i, 1, 5), 0.01, 0.004), [0.02 + 0.265 * i, 0.01, 1.76], [0, 0.012 * (hash3(i, 2, 5) - 0.5), 0]), 0.75 + 0.12 * hash3(i, 3, 5)));
  out.push({ surface: "plankOld", geometry: merged(walk) });

  out.push(...moved(stove(), [STOVE.x, 0.02, STOVE.z]));
  // Benches along the kitchen's walls and the back room's.
  out.push(...bench([X.left + 0.33, 0, 2.9], [X.left + 0.33, 0, Z.back + 0.52], 91));
  out.push(...bench([X.left + 0.16, 0, Z.back + 0.33], [STOVE.x - STOVE.wide / 2 - 0.08, 0, Z.back + 0.33], 95));
  out.push(...bench([X.partition + 0.2, 0, Z.back + 0.33], [X.house - 0.2, 0, Z.back + 0.33], 99));
  // An empty shelf over the bench, and pegs in the back room with nothing on them.
  const shelf = [put(hewn(1.35, 0.045, 0.26, 0.01, 0.004), [-8.05, 1.62, Z.back + 0.25])];
  for (const x of [-8.55, -7.55]) shelf.push(put(hewn(0.05, 0.26, 0.2, 0.01, 0.003), [x, 1.47, Z.back + 0.2]));
  shelf.push(put(hewn(2.1, 0.12, 0.04, 0.01, 0.004), [-3.45, 1.66, Z.back + 0.15]));
  for (let i = 0; i < 6; i++) shelf.push(rod([-4.3 + 0.34 * i, 1.64, Z.back + 0.15], [-4.3 + 0.34 * i, 1.7, Z.back + 0.33], 0.02, 0.016, 7));
  out.push({ surface: "plankOld", geometry: merged(shelf) });
  // Poles for the traps, laid by on the yard's back wall.
  for (const [i, [z, y, r]] of ([[0.38, 0.09, 0.07], [0.53, 0.085, 0.065], [0.45, 0.21, 0.06], [0.68, 0.08, 0.06]] as const).entries()) out.push(...beam([X.house + 0.35 + 0.12 * i, y, Z.back + z], [X.store - 0.45 - 0.1 * i, y + 0.01, Z.back + z + 0.02], r, { seed: 110 + i, taper: 0.3 }));
  store(out);
}

/** Stakes for the traps, stood against the store's end as they are kept over the winter. */
function stakes(out: Drawn[]): void {
  for (let i = 0; i < 7; i++) {
    const z = 0.55 + 0.17 * i + 0.05 * hash3(i, 1, 9);
    const top = 1.95 + 0.25 * hash3(i, 2, 9);
    out.push(...moved(beam([X.right + 0.95 - 0.05 * (i % 3), 0, z + 0.15 * (hash3(i, 3, 9) - 0.5)], [X.right + 0.23, top, 0.9 + 0.09 * i], 0.05, { seed: 130 + i, taper: 0.35, sides: 8, tone: 0.9 }), [0, 0, 0], [0, 0, 0], "right"));
  }
}

function lakeHouse(): Drawn[] {
  const out: Drawn[] = [];
  walls(out);
  roofs(out);
  gate(out);
  inside(out);
  stakes(out);
  return out;
}

const swung = (at: V3, turn: number): PartPose => ({ turn: [0, turn, 0], about: at });
const gateOpen: MadeState["parts"] = { "gate-l": swung([GATE.from, 0, GATE.z], 1.52), "gate-r": swung([GATE.to, 0, GATE.z], -1.5) };
/** Looked into: the roofs are gone, and the walls towards the camera and between the rooms are cut down. The doors stand in their frames. */
const lookedInto: MadeState["parts"] = { roof: { hidden: true }, front: { hidden: true }, right: { hidden: true }, partitions: { hidden: true } };
const doorsOpen: MadeState["parts"] = {
  "door-partition": swung([X.partition - 0.02, 0, DOORS.partition[0]], -1.52),
  "door-house": swung([X.house - 0.02, 0, DOORS.house[0]], -1.5),
  "door-store": swung([X.store + 0.02, 0, DOORS.store[0]], 1.53),
};

function houseBody(): BodyBox[] {
  const T = 0.13;
  const out: BodyBox[] = [
    // The house and the store: front, back and ends.
    box(X.left - T, X.house + T, 0, TOPS.house, Z.front - T, Z.front + T),
    box(X.left - T, X.right + T, 0, TOPS.house, Z.back - T, Z.back + T),
    box(X.left - T, X.left + T, 0, TOPS.house, Z.back, Z.front),
    box(X.store - T, X.right + T, 0, TOPS.store, Z.store - T, Z.store + T),
    box(X.right - T, X.right + T, 0, TOPS.store, Z.back, Z.store),
    // The stakes at the end, and the gate's posts with what closes them to the walls.
    box(X.right + T, X.right + 0.95, 0, 0.9, 0.45, 1.7),
    box(X.house, GATE.from, 0, 2.5, GATE.z - 0.2, GATE.z + 0.13),
    box(GATE.to, X.store, 0, 2.5, Z.store - T, GATE.z + 0.13),
  ];
  const shut = ["shut", "gate-open", "inside-shut"];
  for (const [x, [from, to], into] of [[X.partition, DOORS.partition, -1], [X.house, DOORS.house, -1], [X.store, DOORS.store, 1]] as const) {
    out.push(
      box(x - T, x + T, 0, 2.4, Z.back, from),
      box(x - T, x + T, 0, 2.4, to, x === X.store ? Z.store : Z.front),
      box(x - 0.08, x + 0.08, 0, DOOR_HIGH, from, to, { in: shut }),
      box(Math.min(x, x + into * (to - from)), Math.max(x, x + into * (to - from)), 0, DOOR_HIGH, from - 0.06, from + 0.03, { in: ["inside"] }),
    );
  }
  const open = ["gate-open", "inside"];
  out.push(
    box(GATE.from, GATE.to, 0, 2.5, GATE.z - 0.1, GATE.z + 0.08, { in: ["shut", "inside-shut"] }),
    box(GATE.from - 0.03, GATE.from + 0.12, 0, 2.2, GATE.z - LEAF, GATE.z, { in: open }),
    box(GATE.to - 0.12, GATE.to + 0.03, 0, 2.2, GATE.z - LEAF, GATE.z, { in: open }),
    // What is built in or left behind: the stove, benches, the poles in the yard, the trap, the coil and the nets.
    box(STOVE.x - STOVE.wide / 2, STOVE.x + STOVE.wide / 2, 0, STOVE.high, Z.back + T, STOVE.z + STOVE.deep / 2 + 0.28),
    box(X.left + T, X.left + 0.52, 0, 0.455, Z.back + 0.5, 2.9),
    box(X.left + T, STOVE.x - STOVE.wide / 2, 0, 0.455, Z.back + T, Z.back + 0.52),
    box(X.partition + T, X.house - T, 0, 0.455, Z.back + T, Z.back + 0.52),
    box(X.house + 0.3, X.store - 0.4, 0, 0.27, Z.back + T, Z.back + 0.76),
    box(TRAP.mouth, TRAP.end, 0, 0.9, TRAP.z - TRAP.r, TRAP.z + TRAP.r),
    box(4.35, 5.7, 0, 0.2, -2.85, -2.3),
    box(4.35, 7.45, 0, 2.1, -1.85, STORE_POST + 0.09),
  );
  return out;
}

const erm = (id: number) => `https://www.muis.ee/museaalview/${id}`;
const ERM = "Eesti Rahva Muuseum";

const landing: MadeThing = {
  id: "jetty",
  name: "Landing stage of planks",
  category: "building",
  settings: ["sea", "water"],
  draw: jetty,
  body: jettyBody(),
  references: [
    { title: "Vene sadamas Varnja rannas, T. - Maarja khk, ERM Fk 606:17", maker: "Gustav Ränk", year: "1931", collection: ERM, url: erm(642126), licence: "CC BY-NC 4.0", took: "A few broad planks laid along it, a round pole at each edge, logs across under them, and posts that stand up past the deck where a boat is tied" },
  ],
  changed: "Wider than the jetty in the picture, which is three planks across, and shorter.",
  guessed: "How it stands on its posts below the deck, the way up from the shore with its slats, the rope bindings and the measures.",
};

const nets: MadeThing = {
  id: "net-poles",
  name: "Nets hung to dry on poles",
  category: "prop",
  settings: ["sea", "village"],
  draw: netPoles,
  body: [box(-3.1, 3.1, 0, 2.1, -0.2, 0.32)],
  references: [
    { title: "Võrkude kuivatamine, Piirissaar, ERM Fk 1214:1102", maker: "Uudu Rips", year: "1955", collection: ERM, url: erm(706524), licence: "CC BY 4.0", took: "Thin unequal poles in a row, the net tied up at each and hanging in a deep bow between them, floats along its upper line, its foot lying along the ground" },
    { title: "Õuevaade, kuivatatakse sibulaid, Eesti k, Piirissaar, ERM Fk 1214:1093", maker: "Uudu Rips", year: "1955", collection: ERM, url: erm(706232), licence: "CC BY 4.0", took: "The knotted meshes seen from close by, standing on their corners, and how a hanging net falls in folds" },
  ],
  changed: "One short row of five poles. The meshes are several times too large and the thread too thick, so that the net shows from far off and one still sees through it.",
  guessed: "The stones at the poles' feet and along the lower line, the shape of the floats, and the measures.",
};

const lakeside: MadeThing = {
  id: "lake-house",
  name: "Fishing household by a lake, left empty",
  category: "building",
  settings: ["sea", "village", "yard"],
  draw: lakeHouse,
  states: {
    shut: { label: "Shut" },
    "gate-open": { label: "Gate open", seconds: 2.4, parts: { ...gateOpen } },
    inside: { label: "Seen into, gate and doors open", seconds: 2.4, parts: { ...lookedInto, ...gateOpen, ...doorsOpen } },
    "inside-shut": { label: "Seen into, gate and doors shut", parts: { ...lookedInto } },
  },
  body: houseBody(),
  references: [
    { title: "Kolhoosnik Gorzubovi elamu ja kõrvalhooned, Toni k, Piirissaar, ERM Fk 1214:1107", maker: "Uudu Rips", year: "1955", collection: ERM, url: erm(706649), licence: "CC BY 4.0", took: "The whole row: a house, a lower link and a log outbuilding on one line, each roof a step below the last, the ridge the same way throughout, a chimney on the house, and long stakes leant against the end" },
    { title: "Kolhoosnik Mertsina majapidamine, Eesti k, Piirissaar, ERM Fk 1214:1084", maker: "Uudu Rips", year: "1955", collection: ERM, url: erm(708557), licence: "CC BY 4.0", took: "The gate: broad boards laid flat, no handle outside, heavy posts, short boards on a little roof of its own, set between the house and the shed. Upright boards in the gables, and a hatch to the loft" },
    { title: "Kaluri elamu, Piirissaar, ERM Fk 1214:1076", maker: "Uudu Rips", year: "1955", collection: ERM, url: erm(708402), licence: "CC BY 4.0", took: "Walls of round logs with their ends sticking out at the corners, shingles in uneven rows, and small windows of four panes in plain plank frames, close under the eaves" },
    { title: "Kolhoosnik Mertsina \"mõrraaida\" seestvaade, Eesti k, Piirissaar, ERM Fk 1214:1091", maker: "Uudu Rips", year: "1955", collection: ERM, url: erm(706230), licence: "CC BY 4.0", took: "The net store: nets and gathered skeins of net hung from the beams, floats at their ends, a floor of planks" },
    { title: "Kolhoosnik Mertsina \"mõrraaida\" seestvaade, Eesti k, Piirissaar, ERM Fk 1214:1092", maker: "Uudu Rips", year: "1955", collection: ERM, url: erm(706231), licence: "CC BY 4.0", took: "The trap's hoops of thin bent wood with net round them" },
  ],
  changed: "Larger than the houses in the pictures, all of it in length. The gate has two leaves that open inwards. The outbuilding is a closed net store of logs. The covered yard has a board roof of its own. The nets have a few big meshes of thick thread, so that they show from far off.",
  guessed: "The rooms and the way through them: from the gate into the covered yard, from there to the back room and on to the kitchen, and across to the net store. The stove, the benches, the shelf and the pegs. The long iron hinges on the gate. The trap laid out by itself. The measures.",
};

export default [lakeside, landing, nets];
