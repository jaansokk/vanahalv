// The large hay barn (küün) that stands outside the yard: by far the largest room of the farm, long
// and high, with three wide doors in its front and a way for carts straight through it. It follows
// the old barn at Treski, Setomaa: one half on a wall of fieldstone and mortar, the other of logs
// down to the ground, a steep roof, and inside it posts, beams and leaning struts, open to the
// ridge. The doors follow a cattle shed and hay barn from Karula, and the hay a barn drawn in a
// Votic village: neither of these is from Setomaa.
//
// Shapes only: no photograph or drawing is copied. Pending an expert's review, like every heritage
// asset: never for villains.
//
// x runs along its length, with the row of doors at +z. The stone half and the hay lie at -x, the
// cart's way goes through near x = 4. What stands beyond it is low, so that a side view sees over it.
// ./looseLogs.ts makes the walls, ./stonework.ts the stone, and ./hay.ts the hay.

import { TorusGeometry, Vector3, type BufferGeometry } from "three";
import { roofHeightAt, wallTop, type Panel, type Point, type Roof, type Wall } from "../buildings";
import { hash3 } from "../random";
import { roofBoxes, type BuildingPart, type PartBox, type WalkIn } from "./building";
import { COVERINGS } from "./coverings";
import type { DoorLook } from "./door";
import { hayInside, hayPressed, hayStalks, hayTop, lumps, Straw, type HayHeap } from "./hay";
import { fork, rake, scythe } from "./hayShed";
import { bar, drawings, solidBox, stone, tub, type List } from "./house";
import { looseLogs, type LooseLogs, type LooseOptions } from "./looseLogs";
import { board, polygons, rod, tint } from "./shapes";
import { blockStone, mortarWall, OUTSIDE, stones, type Laying, type WallFrame } from "./stonework";

// Measures, in metres.

const LOG: LooseLogs = { diameter: 0.185, rise: 0.21, overhang: 0.2, through: 0.15 };
const R = 0.075;
/** The axes of the end walls and of the long ones, and their inner faces. */
const HX = 9;
const HZ = 3.7;
const [IX, IZ] = [HX - R, HZ - R];
const FLOOR = 0.1;
/** What the logs lie on: low stones in the one half, a wall of stone in the other. They meet at the joint. */
const LOW = 0.3;
const STONE = 0.93;
const JOINT = -0.55;

const gate = (facing: 1 | -1): Panel => ({ axis: "x", at: facing * HZ, facing, from: 2.7, to: 5.4, bottom: FLOOR, top: 2.5 });
const GATE = { front: gate(1), back: gate(-1) } as const;
/** The two doors that stay shut, and the two hatches beside them. */
const SHUT = [{ from: -7.6, to: -5.5, bottom: 0.12, top: 2.05 }, { from: -4.1, to: -2, bottom: 0.12, top: 2.05 }] as const;
const HATCHES = [{ from: -5.26, to: -4.6, bottom: 1.62, top: 2.04 }, { from: -1.76, to: -1.12, bottom: 1.75, top: 2.17 }] as const;
const JAMB = 0.13;
const cut = (o: { from: number; to: number; top: number }) => ({ from: o.from - JAMB, to: o.to + JAMB, bottom: 0, top: o.top + 0.12 });

const half = (side: 1 | -1, stone: boolean) =>
  ({ axis: "x", at: side * HZ, from: stone ? -HX : JOINT, to: stone ? JOINT : HX, base: stone ? STONE : LOW, courses: stone ? 9 : 12, offset: 0, ends: stone ? [true, false] : [false, true] }) satisfies Wall;
const WALLS = {
  frontStone: { ...half(1, true), openings: [...SHUT.map(cut), ...HATCHES] },
  frontLog: { ...half(1, false), openings: [cut(GATE.front)] },
  backStone: half(-1, true),
  backLog: { ...half(-1, false), openings: [cut(GATE.back)] },
  left: { axis: "z", at: -HX, from: -HZ, to: HZ, base: STONE, courses: 8, offset: 0.5 },
  right: { axis: "z", at: HX, from: -HZ, to: HZ, base: LOW, courses: 11, offset: 0.5 },
} satisfies Record<string, Wall>;
const WALL_TOP = wallTop(half(1, false), LOG);

const PITCH = 1;
const REACH = 0.5;
/** The roof's underside over the long walls' axes. */
const SEAT = WALL_TOP + 0.12;
const EAVE = SEAT - PITCH * REACH;
export const ROOF: Roof = { cx: 0, cz: 0, length: 2 * (HX + 0.6), depth: 2 * (HZ + REACH), eave: EAVE, ridge: EAVE + PITCH * (HZ + REACH), gablet: 1, thatch: 0.25 };
const under = (z: number) => roofHeightAt(ROOF, 0, z) ?? ROOF.eave;
/** The slope's length for each metre it runs. */
const SLANT = Math.hypot(1, PITCH);

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
const pole = (a: Vector3, b: Vector3, r: number, tone = 1, segments = 7, end = 0.9) => tint(rod(a, b, r, segments, r * end), tone * (0.88 + 0.24 * hash3(a.x + b.y, a.y, a.z + b.x)));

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

/** Darkens a stone, which has its tints already, by its place. */
function weathered(g: BufferGeometry, seed: number, dark = 0.78): BufferGeometry {
  const c = g.getAttribute("color");
  const by = dark + 0.26 * hash3(seed, 2, 9);
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * by, c.getY(i) * by * 0.98, c.getZ(i) * by * 0.94);
  return g;
}

// The stone under one half, and the low stones under the other.

const THICK = 0.42;
/** How far the stone stands out of the logs' axis. */
const PROUD = 0.19;
/** The back is laid like the front, with fewer chips and no bevels. */
const ROUGH: Laying = { ...OUTSIDE, tries: [70, 40, 34], out: 0.026, bevel: false };
const PLAIN: Laying = { large: [0.14, 0.28], tries: [44, 14, 0], out: 0.014 };

/** A length of the stone wall. `frame` is its outer face's, and `inner` its inner face's, where that is seen. */
function base(frame: WallFrame, inner: WallFrame | null, from: number, to: number, seed: number, lay: Laying = ROUGH): List {
  const area = { from, to, bottom: 0, high: STONE - 0.02 };
  return [
    ["mortar", tint(mortarWall(frame, from, to, -0.05, STONE + 0.015, THICK), 0.92)],
    ["granite", weathered(stones(frame, area, lay, seed), seed)],
    ...(inner ? [["granite", weathered(stones(inner, area, PLAIN, seed + 50), seed, 0.7)] as List[number]] : []),
  ];
}
const alongX = (side: 1 | -1, out: number): WallFrame => (u, y, w) => [u, y, side * (HZ + out + w)];
const longBase = (side: 1 | -1, from: number, to: number, seed: number, lay?: Laying) => base(alongX(side, PROUD), (u, y, w) => [u, y, side * (HZ + PROUD - THICK - w)], from, to, seed, lay);

