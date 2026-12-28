// The smithy at night, and its yard in the morning. The Old Devil sits as a heap of branches against
// the long wall at -x, whose hatch is closed with a thin board. Elli bores a hole in it, reads what
// to answer, jumps over the tongue that comes in, nails it down as it rests, and pulls it until
// everyone is out.
//
// The smithy's middle is at SMITHY. Its room is 3.86 m by 8.66 m, the door in its end at +z, towards
// the camera, and the forge at -z. Seen from the hole, everything within 3.5 m is bare floor.

import { placeBook, placeBuilding, placeMade, type LevelContext, type MomentDef, type Outcome, type SeatDef, type ShapeDef } from "@vanahalv/level";
import type { Scene } from "./scene";
import { BROTHERS, FIVE, LAST, WIVES } from "./six";
import { ROAD, SEAM } from "./way";

export const SMITHY = { x: 212, z: -6 } as const;
const ROOM = "smithy-room";
const YARD = "smithy-yard";
const FLOOR = 0.06;
/** The hatch's wall: its inner face and its outer one. */
const [INSIDE, OUTSIDE] = [-1.93, -2.21];

const at = (x: number, z: number, y?: number) => ({ x: SMITHY.x + x, z: SMITHY.z + z, ...(y === undefined ? {} : { y }) });
const within = (x: readonly [number, number], z: readonly [number, number]) => ({ x: [SMITHY.x + x[0], SMITHY.x + x[1]] as const, z: [SMITHY.z + z[0], SMITHY.z + z[1]] as const });
const HATCH = at(INSIDE, 0, 0.6);
/** The Old Devil, behind the wall. */
const BEHIND = at(OUTSIDE - 1.4, 0);
/** Where the book falls: by the door, out of the tongue's way, so that nobody reads it by mistake while the tongue is to be struck or pulled. */
export const BOOK = { x: -0.3, z: 3.95 } as const;

const smithy = placeBuilding("smithy_log_tall", { id: "smithy", at: at(0, 0), yaw: 0, outside: YARD, rooms: { smithy: { id: ROOM, name: "smithy", view: "iso", distance: 1 } }, doors: {} });

const board = placeMade("bored-board", { id: "board", name: "board", location: ROOM, at: at(INSIDE, 0, FLOOR), yaw: 90, state: "whole" });
const auger = placeMade("auger-standing", { id: "auger", name: "auger", location: ROOM, at: at(INSIDE, 0, FLOOR), yaw: 90, state: "standing" });
const devil = placeMade("old-devil", { id: "old-devil", name: "heap", location: YARD, at: at(OUTSIDE - 1.4, 0), yaw: 90, state: "asleep" });
const bench = placeMade("short-bench", { id: "real-bench", name: "real-bench", location: YARD, at: at(3.35, 4.95) });
const answer = placeBook({
  id: "answer",
  name: "book",
  location: ROOM,
  at: at(BOOK.x, BOOK.z, FLOOR),
  yaw: 35,
  hidden: true,
  passages: ["a-hole", "sit-on-your-tongue", "the-tongue"],
  read: () => ({
    facts: { tongue: true },
    objects: { board: { state: "dark" }, "old-devil": { state: "tongue" }, "nail-in-block": { state: "taken" }, nail: { state: "rest" } },
    solve: "read-the-answer",
    say: "tongue-comes",
    checkpoint: "by-the-book",
  }),
});

/** On the chopping block by the hearth. It can't be taken before there is a use for it. */
const NAIL = { location: ROOM, at: at(1.5, -2.27, 0.52), yaw: 20 } as const;
const nailInBlock = placeMade("long-nail", { id: "nail-in-block", name: "nail", ...NAIL, carry: false, solidIn: [], hiddenIn: ["taken"] });
/** Once the tongue is in, she waits with it for the tongue to lie still. */
const nail = placeMade("long-nail", { id: "nail", name: "nail", ...NAIL, state: "unseen", hiddenIn: ["unseen"], keeps: ({ world }) => world.facts.tongue === true && !world.facts.nailed });

/** Where the five stand when they are out: a post each, in the yard before the door. */
const POSTS = FIVE.map((id, i) => ({ id, x: -3 + 1.5 * i, z: 8.6 }));
const byPost = (id: string) => {
  const p = POSTS.find((q) => q.id === id)!;
  return at(p.x + 0.45, p.z - 0.45);
};
/** They come round the smithy's corner, one behind the other. */
const CORNER = [at(-4.2, 5.1), at(-5.1, 4.4)] as const;
/** They stop in the light of the doorway first, where they are seen from inside, and then go to their posts. */
const LIT = [at(-0.7, 5.9), at(-1.7, 5.7)] as const;

