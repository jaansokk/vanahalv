// Inside the pale house: the table with its three dishes, the keyhole, the oven, and the gold room
// behind the low door. The old woman picks berries before the house and waits for a finger through the
// keyhole, and Elli decides what she gets: the boy's finger, which costs him his life, the twig in his
// hat, or later the bone of the bird. Whenever something comes out of the keyhole, the picture leaves
// the room and shows the shut door from outside, from as far as the clearing is always seen. The third
// time she doesn't wait for it, and it is the witch who comes in.
//
// Rough: the oven, the dishes, the hat, the gold and what comes out of the keyhole are boxes.

import { placeMade, type AwayDef, type BeatDef, type CompanionChange, type LevelContext, type MomentDef, type ObjectBox, type ObjectDef, type Outcome, type Scene, type SeatDef } from "@vanahalv/level";
import { AT_HER_BERRIES, AT_THE_KEYHOLE, BEHIND_THE_KEYHOLE, DOOR, DOORSTEP, DUCKS_ASLEEP, IN, INSIDE_THE_DOOR, KEYHOLE, LOW_DOOR } from "./house";
import { ACROSS, by, SEAM } from "./way";

const ROOM = "room";
const GOLD = "gold-room";
const inRoom = (x: number, z: number) => ({ location: ROOM, ...by(x, z) });

// ---- Where things stand.

/** Far enough from the wall behind it for the boy to pass Elli's stool: the way from the low door goes there. */
const TABLE = { x: 0.25, z: 1.1, top: 0.75 } as const;
const onTable = (x: number, z: number) => by(TABLE.x + x, TABLE.z + z, TABLE.top);
const ELLIS_SEAT: SeatDef = { ...by(TABLE.x, TABLE.z - 0.87), y: 0.42, yaw: 0 };
const BOYS_SEAT: SeatDef = { ...by(TABLE.x - 0.95, TABLE.z), y: 0.42, yaw: 90 };
/** Where the boy stands for everything but his drawing, beside his stool. */
const BY_HIS_STOOL = by(TABLE.x - 0.7, TABLE.z + 0.8);
const HAT = onTable(-0.42, 0.2);
const PLATE = onTable(0.42, 0.2);
const OVEN = { x: -1.8, z: 2.6, mouth: -1.08 } as const;
/** The peel's middle before the oven and in it, and where whoever lies on it has their hips. */
const PEEL = { out: by(0.42, OVEN.z), in: by(-1.8, OVEN.z) } as const;
const ON_THE_PEEL = by(0.12, OVEN.z);
/** Where the boy stands once he has got off it: by the oven's mouth, to set the board before it at once, and out of Elli's way to the handle. */
const BY_THE_MOUTH = by(-0.5, 1.86);
/** The wood, in the corner by the oven: whoever takes some is out of the peel's way. */
const WOOD = { x: -0.7, z: 3.55 } as const;
const STICK = { x: 1.25, z: -0.93 } as const;

const sits: CompanionChange = { doing: "waiting", place: { location: ROOM, ...BY_HIS_STOOL }, stays: { sit: BOYS_SEAT } };
/** The old woman, before the house, while they eat. */
const picks: CompanionChange = { doing: "waiting", place: { location: "clearing", ...AT_HER_BERRIES }, stays: { does: "pick", yaw: 60 } };
const waits = (x: number, z: number): CompanionChange => ({ doing: "waiting", place: inRoom(x, z) });

// ---- What they are, roughly.

const table = placeMade("plain-table", { id: "table", name: "table", location: ROOM, at: by(TABLE.x, TABLE.z), state: "short" });
const stools = [
  placeMade("plain-stool", { id: "ellis-stool", name: "stool", location: ROOM, at: by(TABLE.x, TABLE.z - 1.04) }),
  placeMade("plain-stool", { id: "boys-stool", name: "stool", location: ROOM, at: by(TABLE.x - 1.12, TABLE.z) }),
];
const lantern = placeMade("wall-lantern", { id: "lantern", name: "lantern", location: ROOM, at: by(-IN.x, 1.1, 1.25), yaw: 90, solidIn: [] });
const peel = placeMade("bread-peel", { id: "peel", name: "peel", location: ROOM, at: PEEL.out, yaw: 180, state: "aside", hiddenIn: ["aside"], solidIn: ["laid"] });

