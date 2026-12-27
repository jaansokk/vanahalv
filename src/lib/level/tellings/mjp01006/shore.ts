// Being written: bare ground, so that the level can be walked from end to end.
import type { Scene } from "./scene";
import { FLATS, FOOTPRINTS, footprint, SHORE } from "./forest";
import { ROAD, SEAM } from "./way";

export const shoreScene: Scene = {
  text: { shore: ["Lake shore", "Järve kallas"] },
  locations: [{ id: "shore", name: "shore", kind: "exterior", view: "side", area: { x: [SHORE, SEAM.yard], z: [-3, 3] } }],
  shapes: [{ id: "shore-ground", at: [(SHORE + SEAM.yard) / 2, FLATS - 0.5, 0], size: [SEAM.yard - SHORE, 1, 6], colour: "#4f5140" }],
  objects: FOOTPRINTS.filter((id) => id.startsWith("shore")).map((id, i) => footprint(id, "shore", 165 + i * 3, i % 2 ? 0.3 : -0.4, FLATS, 90)),
  land: { ground: [{ shapes: ["shore-ground"], of: "meadow" }], roads: [{ line: [{ x: SHORE, z: 0 }, { x: SEAM.yard, z: 0 }], width: ROAD }] },
};
