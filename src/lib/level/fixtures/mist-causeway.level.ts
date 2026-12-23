// An invented level for companions, arrivals and staged moments. Nothing here comes from a tale.
// Elli leads five berry-pickers out of a yard, seen from above, through a turn of the camera onto a
// causeway in a side view, where a board is gone from the way. She can raise the flag at the marker
// so they wait, and lower it so they come on. Only a running jump takes her over the gap: one that
// falls short puts her back with all five. As she lands, they leap after her and the mist takes
// them. On the green beyond, seen from above again, she rings a bell for them: two come out of the
// mist and stand by the bell, and at the second ring the other three come and go with her.
//
// Ground: the yard is x -12 to 2 and z -7 to 7. The turn onto the causeway begins at the yard's
// posts at x -1 and settles at the milestone at x 6. The causeway runs along z = 0 from x 2 to 29,
// with the marker at x 11.5 and the gap at x 15.6 to 17.8. The second turn begins at the stile at
// x 26 and settles between the green's posts at x 30.5. The green is x 29 to 46 and z -7 to 7, with
// the bell at x 37 and the gate at x 45. The mist lies beyond the green's north side, open at x 34.
//
// The pickers walk behind the lane, 0.75 m from it, so everything along the causeway leaves them
// that way free.

import { defineLevel, type MomentDef } from "@vanahalv/level";

const GROUND = "#4f5140";
const LANE = "#5e5643";
const FENCE = "#4a3f33";
const HEDGE = "#40512f";
const WOOD = "#7a6247";
const STONE = "#8d8a7f";
const MIST = "#8f99a0";
const FLAG = "#b04a32";

const PICKERS = ["fern", "reed", "sedge", "moss", "heath"] as const;
/** The same for each of `ids`. */
const each = <T>(ids: readonly string[], value: T): Record<string, T> => Object.fromEntries(ids.map((id) => [id, value]));
/** Where the first two stand by the bell. */
const BY_THE_BELL = { fern: { location: "green", x: 35.4, z: -2.6 }, reed: { location: "green", x: 38.6, z: -2.6 } } as const;

/**
 * They run up to the edge for `runUp` seconds, and leap after her into the mist. In two rows, so they
 * pass one another whatever order they come in, and near enough to the edge that all of them leap
 * into the mist. One leap's length for all, or those behind would run into those before them in the air.
 */
const intoTheMist = (id: string, runUp: number): MomentDef => ({
  id,
  beats: [
    { seconds: runUp, run: true, walk: { fern: { x: 15.15, z: -0.75 }, reed: { x: 14.75, z: -1.5 }, sedge: { x: 14.35, z: -0.75 }, moss: { x: 13.95, z: -1.5 }, heath: { x: 13.55, z: -0.75 } } },
    { seconds: 1.1, say: "they-follow", leap: { fern: { x: 2.6, z: 0, height: 0.7 }, reed: { x: 2.6, z: 0, height: 0.55 }, sedge: { x: 2.6, z: 0, height: 0.6 }, moss: { x: 2.6, z: 0, height: 0.75 }, heath: { x: 2.6, z: 0, height: 0.5 } }, vanish: [...PICKERS] },
    { seconds: 0.8 },
  ],
});

