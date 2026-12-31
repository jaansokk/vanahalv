// The buildings a level can put down for Elli to walk into. A new building is one file
// beside this one and one line here.

import type { WalkIn } from "./building";
import { breadHouse } from "./breadHouse";
import { farmhouse } from "./farmhouse";
import { granaryBalcony } from "./granaryBalcony";
import { granaryLoft } from "./granaryLoft";
import { granaryRow } from "./granaryRow";
import { houseOneRoom } from "./houseOneRoom";
import { hayShed } from "./hayShed";
import { hayBarn } from "./hayBarn";
import { houseTwoRooms } from "./houseTwoRooms";
import { saunaGable } from "./saunaGable";
import { saunaLongSide } from "./saunaLongSide";
import { shedFieldstone } from "./shedFieldstone";
import { smithyFieldstone } from "./smithyFieldstone";
import { shedLog } from "./shedLog";
import { smithyLog } from "./smithyLog";
import { smithyLogTall } from "./smithyLogTall";

// One a line, so that two buildings added at once don't meet.
export const WALK_INS: readonly WalkIn[] = [
  farmhouse,
  houseTwoRooms,
  shedFieldstone,
  granaryRow,
  saunaGable,
  smithyLog,
  houseOneRoom,
  saunaLongSide,
  hayShed,
  granaryLoft,
  hayBarn,
  granaryBalcony,
  smithyFieldstone,
  shedLog,
  smithyLogTall,
  breadHouse,
];

export * from "./building";
export * from "./coverings";
export { SNOW_LOADS, type RoofSnow, type SnowLoad } from "./roofSnow";
export { SURFACES, SURFACE_NAMES, type SurfaceName, type SurfaceSpec } from "./surfaces";
export type { DoorLook } from "./door";
