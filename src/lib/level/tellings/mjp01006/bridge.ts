// Under the town's bridge in the evening, and the forest road from it. Elli stands in the dry bed of a
// stream, beside three dead devils. A trunk that a flood left lies across it: she jumps over it to the
// stone with the book, and climbs to the road. Five come over the bridge to her as she reads the book,
// or as she reaches the road with it unread.
//
// The bed is x 0.6 to 13 at BED, the trunk across it at TRUNK, and the way up its bank x 13 to 18.6, all
// along z 0. The bridge stands behind, its middle at BRIDGE. Its road comes round to Elli's at x 22, and
// from its end a path goes down the bank to the stone. The road goes over a low heave at x 28 to 39 and
// on to the turn at the camp (./camp.ts).

import { placeBook, placeMade, placePerson, ramp, type MomentDef, type Outcome, type ShapeDef, type Spot } from "@vanahalv/level";
import type { Scene } from "./scene";
import { BROTHERS, FIVE, LAST, WIVES } from "./six";
import { ROAD } from "./way";

const EARTH = "#5e5643";
/** The dry bed, below the road. */
const BED = -2;
/** Where she stands as the level starts, two steps from the trunk. */
export const START = { x: 5, z: 0, y: BED } as const;
/** Where the trunk lies over her way: too high to step over, and half as high as she jumps. */
export const TRUNK = { x: 7.1, z: 0, y: BED } as const;
/** The bridge's middle. Its deck comes down to the road's height 3.55 m to either side. */
const BRIDGE = { x: 8.6, z: -6, y: BED } as const;
const FOOT = 3.55;

const flat = (id: string, x: readonly [number, number], z: readonly [number, number], top = 0): ShapeDef => ({
  id,
  at: [(x[0] + x[1]) / 2, top - 0.5, (z[0] + z[1]) / 2],
  size: [x[1] - x[0], 1, z[1] - z[0]],
  colour: EARTH,
});
const bound = (id: string, x: readonly [number, number], z: readonly [number, number]): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, 1, (z[0] + z[1]) / 2], size: [x[1] - x[0], 6, z[1] - z[0]], colour: EARTH });

/**
 * Field stones set in the bank, clear of the bridge's rail, for the five to come down by: [x, wide, deep].
 * A side view's slopes fall only along it, so the way down behind it is steps. No two are alike.
 */
const TREAD = 0.37;
const STONES = [[14.1, 2, 0.72], [13.98, 1.84, 0.8], [14.12, 2.06, 0.7], [13.96, 1.84, 0.78], [14.06, 2.04, 0.74], [13.86, 1.8, 0.8], [13.96, 2, 0.72]] as const;
const BANK: readonly ShapeDef[] = STONES.map(([x, wide, deep], i) => {
  const [front, top] = [-4.2 + TREAD * (i + 1), (BED * (i + 1)) / (STONES.length + 1)];
  return { id: `stream-step-${i + 1}`, at: [x, top - 0.25, front - deep / 2], size: [wide, 0.5, deep], colour: "#8d8a7f" };
});

const bridge = placeMade("stone-bridge", { id: "stream-bridge", name: "stream-bridge", location: "stream", at: BRIDGE });
// Its roots lie on the far side, so that nothing of it hides the stone with the book.
const trunk = placeMade("flood-trunk", { id: "stream-trunk", name: "stream-trunk", location: "stream", at: TRUNK, yaw: -90 });
/** The stone with the book on it, near enough to her that on a phone it is clear of the buttons as the level starts. */
export const STONE = { x: 9.1, z: 0.86, y: BED } as const;
const stone = placeMade("stone-seat", { id: "stream-stone", name: "stream-stone", location: "stream", at: STONE, yaw: 12, state: "seat" });
const book = placeBook({
  id: "stream-book",
  name: "book",
  location: "stream",
  at: { x: STONE.x, z: STONE.z - 0.04, y: BED + 0.41 },
  yaw: 190,
  passages: ["one-a-day", "under-the-bridge", "three-heads", "into-the-ground", "a-kings-daughter"],
  // Read once they are with her, it brings nobody.
  read: (ctx): Outcome => (ctx.solved("the-five-come") ? {} : { stage: "stream-they-come", ...joined, checkpoint: "stream-by-the-stone" }),
});

