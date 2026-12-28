// The clearing late in the day: a farm's woodshed by the road, stumps, and the block its wood is split
// on, with the axe in it. A bench stands by the shed's wall, beside the road and in nobody's way. The
// five have walked all day: as they come by it they sit down, and it grows until there is room for
// them all, breaks into planks, makes a mouth of them and shuts it. So Elli asks them to wait among
// the stumps, takes the axe, and strikes the bench to pieces. Should she sit down on it, it takes her.
// Should she walk on with it whole, they get up after her and go to it. The logs on the stumps are
// there to try the axe on, and nothing more.

import { placeMade, type Id, type LevelContext, type MomentDef, type Outcome, type SeatDef, type Spot } from "@vanahalv/level";
import type { Scene } from "./scene";
import { FIVE } from "./six";
import { stretches } from "./stretch";
import { ROAD, SEAM } from "./way";

const PLACE = "clearing";
/** The woodshed, on the far side of the road, turned a little towards whoever comes. */
const SHED = { x: 108.3, z: -3.2, yaw: 10 } as const;
const [COS, SIN] = [Math.cos((SHED.yaw * Math.PI) / 180), Math.sin((SHED.yaw * Math.PI) / 180)];
/** A point given from the middle of something turned as the shed is, `x` along it and `z` out before it. */
const from = (on: Spot, x: number, z: number) => ({ x: on.x + COS * x + SIN * z, z: on.z - SIN * x + COS * z });

/** The bench, before the shed's boarded half. */
export const BENCH = from(SHED, 1.42, 1.2);
/** The block with the axe in it, by the road before the open half. */
export const BLOCK = { x: 103, z: -1.75 } as const;
/** Where Elli asks the five to wait, by the stacked wood. */
export const STUMPS = { x: 106.6, z: 0.4 } as const;
/** The logs set up on stumps, to be split. */
export const LOGS: readonly Spot[] = [{ x: 101.9, z: -2.5 }, { x: 104.2, z: -2.7 }, { x: 103.2, z: 2.2 }];
const logId = (i: number): Id => `log-${i + 1}`;

const seat = placeMade("seat-for-six", { id: "seat", name: "seat", location: PLACE, at: BENCH, yaw: SHED.yaw });
const inBlock = placeMade("small-axe", { id: "axe-in-block", name: "axe", location: PLACE, at: { ...BLOCK, y: 0.42 }, yaw: 205, state: "stuck", carry: false, solidIn: [], hiddenIn: ["taken"] });
/** The same axe in her hands, or wherever she puts it down. */
const axe = placeMade("small-axe", { id: "axe", name: "axe", location: PLACE, at: { ...BLOCK, y: 0.42 }, yaw: 205, state: "unseen", hiddenIn: ["unseen"] });
/** Where it stays once the bench is broken: she needs both hands from here on. */
const inBench = placeMade("small-axe", { id: "axe-in-bench", name: "axe", location: PLACE, at: { ...from(BENCH, 0.5, 0.2), y: 0.09 }, yaw: 160, state: "unseen", carry: false, solidIn: [], hiddenIn: ["unseen"] });
const still = (thing: string, id: string, name: string, x: number, z: number, yaw = 0) => placeMade(thing, { id, name, location: PLACE, at: { x, z }, yaw }).object;

const walk = stretches("clearing", [
  [SEAM.clearing, 99.4, -5, 5],
  // Not as far as the trunk that lies there: behind it and its bush she would be out of sight.
  [99.4, 101.6, -3.4, 4.6],
  [101.6, 105.3, -4.4, 4.2],
  // Before the shed, and no further round it.
  [105.3, 111.4, -2.7, 3.4],
  [111.4, 114.4, -3.6, 3.4],
  [114.4, 117.4, -4.2, 4],
  // No wider than the valley's brow, which it runs into.
  [117.4, SEAM.brow, -2.8, 2.8],
]);
/** Where a thicket stops her: all along but where the shed does. */
const THICKET = walk.shapes.filter((s) => walk.bounds.includes(s.id) && !(s.at[2] < 0 && s.at[0] > 105.2 && s.at[0] < 111.5)).map((s) => s.id);

