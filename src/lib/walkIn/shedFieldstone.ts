// The fieldstone animal shed: a long, heavy building of rounded stones in lime mortar with log
// gables, after the cattle shed of the Setu farm from Lõkova in Setomaa, 1905 to 1910. Two arched
// double doors lead from the yard into a cattle room and a room for the sheep and the pig.
// Pending an expert's review, like every heritage asset: never for villains.
//
// x runs along its length, with the gable that stood to the street at -x, and its doors look to +z.

import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from "three";
import { roofHeightAt, type LogStyle, type Panel, type Point, type Roof, type Wall } from "../buildings";
import { hash3 } from "../random";
import type { BuildingPart, PartBox, WalkIn } from "./building";
import type { Drawing } from "./coverings";
import type { DoorLook } from "./door";
import { hayInside, hayStalks, type HayHeap } from "./hay";
import { block, board, merged, polygons, rod, tint, varied } from "./shapes";
import { INSIDE, OUTSIDE, arch, blockStone, brickSurround, mortarWall, offOpening, stones, type BrickOpening, type Laying, type WallFrame, type WallHole } from "./stonework";

/** Its outer faces, and how thick its stone walls are. */
const X = 6.5;
const Z = 3.75;
const THICK = 0.7;
const [IX, IZ] = [X - THICK, Z - THICK];
/** The top of the stones in the gables, where the logs begin, as the drawing measures it over the ground. */
const TOP = 3.15;
const FLOOR = 0.05;
/** The low ledge the street gable stands on. */
const LEDGE = { high: 0.68, out: 0.09 } as const;

const log: LogStyle = { diameter: 0.22, rise: 0.2, overhang: 0.4 };
/** The wall logs' lines, a little in from the stones' outer faces. */
const [LX, LZ] = [X - 0.2, Z - 0.25];
const roof: Roof = { cx: 0, cz: 0, length: 2 * (X + 0.9), depth: 2 * (Z + 0.8), eave: 2.92, ridge: 6.99, gablet: 1, thatch: 0.25 };
const PITCH = (roof.ridge - roof.eave) / (roof.depth / 2);

/** The two arched doorways, by their middles. The brick is the opening, and behind it the stone wall opens wider. */
const DOORS = { cattle: -2.2, sheep: 3.4 } as const;
const WIDE = 1.9;
const opening = (c: number): BrickOpening => ({ from: c - WIDE / 2, to: c + WIDE / 2, bottom: 0, foot: 1.42, crown: 1.9 });
/** How far in the leaves hang, on the line the rooms end at. */
const LINE = Z - 0.41;
const BRICK_DEEP = 0.36;
const reveal = (c: number): WallHole => ({ from: c - 1.12, to: c + 1.12, bottom: 0, top: arch(c - 1.12, c + 1.12, 1.6, 2.1), pieces: 10 });
/** Each leaf laps behind the brick at its side and over its head, so no light comes round it. */
const LAP = 0.07;
const LEAF: DoorLook = { leaves: 2, colour: "#7a7061", board: 0.19, battens: [0.1, 0.68], straps: [0.12, 0.7], arch: 0.42 };
const panel = (c: number): Panel => ({ axis: "x", at: LINE, facing: 1, from: c - WIDE / 2 - LAP, to: c + WIDE / 2 + LAP, bottom: FLOOR, top: 2.03 });

/** Low, wide windows without glass, high in the wall, with a sash's bars. */
const window = (c: number, wide: number): BrickOpening => ({ from: c - wide / 2, to: c + wide / 2, bottom: 2.16, foot: 2.44, crown: 2.52, slim: true });
const STREET = window(0.22, 0.62);
/** The far gable's, beside its hatch: right under the hatch the photo of the inside shows bare stones. */
const GABLE = window(1.45, 0.62);
const BACK = [window(-4.25, 0.72), window(-2.6, 0.72), window(2.35, 0.72)];
const through = (w: BrickOpening): WallHole => ({ from: w.from, to: w.to, bottom: w.bottom, top: arch(w.from, w.to, w.foot, w.crown), pieces: 4 });

/** Each wall's own frame, on its outer face and on its inner one. */
const FRAMES = {
  front: { outer: (u, y, w) => [u, y, Z + w], inner: (u, y, w) => [u, y, IZ - w] },
  back: { outer: (u, y, w) => [u, y, -Z - w], inner: (u, y, w) => [u, y, -IZ + w] },
  west: { outer: (u, y, w) => [-X - w, y, u], inner: (u, y, w) => [-IX + w, y, u] },
  east: { outer: (u, y, w) => [X + w, y, u], inner: (u, y, w) => [IX - w, y, u] },
} satisfies Record<string, Record<"outer" | "inner", WallFrame>>;

/** The corner blocks, one on another, turned by turns along one wall and the other: how high each lies and how far it runs each way. */
const CORNERS = (() => {
  const heights = [0, 0.34, LEDGE.high, 1.2, 1.58, 2.12, 2.6, TOP];
  return heights.slice(1).map((y1, i) => ({ y0: heights[i]!, y1, x: i % 2 ? 0.44 : 0.69, z: i % 2 ? 0.82 : 0.48 }));
})();
const PROUD = 0.045;

/** The corner blocks of a gable. The ones under the ledge of the street gable stand out with it. */
function corners(way: 1 | -1): BufferGeometry[] {
  return [1, -1].flatMap((side) =>
    CORNERS.map((c, i) => {
      const out = PROUD + (way < 0 && c.y1 <= LEDGE.high ? LEDGE.out : 0);
      const [xa, xb] = [way * (X + out), way * (X - c.x)];
      const [za, zb] = [side * (Z + PROUD), side * (Z - c.z)];
      return blockStone([Math.min(xa, xb), c.y0 + 0.012, Math.min(za, zb)], [Math.max(xa, xb), c.y1 - 0.012, Math.max(za, zb)], [[way, 0, 0], [0, 0, side]], i * 3.7 + way * 11 + side * 5);
    }),
  );
}
const blockAt = (y: number) => CORNERS.find((c) => y < c.y1) ?? CORNERS[CORNERS.length - 1]!;

/** The far long wall is seen less, and has fewer chips. */
const FAR: Laying = { ...OUTSIDE, tries: [60, 34, 24] };

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
const surfaceOf = (a: Vector3, b: Vector3): Drawing["surface"] => {
  const d = b.clone().sub(a);
  return Math.abs(d.y) > Math.max(Math.abs(d.x), Math.abs(d.z)) ? "boards" : Math.abs(d.x) > Math.abs(d.z) ? "logsX" : "logsZ";
};
/** A pole from one point to another, each of its own tone. */
const pole = (a: Vector3, b: Vector3, r: number, segments = 6): Drawing => ({ surface: surfaceOf(a, b), geometry: varied(rod(a, b, r, segments, r * 0.88), [a.x + b.y, a.y, a.z + b.z], 0.2) });
/** A sawn board as a box, by its corners, in the grain that suits its longest side. */
function plank(min: Point, max: Point, light = 1): Drawing {
  const size: Point = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const longest = size.indexOf(Math.max(...size));
  const by = light * (0.84 + 0.36 * hash3(min[0], min[1], min[2]));
  return { surface: longest === 0 ? "boardsX" : longest === 1 ? "boards" : "boardsZ", geometry: tint(block(size, [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]), by) };
}
const boxOf = (min: Point, max: Point): PartBox => ({ at: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2], size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] });

