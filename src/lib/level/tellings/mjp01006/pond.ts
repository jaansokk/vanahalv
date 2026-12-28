// The pond in the morning. The road goes down into it on one side and comes out on the other, and six
// flat stones lie round its rim. Whoever comes to it as six is swallowed. So Elli asks the five to
// wait by a willow stump, walks round it alone, and drains it: its gate is too heavy for her arms,
// but the long beam that lifts it reaches out over the grass, and her weight on its end is enough.
//
// The pond's middle is at POND. It brings its own square of solid ground, 9.8 m wide, which the scene's
// grass covers up to its stones. The sluice stands in its outlet, on the far side from the camera, its
// beam along the road's way to over the grass beyond.

import { placeMade, type Area, type LevelContext, type ShapeDef, type Spot } from "@vanahalv/level";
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
export const STUMP = { x: 81.3, z: -1.95 } as const;

const at = (x: number, z: number, y?: number): Spot => ({ x: POND.x + x, z: POND.z + z, ...(y === undefined ? {} : { y }) });

const pond = placeMade("six-pond-sunk", { id: "six-pond", name: "pond", location: PLACE, at: POND, state: "full" });
const sluice = placeMade("sluice-beam", { id: "sluice", name: "sluice", location: PLACE, at: { ...GATE, y: 0 }, state: "shut" });
/** Right under the beam's end, to step up on and jump from. The beam is over it and not over the grass before or behind, which is hard to tell from above. */
export const BEAM_STONE = { x: GATE.x + 5.55, z: GATE.z } as const;
const beamStone = placeMade("stone-seat", { id: "beam-stone", name: "beam-stone", location: PLACE, at: BEAM_STONE, yaw: 12, state: "low" });

const stump = placeMade("willow-stump", { id: "willow-stump", name: "willow-stump", location: PLACE, at: STUMP });

const walk = stretches(
  "pond",
  [
    [SEAM.pond, 78.4, -5, 5],
    [78.4, 81.2, -4.8, 4],
    [81.2, 83.3, -5.6, 4.6],
    [83.3, 85.4, -6.3, 5.7],
    [85.4, 88.4, -7.5, 6.3],
    [88.4, 91.2, -6.7, 6],
    [91.2, 93.1, -5.9, 5.4],
    [93.1, 94.8, -5.2, 4.2],
    [94.8, SEAM.clearing, -5, 5],
  ],
  { x: [POND.x - HALF, POND.x + HALF], z: [-HALF, HALF] },
);

/** The grass round it, within the pond's own solid ground. */
const turf = ([[-HALF, -3.1, -HALF, HALF], [3.1, HALF, -HALF, HALF], [-3.1, 3.1, 2.9, HALF], [-3.1, -2.28, -HALF, -2.9], [-0.82, 3.1, -HALF, -2.9]] as const).map(([x0, x1, z0, z1], i): ShapeDef => ({
  id: `pond-turf-${i}`,
  at: [POND.x + (x0 + x1) / 2, -0.4, (z0 + z1) / 2],
  size: [x1 - x0, 0.8, z1 - z0],
}));
/** Where no ground is drawn over the pond and its outlet: nested, so that they are about as round as it is. */
const open = ([[-3.1, 3.1, -1.2, 1.2], [-2.8, 2.8, -2, 2], [-2.26, 2.26, -2.65, 2.65], [-1.6, 1.6, -3.05, 3.05], [-2.28, -0.82, -4.86, -2.4]] as const).map(
  ([x0, x1, z0, z1]): Area => ({ x: [POND.x + x0, POND.x + x1], z: [z0, z1] }),
);

const asked = (ctx: LevelContext) => ctx.solved("pond-asked");
const drained = (ctx: LevelContext) => ctx.solved("pond-drained");
/** Whether the feet are `share` of the way out from the pond's middle to its shore, or nearer. */
const inWater = (p: Spot | null, share: number) => p !== null && Math.hypot((p.x - POND.x) / WATER.x, (p.z - POND.z) / WATER.z) < share;

