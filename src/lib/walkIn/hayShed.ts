// The small log hay shed (kõlgus): the lightest building of the farm, of thin logs laid with gaps
// that light and air come through, with no ceiling and one small door a couple of logs above the
// ground. It follows the hay shed of Müürümäe farm in Suurõ-Rääptsüva, Setomaa, and its door one in
// Melso. Its frame and its log gables follow a hay barn measured on the Livonian coast, and the hay
// inside with its ladder a drawing from a Votic village: neither of these is from Setomaa.
//
// Shapes only: no photograph or drawing is copied. Pending an expert's review, like every heritage
// asset: never for villains.
//
// x runs along its length, with the door in the middle of the long side at +z. The hay lies at -x.
// ./looseLogs.ts makes the walls, and ./hay.ts the hay.

import { BufferGeometry, TorusGeometry, Vector3 } from "three";
import { roofHeightAt, wallTop, type Panel, type Point, type Roof, type Wall } from "../buildings";
import { hash3 } from "../random";
import { ramp, roofBoxes, type BuildingPart, type PartBox, type WalkIn } from "./building";
import { COVERINGS, type Drawing } from "./coverings";
import type { DoorLook } from "./door";
import { hayInside, hayPressed, hayStalks, hayTop, Straw, type HayHeap } from "./hay";
import { looseLogs, type LooseLogs, type LooseOptions } from "./looseLogs";
import { board, box, merged, polygons, rod, tint } from "./shapes";
import { blockStone } from "./stonework";
import type { SurfaceName } from "./surfaces";

// Measures, in metres.

const LOG: LooseLogs = { diameter: 0.17, rise: 0.205, overhang: 0.2, through: 0.13 };
const R = 0.065;
/** The axes of the end walls and of the long ones, and their inner faces. */
const HX = 2.8;
const HZ = 2.15;
const [IX, IZ] = [HX - R, HZ - R];
const BASE = 0.05;
const FLOOR = 0.2;
const COURSES = 12;
/** The top of the second log, which the door stands on. */
const SILL = 0.43;
const DOOR: Panel = { axis: "x", at: HZ, facing: 1, from: -0.45, to: 0.45, bottom: SILL, top: 1.95 };
const JAMB = 0.11;
const OPEN = { from: DOOR.from - JAMB, to: DOOR.to + JAMB, bottom: SILL, top: 2.05 } as const;

const WALLS = {
  front: { axis: "x", at: HZ, from: -HX, to: HX, base: BASE, courses: COURSES, offset: 0, openings: [OPEN] },
  back: { axis: "x", at: -HZ, from: -HX, to: HX, base: BASE, courses: COURSES, offset: 0 },
  left: { axis: "z", at: -HX, from: -HZ, to: HZ, base: BASE, courses: COURSES - 1, offset: 0.5, gable: true },
  right: { axis: "z", at: HX, from: -HZ, to: HZ, base: BASE, courses: COURSES - 1, offset: 0.5, gable: true },
} satisfies Record<string, Wall>;
const WALL_TOP = wallTop(WALLS.front, LOG);

const PITCH = 0.85;
const REACH = 0.45;
/** The roof's underside over the long walls' axes. */
const SEAT = WALL_TOP + 0.12;
const EAVE = SEAT - PITCH * REACH;
export const ROOF: Roof = { cx: 0, cz: 0, length: 2 * (HX + REACH), depth: 2 * (HZ + REACH), eave: EAVE, ridge: EAVE + PITCH * (HZ + REACH), gablet: 1, thatch: 0.2 };
/** The slope's length for each metre it runs. */
const SLANT = Math.hypot(1, PITCH);
const under = (z: number) => roofHeightAt(ROOF, 0, z) ?? ROOF.eave;

type List = [SurfaceName, BufferGeometry][];
const at = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Geometries by surface, one drawing for each. */
function drawings(list: List): Drawing[] {
  const by = new Map<SurfaceName, BufferGeometry[]>();
  for (const [surface, g] of list) by.set(surface, [...(by.get(surface) ?? []), g]);
  return [...by].map(([surface, gs]) => ({ surface, geometry: merged(gs) }));
}

/** A box between two corners in any order, a little lighter or darker than the next. */
function bar(a: Point, b: Point, tone = 1, amount = 0.12): BufferGeometry {
  const min = [0, 1, 2].map((k) => Math.min(a[k]!, b[k]!)) as Point;
  const max = [0, 1, 2].map((k) => Math.max(a[k]!, b[k]!)) as Point;
  return tint(box({ min, max }), tone * (1 + (hash3(min[0] + max[1], min[1] + max[2], min[2] + max[0]) - 0.5) * 2 * amount));
}
const solidBox = (a: Point, b: Point): PartBox => ({
  at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
  size: [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])],
});
const pole = (a: Vector3, b: Vector3, r: number, tone = 1, segments = 7, end = 0.88) => tint(rod(a, b, r, segments, r * end), tone * (0.88 + 0.24 * hash3(a.x + b.y, a.y, a.z + b.x)));

