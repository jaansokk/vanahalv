// The brow over the valley, and the forest that eats the five. The road comes out of the pines onto a
// brow, where the five stay behind. Elli slides down a scar of bare sand to a shelf, and goes hand over
// hand along a bough over the dry stream's bed, which a heap of branches fills. As she lands on the far
// bank the five come after her, all at once, and the heap closes on them and goes on along the road.
//
// The brow is at 0, up to x 131. The shelf and the far bank are DOWN, on either side of the bed, whose
// middle is at BED. From the far bank the road climbs to the flats at FLATS, which run on into the
// shore's scene. The ravine opens towards -z, into the wide valley.

import { placeMade, ramp, type ArrivalDef, type LevelContext, type ObjectDef, type Outcome, type ShapeDef } from "@vanahalv/level";
import type { Line, Scene } from "./scene";
import { FIVE } from "./six";
import { ROAD, SEAM } from "./way";

const VALLEY = "valley";
export const BED = 142;
export const DOWN = -3;
/** The flats between the valley and the lake, and where the shore's scene takes over. */
export const FLATS = -0.9;
export const SHORE = 163;
/** The bed's two banks. */
const [NEAR, FAR] = [BED - 2.3, BED + 2.3];
/** The slide's top and foot. */
const [TOP, FOOT] = [131.4, 134.7];

/** How far to either side of the lane's middle its ground reaches. */
const WIDE = [-3, 3] as const;
const EARTH = "#5e5643";
const level = (id: string, x: readonly [number, number], top: number): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, top - 0.5, 0], size: [x[1] - x[0], 1, WIDE[1] - WIDE[0]], colour: EARTH });
const slope = (id: string, foot: { at: number; y: number }, top: { at: number; y: number }): ShapeDef => ({ id, ...ramp("x", WIDE, foot, top), colour: EARTH });

const heap = placeMade("branch-heap", { id: "valley-heap", name: "valley-heap", location: VALLEY, at: { x: BED, z: 0, y: DOWN }, state: "still", solidIn: [] });
const scar = placeMade("sand-scar", { id: "valley-sandstone", name: "valley-sandstone", location: VALLEY, at: { x: 133.8, z: -3.3, y: DOWN } });
const bank = placeMade("torn-bank", { id: "valley-bank", name: "valley-bank", location: VALLEY, at: { x: FAR, z: 0, y: DOWN }, solidIn: [] });
const tree = placeMade("hanging-bough", { id: "valley-tree", name: "valley-tree", location: VALLEY, at: { x: BED, z: 0, y: DOWN } });

/** A huge foot's print on the road, unseen until the heap has gone by: of its right foot on that side of the lane, and of its left on the other. */
export const NOT_YET = "not-yet";
export const footprint = (id: string, location: string, x: number, z: number, y: number, yaw: number): ObjectDef => placeMade(z > 0 ? "giant-footprint" : "giant-footprint-left", { id, name: "valley-footprint", location, at: { x, z, y }, yaw, state: NOT_YET, hiddenIn: [NOT_YET], solidIn: [] }).object;
/** The prints of both scenes on the flats, by their number. */
export const FOOTPRINTS = ["valley-print-1", "valley-print-2", "valley-print-3", "shore-print-1", "shore-print-2", "shore-print-3", "shore-print-4", "shore-print-5"] as const;

/** Where each of the five waits on the brow, off her lane. */
const WAITS = [
  { x: 129.7, z: -0.95 },
  { x: 128.5, z: -1.75 },
  { x: 127.6, z: -0.95 },
  { x: 129.3, z: -2.3 },
  { x: 126.6, z: -1.6 },
] as const;
const waiting = () => Object.fromEntries(FIVE.map((id, i) => [id, { doing: "waiting" as const, place: { location: VALLEY, ...WAITS[i]! } }]));
const going = (ctx: LevelContext) => ctx.world.companions?.[FIVE[0]]?.doing === "following";

