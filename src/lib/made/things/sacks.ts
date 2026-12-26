// What people and things are carried in, and what they are let down on: a sack a man can hide in, a
// thick rope, and a big basket for chaff.

import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from "three";
import type { MadeThing } from "../contract";
import { bent, own, sheet, smooth, type Drawn, type V2, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";
import { net, settle, skin, type Net, type Solid } from "./hide";

/**
 * A rope laid of three strands along `points`: their ridges wind round it, a turn every `pitch`
 * metres, which is what tells a rope from a rod.
 */
export function laidRope(points: readonly V3[], r: number, { pitch = 0.1, closed = false, steps = 7, deep = 0.34 } = {}): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), closed, "centripetal");
  curve.arcLengthDivisions = Math.max(200, points.length * 12);
  const length = curve.getLength();
  const n = Math.max(4, Math.round((length / pitch) * steps));
  // Closed, it comes round to where a strand began.
  const turns = closed ? Math.round(length / pitch) : length / pitch;
  const [at, normal, grain, faces]: number[][] = [[], [], [], []];
  const [middle, way, side, up, before, out] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    curve.getPointAt(closed && i === n ? 0 : t, middle);
    curve.getTangentAt(closed && i === n ? 0 : t, way);
    if (i === 0) side.set(1, 0, 0).addScaledVector(way, -way.x);
    else side.copy(before).addScaledVector(way, -before.dot(way));
    if (side.lengthSq() < 1e-4) side.set(0, 0, 1).addScaledVector(way, -way.z);
    side.normalize();
    before.copy(side);
    up.crossVectors(way, side);
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * Math.PI * 2 + t * turns * Math.PI * 2;
      const thick = r * (k % 2 ? 1 - deep : 1) * (i === 0 || i === n ? (closed ? 1 : 0.8) : 1);
      out.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
      at!.push(middle.x + out.x * thick, middle.y + out.y * thick, middle.z + out.z * thick);
      normal!.push(out.x, out.y, out.z);
      grain!.push(Math.cos((k / 6) * 6.28) * r * 2, t * length, Math.sin((k / 6) * 6.28) * r * 2, k % 2 ? 0.72 : 1.06);
    }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) {
    const [a, b] = [i * 7 + k, (i + 1) * 7 + k];
    faces!.push(a, a + 1, b, a + 1, b + 1, b);
  }
  if (!closed) for (const [ring, order] of [[0, -1], [n, 1]] as const) {
    for (let k = 1; k < 5; k++) {
      const b = ring * 7;
      faces!.push(...(order > 0 ? [b, b + k, b + k + 1] : [b, b + k + 1, b + k]));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at!), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(normal!), 3));
  g.setAttribute("grain", new BufferAttribute(new Float32Array(grain!), 4));
  g.setIndex(faces!);
  return own(g);
}

/**
 * A cloth folded over and over into a packet: `wide` along x, `deep` along z, `layers` of a height
 * `gap`. It is folded at -x and +x, and its open edges are at -z and +z. The layers lie on each
 * other, and those on top hang over the ones below.
 */
