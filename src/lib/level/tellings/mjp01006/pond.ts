// The mill pond in the evening. A brook comes in out of the wood and fills it behind an old wooden dam, the
// road goes by on the near side, and below the dam the brook goes under it in a pipe of well rings. Whoever comes to the water as
// six kneels, goes clear as ice, melts and runs into it. So Elli asks the five to wait by a willow stump,
// goes on alone, and empties it: its gate is too heavy for her arms, but the long beam that lifts it
// reaches out over the grass, and sinks for as long as she hangs from it.
//
// The pond brings the ground it lies in, whose bank goes down under the water, and the dam stands at
// its east end, the gate at GATE with the beam towards the road (../../../made/things/millpond.ts and
// milldam.ts). All the rest is the level's own ground, which rises a little over the pipe (culvert.ts).

import { placeMade, type Area, type LevelContext, type ShapeDef, type Spot } from "@vanahalv/level";
import { BED, CULVERT as RINGS, MOUTH } from "../../../made/things/culvert";
import { BELOW, BROOK_ON, CROSSING, FOOTPRINT, HANG, downstream } from "../../../made/things/milldam";
import { BRINGS, GATE as GATE_AT, RUNS_OUT, STONES, WATER, kneelers, openings, outOf, shoreAt } from "../../../made/things/millpond";
import type { Scene } from "./scene";
import { FIVE } from "./six";
import { stretches } from "./stretch";
import { ROAD, SEAM } from "./way";

export const POND = { x: 85.7, z: -4.4 } as const;
const PLACE = "pond";
const at = (x: number, z: number, y?: number): Spot => ({ x: POND.x + x, z: POND.z + z, ...(y === undefined ? {} : { y }) });
/** Where the gate stands, and the middle of where Elli can hang from its beam. */
export const GATE = { x: POND.x + GATE_AT.x, z: POND.z + GATE_AT.z } as const;
const HELD = { x: GATE.x, z: GATE.z + (HANG.from + HANG.to) / 2 } as const;
export const STUMP = { x: 79.8, z: -2 } as const;
/** An old millstone right under the beam's end, to step up on and jump from: the beam is over it and not over the grass before or behind, which is hard to tell from above. */
export const BEAM_STONE = HELD;

const BEAM = "pond-beam";
const pond = placeMade("mill-pond", { id: "mill-pond", name: "pond", location: PLACE, at: { ...at(0, 0), y: 0 }, state: "full" });
const dam = placeMade("mill-dam", { id: "sluice", name: "sluice", location: PLACE, at: { ...GATE, y: 0 }, state: "shut" });
const beamStone = placeMade("old-millstone", { id: "beam-stone", name: "beam-stone", location: PLACE, at: { ...BEAM_STONE, y: 0 }, yaw: 24 });
const stump = placeMade("willow-stump", { id: "willow-stump", name: "willow-stump", location: PLACE, at: STUMP });

/** The square of ground the pond brings. */
const OWN: Area = { x: [POND.x + BRINGS.x[0], POND.x + BRINGS.x[1]], z: [POND.z + BRINGS.z[0], POND.z + BRINGS.z[1]] };
/** The middle of the pipe that the brook goes through under the road. */
export const PIPE = { x: GATE.x + CROSSING.x, z: GATE.z + CROSSING.z } as const;
/** From where to where the road goes up to it, is level over it, and comes down again, between its two edges there. */
const OVER = { from: OWN.x[1], up: PIPE.x - 0.9, down: PIPE.x + 0.9, to: 96.2, z: [PIPE.z - RINGS.road, PIPE.z + RINGS.road] } as const;
const culvert = placeMade("road-culvert", { id: "culvert", name: "culvert", location: PLACE, at: { ...PIPE, y: 0 } });
/** The culvert in a save from before there was one. */
export const CULVERT = { place: { location: PLACE, ...PIPE, y: 0 }, state: culvert.object.state ?? "rest", yaw: 0 };

