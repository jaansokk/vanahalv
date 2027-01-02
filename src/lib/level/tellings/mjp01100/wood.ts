// The berry wood, at sunset and again at night. It is wide, and berries grow one here and one there, from
// each to the next all the way to the lake. The boy goes ahead along them, picking now on this side and
// now on that, and at night he goes ahead home. Nothing here has to be solved. On the way back their home stands not far from where they set out: at
// sunset an unseen boundary holds them just before it would come into the picture.

import { bound, flat, placeBook, placeBuilding, placeMade, type ArrivalDef, type InteractionDef, type Scene, type ShapeDef } from "@vanahalv/level";
import { PERCH } from "../../../made/things/dryPine";
import { CLOSINGS } from "./closings";
import { ACROSS, AIR, RIGHT_ACROSS, SEAM, tuft } from "./way";

const PLACE = "wood";
const EAST = 112;
export const START = { x: 76, z: 0 } as const;
/** The stone that the book lies on, ahead of her as she sets out: bare, and in the sun, so that nobody misses it. */
export const BOOK_STONE = { x: 71.7, z: -0.3 } as const;

/** Where he stops at the water's edge, looking at the ducks. */
export const BY_THE_WATER = { x: 26.9, z: 1.7 } as const;
/** Where the boy stops to pick on the way out, now to one side and now to the other, 0.8 m from the middle of a tuft, and in the sun at the first. He waits at each until Elli comes near. */
export const STOPS = [{ x: 74.11, z: 2.94 }, { x: 68.91, z: -5.46 }, { x: 58.91, z: 4.54 }, { x: 48.41, z: -3.96 }, { x: 37.91, z: 3.54 }, BY_THE_WATER] as const;
/** And on the way home, a little ahead of her, so that she knows which way it is. */
export const HOMEWARD = [{ x: 36, z: -1.5 }, { x: 47, z: 2.5 }, { x: 58, z: -2 }, { x: 69, z: 2 }, { x: 80, z: -0.5 }, { x: 89, z: -0.3 }, { x: SEAM.home - 3.7, z: 1 }] as const;

/**
 * The berries. They lead: from each tuft the next is in sight, three or four metres on, and so they wind from
 * where the children set out to the lake, by every place where the boy stops. None grow behind them, nor far
 * to either side, where there are only shrubs. None is so near the book's stone that it is offered there instead.
 */
export const BERRIES: readonly (readonly [x: number, z: number])[] = [
  [73.4, 3.3], [70.3, -3.1], [68.2, -5.1], [65.3, -2.4], [62.9, 0.2], [60.9, 2.3], [58.2, 4.9], [55.2, 3.2], [53.3, 0.6],
  [50.4, -1.8], [47.7, -3.6], [44.6, -2.1], [42.9, 0.4], [39.9, 2.1], [37.2, 3.9], [34.2, 3.1], [31.9, 1.2], [29.3, 2.3],
];
export const FIRST_BERRIES = { id: "wood-berries-0", at: { x: BERRIES[0]![0], z: BERRIES[0]![1] } } as const;

/** How Elli's basket stands once she has set it down, for each way it hangs from her arm then: she does that only once, before there is any gold in it (./room.ts). */
export const BASKET_STANDS: Readonly<Record<string, string>> = { "half-full": "half-full-down", full: "full-down" };

/** Picking solves nothing: a handful goes into the basket, which is full after a few, or, of every other tuft, into her mouth. */
export const picks = (id: string, i: number): InteractionDef => ({
  id: `pick-${id}`,
  target: { object: id },
  prompt: "pick",
  reach: 1.6,
  gesture: i % 2 ? "eat" : "pick",
  act: ({ world }) => {
    const picked = (world.facts.picked as number) + 1;
    return { facts: { picked }, ...(picked >= 3 && world.objects.basket?.state === "half-full" && !(i % 2) && { objects: { basket: { state: "full" } } }) };
  },
});

const book = placeBook({ id: "wood-book", name: "book", location: PLACE, at: { ...BOOK_STONE, y: 0.42 }, yaw: 60, passages: ["berry-picking"] });

/**
 * The boy goes on from his stop at `from` to `to` as Elli comes near him, out to the lake or `home`. Once she
 * has run past him he hurries after her, so that she needn't wait for him further on.
 */