const joined: Outcome = { solve: "the-five-come", companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }])) };

/** The five, in the order they come over the bridge. */
const FILE = [...BROTHERS, ...WIVES, LAST];
const each = (spots: readonly Spot[]) => Object.fromEntries(FILE.map((id, i) => [id, spots[i]!]));
/** On the bridge's road, as high as its deck is there. */
const deck = (x: number, z: number): Spot => ({ x, z, y: Math.max(0, BED + Math.min(3.2, 3.2 - (Math.abs(x - BRIDGE.x) - 1.3) * 0.51)) });
/** Where they come in, on the bridge and behind it, and where each is when the first is at the path down. All go at one pace, so the file keeps its gaps. */
const FROM_TOWN: readonly Spot[] = [deck(7.9, -5.8), deck(6.8, -6.2), deck(5.7, -5.8), deck(4.6, -6.2), deck(3.5, -5.9)];
const OVER: readonly Spot[] = [deck(14, -4.9), deck(13.2, -5.7), deck(12.1, -6), deck(11, -5.8), deck(9.9, -6)];
/** Down the bank to her. */
const DOWN: readonly Spot[] = [{ x: 12.5, z: -0.85, y: BED }, { x: 13.8, z: -1.8, y: -1.7 }, { x: 14.1, z: -3.27, y: -0.7 }, { x: 14.3, z: -4.4 }, deck(13.6, -5.4)];
/** Where they come in with her on the road already, on the bridge at the picture's edge, and where each is behind her at the road's corner. */
const BEHIND: readonly Spot[] = [deck(9.4, -5.8), deck(8.3, -6.2), deck(7.2, -5.8), deck(6.1, -6.2), deck(5, -5.9)];
const CATCH_UP: readonly Spot[] = [{ x: 19.1, z: -4 }, { x: 18.2, z: -4.9 }, { x: 17.1, z: -5.3 }, { x: 16, z: -5.6 }, { x: 14.9, z: -5.6 }];