/**
 * In the morning they go to the bench by the door and stand at its ends, with its middle left for Elli:
 * out of her way as she comes out of the door, and out of the sight of whoever looks at it.
 */
const ABOUT_BENCH = [at(4.95, 4.95), at(5.65, 4.95), at(6.5, 5.4), at(5.9, 5.9), at(1.9, 5)] as const;
const byTheBench = () => Object.fromEntries(FIVE.map((id, i) => [id, { doing: "waiting" as const, place: { location: YARD, ...ABOUT_BENCH[i]! } }]));
/** There is room for four on it, side by side: Elli, and the three women. The two brothers, who say so, stand. */
const onBench = (x: number): SeatDef => ({ ...at(3.35 + x, 5.095), y: 0.45, yaw: 0 });
const ELLIS_SEAT = onBench(-0.23);
const SEATS = { "middles-wife": onBench(0.25), "elders-wife": onBench(0.68), [LAST]: onBench(-0.65) } as const;
/** Where they go to sit down: before their places, as near one another as they can stand. */
const BEFORE_SEATS = { "middles-wife": at(3.8, 5.5), "elders-wife": at(4.5, 5.5), [LAST]: at(2.5, 5.5) } as const;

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
/** It came along the road and sat down behind the smithy. */
const prints = ([[196.8, -0.5, 104], [199.6, -2.6, 122], [202.6, -4.3, 112]] as const).map(([x, z, yaw], i) => placeMade(i % 2 ? "giant-footprint-left" : "giant-footprint", { id: `yard-print-${i + 1}`, name: "footprint", location: YARD, at: { x, z }, yaw }));
/** What the fence and the five posts are drawn as: the shapes stand in them, and stop her. */
const poles = placeMade("pole-fence", { id: "yard-poles", name: "fence", location: YARD, at: { x: (FENCE.from + FENCE.to) / 2, z: FENCE.z }, solidIn: [] });
const posts = placeMade("hitching-posts", { id: "yard-posts", name: "posts", location: YARD, at: at(0, 8.6), solidIn: [] });
const birches: ShapeDef[] = ([[198.6, -9.4, 1.1], [217.8, -9.8, 1.25], [203.4, -10.8, 0.9]] as const).map(([x, z], i) => ({ id: `yard-birch-${i + 1}`, at: [x, 1.4, z], size: [0.26, 2.8, 0.26], colour: "#b9b4a6" }));

const nailed = (ctx: LevelContext) => (ctx.world.facts.nailed ?? null) as { angle: number; along: number } | null;
const pulls = (ctx: LevelContext) => ctx.world.facts.pulls as number;

/** What the first three pulls bring out, and what they are called in the level's steps and moments. */
const OUT = [
  { solve: "brothers-out", who: BROTHERS, asks: "ask-brothers", come: "brothers-come", board: "cracked" },
  { solve: "wives-out", who: WIVES, asks: "ask-wives", come: "wives-come", board: "cracked" },
  { solve: "all-out", who: [LAST], asks: "ask-last", come: "last-comes", board: "split" },
] as const;

