// The newer smoke sauna, entered through its gable: a small steam room of thin logs and a front room
// of upright boards under one steep roof, after the Truia sauna in Küllätüvä, Setomaa, built in 1932.
// A brick stove without a chimney, stones heaped on it, a raised platform, and soot over everything.
// Pending an expert's review, like every heritage asset: never for villains.
//
// x runs along its length, with the boarded gable and its open doorway at -x, and the window of the
// steam room looks to +z. The stove, the platform and the soot are each made by a function of their own.

import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, LatheGeometry, Quaternion, Vector2, Vector3 } from "three";
import { wallLogs, type LogStyle, type Point, type Roof, type Wall } from "../buildings";
import { hash3 } from "../random";
import { roofBoxes, type BuildingPart, type PartBox, type WalkIn } from "./building";
import { COVERINGS, type Drawing } from "./coverings";
import { block, box, merged, polygons, rod, tint, varied } from "./shapes";
import { arch, blockStone, brickSurround, mortarWall, offOpening, type BrickOpening, type WallFrame } from "./stonework";
import type { SurfaceName } from "./surfaces";

// Measures, in metres.

/** Thin logs, as the photo of the inner door shows them. */
const LOG: LogStyle = { diameter: 0.19, rise: 0.17, overhang: 0.24 };
const R = LOG.diameter / 2;
/** The boarded gable, the log wall between the rooms, the back wall, and the two long walls to either side. */
const FRONT = -3;
const MID = -0.7;
const BACK = 2.99;
const SIDE = 1.845;
/** The steam room's inner faces. */
const IN = { x0: MID + R, x1: BACK - R, z: SIDE - R } as const;
const BASE = 0.12;
const COURSES = 13;
const FLOOR = 0.1;
/** The ceiling's underside: 2.1 m over the floor. */
const CEILING = 2.2;
/** The outer face of the boards and of the logs, which are flush. */
const FACE = SIDE + R;

const PITCH = 1.25;
const ROOF: Roof = (() => {
  const half = SIDE + 0.3;
  const eave = 2.13;
  const [x0, x1] = [FRONT - 0.27, BACK + 0.45];
  return { cx: (x0 + x1) / 2, cz: 0, length: x1 - x0, depth: 2 * half, eave, ridge: eave + PITCH * half, gablet: 1, thatch: 0.22 };
})();
const under = (z: number) => ROOF.eave + PITCH * (ROOF.depth / 2 - Math.abs(z));
const SLANT = Math.hypot(1, PITCH);

/** The open doorway in the gable, and the low door to the steam room, by their sides along z. */
const ENTRY = { from: 0.52, to: 1.47, top: 2.2 } as const;
const DOOR = { from: 0.42, to: 1.32, bottom: FLOOR + 0.1, top: FLOOR + 1.6 } as const;
/** The steam room's window: two courses of logs high. */
const WINDOW = { from: 0.42, to: 0.94, bottom: 1.245, top: 1.565 } as const;
const HATCH = { x: [1.0, 1.42], z: [-0.56, -0.16] } as const;

const wall = (axis: "x" | "z", at: number, from: number, to: number, more: Partial<Wall> = {}): Wall => ({ axis, at, from, to, base: BASE, courses: COURSES, offset: axis === "x" ? 0.5 : 0, ...more });
const WALLS = {
  window: wall("x", SIDE, MID, BACK, { openings: [{ ...WINDOW }] }),
  far: wall("x", -SIDE, MID, BACK),
  back: wall("z", BACK, -SIDE, SIDE),
  middle: wall("z", MID, -SIDE, SIDE, { openings: [{ from: DOOR.from - 0.1, to: DOOR.to + 0.1, bottom: 0, top: DOOR.top + 0.05 }] }),
} as const;
const TOP = BASE + (COURSES - 1) * LOG.rise + LOG.diameter;

// Small helpers.

type List = [SurfaceName, BufferGeometry][];
function drawings(list: List): Drawing[] {
  const by = new Map<SurfaceName, BufferGeometry[]>();
  for (const [surface, g] of list) by.set(surface, [...(by.get(surface) ?? []), g]);
  return [...by].map(([surface, gs]) => ({ surface, geometry: merged(gs) }));
}
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const mix = (a: number, b: number, t: number) => a + (b - a) * clamp(t);
/** 0 below `a`, 1 above `b`, soft between. */
const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const solid = (a: Point, b: Point): PartBox => ({ at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], size: [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])] });
/** A sawn piece between two corners, of a tone a little its own. */
const piece = (min: Point, max: Point, tone = 1, amount = 0.14) => tint(box({ min, max }), tone * (1 + (hash3(min[0] + max[1], min[1] + max[2], min[2] + max[0]) - 0.5) * 2 * amount));
const pole = (a: Vector3, b: Vector3, r: number, tone = 1, segments = 7) => tint(rod(a, b, r, segments, r * 0.92), tone * (0.88 + 0.24 * hash3(a.x + b.z, a.y, a.z + b.x)));
/** Something turned or coopered, from its outline in radii and heights. */
const turned = (outline: readonly (readonly [number, number])[], at: Point, tone: number | string = 1, segments = 14) => tint(new LatheGeometry(outline.map(([r, y]) => new Vector2(r, y)), segments).translate(...at), tone);

/** Multiplies a geometry's tint, point by point, by a tone or a colour worked out from where the point lies and the way it faces. */
function shaded(g: BufferGeometry, by: (p: Vector3, n: Vector3) => number | Color): BufferGeometry {
  const [pos, nor] = [g.getAttribute("position"), g.getAttribute("normal")];
  const own = g.getAttribute("color") as Float32BufferAttribute | undefined;
  const list = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = by(new Vector3().fromBufferAttribute(pos, i), new Vector3().fromBufferAttribute(nor, i));
    const [r, gr, b] = typeof k === "number" ? [k, k, k] : [k.r, k.g, k.b];
    list.set([(own?.getX(i) ?? 1) * r, (own?.getY(i) ?? 1) * gr, (own?.getZ(i) ?? 1) * b], i * 3);
  }
  return g.setAttribute("color", new Float32BufferAttribute(list, 3));
}

// The soot.

/** How much of its own colour a surface inside the steam room keeps: black under the ceiling and over the stove, and a worn grey-brown near the floor. */
function steamSoot(p: Vector3): number {
  const high = ease(FLOOR + 0.15, FLOOR + 1.5, p.y);
  const stove = ease(1.7, 0.3, Math.hypot(p.x - (STOVE.x[0] + STOVE.x[1]) / 2, p.z - (STOVE.z[0] + STOVE.z[1]) / 2)) * ease(0.5, 1, p.y);
  return mix(0.36, 0.11, high) * mix(1, 0.6, stove);
}
/** Where smoke comes out and has blackened what is round it: over the inner door, over the window, and over the open doorway. */
function smokeStain(p: Vector3): number {
  // Low beside the door and thick over it, as the photo of the door shows.
  const door = ease(1.25, 0.25, Math.abs(p.z - (DOOR.from + DOOR.to) / 2) - 0.1) * ease(1.25, 1.85, p.y) * ease(0.5, 0.2, Math.abs(p.x - MID));
  const over = p.y - WINDOW.top;
  const window = p.z > 1.6 ? ease(0.42, 0.12, Math.abs(p.x - (WINDOW.from + WINDOW.to) / 2) - 0.16 + 0.1 * Math.max(0, -over)) * ease(-0.45, 0.05, over) : 0;
  const entry = ease(0.35, 0.05, Math.abs(p.x - FRONT)) * ease(0.6, 0.1, Math.abs(p.z - (ENTRY.from + ENTRY.to) / 2) - 0.25) * ease(1.7, 2.1, p.y) * ease(3.4, 2.2, p.y);
  return 1 - 0.8 * Math.max(door, window, entry * 0.6);
}
/** Logs of the steam room's walls: sooty on the faces that look into it, weathered outside, and stained where smoke comes out. */
function sootedLog(p: Vector3, n: Vector3): Color {
  const inX = p.x > MID + 0.02 && p.x < BACK - 0.02;
  const inZ = Math.abs(p.z) < SIDE - 0.02;
  // How far the face looks into the room: a wall along z by its x, and one along x by its z.
  const into = inX && inZ ? Math.max(p.x < MID + 0.3 ? n.x : -1, p.x > BACK - 0.3 ? -n.x : -1, Math.abs(p.z) > SIDE - 0.3 ? -Math.sign(p.z) * n.z : -1) : -1;
  const dark = ease(-0.1, 0.2, into);
  const streak = 0.85 + 0.3 * hash3(Math.round(p.y * 6), Math.round(p.x * 2 + p.z * 3), 4);
  // Outside they have weathered greyer than the surface's own brown.
  const k = mix(smokeStain(p), steamSoot(p) * streak, dark);
  return new Color(k * 1.0, k * 1.07, k * 1.24);
}

// The log walls.

