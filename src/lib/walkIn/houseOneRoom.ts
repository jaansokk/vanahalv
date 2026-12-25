// The house with one heated room: a small, low log house under thatch, with no chimney, no porch and
// three small windows. The way in is through a cold room, which stores things and has the ladder to
// the loft. Behind it lies the one room with an oven, where the smoke goes out by the door.
//
// It follows one house, the Taarka Kivisaare farm in Vilo, drawn and photographed in 1924. Shapes
// only: no photograph or drawing is copied. No ornament on cloth or wood, and the icons are a dark
// panel with a pale halo and no face. Pending an expert's review, like every heritage asset: never
// for villains.
//
// The frame: the entrance looks to +z. The heated room lies to the west, the cold one to the east.

import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, OctahedronGeometry, Path, Shape, TorusGeometry, Vector2, Vector3 } from "three";
import { roofHeightAt, roofOver, wallLogs, wallTop, type Axis, type LogStyle, type Panel, type Point, type Roof, type Wall } from "../buildings";
import { hash3 } from "../random";
import { roofBoxes, type BuildingPart, type PartBox, type WalkIn } from "./building";
import { bar, bowl, cloth, drawings, extruded, granite, icon, inWall, jug, pierced, solidBox, stone, tub, turned, type Hole, type List } from "./house";
import { block, box, polygons, rod, tint, varied } from "./shapes";
import type { SurfaceName } from "./surfaces";

// Measures, in metres, from the plan and the section of 1924.

/** The heated room's logs, and the thinner ones of the cold room. */
const LOG: LogStyle = { diameter: 0.3, rise: 0.26, overhang: 0.25 };
const THIN: LogStyle = { diameter: 0.22, rise: 0.2, overhang: 0.22 };
const R = LOG.diameter / 2;
/** The axes of the walls. */
const WEST = -5;
const MID = -0.13;
const EAST = 5;
const SIDE = 2.6;
/** Where the cold room's long walls begin, at an upright post. */
const POST = 0.38;
const BASE = 0.1;
const FLOOR = 0.5;
const COLD = 0.28;
const CEILING = 2.7;
/** The heated room's inside. */
const IN = { x0: WEST + R, x1: MID - R, z0: -SIDE + R, z1: SIDE - R } as const;

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const chance = (i: number, k = 0, seed = 0) => hash3(i * 1.31 + 0.5, k * 2.17 + 0.3, seed + i * 0.77);
const smooth = (t: number) => Math.min(1, Math.max(0, t)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, t)));
const put = (list: List, surface: SurfaceName, gs: readonly BufferGeometry[]) => list.push(...gs.map((g): List[number] => [surface, g]));
/** A round pole, a little thinner at its far end and a little lighter or darker than the next. */
const pole = (a: Vector3, b: Vector3, r: number, tone = 1, segments = 7) => tint(rod(a, b, r, segments, r * 0.92), tone * (0.88 + 0.24 * hash3(a.x + b.y, a.y + b.z, a.z + b.x)));

// The walls.

interface Doorway extends Panel {
  frame: number;
  /** How high the gap in the logs reaches over it. */
  head: number;
}

interface Window extends Panel {
  /** The gap in the logs, from the top of the one below to the foot of the one above. */
  gap: [number, number];
  /** Its panes across and up, or none for a slit with no sash. */
  panes?: [number, number];
}

interface LogWall {
  wall: Wall;
  log: LogStyle;
  /** How dark the smoke has made each face: the one that looks down its axis's cross direction, and the one that looks up it. */
  smoke: [number, number];
  doors: Doorway[];
  windows: Window[];
}

const JAMB = 0.07;

function logWall(axis: Axis, at: number, from: number, to: number, log: LogStyle, courses: number, ends: [boolean, boolean], smoke: [number, number], doors: Doorway[] = [], windows: Window[] = []): LogWall {
  const openings = [
    ...doors.map((d) => ({ from: d.from - d.frame, to: d.to + d.frame, bottom: d.bottom - 0.14, top: d.head })),
    ...windows.map((w) => ({ from: w.from - JAMB, to: w.to + JAMB, bottom: w.gap[0], top: w.gap[1] })),
  ];
  return { wall: { axis, at, from, to, base: BASE, courses, offset: axis === "x" ? 0 : 0.5, ends, openings }, log, smoke, doors, windows };
}

const ENTRANCE: Doorway = { axis: "x", at: SIDE, facing: 1, from: 2.26, to: 3.78, bottom: COLD, top: 2.16, frame: 0.09, head: 2.3 };
const INNER: Doorway = { axis: "z", at: MID, facing: 1, from: 0.2, to: 1.12, bottom: FLOOR, top: 2.2, frame: 0.09, head: 2.31 };

const GABLE_WINDOW: Window = { axis: "z", at: WEST, facing: -1, from: 0.43, to: 1.12, bottom: 1.38, top: 2.24, gap: [1.31, 2.31], panes: [2, 3] };
const FRONT_WINDOW: Window = { axis: "x", at: SIDE, facing: 1, from: -3.72, to: -3.1, bottom: 1.27, top: 2.09, gap: [1.18, 2.18], panes: [2, 2] };
/** The low window to the dish corner, a plain hole with one bar, and the slit over the bed. */
const LOW_WINDOW: Window = { axis: "x", at: SIDE, facing: 1, from: -1.73, to: -1.38, bottom: 1.33, top: 1.61, gap: [1.18, 1.66], panes: [1, 1] };
const SLIT: Window = { axis: "x", at: -SIDE, facing: -1, from: -2.72, to: -2.38, bottom: 1.71, top: 1.9, gap: [1.7, 1.92] };

const SMOKY = 0.62;
const DUSTY = 0.22;
const WALLS = {
  frontHeated: logWall("x", SIDE, WEST, MID, LOG, 11, [true, true], [SMOKY, 0], [], [FRONT_WINDOW, LOW_WINDOW]),
  backHeated: logWall("x", -SIDE, WEST, MID, LOG, 11, [true, true], [0, SMOKY], [], [SLIT]),
  west: logWall("z", WEST, -SIDE, SIDE, LOG, 10, [true, true], [0, SMOKY], [], [GABLE_WINDOW]),
  inner: logWall("z", MID, -SIDE, SIDE, LOG, 10, [true, true], [SMOKY, DUSTY], [INNER]),
  frontCold: logWall("x", SIDE, POST, EAST, THIN, 14, [false, true], [DUSTY, 0], [ENTRANCE]),
  backCold: logWall("x", -SIDE, POST, EAST, THIN, 14, [false, true], [0, DUSTY]),
  east: logWall("z", EAST, -SIDE, SIDE, THIN, 13, [true, true], [DUSTY, 0]),
} as const;

/** The roof: a gable of logs over the heated room's end, and a hip over the cold one's. */
const ROOF: Roof = (() => {
  const heated = [WALLS.frontHeated, WALLS.backHeated, WALLS.west, WALLS.inner].map((w) => w.wall);
  const r = roofOver(heated, LOG, { overhang: 0.85, pitch: 0.78, gablet: 1, thatch: 0.24 });
  return { ...r, cx: 0, length: EAST - WEST + 2 * 1.07, gablet: 0, gabled: -1 };
})();
const under = (x: number, z: number) => roofHeightAt(ROOF, x, z) ?? ROOF.eave;

/**
 * A wall's logs. Each has a tone of its own, pale cut ends, and is darkened by smoke on the side of a
 * room, more the higher it lies.
 */
function timber({ wall, log, smoke }: LogWall): List {
  const r = log.diameter / 2;
  return wallLogs(wall, log).map((l): List[number] => {
    const own = hash3(l.at, l.y, l.from);
    const thick = r * (1 + 0.07 * own);
    const g = l.axis === "x" ? rod(V(l.from, l.y, l.at), V(l.to, l.y, l.at), thick, 10) : rod(V(l.at, l.y, l.from), V(l.at, l.y, l.to), thick, 10);
    const n = g.getAttribute("normal");
    const tone = 0.82 + 0.3 * hash3(l.y, l.at, l.from + 3);
    const high = 0.3 + 0.7 * smooth((l.y - 0.9) / 1.3);
    const list = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) {
      const [along, across] = l.axis === "x" ? [n.getX(i), n.getZ(i)] : [n.getZ(i), n.getX(i)];
      const dark = across < -0.1 ? smoke[0] : across > 0.1 ? smoke[1] : 0;
      const k = Math.abs(along) > 0.9 ? 1.05 + 0.35 * own : tone * (1 - dark * high);
      // Soot takes the green and grey out of old wood.
      const warm = Math.abs(along) > 0.9 ? 0 : dark * high * 0.12;
      list.set([k * (1 + warm), k, k * (1 - warm)], i * 3);
    }
    g.setAttribute("color", new Float32BufferAttribute(list, 3));
    return [l.axis === "x" ? "logsX" : "logsZ", g];
  });
}

/** A window's plain frame, let into the logs, and its sash. Its panes are left open. */
function windowFrame(w: Window, half: number): List {
  const list: List = [];
  const part = (along: [number, number], y: [number, number], across: [number, number], tone: number) => list.push(["boards", inWall(w.axis, w.at, w.facing, along, y, across, tone)]);
  const [a, b, bottom, top] = [w.from, w.to, w.bottom, w.top];
  const deep: [number, number] = [-half - 0.01, half + 0.02];
  part([a - JAMB - 0.02, b + JAMB + 0.02], [w.gap[0] - 0.03, bottom], [deep[0] - 0.02, deep[1] + 0.03], 0.8);
  part([a - JAMB - 0.02, b + JAMB + 0.02], [top, w.gap[1] + 0.03], deep, 0.72);
  for (const [p, q] of [[a - JAMB - 0.02, a], [b, b + JAMB + 0.02]] as const) part([p, q], [bottom, top], deep, 0.76);
  if (!w.panes) return list;
  const sash: [number, number] = [0.03, 0.065];
  for (const [p, q] of [[a, a + 0.035], [b - 0.035, b]] as const) part([p, q], [bottom, top], sash, 0.9);
  for (const [p, q] of [[bottom, bottom + 0.04], [top - 0.035, top]] as const) part([a + 0.035, b - 0.035], [p, q], sash, 0.9);
  const [across, up] = w.panes;
  for (let k = 1; k < across; k++) part([a + ((b - a) * k) / across - 0.012, a + ((b - a) * k) / across + 0.012], [bottom + 0.04, top - 0.035], [0.034, 0.06], 0.95);
  for (let k = 1; k < up; k++) part([a + 0.035, b - 0.035], [bottom + ((top - bottom) * k) / up - 0.011, bottom + ((top - bottom) * k) / up + 0.011], [0.037, 0.057], 0.95);
  return list;
}

/** A doorway's posts, its lintel, and the hewn log that is its threshold. */
function doorFrame(d: Doorway, half: number): List {
  const deep: [number, number] = [-half - 0.02, half + 0.02];
  const part = (along: [number, number], y: [number, number], across: [number, number], tone: number): List[number] => ["boards", inWall(d.axis, d.at, d.facing, along, y, across, tone)];
  return [
    part([d.from - d.frame - 0.02, d.from], [d.bottom - 0.12, d.head + 0.02], deep, 0.95),
    part([d.to, d.to + d.frame + 0.02], [d.bottom - 0.12, d.head + 0.02], deep, 0.9),
    part([d.from, d.to], [d.top, d.head + 0.03], [deep[0] + 0.005, deep[1] - 0.005], 0.85),
    part([d.from, d.to], [0.06, d.bottom + 0.008], [deep[0] - 0.01, deep[1] + 0.01], 0.95),
  ];
}