/** Between the doors of the front, with a worn beam under each door. */
function frontBase(): List {
  const list: List = [];
  const ends = [-HX - PROUD, SHUT[0].from - JAMB, SHUT[0].to + JAMB, SHUT[1].from - JAMB, SHUT[1].to + JAMB, JOINT];
  for (let i = 0; i < ends.length; i += 2) list.push(...longBase(1, ends[i]!, ends[i + 1]!, 3 + i, OUTSIDE));
  for (const d of SHUT) list.push(["boardsX", bar([d.from - JAMB, -0.05, HZ - 0.14], [d.to + JAMB, d.bottom, HZ + 0.12], 0.9)]);
  return list;
}

/** Fieldstones with gaps between them under the logs' lowest course, and a dark beam behind that closes them. */
function footing(): List {
  const list: List = [];
  let i = 0;
  const lay = (x: number, z: number, w: number, d: number, high: number) =>
    // Some split, most as they came from the field.
    list.push(["granite", hash3(++i, 5, 5) > 0.6 ? weathered(stone([x, high / 2 - 0.03, z], [w * 1.12, high + 0.12, d * 1.1]), i, 0.78) : weathered(blockStone([x - w / 2, -0.12, z - d / 2], [x + w / 2, high, z + d / 2], [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], i * 3.7, 0.09), i, 0.66)]);
  for (const s of [1, -1] as const) {
    for (const [a, b] of [[JOINT + 0.02, GATE.front.from - 0.05], [GATE.front.to + 0.05, HX + 0.24]] as const)
      for (let x = a; x < b - 0.12; ) {
        const w = Math.min(b - x, 0.24 + 0.52 * hash3(x, s, 2));
        lay(x + w / 2, s * (HZ + 0.02), w * 0.96, 0.34 + 0.12 * hash3(x, s, 4), LOW - 0.05 + 0.06 * hash3(x, s, 3));
        x += w + 0.1 * hash3(x, s, 5);
      }
    list.push(["logsX", bar([JOINT, -0.05, s * HZ - 0.07], [GATE.front.from - 0.02, LOW + 0.05, s * HZ + 0.06], 0.45)], ["logsX", bar([GATE.front.to + 0.02, -0.05, s * HZ - 0.07], [HX, LOW + 0.05, s * HZ + 0.06], 0.45)]);
    // A broad beam in the gateway, level with the floor, worn by wheels.
    list.push(["boardsX", bar([GATE.front.from - 0.04, -0.05, s * (HZ - 0.2)], [GATE.front.to + 0.04, FLOOR + 0.004, s * (HZ + 0.22)], 1.25)]);
  }
  for (let z = -HZ + 0.35; z < HZ - 0.4; ) {
    const w = 0.24 + 0.5 * hash3(z, 7, 2);
    lay(HX + 0.02, z + w / 2, 0.36 + 0.1 * hash3(z, 7, 4), w * 0.96, LOW + 0.03 + 0.05 * hash3(z, 7, 3));
    z += w + 0.12 * hash3(z, 7, 5);
  }
  list.push(["logsZ", bar([HX - 0.07, -0.05, -HZ], [HX + 0.06, LOW + 0.16, HZ], 0.45)]);
  // An old log along the wall's foot, to sit on.
  list.push(["logsX", tint(rod(at(-0.2, 0.12, HZ + 0.42), at(2.35, 0.11, HZ + 0.38), 0.13, 10, 0.11), 1.2)]);
  return list;
}

// The walls.

const logs = (wall: Wall, o: Omit<LooseOptions, "inward" | "roof"> = {}): List[number] => [wall.axis === "x" ? "logsX" : "logsZ", looseLogs(wall, LOG, { inward: wall.at > 0 ? -1 : 1, sides: 8, piece: 0.9, ...o })];

/** The beam on a long wall, hewn to the roof's slope, that closes the eaves. */
function plate(side: 1 | -1): List[number] {
  const [near, far] = [HZ - 0.085, HZ + 0.085];
  const end = (x: number): Point[] => [[x, WALL_TOP - 0.03, side * near], [x, WALL_TOP - 0.03, side * far], [x, under(far) - 0.002, side * far], [x, under(near) - 0.002, side * near]];
  return ["logsX", prism(end(-HX - 0.5), end(HX + 0.5), 0.9)];
}

/** Hewn posts at the sides of a doorway and a lintel over it. */
function doorCase(side: 1 | -1, o: { from: number; to: number; bottom: number; top: number }): List {
  const [z0, z1] = [side * (HZ - R - 0.03), side * (HZ + R + 0.035)];
  const post = (a: number, b: number): List[number] => ["boards", bar([a, -0.02, z0], [b, o.top + 0.13, z1], 1.02)];
  return [post(o.from - JAMB - 0.02, o.from), post(o.to, o.to + JAMB + 0.02), ["boardsX", bar([o.from, o.top, side * (HZ - R - 0.02)], [o.to, o.top + 0.13, side * (HZ + R + 0.025)], 0.95)]];
}

/** A door of two leaves that stays shut: upright boards, iron straps to their outer posts, and a pole across them in two hooks. */
function shutDoor(o: (typeof SHUT)[number], seed: number): List {
  const list: List = [];
  const [z0, z1] = [HZ + 0.01, HZ + 0.055];
  const mid = (o.from + o.to) / 2;
  for (const [a, b] of [[o.from + 0.012, mid - 0.008], [mid + 0.008, o.to - 0.012]] as const) {
    const count = 5;
    for (let i = 0; i < count; i++) {
      const [x0, x1] = [a + ((b - a) * i) / count, a + ((b - a) * (i + 1)) / count];
      const out = 0.008 * hash3(i, seed, a);
      list.push(["boards", bar([x0 + 0.004, o.bottom + 0.015 + 0.03 * hash3(i, seed, 3), z0], [x1 - 0.004, o.top - 0.012, z1 + out], 1.02, 0.18)]);
    }
    // What shows through the joints, and the battens on the inside.
    list.push(["boards", bar([a, o.bottom + 0.05, z0 - 0.012], [b, o.top - 0.02, z0 + 0.004], 0.4)]);
    for (const h of [0.35, 1.55]) list.push(["boardsX", bar([a + 0.03, o.bottom + h, z0 - 0.05], [b - 0.03, o.bottom + h + 0.13, z0 - 0.01], 0.9)]);
    const outer = a < mid - 0.5 ? a : b;
    const inward = outer === a ? 1 : -1;
    for (const h of [0.24, 1.66]) list.push(["iron", bar([outer - inward * 0.05, o.bottom + h, z1 + 0.006], [outer + inward * 0.72, o.bottom + h + 0.05, z1 + 0.018], 1)]);
  }
  const y = o.bottom + 0.98;
  list.push(["dryWood", pole(at(o.from - 0.1, y, z1 + 0.055), at(o.to + 0.12, y + 0.02, z1 + 0.06), 0.032, 0.95, 8)]);
  for (const x of [o.from + 0.3, o.to - 0.3]) list.push(["iron", bar([x - 0.02, y - 0.06, z1], [x + 0.02, y - 0.035, z1 + 0.11], 1)], ["iron", bar([x - 0.02, y - 0.06, z1 + 0.095], [x + 0.02, y + 0.05, z1 + 0.11], 1)]);
  return list;
}

