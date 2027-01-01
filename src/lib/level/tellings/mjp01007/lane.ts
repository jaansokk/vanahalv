// The lane between the two houses, seen from the side, with the long ice across it and the ash beside it.
// A low fence runs along it, behind which the field goes back to the forest. The way in there is by the
// fence with the rail, where the track goes.

import { bound, flat, placeMade, type Scene } from "@vanahalv/level";
import { RICH_IDS } from "./houses";
import { ASH, FIELD, LONG_ICE, SEAM, WAY_IN } from "./way";

const PLACE = "lane";
/** Where the low fence runs, and how long each of its pieces is. */
const LOW = { from: SEAM.richYard - 0.1, z: -3.35, piece: 5, pieces: 3 } as const;
/** They lie a little over each other, as such poles do. */
const APART = (WAY_IN - LOW.from - LOW.piece) / (LOW.pieces - 1);

export const laneScene: Scene = {
  text: {
    lane: ["The lane", "Tee"],
    ash: ["the old ash", "vana saar"],
  },
  locations: [{ id: PLACE, name: "lane", kind: "exterior", view: "side", lane: 0, area: { x: [SEAM.richYard, SEAM.poorYard], z: [-3, 3] } }],
  shapes: [
    flat("lane-ground", [SEAM.richYard, SEAM.poorYard], [-3, 3]),
    { ...flat("long-ice", LONG_ICE.x, LONG_ICE.z, 0.015, 0.03), ice: { mirrors: RICH_IDS.fires } },
    bound("lane-north", [SEAM.richYard, WAY_IN], [-3.2, -3]),
    bound("lane-south", [SEAM.richYard, SEAM.poorYard], [3, 3.2]),
  ],
  objects: [
    // It belongs to the lane as that is seen from the side. From above its crown would be right before the camera, over the whole way from the fire to his door.
    { ...placeMade("ash-by-the-lane-snow", { id: "ash", name: "ash", location: PLACE, at: ASH }).object, hiddenFrom: [FIELD.id, "rich-yard"] },
    ...Array.from({ length: LOW.pieces }, (_, i) => placeMade("garden-fence-snow", { id: `low-fence-${i}`, name: "garden-fence", location: FIELD.id, at: { x: LOW.from + LOW.piece / 2 + APART * i, z: LOW.z } }).object),
  ],
};
