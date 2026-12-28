// The camp by the road in the evening, and the road on at sunset. The five stop at the fire. Farther on
// three talk in the bushes beside the road: nothing is seen of them but their eyes. A trodden path
// goes round behind the bushes to a stone with a book on it, near enough to hear them: it is what they
// say. Read to its end, their eyes shut, and the five get up. Whoever comes before their eyes is seen:
// more open in the bushes, nearer and nearer, and she is back at the fire.
//
// Seen from above from x 46.5 on. The road runs along z 0. The clearing is x 48 to 55.8 behind it. The
// bushes with the three are x 56 to 61.2 beside the road. Behind them the path, x 55.8 to 59, and the
// glade with the stone, x 59 to 63.6, go as far back as z -8.2: wide enough for a grown body to pass
// the stone, which stands against the bushes, so that there is no way behind it to be caught in. A
// neck opens the glade to the road beyond the three.

import { placeBook, placeMade, type LightSourceDef, type MomentDef, type Outcome, type ShapeDef, type Spot } from "@vanahalv/level";
import type { Scene } from "./scene";
import { FIVE } from "./six";
import { ROAD, SEAM } from "./way";

const EARTH = "#4f5140";
/** Half the ground of the road between its bushes. */
const VERGE = 1.9;
const FIRE = { x: 52.4, z: -3.7 } as const;
/** Its back against the bushes. */
export const STONE = { x: 60.3, z: -5.2 } as const;

const flat = (id: string, x: readonly [number, number], z: readonly [number, number]): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, -0.5, (z[0] + z[1]) / 2], size: [x[1] - x[0], 1, z[1] - z[0]], colour: EARTH });
const bound = (id: string, x: readonly [number, number], z: readonly [number, number]): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, 2, (z[0] + z[1]) / 2], size: [x[1] - x[0], 4, z[1] - z[0]], colour: EARTH });

const BOUNDS: readonly ShapeDef[] = [
  bound("camp-turn-north", [40.5, 48], [-2.8, -2.6]),
  bound("camp-turn-south", [40.5, 47], [2.6, 2.8]),
  bound("camp-south-step", [46.9, 47.1], [VERGE, 2.8]),
  bound("camp-south", [47, SEAM.pond], [VERGE, VERGE + 0.2]),
  bound("camp-west", [47.8, 48], [-8.6, -2.6]),
  bound("camp-north", [47.8, 56], [-8.6, -8.4]),
  bound("camp-path-north", [55.8, 63.8], [-8.4, -8.2]),
  // The bushes between the path and the road.
  bound("camp-hedge", [55.8, 59], [-5.6, -VERGE]),
  bound("camp-hedge-hollow", [59, 61.2], [-4.8, -VERGE]),
  bound("camp-hollow-east", [63.6, 63.8], [-8.2, -VERGE]),
  bound("camp-north-road", [63.6, SEAM.pond], [-VERGE - 0.2, -VERGE]),
  bound("camp-seam-north", [75.8, 76], [-9, -VERGE]),
  bound("camp-seam-south", [75.8, 76], [VERGE, 9]),
];

/** The bushes between the path and the road, as [x, z, how high]: by the path low enough to see her behind them, and by the road higher and dark, with the three before them. The last two are beyond the neck. */
const HEDGE = [[56.35, -5.02, 0.72], [57.55, -5.05, 0.7], [58.6, -4.95, 0.72], [59.7, -4.2, 0.66], [60.7, -4.15, 0.7], [56.5, -3.75, 0.85], [56.4, -2.55, 0.95], [57.5, -2.85, 1.1], [58.65, -2.95, 1.25], [59.75, -2.9, 1.15], [60.65, -2.75, 1], [64.6, -2.75, 0.9], [65.65, -2.95, 0.8]] as const;
/** And low ones along the road's other side, where a planted bush would keep clear of the picture. */
const FRONT = [[53.6, 3.3, 0.6], [54.9, 2.85, 0.7], [56, 3.4, 0.6], [57, 2.8, 0.72], [58.3, 3.15, 0.62], [59.5, 2.75, 0.7], [60.5, 3.5, 0.64], [61.7, 2.85, 0.72], [63, 3.2, 0.6], [64.2, 2.8, 0.7], [65.6, 3.3, 0.66]] as const;
const BUSHES: readonly ShapeDef[] = [...HEDGE, ...FRONT].map(([x, z, high], i) => ({ id: `camp-bush-${i + 1}`, at: [x, high / 2, z], size: [1.15, high, 1.14], colour: "#3f4636" }));

