// The clearing on the far side of the lake, where the pale house stands: open grass with trees round it,
// and berries here and there. Nothing here has to be solved. The house itself is in ./house.ts.

import { bound, flat, type Scene, type ShapeDef } from "@vanahalv/level";
import { AT_HER_BERRIES, OUT } from "./house";
import { ACROSS, AIR, by, SEAM, tuft } from "./way";
import { picks } from "./wood";

const PLACE = "clearing";
const WEST = -25;

/** Only on the far side of where they walk, as in the wood, and a few saplings. */
const TREES = [[10.2, -11.6], [4.6, -12.9], [-1.6, -10.7], [-6.3, -9.8], [-9.2, -11.2], [-11.7, -9], [-16.3, -12.7], [-19.4, -8.3], [-20.6, -11.7], [-23.6, -10.4], [-21.4, -4.8]] as const;
const trees: readonly ShapeDef[] = TREES.map(([x, z], i) => ({ id: `clearing-tree-${i}`, at: [x, 1.4, z], size: [0.34, 2.8, 0.34], colour: "#4d4034" }));
const SAPLINGS = [[-2.5, 6.8], [-5.5, 7.8], [-15.4, -8.1], [-17.5, 7.6], [-23.1, -3.1], [7.2, 8.4]] as const;
const saplings: readonly ShapeDef[] = SAPLINGS.map(([x, z], i) => ({ id: `clearing-sapling-${i}`, at: [x, 0.7, z], size: [0.16, 1.4, 0.16], colour: "#4d4034" }));
const stones: readonly ShapeDef[] = ([[1.5, -5.4, 1.1], [-1.5, 8.9, 0.8], [-5.3, -4.2, 0.7], [-11.1, 9.7, 1.2], [8.6, 5.8, 0.9]] as const).map(([x, z, size], i) => ({ id: `clearing-stone-${i}`, at: [x, 0.27 * size, z], size: [size, 0.54 * size, 0.8 * size], colour: "#6c7064" }));
/** Scattered over the clearing, and thicker where she picks. */
const BERRIES: readonly (readonly [x: number, z: number])[] = [
  [7.4, 1.3], [4.2, -6.1], [3.4, -2.7], [-0.5, -1.8], [-1.4, -4.8], [-3.4, 2.9], [1.8, 4.6], [-7.1, -7.4], [-20.5, 4.3], [-22.2, 7.6],
  ...([[0.5, 0.35], [-0.35, 0.95], [1.2, -0.5], [-0.9, -0.55], [0.7, 1.5]] as const).map(([dx, dz]) => [AT_HER_BERRIES.x + dx, AT_HER_BERRIES.z + dz] as const),
];
const BOUNDS = [
  bound("clearing-north", [WEST, SEAM.middle], [ACROSS[0] - 0.2, ACROSS[0]], [-2, 4]),
  bound("clearing-south", [WEST, SEAM.middle], [ACROSS[1], ACROSS[1] + 0.2], [-2, 4]),
  bound("clearing-west", [WEST - 0.2, WEST], ACROSS),
];

export const clearingScene: Scene = {
  text: { clearing: ["Clearing", "Lagendik"] },
  locations: [{ id: PLACE, name: "clearing", kind: "exterior", view: "iso", area: { x: [WEST, SEAM.middle], z: ACROSS } }],
  shapes: [flat("clearing-ground", [WEST, SEAM.farBank], ACROSS), ...trees, ...saplings, ...stones, ...BOUNDS],
  objects: BERRIES.map((at, i) => tuft(`clearing-berries-${i}`, PLACE, at, i)),
  interactions: BERRIES.map((_, i) => picks(`clearing-berries-${i}`, i)),
  land: {
    ground: [{ shapes: ["clearing-ground"], of: "meadow" }],
    bounds: BOUNDS.map((b) => b.id),
    standing: [
      { shapes: trees.map((t) => t.id), of: "spruce" },
      { shapes: saplings.map((t) => t.id), of: "spruce", size: 0.3 },
      { shapes: stones.map((t) => t.id), of: "stone" },
    ],
    // Grass, for it is open to the sky, but for the moss under the trees, and trodden earth in the house and round it.
    patches: [
      ...[...TREES, ...SAPLINGS].map(([x, z], i) => ({ of: "moss" as const, in: { at: { x, z }, radius: i < TREES.length ? 3.4 : 1.6 } })),
      { of: "mud", in: { x: [by(-OUT.x - 0.5, 0).x, by(OUT.x + 0.7, 0).x], z: [by(0, OUT.north - 0.5).z, by(0, OUT.south + 0.4).z] } },
    ],
    planting: [
      // What grows on out of the wood into the grass, round every tree and here and there.
      { in: [...TREES, ...SAPLINGS].map(([x, z], i) => ({ at: { x, z }, radius: i < TREES.length ? 3.2 : 1.7 })), density: 150, mix: { "low-shrub": 6, fern: 2, "moss-cushion": 1 } },
      { in: BERRIES.map(([x, z]) => ({ at: { x: x + 0.3, z: z - 0.2 }, radius: 1.1 })), density: 260, mix: { "low-shrub": 1 } },
      { in: [{ x: [WEST - 14, SEAM.farBank], z: [ACROSS[0] - 15, ACROSS[0] - 0.8] }, { x: [WEST - 14, WEST - 1], z: ACROSS }], density: 5, mix: { spruce: 3, pine: 1 } },
    ],
    places: { [PLACE]: { ...AIR, light: 5 } },
  },
};
