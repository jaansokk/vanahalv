// Elli's measuring yard, invented. Nothing here comes from a tale. Each station shows where her
// body's limit lies, as a child of six, 1.15 m tall: a row of blocks to hop onto or catch, taller
// ledges that go on past her reach, a hut with a door, a table, a bench and a shelf, a sack to carry,
// a grown woman and a dog to stand beside, three rails to pass under, and a pool that deepens in
// steps. A bell at the far end ends the level.
//
// Ground: the yard is x -12 to 12 and z -8 to 8, seen from above, and its stations read from the
// left. The tall ledges stand along the west side, x -11.9 to -10.5, rising from z 0.5 north to
// -7.9, and the blocks along the north side, z -7.9 to -6.5, rising from x 2.3 west to -8.9, so the
// tallest of each stand furthest from the camera and from the hut's roof. A wall behind each row is
// higher than she jumps from its top. The hut is x 4.2 to 8.6 and z -7.6 to -4, its door at x 6.4
// in the south wall. The rails cross a lane along x, at x -8, -6 and -4 between z 4.8 and 6.8. The
// pool is x 3 to 8.6 and z 4.6 to 7.6, shallow at its west end. The way from the start, by the west
// end, past the hut's door to the bell by the east fence is flat, open ground: every station stands
// to one side of it.
//
// The measures are the stations' own. A block's or a ledge's id gives
// its top in centimetres, a rail's its underside, and a pool step's its depth.

import { defineLevel, type Box, type InteractionDef, type ObjectChange, type ObjectDef, type Place, type ShapeDef } from "@vanahalv/level";

const GROUND = "#4f5140";
const LANE = "#5e5643";
const FENCE = "#4a3f33";
const STONE = "#6f6a5c";
const WOOD = "#5a4632";
const WALL = "#6d5f4c";
const ROOF = "#3f342b";
const DOOR = "#8a6a45";
const HANDLE = "#d8c9a0";
const WATER = "#3f5a66";
const BED = "#4b4a3a";

/** How wide and deep each block and ledge is: room to stand on. */
const BLOCK = 1.4;

/** A block in the row along the north side, its top `top` metres up. Lower than she catches, it is hopped onto, and has no grip. */
const block = (id: string, x: number, top: number): ShapeDef => ({ id, at: [x, top / 2, -7.2], size: [BLOCK, top, BLOCK], colour: STONE, ...(top >= 0.9 ? { grip: "ledge" as const } : {}) });

/** A tall ledge in the row along the west side, caught from the ground east of it. */
const ledge = (id: string, z: number, top: number): ShapeDef => ({ id, at: [-11.2, top / 2, z], size: [BLOCK, top, BLOCK], colour: STONE, grip: "ledge" });

/** A rail across the lane at `x`, its underside `under` metres above the ground, on a post at each end. */
function rail(id: string, x: number, under: number): ShapeDef[] {
  return [
    { id, at: [x, under + 0.05, 5.8], size: [0.1, 0.1, 2.1], colour: WOOD },
    { id: `${id}-post-north`, at: [x, (under + 0.2) / 2, 4.8], size: [0.12, under + 0.2, 0.12], colour: WOOD },
    { id: `${id}-post-south`, at: [x, (under + 0.2) / 2, 6.8], size: [0.12, under + 0.2, 0.12], colour: WOOD },
  ];
}

/** A step of the pool's floor, from `x` east for 1.4 m, `depth` metres under the surface. */
const poolStep = (id: string, x: number, depth: number): ShapeDef => ({ id, at: [x + 0.7, (-depth - 2) / 2, 6.1], size: [1.4, 2 - depth, 3], colour: BED });

/**
 * A wall along x, at `z`, with a doorway 1.1 m wide in it, at `door`, and a lintel over it at 2.1 m:
 * two pieces and the lintel, each with `extra`, as hiding it from the room inside.
 */
