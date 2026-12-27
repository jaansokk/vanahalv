// Being written: bare ground, so that the level can be walked from end to end.

import type { Scene } from "./scene";
import { ROAD } from "./way";

export const forestScene: Scene = {
  text: { valley: ["Valley", "Org"] },
  locations: [{ id: "valley", name: "valley", kind: "exterior", view: "side", area: { x: [122, 165], z: [-6, 6] } }],
  shapes: [{ id: "valley-ground", at: [143.5, -0.5, 0], size: [43, 1, 12], colour: "#4f5140" }],
  land: {
    ground: [{ shapes: ["valley-ground"], of: "meadow" }],
    roads: [{ line: [{ x: 122, z: 0 }, { x: 165, z: 0 }], width: ROAD }],
  },
};
