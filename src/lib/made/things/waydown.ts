// A way to the world under the ground, hidden under a stone: an old earth cellar, a front of rough
// fieldstones in a long grassy mound, with a plank door in it and a great flat stone leaning on the
// door. Steps go down behind the door and end in the dark.

import { BufferAttribute, BufferGeometry } from "three";
import { hash3, mulberry32 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { clipped } from "../house";
import { box as block, cut, grained, hewn, merged, own, put, sheet, type Drawn, type V2, type V3 } from "../kit";
import { plankDoor, toned } from "../logs";
import type { SurfaceId } from "../surfaces";
import { tuft } from "./folded";
import { boulder, commons, ease, rolls, shaded } from "./shore";

/** Half the ground it brings. */
const [LONG, DEEP] = [5.3, 5];
/** Where the front stands, how thick it is, and half its length between the boulders. */
const FRONT = 1.15;
const THICK = 0.5;
const WALL = 1.95;
/** The doorway between its posts: half its width, the height of its head and of its sill, and how wide a post is. */
const DOOR = { half: 0.5, high: 1.72, sill: 0.07, post: 0.11 };
/** The hole in the stones that the posts stand in, and the lintel's underside, top and two ends. */
const HOLE = DOOR.half + DOOR.post + 0.02;
const LINTEL = { under: 1.82, top: 2.2, left: -1.12, right: 0.98 };
/** The stair, from just behind the sill to where it ends, how far down that is, and the wall behind that. */
const STAIR = { half: 0.55, from: FRONT - 0.18, to: FRONT - 3.3, steps: 13, down: 2.4 };
const END = STAIR.to - 0.75;

/** How high the stair is at `z`, as a slope, and the roof over it. */
const stair = (z: number) => -STAIR.down * Math.min(1, Math.max(0, (STAIR.from - z) / (STAIR.from - STAIR.to)));
const roof = (z: number) => LINTEL.under + 0.02 + Math.min(0, stair(z) - stair(FRONT - THICK)) * 0.78;

/** The daylight that gets in at the door: less the further in and the deeper down. */
const light = (_: number, y: number, z: number) => 1 - 0.95 * ease(0.3, 2.5, FRONT - z + 0.5 * Math.max(0, -y));

// ---- The mound.

/** Where its round back begins, and how far out its foot is, to the side and behind. */
const ROUND = -0.7;
const FOOT = { side: 4.95, back: 4.15 };

/** How high the mound is: a long back that the front cuts off, steep in the middle, with a gentle foot. */
function mound(x: number, z: number): number {
  const at = Math.min(z, FRONT);
  const behind = Math.max(0, ROUND - at) / FOOT.back;
  const r = ((Math.abs(x) / FOOT.side) ** 2.2 + behind ** 2.2) ** (1 / 2.2) * (1 + 0.05 * rolls(x * 0.6, 3, at * 0.6));
  const top = 2.38 + 0.24 * ease(FRONT, FRONT - 1.5, at);
  return top * (0.78 * ease(0.86, 0.14, r) + 0.22 * ease(1, 0.25, r)) * (1 + 0.035 * rolls(x * 1.1, 6, at * 1.1));
}
/** 1 where the front and the boulders hold the mound up, 0 past them, where it comes down to the ground by itself. */
const held = (x: number) => ease(3.8, 3.25, Math.abs(x));
/** The line it is cut off along: over the front, and a little behind the middles of the boulders. */
const line = (x: number) => FRONT - 0.02 + 0.03 * rolls(x * 2.3, 14, 1) - 0.14 * ease(1.9, 2.3, Math.abs(x)) * held(x);
/** The front's top, a little under the turf. */
const topAt = (x: number) => mound(x, FRONT) - 0.03;

/** Small rises in the turf, none at the rim, where it meets the ground round it, and hardly any before the door. */
const hummocks = (x: number, z: number) => (0.022 * rolls(x * 2.3, 6, z * 2.3) + 0.02 * rolls(x * 0.9, 8, z * 0.9)) * ease(0, 0.8, Math.min(LONG - Math.abs(x), DEEP - Math.abs(z))) * (1 - 0.8 * ease(1.5, 0.7, Math.hypot(x, (z - FRONT) * 0.7)) * ease(FRONT - 0.3, FRONT, z));
/** The ground's height: behind the line the mound, and before it the flat ground. */
function ground(x: number, z: number): number {
  const at = line(x);
  if (z <= at) return mound(x, z) + hummocks(x, z);
  return mound(x, at) * (1 - held(x)) * ease(at + 1.9, at, z) + 0.05 * held(x) * ease(1.3, 1.9, Math.abs(x)) * ease(at + 1.4, at + 0.3, z) + hummocks(x, z);
}

/** The turf over it all, in one piece: over the mound, folded over the front's top, down behind the stones, and out over the ground before them. */
function turf(): BufferGeometry {
  const [ACROSS, BACK, BEFORE, LIP] = [80, 24, 13, 6];
  const rows = BACK + LIP + BEFORE;
  const at = (i: number, j: number): V3 => {
    const x = i === 0 ? -LONG - 0.03 : i === ACROSS ? LONG + 0.03 : -LONG + (2 * LONG * i) / ACROSS;
    const rim = i === 0 || i === ACROSS;
    const [z0, s] = [line(x), held(x)];
    if (j === 0) return [x, -0.008, -DEEP - 0.03];
    if (j === rows) return [x, -0.008, DEEP + 0.03];
    if (j <= BACK) {
      const z = z0 - (z0 + DEEP) * (1 - (j - 1) / (BACK - 1)) ** 1.25;
      return [x, rim ? -0.008 : ground(x, z), z];
    }
    const k = j - BACK;
    if (k < LIP) {
      // Over the edge, back under itself, and down.
      const high = ground(x, z0);
      const hang = 0.05 + 0.05 * rolls(x * 3.1, 15, 2) + 0.03 * rolls(x * 9, 15, 4);
      const [z, y] = ([[0.09, 0.02], [0.13, 0.07 + hang], [0.06, 0.1 + hang], [-0.28, 0.14 + hang], [-0.26, 0]] as const)[k - 1]!;
      const before = ground(x, z0 + 0.01 * k);
      return [x, rim ? -0.008 : k === LIP - 1 ? before * (1 - s) - 0.05 * s : before * (1 - s) + (high - y) * s, z0 + 0.01 * k * (1 - s) + z * s];
    }
    const from = z0 + 0.06 - 0.16 * s;
    const z = from + (DEEP - from) * ((k - LIP) / (BEFORE - 1)) ** 1.35;
    // Under the boulders and the front it goes on, level.
    return [x, rim ? -0.008 : ground(x, Math.max(z, z0 + 0.01)), z];
  };
  const points: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= ACROSS; i++) points.push(...at(i, j));
  const faces: number[] = [];
  const w = ACROSS + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < ACROSS; i++) {
    const x = Math.max(Math.abs(points[(j * w + i) * 3]!), Math.abs(points[(j * w + i + 1) * 3]!));
    // The front has a body of its own there, and the door a way through.
    if (j >= BACK + 4 && j < BACK + LIP && x < WALL - 0.05) continue;
    const [a, b, c, d] = [j * w + i, j * w + i + 1, (j + 1) * w + i, (j + 1) * w + i + 1];
    faces.push(a, c, b, b, c, d);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setIndex(faces);
  // Greener in some places than in others.
  return shaded(own(g), (x, y, z) => 0.94 + 0.16 * rolls(x * 0.8, y, z * 0.8) + 0.08 * rolls(x * 3, y * 3, z * 3));
}

