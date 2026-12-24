// A small lake steamer of the 1930s, low, long and plain, as they ran on a wide lake and the river to
// it, and one of its cabins by itself, open towards the camera. The steamer's bow points to +x, and
// y 0 is the water it floats on.

import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { hash3 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { bent, box as block, cut, hewn, merged, own, put, ring, rod, smooth, turned, type Drawn, type V2, type V3 } from "../kit";
import { moved, toned } from "../logs";

/** A box of a body between two corners. */
const box = (xa: number, xb: number, ya: number, yb: number, za: number, zb: number, more: Partial<BodyBox> = {}): BodyBox => ({
  at: [(xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2],
  size: [xb - xa, yb - ya, zb - za],
  ...more,
});
const clamp = (t: number) => Math.min(1, Math.max(0, t));

// ---- The hull.

/** Half its length and half its breadth, the deck's height, and how deep it is drawn. */
const HALF = 10;
const BEAM = 2.25;
const DECK = 1;
const KEEL = -0.34;
/** The way in on the front side, where the bulwark and the rail are left out. */
const WAY_IN: V2 = [3.75, 4.8];

/** Where the ship's side is at a height, for a share `t` of the way from the stern to the bow: along it, and how far out. The stern is round and hangs over the water, and the bow is nearly upright. */
function side(t: number, y: number): V2 {
  const up = clamp((y - KEEL) / (DECK - KEEL));
  const stern = -HALF + 1.7 * (1 - up) ** 1.6;
  const stem = HALF - 0.5 * (1 - up) + 0.12 * Math.max(0, y - DECK);
  const a = clamp(t / 0.2);
  const c = clamp((1 - t) / 0.46);
  const full = (1 - (1 - a) ** 2.2) ** 0.5 * (1 - (1 - c) ** (2 + 0.5 * up));
  return [stern + (stem - stern) * t, BEAM * (0.84 + 0.16 * up ** 0.7) * Math.max(t < 0.5 ? 0 : 0.012, full)];
}
/** The share of the way at which the side is `x` along, at the deck's height. */
const share = (x: number): number => (x + HALF) / (2 * HALF);
/** How high the bulwark stands at a share of the way: low amidships, a little higher astern, and rising to the bow. */
const edge = (t: number): number => DECK + 0.2 + 0.12 * clamp((0.2 - t) / 0.2) ** 2 + 0.72 * clamp((t - 0.5) / 0.5) ** 2;

/** Shares of the way, closer together where the hull turns. */
const STATIONS = Array.from({ length: 61 }, (_, i) => {
  const u = i / 60;
  return u < 0.25 ? 0.2 * (1 - Math.cos((u / 0.25) * (Math.PI / 2))) : 0.2 + 0.8 * ((u - 0.25) / 0.75) ** 0.92;
});

/** A strip of faces between rows of points, with its grain along x. `turn` turns its faces round. */
function strip(rows: readonly (readonly V3[])[], turn: boolean, tone: (p: V3) => number = () => 1): BufferGeometry {
  const points: number[] = [];
  const grain: number[] = [];
  const faces: number[] = [];
  const w = rows[0]!.length;
  for (const row of rows) for (const p of row) {
    points.push(...p);
    grain.push(p[1] * 1.3 + (p[2] > 0 ? 3 : 11), p[0], p[2] * 0.2, tone(p));
  }
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < w; i++) {
    const [a, b, c, d] = [j * w + i, j * w + i + 1, (j + 1) * w + i, (j + 1) * w + i + 1];
    if (turn) faces.push(a, c, b, b, c, d);
    else faces.push(a, b, c, b, d, c);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setAttribute("grain", new BufferAttribute(new Float32Array(grain), 4));
  g.setIndex(faces);
  return own(g);
}

/** A bar of oblong section laid along a line of points, `out` thick sideways and `up` high: a moulding, a rail's cap. */
function bar(line: readonly V3[], out: number, up: number, tone = 1): BufferGeometry {
  const rows: V3[][] = [[], [], [], [], []];
  const [way, wide] = [new Vector3(), new Vector3()];
  line.forEach((p, i) => {
    const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    way.set(b[0] - a[0], 0, b[2] - a[2]).normalize();
    wide.set(way.z, 0, -way.x);
    ([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]] as const).forEach(([s, u], k) => rows[k]!.push([p[0] + (wide.x * s * out) / 2, p[1] + (u * up) / 2, p[2] + (wide.z * s * out) / 2]));
  });
  // Each face by itself, so that its corners stay sharp.
  const sides = [0, 1, 2, 3].map((k) => strip([rows[k]!, rows[k + 1]!], true, () => tone));
  const caps = ([[0, -1], [line.length - 1, 1]] as const).map(([i, end]) => strip([[rows[0]![i]!, rows[1]![i]!], [rows[3]![i]!, rows[2]![i]!]], end < 0, () => tone));
  return merged([...sides, ...caps]);
}

/** The line of the ship's side at a height over the water that can change along it, `out` metres outside, on the front side (1) or the back (-1). */
function line(z: 1 | -1, y: (t: number) => number, out = 0, from = 0, to = 1): V3[] {
  const ts = [from, ...STATIONS.filter((t) => t > from + 0.002 && t < to - 0.002), to];
  return ts.map((t): V3 => {
    const h = y(t);
    const [x, b] = side(t, h);
    const [x1, b1] = side(Math.min(1, t + 0.004), h);
    const [x0, b0] = side(Math.max(0, t - 0.004), h);
    const [dx, db] = [x1 - x0, b1 - b0];
    const d = Math.hypot(dx, db) || 1;
    return [x - (db / d) * out, h, z * Math.max(0, b + (dx / d) * out)];
  });
}
/** Where the bulwark is on a side: all along it, but for the way in on the front. */
const spans = (z: 1 | -1): readonly V2[] => (z === 1 ? [[0, share(WAY_IN[0])], [share(WAY_IN[1]), 1]] : [[0, 1]]);

function hull(out: Drawn[]): void {
  const wet = ([, y]: V3) => 0.9 - 0.32 * clamp((0.32 - y) / 0.4);
  for (const z of [1, -1] as const) {
    // The side up to the deck, and the bulwark over it with its inner face.
    const heights = [KEEL, -0.12, 0.08, 0.28, 0.48, 0.68, 0.85, DECK];
    out.push({ surface: "paintDark", geometry: strip(heights.map((y) => line(z, () => y)), z < 0, wet) });
    for (const [a, b] of spans(z)) {
      const steps = [0, 0.5, 1].map((k) => line(z, (t) => DECK + (edge(t) - DECK) * k, 0, a, b));
      out.push({ surface: "paintDark", geometry: strip(steps, z < 0, wet) });
      const inner = [0, 1].map((k) => line(z, (t) => DECK + (edge(t) - DECK) * k, -0.06, a, b));
      out.push({ surface: "paintWhite", geometry: strip(inner, z > 0, () => 0.62) });
      out.push({ surface: "woodDark", geometry: bar(line(z, (t) => edge(t) + 0.02, -0.03, a, b), 0.15, 0.05, 1.25) });
    }
    // The white stripe, which follows the deck and rises with the bow, and a rubbing strake under it.
    out.push({ surface: "paintWhite", geometry: bar(line(z, (t) => DECK - 0.1 + 0.55 * (edge(t) - DECK - 0.2), 0.012), 0.05, 0.11, 0.95) });
    out.push({ surface: "paintDark", geometry: bar(line(z, (t) => 0.5 + 0.35 * (edge(t) - DECK - 0.2), 0.02, 0, 0.97), 0.07, 0.075, 1.15) });
  }
  // The bottom, never seen, but closed.
  out.push({ surface: "paintDark", geometry: strip([line(1, () => KEEL), line(-1, () => KEEL)], true, () => 0.5) });
  // The stem: one upright timber where the sides meet.
  const stem = [KEEL + 0.05, 0.2, 0.6, DECK, 1.4, edge(1) + 0.06].map((y): V3 => [side(1, y)[0] - 0.01, y, 0]);
  out.push({ surface: "paintDark", geometry: bent(stem, 0.055, 8, 14) });

  // Small round windows low in the side, with iron rims: the crew's fore, and the engine's aft.
  for (const z of [1, -1] as const) for (const x of [-6.2, -4.9, 5.35, 6.25, 7.1]) {
    const t = share(x);
    const y = 0.72 + 0.25 * (edge(t) - DECK - 0.2);
    const [[xa, , za], [xb, , zb]] = [line(z, () => y, 0.03, t - 0.01, 1)[0]!, line(z, () => y, 0.03, t + 0.01, 1)[0]!];
    const face = Math.atan2(-(zb - za), xb - xa) + (z < 0 ? Math.PI : 0);
    const at: V3 = [(xa + xb) / 2, y, (za + zb) / 2];
    out.push(...moved([
      { surface: "paneDark", geometry: put(turned([[0.125, -0.03], [0.12, 0.01], [0.001, 0.012]], 16), [0, 0, 0], [Math.PI / 2, 0, 0]) },
      { surface: "paintWhite", geometry: toned(put(ring(0.135, 0.026, 6, 18), [0, 0, 0.008], [Math.PI / 2, 0, 0]), 0.9) },
    ], at, [0, face, 0]));
  }
}

/** Half the breadth of the deck at `x`, inside the bulwark. */
const breadth = (x: number): number => {
  let [low, high] = [0, 1];
  for (let i = 0; i < 22; i++) {
    const t = (low + high) / 2;
    if (side(t, DECK)[0] < x) low = t;
    else high = t;
  }
  return Math.max(0, side(low, DECK)[1] - 0.06);
};

function deck(out: Drawn[]): void {
  // Pitch between the planks, and the planks, each as long as the ship is broad there, with a wide one round the edge.
  out.push({ surface: "woodTarred", geometry: strip([line(1, () => DECK - 0.022, -0.02), line(-1, () => DECK - 0.022, -0.02)], false, () => 0.8) });
  const planks: BufferGeometry[] = [];
  const each = 0.155;
  for (let i = -14; i <= 14; i++) {
    const z = i * each;
    const far = Math.abs(z) + each / 2;
    const xs = Array.from({ length: 201 }, (_, k) => -HALF + (k * 2 * HALF) / 200).filter((x) => breadth(x) > far + 0.06);
    if (xs.length < 4) continue;
    const [a, b] = [xs[0]!, xs[xs.length - 1]!];
    // In lengths of about five metres, their joints out of line.
    for (let x = a, k = 0; x < b - 0.05; k++) {
      const e = Math.min(b, x + 3.2 + 2.6 * hash3(i, k, 2));
      const end = b - e < 1 ? b : e;
      planks.push(toned(put(block(end - x - 0.008, 0.04, each - 0.014), [(x + end) / 2, DECK - 0.02 + 0.003 * hash3(i, k, 3), z]), 0.86 + 0.17 * hash3(i, k, 4)));
      x = end;
    }
  }
  out.push({ surface: "woodGrey", geometry: merged(planks) });
  for (const z of [1, -1] as const) out.push({ surface: "woodGrey", geometry: bar(line(z, () => DECK - 0.012, -0.18, 0, 0.985), 0.27, 0.035, 0.82) });

  // The rail: iron stanchions out of the bulwark, two rods, and a wooden rail on top.
  const top = (t: number) => Math.max(DECK + 0.95, edge(t) + 0.32);
  for (const z of [1, -1] as const) for (const [a, b] of spans(z)) {
    const [from, to] = [a, Math.min(b, 0.955)];
    const n = Math.round((to - from) * 15);
    const foot = line(z, edge, -0.03, from, to);
    const posts = Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
    const iron = posts.map((t) => {
      const [x, , w] = line(z, edge, -0.03, t, 1)[0]!;
      return rod([x, edge(t) - 0.02, w], [x, top(t), w], 0.02, 0.02, 6);
    });
    for (const k of [0.36, 0.7]) iron.push(bent(foot.map(([x, , w]): V3 => [x, edge(share(x)) + (top(share(x)) - edge(share(x))) * k, w]), 0.013, 5, foot.length * 2));
    out.push({ surface: "paintWhite", geometry: toned(merged(iron), 0.85) });
    out.push({ surface: "woodDark", geometry: bar(foot.map(([x, , w]): V3 => [x, top(share(x)) + 0.015, w]), 0.07, 0.045, 1.2) });
  }

  // Bollards, a hatch before the mast, the winch for the anchor, and the anchor hung at the bow.
  for (const [x, z] of [[7.3, 0.62], [7.3, -0.62], [-8.5, 1.05], [-8.5, -1.05]] as const) {
    for (const d of [-0.13, 0.13]) out.push({ surface: "iron", geometry: put(turned([[0.075, 0], [0.065, 0.05], [0.055, 0.26], [0.085, 0.3], [0.08, 0.35], [0.001, 0.37]], 12), [x + d, DECK, z]) });
    out.push({ surface: "iron", geometry: put(hewn(0.46, 0.04, 0.2, 0.01, 0), [x, DECK + 0.015, z]) });
  }
  out.push({ surface: "woodDark", geometry: put(hewn(1.05, 0.26, 1.1, 0.02, 0.003), [5.85, DECK + 0.13, 0]) });
  out.push({ surface: "paintDark", geometry: put(hewn(1.13, 0.05, 1.18, 0.014, 0.003), [5.85, DECK + 0.28, 0]) });
  out.push({ surface: "iron", geometry: merged([rod([7.9, DECK + 0.32, -0.36], [7.9, DECK + 0.32, 0.36], 0.09, 0.09, 12), rod([7.9, DECK + 0.32, -0.46], [7.9, DECK + 0.32, 0.46], 0.03, 0.03, 8), ...[-0.33, 0.33].flatMap((z) => [put(hewn(0.1, 0.42, 0.05, 0.01, 0), [7.9, DECK + 0.2, z]), put(ring(0.16, 0.03, 6, 16), [7.9, DECK + 0.32, z * 1.2], [Math.PI / 2, 0, 0])])]) });
  const [ax, , az] = line(1, () => 1.2, 0.05, share(8.25), 1)[0]!;
  out.push({ surface: "iron", geometry: moveAll([rod([0, 0.52, 0], [0, -0.3, 0], 0.035, 0.045, 8), bent([[-0.3, -0.08, 0.02], [-0.2, -0.27, 0.01], [0, -0.33, 0], [0.2, -0.27, 0.01], [0.3, -0.08, 0.02]], (t) => 0.026 + 0.02 * Math.sin(t * Math.PI), 7, 14), rod([-0.24, 0.42, 0], [0.24, 0.42, 0], 0.025, 0.025, 7), put(ring(0.06, 0.016, 6, 12), [0, 0.58, 0], [Math.PI / 2, 0, 0])], [ax, 1.0, az], [0.22, 0.42, 0]) });
}

const moveAll = (parts: BufferGeometry[], at: V3, turn: V3): BufferGeometry => put(merged(parts), at, turn);

// ---- What stands on the deck.

/** The deckhouse: its ends, half its breadth and the top of its walls. Its floor lies below the deck, so it is low. */
const HOUSE = { from: -7.3, to: 3.1, half: 1.38, high: 2.62 } as const;
/** Its windows: their middles, how wide and high, and the one that opens. */
const WINDOWS = [-6.45, -5.15, -3.85, -2.55, 0.15, 1.25, 2.35] as const;
const PANE = { wide: 0.68, low: 1.52, high: 2.2 } as const;
const OPENS = 2;
/** The wheelhouse on its fore end. */
const WHEEL = { from: 1.05, to: 2.75, half: 0.86, high: 4.28 } as const;
const FUNNEL = { x: -1.25, r: 0.33, high: 5.15 } as const;
const MAST = { x: 4.35, high: 7.7 } as const;

/** A window's sash, square, its lower left corner at the origin and facing +z: a frame of varnished wood round one pane. */
function sash(wide: number, high: number): Drawn[] {
  const b = 0.065;
  return [
    { surface: "woodDark", geometry: merged([put(hewn(b, high, 0.045, 0.008, 0.001), [b / 2, high / 2, 0]), put(hewn(b, high, 0.045, 0.008, 0.001), [wide - b / 2, high / 2, 0]), put(hewn(wide - 2 * b + 0.01, b, 0.045, 0.008, 0.001), [wide / 2, b / 2, 0]), put(hewn(wide - 2 * b + 0.01, b, 0.045, 0.008, 0.001), [wide / 2, high - b / 2, 0])]) },
    { surface: "paneDark", geometry: put(block(wide - 2 * b + 0.01, high - 2 * b + 0.01, 0.012), [wide / 2, high / 2, 0]) },
  ];
}

const square = (x0: number, x1: number, y0: number, y1: number): V2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** A wall of painted boards that faces +z, with holes, and thin laths over the boards' joints where no hole is. */
function boarded(x0: number, x1: number, y0: number, y1: number, holes: readonly (readonly [number, number, number, number])[], tone: number): Drawn[] {
  const out: BufferGeometry[] = [toned(cut(square(x0, x1, y0, y1), 0.06, holes.map((h) => square(...h).reverse())), (_x, y) => tone * (0.84 + 0.16 * clamp((y - y0) / 0.7)))];
  const n = Math.round((x1 - x0) / 0.36);
  for (let i = 0; i <= n; i++) {
    const x = Math.min(x1 - 0.025, Math.max(x0 + 0.025, x0 + ((x1 - x0) * i) / n));
    const over = holes.find(([a, b]) => x > a - 0.09 && x < b + 0.09);
    for (const [a, b] of over ? [[y0, over[2] - 0.05], [over[3] + 0.05, y1]] : [[y0, y1]]) if (b! - a! > 0.05) out.push(toned(put(block(0.045, b! - a!, 0.02), [x, (a! + b!) / 2, 0.038]), tone * 0.93));
  }
  return [{ surface: "paintWhite", geometry: merged(out) }];
}

/** A flat roof of painted boards, a little higher along its middle, with a thick edge. */
function lid(x0: number, x1: number, half: number, y: number): Drawn[] {
  const n = 9;
  const arch = (z: number) => y + 0.1 * (1 - (z / half) ** 2);
  const boards = Array.from({ length: n }, (_, i) => {
    const [a, b] = [-half + (2 * half * i) / n, -half + (2 * half * (i + 1)) / n];
    return toned(put(block(x1 - x0, 0.045, Math.hypot(b - a, arch(b) - arch(a)) - 0.008), [(x0 + x1) / 2, (arch(a) + arch(b)) / 2, (a + b) / 2], [-Math.atan2(arch(b) - arch(a), b - a), 0, 0]), 1.05 + 0.18 * hash3(i, y, 2));
  });
  const under = cut([...Array.from({ length: 13 }, (_, i): V2 => [half - 0.03 - ((2 * half - 0.06) * i) / 12, arch(half - 0.03 - ((2 * half - 0.06) * i) / 12) - 0.015]), [-half + 0.03, y - 0.09], [half - 0.03, y - 0.09]], x1 - x0 - 0.04);
  return [{ surface: "paintDark", geometry: merged(boards) }, { surface: "paintWhite", geometry: toned(put(under, [(x0 + x1) / 2, 0, 0], [0, -Math.PI / 2, 0]), 0.8) }];
}

/** A ventilator: a pipe that ends in a wide mouth, turned towards the bow. */
function cowl(at: V3, high: number, turn: number): Drawn[] {
  const pipe = bent([[0, 0, 0], [0, high * 0.45, 0], [0, high * 0.78, 0], [0.05, high * 0.95, 0], [0.2, high, 0]], (t) => 0.095 + 0.1 * clamp((t - 0.55) / 0.45) ** 1.4, 12, 22);
  const lean: V3 = [0, 0, -Math.PI / 2 + 0.28];
  const mouth = put(turned([[0.17, -0.13], [0.21, -0.03], [0.215, 0.065], [0.18, 0.05]], 16), [0.3, high + 0.03, 0], lean);
  const inside = put(turned([[0.185, 0], [0.185, 0.05], [0.001, 0.045]], 16), [0.3, high + 0.03, 0], lean);
  return moved([{ surface: "paintWhite", geometry: toned(pipe, 0.9) }, { surface: "paintRed", geometry: toned(mouth, 0.55) }, { surface: "dark", geometry: inside }], at, [0, turn, 0]);
}

/** A ring to throw to somebody in the water, hung on a wall that faces +z. */
const buoy = (at: V3, turn = 0): Drawn[] =>
  moved([{ surface: "linenWhite", geometry: put(ring(0.27, 0.062, 8, 26), [0, 0, 0], [Math.PI / 2, 0, 0]) }, { surface: "rope", geometry: merged([0, 1, 2, 3].map((k) => put(ring(0.075, 0.012, 5, 12), [0.27 * Math.cos((k + 0.5) * (Math.PI / 2)), 0.27 * Math.sin((k + 0.5) * (Math.PI / 2)), 0], [0, 0, (k + 0.5) * (Math.PI / 2)]))) }], at, [0, turn, 0]);

function upper(out: Drawn[]): void {
  const { from, to, half, high } = HOUSE;
  // The long sides with their windows. All but one are shut for good.
  const holes = WINDOWS.map((x) => [x - PANE.wide / 2, x + PANE.wide / 2, PANE.low, PANE.high] as const);
  for (const z of [1, -1] as const) {
    const wall = [...boarded(from, to, DECK - 0.02, high, holes.map(([a, b, c, d]) => [a - 0.03, b + 0.03, c - 0.03, d + 0.03] as const), 0.92)];
    // A dark board along the foot, where the deck is washed, and one frame round each window.
    wall.push({ surface: "paintDark", geometry: toned(put(block(to - from + 0.02, 0.2, 0.06), [(from + to) / 2, DECK + 0.09, 0.05]), 1.1) });
    holes.forEach(([a, b, c, d], i) => {
      const f = 0.06;
      wall.push({ surface: "woodDark", geometry: toned(merged([put(block(b - a + 2 * f, f, 0.11), [(a + b) / 2, d + f / 2, 0.015]), put(block(b - a + 2 * f + 0.06, f, 0.13), [(a + b) / 2, c - f / 2, 0.025]), put(block(f, d - c, 0.11), [a - f / 2, (c + d) / 2, 0.015]), put(block(f, d - c, 0.11), [b + f / 2, (c + d) / 2, 0.015])]), 0.85) });
      wall.push(...moved(sash(PANE.wide, PANE.high - PANE.low), [a, c, 0], [0, 0, 0], z === 1 && i === OPENS ? "window" : undefined));
    });
    out.push(...(z === 1 ? moved(wall, [0, 0, half - 0.03]) : moved(wall.map((d) => ({ ...d, geometry: d.geometry })), [from + to, 0, -half + 0.03], [0, Math.PI, 0])));
  }
  // Behind the window that opens: the dark of a cabin, with its nearer walls to be seen.
  const [a, b] = [WINDOWS[OPENS] - 0.55, WINDOWS[OPENS] + 0.55];
  out.push({ surface: "dark", geometry: merged([put(block(b - a, 1.2, 0.04), [(a + b) / 2, 1.85, half - 1.1]), put(block(0.04, 1.2, 1.02), [a, 1.85, half - 0.58]), put(block(0.04, 1.2, 1.02), [b, 1.85, half - 0.58]), put(block(b - a, 0.04, 1.02), [(a + b) / 2, 1.27, half - 0.58]), put(block(b - a, 0.04, 1.02), [(a + b) / 2, 2.43, half - 0.58])]) });

  // Its ends: the fore one has a door down into it, and the after one a bench against it.
  for (const [x, turn] of [[to - 0.03, Math.PI / 2], [from + 0.03, -Math.PI / 2]] as const) {
    const end = [...boarded(-half, half, DECK - 0.02, high, [], 0.9)];
    if (x > 0) {
      end.push({ surface: "varnish", geometry: toned(put(hewn(0.78, 1.42, 0.05, 0.012, 0.002), [-0.42, DECK + 0.8, 0.045]), 0.72) });
      for (const y of [DECK + 0.48, DECK + 1.1]) end.push({ surface: "woodDark", geometry: put(hewn(0.54, 0.44, 0.02, 0.012, 0.001), [-0.42, y, 0.075]) });
      end.push({ surface: "brass", geometry: rod([-0.12, DECK + 0.82, 0.07], [-0.12, DECK + 0.82, 0.13], 0.028, 0.034, 8) });
    }
    out.push(...moved(end, [x, 0, 0], [0, turn, 0]));
  }
  out.push(...lid(from - 0.18, to + 0.22, half + 0.16, high + 0.02));

  // The wheelhouse, with windows all round.
  const w = WHEEL;
  const base = high + 0.06;
  const [mid, long] = [(w.from + w.to) / 2, w.to - w.from];
  for (const [at, turn, wide, n] of [[[mid, 0, w.half], 0, long, 2], [[mid, 0, -w.half], Math.PI, long, 2], [[w.to, 0, 0], Math.PI / 2, 2 * w.half, 3], [[w.from, 0, 0], -Math.PI / 2, 2 * w.half, 1]] as const) {
    const each = Math.min(0.62, wide / n - 0.14);
    const panes = Array.from({ length: n }, (_, i) => {
      const x = -wide / 2 + ((i + 0.5) * wide) / n;
      return [x - each / 2, x + each / 2, base + 0.72, w.high - 0.16] as const;
    });
    const wall = boarded(-wide / 2, wide / 2, base, w.high, panes, 0.95);
    for (const [xa, xb, ya, yb] of panes) wall.push(...moved(sash(xb - xa, yb - ya), [xa, ya, 0.012]));
    out.push(...moved(wall, [at[0], at[1], at[2]], [0, turn, 0]));
  }
  out.push(...lid(w.from - 0.14, w.to + 0.24, w.half + 0.14, w.high + 0.02));

  // The funnel: tall, plain and black, on a base of its own, with a band near its top and a thin steam pipe behind.
  const f = FUNNEL;
  const foot = high + 0.08;
  out.push({ surface: "sheetMetal", geometry: toned(put(turned([[f.r + 0.2, 0], [f.r + 0.2, 0.14], [f.r + 0.06, 0.18], [f.r + 0.015, 0.2]], 22), [f.x, foot, 0]), 0.75) });
  out.push({ surface: "soot", geometry: toned(put(turned([[f.r, 0], [f.r - 0.012, 1.1], [f.r - 0.025, f.high - foot - 0.06], [f.r + 0.02, f.high - foot - 0.05], [f.r + 0.02, f.high - foot], [f.r - 0.05, f.high - foot], [f.r - 0.07, f.high - foot - 0.5], [0.001, f.high - foot - 0.52]], 22), [f.x, foot, 0], [0, 0, 0.035]), 1.35) });
  for (const y of [0.85, 1.75]) out.push({ surface: "soot", geometry: put(ring(f.r - 0.005, 0.018, 6, 24), [f.x - 0.035 * y, foot + y, 0], [0, 0, 0.035]) });
  out.push({ surface: "copperDull", geometry: toned(merged([rod([f.x - f.r - 0.1, foot, 0], [f.x - f.r - 0.19, f.high - 0.3, 0], 0.035, 0.035, 8), rod([f.x - f.r - 0.19, f.high - 0.3, 0], [f.x - f.r - 0.19, f.high - 0.12, 0], 0.055, 0.055, 8)]), 0.6) });
  out.push(...cowl([-2.35, foot - 0.02, 0.62], 1.05, -0.25), ...cowl([-0.25, foot - 0.02, -0.62], 1.15, 0.2));
  // A skylight over the engine, and a box for lines.
  out.push({ surface: "woodDark", geometry: put(cut([[-0.42, 0], [0.42, 0], [0.42, 0.16], [0, 0.36], [-0.42, 0.16]], 1.25, [], 0.01), [-3.85, foot - 0.02, 0], [0, Math.PI / 2, 0]) });
  for (const s of [1, -1]) out.push({ surface: "paneDark", geometry: merged([-0.31, 0.31].map((x) => put(block(0.5, 0.02, 0.33), [-3.85 + x, foot + 0.255, s * 0.215], [s * 0.444, 0, 0]))) });
  out.push({ surface: "woodGrey", geometry: put(hewn(1.15, 0.36, 0.5, 0.02, 0.004), [-6.2, foot + 0.17, -0.3]) });

  // The mast, leaning back a little, with its lantern and the wires that hold it.
  const top: V3 = [MAST.x - 0.35, MAST.high, 0];
  out.push({ surface: "wood", geometry: rod([MAST.x, DECK, 0], top, 0.095, 0.045, 10, 0.003) });
  out.push({ surface: "iron", geometry: put(turned([[0.15, 0], [0.13, 0.1], [0.1, 0.12]], 12), [MAST.x, DECK, 0]) });
  const on = (y: number): V3 => [MAST.x - (0.35 * (y - DECK)) / (MAST.high - DECK), y, 0];
  const bow = line(1, edge, 0, 0.985, 1)[0]!;
  const wires = [[on(7.3), [bow[0], bow[1] + 0.05, 0]], [on(7.1), [WHEEL.from - 0.35, HOUSE.high + 0.12, 1.2]], [on(7.1), [WHEEL.from - 0.35, HOUSE.high + 0.12, -1.2]], [on(6.4), [3.5, edge(share(3.5)), 2.1]], [on(6.4), [3.5, edge(share(3.5)), -2.1]]] as const;
  out.push({ surface: "iron", geometry: merged(wires.map(([a_, b_]) => rod(a_ as V3, b_ as V3, 0.013, 0.013, 5))) });
  const lamp = on(5.5);
  out.push({ surface: "ironWorn", geometry: merged([put(hewn(0.2, 0.05, 0.2, 0.01, 0), [lamp[0] + 0.18, 5.4, 0]), put(turned([[0.09, 0], [0.09, 0.05], [0.03, 0.14], [0.001, 0.15]], 10), [lamp[0] + 0.18, 5.62, 0])]) });
  out.push({ surface: "glass", geometry: put(turned([[0.001, 0], [0.075, 0], [0.075, 0.2], [0.001, 0.2]], 10), [lamp[0] + 0.18, 5.42, 0]) });

  out.push(...buoy([-0.95, DECK + 1.02, half + 0.075]), ...buoy([1.9, base + 0.37, w.half + 0.1]));
  // A bench across the stern.
  out.push({ surface: "woodGrey", geometry: merged([...[0, 1, 2].map((i) => put(hewn(0.12, 0.035, 1.42, 0.008, 0.002), [from - 0.47 + 0.13 * i, DECK + 0.45, 0])), ...[0, 1].map((i) => put(hewn(0.035, 0.12, 1.42, 0.008, 0.002), [from - 0.06 - 0.005 * i, DECK + 0.68 + 0.16 * i, 0])), ...[-0.58, 0.58].flatMap((z) => [put(hewn(0.36, 0.43, 0.06, 0.008, 0.002), [from - 0.33, DECK + 0.215, z])])]) });
}

/** Smoke from the funnel: one trail in thin layers, each a little unlike the next, carried back over the stern. */
function smoke(): Drawn[] {
  const layers: Drawn[] = [];
  for (const [k, grow] of [0.3, 0.48, 0.64, 0.79, 0.92, 1.04, 1.16].entries()) {
    const [along, round] = [40, 14];
    const rows = Array.from({ length: along + 1 }, (_, i) => {
      const t = i / along;
      const middle: V3 = [FUNNEL.x - 0.09 - 5.4 * t ** 1.35, FUNNEL.high - 0.12 + 2.3 * t ** 0.62, 0.5 * t ** 2 + 0.22 * Math.sin(t * 7)];
      const r = (0.2 + 0.95 * t ** 0.75) * grow * clamp((1 - t) * (1.5 + 0.9 * (k % 3)) + 0.03) ** 0.5;
      return Array.from({ length: round + 1 }, (_, j): V3 => {
        const a = ((j % round) / round) * Math.PI * 2;
        const lump = 0.6 + 0.85 * smooth(t * 11 + 1.3 * k, Math.cos(a) * 1.5 + 5, Math.sin(a) * 1.5 + 5) + 0.3 * (smooth(t * 31, Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9 + k) - 0.5);
        return [middle[0] + Math.cos(a) * r * lump * 0.5, middle[1] + Math.cos(a) * r * lump * 0.85, middle[2] + Math.sin(a) * r * lump];
      });
    });
    layers.push({ surface: "smoke", geometry: strip(rows, false, ([x]) => 0.8 + 0.4 * clamp((FUNNEL.x - x) / 5)), part: "smoke" });
  }
  return layers;
}

function steamer(): Drawn[] {
  const out: Drawn[] = [];
  hull(out);
  deck(out);
  upper(out);
  out.push(...smoke());
  return out;
}

function steamerBody(): BodyBox[] {
  const out: BodyBox[] = [];
  // The hull up to the deck: one long box, and shorter, narrower ones towards the stern and the bow.
  const MID = 4;
  const cuts = [-9.92, -9.7, -9.3, -8.7, -8, 4.9, 5.9, 6.7, 7.4, 8.1, 8.8, 9.7];
  const wides = cuts.slice(1).map((b, i) => (i === MID ? BEAM : (breadth(cuts[i]! + 0.02) + breadth(b)) / 2 + 0.06));
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [a, b] = [cuts[i]!, cuts[i + 1]!];
    const wide = wides[i]!;
    // Towards the ends it reaches in as far as the next box, so that no gap is left where they step.
    const inner = Math.max(0, Math.min(wide - 0.14, i === MID ? wide : (wides[i < MID ? i - 1 : i + 1] ?? 0) - 0.02));
    out.push(box(a, b, KEEL, DECK, -wide, wide));
    // The bulwark and the rail over it.
    for (const z of [1, -1]) {
      const runs: V2[] = i === MID && z === 1 ? [[a, WAY_IN[0]], [WAY_IN[1], b]] : [[a, b]];
      for (const [p, q] of runs) out.push(box(p, q, DECK, DECK + 1, Math.min(z * wide, z * inner), Math.max(z * wide, z * inner)));
    }
  }
  out.push(
    box(-10.02, -9.84, DECK, DECK + 1, -0.9, 0.9),
    box(HOUSE.from, HOUSE.to, DECK, HOUSE.high + 0.1, -HOUSE.half, HOUSE.half),
    box(HOUSE.from - 0.54, HOUSE.from, DECK, DECK + 0.47, -0.72, 0.72),
    box(MAST.x - 0.12, MAST.x + 0.12, DECK, MAST.high, -0.12, 0.12),
    box(5.3, 6.4, DECK, DECK + 0.3, -0.58, 0.58),
    box(7.05, 8.1, DECK, DECK + 0.5, -0.75, 0.75),
  );
  return out;
}

