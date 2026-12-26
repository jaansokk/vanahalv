// Clothes that nobody has on: a greatcoat with writing along its sleeve, a silk kerchief, the hat of
// a man no longer than a finger, and a farmer's clothes forged of iron.

import { BufferAttribute, BufferGeometry } from "three";
import type { MadeThing, PartPose } from "../contract";
import { ball, bent, hewn, merged, own, put, rod, smooth, type Drawn, type V2, type V3 } from "../kit";
import { eased, net, skin, type Net } from "./hide";
import { packet } from "./sacks";

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const d = Math.hypot(...a) || 1;
  return [a[0] / d, a[1] / d, a[2] / d];
};

/** A place on a surface: along it, round or across it, and out from it. */
type On = (along: number, round: number, out: number) => V3;

// The writing. Each sign is a few strokes of a broad brush, in a square from -0.5 to 0.5. They are
// made up, belong to no script, and mean nothing. No arrow, cross or wheel, which would.

type Stroke = readonly V2[];
const SIGNS: readonly (readonly Stroke[])[] = [
  [[[-0.34, 0.36], [0.05, 0.46], [0.36, 0.2], [0.2, -0.12], [-0.08, -0.14]], [[-0.38, 0.02], [-0.3, -0.26], [-0.1, -0.46]], [[0.24, -0.42], [0.32, -0.38]]],
  [[[-0.4, -0.42], [-0.26, 0.02], [-0.3, 0.42]], [[-0.24, 0.02], [0.08, -0.12], [0.36, 0.1], [0.3, 0.42]], [[0.06, -0.46], [0.4, -0.34]]],
  [[[-0.42, 0.22], [-0.18, 0.42], [0.1, 0.2], [0.4, 0.38]], [[0.02, 0.04], [-0.26, -0.1], [-0.2, -0.42], [0.12, -0.44]], [[0.28, -0.06], [0.34, -0.14]]],
  [[[-0.32, 0.44], [-0.4, 0], [-0.1, -0.38], [0.36, -0.28]], [[0.0, 0.42], [0.04, 0.1], [0.4, 0.14]]],
  [[[-0.36, -0.36], [0.08, -0.44], [0.36, -0.12], [0.14, 0.14], [-0.14, -0.06]], [[-0.3, 0.42], [-0.04, 0.32], [0.34, 0.44]]],
  [[[-0.4, 0.34], [-0.2, -0.02], [0.38, 0.06]], [[0.12, 0.44], [0.26, 0.26]], [[-0.34, -0.42], [0.0, -0.24], [0.32, -0.44]]],
];

/** Writes `count` signs over a surface, from `from` to `to` along it, `tall` across it. */
function written(at: On, from: number, to: number, count: number, tall: number, perRound: number, part: string, first = 0): Drawn {
  const step = (to - from) / count;
  const all: BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const wide = Math.min(step * 0.78, tall);
    for (const stroke of SIGNS[(i + first) % SIGNS.length]!) {
      const point = (t: number): V2 => {
        // Through every point of the stroke, eased round its corners.
        const k = Math.min(stroke.length - 1.0001, t * (stroke.length - 1));
        const j = Math.floor(k);
        const [a, b, c, d] = [stroke[Math.max(0, j - 1)]!, stroke[j]!, stroke[j + 1]!, stroke[Math.min(stroke.length - 1, j + 2)]!];
        const f = k - j;
        const one = (n: 0 | 1) => b[n] + 0.5 * f * (c[n] - a[n] + f * (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n] + f * (3 * (b[n] - c[n]) + d[n] - a[n])));
        return [one(0), one(1)];
      };
      const n = Math.max(2, (stroke.length - 1) * 3);
      const line = net(2, n + 1, false, (u, v) => {
        const [p, q] = [point(Math.max(0, v - 0.02)), point(Math.min(1, v + 0.02))];
        const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
        const d = Math.hypot(dx, dy) || 1;
        // Broad where it begins and thinner where the brush left it.
        const broad = (0.1 - 0.035 * v) * (u - 0.5) * 2;
        const [x, y] = [point(v)[0] - (dy / d) * broad, point(v)[1] + (dx / d) * broad];
        return at(from + (i + 0.5) * step + x * wide, (y * tall) / perRound, 0.002);
      });
      all.push(skin(line, { outside: "ink", size: [0.02, 0.1] })[0]!.geometry);
    }
  }
  return { surface: "inkSign", part, geometry: merged(all) };
}

/**
 * A sleeve along a line: a flattened tube, `half` its half width along the way `side` points and
 * `high` its half height the other way, creased at the elbow, with a turned-back cuff at its end.
 * A `calm` one is smooth on top, where it is written on.
 */
function sleeve(part: string, line: (t: number) => V3, side: V3, half: (t: number) => number, high: (t: number) => number, long: number, seed: number, { ground = false, calm = false } = {}): { drawn: Drawn[]; at: On } {
  const CUFF = 0.8;
  const at: On = (t, a, out) => {
    const p = line(t);
    const way = unit(add(line(Math.min(1, t + 0.02)), line(Math.max(0, t - 0.02)), -1));
    const across = unit(add(side, way, -(side[0] * way[0] + side[1] * way[1] + side[2] * way[2])));
    const up = cross(way, across);
    const cuff = t > CUFF ? 0.009 : 0;
    // Creases run across the inside of the elbow and fade up and down the arm.
    const bendy = Math.exp(-(((t - 0.46) / 0.2) ** 2));
    const crease = (0.012 * bendy + 0.003) * Math.sin(t * 46 + 3 * smooth(a, seed, t * 3) + a * 0.8) * (t > CUFF ? 0.2 : 1) * (calm ? 1 - 0.96 * Math.max(0, Math.sin(a)) ** 0.5 : 1 - 0.5 * Math.max(0, Math.sin(a)));
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r1 = half(t) + cuff + out + crease * 0.5;
    const r2 = high(t) + cuff * 0.7 + out + crease * Math.max(0, s);
    const q = add(add(p, across, Math.sign(c) * Math.abs(c) ** 0.8 * r1), up, s * r2);
    return ground ? [q[0], Math.max(0.003, q[1]), q[2]] : q;
  };
  // The cuff's edge is a step: two rows close together.
  const rows = [0, 0.08, 0.16, 0.24, 0.31, 0.37, 0.42, 0.46, 0.5, 0.55, 0.61, 0.68, 0.745, 0.797, 0.803, 0.9, 1];
  const n = net(calm ? 18 : 14, rows.length, true, (u, v) => at(rows[Math.round(v * (rows.length - 1))]!, u * Math.PI * 2, 0));
  return {
    drawn: skin(n, { outside: "coatGrey", inside: "coatLining", thick: 0.008, rows: [rows.length - 4, rows.length - 1], part, size: [half(0.5) * 5, long], seed }).concat(
      // Dark a little way in, so that nobody sees through it.
      [false, true].flatMap((flip) => skin(net(8, 2, true, (u, v) => (v ? line(CUFF) : at(CUFF - 0.01, u * Math.PI * 2, -0.012))), { outside: "coatLining", part, size: [0.2, 0.05], flip })),
    ),
    at,
  };
}

