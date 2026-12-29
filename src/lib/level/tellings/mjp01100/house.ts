// The pale house, from outside. The boy breaks a piece off its wall, and once Elli breaks one off
// beside his, an old woman comes out, has them in to eat, and goes off to pick berries before the door.
// What is seen of its door from outside while the children are in it is in ./room.ts.
//
// It is the catalogue's house of white bread, with its front to +x, so that its door is seen as they
// come, and from inside the low door is. Its front, the end towards the camera and the roof over the
// room go while Elli is in it, all but a foot, and the part over the gold room only once she is in that.

import { placeBuilding, placeMade, type AwayDef, type CompanionChange, type LevelContext, type Scene } from "@vanahalv/level";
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
/** Where the boy stands inside, to put something through it. */
export const BEHIND_THE_KEYHOLE = by(IN.x - 0.4, LOCK);
/** The doorstep, inside and out. */
export const INSIDE_THE_DOOR = by(IN.x - 0.5, DOOR.middle);
export const DOORSTEP = by(OUT.x + 0.7, DOOR.middle);
/** Beside the open door, where she shows them the keyhole. */
const AT_THE_OPEN_KEYHOLE = by(OUT.x + 0.7, OPEN_LOCK - 0.4);
/** Where the boy tears at the wall, and where Elli does, beside him: the house has its two bites there. */
const HOLES = { boy: by(OUT.x + 0.15, 0.54, 0.97), elli: by(OUT.x + 0.15, -0.08, 0.67) } as const;
const BOY_EATS = by(OUT.x + 0.5, 0.5);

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
/** He breaks pieces off it, one after another. */
const EATS: CompanionChange = { doing: "waiting", place: { location: PLACE, ...BOY_EATS }, stays: { does: "eat", yaw: 270 } };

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
      // Nobody opens to one child alone: she comes once both of them eat, whoever was first.
      id: "both-eat-the-house",
      area: { x: [by(OUT.x, 0).x, SEAM.farBank], z: ACROSS },
      active: (ctx) => ctx.solved("over-the-lake") && (ctx.world.facts.bites as number) > 0 && boyIsHere(ctx),
      act: () => ({
        stage: "she-asks-them-in",
        objects: { "boys-hole": { state: "torn" }, "house-door": { state: "open" } },
        companions: { boy: { doing: "following" }, "old-woman": { doing: "waiting", place: { location: PLACE, ...AT_HER_BERRIES } } },
        solve: "walls-torn",
        checkpoint: "by-the-house",
      }),
    },
    {
      // Both are out with the gold, and it is night. The ducks sleep in the reeds on this side.
      id: "both-outside",
      area: { x: [by(OUT.x + 0.5, 0).x, SEAM.farBank], z: ACROSS },
      active: (ctx) => ctx.solved("gold-found") && (ctx.companion("boy")?.x ?? -99) > by(OUT.x, 0).x,
      act: () => ({ objects: { "house-door": { state: "shut" } }, solve: "out-of-the-house", checkpoint: "out-in-the-night" }),
    },
  ],
  moments: [
    {
      // She asks why they tear at her walls, and has them in to eat. She shows them the keyhole in the open
      // door, for a finger once they have eaten, and goes off to her berries.
      id: "she-asks-them-in",
      beats: [
        // They go on eating, until she stands there.
        { seconds: 1.8, objects: { "boys-hole": { state: "torn" } }, does: { boy: "eat" }, face: { boy: HOLES.boy }, elli: { face: HOLES.elli } },
        { seconds: 1.4, waits: 2, objects: { "house-door": { state: "open" } }, enter: { "old-woman": INSIDE_THE_DOOR }, walk: { "old-woman": DOORSTEP }, away: AT_THE_DOOR, elli: { face: by(OUT.x, DOOR.middle, 1.3) } },
        { seconds: 2.1, quote: "my-walls", does: { boy: "stand" }, face: { "old-woman": HOLES.elli, boy: DOORSTEP }, elli: { face: { ...DOORSTEP, y: 1.3 } } },
        { seconds: 2.4, quote: "come-in", face: { "old-woman": INSIDE_THE_DOOR }, elli: { face: { ...INSIDE_THE_DOOR, y: 0.9 } } },
        { seconds: 2.8, quote: "a-finger", walk: { "old-woman": AT_THE_OPEN_KEYHOLE }, face: { "old-woman": OPEN_KEYHOLE }, elli: { face: OPEN_KEYHOLE } },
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
