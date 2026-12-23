// The buildings a level can put down for Elli to walk into. A new building is one file
// beside this one and one line here.

import type { WalkIn } from "./building";
import { farmhouse } from "./farmhouse";
import { granaryLoft } from "./granaryLoft";
import { granaryRow } from "./granaryRow";
import { houseOneRoom } from "./houseOneRoom";
import { houseTwoRooms } from "./houseTwoRooms";
import { saunaGable } from "./saunaGable";
import { shedFieldstone } from "./shedFieldstone";
import { smithyLog } from "./smithyLog";

// One a line, so that two buildings added at once don't meet.
export const WALK_INS: readonly WalkIn[] = [
  farmhouse,
  houseTwoRooms,
  shedFieldstone,
  granaryRow,
  saunaGable,
  smithyLog,
  houseOneRoom,
  granaryLoft,
];

export * from "./building";
export * from "./coverings";
export { SURFACES, SURFACE_NAMES, type SurfaceName, type SurfaceSpec } from "./surfaces";
export type { DoorLook } from "./door";