/** A sash of bars in a window without glass, halfway through its wall. */
function bars(frame: WallFrame, w: BrickOpening): Drawing[] {
  const mid = -THICK / 2;
  const bar = (u0: number, u1: number, y0: number, y1: number): Drawing => {
    const [a, b] = [frame(u0, y0, mid - 0.025), frame(u1, y1, mid + 0.025)];
    return plank([0, 1, 2].map((k) => Math.min(a[k]!, b[k]!)) as Point, [0, 1, 2].map((k) => Math.max(a[k]!, b[k]!)) as Point, 1.1);
  };
  const c = (w.from + w.to) / 2;
  const out = [bar(w.from, w.to, w.bottom, w.bottom + 0.045), bar(w.from, w.from + 0.045, w.bottom, w.foot + 0.03), bar(w.to - 0.045, w.to, w.bottom, w.foot + 0.03), bar(w.from, w.to, w.foot, w.foot + 0.04)];
  return [...out, bar(c - 0.018, c + 0.018, w.bottom, w.crown), bar(c - 0.2, c - 0.168, w.bottom, w.foot), bar(c + 0.168, c + 0.2, w.bottom, w.foot)];
}

/** A gable: its stones, corner blocks and log triangle with a hatch in it. */
function gable(way: 1 | -1): Drawing[] {
  const { outer, inner } = way < 0 ? FRAMES.west : FRAMES.east;
  const street = way < 0;
  const windows = [street ? STREET : GABLE];
  const off = windows.map(offOpening);
  const seed = street ? 11 : 23;
  const clearOf = (u: number, y: number) => Math.abs(u) < Z - blockAt(y).z - 0.008 && off.every((f) => f(u, y));
  // Its two ends, which carry on the long walls' faces.
  const ends = [1, -1].map((side) => {
    const end: WallFrame = (u, y, w) => [way * u, y, side * (Z + w)];
    return stones(end, { from: IX, to: X, bottom: 0, high: TOP }, OUTSIDE, seed + 3 + side, (u, y) => u < X - blockAt(y).x - 0.008);
  });
  const list: Drawing[] = [
    { surface: "mortar", geometry: merged([mortarWall(outer, -Z, Z, 0, TOP, THICK, windows.map(through)), ...(street ? [mortarWall((u, y, w) => outer(u, y, w + LEDGE.out), -Z, Z, 0, LEDGE.high, LEDGE.out + 0.02)] : [])]) },
    {
      surface: "granite",
      geometry: merged([
        ...corners(way),
        ...ends,
        stones(outer, { from: -Z, to: Z, bottom: street ? LEDGE.high + 0.01 : 0, high: TOP }, OUTSIDE, seed, clearOf),
        ...(street ? [stones((u, y, w) => outer(u, y, w + LEDGE.out), { from: -Z, to: Z, bottom: 0, high: LEDGE.high }, OUTSIDE, seed + 1, clearOf)] : []),
        // Behind the long walls too, which leave this face bare where they are hidden.
        stones(inner, { from: -Z, to: Z, bottom: FLOOR, high: TOP }, INSIDE, seed + 2, (u, y) => windows.every((w) => u < w.from - 0.02 || u > w.to + 0.02 || y < w.bottom - 0.02 || y > w.crown + 0.02)),
      ]),
    },
    ...windows.flatMap((w) => [{ surface: "brick" as const, geometry: merged(brickSurround(outer, { ...w, deep: 0.2, sill: true }, 5)) }, ...bars(outer, w)]),
  ];
  // The hatch to the hay, of upright boards: its battens inside and its frame outside.
  const [y0, y1, half] = [HATCH.bottom, HATCH.top, HATCH.half];
  const x = (d0: number, d1: number): [number, number] => [Math.min(way * d0, way * d1), Math.max(way * d0, way * d1)];
  const piece = (d: [number, number], y: readonly [number, number], z: readonly [number, number], light = 1) => plank([d[0], y[0], z[0]], [d[1], y[1], z[1]], light);
  for (let i = 0; i < 4; i++) list.push(piece(x(LX - 0.02 + 0.006 * (i % 2), LX + 0.02 + 0.006 * (i % 2)), [y0, y1], [-half + i * (half / 2), -half + (i + 1) * (half / 2)], 1.05));
  for (const y of [y0 + 0.14, y1 - 0.22]) list.push(piece(x(LX - 0.06, LX - 0.02), [y, y + 0.09], [-half + 0.03, half - 0.03]));
  for (const z of [-half - 0.09, half]) list.push(piece(x(LX - 0.14, LX + 0.15), [y0 - 0.02, y1 + 0.02], [z, z + 0.09]));
  for (const y of [y0 - 0.1, y1]) list.push(piece(x(LX - 0.14, LX + 0.16), [y, y + 0.09], [-half - 0.13, half + 0.13]));
  // A board under each slope closes the steps the log ends leave against the roof.
  const up = Math.hypot(1, PITCH);
  for (const side of [1, -1]) {
    const normal = at(0, 1 / up, (side * PITCH) / up);
    const along = (z: number) => at(way * LX, roof.eave + PITCH * (roof.depth / 2 - z), side * z).addScaledVector(normal, -0.135);
    // Stood on its edge: its flat face looks out of the gable.
    list.push({ surface: "logsZ", geometry: tint(board(along(LZ + 0.32), along(0.02), 0.26, 0.15, at(way, 0, 0)), 0.8) });
  }
  return list;
}
const HATCH = { bottom: 4.05, top: 5.05, half: 0.4 } as const;
const gableWall = (way: 1 | -1): Wall => ({ axis: "z", at: way * LX, from: -LZ, to: LZ, base: TOP, courses: 1, offset: 0, gable: true, openings: [{ from: -HATCH.half - 0.05, to: HATCH.half + 0.05, bottom: HATCH.bottom - 0.02, top: HATCH.top + 0.02 }] });
/** The two logs on each long wall that carry the rafters. The stones run up to them. */
const plate = (side: 1 | -1): Wall => ({ axis: "x", at: side * LZ, from: -LX, to: LX, base: TOP, courses: 2, offset: 0.5 });
const LONG_TOP = TOP + log.rise / 2;
const PLATE_TOP = TOP + 1.5 * log.rise + log.diameter;
/** What is left between those logs and the roof's underside. */
const EAVES = { bottom: PLATE_TOP - 0.06, top: roof.eave + PITCH * (roof.depth / 2 - LZ - 0.02) - 0.015 } as const;