export function packet(surface: SurfaceId, part: string, wide: number, deep: number, layers: number, gap: number, seed = 0): Drawn[] {
  /** How high the top of a layer is. */
  const top = (k: number, x: number, z: number): number => {
    if (k < 0) return 0.003;
    const [p, q] = [Math.abs(x) / (wide / 2), Math.abs(z) / (deep / 2)];
    const sag = ((k + 1) / layers) * (0.02 * p ** 3 + 0.014 * q ** 3);
    return Math.max(0.006 + k * 0.004, (k + 1) * gap - sag + 0.7 * gap * (smooth(x * 9 + k * 0.6, z * 9, seed) - 0.5) * (k ? 1 : 0.6));
  };
  return Array.from({ length: layers }, (_, k): Drawn[] => {
    const [n1, n2, n3] = [smooth(k * 2.7, seed, 3), smooth(k * 1.9, seed, 7), smooth(k * 3.3, 1, seed)];
    const [w, d, x0, z0] = [wide * (1 - 0.07 * n1), deep * (1 - 0.1 * n2), 0.022 * (n3 - 0.5), 0.026 * (n1 - 0.5)];
    const ends = [-1, -0.94, -1, -0.96, -0.6, -0.2, 0.2, 0.6, 0.96, 1, 0.94, 1];
    const n = net(16, ends.length, true, (u, v) => {
      const row = Math.round(v * (ends.length - 1));
      const last = row === 0 || row === ends.length - 1;
      const inner = row === 1 || row === ends.length - 2;
      const a = u * Math.PI * 2;
      const [c, e] = [Math.cos(a), Math.sin(a)];
      const x = x0 + Math.sign(c) * Math.abs(c) ** 0.45 * (w / 2) * (last ? 0.9 : inner ? 0.93 : 1);
      const z = z0 + (last ? ends[row]! * 0.86 : ends[row]!) * (d / 2) * (1 - 0.03 * smooth(x * 11, k, seed));
      const [low, high] = [top(k - 1, x, z) - (k ? 0.003 : 0), top(k, x, z)];
      const middle = (low + high) / 2;
      const open = last ? 0 : inner ? 0.35 : row === 2 || row === ends.length - 3 ? 0.86 : 1;
      return [x, middle + Math.sign(e) * Math.abs(e) ** 0.3 * ((high - low) / 2) * open, z];
    });
    return skin(n, { outside: surface, part, size: [wide * 2, deep], seed: seed + k });
  }).flat();
}

// The sack. It is a tube of coarse cloth with its bottom sewn shut.

const AROUND = 36;
const TALL = 33;
const LONG = 1.75;
const R = 0.285;
/** Where it is tied, as a share of its length, and how high that is when it stands. */
const TIE = 26;
const NECK: V3 = [-0.17, 1.04, -0.1];
const CLOTH = 0.007;

/** A man crouched: he faces +z, his knees drawn up before his chest, one higher than the other, his arms round them, his head bent. */
const CROUCHED: readonly Solid[] = [
  { a: [-0.1, 0.075, -0.1], b: [-0.1, 0.065, 0.12], r: 0.05 },
  { a: [0.1, 0.075, -0.06], b: [0.12, 0.065, 0.16], r: 0.05 },
  { a: [-0.07, 0.23, -0.17], b: [0.07, 0.23, -0.17], r: 0.14 },
  { a: [-0.09, 0.23, -0.12], b: [-0.13, 0.5, 0.24], r: 0.09, r2: 0.075 },
  { a: [-0.13, 0.5, 0.24], b: [-0.1, 0.08, 0], r: 0.072, r2: 0.05 },
  { a: [0.09, 0.23, -0.12], b: [0.15, 0.63, 0.29], r: 0.09, r2: 0.078 },
  { a: [0.15, 0.63, 0.29], b: [0.11, 0.08, 0.04], r: 0.072, r2: 0.05 },
  { a: [0, 0.26, -0.18], b: [0.01, 0.74, -0.08], r: 0.14, r2: 0.13 },
  { a: [-0.17, 0.8, -0.05], b: [0.19, 0.84, -0.05], r: 0.085 },
  { a: [-0.2, 0.79, -0.04], b: [-0.29, 0.52, 0.08], r: 0.06, r2: 0.055 },
  { a: [0.21, 0.83, -0.04], b: [0.31, 0.58, 0.06], r: 0.06, r2: 0.055 },
  // Between his chest and his knees, where the cloth doesn't get in.
  { a: [0, 0.38, 0.06], b: [0, 0.6, 0.12], r: 0.17 },
  { a: [0.01, 0.98, 0.1], b: [0.02, 1.02, 0.08], r: 0.112 },
]

/** The same, turned about the upright by `by` radians, from +z to +x. */
const crouched = (by: number): Solid[] => {
  const turned = ([x, y, z]: V3): V3 => [x * Math.cos(by) + z * Math.sin(by), y, z * Math.cos(by) - x * Math.sin(by)];
  return CROUCHED.map((s) => ({ ...s, a: turned(s.a), b: turned(s.b) }));
};

