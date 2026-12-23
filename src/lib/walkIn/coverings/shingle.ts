// Shingle roof. TEMPORARY: bare boards in its place, until the first building with one makes it.

import { roofShape } from "../../buildings";
import { polygons } from "../shapes";
import type { CoveringMaker } from "./index";

export const shingle: CoveringMaker = {
  roof: (roof) => [{ surface: "boards", geometry: polygons(roofShape(roof).faces, 0.05) }],
  slope: (face) => [{ surface: "boards", geometry: polygons([[...face]], 0.05) }],
};
