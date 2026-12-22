// An invented level for environmental guidance and bounded variation. Nothing here comes from a
// tale. Elli finds the gate in a hedge by a line of pale stones and a lamp on the gatepost; a side
// path to a burrow sends a hare out to lead her there before any timed cue. In the meadow beyond, an
// owl on a post opens and closes its glowing eyes over safe ground while a mouse crosses only when
// they are closed, and Elli can try that rule there without harm. Then she crosses a strip a
// watcher overlooks, with the same rhythm, and a capture sends her back to its approach. The watcher
// is first seen pacing the ridge above the clearing. A lit window marks the hut she ends at.
//
// Ground: the clearing is x -14 to 2 and z -8 to 8, the meadow x 2 to 32, the hedge at x 2 with its
// gate at z -5, the practice ground x 5 to 12 and z 3 to 8, the strip x 16 to 26 and z -2.4 to 2.4,
// and the ridge x -14 to 32 and z -12 to -8, 2.4 m up, out of Elli's reach.

import { defineLevel, type Area, type Box, type Spot } from "@vanahalv/level";

const GROUND = "#4c5a3c";
const HEDGE = "#33452c";
const FENCE = "#4a3f33";
const WOOD = "#7a6247";
const STONE = "#d8d2c2";
const LAMP = "#ffcf7a";
const EYES = "#ffd25a";

const inArea = (a: Area, p: Spot | null) => p !== null && p.x >= a.x[0] && p.x <= a.x[1] && p.z >= a.z[0] && p.z <= a.z[1];
const PRACTICE: Area = { x: [5, 12], z: [3, 8] };
const STRIP: Area = { x: [16, 26], z: [-2.4, 2.4] };

/** A watcher's body, a rough stand-in, and its eyes, which glow while they are open. */
const WATCHER: Box[] = [
  { at: [0, 0.75, 0], size: [0.5, 1.5, 0.4], colour: "#2c2b30" },
  { at: [0, 1.65, 0], size: [0.42, 0.36, 0.36], colour: "#2c2b30" },
];
const WATCHER_EYES: Box[] = [
  { at: [-0.1, 1.7, 0.19], size: [0.08, 0.06, 0.04], glow: EYES },
  { at: [0.1, 1.7, 0.19], size: [0.08, 0.06, 0.04], glow: EYES },
];
/** The rhythm the owl teaches and the watcher keeps: eyes shut for 3 s, open for 2. */
const RHYTHM = { open: 2, shut: 3 };

/** A line of pale stones from the start to the gate: the persistent clue. */
const STONES: [number, number][] = [
  [-4.8, 0.3],
  [-3.7, -0.7],
  [-2.6, -1.7],
  [-1.5, -2.7],
  [-0.4, -3.6],
  [0.7, -4.4],
];

