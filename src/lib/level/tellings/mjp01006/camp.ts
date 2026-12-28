// The camp by the road at night, and the road on in the morning. The five stop at the fire. Farther on
// three devils sit on the road, where it goes between bushes, and talk. A trodden path goes round
// behind the bushes to a stone with a book on it, near enough to hear them: it is what they say. Read
// to its end, their eyes shut, the road is empty, and it is morning.
//
// Seen from above from x 46.5 on. The road runs along z 0. The clearing is x 48 to 55.8 behind it, the
// path x 55.8 to 59 at z -6.4, and the hollow with the stone x 59 to 63.6, near enough to the devils that
// they are in the picture as she reads. A neck through the bushes opens it to the road behind them.

import { placeBook, placeMade, type MomentDef, type Outcome, type ShapeDef } from "@vanahalv/level";
import type { Scene } from "./scene";
import { FIVE } from "./six";
import { ROAD, SEAM } from "./way";

const EARTH = "#4f5140";
/** Half the ground of the road between its bushes. */
const VERGE = 1.9;
const FIRE = { x: 52.4, z: -3.7 } as const;
export const STONE = { x: 60.7, z: -5.9 } as const;

const flat = (id: string, x: readonly [number, number], z: readonly [number, number]): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, -0.5, (z[0] + z[1]) / 2], size: [x[1] - x[0], 1, z[1] - z[0]], colour: EARTH });
const bound = (id: string, x: readonly [number, number], z: readonly [number, number]): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, 2, (z[0] + z[1]) / 2], size: [x[1] - x[0], 4, z[1] - z[0]], colour: EARTH });

const BOUNDS: readonly ShapeDef[] = [
  bound("camp-turn-north", [40.5, 48], [-2.8, -2.6]),
  bound("camp-turn-south", [40.5, 47], [2.6, 2.8]),
  bound("camp-south-step", [46.9, 47.1], [VERGE, 2.8]),
  bound("camp-south", [47, SEAM.pond], [VERGE, VERGE + 0.2]),
  bound("camp-west", [47.8, 48], [-8.6, -2.6]),
  bound("camp-north", [47.8, 56], [-8.6, -8.4]),
  bound("camp-north-step", [55.8, 56], [-8.4, -7.2]),
  bound("camp-path-north", [56, 63.8], [-7.4, -7.2]),
  // The bushes between the path and the road.
  bound("camp-hedge", [55.8, 59], [-5.6, -VERGE]),
  bound("camp-hedge-hollow", [59, 61.2], [-4.8, -VERGE]),
  bound("camp-hollow-east", [63.6, 63.8], [-7.2, -VERGE]),
  bound("camp-north-road", [63.6, SEAM.pond], [-VERGE - 0.2, -VERGE]),
  bound("camp-seam-north", [75.8, 76], [-9, -VERGE]),
  bound("camp-seam-south", [75.8, 76], [VERGE, 9]),
];

/** The hedge between the path and the road: a bush in each spot, low enough to see her behind it, so that she is stopped by what can be seen. */
const HEDGE = [[56.35, -5.02], [56.35, -3.8], [56.4, -2.5], [57.55, -5.05], [58.6, -4.95], [59.65, -4.25], [60.65, -4.2], [60.6, -3.1], [57.6, -2.45]] as const;
const BUSHES: readonly ShapeDef[] = HEDGE.map(([x, z], i) => ({ id: `camp-bush-${i + 1}`, at: [x, 0.36, z], size: [1.1, 0.72, 1.14], colour: "#3f4636" }));

/** The three, close together across the road, the first to shut its eyes first. */
const DEVILS = [
  { id: "camp-devil-one", at: { x: 60.1, z: -1.2 }, yaw: 345 },
  { id: "camp-devil-two", at: { x: 60.7, z: -0.15 }, yaw: 330 },
  { id: "camp-devil-three", at: { x: 60, z: 0.95 }, yaw: 0 },
] as const;
const devils = DEVILS.map((d) => placeMade("night-devil", { ...d, name: "dark-hump", location: "camp", state: "awake" }));
const shows = (...states: readonly string[]) => Object.fromEntries(DEVILS.map((d, i) => [d.id, { state: states[i]! }]));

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
    objects: { ...shows("gone", "gone", "gone"), "camp-fire": { state: "cold" } },
    companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }])),
    checkpoint: "camp-by-the-stone",
  }),
});

