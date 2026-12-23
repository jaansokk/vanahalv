// The house with two heated rooms: a long log house with a cold entrance room in the middle and a
// room with an oven on each side of it. Its outside follows a farmhouse from Lõkova in Setomaa, and
// its plan a drawing of a Seto house from 1903. The room to the west is the full Seto room, with its
// four corners. The one to the east is its mirror image and plainer, with a loom.
//
// Shapes only: no photograph or drawing is copied. No ornament on cloth or wood, and the icons are
// a dark panel with a pale halo and no face. Pending an expert's review, like every heritage asset:
// never for villains.
//
// The frame: the entrance looks to +z. The rooms lie side by side along x, 0.47 m above the ground.

import { CircleGeometry, ExtrudeGeometry, IcosahedronGeometry, LatheGeometry, OctahedronGeometry, Path, Shape, Vector2, Vector3, type BufferGeometry } from "three";
import { courseHeight, roofHeightAt, roofOver, wallTop, type Axis, type LogStyle, type Panel, type Point, type Wall } from "../buildings";
import { hash3 } from "../random";
import { ramp, roofBoxes, type BuildingPart, type PartBox, type WalkIn } from "./building";
import { COVERINGS, type Drawing } from "./coverings";
import { block, box, merged, polygons, rod, tint, varied } from "./shapes";
import type { SurfaceName } from "./surfaces";

// Measures, in metres.

const LOG: LogStyle = { diameter: 0.28, rise: 0.25, overhang: 0.3 };
const R = LOG.diameter / 2;
/** The axes of the end walls and of the walls between the rooms, and of the long walls. */
const END = 8.9;
const MID = 2.9;
const SIDE = 3;
const BASE = 0.32;
const COURSES = 12;
const FLOOR = 0.47;
const CEILING = 2.92;
/** The clear height of the outer doors and the inner ones, over the floor. */
const DOOR = { outer: 1.9, inner: 1.75 } as const;
const WINDOW = { wide: 0.84, bottom: FLOOR + 0.82, top: FLOOR + 1.98 } as const;

type List = [SurfaceName, BufferGeometry][];

/** Geometries by surface, one drawing for each. */
function drawings(list: List): Drawing[] {
  const by = new Map<SurfaceName, BufferGeometry[]>();
  for (const [surface, g] of list) by.set(surface, [...(by.get(surface) ?? []), g]);
  return [...by].map(([surface, gs]) => ({ surface, geometry: merged(gs) }));
}

/** A box between two corners in any order, tinted a little by where it lies, about `tone`. */
function bar(a: Point, b: Point, tone = 1, amount = 0.12): BufferGeometry {
  const min: Point = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])];
  const max: Point = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])];
  return tint(box({ min, max }), tone * (1 + (hash3(min[0] + max[1], min[1] + max[2], min[2] + max[0]) - 0.5) * 2 * amount));
}

/** A box in a wall's own terms: along it, up, and across it from its middle, out of the room being positive with `out`. */
function inWall(axis: Axis, at: number, out: 1 | -1, along: [number, number], y: [number, number], across: [number, number], tone = 1): BufferGeometry {
  const c: [number, number] = [at + out * across[0], at + out * across[1]];
  return axis === "x" ? bar([along[0], y[0], c[0]], [along[1], y[1], c[1]], tone, 0.05) : bar([c[0], y[0], along[0]], [c[1], y[1], along[1]], tone, 0.05);
}

const solidBox = (a: Point, b: Point): PartBox => ({
  at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
  size: [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])],
});

/** Something turned on a wheel or coopered: its outline as radii and heights from its foot up. */
function turned(outline: readonly [number, number][], at: Point, colour: string | number, segments = 10): BufferGeometry {
  const g = new LatheGeometry(outline.map(([r, y]) => new Vector2(r, y)), segments);
  return tint(g.translate(...at), colour);
}

const bowl = (at: Point, r: number, colour: string) => turned([[0, 0.005], [r * 0.5, 0], [r * 0.95, r * 0.55], [r, r * 0.62], [r * 0.88, r * 0.56], [0, r * 0.14]], at, colour);
const jug = (at: Point, h: number, colour: string) => turned([[h * 0.26, 0], [h * 0.4, h * 0.35], [h * 0.3, h * 0.72], [h * 0.24, h * 0.84], [h * 0.29, h], [h * 0.22, h * 0.98], [h * 0.18, h * 0.7]], at, colour);

/** A coopered tub, wider at its foot or its mouth, with two hoops. */
function tub(list: List, at: Point, r: number, mouth: number, h: number, lid = false) {
  list.push(["wood", turned([[r, 0], [mouth, h], [mouth - 0.025, h], [r - 0.03, lid ? h - 0.02 : 0.04], [0, lid ? h - 0.02 : 0.04]], at, 0.95, 14)]);
  for (const y of [0.16, 0.8]) {
    const wide = r + (mouth - r) * y;
    list.push(["iron", rod(new Vector3(at[0], at[1] + h * y - 0.018, at[2]), new Vector3(at[0], at[1] + h * y + 0.018, at[2]), wide + 0.008, 14, wide + 0.008 + (mouth - r) * 0.05)]);
  }
}

/** Half the thickness of hung cloth: thick enough that its back throws no specks of shadow on its front. */
const CLOTH = 0.014;

/** Cloth that hangs from a line, in soft folds, seen from both sides. */
function cloth(from: Point, to: Point, bottom: number, folds: number, deep: number, colour: string): BufferGeometry {
  const along = new Vector3(to[0] - from[0], 0, to[2] - from[2]);
  const n = new Vector3(along.z, 0, -along.x).normalize();
  const steps = Math.max(2, folds * 4);
  const spot = (i: number, y: number, k: number): Point => {
    const f = i / steps;
    const out = Math.sin(f * folds * Math.PI * 2) * deep * k;
    return [from[0] + along.x * f + n.x * out, y, from[2] + along.z * f + n.z * out];
  };
  const top = (i: number) => from[1] + ((to[1] - from[1]) * i) / steps;
  const faces = Array.from({ length: steps }, (_, i): Point[] => [spot(i, bottom, 1), spot(i + 1, bottom, 1), spot(i + 1, top(i + 1), 0.6), spot(i, top(i), 0.6)]);
  // Each side is moved as a whole, so that the folds stay closed.
  const side = (by: number) => faces.map((f) => f.map(([px, py, pz]): Point => [px + n.x * by, py, pz + n.z * by]));
  const normal = new Vector3().subVectors(new Vector3(...faces[0]![1]!), new Vector3(...faces[0]![0]!)).cross(new Vector3(0, 1, 0));
  const front = normal.dot(n) > 0 ? CLOTH : -CLOTH;
  return tint(merged([polygons(side(front)), polygons(side(-front).map((f) => [...f].reverse()))]), colour);
}

/** Tints a stone as the granite of fields in Setomaa: grey, and a little pink where `pink` is near 1. */
const granite = (g: BufferGeometry, tone: number, pink: number) => {
  tint(g, tone);
  const own = g.getAttribute("color");
  for (let i = 0; i < own.count; i++) own.setXYZ(i, tone * (0.43 + 0.05 * pink), tone * (0.42 - 0.03 * pink), tone * (0.39 - 0.05 * pink));
  return g;
};

/** A fieldstone: a lump about its middle, `size` across each way. */
function stone(at: Point, size: Point): BufferGeometry {
  const g = new IcosahedronGeometry(1, 1);
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  for (let i = 0; i < p.count; i++) {
    const q = new Vector3().fromBufferAttribute(p, i);
    const k = 0.86 + 0.28 * hash3(q.x + at[0], q.y + at[2], q.z);
    // Squarer than a ball, as stones laid in a wall are.
    const square = (c: number) => Math.sign(c) * Math.abs(c) ** 0.72;
    p.setXYZ(i, (square(q.x) * k * size[0]) / 2, (square(q.y) * k * size[1]) / 2, (square(q.z) * k * size[2]) / 2);
    const m = new Vector3(q.x / size[0], q.y / size[1], q.z / size[2]).normalize();
    n.setXYZ(i, m.x, m.y, m.z);
  }
  return granite(g.translate(...at), 0.85 + 0.35 * hash3(...at), hash3(at[2], at[0], 1));
}

/** A row of fieldstones from `from` to `to` along an axis, their outer face at `at`. */
function stoneRow(axis: Axis, at: number, from: number, to: number, high: number): BufferGeometry[] {
  const list: BufferGeometry[] = [];
  for (let s = from, i = 0; s < to - 0.1; i++) {
    const wide = Math.min(to - s, 0.42 + 0.34 * hash3(i, at, from));
    const h = high * (0.94 + 0.14 * hash3(at, i, 3));
    const mid = s + wide / 2;
    const size: Point = axis === "x" ? [wide * 1.08, h * 1.1, 0.36] : [0.36, h * 1.1, wide * 1.08];
    list.push(stone(axis === "x" ? [mid, h / 2 - 0.02, at] : [at, h / 2 - 0.02, mid], size));
    s += wide;
  }
  return list;
}

// The walls. The long ones start half a course higher than the ones they cross.

interface Doorway extends Panel {
  /** The gap in the logs, its frame included. */
  frame: number;
}

const FRAME = 0.09;
const doorway = (axis: Axis, at: number, facing: 1 | -1, from: number, to: number, high: number): Doorway => ({ axis, at, facing, from, to, bottom: FLOOR, top: FLOOR + high, frame: FRAME });
const ENTRANCE = doorway("x", SIDE, 1, -0.5, 0.5, DOOR.outer);
const BACK = doorway("x", -SIDE, -1, -0.5, 0.5, DOOR.outer);
const INTO_WEST = doorway("z", -MID, 1, 0.3, 1.25, DOOR.inner);
const INTO_EAST = doorway("z", MID, -1, 0.3, 1.25, DOOR.inner);

/** A window, by the middle of its opening along the wall. */
interface Window {
  axis: Axis;
  at: number;
  facing: 1 | -1;
  mid: number;
  /** How many panes it has side by side. */
  panes: number;
}

interface HouseWall {
  wall: Wall;
  doors: Doorway[];
  windows: Window[];
}

function houseWall(axis: Axis, at: number, from: number, to: number, ends: [boolean, boolean], doors: Doorway[] = [], middles: number[] = [], panes = 3): HouseWall {
  const windows = middles.map((mid): Window => ({ axis, at, facing: at > 0 ? 1 : -1, mid, panes }));
  return {
    wall: {
      axis,
      at,
      from,
      to,
      base: BASE,
      courses: COURSES,
      offset: axis === "x" ? 0.5 : 0,
      ends,
      openings: [
        ...doors.map((d) => ({ from: d.from - d.frame, to: d.to + d.frame, bottom: BASE, top: d.top + d.frame })),
        ...windows.map((w) => ({ from: w.mid - WINDOW.wide / 2, to: w.mid + WINDOW.wide / 2, bottom: WINDOW.bottom, top: WINDOW.top })),
      ],
    },
    doors,
    windows,
  };
}

const WALLS = {
  frontWest: houseWall("x", SIDE, -END, -MID, [true, false], [], [-7.1, -4.6]),
  frontHall: houseWall("x", SIDE, -MID, MID, [false, false], [ENTRANCE]),
  frontEast: houseWall("x", SIDE, MID, END, [false, true], [], [4.6, 7.1]),
  backWest: houseWall("x", -SIDE, -END, -MID, [true, false]),
  backHall: houseWall("x", -SIDE, -MID, MID, [false, false], [BACK]),
  backEast: houseWall("x", -SIDE, MID, END, [false, true]),
  // The gable to the street, with its two windows as measured, each with one upright bar.
  west: houseWall("z", -END, -SIDE, SIDE, [true, true], [], [-1.36, 1.36], 2),
  east: houseWall("z", END, -SIDE, SIDE, [true, true], [], [0.9]),
  innerWest: houseWall("z", -MID, -SIDE, SIDE, [true, true], [INTO_WEST]),
  innerEast: houseWall("z", MID, -SIDE, SIDE, [true, true], [INTO_EAST]),
} as const;

