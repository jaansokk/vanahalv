// The tall log smithy: the log smithy (./smithyLog.ts) made longer and 0.3 m higher, with its room
// laid out afresh round a wide bare floor, for a scene that needs room to run and jump. The logs, the
// roof, the doors, the forge and the tools are the original's, drawn by its own code. The middle of
// one long wall is a hatch, a low opening that a level closes with something of its own, such as the
// bored board (../made/things/boring.ts).
//
// Shapes only: no photograph or drawing is copied. Pending an expert's review, like every heritage
// asset: never for villains.
//
// The frame is the original's: x runs along its length, with the door at +x and the forge at -x. The
// hatch is in the middle of the long wall at +z, and a half circle of 3.5 m round it is bare. In a
// level with yaw 0 the door faces the camera of the iso view, and the hatch's wall, at -x there, and
// the forge's end stay drawn while Elli is inside.

import { Matrix4, Euler, Quaternion, Vector3 } from "three";
import { wallTop, type Panel, type Point, type Roof, type Wall } from "../buildings";
import type { BuildingPart, PartBox, WalkIn } from "./building";
import { rod, tint, varied } from "./shapes";
import { bar } from "./house";
import * as own from "./smithyLog";
import { HZ, IZ, LOG, R, REACH, drawings, solidBox, type List } from "./smithyLog";

/** How much further each end is from the middle than the original's, in metres. */
const MORE = 1.4;
/** How much higher everything over the door is: one more course of logs, on stones a little higher. */
const RISE = 0.3;
const BASE = own.BASE + RISE - LOG.rise;
const HX = own.HX + MORE;
const IX = HX - R;
const FLOOR = own.FLOOR;
/** The underside of the ceiling's boards. */
const CEILING = own.CEILING + RISE;
/** Where the beams cross the room, and their underside. In a jump from the floor Elli's head comes to 2.31 m. */
const BEAMS = [-2.35, -0.6, 1.15, 2.9] as const;
const BEAM = { r: own.BEAM.r, y: CEILING - own.BEAM.under } as const;
/** The middle of the bare floor, at the hatch's wall, and how far it reaches. */
export const BARE = { x: 0, z: IZ, r: 3.5 } as const;

/** The hatch: how far it reaches to each side of the wall's middle, its sill and its head, from the ground. */
export const HATCH = { half: 0.65, bottom: 0.22, top: 1.045 } as const;
const POST = 0.09;
const DOOR: Panel = { ...own.DOOR, at: HX };
const WINDOW = { ...own.WINDOW, from: 2.7, to: 3.42 } as const;
const ROOF: Roof = { ...own.ROOF, length: own.ROOF.length + 2 * MORE, eave: own.ROOF.eave + RISE, ridge: own.ROOF.ridge + RISE };

/** Things of the original's put elsewhere: turned about the upright axis, then moved. `size` makes them narrower. */
function placed(list: List, at: Point, turn = 0, size: Point = [1, 1, 1]): List {
  const m = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(0, turn, 0)), new Vector3(1, 1, 1)).multiply(new Matrix4().makeScale(...size));
  return list.map(([surface, g]) => [surface, g.clone().applyMatrix4(m)]);
}
/** A box of the original's, put with the things it stands for. It turns by quarters. */
function boxed(b: PartBox, at: Point, turn = 0, size: Point = [1, 1, 1]): PartBox {
  const [c, s] = [Math.round(Math.cos(turn)), Math.round(Math.sin(turn))];
  const [x, y, z] = [b.at[0] * size[0], b.at[1] * size[1], b.at[2] * size[2]];
  const [w, h, d] = [b.size[0] * size[0], b.size[1] * size[1], b.size[2] * size[2]];
  return { at: [x * c + z * s + at[0], y + at[1], z * c - x * s + at[2]], size: c ? [w, h, d] : [d, h, w] };
}

const HALF_TURN = Math.PI;
const QUARTER = Math.PI / 2;

// The walls. The long ones start half a course higher than the ones they cross.

