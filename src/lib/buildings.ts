// The Seto farm buildings, a farmhouse, a granary and a sauna, as data, and the rules that lay out
// their logs and roofs. Pure, so the rules can be tested. src/world/HeritageBuildings.tsx builds
// them in the game's surfaces, and assets/heritage/CREDITS.md records the sources their shapes
// follow. Pending Kaisa Langer's review, like every heritage asset.
//
// Each building is laid out in its own frame: x along its length, z across it, y up, with the
// ground at y = 0. `front` turns it so its entrance faces +z, the way it stands in the yard.

export type Axis = "x" | "z";
export type Point = [number, number, number];
export type Segment = [Point, Point];

/** The logs of a building's walls: their thickness, how far each course rises, and how far they run past a corner. */
export interface LogStyle {
  diameter: number;
  rise: number;
  overhang: number;
}

/** A gap in a wall, along its axis and between two heights, such as a door or a window. */
export interface Opening {
  from: number;
  to: number;
  bottom: number;
  top: number;
}

/** A wall of horizontal logs, along `axis`, standing where the other axis is `at`. */
export interface Wall {
  axis: Axis;
  at: number;
  /** Where it runs along its axis, between the axes of the walls it meets. */
  from: number;
  to: number;
  /** The height its lowest log rests on. */
  base: number;
  courses: number;
  /** In courses: half a course higher than the walls it crosses, so the corners interlock. */
  offset: 0 | 0.5;
  /** Whether its logs run past each end, as they do at a corner. Both by default. */
  ends?: [boolean, boolean];
  openings?: Opening[];
  /** A log gable over it: courses go on above `courses`, each cut short to stay under the roof. */
  gable?: boolean;
}

/** One log: along `axis`, where the other axis is `at`, from `from` to `to`, its centre at height `y`. */
export interface Log {
  axis: Axis;
  at: number;
  from: number;
  to: number;
  y: number;
}

/**
 * A thatched roof over a rectangle centred on (`cx`, `cz`), `length` along x and `depth` along z,
 * overhangs included. Its long faces rise from the eaves at `eave` to the ridge at `ridge`.
 * `gablet` shapes its ends: 0 is a hipped end, 1 a gable, and a value between a hip with a small
 * gable at its top, the share of the depth that gable spans. Its faces all have the same pitch.
 * `thatch` is the thickness of the thatch at its edges.
 */
export interface Roof {
  cx: number;
  cz: number;
  length: number;
  depth: number;
  eave: number;
  ridge: number;
  gablet: number;
  thatch: number;
}

export interface RoofShape {
  /** The roof's underside as convex polygons, wound so each faces up and out. */
  faces: Point[][];
  /** The edges the thatch rolls over: eaves, hips, the ridge, and the verges of the gables. */
  eaves: Segment[];
  hips: Segment[];
  ridge: Segment;
  verges: Segment[];
  /** The upright triangles at each end under a gable or gablet, boarded in. */
  gables: Point[][];
}

const MIN_LOG = 0.12;

function subtract(spans: [number, number][], cut: [number, number]): [number, number][] {
  const out: [number, number][] = [];
  for (const [a, b] of spans) {
    if (cut[1] <= a || cut[0] >= b) {
      out.push([a, b]);
      continue;
    }
    if (cut[0] > a) out.push([a, cut[0]]);
    if (cut[1] < b) out.push([cut[1], b]);
  }
  return out;
}

/** The height of the centre of a wall's course `k`, counted from 0 at the bottom. */
export function courseHeight(wall: Wall, log: LogStyle, k: number): number {
  return wall.base + (k + wall.offset) * log.rise + log.diameter / 2;
}

/** The height of the top of a wall's highest full course. */
export function wallTop(wall: Wall, log: LogStyle): number {
  return courseHeight(wall, log, wall.courses - 1) + log.diameter / 2;
}

/**
 * The logs of a wall: one per course, running past the corners, split around its openings. A log
 * whose centre lies within an opening's height is cut at the opening's sides; pieces shorter than
 * 12 cm are left out. A gable's courses go on above, each as long as the roof leaves room for.
 */
