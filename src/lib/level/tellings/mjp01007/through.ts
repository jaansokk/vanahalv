// The whole level by its rules alone, for each of its two endings: the shortest way from its start. The
// tests, the check of names and the check of the edges play these, and so can whoever wants to open the
// level at a step. `through` is the way that goes on to the rich brother's house, which has every passage.

import type { LevelModule } from "@vanahalv/level";
import { playthrough, type Passed, type Playthrough } from "../../playTesting";
import { COALS, HEARTH, SETS, SHELF, TABLE } from "./room";
import { by, FENCE, FIRE, HE_WAITS, RICH_DOOR, STEP } from "./way";

type Spot = readonly [x: number, z: number];
const spot = (x: number, z: number): Spot => [by(x, z).x, by(x, z).z];
/** Where Elli stands for what she does. */
export const STANDS = {
  byTheBook: spot(-0.75, -0.25),
  byTheHearth: spot(HEARTH.x + 0.25, HEARTH.z + 0.95),
  byTheDoor: spot(-2.1, 0.75),
  byTheShutter: spot(-4.1, -0.4),
  byTheBowl: spot(-0.75, TABLE.z + 0.7),
  byTheCoals: spot(COALS.x - 0.2, COALS.z + 0.9),
  /** Before the pile, and before the one beside it. */
  byThePile: spot(SHELF.x - 0.3, SHELF.z - 0.55),
  byTheOne: spot(SHELF.x + 0.3, SHELF.z - 0.55),
  byTheStool: spot(TABLE.left + 0.05, TABLE.z + 0.7),
  onTheStep: [STEP.x - 0.2, STEP.z + 0.5],
  beforeTheRail: [FENCE + 0.85, 0.3],
  houseSide: [FENCE + 0.75, 1.75],
  laneSide: [FENCE - 0.6, 0.75],
  gap: [FENCE, 1.48],
  atTheDoor: [RICH_DOOR.x + 0.1, RICH_DOOR.z + 0.7],
  atTheLatch: [RICH_DOOR.x - 0.4, RICH_DOOR.z + 0.65],
} as const satisfies Record<string, Spot>;
const S = STANDS;
/** From the fire along the fence to the lane before the gap. */
const HOME: readonly Spot[] = [[FENCE - 1.5, -14], [FENCE - 1.3, -3], [FENCE - 1.5, 1.2]];
/** She stays where she is for so many seconds of play. */
const waits = (p: Playthrough, seconds: number) => p.come(p.at, { stays: seconds });

function upToTheChoice(p: Playthrough): void {
  const { step, walks, act, read } = p;
  /** She stays where she is, and what comes of what she did comes. */
  const settles = () => p.come(p.at);
  step("start");
  walks(S.byTheBook);
  read("book");
  step("he-is-awake");
  walks(S.byTheHearth);
  act("light-the-stick");
  walks(S.byTheDoor);
  act("open-poor-door");
  step("the-door-is-open");
  walks([-2.125, -3], S.onTheStep, S.beforeTheRail);
  act("lift-it-together");
  settles();
  step("the-rail-is-up");
  walks([FENCE + 0.6, 1.75], S.gap, [FENCE - 1, 1], [FENCE - 3, 0]);
  step("on-the-lane");
  walks([-20, 0], [-32, 0], [-34.8, -4], [-33.2, -9], S.atTheDoor);
  act("knock-at-the-rich-door");
  step("refused");
  walks([-33.2, -9], [-30, -9.4], [-22, -13], [FIRE.x - 0.6, FIRE.z + 2.6]);
  step("by-the-fire");
  act("hold-out-the-hem");
  step("the-gift");
  walks(...HOME);
  walks(S.gap, S.houseSide);
  act("lift-the-rail");
  walks([FENCE + 3, 1]);
  waits(p, 2);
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
  act(SETS.bowl);
  settles();
  step("the-first-bowl");
  for (const [stand, take, set] of [[S.byTheOne, "take-the-top-one", SETS["top-bowl"]], [S.byThePile, "take-them-all", SETS.nest]] as const) {
    walks(stand);
    act(take);
    walks(S.byTheCoals);
    act(set);
    settles();
  }
  settles();
  step("enough");
  walks(S.byTheDoor, [-2.125, -3], S.onTheStep, S.houseSide);
  // From here too they come in, under the rail that she lays up for them.
  step("the-guests-wait");
  walks(S.onTheStep);
  act("beckon");
  step("the-guests-come");
  // While she is about the yard, his kin go in, one and then the other.
  walks([1, 1], [2, 1], [1, 1]);
  waits(p, 4);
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
  waits(p, 2);
  step("the-rail-for-him");
  walks(S.gap, ...[...HOME].reverse(), [FIRE.x + 1.2, FIRE.z + 4]);
  step("the-second-gift");
  walks([-22, -13], [-30, -9.4], [-33.2, -9], S.atTheLatch);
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