const ROOF = (() => {
  const r = roofOver(Object.values(WALLS).map((w) => w.wall), LOG, { overhang: 0.8, pitch: 0.88, gablet: 1, thatch: 0.24 });
  // It runs much further out over the gables than over the long sides.
  return { ...r, length: 2 * (END + 1.15) };
})();

/** A window's white frame, sill and bars, on both faces of its wall and through it. Its panes are left open. */
function windowFrame(w: Window): BufferGeometry[] {
  const [a, b] = [w.mid - WINDOW.wide / 2, w.mid + WINDOW.wide / 2];
  const { bottom, top } = WINDOW;
  const part = (along: [number, number], y: [number, number], across: [number, number], tone = 1) => inWall(w.axis, w.at, w.facing, along, y, across, 0.86 * tone);
  const lining = 0.04;
  const list: BufferGeometry[] = [];
  for (const [near, far] of [[R - 0.02, R + 0.035], [-R + 0.02, -R - 0.03]] as const) {
    list.push(part([a - 0.09, a + 0.02], [bottom - 0.02, top + 0.02], [near, far]), part([b - 0.02, b + 0.09], [bottom - 0.02, top + 0.02], [near, far]));
    list.push(part([a - 0.11, b + 0.11], [top, top + 0.1], [near, far + Math.sign(far) * 0.01]));
  }
  list.push(part([a - 0.12, b + 0.12], [bottom - 0.08, bottom + 0.005], [0, R + 0.075]), part([a - 0.1, b + 0.1], [bottom - 0.05, bottom + 0.008], [0, -R - 0.09]));
  list.push(part([a, a + lining], [bottom, top], [-R, R]), part([b - lining, b], [bottom, top], [-R, R]), part([a, b], [top - lining, top], [-R + 0.005, R - 0.005]), part([a, b], [bottom, bottom + lining], [-R + 0.005, R - 0.005]));
  // The sash: small panes over tall ones, three and three as in 1979, or two and two.
  const sash: [number, number] = [0.045, 0.085];
  const cross = top - 0.37 * (top - bottom);
  const [ia, ib] = [a + lining, b - lining];
  list.push(part([ia, ib], [cross - 0.03, cross + 0.03], sash));
  for (const [x0, x1] of [[ia, ia + 0.04], [ib - 0.04, ib]] as const) list.push(part([x0, x1], [bottom + lining, top - lining], [0.05, 0.08]));
  for (const [y0, y1] of [[bottom + lining, bottom + lining + 0.045], [top - lining - 0.045, top - lining]] as const) list.push(part([ia, ib], [y0, y1], [0.052, 0.078]));
  for (let k = 1; k < w.panes; k++) list.push(part([ia + ((ib - ia) * k) / w.panes - 0.012, ia + ((ib - ia) * k) / w.panes + 0.012], [bottom + lining, top - lining], [0.055, 0.075]));
  return list;
}

/** A doorway's frame of plain boards, through its wall, with a threshold. */
function doorFrame(d: Doorway): BufferGeometry[] {
  const part = (along: [number, number], y: [number, number], across: [number, number], tone = 1.05) => inWall(d.axis, d.at, d.facing, along, y, across, tone);
  const deep: [number, number] = [-R - 0.03, R + 0.03];
  return [
    part([d.from - d.frame - 0.03, d.from], [BASE + 0.02, d.top + d.frame + 0.03], deep),
    part([d.to, d.to + d.frame + 0.03], [BASE + 0.02, d.top + d.frame + 0.03], deep),
    part([d.from, d.to], [d.top, d.top + d.frame + 0.03], [deep[0] + 0.005, deep[1] - 0.005]),
    part([d.from, d.to], [BASE + 0.03, FLOOR + 0.008], [deep[0] - 0.02, deep[1] + 0.02], 0.75),
  ];
}

/** The pale cut ends of the logs that run past the corners. */
function logEnds({ wall }: HouseWall): BufferGeometry[] {
  const list: BufferGeometry[] = [];
  wall.ends!.forEach((shown, side) => {
    if (!shown) return;
    const out = side === 0 ? -1 : 1;
    const end = (side === 0 ? wall.from : wall.to) + out * (LOG.overhang + 0.004);
    for (let k = 0; k < wall.courses; k++) {
      const y = courseHeight(wall, LOG, k);
      const g = new CircleGeometry(R * 0.9, 9);
      if (wall.axis === "x") g.rotateY((out * Math.PI) / 2).translate(end, y, wall.at);
      else (out < 0 ? g.rotateY(Math.PI) : g).translate(wall.at, y, end);
      list.push(tint(g, 1.15 + 0.45 * hash3(k, end, wall.at)));
    }
  });
  return list;
}

/** The boxes of a wall: whole, with a gap at each doorway in it. */
function wallBoxes({ wall, doors }: HouseWall): PartBox[] {
  const top = wallTop(wall, LOG);
  const list: PartBox[] = [];
  const add = (a: number, b: number, y0: number, y1: number) => list.push(wall.axis === "x" ? solidBox([a, y0, wall.at - R], [b, y1, wall.at + R]) : solidBox([wall.at - R, y0, a], [wall.at + R, y1, b]));
  let from = wall.from;
  for (const d of doors) {
    add(from, d.from, BASE, top);
    add(d.from, d.to, d.top, top);
    from = d.to;
  }
  add(from, wall.to, BASE, top);
  return list;
}

/** One wall or a row of them as a part, with its doors' and windows' frames, the ends of its logs and whatever hangs on it. */
function wallPart(name: string, walls: readonly HouseWall[], hung: List = []): BuildingPart {
  const list: List = [...walls.flatMap(onWall), ...hung];
  return { name, pieces: { walls: walls.map((w) => w.wall) }, draw: () => drawings(list), boxes: walls.flatMap(wallBoxes) };
}

/** What is fixed to a wall: the beam under it, its frames, and the ends of its logs. */
function onWall(w: HouseWall): List {
  const list: List = [];
  if (w.wall.axis === "x") {
    // A hewn beam under the long wall, which starts half a course up: it fills the gap over the stones.
    list.push(["logsX", bar([w.wall.from, BASE - 0.02, w.wall.at - 0.12], [w.wall.to, BASE + 0.14, w.wall.at + 0.12], 0.85)]);
  }
  // Weathered outside, and plain worn wood between the rooms.
  for (const d of w.doors) list.push(...doorFrame(d).map((g): List[number] => (w.wall.axis === "x" ? ["boards", g] : ["wood", g])));
  for (const x of w.windows) list.push(...windowFrame(x).map((g): List[number] => ["painted", tintBy(g, "#e6e2d6")]));
  list.push(...logEnds(w).map((g): List[number] => ["boards", g]));
  return list;
}

/** Lays a colour over a geometry's own tint. */
function tintBy(g: BufferGeometry, colour: string): BufferGeometry {
  const over = tint(g.clone(), colour).getAttribute("color");
  const own = g.getAttribute("color");
  for (let i = 0; i < own.count; i++) own.setXYZ(i, own.getX(i) * over.getX(i), own.getY(i) * over.getY(i), own.getZ(i) * over.getZ(i));
  return g;
}

/** How far what closes the loft reaches up between the laths, so that no light comes in over it. */
const INTO = 0.045;

/** The hatch to the loft high in a gable, close under the ridge as measured. */
const HATCH = { half: 0.23, bottom: ROOF.ridge - 0.95, top: ROOF.ridge - 0.41 } as const;

/** A gable of logs over an end wall, with a panel behind it that closes it up to the roof. */
function gable(at: number): { wall: Wall; list: List; boxes: PartBox[] } {
  const out = Math.sign(at);
  const foot = wallTop(WALLS.west.wall, LOG);
  const { half, bottom, top } = HATCH;
  // Its logs go on where the wall's stop.
  const wall: Wall = { axis: "z", at, from: -SIDE, to: SIDE, base: BASE + COURSES * LOG.rise, courses: 0, offset: 0, ends: [false, false], gable: true, openings: [{ from: -half, to: half, bottom, top }] };
  const under = (y: number) => (ROOF.depth / 2) * (1 - (y - ROOF.eave) / (ROOF.ridge - ROOF.eave));
  const y0 = foot - 0.12;
  const wide = Math.min(under(y0), SIDE + R);
  const knee = roofHeightAt(ROOF, 0, wide)!;
  const face = (x: number): Point[] => [[x, y0, -wide], [x, knee + INTO, -wide], [x, ROOF.ridge + INTO, 0], [x, knee + INTO, wide], [x, y0, wide]];
  const panel = [face(at + out * 0.05), face(at - out * 0.05).reverse()].map((f) => (out > 0 ? f : [...f].reverse()));
  const board = (from: number, to: number, y: [number, number], across: [number, number], tone: number): List[number] => ["boards", bar([at + out * across[0], y[0], from], [at + out * across[1], y[1], to], tone)];
  const third = (2 * half) / 3;
  return {
    wall,
    list: [
      ["boards", tint(polygons(panel), 0.7)],
      // Shut with three boards, darker than their frame.
      ...[0, 1, 2].map((i) => board(-half + i * third + 0.004, -half + (i + 1) * third - 0.004, [bottom, top], [0.06, 0.12], 0.6)),
      board(-half - 0.05, half + 0.05, [bottom - 0.07, bottom], [0.1, 0.17], 1.1),
      board(-half - 0.03, half + 0.03, [top, top + 0.05], [0.1, 0.17], 1.1),
      board(-half - 0.045, -half, [bottom, top], [0.1, 0.165], 1.1),
      board(half, half + 0.045, [bottom, top], [0.1, 0.165], 1.1),
    ],
    boxes: [0, 1, 2].map((i) => {
      const [low, high] = [foot + ((ROOF.ridge - foot) * i) / 3, foot + ((ROOF.ridge - foot) * (i + 1)) / 3];
      const deep = Math.min(SIDE, under((low + high) / 2));
      return solidBox([at - R, low, -deep], [at + R, high, deep]);
    }),
  };
}

// Floors and ceilings.

/** A floor of wide boards along x, each of two lengths, over a dark ground that shows in the joints. */
function floorBoards(x0: number, x1: number): List {
  const [a, b] = [x0 + 0.1, x1 - 0.1];
  const [z0, z1] = [-SIDE + 0.08, SIDE - 0.08];
  const count = Math.round((z1 - z0) / 0.25);
  const list: List = [["planksX", tint(box({ min: [x0, FLOOR - 0.12, -SIDE], max: [x1, FLOOR - 0.03, SIDE] }), 0.22)]];
  let z = z0;
  for (let i = 0; i < count; i++) {
    const wide = ((z1 - z0) / count) * (i === count - 1 ? 1 : 0.86 + 0.28 * hash3(i, x0, 2));
    const end = i === count - 1 ? z1 : z + wide;
    const joint = a + (b - a) * (0.25 + 0.5 * hash3(x0, i, 9));
    for (const [from, to] of [[a, joint - 0.003], [joint + 0.003, b]] as const) list.push(["planksX", bar([from, FLOOR - 0.035, z + 0.004], [to, FLOOR - 0.005 * hash3(i, from, 4), end - 0.004], 1.02, 0.16)]);
    z = end;
  }
  return list;
}

