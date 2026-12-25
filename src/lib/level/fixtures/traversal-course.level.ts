// An invented course for the traversal set, and its tests. Nothing here comes from a tale. Elli hops
// onto a low block, catches the edge of a loft and pulls up, slides down a slippery chute, walks back
// up a plain slope, hangs from a bough, creeps past a sleeping dog, then follows a lane in the side
// view: she wades in, swims, dives under a wall, climbs out over the far bank, and races to a post
// across a ditch. Each action comes first where a mistake costs nothing, and a sign explains it.
//
// Ground: the yard is x -20 to 0 and z -10 to 10, its loft x -18 to -12 and z -9 to -4, 2.4 m high.
// The lane runs x 0 to 32 along z = 0: water from x 6 to 19, deep from x 9, with the wall at x 13,
// the far bank at x 17 to 19, the ditch at x 25 to 26, and the finish post on the lane at x 30.4.
//
// It is fitted to Elli, a child of six (../README.md, Elli's measures): the loft's edge is
// in her catch from the ground, the lane's signs stand within her reach of it, and the finish post
// stands on the lane itself, where she runs up against it.

import { defineLevel, type InteractionDef, type ObjectDef } from "@vanahalv/level";

const GROUND = "#4f5140";
const LANE = "#5e5643";
const FENCE = "#4a3f33";
const STONE = "#6f6a5c";
const WOOD = "#5a4632";
const WATER = "#3f5a66";

/** A sign: a post and a board, which Interact reads. */
function sign(id: string, location: string, x: number, z: number): ObjectDef {
  return {
    id,
    name: "sign",
    location,
    at: { x, z },
    boxes: [
      { at: [0, 0.6, 0], size: [0.1, 1.2, 0.1], colour: WOOD },
      { at: [0, 1.15, 0.06], size: [0.7, 0.4, 0.05], colour: "#b8a77f" },
    ],
  };
}

const read = (id: string, line: string): InteractionDef => ({ id: `read-${id}`, target: { object: id }, prompt: "read", act: () => ({ say: line }) });