// The greatcoat spread on the ground: its collar is at -z and its hem at +z, its front up.

const COAT = { top: -0.6, hem: 0.62 };

function spreadCoat(): Drawn[] {
  const part = "spread";
  const wide = eased([[0, 0.12], [0.05, 0.19], [0.13, 0.24], [0.3, 0.255], [0.46, 0.25], [0.75, 0.33], [1, 0.42]]);
  const skew = (v: number) => 0.03 * Math.sin(v * 3.4);
  /** How high the cloth lies: folds that begin at the waist and widen to the hem, and short ones from the armpits. */
  const high = (x: number, v: number): number => {
    const down = Math.max(0, (v - 0.4) / 0.6);
    let y = 0.02 + 0.014 * smooth(x * 6, v * 5, 3);
    for (const [at, spread, tall, w] of [[-0.62, -0.12, 0.06, 0.036], [-0.25, -0.1, 0.045, 0.032], [0.34, 0.1, 0.05, 0.034], [0.7, 0.12, 0.066, 0.038]] as const) {
      const centre = (at + spread * down) * wide(v) + 0.02 * smooth(v * 6, at * 9, 1);
      const d = Math.abs(x - centre) / (w * (0.7 + down * 0.8));
      y += tall * down ** 0.7 * Math.exp(-(d ** 1.4)) * (0.75 + 0.4 * smooth(v * 5, at * 4, 8));
    }
    for (const s of [-1, 1]) {
      const along = (v - 0.2 - (0.24 - s * x) * 0.55) / 0.028;
      y += 0.018 * Math.exp(-(along ** 2)) * Math.max(0, Math.min(1, (s * x - 0.03) / 0.12));
    }
    return y;
  };
  const out: Drawn[] = [];
  /** One front of the coat, from its edge down the middle to its side, where it goes round to the ground. */
  const front = (s: 1 | -1, edge: (v: number) => number, over: number, seed: number) => {
    const n = net(15, 28, false, (u, v) => {
      const w = wide(v);
      const from = edge(v);
      const k = u ** 0.85;
      const x = from + (s * w - from) * k;
      const round = Math.sqrt(Math.max(0, 1 - ((Math.abs(x) - (w - 0.045)) / 0.045) ** 2));
      const fall = Math.abs(x) > w - 0.045 ? round : 1;
      // The hem isn't straight, and one corner has turned up a little.
      const z = COAT.top + (COAT.hem - COAT.top) * v + (v > 0.9 ? 0.02 * (smooth(x * 9, 1, seed) - 0.5) : 0);
      const lie = high(x, v) * fall + over * (1 - k * 0.75) * (v < 0.72 ? 1 : 1 - ((v - 0.72) / 0.28) * 0.5);
      return [x + skew(v), Math.max(0.004, 0.012 * fall + lie), z];
    });
    out.push(...skin(n, { outside: "coatGrey", inside: "coatLining", thick: 0.011, rows: [13, 27], part, size: [0.42, 1.25], seed, flip: s > 0 }));
  };
  // Buttoned to the waist, one front over the other, and fallen open below it.
  const left = (v: number) => (v < 0.5 ? -0.05 : -0.05 - 0.1 * ((v - 0.5) / 0.5) ** 1.3) + 0.01 * Math.sin(v * 9);
  const right = (v: number) => (v < 0.5 ? 0.05 : 0.05 - 0.13 * ((v - 0.5) / 0.5) ** 1.3) + 0.008 * Math.sin(v * 8 + 2);
  front(1, left, 0.016, 1);
  front(-1, (v) => (v < 0.5 ? right(v) : Math.min(right(v), -0.05 - 0.16 * ((v - 0.5) / 0.5))), 0, 2);
  // Its back, seen where it is open: the lining.
  out.push(...skin(net(7, 14, false, (u, v) => [(u - 0.5) * 2 * (wide(0.42 + v * 0.57) - 0.035) + skew(0.42 + v * 0.57), 0.007 + 0.006 * smooth(u * 5, v * 7, 2), COAT.top + 1.22 * (0.42 + v * 0.57)]), { outside: "coatLining", part, size: [0.6, 0.6], flip: true }));
  for (const v of [0.13, 0.25, 0.37, 0.485]) {
    const x = left(v) + 0.035;
    out.push({ surface: "woodDark", part, geometry: put(ball(0.0165, [1, 0.5, 1], 0, 0), [x + skew(v), high(x, v) + 0.034, COAT.top + 1.22 * v]) });
  }
  // The collar lies open: a leaf on each side, and the roll at the back of the neck between them.
  for (const s of [1, -1] as const) {
    const leaf = net(5, 7, false, (u, v) => {
      const inner: V3 = mix([s * 0.125, 0.052, -0.655], [s * 0.012, 0.062, -0.45], v);
      const outer: V3 = mix([s * 0.185, 0.04, -0.6], [s * 0.135, 0.054, -0.36], v);
      const p = mix(inner, outer, u);
      return [p[0], p[1] + 0.022 * Math.sin(u * Math.PI) * (1 - 0.4 * v), p[2]];
    });
    out.push(...skin(leaf, { outside: "coatGrey", inside: "coatGrey", thick: 0.012, part, size: [0.1, 0.25], seed: 4 + s, flip: s < 0 }));
  }
  out.push({ surface: "coatGrey", part, geometry: bent([[-0.165, 0.03, -0.61], [-0.12, 0.05, -0.66], [0, 0.056, -0.685], [0.12, 0.05, -0.66], [0.165, 0.03, -0.61]], 0.027, 8, 14) });
  out.push({ surface: "coatLining", part, geometry: put(ball(1, [0.115, 0.02, 0.1], 0, 2), [0, 0.03, -0.585]) });
  // The arms. The written one is at +x, and lies straight.
  const arm = (s: 1 | -1): ((t: number) => V3) => (t) => {
    const [a, b, c]: V3[] = s > 0 ? [[0.14, 0.03, -0.49], [0.52, 0.047, -0.475], [0.86, 0.042, -0.4]] : [[-0.14, 0.03, -0.49], [-0.5, 0.047, -0.39], [-0.72, 0.042, -0.12]];
    return add(add(add([0, 0, 0], a!, (1 - t) ** 2), b!, 2 * t * (1 - t)), c!, t * t);
  };
  for (const s of [1, -1] as const) {
    const { drawn, at } = sleeve(part, arm(s), [0, 0, -s], (t) => 0.098 - 0.014 * t, (t) => (0.046 - 0.006 * t) * Math.min(1, 0.3 + t * 4), 0.7, 7 + s, { ground: true, calm: s > 0 });
    out.push(...drawn);
    // The signs stand upright to whoever stands at the coat's hem.
    if (s > 0) out.push(written((t, q, o) => at(t, Math.PI / 2 - q, o), 0.17, 0.79, 6, 0.125, 0.086, part));
  }
  return out;
}

