// The pond in the morning. The road goes down into it on one side and comes out on the other, and six
// flat stones lie round its rim. Whoever comes to it as six is swallowed. So Elli asks the five to
// wait by a willow stump, walks round it alone, and drains it: its gate is too heavy for her arms,
// but the long beam that lifts it reaches out over the grass, and her weight on its end is enough.
//
// The pond's middle is at POND. It brings its own square of ground, 9.8 m wide. The sluice stands in
// its outlet, on the far side from the camera, its beam along the road's way to over the grass beyond.

import { placeMade, type LevelContext, type Spot } from "@vanahalv/level";
import type { Scene } from "./scene";
import { FIVE } from "./six";
import { stretches } from "./stretch";
import { ROAD, SEAM } from "./way";

export const POND = { x: 88.2, z: 0 } as const;
const PLACE = "pond";
/** Half the pond's own square of ground, and half its water, along the road and across. */
const HALF = 4.9;
const WATER = { x: 2.85, z: 2.7 } as const;
/** Where the gate stands, and from where to where along the beam Elli can hang. */
const GATE = { x: POND.x - 1.55, z: -3.95 } as const;
const HANG = [4.55, 6.4] as const;
export const STUMP = { x: 80.6, z: -1.9 } as const;

const at = (x: number, z: number, y?: number): Spot => ({ x: POND.x + x, z: POND.z + z, ...(y === undefined ? {} : { y }) });

const pond = placeMade("six-pond", { id: "six-pond", name: "pond", location: PLACE, at: POND, state: "full" });
const sluice = placeMade("sluice-beam", { id: "sluice", name: "sluice", location: PLACE, at: { ...GATE, y: 0 }, state: "shut" });

const walk = stretches(
  "pond",
  [
    [SEAM.pond, 78.4, -3.2, 2.8],
    [78.4, 81.2, -4.6, 3.3],
    [81.2, 83.3, -5.6, 4.6],
    [83.3, 85.4, -6.3, 5.7],
    [85.4, 88.4, -7.5, 6.3],
    [88.4, 91.2, -6.7, 6],
    [91.2, 93.1, -5.9, 5.4],
    [93.1, 94.6, -5, 4],
    [94.6, SEAM.clearing, -3.4, 3],
  ],
  { x: [POND.x - HALF, POND.x + HALF], z: [-HALF, HALF] },
);

const asked = (ctx: LevelContext) => ctx.solved("pond-asked");
const drained = (ctx: LevelContext) => ctx.solved("pond-drained");
/** Whether the feet are `share` of the way out from the pond's middle to its shore, or nearer. */
const inWater = (p: Spot | null, share: number) => p !== null && Math.hypot((p.x - POND.x) / WATER.x, (p.z - POND.z) / WATER.z) < share;

/** Where the five wait, round the stump and off the road. */
const WAITS: Readonly<Record<string, Spot>> = {
  elder: { x: 81.9, z: -2.3 },
  middle: { x: 79.7, z: -3.1 },
  "elders-wife": { x: 80.9, z: -3.4 },
  "middles-wife": { x: 82.3, z: -3.7 },
  "youngests-wife": { x: 79.2, z: -2 },
};
/** By the stones, on the side towards the water: whoever comes first goes the furthest round. */
const STONES: Readonly<Record<string, Spot>> = {
  elder: at(2.5, -1.45),
  middle: at(-0.1, 2.85),
  "elders-wife": at(0.1, -2.85),
  "middles-wife": at(-2.5, 1.45),
  "youngests-wife": at(-2.5, -1.45),
};
const EYES = at(0.62, -1.2, -0.1);

/** The rim shuts over those who drink, as lids shut over an eye. */
const shut = { fail: "pond-had-room", as: "consequence", objects: { "six-pond": { state: "closing" } } } as const;

