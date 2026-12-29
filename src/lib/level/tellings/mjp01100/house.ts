// The pale house, from outside. The boy breaks a piece off its wall, and once Elli breaks one off
// beside his, an old woman comes out, has them in to eat, and goes off to pick berries before the door.
// What is seen of its door from outside while the children are in it is in ./room.ts.
//
// Rough: white boxes, until the house of white bread can be cut away on this side too. It stands with
// its front to +x, so that its door is seen as they come, and from inside the low door is.

import { bound, flat, type AwayDef, type LevelContext, type ObjectDef, type Scene, type ShapeDef } from "@vanahalv/level";
import { flockAt, REEDS } from "./lake";
import { ACROSS, by, HOUSE, SEAM, tuft } from "./way";
import { picks } from "./wood";

const PLACE = "clearing";
const WEST = -25;
/** The house from its middle: its room and the gold room behind it, and how thick its walls are. */
export const IN = { x: 2.5, north: -3.83, south: 3.83, parted: [-1.35, -1.05] as const, wall: 0.45, high: 2.4 } as const;
const OUT = { x: IN.x + IN.wall, north: IN.north - IN.wall, south: IN.south + IN.wall } as const;
/** The front door: from z to z, and how high. */
export const DOOR = { from: 1.1, to: 2.1, middle: 1.6, high: 1.95 } as const;
/** The keyhole, in the door's outer face, on the side away from its hinge. */
const LOCK = 1.32;
export const KEYHOLE = by(OUT.x - 0.08, LOCK, 0.98);
/** The same once the door stands open: it opens outwards, right back against the wall. */
const OPEN_LOCK = 2 * DOOR.to - LOCK;
const OPEN_KEYHOLE = by(OUT.x + 0.14, OPEN_LOCK, 0.98);
/** Where the old woman picks berries, some four metres from the door, and where she stands to look at the keyhole, beside the camera's line to it. */
export const AT_HER_BERRIES = by(6.3, 3.6);
export const AT_THE_KEYHOLE = by(OUT.x + 0.5, LOCK - 0.34);
/** Where the boy stands inside, to put something through it. */
export const BEHIND_THE_KEYHOLE = by(IN.x - 0.4, LOCK);
/** The doorstep, inside and out. */
export const INSIDE_THE_DOOR = by(IN.x - 0.5, DOOR.middle);
export const DOORSTEP = by(OUT.x + 0.7, DOOR.middle);
/** Beside the open door, where she shows them the keyhole. */
const AT_THE_OPEN_KEYHOLE = by(OUT.x + 0.7, OPEN_LOCK - 0.4);
/** Where the boy tears at the wall, and where Elli does, beside him. */
const HOLES = { boy: by(OUT.x, 0.45, 0.85), elli: by(OUT.x, -0.35, 0.75) } as const;
const BOY_EATS = by(OUT.x + 0.5, 0.5);

const CRUST = "#e6d6b4";
const CRUMB = "#f1e8d2";
const ROOF = "#c79a5c";
const INDOORS = ["room", "gold-room"] as const;
/** A box of the house from x to x, y to y and z to z, about its middle. */
const wall = (id: string, x: readonly [number, number], y: readonly [number, number], z: readonly [number, number], more: Partial<ShapeDef> = {}): ShapeDef => ({
  id,
  at: [HOUSE.x + (x[0] + x[1]) / 2, (y[0] + y[1]) / 2, HOUSE.z + (z[0] + z[1]) / 2],
  size: [x[1] - x[0], y[1] - y[0], z[1] - z[0]],
  colour: CRUST,
  ...more,
});
const FRONT = [IN.x, OUT.x] as const;
const FULL = [0, 2.5] as const;
/** Low enough to look in over, where a wall is cut away. */
const STUB = 0.2;
const cut = { hiddenFrom: INDOORS };
/** Over and before the gold room, which nobody sees into until its door is open. */
const kept = { hiddenFrom: ["gold-room"] };
const PARTED = IN.parted[1];
/** A wall that is cut away while they are indoors, but for its foot. */
const cutWall = (id: string, x: readonly [number, number], z: readonly [number, number], from: Partial<ShapeDef> = cut) => [wall(`${id}-foot`, x, [0, STUB], z), wall(id, x, [STUB, FULL[1]], z, from)];
const GAP = { from: -1.95, to: -1.05, high: 1.6 } as const;