const thing = (id: string, name: string, at: { x: number; z: number; y?: number }, state: string, boxes: readonly ObjectBox[], more: Partial<ObjectDef> = {}): ObjectDef => ({ id, name, location: ROOM, at, state, boxes, solidIn: [], ...more });
const twig = (at: readonly [number, number, number], states: readonly string[]): ObjectBox[] => [
  { at, size: [0.32, 0.026, 0.026], colour: "#5a4026", in: states },
  { at: [at[0] + 0.13, at[1] + 0.03, at[2]], size: [0.09, 0.06, 0.04], colour: "#7fa84c", in: states },
  { at: [at[0] - 0.13, at[1] + 0.03, at[2] + 0.03], size: [0.09, 0.05, 0.06], colour: "#7fa84c", in: states },
];
const berries = (states: readonly string[], y: number, spread = 0.07): ObjectBox[] =>
  Array.from({ length: 9 }, (_, i) => ({ at: [((i % 3) - 1) * spread, y, (Math.floor(i / 3) - 1) * spread] as const, size: [0.045, 0.045, 0.045] as const, colour: i % 2 ? "#a3202a" : "#232a55", in: states }));

const FULL = ["full"];
const dishes: readonly ObjectDef[] = [
  thing("bowl", "bowl", onTable(-0.08, -0.2), "full", [
    { at: [0, 0.05, 0], size: [0.26, 0.1, 0.26], colour: "#7d5235" },
    { at: [0, 0.1, 0], size: [0.21, 0.03, 0.21], colour: "#e9dcb6", in: FULL },
    { at: [0, 0.1, 0], size: [0.21, 0.01, 0.21], colour: "#4a2f1e", in: ["empty"] },
  ]),
  thing("plate", "plate", PLATE, "rest", [{ at: [0, 0.012, 0], size: [0.36, 0.024, 0.26], colour: "#8a6a45" }]),
  { id: "bird", name: "bird", asset: "library:item_roasted_meat", size: 0.3, location: ROOM, at: { ...PLATE, y: TABLE.top + 0.024 }, state: "whole", hiddenIn: ["eaten"], solidIn: [] },
  thing("bone", "bone", { ...PLATE, y: TABLE.top + 0.03 }, "in-the-bird", [
    { at: [0, 0.015, 0], size: [0.17, 0.022, 0.022], colour: "#efe6cf" },
    { at: [0.09, 0.017, 0], size: [0.035, 0.034, 0.045], colour: "#efe6cf" },
    { at: [-0.09, 0.017, 0], size: [0.03, 0.03, 0.04], colour: "#efe6cf" },
  ], { hiddenIn: ["in-the-bird", "away"] }),
  thing("pie", "pie", onTable(0.34, -0.17), "whole", [{ at: [0, 0.05, 0], size: [0.34, 0.1, 0.34], colour: "#b9803f" }, { at: [0, 0.11, 0], size: [0.26, 0.03, 0.26], colour: "#cf9a55" }]),
  // His hat on the table, with berries in it and a twig that sticks out over the brim.
  thing("hat", "hat", HAT, "worn", [
    { at: [0, 0.055, 0], size: [0.24, 0.11, 0.24], colour: "#5b5348" },
    { at: [0, 0.11, 0], size: [0.34, 0.02, 0.34], colour: "#675e51" },
    ...berries(["twig", "plain"], 0.13),
    ...twig([0.14, 0.17, 0.12], ["twig"]),
  ], { hiddenIn: ["worn"] }),
];

/** What is left of him by the oven: the hat, fallen over, and the berries that have rolled out of it. */
const fallenHat = thing("fallen-hat", "hat", by(-0.55, 2.75), "none", [
  { at: [0, 0.1, 0], size: [0.12, 0.24, 0.24], colour: "#5b5348" },
  { at: [0.07, 0.14, 0], size: [0.02, 0.34, 0.34], colour: "#675e51" },
  ...berries(["twig", "bone"], 0.03, 0.13).map((b) => ({ ...b, at: [b.at[0] + 0.3, b.at[1], b.at[2]] as const })),
  ...twig([0.34, 0.03, 0.22], ["twig"]),
  { at: [0.34, 0.03, 0.22], size: [0.18, 0.03, 0.03], colour: "#efe6cf", in: ["bone"] },
], { hiddenIn: ["none"] });

const RED = "#ff5a24";
const oven: ObjectDef = {
  id: "oven",
  name: "oven",
  location: ROOM,
  at: by(OVEN.x, OVEN.z),
  state: "cold",
  boxes: [
    { at: [0, 0.75, 0], size: [1.36, 1.5, 1.6], colour: "#8f8171" },
    { at: [0, 1.6, 0], size: [0.9, 0.3, 1], colour: "#83766a" },
    { at: [0.69, 0.53, 0], size: [0.03, 0.56, 0.8], colour: "#15100d", in: ["cold"] },
    { at: [0.69, 0.53, 0], size: [0.03, 0.56, 0.8], colour: "#e2481c", glow: RED, in: ["burning"] },
    // The board before its mouth, and a thin line of light round it.
    { at: [0.69, 0.53, 0], size: [0.03, 0.62, 0.86], colour: "#e2481c", glow: RED, in: ["shut"] },
    { at: [0.73, 0.53, 0], size: [0.05, 0.56, 0.8], colour: "#4b3a2a", in: ["shut"] },
  ],
  solidIn: ["cold", "burning", "shut"],
};