// ---- A cabin by itself.

/** Half the cabin's length and depth, and how high its walls are. */
const ROOM = { x: 1.6, z: 1.3, high: 2.15 } as const;
/** Its window in the back wall, its door in the right one, and the table's flap behind the door. */
const LIGHT = { from: -0.36, to: 0.32, low: 1.02, high: 1.7 } as const;
const DOORWAY = { from: 0.08, to: 1.04, high: 1.97 } as const;
const FLAP = { from: 0.86, z0: -1.22, z1: -0.2, y: 0.76 } as const;
/** The bunks along the left wall: from head to foot, how far out, and the heights of their frames. */
const BUNK = { z0: -1.23, z1: 0.72, out: -0.82, low: 0.4, high: 1.3 } as const;

/** Upright boards of dark varnished wood up to a rail, and pale painted ones over it, on a wall that faces +z. `holes` are left out. */
function panelled(x0: number, x1: number, high: number, holes: readonly (readonly [number, number, number, number])[], seed: number): Drawn[] {
  const dado = 0.96;
  const [low, up]: [BufferGeometry[], BufferGeometry[]] = [[], []];
  const n = Math.round((x1 - x0) / 0.125);
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const [a, b] = [x0 + i * w, x0 + (i + 1) * w];
    const light = 0.8 + 0.09 * hash3(seed, i, 1);
    const gaps = holes.filter(([p, q]) => q > a + 0.01 && p < b - 0.01);
    for (const [y0, y1, list] of [[0, Math.min(dado, high), low], [dado, high, up]] as const) {
      let spans: V2[] = y1 > y0 ? [[y0, y1]] : [];
      for (const [, , c, d] of gaps) spans = spans.flatMap(([s, e]): V2[] => ([[s, Math.min(e, c)], [Math.max(s, d), e]] as V2[]).filter(([p, q]) => q - p > 0.01));
      for (const [s, e] of spans) list.push(toned(put(block(w - 0.005, e - s, 0.03 + 0.003 * (i % 2)), [(a + b) / 2, (s + e) / 2, 0]), (_x, y) => light * (0.74 + 0.26 * clamp(y / 0.6))));
    }
  }
  const out: Drawn[] = [{ surface: "varnish", geometry: merged(low) }];
  if (up.length) out.push({ surface: "paintCabin", geometry: merged(up) });
  // Dark between the boards.
  const cuts = holes.map(([a, b, c, d]) => square(a, b, c, d).reverse());
  out.push({ surface: "woodTarred", geometry: put(cut(square(x0, x1, 0, high), 0.008, cuts), [0, 0, -0.012]) });
  // What lies behind the boards, and shows outside: the cabin's own wall.
  out.push({ surface: "paintWhite", geometry: toned(put(cut(square(x0, x1, 0, high), 0.05, cuts), [0, 0, -0.045]), 0.8) });
  // The rail between, and a skirting board, where no hole is.
  const run = (y: number, h: number, d: number) => {
    let spans: V2[] = [[x0, x1]];
    for (const [a, b, c, e] of holes) if (y > c - 0.05 && y < e + 0.05) spans = spans.flatMap(([s, t]): V2[] => ([[s, Math.min(t, a)], [Math.max(s, b), t]] as V2[]).filter(([p, q]) => q - p > 0.02));
    for (const [s, t] of spans) out.push({ surface: "woodDark", geometry: put(hewn(t - s, h, d, 0.008, 0.001), [(s + t) / 2, y, 0.02]) });
  };
  if (high > dado) run(dado, 0.06, 0.05);
  run(0.06, 0.11, 0.04);
  out.push({ surface: "woodDark", geometry: put(hewn(x1 - x0 + 0.02, 0.045, 0.125, 0.008, 0.001), [(x0 + x1) / 2, high + 0.02, -0.02]) });
  return out;
}