/** A ceiling of boards along z, on thick beams along x, with a hatch where there is one. */
function ceilingPart(name: string, x0: number, x1: number, beams: readonly number[], hatch?: { x: [number, number]; z: [number, number] }): BuildingPart {
  const list: List = beams.map((z) => ["planksZ", bar([x0, CEILING - 0.21, z - 0.11], [x1, CEILING, z + 0.11], 0.62)]);
  const [z0, z1] = [-SIDE + 0.03, SIDE - 0.03];
  const count = Math.round((x1 - x0) / 0.22);
  const each = (x1 - x0) / count;
  for (let i = 0; i < count; i++) {
    const [a, b] = [x0 + i * each + 0.003, x0 + (i + 1) * each - 0.003];
    const cut = hatch && b > hatch.x[0] && a < hatch.x[1];
    for (const [from, to] of cut ? ([[z0, hatch.z[0]], [hatch.z[1], z1]] as const) : ([[z0, z1]] as const)) list.push(["planksZ", bar([a, CEILING, from], [b, CEILING + 0.03 + 0.004 * hash3(i, x0, 5), to], 0.86, 0.14)]);
  }
  // Straw and sand on the boards keep the warmth in, so no light comes through the joints.
  const over = (from: number, to: number, za: number, zb: number) => list.push(["planksZ", tint(box({ min: [from, CEILING + 0.025, za], max: [to, CEILING + 0.031, zb] }), 0.45)]);
  if (hatch) {
    over(x0, hatch.x[0], z0, z1);
    over(hatch.x[1], x1, z0, z1);
    over(hatch.x[0], hatch.x[1], hatch.z[1], z1);
  } else over(x0, x1, z0, z1);
  return { name, draw: () => drawings(list), boxes: [solidBox([x0, CEILING, -SIDE], [x1, CEILING + 0.03, SIDE])] };
}

// The oven, with its stove and its warm bench. `u` runs from the wall by the door into the room.

type Hole = { mid: number; y: number; wide: number; high: number; head: "flat" | "round" | "point" };

/** A flat slab with holes in it, standing across z, or across x with `turnedTo`, from its near face `deep` back. */
function pierced(from: number, to: number, y0: number, y1: number, holes: readonly Hole[]): Shape {
  const s = new Shape([new Vector2(from, y0), new Vector2(to, y0), new Vector2(to, y1), new Vector2(from, y1)]);
  for (const h of holes) {
    const p = new Path();
    const [a, b, c] = [h.mid - h.wide / 2, h.mid + h.wide / 2, h.y + h.high];
    p.moveTo(a, h.y);
    if (h.head === "round") {
      const spring = c - h.wide * 0.36;
      p.lineTo(a, spring);
      p.bezierCurveTo(a, spring + (c - spring) * 0.85, h.mid - h.wide * 0.28, c, h.mid, c);
      p.bezierCurveTo(h.mid + h.wide * 0.28, c, b, spring + (c - spring) * 0.85, b, spring);
    } else if (h.head === "point") {
      p.lineTo(a, c - h.wide * 0.55);
      p.lineTo(h.mid, c);
      p.lineTo(b, c - h.wide * 0.55);
    } else {
      p.lineTo(a, c);
      p.lineTo(b, c);
    }
    p.lineTo(b, h.y);
    p.closePath();
    s.holes.push(p);
  }
  return s;
}

const extruded = (s: Shape, deep: number): BufferGeometry => new ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 5 });

const OVEN = { near: 0.7, far: 2.5, back: -2.86, front: -0.6, high: 1.95, base: 0.48 } as const;
const BENCH = { far: 3.4, front: -1.2, high: 0.95 } as const;
const STOVE = { near: 0.08, front: -1.35, high: 0.62 } as const;
const MOUTH: Hole = { mid: 1.72, y: 0.56, wide: 0.62, high: 0.54, head: "round" };
const UNDER: Hole = { mid: 1.72, y: 0.03, wide: 0.58, high: 0.38, head: "round" };
const FLUE = { from: 1.1, to: 1.65, back: -1.55, front: -1 } as const;

function ovenPart(name: string, side: 1 | -1): BuildingPart {
  const x = (u: number) => side * (MID + R + u);
  const y = (h: number) => FLOOR + h;
  const list: List = [];
  const lime = (a: Point, b: Point, tone = 1) => list.push(["whitewash", bar([x(a[0]), y(a[1]), a[2]], [x(b[0]), y(b[1]), b[2]], tone, 0.02)]);
  const iron = (a: Point, b: Point, tone = 1) => list.push(["iron", bar([x(a[0]), y(a[1]), a[2]], [x(b[0]), y(b[1]), b[2]], tone, 0.05)]);
  /** A slab across z with its near face at `front`. */
  const facing = (surface: SurfaceName, from: number, to: number, y0: number, y1: number, holes: readonly Hole[], front: number, deep: number, tone: number) => {
    const own = holes.map((h) => ({ ...h, mid: x(h.mid), y: y(h.y) }));
    const [a, b] = [Math.min(x(from), x(to)), Math.max(x(from), x(to))];
    list.push([surface, tint(extruded(pierced(a, b, y(y0), y(y1), own), deep).translate(0, 0, front - deep), tone)]);
  };
  /** A slab across x with its outer face at `u`, `deep` through towards the block behind it, seen from `look`. */
  const beside = (u: number, look: 1 | -1, z0: number, z1: number, y0: number, y1: number, holes: readonly Hole[], deep: number) => {
    // Turned a quarter about y, the slab's own x runs along -z and its depth along x.
    const own = holes.map((h) => ({ ...h, mid: -h.mid, y: y(h.y) }));
    const g = extruded(pierced(-z1, -z0, y(y0), y(y1), own), deep).rotateY(Math.PI / 2);
    const outer = x(u);
    const inwards = -look * side;
    list.push(["whitewash", tint(g.translate(inwards > 0 ? outer : outer - deep, 0, 0), 0.98)]);
  };

  // The block. Its front is hollow behind the mouth and the arch, and sooty inside.
  const { near, far, back, front, high, base } = OVEN;
  const deep = 0.8;
  const skin = 0.12;
  lime([near + skin, 0, back], [far, high, front - deep]);
  lime([near + skin, 0, front - deep], [near + skin + 0.05, high, front - skin]);
  lime([far - 0.05, 0, front - deep], [far, high, front - skin]);
  lime([near + skin + 0.05, high - 0.12, front - deep], [far - 0.05, high, front - skin]);
  facing("soot", near + skin + 0.05, far - 0.05, 0, high - 0.12, [MOUTH, UNDER], front - skin, deep - skin - 0.012, 1);
  list.push(["soot", bar([x(near + 0.2), y(0), front - deep], [x(far - 0.06), y(high - 0.2), front - deep + 0.01])]);
  facing("whitewash", near, far, base, high, [MOUTH, { mid: 1.72, y: 1.34, wide: 0.56, high: 0.34, head: "flat" }], front, skin, 1);
  lime([1.4, 1.3, front - skin], [2.04, 1.72, front - skin + 0.03], 0.86);
  // Its foot stands out a little, and so does the edge at its top.
  facing("whitewash", near - 0.02, far + 0.02, 0, base, [UNDER], front + 0.045, skin + 0.045, 0.94);
  lime([near - 0.05, high, back], [far + 0.05, high + 0.07, front + 0.06], 1.02);
  // Its side over the stove: a tall niche with a pointed head, a small one, and a soot door.
  beside(near, -1, back, front - skin, 0, high, [{ mid: -1.72, y: 0.92, wide: 0.27, high: 0.74, head: "point" }, { mid: -1.08, y: 1.2, wide: 0.24, high: 0.26, head: "flat" }], skin);
  iron([near - 0.015, 0.95, -2.42], [near, 1.17, -2.2]);
  // The mouth's iron door, swung open flat against the front.
  iron([MOUTH.mid - 0.93, MOUTH.y + 0.02, front], [MOUTH.mid - 0.37, MOUTH.y + 0.5, front + 0.02], 0.9);
  for (const h of [0.1, 0.4]) iron([MOUTH.mid - 0.9, MOUTH.y + h, front + 0.02], [MOUTH.mid - 0.29, MOUTH.y + h + 0.04, front + 0.032], 0.7);
  iron([MOUTH.mid - 0.85, MOUTH.y + 0.2, front + 0.02], [MOUTH.mid - 0.82, MOUTH.y + 0.34, front + 0.07], 0.7);

  // Embers on the oven's floor, with charred ends of wood, and dry wood under it.
  for (let i = 0; i < 52; i++) {
    const [p, q, r] = [hash3(i, 1, side), hash3(i, 2, side), hash3(i, 3, side)];
    const size = 0.022 + 0.03 * r;
    const heap = Math.max(0, 1 - Math.hypot(p - 0.5, q - 0.5) * 2) * 0.1;
    const g = new OctahedronGeometry(size, 0).rotateY(p * 6).rotateX(q * 6);
    list.push([i % 3 === 2 ? "soot" : "embers", tint(g.translate(x(MOUTH.mid + (p - 0.5) * 0.46), y(MOUTH.y + size * 0.6 + heap * (0.4 + 0.6 * r)), front - 0.16 - q * 0.42), 0.6 + 0.4 * q)]);
  }
  for (const [du, turn] of [[-0.06, 0.5], [0.1, -0.4]] as const) list.push(["soot", rod(new Vector3(x(MOUTH.mid + du - turn * 0.3), y(MOUTH.y + 0.1), front - 0.5), new Vector3(x(MOUTH.mid + du + turn * 0.2), y(MOUTH.y + 0.07), front - 0.12), 0.034, 7, 0.026)]);
  for (let i = 0; i < 9; i++) {
    const u = UNDER.mid - 0.2 + (i % 5) * 0.1;
    const h = 0.07 + Math.floor(i / 5) * 0.075;
    list.push(["wood", varied(rod(new Vector3(x(u + (i >= 5 ? 0.05 : 0)), y(h), front - 0.02 - 0.08 * hash3(i, 5, side)), new Vector3(x(u + 0.02), y(h), front - 0.6), 0.036, 6), [i, u, h], 0.25)]);
  }

  // The stove: a low block by the door's wall, with an iron plate, three lids, a fire door and a step.
  lime([STOVE.near, 0, back], [near, STOVE.high, STOVE.front], 0.97);
  iron([STOVE.near - 0.02, STOVE.high, back + 0.02], [near, STOVE.high + 0.025, STOVE.front + 0.03]);
  for (const z of [-2.5, -2.08, -1.68]) for (const [r, h, tone] of [[0.15, 0.006, 0.62], [0.085, 0.012, 1.25]] as const) list.push(["iron", tint(rod(new Vector3(x(0.39), y(STOVE.high + 0.02), z), new Vector3(x(0.39), y(STOVE.high + 0.025 + h), z), r, 14), tone)]);
  iron([0.24, 0.27, STOVE.front], [0.56, 0.52, STOVE.front + 0.02], 0.85);
  iron([0.27, 0.38, STOVE.front + 0.02], [0.3, 0.42, STOVE.front + 0.05], 1.3);
  lime([STOVE.near + 0.04, 0, STOVE.front], [near - 0.02, 0.16, STOVE.front + 0.2], 0.9);

  // The warm bench on the other side: four niches, a hatch low down, two boards along its edge, and a stepped back.
  const niches = [-2.5, -2.16, -1.82, -1.48].map((mid): Hole => ({ mid, y: 0.44, wide: 0.2, high: 0.24, head: "flat" }));
  lime([far, 0, back], [BENCH.far - skin, BENCH.high, BENCH.front], 0.95);
  beside(BENCH.far, 1, back, BENCH.front, 0, BENCH.high, [...niches, { mid: -2.3, y: 0.07, wide: 0.24, high: 0.17, head: "flat" }], skin);
  list.push(["soot", bar([x(BENCH.far - skin), y(0.05), -2.44], [x(BENCH.far - skin + 0.01), y(0.26), -2.16])]);
  for (const [h, out] of [[0.29, 0.05], [0.36, 0.03]] as const) list.push(["wood", bar([x(far + 0.03), y(h), BENCH.front], [x(BENCH.far + out), y(h + 0.065), BENCH.front + out], 0.95)], ["wood", bar([x(BENCH.far), y(h), back], [x(BENCH.far + out), y(h + 0.065), BENCH.front], 0.95)]);
  list.push(["wood", bar([x(far + 0.03), y(BENCH.high), back + 0.32], [x(BENCH.far + 0.03), y(BENCH.high + 0.035), BENCH.front + 0.03], 1.02)]);
  [1.68, 1.43, 1.18].forEach((h, i) => lime([far + i * 0.27, BENCH.high, back], [far + (i + 1) * 0.27, h, back + 0.3], 0.98));

  // The flue up to the ceiling.
  lime([FLUE.from, high + 0.07, FLUE.back], [FLUE.to, CEILING - FLOOR, FLUE.front], 0.96);
  lime([FLUE.from - 0.04, high + 0.36, FLUE.back - 0.04], [FLUE.to + 0.04, high + 0.42, FLUE.front + 0.04], 1.02);

  return {
    name,
    draw: () => drawings(list),
    boxes: [
      solidBox([x(near), FLOOR, back], [x(far), y(high + 0.07), front + 0.045]),
      solidBox([x(FLUE.from), y(high), FLUE.back], [x(FLUE.to), CEILING, FLUE.front]),
      solidBox([x(0), FLOOR, back], [x(near), y(STOVE.high), STOVE.front]),
      solidBox([x(far), FLOOR, back], [x(BENCH.far + 0.05), y(BENCH.high), BENCH.front]),
    ],
  };
}