function longWall(side: 1 | -1): Drawing[] {
  const { outer, inner } = side > 0 ? FRAMES.front : FRAMES.back;
  const arches = side > 0 ? Object.values(DOORS) : [];
  const windows = side > 0 ? [] : BACK;
  const holes = [...arches.map(reveal), ...windows.map(through)].sort((a, b) => a.from - b.from);
  const off = [...arches.map(opening), ...windows].map(offOpening);
  const seed = side > 0 ? 41 : 57;
  const brick = [...arches.flatMap((c, i) => brickSurround(outer, { ...opening(c), deep: BRICK_DEEP }, 30 + i * 9)), ...windows.flatMap((w, i) => brickSurround(outer, { ...w, deep: 0.2, sill: true }, 60 + i * 7))];
  // The sides of each doorway behind the brick, with stones set nearly flush, out of the leaves' way.
  const flush: Laying = { ...INSIDE, out: 0.012 };
  const sides = arches.flatMap((c) =>
    [-1, 1].map((s) => stones((u, y, w) => [c + s * (1.12 - w), y, IZ + u], { from: 0, to: THICK - BRICK_DEEP, bottom: FLOOR, high: 1.6 }, flush, seed + 5 + s + c)),
  );
  return [
    { surface: "mortar", geometry: mortarWall(outer, -IX, IX, 0, LONG_TOP, THICK, holes) },
    {
      surface: "granite",
      geometry: merged([
        stones(outer, { from: -IX, to: IX, bottom: 0, high: LONG_TOP }, side > 0 ? OUTSIDE : FAR, seed, (u, y) => off.every((f) => f(u, y))),
        stones(inner, { from: -IX, to: IX, bottom: FLOOR, high: LONG_TOP }, INSIDE, seed + 1, (u, y) => holes.every((h) => u < h.from - 0.02 || u > h.to + 0.02 || y < h.bottom - 0.02 || y > h.top(u) + 0.03)),
        ...sides,
        // Its two ends, which the gables cover until they are hidden.
        ...(side < 0 ? [-1, 1].map((s) => stones((u, y, w) => [s * (IX + w), y, -u], { from: IZ, to: Z, bottom: 0, high: LONG_TOP }, INSIDE, seed + 9 + s)) : []),
      ]),
    },
    ...(brick.length ? [{ surface: "brick" as const, geometry: merged(brick) }] : []),
    // A board on the upper log closes the eaves up to the roof.
    { surface: "logsX", geometry: tint(block([2 * LX, EAVES.top - EAVES.bottom, 0.04], [0, (EAVES.top + EAVES.bottom) / 2, side * LZ]), 0.7) },
    ...windows.flatMap((w) => bars(outer, w)),
  ];
}

/** The front wall's boxes: a pier on each side of each doorway, and the arch over it in three steps. */
function frontBoxes(): PartBox[] {
  const boxes: PartBox[] = [];
  let from = -IX;
  for (const c of Object.values(DOORS)) {
    const [a, b] = [c - WIDE / 2, c + WIDE / 2];
    boxes.push(boxOf([from, 0, IZ], [a, PLATE_TOP, Z]), boxOf([a, 1.6, IZ], [a + 0.35, PLATE_TOP, Z]), boxOf([a + 0.35, 1.86, IZ], [b - 0.35, PLATE_TOP, Z]), boxOf([b - 0.35, 1.6, IZ], [b, PLATE_TOP, Z]));
    from = b;
  }
  return [...boxes, boxOf([from, 0, IZ], [IX, PLATE_TOP, Z])];
}

/** A gable's boxes: its stones, and its logs in steps under the roof. */
function gableBoxes(way: 1 | -1): PartBox[] {
  const x = (a: number, b: number): [number, number] => [Math.min(way * a, way * b), Math.max(way * a, way * b)];
  const [s0, s1] = x(IX, X);
  const boxes = [boxOf([s0, 0, -Z], [s1, TOP, Z])];
  if (way < 0) boxes.push(boxOf([-X - LEDGE.out, 0, -Z], [-X, LEDGE.high, Z]));
  const [l0, l1] = x(LX - 0.11, LX + 0.11);
  const steps = 4;
  const rise = (roof.ridge - 0.3 - TOP) / steps;
  for (let i = 0; i < steps; i++) {
    const y = TOP + i * rise;
    const half = Math.min(LZ, (roof.ridge - y - rise / 2) / PITCH);
    boxes.push(boxOf([l0, y, -half], [l1, y + rise, half]));
  }
  return boxes;
}

/** Stamped earth, uneven and paler where it is trodden, with a stone sill in each doorway. */
function ground(): Drawing[] {
  const cell = 0.42;
  const [nx, nz] = [Math.round((2 * IX) / cell), Math.round((2 * IZ) / cell)];
  const height = (x: number, z: number) => FLOOR + 0.012 * (hash3(x, 3, z) - 0.6);
  const quads: BufferGeometry[] = [];
  const cellAt = (x0: number, x1: number, z0: number, z1: number) => {
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const trodden = Math.max(...Object.values(DOORS).map((c) => Math.max(0, 1 - Math.abs(x - c) / 1.4)), Math.max(0, 1 - Math.abs(z - 1) / 1.1) * 0.8);
    const p = (a: number, b: number): Point => [a, height(a, b), b];
    quads.push(tint(polygons([[p(x0, z0), p(x0, z1), p(x1, z1), p(x1, z0)]]), 0.8 + 0.28 * trodden + 0.12 * (hash3(x, 1, z) - 0.5)));
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) cellAt(-IX + (2 * IX * i) / nx, -IX + (2 * IX * (i + 1)) / nx, -IZ + (2 * IZ * j) / nz, -IZ + (2 * IZ * (j + 1)) / nz);
  const sills: BufferGeometry[] = [];
  for (const c of Object.values(DOORS)) {
    for (let i = 0; i < 6; i++) cellAt(c - 1.12 + (2.24 * i) / 6, c - 1.12 + (2.24 * (i + 1)) / 6, IZ, Z - BRICK_DEEP + 0.02);
    // Four flat stones across it, worn level.
    const joints = [-0.95, -0.42, 0.1, 0.52, 0.95];
    for (let i = 0; i < 4; i++) sills.push(blockStone([c + joints[i]! + 0.008, -0.1, Z - BRICK_DEEP + 0.01], [c + joints[i + 1]! - 0.008, FLOOR + 0.006, Z + 0.1 + 0.05 * hash3(i, c, 1)], [[0, 1, 0], [0, 0, 1], [1, 0, 0], [-1, 0, 0]], i + c, 0.025));
  }
  return [
    { surface: "earth", geometry: merged(quads) },
    { surface: "granite", geometry: merged(sills) },
  ];
}

/** Loose straw over a rectangle, blade by blade. */
function scattered(x: readonly [number, number], z: readonly [number, number], count: number, y = FLOOR, seed = 1, light = 1): BufferGeometry {
  const list: BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const r = (k: number) => hash3(i + 0.5, k + 0.5, seed + x[0]);
    const [cx, cz] = [x[0] + (x[1] - x[0]) * r(1), z[0] + (z[1] - z[0]) * r(2)];
    const [a, long, w] = [r(3) * Math.PI, 0.04 + 0.08 * r(4), 0.005];
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const [y0, y1] = [y + 0.008 + 0.012 * r(5), y + 0.008 + 0.03 * r(6)];
    list.push(tint(polygons([[[cx - dx * long + dz * w, y0, cz - dz * long - dx * w], [cx - dx * long - dz * w, y0, cz - dz * long + dx * w], [cx + dx * long - dz * w, y1, cz + dz * long + dx * w], [cx + dx * long + dz * w, y1, cz + dz * long - dx * w]]]), light * (0.75 + 0.5 * r(7))));
  }
  return merged(list);
}

