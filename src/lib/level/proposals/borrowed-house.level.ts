// An invented level for the proposal of buildings in levels (../README.md, Buildings in levels).
// Nothing here comes from a tale. The catalogue's farmhouse stands twice: once as it is, in a yard
// seen from above, with a door Elli opens, and once changed by this level, turned across a lane seen
// from the side, so that she walks in at its front and out at a back doorway it doesn't have. Beside
// the first, rough boxes hold the place of a net shed that isn't built yet.
//
// The farmhouse's inside is a bare stand-in (../../walkIn/farmhouse.ts). It is a heritage building
// pending review: never for villains.
//
// Ground: the yard is x -13 to 10 and z -11 to 7. The farmhouse is x -8.9 to 0.9 and z -8 to -2, its
// gallery towards the camera and its door at x -6.1 at the gallery's back. The net shed is x 4.5 to 8
// and z -8.5 to -6. The lane runs along z = 0 from x 10 to 34, through the second house, x 19 to 25,
// its door at x 20.6 and its back doorway at x 24.9.

import { defineLevel, placeBuilding, ramp, without, type ShapeDef } from "@vanahalv/level";

const GROUND = "#4f5140";
const LANE = "#5e5643";
const FENCE = "#4a3f33";
const ROUGH = "#7a7364";
const WOOD = "#5a4632";

// 1. As it is: a spot, a turn, the location around it, the room it is used for and its door.
const farmhouse = placeBuilding("heritage_farmhouse", {
  id: "farmhouse",
  at: { x: -4, z: -5 },
  outside: "yard",
  rooms: { room: { id: "farmhouse-room", name: "farmhouse", view: "iso", distance: 0.75 } },
  doors: { entrance: { id: "farmhouse-door", name: "farmhouse-door" } },
});