// Furniture.

const LINEN = "#cfc8b6";
const WOOL = "#8f8473";
const CLAY = ["#8a5a3c", "#6e4a34", "#a0764f", "#5d5a48", "#b8a88a"] as const;

/** A bench with a thick seat on splayed legs. */
function bench(list: List, a: Point, b: Point, h = 0.46) {
  const longX = b[0] - a[0] > b[2] - a[2];
  list.push(["wood", bar([a[0], FLOOR + h - 0.055, a[2]], [b[0], FLOOR + h, b[2]], 1.05)]);
  const [long, wide] = longX ? [b[0] - a[0], b[2] - a[2]] : [b[2] - a[2], b[0] - a[0]];
  const pairs = long > 2.4 ? [0.18, long / 2, long - 0.18] : [0.2, long - 0.2];
  for (const s of pairs)
    for (const t of [0.22, 0.78]) {
      const splay = s === long / 2 ? 0 : (s < long / 2 ? -1 : 1) * 0.07;
      const place = (along: number, across: number, y: number) => (longX ? new Vector3(a[0] + along, y, a[2] + across) : new Vector3(a[0] + across, y, a[2] + along));
      list.push(["wood", tint(rod(place(s + splay, wide * t + (t < 0.5 ? -0.03 : 0.03), FLOOR - 0.004), place(s, wide * t, FLOOR + h - 0.03), 0.026, 6), 0.8)]);
    }
}

/** A table of loose boards on a frame, with four legs and a rail between them low down. */
function table(list: List, x: [number, number], z: [number, number], h = 0.76) {
  const boards = 4;
  const each = (z[1] - z[0]) / boards;
  for (let i = 0; i < boards; i++) list.push(["wood", bar([x[0], FLOOR + h - 0.04, z[0] + i * each + 0.002], [x[1], FLOOR + h, z[0] + (i + 1) * each - 0.002], 1.15)]);
  const [x0, x1, z0, z1] = [x[0] + 0.12, x[1] - 0.12, z[0] + 0.08, z[1] - 0.08];
  for (const lx of [x0, x1]) for (const lz of [z0, z1]) list.push(["wood", bar([lx - 0.035, FLOOR - 0.004, lz - 0.035], [lx + 0.035, FLOOR + h - 0.04, lz + 0.035], 0.9)]);
  for (const lz of [z0, z1]) list.push(["wood", bar([x0, FLOOR + h - 0.17, lz - 0.015], [x1, FLOOR + h - 0.04, lz + 0.015], 0.9)]);
  for (const lx of [x0, x1]) list.push(["wood", bar([lx - 0.015, FLOOR + h - 0.17, z0], [lx + 0.015, FLOOR + h - 0.04, z1], 0.9)], ["wood", bar([lx - 0.02, FLOOR + 0.1, z0], [lx + 0.02, FLOOR + 0.15, z1], 0.85)]);
}

/** A board bed along x, its head to the end wall, with a straw mattress, a plain blanket and a pillow. `head` is the way its head lies. */
function bed(list: List, x: [number, number], z: [number, number], head: 1 | -1, blanket: string) {
  const [h, f] = head < 0 ? [x[0], x[1]] : [x[1], x[0]];
  for (const [at, high] of [[h, 0.98], [f, 0.74]] as const) {
    const inwards = at === h ? -head : head;
    for (let k = 0; k < 3; k++) list.push(["wood", bar([at, FLOOR + 0.2 + ((high - 0.2) * k) / 3 + 0.002, z[0] + 0.04], [at + inwards * 0.03, FLOOR + 0.2 + ((high - 0.2) * (k + 1)) / 3, z[1] - 0.04], 1)]);
    for (const pz of [z[0], z[1] - 0.06]) list.push(["wood", bar([at - inwards * 0.005, FLOOR - 0.004, pz], [at + inwards * 0.055, FLOOR + high + 0.03, pz + 0.06], 0.88)]);
  }
  for (const pz of [z[0] + 0.02, z[1] - 0.045]) list.push(["wood", bar([x[0] + 0.04, FLOOR + 0.24, pz], [x[1] - 0.04, FLOOR + 0.46, pz + 0.025], 0.95)]);
  const [low, high] = [z[0] + 0.05, z[1] - 0.05];
  list.push(["painted", tint(box({ min: [x[0] + 0.05, FLOOR + 0.3, low], max: [x[1] - 0.05, FLOOR + 0.52, high] }), LINEN)]);
  // The blanket lies over the mattress and hangs a little over its open side.
  const edge = f + head * 0.07;
  const fold = h - head * 0.52;
  const section: [number, number][] = [[low, 0.525], [low + 0.1, 0.565], [(low + high) / 2, 0.585], [high - 0.1, 0.57], [high + 0.055, 0.52], [high + 0.075, 0.42], [high + 0.07, 0.3]];
  const [bx0, bx1] = [Math.min(edge, fold), Math.max(edge, fold)];
  const faces = section.slice(1).map(([z1, y1], i): Point[] => {
    const [z0, y0] = section[i]!;
    return [[bx0, FLOOR + y0, z0], [bx0, FLOOR + y1, z1], [bx1, FLOOR + y1, z1], [bx1, FLOOR + y0, z0]];
  });
  list.push(["painted", tint(polygons(faces), blanket)]);
  const p = new IcosahedronGeometry(1, 2).scale(0.19, 0.085, 0.34).translate(h - head * 0.27, FLOOR + 0.585, (low + high) / 2);
  list.push(["painted", tint(p, "#ddd7c8")]);
}

/** Shelves on a wall across x: boards with a side piece at each end, and what stands on them. `out` is the way they stand out. */
function shelves(list: List, wall: number, out: 1 | -1, z: [number, number], heights: readonly number[], deep: number) {
  const [low, high] = [heights[0]!, heights[heights.length - 1]!];
  for (const s of z) list.push(["wood", bar([wall, FLOOR + low - 0.08, s - 0.015], [wall + out * deep, FLOOR + high + 0.28, s + 0.015], 0.9)]);
  heights.forEach((h, row) => {
    list.push(["wood", bar([wall, FLOOR + h - 0.025, z[0]], [wall + out * deep, FLOOR + h, z[1]], 1)]);
    const count = Math.floor((z[1] - z[0]) / 0.25);
    for (let i = 0; i < count; i++) {
      const at: Point = [wall + out * deep * 0.52, FLOOR + h, z[0] + ((i + 0.5) * (z[1] - z[0])) / count];
      const pick = hash3(i, row, z[0]);
      const colour = CLAY[Math.floor(pick * CLAY.length)]!;
      list.push(["painted", (i + row) % 3 === 1 ? jug(at, 0.17 + 0.05 * pick, colour) : bowl(at, 0.095 + 0.02 * pick, colour)]);
    }
  });
}

/** An icon that is only hinted at: a dark panel in a plain frame, with a pale halo and no face. It hangs on a wall across x. */
function icon(list: List, wall: number, out: 1 | -1, y: number, z: number, wide: number, high: number) {
  list.push(["wood", bar([wall, y, z - wide / 2], [wall + out * 0.03, y + high, z + wide / 2], 0.5)]);
  list.push(["painted", tint(box({ min: [Math.min(wall + out * 0.028, wall + out * 0.034), y + 0.03, z - wide / 2 + 0.03], max: [Math.max(wall + out * 0.028, wall + out * 0.034), y + high - 0.03, z + wide / 2 - 0.03] }), "#241a14")]);
  const disc = (r: number, h: number, colour: string, at: number) => list.push(["painted", tint(rod(new Vector3(wall + out * 0.03, y + high * h, z), new Vector3(wall + out * at, y + high * h, z), r, 16), colour)]);
  // Only a dark outline of a head and shoulders before the halo.
  disc(wide * 0.23, 0.64, "#b99b5c", 0.037);
  disc(wide * 0.14, 0.62, "#3a271c", 0.04);
  const shoulders: Point[] = Array.from({ length: 9 }, (_, i) => {
    const a = (Math.PI * i) / 8;
    return [wall + out * 0.041, y + 0.032 + Math.sin(a) * high * 0.42, z - out * Math.cos(a) * wide * 0.32];
  });
  list.push(["painted", tint(polygons([shoulders]), "#3a271c")]);
}

// What hangs on the walls of the west room and the entrance room.

const holyCorner: List = (() => {
  const list: List = [];
  const wall = -END + R;
  const [y, z] = [FLOOR + 1.5, SIDE - R];
  // A plain corner shelf, with the icons on it.
  const shelf: Point[] = [[wall - 0.03, y, z + 0.03], [wall - 0.03, y, z - 0.72], [wall + 0.12, y, z - 0.72], [wall + 0.62, y, z - 0.14], [wall + 0.62, y, z + 0.03]];
  const low = shelf.map(([px, , pz]): Point => [px, y - 0.03, pz]);
  const sides = shelf.map((p, i): Point[] => [p, shelf[(i + 1) % shelf.length]!, low[(i + 1) % low.length]!, low[i]!]);
  list.push(["wood", tint(polygons([[...shelf].reverse(), low, ...sides]), 0.9)], ["wood", tint(polygons([shelf, [...low].reverse(), ...sides.map((s) => [...s].reverse())]), 0.9)]);
  icon(list, wall + 0.03, 1, y, z - 0.24, 0.32, 0.42);
  icon(list, wall + 0.03, 1, y, z - 0.56, 0.21, 0.27);
  // A plain cloth over them, hanging down the wall. Its other end hangs on the front wall.
  list.push(["painted", cloth([wall + 0.06, y + 0.74, z - 0.93], [wall + 0.06, y + 0.7, z - 0.7], y - 0.42, 2, 0.022, LINEN)]);
  list.push(["painted", cloth([wall + 0.06, y + 0.74, z - 0.93], [wall + 0.4, y + 0.74, z - 0.03], y + 0.5, 5, 0.025, LINEN)]);
  return list;
})();