/** A heap or a litter of straw or hay: a soft mound on a rectangle, `high` at its middle, with blades sticking out. */
function heap(x: readonly [number, number], z: readonly [number, number], high: number, y: number, colour: string, seed: number, cells = 6, flat = 0.5): Drawing {
  const [nx, nz] = [cells, Math.max(3, Math.round((cells * (z[1] - z[0])) / (x[1] - x[0])))];
  const p = (i: number, j: number): Point => {
    const [a, b] = [(2 * i) / nx - 1, (2 * j) / nz - 1];
    const edge = Math.max(0, 1 - Math.abs(a) ** 4) * Math.max(0, 1 - Math.abs(b) ** 4);
    const inner = i > 0 && i < nx && j > 0 && j < nz;
    const j1 = inner ? hash3(i, j, seed) - 0.5 : 0;
    const pull = 1 - 0.12 * Math.abs(a * b) ** 2;
    return [(x[0] + x[1]) / 2 + ((x[1] - x[0]) / 2) * a * pull + j1 * 0.08, y - 0.01 + high * edge ** flat * (0.8 + 0.5 * (j1 + 0.5)), (z[0] + z[1]) / 2 + ((z[1] - z[0]) / 2) * b * pull + j1 * 0.08];
  };
  // One smooth skin, lighter and darker in soft patches.
  const skin = new BufferGeometry();
  const points: Point[] = [];
  const index: number[] = [];
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= nz; j++) {
      points.push(p(i, j));
      const k = i * (nz + 1) + j;
      if (i < nx && j < nz) index.push(k, k + 1, k + nz + 2, k, k + nz + 2, k + nz + 1);
    }
  skin.setAttribute("position", new Float32BufferAttribute(points.flat(), 3));
  skin.setAttribute("color", new Float32BufferAttribute(points.flatMap((_, k) => Array<number>(3).fill(0.8 + 0.35 * hash3(k, seed, 1))), 3));
  skin.setIndex(index);
  skin.computeVertexNormals();
  const faces: BufferGeometry[] = [skin];
  const loose = Math.round((x[1] - x[0]) * (z[1] - z[0]) * 28);
  for (let i = 0; i < loose; i++) {
    const r = (k: number) => hash3(i + 0.2, k, seed + 4);
    const q = p(Math.min(nx - 1, 1 + Math.floor(r(1) * (nx - 1))), Math.min(nz - 1, 1 + Math.floor(r(2) * (nz - 1))));
    const [dx, dy, dz] = [(r(3) - 0.5) * 0.3, 0.02 + 0.09 * r(4), (r(5) - 0.5) * 0.3];
    faces.push(tint(polygons([[[q[0] + (r(6) - 0.5) * 0.2, q[1] - 0.02, q[2] + (r(7) - 0.5) * 0.2], [q[0] + dx, q[1] + dy, q[2] + dz], [q[0] + dx + 0.012, q[1] + dy - 0.004, q[2] + dz + 0.012]]]), 0.8 + 0.5 * r(8)));
  }
  const g = merged(faces);
  // Every blade and facet in the heap's own colour.
  const c = g.getAttribute("color");
  const t = new Color(colour);
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * t.r, c.getY(i) * t.g, c.getZ(i) * t.b);
  return { surface: "freshStraw", geometry: g };
}
const HAY = "#d0d2b8";
const STRAW = "#efe5ca";
const LITTER = "#aa9e8a";

/** Rafters in pairs, notched over the wall logs and crossed at the ridge, and the beams that tie the walls. */
function timbers(): Drawing[] {
  const list: Drawing[] = [];
  const up = Math.hypot(1, PITCH);
  // Under the covering and the poles that carry it.
  const deep = 0.075 + 0.07;
  const line = (x: number, side: number, z: number) => at(x, roof.eave + PITCH * (roof.depth / 2 - z) - deep / up, side * (z - (deep * PITCH) / up));
  const pairs = 11;
  for (let i = 0; i < pairs; i++) {
    const x = -5.6 + (11.2 * i) / (pairs - 1);
    for (const side of [1, -1]) list.push(pole(line(x + side * 0.06, side, roof.depth / 2 - 0.12), line(x + side * 0.06, side, -0.02), 0.075));
    // A short tie high up in every pair.
    if (i % 2 === 0) list.push(pole(at(x, 5.85, -1.12), at(x, 5.85, 1.12), 0.05));
  }
  return list;
}
const BEAMS = [-4.35, -1.95, 2.3, 4.2];
const beams = (): Drawing[] => BEAMS.map((x) => pole(at(x, PLATE_TOP - 0.1, -LZ - 0.3), at(x, PLATE_TOP - 0.1, LZ + 0.3), 0.12, 8));

/** The loft over the sheep and a little way over the cattle: loose poles over the beams, and hay. */
const LOFT = { from: -0.45, to: 5.7, half: 3.05, y: PLATE_TOP + 0.07 } as const;
function loft(): Drawing[] {
  const list: Drawing[] = [];
  const count = 34;
  for (let i = 0; i < count; i++) {
    const z = -LOFT.half + (2 * LOFT.half * (i + 0.5)) / count;
    const j = hash3(i, 2, 5);
    list.push(pole(at(LOFT.from - 0.35 * j, LOFT.y + 0.02 * j, z), at(LOFT.to, LOFT.y + 0.02 * j, z + 0.05 * (j - 0.5)), 0.055 + 0.02 * j, 5));
  }
  list.push(heap([0.1, 5.6], [-2.75, 2.75], 1.15, LOFT.y + 0.05, HAY, 71, 12, 0.7));
  return list;
}

/** The manger along the street wall, and the hay in it. */
const MANGER = { x: [-5.73, -5.13], z: [-2.95, 2.95] } as const;
function manger(): Drawing[] {
  const [x0, x1] = MANGER.x;
  const [z0, z1] = MANGER.z;
  const list: Drawing[] = [];
  const joints = [z0, -1.02, 1.02, z1];
  for (let i = 0; i < 3; i++) {
    const [a, b] = [joints[i]! + 0.005, joints[i + 1]! - 0.005];
    list.push(plank([x1 - 0.045, 0.42, a], [x1, 0.62, b]), plank([x1 - 0.05, 0.627, a], [x1 + 0.005, 0.82, b]), plank([x0, 0.42, a], [x0 + 0.04, 0.98, b]), plank([x0 + 0.04, 0.42, a], [x1 - 0.045, 0.46, b]));
    list.push(heap([x0 + 0.06, x1 - 0.06], [a + 0.08, b - 0.08], 0.36, 0.47, HAY, 80 + i, 4, 0.6));
  }
  for (const z of [z0 + 0.12, -1.02, 1.02, z1 - 0.12]) for (const x of [x0 + 0.08, x1 - 0.1]) list.push(pole(at(x, FLOOR - 0.02, z), at(x, 0.44, z), 0.055));
  // A rail along its edge that the cows are tied to.
  list.push(pole(at(x1 + 0.02, 0.87, z0), at(x1 + 0.02, 0.87, z1), 0.045));
  return list;
}

