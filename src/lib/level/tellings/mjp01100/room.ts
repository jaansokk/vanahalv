// Inside the pale house: the table with its three dishes, the keyhole, the oven, and the gold room
// behind the low door. The old woman picks berries before the house and waits for a finger through the
// keyhole, and Elli decides what she gets: the boy's finger, which costs him his life, the twig in his
// hat, or later the bone of the bird. Whenever something comes out of the keyhole, the picture leaves
// the room and shows the shut door from outside, from as far as the clearing is always seen. The third
// time she doesn't wait for it, and it is the witch who comes in.
//

import { bound, placeMade, type Area, type ArrivalDef, type AwayDef, type BeatDef, type CompanionChange, type HoldsDef, type LevelContext, type MomentDef, type ObjectChange, type ObjectDef, type Outcome, type Scene, type SeatDef, type WorldState } from "@vanahalv/level";
import { AT_HER_BERRIES, AT_THE_KEYHOLE, BEHIND_THE_KEYHOLE, BY_THE_DOOR, DOOR, DOORSTEP, DUCKS_ASLEEP, farFromTheDoor, IN, INSIDE_THE_DOOR, KEYHOLE, LOW_DOOR, PICKS } from "./house";
import { ACROSS, by, SEAM } from "./way";
import { BASKET_STANDS } from "./wood";

const ROOM = "room";
const GOLD = "gold-room";
const inRoom = (x: number, z: number) => ({ location: ROOM, ...by(x, z) });

// ---- Where things stand.

/** Far enough from the wall behind it for the boy to pass Elli's stool: the way from the low door goes there. */
const TABLE = { x: 0.25, z: 1.1, top: 0.75 } as const;
const onTable = (x: number, z: number) => by(TABLE.x + x, TABLE.z + z, TABLE.top);
/** They sit round one corner of it, so near that both their hands come down on the dish between them. */
const ELLIS_SEAT: SeatDef = { ...by(TABLE.x - 0.35, TABLE.z - 0.82), y: 0.42, yaw: 0 };
const BOYS_SEAT: SeatDef = { ...by(TABLE.x - 0.95, TABLE.z - 0.115), y: 0.42, yaw: 90 };
/** Where the boy stands for everything but his drawing, beside his stool: straight along the table's end from it, so that he steps there clear of the corner. */
const BY_HIS_STOOL = by(TABLE.x - 0.85, TABLE.z + 0.8);
const HAT = onTable(-0.42, 0.2);
/** Where whatever they eat stands, the next dish, and one that has to wait or is empty. */
const DISH = { eaten: onTable(-0.34, -0.185), next: onTable(0.08, -0.175), aside: onTable(0.36, 0.185) } as const;
/** Where Elli sets her basket down, on the corner by the way in, and where she stands for it. */
const BASKET = { at: { ...onTable(0.49, -0.21), yaw: -80 }, stand: by(TABLE.x + 0.42, TABLE.z - 0.65) } as const;
const OVEN = { x: -1.8, z: 2.6, mouth: -1.08 } as const;
/** The peel's middle before the oven and in it, and where whoever lies on it has their hips. */
const PEEL = { out: by(0.42, OVEN.z), in: by(-1.68, OVEN.z) } as const;
/** On its way: up off its blocks, before the mouth with its front edge just in, lying on the oven's floor with more than half of her in, so that it stays there by itself, and as far in as it slides on by itself from their last shove. */
const PEEL_GOES = { up: by(0.42, OVEN.z, 0.085), before: by(-0.3, OVEN.z, 0.085), rests: by(-0.73, OVEN.z, 0.012), in: { ...PEEL.in, y: 0.012 }, gone: by(-1.9, OVEN.z, 0.012) } as const;
/** They have it by its long sides, across from each other, a hand before and a hand behind the block it lies on, and to shove it in by its handle, beside the blocks. Elli has the side to the camera, which the boy would have to walk round to. */
const BY_ITS_SIDES: HoldsDef = {
  object: "peel",
  elli: { stand: [-0.06, -0.52], yaw: 12, l: [0.12, 0.258, -0.285], r: [-0.25, 0.258, -0.235] },
  with: { boy: { stand: [-0.05, 0.61], yaw: 168, l: [-0.25, 0.258, 0.235], r: [0.14, 0.258, 0.285] } },
};
const BY_ITS_HANDLE: HoldsDef = {
  object: "peel",
  elli: { stand: [-0.93, -0.47], yaw: 25, l: [-0.68, 0.274, 0], r: [-0.79, 0.274, 0], round: true },
  with: { boy: { stand: [-1.12, 0.57], yaw: 160, l: [-1.01, 0.274, 0], r: [-0.905, 0.274, 0], round: true } },
};
/** Where the board comes over from beside the mouth. */
const BEFORE_THE_MOUTH = { x: [by(-1.1, 0).x, by(-0.4, 0).x], z: [by(0, 2.35).z, by(0, 3.8).z] } as const;
/** The narrow place between the mouth and the peel's end. */
const RIGHT_BEFORE_THE_MOUTH: Area = { x: [by(-1.1, 0).x, by(-0.75, 0).x], z: [by(0, 1.8).z, by(0, 2.95).z] };
const ON_THE_PEEL = by(0.12, OVEN.z);
/** Where the boy stands once he has got off it: by the oven's mouth, to set the board before it at once, and out of Elli's way to the handle. */
const BY_THE_MOUTH = by(-0.5, 1.86);
/** Where the boy stands beside it before he gets on, and where the witch stands over him. */
const BY_THE_PEEL = by(0, 2);
const OVER_THE_PEEL = by(1.15, 1.75);
/** The way in to the peel, from the recess of the door, and round it: Elli steps back from it, to where the doorway doesn't hide her. */
const THEIR_WAY: Area = { x: [by(0.2, 0).x, by(IN.x + IN.wall + 0.1, 0).x], z: [by(0, -0.3).z, by(0, IN.south).z] };
/** Right at the shut door and in its recess, where the boy goes to the keyhole: she makes way for him, or he couldn't get there, and she not out again. */
const AT_THE_KEYHOLE_INSIDE: Area = { x: [by(1.75, 0).x, by(IN.x + IN.wall + 0.1, 0).x], z: [by(0, 0.75).z, by(0, 2.25).z] };
/** Where the witch and the boy go to and fro at the peel, and all this side of it, where Elli would hide him as he lies there. */
const ROUND_THE_PEEL: Area = { x: [by(-0.2, 0).x, by(1.7, 0).x], z: [by(0, 1.5).z, by(0, IN.south).z] };
/** How long the witch lies on the peel for them to take hold of it, in seconds of play. */
export const SHE_LIES_FOR = 5;
/** Round where the boy gets up from his stool: free ground as long as he sits, so Elli may stand there. */
const WHERE_HE_GETS_UP: Area = { x: [BY_HIS_STOOL.x - 0.3, BY_HIS_STOOL.x + 0.3], z: [BY_HIS_STOOL.z - 0.3, BY_HIS_STOOL.z + 0.3] };
/** The wood, in the corner by the oven: whoever takes some is out of the peel's way. */
const WOOD = { x: -0.7, z: 3.55 } as const;
const STICK = { x: 1.25, z: -0.93 } as const;