// ---- The stones.

/** Moss on a stone where `much` is above 0, which is given a place and how far up the stone faces there. It lies on the stone's own faces, thin at its edge. */
function mossOn(g: BufferGeometry, much: (x: number, y: number, z: number, up: number) => number): BufferGeometry {
  const [at, normal] = [g.getAttribute("position"), g.getAttribute("normal")];
  // A point, which way the stone faces there, and how much moss.
  type P = readonly [x: number, y: number, z: number, u: number, v: number, w: number, m: number];
  const mix = (a: P, b: P, k: number) => a.map((n, i) => n + (b[i]! - n) * k) as unknown as P;
  const half = (a: P, b: P): P => {
    const [x, y, z, u, v, w] = mix(a, b, 0.5);
    return [x, y, z, u, v, w, much(x, y, z, v)];
  };
  const points: number[] = [];
  const ways: number[] = [];
  const add = (corners: readonly P[], again: boolean): void => {
    const some = corners.some((p) => p[6] > 0);
    if (!some && !again) return;
    if (again && (!some || corners.some((p) => p[6] <= 0))) {
      if (corners.every((p) => p[6] < -0.25)) return;
      // Where it ends it is cut finer.
      const [a, b, c] = corners as [P, P, P];
      const [d, e, f] = [half(a, b), half(b, c), half(c, a)];
      for (const part of [[a, d, f], [d, b, e], [f, e, c], [d, e, f]]) add(part, false);
      return;
    }
    const kept: P[] = [];
    corners.forEach((p, i) => {
      const q = corners[(i + 1) % 3]!;
      if (p[6] > 0) kept.push(p);
      if (p[6] > 0 !== q[6] > 0) kept.push(mix(p, q, p[6] / (p[6] - q[6])));
    });
    for (let i = 1; i + 1 < kept.length; i++) for (const [x, y, z, u, v, w, m] of [kept[0]!, kept[i]!, kept[i + 1]!]) {
      const out = 0.002 + 0.016 * ease(0, 0.22, m);
      points.push(x + u * out, y + v * out, z + w * out);
      ways.push(u, v, w);
    }
  };
  for (let i = 0; i < at.count; i += 3) {
    add([i, i + 1, i + 2].map((k): P => [at.getX(k), at.getY(k), at.getZ(k), normal.getX(k), normal.getY(k), normal.getZ(k), much(at.getX(k), at.getY(k), at.getZ(k), normal.getY(k))]), true);
  }
  const made = new BufferGeometry();
  made.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  made.setAttribute("normal", new BufferAttribute(new Float32Array(ways), 3));
  return own(made);
}

/** The boulders that hold the bank on both sides of the front: x, y, z, how large, how wide, high and deep against that, a turn, and what it is. */
const BOULDERS: readonly [number, number, number, number, V3, number, SurfaceId][] = [
  [2.5, 0.42, FRONT + 0.12, 0.6, [1.05, 0.86, 0.8], 0.3, "granite"],
  [2.32, 1.18, FRONT - 0.04, 0.42, [1.05, 0.84, 0.86], 1.7, "stoneBurnt"],
  [2.94, 0.96, FRONT - 0.12, 0.27, [1.15, 0.9, 1], 2.2, "graniteRed"],
  [3.36, 0.2, FRONT + 0.12, 0.42, [1.05, 0.9, 0.85], 0.9, "stoneBurnt"],
  [-2.42, 0.36, FRONT + 0.1, 0.52, [1.08, 0.9, 0.82], 2.6, "stoneBurnt"],
  [-2.36, 1.14, FRONT - 0.06, 0.45, [1.08, 0.86, 0.82], 0.5, "granite"],
  [-3.2, 0.32, FRONT + 0.06, 0.5, [1.02, 0.88, 0.8], 1.4, "granite"],
  [-2.98, 0.98, FRONT - 0.14, 0.26, [1.2, 0.85, 1], 0.2, "graniteRed"],
];
/** Those that have come off it and lie in the grass: where, how large, and what it is. */
const LOOSE: readonly [number, number, number, SurfaceId][] = [
  [-1.92, FRONT + 0.98, 0.2, "granite"], [-2.62, FRONT + 1.02, 0.13, "stoneBurnt"], [-3.55, FRONT + 0.95, 0.24, "stoneBurnt"], [3.9, FRONT + 0.72, 0.2, "granite"], [1.72, FRONT + 0.36, 0.13, "stoneBurnt"],
  [-4.2, 3.55, 0.17, "granite"], [4.4, 3.9, 0.12, "stoneBurnt"], [4.05, -1.4, 0.18, "granite"], [-1.62, FRONT + 0.32, 0.1, "graniteRed"],
];

