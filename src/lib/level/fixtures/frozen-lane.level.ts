// An invented level for winter ground: snow as land (../landscape/contract.ts), ice to walk, run and
// glide on (../../traversal/ice.ts), and the prints that whoever walks leaves (../tracks.ts). Nothing here
// comes from a tale. A yard seen from above has a frozen puddle by a post with a lantern on it, and a shed
// with a board floor. A lane seen from the side has a longer puddle before a cottage whose window is lit.
// A neighbour walks along. Evening turns to night as Elli comes onto the lane. She can carry the lantern
// over either puddle and glide with it. She can whistle in the middle of a glide, which ends in the moment
// that closes the cottage's shutter, and the streak on the ice goes out with the window.
//
// Ground: the yard is x -14 to 8 and z -9 to 8, its puddle round (-5, 3), the shed's floor x -12.2 to -8.6
// and z -7.6 to -4.4. The turn begins at x 2 and settles at x 9. The lane runs along z = 0 from x 8 to 46,
// its puddle x 21.9 to 27.6 with the whistling place on it at x 26, and the gate at x 44.

import { bound, defineLevel, flat, placePerson, type LevelContext } from "@vanahalv/level";

const WOOD = "#6b5642";
const DARK = "#453a30";
const LOGS = "#5a4a3b";
const TIN = "#3b3026";

const onTheLane = (ctx: LevelContext) => ctx.world.facts["on-the-lane"] === true;

