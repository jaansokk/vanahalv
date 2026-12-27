// An invented level for the look of the country (../landscape/contract.ts). Nothing here comes from a
// tale. A lane in a side view goes over a first hill, down into a dry stream's bed, over a second hill
// and through a turn of the camera into a meadow seen from above, with a pond's edge, a wood behind it
// and a bank to climb. The boxes are as plain as any level's: the landscape draws the land over them,
// and says what lies beyond them.
//
// Ground: the lane runs along z = 0 from x 0 to 78, level at 0, up to 2 m at x 22 to 27, down to 1 m
// below at x 38 to 44, up to 1.6 m at x 56 to 61 and level again from x 70. The turn begins at x 72
// and settles at x 79. The meadow is x 78 to 110 and z -14 to 10, with the pond's shore at x 87 to 101
// from z 6.5 on, and the bank, 0.9 m high, at x 98 to 110 up to z -9.

import { defineLevel, ramp, type ShapeDef } from "@vanahalv/level";

const EARTH = "#5e5643";
const GRASS = "#4f5140";
/** How far to either side of the lane's middle its ground reaches. */
const WIDE = [-3, 3] as const;

const level = (id: string, x: readonly [number, number], z: readonly [number, number], top: number, colour = GRASS): ShapeDef => ({
  id,
  at: [(x[0] + x[1]) / 2, top - 0.5, (z[0] + z[1]) / 2],
  size: [x[1] - x[0], 1, z[1] - z[0]],
  colour,
});
const slope = (id: string, foot: { at: number; y: number }, top: { at: number; y: number }): ShapeDef => ({ id, ...ramp("x", WIDE, foot, top), colour: EARTH });
const bound = (id: string, at: [number, number, number], size: [number, number, number]): ShapeDef => ({ id, at, size, colour: GRASS });