/** Where the five settle, round the fire on the side they come from, so that nobody has to go past it. */
const ROUND = [[50.6, -3.3], [50.8, -4.7], [51.9, -5.75], [49.8, -2.2], [51.2, -1.9]] as const;

export const campScene: Scene = {
  text: {
    camp: ["Camp by the road", "Laager tee ääres"],
    "camp-fire": ["the fire", "lõke"],
    "dark-hump": ["a dark hump", "tume küür"],
    "camp-stone": ["a stone", "kivi"],
    "camp-rest": ["The elder brothers and the wives stay by the fire. Somebody is talking in the dark.", "Vanemad vennad ja naised jäävad tule äärde. Keegi räägib pimedas."],
    "camp-eyes": ["Three pairs of eyes, close together, in the middle of the road.", "Kolm paari silmi, lähestikku, keset teed."],
    "camp-near": ["The voices are nearer here.", "Siin on hääled lähemal."],
    "camp-seen": ["All the eyes turn to Elli.", "Kõik silmad pöörduvad Elli poole."],
    "camp-shut": ["The eyes shut, one pair after another.", "Silmad sulguvad, paar paari järel."],
    "camp-empty": ["The road is empty.", "Tee on tühi."],
  },
  locations: [{ id: "camp", name: "camp", kind: "exterior", view: "iso", area: { x: [44, SEAM.pond], z: [-9, 9] } }],
  turns: [{ id: "camp-turn", from: "road", to: "camp", area: { x: [40.5, 47], z: [-2.6, 2.6] }, begins: { x: 41, z: 0 }, settles: { x: 46.5, z: 0 } }],
  sources: [
    { id: "camp-firelight", object: "camp-fire", at: { ...FIRE, y: 0.8 }, colour: "#ff9a4a", strength: 7, reach: 9, states: { cold: 0 } },
    // The night sky's own light, where the bushes stand apart round the book.
    { id: "camp-book-light", at: { x: STONE.x - 0.4, z: STONE.z + 0.4, y: 2.2 }, colour: "#aebbe0", strength: 3.6, reach: 4.5, active: (ctx) => !ctx.solved("plan-heard") },
    ...DEVILS.filter((_, i) => i !== 1).map((d) => ({ id: `${d.id}-light`, object: d.id, at: { x: d.at.x, z: d.at.z - 0.6, y: 1.1 }, colour: "#cfd8c8", strength: 1.1, reach: 6, states: { asleep: 0, gone: 0 } })),
  ],
  shapes: [
    flat("camp-road", [47, SEAM.pond], [-VERGE, VERGE]),
    flat("camp-clearing", [48, 55.8], [-8.4, -VERGE]),
    flat("camp-corner", [47, 48], [-2.8, -VERGE]),
    flat("camp-path", [55.8, 59], [-7.2, -5.6]),
    flat("camp-hollow", [59, 63.6], [-7.2, -4.8]),
    flat("camp-neck", [61.2, 63.6], [-4.8, -VERGE]),
    ...BOUNDS,
    ...BUSHES,
    ...stone.shapes,
    // An old trunk under the bushes, along the road's edge.
    { id: "camp-trunk", at: [59.6, 0.2, -2.7], size: [2.7, 0.4, 0.4], colour: "#5d5044" },
    { id: "camp-birch", at: [50.3, 1.5, -7.1], size: [0.56, 3, 0.56], colour: "#8d8a7f" },
  ],
  land: {
    ground: [{ shapes: ["camp-road", "camp-clearing", "camp-corner", "camp-path", "camp-hollow", "camp-neck"], of: "meadow" }],
    patches: [
      { of: "sand", in: { line: [{ x: 50.6, z: -2.2 }, { x: 52.2, z: -4 }, { x: 53.4, z: -4.3 }], width: 2.6 } },
      { of: "sand", in: { line: [{ x: 51.6, z: -5.1 }, { x: 52.8, z: -3 }, { x: 54.9, z: -2.4 }], width: 1.5 } },
    ],
    roads: [
      { line: [{ x: 46, z: 0 }, { x: 58, z: 0.1 }, { x: 68, z: -0.1 }, { x: SEAM.pond, z: 0 }], width: ROAD },
      { line: [{ x: 53.4, z: -0.5 }, { x: 54.6, z: -3 }, { x: 55.6, z: -5.8 }, { x: 57.4, z: -6.5 }, { x: 59.4, z: -6.2 }, { x: 60.6, z: -5 }, { x: 61.8, z: -4.2 }, { x: 62.1, z: -2.4 }, { x: 63, z: -0.6 }], width: 0.75 },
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
      { shapes: ["camp-trunk"], of: "fallen-wood" },
      { shapes: BUSHES.map((s) => s.id), of: "bush" },
    ],
    places: { camp: { fog: 0.8, light: 2.6 } },
  },
  objects: [
    fire.object,
    ...devils.map((d) => d.object),
    stone.object,
    book.object,
  ],
  books: [book.book],
  paces: [{ id: "camp-creep", area: { x: [55.8, 63.6], z: [-7.2, -3.4] }, pace: "stealth", active: (ctx) => !ctx.solved("plan-heard") }],
  hazards: [{ id: "camp-watched", area: { x: [57.4, 66], z: [-3.4, VERGE] }, fail: "camp-seen", as: "capture", active: (ctx) => !ctx.solved("plan-heard") }],
  arrivals: [
    { id: "at-the-camp", area: { x: [42.6, 47], z: [-2.6, 2.6] }, act: () => ({ checkpoint: "camp-by-the-road" }) },
    {
      id: "camp-reached",
      area: { x: [50.8, 55.8], z: [-8.4, VERGE] },
      act: () => ({ stage: "camp-reached-fire", companions: Object.fromEntries(FIVE.map((id, i) => [id, { doing: "waiting" as const, place: { location: "camp", x: ROUND[i]![0], z: ROUND[i]![1] } }])), checkpoint: "camp-by-the-fire" }),
    },
    { id: "camp-voices", area: { x: [57, 63.6], z: [-7.2, -4.8] }, active: (ctx) => !ctx.solved("plan-heard"), act: () => ({ say: "camp-near" }) },
  ],
  moments: [
    {
      id: "camp-reached-fire",
      beats: [
        { seconds: 2.6, say: "camp-rest", walk: Object.fromEntries(FIVE.map((id, i) => [id, { x: ROUND[i]![0], z: ROUND[i]![1] }])) },
        { seconds: 3, say: "camp-eyes", elli: { face: { x: 60.4, z: 0, y: 0.7 } }, camera: { x: 60.3, z: 0 } },
      ],
    } satisfies MomentDef,
    {
      id: "camp-eyes-shut",
      beats: [
        { seconds: 0.9, say: "camp-shut", objects: shows("asleep", "awake", "awake"), elli: { face: { x: 60.4, z: 0, y: 0.7 } } },
        { seconds: 0.9, objects: shows("asleep", "asleep", "awake") },
        { seconds: 1.1, objects: shows("asleep", "asleep", "asleep") },
        { seconds: 1.8, say: "camp-empty", objects: shows("gone", "gone", "gone") },
      ],
    } satisfies MomentDef,
  ],
  encounters: [{ id: "plan-heard", area: { x: [48, 66], z: [-8.4, VERGE] } }],
  checkpoints: [
    { id: "camp-by-the-road", location: "camp", at: { x: 47.4, z: 0 } },
    { id: "camp-by-the-fire", location: "camp", at: { x: 55, z: 0 } },
    { id: "camp-by-the-stone", location: "camp", at: { x: 60, z: -6.3 } },
  ],
};
