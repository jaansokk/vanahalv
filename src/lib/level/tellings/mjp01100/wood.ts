// The berry wood, at sunset and again at night. The boy goes ahead from one patch of berries to the
// next, and so to the lake. Nothing here has to be solved. On the way back the gate stands a few steps
// from where they set out: at sunset an unseen boundary and the trees keep it from them.

import { bound, flat, placeBook, placeMade, type ArrivalDef, type InteractionDef, type ObjectDef, type Scene, type ShapeDef } from "@vanahalv/level";
import { SEAM, WIDE } from "./way";

const PLACE = "wood";
const EAST = 66;
export const START = { x: 53, z: 0 } as const;
const STUMP = { x: 51.6, z: -2.4 } as const;

/** The patches, each in sight of the last. The boy waits by each until Elli comes near. */
export const PATCHES = [
  { id: "berries-first", x: 49.6, z: 2.6 },
  { id: "berries-second", x: 42.4, z: -2.6 },
  { id: "berries-third", x: 34.6, z: 2.8 },
] as const;
/** Where he stops at the water's edge, looking at the ducks. */
export const BY_THE_WATER = { x: 26.9, z: 1.7 } as const;

/** Rough: a low green mat with berries on it, blue-black and red. */
const patch = ({ id, x, z }: { id: string; x: number; z: number }, i: number): ObjectDef => ({
  id,
  name: "berries",
  location: PLACE,
  at: { x, z },
  yaw: i * 40,
  boxes: [
    { at: [0, 0.07, 0], size: [1.7, 0.14, 1.1], colour: "#3f5a35" },
    { at: [0.5, 0.1, 0.5], size: [0.9, 0.2, 0.6], colour: "#4a6a3c" },
    ...Array.from({ length: 16 }, (_, n) => ({
      at: [((n * 37) % 16) / 10 - 0.75, 0.17 + (n % 3) * 0.03, ((n * 23) % 11) / 10 - 0.45] as const,
      size: [0.07, 0.07, 0.07] as const,
      colour: n % 2 ? "#a3202a" : "#232a55",
    })),
  ],
  solidIn: [],
});

/** Picking changes nothing: a handful goes into the basket, or into her mouth. */
export const picks = (id: string): InteractionDef => ({
  id: `pick-${id}`,
  target: { object: id },
  prompt: "pick",
  reach: 1.6,
  act: ({ world }) => ({ facts: { picked: (world.facts.picked as number) + 1 } }),
});

const book = placeBook({ id: "wood-book", name: "book", location: PLACE, at: { ...STUMP, y: 0.4 }, yaw: 60, passages: ["berry-picking"] });

/** The boy goes on to `to` as Elli comes near where he is. Once she has run past him he hurries after her, so that she needn't wait at the water. */
const goesOn = (id: string, before: number, to: { x: number; z: number }): ArrivalDef => ({
  id,
  area: { x: [SEAM.bank, before], z: [-WIDE, WIDE] },
  active: (ctx) => !ctx.solved("ducks-called"),
  act: (ctx) => ({ companions: { boy: (ctx.companion("boy")?.x ?? 0) > before + 1 ? { doing: "following" } : { doing: "waiting", place: { location: PLACE, ...to } } } }),
});

/** The gate at home, beside the way they come, the house behind it, and where its people come out to meet them. */
const GATE = { x: SEAM.gate - 2.4, z: -3 } as const;
const HOME = { x: 62.4, z: -7 } as const;
const MEET = { boy: { x: 57.8, z: 1 }, mother: { x: 57.9, z: -1 }, father: { x: 59, z: -1.3 } } as const;