export default defineLevel({
  format: 1,
  id: "country-road",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Country road (invented)",
      lane: "Lane over the hills",
      brow: "Second hill",
      meadow: "Meadow by the pond",
      rest: "Sit down on the stone",
      "ending-rest": "Elli sits down on the stone and looks back the way she came.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Külavahetee (välja mõeldud)",
      lane: "Tee üle küngaste",
      brow: "Teine küngas",
      meadow: "Aas tiigi ääres",
      rest: "Istu kivile",
      "ending-rest": "Elli istub kivile ja vaatab tagasi tuldud teele.",
    },
  },
  variations: [{ id: "time", scope: "playthrough", options: ["sunrise", "daytime", "sunset", "evening", "night"], default: "daytime", localTime: true }],
  locations: [
    { id: "lane", name: "lane", kind: "exterior", view: "side", lane: 0, area: { x: [0, 41], z: [-3, 3] } },
    { id: "brow", name: "brow", kind: "exterior", view: "side", lane: 0, area: { x: [41, 78], z: [-3, 3] } },
    { id: "meadow", name: "meadow", kind: "exterior", view: "iso", area: { x: [78, 110], z: [-14, 10] } },
  ],
  turns: [{ id: "into-the-meadow", from: "brow", to: "meadow", area: { x: [71, 80], z: [-3, 3] }, begins: { x: 72, z: 0 }, settles: { x: 79, z: 0 } }],
  shapes: [
    level("lane-start", [-2, 12], WIDE, 0),
    slope("first-rise", { at: 12, y: 0 }, { at: 22, y: 2 }),
    level("first-brow", [22, 27], WIDE, 2),
    slope("first-fall", { at: 38, y: -1 }, { at: 27, y: 2 }),
    level("stream-bed", [38, 44], WIDE, -1, EARTH),
    slope("second-rise", { at: 44, y: -1 }, { at: 56, y: 1.6 }),
    level("second-brow", [56, 61], WIDE, 1.6),
    slope("second-fall", { at: 70, y: 0 }, { at: 61, y: 1.6 }),
    level("lane-end", [70, 80], WIDE, 0),
    level("meadow-ground", [80, 110], [-14, 6.5], 0),
    level("meadow-south-west", [80, 87], [6.5, 10], 0),
    level("meadow-south-east", [101, 110], [6.5, 10], 0),
    // The bank she can climb.
    { ...level("bank", [98, 110], [-14, -9], 0.9), grip: "ledge" },
    // The pond's near shore, going down into it, to wade as far as she is let.
    { id: "pond-shore", ...ramp("z", [87, 101], { at: 10, y: -0.45 }, { at: 6.5, y: 0 }), colour: EARTH },
    // And its sides, sloping as gently, so that no part of its edge is a straight line.
    { id: "pond-side-west", ...ramp("x", [6.5, 10], { at: 90.5, y: -0.45 }, { at: 87, y: 0 }), colour: EARTH },
    { id: "pond-side-east", ...ramp("x", [6.5, 10], { at: 97.5, y: -0.45 }, { at: 101, y: 0 }), colour: EARTH },
    { id: "pond", at: [94, -0.3, 8.25], size: [14, 0.36, 3.5], colour: "#3f5a66", water: true },
    // What stands in the meadow.
    { id: "birch", at: [92.5, 1.5, -5], size: [0.3, 3, 0.3], colour: "#8d8a7f" },
    { id: "boulder", at: [106.5, 0.35, 1.6], size: [1.5, 0.7, 1.1], colour: "#8d8a7f" },
    { id: "windfall", at: [86, 0.22, -8], size: [4.6, 0.44, 0.44], colour: "#5a4634" },
    // What holds Elli in: never drawn, and planted over.
    bound("west-end", [-0.1, 2, 0], [0.2, 4, 6]),
    bound("meadow-west-north", [79.9, 2, -8.5], [0.2, 4, 11]),
    bound("meadow-west-south", [79.9, 2, 6.5], [0.2, 4, 7]),
    bound("meadow-north", [95, 2, -14.1], [30, 4, 0.2]),
    bound("meadow-south", [95, 2, 10.1], [30, 4, 0.2]),
    bound("meadow-east", [110.1, 2, -2], [0.2, 4, 24]),
  ],
  landscape: {
    seed: 7,
    ground: [
      { shapes: ["lane-start", "first-rise", "first-brow", "first-fall", "second-rise", "second-brow", "second-fall", "lane-end"], of: "meadow" },
      { shapes: ["meadow-ground", "meadow-south-west", "meadow-south-east", "bank"], of: "meadow" },
      { shapes: ["stream-bed"], of: "stream-bed" },
      { shapes: ["pond-shore", "pond-side-west", "pond-side-east"], of: "mud" },
    ],
    patches: [
      // The dry stream, out of the wood and away past the lane.
      { of: "stream-bed", in: { line: [{ x: 47, z: -44 }, { x: 40, z: -24 }, { x: 43, z: -10 }, { x: 41, z: 0 }, { x: 40, z: 9 }, { x: 44, z: 20 }], width: 4.4 } },
      { of: "forest", in: { x: [-60, 36], z: [-50, -7] } },
      { of: "forest", in: { x: [74, 150], z: [-60, -13] } },
      { of: "mud", in: { at: { x: 94, z: 6.2 }, radius: 1.4 } },
    ],
    roads: [
      {
        line: [{ x: -70, z: -6 }, { x: -30, z: 1 }, { x: 0, z: 0 }, { x: 18, z: 0.4 }, { x: 34, z: -0.3 }, { x: 52, z: 0.3 }, { x: 74, z: 0 }, { x: 84, z: 1.5 }, { x: 94, z: -0.6 }, { x: 104, z: 0.4 }, { x: 116, z: -2 }, { x: 150, z: -9 }],
        width: 2.4,
      },
      { line: [{ x: 91, z: 0 }, { x: 93, z: 3 }, { x: 94, z: 7 }], width: 0.9 },
    ],
    rises: [
      { line: [{ x: -90, z: -46, y: 7 }, { x: -20, z: -60, y: 12 }, { x: 24, z: -50, y: 8 }], spread: 42 },
      { line: [{ x: 66, z: -62, y: 8 }, { x: 110, z: -70, y: 13 }, { x: 190, z: -52, y: 9 }], spread: 46 },
      { line: [{ x: -46, z: 4, y: 5 }], spread: 34 },
      { line: [{ x: 146, z: -6, y: 5 }], spread: 32 },
      // The stream's bed, below the land on either side of it.
      { line: [{ x: 47, z: -44, y: 0.6 }, { x: 40, z: -24, y: -0.6 }, { x: 43, z: -10, y: -1 }, { x: 41, z: -3, y: -1.1 }], spread: 7 },
      { line: [{ x: 41, z: 3, y: -1.1 }, { x: 40, z: 9, y: -1.3 }, { x: 44, z: 20, y: -1.6 }], spread: 7 },
    ],
    water: [{ shape: "pond" }, { in: { x: [84, 107], z: [7, 32] }, y: -0.12 }],
    bounds: ["west-end", "meadow-west-north", "meadow-west-south", "meadow-north", "meadow-south", "meadow-east"],
    planting: [
      // The wood behind the lane, thinner towards the brow, and the one behind the meadow.
      { in: { x: [-60, 36], z: [-46, -7] }, density: 5, mix: { spruce: 6, pine: 2, birch: 2 } },
      { in: { x: [50, 74], z: [-46, -12] }, density: 1.6, mix: { birch: 3, spruce: 2, pine: 1 } },
      { in: { x: [74, 150], z: [-56, -15.5] }, density: 5, mix: { spruce: 5, pine: 3, birch: 2 } },
      { in: { x: [112, 150], z: [-14, 12] }, density: 2, mix: { birch: 3, spruce: 1 } },
      { in: { x: [-40, -3], z: [-6, 3] }, density: 3, mix: { spruce: 1, birch: 1, bush: 2 } },
      // Along the stream.
      { in: [{ line: [{ x: 47, z: -44 }, { x: 40, z: -24 }, { x: 43, z: -10 }, { x: 42, z: -4 }], width: 9 }], density: 6, mix: { alder: 3, bush: 2 } },
      // Under and before them.
      { in: [{ x: [-40, 74], z: [-13, -2.4] }, { x: [72, 116], z: [-19, -14.5] }, { x: [76, 79.6], z: [-14, 12] }], density: 7, mix: { bush: 1 }, size: [0.6, 1.1] },
      { in: [{ x: [-20, 78], z: [-7, -1.4] }, { x: [-10, 78], z: [2, 9] }, { x: [70, 120], z: [-20, -14.2] }, { x: [70, 79.6], z: [4, 16] }, { x: [110.4, 122], z: [-14, 16] }], density: 60, mix: { "tall-grass": 1 } },
      { in: [{ x: [-20, 78], z: [-9, -1.6] }, { x: [80, 130], z: [-22, -14.5] }], density: 2.2, mix: { stone: 4, "fallen-wood": 1 } },
      { in: { line: [{ x: 40, z: -24 }, { x: 43, z: -10 }, { x: 41, z: -2.5 }], width: 4 }, density: 30, mix: { stone: 1 }, size: [0.3, 0.7] },
      { in: [{ x: [81, 89], z: [10.3, 26] }, { x: [99, 109], z: [10.3, 26] }], density: 90, mix: { reeds: 1 } },
    ],
    standing: [
      { shapes: ["birch"], of: "birch" },
      { shapes: ["boulder"], of: "stone" },
      { shapes: ["windfall"], of: "fallen-wood" },
    ],
    // From the first brow over the stream to the hill beyond it.
    keepClear: [{ line: [{ x: 26, z: -4 }, { x: 40, z: -50 }], width: 7 }],
    places: {
      lane: { backdrop: "forest-road", foreground: true },
      brow: { backdrop: "lake", foreground: true, mist: 1.2 },
      meadow: { fog: 0.8 },
    },
  },
  interactions: [{ id: "rest", target: { place: { location: "meadow", x: 105.4, z: 1.6 } }, prompt: "rest", consequential: true, act: () => ({ solve: "the-way", end: "at-rest" }) }],
  encounters: [{ id: "the-way", area: { x: [80, 110], z: [-14, 10] } }],
  checkpoints: [
    { id: "start", location: "lane", at: { x: 3, z: 0 } },
    { id: "on-the-brow", location: "brow", at: { x: 58, z: 0, y: 1.6 }, reach: { x: [57, 60], z: [-3, 3] } },
    { id: "by-the-meadow", location: "meadow", at: { x: 82, z: 1 }, reach: { x: [81, 83.5], z: [-3, 3] } },
  ],
  start: "start",
  endings: [{ id: "at-rest", text: "ending-rest" }],
});