export default defineLevel({
  format: 1,
  id: "traversal-course",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Traversal course (invented)",
      yard: "Yard",
      lane: "Pond lane",
      sign: "the sign",
      dog: "the sleeping dog",
      read: "Read the sign",
      "sign-block": "Jump onto the low block. Run first to jump further.",
      "sign-loft": "Jump at the loft's edge to catch it. Push up or jump again to climb, sideways to go along it, or down to let go.",
      "sign-chute": "The chute is slippery: it slides you down to the yard. The plain slope leads back up.",
      "sign-bough": "Jump under the bough to hang from it, and push along it to move hand over hand.",
      "sign-dog": "Hush: Elli creeps past the sleeping dog.",
      "sign-pond": "Wade in. Where it is deep, Elli swims. Hold down to dive, and let go to float up.",
      "sign-bank": "Jump at the bank to catch its edge and climb out.",
      "start-race": "Start the race",
      "race-on": "Run! Elli races to the post.",
      finish: "Touch the post",
      "ditch-fail": "Elli slips into the ditch. Jump it at a run.",
      "ending-post": "Elli touches the post. The course is done.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Liikumisrada (välja mõeldud)",
      yard: "Õu",
      lane: "Tiigirada",
      sign: "silt",
      dog: "magav koer",
      read: "Loe silti",
      "sign-block": "Hüppa madalale pakule. Hoovõtuga hüppad kaugemale.",
      "sign-loft": "Hüppa lakaääre poole, et sellest kinni haarata. Ronimiseks lükka üles või hüppa uuesti, serva mööda liikumiseks küljele, lahti laskmiseks alla.",
      "sign-chute": "Renn on libe: see libistab sind õue. Tavaline nõlv viib tagasi üles.",
      "sign-bough": "Hüppa oksa all, et sellesse rippuma jääda, ja lükka piki oksa, et käsikäega edasi liikuda.",
      "sign-dog": "Tasa: Elli hiilib magavast koerast mööda.",
      "sign-pond": "Mine vette. Sügavas vees Elli ujub. Sukeldumiseks hoia alla, ülespoole ujumiseks lase lahti.",
      "sign-bank": "Hüppa kalda poole, et selle servast kinni haarata ja välja ronida.",
      "start-race": "Alusta võidujooksu",
      "race-on": "Jookse! Elli tormab posti juurde.",
      finish: "Puuduta posti",
      "ditch-fail": "Elli libiseb kraavi. Hüppa üle joostes.",
      "ending-post": "Elli puudutab posti. Rada on läbitud.",
    },
  },
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", area: { x: [-20, 0], z: [-10, 10] } },
    { id: "lane", name: "lane", kind: "exterior", view: "side", area: { x: [0, 32], z: [-2.2, 2.2] } },
  ],
  shapes: [
    // The yard and its fences, open onto the lane through a funnel.
    { id: "yard-ground", at: [-10, -0.25, 0], size: [20, 0.5, 20], colour: GROUND },
    { id: "fence-west", at: [-20, 0.6, 0], size: [0.15, 1.2, 20], colour: FENCE },
    { id: "fence-north", at: [-10, 0.6, -10], size: [20, 1.2, 0.15], colour: FENCE },
    { id: "fence-south", at: [-10, 0.6, 10], size: [20, 1.2, 0.15], colour: FENCE },
    { id: "fence-east-north", at: [0, 0.6, -5.4], size: [0.15, 1.2, 9.2], colour: FENCE },
    { id: "fence-east-south", at: [0, 0.6, 5.4], size: [0.15, 1.2, 9.2], colour: FENCE },
    { id: "funnel-north", at: [-1.5, 0.6, -0.75], size: [3, 1.2, 0.12], colour: FENCE },
    { id: "funnel-south", at: [-1.5, 0.6, 0.75], size: [3, 1.2, 0.12], colour: FENCE },
    // A low block to hop onto.
    { id: "low-block", at: [-14.5, 0.45, 6.5], size: [2, 0.9, 2], colour: STONE },
    // The loft: its edges can be caught. A slippery chute runs down from its east side, and a plain
    // slope leads back up to its south side.
    // The loft is 2.4 m high: Elli catches an edge up to 2.56 m from the ground.
    { id: "loft", at: [-15, 1.2, -6.5], size: [6, 2.4, 5], colour: STONE, grip: "ledge" },
    { id: "chute", at: [-9.41, 0.98, -6.5], size: [5.83, 0.4, 3], colour: "#7a6f5a", slope: { down: "+x", degrees: 25 }, slippery: true },
    { id: "way-back", at: [-17.6, 0.99, -0.725], size: [2.4, 0.4, 7.12], colour: "#6a6450", slope: { down: "+z", degrees: 20 } },
    // A bough to hang from.
    { id: "bough", at: [-9, 2.3, 5], size: [3.2, 0.2, 0.32], colour: WOOD, grip: "branch" },
    { id: "bough-post-west", at: [-10.75, 1.2, 5], size: [0.25, 2.4, 0.25], colour: WOOD },
    { id: "bough-post-east", at: [-7.25, 1.2, 5], size: [0.25, 2.4, 0.25], colour: WOOD },
    // The lane: a bank, a shelf in the shallows, the deep pool's bed, the wall to dive under, the
    // far bank, and the race's ground on either side of a ditch.
    { id: "lane-bank", at: [3, -1, 0], size: [6, 2, 4.4], colour: LANE },
    { id: "shelf", at: [7.5, -1.25, 0], size: [3, 1.5, 4.4], colour: "#4b4a3a" },
    { id: "pool-bed", at: [13, -3.7, 0], size: [8, 1, 4.4], colour: "#2f3a33" },
    { id: "dive-wall", at: [13, 0.25, 0], size: [0.3, 2.5, 4.4], colour: STONE },
    { id: "far-bank", at: [18, -1.6, 0], size: [2, 3.2, 4.4], colour: LANE, grip: "ledge" },
    { id: "pond", at: [12.5, -1.6, 0], size: [13, 3.2, 4.4], colour: WATER, water: true },
    { id: "race-west", at: [22, -1, 0], size: [6, 2, 4.4], colour: LANE },
    { id: "ditch-floor", at: [25.5, -1.75, 0], size: [1, 0.5, 4.4], colour: "#2f3a2e" },
    { id: "race-east", at: [29, -1, 0], size: [6, 2, 4.4], colour: LANE },
    { id: "lane-end", at: [31.8, 1, 0], size: [0.3, 2, 4.4], colour: FENCE },
  ],
  actors: [{ id: "dog", name: "dog", asset: "library:animal_dog", location: "yard", at: { x: -3.5, z: -3.6 }, height: 0.6 }],
  objects: [
    sign("block-sign", "yard", -16.2, 5.2),
    sign("loft-sign", "yard", -12.6, -3.2),
    sign("chute-sign", "yard", -5.4, -8.6),
    sign("bough-sign", "yard", -7, 6.6),
    sign("dog-sign", "yard", -6.6, -2),
    // Beside the lane, near enough to read from it: 0.7 m, within Elli's 0.98 m.
    sign("pond-sign", "lane", 4.6, -0.7),
    sign("bank-sign", "lane", 20.6, -0.7),
    {
      id: "race-post",
      name: "sign",
      location: "lane",
      at: { x: 21.4, z: -0.9 },
      boxes: [{ at: [0, 0.7, 0], size: [0.15, 1.4, 0.15], colour: "#9a5a3a" }],
    },
    // The finish post stands on the lane and stops her, so she touches it facing it, as a
    // consequential interaction asks, from wherever she runs up to it.
    {
      id: "finish-post",
      name: "sign",
      location: "lane",
      at: { x: 30.4, z: 0 },
      solidIn: ["rest"],
      boxes: [{ at: [0, 0.8, 0], size: [0.15, 1.6, 0.15], colour: "#d3a868" }],
    },
  ],
  interactions: [
    read("block-sign", "sign-block"),
    read("loft-sign", "sign-loft"),
    read("chute-sign", "sign-chute"),
    read("bough-sign", "sign-bough"),
    read("dog-sign", "sign-dog"),
    read("pond-sign", "sign-pond"),
    read("bank-sign", "sign-bank"),
    {
      id: "start-race",
      target: { object: "race-post" },
      prompt: "start-race",
      offered: (ctx) => ctx.world.facts.racing !== true,
      act: () => ({ facts: { racing: true }, say: "race-on" }),
    },
    {
      id: "finish",
      target: { object: "finish-post" },
      prompt: "finish",
      consequential: true,
      act: () => ({ end: "at-the-post" }),
    },
  ],
  hazards: [{ id: "ditch", area: { x: [25, 26], z: [-2.2, 2.2] }, below: -0.3, fail: "ditch-fail" }],
  // Elli creeps past the dog, and runs once the race has started.
  paces: [
    { id: "by-the-dog", area: { x: [-6, -1], z: [-3, 3] }, pace: "stealth" },
    { id: "race", area: { x: [21, 31], z: [-2.2, 2.2] }, pace: "pursuit", active: (ctx) => ctx.world.facts.racing === true },
  ],
  checkpoints: [
    { id: "yard-start", location: "yard", at: { x: -17, z: 7 } },
    { id: "on-the-loft", location: "yard", at: { x: -15, z: -6.5, y: 2.4 }, reach: { x: [-17.5, -12.5], z: [-8.5, -4.5] } },
    { id: "lane-start", location: "lane", at: { x: 3, z: 0 }, reach: { x: [1.5, 5], z: [-2.2, 2.2] } },
    { id: "past-the-pond", location: "lane", at: { x: 20, z: 0 }, reach: { x: [19.5, 21], z: [-2.2, 2.2] } },
  ],
  start: "yard-start",
  endings: [{ id: "at-the-post", text: "ending-post" }],
  facts: { racing: false },
});