/** A wall's boxes from the ground up: with a gap at each doorway in it. */
function wallBoxes({ wall, log, doors }: LogWall): PartBox[] {
  const top = wallTop(wall, log);
  const r = log.diameter / 2;
  const list: PartBox[] = [];
  const add = (a: number, b: number, y0: number, y1: number) => list.push(wall.axis === "x" ? solidBox([a, y0, wall.at - r], [b, y1, wall.at + r]) : solidBox([wall.at - r, y0, a], [wall.at + r, y1, b]));
  let from = wall.from;
  for (const d of doors) {
    add(from, d.from, 0, top);
    add(d.from, d.to, 0, d.bottom);
    add(d.from, d.to, d.top, top);
    from = d.to;
  }
  add(from, wall.to, 0, top);
  return list;
}

/** One wall as a part, with its frames and whatever hangs on it. Its logs are drawn here, so its piece has none, and says only where it stands. */
function wallPart(name: string, w: LogWall, hung: List = [], boxes: PartBox[] = []): BuildingPart {
  const half = w.log.diameter / 2;
  const list = (): List => {
    const { axis, at, from, to } = w.wall;
    // The walls across the house begin half a log higher, on a sill that fills the gap.
    const sill: List = axis === "z" ? [["logsZ", bar([at - 0.1, 0.1, from], [at + 0.1, 0.34, to], 0.7)]] : [];
    return [...timber(w), ...sill, ...w.windows.flatMap((x) => windowFrame(x, half)), ...w.doors.flatMap((d) => doorFrame(d, half)), ...hung];
  };
  return { name, pieces: { walls: [{ ...w.wall, courses: 0 }] }, draw: () => drawings(list()), boxes: [...wallBoxes(w), ...boxes] };
}

/** The post that the cold room's long wall ends at, beside the heated room's log ends, and the strip that closes the gap between them. */
function post(side: 1 | -1): { list: List; box: PartBox } {
  const z = side * SIDE;
  const top = wallTop(WALLS.frontCold.wall, THIN) + 0.06;
  return {
    list: [
      ["boards", pole(V(POST, 0, z), V(POST, top, z), 0.17, 0.95, 12)],
      ["boards", bar([MID + 0.1, 0.05, z - 0.07], [POST - 0.1, top, z + 0.07], 0.55)],
    ],
    box: solidBox([MID, 0, z - 0.16], [POST + 0.17, top, z + 0.16]),
  };
}

// Over the walls.

/** How far what closes the loft reaches up between the laths, so that no light comes in over it. */
const INTO = 0.045;

/** Boards from a wall's top log up to the roof, as high at every point as the roof is there. */
function closed(axis: Axis, at: number, from: number, to: number, low: number, tone: number): BufferGeometry {
  const steps = Math.round((to - from) / 0.2);
  const faces: Point[][] = [];
  for (const side of [1, -1] as const) {
    const c = at + side * 0.05;
    const spot = (s: number, y: number): Point => (axis === "x" ? [s, y, c] : [c, y, s]);
    const top = (s: number) => (axis === "x" ? under(s, c) : under(c, s)) + INTO;
    for (let i = 0; i < steps; i++) {
      const [a, b] = [from + ((to - from) * i) / steps, from + ((to - from) * (i + 1)) / steps];
      const face = [spot(a, low), spot(b, low), spot(b, top(b)), spot(a, top(a))];
      faces.push((axis === "x") === (side > 0) ? face : face.reverse());
    }
  }
  return tint(polygons(faces), tone);
}

const gableWall = (at: number, openings: Wall["openings"] = []): Wall => ({ axis: "z", at, from: -SIDE, to: SIDE, base: BASE + 10 * LOG.rise, courses: 0, offset: 0.5, ends: [false, false], gable: true, openings });
/** The way into the loft over the heated room, from the ladder in the cold one. */
const LOFT = { from: -1.05, to: -0.35, bottom: 2.95, top: 3.95 } as const;
const GABLES = [gableWall(WEST), gableWall(MID, [LOFT])];

const overWalls = (): List => {
  const list: List = [];
  const heated = wallTop(WALLS.frontHeated.wall, LOG) - 0.1;
  const cold = wallTop(WALLS.frontCold.wall, THIN) - 0.08;
  for (const z of [-SIDE, SIDE]) {
    list.push(["boards", closed("x", z, WEST, POST, heated, 0.6)], ["boards", closed("x", z, POST, EAST, cold, 0.6)]);
    list.push(["logsX", pole(V(POST - 0.1, 3.0, z), V(EAST - 0.02, 3.0, z), 0.09, 0.95, 9)]);
  }
  list.push(["boards", closed("z", WEST, -SIDE, SIDE, 2.8, 0.55)], ["boards", closed("z", EAST, -SIDE, SIDE, 2.72, 0.6)]);
  list.push(["logsZ", pole(V(EAST, 2.91, -SIDE + 0.02), V(EAST, 2.91, SIDE - 0.02), 0.105, 0.95, 9)], ["logsZ", pole(V(EAST, 3.09, -SIDE + 0.25), V(EAST, 3.09, SIDE - 0.25), 0.09, 1, 9)]);
  // The poles that carry the roof run out over the gable, one close to the next.
  const count = 10;
  const pitch = (ROOF.ridge - ROOF.eave) / (ROOF.depth / 2);
  const lean = Math.hypot(1, pitch);
  for (const side of [-1, 1])
    for (let i = 0; i < count; i++) {
      const z = side * (0.12 + ((ROOF.depth / 2 - 0.24) * i) / (count - 1));
      const r = 0.05 + 0.02 * chance(i, side, 4);
      const y = under(WEST, z) - (r + 0.075) * lean;
      // Outside the walls they lie on the log ends, as long as the eaves.
      const end = Math.abs(z) < SIDE + 0.1 ? WEST + 0.3 : ROOF.cx + ROOF.length / 2 - (ROOF.depth / 2 - Math.abs(z)) - 0.15;
      list.push(["logsX", pole(V(WEST - 1.12 - 0.24 * chance(i, side, 7), y, z), V(end, y, z), r, 0.9, 8)]);
    }
  return list;
};

/** A pole that holds the thatch down along the gable's edge. */
const vergePoles = (): List => {
  const pitch = (ROOF.ridge - ROOF.eave) / (ROOF.depth / 2);
  const lift = 0.35 * Math.hypot(1, pitch);
  return [-1, 1].map((s) => ["logsZ", pole(V(WEST - 0.82, ROOF.eave + lift + 0.08 * pitch, s * (ROOF.depth / 2 - 0.08)), V(WEST - 0.86, ROOF.ridge + lift - 0.1 * pitch, s * 0.1), 0.045, 0.95)]);
};

// Floors and the ceiling.

/** The hatch over the pit under the floor, shut. */
const HATCH = { x: [-3.42, -2.51], z: [-1.42, -0.52] } as const;

/** Wide boards split from logs, along x, with a hatch of three boards in them. */
const heatedFloor = (): List => {
  const list: List = [["planksX", tint(box({ min: [WEST, 0, -SIDE + 0.03], max: [MID, FLOOR - 0.035, SIDE - 0.03] }), 0.22)]];
  const plank = (x0: number, x1: number, z0: number, z1: number, i: number, tone = 0.8) => list.push(["planksX", bar([x0 + 0.003, FLOOR - 0.045, z0 + 0.004], [x1 - 0.003, FLOOR - 0.007 * hash3(i, x0, 4), z1 - 0.004], tone, 0.17)]);
  // The boards' edges, the hatch's own among them.
  const edges = [IN.z0 - 0.04, -2.12, -1.78, HATCH.z[0], -1.12, -0.83, HATCH.z[1], -0.18, 0.2, 0.52, 0.88, 1.2, 1.55, 1.87, 2.17, IN.z1 + 0.04];
  const [x0, x1] = [IN.x0 - 0.04, IN.x1 + 0.04];
  for (let i = 0; i + 1 < edges.length; i++) {
    const [z0, z1] = [edges[i]!, edges[i + 1]!];
    if (z0 >= HATCH.z[0] && z1 <= HATCH.z[1]) {
      plank(x0, HATCH.x[0] - 0.008, z0, z1, i);
      plank(HATCH.x[1] + 0.008, x1, z0, z1, i + 40);
      continue;
    }
    const joint = x0 + (x1 - x0) * (0.25 + 0.5 * chance(i, 1, 3));
    plank(x0, joint, z0, z1, i);
    plank(joint, x1, z0, z1, i + 20);
  }
  // The hatch lies the other way, on two battens, with a hole to lift it by.
  const [hx0, hx1] = HATCH.x;
  for (let k = 0; k < 3; k++) list.push(["planksZ", bar([hx0 + ((hx1 - hx0) * k) / 3 + 0.005, FLOOR - 0.045, HATCH.z[0] + 0.012], [hx0 + ((hx1 - hx0) * (k + 1)) / 3 - 0.005, FLOOR + 0.006, HATCH.z[1] - 0.012], 0.98, 0.1)]);
  for (const z of [HATCH.z[0] + 0.16, HATCH.z[1] - 0.2]) list.push(["planksX", bar([hx0 + 0.05, FLOOR + 0.006, z], [hx1 - 0.05, FLOOR + 0.03, z + 0.085], 0.88)]);
  list.push(["soot", rod(V((hx0 + hx1) / 2, FLOOR - 0.01, HATCH.z[1] - 0.3), V((hx0 + hx1) / 2, FLOOR + 0.009, HATCH.z[1] - 0.3), 0.03, 10)]);
  return list;
};

/** Stamped earth, a little uneven, with a broad board for a step up to the inner door. */
const STEP = { x: [MID + R, MID + R + 0.42], z: [0.08, 1.24], top: 0.39 } as const;
const coldFloor = (): List => {
  const [x0, x1, z0, z1] = [MID + 0.1, EAST - 0.05, -SIDE + 0.05, SIDE - 0.05];
  const [nx, nz] = [20, 20];
  const at = (i: number, j: number): Vector3 => {
    const [x, z] = [x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * j) / nz];
    return V(x, COLD - 0.016 * hash3(i, j, 5), z);
  };
  const pos: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= nz; j++) {
      const p = at(i, j);
      pos.push(p.x, p.y, p.z);
      // Paler where it is trodden, from the front door to the inner one.
      const worn = Math.exp(-(((p.z - 0.65 - Math.max(0, p.x - 0.8) * 0.75) / 0.75) ** 2)) * (p.x < 3.9 ? 1 : 0.4);
      const k = 0.78 + 0.2 * worn + 0.12 * hash3(i, j, 8);
      col.push(k, k, k);
      if (i < nx && j < nz) {
        const n = i * (nz + 1) + j;
        index.push(n, n + 1, n + nz + 2, n, n + nz + 2, n + nz + 1);
      }
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const list: List = [["earth", g], ["earth", tint(box({ min: [x0, 0, z0], max: [x1, COLD - 0.02, z1] }), 0.5)]];
  // The step: a thick split board on two blocks.
  list.push(["planksZ", bar([STEP.x[0] + 0.01, STEP.top - 0.06, STEP.z[0]], [STEP.x[1], STEP.top, STEP.z[1]], 0.85)]);
  for (const z of [STEP.z[0] + 0.12, STEP.z[1] - 0.3]) list.push(["planksZ", bar([STEP.x[0] + 0.04, COLD - 0.03, z], [STEP.x[1] - 0.06, STEP.top - 0.06, z + 0.18], 0.6)]);
  return list;
};

/** Round poles side by side, black with smoke, on one thick beam, with earth over them. */
const BEAM = -2.65;
const ceiling = (): List => {
  const list: List = [["logsZ", tint(rod(V(BEAM, CEILING - 0.09, IN.z0 - 0.05), V(BEAM, CEILING - 0.09, IN.z1 + 0.05), 0.11, 10), 0.5)]];
  const count = 44;
  for (let i = 0; i < count; i++) {
    const z = IN.z0 - 0.02 + ((IN.z1 - IN.z0 + 0.04) * (i + 0.5)) / count;
    const r = 0.056 + 0.006 * chance(i, 2, 1);
    const joint = BEAM + 0.1 * (chance(i, 3, 1) - 0.5);
    for (const [a, b] of [[IN.x0 - 0.05, joint], [joint, IN.x1 + 0.05]] as const) list.push(["logsX", tint(rod(V(a, CEILING + 0.058, z), V(b, CEILING + 0.058, z), r, 6), 0.4 + 0.2 * chance(i, a, 2))]);
  }
  // The hewn plank from the corner post to the front wall. It hides with the ceiling, since it would cross the view of the room's middle.
  list.push(["logsZ", tint(box({ min: [-2.11, F(2.012), CORNER.z[0] + 0.04], max: [-1.93, F(2.07), IN.z1 + 0.03] }), 0.55)]);
  list.push(["earth", bar([WEST + 0.1, CEILING + 0.1, -SIDE + 0.1], [MID - 0.1, CEILING + 0.17, SIDE - 0.1], 0.5)]);
  return list;
};

