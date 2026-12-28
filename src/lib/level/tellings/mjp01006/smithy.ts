// The smithy and its yard, at night to the end. Something is outside the smithy's long wall at -x, and
// nobody ever sees what: only the light at the hole goes dark, the wall shakes, and dust falls. Elli
// bores a hole in the thin board there, reads what to answer, jumps over the tongue that comes in,
// nails it down as it rests, and pulls it until everyone is out. Then they sit down by the door.
//
// The smithy's middle is at SMITHY. Its room is 3.86 m by 8.66 m, the door in its end at +z, towards
// the camera, and the forge at -z. Seen from the hole, everything within 3.5 m is bare floor.

import { placeBook, placeBuilding, placeMade, type ArrivalDef, type LevelContext, type Outcome, type SeatDef, type ShapeDef } from "@vanahalv/level";
import type { Scene } from "./scene";
import { BROTHERS, FIVE, LAST, WIVES } from "./six";
import { ROAD, SEAM } from "./way";

export const SMITHY = { x: 212, z: -6 } as const;
const ROOM = "smithy-room";
const YARD = "smithy-yard";
const FLOOR = 0.06;
/** The inner face of the wall that the hatch is in, closed with the thin board. */
const INSIDE = -1.93;

const at = (x: number, z: number, y?: number) => ({ x: SMITHY.x + x, z: SMITHY.z + z, ...(y === undefined ? {} : { y }) });
const within = (x: readonly [number, number], z: readonly [number, number]) => ({ x: [SMITHY.x + x[0], SMITHY.x + x[1]] as const, z: [SMITHY.z + z[0], SMITHY.z + z[1]] as const });
const HATCH = at(INSIDE, 0, 0.6);
/** Where the book appears: by the door, out of the way in and of the tongue's, so that nobody reads it by mistake while the tongue is to be struck or pulled. */
export const BOOK = { x: -0.95, z: 3.7 } as const;
/** The middle of the bench, along the front wall, on her left as she comes out of the door, in the light from it. */
export const REAL_BENCH = { x: -1.8, z: 4.97 } as const;

const smithy = placeBuilding("smithy_log_tall", { id: "smithy", at: at(0, 0), yaw: 0, outside: YARD, rooms: { smithy: { id: ROOM, name: "smithy", view: "iso", distance: 0.74 } }, doors: {} });

const board = placeMade("bored-board", { id: "board", name: "board", location: ROOM, at: at(INSIDE, 0, FLOOR), yaw: 90, state: "whole" });
const auger = placeMade("auger-standing", { id: "auger", name: "auger", location: ROOM, at: at(INSIDE, 0, FLOOR), yaw: 90, state: "standing" });
/** Somebody has left a light by the thin board, so that it and its auger are what one sees as one comes in. */
const lantern = placeMade("wall-lantern", { id: "lantern", name: "lantern", location: ROOM, at: at(INSIDE, -0.95, FLOOR + 1.12), yaw: 90, solidIn: [] });
/** And another on the workbench, on the camera's side, so that the faces of those who come in are seen. */
const benchLight = placeMade("tin-lantern", { id: "bench-lantern", name: "lantern", location: ROOM, at: at(1.7, 3.05, 0.8), yaw: 40 });
const bench = placeMade("short-bench", { id: "real-bench", name: "real-bench", location: YARD, at: at(REAL_BENCH.x, REAL_BENCH.z) });
const lamp = placeMade("tin-lantern", { id: "lamp", name: "lantern", location: YARD, at: at(REAL_BENCH.x - 1.02, 5.02), yaw: 20 });
const answer = placeBook({
  id: "answer",
  name: "book",
  location: ROOM,
  at: at(BOOK.x, BOOK.z, FLOOR),
  yaw: -35,
  hidden: true,
  passages: ["a-hole", "sit-on-your-tongue", "the-tongue"],
  read: () => ({
    stage: "nail-comes-loose",
    facts: { tongue: true },
    objects: { "nail-in-block": { state: "out" }, nail: { state: "rest" } },
    solve: "read-the-answer",
    checkpoint: "by-the-book",
  }),
});