const goesOn = (id: string, from: { x: number; z: number }, to: { x: number; z: number }, home = false): ArrivalDef => ({
  id,
  area: { x: home ? [from.x - 1.5, EAST] : [SEAM.bank, from.x + 1.5], z: ACROSS },
  active: (ctx) => (home ? ctx.solved("home-over-the-lake") : !ctx.solved("ducks-called")),
  act: (ctx) => {
    const behind = (ctx.companion("boy")?.x ?? from.x) - from.x;
    return { companions: { boy: (home ? -behind : behind) > 2.5 ? { doing: "following" } : { doing: "waiting", place: { location: PLACE, ...to }, ...(home || to === BY_THE_WATER ? {} : { stays: { does: "pick", yaw: 297 } }) } } };
  },
});

/** Home: a small log house with one warm room. Its door stands open and its window is lit. The people come out to meet them. */
const HOME = { x: SEAM.home, z: -6.6 } as const;
/** How far its front stands before its middle, and where its door is, along it. */
const FRONT = { z: HOME.z + 2.6, door: HOME.x + 3.02 } as const;
const home = placeBuilding("house_one_room", { id: "home-house", at: HOME, yaw: 0, outside: PLACE, rooms: { cold: { id: "home-room", name: "home", view: "iso" } } });
const MEET = { boy: { x: HOME.x - 0.8, z: 0.7 }, mother: { x: HOME.x + 0.7, z: -0.9 }, father: { x: HOME.x + 1.8, z: -1.2 } } as const;
const WARM = { colour: "#d8a24e", glow: "#ffc56a", solid: false } as const;
const lit: readonly ShapeDef[] = [
  { id: "home-window", at: [HOME.x - 3.41, 1.68, FRONT.z - 0.04], size: [0.6, 0.8, 0.02], ...WARM },
  { id: "home-window-low", at: [HOME.x - 1.55, 1.47, FRONT.z - 0.04], size: [0.33, 0.27, 0.02], ...WARM },
];
/** Into the room with the oven, which nobody needs to see. */
const inner = bound("home-inner-door", [HOME.x - 0.3, HOME.x], [HOME.z + 0.1, HOME.z + 1.2]);
/** Round the yard, with a gap where they come in. */
const FENCES = [
  { x: SEAM.home - 7, z: -7.4, yaw: 90 },
  { x: SEAM.home - 7, z: 5.6, yaw: 90 },
  { x: SEAM.home - 2.9, z: 9.6, yaw: 0 },
].map(({ yaw, ...at }, i) => placeMade("pole-fence-short", { id: `home-fence-${i}`, name: "fence", location: PLACE, at, yaw }));

/** What grows and lies about, one by one. The picture is taken from +x and +z, so towards the camera there are only saplings, and no crown hangs over the way they take. */
const at = (kind: string, spots: readonly (readonly [x: number, z: number])[], shape: (i: number) => Pick<ShapeDef, "size" | "colour">): ShapeDef[] =>
  spots.map(([x, z], i) => {
    const s = shape(i);
    return { id: `wood-${kind}-${i}`, at: [x, s.size[1] / 2, z], ...s };
  });
