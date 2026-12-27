// An invented crossing for moving along what Elli hangs from, and its tests. Nothing here comes from
// a tale. She tries it on a bough over plain ground, then goes along the side of a thorny block over a
// wide ditch, and round its corner to the bank beyond. In the side view she goes along a second bough
// over plain ground, along a third over a hedgehog too low to reach her there, and along a ledge beside
// the lane over another ditch. Each comes first where a mistake costs nothing, and a sign explains it.
//
// Ground: the yard is x -16 to 0 and z -8 to 8, its ditch x -9 to -4, with the thorny block x -10 to -6
// and z -5 to -2 standing in it, 2.4 m high, and the landing under its east side at z -5 to -3.2. The
// lane runs x 0 to 32 along z = 0: the hedgehog walks x 12.8 to 15.2, and the ditch is x 20 to 25.5.

import { defineLevel, type InteractionDef, type ObjectDef } from "@vanahalv/level";

const GROUND = "#4f5140";
const LANE = "#5e5643";
const FENCE = "#4a3f33";
const STONE = "#6f6a5c";
const WOOD = "#5a4632";
const THORNS = "#3d4a2f";
const DITCH = "#2f3a2e";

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
  id: "hang-crossing",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Hanging crossing (invented)",
      yard: "Yard",
      lane: "Lane",
      sign: "the sign",
      hedgehog: "the hedgehog",
      read: "Read the sign",
      "sign-bough": "Jump to hang from the bough. Push along it to move hand over hand, and down to let go.",
      "sign-block": "Thorns grow on top. Hang from the block's edge, go along it over the ditch, and on round the corner.",
      "sign-lane-bough": "The same along the lane: hang, and push left or right.",
      "sign-hedgehog": "The hedgehog is cross, and low. Pass over it along the bough.",
      "sign-ledge": "Jump beside the wall to hang from its edge, and go along it over the ditch.",
      "ditch-fail": "Elli slips into the ditch. Hold on, and go along the edge.",
      "thorns-fail": "Thorns! Elli can't stand here.",
      "hedgehog-fail": "The hedgehog pricks Elli's ankles. Pass over it.",
      finish: "Touch the post",
      "ending-post": "Elli touches the post. She is across.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Rippudes üle (välja mõeldud)",
      yard: "Õu",
      lane: "Rada",
      sign: "silt",
      hedgehog: "siil",
      read: "Loe silti",
      "sign-bough": "Hüppa, et oksa külge rippuma jääda. Lükka piki oksa, et käsikäega edasi liikuda, ja alla, et lahti lasta.",
      "sign-block": "Peal kasvavad okkad. Ripu ploki serval, liigu seda mööda üle kraavi ja edasi ümber nurga.",
      "sign-lane-bough": "Sama raja peal: ripu ja lükka vasakule või paremale.",
      "sign-hedgehog": "Siil on pahur ja madal. Mine temast oksa mööda üle.",
      "sign-ledge": "Hüppa müüri kõrval, et selle servale rippuma jääda, ja liigu seda mööda üle kraavi.",
      "ditch-fail": "Elli libiseb kraavi. Hoia kinni ja liigu mööda serva.",
      "thorns-fail": "Okkad! Siin Elli seista ei saa.",
      "hedgehog-fail": "Siil torkab Ellit pahkluust. Mine temast üle.",
      finish: "Puuduta posti",
      "ending-post": "Elli puudutab posti. Ta on üle.",
    },
  },
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", area: { x: [-16, 0], z: [-8, 8] } },
    { id: "lane", name: "lane", kind: "exterior", view: "side", area: { x: [0, 32], z: [-2.2, 2.2] } },
  ],
  shapes: [
    // The yard, cut in two by its ditch, and its fences, open onto the lane through a funnel.
    { id: "yard-west", at: [-12.5, -1, 0], size: [7, 2, 16], colour: GROUND },
    { id: "yard-east", at: [-2, -1, 0], size: [4, 2, 16], colour: GROUND },
    { id: "yard-ditch-floor", at: [-6.5, -1.75, 0], size: [5, 0.5, 16], colour: DITCH },
    { id: "fence-west", at: [-16, 0.6, 0], size: [0.15, 1.2, 16], colour: FENCE },
    { id: "fence-north", at: [-8, 0.6, -8], size: [16, 1.2, 0.15], colour: FENCE },
    { id: "fence-south", at: [-8, 0.6, 8], size: [16, 1.2, 0.15], colour: FENCE },
    { id: "fence-east-north", at: [0, 0.6, -4.4], size: [0.15, 1.2, 7.2], colour: FENCE },
    { id: "fence-east-south", at: [0, 0.6, 4.4], size: [0.15, 1.2, 7.2], colour: FENCE },
    { id: "funnel-north", at: [-1.2, 0.6, -0.75], size: [2.4, 1.2, 0.12], colour: FENCE },
    { id: "funnel-south", at: [-1.2, 0.6, 0.75], size: [2.4, 1.2, 0.12], colour: FENCE },
    // A bough over plain ground.
    { id: "yard-bough", at: [-12.6, 2.3, 4], size: [4, 0.2, 0.32], colour: WOOD, grip: "branch" },
    { id: "yard-bough-west", at: [-14.75, 1.2, 4], size: [0.25, 2.4, 0.25], colour: WOOD },
    { id: "yard-bough-east", at: [-10.45, 1.2, 4], size: [0.25, 2.4, 0.25], colour: WOOD },
    // The thorny block: its west end stands on the near bank, and its east side over the landing.
    { id: "block", at: [-8, 0.2, -3.5], size: [4, 4.4, 3], colour: STONE, grip: "ledge" },
    { id: "landing", at: [-5, -1, -4.1], size: [2, 2, 1.8], colour: GROUND },
    // The lane, and a bough along it over plain ground.
    { id: "lane-west", at: [10, -1, 0], size: [20, 2, 4.4], colour: LANE },
    { id: "lane-bough", at: [6.5, 2.3, 0], size: [3.4, 0.2, 0.3], colour: WOOD, grip: "branch" },
    { id: "lane-bough-trunk", at: [6.5, 1.5, -1.6], size: [0.4, 3, 0.4], colour: WOOD },
    { id: "lane-bough-arm", at: [6.5, 2.46, -0.8], size: [0.2, 0.2, 1.4], colour: WOOD },
    // A long bough over the hedgehog's round.
    { id: "long-bough", at: [14, 2.3, 0], size: [6.4, 0.2, 0.3], colour: WOOD, grip: "branch" },
    { id: "long-bough-trunk", at: [14, 1.5, -1.6], size: [0.4, 3, 0.4], colour: WOOD },
    { id: "long-bough-arm", at: [14, 2.46, -0.8], size: [0.2, 0.2, 1.4], colour: WOOD },
    // A wall beside the lane, over the ditch: its face is 0.35 m from the lane.
    { id: "lane-ditch-floor", at: [22.75, -1.75, 0], size: [5.5, 0.5, 4.4], colour: DITCH },
    { id: "wall", at: [22.75, 0.2, -1.275], size: [7.5, 4.4, 1.85], colour: STONE, grip: "ledge" },
    { id: "lane-east", at: [28.75, -1, 0], size: [6.5, 2, 4.4], colour: LANE },
    { id: "lane-end", at: [31.8, 1, 0], size: [0.3, 2, 4.4], colour: FENCE },
  ],
  objects: [
    sign("bough-sign", "yard", -14.6, 5.6),
    sign("block-sign", "yard", -11.2, -1),
    // Beside the lane, near enough to read from it.
    sign("lane-bough-sign", "lane", 3.6, -0.7),
    sign("hedgehog-sign", "lane", 9.8, -0.7),
    sign("ledge-sign", "lane", 18.2, -0.7),
    // Only to be seen, on top of the block.
    {
      id: "thorn-bushes",
      name: "sign",
      location: "yard",
      at: { x: -8, z: -3.5, y: 2.4 },
      boxes: [
        { at: [-1.2, 0.2, 0.3], size: [1.2, 0.4, 1.4], colour: THORNS },
        { at: [0.2, 0.3, -0.4], size: [1.3, 0.6, 1.2], colour: THORNS },
        { at: [1.3, 0.2, 0.4], size: [0.9, 0.4, 1.3], colour: THORNS },
      ],
    },
    {
      id: "finish-post",
      name: "sign",
      location: "lane",
      at: { x: 29.4, z: 0 },
      solidIn: ["rest"],
      boxes: [{ at: [0, 0.8, 0], size: [0.15, 1.6, 0.15], colour: "#d3a868" }],
    },
  ],
  movers: [
    {
      id: "hedgehog",
      name: "hedgehog",
      location: "lane",
      path: [
        { x: 12.8, z: 0 },
        { x: 15.2, z: 0 },
      ],
      speed: 0.7,
      // Its back is 0.38 m up. Under the bough her feet hang more than 0.8 m up.
      boxes: [
        { at: [0, 0.2, 0], size: [0.34, 0.36, 0.5], colour: "#6b5a48" },
        { at: [0, 0.14, 0.32], size: [0.14, 0.14, 0.16], colour: "#a08a6c" },
      ],
      restart: { "before-the-hedgehog": 0 },
      catches: { reach: 0.9, fail: "hedgehog-fail" },
    },
  ],
  interactions: [
    read("bough-sign", "sign-bough"),
    read("block-sign", "sign-block"),
    read("lane-bough-sign", "sign-lane-bough"),
    read("hedgehog-sign", "sign-hedgehog"),
    read("ledge-sign", "sign-ledge"),
    { id: "finish", target: { object: "finish-post" }, prompt: "finish", consequential: true, act: () => ({ end: "at-the-post" }) },
  ],
  hazards: [
    { id: "yard-ditch", area: { x: [-9, -4], z: [-8, 8] }, below: -0.3, fail: "ditch-fail" },
    // On top of the block: she can hang from its edge, but not pull up.
    { id: "thorns", area: { x: [-10, -6], z: [-5, -2] }, fail: "thorns-fail" },
    { id: "lane-ditch", area: { x: [20, 25.5], z: [-2.2, 2.2] }, below: -0.3, fail: "ditch-fail" },
  ],
  checkpoints: [
    { id: "yard-start", location: "yard", at: { x: -14, z: 6.6 } },
    { id: "before-the-block", location: "yard", at: { x: -11.4, z: 0.4 }, reach: { x: [-13, -9.4], z: [-1.6, 2] } },
    { id: "past-the-block", location: "yard", at: { x: -3, z: -3.6 }, reach: { x: [-5.6, -1], z: [-4.8, 4] } },
    { id: "lane-start", location: "lane", at: { x: 2, z: 0 }, reach: { x: [1, 4], z: [-2.2, 2.2] } },
    { id: "before-the-hedgehog", location: "lane", at: { x: 9.4, z: 0 }, reach: { x: [8.6, 10.6], z: [-2.2, 2.2] } },
    { id: "past-the-hedgehog", location: "lane", at: { x: 17.8, z: 0 }, reach: { x: [17.4, 18.8], z: [-2.2, 2.2] } },
    { id: "past-the-ditch", location: "lane", at: { x: 27, z: 0 }, reach: { x: [26, 28.4], z: [-2.2, 2.2] } },
  ],
  start: "yard-start",
  endings: [{ id: "at-the-post", text: "ending-post" }],
});
