// The field by the forest, seen from above, where two travellers have a fire beside a tall spruce. They fill
// the poor brother's shirt, and later the rich one's in just the same way. That time the windows of his
// house go dark across the snow as his shirt lights up, and all of it is in one steady picture, from before
// he asks until he turns for home.

import { bound, flat, placeMade, type ArrivalDef, type AwayDef, type BeatDef, type LevelContext, type LightSourceDef, type MomentDef, type ObjectDef, type Scene } from "@vanahalv/level";
import { BY_THE_FIRE, KEEPING, KEEPS_THE_FIRE, THE_FIRE, waitsAt } from "./cast";
import { FIRE_FLIES } from "../../../made/things/fire";
import { BEFORE_THEM, byTheFire, fromTheFire, FENCE, FIELD, FIRE, HIS_WINDOWS, near, OVER_THE_FIELD, RICH as RICH_AT, SEAM } from "./way";
import { BEFORE_THE_RAIL, EDGE as POOR_YARD } from "./yard";
import { GO_OUT, windowsAre } from "./houses";
import { BEFORE_HIS_DOOR } from "./rich";

const PLACE = FIELD.id;
/** Where the ground of the poor yard ends, which goes round the fence. */
const POOR_YARD_ENDS = POOR_YARD.north;
const { tall: TALL, bent: BENT, asks: ASKS } = BY_THE_FIRE;
/** Where she stands to hold out her hem, and where she turns with it: her side to us and a little of her front, so that the cloth between her hands is seen. */
const HOLDS_IT_OUT = byTheFire(-1.65, 1.35);
const BEFORE_HER = { ...byTheFire(-0.85, 2.35), y: 0.6 } as const;
const HER_HEM = byTheFire(-1.5, 1.5);
/** Round the fire: from here on every side she is with them. */
const BY_THEM = { x: [FIRE.x - 4, FIRE.x + 3.6], z: [FIRE.z - 1.8, FIRE.z + 5.4] } as const;
const ROUND_THE_FIRE = { x: [FIRE.x - 5, FENCE], z: [BY_THEM.z[0], FIRE.z + 5.4] } as const;
/** All of the field but its near end, where she only passes: from here the picture goes to the fire by itself. */
const IN_THE_FIELD = { x: [FIELD.west, FENCE], z: [BY_THEM.z[0], FIRE.z + 11] } as const;
/** Between the three of them, and before them as they are looked at. */
const THEIR_MIDST = { x: [FIRE.x - 0.9, FIRE.x + 1.5], z: [FIRE.z - 1.3, FIRE.z + 1.6] } as const;
/** Whether she is hidden behind the two by the fire as they are looked at. Nothing begins there: she comes out on either side of them first. */
const behindThem = ({ right, nearer }: { right: number; nearer: number }) => nearer < 0.2 && right > -1.1 && right < 1.9;
const isSeen = ({ at }: LevelContext) => at !== null && !behindThem(fromTheFire(at));
/** So near that she is in the picture with them, and not cut off by its edge. */
const isWithThem = (ctx: LevelContext) => {
  if (!isSeen(ctx)) return false;
  const { right, nearer } = fromTheFire(ctx.at!);
  // On the right the nearer she is the further out she is seen, and there the phone's buttons are.
  return right > -3.1 && right + 0.5 * nearer < 2.2 && nearer > -1.2 && nearer < 3.2;
};
/** Before the front of his shirt as he holds it up there: what flies into it comes to here, and not through him. */
const HIS_SHIRT = byTheFire(-0.45, 1.1);
/** Near enough to tell a hand from a sleeve: the three of them, with Elli beside them. */
const AND_ELLI: AwayDef = { location: PLACE, at: { ...byTheFire(-0.5, 0.5), y: 0.8 }, distance: 0.3 };

/** The coals in a brother's shirt. Elli never carries them. */
const coalsOf = (id: string): ObjectDef => {
  const { carry: _, hands: __, ...rest } = placeMade("coals-in-shirt", { id, name: "shirt", location: PLACE, at: { ...ASKS, y: 0.8 }, yaw: 129, state: "worn", hiddenIn: ["worn", "spilt"], solidIn: [] }).object;
  return rest;
};
const shirtLight = (object: string, more: Partial<LightSourceDef> = {}): LightSourceDef => ({ ...more, id: `${object}-light`, object, colour: "#ff7a30", strength: 6, reach: 4.8, states: { empty: 0, spilt: 0, worn: 0, tipped: 0 } });