/** An iron bunk's end: a hoop of rod with uprights in it. It stands across z. */
function bunkEnd(z: number, y: number, high: number): BufferGeometry[] {
  const [a, b] = [-ROOM.x + 0.07, BUNK.out - 0.02];
  const [p, q] = [a + 0.05, b - 0.05];
  const hoop = bent([[p, y, z], [p, y + high * 0.6, z], [p + 0.05, y + high * 0.93, z], [p + 0.16, y + high, z], [q - 0.16, y + high, z], [q - 0.05, y + high * 0.93, z], [q, y + high * 0.6, z], [q, y, z]], 0.017, 7, 30);
  return [hoop, ...[0.27, 0.5, 0.73].map((t) => rod([p + (q - p) * t, y, z], [p + (q - p) * t, y + high - 0.005, z], 0.011, 0.011, 6))];
}

function cabin(): Drawn[] {
  const out: Drawn[] = [];
  const { x: X, z: Z, high } = ROOM;
  // The floor, painted long ago and worn along the middle.
  const boards = Array.from({ length: 13 }, (_, i) => {
    const w = (2 * Z) / 13;
    const z = -Z + (i + 0.5) * w;
    return toned(put(hewn(2 * X, 0.06, w - 0.005, 0.006, 0.0015), [0, 0, z]), (x) => (0.55 + 0.08 * hash3(i, 2, 8)) * (0.72 + 0.28 * clamp(Math.min(X - Math.abs(x), Z - Math.abs(z)) / 0.5)));
  });
  out.push({ surface: "woodFloor", geometry: merged(boards) });

  // The back wall with its window, the left wall, and what is left of the right one round the door. The front is a sill.
  const light = [LIGHT.from, LIGHT.to, LIGHT.low, LIGHT.high] as const;
  out.push(...moved(panelled(-X, X, high, [light], 1), [0, 0.02, -Z]));
  out.push(...moved(panelled(-Z, Z, high, [], 2), [-X, 0.02, 0], [0, Math.PI / 2, 0]));
  out.push(...moved(panelled(-Z, DOORWAY.from - 0.09, FLAP.y + 0.1, [], 3), [X, 0.02, 0], [0, -Math.PI / 2, 0]));
  out.push({ surface: "woodDark", geometry: put(hewn(2 * X + 0.12, 0.13, 0.08, 0.01, 0.002), [0, 0.075, Z - 0.02]) });
  out.push({ surface: "woodDark", geometry: put(hewn(0.09, 0.13, Z - DOORWAY.to - 0.06, 0.01, 0.002), [X, 0.075, (Z + DOORWAY.to + 0.06) / 2]) });

  // The window: a deep frame, and a square sash hung on its left edge, which opens out over the deck.
  const [w, h] = [LIGHT.to - LIGHT.from, LIGHT.high - LIGHT.low];
  const frame = [put(hewn(0.07, h + 0.03, 0.15, 0.01, 0.002), [LIGHT.from - 0.015, (LIGHT.low + LIGHT.high) / 2, 0]), put(hewn(0.07, h + 0.03, 0.15, 0.01, 0.002), [LIGHT.to + 0.015, (LIGHT.low + LIGHT.high) / 2, 0]), put(hewn(w + 0.18, 0.07, 0.16, 0.01, 0.002), [(LIGHT.from + LIGHT.to) / 2, LIGHT.high + 0.03, 0]), put(hewn(w + 0.2, 0.06, 0.24, 0.01, 0.002), [(LIGHT.from + LIGHT.to) / 2, LIGHT.low - 0.01, 0.03])];
  out.push({ surface: "woodDark", geometry: toned(put(merged(frame), [0, 0.02, -Z]), 1.15) });
  const leaf = sash(w - 0.045, h - 0.015).map((d): Drawn => (d.surface === "paneDark" ? { ...d, surface: "glass" } : d));
  out.push(...moved([...leaf, { surface: "brass", geometry: merged([rod([w - 0.09, h * 0.45, 0.02], [w - 0.09, h * 0.45, 0.05], 0.014, 0.014, 7), rod([w - 0.09, h * 0.38, 0.05], [w - 0.09, h * 0.54, 0.05], 0.013, 0.01, 7)]) }], [LIGHT.from + 0.025, LIGHT.low + 0.038, -Z - 0.03], [0, 0, 0], "window"));

  // The door in its frame, which stands though the wall round it is cut down.
  const D = DOORWAY;
  const posts = [put(hewn(0.13, D.high + 0.02, 0.09, 0.01, 0.002), [X, D.high / 2 + 0.01, D.from - 0.045]), put(hewn(0.13, D.high + 0.02, 0.09, 0.01, 0.002), [X, D.high / 2 + 0.01, D.to + 0.045]), put(hewn(0.14, 0.1, D.to - D.from + 0.2, 0.01, 0.002), [X, D.high + 0.05, (D.from + D.to) / 2]), put(hewn(0.14, 0.05, D.to - D.from, 0.01, 0.002), [X, 0.045, (D.from + D.to) / 2])];
  out.push({ surface: "woodDark", geometry: merged(posts) });
  const wide = D.to - D.from - 0.02;
  // Made facing +z from its hinge at the origin: a frame with two sunk panels.
  const tall = D.high - 0.08;
  const door = [put(hewn(0.13, tall, 0.045, 0.008, 0.001), [0.065, tall / 2, 0]), put(hewn(0.13, tall, 0.045, 0.008, 0.001), [wide - 0.065, tall / 2, 0]), ...([[0.1, 0.2], [0.92, 0.16], [tall - 0.07, 0.14]] as const).map(([y, d]) => put(hewn(wide - 0.25, d, 0.043, 0.008, 0.001), [wide / 2, y, 0])), put(block(wide - 0.24, tall - 0.1, 0.02), [wide / 2, tall / 2, 0])];
  const leafDoor: Drawn[] = [{ surface: "varnish", geometry: toned(merged(door), 0.9) }];
  for (const s of [1, -1]) leafDoor.push({ surface: "brass", geometry: merged([put(hewn(0.05, 0.17, 0.012, 0.004, 0), [wide - 0.065, 0.98, s * 0.026]), rod([wide - 0.065, 1.0, s * 0.02], [wide - 0.065, 1.0, s * 0.065], 0.012, 0.012, 7), rod([wide - 0.065, 1.0, s * 0.065], [wide - 0.185, 0.995, s * 0.065], 0.013, 0.011, 7)]) });
  out.push(...moved(leafDoor, [X, 0.075, D.from + 0.01], [0, -Math.PI / 2, 0], "door"));

  // Two bunks of iron, one over the other, on four posts.
  const iron: BufferGeometry[] = [];
  const [bx, by] = [-X + 0.07, BUNK.out - 0.02];
  for (const x of [bx + 0.03, by]) for (const z of [BUNK.z0 + 0.03, BUNK.z1 - 0.03]) {
    iron.push(rod([x, 0.03, z], [x, BUNK.high + 0.04, z], 0.024, 0.024, 8), put(turned([[0.045, 0], [0.04, 0.015], [0.025, 0.02]], 10), [x, 0.03, z]));
  }
  for (const y of [BUNK.low, BUNK.high]) {
    for (const x of [bx + 0.03, by]) iron.push(put(hewn(0.028, 0.07, BUNK.z1 - BUNK.z0 - 0.06, 0.004, 0), [x, y, (BUNK.z0 + BUNK.z1) / 2]));
    for (const z of [BUNK.z0 + 0.03, BUNK.z1 - 0.03]) iron.push(put(hewn(by - bx - 0.03, 0.06, 0.028, 0.004, 0), [(bx + by + 0.03) / 2, y, z]));
    iron.push(...bunkEnd(BUNK.z0 + 0.03, y, y === BUNK.high ? 0.36 : 0.4), ...bunkEnd(BUNK.z1 - 0.03, y, y === BUNK.high ? 0.36 : 0.4));
  }
  // A low bar along the upper one, so that nobody rolls out, and two rungs up to it.
  iron.push(bent([[by, BUNK.high, -0.62], [by, BUNK.high + 0.2, -0.6], [by, BUNK.high + 0.25, -0.5], [by, BUNK.high + 0.25, 0.02], [by, BUNK.high + 0.2, 0.12], [by, BUNK.high, 0.14]], 0.015, 7, 26));
  for (const z of [0.34, 0.64]) iron.push(rod([by + 0.05, 0.03, z], [by + 0.03, BUNK.high + 0.03, z], 0.016, 0.016, 7));
  for (const y of [0.32, 0.63, 0.94]) iron.push(rod([by + 0.045, y, 0.34], [by + 0.045, y, 0.64], 0.015, 0.015, 7));
  out.push({ surface: "paintWhite", geometry: toned(merged(iron), 0.95) });
  for (const [k, y] of [BUNK.low, BUNK.high].entries()) {
    const long = BUNK.z1 - BUNK.z0 - 0.12;
    const at: V3 = [(bx + by) / 2 + 0.015, y + 0.07, (BUNK.z0 + BUNK.z1) / 2];
    out.push({ surface: "linenCoarse", geometry: toned(put(hewn(by - bx - 0.05, 0.11, long, 0.03, 0.008), at), 0.8) });
    // A blanket over it, turned back at the head, and a flat pillow.
    out.push({ surface: "woolCoarse", geometry: toned(put(hewn(by - bx - 0.035, 0.05, long * 0.7, 0.02, 0.01), [at[0], y + 0.12, at[2] + long * 0.15]), 0.85) });
    out.push({ surface: "linenCoarse", geometry: put(hewn(0.5, 0.1, 0.3, 0.045, 0.012), [at[0], y + 0.165, BUNK.z0 + 0.25], [0.08, 0.05 * (k ? 1 : -1), 0]) });
  }

  // A bench under the window, with a box beneath it, and the table's flap on a bracket beside it.
  const [s0, s1] = [BUNK.out + 0.12, FLAP.from - 0.06];
  out.push({ surface: "varnish", geometry: toned(put(hewn(s1 - s0, 0.38, 0.4, 0.01, 0.002), [(s0 + s1) / 2, 0.22, -Z + 0.23]), 0.8) });
  for (const t of [0.27, 0.73]) out.push({ surface: "varnish", geometry: toned(put(hewn((s1 - s0) * 0.4, 0.26, 0.02, 0.01, 0.001), [s0 + (s1 - s0) * t, 0.22, -Z + 0.435]), 0.6) });
  out.push({ surface: "woolRed", geometry: toned(put(hewn(s1 - s0 + 0.02, 0.085, 0.46, 0.03, 0.006), [(s0 + s1) / 2, 0.45, -Z + 0.25]), 0.95) });
  const F = FLAP;
  out.push({ surface: "varnish", geometry: put(hewn(X - F.from - 0.04, 0.035, F.z1 - F.z0, 0.01, 0.002), [(X + F.from) / 2 - 0.02, F.y, (F.z0 + F.z1) / 2]) });
  out.push({ surface: "woodDark", geometry: put(hewn(0.035, 0.05, F.z1 - F.z0 + 0.01, 0.01, 0.001), [F.from, F.y, (F.z0 + F.z1) / 2]) });
  for (const z of [F.z0 + 0.2, F.z1 - 0.16]) out.push({ surface: "iron", geometry: merged([rod([X - 0.05, F.y - 0.42, z], [F.from + 0.18, F.y - 0.02, z], 0.014, 0.014, 7), rod([X - 0.04, F.y - 0.46, z], [X - 0.04, F.y - 0.02, z], 0.014, 0.014, 7)]) });
  // A row of brass hooks, empty.
  out.push({ surface: "woodDark", geometry: put(hewn(0.62, 0.075, 0.03, 0.008, 0.001), [1.08, 1.62, -Z + 0.035]) });
  for (const x of [0.86, 1.08, 1.3]) out.push({ surface: "brass", geometry: bent([[x, 1.64, -Z + 0.04], [x, 1.62, -Z + 0.1], [x, 1.58, -Z + 0.12], [x, 1.585, -Z + 0.15], [x, 1.63, -Z + 0.16]], 0.011, 6, 12) });
  return out;
}