export default defineLevel({
  format: 1,
  id: "frozen-lane",
  revision: 1,
  title: "title",
  detail: true,
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Frozen lane (invented)",
      yard: "Yard in the snow",
      shed: "Open shed",
      lane: "Lane past the cottage",
      neighbour: "the neighbour",
      lantern: "the lantern",
      shutter: "shutter",
      whistle: "Whistle",
      home: "Go in at the gate",
      "ending-home": "Elli goes in at the gate. Two lines of prints lead back over the snow, and break off at the ice.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Jäätunud tee (välja mõeldud)",
      yard: "Lumine õu",
      shed: "Lahtine kuur",
      lane: "Tee maja ees",
      neighbour: "naabrinaine",
      lantern: "latern",
      shutter: "luuk",
      whistle: "Vilista",
      home: "Mine väravast sisse",
      "ending-home": "Elli läheb väravast sisse. Üle lume viib tagasi kaks jälgede rida ja katkeb jää peal.",
    },
  },
  variations: [{ id: "time", scope: "playthrough", options: ["evening", "daytime", "sunset", "night"], default: "evening" }],
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", area: { x: [-14, 8], z: [-9, 8] } },
    { id: "shed", name: "shed", kind: "interior", view: "iso", area: { x: [-12.2, -8.6], z: [-7.6, -4.4] } },
    { id: "lane", name: "lane", kind: "exterior", view: "side", lane: 0, area: { x: [8, 46], z: [-5, 3] } },
  ],
  turns: [{ id: "onto-the-lane", from: "yard", to: "lane", area: { x: [1, 10], z: [-3, 3] }, begins: { x: 2, z: 0 }, settles: { x: 9, z: 0 } }],
  lights: [{ id: "nightfall", time: "night", over: 20, active: onTheLane }],
  sources: [
    { id: "lantern-light", object: "lantern", colour: "#ffc27a", strength: 5, reach: 5 },
    { id: "window-light", object: "shutter", at: { x: 24.6, y: 1.35, z: -4.2 }, colour: "#ffc878", strength: 6, reach: 6, states: { shut: 0 } },
  ],
  shapes: [
    flat("yard-ground", [-14, 8], [-9, 8]),
    flat("lane-ground", [8, 46], [-3, 3]),
    { id: "yard-puddle", at: [-5, -0.04, 3], size: [3.4, 0.08, 2.6], ice: { mirrors: ["lantern-light"], leaf: { x: -5.5, z: 3.5 } } },
    { id: "lane-puddle", at: [24.75, -0.04, 0], size: [5.7, 0.08, 2], ice: { mirrors: ["window-light", "lantern-light"] } },
    { id: "post", at: [-6.3, 0.42, 1.3], size: [0.3, 0.84, 0.3], colour: WOOD },
    { id: "shed-floor", at: [-10.4, 0.02, -6], size: [3.6, 0.12, 3.2], colour: WOOD },
    { id: "shed-north", at: [-10.4, 1.05, -7.65], size: [3.7, 2.1, 0.1], colour: DARK },
    { id: "shed-west", at: [-12.25, 1.05, -6], size: [0.1, 2.1, 3.3], colour: DARK },
    { id: "spruce", at: [3.4, 1.5, -6.2], size: [0.3, 3, 0.3], colour: WOOD },
    { id: "cottage", at: [24.6, 1.4, -6.1], size: [8, 2.8, 3], colour: LOGS },
    { id: "cottage-roof", at: [24.6, 3, -6.1], size: [8.8, 0.5, 3.8], colour: DARK },
    { id: "gate", at: [44.6, 0.6, -0.9], size: [0.12, 1.2, 1.2], colour: WOOD },
    // What holds Elli in: never drawn.
    bound("yard-west", [-14.2, -14], [-9, 8]),
    bound("yard-north", [-14, 8], [-9.2, -9]),
    bound("yard-south", [-14, 8], [8, 8.2]),
    bound("yard-east-north", [8, 8.2], [-9, -3]),
    bound("yard-east-south", [8, 8.2], [3, 8]),
    bound("lane-end", [46, 46.2], [-3, 3]),
  ],
  objects: [
    {
      id: "lantern",
      name: "lantern",
      location: "yard",
      at: { x: -6.3, y: 0.84, z: 1.3 },
      carry: true,
      boxes: [
        { at: [0, 0.02, 0], size: [0.2, 0.04, 0.2], colour: TIN },
        { at: [0, 0.15, 0], size: [0.15, 0.22, 0.15], colour: "#7a6e57", glow: "#ffd38a", glowsWith: "lantern-light" },
        { at: [0, 0.28, 0], size: [0.2, 0.04, 0.2], colour: TIN },
      ],
    },
    {
      id: "shutter",
      name: "shutter",
      location: "lane",
      at: { x: 24.6, y: 0.9, z: -4.6 },
      state: "open",
      boxes: [
        { at: [0, 0.45, 0.02], size: [0.8, 0.9, 0.04], colour: "#40382d", glow: "#ffcf86", glowsWith: "window-light" },
        { at: [0, 0.45, 0.05], size: [0.05, 0.9, 0.04], colour: DARK },
        { at: [0, 0.45, 0.05], size: [0.8, 0.05, 0.04], colour: DARK },
        { at: [-0.88, 0.45, 0.05], size: [0.84, 0.96, 0.05], colour: WOOD, in: ["open"] },
        { at: [0, 0.45, 0.09], size: [0.84, 0.96, 0.05], colour: WOOD, in: ["shut"] },
      ],
    },
  ],
  companions: [{ id: "neighbour", name: "neighbour", ...placePerson("woman-plain") }],
  moments: [{ id: "the-shutter-closes", beats: [{ seconds: 1, elli: { face: { x: 24.6, y: 1.3, z: -4.6 } } }, { seconds: 1.4, objects: { shutter: { state: "shut" } } }] }],
  arrivals: [{ id: "comes-onto-the-lane", area: { x: [9, 14], z: [-3, 3] }, act: () => ({ facts: { "on-the-lane": true } }) }],
  facts: { "on-the-lane": false },
  interactions: [
    {
      id: "whistle",
      target: { place: { location: "lane", x: 26, z: 0 } },
      prompt: "whistle",
      offered: (ctx) => !ctx.solved("the-window-is-dark"),
      act: () => ({ stage: "the-shutter-closes", objects: { shutter: { state: "shut" } }, solve: "the-window-is-dark" }),
    },
    { id: "home", target: { place: { location: "lane", x: 44, z: 0 } }, prompt: "home", consequential: true, act: () => ({ solve: "the-way", end: "at-home" }) },
  ],
  encounters: [
    { id: "the-window-is-dark", area: { x: [21, 31], z: [-3, 3] } },
    { id: "the-way", area: { x: [40, 46], z: [-3, 3] } },
  ],
  checkpoints: [
    { id: "start", location: "yard", at: { x: -1.5, z: 4.5 }, yaw: 270 },
    { id: "by-the-lane", location: "lane", at: { x: 14, z: 0 }, reach: { x: [13, 15], z: [-3, 3] }, yaw: 90 },
  ],
  start: "start",
  endings: [{ id: "at-home", text: "ending-home" }],
  landscape: {
    seed: 5,
    around: "snow",
    ground: [{ shapes: ["yard-ground", "lane-ground"], of: "snow" }],
    // Under the spruce its needles show through, and grass on a hump that the wind has bared.
    patches: [
      { of: "forest", in: { at: { x: 3.4, z: -6.2 }, radius: 1.5 } },
      { of: "meadow", in: { at: { x: -11.5, z: 6 }, radius: 1.3 } },
    ],
    roads: [
      { line: [{ x: -60, z: 6 }, { x: -20, z: 0 }, { x: -8, z: -0.6 }, { x: 4, z: 0 }, { x: 30, z: 0 }, { x: 60, z: 0.5 }, { x: 110, z: -8 }], width: 2.4 },
      { line: [{ x: -4, z: -0.3 }, { x: -6.5, z: -3 }, { x: -9.4, z: -4.6 }], width: 0.7 },
    ],
    rises: [
      { line: [{ x: -60, z: -40, y: 8 }, { x: 10, z: -52, y: 10 }, { x: 90, z: -46, y: 8 }], spread: 34 },
      { line: [{ x: -48, z: 6, y: 5 }], spread: 28 },
    ],
    bounds: ["yard-west", "yard-north", "yard-south", "yard-east-north", "yard-east-south", "lane-end"],
    standing: [{ shapes: ["spruce"], of: "spruce", size: 0.8 }],
    planting: [
      { in: { x: [-50, 90], z: [-48, -13] }, density: 4, mix: { spruce: 4, pine: 1 } },
      { in: { x: [-46, -17], z: [-13, 10] }, density: 3, mix: { spruce: 3, pine: 1 } },
    ],
    keepClear: [{ x: [18, 32], z: [-14, -3] }],
    places: { yard: { fog: 0.8, light: 1.6 }, lane: { fog: 0.8, light: 1.8, backdrop: "forest-road" } },
  },
});