/** In the chopping block by the hearth, fast, until the wall shakes it out. */
const NAIL = { location: ROOM, at: at(1.5, -2.27, 0.52), yaw: 20 } as const;
const nailInBlock = placeMade("nail-in-wood", { id: "nail-in-block", name: "nail", ...NAIL, carry: false, solidIn: [], hiddenIn: ["out"] });
/** Once the tongue is in, she waits with it for the tongue to lie still. */
const nail = placeMade("long-nail", { id: "nail", name: "nail", ...NAIL, state: "unseen", hiddenIn: ["unseen"], keeps: ({ world }) => world.facts.tongue === true && !world.facts.nailed });
/** The nail once it is struck home, through the tongue and into the floor, which keeps it. */
const driven = placeMade("nail-in-wood", { id: "driven-nail", name: "nail", location: ROOM, at: at(0, 0, FLOOR), state: "away", hiddenIn: ["away"], solidIn: [] });

/** They come to the door one behind the other, out of the dark. */
const OUTSIDE = [at(0.3, 5.7), at(-0.35, 6.5)] as const;
/** Where each stands inside, off the way out, and never between the camera and Elli as she pulls: by the side she has nailed it down at, towards the forge or towards the door. */
const IN_THERE = {
  forge: [at(0.92, 1.75), at(0.92, 2.55), at(0.2, 3), at(0.86, 3.35), at(-0.2, 3.65)],
  door: [at(0.95, 0.05), at(0.95, 0.9), at(0.35, 3.3), at(0.9, 3.05), at(-0.25, 3.75)],
} as const;
type Side = keyof typeof IN_THERE;

/**
 * Then they go out to the bench by the door, by themselves, and stand together at its far end, their
 * faces to her as she comes out, with all of it left free in the light before them: out of the way
 * from the door, and out of the sight of whoever looks at it. Whoever is nearest the door as they set
 * out has the farthest place, so nobody has to get past one who stands already.
 */
const ABOUT_BENCH = [at(-3.0, 6.45), at(-3.9, 6.45), at(-3.35, 5.5), at(-4.2, 5.55), at(-4.9, 6.1)] as const;
const waiting = (location: string, spots: readonly { x: number; z: number }[]) => Object.fromEntries(FIVE.map((id, i) => [id, { doing: "waiting" as const, place: { location, ...spots[i]! } }]));
const byTheBench = waiting(YARD, ABOUT_BENCH);
/** There is room for four on it, side by side: Elli, and the three women. The two brothers stand. */
const onBench = (x: number): SeatDef => ({ ...at(REAL_BENCH.x + x, REAL_BENCH.z + 0.145), y: 0.45, yaw: 0 });
const ELLIS_SEAT = onBench(0.23);
const SEATS = { "middles-wife": onBench(-0.25), "elders-wife": onBench(0.65), [LAST]: onBench(-0.68) } as const;
/** Where they go to sit down: before their places, as near one another as they can stand. */
const BEFORE_SEATS = { "middles-wife": at(REAL_BENCH.x - 0.45, 5.62), "elders-wife": at(REAL_BENCH.x + 0.85, 5.52), [LAST]: at(REAL_BENCH.x - 1.15, 5.52) } as const;

/**
 * The yard about them: its ground from the seam to x 222, z -14 to 8. A pole fence stands along the road
 * towards the camera, alders and bushes along the other sides, and past the smithy a cart waits across
 * the road for its new wheel. Undrawn walls in all of them hold Elli in.
 */
