// An invented level for doors and interiors in one continuous place. Nothing here comes from a tale.
// Elli opens the cottage's front door, banks its fire, slips past the housekeeper by hiding behind
// the dresser, and carries a sack out into the yard and back. She takes it down the lane in a side
// view into the barn, hides behind a bale from the farmhand, and hangs it on the peg. On the way are
// an open side door, a barred back door that can't be used, a bake-house whose walls keep a sleeping
// owl unseen until Elli goes in, and the barn's back doorway, blocked by crates.
//
// Ground: the yard is x -16 to 8 and z -11 to 9, seen from above. The cottage is x -12 to -4 and
// z -8 to -2: its front door at x -8 in the south wall, its side door at z -5 in the east wall and
// its back door at x -8 in the north wall. The bake-house is x 0 to 4 and z -9 to -5.5, its door at
// x 2. The lane runs along z = 0 from x 8 to 36, seen from the side, through the barn, x 16 to 26
// and z -2.5 to 3.5, with its door at x 16 and its blocked back doorway at x 26.
//
// A door is written shut, as a room that can't be entered holds it. Its spot is the middle of its
// leaf at handle height, less the 0.3 m above a target that Elli reaches for, so she reaches for
// the handle. Opening it swings the leaf aside about its hinge, where it no longer blocks.

import { defineLevel, type Box, type InteractionDef, type ObjectChange, type ObjectDef, type ShapeDef } from "@vanahalv/level";

const GROUND = "#4f5140";
const LANE = "#5e5643";
const FENCE = "#4a3f33";
const WALL = "#6d5f4c";
const BAKE = "#7a6a58";
const ROOF = "#3f342b";
const DOOR = "#8a6a45";
const BARRED = "#5a4a3a";
const HANDLE = "#d8c9a0";

/** Where a door's spot stands above the ground: its handle's height, less the reach's lift. */
const HANDLE_SPOT = 0.7;

/** A door's leaf, 1 m wide, with a handle on each face. */
const leaf = (colour: string, handles = true): Box[] => [
  { at: [0, 0.35, 0], size: [1, 2.05, 0.08], colour },
  ...(handles
    ? ([
        { at: [0.33, 0.3, 0.07], size: [0.12, 0.05, 0.05], colour: HANDLE },
        { at: [0.33, 0.3, -0.07], size: [0.12, 0.05, 0.05], colour: HANDLE },
      ] as Box[])
    : []),
];

/** A door, shut as written: its leaf stands in the wall at `x`, `z`, turned `yaw`. */
function door(id: string, location: string, x: number, z: number, yaw: number, boxes: Box[]): ObjectDef {
  return { id, name: id, location, at: { x, z, y: HANDLE_SPOT }, yaw, state: "shut", solidIn: ["shut"], boxes };
}

/** How each door stands open: swung aside about its hinge, against the wall's inside or out. */
const OPEN: Record<string, ObjectChange> = {
  "front-door": { state: "open", place: { location: "cottage", x: -8.46, z: -2.55, y: HANDLE_SPOT }, yaw: 90 },
  "side-door": { state: "open", place: { location: "cottage", x: -4.55, z: -5.46, y: HANDLE_SPOT }, yaw: 0 },
  "bake-house-door": { state: "open", place: { location: "bake-house", x: 1.54, z: -6.05, y: HANDLE_SPOT }, yaw: 90 },
  // The barn's door swings out towards the camera, so the side view sees it open.
  "barn-door": { state: "open", place: { location: "lane", x: 15.45, z: 0.64, y: HANDLE_SPOT }, yaw: 0 },
  "barn-back-door": { state: "open", place: { location: "barn", x: 25.45, z: -0.64, y: HANDLE_SPOT }, yaw: 0 },
};

/** Opening a door with Interact: an ordinary interaction, offered while it is shut. It leaves Elli where she stands. */
function opens(id: string): InteractionDef {
  return { id: `open-${id}`, target: { object: id }, prompt: "open-door", offered: (ctx) => ctx.world.objects[id]?.state === "shut", act: () => ({ objects: { [id]: OPEN[id]! } }) };
}

/**
 * A wall along x or z with a doorway 1.1 m wide in it, at `door`, and a lintel over it: two pieces
 * and the lintel, each with `extra`, as hiding it from the room inside.
 */