const gold = (id: string, x: number, z: number, wide: number, deep: number, high: number): ObjectDef =>
  thing(id, "gold", by(x, z), "rest", [
    { at: [0, high * 0.25, 0], size: [wide, high * 0.5, deep], colour: "#c8962e", glow: "#8a5f12" },
    { at: [0.05, high * 0.6, 0.02], size: [wide * 0.66, high * 0.4, deep * 0.66], colour: "#dcae42", glow: "#a07018" },
    { at: [-0.04, high * 0.86, -0.02], size: [wide * 0.32, high * 0.28, deep * 0.34], colour: "#f0cb62", glow: "#b98a26" },
  ], { location: GOLD, solidIn: ["rest"] });

/** What sticks out of the keyhole, seen from outside. */
const throughTheKeyhole: ObjectDef = {
  id: "through-the-keyhole",
  name: "keyhole",
  location: "clearing",
  at: { x: KEYHOLE.x, z: KEYHOLE.z },
  state: "nothing",
  hiddenIn: ["nothing"],
  boxes: [
    { at: [0.04, KEYHOLE.y!, 0], size: [0.09, 0.03, 0.03], colour: "#e3b08f", in: ["finger"] },
    { at: [0.13, KEYHOLE.y! + 0.005, 0], size: [0.28, 0.024, 0.024], colour: "#5a4026", in: ["twig"] },
    { at: [0.19, KEYHOLE.y! + 0.045, 0.01], size: [0.09, 0.08, 0.04], colour: "#8fbf55", in: ["twig"] },
    { at: [0.26, KEYHOLE.y! + 0.02, -0.02], size: [0.07, 0.05, 0.06], colour: "#8fbf55", in: ["twig"] },
    { at: [0.08, KEYHOLE.y!, 0], size: [0.18, 0.034, 0.034], colour: "#f4ecd8", in: ["bone"] },
    { at: [0.17, KEYHOLE.y!, 0], size: [0.045, 0.06, 0.075], colour: "#f4ecd8", in: ["bone"] },
  ],
  solidIn: [],
};
/** The twig once it has slipped out, on the doorstep. */
const onTheDoorstep: ObjectDef = { id: "twig-on-the-doorstep", name: "twig", location: "clearing", at: by(3.25, 1.95), state: "none", hiddenIn: ["none"], boxes: twig([0, 0.02, 0], ["fallen"]), solidIn: [] };

// ---- What is seen from outside.

/** The door and her berries, from as far as the clearing is always seen. */
const FROM_OUTSIDE: AwayDef = { location: "clearing", at: by(4.3, 1.9, 0.6) };
const AT_THE_KEYHOLE_LOOKS = { "old-woman": KEYHOLE };

type Thing = "twig" | "bone";
/** She comes over to look at what is held out to her, and goes back to her berries. Meanwhile the boy sits down again. */
const sheLooks = (what: Thing): MomentDef => ({
  id: `${what}-held-out`,
  beats: [
    { seconds: 2.2, objects: what === "twig" ? { hat: { state: "plain" } } : { bone: { state: "away" } }, walk: { boy: BEHIND_THE_KEYHOLE }, does: { "old-woman": "pick" }, elli: { face: by(IN.x, 1.4, 1) } },
    // It comes out while she is still picking, and she looks up.
    { seconds: 1.5, away: FROM_OUTSIDE, objects: { "through-the-keyhole": { state: what } }, does: { "old-woman": "pick" } },
    // Elli goes back to her stool meanwhile, out of the boy's way to his.
    { seconds: 2.4, waits: 2.5, walk: { "old-woman": AT_THE_KEYHOLE }, face: AT_THE_KEYHOLE_LOOKS, elli: { sit: ELLIS_SEAT } },
    { seconds: what === "twig" ? 1.8 : 2.6, face: AT_THE_KEYHOLE_LOOKS },
    {
      seconds: 2.8,
      quote: what === "twig" ? "go-on-feeding" : "a-long-time",
      walk: { "old-woman": AT_HER_BERRIES, boy: BY_HIS_STOOL },
      objects: { "through-the-keyhole": { state: "nothing" }, ...(what === "twig" ? { "twig-on-the-doorstep": { state: "fallen" } } : { bone: { state: "on-the-plate" } }) },
    },
    { seconds: 1, waits: 1.5, away: null, walk: { boy: BY_HIS_STOOL } },
  ],
});