const JAMB = 0.18;
const WALLS = {
  back: { axis: "z", at: -HX, from: -HZ, to: HZ, base: BASE, courses: 10, offset: 0 },
  door: { axis: "z", at: HX, from: -HZ, to: HZ, base: BASE, courses: 11, offset: 0, openings: [{ from: DOOR.from - JAMB, to: DOOR.to + JAMB, bottom: 0, top: DOOR.top + 0.14 }] },
  // The hatch takes three courses out, up to the log over its head.
  hatch: { axis: "x", at: HZ, from: -HX, to: HX, base: BASE, courses: 10, offset: 0.5, openings: [{ from: -HATCH.half - 0.04, to: HATCH.half + 0.04, bottom: 0.3, top: 1 }] },
  window: { axis: "x", at: -HZ, from: -HX, to: HX, base: BASE, courses: 10, offset: 0.5, openings: [{ from: WINDOW.from - 0.05, to: WINDOW.to + 0.05, bottom: WINDOW.bottom - 0.02, top: WINDOW.top + 0.02 }] },
} satisfies Record<string, Wall>;
/** The original's walls have a course less, so what it says of its upper logs is said of the next one here. */
const consoles = (k: number) => own.consoles(k - 1);
const doorEnds = (k: number) => own.doorEnds(k - 1);

const across = (wall: Wall, a: number, b: number, y0: number, y1: number): PartBox => (wall.axis === "x" ? solidBox([a, y0, wall.at - R], [b, y1, wall.at + R]) : solidBox([wall.at - R, y0, a], [wall.at + R, y1, b]));
/** A wall's boxes, with a gap at `hole`. */
function wallBoxes(wall: Wall, hole?: { from: number; to: number; bottom: number; top: number }): PartBox[] {
  const top = wallTop(wall, LOG);
  if (!hole) return [across(wall, wall.from, wall.to, 0, top)];
  return [
    across(wall, wall.from, hole.from, 0, top),
    across(wall, hole.to, wall.to, 0, top),
    ...(hole.bottom > 0 ? [across(wall, hole.from, hole.to, 0, hole.bottom)] : []),
    across(wall, hole.from, hole.to, hole.top, top),
  ];
}

/** The hatch's wall: its sill beam cut down under the opening, an upright on either side of that, the shelf and the lantern. */
function hatchWall(): List {
  const [, ...stones] = own.under(1, MORE, BASE);
  const { half, bottom, top } = HATCH;
  const sill = (a: number, b: number, y: number): List[number] => ["logsX", bar([a, 0, HZ - 0.12], [b, y, HZ + 0.115], 0.72)];
  const out = half + POST;
  const list: List = [sill(-HX, -half, BASE + 0.16), sill(-half, half, bottom), sill(half, HX, BASE + 0.16), ...stones];
  for (const s of [-1, 1]) list.push(["boards", bar([s * half, bottom - 0.06, HZ - R - 0.015], [s * out, top + 0.05, HZ + R + 0.015], 0.8)]);
  list.push(...placed(own.shelf(), [-1.15, 0, 0]), ...placed(own.lantern(own.LANTERN), [LANTERN[0] - own.LANTERN[0], 0, 0]));
  return list;
}
const LANTERN: Point = [2.1, own.LANTERN[1], own.LANTERN[2]];

const windowTo: Point = [own.WINDOW.from + WINDOW.to, 0, 0];

// What stands in the room: along the walls and in the corners, clear of the bare floor.

const [BACK, SIDE]: [Point, Point] = [[-MORE, 0, 0], [-MORE, RISE, 0]];
/** The bellows are narrower here, against the back wall. */
const BELLOWS_SIZE: Point = [0.77, 1, 1];
const BELLOWS_AT: Point = [own.IX * BELLOWS_SIZE[0] - IX, 0, 0];
const ANVIL = { x: -1.27, z: -1.64 } as const;
/** Its horn points to the forge, so that its sledge leans on the wall's side. */
const ANVIL_AT: Point = [ANVIL.x + own.ANVIL.x, 0, ANVIL.z + own.ANVIL.z];
const TROUGH_SIZE: Point = [0.85, 1, 1];
const TROUGH_AT: Point = [-0.88, 0, -IZ + own.TROUGH.x1 * TROUGH_SIZE[0] + 0.005];
const COAL_AT: Point = [1.36 - own.COAL.x[0], 0, 0];
const BENCH_AT: Point = [2.42 + own.BENCH.x1, 0, 0];
const BARREL_AT: Point = [3.95 - own.BARREL.x, 0, 1.55 - own.BARREL.z];
/** The block by the hearth: its middle, its radius, and its top from the ground. A book and a nail fit on it. */
export const BLOCK = { x: -2.27, z: -1.5, r: 0.27, top: FLOOR + 0.46 } as const;