/** The shapes of the stones in the front: rough rows of unlike ones, each reaching halfway to its neighbours, round the doorway and the lintel. */
function shapes(): V2[][] {
  const random = mulberry32(72);
  const between = (a: number, b: number) => a + (b - a) * random();
  // They are wider than high: halfway is measured with heights drawn out by this much.
  const FLAT = 1.28;
  const seeds: V2[] = [];
  // Beside the door the longest and the squarest.
  for (const side of [-1, 1]) for (let y = 0.2, k = side; y < LINTEL.under; k++) {
    seeds.push([side * (HOLE + (k % 2 === 0 ? between(0.15, 0.21) : between(0.27, 0.36))), y]);
    y += between(0.27, 0.44);
  }
  for (let y = 0.17; y < 2.6; y += between(0.31, 0.38)) for (let x = -WALL - 0.1 + between(0, 0.3); x < WALL + 0.2; x += between(0.36, 0.62)) {
    const p: V2 = [x, y + between(-0.09, 0.09)];
    if (Math.abs(x) < HOLE + 0.42 && y < LINTEL.under) continue;
    if (p[0] > LINTEL.left - 0.08 && p[0] < LINTEL.right + 0.08 && p[1] > LINTEL.under - 0.1 && p[1] < LINTEL.top + 0.08) continue;
    if (p[1] < topAt(x) - 0.06) seeds.push(p);
  }
  const out: V2[][] = [];
  for (const [x, y] of seeds) {
    let s: V2[] = [[-WALL - 0.12, -0.12], [WALL + 0.12, -0.12], [WALL + 0.12, 2.6], [-WALL - 0.12, 2.6]];
    /** Keeps the side of the line through `p` that `n` points away from. */
    const keep = (p: V2, n: V2) => {
      const [tx, ty] = [-n[1], n[0]];
      s = clipped(s, [[p[0] - tx * 9, p[1] - ty * 9], [p[0] + tx * 9, p[1] + ty * 9], [p[0] - n[0] * 9, p[1] - n[1] * 9]]);
    };
    const unit = (nx: number, ny: number): V2 => [nx / Math.hypot(nx, ny), ny / Math.hypot(nx, ny)];
    for (const [u, v] of seeds) if (u !== x || v !== y) keep([(x + u) / 2, (y + v) / 2], unit(u - x, (v - y) * FLAT ** 2));
    const side = Math.sign(x);
    for (const u of [-0.6, -0.3, 0, 0.3, 0.6]) keep([x + u, topAt(x + u)], unit((topAt(x + u - 0.1) - topAt(x + u + 0.1)) / 0.2, 1));
    if (y > LINTEL.top && x > LINTEL.left && x < LINTEL.right) keep([0, LINTEL.top + 0.012], [0, -1]);
    else if (x < LINTEL.left || x > LINTEL.right ? y > LINTEL.under - 0.25 && y < LINTEL.top + 0.15 : y > LINTEL.under) keep([side > 0 ? LINTEL.right + 0.015 : LINTEL.left - 0.015, 0], [-side, 0]);
    else {
      keep([side * HOLE, 0], [-side, 0]);
      if (x > LINTEL.left - 0.2 && x < LINTEL.right + 0.2) keep([0, LINTEL.under - 0.012], [0, 1]);
    }
    if (s.length > 2) out.push(s);
  }
  return out;
}

/** A fieldstone set in the front, seen from +z: its corners worn round, its face broken off in two or three planes, `proud` of the mortar. */
function setStone(shape: readonly V2[], proud: number, seed: number, around = 14): BufferGeometry {
  const n = shape.length;
  const [cx, cy] = [shape.reduce((m, p) => m + p[0], 0) / n, shape.reduce((m, p) => m + p[1], 0) / n];
  // Its outline is gone round as an oval's is, so that a long stone keeps its corners.
  const [wide, high] = [Math.max(...shape.map((p) => Math.abs(p[0] - cx))), Math.max(...shape.map((p) => Math.abs(p[1] - cy)))];
  const edges = shape.map(([x, y], i) => {
    const [u, v] = shape[(i + 1) % n]!;
    const long = Math.hypot(u - x, v - y) || 1;
    const [nx, ny] = [(v - y) / long, (x - u) / long];
    return [nx, ny, Math.max(0.02, nx * (x - cx) + ny * (y - cy) - 0.008)] as const;
  });
  const planes = Array.from({ length: 3 }, (_, k) => [(hash3(seed, k, 1.5) - 0.5) * 0.66, (hash3(seed, k, 2.5) - 0.5) * 0.66, proud * (0.86 + 0.3 * hash3(seed, k, 3.5))] as const);
  const face = (x: number, y: number) => Math.min(...planes.map(([u, v, d]) => d + u * (x - cx) + v * (y - cy))) + 0.007 * rolls(x * 9, y * 9, seed);
  const points: number[] = [];
  for (const [k, deep] of [[1, -1], [1, 0.42], [0.93, 0.78], [0.8, 0.97], [0.42, 1]] as const) {
    for (let i = 0; i < around; i++) {
      const a = ((i + 0.3 * hash3(seed, i, 7)) / around) * 2 * Math.PI;
      const [c, s] = [Math.cos(a) * wide, Math.sin(a) * high];
      const r = edges.reduce((m, [nx, ny, d]) => m + Math.max(0, (nx * c + ny * s) / d) ** 13, 0) ** (-1 / 13) * k * (1 + 0.05 * (hash3(seed, i, 4) - 0.5));
      const [x, y] = [cx + c * r, cy + s * r];
      points.push(x, y, deep < 0 ? -0.05 : Math.max(0.02, face(x, y)) * deep);
    }
  }
  points.push(cx, cy, Math.max(0.02, face(cx, cy)));
  const faces: number[] = [];
  for (let r = 0; r < 4; r++) for (let i = 0; i < around; i++) {
    const [a, b] = [r * around + i, r * around + ((i + 1) % around)];
    faces.push(a, b, a + around, b, b + around, a + around);
  }
  for (let i = 0; i < around; i++) faces.push(4 * around + i, 4 * around + ((i + 1) % around), 5 * around);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setIndex(faces);
  return own(grained(g, seed, 0.14));
}

/** Damp at its foot, and shaded under the turf. */
const weathered = (x: number, y: number) => 0.88 * (0.72 + 0.28 * ease(0, 0.7, y)) * (0.8 + 0.2 * ease(0, 0.3, topAt(x) - y));

