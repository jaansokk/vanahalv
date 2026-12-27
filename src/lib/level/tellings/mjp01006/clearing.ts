// Being written.

import type { Scene } from "./scene";
import { stretches } from "./stretch";
import { ROAD, SEAM } from "./way";

const walk = stretches("clearing", [[SEAM.clearing, 101, -3.4, 3], [101, 118, -7, 5], [118, SEAM.brow, -4, 4]]);

export const clearingScene: Scene = {
  text: { clearing: ["Clearing", "Raiesmik"] },
  locations: [{ id: "clearing", name: "clearing", kind: "exterior", view: "iso", area: { x: [97, 122], z: [-9, 9] } }],
  shapes: walk.shapes,
  checkpoints: [{ id: "to-the-clearing", location: "clearing", at: { x: 99.6, z: 0 }, reach: { x: [98.8, 100.4], z: [-6, 6] } }],
  land: {
    ground: [{ shapes: walk.ground, of: "meadow" }],
    bounds: walk.bounds,
    roads: [{ line: [{ x: 97, z: 0 }, { x: 122, z: 0 }], width: ROAD }],
  },
};