const clothInFront: List = [["painted", cloth([-END + R + 0.4, FLOOR + 2.24, SIDE - R - 0.05], [-END + R + 0.68, FLOOR + 2.24, SIDE - R - 0.05], FLOOR + 1.08, 2, 0.022, LINEN)]];

const innerWestHung: List = (() => {
  const list: List = [];
  shelves(list, -MID - R, -1, [1.62, 2.74], [1.1, 1.42, 1.74], 0.24);
  shelves(list, -MID + R, 1, [1.6, 2.74], [1.08, 1.46], 0.28);
  return list;
})();

const innerEastHung: List = (() => {
  const list: List = [];
  shelves(list, MID - R, -1, [1.6, 2.74], [1.08, 1.46], 0.28);
  return list;
})();

const eastHung: List = (() => {
  const list: List = [];
  const wall = END - R;
  list.push(["wood", bar([wall + 0.03, FLOOR + 1.47, 2.2], [wall - 0.24, FLOOR + 1.5, 2.8], 0.9)]);
  icon(list, wall - 0.03, -1, FLOOR + 1.5, 2.5, 0.28, 0.36);
  return list;
})();

const LANTERN: Point = [1.15, FLOOR + 1.45, -SIDE + R + 0.13];

const backHallHung: List = (() => {
  const list: List = [];
  const wall = -SIDE + R;
  // Pegs over the chest, with a coat and a linen towel.
  list.push(["wood", bar([-2.45, FLOOR + 1.62, wall - 0.03], [-1.15, FLOOR + 1.72, wall + 0.03], 0.8)]);
  for (const x of [-2.3, -1.9, -1.55, -1.25]) list.push(["wood", tint(rod(new Vector3(x, FLOOR + 1.67, wall), new Vector3(x, FLOOR + 1.7, wall + 0.12), 0.014, 6), 0.9)]);
  list.push(["painted", cloth([-2.44, FLOOR + 1.62, wall + 0.09], [-2.06, FLOOR + 1.62, wall + 0.09], FLOOR + 0.72, 3, 0.035, "#4c463d")]);
  list.push(["painted", cloth([-1.36, FLOOR + 1.66, wall + 0.08], [-1.16, FLOOR + 1.66, wall + 0.08], FLOOR + 0.98, 2, 0.02, LINEN)]);
  // The lantern on its peg: a tin frame round a small flame.
  const [x, y, z] = LANTERN;
  list.push(["wood", tint(rod(new Vector3(x, y + 0.33, wall - 0.03), new Vector3(x, y + 0.35, z + 0.03), 0.014, 6), 0.9)]);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) list.push(["iron", bar([x + dx * 0.07 - 0.007, y - 0.1, z + dz * 0.07 - 0.007], [x + dx * 0.07 + 0.007, y + 0.14, z + dz * 0.07 + 0.007])]);
  list.push(["iron", bar([x - 0.085, y - 0.12, z - 0.085], [x + 0.085, y - 0.1, z + 0.085])], ["iron", rod(new Vector3(x, y + 0.14, z), new Vector3(x, y + 0.24, z), 0.12, 4, 0.03)], ["iron", rod(new Vector3(x, y + 0.23, z), new Vector3(x, y + 0.36, z), 0.008, 5)]);
  list.push(["painted", tint(rod(new Vector3(x, y - 0.1, z), new Vector3(x, y - 0.02, z), 0.02, 8), "#d8cfb4")], ["flame", rod(new Vector3(x, y - 0.02, z), new Vector3(x, y + 0.06, z), 0.017, 6, 0.002)]);
  return list;
})();

// Loose things, room by room.

/** An oil lamp on a foot: a tin bowl for the oil, a burner, and a glass that glows with its flame. */
function lamp(list: List, [x, y, z]: Point) {
  const at = (h: number) => new Vector3(x, y + h, z);
  list.push(["iron", turned([[0.085, 0], [0.085, 0.012], [0.03, 0.035], [0.022, 0.09], [0.07, 0.115], [0.082, 0.15], [0.065, 0.185], [0.03, 0.2], [0.036, 0.225], [0, 0.225]], [x, y, z], 1.9, 12)]);
  list.push(["flame", turned([[0.026, 0.225], [0.044, 0.265], [0.04, 0.3], [0.023, 0.35], [0.021, 0.44], [0, 0.44]], [x, y, z], 1, 10)]);
  list.push(["iron", tint(rod(at(0.198), at(0.206), 0.05, 10), 1.5)]);
}

/** Where the lamps stand on the tables, along x and z. */
const WEST_LAMP = [-7.3, 2.1] as const;
const EAST_LAMP = [6.15, 2.06] as const;

const westTable: List = (() => {
  const list: List = [];
  table(list, [-8.12, -6.5], [1.5, 2.3]);
  bench(list, [-8.36, FLOOR, 2.44], [-5.3, FLOOR, 2.84]);
  bench(list, [-8.76, FLOOR, -0.45], [-8.38, FLOOR, 2.84]);
  bench(list, [-7.95, FLOOR, 1.02], [-6.65, FLOOR, 1.3], 0.45);
  const top = FLOOR + 0.76;
  list.push(["painted", bowl([-7.45, top, 1.74], 0.16, CLAY[2])], ["painted", jug([-7.75, top, 2.08], 0.24, CLAY[0])], ["painted", bowl([-6.92, top, 2.05], 0.1, CLAY[4])]);
  lamp(list, [WEST_LAMP[0], top, WEST_LAMP[1]]);
  // A round loaf.
  list.push(["painted", tint(new IcosahedronGeometry(1, 2).scale(0.15, 0.07, 0.15).translate(-6.98, top + 0.045, 1.72), "#7a4f2e")]);
  return list;
})();

const westBed: List = (() => {
  const list: List = [];
  bed(list, [-8.72, -6.86], [-2.82, -1.9], -1, WOOL);
  // The pole of the bed corner's curtain, and the curtain drawn back to the wall.
  const [y, z] = [FLOOR + 1.86, -0.68];
  list.push(["wood", tint(rod(new Vector3(-END + 0.05, y, z), new Vector3(-(MID + R + OVEN.far) + 0.02, y, z), 0.022, 7), 0.9)]);
  list.push(["painted", cloth([-8.7, y - 0.02, z], [-8.02, y - 0.02, z], FLOOR + 0.06, 7, 0.055, "#c9c0ab")]);
  return list;
})();

const dishCorner: List = (() => {
  const list: List = [];
  // A low cupboard with bowls on it, a barrel, and a tub.
  const [x0, x1, z0, z1, h] = [-4.98, -3.9, 2.44, 2.84, 0.74];
  list.push(["wood", bar([x0, FLOOR + 0.06, z0], [x1, FLOOR + h - 0.035, z1], 0.78)], ["wood", bar([x0 - 0.03, FLOOR + h - 0.035, z0 - 0.03], [x1 + 0.03, FLOOR + h, z1], 1.05)]);
  for (const k of [0, 1]) list.push(["wood", bar([x0 + 0.05 + k * 0.5, FLOOR + 0.12, z0 - 0.015], [x0 + 0.52 + k * 0.5, FLOOR + h - 0.08, z0], 1)]);
  for (const x of [x0 + 0.04, x1 - 0.04]) list.push(["wood", bar([x - 0.03, FLOOR - 0.004, z0 + 0.02], [x + 0.03, FLOOR + 0.06, z1 - 0.02], 0.7)]);
  const top = FLOOR + h;
  list.push(["painted", bowl([-4.72, top, 2.63], 0.15, CLAY[1])], ["painted", bowl([-4.72, top + 0.05, 2.63], 0.13, CLAY[4])], ["painted", jug([-4.35, top, 2.66], 0.26, CLAY[2])], ["painted", bowl([-4.06, top, 2.62], 0.11, CLAY[0])]);
  tub(list, [-3.4, FLOOR, 2.52], 0.25, 0.22, 0.72, true);
  list.push(["wood", turned([[0.03, 0], [0.09, 0.05], [0.1, 0.09], [0.08, 0.09], [0, 0.02]], [-3.4, FLOOR + 0.7, 2.5], 1.2)]);
  tub(list, [-3.38, FLOOR, 1.92], 0.2, 0.23, 0.36);
  return list;
})();

const eastTable: List = (() => {
  const list: List = [];
  table(list, [5.5, 6.95], [1.62, 2.3]);
  bench(list, [4.5, FLOOR, 2.44], [8.74, FLOOR, 2.84]);
  bench(list, [5.55, FLOOR, 1.12], [6.9, FLOOR, 1.4], 0.45);
  list.push(["painted", bowl([6.55, FLOOR + 0.76, 1.88], 0.15, CLAY[1])]);
  lamp(list, [EAST_LAMP[0], FLOOR + 0.76, EAST_LAMP[1]]);
  // The cupboard by the door, plain boards from the floor to over a grown person's head.
  const [x0, x1, z0, z1] = [MID + R + 0.02, MID + R + 0.44, 1.75, 2.7];
  list.push(["wood", bar([x0, FLOOR - 0.004, z0], [x1, FLOOR + 1.74, z1], 0.74)], ["wood", bar([x0, FLOOR + 1.74, z0 - 0.03], [x1 + 0.03, FLOOR + 1.78, z1 + 0.03], 1)]);
  for (const k of [0, 1]) for (const [low, high] of [[0.1, 0.8], [0.86, 1.68]] as const) list.push(["wood", bar([x1, FLOOR + low, z0 + 0.04 + k * 0.45], [x1 + 0.018, FLOOR + high, z0 + 0.46 + k * 0.45], 1)]);
  for (const z of [z0 + 0.42, z0 + 0.53]) list.push(["wood", bar([x1 + 0.018, FLOOR + 1.1, z - 0.012], [x1 + 0.045, FLOOR + 1.16, z + 0.012], 1.4)]);
  return list;
})();

const eastBed: List = (() => {
  const list: List = [];
  bed(list, [6.9, 8.72], [-2.82, -1.92], 1, "#a69b86");
  return list;
})();