// The oven, in the corner by the door: a clay hood over an open hearth, with the oven behind it.
// Heights are over the floor.

const OVEN = { x0: -1.93, x1: -0.3, back: IN.z0 + 0.01, face: -0.7, hood: -1.22, high: 1.44, hearth: 0.61 } as const;
const MOUTH: Hole = { mid: OVEN.x0 + 0.68, y: OVEN.hearth, wide: 0.5, high: 0.44, head: "round" };
const F = (h: number) => FLOOR + h;

/** A slab that stands across x from `x0` to `x1`, its outline as places along z and heights. */
const across = (x0: number, x1: number, shape: Shape) => extruded(shape, x1 - x0).rotateY(-Math.PI / 2).translate(x1, 0, 0);
const outline = (points: readonly (readonly [number, number])[]) => new Shape(points.map(([a, y]) => new Vector2(a, F(y))));

const oven = (): List => {
  const list: List = [];
  const { x0, x1, back, face, hood, high, hearth } = OVEN;
  const clay = (g: BufferGeometry, tone = 1.2) => list.push(["earth", tint(g, tone)]);
  const lump = (a: Point, b: Point, tone = 1.2) => list.push(["earth", bar([a[0], F(a[1]), a[2]], [b[0], F(b[1]), b[2]], tone, 0.02)]);
  const soot = (a: Point, b: Point) => list.push(["soot", bar([a[0], F(a[1]), a[2]], [b[0], F(b[1]), b[2]])]);

  // The front, with its wide worn opening, and the hollow under the hearth with its toothed edge.
  const front = outline([[x0, 0], [x1, 0], [x1, 1.72], [x1 - 0.05, 1.76], [x1 - 0.15, 1.79], [x1 - 0.17, 1.9], [x0 + 0.3, 1.9], [x0 + 0.22, 1.83], [x0 + 0.13, 1.77], [x0, 1.76]]);
  const opening = new Path();
  const [ox0, ox1] = [x0 + 0.09, x1 - 0.29];
  opening.moveTo(ox0, F(hearth));
  opening.lineTo(ox0 - 0.01, F(1.1));
  opening.lineTo(ox0 + 0.02, F(1.54));
  opening.bezierCurveTo(ox0 + 0.35, F(1.72), ox0 + 0.85, F(1.81), ox1 - 0.02, F(1.52));
  for (const [dx, y] of [[0.015, 1.3], [-0.01, 1.05], [-0.025, 0.86], [-0.1, 0.75], [-0.13, 0.7], [-0.27, 0.68], [-0.36, 0.635], [-0.5, 0.6]] as const) opening.lineTo(ox1 + dx, F(y));
  opening.closePath();
  const hollow = new Path();
  const [hx0, hx1] = [x0 + 0.1, x0 + 1.12];
  hollow.moveTo(hx0, F(0.015));
  hollow.lineTo(hx1 + 0.02, F(0.015));
  hollow.lineTo(hx1 - 0.01, F(0.27));
  const teeth = 8;
  for (let i = teeth; i > 0; i--) {
    const [b, a] = [hx0 + ((hx1 - 0.01 - hx0) * i) / teeth, hx0 + ((hx1 - 0.01 - hx0) * (i - 0.5)) / teeth];
    hollow.lineTo(b, F(0.32));
    hollow.lineTo(a, F(0.32));
    hollow.lineTo(a, F(0.27));
    hollow.lineTo(a - (b - a), F(0.27));
  }
  hollow.closePath();
  front.holes.push(opening, hollow);
  const skin = 0.13;
  clay(extruded(front, skin).translate(0, 0, face - skin));

  // The hood behind it: two cheeks, and a top that falls back to the oven's.
  const inner = face - skin;
  for (const [a, b] of [[x0, x0 + 0.07], [x1 - 0.1, x1]] as const) clay(across(a, b, outline([[hood, 0], [inner, 0], [inner, 1.74], [inner - 0.15, 1.68], [hood, high]])), 1.12);
  clay(across(x0 + 0.05, x1 - 0.16, outline([[hood, high - 0.08], [inner - 0.12, 1.7], [inner, 1.79], [inner, 1.9], [inner - 0.14, 1.83], [inner - 0.26, 1.67], [hood, high]])), 1.05);
  // Inside it: the hearth, and the wall with the oven's mouth and a small niche, black with soot.
  lump([x0 + 0.07, 0.36, hood], [x1 - 0.1, hearth, inner], 0.95);
  lump([hx1 + 0.03, 0, hood], [x1 - 0.1, 0.36, inner], 0.8);
  soot([x0 + 0.07, 0, hood], [hx1 + 0.03, 0.36, hood + 0.01]);
  clay(extruded(pierced(x0 + 0.07, x1 - 0.1, F(hearth), F(1.6), [{ ...MOUTH, y: F(MOUTH.y) }, { mid: x0 + 0.29, y: F(1.36), wide: 0.075, high: 0.075, head: "flat" }]), 0.09).translate(0, 0, hood - 0.03), 0.62);
  soot([x0 + 0.2, 1.3, hood], [x0 + 0.4, 1.5, hood + 0.015]);

  // The oven's block, hollow behind the mouth.
  const [m0, m1, mt, mz] = [MOUTH.mid - 0.32, MOUTH.mid + 0.32, MOUTH.y + 0.5, hood - 0.62];
  // It meets the hood's cheeks, so that the fire's light doesn't come through between them.
  const wall = hood + 0.01;
  lump([x0 + 0.08, 0, back], [x1, high, mz], 1.15);
  lump([x0 + 0.08, 0, mz], [m0, high, wall], 1.15);
  lump([m1, 0, mz], [x1, high, wall], 1.15);
  lump([m0, mt, mz], [m1, high, wall], 1.15);
  lump([m0, 0, mz], [m1, hearth, wall], 0.6);
  soot([m0, hearth, mz], [m1, mt, mz + 0.01]);
  for (const x of [m0, m1 - 0.01]) soot([x, hearth, mz], [x + 0.01, mt, wall]);
  soot([m0, mt - 0.01, mz], [m1, mt, wall]);

  // Its side to the bed: two square niches, a ledge, the warm bench with its hatch, on a timber foot.
  const niches = [-1.9, -1.66].map((mid): Hole => ({ mid, y: F(0.8), wide: 0.15, high: 0.15, head: "flat" }));
  clay(across(x0, x0 + 0.08, pierced(back, hood, F(0), F(high), niches)), 1.22);
  soot([x0 + 0.072, 0.75, -2.05], [x0 + 0.082, 1, -1.5]);
  const wood = (a: Point, b: Point, tone = 0.8) => list.push(["wood", bar([a[0], F(a[1]), a[2]], [b[0], F(b[1]), b[2]], tone)]);
  wood([x0 - 0.09, 1.03, back], [x0 + 0.02, 1.1, face - 0.06], 0.75);
  wood([x0 - 0.28, 0.41, -1.62], [x0, 0.47, face - 0.03], 0.95);
  wood([x0 - 0.2, 0.36, -1.62], [x0, 0.41, face - 0.05], 0.6);
  wood([x0 - 0.2, -0.004, -1.62], [x0, 0.13, face - 0.05], 0.6);
  wood([x0 - 0.19, 0.13, -1.62], [x0, 0.36, -1.45], 0.7);
  wood([x0 - 0.19, 0.13, -1.07], [x0, 0.36, face - 0.05], 0.68);
  soot([x0 - 0.02, 0.13, -1.45], [x0 - 0.01, 0.36, -1.07]);
  list.push(["wood", turned([[0, 0.012], [0.07, 0], [0.13, 0.05], [0.115, 0.05], [0, 0.02]], [x0 - 0.13, F(0.47), -1.3], 1.15, 12)]);
  // The board that stands at the bench's end, plainly rounded at its top.
  const [bx0, bx1] = [x0 - 0.3, x0 - 0.06];
  const end = new Shape([new Vector2(bx0, F(0.47)), new Vector2(bx1, F(0.47)), new Vector2(bx1, F(1.18))]);
  end.bezierCurveTo(bx1, F(1.3), bx1 - 0.02, F(1.43), (bx0 + bx1) / 2, F(1.44));
  end.bezierCurveTo(bx0 + 0.02, F(1.43), bx0, F(1.3), bx0, F(1.18));
  list.push(["wood", tint(extruded(end, 0.035).translate(0, 0, face - 0.1), 0.85)]);

  // Clay that is worn paler, where hands and pots have rubbed it.
  const worn = (cx: number, cy: number, wide: number, tall: number, seed: number) => {
    const spots = Array.from({ length: 11 }, (_, i): Point => {
      const a = (i / 11) * Math.PI * 2;
      const r = 0.6 + 0.4 * chance(i, 1, seed);
      return [cx + Math.cos(a) * wide * r, F(cy + Math.sin(a) * tall * r), face + 0.005];
    });
    list.push(["earth", tint(polygons([spots]), 1.42)]);
  };
  worn(x1 - 0.15, 0.95, 0.09, 0.24, 1);
  worn(x1 - 0.4, 0.5, 0.25, 0.06, 2);
  worn(x0 + 0.62, 0.45, 0.3, 0.07, 3);
  worn(x1 - 0.14, 0.3, 0.1, 0.12, 4);
  return list;
};

/** The fire: embers at the back of the oven, and a small open fire on the hearth, under the kettle. */
const FIRE = { x: OVEN.x1 - 0.58, z: OVEN.face - 0.3 } as const;
const fire = (): List => {
  const list: List = [];
  const ember = (at: Point, i: number) => {
    const size = 0.02 + 0.026 * chance(i, 3, 6);
    list.push([i % 3 === 2 ? "soot" : "embers", tint(new OctahedronGeometry(size, 0).rotateY(i).rotateX(i * 2.1).translate(at[0], F(OVEN.hearth) + size * 0.6 + at[1], at[2]), 0.6 + 0.4 * chance(i, 4, 6))]);
  };
  for (let i = 0; i < 30; i++) ember([MOUTH.mid + (chance(i, 1, 6) - 0.5) * 0.4, 0.05 * chance(i, 5, 6), OVEN.hood - 0.12 - chance(i, 2, 6) * 0.36], i);
  for (let i = 30; i < 54; i++) ember([FIRE.x + (chance(i, 1, 6) - 0.5) * 0.3, 0.02 * chance(i, 5, 6), FIRE.z + (chance(i, 2, 6) - 0.5) * 0.24], i);
  const h = F(OVEN.hearth);
  for (const [turn, dz] of [[0.3, 0.03], [-0.5, -0.03], [1.4, 0]] as const) list.push(["soot", rod(V(FIRE.x - Math.cos(turn) * 0.17, h + 0.03, FIRE.z - Math.sin(turn) * 0.13 + dz), V(FIRE.x + Math.cos(turn) * 0.16, h + 0.055, FIRE.z + Math.sin(turn) * 0.12 + dz), 0.024, 6, 0.018)]);
  for (const [dx, dz, tall] of [[0, 0, 0.17], [-0.06, 0.03, 0.11], [0.06, -0.02, 0.13], [0.02, 0.05, 0.08]] as const) list.push(["flame", turned([[0.012, 0], [0.026, tall * 0.25], [0.017, tall * 0.6], [0, tall]], [FIRE.x + dx, h + 0.035, FIRE.z + dz], 0.95, 6)]);
  // The kettle on its chain, and a clay pot on the hearth.
  const y = h + 0.26;
  list.push(["iron", turned([[0, 0], [0.07, 0.008], [0.12, 0.05], [0.135, 0.11], [0.125, 0.17], [0.135, 0.18], [0.12, 0.18], [0.11, 0.06], [0, 0.03]], [FIRE.x, y, FIRE.z], 0.75, 14)]);
  for (const s of [-1, 1]) list.push(["iron", rod(V(FIRE.x + s * 0.125, y + 0.17, FIRE.z), V(FIRE.x, y + 0.36, FIRE.z), 0.007, 5)]);
  for (let k = 0; k < 9; k++) list.push(["iron", block([k % 2 ? 0.008 : 0.024, 0.052, k % 2 ? 0.024 : 0.008], [FIRE.x, y + 0.385 + k * 0.045, FIRE.z])]);
  list.push(["painted", turned([[0, 0], [0.09, 0], [0.145, 0.1], [0.14, 0.19], [0.095, 0.25], [0.11, 0.285], [0.09, 0.285], [0.08, 0.24], [0, 0.2]], [OVEN.x0 + 0.3, h, OVEN.face - 0.26], "#8d6a4c", 14)]);
  // Firewood in the hollow under the hearth.
  for (let i = 0; i < 11; i++) {
    const [row, k] = i < 6 ? [0, i] : [1, i - 6 + 0.5];
    const x = OVEN.x0 + 0.28 + k * 0.125;
    list.push(["wood", varied(rod(V(x, F(0.06 + row * 0.1), OVEN.face - 0.06 - 0.1 * chance(i, 1, 8)), V(x + 0.03, F(0.06 + row * 0.1), OVEN.hood + 0.03), 0.052, 5), [i, row, 3], 0.25)]);
  }
  return list;
};