/** A prism: a face at one end, the same at the other, wound to look outwards from their middle. */
function prism(a: readonly Point[], b: readonly Point[], tone: number): BufferGeometry {
  const mid = [...a, ...b].reduce((s, p) => s.add(at(...p)), at(0, 0, 0)).divideScalar(a.length + b.length);
  const faces = [[...a], [...b], ...a.map((p, i): Point[] => [p, a[(i + 1) % a.length]!, b[(i + 1) % a.length]!, b[i]!])];
  return tint(
    polygons(
      faces.map((f) => {
        const n = at(...f[1]!).sub(at(...f[0]!)).cross(at(...f[2]!).sub(at(...f[0]!)));
        return n.dot(at(...f[0]!).sub(mid)) >= 0 ? f : [...f].reverse();
      }),
    ),
    tone,
  );
}

// The walls.

const logs = (wall: Wall, o: Omit<LooseOptions, "inward" | "roof">): List[number] => [wall.axis === "x" ? "logsX" : "logsZ", looseLogs(wall, LOG, { inward: wall.at > 0 ? -1 : 1, roof: ROOF, ...o })];

/** The logs that stay in sight while the wall over them is hidden: the two under the door, and one at the end. */
const LOW = { front: 2, right: 1 } as const;
const LOW_TOP = { front: SILL, right: BASE + 1.5 * LOG.rise + LOG.diameter / 2 - LOG.rise / 2 } as const;

/** The beam on a long wall, hewn to the roof's slope, that closes the eaves. */
function plate(side: 1 | -1): List[number] {
  const [near, far] = [HZ - 0.075, HZ + 0.075];
  const end = (x: number): Point[] => [
    [x, WALL_TOP - 0.035, side * near],
    [x, WALL_TOP - 0.035, side * far],
    [x, under(far) - 0.002, side * far],
    [x, under(near) - 0.002, side * near],
  ];
  return ["logsX", prism(end(-HX - REACH + 0.06), end(HX + REACH - 0.06), 0.92)];
}

/** A pair of rafters under the roof at `x`, as round poles. */
function rafters(x: number, r: number, tone = 1): List {
  const y = (z: number) => under(z) - (r + 0.004) * SLANT;
  const lean = (hash3(x, 3, 1) - 0.5) * 0.06;
  return [1, -1].map((s): List[number] => ["logsZ", pole(at(x, y(ROOF.depth / 2 - 0.05), s * (ROOF.depth / 2 - 0.05)), at(x + lean * s, y(0) - 0.01, -s * 0.03), r, tone, 8)]);
}

function frontWall(): List {
  const list: List = [logs(WALLS.front, { only: (k) => k >= LOW.front }), plate(1)];
  const [z0, z1] = [HZ - R - 0.015, HZ + R + 0.02];
  // The door's two posts, its lintel, and strips the shut leaf lies against.
  for (const [a, b] of [[OPEN.from - 0.02, DOOR.from], [DOOR.to, OPEN.to + 0.02]] as const) list.push(["boards", bar([a, SILL - 0.01, z0], [b, 2.115, z1], 1.05)]);
  list.push(["boardsX", bar([DOOR.from, DOOR.top, z0 + 0.004], [DOOR.to, 2.115, z1 - 0.004], 1)]);
  const [s0, s1] = [HZ + 0.045, z1 - 0.008];
  list.push(["boardsX", bar([DOOR.from, DOOR.top - 0.06, s0], [DOOR.to, DOOR.top + 0.01, s1], 0.85)]);
  for (const s of [-1, 1]) list.push(["boards", bar([s * 0.41, SILL, s0], [s * 0.452, DOOR.top - 0.06, s1], 0.85)]);
  // Two thick upright boards that shield the log ends at the corners, the right one the wider.
  list.push(["boards", bar([2.74, 0.04, HZ + 0.225], [3.08, 2.3, HZ + 0.27], 1.35)], ["boards", bar([-3.06, 0.04, HZ + 0.225], [-2.9, 2.3, HZ + 0.28], 0.95)]);
  // What leans on the wall by the left corner.
  list.push(["logsX", pole(at(-2.62, 0.02, HZ + 0.5), at(-2.36, 1.74, HZ + 0.11), 0.032, 1.15, 7)], ["boards", tint(board(at(-2.86, 0.02, HZ + 0.6), at(-2.55, 1.42, HZ + 0.33), 0.13, 0.026, at(0.1, 0.2, 1)), 1.45)]);
  return list;
}

/** Low stones and earth under the logs, and the lowest logs of the two walls that hide. */
function footing(): List {
  const list: List = [logs(WALLS.front, { only: (k) => k < LOW.front }), logs(WALLS.right, { only: (k) => k < LOW.right })];
  // Hewn beams behind the stones, under the logs: no light comes in under a wall.
  for (const s of [1, -1]) {
    list.push(["logsX", bar([-HX, -0.05, s * HZ - 0.05], [HX, BASE + 0.05, s * HZ + 0.05], 0.6)]);
    list.push(["logsZ", bar([s * HX - 0.05, -0.05, -HZ], [s * HX + 0.05, BASE + 0.16, HZ], 0.7)]);
  }
  // Fieldstones at the corners and under the walls' middles.
  let i = 0;
  const stone = (x: number, z: number, w: number, d: number, high: number) => {
    list.push(["granite", tint2(blockStone([x - w / 2, -0.14, z - d / 2], [x + w / 2, high, z + d / 2], [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], ++i * 3.7, 0.14), i)]);
  };
  for (const x of [-1, 1]) for (const z of [-1, 1]) stone(x * (HX + 0.02), z * (HZ + 0.02), 0.52, 0.5, 0.075);
  for (const x of [-1.35, 1.4]) stone(x, -HZ - 0.02, 0.46, 0.36, 0.07);
  for (const s of [-1, 1]) for (const z of [-0.75, 0.7]) stone(s * (HX + 0.03), z, 0.36, 0.44, 0.1);
  return list;
}
/** Darkens or lightens a geometry that has its tints already. */
function tint2(g: BufferGeometry, seed: number): BufferGeometry {
  const c = g.getAttribute("color");
  const by = 0.72 + 0.3 * hash3(seed, 2, 9);
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * by, c.getY(i) * by * 0.98, c.getZ(i) * by * 0.95);
  return g;
}