const asked = (ctx: LevelContext) => ctx.solved("bench-asked");
const broken = (ctx: LevelContext) => ctx.solved("bench-broken");
const armed = (ctx: LevelContext) => ctx.world.carrying === "axe";
const seatIs = (ctx: LevelContext, state: string) => ctx.world.objects.seat?.state === state;
const following = Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }]));

/** Where the five wait, before the stacked wood and off the middle of the road, in the order of their places on the bench. */
const WAITS: Readonly<Record<string, Spot>> = {
  elder: { x: 107.9, z: -1.05 },
  middle: { x: 107.3, z: -0.4 },
  "elders-wife": { x: 106.7, z: -1.05 },
  "middles-wife": { x: 106.1, z: -0.45 },
  "youngests-wife": { x: 105.5, z: -1.1 },
};

/** Their places on the bench, from its far end: in the order they walk in, so that nobody has to pass another. */
const PLACES: readonly Id[] = ["elder", "middle", "elders-wife", "middles-wife", "youngests-wife"];
const along = (i: number) => 1.02 - 0.51 * i;
/** How far out before its middle its front edge is, or a hair more. */
const EDGE = 0.22;
const seatAt = (x: number): SeatDef => ({ ...from(BENCH, x, EDGE), y: 0.45, yaw: SHED.yaw });
const SEATS: Readonly<Record<Id, SeatDef>> = Object.fromEntries(PLACES.map((id, i) => [id, seatAt(along(i))]));
const BEFORE: Readonly<Record<Id, Spot>> = Object.fromEntries(PLACES.map((id, i) => [id, from(BENCH, along(i), EDGE + (i % 2 === 0 ? 0.42 : 0.8))]));
/** What everyone looks at. */
const MIDDLE = { ...BENCH, y: 0.8 } as const;
const shows = (state: string) => ({ seat: { state } });

/** How much longer the bench waits for those who are still on their way, as when Elli has run on ahead. */
const LINGERS = 3.5;

/**
 * They sit down, and the bench has room for them all. It rattles, harder and harder, and breaks into
 * planks, which go round them, draw together into two rows of teeth, and shut on them. They have
 * `come` seconds to walk there, and those furthest off the `rattles` seconds that it rattles too.
 */
const sixSit = (come: number, rattles: number): MomentDef["beats"] => [
  { seconds: come, waits: LINGERS, walk: BEFORE, sit: SEATS, objects: shows("long"), elli: { face: MIDDLE }, camera: BENCH },
  { seconds: rattles / 2, objects: shows("rattles") },
  { seconds: rattles / 2, objects: shows("shakes") },
  { seconds: 0.3, objects: shows("cracks") },
  { seconds: 1.5, objects: shows("swarms") },
  { seconds: 0.8, objects: shows("gapes") },
  // Shut before the first of them is any fainter.
  { seconds: 0.7, objects: shows("shuts"), vanish: FIVE },
  { seconds: 0.8, objects: shows("falls") },
];
/** The same, on her alone. */
const SHE_SITS: MomentDef["beats"] = [
  { seconds: 2.3, elli: { sit: seatAt(0) }, camera: BENCH },
  { seconds: 0.3, objects: shows("cracks") },
  { seconds: 0.95, objects: shows("gapes") },
  { seconds: 0.45, objects: shows("shuts") },
];

/** She asks the five to wait. */
const asks = (): Outcome => ({
  companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "waiting" as const, place: { location: PLACE, ...WAITS[id]! } }])),
  solve: "bench-asked",
  checkpoint: "by-the-stumps",
});

const takesThem = (stage: Id): Outcome => ({ stage, as: "consequence", objects: shows("falls"), fail: true });