/** The sack as it is put over him, standing on the ground: flat under him, up round him, in to its neck, and out again. */
function over(round = false): Net {
  return net(AROUND, TALL, true, (u, v) => {
    const a = u * Math.PI * 2;
    const s = v * LONG;
    const row = v * (TALL - 1);
    let [r, y] = [s, 0.004];
    if (s > 0.33) [r, y] = [0.33, s - 0.33];
    // On its side its bottom is no longer flat under him, but slack round his feet.
    if (round && s < 0.5) [r, y] = [0.33 * Math.sin((s / 0.5) * Math.PI * 0.5) ** 0.8, 0.17 - 0.25 * Math.cos((s / 0.5) * Math.PI * 0.5)];
    if (row > TIE - 7 && row <= TIE) {
      const t = (row - TIE + 7) / 7;
      r = 0.33 + (0.04 - 0.33) * t;
      y = 0.87 + (NECK[1] - 0.87) * t;
    } else if (row > TIE) {
      const t = (row - TIE) / (TALL - 1 - TIE);
      r = 0.04 + 0.17 * t;
      y = NECK[1] + 0.24 * t * (1 - 0.35 * t);
    }
    // Gathered at the neck: folds that run down from it and up into the mouth.
    const near = Math.max(0, 1 - Math.abs(row - TIE) / 8);
    r *= 1 + 0.42 * near * Math.cos(a * 9 + 0.6 * Math.sin(a * 2)) * (row === TIE ? 0.3 : 1);
    const k = Math.min(1, y / 1.2);
    return [Math.cos(a) * r + NECK[0] * k, y, Math.sin(a) * r + NECK[2] * k];
  });
}

/** The sack as it was cut and sewn, `r` wide. */
const cutSack = (r = R): Net =>
  net(AROUND, TALL, true, (u, v) => {
    const [out, up] = [Math.min(v * LONG, r), Math.max(0, v * LONG - r)];
    return [Math.cos(u * Math.PI * 2) * out, up, Math.sin(u * Math.PI * 2) * out];
  });

/** The middle of its bottom is one point. */
function shut(cloth: Net): Net {
  const middle = [0, 1, 2].map((k) => Array.from({ length: AROUND }, (_, i) => cloth.at[i * 3 + k]!).reduce((n, x) => n + x, 0) / AROUND);
  for (let i = 0; i < AROUND; i++) cloth.at.set(middle, i * 3);
  return cloth;
}

/** Ties the neck: a cord round it twice, knotted, with its ends hanging. */
function tied(part: string, at: V3, way: "up" | "along"): Drawn[] {
  const turnTo = ([x, y, z]: V3): V3 => (way === "up" ? [at[0] + x, at[1] + y, at[2] + z] : [at[0] + y, at[1] - x, at[2] + z]);
  const round = Array.from({ length: 21 }, (_, i): V3 => {
    const a = (i / 20) * Math.PI * 4 + 1.2;
    return turnTo([Math.cos(a) * 0.056, (i / 20 - 0.5) * 0.04, Math.sin(a) * 0.056]);
  });
  const [x, y, z] = [Math.cos(1.2) * 0.056, -0.01, Math.sin(1.2) * 0.056];
  const down = way === "up" ? 1 : 0.7;
  const end = (dx: number, long: number): V3[] => {
    const from = turnTo([x, y, z]);
    return [from, [from[0] + dx * 0.4, from[1] + 0.012, from[2] + 0.03], [from[0] + dx, from[1] - long * 0.45 * down, from[2] + 0.055], [from[0] + dx * 1.3, from[1] - long * down, from[2] + 0.07]];
  };
  return [round, end(0.05, 0.17), end(-0.035, 0.12)].map((points) => ({ surface: "rope", part, geometry: laidRope(points, 0.0105, { pitch: 0.06, steps: 4 }) }));
}

/** The neck is held by its cord, and the cloth just above it stands up out of it. */
const PINS = Array.from({ length: AROUND * 4 }, (_, i) => TIE * AROUND + i);

