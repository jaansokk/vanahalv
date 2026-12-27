// The camp by the road at night, and the road on in the morning. The five stop at the fire. Farther on
// three devils sit on the road, where it goes between bushes, and talk. A trodden path goes round
// behind the bushes to a stump with a book on it, near enough to hear them: it is what they say. Read
// to its end, their eyes shut, the road is empty, and it is morning.
//
// Seen from above from x 46.5 on. The road runs along z 0. The clearing is x 48 to 56.4 behind it, the
// path x 56.4 to 60.4 at z -5.7, the hollow with the stump x 60.4 to 63.4, open to the road beside the devils.

import { placeBook, placeMade, type MomentDef, type Outcome, type ShapeDef } from "@vanahalv/level";
import type { Scene } from "./scene";
import { FIVE } from "./six";
import { ROAD, SEAM } from "./way";

const EARTH = "#4f5140";
/** Half the ground of the road between its bushes. */
const VERGE = 1.9;
const FIRE = { x: 53, z: -4.3 } as const;
export const STUMP = { x: 61.2, z: -5.7 } as const;
const STUMP_TOP = 0.46;

const flat = (id: string, x: readonly [number, number], z: readonly [number, number]): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, -0.5, (z[0] + z[1]) / 2], size: [x[1] - x[0], 1, z[1] - z[0]], colour: EARTH });
const bound = (id: string, x: readonly [number, number], z: readonly [number, number]): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, 2, (z[0] + z[1]) / 2], size: [x[1] - x[0], 4, z[1] - z[0]], colour: EARTH });

const BOUNDS: readonly ShapeDef[] = [
  bound("camp-turn-north", [40.5, 48], [-2.8, -2.6]),
  bound("camp-turn-south", [40.5, 47], [2.6, 2.8]),
  bound("camp-south-step", [46.9, 47.1], [VERGE, 2.8]),
  bound("camp-south", [47, SEAM.pond], [VERGE, VERGE + 0.2]),
  bound("camp-west", [47.8, 48], [-7.4, -2.6]),
  bound("camp-north", [47.8, 56.6], [-7.6, -7.4]),
  bound("camp-north-east", [56.4, 56.6], [-7.6, -6.6]),
  // The bushes between the path and the road.
  bound("camp-hedge", [56.4, 60.4], [-4.8, -VERGE]),
  bound("camp-path-north", [56.4, 63.6], [-6.8, -6.6]),
  bound("camp-hollow-east", [63.4, 63.6], [-6.8, -VERGE]),
  bound("camp-north-road", [63.4, SEAM.pond], [-VERGE - 0.2, -VERGE]),
  bound("camp-seam-north", [75.8, 76], [-9, -VERGE]),
  bound("camp-seam-south", [75.8, 76], [VERGE, 9]),
];

/** The three, close together across the road, the first to shut its eyes first. */
const DEVILS = [
  { id: "camp-devil-one", at: { x: 61.9, z: -1.05 }, yaw: 350 },
  { id: "camp-devil-two", at: { x: 62.5, z: 0 }, yaw: 335 },
  { id: "camp-devil-three", at: { x: 61.8, z: 1.05 }, yaw: 5 },
] as const;
const devils = DEVILS.map((d) => placeMade("night-devil", { ...d, name: "dark-hump", location: "camp", state: "awake" }));
const shows = (...states: readonly string[]) => Object.fromEntries(DEVILS.map((d, i) => [d.id, { state: states[i]! }]));

const fire = placeMade("open-hearth", { id: "camp-fire", name: "camp-fire", location: "camp", at: FIRE, yaw: 30, state: "lit" });

const book = placeBook({
  id: "camp-book",
  name: "book",
  location: "camp",
  at: { ...STUMP, y: STUMP_TOP },
  yaw: 60,
  passages: ["night-came", "into-a-pond", "bench-and-forest"],
  read: (): Outcome => ({
    stage: "camp-eyes-shut",
    solve: "plan-heard",
    objects: shows("gone", "gone", "gone"),
    companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }])),
    checkpoint: "camp-by-the-stump",
  }),
});