/** The three, close together at the bushes' edge, the first to shut its eyes first: where each is, and how it talks with the others. */
const THREE = [
  { id: "camp-eyes-one", at: { x: 58.55, z: -2.12, y: -0.08 }, yaw: 20, talks: "to-the-left" },
  { id: "camp-eyes-two", at: { x: 59.25, z: -2.2, y: 0.13 }, yaw: 26, talks: "tells" },
  { id: "camp-eyes-three", at: { x: 59.95, z: -2.08, y: -0.02 }, yaw: 24, talks: "to-the-right" },
] as const;
/** More of them in the bushes on both sides of the road, those on the near side each before its bush. They are only ever open as somebody has been seen. */
const OTHERS: readonly Required<Spot>[] = [
  ...FRONT.map(([x, z, high], i) => ({ x: x + 0.34 + 0.1 * (i % 2), z: z + 0.42, y: high - 1.04 + 0.1 * (i % 3) })),
  { x: 56.85, z: -2, y: -0.12 }, { x: 57.35, z: -2.2, y: 0.36 }, { x: 57.75, z: -2.05, y: -0.2 }, { x: 60.75, z: -2.05, y: 0.2 }, { x: 61.2, z: -2.3, y: -0.15 }, { x: 61.3, z: -3.5, y: 0.05 },
  { x: 63.95, z: -3.4, y: 0.1 }, { x: 64.95, z: -2.3, y: -0.3 }, { x: 66, z: -2.45, y: -0.16 },
];
const pair = (id: string, at: Spot, yaw: number) => placeMade("eyes-in-the-dark", { id, name: "camp-eyes", location: "camp", at, yaw, state: "shut", solidIn: [] }).object;
/** The way to the picture's eye. The others look at the road before the three, but never so far aside that nobody sees them do it. */
const [SEEN, ASIDE] = [39, 26];
const towards = (from: Spot): number => {
  const aside = ((Math.atan2(59 - from.x, -from.z) * 180) / Math.PI - SEEN + 540) % 360 - 180;
  return SEEN + Math.max(-ASIDE, Math.min(ASIDE, aside));
};
const others = OTHERS.map((at, i) => pair(`camp-eyes-more-${i + 1}`, at, towards(at)));

/** What the three show, one after another. */
const shows = (...states: readonly (string | null)[]) => Object.fromEntries(THREE.flatMap(({ id }, i) => (states[i] ? [[id, { state: states[i]! }]] : [])));
const TALK = shows(...THREE.map((e) => e.talks));
const SHUT = shows("shut", "shut", "shut");

/** She is seen at `at`: all three stare at her, and round her more open, the farthest off first, as the fire goes out and what light there is draws in. */
function seen(id: string, at: Spot, stare: string): MomentDef {
  const near = OTHERS.map(({ x, z }, i) => ({ id: `camp-eyes-more-${i + 1}`, far: Math.hypot(x - at.x, z - at.z) })).sort((a, b) => b.far - a.far).slice(-16);
  const open = (from: number, to: number) => Object.fromEntries(near.slice(from, to).map((e) => [e.id, { state: "stares" }]));
  return {
    id,
    beats: [
      { seconds: 1, objects: shows(stare, stare, stare), elli: { face: { x: 59.2, z: -2.1, y: 0.8 } } },
      { seconds: 0.7, objects: open(0, 4) },
      { seconds: 0.7, objects: { ...open(4, 8), "camp-fire": { state: "cold" } } },
      { seconds: 0.7, objects: open(8, 12) },
      { seconds: 1.1, objects: open(12, 16) },
    ],
  };
}

/** A light of the evening sky's own until the sunset comes. It draws in as the three stare. */
const dusk = (id: string, at: Spot, strength: number): LightSourceDef => ({ id, at, object: "camp-eyes-two", states: { "stares-left": 0.25, "stares-right": 0.25 }, colour: "#c9bde2", strength, reach: 12, active: (ctx) => !ctx.solved("plan-heard") });

const fire = placeMade("campfire", { id: "camp-fire", name: "camp-fire", location: "camp", at: FIRE, yaw: 30, state: "lit" });

const stone = placeMade("stone-seat", { id: "camp-stone", name: "camp-stone", location: "camp", at: STONE, yaw: 80, state: "seat" });
const book = placeBook({
  id: "camp-book",
  name: "book",
  location: "camp",
  at: { ...STONE, y: 0.41 },
  yaw: 80,
  passages: ["night-came", "into-a-pond", "bench-and-forest"],
  read: (): Outcome => ({
    stage: "camp-eyes-shut",
    solve: "plan-heard",
    objects: { ...SHUT, "camp-fire": { state: "cold" } },
    companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }])),
    checkpoint: "camp-by-the-stone",
  }),
});

/** Where the five settle, round the fire on the side they come from, so that nobody has to go past it. */
const ROUND = [[50.6, -3.3], [50.8, -4.7], [51.9, -5.75], [49.8, -2.2], [51.2, -1.9]] as const;
/** Where they come to on the path behind her as they get up. */
const UP = [[56.6, -6.6], [55.4, -7.1], [54.4, -6.4], [54, -5], [54.6, -3.6]] as const;
const five = (spots: readonly (readonly [x: number, z: number])[]) => Object.fromEntries(FIVE.map((id, i) => [id, { x: spots[i]![0], z: spots[i]![1] }]));