/** The front: its stones, the lintel, the mortar behind them, the sill and the door's posts and head. */
function front(): Drawn[] {
  const FACE = FRONT - 0.07;
  const stones: Partial<Record<SurfaceId, BufferGeometry[]>> = { fieldstone: [], fieldstoneDark: [], fieldstoneRed: [], granite: [] };
  const moss: BufferGeometry[] = [];
  const lay = (kind: SurfaceId, g: BufferGeometry, ragged = 0.2) => {
    stones[kind]!.push(shaded(put(g, [0, 0, FACE]), (x, y) => (kind === "fieldstoneRed" ? 0.84 : 1) * weathered(x, y)));
    moss.push(mossOn(g, (x, y, z, up) => up * 0.55 + 0.5 * ease(0.75, 0.05, topAt(x) - y) - 0.62 + 2 * ragged * rolls(x * 2.6, y * 2.6, 5) + ragged * rolls(x * 12, y * 12, z * 12)));
  };
  shapes().forEach((s, i) => {
    const n = hash3(i, 9.1, 4.4);
    const kind: SurfaceId = n < 0.3 ? "fieldstone" : n < 0.62 ? "granite" : n < 0.9 ? "fieldstoneDark" : "fieldstoneRed";
    lay(kind, setStone(s, 0.11 + 0.05 * hash3(i, 1, 1), i + 300));
  });
  const [l, r] = [LINTEL.left, LINTEL.right];
  // One long rough stone over the door, thicker at one end.
  const lintel: V2[] = [[l, LINTEL.under + 0.01], [r - 0.04, LINTEL.under], [r, LINTEL.top - 0.09], [r - 0.3, LINTEL.top - 0.02], [-0.2, LINTEL.top], [l + 0.05, LINTEL.top - 0.05]];
  lay("granite", setStone(lintel, 0.18, 71, 48), 0.06);
  const out: Drawn[] = Object.entries(stones).map(([surface, parts]) => ({ surface: surface as SurfaceId, geometry: merged(parts) }));
  out.push({ surface: "moss", geometry: toned(merged(moss), 0.78) });

  const top = Array.from({ length: 25 }, (_, i): V2 => {
    const x = WALL - (2 * WALL * i) / 24;
    return [x, topAt(x) - 0.1];
  });
  out.push({ surface: "mortar", geometry: shaded(put(cut([[-WALL, -0.15], [-HOLE, -0.15], [-HOLE, LINTEL.under + 0.01], [HOLE, LINTEL.under + 0.01], [HOLE, -0.15], [WALL, -0.15], ...top], THICK - 0.07), [0, 0, FRONT - 0.07 - (THICK - 0.07) / 2]), (x, y) => 0.62 * weathered(x, y)) });

  // The sill, one worn flat stone, and the door's frame, black with age.
  out.push({ surface: "granite", geometry: put(hewn(2 * HOLE + 0.02, 0.2, 0.34, 0.03, 0.012), [0, DOOR.sill - 0.1, FRONT - 0.01]) });
  const frame = [-1, 1].map((side) => put(hewn(DOOR.post, DOOR.high + 0.1, 0.2, 0.014, 0.006), [side * (DOOR.half + DOOR.post / 2), DOOR.high / 2 + 0.04, FRONT - 0.08], [0, 0, side * 0.004]));
  frame.push(put(hewn(2 * HOLE, 0.11, 0.21, 0.014, 0.006), [0, DOOR.high + 0.055, FRONT - 0.085]));
  out.push({ surface: "woodDark", geometry: merged(frame) });
  return out;
}

function bank(): Drawn[] {
  const random = mulberry32(5151);
  const between = (a: number, b: number) => a + (b - a) * random();
  const out: Drawn[] = [{ surface: "grass", geometry: turf() }];

  const stones: Partial<Record<SurfaceId, BufferGeometry[]>> = { stoneBurnt: [], granite: [], graniteRed: [] };
  const moss: BufferGeometry[] = [];
  BOULDERS.forEach(([x, y, z, r, scale, turn, surface], i) => {
    const g = shaded(put(boulder(r, scale, i + 20, r > 0.4 ? 4 : 3), [x, y, z], [0, turn > 1.5 ? turn - 1.5 : turn * 0.3, 0.1 * Math.sin(i * 2.1)]), (px, h, pz) => (surface === "graniteRed" ? 0.78 : 0.92) * (0.66 + 0.24 * ease(0, 0.6, h)) * (1 + 0.2 * rolls(px * 2.6, h * 2.6, pz * 2.6)));
    stones[surface]!.push(g);
    moss.push(mossOn(g, (px, py, pz, up) => up - 0.86 + 0.42 * rolls(px * 3.2, py * 3.2, pz * 3.2) + 0.2 * rolls(px * 11, py * 11, pz * 11)));
  });
  LOOSE.forEach(([x, z, r, surface], i) => stones[surface]!.push(toned(put(boulder(r, [1.15, 0.78, 1], i + 60, r > 0.15 ? 2 : 1), [x, ground(x, z) + r * 0.24, z], [0, i * 1.3, 0]), 0.84)));
  for (const [surface, parts] of Object.entries(stones)) out.push({ surface: surface as SurfaceId, geometry: merged(parts) });
  out.push({ surface: "moss", geometry: toned(merged(moss), 0.8) });

  // Long grass over the front and on the mound's back, some of it dry, and short grass round it.
  const green: BufferGeometry[] = [];
  const dry: BufferGeometry[] = [];
  const grow = (g: BufferGeometry, share: number) => (random() < share ? dry : green).push(g);
  for (let i = 0; i < 190; i++) {
    const x = between(-3.5, 3.5);
    const z = line(x) + 0.05 - 0.8 * random() ** 1.6;
    grow(put(tuft(between(0.22, 0.48) * (0.5 + 0.5 * held(x)), 5, i, 0.6, 0.014), [x, ground(x, Math.min(z, line(x))) - 0.005, z]), 0.3);
  }
  // What hangs down over the stones.
  for (let i = 0; i < 80; i++) {
    const x = between(-3.3, 3.3);
    grow(put(tuft(between(0.14, 0.3), 4, i + 300, 0.7, 0.013), [x, ground(x, line(x)) - between(0.01, 0.07), line(x) + 0.09], [between(1.3, 2.3), 0, between(-0.3, 0.3)]), 0.4);
  }
  for (let i = 0; i < 420; i++) {
    const [x, z] = [between(-4.9, 4.9), between(-4.7, FRONT - 0.6)];
    const high = mound(x, z);
    if (high < 0.3 && i % 3) continue;
    grow(put(tuft(between(0.14, 0.26) + 0.22 * ease(0.3, 1.8, high), 4, i + 500, 0.7, 0.016), [x, ground(x, z) - 0.005, z]), 0.2);
  }
  for (let i = 0; i < 80; i++) {
    const [x, z] = [between(-5, 5), between(FRONT + 0.3, 4.8)];
    if (Math.abs(x) < 0.85 && z < 3) continue;
    if (x < 0 && x > -1.8 && z < FRONT + 1.05) continue;
    grow(put(tuft(between(0.08, 0.17), 4, i + 800, 0.75, 0.013), [x, ground(x, z) - 0.005, z]), 0.08);
  }
  // Grass at the foot of the stones, on the side the door doesn't swing over.
  for (let i = 0; i < 60; i++) {
    const x = (i % 2 ? 1 : -1) * between(i % 2 ? 0.72 : 1.75, 3.9);
    const z = line(x) + (Math.abs(x) < WALL ? between(0.1, 0.24) : between(0.42, 0.72));
    green.push(put(tuft(between(0.14, 0.34), 5, i + 950, 0.6, 0.013), [x, ground(x, z) - 0.005, z]));
  }
  out.push({ surface: "grass", geometry: merged(green) }, { surface: "hayDry", geometry: toned(merged(dry), 0.72) });
  return out;
}

