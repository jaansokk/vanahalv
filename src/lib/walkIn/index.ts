// PROPOSAL. The buildings a level can put down for Elli to walk into. A new building is one file
// beside this one and one line here.

import type { WalkIn } from "./building";
import { farmhouse } from "./farmhouse";

export const WALK_INS: readonly WalkIn[] = [farmhouse];

export * from "./building";
