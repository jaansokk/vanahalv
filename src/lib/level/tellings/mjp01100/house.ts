// The pale house, from outside. The boy breaks a piece off its wall, and once Elli breaks one off
// beside his, an old woman comes out, has them in to eat, and goes off to pick berries before the door.
// What is seen of its door from outside while the children are in it is in ./room.ts.
//
// It is the catalogue's house of white bread, with its front to +x, so that its door is seen as they
// come, and from inside the low door is. Its front, the end towards the camera and the roof over the
// room go while Elli is in it, all but a foot, and the part over the gold room only once she is in that.

import { placeBuilding, placeMade, type Area, type AwayDef, type CompanionChange, type LevelContext, type Scene } from "@vanahalv/level";
import { flockAt, REEDS } from "./lake";
import { ACROSS, by, HOUSE, SEAM } from "./way";

const PLACE = "clearing";
/** The house from its middle: its room and the gold room behind it, and how thick its walls are. */
export const IN = { x: 2.5, north: -3.83, south: 3.83, parted: [-1.35, -1.05] as const, wall: 0.45, high: 2.4 } as const;
export const OUT = { x: IN.x + IN.wall, north: IN.north - IN.wall, south: IN.south + IN.wall } as const;
/** The front door: from z to z, and how high. */
export const DOOR = { from: 1.1, to: 2.1, middle: 1.6, high: 1.95 } as const;
/** The keyhole, in the door's outer face, on the side away from its hinge. */
const LOCK = 1.32;
export const KEYHOLE = by(OUT.x - 0.08, LOCK, 0.98);
/** The same on the door's inner face, once it stands open: it opens outwards, right back against the wall. */
const OPEN_LOCK = 2 * DOOR.to - LOCK;
const OPEN_KEYHOLE = by(OUT.x + 0.33, OPEN_LOCK, 0.98);
/** Where the old woman picks berries, some four metres from the door, and where she stands to look at the keyhole, beside the camera's line to it. */
export const AT_HER_BERRIES = by(6.3, 3.6);
export const AT_THE_KEYHOLE = by(OUT.x + 0.5, LOCK - 0.34);
/** What she does there from the moment she has asked them in, and as long as she waits for them to eat. */
export const PICKS: CompanionChange = { doing: "waiting", place: { location: PLACE, ...AT_HER_BERRIES }, stays: { does: "pick", yaw: 60 } };
/** Where the boy stands inside, to put something through it. */
export const BEHIND_THE_KEYHOLE = by(IN.x - 0.4, LOCK);
/** The doorstep, inside and out. */
export const INSIDE_THE_DOOR = by(IN.x - 0.5, DOOR.middle);
export const DOORSTEP = by(OUT.x + 0.7, DOOR.middle);
/** The pin the front door swings on, right round to the wall, and how far from it its edge goes. */
export const SWING = { ...by(OUT.x + 0.065, DOOR.to), reach: 1.08 } as const;
/** Where whoever opens it from outside stands, on the side of its lock and clear of its swing. */
export const BY_THE_DOOR = by(OUT.x + 0.55, 0.55);
/** What has to be clear before it opens: its swing, where the old woman comes out and stands, and the boy's place at the wall. */
const BEFORE_THE_DOOR: Area = { x: [by(IN.x, 0).x, by(4.3, 0).x], z: [by(0, 0.2).z, by(0, 3.3).z] };
/** Beside the open door, an arm's length from the keyhole, where she puts a fingertip to it. */
const AT_THE_OPEN_KEYHOLE = by(OUT.x + 0.84, OPEN_LOCK - 0.55);
/** Where the boy tears at the wall, and where Elli does, beside him: the house has its two bites there. */
const HOLES = { boy: by(OUT.x + 0.15, 0.54, 0.97), elli: by(OUT.x + 0.15, -0.08, 0.67) } as const;
const BOY_EATS = by(OUT.x + 0.5, 0.5);
/** Where Elli may keep him from it as she stands there. */
const IN_HIS_PLACE: Area = { x: [BOY_EATS.x - 0.8, BOY_EATS.x + 0.8], z: [BOY_EATS.z - 0.8, BOY_EATS.z + 0.8] };

const house = placeBuilding("bread_house", { id: "house", at: HOUSE, yaw: 90, outside: PLACE, rooms: { room: { id: "room", name: "room", view: "iso" }, chamber: { id: "gold-room", name: "gold-room", view: "iso" } } });

/** The doorway to the gold room, whose door is in ./room.ts. */
export const LOW_DOOR = { x: -1.5, z: IN.parted[1], wide: 0.9, high: 1.6 } as const;

