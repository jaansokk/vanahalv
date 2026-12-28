// Under the town's bridge at sunset, and the sandy road from it into the dusk. Elli starts in the pit
// she was struck into, in the dry bed of a stream, beside three dead devils. She hops out and climbs to
// the road, where the five come over the bridge to her: as she reads the book on the stone, or as she
// reaches the road with it unread.
//
// The bed is x 0.6 to 13 at BED, the pit in it at PIT, and the path up its bank x 13 to 18.6, all along
// z 0. The bridge stands behind, its middle at BRIDGE, and its road comes round to Elli's at x 22.
// The road goes over a low heave at x 28 to 39 and on to the turn at the camp (./camp.ts).

import { placeBook, placeMade, placePerson, ramp, type MomentDef, type Outcome, type ShapeDef, type Spot } from "@vanahalv/level";
import type { Scene } from "./scene";
import { BROTHERS, FIVE, LAST, WIVES } from "./six";
import { ROAD } from "./way";

const EARTH = "#5e5643";
/** The dry bed, below the road. */
const BED = -2;
/** Where she stands as the level starts: a hole as deep as her knees, too deep for her to step out of and not for the five. */
export const PIT = { x: 4.9, z: 0, y: BED - 0.29 } as const;
const PIT_HALF = 0.42;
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

const bridge = placeMade("stone-bridge", { id: "stream-bridge", name: "stream-bridge", location: "stream", at: BRIDGE });
/** The earth burst up round the pit, so that it is seen for one from the side. */
const hole = placeMade("driven-hole", { id: "stream-hole-rim", name: "stream-pit", location: "stream", at: { x: PIT.x, z: PIT.z, y: BED }, solidIn: [] });
const stone = placeMade("stone-seat", { id: "stream-stone", name: "stream-stone", location: "stream", at: { x: 10.4, z: 0.86, y: BED }, yaw: 12, state: "seat" });
const book = placeBook({
  id: "stream-book",
  name: "book",
  location: "stream",
  at: { x: 10.4, z: 0.82, y: BED + 0.41 },
  yaw: 190,
  passages: ["one-a-day", "under-the-bridge", "three-heads", "into-the-ground", "a-kings-daughter"],
  // Read once they are with her, it brings nobody.
  read: (ctx): Outcome => (ctx.solved("the-five-come") ? {} : { stage: "stream-they-come", ...joined, checkpoint: "stream-by-the-stone" }),
});

const joined: Outcome = { solve: "the-five-come", companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }])) };

/** The five, in the order they come over the bridge. */
const FILE = [...BROTHERS, ...WIVES, LAST];
/** Where each of them stops: on the bridge's top, or by her on the road. */
const ON_THE_BRIDGE: readonly Spot[] = [{ x: 10, z: -4.9 }, { x: 9.3, z: -5.1 }, { x: 8.5, z: -4.9 }, { x: 7.7, z: -5.1 }, { x: 6.8, z: -4.9 }].map((p) => ({ ...p, y: BED + 3 }));
const CATCH_UP: readonly Spot[] = [{ x: 19.6, z: -1.5 }, { x: 19.2, z: -2.9 }, { x: 18.2, z: -4.7 }, { x: 16.9, z: -5.4 }, { x: 15.7, z: -4.9 }];