/** The logs of a wall in short lengths, so that soot can change along them, their ends cut off where the roof comes down. */
function logs(w: Wall): BufferGeometry[] {
  return wallLogs(w, LOG).flatMap((l) => {
    let [from, to] = [l.from, l.to];
    if (l.axis === "z") {
      const most = ROOF.depth / 2 - (l.y + R * SLANT - ROOF.eave) / PITCH - 0.01;
      [from, to] = [Math.max(from, -most), Math.min(to, most)];
    }
    const long = to - from;
    if (long < 0.1) return [];
    const r = R * (1 + (hash3(l.at, l.y, from) - 0.5) * 0.1);
    const g = new CylinderGeometry(r, r, long, 10, Math.max(1, Math.round(long / 0.3)));
    const tone = 0.86 + 0.3 * hash3(l.y, l.at, 2);
    // Its cut ends are paler.
    shaded(tint(g, tone), (_, n) => (Math.abs(n.y) > 0.9 ? 1.35 : 1));
    g.applyQuaternion(new Quaternion().setFromUnitVectors(V(0, 1, 0), l.axis === "x" ? V(1, 0, 0) : V(0, 0, 1)));
    const mid = (from + to) / 2;
    return [shaded(l.axis === "x" ? g.translate(mid, l.y, l.at) : g.translate(l.at, l.y, mid), sootedLog)];
  });
}
const surfaceOf = (w: Wall): SurfaceName => (w.axis === "x" ? "logsX" : "logsZ");
/** Flat stones under a wall, close together, and a dark filling behind them. */
function footing(axis: "x" | "z", at: number, from: number, to: number, high: number): List {
  const list: List = [];
  const filled = axis === "x" ? piece([from, 0, at - 0.07], [to, high + 0.05, at + 0.07], 0.4) : piece([at - 0.07, 0, from], [at + 0.07, high + 0.05, to], 0.4);
  list.push(["earth", filled]);
  for (let s = from, i = 0; s < to - 0.08; i++) {
    const wide = Math.min(to - s, 0.24 + 0.3 * hash3(i, at, 7));
    const h = high * (0.82 + 0.18 * hash3(at, i, 1));
    const out = 0.1 + 0.03 * hash3(i, 2, at);
    const [a, b] = [s + 0.008, s + wide - 0.008];
    const [min, max]: [Point, Point] = axis === "x" ? [[a, -0.03, at - out], [b, h, at + out]] : [[at - out, -0.03, a], [at + out, h, b]];
    list.push(["granite", shaded(blockStone(min, max, [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], i * 3.1 + at, 0.035), (p) => (Math.abs(p.z) < SIDE - 0.04 && p.x < BACK - 0.04 ? 0.2 : 0.62))]);
    s += wide;
  }
  return list;
}

// The boards of the front room and of the back gable.

/** Where a wall of boards stands: along z at an x, or along x at a z, its outer face `out` that way. */
interface Boarded {
  axis: "x" | "z";
  at: number;
  out: 1 | -1;
  /** Where their inner faces lie, if not a board's thickness in. */
  inner?: number;
  seed: number;
}
/** Upright boards from `from` to `to`, by turns a little forward and back so that each laps the next, up to `top`. `gap` leaves a chink after a board. */
function uprights(b: Boarded, from: number, to: number, bottom: number, top: (u: number) => number, gap: (i: number) => number = () => 0): BufferGeometry[] {
  const widths: number[] = [];
  let sum = 0;
  while (sum < to - from) {
    const w = 0.125 + 0.095 * hash3(widths.length, b.seed, from);
    widths.push(w);
    sum += w;
  }
  const k = (to - from) / sum;
  let u = from;
  return widths.map((w0, i) => {
    const w = w0 * k;
    const [u0, u1] = [u - 0.006, u + w - gap(i) + (gap(i) ? 0 : 0.006)];
    u += w;
    const foot = bottom - 0.03 * hash3(i, b.seed, 5);
    const g = new BoxGeometry(1, 1, 0.024, 1, 6);
    const p = g.getAttribute("position");
    // Two runs that meet never lie in one plane.
    const outer = b.at + b.out * ((i % 2 ? 0.025 : -0.001) + 0.002 * (b.seed % 4));
    const inner = b.inner === undefined ? outer - b.out * 0.024 : b.inner + b.out * (i % 2 ? 0.003 : 0) + b.out * 0.001 * (b.seed % 4);
    for (let j = 0; j < p.count; j++) {
      const along = p.getX(j) < 0 ? u0 : u1;
      const y = mix(foot, top(along), p.getY(j) + 0.5);
      const depth = p.getZ(j) * b.out > 0 ? outer : inner;
      if (b.axis === "x") p.setXYZ(j, along, y, depth);
      else p.setXYZ(j, depth, y, along);
    }
    // Along z the box is mirrored, so its faces are wound the other way.
    if (b.axis === "z") {
      const index = g.getIndex()!;
      for (let j = 0; j < index.count; j += 3) {
        const [x, y] = [index.getX(j), index.getX(j + 1)];
        index.setX(j, y);
        index.setX(j + 1, x);
      }
    }
    g.computeVertexNormals();
    // Silver-grey outside, browner and darker inside, and damp at the foot.
    const tone = 0.84 + 0.42 * hash3(i, b.seed, 9);
    return shaded(g, (q, n) => {
      const outside = (b.axis === "x" ? n.z : n.x) * b.out > 0.5;
      const by = tone * smokeStain(q) * mix(0.62, 1, (q.y - foot) / 0.45);
      return outside ? new Color(1.42 * by, 1.36 * by, 1.27 * by) : new Color(1.02 * by, 0.88 * by, 0.7 * by).multiplyScalar(mix(1, 0.45, (q.y - 1.4) / 1.6));
    });
  });
}
/** The surface whose grain runs down boards that stand along x, or along z: that of old silver-grey roof boards. */
const upright = (axis: "x" | "z"): SurfaceName => (axis === "x" ? "roofBoardsZ" : "roofBoardsX");
/** How far what closes a gable reaches up between the roof's poles, so that no light comes in over it. */
const INTO = 0.03;