const trunk = () => ({ size: [0.34, 2.8, 0.34], colour: "#5d4a3a" }) as const;
const PINES = at("pine", [
  [87.3, -12], [85.3, -4.9], [83.3, -11.8], [82, -7.4], [78.5, -11.4], [77.2, -6.1], [74.6, -12.7], [71, -6.2], [68.9, -11.8], [68.5, -2], [64.1, -6.3], [60.5, -4.4],
  [59.2, -10.3], [55.7, -9.4], [52.5, -6.2], [52.2, -11.3], [48.3, -6.4], [46.1, -11.5], [42.3, -10.7], [42, -1.7], [38.2, -12.6], [34.6, -9.2], [30.6, -7.6], [29.3, -12.8],
  [89.2, -8.4], [80.3, -9.2], [76.4, -9.7], [72.3, -7.9], [70.1, -9.6], [66.4, -8.2], [66.2, -13.2], [62.9, -9.4], [57.8, -7.1], [57.2, -12.2], [54.3, -4.7], [50.2, -8.6], [49.6, -12.9], [45.9, -7.1], [44.2, -12.9], [40.6, -7.6], [36.6, -10.6], [32.6, -11.4], [33.3, -6.1],
], trunk);
const SPRUCES = at("spruce", [[109.4, -9.8], [86.1, -8.6], [73.6, -9.1], [65.3, -9.8], [62.4, -12.6], [55.4, -13.1], [44.8, -8], [38.3, -8.8], [33.4, -13.1]], trunk);
/** About as tall as a grown person. */
const SAPLINGS = at("sapling", [
  [86.6, 5.4], [84.4, 9.3], [78.1, 5.6], [77.4, 8.1], [75.5, 4.9], [64.9, 4.9], [58.8, 8.2], [56.2, 8.6], [53.4, 4.1], [48.4, -1], [48, 7], [42.4, 6.5], [41.9, 3.6], [37.1, 8.4], [32.7, 7],
], () => ({ size: [0.16, 1.4, 0.16], colour: "#5d4a3a" }));
const LOGS = at("log", [[87.4, 8.2], [73.5, 8.6], [70.4, 5], [52.5, 9.1], [45.2, 9.7], [30.9, -2.9], [62, -7.6]], (i) => ({ size: i % 2 ? [0.44, 0.44, 3] : [3, 0.4, 0.4], colour: "#5a6440" }));
const STONES = at("stone", [[88.7, 3.6], [81.9, 9.4], [82.6, 4.6], [78.6, -3.4], [63.2, 6.9], [61, 8.4], [58.4, 0.5], [49.2, 4.9], [39.9, 5], [35, 5.5], [30.3, 6], [66.2, -3.8]], (i) => ({ size: [0.7 + (i % 3) * 0.3, 0.45 + (i % 4) * 0.12, 0.6 + (i % 5) * 0.14], colour: "#6c7064" }));
/**
 * The trees where the owl waits for them on their way home, the second further on: dead and bare, so that whatever
 * sits on their one limb is seen from afar. They stand just off the way with the limb over it and before the
 * trunk, so that from where they come ashore the owl is seen just where home is, down to the right.
 */
const DRY_PINES = [{ x: 34, z: -1.3 }, { x: 51, z: -0.6 }] as const;
export const ON_THE_LIMBS = DRY_PINES.map(({ x, z }) => ({ x, z: z + PERCH.x, y: PERCH.y }));
/** Where the wood's floor is overgrown, a little past where they can go. */
const UNDER_TREES = { x: [SEAM.bank + 1.5, SEAM.home - 8], z: [ACROSS[0] - 9, ACROSS[1] + 5] } as const;
/** Drifts of berry shrubs: one round each tuft that has berries on it, and others that have none. */
const DRIFTS = [
  ...BERRIES.map(([x, z], i) => ({ at: { x: x + ((i * 7) % 5) * 0.3 - 0.6, z: z + ((i * 3) % 5) * 0.3 - 0.6 }, radius: 1.5 + ((i * 5) % 4) * 0.35 })),
  ...([[88.4, -4.6, 2.1], [84.5, 2.5, 1.9], [80.1, 7.6, 2.4], [77.4, 3.5, 1.8], [72.6, -3.6, 1.7], [67.4, 3, 2], [61, 6.4, 2], [55.7, -4, 1.9], [51, 5.6, 2.2], [45.6, 4.6, 2], [40.2, -5.4, 2.3], [30.6, -4.6, 1.8], [86, -1.6, 2.6], [81.4, -10, 2.8], [75.4, -8.4, 2.4], [70.2, 1.2, 1.9], [71.6, -12.2, 2.8], [66, 6.6, 2.6], [64.4, -3.8, 2.2], [60.6, -8, 2.8], [57, 1.6, 2.2], [54, -1.2, 2.4], [53.4, -9, 2.8], [49.6, 8.6, 2.4], [48.6, -9.6, 2.6], [43.4, 1.8, 2.4], [43.6, -5.8, 2.4], [40.4, 8.6, 2.6], [39.6, -10, 2.8], [35.6, -6.6, 2.4], [31.4, 0.2, 2], [32, -10.4, 2.6], [34, 8.8, 2.4]] as const).map(([x, z, radius]) => ({ at: { x, z }, radius })),
];
const ids = (shapes: readonly ShapeDef[]) => shapes.map((s) => s.id);
const BOUNDS = [
  bound("wood-north", [SEAM.middle, EAST], [ACROSS[0] - 0.2, ACROSS[0]], [-2, 4]),
  bound("wood-south", [SEAM.middle, EAST], [ACROSS[1], ACROSS[1] + 0.2], [-2, 4]),
  bound("wood-east", [EAST, EAST + 0.2], ACROSS),
];