const walls: readonly ShapeDef[] = [
  wall("house-back", [-OUT.x, -IN.x], FULL, [OUT.north, OUT.south]),
  wall("house-north", [-IN.x, OUT.x], FULL, [OUT.north, IN.north]),
  ...cutWall("house-south", [-IN.x, OUT.x], [IN.south, OUT.south]),
  ...cutWall("house-front-gold", FRONT, [IN.north, PARTED], kept),
  ...cutWall("house-front-north", FRONT, [PARTED, DOOR.from]),
  ...cutWall("house-front-south", FRONT, [DOOR.to, IN.south]),
  wall("house-lintel", FRONT, [DOOR.high, FULL[1]], [DOOR.from, DOOR.to], cut),
  // The window, lit, and seen from across the clearing.
  { ...wall("house-window", [OUT.x - 0.02, OUT.x + 0.02], [1.05, 1.7], [-0.95, -0.35], cut), glow: "#ffc56a", colour: "#d8a24e", solid: false },
  // A loaf's top.
  ...([["room", PARTED, OUT.south + 0.1, 0, 0.6, cut], ["gold", OUT.north - 0.1, PARTED, 0.6, 0, kept]] as const).flatMap(([part, from, to, north, south, over]) => [
    wall(`house-roof-${part}`, [-OUT.x - 0.1, OUT.x + 0.1], [2.5, 3], [from, to], { ...over, colour: ROOF }),
    wall(`house-roof-top-${part}`, [-OUT.x + 0.4, OUT.x - 0.4], [3, 3.45], [from + north, to - south], { ...over, colour: ROOF }),
  ]),
  wall("house-chimney", [-1.9, -1.4], [3.4, 4.1], [2.4, 2.9], { ...cut, colour: CRUST }),
  // Between the room and the gold room, whose low door is its own object.
  wall("house-parting-left", [-IN.x, GAP.from], FULL, IN.parted, { colour: CRUMB, hiddenFrom: ["gold-room"] }),
  wall("house-parting-right", [GAP.to, IN.x], FULL, IN.parted, { colour: CRUMB, hiddenFrom: ["gold-room"] }),
  wall("house-parting-over", [GAP.from, GAP.to], [GAP.high, FULL[1]], IN.parted, { colour: CRUMB, hiddenFrom: ["gold-room"] }),
];
export const LOW_DOOR = { x: (GAP.from + GAP.to) / 2, z: IN.parted[1], wide: GAP.to - GAP.from, high: GAP.high } as const;

/** Its leaf, shut, and swung out right back against the wall, where it is in nobody's way. It stays in sight from inside, so that she can choose it. */
const door: ObjectDef = {
  id: "house-door",
  name: "house-door",
  location: PLACE,
  at: by(0, 0),
  state: "shut",
  boxes: [
    { at: [OUT.x - 0.14, DOOR.high / 2, DOOR.middle], size: [0.12, DOOR.high, DOOR.to - DOOR.from], colour: "#a5733a", in: ["shut"] },
    // The lock's plate and the hole in it, on both sides.
    ...[OUT.x - 0.07, OUT.x - 0.21].flatMap((x) => [
      { at: [x, 0.98, LOCK] as const, size: [0.02, 0.26, 0.17] as const, colour: "#6d5a34", in: ["shut"] },
      { at: [x, 0.98, LOCK] as const, size: [0.03, 0.1, 0.055] as const, colour: "#120d08", in: ["shut"] },
    ]),
    { at: [OUT.x + 0.07, DOOR.high / 2, DOOR.to + 0.5], size: [0.1, DOOR.high, 0.98], colour: "#a5733a", in: ["open"] },
    { at: [OUT.x + 0.125, 0.98, OPEN_LOCK], size: [0.02, 0.26, 0.17], colour: "#6d5a34", in: ["open"] },
    { at: [OUT.x + 0.135, 0.98, OPEN_LOCK], size: [0.02, 0.1, 0.055], colour: "#120d08", in: ["open"] },
  ],
  solidIn: ["shut", "open"],
};

/** The holes the two of them have torn. Rough: a dark patch where bread is gone. */
const hole = (id: string, at: { x: number; z: number; y?: number }): ObjectDef => ({
  id,
  name: "bread-wall",
  location: PLACE,
  at: { x: at.x, z: at.z },
  state: "whole",
  hiddenIn: ["whole"],
  boxes: [
    { at: [0.01, at.y!, 0], size: [0.03, 0.34, 0.42], colour: "#b9a47c" },
    { at: [0.02, at.y! + 0.03, 0.03], size: [0.03, 0.2, 0.25], colour: "#8d784f" },
  ],
  solidIn: [],
});