const walk = stretches(
  "pond",
  [
    [SEAM.pond, 78.4, -5, 5],
    [78.4, 79.6, -4.6, 4.7],
    [79.6, OWN.x[0], -4.9, 4.4],
    [OWN.x[0], 83, -5.9, 4.7],
    [83, 85.8, -7.2, 5.2],
    [85.8, 88.6, -7.2, 4.8],
    [88.6, OVER.from, GATE.z + 0.6, 4.2],
  ],
  OWN,
);
const beyond = stretches("pond-east", [[OVER.to, SEAM.clearing, -5, 5]]);
/** The bounds along the sides of both. */
const edges = [...walk.shapes.filter((s) => walk.bounds.includes(s.id)), ...beyond.shapes.filter((s) => beyond.bounds.includes(s.id))];

/** A slope from one height to another: along the road, or with `along` "z" along the brook. */
function slope(id: string, along: "x" | "z", from: readonly [at: number, y: number], to: readonly [at: number, y: number], across: readonly [number, number]): ShapeDef {
  const [high, low] = from[1] > to[1] ? [from, to] : [to, from];
  const [run, rise, thick] = [Math.abs(low[0] - high[0]), high[1] - low[1], 0.5];
  const long = Math.hypot(run, rise);
  const down = Math.sign(low[0] - high[0]);
  // Its middle, half its thickness in from the top, square to it.
  const [mid, y, side] = [(high[0] + low[0]) / 2 - (down * rise * thick) / 2 / long, (high[1] + low[1]) / 2 - (run * thick) / 2 / long, (across[0] + across[1]) / 2];
  const wide = across[1] - across[0];
  return {
    id,
    at: along === "x" ? [mid, y, side] : [side, y, mid],
    size: along === "x" ? [long, thick, wide] : [wide, thick, long],
    slope: { down: `${down > 0 ? "+" : "-"}${along}`, degrees: (Math.atan2(rise, run) * 180) / Math.PI },
  };
}
const road: ShapeDef[] = [
  slope("over-up", "x", [OVER.from, 0], [OVER.up, RINGS.crest], OVER.z),
  { id: "over-the-pipe", at: [PIPE.x, RINGS.crest - 0.05, PIPE.z], size: [OVER.down - OVER.up, 0.1, OVER.z[1] - OVER.z[0]] },
  slope("over-down", "x", [OVER.down, RINGS.crest], [OVER.to, 0], OVER.z),
];
/** The brook's bed, before the pipe and after it. Nobody gets down there. */
const bed: ShapeDef[] = [
  { id: "bed-by-the-dam", at: [92.7, BELOW - 0.52, -3], size: [1.4, 1, 1.2] },
  slope("bed-before", "z", [-2.4, BELOW - 0.02], [PIPE.z - RINGS.bed, BED], [PIPE.x - 0.8, PIPE.x + 0.8]),
  { id: "bed-after", at: [PIPE.x, BED - 0.5, PIPE.z + RINGS.bed + 0.7], size: [1.6, 1, 1.4] },
];
/** Along both sides of the road there, and across what is wider before and after. */
const roadBounds = [
  ...OVER.z.map((z, i) => [OVER.from, OVER.to, z - (i === 0 ? 0.2 : 0), z + (i === 0 ? 0 : 0.2)] as const),
  ...[OVER.from, OVER.to - 0.2].flatMap((x) => [[x, x + 0.2, -9, OVER.z[0]], [x, x + 0.2, OVER.z[1], 9]] as const),
].map(([x0, x1, z0, z1], i): ShapeDef => ({ id: `over-bound-${i}`, at: [(x0 + x1) / 2, 1.4, (z0 + z1) / 2], size: [x1 - x0, 4.6, z1 - z0] }));

const asked = (ctx: LevelContext) => ctx.solved("pond-asked");
const drained = (ctx: LevelContext) => ctx.solved("pond-drained");
/** How far her feet are out from the shore, below 0 over the water. */
const out = (p: Spot | null) => (p === null ? Infinity : outOf(p.x - POND.x, p.z - POND.z));