const sits: CompanionChange = { doing: "waiting", place: { location: ROOM, ...BY_HIS_STOOL }, stays: { sit: BOYS_SEAT } };
/** While it is for Elli to choose, he looks from his finger to what there is instead of it, and to her, again and again. */
const MINDS = { twig: "finger-or-hat", bone: "finger-or-plate" } as const;
const minds = (what: Thing): CompanionChange => ({ ...sits, stays: { sit: BOYS_SEAT, does: MINDS[what] } });
const waits = (x: number, z: number): CompanionChange => ({ doing: "waiting", place: inRoom(x, z) });

// ---- What they are, roughly.

const table = placeMade("plain-table", { id: "table", name: "table", location: ROOM, at: by(TABLE.x, TABLE.z), state: "short" });
const stools = [
  placeMade("plain-stool", { id: "ellis-stool", name: "stool", location: ROOM, at: by(TABLE.x - 0.35, TABLE.z - 0.99) }),
  placeMade("plain-stool", { id: "boys-stool", name: "stool", location: ROOM, at: by(TABLE.x - 1.12, TABLE.z - 0.115) }),
];
const lantern = placeMade("wall-lantern", { id: "lantern", name: "lantern", location: ROOM, at: by(-IN.x, 1.1, 1.25), yaw: 90, solidIn: [] });
const lowDoor = placeMade("bread-house-low-door", { id: "low-door", name: "low-door", location: ROOM, at: by(LOW_DOOR.x, LOW_DOOR.z) });
const peel = placeMade("bread-peel", { id: "peel", name: "peel", location: ROOM, at: PEEL.out, yaw: 180, state: "aside", hiddenIn: ["aside"], solidIn: ["laid", "blocks"] });

/** Something on the table, or on the floor by the oven: small enough to be in nobody's way. */
const small = (made: string, p: Omit<Parameters<typeof placeMade>[1], "location" | "solidIn">): ObjectDef => placeMade(made, { ...p, location: ROOM, solidIn: [] }).object;

const dishes: readonly ObjectDef[] = [
  // A little nearer to both than the larger dishes that follow it.
  small("porridge-bowl", { id: "bowl", name: "bowl", at: onTable(-0.355, -0.21) }),
  // Its side is to the camera, its leg up behind it. Eaten, it leaves one bone on its plate.
  small("roast-bird", { id: "bird", name: "bird", at: DISH.next, yaw: 219 }),
  small("great-pie", { id: "pie", name: "pie", at: DISH.aside }),
  // His hat, with berries in it and a twig that sticks out over the brim.
  small("boys-hat", { id: "hat", name: "hat", at: HAT, state: "with-berries", hiddenIn: ["worn", "with-berries", "in-his-hands"] }),
];

/** What is left of him by the oven: the hat, fallen over, and the berries that have rolled out of it. */
const FALLEN = by(-0.55, 2.75);
/** Where Elli would hide it: she steps out of there while it is dark. */
const BEFORE_THE_HAT: Area = { x: [by(-1, 0).x, by(0.25, 0).x], z: [by(0, 2.45).z, by(0, IN.south).z] };
const fallenHat = small("boys-hat", { id: "fallen-hat", name: "hat", at: FALLEN, state: "none", hiddenIn: ["none"] });

const oven = placeMade("baking-oven", { id: "oven", name: "oven", location: ROOM, at: by(OVEN.x, OVEN.z), yaw: 90 }).object;

/** Gold along the walls of its room, but for the way in from the low door. */
const GOLD_HEAPS: readonly ObjectDef[] = ([
  ["gold-by-a-wall", -0.95, -3.31, 0],
  ["gold-by-a-wall", 0.98, -3.31, 0],
  ["gold-by-a-wall", 1.98, -2.44, 270],
  ["gold-heap", 0.62, -2.42, 40],
] as const).map(([made, x, z, yaw], i) => placeMade(made, { id: `gold-${i + 1}`, name: "gold", location: GOLD, at: by(x, z), yaw }).object);

/** The corner between two of them, and the gaps behind the heap in the middle: too narrow to stand in, so that nobody who jumps over it lands there and is wedged. */
const GOLD_GAPS = ([
  ["gold-corner", [1.86, 2.5], [-3.84, -3.3]],
  ["gold-behind", [1.1, 1.62], [-2.95, -1.35]],
  ["gold-beside", [0.3, 1.15], [-1.9, -1.35]],
] as const).map(([id, [x0, x1], [z0, z1]]) => bound(id, [by(x0, 0).x, by(x1, 0).x], [by(0, z0).z, by(0, z1).z], [0, 2.4]));

/** What sticks out of the keyhole, seen from outside. */
const throughTheKeyhole = placeMade("through-the-keyhole", { id: "through-the-keyhole", name: "keyhole", location: "clearing", at: KEYHOLE, yaw: 90, solidIn: [] }).object;
/** The twig once it has slipped out, on the doorstep. */
const onTheDoorstep = placeMade("keyhole-twig", { id: "twig-on-the-doorstep", name: "twig", location: "clearing", at: by(3.25, 1.95), state: "none", hiddenIn: ["none"], solidIn: [] }).object;

// ---- What is seen from outside.

/** The door and her berries, from as far as the clearing is always seen. */
const FROM_OUTSIDE: AwayDef = { location: "clearing", at: by(4.3, 1.9, 0.6) };
const AT_THE_KEYHOLE_LOOKS = { "old-woman": KEYHOLE };

