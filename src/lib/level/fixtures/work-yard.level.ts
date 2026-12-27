// An invented yard for what Elli does with her whole body, and for what things do in a staged moment,
// and its tests. Nothing here comes from a tale. In the yard, seen from above, she strikes an old bench
// in two with an axe, thumps a chest's lid shut with her bare fists, and bores a barrel until it runs
// into a trough. She hangs from the end of a long pole to lift the gate at its other end. On the lane
// beyond, seen from the side, she strikes a long nail through a loose board, and heaves a peg out of
// the ground, which lets the bar over the lane go up.
//
// Ground: the yard is x -8 to 8 and z -6 to 6, its gate in the east at z 0, with the pole along z
// inside it. The lane runs x 8 to 25 along z = 0, the board at x 13, the peg at x 17 and the bar at
// x 19. The cameras stand near, to show what she does.

import { defineLevel, placeMade, type Outcome } from "@vanahalv/level";

const GROUND = "#4c5333";
const LANE = "#5e5643";
const FENCE = "#4a3f33";
const WOOD = "#6b563f";
const PALE = "#a08a66";
const IRON = "#3b3d40";
const WATER = "#4b6b78";

export default defineLevel({
  format: 1,
  id: "work-yard",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Work yard (invented)",
      yard: "Yard",
      lane: "Lane",
      axe: "the axe",
      nail: "the long nail",
      bench: "the old bench",
      chest: "the chest",
      barrel: "the barrel",
      trough: "the trough",
      pole: "the long pole",
      gate: "the gate",
      board: "the loose board",
      peg: "the peg",
      bar: "the bar",
      post: "the post",
      "strike-bench": "Strike the bench",
      "bench-cracks": "The bench cracks. Once more.",
      "bench-splits": "The bench splits in two.",
      "strike-lid": "Thump the lid",
      "lid-shuts": "The lid is shut.",
      bore: "Turn the auger",
      "barrel-runs": "The barrel runs into the trough.",
      "gate-lifts": "The pole dips, and the gate goes up.",
      "strike-nail": "Strike the nail in",
      "board-holds": "The board holds fast.",
      heave: "Heave at the peg",
      "peg-gives": "The peg gives a little.",
      "peg-out": "The peg is out, and up goes the bar.",
      finish: "Touch the post",
      "ending-post": "Elli touches the post. A good day's work.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Tööõu (välja mõeldud)",
      yard: "Õu",
      lane: "Rada",
      axe: "kirves",
      nail: "pikk nael",
      bench: "vana pink",
      chest: "kirst",
      barrel: "vaat",
      trough: "küna",
      pole: "pikk latt",
      gate: "värav",
      board: "lahtine laud",
      peg: "vai",
      bar: "tõke",
      post: "post",
      "strike-bench": "Löö pinki",
      "bench-cracks": "Pink praksatab. Veel üks kord.",
      "bench-splits": "Pink läheb pooleks.",
      "strike-lid": "Tao kaant",
      "lid-shuts": "Kaas on kinni.",
      bore: "Keera oherdit",
      "barrel-runs": "Vaat jookseb künasse.",
      "gate-lifts": "Latt vajub ja värav kerkib.",
      "strike-nail": "Löö nael sisse",
      "board-holds": "Laud püsib kindlalt.",
      heave: "Tiri vaia",
      "peg-gives": "Vai annab veidi järele.",
      "peg-out": "Vai on väljas ja tõke kerkib.",
      finish: "Puuduta posti",
      "ending-post": "Elli puudutab posti. Tubli tööpäev.",
    },
  },
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", distance: 0.6, area: { x: [-8, 8], z: [-6, 6] } },
    { id: "lane", name: "lane", kind: "exterior", view: "side", distance: 0.6, area: { x: [8, 25], z: [-2.2, 2.2] } },
  ],
  shapes: [
    { id: "yard-ground", at: [0, -0.5, 0], size: [16, 1, 12], colour: GROUND },
    { id: "fence-west", at: [-8, 0.6, 0], size: [0.15, 1.2, 12], colour: FENCE },
    { id: "fence-north", at: [0, 0.6, -6], size: [16, 1.2, 0.15], colour: FENCE },
    { id: "fence-south", at: [0, 0.6, 6], size: [16, 1.2, 0.15], colour: FENCE },
    { id: "fence-east-north", at: [8, 0.8, -3.4], size: [0.15, 1.6, 5.2], colour: FENCE },
    { id: "fence-east-south", at: [8, 0.8, 3.4], size: [0.15, 1.6, 5.2], colour: FENCE },
    // The pole's free end, which she hangs from. The pole itself is an object, as it dips.
    { id: "pole-end", at: [7.4, 2.3, 3.4], size: [0.24, 0.2, 2], grip: "branch", undrawn: true },
    { id: "pole-post", at: [7.4, 1.1, 1.5], size: [0.2, 2.2, 0.2], colour: WOOD },
    { id: "lane-ground", at: [16.5, -0.5, 0], size: [17, 1, 4.4], colour: LANE },
    { id: "lane-end", at: [25, 0.8, 0], size: [0.15, 1.6, 4.4], colour: FENCE },
  ],
  objects: [
    { id: "axe", name: "axe", location: "yard", at: { x: -5.4, z: 3.2 }, asset: "library:item_axe_hand", size: 0.45, carry: true },
    placeMade("splitting-bench", { id: "bench", name: "bench", location: "yard", at: { x: -3.4, z: 2.6 } }).object,
    {
      id: "chest",
      name: "chest",
      location: "yard",
      at: { x: -1.6, z: -3.6 },
      state: "ajar",
      solidIn: ["ajar", "shut"],
      boxes: [
        { at: [0, 0.21, 0], size: [0.8, 0.42, 0.44], colour: WOOD },
        { at: [0, 0.52, 0], size: [0.84, 0.06, 0.48], colour: PALE, in: ["ajar"] },
        { at: [0, 0.45, 0], size: [0.84, 0.06, 0.48], colour: PALE, in: ["shut"] },
      ],
    },
    {
      id: "barrel",
      name: "barrel",
      location: "yard",
      at: { x: -5.4, z: -4.2 },
      solidIn: ["rest"],
      boxes: [
        { at: [0, 0.5, 0], size: [0.6, 1, 0.6], colour: WOOD },
        { at: [0, 0.22, 0], size: [0.63, 0.05, 0.63], colour: IRON },
        { at: [0, 0.8, 0], size: [0.63, 0.05, 0.63], colour: IRON },
      ],
    },
    // Its place is under its crossbar, which she takes hold of.
    {
      id: "auger",
      name: "barrel",
      location: "yard",
      at: { x: -5.4, z: -3.55 },
      state: "standing",
      boxes: [
        { at: [0, 0.67, -0.17], size: [0.03, 0.03, 0.34], colour: IRON },
        { at: [0, 0.67, 0], size: [0.34, 0.035, 0.035], colour: PALE },
      ],
    },
    {
      id: "trough",
      name: "trough",
      location: "yard",
      at: { x: -4.2, z: -4.2 },
      state: "empty",
      solidIn: ["empty", "full"],
      boxes: [
        { at: [0, 0.05, 0], size: [1, 0.1, 0.5], colour: WOOD },
        { at: [0, 0.2, 0.22], size: [1, 0.3, 0.06], colour: WOOD },
        { at: [0, 0.2, -0.22], size: [1, 0.3, 0.06], colour: WOOD },
        { at: [0.47, 0.2, 0], size: [0.06, 0.3, 0.5], colour: WOOD },
        { at: [0, 0.28, 0], size: [0.9, 0.04, 0.4], colour: WATER, in: ["full"] },
      ],
    },
    {
      id: "jet",
      name: "barrel",
      location: "yard",
      at: { x: -4.95, z: -4.2 },
      state: "dry",
      hiddenIn: ["dry"],
      boxes: [
        { at: [-0.03, 0.6, 0], size: [0.24, 0.05, 0.05], colour: WATER },
        { at: [0.11, 0.4, 0], size: [0.05, 0.4, 0.05], colour: WATER },
      ],
    },
    {
      id: "pole",
      name: "pole",
      location: "yard",
      at: { x: 7.4, z: 1.5 },
      state: "level",
      boxes: [
        { at: [0, 2.3, 0.55], size: [0.2, 0.2, 4.7], colour: PALE, in: ["level"] },
        { at: [0, 2.24, 1.45], size: [0.2, 0.2, 2.9], colour: PALE, in: ["dipped"] },
        { at: [0, 2.38, -0.9], size: [0.2, 0.2, 1.8], colour: PALE, in: ["dipped"] },
      ],
    },
    {
      id: "gate",
      name: "gate",
      location: "yard",
      at: { x: 7.8, z: 0 },
      state: "down",
      solidIn: ["down"],
      boxes: [
        { at: [0, 0.8, 0], size: [0.1, 1.5, 1.5], colour: WOOD, in: ["down"] },
        { at: [-0.2, 1.9, 0], size: [0.04, 0.7, 0.04], colour: PALE, in: ["down"] },
        { at: [0, 2.1, 0], size: [0.1, 1.5, 1.5], colour: WOOD, in: ["up"] },
      ],
    },
    placeMade("long-nail", { id: "nail", name: "nail", location: "lane", at: { x: 10.6, z: 0 }, hiddenIn: ["home"] }).object,
    {
      id: "board",
      name: "board",
      location: "lane",
      at: { x: 13, z: 0 },
      state: "loose",
      boxes: [
        { at: [0, 0.07, 0], size: [0.9, 0.04, 0.4], colour: PALE, in: ["loose"] },
        { at: [0.38, 0.025, 0], size: [0.06, 0.05, 0.4], colour: WOOD, in: ["loose"] },
        { at: [0, 0.025, 0], size: [0.9, 0.04, 0.4], colour: PALE, in: ["nailed"] },
        { at: [0, 0.065, 0], size: [0.045, 0.04, 0.045], colour: IRON, in: ["nailed"] },
      ],
    },
    {
      id: "peg",
      name: "peg",
      location: "lane",
      at: { x: 17, z: 0 },
      state: "deep",
      boxes: [
        { at: [0, 0.12, 0], size: [0.11, 0.24, 0.11], colour: WOOD, in: ["deep"] },
        { at: [0, 0.2, 0], size: [0.11, 0.4, 0.11], colour: WOOD, in: ["loose"] },
        { at: [0, 0.06, 0], size: [0.7, 0.11, 0.11], colour: WOOD, in: ["out"] },
      ],
    },
    {
      id: "bar",
      name: "bar",
      location: "lane",
      at: { x: 19, z: 0 },
      state: "down",
      solidIn: ["down"],
      boxes: [
        { at: [0, 0.8, 0], size: [0.12, 1.6, 3.6], colour: WOOD, in: ["down"] },
        { at: [0, 2.6, 0], size: [0.12, 1.6, 3.6], colour: WOOD, in: ["up"] },
      ],
    },
    { id: "post", name: "post", location: "lane", at: { x: 23, z: 0 }, solidIn: ["rest"], boxes: [{ at: [0, 0.6, 0], size: [0.15, 1.2, 0.15], colour: "#d3a868" }] },
  ],
  facts: { blows: 0, pulls: 0 },
  interactions: [
    {
      id: "strike-bench",
      target: { object: "bench" },
      prompt: "strike-bench",
      gesture: "strike",
      offered: (ctx) => ctx.world.carrying === "axe" && ctx.world.objects.bench?.state === "whole",
      act: (ctx) => (ctx.world.facts.blows === 0 ? { say: "bench-cracks", facts: { blows: 1 } } : { stage: "bench-breaks", objects: { bench: { state: "split" } }, checkpoint: "in-the-yard" }),
    },
    {
      id: "strike-lid",
      target: { object: "chest" },
      prompt: "strike-lid",
      gesture: "strike",
      offered: (ctx) => ctx.world.carrying === null && ctx.world.objects.chest?.state === "ajar",
      act: () => ({ say: "lid-shuts", objects: { chest: { state: "shut" } } }),
    },
    {
      id: "bore",
      target: { object: "auger" },
      prompt: "bore",
      gesture: "bore",
      offered: (ctx) => ctx.world.carrying === null && ctx.world.objects.jet?.state === "dry",
      act: () => ({ stage: "barrel-runs", objects: { jet: { state: "running" }, trough: { state: "full" } }, checkpoint: "in-the-yard" }),
    },
    {
      id: "strike-nail",
      target: { object: "board" },
      prompt: "strike-nail",
      gesture: "strike",
      offered: (ctx) => ctx.world.carrying === "nail",
      act: () => ({ stage: "nail-goes-in", objects: { nail: { place: "gone", state: "home" }, board: { state: "nailed" } }, checkpoint: "on-the-lane" }),
    },
    {
      id: "heave",
      target: { object: "peg" },
      prompt: "heave",
      gesture: "heave",
      offered: (ctx) => ctx.world.carrying === null && ctx.world.objects.peg?.state !== "out",
      act: (ctx): Outcome =>
        ctx.world.facts.pulls === 0
          ? { say: "peg-gives", facts: { pulls: 1 }, objects: { peg: { state: "loose" } } }
          : { stage: "peg-comes", facts: { pulls: 2 }, objects: { peg: { state: "out" }, bar: { state: "up" } }, checkpoint: "on-the-lane" },
    },
    { id: "finish", target: { object: "post" }, prompt: "finish", consequential: true, act: () => ({ end: "at-the-post" }) },
  ],
  arrivals: [
    // Too heavy for her arms: she hangs from its end, and her weight lifts the gate at the other.
    {
      id: "pole-pulled",
      hangs: "pole-end",
      area: { x: [6.8, 8], z: [2.4, 4.5] },
      act: () => ({ stage: "gate-lifts", objects: { pole: { state: "dipped" }, gate: { state: "up" } }, checkpoint: "in-the-yard" }),
    },
  ],
  moments: [
    {
      id: "bench-breaks",
      beats: [
        { seconds: 0.6, objects: { bench: { state: "split" } }, elli: { face: { x: -3.4, z: 2.6, y: 0.3 } } },
        { seconds: 1.2, say: "bench-splits" },
      ],
    },
    {
      id: "barrel-runs",
      beats: [
        { seconds: 0.8, objects: { jet: { state: "running" } }, elli: { face: { x: -4.2, z: -4.2, y: 0.3 } } },
        { seconds: 1.4, say: "barrel-runs", objects: { trough: { state: "full" } } },
      ],
    },
    {
      id: "gate-lifts",
      beats: [
        { seconds: 0.5, objects: { pole: { state: "dipped" } } },
        { seconds: 1.8, say: "gate-lifts", objects: { gate: { state: "up" } }, elli: { face: { x: 7.8, z: 0, y: 1.6 } } },
      ],
    },
    // The nail goes out of her hands as it is struck home, and the world has it so when the moment ends.
    { id: "nail-goes-in", beats: [{ seconds: 1.4, say: "board-holds", objects: { nail: { state: "home" }, board: { state: "nailed" } } }] },
    {
      id: "peg-comes",
      beats: [
        { seconds: 0.7, objects: { peg: { state: "out" } } },
        { seconds: 1.4, say: "peg-out", objects: { bar: { state: "up" } }, elli: { face: { x: 19, z: 0, y: 1.6 } } },
      ],
    },
  ],
  checkpoints: [
    { id: "start", location: "yard", at: { x: -1.5, z: 0.4 } },
    { id: "in-the-yard", location: "yard", at: { x: 1.5, z: 0.4 } },
    { id: "on-the-lane", location: "lane", at: { x: 9.4, z: 0 }, reach: { x: [8.6, 10], z: [-2.2, 2.2] } },
  ],
  start: "start",
  endings: [{ id: "at-the-post", text: "ending-post" }],
});