/** A hatch's frame of boards. The second one's shutter hangs open under it. */
function hatch(o: (typeof HATCHES)[number], hung: boolean): List {
  const [z0, z1] = [HZ - 0.09, HZ + 0.1];
  const list: List = [
    ["boardsX", bar([o.from - 0.05, o.bottom - 0.05, z0], [o.to + 0.05, o.bottom, z1], 1.05)],
    ["boardsX", bar([o.from - 0.05, o.top, z0], [o.to + 0.05, o.top + 0.05, z1], 1.05)],
    ["boards", bar([o.from - 0.05, o.bottom, z0], [o.from, o.top, z1], 1)],
    ["boards", bar([o.to, o.bottom, z0], [o.to + 0.05, o.top, z1], 1)],
  ];
  if (hung) for (const k of [0, 1]) list.push(["boardsX", tint(board(at(o.from, o.bottom - 0.14 - 0.19 * k, z1 + 0.045 + 0.018 * k), at(o.to, o.bottom - 0.14 - 0.19 * k, z1 + 0.045 + 0.018 * k), 0.185, 0.022, at(0, 0.1, 1)), 1.3 - 0.2 * k)]);
  return list;
}

/** Laths on the outside that a gate's shut leaves lie against. */
const stops = (side: 1 | -1, o: Panel): List => [
  ["boardsX", bar([o.from, o.top - 0.08, side * (HZ + 0.04)], [o.to, o.top + 0.01, side * (HZ + R + 0.015)], 0.8)],
  ...[o.from, o.to - 0.05].map((x): List[number] => ["boards", bar([x, FLOOR, side * (HZ + 0.04)], [x + 0.05, o.top - 0.08, side * (HZ + R + 0.015)], 0.8)]),
];

/** The two posts side by side that hold the ends of the logs where the halves meet. */
const joint = (side: 1 | -1): List =>
  [-0.115, 0.115].flatMap((dx): List => [
    ["boards", bar([JOINT + dx - 0.1, 0.02, side * (HZ + 0.07)], [JOINT + dx + 0.1, under(HZ + 0.22) - 0.01, side * (HZ + 0.22)], 0.95)],
    ["boards", bar([JOINT + dx - 0.1, FLOOR, side * (HZ - 0.08)], [JOINT + dx + 0.1, WALL_TOP - 0.02, side * (HZ - 0.17)], 1.05)],
  ]);

const frontWall = (): List => [
  logs(WALLS.frontStone),
  logs(WALLS.frontLog),
  plate(1),
  ...SHUT.flatMap((d, i) => [...doorCase(1, d), ...shutDoor(d, i)]),
  ...HATCHES.flatMap((h, i) => hatch(h, i === 1)),
  ...doorCase(1, GATE.front),
  ...stops(1, GATE.front),
  ...joint(1),
];

const backWall = (): List => [logs(WALLS.backStone), logs(WALLS.backLog), plate(-1), ...longBase(-1, -HX - PROUD, JOINT, 21), ...doorCase(-1, GATE.back), ...stops(-1, GATE.back), ...joint(-1)];

/** Where the boards of a gable begin, over the top logs of its wall. */
const GABLE = 2.56;
/** Upright boards with chinks between them, nailed outside the logs, up to the roof. */
function gable(way: 1 | -1): List {
  const list: List = [];
  const [x0, x1] = [way * (HX + 0.1), way * (HX + 0.128)];
  const edge = HZ + 0.12;
  for (let z = -edge, i = 0; z < edge - 0.05; i++) {
    const w = Math.min(0.19 + 0.11 * hash3(i, way, 1), edge - z);
    const [a, b] = [z + 0.007, z + w - 0.008 - 0.014 * hash3(i, way, 2)];
    const foot = GABLE - 0.1 * hash3(i, way, 3);
    const out = way * (i % 2 ? 0.02 : 0.004 * hash3(i, way, 4));
    const top = (q: number) => under(q) - 0.012;
    const face = (x: number): Point[] => [[x, foot, a], [x, foot, b], [x, top(b), b], ...(a < 0 && b > 0 ? [[x, top(0), 0] as Point] : []), [x, top(a), a]];
    list.push(["boards", prism(face(x0 + out), face(x1 + out), 0.8 + 0.6 * hash3(i, way, 5))]);
    z += w;
  }
  // The rails they are nailed to.
  for (const y of [3.1, 4.5]) {
    const reach = (ROOF.ridge - y) / PITCH - 0.16;
    list.push(["boardsZ", bar([way * (HX + 0.02), y - 0.06, -reach], [way * (HX + 0.098), y + 0.06, reach], 0.8)]);
  }
  return list;
}
/** A shutter high in the gable, to fork hay in by, and the ladder that leans under it. */
function shutter(): List {
  const x = -HX - 0.155;
  const list: List = [];
  for (let i = 0; i < 4; i++) list.push(["boards", bar([x, 3.72, -0.44 + i * 0.22], [x - 0.026, 4.62, -0.226 + i * 0.22], 1.3, 0.12)]);
  for (const y of [3.86, 4.4]) list.push(["boardsZ", bar([x - 0.026, y, -0.4], [x - 0.052, y + 0.1, 0.4], 1.2)]);
  const spot = (t: number, s: number) => at(-HX - 1.08 + 0.88 * t, 0.02 + 3.6 * t, 1.05 + s * (0.23 - 0.03 * t));
  for (const s of [-1, 1]) list.push(["dryWood", pole(spot(0, s), spot(1.02, s), 0.034, 1.05, 7, 0.85)]);
  for (let i = 0; i < 11; i++) list.push(["dryWood", pole(spot(0.07 + i * 0.086, -1.15), spot(0.07 + i * 0.086, 1.15), 0.017, 1.15, 5, 0.95)]);
  return list;
}

const leftWall = (): List => [
  logs(WALLS.left),
  // The hay lies against its inner face.
  ...base((u, y, w) => [-HX - PROUD - w, y, u], null, -HZ - PROUD + 0.01, HZ + PROUD - 0.01, 31),
  ...gable(-1),
  ...shutter(),
];
const rightWall = (): List => [logs(WALLS.right), ...gable(1)];

// The frame that carries the roof: posts, a beam across on them, and two struts that lean from the
// foot of the walls past the beam and up to the ridge.

const FRAMES = [-5, JOINT, 2.35, 5.75] as const;
/** The frame between the camera and the cart's way: only its far post stays in sight while Elli is inside. */
const NEAREST = FRAMES[3];
const BEAM = 2.67;
const POST = IZ - 0.13;
/** A strut's place across at a height. */
const strutAt = (y: number) => 3.36 - 0.565 * (y - FLOOR);
/** The struts lie on the side of the posts that is away from the gate. */
const sideOf = (x: number) => (x > 5 ? 0.18 : -0.18);
const braces = (x: number, y0: number, y1: number): List => [1, -1].map((s) => ["dryWood", pole(at(x + sideOf(x), y0, s * strutAt(y0)), at(x + sideOf(x), y1, s * strutAt(y1)), 0.088, 0.92, 9, 1)]);
/** The beam across and the two struts under it. */
const beam = (x: number): List => [["dryWood", pole(at(x, BEAM, -IZ + 0.03), at(x, BEAM - 0.02, IZ - 0.03), 0.115, 0.92, 10, 0.9)], ...braces(x, FLOOR - 0.04, 2.77)];
const post = (x: number, s: 1 | -1): List[number] => ["dryWood", pole(at(x, 0, s * POST), at(x, BEAM - 0.08, s * POST), 0.105, 0.95, 9, 0.95)];
const postBox = (x: number, s: 1 | -1) => solidBox([x - 0.11, 0, s * (POST - 0.11)], [x + 0.11, BEAM - 0.08, s * IZ]);
/** The posts that stay in sight. */
const SEEN = FRAMES.flatMap((x): [number, 1 | -1][] => (x === NEAREST ? [[x, -1]] : [[x, 1], [x, -1]]));
/** The foot of each strut, as far as Elli could walk into it. */
const strutBoxes = (x: number): PartBox[] => [1, -1].map((s) => solidBox([x + sideOf(x) - 0.09, 0, s * 2.95], [x + sideOf(x) + 0.09, 0.95, s * (IZ - 0.1)]));

