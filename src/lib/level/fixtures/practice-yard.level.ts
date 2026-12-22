// An invented practice level for the level runtime and its tests. Nothing here comes from a tale.
// Elli fetches a bell from a store hut, carries it down a lane in the side view, jumps a ditch,
// turns three vanes to match a pennant so the gate lifts, and hangs the bell on a post. It covers an
// interior, a camera change and back, a carried item, a failed attempt and a mechanic of its own,
// the vanes, written in this module alone.
//
// Ground: the yard is x -16 to 4 and z -9 to 11, the hut inside it x -12 to -6 and z -7 to -2, and
// the lane x 4 to 24 along z = 0, with the ditch at x 10 to 11.

import { defineLevel, type InteractionDef, type Place } from "@vanahalv/level";

/** A vane's facings in the order it turns, a quarter turn at a time, and each one's yaw. */
const FACINGS = ["s", "e", "n", "w"] as const;
type Facing = (typeof FACINGS)[number];
const YAW: Record<Facing, number> = { s: 0, e: 90, n: 180, w: 270 };
/** The facing that matches each wind the playthrough can have. */
const WIND: Record<string, Facing> = { east: "e", west: "w" };
const VANES = ["vane-1", "vane-2", "vane-3"] as const;

const turned = (f: string): Facing => FACINGS[(FACINGS.indexOf(f as Facing) + 1) % FACINGS.length]!;

/**
 * Turning a vane a quarter turn. Once all three point with the pennant, the gate lifts and the
 * vanes are spent: their prompts go, and the playthrough saves by the gate.
 */
function turnVane(vane: (typeof VANES)[number]): InteractionDef {
  return {
    id: `turn-${vane}`,
    target: { object: vane },
    prompt: "turn-vane",
    offered: (ctx) => !ctx.solved("vanes"),
    act: (ctx) => {
      const facing = turned(ctx.world.objects[vane]!.state);
      const turn = { [vane]: { state: facing, yaw: YAW[facing] } };
      const wind = WIND[ctx.variation.wind!];
      if (!VANES.every((v) => (v === vane ? facing : ctx.world.objects[v]!.state) === wind)) return { objects: turn };
      return {
        objects: { ...turn, gate: { state: "open", place: { location: "lane", x: 19.2, z: 0, y: 1.9 } } },
        solve: "vanes",
        say: "gate-lifts",
        checkpoint: "by-the-gate",
      };
    },
  };
}

const vane = (id: string, x: number, facing: Facing) => ({
  id,
  name: "vane",
  location: "lane",
  at: { x, z: -0.6 },
  yaw: YAW[facing],
  state: facing,
  // A post with an arrow on top, pointing +z before it turns: shaft, a large head like the
  // pennant's flag, and a small tail.
  boxes: [
    { at: [0, 0.6, 0], size: [0.1, 1.2, 0.1], colour: "#5c5040" },
    { at: [0, 1.25, 0], size: [0.05, 0.05, 0.9], colour: "#9a8a6a" },
    { at: [0, 1.25, 0.5], size: [0.06, 0.3, 0.3], colour: "#d3a868" },
    { at: [0, 1.25, -0.42], size: [0.03, 0.1, 0.12], colour: "#9a8a6a" },
  ],
} as const);

// Invented placeholders for passages, which test the text path rather than quote any tale: Estonian
// letters, letters with an acute or a combining mark, apostrophes, a q and a y, decomposed sequences
// that a Unicode normalisation would change, two spaces and a line break that trimming or collapsing
// would lose, and a long word to wrap.
const SPECIMEN =
  "INVENTED PLACEHOLDER, no tale's text · õ ä ö ü š ž Õ Ä Ö Ü Š Ž · y q Y Q · ’ ' ´ ʼ · ĺ ń ŕ ś ź ć ǵ ḱ · t́ d́ ĺ ń · õ ä ü š (decomposed)  two spaces\nand a second line";
const LONG =
  "INVENTED PLACEHOLDER, a long line to wrap: Ülipikksõnaüheegatühikutamismurdubikkagiõigessekohta and more words after it, so that the reading runs over several lines on a phone.";

/** Where the bell hangs under the post's arm: 1 m up, within a six-year-old's reach from the lane. */
const BELL_HOOK: Place = { location: "lane", x: 21.5, z: -0.4, y: 1 };

const GROUND = "#4f5140";
const LANE = "#5e5643";
const FENCE = "#4a3f33";
const WALL = "#6a5843";