/** Out of the window in the gable, the last that goes dark, round the corner of the house and into his shirt. */
const FROM_HIS_HOUSE = { x: RICH_AT.x + 10.2, z: RICH_AT.z + 0.9, y: 1.5 } as const;
const looksOver: Pick<BeatDef, "does" | "face"> = { does: { rich: "bear-shirt", tall: "tip-shovel", bent: "warm-hands" }, face: { rich: TALL, tall: ASKS, bent: HIS_WINDOWS } };
/** The dark runs through his house from window to window, and out of the last one the fire of them all flies over at once. */
const ITS_FIRE_FLIES: readonly BeatDef[] = [
  ...GO_OUT.slice(0, -1).map((state): BeatDef => ({ seconds: 0.35, ...looksOver, objects: windowsAre(state) })),
  { seconds: FIRE_FLIES, ...looksOver, objects: { ...windowsAre("dark"), "his-fire": { state: "far", at: FROM_HIS_HOUSE } }, glides: { "his-fire": { to: { ...HIS_SHIRT, y: 0.95 } } } },
  { seconds: 0.45, ...looksOver, objects: { "his-fire": { state: "gone" }, "his-shirt": { state: "full" } } },
];

const moments: MomentDef[] = [
  {
    // He comes up to them and asks for one ember. The tall one lifts a whole shovelful, and he snatches his shirt away.
    id: "asks",
    beats: [
      { seconds: 1, waits: 3, walk: { poor: ASKS }, ...KEEPING, elli: { face: THE_FIRE, leaves: THEIR_MIDST }, away: AND_ELLI },
      { seconds: 5.8, quote: "angels", does: KEEPING.does, face: { ...KEEPING.face, poor: TALL, tall: ASKS } },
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
      { seconds: 0.1, waits: 2, elli: { leaves: THEIR_MIDST }, does: { tall: "hold-shovel" }, away: AND_ELLI },
      { seconds: 1, face: { poor: HER_HEM, tall: ASKS }, does: { tall: "hold-shovel" }, elli: { does: "hem", face: BEFORE_HER }, away: AND_ELLI },
      { seconds: 1.6, does: { poor: "gather-shirt", tall: "raise-shovel" }, face: { poor: TALL, tall: ASKS } },
      { seconds: 2.3, does: { tall: "tip-shovel" }, objects: { shirt: { state: "empty" } }, face: { poor: TALL, tall: ASKS } },
      { seconds: 2.1, does: { tall: "tip-shovel" }, objects: { shirt: { state: "full" } }, elli: { does: null }, face: { poor: TALL, tall: ASKS } },
      { seconds: 2.8, does: { poor: "arms-length", tall: "shovel-rest" }, face: { poor: TALL, tall: ASKS } },
      { seconds: 1.2, away: null, face: { poor: { x: FENCE, z: 0 } } },
    ],
  },
  {
    // The same once more. The camera is there before he steps up, and doesn't move until he turns for his door. As they fall, his
    // windows go out one after the other, and their fire flies into his shirt. All but he look over to them: he has eyes only for his coals.
    id: "his-turn",
    beats: [
      { seconds: 2.2, waits: 2.6, quote: "me-too", walk: { rich: ASKS }, elli: { leaves: THEIR_MIDST }, away: OVER_THE_FIELD, does: { tall: "scoop" }, face: { tall: THE_FIRE, rich: TALL } },
      { seconds: 2.4, does: { rich: "gather-shirt", tall: "scoop" }, face: { rich: TALL, tall: ASKS } },
      { seconds: 2.2, does: { tall: "tip-shovel" }, objects: { "his-shirt": { state: "empty" } }, face: { rich: TALL, tall: ASKS, bent: HIS_WINDOWS }, elli: { face: HIS_WINDOWS } },
      ...ITS_FIRE_FLIES,
      { seconds: 2.6, does: { rich: "arms-length", tall: "bank-fire" }, objects: { "travellers-fire": { state: "banked" } }, face: { rich: TALL, tall: THE_FIRE } },
      // Off he goes, and first round to the near side of the spruce: behind it nobody would see what he carries.
      { seconds: 1.2, waits: 0.8, away: null, does: { tall: "bank-fire" }, walk: { rich: BEFORE_THEM }, face: { tall: THE_FIRE } },
    ],
  },
];

