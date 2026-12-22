// An invented level for continuous locations, camera turns and story light. Nothing here comes from
// a tale. Elli opens a sluice in a yard, seen from above, walks under a great alder through a turn
// of the camera onto a lane in a side view, and finds the water risen in the race that crosses it,
// with the sunk log floated up into a bridge. Beyond, a turn brings her into a hedged meadow where an
// elk walks its rounds; she hides in an open shed while it passes, and goes out through the gate.
//
// Ground: the yard is x -16 to 2 and z -8 to 8. The first turn begins under the alder at x -1 and
// settles at the milestone at x 6, on the lane, which runs along z = 0 from x 2 to 31, with the race
// at x 14 to 19. The second turn begins at the stile at x 28 and settles between the meadow's posts
// at x 32.5. The meadow is x 31 to 48 and z -8 to 2, its path between hedges z -2.5 to 1.6, and the
// shed x 37.5 to 41.5 and z -6.5 to -2.5, open to the path. The gate is at x 47.
//
// The light follows the player's own time of day where it is one of the options. Opening the sluice
// takes the day on to the next time of day, a story event; the alder's shade dims it, a landmark.

import { defineLevel } from "@vanahalv/level";

const GROUND = "#4f5140";
const LANE = "#5e5643";
const FENCE = "#4a3f33";
const HEDGE = "#40512f";
const WOOD = "#7a6247";
const WALL = "#6d5f4c";
const WATER_LOW = "#26343a";
const WATER_HIGH = "#3f5a66";
const STONE = "#8d8a7f";

