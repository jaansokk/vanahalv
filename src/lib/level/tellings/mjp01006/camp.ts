// Being written: bare ground, so that the level can be walked from end to end.

import type { Scene } from "./scene";
import { ROAD } from "./way";

export const campScene: Scene = {
  text: { camp: ["Camp by the road", "Laager tee ääres"] },
  locations: [{ id: "camp", name: "camp", kind: "exterior", view: "iso", area: { x: [45, 76], z: [-8, 8] } }],
  shapes: [{ id: "camp-ground", at: [60.5, -0.5, 0], size: [31, 1, 16], colour: "#4f5140" }],
  land: {
    ground: [{ shapes: ["camp-ground"], of: "meadow" }],
    roads: [{ line: [{ x: 45, z: 0 }, { x: 76, z: 0 }], width: ROAD }],
  },
};
