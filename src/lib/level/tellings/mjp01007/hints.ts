// What helps a player who doesn't see what to do, step by step. Each step has something lasting in the
// scenery from the start, as the lit windows at the end of the lane, the fire under the ash, the stump by
// the high fork, or a bowl set out within reach. If nothing comes of that for a while, something small
// stirs at the place: snow sifts off it, or sparks drift there. Over the snow a hare goes ahead, which
// fits through the gap by the fence just as Elli does. The choice at the end gets no hint.

import type { GuideDef, GuidanceStepDef, LevelContext, Scene, Spot, StirDef } from "@vanahalv/level";
import { HE_WAITS } from "./feast";
import { COALS, FLOOR, HEARTH, ROOM, SHELF, SHUTTER, TABLE } from "./room";
import { by, FENCE, FIRE, GAP, POOR_DOOR, RAIL, RICH_DOOR, SEAM, STEP, STUMP } from "./way";

const SNOW = "#e9eff7";
const SPARKS = "#ff9b45";
const ASHES = "#b9b2a8";
const snow = (location: string, at: Spot): StirDef => ({ location, at, colour: SNOW });
const sparks = (location: string, at: Spot, ...drift: Spot[]): StirDef => ({ location, at, colour: SPARKS, ...(drift.length ? { drift } : {}) });

const carries = (ctx: LevelContext, ...ids: string[]) => ids.some((id) => ctx.world.carrying === id);
const inside = (ctx: LevelContext) => ctx.at?.location === ROOM;
const place = (location: string, { x, z, y }: Spot) => ({ place: { location, x, z, ...(y === undefined ? {} : { y }) } });

const hare = (id: string, way: Omit<GuideDef, "id" | "asset" | "height" | "speed">): GuideDef => ({ id, asset: "library:animal_hare", height: 0.45, speed: 2.6, ...way });
const guides: GuideDef[] = [
  // Down the lane to where the light from the windows falls, and off past the house.
  hare("hare-to-the-windows", { path: [{ x: -21, z: 1.6 }, { x: -25, z: 1.7 }, { x: -31.6, z: 1.4 }, { x: -34.6, z: -2.4 }, { x: -35, z: -7.6 }], stops: [1, 3], leave: [{ x: -38, z: -9 }, { x: -45, z: -6 }] }),
  // Back towards home, in at the gap and as far as the stump.
  hare("hare-through-the-gap", { path: [{ x: SEAM.poorYard + 0.8, z: 1.9 }, { x: FENCE - 0.9, z: GAP.middle }, { x: FENCE + 0.45, z: GAP.middle + 0.35 }, { x: STUMP.x + 0.6, z: STUMP.z + 1 }], stops: [1], leave: [{ x: -8, z: 4.5 }, { x: 2, z: 8 }] }),
];