/** Outside the door: a flat stone, a split log on it, and the old logs that lie along the wall's foot. */
function steps(): List {
  const z = HZ + R + 0.01;
  const list: List = [["granite", tint2(blockStone([-0.56, -0.15, z + 0.2], [0.52, 0.15, z + 0.66], [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1]], 5.3, 0.15), 3)]];
  // The split log, its flat side up.
  const half = (x: number): Point[] => [[x, 0.3, z], [x, 0.3, z + 0.27], [x, 0.2, z + 0.29], [x, 0.06, z + 0.2], [x, 0.0, z + 0.02]];
  list.push(["logsX", prism(half(-0.63), half(0.6), 1.2)]);
  for (const [a, b, r] of [[-2.75, -0.72, 0.085], [0.74, 2.66, 0.075]] as const) list.push(["logsX", tint(rod(at(a, r * 0.8, z + 0.13), at(b, r * 0.85, z + 0.1), r, 9, r * 0.85), 1.25)]);
  // The threshold: the top log under the door, hewn flat and worn.
  list.push(["boardsX", bar([DOOR.from - 0.05, SILL - 0.05, HZ - 0.085], [DOOR.to + 0.05, SILL + 0.004, HZ + 0.1], 1.2)]);
  return list;
}

// Along the back wall.

const LANTERN: Point = [2.4, 1.66, -IZ + 0.17];
/** A tin lantern with a lit glass, on a peg in the wall behind it. */
function lantern([x, y, z]: Point): List {
  const side = (i: number, h: number) => at(x + 0.052 * Math.cos(i * 1.571 + 0.78), h, z + 0.052 * Math.sin(i * 1.571 + 0.78));
  const iron = [rod(at(x, y - 0.13, z), at(x, y - 0.1, z), 0.06, 8), rod(at(x, y + 0.06, z), at(x, y + 0.13, z), 0.062, 8, 0.022), ring([x, y + 0.17, z], 0.04, 0.005, 8)];
  for (let i = 0; i < 4; i++) iron.push(rod(side(i, y - 0.1), side(i, y + 0.06), 0.006, 4));
  return [...iron.map((g): List[number] => ["iron", g]), ["lantern", rod(at(x, y - 0.1, z), at(x, y + 0.06, z), 0.04, 8)], ["dryWood", pole(at(x, y + 0.18, -HZ - 0.02), at(x, y + 0.215, z + 0.04), 0.014)]];
}
/** A ring that hangs against the back wall. */
function ring(c: Point, r: number, thick: number, segments = 18, flat = 1): BufferGeometry {
  const g = new TorusGeometry(r, thick, 5, segments);
  g.deleteAttribute("uv");
  return g.scale(flat, 1, 1).translate(...c);
}

/** A wooden hay rake: its head at `head`, its shaft down to `foot`. Its teeth point to +z. */
export function rake(head: Vector3, foot: Vector3): List {
  const list: List = [["dryWood", pole(foot, head, 0.021, 1.15, 7, 0.9)]];
  const up = head.clone().sub(foot).normalize();
  const across = new Vector3().crossVectors(up, at(0, 0, 1)).normalize();
  const out = new Vector3().crossVectors(across, up).normalize();
  const spot = (u: number, w = 0, d = 0) => head.clone().addScaledVector(across, u).addScaledVector(out, w).addScaledVector(up, d);
  list.push(["dryWood", tint(board(spot(-0.34), spot(0.34), 0.045, 0.034, up), 1)]);
  for (let i = 0; i < 10; i++) list.push(["dryWood", tint(rod(spot(-0.31 + i * 0.069, -0.015), spot(-0.31 + i * 0.069, 0.1), 0.0075, 5, 0.005), 1.2)]);
  // Two thin struts from the shaft to the head.
  for (const s of [-1, 1]) list.push(["dryWood", tint(rod(spot(0, 0, -0.34), spot(s * 0.2), 0.007, 5), 1.1)]);
  return list;
}

/** A wooden fork grown of one branch, its three prongs at `tip`. */
export function fork(foot: Vector3, tip: Vector3, wide: number, bow: Vector3): List {
  const neck = foot.clone().lerp(tip, 0.72);
  const across = new Vector3().crossVectors(tip.clone().sub(foot).normalize(), bow).normalize();
  const list: List = [["dryWood", pole(foot, neck, 0.023, 1.05, 7, 1)]];
  for (const s of [-1, 0, 1]) {
    const mid = neck.clone().lerp(tip, 0.45).addScaledVector(across, s * wide * 0.85).addScaledVector(bow, 0.03);
    list.push(["dryWood", tint(rod(neck, mid, 0.018, 6, 0.014), 1.05)], ["dryWood", tint(rod(mid, tip.clone().addScaledVector(across, s * wide), 0.014, 6, 0.006), 1.1)]);
  }
  return list;
}