/** The outline of the great stone, before its edges are worn, for halves of its width and length of 1: no side is straight on to another, and a corner is gone. */
const OUTLINE: readonly V2[] = [[-0.92, -0.62], [-0.55, -1], [0.62, -0.93], [0.97, -0.55], [1, 0.5], [0.86, 1], [-0.8, 0.96], [-1, 0.3]];

/** How much of the great stone's upper face has come off in thin layers at a place, for halves of its width and length of 1: each is gone on one side of a ragged line. */
const gone = (x: number, z: number) =>
  ([[0.8, 0.6, 0.4, 0.4], [-0.62, 0.78, 0.55, 0.34], [0.95, -0.3, 0.66, 0.46]] as const).reduce((sum, [u, w, d, deep], i) => sum + deep * ease(0, 0.045, u * x + w * z - d + 0.2 * rolls(x * 2.1, i + 31, z * 2.1) + 0.06 * rolls(x * 8, i + 31, z * 8)), 0);

/** A great flat stone about its middle, `wide` along x, `long` along z: split off along its bed, its upper face broken away in thin layers, its edges chipped. */
function flag(wide: number, long: number, thick: number, around = 78): BufferGeometry {
  const sides = OUTLINE.map(([x, z], i) => {
    const [u, w] = OUTLINE[(i + 1) % OUTLINE.length]!;
    const far = Math.hypot(u - x, w - z);
    const [nx, nz] = [(w - z) / far, (x - u) / far];
    return [nx, nz, nx * x + nz * z] as const;
  });
  const ROWS: readonly V2[] = [[0.001, 1], [0.14, 1], [0.27, 1], [0.39, 1], [0.5, 1], [0.6, 1], [0.7, 1], [0.79, 1], [0.87, 1], [0.945, 1], [0.985, 0.9], [1, 0.6], [0.99, -0.1], [0.98, -0.75], [0.93, -1], [0.001, -1]];
  return sheet(around, ROWS.length - 1, (u, v) => {
    const a = u * 2 * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [k, y] = ROWS[Math.round(v * (ROWS.length - 1))]!;
    const reach = sides.reduce((m, [nx, nz, d]) => m + Math.max(0, (nx * c + nz * s) / d) ** 26, 0) ** (-1 / 26);
    const chips = k ** 4 * (0.045 * rolls(c * 3, y * 0.7, s * 3) + 0.03 * rolls(c * 9, y * 1.5, s * 9) + 0.014 * rolls(c * 21, y * 3, s * 21));
    const [nx, nz] = [c * reach * k * (1 - chips), s * reach * k * (1 - chips)];
    const face = y > 0 ? -gone(nx, nz) + 0.1 * rolls(nx * 2, 9, nz * 2) + 0.05 * rolls(nx * 7, 9, nz * 7) : 0.15 * rolls(nx * 2, 19, nz * 2);
    return [(nx * wide) / 2, (thick / 2) * (y + (y > 0 ? y * face : -y * face)), (nz * long) / 2];
  }, { flip: true });
}

// ---- The stair.

/** The walls of the stair, the steps and the roof over them. */
function descent(): Drawn[] {
  const random = mulberry32(818);
  const between = (a: number, b: number) => a + (b - a) * random();
  const { half, from, to, steps: STEPS, down } = STAIR;
  const stones: Partial<Record<SurfaceId, BufferGeometry[]>> = { fieldstone: [], granite: [], fieldstoneDark: [] };
  const kinds: readonly SurfaceId[] = ["fieldstone", "granite", "fieldstoneDark", "granite"];
  const start = FRONT - 0.18;
  for (const side of [-1, 1]) {
    // Dry-laid, in courses that aren't quite level, from under the steps to the roof.
    for (let y = -2.55; y < LINTEL.under; ) {
      const high = between(0.16, 0.29);
      for (let z = END - 0.1 - between(0, 0.2); z < start - 0.05; ) {
        const long = Math.min(between(0.3, 0.7) * (z < -0.9 ? 1.5 : 1), start - z);
        const mid = z + long / 2;
        // Further in there is nothing to see but the dark.
        if (light(0, y + high / 2, mid) > 0.052 && y + high / 2 > stair(mid) - 0.32 && y + high / 2 < Math.min(roof(mid) + 0.14, LINTEL.under)) {
          const g = hewn(0.32, high * 0.99, long * 0.98, between(0.025, 0.05), between(0.012, 0.024));
          stones[kinds[Math.floor(random() * kinds.length)]!]!.push(shaded(put(g, [side * (half + 0.15 + between(-0.02, 0.025)), y + high / 2, mid], [between(-0.03, 0.03), between(-0.06, 0.06), 0]), (x, h, w) => 0.74 * light(x, h, w)));
        }
        z += long * 0.97;
      }
      y += high * 0.96;
    }
  }
  const out: Drawn[] = Object.entries(stones).map(([surface, parts]) => ({ surface: surface as SurfaceId, geometry: merged(parts) }));

  // Flat stones across for a roof, each a step lower than the one before.
  // No daylight falls on their undersides, so they darken sooner than the walls.
  const under = (_: number, _y: number, z: number) => 0.7 - 0.66 * ease(-0.1, 1.3, FRONT - z);
  const over: BufferGeometry[] = [];
  for (let z = FRONT - THICK + 0.06; z > END - 0.25; z -= 0.42) over.push(shaded(put(hewn(1.6, 0.3, 0.58, 0.05, 0.03), [0, roof(z + 0.21) + 0.15, z], [0, 0, between(-0.02, 0.02)]), under));
  out.push({ surface: "fieldstoneDark", geometry: merged(over) });

  // The steps: worn flat stones, no two alike.
  const steps: BufferGeometry[] = [];
  const [rise, tread] = [down / STEPS, (from - to) / STEPS];
  for (let i = 0; i < STEPS; i++) {
    const g = hewn(2 * half + 0.14, rise + 0.06, tread + 0.12, 0.035, 0.018);
    steps.push(shaded(put(g, [between(-0.02, 0.02), -(i + 1) * rise - (rise + 0.06) / 2 + 0.01, from - (i + 0.5) * tread - 0.03], [between(-0.01, 0.01), between(-0.03, 0.03), between(-0.015, 0.015)]), (x, h, w) => 1.16 * light(x, h, w)));
  }
  out.push({ surface: "granite", geometry: merged(steps) });

  // Earth behind the stones, where they gape, at both sides and over the roof.
  const gloom = (x: number, y: number, z: number) => 0.55 * light(x, y, z);
  const earth = [-1, 1].map((side) => shaded(sheet(20, 5, (u, v) => {
    const z = END + (start - 0.05 - END) * u;
    const [low, high] = [stair(z) - 0.34, Math.min(roof(z) + 0.3, LINTEL.under + 0.02)];
    return [side * (half + 0.18), low + (high - low) * v, z];
  }, { flip: side > 0 }), gloom));
  earth.push(shaded(sheet(2, 16, (u, v) => {
    const z = END - 0.1 + (FRONT - THICK + 0.1 - END) * v;
    return [(2 * u - 1) * 0.86, roof(z) + 0.27, z];
  }), gloom));
  out.push({ surface: "earthDark", geometry: merged(earth) });
  // Nothing is to be seen past the last step.
  out.push({ surface: "dark", geometry: toned(merged([
    put(block(2 * half + 0.6, 3.2, 0.06), [0, -1.05, END]),
    put(block(2 * half + 0.6, 0.06, to - END + 0.1), [0, -down - 0.03, (to + END) / 2]),
  ]), 0.05) });
  return out;
}

