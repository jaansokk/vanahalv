// Being written: bare ground, so that the level can be walked from end to end.

import type { Scene } from "./scene";
import { ROAD } from "./way";

export const bridgeScene: Scene = {
  text: { stream: ["Under the bridge", "Silla all"] },
  locations: [{ id: "stream", name: "stream", kind: "exterior", view: "side", area: { x: [0, 45], z: [-6, 6] } }],
  shapes: [{ id: "stream-ground", at: [22.5, -0.5, 0], size: [45, 1, 12], colour: "#4f5140" }],
  land: {
    ground: [{ shapes: ["stream-ground"], of: "meadow" }],
    roads: [{ line: [{ x: 0, z: 0 }, { x: 45, z: 0 }], width: ROAD }],
  },
};