export const smithyScene: Scene = {
  text: {
    "smithy-yard": ["Smithy yard", "Sepikoja õu"],
    smithy: ["Smithy", "Sepikoda"],
    board: ["the thin board", "õhuke laud"],
    auger: ["the auger", "oherdi"],
    heap: ["the heap of branches", "oksahunnik"],
    nail: ["the long nail", "pikk nael"],
    tongue: ["the tongue", "keel"],
    cart: ["a cart", "vanker"],
    posts: ["the posts", "postid"],
    fence: ["the fence", "aed"],
    footprint: ["a footprint", "jalajälg"],
    "real-bench": ["the bench", "pink"],
    bore: ["Turn the auger", "Keera oherdit"],
    "forest-asleep": ["The forest has sat down against the smithy. Its eyes are shut, and its belly moves.", "Mets on istunud sepikoja najale. Silmad on tal kinni ja kõht liigub."],
    "auger-stands": ["An auger stands against the wall, where one board is thin.", "Seina ääres, kus üks laud on õhuke, seisab oherdi."],
    "shavings-fall": ["Shavings fall. The board is nearly through.", "Laastud langevad. Laud on peaaegu läbi."],
    "hole-through": ["The auger goes through. Pale light falls in from outside.", "Oherdi läheb läbi. Väljast langeb sisse kahvatut valgust."],
    "eye-at-hole": ["The light in the hole goes out. There is an eye behind it.", "Valgus augus kaob. Selle taga on silm."],
    "what-are-you-doing": ["“What are you doing?” somebody asks over the wall.", "„Mis sa teed?“ küsib keegi üle seina."],
    "book-falls": ["The whole smithy shakes, and a book falls by the door.", "Kogu sepikoda väriseb ja ukse juurde kukub raamat."],
    "tongue-comes": ["Something long and wet comes in through the hole.", "Midagi pikka ja märga tuleb august sisse."],
    "tongue-catches": ["The tongue curls round Elli's feet.", "Keel keerdub ümber Elli jalgade."],
    "tongue-rests": ["A long nail. When the tongue lies still at the side of the room, Elli can strike it from a step away.", "Pikk nael. Kui keel toa servas paigal püsib, saab Elli seda sammu kauguselt lüüa."],
    "tongue-is-fast": ["The nail goes through the tongue and into the floor. Now Elli can pull.", "Nael läheb läbi keele põrandasse. Nüüd saab Elli tõmmata."],
    pull: ["Pull the tongue", "Tõmba keelt"],
    "wall-hits": ["Outside, something huge is dragged against the wall.", "Väljas lohiseb miski tohutu vastu seina."],
    "ask-brothers": ["“First let my elder brothers out!” says Elli.", "„Lase enne mu vanemad vennad välja!“ ütleb Elli."],
    "brothers-come": ["Two men come round the corner of the smithy.", "Sepikoja nurga tagant tulevad kaks meest."],
    "ask-wives": ["“And their wives!”", "„Ja nende naised!“"],
    "wives-come": ["Two of the women come after them.", "Nende järel tulevad kaks naist."],
    "ask-last": ["“There were five!”", "„Neid oli viis!“"],
    "last-comes": ["The third wife is the last one out.", "Viimasena tuleb välja kolmas naine."],
    "wall-bursts": ["Elli pulls with all her strength, and the wall breaks open.", "Elli tõmbab kogu jõust ja sein läheb lahti."],
    "only-branches": ["Behind it there is nothing but broken branches and the morning.", "Selle taga on ainult murdunud oksad ja hommik."],
    sit: ["Sit down", "Istu"],
    "not-alone": ["It is a real bench, with room for four. Elli won't sit down without the five.", "See on päris pink, ruumi neljale. Ilma nende viieta Elli ei istu."],
    "they-gather": ["The five go to the bench by the door. They leave the middle for Elli.", "Viis lähevad ukse kõrvale pingi juurde. Keskkoha jätavad nad Ellile."],
    "sit-little-brother": ["“Sit down, little brother. We can stand.”", "„Istu, väike vend. Meie võime seista.“"],
    "ending-room": ["Six of them, and room for four. It is a real bench.", "Neid on kuus ja ruumi on neljale. See on päris pink."],
  },
  locations: [{ id: YARD, name: "smithy-yard", kind: "exterior", view: "iso", area: { x: [SEAM.yard, 222], z: [-14, 8] } }, ...smithy.locations],
  turns: smithy.turns,
  sources: [
    // It is night in here until the wall bursts, so the window's daylight gives way to the light on the book: a room has four at most.
    ...smithy.sources.filter((s) => s.id !== "smithy-window"),
    // The fire inside, seen from the yard: it lights the ground before the door as far as the posts.
    { id: "doorway-glow", at: at(0, 5.1, 1.1), colour: "#ff9a50", strength: 7, reach: 7 },
    // And through its window, on the bench by the corner, so that she has seen it before she needs it.
    { id: "window-glow", at: at(2.9, 4.6, 1.5), colour: "#ffb070", strength: 5, reach: 4 },
    // On the book once it has fallen: it is dark, and so is the floor by the door.
    { id: "book-glow", object: "answer", at: at(BOOK.x + 0.1, BOOK.z - 0.2, 1.2), colour: "#ffb070", strength: 6, reach: 2.6 },
  ],
  buildings: smithy.buildings,
  arrivals: [
    { id: "at-the-smithy", area: { x: [SEAM.yard + 3.6, SEAM.yard + 6], z: [-14, 8] }, act: () => ({ checkpoint: "by-the-smithy" }) },
    // Where the footprints end, behind the smithy, for whoever follows them there.
    { id: "finds-the-forest", area: { x: [202.4, 208], z: [-9.5, -3.2] }, active: ({ at, world }) => at?.location === YARD && world.objects["old-devil"]?.state === "asleep", act: () => ({ say: "forest-asleep" }) },
    { id: "sees-the-auger", area: within([-2.1, 2.1], [-4.4, 4]), active: ({ world }) => world.objects.auger?.state === "standing", act: () => ({ say: "auger-stands" }) },
    // With the nail in her hands: where and when, and the player finds what for. Caught after this, she still has it.
    { id: "the-tongue-rests", area: within([-2.1, 2.1], [-4.4, 4.5]), active: (ctx) => ctx.world.carrying === "nail" && !nailed(ctx), act: () => ({ say: "tongue-rests", checkpoint: "by-the-book" }) },
    // As she comes out into the morning.
    {
      id: "out-of-the-smithy",
      area: { x: [SEAM.yard + 4, 221], z: [SMITHY.z + 4.55, 6.8] },
      active: (ctx) => ctx.solved("devil-broken") && ctx.at?.location === YARD,
      act: () => ({ stage: "to-the-bench", companions: byTheBench(), checkpoint: "before-the-bench" }),
    },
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
    places: { [YARD]: { light: 2.6 }, [ROOM]: { light: 2 } },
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
    ...POSTS.map(({ x, z }, i) => ({ id: `post-${i + 1}`, at: [SMITHY.x + x, 0.62, SMITHY.z + z] as const, size: [0.17, 1.24, 0.17] as const, colour: "#6b5a45", undrawn: true })),
  ],
  objects: [
    ...smithy.objects,
    cart.object,
    ...prints.map((p) => p.object),
    poles.object,
    posts.object,
    board.object,
    auger.object,
    devil.object,
    bench.object,
    answer.object,
    nailInBlock.object,
    nail.object,
    // The nail once it is struck home, through the tongue.
    {
      id: "driven-nail",
      name: "nail",
      location: ROOM,
      at: at(0, 0, FLOOR),
      state: "away",
      hiddenIn: ["away"],
      boxes: [
        { at: [0, 0.1, 0], size: [0.035, 0.2, 0.035], colour: "#2b2a2c" },
        { at: [0, 0.2, 0], size: [0.12, 0.03, 0.1], colour: "#3a393c" },
      ],
    },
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
      from: 20,
      to: 160,
      // Long enough at each side to walk up to it with the nail.
      rest: 2.8,
      active: ({ world }) => world.facts.tongue === true && world.objects.board?.state !== "burst",
      catches: { fail: "tongue-catches" },
      // Taut for as long as the devil is seen dragged against the wall, in a moment too.
      held: (ctx) => {
        const n = nailed(ctx);
        return n && { ...n, pulls: pulls(ctx), taut: ctx.world.objects["old-devil"]?.state === "slammed" };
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
          ? { say: "shavings-fall", objects: { board: { state: "halfway" }, auger: { state: "deep" } }, checkpoint: "by-the-book" }
          : {
              stage: "hole-bored",
              objects: { board: { state: "eyed" }, auger: { state: "fallen" }, "old-devil": { state: "leaning" }, answer: { state: "closed" } },
              solve: "bore-the-hole",
              checkpoint: "by-the-book",
            },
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
          objects: { nail: { place: "gone" }, "driven-nail": { place, state: "driven" }, "old-devil": { state: "straining" } },
          solve: "tongue-nailed",
          say: "tongue-is-fast",
          checkpoint: "tongue-is-nailed",
        };
      },
    },
    {
      id: "pull-tongue",
      target: { sweep: "tongue" },
      // From wherever she struck it.
      reach: 1.6,
      prompt: "pull",
      gesture: "heave",
      offered: (ctx) => nailed(ctx) !== null && ctx.world.carrying === null && !ctx.solved("devil-broken"),
      act: (ctx): Outcome => {
        const out = OUT[pulls(ctx)];
        if (!out) return { stage: "devil-breaks", say: "only-branches", facts: { pulls: 4 }, objects: { board: { state: "burst" }, "old-devil": { state: "broken" }, "driven-nail": { place: "gone" } }, solve: "devil-broken", checkpoint: "tongue-is-nailed" };
        return {
          stage: out.come,
          facts: { pulls: pulls(ctx) + 1 },
          objects: { board: { state: out.board }, "old-devil": { state: "straining" } },
          companions: Object.fromEntries(out.who.map((id) => [id, { doing: "waiting" as const, place: { location: YARD, ...byPost(id) } }])),
          solve: out.solve,
          checkpoint: "tongue-is-nailed",
        };
      },
    },
    {
      id: "not-yet",
      target: { object: "real-bench" },
      prompt: "sit",
      offered: (ctx) => !ctx.solved("devil-broken") && ctx.world.carrying === null,
      act: () => ({ say: "not-alone" }),
    },
    {
      id: "sit-down",
      target: { object: "real-bench" },
      // From anywhere about it: there is nothing else left to do.
      reach: 2,
      prompt: "sit",
      offered: (ctx) => ctx.solved("devil-broken") && ctx.world.carrying === null,
      // A save keeps who stands where, and nobody's seat: whoever comes back finds them all by the bench.
      act: () => ({ stage: "round-the-bench", end: "room-for-six", checkpoint: "at-the-bench", companions: byTheBench() }),
    },
  ],
  moments: [
    {
      id: "hole-bored",
      beats: [
        { seconds: 1.8, say: "hole-through", objects: { board: { state: "through" }, auger: { state: "fallen" } }, elli: { face: HATCH } },
        { seconds: 2.4, say: "eye-at-hole", objects: { board: { state: "eyed" }, "old-devil": { state: "peering" } } },
        { seconds: 2.6, say: "what-are-you-doing", objects: { "old-devil": { state: "leaning" } }, elli: { face: at(OUTSIDE - 1, 0, 2.6) } },
        { seconds: 2, say: "book-falls", objects: { answer: { state: "closed" } }, elli: { face: at(BOOK.x, BOOK.z, FLOOR) }, camera: at(BOOK.x, BOOK.z) },
      ],
    },
    ...OUT.map(({ who, asks, come, board: state }): MomentDef => ({
      id: come,
      beats: [
        { seconds: 1.3, say: "wall-hits", objects: { "old-devil": { state: "slammed" }, board: { state } }, camera: BEHIND },
        { seconds: 2.2, say: asks, objects: { "old-devil": { state: "straining" } }, elli: { face: HATCH }, camera: BEHIND },
        { seconds: 4.2, say: come, enter: Object.fromEntries(who.map((id, i) => [id, CORNER[i]!])), walk: Object.fromEntries(who.map((id, i) => [id, LIT[i]!])), elli: { face: at(-0.7, 5.6, 1.2) }, camera: at(-3, 7.4) },
      ],
    })),
    {
      id: "devil-breaks",
      beats: [
        { seconds: 1.3, say: "wall-hits", objects: { "old-devil": { state: "slammed" }, board: { state: "split" } }, camera: BEHIND },
        { seconds: 3, say: "wall-bursts", objects: { "old-devil": { state: "broken" }, board: { state: "burst" }, "driven-nail": { state: "away" } }, elli: { face: HATCH }, camera: BEHIND },
      ],
    },
    { id: "to-the-bench", beats: [{ seconds: 5.5, say: "they-gather", walk: Object.fromEntries(FIVE.map((id, i) => [id, ABOUT_BENCH[i]!])), elli: { face: at(3.35, 4.95) }, camera: at(3.35, 4.95) }] },
    {
      id: "round-the-bench",
      beats: [
        // Wherever the brothers have stepped aside to meanwhile, they come back to where they hide nobody.
        { seconds: 1.6, say: "sit-little-brother", walk: Object.fromEntries(BROTHERS.map((id, i) => [id, ABOUT_BENCH[i]!])), elli: { sit: ELLIS_SEAT }, camera: at(3.35, 4.95) },
        { seconds: 6, walk: BEFORE_SEATS, sit: SEATS },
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
    { id: "before-the-bench", location: YARD, at: at(0.4, 7) },
    { id: "at-the-bench", location: YARD, at: at(3.15, 5.75) },
    { id: "tongue-is-nailed", location: ROOM, at: at(0.9, 0.4, FLOOR) },
  ],
  endings: [{ id: "room-for-six", text: "ending-room" }],
};