const steps: GuidanceStepDef[] = [
  { id: "read-the-book", objective: "woken", target: { object: "book" }, clue: ["book"], stir: snow(ROOM, by(TABLE.left + 0.6, TABLE.z, FLOOR + TABLE.high)), guides: [] },
  { id: "go-out", objective: "door-open", target: { object: "poor-door" }, clue: ["poor-door"], stir: snow(ROOM, by(-2.1, 0.95, FLOOR)), guides: [] },
  { id: "lift-it-together", objective: "rail-up", target: place("poor-yard", { x: FENCE, z: RAIL.fork, y: 0.7 }), clue: ["rail", "stump"], stir: snow("poor-yard", { x: FENCE, z: RAIL.fork, y: 0.9 }), guides: [] },
  { id: "ask-his-brother", objective: "refused", target: place("rich-yard", { x: RICH_DOOR.x - 0.1, z: RICH_DOOR.z + 0.15, y: RICH_DOOR.floor + 0.8 }), clue: ["windows"], stir: snow("rich-yard", { x: RICH_DOOR.x + 0.9, z: RICH_DOOR.z + 2.2 }), guides: ["hare-to-the-windows"] },
  { id: "see-the-fire", objective: "asked", target: place("lane", { x: FIRE.x, z: -0.6 }), clue: ["ash-fire", "ash"], stir: sparks("lane", { x: FIRE.x, z: FIRE.z + 0.5, y: 0.4 }), guides: [] },
  { id: "show-the-fold", objective: "gift", target: place("lane", { x: FIRE.x - 0.2, z: -0.45, y: 0.6 }), clue: ["ash-fire", "shovel"], stir: sparks("lane", { x: FIRE.x - 0.2, z: -0.9, y: 0.5 }), guides: [] },
  { id: "go-in-first", objective: "rail-home", target: place("poor-yard", { x: STUMP.x, z: STUMP.z }), clue: ["stump", "rail"], stir: snow("poor-yard", { x: STUMP.x, z: STUMP.z, y: STUMP.high }), guides: ["hare-through-the-gap"] },
  { id: "bring-it-home", objective: "coals-down", target: place("poor-yard", { x: STEP.x, z: STEP.z }), clue: ["poor-door"], stir: snow("poor-yard", { x: STEP.x, z: STEP.z + 0.6 }), guides: [] },
  { id: "try-the-stick-again", objective: "fire-lit", target: { object: "hearth" }, clue: ["hearth"], stir: { location: ROOM, at: by(HEARTH.x, HEARTH.z + 0.6, FLOOR + 0.3), colour: ASHES }, guides: [] },
  // The draught takes sparks from the grate to the shutter.
  { id: "shut-the-draught-out", objective: "new-house", target: place(ROOM, by(SHUTTER.x + 0.25, SHUTTER.z, SHUTTER.y - 0.1)), clue: ["shutter"], stir: sparks(ROOM, by(HEARTH.x, HEARTH.z + 0.6, FLOOR + 0.5), by(-3.9, -1.2, FLOOR + 0.9), by(SHUTTER.x + 0.35, SHUTTER.z, SHUTTER.y)), guides: [] },
  { id: "bring-the-bowl", objective: "first-bowl", when: (ctx) => carries(ctx, "bowl"), target: place(ROOM, by(COALS.x, COALS.z, FLOOR + 0.05)), clue: ["coals"], stir: sparks(ROOM, by(COALS.x, COALS.z, FLOOR)), guides: [] },
  { id: "take-the-bowl", objective: "first-bowl", target: { object: "bowl" }, clue: ["bowl", "coals"], stir: sparks(ROOM, by(COALS.x, COALS.z, FLOOR + 0.1), by(-2.2, -0.7, FLOOR + 0.7), by(TABLE.left + 0.18, TABLE.z, FLOOR + 0.75)), guides: [] },
  { id: "bring-the-others", objective: "enough", when: (ctx) => carries(ctx, "bowl", "top-bowl", "nest"), target: place(ROOM, by(COALS.x, COALS.z, FLOOR + 0.05)), clue: ["coals"], stir: sparks(ROOM, by(COALS.x, COALS.z, FLOOR)), guides: [] },
  { id: "take-the-others", objective: "enough", target: place(ROOM, by(SHELF.x, SHELF.z, FLOOR + 0.5)), clue: ["nest", "top-bowl", "coals"], stir: sparks(ROOM, by(COALS.x, COALS.z, FLOOR + 0.1), by(1, -0.1, FLOOR + 1), by(SHELF.x - 0.3, SHELF.z + 0.4, FLOOR + 0.8)), guides: [] },
  { id: "go-out-to-them", objective: "guests-in", when: inside, target: { object: "poor-door" }, clue: ["poor-door"], stir: snow(ROOM, by(-2.1, 0.95, FLOOR)), guides: [] },
  { id: "call-them-in", objective: "guests-in", target: place("poor-yard", { x: POOR_DOOR.x + 0.3, z: STEP.z + 0.3 }), clue: ["rail"], stir: snow("poor-yard", { x: FENCE, z: RAIL.fork, y: 0.9 }), guides: [] },
  { id: "go-up-to-him", objective: "confided", target: place("poor-yard", HE_WAITS), clue: ["poor-door"], stir: snow("poor-yard", { x: HE_WAITS.x + 0.6, z: HE_WAITS.z + 0.5 }), guides: [] },
  // Once she has made her choice, the fire shows him and her the way.
  { id: "his-turn-at-the-fire", objective: "second-gift", when: (ctx) => ctx.solved("rail-for-him"), target: place("lane", { x: FIRE.x, z: -0.6 }), clue: ["ash-fire", "windows"], stir: sparks("lane", { x: FIRE.x, z: FIRE.z + 0.5, y: 0.4 }), guides: [] },
];

export const hintsScene: Scene = { text: {}, guidance: { guides, steps } };