/** The partitions between the three cow stalls: posts, two boards and a pole over them. */
const STALLS = { x: [-5.02, -3.42], at: [-1.02, 1.02] } as const;
function stalls(): Drawing[] {
  const [x0, x1] = STALLS.x;
  const list: Drawing[] = [];
  for (const z of STALLS.at) {
    list.push(pole(at(x1, FLOOR - 0.03, z), at(x1, 1.62, z), 0.075, 8), pole(at(x0, FLOOR - 0.03, z), at(x0, 1.3, z), 0.06, 8));
    list.push(plank([x0, 0.24, z - 0.02], [x1, 0.46, z + 0.02]), plank([x0, 0.52, z - 0.02], [x1, 0.75, z + 0.02]));
    list.push(pole(at(x0 - 0.08, 1.18, z), at(x1 + 0.12, 1.1, z), 0.05));
  }
  return list;
}
function bedding(): Drawing[] {
  const list: Drawing[] = [-2.03, 0, 2.03].map((z, i) => heap([-5.1, -3.35], [z - 0.92, z + 0.92], 0.07, FLOOR, LITTER, 90 + i, 6));
  list.push(heap([1.3, 3.45], [-2.9, -0.85], 0.07, FLOOR, STRAW, 95, 6), heap([4.45, 5.7], [-2.9, -1.2], 0.08, FLOOR, LITTER, 96, 5), heap([-0.66, 0.82], [-2.92, -1.35], 0.08, FLOOR, STRAW, 97, 5));
  list.push({ surface: "freshStraw", geometry: merged([scattered([-3.5, 0.8], [-2.9, 2.9], 330, FLOOR, 1, 0.7), scattered([1.25, 5.7], [-1, 2.95], 260, FLOOR, 2, 0.7), scattered([-3.1, -1.3], [2.6, 3.7], 50, FLOOR, 3), scattered([2.5, 4.3], [2.6, 3.7], 40, FLOOR, 4)]) });
  return list;
}

/** A low fence of posts, two rails and upright sticks, as the museum's sheep pen has. */
function fence(a: readonly [number, number], b: readonly [number, number], high: number, sticks: number): Drawing[] {
  const p = (t: number, y: number) => at(a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t);
  const list = [pole(p(0, 0.16), p(1, 0.17), 0.04), pole(p(0, high - 0.1), p(1, high - 0.08), 0.045)];
  for (let i = 0; i < sticks; i++) {
    const t = (i + 0.5) / sticks;
    list.push(pole(p(t, 0.16), p(t + 0.1 * (hash3(i, a[0], b[1]) - 0.5) / sticks, high - 0.09), 0.018, 5));
  }
  return list;
}
const post = (x: number, z: number, high: number): Drawing => pole(at(x, FLOOR - 0.03, z), at(x, high, z), 0.065, 8);

/** The sheep pen in the corner behind the partition, with a rack for their hay on the wall. */
const PEN = { x: [1.2, 3.55], z: [-2.98, -0.78], high: 0.86 } as const;
function pen(): Drawing[] {
  const [x0, x1] = PEN.x;
  const [z0, z1] = PEN.z;
  const gate = x1 - 0.85;
  const list = [...fence([x0, z1], [gate, z1], PEN.high, 8), ...fence([gate + 0.08, z1], [x1, z1], PEN.high - 0.06, 5), ...fence([x1, z0], [x1, z1], PEN.high, 11)];
  list.push(post(x0 + 0.03, z1, PEN.high + 0.08), post(gate, z1, PEN.high + 0.1), post(x1, z1, PEN.high + 0.12), post(x1, z0 + 0.06, PEN.high + 0.08));
  // The rack: two rails and slanted sticks, full of hay.
  const rail = (y: number, z: number) => pole(at(1.35, y, z), at(3.3, y, z), 0.035);
  list.push(rail(0.72, z0 + 0.12), rail(1.22, z0 + 0.45));
  for (let i = 0; i <= 11; i++) list.push(pole(at(1.42 + i * 0.165, 0.72, z0 + 0.12), at(1.42 + i * 0.165, 1.24, z0 + 0.46), 0.014, 4));
  for (const x of [1.38, 3.27]) list.push(pole(at(x, 1.22, z0 + 0.47), at(x, 1.3, z0 - 0.02), 0.028));
  list.push(heap([1.45, 3.2], [z0 + 0.02, z0 + 0.4], 0.36, 0.86, HAY, 101, 7, 0.6));
  return list;
}

/** The pig's sty: a fence of rough boards, and a trough hewn from a log. */
const STY = { x: [4.47, 5.75], z: [-2.98, -1.1], high: 0.88 } as const;
function boarded(a: readonly [number, number], b: readonly [number, number], high: number, rows = 4): Drawing[] {
  const list: Drawing[] = [];
  const alongX = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]);
  const each = (high - 0.1) / rows;
  for (let i = 0; i < rows; i++) {
    const [y0, y1] = [0.1 + i * each + 0.012, 0.1 + (i + 1) * each - 0.012];
    list.push(alongX ? plank([a[0], y0, a[1] - 0.018], [b[0], y1, a[1] + 0.018]) : plank([a[0] - 0.018, y0, a[1]], [a[0] + 0.018, y1, b[1]]));
  }
  return list;
}
function sty(): Drawing[] {
  const [x0, x1] = STY.x;
  const [z0, z1] = STY.z;
  const list = [...boarded([x0, z1], [x1, z1], STY.high), ...boarded([x0, z0], [x0, z1], STY.high)];
  list.push(post(x0, z1 - 0.06, STY.high + 0.12), post(x1 - 0.06, z1 - 0.07, STY.high + 0.06), post(x0 + 0.06, z0 + 0.07, STY.high + 0.06), post(5.05, z1 - 0.07, STY.high + 0.04));
  return [...list, ...trough([4.62, 5.6], z1 - 0.42)];
}
function trough([x0, x1]: readonly [number, number], z: number): Drawing[] {
  return [plank([x0, FLOOR, z - 0.17], [x1, FLOOR + 0.1, z + 0.17], 0.85), plank([x0, FLOOR + 0.1, z - 0.17], [x1, FLOOR + 0.27, z - 0.11]), plank([x0, FLOOR + 0.1, z + 0.11], [x1, FLOOR + 0.27, z + 0.17]), plank([x0, FLOOR + 0.1, z - 0.11], [x0 + 0.08, FLOOR + 0.26, z + 0.11]), plank([x1 - 0.08, FLOOR + 0.1, z - 0.11], [x1, FLOOR + 0.26, z + 0.11])];
}

/** The calves' pen, of boards, in the corner by the partition. */
const CALVES = { x: [-0.75, 0.87], z: [-2.98, -1.25], high: 0.95 } as const;
function calves(): Drawing[] {
  const [x0, x1] = CALVES.x;
  const [z0, z1] = CALVES.z;
  return [...boarded([x0, z1], [x1, z1], CALVES.high, 3), ...boarded([x0, z0], [x0, z1], CALVES.high, 3), post(x0, z1 - 0.07, 1.08), post(0.05, z1 - 0.07, 1.02), post(x1 - 0.06, z1 - 0.07, 1.02), post(x0 + 0.07, z0 + 0.07, 1.02)];
}

/** A bin for chaff, with a sloping lid. */
const BIN = { x: [1.2, 2.08], z: [1.98, 2.95] } as const;
function bin(): Drawing[] {
  const [x0, x1] = BIN.x;
  const [z0, z1] = BIN.z;
  const list: Drawing[] = [];
  for (let i = 0; i < 3; i++) {
    const [y0, y1] = [FLOOR + i * 0.21 + 0.004, FLOOR + (i + 1) * 0.21 - 0.004];
    list.push(plank([x0, y0, z0], [x0 + 0.03, y1, z1]), plank([x1 - 0.03, y0, z0], [x1, y1, z1]), plank([x0 + 0.03, y0, z0], [x1 - 0.03, y1, z0 + 0.03]), plank([x0 + 0.03, y0, z1 - 0.03], [x1 - 0.03, y1, z1]));
  }
  for (let i = 0; i < 4; i++) {
    const [a, b] = [z0 - 0.03 + ((z1 - z0 + 0.06) * i) / 4 + 0.004, z0 - 0.03 + ((z1 - z0 + 0.06) * (i + 1)) / 4 - 0.004];
    const m = (a + b) / 2;
    list.push({ surface: "boardsX", geometry: varied(board(at(x0, FLOOR + 0.75, m), at(x1 + 0.05, FLOOR + 0.655, m), b - a, 0.028, at(0, 1, 0)), [x0, i, m]) });
  }
  return list;
}

