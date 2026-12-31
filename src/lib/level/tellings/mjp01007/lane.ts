// The lane between the two houses, seen from the side, with the long ice across it and the ash behind it.
// Two travellers have a fire between its roots. They fill the poor brother's shirt, and later the rich
// one's in just the same way. That time the two windows behind him go dark as his shirt lights up, and
// both are in one steady picture from before he asks until he turns for home.

import { bound, flat, placeMade, type ArrivalDef, type AwayDef, type LightSourceDef, type MomentDef, type ObjectDef, type Scene } from "@vanahalv/level";
import { BY_THE_FIRE, KEEPS_THE_FIRE, waitsAt } from "./cast";
import { ASH, BEFORE_THEM, FIRE, LONG_ICE, near, SEAM } from "./way";
import { BEFORE_THE_RAIL } from "./yard";
import { RICH_IDS, windowsAre } from "./houses";
import { BEFORE_HIS_DOOR } from "./rich";

const PLACE = "lane";
const { tall: TALL, bent: BENT, asks: ASKS } = BY_THE_FIRE;
/** The fire as somebody looks at it. */
const THE_FIRE = { x: FIRE.x, z: FIRE.z, y: 0.3 } as const;
const KEEPING = { tall: KEEPS_THE_FIRE.tall.does, bent: KEEPS_THE_FIRE.bent.does } as const;
const KEPT = { tall: THE_FIRE, bent: THE_FIRE } as const;
/** Where she stands on the lane to hold out her hem, and where she turns with it: her side to us and a little of her front, so that the cloth between her hands is seen. */
const HOLDS_IT_OUT = { x: ASKS.x - 0.75, z: 0 } as const;
const BEFORE_HER = { x: HOLDS_IT_OUT.x + 1.2, z: 0.45, y: 0.6 } as const;
const HER_HEM = { x: HOLDS_IT_OUT.x + 0.2, z: 0 } as const;
/** On the lane, level with the fire: from here on either side she is with them. */
const BY_THEM = { x: [FIRE.x - 2.7, FIRE.x + 2.9], z: [-1.4, 1.4] } as const;
/** The shirt and both windows, at once: also on a phone held upright, where 4.6 m of the lane show, and 8.5 m of the house behind it. */
const SHIRT_AND_WINDOWS: AwayDef = { location: PLACE, at: { x: -25.7, z: 0, y: 1.35 }, distance: 1.25 };
const NEARER: AwayDef = { location: PLACE, at: { x: FIRE.x - 0.1, z: 0, y: 0.95 }, distance: 0.45 };

/** The coals in a brother's shirt. Elli never carries them. */
const coalsOf = (id: string): ObjectDef => {
  const { carry: _, hands: __, ...rest } = placeMade("coals-in-shirt", { id, name: "shirt", location: PLACE, at: { ...ASKS, y: 0.8 }, yaw: 90, state: "worn", hiddenIn: ["worn", "spilt"], solidIn: [] }).object;
  return rest;
};
const shirtLight = (object: string): LightSourceDef => ({ id: `${object}-light`, object, colour: "#ff7a30", strength: 8, reach: 4.8, states: { empty: 0, spilt: 0, worn: 0, tipped: 0 } });

const moments: MomentDef[] = [
  {
    // He comes up to them and asks for one ember. The tall one lifts a whole shovelful, and he snatches his shirt away.
    id: "asks",
    beats: [
      { seconds: 1, waits: 3, walk: { poor: ASKS }, does: KEEPING, face: KEPT, elli: { face: THE_FIRE }, away: NEARER },
      { seconds: 5.8, quote: "angels", does: KEEPING, face: { ...KEPT, poor: TALL, tall: ASKS } },
      { seconds: 3.4, quote: "one-ember", does: { poor: "one-finger", tall: "scoop" }, face: { poor: TALL, tall: THE_FIRE, bent: ASKS } },
      // The shovel sinks to the fire again, so that the other one is seen as he shows how to hold the hem.
      { seconds: 0.8, does: { poor: "one-finger", tall: "hold-shovel" }, face: { poor: TALL, tall: ASKS, bent: ASKS } },
      { seconds: 2.6, does: { poor: "spare-shirt", tall: "hold-shovel", bent: "hold-corners" }, face: { poor: TALL, tall: ASKS, bent: ASKS } },
    ],
  },
  {
    // Elli holds hers out, half turned to us. He looks from her to the shovel, and gathers up his own.
    id: "the-gift",
    beats: [
      // She steps out from before him first.
      { seconds: 0.1, waits: 2, elli: { leaves: { x: [ASKS.x - 0.5, FIRE.x + 1.4], z: [-1.4, 1.4] } }, does: { tall: "hold-shovel" }, away: NEARER },
      { seconds: 1, face: { poor: HER_HEM, tall: ASKS }, does: { tall: "hold-shovel" }, elli: { does: "hem", face: BEFORE_HER }, away: NEARER },
      { seconds: 1.6, does: { poor: "gather-shirt", tall: "raise-shovel" }, face: { poor: TALL, tall: ASKS } },
      { seconds: 2.3, does: { tall: "tip-shovel" }, objects: { shirt: { state: "empty" } }, face: { poor: TALL, tall: ASKS } },
      { seconds: 2.1, does: { tall: "tip-shovel" }, objects: { shirt: { state: "full" } }, elli: { does: null }, face: { poor: TALL, tall: ASKS } },
      { seconds: 2.8, does: { poor: "arms-length", tall: "shovel-rest" }, face: { poor: TALL, tall: ASKS } },
      { seconds: 1.2, away: null, face: { poor: { x: 0, z: 0 } } },
    ],
  },
  {
    // The same once more. The camera is there before he steps up, and doesn't move again.
    id: "his-turn",
    beats: [
      { seconds: 3.4, waits: 3, walk: { rich: ASKS }, away: SHIRT_AND_WINDOWS, does: { tall: "scoop" }, face: { tall: THE_FIRE, rich: TALL } },
      { seconds: 4, quote: "me-too", does: { rich: "gather-shirt", tall: "scoop" }, face: { rich: TALL, tall: ASKS } },
      { seconds: 2.3, does: { tall: "tip-shovel" }, objects: { "his-shirt": { state: "empty" } }, face: { rich: TALL, tall: ASKS } },
      // As they fall into his shirt the windows go out.
      { seconds: 2.4, does: { tall: "tip-shovel" }, objects: { "his-shirt": { state: "full" }, ...windowsAre("dark") }, face: { rich: TALL, tall: ASKS } },
      { seconds: 2.8, does: { rich: "arms-length", tall: "bank-fire" }, objects: { "ash-fire": { state: "banked" } }, face: { rich: TALL, tall: THE_FIRE } },
      { seconds: 1.4, does: { tall: "bank-fire" }, face: { rich: { x: BEFORE_HIS_DOOR.x, z: 0 }, tall: THE_FIRE } },
    ],
  },
];

