// A huge pit dug beside a house. A farm has no use for one so large: it is dug for somebody to fall
// into. Its sides are cut straight down with a spade, through dark soil into yellow and red sand. The
// cover laid over it lies on poles, and goes in at the middle.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { BodyBox, MadeThing, PartPose } from "../contract";
import { merged, put, rod, bent, sheet, type Drawn, type V2, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";
import { tuft } from "./folded";
import { boulder, commons, ease, rolls, shaded } from "./shore";

/** Half the ground it brings, half the pit, and how deep it is. */
const [LONG, DEEP] = [7, 6];
const [WIDE, ACROSS] = [2.5, 2];
const DOWN = 3.5;

/** A steady number from 0 to 1 for any three whole ones. */
const hash = (a: number, b: number, c: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

/**
 * Round the pit once, `u` from 0 to 1, from its front left corner along the front: a point on its
 * outline, the way out from it, the point on the rim of the ground beside it, and which cut of the
 * spade it is in and how far across that cut.
 */
function round(u: number): { p: V2; n: V2; rim: V2; cut: number; over: number } {
  const q = (((u % 1) + 1) % 1) * 4;
  const side = Math.min(3, Math.floor(q));
  const a = 2 * (q - side) - 1;
  const [x, z] = ([[a, 1], [1, -a], [-a, -1], [-1, a]] as const)[side]!;
  // Its corners are not quite sharp.
  const k = 1 - 0.05 * Math.max(0, (Math.abs(a) - 0.88) / 0.12) ** 2;
  const [i, j] = [Math.sign(x) * Math.abs(x) ** 24, Math.sign(z) * Math.abs(z) ** 24];
  const far = Math.hypot(i, j);
  const cuts = ((a + 1) / 2) * (side % 2 ? 17 : 21);
  return { p: [x * WIDE * k, z * ACROSS * k], n: [i / far, j / far], rim: [x * LONG, z * DEEP], cut: side * 40 + Math.floor(cuts), over: cuts - Math.floor(cuts) };
}
/** The point `out` metres outside the pit's outline, or inside it, where the corners stay corners. */
const beside = (u: number, out: number): V2 => {
  const { p, n } = round(u);
  if (out < 0) return [p[0] * (1 + out / WIDE), p[1] * (1 + out / ACROSS)];
  return [p[0] + n[0] * out, p[1] + n[1] * out];
};

/** The layers it is dug through, from the bottom: how high above the bottom each ends, and what it is. */
const LAYERS: readonly { top: number; surface: SurfaceId }[] = [
  { top: 0.75, surface: "sandDugRed" },
  { top: 1.0, surface: "sandDugYellow" },
  { top: 1.75, surface: "sandDugRed" },
  { top: 2.55, surface: "sandDugYellow" },
  { top: 2.95, surface: "earthSandy" },
  { top: 3.5, surface: "earthDark" },
];
/** Where layer `i` ends at `x` and `z`, which bends a little and goes on right through the ground. */
const ends = (i: number, x: number, z: number) =>
  i < 0 ? -DOWN - 0.1 : i === LAYERS.length - 1 ? -0.036 : LAYERS[i]!.top - DOWN + 0.03 * x + 0.13 * rolls(x * 0.4, i * 7, z * 0.4) + 0.04 * rolls(x * 1.8, i * 7, z * 1.8);

/** Little light gets down to the bottom. */
const gloom = (y: number) => 1 - 0.8 * ease(-0.3, -DOWN, y);

/** How far outside the outline the side stands at the height `y`: it leans in towards the bottom, and each cut of the spade is a flat of its own. */
function side(u: number, y: number): number {
  const { p, cut, over } = round(u);
  const spit = Math.floor((-y + 0.2 * hash(cut, 3, 1)) / 0.42);
  const lean = 0.05 * y + 0.12 * rolls(p[0] * 0.5, y * 0.5, p[1] * 0.5);
  const flat = 0.055 * (hash(cut, spit, 2) - 0.5) + 0.07 * (hash(cut, spit, 5) - 0.5) * (over - 0.5);
  // The edge has crumbled, more in some places.
  const worn = 0.14 * ease(-0.28, 0, y) * (0.5 + 0.8 * hash(Math.floor(p[0] * 1.6 + 9), Math.floor(p[1] * 1.6 + 9), 4));
  return lean + flat + worn + 0.02 * rolls(p[0] * 5, y * 5, p[1] * 5) - 0.16 * ease(-DOWN + 0.35, -DOWN, y);
}

function sides(): Drawn[] {
  const COLUMNS = 312;
  const out: Drawn[] = LAYERS.map((layer, i) => {
    const thick = layer.top - (LAYERS[i - 1]?.top ?? 0);
    const rows = Math.max(4, Math.round(thick / 0.09) + 2);
    return {
      surface: layer.surface,
      geometry: shaded(sheet(COLUMNS, rows, (u, v) => {
        const { p } = round(u);
        const row = Math.round(v * rows);
        const [low, high] = [ends(i - 1, ...p), ends(i, ...p)];
        // Its first and last rows go in behind the next layers.
        const back = (row === 0 && i > 0) || (row === rows && i < LAYERS.length - 1);
        const y = low + (high - low) * Math.min(1, Math.max(0, (row - 1) / (rows - 2)));
        const [x, z] = beside(u, side(u, y) + (back ? 0.12 : 0.008 * (i % 2)));
        return [x, y, z];
      }), (_, y) => gloom(y)),
    };
  });
  // The bottom, trodden by whoever dug, with crumbs fallen in along the sides.
  out.push({ surface: "sandDugRed", geometry: shaded(sheet(44, 36, (u, v) => {
    const [x, z] = [(2 * u - 1) * (WIDE + 0.1), (2 * v - 1) * (ACROSS + 0.1)];
    const near = Math.min(WIDE - Math.abs(x), ACROSS - Math.abs(z));
    return [x, -DOWN + 0.035 * rolls(x * 1.6, 3, z * 1.6) + 0.02 * rolls(x * 6, 3, z * 6) + 0.16 * ease(0.55, 0.05, near) * (0.7 + 0.6 * rolls(x * 1.3, 8, z * 1.3)), z];
  }), () => 0.24) });
  return out;
}

/** How far from the pit the grass begins: it is trodden away, most in front, where they came and went. */
const bare = (u: number) => {
  const { p } = round(u);
  return 0.62 + 0.28 * ease(0, 2, p[1]) + 0.34 * rolls(p[0] * 0.7, 5, p[1] * 0.7) + 0.12 * rolls(p[0] * 3, 5, p[1] * 3) + 0.04 * rolls(p[0] * 9, 5, p[1] * 9);
};
const lumpy = (x: number, z: number) => 0.012 * rolls(x * 1.1, 2, z * 1.1) + 0.006 * rolls(x * 4, 2, z * 4);

function ground(): Drawn[] {
  const COLUMNS = 312;
  const out: Drawn[] = [];
  out.push({ surface: "earthSandy", geometry: sheet(COLUMNS, 9, (u, v) => {
    const row = Math.round(v * 9);
    const lip = side(u, 0);
    const o = row === 0 ? lip - 0.004 : row === 1 ? lip + 0.05 : lip + 0.05 + ((row - 1) / 8) * (bare(u) + 0.25);
    const [x, z] = beside(u, o);
    return [x, row === 0 ? -0.035 : row === 1 ? -0.004 : lumpy(x, z) - (row > 7 ? 0.02 : 0), z];
  }) });
  out.push({ surface: "grass", geometry: sheet(COLUMNS, 13, (u, v) => {
    const row = Math.round(v * 13);
    const from = beside(u, side(u, 0) + 0.05 + bare(u));
    const { rim } = round(u);
    if (row === 13) return [rim[0] + Math.sign(rim[0]) * (Math.abs(rim[0]) >= LONG ? 0.03 : 0), -0.008, rim[1] + Math.sign(rim[1]) * (Math.abs(rim[1]) >= DEEP ? 0.03 : 0)];
    const k = row <= 2 ? row * 0.012 : 0.024 + 0.976 * ((row - 2) / 10) ** 1.15;
    const [x, z] = [from[0] + (rim[0] - from[0]) * k, from[1] + (rim[1] - from[1]) * k];
    const thick = [-0.025, 0.012, 0.026][row] ?? 0.026;
    return [x, (thick + lumpy(x, z)) * (row < 3 ? 1 : ease(1, 0.55, k)), z];
  }) });

  const random = mulberry32(431);
  const between = (a: number, b: number) => a + (b - a) * random();
  const tufts: BufferGeometry[] = [];
  for (let i = 0; i < 260; i++) {
    const u = random();
    const from = beside(u, bare(u) + 0.12);
    const { rim } = round(u);
    // Most of it along the edge of what is trodden.
    const k = i < 150 ? between(0, 0.05) : between(0, 0.95);
    const [x, z] = [from[0] + (rim[0] - from[0]) * k, from[1] + (rim[1] - from[1]) * k];
    if (heaped(x, z) < 0) tufts.push(put(tuft(between(0.08, 0.2), 6, i, 0.6), [x, 0.01, z]));
  }
  out.push({ surface: "grass", geometry: merged(tufts) });

  // Cut roots at the lip.
  const roots: BufferGeometry[] = [];
  for (let i = 0; i < 34; i++) {
    const u = random();
    const y = between(-0.4, -0.1);
    const [a, b, c] = [beside(u, side(u, y) + 0.06), beside(u, side(u, y) - between(0.05, 0.12)), beside(u + between(-0.006, 0.006), side(u, y) - between(0.03, 0.12))];
    const fall = between(0.08, 0.45);
    const r = between(0.004, 0.011);
    roots.push(bent([[a[0], y + 0.03, a[1]], [b[0], y - fall * 0.2, b[1]], [c[0], y - fall, c[1]]], (t) => r * (1 - 0.8 * t), 5, 8));
  }
  out.push({ surface: "barkGrey", geometry: merged(roots) });
  return out;
}

/** The two heaps of what was dug out, left of the pit and behind it: each one's middle line, half its width, and its height. */
const HEAPS = [
  { a: [-4.3, -0.95] as V2, b: [-4.2, 1.35] as V2, wide: 1.32, high: 0.94, seed: 3 },
  { a: [-0.95, -3.85] as V2, b: [1.75, -3.8] as V2, wide: 1.36, high: 1.02, seed: 9 },
];
type Heap = (typeof HEAPS)[number];
/** How high a heap is at `x` and `z`, and less than nothing outside it. */
function piled(h: Heap, x: number, z: number): number {
  const [dx, dz] = [h.b[0] - h.a[0], h.b[1] - h.a[1]];
  const t = Math.min(1, Math.max(0, ((x - h.a[0]) * dx + (z - h.a[1]) * dz) / (dx * dx + dz * dz)));
  const r = Math.hypot(x - h.a[0] - dx * t, z - h.a[1] - dz * t) / (h.wide * (1 + 0.1 * rolls(x * 0.9, h.seed, z * 0.9)));
  // Loose earth lies at one slope, and is rounded only at its top.
  const cone = 1.08 - Math.sqrt(r * r + 0.05);
  const top = 1 + 0.16 * rolls(t * 2.7, h.seed, 1);
  return h.high * top * cone + (r < 1.1 ? 0.05 * rolls(x * 2.6, h.seed, z * 2.6) + 0.022 * rolls(x * 8, h.seed, z * 8) : 0);
}
const heaped = (x: number, z: number) => Math.max(...HEAPS.map((h) => piled(h, x, z)));

function heaps(): Drawn[] {
  const out: Drawn[] = [];
  const random = mulberry32(77);
  const between = (a: number, b: number) => a + (b - a) * random();
  const clods: Partial<Record<SurfaceId, BufferGeometry[]>> = { earthDark: [], sandDugYellow: [], sandDugRed: [], graniteRed: [], granite: [] };
  HEAPS.forEach((h) => {
    const [x0, x1] = [Math.min(h.a[0], h.b[0]) - h.wide * 1.2, Math.max(h.a[0], h.b[0]) + h.wide * 1.2];
    const [z0, z1] = [Math.min(h.a[1], h.b[1]) - h.wide * 1.2, Math.max(h.a[1], h.b[1]) + h.wide * 1.2];
    // The last earth out of the pit came from the deepest, so it lies on top, and is the reddest.
    const over = (surface: SurfaceId, lift: (x: number, z: number) => number): Drawn => ({
      surface,
      geometry: shaded(sheet(Math.round((x1 - x0) / 0.1), Math.round((z1 - z0) / 0.1), (u, v) => {
        const [x, z] = [x0 + (x1 - x0) * u, z0 + (z1 - z0) * v];
        return [x, Math.max(-0.06, piled(h, x, z) + lift(x, z)), z];
      }), (x, y, z) => 0.9 + 0.14 * rolls(x * 2.6, 40, z * 2.6) + 0.1 * ease(0, 0.6, y)),
    });
    out.push(over("earthSandy", () => 0));
    out.push(over("sandDugYellow", (x, z) => -0.05 + 0.062 * ease(0.35, 0.95, piled(h, x, z) + 0.3 * rolls(x * 1.5, 60, z * 1.5) + 0.35 * rolls(x * 5, 61, z * 5))));
    for (let i = 0; i < 95; i++) {
      const [x, z] = [between(x0 - 0.15, x1 + 0.15), between(z0 - 0.15, z1 + 0.15)];
      const y = piled(h, x, z);
      if (y < -0.12 || (Math.abs(x) < WIDE + 0.25 && Math.abs(z) < ACROSS + 0.25)) continue;
      const r = between(0.025, 0.05) * (i % 7 ? 1 : 1.9);
      const kinds: SurfaceId[] = ["earthDark", "sandDugYellow", "sandDugRed", "earthDark", "sandDugYellow", "graniteRed", "granite"];
      clods[kinds[i % 7]!]!.push(put(boulder(r, [1.1, 0.8, 1], i, 1), [x, Math.max(0.015, y) + r * 0.25, z], [0, i, 0]));
    }
  });
  for (const [surface, parts] of Object.entries(clods)) if (parts.length) out.push({ surface: surface as SurfaceId, geometry: merged(parts) });
  return out;
}

/** Where the cover breaks off when it goes in, in from the pit's outline. */
const torn = (u: number) => {
  const { p, n } = round(u);
  return -(0.5 + 0.35 * n[0] * n[0] + 0.2 * rolls(p[0] * 1.3, 90, p[1] * 1.3) + 0.09 * rolls(p[0] * 5, 90, p[1] * 5));
};
/** Whether a place on the cover is in the part that goes in. */
const falls = (x: number, z: number) => {
  const u = nearest(x, z);
  const [ex, ez] = beside(u, torn(u));
  return Math.hypot(x / WIDE, z / ACROSS) < Math.hypot(ex / WIDE, ez / ACROSS);
};
/** The place round the outline that is straight out from `x` and `z`. */
function nearest(x: number, z: number): number {
  const [i, j] = [x / WIDE, z / ACROSS];
  const m = Math.max(Math.abs(i), Math.abs(j)) || 1;
  const [a, b] = [i / m, j / m];
  if (b >= 1) return (a + 1) / 8;
  if (a >= 1) return 0.25 + (1 - b) / 8;
  if (b <= -1) return 0.5 + (1 - a) / 8;
  return 0.75 + (b + 1) / 8;
}

/** The poles, by where each lies along the pit. All go across it, from back to front. */
const POLES = Array.from({ length: 11 }, (_, i) => ({ x: -2.25 + 0.45 * i + 0.05 * (hash(i, 1, 1) - 0.5), r: 0.038 + 0.014 * hash(i, 2, 1), over: 0.2 + 0.36 * hash(i, 3, 1) ** 2, turn: 0.07 * (hash(i, 4, 1) - 0.5) }));
const bends = (x: number, z: number) => -0.13 * Math.max(0, 1 - (x / WIDE) ** 2) * Math.max(0, 1 - (z / ACROSS) ** 2);
/** The cover's top: it sinks a little in the middle, and shows the poles under it a little. */
const cover = (x: number, z: number) => 0.088 + bends(x, z) + 0.013 * Math.cos(((x + 2.25) / 0.45) * 2 * Math.PI) + 0.012 * rolls(x * 2, 70, z * 2) + 0.006 * rolls(x * 7, 70, z * 7);

/** How each run of broken poles comes to lie when the cover goes in: how far it turns about its broken end, or falls to the bottom. */
const BROKEN: readonly { poles: readonly number[]; back: number; front: number }[] = [
  { poles: [2, 3], back: 1.25, front: 0.75 },
  { poles: [4, 5], back: 0.95, front: 1.38 },
  { poles: [6], back: 1.4, front: 1.1 },
  { poles: [7, 8], back: 1.05, front: 1.3 },
];
/** The broken poles hang from here, in from the pit's front and back. */
const HANG = ACROSS - 0.42;

/** The cover: what stays round the edge, what goes in, and the poles that break. */
function covering(): Drawn[] {
  const COLUMNS = 220;
  const random = mulberry32(902);
  const between = (a: number, b: number) => a + (b - a) * random();
  const out: Drawn[] = [];
  const ragged = (u: number) => {
    const { p } = round(u);
    return 0.5 + 0.17 * rolls(p[0] * 1.1, 80, p[1] * 1.1) + 0.09 * rolls(p[0] * 4.5, 80, p[1] * 4.5);
  };
  out.push({ part: "edge", surface: "earthSandy", geometry: sheet(COLUMNS, 9, (u, v) => {
    const row = Math.round(v * 9);
    const [from, to] = [torn(u), ragged(u)];
    const [x, z] = beside(u, from + (to - from) * Math.max(0, (row - 1) / 8));
    // Folded under where it breaks off, and thin at its outer edge.
    if (row === 0) return [x, cover(x, z) - 0.05, z];
    return [x, row === 9 ? -0.03 : row === 8 ? 0.022 : cover(x, z), z];
  }, { thick: 0.018 }) });
  out.push({ part: "middle", surface: "earthSandy", geometry: sheet(COLUMNS, 12, (u, v) => {
    const [ex, ez] = beside(u, torn(u) + 0.05);
    const [x, z] = [ex * Math.max(0.001, v), ez * Math.max(0.001, v)];
    return [x, cover(x, z) - 0.012 * ease(0.86, 1, v), z];
  }, { thick: 0.018 }) });

  // Dry straw and pulled grass, strewn to hide where the earth is new. A careful eye sees that it lies too thick there.
  const straws: Record<string, BufferGeometry[]> = { edge: [], middle: [] };
  const greens: Record<string, BufferGeometry[]> = { edge: [], middle: [] };
  const part = (x: number, z: number) => (falls(x, z) ? "middle" : "edge");
  for (let i = 0; i < 2600; i++) {
    const [x, z] = [between(-WIDE - 0.5, WIDE + 0.5), between(-ACROSS - 0.5, ACROSS + 0.5)];
    if (rolls(x * 1.1, 33, z * 1.1) + between(-0.5, 0.5) < -0.1) continue;
    const [a, long] = [between(0, 6.3), between(0.1, 0.32)];
    const inside = Math.abs(x) < WIDE && Math.abs(z) < ACROSS;
    const y = inside ? cover(x, z) + 0.008 : 0.05;
    straws[part(x, z)]!.push(rod([x, y, z], [x + Math.cos(a) * long, (inside ? cover(x + Math.cos(a) * long, z + Math.sin(a) * long) : 0.035) + between(0.004, 0.02), z + Math.sin(a) * long], 0.0045, 0.0025, 3));
  }
  // Grass pulled up by the handful, in loose bunches.
  for (let i = 0; i < 330; i++) {
    const [x, z] = [between(-WIDE, WIDE), between(-ACROSS, ACROSS)];
    if (rolls(x * 1.3, 53, z * 1.3) + between(-0.35, 0.35) < 0.05) continue;
    greens[part(x, z)]!.push(put(tuft(between(0.09, 0.2), 6, i + 40, 1.5), [x, cover(x, z) + 0.004, z]));
  }
  for (const [name, parts] of Object.entries(straws)) out.push({ part: name, surface: "straw", geometry: merged(parts) });
  for (const [name, parts] of Object.entries(greens)) if (parts.length) out.push({ part: name, surface: "grass", geometry: merged(parts) });

  // The poles. Those at both ends hold, the rest leave a stump at each side.
  const whole: BufferGeometry[] = [];
  const at = (pole: (typeof POLES)[number], z: number): V3 => [pole.x + pole.turn * z, 0.036 + bends(pole.x, z), z];
  /** A length of a pole. Where it broke, `broken`, it has gone to splinters. */
  const line = (pole: (typeof POLES)[number], from: number, to: number, broken = false) => {
    const run = (r: number, far: number, off = 0) => bent(Array.from({ length: 5 }, (_, i): V3 => {
      const [x, y, z] = at(pole, from + ((far - from) * i) / 4);
      return [x + off * (i / 4), y, z];
    }), (t) => (broken && t > 0.93 ? r * (1 - 0.75 * ((t - 0.93) / 0.07)) : r), 7, broken ? 16 : 8);
    if (!broken) return run(pole.r, to);
    const on = Math.sign(to - from);
    return merged([run(pole.r, to), run(pole.r * 0.55, to + on * 0.13, pole.r * 0.5), run(pole.r * 0.5, to + on * 0.06, -pole.r * 0.6)]);
  };
  POLES.forEach((pole, i) => {
    const far = ACROSS + pole.over;
    if (BROKEN.some((b) => b.poles.includes(i))) whole.push(line(pole, -far, -HANG), line(pole, HANG, far));
    else whole.push(line(pole, -far, far));
  });
  out.push({ part: "edge", surface: "bark", geometry: merged(whole) });
  BROKEN.forEach((b, k) => {
    const break_ = b.poles.map((i) => 0.5 * (hash(i, 9, 9) - 0.5));
    out.push({ part: `back${k}`, surface: "bark", geometry: merged(b.poles.map((i, j) => line(POLES[i]!, -HANG, break_[j]!, true))) });
    out.push({ part: `front${k}`, surface: "bark", geometry: merged(b.poles.map((i, j) => line(POLES[i]!, HANG, break_[j]!, true))) });
  });
  // Straw hanging over the torn edge.
  const hang: BufferGeometry[] = [];
  for (let i = 0; i < 90; i++) {
    const u = random();
    const [a, b, c] = [beside(u, torn(u) + 0.12), beside(u, torn(u) - 0.02), beside(u + between(-0.01, 0.01), torn(u) - between(0, 0.05))];
    const y = cover(...a);
    hang.push(bent([[a[0], y - 0.022, a[1]], [b[0], y - 0.035, b[1]], [c[0], y - between(0.1, 0.32), c[1]]], 0.004, 3, 3));
  }
  out.push({ part: "torn", surface: "straw", geometry: merged(hang) });
  return out;
}

const COVER = ["edge", "middle", "torn", ...BROKEN.flatMap((_, k) => [`back${k}`, `front${k}`])];
const gone: Record<string, PartPose> = Object.fromEntries(COVER.map((part) => [part, { hidden: true }]));
const fallen: Record<string, PartPose> = {
  // It comes down in one, and lies crumpled at the bottom.
  middle: { at: [0.1, -DOWN + 0.12, 0.05], turn: [0.05, 0.12, -0.04], scale: [0.86, 1.9, 0.84] },
  ...Object.fromEntries(BROKEN.flatMap((b, k) => [
    [`back${k}`, { turn: [b.back, 0, 0], about: [0, 0.036, -HANG] }],
    [`front${k}`, { turn: [-b.front, 0, 0], about: [0, 0.036, HANG] }],
  ] as [string, PartPose][])),
};

/** Solid ground on four sides, the bottom, and the heaps, which she can climb. Nothing for the cover. */
function pitBody(): BodyBox[] {
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): BodyBox => ({ at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0] });
  const LOW = -DOWN - 0.4;
  const out = [
    box(-LONG, -WIDE, LOW, 0, -DEEP, DEEP),
    box(WIDE, LONG, LOW, 0, -DEEP, DEEP),
    box(-WIDE, WIDE, LOW, 0, -DEEP, -ACROSS),
    box(-WIDE, WIDE, LOW, 0, ACROSS, DEEP),
    box(-WIDE, WIDE, LOW, -DOWN, -ACROSS, ACROSS),
  ];
  // Each heap falls from its middle line to both sides.
  const fall = (down: "+x" | "-x" | "+z" | "-z", from: number, run: number, high: number, a: number, b: number): BodyBox => {
    const thick = 0.3;
    const sign = down[0] === "+" ? 1 : -1;
    const long = Math.hypot(run, high);
    const [y, o] = [high / 2 - (run / long) * (thick / 2), from + sign * (run / 2 - ((high / long) * thick) / 2)];
    const slope = { down, degrees: (Math.atan2(high, run) * 180) / Math.PI };
    return down[1] === "x" ? { at: [o, y, (a + b) / 2], size: [long, thick, b - a], slope } : { at: [(a + b) / 2, y, o], size: [b - a, thick, long], slope };
  };
  const [left, behind] = HEAPS as [Heap, Heap];
  out.push(fall("+x", -4.25, 1.25, 0.86, left.a[1] - 0.45, left.b[1] + 0.45), fall("-x", -4.25, 1.45, 0.86, left.a[1] - 0.45, left.b[1] + 0.45));
  out.push(fall("+z", -3.82, 1.24, 0.88, behind.a[0] - 0.45, behind.b[0] + 0.45), fall("-z", -3.82, 1.24, 0.88, behind.a[0] - 0.45, behind.b[0] + 0.45));
  return out;
}