function block(): List {
  const { x, z, r, top } = BLOCK;
  const at = (y: number) => new Vector3(x, y, z);
  return [
    ["dryWood", varied(rod(at(FLOOR - 0.02), at(top - 0.004), r * 1.04, 14, r), [x, 1, z])],
    ["dryWood", tint(rod(at(top - 0.006), at(top), r - 0.02, 14), 1.35)],
    // Bark left on at its foot.
    ["boards", tint(rod(at(FLOOR - 0.02), at(FLOOR + 0.1), r * 1.09, 14, r * 1.06), 0.6)],
  ];
}

const part = (name: string, draw: () => List, boxes: PartBox[], hiddenFrom?: readonly string[]): BuildingPart => ({ name, draw: () => drawings(draw()), boxes, ...(hiddenFrom ? { hiddenFrom } : {}) });

const DAY = "#dfe6ee";
const GLOW = "#ff9448";
const TAKEN = own.smithyLog.about!;

const about: WalkIn["about"] = {
  name: "Tall log smithy with a hatch",
  follows: "It is the log smithy above, made longer and higher for play. Its outside follows the smithy of the Sepa farm, from Kasaritsa on the edge of Võru town in Võrumaa, not from Setomaa, and its forge, bellows and anvil the smithy of Mäenurme farm in Tõganitsa village, Setomaa.",
  settings: TAKEN.settings,
  references: TAKEN.references,
  changed: [
    "The room is 8.7 by 3.9 m, 2.8 m longer than the original's, so that a half circle of 3.5 m round the middle of one long wall is bare floor.",
    "Walls, ceiling, beams and roof are 0.3 m higher, by one more course of logs. The door is as high as before.",
    "Four beams cross the room instead of two.",
    "In the middle of the long wall without a window is a low hatch, 1.3 by 0.8 m, between two uprights.",
    "The window and the workbench stand at the right wall by the door. In the original they are on the left.",
    "The bellows are a quarter narrower, and the trough a little.",
    "The anvil stands by the right wall with its horn towards the forge, further from the fire than a smith would have it.",
    "What the original says of its roof, its door leaves, its window and the hollow under its hearth holds here too.",
  ],
  guessed: [
    "The hatch. No smithy that was looked at has one.",
    "The chopping block by the hearth.",
    ...TAKEN.guessed,
  ],
  shared: ["Nearly everything, from the log smithy.", ...TAKEN.shared!],
  tooNew: TAKEN.tooNew,
};

const box = solidBox;
const { HEARTH, SCREEN, HOOD, TROUGH, BENCH, COAL, BARREL } = own;