function wallWithDoor(id: string, along: "x" | "z", at: number, from: number, to: number, door: number, height: number, extra: Partial<ShapeDef> & { colour: string }): ShapeDef[] {
  const half = 0.55;
  const t = 0.2;
  const piece = (pid: string, a: number, b: number, y: number, h: number): ShapeDef => {
    const mid = (a + b) / 2;
    const len = b - a;
    return along === "x"
      ? { id: pid, at: [mid, y, at], size: [len, h, t], ...extra }
      : { id: pid, at: [at, y, mid], size: [t, h, len], ...extra };
  };
  return [
    piece(`${id}-a`, from - t / 2, door - half, height / 2, height),
    piece(`${id}-b`, door + half, to + t / 2, height / 2, height),
    piece(`${id}-lintel`, door - half, door + half, (2.1 + height) / 2, height - 2.1),
  ];
}

/** Where Elli hides behind the dresser from the housekeeper, and behind the bale from the farmhand. */
const NOOK = { x: [-7.1, -5.3], z: [-7.9, -6.95] } as const;
const BEHIND_BALE = { x: [20.5, 22.1] } as const;

export default defineLevel({
  format: 1,
  id: "cottage-yard",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Cottage yard (invented)",
      yard: "Yard",
      cottage: "Cottage",
      "bake-house": "Bake-house",
      lane: "Lane",
      barn: "Barn",
      "front-door": "the front door",
      "side-door": "the side door",
      "back-door": "the back door",
      "bake-house-door": "the bake-house door",
      "barn-door": "the barn door",
      "barn-back-door": "the barn's back door",
      "open-door": "Open the door",
      hearth: "the hearth",
      "bank-fire": "Bank the fire",
      "fire-banked": "Elli banks the fire, and outside the day moves on.",
      dresser: "the dresser",
      sack: "the sack",
      oven: "the oven",
      owl: "the owl",
      bale: "the bale",
      crates: "the crates",
      housekeeper: "the housekeeper",
      farmhand: "the farmhand",
      "housekeeper-sees": "The housekeeper sees Elli and shoos her back.",
      "farmhand-sees": "The farmhand sees Elli and sends her back.",
      "hang-sack": "Hang the sack on the peg",
      "ending-sack": "The sack hangs on its peg in the barn. The cottage yard is done.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Taluõu (välja mõeldud)",
      yard: "Õu",
      cottage: "Tare",
      "bake-house": "Leivaköök",
      lane: "Rada",
      barn: "Küün",
      "front-door": "esiuks",
      "side-door": "külguks",
      "back-door": "tagauks",
      "bake-house-door": "leivaköögi uks",
      "barn-door": "küüni uks",
      "barn-back-door": "küüni tagauks",
      "open-door": "Ava uks",
      hearth: "kolle",
      "bank-fire": "Kata tuli tuhaga",
      "fire-banked": "Elli katab tule tuhaga ja väljas läheb päev edasi.",
      dresser: "kapp",
      sack: "kott",
      oven: "ahi",
      owl: "öökull",
      bale: "heinapall",
      crates: "kastid",
      housekeeper: "majapidajanna",
      farmhand: "sulane",
      "housekeeper-sees": "Majapidajanna näeb Ellit ja ajab ta tagasi.",
      "farmhand-sees": "Sulane näeb Ellit ja saadab ta tagasi.",
      "hang-sack": "Riputa kott varna",
      "ending-sack": "Kott ripub küünis varnas. Taluõu on läbitud.",
    },
  },
  variations: [{ id: "time", scope: "playthrough", options: ["daytime", "evening"], default: "daytime" }],
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", area: { x: [-16, 8], z: [-11, 9] } },
    { id: "cottage", name: "cottage", kind: "interior", view: "iso", distance: 0.75, area: { x: [-12, -4], z: [-8, -2] }, doors: ["front-door", "side-door", "back-door"], ceiling: 2.4 },
    // The bake-house can't be entered without its oven's model: if that can't be loaded, its door stays shut.
    { id: "bake-house", name: "bake-house", kind: "interior", view: "iso", distance: 0.8, area: { x: [0, 4], z: [-9, -5.5] }, doors: ["bake-house-door"], needs: ["library:house_oven_stove"], ceiling: 2.4 },
    { id: "lane", name: "lane", kind: "exterior", view: "side", area: { x: [8, 36], z: [-3, 4.5] } },
    { id: "barn", name: "barn", kind: "interior", view: "side", distance: 0.8, area: { x: [16, 26], z: [-2.5, 3.5] }, doors: ["barn-door", "barn-back-door"], ceiling: 3 },
  ],
  // Over each sill that Elli walks through, the camera comes a little closer as she goes in, from
  // the door's line to a metre inside, and goes back as she comes out. A shut door holds her before
  // the line, so the camera and the roof stay as they are until it is open. Each is as wide as its
  // doorway and no deeper than it needs, since walking along the wall inside past the doorway crosses it.
  turns: [
    { id: "front-sill", from: "yard", to: "cottage", area: { x: [-8.6, -7.4], z: [-2.95, -1.9] }, begins: { x: -8, z: -1.9 }, settles: { x: -8, z: -2.9 } },
    { id: "side-sill", from: "yard", to: "cottage", area: { x: [-4.95, -3.9], z: [-5.6, -4.4] }, begins: { x: -3.9, z: -5 }, settles: { x: -4.9, z: -5 } },
    { id: "bake-house-sill", from: "yard", to: "bake-house", area: { x: [1.4, 2.6], z: [-6.45, -5.4] }, begins: { x: 2, z: -5.4 }, settles: { x: 2, z: -6.4 } },
    { id: "barn-sill", from: "lane", to: "barn", area: { x: [15.9, 16.95], z: [-0.8, 0.8] }, begins: { x: 15.9, z: 0 }, settles: { x: 16.9, z: 0 } },
  ],
  lights: [
    // A story event: banking the fire moves the day on, inside and out.
    { id: "fire-banked", later: 1, active: (ctx) => ctx.solved("bank-fire") },
  ],
  // Each room is lit only by what shines in it: the cottage by its hearth, which glows low once
  // banked, its window and its doors while they stand open; the bake-house by its oven and door;
  // the barn by its lantern and doors. A window or a doorway lets in the time of day's light.
  sources: [
    { id: "hearth-fire", object: "hearth", at: { x: -11.2, z: -3.1, y: 1.1 }, colour: "#ff9a4a", strength: 8, reach: 7, states: { banked: 0.2 } },
    { id: "window-light", at: { x: -10, z: -2.7, y: 1.4 }, colour: "#dfe6ee", strength: 3, reach: 5, window: true },
    { id: "front-doorway", object: "front-door", at: { x: -8, z: -3, y: 1.2 }, colour: "#dfe6ee", strength: 2, reach: 4.5, states: { shut: 0 }, window: true },
    { id: "side-doorway", object: "side-door", at: { x: -5, z: -5, y: 1.2 }, colour: "#dfe6ee", strength: 2, reach: 4.5, states: { shut: 0 }, window: true },
    { id: "oven-fire", at: { x: 2.9, z: -7.6, y: 0.6 }, colour: "#ff8a3d", strength: 4, reach: 4.5 },
    { id: "bake-house-doorway", object: "bake-house-door", at: { x: 2.4, z: -6.5, y: 1.2 }, colour: "#dfe6ee", strength: 2, reach: 4, states: { shut: 0 }, window: true },
    { id: "lantern-light", at: { x: 21, z: 0.5, y: 2.3 }, colour: "#ffb766", strength: 4, reach: 7 },
    { id: "barn-doorway", object: "barn-door", at: { x: 17, z: 0, y: 1.2 }, colour: "#dfe6ee", strength: 2, reach: 4.5, states: { shut: 0 }, window: true },
    { id: "barn-back-doorway", object: "barn-back-door", at: { x: 25, z: 0, y: 1.2 }, colour: "#dfe6ee", strength: 2, reach: 4.5, states: { shut: 0 }, window: true },
  ],
  shapes: [
    { id: "yard-ground", at: [-4, -0.25, -1], size: [24, 0.5, 20], colour: GROUND },
    { id: "lane-ground", at: [22, -1, 0.75], size: [28, 2, 7.5], colour: LANE },
    // The yard's fences, open onto the lane through a funnel that brings Elli onto its line.
    { id: "fence-west", at: [-16, 0.5, -1], size: [0.15, 1, 20], colour: FENCE },
    { id: "fence-north", at: [-4, 0.5, -11], size: [24, 1, 0.15], colour: FENCE },
    { id: "fence-south", at: [-4, 0.5, 9], size: [24, 1, 0.15], colour: FENCE },
    { id: "fence-east-north", at: [8, 0.5, -5.875], size: [0.15, 1, 10.25], colour: FENCE },
    { id: "fence-east-south", at: [8, 0.5, 4.875], size: [0.15, 1, 8.25], colour: FENCE },
    { id: "funnel-north", at: [6, 0.5, -0.75], size: [4, 1, 0.12], colour: FENCE },
    { id: "funnel-south", at: [6, 0.5, 0.75], size: [4, 1, 0.12], colour: FENCE },
    { id: "lane-end", at: [35.8, 1, 0.75], size: [0.3, 2, 7.5], colour: FENCE },

    // The cottage. Its roof and the walls that face the camera hide while Elli is inside, gradually
    // as she crosses a sill.
    { id: "cottage-floor", at: [-8, 0.01, -5], size: [7.8, 0.02, 5.8], colour: "#6b5a47", solid: false },
    { id: "cottage-west", at: [-12, 1.2, -5], size: [0.2, 2.4, 6.2], colour: WALL },
    ...wallWithDoor("cottage-north", "x", -8, -12, -4, -8, 2.4, { colour: WALL }),
    ...wallWithDoor("cottage-south", "x", -2, -12, -4, -8, 2.4, { colour: WALL, hiddenFrom: ["cottage"] }),
    ...wallWithDoor("cottage-east", "z", -4, -8, -2, -5, 2.4, { colour: WALL, hiddenFrom: ["cottage"] }),
    { id: "cottage-roof", at: [-8, 2.5, -5], size: [8.6, 0.2, 6.6], colour: ROOF, hiddenFrom: ["cottage"] },
    // The cottage's window, by the hearth, which glows in the yard with the fire's light inside: low
    // once it is banked.
    { id: "cottage-window", at: [-10, 1.4, -2], size: [0.9, 0.7, 0.26], colour: "#2f2a24", glow: "#f0d6a0", glowsWith: "hearth-fire", solid: false, hiddenFrom: ["cottage"] },

    // The bake-house. Its walls and roof stay whole while Elli walks behind it, as everything does,
    // so the owl inside stays unseen until she goes in. Behind it she is hidden too, and her glow
    // shows her, never the owl.
    { id: "bake-house-floor", at: [2, 0.01, -7.25], size: [3.8, 0.02, 3.3], colour: "#6b5a47", solid: false },
    { id: "bake-house-west", at: [0, 1.2, -7.25], size: [0.2, 2.4, 3.7], colour: BAKE },
    { id: "bake-house-north", at: [2, 1.2, -9], size: [4.2, 2.4, 0.2], colour: BAKE },
    { id: "bake-house-east", at: [4, 1.2, -7.25], size: [0.2, 2.4, 3.7], colour: BAKE, hiddenFrom: ["bake-house"] },
    ...wallWithDoor("bake-house-south", "x", -5.5, 0, 4, 2, 2.4, { colour: BAKE, hiddenFrom: ["bake-house"] }),
    { id: "bake-house-roof", at: [2, 2.5, -7.25], size: [4.6, 0.2, 4.1], colour: ROOF, hiddenFrom: ["bake-house"] },
    // The oven's body, inside its model, so Elli can't walk into it, and its mouth, which glows with its fire.
    { id: "oven-body", at: [2.9, 0.5, -8.25], size: [1.1, 1, 0.9], colour: "#4a4038" },
    { id: "oven-mouth", at: [2.9, 0.55, -7.785], size: [0.5, 0.3, 0.04], colour: "#2a201a", glow: "#ff8a3d", glowsWith: "oven-fire", solid: false },

    // The barn on the lane. Its roof and front wall hide while Elli is inside.
    { id: "barn-floor", at: [21, 0.01, 0.5], size: [9.8, 0.02, 5.8], colour: "#6b5a47", solid: false },
    ...wallWithDoor("barn-west", "z", 16, -2.5, 3.5, 0, 3, { colour: WALL }),
    ...wallWithDoor("barn-east", "z", 26, -2.5, 3.5, 0, 3, { colour: WALL }),
    { id: "barn-back", at: [21, 1.5, -2.5], size: [10.2, 3, 0.2], colour: WALL },
    { id: "barn-front", at: [21, 1.5, 3.5], size: [10.2, 3, 0.2], colour: WALL, hiddenFrom: ["barn"] },
    { id: "barn-roof", at: [21, 3.1, 0.5], size: [10.6, 0.2, 6.6], colour: ROOF, hiddenFrom: ["barn"] },
    { id: "barn-lantern", at: [21, 2.3, 0.5], size: [0.18, 0.26, 0.18], colour: "#3b3026", glow: "#ffcf86", glowsWith: "lantern-light", solid: false },
    // The peg the sack hangs on.
    { id: "peg", at: [25.5, 1.4, -0.5], size: [0.5, 0.06, 0.06], colour: FENCE },
  ],
  objects: [
    door("front-door", "cottage", -8, -2, 0, leaf(DOOR)),
    // The side door is open from the start: begin swings it.
    door("side-door", "cottage", -4, -5, 90, leaf(DOOR)),
    // The back door can't be used: no handle, barred inside, and nothing offered for it.
    door("back-door", "cottage", -8, -8, 0, [
      ...leaf(BARRED, false),
      { at: [0, 0.2, 0.09], size: [1.3, 0.12, 0.08], colour: "#3a3028" },
      { at: [0, -0.3, 0.09], size: [1.3, 0.12, 0.08], colour: "#3a3028" },
    ]),
    door("bake-house-door", "bake-house", 2, -5.5, 0, leaf(DOOR)),
    door("barn-door", "barn", 16, 0, 90, leaf(DOOR)),
    door("barn-back-door", "barn", 26, 0, 90, leaf(DOOR)),
    // Inside the cottage: the hearth, the tall dresser Elli hides behind, and the sack in the nook behind it.
    {
      id: "hearth",
      name: "hearth",
      location: "cottage",
      at: { x: -11.3, z: -2.8 },
      state: "lit",
      solidIn: ["lit", "banked"],
      boxes: [
        { at: [0, 0.4, 0], size: [1, 0.8, 0.9], colour: "#7d7468" },
        // Its fire glows as the hearth's light shines: low once it is banked.
        { at: [0.05, 0.85, 0], size: [0.6, 0.1, 0.5], colour: "#5a2a18", glow: "#ff8a3a", glowsWith: "hearth-fire" },
      ],
    },
    {
      id: "dresser",
      name: "dresser",
      location: "cottage",
      at: { x: -6.2, z: -6.5 },
      solidIn: ["rest"],
      boxes: [
        { at: [0, 1, 0], size: [1.4, 2, 0.6], colour: "#5c4632" },
        { at: [0, 2.05, 0], size: [1.5, 0.1, 0.7], colour: "#4a3826" },
      ],
    },
    { id: "sack", name: "sack", asset: "library:item_cloth_sack", size: 0.55, carry: true, location: "cottage", at: { x: -5.6, z: -7.55 } },
    // The bake-house's oven, the model it needs, and the owl asleep on the beam.
    { id: "oven", name: "oven", asset: "library:house_oven_stove", size: 1.4, location: "bake-house", at: { x: 2.9, z: -8.25 } },
    {
      id: "owl",
      name: "owl",
      location: "bake-house",
      at: { x: 0.7, z: -8.5, y: 1.7 },
      boxes: [
        { at: [0, -0.05, 0], size: [1.4, 0.1, 0.12], colour: FENCE },
        { at: [0, 0.2, 0], size: [0.28, 0.4, 0.24], colour: "#8b7a62" },
        { at: [0, 0.46, 0.02], size: [0.24, 0.16, 0.2], colour: "#9d8b70" },
      ],
    },
    // In the barn: the bale Elli hides behind, off the lane towards the camera.
    { id: "bale", name: "bale", asset: "library:house_hay_bale", size: 1.5, location: "barn", at: { x: 21.3, z: 1.4 } },
    // Outside the barn's back doorway, a stack of crates as tall as the doorway blocks it.
    {
      id: "crates",
      name: "crates",
      location: "lane",
      at: { x: 26.85, z: 0 },
      solidIn: ["rest"],
      boxes: [
        { at: [0, 0.55, 0], size: [1.2, 1.1, 1.6], colour: "#6f5a3e" },
        { at: [0, 1.6, 0], size: [1.1, 1, 1.4], colour: "#7a6444" },
      ],
    },
  ],
  interactions: [
    opens("front-door"),
    opens("side-door"),
    opens("bake-house-door"),
    opens("barn-door"),
    opens("barn-back-door"),
    {
      id: "bank-fire",
      target: { object: "hearth" },
      prompt: "bank-fire",
      // The hearth is a metre wide and its middle half a metre in, so its reach is longer than a
      // hand's: a six-year-old banks it from up to 0.8 m before its face, as from the checkpoint.
      reach: 1.5,
      offered: (ctx) => !ctx.solved("bank-fire"),
      act: () => ({ objects: { hearth: { state: "banked" } }, solve: "bank-fire", say: "fire-banked", checkpoint: "by-the-hearth" }),
    },
    {
      id: "hang-sack",
      target: { place: { location: "barn", x: 25.5, z: -0.5, y: 1.1 } },
      prompt: "hang-sack",
      // It ends the level, so it is offered only while Elli faces the peg.
      consequential: true,
      offered: (ctx) => ctx.world.carrying === "sack",
      act: () => ({ objects: { sack: { place: { location: "barn", x: 25.5, z: -0.5, y: 0.95 }, state: "hung" } }, end: "sack-hung" }),
    },
  ],
  movers: [
    {
      // The housekeeper walks between the hearth and the dresser. Once the fire is banked she sees
      // Elli anywhere in the cottage within reach, but not in the nook behind the dresser. She turns
      // short of the side door's open leaf, and stops short of Elli in her way.
      id: "housekeeper",
      name: "housekeeper",
      location: "cottage",
      path: [
        { x: -10.4, z: -5.4 },
        { x: -5.35, z: -5.4 },
      ],
      speed: 0.9,
      boxes: [
        { at: [0, 0.75, 0], size: [0.5, 1.5, 0.35], colour: "#4b4f5c" },
        { at: [0, 1.65, 0], size: [0.3, 0.3, 0.3], colour: "#a3927c" },
      ],
      restart: { "by-the-hearth": 5.4 },
      catches: {
        reach: 2.2,
        fail: "housekeeper-sees",
        active: (ctx) => ctx.solved("bank-fire") && ctx.at?.location === "cottage" && !(ctx.at.x >= NOOK.x[0] && ctx.at.x <= NOOK.x[1] && ctx.at.z >= NOOK.z[0] && ctx.at.z <= NOOK.z[1]),
      },
    },
    {
      // The farmhand walks the barn between the lane and its front wall. While Elli carries the sack
      // he sees her on the lane in the barn, but not behind the bale.
      id: "farmhand",
      name: "farmhand",
      location: "barn",
      path: [
        { x: 18, z: 2.5 },
        { x: 24.5, z: 2.5 },
      ],
      speed: 1,
      boxes: [
        { at: [0, 0.8, 0], size: [0.5, 1.6, 0.35], colour: "#5a4b3c" },
        { at: [0, 1.75, 0], size: [0.3, 0.3, 0.3], colour: "#a3927c" },
      ],
      restart: { "in-the-barn": 6.5 },
      catches: {
        reach: 2.8,
        fail: "farmhand-sees",
        active: (ctx) => ctx.world.carrying === "sack" && ctx.at?.location === "barn" && !(ctx.at.x >= BEHIND_BALE.x[0] && ctx.at.x <= BEHIND_BALE.x[1]),
      },
    },
  ],
  checkpoints: [
    { id: "yard-start", location: "yard", at: { x: -3, z: 3 } },
    { id: "by-the-hearth", location: "cottage", at: { x: -10.2, z: -3 } },
    { id: "in-the-bake-house", location: "bake-house", at: { x: 1, z: -7.3 }, reach: { x: [0.4, 1.4], z: [-8.6, -6.2] } },
    { id: "on-the-lane", location: "lane", at: { x: 11, z: 0 }, reach: { x: [10.5, 12], z: [-2, 2] } },
    { id: "in-the-barn", location: "barn", at: { x: 18.6, z: 0 }, reach: { x: [18.1, 19.2], z: [-1, 1] } },
  ],
  start: "yard-start",
  endings: [{ id: "sack-hung", text: "ending-sack" }],
  // The side door and the barn's back door are open from the start, as written shut.
  begin: () => ({ objects: { "side-door": OPEN["side-door"]!, "barn-back-door": OPEN["barn-back-door"]! } }),
});