function frontGable(): List {
  // All of their outer faces lie outside the front room and their inner ones in it, since a level lights each room by itself.
  const b: Boarded = { axis: "z", at: FRONT - 0.014, out: -1, inner: FRONT + 0.014, seed: 3 };
  const top = (z: number) => under(z) + INTO;
  const list: List = [
    ...[...uprights(b, -FACE, 0, 0.05, top), ...uprights({ ...b, seed: 4 }, 0, ENTRY.from, 0.05, top), ...uprights({ ...b, seed: 5 }, ENTRY.from, ENTRY.to, ENTRY.top, top), ...uprights({ ...b, seed: 6 }, ENTRY.to, FACE, 0.05, top)].map((g): List[number] => [upright("z"), g]),
  ];
  // The frame behind them: posts, a sill, a rail over the doorway and the pair of rafters.
  const x: [number, number] = [FRONT + 0.03, FRONT + 0.13];
  for (const z of [-SIDE + 0.03, ENTRY.from - 0.06, ENTRY.to + 0.06, SIDE - 0.03]) list.push(["boards", piece([x[0], 0.06, z - 0.055], [x[1], Math.min(under(z) - 0.12, 2.35), z + 0.055], 1.05)]);
  list.push(["boardsZ", piece([x[0], 0.04, -SIDE], [x[1], 0.18, ENTRY.from], 0.85)], ["boardsZ", piece([x[0] + 0.005, ENTRY.top, -SIDE + 0.08], [x[1] + 0.005, ENTRY.top + 0.12, SIDE - 0.08], 1)]);
  // A worn plank on the ground in the doorway, and a flat stone before it.
  list.push(["boardsZ", piece([FRONT - 0.05, 0.03, ENTRY.from], [FRONT + 0.15, FLOOR, ENTRY.to], 1.2)]);
  list.push(["granite", shaded(blockStone([FRONT - 0.56, -0.25, ENTRY.from + 0.03], [FRONT - 0.08, 0.06, ENTRY.to - 0.06], [[0, 1, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], 21, 0.07), () => 0.62)]);
  return list;
}
/** Where the front room's side boards end, against the ends of the logs. */
const JOINT = MID - LOG.overhang;
function frontSide(side: 1 | -1): List {
  const list: List = uprights({ axis: "x", at: side * (FACE - 0.014), out: side, inner: side * (FACE - 0.038), seed: side > 0 ? 12 : 17 }, FRONT - 0.014, JOINT, 0.05, () => under(FACE) - 0.01, (i) => (i % 5 === 3 ? 0.014 : 0)).map((g): List[number] => [upright("x"), g]);
  list.push(["logsX", shaded(tint(rod(V(FRONT + 0.02, TOP, side * SIDE), V(JOINT + 0.02, TOP, side * SIDE), R, 10), 0.95), (p) => smokeStain(p))]);
  list.push(["boardsX", piece([FRONT + 0.1, 0.04, side * SIDE - 0.05], [JOINT, 0.18, side * SIDE + 0.05], 0.8)], ["boardsX", piece([FRONT + 0.1, 1.16, side * SIDE - 0.03], [JOINT, 1.26, side * SIDE + 0.05], 0.95)]);
  return list;
}
function backGable(): List {
  const b: Boarded = { axis: "z", at: BACK + 0.06, out: 1, seed: 21 };
  const half = ROOF.depth / 2 - (TOP - 0.06 - ROOF.eave) / PITCH;
  const list: List = [...uprights(b, -half, 0, TOP - 0.06, (z) => under(z) + INTO), ...uprights({ ...b, seed: 22 }, 0, half, TOP - 0.06, (z) => under(z) + INTO)].map((g): List[number] => [upright("z"), g]);
  list.push(["boardsZ", piece([BACK + 0.0, TOP + 0.7, -0.95], [BACK + 0.045, TOP + 0.8, 0.95], 0.8)]);
  return list;
}
/** The boxes of a gable's triangle, in steps. */
const gableBoxes = (x: number, thick: number): PartBox[] =>
  [0, 1, 2, 3].map((i) => {
    const rise = (ROOF.ridge - TOP) / 4;
    const y = TOP + i * rise;
    const half = Math.min(SIDE, (ROOF.ridge - y - rise / 2) / PITCH);
    return solid([x - thick, y, -half], [x + thick, y + rise, half]);
  });

// The stove.

/** Its brick box, 1.22 by 0.79 by 0.67 m as measured, a little off the walls by the door. Its mouth looks past the door to the window. */
const STOVE = { x: [IN.x0 + 0.1, IN.x0 + 0.89], z: [-IN.z + 0.1, -IN.z + 1.32], top: FLOOR + 0.67, rim: 0.12 } as const;
const MOUTH: BrickOpening = { from: STOVE.x[0] + 0.215, to: STOVE.x[1] - 0.215, bottom: FLOOR + 0.045, foot: FLOOR + 0.27, crown: FLOOR + 0.38, slim: true };
const POT = { x: (STOVE.x[0] + STOVE.x[1]) / 2, z: STOVE.z[0] + 0.36, r: 0.205 } as const;

/** Bricks laid in courses over a face, cut where it isn't free. */
function coursed(at: WallFrame, from: number, to: number, bottom: number, high: number, free: (u: number, y: number) => boolean, seed: number): BufferGeometry[] {
  const list: BufferGeometry[] = [];
  const rows = Math.round((high - bottom) / 0.074);
  const rise = (high - bottom) / rows;
  const [cell, joint] = [0.0305, 0.008];
  for (let i = 0; i < rows; i++) {
    const [y0, y1] = [bottom + i * rise + joint / 2, bottom + (i + 1) * rise - joint / 2];
    for (let u = from - (i % 2 ? 0.122 : 0), j = 0; u < to; u += 0.244, j++) {
      // The run of it that is free.
      const cells = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => u + (k + 0.5) * cell).filter((c) => c > from && c < to && free(c, y0) && free(c, y1));
      if (cells.length < 1) continue;
      const [a, b] = [Math.max(from, cells[0]! - cell / 2 + joint / 2), Math.min(to, cells[cells.length - 1]! + cell / 2 - joint / 2)];
      const out = 0.004 + 0.007 * hash3(i, j, seed);
      const [p, q] = [at(a, y0, -0.03), at(b, y1, out)];
      const g = box({ min: [Math.min(p[0], q[0]), y0, Math.min(p[2], q[2])], max: [Math.max(p[0], q[0]), y1, Math.max(p[2], q[2])] });
      list.push(tint(g, 0.8 + 0.42 * hash3(i + seed, j, 3)));
    }
  }
  return list;
}

/** A stone of the heap: rounded, dented and black with soot, or paler where it has cracked in the heat. */
function heapStone(at: Point, r: number, seed: number): BufferGeometry {
  const g = new IcosahedronGeometry(1, 1);
  const p = g.getAttribute("position");
  const size = [1.12 + 0.3 * hash3(seed, 1, 1), 0.78 + 0.2 * hash3(seed, 2, 1), 0.92 + 0.2 * hash3(seed, 3, 1)] as const;
  for (let i = 0; i < p.count; i++) {
    const q = new Vector3().fromBufferAttribute(p, i);
    const k = r * (0.88 + 0.24 * hash3(Math.round(q.x * 50) + seed, Math.round(q.y * 50), Math.round(q.z * 50)));
    p.setXYZ(i, q.x * k * size[0], q.y * k * size[1], q.z * k * size[2]);
    const n = new Vector3(q.x / size[0], q.y / size[1], q.z / size[2]).normalize();
    g.getAttribute("normal").setXYZ(i, n.x, n.y, n.z);
  }
  const pick = hash3(seed, 5, 8);
  const tone = pick > 0.86 ? 0.62 : 0.26 + 0.2 * hash3(seed, 6, 8);
  tint(g.rotateY(seed * 2.4).rotateX((hash3(seed, 7, 2) - 0.5) * 0.9), 1);
  return shaded(g.translate(...at), () => (pick > 0.7 ? new Color(tone * 1.06, tone * 0.94, tone * 0.84) : new Color(tone, tone, tone * 1.02)));
}