function wallWithDoor(id: string, z: number, from: number, to: number, door: number, height: number, extra: Partial<ShapeDef> & { colour: string }): ShapeDef[] {
  const half = 0.55;
  const t = 0.2;
  const piece = (pid: string, a: number, b: number, y: number, h: number): ShapeDef => ({ id: pid, at: [(a + b) / 2, y, z], size: [b - a, h, t], ...extra });
  return [
    piece(`${id}-a`, from - t / 2, door - half, height / 2, height),
    piece(`${id}-b`, door + half, to + t / 2, height / 2, height),
    piece(`${id}-lintel`, door - half, door + half, (2.1 + height) / 2, height - 2.1),
  ];
}

/** Where a door's spot stands above the ground: its handle's height, less the reach's lift. */
const HANDLE_SPOT = 0.7;

/** The door's leaf, 1 m wide and 2.05 m high, with a handle on each face. */
const LEAF: Box[] = [
  { at: [0, 0.35, 0], size: [1, 2.05, 0.08], colour: DOOR },
  { at: [0.33, 0.3, 0.07], size: [0.12, 0.05, 0.05], colour: HANDLE },
  { at: [0.33, 0.3, -0.07], size: [0.12, 0.05, 0.05], colour: HANDLE },
];

/** How the hut's door stands open: swung aside about its hinge, against the wall's inside. */
const OPEN: ObjectChange = { state: "open", place: { location: "hut", x: 5.94, z: -4.55, y: HANDLE_SPOT }, yaw: 90 };

/** Where the sack rests on the table, and the jar on the shelf. */
const ON_TABLE: Place = { location: "hut", x: 7.5, z: -6.6, y: 0.75 };
const ON_SHELF: Place = { location: "hut", x: 5.7, z: -7.35, y: 1.4 };

/** A sign: a post and a board, which Interact reads. It gives its station's measures. */
function sign(id: string, x: number, z: number): ObjectDef {
  return {
    id,
    name: "sign",
    location: "yard",
    at: { x, z },
    boxes: [
      { at: [0, 0.5, 0], size: [0.1, 1, 0.1], colour: WOOD },
      { at: [0, 0.85, 0.06], size: [0.7, 0.4, 0.05], colour: "#b8a77f" },
    ],
  };
}

const read = (id: string, line: string): InteractionDef => ({ id: `read-${id}`, target: { object: id }, prompt: "read", act: () => ({ say: line }) });