export function wallLogs(wall: Wall, log: LogStyle, roof?: Roof): Log[] {
  const [startEnd, endEnd] = wall.ends ?? [true, true];
  const start = wall.from - (startEnd ? log.overhang : 0);
  const end = wall.to + (endEnd ? log.overhang : 0);
  const logs: Log[] = [];
  const place = (y: number, spans: [number, number][]) => {
    for (const o of wall.openings ?? []) if (y >= o.bottom && y <= o.top) spans = subtract(spans, [o.from, o.to]);
    for (const [from, to] of spans) if (to - from >= MIN_LOG) logs.push({ axis: wall.axis, at: wall.at, from, to, y });
  };
  for (let k = 0; k < wall.courses; k++) place(courseHeight(wall, log, k), [[start, end]]);
  if (wall.gable && roof) {
    // A gable stands across the ridge: its half-width at a height is where the roof comes down to it.
    const centre = wall.axis === "z" ? roof.cz : roof.cx;
    const half = wall.axis === "z" ? roof.depth / 2 : roof.length / 2;
    for (let k = wall.courses; ; k++) {
      const y = courseHeight(wall, log, k);
      const room = (half * (roof.ridge - (y + log.diameter / 2))) / (roof.ridge - roof.eave) - log.diameter / 2;
      if (room < MIN_LOG / 2) break;
      place(y, [[centre - room, centre + room]]);
    }
  }
  return logs;
}

function plane(origin: Point, a: Point, b: Point): { n: Point; d: number } {
  const u = [a[0] - origin[0], a[1] - origin[1], a[2] - origin[2]];
  const v = [b[0] - origin[0], b[1] - origin[1], b[2] - origin[2]];
  const n: Point = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
  return { n, d: n[0] * origin[0] + n[1] * origin[1] + n[2] * origin[2] };
}

/** The normal of a polygon, by Newell's method, not normalised. */
export function polygonNormal(p: Point[]): Point {
  const n: Point = [0, 0, 0];
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!;
    const b = p[(i + 1) % p.length]!;
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return n;
}

/** How far a polygon's corners stray from the plane of its first three, at most. */
export function planarity(p: Point[]): number {
  if (p.length < 4) return 0;
  const { n, d } = plane(p[0]!, p[1]!, p[2]!);
  const len = Math.hypot(...n);
  return Math.max(...p.map((q) => Math.abs(n[0] * q[0] + n[1] * q[1] + n[2] * q[2] - d) / len));
}

function dedupe(p: Point[]): Point[] {
  const out: Point[] = [];
  for (const q of p) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(q[0] - last[0], q[1] - last[1], q[2] - last[2]) > 1e-6) out.push(q);
  }
  const first = out[0];
  const last = out[out.length - 1];
  if (first && last && out.length > 1 && Math.hypot(first[0] - last[0], first[1] - last[1], first[2] - last[2]) < 1e-6) out.pop();
  return out;
}

/** The roof's ends: where its gablets stand, how high their bases are, and how wide. */
function roofEnds(r: Roof) {
  const halfL = r.length / 2;
  const halfD = r.depth / 2;
  const f = Math.min(1, Math.max(0, r.gablet));
  const dg = f * halfD;
  // The hip has the long faces' pitch, so it runs in as far as it rises.
  const hipRun = halfD - dg;
  const g = halfL - hipRun;
  const hg = r.eave + (r.ridge - r.eave) * (1 - f);
  return { halfL, halfD, f, dg, hipRun, g, hg };
}

/** The faces and edges of a roof. */
export function roofShape(r: Roof): RoofShape {
  const { halfL, halfD, f, dg, g, hg } = roofEnds(r);
  const at = (x: number, y: number, z: number): Point => [r.cx + x, y, r.cz + z];
  const faces: Point[][] = [];
  const hips: Segment[] = [];
  const verges: Segment[] = [];
  const gables: Point[][] = [];
  for (const s of [1, -1]) {
    // A long face: from the eave up to the gablets' bases, then on to the ridge between them.
    const lower = dedupe([at(-halfL, r.eave, s * halfD), at(halfL, r.eave, s * halfD), at(g, hg, s * dg), at(-g, hg, s * dg)]);
    const upper = dedupe([at(-g, hg, s * dg), at(g, hg, s * dg), at(g, r.ridge, 0), at(-g, r.ridge, 0)]);
    for (const face of [lower, upper]) if (face.length >= 3) faces.push(s === 1 ? face : face.reverse());
  }
  for (const t of [1, -1]) {
    if (f < 1) {
      const hip = dedupe([at(t * halfL, r.eave, -halfD), at(t * halfL, r.eave, halfD), at(t * g, hg, dg), at(t * g, hg, -dg)]);
      faces.push(t === 1 ? hip.reverse() : hip);
      for (const s of [1, -1]) hips.push([at(t * halfL, r.eave, s * halfD), at(t * g, hg, s * dg)]);
    }
    if (f > 0) {
      gables.push([at(t * g, hg, -dg), at(t * g, hg, dg), at(t * g, r.ridge, 0)]);
      for (const s of [1, -1]) verges.push([at(t * g, hg, s * dg), at(t * g, r.ridge, 0)]);
    }
  }
  const eaves: Segment[] = [
    [at(-halfL, r.eave, halfD), at(halfL, r.eave, halfD)],
    [at(-halfL, r.eave, -halfD), at(halfL, r.eave, -halfD)],
  ];
  if (f < 1) {
    eaves.push([at(halfL, r.eave, -halfD), at(halfL, r.eave, halfD)], [at(-halfL, r.eave, -halfD), at(-halfL, r.eave, halfD)]);
  }
  return { faces, eaves, hips, ridge: [at(-g, r.ridge, 0), at(g, r.ridge, 0)], verges, gables };
}