/** What of the frame is over the beams, and the rafters: it goes with the roof. */
function upper(): List {
  const list: List = [];
  for (const x of FRAMES) {
    list.push(...braces(x, 2.77, 6.0));
    const y = 4.85;
    list.push(["dryWood", pole(at(x + sideOf(x) * 0.2, y, -1.35), at(x + sideOf(x) * 0.2, y, 1.35), 0.07, 0.85, 8)]);
  }
  for (let i = 0; i < 15; i++) {
    const x = -HX - 0.38 + (i * (2 * HX + 0.76)) / 14;
    const r = 0.052;
    const y = (z: number) => under(z) - (r + 0.004) * SLANT;
    for (const s of [1, -1]) list.push(["dryWood", pole(at(x, y(ROOF.depth / 2 - 0.05), s * (ROOF.depth / 2 - 0.05)), at(x, y(0) - 0.01, -s * 0.03), r, 0.8, 6)]);
  }
  list.push(["dryWood", pole(at(-HX - 0.5, ROOF.ridge - 0.15, 0), at(HX + 0.5, ROOF.ridge - 0.15, 0), 0.06, 0.75, 7)]);
  return list;
}

// The floor.

const WAY = [2.45, 5.65] as const;
/** Heavy boards through the barn from gate to gate, for the cart, and stamped earth on both sides of them. */
function ground(): List {
  const list: List = [["earth", bar([-HX + 0.2, -0.05, -IZ - 0.02], [IX + 0.03, FLOOR - 0.05, IZ + 0.02], 0.35)]];
  for (let x = WAY[0], i = 0; x < WAY[1] - 0.02; i++) {
    const wide = Math.min(0.24 + 0.13 * hash3(i, 3, 1), WAY[1] - x);
    const cross = -1.6 + 3.2 * hash3(i, 7, 2);
    for (const [a, b] of [[-IZ + 0.13, cross], [cross + 0.012, IZ - 0.13]] as const) {
      const y = FLOOR + 0.006 - 0.008 * hash3(i, a, 4);
      list.push(["planksZ", bar([x + 0.006, y - 0.06, a], [x + wide - 0.008, y, b], 0.86, 0.2)]);
    }
    x += wide;
  }
  // Earth, uneven, paler where it is trodden: along the middle and by the gate.
  const cell = 0.4;
  const height = (x: number, z: number) => FLOOR - 0.006 + 0.03 * (hash3(x, 3, z) - 0.6) * (x > WAY[0] - 0.2 && x < WAY[1] + 0.2 ? 0.2 : 1);
  for (const [x0, x1] of [[-7.4, WAY[0]], [WAY[1], IX + 0.02]] as const) {
    const [nx, nz] = [Math.round((x1 - x0) / cell), Math.round((2 * IZ) / cell)];
    const X = (i: number) => x0 + ((x1 - x0) * i) / nx;
    const Z = (j: number) => -IZ - 0.02 + ((2 * IZ + 0.04) * j) / nz;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const [x, z] = [(X(i) + X(i + 1)) / 2, (Z(j) + Z(j + 1)) / 2];
        const trodden = Math.max(0, 1 - Math.abs(z - 0.6) / 2.2);
        const p = (a: number, b: number): Point => [a, height(a, b), b];
        list.push(["earth", tint(polygons([[p(X(i), Z(j)), p(X(i), Z(j + 1)), p(X(i + 1), Z(j + 1)), p(X(i + 1), Z(j))]]), 0.9 + 0.3 * trodden + 0.14 * (hash3(x, 1, z) - 0.5))]);
      }
  }
  return list;
}

/** Hay lost on the floor: more by the hay and along the cart's way. */
function litter(count: number): BufferGeometry {
  const straw = new Straw();
  for (let i = 0; i < count; i++) {
    const c = (k: number) => hash3(i * 1.7, k * 2.3 + 1, 47);
    // In drifts, not evenly.
    const [x, z] = [-5.2 + 13.9 * c(1) ** 1.25, -IZ + 0.15 + (2 * IZ - 0.3) * c(2)];
    if (lumps(x * 1.3, z * 1.3 + 4, 0.55) < -0.1 + 0.5 * c(9) - 0.25) continue;
    const [turn, long] = [c(3) * 2 * Math.PI, 0.1 + 0.2 * c(4)];
    const a = at(x, FLOOR + 0.014 + 0.012 * c(5), z);
    const way = at(Math.cos(turn), 0, Math.sin(turn));
    const mid = a.clone().addScaledVector(way, long * 0.5).add(at(-way.z * 0.04 * (c(6) - 0.5), 0.006, way.x * 0.04 * (c(6) - 0.5)));
    const end = a.clone().addScaledVector(way, long);
    if (Math.abs(end.x) > IX - 0.05 || Math.abs(end.z) > IZ - 0.05) continue;
    const t = 0.7 + 0.4 * c(7);
    straw.stalk(a, mid, end, at(0, 1, 0), 0.014 + 0.007 * c(8), [t, t * 0.95, t * 0.76], 0.3);
  }
  return straw.done();
}

// The hay.

const CEILING = 2.8;
/** The great heap fills the corner of the stone half, as high as the beams, and falls to the floor and to the front. */
const MOW: HayHeap = { x: -HX - PROUD + THICK + 0.02, z: -HZ - PROUD + THICK + 0.02, wide: 4.1, long: 7.7, high: 2.72, floor: FLOOR, corner: true, between: [-IZ, HZ + PROUD - THICK - 0.03], under: (x, z) => CEILING - 0.14 + 0.09 * lumps(x, z, 0.45) };
/** The heaps along the back wall are laid along x, and turned: their own x runs out from the wall, and their z to -x. */
interface Laid {
  heap: HayHeap;
  x: number;
  z: number;
}
const SECOND: Laid = { heap: { x: 0, z: 0, wide: 1.75, long: 2.35, high: 1.65, floor: FLOOR, wall: true }, x: -1.95, z: -HZ - PROUD + THICK + 0.02 };
const LAST_HAY: Laid = { heap: { x: 0, z: 0, wide: 1.15, long: 1.15, high: 0.55, floor: FLOOR, wall: true }, x: 7.5, z: -IZ + 0.02 };
const SMALL: HayHeap = { x: -1.55, z: 0.95, wide: 0.62, long: 0.55, high: 0.5, floor: FLOOR };