export const bridgeScene: Scene = {
  text: {
    stream: ["Under the bridge", "Silla all"],
    road: ["The sandy road", "Liivane tee"],
    "stream-bridge": ["the bridge", "sild"],
    "stream-stone": ["a stone", "kivi"],
    "stream-pit": ["a hole", "auk"],
    "devil-three": ["a dead devil with three heads", "surnud kolme peaga vanahalb"],
    "devil-six": ["a dead devil with six heads", "surnud kuue peaga vanahalb"],
    "devil-twelve": ["a dead devil with twelve heads", "surnud kaheteistkümne peaga vanahalb"],
    "stream-in-the-hole": ["Elli stands in a hole up to her knees. The way out is a jump.", "Elli seisab põlvini augus. Välja saab hüpates."],
    "stream-hole": ["The hole is just Elli's size.", "Auk on täpselt Elli suurune."],
    "stream-five": ["Two elder brothers and three wives come over the bridge.", "Üle silla tulevad kaks vanemat venda ja kolm naist."],
    "stream-found": ["“Look how small his hole is!” says the eldest brother.", "„Vaata, kui väike tema auk on!“ ütleb vanem vend."],
    "stream-come-on": ["“Come on, little brother.”", "„Tule, väikevend.“"],
  },
  locations: [
    { id: "stream", name: "stream", kind: "exterior", view: "side", area: { x: [0, 24], z: [-9, 4] } },
    { id: "road", name: "road", kind: "exterior", view: "side", area: { x: [24, 44], z: [-6, 4] } },
  ],
  shapes: [
    // The bed, round the pit.
    flat("stream-bed-west", [0.4, PIT.x - PIT_HALF], [-2.7, 3.5], BED),
    flat("stream-bed-east", [PIT.x + PIT_HALF, 13], [-2.7, 3.5], BED),
    flat("stream-bed-behind", [PIT.x - PIT_HALF, PIT.x + PIT_HALF], [-2.7, -PIT_HALF], BED),
    flat("stream-bed-before", [PIT.x - PIT_HALF, PIT.x + PIT_HALF], [PIT_HALF, 3.5], BED),
    flat("stream-pit", [PIT.x - PIT_HALF, PIT.x + PIT_HALF], [-PIT_HALF, PIT_HALF], PIT.y),
    flat("stream-bed-arch", [BRIDGE.x - 2.4, BRIDGE.x + 2.4], [-9, -2.7], BED),
    // The path up out of it, and the road over the bridge.
    { id: "stream-path", ...ramp("x", [-2.4, 3], { at: 13, y: BED }, { at: 18.6, y: 0 }), colour: EARTH },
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
    { id: "stream-alder", at: [13.9, -0.4, -3.3], size: [0.34, 3, 0.34], colour: "#4d463c" },
    { id: "stream-boulder", at: [2.4, BED + 0.3, 1.9], size: [1, 0.6, 0.8], colour: "#8d8a7f" },
    { id: "road-pine", at: [30.6, 1.6, -2.3], size: [0.3, 3, 0.3], colour: "#5d5044" },
    { id: "road-pine-last", at: [38.2, 1.5, -2.2], size: [0.3, 3, 0.3], colour: "#5d5044" },
  ],
  land: {
    ground: [
      { shapes: ["stream-bed-west", "stream-bed-east", "stream-bed-behind", "stream-bed-before", "stream-pit", "stream-bed-arch"], of: "sand" },
      { shapes: ["stream-path", "stream-road-west", "stream-road-east", "stream-road-corner", "road-rise", "road-heave", "road-fall", "road-end"], of: "meadow" },
    ],
    patches: [
      { of: "stream-bed", in: { line: [{ x: 13, z: -50 }, { x: 6, z: -28 }, { x: 10, z: -14 }, { x: 8.6, z: -6 }, { x: 7.4, z: 0 }, { x: 4, z: 8 }, { x: 7, z: 20 }], width: 4.6 } },
      { of: "sand", in: { x: [12, 19], z: [-3.4, 4] } },
    ],
    roads: [
      { line: [{ x: -80, z: -16 }, { x: -24, z: -8 }, { x: -4, z: -6 }, { x: BRIDGE.x - 3.3, z: -6 }], width: ROAD },
      { line: [{ x: BRIDGE.x + 3.3, z: -6 }, { x: 15, z: -6 }, { x: 19, z: -4 }, { x: 22.5, z: -0.8 }, { x: 27, z: 0 }, { x: 46, z: 0 }], width: ROAD },
      { line: [{ x: 11.4, z: 0.2 }, { x: 14, z: -0.1 }, { x: 18, z: 0.1 }, { x: 21.5, z: -0.8 }], width: 0.8 },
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
      { in: { x: [26, 45], z: [4, 8] }, density: 12, mix: { bush: 1 }, size: [0.4, 0.8] },
      { in: { x: [23, 46], z: [-20, -5] }, density: 7, mix: { pine: 4, birch: 2, bush: 3 } },
      { in: [{ x: [24, 44], z: [-6, -1.4] }, { x: [24, 44], z: [2, 9] }], density: 110, mix: { "tall-grass": 1 } },
    ],
    standing: [
      { shapes: ["stream-alder"], of: "alder", size: 1.1 },
      { shapes: ["stream-boulder"], of: "stone" },
      { shapes: ["road-pine", "road-pine-last"], of: "pine", size: 0.66 },
    ],
    places: {
      stream: { backdrop: "village-edge", foreground: true, mist: 0.5 },
      road: { backdrop: "forest-road", foreground: true, light: 2.6 },
    },
  },
  actors: [
    { id: "devil-three", name: "devil-three", ...placePerson("devil-three", "fall"), done: true, location: "stream", at: { x: 1.9, z: -2, y: BED - 0.12 }, yaw: 270 },
    { id: "devil-six", name: "devil-six", ...placePerson("devil-six", "fall"), done: true, location: "stream", at: { x: 7.7, z: -6.6, y: BED }, yaw: 168 },
    { id: "devil-twelve", name: "devil-twelve", ...placePerson("devil-twelve", "fall"), done: true, location: "stream", at: { x: 9.8, z: -7, y: BED }, yaw: 196 },
  ],
  objects: [bridge.object, stone.object, book.object, hole.object],
  books: [book.book],
  arrivals: [
    { id: "stream-in-the-hole", area: { x: [PIT.x - PIT_HALF, PIT.x + PIT_HALF], z: [-1, 1] }, act: () => ({ say: "stream-in-the-hole" }) },
    // And again as she walks into its side, for whoever missed it as the level opened.
    { id: "stream-at-its-side", area: { x: [PIT.x + 0.14, PIT.x + PIT_HALF], z: [-1, 1] }, landed: true, active: ({ at }) => (at?.y ?? 0) < BED - 0.2, act: () => ({ say: "stream-in-the-hole" }) },
    { id: "stream-out", area: { x: [PIT.x + PIT_HALF, 8], z: [-1, 1] }, landed: true, act: () => ({ say: "stream-hole" }) },
    // With the book unread, they come as she reaches the road.
    { id: "stream-up", area: { x: [20.4, 24], z: [-2, 2] }, active: (ctx) => !ctx.solved("the-five-come"), act: () => ({ stage: "stream-they-catch-up", ...joined, checkpoint: "stream-on-the-road" }) },
  ],
  moments: [
    // Up onto the bridge from the town's side, to look down at her from its top.
    {
      id: "stream-they-come",
      beats: [
        ...FILE.map((id, i) => ({ seconds: 0.9, run: true, enter: { [id]: { x: 1.4, z: -5.6 - 0.8 * (i % 2) } }, walk: { [id]: ON_THE_BRIDGE[i]! }, ...(i === 0 ? { say: "stream-five", elli: { face: { x: 8.6, z: -6, y: 1.6 } } } : {}) })),
        { seconds: 2.2 },
        { seconds: 2.6, say: "stream-found" },
        { seconds: 2.4, say: "stream-come-on" },
      ],
    } satisfies MomentDef,
    {
      id: "stream-they-catch-up",
      beats: [
        ...FILE.map((id, i) => ({ seconds: 0.7, run: true, enter: { [id]: { x: 10.2, z: -6, y: BED + 3.05 } }, walk: { [id]: CATCH_UP[i]! }, ...(i === 0 ? { say: "stream-five", elli: { face: { x: 15, z: -5, y: 1.2 } } } : {}) })),
        { seconds: 2.2, say: "stream-found" },
        { seconds: 2.2, say: "stream-come-on" },
      ],
    } satisfies MomentDef,
  ],
  encounters: [{ id: "the-five-come", area: { x: [0.6, 24], z: [-2, 2] } }],
  checkpoints: [
    { id: "stream-by-the-stone", location: "stream", at: { x: 11, z: 0, y: BED } },
    { id: "stream-on-the-road", location: "stream", at: { x: 22, z: 0 } },
  ],
};