/** A scythe hung on a peg, its blade along the wall. */
export function scythe(x: number, y: number, z: number): List {
  const heel = at(x, y, z);
  const list: List = [["dryWood", pole(at(x + 0.16, y - 1.42, z), heel, 0.021, 1.1, 7, 1)], ["dryWood", tint(rod(at(x + 0.075, y - 0.66, z), at(x + 0.075, y - 0.66, z + 0.13), 0.013, 6), 1.1)], ["dryWood", tint(rod(at(x - 0.03, y - 0.07, z - 0.12), at(x - 0.03, y - 0.05, z + 0.05), 0.012, 5), 0.8)]];
  const n = 8;
  const edge = (t: number, w: number): Point => [x - 0.66 * t, y + 0.02 - 0.24 * t * t + w * (1 - t) ** 0.6, z + 0.022];
  const face = Array.from({ length: n }, (_, i): Point[] => [edge(i / n, -0.05), edge((i + 1) / n, -0.05), edge((i + 1) / n, 0.02), edge(i / n, 0.02)].reverse() as Point[]);
  const back = face.map((q) => [...q].reverse().map(([a, b, c]): Point => [a, b, c - 0.006]));
  list.push(["iron", tint(polygons([...face, ...back]), 1.9)]);
  return list;
}

/** Rope for binding a load of hay, coiled on a peg. */
function rope(x: number, y: number, z: number): List {
  const list: List = [["dryWood", tint(rod(at(x, y, -HZ), at(x, y + 0.03, z + 0.09), 0.015, 6), 0.8)]];
  for (let i = 0; i < 6; i++) list.push(["sacking", tint(ring([x + 0.012 * (i % 3) - 0.012, y - 0.155 - 0.008 * i, z + 0.012 * i - 0.02], 0.15 + 0.008 * i, 0.0115, 16, 0.72 + 0.05 * (i % 2)), 0.72 + 0.3 * hash3(i, 4, 4))]);
  // Its end is wound round the coil, and hangs.
  for (let i = 0; i < 3; i++) list.push(["sacking", tint(rod(at(x - 0.055, y - 0.05 - 0.024 * i, z + 0.055), at(x + 0.055, y - 0.04 - 0.024 * i, z + 0.055), 0.012, 5), 0.9)]);
  list.push(["sacking", tint(rod(at(x + 0.05, y - 0.09, z + 0.05), at(x + 0.075, y - 0.52, z + 0.03), 0.011, 5), 0.85)]);
  return list;
}

const SLEDGE = { x: 1.7, wide: 0.52, long: 1.38, foot: -IZ + 0.36 } as const;
/** A hand sledge for hay, stood on its end against the back wall. */
function sledge(): List {
  const { x, wide, long, foot } = SLEDGE;
  const lean = Math.asin((foot + IZ - 0.1) / long);
  // `u` runs up the leaning sledge, `h` out from its runners to its bed, which faces the wall.
  const spot = (u: number, w: number, h: number) => at(x + w, FLOOR + 0.02 + u * Math.cos(lean) + h * Math.sin(lean), foot - u * Math.sin(lean) - 0.0 + h * Math.cos(lean));
  const list: List = [];
  const facing = spot(0, 0, 1).sub(spot(0, 0, 0));
  for (const s of [-1, 1]) {
    const w = (s * wide) / 2;
    const line: [number, number][] = [[0, 0], [long * 0.76, 0], [long * 0.9, -0.05], [long, -0.16]];
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i]!, line[i + 1]!];
      // The runners lie to the room, their noses bent back to the wall.
      list.push(["dryWood", tint(board(spot(a[0], w, a[1]), spot(b[0] + (i < 2 ? 0.02 : 0), w, b[1]), 0.05, 0.062, facing), 0.8 + 0.05 * i)]);
    }
    for (const u of [0.18, 0.58, 0.98]) list.push(["dryWood", tint(rod(spot(u, w, 0), spot(u, w * 0.94, -0.13), 0.018, 6), 0.95)]);
  }
  for (const u of [0.18, 0.58, 0.98]) list.push(["dryWood", tint(board(spot(u, -wide / 2 - 0.05, -0.13), spot(u, wide / 2 + 0.05, -0.13), 0.06, 0.04, facing), 0.9)]);
  for (const w of [-0.18, 0, 0.18]) list.push(["dryWood", tint(board(spot(0.05, w, -0.165), spot(1.12, w, -0.165), 0.085, 0.02, facing), 1 + 0.2 * w)]);
  return list;
}

const RAKE = { x: 0.2 } as const;
function backWall(): List {
  const z = -IZ + 0.03;
  return [
    logs(WALLS.back, {}),
    plate(-1),
    ...scythe(1.24, 2.02, z + 0.02),
    ...rope(0.84, 1.5, z + 0.03),
    ...lantern(LANTERN),
  ];
}

// The room: its floor, the hay and what is at work in it.

/** The hay is pressed against the end wall and both long ones, and piled up to the eaves. */
export const HAY: HayHeap = { x: -IX, z: -0.8, wide: 2.2, long: 2.95, high: 2.24, floor: FLOOR, wall: true, between: [-IZ, IZ], under: (_, z) => Math.min(SEAT - 0.02, under(z) - 0.12) };
const SMALL: HayHeap = { x: 1.2, z: -0.1, wide: 0.44, long: 0.4, high: 0.42, floor: FLOOR };
const TRODDEN: HayHeap = { x: 0.02, z: IZ - 0.02, wide: 0.66, long: 0.78, high: 0.25, floor: FLOOR, between: [0, IZ] };