/** Where the five wait, round the stump and off the road. */
const WAITS: Readonly<Record<string, Spot>> = {
  elder: { x: 82.5, z: -2.3 },
  middle: { x: 80.4, z: -3 },
  "elders-wife": { x: 81.5, z: -3.4 },
  "middles-wife": { x: 82.6, z: -3.9 },
  "youngests-wife": { x: 79.9, z: -2 },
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
    "by-the-pond": ["By the pond", "Tiigi ääres"],
    pond: ["the pond", "tiik"],
    sluice: ["the sluice", "lüüs"],
    "willow-stump": ["the willow stump", "pajukänd"],
    "pond-thirst": ["“Water!” calls the eldest brother. They are all very thirsty.", "„Vesi!“ hüüab vanem vend. Kõigil on suur janu."],
    "ask-to-wait": ["Ask them to wait", "Palu neil oodata"],
    "pond-they-wait": ["The five wait by the stump.", "Viis jäävad kännu juurde ootama."],
    "pond-six-stones": ["There are six stones round the water, one for each of them.", "Vee ääres on kuus kivi, igaühele üks."],
    "pond-had-room": ["The pond had room for all six.", "Tiigis oli ruumi kõigile kuuele."],
    "pond-eyes": ["Two eyes open under the water. They look past Elli, at the others.", "Vee all avanevad kaks silma. Need vaatavad Ellist mööda, teiste poole."],
    "pond-takes-elli": ["The water shuts over Elli.", "Vesi sulgub Elli kohal."],
    "pond-they-follow": ["Behind her the five get up. They can't wait any longer.", "Tema selja taga tõusevad viis püsti. Nad ei jaksa enam oodata."],
    "lift-gate": ["Lift the gate", "Tõsta luuk üles"],
    "gate-too-heavy": ["The gate is too heavy for Elli. Its long beam creaks above a flat stone in the grass.", "Luuk on Elli jaoks liiga raske. Selle pikk hoob kriuksub lapiku kivi kohal."],
    "beam-stone": ["a flat stone", "lapik kivi"],
    "gate-comes-up": ["The beam sinks, and the gate comes up.", "Hoob vajub ja luuk kerkib."],
    "pond-runs-out": ["The pond runs out under the gate.", "Tiik jookseb luugi alt tühjaks."],
    "pond-dries": ["Something large and dark lies in the mud. Its eyes dry up.", "Mudas lebab midagi suurt ja tumedat. Selle silmad kuivavad ära."],
  },
  locations: [{ id: PLACE, name: "by-the-pond", kind: "exterior", view: "iso", area: { x: [SEAM.pond, SEAM.clearing], z: [-9, 9] } }],
  shapes: [
    ...walk.shapes,
    ...pond.shapes,
    ...turf,
    // What Elli hangs from, where the beam is worn, and what keeps her from climbing up on it.
    { id: "pond-beam", at: [GATE.x + (HANG[0] + HANG[1]) / 2, 2.285, GATE.z], size: [HANG[1] - HANG[0], 0.23, 0.23], grip: "branch", undrawn: true },
    { id: "over-the-beam", at: [GATE.x + 5.4, 3.3, GATE.z], size: [2.6, 1, 0.5] },
    { id: "pond-alder", at: [79.3, 1.5, -4.2], size: [0.3, 3, 0.3] },
  ],
  objects: [pond.object, sluice.object, stump.object, beamStone.object],
  interactions: [
    {
      id: "ask-at-the-pond",
      target: { object: "willow-stump" },
      reach: 3.6,
      prompt: "ask-to-wait",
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
      reach: 1.8,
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
        { seconds: 3, run: true, say: "pond-six-stones", walk: STONES, elli: { face: at(0, 0, 0) }, camera: at(0, 0) },
        { seconds: 0.6, objects: { "six-pond": { state: "closing" } }, vanish: FIVE },
      ],
    },
    {
      id: "five-drink",
      beats: [
        { seconds: 1.4, say: "pond-they-follow", elli: { face: { ...STUMP, y: 1 } } },
        { seconds: 3.2, run: true, walk: STONES, elli: { face: at(0, 0, 0) }, camera: at(0, 0) },
        { seconds: 0.6, objects: { "six-pond": { state: "closing" } }, vanish: FIVE },
      ],
    },
    {
      id: "pond-drains",
      beats: [
        { seconds: 1.4, say: "gate-comes-up", objects: { sluice: { state: "lifted" } }, elli: { face: { ...GATE, y: 0.5 } } },
        { seconds: 2.2, say: "pond-runs-out", objects: { "six-pond": { state: "draining" } }, elli: { face: at(-0.8, -2, -0.2) }, camera: at(0, 0) },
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
    { id: "past-the-pond", location: PLACE, at: { x: 95.2, z: 0 } },
  ],
  land: {
    // A thinner mist than a morning has, so that the stone under the beam shows from the gate.
    places: { [PLACE]: { mist: 0.4, fog: 0.6, light: 1.4 } },
    ground: [{ shapes: [...walk.ground, ...turf.map((s) => s.id)], of: "meadow" }],
    bounds: [...walk.bounds, "over-the-beam"],
    borders: [{ along: walk.bounds }],
    gaps: open,
    patches: [
      { of: "forest", in: { line: [{ x: 73, z: -18 }, { x: 81, z: -18 }, { x: 86, z: -36 }], width: 17 } },
      { of: "forest", in: { line: [{ x: 101.5, z: -14 }, { x: 109, z: -36 }], width: 12 } },
      { of: "forest", in: { line: [{ x: 76, z: 18 }, { x: 96, z: 18 }], width: 17 } },
      // The wet ground, where sedge grows and no meadow.
      { of: "mud", in: { line: [{ x: 90.5, z: -13.5 }, { x: 94, z: -20 }, { x: 99, z: -36 }], width: 8 } },
      { of: "sand", in: { line: [{ x: 74, z: 0 }, { x: 83.6, z: 0 }], width: 3.6 } },
      { of: "sand", in: { line: [{ x: 92.6, z: 0 }, { x: 99, z: 0 }], width: 3.6 } },
      // Trodden bare round the stone, by all who ever hung on the beam.
      { of: "sand", in: { at: { x: BEAM_STONE.x, z: BEAM_STONE.z }, radius: 1 } },
      // Below the dam it is always wet.
      { of: "mud", in: { line: [{ x: GATE.x, z: -5 }, { x: 87.6, z: -8 }, { x: 90.4, z: -13 }], width: 1.6 } },
    ],
    // As wide as the track over the pond's own ground where the two meet.
    roads: [
      { line: [{ x: SEAM.pond, z: 0 }, { x: 80, z: 0.15 }, { x: 81.6, z: 0 }], width: ROAD },
      { line: [{ x: 81.4, z: 0 }, { x: 85, z: 0 }], width: 1.5, ruts: true },
      { line: [{ x: 91.4, z: 0 }, { x: 94.4, z: 0 }], width: 1.5, ruts: true },
      { line: [{ x: 94.2, z: 0 }, { x: SEAM.clearing, z: 0 }], width: ROAD },
    ],
    rises: [
      // The fold the pond lies in: a bank on either side, and the wet ground going down between them,
      // the way the sun comes up, so that nothing tall stands between it and the water.
      { line: [{ x: 76, z: -13, y: 1.2 }, { x: 81.5, z: -13.5, y: 1.9 }, { x: 85, z: -22, y: 1.9 }, { x: 88, z: -34, y: 1.5 }], spread: 6 },
      { line: [{ x: 98.5, z: -11.5, y: 1.9 }, { x: 102, z: -20, y: 2.1 }, { x: 107, z: -34, y: 1.6 }], spread: 5.5 },
      { line: [{ x: 88, z: -9.6, y: -0.5 }, { x: 90.6, z: -14, y: -1.1 }, { x: 98, z: -34, y: -1.6 }], spread: 4 },
    ],
    water: [{ in: { x: [87, 91.6], z: [-14.6, -9.8] }, y: -0.55 }, { in: { x: [89.6, 95.4], z: [-22, -15.2] }, y: -0.95 }],
    // None of it further out than the picture reaches, or the sun has to pass.
    planting: [
      // The wood on either side, thick where it comes up to the road, and spruces behind it.
      { in: [{ line: [{ x: 74, z: -9.5 }, { x: 80, z: -10.5 }, { x: 83, z: -21 }], width: 8.5 }, { line: [{ x: 98, z: -7.6 }, { x: 101.5, z: -14 }, { x: 104, z: -21 }], width: 7 }], density: 34, mix: { birch: 4, alder: 4, spruce: 2 }, size: [0.7, 1.1] },
      { in: { line: [{ x: 71, z: -18 }, { x: 79, z: -19 }, { x: 84, z: -22 }], width: 7 }, density: 14, mix: { spruce: 5, birch: 2 } },
      { in: [{ x: [67, 82], z: [7, 17] }, { x: [95, 107], z: [7, 17] }], density: 5, mix: { birch: 2, alder: 2 }, size: [0.7, 1] },
      // Willow bushes down the wet strip and along the edge of the grass.
      { in: { line: [{ x: 88, z: -9.4 }, { x: 90.6, z: -14 }, { x: 95, z: -25 }], width: 10 }, density: 22, mix: { bush: 1 }, size: [0.7, 1.3] },
      { in: [{ x: [73, 85.4], z: [-9, -3.4] }, { x: [90.6, 101], z: [-9, -3.4] }, { x: [73, 101], z: [3, 11] }], density: 34, mix: { bush: 1 }, size: [0.55, 1.15] },
      { in: [{ x: [73, 86], z: [-9.5, -3.2] }, { x: [90, 101], z: [-9.5, -3.2] }, { x: [73, 101], z: [2.8, 10] }], density: 260, mix: { "tall-grass": 1 }, size: [0.7, 1.3] },
      // Sedge, and reeds where the water stands.
      { in: { line: [{ x: 86, z: -8.6 }, { x: 91, z: -12 }, { x: 95, z: -22 }], width: 8 }, density: 260, mix: { "tall-grass": 1 }, size: [0.9, 1.5] },
      { in: [{ x: [85.6, 92.6], z: [-15.6, -8.6] }, { x: [88.6, 96.4], z: [-23, -14.6] }], density: 260, mix: { reeds: 1 } },
      { in: [{ x: [72, 86], z: [-12, -3] }, { x: [90, 104], z: [-12, -3] }, { x: [74, 100], z: [3, 10] }], density: 5, mix: { stone: 3, "fallen-wood": 1 }, size: [0.4, 0.9] },
    ],
    standing: [{ shapes: ["pond-alder"], of: "alder", size: 1 }],
  },
};