// The greatcoat on a peg. It hangs by the back of its collar, so its shoulders slump and its folds run down.

function hungCoat(): Drawn[] {
  const part = "hung";
  const [top, hem] = [1.655, 0.43];
  const half = eased([[0.43, 0.27], [0.75, 0.235], [1.1, 0.2], [1.35, 0.2], [1.48, 0.19], [1.57, 0.135], [1.655, 0.085]]);
  const deep = eased([[0.43, 0.15], [0.75, 0.13], [1.1, 0.108], [1.35, 0.1], [1.5, 0.088], [1.655, 0.062]]);
  /** `along` is a height, and `round` goes from its front, 0, to +x. */
  const body: On = (y, a, o) => {
    const low = Math.max(0, (1.5 - y) / 1.07);
    const pleat = Math.cos(a * 7 + 1.4 * Math.sin(a * 2 + 1) + 0.4 * Math.sin(y * 3));
    // Sharp-backed folds, deep at the hem and gone at the shoulders. Its back lies against the post.
    const fold = 1 + 0.21 * low ** 0.8 * (Math.sign(pleat) * Math.abs(pleat) ** 0.75) * (0.7 + 0.6 * smooth(Math.cos(a) * 2, Math.sin(a) * 2, 5));
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const swing = 0.018 * Math.sin((1.65 - y) * 2.4);
    return [s * (half(y) * fold + o) + swing, y - 0.02 * low * smooth(c * 2, s * 2, 8) + (y < hem + 0.02 ? 0.025 * (smooth(c * 3, s * 3, 2) - 0.5) : 0), Math.max(-0.09, c * (deep(y) * fold + o) + 0.02)];
  };
  const out: Drawn[] = [];
  const shell = net(32, 16, true, (u, v) => body(hem + (top - hem) * v ** 0.9, u * Math.PI * 2, 0));
  out.push(...skin(shell, { outside: "coatGrey", inside: "coatLining", thick: 0.01, rows: [0, 3], part, size: [1.1, 1.25], seed: 2 }));
  // One front over the other, its edge running down from the neck to the hem.
  const flap = net(6, 20, false, (u, v) => {
    const y = 1.56 + (hem - 0.004 - 1.56) * v;
    const a = 0.34 - u * (0.58 - 0.2 * v);
    return body(y, a, 0.008 + 0.011 * u);
  });
  out.push(...skin(flap, { outside: "coatGrey", inside: "coatLining", thick: 0.011, part, size: [0.12, 1.1], seed: 3 }));
  for (const y of [1.45, 1.32, 1.19, 1.06]) out.push({ surface: "woodDark", part, geometry: put(ball(0.0165, [1, 1, 0.5], 0, 0), body(y, -0.08, 0.026)) });
  // The collar has fallen open round the neck.
  const collar = net(15, 5, false, (u, v) => {
    const a = (u - 0.5) * 2 * 2.75 + Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const front = Math.max(0, c);
    const r = 0.066 + 0.075 * v ** 0.8;
    return [s * r * 1.22 + 0.002, 1.675 + 0.028 * Math.sin(v * 2.4) - 0.135 * v * v - front * (0.04 + 0.09 * v), Math.max(-0.08, c * r * 0.95 + 0.012 + 0.02 * front)];
  });
  out.push(...skin(collar, { outside: "coatGrey", inside: "coatGrey", thick: 0.011, part, size: [0.5, 0.12], seed: 4 }));
  out.push({ surface: "coatLining", part, geometry: put(ball(1, [0.08, 0.03, 0.055], 0, 2), [0, 1.635, 0.012]) });
  for (const s of [1, -1] as const) {
    const line = (t: number): V3 => {
      const [a, b, c]: V3[] = [[s * 0.1, 1.525, 0.015], [s * 0.262, 1.3, 0.04], [s * (s > 0 ? 0.262 : 0.245), 0.86, 0.085]];
      return add(add(add([0, 0, 0], a!, (1 - t) ** 2), b!, 2 * t * (1 - t)), c!, t * t);
    };
    const { drawn, at } = sleeve(part, line, [1, 0, 0], (t) => (0.075 + 0.012 * t) * Math.min(1, 0.5 + t * 3), (t) => (0.055 - 0.004 * t) * Math.min(1, 0.5 + t * 3), 0.7, 5 + s, { calm: s > 0 });
    out.push(...drawn);
    // Written downwards along it, on the side that faces out.
    if (s > 0) out.push(written((t, q, o) => at(t, Math.PI / 2 - 0.12 - q, o), 0.17, 0.79, 6, 0.115, 0.08, part, 0));
  }
  // A board with pegs on two posts, one near each end. The middle peg is through the hanger loop.
  for (const x of [-0.5, 0.53]) out.push({ surface: "woodGrey", part, geometry: put(hewn(0.1, 1.77, 0.09, 0.01, 0.004), [x, 0.885, -0.183]) });
  out.push({ surface: "woodGrey", part, geometry: put(hewn(0.15, 1.24, 0.045, 0.008, 0.004), [0.02, 1.715, -0.117], [0, 0, Math.PI / 2 + 0.012]) });
  for (const x of [-0.37, 0.4]) out.push({ surface: "wood", part, geometry: rod([x, 1.7, -0.12], [x + 0.006, 1.732, 0.0], 0.014, 0.012, 7, 0.001) });
  out.push({ surface: "wood", part, geometry: rod([0, 1.7, -0.13], [0, 1.735, 0.035], 0.015, 0.013, 8, 0.001) });
  out.push({ surface: "coatLining", part, geometry: bent([[-0.028, 1.668, -0.052], [-0.018, 1.708, -0.052], [0, 1.736, -0.05], [0.018, 1.708, -0.052], [0.028, 1.668, -0.052]], 0.005, 5, 10) });
  return out;
}

/** Folded into a bundle, with the written sleeve laid over the top. */
function foldedCoat(): Drawn[] {
  const part = "folded";
  const line = (t: number): V3 => [-0.2 + 0.4 * t, 0.148 - 0.05 * Math.abs(t - 0.5) ** 2 * 4 * 0.7, 0.012 - 0.02 * t];
  const { drawn, at } = sleeve(part, line, [0, 0, -1], (t) => 0.086 - 0.006 * t, () => 0.024, 0.45, 12, { calm: true });
  return [...packet("coatGrey", part, 0.36, 0.27, 4, 0.031, 9), ...drawn, written((t, q, o) => at(t, Math.PI / 2 - q, o), 0.04, 0.78, 4, 0.115, 0.08, part, 1)];
}

// The kerchief, folded once into a triangle: its fold lies along x, and its point is at +z.