export const clearingScene: Scene = {
  text: {
    clearing: ["Clearing", "Raiesmik"],
    woodshed: ["the woodshed", "puukuur"],
    seat: ["the bench", "pink"],
    stumps: ["the stumps", "kännud"],
    log: ["a log on a stump", "halg pakul"],
    axe: ["the axe", "kirves"],
    block: ["the splitting block", "puulõhkumispakk"],
    fireweed: ["fireweed", "põdrakanep"],
    "take-axe": ["Pick up the axe", "Võta kirves"],
  },
  locations: [{ id: PLACE, name: "clearing", kind: "exterior", view: "iso", area: { x: [SEAM.clearing, SEAM.brow], z: [-9, 9] } }],
  shapes: [
    ...walk.shapes,
    // Two pines left to seed the ground again, far taller than anything round them.
    { id: "seed-pine-1", at: [113.4, 1.5, -6.9], size: [0.5, 3, 0.5] },
    { id: "seed-pine-2", at: [102.2, 1.5, -7.6], size: [0.45, 3, 0.45] },
    { id: "felled-trunk-1", at: [111, 0.22, 5.3], size: [4, 0.44, 0.44] },
    { id: "felled-trunk-2", at: [100.9, 0.2, -4.6], size: [0.4, 0.4, 3.4] },
  ],
  // The sun is behind the shed, so its front is in the shade: what the lit road throws back at it shows the bench, and the faces of those on it.
  sources: [
    { id: "off-the-road", at: { ...from(BENCH, 0.2, 2.1), y: 1.9 }, colour: "#d8cbe2", strength: 7, reach: 7 },
    { id: "on-the-block", at: { x: BLOCK.x + 0.9, y: 1.5, z: BLOCK.z + 1.1 }, colour: "#d8cbe2", strength: 6, reach: 3.5 },
  ],
  objects: [
    seat.object,
    still("woodshed", "woodshed", "woodshed", SHED.x, SHED.z, SHED.yaw),
    still("splitting-block", "block", "block", BLOCK.x, BLOCK.z, 200),
    ...LOGS.map(({ x, z }, i) => still("log-on-stump", logId(i), "log", x, z, [20, 130, 250][i])),
    still("felled-stumps", "stumps", "stumps", 116.4, -4.9, 160),
    still("felled-stumps", "stumps-by-the-road", "stumps", 107.4, 3.8, 200),
    inBlock.object,
    axe.object,
    inBench.object,
    still("fireweed", "fireweed", "fireweed", 103.4, -6.2, 6),
  ],
  interactions: [
    {
      id: "ask-in-the-clearing",
      // From anywhere along the road before the bench, once the five have the shed before them too.
      target: { place: { location: PLACE, ...STUMPS, y: 0.8 } },
      reach: 3.4,
      prompt: "ask-to-wait",
      offered: (ctx) => !asked(ctx),
      act: asks,
    },
    {
      // Come up to it with the axe before she has asked them, she asks them there: they are right behind her.
      id: "ask-by-the-bench",
      target: { object: "seat" },
      reach: 2.6,
      prompt: "ask-to-wait",
      offered: (ctx) => armed(ctx) && !asked(ctx),
      act: asks,
    },
    {
      id: "take-the-axe",
      target: { object: "axe-in-block" },
      reach: 1.6,
      prompt: "take-axe",
      offered: (ctx) => ctx.world.carrying === null && ctx.world.objects["axe-in-block"]?.state !== "taken",
      act: () => ({ objects: { "axe-in-block": { state: "taken" }, axe: { place: "carried", state: "rest" } } }),
    },
    // Only to try it.
    ...LOGS.map((_, i) => ({
      id: `split-${logId(i)}`,
      target: { object: logId(i) },
      reach: 1.8,
      prompt: "strike",
      gesture: "strike" as const,
      offered: (ctx: LevelContext) => armed(ctx) && ctx.world.objects[logId(i)]?.state === "standing",
      act: (): Outcome => ({ objects: { [logId(i)]: { state: "split" } } }),
    })),
    {
      id: "sit-on-the-bench",
      target: { object: "seat" },
      reach: 1.8,
      prompt: "sit",
      offered: (ctx) => ctx.world.carrying === null && seatIs(ctx, "rest"),
      act: () => ({ stage: "she-sits", as: "consequence", objects: shows("shuts"), fail: true }),
    },
    {
      id: "strike-the-bench",
      target: { object: "seat" },
      reach: 2.2,
      prompt: "strike",
      gesture: "strike",
      offered: (ctx) => armed(ctx) && asked(ctx) && seatIs(ctx, "rest"),
      act: () => ({ stage: "it-stirs", objects: shows("struck"), checkpoint: "by-the-bench" }),
    },
    {
      id: "strike-it-again",
      target: { object: "seat" },
      reach: 2.2,
      prompt: "strike",
      gesture: "strike",
      offered: (ctx) => armed(ctx) && !broken(ctx) && seatIs(ctx, "struck"),
      act: (): Outcome => ({
        objects: { ...shows("split"), axe: { place: "gone" }, "axe-in-bench": { state: "stuck" } },
        companions: following,
        solve: "bench-broken",
        checkpoint: "past-the-bench",
      }),
    },
  ],
  arrivals: [
    // Saved only with the pond behind them, or she would come back to it here from the wrong side.
    { id: "past-the-dry-pond", area: { x: [98.8, 100.4], z: [-6, 6] }, active: (ctx) => ctx.solved("pond-drained"), act: () => ({ checkpoint: "to-the-clearing" }) },
    // The five are behind her, so they are before it once she is past it. Close by the shed that is further on: she must be clear of its mouth.
    { id: "six-at-the-bench", area: { x: [111.6, SEAM.brow], z: [-0.6, 1.4] }, active: (ctx) => !asked(ctx) && !broken(ctx), act: () => takesThem("six-sit") },
    { id: "six-across-the-road", area: { x: [111.6, SEAM.brow], z: [1.4, 9] }, active: (ctx) => !asked(ctx) && !broken(ctx), act: () => takesThem("six-come-and-sit") },
    { id: "six-by-the-shed", area: { x: [112.5, SEAM.brow], z: [-9, -0.6] }, active: (ctx) => !asked(ctx) && !broken(ctx), act: () => takesThem("six-sit") },
    // Asked, they stay for as long as she is about it, but not once she goes on without them.
    { id: "past-the-whole-bench", area: { x: [114.4, SEAM.brow], z: [-9, 9] }, active: (ctx) => asked(ctx) && !broken(ctx), act: () => takesThem("six-come-and-sit") },
  ],
  moments: [
    { id: "six-sit", beats: sixSit(4, 1.2) },
    { id: "six-come-and-sit", beats: sixSit(4.4, 2) },
    { id: "she-sits", beats: SHE_SITS },
    {
      // Her body hides the blow, so the bench answers it: it shakes itself, cracks open, and is still a bench.
      id: "it-stirs",
      beats: [
        { seconds: 1.2, objects: shows("shakes"), elli: { face: MIDDLE }, camera: BENCH },
        { seconds: 0.6, objects: shows("cracks") },
        { seconds: 1.2, objects: shows("struck") },
      ],
    },
  ],
  encounters: [
    { id: "bench-asked", area: { x: [100, 107], z: [-9, 9] } },
    { id: "bench-broken", area: { x: [107, 116.4], z: [-9, 9] } },
  ],
  checkpoints: [
    { id: "to-the-clearing", location: PLACE, at: { x: 99.6, z: 0 } },
    { id: "by-the-stumps", location: PLACE, at: { x: 106.2, z: 1.2 } },
    { id: "by-the-bench", location: PLACE, at: { x: 109.6, z: 0.4 } },
    { id: "past-the-bench", location: PLACE, at: { x: 112.4, z: 0 } },
  ],
  land: {
    // The sun is low behind the spruces, and it is light enough here between the trees to see the bench and the axe by.
    places: { [PLACE]: { mist: 0.5, fog: 0.6, light: 9 } },
    ground: [{ shapes: walk.ground, of: "meadow" }],
    bounds: walk.bounds,
    // Grass has come up where the wood was felled. Bushes stand black against this light, so they are few.
    borders: [{ along: THICKET, mix: { bush: 1, "tall-grass": 4, stone: 0.4 } }],
    patches: [
      { of: "forest", in: { line: [{ x: 100, z: -17 }, { x: 106, z: -17.5 }, { x: 115, z: -19 }], width: 19 } },
      { of: "forest", in: { line: [{ x: 98, z: 17 }, { x: 114, z: 17 }], width: 17 } },
      { of: "forest", in: { x: [101.2, 111.8], z: [-5.4, -0.6] } },
      { of: "sand", in: { line: [{ x: 95, z: 0 }, { x: 101, z: 0.1 }, { x: 105, z: 0.35 }, { x: 110, z: 0.25 }, { x: 114, z: 0 }, { x: 124, z: 0 }], width: 3.4 } },
      // Trodden bare before the shed.
      { of: "sand", in: { line: [{ x: 103.6, z: -1.2 }, { x: 107, z: -1.1 }, { x: 110.4, z: -1.5 }], width: 1.9 } },
    ],
    roads: [{ line: [{ x: SEAM.clearing, z: 0 }, { x: 101, z: 0.05 }, { x: 105, z: 0.4 }, { x: 110, z: 0.3 }, { x: 114, z: 0 }, { x: SEAM.brow, z: 0 }], width: ROAD, ruts: true }],
    rises: [
      { line: [{ x: 97, z: -13, y: 1.6 }, { x: 105, z: -14, y: 1.8 }, { x: 113, z: -15.5, y: 1.2 }], spread: 6 },
      { line: [{ x: 103, z: 9.5, y: -0.4 }, { x: 112, z: 9.5, y: -0.5 }], spread: 3 },
    ],
    // Felled the way the low sun comes from, so that it falls between the trees on the yard and the road.
    keepClear: [{ line: [{ x: 101.8, z: -6 }, { x: 85, z: -20.8 }], width: 10 }],
    planting: [
      // A dark wall of spruces behind the shed, ragged, with a birch here and there before it.
      { in: { line: [{ x: 106.5, z: -11 }, { x: 114, z: -12.5 }, { x: 121, z: -14 }], width: 8 }, density: 40, mix: { spruce: 7, birch: 1 }, size: [0.8, 1.2] },
      { in: { line: [{ x: 101, z: -19 }, { x: 113, z: -19.5 }], width: 6 }, density: 20, mix: { spruce: 1 } },
      { in: { line: [{ x: 98, z: 15 }, { x: 113, z: 15 }], width: 9 }, density: 7, mix: { spruce: 2, birch: 1 }, size: [0.7, 1] },
      { in: [{ x: [98, 105], z: [-9.5, -4.4] }, { x: [98, 117], z: [6, 11] }, { x: [112.4, 122], z: [-10, -3.6] }], density: 7, mix: { bush: 1 }, size: [0.45, 0.85] },
      { in: [{ x: [97, 105], z: [-10, -3.8] }, { x: [105, 112.4], z: [-10, -5] }, { x: [97, 117], z: [4, 11] }], density: 260, mix: { "tall-grass": 1 }, size: [0.8, 1.45] },
      { in: [{ x: [112.2, 124], z: [-10, -1.8] }, { x: [113.4, 124], z: [1.6, 9] }], density: 160, mix: { "tall-grass": 1 }, size: [0.6, 1.1] },
      { in: [{ x: [97, 104.6], z: [-11, -3.8] }, { x: [112.4, 122], z: [-11, -3.8] }, { x: [97, 120], z: [4, 11] }], density: 8, mix: { "fallen-wood": 3, stone: 2 }, size: [0.45, 1] },
    ],
    standing: [
      { shapes: ["seed-pine-1"], of: "pine", size: 1.55 },
      { shapes: ["seed-pine-2"], of: "pine", size: 1.35 },
      { shapes: ["felled-trunk-1", "felled-trunk-2"], of: "fallen-wood" },
    ],
  },
};