export const smithyLogTall: WalkIn = {
  id: "smithy_log_tall",
  about,
  coverings: ["shingle", "plank"],
  front: -Math.PI / 2,
  log: LOG,
  roof: ROOF,
  parts: [
    part("floor", () => own.ground(MORE, ANVIL), [box([-IX, -0.05, -IZ], [HX + 0.05, FLOOR, IZ])]),
    part("wall-back", () => [["logsZ", own.logs(WALLS.back, 1, undefined, MORE)], ...placed(own.backWall(BASE), BACK)], wallBoxes(WALLS.back)),
    part("wall-door", () => [["logsZ", own.logs(WALLS.door, -1, doorEnds, MORE)], ...placed(own.doorWall(BASE), [MORE, 0, 0])], wallBoxes(WALLS.door, { ...DOOR, bottom: 0 })),
    part("wall-hatch", () => [["logsX", own.logs(WALLS.hatch, -1, consoles, MORE)], ...hatchWall()], wallBoxes(WALLS.hatch, { from: -HATCH.half, to: HATCH.half, bottom: HATCH.bottom, top: HATCH.top })),
    part("wall-window", () => [["logsX", own.logs(WALLS.window, 1, consoles, MORE)], ...own.under(-1, MORE, BASE), ...placed(own.windowFrame(), windowTo, HALF_TURN), ...placed(own.wheels(), [-1.6, 0, 0])], wallBoxes(WALLS.window)),
    { name: "roof", pieces: { roof: ROOF }, draw: () => drawings([...placed(own.chimney(), SIDE), ...placed([...own.eaves(MORE), ...own.eaveBoards(MORE)], [0, RISE, 0])]), smoke: { ...own.SMOKE, at: [own.SMOKE.at[0] + SIDE[0], own.SMOKE.at[1] + SIDE[1], own.SMOKE.at[2] + SIDE[2]] } },
    part("ceiling", () => placed(own.boarding(MORE), [0, RISE, 0]), [box([-HX, CEILING, -HZ], [HX, CEILING + 0.03, HZ])]),
    // They stop a jump from the bench or the block, and not one from the floor.
    part("beams", () => placed(own.beams(BEAMS), [0, RISE, 0]), BEAMS.map((x) => box([x - BEAM.r, BEAM.y - BEAM.r, -IZ], [x + BEAM.r, CEILING, IZ]))),
    part("forge", () => placed(own.forge(CEILING), BACK), [box([HEARTH.x0, 0, HEARTH.z0], [HEARTH.x1, HEARTH.top, SCREEN.z1]), box([HEARTH.x0, HEARTH.top, SCREEN.z0], [HEARTH.x1, HOOD.foot, SCREEN.z1]), box([-own.IX, HOOD.foot, HOOD.low[2]], [HOOD.low[1], CEILING, HOOD.low[3]])].map((b) => boxed(b, BACK)), []),
    part("bellows", () => placed(own.bellows(), BELLOWS_AT, 0, BELLOWS_SIZE), [box([-IX, 0, SCREEN.z1], [-3.46, 1.2, 1.36])], []),
    part("iron-bars", () => placed(own.bars(), BACK), [box([-IX, 0, 1.4], [-2.42 - MORE, 1.4, IZ])]),
    part("block", block, [box([BLOCK.x - 0.23, 0, BLOCK.z - 0.23], [BLOCK.x + 0.23, BLOCK.top, BLOCK.z + 0.23])]),
    part("anvil", () => placed(own.anvil(), ANVIL_AT, HALF_TURN), [box([ANVIL.x - 0.26, 0, ANVIL.z - 0.26], [ANVIL.x + 0.26, FLOOR + own.ANVIL.stump - 0.06, ANVIL.z + 0.26]), box([ANVIL.x - 0.38, 0.5, ANVIL.z - 0.07], [ANVIL.x + 0.23, own.ANVIL.high, ANVIL.z + 0.07])]),
    part("trough", () => placed(own.trough(), TROUGH_AT, QUARTER, TROUGH_SIZE), [boxed(box([TROUGH.x0, 0, TROUGH.z0], [TROUGH.x1, FLOOR + TROUGH.high, TROUGH.z1]), TROUGH_AT, QUARTER, TROUGH_SIZE)]),
    part("coal-box", () => placed(own.coalBox(), COAL_AT), [boxed(box([COAL.x[0], 0, -IZ], [COAL.x[1], FLOOR + COAL.high + 0.06, COAL.z[1]]), COAL_AT)]),
    part("workbench", () => placed(own.bench(), BENCH_AT, HALF_TURN), [box([BENCH.x0, 0, BENCH.z0 - 0.05], [BENCH.x1, FLOOR + BENCH.high - 0.06, IZ]), box([BENCH.x0 + 0.24, 0, BENCH.z0 - 0.2], [BENCH.x0 + 0.44, 0.85, BENCH.z0])].map((b) => boxed(b, BENCH_AT, HALF_TURN))),
    part("barrel", () => placed(own.barrel(), BARREL_AT), [boxed(box([BARREL.x - 0.25, 0, BARREL.z - 0.25], [BARREL.x + 0.25, FLOOR + BARREL.high, BARREL.z + 0.25]), BARREL_AT)]),
  ],
  rooms: [{ name: "smithy", area: { x: [-HX, HX], z: [-HZ, HZ] }, floor: FLOOR, ceiling: CEILING }],
  doorways: [{ name: "entrance", panel: DOOR, into: "smithy", door: own.LEAF, porch: { x: [HX, HX + REACH.front], z: [-HZ, HZ] } }],
  lights: [
    { name: "forge", room: "smithy", at: [-1.3 - MORE, 1.25, -1.05], colour: GLOW, strength: 16, reach: 9.5 },
    { name: "doorway", room: "smithy", at: [2.15 + MORE, 1.5, 0], colour: DAY, strength: 8, reach: 8, window: true, doorway: "entrance" },
    { name: "window", room: "smithy", at: [(WINDOW.from + WINDOW.to) / 2, 1.7, -0.95], colour: DAY, strength: 9, reach: 9, window: true },
    { name: "lantern", room: "smithy", at: [LANTERN[0], LANTERN[1], LANTERN[2] - 0.45], colour: "#ffb469", strength: 6.5, reach: 8.5 },
  ],
};