type Thing = "twig" | "bone";
/** What stands where on the table once she has looked at each: all of it moves only while the picture is outside, and the next dish is then before them. */
const LAID = {
  twig: { bowl: { state: "empty", at: DISH.aside }, bird: { state: "whole", at: DISH.eaten }, pie: { state: "whole", at: DISH.next } },
  bone: { bird: { state: "bare", at: DISH.next }, pie: { state: "whole", at: DISH.eaten } },
} as const;
const laid = (what: Thing): Readonly<Record<string, ObjectChange>> => Object.fromEntries(Object.entries(LAID[what]).map(([id, { at }]) => [id, { place: { location: ROOM, ...at } }]));
/** She comes over to look at what is held out to her, and goes back to her berries. Meanwhile the boy sits down again. */
const sheLooks = (what: Thing): MomentDef => ({
  id: `${what}-held-out`,
  beats: [
    // He takes his finger down, and Elli steps out of his way if she stands where he gets up.
    { seconds: 0.6, waits: 2, does: { boy: "sit" }, elli: { face: by(TABLE.x - 0.95, TABLE.z - 0.115, 1), leaves: WHERE_HE_GETS_UP } },
    // He gets up, and is on his way to the door.
    { seconds: 3, objects: what === "twig" ? { hat: { state: "plain" } } : { bird: { state: "bare" } }, walk: { boy: BEHIND_THE_KEYHOLE }, does: { "old-woman": "pick" }, elli: { face: by(IN.x, 1.4, 1) } },
    // It comes out while she is still picking, and she looks up.
    { seconds: 1.5, away: FROM_OUTSIDE, objects: { "through-the-keyhole": { state: what } }, does: { "old-woman": "pick" } },
    // Elli goes back to her stool meanwhile, out of the boy's way to his.
    { seconds: 2.4, waits: 2.5, walk: { "old-woman": AT_THE_KEYHOLE }, face: AT_THE_KEYHOLE_LOOKS, elli: { sit: ELLIS_SEAT } },
    { seconds: what === "twig" ? 1.8 : 2.6, face: AT_THE_KEYHOLE_LOOKS, objects: LAID[what] },
    {
      seconds: 2.8,
      quote: what === "twig" ? "go-on-feeding" : "a-long-time",
      walk: { "old-woman": AT_HER_BERRIES, boy: BY_HIS_STOOL },
      objects: { "through-the-keyhole": { state: "nothing" }, ...(what === "twig" ? { "twig-on-the-doorstep": { state: "rest" } } : { bird: { state: "eaten" } }) },
    },
    { seconds: 1, waits: 1.5, away: null, walk: { boy: BY_HIS_STOOL } },
  ],
});

const LAST_PICTURE: AwayDef = { location: ROOM, at: by(-0.6, OVEN.z, 0.35), distance: 0.34 };
const lost = (what: Thing) => ({ oven: { state: "shut" }, peel: { state: "aside" }, "fallen-hat": { state: `fallen-${what}` }, hat: { state: "worn" }, ...(what === "bone" ? { bird: { state: "bare" } } : {}) });
const lastPicture = (what: Thing): BeatDef[] => [
  // Dark first, and only behind it does anything change.
  { seconds: 0.6, waits: 0.8, dark: true, elli: { face: FALLEN, leaves: BEFORE_THE_HAT } },
  { seconds: 0.9, dark: true, elli: { face: FALLEN, leaves: BEFORE_THE_HAT }, away: LAST_PICTURE, vanish: ["boy", "witch"], objects: lost(what) },
  { seconds: 2.4, elli: { face: FALLEN } },
];
/** The oven burns and the peel is laid before it, while the picture is outside, or dark. */
const HEATED = { oven: { state: "burning" }, peel: { state: "laid" } } as const;
const WATCHES = { elli: { face: by(0, OVEN.z, 0.4) }, camera: by(0, OVEN.z) } as const;
/** She bids him lie down, and he does, quite flat. Then it is dark. */
const heLiesDown = (what: Thing): BeatDef[] => [
  { seconds: 1.5, does: { witch: "beckon" }, face: { witch: BY_THE_PEEL, boy: PEEL.out }, ...WATCHES },
  { seconds: 1, waits: 2, walk: { boy: ON_THE_PEEL }, face: { witch: PEEL.out } },
  { seconds: 3.6, does: { boy: "lie", witch: "stand" }, face: { witch: PEEL.out, boy: by(20, OVEN.z) } },
  ...lastPicture(what),
];
/** What the boy's finger brings on: she nods, and it is the witch who opens (`finger-given`), and has him lie down on the peel (`he-is-lost`). Given again at the same dish, it begins at the peel. */
const fingerGiven = (what: Thing): MomentDef[] => [
  {
    id: `finger-given-${what}`,
    beats: [
      { seconds: 2.8, walk: { boy: BEHIND_THE_KEYHOLE }, does: { "old-woman": "pick" }, elli: { face: by(IN.x, 1.4, 1), leaves: AT_THE_KEYHOLE_INSIDE } },
      { seconds: 1.4, away: FROM_OUTSIDE, objects: { "through-the-keyhole": { state: "finger" } }, does: { "old-woman": "pick" } },
      // Elli steps back from the door meanwhile, out of the way of whoever comes in.
      { seconds: 2.4, waits: 2.5, walk: { "old-woman": AT_THE_KEYHOLE }, face: AT_THE_KEYHOLE_LOOKS, objects: HEATED, elli: { leaves: THEIR_WAY } },
      { seconds: 1.6, face: AT_THE_KEYHOLE_LOOKS },
      { seconds: 0.8, vanish: ["old-woman"], walk: { boy: BY_THE_PEEL }, objects: { "through-the-keyhole": { state: "nothing" } } },
      // She steps out of the door's way before it opens.
      { seconds: 1.4, enter: { witch: AT_THE_KEYHOLE }, walk: { witch: BY_THE_DOOR }, face: { witch: DOORSTEP }, objects: { "stick-outside": { state: "taken" } } },
      { seconds: 0.8, objects: { "house-door": { state: "open" } }, face: { witch: INSIDE_THE_DOOR } },
    ],
  },
  { id: `he-is-lost-${what}`, beats: [{ seconds: 1.8, waits: 2.5, walk: { witch: OVER_THE_PEEL, boy: BY_THE_PEEL }, ...WATCHES }, ...heLiesDown(what)] },
  {
    id: `he-is-lost-again-${what}`,
    beats: [
      { seconds: 0.6, waits: 2, dark: true, vanish: ["boy", "old-woman"], elli: { leaves: THEIR_WAY } },
      { seconds: 0.4, dark: true, enter: { boy: BY_THE_PEEL, witch: OVER_THE_PEEL }, objects: HEATED, face: { witch: BY_THE_PEEL, boy: PEEL.out }, ...WATCHES },
      ...heLiesDown(what),
    ],
  },
];
/** Nobody has taken hold of the peel. She gets up off it, and he has to lie down on it himself after all. */
const sheGetsUp: MomentDef = {
  id: "she-gets-up",
  beats: [
    { seconds: 2.6, waits: 1.2, does: { witch: "get-up" }, face: { witch: by(20, OVEN.z) }, ...WATCHES, elli: { ...WATCHES.elli, leaves: ROUND_THE_PEEL } },
    { seconds: 1.6, waits: 1.8, walk: { witch: OVER_THE_PEEL, boy: BY_THE_PEEL }, ...WATCHES },
    ...heLiesDown("bone"),
  ],
};
/** At which dish they are. */
const dish = (ctx: LevelContext): Thing => (ctx.solved("bird-eaten") ? "bone" : "twig");
/** What it ends in, before they are back at the table. */
const LOST: Outcome = { companions: { boy: { doing: "away" }, witch: { doing: "away" }, "old-woman": { doing: "away" } }, fail: true, as: "consequence" };