/** In the moment: where each comes in at the slope's foot, runs to along the bank, and how high and how far it leaps, in two rows, so that each shows over the heap. */
const LEAPS = [
  { from: { x: 137.9, z: -0.8 }, to: { x: NEAR - 0.45, z: -0.8 }, height: 0.95, far: 4.2 },
  { from: { x: 137.4, z: -1.5 }, to: { x: NEAR - 0.95, z: -1.5 }, height: 1.25, far: 3.9 },
  { from: { x: 136.8, z: -0.8 }, to: { x: NEAR - 1.55, z: -0.8 }, height: 0.8, far: 3.6 },
  { from: { x: 136.3, z: -1.5 }, to: { x: NEAR - 2.05, z: -1.5 }, height: 1.1, far: 3.4 },
  { from: { x: 135.7, z: -0.8 }, to: { x: NEAR - 2.6, z: -0.8 }, height: 0.9, far: 3.2 },
] as const;
const all = <T>(of: (leap: (typeof LEAPS)[number]) => T) => Object.fromEntries(FIVE.map((id, i) => [id, of(LEAPS[i]!)]));

/** What the heap does under her as she goes along the bough, from `x` on. */
const under = (id: string, x: number, state: string, say?: string): ArrivalDef => ({ id, area: { x: [x, FAR], z: [-1, 1] }, act: () => ({ objects: { "valley-heap": { state } }, ...(say ? { say } : {}) }) });

const MIDDLE = { x: BED, z: 0, y: DOWN } as const;

const text: Record<string, Line> = {
  valley: ["Valley", "Org"],
  "valley-heap": ["a heap of old branches", "vanade okste hunnik"],
  "valley-sandstone": ["a bank of sandstone", "liivakivist kallas"],
  "valley-bank": ["the far bank", "teine kallas"],
  "valley-tree": ["a leaning tree", "viltune puu"],
  "valley-footprint": ["a huge footprint", "tohutu jalajälg"],
  "valley-ask": ["“Wait here,” says Elli.", "„Oodake siin,“ ütleb Elli."],
  "valley-not-far": ["They shake their heads. “It isn't far. We can jump it.”", "Nad raputavad pead. „See pole kaugel. Hüppame üle.“"],
  "valley-go-first": ["“You go first, little brother. We'll come after.”", "„Mine sina ees, väike vend. Me tuleme järele.“"],
  "valley-stirs": ["The branches move. There is no wind.", "Oksad liiguvad. Tuult ei ole."],
  "valley-eyes": ["Two eyes look up from the heap.", "Hunniku seest vaatavad üles kaks silma."],
  "valley-gapes": ["The whole heap opens under Elli.", "Terve hunnik läheb Elli all lahti."],
  "valley-slip": ["Elli lands in the branches and scrambles back to the bank.", "Elli kukub okste sisse ja rabeleb tagasi kaldale."],
  "valley-they-run": ["Behind her all five come running.", "Tema taga tulevad kõik viis joostes."],
  "valley-inside": ["They are all inside it.", "Nad on kõik selle sees."],
};