/** The post at the oven's corner: a broad plank on a boulder, with a round notch, a peg, and a plain towel on it. */
const CORNER = { x: [-2.05, -1.98], z: [-0.7, -0.38] } as const;
const cornerPost = (): List => {
  const list: List = [];
  const [x0, x1] = CORNER.x;
  const [z0, z1] = CORNER.z;
  const plank = outline([[z0, 0.38], [z1, 0.38], [z1, 1.86], [z0, 1.86]]);
  const notch = new Path();
  notch.absarc(z0 + 0.19, F(1.22), 0.065, 0, Math.PI * 2, true);
  plank.holes.push(notch);
  list.push(["wood", tint(across(x0, x1, plank), 0.92)]);
  list.push(["wood", bar([x0 - 0.03, F(0.12), z0 - 0.02], [x1 + 0.04, F(0.4), z1 + 0.02], 0.7)]);
  list.push(["granite", stone([(x0 + x1) / 2, F(0.03), (z0 + z1) / 2], [0.46, 0.26, 0.46])]);
  list.push(["wood", tint(rod(V((x0 + x1) / 2, F(1.43), z1 - 0.05), V((x0 + x1) / 2, F(1.46), z1 + 0.1), 0.016, 6), 1.1)]);
  list.push(["painted", cloth([x0 - 0.1, F(1.44), z1 + 0.06], [x1 + 0.1, F(1.44), z1 + 0.06], F(0.5), 3, 0.022, "#d3ccba")]);
  return list;
};

/** The beams and poles overhead, to dry things on: they show from inside, since they mark out the room's corners. */
const poles = (): List => {
  const list: List = [];
  const black = (surface: SurfaceName, g: BufferGeometry, tone: number) => list.push([surface, tint(g, tone)]);
  const z = (CORNER.z[0] + CORNER.z[1]) / 2;
  black("logsX", rod(V(IN.x0 - 0.05, F(1.935), z), V(-1.84, F(1.935), z), 0.075, 9), 0.62);
  black("logsZ", rod(V(-2.92, F(2.07), IN.z0 - 0.05), V(-2.92, F(2.07), z + 0.14), 0.06, 8), 0.7);
  black("logsX", rod(V(-2.2, F(1.94), OVEN.face - 0.09), V(IN.x1 + 0.02, F(1.94), OVEN.face - 0.09), 0.035, 7), 0.66);
  // The cradle's springy pole, held under the ceiling at the back wall and bent over the beam.
  const bend = [V(CRADLE.x, F(2.14), IN.z0 - 0.04), V(CRADLE.x, F(2.045), z), V(CRADLE.x, F(1.93), CRADLE.z)] as const;
  black("wood", rod(bend[0], bend[1], 0.032, 7, 0.028), 0.75);
  black("wood", rod(bend[1], bend[2], 0.028, 7, 0.02), 0.75);
  return list;
};

// The rest of the heated room.

const LINEN = "#cfc8b6";
const WOOL = "#7f7567";
const CLAY = ["#8a5a3c", "#6e4a34", "#a0764f", "#5d5a48", "#b8a88a"] as const;

/** Where the cradle hangs. */
const CRADLE = { x: -3.97, z: 0.2, low: 0.6 } as const;
/** A trough of boards on four ropes from the pole's tip, with bedding in it. */
const cradle = (): List => {
  const list: List = [];
  const { x, z, low } = CRADLE;
  const [half, long] = [0.15, 0.36];
  const [y0, y1] = [F(low), F(low + 0.25)];
  list.push(["wood", bar([x - half, y0, z - long], [x + half, y0 + 0.025, z + long], 0.9)]);
  // Its sides lean out.
  for (const s of [-1, 1]) {
    list.push(["wood", tint(block([0.022, 0.27, 2 * long + 0.1], [x + s * (half + 0.035), (y0 + y1) / 2 + 0.01, z], [0, 0, -s * 0.28]), s > 0 ? 1.05 : 0.92)]);
    list.push(["wood", tint(block([2 * half + 0.07, 0.25, 0.022], [x, (y0 + y1) / 2 + 0.01, z + s * (long + 0.025)], [s * 0.2, 0, 0]), 0.98)]);
    for (const t of [-1, 1]) list.push(["sacking", tint(rod(V(x + s * (half + 0.07), y1 + 0.01, z + t * (long + 0.02)), V(x, F(1.92), z), 0.008, 5), 0.9)]);
  }
  list.push(["painted", tint(new IcosahedronGeometry(1, 2).scale(half + 0.03, 0.1, long - 0.02).translate(x, y0 + 0.11, z), WOOL)]);
  list.push(["painted", tint(new IcosahedronGeometry(1, 2).scale(half - 0.01, 0.05, 0.11).translate(x, y0 + 0.2, z - long + 0.12), "#d8d1c1")]);
  return list;
};

/** A soft pad, as a mattress or a pillow: flat, with rounded sides, about its middle. */
const pad = (at: Point, size: Point, tone: number | string): BufferGeometry => {
  const g = new IcosahedronGeometry(1, 4);
  const p = g.getAttribute("position");
  const square = (c: number, by: number) => Math.sign(c) * Math.abs(c) ** by;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const dent = 1 - 0.12 * hash3(Math.round(x * 3), Math.round(z * 3), at[0]);
    p.setXYZ(i, (square(x, 0.42) * size[0]) / 2, (square(y, 0.6) * size[1] * (y > 0 ? dent : 1)) / 2, (square(z, 0.42) * size[2]) / 2);
  }
  g.computeVertexNormals();
  return tint(g.translate(...at), tone);
};

/** A soft filled sack lying down, tied at one end. */
const sack = (at: Point, size: Point, turn: number, tone: number): BufferGeometry[] => {
  const g = new IcosahedronGeometry(1, 2);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + 0.1 * Math.sin(x * 5 + at[0] * 9) * Math.cos(z * 6 + at[2] * 7);
    p.setXYZ(i, ((Math.sign(x) * Math.abs(x) ** 0.75 * size[0]) / 2) * k, Math.max(-0.62, y) * (size[1] / 1.62) * k, ((Math.sign(z) * Math.abs(z) ** 0.8 * size[2]) / 2) * k);
  }
  g.computeVertexNormals();
  const neck = rod(V(size[0] * 0.44, 0, 0), V(size[0] * 0.62, 0.02, 0), size[1] * 0.16, 7, size[1] * 0.3);
  return [g, neck].map((q) => tint(q.rotateY(turn).translate(at[0], at[1] + size[1] * 0.38, at[2]), tone));
};

/** A basket woven of wide splints: its sides in squares, by turns light and dark. */
const basket = (at: Point, wide: number, deep: number, high: number, tone = 1): BufferGeometry[] => {
  const list: BufferGeometry[] = [];
  const cells = (from: readonly [number, number], to: readonly [number, number], n: number) => {
    for (let i = 0; i < n; i++)
      for (let row = 0; row < 4; row++) {
        const spot = (k: number, r: number): Point => {
          const out = 1 + 0.05 * (r / 4);
          return [at[0] + (from[0] + (to[0] - from[0]) * (k / n)) * out, at[1] + (high * r) / 4, at[2] + (from[1] + (to[1] - from[1]) * (k / n)) * out];
        };
        const face = [spot(i, row), spot(i + 1, row), spot(i + 1, row + 1), spot(i, row + 1)];
        const t = tone * ((i + row) % 2 ? 0.8 : 1.18) * (0.94 + 0.12 * hash3(i, row, at[0]));
        list.push(tint(polygons([face, [...face].reverse()], 0.003), t));
      }
  };
  const [w, d] = [wide / 2, deep / 2];
  cells([-w, d], [w, d], 5);
  cells([w, d], [w, -d], 4);
  cells([w, -d], [-w, -d], 5);
  cells([-w, -d], [-w, d], 4);
  list.push(tint(box({ min: [at[0] - w, at[1], at[2] - d], max: [at[0] + w, at[1] + high * 0.6, at[2] + d] }), tone * 0.5));
  for (const s of [-1, 1]) list.push(tint(box({ min: [at[0] - w * 1.08, at[1] + high - 0.025, at[2] + s * d * 1.05 - 0.008], max: [at[0] + w * 1.08, at[1] + high + 0.012, at[2] + s * d * 1.05 + 0.008] }), tone), tint(box({ min: [at[0] + s * w * 1.05 - 0.008, at[1] + high - 0.025, at[2] - d * 1.05], max: [at[0] + s * w * 1.05 + 0.008, at[1] + high + 0.012, at[2] + d * 1.05] }), tone));
  return list;
};

/** The sleeping place: split logs side by side on legs, from the end wall to the oven, with bedding on it. */
const BED = { x: [IN.x0 + 0.02, OVEN.x0 - 0.03], z: [IN.z0 + 0.02, -1.56], high: 0.65 } as const;
const bedCorner = (): List => {
  const list: List = [];
  const [x0, x1] = BED.x;
  const [z0, z1] = BED.z;
  const top = F(BED.high);
  const boards = [z0, z0 + 0.3, z0 + 0.57, z1];
  for (let i = 0; i < 3; i++) list.push(["planksX", bar([x0, top - 0.085 + 0.01 * chance(i, 1, 2), boards[i]! + 0.004], [x1, top - 0.01 * chance(i, 2, 2), boards[i + 1]! - 0.004], 0.78, 0.14)]);
  // Its front edge is the rounded side of the log.
  list.push(["planksX", tint(rod(V(x0, top - 0.06, z1 - 0.02), V(x1, top - 0.06, z1 - 0.02), 0.058, 9), 0.85)]);
  for (const x of [x0 + 0.16, (x0 + x1) / 2 + 0.1, x1 - 0.42]) {
    list.push(["planksX", bar([x - 0.05, top - 0.15, z0], [x + 0.05, top - 0.08, z1 - 0.05], 0.6)]);
    for (const z of [z0 + 0.12, z1 - 0.14]) list.push(["wood", pole(V(x, FLOOR - 0.004, z), V(x, top - 0.1, z), 0.05, 0.7, 8)]);
  }
  // A straw mattress under a plain blanket, with a pillow at the end wall.
  const zm = (z0 + z1) / 2;
  put(list, "sacking", [pad([x0 + 0.88, top + 0.05, zm], [1.74, 0.13, 0.82], 0.95)]);
  put(list, "painted", [pad([x0 + 1.12, top + 0.075, zm + 0.015], [1.2, 0.15, 0.85], WOOL), pad([x0 + 0.24, top + 0.15, zm], [0.32, 0.13, 0.56], "#d8d1c1")]);
  put(list, "sacking", [...sack([x1 - 0.3, top, z0 + 0.32], [0.5, 0.3, 0.36], 0.2, 1.1), ...sack([x1 - 0.24, top, z0 + 0.66], [0.36, 0.2, 0.28], -0.5, 0.75)]);
  put(list, "wood", basket([x1 - 0.72, top, z0 + 0.3], 0.34, 0.26, 0.24, 1.05));
  // A tub under it, by the end wall.
  tub(list, [x0 + 0.42, FLOOR, z1 - 0.3], 0.2, 0.19, 0.42);
  return list;
};