/** Floor boards along the room, of several widths, some worn, over the dark. */
function ground(): List {
  const list: List = [["earth", tint(box({ min: [-IX - 0.04, 0, -IZ - 0.04], max: [IX + 0.04, FLOOR - 0.045, IZ + 0.04] }), 0.35)]];
  for (let z = -IZ - 0.03, i = 0; z < IZ; i++) {
    const wide = Math.min(0.17 + 0.12 * hash3(i, 3, 1), IZ + 0.03 - z);
    if (wide < 0.05) break;
    // Two boards to a row, their joint in the next row elsewhere.
    const joint = -0.4 + 1.9 * hash3(i, 7, 2);
    for (const [a, b] of [[-IX - 0.03, joint], [joint + 0.008, IX + 0.03]] as const) {
      const y = FLOOR - 0.006 * hash3(i, a, 4);
      list.push(["planksX", bar([a, y - 0.035, z + 0.005], [b, y, z + wide - 0.006], 0.78, 0.2)]);
    }
    z += wide;
  }
  return list;
}

/** Hay lost on the floor: more by the heap and the door, and the way between them. */
function litter(count: number): BufferGeometry {
  const straw = new Straw();
  for (let i = 0; i < count; i++) {
    const c = (k: number) => hash3(i * 1.7, k * 2.3 + 1, 31);
    const x = -0.9 + 3.5 * c(1) ** 1.35;
    const z = -IZ + 0.12 + (2 * IZ - 0.24) * c(2);
    const [turn, long] = [c(3) * 2 * Math.PI, 0.09 + 0.2 * c(4)];
    const y = FLOOR + 0.004 + 0.008 * c(5);
    const a = at(x, y, z);
    const way = at(Math.cos(turn), 0, Math.sin(turn));
    const mid = a.clone().addScaledVector(way, long * 0.5).add(at(-way.z * 0.03 * (c(6) - 0.5), 0.004, way.x * 0.03 * (c(6) - 0.5)));
    const end = a.clone().addScaledVector(way, long);
    if (Math.abs(end.x) > IX - 0.02 || Math.abs(end.z) > IZ - 0.02) continue;
    const t = 0.7 + 0.4 * c(7);
    straw.stalk(a, mid, end, at(0, 1, 0), 0.012 + 0.006 * c(8), [t, t * 0.95, t * 0.76], 0.3);
  }
  return straw.done();
}

const inFrontOf = (x: number, z: number) => Math.abs(z) < IZ - 0.05 && x < IX - 0.05;
function haymow(): List {
  const side = (z: number): [number, number] => [-IX + 0.012, z];
  const reach = -IX + HAY.wide * 1.02;
  return [
    ["hay", hayInside(HAY, [18, 30])],
    ["hay", hayPressed(HAY, side(-IZ + 0.012), side(IZ - 0.012), 18)],
    ["hay", hayPressed(HAY, [reach, -IZ + 0.012], [-IX + 0.012, -IZ + 0.012], 14)],
    ["hay", hayPressed(HAY, [-IX + 0.012, IZ - 0.012], [reach, IZ - 0.012], 14)],
    ["straw", hayStalks(HAY, { step: 0.16, beyond: 260, free: inFrontOf })],
  ];
}

/** Boxes that stand for the hay: strips across the room, each cut into steps that follow its slope. */
export function hayBoxes(h: HayHeap): PartBox[] {
  const list: PartBox[] = [];
  const [z0, z1] = h.between!;
  const strips = 6;
  for (let i = 0; i < strips; i++) {
    const [a, b] = [z0 + ((z1 - z0) * i) / strips, z0 + ((z1 - z0) * (i + 1)) / strips];
    // How far out the hay stands at least so high, over the middle of the strip.
    const out = (y: number) => {
      let x = h.x;
      while (x < h.x + 1.2 * h.wide && hayTop(h, x, (a + b) / 2) > h.floor + y) x += 0.02;
      return x;
    };
    let from = h.floor - 0.02;
    for (const y of [0.42, 1.15, 1.9]) {
      const x = out(y);
      if (x - h.x < 0.06) break;
      list.push(solidBox([h.x, from, a], [x, h.floor + y, b]));
      from = h.floor + y;
    }
  }
  return list;
}

const LADDER = { z: -1.05, foot: 0.02, head: -1.72, wide: 0.2 } as const;
/** The ladder up the hay: two poles and round rungs, sunk a little into the hay at its top. */
function ladder(): List {
  const { z, foot, head, wide } = LADDER;
  const top = hayTop(HAY, head, z) + 0.12;
  const spot = (t: number, s: number) => at(foot + (head - foot) * t, FLOOR + (top - FLOOR) * t, z + s * wide * (1 - 0.14 * t));
  const list: List = [-1, 1].map((s) => ["dryWood", pole(spot(0, s), spot(1.12, s), 0.03, 1.1, 7, 0.85)]);
  for (let i = 0; i < 8; i++) list.push(["dryWood", pole(spot(0.1 + i * 0.128, -1.22), spot(0.1 + i * 0.128, 1.22), 0.016, 1.2, 6, 0.95)]);
  return list;
}