export const bridgeScene: Scene = {
  text: {
    stream: ["Under the bridge", "Silla all"],
    road: ["The sandy road", "Liivane tee"],
    "stream-bridge": ["the bridge", "sild"],
    "stream-stone": ["a stone", "kivi"],
    "stream-trunk": ["a trunk left by the flood", "suurveest jäänud puutüvi"],
    "devil-three": ["a dead devil with three heads", "surnud kolme peaga vanahalb"],
    "devil-six": ["a dead devil with six heads", "surnud kuue peaga vanahalb"],
    "devil-twelve": ["a dead devil with twelve heads", "surnud kaheteistkümne peaga vanahalb"],
  },
  locations: [
    { id: "stream", name: "stream", kind: "exterior", view: "side", area: { x: [0, 24], z: [-9, 4] } },
    { id: "road", name: "road", kind: "exterior", view: "side", area: { x: [24, 44], z: [-6, 4] } },
  ],
  // What is left of the day, on this side of the bridge and the road: without it the bed and what lies in it are grey on grey.
  sources: ([[4.6, 0.9], [10.2, 0.9], [16.4, 2], [23, 3], [31, 3.4], [39.5, 3]] as const).map(([x, y], i) => ({ id: `stream-dusk-${i + 1}`, at: { x, z: 3.2, y }, colour: "#cfc2de", strength: 17, reach: 11, active: (ctx) => !ctx.solved("plan-heard") })),
  shapes: [
    flat("stream-bed", [0.4, 13], [-2.7, 3.5], BED),
    flat("stream-bed-arch", [BRIDGE.x - 2.4, BRIDGE.x + 2.4], [-9, -2.7], BED),
    // The way up out of it, the steps down the bank from the bridge's end, and the road over the bridge.
    { id: "stream-path", ...ramp("x", [-2.4, 3], { at: 13, y: BED }, { at: 18.6, y: 0 }), colour: EARTH },
    ...BANK,
    flat("stream-road-west", [-8, BRIDGE.x - FOOT], [-8, -4.2]),
    flat("stream-road-east", [BRIDGE.x + FOOT, 24], [-8, -4.2]),
    flat("stream-road-corner", [18.6, 28], [-4.2, 3]),
    { id: "road-rise", ...ramp("x", [-2.6, 3], { at: 28, y: 0 }, { at: 32, y: 0.6 }), colour: EARTH },
    flat("road-heave", [32, 34.5], [-2.6, 3], 0.6),
    { id: "road-fall", ...ramp("x", [-2.6, 3], { at: 39, y: 0 }, { at: 34.5, y: 0.6 }), colour: EARTH },
    flat("road-end", [39, 47], [-2.6, 2.6]),
    bound("stream-west-end", [0.4, 0.6], [-2.7, 3.5]),
    ...bridge.shapes,
    ...stone.shapes,
    { id: "stream-alder", at: [20.6, 1.5, -7.2], size: [0.34, 3, 0.34], colour: "#4d463c" },
    { id: "stream-boulder", at: [2.4, BED + 0.3, 1.9], size: [1, 0.6, 0.8], colour: "#8d8a7f" },
    { id: "road-pine", at: [30.6, 1.6, -2.3], size: [0.3, 3, 0.3], colour: "#5d5044" },
    { id: "road-pine-last", at: [38.2, 1.5, -2.2], size: [0.3, 3, 0.3], colour: "#5d5044" },
  ],
  land: {
    ground: [
      { shapes: ["stream-bed", "stream-bed-arch"], of: "stream-bed" },
      { shapes: ["stream-path", "stream-road-west", "stream-road-east", "stream-road-corner", "road-rise", "road-heave", "road-fall", "road-end"], of: "meadow" },
    ],
    patches: [
      { of: "stream-bed", in: { line: [{ x: 13, z: -50 }, { x: 6, z: -28 }, { x: 10, z: -14 }, { x: 8.6, z: -6 }, { x: 7.4, z: 0 }, { x: 4, z: 8 }, { x: 7, z: 20 }], width: 7 } },
      // Sand by the banks, where the water ran slowest.
      { of: "sand", in: { line: [{ x: 1, z: 1.4 }, { x: 2.6, z: -0.2 }, { x: 4.6, z: -1.4 }], width: 1.5 } },
      { of: "sand", in: { line: [{ x: 8.6, z: 2.2 }, { x: 10.6, z: 0.9 }, { x: 13.6, z: -0.6 }], width: 1.4 } },
    ],
    roads: [
      { line: [{ x: -80, z: -16 }, { x: -24, z: -8 }, { x: -4, z: -6 }, { x: BRIDGE.x - 3.3, z: -6 }], width: ROAD },
      { line: [{ x: BRIDGE.x + 3.3, z: -6 }, { x: 15, z: -6 }, { x: 19, z: -4 }, { x: 22.5, z: -0.8 }, { x: 27, z: 0 }, { x: 46, z: 0 }], width: ROAD },
      { line: [{ x: 11.4, z: 0.2 }, { x: 14, z: -0.1 }, { x: 18, z: 0.1 }, { x: 21.5, z: -0.8 }], width: 0.8 },
      { line: [{ x: 13.4, z: -5.8 }, { x: 14.4, z: -4.6 }, { x: 14, z: -1.7 }, { x: 13, z: -0.8 }, { x: 12, z: 0.1 }], width: 0.7 },
    ],
    rises: [
      { line: [{ x: 13, z: -50, y: -0.4 }, { x: 6, z: -28, y: -1.5 }, { x: 10, z: -14, y: -2 }, { x: 8.6, z: -9, y: -2 }], spread: 6 },
      { line: [{ x: 6, z: 4, y: -2.1 }, { x: 4, z: 9, y: -2.5 }, { x: 7, z: 20, y: -2.9 }], spread: 6 },
      { line: [{ x: -4, z: -2, y: 0.4 }, { x: -5, z: 4, y: 0 }], spread: 4 },
      { line: [{ x: -90, z: -60, y: 6 }, { x: -30, z: -66, y: 9 }, { x: 14, z: -62, y: 6 }], spread: 40 },
      { line: [{ x: 26, z: -40, y: 4 }, { x: 44, z: -34, y: 6 }], spread: 26 },
    ],
    bounds: ["stream-west-end"],
    planting: [
      // Along the stream, behind the bridge.
      { in: { line: [{ x: 13, z: -50 }, { x: 6, z: -28 }, { x: 10, z: -14 }, { x: 9, z: -10 }], width: 13 }, density: 5, mix: { alder: 4, bush: 3 } },
      // The banks and the road's edges.
      { in: [{ x: [-14, 24], z: [-14, -3] }, { x: [12, 24], z: [-4, -1] }], density: 6, mix: { bush: 1 }, size: [0.5, 1] },
      { in: [{ x: [-16, 26], z: [-13, -1.4] }, { x: [12, 26], z: [2, 9] }], density: 60, mix: { "tall-grass": 1 } },
      { in: [{ x: [0, 14], z: [-10, -1.4] }], density: 22, mix: { stone: 1 }, size: [0.3, 0.8] },
      { in: [{ x: [-60, 4], z: [-50, -16] }, { x: [15, 30], z: [-46, -14] }], density: 1.4, mix: { birch: 3, pine: 1, bush: 2 } },
      // The road: two uneven walls of bushes, with pines over them.
      { in: { x: [25, 45], z: [-5.4, -2.9] }, density: 85, mix: { bush: 1 }, size: [0.7, 1.7] },
      { in: { x: [23, 46], z: [-20, -5] }, density: 7, mix: { pine: 4, birch: 2, bush: 3 } },
      { in: [{ x: [24, 44], z: [-6, -1.4] }, { x: [24, 44], z: [2, 9] }], density: 110, mix: { "tall-grass": 1 } },
    ],
    standing: [
      { shapes: ["stream-alder"], of: "alder", size: 1.1 },
      { shapes: ["stream-boulder", ...BANK.map((s) => s.id)], of: "stone" },
      { shapes: ["road-pine", "road-pine-last"], of: "pine", size: 0.66 },
    ],
    places: {
      stream: { backdrop: "village-edge", foreground: true, mist: 0.5, light: 3 },
      road: { backdrop: "village-edge", foreground: true, light: 2.6 },
    },
  },
  actors: [
    { id: "devil-three", name: "devil-three", ...placePerson("devil-three", "fall"), done: true, location: "stream", at: { x: 1.9, z: -2, y: BED - 0.12 }, yaw: 270 },
    { id: "devil-six", name: "devil-six", ...placePerson("devil-six", "fall"), done: true, location: "stream", at: { x: 7.7, z: -6.6, y: BED }, yaw: 168 },
    { id: "devil-twelve", name: "devil-twelve", ...placePerson("devil-twelve", "fall"), done: true, location: "stream", at: { x: 9.8, z: -7, y: BED }, yaw: 196 },
  ],
  objects: [bridge.object, stone.object, book.object, trunk.object],
  books: [book.book],
  arrivals: [
    // With the book unread, they come as she reaches the road.
    { id: "stream-up", area: { x: [20.4, 24], z: [-2, 2] }, active: (ctx) => !ctx.solved("the-five-come"), act: () => ({ stage: "stream-they-catch-up", ...joined, checkpoint: "stream-on-the-road" }) },
  ],
  moments: [
    // Over the bridge from the town's side, and down the bank to her.
    {
      id: "stream-they-come",
      beats: [
        { seconds: 6, enter: each(FROM_TOWN), walk: each(OVER), elli: { face: { x: 9.6, z: -6, y: 1.6 } } },
        { seconds: 3.8, walk: each(DOWN), elli: { face: { x: 14.2, z: -3, y: 0 } } },
      ],
    } satisfies MomentDef,
    { id: "stream-they-catch-up", beats: [{ seconds: 9.4, enter: each(BEHIND), walk: each(CATCH_UP), elli: { face: { x: 14, z: -5.6, y: 1.2 } } }] } satisfies MomentDef,
  ],
  encounters: [{ id: "the-five-come", area: { x: [0.6, 24], z: [-2, 2] } }],
  checkpoints: [
    { id: "stream-by-the-stone", location: "stream", at: { x: 11, z: 0, y: BED } },
    { id: "stream-on-the-road", location: "stream", at: { x: 22, z: 0 } },
  ],
};