export const woodScene: Scene = {
  text: {
    wood: ["Berry wood", "Marjamets"],
    berries: ["berries", "marjad"],
    basket: ["berry basket", "marjakorv"],
    book: ["a book", "raamat"],
    fence: ["the fence", "aed"],
    home: ["home", "kodu"],
    stone: ["a stone", "kivi"],
    tree: ["a dead tree", "kuivanud puu"],
    pick: ["Pick berries", "Korja marju"],
    "ending-home": CLOSINGS.home,
  },
  facts: { picked: 0 },
  buildings: home.buildings,
  turns: home.turns,
  locations: [...home.locations, { id: PLACE, name: "wood", kind: "exterior", view: "iso", area: { x: [SEAM.middle, EAST], z: ACROSS } }],
  shapes: [
    flat("wood-ground", [SEAM.bank, EAST], ACROSS),
    ...PINES,
    ...SPRUCES,
    ...SAPLINGS,
    ...LOGS,
    ...STONES,
    ...home.shapes,
    ...lit,
    inner,
    ...BOUNDS,
  ],
  objects: [
    placeMade("flat-stone", { id: "book-stone", name: "stone", location: PLACE, at: BOOK_STONE, yaw: 30 }).object,
    book.object,
    // On Elli's arm, but while they eat: `basket` in ../mjp01100.level.ts.
    placeMade("berry-basket", { id: "basket", name: "basket", location: PLACE, at: { x: START.x, z: START.z - 0.5 }, state: "half-full", solidIn: [] }).object,
    ...BERRIES.map((at, i) => tuft(`wood-berries-${i}`, PLACE, at, i)),
    ...DRY_PINES.map((at, i) => placeMade("dry-pine", { id: `dry-pine-${i}`, name: "tree", location: PLACE, at, yaw: 270 }).object),
    ...FENCES.map((f) => f.object),
    // Nobody sees it: it holds them short of home until they have been over the lake.
    { id: "short-of-home", name: "home", location: PLACE, at: { x: SEAM.hold, z: RIGHT_ACROSS.z }, state: "shut", undrawn: true, boxes: [{ at: [0, 2, 0], size: [0.2, 4, RIGHT_ACROSS.deep] }], solidIn: ["shut"] },
  ],
  books: [book.book],
  sources: [
    ...home.sources,
    { id: "home-light", at: { x: FRONT.door - 0.5, z: FRONT.z + 1.7, y: 1.7 }, colour: "#ffc27a", strength: 16, reach: 9 },
    { id: "home-window-light", at: { x: HOME.x - 3.2, z: FRONT.z + 1.1, y: 1.7 }, colour: "#ffc27a", strength: 8, reach: 6 },
  ],
  interactions: BERRIES.map((_, i) => picks(`wood-berries-${i}`, i)),
  arrivals: [
    { id: "he-picks", area: { x: [STOPS[0].x + 1.6, EAST], z: ACROSS }, act: () => ({ companions: { boy: { doing: "waiting", place: { location: PLACE, ...STOPS[0] }, stays: { does: "pick", yaw: 297 } } } }) },
    ...STOPS.slice(1).map((to, i) => goesOn(`out-to-${i + 1}`, STOPS[i]!, to)),
    ...HOMEWARD.slice(1).map((to, i) => goesOn(`home-to-${i + 1}`, HOMEWARD[i]!, to, true)),
    {
      id: "at-their-door",
      area: { x: [SEAM.home - 3.2, EAST], z: ACROSS },
      active: (ctx) => ctx.solved("home-over-the-lake") && (ctx.companion("boy")?.x ?? 0) > SEAM.home - 7,
      act: () => ({ stage: "at-home", solve: "all-the-way-home", end: "home", companions: { boy: { doing: "waiting", place: { location: PLACE, ...MEET.boy } }, mother: { doing: "waiting", place: { location: PLACE, ...MEET.mother } }, father: { doing: "waiting", place: { location: PLACE, ...MEET.father } } } }),
    },
  ],
  moments: [
    {
      id: "at-home",
      beats: [
        { seconds: 1.6, waits: 3, enter: { mother: { x: FRONT.door - 0.1, z: FRONT.z + 0.5 }, father: { x: FRONT.door + 0.1, z: FRONT.z - 0.5 } }, walk: { mother: MEET.mother, father: MEET.father, boy: MEET.boy }, elli: { face: { ...MEET.mother, y: 1 } } },
        { seconds: 5.5, quote: "they-became-rich", face: { mother: MEET.boy, father: MEET.boy, boy: MEET.mother }, elli: { face: { ...MEET.mother, y: 1 } } },
      ],
    },
  ],
  endings: [{ id: "home", text: "ending-home" }],
  guidance: {
    // An owl, once, soon after they have come ashore: in from the water and round them, and on ahead to a bare limb over the way home. There it waits until they come, or pass it, flies on to the next, and then away towards home.
    guides: [
      {
        id: "owl",
        asset: "library:animal_owl",
        height: 0.8,
        flies: true,
        path: [{ x: 24.6, z: -5.6, y: 2.6 }, { x: 26.2, z: 1.6, y: 2 }, { x: 29.8, z: 1.6, y: 1.9 }, { x: 32.4, z: 1, y: 2.5 }, ON_THE_LIMBS[0]!, { x: 36.5, z: 0.5, y: 2.7 }, { x: 44, z: 0.8, y: 2.8 }, { x: 49.2, z: 1, y: 2.6 }, ON_THE_LIMBS[1]!],
        stops: [4],
        waits: 4.6,
        leave: [{ x: 54, z: 0.8, y: 2.7 }, { x: 62, z: 0, y: 3.2 }, { x: 74, z: 0, y: 4.4 }],
        speed: 3.8,
      },
    ],
    steps: [
      {
        id: "the-way-home",
        objective: "all-the-way-home",
        target: { place: { location: PLACE, x: SEAM.home - 4, z: 0.5 } },
        clue: ["home-fence-0", "home-fence-1"],
        stir: { location: PLACE, at: { x: 38, z: 0.5 }, drift: [{ x: 41, z: 0 }, { x: 45, z: 1.2 }], colour: "#8a8f5a" },
        guides: [],
        discoveries: [{ id: "ashore", area: { x: [SEAM.bank, SEAM.bank + 14], z: ACROSS }, reveals: "owl", after: 4 }],
      },
    ],
  },
  land: {
    ground: [{ shapes: ["wood-ground"], of: "moss" }],
    bounds: ids([...BOUNDS, inner]),
    // The yard: grass, and trodden earth before the door.
    patches: [
      { of: "meadow", in: { line: [{ x: SEAM.home - 4, z: 2.6 }, { x: SEAM.home + 6, z: 2.2 }], width: 11 } },
      { of: "mud", in: { line: [{ x: FRONT.door, z: FRONT.z + 0.4 }, { x: HOME.x - 1, z: 0.2 }, { x: SEAM.home - 8, z: -0.4 }], width: 1.7 } },
    ],
    standing: [
      { shapes: ids(PINES), of: "pine" },
      { shapes: ids(SPRUCES), of: "spruce" },
      { shapes: ids(SAPLINGS), of: "spruce", size: 0.3 },
      { shapes: ids(LOGS), of: "fallen-wood" },
      { shapes: ids(STONES), of: "stone" },
    ],
    planting: [
      // Under the trees: berry shrubs in drifts, most with nothing on them, and moss and a few ferns all over.
      { in: DRIFTS, density: 330, mix: { "low-shrub": 1 } },
      { in: UNDER_TREES, density: 42, mix: { "low-shrub": 5, "moss-cushion": 5, fern: 1 } },
      { in: [{ x: [SEAM.bank, EAST + 14], z: [ACROSS[0] - 15, ACROSS[0] - 0.8] }, { x: [EAST + 1, EAST + 14], z: ACROSS }], density: 5, mix: { spruce: 3, pine: 2, stone: 1 } },
      { in: [{ x: [SEAM.bank, EAST + 6], z: [ACROSS[1] + 1, 21] }], density: 3, size: [0.5, 0.8], mix: { bush: 1, stone: 2, "fallen-wood": 1 } },
    ],
    places: { [PLACE]: { ...AIR, light: 5 } },
  },
};
