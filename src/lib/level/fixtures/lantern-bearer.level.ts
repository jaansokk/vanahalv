// An invented yard at night for a companion who bears a light in his hands, and its tests. Nothing here
// comes from a tale. A carter bears a lantern and goes with Elli through the gap in a fence and into
// a dark shed, whose door stands open. There he sets the lantern down on a block, and a
// herder who waits in the shed takes it up. At the ember pit the carter has coals shovelled into a held-up
// shirt front, bears them after Elli, and tips them out on the shed's hearth.
//
// Ground: the yard is x -8 to 8 and z -3 to 7, with the fence at z 1.6 and its gap at x 0. The shed
// is x -3 to 3 and z -8 to -3, its doorway in the south at x 0. The ember pit is at x 5, z 4.4.

import { defineLevel, placeMade, placePerson, type ObjectDef } from "@vanahalv/level";

const GROUND = "#4c5146";
const FENCE = "#4a3f33";
const WALL = "#6a5843";
const ROOF = "#3f342b";
const WOOD = "#6b563f";
const IRON = "#3b3d40";
const FLAME = "#ffcf86";

/** Where the lantern stands on the block, and where the block is. */
const BLOCK = { x: 1.6, z: -5.2 };
const ON_THE_BLOCK = { location: "shed", ...BLOCK, y: 0.42 };
const PIT = { x: 5, z: 4.4 };
const HEARTH = { x: -1.8, z: -7 };
/** The shed's door swung into the shed, against the wall beside the doorway. */
const OPEN = { state: "open", place: { location: "shed", x: 0.6, z: -3.55, y: 0.7 }, yaw: 90 };
/** The lantern's states with a flame in them. In `carters` and `herders` it is in their hands. */
const LIT = ["carters", "herders", "set-down"];

const lantern: ObjectDef = {
  id: "lantern",
  name: "lantern",
  location: "yard",
  at: { x: 1, z: 5 },
  state: "carters",
  states: LIT,
  hands: { l: [0.1, 0.12, 0], r: [-0.1, 0.12, 0] },
  boxes: [
    { at: [0, 0.03, 0], size: [0.2, 0.06, 0.2], colour: IRON },
    { at: [0, 0.17, 0], size: [0.15, 0.22, 0.15], colour: "#5b4a34", glow: FLAME, glowsWith: "lantern-light" },
    { at: [0, 0.31, 0], size: [0.2, 0.06, 0.2], colour: IRON },
  ],
};

