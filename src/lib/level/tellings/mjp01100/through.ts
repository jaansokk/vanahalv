// The whole level by its rules alone: the shortest way from its start to its end. Its test, the check
// of names and the check of the edges all play this, and so can whoever wants to open it at a step.

import type { LevelModule } from "@vanahalv/level";
import { playthrough, type Passed } from "../../playTesting";
import { LANDINGS, REEDS } from "./lake";
import { by, SEAM } from "./way";
import { BOOK_STONE, HOMEWARD, STOPS } from "./wood";

type Spot = readonly [x: number, z: number];
const spot = (x: number, z: number): Spot => [by(x, z).x, by(x, z).z];
/** Where Elli stands for what she does in the house. */
export const STANDS = {
  atTheWall: spot(3.6, -0.35),
  inTheRoom: spot(1.3, 1.5),
  atTheTable: spot(1.1, 0.3),
  beyondTheTable: spot(1.4, 1.2),
  byTheHat: spot(-0.1, 1.8),
  byThePlate: spot(0.2, 1.8),
  atTheDoor: spot(1.95, 1.5),
  byTheWood: spot(-0.2, 3.35),
  byTheOven: spot(-0.4, 2.3),
  byTheHandle: spot(1.6, 2.4),
  byTheBasket: spot(1.15, 0.9),
  byTheStick: spot(1.3, -0.4),
  byTheLowDoor: spot(-1.5, -0.6),
  inTheGold: spot(-1.4, -2.2),
} as const;

export function through(level: LevelModule): Passed[] {
  const { step, walks, act, read, passed } = playthrough(level);
  step("start");
  walks([BOOK_STONE.x, BOOK_STONE.z + 0.7]);
  read("wood-book");
  walks(...STOPS.map(({ x }): Spot => [x, 0]), [SEAM.bank + 0.4, REEDS.wood.z + 1]);
  act("call-the-ducks");
  step("the-ducks-are-called");
  walks([SEAM.bank + 0.6, 0], [LANDINGS.wood.x, 0]);
  step("over-the-lake");
  walks([SEAM.farBank - 2, 0], [0, 0], [by(8, 0).x, 0], STANDS.atTheWall);
  act("break-off-a-piece");
  // The boy stands beside her, and it goes on by itself.
  walks(spot(3.7, -0.35));
  step("the-walls-are-torn");
  walks(spot(3.8, 1.6), spot(2.2, 1.6), STANDS.inTheRoom);
  step("in-the-house");
  walks(STANDS.atTheTable);
  act("empty-the-bowl");
  step("the-bowl-is-empty");
  walks(spot(1.4, 0.2), STANDS.beyondTheTable, STANDS.byTheHat);
  act("give-the-twig");
  step("the-twig-is-shown");
  act("eat-the-bird");
  walks(STANDS.byThePlate);
  act("give-the-bone");
  step("the-bone-is-shown");
  act("eat-the-pie");
  // It goes on by itself, as soon as she is there.
  walks(STANDS.beyondTheTable);
  step("the-witch-is-in");
  walks(spot(0.6, 2.4), STANDS.byTheWood);
  act("put-wood-in-the-oven");
  walks(spot(0.9, 3.4), STANDS.byTheHandle);
  act("push-the-peel");
  step("the-oven-is-shut");
  walks(STANDS.inTheRoom, STANDS.byTheBasket);
  act("take-the-basket");
  walks(STANDS.byTheStick);
  act("take-the-key");
  walks(STANDS.byTheLowDoor);
  act("open-the-low-door");
  step("the-gold-is-open");
  walks(STANDS.inTheGold);
  act("fill-the-basket");
  walks(STANDS.byTheLowDoor, STANDS.byTheStick, STANDS.atTheDoor);
  act("open-the-house-door");
  step("the-way-out");
  walks(spot(2.2, 1.6), spot(6.6, 1.6));
  step("out-in-the-night");
  walks([SEAM.farBank - 1, REEDS.far.z + 0.8]);
  act("call-the-ducks");
  walks([SEAM.farBank - 0.6, 0], [LANDINGS.far.x, 0]);
  step("home-over-the-lake");
  walks([SEAM.bank + 2, 0], ...HOMEWARD.map(({ x }): Spot => [x, 0]), [SEAM.home, 0.5]);
  step("the-end");
  return passed;
}