/** Only on the far side of where they walk: the picture is taken from +x and +z, and a tree there would stand before Elli. */
const TREES: readonly (readonly [x: number, z: number, of: "pine" | "spruce", size: number])[] = [
  [53.6, -6.6, "spruce", 1], [51.4, -8.2, "spruce", 1.05], [48.2, -6.4, "pine", 1.1], [44.8, -7.8, "spruce", 1.1], [42.6, -6.2, "pine", 0.9], [38.6, -5.6, "pine", 1],
  [36.2, -8.6, "spruce", 1], [33.4, -5.4, "spruce", 0.8], [31, -6.6, "pine", 0.95], [55.4, -9.2, "spruce", 1],
];
const trunk = (kind: "pine" | "spruce") => TREES.flatMap(([x, z, of], i): ShapeDef[] => (of === kind ? [{ id: `wood-tree-${i}`, at: [x, 1.4, z], size: [0.34, 2.8, 0.34], colour: "#5d4a3a" }] : []));
const ids = (shapes: readonly ShapeDef[]) => shapes.map((s) => s.id);
const LOGS: readonly ShapeDef[] = [
  { id: "wood-log-1", at: [46, 0.2, 2.9], size: [2.6, 0.4, 0.4], colour: "#5a6440" },
  { id: "wood-log-3", at: [35.6, 0.2, 7.6], size: [3.2, 0.4, 0.4], colour: "#5a6440" },
  { id: "wood-log-2", at: [37.4, 0.22, -2.2], size: [0.44, 0.44, 3], colour: "#5a6440" },
];
const STONES: readonly ShapeDef[] = [
  { id: "wood-stone-1", at: [47.4, 0.3, -3.8], size: [1, 0.6, 0.8], colour: "#6c7064" },
  { id: "wood-stone-2", at: [30.6, 0.35, 5.2], size: [1.2, 0.7, 1], colour: "#6c7064" },
  { id: "wood-stone-3", at: [39.4, 0.25, 4], size: [0.8, 0.5, 0.7], colour: "#6c7064" },
  { id: "wood-stone-4", at: [52.8, 0.4, 7.4], size: [1.3, 0.8, 1.1], colour: "#6c7064" },
  { id: "wood-stone-5", at: [43.6, 0.25, 8.2], size: [0.9, 0.5, 0.8], colour: "#6c7064" },
];
const BOUNDS = [
  bound("wood-north", [SEAM.middle, EAST], [-WIDE - 0.2, -WIDE], [-2, 4]),
  bound("wood-south", [SEAM.middle, EAST], [WIDE, WIDE + 0.2], [-2, 4]),
  bound("wood-east", [EAST, EAST + 0.2], [-WIDE, WIDE]),
];

const gate = placeMade("farm-gate", { id: "gate", name: "gate", location: PLACE, at: GATE, state: "hidden-by-trees", hiddenIn: ["hidden-by-trees"], solidIn: [] });