/** Its leaf, shut, and swung out right back against the wall, where it is in nobody's way. It stays in sight from inside, so that she can choose it. */
const door = placeMade("bread-house-door", { id: "house-door", name: "house-door", location: PLACE, at: by(OUT.x - 0.135, DOOR.middle), yaw: 90 });
/** The crust over a hole, until one of them tears it out. */
const hole = (id: string, bite: "high" | "low", at: { x: number; z: number }) => placeMade(`bread-house-${bite}-bite`, { id, name: "bread-wall", location: PLACE, at: { x: at.x, z: at.z }, yaw: 90, solidIn: [] }).object;

/** A little closer than the clearing is seen, with the door, the two holes and all three of them in it. */
const AT_THE_DOOR: AwayDef = { location: PLACE, at: by(OUT.x + 0.8, 1.2, 0.85), distance: 0.6 };

/** Whether he stands at the wall, or `near` it. */
const boyIsHere = (ctx: LevelContext, near = 0.6) => {
  const boy = ctx.companion("boy");
  return boy !== null && Math.hypot(boy.x - BOY_EATS.x, boy.z - BOY_EATS.z) < near;
};
/** Whether somebody is outside, and so far from the door's pin. */
export const farFromTheDoor = (p: { x: number; z: number } | null, metres: number): boolean => p !== null && p.x > by(OUT.x, 0).x && Math.hypot(p.x - SWING.x, p.z - SWING.z) > metres;
/** He breaks pieces off it, one after another. */
const EATS: CompanionChange = { doing: "waiting", place: { location: PLACE, ...BOY_EATS }, stays: { does: "eat", yaw: 270 } };
/** The same in a beat, right at his place, which the door goes clear of: he may have come only near it. */
const AT_HIS_PLACE = { walk: { boy: BOY_EATS }, does: { boy: "eat" }, face: { boy: HOLES.boy } } as const;

