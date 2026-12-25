// An invented level that shows the library's animals at play's distance, in both views. Nothing here
// comes from a tale. In the meadow, seen from above, the animals stand on open ground, and those
// that swim are in its pond. A lane then passes them all again, from the side. A cow and a wolf walk
// with Elli, so their feet can be watched, and a hare runs and a raven flies ahead of her, leaning
// into its bends, when she lingers. A bell at the lane's end ends the level.
//
// Ground: the meadow is x -14 to 2 and z -8 to 8, its pond x -12.5 to -6.5 and z 3.4 to 7.4, 1.2 m
// deep. The lane runs east from x 2, along z 0, and the animals stand behind it, at z -2.6, the
// small ones on low banks and the swimmers in a block of water.

import { defineLevel, type ActorDef, type Place, type ShapeDef } from "@vanahalv/level";

const GROUND = "#4c5a3c";
const LANE = "#5e5643";
const FENCE = "#4a3f33";
const WATER = "#3f5a66";
const BED = "#4b4a3a";
const WOOD = "#5a4632";

/** Every animal, by its name in the library, with how tall it stands here and its place in the meadow. In the lane they stand in this order. `under` is how far below the surface a swimmer's lowest point is. */
const ANIMALS: { id: string; en: string; et: string; height: number; at: [x: number, z: number]; room: number; under?: number }[] = [
  { id: "hare", en: "the hare", et: "jänes", height: 0.62, at: [-2.2, 1.8], room: 1.4 },
  { id: "owl", en: "the owl", et: "kõrvukräts", height: 0.45, at: [-4.2, 2.2], room: 1.2 },
  { id: "fox", en: "the fox", et: "rebane", height: 0.55, at: [-1.6, -2.4], room: 1.8 },
  { id: "wolf", en: "the wolf", et: "hunt", height: 1, at: [-4.6, -2.6], room: 2 },
  { id: "cow", en: "the cow", et: "lehm", height: 1.23, at: [-8, -3.6], room: 2.4 },
  { id: "sheep", en: "the sheep", et: "lammas", height: 0.75, at: [-4.4, 5], room: 1.8 },
  { id: "ox", en: "the ox", et: "härg", height: 1.2, at: [-11.4, -1.8], room: 2.4 },
  { id: "ox-horned", en: "the horned ox", et: "sarvedega härg", height: 1.35, at: [-11.6, 1], room: 2.4 },
  { id: "bear", en: "the bear", et: "karu", height: 1.26, at: [-1.2, -5.4], room: 2.2 },
  // The raven and the stork are as large as those that carry a man.
  { id: "raven", en: "the great raven", et: "suur ronk", height: 2, at: [-11.6, -5.8], room: 2.6 },
  { id: "stork", en: "the great stork", et: "suur toonekurg", height: 3.6, at: [-6.6, -6.4], room: 2.4 },
  { id: "monster-bird", en: "the monster bird", et: "koletislind", height: 2.7, at: [-3.9, -6.8], room: 2.6 },
  { id: "tit", en: "the tit", et: "tihane", height: 0.28, at: [-5.8, 1.7], room: 1 },
  { id: "dung-beetle", en: "the dung beetle", et: "sitasitikas", height: 0.2, at: [-3.2, 0.7], room: 1 },
  { id: "duck", en: "the duck", et: "part", height: 0.45, at: [-9, 5], room: 1.4, under: 0.11 },
  { id: "ruffe", en: "the ruffe", et: "kiisk", height: 0.214, at: [-10.6, 6.2], room: 1, under: 0.4 },
];

/** The water's surface, in the pond and in the lane's block of water. */
const SURFACE = { pond: -0.1, lane: 1 };

/** In the lane the small ones stand on a low bank, so that they show against the sky. */
const BANK = 0.6;
const onBank = (a: (typeof ANIMALS)[number]) => a.under === undefined && a.height < 0.7;