// 2. Changed: turned to face the lane, its doorway left open. The parapet stands across the lane and
// the step beside it, so both are left out, and a plank ramp is this level's own. Its back wall is
// swapped for a rough one with a doorway, where the lane goes on.
const laneHouse = placeBuilding("heritage_farmhouse", {
  id: "lane-house",
  at: { x: 22, z: 2.22 },
  yaw: 270,
  outside: "lane",
  rooms: { room: { id: "lane-room", name: "lane-house", view: "side", distance: 0.8 } },
});
const FLOOR = 0.45;
const BACK = 24.9;
const backWall = (id: string, y: readonly [number, number], z: readonly [number, number]): ShapeDef => ({
  id: `lane-house-${id}`,
  at: [BACK, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
  size: [0.24, y[1] - y[0], z[1] - z[0]],
  colour: ROUGH,
  of: { building: "lane-house" },
});
const changed: ShapeDef[] = [
  ...without(laneHouse.shapes, "parapet", "step", "wall-back"),
  { id: "lane-house-plank", ...ramp("x", [-0.5, 0.5], { at: 17.7, y: 0 }, { at: 18.94, y: FLOOR }), colour: WOOD, of: { building: "lane-house" } },
  backWall("back-far", [0.4, 2.79], [-2.7, -0.5]),
  backWall("back-near", [0.4, 2.79], [0.5, 7.1]),
  backWall("back-lintel", [2.1, 2.79], [-0.5, 0.5]),
  backWall("back-sill", [0.4, FLOOR], [-0.5, 0.5]),
  { id: "lane-house-back-plank", ...ramp("x", [-0.5, 0.5], { at: 26.3, y: 0 }, { at: 25.02, y: FLOOR }), colour: WOOD, of: { building: "lane-house" } },
];

export default defineLevel({
  format: 1,
  id: "borrowed-house",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Borrowed house (invented)",
      yard: "Yard",
      farmhouse: "Farmhouse",
      lane: "Lane",
      "lane-house": "House on the lane",
      "farmhouse-door": "the farmhouse door",
      "open-door": "Open the door",
      table: "the table",
      lantern: "the lantern",
      bell: "the bell",
      "ring-bell": "Ring the bell",
      "ending-bell": "The bell rings at the end of the lane. The borrowed house is done.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Laenatud maja (välja mõeldud)",
      yard: "Õu",
      farmhouse: "Talumaja",
      lane: "Rada",
      "lane-house": "Maja raja peal",
      "farmhouse-door": "talumaja uks",
      "open-door": "Ava uks",
      table: "laud",
      lantern: "latern",
      bell: "kell",
      "ring-bell": "Helista kella",
      "ending-bell": "Kell heliseb raja lõpus. Laenatud maja on läbitud.",
    },
  },
  variations: [{ id: "time", scope: "playthrough", options: ["daytime", "evening", "night"], default: "daytime" }],
  buildings: [
    ...farmhouse.buildings,
    // The doorway this level cut in the lane house's back wall is checked like the building's own.
    ...laneHouse.buildings.map((b) => ({ ...b, doorways: [...b.doorways!, { room: "lane-room", at: { x: BACK, z: 0, y: FLOOR }, out: "+x" as const }] })),
    // 3. Not built yet: rough boxes hold its place, and the note says what it is.
    {
      id: "net-shed",
      proposed: "an open-sided shed for drying nets, on posts, which the yard of someone who fishes would have. No building in the catalogue is one.",
      at: { x: 6.25, z: -7.25 },
      area: { x: [4.5, 8], z: [-8.5, -6] },
    },
  ],
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", area: { x: [-13, 10], z: [-11, 7] } },
    { id: "lane", name: "lane", kind: "exterior", view: "side", area: { x: [10, 34], z: [-6, 9] } },
    ...farmhouse.locations,
    ...laneHouse.locations,
  ],
  turns: [
    ...farmhouse.turns,
    ...laneHouse.turns,
    { id: "back-sill", from: "lane", to: "lane-room", area: { x: [23.9, 25.1], z: [-0.6, 0.6] }, begins: { x: 25.1, z: 0 }, settles: { x: 23.95, z: 0 } },
  ],
  sources: [
    ...farmhouse.sources,
    ...laneHouse.sources,
    // The level's own light in the lane house, lit at every hour.
    { id: "lantern-light", object: "lantern", colour: "#ffb766", strength: 5, reach: 6 },
  ],
  shapes: [
    { id: "yard-ground", at: [-1.5, -0.25, -2], size: [23, 0.5, 18], colour: GROUND },
    { id: "lane-ground", at: [22, -0.25, 1.5], size: [24, 0.5, 15], colour: LANE },
    { id: "fence-west", at: [-13, 0.5, -2], size: [0.15, 1, 18], colour: FENCE },
    { id: "fence-north", at: [-1.5, 0.5, -11], size: [23, 1, 0.15], colour: FENCE },
    { id: "fence-south", at: [-1.5, 0.5, 7], size: [23, 1, 0.15], colour: FENCE },
    { id: "fence-east-north", at: [10, 0.5, -5.9], size: [0.15, 1, 10.2], colour: FENCE },
    { id: "fence-east-south", at: [10, 0.5, 3.9], size: [0.15, 1, 6.2], colour: FENCE },
    { id: "lane-end", at: [33.8, 1, 1.5], size: [0.3, 2, 15], colour: FENCE },
    { id: "bell-post", at: [32, 0.8, -0.5], size: [0.12, 1.6, 0.12], colour: WOOD },

    ...farmhouse.shapes,
    ...changed,

    // The net shed's place.
    { id: "net-shed-body", at: [6.25, 1, -7.25], size: [3.5, 2, 2.5], colour: ROUGH, of: { building: "net-shed" } },
    { id: "net-shed-roof", at: [6.25, 2.1, -7.25], size: [4, 0.2, 3], colour: WOOD, of: { building: "net-shed" } },
  ],
  objects: [
    ...farmhouse.objects,
    // A level furnishes a building with its own things, as any room.
    {
      id: "table",
      name: "table",
      location: "farmhouse-room",
      at: { x: -2, z: -6.2, y: FLOOR },
      solidIn: ["rest"],
      boxes: [
        { at: [0, 0.6, 0], size: [1.3, 0.08, 0.7], colour: WOOD },
        { at: [-0.5, 0.28, 0], size: [0.1, 0.56, 0.5], colour: WOOD },
        { at: [0.5, 0.28, 0], size: [0.1, 0.56, 0.5], colour: WOOD },
      ],
    },
    { id: "lantern", name: "lantern", location: "lane-room", at: { x: 22.8, z: -1.6, y: 1.9 }, boxes: [{ at: [0, 0, 0], size: [0.18, 0.26, 0.18], colour: "#3b3026", glow: "#ffcf86", glowsWith: "lantern-light" }] },
    { id: "bell", name: "bell", location: "lane", at: { x: 32, z: -0.36, y: 1.1 }, boxes: [{ at: [0, 0.15, 0], size: [0.2, 0.24, 0.2], colour: "#b08d4a" }] },
  ],
  interactions: [
    { id: "open-farmhouse-door", target: { object: "farmhouse-door" }, prompt: "open-door", offered: (ctx) => ctx.world.objects["farmhouse-door"]?.state === "shut", act: () => ({ objects: { "farmhouse-door": farmhouse.opened["farmhouse-door"]! } }) },
    { id: "ring-bell", target: { object: "bell" }, prompt: "ring-bell", consequential: true, act: () => ({ end: "bell-rung" }) },
  ],
  checkpoints: [
    { id: "yard-start", location: "yard", at: { x: -4, z: 1.5 } },
    { id: "in-the-farmhouse", location: "farmhouse-room", at: { x: -4.2, z: -5.6, y: FLOOR }, reach: { x: [-5, -3.6], z: [-6.6, -4.8] } },
    { id: "on-the-lane", location: "lane", at: { x: 13, z: 0 }, reach: { x: [12.5, 14], z: [-2, 2] } },
  ],
  start: "yard-start",
  endings: [{ id: "bell-rung", text: "ending-bell" }],
});