/** A triangle of silk with a darker band along its two free edges, `far` from its fold to its point, laid by `lay`. */
function triangle(part: string, far: number, band: number, lay: (x: number, z: number) => V3, across: number, down: number, seed: number): Drawn[] {
  const inside = (z: number) => Math.max(0, far - band - z);
  const out = skin(net(across, down, false, (u, v) => lay((u - 0.5) * 2 * inside(v * (far - band)), v * (far - band))), { outside: "silkWine", inside: "silkWine", thick: 0.003, part, size: [far * 2, far], seed });
  for (const s of [1, -1] as const) {
    const strip = net(4, down + 3, false, (u, v) => {
      const z = v * far;
      const [a, b] = [inside(z), far - z];
      return lay(s * (a + (b - a) * u), z);
    });
    out.push(...skin(strip, { outside: "silkWineDark", inside: "silkWineDark", thick: 0.003, part, size: [band, far * 1.4], seed: seed + s, flip: s < 0 }));
  }
  return out;
}

function kerchief(): Drawn[] {
  const out: Drawn[] = [];
  // Folded small, in five layers, for two hands: its corners hang down over them.
  for (let k = 0; k < 5; k++) {
    const far = 0.225 - 0.005 * k;
    out.push(...triangle("folded", far, 0.034, (x, z) => {
      const over = Math.max(0, Math.abs(x) - 0.1);
      const hang = 0.046 * (over / 0.12) ** 1.5 + 0.04 * (Math.max(0, z - 0.085) / 0.13) ** 1.6;
      const soft = 0.009 * (smooth(x * 13, z * 13, 3) - 0.4) + 0.009 * Math.exp(-(((z - 0.06 + x * 0.3) / 0.02) ** 2)) + 0.007 * Math.exp(-(((z - 0.02 - x * 0.45) / 0.018) ** 2));
      // Rounded over at its fold, so that it isn't a stack of sheets.
      const fold = 0.011 * Math.max(0, 1 - z / 0.012) ** 2 * (k - 2) * 0.4;
      return [x - Math.sign(x) * hang * 0.35, Math.max(0.004 + k * 0.0038, 0.05 + k * 0.0042 + soft - fold - hang), z - 0.075 + 0.002 * Math.sin(k * 3.1) - 0.3 * Math.max(0, z - 0.1) ** 1.6];
    }, 15, 9, 20 + k));
  }
  // Thrown down: long soft folds run out from where it was let go, and the under layer shows beside the upper.
  const folds: readonly (readonly [number, number, number])[] = [[-0.25, 0.05, 0.052], [0.42, 0.058, 0.045], [1.05, 0.05, 0.062], [1.75, 0.06, 0.05], [2.5, 0.05, 0.055], [3.3, 0.06, 0.042]];
  const height = (x: number, z: number): number => {
    const [dx, dz] = [x + 0.13, z + 0.03];
    const r = Math.hypot(dx, dz);
    let y = 0.013 * smooth(x * 6, z * 6, 4) + 0.036 * Math.exp(-((r / 0.11) ** 2));
    for (const [a, wide, tall] of folds) {
      const bend = a + 0.5 * r * Math.sin(a * 5);
      const along = dx * Math.cos(bend) + dz * Math.sin(bend);
      const aside = -dx * Math.sin(bend) + dz * Math.cos(bend);
      if (along <= 0) continue;
      const lasts = Math.min(1, along / 0.12) * Math.exp(-((along / 0.52) ** 4)) * (1 - 0.35 * along);
      y += tall * lasts * Math.exp(-((aside / (wide * (0.75 + along * 0.6))) ** 2));
    }
    return y;
  };
  // Gathered in by its folds, so that its edges are no longer straight.
  const lay = (turn: number, lift: number, share: number) => (x: number, z: number): V3 => {
    const pull = 1 - 0.09 * Math.cos(x * 9 + 2) * Math.min(1, z * 3) - 0.05 * smooth(x * 4, z * 4, 6);
    const [p, q] = [x * pull * 0.9, z * pull + 0.045 * Math.sin(x * 5.5 + 0.6) - 0.24];
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const [px, pz] = [p * c - q * s, p * s + q * c];
    return [px, 0.005 + lift + height(px, pz) * share, pz];
  };
  out.push(...triangle("spread", 0.62, 0.07, lay(0.1, 0, 0.9), 24, 16, 30));
  out.push(...triangle("spread", 0.62, 0.07, lay(-0.05, 0.0075, 1), 36, 24, 40));
  return out;
}

// The hat of a man as tall as a finger, made larger than life so that it shows.

function littleHat(): Drawn[] {
  const outline: V2[] = [[0, 0.0445], [0.009, 0.0448], [0.017, 0.0428], [0.0225, 0.0375], [0.0248, 0.029], [0.0256, 0.02], [0.0264, 0.0125], [0.0285, 0.0085], [0.034, 0.007], [0.0405, 0.0068], [0.046, 0.0078]];
  const shape = net(30, outline.length, true, (u, v) => {
    const [r, y] = outline[Math.round(v * (outline.length - 1))]!;
    const a = u * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const brim = Math.max(0, (r - 0.0275) / 0.0185);
    // Its crown has been pushed in on one side, and its brim has gone wavy, down in front and up behind.
    const dent = 0.006 * Math.exp(-(((c * r - 0.008) / 0.011) ** 2) - ((s * r - 0.004) / 0.014) ** 2) * (y > 0.03 ? 1 : 0);
    const wave = brim * (0.003 * Math.cos(a * 2 + 0.7) + 0.0025 * Math.cos(a * 3 + 2) + 0.004 * (smooth(c * 3, s * 3, 1) - 0.5));
    const lean = 0.0025 * Math.max(0, y - 0.01) * 30 * 0.05;
    return [c * r * (1 + 0.03 * Math.cos(a * 3)) + lean, Math.max(0.0032, y - 0.001 - dent + wave), s * r * 0.93];
  });
  const band = net(30, 3, true, (u, v) => {
    const a = u * Math.PI * 2;
    return [Math.cos(a) * 0.0272 * (1 + 0.03 * Math.cos(a * 3)), 0.0122 + v * 0.0062, Math.sin(a) * 0.0272 * 0.93];
  });
  return [...skin(shape, { outside: "felt", inside: "felt", thick: 0.0024, size: [0.2, 0.08], seed: 1 }), ...skin(band, { outside: "leather", size: [0.17, 0.006], seed: 2 })];
}

const ROUND = Math.PI * 2;

// The iron clothes. Every piece is a plate beaten to shape, lapped over the next and riveted to it.

/** A plate over a part of a surface, its edges a little uneven, as a hammer leaves them. */
function plate(part: string, at: On, [s0, s1]: V2, [a0, a1]: V2, out: number, seed: number, { across = 4, along = 4, flip = false, long = Math.abs(s1 - s0) } = {}): Drawn[] {
  const n = net(across + 1, along + 1, false, (u, v) => {
    const edge = (k: number, x: number) => (k === 0 || k === 1 ? 0.012 * (smooth(x * 5, seed, k * 4) - 0.5) : 0);
    const s = s0 + (s1 - s0) * v + edge(v, u) * Math.sign(s1 - s0);
    const a = a0 + (a1 - a0) * u + edge(u, v) * 1.6;
    return at(s, a, out + 0.05 * u * (1 - u) * v * (1 - v) * (smooth(u * 3 + seed, v * 4, 2) - 0.3));
  });
  return skin(n, { outside: "ironPlate", inside: "iron", thick: 0.0045, part, size: [0.2, long], seed, flip });
}