/** The last of a load, not yet forked up, with the fork standing in it. */
function smallHeap(): List {
  const { x, z } = SMALL;
  return [
    ["hay", hayInside(SMALL, [12, 12])],
    ["straw", hayStalks(SMALL, { step: 0.11, beyond: 90, free: inFrontOf })],
    ...fork(at(x + 0.3, 1.72, z - 0.16), at(x - 0.02, FLOOR + 0.12, z + 0.04), 0.09, at(0.9, 0.2, 0.3).normalize()),
  ];
}

/** Hay trodden down inside the door, from the threshold to the floor. */
const doorstep = (): List => [
  ["hay", hayInside(TRODDEN, [14, 10])],
  ["straw", hayStalks(TRODDEN, { step: 0.12, beyond: 110, free: inFrontOf })],
  ["straw", litter(420)],
];

const BASKET = { x: 2.38, z: -1.42, r: 0.27, high: 0.42 } as const;
/** A round basket of withies, heaped with hay, to carry it to the animals. */
function basket(): List {
  const { x, z, r, high } = BASKET;
  const n = 18;
  const wide = (t: number) => r * (0.76 + 0.26 * Math.sin(Math.min(1, t) * 1.5));
  const spot = (i: number, t: number, more = 0) => at(x + Math.cos((i / n) * 2 * Math.PI) * (wide(t) + more), FLOOR + 0.012 + high * t, z + Math.sin((i / n) * 2 * Math.PI) * (wide(t) + more));
  const list: List = [];
  // Bands of withies woven in and out of the uprights, over a darker inside.
  const rows = 9;
  const quads = { light: [] as Point[][], dark: [] as Point[][] };
  for (let k = 0; k < rows; k++)
    for (let i = 0; i < n; i++) {
      const out = (j: number) => ((j + k) % 2 ? 0.012 : -0.004);
      const [t0, t1] = [k / rows + 0.006, (k + 1) / rows - 0.012];
      const q = [spot(i, t0, out(i)), spot(i, t1, out(i)), spot(i + 1, t1, out(i + 1)), spot(i + 1, t0, out(i + 1))].map((p): Point => [p.x, p.y, p.z]);
      (hash3(i, k, 3) > 0.45 ? quads.light : quads.dark).push(q);
    }
  // Turned a little upwards, as the round edges of withies catch the light, so that it reads by a lamp over it.
  const soft = (g: BufferGeometry) => {
    const [p, q] = [g.getAttribute("position"), g.getAttribute("normal")];
    for (let i = 0; i < p.count; i++) {
      const m = at(p.getX(i) - x, 0, p.getZ(i) - z).normalize().add(at(0, 0.75, 0)).normalize();
      q.setXYZ(i, m.x, m.y, m.z);
    }
    return g;
  };
  list.push(["dryWood", tint(soft(polygons(quads.light)), 1.12)], ["dryWood", tint(soft(polygons(quads.dark)), 0.86)], ["dryWood", tint(rod(at(x, FLOOR + 0.01, z), at(x, FLOOR + high * 0.96, z), wide(0) - 0.012, n, wide(1) - 0.02), 0.4)]);
  for (let i = 0; i < n; i += 2) list.push(["dryWood", tint(rod(spot(i, 0, 0.004), spot(i, 1.04, 0.004), 0.009, 4), 0.95)]);
  for (let i = 0; i < n; i++) list.push(["dryWood", tint(rod(spot(i, 1), spot(i + 1, 1), 0.019, 5), 1.15 - 0.2 * (i % 2))]);
  // Its handle, from rim to rim.
  const bow = (k: number) => at(x + Math.cos((k / 12) * Math.PI) * wide(1), FLOOR + high + Math.sin((k / 12) * Math.PI) * 0.36, z);
  for (let k = 0; k < 12; k++) list.push(["dryWood", tint(rod(bow(k), bow(k + 1), 0.017, 5), k % 2 ? 1.1 : 0.95)]);
  // Its hay, rounded over the rim, with short stalks all over.
  const crown = (u: number, a: number) => at(x + Math.cos(a) * u * wide(1) * 0.97, FLOOR + high * 0.97 + 0.15 * (1 - u * u), z + Math.sin(a) * u * wide(1) * 0.97);
  const cap: Point[][] = [];
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 12; i++) cap.push([[k, i], [k, i + 1], [k + 1, i + 1], [k + 1, i]].map(([u, j]): Point => { const p = crown(u! / 3, (j! / 12) * 2 * Math.PI); return [p.x, p.y, p.z]; }).slice(k === 0 ? 1 : 0));
  list.push(["hay", tint(polygons(cap), 0.62)]);
  const straw = new Straw();
  for (let i = 0; i < 120; i++) {
    const c = (k: number) => hash3(i * 1.3, k * 1.9, 77);
    const [u, a, turn] = [Math.sqrt(c(1)), c(2) * 2 * Math.PI, c(3) * 2 * Math.PI];
    const from = crown(u, a);
    const long = 0.09 + 0.12 * c(4);
    const way = at(Math.cos(turn) + 0.7 * Math.cos(a) * u, 0.1 - 0.5 * u, Math.sin(turn) + 0.7 * Math.sin(a) * u).normalize();
    const t = 0.75 + 0.4 * c(5);
    straw.stalk(from, from.clone().addScaledVector(way, long * 0.5).add(at(0, 0.02, 0)), from.clone().addScaledVector(way, long), at(Math.cos(a) * u, 1, Math.sin(a) * u).normalize(), 0.013, [t, t * 0.95, t * 0.76]);
  }
  list.push(["straw", straw.done()]);
  return list;
}

// Over the walls.