export default defineLevel({
  format: 1,
  id: "guided-wood",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Guided wood (invented)",
      clearing: "Clearing",
      meadow: "Meadow",
      ridge: "Ridge",
      "hedge-gate": "the gate",
      "open-gate": "Open the gate",
      "gate-opens": "The gate swings open onto the meadow.",
      owl: "the owl",
      "owl-saw": "The owl's eyes flare: it saw you move. Here it only watches.",
      mouse: "the mouse",
      watcher: "the watcher",
      "watcher-caught": "The watcher saw you move, and sends you back.",
      "far-gate": "the far gate",
      "lift-latch": "Lift the latch",
      "latch-lifts": "The latch lifts. The way to the hut is open.",
      cart: "the cart",
      "home-door": "the hut's door",
      knock: "Knock at the door",
      "ending-home": "Someone opens the door. The guided wood is done.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Juhatav mets (välja mõeldud)",
      clearing: "Lagendik",
      meadow: "Aas",
      ridge: "Seljak",
      "hedge-gate": "värav",
      "open-gate": "Ava värav",
      "gate-opens": "Värav avaneb aasale.",
      owl: "öökull",
      "owl-saw": "Öökulli silmad sähvatavad: ta nägi sind liikumas. Siin ta ainult vaatab.",
      mouse: "hiir",
      watcher: "valvur",
      "watcher-caught": "Valvur nägi sind liikumas ja saadab su tagasi.",
      "far-gate": "kauge värav",
      "lift-latch": "Tõsta riiv",
      "latch-lifts": "Riiv tõuseb. Tee onni juurde on vaba.",
      cart: "vanker",
      "home-door": "onni uks",
      knock: "Koputa uksele",
      "ending-home": "Keegi avab ukse. Juhatav mets on läbitud.",
    },
  },
  variations: [
    { id: "time", scope: "playthrough", options: ["daytime", "evening"], default: "daytime" },
    // Where a cart stands in the clearing, out of the way: an obstacle the level permits to vary.
    { id: "cart", scope: "playthrough", options: ["by-well", "by-stump"], default: "by-well", changes: ["cart"] },
  ],
  locations: [
    { id: "clearing", name: "clearing", kind: "exterior", view: "iso", area: { x: [-14, 2], z: [-8, 8] } },
    { id: "meadow", name: "meadow", kind: "exterior", view: "iso", area: { x: [2, 32], z: [-8, 8] } },
    { id: "ridge", name: "ridge", kind: "exterior", view: "iso", area: { x: [-14, 32], z: [-12, -8.2] } },
  ],
  shapes: [
    { id: "clearing-ground", at: [-6, -0.25, 0], size: [16, 0.5, 16], colour: GROUND },
    { id: "meadow-ground", at: [17, -0.25, 0], size: [30, 0.5, 16], colour: GROUND },
    { id: "ridge-rock", at: [9, 1.2, -10], size: [46, 2.4, 4], colour: "#3d3b36" },
    { id: "fence-south", at: [9, 0.5, 8], size: [46, 1, 0.15], colour: FENCE },
    { id: "fence-west", at: [-14, 0.5, 0], size: [0.15, 1, 16], colour: FENCE },
    { id: "fence-east", at: [32, 0.5, 0], size: [0.15, 1, 16], colour: FENCE },
    { id: "hedge-north", at: [2, 0.9, -7.1], size: [0.6, 1.8, 1.8], colour: HEDGE },
    { id: "hedge-south", at: [2, 0.9, 2.1], size: [0.6, 1.8, 11.8], colour: HEDGE },
    ...STONES.map(([x, z], i) => ({ id: `stone-${i + 1}`, at: [x, 0.06, z] as const, size: [0.4, 0.12, 0.32] as const, colour: STONE, solid: false })),
    { id: "gate-lamp", at: [2, 1.95, -6.35], size: [0.2, 0.22, 0.2], colour: LAMP, glow: LAMP },
    // The side path to the burrow, between bushes.
    { id: "bush-west", at: [-11.2, 0.6, 3.6], size: [1.6, 1.2, 1.2], colour: HEDGE },
    { id: "bush-east", at: [-8.6, 0.6, 5.4], size: [1.2, 1.2, 2.6], colour: HEDGE },
    { id: "burrow", at: [-12.8, 0.2, 7], size: [0.8, 0.4, 0.5], colour: "#3b3026" },
    // Small things to find: a stump, a well, mushrooms, a log.
    { id: "stump", at: [-5, 0.25, 5], size: [0.6, 0.5, 0.6], colour: WOOD },
    { id: "well", at: [-11, 0.4, -5], size: [1.1, 0.8, 1.1], colour: "#6c675c" },
    { id: "mushrooms", at: [-1.5, 0.08, 5.6], size: [0.5, 0.16, 0.4], colour: "#c9b9a0", solid: false },
    { id: "log", at: [-8, 0.2, -6.4], size: [2.2, 0.4, 0.4], colour: WOOD },
    // The practice ground's low fences, and the owl's post.
    { id: "practice-west", at: [5, 0.4, 5.5], size: [0.12, 0.8, 5], colour: FENCE },
    { id: "practice-east", at: [12, 0.4, 5.5], size: [0.12, 0.8, 5], colour: FENCE },
    { id: "owl-post", at: [8.5, 0.6, 2.8], size: [0.2, 1.2, 0.2], colour: WOOD },
    // The strip: low fences either side, and hedges that leave no other way east.
    { id: "strip-north", at: [21, 0.45, -2.5], size: [10, 0.9, 0.12], colour: FENCE },
    { id: "strip-south", at: [21, 0.45, 2.5], size: [10, 0.9, 0.12], colour: FENCE },
    { id: "strip-west-north", at: [16, 0.9, -5.25], size: [0.6, 1.8, 5.5], colour: HEDGE },
    { id: "strip-west-south", at: [16, 0.9, 5.25], size: [0.6, 1.8, 5.5], colour: HEDGE },
    { id: "strip-east-north", at: [26, 0.9, -5.25], size: [0.6, 1.8, 5.5], colour: HEDGE },
    { id: "strip-east-south", at: [26, 0.9, 5.25], size: [0.6, 1.8, 5.5], colour: HEDGE },
    { id: "watcher-post", at: [21, 0.5, -4.2], size: [0.6, 1, 0.6], colour: WOOD },
    // The hut, with its lit window.
    { id: "hut", at: [30.65, 1.2, 0], size: [2.3, 2.4, 4], colour: "#5b4a3a" },
    { id: "hut-roof", at: [30.65, 2.6, 0], size: [2.7, 0.4, 4.4], colour: "#3a2f27" },
    { id: "hut-window", at: [29.48, 1.4, -1.2], size: [0.06, 0.5, 0.6], colour: LAMP, glow: LAMP },
  ],
  objects: [
    {
      id: "hedge-gate",
      name: "hedge-gate",
      location: "meadow",
      at: { x: 2, z: -5 },
      state: "shut",
      solidIn: ["shut"],
      boxes: [{ at: [0, 0.9, 0], size: [0.15, 1.8, 2.4], colour: WOOD }],
    },
    {
      id: "far-gate",
      name: "far-gate",
      location: "meadow",
      at: { x: 26, z: 0 },
      state: "shut",
      solidIn: ["shut"],
      boxes: [
        { at: [0, 0.9, 0], size: [0.15, 1.8, 4.8], colour: WOOD },
        { at: [0, 1.95, -2.2], size: [0.2, 0.22, 0.2], colour: LAMP, glow: LAMP },
      ],
    },
    {
      id: "home-door",
      name: "home-door",
      location: "meadow",
      at: { x: 29.45, z: 0.6 },
      boxes: [{ at: [0, 0.95, 0], size: [0.1, 1.9, 0.9], colour: WOOD }],
    },
    {
      id: "cart",
      name: "cart",
      location: "clearing",
      at: { x: -12, z: -2.5 },
      solidIn: ["rest"],
      boxes: [{ at: [0, 0.5, 0], size: [1.6, 1, 1], colour: WOOD }],
    },
  ],
  movers: [
    // Seen first: the watcher pacing the ridge above the clearing, as a background action.
    {
      id: "watcher-far",
      name: "watcher",
      location: "ridge",
      path: [
        { x: -12, z: -9.6, y: 2.4 },
        { x: 0, z: -9.6, y: 2.4 },
      ],
      speed: 0.7,
      boxes: WATCHER,
      eyes: { boxes: WATCHER_EYES, ...RHYTHM },
    },
    // The owl on safe ground, and the mouse that crosses only while its eyes are shut.
    {
      id: "owl",
      name: "owl",
      location: "meadow",
      path: [
        { x: 8.5, z: 2.8, y: 1.2 },
        { x: 8.5, z: 2.8, y: 1.2 },
      ],
      speed: 0.1,
      boxes: [
        { at: [0, 0.22, 0], size: [0.34, 0.44, 0.3], colour: "#6b5d4c" },
        { at: [0, 0.5, 0], size: [0.3, 0.2, 0.26], colour: "#6b5d4c" },
      ],
      eyes: {
        boxes: [
          { at: [-0.07, 0.52, 0.14], size: [0.07, 0.07, 0.03], glow: EYES },
          { at: [0.07, 0.52, 0.14], size: [0.07, 0.07, 0.03], glow: EYES },
        ],
        ...RHYTHM,
      },
      catches: { reach: 7, fail: "owl-saw", moving: true, harmless: true, active: (ctx) => inArea(PRACTICE, ctx.at) },
    },
    {
      id: "mouse",
      name: "mouse",
      location: "meadow",
      path: [
        { x: 5.8, z: 6 },
        { x: 11.2, z: 6 },
      ],
      speed: 1.1,
      waits: "owl",
      boxes: [
        { at: [0, 0.07, 0], size: [0.12, 0.12, 0.22], colour: "#8a7a66" },
        { at: [0, 0.12, 0.12], size: [0.08, 0.08, 0.08], colour: "#8a7a66" },
        { at: [0, 0.05, -0.16], size: [0.02, 0.02, 0.16], colour: "#8a7a66" },
      ],
    },
    // The watcher over the strip, with the same rhythm: it catches only movement, while its eyes are open.
    {
      id: "watcher",
      name: "watcher",
      location: "meadow",
      path: [
        { x: 21, z: -4.2, y: 1 },
        { x: 21, z: -4.2, y: 1 },
      ],
      speed: 0.1,
      boxes: WATCHER,
      eyes: { boxes: WATCHER_EYES, ...RHYTHM },
      catches: { reach: 9, fail: "watcher-caught", moving: true, active: (ctx) => inArea(STRIP, ctx.at) && !ctx.solved("strip") },
    },
  ],
  interactions: [
    {
      id: "open-gate",
      target: { object: "hedge-gate" },
      prompt: "open-gate",
      offered: (ctx) => !ctx.solved("hedge"),
      act: () => ({ objects: { "hedge-gate": { state: "open", place: { location: "meadow", x: 3.4, z: -6.9 }, yaw: 90 } }, solve: "hedge", say: "gate-opens", checkpoint: "by-gate" }),
    },
    {
      id: "lift-latch",
      target: { object: "far-gate" },
      prompt: "lift-latch",
      offered: (ctx) => !ctx.solved("strip"),
      act: () => ({ objects: { "far-gate": { state: "open", place: { location: "meadow", x: 28.5, z: 2.6 }, yaw: 90 } }, solve: "strip", say: "latch-lifts", checkpoint: "past-strip" }),
    },
    { id: "knock", target: { object: "home-door" }, prompt: "knock", consequential: true, act: () => ({ solve: "home", end: "welcomed" }) },
  ],
  encounters: [
    { id: "hedge", area: { x: [-14, 2], z: [-8, 8] } },
    { id: "strip", area: STRIP },
    { id: "home", area: { x: [26.5, 29.4], z: [-3, 3] } },
  ],
  checkpoints: [
    { id: "start", location: "clearing", at: { x: -6, z: 1 } },
    { id: "by-gate", location: "meadow", at: { x: 3.6, z: -5 } },
    { id: "before-strip", location: "meadow", at: { x: 14, z: 0 }, reach: { x: [13, 15], z: [-2.4, 2.4] } },
    { id: "past-strip", location: "meadow", at: { x: 27.4, z: 0 } },
  ],
  start: "start",
  endings: [{ id: "welcomed", text: "ending-home" }],
  begin: (ctx) => (ctx.variation.cart === "by-stump" ? { objects: { cart: { place: { location: "clearing", x: -3.5, z: 6.6 } } } } : {}),
  guidance: {
    guides: [
      // Stand-ins: the library's fox for a hare, and its winged creature for a bird.
      {
        id: "hare",
        asset: "library:animal_fox",
        height: 0.55,
        path: [
          { x: -7.5, z: -3.4 },
          { x: -4, z: -3.6 },
          { x: -1, z: -4.4 },
          // Before the gate, within a six-year-old's reach of it.
          { x: 1.2, z: -5 },
        ],
        stops: [1],
        leave: [
          { x: 0.9, z: -7.4 },
          { x: -4, z: -7.6 },
        ],
        speed: 3.2,
      },
      {
        id: "bird",
        asset: "library:animal_bee",
        height: 0.6,
        flies: true,
        path: [
          { x: -8.5, z: 0.5, y: 2 },
          { x: -3, z: -2, y: 2.2 },
          { x: 1.2, z: -5, y: 2.1 },
        ],
        leave: [{ x: -2, z: -11, y: 4.5 }],
        speed: 3.5,
      },
      // The hare a side path sends out, from the burrow back towards the gate.
      {
        id: "hare-from-burrow",
        asset: "library:animal_fox",
        height: 0.55,
        path: [
          { x: -12.4, z: 6.4 },
          { x: -10.3, z: 5 },
          { x: -9.8, z: 3.4 },
          { x: -7, z: 1.4 },
          { x: -3, z: -2 },
          { x: 1.2, z: -5 },
        ],
        stops: [3],
        leave: [
          { x: 0.9, z: -7.4 },
          { x: -4, z: -7.6 },
        ],
        speed: 3.2,
      },
      // To the strip's mouth, never across it: the crossing is the player's.
      {
        id: "hare-meadow",
        asset: "library:animal_fox",
        height: 0.55,
        path: [
          { x: 4, z: -3 },
          { x: 9, z: -1.5 },
          { x: 14.8, z: 0 },
        ],
        stops: [1],
        leave: [{ x: 14.5, z: -6.5 }],
        speed: 3.2,
      },
      {
        id: "bird-meadow",
        asset: "library:animal_bee",
        height: 0.6,
        flies: true,
        path: [
          { x: 5, z: -2, y: 2.5 },
          { x: 10, z: -1, y: 2.6 },
          { x: 15, z: 0, y: 2.2 },
        ],
        leave: [{ x: 12, z: -11, y: 4.5 }],
        speed: 3.5,
      },
      {
        id: "bird-home",
        asset: "library:animal_bee",
        height: 0.6,
        flies: true,
        path: [
          { x: 27, z: 3, y: 2.4 },
          { x: 28.8, z: 0.6, y: 2.1 },
        ],
        leave: [{ x: 28, z: -11, y: 4.5 }],
        speed: 3,
      },
    ],
    steps: [
      {
        id: "find-the-gate",
        objective: "hedge",
        target: { object: "hedge-gate" },
        clue: [...STONES.map((_, i) => `stone-${i + 1}`), "gate-lamp"],
        // A single leaf, from beside the stones to the gate.
        stir: { location: "clearing", at: { x: -2.2, z: -1.2 }, drift: [{ x: -0.6, z: -3 }, { x: 1.2, z: -5.2 }], colour: "#c9a545" },
        guides: ["hare", "bird"],
        discoveries: [
          { id: "burrow-path", area: { x: [-13.8, -11.5], z: [5.2, 7.8] }, reveals: "hare-from-burrow" },
          { id: "at-the-stump", area: { x: [-6, -4], z: [4, 6] } },
          { id: "at-the-well", area: { x: [-12.5, -9.5], z: [-6.5, -3.5] } },
          { id: "at-the-mushrooms", area: { x: [-2.5, -0.5], z: [4.6, 6.6] } },
          { id: "at-the-log", area: { x: [-9.5, -6.5], z: [-7.6, -5.6] } },
        ],
      },
      {
        id: "cross-the-strip",
        objective: "strip",
        target: { object: "far-gate" },
        clue: ["far-gate"],
        stir: { location: "meadow", at: { x: 15.4, z: 0.4 }, colour: "#c9a545" },
        guides: ["hare-meadow", "bird-meadow"],
        // A first visit to the practice ground, where the rule is taught, is relevant.
        discoveries: [{ id: "practice-ground", area: PRACTICE }],
      },
      {
        id: "go-home",
        objective: "home",
        target: { object: "home-door" },
        clue: ["hut-window"],
        stir: { location: "meadow", at: { x: 28.6, z: 1.6 }, colour: "#c9a545" },
        guides: ["bird-home"],
      },
    ],
  },
});