/** The height of a roof's underside over a point in the building's frame, or null outside it. */
export function roofHeightAt(r: Roof, x: number, z: number): number | null {
  const { halfL, halfD, hipRun, g } = roofEnds(r);
  const dx = Math.abs(x - r.cx);
  const dz = Math.abs(z - r.cz);
  if (dx > halfL || dz > halfD) return null;
  const pitch = (r.ridge - r.eave) / halfD;
  const long = r.eave + pitch * (halfD - dz);
  if (dx <= g || hipRun <= 0) return long;
  return Math.min(long, r.eave + pitch * (halfL - dx));
}

/**
 * A roof over a building's walls, reaching `overhang` past their axes on every side, at `pitch`
 * (rise over run). It sits as low as it can while its underside clears the top of every log by
 * `clearance`, the log ends that run past the corners included.
 */
export function roofOver(
  walls: Wall[],
  log: LogStyle,
  o: { overhang: number; pitch: number; gablet: number; thatch: number; clearance?: number },
): Roof {
  const xs = walls.flatMap((w) => (w.axis === "x" ? [w.from, w.to] : [w.at]));
  const zs = walls.flatMap((w) => (w.axis === "z" ? [w.from, w.to] : [w.at]));
  const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const depth = maxZ - minZ + 2 * o.overhang;
  // Laid out with its eave at 0, the roof's height over a point is how far it rises from the eave
  // there, so the eave has to be at least each log's top less that rise.
  const draft: Roof = { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, length: maxX - minX + 2 * o.overhang, depth, eave: 0, ridge: (depth / 2) * o.pitch, gablet: o.gablet, thatch: o.thatch };
  let eave = -Infinity;
  for (const w of walls) {
    for (const l of wallLogs({ ...w, gable: false }, log)) {
      for (const along of [l.from, (l.from + l.to) / 2, l.to]) {
        for (const side of [-log.diameter / 2, log.diameter / 2]) {
          const [x, z] = l.axis === "x" ? [along, l.at + side] : [l.at + side, along];
          const rise = roofHeightAt(draft, x, z);
          if (rise !== null) eave = Math.max(eave, l.y + log.diameter / 2 + (o.clearance ?? 0.04) - rise);
        }
      }
    }
  }
  return { ...draft, eave, ridge: eave + draft.ridge };
}

/** A board panel on a wall: a door, a shutter or the like, along `axis` at `at`, facing `facing`. */
export interface Panel {
  axis: Axis;
  at: number;
  /** +1 if it faces the positive side of the other axis, -1 the negative. */
  facing: 1 | -1;
  from: number;
  to: number;
  bottom: number;
  top: number;
}

/** An axis-aligned box in the building's frame: a plinth, a floor, a collider. */
export interface Box {
  min: Point;
  max: Point;
}

export type BuildingId = "heritage_farmhouse" | "heritage_granary" | "heritage_sauna";

export interface Building {
  id: BuildingId;
  log: LogStyle;
  walls: Wall[];
  roof: Roof;
  doors: Panel[];
  windows: Panel[];
  /** Fieldstone under the walls. */
  plinths: Box[];
  /** Boulders the walls rest on, at their corners: centre and radius. */
  stones: { at: Point; r: number }[];
  /** Board floors outside the walls, such as a porch. */
  floors: Box[];
  /** Other boards: a parapet, a post, a band of upright boards. */
  boards: Box[];
  /** The rotation about y that turns its entrance to face +z. */
  front: number;
}