// ---- What moves.

/** The leaf, and the pin it turns on. It opens outwards, to the left, and stands beside the front. */
const LEAF = { x: -DOOR.half - 0.06, y: DOOR.sill + 0.015, z: FRONT + 0.055, wide: 2 * DOOR.half + 0.12, high: DOOR.high - DOOR.sill + 0.03, thick: 0.045 };
const PIN: V3 = [LEAF.x - 0.012, 0, LEAF.z + LEAF.thick / 2 + 0.012];
const SWING = 2.62;

const leaf = (): Drawn[] => plankDoor({ wide: LEAF.wide, high: LEAF.high, thick: LEAF.thick, board: 0.23, pull: [0.13, 0.86], surface: "wood", tone: 0.8, seed: 31 }).map((d) => ({ ...d, geometry: put(d.geometry, [LEAF.x, LEAF.y, LEAF.z]), part: "door" }));

/** The great stone: how it leans on the door, its foot in the ground, and where it lies once it has been shoved off, to the right. */
const STONE = { wide: 1.5, long: 1.96, thick: 0.2 };
const LEAN = 1.2;
const LAID: V3 = [0.2, 0.52, FRONT + 0.6];
const SHOVED: V3 = [2.35, 0.13, 3.2];

/** Where it scraped, `u` along the way it went, from before the door to where it lies, and `v` across. */
const dragged = (u: number, v: number): V2 => {
  const [x, z] = [0.08 + 1.95 * u - 0.09 * (1 - u) * rolls(v * 7, 22, 3), FRONT + 0.72 + 1.25 * u ** 1.4];
  // Across the way it went, which turns towards the stone's place.
  const turn = Math.atan2(1.75 * u ** 0.4, 1.95);
  const side = Math.sign(v - 0.5) * 3;
  const half = 0.6 * ease(-0.2, 0.14, u) * (1 + 0.14 * rolls(u * 5, 21, side) + 0.06 * rolls(u * 19, 21, side));
  const off = (2 * v - 1) * half;
  return [x - Math.sin(turn) * off, z + Math.cos(turn) * off];
};