const FENCE = { z: 7, from: 197, to: 220.6 } as const;
const PANES = 9;
const pole = (id: string, at: readonly [number, number, number], size: readonly [number, number, number]): ShapeDef => ({ id, at, size, colour: "#77695a", undrawn: true });
const fence: ShapeDef[] = Array.from({ length: PANES + 1 }, (_, i) => {
  const step = (FENCE.to - FENCE.from) / PANES;
  const x = FENCE.from + step * i;
  // Uneven, as poles are.
  const lean = [0, 0.05, -0.04, 0.02, -0.06][i % 5]!;
  return [
    pole(`fence-post-${i}`, [x, 0.48 + lean, FENCE.z], [0.11, 0.96 + 2 * lean, 0.11]),
    ...(i === PANES ? [] : [0.42, 0.8].map((y, j) => pole(`fence-rail-${i}-${j}`, [x + step / 2, y - lean / 2, FENCE.z + (j ? 0.09 : -0.09)], [step + 0.3, 0.075, 0.075]))),
  ];
}).flat();
const bound = (id: string, x: readonly [number, number], z: readonly [number, number]): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, 1.5, (z[0] + z[1]) / 2], size: [x[1] - x[0], 3, z[1] - z[0]], colour: "#4f5140" });
const bounds = [
  // No wider than the shore it opens from, for one who comes back.
  bound("yard-hedge-left", [SEAM.yard, 196.4], [-3.4, -3]),
  bound("yard-hedge-right", [SEAM.yard, 196.4], [3, 3.4]),
  bound("yard-west-far", [196, 196.4], [-14, -3]),
  bound("yard-west-near", [196, 196.4], [3, 8]),
  bound("yard-wood", [196, 222], [-13, -12.6]),
  bound("yard-east", [221, 221.4], [-14, 8]),
  bound("yard-fence", [196, 222], [6.8, 7.2]),
];
const cart = placeMade("horse-cart", { id: "cart", name: "cart", location: YARD, at: { x: 220, z: 0.2 }, yaw: 72 });
/** What the fence is drawn as: the shapes stand in it, and stop her. */
const poles = placeMade("pole-fence", { id: "yard-poles", name: "fence", location: YARD, at: { x: (FENCE.from + FENCE.to) / 2, z: FENCE.z }, solidIn: [] });
const birches: ShapeDef[] = ([[198.6, -9.4, 1.1], [217.8, -9.8, 1.25], [203.4, -10.8, 0.9]] as const).map(([x, z], i) => ({ id: `yard-birch-${i + 1}`, at: [x, 1.4, z], size: [0.26, 2.8, 0.26], colour: "#b9b4a6" }));

const nailed = (ctx: Pick<LevelContext, "world">) => (ctx.world.facts.nailed ?? null) as { angle: number; along: number } | null;
const pulls = (ctx: Pick<LevelContext, "world">) => ctx.world.facts.pulls as number;

const sideOf = (ctx: Pick<LevelContext, "world">): Side => (nailed(ctx)!.angle > 90 ? "forge" : "door");

/** Who comes in at the door at each of the first three pulls. */
const OUT = [
  { solve: "brothers-out", who: BROTHERS, moment: "brothers-come" },
  { solve: "wives-out", who: WIVES, moment: "wives-come" },
  { solve: "all-out", who: [LAST], moment: "last-comes" },
] as const;
const spotsOf = (who: readonly string[], spots: readonly { x: number; z: number }[]) => Object.fromEntries(who.map((id) => [id, spots[FIVE.findIndex((f) => f === id)]!]));