/** The stove without a chimney: a brick box with an arched mouth, embers in it, stones heaped in its open top and a pot set among them. */
function stove(): List {
  const list: List = [];
  const [x0, x1] = STOVE.x;
  const [z0, z1] = STOVE.z;
  const { top, rim } = STOVE;
  const cx = (x0 + x1) / 2;
  // Clay in the joints, then the bricks, blackened over the mouth.
  const mouthEnd: WallFrame = (u, y, w) => [u, y, z1 + w];
  const longSide: WallFrame = (u, y, w) => [x1 + w, y, u];
  // The side to the wall shows from above once that wall is hidden.
  const doorSide: WallFrame = (u, y, w) => [x0 - w, y, u];
  const hole = { from: MOUTH.from, to: MOUTH.to, bottom: MOUTH.bottom, top: arch(MOUTH.from, MOUTH.to, MOUTH.foot, MOUTH.crown), pieces: 8 };
  const clay = "#a98468";
  list.push(["mortar", tint(mortarWall(mouthEnd, x0, x1, FLOOR - 0.04, top, 0.12, [hole]), clay)]);
  list.push(["mortar", tint(box({ min: [x1 - 0.06, FLOOR - 0.04, z0], max: [x1, top, z1 - 0.12] }), clay)], ["mortar", tint(box({ min: [x0, FLOOR - 0.04, z0], max: [x0 + 0.06, top, z1 - 0.12] }), "#8a6a57")], ["mortar", tint(box({ min: [x0 + 0.06, FLOOR - 0.04, z0], max: [x1 - 0.06, top, z0 + 0.06] }), "#8a6a57")]);
  const sooty = (p: Vector3) => 1 - 0.78 * Math.max(p.z > z1 - 0.1 ? ease(0.3, 0.05, Math.abs(p.x - cx) - 0.02) * ease(MOUTH.foot - 0.05, MOUTH.crown + 0.06, p.y) : 0, 0.45 * ease(top - 0.16, top, p.y) * hash3(Math.round(p.x * 7), 1, Math.round(p.z * 7)));
  const bricks = [
    ...coursed(mouthEnd, x0, x1, FLOOR - 0.04, top - 0.07, offOpening(MOUTH), 5),
    ...brickSurround(mouthEnd, { ...MOUTH, deep: 0.06, proud: 0.006 }, 9),
    ...coursed(longSide, z0, z1, FLOOR - 0.04, top - 0.07, () => true, 7),
    // Only their faces count here: lit from the room, their edges would shine.
    ...coursed(doorSide, z0, z1, FLOOR - 0.04, top - 0.07, () => true, 11).map((g) => shaded(g, (_, n) => (n.x < -0.5 ? 1 : 0.12))),
  ];
  // The rim, of bricks laid flat across it.
  const rimBrick = (a: Point, b: Point) => bricks.push(tint(box({ min: a, max: b }), 1.0 + 0.35 * hash3(a[0], a[2], 4)));
  for (let i = 0; i < 10; i++) {
    const [a, b] = [z0 + ((z1 - z0) * i) / 10 + 0.004, z0 + ((z1 - z0) * (i + 1)) / 10 - 0.004];
    const y = top + 0.006 * hash3(i, 2, 2);
    rimBrick([x1 - rim, top - 0.07, a], [x1 + 0.012, y, b]);
    rimBrick([x0 - 0.012, top - 0.07, a], [x0 + rim, y, b]);
  }
  for (let i = 0; i < 5; i++) {
    const [a, b] = [x0 + rim + ((x1 - x0 - 2 * rim) * i) / 5 + 0.004, x0 + rim + ((x1 - x0 - 2 * rim) * (i + 1)) / 5 - 0.004];
    const y = top + 0.006 * hash3(i, 3, 2);
    rimBrick([a, top - 0.07, z1 - rim], [b, y, z1 + 0.012]);
    rimBrick([a, top - 0.07, z0 - 0.012], [b, y, z0 + rim]);
  }
  list.push(...bricks.map((g): List[number] => ["brick", shaded(g, (p) => new Color(2.25, 1.95, 1.7).multiplyScalar(sooty(p)))]));
  // The fire's room behind the mouth, black, and the bed under the stones.
  const [ma, mb, mz0, mz1, my0, my1] = [MOUTH.from - 0.03, MOUTH.to + 0.03, z1 - 0.72, z1 - 0.119, MOUTH.bottom, MOUTH.crown + 0.02];
  list.push(["soot", polygons([
    [[ma, my0, mz0], [mb, my0, mz0], [mb, my1, mz0], [ma, my1, mz0]],
    [[ma, my0, mz1], [ma, my0, mz0], [ma, my1, mz0], [ma, my1, mz1]],
    [[mb, my0, mz0], [mb, my0, mz1], [mb, my1, mz1], [mb, my1, mz0]],
    [[ma, my1, mz0], [mb, my1, mz0], [mb, my1, mz1], [ma, my1, mz1]],
    [[ma, my0 + 0.004, mz1 + 0.1], [mb, my0 + 0.004, mz1 + 0.1], [mb, my0 + 0.004, mz0], [ma, my0 + 0.004, mz0]],
    [[x0 + 0.06, top - 0.08, z1 - 0.1], [x1 - 0.06, top - 0.08, z1 - 0.1], [x1 - 0.06, top - 0.08, z0 + 0.06], [x0 + 0.06, top - 0.08, z0 + 0.06]],
  ])]);
  // Embers: a low bed of lumps, some gone dark, and the ends of two burnt logs.
  for (let i = 0; i < 34; i++) {
    const [a, b] = [hash3(i, 1, 6), hash3(i, 2, 6)];
    const size = 0.02 + 0.022 * hash3(i, 3, 6);
    const g = new IcosahedronGeometry(size, 0).rotateY(i).translate(cx + (a - 0.5) * 0.27, MOUTH.bottom + size * 0.6 + 0.03 * (1 - Math.abs(a - 0.5) * 2), z1 - 0.13 - b * 0.38);
    list.push([i % 4 === 3 ? "soot" : "embers", tint(g, 0.55 + 0.45 * hash3(i, 4, 6))]);
  }
  for (const [dx, t] of [[-0.05, 0.4], [0.07, -0.3]] as const) list.push(["soot", rod(V(cx + dx - t * 0.2, MOUTH.bottom + 0.1, z1 - 0.5), V(cx + dx + t * 0.12, MOUTH.bottom + 0.075, z1 - 0.12), 0.032, 7, 0.024)]);
  // The heap, in layers that draw in, with room for the pot.
  const layers = [{ y: 0.0, in: 0.0, r: 0.085, step: 0.135 }, { y: 0.1, in: 0.08, r: 0.08, step: 0.135 }, { y: 0.19, in: 0.2, r: 0.07, step: 0.13 }];
  let n = 0;
  for (const l of layers) {
    const [a0, a1, b0, b1] = [x0 + rim + 0.03 + l.in * 0.75, x1 - rim - 0.03 - l.in * 0.75, z0 + rim + 0.03, z1 - rim - 0.04 - l.in];
    const [nx, nz] = [Math.max(1, Math.round((a1 - a0) / l.step)), Math.max(1, Math.round((b1 - b0) / l.step))];
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= nz; j++) {
        n++;
        const x = a0 + ((a1 - a0) * i) / nx + (hash3(n, 1, 3) - 0.5) * 0.06;
        const z = b0 + ((b1 - b0) * j) / nz + (hash3(n, 2, 3) - 0.5) * 0.06;
        const r = l.r * (0.78 + 0.42 * hash3(n, 3, 3));
        if (Math.hypot(x - POT.x, z - POT.z) < POT.r + r * (l.y > 0.05 ? 0.95 : 0.4)) continue;
        if (l.y > 0.05 && z < POT.z + 0.1) continue;
        list.push(["granite", heapStone([x, top + l.y + (hash3(n, 4, 3) - 0.5) * 0.03, z], r, n + 0.3)]);
      }
  }
  // The pot, of black iron, with two ears and water in it.
  const foot = top + 0.0;
  const r = POT.r;
  list.push(["iron", turned([[0, 0], [r * 0.8, 0], [r * 0.93, 0.03], [r, 0.1], [r, 0.2], [r + 0.022, 0.215], [r + 0.02, 0.225], [r - 0.012, 0.215], [r - 0.012, 0.1], [0, 0.1]], [POT.x, foot, POT.z], 1.5, 20)]);
  list.push(["dark", tint(new CylinderGeometry(r - 0.013, r - 0.013, 0.004, 18).translate(POT.x, foot + 0.165, POT.z), 2.2)]);
  for (const s of [-1, 1]) list.push(["iron", rod(V(POT.x - 0.05, foot + 0.2, POT.z + s * (r + 0.02)), V(POT.x + 0.05, foot + 0.2, POT.z + s * (r + 0.02)), 0.011, 6)]);
  return list;
}

// The platform.

/** The platform along the back wall, 0.89 m over the floor as measured, and the low bench that is its step. */
const PLATFORM = { x: [IN.x1 - 0.92, IN.x1], top: FLOOR + 0.89 } as const;
const STEP = { x: [PLATFORM.x[0] - 0.33, PLATFORM.x[0] - 0.02], top: FLOOR + 0.43 } as const;
/** The platform for steaming and its step: long boards on cross poles, on two posts each, their edges worn pale. */
function platform(): List {
  const list: List = [];
  const z = IN.z - 0.005;
  const plank = (x0: number, x1: number, y: number, thick: number, tone: number, i: number): List[number] => {
    const g = piece([x0, y - thick, -z + 0.01 * hash3(i, 1, 1)], [x1, y - 0.004 * hash3(i, 2, 1), z - 0.01 * hash3(i, 3, 1)], tone, 0.26);
    // The top is worn and a little sooty, the front edge pale.
    return ["wood", shaded(g, (_, n) => (n.x < -0.5 ? 1.5 : n.y > 0.5 ? 1 : 0.45))];
  };
  const widths = [0.2, 0.17, 0.21, 0.15, 0.19];
  let x = PLATFORM.x[0];
  widths.forEach((w, i) => {
    list.push(plank(x + 0.004, x + w - 0.004, PLATFORM.top, 0.045, 0.74, i));
    x += w;
  });
  list.push(plank(STEP.x[0], STEP.x[0] + 0.155, STEP.top, 0.045, 0.84, 7), plank(STEP.x[0] + 0.163, STEP.x[1], STEP.top, 0.045, 0.78, 8));
  for (const at of [-1.18, 0, 1.18]) {
    list.push(["wood", tint(rod(V(PLATFORM.x[0] + 0.03, PLATFORM.top - 0.095, at), V(PLATFORM.x[1], PLATFORM.top - 0.095, at), 0.05, 8), 0.5)]);
    list.push(["wood", tint(rod(V(STEP.x[0] + 0.02, STEP.top - 0.09, at), V(PLATFORM.x[0] + 0.12, STEP.top - 0.09, at), 0.045, 8), 0.55)]);
    list.push(["wood", piece([PLATFORM.x[0] + 0.035, FLOOR - 0.04, at - 0.045], [PLATFORM.x[0] + 0.115, PLATFORM.top - 0.12, at + 0.045], 0.7)]);
    list.push(["wood", piece([STEP.x[0] + 0.05, FLOOR - 0.04, at - 0.04], [STEP.x[0] + 0.12, STEP.top - 0.12, at + 0.04], 0.75)]);
  }
  return list;
}

// What stands and hangs about.

/** Leaves of birch, dried green and yellow, drawn from both sides. */
function whisk(list: List, at: Point, way: Point, seed: number, long = 0.52) {
  const d = new Vector3(...way).normalize();
  const side = new Vector3().crossVectors(d, Math.abs(d.y) > 0.8 ? V(1, 0, 0) : V(0, 1, 0)).normalize();
  const third = new Vector3().crossVectors(side, d);
  const foot = new Vector3(...at);
  const spot = (t: number, a: number, r: number) => foot.clone().addScaledVector(d, t * long).addScaledVector(side, Math.cos(a) * r).addScaledVector(third, Math.sin(a) * r);
  // Lying down it is flat, hanging it is round.
  const flat = Math.abs(d.y) > 0.8 ? 1 : 0.55;
  const wide = (t: number) => 0.022 + 0.105 * ease(0.24, 0.62, t) * (1 - 0.35 * ease(0.8, 1, t));
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + seed;
    list.push(["boards", tint(rod(spot(0, a, 0.014), spot(0.86, a, wide(0.86) * 0.6), 0.0055, 4, 0.002), 0.8)]);
  }
  list.push(["straw", tint(rod(spot(0.17, 0, 0), spot(0.22, 0, 0), 0.025, 8), 0.7)]);
  const leaves: Point[][] = [];
  const tones: number[] = [];
  for (let i = 0; i < 150; i++) {
    const h = (k: number) => hash3(i + seed * 13.7, k, seed);
    const t = 0.3 + 0.74 * h(1) ** 0.8;
    const a = h(2) * 2 * Math.PI;
    const c = spot(t, a, 0);
    const r = wide(Math.min(1, t)) * (0.45 + 0.6 * h(3));
    c.addScaledVector(side, Math.cos(a) * r).addScaledVector(third, Math.sin(a) * r * flat);
    const size = 0.02 + 0.014 * h(4);
    const u = d.clone().addScaledVector(side, (h(5) - 0.5) * 1.6).addScaledVector(third, (h(6) - 0.5) * 1.6).normalize().multiplyScalar(size);
    const w = new Vector3().crossVectors(u, V(h(7) - 0.5, h(8) - 0.5, h(9) - 0.5)).normalize().multiplyScalar(size * 0.62);
    const p = (s: number, q: number): Point => [c.x + u.x * s + w.x * q, c.y + u.y * s + w.y * q, c.z + u.z * s + w.z * q];
    leaves.push([p(-1, 0), p(-0.1, 1), p(1.1, 0), p(-0.1, -1)]);
    tones.push(0.55 + 0.6 * h(10));
  }
  const g = polygons(leaves);
  const c = new Float32Array(g.getAttribute("position").count * 3);
  for (let i = 0; i < c.length / 3; i++) {
    const k = tones[Math.floor(i / 6)]!;
    const yellow = hash3(Math.floor(i / 6), seed, 4);
    c.set([k * mix(0.3, 0.62, yellow), k * mix(0.42, 0.55, yellow), k * 0.2], i * 3);
  }
  list.push(["freshStraw", g.setAttribute("color", new Float32BufferAttribute(c, 3))]);
}