function fullSack(): Drawn[] {
  // Turned from the front, so that his back, his bent head and his knees show in the outline.
  const cloth = shut(settle(over(), cutSack(), { solids: crouched(1.05), pins: PINS, stiff: 0.12, clear: CLOTH, steps: 55, rounds: 9, fall: 0.003, rub: 0.5 }));
  return [
    ...skin(cloth, { outside: "sackCoarse", inside: "sackCoarse", thick: 0.006, rows: [TIE + 1, TALL - 1], part: "full", size: [2, LONG], seed: 3 }),
    ...tied("full", NECK, "up"),
  ];
}

/** The same on its side, he with it: what was up is now +x. */
function lyingSack(): Drawn[] {
  const [along, up] = [-0.62, 0.315];
  const tip = ([x, y, z]: V3): V3 => [y + along, up - x * 0.96, z];
  const start = over(true);
  const lain: Net = { ...start, at: Float64Array.from(start.at) };
  for (let i = 0; i < lain.at.length; i += 3) {
    const p = tip([start.at[i]!, start.at[i + 1]!, start.at[i + 2]!]);
    lain.at.set([p[0], Math.max(0.004, p[1]), p[2]], i);
  }
  // His neck is as low as his shoulder lets it be, so the sack's neck comes down to the ground side.
  const neck: V3 = [NECK[1] + along, 0.15, NECK[2]];
  const now = tip(NECK);
  for (let i = TIE * AROUND * 3; i < lain.at.length; i += 3) lain.at[i + 1] = Math.max(0.004, lain.at[i + 1]! + neck[1] - now[1]);
  // On his side his upper knee falls forward over the lower, and his head hangs to the ground.
  const solids = crouched(-0.3).map((s, i): Solid => (i === CROUCHED.length - 1 ? { ...s, a: [0.35, 0.21, 0.1], b: [0.39, 0.2, 0.1] } : { ...s, a: tip(s.a), b: tip(s.b) }));
  const cloth = shut(settle(lain, cutSack(0.315), { solids, pins: PINS, stiff: 0.12, clear: CLOTH, steps: 60, rounds: 9, fall: 0.0035, rub: 0.6 }));
  return [
    ...skin(cloth, { outside: "sackCoarse", inside: "sackCoarse", thick: 0.006, rows: [TIE + 1, TALL - 1], part: "lying", size: [2, LONG], seed: 3 }),
    ...tied("lying", neck, "along"),
  ];
}

/** It stands open and empty: slumped on its own bottom, its cloth in slanting folds, its mouth turned down in a wide cuff. */
function openSack(): Drawn[] {
  const outline: V2[] = [[0, 0.004], [0.2, 0.004], [0.31, 0.02], [0.345, 0.08], [0.33, 0.2], [0.305, 0.34], [0.292, 0.5], [0.282, 0.68], [0.28, 0.84], [0.285, 0.98], [0.297, 1.035], [0.322, 1.042], [0.342, 1.01], [0.348, 0.94], [0.355, 0.87], [0.362, 0.84]];
  const along = new CatmullRomCurve3(outline.map(([r, y]) => new Vector3(r, y, 0)), false, "centripetal");
  const p = new Vector3();
  const cloth = net(28, 28, true, (u, v) => {
    along.getPoint(v, p);
    const a = u * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const high = Math.min(1, p.y / 1);
    const cuff = v > 0.72 ? 1 : 0;
    // Folds with sharp creases and round backs, that climb round it and come and go.
    const crease = (y: number, k: number, slant: number, phase: number) => 1 - 2 * Math.abs(Math.sin(y * k + slant * a + phase + 1.6 * smooth(c * 1.4, s * 1.4, phase)));
    const amid = Math.sin(Math.min(1, Math.max(0, (p.y - 0.03) / 0.95)) * Math.PI) ** 0.7 * (1 - cuff);
    const folds = amid * (0.034 * crease(p.y, 9, 1, 0.4) * smooth(c * 1.5 + 5, s * 1.5, p.y * 2) + 0.03 * crease(p.y, 6.5, -1, 2) * smooth(c * 1.5, s * 1.5 + 9, p.y * 2.4)) * 1.5;
    const hang = 0.012 * Math.cos(a * 7 + 2 * smooth(c, s, 3)) * high;
    // It sits lower on one side, where the cloth has given way.
    const low = p.y > 0.03 ? -0.13 * high * smooth(c * 0.9 + 3.4, s * 0.9 + 1, 2) : 0;
    const wide = 1 + 0.12 * (smooth(c * 1.6, s * 1.6, p.y * 1.5 + 5) - 0.5);
    // Its two bottom corners stick out at the sides, and it is wider than it is deep.
    const corner = 1 + 0.2 * Math.exp(-(((p.y - 0.05) / 0.09) ** 2)) * Math.abs(c) ** 8;
    const r = p.x * wide * corner + (p.x > 0.25 ? folds + hang : 0);
    return [c * r * 1.04 + 0.05 * high * high, p.y + low, s * r * 0.88];
  });
  return skin(cloth, { outside: "sackCoarse", inside: "sackCoarse", thick: 0.007, rows: [0, 27], part: "standing", size: [2, LONG], seed: 5 });
}