export default defineLevel({
  format: 1,
  id: "figure-yard",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Measuring yard (invented)",
      yard: "Yard",
      hut: "Hut",
      woman: "the grown woman",
      dog: "the dog",
      "hut-door": "the hut door",
      "open-door": "Open the door",
      table: "the table",
      sack: "the sack",
      jar: "the jar",
      bell: "the bell",
      sign: "the sign",
      read: "Read the sign",
      "sign-blocks": "Blocks, from the right: 0.3, 0.45, 0.6, 0.9, 1.2, 1.5, 1.8 and 2.1 m high. Hop onto a low one. Jump at a pale edge to catch it.",
      "sign-ledges": "Ledges, from the near end: 2.4, 2.7, 3, 3.3, 3.6 and 3.9 m high. Jump at the nearest to catch its edge. The others are too high to catch.",
      "sign-hut": "The doorway is 2.1 m high. Inside, the table is 0.75 m high, the bench 0.45 m and the shelf 1.4 m.",
      "sign-rails": "Rails, from the left: 1.2, 1.45 and 1.75 m above the ground. Each is high enough to walk under.",
      "sign-pool": "The pool deepens in steps: 0.2, 0.5, 0.9 and 1.3 m. The shallow end is the way out. Carrying something, she wades the first two and stops at the third: she swims with empty hands.",
      "set-on-table": "Put the sack on the table",
      "shelve-jar": "Put the jar back on the shelf",
      "ring-bell": "Ring the bell",
      "ending-bell": "The bell rings across the yard. The measuring yard is done.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Mõõduõu (välja mõeldud)",
      yard: "Õu",
      hut: "Onn",
      woman: "täiskasvanud naine",
      dog: "koer",
      "hut-door": "onni uks",
      "open-door": "Ava uks",
      table: "laud",
      sack: "kott",
      jar: "purk",
      bell: "kell",
      sign: "silt",
      read: "Loe silti",
      "sign-blocks": "Pakud paremalt alates: 0,3; 0,45; 0,6; 0,9; 1,2; 1,5; 1,8 ja 2,1 m kõrged. Madalale pakule hüppa peale. Heleda serva poole hüpates saad sellest kinni haarata.",
      "sign-ledges": "Astangud lähemast otsast alates: 2,4; 2,7; 3; 3,3; 3,6 ja 3,9 m kõrged. Hüppa lähima serva poole, et sellest kinni haarata. Teised on haaramiseks liiga kõrgel.",
      "sign-hut": "Ukseava on 2,1 m kõrge. Sees on laud 0,75 m, pink 0,45 m ja riiul 1,4 m kõrge.",
      "sign-rails": "Latid vasakult alates: 1,2; 1,45 ja 1,75 m maast. Iga lati alt mahub läbi.",
      "sign-pool": "Bassein süveneb astmeliselt: 0,2; 0,5; 0,9 ja 1,3 m. Välja saab madalast otsast. Kui tal on midagi käes, kahlab ta kaks esimest astet ja peatub kolmanda ees: ujub ta tühjade kätega.",
      "set-on-table": "Pane kott lauale",
      "shelve-jar": "Pane purk riiulile tagasi",
      "ring-bell": "Löö kella",
      "ending-bell": "Kell heliseb üle õue. Mõõduõu on läbitud.",
    },
  },
  variations: [{ id: "time", scope: "playthrough", options: ["daytime", "evening"], default: "daytime" }],
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", area: { x: [-12, 12], z: [-8, 8] } },
    // The hut keeps the yard's camera, so she reads at one size against everything in the level.
    { id: "hut", name: "hut", kind: "interior", view: "iso", area: { x: [4.2, 8.6], z: [-7.6, -4] }, doors: ["hut-door"] },
  ],
  shapes: [
    // The ground, 2 m thick so that it walls the pool, and the yard's fences.
    { id: "yard-ground", at: [0, -1, -1.7], size: [24, 2, 12.6], colour: GROUND },
    { id: "ground-south-west", at: [-4.5, -1, 6.3], size: [15, 2, 3.4], colour: GROUND },
    { id: "ground-south-east", at: [10.3, -1, 6.3], size: [3.4, 2, 3.4], colour: GROUND },
    { id: "pool-rim-south", at: [5.8, -1, 7.8], size: [5.6, 2, 0.4], colour: GROUND },
    { id: "fence-west", at: [-12, 0.5, 0], size: [0.15, 1, 16], colour: FENCE },
    { id: "fence-east", at: [12, 0.5, 0], size: [0.15, 1, 16], colour: FENCE },
    { id: "fence-north", at: [0, 0.5, -8], size: [24, 1, 0.15], colour: FENCE },
    { id: "fence-south", at: [0, 0.5, 8], size: [24, 1, 0.15], colour: FENCE },

    // Steps and ledges. The blocks rise from the right: the low ones to hop onto, and from 0.9 m,
    // where her catch begins, each with edges to catch.
    block("block-30", 1.6, 0.3),
    block("block-45", 0.2, 0.45),
    block("block-60", -1.2, 0.6),
    block("block-90", -2.6, 0.9),
    block("block-120", -4, 1.2),
    block("block-150", -5.4, 1.5),
    block("block-180", -6.8, 1.8),
    block("block-210", -8.2, 2.1),
    // A jump lifts her feet before she catches, so she catches the highest block. These go on up,
    // away from the camera, past where her reach gives out: she catches the first, 2.4 m high.
    ledge("ledge-240", -0.2, 2.4),
    ledge("ledge-270", -1.6, 2.7),
    ledge("ledge-300", -3, 3),
    ledge("ledge-330", -4.4, 3.3),
    ledge("ledge-360", -5.8, 3.6),
    ledge("ledge-390", -7.2, 3.9),
    // The walls behind them, each higher than a jump from its highest top, so that she can't walk or
    // jump off the back of a block and out of the yard.
    { id: "block-wall", at: [-3.3, 1.9, -8], size: [11.2, 3.8, 0.2], colour: WALL },
    { id: "ledge-wall-north", at: [-10.5, 2.8, -8], size: [3.2, 5.6, 0.2], colour: WALL },
    { id: "ledge-wall-west", at: [-12, 2.8, -3.8], size: [0.2, 5.6, 8.6], colour: WALL },

    // The hut, whose roof and camera-facing walls hide while Elli is inside. Its walls are 2.4 m high.
    { id: "hut-floor", at: [6.4, 0.01, -5.8], size: [4.2, 0.02, 3.4], colour: "#6b5a47", solid: false },
    { id: "hut-west", at: [4.2, 1.2, -5.8], size: [0.2, 2.4, 3.8], colour: WALL },
    { id: "hut-north", at: [6.4, 1.2, -7.6], size: [4.6, 2.4, 0.2], colour: WALL },
    { id: "hut-east", at: [8.6, 1.2, -5.8], size: [0.2, 2.4, 3.8], colour: WALL, hiddenFrom: ["hut"] },
    ...wallWithDoor("hut-south", -4, 4.2, 8.6, 6.4, 2.4, { colour: WALL, hiddenFrom: ["hut"] }),
    { id: "hut-roof", at: [6.4, 2.5, -5.8], size: [5, 0.2, 4.2], colour: ROOF, hiddenFrom: ["hut"] },
    // A shelf on the north wall, its top 1.4 m up, and a bench 0.45 m high beside the reach to it:
    // too short to take the jar down from the floor, she takes it from the bench.
    { id: "shelf", at: [5.4, 1.37, -7.35], size: [1.4, 0.06, 0.3], colour: WOOD },
    { id: "bench", at: [4.85, 0.225, -6.9], size: [1, 0.45, 0.5], colour: WOOD },

    // Rails to pass under, on a lane marked on the ground, with open ground north of their posts.
    { id: "rail-lane", at: [-6, 0.01, 5.8], size: [6.4, 0.02, 1.8], colour: LANE, solid: false },
    ...rail("rail-120", -8, 1.2),
    ...rail("rail-145", -6, 1.45),
    ...rail("rail-175", -4, 1.75),

    // The pool: its floor steps down from the west, and the water's top is level with the yard.
    // Nowhere is it deep enough for her to dive, 1.39 m. With the sack or the jar in her hands she
    // wades the two shallow steps and the third holds her back: she swims with empty hands, and one
    // she walks off the bank with goes back where she took it from.
    poolStep("pool-step-20", 3, 0.2),
    poolStep("pool-step-50", 4.4, 0.5),
    poolStep("pool-step-90", 5.8, 0.9),
    poolStep("pool-step-130", 7.2, 1.3),
    { id: "pool", at: [5.8, -0.65, 6.1], size: [5.6, 1.3, 3], colour: WATER, water: true },

    // The post the bell hangs from.
    { id: "bell-post", at: [11.4, 0.65, 0], size: [0.12, 1.3, 0.12], colour: FENCE },
    { id: "bell-arm", at: [11.2, 1.2, 0], size: [0.5, 0.06, 0.06], colour: FENCE, solid: false },
  ],
  // Figures for scale, north of the way so that Elli stands in front of them: a woman as tall as the
  // grown Elli, and a dog.
  actors: [
    { id: "woman", name: "woman", asset: "library:human_woman_medieval", location: "yard", at: { x: -7.2, z: 0.8 }, height: 1.66 },
    { id: "dog", name: "dog", asset: "library:animal_dog", location: "yard", at: { x: -6, z: 0.6 }, height: 0.7 },
  ],
  objects: [
    sign("blocks-sign", -3.3, -4.6),
    sign("ledges-sign", -9.7, 1.1),
    sign("hut-sign", 5, -3.4),
    sign("rails-sign", -9.4, 4.2),
    sign("pool-sign", 2.2, 5.4),
    // The hut's door, shut as written: its leaf stands in the south wall, under a lintel at 2.1 m.
    { id: "hut-door", name: "hut-door", location: "hut", at: { x: 6.4, z: -4, y: HANDLE_SPOT }, yaw: 0, state: "shut", solidIn: ["shut"], boxes: LEAF },
    // A table, its top 0.75 m up.
    {
      id: "table",
      name: "table",
      location: "hut",
      at: { x: ON_TABLE.x, z: ON_TABLE.z },
      solidIn: ["rest"],
      boxes: [
        { at: [0, 0.72, 0], size: [1.2, 0.06, 0.7], colour: WOOD },
        { at: [-0.52, 0.345, -0.27], size: [0.08, 0.69, 0.08], colour: WOOD },
        { at: [0.52, 0.345, -0.27], size: [0.08, 0.69, 0.08], colour: WOOD },
        { at: [-0.52, 0.345, 0.27], size: [0.08, 0.69, 0.08], colour: WOOD },
        { at: [0.52, 0.345, 0.27], size: [0.08, 0.69, 0.08], colour: WOOD },
      ],
    },
    // Something to carry: a sack on the ground by the hut, to put on the table or on a low block.
    { id: "sack", name: "sack", asset: "library:item_cloth_sack", size: 0.55, carry: true, location: "yard", at: { x: 8, z: -2.6 } },
    // Something to take down: a jar on the shelf.
    {
      id: "jar",
      name: "jar",
      location: "hut",
      at: { x: ON_SHELF.x, z: ON_SHELF.z, y: ON_SHELF.y },
      carry: true,
      boxes: [
        { at: [0, 0.09, 0], size: [0.14, 0.18, 0.14], colour: "#b9a37a" },
        { at: [0, 0.2, 0], size: [0.1, 0.04, 0.1], colour: "#3b3026" },
      ],
    },
    // The bell, low enough for her hand.
    {
      id: "bell",
      name: "bell",
      location: "yard",
      at: { x: 11, z: 0, y: 0.8 },
      boxes: [
        { at: [0, 0.1, 0], size: [0.16, 0.2, 0.16], colour: "#b08d4a" },
        { at: [0, 0.28, 0], size: [0.02, 0.16, 0.02], colour: "#3b3026" },
      ],
    },
  ],
  interactions: [
    read("blocks-sign", "sign-blocks"),
    read("ledges-sign", "sign-ledges"),
    read("hut-sign", "sign-hut"),
    read("rails-sign", "sign-rails"),
    read("pool-sign", "sign-pool"),
    // Opening the door with Interact: an ordinary interaction, offered while it is shut. It leaves Elli where she stands.
    { id: "open-hut-door", target: { object: "hut-door" }, prompt: "open-door", offered: (ctx) => ctx.world.objects["hut-door"]?.state === "shut", act: () => ({ objects: { "hut-door": OPEN } }) },
    // The sack goes on the table and comes off it again, and the jar goes back on the shelf, so she
    // can try the same reach again.
    {
      id: "set-on-table",
      target: { place: ON_TABLE },
      prompt: "set-on-table",
      offered: (ctx) => ctx.world.carrying === "sack",
      act: () => ({ objects: { sack: { place: ON_TABLE } } }),
    },
    {
      id: "shelve-jar",
      target: { place: ON_SHELF },
      prompt: "shelve-jar",
      offered: (ctx) => ctx.world.carrying === "jar",
      act: () => ({ objects: { jar: { place: ON_SHELF } } }),
    },
    {
      id: "ring-bell",
      target: { object: "bell" },
      prompt: "ring-bell",
      // It ends the level, so it is offered only while Elli faces the bell.
      consequential: true,
      act: () => ({ end: "bell-rung" }),
    },
  ],
  checkpoints: [
    { id: "yard-start", location: "yard", at: { x: -8.5, z: 2.5 } },
    { id: "by-the-hut", location: "yard", at: { x: 6.4, z: -2.4 }, reach: { x: [5.4, 7.4], z: [-3.4, -1.4] } },
  ],
  start: "yard-start",
  endings: [{ id: "bell-rung", text: "ending-bell" }],
});