const turned = ({ x, z }: Laid, g: BufferGeometry) => g.rotateY(-Math.PI / 2).translate(x, 0, z);
const mow = (): List => [
  ["hay", hayInside(MOW, [20, 30])],
  ["hay", hayPressed(MOW, [MOW.x, MOW.z], [MOW.x, MOW.between![1]], 12)],
  ["hay", hayPressed(MOW, [MOW.x + MOW.wide, MOW.z], [MOW.x, MOW.z], 8)],
  ["hay", hayPressed(MOW, [MOW.x, MOW.between![1]], [MOW.x + MOW.wide, MOW.between![1]], 10)],
  ["straw", hayStalks(MOW, { step: 0.25, beyond: 200, free: (x, z) => x < -3.6 && z < IZ - 0.1 })],
];
const laid = (l: Laid, cells: readonly [number, number], step: number, beyond: number): List => [
  ["hay", turned(l, hayInside(l.heap, cells))],
  ["hay", turned(l, hayPressed(l.heap, [0.01, -l.heap.long], [0.01, l.heap.long], 10))],
  ["straw", turned(l, hayStalks(l.heap, { step, beyond }))],
];

/** Boxes that stand for a heap: a block to each cell of a grid where the hay is knee-high or more. */
export function heapBoxes(h: HayHeap, [nx, nz]: readonly [number, number], place: (x: number, z: number) => [number, number] = (x, z) => [x, z]): PartBox[] {
  const list: PartBox[] = [];
  const [x0, x1] = [h.x - (h.corner || h.wall ? 0 : h.wide), h.x + h.wide];
  const [z0, z1] = [Math.max(h.between?.[0] ?? -Infinity, h.z - (h.corner ? 0 : h.long)), Math.min(h.between?.[1] ?? Infinity, h.z + h.long)];
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const [a, b] = [x0 + ((x1 - x0) * i) / nx, x0 + ((x1 - x0) * (i + 1)) / nx];
      const [c, d] = [z0 + ((z1 - z0) * j) / nz, z0 + ((z1 - z0) * (j + 1)) / nz];
      const y = hayTop(h, (a + b) / 2, (c + d) / 2);
      if (y < h.floor + 0.3) continue;
      const [p, q] = [place(a, c), place(b, d)];
      list.push(solidBox([p[0], 0, p[1]], [q[0], y, q[1]]));
    }
  return list;
}
const laidBoxes = (l: Laid, cells: readonly [number, number]) => heapBoxes(l.heap, cells, (x, z) => [l.x - z, l.z + x]);

const LADDER = { z: 0.35, foot: -4.05, head: -6.1, wide: 0.22 } as const;
/** The ladder up the hay, sunk a little into it at its top. */
function ladder(): List {
  const { z, foot, head, wide } = LADDER;
  const top = 2.7;
  const spot = (t: number, s: number) => at(foot + (head - foot) * t, FLOOR + (top - FLOOR) * t, z + s * wide * (1 - 0.12 * t));
  const list: List = [-1, 1].map((s) => ["dryWood", pole(spot(0, s), spot(1, s), 0.034, 1.1, 7, 0.85)]);
  for (let i = 0; i < 9; i++) list.push(["dryWood", pole(spot(0.08 + i * 0.105, -1.2), spot(0.08 + i * 0.105, 1.2), 0.018, 1.2, 6, 0.95)]);
  return list;
}

/** The last of a load, with the fork standing in it. */
const smallHeap = (): List => [
  ["hay", hayInside(SMALL, [12, 12])],
  ["straw", hayStalks(SMALL, { step: 0.15, beyond: 70 })],
  ...fork(at(SMALL.x + 0.34, 1.7, SMALL.z - 0.14), at(SMALL.x - 0.03, FLOOR + 0.14, SMALL.z + 0.05), 0.1, at(0.9, 0.2, 0.3).normalize()),
];

// What is at work in it.

/** Two rakes and a fork that lean on the back wall by the gate, and a scythe on its peg. */
const tools = (): List => [
  ...rake(at(0.95, 1.95, -IZ + 0.07), at(0.88, FLOOR, -IZ + 0.5)),
  ...rake(at(1.5, 1.8, -IZ + 0.07), at(1.62, FLOOR, -IZ + 0.42)),
  ...fork(at(1.98, FLOOR, -IZ + 0.4), at(1.9, 1.86, -IZ + 0.09), 0.1, at(0, 0, 1)),
  ...scythe(1.42, 2.3, -IZ + 0.05),
];

const BRAKE = { x: 0.6, z: 2.45 } as const;
/** A flax brake: a grooved beam on four splayed legs, with a wooden blade hinged at one end and lifted. */
function brake(): List {
  const { x, z } = BRAKE;
  const y = FLOOR + 0.72;
  const wood = (a: Point, b: Point, tone: number): List[number] => ["dryWood", bar([x + a[0], a[1], z + a[2]], [x + b[0], b[1], z + b[2]], tone, 0.05)];
  // Three rails with two grooves between them, and solid ends.
  const list: List = [wood([-0.5, y - 0.14, -0.07], [0.5, y - 0.05, 0.07], 0.95), wood([-0.5, y - 0.05, -0.07], [-0.32, y, 0.07], 1), wood([0.36, y - 0.05, -0.07], [0.5, y, 0.07], 1)];
  for (const d of [-0.056, 0, 0.056]) list.push(wood([-0.32, y - 0.05, d - 0.012], [0.36, y - 0.004, d + 0.012], 1.12));
  for (const s of [-1, 1]) for (const d of [-1, 1]) list.push(["dryWood", pole(at(x + s * 0.36, y - 0.1, z + d * 0.035), at(x + s * 0.44, FLOOR - 0.01, z + d * 0.23), 0.033, 0.92, 7, 0.75)]);
  // The blade, two thin boards side by side, ending in a handle.
  const spot = (t: number, d: number) => at(x - 0.41 + 0.86 * t, y + 0.0 + 0.6 * t, z + d);
  for (const d of [-0.028, 0.028]) list.push(["dryWood", tint(board(spot(0, d), spot(0.9, d), 0.02, 0.1, at(-0.57, 0.82, 0)), 1.15)]);
  list.push(["dryWood", pole(spot(0.86, 0), spot(1.22, 0), 0.026, 1.05, 7)], ["dryWood", pole(at(x - 0.4, y - 0.0, z - 0.1), at(x - 0.4, y - 0.0, z + 0.1), 0.014, 0.7, 6)]);
  return list;
}

const TUB: Point = [1.75, FLOOR, 3.05];
/** A tub by the gate's post, for water and whetstones. */
function waterTub(): List {
  const list: List = [];
  tub(list, TUB, 0.21, 0.25, 0.36);
  list.push(["dark", tint(rod(at(TUB[0], FLOOR + 0.2, TUB[2]), at(TUB[0], FLOOR + 0.27, TUB[2]), 0.21, 14), 1.4)]);
  return list;
}

// The cart, unloaded by the hay.