function stone(): Drawn[] {
  const random = mulberry32(64);
  const between = (a: number, b: number) => a + (b - a) * random();
  // Dark below, where it stood in the ground, and mossy above.
  const slab = shaded(flag(STONE.wide, STONE.long, STONE.thick), (x, _, z) => (1 - 0.34 * gone((2 * x) / STONE.wide, (2 * z) / STONE.long)) * (0.76 + 0.13 * rolls(x * 1.9, 4, z * 1.2) + 0.11 * rolls(x * 7, 4, z * 1.3)) * (1 - 0.36 * ease(0.46, 0.66, z + 0.07 * rolls(x * 4, 1, 1))));
  const out: Drawn[] = [
    { part: "stone", surface: "flagstone", geometry: slab },
    { part: "stone", surface: "moss", geometry: toned(mossOn(slab, (x, y, z) => (y < -0.05 ? -1 : 0.62 * ease(-0.35, -0.95, z) - 0.42 + 0.3 * rolls(x * 2.4 + 3, 2, z * 2.4) + 0.24 * rolls(x * 9, 2, z * 9))), 0.72) },
  ];

  // While it stands there, grass has grown up round its foot, and the turf has closed over it.
  const grown: BufferGeometry[] = [];
  const foot = (x: number) => FRONT + 0.8 + 0.05 * rolls(x * 3, 17, 2);
  for (let i = 0; i < 50; i++) {
    const x = between(-0.72, 1.12);
    const z = x < -0.5 || x > 0.92 ? between(FRONT + 0.3, FRONT + 0.85) : foot(x) + between(0.02, 0.2);
    grown.push(put(tuft(between(0.14, 0.38), 5, i + 1200, 0.6, 0.013), [x, 0.02, z]));
  }
  out.push({ part: "grown", surface: "grass", geometry: merged(grown) });
  out.push({ part: "grown", surface: "grass", geometry: toned(sheet(24, 6, (u, v) => {
    const x = -0.78 + 2.0 * u;
    const end = ease(0, 0.2, u) * ease(1, 0.8, u);
    const high = 0.13 * end * (1 + 0.3 * rolls(x * 4, 18, 1));
    return [x, -0.02 + high * Math.sin(Math.min(1, v * 1.5) * 1.571) * (v < 0.67 ? 1 : 1 - ((v - 0.67) / 0.33) ** 2) + (v > 0.99 || u < 0.01 || u > 0.99 ? -0.02 : 0), foot(x) - 0.14 + 0.52 * v];
  }), 0.86) });

  // The scrape: turf torn off, the earth pushed up along both its sides, and grooves where it dragged.
  out.push({ part: "scrape", surface: "earthDark", geometry: shaded(sheet(36, 14, (u, v) => {
    const [x, z] = dragged(u, v);
    const off = Math.abs(2 * v - 1);
    const groove = 0.02 * Math.max(0, Math.sin(v * 27 + 0.8 * rolls(u * 3, 25, v * 2))) ** 2;
    const ridge = 0.06 * Math.exp(-(((off - 0.86) / 0.1) ** 2)) * (0.6 + 0.8 * rolls(u * 9, 26, Math.sign(v - 0.5)) ** 2);
    const under = off > 0.99 || u < 0.001 ? 0.07 : 0;
    return [x, Math.max(0, ground(x, z)) + 0.034 - groove + ridge - under + 0.008 * rolls(x * 9, 27, z * 9), z];
  }), (x, _, z) => 0.92 + 0.2 * rolls(x * 3, 28, z * 3) - 0.3 * ease(0.45, 0.1, Math.hypot(x * 0.5, z - FRONT - 0.75))) });
  // Clods of it, and pieces of torn turf with the grass still on, thrown out to both sides.
  const clods: BufferGeometry[] = [];
  const torn: BufferGeometry[] = [];
  for (let i = 0; i < 18; i++) {
    const [x, z] = dragged(between(0.05, 0.85), i % 2 ? between(0.93, 1.25) : between(-0.25, 0.07));
    const r = 0.018 + 0.045 * random() ** 2;
    if (z > FRONT + 0.3) clods.push(put(boulder(r, [1.2, 0.8, 1], i + 400, 1), [x, Math.max(0, ground(x, z)) + 0.015 + r * 0.3, z], [0, i, 0]));
  }
  for (const [u, v, r, tip] of [[0.12, 1.04, 0.15, 0.5], [0.3, 1.12, 0.12, -0.7], [0.5, 1.02, 0.17, 0.35], [0.36, -0.1, 0.14, -0.4], [0.62, -0.06, 0.16, 0.6], [0.18, 0.02, 0.11, 0.9]] as const) {
    const [x, z] = dragged(u, v);
    const piece = put(boulder(r, [1.3, 0.3, 0.95], Math.round(u * 100) + 500, 1), [0, 0, 0], [0, u * 20, 0]);
    const at: [V3, V3] = [[x, Math.max(0, ground(x, z)) + r * 0.36, z], [tip, 0, tip * 0.6]];
    clods.push(put(piece.clone(), ...at));
    torn.push(put(mossOn(piece, (_x, y) => 0.6 * (y / r - 0.12)), ...at), put(tuft(0.15, 6, Math.round(u * 100) + 1400, 0.9, 0.012), [at[0][0], at[0][1] + r * 0.3, at[0][2]], at[1]));
  }
  out.push({ part: "scrape", surface: "earthDark", geometry: merged(clods) }, { part: "scrape", surface: "grass", geometry: merged(torn) });
  return out;
}

// ---- Its body.

/** Steps under the mound, the mound's steep middle, which she can't climb, and its foot, which she can walk. */
function wayBody(): BodyBox[] {
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): BodyBox => ({ at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0] });
  /** A slope that falls from the height `high` to `low` over `run` metres from `from`. */
  const fall = (way: "+x" | "-x" | "+z" | "-z", from: number, run: number, high: number, low: number, a: number, b: number): BodyBox => {
    const thick = 0.3;
    const sign = way[0] === "+" ? 1 : -1;
    const drop = high - low;
    const long = Math.hypot(run, drop);
    const [y, o] = [(high + low) / 2 - (run / long) * (thick / 2), from + sign * (run / 2 - ((drop / long) * thick) / 2)];
    const slope = { down: way, degrees: (Math.atan2(drop, run) * 180) / Math.PI };
    return way[1] === "x" ? { at: [o, y, (a + b) / 2], size: [long, thick, b - a], slope } : { at: [(a + b) / 2, y, o], size: [b - a, thick, long], slope };
  };
  const { half, from, to, down } = STAIR;
  const LOW = -down - 0.4;
  // Taller than it is drawn, so that she can't get up on the roof of the stair.
  const TALL = 3.4;
  const open = ["open"];
  const closed = ["shut", "moved"];
  return [
    // The ground round the stair, and the sill.
    box(-LONG, -half, LOW, 0, -DEEP, DEEP),
    box(half, LONG, LOW, 0, -DEEP, DEEP),
    box(-half, half, LOW, 0, from, DEEP),
    box(-half, half, LOW, 0, -DEEP, END),
    box(-HOLE, HOLE, 0, DOOR.sill, from, FRONT + 0.16),
    // The stair and where it ends.
    fall("-z", from, from - to, 0, -down, -half, half),
    box(-half, half, LOW, -down, END, to + 0.1),
    // The front and the mound's steep middle, on both sides of the doorway, over the stair and behind it.
    box(-3.2, -DOOR.half, 0, TALL, -1.7, FRONT + 0.07),
    box(DOOR.half, 3.2, 0, TALL, -1.7, FRONT + 0.07),
    box(-DOOR.half, DOOR.half, DOOR.high, TALL, -1.7, FRONT + 0.07),
    box(-2.7, -half, 0, TALL, -2.6, -1.7),
    box(half, 2.7, 0, TALL, -2.6, -1.7),
    box(-half, half, 0.6, TALL, -2.6, -1.7),
    box(-1.8, 1.8, 0.4, TALL, -3.35, -2.6),
    // Its foot.
    fall("-x", -3.2, 1.35, 0.5, 0, -1.7, FRONT),
    fall("+x", 3.2, 1.35, 0.5, 0, -1.7, FRONT),
    fall("-x", -2.7, 1.5, 0.5, 0, -2.6, -1.7),
    fall("+x", 2.7, 1.5, 0.5, 0, -2.6, -1.7),
    fall("-x", -1.8, 1.7, 0.45, 0, -3.35, -2.6),
    fall("+x", 1.8, 1.7, 0.45, 0, -3.35, -2.6),
    fall("-z", -3.35, 1.3, 0.45, 0, -1.8, 1.8),
    // The boulders before the bank, and the largest of the loose stones.
    box(1.98, 3.02, 0, 0.95, FRONT, FRONT + 0.56),
    box(3.02, 3.74, 0, 0.55, FRONT - 0.1, FRONT + 0.44),
    box(-3.66, -1.92, 0, 0.8, FRONT, FRONT + 0.48),
    ...LOOSE.filter(([, , size]) => size >= 0.2).map(([x, z, size]) => box(x - size, x + size, 0, size * 0.95, z - size * 0.85, z + size * 0.85)),
    // The door, shut and open.
    { ...box(-DOOR.half - 0.05, DOOR.half + 0.05, 0, DOOR.high, FRONT + 0.02, FRONT + 0.1), in: closed },
    { ...box(-1.05, -0.58, 0, DOOR.high, FRONT + 0.07, FRONT + 0.4), in: open },
    { ...box(-1.56, -1.05, 0, DOOR.high, FRONT + 0.32, FRONT + 0.66), in: open },
    // The stone, against the door and then on the ground.
    { ...box(-0.52, 0.92, 0, 1.4, FRONT + 0.1, FRONT + 0.6), in: ["shut"] },
    { ...box(-0.52, 0.92, 0, 0.5, FRONT + 0.6, FRONT + 0.84), in: ["shut"] },
    { ...box(SHOVED[0] - 0.88, SHOVED[0] + 0.88, 0, 0.25, SHOVED[2] - 0.92, SHOVED[2] + 0.92), in: ["moved", "open"] },
  ];
}