const between = (from: number, to: number, bottom: number, top: number): Opening => ({ from, to, bottom, top });

// The farmhouse follows the 1912 photographs of a house from its yard and of the Tsängu farm, and
// Richard Indreko's 1924 drawing of the Sillaotsa farm: one storey of round logs on a fieldstone
// plinth, the corners' log ends showing, a thick thatched roof that hangs low over the yard side,
// hipped with a small gable at the top of each end, and an open gallery set into the yard side,
// raised to the plinth's height behind a board parapet, with the door at its back.
function farmhouse(): Building {
  const log: LogStyle = { diameter: 0.24, rise: 0.215, overhang: 0.26 };
  const base = 0.4;
  const [x0, x1, z0, z1] = [-4.8, 4.8, -2.9, 2.9];
  // The gallery, set into the yard side between two log walls.
  const [g0, g1, gz] = [-3.6, -0.8, 1.4];
  const door = between(-2.55, -1.7, base, 2.15);
  const walls: Wall[] = [
    { axis: "x", at: z0, from: x0, to: x1, base, courses: 11, offset: 0 },
    {
      axis: "x",
      at: z1,
      from: x0,
      to: x1,
      base,
      courses: 11,
      offset: 0,
      // Its logs run past the gallery's walls as they run past a corner.
      openings: [between(g0 + log.overhang, g1 - log.overhang, 0, 99), between(0.6, 1.4, 1.2, 2.05), between(2.8, 3.6, 1.2, 2.05)],
    },
    { axis: "z", at: x0, from: z0, to: z1, base, courses: 10, offset: 0.5 },
    { axis: "z", at: x1, from: z0, to: z1, base, courses: 10, offset: 0.5, openings: [between(-0.4, 0.4, 1.2, 2.0)] },
    // The gallery's back wall, with the door, and its two side walls.
    { axis: "x", at: gz, from: g0, to: g1, base, courses: 11, offset: 0, openings: [door] },
    { axis: "z", at: g0, from: gz, to: z1, base, courses: 10, offset: 0.5 },
    { axis: "z", at: g1, from: gz, to: z1, base, courses: 10, offset: 0.5 },
  ];
  const roof = roofOver(walls, log, { overhang: 0.75, pitch: 1, gablet: 0.3, thatch: 0.17 });
  const window = (at: number, axis: Axis, facing: 1 | -1, o: Opening): Panel => ({ axis, at, facing, ...o });
  // The gallery's parapet runs from its left wall to the post by the way in, at its right, which
  // leaves room for Elli between the post and the front wall's log ends.
  const floor = base + 0.05;
  const post = g1 - 1.15;
  const postTop = roofHeightAt(roof, post, z1 + 0.1)! - 0.02;
  return {
    id: "heritage_farmhouse",
    log,
    walls,
    roof,
    doors: [{ axis: "x", at: gz, facing: 1, ...door }],
    windows: [window(z1, "x", 1, between(0.6, 1.4, 1.2, 2.05)), window(z1, "x", 1, between(2.8, 3.6, 1.2, 2.05)), window(x1, "z", 1, between(-0.4, 0.4, 1.2, 2.0))],
    plinths: [{ min: [x0 - 0.18, 0, z0 - 0.18], max: [x1 + 0.18, base, z1 + 0.18] }],
    // A step up to the gallery, by the way in.
    stones: [{ at: [g1 - 0.65, 0.08, z1 + 0.5], r: 0.32 }],
    floors: [{ min: [g0, base, gz], max: [g1, floor, z1 + 0.16] }],
    boards: [
      { min: [g0 + log.diameter / 2, floor, z1 + 0.02], max: [post, floor + 0.85, z1 + 0.08] },
      { min: [post, floor, z1 + 0.0], max: [post + 0.12, postTop, z1 + 0.12] },
    ],
    front: 0,
  };
}