export const smithyScene: Scene = {
  text: {
    "smithy-yard": ["Smithy yard", "Sepikoja õu"],
    smithy: ["Smithy", "Sepikoda"],
    board: ["the thin board", "õhuke laud"],
    auger: ["the auger", "oherdi"],
    nail: ["the long nail", "pikk nael"],
    tongue: ["the tongue", "keel"],
    lantern: ["a lantern", "latern"],
    cart: ["a cart", "vanker"],
    fence: ["the fence", "aed"],
    "real-bench": ["the bench", "pink"],
    bore: ["Turn the auger", "Keera oherdit"],
    "take-nail": ["Pick up the long nail", "Võta pikk nael"],
    pull: ["Pull the tongue", "Tõmba keelt"],
    sit: ["Sit down", "Istu"],
    "ending-room": ["Six of them, and room for four. It is a real bench.", "Neid on kuus ja ruumi on neljale. See on päris pink."],
  },
  locations: [{ id: YARD, name: "smithy-yard", kind: "exterior", view: "iso", distance: 0.74, area: { x: [SEAM.yard, 222], z: [-14, 8] } }, ...smithy.locations],
  // Only before the doorway, not all along under the eaves: the wall stays behind whoever sits on the bench.
  turns: smithy.turns.map((t) => ({ ...t, area: { ...t.area, x: [SMITHY.x - 0.85, SMITHY.x + 0.85] as const } })),
  sources: [
    // It is night, so nothing comes in at its window and its door, and a room has four at most.
    // The smithy's own lantern hangs over where the book appears.
    ...smithy.sources.filter((s) => s.id !== "smithy-window" && s.id !== "smithy-doorway").map((s) => (s.id === "smithy-lantern" ? { ...s, strength: 7 } : s)),
    // By the thin board and its auger, the brightest place on the wall.
    { id: "lantern-glow", object: "lantern", at: at(INSIDE + 0.42, -0.72, FLOOR + 1.1), colour: "#ffc07a", strength: 10, reach: 3.4 },
    { id: "bench-lantern-glow", object: "bench-lantern", at: at(2.04, 3.9, 2.55), colour: "#ffc88c", strength: 20, reach: 12 },
    // The fire inside, seen from the yard: it lights the ground before the door.
    { id: "doorway-glow", at: at(0.1, 5.2, 2.2), colour: "#ffa45c", strength: 8, reach: 6 },
    // And the lamp at the end of the bench.
    { id: "lamp-glow", object: "lamp", at: at(REAL_BENCH.x - 0.35, 7.0, 1.7), colour: "#ffc890", strength: 20, reach: 6 },
  ],
  buildings: smithy.buildings,
  arrivals: [
    { id: "at-the-smithy", area: { x: [SEAM.yard + 3.6, SEAM.yard + 6], z: [-14, 8] }, act: () => ({ checkpoint: "by-the-smithy" }) },
    // With the nail in her hands: caught after this, she still has it.
    { id: "the-tongue-rests", area: within([-2.1, 2.1], [-4.4, 4.5]), active: (ctx) => ctx.world.carrying === "nail" && !nailed(ctx), act: () => ({ checkpoint: "by-the-book" }) },
    // As she is out and clear of the doorway, or goes along the wall to the bench: whoever is still inside
    // comes out after her, and they gather there. She sits down only then, or the level could end with
    // some of them still in the smithy.
    ...[
      { id: "out-of-the-smithy", area: { x: [SEAM.yard + 4, 221], z: [SMITHY.z + 6.2, 6.8] } as const },
      { id: "up-to-the-bench", area: { x: [SEAM.yard + 4, SMITHY.x - 0.9], z: [SMITHY.z + 4.9, 6.8] } as const },
    ].map(
      ({ id, area }): ArrivalDef => ({
        id,
        area,
        active: (ctx) => ctx.solved("devil-broken") && ctx.world.facts.gathered !== true,
        act: () => ({ stage: "they-gather", facts: { gathered: true }, companions: byTheBench, checkpoint: "before-the-bench" }),
      }),
    ),
  ],
  land: {
    ground: [{ shapes: ["yard-ground"], of: "meadow" }],
    roads: [
      { line: [{ x: SEAM.yard, z: 0 }, { x: 205, z: 0.3 }, { x: 214, z: 0.4 }, { x: 222, z: 0 }, { x: 236, z: -4 }, { x: 262, z: -6 }], width: ROAD },
      { line: [{ x: 209.4, z: 0.2 }, { x: 211.6, z: -0.6 }, { x: 212, z: -1.9 }], width: 1.3, ruts: false },
    ],
    patches: [
      // Trodden, burnt and swept out for years: before the door, and along the wall where iron lies.
      { of: "cinders", in: { at: { x: 212.2, z: -0.4 }, radius: 2.3 } },
      { of: "cinders", in: { line: [{ x: 213.5, z: -1 }, { x: 215.4, z: -2.4 }, { x: 215.6, z: -6 }], width: 1.5 } },
      { of: "mud", in: { line: [{ x: 217, z: 0.6 }, { x: 219.5, z: 1.2 }], width: 1.6 } },
      { of: "forest", in: { x: [190, 232], z: [-50, -13] } },
    ],
    bounds: bounds.map((b) => b.id),
    // The fence stands where its own wall does.
    borders: [{ along: bounds.map((b) => b.id).filter((id) => id !== "yard-fence") }],
    standing: birches.map(({ id }, i) => ({ shapes: [id], of: "birch" as const, size: [1.1, 1.25, 0.9][i]! })),
    rises: [
      { line: [{ x: 196, z: -44, y: 6 }, { x: 214, z: -50, y: 8 }, { x: 236, z: -46, y: 6.5 }], spread: 20 },
      { line: [{ x: 250, z: -20, y: 3 }, { x: 258, z: 6, y: 2.4 }], spread: 16 },
    ],
    places: { [YARD]: { light: 2.6 }, [ROOM]: { light: 2.7 } },
    planting: [
      { in: { x: [196, 236], z: [-48, -17] }, density: 6, mix: { spruce: 3, pine: 3, birch: 2, alder: 1 } },
      { in: { x: [194, 226], z: [-19, -12.6] }, density: 16, mix: { alder: 3, bush: 5, birch: 1 } },
      { in: { line: [{ x: 194, z: -5 }, { x: 195, z: -13 }], width: 3 }, density: 30, mix: { alder: 2, bush: 4 } },
      { in: { line: [{ x: 194, z: 5.4 }, { x: 195.4, z: 8 }], width: 2.6 }, density: 30, mix: { bush: 1 } },
      { in: { line: [{ x: 197, z: 7.9 }, { x: 221, z: 7.9 }], width: 1.5 }, density: 90, mix: { "tall-grass": 7, bush: 1 } },
      { in: { line: [{ x: 222.6, z: 6 }, { x: 222.6, z: -12 }], width: 2 }, density: 26, mix: { bush: 3, "tall-grass": 5 } },
      { in: { x: [224, 246], z: [-14, 12] }, density: 1.6, mix: { birch: 3, bush: 4, stone: 1 } },
      { in: { x: [194, 240], z: [9, 24] }, density: 20, mix: { "tall-grass": 1 } },
    ],
  },
  shapes: [
    ...fence,
    ...bounds,
    ...birches,
    { id: "yard-ground", at: [(SEAM.yard + 222) / 2, -0.5, -3], size: [222 - SEAM.yard, 1, 22], colour: "#4f5140" },
    ...smithy.shapes,
  ],
  objects: [
    ...smithy.objects,
    cart.object,
    poles.object,
    board.object,
    auger.object,
    lantern.object,
    benchLight.object,
    bench.object,
    lamp.object,
    answer.object,
    nailInBlock.object,
    nail.object,
    driven.object,
  ],
  books: [answer.book],
  sweeps: [
    {
      id: "tongue",
      name: "tongue",
      location: ROOM,
      root: at(INSIDE, 0, FLOOR + 0.35),
      floor: FLOOR,
      length: 3.3,
      whip: true,
      // It comes out towards the forge first, away from the book and whoever has just read it.
      from: 160,
      to: 20,
      // Long enough at each side to walk up to it with the nail.
      rest: 2.8,
      // Far enough out that there is room for her to pull at it between the nail and the wall.
      reach: [1.5, 2.2],
      active: ({ world }) => world.facts.tongue === true && pulls({ world }) < 4,
      catches: { fail: true, stage: "in-its-coils" },
      // It has died once the light comes back at the hole, which it does in the last pull's moment.
      held: (ctx) => {
        const n = nailed(ctx);
        return n && { ...n, dead: ctx.world.objects.board?.state === "through" };
      },
    },
  ],
  interactions: [
    {
      id: "bore",
      // Its crossbar, half a metre out from the board it stands in.
      target: { place: { location: ROOM, ...at(INSIDE + 0.5, 0, FLOOR + 0.68) } },
      prompt: "bore",
      gesture: "bore",
      offered: ({ world }) => world.carrying === null && world.objects.auger?.state !== "fallen",
      act: ({ world }): Outcome =>
        world.objects.auger?.state === "standing"
          ? { objects: { board: { state: "halfway" }, auger: { state: "deep" } }, checkpoint: "by-the-book" }
          : {
              stage: "hole-bored",
              objects: { board: { state: "dark" }, auger: { state: "fallen" }, answer: { state: "closed" } },
              solve: "bore-the-hole",
              checkpoint: "by-the-book",
            },
    },
    {
      // It can be tried from the first, so that she knows it is for something. It gives a little, and stays.
      id: "try-the-nail",
      target: { object: "nail-in-block" },
      prompt: "take-nail",
      offered: ({ world }) => world.carrying === null && world.facts.tongue !== true,
      act: ({ world }) => ({ objects: { "nail-in-block": { state: world.objects["nail-in-block"]?.state === "leant" ? "stuck" : "leant" } } }),
    },
    {
      id: "strike-tongue",
      target: { sweep: "tongue" },
      // A step further than her arm, so that she needn't stand where it catches her, or put the nail down by mistake.
      reach: 1.6,
      prompt: "strike",
      gesture: "strike",
      offered: (ctx) => ctx.world.carrying === "nail" && !nailed(ctx),
      act: (ctx) => {
        const { angle, near } = ctx.sweep("tongue")!;
        const { along, ...place } = near!;
        return {
          facts: { nailed: { angle, along } },
          objects: { nail: { place: "gone" }, "driven-nail": { place, state: "stuck" } },
          solve: "tongue-nailed",
          checkpoint: "tongue-is-nailed",
        };
      },
    },
    {
      id: "pull-tongue",
      target: { sweep: "tongue" },
      // From anywhere about it: she steps up to it by herself.
      reach: 2.4,
      prompt: "pull",
      offered: (ctx) => nailed(ctx) !== null && ctx.world.carrying === null && !ctx.solved("devil-broken"),
      act: (ctx): Outcome => {
        const out = OUT[pulls(ctx)];
        if (!out) return { stage: "it-falls-to-dust", facts: { pulls: 4 }, objects: { board: { state: "through" } }, companions: byTheBench, solve: "devil-broken", checkpoint: "tongue-is-nailed" };
        const { who, moment, solve } = out;
        const side = sideOf(ctx);
        const there = waiting(ROOM, IN_THERE[side]);
        return { stage: `${moment}-${side}`, facts: { pulls: pulls(ctx) + 1 }, companions: Object.fromEntries(who.map((id) => [id, there[id]!])), solve, checkpoint: "tongue-is-nailed" };
      },
    },
    {
      id: "sit-down",
      target: { object: "real-bench" },
      // From anywhere about it, and from where she goes up to the five: there is nothing else left to do.
      reach: 3.4,
      prompt: "sit",
      offered: ({ world }) => world.facts.gathered === true && world.carrying === null,
      // A save keeps who stands where, and nobody's seat: whoever comes back finds them all by the bench.
      act: () => ({ stage: "round-the-bench", end: "room-for-six", checkpoint: "at-the-bench", companions: byTheBench }),
    },
  ],
  moments: [
    {
      // The hole is through, and pale light falls in. Then something is before it, and the wall shakes.
      id: "hole-bored",
      beats: [
        { seconds: 1.7, objects: { board: { state: "through" }, auger: { state: "fallen" } }, elli: { face: HATCH } },
        { seconds: 1.7, objects: { board: { state: "dark" } }, shake: 0.45, elli: { face: HATCH } },
        { seconds: 3.4, objects: { answer: { state: "closed" } }, shake: 0.9, elli: { face: at(BOOK.x, BOOK.z, FLOOR) }, camera: at(BOOK.x, BOOK.z) },
      ],
    },
    {
      // It is shaken out of the block, and something is at the hole.
      id: "nail-comes-loose",
      beats: [
        { seconds: 1.8, objects: { "nail-in-block": { state: "out" }, nail: { state: "rest" } }, shake: 0.9, elli: { face: NAIL.at }, camera: NAIL.at },
        { seconds: 1.4, shake: 0.4, elli: { face: HATCH }, camera: HATCH },
      ],
    },
    {
      id: "in-its-coils",
      beats: [
        { seconds: 2.1, elli: { taken: "tongue" } },
        { seconds: 1.9, shake: 0.35, camera: HATCH },
      ],
    },
    ...OUT.flatMap(({ who, moment }) =>
      (Object.keys(IN_THERE) as Side[]).map((side) => ({
        id: `${moment}-${side}`,
        beats: [
          // As long as she takes to step up to it and get hold of it.
          { seconds: 1.8, elli: { haul: { sweep: "tongue" } } },
          { seconds: 1.3, shake: 0.7, camera: at(-0.3, 2) },
          { seconds: 3.9, enter: Object.fromEntries(who.map((id, i) => [id, OUTSIDE[i]!])), walk: spotsOf(who, IN_THERE[side]), elli: { face: at(0, 4.6, 1.3) }, camera: at(0, 3.4) },
        ],
      })),
    ),
    {
      // With all her strength, and three blows from outside. Then it goes limp, and the light comes back at the hole.
      id: "it-falls-to-dust",
      beats: [
        { seconds: 1.8, elli: { haul: { sweep: "tongue", hard: true } } },
        { seconds: 1, shake: 0.8 },
        { seconds: 0.9, shake: 0.9 },
        { seconds: 1.1, shake: 1 },
        { seconds: 2.3, objects: { board: { state: "through" } }, elli: { haul: null, face: HATCH } },
        // They go out, and the picture goes after them.
        { seconds: 1.9, walk: spotsOf(FIVE, ABOUT_BENCH), elli: { face: at(0, 4.6, 1.3) }, camera: at(0, 3.8) },
      ],
    },
    {
      id: "they-gather",
      beats: [
        { seconds: 5.2, waits: 2, walk: spotsOf(FIVE, ABOUT_BENCH), elli: { face: at(-3.2, 5.6, 1.2) }, camera: at(REAL_BENCH.x - 0.6, REAL_BENCH.z + 0.6) },
        // They look at her, and she at the bench.
        { seconds: 1.6, face: Object.fromEntries(FIVE.map((id) => [id, at(REAL_BENCH.x + 0.6, 6.2)])), elli: { face: at(REAL_BENCH.x, REAL_BENCH.z, 0.5) } },
      ],
    },
    {
      id: "round-the-bench",
      beats: [
        // Wherever the brothers have stepped aside to meanwhile, they come back to where they hide nobody.
        { seconds: 2.4, waits: 2.5, walk: { ...BEFORE_SEATS, ...spotsOf(BROTHERS, ABOUT_BENCH) }, elli: { sit: ELLIS_SEAT }, camera: at(REAL_BENCH.x, REAL_BENCH.z) },
        { seconds: 6, sit: SEATS },
      ],
    },
  ],
  encounters: [
    { id: "bore-the-hole", area: within([-1.9, 1.9], [-4.3, 4.3]) },
    { id: "read-the-answer", area: within([-1.9, 1.9], [-4.3, 4.3]) },
    { id: "tongue-nailed", area: within([-1.9, 1.9], [-4.3, 4.3]) },
    { id: "brothers-out", area: within([-1.9, 1.9], [-4.3, 4.3]) },
    { id: "wives-out", area: within([-1.9, 1.9], [-4.3, 4.3]) },
    { id: "all-out", area: within([-1.9, 1.9], [-4.3, 4.3]) },
    { id: "devil-broken", area: within([-1.9, 1.9], [-4.3, 4.3]) },
  ],
  checkpoints: [
    { id: "by-the-smithy", location: YARD, at: { x: 199.5, z: 0 } },
    { id: "by-the-book", location: ROOM, at: at(0.85, 3.1, FLOOR) },
    { id: "before-the-bench", location: YARD, at: at(0.2, 6.6) },
    { id: "at-the-bench", location: YARD, at: at(REAL_BENCH.x - 0.2, 6.1) },
    { id: "tongue-is-nailed", location: ROOM, at: at(-0.5, 0, FLOOR) },
  ],
  endings: [{ id: "room-for-six", text: "ending-room" }],
};