/** Where the five wait, off the road in a half ring behind the stump, so that each can get to their place whoever stands already. */
const WAITS: Readonly<Record<string, Spot>> = {
  elder: { x: 81.2, z: -1.6 },
  middle: { x: 80.9, z: -2.8 },
  "middles-wife": { x: 79.8, z: -3.4 },
  "elders-wife": { x: 78.7, z: -2.8 },
  "youngests-wife": { x: 78.4, z: -1.6 },
};
/** Which of the flat stones by the water each kneels on: whoever walks first goes the furthest round, so that none has another in the way. The one nearest the dam is left for Elli. */
const KNEELS: Readonly<Record<string, number>> = { elder: 1, middle: 2, "elders-wife": 3, "middles-wife": 5, "youngests-wife": 4 };
const each = <T>(of: (id: string) => T): Record<string, T> => Object.fromEntries(FIVE.map((id) => [id, of(id)]));
const stones = each((id) => at(kneelers[KNEELS[id]!]!.x, kneelers[KNEELS[id]!]!.z));
/** Where the water takes them in: straight down the bank from each. */
const into = each((id) => at(...shoreAt(STONES.turns[KNEELS[id]!]!, -0.75), WATER));
const middle = at(-0.5, 0.2, WATER);

/**
 * They walk to the water and kneel to it, and drink a while. Those who came first go clear as ice from the feet up while
 * the others still come, and the ice takes those at the end of their way. Then they melt, all at once, and run down into it, and
 * it closes over them.
 */
const drinking = (walking: number) =>
  [
    { seconds: walking, walk: stones, face: each(() => middle), does: each(() => "drink"), elli: { face: middle }, camera: at(-0.6, 0.6) },
    { seconds: 1.7, clear: FIVE.slice(0, 3) },
    { seconds: 1.7, clear: FIVE.slice(3) },
    { seconds: 3.3, melt: into },
    { seconds: 1 },
  ] as const;

const mistake = { fail: true, as: "consequence" } as const;

/** The brook below the dam, down to the pipe and on from it, as lines of the level's. */
const brook = BROOK_ON.map(([x, z]) => ({ x: GATE.x + x, z: GATE.z + z, y: downstream(z) - 0.16 }));
const [before, after] = [brook.filter((s) => s.z < PIPE.z), brook.filter((s) => s.z > PIPE.z)];
const flat = (line: readonly { x: number; z: number }[]): Spot[] => line.map(({ x, z }) => ({ x, z }));