/** Only on the far side of where they walk, as in the wood, and a few saplings. */
const TREES = [[10.2, -11.6], [4.6, -12.9], [-1.6, -10.7], [-6.3, -9.8], [-9.2, -11.2], [-11.7, -9], [-16.3, -12.7], [-19.4, -8.3], [-20.6, -11.7], [-23.6, -10.4], [-21.4, -4.8]] as const;
const trees: readonly ShapeDef[] = TREES.map(([x, z], i) => ({ id: `clearing-tree-${i}`, at: [x, 1.4, z], size: [0.34, 2.8, 0.34], colour: "#4d4034" }));
const SAPLINGS = [[-2.5, 6.8], [-5.5, 7.8], [-15.4, -8.1], [-17.5, 7.6], [-23.1, -3.1], [7.2, 8.4]] as const;
const saplings: readonly ShapeDef[] = SAPLINGS.map(([x, z], i) => ({ id: `clearing-sapling-${i}`, at: [x, 0.7, z], size: [0.16, 1.4, 0.16], colour: "#4d4034" }));
const stones: readonly ShapeDef[] = ([[1.5, -5.4, 1.1], [-1.5, 8.9, 0.8], [-5.3, -4.2, 0.7], [-11.1, 9.7, 1.2], [8.6, 5.8, 0.9]] as const).map(([x, z, size], i) => ({ id: `clearing-stone-${i}`, at: [x, 0.27 * size, z], size: [size, 0.54 * size, 0.8 * size], colour: "#6c7064" }));
/** Scattered over the clearing, and thicker where she picks. */
const BERRIES: readonly (readonly [x: number, z: number])[] = [
  [7.4, 1.3], [4.2, -6.1], [3.4, -2.7], [-0.5, -1.8], [-1.4, -4.8], [-3.4, 2.9], [1.8, 4.6], [-7.1, -7.4], [-20.5, 4.3], [-22.2, 7.6],
  ...([[0.5, 0.35], [-0.35, 0.95], [1.2, -0.5], [-0.9, -0.55], [0.7, 1.5]] as const).map(([dx, dz]) => [AT_HER_BERRIES.x + dx, AT_HER_BERRIES.z + dz] as const),
];
const BOUNDS = [
  bound("clearing-north", [WEST, SEAM.middle], [ACROSS[0] - 0.2, ACROSS[0]], [-2, 4]),
  bound("clearing-south", [WEST, SEAM.middle], [ACROSS[1], ACROSS[1] + 0.2], [-2, 4]),
  bound("clearing-west", [WEST - 0.2, WEST], ACROSS),
];

/** A little closer than the clearing is seen, with the door, the two holes and all three of them in it. */
const AT_THE_DOOR: AwayDef = { location: PLACE, at: by(OUT.x + 0.8, 1.2, 0.85), distance: 0.6 };

const boyIsHere = (ctx: LevelContext) => {
  const boy = ctx.companion("boy");
  return boy !== null && Math.hypot(boy.x - HOLES.boy.x, boy.z - HOLES.boy.z) < 1.6;
};