/** A bench along a wall: one thick split board on blocks. */
function wallBench(list: List, a: readonly [number, number], b: readonly [number, number], h = 0.51) {
  const longX = b[0] - a[0] > b[1] - a[1];
  list.push([longX ? "planksX" : "planksZ", bar([a[0], F(h - 0.07), a[1]], [b[0], F(h), b[1]], 0.92, 0.08)]);
  const long = longX ? b[0] - a[0] : b[1] - a[1];
  const legs = Math.max(2, Math.round(long / 1.3) + 1);
  for (let k = 0; k < legs; k++) {
    const s = 0.12 + ((long - 0.24) * k) / (legs - 1);
    list.push(["wood", longX ? bar([a[0] + s - 0.035, FLOOR - 0.004, a[1] + 0.03], [a[0] + s + 0.035, F(h - 0.07), b[1] - 0.05], 0.66) : bar([a[0] + 0.03, FLOOR - 0.004, a[1] + s - 0.035], [b[0] - 0.05, F(h - 0.07), a[1] + s + 0.035], 0.66)]);
  }
}

const TABLE = { x: [-2.42, -0.98], z: [1.2, 1.92], high: 0.76 } as const;
const table = (): List => {
  const list: List = [];
  const [x0, x1] = TABLE.x;
  const [z0, z1] = TABLE.z;
  const top = F(TABLE.high);
  for (let i = 0; i < 3; i++) list.push(["planksX", bar([x0 + 0.02 * chance(i, 1, 5), top - 0.04, z0 + ((z1 - z0) * i) / 3 + 0.003], [x1 - 0.02 * chance(i, 2, 5), top, z0 + ((z1 - z0) * (i + 1)) / 3 - 0.003], 1.02)]);
  // Legs that stand a little outwards, a rail between them and two bearers under the boards.
  for (const s of [-1, 1]) {
    const x = (x0 + x1) / 2 + s * 0.48;
    list.push(["wood", bar([x - 0.04, top - 0.11, z0 + 0.05], [x + 0.04, top - 0.04, z1 - 0.05], 0.8)]);
    for (const t of [-1, 1]) list.push(["wood", tint(rod(V(x + s * 0.09, FLOOR - 0.004, (z0 + z1) / 2 + t * 0.29), V(x, top - 0.08, (z0 + z1) / 2 + t * 0.2), 0.036, 7), 0.78)]);
    list.push(["wood", bar([x + s * 0.06 - 0.02, F(0.16), z0 + 0.09], [x + s * 0.06 + 0.02, F(0.21), z1 - 0.09], 0.74)]);
  }
  list.push(["wood", bar([(x0 + x1) / 2 - 0.54, F(0.165), (z0 + z1) / 2 - 0.02], [(x0 + x1) / 2 + 0.54, F(0.205), (z0 + z1) / 2 + 0.02], 0.8)]);
  // One bowl for all, three spoons, a loaf and a jug.
  const [cx, cz] = [x0 + 0.62, (z0 + z1) / 2];
  list.push(["painted", bowl([cx, top, cz], 0.16, CLAY[1])]);
  for (const [dx, dz, turn] of [[0.27, 0.06, 0.4], [-0.22, 0.17, 2.2], [0.04, -0.25, -1.3]] as const) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    list.push(["wood", tint(rod(V(cx + dx, top + 0.008, cz + dz), V(cx + dx + c * 0.13, top + 0.014, cz + dz + s * 0.13), 0.007, 5), 1.3)], ["wood", tint(new IcosahedronGeometry(1, 1).scale(0.032, 0.012, 0.032).translate(cx + dx - c * 0.02, top + 0.011, cz + dz - s * 0.02), 1.3)]);
  }
  list.push(["painted", tint(new IcosahedronGeometry(1, 2).scale(0.15, 0.07, 0.14).translate(x1 - 0.42, top + 0.05, cz - 0.08), "#5d3d25")], ["painted", jug([x1 - 0.2, top, cz + 0.16], 0.22, CLAY[2])]);
  return list;
};

/** A stand with a burning splint, by the table, and a flat dish of water under it for what falls. */
const SPLINT = { x: -3.52, z: 1.12, high: 1.22 } as const;
const splint = (): List => {
  const { x, z, high } = SPLINT;
  const list: List = [];
  list.push(["wood", bar([x - 0.17, FLOOR - 0.004, z - 0.035], [x + 0.17, F(0.055), z + 0.035], 0.75)], ["wood", bar([x - 0.035, FLOOR - 0.004, z - 0.17], [x + 0.035, F(0.05), z + 0.17], 0.8)]);
  list.push(["wood", tint(rod(V(x, F(0.04), z), V(x, F(high - 0.06), z), 0.024, 8, 0.017), 0.9)]);
  list.push(["iron", rod(V(x, F(high - 0.09), z), V(x, F(high), z), 0.013, 6)], ["iron", block([0.05, 0.07, 0.008], [x + 0.01, F(high + 0.02), z + 0.012], [0, 0, 0.3])], ["iron", block([0.05, 0.07, 0.008], [x + 0.01, F(high + 0.02), z - 0.012], [0, 0, 0.3])]);
  list.push(["wood", tint(block([0.34, 0.022, 0.006], [x + 0.08, F(high + 0.045), z], [0, 0, 0.3]), 1.25)]);
  const tip: Point = [x + 0.235, F(high + 0.085), z];
  list.push(["flame", turned([[0.008, 0], [0.02, 0.03], [0.014, 0.075], [0, 0.13]], tip, 1, 7)], ["soot", rod(V(tip[0] - 0.02, tip[1], z), V(tip[0] + 0.006, tip[1] + 0.012, z), 0.01, 5)]);
  list.push(["wood", turned([[0, 0.01], [0.13, 0], [0.16, 0.06], [0.145, 0.06], [0.12, 0.02], [0, 0.02]], [x + 0.25, FLOOR, z], 0.85, 14)], ["soot", rod(V(x + 0.25, F(0.02), z), V(x + 0.25, F(0.042), z), 0.13, 14)]);
  return list;
};

/** The holy corner, only hinted at: a plain shelf on the end wall with two dark panels and a plain cloth. */
const holyCorner = (): List => {
  const list: List = [];
  const wall = IN.x0;
  const y = F(1.32);
  list.push(["wood", bar([wall - 0.05, y - 0.03, 1.5], [wall + 0.2, y, IN.z1 + 0.04], 0.85)]);
  for (const z of [1.62, 2.28]) list.push(["wood", tint(rod(V(wall - 0.04, y - 0.16, z), V(wall + 0.15, y - 0.03, z), 0.014, 6), 0.8)]);
  icon(list, wall + 0.02, 1, y, 2.16, 0.3, 0.38);
  icon(list, wall + 0.02, 1, y, 1.8, 0.2, 0.26);
  list.push(["painted", cloth([wall + 0.045, y + 0.5, 1.56], [wall + 0.045, y + 0.5, 1.72], y - 0.3, 2, 0.018, LINEN)]);
  list.push(["painted", cloth([wall + 0.05, y + 0.52, 1.56], [wall + 0.05, y + 0.52, 2.42], y + 0.4, 5, 0.02, LINEN)]);
  return list;
};

/** A coopered barrel, wider at its middle, with two pairs of wooden hoops. */
function barrel(list: List, at: Point, r: number, h: number, tone: number, open = true) {
  const lip = open ? h * 0.8 : h - 0.03;
  list.push(["wood", turned([[r * 0.86, 0], [r * 0.97, h * 0.25], [r, h * 0.5], [r * 0.97, h * 0.75], [r * 0.88, h], [r * 0.88 - 0.02, h], [r * 0.88 - 0.02, lip], [0, lip]], at, tone, 16)]);
  for (const k of [0.14, 0.32, 0.7, 0.88]) {
    const wide = r * (0.86 + 0.14 * Math.sin(Math.PI * k)) + 0.01;
    list.push(["wood", tint(rod(V(at[0], at[1] + h * k - 0.017, at[2]), V(at[0], at[1] + h * k + 0.017, at[2]), wide, 16), tone * 1.3)]);
  }
}

/** The dish corner's shelf on the inner wall: a cupboard with no doors, its front boards wide at both sides. */
const dishShelf = (): List => {
  const list: List = [];
  const wall = IN.x1;
  const [z0, z1] = [1.44, 2.38];
  const wood = (a: Point, b: Point, tone = 0.95) => list.push(["wood", bar([wall + 0.04 - a[0], F(a[1]), a[2]], [wall + 0.04 - b[0], F(b[1]), b[2]], tone)]);
  wood([0, 1.02, z0], [0.26, 1.045, z1]);
  wood([0, 1.36, z0], [0.24, 1.38, z1]);
  wood([0, 1.72, z0 - 0.05], [0.3, 1.75, z1 + 0.04], 1);
  wood([0, 0.62, z0 - 0.025], [0.26, 1.72, z0], 0.8);
  wood([0, 1.02, z1], [0.26, 1.72, z1 + 0.025], 0.8);
  wood([0.26, 1, z0 - 0.02], [0.285, 1.72, z0 + 0.19], 1.08);
  wood([0.26, 1, z1 - 0.18], [0.285, 1.72, z1 + 0.02], 1.04);
  const x = wall - 0.1;
  list.push(["painted", bowl([x, F(1.38), 1.8], 0.12, CLAY[4])], ["painted", jug([x, F(1.38), 2.03], 0.12, "#cfcabd")], ["painted", jug([x + 0.02, F(1.38), 2.15], 0.2, "#4c5347")]);
  list.push(["painted", bowl([x, F(1.045), 1.76], 0.11, CLAY[0])], ["painted", bowl([x, F(1.045), 1.76 + 0.01], 0.09, CLAY[2])]);
  put(list, "wood", basket([x + 0.02, F(1.045), 2.04], 0.2, 0.24, 0.17, 1.1));
  return list;
};

/** What stands on the floor and the bench in the dish corner. */
const dishCorner = (): List => {
  const list: List = [];
  barrel(list, [-0.55, FLOOR, 1.42], 0.2, 0.58, 0.95);
  barrel(list, [-0.54, FLOOR, 1.88], 0.21, 0.68, 0.85, false);
  // A pail on its side on the barrel, and two pails on the bench.
  const pail = turned([[0.1, 0], [0.13, 0.24], [0.12, 0.24], [0.09, 0.02], [0, 0.02]], [0, 0, 0], 1.15, 14).rotateX(Math.PI / 2).rotateY(-0.7);
  list.push(["wood", pail.translate(-0.62, F(0.68 + 0.125), 1.8)]);
  tub(list, [-0.86, F(0.51), 2.28], 0.1, 0.125, 0.24);
  tub(list, [-1.16, F(0.51), 2.29], 0.085, 0.1, 0.2, true);
  // A trough hewn from one log, half under the bench.
  const [x0, x1, z] = [-1.0, -0.36, 2.26];
  list.push(["wood", tint(rod(V(x0, F(0.13), z), V(x1, F(0.13), z), 0.135, 8), 0.7)], ["soot", bar([x0 + 0.08, F(0.22), z - 0.085], [x1 - 0.08, F(0.262), z + 0.085])]);
  return list;
};