export const woodScene: Scene = {
  text: {
    wood: ["Berry wood", "Marjamets"],
    berries: ["berries", "marjad"],
    book: ["a book", "raamat"],
    gate: ["the gate", "värav"],
    home: ["home", "kodu"],
    pick: ["Pick berries", "Korja marju"],
    "ending-home": ["Home was as near as that.", "Nii lähedal oligi kodu."],
  },
  facts: { picked: 0 },
  locations: [{ id: PLACE, name: "wood", kind: "exterior", view: "iso", area: { x: [SEAM.middle, EAST], z: [-WIDE, WIDE] } }],
  shapes: [
    flat("wood-ground", [SEAM.bank, EAST], [-WIDE, WIDE]),
    { id: "wood-stump", at: [STUMP.x, 0.2, STUMP.z], size: [0.62, 0.4, 0.62], colour: "#6a5a46" },
    ...trunk("pine"),
    ...trunk("spruce"),
    ...LOGS,
    ...STONES,
    ...BOUNDS,
  ],
  objects: [
    book.object,
    ...PATCHES.map(patch),
    gate.object,
    // Rough: a dark house by the gate, its lit window and open door towards the way they come, which nobody could have seen at sunset.
    {
      id: "home-house",
      name: "home",
      location: PLACE,
      at: HOME,
      state: "hidden-by-trees",
      hiddenIn: ["hidden-by-trees"],
      boxes: [
        { at: [0, 1.1, 0], size: [5.4, 2.2, 2.6], colour: "#5a4c40" },
        { at: [0, 2.7, 0], size: [6, 1, 3.2], colour: "#4a4036" },
        { at: [-1.5, 1.25, 1.32], size: [0.9, 0.75, 0.04], colour: "#e8b765", glow: "#ffc56a" },
        { at: [0.9, 0.95, 1.32], size: [0.95, 1.8, 0.04], colour: "#c98f42", glow: "#e0963c" },
      ],
      solidIn: ["lit"],
    },
    // Nobody sees it: it holds them short of the gate until they have been over the lake.
    { id: "short-of-home", name: "gate", location: PLACE, at: { x: SEAM.hold, z: 0 }, state: "shut", undrawn: true, boxes: [{ at: [0, 2, 0], size: [0.2, 4, 2 * WIDE] }], solidIn: ["shut"] },
  ],
  books: [book.book],
  sources: [{ id: "home-light", object: "home-house", at: { x: HOME.x - 1.8, z: HOME.z + 3.2, y: 1.5 }, colour: "#ffc27a", strength: 20, reach: 10, states: { "hidden-by-trees": 0, lit: 1 } }],
  interactions: PATCHES.map((p) => picks(p.id)),
  arrivals: [
    goesOn("on-to-the-second", 50.4, { x: PATCHES[1].x + 0.6, z: PATCHES[1].z + 1.3 }),
    goesOn("on-to-the-third", 44.4, { x: PATCHES[2].x + 0.5, z: PATCHES[2].z - 1.3 }),
    goesOn("on-to-the-water", 36.6, BY_THE_WATER),
    {
      id: "at-the-gate",
      area: { x: [SEAM.gate - 2.8, EAST], z: [-WIDE, WIDE] },
      active: (ctx) => ctx.solved("home-over-the-lake") && (ctx.companion("boy")?.x ?? 0) > SEAM.gate - 7,
      act: () => ({ stage: "at-home", end: "home", companions: { boy: { doing: "waiting", place: { location: PLACE, ...MEET.boy } }, mother: { doing: "waiting", place: { location: PLACE, ...MEET.mother } }, father: { doing: "waiting", place: { location: PLACE, ...MEET.father } } } }),
    },
  ],
  moments: [
    {
      id: "at-home",
      beats: [
        { seconds: 1.6, waits: 3, enter: { mother: { x: GATE.x - 0.3, z: GATE.z - 0.9 }, father: { x: GATE.x + 0.4, z: GATE.z - 1.6 } }, walk: { mother: MEET.mother, father: MEET.father, boy: MEET.boy }, elli: { face: { ...MEET.mother, y: 1 } } },
        { seconds: 5.5, quote: "they-became-rich", face: { mother: MEET.boy, father: MEET.boy, boy: MEET.mother }, elli: { face: { ...MEET.mother, y: 1 } } },
      ],
    },
  ],
  endings: [{ id: "home", text: "ending-home" }],
  land: {
    ground: [{ shapes: ["wood-ground"], of: "forest" }],
    bounds: ids(BOUNDS),
    standing: [
      { shapes: ids(trunk("pine")), of: "pine" },
      { shapes: ids(trunk("spruce")), of: "spruce" },
      { shapes: ids(LOGS), of: "fallen-wood" },
      { shapes: ids(STONES), of: "stone" },
    ],
    planting: [
      { in: [{ x: [SEAM.bank, 72], z: [-26, -WIDE - 1] }], density: 3, mix: { spruce: 2, pine: 2, stone: 1 } },
      { in: [{ x: [SEAM.bank, 72], z: [WIDE + 1, 20] }], density: 3, size: [0.5, 0.8], mix: { bush: 1, stone: 2, "fallen-wood": 1 } },
    ],
    places: { [PLACE]: { light: 2 } },
  },
};
