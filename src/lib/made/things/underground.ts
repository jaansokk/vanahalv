// A yard in the world under the ground. A hill is hollow, and stands open towards the camera: earth
// and roots come over at the back and at the sides, and day falls in through one hole high up. In it
// stands a log house, small, whole and clean, with a light in its window. The way down comes out of
// the earth at the left, as a stair between stones.

import { BufferAttribute, BufferGeometry } from "three";
import { hash3, mulberry32 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { ball, bent, box as block, hewn, merged, own, put, sheet, smooth, type Drawn, type V2, type V3 } from "../kit";
import { between, courses, frame, logWall, moved, pitched, plankDoor, roofPoles, thatchRidge, thatchSlope, toned } from "../logs";
import type { SurfaceId } from "../surfaces";

const rolls = (x: number, y: number, z: number) => (smooth(x + 50, y + 50, z + 50) - 0.5) * 2;
const ease = (a: number, b: number, n: number) => {
  const t = Math.min(1, Math.max(0, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Half the ground it brings. */
const [X, Z] = [6, 4.5];

// ---- The hollow hill.

/** What the earth goes round, and how far from there its foot is to the sides, to the back and to the front. */
const MIDDLE: V2 = [0.15, 0.6];
const FOOT = { side: 4.85, back: 4.25, front: 3.5 };
/** Where it begins, at the front on the left, and ends, at the front on the right: degrees from the left, by way of the back. */
const [FROM, TO] = [-44, 222];
/** How high it comes over the yard, by those degrees. */
const HEIGHTS: readonly V2[] = [[FROM, 0.12], [-30, 1.1], [-14, 3.7], [6, 4.25], [55, 4.6], [100, 4.6], [128, 4.3], [146, 3.3], [160, 1.9], [178, 1.05], [203, 0.6], [TO, 0.08]];

function tall(deg: number): number {
  const i = Math.max(1, HEIGHTS.findIndex(([d]) => d >= deg));
  const [[a, p], [b, q]] = [HEIGHTS[i - 1]!, HEIGHTS[i]!];
  return (p + (q - p) * ease(a, b, deg)) * (1 + 0.05 * rolls(deg * 0.09, 2, 2));
}

/** Which way that is, and how far off the earth's foot and the edge of the ground are. */
function ray(deg: number): { way: V2; foot: number; rim: number } {
  const a = (deg * Math.PI) / 180;
  const way: V2 = [-Math.cos(a), -Math.sin(a)];
  const [rx, rz] = [FOOT.side, way[1] < 0 ? FOOT.back : FOOT.front];
  const foot = (Math.abs(way[0] / rx) ** 4 + Math.abs(way[1] / rz) ** 4) ** -0.25;
  const to = (k: 0 | 1, half: number) => (way[k] === 0 ? 99 : (Math.sign(way[k]) * half - MIDDLE[k]) / way[k]);
  return { way, foot, rim: Math.min(to(0, X), to(1, Z)) };
}

/** A point of the earth's inner side: `v` from its foot, 0, where it stands upright, to its lip, 1, where it lies level overhead. `out` moves it towards the yard. */
function inner(deg: number, v: number, out = 0): V3 {
  const { way, foot } = ray(deg);
  const high = tall(deg);
  const over = 0.27 * Math.max(0, high - 0.9) * (1 + 0.25 * rolls(deg * 0.07, 5, 1));
  const a = (v * Math.PI) / 2;
  const [dy, dr] = [Math.sin(a) ** 0.92, 1 - Math.cos(a)];
  const rough = (0.17 * rolls(deg * 0.11, v * 3.2, 7) + 0.07 * rolls(deg * 0.32, v * 8, 8)) * Math.min(1, high) * (0.4 + 0.6 * ease(0, 0.12, v));
  const r = foot - over * dr - rough - out * Math.cos(a);
  return [MIDDLE[0] + way[0] * r, high * dy - out * Math.sin(a), MIDDLE[1] + way[1] * r];
}

/** Where day comes in: a place on the back wall, and how wide. */
const HOLE = { x: -2.85, y: 3.3, r: 0.58 };
const inHole = (x: number, y: number, z: number) => {
  if (z > -2) return false;
  const [dx, dy] = [x - HOLE.x, y - HOLE.y];
  const a = Math.atan2(dy, dx);
  return Math.hypot(dx * 0.92, dy * 1.15) < HOLE.r * 1.16 * (1 + 0.16 * rolls(Math.cos(a) * 2, 4, Math.sin(a) * 2));
};

/** The place on the back wall at `x` and `y`, `out` from it towards the yard. */
function wallAt(x: number, y: number, out = 0): V3 {
  let [deg, v] = [52, 0.5];
  const solve = (low: number, high: number, under: (n: number) => boolean) => {
    for (let i = 0; i < 14; i++) {
      const n = (low + high) / 2;
      if (under(n)) low = n;
      else high = n;
    }
    return (low + high) / 2;
  };
  for (let i = 0; i < 6; i++) {
    v = solve(0, 1, (n) => inner(deg, n)[1] < y);
    deg = solve(28, 88, (n) => inner(n, v)[0] < x);
  }
  return inner(deg, v, out);
}

/** The stair's middle, half its width, where its foot is, how it rises, and where the earth's mouth over it is. */
const STAIR = { z: 0.35, half: 0.55, foot: -3.12, tread: 0.275, rise: 0.2, steps: 9, mouth: -4.38, open: 1.92 };
const TOP = STAIR.foot - STAIR.steps * STAIR.tread;
const step = (x: number) => (STAIR.rise / STAIR.tread) * Math.min(STAIR.steps * STAIR.tread, Math.max(0, STAIR.foot - x));
const LINTEL = step(STAIR.mouth) + STAIR.open;
const inMouth = (x: number, y: number, z: number) => x < -3 && Math.abs(z - STAIR.z) < STAIR.half + 0.12 && y < LINTEL + 0.1;

/** A sheet without the faces whose middle is where `gone` says. */
function open(g: BufferGeometry, gone: (x: number, y: number, z: number) => boolean): BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g;
  const at = flat.getAttribute("position") as BufferAttribute;
  const keep: number[] = [];
  const mid = (i: number, k: 0 | 1 | 2) => (at.getComponent(i, k) + at.getComponent(i + 1, k) + at.getComponent(i + 2, k)) / 3;
  for (let i = 0; i < at.count; i += 3) if (!gone(mid(i, 0), mid(i, 1), mid(i, 2))) keep.push(i, i + 1, i + 2);
  const out = new BufferGeometry();
  for (const [name, a] of Object.entries(flat.attributes)) {
    const size = a.itemSize;
    const values = new Float32Array(keep.length * size);
    keep.forEach((from, to) => { for (let k = 0; k < size; k++) values[to * size + k] = (a as BufferAttribute).array[from * size + k]!; });
    out.setAttribute(name, new BufferAttribute(values, size));
  }
  return out;
}

/** How light it is in the yard: palest where the day falls, dark under the earth. */
const FALL: V2 = [-1.75, 0.55];
const lit = (x: number, z: number) => ease(1.75, 0.3, Math.hypot(x - FALL[0], (z - FALL[1]) * 1.15) + 0.18 * rolls(x * 1.6, 3, z * 1.6));

function hill(): Drawn[] {
  const out: Drawn[] = [];
  const degrees = (u: number) => FROM + (TO - FROM) * u;
  // Layers in the earth: dark soil under the turf, paler below, with a dark seam.
  const inside = open(sheet(176, 26, (u, v) => inner(degrees(u), v), { flip: true }), (x, y, z) => inHole(x, y, z) || inMouth(x, y, z));
  toned(inside, (x, y, z) => {
    const deep = y + 0.25 * rolls(x * 0.7, 3, z * 0.7);
    return (0.76 + 0.36 * ease(0, 0.9, y)) * (1 - 0.34 * ease(3.3, 4.3, deep)) * (1 - 0.2 * Math.exp(-(((deep - 2.35) / 0.1) ** 2))) * (0.92 + 0.14 * rolls(x * 1.9, y * 1.9, z * 1.9));
  });
  out.push({ surface: "earth", geometry: inside });

  // Its outside: turf that hangs over the lip, and grass down to the edge of the ground.
  const ROWS = 11;
  out.push({ surface: "grass", geometry: toned(sheet(170, ROWS, (u, v) => {
    const deg = degrees(u);
    const row = Math.round(v * ROWS);
    const { way, rim } = ray(deg);
    const high = tall(deg);
    const lip = inner(deg, 1);
    const inward = Math.hypot(lip[0] - MIDDLE[0], lip[2] - MIDDLE[1]);
    const small = Math.min(1, high);
    // Fuller on the left, where the stair goes up inside it.
    const full = 0.75 * ease(-30, -14, deg) * ease(40, 22, deg);
    const hang = small * (0.1 + 0.16 * smooth(deg * 0.45, 3, 3) + 0.08 * hash3(Math.round(u * 170), 4, 4));
    const at = (r: number, y: number): V3 => [MIDDLE[0] + way[0] * r, y, MIDDLE[1] + way[1] * r];
    if (row === 0) return at(inward + 0.02, high - hang);
    if (row === 1) return at(inward - 0.05 * small, high - hang * 0.5);
    if (row === 2) return at(inward - 0.03 * small, high + 0.08 * small);
    if (row === 3) return at(inward + 0.12, high + 0.2 * small);
    const k = (row - 3) / (ROWS - 3);
    const r = inward + 0.12 + (rim - inward - 0.12) * k ** 0.8;
    const y = (high + 0.2 * small) * (1 + 0.1 * Math.sin(Math.PI * Math.min(1, k * 1.6)) * small) * (row === ROWS ? 0 : 1 - ease(0.35, 1.12 + full, k) ** 1.3);
    return at(Math.min(rim, r + (row < ROWS ? 0.05 * rolls(deg * 0.2, row, 3) : 0)), Math.max(0, y + (row < ROWS ? 0.06 * small * rolls(deg * 0.16, row * 0.8, 9) : 0)) - (row === ROWS ? 0.01 : 0));
  }, { flip: true }), (_x, y) => 0.8 + 0.2 * ease(0, 1.5, y)) });

  // Stones in it.
  const random = mulberry32(611);
  const stones: Partial<Record<SurfaceId, BufferGeometry[]>> = {};
  for (let i = 0; i < 46; i++) {
    const [deg, v] = [-20 + 200 * random(), 0.05 + 0.62 * random()];
    const r = 0.07 + 0.17 * random() ** 2;
    const at = inner(deg, v, r * 0.1);
    if (inMouth(at[0], at[1] - 0.3, at[2]) || inHole(at[0], at[1], at[2]) || Math.abs(at[2] - STAIR.z) < 0.95 && at[0] < -3) continue;
    const kind = (["fieldstone", "granite", "graniteRed", "fieldstoneDark"] as const)[Math.floor(random() * 4)]!;
    (stones[kind] ??= []).push(toned(put(ball(r, [1.2, 0.8, 1], 0.3, 2), at, [random(), 6 * random(), 0]), 0.86));
  }
  for (const [surface, parts] of Object.entries(stones)) out.push({ surface: surface as SurfaceId, geometry: merged(parts) });
  return out;
}

/** The roots of what grows on the hill: great ones that come down the earth, and thin ones that hang from its lip. */
function roots(): Drawn[] {
  const random = mulberry32(733);
  const between = (a: number, b: number) => a + (b - a) * random();
  const parts: BufferGeometry[] = [];
  /** Down the wall from the lip, wandering by `drift` degrees, as thick as `r` at the top. */
  const down = (deg: number, drift: number, to: number, r: number, seed: number) => {
    const n = 11;
    const way = Array.from({ length: n }, (_, i): V3 => {
      const t = i / (n - 1);
      const p = inner(deg + drift * t ** 1.2 + 2.6 * rolls(t * 3, seed, 1) * t, 1 - (1 - to) * t, r * (1 - 0.6 * t) * 0.5 + 0.02 + 0.05 * Math.max(0, rolls(t * 4, seed, 6)));
      return p;
    });
    // It comes out of the turf, and its end goes into the earth.
    way[0] = inner(deg, 1, -0.05);
    way[n - 1] = inner(deg + drift, to, -0.12);
    parts.push(bent(way, (t) => r * (0.55 + 0.45 * ease(0, 0.12, t)) * (1 - 0.86 * t) * (1 + 0.16 * rolls(t * 7, seed, 3)), 7, 30));
    return way;
  };
  for (const [i, [deg, drift, to, r]] of ([
[33, -11, 0.14, 0.13], [36, 3, 0.1, 0.12], [35, 33, 0.8, 0.08], [31, -20, 0.5, 0.07], [38, -4, 0.45, 0.05], [71, -6, 0.3, 0.06], [73, 5, 0.16, 0.08],
    [84, 5, 0.4, 0.07], [88, -5, 0.24, 0.06], [104, 10, 0.3, 0.08], [107, -8, 0.42, 0.06], [131, -9, 0.2, 0.1], [134, 7, 0.12, 0.09], [150, 6, 0.3, 0.05],
  ] as const).entries()) down(deg, drift, to, r, i * 3 + 1);
  // Those that hang, some long, most of them short.
  for (let i = 0; i < 74; i++) {
    const deg = between(-8, 152);
    const v = between(0.72, 1);
    const [x, y, z] = inner(deg, v, -0.04);
    if (y > 2.6 && Math.abs(x - HOLE.x) < 0.75 && z < -2) continue;
    const long = Math.min(y - 2.3, between(0.18, 0.55) + (random() < 0.22 ? between(0.3, 0.8) : 0));
    if (long < 0.12) continue;
    const r = 0.012 + 0.018 * long + 0.006 * random();
    const [sx, sz] = [between(-0.16, 0.16), between(-0.1, 0.2)];
    parts.push(bent([[x, y, z], [x + sx * 0.7, y - long * 0.35, z + sz * 0.3], [x + sx * 0.4, y - long * 0.7, z + sz], [x + sx * 1.3, y - long, z + sz * 0.8]], (t) => r * (1 - 0.75 * t), 5, 7));
  }
  return [{ surface: "bark", geometry: toned(merged(parts), 0.98) }];
}

/** The hole the day comes through, and the light under it. */
function day(): Drawn[] {
  const round = (a: number, k: number): V2 => {
    const [c, n] = [Math.cos(a), Math.sin(a)];
    const r = HOLE.r * (1 + 0.16 * rolls(c * 2, 4, n * 2)) * k;
    return [HOLE.x + (c * r) / 0.92, HOLE.y + (n * r) / 1.15];
  };
  // Its edge stands a little proud of the wall, and it goes up through the earth from there.
  const RIM: readonly V2[] = [[1.42, -0.06], [1.3, 0.05], [1.1, 0.08], [0.92, 0.02]];
  const tunnel = sheet(56, 7, (u, v) => {
    const a = u * 2 * Math.PI;
    const row = Math.round(v * 7);
    const lump = 1 + 0.07 * rolls(Math.cos(a) * 3, row * 0.7, Math.sin(a) * 3);
    if (row < RIM.length) return wallAt(...round(a, RIM[row]![0] * lump), RIM[row]![1]);
    const [x, y, z] = wallAt(...round(a, 0.92 * lump));
    const back = (row - RIM.length + 1) / 4;
    return [HOLE.x + (x - HOLE.x) * (1 - 0.12 * back), y + 0.2 * back, z + (-3.95 - z) * back];
  }, { flip: true });
  const sky = sheet(32, 2, (u, v) => {
    const [x, y] = round(u * 2 * Math.PI, 1.1 * v);
    return [x, y + 0.18, -3.82];
  });
  // What falls through it, in the dust: thin veils one inside the other, so that it has no hard edge.
  const veils = [0.3, 0.48, 0.64, 0.78, 0.9, 1].map((k, i) => sheet(28, 6, (u, v) => {
    const a = u * 2 * Math.PI;
    const from = wallAt(...round(a, 0.8 * k));
    const wide = k * (1 + 0.12 * rolls(Math.cos(a) * 2, i * 3, Math.sin(a) * 2));
    const to: V3 = [FALL[0] + Math.cos(a) * 0.95 * wide, 0.05, FALL[1] - Math.sin(a) * 0.74 * wide];
    return [from[0] + (to[0] - from[0]) * v, from[1] + (to[1] - from[1]) * v, from[2] + (to[2] - from[2]) * v];
  }));
  return [{ surface: "earth", geometry: toned(tunnel, 0.95) }, { surface: "daylight", geometry: sky }, { surface: "daylightFall", geometry: merged(veils) }];
}

// ---- The yard.

/** A few blades of grass at the origin. */
function blades(high: number, n: number, seed: number): BufferGeometry {
  const points: number[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [hash3(seed, i, 1) * 6.28, hash3(seed, i, 2) * 6.28];
    const long = high * (0.55 + 0.45 * hash3(seed, i, 3));
    const [x, z] = [Math.cos(a) * high * 0.3 * hash3(seed, i, 4), Math.sin(a) * high * 0.3 * hash3(seed, i, 4)];
    const [u, w] = [Math.cos(b) * 0.013, Math.sin(b) * 0.013];
    const [tx, tz] = [x + Math.cos(a) * long * 0.45, z + Math.sin(a) * long * 0.45];
    // Both its sides.
    for (const s of [1, -1]) points.push(x - u * s, -0.01, z - w * s, x + u * s, -0.01, z + w * s, tx, long, tz);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  // They take the light as the ground does.
  g.setAttribute("normal", new BufferAttribute(new Float32Array(points.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
  return own(g);
}

function yard(): Drawn[] {
  const out: Drawn[] = [];
  const [nx, nz] = [84, 63];
  out.push({ surface: "earthSandy", geometry: toned(sheet(nx, nz, (u, v) => {
    const [x, z] = [(2 * u - 1) * X, (2 * v - 1) * Z];
    const edge = ease(0, 0.6, Math.min(X - Math.abs(x), Z - Math.abs(z)));
    return [x, 0.004 + edge * (0.012 + 0.01 * rolls(x * 1.3, 1, z * 1.3) + 0.005 * rolls(x * 4, 2, z * 4)), z];
  }), (x, _y, z) => {
    const near = Math.hypot(Math.max(0, Math.abs(x - 0.1) - 3.6), Math.max(0, -1.9 - z));
    // Trodden from the foot of the stair to the door.
    const t = Math.min(1, Math.max(0, (x - STAIR.foot) / (DOOR.x - STAIR.foot)));
    const path = Math.abs(z - (STAIR.z + 0.9 * Math.sin(t * Math.PI) ** 0.8 * 0.7 + (HOUSE.z + HOUSE.deep / 2 + 0.5 - STAIR.z) * t)) + 0.3 * rolls(x * 1.2, 9, z * 1.2);
    return (1.08 - 0.36 * ease(0, 1.6, near)) * (1 + 0.14 * ease(0.65, 0.15, path) * (x > STAIR.foot && x < DOOR.x + 0.3 ? 1 : 0)) * (1 + 0.2 * lit(x, z));
  }) });
  // Moss and grass, where the day falls and nowhere else.
  const random = mulberry32(818);
  const tufts: BufferGeometry[] = [];
  for (let i = 0; i < 640; i++) {
    const [a, r] = [random() * 6.283, random() ** 0.5 * 1.75];
    const [x, z] = [FALL[0] + Math.cos(a) * r, FALL[1] + (Math.sin(a) * r) / 1.15];
    if (random() > lit(x, z) * 1.15 || (x < STAIR.foot + 0.1 && Math.abs(z - STAIR.z) < 0.9)) continue;
    tufts.push(put(blades(0.07 + 0.13 * random() * lit(x, z), 6, i), [x, 0, z]));
  }
  out.push({ surface: "grass", geometry: toned(merged(tufts), 1.2) });
  const N = 72;
  out.push({ surface: "moss", geometry: toned(sheet(N, 7, (u, v) => {
    const a = u * 2 * Math.PI;
    const k = Math.max(0.002, v) * (0.98 + 0.2 * rolls(Math.cos(a) * 1.7, 5, Math.sin(a) * 1.7) + 0.07 * rolls(Math.cos(a) * 6, 5, Math.sin(a) * 6));
    const [x, z] = [FALL[0] + Math.cos(a) * k * 1.05, FALL[1] + Math.sin(a) * k * 0.9];
    return [x, 0.034 - 0.05 * v ** 5 + 0.012 * rolls(x * 4, 3, z * 4), z];
  }, { flip: true }), 1.1) });
  return out;
}

/** The way down, where it comes out: worn steps between dry-laid stones, a mouth with one long stone over it, and the dark they come from. */
function stair(): Drawn[] {
  const random = mulberry32(951);
  const between = (a: number, b: number) => a + (b - a) * random();
  const stones: Partial<Record<SurfaceId, BufferGeometry[]>> = {};
  const kinds: readonly SurfaceId[] = ["fieldstone", "granite", "fieldstoneDark", "fieldstone", "graniteRed", "granite"];
  const { z: mid, half, foot, tread, rise, steps, mouth } = STAIR;
  /** The daylight that is left in the mouth. */
  const light = (x: number) => 1 - 0.9 * ease(mouth + 0.05, mouth - 1.0, x);
  const lay = (g: BufferGeometry, tone = 1) => (stones[kinds[Math.floor(random() * kinds.length)]!] ??= []).push(toned(g, (x) => tone * light(x)));
  for (const side of [-1, 1]) {
    for (let y = -0.05; y < LINTEL + 0.9; ) {
      const high = between(0.14, 0.24);
      for (let x = TOP - between(0, 0.08); x < foot + 0.1; ) {
        const long = between(0.24, 0.56);
        const at = x + long / 2;
        // Along the open steps as high as a step above them, and up to the roof in the mouth.
        const top = at > mouth + 0.12 ? step(at) + 0.3 : LINTEL + (at < mouth - 0.4 ? 0.4 : 0.05);
        if (y + high / 2 < top) lay(put(hewn(long * 0.98, high * 0.99, 0.34, between(0.02, 0.045), between(0.012, 0.022)), [at, y + high / 2 + 0.02 * rolls(at, y, side), mid + side * (half + 0.17 + between(-0.02, 0.03))], [0, between(-0.05, 0.05), between(-0.03, 0.03)]), y < 0.1 ? 0.8 : 1);
        x += long * 0.97;
      }
      y += high * 0.96;
    }
    // Larger ones at the mouth's sides, and one at the stair's foot.
    for (let y = step(mouth) - 0.35, i = 0; y < LINTEL - 0.1; i++) {
      const high = between(0.3, 0.46);
      lay(put(hewn(0.42, high, 0.4, 0.05, 0.03), [mouth + 0.16 + between(-0.03, 0.03), y + high / 2, mid + side * (half + 0.2)], [0, between(-0.08, 0.08), 0]));
      y += high * 0.96;
    }
    lay(put(ball(0.25, [1.05, 0.95, 0.9], 0.2, 2), [foot + 0.1, 0.16, mid + side * (half + 0.2)], [0, side + 1, 0]));
  }
  const out: Drawn[] = Object.entries(stones).map(([surface, parts]) => ({ surface: surface as SurfaceId, geometry: merged(parts) }));
  out.push({ surface: "granite", geometry: put(hewn(0.56, 0.34, 2 * half + 1.05, 0.06, 0.035), [mouth + 0.12, LINTEL + 0.16, mid + 0.03], [0.02, 0.03, -0.04]) });
  const worn: BufferGeometry[] = [];
  for (let i = 0; i < steps; i++) {
    const g = hewn(tread + 0.12, rise + 0.06, 2 * half + 0.1, 0.035, 0.022);
    worn.push(toned(put(g, [foot - (i + 0.5) * tread - 0.03, (i + 1) * rise - (rise + 0.06) / 2 + 0.01, mid + between(-0.02, 0.02)], [between(-0.02, 0.02), between(-0.03, 0.03), between(-0.012, 0.012)]), (x) => light(x)));
  }
  out.push({ surface: "fieldstone", geometry: merged(worn) });
  // The roof over it, and nothing to be seen past the last step.
  const end = TOP - 0.02;
  out.push({ surface: "dark", geometry: merged([
    put(block(0.04, 2.7, 2 * half + 0.6), [end, LINTEL + 0.48 - 1.35, mid]),
    put(block(mouth - 0.4 - end, 0.05, 2 * half + 0.6), [(mouth - 0.4 + end) / 2, LINTEL + 0.48, mid]),
  ]) });
  return out;
}

// ---- The house.

const HOUSE = { x: 1.5, z: -1.5, wide: 3.9, deep: 3.0, top: 2.25, pitch: 0.8 };
/** Where its logs meet, and the window between two of those heights. */
const LINES = courses(0.06, HOUSE.top, 0.245, 71);
const WINDOW = { x: 2.42, wide: 0.66, low: LINES[4]!, high: LINES[7]! - 0.1 };
const DOOR = { x: 0.72, wide: 0.98, high: 1.97 };
const T = 0.13;
/** The entry behind the door: from the left wall to here, and this deep. */
const ENTRY = { to: 1.72, back: -1.55 };

/** The house, about the middle of its own floor. */
function house(): Drawn[] {
  const out: Drawn[] = [];
  const { wide, deep, top, pitch } = HOUSE;
  const [hx, hz] = [wide / 2, deep / 2];
  const [dx, wx] = [DOOR.x - HOUSE.x, WINDOW.x - HOUSE.x];
  const lines = LINES;
  const cross = between(lines);
  const past: V2 = [0.24, 0.24];
  const wall = { past, deep: T, foot: 0, tone: 1.12 };
  out.push(...logWall({ ...wall, runs: "x", at: hz, from: -hx, to: hx, lines, seed: 72, holes: [
    { from: dx - DOOR.wide / 2 - 0.05, to: dx + DOOR.wide / 2 + 0.05, low: 0, high: DOOR.high },
    { from: wx - WINDOW.wide / 2 - 0.05, to: wx + WINDOW.wide / 2 + 0.05, low: WINDOW.low, high: WINDOW.high + 0.1 },
  ] }));
  out.push(...logWall({ ...wall, runs: "x", at: -hz, from: -hx, to: hx, lines, seed: 73, sides: 8 }));
  const ridge = top + hz * Math.tan(pitch) + 0.1;
  for (const side of [-1, 1]) {
    out.push(...logWall({ ...wall, runs: "z", at: side * hx, from: -hz, to: hz, lines: cross, seed: 75 + side, sides: side < 0 ? 8 : 12 }));
    const reach = (y: number) => Math.max(0.12, (ridge - 0.16 - y) / Math.tan(pitch));
    out.push(...logWall({ ...wall, runs: "z", at: side * hx, from: -hz, to: hz, past: [0, 0], lines: courses(top, ridge - 0.3, 0.245, 78), ends: (y) => [-reach(y), reach(y)], seed: 78 + side }));
  }
  // The roof.
  const long = wide + 0.8;
  for (const back of [false, true]) {
    const down = (hz + (back ? 0.42 : 0.55)) / Math.cos(pitch);
    out.push(...pitched([...roofPoles({ long: long - 0.14, down: down - 0.05, seed: 80 + Number(back) }), ...thatchSlope({ long, down, seed: back ? 6 : 4, thick: 0.27, tone: 1.12 })], pitch, ridge, back));
  }
  out.push(...moved(thatchRidge({ long: long + 0.05, pitch, seed: 9, tone: 1.12 }), [0, ridge + 0.27 / Math.cos(pitch) - 0.11, 0]));
  // Door and window.
  out.push(...moved(frame({ wide: DOOR.wide, high: DOOR.high, deep: 0.34, plank: 0.15, lintel: 0.19, seed: 83 }), [dx, 0, hz]));
  out.push(...moved(plankDoor({ wide: DOOR.wide - 0.02, high: DOOR.high - 0.05, thick: 0.05, pull: [0.13, 0.95], seed: 84, tone: 0.9 }), [dx - DOOR.wide / 2 + 0.01, 0.04, hz + 0.03], [0, 0, 0], "door"));
  out.push(...moved(frame({ wide: WINDOW.wide, high: WINDOW.high - WINDOW.low, deep: 0.32, plank: 0.1, lintel: 0.12, sill: 0.08, seed: 85 }), [wx, WINDOW.low, hz]));
  const tall = WINDOW.high - WINDOW.low;
  out.push({ surface: "paneLit", geometry: put(hewn(WINDOW.wide + 0.06, tall, 0.012, 0.001, 0), [wx, WINDOW.low + tall / 2 + 0.03, hz + 0.03]) });
  out.push({ surface: "plankOld", geometry: merged([
    put(hewn(0.045, tall, 0.045, 0.006, 0.002), [wx, WINDOW.low + tall / 2 + 0.03, hz + 0.05]),
    put(hewn(WINDOW.wide, 0.045, 0.04, 0.006, 0.002), [wx, WINDOW.low + tall / 2 + 0.06, hz + 0.052]),
  ]) });
  // Inside the door: a floor of planks, log walls, and a second door, ajar, with light behind it.
  const [ex, ez] = [ENTRY.to - HOUSE.x, ENTRY.back - HOUSE.z];
  const planks: BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const w = (ex + hx) / 9;
    planks.push(put(hewn(w - 0.005, 0.04, hz - ez + 0.1, 0.006, 0.002), [-hx + (i + 0.5) * w, 0.012 + 0.004 * hash3(i, 1, 1), (hz + ez) / 2]));
  }
  out.push({ surface: "plankOld", geometry: toned(merged(planks), 0.8) });
  const inner = [0.35, 1.05] as const;
  out.push(...logWall({ runs: "x", at: ez, from: -hx, to: ex, lines, deep: 0.1, seed: 87, sides: 8, tone: 0.72, holes: [{ from: -hx + inner[0] - 0.05, to: -hx + inner[1] + 0.05, low: 0, high: 1.8 }] }));
  out.push(...logWall({ runs: "z", at: ex, from: ez, to: hz, lines: cross, deep: 0.1, seed: 88, sides: 8, tone: 0.72 }));
  const ix = -hx + (inner[0] + inner[1]) / 2;
  out.push(...moved(frame({ wide: inner[1] - inner[0], high: 1.8, deep: 0.24, plank: 0.1, lintel: 0.14, seed: 89 }), [ix, 0, ez]).map((d) => ({ ...d, geometry: toned(d.geometry, 0.75) })));
  out.push({ surface: "paneLit", geometry: put(hewn(inner[1] - inner[0] + 0.06, 1.8, 0.012, 0.001, 0), [ix, 0.9, ez - 0.06]) });
  out.push(...moved(plankDoor({ wide: 0.68, high: 1.76, seed: 90, tone: 0.7 }), [-hx + inner[0] + 0.24, 0.02, ez + 0.03]));
  out.push({ surface: "dark", geometry: put(hewn(ex + hx, 0.03, hz - ez, 0.002, 0), [(ex - hx) / 2, top - 0.05, (hz + ez) / 2]) });
  // Stones under its corners, and a flat one before the door.
  const stones: BufferGeometry[] = [];
  for (const [x, z, r] of [[-hx, hz, 0.24], [hx, hz, 0.26], [hx, -hz, 0.24], [-hx, -hz, 0.22], [0.35, hz, 0.16], [hx, 0, 0.17]] as const) stones.push(put(ball(r, [1.2, 0.6, 1.05], 0.16, 2), [x + Math.sign(x) * 0.08, 0.07, z + Math.sign(z) * 0.08], [0, x * 7 + z, 0]));
  stones.push(put(hewn(1.15, 0.07, 0.5, 0.03, 0.02), [dx, 0.005, hz + 0.44], [0, 0.04, 0]));
  out.push({ surface: "fieldstone", geometry: merged(stones) });
  return moved(out, [HOUSE.x, 0, HOUSE.z]);
}

// ---- What blocks her.

function yardBody(): BodyBox[] {
  const box = (xa: number, xb: number, ya: number, yb: number, za: number, zb: number, ...states: string[]): BodyBox => ({
    at: [(xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2],
    size: [xb - xa, yb - ya, zb - za],
    ...(states.length ? { in: states } : {}),
  });
  const { z, half, foot, tread, rise, steps, mouth } = STAIR;
  const [run, high] = [steps * tread, steps * rise];
  const long = Math.hypot(run, high);
  const thick = 0.3;
  const [hx, hz] = [HOUSE.wide / 2, HOUSE.deep / 2];
  const [l, r, b, f] = [HOUSE.x - hx, HOUSE.x + hx, HOUSE.z - hz, HOUSE.z + hz];
  const [dl, dr] = [DOOR.x - DOOR.wide / 2, DOOR.x + DOOR.wide / 2];
  const cheek = (side: number, xa: number, xb: number, top: number) => box(xa, xb, 0, top, z + (side < 0 ? -half - 0.34 : half), z + (side < 0 ? -half : half + 0.34));
  return [
    box(-X, X, -0.4, 0, -Z, Z),
    // The earth at the back, on the left with the stair's mouth in it, on the right, and in the two corners.
    box(-X, X, 0, 4, -Z, -3.45),
    box(-X, -4.45, 0, 4, -3.45, z - half),
    box(-X, -4.4, 0, 4, z + half, 2.1),
    box(-X, -4.1, 0, 1.4, 2.1, 3.3),
    box(4.75, X, 0, 4, -3.45, -0.4),
    box(4.8, X, 0, 1.4, -0.4, 3),
    box(-4.45, -3.75, 0, 4, -3.45, -2.75),
    box(4.05, 4.75, 0, 4, -3.45, -2.75),
    // The stair, the stones along it, and where it ends.
    { at: [foot - run / 2 - ((high / long) * thick) / 2, high / 2 - ((run / long) * thick) / 2, z], size: [long, thick, 2 * half], slope: { down: "+x", degrees: (Math.atan2(high, run) * 180) / Math.PI } },
    ...[-1, 1].flatMap((side) => [cheek(side, foot - 0.45, foot + 0.2, 0.5), cheek(side, foot - 0.9, foot - 0.45, 0.85), cheek(side, mouth - 0.05, foot - 0.9, 1.25)]),
    box(-X, TOP + 0.12, 0, 4, z - half, z + half),
    // The house: its walls, the shut door or the leaf inside, and what is behind the entry.
    box(l - T, l + T, 0, HOUSE.top, b, f + T),
    box(l + T, dl, 0, HOUSE.top, f - T, f + T),
    box(dr, r + T, 0, HOUSE.top, f - T, f + T),
    box(l + T, r + T, 0, HOUSE.top, b - T, ENTRY.back + 0.12),
    box(ENTRY.to - 0.1, r + T, 0, HOUSE.top, ENTRY.back + 0.12, f - T),
    box(dl, dr, 0, HOUSE.top, f - 0.05, f + 0.1, "rest"),
    box(dl - 0.06, dl + 0.05, 0, DOOR.high, f - DOOR.wide, f - T, "open"),
  ];
}

const muis = (id: number) => `https://www.muis.ee/museaalview/${id}`;
const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`;

const underYard: MadeThing = {
  id: "under-yard",
  name: "Yard under the ground",
  category: "terrain",
  settings: ["yard", "forest"],
  draw: () => [...yard(), ...hill(), ...roots(), ...day(), ...stair(), ...house()],
  states: {
    rest: { label: "Shut" },
    open: { label: "The house open", parts: { door: { about: [DOOR.x - DOOR.wide / 2 + 0.01, 0, HOUSE.z + HOUSE.deep / 2 + 0.02], turn: [0, 1.6, 0] } }, seconds: 1.1 },
  },
  body: yardBody(),
  references: [
    { title: "Keava rüütlimõisa peahoone kelder", maker: "Toivo Laan", year: "2012", collection: "Wikimedia Commons", url: commons("Keava_rüütlimõisa_peahoone_kelder.JPG"), licence: "CC BY-SA 3.0 ee", took: "A dark room under the ground with one pale hole far back in it, and green only where daylight reaches" },
    { title: "Kasti kelder", maker: "Marrx", year: "2011", collection: "Wikimedia Commons", url: commons("Kasti_kelder.jpg"), licence: "public domain", took: "Walls of flat stones in uneven courses, turf hanging over the edge, and how black it is inside" },
    { title: "Vanatalo talu, aida vasak esinurk (koerakaelatehnikas), EVM N 264:42", maker: "Vahur Lindunen", year: "1979", collection: "Estonian Open Air Museum", url: muis(2919736), licence: "none stated", took: "The house's corners: round logs notched over each other, with their ends sticking out" },
    { title: "Suitsutare, Setumaa, ERM Fk 669:3", maker: "Viktor Reier", year: "1903", collection: "Eesti Rahva Muuseum", url: muis(675284), licence: "CC BY 4.0", took: "A low dwelling of round logs under a large thatched roof, a small window with four panes, and field stones along its foot" },
  ],
  changed: "The cellar's vault became bare earth. The house is smaller than a farm's dwelling, its roof has gables and not hips, and its thatch and logs are in better order. The stair has the stones, the width and the steps of the way down under a stone.",
  guessed: "That it looks like the inside of a hill, how high the earth comes and where it stands open, the roots, the shaft of light and the grass under it. The entry behind the door and the lit room past it. No reference shows a world under the ground.",
};

export default [underYard];