export const forestScene: Scene = {
  text,
  locations: [{ id: VALLEY, name: "valley", kind: "exterior", view: "side", lane: 0, area: { x: [SEAM.brow, SHORE], z: [-6, WIDE[1]] } }],
  turns: [{ id: "valley-turn", from: "clearing", to: VALLEY, area: { x: [118, 126], z: [-3, 3] }, begins: { x: 118.5, z: 0 }, settles: { x: 125.5, z: 0 } }],
  shapes: [
    level("valley-brow", [SEAM.brow, 129.4], 0),
    slope("valley-edge", { at: TOP, y: -0.3 }, { at: 129.4, y: 0 }),
    { ...slope("valley-scar", { at: FOOT, y: DOWN }, { at: TOP, y: -0.3 }), slippery: true },
    level("valley-shelf", [FOOT, NEAR], DOWN),
    level("valley-bed", [NEAR, FAR], DOWN - 0.95),
    level("valley-far-bank", [FAR, 149.4], DOWN),
    slope("valley-climb", { at: 149.4, y: DOWN }, { at: 158, y: FLATS }),
    level("valley-flats", [158, SHORE], FLATS),
    { id: "valley-bough", at: [BED + 0.05, DOWN + 2.3, 0], size: [5.6, 0.2, 0.3], colour: EARTH, grip: "branch", undrawn: true },
    // It is for hanging from: twigs over it keep her from climbing up on it, where the heap would rise through her.
    { id: "valley-over-the-bough", at: [BED + 0.05, DOWN + 3.3, 0], size: [5.6, 1, 0.5], undrawn: true },
  ],
  objects: [heap.object, tree.object, scar.object, bank.object, footprint("valley-print-1", VALLEY, 147.9, 0.35, DOWN, 84), footprint("valley-print-2", VALLEY, 159.4, -0.4, FLATS, 95), footprint("valley-print-3", VALLEY, 162, 0.35, FLATS, 86)],
  arrivals: [
    // She asks them by herself, as she has learnt to, and they won't: what follows is no mistake of the player's.
    { id: "valley-asks", area: { x: [128, TOP], z: [-3, 3] }, landed: true, active: going, act: () => ({ stage: "valley-they-refuse", companions: waiting(), checkpoint: "valley-on-the-brow" }) },
    // For whoever leaps over the brow's edge in full run.
    { id: "valley-goes-first", area: { x: [130.2, FOOT], z: [-3, 3] }, active: going, act: () => ({ say: "valley-go-first", companions: waiting() }) },
    { id: "valley-down", area: { x: [136.2, 138.4], z: [-3, 3] }, active: (ctx) => !ctx.solved("forest-crossed"), act: () => ({ checkpoint: "valley-on-the-shelf" }) },
    under("valley-stirs-1", BED - 1.5, "stirring", "valley-stirs"),
    under("valley-stills", BED - 0.8, "still"),
    under("valley-stirs-2", BED - 0.2, "stirring", "valley-eyes"),
    under("valley-opens", BED + 0.8, "gaping", "valley-gapes"),
    {
      id: "valley-landed",
      area: { x: [FAR + 0.2, 149.4], z: [-3, 3] },
      landed: true,
      // On the bank, and not on the bough's end over it.
      active: (ctx) => ctx.at === null || (ctx.at.y ?? DOWN) < DOWN + 0.8,
      act: (): Outcome => ({
        stage: "valley-they-leap",
        objects: { "valley-heap": { state: "gone" }, ...Object.fromEntries(FOOTPRINTS.map((id) => [id, { state: "rest" }])) },
        companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "away" as const }])),
        solve: "forest-crossed",
        checkpoint: "valley-far-side",
      }),
    },
  ],
  moments: [
    {
      id: "valley-they-refuse",
      beats: [
        { seconds: 2.4, say: "valley-ask", walk: Object.fromEntries(FIVE.map((id, i) => [id, WAITS[i]!])), elli: { face: { x: 127.6, z: -1, y: 1.4 } } },
        { seconds: 3, say: "valley-not-far" },
        { seconds: 2.8, say: "valley-go-first", elli: { face: { x: BED, z: 0, y: DOWN } } },
      ],
    },
    {
      id: "valley-they-leap",
      beats: [
        // They leave the brow out of the picture, and come into it down the slope.
        { seconds: 0.3, vanish: FIVE, elli: { face: { x: NEAR, z: 0, y: DOWN + 1 } } },
        { seconds: 1.1, say: "valley-they-run", enter: all((l) => ({ ...l.from, y: DOWN })), walk: all((l) => ({ ...l.to, y: DOWN })), run: true, objects: { "valley-heap": { state: "gaping" } } },
        { seconds: 1.35, leap: all((l) => ({ x: l.far, z: 0, height: l.height })), vanish: FIVE },
        { seconds: 1.4, objects: { "valley-heap": { state: "shut" } }, elli: { face: { ...MIDDLE, y: DOWN + 0.3 } } },
        { seconds: 1.9, objects: { "valley-heap": { state: "over" } }, elli: { face: { x: BED + 5, z: 0, y: DOWN + 3 } } },
        { seconds: 1.6, objects: { "valley-heap": { state: "gone" } }, elli: { face: { x: 158, z: 0, y: -1 } } },
        { seconds: 2.4, say: "valley-inside" },
      ],
    },
  ],
  hazards: [{ id: "valley-in-the-heap", area: { x: [NEAR, FAR], z: [-3, 3] }, below: DOWN - 0.25, fail: "valley-slip", active: (ctx) => !ctx.solved("forest-crossed") }],
  encounters: [{ id: "forest-crossed", area: { x: [FOOT, FAR + 0.2], z: [-3, 3] } }],
  checkpoints: [
    { id: "valley-on-the-brow", location: VALLEY, at: { x: 128, z: 0 }, reach: { x: [126.5, 129], z: [-3, 3] } },
    { id: "valley-on-the-shelf", location: VALLEY, at: { x: 137, z: 0, y: DOWN } },
    { id: "valley-far-side", location: VALLEY, at: { x: BED + 3.6, z: 0, y: DOWN } },
  ],
  land: {
    ground: [
      { shapes: ["valley-brow", "valley-edge"], of: "sand" },
      { shapes: ["valley-scar", "valley-shelf"], of: "sand" },
      { shapes: ["valley-bed"], of: "stream-bed" },
      { shapes: ["valley-far-bank", "valley-climb", "valley-flats"], of: "meadow" },
    ],
    patches: [
      { of: "forest", in: { x: [112, 128], z: [-34, -2.2] } },
      // The scar, wider than the way down it, and the shelf's strewn foot.
      { of: "sand", in: { line: [{ x: 129, z: -4.5 }, { x: 134, z: -4 }, { x: 137, z: -6 }], width: 6 } },
      // The dry stream, down into the valley and away under the lane.
      { of: "stream-bed", in: { line: [{ x: 143, z: 14 }, { x: 142, z: 4 }, { x: 142, z: -4 }, { x: 140, z: -13 }, { x: 134, z: -27 }, { x: 136, z: -46 }], width: 3.4 } },
    ],
    roads: [
      { line: [{ x: SEAM.brow, z: 0 }, { x: 127, z: 0.1 }, { x: 129.2, z: 0 }], width: ROAD },
      { line: [{ x: 144.6, z: 0 }, { x: 150, z: 0.3 }, { x: 156, z: -0.2 }, { x: SHORE, z: 0.1 }], width: ROAD },
    ],
    rises: [
      // The wide valley, far below the brow.
      { line: [{ x: 112, z: -84, y: -24 }, { x: 202, z: -84, y: -24 }], spread: 40 },
      { line: [{ x: 112, z: -64, y: -17 }, { x: 202, z: -64, y: -17 }], spread: 20 },
      { line: [{ x: 112, z: -48, y: -11 }, { x: 150, z: -44, y: -12 }, { x: 202, z: -56, y: -9 }], spread: 34 },
      // The brow's own shoulder, and the ravine's far side, which hides the lake until she is up on the flats.
      { line: [{ x: 112, z: -17, y: 0.8 }, { x: 122, z: -15, y: 0.7 }, { x: 127, z: -9, y: 0.2 }], spread: 9 },
      { line: [{ x: 129, z: -7, y: 0.1 }, { x: 134, z: -7, y: -0.1 }, { x: 138.5, z: -7, y: DOWN - 0.1 }], spread: 5 },
      { line: [{ x: 151, z: -8, y: -2 }, { x: 157, z: -13, y: -0.1 }, { x: 166, z: -14, y: -0.1 }], spread: 9 },
      { line: [{ x: 142, z: -3, y: DOWN - 1 }, { x: 140, z: -13, y: DOWN - 2.2 }, { x: 134, z: -27, y: -8 }, { x: 136, z: -46, y: -14 }], spread: 10 },
      { line: [{ x: 142, z: 3, y: DOWN - 1 }, { x: 143, z: 14, y: DOWN - 2 }], spread: 7 },
    ],
    planting: [
      // None of them far off: by day a far tree is all fog, and would stand pale before the plate.
      { in: { x: [112, 127.5], z: [-13, -4.5] }, density: 9, mix: { pine: 6, birch: 1, spruce: 1 } },
      { in: { line: [{ x: 141, z: -8 }, { x: 139, z: -16 }], width: 9 }, density: 8, mix: { alder: 1 }, size: [0.6, 0.9] },
      { in: { x: [150, 166], z: [-13, -7] }, density: 7, mix: { spruce: 3, birch: 2, pine: 1 } },
      { in: [{ x: [112, 129], z: [-9, -1.6] }, { x: [144.6, 163], z: [-7, -1.4] }, { x: [120, 163], z: [2, 8] }], density: 45, mix: { "tall-grass": 1 } },
      { in: [{ x: [144.6, 163], z: [-12, -2.4] }, { x: [114, 128], z: [-10, -3] }], density: 5, mix: { bush: 1 }, size: [0.6, 1] },
      { in: { line: [{ x: 142, z: -3 }, { x: 140, z: -13 }], width: 5 }, density: 30, mix: { stone: 1 }, size: [0.3, 0.8] },
    ],
    places: { [VALLEY]: { backdrop: "river-valley", open: true, fog: 0.5, mist: 0.5, light: 1.6 } },
  },
};