function cabinBody(): BodyBox[] {
  const { x: X, z: Z, high } = ROOM;
  const { from, to } = DOORWAY;
  return [
    box(-X - 0.08, X + 0.08, 0, high, -Z - 0.08, -Z + 0.03),
    box(-X - 0.08, -X + 0.03, 0, high, -Z, Z),
    box(X - 0.05, X + 0.08, 0, high, -Z, from),
    box(X - 0.05, X + 0.08, 0, high, to, Z + 0.03),
    box(-X, X, 0, high, Z - 0.05, Z + 0.03),
    box(X - 0.05, X + 0.05, 0, high, from, to, { in: ["shut", "window-open"] }),
    box(X, X + to - from, 0, high, from - 0.04, from + 0.04, { in: ["door-open"] }),
    box(-X, BUNK.out + 0.05, 0, BUNK.high + 0.14, BUNK.z0, BUNK.z1),
    box(BUNK.out + 0.12, FLAP.from - 0.06, 0, 0.49, -Z, -Z + 0.48),
    box(FLAP.from - 0.02, X, 0, FLAP.y + 0.02, FLAP.z0, FLAP.z1),
  ];
}

const muis = (id: number) => `https://www.muis.ee/museaalview/${id}`;

const ship: MadeThing = {
  id: "steamer",
  name: "Small lake steamer",
  category: "building",
  settings: ["sea", "water"],
  draw: steamer,
  states: {
    rest: { label: "At rest", parts: { smoke: { hidden: true } } },
    "window-open": { label: "A cabin window open", seconds: 0.8, parts: { smoke: { hidden: true }, window: { turn: [0, -1.95, 0], about: [WINDOWS[OPENS] - PANE.wide / 2, 0, HOUSE.half + 0.02] } } },
    smoking: { label: "Under steam", seconds: 1.5 },
  },
  body: steamerBody(),
  references: [
    { title: "Aurulaev \"Taara\", MM F 1614/51", maker: "maker not stated", year: "about 1913–1930", collection: "Eesti Meremuuseum", url: muis(154446), licence: "none stated", took: "The outline: a long low hull, a bow that rises and a round stern that hangs over the water, a rubbing strake along the side, one plain funnel, wide-mouthed ventilators, a mast that leans back" },
    { title: "Aurulaev \"Laine\" Emajõel. Tartu, 1930-1940., TM F 1083:85", maker: "maker not stated", year: "1930–1940", collection: "Tartu Linnamuuseum", url: muis(3256972), licence: "none stated", took: "Its size against the men on deck, low cabins with square windows, a tall thin funnel, a small square wheelhouse on the cabins' roof, open iron rails, and rings hung on them" },
    { title: "Tartumaa, aurulaev paadisilla ääres., TLM Fn 9790:148", maker: "Carl Sarap", year: "about 1930–about 1940", collection: "Tallinna Linnamuuseum", url: muis(2655802), licence: "CC BY 4.0", took: "A black hull with small round windows in pale rims, one long flat roof, two ventilators beside a black funnel, how the mast is stayed and where its lantern hangs, and how the smoke drifts" },
    { title: "Tarjanne 1941 LOC fsa.8d37360", maker: "Barbara Wright", year: "1941", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Tarjanne_1941_LOC_fsa.8d37360.jpg", licence: "public domain", took: "Square windows with plain frames in a pale wall, at the height of somebody standing on the quay" },
  ],
  changed: "One ship made of several, and shorter than Taara, which is 37 metres long. The deck is level, and only the bulwark rises to the bow. The windows are larger, so that a person can climb through. No name, flag, awning or boat.",
  guessed: "The colours, since the pictures have none, and the white stripe. The way in through the rail, the doors, the hatch, the winch, the skylight and what stands on the roof. That a window opens outwards on a hinge.",
};

const cabinRoom: MadeThing = {
  id: "ship-cabin",
  name: "Cabin of a lake steamer, seen into",
  category: "building",
  settings: ["sea", "water"],
  draw: cabin,
  states: {
    shut: { label: "Shut" },
    "window-open": { label: "Window open", seconds: 0.8, parts: { window: { turn: [0, 1.75, 0], about: [LIGHT.from + 0.02, 0, -ROOM.z - 0.05] } } },
    "door-open": { label: "Door open", seconds: 0.8, parts: { door: { turn: [0, 1.5, 0], about: [ROOM.x, 0, DOORWAY.from] } } },
  },
  body: cabinBody(),
  references: [
    { title: "Suur Tõll 06", maker: "Leif Jørgensen", year: "2018", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Suur_T%C3%B5ll_06.jpg", licence: "CC BY-SA 4.0", took: "Two bunks one over the other along a wall, their rounded ends of white iron rod, dark covers and white pillows, and a dark floor" },
    { title: "Suur Tõll 07", maker: "Leif Jørgensen", year: "2018", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Suur_T%C3%B5ll_07.jpg", licence: "CC BY-SA 4.0", took: "Walls of dark varnished wood below and pale paint above, with a dark rail between them, a dull red bench along the wall, and windows in deep wooden frames" },
  ],
  changed: "Both pictures are of a large sea icebreaker, since no cabin of a steamer on this lake was found. It is smaller and plainer here, and its window is square instead of round, so that a person can climb through. The front and most of the right wall are left out, to look in.",
  guessed: "The plan, the table's flap, the ladder, the hooks and the door. That the window opens outwards on a hinge. The measures.",
};

export default [ship, cabinRoom];
