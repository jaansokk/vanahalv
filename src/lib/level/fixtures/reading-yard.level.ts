// An invented yard for reading books in, for the runtime's tests and checks. Nothing here comes from a
// tale, and its passages say so. Elli finds a book on the ground, where a barrel rolls to and fro and
// waits while she reads, another on a table beside a basket she can carry, and strikes a post that
// makes a third appear on a stump. Reading that one to its end opens the gate, once. Past it, in the
// side view, a last book lies on the lane, and a bell ends the level.
//
// Ground: the yard is x -10 to 5 and z -6 to 6, pale as snow, so that a page is tried over a bright
// scene by day and a dark one by night. The lane is x 5 to 17 along z = 0, behind the gate at x 5.4.

import { defineLevel, placeBook, type ReadingDef } from "@vanahalv/level";

const SNOW = "#c9ced4";
const TRODDEN = "#a8a59b";
const FENCE = "#4a3f33";
const WOOD = "#6b543c";

/** An invented reading, as its text or, where its commas fall elsewhere than the original's, cut into the original's phrases. */
const reading = (text: string | string[]): ReadingDef => ({
  ...(typeof text === "string" ? { text } : { text: text.join(""), phrases: text }),
  by: "model",
  review: { status: "unreviewed" },
});

/** An invented passage: an original, which is Estonian since no tale's words may stand here, and its readings. */
const passage = (id: string, n: number, original: string, en: string | string[], et?: string | string[]) => ({
  id,
  original,
  lang: "et",
  readings: { en: reading(en), ...(et === undefined ? {} : { et: reading(et) }) },
  ref: `INVENTED ${n}, no archive`,
  credit: "Invented for tests",
  permission: "text" as const,
  invented: true,
});

// Two pages, on the ground by the barrel's way.
const ground = placeBook({ id: "ground-book", name: "book", location: "yard", at: { x: -4.5, z: 1.6 }, yaw: 20, passages: ["first-page", "second-page"] });
// One page, on a table higher than her hips, which she only reaches for. It comes up a little faster.
const table = placeBook({ id: "table-book", name: "book", location: "yard", at: { x: 0.6, z: -3.3, y: 0.7 }, yaw: 180, passages: ["table-page"], pace: 1.4 });
// Out of sight until the post is struck. Its end opens the gate.
const stump = placeBook({
  id: "stump-book",
  name: "book",
  location: "yard",
  at: { x: 2.6, z: 3, y: 0.45 },
  hidden: true,
  passages: ["stump-page"],
  read: () => ({
    objects: { gate: { state: "open", place: { location: "lane", x: 5.4, z: 0, y: 1.9 } } },
    solve: "gate-opened",
    say: "gate-opens",
    checkpoint: "by-the-gate",
  }),
});
// On the lane, in the side view.
const lane = placeBook({ id: "lane-book", name: "book", location: "lane", at: { x: 10, z: 0 }, yaw: 90, passages: ["lane-page"] });

