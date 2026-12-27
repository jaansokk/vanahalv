// Being written: bare ground, so that the level can be walked from end to end.

import type { Scene } from "./scene";
import { ROAD } from "./way";

export const shoreScene: Scene = {
  text: { shore: ["Lake shore", "Järve kallas"] },
  locations: [{ id: "shore", name: "shore", kind: "exterior", view: "side", area: { x: [165, 192], z: [-6, 6] } }],
  shapes: [{ id: "shore-ground", at: [178.5, -0.5, 0], size: [27, 1, 12], colour: "#4f5140" }],
  land: {
    ground: [{ shapes: ["shore-ground"], of: "meadow" }],
    roads: [{ line: [{ x: 165, z: 0 }, { x: 192, z: 0 }], width: ROAD }],
  },
};
