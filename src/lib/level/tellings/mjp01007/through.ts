// The whole level by its rules alone, for each of its two endings: the shortest way from its start. The
// tests, the check of names and the check of the edges play these, and so can whoever wants to open the
// level at a step. `through` is the way that goes on to the rich brother's house, which has every passage.

import type { LevelModule } from "@vanahalv/level";
import { playthrough, type Passed, type Playthrough } from "../../playTesting";
import { HE_WAITS } from "./feast";
import { COALS, HEARTH, TABLE } from "./room";
import { by, FENCE, FIRE, RICH_DOOR, STEP } from "./way";

type Spot = readonly [x: number, z: number];
const spot = (x: number, z: number): Spot => [by(x, z).x, by(x, z).z];
/** Where Elli stands for what she does. */
export const STANDS = {
  byTheBook: spot(TABLE.left - 0.1, TABLE.z + 0.75),
  byTheHearth: spot(HEARTH.x - 0.2, HEARTH.z + 0.95),
  byTheDoor: spot(-2.1, 0.75),
  byTheShutter: spot(-4.1, 0.4),
  byTheBowl: spot(TABLE.left + 0.2, TABLE.z + 0.8),
  byTheCoals: spot(COALS.x - 0.5, COALS.z + 0.85),
  /** At its open end, and before it. */
  byTheShelf: spot(3.2, 0.55),
  beforeTheShelf: spot(3.85, 1.25),
  byTheStool: spot(TABLE.left - 0.35, TABLE.z + 0.35),
  onTheStep: [STEP.x - 0.2, STEP.z + 0.5],
  houseSide: [FENCE + 0.75, 1.75],
  laneSide: [FENCE - 0.6, 0.75],
  gap: [FENCE, 1.48],
  atTheDoor: [RICH_DOOR.x + 0.1, RICH_DOOR.z + 0.7],
  atTheLatch: [RICH_DOOR.x + 0.45, RICH_DOOR.z + 0.7],
} as const satisfies Record<string, Spot>;
const S = STANDS;

function upToTheChoice(p: Playthrough): void {
  const { step, walks, act, read } = p;
  step("start");
  walks(S.byTheBook);
  read("book");
  step("he-is-awake");
  walks(S.byTheHearth);
  act("light-the-stick");
  walks(S.byTheDoor);
  act("open-poor-door");
  step("the-door-is-open");
  walks([-2.125, -3], S.onTheStep, S.houseSide);
  act("lift-the-rail");
  step("the-rail-is-up");
  walks([FENCE - 1.4, 0], [FENCE - 3, 0]);
  step("on-the-lane");
  walks([-20, 0], [-32, 0], [-34.8, -4], [-33.2, -9], S.atTheDoor);
  act("knock-at-the-rich-door");
  step("refused");
  walks([-33.2, -9], [-34.8, -4], [-31, 0], [FIRE.x - 0.6, 0]);
  step("by-the-fire");
  act("hold-out-the-hem");
  step("the-gift");
  walks([-18, 0], [FENCE - 1.5, 1.2]);
  walks(S.gap, S.houseSide);
  act("lift-the-rail");
  walks([FENCE + 3, 1]);
  step("he-is-through");
  walks(S.onTheStep, [-2.125, -3], S.byTheDoor, spot(-3.4, 0.2));
  step("the-coals-are-cold");
  walks(S.byTheHearth);
  act("light-the-stick");
  step("the-fire-is-lit");
  walks(S.byTheShutter);
  act("push-the-shutter");
  step("the-new-house");
  walks(S.byTheBowl);
  act("take:bowl");
  walks(S.byTheCoals);
  act("set-among-the-coals");
  step("the-first-bowl");
  walks(S.byTheShelf);
  act("take-them-all");
  walks(S.byTheCoals);
  act("set-among-the-coals");
  step("enough");
  walks(S.byTheDoor, [-2.125, -3], S.onTheStep);
  act("beckon");
  step("the-guests-come");
  walks([HE_WAITS.x + 0.2, HE_WAITS.z + 1]);
  step("the-choice");
}

export function through(level: LevelModule): Passed[] {
  const p = playthrough(level);
  upToTheChoice(p);
  const { step, walks, act, passed } = p;
  walks(S.houseSide);
  act("lift-the-rail-for-him");
  walks([FENCE + 1.4, 1.7]);
  step("the-rail-for-him");
  walks(S.gap, [FENCE - 1.5, 1.2], [-18, 0], [FIRE.x + 1.6, 0]);
  step("the-second-gift");
  walks([-31, 0], [-34.8, -4], [-33.2, -9], S.atTheLatch);
  act("lift-the-latch");
  step("the-end");
  return passed;
}

/** The other ending: his stool. */
export function throughTheStool(level: LevelModule): Passed[] {
  const p = playthrough(level);
  upToTheChoice(p);
  const { step, walks, act, passed } = p;
  walks([-2.125, -3], S.byTheDoor, S.byTheStool);
  act("pull-out-the-stool");
  walks(S.byTheDoor);
  step("the-end");
  return passed;
}