const BEAMS = [-2.25, 0.18, 2.42];
/** The rafters, the ridge, and three round beams whose ends show under the eaves, the middle one with a post up to the ridge. */
function frame(): List {
  const list: List = [];
  const y = 2.305;
  for (const x of BEAMS) list.push(["logsZ", pole(at(x, y, -HZ - 0.23), at(x, y, HZ + 0.23), 0.072, 0.95, 9, 0.95)]);
  const ridge = ROOF.ridge - 0.115;
  list.push(["logsX", pole(at(-HX - REACH + 0.05, ridge, 0), at(HX + REACH - 0.05, ridge, 0), 0.058, 0.85, 8)]);
  list.push(["logsX", tint(rod(at(BEAMS[1]!, y, 0), at(BEAMS[1]!, ridge, 0), 0.07, 8, 0.06), 0.9)]);
  for (const x of [-1.75, -0.72, 0.42, 1.0, 1.9]) list.push(...rafters(x, 0.045, 0.85));
  return list;
}

const furniture = (name: string, draw: () => List, boxes: PartBox[]): BuildingPart => ({ name, draw: () => drawings(draw()), boxes, hiddenFrom: [] });

/** A gable's boxes: its wall, and steps under the roof. */
const gableBoxes = (s: 1 | -1, from: number): PartBox[] => {
  const x0 = s * HX - R;
  const x1 = s * HX + R;
  const steps = [SEAT, 3.05, 3.6, 4.1];
  return [solidBox([x0, from, -HZ], [x1, SEAT, HZ]), ...steps.slice(1).map((y, i) => {
    const half = (ROOF.ridge - y) / PITCH;
    return solidBox([x0, steps[i]!, -half], [x1, y, half]);
  })];
};
const span = (a: number, b: number, y0: number, y1: number, z: number) => solidBox([a, y0, z - R], [b, y1, z + R]);

const LEAF: DoorLook = { colour: "#857c6b", board: 0.18, battens: [0.12, 0.84], straps: [0.2, 0.86] };
const DAY = "#dfe6ee";

const BOOKLET = "https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf";
const booklet = (what: string, page: number, creator: string, took: string) => ({ title: `Setomaa arhitektuur, p. ${page}: ${what}`, creator, licence: "Licence: none stated", url: `${BOOKLET}#page=${page}`, took });

const about: WalkIn["about"] = {
  name: "Small log hay shed",
  follows: "The hay shed (kõlgus) of Müürümäe farm in Suurõ-Rääptsüva village, Setomaa, photographed in 2007. Its year isn't known. The door follows a hay shed in Melso, Setomaa. The log gables and the frame follow a hay barn on the Livonian coast in Latvia, measured in 1928, and the hay inside a Votic hay barn drawn in 1942. These two aren't from Setomaa.",
  settings: ["yard", "village"],
  references: [
    booklet("hay shed of Müürümäe farm, Suurõ-Rääptsüva", 50, "Kristiina Tiideberg, 2007", "the whole front: how long and high it is, the roof's height over the wall, about a dozen thin logs, one small door in the middle that starts two logs up, its posts, the upright boards at the corners, three beam ends under the eaves, and the old logs along the wall's foot. The text gives thin logs laid loosely with nothing between them, a board floor, no ceiling, 4 to 6 m of width and a little under 6 m of length."),
    booklet("door of the hay shed of Mardimäe farm, Melso", 50, "Kristiina Tiideberg, 2007", "the single leaf of five or six upright boards, its two iron straps and iron handle, the round logs with gaps where light comes through, and the rounded log ends."),
    booklet("hay shed of Luikjärve farm, Tobrova", 51, "Ahto Raudoja, 2010", "the thin grey logs of the end wall, the crossed corners and the post beside the door. The text gives a threshold of two logs at most. Its second door and its hipped end are not followed."),
    { title: "Hay barn, plan 1:50, ERM EJ 614:67, Viļimi farm, Miķeļtornis, Latvia", creator: "Aarne Mõttus, 1928, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/4837222", took: "one room without inner walls, how far the logs run past the corners, and the door's two posts." },
    { title: "Hay barn, front 1:50, ERM EJ 614:68, Viļimi farm, Miķeļtornis, Latvia", creator: "Aarne Mõttus, 1928, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/4837223", took: "the stone under the corner, and the ends of the logs, by turns of the one wall and the other." },
    { title: "Hay barn, section 1:50, ERM EJ 614:69, Viļimi farm, Miķeļtornis, Latvia", creator: "Aarne Mõttus, 1928, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/4837224", took: "the gable of logs up to the ridge, the roof's slope of about 40°, and rafters that rest on the long walls." },
    { title: "Hay barn, inside, ERM EJ 161:37, a Votic village east of Narva", creator: "Ilmar Linnat, 1942, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/654731", took: "the hay piled across the end of the room up to the roof, lower heaps before it, the short ladder up the hay, the beam across with a post up to the ridge, the open rafters, and the floor of boards." },
  ],
  changed: [
    "The door is 0.9 m wide and 1.52 m high. In the photo it looks about 0.8 by 1.35 m.",
    "The threshold is 0.43 m over the ground, two logs. In the photo it looks about 0.55 m. A flat stone and a split log are the steps outside, and trodden hay the slope inside. The photo shows only the old logs along the wall.",
    "The door opens inward. A hay shed's door always opens outward in the source.",
    "The gaps between the logs are wider and more even than in the photos, about 3.5 cm, so that the light shows from the game's camera.",
    "The logs are 17 cm high and 13 cm thick. The ones in the photos are about as high, and look rounder.",
    "The roof has thatch, shingle or plank. In 2007 it had corrugated sheets, which were left out.",
    "The hay is piled to the height of the eaves, and not up to the ridge.",
    "The lowest logs of the front and of the right end stay in sight while Elli is inside.",
  ],
  guessed: [
    "The width, 4.3 m between the walls' middles: the photo shows only the front, and the booklet gives 4 to 6 m.",
    "The back and both ends: the photo doesn't show them. They have no opening.",
    "The gables of logs. The photo doesn't show what closes the ends under the roof.",
    "The hewn beam that closes the eaves over the long walls.",
    "The rake, the wooden fork, the scythe, the rope, the basket and the hand sledge, and where they are. They follow no picture.",
    "The lantern.",
  ],
  shared: ["The lantern, from the log smithy."],
  tooNew: "The lantern with a glass suits 1900 and later. For 1900 and 1875 take thatch or plank. The iron straps on the door suit a farm that could pay for them: older sheds could have a sliding shutter.",
};