/** Three long forks and a peel for the oven's pots, leaning on its front by the door. */
const forks = (): List => {
  const list: List = [];
  for (let i = 0; i < 3; i++) {
    const [foot, top] = [V(-0.42 - i * 0.07, FLOOR, -0.38 + 0.04 * i), V(-0.36 - i * 0.045, F(1.6 + 0.08 * i), OVEN.face + 0.035)];
    list.push(["wood", tint(rod(foot, top, 0.016, 6), 0.85 + 0.12 * i)]);
    const side = V(0.07, 0, 0);
    for (const s of [-1, 1]) list.push(["iron", rod(top.clone(), top.clone().addScaledVector(side, s).add(V(0, 0.09, 0)), 0.008, 5)], ["iron", rod(top.clone().addScaledVector(side, s).add(V(0, 0.09, 0)), top.clone().addScaledVector(side, s * 0.6).add(V(0, 0.18, 0)), 0.008, 5)]);
  }
  return list;
};

// The cold room.

const wall0 = MID + R;

/** Two big plain chests in the corner: one with a lid like a roof along the inner wall, and a flat one along the back wall. */
const CHESTS = { ridge: { x: [0.08, 0.74], z: [-2.42, -1.28], high: 0.72 }, flat: { x: [1.02, 2.4], z: [-2.46, -1.86], high: 0.74 } } as const;
const chests = (): List => {
  const list: List = [];
  const chest = (x: readonly [number, number], z: readonly [number, number], h: number, front: "x" | "z") => {
    const [x0, x1, z0, z1] = [x[0], x[1], z[0], z[1]];
    for (let k = 0; k < 2; k++) list.push([front === "x" ? "planksZ" : "planksX", bar([x0 + 0.02, COLD + 0.07 + ((h - 0.07) * k) / 2 + 0.002, z0 + 0.02], [x1 - 0.02, COLD + 0.07 + ((h - 0.07) * (k + 1)) / 2, z1 - 0.02], 0.9)]);
    // Broad upright boards at its corners, which are its legs.
    const wide = 0.16;
    if (front === "x") for (const z of [z0, z1 - wide]) list.push(["planksZ", bar([x1 - 0.03, COLD - 0.01, z], [x1, COLD + h, z + wide], 1.25)], ["planksZ", bar([x0, COLD - 0.01, z], [x0 + 0.03, COLD + h, z + wide], 1.1)]);
    else for (const x of [x0, x1 - wide]) list.push(["planksX", bar([x, COLD - 0.01, z1 - 0.03], [x + wide, COLD + h, z1], 1.25)], ["planksX", bar([x, COLD - 0.01, z0], [x + wide, COLD + h, z0 + 0.03], 1.1)]);
  };
  const a = CHESTS.ridge;
  chest(a.x, a.z, a.high, "x");
  // Its end boards rise to a low point, and two boards lie on them.
  const [y, mid, up] = [COLD + a.high, (a.x[0] + a.x[1]) / 2, 0.15];
  const ends = [a.z[1] - 0.012, a.z[0] + 0.012].map((z): Point[] => [[a.x[0] + 0.01, y - 0.03, z], [a.x[1] - 0.01, y - 0.03, z], [a.x[1] - 0.01, y, z], [mid, y + up, z], [a.x[0] + 0.01, y, z]]);
  list.push(["planksZ", tint(polygons([ends[0]!, [...ends[1]!].reverse()]), 0.95)]);
  const lean = Math.atan2(up, mid - a.x[0]);
  const reach = Math.hypot(up, mid - a.x[0]) + 0.05;
  for (const s of [-1, 1]) list.push(["planksZ", tint(block([reach, 0.028, a.z[1] - a.z[0] + 0.1], [mid + s * (reach / 2) * Math.cos(lean), y + up + 0.016 - (reach / 2) * Math.sin(lean), (a.z[0] + a.z[1]) / 2], [0, 0, -s * lean]), s > 0 ? 0.85 : 0.75)]);
  const b = CHESTS.flat;
  chest(b.x, b.z, b.high, "z");
  list.push(["planksX", bar([b.x[0] - 0.04, COLD + b.high, b.z[0]], [b.x[1] + 0.04, COLD + b.high + 0.04, b.z[1] + 0.04], 1)]);
  // A plain iron hasp on each.
  list.push(["iron", bar([a.x[1], y - 0.13, -1.88], [a.x[1] + 0.014, y + 0.01, -1.83])], ["iron", bar([1.68, COLD + b.high - 0.13, b.z[1]], [1.73, COLD + b.high + 0.045, b.z[1] + 0.046])]);
  // A folded blanket on the flat one.
  list.push(["painted", tint(box({ min: [1.12, COLD + b.high + 0.04, -2.36], max: [1.52, COLD + b.high + 0.09, -2.0] }), WOOL)], ["painted", tint(box({ min: [1.14, COLD + b.high + 0.09, -2.35], max: [1.5, COLD + b.high + 0.13, -2.02] }), "#a49a86")]);
  return list;
};

/** The ladder up to the loft over the heated room, of two poles and five rungs. The loft is only looked at. */
const LADDER = { foot: 1.45, head: wall0 + 0.06, top: 3.2, z: [-0.94, -0.48] } as const;
const ladder = (): List => {
  const list: List = [];
  const at = (t: number, z: number) => V(LADDER.foot + (LADDER.head - LADDER.foot) * t, COLD - 0.01 + (LADDER.top - COLD) * t, z);
  LADDER.z.forEach((z, i) => list.push(["dryWood", tint(rod(at(0, z), at(1, z + (i ? -0.02 : 0.02)), 0.042, 9, 0.034), 1 - 0.1 * i)]));
  for (let k = 1; k <= 7; k++) list.push(["dryWood", tint(rod(at(k / 7.8, LADDER.z[0] - 0.05), at(k / 7.8 + 0.004, LADDER.z[1] + 0.05), 0.02, 7), 0.9 + 0.2 * chance(k, 1, 3))]);
  return list;
};

/** Bath whisks, birch twigs with their leaves on, hung to dry on a pole along the back wall. */
const whisks = (): List => {
  const list: List = [];
  const z = -SIDE + THIN.diameter / 2 + 0.13;
  const y = 2.62;
  list.push(["wood", tint(rod(V(0.62, y, z), V(4.7, y, z), 0.02, 6), 0.85)]);
  for (const x of [0.75, 2.7, 4.55]) list.push(["wood", tint(rod(V(x, y - 0.025, -SIDE), V(x, y - 0.025, z + 0.03), 0.016, 5), 0.8)]);
  let n = 0;
  for (let x = 0.85; x < 4.5; x += 0.2 + 0.07 * chance(n, 2, 9)) {
    n++;
    const long = 0.5 + 0.12 * chance(n, 1, 9);
    const c = V(x, 0, z + 0.03 * (chance(n, 3, 9) - 0.5));
    list.push(["wood", tint(rod(V(c.x, y + 0.03, c.z), V(c.x, y - 0.17, c.z), 0.016, 5, 0.026), 0.7)]);
    // Leaves in tufts, each a bent pair of blades, all round a core.
    const tone = 0.95 + 0.3 * chance(n, 4, 9);
    const leaf = (k: number) => new Float32BufferAttribute(Array.from({ length: 3 }, () => [tone * k * 0.9, tone * k * 0.9, tone * k * 0.68]).flat(), 3);
    list.push(["freshStraw", tint(turned([[0.025, 0], [0.085, -long * 0.4], [0.075, -long * 0.8], [0, -long * 0.95]], [c.x, y - 0.12, c.z], 1, 7), "#97946f")]);
    for (let i = 0; i < 44; i++) {
      const [a, h] = [chance(i, n, 11) * Math.PI * 2, chance(i, n, 12)];
      const r = 0.05 + 0.055 * Math.sin(Math.PI * (0.2 + 0.72 * h));
      const from = V(c.x + Math.cos(a) * r * 0.7, y - 0.13 - h * long * 0.86, c.z + Math.sin(a) * r * 0.7);
      const tip = from.clone().add(V(Math.cos(a) * 0.05, -0.05 - 0.05 * chance(i, n, 13), Math.sin(a) * 0.05));
      const side = V(-Math.sin(a), 0.3 * (chance(i, n, 14) - 0.5), Math.cos(a)).multiplyScalar(0.022);
      const g = new BufferGeometry();
      const p = [from.clone().sub(side), tip, from.clone().add(side)];
      g.setAttribute("position", new Float32BufferAttribute(p.flatMap((q) => [q.x, q.y, q.z]), 3));
      const out = V(Math.cos(a), 0.35, Math.sin(a)).normalize();
      g.setAttribute("normal", new Float32BufferAttribute([0, 1, 2].flatMap(() => [out.x, out.y, out.z]), 3));
      g.setAttribute("color", leaf(0.75 + 0.6 * chance(i, n, 15)));
      list.push(["freshStraw", g]);
    }
  }
  return list;
};

/** A work coat on a peg by the corner post. */
const coat = (): List => {
  const z = -SIDE + 0.2;
  return [
    ["wood", tint(rod(V(POST + 0.28, 1.86, -SIDE), V(POST + 0.28, 1.89, z + 0.04), 0.015, 6), 0.9)],
    ["painted", cloth([POST + 0.12, 1.84, z], [POST + 0.44, 1.84, z], 1.02, 3, 0.03, "#5a5348")],
  ];
};

/** A tin lantern with a candle, open at its sides, on a peg by the inner door. */
const LANTERN: Point = [wall0 + 0.17, COLD + 1.42, 1.62];
const lantern = (): List => {
  const [x, y, z] = LANTERN;
  const list: List = [["wood", tint(rod(V(wall0 - 0.05, y + 0.33, z), V(x + 0.03, y + 0.36, z), 0.014, 6), 0.9)]];
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) list.push(["iron", bar([x + dx * 0.065 - 0.006, y - 0.1, z + dz * 0.065 - 0.006], [x + dx * 0.065 + 0.006, y + 0.13, z + dz * 0.065 + 0.006])]);
  list.push(["iron", bar([x - 0.08, y - 0.12, z - 0.08], [x + 0.08, y - 0.1, z + 0.08])], ["iron", rod(V(x, y + 0.13, z), V(x, y + 0.22, z), 0.11, 4, 0.03)], ["iron", rod(V(x, y + 0.21, z), V(x, y + 0.35, z), 0.007, 5)]);
  list.push(["painted", tint(rod(V(x, y - 0.1, z), V(x, y - 0.02, z), 0.02, 8), "#d8cfb4")], ["flame", rod(V(x, y - 0.02, z), V(x, y + 0.06, z), 0.017, 6, 0.002)]);
  return list;
};