/** A coopered vessel of staves with two hoops, from its foot to its mouth, open at the top. */
function coopered(list: List, at: Point, foot: number, mouth: number, h: number, tone = 1.1, water = 0) {
  const n = 14;
  for (let i = 0; i < n; i++) {
    const [a0, a1] = [(i / n) * 2 * Math.PI, ((i + 0.95) / n) * 2 * Math.PI];
    const q = (a: number, y: number, r: number): Point => [at[0] + Math.cos(a) * r, at[1] + y, at[2] + Math.sin(a) * r];
    const t = 0.016;
    list.push(["wood", tint(polygons([[q(a0, 0, foot), q(a0, h, mouth), q(a1, h, mouth), q(a1, 0, foot)], [q(a1, 0, foot - t), q(a1, h, mouth - t), q(a0, h, mouth - t), q(a0, 0, foot - t)], [q(a0, h, mouth - t), q(a1, h, mouth - t), q(a1, h, mouth), q(a0, h, mouth)]]), tone * (0.82 + 0.34 * hash3(i, at[0], at[2])))]);
  }
  list.push(["wood", tint(new CylinderGeometry(foot - 0.01, foot - 0.01, 0.02, n).translate(at[0], at[1] + 0.03, at[2]), tone * 0.7)]);
  if (water) list.push(["dark", tint(new CylinderGeometry(mix(foot, mouth, water / h) - 0.017, mix(foot, mouth, water / h) - 0.017, 0.004, 16).translate(at[0], at[1] + water, at[2]), 2.4)]);
  for (const k of [0.16, 0.82]) {
    const r = mix(foot, mouth, k) + 0.005;
    list.push(["iron", turned([[r, h * k - 0.013], [r + 0.004, h * k - 0.013], [r + 0.004, h * k + 0.013], [r, h * k + 0.013]], at, 1, 16)]);
  }
}
/** The dipper of 1903: a small coopered cup on a long slanting handle. */
function dipper(list: List, at: Point, way: number) {
  coopered(list, at, 0.062, 0.07, 0.1, 1.25);
  const [dx, dz] = [Math.cos(way), Math.sin(way)];
  list.push(["wood", tint(rod(V(at[0] + dx * 0.055, at[1] + 0.05, at[2] + dz * 0.055), V(at[0] + dx * 0.42, at[1] + 0.2, at[2] + dz * 0.42), 0.011, 6), 1.2)]);
}

/** The tub for hot water beside the stove, wider at its foot, on short legs, with a plug near the bottom. */
const TUB = { x: STOVE.x[1] + 0.235, z: -IN.z + 0.27 } as const;
function tub(): List {
  const list: List = [];
  coopered(list, [TUB.x, FLOOR + 0.09, TUB.z], 0.21, 0.178, 0.5, 0.95);
  list.push(["wood", tint(new CylinderGeometry(0.166, 0.166, 0.022, 16).translate(TUB.x, FLOOR + 0.55, TUB.z), 0.95)], ["wood", piece([TUB.x - 0.09, FLOOR + 0.56, TUB.z - 0.018], [TUB.x + 0.09, FLOOR + 0.59, TUB.z + 0.018], 1.05)]);
  for (let i = 0; i < 3; i++) list.push(["wood", tint(block([0.075, 0.12, 0.03], [TUB.x + Math.sin(i * 2.094) * 0.19, FLOOR + 0.05, TUB.z + Math.cos(i * 2.094) * 0.19], [0, i * 2.094, 0]), 0.85)]);
  list.push(["wood", tint(rod(V(TUB.x + 0.05, FLOOR + 0.2, TUB.z + 0.185), V(TUB.x + 0.065, FLOOR + 0.2, TUB.z + 0.275), 0.014, 7), 1.3)]);
  return list;
}

/** A storm lantern: a tin foot, a lit glass between two wires, a cap and a bail. */
function lantern(list: List, [x, y, z]: Point) {
  const iron = [
    turned([[0, 0], [0.066, 0], [0.066, 0.035], [0.03, 0.052], [0.03, 0.068], [0, 0.068]], [x, y, z], 1.2, 12),
    turned([[0.036, 0.185], [0.042, 0.19], [0.03, 0.222], [0.018, 0.25], [0, 0.252]], [x, y, z], 1.2, 12),
    ...[-1, 1].flatMap((s) => [rod(V(x + s * 0.06, y + 0.03, z), V(x + s * 0.068, y + 0.17, z), 0.005, 5), rod(V(x + s * 0.068, y + 0.17, z), V(x + s * 0.02, y + 0.235, z), 0.005, 5), rod(V(x + s * 0.062, y + 0.2, z), V(x, y + 0.32, z), 0.0032, 4)]),
  ];
  list.push(...iron.map((g): List[number] => ["iron", g]));
  list.push(["lantern", turned([[0.024, 0.066], [0.044, 0.1], [0.044, 0.135], [0.03, 0.186]], [x, y, z], 0.75, 12)], ["flame", turned([[0.001, 0.075], [0.013, 0.095], [0.008, 0.125], [0.001, 0.15]], [x, y, z], 1, 8)]);
}

/** A bench of one thick plank on three pairs of legs. */
function bench(list: List, x: readonly [number, number], z: readonly [number, number], high: number, tone: number) {
  list.push(["wood", shaded(piece([x[0], high - 0.05, z[0]], [x[1], high, z[1]], tone), (_, n) => (n.y > 0.5 ? 1.05 : 1.3))]);
  for (const t of [0.09, 0.91]) {
    const at = mix(x[0], x[1], t);
    list.push(["wood", piece([at - 0.03, FLOOR - 0.03, z[0] + 0.03], [at + 0.03, high - 0.05, z[1] - 0.03], tone * 0.75)]);
  }
}

/** A linen towel over a peg or a pole: two lengths that hang from one line, in shallow folds. */
function towel(list: List, at: Point, axis: "x" | "z", wide: number, drop: number, tone: number) {
  const n = 8;
  const p = (i: number, y: number, k: number): Point => {
    const u = (i / n - 0.5) * wide * (1 - 0.25 * (1 - k));
    const out = 0.014 * Math.sin(i * 2.1 + at[0] * 5) * k + 0.012 * k;
    return axis === "z" ? [at[0] - out, at[1] - y, at[2] + u] : [at[0] + u, at[1] - y, at[2] - out];
  };
  const quads: Point[][] = [];
  for (let i = 0; i < n; i++) for (const [a, b] of [[0, 0.35], [0.35, 1]] as const) quads.push([p(i, drop * b, b), p(i + 1, drop * b, b), p(i + 1, drop * a, a), p(i, drop * a, a)]);
  const g = polygons(quads);
  g.computeVertexNormals();
  list.push(["sacking", shaded(tint(g, 1.55 * tone), (q) => 0.86 + 0.28 * hash3(Math.round((axis === "z" ? q.z : q.x) * 30), 2, 1))]);
}

// The steam room's floor, ceiling and window.