export default defineLevel({
  format: 1,
  id: "mist-causeway",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Mist causeway (invented)",
      yard: "Pickers' yard",
      causeway: "Causeway",
      green: "Far green",
      fern: "the tall picker",
      reed: "the picker in a scarf",
      sedge: "the old picker",
      moss: "the young picker",
      heath: "the last picker",
      "set-out": "The pickers fall in behind Elli.",
      marker: "the marker",
      "raise-flag": "Raise the flag",
      "flag-raised": "The pickers stop and wait.",
      "lower-flag": "Lower the flag",
      "flag-lowered": "The pickers come on.",
      "gap-fail": "The jump falls short. Elli climbs back to the pickers.",
      "they-follow": "The pickers leap after her.",
      "all-lost": "The mist has taken all five.",
      bell: "the bell",
      ring: "Ring the bell",
      "two-come": "Two pickers come out of the mist.",
      "three-come": "The other three come out of the mist.",
      gate: "the gate",
      "go-home": "Go home with everyone",
      "ending-home": "Elli and the five pickers are home. The mist causeway is done.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Udutee (välja mõeldud)",
      yard: "Korjajate õu",
      causeway: "Tamm",
      green: "Kauge plats",
      fern: "pikk korjaja",
      reed: "rätikuga korjaja",
      sedge: "vana korjaja",
      moss: "noor korjaja",
      heath: "viimane korjaja",
      "set-out": "Korjajad tulevad Elli järel.",
      marker: "tähis",
      "raise-flag": "Tõsta lipp",
      "flag-raised": "Korjajad jäävad seisma ja ootavad.",
      "lower-flag": "Lase lipp alla",
      "flag-lowered": "Korjajad tulevad edasi.",
      "gap-fail": "Hüpe jääb lühikeseks. Elli ronib korjajate juurde tagasi.",
      "they-follow": "Korjajad hüppavad talle järele.",
      "all-lost": "Udu on võtnud kõik viis.",
      bell: "kell",
      ring: "Helista kella",
      "two-come": "Kaks korjajat tulevad udust välja.",
      "three-come": "Ülejäänud kolm tulevad udust välja.",
      gate: "värav",
      "go-home": "Mine kõigiga koju",
      "ending-home": "Elli ja viis korjajat on kodus. Udutee on läbitud.",
    },
  },
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", area: { x: [-12, 2], z: [-7, 7] } },
    { id: "causeway", name: "causeway", kind: "exterior", view: "side", lane: 0, area: { x: [2, 29], z: [-2, 2] } },
    { id: "green", name: "green", kind: "exterior", view: "iso", area: { x: [29, 46], z: [-7, 7] } },
  ],
  turns: [
    { id: "onto-the-causeway", from: "yard", to: "causeway", area: { x: [-2, 7], z: [-3, 3] }, begins: { x: -1, z: 0 }, settles: { x: 6, z: 0 } },
    { id: "into-the-green", from: "causeway", to: "green", area: { x: [25, 31], z: [-2, 2] }, begins: { x: 26, z: 0 }, settles: { x: 30.5, z: 0 } },
  ],
  shapes: [
    // The yard, fenced, open to the east where the way narrows onto the causeway.
    { id: "yard-ground", at: [-5, -0.25, 0], size: [18, 0.5, 14], colour: GROUND },
    { id: "yard-west", at: [-12, 0.5, 0], size: [0.15, 1, 14], colour: FENCE },
    { id: "yard-north", at: [-6, 0.5, -7], size: [12, 1, 0.15], colour: FENCE },
    { id: "yard-south", at: [-6, 0.5, 7], size: [12, 1, 0.15], colour: FENCE },
    { id: "yard-east-north", at: [0, 0.5, -5], size: [0.15, 1, 4], colour: FENCE },
    { id: "yard-east-south", at: [0, 0.5, 5], size: [0.15, 1, 4], colour: FENCE },
    { id: "funnel-north-1", at: [1.5, 0.5, -3], size: [3, 1, 0.12], colour: FENCE },
    { id: "funnel-south-1", at: [1.5, 0.5, 3], size: [3, 1, 0.12], colour: FENCE },
    { id: "funnel-north-2", at: [5, 0.5, -1.95], size: [4, 1, 0.12], colour: FENCE },
    { id: "funnel-south-2", at: [5, 0.2, 1.9], size: [4, 0.4, 0.12], colour: FENCE },
    // Far enough off the fence that she and one of them pass each other behind it.
    { id: "hut", at: [-8.9, 1.2, -4.2], size: [3, 2.4, 2.6], colour: "#6d5f4c" },
    { id: "milestone", at: [6, 0.6, -1.75], size: [0.4, 1.2, 0.25], colour: STONE },
    // The causeway, with the gap across it and mist in it.
    { id: "causeway-west", at: [9.8, -1.25, 0], size: [11.6, 2.5, 4], colour: LANE },
    { id: "gap-floor", at: [16.7, -2.75, 0], size: [2.2, 0.5, 4], colour: "#262b24" },
    { id: "gap-mist", at: [16.7, -1.4, 0], size: [2.2, 0.6, 4], colour: MIST, solid: false },
    { id: "causeway-east", at: [23.4, -1.25, 0], size: [11.2, 2.5, 4], colour: LANE },
    { id: "causeway-hedge-west", at: [11.3, 0.4, -2.2], size: [8.6, 0.8, 0.3], colour: HEDGE },
    { id: "causeway-hedge-east", at: [22.4, 0.4, -2.2], size: [9.2, 0.8, 0.3], colour: HEDGE },
    { id: "stile", at: [26, 0.45, -1.75], size: [0.2, 0.9, 0.4], colour: WOOD },
    // The green, its north side open to the mist at x 34 and its gate at x 45.
    { id: "green-ground", at: [37.5, -0.25, 0], size: [17, 0.5, 14], colour: GROUND },
    { id: "green-post-north", at: [30.5, 0.8, -2.2], size: [0.3, 1.6, 0.3], colour: WOOD },
    { id: "green-post-south", at: [30.5, 0.8, 2.2], size: [0.3, 1.6, 0.3], colour: WOOD },
    { id: "green-west-north", at: [29, 0.6, -4.6], size: [0.3, 1.2, 4.8], colour: HEDGE },
    { id: "green-west-south", at: [29, 0.4, 4.6], size: [0.3, 0.8, 4.8], colour: HEDGE },
    { id: "green-north-west", at: [30.9, 0.6, -7], size: [3.8, 1.2, 0.3], colour: HEDGE },
    { id: "green-north-east", at: [40.6, 0.6, -7], size: [10.8, 1.2, 0.3], colour: HEDGE },
    { id: "green-south", at: [37.5, 0.4, 7], size: [17, 0.8, 0.3], colour: HEDGE },
    { id: "green-east-north", at: [46, 0.6, -4], size: [0.3, 1.2, 6], colour: FENCE },
    { id: "green-east-south", at: [46, 0.6, 4], size: [0.3, 1.2, 6], colour: FENCE },
    { id: "green-mist", at: [34, 0.9, -8.2], size: [3.6, 1.8, 1.6], colour: MIST },
  ],
  companions: [
    { id: "fern", name: "fern", asset: "library:human_farmer", height: 1.75 },
    { id: "reed", name: "reed", asset: "library:human_woman_medieval", height: 1.6 },
    { id: "sedge", name: "sedge", asset: "library:human_villager", height: 1.65 },
    { id: "moss", name: "moss", asset: "library:human_woman_adventurer", height: 1.55 },
    { id: "heath", name: "heath", asset: "library:human_adventurer", height: 1.7 },
  ],
  objects: [
    // The marker stands before the lane, so the pickers' way behind it is free.
    {
      id: "marker",
      name: "marker",
      location: "causeway",
      at: { x: 11.5, z: 0.75 },
      state: "lowered",
      boxes: [{ at: [0, 0.55, 0], size: [0.08, 1.1, 0.08], colour: WOOD }],
    },
    { id: "flag", name: "marker", location: "causeway", at: { x: 11.68, z: 0.75, y: 0.35 }, boxes: [{ at: [0, 0, 0], size: [0.3, 0.2, 0.03], colour: FLAG }] },
    {
      id: "bell",
      name: "bell",
      location: "green",
      at: { x: 37, z: -1.8 },
      boxes: [
        { at: [-0.45, 0.65, 0], size: [0.12, 1.3, 0.12], colour: WOOD },
        { at: [0.45, 0.65, 0], size: [0.12, 1.3, 0.12], colour: WOOD },
        { at: [0, 1.32, 0], size: [1.1, 0.12, 0.14], colour: WOOD },
        { at: [0, 1.02, 0], size: [0.3, 0.32, 0.3], colour: "#a88b46" },
      ],
      solidIn: ["rest"],
    },
    {
      id: "gate",
      name: "gate",
      location: "green",
      at: { x: 45.6, z: 0 },
      boxes: [
        { at: [0, 0.6, -0.95], size: [0.16, 1.2, 0.16], colour: WOOD },
        { at: [0, 0.6, 0.95], size: [0.16, 1.2, 0.16], colour: WOOD },
        { at: [0, 0.75, 0], size: [0.08, 0.12, 1.8], colour: WOOD },
        { at: [0, 0.4, 0], size: [0.08, 0.12, 1.8], colour: WOOD },
      ],
      solidIn: ["rest"],
    },
  ],
  facts: { rings: 0 },
  interactions: [
    {
      id: "raise-flag",
      target: { object: "marker" },
      prompt: "raise-flag",
      offered: (ctx) => ctx.world.objects.marker?.state === "lowered" && !ctx.solved("across"),
      act: () => ({
        say: "flag-raised",
        objects: { marker: { state: "raised" }, flag: { place: { location: "causeway", x: 11.68, z: 0.75, y: 1 } } },
        companions: each(PICKERS, { doing: "waiting" as const }),
        checkpoint: "by-the-marker",
      }),
    },
    {
      id: "lower-flag",
      target: { object: "marker" },
      prompt: "lower-flag",
      offered: (ctx) => ctx.world.objects.marker?.state === "raised" && !ctx.solved("across"),
      act: () => ({
        say: "flag-lowered",
        objects: { marker: { state: "lowered" }, flag: { place: { location: "causeway", x: 11.68, z: 0.75, y: 0.35 } } },
        companions: each(PICKERS, { doing: "following" as const }),
        // Saved as the raising is, or a missed jump would put the flag up again.
        checkpoint: "by-the-marker",
      }),
    },
    {
      id: "ring",
      target: { object: "bell" },
      prompt: "ring",
      offered: (ctx) => (ctx.world.facts.rings as number) < 2,
      act: (ctx) =>
        ctx.world.facts.rings === 0
          ? // The first two come in as a moment that Elli watches, and wait where it leaves them.
            { stage: "two-come", facts: { rings: 1 }, companions: { fern: { doing: "waiting", place: BY_THE_BELL.fern }, reed: { doing: "waiting", place: BY_THE_BELL.reed } }, checkpoint: "by-the-bell" }
          : // The other three walk in one after another while play goes on, and all five go with her.
            {
              say: "three-come",
              facts: { rings: 2 },
              companions: { ...each(["fern", "reed"], { doing: "following" as const }), ...each(["sedge", "moss", "heath"], { doing: "following" as const, from: { location: "green", x: 34, z: -6.2 } }) },
              solve: "gathered",
              checkpoint: "by-the-bell",
            },
    },
    { id: "go-home", target: { object: "gate" }, prompt: "go-home", consequential: true, offered: (ctx) => ctx.solved("gathered"), act: () => ({ end: "home" }) },
  ],
  arrivals: [
    { id: "set-out", area: { x: [4, 7], z: [-2, 2] }, act: () => ({ say: "set-out" }) },
    // Landed beyond the gap: the pickers leap after her, and with the moment over they are gone, all
    // at once and saved so.
    {
      id: "over-the-gap",
      area: { x: [17.6, 21], z: [-2, 2] },
      landed: true,
      act: (ctx) => ({ stage: ctx.world.objects.marker?.state === "raised" ? "from-the-flag" : "into-the-mist", say: "all-lost", companions: each(PICKERS, { doing: "away" as const }), solve: "across", checkpoint: "far-bank" }),
    },
  ],
  moments: [
    intoTheMist("into-the-mist", 1.5),
    // From where they wait at the flag they have further to run.
    intoTheMist("from-the-flag", 2.8),
    {
      id: "two-come",
      beats: [
        { seconds: 1.6, say: "two-come", enter: { fern: { x: 34, z: -6.2 } }, walk: { fern: { x: BY_THE_BELL.fern.x, z: BY_THE_BELL.fern.z } }, run: true },
        { seconds: 2.4, enter: { reed: { x: 34, z: -6.2 } }, walk: { reed: { x: BY_THE_BELL.reed.x, z: BY_THE_BELL.reed.z } }, run: true },
      ],
    },
  ],
  hazards: [{ id: "gap", area: { x: [15.6, 17.8], z: [-2, 2] }, below: -0.7, fail: "gap-fail" }],
  encounters: [
    { id: "across", area: { x: [8, 21], z: [-2, 2] } },
    { id: "gathered", area: { x: [31.2, 46], z: [-7, 7] } },
  ],
  checkpoints: [
    { id: "start", location: "yard", at: { x: -6, z: 1.5 } },
    { id: "on-the-causeway", location: "causeway", at: { x: 9.5, z: 0 }, reach: { x: [9, 10], z: [-2, 2] } },
    { id: "by-the-marker", location: "causeway", at: { x: 11.5, z: 0 } },
    { id: "far-bank", location: "causeway", at: { x: 20, z: 0 } },
    { id: "by-the-bell", location: "green", at: { x: 37, z: -0.6 } },
  ],
  start: "start",
  endings: [{ id: "home", text: "ending-home" }],
});