/** A spinning wheel of plain turned wood, with a tuft of flax on its distaff. */
const WHEEL: Point = [3.42, COLD, -2.0];
const spinningWheel = (): List => {
  const [x, y, z] = WHEEL;
  const list: List = [];
  const wood = (a: Point, b: Point, r: number, tone = 1, end = r) => list.push(["wood", tint(rod(V(x + a[0], y + a[1], z + a[2]), V(x + b[0], y + b[1], z + b[2]), r, 7, end), tone)]);
  // A sloping bed on three legs.
  list.push(["wood", tint(block([0.62, 0.05, 0.13], [x, y + 0.36, z], [0, 0, 0.16]), 0.95)]);
  wood([0.24, 0.4, -0.04], [0.32, 0, -0.17], 0.018);
  wood([0.24, 0.4, 0.04], [0.32, 0, 0.17], 0.018);
  wood([-0.24, 0.32, 0], [-0.33, 0, 0], 0.018);
  // The wheel between two uprights.
  const [cx, cy] = [0.12, 0.72];
  for (const dz of [-0.07, 0.07]) wood([cx, 0.38, dz], [cx, cy + 0.04, dz], 0.016);
  list.push(["wood", tint(new TorusGeometry(0.245, 0.02, 6, 22).translate(x + cx, y + cy, z), 1.1)]);
  wood([cx, cy, -0.09], [cx, cy, 0.09], 0.012, 0.8);
  wood([cx, cy, -0.028], [cx, cy, 0.028], 0.036, 0.9);
  for (let k = 0; k < 8; k++) wood([cx, cy, 0], [cx + Math.cos((k * Math.PI) / 4) * 0.24, cy + Math.sin((k * Math.PI) / 4) * 0.24, 0], 0.009, 1.05);
  // The spindle, the treadle and the distaff.
  for (const dz of [-0.06, 0.06]) wood([-0.2, 0.33, dz], [-0.2, 0.56, dz], 0.013);
  wood([-0.2, 0.53, -0.08], [-0.2, 0.53, 0.08], 0.02, 1.2);
  list.push(["wood", bar([x - 0.22, y + 0.06, z - 0.05], [x + 0.2, y + 0.08, z + 0.05], 0.85)]);
  wood([-0.27, 0.3, -0.05], [-0.27, 1.02, -0.05], 0.012);
  list.push(["painted", tint(new IcosahedronGeometry(1, 2).scale(0.065, 0.15, 0.065).translate(x - 0.27, y + 1.0, z - 0.05), "#b5a783")]);
  return list;
};

/** Tubs along the end wall, and firewood stacked in the front corner, out of the way from door to door. */
const WOODPILE = { x: [wall0 + 0.03, wall0 + 0.46], z: [1.72, 2.46] } as const;
const stores = (): List => {
  const list: List = [];
  tub(list, [4.52, COLD, -2.12], 0.27, 0.24, 0.62, true);
  tub(list, [4.5, COLD, -1.45], 0.23, 0.26, 0.42);
  barrel(list, [4.02, COLD, -2.2], 0.2, 0.56, 0.8, false);
  put(list, "sacking", sack([2.82, COLD, -2.2], [0.5, 0.42, 0.42], 1.3, 0.85));
  const [x0, x1] = WOODPILE.x;
  for (let row = 0; row < 7; row++) {
    const count = 6 - (row % 2) - (row > 5 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const z = WOODPILE.z[0] + 0.06 + 0.12 * (i + (row % 2) * 0.5);
      const h = COLD + 0.05 + row * 0.1;
      const g = rod(V(x0, h, z), V(x1 + 0.05 * chance(i, row, 21), h, z), 0.06, 6);
      list.push(["wood", varied(g, [row, i, 5], 0.3)]);
    }
  }
  return list;
};

// Outside: a low bank of earth and stones round the foot of the walls, and a flat stone at the door.

const BANK = { out: 0.52, high: 0.13 } as const;
const SLAB = { x: [2.2, 3.84], z: [SIDE + 0.13, SIDE + 0.72], top: 0.145 } as const;

const foot = (): List => {
  const list: List = [["earth", tint(box({ min: [WEST - 0.1, 0, -SIDE - 0.1], max: [EAST + 0.1, 0.2, SIDE + 0.1] }), 0.5)]];
  const [hx, hz] = [EAST + 0.1, SIDE + 0.1];
  /** Points round the house at a distance from its walls, the same number at each. */
  const ring = (d: number): [number, number][] => {
    const points: [number, number][] = [];
    const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const;
    corners.forEach(([sx, sz], c) => {
      for (let k = 0; k <= 4; k++) {
        const a = (c * Math.PI) / 2 + (k * Math.PI) / 8;
        points.push([sx * hx + Math.cos(a) * d, sz * hz + Math.sin(a) * d]);
      }
      const next = corners[(c + 1) % 4]!;
      const steps = c % 2 ? 10 : 18;
      const a = ((c + 1) * Math.PI) / 2;
      for (let k = 1; k < steps; k++) points.push([(sx + ((next[0] - sx) * k) / steps) * hx + Math.cos(a) * d, (sz + ((next[1] - sz) * k) / steps) * hz + Math.sin(a) * d]);
    });
    return points;
  };
  const rows = [[-0.12, BANK.high + 0.035], [0.18, BANK.high + 0.01], [0.36, BANK.high * 0.72], [BANK.out + 0.1, -0.03]] as const;
  const pos: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const count = ring(0).length;
  rows.forEach(([d, y], r) =>
    ring(d).forEach(([x, z], i) => {
      const wave = r === 0 ? 0 : 0.05 * (hash3(i, r, 2) - 0.5);
      pos.push(x + wave * Math.sign(x), r === 3 ? y : y + 0.03 * (hash3(i, r, 7) - 0.6), z + wave * Math.sign(z));
      const k = 0.6 + 0.2 * hash3(i, r, 5);
      col.push(k, k * 1.02, k * 0.92);
      const [a, b] = [r * count + i, r * count + ((i + 1) % count)];
      if (r < 3) index.push(a, b, b + count, a, b + count, a + count);
    }),
  );
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(index.map((_, i) => index[i - (i % 3) + (2 - (i % 3))]!));
  g.computeVertexNormals();
  list.push(["earth", g]);
  // Fieldstones half sunk in it, more at the corners, where they carry the walls.
  const edge = ring(BANK.out - 0.16);
  edge.forEach(([x, z], i) => {
    if (chance(i, 1, 31) > 0.6 || (z > SIDE && x > SLAB.x[0] - 0.3 && x < SLAB.x[1] + 0.3)) return;
    const s = 0.2 + 0.2 * chance(i, 2, 31);
    list.push(["granite", stone([x + 0.1 * (chance(i, 3, 31) - 0.5), 0.045, z + 0.1 * (chance(i, 4, 31) - 0.5)], [s * 1.2, 0.17 + 0.08 * chance(i, 5, 31), s])]);
  });
  for (const x of [WEST, MID, EAST]) for (const z of [-SIDE, SIDE]) list.push(["granite", stone([x, 0.09, z + Math.sign(z) * 0.06], [0.62, 0.24, 0.56])]);
  // The flat stone.
  const [sx, sz] = [(SLAB.x[0] + SLAB.x[1]) / 2, (SLAB.z[0] + SLAB.z[1]) / 2];
  const flat = Array.from({ length: 11 }, (_, i): [number, number] => {
    const a = (i / 11) * Math.PI * 2;
    const square = (c: number) => Math.sign(c) * Math.abs(c) ** 0.45;
    const r = 0.95 + 0.07 * chance(i, 1, 41);
    return [sx + (square(Math.cos(a)) * r * (SLAB.x[1] - SLAB.x[0])) / 2, sz + (square(Math.sin(a)) * r * (SLAB.z[1] - SLAB.z[0])) / 2];
  });
  const at = ([x, z]: [number, number], y: number, k: number): Point => [sx + (x - sx) * k, y, sz + (z - sz) * k];
  const top = flat.map((p) => at(p, SLAB.top, 0.96)).reverse();
  const sides = flat.flatMap((p, i): Point[][] => {
    const q = flat[(i + 1) % flat.length]!;
    return [[at(q, 0, 1.02), at(p, 0, 1.02), at(p, 0.11, 1.01), at(q, 0.11, 1.01)], [at(q, 0.11, 1.01), at(p, 0.11, 1.01), at(p, SLAB.top, 0.96), at(q, SLAB.top, 0.96)]];
  });
  list.push(["granite", granite(polygons([top, ...sides]), 1.05, 0.4)]);
  return list;
};

const ALL = ["heated", "cold"] as const;
const things = (name: string, list: () => List, boxes: PartBox[]): BuildingPart => ({ name, draw: () => drawings(list()), boxes });
const panelOf = ({ axis, at, facing, from, to, bottom, top }: Doorway): Panel => ({ axis, at, facing, from, to, bottom, top });
const [frontPost, backPost] = [post(1), post(-1)];

const ERM = "Estonian National Museum";
const muis = (n: number) => `https://www.muis.ee/museaalview/${n}`;
const photo = (title: string, number: string, page: number, took: string) => ({ title: `${title}, photograph, 1924, ERM Fk ${number}, ${ERM}`, creator: "Ilmari Manninen", url: muis(page), licence: "CC BY 4.0", took });
const drawing = (title: string, number: string, page: number, took: string) => ({ title: `${title}, drawing, 1924, ERM EJ ${number}, ${ERM}`, creator: "Richard Indreko", url: muis(page), licence: "CC BY-NC 4.0", took });