/** The bottom of an open sack's inside is its own cloth, so its rows start at the middle: that edge is shut. */
const manSack = (): Drawn[] => [...packet("sackCoarse", "empty", 0.36, 0.27, 4, 0.027, 4), ...openSack(), ...fullSack(), ...lyingSack()];

const alone = (all: readonly string[], shown: readonly string[], poses: Record<string, { at: V3 }> = {}) =>
  Object.fromEntries(all.flatMap((p): [string, { hidden: true } | { at: V3 }][] => (shown.includes(p) ? (poses[p] ? [[p, poses[p]!]] : []) : [[p, { hidden: true }]])));

const SACK = ["empty", "standing", "full", "lying"];

// The rope. Its hanging parts are made with their top at 6 m, and lowered to their fixing at 0.

const HEMP = 0.0175;
const DROP = 6;

function coil(): Drawn[] {
  const points: V3[] = [];
  const laps = 6;
  for (let i = 0; i <= laps * 12; i++) {
    const lap = i / 12;
    const a = lap * Math.PI * 2 + 0.4;
    // Two laps lie beside each other, and the next two on them.
    const outer = Math.floor(lap) % 2 === 0;
    const r = (outer ? 0.148 : 0.115) + 0.012 * (smooth(Math.cos(a) * 2, Math.sin(a) * 2, Math.floor(lap) * 3) - 0.5);
    const y = HEMP + Math.floor(lap / 2) * 0.031 + (lap % 2 > 1.92 ? 0.02 : 0) + 0.008 * smooth(lap * 5, 2, 1);
    points.push([Math.cos(a) * r, y, Math.sin(a) * r * 0.95]);
  }
  // Its end is taken round the laps to hold them, and tucked.
  const a = 1.15;
  const wrap = Array.from({ length: 23 }, (_, i): V3 => {
    const b = (i / 22) * Math.PI * 6 - 0.6;
    const [r, turn] = [0.132 + Math.cos(b) * 0.056, a + (i / 22 - 0.5) * 0.52];
    return [Math.cos(turn) * r, Math.max(HEMP * 0.8, 0.05 + Math.sin(b) * 0.066), Math.sin(turn) * r * 0.95];
  });
  const last = wrap[wrap.length - 1]!;
  return [
    { surface: "rope", part: "coil", geometry: laidRope(points, HEMP, { steps: 6 }) },
    { surface: "rope", part: "coil", geometry: laidRope([...wrap, [last[0] + 0.045, HEMP + 0.012, last[2] + 0.03], [last[0] + 0.1, HEMP, last[2] + 0.015]], HEMP * 0.92, { steps: 6 }) },
  ];
}