/** Stamped earth in soft patches, a little uneven, darker where water is thrown. */
function earth(x: readonly [number, number], z: readonly [number, number], y: number, tone: (x: number, z: number) => number): BufferGeometry {
  const cell = 0.24;
  const [nx, nz] = [Math.round((x[1] - x[0]) / cell), Math.round((z[1] - z[0]) / cell)];
  const at = (i: number, j: number): Point => {
    const [a, b] = [x[0] + ((x[1] - x[0]) * i) / nx, z[0] + ((z[1] - z[0]) * j) / nz];
    return [a, y + 0.014 * (hash3(a, 3, b) - 0.6), b];
  };
  const quads: Point[][] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) quads.push([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]);
  return shaded(tint(polygons(quads), 1), (p) => tone(p.x, p.z) * (0.9 + 0.2 * hash3(Math.round(p.x * 20), 1, Math.round(p.z * 20))));
}
/** Loose boards on the earth, side by side with uneven gaps and ends. */
function looseBoards(axis: "x" | "z", from: number, to: number, across: readonly [number, number], tone: number, seed: number, short: (at: number) => number = () => 0): BufferGeometry[] {
  const list: BufferGeometry[] = [];
  let s = across[0];
  for (let i = 0; s < across[1] - 0.07; i++) {
    const w = Math.min(across[1] - s, 0.15 + 0.11 * hash3(i, seed, 1));
    const [a, b] = [from + short(s + w / 2) + 0.09 * hash3(i, seed, 2), to - 0.06 * hash3(i, seed, 3)];
    const y = FLOOR - 0.004 - 0.006 * hash3(i, seed, 4);
    const size: Point = axis === "x" ? [b - a, 0.035, w - 0.014] : [w - 0.014, 0.035, b - a];
    const at: Point = axis === "x" ? [(a + b) / 2, y - 0.0175, s + w / 2] : [s + w / 2, y - 0.0175, (a + b) / 2];
    list.push(varied(block(size, at, [0, (hash3(i, seed, 5) - 0.5) * 0.012, 0]), at, 0.2));
    const own = list[list.length - 1]!;
    shaded(own, () => tone);
    s += w + 0.004 + 0.012 * hash3(i, seed, 6);
  }
  return list;
}
function floor(): List {
  const list: List = [];
  list.push(["earth", earth([MID, BACK - 0.04], [-SIDE + 0.04, SIDE - 0.04], FLOOR - 0.022, (x, z) => 0.62 - 0.14 * ease(0.9, 0.2, Math.hypot(x - STOVE.x[1], z - STOVE.z[1])))]);
  list.push(["earth", earth([FRONT, MID], [-FACE + 0.03, FACE - 0.03], FLOOR - 0.018, (_, z) => 0.82 + 0.2 * ease(0.9, 0.2, Math.abs(z - 0.95)))]);
  list.push(["earth", piece([FRONT, -0.02, -FACE + 0.03], [MID, FLOOR - 0.04, FACE - 0.03], 0.8)]);
  // Beside the stove the boards begin where the bricks end.
  for (const g of looseBoards("x", IN.x0 + 0.06, IN.x1 - 0.25, [-IN.z + 0.04, IN.z - 0.08], 0.5, 3, (z) => (z < STOVE.z[1] + 0.42 ? STOVE.x[1] - IN.x0 + 0.02 : 0))) list.push(["planksX", g]);
  // Three long boards across the front room, as the plan has them.
  for (const g of looseBoards("z", -IN.z + 0.42, IN.z - 0.12, [FRONT + 0.72, FRONT + 1.62], 0.8, 8)) list.push(["planksZ", g]);
  return list;
}

/** The ceiling of thin poles on one beam, black below, with earth and moss on it, and the smoke hatch with its board pushed aside. */
function ceiling(): List {
  const list: List = [];
  const r = 0.052;
  const count = 34;
  const [hx, hz] = [HATCH.x, HATCH.z];
  for (let i = 0; i < count; i++) {
    const z = -IN.z + 0.05 + ((2 * IN.z - 0.1) * i) / (count - 1);
    const cut = z > hz[0] - 0.03 && z < hz[1] + 0.03;
    for (const [a, b] of cut ? ([[MID + 0.02, hx[0]], [hx[1], BACK - 0.02]] as const) : ([[MID + 0.02, BACK - 0.02]] as const)) list.push(["logsX", shaded(pole(V(a, CEILING + r, z), V(b, CEILING + r, z), r, 1, 6), (_, n) => (n.y > 0.1 ? 0.5 : 0.17))]);
  }
  list.push(["logsZ", shaded(tint(rod(V(0.75, CEILING - 0.075, -SIDE), V(0.75, CEILING - 0.075, SIDE), 0.085, 9), 1), () => 0.2)]);
  // The filling over them, open at the hatch, and trimmed with four short logs.
  const y = CEILING + 0.1;
  const near = (x: number, z: number) => mix(0.24, 0.62, Math.hypot(x - (hx[0] + hx[1]) / 2, z - (hz[0] + hz[1]) / 2) / 1.3);
  for (const [x, z] of [[[MID + 0.02, hx[0]], [-IN.z, IN.z]], [[hx[1], BACK], [-IN.z, IN.z]], [[hx[0], hx[1]], [-IN.z, hz[0]]], [[hx[0], hx[1]], [hz[1], IN.z]]] as const) list.push(["earth", earth(x, z, y, near)]);
  for (const x of hx) list.push(["logsZ", tint(rod(V(x, y + 0.02, hz[0] - 0.1), V(x, y + 0.02, hz[1] + 0.1), 0.05, 7), 0.3)]);
  for (const z of hz) list.push(["logsX", tint(rod(V(hx[0] - 0.06, y + 0.03, z), V(hx[1] + 0.06, y + 0.03, z), 0.045, 7), 0.3)]);
  for (let i = 0; i < 3; i++) list.push(["planksX", tint(block([0.56, 0.028, 0.155], [hx[1] + 0.2, y + 0.1 + 0.002 * i, hz[0] + 0.03 + i * 0.16], [0, 0.1, 0]), 0.42 + 0.08 * i)]);
  // More whisks lie on it, near the front room.
  whisk(list, [-0.35, y + 0.09, -1.15], [0.35, 0.02, 1], 31);
  whisk(list, [-0.05, y + 0.09, -1.05], [0.15, 0.02, 1], 32);
  whisk(list, [-0.2, y + 0.17, -0.95], [0.2, 0.0, 1], 33);
  return list;
}

/** The window's frame through the wall, with one bar and no glass: it was lifted out to let the smoke go. */
function windowFrame(): List {
  const { from, to, bottom, top } = WINDOW;
  const list: List = [];
  const at = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, tone = 1) => list.push(["boards", shaded(piece([x0, y0, SIDE + z0], [x1, y1, SIDE + z1], tone, 0.06), (p, n) => (n.z < -0.5 || p.z < SIDE - 0.02 ? 0.3 : 1.5 * smokeStain(p)))]);
  for (const [a, b] of [[from - 0.05, from + 0.015], [to - 0.015, to + 0.05]] as const) at(a, b, bottom - 0.02, top + 0.02, -R - 0.012, R + 0.02);
  at(from - 0.075, to + 0.075, top - 0.012, top + 0.055, -R - 0.016, R + 0.028);
  at(from - 0.09, to + 0.09, bottom - 0.05, bottom + 0.015, -R - 0.02, R + 0.05);
  const mid = (from + to) / 2;
  at(mid - 0.014, mid + 0.014, bottom, top, 0.01, 0.04);
  return list;
}

/** The low door's frame, of posts the logs are tongued into, a lintel and a high sill. */
function doorCase(): List {
  const list: List = [];
  const out = R + 0.025;
  const post = (z0: number, z1: number, y0: number, y1: number, tone: number, by = out) => list.push(["boards", shaded(piece([MID - by, y0, z0], [MID + by, y1, z1], tone, 0.05), (p, n) => (n.x > 0.5 || p.x > MID + 0.05 ? 0.35 : smokeStain(p) * 1.6))]);
  post(DOOR.from - 0.115, DOOR.from, 0.08, DOOR.top + 0.11, 1);
  post(DOOR.to, DOOR.to + 0.115, 0.08, DOOR.top + 0.11, 1.08);
  post(DOOR.from, DOOR.to, DOOR.top, DOOR.top + 0.105, 0.8, out - 0.006);
  list.push(["logsZ", shaded(piece([MID - R - 0.03, 0.02, DOOR.from - 0.02], [MID + R + 0.03, DOOR.bottom, DOOR.to + 0.02], 1.05, 0.04), (p) => (p.x > MID ? 0.6 : 1))]);
  return list;
}

/** Pegs in the log wall of the front room, a towel on one. */
function pegs(): List {
  const list: List = [];
  const x = MID - R;
  for (const z of [-1.0, -0.66, -0.32, 0.02]) list.push(["wood", tint(rod(V(x + 0.05, 1.63, z), V(x - 0.17, 1.67, z), 0.015, 6), 1.2)]);
  towel(list, [x - 0.115, 1.665, -0.66], "z", 0.3, 0.62, 1);
  return list;
}

/** The pole the bath whisks hang on in the front room, on two arms out of its boarded side. */
function whiskPole(): List {
  const list: List = [];
  const [y, z] = [1.92, -SIDE + 0.36];
  list.push(["logsX", pole(V(FRONT + 0.18, y, z), V(JOINT - 0.02, y, z), 0.024, 1.1)]);
  for (const x of [FRONT + 0.35, JOINT - 0.16]) list.push(["wood", piece([x - 0.025, y - 0.07, -SIDE + 0.02], [x + 0.025, y - 0.022, z + 0.06], 0.95)]);
  [-2.62, -2.42, -2.2, -2.0, -1.76, -1.56].forEach((x, i) => whisk(list, [x, y + 0.03 + 0.015 * (i % 2), z + (i % 2 ? 0.032 : -0.032)], [0.04 * (hash3(i, 1, 1) - 0.5), -1, i % 2 ? 0.05 : -0.05], 40 + i, 0.5));
  return list;
}

