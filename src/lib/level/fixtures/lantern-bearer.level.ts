// An invented yard at night for a companion who bears a light in his hands, for four things Elli does with
// her whole body, and their tests. Nothing here comes from a tale. A carter bears a lantern and goes
// with Elli through the gap in a fence to a dark shed. She knocks, and its door swings open. There he sets
// the lantern down on a block. She shows a herder who waits in there the lap of her gown, and
// the herder takes the lantern up and is beckoned along. At the ember pit a stoker shovels coals
// into the front of a porter's own shirt. The porter bears them after Elli, past a frozen puddle that gives
// their light back, and tips them out on the shed's hearth. On the lane
// beyond the yard, seen from the side, one end of a long rail lies in a low notch. From the ground she can't
// lift it to the high one, and from the stump beside it she can.
//
// Ground: the yard is x -8 to 8 and z -3 to 7, with the fence at z 1.6 and its gap at x 0. The shed
// is x -3 to 3 and z -8 to -3, its doorway in the south at x 0. The ember pit is at x 5, z 4.4. The lane runs
// x 8 to 18 along z = 4.4, the rail at x 12.1 to 14.8, and the stump at x 12.75.

import { defineLevel, placeMade, placePerson, type ObjectDef } from "@vanahalv/level";

const GROUND = "#4c5146";
const FENCE = "#4a3f33";
const WALL = "#6a5843";
const ROOF = "#3f342b";
const WOOD = "#6b563f";
const PALE = "#a08a66";
const IRON = "#3b3d40";
const FLAME = "#ffcf86";

/** Where the lantern stands on the block, and where the block is. */
const BLOCK = { x: 1.6, z: -5.2 };
const ON_THE_BLOCK = { location: "shed", ...BLOCK, y: 0.42 };
const PIT = { x: 5, z: 4.4 };
/** Whoever shovels stands before the pit, and whoever the coals are for a shovel's length to one side. */
const STOKER = { x: 5, z: 3.4 };
const PORTER = { x: 6.05, z: 3.4 };
const LANE = 4.4;
/** The rail lies before her as she stands on the lane. */
const RAIL = { x: 14.8, z: LANE + 0.26, low: 0.7, high: 1.9 };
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