export const pondScene: Scene = {
  text: {
    "by-the-pond": ["By the pond", "Tiigi ääres"],
    pond: ["the pond", "tiik"],
    sluice: ["the sluice", "lüüs"],
    culvert: ["the culvert", "truup"],
    "willow-stump": ["the willow stump", "pajukänd"],
    "ask-to-wait": ["Ask them to wait", "Palu neil oodata"],
    "lift-gate": ["Lift the gate", "Tõsta luuk üles"],
    "beam-stone": ["an old millstone", "vana veskikivi"],
    "jump-for-beam": ["Jump for the beam", "Hüppa ja haara palgist"],
  },
  locations: [{ id: PLACE, name: "by-the-pond", kind: "exterior", view: "iso", area: { x: [SEAM.pond, SEAM.clearing], z: [-9, 9] } }],
  shapes: [
    ...walk.shapes,
    ...pond.shapes,
    ...road,
    ...bed,
    ...roadBounds,
    ...beyond.shapes,
    // What Elli hangs from, where the beam is worn, and what keeps her from climbing up on it.
    { id: BEAM, at: [HELD.x, HANG.top - 0.1, HELD.z], size: [0.2, 0.2, HANG.to - HANG.from], grip: "branch", undrawn: true },
    { id: "over-the-beam", at: [HELD.x, 3.35, HELD.z - 0.2], size: [0.5, 1, 1.7] },
  ],
  objects: [
    // While she hangs there the gate is up and the pond runs out, and fills again if she lets go.
    { ...pond.object, pulled: { by: BEAM, states: { full: "draining", watching: "draining" } } },
    { ...dam.object, pulled: { by: BEAM, states: { shut: "lifted", jammed: "emptied" }, part: "beam" } },
    culvert.object,
    stump.object,
    beamStone.object,
  ],
  interactions: [
    {
      id: "ask-at-the-pond",
      target: { object: "willow-stump" },
      reach: 3.6,
      prompt: "ask-to-wait",
      offered: (ctx) => ctx.world.carrying === null && !asked(ctx),
      act: () => ({
        companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "waiting" as const, place: { location: PLACE, ...WAITS[id]! } }])),
        solve: "pond-asked",
        checkpoint: "by-the-stump",
      }),
    },
    {
      // She gets it up by a finger's breadth, and the beam over the grass dips and swings back.
      id: "lift-the-gate",
      // Her hands go to its near edge, from the bank: within the bound that keeps her out of the water there.
      target: { place: { location: PLACE, x: GATE.x + 0.13, y: 0.42, z: GATE.z + 0.46 } },
      reach: 2.2,
      prompt: "lift-gate",
      gesture: "heave",
      offered: (ctx) => ctx.world.carrying === null && asked(ctx) && !drained(ctx),
      act: () => ({ stage: "gate-tried" }),
    },
    {
      // How far out and how high the beam is can't be told from above, so by its end she can ask for it.
      id: "jump-for-the-beam",
      target: { place: { location: PLACE, ...BEAM_STONE, y: 0.15 } },
      reach: 2.1,
      prompt: "jump-for-beam",
      jumps: true,
      offered: (ctx) => ctx.world.carrying === null && asked(ctx) && !drained(ctx),
      act: () => ({}),
    },
  ],
  arrivals: [
    {
      id: "six-at-the-pond",
      area: { x: [80, SEAM.clearing], z: [-9, 9] },
      active: (ctx) => !asked(ctx) && ctx.at !== null && (ctx.at.x > 85 || out(ctx.at) < 1),
      act: () => ({ stage: "six-drink", ...mistake }),
    },
    { id: "eyes-open", area: { x: [82.6, OVER.from], z: [-9, 9] }, active: (ctx) => asked(ctx) && !drained(ctx), act: () => ({ objects: { "mill-pond": { state: "watching" } } }) },
    {
      id: "into-the-water",
      area: OWN,
      landed: true,
      // Not at a slip of the foot: she is in it to her shins.
      active: (ctx) => !drained(ctx) && out(ctx.at) < -0.8,
      act: () => ({ stage: "elli-melts", ...mistake }),
    },
    // Alone she could go on. The five are too thirsty to be left with it there. Not before she is over
    // the brook: whoever looks round the dam from there isn't leaving them. It waits until she stands,
    // so it reaches further into the clearing than she can jump.
    { id: "on-without-them", area: { x: [OVER.to - 0.6, SEAM.clearing + 5], z: [-9, 9] }, active: (ctx) => asked(ctx) && !drained(ctx), act: () => ({ stage: "five-drink", ...mistake }) },
    {
      id: "beam-pulled",
      hangs: BEAM,
      hangsFor: RUNS_OUT,
      area: { x: [HELD.x - 0.8, HELD.x + 0.8], z: [HELD.z - 1, HELD.z + 1] },
      active: (ctx) => asked(ctx) && !drained(ctx),
      act: () => ({
        stage: "pond-dries",
        objects: { sluice: { state: "jammed" }, "mill-pond": { state: "dry" } },
        companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }])),
        solve: "pond-drained",
        checkpoint: "past-the-pond",
      }),
    },
  ],
  moments: [
    { id: "six-drink", beats: drinking(5.7) },
    { id: "five-drink", beats: drinking(5.7) },
    {
      id: "elli-melts",
      beats: [
        { seconds: 2.1, elli: { face: middle, clear: true }, camera: middle },
        { seconds: 2.7, elli: { melt: middle } },
        { seconds: 1.6 },
      ],
    },
    {
      id: "gate-tried",
      beats: [
        { seconds: 1.1, objects: { sluice: { state: "tried" } }, elli: { face: { x: GATE.x, z: GATE.z, y: 0.6 } }, camera: { x: GATE.x, z: GATE.z + 1.6 } },
        { seconds: 1.9, objects: { sluice: { state: "shut" } }, elli: { face: { ...HELD, y: HANG.top } }, camera: { ...HELD, z: HELD.z + 0.6 } },
      ],
    },
    {
      id: "pond-dries",
      beats: [
        { seconds: 1.2, objects: { sluice: { state: "jammed" } }, elli: { face: at(0.8, -0.4, -0.3) }, camera: at(0.4, 0.4) },
        { seconds: 3, objects: { "mill-pond": { state: "dry" } } },
      ],
    },
  ],
  encounters: [
    { id: "pond-asked", area: { x: [78, 85], z: [-9, 9] } },
    { id: "pond-drained", area: { x: [85, 94], z: [-9, 9] } },
  ],
  checkpoints: [
    { id: "to-the-pond", location: PLACE, at: { x: 78.2, z: 0.2 }, reach: { x: [77.4, 79.2], z: [-6, 6] } },
    { id: "by-the-stump", location: PLACE, at: { x: 82.2, z: 0.9 } },
    { id: "past-the-pond", location: PLACE, at: { x: 88, z: 1.8 } },
  ],
  land: {
    places: { [PLACE]: { mist: 0.3, fog: 0.35, light: 9 } },
    ground: [{ shapes: [...walk.ground, ...road.map((s) => s.id), ...beyond.ground, ...bed.map((s) => s.id)], of: "meadow" }],
    bounds: [...walk.bounds, ...roadBounds.map((s) => s.id), ...beyond.bounds, "over-the-beam"],
    // Along the far side a bush here and there in the grass, and none on the dam or over the water. By the
    // water where they kneel, and on the near side, only grass: with the sun behind it a bush there is a black shape before all the rest.
    borders: [
      { along: edges.filter((s) => s.at[2] < 0 && (s.at[0] < 79.5 || s.at[0] > OVER.to)).map((s) => s.id), mix: { "tall-grass": 6, bush: 1 } },
      { along: edges.filter((s) => s.at[2] >= 0 || (s.at[0] > 79.5 && s.at[0] < OWN.x[0])).map((s) => s.id), mix: { "tall-grass": 1 } },
      // Nor by the culvert, so that it is seen, and what goes through it.
      { along: roadBounds.map((s) => s.id), mix: { "tall-grass": 1 } },
    ],
    gaps: [
      ...openings().map((o): Area => ({ x: [POND.x + o.x[0], POND.x + o.x[1]], z: [POND.z + o.z[0], POND.z + o.z[1]] })),
      { x: [GATE.x + FOOTPRINT.x[0], GATE.x + FOOTPRINT.x[1]], z: [GATE.z + FOOTPRINT.z[0], GATE.z + FOOTPRINT.z[1]] },
      // Where the brook comes out of the pipe, so that one looks into it.
      { x: [PIPE.x + MOUTH.x[0], PIPE.x + MOUTH.x[1]], z: [PIPE.z + MOUTH.z[0], PIPE.z + MOUTH.z[1]] },
    ],
    patches: [
      { of: "forest", in: { line: [{ x: 72, z: 16 }, { x: 100, z: 17 }], width: 16 } },
      { of: "forest", in: { line: [{ x: 90, z: -17 }, { x: 108, z: -17 }], width: 15 } },
      // Wet by the water and along the brook, and washed stones where it runs.
      { of: "mud", in: { line: [{ x: 77, z: -17.5 }, { x: 77.8, z: -13.8 }, { x: 80.2, z: -10.4 }, { x: 83, z: -7 }], width: 1.9 } },
      ...[before, after].map((line) => ({ of: "stream-bed" as const, in: { line: flat(line), width: 2 } })),
      // Trodden bare round the stone, by all who ever hung on the beam.
      { of: "sand", in: { at: { x: BEAM_STONE.x, z: BEAM_STONE.z }, radius: 1 } },
    ],
    roads: [{ line: [{ x: SEAM.pond, z: 0 }, { x: 80, z: 0.3 }, { x: 84.4, z: 1.6 }, { x: 88.4, z: 2.1 }, { x: 91.4, z: 1.9 }, { x: 94.4, z: 0.9 }, { x: 96.2, z: 0.1 }, { x: SEAM.clearing, z: 0 }], width: ROAD, ruts: true }],
    rises: [
      // The brook's own small valley, in from the wood and on below the dam, and the banks round the rest.
      { line: [{ x: 97, z: -13, y: 1.6 }, { x: 104, z: -24, y: 2 }], spread: 7 },
      { line: [{ x: 70, z: -7.5, y: 1 }, { x: 75, z: -8.5, y: 0.9 }], spread: 4 },
      ...[before, after].map((line) => ({ line, spread: 1.7 })),
    ],
    // Nothing grows between the pipe's opening and the camera either.
    keepClear: [{ at: { x: POND.x, z: POND.z }, radius: 4.6 }, { line: [{ x: PIPE.x, z: PIPE.z + 3 }, { x: PIPE.x + 1.9, z: PIPE.z + 5.4 }], width: 3.4 }],
    // Low towards the sun, up the brook's valley, so that it reaches the water.
    planting: [
      { in: { line: [{ x: 86, z: -13.5 }, { x: 94, z: -13 }, { x: 101, z: -11 }], width: 8 }, density: 30, mix: { alder: 4, birch: 4, spruce: 2 }, size: [0.7, 1.1] },
      { in: { line: [{ x: 84, z: -21 }, { x: 103, z: -20 }], width: 8 }, density: 14, mix: { spruce: 5, birch: 2 } },
      { in: { line: [{ x: 66, z: -6 }, { x: 74.5, z: -8 }], width: 5 }, density: 26, mix: { birch: 3, alder: 3, spruce: 1 }, size: [0.7, 1] },
      { in: [{ x: [67, 76], z: [11, 17] }, { x: [98, 107], z: [9, 17] }], density: 5, mix: { birch: 2, alder: 2 }, size: [0.7, 1] },
      // A few grey alders on the far bank, the way they come up on every dam.
      { in: [{ at: { x: 86.4, z: -9 }, radius: 1.1 }, { at: { x: 91.6, z: -9.6 }, radius: 1.3 }], density: 60, mix: { alder: 1 }, size: [0.55, 0.8] },
      { in: [{ x: [73, 80], z: [-12, -5] }, { x: [82, 98], z: [-12, -8.4] }], density: 18, mix: { bush: 1 }, size: [0.5, 1.1] },
      { in: [{ x: [70, 101], z: [-16, -7.6] }, { x: [73, 101], z: [3.6, 10] }, { x: [73, 81], z: [-9.5, -3.2] }, { x: [94, 101], z: [-9.5, -2.6] }], density: 240, mix: { "tall-grass": 1 }, size: [0.7, 1.3] },
      { in: { line: flat(after), width: 3.4 }, density: 160, mix: { "tall-grass": 1 }, size: [0.6, 1.1] },
      { in: [{ x: [72, 81], z: [-12, -4] }, { x: [74, 100], z: [4, 10] }], density: 2.4, mix: { stone: 3, "fallen-wood": 1 }, size: [0.35, 0.75] },
    ],
  },
};