// The granary follows Indreko's 1924 drawing of the end of the M. Ruusi farm's granary: round logs
// on corner stones, the gable built of logs up to the ridge, a steep roof reaching out over the
// gable end, the door in the middle of that end, and above it, at the eaves, a band of upright
// boards with a loft door in the gable over it.
function granary(): Building {
  const log: LogStyle = { diameter: 0.23, rise: 0.21, overhang: 0.24 };
  const base = 0.35;
  const [x0, x1, z0, z1] = [-2.3, 2.3, -2.0, 2.0];
  const door = between(-0.45, 0.45, 0, 1.75);
  const loft = between(-0.3, 0.3, 2.55, 3.2);
  const walls: Wall[] = [
    { axis: "x", at: z0, from: x0, to: x1, base, courses: 8, offset: 0 },
    { axis: "x", at: z1, from: x0, to: x1, base, courses: 8, offset: 0 },
    { axis: "z", at: x0, from: z0, to: z1, base, courses: 7, offset: 0.5, gable: true },
    { axis: "z", at: x1, from: z0, to: z1, base, courses: 7, offset: 0.5, gable: true, openings: [door, loft] },
  ];
  const roof = roofOver(walls, log, { overhang: 0.55, pitch: 1.05, gablet: 1, thatch: 0.13 });
  const corners: Point[] = [
    [x0, 0.16, z0],
    [x0, 0.16, z1],
    [x1, 0.16, z0],
    [x1, 0.16, z1],
    [0, 0.14, z0],
    [0, 0.14, z1],
  ];
  // The band of upright boards across the end, at the eaves, over the door.
  const face = x1 + log.diameter / 2;
  const slats: Box[] = [];
  for (let z = -1.75; z < 1.75; z += 0.25) slats.push({ min: [face, 1.85, z], max: [face + 0.04, 2.4, z + 0.13] });
  slats.push({ min: [face + 0.04, 2.3, -1.85], max: [face + 0.08, 2.38, 1.85] }, { min: [face + 0.04, 1.86, -1.85], max: [face + 0.08, 1.94, 1.85] });
  return {
    id: "heritage_granary",
    log,
    walls,
    roof,
    doors: [
      { axis: "z", at: x1, facing: 1, ...door, bottom: base },
      { axis: "z", at: x1, facing: 1, ...loft },
    ],
    windows: [],
    plinths: [],
    stones: corners.map((at) => ({ at, r: 0.3 })),
    floors: [],
    boards: slats,
    // Its door is in the gable at +x.
    front: -Math.PI / 2,
  };
}

// The sauna follows Indreko's 1924 drawing of the Piirikivi farm's sauna: a low building of round
// logs on stones, under a thatched hipped roof, its long walls running on past the end wall with
// the door to make an open porch with a board floor.
function sauna(): Building {
  const log: LogStyle = { diameter: 0.22, rise: 0.205, overhang: 0.22 };
  const base = 0.25;
  const [x0, x1, z0, z1] = [-2.3, 2.6, -1.5, 1.5];
  // The end wall with the door stands back from the porch's open end at x1.
  const xd = 1.4;
  const door = between(-0.4, 0.4, 0, 1.6);
  const walls: Wall[] = [
    { axis: "x", at: z0, from: x0, to: x1, base, courses: 8, offset: 0, ends: [true, false] },
    { axis: "x", at: z1, from: x0, to: x1, base, courses: 8, offset: 0, ends: [true, false] },
    { axis: "z", at: x0, from: z0, to: z1, base, courses: 7, offset: 0.5 },
    { axis: "z", at: xd, from: z0, to: z1, base, courses: 7, offset: 0.5, openings: [door] },
  ];
  const roof = roofOver(walls, log, { overhang: 0.5, pitch: 0.84, gablet: 0, thatch: 0.14 });
  const corners: Point[] = [
    [x0, 0.1, z0],
    [x0, 0.1, z1],
    [x1, 0.1, z0],
    [x1, 0.1, z1],
    [xd, 0.1, z0],
    [xd, 0.1, z1],
  ];
  return {
    id: "heritage_sauna",
    log,
    walls,
    roof,
    doors: [{ axis: "z", at: xd, facing: 1, ...door, bottom: base }],
    windows: [],
    plinths: [],
    stones: corners.map((at) => ({ at, r: 0.22 })),
    floors: [{ min: [xd, base, z0 + 0.1], max: [x1, base + 0.05, z1 - 0.1] }],
    boards: [],
    // Its porch opens at +x.
    front: -Math.PI / 2,
  };
}

/** The heritage buildings, by id. */
export const BUILDINGS: Record<BuildingId, Building> = {
  heritage_farmhouse: farmhouse(),
  heritage_granary: granary(),
  heritage_sauna: sauna(),
};

/** Every log of a building. */
export function buildingLogs(b: Building): Log[] {
  return b.walls.flatMap((w) => wallLogs(w, b.log, b.roof));
}

