// Being written: bare ground, so that the level can be walked from end to end.

import type { Scene } from "./scene";
import { ROAD } from "./way";

export const clearingScene: Scene = {
  text: { clearing: ["Clearing", "Raiesmik"] },
  locations: [{ id: "clearing", name: "clearing", kind: "exterior", view: "iso", area: { x: [97, 122], z: [-8, 8] } }],
  shapes: [{ id: "clearing-ground", at: [109.5, -0.5, 0], size: [25, 1, 16], colour: "#4f5140" }],
  land: {
    ground: [{ shapes: ["clearing-ground"], of: "meadow" }],
    roads: [{ line: [{ x: 97, z: 0 }, { x: 122, z: 0 }], width: ROAD }],
  },
};
