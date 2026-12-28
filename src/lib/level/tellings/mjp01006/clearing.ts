// The clearing late in the day: stumps, a woodpile, and the only way on a gap between the roots of a fallen
// spruce and a rock, with a bench standing in it. Whoever comes to it as six sits down and is shut in.
// So Elli asks the five to wait among the stumps and looks at it alone. There is room on it for five,
// and when she looks again, for six. The axe is in the block by the woodpile: she strikes the bench
// twice, and it falls in two. If she hasn't got the axe yet, she looks round at it.

import { placeMade, type LevelContext, type MomentDef, type Outcome, type Spot } from "@vanahalv/level";
import type { Scene } from "./scene";
import { FIVE } from "./six";
import { stretches } from "./stretch";
import { ROAD, SEAM } from "./way";

const PLACE = "clearing";
/** The bench, across the road, its seat towards whoever comes. */
export const BENCH = { x: 114.5, z: 0 } as const;
/** Half the gap it stands in. */
const GAP = 1.32;
export const STUMPS = { x: 104.4, z: -1.2 } as const;
export const BLOCK = { x: 108.4, z: -3.7 } as const;

const seat = placeMade("seat-for-six", { id: "seat", name: "seat", location: PLACE, at: BENCH, yaw: 270, state: "five" });
const inBlock = placeMade("stuck-axe", { id: "axe-in-block", name: "axe", location: PLACE, at: { ...BLOCK, y: 0.43 }, yaw: 25, solidIn: [], hiddenIn: ["taken"] });
/** Where it stays once the bench is broken: she needs both hands from here on. */
const inBench = placeMade("stuck-axe", { id: "axe-in-bench", name: "axe", location: PLACE, at: { x: BENCH.x + 0.3, z: -1.1, y: 0.25 }, yaw: 265, state: "unseen", solidIn: [], hiddenIn: ["unseen"] });
const still = (thing: string, id: string, name: string, x: number, z: number, yaw = 0) => placeMade(thing, { id, name, location: PLACE, at: { x, z }, yaw }).object;

const walk = stretches("clearing", [
  [SEAM.clearing, 99.4, -5, 5],
  // Not as far as the trunk that lies there: behind it and its bush she would be out of sight.
  [99.4, 102.2, -3.4, 4.6],
  [102.2, 106.4, -5.4, 5.3],
  [106.4, 111.2, -5.4, 5.9],
  [111.2, 113.5, -4, 4.7],
  [113.5, 115.7, -GAP, GAP],
  [115.7, 117.4, -3.6, 3.4],
  [117.4, 119.4, -4.6, 4.6],
  // No wider than the valley's brow, which it runs into.
  [119.4, SEAM.brow, -2.8, 2.8],
]);

/** Where a thicket stops her: all along but at the bench, where the roots and the boulders do, and nothing may hide it. */
const THICKET = walk.shapes.filter((s) => walk.bounds.includes(s.id) && Math.abs(s.at[0] - BENCH.x) > 1.5).map((s) => s.id);

const asked = (ctx: LevelContext) => ctx.solved("bench-asked");
const broken = (ctx: LevelContext) => ctx.solved("bench-broken");
const seatIs = (ctx: LevelContext, ...states: string[]) => states.includes(ctx.world.objects.seat?.state ?? "");
const following = Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }]));

/** Where the five wait, among the stumps and off the road. */
const WAITS: Readonly<Record<string, Spot>> = {
  elder: { x: 105.5, z: -1 },
  middle: { x: 103.3, z: -1.2 },
  "elders-wife": { x: 104.2, z: -2.5 },
  "middles-wife": { x: 105.9, z: -3.4 },
  "youngests-wife": { x: 102.2, z: -2 },
};
/** Before the bench, in two rows. */
const BEFORE: Readonly<Record<string, Spot>> = {
  elder: { x: 113.85, z: 0.9 },
  middle: { x: 113.85, z: 0 },
  "elders-wife": { x: 113.85, z: -0.9 },
  "middles-wife": { x: 113.1, z: 0.6 },
  "youngests-wife": { x: 113.1, z: -0.6 },
};
const SEAT = { ...BENCH, y: 0.45 } as const;

/** She looks at it, and again. */
const GROWS: MomentDef["beats"] = [
  { seconds: 2.2, say: "bench-for-five", elli: { face: SEAT }, camera: SEAT },
  { seconds: 2.4, say: "bench-for-six", objects: { seat: { state: "six" } }, elli: { face: SEAT }, camera: SEAT },
];