// ---- What happens.

/** They come in: he is past the door before it falls shut, and goes to his stool. What the old woman does before that, and then. */
const comeIn = (id: string, first: Partial<BeatDef>, then: Partial<BeatDef>): MomentDef => ({
  id,
  beats: [
    { seconds: 0.9, ...first, walk: { ...first.walk, boy: BY_HIS_STOOL }, elli: { face: by(IN.x, DOOR.middle, 1) } },
    { seconds: 1.2, waits: 3, ...then, walk: { boy: BY_HIS_STOOL }, objects: { "house-door": { state: "shut" } } },
    { seconds: 1.8, sit: { boy: BOYS_SEAT }, objects: { hat: { state: "twig" } }, elli: { face: by(TABLE.x, TABLE.z, 0.8) } },
  ],
});
/** They eat what is before them: she sits down round the corner from him, and he has sat there all along. */
const EATS = { does: { boy: "eat-sitting" }, elli: { sit: ELLIS_SEAT, eats: true } } as const;
const eats = (id: string, more: readonly BeatDef[], first: readonly BeatDef[] = []): MomentDef => ({ id, beats: [...first, { seconds: 4, ...EATS }, ...more] });
/** Her basket as she sets it down on the table, and on her arm again, with what is in it. */
const stands = ({ objects }: WorldState): boolean => Object.values(BASKET_STANDS).includes(objects.basket!.state);
const setDown = ({ objects }: WorldState): ObjectChange => {
  const { yaw, ...at } = BASKET.at;
  return { state: BASKET_STANDS[objects.basket!.state] ?? objects.basket!.state, place: { location: ROOM, ...at }, yaw };
};
const onHerArm = ({ objects }: WorldState): ObjectChange => ({ state: Object.keys(BASKET_STANDS).find((hung) => BASKET_STANDS[hung] === objects.basket!.state) ?? objects.basket!.state });
/** Where Elli digs into it, and from how far: from just inside the door, a step from the heap, but not from the threshold, where she would scoop up air. */
const AT_THE_HEAP = { location: GOLD, ...by(-0.3, -3), y: 0.4 };
const TO_THE_GOLD = 1.9;
/** Where the boy stands to fill his hat. He holds it before him from then on, all the way home. */
const BY_THE_GOLD = by(-0.22, -1.88);
const FILLS: CompanionChange = { doing: "waiting", place: { location: GOLD, ...BY_THE_GOLD }, stays: { does: "fill", yaw: 128 } };
/** Wherever Elli may be on this side of the lake while he sees to the gold: indoors, on the grass, or on the ducks already. */
const HERE_OR_OUT = { x: [by(-IN.x, 0).x, SEAM.middle], z: ACROSS } as const;
/** To the heap once more: a hair's breadth beside, or it would be the errand he gave up. */
const TO_THE_HEAP: CompanionChange = { doing: "waiting", place: { location: GOLD, x: BY_THE_GOLD.x + 0.02, z: BY_THE_GOLD.z } };
/** He has filled his hat, or was called away from it. */
const hasBeen = (ctx: LevelContext): boolean => !!ctx.world.arrived?.some((id) => id === "he-fills-his-hat" || id === "enough-gold");
/** She is down by the lake: whatever held him up at the house, he comes now, or they would never get home. */
const byTheLake = (ctx: LevelContext): boolean => (ctx.at?.x ?? 0) > SEAM.farBank - 3;
/** Where he comes out to with his gold, before the low door. */
const OUT_OF_THE_GOLD = inRoom(LOW_DOOR.x, -0.7);
/** She stands there herself or in the doorway, in his only way out, and he right behind her: so near he needn't be shown the way. */
const isBehindHer = (ctx: LevelContext): boolean => {
  const [her, boy] = [ctx.at, ctx.companion("boy")];
  return her !== null && boy !== null && Math.hypot(her.x - OUT_OF_THE_GOLD.x, her.z - OUT_OF_THE_GOLD.z) < 0.5 && Math.hypot(her.x - boy.x, her.z - boy.z) < 0.8;
};
const WITH_GOLD = { hat: { state: "in-his-hands" } } as const;
const twigNow = (ctx: LevelContext) => ctx.solved("bowl-empty") && !ctx.solved("twig-shown");
const boneNow = (ctx: LevelContext) => ctx.solved("bird-eaten") && !ctx.solved("bone-shown");
const AT_THE_TABLE = "at-the-table";
/** The twig and the bone are offered all round the table, from a step off it too, and the finger only right at the door: one step never turns the one into the other. */
const CHOICE = { held: 1.5, finger: 0.75 } as const;
const HELD_OUT = { ...inRoom(TABLE.x, TABLE.z), y: TABLE.top + 0.05 };