/** A loom, as the plan of 1903 marks one by the end wall's window: a frame of posts and rails, its rollers, and the warp. */
const loom: List = (() => {
  const list: List = [];
  const [x0, x1, z0, z1] = [7.5, 8.6, -0.62, 0.42];
  const wood = (a: Point, b: Point, tone = 1) => list.push(["wood", bar([a[0], FLOOR + a[1], a[2]], [b[0], FLOOR + b[1], b[2]], tone)]);
  for (const z of [z0, z1 - 0.08]) {
    wood([x0, -0.004, z], [x0 + 0.09, 0.86, z + 0.08], 0.9);
    wood([x1 - 0.09, -0.004, z], [x1, 1.42, z + 0.08], 0.9);
    wood([x0, 0.2, z + 0.015], [x1, 0.3, z + 0.065], 0.85);
    wood([x0, 0.74, z + 0.015], [x1, 0.84, z + 0.065], 0.95);
    wood([x0 + 0.42, 1.34, z + 0.01], [x1, 1.42, z + 0.07], 0.95);
    wood([x0 + 0.42, 0.84, z + 0.015], [x0 + 0.5, 1.42, z + 0.065], 0.9);
  }
  const roll = (x: number, y: number, r: number, tone: number) => list.push(["wood", tint(rod(new Vector3(x, FLOOR + y, z0 - 0.02), new Vector3(x, FLOOR + y, z1 + 0.02), r, 8), tone)]);
  roll(x0 + 0.045, 0.9, 0.045, 1.1);
  roll(x1 - 0.045, 0.92, 0.06, 1);
  roll(x0 + 0.2, 0.46, 0.05, 1);
  roll(x0 + 0.46, 1.44, 0.025, 1);
  // The warp from roller to roller, the woven end, and the shafts that hang across it.
  const sheet = (xa: number, ya: number, xb: number, yb: number, colour: string) => {
    const f: Point[] = [[xa, FLOOR + ya, z0 + 0.14], [xa, FLOOR + ya, z1 - 0.14], [xb, FLOOR + yb, z1 - 0.14], [xb, FLOOR + yb, z0 + 0.14]];
    list.push(["painted", tint(polygons([f, [...f].reverse()], 0.003), colour)]);
  };
  sheet(x0 + 0.045, 0.948, x0 + 0.34, 0.952, "#c8bfa8");
  sheet(x0 + 0.34, 0.952, x1 - 0.045, 0.982, "#a89f8a");
  sheet(x0 + 0.2, 0.505, x0 + 0.045, 0.86, "#c8bfa8");
  for (const x of [x0 + 0.5, x0 + 0.57]) for (const y of [0.8, 1.1]) wood([x - 0.01, y, z0 + 0.12], [x + 0.01, y + 0.03, z1 - 0.12], 1.1);
  for (const x of [x0 + 0.5, x0 + 0.57]) sheet(x, 0.82, x + 0.001, 1.11, "#b5ac97");
  for (const z of [-0.2, 0]) wood([x0 + 0.15, 0.05, z - 0.03], [x1 - 0.1, 0.08, z + 0.03], 0.8);
  // The weaver's seat.
  bench(list, [x0 - 0.34, FLOOR, z0 + 0.12], [x0 - 0.06, FLOOR, z1 - 0.12], 0.5);
  return list;
})();

const hallThings: List = (() => {
  const list: List = [];
  // The chest, where the plan has it.
  const [x0, x1, z0, z1] = [-2.5, -1.3, -2.76, -2.18];
  for (let k = 0; k < 3; k++) list.push(["wood", bar([x0, FLOOR + 0.05 + k * 0.16, z0], [x1, FLOOR + 0.207 + k * 0.16, z1], 0.85)]);
  list.push(["wood", bar([x0 - 0.03, FLOOR + 0.53, z0 - 0.01], [x1 + 0.03, FLOOR + 0.585, z1 + 0.03], 1)], ["wood", bar([x0 + 0.03, FLOOR - 0.004, z0 + 0.03], [x1 - 0.03, FLOOR + 0.05, z1 - 0.03], 0.6)]);
  for (const x of [x0 + 0.2, x1 - 0.2]) list.push(["iron", bar([x - 0.025, FLOOR + 0.05, z1], [x + 0.025, FLOOR + 0.53, z1 + 0.012])], ["iron", bar([x - 0.025, FLOOR + 0.585, z0], [x + 0.025, FLOOR + 0.593, z1 + 0.036])]);
  list.push(["iron", bar([(x0 + x1) / 2 - 0.05, FLOOR + 0.38, z1], [(x0 + x1) / 2 + 0.05, FLOOR + 0.52, z1 + 0.014])]);
  // Split wood for the ovens, stacked against the wall between the chest and the door.
  for (let row = 0; row < 5; row++)
    for (let i = 0; i < 11 - (row % 2); i++) {
      const z = -1.56 + 0.115 * (i + (row % 2) * 0.5);
      const jut = 0.05 * hash3(i, row, 4);
      list.push(["wood", varied(rod(new Vector3(-2.7, FLOOR + 0.055 + row * 0.098, z), new Vector3(-2.3 + jut, FLOOR + 0.055 + row * 0.098, z), 0.056, 5), [row, i, 2], 0.28)]);
    }
  // Water: a tall tub and a pail.
  tub(list, [2.36, FLOOR, 2.42], 0.25, 0.28, 0.62);
  tub(list, [1.82, FLOOR, 2.56], 0.13, 0.16, 0.3);
  return list;
})();

const STAIR = { x: [2, 2.66], foot: -0.95, head: -2.62 } as const;

/** The steep stair to the loft, which stands by the back wall. The loft is only looked at. */
const stairs: List = (() => {
  const list: List = [];
  const rise = CEILING + 0.03 - FLOOR;
  const steps = 10;
  for (const x of STAIR.x) {
    const g = block([0.04, Math.hypot(rise, STAIR.foot - STAIR.head), 0.2], [0, 0, 0], [-Math.atan2(STAIR.foot - STAIR.head, rise), 0, 0]);
    list.push(["wood", tint(g.translate(x, FLOOR + rise / 2, (STAIR.foot + STAIR.head) / 2), 0.88)]);
  }
  for (let k = 1; k < steps; k++) {
    const y = FLOOR + (rise * k) / steps;
    const z = STAIR.foot + ((STAIR.head - STAIR.foot) * k) / steps;
    list.push(["wood", bar([STAIR.x[0], y - 0.035, z - 0.1], [STAIR.x[1], y, z + 0.1], 1.05)]);
  }
  return list;
})();

// Outside.

const base: List = (() => {
  const list: List = [];
  for (const z of [-SIDE, SIDE]) list.push(["granite", tint(box({ min: [-END - 0.1, 0, z - 0.1], max: [END + 0.1, BASE, z + 0.1] }), 0.3)]);
  for (const x of [-END, -MID, MID, END]) list.push(["granite", tint(box({ min: [x - 0.09, 0, -SIDE], max: [x + 0.09, BASE - 0.01, SIDE] }), 0.3)]);
  const add = (gs: BufferGeometry[]) => list.push(...gs.map((g): List[number] => ["granite", g]));
  add(stoneRow("x", SIDE, -END - 0.16, -1.25, BASE));
  add(stoneRow("x", SIDE, 1.25, END + 0.16, BASE));
  add(stoneRow("x", -SIDE, -END - 0.16, END + 0.16, BASE));
  for (const x of [-END, END]) add(stoneRow("z", x, -SIDE + 0.2, SIDE - 0.2, BASE));
  return list;
})();

const PORCH = { half: 1.3, front: 4.5, eave: 2.3, ridge: 2.9, reach: 1.58, over: 4.82 } as const;

const porchBase: List = (() => {
  const list: List = [];
  const { half, front } = PORCH;
  list.push(["granite", tint(box({ min: [-half + 0.1, 0, SIDE], max: [half - 0.1, FLOOR - 0.06, front - 0.1] }), 0.3)]);
  const rows = [...stoneRow("x", front - 0.1, -half, half, 0.42), ...stoneRow("z", -half + 0.1, SIDE + 0.2, front - 0.25, 0.42), ...stoneRow("z", half - 0.1, SIDE + 0.2, front - 0.25, 0.42)];
  list.push(...rows.map((g): List[number] => ["granite", g]));
  // Two broad stone steps.
  list.push(["granite", granite(block([1.5, 0.31, 0.4], [0, 0.155, front + 0.16]), 0.95, 0.2)], ["granite", granite(block([1.62, 0.155, 0.4], [0.02, 0.0775, front + 0.5]), 1.05, 0.6)]);
  const count = 12;
  for (let i = 0; i < count; i++) {
    const [a, b] = [-half + (2 * half * i) / count, -half + (2 * half * (i + 1)) / count];
    list.push(["boardsZ", bar([a + 0.004, FLOOR - 0.045, SIDE + 0.12], [b - 0.004, FLOOR - 0.004 * hash3(i, 1, 1), front + 0.03], 1.15, 0.16)]);
  }
  list.push(["boardsZ", tint(box({ min: [-half + 0.01, FLOOR - 0.06, SIDE + 0.1], max: [half - 0.01, FLOOR - 0.035, front] }), 0.3)]);
  return list;
})();

/** The porch's parapet of upright boards, open in front where the steps come up. */
const porchRail: List = (() => {
  const list: List = [];
  const { half, front } = PORCH;
  const [low, high] = [FLOOR - 0.1, FLOOR + 0.84];
  const upright = (x: number, z: number, wideX: number, wideZ: number) => list.push(["boards", bar([x - wideX / 2, low, z - wideZ / 2], [x + wideX / 2, high - 0.03 * hash3(x, z, 2), z + wideZ / 2], 1.05, 0.2)]);
  for (const s of [-1, 1] as const) {
    for (let i = 0; i < 9; i++) upright(s * (half - 0.015), SIDE + 0.24 + i * 0.137, 0.028, 0.13);
    for (let i = 0; i < 5; i++) upright(s * (0.72 + i * 0.128), front - 0.015, 0.121, 0.028);
    list.push(["boards", bar([s * (half - 0.09), high - 0.03, SIDE + 0.12], [s * (half + 0.02), high + 0.015, front + 0.02], 0.95)], ["boards", bar([s * 0.64, high - 0.032, front - 0.09], [s * (half - 0.09), high + 0.013, front + 0.02], 0.95)]);
  }
  return list;
})();

const POSTS: readonly (readonly [number, number])[] = [-1, 1].flatMap((s) => [[s * (PORCH.half - 0.08), SIDE + 0.2], [s * (PORCH.half - 0.08), PORCH.front - 0.08], [s * 0.66, PORCH.front - 0.08]] as const);

const porchFrame: List = (() => {
  const list: List = [];
  const { half, front, eave, ridge, over } = PORCH;
  for (const [x, z] of POSTS) list.push(["boards", bar([x - 0.05, FLOOR - 0.01, z - 0.05], [x + 0.05, eave, z + 0.05], 0.95)]);
  for (const s of [-1, 1]) list.push(["boardsZ", bar([s * (half - 0.14), eave - 0.02, SIDE + 0.1], [s * (half - 0.02), eave + 0.1, over - 0.06], 0.9)]);
  list.push(["boards", bar([-half + 0.02, eave - 0.03, front - 0.14], [half - 0.02, eave + 0.08, front - 0.02], 0.9)]);
  // The boarded gable over the way in.
  const pitch = (ridge - eave) / PORCH.reach;
  const count = 16;
  for (let i = 0; i < count; i++) {
    const [a, b] = [-half + 0.02 + ((2 * half - 0.04) * i) / count, -half + 0.02 + ((2 * half - 0.04) * (i + 1)) / count];
    const top = (x: number) => ridge - Math.abs(x) * pitch + 0.02;
    const z = front - 0.05 + 0.006 * (i % 2);
    const f: Point[] = [[a + 0.002, eave + 0.05, z], [b - 0.002, eave + 0.05, z], [b - 0.002, top(b), z], [a + 0.002, top(a), z]];
    list.push(["boards", tint(polygons([f, [...f].reverse()], 0.008), 0.9 + 0.3 * hash3(i, 4, 4))]);
  }
  return list;
})();

const backSteps: List = (() => {
  const list: List = [];
  for (const [y, z] of [[0.32, -SIDE - 0.36], [0.16, -SIDE - 0.72]] as const) {
    list.push(["planksX", bar([-0.72, y - 0.06, z - 0.17], [0.72, y, z + 0.17], 0.72)]);
    for (const x of [-0.55, 0.55]) list.push(["planksX", bar([x - 0.06, 0, z - 0.13], [x + 0.06, y - 0.06, z + 0.13], 0.5)]);
  }
  return list;
})();