const aside = { stone: { at: SHOVED, turn: [0.03, 0.55, -0.05] as V3 }, grown: { hidden: true } };

const wayDown: MadeThing = {
  id: "way-down",
  name: "Earth cellar, a way down under a stone",
  category: "terrain",
  settings: ["forest", "yard"],
  draw: () => [...bank(), ...front(), ...descent(), ...leaf(), ...stone()],
  states: {
    shut: { label: "Shut", parts: { stone: { at: LAID, turn: [LEAN, 0.09, 0] }, scrape: { hidden: true } } },
    moved: { label: "Stone moved", parts: aside, seconds: 1.6 },
    open: { label: "Open", parts: { ...aside, door: { turn: [0, -SWING, 0], about: PIN } }, seconds: 1.1 },
  },
  body: wayBody(),
  references: [
    { title: "Kuimetsa linnuse territooriumil asuv kelder", maker: "Athanasius Soter", year: "2015", collection: "Wikimedia Commons", url: commons("Kuimetsa_linnuse_territooriumil_asuv_kelder.jpg"), licence: "CC BY-SA 4.0", took: "Old plank doors on iron straps in a front of rough stones, turf right over its top and coming down on both sides, and stones fallen from it lying in the grass" },
    { title: "Vargamäe Põhja talu kelder", maker: "Katrin Priilaht", year: "2011", collection: "Wikimedia Commons", url: commons("Vargam%C3%A4e_P%C3%B5hja_talu_kelder.jpg"), licence: "CC BY-SA 3.0 ee", took: "A front of unlike fieldstones, grey, dark and reddish, set in mortar, the thick turf that comes over its edge, and long grass down the mound's side" },
    { title: "JordkällareNytomta", maker: "Janee", year: "2015", collection: "Wikimedia Commons", url: commons("Jordk%C3%A4llareNytomta.JPG"), licence: "CC BY-SA 3.0", took: "One long rough stone for a lintel, wider than the door, the dark timber frame under it, and the largest stones beside the door" },
    { title: "Jordkällare", maker: "Janee", year: "2005", collection: "Wikimedia Commons", url: commons("Jordk%C3%A4llare.JPG"), licence: "CC BY-SA 3.0", took: "How the front's top falls away to both sides with the mound, and dry grass hanging down over it" },
    { title: "Kelder Aksi saarel", maker: "Ivo Kruusamägi", year: "2009", collection: "Wikimedia Commons", url: commons("Kelder_Aksi_saarel.JPG"), licence: "CC BY-SA 3.0", took: "A long grassy mound on open ground, a front not much wider than its door, and boulders lying in the grass on both sides" },
    { title: "Kasti kelder", maker: "Marrx", year: "2011", collection: "Wikimedia Commons", url: commons("Kasti_kelder.jpg"), licence: "public domain", took: "Walls of flat stones in uneven courses, and how black it is inside" },
    { title: "Säilituskoha vajaduse tõi kartulikasvatus, Oma Maja, page 42", maker: "maker not stated; the page names as its source Karl Tihase, Eesti talurahvaarhitektuur, 2007", year: "undated", collection: "DIGAR, National Library of Estonia", url: "https://digar.ee/arhiiv/en/download/197531", licence: "none stated", took: "In words: only the front wall is built to be seen, of fieldstone or limestone, earth is heaped over the rest, one hewn stone often spans the door, and steps lead down inside" },
    { title: "Maakelder, a book's cover", maker: "Urpo Nurmisto, cover design by Andres Toom, published by Ehitame", year: "2005", collection: "Raamatukoi", url: "https://raamatukoi.ee/raamat/maakelder", licence: "none stated", took: "The general idea only: a narrow plank door in a rough stone front, dark inside, with long grass over it" },
    { title: "Talvel saab edukalt keldreid paigaldada (the post's first words)", maker: "Revonia", year: "2016", collection: "Facebook", url: "https://www.facebook.com/RevoniaOfficial/posts/talvel-saab-edukalt-keldreid-paigaldada-revonia-maakelder-keset-metsa-eesm%C3%A4rk-ol/1618636105106135/", licence: "none stated", took: "The general idea only: great boulders that hold the bank on both sides of the front" },
  ],
  changed: "The front is small for its mound, and the mound is shorter and steeper in its middle than a real one. The steps begin right behind the sill, without a room between, so that they are seen through the door.",
  guessed: "The great flat stone, how it leans on the door and where it is shoved to. The stair, its thirteen steps and how deep it goes: 2.4 m, to a dark end where the level takes over. She can walk up the mound's foot but not over its top, because the stair is under it: its body is taller than it is drawn.",
};

export default [wayDown];