/** The extent of a stone as it is drawn: a rock 1.2 r long, r deep and 0.7 r high about its centre. */
export function stoneBox(s: { at: Point; r: number }): Box {
  const [x, y, z] = s.at;
  return { min: [x - 1.2 * s.r, 0, z - s.r], max: [x + 1.2 * s.r, y + 0.7 * s.r, z + s.r] };
}

/**
 * The solid parts of a building, for colliders: each wall as a box, with a gap where an opening runs
 * its full height, as the gallery's does, but with its doors and windows closed, so no one goes
 * inside; and its plinths, floors, boards and stones, to stand on or walk round.
 */
export function solids(b: Building): Box[] {
  const r = b.log.diameter / 2;
  const walls = b.walls.flatMap((w): Box[] => {
    const top = wallTop(w, b.log);
    const gaps = (w.openings ?? []).filter((o) => o.bottom <= w.base && o.top >= top).sort((a, c) => a.from - c.from);
    const spans: [number, number][] = [];
    let from = w.from - r;
    for (const g of gaps) {
      spans.push([from, g.from]);
      from = g.to;
    }
    spans.push([from, w.to + r]);
    return spans
      .filter(([a, c]) => c > a)
      .map(([a, c]): Box => (w.axis === "x" ? { min: [a, w.base, w.at - r], max: [c, top, w.at + r] } : { min: [w.at - r, w.base, a], max: [w.at + r, top, c] }));
  });
  return [...walls, ...b.plinths, ...b.floors, ...b.boards, ...b.stones.map(stoneBox)];
}

/** A rectangle on the ground, in the yard's frame. */
export interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Where a building stands: its centre in the yard and its rotation about y. */
export interface Placement {
  x: number;
  z: number;
  rotation: number;
}

/** Turns a point of a building's frame by `rotation` about y and moves it to `x`, `z`. */
export function toYard(p: Placement, x: number, z: number): [number, number] {
  const c = Math.cos(p.rotation);
  const s = Math.sin(p.rotation);
  return [p.x + x * c + z * s, p.z - x * s + z * c];
}

/** The ground a building covers, roof and log ends included, where it stands. */
export function footprint(b: Building, at: Placement = { x: 0, z: 0, rotation: 0 }): Rect {
  const r = b.roof;
  const corners: [number, number][] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) corners.push(toYard(at, r.cx + (sx * r.length) / 2, r.cz + (sz * r.depth) / 2));
  for (const l of buildingLogs(b)) {
    for (const along of [l.from, l.to]) corners.push(toYard(at, l.axis === "x" ? along : l.at, l.axis === "x" ? l.at : along));
  }
  const xs = corners.map((c) => c[0]);
  const zs = corners.map((c) => c[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

/**
 * Where the buildings stand with ?heritage: in a row behind the side lane, east of the clearing,
 * and the sauna on its own to the west, each with its entrance towards the lane. A farmyard stage
 * will place them instead; until then they stand where the clearing leaves room.
 */
export const HERITAGE_YARD: Record<BuildingId, Placement> = {
  heritage_farmhouse: { x: 17.2, z: -6.7, rotation: BUILDINGS.heritage_farmhouse.front },
  heritage_granary: { x: 27.0, z: -6.2, rotation: BUILDINGS.heritage_granary.front },
  heritage_sauna: { x: -16.0, z: -6.0, rotation: BUILDINGS.heritage_sauna.front },
};

/** Where the textile rail with the belt and shirt patterns stands with ?heritage, between the farmhouse and the granary. */
export const TEXTILE_RAIL: Placement = { x: 23.9, z: -2.4, rotation: 0 };

/** How far the forest keeps back from a building's footprint. */
export const YARD_MARGIN = 1.6;

/** The ground each building covers with ?heritage, where no grass grows through its floors. */
export function yardFootprints(): Rect[] {
  return (Object.keys(HERITAGE_YARD) as BuildingId[]).map((id) => footprint(BUILDINGS[id], HERITAGE_YARD[id]));
}

/** The rectangles the forest keeps clear of trees and bushes with ?heritage, so the buildings stand free. */
export function yardClearings(margin = YARD_MARGIN): Rect[] {
  return yardFootprints().map((f) => ({ minX: f.minX - margin, maxX: f.maxX + margin, minZ: f.minZ - margin, maxZ: f.maxZ + margin }));
}

export function inRect(r: Rect, x: number, z: number): boolean {
  return x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;
}