const LAST_PICTURE: AwayDef = { location: ROOM, at: by(-0.6, OVEN.z, 0.35), distance: 0.34 };
const lost = (what: Thing) => ({ oven: { state: "shut" }, "fallen-hat": { state: what }, hat: { state: "worn" }, ...(what === "bone" ? { bone: { state: "away" } } : {}) });
const lastPicture = (what: Thing): BeatDef[] => [
  // Dark first, and only behind it does anything change.
  { seconds: 0.6, dark: true },
  { seconds: 0.9, dark: true, away: LAST_PICTURE, vanish: ["boy", "witch"], objects: { ...lost(what), peel: { state: "aside" } } },
  { seconds: 2.4 },
];
/** The boy gives his finger. She nods, and it is the witch who opens. Shown whole only once: made again, there is only the hat. */
const fingerGiven = (what: Thing): MomentDef[] => [
  {
    id: `finger-given-${what}`,
    beats: [
      { seconds: 2, walk: { boy: BEHIND_THE_KEYHOLE }, does: { "old-woman": "pick" }, elli: { face: by(IN.x, 1.4, 1) } },
      { seconds: 1.4, away: FROM_OUTSIDE, objects: { "through-the-keyhole": { state: "finger" } }, does: { "old-woman": "pick" } },
      { seconds: 2.4, waits: 2.5, walk: { "old-woman": AT_THE_KEYHOLE }, face: AT_THE_KEYHOLE_LOOKS },
      { seconds: 1.6, face: AT_THE_KEYHOLE_LOOKS },
      { seconds: 0.8, vanish: ["old-woman"], walk: { boy: ON_THE_PEEL } },
      { seconds: 1.4, enter: { witch: AT_THE_KEYHOLE }, face: { witch: DOORSTEP }, objects: { "through-the-keyhole": { state: "nothing" }, "stick-outside": { state: "taken" } } },
      { seconds: 1.8, away: null, objects: { oven: { state: "burning" }, peel: { state: "laid" }, "house-door": { state: "open" } }, does: { boy: "lie" }, elli: { face: by(0, OVEN.z, 0.4) }, camera: by(0, OVEN.z) },
      ...lastPicture(what),
    ],
  },
  { id: `only-the-hat-${what}`, beats: lastPicture(what) },
];

// ---- What happens.

/** They eat: she sits down across from him, and he has sat there all along. */
const eats = (id: string, more: readonly BeatDef[]): MomentDef => ({ id, beats: [{ seconds: 3, elli: { sit: ELLIS_SEAT } }, ...more] });
const twigNow = (ctx: LevelContext) => ctx.solved("bowl-empty") && !ctx.solved("twig-shown");
const boneNow = (ctx: LevelContext) => ctx.solved("bird-eaten") && !ctx.solved("bone-shown");
const AT_THE_TABLE = "at-the-table";
/** So near that neither the twig nor the bone is offered where she has sat: she has to go to it, as she has to go to the door. */
const CHOICE = 1;

