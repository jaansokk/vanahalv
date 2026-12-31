// What helps a player who doesn't see what to do, step by step. Each step has something lasting in the
// scenery from the start, as the lit windows at the end of the lane, the fire by the forest, the stump by
// the high fork, or a bowl set out within reach. If nothing comes of that for a while, something small
// stirs at the place: snow sifts off it, or sparks drift there. Over the snow a hare goes ahead, which
// fits through the gap by the fence just as Elli does. The choice at the end has two places, his stool and
// the rail, and neither is pushed: what stirs at the one goes on towards the other.

import type { GuideDef, GuidanceStepDef, LevelContext, Scene, Spot, StirDef } from "@vanahalv/level";
import { COALS, FLOOR, HEARTH, ROOM, SHELF, SHUTTER, STOOL_OUT, TABLE } from "./room";
import type { Whereabouts } from "./feast";
import { ASH, by, FENCE, FIELD, FIRE, GAP, HE_WAITS, POOR_DOOR, RAIL, RICH_DOOR, SPRUCE, STEP, STUMP, WAY_IN } from "./way";

const ASHES = "#b9b2a8";
const snow = (location: string, at: Spot): StirDef => ({ location, at, of: "snow" });
const sparks = (location: string, at: Spot, ...drift: Spot[]): StirDef => ({ location, at, of: "sparks", ...(drift.length ? { drift } : {}) });

const carries = (ctx: LevelContext, ...ids: string[]) => ids.some((id) => ctx.world.carrying === id);
/** Where she is once the bowls are laid, as the feast notes it: a step isn't asked where she stands (`ctx.at` is null). */
const is = (ctx: LevelContext, where: Whereabouts) => ctx.world.facts.where === where;
/** Before she has chosen: his stool, or the rail. */
const chooses = (ctx: LevelContext) => ctx.world.facts.chosen === null;
const place = (location: string, { x, z, y }: Spot) => ({ place: { location, x, z, ...(y === undefined ? {} : { y }) } });

const hare = (id: string, way: Pick<GuideDef, "path" | "stops" | "leave">): GuideDef => ({ id, asset: "library:animal_hare", height: 0.45, speed: 2.6, enters: true, ...way });
const BEHIND_THE_ASH: Spot = { x: ASH.x + 0.1, z: ASH.z - 1.05 };
const BEHIND_THE_SPRUCE: Spot = { x: SPRUCE.x - 1.2, z: SPRUCE.z - 1.6 };
/** Round the corner of the rich house, by its lit gable. */
const BY_THE_GABLE: Spot = { x: -22.3, z: -11 };
const guides: GuideDef[] = [
  // Down the lane and into the yard as far as the porch, and in behind it.
  hare("hare-to-the-windows", {
    path: [BEHIND_THE_ASH, { x: -22.6, z: 1.5 }, { x: -25, z: 1.7 }, { x: -31.6, z: 1.6 }, { x: -34.6, z: -2.4 }, { x: -35.2, z: -8.7 }],
    stops: [2, 4],
    leave: [{ x: RICH_DOOR.x - 2.3, z: RICH_DOOR.z + 1.5 }, { x: RICH_DOOR.x - 1.95, z: RICH_DOOR.z + 0.5 }],
  }),
  // Up to the porch, and back past the lit windows and round the corner of the house, to go behind the spruce by the fire.
  hare("hare-to-the-fire", {
    path: [{ x: SPRUCE.x + 0.6, z: SPRUCE.z + 3.2 }, BY_THE_GABLE, { x: RICH_DOOR.x + 1.2, z: RICH_DOOR.z + 3 }, BY_THE_GABLE, { x: SPRUCE.x + 0.2, z: SPRUCE.z + 2.6 }],
    stops: [2, 3],
    leave: [{ x: SPRUCE.x - 1.5, z: SPRUCE.z + 0.6 }, BEHIND_THE_SPRUCE],
  }),
  // From behind the spruce home along the fence, in at the gap and as far as the stump, and then home behind the house.
  hare("hare-through-the-gap", {
    path: [BEHIND_THE_SPRUCE, { x: SPRUCE.x - 0.7, z: SPRUCE.z + 2.4 }, { x: WAY_IN + 0.4, z: -13.6 }, { x: WAY_IN + 0.9, z: -3.4 }, { x: FENCE - 0.9, z: GAP.middle }, { x: FENCE + 0.45, z: GAP.middle + 0.35 }, { x: STUMP.x + 0.6, z: STUMP.z + 1 }],
    stops: [2, 4],
    leave: [{ x: -8, z: -1.4 }, { x: -5.7, z: -5.4 }, { x: -5.2, z: -8.2 }],
  }),
];

