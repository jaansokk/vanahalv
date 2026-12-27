// Being written: bare ground, so that the level can be walked from end to end.

import type { Scene } from "./scene";
import { ROAD } from "./way";

export const pondScene: Scene = {
  text: { pond: ["Pond", "Tiik"] },
  locations: [{ id: "pond", name: "pond", kind: "exterior", view: "iso", area: { x: [76, 97], z: [-8, 8] } }],
  shapes: [{ id: "pond-ground", at: [86.5, -0.5, 0], size: [21, 1, 16], colour: "#4f5140" }],
  land: {
    ground: [{ shapes: ["pond-ground"], of: "meadow" }],
    roads: [{ line: [{ x: 76, z: 0 }, { x: 97, z: 0 }], width: ROAD }],
  },
};