const stand = (a: (typeof ANIMALS)[number], where: string, at: Place): ActorDef => ({ id: `${where}-${a.id}`, name: a.id, asset: `library:animal_${a.id.replaceAll("-", "_")}`, location: at.location, at: { x: at.x, z: at.z, y: at.y }, height: a.height });

/** Where each stands along the lane, from its west end, with room for its length. */
let along = 9;
const LINE = ANIMALS.map((a) => {
  along += a.room;
  const x = along;
  along += a.room;
  return stand(a, "lane", { location: "lane", x, z: -2.6, y: a.under !== undefined ? SURFACE.lane - a.under : onBank(a) ? BANK : 0 });
});
const BANKS = ANIMALS.flatMap((a, i): ShapeDef[] => (onBank(a) ? [{ id: `bank-${a.id}`, at: [LINE[i]!.at.x, BANK / 2, -2.6], size: [a.room * 1.4, BANK, 1.4], colour: GROUND }] : []));
const EAST = Math.ceil(along + 4);
const LANE_LENGTH = EAST - 2;
const LANE_MIDDLE = (EAST + 2) / 2;
/** Where the lane's block of water begins and ends. */
const WET = LINE.filter((_, i) => ANIMALS[i]!.under !== undefined).map((a) => a.at.x);
const [WET_FROM, WET_TO] = [Math.min(...WET) - 1.2, Math.max(...WET) + 1.2];

const wall = (id: string, at: ShapeDef["at"], size: ShapeDef["size"]): ShapeDef => ({ id, at, size, colour: FENCE });