/** It shuts like a book on whoever sits. */
const shut = { as: "consequence", objects: { seat: { state: "folded" } } } as const;

export const clearingScene: Scene = {
  text: {
    clearing: ["Clearing", "Raiesmik"],
    seat: ["the bench", "pink"],
    stumps: ["the stumps", "kännud"],
    axe: ["the axe", "kirves"],
    woodpile: ["the woodpile", "puuriit"],
    block: ["the splitting block", "puulõhkumispakk"],
    fireweed: ["fireweed", "põdrakanep"],
    "fallen-spruce": ["the fallen spruce", "mahalangenud kuusk"],
    "clearing-tired": ["They have walked all day, and they are very tired.", "Nad on terve päeva kõndinud ja on väga väsinud."],
    "clearing-they-wait": ["The five wait among the stumps.", "Viis jäävad kändude juurde ootama."],
    "bench-ahead": ["A bench! They all want to sit down.", "Pink! Kõik tahavad istuda."],
    "bench-had-room": ["The bench had room for all six.", "Pingil oli ruumi kõigile kuuele."],
    "bench-for-five": ["There is room for five on the bench.", "Pingil on ruumi viiele."],
    "bench-for-six": ["Elli looks again. There is room for six.", "Elli vaatab uuesti. Ruumi on kuuele."],
    "bench-takes-elli": ["The bench snaps shut on Elli.", "Pink lööb Elli ümber kinni."],
    "axe-by-the-logs": ["An axe stands in the block by the woodpile.", "Puuriida kõrval on paku sees kirves."],
    "take-axe": ["Pick up the axe", "Võta kirves"],
    "bench-rears": ["The bench rears up. It has eyes!", "Pink tõuseb püsti. Tal on silmad!"],
    "bench-falls": ["The bench falls in two. It is only old wood.", "Pink kukub pooleks. See on ainult vana puu."],
  },
  locations: [{ id: PLACE, name: "clearing", kind: "exterior", view: "iso", area: { x: [SEAM.clearing, SEAM.brow], z: [-9, 9] } }],
  shapes: [
    ...walk.shapes,
    { id: "gap-rock", at: [115, 0.62, 2.7], size: [1.8, 1.24, 1.7] },
    { id: "gap-rock-too", at: [113.8, 0.4, 3.6], size: [1.2, 0.8, 1.1] },
    // Two pines left to seed the ground again, far taller than anything round them.
    { id: "seed-pine-1", at: [111.6, 1.5, -6.9], size: [0.5, 3, 0.5] },
    { id: "seed-pine-2", at: [102.6, 1.5, -7.6], size: [0.45, 3, 0.45] },
    { id: "felled-trunk-1", at: [111, 0.22, 5.3], size: [4, 0.44, 0.44] },
    { id: "felled-trunk-2", at: [100.9, 0.2, -4.6], size: [0.4, 0.4, 3.4] },
  ],
  objects: [
    seat.object,
    still("felled-stumps", "stumps", "stumps", STUMPS.x, STUMPS.z),
    still("felled-stumps", "stumps-by-the-road", "stumps", 107.4, 3.6, 200),
    still("uprooted-spruce", "fallen-spruce", "fallen-spruce", BENCH.x + 0.35, -7.7, 90),
    still("split-logs", "woodpile", "woodpile", 109.3, -5.95, 4),
    still("splitting-block", "block", "block", BLOCK.x, BLOCK.z, 30),
    inBlock.object,
    inBench.object,
    // The same axe in her hands, or wherever she puts it down.
    { id: "axe", name: "axe", location: PLACE, at: { ...BLOCK, y: 0.42 }, asset: "library:item_axe_hand", size: 0.45, carry: true, state: "unseen", hiddenIn: ["unseen"] },
    still("fireweed", "fireweed", "fireweed", 104.9, -6.5, 6),
  ],
  interactions: [
    {
      id: "ask-in-the-clearing",
      target: { object: "stumps" },
      // From anywhere along the road past them: they follow her, and she needn't stop among the stumps.
      reach: 3.6,
      prompt: "ask-to-wait",
      offered: (ctx) => !asked(ctx),
      act: () => ({
        say: "clearing-they-wait",
        companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "waiting" as const, place: { location: PLACE, ...WAITS[id]! } }])),
        solve: "bench-asked",
        checkpoint: "by-the-stumps",
      }),
    },
    {
      id: "take-the-axe",
      target: { object: "axe-in-block" },
      reach: 1.6,
      prompt: "take-axe",
      offered: (ctx) => ctx.world.carrying === null && ctx.world.objects["axe-in-block"]?.state !== "taken",
      act: () => ({ objects: { "axe-in-block": { state: "taken" }, axe: { place: "carried", state: "rest" } } }),
    },
    {
      id: "sit-on-the-bench",
      target: { object: "seat" },
      reach: 1.8,
      prompt: "sit",
      offered: (ctx) => ctx.world.carrying === null && asked(ctx) && seatIs(ctx, "five", "six"),
      act: () => ({ ...shut, fail: "bench-takes-elli" }),
    },
    {
      id: "strike-the-bench",
      target: { object: "seat" },
      reach: 1.8,
      prompt: "strike",
      gesture: "strike",
      offered: (ctx) => ctx.world.carrying === "axe" && asked(ctx) && seatIs(ctx, "five", "six"),
      act: () => ({ say: "bench-rears", objects: { seat: { state: "reared" } }, checkpoint: "by-the-bench" }),
    },
    {
      // Low on it, where it stands on its hind legs.
      id: "strike-it-again",
      target: { place: { location: PLACE, x: BENCH.x, y: 0.5, z: 0.35 } },
      reach: 1.8,
      prompt: "strike",
      gesture: "strike",
      offered: (ctx) => ctx.world.carrying === "axe" && !broken(ctx) && seatIs(ctx, "reared"),
      act: (): Outcome => ({
        stage: "bench-breaks",
        objects: { seat: { state: "split" }, axe: { place: "gone" }, "axe-in-bench": { state: "left" } },
        companions: following,
        solve: "bench-broken",
        checkpoint: "past-the-bench",
      }),
    },
  ],
  arrivals: [
    { id: "into-the-clearing", area: { x: [100, 103], z: [-6, 6] }, act: () => ({ say: "clearing-tired" }) },
    { id: "six-at-the-bench", area: { x: [112, SEAM.brow], z: [-9, 9] }, active: (ctx) => !asked(ctx), act: () => ({ stage: "six-sit", ...shut, fail: "bench-had-room" }) },
    {
      id: "bench-seen",
      area: { x: [110.6, 113.9], z: [-6, 6] },
      active: (ctx) => asked(ctx) && seatIs(ctx, "five"),
      act: ({ world }) => ({ stage: world.carrying === "axe" ? "bench-grows" : "bench-grows-axe", objects: { seat: { state: "six" } }, checkpoint: "by-the-bench" }),
    },
    // Whoever climbs over it or slips past it is on it all the same.
    { id: "over-the-bench", area: { x: [BENCH.x - 0.25, 116.4], z: [-GAP, GAP] }, active: (ctx) => asked(ctx) && !broken(ctx), act: () => ({ ...shut, fail: "bench-takes-elli" }) },
  ],
  moments: [
    {
      id: "six-sit",
      beats: [
        { seconds: 2.6, say: "bench-ahead", run: true, walk: BEFORE, objects: { seat: { state: "six" } }, elli: { face: SEAT }, camera: SEAT },
        { seconds: 0.6, objects: { seat: { state: "folded" } }, vanish: FIVE },
      ],
    },
    { id: "bench-grows", beats: GROWS },
    { id: "bench-grows-axe", beats: [...GROWS, { seconds: 2.6, say: "axe-by-the-logs", elli: { face: { ...BLOCK, y: 0.6 } }, camera: BLOCK }] },
    { id: "bench-breaks", beats: [{ seconds: 1.8, say: "bench-falls", objects: { seat: { state: "split" }, axe: { state: "unseen" }, "axe-in-bench": { state: "left" } }, elli: { face: SEAT }, camera: SEAT }] },
  ],
  encounters: [
    { id: "bench-asked", area: { x: [100, 112], z: [-9, 9] } },
    { id: "bench-broken", area: { x: [112, 116.4], z: [-9, 9] } },
  ],
  checkpoints: [
    { id: "to-the-clearing", location: PLACE, at: { x: 99.6, z: 0 }, reach: { x: [98.8, 100.4], z: [-6, 6] } },
    { id: "by-the-stumps", location: PLACE, at: { x: 107, z: 1 } },
    { id: "by-the-bench", location: PLACE, at: { x: 111.6, z: 0.4 } },
    { id: "past-the-bench", location: PLACE, at: { x: 117.2, z: 0 } },
  ],
  land: {
    // The sun is low behind the spruces, and it is light enough here between the trees to see the bench and the axe by.
    places: { [PLACE]: { mist: 0.5, fog: 0.6, light: 3 } },
    ground: [{ shapes: walk.ground, of: "meadow" }],
    bounds: walk.bounds,
    borders: [{ along: THICKET, mix: { bush: 3, "tall-grass": 2, stone: 0.3 } }],
    patches: [
      { of: "forest", in: { line: [{ x: 100, z: -17 }, { x: 106, z: -17.5 }, { x: 115, z: -19 }], width: 19 } },
      { of: "forest", in: { line: [{ x: 98, z: 17 }, { x: 114, z: 17 }], width: 17 } },
      { of: "forest", in: { x: [101.6, 106.6], z: [-4.6, -0.4] } },
      { of: "forest", in: { x: [107, 111], z: [-6, -2.6] } },
      { of: "forest", in: { x: [111.4, 116.6], z: [-9, 3.4] } },
      { of: "sand", in: { line: [{ x: 95, z: 0 }, { x: 101, z: 0.2 }, { x: 106.5, z: 1.5 }, { x: 112, z: 0.5 }, { x: 114, z: 0 }, { x: 124, z: 0 }], width: 3.7 } },
    ],
    roads: [{ line: [{ x: SEAM.clearing, z: 0 }, { x: 100, z: 0.05 }, { x: 103, z: 0.7 }, { x: 106.5, z: 1.4 }, { x: 110, z: 1 }, { x: 113, z: 0.1 }, { x: 115.5, z: 0 }, { x: SEAM.brow, z: 0 }], width: ROAD, ruts: true }],
    rises: [
      { line: [{ x: 97, z: -13, y: 1.6 }, { x: 105, z: -14, y: 1.8 }, { x: 113, z: -15.5, y: 1.2 }], spread: 6 },
      { line: [{ x: 103, z: 9.5, y: -0.4 }, { x: 112, z: 9.5, y: -0.5 }], spread: 3 },
    ],
    planting: [
      // A dark wall of spruces round it, ragged, with a birch here and there before it.
      { in: { line: [{ x: 97, z: -12 }, { x: 105, z: -12 }, { x: 113, z: -14.5 }], width: 9 }, density: 40, mix: { spruce: 7, birch: 1 }, size: [0.8, 1.2] },
      { in: { line: [{ x: 102, z: -18.5 }, { x: 113, z: -19.5 }], width: 5 }, density: 20, mix: { spruce: 1 } },
      { in: { line: [{ x: 98, z: 15 }, { x: 113, z: 15 }], width: 9 }, density: 7, mix: { spruce: 2, birch: 1 }, size: [0.7, 1] },
      { in: [{ x: [98, 113.4], z: [-9.5, -4] }, { x: [98, 117], z: [4.4, 11] }, { x: [115.6, 122], z: [-10, -3.6] }], density: 26, mix: { bush: 1 }, size: [0.45, 1] },
      { in: [{ x: [97, 114], z: [-10, -3.6] }, { x: [97, 117], z: [4, 11] }], density: 260, mix: { "tall-grass": 1 }, size: [0.8, 1.45] },
      { in: [{ x: [113.4, 124], z: [-10, -1.6] }, { x: [113.4, 124], z: [1.6, 9] }], density: 160, mix: { "tall-grass": 1 }, size: [0.6, 1.1] },
      { in: [{ x: [97, 122], z: [-11, -3.6] }, { x: [97, 120], z: [4, 11] }], density: 8, mix: { "fallen-wood": 3, stone: 2 }, size: [0.45, 1] },
    ],
    standing: [
      { shapes: ["seed-pine-1"], of: "pine", size: 1.55 },
      { shapes: ["seed-pine-2"], of: "pine", size: 1.35 },
      { shapes: ["gap-rock", "gap-rock-too"], of: "stone" },
      { shapes: ["felled-trunk-1", "felled-trunk-2"], of: "fallen-wood" },
    ],
  },
};