const CART = { x: 0.95, z: -0.75 } as const;
const [NEAR, FAR] = [0.72, -0.72];
/** A wheel in a plane across x: broad fellies, ten spokes, and a thick nave. */
function wheel(x: number, z: number, r: number, out: 1 | -1): List {
  const y = FLOOR + r;
  const list: List = [];
  const ring = (radius: number, tube: number, flat: number) => new TorusGeometry(radius, tube, 4, 20).rotateZ(Math.PI / 4).rotateY(Math.PI / 2).scale(flat, 1, 1).translate(x, y, z);
  const felly = ring(r - 0.04, 0.048, 0.8);
  felly.deleteAttribute("uv");
  list.push(["dryWood", tint(felly, 1.05)]);
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.3) / 10) * 2 * Math.PI;
    list.push(["dryWood", pole(at(x + out * 0.02, y, z), at(x, y + Math.sin(a) * (r - 0.05), z + Math.cos(a) * (r - 0.05)), 0.022, 1.15, 5, 0.85)]);
  }
  list.push(["dryWood", tint(rod(at(x - out * 0.09, y, z), at(x + out * 0.15, y, z), 0.085, 10, 0.06), 0.8)], ["iron", tint(rod(at(x + out * 0.06, y, z), at(x + out * 0.08, y, z), 0.083, 10), 1)]);
  return list;
}
/** A one-horse cart: a narrow floor, two sides of flat slats that lean out, the shafts on the ground towards the front wall. */
function cart(): List {
  const { x, z } = CART;
  const [rf, rb] = [0.33, 0.43];
  const list: List = [];
  for (const s of [1, -1] as const) list.push(...wheel(x + s * 0.62, z + NEAR, rf, s), ...wheel(x + s * 0.62, z + FAR, rb, s));
  const bed = FLOOR + 0.5;
  for (const [r, w] of [[rf, NEAR], [rb, FAR]] as const) list.push(["dryWood", bar([x - 0.56, FLOOR + r - 0.055, z + w - 0.055], [x + 0.56, FLOOR + r + 0.055, z + w + 0.055], 0.8)], ["dryWood", bar([x - 0.4, FLOOR + r + 0.055, z + w - 0.05], [x + 0.4, bed - 0.02, z + w + 0.05], 0.9)]);
  list.push(["dryWood", pole(at(x, bed - 0.09, z - 1), at(x, bed - 0.12, z + 0.95), 0.045, 0.8)]);
  for (let i = 0; i < 3; i++) list.push(["dryWood", bar([x - 0.27 + i * 0.182, bed - 0.022, z - 0.99], [x - 0.27 + i * 0.182 + 0.174, bed, z + 0.99], 1, 0.16)]);
  for (const s of [1, -1]) {
    const foot = (w: number) => at(x + s * 0.3, bed + 0.01, z + w);
    // The sides rise a little to the back.
    const head = (w: number) => at(x + s * 0.5, FLOOR + 0.93 - 0.045 * w, z + w);
    const out = at(s * 0.9, -0.4, 0);
    list.push(["dryWood", tint(board(foot(-1.02), foot(1.02), 0.06, 0.05, out), 0.95)], ["dryWood", tint(board(head(-1.1), head(1.12), 0.06, 0.05, out), 1.15)]);
    for (let i = 0; i < 9; i++) list.push(["dryWood", tint(board(foot(-0.92 + i * 0.23), head(-0.92 + i * 0.23), 0.062, 0.018, out), 0.92 + 0.3 * hash3(i, s, 5))]);
    list.push(["dryWood", pole(at(x + s * 0.4, FLOOR + 0.32, z + NEAR + 0.02), at(x + s * 0.33, FLOOR + 0.035, z + 2.62), 0.036, 1.05, 7, 0.75)]);
  }
  // Its two ends, and hay left on its floor.
  for (const w of [-0.98, 0.98]) for (const k of [0, 1]) list.push(["dryWood", bar([x - 0.32 - 0.07 * k, bed + 0.02 + 0.17 * k, z + w - 0.011], [x + 0.32 + 0.07 * k, bed + 0.17 + 0.17 * k, z + w + 0.011], 1)]);
  const rest: HayHeap = { x, z: z - 0.25, wide: 0.27, long: 0.6, high: 0.24, floor: bed };
  list.push(["hay", hayInside(rest, [6, 10])], ["straw", hayStalks(rest, { step: 0.13, beyond: 0 })]);
  return list;
}

// The sledge beyond the cart's way, put by for the summer.

const SLEDGE = { x: 7.45, z: 0.7 } as const;
/** A work sledge: two runners bent up in front, short posts, a bed of thin poles, and a pole along each side. */
function sledge(): List {
  const { x, z } = SLEDGE;
  const list: List = [];
  const F = (y: number) => FLOOR + y;
  const line: readonly [number, number][] = [[-0.98, 0.045], [0.5, 0.035], [0.78, 0.09], [0.95, 0.22], [1.0, 0.38], [0.94, 0.47]];
  for (const s of [-1, 1]) {
    const w = x + s * 0.34;
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i]!, line[i + 1]!];
      list.push(["dryWood", tint(board(at(w, F(a[1]), z + a[0]), at(w, F(b[1]), z + b[0] + 0.01), 0.062, 0.07, at(0, 1, -0.4)), 1 + 0.04 * i)]);
    }
    for (const d of [-0.75, -0.25, 0.25]) list.push(["dryWood", bar([w - 0.03, F(0.05), z + d - 0.035], [w + 0.03, F(0.24), z + d + 0.035], 0.9)]);
    list.push(["dryWood", pole(at(w, F(0.255), z - 0.95), at(w * 0.98 + x * 0.02, F(0.45), z + 0.97), 0.03, 0.95, 7)]);
    list.push(["dryWood", pole(at(x + s * 0.44, F(0.36), z - 1.02), at(x + s * 0.37, F(0.49), z + 0.98), 0.025, 1.12, 7)]);
  }
  for (const d of [-0.75, -0.25, 0.25]) list.push(["dryWood", pole(at(x - 0.46, F(0.29 + 0.03 * (d + 0.75)), z + d), at(x + 0.46, F(0.29 + 0.03 * (d + 0.75)), z + d), 0.028, 0.88, 7)]);
  list.push(["dryWood", pole(at(x - 0.42, F(0.46), z + 0.93), at(x + 0.42, F(0.47), z + 0.93), 0.03, 1, 7)]);
  for (let i = 0; i < 9; i++) list.push(["dryWood", pole(at(x - 0.29 + i * 0.0725, F(0.33), z - 0.9 + 0.08 * hash3(i, 2, 8)), at(x - 0.29 + i * 0.0725, F(0.375), z + 0.45 + 0.1 * hash3(i, 4, 8)), 0.021, 1.1, 5)]);
  return list;
}

const RAILS = { x: 8.45, from: -1.5, to: 3.2 } as const;
/** Long poles for drying hay on, laid along the end wall. */
function rails(): List {
  const spots = [[0, 0.045], [0.1, 0.05], [0.21, 0.045], [0.31, 0.05], [0.055, 0.135], [0.16, 0.135], [0.26, 0.135], [0.11, 0.22]] as const;
  return spots.map(([d, y], i) => ["dryWood", pole(at(RAILS.x + d, FLOOR + y, RAILS.from + 0.3 * hash3(i, 1, 1)), at(RAILS.x + d + 0.02, FLOOR + y - 0.005, RAILS.to - 0.4 * hash3(i, 2, 1)), 0.048, 1.05, 6, 0.75)]);
}

// The lanterns.