const arrivals: ArrivalDef[] = [
  {
    id: "by-the-ash",
    area: BY_THEM,
    active: (ctx) => ctx.solved("refused") && !ctx.solved("asked") && near(ctx, "poor", { x: ctx.at!.x, z: 0 }, 3),
    act: () => ({ stage: "asks", companions: { poor: waitsAt(ASKS, { does: "spare-shirt" }), bent: waitsAt(BENT, { does: "hold-corners" }), tall: waitsAt(TALL, { does: "hold-shovel" }) }, solve: "asked", checkpoint: "by-the-fire" }),
  },
  {
    id: "he-steps-up",
    // The camera goes to them, so she may stand further off.
    area: { x: [FIRE.x - 3.4, FIRE.x + 5], z: BY_THEM.z },
    active: (ctx) => ctx.solved("rail-for-him") && !ctx.solved("second-gift") && near(ctx, "rich", BEFORE_THEM, 1.6),
    act: () => ({
      stage: "his-turn",
      // There he stands his ground, or he would make room for her right before the latch.
      companions: { rich: waitsAt(BEFORE_HIS_DOOR, { does: "stand" }), tall: waitsAt(TALL, KEEPS_THE_FIRE.tall), bent: waitsAt(BENT, KEEPS_THE_FIRE.bent) },
      objects: { "his-shirt": { state: "full" }, ...windowsAre("dark"), "ash-fire": { state: "banked" } },
      solve: "second-gift",
      checkpoint: "by-the-fire-again",
    }),
  },
];

export const laneScene: Scene = {
  text: {
    lane: ["The lane", "Tee"],
    ash: ["the old ash", "vana saar"],
    "ash-fire": ["the fire", "lõke"],
    shirt: ["the coals in his shirt", "söed särgis"],
    "hold-out-hem": ["Hold out your hem", "Hoia särgisaba välja"],
  },
  locations: [{ id: PLACE, name: "lane", kind: "exterior", view: "side", lane: 0, area: { x: [SEAM.richYard, SEAM.poorYard], z: [-3, 3] } }],
  sources: [
    { id: "fire-light", object: "ash-fire", at: { x: FIRE.x, z: FIRE.z + 0.2, y: 0.5 }, colour: "#ff8a3c", strength: 6, reach: 5.5, states: { out: 0, banked: 0.08, scooped: 0.85 } },
    shirtLight("shirt"),
    shirtLight("his-shirt"),
  ],
  shapes: [
    flat("lane-ground", [SEAM.richYard, SEAM.poorYard], [-3, 3]),
    { ...flat("long-ice", LONG_ICE.x, LONG_ICE.z, 0.015, 0.03), ice: { mirrors: [...RICH_IDS.fires, "his-shirt-light", "fire-light"] } },
    bound("lane-north", [SEAM.richYard, SEAM.poorYard], [-3.2, -3]),
    bound("lane-south", [SEAM.richYard, SEAM.poorYard], [3, 3.2]),
  ],
  objects: [
    placeMade("ash-by-the-lane-snow", { id: "ash", name: "ash", location: PLACE, at: ASH }).object,
    placeMade("traveller-fire", { id: "ash-fire", name: "ash-fire", location: PLACE, at: FIRE, state: "out" }).object,
    // What each brother has in the front of his shirt.
    coalsOf("shirt"),
    coalsOf("his-shirt"),
  ],
  encounters: [
    { id: "asked", area: BY_THEM },
    { id: "gift", area: BY_THEM },
    { id: "second-gift", area: BY_THEM },
  ],
  interactions: [
    {
      id: "hold-out-the-hem",
      target: { place: { location: PLACE, ...BEFORE_HER } },
      stands: HOLDS_IT_OUT,
      prompt: "hold-out-hem",
      reach: 3.2,
      gesture: "hem",
      offered: (ctx) => ctx.solved("asked") && !ctx.solved("gift"),
      act: () => ({ stage: "the-gift", companions: { poor: waitsAt(BEFORE_THE_RAIL), bent: waitsAt(BENT, KEEPS_THE_FIRE.bent), tall: waitsAt(TALL, KEEPS_THE_FIRE.tall) }, objects: { shirt: { state: "full" } }, solve: "gift", checkpoint: "by-the-fire" }),
    },
  ],
  arrivals,
  moments,
  checkpoints: [
    { id: "by-the-fire", location: PLACE, at: { x: FIRE.x + 0.4, z: 0 }, yaw: 270 },
    { id: "by-the-fire-again", location: PLACE, at: { x: FIRE.x + 1.9, z: 0 }, yaw: 270 },
  ],
};