/** The rail in short lengths, from its pin to an end `end` high. */
const rail = (state: string, end: number): ObjectDef["boxes"] => Array.from({ length: 27 }, (_, i) => ({ at: [-0.05 - 0.1 * i, RAIL.low + ((end - RAIL.low) * (i + 0.5)) / 27, 0], size: [0.1, 0.1, 0.08], colour: PALE, in: [state] }));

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
      porter: "the porter",
      stoker: "the stoker",
      coals: "the coals",
      herder: "the herder",
      lantern: "the lantern",
      block: "the block",
      hearth: "the hearth",
      pit: "the ember pit",
      shirt: "the shirt front",
      door: "the shed door",
      lane: "Lane",
      rail: "the rail",
      stump: "the stump",
      post: "the post",
      knock: "Knock",
      "door-opens": "Somebody lifts the latch, and the door swings open.",
      "show-hem": "Show the lap of your gown",
      "is-shown": "The herder looks into the lap of Elli's gown, and nods.",
      hoist: "Lift the rail",
      "too-high": "The high notch is higher than she can reach.",
      "is-up": "The rail lies in the high notch.",
      "set-down": "Have it set down here",
      "is-set-down": "The carter sets the lantern on the block.",
      "hand-over": "Ask the herder to take it",
      "is-handed-over": "The herder takes up the lantern.",
      fill: "Ask for coals",
      "is-filled": "The porter holds out his shirt front, and it fills with coals.",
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
      porter: "kandja",
      stoker: "tulehoidja",
      coals: "söed",
      herder: "karjus",
      lantern: "latern",
      block: "pakk",
      hearth: "kolle",
      pit: "söeauk",
      shirt: "särgisaba",
      door: "kuuri uks",
      lane: "Rada",
      rail: "latt",
      stump: "känd",
      post: "post",
      knock: "Koputa",
      "door-opens": "Keegi tõstab lingi üles ja uks läheb lahti.",
      "show-hem": "Näita oma särgisülemit",
      "is-shown": "Karjus vaatab Elli särgisülemisse ja noogutab.",
      hoist: "Tõsta latt üles",
      "too-high": "Ülemine sälk on kõrgemal, kui ta ulatub.",
      "is-up": "Latt on ülemises sälgus.",
      "set-down": "Palu see siia panna",
      "is-set-down": "Voorimees paneb laterna pakule.",
      "hand-over": "Palu karjusel see võtta",
      "is-handed-over": "Karjus võtab laterna.",
      fill: "Küsi süsi",
      "is-filled": "Kandja hoiab särgisaba lahti ja see saab süsi täis.",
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
    { id: "lane", name: "lane", kind: "exterior", view: "side", distance: 0.6, lane: LANE, area: { x: [8, 18], z: [LANE - 2, LANE + 2] } },
  ],
  turns: [{ id: "shed-sill", from: "yard", to: "shed", area: { x: [-0.6, 0.6], z: [-3.95, -2.9] }, begins: { x: 0, z: -2.9 }, settles: { x: 0, z: -3.9 } }],
  sources: [
    { id: "lantern-light", object: "lantern", colour: "#ffb766", strength: 6, reach: 5 },
    // The coals light up as they fall in, and lose their glow slowly.
    { id: "coals-light", object: "coals", colour: "#ff8a3d", strength: 6, reach: 4.5, states: { empty: 0, tipped: 0 }, falls: 2 },
    { id: "pit-light", at: { ...PIT, y: 0.4 }, colour: "#ff8a3d", strength: 3, reach: 3 },
    { id: "hearth-light", object: "hearth", colour: "#ff8a3d", strength: 7, reach: 6, states: { dull: 0 }, rises: 2 },
  ],
  shapes: [
    { id: "yard-ground", at: [0, -0.25, -1.5], size: [16, 0.5, 17], colour: GROUND },
    { id: "puddle", at: [2.6, -0.04, 3.2], size: [2.4, 0.08, 1.8], ice: { mirrors: ["coals-light", "lantern-light"] } },
    { id: "fence-west", at: [-8, 0.5, 2], size: [0.15, 1, 10], colour: FENCE },
    { id: "fence-east-north", at: [8, 0.5, 0.3], size: [0.15, 1, 6.6], colour: FENCE },
    { id: "fence-east-south", at: [8, 0.5, 6.1], size: [0.15, 1, 1.8], colour: FENCE },
    { id: "lane-ground", at: [13, -0.25, LANE], size: [10, 0.5, 4], colour: GROUND },
    { id: "lane-end", at: [18, 0.6, LANE], size: [0.15, 1.2, 4], colour: FENCE },
    { id: "pin-post", at: [RAIL.x + 0.05, 0.45, RAIL.z - 0.02], size: [0.16, 0.9, 0.14], colour: WOOD },
    { id: "notch-post", at: [RAIL.x - 2.74, 1.1, RAIL.z + 0.14], size: [0.14, 2.2, 0.14], colour: WOOD, solid: false },
    { id: "low-notch", at: [RAIL.x - 2.68, RAIL.low - 0.1, RAIL.z], size: [0.1, 0.09, 0.24], colour: WOOD, solid: false },
    { id: "high-notch", at: [RAIL.x - 2.68, RAIL.high - 0.14, RAIL.z], size: [0.1, 0.09, 0.24], colour: WOOD, solid: false },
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
      bears: { object: "lantern", held: { carters: "carry" } },
    },
    // The coals are a thing of the level's, and the shirt they lie in is his own, which his movements take up.
    { id: "porter", name: "porter", ...placePerson("man-poor"), starts: "waiting", waits: { location: "yard", ...PORTER }, bears: { object: "coals", held: { empty: "bear-shirt", full: "bear-shirt", rolled: "bear-shirt" } } },
    // His movements bring their own shovel, with coals on it, so the level has none.
    { id: "stoker", name: "stoker", ...placePerson("traveller-tall"), starts: "waiting", waits: { location: "yard", ...STOKER } },
    { id: "herder", name: "herder", ...placePerson("woman-plain"), starts: "waiting", waits: { location: "shed", x: 2, z: -6.4 }, bears: { object: "lantern", held: { herders: "carry" } } },
  ],
  objects: [
    lantern,
    { id: "block", name: "block", location: "shed", at: BLOCK, solidIn: ["rest"], boxes: [{ at: [0, 0.21, 0], size: [0.46, 0.42, 0.46], colour: WOOD }] },
    { ...placeMade("coals-in-shirt", { id: "coals", name: "coals", location: "yard", at: PORTER, state: "tipped" }).object, carry: undefined, solidIn: undefined },
    placeMade("coals-scattered", { id: "pit", name: "pit", location: "yard", at: PIT, state: "glowing" }).object,
    placeMade("coals-scattered", { id: "hearth", name: "hearth", location: "shed", at: HEARTH, state: "dull" }).object,
    { id: "rail", name: "rail", location: "lane", at: { x: RAIL.x, z: RAIL.z }, state: "low", states: ["low", "high"], boxes: [...rail("low", RAIL.low)!, ...rail("high", RAIL.high)!], hoisted: { pin: [0, RAIL.low, 0], grip: { low: [-2.1, RAIL.low, 0], high: [-2.1, RAIL.low + ((RAIL.high - RAIL.low) * 2.1) / 2.7, 0] } } },
    { id: "stump", name: "stump", location: "lane", at: { x: 12.75, z: LANE }, solidIn: ["rest"], boxes: [{ at: [0, 0.225, 0], size: [0.5, 0.45, 0.46], colour: WOOD }] },
    { id: "shed-door", name: "door", location: "shed", at: { x: 0, z: -3, y: 0.7 }, state: "shut", states: ["shut", "open"], solidIn: ["shut"], boxes: [{ at: [0, 0.35, 0], size: [1, 2.05, 0.08], colour: "#8a6a45" }] },
  ],
  interactions: [
    {
      id: "knock",
      target: { object: "shed-door" },
      prompt: "knock",
      gesture: "knock",
      offered: (ctx) => ctx.world.objects["shed-door"]!.state === "shut",
      act: () => ({ say: "door-opens", objects: { "shed-door": OPEN } }),
    },
    {
      id: "show-hem",
      target: { place: { location: "shed", x: 2, z: -6.4, y: 1 } },
      prompt: "show-hem",
      reach: 1.4,
      gesture: "hem",
      offered: (ctx) => ctx.world.facts.shown !== true && ctx.world.companions?.herder?.doing === "waiting",
      act: () => ({ stage: "is-shown", facts: { shown: true } }),
    },
    // From the ground it goes up as high as she reaches and comes down again. After that she looks for something to stand on.
    {
      id: "try-rail",
      target: { place: { location: "lane", x: 13.2, z: RAIL.z, y: RAIL.low } },
      prompt: "hoist",
      gesture: "hoist",
      offered: (ctx) => ctx.world.facts.tried !== true && ctx.world.objects.rail!.state === "low",
      act: () => ({ say: "too-high", facts: { tried: true } }),
    },
    {
      id: "lift-rail",
      target: { place: { location: "lane", x: 12.75, z: RAIL.z, y: RAIL.low } },
      prompt: "hoist",
      gesture: "hoist",
      onto: { area: { x: [12.5, 13], z: [LANE - 0.23, LANE + 0.23] }, y: 0.45 },
      offered: (ctx) => ctx.world.facts.tried === true && ctx.world.objects.rail!.state === "low",
      act: () => ({ objects: { rail: { state: "high" } }, say: "is-up", checkpoint: "by-the-rail" }),
    },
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
      offered: (ctx) => ctx.world.objects.coals!.state === "tipped" && !ctx.solved("warm"),
      act: () => ({ stage: "fills-it", objects: { coals: { state: "full" } }, companions: { porter: { doing: "following" } }, checkpoint: "by-the-pit" }),
    },
    {
      id: "tip",
      target: { object: "hearth" },
      prompt: "tip",
      reach: 1.4,
      offered: (ctx) => ctx.world.objects.coals!.state === "full",
      act: () => ({ stage: "tips-it-out", objects: { coals: { state: "tipped", place: { location: "shed", ...HEARTH } }, hearth: { state: "glowing" } }, companions: { porter: { doing: "waiting" } }, solve: "warm", checkpoint: "in-the-shed" }),
    },
    {
      id: "wait",
      target: { place: { location: "yard", x: 1.2, z: 1.75, y: 0.8 } },
      prompt: "wait",
      offered: (ctx) => ctx.world.companions?.carter?.doing === "following",
      act: () => ({ companions: { carter: { doing: "waiting" } }, checkpoint: "by-the-gap" }),
    },
    {
      id: "follow",
      target: { place: { location: "yard", x: 1.2, z: 1.75, y: 0.8 } },
      prompt: "follow",
      gesture: "beckon",
      offered: (ctx) => ctx.world.companions?.carter?.doing === "waiting" && !ctx.solved("warm"),
      act: () => ({ companions: { carter: { doing: "following" } }, checkpoint: "by-the-gap" }),
    },
    { id: "finish", target: { object: "hearth" }, prompt: "finish", reach: 1.4, consequential: true, offered: (ctx) => ctx.solved("warm"), act: () => ({ end: "warmed" }) },
  ],
  moments: [
    {
      id: "is-shown",
      beats: [
        { seconds: 1.4, elli: { does: "hem", face: { x: 2, z: -6.4, y: 1.45 } } },
        { seconds: 1.6, say: "is-shown" },
        { seconds: 0.8, elli: { does: null } },
      ],
    },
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
        { seconds: 1.6, elli: { does: "beckon", face: { x: 1.6, z: -5.95, y: 1.4 } } },
      ],
    },
    {
      id: "fills-it",
      beats: [
        { seconds: 1.5, does: { porter: "gather-shirt", stoker: "shovel-rest" }, face: { porter: STOKER, stoker: PIT } },
        { seconds: 3.4, does: { stoker: "scoop" }, objects: { coals: { state: "empty" } }, face: { porter: STOKER, stoker: PIT } },
        { seconds: 2.4, does: { stoker: "tip-shovel" }, face: { porter: STOKER, stoker: PORTER } },
        { seconds: 1.8, say: "is-filled", does: { stoker: "tip-shovel" }, objects: { coals: { state: "full" } }, face: { porter: STOKER, stoker: PORTER } },
        // Too hot, and then they roll. He has them before him again as a beat gives him nothing more to do.
        { seconds: 3.4, does: { porter: "arms-length", stoker: "shovel-rest" }, face: { stoker: PIT } },
        { seconds: 0.9, does: { porter: "coals-roll", stoker: "shovel-rest" } },
        { seconds: 0.5, does: { porter: "coals-roll", stoker: "bank-fire" }, objects: { coals: { state: "rolled" } } },
        { seconds: 1.4, does: { porter: "coals-roll", stoker: "bank-fire" }, objects: { coals: { state: "full" } } },
      ],
    },
    {
      id: "tips-it-out",
      beats: [
        { seconds: 1.6, waits: 6, walk: { porter: { x: HEARTH.x, z: HEARTH.z + 0.75 } }, face: { porter: HEARTH } },
        { seconds: 0.9, does: { porter: "tip-out" }, face: { porter: HEARTH } },
        { seconds: 1.9, say: "is-tipped", does: { porter: "tip-out" }, objects: { coals: { state: "tipped", at: HEARTH }, hearth: { state: "glowing" } }, face: { porter: HEARTH } },
      ],
    },
  ],
  encounters: [{ id: "warm", area: { x: [-3, 3], z: [-8, -3] } }],
  checkpoints: [
    { id: "start", location: "yard", at: { x: -1.4, z: 5 } },
    { id: "by-the-gap", location: "yard", at: { x: 0, z: 0.4 } },
    { id: "in-the-shed", location: "shed", at: { x: 0.4, z: -5.2 }, reach: { x: [-0.6, 0.8], z: [-5.6, -4.4] } },
    { id: "by-the-pit", location: "yard", at: { x: 3.8, z: 4.4 } },
    { id: "by-the-rail", location: "lane", at: { x: 11.4, z: LANE } },
  ],
  start: "start",
  endings: [{ id: "warmed", text: "ending-warm" }],
});