export default defineLevel({
  format: 1,
  id: "reading-yard",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Reading yard (invented)",
      yard: "Yard",
      lane: "Lane",
      book: "the book",
      basket: "the basket",
      barrel: "the barrel",
      gate: "the gate",
      post: "the post",
      "strike-post": "Strike the post",
      "book-appears": "The post rings, and a book lies on the stump.",
      "gate-opens": "The gate lifts.",
      "barrel-hits": "The barrel rolls into Elli.",
      bell: "the bell",
      "ring-bell": "Ring the bell",
      "ending-bell": "The bell rings. The reading yard is done.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Lugemisõu (välja mõeldud)",
      yard: "Õu",
      lane: "Rada",
      book: "raamat",
      basket: "korv",
      barrel: "tünn",
      gate: "värav",
      post: "post",
      "strike-post": "Löö vastu posti",
      "book-appears": "Post kõliseb ja kännul on raamat.",
      "gate-opens": "Värav tõuseb.",
      "barrel-hits": "Tünn veereb Ellile otsa.",
      bell: "kell",
      "ring-bell": "Helista kella",
      "ending-bell": "Kell heliseb. Lugemisõu on läbitud.",
    },
  },
  variations: [{ id: "time", scope: "playthrough", options: ["daytime", "night"], default: "daytime" }],
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", area: { x: [-10, 5], z: [-6, 6] } },
    { id: "lane", name: "lane", kind: "exterior", view: "side", area: { x: [5, 17], z: [-2.2, 2.2] } },
  ],
  shapes: [
    { id: "yard-ground", at: [-2.5, -0.25, 0], size: [15, 0.5, 12], colour: SNOW },
    { id: "lane-ground", at: [11, -0.25, 0], size: [12, 0.5, 4.4], colour: TRODDEN },
    { id: "fence-west", at: [-10, 0.5, 0], size: [0.15, 1, 12], colour: FENCE },
    { id: "fence-north", at: [-2.5, 0.5, -6], size: [15, 1, 0.15], colour: FENCE },
    { id: "fence-south", at: [-2.5, 0.5, 6], size: [15, 1, 0.15], colour: FENCE },
    { id: "fence-east-north", at: [5, 0.5, -3.35], size: [0.15, 1, 5.3], colour: FENCE },
    { id: "fence-east-south", at: [5, 0.5, 3.35], size: [0.15, 1, 5.3], colour: FENCE },
    { id: "funnel-north", at: [3.8, 0.5, -0.75], size: [2.4, 1, 0.12], colour: FENCE },
    { id: "funnel-south", at: [3.8, 0.5, 0.75], size: [2.4, 1, 0.12], colour: FENCE },
    { id: "lane-end", at: [16.8, 1, 0], size: [0.3, 2, 4.4], colour: FENCE },
    { id: "table", at: [0.6, 0.35, -3.4], size: [1.3, 0.7, 0.6], colour: WOOD },
    { id: "stump", at: [2.6, 0.225, 3], size: [0.5, 0.45, 0.5], colour: WOOD },
  ],
  objects: [
    ground.object,
    table.object,
    stump.object,
    lane.object,
    {
      id: "basket",
      name: "basket",
      location: "yard",
      at: { x: -1.4, z: -2.4 },
      carry: true,
      boxes: [{ at: [0, 0.1, 0], size: [0.32, 0.2, 0.24], colour: "#a08c5c" }],
    },
    { id: "post", name: "post", location: "yard", at: { x: 0.2, z: 3.6 }, solidIn: ["rest"], boxes: [{ at: [0, 0.55, 0], size: [0.14, 1.1, 0.14], colour: FENCE }] },
    { id: "gate", name: "gate", location: "lane", at: { x: 5.4, z: 0 }, state: "closed", solidIn: ["closed"], boxes: [{ at: [0, 0.7, 0], size: [0.2, 1.4, 4.4], colour: WOOD }] },
    {
      id: "bell",
      name: "bell",
      location: "lane",
      at: { x: 14.5, z: -0.5 },
      boxes: [
        { at: [0, 0.8, 0], size: [0.12, 1.6, 0.12], colour: FENCE },
        { at: [0, 1.1, 0.14], size: [0.2, 0.22, 0.16], colour: "#a88a4a" },
      ],
    },
  ],
  books: [ground.book, table.book, stump.book, lane.book],
  // A danger that waits while she reads: it rolls by the first book, and catches her beside it.
  movers: [
    {
      id: "barrel",
      name: "barrel",
      location: "yard",
      path: [
        { x: -8.6, z: 3.4 },
        { x: -2, z: 3.4 },
      ],
      speed: 1.2,
      boxes: [{ at: [0, 0.3, 0], size: [0.9, 0.6, 0.6], colour: "#7a5f42" }],
      restart: { "yard-start": 0 },
      catches: { reach: 1.3, fail: "barrel-hits" },
    },
  ],
  interactions: [
    {
      id: "strike-post",
      target: { object: "post" },
      prompt: "strike-post",
      offered: (ctx) => ctx.world.objects["stump-book"]!.state !== "closed",
      act: () => ({ objects: { "stump-book": { state: "closed" } }, say: "book-appears" }),
    },
    // It ends the level, so it is offered only while Elli faces the bell.
    { id: "ring-bell", target: { object: "bell" }, prompt: "ring-bell", consequential: true, act: () => ({ end: "bell-rung" }) },
  ],
  encounters: [{ id: "gate-opened", area: { x: [-0.6, 4], z: [1, 5] } }],
  checkpoints: [
    { id: "yard-start", location: "yard", at: { x: -7, z: -1 } },
    { id: "by-the-gate", location: "yard", at: { x: 1.6, z: 1.8 } },
    { id: "lane-start", location: "lane", at: { x: 7, z: 0 }, reach: { x: [6.2, 8], z: [-2.2, 2.2] } },
  ],
  start: "yard-start",
  endings: [{ id: "bell-rung", text: "ending-bell" }],
  passages: [
    passage(
      "first-page",
      1,
      "Välja mõeldud algtekst. Üks tüdruk läks üle välja ja leidis lumest raamatu, mida keegi polnud sinna pannud.",
      "Invented words. A girl went over a field and found a book in the snow, one that nobody had put there.",
      "Välja mõeldud sõnad. Tüdruk läks üle põllu ja leidis lume seest raamatu, mille sinna polnud pannud keegi.",
    ),
    passage(
      "second-page",
      2,
      "Ta pühkis lume ära ja lõi raamatu lahti. „Kes seda loeb,“ seisis seal, „see ärgu kiirustagu.“",
      "She brushed the snow away and opened it. “Whoever reads this,” it said, “need not hurry.”",
      "Ta pühkis lume pealt ja avas raamatu. „Kes seda loeb,“ oli seal kirjas, „ärgu rutaku.“",
    ),
    // As long as a page may be, to try on the narrowest screen, and with a word that has to wrap.
    passage(
      "table-page",
      3,
      "Laual oli teine raamat ja selle leht oli pikk: seal räägiti korvist, mis tuli käest panna, sest kahe käega raamatut hoides ei kanna keegi midagi muud, ja sõnast ülipikksõnaüheegatühikuta, mis ei mahtunud ühele reale.",
      [
        "On the table lay another book, and its page was long: it told of a basket ",
        "that had to be put down, ",
        "since nobody who holds a book in both hands carries anything else, ",
        "and of a word ",
        "that would not fit on any one line of it.",
      ],
      [
        "Laual oli teine raamat, mille leht oli pikk: see rääkis korvist, ",
        "mis tuli maha panna, ",
        "sest kes hoiab raamatut kahe käega, ei kanna midagi muud, ",
        "ja sõnast ülipikksõnaüheegatühikuta, ",
        "mis ei mahtunud ühelegi reale.",
      ],
    ),
    passage("stump-page", 4, "Känd oli tühi. Siis lõi keegi vastu posti ja enam ei olnud.", "The stump was bare. Then somebody struck the post and it was bare no more."),
    passage("lane-page", 5, "Raja peal oli viimane raamat. Selles oli üksainus rida.", "On the lane lay the last book. It held a single line.", "Rajal oli viimane raamat. Selles oli ainult üks rida."),
  ],
});