function hangs(): Drawn[] {
  const drawn = (part: string, points: readonly V3[], r = HEMP, pitch = 0.1): Drawn => ({ surface: "rope", part, geometry: laidRope(points, r, { pitch, steps: 6 }) });
  // A wide loop for both feet, nearly flat where they stand, and made fast with one round knot.
  const knot = 0.42;
  const loop: V3[] = [[0, knot + 0.02, 0], [0.03, knot - 0.03, 0.004], [0.11, knot - 0.17, 0], [0.19, 0.12, 0.004], [0.212, 0.045, 0.004], [0.17, HEMP + 0.004, 0.002], [0, HEMP, 0], [-0.17, HEMP + 0.004, -0.002], [-0.212, 0.045, -0.004], [-0.19, 0.12, -0.004], [-0.11, knot - 0.17, 0], [-0.03, knot - 0.03, -0.004], [-0.012, knot + 0.02, 0.012]];
  const tuck: V3[] = [[-0.012, knot + 0.02, 0.012], [0.028, knot + 0.045, 0.03], [0.045, knot + 0.012, 0], [0.018, knot - 0.018, -0.035], [-0.03, knot + 0.005, -0.03], [-0.045, knot + 0.035, 0.004], [-0.02, knot + 0.03, 0.036], [0.03, knot, 0.036], [0.075, knot - 0.03, 0.03], [0.1, knot - 0.085, 0.026]];
  return [
    drawn("upper", [[0, DROP, 0], [0, DROP - 1, 0], [0, DROP - 2, 0], [0, DROP / 2, 0]]),
    drawn("lower", [[0, DROP / 2, 0], [0, 2, 0], [0, 1.2, 0], [0, knot, 0]]),
    drawn("lower", loop),
    drawn("lower", tuck),
  ];
}

const ROPE = ["coil", "upper", "lower"];

// The chaff basket: woven round upright ribs, with a round bottom, as a potato basket is.

const BASKET = { wide: 0.3, deep: 0.205, tall: 0.29 };
const RIBS = 24;

/** Its side: how far out it is, as a share of its rim, and how high, for a share of the way up from the middle of its bottom. */
const side = (t: number): V2 => [Math.sin(Math.min(1, t * 1.02) * Math.PI * 0.5) ** 0.72, BASKET.tall * (1 - Math.cos(t * Math.PI * 0.5)) ** 0.92 + 0.012];

const basketAt = (t: number, a: number, out = 0): V3 => {
  const [r, y] = side(t);
  // It has been carried full for years, and its rim is no longer true.
  const wander = 1 + 0.03 * (smooth(Math.cos(a) * 1.5 + 4, Math.sin(a) * 1.5, t * 2) - 0.5);
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const slope = 0.35 + 0.65 * t;
  return [c * (BASKET.wide * r * wander + out * slope), y + 0.014 * (smooth(c * 1.2, s * 1.2, 9) - 0.5) * t * 2 - out * (1 - t) * 0.8 + (out > 0 ? 0 : 0), s * (BASKET.deep * r * wander + out * slope)];
};

/** Turns a splint's grain to run along it, round the basket, and gives each its own shade. */
function roundGrain(g: BufferGeometry, k: number): BufferGeometry {
  const [at, grain] = [g.getAttribute("position"), g.getAttribute("grain") as BufferAttribute];
  const shade = 0.8 + 0.42 * smooth(k * 3.7, 1, 2);
  for (let i = 0; i < at.count; i++) grain.setXYZW(i, at.getY(i) + k * 2.3, Math.atan2(at.getZ(i) * 1.4, at.getX(i)) * 0.3, k, shade);
  return g;
}