const steps: GuidanceStepDef[] = [
  { id: "read-the-book", objective: "woken", target: { object: "book" }, clue: ["book"], stir: snow(ROOM, by(TABLE.left + 0.6, TABLE.z, FLOOR + TABLE.high)), guides: [] },
  { id: "go-out", objective: "door-open", target: { object: "poor-door" }, clue: ["poor-door"], stir: snow(ROOM, by(-2.1, 0.95, FLOOR)), guides: [] },
  { id: "raise-the-rail", objective: "rail-up", target: place("poor-yard", { x: FENCE, z: RAIL.fork, y: 0.7 }), clue: ["rail", "stump"], stir: snow("poor-yard", { x: FENCE, z: RAIL.fork, y: 0.9 }), guides: [] },
  { id: "ask-his-brother", objective: "refused", target: place("rich-yard", { x: RICH_DOOR.x - 0.1, z: RICH_DOOR.z + 0.15, y: RICH_DOOR.floor + 0.8 }), clue: ["windows"], stir: snow("rich-yard", { x: RICH_DOOR.x + 0.9, z: RICH_DOOR.z + 2.2 }), guides: ["hare-to-the-windows"] },
  { id: "see-the-fire", objective: "asked", target: place(FIELD.id, { x: FIRE.x, z: FIRE.z + 1.4 }), clue: ["travellers-fire"], stir: sparks(FIELD.id, { x: FIRE.x, z: FIRE.z + 0.5, y: 0.4 }), guides: ["hare-to-the-fire"] },
  { id: "show-the-fold", objective: "gift", target: place(FIELD.id, { x: FIRE.x - 0.2, z: FIRE.z + 1.45, y: 0.6 }), clue: ["travellers-fire"], stir: sparks(FIELD.id, { x: FIRE.x - 0.2, z: FIRE.z + 1, y: 0.5 }), guides: [] },
  { id: "go-in-first", objective: "rail-home", target: place("poor-yard", { x: STUMP.x, z: STUMP.z }), clue: ["stump", "rail"], stir: snow("poor-yard", { x: STUMP.x, z: STUMP.z, y: STUMP.high }), guides: ["hare-through-the-gap"] },
  { id: "bring-it-home", objective: "coals-down", target: place("poor-yard", { x: STEP.x, z: STEP.z }), clue: ["poor-door"], stir: snow("poor-yard", { x: STEP.x, z: STEP.z + 0.6 }), guides: [] },
  { id: "try-the-stick-again", objective: "fire-lit", target: place(ROOM, by(HEARTH.x + 0.08, HEARTH.z + 0.66, FLOOR + 0.3)), clue: ["hearth"], stir: { ...snow(ROOM, by(HEARTH.x, HEARTH.z + 0.6, FLOOR + 0.3)), colour: ASHES }, guides: [] },
  // The draught takes sparks from the grate to the shutter.
  { id: "shut-the-draught-out", objective: "new-house", target: place(ROOM, by(SHUTTER.x + 0.25, SHUTTER.z, SHUTTER.y - 0.1)), clue: ["shutter"], stir: sparks(ROOM, by(HEARTH.x, HEARTH.z + 0.6, FLOOR + 0.5), by(-3.9, -1.2, FLOOR + 0.9), by(SHUTTER.x + 0.35, SHUTTER.z, SHUTTER.y)), guides: [] },
  // She can't put a bowl down out there, and it is the warmth of the room that it goes back to.
  ...(["first-bowl", "enough"] as const).map((objective): GuidanceStepDef => ({ id: `back-in-with-it-${objective}`, objective, when: (ctx) => is(ctx, "yard") || is(ctx, "rail"), target: place("poor-yard", { x: STEP.x, z: STEP.z }), clue: ["poor-door", "coals"], stir: sparks("poor-yard", { x: STEP.x - 2.6, z: STEP.z + 1.2, y: 0.8 }, { x: STEP.x - 0.6, z: STEP.z + 0.4, y: 1 }, { x: POOR_DOOR.x, z: POOR_DOOR.z + 0.5, y: FLOOR + 0.9 }), guides: [] })),
  { id: "bring-the-bowl", objective: "first-bowl", when: (ctx) => carries(ctx, "bowl"), target: place(ROOM, by(COALS.x, COALS.z, FLOOR + 0.05)), clue: ["coals"], stir: sparks(ROOM, by(COALS.x, COALS.z, FLOOR)), guides: [] },
  { id: "take-the-bowl", objective: "first-bowl", target: { object: "bowl" }, clue: ["bowl", "coals"], stir: sparks(ROOM, by(COALS.x, COALS.z, FLOOR + 0.1), by(-2.2, -0.7, FLOOR + 0.7), by(TABLE.left + 0.18, TABLE.z, FLOOR + 0.75)), guides: [] },
  { id: "bring-the-others", objective: "enough", when: (ctx) => carries(ctx, "bowl", "top-bowl", "nest"), target: place(ROOM, by(COALS.x, COALS.z, FLOOR + 0.05)), clue: ["coals"], stir: sparks(ROOM, by(COALS.x, COALS.z, FLOOR)), guides: [] },
  { id: "take-the-others", objective: "enough", target: place(ROOM, by(SHELF.x, SHELF.z, FLOOR + 0.5)), clue: ["nest", "top-bowl", "coals"], stir: sparks(ROOM, by(COALS.x, COALS.z, FLOOR + 0.1), by(1, -0.1, FLOOR + 1), by(SHELF.x - 0.3, SHELF.z + 0.4, FLOOR + 0.8)), guides: [] },
  // The warmth of the room draws out at the open door, where he has gone ahead of her. The door itself can't be the target, since it offers nothing once it stands open.
  { id: "go-out-to-them", objective: "guests-in", when: (ctx) => is(ctx, "in"), target: place(ROOM, { x: POOR_DOOR.x, z: POOR_DOOR.z - 0.2, y: FLOOR }), clue: ["poor-door"], stir: sparks(ROOM, by(-1.9, 0, FLOOR + 0.5), { x: POOR_DOOR.x, z: POOR_DOOR.z - 0.1, y: FLOOR + 0.8 }, { x: STEP.x - 0.2, z: STEP.z + 0.2, y: 1 }), guides: [] },
  // They are beckoned in from the step, where the host waits. Whoever has gone up to them first is led back there, and lifting the rail for them settles nothing.
  { id: "back-to-the-step", objective: "guests-in", when: (ctx) => is(ctx, "rail"), target: place("poor-yard", { x: POOR_DOOR.x + 0.3, z: STEP.z + 0.3 }), clue: ["poor-door"], stir: sparks("poor-yard", { x: FENCE + 1.4, z: 0.4, y: 0.8 }, { x: FENCE + 3.4, z: 0, y: 1 }, { x: FENCE + 5.8, z: -0.5, y: 0.9 }), guides: [] },
  { id: "call-them-in", objective: "guests-in", target: place("poor-yard", { x: POOR_DOOR.x + 0.3, z: STEP.z + 0.3 }), clue: ["poor-door"], stir: sparks("poor-yard", { x: POOR_DOOR.x, z: POOR_DOOR.z + 0.5, y: FLOOR + 0.9 }, { x: STEP.x - 0.6, z: STEP.z + 0.4, y: 1 }), guides: [] },
  { id: "go-up-to-him", objective: "confided", target: place("poor-yard", HE_WAITS), clue: ["poor-door"], stir: snow("poor-yard", { x: HE_WAITS.x + 0.6, z: HE_WAITS.z + 0.5 }), guides: [] },
  // The warmth of his place goes out at the door, and from the door on towards the rail.
  { id: "his-place-or-the-rail", objective: "rail-for-him", when: (ctx) => chooses(ctx) && is(ctx, "in"), target: place(ROOM, { x: STOOL_OUT.x, z: STOOL_OUT.z, y: FLOOR + 0.5 }), clue: ["guest-stool", "at-guest"], stir: sparks(ROOM, by(TABLE.left + 0.2, TABLE.z + 0.2, FLOOR + 0.8), by(-1.9, -0.2, FLOOR + 1.1), { x: POOR_DOOR.x, z: POOR_DOOR.z - 0.2, y: FLOOR + 1 }), guides: [] },
  { id: "the-rail-or-his-place", objective: "rail-for-him", when: (ctx) => chooses(ctx) && is(ctx, "rail"), target: place("poor-yard", { x: FENCE, z: RAIL.fork, y: 0.7 }), clue: ["rail", "stump"], stir: snow("poor-yard", { x: FENCE, z: RAIL.fork, y: 0.9 }), guides: [] },
  { id: "in-at-the-door-or-out", objective: "rail-for-him", when: chooses, target: place("poor-yard", { x: STEP.x, z: STEP.z }), clue: ["poor-door", "rail"], stir: sparks("poor-yard", { x: POOR_DOOR.x, z: POOR_DOOR.z + 0.5, y: FLOOR + 0.9 }, { x: STEP.x - 0.6, z: STEP.z + 0.4, y: 1 }, { x: STEP.x - 3.4, z: STEP.z + 1.4, y: 0.9 }), guides: [] },
  // Once she has made her choice, the fire shows him and her the way.
  { id: "his-turn-at-the-fire", objective: "second-gift", when: (ctx) => ctx.solved("rail-for-him"), target: place(FIELD.id, { x: FIRE.x, z: FIRE.z + 1.4 }), clue: ["travellers-fire", "windows"], stir: sparks(FIELD.id, { x: FIRE.x, z: FIRE.z + 0.5, y: 0.4 }), guides: [] },
];

/** Sooner than the game's own 15 seconds: the rooms are small, and whoever has looked round one has soon seen all there is. */
export const TIMING = { stir: 10 } as const;
export const hintsScene: Scene = { text: {}, guidance: { guides, steps } };