const GABLES = [gable(-END), gable(END)];

/** The plate on each long wall, hewn to the roof's slope, that closes the gap between the top log and the roof. */
const plates: List = [-1, 1].map((s) => {
  const [low, near, far] = [wallTop(WALLS.backHall.wall, LOG) - 0.1, SIDE - 0.09, SIDE + 0.09];
  const at = (z: number) => roofHeightAt(ROOF, 0, z)! + INTO;
  const face = (x: number): Point[] => [[x, low, s * near], [x, low, s * far], [x, at(far), s * far], [x, at(near), s * near]];
  const [a, b] = [face(-END), face(END)];
  const faces = [[...a].reverse(), b, ...a.map((p, i): Point[] => [p, a[(i + 1) % 4]!, b[(i + 1) % 4]!, b[i]!])];
  return ["logsX", tint(polygons(s > 0 ? faces.map((f) => [...f].reverse()) : faces), 0.85)];
});

/** Both chimneys, over the ovens: whitewashed brick, with a wider band under the top. */
const chimneys: List = (() => {
  const list: List = [];
  const z = (FLUE.back + FLUE.front) / 2;
  for (const s of [-1, 1]) {
    const x = s * (MID + R + (FLUE.from + FLUE.to) / 2);
    const foot = roofHeightAt(ROOF, x, z - 0.27)! - 0.2;
    const at = (y0: number, y1: number, half: number, tone: number) => list.push(["whitewash", bar([x - half, y0, z - half], [x + half, y1, z + half], tone, 0.02)]);
    at(foot, 6.78, 0.26, 0.86);
    at(6.52, 6.6, 0.3, 0.9);
    at(6.78, 6.9, 0.32, 0.88);
    list.push(["whitewash", bar([x - 0.16, 6.9, z - 0.16], [x + 0.16, 6.905, z + 0.16], 0.08)]);
    // A collar of lime where it comes out of the roof.
    at(roofHeightAt(ROOF, x, z)! + 0.02, roofHeightAt(ROOF, x, z)! + 0.16, 0.31, 0.8);
  }
  return list;
})();

const ALL = ["west", "hall", "east"] as const;
const lampBox = ([x, z]: readonly [number, number]): PartBox => solidBox([x - 0.08, FLOOR + 0.76, z - 0.08], [x + 0.08, FLOOR + 1.2, z + 0.08]);
const furniture = (name: string, list: List, boxes: PartBox[]): BuildingPart => ({ name, draw: () => drawings(list), boxes });