function basket(): Drawn[] {
  const out: Drawn[] = [];
  const rows = 12;
  const around = RIBS * 2;
  for (let k = 0; k < rows; k++) {
    const t0 = 0.14 + ((k + 0.5) / rows) * 0.86;
    const high = (0.86 / rows) * 1.04;
    // Each splint goes in front of one rib and behind the next, the one above it the other way about.
    out.push({
      surface: "splint",
      geometry: roundGrain(sheet(around, 3, (u, v) => {
        const i = Math.round(u * around);
        const weave = Math.cos((i / 2 + k) * Math.PI) * 0.0095;
        const narrow = 1 - 0.1 * smooth(i * 0.6, k * 2, 3);
        // Its back is round, and its two edges go in under those above and below.
        return basketAt(Math.min(1, t0 + (v - 0.5) * high * narrow), (i / around) * Math.PI * 2, weave + [-0.012, 0.0045, 0.0045, -0.012][Math.round(v * 3)]!);
      }), k),
    });
  }
  // Its inside, close behind the splints, so that no light comes through.
  out.push({ surface: "splint", geometry: roundGrain(sheet(around, 9, (u, v) => basketAt(0.0005 + v * 0.9995, u * Math.PI * 2, -0.016), { flip: true }), 0) });
  out.push({ surface: "splint", geometry: sheet(around, 2, (u, v) => basketAt(0.0005 + v * 0.17, u * Math.PI * 2, 0)) });
  for (let i = 0; i < RIBS; i++) {
    const a = (i / RIBS) * Math.PI * 2;
    out.push({ surface: "splint", geometry: bent([0.12, 0.4, 0.7, 1].map((t) => basketAt(t, a, -0.0055)), 0.0066, 4, 5) });
    // The same rib from inside.
    out.push({ surface: "splint", geometry: bent([0.12, 0.4, 0.7, 1].map((t) => basketAt(t, a, -0.0125)), 0.006, 3, 5) });
  }
  const rim = Array.from({ length: 28 }, (_, i) => basketAt(1, (i / 28) * Math.PI * 2, 0)).map(([x, y, z]): V3 => [x, y + 0.004, z]);
  out.push({ surface: "splint", geometry: laidRope(rim, 0.0185, { closed: true, pitch: 0.075, steps: 5, deep: 0.25 }) });
  // A bow at each end for a hand, let down into the weave.
  for (const s of [1, -1] as const) {
    const foot = (z: number, down: number): V3 => {
      const a = Math.atan2(z / BASKET.deep, s * Math.sqrt(1 - (z / BASKET.deep) ** 2));
      const [x, y, q] = basketAt(1 - down, a, 0.014);
      return [x, y, q];
    };
    const [z0, z1] = [-0.1, 0.06];
    const top = BASKET.tall + 0.085;
    const x = s * (BASKET.wide - 0.025);
    out.push({ surface: "woodVessel", geometry: bent([foot(z0, 0.28), foot(z0, 0.04), [x, top - 0.03, z0 + 0.018], [x - s * 0.008, top, (z0 + z1) / 2], [x, top - 0.03, z1 - 0.018], foot(z1, 0.04), foot(z1, 0.28)], 0.0125, 7, 20) });
  }
  return out;
}

function chaff(): Drawn[] {
  const heap = sheet(30, 18, (u, v) => {
    const a = u * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r = 0.004 + v * 0.951;
    const y = BASKET.tall - 0.035 + 0.1 * (1 - r ** 1.7) + 0.028 * (smooth(c * r * 3.5 + 2, s * r * 3.5, 1) - 0.5) + 0.016 * (smooth(c * r * 11, s * r * 11, 4) - 0.5);
    return [c * r * BASKET.wide * 0.97 - 0.02 * (1 - r), y, s * r * BASKET.deep * 0.97];
  }, { flip: true });
  const bits = Array.from({ length: 150 }, (_, i): Drawn => {
    const [a, r] = [i * 2.39996, Math.sqrt((i + 0.5) / 150) * 0.93];
    const turn = i * 1.7;
    const y = BASKET.tall - 0.03 + 0.1 * (1 - r ** 1.7);
    const at: V3 = [Math.cos(a) * r * BASKET.wide, y, Math.sin(a) * r * BASKET.deep];
    const long = 0.018 + 0.022 * smooth(i * 3.1, 2, 5);
    const [dx, dz] = [Math.cos(turn) * long, Math.sin(turn) * long];
    const lift = 0.018 * smooth(i * 1.3, 7, 2);
    return { surface: "reed", part: "chaff", geometry: sheet(1, 1, (u, v): V3 => [at[0] + dx * (v - 0.3) - dz * 0.09 * (u - 0.5), at[1] + 0.004 + lift * v, at[2] + dz * (v - 0.3) + dx * 0.09 * (u - 0.5)]) };
  });
  return [{ surface: "chaff", part: "chaff", geometry: heap }, ...bits];
}