export default defineLevel({
  format: 1,
  id: "sluice-crossing",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Sluice crossing (invented)",
      yard: "Mill yard",
      lane: "Race lane",
      meadow: "Meadow",
      shed: "Open shed",
      sluice: "the sluice",
      "open-sluice": "Open the sluice",
      "water-rises": "The water runs into the race, and the day moves on.",
      basket: "the basket",
      "race-fail": "The race is too deep. Elli scrambles back to the bank.",
      elk: "the elk",
      "elk-caught": "The elk sees Elli and turns her back.",
      gate: "the gate",
      "go-through": "Go through the gate",
      "ending-gate": "Elli is through the gate. The sluice crossing is done.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Lüüsi ületus (välja mõeldud)",
      yard: "Veski õu",
      lane: "Kraavirada",
      meadow: "Aas",
      shed: "Lahtine kuur",
      sluice: "lüüs",
      "open-sluice": "Ava lüüs",
      "water-rises": "Vesi voolab kraavi ja päev läheb edasi.",
      basket: "korv",
      "race-fail": "Kraav on liiga sügav. Elli ronib kaldale tagasi.",
      elk: "põder",
      "elk-caught": "Põder näeb Ellit ja ajab ta tagasi.",
      gate: "värav",
      "go-through": "Mine väravast läbi",
      "ending-gate": "Elli on väravast läbi. Lüüsi ületus on tehtud.",
    },
  },
  variations: [{ id: "time", scope: "playthrough", options: ["sunrise", "daytime", "sunset", "evening"], default: "daytime", localTime: true }],
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", area: { x: [-16, 2], z: [-8, 8] } },
    { id: "lane", name: "lane", kind: "exterior", view: "side", lane: 0, area: { x: [2, 31], z: [-2, 2] } },
    { id: "meadow", name: "meadow", kind: "exterior", view: "iso", area: { x: [31, 48], z: [-8, 2] } },
    // An interior brings the camera a little closer, at the same angle and field of view.
    { id: "shed", name: "shed", kind: "interior", view: "iso", distance: 0.8, area: { x: [37.5, 41.5], z: [-6.5, -2.5] } },
  ],
  turns: [
    // From the yard under the great alder onto the lane, settling at the milestone.
    { id: "onto-the-lane", from: "yard", to: "lane", area: { x: [-2, 7], z: [-3, 3] }, begins: { x: -1, z: 0 }, settles: { x: 6, z: 0 } },
    // From the lane at the stile into the meadow, settling between its posts.
    { id: "into-the-meadow", from: "lane", to: "meadow", area: { x: [27, 33], z: [-2, 1.6] }, begins: { x: 28, z: 0 }, settles: { x: 32.5, z: 0 } },
    // Across the shed's sill: the same view, coming a little closer.
    { id: "into-the-shed", from: "meadow", to: "shed", area: { x: [38.5, 40.5], z: [-3.8, -2.4] }, begins: { x: 39.5, z: -2.4 }, settles: { x: 39.5, z: -3.8 } },
  ],
  lights: [
    // A landmark: the alder's shade, which walking out from under it undoes.
    { id: "alder-shade", area: { x: [-1.5, 3], z: [-3, 3] }, dim: 0.35 },
    // A story event: once the sluice is open, the next time of day, until a restore from before it.
    { id: "water-turned", later: 1, active: (ctx) => ctx.solved("race") },
  ],
  shapes: [
    // The yard, fenced, open to the east where the funnel leads onto the lane.
    { id: "yard-ground", at: [-6, -0.25, 0], size: [20, 0.5, 16], colour: GROUND },
    { id: "yard-west", at: [-16, 0.5, 0], size: [0.15, 1, 16], colour: FENCE },
    { id: "yard-north", at: [-7, 0.5, -8], size: [18, 1, 0.15], colour: FENCE },
    { id: "yard-south", at: [-7, 0.5, 8], size: [18, 1, 0.15], colour: FENCE },
    { id: "yard-east-north", at: [0, 0.5, -5.5], size: [0.15, 1, 5], colour: FENCE },
    { id: "yard-east-south", at: [0, 0.5, 5.5], size: [0.15, 1, 5], colour: FENCE },
    // The funnel narrows onto the lane through the turn, low where it stands in front in the side view.
    // Each step of the funnel stands outside the band that leads Elli onto the lane, so no fence's
    // end stands in her way: the band is within 1.4 m of the lane by x 2.7.
    { id: "funnel-north-1", at: [1.5, 0.5, -3], size: [3, 1, 0.12], colour: FENCE },
    { id: "funnel-south-1", at: [1.5, 0.5, 3], size: [3, 1, 0.12], colour: FENCE },
    { id: "funnel-north-2", at: [3.75, 0.5, -1.9], size: [1.5, 1, 0.12], colour: FENCE },
    { id: "funnel-south-2", at: [3.75, 0.3, 1.9], size: [1.5, 0.6, 0.12], colour: FENCE },
    { id: "funnel-north-3", at: [5.75, 0.5, -1.1], size: [2.5, 1, 0.12], colour: FENCE },
    { id: "funnel-south-3", at: [5.75, 0.2, 1.1], size: [2.5, 0.4, 0.12], colour: FENCE },
    // Landmarks of the first turn: the great alder where it begins, and the milestone where it settles.
    // The alder stands on the turn's far side, so from the yard it never stands between the camera
    // and the way on. Its crown can hide Elli as she walks under it, and then her glow shows her.
    { id: "alder-trunk", at: [0.8, 1.4, -3.9], size: [0.6, 2.8, 0.6], colour: "#5a4634" },
    { id: "alder-crown", at: [0.8, 3.3, -3.6], size: [2.8, 1, 3], colour: "#3c4d2c" },
    { id: "milestone", at: [6, 0.6, -1.5], size: [0.4, 1.2, 0.3], colour: STONE },
    // The lane, with the race across it.
    { id: "lane-west", at: [9, -1.25, 0], size: [10, 2.5, 4], colour: LANE },
    { id: "race-floor", at: [16.5, -2.75, 0], size: [5, 0.5, 4], colour: "#262b24" },
    { id: "lane-east", at: [25, -1.25, 0], size: [12, 2.5, 4], colour: LANE },
    { id: "lane-backing", at: [19, 0.4, -2.2], size: [24, 0.8, 0.3], colour: HEDGE },
    // The stile where the second turn begins, and the meadow's posts where it settles.
    { id: "stile", at: [28, 0.45, -1.5], size: [0.2, 0.9, 0.6], colour: WOOD },
    { id: "meadow-post-north", at: [32.5, 0.8, -2.2], size: [0.3, 1.6, 0.3], colour: WOOD },
    { id: "meadow-post-south", at: [32.5, 0.8, 1.9], size: [0.3, 1.6, 0.3], colour: WOOD },
    // The meadow and its path between hedges.
    // The path's south hedge is low, so it hides little of the path and the elk from the camera.
    { id: "meadow-ground", at: [39.5, -0.25, -3], size: [17, 0.5, 10], colour: GROUND },
    { id: "hedge-south", at: [39.5, 0.4, 1.8], size: [17, 0.8, 0.4], colour: HEDGE },
    { id: "hedge-north-west", at: [34.25, 0.6, -2.7], size: [6.5, 1.2, 0.4], colour: HEDGE },
    { id: "hedge-north-east", at: [44.75, 0.6, -2.7], size: [6.5, 1.2, 0.4], colour: HEDGE },
    { id: "meadow-east", at: [48, 0.6, -0.45], size: [0.3, 1.2, 4.1], colour: FENCE },
    // The open shed, whose roof and camera-facing walls hide while Elli is inside.
    { id: "shed-back", at: [39.5, 1.2, -6.5], size: [4.2, 2.4, 0.2], colour: WALL },
    { id: "shed-west", at: [37.5, 1.2, -4.5], size: [0.2, 2.4, 4], colour: WALL },
    { id: "shed-east", at: [41.5, 1.2, -4.5], size: [0.2, 2.4, 4], colour: WALL, hiddenFrom: ["shed"] },
    { id: "shed-front-west", at: [38, 1.2, -2.5], size: [1, 2.4, 0.2], colour: WALL, hiddenFrom: ["shed"] },
    { id: "shed-front-east", at: [41, 1.2, -2.5], size: [1, 2.4, 0.2], colour: WALL, hiddenFrom: ["shed"] },
    { id: "shed-roof", at: [39.5, 2.5, -4.5], size: [4.4, 0.2, 4.4], colour: "#5b4a3a", hiddenFrom: ["shed"] },
  ],
  objects: [
    {
      id: "sluice",
      name: "sluice",
      location: "yard",
      at: { x: -6, z: -6.6 },
      state: "closed",
      boxes: [
        { at: [-0.7, 0.7, 0], size: [0.2, 1.4, 0.2], colour: WOOD },
        { at: [0.7, 0.7, 0], size: [0.2, 1.4, 0.2], colour: WOOD },
        { at: [0, 1.45, 0], size: [1.6, 0.15, 0.2], colour: WOOD },
        { at: [0, 0.85, 0.15], size: [0.35, 0.35, 0.1], colour: "#b04a32" },
      ],
    },
    // The sluice's board, down while it is closed and up once it is open: the change seen from above.
    { id: "sluice-board", name: "sluice", location: "yard", at: { x: -6, z: -6.6 }, state: "closed", boxes: [{ at: [0, 0.35, 0], size: [1.2, 0.7, 0.08], colour: "#5a4634" }] },
    // The race's water, low and high, seen from above along the yard and from the side at the lane.
    {
      id: "race-low",
      name: "sluice",
      location: "lane",
      at: { x: 16.5, z: 0 },
      state: "low",
      hiddenIn: ["high"],
      boxes: [
        { at: [-17.5, 0.02, -6.6], size: [10, 0.03, 0.9], colour: WATER_LOW },
        { at: [0, -2.4, 0], size: [5, 0.2, 4], colour: WATER_LOW },
      ],
    },
    {
      id: "race-high",
      name: "sluice",
      location: "lane",
      at: { x: 16.5, z: 0 },
      state: "low",
      hiddenIn: ["low"],
      boxes: [
        { at: [-17.5, 0.04, -6.6], size: [10, 0.05, 0.9], colour: WATER_HIGH },
        { at: [0, -1.35, 0], size: [5, 2, 4], colour: WATER_HIGH },
      ],
    },
    // The log: sunk on the race's floor, and floated up into a bridge once the water is high.
    { id: "log", name: "sluice", location: "lane", at: { x: 16.5, z: 0, y: -2.3 }, state: "sunk", solidIn: ["afloat"], boxes: [{ at: [0, 0, 0], size: [5.6, 0.4, 0.9], colour: WOOD }] },
    { id: "basket", name: "basket", location: "yard", at: { x: -9, z: 3 }, carry: true, boxes: [{ at: [0, 0.18, 0], size: [0.45, 0.36, 0.35], colour: "#9a7b4f" }] },
  ],
  interactions: [
    {
      id: "open-sluice",
      target: { object: "sluice" },
      prompt: "open-sluice",
      offered: (ctx) => ctx.world.objects.sluice?.state === "closed",
      act: () => ({
        say: "water-rises",
        objects: {
          sluice: { state: "open" },
          "sluice-board": { state: "open", place: { location: "yard", x: -6, z: -6.6, y: 0.9 } },
          "race-low": { state: "high" },
          "race-high": { state: "high" },
          log: { state: "afloat", place: { location: "lane", x: 16.5, z: 0, y: -0.2 } },
        },
        solve: "race",
        checkpoint: "by-the-sluice",
      }),
    },
    { id: "go-through", target: { place: { location: "meadow", x: 47, z: -0.45 } }, prompt: "go-through", consequential: true, act: () => ({ solve: "past-the-elk", end: "through-the-gate" }) },
  ],
  hazards: [{ id: "deep-race", area: { x: [14, 19], z: [-2, 2] }, below: -1, fail: "race-fail" }],
  encounters: [
    { id: "race", area: { x: [12.5, 20.5], z: [-2, 2] } },
    { id: "past-the-elk", area: { x: [33.5, 48], z: [-8, 2] } },
  ],
  movers: [
    {
      id: "elk",
      name: "elk",
      location: "meadow",
      path: [
        { x: 35.5, z: -0.45 },
        { x: 46, z: -0.45 },
      ],
      speed: 1.2,
      // A large creature, its long axis along its way.
      boxes: [
        { at: [0, 1.35, 0], size: [1, 1.1, 2.6], colour: "#4a3b2c" },
        { at: [-0.3, 0.45, 0.9], size: [0.2, 0.9, 0.2], colour: "#3b2f24" },
        { at: [0.3, 0.45, 0.9], size: [0.2, 0.9, 0.2], colour: "#3b2f24" },
        { at: [-0.3, 0.45, -0.9], size: [0.2, 0.9, 0.2], colour: "#3b2f24" },
        { at: [0.3, 0.45, -0.9], size: [0.2, 0.9, 0.2], colour: "#3b2f24" },
        { at: [0, 2.1, 1.5], size: [0.5, 0.9, 0.7], colour: "#4a3b2c" },
        { at: [0, 2.75, 1.6], size: [1.6, 0.12, 0.3], colour: "#a89a7c" },
      ],
      // It catches her on the path, but not in the shed, where she hides.
      catches: { reach: 2.2, fail: "elk-caught", active: (ctx) => ctx.at?.location !== "shed" },
    },
  ],
  checkpoints: [
    { id: "start", location: "yard", at: { x: -12, z: 2 } },
    { id: "by-the-sluice", location: "yard", at: { x: -6, z: -5 } },
    { id: "by-the-race", location: "lane", at: { x: 11, z: 0 }, reach: { x: [10.5, 12], z: [-2, 2] } },
    { id: "far-bank", location: "lane", at: { x: 21.5, z: 0 }, reach: { x: [21, 22.5], z: [-2, 2] } },
    { id: "by-the-meadow", location: "lane", at: { x: 26, z: 0 }, reach: { x: [25.5, 26.5], z: [-2, 2] } },
  ],
  start: "start",
  endings: [{ id: "through-the-gate", text: "ending-gate" }],
});