/** Where the five settle, round the fire. */
const ROUND = [[51.3, -3.6], [51.4, -5], [52.5, -6.1], [53.9, -6.1], [52, -2.6]] as const;

export const campScene: Scene = {
  text: {
    camp: ["Camp by the road", "Laager tee ääres"],
    "camp-fire": ["the fire", "lõke"],
    "dark-hump": ["a dark hump", "tume küür"],
    "camp-stump": ["the stump", "känd"],
    "camp-rest": ["The five stay by the fire. Farther on, somebody is talking in the dark.", "Viis jäävad lõkke äärde. Eespool räägib keegi pimedas."],
    "camp-eyes": ["Three pairs of eyes, close together, in the middle of the road.", "Kolm paari silmi, lähestikku, keset teed."],
    "camp-near": ["The voices are nearer here.", "Siin on hääled lähemal."],
    "camp-seen": ["All the eyes turn to Elli.", "Kõik silmad pöörduvad Elli poole."],
    "camp-shut": ["The eyes shut, one pair after another.", "Silmad sulguvad, paar paari järel."],
    "camp-empty": ["The road is empty.", "Tee on tühi."],
  },
  locations: [{ id: "camp", name: "camp", kind: "exterior", view: "iso", area: { x: [44, SEAM.pond], z: [-9, 9] } }],
  turns: [{ id: "camp-turn", from: "road", to: "camp", area: { x: [40.5, 47], z: [-2.6, 2.6] }, begins: { x: 41, z: 0 }, settles: { x: 46.5, z: 0 } }],
  sources: [
    { id: "camp-firelight", object: "camp-fire", at: { ...FIRE, y: 0.8 }, colour: "#ff9a4a", strength: 7, reach: 9 },
    ...DEVILS.map((d) => ({ id: `${d.id}-light`, object: d.id, at: { x: d.at.x, z: d.at.z - 0.6, y: 1.1 }, colour: "#cfd8c8", strength: 1.1, reach: 6, states: { asleep: 0, gone: 0 } })),
  ],
  shapes: [
    flat("camp-road", [47, SEAM.pond], [-VERGE, VERGE]),
    flat("camp-clearing", [48, 56.4], [-7.4, -VERGE]),
    flat("camp-path", [56.4, 60.4], [-6.6, -4.8]),
    flat("camp-hollow", [60.4, 63.4], [-6.6, -VERGE]),
    ...BOUNDS,
    { id: "camp-birch", at: [50, 1.5, -6.9], size: [0.56, 3, 0.56], colour: "#8d8a7f" },
  ],
  land: {
    ground: [{ shapes: ["camp-road", "camp-clearing", "camp-path", "camp-hollow"], of: "meadow" }],
    patches: [{ of: "sand", in: { at: FIRE, radius: 2.6 } }],
    roads: [
      { line: [{ x: 46, z: 0 }, { x: 58, z: 0.1 }, { x: 68, z: -0.1 }, { x: SEAM.pond, z: 0 }], width: ROAD },
      { line: [{ x: 49, z: -0.4 }, { x: 51, z: -2.2 }, { x: 55, z: -4.6 }, { x: 57, z: -5.7 }, { x: 61, z: -5.4 }, { x: 62.2, z: -3 }, { x: 62.6, z: -0.6 }], width: 0.7 },
    ],
    rises: [
      { line: [{ x: 44, z: -16, y: 1.4 }, { x: 58, z: -18, y: 2 }, { x: 72, z: -16, y: 1 }], spread: 9 },
      { line: [{ x: 44, z: -44, y: 6 }, { x: 80, z: -50, y: 7 }], spread: 30 },
    ],
    bounds: BOUNDS.map((s) => s.id),
    planting: [
      // The bushes the road goes through.
      { in: { x: [56.6, 60.2], z: [-4.6, -2.1] }, density: 90, mix: { bush: 1 }, size: [0.5, 0.85] },
      { in: [{ x: [56.4, 70], z: [2.4, 6] }, { x: [63.8, 71], z: [-7, -2.4] }], density: 45, mix: { bush: 1 }, size: [0.7, 1.3] },
      { in: [{ x: [42, 56], z: [2.6, 8] }, { x: [70, 86], z: [2.6, 7] }, { x: [70, 86], z: [-8, -2.6] }, { x: [44, 64], z: [-12, -7] }], density: 12, mix: { bush: 1 }, size: [0.6, 1.2] },
      { in: { x: [40, 86], z: [-34, -8.5] }, density: 5, mix: { pine: 5, birch: 3, spruce: 1 } },
      { in: { x: [40, 86], z: [6, 20] }, density: 1.4, mix: { birch: 1, bush: 3 } },
      { in: [{ x: [44, 86], z: [-13, 9] }], density: 34, mix: { "tall-grass": 1 } },
      { in: { x: [44, 86], z: [-14, 10] }, density: 1.6, mix: { stone: 3, "fallen-wood": 1 } },
    ],
    standing: [{ shapes: ["camp-birch"], of: "birch", size: 1.6 }],
    places: { camp: { fog: 0.8 } },
  },
  objects: [
    fire.object,
    ...devils.map((d) => d.object),
    { id: "camp-stump", name: "camp-stump", asset: "library:forest_tree_stump_moss", size: 0.7, location: "camp", at: STUMP },
    book.object,
  ],
  books: [book.book],
  paces: [{ id: "camp-creep", area: { x: [56.8, 60.6], z: [-6.6, -4.8] }, pace: "stealth", active: (ctx) => !ctx.solved("plan-heard") }],
  hazards: [{ id: "camp-watched", area: { x: [57.6, 66], z: [-3, VERGE] }, fail: "camp-seen", as: "capture", active: (ctx) => !ctx.solved("plan-heard") }],
  arrivals: [
    { id: "at-the-camp", area: { x: [42.6, 47], z: [-2.6, 2.6] }, act: () => ({ checkpoint: "camp-by-the-road" }) },
    {
      id: "camp-reached",
      area: { x: [50.4, 57], z: [-7.4, VERGE] },
      act: () => ({ say: "camp-rest", companions: Object.fromEntries(FIVE.map((id, i) => [id, { doing: "waiting" as const, place: { location: "camp", x: ROUND[i]![0], z: ROUND[i]![1] } }])), checkpoint: "camp-by-the-fire" }),
    },
    { id: "camp-eyes-ahead", area: { x: [55.8, 57.6], z: [-VERGE, VERGE] }, active: (ctx) => !ctx.solved("plan-heard"), act: () => ({ say: "camp-eyes" }) },
    { id: "camp-voices", area: { x: [57.6, 60.4], z: [-6.6, -4.8] }, active: (ctx) => !ctx.solved("plan-heard"), act: () => ({ say: "camp-near" }) },
  ],
  moments: [
    {
      id: "camp-eyes-shut",
      beats: [
        { seconds: 0.9, say: "camp-shut", objects: shows("asleep", "awake", "awake"), elli: { face: { x: 62.2, z: 0, y: 0.7 } } },
        { seconds: 0.9, objects: shows("asleep", "asleep", "awake") },
        { seconds: 1.1, objects: shows("asleep", "asleep", "asleep") },
        { seconds: 1.8, say: "camp-empty", objects: shows("gone", "gone", "gone") },
      ],
    } satisfies MomentDef,
  ],
  encounters: [{ id: "plan-heard", area: { x: [48, 66], z: [-7.4, VERGE] } }],
  checkpoints: [
    { id: "camp-by-the-road", location: "camp", at: { x: 47.4, z: 0 } },
    { id: "camp-by-the-fire", location: "camp", at: { x: 54.4, z: -2.4 } },
    { id: "camp-by-the-stump", location: "camp", at: { x: 61.6, z: -4.6 } },
  ],
};