/** The front room's bench along its far side, with firewood under it. */
const BENCH = { x: [FRONT + 0.22, JOINT - 0.06], z: [-SIDE + 0.08, -SIDE + 0.44], top: FLOOR + 0.44 } as const;
/** The lantern on its end by the logs, clear of the whisks. */
const FRONT_LANTERN: Point = [BENCH.x[1] - 0.14, BENCH.top, BENCH.z[1] - 0.15];
function frontBench(): List {
  const list: List = [];
  bench(list, BENCH.x, BENCH.z, BENCH.top, 1.05);
  lantern(list, FRONT_LANTERN);
  // Split alder, stacked.
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 9 - row; i++) {
      const [x, y] = [-2.36 + (i + row * 0.5) * 0.102 + 0.012 * hash3(i, row, 1), FLOOR + 0.045 + row * 0.082];
      const g = rod(V(x, y, BENCH.z[0] + 0.03), V(x, y, BENCH.z[1] - 0.04 - 0.05 * hash3(i, row, 3)), 0.05 + 0.006 * hash3(i, row, 2), 5);
      list.push(["logsZ", shaded(tint(g, 0.9 + 0.3 * hash3(i, row, 4)), (_, n) => (n.z > 0.8 ? new Color(1.9, 1.45, 1.05) : 0.8))]);
    }
  return list;
}

/** The low bench under the window, with a wash basin, a bucket and the dipper. */
const LOW = { x: [IN.x0 + 0.1, 1.28], z: [IN.z - 0.32, IN.z - 0.02], top: FLOOR + 0.4 } as const;
function windowBench(): List {
  const list: List = [];
  bench(list, LOW.x, LOW.z, LOW.top, 0.9);
  const z = (LOW.z[0] + LOW.z[1]) / 2;
  coopered(list, [0.02, LOW.top, z], 0.125, 0.145, 0.13, 1.2);
  for (const s of [-1, 1]) list.push(["wood", tint(block([0.02, 0.09, 0.06], [0.02 + s * 0.138, LOW.top + 0.155, z]), 1.15)]);
  coopered(list, [0.92, LOW.top, z], 0.105, 0.13, 0.23, 1.15, 0.17);
  // Its bail, laid over to one side.
  const p = (a: number) => V(0.92 + Math.cos(a) * 0.132, LOW.top + 0.225 + Math.sin(a) * 0.035, z - Math.sin(a) * 0.125);
  for (let i = 0; i < 7; i++) list.push(["iron", rod(p((i / 7) * Math.PI), p(((i + 1) / 7) * Math.PI), 0.005, 4)]);
  dipper(list, [0.5, LOW.top, z], 2.7);
  return list;
}

/** What lies on the platform: two whisks and the lantern. */
const LANTERN: Point = [PLATFORM.x[1] - 0.24, PLATFORM.top, -1.32];
function onPlatform(): List {
  const list: List = [];
  whisk(list, [PLATFORM.x[0] + 0.5, PLATFORM.top + 0.05, -0.55], [0.12, 0.02, 1], 11, 0.56);
  whisk(list, [PLATFORM.x[0] + 0.27, PLATFORM.top + 0.05, -0.35], [-0.1, 0.02, 1], 12, 0.54);
  lantern(list, LANTERN);
  return list;
}
/** The pole for clothes under the ceiling by the window, with a towel. */
function clothesPole(): List {
  const list: List = [];
  const [y, z] = [1.93, SIDE - R - 0.12];
  list.push(["logsX", pole(V(IN.x0 - 0.04, y, z), V(IN.x1 + 0.04, y, z), 0.026, 0.45)]);
  towel(list, [1.35, y + 0.02, z - 0.03], "x", 0.36, 0.6, 0.7);
  return list;
}

// The roof's timbers.

function rafters(): List {
  const list: List = [];
  const r = 0.055;
  const drop = (r + 0.004) * SLANT;
  [FRONT + 0.19, -2.05, -1.12, -0.2, 0.75, 1.7, BACK - 0.12].forEach((x, i) => {
    for (const s of [1, -1]) {
      const g = pole(V(x + s * 0.03, under(ROOF.depth / 2 - 0.1) - drop, s * (ROOF.depth / 2 - 0.1)), V(x + s * 0.03, under(0) - drop + 0.02, 0), r, 0.8);
      list.push(["boards", shaded(g, (p) => mix(1, 0.4, (p.y - 2.2) / 1.8))]);
    }
    if (i % 2 === 1) list.push(["logsZ", pole(V(x + 0.08, 3.55, -0.98), V(x + 0.08, 3.55, 0.98), 0.04, 0.5)]);
  });
  return list;
}

// The parts.

const part = (name: string, list: () => List, boxes: PartBox[], more: Partial<BuildingPart> = {}): BuildingPart => ({ name, draw: () => drawings(list()), boxes, ...more });
/** A wall as the level knows it: its logs are drawn with their soot, so its pieces have only its line, without a course. */
const line = (w: Wall): BuildingPart["pieces"] => ({ walls: [{ ...w, courses: 0, openings: [] }] });
const logWall = (w: Wall): List => logs(w).map((g): List[number] => [surfaceOf(w), g]);
const LONG_TOP = TOP + LOG.rise / 2;

const DAY = "#dfe6ee";
const LAMP = "#ffb469";
const BOOK = "https://savvusann.ee/wp-content/uploads/2022/05/Savvusann_raamat.pdf";
const book = (page: number, title: string, creator: string, took: string) => ({ title: `${title}, Mi uma savvusann, PDF p. ${page}`, creator, licence: "Licence: none stated, © the authors and Võro Selts VKKF", url: `${BOOK}#page=${page}`, took });

const about: WalkIn["about"] = {
  name: "Smoke sauna entered through its gable",
  follows: "The Truia smoke sauna in Küllätüvä village, Setomaa, built in 1932, as photographed and measured for a book of 2012. What its pages don't show follows a Seto sauna drawn in 1903 and one photographed in Serga, Setomaa, in 1952.",
  settings: ["yard", "village"],
  references: [
    book(39, "The Truia sauna from outside", "Epp Margna (compiler); photos by Toomas Kalve and others, 2012", "the boarded gable with its open doorway to the right, the boards that run round the corner to the log body, the steep roof with short eaves, how high the ridge is over the walls, and the text: the front room has no door, and clothes and whisks hang on poles."),
    book(40, "The Truia sauna's inner door, stove, measures and plan", "Epp Margna (compiler); photos by Toomas Kalve and others, 2012", "the plan of both rooms, with the stove, floor boards, platform, step, window, poles and corners; the measures of the stove and platform; thin logs; the low door of boards with two battens and soot over it; the brick stove full of stones with a pot in it; the front room without a ceiling; the ceiling of thin poles and its smoke hatch."),
    book(51, "Platform, step and whisks inside a smoke sauna", "Epp Margna (compiler); photos by Toomas Kalve and others, 2012", "the pale worn edges of the platform against black walls, and dried whisks lying on it."),
    book(52, "Stove and benches inside a smoke sauna", "Epp Margna (compiler); photos by Toomas Kalve and others, 2012", "the size, shape and colours of the stones, brick blackened over the mouth, and boards on the floor."),
    book(29, "Inside a smoke sauna by lantern light", "Peeter Laurits, 2012", "a storm lantern on the platform as the only light at night."),
    { title: "Sauna stove with its tub, ERM EJ 50:15, Setomaa", creator: "Viktor Reier, 1903, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/607345", took: "the arched brick mouth in the stove's short end, and the tub on legs, wider at its foot." },
    { title: "Plan of a sauna with a key, ERM EJ 50:10, Setomaa", creator: "Viktor Reier, 1903, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/606780", took: "the tub beside the stove, the bench under the window, the pole over the front room's bench, the dipper and the basin with two ears." },
    { title: "Sauna stove and window, ERM Fk 1214:186, Serga, Setomaa", creator: "Uudu Rips, 1952, Estonian National Museum", licence: "CC BY 4.0", url: "https://www.muis.ee/museaalview/712664", took: "the high heap of stones, the window as one small bright opening, and walls that are black above and paler near the floor." },
    { title: "Inside the Rusi farm's sauna, ERM EJ 188:129, Karula parish", creator: "Maie Vill, 1959, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/657815", took: "how posts and cross poles carry the platform and its step." },
  ],
  changed: [
    "The steam room is 3.5 by 3.5 m inside, not 2.88 by 3.04 m, so that Elli can walk between the stove, the bench and the platform.",
    "The front room is 2.2 m deep, not 1.6 m, so that the door can swing into it.",
    "The ceiling is 2.1 m over the floor, not 1.8 m, so that Elli can stand on the platform. The walls and the roof are higher in proportion.",
    "The inner doorway is 1.5 m high, not 1.33 m, and 0.9 m wide, not about 0.8 m.",
    "The roof is of long boards or thatch. The real one has short boards in lapped rows.",
    "The step before the platform is 0.31 m deep, not about 0.19 m, so that Elli can stand on it.",
    "The pot is of black iron. The one in the photo is a newer one of light metal.",
  ],
  guessed: [
    "The back gable, of boards over the log wall, and the side away from the window: no photo shows them.",
    "The window's height over the ground, its frame and its single bar.",
    "Where the smoke hatch is in the ceiling, and the earth on the ceiling.",
    "The stove's mouth, which no photo of this sauna shows. The plan has a hearth at that end.",
    "The posts, rails and rafters of the front room.",
    "The pegs, the towels, the firewood, the lantern on the front room's bench and the flat stone at the entrance.",
  ],
  shared: ["The bricks round the stove's mouth are laid as those round the fieldstone animal shed's openings."],
  tooNew: "The sauna is from 1932, so it is too new for a level set around 1900 or 1875. A boarded front room, a stove of factory brick, sawn boards all over and a storm lantern would also be wrong then: an older sauna has one log room or an open shelter before it, a stove of fieldstones and a splint for light.",
};