export const houseOneRoom: WalkIn = {
  id: "house_one_room",
  about: {
    name: "House with one heated room",
    follows:
      "The house of the Taarka Kivisaare farm in Vilo village in Setomaa, drawn by Richard Indreko and photographed by Ilmari Manninen in 1924. Its plan, its section, its oven, its outside and its rooms all come from that one house. When it was built is not recorded. It is a smoke cottage: its oven has no chimney.",
    settings: ["village", "field"],
    references: [
      drawing("Taarka Kivisaare farm, plan and section", "14:46", 629864, "the size of the house, 10 m by 5.2 m between the middles of its walls, and both rooms; every door, window, bench, the table, the bed place, the pit's hatch and the oven where they lie; the height of the walls, the floor, the ceiling and the ridge; the ceiling of round poles; the low bank round the walls; the upright posts at the cold room's long walls"),
      drawing("Taarka Kivisaare farm, the oven with its corner post", "14:45", 629863, "the clay hood over the open hearth, the oven's mouth at its back, the kettle on a chain and the pot, the hollow under it with a toothed edge, the post on its boulder, and the beams overhead"),
      drawing("Taarka Kivisaare farm, the oven from the front and in section", "14:44", 629862, "the measures of the oven, its niches, its warm bench and its post"),
      photo("Smoke cottage from outside, Vilo, Taarka Kivisaare", "444:1", 653178, "the outside: the gable of round logs up to the ridge, with its one window, the pole ends close together under the roof's edge, the old thatch, and the far end where the roof comes down"),
      photo("Smoke cottage, outer corner, Vilo", "444:2", 653179, "the long crossed log ends"),
      photo("Smoke cottage inside, the dish corner, Vilo, Taarka Kivisaare", "444:3", 653180, "the shelf with its wide front boards, the bowls, the splint basket, the two barrels, the pail on its side, the pails on the bench and the trough"),
      photo("Smoke cottage inside, the oven's side and the bunk, Vilo, Taarka Kivisaare", "444:4", 653181, "the bed place of split logs, the sacks and the basket on it, the warm bench with its dark hatch and the wide floorboards"),
      photo("Outer corner of the cottage's oven, Vilo", "444:5", 653182, "the post with its towel, and the clay, worn pale in patches"),
      photo("The oven is being heated, Vilo", "444:6", 653183, "the kettle over the hearth, the oven forks beside the door, and the door of wide boards"),
      photo("Oven mouth and ash pit, Vilo", "444:7", 653184, "the hearth before the oven's mouth"),
      photo("Corner of the entrance room with chests, Vilo", "444:8", 653185, "the cold room: the chest with a lid like a roof, the flat chest, the ladder, the whisks hung along the wall, the coat, and thinner logs in the back wall than in the inner one"),
      photo("Window from inside, Vilo", "444:9", 653186, "the front window's plain board frame. The custom it shows is left out"),
      { title: `Seto room in the museum, 1932, ERM Pk 1:1/307, ${ERM}`, creator: "Eduard Selleke", url: muis(2160755), licence: "Public domain", took: "the cradle, a trough of boards on four ropes from a springy pole, the spinning wheel, and firewood kept under the hearth" },
      { title: `A bare Seto room, 1953, ERM Fk 1194:150, ${ERM}`, creator: "Uudu Rips", url: muis(717477), licence: "CC BY 4.0", took: "the plain table" },
      { title: `Smoke cottage, Setomaa, ERM Fk 669:3, ${ERM}`, creator: "Viktor Reier", url: muis(675284), licence: "CC BY 4.0", took: "a hipped end of a thatched roof on a house of the same kind, and the cold room's plain wall of thinner logs beside an upright post" },
      { title: `Door, Helbi, drawing, ERM EJ 14:66, ${ERM}`, creator: "Richard Indreko", url: muis(622208), licence: "CC BY-NC 4.0", took: "a door of wide boards on two battens" },
      { title: "Setomaa architecture, booklet, pages 24 to 31", creator: "Ahto Raudoja, Seto Institute, 2014", url: "https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf", licence: "Licence: none stated", took: "how such houses are made: the entrance room joined to the heated one by a post, mostly with no ceiling; what each corner of the room is for; the hatch to the cellar in the floor" },
    ],
    changed: [
      "The heated room's floor lies 0.5 m above the ground, 0.08 m lower than on the section.",
      "The inner doorway has a threshold level with the floor. In the house it is about 0.3 m high. The doorway is 0.92 m wide and 1.7 m high.",
      "A flat stone before the front door and a wooden step before the inner one are added, so that no step is higher than 0.15 m.",
      "The table stands about 0.15 m nearer to the front wall than on the plan, so that there is 0.9 m between it and the open door.",
      "The window in the gable is about 0.86 m high, and the frames of the small windows are fitted to where the logs lie.",
      "The windows have no glass, so that daylight shows in them by day and none at night.",
      "The curled top of the board beside the oven is plainly rounded, and the lines on the chests and the pattern on the towel are left out.",
      "The smoke itself is not shown, only what it has blackened.",
      "The corner post stands 0.05 to 0.1 m further from the oven than measured, so that it can be seen on its own.",
      "The icons are dark panels with a pale halo and no face.",
    ],
    guessed: [
      "The far end of the roof as a full hip: the photograph shows only that the ridge comes down there.",
      "The back of the house and the cold room's end wall, which no picture shows. The plan has no opening there but a slit over the bed.",
      "The front doorway's height, 1.88 m, and its two leaves. On the plan it is 1.5 m wide.",
      "The cold room's floor of stamped earth, 0.28 m above the ground.",
      "How deep the hearth is under its hood, 0.5 m.",
      "The small thing on the plan between the table and the bench is read as a stand for a burning splint.",
      "The cradle's place, and its pole over the beam.",
      "The holy corner's shelf and cloth. The plan shows only the empty corner.",
      "The spinning wheel, the tubs, the sack, the firewood and the lantern in the cold room.",
      "That a little daylight comes in under the cold room's eaves, since it has no window.",
      "The colours of the clay, the wood, the bowls and the bedding: every picture is black and white.",
    ],
    shared: ["How the icons are hinted at, and how the tubs, the hung cloth and the fieldstones are drawn, as in the house with two heated rooms."],
    tooNew: "The shingle roof, which spread in Setomaa only after 1900: take thatch. The rest suits 1900 and 1875 too.",
  },
  coverings: ["thatch", "shingle", "plank"],
  front: 0,
  log: LOG,
  roof: ROOF,
  parts: [
    {
      name: "foot",
      draw: () => drawings(foot()),
      boxes: [
        solidBox([WEST - 0.5, 0, SIDE], [EAST + 0.5, BANK.high, SIDE + 0.5]),
        solidBox([WEST - 0.5, 0, -SIDE - 0.5], [EAST + 0.5, BANK.high, -SIDE]),
        solidBox([WEST - 0.5, 0, -SIDE], [WEST, BANK.high, SIDE]),
        solidBox([EAST, 0, -SIDE], [EAST + 0.5, BANK.high, SIDE]),
        solidBox([SLAB.x[0], 0, SLAB.z[0]], [SLAB.x[1], SLAB.top, SLAB.z[1]]),
      ],
      hiddenFrom: [],
    },
    { name: "floor-heated", draw: () => drawings(heatedFloor()), boxes: [solidBox([WEST, 0, -SIDE], [MID, FLOOR, SIDE])], hiddenFrom: [] },
    { name: "floor-cold", draw: () => drawings(coldFloor()), boxes: [solidBox([MID, 0, -SIDE], [EAST, COLD, SIDE]), solidBox([STEP.x[0], COLD, STEP.z[0]], [STEP.x[1], STEP.top, STEP.z[1]])], hiddenFrom: [] },
    wallPart("wall-front-heated", WALLS.frontHeated),
    wallPart("wall-front-cold", WALLS.frontCold, frontPost.list, [frontPost.box]),
    wallPart("wall-back-heated", WALLS.backHeated),
    wallPart("wall-back-cold", WALLS.backCold, [...backPost.list, ...whisks(), ...coat()], [backPost.box]),
    wallPart("wall-west", WALLS.west, holyCorner()),
    wallPart("wall-east", WALLS.east),
    wallPart("wall-inner", WALLS.inner, [...dishShelf(), ...lantern()], // Its box stays thin, so that the wall still hides from the room it stands in front of.
      [solidBox([IN.x1 - 0.13, F(0.98), 1.4], [IN.x1, F(1.76), 2.42])]),
    { name: "ceiling", draw: () => drawings(ceiling()), boxes: [solidBox([WEST, CEILING, -SIDE], [MID, CEILING + 0.17, SIDE])] },
    {
      // The roof with both gables and what closes the walls up to it: all of it hides together.
      name: "roof",
      pieces: { roof: ROOF, walls: GABLES },
      draw: (covering) => drawings([...overWalls(), ...(covering === "thatch" ? vergePoles() : [])]),
      boxes: [
        ...roofBoxes(ROOF),
        ...[0, 1, 2].map((i) => {
          const [low, high] = [2.95 + 0.7 * i, 2.95 + 0.7 * (i + 1)];
          const deep = SIDE * (1 - (i + 0.5) / 3.2);
          return solidBox([WEST - R, low, -deep], [WEST + R, high, deep]);
        }),
      ],
      solid: false,
      hiddenFrom: ALL,
    },
    things("oven", () => [...oven(), ...fire(), ...forks(), ...cornerPost()], [
      solidBox([OVEN.x0, FLOOR, OVEN.back], [OVEN.x1, F(OVEN.high), OVEN.hood]),
      solidBox([OVEN.x0, FLOOR, OVEN.hood], [OVEN.x1, F(1.9), OVEN.face]),
      solidBox([OVEN.x0 - 0.28, FLOOR, -1.62], [OVEN.x0, F(0.47), OVEN.face - 0.03]),
      solidBox([-0.62, FLOOR, OVEN.face], [-0.3, F(1.2), -0.32]),
      solidBox([CORNER.x[0] - 0.08, FLOOR, CORNER.z[0]], [CORNER.x[1] + 0.08, F(1.86), CORNER.z[1] + 0.06]),
    ]),
    { name: "poles", draw: () => drawings(poles()), boxes: [solidBox([IN.x0, F(1.9), CORNER.z[0]], [-1.84, F(2.1), CORNER.z[1]])], solid: false, hiddenFrom: [] },
    things("bed-corner", bedCorner, [solidBox([IN.x0, FLOOR, BED.z[0]], [BED.x[1], F(BED.high + 0.06), BED.z[1]])]),
    things("furniture-heated", () => {
      const list: List = [...table(), ...dishCorner(), ...splint()];
      wallBench(list, [IN.x0 + 0.01, BED.z[1] + 0.06], [IN.x0 + 0.35, IN.z1 - 0.01]);
      wallBench(list, [IN.x0 + 0.36, IN.z1 - 0.33], [IN.x1 - 0.01, IN.z1 - 0.01]);
      return list;
    }, [
      solidBox([IN.x0, FLOOR, BED.z[1]], [IN.x0 + 0.35, F(0.51), IN.z1]),
      solidBox([IN.x0, FLOOR, IN.z1 - 0.33], [IN.x1, F(0.51), IN.z1]),
      solidBox([TABLE.x[0], FLOOR, TABLE.z[0]], [TABLE.x[1], F(TABLE.high), TABLE.z[1]]),
      solidBox([-0.78, FLOOR, 1.22], [IN.x1, F(0.68), 2.12]),
      solidBox([SPLINT.x - 0.1, FLOOR, SPLINT.z - 0.1], [SPLINT.x + 0.1, F(SPLINT.high), SPLINT.z + 0.1]),
    ]),
    things("cradle", cradle, [solidBox([CRADLE.x - 0.23, F(CRADLE.low), CRADLE.z - 0.42], [CRADLE.x + 0.23, F(CRADLE.low + 0.3), CRADLE.z + 0.42])]),
    things("things-cold", () => [...chests(), ...spinningWheel(), ...stores()], [
      solidBox([CHESTS.ridge.x[0], COLD, CHESTS.ridge.z[0]], [CHESTS.ridge.x[1], COLD + 0.87, CHESTS.ridge.z[1]]),
      solidBox([CHESTS.flat.x[0], COLD, CHESTS.flat.z[0]], [CHESTS.flat.x[1], COLD + 0.78, CHESTS.flat.z[1]]),
      solidBox([WHEEL[0] - 0.34, COLD, WHEEL[2] - 0.18], [WHEEL[0] + 0.38, COLD + 0.98, WHEEL[2] + 0.18]),
      solidBox([4.24, COLD, -2.4], [4.86, COLD + 0.62, -1.84]),
      solidBox([4.24, COLD, -1.7], [4.78, COLD + 0.42, -1.2]),
      solidBox([3.82, COLD, -2.42], [4.24, COLD + 0.56, -2]),
      solidBox([2.58, COLD, -2.44], [3.04, COLD + 0.4, -1.94]),
      solidBox([WOODPILE.x[0], COLD, WOODPILE.z[0]], [WOODPILE.x[1] + 0.04, COLD + 0.7, WOODPILE.z[1]]),
    ]),
    things("ladder", ladder, [solidBox([0.75, COLD, LADDER.z[0] - 0.06], [LADDER.foot + 0.04, COLD + 1.45, LADDER.z[1] + 0.06]), solidBox([wall0, COLD + 1.2, LADDER.z[0] - 0.06], [0.75, LADDER.top, LADDER.z[1] + 0.06])]),
  ],
  rooms: [
    { name: "cold", area: { x: [MID, EAST], z: [-SIDE, SIDE] }, floor: COLD, ceiling: 2.95 },
    { name: "heated", area: { x: [WEST, MID], z: [-SIDE, SIDE] }, floor: FLOOR, ceiling: CEILING },
  ],
  doorways: [
    { name: "entrance", panel: panelOf(ENTRANCE), into: "cold", door: { leaves: 2, board: 0.25, colour: "#6f6350" } },
    { name: "inner-door", panel: panelOf(INNER), into: "heated", from: "cold", door: { board: 0.26, colour: "#6d5b45" } },
  ],
  lights: [
    // The two windows by the corner in one light. The one over the inner doorway falls on the oven's top, which is black without it.
    { name: "windows", room: "heated", at: [-3.6, 1.85, 1.3], colour: "#dfe6ee", strength: 14, reach: 9, window: true },
    { name: "over-the-oven", room: "heated", at: [-0.17, F(2.1), -0.35], colour: "#ffc07a", strength: 5, reach: 5 },
    { name: "hearth", room: "heated", at: [FIRE.x - 0.05, F(1.0), -0.12], colour: "#ff9a52", strength: 9, reach: 10 },
    { name: "splint", room: "heated", at: [SPLINT.x + 0.24, F(SPLINT.high + 0.3), SPLINT.z - 0.1], colour: "#ffb869", strength: 7, reach: 9 },
    { name: "front-door", room: "cold", at: [3.02, 1.6, 1.75], colour: "#dfe6ee", strength: 8, reach: 8, window: true, doorway: "entrance" },
    { name: "eaves", room: "cold", at: [2.6, 2.6, -0.4], colour: "#d5dade", strength: 9, reach: 9, window: true },
    { name: "lantern", room: "cold", at: [LANTERN[0] + 0.95, LANTERN[1] + 0.25, LANTERN[2] - 0.4], colour: "#ffc07a", strength: 13, reach: 12 },
  ],
};