export default defineLevel({
  format: 1,
  id: "practice-yard",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Practice yard (invented)",
      yard: "Yard",
      hut: "Store hut",
      lane: "Lane",
      dog: "the dog",
      bell: "the bell",
      vane: "the vane",
      pennant: "the pennant",
      gate: "the gate",
      "greet-dog": "Greet the dog",
      "dog-settles": "The dog thumps its tail and settles.",
      "turn-vane": "Turn the vane",
      "gate-lifts": "The vanes all point with the pennant, and the gate lifts.",
      "hang-bell": "Hang the bell on the post",
      "bell-rings": "The bell swings and rings down the lane.",
      "ditch-fail": "Elli slips into the ditch. Try jumping it.",
      "ending-bell": "The bell hangs by the lane. The practice yard is done.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Harjutusõu (välja mõeldud)",
      yard: "Õu",
      hut: "Ait",
      lane: "Rada",
      dog: "koer",
      bell: "kell",
      vane: "tuulelipp",
      pennant: "lipp",
      gate: "värav",
      "greet-dog": "Tervita koera",
      "dog-settles": "Koer liputab saba ja heidab pikali.",
      "turn-vane": "Keera tuulelippu",
      "gate-lifts": "Kõik tuulelipud näitavad lipuga samas suunas ja värav tõuseb.",
      "hang-bell": "Riputa kell posti külge",
      "bell-rings": "Kell kõigub ja heliseb mööda rada.",
      "ditch-fail": "Elli libiseb kraavi. Proovi üle hüpata.",
      "ending-bell": "Kell ripub raja ääres. Harjutusõu on läbitud.",
    },
  },
  variations: [
    { id: "time", scope: "playthrough", options: ["daytime", "evening"], default: "daytime" },
    { id: "wind", scope: "playthrough", options: ["east", "west"], default: "east" },
  ],
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", area: { x: [-16, 4], z: [-9, 11] } },
    { id: "hut", name: "hut", kind: "interior", view: "iso", area: { x: [-12, -6], z: [-7, -2] } },
    { id: "lane", name: "lane", kind: "exterior", view: "side", area: { x: [4, 24], z: [-2.2, 2.2] } },
  ],
  shapes: [
    // Ground, with the ditch's floor 1.5 m down.
    { id: "yard-ground", at: [-6, -0.25, 1], size: [20, 0.5, 20], colour: GROUND },
    { id: "lane-ground-west", at: [7, -1, 0], size: [6, 2, 4.4], colour: LANE },
    { id: "ditch-floor", at: [10.5, -1.75, 0], size: [1, 0.5, 4.4], colour: "#2f3a2e" },
    { id: "lane-ground-east", at: [17.5, -1, 0], size: [13, 2, 4.4], colour: LANE },
    // The yard's fences, open onto the lane through a funnel that brings Elli onto its line.
    { id: "fence-west", at: [-16, 0.5, 1], size: [0.15, 1, 20], colour: FENCE },
    { id: "fence-north", at: [-6, 0.5, -9], size: [20, 1, 0.15], colour: FENCE },
    { id: "fence-south", at: [-6, 0.5, 11], size: [20, 1, 0.15], colour: FENCE },
    { id: "fence-east-north", at: [4, 0.5, -4.85], size: [0.15, 1, 8.3], colour: FENCE },
    { id: "fence-east-south", at: [4, 0.5, 5.85], size: [0.15, 1, 10.3], colour: FENCE },
    { id: "funnel-north", at: [2, 0.5, -0.75], size: [4, 1, 0.12], colour: FENCE },
    { id: "funnel-south", at: [2, 0.5, 0.75], size: [4, 1, 0.12], colour: FENCE },
    { id: "lane-end", at: [23.6, 1, 0], size: [0.3, 2, 4.4], colour: FENCE },
    // The store hut, whose roof and camera-facing walls hide while Elli is inside.
    { id: "hut-floor", at: [-9, 0.01, -4.5], size: [5.8, 0.02, 4.8], colour: "#6b5a47", solid: false },
    { id: "hut-north", at: [-9, 1.2, -7], size: [6.2, 2.4, 0.2], colour: WALL },
    { id: "hut-west", at: [-12, 1.2, -4.5], size: [0.2, 2.4, 5], colour: WALL },
    { id: "hut-east", at: [-6, 1.2, -4.5], size: [0.2, 2.4, 5], colour: WALL, hiddenFrom: ["hut"] },
    { id: "hut-south-west", at: [-10.85, 1.2, -2], size: [2.5, 2.4, 0.2], colour: WALL, hiddenFrom: ["hut"] },
    { id: "hut-south-east", at: [-7.15, 1.2, -2], size: [2.5, 2.4, 0.2], colour: WALL, hiddenFrom: ["hut"] },
    { id: "hut-lintel", at: [-9, 2.2, -2], size: [1.2, 0.4, 0.2], colour: WALL, hiddenFrom: ["hut"] },
    { id: "hut-roof", at: [-9, 2.5, -4.5], size: [6.8, 0.2, 5.8], colour: "#3f342b", hiddenFrom: ["hut"] },
    { id: "bench", at: [-11, 0.25, -6.3], size: [1.5, 0.5, 0.6], colour: "#5a4632" },
    // The post the bell hangs on, its arm low enough for a six-year-old to hang the bell under it.
    { id: "bell-post", at: [21.5, 1.1, -0.7], size: [0.15, 2.2, 0.15], colour: FENCE },
    { id: "bell-arm", at: [21.5, 1.45, -0.5], size: [0.1, 0.1, 0.5], colour: FENCE, solid: false },
  ],
  actors: [{ id: "dog", name: "dog", asset: "library:animal_dog", location: "yard", at: { x: -1, z: 5 }, height: 0.7 }],
  objects: [
    { id: "bell", name: "bell", asset: "library:item_bell_hand", size: 0.35, carry: true, location: "hut", at: { x: -11, z: -6.3, y: 0.5 } },
    vane("vane-1", 14, "n"),
    vane("vane-2", 15.6, "w"),
    vane("vane-3", 17.2, "s"),
    {
      id: "pennant",
      name: "pennant",
      location: "lane",
      at: { x: 18.6, z: -0.9 },
      boxes: [
        { at: [0, 1, 0], size: [0.08, 2, 0.08], colour: "#5c5040" },
        { at: [0, 1.8, 0.3], size: [0.03, 0.35, 0.55], colour: "#b8b09a" },
      ],
    },
    {
      id: "gate",
      name: "gate",
      location: "lane",
      at: { x: 19.2, z: 0 },
      state: "closed",
      solidIn: ["closed"],
      boxes: [{ at: [0, 0.7, 0], size: [0.4, 1.4, 2.2], colour: "#5a4632" }],
    },
  ],
  interactions: [
    {
      id: "greet-dog",
      target: { actor: "dog" },
      prompt: "greet-dog",
      offered: (ctx) => !ctx.solved("greet-dog"),
      act: () => ({ say: "dog-settles", solve: "greet-dog" }),
    },
    ...VANES.map(turnVane),
    {
      id: "hang-bell",
      // Where the bell hangs, so she reaches up to it.
      target: { place: BELL_HOOK },
      prompt: "hang-bell",
      // It ends the level, so it is offered only while Elli faces the post.
      consequential: true,
      offered: (ctx) => ctx.world.carrying === "bell",
      act: () => ({
        objects: { bell: { place: BELL_HOOK, state: "hung" } },
        say: "bell-rings",
        end: "bell-hung",
      }),
    },
  ],
  hazards: [{ id: "ditch", area: { x: [10, 11], z: [-2.2, 2.2] }, below: -0.3, fail: "ditch-fail" }],
  checkpoints: [
    { id: "yard-start", location: "yard", at: { x: -4, z: 4 } },
    { id: "lane-start", location: "lane", at: { x: 6, z: 0 }, reach: { x: [4.6, 7.5], z: [-2.2, 2.2] } },
    { id: "by-the-gate", location: "lane", at: { x: 18, z: 0 } },
  ],
  start: "yard-start",
  endings: [{ id: "bell-hung", text: "ending-bell" }],
  // Invented passages, one for each way a passage shows: with readings in English and Estonian, with
  // an English reading alone, which Estonian shows marked, and with the reference alone.
  passages: [
    {
      id: "greeting",
      after: { solved: "greet-dog" },
      original: SPECIMEN,
      readings: {
        en: { text: "Invented placeholder reading: Elli greets the dog.", by: "model", review: { status: "unreviewed" } },
        et: { text: "Välja mõeldud asendustõlge: Elli tervitab koera.", by: "model", review: { status: "unreviewed" } },
      },
      ref: "INVENTED 1, no archive",
      credit: "Invented for tests",
      permission: "text",
      invented: true,
    },
    {
      id: "vanes-turned",
      after: { solved: "vanes" },
      original: LONG,
      readings: { en: { text: "Invented placeholder reading, in English only: the vanes turn with the wind.", by: "model", review: { status: "unreviewed" } } },
      ref: "INVENTED 2, no archive",
      credit: "Invented for tests",
      permission: "text",
      invented: true,
    },
    { id: "ditch-slip", after: { failed: "ditch" }, ref: "INVENTED 3, no archive", credit: "Invented for tests", permission: "reference", invented: true },
  ],
  // The pennant shows the playthrough's wind, the silent clue to the vanes.
  begin: (ctx) => ({ objects: { pennant: { yaw: YAW[WIND[ctx.variation.wind!]!] } } }),
});