export const campScene: Scene = {
  text: {
    camp: ["Camp by the road", "Laager tee ääres"],
    "camp-fire": ["the fire", "lõke"],
    "camp-eyes": ["pale eyes", "kahvatud silmad"],
    "camp-stone": ["a stone", "kivi"],
  },
  locations: [{ id: "camp", name: "camp", kind: "exterior", view: "iso", area: { x: [44, SEAM.pond], z: [-9, 9] } }],
  turns: [{ id: "camp-turn", from: "road", to: "camp", area: { x: [40.5, 47], z: [-2.6, 2.6] }, begins: { x: 41, z: 0 }, settles: { x: 46.5, z: 0 } }],
  sources: [
    { id: "camp-firelight", object: "camp-fire", at: { ...FIRE, y: 0.8 }, colour: "#ff9a4a", strength: 7, reach: 9, states: { cold: 0 } },
    // What is left of the day, coming in from the open side: on the five and the road up to them, on the three's bushes, and on the path round to the book.
    dusk("camp-dusk-road", { x: 51.5, z: 0.6, y: 3.6 }, 20),
    dusk("camp-dusk-bushes", { x: 59.5, z: 1.2, y: 3.4 }, 14),
    dusk("camp-dusk-path", { x: 60, z: -6.4, y: 3.4 }, 14),
  ],
  shapes: [
    flat("camp-road", [47, SEAM.pond], [-VERGE, VERGE]),
    flat("camp-clearing", [48, 55.8], [-8.4, -VERGE]),
    flat("camp-corner", [47, 48], [-2.8, -VERGE]),
    flat("camp-path", [55.8, 59], [-8.2, -5.6]),
    flat("camp-hollow", [59, 63.6], [-8.2, -4.8]),
    flat("camp-neck", [61.2, 63.6], [-4.8, -VERGE]),
    ...BOUNDS,
    ...BUSHES,
    ...stone.shapes,
    { id: "camp-birch", at: [50.3, 1.5, -7.1], size: [0.56, 3, 0.56], colour: "#8d8a7f" },
  ],
  land: {
    ground: [{ shapes: ["camp-road", "camp-clearing", "camp-corner", "camp-path", "camp-hollow", "camp-neck"], of: "meadow" }],
    patches: [
      // Trodden bare round the fire, where others have camped, and burnt under it.
      { of: "road", in: { line: [{ x: 50.8, z: -2.6 }, { x: 52.2, z: -3.9 }, { x: 53.3, z: -4.4 }], width: 2.1 } },
      { of: "road", in: { line: [{ x: 51.8, z: -4.9 }, { x: 52.9, z: -3.1 }, { x: 54.2, z: -2 }], width: 1.1 } },
      { of: "cinders", in: { at: FIRE, radius: 0.75 } },
    ],
    roads: [
      { line: [{ x: 46, z: 0 }, { x: 58, z: 0.1 }, { x: 68, z: -0.1 }, { x: SEAM.pond, z: 0 }], width: ROAD },
      { line: [{ x: 53.2, z: -0.6 }, { x: 54.6, z: -3 }, { x: 55.3, z: -5.8 }, { x: 57.2, z: -6.9 }, { x: 59.4, z: -6.5 }, { x: 61.2, z: -5.9 }, { x: 62.3, z: -4.2 }, { x: 62.5, z: -2.4 }, { x: 63.4, z: -0.6 }], width: 0.8 },
    ],
    rises: [
      { line: [{ x: 44, z: -16, y: 1.4 }, { x: 58, z: -18, y: 2 }, { x: 72, z: -16, y: 1 }], spread: 9 },
      { line: [{ x: 40, z: -44, y: 6 }, { x: 66, z: -48, y: 7 }], spread: 20 },
    ],
    bounds: BOUNDS.map((s) => s.id),
    // Not before the road where it is seen from the side, nor round the hedge, which has bushes of its own.
    borders: [{ along: BOUNDS.map((s) => s.id).filter((id) => !["camp-turn-south", "camp-hedge", "camp-hedge-hollow"].includes(id)) }],
    planting: [
      // The bushes the road goes through, and those between it and the path.
      { in: { x: [54.8, 61], z: [-6, -1] }, density: 500, mix: { bush: 1 }, size: [0.6, 1.1] },
      { in: [{ x: [55, 71], z: [1.6, 7] }, { x: [60, 71], z: [-8.5, -1] }], density: 150, mix: { bush: 1 }, size: [0.7, 1.35] },
      { in: { x: [56, 68], z: [2, 4.2] }, density: 260, mix: { bush: 1 }, size: [0.55, 0.85] },
      { in: { x: [55, 65], z: [-11, -7.6] }, density: 110, mix: { bush: 1 }, size: [0.8, 1.5] },
      { in: [{ x: [42, 56], z: [2.6, 8] }, { x: [70, 86], z: [2.6, 7] }, { x: [70, 86], z: [-8, -2.6] }, { x: [44, 54], z: [-13, -8.6] }], density: 22, mix: { bush: 1 }, size: [0.6, 1.2] },
      { in: { x: [40, 86], z: [-34, -9.5] }, density: 5.5, mix: { pine: 5, birch: 3, spruce: 1 } },
      { in: { x: [40, 86], z: [6, 20] }, density: 1.4, mix: { birch: 1, bush: 3 } },
      { in: [{ x: [44, 86], z: [-14, 9] }], density: 90, mix: { "tall-grass": 1 } },
      { in: { x: [44, 86], z: [-14, 10] }, density: 1.6, mix: { stone: 3, "fallen-wood": 1 } },
    ],
    standing: [
      { shapes: ["camp-birch"], of: "birch", size: 1.6 },
      { shapes: BUSHES.map((s) => s.id), of: "bush" },
    ],
    places: { camp: { fog: 0.7, light: 3 } },
  },
  objects: [
    fire.object,
    ...THREE.map((e) => pair(e.id, e.at, e.yaw)),
    ...others,
    stone.object,
    book.object,
  ],
  books: [book.book],
  paces: [{ id: "camp-creep", area: { x: [55.8, 63.6], z: [-8.2, -3.4] }, pace: "stealth", active: (ctx) => !ctx.solved("plan-heard") }],
  hazards: [
    // Before the three on the road, and where the neck comes out on it beyond them.
    { id: "camp-seen", area: { x: [57.3, 61.2], z: [-VERGE, VERGE] }, fail: true, as: "capture", stage: "camp-eyes-from-the-road", active: (ctx) => !ctx.solved("plan-heard") },
    { id: "camp-seen-beyond", area: { x: [61.2, 66], z: [-3, VERGE] }, fail: true, as: "capture", stage: "camp-eyes-from-the-neck", active: (ctx) => !ctx.solved("plan-heard") },
  ],
  arrivals: [
    { id: "at-the-camp", area: { x: [42.6, 47], z: [-2.6, 2.6] }, act: () => ({ checkpoint: "camp-by-the-road" }) },
    {
      id: "camp-reached",
      area: { x: [50.8, 55.8], z: [-8.4, VERGE] },
      act: () => ({ stage: "camp-reached-fire", objects: TALK, companions: Object.fromEntries(FIVE.map((id, i) => [id, { doing: "waiting" as const, place: { location: "camp", x: ROUND[i]![0], z: ROUND[i]![1] } }])), checkpoint: "camp-by-the-fire" }),
    },
  ],
  moments: [
    // The five go to their places round the fire, and in the bushes farther on somebody opens their eyes.
    {
      id: "camp-reached-fire",
      beats: [
        { seconds: 4, walk: five(ROUND), elli: { face: { ...FIRE, y: 0.5 } } },
        { seconds: 1.1, objects: shows(null, "tells", null), elli: { face: { x: 59.2, z: -2.1, y: 0.8 } }, camera: { x: 59.4, z: -2 } },
        { seconds: 0.9, objects: shows("to-the-left", null, null) },
        { seconds: 2, objects: shows(null, null, "to-the-right") },
      ],
    },
    seen("camp-eyes-from-the-road", { x: 57.5, z: 0 }, "stares-right"),
    seen("camp-eyes-from-the-neck", { x: 62.4, z: -2 }, "stares-left"),
    // A pair at a time, and then the five get up and come along the path.
    {
      id: "camp-eyes-shut",
      beats: [
        { seconds: 0.9, objects: shows("shut", null, null), elli: { face: { x: 59.2, z: -2.1, y: 0.8 } } },
        { seconds: 0.9, objects: shows(null, null, "shut") },
        { seconds: 1.3, objects: shows(null, "shut", null) },
        { seconds: 4.4, objects: { "camp-fire": { state: "cold" } }, walk: five(UP), elli: { face: { x: 55.4, z: -6.4, y: 1.2 } }, camera: { x: 55, z: -6 } },
      ],
    },
  ],
  encounters: [{ id: "plan-heard", area: { x: [48, 66], z: [-8.4, VERGE] } }],
  checkpoints: [
    { id: "camp-by-the-road", location: "camp", at: { x: 47.4, z: 0 } },
    { id: "camp-by-the-fire", location: "camp", at: { x: 55, z: 0 } },
    { id: "camp-by-the-stone", location: "camp", at: { x: 60, z: -6.3 } },
  ],
};