const LANTERNS = { door: [JOINT, 1.72, POST - 0.23], gate: [5.75, 1.72, -POST + 0.23] } as const satisfies Record<string, Point>;
/** A tin lantern with a lit glass, its ring at 0.2 over its middle. */
function lantern([x, y, z]: Point): List {
  const side = (i: number, h: number) => at(x + 0.058 * Math.cos(i * 1.571 + 0.78), h, z + 0.058 * Math.sin(i * 1.571 + 0.78));
  const loop = new TorusGeometry(0.042, 0.006, 4, 10).translate(x, y + 0.18, z);
  loop.deleteAttribute("uv");
  const iron = [rod(at(x, y - 0.14, z), at(x, y - 0.105, z), 0.068, 8), rod(at(x, y + 0.065, z), at(x, y + 0.14, z), 0.07, 8, 0.022), loop];
  for (let i = 0; i < 4; i++) iron.push(rod(side(i, y - 0.105), side(i, y + 0.065), 0.006, 4));
  return [...iron.map((g): List[number] => ["iron", g]), ["lantern", rod(at(x, y - 0.105, z), at(x, y + 0.065, z), 0.045, 8)]];
}
/** Each hangs on a peg in a post: one between the front's doors, the other beside the back gate. */
const lanterns = (): List =>
  Object.values(LANTERNS).flatMap(([x, y, z]): List => {
    const s = Math.sign(z);
    return [...lantern([x, y, z]), ["dryWood", pole(at(x, y + 0.2, s * (POST - 0.05)), at(x, y + 0.235, z - s * 0.04), 0.014, 1)]];
  });

const part = (name: string, draw: () => List, boxes: PartBox[], hiddenFrom?: readonly string[]): BuildingPart => ({ name, draw: () => drawings(draw()), boxes, ...(hiddenFrom ? { hiddenFrom } : {}) });
const wallBox = (side: 1 | -1, a: number, b: number, y0: number, y1: number) => solidBox([a, y0, side * (HZ - R)], [b, y1, side * (HZ + R)]);
/** A long wall's boxes: beside the gate and over it. */
const longBoxes = (side: 1 | -1): PartBox[] => [wallBox(side, -HX, 2.7, 0, SEAT), wallBox(side, 5.4, HX, 0, SEAT), wallBox(side, 2.7, 5.4, 2.5, SEAT)];
/** An end's boxes: its wall, and steps under the roof. */
const endBoxes = (way: 1 | -1): PartBox[] => {
  const heights = [SEAT, 3.8, 4.8, 5.8];
  return [solidBox([way * (HX - R), 0, -HZ], [way * (HX + R), SEAT, HZ]), ...heights.slice(1).map((y, i) => solidBox([way * (HX - R), heights[i]!, -(ROOF.ridge - y)], [way * (HX + R), y, ROOF.ridge - y]))];
};
const stoneBox = (side: 1 | -1, a: number, b: number) => solidBox([a, 0, side * (HZ + PROUD - THICK)], [b, STONE, side * (HZ + PROUD)]);

const LEAF: DoorLook = { leaves: 2, colour: "#6f6453", board: 0.22, battens: [0.12, 0.5, 0.86], straps: [0.1, 0.88] };
const DAY = "#dfe6ee";
const FLAME = "#ffb469";

const BOOKLET = "https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf";
const COMMONS = "https://commons.wikimedia.org/wiki/File:";

const about: WalkIn["about"] = {
  name: "Large hay barn",
  follows: "The old barn at Treski, Setomaa, photographed in 2015 and 2019. Its year isn't known. The shut doors follow the cattle shed and hay barn of Rusi farm in Pugritsa, Karula, which has the year 1893 on its wall, and the hay inside a Votic hay barn drawn in 1942. These two aren't from Setomaa.",
  settings: ["village"],
  references: [
    { title: "Treski Küün in 2015", creator: "Jalmarwiki, 2015", licence: "CC BY-SA 4.0", url: `${COMMONS}Treski_K%C3%BC%C3%BCn_aastal_2015.jpg`, took: "the whole front: three wide doors and where they are, the wall of stone and mortar under one half, the logs down to the ground in the other, the two posts where they meet, two small hatches beside the doors, the log at the wall's foot, upright boards in the gable, the shingle roof, and how high the wall and the roof are." },
    { title: "Treski Küün in spring 2019, from the air (web 018)", creator: "Silver Tõnisson, 2019", licence: "CC BY-SA 4.0", url: `${COMMONS}SilverT%C3%B5nisson_TreskiK%C3%BC%C3%BCn_web_018_31052019.jpg`, took: "the other long side, with its stone under the same half and one gate of two leaves across from the front's, the boarded gable with a shutter and a ladder, and how long the barn is for its width." },
    { title: "Treski Küün, inside (web 069)", creator: "Silver Tõnisson, 2019", licence: "CC BY-SA 4.0", url: `${COMMONS}SilverT%C3%B5nisson_TreskiK%C3%BC%C3%BCn_web_069_31052019.jpg`, took: "the frame that carries the roof: posts by the walls, a round beam across on them, two struts that lean from the walls' foot past the beam to the ridge, a short beam higher up, round rafters, and no ceiling." },
    { title: "Cattle shed and hay barn of Rusi farm, front and plan, EVM EJ 123:94, Karula", creator: "Jüri Irik, 1992–1997, Estonian Open Air Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/2389801", took: "the door of two leaves with straps and a bar across, the same stone under one half only, and the low stones under the logs of the barn's half." },
    { title: "Rusi farm (Estonian Open Air Museum).08", creator: "Nenea hartia, 2023", licence: "CC BY-SA 4.0", url: `${COMMONS}Rusi_farm_(Estonian_Open_Air_Museum).08.jpg`, took: "how wide the boards of the doors are, their long iron straps, and the fieldstones with gaps between them under the lowest log." },
    { title: "Hay barn, inside, and a flax brake, ERM EJ 161:37, a Votic village east of Narva", creator: "Ilmar Linnat, 1942, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/654731", took: "the hay across the end of the room as high as the beam, lower heaps before it, the short ladder up the hay, and the flax brake, 72 cm high, drawn on the same sheet." },
    { title: "Setomaa arhitektuur, pp. 51–52: larger hay barns", creator: "Text of the booklet; author not stated on these pages", licence: "Licence: none stated", url: `${BOOKLET}#page=52`, took: "that large hay barns came later than the small sheds, and often stood outside the yard." },
    { title: "Küün, Estonian Wikipedia", creator: "Its authors, 2024", licence: "CC BY-SA 4.0", url: "https://et.wikipedia.org/wiki/K%C3%BC%C3%BCn", took: "that large barns for field hay had gates in their long sides for a cart to drive through." },
    { title: "One-horse wooden cart, ERM EJ 607:36, drawn at Alytus museum, Lithuania", creator: "Lilian Kalvo, 1965, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/3835249", took: "the cart's measures: 1.98 m long, its floor 50 cm up, the front wheels smaller, and the sides that rise to the back." },
    { title: "Cart, EVM N 123:170", creator: "Gea Troska, 1965", licence: "CC BY 4.0", url: "https://www.muis.ee/museaalview/2150956", took: "the sides of flat slats that lean out, broad fellies, thick naves, and the shafts on the ground." },
    { title: "Model of a sledge, ERM A 392:14", creator: "Jaan Tilgor, 1927–1933, Estonian National Museum", licence: "Public domain", url: "https://www.muis.ee/museaalview/588006", took: "the sledge: its runners bent up in front, the short posts, the bed of thin poles, and the pole along each side." },
  ],
  changed: [
    "The barn is 18 m long and 7.4 m wide between its walls' middles. By the photos the one at Treski is about 24 m by 9 m.",
    "Inside it is one great room for hay. At Treski the half on stone was probably for animals, as at Rusi.",
    "The gates open inward. Those at Treski open outward.",
    "The front gate is 2.7 m wide, and in the photo it looks about 3 m.",
    "The two doors of the stone half are shut. In 2015 they stood open, without leaves.",
    "The gaps between the logs are a little wider than in the photo, so that light comes through.",
    "The hay is piled to the height of the beams, and not up to the ridge.",
    "The lights, the stage and everything else of the concert hall were left out.",
  ],
  guessed: [
    "How long, wide and high the barn is: worked out from the photos and the people in them.",
    "The floor: heavy boards on the cart's way and stamped earth beside it.",
    "The end of the log half, which no photo shows near.",
    "How far apart the frames stand.",
    "The rakes, the fork, the scythe, the tub, the poles by the end wall, and where everything stands.",
    "The lanterns.",
  ],
  shared: ["The rakes, the forks and the scythe, from the small log hay shed.", "The tub, from the houses."],
  tooNew: "Large hay barns came late to Setomaa, so it suits 1930 best. For 1900 and 1875 take the small log hay shed. The lanterns with a glass suit 1900 and later.",
};