/** The witch as she lies on the peel, and as they carry it, heave by heave, to a spot. */
const SHE_LIES = { does: { witch: "lie" }, face: { witch: by(20, OVEN.z) } } as const;
const carried = (to: typeof PEEL_GOES[keyof typeof PEEL_GOES], heaves: number, tilt: readonly [number, number]) => ({ glides: { peel: { to, with: ["witch"], heaves, tilt, part: "peel" } }, ...SHE_LIES });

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
    bird: ["a roast bird", "küpsetatud lind"],
    pie: ["a great pie", "suur pirukas"],
    hat: ["the boy's hat", "poisi kübar"],
    twig: ["the twig", "raag"],
    keyhole: ["the keyhole", "lukuauk"],
    "low-door": ["the low door", "madal uks"],
    gold: ["gold", "kuld"],
    "sit-and-eat": ["Sit down and eat", "Istu sööma"],
    "eat-the-bird": ["Eat the bird", "Sööge lind ära"],
    "eat-the-pie": ["Eat the pie", "Sööge pirukat"],
    "give-the-finger": ["Finger through the keyhole", "Sõrm läbi lukuaugu"],
    "give-the-twig": ["Twig through the keyhole", "Raag läbi lukuaugu"],
    "give-the-bone": ["Bone through the keyhole", "Kont läbi lukuaugu"],
    "put-wood-in": ["Put wood in the oven", "Pane puud ahju"],
    "take-hold": ["Take hold of the peel", "Võta labidast kinni"],
    "take-the-key": ["Take the key", "Võta võti"],
    "open-with-the-key": ["Open the low door", "Ava madal uks"],
    "try-the-low-door": ["Try the low door", "Proovi madalat ust"],
    "scoop-gold": ["Scoop up gold", "Kahma kulda"],
    "fill-the-basket": ["Fill the basket", "Täida korv"],
    "open-the-door": ["Open the door", "Ava uks"],
    "take-the-basket": ["Take the basket", "Võta korv"],
  },
  facts: { given: false, key: false, tried: 0, scooped: 0 },
  locations: [
    { id: ROOM, name: "room", kind: "interior", view: "iso", distance: 0.6, ceiling: IN.high, area: { x: [by(-IN.x, 0).x, by(2.78, 0).x], z: [by(0, IN.parted[1]).z, by(0, IN.south).z] } },
    { id: GOLD, name: "gold-room", kind: "interior", view: "iso", distance: 0.6, ceiling: IN.high, area: { x: [by(-IN.x, 0).x, by(IN.x, 0).x], z: [by(0, IN.north).z, by(0, IN.parted[1] - 0.12).z] } },
  ],
  sources: [
    // Rough: nearer the camera than the lantern hangs, so that faces are lit and not only backs.
    { id: "lantern-light", object: "lantern", at: by(0.5, 2.1, 2.2), colour: "#ffc88c", strength: 15, reach: 8 },
    // It catches slowly, and never drowns the lantern: the room turns red round the oven's mouth.
    { id: "oven-light", object: "oven", at: by(-0.6, OVEN.z, 0.7), colour: "#ff8a44", strength: 6, reach: 6, rises: 7, states: { cold: 0, burning: 1, shut: 0.09 } },
    { id: "under-the-low-door", object: "low-door", at: by(LOW_DOOR.x, LOW_DOOR.z + 0.3, 0.12), colour: "#ffcf5a", strength: 3, reach: 1.6 },
    { id: "gold-light", at: by(0, -2.6, 0.35), colour: "#ffb52e", strength: 6, reach: 4.5 },
    // What the gold throws back from all round, or whoever bends to it is black against it.
    { id: "gold-glow", at: by(0.3, -1.55, 1.9), colour: "#ffc65e", strength: 5, reach: 3.2 },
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
    placeMade("armful-of-wood", { id: "firewood", name: "firewood", location: ROOM, at: by(WOOD.x, WOOD.z) }).object,
    throughTheKeyhole,
    onTheDoorstep,
    // Her stick, which she leans on the wall with the key on it before she lies down.
    small("gnarled-stick", { id: "stick", name: "gnarled-stick", at: by(STICK.x, STICK.z), state: "with-her", hiddenIn: ["with-her"], hiddenFrom: [GOLD] }),
    lowDoor.object,
    ...GOLD_HEAPS,
  ],
  shapes: GOLD_GAPS,
  land: { bounds: GOLD_GAPS.map((b) => b.id) },
  interactions: [
    {
      id: "empty-the-bowl",
      target: { object: "bowl" },
      prompt: "sit-and-eat",
      reach: 2.2,
      offered: (ctx) => ctx.solved("in-the-house") && !ctx.solved("bowl-empty"),
      act: ({ world }) => ({ stage: "they-empty-the-bowl", objects: { bowl: { state: "empty" }, basket: setDown(world) }, companions: { boy: minds("twig") }, solve: "bowl-empty", checkpoint: AT_THE_TABLE }),
    },
    {
      id: "eat-the-bird",
      target: { object: "bird" },
      prompt: "eat-the-bird",
      reach: 2.2,
      offered: (ctx) => ctx.solved("twig-shown") && !ctx.solved("bird-eaten"),
      act: () => ({ stage: "they-eat-the-bird", objects: { bird: { state: "eaten" } }, companions: { boy: minds("bone") }, solve: "bird-eaten", checkpoint: AT_THE_TABLE }),
    },
    {
      id: "eat-the-pie",
      target: { object: "pie" },
      prompt: "eat-the-pie",
      reach: 2.2,
      offered: (ctx) => ctx.solved("bone-shown") && !ctx.solved("she-came-in"),
      act: () => ({ stage: "she-comes-anyway", objects: { "stick-outside": { state: "taken" }, pie: { state: "cut" } }, companions: { boy: sits, "old-woman": { doing: "away" }, witch: waits(1.35, 1.7) }, solve: "she-came-in" }),
    },
    {
      // Her own hand does nothing here: the boy looks at his finger, and goes.
      id: "give-the-finger",
      target: { place: { ...inRoom(IN.x - 0.08, 1.5), y: 0.95 } },
      prompt: "give-the-finger",
      reach: CHOICE.finger,
      offered: (ctx) => twigNow(ctx) || boneNow(ctx),
      act: (ctx): Outcome => {
        const what = dish(ctx);
        if ((ctx.kept.attempts[`he-is-lost-to-the-${what}`] ?? 0) > 0) return { ...LOST, stage: `he-is-lost-again-${what}`, objects: lost(what) };
        return {
          stage: `finger-given-${what}`,
          facts: { given: true },
          objects: { ...HEATED, "house-door": { state: "open" }, "stick-outside": { state: "taken" } },
          companions: { boy: { doing: "waiting", place: { location: ROOM, ...BY_THE_PEEL } }, "old-woman": { doing: "away" }, witch: { doing: "waiting", place: { location: ROOM, ...OVER_THE_PEEL } } },
        };
      },
    },
    {
      id: "give-the-twig",
      target: { place: HELD_OUT },
      prompt: "give-the-twig",
      reach: CHOICE.held,
      offered: twigNow,
      act: () => ({ stage: "twig-held-out", objects: { ...laid("twig"), hat: { state: "plain" }, "twig-on-the-doorstep": { state: "rest" } }, companions: { boy: sits, "old-woman": PICKS }, solve: "twig-shown", checkpoint: AT_THE_TABLE }),
    },
    {
      id: "give-the-bone",
      target: { place: HELD_OUT },
      prompt: "give-the-bone",
      reach: CHOICE.held,
      offered: boneNow,
      act: () => ({ stage: "bone-held-out", objects: laid("bone"), companions: { boy: sits, "old-woman": PICKS }, solve: "bone-shown", checkpoint: AT_THE_TABLE }),
    },
    {
      id: "put-wood-in-the-oven",
      target: { object: "firewood" },
      prompt: "put-wood-in",
      reach: 1,
      offered: (ctx) => ctx.solved("witch-seen") && !ctx.solved("oven-hot"),
      // Nothing is saved here: from this on it goes by itself to where they can be too late, and would again after each time they were.
      act: () => ({ stage: "he-lies-down-wrong", objects: { oven: { state: "burning" }, peel: { state: "laid" } }, companions: { boy: { doing: "waiting", place: { location: ROOM, ...BY_THE_MOUTH } }, witch: waits(1.0, 1.7) }, solve: "oven-hot" }),
    },
    {
      id: "push-the-peel",
      // From wherever she may be as the witch lies down, by the wood too, since there is little time. She walks to her place at it by herself. Not from beside the oven, where the boy would be in her way.
      target: { place: { ...inRoom(0.42, OVEN.z), y: 0.5 } },
      prompt: "take-hold",
      reach: 2.2,
      offered: (ctx) => ctx.solved("witch-lies-down") && !ctx.solved("oven-shut"),
      act: () => ({ stage: "in-she-goes", objects: { peel: { state: "blocks" }, oven: { state: "shut" }, hat: { state: "worn" } }, companions: { witch: { doing: "away" }, boy: waits(-0.75, -0.6) }, solve: "oven-shut", checkpoint: "by-the-oven" }),
    },
    {
      id: "take-the-key",
      target: { place: { ...inRoom(STICK.x + 0.1, STICK.z), y: 0.95 } },
      prompt: "take-the-key",
      reach: 1.5,
      offered: (ctx) => ctx.solved("oven-shut") && ctx.world.facts.key !== true,
      act: () => ({ objects: { stick: { state: "leaning" } }, facts: { key: true } }),
    },
    {
      id: "open-the-low-door",
      target: { place: { ...inRoom(LOW_DOOR.x, LOW_DOOR.z + 0.02), y: 0.8 } },
      prompt: "open-with-the-key",
      reach: 1.4,
      offered: (ctx) => ctx.world.facts.key === true && !ctx.solved("gold-room-open"),
      act: () => ({ objects: { "low-door": { state: "open" } }, companions: { boy: { doing: "waiting", place: { location: GOLD, ...BY_THE_GOLD } } }, solve: "gold-room-open", checkpoint: "by-the-low-door" }),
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
      // With nothing to put it in, it runs out of her hands again, and she looks round to where her basket stands.
      id: "scoop-gold",
      target: { place: AT_THE_HEAP },
      prompt: "scoop-gold",
      reach: TO_THE_GOLD,
      gesture: "scoop",
      offered: (ctx) => stands(ctx.world),
      act: ({ world }) => ({ stage: "nothing-to-put-it-in", facts: { scooped: (world.facts.scooped as number) + 1 } }),
    },
    {
      // This is what they go home with. Once is enough: the gold stands high over its rim.
      id: "fill-the-basket",
      target: { place: AT_THE_HEAP },
      prompt: "fill-the-basket",
      reach: TO_THE_GOLD,
      gesture: "scoop",
      offered: (ctx) => !stands(ctx.world) && ctx.world.objects.basket?.state !== "gold",
      act: (ctx) => ({
        facts: { scooped: (ctx.world.facts.scooped as number) + 1 },
        objects: { basket: { state: "gold" } },
        ...(ctx.solved("gold-found") ? {} : { solve: "gold-found", checkpoint: "by-the-low-door" }),
      }),
    },
    {
      // There as soon as nobody needs the table any more, and from wide enough that she is offered it on her way between the doors.
      id: "take-the-basket",
      target: { object: "basket" },
      prompt: "take-the-basket",
      reach: 1.45,
      offered: (ctx) => ctx.solved("oven-shut") && stands(ctx.world),
      act: ({ world }) => ({ objects: { basket: onHerArm(world) } }),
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
      // To play with: the walls are bread on this side too, more than a step from where the finger is offered. Not while the witch is in, when it would come up beside the peel's handle.
      id: "eat-the-wall",
      target: { place: { ...inRoom(IN.x - 0.05, 3.3), y: 0.7 } },
      prompt: "break-off",
      reach: 0.95,
      offered: (ctx) => !ctx.solved("she-came-in") || ctx.solved("oven-shut"),
      act: (ctx) => ({ facts: { bites: (ctx.world.facts.bites as number) + 1 } }),
    },
  ],
  arrivals: [
    {
      // Both are in, and the door falls shut behind them.
      id: "both-inside",
      area: { x: [by(-IN.x, 0).x, by(1.6, 0).x], z: [by(0, IN.parted[1]).z, by(0, IN.south).z] },
      active: (ctx) => ctx.solved("walls-torn") && (ctx.companion("boy")?.x ?? 99) < by(IN.x + 0.2, 0).x,
      act: (ctx) => ({
        stage: farFromTheDoor(ctx.companion("old-woman"), 1.5) ? "they-are-at-the-table" : "she-is-at-her-berries",
        objects: { "house-door": { state: "shut" }, hat: { state: "twig" }, ...DUCKS_ASLEEP },
        companions: { boy: sits, "old-woman": PICKS },
        solve: "in-the-house",
        checkpoint: AT_THE_TABLE,
      }),
    },
    // She has had his finger, and comes in for him.
    ...(["twig", "bone"] as const).map((what): ArrivalDef => ({
      id: `he-is-lost-to-the-${what}`,
      area: { x: [by(-IN.x, 0).x, by(IN.x, 0).x], z: [by(0, IN.parted[1]).z, by(0, IN.south).z] },
      active: (ctx) => ctx.world.facts.given === true && dish(ctx) === what,
      act: () => ({ ...LOST, stage: `he-is-lost-${what}`, objects: lost(what) }),
    })),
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
        objects: { stick: { state: "with-key" } },
        companions: { witch: { doing: "waiting", place: { location: ROOM, ...ON_THE_PEEL }, stays: { does: "lie", yaw: 90 } } },
        solve: "witch-lies-down",
      }),
    },
    {
      // She doesn't lie there for ever. It ends as his finger does, and they are back before the wood was put in.
      id: "nobody-takes-hold",
      area: { x: [by(-IN.x, 0).x, by(IN.x, 0).x], z: [by(0, IN.parted[1]).z, by(0, IN.south).z] },
      active: (ctx) => ctx.solved("witch-lies-down") && !ctx.solved("oven-shut"),
      after: SHE_LIES_FOR,
      act: () => ({ ...LOST, stage: "she-gets-up", objects: lost("bone") }),
    },
    {
      // She stands in the doorway as the door opens, and whoever waits gives up if she stays in his way. So he comes in after her if she goes in,
      id: "he-comes-in-to-the-gold",
      area: HERE_OR_OUT,
      active: (ctx) => ctx.solved("gold-room-open") && !hasBeen(ctx) && ctx.companion("boy")?.location === ROOM && ctx.at?.location === GOLD,
      act: () => ({ companions: { boy: { doing: "following" } } }),
    },
    {
      // goes to the heap once he is in,
      id: "he-goes-to-the-heap",
      area: HERE_OR_OUT,
      active: (ctx) => ctx.solved("gold-room-open") && !hasBeen(ctx) && ctx.companion("boy")?.location === GOLD,
      act: () => ({ companions: { boy: TO_THE_HEAP } }),
    },
    {
      // and is sent in again by himself if she leaves the door to him.
      id: "he-goes-in-by-himself",
      area: HERE_OR_OUT,
      active: (ctx) => {
        const door = by(LOW_DOOR.x, LOW_DOOR.z);
        return ctx.solved("gold-room-open") && !hasBeen(ctx) && ctx.companion("boy")?.location === ROOM && ctx.at !== null && ctx.at.location !== GOLD && Math.hypot(ctx.at.x - door.x, ctx.at.z - door.z) > 1.1;
      },
      act: () => ({ companions: { boy: TO_THE_HEAP } }),
    },
    {
      // He is at it as soon as he comes to the heap.
      id: "he-fills-his-hat",
      area: HERE_OR_OUT,
      active: (ctx) => {
        const boy = ctx.solved("gold-room-open") ? ctx.companion("boy") : null;
        return boy !== null && ctx.world.companions?.boy?.doing === "waiting" && Math.hypot(boy.x - BY_THE_GOLD.x, boy.z - BY_THE_GOLD.z) < 0.4;
      },
      act: () => ({ companions: { boy: FILLS }, objects: WITH_GOLD }),
    },
    {
      // Once she goes he comes out after her, with it full. He is told to come to the door first: she left by it
      // before he followed her, so he wouldn't know the way.
      // Wherever she is by then: she may have looked in and run out of the house.
      id: "enough-gold",
      area: HERE_OR_OUT,
      active: (ctx) => ctx.solved("gold-found") && ctx.at?.location !== GOLD && (!!ctx.world.arrived?.includes("he-fills-his-hat") || byTheLake(ctx)),
      act: () => ({ companions: { boy: { doing: "waiting", place: OUT_OF_THE_GOLD } }, objects: WITH_GOLD }),
    },
    {
      id: "he-comes-with-the-gold",
      area: HERE_OR_OUT,
      // Not before: he is still on his way in when she runs in ahead of him, and it happens only once.
      active: (ctx) => !!ctx.world.arrived?.includes("enough-gold") && (ctx.companion("boy")?.location === ROOM || isBehindHer(ctx) || byTheLake(ctx)),
      act: () => ({ companions: { boy: { doing: "following" } } }),
    },
  ],
  moments: [
    // She is on her way to her berries, or at them, and picks as soon as she is there.
    comeIn("they-are-at-the-table", { walk: { "old-woman": AT_HER_BERRIES }, does: { "old-woman": "pick" } }, {}),
    // Or something has held her up at the door, or in the house. Nobody sees her as it falls shut, and she is at her berries.
    comeIn("she-is-at-her-berries", { vanish: ["old-woman"] }, { enter: { "old-woman": AT_HER_BERRIES }, does: { "old-woman": "pick" } }),
    eats("they-empty-the-bowl", [{ seconds: 2, objects: { bowl: { state: "empty" } }, ...EATS }, { seconds: 2.4, does: { boy: MINDS.twig }, elli: { face: { ...HAT } } }], [
      // He has begun already. She sets her basket down first.
      { seconds: 0.5, does: EATS.does, basket: { stand: BASKET.stand, down: BASKET.at } },
    ]),
    sheLooks("twig"),
    ...fingerGiven("twig"),
    eats("they-eat-the-bird", [{ seconds: 2, objects: { bird: { state: "eaten" } }, ...EATS }, { seconds: 2.4, does: { boy: MINDS.bone }, elli: { face: { ...DISH.eaten } } }]),
    sheLooks("bone"),
    ...fingerGiven("bone"),
    eats("she-comes-anyway", [
      { seconds: 1.6, objects: { pie: { state: "cut" } }, ...EATS },
      { seconds: 1.5, away: FROM_OUTSIDE, does: { "old-woman": "pick" } },
      { seconds: 2.4, waits: 2.5, quote: "she-went-in", walk: { "old-woman": BY_THE_DOOR }, face: { "old-woman": INSIDE_THE_DOOR } },
      // Neither goes on eating as she comes in.
      { seconds: 0.9, objects: { "house-door": { state: "open" }, "stick-outside": { state: "taken" } }, vanish: ["old-woman"], does: { boy: "sit" }, face: { "old-woman": INSIDE_THE_DOOR } },
      { seconds: 2.3, away: null, enter: { witch: by(IN.x + 0.1, DOOR.middle) }, walk: { witch: by(1.35, 1.7) }, elli: { face: by(IN.x, DOOR.middle, 1.2) } },
      { seconds: 0.6, objects: { "house-door": { state: "shut" } }, face: { witch: BOYS_SEAT } },
    ]),
    {
      id: "she-bends-over-him",
      beats: [
        { seconds: 1.8, walk: { witch: by(-0.2, 1.85) }, elli: { face: by(-0.7, 1.2, 1) } },
        { seconds: 5.9, quote: "a-witch", face: { witch: BOYS_SEAT }, elli: { face: by(-0.7, 1.2, 1) } },
        { seconds: 2.4, quote: "heat-the-oven", walk: { witch: by(-0.1, 1.95) }, face: { witch: by(OVEN.mouth, OVEN.z) }, elli: { face: by(OVEN.mouth, OVEN.z, 0.8) } },
      ],
    },
    {
      id: "he-lies-down-wrong",
      beats: [
        // It catches, and the light comes up while they watch it.
        { seconds: 2.6, objects: { oven: { state: "burning" } }, elli: { face: by(OVEN.mouth, OVEN.z, 0.5) } },
        { seconds: 1.7, waits: 2, objects: { peel: { state: "laid" } }, walk: { witch: OVER_THE_PEEL, boy: BY_THE_PEEL } },
        { seconds: 1, waits: 2, walk: { boy: ON_THE_PEEL }, face: { witch: PEEL.out } },
        { seconds: 2.6, does: { boy: "curl" }, face: { witch: PEEL.out, boy: by(2, OVEN.z) } },
        { seconds: 2.4, waits: 2, quote: "show-us", walk: { boy: BY_THE_MOUTH }, face: { witch: PEEL.out } },
      ],
    },
    {
      id: "she-shows-them",
      beats: [
        { seconds: 1.6, waits: 3, walk: { witch: by(STICK.x, STICK.z + 0.5) }, face: { witch: by(STICK.x, STICK.z), boy: PEEL.out } },
        { seconds: 1.6, waits: 4, objects: { stick: { state: "with-key" } }, walk: { witch: ON_THE_PEEL } },
        { seconds: 2.4, does: { witch: "lie" }, face: { witch: by(20, OVEN.z), boy: PEEL.out } },
      ],
    },
    sheGetsUp,
    // It starts as her hands come up.
    { id: "nothing-to-put-it-in", beats: [{ seconds: 1.5, elli: { face: AT_THE_HEAP } }, { seconds: 1.3, elli: { face: BASKET.at } }] },
    {
      id: "in-she-goes",
      beats: [
        // Out from between it and the oven's mouth first, or she finds no way round to her side of it.
        { seconds: 0.1, waits: 1.6, ...SHE_LIES, elli: { leaves: RIGHT_BEFORE_THE_MOUTH } },
        { seconds: 0.3, waits: 3.9, holds: BY_ITS_SIDES, ...SHE_LIES, elli: { face: by(OVEN.mouth, OVEN.z, 0.4) } },
        { seconds: 1.05, ...SHE_LIES },
        // It doesn't give at once, and then her head goes down first.
        { seconds: 1.3, ...carried(PEEL_GOES.up, 1, [2.5, 0]) },
        { seconds: 2.3, ...carried(PEEL_GOES.before, 3, [2.5, 0]) },
        { seconds: 1.5, ...carried(PEEL_GOES.rests, 2, [0, 0]) },
        { seconds: 1.3, holds: BY_ITS_HANDLE, ...SHE_LIES },
        { seconds: 1.9, ...carried(PEEL_GOES.in, 3, [0, 0]) },
        { seconds: 0.6, holds: null, ...SHE_LIES },
        // The board comes over where Elli stands.
        { seconds: 0.4, waits: 1, glides: { peel: { to: PEEL_GOES.gone, with: ["witch"], part: "peel" } }, does: SHE_LIES.does, face: { ...SHE_LIES.face, boy: by(OVEN.mouth, OVEN.z) }, elli: { leaves: BEFORE_THE_MOUTH } },
        // Neither she nor the peel is seen to go: the board is before them by then.
        { seconds: 0.35, objects: { oven: { state: "shut" } }, does: SHE_LIES.does, face: { ...SHE_LIES.face, boy: by(OVEN.mouth, OVEN.z) } },
        { seconds: 0.95, vanish: ["witch"], objects: { peel: { state: "blocks" } }, face: { boy: by(OVEN.mouth, OVEN.z) } },
        // His hat is on the table beside him.
        { seconds: 0.8, face: { boy: HAT } },
        { seconds: 0.6, objects: { hat: { state: "worn" } } },
      ],
    },
  ],
  encounters: [
    ...(["in-the-house", "bowl-empty", "twig-shown", "bird-eaten", "bone-shown", "she-came-in", "witch-seen", "oven-hot", "witch-lies-down", "oven-shut", "gold-room-open"] as const).map((id) => ({ id, area: { x: [by(-IN.x, 0).x, by(IN.x, 0).x] as const, z: [by(0, IN.parted[1]).z, by(0, IN.south).z] as const } })),
    { id: "gold-found", area: { x: [by(-IN.x, 0).x, by(IN.x, 0).x], z: [by(0, IN.north).z, by(0, IN.south).z] } },
    ...(["out-of-the-house", "ducks-called-again", "home-over-the-lake"] as const).map((id) => ({ id, area: { x: [by(3, 0).x, SEAM.farBank] as const, z: ACROSS } })),
    { id: "all-the-way-home", area: { x: [SEAM.bank, SEAM.home + 2], z: ACROSS } },
  ],
  checkpoints: [
    { id: AT_THE_TABLE, location: ROOM, at: by(1.35, 0.2) },
    { id: "by-the-oven", location: ROOM, at: by(0.9, 1.75) },
    { id: "by-the-low-door", location: ROOM, at: by(-1.5, -0.55) },
  ],
};