const greatPit: MadeThing = {
  id: "great-pit",
  name: "Great pit",
  category: "terrain",
  settings: ["yard"],
  draw: () => [...sides(), ...ground(), ...heaps(), ...covering()],
  states: {
    open: { label: "Open", parts: gone },
    covered: { label: "Covered", parts: { torn: { hidden: true } } },
    fallen: { label: "Fallen in", parts: fallen, seconds: 0.5 },
  },
  body: pitBody(),
  references: [
    { title: "A close-up of Pit", maker: "Thamizhpparithi Maari", year: "2012", collection: "Wikimedia Commons", url: commons("A_close-up_of_Pit.JPG"), licence: "CC BY-SA 3.0", took: "Straight-cut sides and square corners, a crumbled edge, layers of different earth, and heaps of what was dug out right beside it" },
    { title: "Chuchelský háj, jáma (01)", maker: "ŠJů", year: "2015", collection: "Wikimedia Commons", url: commons("Chuchelsk%C3%BD_h%C3%A1j,_j%C3%A1ma_(01).jpg"), licence: "CC BY 4.0", took: "Dark soil and cut roots at the lip, and how fast it gets dark below" },
    { title: "Piusa River sandstone walls", maker: "Porbóllett", year: "2017", collection: "Wikimedia Commons", url: commons("Piusa_River_sandstone_walls.jpg"), licence: "CC BY-SA 4.0", took: "The yellow and red of the deeper layers" },
  ],
  changed: "Deeper than the dug pit photographed, 3.5 m, and its layers stand clearer apart. The heaps are smaller than what came out of it would make, so that the pit can be seen past them. They lie left of it and behind it, and the house belongs to its right.",
  guessed: "Its size, and the whole of its cover: eleven poles, a thin layer of earth strewn with straw and pulled grass, and how it goes in at the middle. The cover holds nobody. It has no body in any state, so the level decides what happens to whoever steps on it. Nobody can climb out of the pit without help.",
};

export default [greatPit];