export const roomScene: Scene = {
  text: {
    room: ["Room", "Tuba"],
    "gold-room": ["Gold room", "Kullakamber"],
    table: ["the table", "laud"],
    stool: ["a stool", "taburet"],
    lantern: ["a lantern", "latern"],
    peel: ["the bread peel", "leivalabidas"],
    oven: ["the oven", "ahi"],
    firewood: ["split wood", "halud"],
    bowl: ["a bowl", "kauss"],
    plate: ["a plate", "taldrik"],
    bird: ["a roast bird", "küpsetatud lind"],
    bone: ["the bone", "kont"],
    pie: ["a great pie", "suur pirukas"],
    hat: ["the boy's hat", "poisi kübar"],
    twig: ["the twig", "raag"],
    keyhole: ["the keyhole", "lukuauk"],
    key: ["the key", "võti"],
    "low-door": ["the low door", "madal uks"],
    gold: ["gold", "kuld"],
    "sit-and-eat": ["Sit down and eat", "Istu sööma"],
    "eat-the-bird": ["Eat the bird", "Sööge lind ära"],
    "eat-the-pie": ["Eat the pie", "Sööge pirukat"],
    "give-the-finger": ["Finger through the keyhole", "Sõrm läbi lukuaugu"],
    "give-the-twig": ["Twig through the keyhole", "Raag läbi lukuaugu"],
    "give-the-bone": ["Bone through the keyhole", "Kont läbi lukuaugu"],
    "put-wood-in": ["Put wood in the oven", "Pane puud ahju"],
    push: ["Push", "Lükka"],
    "take-the-key": ["Take the key", "Võta võti"],
    "open-with-the-key": ["Open the low door", "Ava madal uks"],
    "try-the-low-door": ["Try the low door", "Proovi madalat ust"],
    "scoop-gold": ["Scoop up gold", "Kahma kulda"],
    "open-the-door": ["Open the door", "Ava uks"],
  },
  facts: { key: false, tried: 0, scooped: 0 },
  locations: [
    { id: ROOM, name: "room", kind: "interior", view: "iso", distance: 0.6, ceiling: IN.high, area: { x: [by(-IN.x, 0).x, by(2.78, 0).x], z: [by(0, IN.parted[1]).z, by(0, IN.south).z] } },
    { id: GOLD, name: "gold-room", kind: "interior", view: "iso", distance: 0.6, ceiling: IN.high, area: { x: [by(-IN.x, 0).x, by(IN.x, 0).x], z: [by(0, IN.north).z, by(0, IN.parted[1] - 0.12).z] } },
  ],
  sources: [
    // Rough: nearer the camera than the lantern hangs, so that faces are lit and not only backs.
    { id: "lantern-light", object: "lantern", at: by(0.5, 2.1, 2.2), colour: "#ffc88c", strength: 15, reach: 8 },
    { id: "oven-light", object: "oven", at: by(-0.6, OVEN.z, 0.7), colour: "#ff6a34", strength: 16, reach: 6.5, states: { cold: 0, burning: 1, shut: 0.08 } },
    { id: "under-the-low-door", object: "low-door", at: by(LOW_DOOR.x, LOW_DOOR.z + 0.3, 0.12), colour: "#ffcf5a", strength: 3, reach: 1.6 },
    { id: "gold-light", at: by(0, -2.6, 0.35), colour: "#ffcf5a", strength: 12, reach: 5 },
    // Rough: on the side the picture is taken from, so that the shut door, what comes out of it and she at her berries are seen from afar.
    { id: "window-light", at: by(5.4, 2.2, 2.3), colour: "#ffcf94", strength: 13, reach: 9 },
  ],
  objects: [
    table.object,
    ...stools.map((s) => s.object),
    lantern.object,
    peel.object,
    ...dishes,
    fallenHat,
    oven,
    thing("firewood", "firewood", by(WOOD.x, WOOD.z), "rest", [0, 1, 2, 3, 4].map((i) => ({ at: [(i % 3) * 0.13 - 0.13 + (i > 2 ? 0.06 : 0), 0.06 + (i > 2 ? 0.11 : 0), 0] as const, size: [0.12, 0.11, 0.42] as const, colour: i % 2 ? "#a07a4e" : "#8d6940" }))),
    throughTheKeyhole,
    onTheDoorstep,
    // Her stick, which she leans on the wall with the key on it before she lies down.
    thing("stick", "gnarled-stick", by(STICK.x, STICK.z), "with-her", [{ at: [0, 0.65, 0], size: [0.05, 1.3, 0.05], colour: "#3f2f20" }, { at: [0.05, 1.28, 0], size: [0.18, 0.08, 0.07], colour: "#3f2f20" }], { hiddenIn: ["with-her"] }),
    { id: "key", name: "key", asset: "library:item_iron_key", size: 0.24, location: ROOM, at: by(STICK.x + 0.12, STICK.z + 0.06, 0.95), state: "with-her", hiddenIn: ["with-her", "taken"], solidIn: [] },
    {
      id: "low-door",
      name: "low-door",
      location: ROOM,
      at: by(LOW_DOOR.x, LOW_DOOR.z),
      state: "shut",
      boxes: [
        { at: [0, LOW_DOOR.high / 2 + 0.03, -0.06], size: [LOW_DOOR.wide, LOW_DOOR.high - 0.06, 0.1], colour: "#8a5c2e", in: ["shut"] },
        { at: [0, 0.025, -0.05], size: [LOW_DOOR.wide, 0.05, 0.1], colour: "#ffd873", glow: "#ffcf5a", in: ["shut"] },
        { at: [0.3, 0.8, 0], size: [0.1, 0.16, 0.03], colour: "#1c140c", in: ["shut"] },
        { at: [-LOW_DOOR.wide / 2 + 0.05, LOW_DOOR.high / 2, -0.75], size: [0.1, LOW_DOOR.high, LOW_DOOR.wide], colour: "#8a5c2e", in: ["open"] },
      ],
      solidIn: ["shut", "open"],
    },
    gold("gold-left", -1.95, -3.2, 0.9, 1.1, 0.8),
    gold("gold-middle", -0.3, -3.35, 1.9, 0.8, 1),
    gold("gold-right", 1.85, -2.8, 1.1, 1.8, 0.9),
  ],
  interactions: [
    {
      id: "empty-the-bowl",
      target: { object: "bowl" },
      prompt: "sit-and-eat",
      reach: 1.9,
      offered: (ctx) => ctx.solved("in-the-house") && !ctx.solved("bowl-empty"),
      act: () => ({ stage: "they-empty-the-bowl", objects: { bowl: { state: "empty" } }, companions: { boy: sits }, solve: "bowl-empty", checkpoint: AT_THE_TABLE }),
    },
    {
      id: "eat-the-bird",
      target: { object: "bird" },
      prompt: "eat-the-bird",
      reach: 1.9,
      offered: (ctx) => ctx.solved("twig-shown") && !ctx.solved("bird-eaten"),
      act: () => ({ stage: "they-eat-the-bird", objects: { bird: { state: "eaten" }, bone: { state: "on-the-plate" } }, companions: { boy: sits }, solve: "bird-eaten", checkpoint: AT_THE_TABLE }),
    },
    {
      id: "eat-the-pie",
      target: { object: "pie" },
      prompt: "eat-the-pie",
      reach: 1.9,
      offered: (ctx) => ctx.solved("bone-shown") && !ctx.solved("she-came-in"),
      act: () => ({ stage: "she-comes-anyway", objects: { "stick-outside": { state: "taken" } }, companions: { boy: sits, "old-woman": { doing: "away" }, witch: waits(1.35, 1.7) }, solve: "she-came-in" }),
    },
    {
      // Her own hand does nothing here: the boy looks at his finger, and goes.
      id: "give-the-finger",
      target: { place: { ...inRoom(IN.x - 0.08, 1.5), y: 0.95 } },
      prompt: "give-the-finger",
      reach: 1.7,
      offered: (ctx) => twigNow(ctx) || boneNow(ctx),
      act: (ctx): Outcome => {
        const what: Thing = ctx.solved("bird-eaten") ? "bone" : "twig";
        const again = (ctx.kept.attempts["give-the-finger"] ?? 0) > 0;
        return { stage: `${again ? "only-the-hat" : "finger-given"}-${what}`, objects: { ...lost(what), ...(again ? {} : { "house-door": { state: "open" }, "stick-outside": { state: "taken" } }) }, companions: { boy: { doing: "away" } }, fail: true, as: "consequence" };
      },
    },
    {
      id: "give-the-twig",
      target: { object: "hat" },
      prompt: "give-the-twig",
      reach: CHOICE,
      offered: twigNow,
      act: () => ({ stage: "twig-held-out", objects: { hat: { state: "plain" }, "twig-on-the-doorstep": { state: "fallen" } }, companions: { boy: sits, "old-woman": picks }, solve: "twig-shown", checkpoint: AT_THE_TABLE }),
    },
    {
      id: "give-the-bone",
      target: { object: "bone" },
      prompt: "give-the-bone",
      reach: CHOICE,
      offered: boneNow,
      act: () => ({ stage: "bone-held-out", companions: { boy: sits, "old-woman": picks }, solve: "bone-shown", checkpoint: AT_THE_TABLE }),
    },
    {
      id: "put-wood-in-the-oven",
      target: { object: "firewood" },
      prompt: "put-wood-in",
      reach: 1,
      offered: (ctx) => ctx.solved("witch-seen") && !ctx.solved("oven-hot"),
      act: () => ({ stage: "he-lies-down-wrong", objects: { oven: { state: "burning" }, peel: { state: "laid" } }, companions: { boy: { doing: "waiting", place: { location: ROOM, ...BY_THE_MOUTH } }, witch: waits(1.0, 1.7) }, solve: "oven-hot", checkpoint: "by-the-oven" }),
    },
    {
      id: "push-the-peel",
      target: { place: { ...inRoom(1.4, OVEN.z), y: 0.3 } },
      prompt: "push",
      reach: 1.1,
      offered: (ctx) => ctx.solved("witch-lies-down") && !ctx.solved("oven-shut"),
      act: () => ({ stage: "in-she-goes", objects: { peel: { state: "aside" }, oven: { state: "shut" } }, companions: { witch: { doing: "away" }, boy: waits(-0.75, -0.6) }, solve: "oven-shut", checkpoint: "by-the-oven" }),
    },
    {
      id: "take-the-key",
      target: { object: "key" },
      prompt: "take-the-key",
      reach: 1.5,
      offered: (ctx) => ctx.solved("oven-shut") && ctx.world.facts.key !== true,
      act: () => ({ objects: { key: { state: "taken" } }, facts: { key: true } }),
    },
    {
      id: "open-the-low-door",
      target: { place: { ...inRoom(LOW_DOOR.x, LOW_DOOR.z + 0.02), y: 0.8 } },
      prompt: "open-with-the-key",
      reach: 1.4,
      offered: (ctx) => ctx.world.facts.key === true && !ctx.solved("gold-room-open"),
      act: () => ({ objects: { "low-door": { state: "open" } }, companions: { boy: { doing: "waiting", place: { location: GOLD, ...by(-0.6, -2.35) } } }, solve: "gold-room-open", checkpoint: "by-the-low-door" }),
    },
    {
      // It doesn't give without the key.
      id: "try-the-low-door",
      target: { place: { ...inRoom(LOW_DOOR.x, LOW_DOOR.z + 0.02), y: 0.8 } },
      prompt: "try-the-low-door",
      reach: 1.4,
      offered: (ctx) => ctx.solved("oven-shut") && ctx.world.facts.key !== true,
      act: (ctx) => ({ facts: { tried: (ctx.world.facts.tried as number) + 1 } }),
    },
    {
      id: "scoop-gold",
      target: { place: { location: GOLD, ...by(-0.3, -3), y: 0.4 } },
      prompt: "scoop-gold",
      reach: 1.6,
      act: (ctx) => ({ facts: { scooped: (ctx.world.facts.scooped as number) + 1 } }),
    },
    {
      id: "open-the-house-door",
      target: { place: { ...inRoom(IN.x - 0.08, 1.5), y: 0.95 } },
      prompt: "open-the-door",
      reach: 1.7,
      offered: (ctx) => ctx.solved("gold-found") && ctx.world.objects["house-door"]?.state === "shut",
      act: () => ({ objects: { "house-door": { state: "open" } } }),
    },
    {
      // To play with: the walls are bread on this side too.
      id: "eat-the-wall",
      target: { place: { ...inRoom(IN.x - 0.05, 3.1), y: 0.7 } },
      prompt: "break-off",
      reach: 1.1,
      act: (ctx) => ({ facts: { bites: (ctx.world.facts.bites as number) + 1 } }),
    },
  ],
  arrivals: [
    {
      // Both are in, and the door falls shut behind them.
      id: "both-inside",
      area: { x: [by(-IN.x, 0).x, by(1.6, 0).x], z: [by(0, IN.parted[1]).z, by(0, IN.south).z] },
      active: (ctx) => ctx.solved("walls-torn") && (ctx.companion("boy")?.x ?? 99) < by(IN.x + 0.2, 0).x,
      act: () => ({
        stage: "they-are-at-the-table",
        objects: { "house-door": { state: "shut" }, hat: { state: "twig" }, ...DUCKS_ASLEEP },
        companions: { boy: sits, "old-woman": picks },
        solve: "in-the-house",
        checkpoint: AT_THE_TABLE,
      }),
    },
    {
      id: "she-looks-at-him",
      area: { x: [by(-IN.x, 0).x, by(IN.x, 0).x], z: [by(0, IN.parted[1]).z, by(0, IN.south).z] },
      active: (ctx) => ctx.solved("she-came-in"),
      act: () => ({ stage: "she-bends-over-him", companions: { witch: waits(-0.1, 1.95), boy: sits }, solve: "witch-seen", checkpoint: AT_THE_TABLE }),
    },
    {
      id: "you-show-us",
      area: { x: [by(-IN.x, 0).x, by(IN.x, 0).x], z: [by(0, IN.parted[1]).z, by(0, IN.south).z] },
      active: (ctx) => ctx.solved("oven-hot"),
      act: () => ({
        stage: "she-shows-them",
        objects: { stick: { state: "leaning" }, key: { state: "hung" } },
        companions: { witch: { doing: "waiting", place: { location: ROOM, ...ON_THE_PEEL }, stays: { does: "lie", yaw: 90 } } },
        solve: "witch-lies-down",
      }),
    },
    {
      id: "in-the-gold-room",
      area: { x: [by(-IN.x, 0).x, by(IN.x, 0).x], z: [by(0, IN.north).z, by(0, IN.parted[0]).z] },
      active: (ctx) => ctx.solved("gold-room-open"),
      act: () => ({ companions: { boy: { doing: "following" } }, solve: "gold-found", checkpoint: "by-the-low-door" }),
    },
  ],
  moments: [
    {
      id: "they-are-at-the-table",
      beats: [
        { seconds: 1.8, waits: 3, walk: { boy: BY_HIS_STOOL }, objects: { "house-door": { state: "shut" } }, elli: { face: by(IN.x, DOOR.middle, 1) } },
        { seconds: 1.8, sit: { boy: BOYS_SEAT }, objects: { hat: { state: "twig" } }, elli: { face: by(TABLE.x, TABLE.z, 0.8) } },
      ],
    },
    eats("they-empty-the-bowl", [{ seconds: 1.4, objects: { bowl: { state: "empty" } } }, { seconds: 1.6, elli: { face: { ...HAT } } }]),
    sheLooks("twig"),
    ...fingerGiven("twig"),
    eats("they-eat-the-bird", [{ seconds: 1.4, objects: { bird: { state: "eaten" }, bone: { state: "on-the-plate" } } }, { seconds: 1.2, elli: { face: { ...PLATE } } }]),
    sheLooks("bone"),
    ...fingerGiven("bone"),
    eats("she-comes-anyway", [
      { seconds: 1.5, away: FROM_OUTSIDE, does: { "old-woman": "pick" } },
      { seconds: 2.4, waits: 2.5, quote: "she-went-in", walk: { "old-woman": DOORSTEP }, face: { "old-woman": INSIDE_THE_DOOR } },
      { seconds: 0.9, objects: { "house-door": { state: "open" }, "stick-outside": { state: "taken" } }, vanish: ["old-woman"], face: { "old-woman": INSIDE_THE_DOOR } },
      { seconds: 2.3, away: null, enter: { witch: by(IN.x + 0.1, DOOR.middle) }, walk: { witch: by(1.35, 1.7) }, elli: { face: by(IN.x, DOOR.middle, 1.2) } },
      { seconds: 0.6, objects: { "house-door": { state: "shut" } }, face: { witch: BOYS_SEAT } },
    ]),
    {
      id: "she-bends-over-him",
      beats: [
        { seconds: 1.8, walk: { witch: by(-0.2, 1.85) }, elli: { face: by(-0.7, 1.2, 1) } },
        { seconds: 3.4, quote: "a-witch", face: { witch: BOYS_SEAT }, elli: { face: by(-0.7, 1.2, 1) } },
        { seconds: 2.4, quote: "heat-the-oven", walk: { witch: by(-0.1, 1.95) }, face: { witch: by(OVEN.mouth, OVEN.z) }, elli: { face: by(OVEN.mouth, OVEN.z, 0.8) } },
      ],
    },
    {
      id: "he-lies-down-wrong",
      beats: [
        { seconds: 1.6, objects: { oven: { state: "burning" } }, elli: { face: by(OVEN.mouth, OVEN.z, 0.5) } },
        { seconds: 1.7, waits: 2, objects: { peel: { state: "laid" } }, walk: { witch: by(1.15, 1.75), boy: by(0, 2) } },
        { seconds: 1, waits: 2, walk: { boy: ON_THE_PEEL }, face: { witch: PEEL.out } },
        { seconds: 2.6, does: { boy: "curl" }, face: { witch: PEEL.out, boy: by(2, OVEN.z) } },
        { seconds: 2.4, waits: 2, quote: "show-us", walk: { boy: BY_THE_MOUTH }, face: { witch: PEEL.out } },
      ],
    },
    {
      id: "she-shows-them",
      beats: [
        { seconds: 1.6, waits: 3, walk: { witch: by(STICK.x, STICK.z + 0.5) }, face: { witch: by(STICK.x, STICK.z), boy: PEEL.out } },
        { seconds: 1.6, waits: 4, objects: { stick: { state: "leaning" }, key: { state: "hung" } }, walk: { witch: ON_THE_PEEL } },
        { seconds: 2.4, does: { witch: "lie" }, face: { witch: by(20, OVEN.z), boy: PEEL.out } },
      ],
    },
    {
      id: "in-she-goes",
      beats: [
        { seconds: 1, does: { witch: "lie" }, face: { witch: by(20, OVEN.z), boy: PEEL.out }, elli: { face: by(OVEN.mouth, OVEN.z, 0.4) } },
        { seconds: 1.6, glides: { peel: { to: PEEL.in, with: ["witch"] } }, does: { witch: "lie" }, face: { witch: by(20, OVEN.z), boy: by(OVEN.mouth, OVEN.z) } },
        // The boy is at the board at once.
        { seconds: 0.7, vanish: ["witch"], objects: { peel: { state: "aside" } } },
        { seconds: 1.3, objects: { oven: { state: "shut" } } },
      ],
    },
  ],
  encounters: [
    ...(["in-the-house", "bowl-empty", "twig-shown", "bird-eaten", "bone-shown", "she-came-in", "witch-seen", "oven-hot", "witch-lies-down", "oven-shut", "gold-room-open"] as const).map((id) => ({ id, area: { x: [by(-IN.x, 0).x, by(IN.x, 0).x] as const, z: [by(0, IN.parted[1]).z, by(0, IN.south).z] as const } })),
    { id: "gold-found", area: { x: [by(-IN.x, 0).x, by(IN.x, 0).x], z: [by(0, IN.north).z, by(0, IN.south).z] } },
    ...(["out-of-the-house", "ducks-called-again", "home-over-the-lake"] as const).map((id) => ({ id, area: { x: [by(3, 0).x, SEAM.farBank] as const, z: ACROSS } })),
  ],
  checkpoints: [
    { id: AT_THE_TABLE, location: ROOM, at: by(1.35, 0.2) },
    { id: "by-the-oven", location: ROOM, at: by(0.9, 1.75) },
    { id: "by-the-low-door", location: ROOM, at: by(-1.5, -0.55) },
  ],
};