/** What stands about: a ladder to the hay, a dung fork, a bucket and a milking stool. */
const LADDER = { x: -1.32, foot: -2.2, head: -2.93, top: 3.45 } as const;
function ladder(): Drawing[] {
  const { x, foot, head, top } = LADDER;
  const side = (s: number) => pole(at(x + s, FLOOR, foot), at(x + s * 0.92, top, head), 0.035);
  const list = [side(-0.2), side(0.2)];
  for (let i = 1; i <= 10; i++) {
    const t = i / 11;
    list.push(pole(at(x - 0.22, FLOOR + (top - FLOOR) * t, foot + (head - foot) * t), at(x + 0.22, FLOOR + (top - FLOOR) * t, foot + (head - foot) * t), 0.018, 5));
  }
  return list;
}
function tools(): Drawing[] {
  const list: Drawing[] = [];
  // The fork leans on the back wall, its wooden shaft up.
  const [a, b] = [at(-3.02, 0.42, -2.62), at(-3.0, 1.75, -2.96)];
  list.push(pole(a, b, 0.017, 6));
  const down = a.clone().sub(b).normalize();
  const iron: BufferGeometry[] = [rod(at(a.x - 0.11, a.y, a.z), at(a.x + 0.11, a.y, a.z), 0.011, 5)];
  for (const d of [-0.11, -0.037, 0.037, 0.11]) iron.push(rod(at(a.x + d, a.y, a.z), at(a.x + d, a.y, a.z).addScaledVector(down, 0.36), 0.009, 5, 0.004));
  // The bucket, of staves with two hoops.
  const [bx, bz, r] = [-3.0, -0.62, 0.15];
  for (let i = 0; i < 12; i++) {
    const [t0, t1] = [(i / 12) * 2 * Math.PI, ((i + 0.94) / 12) * 2 * Math.PI];
    const q = (t: number, y: number, s: number): Point => [bx + Math.cos(t) * r * s, y, bz + Math.sin(t) * r * s];
    const [y0, y1] = [FLOOR + 0.005, FLOOR + 0.27];
    const g = polygons([[q(t0, y0, 0.88), q(t0, y1, 1), q(t1, y1, 1), q(t1, y0, 0.88)], [q(t1, y0, 0.78), q(t1, y1, 0.9), q(t0, y1, 0.9), q(t0, y0, 0.78)], [q(t0, y1, 0.9), q(t1, y1, 0.9), q(t1, y1, 1), q(t0, y1, 1)]]);
    list.push({ surface: "boards", geometry: tint(g, 1.15 + 0.35 * hash3(i, 4, 9)) });
  }
  list.push({ surface: "boards", geometry: tint(rod(at(bx, FLOOR + 0.02, bz), at(bx, FLOOR + 0.05, bz), r * 0.85, 12), 0.8) });
  for (const [y, s] of [[0.06, 0.905], [0.2, 0.975]] as const) {
    const hoop: Point[][] = [];
    for (let i = 0; i < 12; i++) {
      const q = (k: number, h: number): Point => [bx + Math.cos((k / 12) * 2 * Math.PI) * (r * s + 0.008), FLOOR + y + h, bz + Math.sin((k / 12) * 2 * Math.PI) * (r * s + 0.008)];
      hoop.push([q(i, 0), q(i, 0.022), q(i + 1, 0.022), q(i + 1, 0)]);
    }
    iron.push(polygons(hoop));
  }
  // The stool: a round seat on three legs.
  const [sx, sz] = [-2.95, -1.45];
  list.push({ surface: "boardsX", geometry: tint(rod(at(sx, 0.3, sz), at(sx, 0.345, sz), 0.16, 10), 1.2) });
  for (let i = 0; i < 3; i++) list.push(pole(at(sx + 0.13 * Math.cos(i * 2.1), FLOOR, sz + 0.13 * Math.sin(i * 2.1)), at(sx + 0.08 * Math.cos(i * 2.1), 0.31, sz + 0.08 * Math.sin(i * 2.1)), 0.018, 5));
  return [...list, { surface: "iron", geometry: merged(iron) }];
}

/** A tin lantern with a lit glass, hung on a peg at a post. */
function lantern(x: number, y: number, z: number): Drawing[] {
  const iron = [rod(at(x, y - 0.13, z), at(x, y - 0.1, z), 0.06, 8), rod(at(x, y + 0.06, z), at(x, y + 0.13, z), 0.062, 8, 0.022), block([0.012, 0.09, 0.012], [x, y + 0.17, z])];
  for (let i = 0; i < 4; i++) iron.push(rod(at(x + 0.052 * Math.cos(i * 1.571 + 0.78), y - 0.1, z + 0.052 * Math.sin(i * 1.571 + 0.78)), at(x + 0.052 * Math.cos(i * 1.571 + 0.78), y + 0.06, z + 0.052 * Math.sin(i * 1.571 + 0.78)), 0.006, 4));
  return [
    { surface: "iron", geometry: merged(iron) },
    { surface: "lantern", geometry: rod(at(x, y - 0.1, z), at(x, y + 0.06, z), 0.04, 8) },
  ];
}
const LANTERNS = { cattle: [STALLS.x[1] + 0.16, 1.32, STALLS.at[1]], sheep: [PEN.x[1] + 0.16, 0.98, PEN.z[1]] } as const satisfies Record<string, Point>;
/** A lantern's peg, from the post it hangs on. */
const peg = (x: number, y: number, z: number): Drawing => pole(at(x - 0.2, y + 0.2, z), at(x + 0.04, y + 0.23, z), 0.014, 5);

/** The log wall between the rooms, with a way through it. */
const PARTITION = 1;
const WAY = { from: 0.45, to: 1.55, top: 1.95 } as const;
const partition: Wall = { axis: "z", at: PARTITION, from: -IZ, to: IZ, base: FLOOR, courses: 17, offset: 0, ends: [false, false], openings: [{ from: WAY.from, to: WAY.to, bottom: 0, top: WAY.top }] };

const furniture = (name: string, draw: () => Drawing[], boxes: PartBox[], solid = true): BuildingPart => ({ name, draw, boxes, ...(solid ? {} : { solid: false }) });
/** A fence's box, a little thicker than its boards. */
const rail = (a: readonly [number, number], b: readonly [number, number], high: number) => boxOf([Math.min(a[0], b[0]) - 0.05, 0, Math.min(a[1], b[1]) - 0.05], [Math.max(a[0], b[0]) + 0.05, high, Math.max(a[1], b[1]) + 0.05]);
const pick = <T extends { x: readonly [number, number]; z: readonly [number, number] }>(o: T) => ({ x0: o.x[0], x1: o.x[1], z0: o.z[0], z1: o.z[1] });
const [P, S, C] = [pick(PEN), pick(STY), pick(CALVES)];
const HEAP: HayHeap = { x: 0.48, z: 2.42, wide: 0.46, long: 0.52, high: 0.62, floor: FLOOR };