export const pondScene: Scene = {
  text: {
    pond: ["the pond", "tiik"],
    sluice: ["the sluice", "lüüs"],
    "willow-stump": ["the willow stump", "pajukänd"],
    "pond-thirst": ["“Water!” calls the eldest brother. They are all very thirsty.", "„Vesi!“ hüüab vanem vend. Kõigil on suur janu."],
    "pond-ask": ["Ask them to wait", "Palu neil oodata"],
    "pond-they-wait": ["The five sit back and wait by the stump.", "Viis jäävad kännu juurde ootama."],
    "pond-six-stones": ["There are six stones round the water, one for each of them.", "Vee ääres on kuus kivi, igaühele üks."],
    "pond-had-room": ["The pond had room for all six.", "Tiigis oli ruumi kõigile kuuele."],
    "pond-eyes": ["Two eyes open under the water. They look past Elli, at the others.", "Vee all avanevad kaks silma. Need vaatavad Ellist mööda, teiste poole."],
    "pond-takes-elli": ["The water shuts over Elli.", "Vesi sulgub Elli kohal."],
    "pond-they-follow": ["Behind her the five get up. They can't wait any longer.", "Tema selja taga tõusevad viis püsti. Nad ei jaksa enam oodata."],
    "lift-gate": ["Lift the gate", "Tõsta luuk üles"],
    "gate-too-heavy": ["The gate is too heavy for Elli. Its long beam creaks above the grass.", "Luuk on Elli jaoks liiga raske. Selle pikk hoob kriuksub rohu kohal."],
    "gate-comes-up": ["The beam sinks, and the gate comes up.", "Hoob vajub ja luuk kerkib."],
    "pond-runs-out": ["The pond runs out under the gate.", "Tiik jookseb luugi alt tühjaks."],
    "pond-dries": ["Something large and dark lies in the mud. Its eyes dry up.", "Mudas lebab midagi suurt ja tumedat. Selle silmad kuivavad ära."],
  },
  locations: [{ id: PLACE, name: "pond", kind: "exterior", view: "iso", area: { x: [SEAM.pond, SEAM.clearing], z: [-9, 9] } }],
  shapes: [
    ...walk.shapes,
    ...pond.shapes,
    // What Elli hangs from, where the beam is worn, and what keeps her from climbing up on it.
    { id: "pond-beam", at: [GATE.x + (HANG[0] + HANG[1]) / 2, 2.285, GATE.z], size: [HANG[1] - HANG[0], 0.23, 0.23], grip: "branch", undrawn: true },
    { id: "over-the-beam", at: [GATE.x + 5.4, 3.3, GATE.z], size: [2.6, 1, 0.5] },
    { id: "stump-body", at: [STUMP.x, 0.25, STUMP.z], size: [0.6, 0.5, 0.6], undrawn: true },
    { id: "pond-alder", at: [82.7, 1.5, -5.1], size: [0.3, 3, 0.3] },
  ],
  objects: [pond.object, sluice.object, { id: "willow-stump", name: "willow-stump", location: PLACE, at: STUMP, asset: "library:forest_tree_stump_moss", size: 0.8 }],
  interactions: [
    {
      id: "ask-at-the-pond",
      target: { object: "willow-stump" },
      reach: 2.6,
      prompt: "pond-ask",
      offered: (ctx) => ctx.world.carrying === null && !asked(ctx),
      act: () => ({
        say: "pond-they-wait",
        companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "waiting" as const, place: { location: PLACE, ...WAITS[id]! } }])),
        solve: "pond-asked",
        checkpoint: "by-the-stump",
      }),
    },
    {
      id: "lift-the-gate",
      target: { object: "sluice" },
      prompt: "lift-gate",
      gesture: "heave",
      offered: (ctx) => ctx.world.carrying === null && asked(ctx) && !drained(ctx),
      act: () => ({ say: "gate-too-heavy" }),
    },
  ],
  // It keeps those who run to the stones out of the water. Elli never comes this far with the five behind her.
  hazards: [{ id: "pond-water", area: { x: [POND.x - 2.1, POND.x + 2.1], z: [-2.1, 2.1] }, fail: "pond-takes-elli", active: (ctx) => !asked(ctx) }],
  arrivals: [
    { id: "pond-in-sight", area: { x: [77, 80], z: [-6, 6] }, act: () => ({ say: "pond-thirst" }) },
    { id: "six-at-the-pond", area: { x: [84.1, SEAM.clearing], z: [-9, 9] }, active: (ctx) => !asked(ctx), act: () => ({ stage: "six-drink", ...shut }) },
    { id: "eyes-open", area: { x: [83.7, 92.7], z: [-HALF, HALF] }, active: (ctx) => asked(ctx) && !drained(ctx), act: () => ({ say: "pond-eyes", objects: { "six-pond": { state: "watching" } } }) },
    {
      id: "into-the-water",
      area: { x: [POND.x - WATER.x, POND.x + WATER.x], z: [-WATER.z, WATER.z] },
      landed: true,
      active: (ctx) => !drained(ctx) && inWater(ctx.at, 0.9),
      act: () => ({ ...shut, fail: "pond-takes-elli" }),
    },
    // Alone she could go on. The five are too thirsty to be left with it there.
    { id: "on-without-them", area: { x: [95.2, SEAM.clearing], z: [-9, 9] }, active: (ctx) => asked(ctx) && !drained(ctx), act: () => ({ stage: "five-drink", ...shut }) },
    {
      id: "beam-pulled",
      hangs: "pond-beam",
      area: { x: [GATE.x + HANG[0] - 0.5, GATE.x + HANG[1] + 0.5], z: [GATE.z - 0.8, GATE.z + 0.8] },
      active: (ctx) => asked(ctx) && !drained(ctx),
      act: () => ({
        stage: "pond-drains",
        objects: { sluice: { state: "lifted" }, "six-pond": { state: "dry" } },
        companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }])),
        solve: "pond-drained",
        checkpoint: "past-the-pond",
      }),
    },
  ],
  moments: [
    {
      id: "six-drink",
      beats: [
        { seconds: 3, run: true, say: "pond-six-stones", walk: STONES, elli: { face: at(0, 0, 0) } },
        { seconds: 0.6, objects: { "six-pond": { state: "closing" } }, vanish: FIVE },
      ],
    },
    {
      id: "five-drink",
      beats: [
        { seconds: 1.4, say: "pond-they-follow", elli: { face: { ...STUMP, y: 1 } } },
        { seconds: 3.2, run: true, walk: STONES, elli: { face: at(0, 0, 0) } },
        { seconds: 0.6, objects: { "six-pond": { state: "closing" } }, vanish: FIVE },
      ],
    },
    {
      id: "pond-drains",
      beats: [
        { seconds: 1.4, say: "gate-comes-up", objects: { sluice: { state: "lifted" } }, elli: { face: { ...GATE, y: 0.5 } } },
        { seconds: 2.2, say: "pond-runs-out", objects: { "six-pond": { state: "draining" } }, elli: { face: at(-0.8, -2, -0.2) } },
        { seconds: 2.8, say: "pond-dries", objects: { "six-pond": { state: "dry" } }, elli: { face: EYES } },
      ],
    },
  ],
  encounters: [
    { id: "pond-asked", area: { x: [78, 84.1], z: [-9, 9] } },
    { id: "pond-drained", area: { x: [84.1, 94], z: [-9, 9] } },
  ],
  checkpoints: [
    { id: "to-the-pond", location: PLACE, at: { x: 78.2, z: 0.2 }, reach: { x: [77.4, 79.2], z: [-6, 6] } },
    { id: "by-the-stump", location: PLACE, at: { x: 82.6, z: 0.4 } },
    { id: "past-the-pond", location: PLACE, at: { x: 94.4, z: 0 } },
  ],
  land: {
    ground: [{ shapes: walk.ground, of: "meadow" }],
    bounds: [...walk.bounds, "over-the-beam"],
    gaps: [{ x: [POND.x - HALF, POND.x + HALF], z: [-HALF, HALF] }],
    patches: [
      { of: "forest", in: { x: [66, 85], z: [-40, -9] } },
      { of: "forest", in: { x: [91.5, 107], z: [-40, -8] } },
      { of: "sand", in: { line: [{ x: 74, z: 0 }, { x: 83.6, z: 0 }], width: 3.6 } },
      { of: "sand", in: { line: [{ x: 92.6, z: 0 }, { x: 99, z: 0 }], width: 3.6 } },
      // Below the dam it is always wet.
      { of: "mud", in: { line: [{ x: GATE.x, z: -5 }, { x: 87.2, z: -8 }, { x: 88.4, z: -13 }], width: 1.6 } },
    ],
    // As wide as the track over the pond's own ground where the two meet.
    roads: [
      { line: [{ x: SEAM.pond, z: 0 }, { x: 80, z: 0.15 }, { x: 81.6, z: 0 }], width: ROAD },
      { line: [{ x: 81.4, z: 0 }, { x: 83.7, z: 0 }], width: 1.5, ruts: true },
      { line: [{ x: 92.7, z: 0 }, { x: 94.4, z: 0 }], width: 1.5, ruts: true },
      { line: [{ x: 94.2, z: 0 }, { x: SEAM.clearing, z: 0 }], width: ROAD },
    ],
    rises: [
      // The fold the pond lies in: a bank on either side, and the wet ground going down between them.
      { line: [{ x: 68, z: -13, y: 1.4 }, { x: 78, z: -11.5, y: 2 }, { x: 82.5, z: -14, y: 1.8 }, { x: 84, z: -24, y: 1.6 }], spread: 7 },
      { line: [{ x: 95, z: -24, y: 2 }, { x: 95.5, z: -12, y: 2.2 }, { x: 104, z: -13, y: 1.8 }], spread: 7 },
      { line: [{ x: 87.2, z: -9.4, y: -0.5 }, { x: 88.4, z: -14, y: -1.1 }, { x: 90, z: -30, y: -1.8 }], spread: 4 },
    ],
    water: [{ in: { x: [85.9, 89.3], z: [-14.5, -9.6] }, y: -0.55 }],
    planting: [
      { in: [{ x: [66, 84.5], z: [-30, -5] }, { x: [92.5, 107], z: [-30, -5] }], density: 9, mix: { birch: 4, spruce: 3, alder: 2, pine: 1 } },
      { in: [{ x: [66, 82], z: [4, 16] }, { x: [92, 107], z: [4, 16] }], density: 4, mix: { birch: 2, alder: 2 } },
      { in: { line: [{ x: 87.4, z: -9 }, { x: 88.4, z: -14 }, { x: 90, z: -30 }], width: 9 }, density: 9, mix: { alder: 2, bush: 3 } },
      { in: [{ x: [70, 84], z: [-9, -3] }, { x: [92, 104], z: [-9, -3.4] }, { x: [74, 100], z: [3, 11] }], density: 16, mix: { bush: 1 }, size: [0.6, 1.2] },
      { in: [{ x: [72, 85], z: [-10, -3] }, { x: [85, 92], z: [-11, -6] }, { x: [91, 102], z: [-10, -3] }, { x: [72, 102], z: [2.8, 11] }], density: 130, mix: { "tall-grass": 1 } },
      { in: { x: [84.5, 91], z: [-15, -7.6] }, density: 160, mix: { reeds: 1 } },
      { in: [{ x: [70, 86], z: [-12, -3] }, { x: [90, 104], z: [-12, -3] }], density: 3, mix: { stone: 3, "fallen-wood": 1 } },
    ],
    standing: [{ shapes: ["pond-alder"], of: "alder", size: 1 }],
  },
};