export const houseTwoRooms: WalkIn = {
  id: "house_two_rooms",
  about: {
    name: "House with two heated rooms",
    follows:
      "A Seto farmhouse from Lõkova village, probably of 1877, now the Vanatalo house of the Estonian Open Air Museum: its log walls, its roof far out over the gables, its windows and its porch. Lõkova lies in Setomaa, in today's Pskov oblast. Its plan is that of another Seto house, drawn in 1903.",
    settings: ["village", "field"],
    references: [
      { title: "Setu farm, measured drawing of the street front, Estonian Open Air Museum", creator: "Maker not stated on the page", url: "https://evm.ee/ekspositsioon/louna-eesti/setu-talu", licence: "Licence: none stated", took: "the gable to the street: its width, its two windows with their heights and spacing, the hatch under the ridge, and the pitch of the roof. Also the heights of the wall and the ridge, and where the chimneys stand." },
      { title: "Vanatalo house, porch and front wall, 1979, EVM N 264:24, Estonian Open Air Museum", creator: "Vahur Lindunen", url: "https://www.muis.ee/museaalview/2919167", licence: "Licence: none stated", took: "the porch on fieldstones with its parapet of upright boards and its own small gabled roof, the windows of three small panes over three tall ones, and the round logs." },
      { title: "Vanatalo farm, cattle yard, 1979, EVM N 264:18, Estonian Open Air Museum", creator: "Vahur Lindunen", url: "https://www.muis.ee/museaalview/2918968", licence: "Licence: none stated", took: "the long crossed log ends at the corners, by turns from the one wall and the other." },
      { title: "Vanatalo house, gable and eaves, 1979, EVM N 263:62, Estonian Open Air Museum", creator: "Leon-Hannes Paiken", url: "https://www.muis.ee/museaalview/2917796", licence: "Licence: none stated", took: "how far the roof runs out over the gable, on bare round laths, and its bare edge." },
      { title: "Vanatalo house, verge and eaves from below, 1979, EVM N 263:63, Estonian Open Air Museum", creator: "Leon-Hannes Paiken", url: "https://www.muis.ee/museaalview/2917802", licence: "Licence: none stated", took: "for the shingle roof: laths and the undersides of the shingles seen from below, and the thin board along the verge." },
      { title: "Setu farm (Estonian Open Air Museum) 05, photograph, 2023", creator: "Nenea hartia", url: "https://commons.wikimedia.org/wiki/File:Setu_farm_(Estonian_Open_Air_Museum).05.jpg", licence: "CC BY-SA 4.0", took: "the outline of the whole house, the low stone base, the colours of logs and shingles, and the whitewashed chimneys." },
      { title: "Plan of a house with two heated rooms, 1903, ERM EJ 50:2, Estonian National Museum", creator: "Viktor Reier", url: "https://www.muis.ee/museaalview/606189", licence: "CC BY-NC 4.0", took: "the whole plan: the entrance room with a door at the front and one at the back, the stepped porch, and in each room the oven, the stove, the warm bench, the benches, the table, the icon corner and the windows. Also the chest, the shelves and the stair to the loft in the entrance room, and the beds, the cupboard and the loom of the second room." },
      { title: "Oven in Tsäältsüvä, drawing, 1903, ERM EJ 50:11, Estonian National Museum", creator: "Viktor Reier", url: "https://www.muis.ee/museaalview/607319", licence: "CC BY-NC 4.0", took: "the oven: a tall block with an edge round its top, a mouth with an iron door, a shallow niche over it, an arched space in its foot, and a low stove along its side." },
      { title: "Warm bench of a Seto oven, drawing, 1903, ERM EJ 50:12, Estonian National Museum", creator: "Viktor Reier", url: "https://www.muis.ee/museaalview/607328", licence: "CC BY-NC 4.0", took: "the warm bench: four niches, two boards along its edge, a stepped back, and the hatch near the floor." },
      { title: "Oven of the Vanatalo house, its walls taken down, 1979, EVM N 264:54, Estonian Open Air Museum", creator: "Juta Saron", url: "https://www.muis.ee/museaalview/2920639", licence: "Licence: none stated", took: "the tall niche with a pointed head and the soot door in the oven's side." },
      { title: "Woman at a Seto oven, Pankjavitsa, 1952, ERM Fk 1194:53, Estonian National Museum", creator: "Uudu Rips", url: "https://www.muis.ee/museaalview/715786", licence: "CC BY 4.0", took: "the oven's height against a grown woman, the height of its mouth, the flue to the ceiling, and the beams under the ceiling boards." },
      { title: "Seto room in the museum, 1932, ERM Pk 1:1/307, Estonian National Museum", creator: "Eduard Selleke", url: "https://www.muis.ee/museaalview/2160755", licence: "Public domain", took: "the pole that runs overhead from the oven to the wall." },
      { title: "A bare Seto room, 1953, ERM Fk 1194:150, Estonian National Museum", creator: "Uudu Rips", url: "https://www.muis.ee/museaalview/717477", licence: "CC BY 4.0", took: "the plain table, the bench on splayed legs, the bed of boards and the wide floorboards." },
      { title: "Bed, Kossolka, 1953, ERM Fk 1194:155, Estonian National Museum", creator: "Uudu Rips", url: "https://www.muis.ee/museaalview/717482", licence: "CC BY 4.0", took: "the ends of the beds, of three boards between two posts, and how the blanket hangs over the side." },
      { title: "Holy corner, Tepia, 1952, ERM Fk 1214:128, Estonian National Museum", creator: "Uudu Rips", url: "https://www.muis.ee/museaalview/713588", licence: "CC BY 4.0", took: "the shape of the cloth over the icons and down both walls, the table under it, and the bench under the window." },
      { title: "Setomaa architecture, booklet, pages 26 to 31", creator: "Ahto Raudoja, Seto Institute, 2014, with photographs by Uudu Rips, 1950s, and Ilmari Manninen, 1924", url: "https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf#page=26", licence: "Licence: none stated", took: "the size of the rooms, the four corners of the room and what each is for, the bed corner's curtain on a pole, and the dish corner with its shelves, barrel and tub." },
      { title: "Shingle roof of a cattle shed, Helme, 1962, EVM N 75:3, Estonian Open Air Museum", creator: "Gea Troska", url: "https://www.muis.ee/museaalview/2135688", licence: "Licence: none stated", took: "for the shingle roof: rows that lean by turns to the one side and the other, their uneven ends, and the board along the verge." },
      { title: "The same roof, its surface and ridge, 1962, EVM N 75:5, Estonian Open Air Museum", creator: "Gea Troska", url: "https://www.muis.ee/museaalview/2135692", licence: "Licence: none stated", took: "for the shingle roof: the top row that stands past the ridge." },
      { title: "Shingles going onto laths, exhibition in Tartu, 2008, ERM Fk 2922:11, Estonian National Museum", creator: "Merylin Suve", url: "https://www.muis.ee/museaalview/900594", licence: "CC BY 4.0", took: "for the shingle roof: how the rows overlap, and the straight edge at the eaves." },
      { title: "Shingle, in Katuseraamat, a handbook of roofs, pages 90 to 94", creator: "Ahto Raudoja, in a book compiled by Joosep Metslang", url: "https://media.voog.com/0000/0048/7241/files/katuseraamat_teabekogu.pdf#page=90", licence: "Licence: none stated", took: "for the shingle roof: pieces 10 to 12 cm wide, rows 19 cm apart, the lowest row 10 cm past its lath, and pieces cut to a point at a hip." },
    ],
    changed: [
      "The outside and the plan come from two houses, since no plan of the Lõkova house was found.",
      "The gable of the first heated room follows the measured drawing of the Lõkova house, with two windows. The other gable follows the plan of 1903, with one.",
      "The side door of the Lõkova house, with its small lean-to roof, is left out, since the plan of 1903 has none.",
      "The porch is 2.6 m wide, about 0.6 m wider than on the plan and 0.4 m deeper, so that a child can turn in it.",
      "The inner doorways are 0.95 m wide, about 0.25 m wider than on the plan, and 1.75 m high.",
      "The bed corner of the first room is closed by a curtain drawn aside, not by the boarded wall on the plan, so that the bed can be seen.",
      "The bed corner of the second room is open, and has one bed where the plan has two.",
      "The entrance room has a ceiling with a hatch over the stair, since the plan has a stair to the loft there. The booklet says that such a room mostly had no ceiling.",
      "The windows have no glass, so that daylight shows in them by day and none at night.",
      "The carved board at the top of the gable, the round marks on the oven, the scalloped bed ends and every pattern on cloth are left out.",
      "The icons are dark panels with a pale halo and no face.",
    ],
    guessed: [
      "How long the house is: the plan has no scale. The booklet gives 6 to 6.5 m for the wall of a Seto room. Its rooms are taken as 6 m by 6 m, and the entrance room as 5.8 m wide, which makes it 17.8 m long.",
      "The back of the house: its door is on the plan, but how it looks, and its two wooden steps, are not recorded.",
      "The height of the ceiling, 2.45 m.",
      "That daylight comes down through the loft's hatch into the entrance room, which has no window on the plan.",
      "Boards on the porch where the house is thatched.",
      "The oil lamps on the tables: a plain kind of their time, not taken from a picture.",
      "The lantern, the coat, the stacked wood and the water tubs in the entrance room.",
      "The oven's depth inside, and the shape of its flue.",
      "The colours of the bowls, the blankets and the curtain.",
    ],
    tooNew: "The shingle roof, which spread in Setomaa only after 1900: take thatch or plank. The iron-topped stove beside the oven, the chimneys and the oil lamps may be too new for 1875.",
  },
  coverings: ["shingle", "thatch", "plank"],
  front: 0,
  log: LOG,
  roof: ROOF,
  parts: [
    {
      // All that lies underfoot, which never hides.
      name: "base",
      draw: () => drawings([...base, ...floorBoards(-END, -MID), ...floorBoards(-MID, MID), ...floorBoards(MID, END), ...porchBase, ...backSteps]),
      boxes: [
        solidBox([-END - 0.15, 0, -SIDE - 0.15], [END + 0.15, BASE, SIDE + 0.15]),
        solidBox([-END, 0, -SIDE], [END, FLOOR, SIDE]),
        solidBox([-PORCH.half, 0, SIDE], [PORCH.half, FLOOR, PORCH.front]),
        ramp("z", [-0.75, 0.75], { at: PORCH.front + 0.86, y: 0 }, { at: PORCH.front - 0.03, y: FLOOR }),
        ramp("z", [-0.72, 0.72], { at: -SIDE - 1.05, y: 0 }, { at: -SIDE - 0.1, y: FLOOR }),
      ],
      hiddenFrom: [],
    },
    {
      name: "porch-rail",
      draw: () => drawings(porchRail),
      boxes: [-1, 1].flatMap((s) => [solidBox([s * (PORCH.half - 0.08), FLOOR, SIDE + R], [s * PORCH.half, FLOOR + 0.85, PORCH.front]), solidBox([s * 0.62, FLOOR, PORCH.front - 0.09], [s * PORCH.half, FLOOR + 0.85, PORCH.front])]),
    },
    {
      name: "porch-roof",
      draw: (covering) => {
        const { reach, eave, ridge, over } = PORCH;
        const back = SIDE + 0.25;
        // Too small for thatch: a thatched house has boards on its porch.
        const slope = COVERINGS[covering === "thatch" ? "plank" : covering].slope;
        return gather([
          ...drawings(porchFrame),
          ...slope([[reach, eave, over], [reach, eave, back], [0, ridge, back], [0, ridge, over]]),
          ...slope([[-reach, eave, back], [-reach, eave, over], [0, ridge, over], [0, ridge, back]]),
        ]);
      },
      boxes: [
        ...POSTS.map(([x, z]) => solidBox([x - 0.05, FLOOR, z - 0.05], [x + 0.05, PORCH.eave, z + 0.05])),
        solidBox([-PORCH.reach, PORCH.eave, SIDE + 0.3], [PORCH.reach, (PORCH.eave + PORCH.ridge) / 2, PORCH.over]),
        solidBox([-PORCH.reach / 2, (PORCH.eave + PORCH.ridge) / 2, SIDE + 0.3], [PORCH.reach / 2, PORCH.ridge + 0.1, PORCH.over]),
      ],
      hiddenFrom: ALL,
    },
    // The camera always stands on this side, so the whole front hides from every room.
    wallPart("wall-front", [WALLS.frontWest, WALLS.frontHall, WALLS.frontEast], clothInFront),
    wallPart("wall-back-west", [WALLS.backWest]),
    wallPart("wall-back-hall", [WALLS.backHall], backHallHung),
    wallPart("wall-back-east", [WALLS.backEast]),
    wallPart("wall-west", [WALLS.west], holyCorner),
    wallPart("wall-east", [WALLS.east], eastHung),
    wallPart("wall-inner-west", [WALLS.innerWest], innerWestHung),
    wallPart("wall-inner-east", [WALLS.innerEast], innerEastHung),
    ceilingPart("ceiling-west", -END, -MID, [-0.3, 1.5]),
    ceilingPart("ceiling-hall", -MID, MID, [0.6], { x: [1.92, 2.75], z: [-2.8, -1.55] }),
    ceilingPart("ceiling-east", MID, END, [-0.3, 1.5]),
    {
      // The roof with the gables and the chimneys: all that is over the ceilings hides together.
      name: "roof",
      pieces: { roof: ROOF, walls: GABLES.map((g) => g.wall) },
      draw: () => drawings([...GABLES.flatMap((g) => g.list), ...plates, ...chimneys]),
      boxes: [...roofBoxes(ROOF), ...GABLES.flatMap((g) => g.boxes), ...[-1, 1].map((s) => solidBox([s * 4.12, 5, -1.58], [s * 4.72, 6.9, -0.98]))],
      solid: false,
      hiddenFrom: ALL,
    },
    ovenPart("oven-west", -1),
    ovenPart("oven-east", 1),
    furniture("things-west", [...westTable, ...westBed, ...dishCorner], [
      lampBox(WEST_LAMP),
      solidBox([-8.12, FLOOR, 1.5], [-6.5, FLOOR + 0.76, 2.3]),
      solidBox([-8.76, FLOOR, 2.44], [-5.3, FLOOR + 0.46, 2.86]),
      solidBox([-8.76, FLOOR, -0.45], [-8.38, FLOOR + 0.46, 2.44]),
      solidBox([-7.95, FLOOR, 1.02], [-6.65, FLOOR + 0.45, 1.3]),
      solidBox([-8.76, FLOOR, -2.86], [-6.8, FLOOR + 0.58, -1.86]), solidBox([-8.76, FLOOR, -0.74], [-8.02, FLOOR + 1.86, -0.62]),
      solidBox([-5, FLOOR, 2.42], [-3.88, FLOOR + 0.74, 2.86]), solidBox([-3.65, FLOOR, 2.27], [-3.04, FLOOR + 0.72, 2.86]), solidBox([-3.6, FLOOR, 1.7], [-3.04, FLOOR + 0.36, 2.14]),
    ]),
    furniture("things-east", [...eastTable, ...eastBed], [
      lampBox(EAST_LAMP),
      solidBox([5.5, FLOOR, 1.62], [6.95, FLOOR + 0.76, 2.3]),
      solidBox([4.5, FLOOR, 2.44], [8.76, FLOOR + 0.46, 2.86]),
      solidBox([5.55, FLOOR, 1.12], [6.9, FLOOR + 0.45, 1.4]),
      solidBox([MID + R, FLOOR, 1.72], [MID + R + 0.46, FLOOR + 1.78, 2.73]),
      solidBox([6.84, FLOOR, -2.86], [8.76, FLOOR + 0.58, -1.88]),
    ]),
    furniture("loom", loom, [solidBox([7.5, FLOOR, -0.64], [8.62, FLOOR + 1.44, 0.44]), solidBox([7.14, FLOOR, -0.5], [7.5, FLOOR + 0.5, 0.3])]),
    furniture("hall-things", hallThings, [solidBox([-2.76, FLOOR, -2.86], [-1.27, FLOOR + 0.59, -2.14]), solidBox([-2.76, FLOOR, -1.62], [-2.26, FLOOR + 0.52, -0.3]), solidBox([2.08, FLOOR, 2.14], [2.76, FLOOR + 0.62, 2.86]), solidBox([1.66, FLOOR, 2.4], [2.08, FLOOR + 0.3, 2.86])]),
    furniture("stair", stairs, [
      solidBox([1.96, FLOOR, -1.45], [2.76, FLOOR + 0.75, -0.85]),
      solidBox([1.96, FLOOR, -2.05], [2.76, FLOOR + 1.6, -1.45]),
      solidBox([1.96, FLOOR, -2.86], [2.76, CEILING, -2.05]),
    ]),
  ],
  rooms: [
    { name: "west", area: { x: [-END, -MID], z: [-SIDE, SIDE] }, floor: FLOOR, ceiling: CEILING },
    { name: "hall", area: { x: [-MID, MID], z: [-SIDE, SIDE] }, floor: FLOOR, ceiling: CEILING },
    { name: "east", area: { x: [MID, END], z: [-SIDE, SIDE] }, floor: FLOOR, ceiling: CEILING },
  ],
  doorways: [
    { name: "entrance", panel: panelOf(ENTRANCE), into: "hall", porch: { x: [-PORCH.half, PORCH.half], z: [SIDE, PORCH.front] }, door: { straps: [0.16, 0.8], colour: "#7a6a52" } },
    { name: "back", panel: panelOf(BACK), into: "hall", door: { straps: [0.16, 0.8], colour: "#6c6253" } },
    { name: "west-door", panel: panelOf(INTO_WEST), into: "west", from: "hall", door: { colour: "#8a7354", board: 0.24 } },
    { name: "east-door", panel: panelOf(INTO_EAST), into: "east", from: "hall", door: { colour: "#8a7354", board: 0.24 } },
  ],
  lights: [
    { name: "window-gable-west", room: "west", at: [-7.9, 1.95, 0], colour: "#dfe6ee", strength: 6, reach: 7, window: true },
    { name: "window-front-west", room: "west", at: [-5.7, 2, 2], colour: "#dfe6ee", strength: 6.5, reach: 7, window: true },
    { name: "oven-west", room: "west", at: [-(MID + R + MOUTH.mid), FLOOR + 1.25, 0.15], colour: "#ff9a52", strength: 9, reach: 11 },
    { name: "lamp-west", room: "west", at: [WEST_LAMP[0], FLOOR + 2, WEST_LAMP[1] - 0.5], colour: "#ffc07a", strength: 8, reach: 11 },
    { name: "window-gable-east", room: "east", at: [7.9, 1.95, 0.9], colour: "#dfe6ee", strength: 5.5, reach: 7, window: true },
    { name: "window-front-east", room: "east", at: [5.7, 2, 2], colour: "#dfe6ee", strength: 6.5, reach: 7, window: true },
    { name: "oven-east", room: "east", at: [MID + R + MOUTH.mid, FLOOR + 1.25, 0.15], colour: "#ff9a52", strength: 9, reach: 11 },
    { name: "lamp-east", room: "east", at: [EAST_LAMP[0], FLOOR + 2, EAST_LAMP[1] - 0.5], colour: "#ffc07a", strength: 8, reach: 11 },
    { name: "front-door", room: "hall", at: [0, 1.9, 2.1], colour: "#dfe6ee", strength: 5.5, reach: 7, window: true, doorway: "entrance" },
    { name: "back-door", room: "hall", at: [0, 1.9, -2.1], colour: "#dfe6ee", strength: 5, reach: 6, window: true, doorway: "back" },
    { name: "loft-hatch", room: "hall", at: [1.7, CEILING - 0.15, -0.9], colour: "#d5dade", strength: 5, reach: 7, window: true },
    { name: "lantern", room: "hall", at: [LANTERN[0] - 0.1, LANTERN[1] + 0.2, LANTERN[2] + 0.75], colour: "#ffc07a", strength: 5.5, reach: 7 },
  ],
};

function panelOf({ frame: _, ...panel }: Doorway): Panel {
  return panel;
}

/** Drawings merged by surface. */
function gather(list: readonly Drawing[]): Drawing[] {
  return drawings(list.map((d) => [d.surface, d.geometry]));
}