/** How far a room's ground runs into its walls. */
const SIDE = IX + 0.28;

const DAY = "#dfe6ee";
const about: WalkIn["about"] = {
  name: "Fieldstone animal shed",
  follows: "The cattle shed of the Setu farm (Vanatalo) from Lõkova village in Setomaa, now in Pskov oblast, Russia, built in 1905–1910 and photographed in 1979 before the farm was moved to the Estonian Open Air Museum. What stands inside follows sheds of other counties, since no source from Setomaa shows it.",
  settings: ["yard", "village"],
  references: [
    { title: "Setu farm, measured drawing of the street front", creator: "Estonian Open Air Museum; maker not stated, undated", licence: "Licence: none stated", url: "https://evm.ee/ekspositsioon/louna-eesti/setu-talu", took: "the shed's width, the heights of its stones, eaves and ridge, the roof's slope and overhang, the hatch, the window's place, the ledge, and red brick round the openings." },
    { title: "The shed from the street, EVM N 264:35", creator: "Vahur Lindunen, 1979, Estonian Open Air Museum", licence: "Licence: none stated", url: "https://www.muis.ee/museaalview/2919709", took: "the deep overhang at the gable, the log gable, the small brick-framed window and the size of the stones." },
    { title: "Street front, EVM N 261:11", creator: "Leon-Hannes Paiken, 1979, Estonian Open Air Museum", licence: "Licence: none stated", url: "https://www.muis.ee/museaalview/2910584", took: "how long and low the shed is, and the hatch in the gable." },
    { title: "The shed from the yard, EVM N 264:66", creator: "Vahur Lindunen, 1979, Estonian Open Air Museum", licence: "Licence: none stated", url: "https://www.muis.ee/museaalview/2920735", took: "the arched double door, its boards and straps, the toothed brick sides and brick arch, the large stones with chips in the mortar between them, and the thatch hanging over the door." },
    { title: "The shed's yard side, EVM N 264:40", creator: "Vahur Lindunen, 1979, Estonian Open Air Museum", licence: "Licence: none stated", url: "https://www.muis.ee/museaalview/2919723", took: "two arched double doors in the long wall, the arched tops of their leaves, and the thatch at the eaves." },
    { title: "Inside the shed, EVM N 264:68", creator: "Vahur Lindunen, 1979, Estonian Open Air Museum", licence: "Licence: none stated", url: "https://www.muis.ee/museaalview/2920760", took: "the smaller stones inside, the wall logs, rafters and roof poles, the log gable, and the hatch's boards and battens." },
    { title: "The shed's doorway from inside, EVM N 263:85", creator: "Leon-Hannes Paiken, 1979, Estonian Open Air Museum", licence: "Licence: none stated", url: "https://www.muis.ee/museaalview/2917868", took: "the deep doorway with brick outside and stone behind it, wider and higher towards the room, and how light falls through it." },
    { title: "Setu farm (Estonian Open Air Museum).02", creator: "Nenea hartia, 2023, Wikimedia Commons", licence: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Setu_farm_(Estonian_Open_Air_Museum).02.jpg", took: "the colours of the stones and the mortar, and the large corner stones." },
    { title: "Plan of a shed, stable and barn, ERM EJ 181:4, Leevaku, Räpina parish", creator: "Linda Kohk, 1958, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/657220", took: "rooms side by side with a doorway between them, a pen in a corner, and the beams across." },
    { title: "Two plans, ERM EJ 188:122, Karula parish", creator: "Eve Oruvee, 1959, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/657808", took: "cow stalls side by side, each with its manger at the wall, and a separate room for sheep." },
    { title: "Plan of a shed with every stall named, ERM EJ 1:22, Järvamaa", creator: "Richard Indreko, 1921, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/612880", took: "a passage from the door to the back wall, with the cows on one side and the sheep and pigs beyond the other." },
    { title: "Plan and section of a shed, ERM EJ 205:9, Kodavere parish", creator: "Mai Susi, 1960, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/684892", took: "a row of mangers along a wall, and small windows in the long wall across from the door." },
    { title: "Inside a log shed, ERM Fk 1164:12, Rapla county", creator: "Uudu Rips, 1950, Estonian National Museum", licence: "CC BY 4.0", url: "https://www.muis.ee/museaalview/689320", took: "cows in a row with their heads to the window wall, the bedding, and the trodden passage behind them." },
    { title: "Sheep pen in the Estonian Open Air Museum (Eesti Vabaõhumuuseum 6)", creator: "SofiRussia, 2012, Wikimedia Commons", licence: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Eesti_Vaba%C3%B5humuuseum_6.jpg", took: "the low pen of posts, rails and upright sticks." },
    { title: "Cow stall in the Estonian Open Air Museum (Rocca al Mare panoramio 28)", creator: "bynyalcin, 2014, Wikimedia Commons", licence: "CC BY 3.0", url: "https://commons.wikimedia.org/wiki/File:Rocca_al_Mare,_Tallinn,_Estonia_-_panoramio_(28).jpg", took: "the ceiling of loose poles over a beam." },
    { title: "How a granary is thatched, ERM EJ 214:20, Truba, Petseri district", creator: "Hugo Kajara, 1960, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/680917", took: "the thatch: poles tied along the roof, straw in courses that lap, and the edge cut straight." },
    { title: "Smoke cottage in Setomaa, ERM Fk 669:3", creator: "Viktor Reier, 1903, Estonian National Museum", licence: "CC BY 4.0", url: "https://www.muis.ee/museaalview/675284", took: "the thatch: its soft, uneven steps, its rounded hips and its plain ridge." },
    { title: "Eaves and corner, ERM Fk 1214:106, Serga, Setomaa", creator: "Uudu Rips, 1952, Estonian National Museum", licence: "CC BY 4.0", url: "https://www.muis.ee/museaalview/712660", took: "the thatch: how thick it is at the eaves and how it hangs over the poles." },
    { title: "Katuseraamat, a roofing handbook, p. 66", creator: "compiled by Joosep Metslang, 2016, Estonian Open Air Museum and Tammerraamat", licence: "Licence: none stated, © the museum and the authors", url: "https://media.voog.com/0000/0048/7241/files/katuseraamat_teabekogu.pdf#page=66", took: "the thatch: flat stones, or turf with stones, on the ridge." },
    { title: "Thatch from below, ERM Fk 3105:4105, Lithuania", creator: "Ants Viires, 1969, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/4778750", took: "the thatch: straw tied to its lowest pole with twists of straw." },
  ],
  changed: [
    "The doors open inward. A shed's door opens outward in the sources, for taking out the dung.",
    "The doorways are 0.2 m higher than the one measured by its bricks: 1.9 m at the middle of the arch.",
    "The leaves hang 0.4 m into the wall, not near its outer face, so that they can swing inward. The small window and shutter in the leaves are left out.",
    "The whole roof has one covering. In 1979 it had shingles towards the street and thatch over the yard.",
    "The ground is level. The real one falls to the street, where the ledge under the gable shows.",
    "The windows have wooden bars and no glass.",
  ],
  guessed: [
    "The length, 13 m: the photos show a long building, and no source measures it.",
    "The thickness of the walls, 0.7 m, by eye from the doorway.",
    "How far apart the two doors are.",
    "The back wall and its three windows, and the window in the gable away from the street, where only a hatch is known.",
    "Two rooms, and the log wall and the way through between them.",
    "Everything that stands in the rooms, and the loft with its hay.",
    "The boards that close the eaves over the wall logs.",
    "Turf with a few flat stones on the ridge: the roofing handbook gives it for the counties south of Pärnu, Viljandi and Tartu, and the photos show none.",
  ],
  shared: ["The way the loose hay by the partition is drawn, from the granary in a row."],
  tooNew: "The building is from 1905–1910, and brick round the openings suits no earlier. The lantern with a glass suits 1900 and later.",
};

export const shedFieldstone: WalkIn = {
  id: "shed_fieldstone",
  about,
  coverings: ["thatch", "shingle", "plank"],
  front: 0,
  log,
  roof,
  parts: [
    { name: "floor", draw: ground, boxes: [boxOf([-IX, -0.05, -IZ], [IX, FLOOR, IZ]), ...Object.values(DOORS).map((c) => boxOf([c - 1.12, -0.05, IZ], [c + 1.12, FLOOR, Z + 0.12]))] },
    { name: "wall-front", pieces: { walls: [plate(1)] }, draw: () => longWall(1), boxes: frontBoxes() },
    { name: "wall-back", pieces: { walls: [plate(-1)] }, draw: () => longWall(-1), boxes: [boxOf([-IX, 0, -Z], [IX, PLATE_TOP, -IZ])] },
    { name: "wall-street", pieces: { walls: [gableWall(-1)] }, draw: () => gable(-1), boxes: gableBoxes(-1) },
    { name: "wall-far", pieces: { walls: [gableWall(1)] }, draw: () => gable(1), boxes: gableBoxes(1) },
    {
      name: "partition",
      pieces: {
        walls: [partition],
        boards: [
          { min: [PARTITION - 0.14, FLOOR, WAY.from - 0.1], max: [PARTITION + 0.14, WAY.top, WAY.from] },
          { min: [PARTITION - 0.14, FLOOR, WAY.to], max: [PARTITION + 0.14, WAY.top, WAY.to + 0.1] },
          { min: [PARTITION - 0.15, WAY.top, WAY.from - 0.16], max: [PARTITION + 0.15, WAY.top + 0.12, WAY.to + 0.16] },
        ],
      },
    },
    { name: "roof", pieces: { roof }, draw: timbers },
    { name: "beams", draw: beams, boxes: BEAMS.map((x) => boxOf([x - 0.12, PLATE_TOP - 0.22, -LZ], [x + 0.12, PLATE_TOP + 0.02, LZ])), solid: false },
    { name: "loft", draw: loft, boxes: [boxOf([LOFT.from, LOFT.y - 0.06, -LOFT.half], [LOFT.to, LOFT.y + 0.1, LOFT.half])] },
    furniture("manger", manger, [boxOf([-IX, 0, -IZ], [MANGER.x[1], 0.9, IZ])]),
    furniture("stalls", () => [...stalls(), peg(...LANTERNS.cattle), ...lantern(...LANTERNS.cattle)], STALLS.at.map((z) => boxOf([STALLS.x[0] - 0.05, 0, z - 0.07], [STALLS.x[1] + 0.08, 1.2, z + 0.07]))),
    furniture("bedding", bedding, [boxOf([-5.1, 0, -2.95], [-3.35, FLOOR + 0.05, 2.95])], false),
    furniture("calf-pen", calves, [rail([C.x0, C.z1], [C.x1, C.z1], CALVES.high), rail([C.x0, C.z0], [C.x0, C.z1], CALVES.high)]),
    furniture("sheep-pen", () => [...pen(), peg(...LANTERNS.sheep), ...lantern(...LANTERNS.sheep)], [rail([P.x0, P.z1], [P.x1, P.z1], PEN.high), rail([P.x1, P.z0], [P.x1, P.z1], PEN.high)]),
    furniture("sty", sty, [rail([S.x0, S.z1], [S.x1, S.z1], STY.high), rail([S.x0, S.z0], [S.x0, S.z1], STY.high)]),
    furniture("bin", bin, [boxOf([BIN.x[0], 0, BIN.z[0]], [BIN.x[1], FLOOR + 0.72, BIN.z[1]])]),
    furniture(
      "hay-heap",
      () => [
        { surface: "hay", geometry: hayInside(HEAP, [14, 14]) },
        { surface: "straw", geometry: hayStalks(HEAP, { step: 0.12, beyond: 60, free: (x, z) => x > 0.04 && z < IZ - 0.08 }) },
      ],
      [boxOf([HEAP.x - 0.3, 0, HEAP.z - 0.34], [HEAP.x + 0.3, 0.4, HEAP.z + 0.34])],
    ),
    furniture("ladder", ladder, [boxOf([LADDER.x - 0.24, 0, -IZ], [LADDER.x + 0.24, 1.6, LADDER.foot + 0.05])]),
    furniture("tools", tools, [boxOf([-3.14, 0, -0.76], [-2.86, 0.3, -0.48]), boxOf([-3.1, 0, -1.6], [-2.8, 0.34, -1.3]), boxOf([-3.14, 0, -IZ], [-2.9, 1.5, -2.55])]),
  ],
  rooms: [
    { name: "cattle", area: { x: [-SIDE, PARTITION], z: [-LINE, LINE] }, floor: FLOOR, ceiling: PLATE_TOP },
    { name: "sheep", area: { x: [PARTITION, SIDE], z: [-LINE, LINE] }, floor: FLOOR, ceiling: PLATE_TOP },
  ],
  doorways: [
    { name: "cattle-door", panel: panel(DOORS.cattle), into: "cattle", door: LEAF },
    { name: "sheep-door", panel: panel(DOORS.sheep), into: "sheep", door: LEAF },
    { name: "way-through", panel: { axis: "z", at: PARTITION, facing: -1, from: WAY.from, to: WAY.to, bottom: FLOOR, top: WAY.top }, into: "sheep", from: "cattle", open: true },
  ],
  lights: [
    { name: "cattle-doorway", room: "cattle", at: [DOORS.cattle, 1.35, 2.5], colour: DAY, strength: 7, reach: 8, window: true, doorway: "cattle-door" },
    { name: "street-window", room: "cattle", at: [-3.6, 2.2, 1], colour: DAY, strength: 11, reach: 10, window: true },
    { name: "cattle-window", room: "cattle", at: [0.1, 2.3, -0.3], colour: DAY, strength: 10, reach: 10, window: true },
    { name: "cattle-lantern", room: "cattle", at: [...LANTERNS.cattle], colour: "#ffb469", strength: 2.6, reach: 5.5 },
    { name: "sheep-doorway", room: "sheep", at: [DOORS.sheep, 1.35, 2.5], colour: DAY, strength: 7, reach: 8, window: true, doorway: "sheep-door" },
    { name: "sheep-window", room: "sheep", at: [2.6, 2.1, -1], colour: DAY, strength: 11, reach: 10, window: true },
    { name: "gable-window", room: "sheep", at: [4.6, 2.1, 1.9], colour: DAY, strength: 10, reach: 10, window: true },
    { name: "sheep-lantern", room: "sheep", at: [...LANTERNS.sheep], colour: "#ffb469", strength: 2.6, reach: 5.5 },
  ],
};

/** For its tests: the roof's underside over a point. */
export const underRoof = (x: number, z: number) => roofHeightAt(roof, x, z);