export const hayBarn: WalkIn = {
  id: "hay_barn",
  about,
  coverings: ["shingle", "thatch", "plank"],
  front: 0,
  log: LOG,
  roof: ROOF,
  parts: [
    part("floor", () => [...ground(), ["straw", litter(620)]], [solidBox([-IX, -0.05, -IZ - 0.2], [IX, FLOOR, IZ + 0.2])], []),
    part("base-front", frontBase, [stoneBox(1, -HX - PROUD, SHUT[0].from), stoneBox(1, SHUT[0].to, SHUT[1].from), stoneBox(1, SHUT[1].to, JOINT)]),
    part("footing", footing, [solidBox([JOINT, -0.05, IZ], [2.7, LOW, HZ + R]), solidBox([5.4, -0.05, IZ], [HX, LOW, HZ + R]), solidBox([HX - R, -0.05, -HZ], [HX + R, LOW, HZ]), solidBox([-0.2, 0, HZ + 0.27], [2.35, 0.24, HZ + 0.53])], []),
    part("wall-front", frontWall, longBoxes(1)),
    part("wall-back", backWall, [...longBoxes(-1), stoneBox(-1, -HX - PROUD, JOINT)]),
    part("wall-left", leftWall, [...endBoxes(-1), solidBox([-HX - PROUD, 0, -HZ], [-HX - PROUD + THICK, STONE, HZ]), solidBox([-HX - 1.1, 0, 0.8], [-HX - 0.55, 1.4, 1.3])]),
    part("wall-right", rightWall, endBoxes(1)),
    // Drawn here and not from pieces, which would close its ends with a sheet of boards.
    { name: "roof", draw: (covering) => [...COVERINGS[covering].roof(ROOF), ...drawings(upper())], boxes: roofBoxes(ROOF), solid: false },
    part("posts", () => SEEN.map(([x, s]) => post(x, s)), SEEN.map(([x, s]) => postBox(x, s)), []),
    part("beams", () => FRAMES.filter((x) => x !== NEAREST).flatMap(beam), FRAMES.filter((x) => x !== NEAREST).flatMap(strutBoxes), []),
    part("beam-nearest", () => [...beam(NEAREST), post(NEAREST, 1)], [...strutBoxes(NEAREST), postBox(NEAREST, 1)], ["barn"]),
    part("lanterns", lanterns, Object.values(LANTERNS).map(([x, y, z]) => solidBox([x - 0.06, y - 0.14, z - 0.07], [x + 0.06, y + 0.22, z + 0.07])), []),
    part("hay", mow, heapBoxes(MOW, [4, 6]), []),
    part("ladder", ladder, [solidBox([-4.75, 0, LADDER.z - 0.26], [LADDER.foot + 0.03, 0.85, LADDER.z + 0.26])], []),
    part("hay-back", () => laid(SECOND, [12, 22], 0.23, 90), laidBoxes(SECOND, [2, 5]), []),
    part("small-heap", smallHeap, [solidBox([SMALL.x - 0.4, 0, SMALL.z - 0.36], [SMALL.x + 0.4, FLOOR + 0.4, SMALL.z + 0.36])], []),
    part("tools", tools, [solidBox([0.6, 0, -IZ], [2.05, 1.3, -IZ + 0.5])], []),
    part("flax-brake", brake, [solidBox([BRAKE.x - 0.5, 0, BRAKE.z - 0.24], [BRAKE.x + 0.5, FLOOR + 0.74, BRAKE.z + 0.24])], []),
    part("tub", waterTub, [solidBox([TUB[0] - 0.25, 0, TUB[2] - 0.25], [TUB[0] + 0.25, FLOOR + 0.36, TUB[2] + 0.25])], []),
    part("cart", cart, [solidBox([CART.x - 0.76, 0, CART.z - 1.15], [CART.x + 0.76, FLOOR + 0.96, CART.z + 1.12]), solidBox([CART.x - 0.42, 0, CART.z + 1.12], [CART.x + 0.42, 0.35, CART.z + 2.62])], []),
    part("hay-low", () => laid(LAST_HAY, [9, 14], 0.2, 60), laidBoxes(LAST_HAY, [2, 3]), []),
    part("sledge", () => [...sledge(), ...rails()], [solidBox([SLEDGE.x - 0.46, 0, SLEDGE.z - 1], [SLEDGE.x + 0.46, FLOOR + 0.42, SLEDGE.z + 1]), solidBox([RAILS.x - 0.05, 0, RAILS.from], [IX, FLOOR + 0.25, RAILS.to])], []),
  ],
  rooms: [{ name: "barn", area: { x: [-HX, HX], z: [-HZ, HZ] }, floor: FLOOR, ceiling: CEILING }],
  doorways: [
    { name: "gate", panel: GATE.front, into: "barn", door: LEAF },
    { name: "back-gate", panel: GATE.back, into: "barn", door: LEAF },
  ],
  lights: [
    { name: "day-gates", room: "barn", at: [6.7, 2.55, 3], colour: DAY, strength: 19, reach: 12, window: true },
    { name: "day-hatches", room: "barn", at: [-3.4, 2.5, 1.7], colour: DAY, strength: 19, reach: 12, window: true },
    { name: "lantern-door", room: "barn", at: [LANTERNS.door[0] + 1.05, 2.1, LANTERNS.door[2] - 0.35], colour: FLAME, strength: 18, reach: 12 },
    { name: "lantern-gate", room: "barn", at: [LANTERNS.gate[0] + 0.7, 2.3, LANTERNS.gate[2] + 1.15], colour: FLAME, strength: 17, reach: 12 },
  ],
};