export const houseScene: Scene = {
  text: {
    clearing: ["Clearing", "Lagendik"],
    "house-door": ["the door", "uks"],
    "bread-wall": ["the wall of white bread", "saiast sein"],
    "gnarled-stick": ["a gnarled stick", "konksus kepp"],
    "break-off": ["Break off a piece", "Murra tükk"],
  },
  facts: { bites: 0 },
  locations: [{ id: PLACE, name: "clearing", kind: "exterior", view: "iso", area: { x: [WEST, SEAM.middle], z: ACROSS } }],
  shapes: [flat("clearing-ground", [WEST, SEAM.farBank], ACROSS), ...walls, ...trees, ...saplings, ...stones, ...BOUNDS],
  objects: [
    door,
    hole("boys-hole", HOLES.boy),
    hole("ellis-hole", HOLES.elli),
    // Rough: the stick that leans by the door until the witch takes it.
    { id: "stick-outside", name: "gnarled-stick", location: PLACE, at: by(OUT.x + 0.12, 3.55), state: "leaning", hiddenIn: ["taken"], boxes: [{ at: [0, 0.65, 0], size: [0.05, 1.3, 0.05], colour: "#3f2f20" }, { at: [0.05, 1.28, 0], size: [0.16, 0.08, 0.07], colour: "#3f2f20" }], solidIn: [] },
    ...BERRIES.map((at, i) => tuft(`clearing-berries-${i}`, PLACE, at, i)),
  ],
  interactions: [
    {
      id: "break-off-a-piece",
      target: { place: { location: PLACE, ...HOLES.elli } },
      prompt: "break-off",
      reach: 1.8,
      act: (ctx) => ({ facts: { bites: (ctx.world.facts.bites as number) + 1 }, objects: { "ellis-hole": { state: "torn" } } }),
    },
    ...BERRIES.map((_, i) => picks(`clearing-berries-${i}`)),
  ],
  arrivals: [
    {
      // He goes ahead to it and eats.
      id: "the-boy-eats-the-house",
      area: { x: [by(OUT.x, 0).x, by(OUT.x + 9, 0).x], z: ACROSS },
      active: (ctx) => ctx.solved("over-the-lake"),
      act: () => ({ companions: { boy: { doing: "waiting", place: { location: PLACE, ...BOY_EATS } } }, objects: { "boys-hole": { state: "torn" } } }),
    },
    {
      // Nobody opens to one child alone: she comes once both of them eat, whoever was first.
      id: "both-eat-the-house",
      area: { x: [by(OUT.x, 0).x, SEAM.farBank], z: ACROSS },
      active: (ctx) => ctx.solved("over-the-lake") && (ctx.world.facts.bites as number) > 0 && boyIsHere(ctx),
      act: () => ({
        stage: "she-asks-them-in",
        objects: { "boys-hole": { state: "torn" }, "house-door": { state: "open" } },
        companions: { boy: { doing: "following" }, "old-woman": { doing: "waiting", place: { location: PLACE, ...AT_HER_BERRIES } } },
        solve: "walls-torn",
        checkpoint: "by-the-house",
      }),
    },
    {
      // Both are out with the gold, and it is night. The ducks sleep in the reeds on this side.
      id: "both-outside",
      area: { x: [by(OUT.x + 0.5, 0).x, SEAM.farBank], z: ACROSS },
      active: (ctx) => ctx.solved("gold-found") && (ctx.companion("boy")?.x ?? -99) > by(OUT.x, 0).x,
      act: () => ({ objects: { "house-door": { state: "shut" } }, solve: "out-of-the-house", checkpoint: "out-in-the-night" }),
    },
  ],
  moments: [
    {
      // She asks why they tear at her walls, and has them in to eat. She shows them the keyhole in the open
      // door, for a finger once they have eaten, and goes off to her berries.
      id: "she-asks-them-in",
      beats: [
        { seconds: 0.5, objects: { "boys-hole": { state: "torn" }, "house-door": { state: "open" } }, elli: { face: by(OUT.x, DOOR.middle, 1.1) } },
        { seconds: 1.4, waits: 2, enter: { "old-woman": INSIDE_THE_DOOR }, walk: { "old-woman": DOORSTEP }, away: AT_THE_DOOR, elli: { face: by(OUT.x, DOOR.middle, 1.3) } },
        { seconds: 2.1, quote: "my-walls", face: { "old-woman": HOLES.elli }, elli: { face: { ...DOORSTEP, y: 1.3 } } },
        { seconds: 2.4, quote: "come-in", face: { "old-woman": INSIDE_THE_DOOR }, elli: { face: { ...INSIDE_THE_DOOR, y: 0.9 } } },
        { seconds: 2.8, quote: "a-finger", walk: { "old-woman": AT_THE_OPEN_KEYHOLE }, face: { "old-woman": OPEN_KEYHOLE }, elli: { face: OPEN_KEYHOLE } },
        { seconds: 0.8, away: null, walk: { "old-woman": AT_HER_BERRIES }, elli: { face: { ...INSIDE_THE_DOOR, y: 0.9 } } },
      ],
    },
  ],
  encounters: [{ id: "walls-torn", area: { x: [by(OUT.x, 0).x, by(OUT.x + 9, 0).x], z: ACROSS } }],
  checkpoints: [
    { id: "by-the-house", location: PLACE, at: by(OUT.x + 1.6, 1.4) },
    { id: "out-in-the-night", location: PLACE, at: by(OUT.x + 1.8, 1.6) },
  ],
  land: {
    ground: [{ shapes: ["clearing-ground"], of: "meadow" }],
    bounds: BOUNDS.map((b) => b.id),
    standing: [
      { shapes: trees.map((t) => t.id), of: "spruce" },
      { shapes: saplings.map((t) => t.id), of: "spruce", size: 0.3 },
      { shapes: stones.map((t) => t.id), of: "stone" },
    ],
    // Grass, for it is open to the sky, but for the needles under the trees, and trodden earth in the house and round it.
    patches: [
      ...[...TREES, ...SAPLINGS].map(([x, z], i) => ({ of: "forest" as const, in: { at: { x, z }, radius: i < TREES.length ? 3 : 1.4 } })),
      { of: "mud", in: { x: [by(-OUT.x - 0.5, 0).x, by(OUT.x + 0.7, 0).x], z: [by(0, OUT.north - 0.5).z, by(0, OUT.south + 0.4).z] } },
    ],
    planting: [{ in: [{ x: [WEST - 14, SEAM.farBank], z: [ACROSS[0] - 15, ACROSS[0] - 0.8] }, { x: [WEST - 14, WEST - 1], z: ACROSS }], density: 5, mix: { spruce: 3, pine: 1 } }],
    places: { [PLACE]: { light: 5 } },
  },
};

/** The ducks have crossed the bank's side by the time anybody is indoors, and are asleep in the reeds. */
export const DUCKS_ASLEEP = flockAt("far", REEDS.far, "asleep", 180);
