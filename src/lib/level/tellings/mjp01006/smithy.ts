// The smithy at night, and its yard in the morning. The Old Devil sits as a heap of branches against
// the long wall at -x, whose hatch is closed with a thin board. Elli bores a hole in it, reads what
// to answer, jumps over the tongue that comes in, nails it down as it rests, and pulls it until
// everyone is out.
//
// The smithy's middle is at SMITHY. Its room is 3.86 m by 8.66 m, the door in its end at +z, towards
// the camera, and the forge at -z. Seen from the hole, everything within 3.5 m is bare floor.

import { placeBook, placeBuilding, placeMade, type LevelContext, type MomentDef, type Outcome } from "@vanahalv/level";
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

const smithy = placeBuilding("smithy_log_tall", { id: "smithy", at: at(0, 0), yaw: 0, outside: YARD, rooms: { smithy: { id: ROOM, name: "smithy", view: "iso", distance: 1 } }, doors: {} });

const board = placeMade("bored-board", { id: "board", name: "board", location: ROOM, at: at(INSIDE, 0, FLOOR), yaw: 90, state: "whole" });
const auger = placeMade("auger-standing", { id: "auger", name: "auger", location: ROOM, at: at(INSIDE, 0, FLOOR), yaw: 90, state: "standing" });
const devil = placeMade("old-devil", { id: "old-devil", name: "heap", location: YARD, at: at(OUTSIDE - 1.4, 0), yaw: 90, state: "asleep" });
const bench = placeMade("short-bench", { id: "real-bench", name: "real-bench", location: YARD, at: at(3.35, 4.95) });
const answer = placeBook({
  id: "answer",
  name: "book",
  location: ROOM,
  at: at(0.55, 2.7, FLOOR),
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
const nail = placeMade("long-nail", { id: "nail", name: "nail", ...NAIL, state: "unseen", hiddenIn: ["unseen"] });

/** Where the five stand when they are out: a post each, in the yard before the door. */
const POSTS = FIVE.map((id, i) => ({ id, x: -3 + 1.5 * i, z: 8.6 }));
const byPost = (id: string) => {
  const p = POSTS.find((q) => q.id === id)!;
  return at(p.x + 0.45, p.z - 0.45);
};
/** They come round the smithy's corner, one behind the other. */
const CORNER = [at(-4.4, 4.6), at(-5.2, 3.9)] as const;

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
    post: ["a post", "post"],
    "real-bench": ["the bench", "pink"],
    bore: ["Turn the auger", "Keera oherdit"],
    "shavings-fall": ["Shavings fall. The board is nearly through.", "Laastud langevad. Laud on peaaegu läbi."],
    "hole-through": ["The auger goes through. Pale light falls in from outside.", "Oherdi läheb läbi. Väljast langeb sisse kahvatut valgust."],
    "eye-at-hole": ["The light goes out. There is an eye at the hole.", "Valgus kaob. Augu taga on silm."],
    "what-are-you-doing": ["“What are you doing?” somebody asks over the wall.", "„Mis sa teed?“ küsib keegi üle seina."],
    "book-falls": ["The whole smithy shakes, and a book falls to the floor.", "Kogu sepikoda väriseb ja põrandale kukub raamat."],
    "tongue-comes": ["Something long and wet comes in through the hole.", "Midagi pikka ja märga tuleb august sisse."],
    "tongue-catches": ["The tongue curls round Elli's feet.", "Keel keerdub ümber Elli jalgade."],
    "tongue-is-fast": ["The nail goes through the tongue and into the floor. It can't get away.", "Nael läheb läbi keele põrandasse. Keel ei pääse enam lahti."],
    pull: ["Pull the tongue", "Tõmba keelt"],
    "wall-hits": ["Outside, something huge is dragged against the wall.", "Väljas lohiseb miski tohutu vastu seina."],
    "ask-brothers": ["“First let my elder brothers out!” says Elli.", "„Lase enne mu vanemad vennad välja!“ ütleb Elli."],
    "brothers-come": ["Two men come round the corner of the smithy.", "Sepikoja nurga tagant tulevad kaks meest."],
    "ask-wives": ["“And their wives!”", "„Ja nende naised!“"],
    "wives-come": ["Two of the women come after them.", "Nende järel tulevad kaks naist."],
    "ask-last": ["“There were five!”", "„Neid oli viis!“"],
    "last-comes": ["The last one out is the youngest brother's own wife.", "Viimasena tuleb noorema venna enda naine."],
    "wall-bursts": ["Elli pulls with all her strength, and the wall bursts.", "Elli tõmbab kogu jõust ja sein puruneb."],
    "only-branches": ["Behind it there is nothing but broken branches and the morning.", "Selle taga on ainult murdunud oksad ja hommik."],
    sit: ["Sit down", "Istu"],
    "they-gather": ["The five come over to the bench.", "Viis tulevad pingi juurde."],
    "ending-room": ["Six of them, and room for four. It must be a real one.", "Neid on kuus, aga ruumi on neljale. See peab olema päris pink."],
  },
  locations: [{ id: YARD, name: "smithy-yard", kind: "exterior", view: "iso", area: { x: [SEAM.yard, 222], z: [-14, 8] } }, ...smithy.locations],
  turns: smithy.turns,
  sources: smithy.sources,
  buildings: smithy.buildings,
  arrivals: [{ id: "at-the-smithy", area: { x: [SEAM.yard + 3.6, SEAM.yard + 6], z: [-14, 8] }, act: () => ({ checkpoint: "by-the-smithy" }) }],
  land: {
    ground: [{ shapes: ["yard-ground"], of: "meadow" }],
    roads: [{ line: [{ x: SEAM.yard, z: 0 }, { x: 240, z: 0 }], width: ROAD }],
  },
  shapes: [
    { id: "yard-ground", at: [(SEAM.yard + 222) / 2, -0.5, -3], size: [222 - SEAM.yard, 1, 22], colour: "#4f5140" },
    ...smithy.shapes,
    ...POSTS.map(({ x, z }, i) => ({ id: `post-${i + 1}`, at: [SMITHY.x + x, 0.62, SMITHY.z + z] as const, size: [0.17, 1.24, 0.17] as const, colour: "#6b5a45" })),
  ],
  objects: [
    ...smithy.objects,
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
          ? { say: "shavings-fall", objects: { board: { state: "halfway" }, auger: { state: "deep" } } }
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
      prompt: "pull",
      gesture: "heave",
      offered: (ctx) => nailed(ctx) !== null && ctx.world.carrying === null && !ctx.solved("devil-broken"),
      act: (ctx): Outcome => {
        const out = OUT[pulls(ctx)];
        if (!out) return { stage: "devil-breaks", facts: { pulls: 4 }, objects: { board: { state: "burst" }, "old-devil": { state: "broken" }, "driven-nail": { place: "gone" } }, solve: "devil-broken", checkpoint: "tongue-is-nailed" };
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
      id: "sit-down",
      target: { object: "real-bench" },
      prompt: "sit",
      consequential: true,
      offered: (ctx) => ctx.solved("devil-broken") && ctx.world.carrying === null,
      act: () => ({ stage: "round-the-bench", end: "room-for-six" }),
    },
  ],
  moments: [
    {
      id: "hole-bored",
      beats: [
        { seconds: 1.8, say: "hole-through", objects: { board: { state: "through" }, auger: { state: "fallen" } }, elli: { face: HATCH } },
        { seconds: 2.4, say: "eye-at-hole", objects: { board: { state: "eyed" }, "old-devil": { state: "peering" } } },
        { seconds: 2.6, say: "what-are-you-doing", objects: { "old-devil": { state: "leaning" } }, elli: { face: at(OUTSIDE - 1, 0, 2.6) } },
        { seconds: 2, say: "book-falls", objects: { answer: { state: "closed" } }, elli: { face: at(0.55, 2.7, FLOOR) } },
      ],
    },
    ...OUT.map(({ who, asks, come, board: state }): MomentDef => ({
      id: come,
      beats: [
        { seconds: 1.1, say: "wall-hits", objects: { "old-devil": { state: "slammed" }, board: { state } } },
        { seconds: 2, say: asks, objects: { "old-devil": { state: "straining" } }, elli: { face: HATCH } },
        { seconds: 4.2, say: come, enter: Object.fromEntries(who.map((id, i) => [id, CORNER[i]!])), walk: Object.fromEntries(who.map((id) => [id, byPost(id)])), elli: { face: at(-2.5, 7, 1.2) } },
      ],
    })),
    {
      id: "devil-breaks",
      beats: [
        { seconds: 1, say: "wall-hits", objects: { "old-devil": { state: "slammed" }, board: { state: "split" } } },
        { seconds: 2.2, say: "wall-bursts", objects: { "old-devil": { state: "broken" }, board: { state: "burst" }, "driven-nail": { state: "away" } }, elli: { face: HATCH } },
        { seconds: 2.2, say: "only-branches" },
      ],
    },
    { id: "round-the-bench", beats: [{ seconds: 5, say: "they-gather", walk: Object.fromEntries(FIVE.map((id, i) => [id, at(1.6 + 0.85 * i, 6.6 + (i % 2) * 0.7)])) }] },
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
    { id: "by-the-book", location: ROOM, at: at(0.3, 3.2, FLOOR) },
    { id: "tongue-is-nailed", location: ROOM, at: at(0.9, 0.4, FLOOR) },
  ],
  endings: [{ id: "room-for-six", text: "ending-room" }],
};