export default defineLevel({
  format: 1,
  id: "lantern-bearer",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Lantern bearer (invented)",
      yard: "Yard",
      shed: "Shed",
      carter: "the carter",
      herder: "the herder",
      lantern: "the lantern",
      block: "the block",
      hearth: "the hearth",
      pit: "the ember pit",
      shirt: "the shirt front",
      door: "the shed door",
      "set-down": "Have it set down here",
      "is-set-down": "The carter sets the lantern on the block.",
      "hand-over": "Ask the herder to take it",
      "is-handed-over": "The herder takes up the lantern.",
      fill: "Ask for coals",
      "is-filled": "The carter holds out the shirt front, and it fills with coals.",
      tip: "Have them tipped out here",
      "is-tipped": "The coals fall on the hearth. It is warm in the shed.",
      wait: "Tell the carter to wait",
      follow: "Tell the carter to come",
      finish: "Warm your hands",
      "ending-warm": "Elli warms her hands. The lantern bearer is done.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Laternakandja (välja mõeldud)",
      yard: "Õu",
      shed: "Kuur",
      carter: "voorimees",
      herder: "karjus",
      lantern: "latern",
      block: "pakk",
      hearth: "kolle",
      pit: "söeauk",
      shirt: "särgisaba",
      door: "kuuri uks",
      "set-down": "Palu see siia panna",
      "is-set-down": "Voorimees paneb laterna pakule.",
      "hand-over": "Palu karjusel see võtta",
      "is-handed-over": "Karjus võtab laterna.",
      fill: "Küsi süsi",
      "is-filled": "Voorimees hoiab särgisaba lahti ja see saab süsi täis.",
      tip: "Palu need siia valada",
      "is-tipped": "Söed kukuvad koldele. Kuuris on soe.",
      wait: "Ütle voorimehele, et ta ootaks",
      follow: "Kutsu voorimees kaasa",
      finish: "Soojenda käsi",
      "ending-warm": "Elli soojendab käsi. Laternakandja on läbitud.",
    },
  },
  detail: true,
  variations: [{ id: "time", scope: "playthrough", options: ["night", "evening"], default: "night" }],
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", distance: 0.7, area: { x: [-8, 8], z: [-10, 7] } },
    { id: "shed", name: "shed", kind: "interior", view: "iso", distance: 0.65, area: { x: [-3, 3], z: [-8, -3] }, doors: ["shed-door"], ceiling: 2.4 },
  ],
  turns: [{ id: "shed-sill", from: "yard", to: "shed", area: { x: [-0.6, 0.6], z: [-3.95, -2.9] }, begins: { x: 0, z: -2.9 }, settles: { x: 0, z: -3.9 } }],
  sources: [
    { id: "lantern-light", object: "lantern", colour: "#ffb766", strength: 6, reach: 5 },
    // The coals light up as they fall in, and lose their glow slowly.
    { id: "coals-light", object: "shirt", colour: "#ff8a3d", strength: 6, reach: 4.5, states: { laid: 0, empty: 0 }, falls: 2 },
    { id: "pit-light", at: { ...PIT, y: 0.4 }, colour: "#ff8a3d", strength: 3, reach: 3 },
    { id: "hearth-light", object: "hearth", colour: "#ff8a3d", strength: 7, reach: 6, states: { dull: 0 }, rises: 2 },
  ],
  shapes: [
    { id: "yard-ground", at: [0, -0.25, -1.5], size: [16, 0.5, 17], colour: GROUND },
    { id: "fence-west", at: [-8, 0.5, 2], size: [0.15, 1, 10], colour: FENCE },
    { id: "fence-east", at: [8, 0.5, 2], size: [0.15, 1, 10], colour: FENCE },
    { id: "fence-south", at: [0, 0.4, 7], size: [16, 0.8, 0.15], colour: FENCE },
    { id: "fence-north-west", at: [-5.5, 0.5, -3], size: [5, 1, 0.15], colour: FENCE },
    { id: "fence-north-east", at: [5.5, 0.5, -3], size: [5, 1, 0.15], colour: FENCE },
    { id: "gap-west", at: [-4.35, 0.5, 1.6], size: [7.3, 1, 0.15], colour: FENCE },
    { id: "gap-east", at: [4.35, 0.5, 1.6], size: [7.3, 1, 0.15], colour: FENCE },
    { id: "shed-floor", at: [0, 0.01, -5.5], size: [5.8, 0.02, 4.8], colour: "#6b5a47", solid: false },
    { id: "shed-west", at: [-3, 1.2, -5.5], size: [0.2, 2.4, 5.2], colour: WALL },
    { id: "shed-north", at: [0, 1.2, -8], size: [6.2, 2.4, 0.2], colour: WALL },
    { id: "shed-east", at: [3, 1.2, -5.5], size: [0.2, 2.4, 5.2], colour: WALL, hiddenFrom: ["shed"] },
    { id: "shed-south-west", at: [-1.825, 1.2, -3], size: [2.55, 2.4, 0.2], colour: WALL, hiddenFrom: ["shed"] },
    { id: "shed-south-east", at: [1.825, 1.2, -3], size: [2.55, 2.4, 0.2], colour: WALL, hiddenFrom: ["shed"] },
    { id: "shed-lintel", at: [0, 2.25, -3], size: [1.1, 0.3, 0.2], colour: WALL, hiddenFrom: ["shed"] },
    { id: "shed-roof", at: [0, 2.5, -5.5], size: [6.6, 0.2, 5.6], colour: ROOF, hiddenFrom: ["shed"] },
  ],
  companions: [
    {
      id: "carter",
      name: "carter",
      ...placePerson("man-plain"),
      bears: [
        { object: "lantern", held: { carters: "carry" } },
        { object: "shirt", held: { empty: "carry", full: "carry" } },
      ],
    },
    { id: "herder", name: "herder", ...placePerson("woman-plain"), starts: "waiting", waits: { location: "shed", x: 2, z: -6.4 }, bears: { object: "lantern", held: { herders: "carry" } } },
  ],
  objects: [
    lantern,
    { id: "block", name: "block", location: "shed", at: BLOCK, solidIn: ["rest"], boxes: [{ at: [0, 0.21, 0], size: [0.46, 0.42, 0.46], colour: WOOD }] },
    // It lies folded by the pit until the carter takes it up. `laid` is a state of the level's own, which shows it empty.
    { ...placeMade("shirt-of-coals", { id: "shirt", name: "shirt", location: "yard", at: { x: 6.2, z: 4.2 }, state: "empty" }).object, state: "laid", states: ["laid", "empty", "full"], carry: undefined, solidIn: undefined },
    placeMade("coals-scattered", { id: "pit", name: "pit", location: "yard", at: PIT, state: "glowing" }).object,
    placeMade("coals-scattered", { id: "hearth", name: "hearth", location: "shed", at: HEARTH, state: "dull" }).object,
    { id: "shed-door", name: "door", location: "shed", at: { x: 0, z: -3, y: 0.7 }, state: "shut", states: ["shut", "open"], solidIn: ["shut"], boxes: [{ at: [0, 0.35, 0], size: [1, 2.05, 0.08], colour: "#8a6a45" }] },
  ],
  interactions: [
    {
      id: "set-down",
      target: { object: "block" },
      prompt: "set-down",
      reach: 1.3,
      offered: (ctx) => ctx.world.objects.lantern!.state === "carters" && ctx.world.companions?.carter?.doing === "following",
      act: () => ({ stage: "sets-it-down", objects: { lantern: { state: "set-down", place: ON_THE_BLOCK, yaw: 0 } }, companions: { carter: { doing: "following" } }, checkpoint: "in-the-shed" }),
    },
    {
      id: "hand-over",
      target: { object: "block" },
      prompt: "hand-over",
      reach: 1.3,
      offered: (ctx) => ctx.world.objects.lantern!.state === "set-down",
      act: () => ({ stage: "hands-it-over", objects: { lantern: { state: "herders" } }, companions: { herder: { doing: "following" } }, checkpoint: "in-the-shed" }),
    },
    {
      id: "fill",
      target: { object: "pit" },
      prompt: "fill",
      reach: 1.4,
      offered: (ctx) => ctx.world.objects.shirt!.state === "laid" && ctx.world.objects.lantern!.state !== "carters",
      act: () => ({ stage: "fills-it", objects: { shirt: { state: "full" } }, companions: { carter: { doing: "following" } }, checkpoint: "by-the-pit" }),
    },
    {
      id: "tip",
      target: { object: "hearth" },
      prompt: "tip",
      reach: 1.4,
      offered: (ctx) => ctx.world.objects.shirt!.state === "full",
      act: () => ({ stage: "tips-it-out", objects: { shirt: { state: "laid", place: { location: "shed", x: -0.6, z: -7.3 } }, hearth: { state: "glowing" } }, companions: { carter: { doing: "waiting" } }, solve: "warm", checkpoint: "in-the-shed" }),
    },
    {
      id: "wait",
      target: { place: { location: "yard", x: 1.2, z: 1.6, y: 0.8 } },
      prompt: "wait",
      offered: (ctx) => ctx.world.companions?.carter?.doing === "following",
      act: () => ({ companions: { carter: { doing: "waiting" } }, checkpoint: "by-the-gap" }),
    },
    {
      id: "follow",
      target: { place: { location: "yard", x: 1.2, z: 1.6, y: 0.8 } },
      prompt: "follow",
      offered: (ctx) => ctx.world.companions?.carter?.doing === "waiting" && !ctx.solved("warm"),
      act: () => ({ companions: { carter: { doing: "following" } }, checkpoint: "by-the-gap" }),
    },
    { id: "finish", target: { object: "hearth" }, prompt: "finish", reach: 1.4, consequential: true, offered: (ctx) => ctx.solved("warm"), act: () => ({ end: "warmed" }) },
  ],
  moments: [
    {
      id: "sets-it-down",
      beats: [
        { seconds: 1.6, waits: 4, walk: { carter: { x: 1.6, z: -4.5 } }, face: { carter: BLOCK } },
        { seconds: 1.4, say: "is-set-down", objects: { lantern: { state: "set-down", at: { x: BLOCK.x, z: BLOCK.z, y: 0.42 } } } },
      ],
    },
    {
      id: "hands-it-over",
      beats: [
        { seconds: 1, waits: 4, walk: { herder: { x: 1.6, z: -5.95 } }, face: { herder: BLOCK } },
        { seconds: 1.4, say: "is-handed-over", objects: { lantern: { state: "herders" } } },
      ],
    },
    {
      id: "fills-it",
      beats: [
        { seconds: 1.6, waits: 6, walk: { carter: { x: 6.2, z: 3.7 } }, face: { carter: { x: 6.2, z: 5 } } },
        { seconds: 1, objects: { shirt: { state: "empty" } }, face: { carter: PIT } },
        { seconds: 1.8, say: "is-filled", objects: { shirt: { state: "full" } }, face: { carter: PIT } },
      ],
    },
    {
      id: "tips-it-out",
      beats: [
        { seconds: 1.6, waits: 6, walk: { carter: { x: -1.8, z: -6.2 } }, face: { carter: HEARTH } },
        { seconds: 1.6, say: "is-tipped", objects: { shirt: { state: "empty" }, hearth: { state: "glowing" } }, face: { carter: HEARTH } },
        { seconds: 1, objects: { shirt: { state: "laid", at: { x: -0.6, z: -7.3 } } } },
      ],
    },
  ],
  encounters: [{ id: "warm", area: { x: [-3, 3], z: [-8, -3] } }],
  checkpoints: [
    { id: "start", location: "yard", at: { x: -1.4, z: 5 } },
    { id: "by-the-gap", location: "yard", at: { x: 0, z: 0.4 } },
    { id: "in-the-shed", location: "shed", at: { x: 0.4, z: -5.2 }, reach: { x: [-0.6, 0.8], z: [-5.6, -4.4] } },
    { id: "by-the-pit", location: "yard", at: { x: 3.8, z: 4.4 } },
  ],
  start: "start",
  endings: [{ id: "warmed", text: "ending-warm" }],
  begin: () => ({ objects: { "shed-door": OPEN } }),
});