export const saunaGable: WalkIn = {
  id: "sauna_gable",
  about,
  coverings: ["plank", "thatch"],
  front: Math.PI / 2,
  log: LOG,
  roof: ROOF,
  parts: [
    part("floor", floor, [solid([FRONT, -0.05, -SIDE], [BACK, FLOOR, SIDE])]),
    part("sill-stones", () => [...footing("x", SIDE, MID - 0.2, BACK + 0.2, 0.2), ...footing("x", -SIDE, MID - 0.2, BACK + 0.2, 0.2), ...footing("z", BACK, -SIDE, SIDE, 0.13)], [solid([MID, 0, SIDE - 0.1], [BACK, 0.2, SIDE + 0.1])], { solid: false }),
    part("wall-front", frontGable, [solid([FRONT - 0.04, 0, -FACE], [FRONT + 0.13, TOP, ENTRY.from]), solid([FRONT - 0.04, 0, ENTRY.to], [FRONT + 0.13, TOP, FACE]), solid([FRONT - 0.04, ENTRY.top, ENTRY.from], [FRONT + 0.13, TOP, ENTRY.to]), ...gableBoxes(FRONT, 0.05)], { pieces: line(wall("z", FRONT, -SIDE, SIDE)) }),
    part("front-side", () => frontSide(1), [solid([FRONT, 0, SIDE - 0.06], [MID - R, LONG_TOP, FACE])]),
    part("front-side-far", () => [...frontSide(-1), ...whiskPole()], [solid([FRONT, 0, -FACE], [MID - R, LONG_TOP, -SIDE + 0.06])]),
    part("wall-window", () => [...logWall(WALLS.window), ...windowFrame(), ...clothesPole()], [solid([MID - R, 0, SIDE - R], [BACK + R, LONG_TOP, FACE])], { pieces: line(WALLS.window) }),
    part("wall-far", () => logWall(WALLS.far), [solid([MID - R, 0, -FACE], [BACK + R, LONG_TOP, -SIDE + R])], { pieces: line(WALLS.far) }),
    part("wall-back", () => [...logWall(WALLS.back), ...backGable()], [solid([BACK - R, 0, -SIDE], [BACK + R, TOP, SIDE]), ...gableBoxes(BACK + 0.04, 0.06)], { pieces: line(WALLS.back) }),
    part("wall-middle", () => [...logWall(WALLS.middle), ...doorCase(), ...pegs()], [
      solid([MID - R, 0, -SIDE], [MID + R, TOP, DOOR.from]),
      solid([MID - R, 0, DOOR.to], [MID + R, TOP, SIDE]),
      solid([MID - R, DOOR.top, DOOR.from], [MID + R, TOP, DOOR.to]),
      solid([MID - R - 0.03, 0, DOOR.from], [MID + R + 0.03, DOOR.bottom, DOOR.to]),
    ], { pieces: line(WALLS.middle) }),
    { name: "roof", draw: (covering) => [...COVERINGS[covering].roof(ROOF), ...drawings(rafters())], boxes: roofBoxes(ROOF), solid: false },
    part("ceiling", ceiling, [solid([MID + 0.05, CEILING, -SIDE], [BACK, CEILING + 0.12, SIDE])]),
    part("stove", stove, [solid([STOVE.x[0] - 0.01, 0, STOVE.z[0] - 0.01], [STOVE.x[1] + 0.01, STOVE.top, STOVE.z[1] + 0.01]), solid([STOVE.x[0] + 0.14, STOVE.top, STOVE.z[0] + 0.14], [STOVE.x[1] - 0.14, STOVE.top + 0.2, STOVE.z[1] - 0.2])]),
    part("tub", tub, [solid([TUB.x - 0.21, 0, TUB.z - 0.21], [TUB.x + 0.21, FLOOR + 0.6, TUB.z + 0.21])]),
    part("platform", platform, [solid([PLATFORM.x[0], PLATFORM.top - 0.14, -IN.z], [PLATFORM.x[1], PLATFORM.top, IN.z]), solid([STEP.x[0], STEP.top - 0.12, -IN.z], [STEP.x[1] + 0.02, STEP.top, IN.z]), solid([PLATFORM.x[0], 0, -IN.z], [PLATFORM.x[0] + 0.12, PLATFORM.top - 0.14, IN.z])]),
    part("on-platform", onPlatform, [solid([LANTERN[0] - 0.07, LANTERN[1], LANTERN[2] - 0.07], [LANTERN[0] + 0.07, LANTERN[1] + 0.26, LANTERN[2] + 0.07])], { hiddenFrom: [] }),
    part("window-bench", windowBench, [solid([LOW.x[0], 0, LOW.z[0]], [LOW.x[1], LOW.top, LOW.z[1]]), solid([-0.13, LOW.top, LOW.z[0]], [1.05, LOW.top + 0.2, LOW.z[1]])]),
    part("front-bench", frontBench, [solid([BENCH.x[0], 0, BENCH.z[0]], [BENCH.x[1], BENCH.top, BENCH.z[1]]), solid([FRONT_LANTERN[0] - 0.07, BENCH.top, FRONT_LANTERN[2] - 0.07], [FRONT_LANTERN[0] + 0.07, BENCH.top + 0.26, FRONT_LANTERN[2] + 0.07])]),
  ],
  rooms: [
    { name: "front-room", area: { x: [FRONT, MID], z: [-FACE + 0.03, FACE - 0.03] }, floor: FLOOR, ceiling: TOP },
    { name: "steam-room", area: { x: [MID, BACK], z: [-SIDE, SIDE] }, floor: FLOOR, ceiling: CEILING },
  ],
  doorways: [
    { name: "entrance", panel: { axis: "z", at: FRONT, facing: -1, from: ENTRY.from, to: ENTRY.to, bottom: FLOOR, top: ENTRY.top }, into: "front-room", open: true },
    // The plan has it swing into the front room, hung on the stove's side.
    { name: "steam-door", panel: { axis: "z", at: MID, facing: 1, from: DOOR.from, to: DOOR.to, bottom: DOOR.bottom, top: DOOR.top }, into: "front-room", from: "steam-room", door: { colour: "#8d8371", board: 0.15, battens: [0.2, 0.8] } },
  ],
  lights: [
    { name: "entrance-light", room: "front-room", at: [FRONT + 0.45, 1.35, 0.95], colour: DAY, strength: 6, reach: 6, window: true },
    { name: "chinks", room: "front-room", at: [-1.75, 1.75, -0.1], colour: DAY, strength: 4, reach: 6, window: true },
    { name: "front-lantern", room: "front-room", at: [FRONT_LANTERN[0] - 0.05, FRONT_LANTERN[1] + 0.32, FRONT_LANTERN[2] + 0.2], colour: LAMP, strength: 3.4, reach: 5.5 },
    { name: "window-light", room: "steam-room", at: [0.75, 1.45, 1.35], colour: DAY, strength: 13, reach: 7, window: true },
    { name: "door-light", room: "steam-room", at: [-0.3, 1.15, 0.87], colour: DAY, strength: 6, reach: 6, window: true, doorway: "steam-door" },
    { name: "embers", room: "steam-room", at: [(STOVE.x[0] + STOVE.x[1]) / 2, FLOOR + 0.3, STOVE.z[1] + 0.28], colour: "#ff8a45", strength: 6, reach: 6.5 },
    { name: "platform-lantern", room: "steam-room", at: [LANTERN[0] - 0.12, LANTERN[1] + 0.62, LANTERN[2] + 0.55], colour: LAMP, strength: 17, reach: 11 },
  ],
};

/** What the older sauna, ./saunaLongSide.ts, draws in the same way. */
export { coopered, dipper, drawings, earth, heapStone, lantern, mix, ease, piece, pole, shaded, solid, towel, whisk, type List };