export default defineLevel({
  format: 1,
  id: "animal-meadow",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Animal meadow (invented)",
      meadow: "Meadow",
      lane: "Lane",
      bell: "the bell",
      ring: "Ring the bell",
      "ending-bell": "The bell rings over the meadow.",
      ...Object.fromEntries(ANIMALS.map((a) => [a.id, a.en])),
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Loomade aas (välja mõeldud)",
      meadow: "Aas",
      lane: "Tee",
      bell: "kell",
      ring: "Helista kella",
      "ending-bell": "Kell kõlab üle aasa.",
      ...Object.fromEntries(ANIMALS.map((a) => [a.id, a.et])),
    },
  },
  variations: [{ id: "time", scope: "playthrough", options: ["daytime", "evening", "night"], default: "daytime" }],
  locations: [
    { id: "meadow", name: "meadow", kind: "exterior", view: "iso", area: { x: [-14, 2], z: [-8, 8] } },
    { id: "lane", name: "lane", kind: "exterior", view: "side", area: { x: [2, EAST], z: [-4, 3] } },
  ],
  turns: [{ id: "onto-the-lane", from: "meadow", to: "lane", area: { x: [-2, 7], z: [-1.4, 1.4] }, begins: { x: -1, z: 0 }, settles: { x: 6, z: 0 } }],
  shapes: [
    // The ground, 2 m thick, so that it walls the pond.
    { id: "meadow-north", at: [-6, -1, -2.3], size: [16, 2, 11.4], colour: GROUND },
    { id: "meadow-south", at: [-6, -1, 7.7], size: [16, 2, 0.6], colour: GROUND },
    { id: "meadow-west", at: [-13.25, -1, 5.4], size: [1.5, 2, 4], colour: GROUND },
    { id: "meadow-east", at: [-2.25, -1, 5.4], size: [8.5, 2, 4], colour: GROUND },
    { id: "pond-bed", at: [-9.5, -1.6, 5.4], size: [6, 0.8, 4], colour: BED },
    { id: "pond", at: [-9.5, -0.65, 5.4], size: [6, 1.1, 4], colour: WATER, water: true, solid: false },
    { id: "lane-ground", at: [LANE_MIDDLE, -0.25, -0.5], size: [LANE_LENGTH, 0.5, 7], colour: LANE },
    { id: "lane-water", at: [(WET_FROM + WET_TO) / 2, SURFACE.lane / 2, -2.6], size: [WET_TO - WET_FROM, SURFACE.lane, 1.6], colour: WATER, water: true, solid: false },
    ...BANKS,
    wall("fence-west", [-14, 0.5, 0], [0.15, 1, 16]),
    wall("fence-north", [-6, 0.5, -8], [16, 1, 0.15]),
    wall("fence-south", [-6, 0.5, 8], [16, 1, 0.15]),
    wall("fence-east-north", [2, 0.5, -4.8], [0.15, 1, 6.4]),
    wall("fence-east-south", [2, 0.5, 4.8], [0.15, 1, 6.4]),
    // From where the camera begins to turn, fences lead her onto the lane, so she neither comes to it nor leaves it from the side.
    wall("lead-north", [0.5, 0.5, -1.6], [3, 1, 0.15]),
    wall("lead-south", [0.5, 0.3, 1.6], [3, 0.6, 0.15]),
    wall("lane-back", [LANE_MIDDLE, 0.2, -4], [LANE_LENGTH, 0.4, 0.15]),
    wall("lane-end", [EAST, 0.5, -0.5], [0.15, 1, 7]),
  ],
  actors: [...ANIMALS.map((a) => stand(a, "meadow", { location: "meadow", x: a.at[0], z: a.at[1], y: a.under === undefined ? 0 : SURFACE.pond - a.under })), ...LINE],
  objects: [
    {
      id: "bell",
      name: "bell",
      location: "lane",
      at: { x: EAST - 1.5, z: -0.35 },
      boxes: [
        { at: [0, 0.8, 0], size: [0.1, 1.6, 0.1], colour: WOOD },
        { at: [0.2, 1.5, 0], size: [0.5, 0.08, 0.08], colour: WOOD },
        { at: [0.35, 1.3, 0], size: [0.22, 0.26, 0.22], colour: "#b08d4a" },
      ],
    },
  ],
  companions: [
    { id: "walking-wolf", name: "wolf", asset: "library:animal_wolf", height: 1 },
    { id: "walking-cow", name: "cow", asset: "library:animal_cow", height: 1.23 },
  ],
  interactions: [{ id: "ring-bell", target: { object: "bell" }, prompt: "ring", consequential: true, act: () => ({ solve: "to-the-end", end: "bell-rung" }) }],
  encounters: [{ id: "to-the-end", area: { x: [7, EAST], z: [-4, 3] } }],
  checkpoints: [{ id: "meadow-start", location: "meadow", at: { x: -7, z: 0 } }],
  start: "meadow-start",
  endings: [{ id: "bell-rung", text: "ending-bell" }],
  guidance: {
    // Sooner than in a level that is played, since the guides are here to be looked at.
    timing: { stir: 4, guide: 8, repeat: 20 },
    guides: [
      { id: "running-hare", asset: "library:animal_hare", height: 0.62, path: [{ x: -8, z: -1.6 }, { x: -3, z: -1 }, { x: 1, z: 0.6 }], stops: [1], leave: [{ x: 6, z: -0.4 }], speed: 4 },
      // Larger than life, so that its lean into each bend shows.
      { id: "flying-raven", asset: "library:animal_raven", height: 1, flies: true, path: [{ x: -11.5, z: 6, y: 2.4 }, { x: -4.6, z: 6, y: 2.8 }, { x: -4.6, z: -1.4, y: 2.8 }, { x: 1, z: 0, y: 2 }], leave: [{ x: -1, z: -7, y: 5 }], speed: 4.5 },
    ],
    steps: [{ id: "to-the-bell", objective: "to-the-end", target: { object: "bell" }, clue: ["lane-ground"], stir: { location: "meadow", at: { x: -5, z: 0.6 }, drift: [{ x: 0, z: 0 }], colour: "#c9a545" }, guides: ["running-hare", "flying-raven"] }],
  },
});