const viljakott = { title: "viljakott (ERM A 633:100)", maker: "maker not stated", year: "about 1896–1897", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/499538", licence: "public domain" };

const things: MadeThing[] = [
  {
    id: "man-sack",
    name: "Sack big enough for a man",
    category: "prop",
    settings: ["house", "yard", "road", "forest"],
    carry: true,
    hands: { l: [0.15, 0.012, 0.02], r: [-0.15, 0.012, 0.02] },
    draw: manSack,
    states: {
      empty: { label: "Folded", parts: alone(SACK, ["empty"]) },
      standing: { label: "Standing open", parts: alone(SACK, ["standing"]) },
      full: { label: "A man in it, tied", parts: alone(SACK, ["full"]) },
      lying: { label: "A man in it, on its side", parts: alone(SACK, ["lying"]) },
    },
    body: [
      { at: [0, 0.055, 0], size: [0.36, 0.11, 0.28], in: ["empty"] },
      { at: [0, 0.48, 0], size: [0.66, 1, 0.58], in: ["standing"] },
      { at: [0, 0.6, 0], size: [0.64, 1.2, 0.6], in: ["full"] },
      { at: [-0.05, 0.27, 0], size: [1.15, 0.54, 0.58], in: ["lying"] },
    ],
    references: [
      { ...viljakott, took: "The coarse brown cloth, the plain tube with its bottom sewn shut, and the raw edge at the mouth" },
      { title: "Telgedel kootud takune viljakott (ERM Fk 3010:38)", maker: "Nele Tammeaid", year: "2012", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/3162304", licence: "CC BY 4.0", took: "How a sack of tow hangs and folds, and its size beside a door" },
    ],
    changed: "Larger than the grain sack, which is 143 cm by 70 cm, and without its letters and patches.",
    guessed: "How a man crouches in it, how it is tied, and how it stands open.",
  },
  {
    id: "rope",
    name: "Rope",
    category: "prop",
    settings: ["house", "yard", "forest", "underworld"],
    carry: true,
    draw: () => [...coil(), ...hangs()],
    states: {
      coil: { label: "Coiled", parts: alone(ROPE, ["coil"]) },
      hanging: { label: "Hanging 6 m down", parts: alone(ROPE, ["upper", "lower"], { upper: { at: [0, -DROP, 0] }, lower: { at: [0, -DROP, 0] } }) },
      "taut-half": { label: "Drawn half way up", seconds: 3, parts: alone(ROPE, ["lower"], { lower: { at: [0, -DROP / 2, 0] } }) },
    },
    body: [
      { at: [0, 0.055, 0], size: [0.34, 0.11, 0.33], in: ["coil"] },
      { at: [0, -DROP / 2, 0], size: [0.08, DROP, 0.08], in: ["hanging"] },
      { at: [0, -DROP / 4, 0], size: [0.08, DROP / 2, 0.08], in: ["taut-half"] },
    ],
    references: [
      { title: "köis (ERM A 562:169)", maker: "maker not stated", year: "undated", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/468335", licence: "public domain", took: "The thick strands and how steeply they wind, the loose coil, and an end taken round it" },
    ],
    changed: "Hemp instead of bast, and three strands. Its frayed ends are left out.",
    guessed: "The loop to stand in, and how it is bound.",
  },
  {
    id: "chaff-basket",
    name: "Chaff basket",
    category: "prop",
    settings: ["house", "yard", "field"],
    carry: true,
    hands: { l: [0.262, 0.372, -0.02], r: [-0.262, 0.372, -0.02] },
    draw: () => [...basket(), ...chaff()],
    states: {
      empty: { label: "Empty", parts: { chaff: { hidden: true } } },
      full: { label: "Full of chaff" },
    },
    body: [{ at: [0, 0.19, 0], size: [0.64, 0.38, 0.45] }],
    references: [
      { title: "Aganakorv (AT _ 261 E 6:3)", maker: "maker not stated", year: "undated", collection: "A.H. Tammsaare Muuseum Vargamäel", url: "https://www.muis.ee/museaalview/3425236", licence: "public domain", took: "The oval, the round bottom, the splints woven round upright ribs, and the thick bound rim" },
    ],
    changed: "Two thirds of its size, which is 91 cm by 67 cm and 43 cm high, and more even.",
    guessed: "The two bow handles.",
  },
];

export default things;