const arrivals: ArrivalDef[] = [
  {
    id: "he-asks-them",
    area: BY_THEM,
    active: (ctx) => ctx.solved("refused") && !ctx.solved("asked") && isWithThem(ctx) && near(ctx, "poor", ctx.at!, 3.5),
    act: () => ({ stage: "asks", companions: { poor: waitsAt(ASKS, { does: "spare-shirt" }), bent: waitsAt(BENT, { does: "hold-corners" }), tall: waitsAt(TALL, { does: "hold-shovel" }) }, solve: "asked", checkpoint: "by-the-fire" }),
  },
  {
    id: "he-steps-up",
    // The camera goes to them, so she may stand far off: he waits there, and nothing says that she has to come nearer.
    area: IN_THE_FIELD,
    active: (ctx) => ctx.solved("rail-for-him") && !ctx.solved("second-gift") && isSeen(ctx) && near(ctx, "rich", BEFORE_THEM, 1.6),
    act: () => ({
      stage: "his-turn",
      // There he stands his ground, or he would make room for her right before the latch.
      companions: { rich: waitsAt(BEFORE_HIS_DOOR, { does: "stand" }), tall: waitsAt(TALL, KEEPS_THE_FIRE.tall), bent: waitsAt(BENT, KEEPS_THE_FIRE.bent) },
      objects: { "his-shirt": { state: "full" }, ...windowsAre("dark"), "travellers-fire": { state: "banked" } },
      solve: "second-gift",
      checkpoint: "by-the-fire-again",
    }),
  },
];

export const fieldScene: Scene = {
  text: {
    field: ["The field by the forest", "Põld metsa ääres"],
    "travellers-fire": ["the fire", "lõke"],
    shirt: ["the coals in his shirt", "söed särgis"],
    "hold-out-hem": ["Hold out your hem", "Hoia särgisaba välja"],
  },
  locations: [
    { id: PLACE, name: "field", kind: "exterior", view: "iso", area: { x: [FIELD.west, FIELD.east], z: [FIELD.back, FIELD.front] } },
  ],
  sources: [
    { id: "fire-light", object: "travellers-fire", at: { x: FIRE.x, z: FIRE.z + 0.2, y: 0.5 }, colour: "#ff8a3c", strength: 6, reach: 7.5, states: { out: 0, banked: 0.08, scooped: 0.85 } },
    shirtLight("shirt"),
    // It comes up as his windows go out.
    shirtLight("his-shirt", { rises: 4 }),
  ],
  shapes: [
    flat("field-ground", [FIELD.west, SEAM.poorYard], [FIELD.back, FIELD.front]),
    flat("field-ground-east", [SEAM.poorYard, FIELD.east], [FIELD.back, POOR_YARD_ENDS]),
    // The forest begins there. Beside the house and beyond the fence's end it is open snow, and nothing is there.
    bound("field-back", [FIELD.west, FIELD.east], [FIELD.back - 0.2, FIELD.back]),
    bound("field-east", [FIELD.east - 0.1, FIELD.east + 0.1], [FIELD.back, POOR_YARD_ENDS]),
    bound("field-west", [-23.4, -23.2], [FIELD.back, -17]),
  ],
  objects: [
    placeMade("traveller-fire", { id: "travellers-fire", name: "travellers-fire", location: PLACE, at: FIRE, yaw: 39, state: "out", hiddenIn: ["out"] }).object,
    // The fence with the rail goes on along the field.
    ...Array.from({ length: 5 }, (_, i) => placeMade("pole-fence-snow", { id: `field-fence-${i}`, name: "fence", location: PLACE, at: { x: FENCE, z: POOR_YARD_ENDS + 0.2 - 2.5 * (i + 0.5) }, yaw: 90 }).object),
    // What each brother has in the front of his shirt.
    coalsOf("shirt"),
    coalsOf("his-shirt"),
    placeMade("flying-fire", { id: "his-fire", name: "shirt", location: PLACE, at: { ...HIS_SHIRT, y: 0.95 }, yaw: 42, state: "gone", solidIn: [] }).object,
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
      // From wherever they leave her once he has asked.
      reach: 5.2,
      gesture: "hem",
      offered: (ctx) => ctx.solved("asked") && !ctx.solved("gift"),
      act: () => ({ stage: "the-gift", companions: { poor: waitsAt(BEFORE_THE_RAIL), bent: waitsAt(BENT, KEEPS_THE_FIRE.bent), tall: waitsAt(TALL, KEEPS_THE_FIRE.tall) }, objects: { shirt: { state: "full" } }, solve: "gift", checkpoint: "by-the-fire" }),
    },
  ],
  arrivals,
  moments,
  checkpoints: [
    { id: "by-the-fire", location: PLACE, at: byTheFire(-1.2, 2.9), yaw: 200 },
    // As she comes to them with either brother, clear of where the rich one waits to step up.
    { id: "by-the-fire-again", location: PLACE, at: byTheFire(-2.6, 3), yaw: 215, reach: ROUND_THE_FIRE },
  ],
};