export const houseScene: Scene = {
  text: {
    "house-door": ["the door", "uks"],
    "bread-wall": ["the wall of white bread", "saiast sein"],
    "gnarled-stick": ["a gnarled stick", "konksus kepp"],
    "break-off": ["Break off a piece", "Murra tükk"],
  },
  facts: { bites: 0 },
  buildings: house.buildings,
  turns: house.turns,
  shapes: house.shapes,
  objects: [
    door.object,
    hole("boys-hole", "high", HOLES.boy),
    hole("ellis-hole", "low", HOLES.elli),
    // The stick that leans by the door until the witch takes it.
    placeMade("gnarled-stick", { id: "stick-outside", name: "gnarled-stick", location: PLACE, at: by(OUT.x + 0.12, 3.55), yaw: 90, hiddenIn: ["taken"], hiddenFrom: ["room", "gold-room"], solidIn: [] }).object,
  ],
  interactions: [
    {
      id: "break-off-a-piece",
      target: { place: { location: PLACE, ...HOLES.elli } },
      prompt: "break-off",
      reach: 1.8,
      gesture: "eat",
      act: (ctx) => {
        const bites = (ctx.world.facts.bites as number) + 1;
        // Whoever waits gives up if something holds him up on his way. Each bite of hers calls him again, a hair's breadth beside, or it would be the same errand.
        const heldUp = !ctx.solved("walls-torn") && ctx.world.companions?.boy?.doing === "waiting" && !boyIsHere(ctx);
        const comes: CompanionChange = { doing: "waiting", place: { location: PLACE, x: BOY_EATS.x + (bites % 2 ? 0.02 : 0), z: BOY_EATS.z } };
        return { facts: { bites }, objects: { "ellis-hole": { state: "torn" } }, ...(heldUp ? { companions: { boy: comes } } : {}) };
      },
    },
  ],
  arrivals: [
    {
      // He goes ahead to it, once he is near it himself: until then he hurries after her, if she has run on.
      id: "the-boy-sees-the-house",
      area: { x: [by(OUT.x, 0).x, by(OUT.x + 9, 0).x], z: ACROSS },
      active: (ctx) => ctx.solved("over-the-lake") && (ctx.companion("boy")?.x ?? 99) < by(OUT.x + 5, 0).x,
      act: () => ({ companions: { boy: { doing: "waiting", place: { location: PLACE, ...BOY_EATS } } } }),
    },
    {
      // The wall is whole until he is there and breaks a piece off.
      id: "the-boy-eats-the-house",
      area: { x: [by(OUT.x, 0).x, SEAM.farBank], z: ACROSS },
      active: (ctx) => ctx.solved("over-the-lake") && !ctx.solved("walls-torn") && ctx.world.companions?.boy?.doing === "waiting" && boyIsHere(ctx, 0.25),
      act: () => ({ companions: { boy: EATS }, objects: { "boys-hole": { state: "torn" } } }),
    },
    {
      // With her in his place he stops beside her, where he would only bite the air. She sees it after a moment, and makes room
      // for him: not before he has had the time to go round her, as he does where he can.
      id: "she-makes-room-at-the-wall",
      area: IN_HIS_PLACE,
      after: 2.5,
      again: true,
      active: (ctx) => ctx.solved("over-the-lake") && !ctx.solved("walls-torn") && ctx.world.companions?.boy?.doing === "waiting" && boyIsHere(ctx, 1.3) && !boyIsHere(ctx, 0.25),
      act: () => ({ stage: "room-at-the-wall" }),
    },
    {
      // Nobody opens to one child alone: she comes once both of them eat, whoever was first.
      id: "both-eat-the-house",
      area: { x: [by(OUT.x, 0).x, SEAM.farBank], z: ACROSS },
      active: (ctx) => ctx.solved("over-the-lake") && (ctx.world.facts.bites as number) > 0 && boyIsHere(ctx),
      act: () => ({
        stage: "she-asks-them-in",
        objects: { "boys-hole": { state: "torn" }, "house-door": { state: "open" } },
        companions: { boy: { doing: "following" }, "old-woman": PICKS },
        solve: "walls-torn",
        checkpoint: "by-the-house",
      }),
    },
    {
      // Both are out with the gold, and it is night. The door falls shut once they are so far from it that neither can be back in its swing before it has. The ducks sleep in the reeds on this side.
      id: "both-outside",
      area: { x: [by(OUT.x + 0.5, 0).x, SEAM.farBank], z: ACROSS },
      active: (ctx) => ctx.solved("gold-found") && farFromTheDoor(ctx.at, 3.4) && farFromTheDoor(ctx.companion("boy"), 2.3),
      act: () => ({ objects: { "house-door": { state: "shut" } }, solve: "out-of-the-house", checkpoint: "out-in-the-night" }),
    },
  ],
  moments: [
    {
      // She goes clear of the door at once, mostly to her own bite, and he comes up to his.
      id: "room-at-the-wall",
      beats: [{ seconds: 0.4, waits: 3, walk: { boy: BOY_EATS }, elli: { face: HOLES.boy, leaves: BEFORE_THE_DOOR } }],
    },
    {
      // She asks why they tear at her walls, and has them in to eat. She puts a finger to the keyhole in the open
      // door, for a finger once they have eaten, and goes off to her berries.
      id: "she-asks-them-in",
      beats: [
        // They go on eating, until she stands there.
        { seconds: 0.9, objects: { "boys-hole": { state: "torn" } }, ...AT_HIS_PLACE, elli: { face: HOLES.elli } },
        // It is heard at the door. Elli backs out of its way before it opens, wherever she stands.
        { seconds: 0.8, waits: 2.4, ...AT_HIS_PLACE, away: AT_THE_DOOR, elli: { face: by(OUT.x, DOOR.middle, 1.3), leaves: BEFORE_THE_DOOR } },
        { seconds: 0.4, objects: { "house-door": { state: "open" } }, enter: { "old-woman": INSIDE_THE_DOOR }, does: { boy: "stand" }, face: { "old-woman": DOORSTEP, boy: DOORSTEP } },
        // Out after it, and not into it.
        { seconds: 1.4, waits: 0.8, walk: { "old-woman": DOORSTEP }, face: { boy: DOORSTEP } },
        // The telling speaks three times here, one after another, so each of the first two gets 4 seconds and more to be read.
        { seconds: 4.5, quote: "my-walls", face: { "old-woman": HOLES.elli, boy: DOORSTEP }, elli: { face: { ...DOORSTEP, y: 1.3 } } },
        // She beckons, turns to the open door, and goes to the keyhole in it.
        { seconds: 2.5, quote: "come-in", does: { "old-woman": "beckon" }, face: { "old-woman": HOLES.elli } },
        { seconds: 0.8, face: { "old-woman": INSIDE_THE_DOOR }, elli: { face: { ...INSIDE_THE_DOOR, y: 0.9 } } },
        { seconds: 1.2, waits: 0.5, walk: { "old-woman": AT_THE_OPEN_KEYHOLE }, face: { "old-woman": OPEN_KEYHOLE }, elli: { face: OPEN_KEYHOLE } },
        // Her finger goes to it as soon as she is there, and stays until the words about it can be read.
        { seconds: 3, quote: "a-finger", does: { "old-woman": "point" }, face: { "old-woman": OPEN_KEYHOLE }, elli: { face: OPEN_KEYHOLE } },
        { seconds: 0.8, away: null, walk: { "old-woman": AT_HER_BERRIES }, elli: { face: { ...INSIDE_THE_DOOR, y: 0.9 } } },
      ],
    },
  ],
  encounters: [{ id: "walls-torn", area: { x: [by(OUT.x, 0).x, by(OUT.x + 9, 0).x], z: ACROSS } }],
  checkpoints: [
    { id: "by-the-house", location: PLACE, at: by(OUT.x + 1.6, 1.4), yaw: 270 },
    { id: "out-in-the-night", location: PLACE, at: by(OUT.x + 1.8, 1.6) },
  ],
};

/** The ducks have crossed the bank's side by the time anybody is indoors, and are asleep in the reeds. */
export const DUCKS_ASLEEP = flockAt("far", REEDS.far, "asleep", 180);