/** A round plate over the middle of a crown or a shoulder, where the others meet. */
const lid = (part: string, at: On, to: number, out: number): Drawn[] =>
  skin(net(12, 3, true, (u, v) => at(to * (1 - v), u * ROUND, out)), { outside: "ironPlate", inside: "iron", thick: 0.004, part, size: [0.2, 0.05], seed: 7 });

/** Rivets: low round heads standing on a surface at these places. */
function rivets(part: string, at: On, places: readonly V2[], out: number, r = 0.0085): Drawn {
  const [points, faces, grain]: [number[], number[], number[]] = [[], [], []];
  const e = 0.004;
  places.forEach(([s, a], i) => {
    const p = at(s, a, out);
    const n = unit(add(at(s, a, out + 0.01), p, -1));
    const x = unit(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const y = cross(n, x);
    const base = points.length / 3;
    for (const [rr, h] of [[r, -e], [r * 0.72, r * 0.34]] as const) for (let k = 0; k < 6; k++) {
      const b = (k / 6) * Math.PI * 2;
      points.push(...add(add(add(p, x, Math.cos(b) * rr), y, Math.sin(b) * rr), n, h));
    }
    points.push(...add(p, n, r * 0.5));
    for (let k = 0; k < 13; k++) grain.push(i * 0.3 + k * 0.002, i * 0.17, k * 0.001, 1.12);
    for (let k = 0; k < 6; k++) {
      const q = (k + 1) % 6;
      faces.push(base + k, base + q, base + 6 + k, base + q, base + 6 + q, base + 6 + k, base + 6 + k, base + 6 + q, base + 12);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setAttribute("grain", new BufferAttribute(new Float32Array(grain), 4));
  g.setIndex(faces);
  return { surface: "ironWorn", part, geometry: own(g) };
}

const line = (from: V2, to: V2, count: number): V2[] => Array.from({ length: count }, (_, i): V2 => [from[0] + ((to[0] - from[0]) * (i + 0.5)) / count, from[1] + ((to[1] - from[1]) * (i + 0.5)) / count]);

const COAT_HALF = eased([[0.44, 0.33], [0.7, 0.285], [0.95, 0.225], [1.1, 0.2], [1.3, 0.222], [1.4, 0.215], [1.46, 0.165], [1.52, 0.1]]);
const COAT_DEEP = eased([[0.44, 0.245], [0.7, 0.205], [0.95, 0.155], [1.1, 0.135], [1.3, 0.145], [1.4, 0.13], [1.46, 0.112], [1.52, 0.09]]);
/** The coat's surface: `s` is a height, and `a` goes round from its front to +x. */
const coatAt: On = (s, a, out) => [Math.sin(a) * (COAT_HALF(s) + out), s, Math.cos(a) * (COAT_DEEP(s) + out)];


function ironTorso(): Drawn[] {
  const part = "torso";
  const out: Drawn[] = [];
  const heads: V2[] = [];
  // Three courses from the shoulders to the hem, each lapped over the one below, of plates with their seams set apart.
  const courses: [number, number, number, number, number][] = [[1.5, 1.08, 6, 0.012, 0], [1.11, 0.75, 8, 0.006, 0.5], [0.785, 0.445, 10, 0, 0]];
  courses.forEach(([top, low, count, lift, shift], c) => {
    for (let i = 0; i < count; i++) {
      const a0 = ((i + shift) / count) * ROUND;
      const a1 = a0 + ROUND / count + 0.1;
      const mine = lift + (i % 2) * 0.004;
      out.push(...plate(part, coatAt, [low, top], [a0, a1], mine, c * 20 + i, { across: c === 0 ? 6 : 4, along: c === 0 ? 7 : 4 }));
      // The seam up its side, and its lower edge.
      heads.push(...line([low + 0.02, a0 + 0.05], [top - 0.03, a0 + 0.05], c === 0 ? 8 : 6));
      if (c < 2) heads.push(...line([low + 0.022, a0 + 0.12], [low + 0.022, a1 - 0.12], c === 0 ? 5 : 4));
    }
  });
  out.push(rivets(part, (s, a, o) => coatAt(s, a, o + (s > 1.08 ? 0.016 : s > 0.75 ? 0.01 : 0.004)), heads, 0));
  // One front laps over the other from the neck to the hem, and bears four flat iron buttons.
  for (const [low, top, lift] of [[0.442, 0.79, 0.012], [0.76, 1.115, 0.018], [1.075, 1.49, 0.024]] as const) out.push(...plate(part, coatAt, [low, top], [-0.2, 0.3], lift, low * 100, { across: 4, along: 5 }));
  const edge = line([0.47, -0.13], [1.46, -0.13], 20);
  out.push(rivets(part, (s, a, o) => coatAt(s, a, o + (s > 1.075 ? 0.024 : s > 0.76 ? 0.018 : 0.012)), edge, 0.002));
  for (const s of [1.4, 1.27, 1.14, 1.0]) out.push(rivets(part, (q, a, o) => coatAt(q, a, o + (q > 1.075 ? 0.024 : 0.018)), [[s, 0.06]], 0.002, 0.021));
  // The collar stands turned up, higher behind, open in front. Under it there is nothing but dark.
  const collar: On = (s, a, o) => {
    const front = Math.max(0, Math.cos(a));
    const r = 0.096 + 0.05 * Math.max(0, s) ** 1.3 + 0.03 * front * s + o;
    return [Math.sin(a) * r * 1.12, 1.488 + s * (0.165 - 0.095 * front ** 0.8), Math.cos(a) * r * 0.98 - 0.004];
  };
  for (const [i, [a0, a1]] of ([[0.32, 1.75], [1.6, 3.24], [3.06, 4.7], [4.55, 5.96]] as V2[]).entries()) out.push(...plate(part, collar, [0, 1], [a0, a1], 0.004 + (i % 2) * 0.004, 60 + i, { across: 7, along: 3 }));
  out.push(rivets(part, collar, [0.45, 1.67, 3.15, 4.62, 5.83].flatMap((a) => line([0.05, a], [0.98, a], 4)), 0.01));
  const dark = (n: Net, flip = false) => out.push(...skin(n, { outside: "dark", part, size: [0.3, 0.3], flip }));
  dark(net(16, 5, true, (u, v) => collar(0.9 - v * 1.1, u * ROUND, -0.006 - 0.09 * Math.max(0, v - 0.55))), true);
  out.push({ surface: "dark", part, geometry: put(ball(1, [0.1, 0.03, 0.09], 0, 2), [0, 1.485, 0]) });
  // And dark up under the hem, where the legs go in.
  out.push(...skin(net(20, 4, true, (u, v) => coatAt(0.46 + v * 0.3, u * ROUND, -0.012 - 0.17 * v ** 3)), { outside: "coatLining", part, size: [1.6, 0.4] }));
  out.push({ surface: "dark", part, geometry: put(ball(1, [0.24, 0.02, 0.16], 0, 2), [0, 0.72, 0]) });
  return out;
}

function ironHat(): Drawn[] {
  const part = "hat";
  const y0 = 1.655;
  /** `s` goes from the crown's middle, 0, down its side, 1, and out along the brim, 2. */
  const hat: On = (s, a, o) => {
    const [c, n] = [Math.cos(a), Math.sin(a)];
    if (s > 1) {
      const t = s - 1;
      const r = 0.104 + 0.106 * t;
      return [n * r * 1.02, y0 + o + 0.012 * (1 - t) - 0.02 * t * t + 0.014 * t * Math.cos(a * 2) + 0.007 * t * Math.sin(a * 3 + 1), c * r];
    }
    const t = Math.sin(Math.min(1, Math.max(0, s) * 1.05) * Math.PI * 0.5) ** 0.62;
    const r = (0.104 + o) * t;
    return [n * r * 1.02, y0 + 0.012 + (0.135 + o) * Math.max(0, 1 - Math.max(0, s) ** 3.2) - 0.012 * (1 - s) * (1 - s), c * r];
  };
  const out: Drawn[] = [];
  const count = 5;
  for (let i = 0; i < count; i++) {
    const a0 = (i / count) * ROUND + 0.3;
    out.push(...plate(part, hat, [1, 0.02], [a0, a0 + ROUND / count + 0.16], 0.002 + (i % 2) * 0.004, 80 + i, { across: 4, along: 6, long: 0.2 }));
  }
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * ROUND + 0.7;
    out.push(...plate(part, hat, [1.99, 1.001], [a0, a0 + ROUND / 4 + 0.12], 0.001 + (i % 2) * 0.004, 90 + i, { across: 8, along: 2, long: 0.1 }));
  }
  out.push(...lid(part, hat, 0.34, 0.0085));
  // A band holds the crown to the brim.
  out.push(...skin(net(28, 3, true, (u, v) => { const p = hat(0.97, u * ROUND, 0.0085); return [p[0], y0 + 0.012 + v * 0.03, p[2]]; }), { outside: "ironPlate", inside: "iron", thick: 0.004, part, size: [0.7, 0.03], seed: 95 }));
  out.push(rivets(part, (s, a, o) => { const p = hat(0.97, a, 0.0085 + o); return [p[0], y0 + 0.012 + s, p[2]]; }, Array.from({ length: 14 }, (_, i): V2 => [0.015, (i / 14) * ROUND]), 0.001, 0.0075));
  out.push(rivets(part, hat, [...Array.from({ length: count }, (_, i) => line([0.3, (i / count) * ROUND + 0.37], [0.8, (i / count) * ROUND + 0.37], 3)).flat(), ...Array.from({ length: 4 }, (_, i) => line([1.2, (i / 4) * ROUND + 0.75], [1.95, (i / 4) * ROUND + 0.75], 3)).flat()], 0.007, 0.007));
  // Dark inside it.
  out.push({ surface: "dark", part, geometry: put(ball(1, [0.1, 0.012, 0.098], 0, 2), [0, y0 + 0.004, 0]) });
  return out;
}

/** A tube of plates along a line that goes down from a joint: a sleeve or a trouser leg. `s` is how far down it is, in metres. */
function limb(part: string, at: On, courses: readonly (readonly [number, number, number])[], end: number, seam: number): Drawn[] {
  const out: Drawn[] = [];
  const heads: V2[] = [];
  const lifts: [number, number, number][] = [];
  courses.forEach(([top, low, lift], i) => {
    const long = low - top;
    for (const [k, a0] of [seam, seam + Math.PI].entries()) out.push(...plate(part, at, [low, top], [a0, a0 + Math.PI + 0.14], lift + k * 0.004, 100 + i * 7 + k, { across: 7, along: long > 0.15 ? 4 : 2 }));
    lifts.push([top, low, lift]);
    const n = Math.max(1, Math.round(long / 0.05));
    for (const a of [seam + 0.07, seam + Math.PI + 0.07]) heads.push(...line([top + 0.012, a], [low - 0.012, a], n));
    if (long < 0.15 || i === courses.length - 1) return;
    heads.push(...Array.from({ length: 9 }, (_, j): V2 => [top + 0.02, seam + 0.35 + (j / 9) * ROUND]));
  });
  const over = (s: number) => lifts.reduce((n, [top, low, lift]) => (s >= top && s <= low ? Math.max(n, lift) : n), 0) + 0.008;
  out.push(rivets(part, (s, a, o) => at(s, a, o + over(s)), heads, 0, 0.0075));
  // Dark inside its open end.
  out.push(...skin(net(16, 4, true, (u, v) => at(end - 0.008 - v * 0.06, u * ROUND, -0.006 - 0.075 * v ** 3)), { outside: "dark", part, size: [0.4, 0.1] }));
  const inner = skin(net(16, 4, true, (u, v) => at(end - 0.006 - v * 0.05, u * ROUND, -0.007 - 0.09 * v ** 2)), { outside: "dark", part, size: [0.4, 0.1] })[0]!;
  // Turned to face into the tube, where it is seen from.
  const p = inner.geometry.getAttribute("normal") as BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, -p.getX(i), -p.getY(i), -p.getZ(i));
  for (const attribute of Object.values(inner.geometry.attributes) as BufferAttribute[]) {
    const [n, a] = [attribute.itemSize, attribute.array];
    for (let i = 0; i + 3 * n <= a.length; i += 3 * n) for (let k = 0; k < n; k++) [a[i + n + k], a[i + 2 * n + k]] = [a[i + 2 * n + k]!, a[i + n + k]!];
  }
  out.push(inner);
  return out;
}

const SHOULDER: V3 = [0.205, 1.4, 0];
const HIP: V3 = [0.115, 0.92, 0];

function ironArm(s: 1 | -1): Drawn[] {
  const elbow = 0.33;
  const bend = 0.3;
  const r = eased([[0, 0.088], [0.1, 0.083], [0.33, 0.07], [0.5, 0.07], [0.64, 0.086]]);
  // It hangs a little out from the side, bent forward a little at the elbow.
  const lean = 0.2;
  const at: On = (d, a, o) => {
    const past = Math.max(0, d - elbow);
    const c: V3 = [0, -(Math.min(d, elbow) + past * Math.cos(bend)), past * Math.sin(bend)];
    const tilt = bend * Math.min(1, Math.max(0, (d - elbow + 0.05) / 0.1));
    const q = r(d) + o;
    const [x, z] = [Math.sin(a) * q, Math.cos(a) * q];
    const p: V3 = [c[0] + x, c[1] + z * Math.sin(tilt), c[2] + z * Math.cos(tilt)];
    return [SHOULDER[0] * s + (p[0] * Math.cos(lean) - p[1] * Math.sin(lean)) * 1 * (s > 0 ? 1 : 1) - (s < 0 ? 2 * -p[1] * Math.sin(lean) : 0), SHOULDER[1] + p[0] * Math.sin(lean) * s + p[1] * Math.cos(lean), p[2]];
  };
  const part = s > 0 ? "arm-l" : "arm-r";
  const out = limb(part, at, [[0.02, 0.27, 0], [0.235, 0.305, 0.005], [0.28, 0.35, 0.01], [0.325, 0.395, 0.005], [0.37, 0.64, 0]], 0.64, Math.PI / 2 - 0.05);
  // A round cap over the shoulder, lapped over the sleeve.
  const cap: On = (t, a, o) => {
    const [f, q] = [t * 1.75, 0.1 + o];
    return add([SHOULDER[0] * s - 0.012 * s, SHOULDER[1] - 0.02, 0], [Math.sin(a) * Math.sin(f) * q * 1.02, Math.cos(f) * q * 0.82, Math.cos(a) * Math.sin(f) * q * 1.12]);
  };
  for (let i = 0; i < 3; i++) out.push(...plate(part, cap, [1, 0.02], [(i / 3) * ROUND, ((i + 1) / 3) * ROUND + 0.15], (i % 2) * 0.004, 130 + i, { across: 6, along: 4, long: 0.16 }));
  out.push(...lid(part, cap, 0.3, 0.007));
  out.push(rivets(part, cap, Array.from({ length: 12 }, (_, i): V2 => [0.88, (i / 12) * ROUND]), 0.006, 0.0075));
  return out;
}

function ironLeg(s: 1 | -1): Drawn[] {
  const r = eased([[0, 0.098], [0.3, 0.09], [0.45, 0.083], [0.7, 0.086], [0.915, 0.1]]);
  const at: On = (d, a, o) => [HIP[0] * s + 0.012 * s * d + Math.sin(a) * (r(d) + o), HIP[1] - d, Math.cos(a) * (r(d) + o) * 1.04 + 0.012 * Math.sin(d * 3.4)];
  return limb(s > 0 ? "leg-l" : "leg-r", at, [[0.12, 0.42, 0], [0.38, 0.455, 0.005], [0.43, 0.505, 0.01], [0.48, 0.555, 0.005], [0.53, 0.912, 0]], 0.912, Math.PI / 2);
}

/** What is left of the coat when it falls: its plates, sprung apart and lying on each other, and its collar on top. */
function ironPlates(): Drawn[] {
  const part = "plates";
  const out: Drawn[] = [];
  const lay = (drawn: Drawn[], at: V3, turn: V3) => out.push(...drawn.map((d) => ({ ...d, geometry: put(d.geometry, at, turn) })));
  // Each plate lies with its hollow down, across those under it.
  const place: [number, number, number, number, number, number, number, number][] = [
    // Where, how it is turned, how long and wide, and how curved.
    [-0.36, 0.0, 0.08, 0.3, 0.06, 0.02, 0.4, 0.2], [0.3, 0.0, 0.16, -0.5, -0.03, 0.05, 0.36, 0.22], [0.02, 0.0, -0.22, 1.35, 0.05, -0.04, 0.42, 0.22], [-0.1, 0.02, 0.28, 1.9, 0.1, 0.03, 0.34, 0.2],
    [0.42, 0.02, -0.16, 0.8, 0.04, 0.1, 0.34, 0.2], [-0.42, 0.03, -0.2, -0.7, 0.08, -0.12, 0.36, 0.2], [0.1, 0.07, 0.06, 0.2, 0.12, 0.08, 0.42, 0.24], [-0.17, 0.09, -0.06, -1.0, -0.14, 0.12, 0.4, 0.22],
    [0.22, 0.12, -0.05, 1.7, 0.2, -0.16, 0.38, 0.22], [-0.03, 0.16, 0.1, 0.65, -0.22, -0.2, 0.42, 0.24], [0.02, 0.2, -0.1, -0.35, 0.3, 0.16, 0.38, 0.22],
  ];
  place.forEach(([x, y, z, turn, tx, tz, long, wide], i) => {
    const bow: On = (s, a, o) => [Math.sin(a) * (wide * 0.62 + o), 0.012 + (Math.cos(a) - Math.cos(0.85)) * (wide * 0.62) + o * Math.cos(a), s];
    const mine = [...plate(part, bow, [-long / 2, long / 2], [-0.85, 0.85], 0.004, 200 + i, { across: 6, along: 4, flip: true }), rivets(part, bow, [...line([-long / 2, -0.72], [long / 2, -0.72], 6), ...line([-long / 2 + 0.02, -0.6], [-long / 2 + 0.02, 0.75], 4)], 0.006)];
    lay(mine, [x, y + Math.abs(Math.sin(tx)) * long * 0.5 + Math.abs(Math.sin(tz)) * wide * 0.5, z], [tx, turn, tz]);
  });
  const collar: On = (s, a, o) => [Math.sin(a) * (0.1 + 0.05 * s + o) * 1.1, s * 0.14, Math.cos(a) * (0.1 + 0.05 * s + o)];
  lay([...[0, 1, 2].flatMap((i) => plate(part, collar, [0, 1], [0.4 + i * 1.8, 2.35 + i * 1.8], 0.004 + (i % 2) * 0.004, 220 + i, { across: 7, along: 3 })), rivets(part, collar, [0.5, 2.27, 4.07, 5.8].flatMap((a) => line([0.05, a], [0.95, a], 4)), 0.01)], [-0.2, 0.26, 0.02], [0.35, 0.4, 0.55]);
  return out;
}

const hide: PartPose = { hidden: true };
const armAt = (s: 1 | -1): V3 => [SHOULDER[0] * s, SHOULDER[1], 0];
const legAt = (s: 1 | -1): V3 => [HIP[0] * s, HIP[1], 0];

const soldier = { maker: "maker unknown", collection: "Wikimedia Commons", licence: "public domain" };

const things: MadeThing[] = [
  {
    id: "greatcoat",
    name: "Greatcoat with writing on its sleeve",
    category: "prop",
    settings: ["house", "yard", "road", "forest", "sea"],
    carry: true,
    hands: { l: [0.15, 0.012, 0.02], r: [-0.15, 0.012, 0.02] },
    draw: () => [...foldedCoat(), ...spreadCoat(), ...hungCoat()],
    states: {
      folded: { label: "Folded", parts: { spread: hide, hung: hide } },
      spread: { label: "Spread on the ground", parts: { folded: hide, hung: hide } },
      hung: { label: "On a peg", parts: { folded: hide, spread: hide } },
    },
    body: [
      { at: [0, 0.085, 0], size: [0.38, 0.17, 0.28], in: ["folded"] },
      { at: [0, 0.05, 0], size: [0.7, 0.1, 1.24], in: ["spread"] },
      { at: [0, 0.05, -0.38], size: [1.6, 0.1, 0.4], in: ["spread"] },
      { at: [0.01, 0.9, -0.05], size: [1.24, 1.8, 0.38], in: ["hung"] },
    ],
    references: [
      { ...soldier, title: "Dmitry Bagaev with a fellow soldier in winter uniforms, Novonikolaevsk (now Novosibirsk), 1916.jpg", year: "1916", url: "https://commons.wikimedia.org/wiki/File:Dmitry_Bagaev_with_a_fellow_soldier_in_winter_uniforms,_Novonikolaevsk_(now_Novosibirsk),_1916.jpg", took: "The wide fallen collar, one front lapped over the other, the thick cloth, and the wide sleeves with deep cuffs" },
      { title: "Sõdur valvepostil, kasarmu ees (AM N 5643:276)", maker: "maker not stated", year: "about 1900–1910", collection: "Eesti Ajaloomuuseum", url: "https://www.muis.ee/museaalview/2073433", licence: "none stated", took: "Its length, to below the calf, and how it widens to the hem" },
      { title: "Vene sõdur lattaial (TLM Fn 10117:4)", maker: "Oskar Härm", year: "about 1910–1920", collection: "Tallinna Linnamuuseum", url: "https://www.muis.ee/museaalview/1371820", licence: "CC BY 4.0", took: "How its skirts fall open below the waist" },
    ],
    changed: "It has plain buttons, and no belt, shoulder straps or badges, so that it needn't be a soldier's.",
    guessed: "The writing: made-up signs that belong to no script and can't be read. Its back, its lining, and the board on two posts it hangs from.",
  },
  {
    id: "silk-kerchief",
    name: "Silk kerchief",
    category: "prop",
    settings: ["house", "yard", "road", "castle"],
    carry: true,
    hands: { l: [0.1, 0.035, -0.02], r: [-0.1, 0.035, -0.02] },
    draw: kerchief,
    states: {
      folded: { label: "Folded", parts: { spread: hide } },
      spread: { label: "Thrown down", parts: { folded: hide } },
    },
    body: [
      { at: [0, 0.045, 0.03], size: [0.42, 0.09, 0.22], in: ["folded"] },
      { at: [0, 0.03, 0], size: [1.1, 0.06, 0.6], in: ["spread"] },
    ],
    references: [
      { title: "Siidirätt (OSM 2 359 T 173)", maker: "maker not stated", year: "1930 (in use)", collection: "Setomaa Muuseumid, Obinitsa Muuseum", url: "https://www.muis.ee/museaalview/3254790", licence: "public domain", took: "A square of silk with a broad band of another shade along each edge, and its sheen" },
    ],
    changed: "One plain red with a darker band. The kerchief in the museum is yellow and pink with flowers and a fringe, which are left out.",
    guessed: "The deep wine red, and its size: the museum's is 82 cm along a side, and this one 88 cm.",
    status: "Pending Kaisa Langer's review. Jaan gave a preliminary yes to following the kerchief in Obinitsa.",
  },
  {
    id: "little-hat",
    name: "The little man's hat",
    category: "prop",
    settings: ["house", "forest", "underworld"],
    carry: true,
    hands: { l: [0.03, 0, 0], r: [-0.03, 0, 0] },
    draw: littleHat,
    body: [{ at: [0, 0.023, 0], size: [0.092, 0.046, 0.088] }],
    references: [
      { title: "Matte plays the kantele SUK127 145.jpg", maker: "Armas Otto Väisänen", year: "1912 or 1914", collection: "National Museum of Finland, on Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Matte_plays_the_kantele_SUK127_145.jpg", licence: "CC BY 4.0", took: "The soft felt hat on the ground: its low crown, its band, and its curling brim" },
    ],
    changed: "Smaller in the brim, with a rounder crown. It is 9 cm across, though it belongs to a man 6 cm tall, whose hat would be 2.5 cm: at that size nobody would see it.",
    guessed: "The dent.",
  },
  {
    id: "iron-clothes",
    name: "Iron clothes",
    category: "prop",
    settings: ["house", "castle", "sea", "underworld"],
    draw: () => [...ironTorso(), ...ironHat(), ...ironArm(1), ...ironArm(-1), ...ironLeg(1), ...ironLeg(-1), ...ironPlates()],
    states: {
      standing: { label: "Standing", parts: { plates: hide } },
      step: {
        label: "In step",
        parts: {
          plates: hide,
          torso: { at: [0, -0.035, 0], turn: [0.04, 0, 0] },
          hat: { at: [0, -0.037, 0.055], turn: [0.06, 0, 0], about: [0, 1.65, 0] },
          "arm-l": { at: [0, -0.035, 0.05], turn: [0.42, 0, 0], about: armAt(1) },
          "arm-r": { at: [0, -0.035, 0.05], turn: [-0.45, 0, 0], about: armAt(-1) },
          "leg-l": { at: [0, -0.018, 0], turn: [-0.23, 0, 0], about: legAt(1) },
          "leg-r": { at: [0, -0.018, 0], turn: [0.26, 0, 0], about: legAt(-1) },
        },
      },
      raised: {
        label: "An arm raised to strike",
        seconds: 0.45,
        parts: {
          plates: hide,
          "arm-r": { at: [0, 0.03, 0], turn: [-2.35, 0, -0.35], about: armAt(-1) },
          "arm-l": { turn: [0.25, 0, 0.12], about: armAt(1) },
          "leg-l": { at: [0, -0.002, 0], turn: [-0.12, 0, 0], about: legAt(1) },
          "leg-r": { at: [0, -0.002, 0], turn: [0.1, 0, 0], about: legAt(-1) },
        },
      },
      heap: {
        label: "Fallen in a heap",
        seconds: 0.5,
        parts: {
          torso: hide,
          hat: { at: [0.33, -1.31, 0.2], turn: [0.35, 0.4, -0.42], about: [0, 1.65, 0] },
          "arm-l": { at: [-0.02, -1.08, 0.36], turn: [0.1, 0.5, 1.45], about: armAt(1) },
          "arm-r": { at: [-0.22, -1.18, -0.2], turn: [1.3, 0.6, 0.35], about: armAt(-1) },
          "leg-l": { at: [0.42, -0.62, -0.2], turn: [0.2, 0.5, -1.62], about: legAt(1) },
          "leg-r": { at: [0.02, -0.66, 0.33], turn: [-0.2, -0.35, -1.45], about: legAt(-1) },
        },
      },
    },
    body: [
      { at: [0, 0.75, 0], size: [0.66, 1.5, 0.5], in: ["standing", "step", "raised"] },
      { at: [0, 1.65, 0], size: [0.42, 0.3, 0.42], in: ["standing", "step", "raised"] },
      { at: [0, 0.2, 0], size: [1.3, 0.4, 0.9], in: ["heap"] },
    ],
    references: [
      { title: "SUK127 115.jpg", maker: "Armas Otto Väisänen", year: "between 1912 and 1914", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:SUK127_115.jpg", licence: "CC BY-SA 4.0", took: "The cut of village men's clothes: the brimmed hat with its band, the loose coat buttoned down the front, and the straight wide trousers" },
    ],
    changed: "The clothes are iron: plates lapped and riveted where cloth would be sewn. The coat reaches the knee, where those in the photograph end at the hip, and its collar is turned up.",
    guessed: "How they are forged, how they stand with nobody in them, and how they fall.",
  },
];

export default things;