const stepFoot = HZ + R + 0.68;

export const hayShed: WalkIn = {
  id: "hay_shed",
  about,
  coverings: ["thatch", "shingle", "plank"],
  front: 0,
  log: LOG,
  roof: ROOF,
  parts: [
    {
      name: "floor",
      draw: () => drawings([...ground(), ...doorstep()]),
      boxes: [solidBox([-IX, -0.05, -IZ], [IX, FLOOR, IZ]), ramp("z", [-0.6, 0.6], { at: IZ - 0.72, y: FLOOR }, { at: IZ, y: SILL })],
      hiddenFrom: [],
    },
    {
      name: "footing",
      draw: () => drawings([...footing(), ...steps()]),
      boxes: [solidBox([-HX, -0.05, HZ - R], [HX, LOW_TOP.front, HZ + R]), solidBox([HX - R, -0.05, -HZ], [HX + R, LOW_TOP.right, HZ]), ramp("z", [-0.6, 0.6], { at: stepFoot, y: 0 }, { at: HZ + R - 0.01, y: SILL })],
      hiddenFrom: [],
    },
    { name: "wall-front", draw: () => drawings(frontWall()), boxes: [span(-HX, DOOR.from, SILL, SEAT, HZ), span(DOOR.to, HX, SILL, SEAT, HZ), span(DOOR.from, DOOR.to, DOOR.top, SEAT, HZ)] },
    { name: "wall-back", draw: () => drawings(backWall()), boxes: [span(-HX, HX, 0, SEAT, -HZ)] },
    { name: "wall-left", draw: () => drawings([logs(WALLS.left, {}), ...rafters(-HX, 0.07)]), boxes: gableBoxes(-1, 0) },
    { name: "wall-right", draw: () => drawings([logs(WALLS.right, { only: (k) => k >= LOW.right }), ...rafters(HX, 0.07)]), boxes: gableBoxes(1, LOW_TOP.right) },
    // Drawn here and not from pieces, which would close its ends with boards.
    { name: "roof", draw: (covering) => [...COVERINGS[covering].roof(ROOF), ...drawings(frame())], boxes: roofBoxes(ROOF), solid: false },
    furniture("hay", haymow, hayBoxes(HAY)),
    furniture("ladder", ladder, [solidBox([-0.62, 0, LADDER.z - 0.24], [LADDER.foot + 0.03, 0.9, LADDER.z + 0.24])]),
    furniture("small-heap", smallHeap, [solidBox([SMALL.x - 0.3, 0, SMALL.z - 0.27], [SMALL.x + 0.3, FLOOR + 0.36, SMALL.z + 0.27])]),
    furniture("basket", basket, [solidBox([BASKET.x - 0.27, 0, BASKET.z - 0.27], [BASKET.x + 0.27, FLOOR + 0.5, BASKET.z + 0.27])]),
    furniture("sledge", sledge, [solidBox([SLEDGE.x - 0.32, 0, -IZ], [SLEDGE.x + 0.32, 1.5, SLEDGE.foot + 0.05])]),
    furniture("rake", () => rake(at(RAKE.x + 0.08, 1.88, -IZ + 0.05), at(RAKE.x, FLOOR, -IZ + 0.44)), [solidBox([RAKE.x - 0.05, 0, -IZ], [RAKE.x + 0.13, 1.2, -IZ + 0.44])]),
  ],
  rooms: [{ name: "shed", area: { x: [-HX, HX], z: [-HZ, HZ] }, floor: FLOOR, ceiling: SEAT }],
  doorways: [{ name: "entrance", panel: DOOR, into: "shed", door: LEAF }],
  lights: [
    { name: "gaps-front", room: "shed", at: [2.5, 2.3, 1.1], colour: DAY, strength: 13, reach: 9, window: true },
    { name: "gaps-back", room: "shed", at: [-0.4, 2.5, 1.7], colour: DAY, strength: 10, reach: 8, window: true },
    { name: "doorway", room: "shed", at: [0, 1.5, 1.5], colour: DAY, strength: 6, reach: 7, window: true, doorway: "entrance" },
    { name: "lantern", room: "shed", at: [LANTERN[0], LANTERN[1] + 0.6, LANTERN[2] + 0.95], colour: "#ffb469", strength: 17, reach: 12 },
  ],
};
