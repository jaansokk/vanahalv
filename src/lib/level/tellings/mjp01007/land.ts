// The level's country on a winter night: open snow about the poor house with a few things in it, the
// lane, the field behind it that goes back to a dark forest, and the rich brother's broad, swept yard. The
// fire by the forest and the lit windows are the brightest things out there and are seen from far down
// the lane, so nothing that is planted stands before them, nor before the ice they are seen in.

import type { Air, LandscapeDef, Scene, ShapeDef } from "@vanahalv/level";
import { byTheFire, FENCE, FIELD, FIRE, RICH_DOOR, SEAM, SPRUCE, STEP } from "./way";

const [POOR_YARD, LANE, RICH_YARD, BEHIND] = ["poor-yard", "lane", "rich-yard", "behind-his-door"] as const;

/** The cold air outdoors: low, thin mist, since what she makes for is far off. */
const AIR: { fog: Air; mist: Air; pale: Air } = { fog: { evening: 1, night: 0.7 }, mist: { evening: 0.7, night: 0.42 }, pale: { evening: 0.3, night: 0.5 } };

/** What the whole country shares. The moon stands high, so that the lane has its light, each house's shadow stays by the house, and no disc hangs over the windows. */
export const COUNTRY = { seed: 7, around: "snow", moon: { side: 0.3, up: 0.85 } } as const satisfies Partial<LandscapeDef>;

type At = readonly [x: number, z: number, size: number];
/** In the poor yard, one by one, with 6 m and more between them and none by the way to the rail. */
const BIRCHES: readonly At[] = [[-8.7, -10.8, 1], [6.3, -11.6, 0.85]];
const SPRUCES: readonly At[] = [[-10.6, -7.2, 0.3]];
const BUSHES: readonly At[] = [[-6.4, -8.2, 0.9], [6.4, 0.2, 0.8]];

/** The tall one by itself before the forest, and those that the forest begins with behind the fire. */
const TALL: readonly At[] = [[SPRUCE.x, SPRUCE.z, 1.05]];
const FOREST: readonly At[] = [[-12.6, -28.2, 0.95], [-15.4, -26.9, 0.75], [-18.3, -28.4, 1.1], [-21.4, -26.6, 0.8], [-24.4, -28.6, 1], [-27.2, -26.4, 0.7]];

/** Young ones close together where the open snow ends: along the forest, and from the rich house's corner back to it. */
const YOUNG: readonly At[] = [
  ...([[-13, -26.3, 0.36], [-14, -26, 0.3], [-16.7, -26.4, 0.42], [-17.8, -26.1, 0.3], [-19, -26.5, 0.45], [-20, -26.1, 0.3], [-22.7, -26.2, 0.4]] as const),
  ...([[-24, -18.9, 0.34], [-24.2, -20.1, 0.45], [-23.9, -21.3, 0.3], [-24.2, -22.4, 0.42], [-23.9, -23.6, 0.32], [-24, -24.8, 0.45]] as const),
];

const trunks = (of: string, list: readonly At[]): ShapeDef[] => list.map(([x, z, size], i) => ({ id: `${of}-${i}`, at: [x, 1.2, z], size: [0.24 * size, 2.4, 0.24 * size], colour: "#4d4034" }));
const birches = trunks("yard-birch", BIRCHES);
const spruces = trunks("yard-spruce", SPRUCES);
const tall = trunks("tall-spruce", TALL);
const forest = trunks("forest-spruce", FOREST);
const young = trunks("young-spruce", YOUNG);
const bushes: readonly ShapeDef[] = BUSHES.map(([x, z, size], i) => ({ id: `yard-bush-${i}`, at: [x, 0.4 * size, z], size: [size, 0.8 * size, size], colour: "#4d4034" }));
const ids = (shapes: readonly ShapeDef[]) => shapes.map((s) => s.id);

export const landScene: Scene = {
  text: {},
  shapes: [...birches, ...spruces, ...tall, ...forest, ...young, ...bushes],
  land: {
    ground: [{ shapes: ["poor-yard-ground", "lane-ground", "rich-yard-ground", "field-ground", "field-ground-east", "snow-by-the-steps", "snow-by-the-woodpile"], of: "snow" }],
    bounds: [
      ...["poor-yard-north", "poor-yard-south", "poor-yard-east", "beyond-the-fence-south", "over-the-fence-north", "over-the-fence-south"],
      ...["lane-north", "lane-south", "field-back", "field-east", "field-west"],
      ...["behind-the-house", "porch-rail-west", "drifted-corner", "porch-rail-east", "over-the-porch", "lit-front", "lit-gable", "rich-yard-west", "rich-yard-north", "rich-yard-south", "rich-yard-east-north", "rich-yard-east-south"],
    ],
    roads: [
      // It ends in the rich brother's yard, up at the porch. Nobody has been over to the barn and the smithy since the snow came.
      { line: [{ x: FENCE + 1.6, z: 0 }, { x: SEAM.richYard, z: 0 }, { x: -37, z: -0.7 }, { x: -39.8, z: -3.6 }, { x: -39.2, z: -7.2 }, { x: -36.6, z: -9 }, { x: -34.4, z: -8.8 }], width: 2.2 },
      // Trodden by one man from his step to the rail.
      { line: [{ x: STEP.x, z: STEP.z + 0.3 }, { x: -4.6, z: -0.7 }, { x: -7.6, z: 0.2 }, { x: FENCE + 1, z: 0 }], width: 0.5, ruts: false },
      // From the lane along the fence to the fire: trodden by two who came that way.
      { line: [{ x: -13.3, z: -1 }, { x: -13.4, z: -6 }, { x: -14, z: -14 }, byTheFire(1.4, 1.4)], width: 0.6, ruts: false },
      // From the lane past the chopping block to the porch.
      { line: [{ x: -34.4, z: -0.7 }, { x: -34.9, z: -4.4 }, { x: -34.1, z: -8.6 }, { x: RICH_DOOR.x, z: RICH_DOOR.z + 1.6 }], width: 1.1, ruts: false },
    ],
    standing: [
      { shapes: ids(birches), of: "birch-snow", size: 0.9 },
      { shapes: ids(spruces), of: "spruce-snow", size: 0.3 },
      ...TALL.map(([, , size], i) => ({ shapes: [tall[i]!.id], of: "spruce-snow" as const, size })),
      ...FOREST.map(([, , size], i) => ({ shapes: [forest[i]!.id], of: "spruce-snow" as const, size })),
      ...YOUNG.map(([, , size], i) => ({ shapes: [young[i]!.id], of: "spruce-snow" as const, size })),
      { shapes: ids(bushes), of: "bush-snow" },
    ],
    // Fields that swell a little on their way to the wood.
    rises: [{ line: [{ x: -14, z: -34, y: 0.7 }, { x: 14, z: -30, y: 0.9 }], spread: 14 }],
    planting: [
      // A few trees in the fields. The wood behind them is the painted one: real trees so far off stand paler than it, as if cut out of paper.
      { in: { x: [FENCE + 1, 30], z: [-34, -19] }, density: 0.7, mix: { "birch-snow": 3, "spruce-snow": 2, "bush-snow": 2 } },
      { in: { x: [10, 34], z: [-18, 8] }, density: 0.9, mix: { "birch-snow": 2, "spruce-snow": 1, "bush-snow": 3 } },
      // Last summer's stalks stand out of the snow along the lane, in twos and threes.
      { in: { x: [-20, -13], z: [-9, -4] }, density: 5, mix: { "dry-stalks": 5, "bush-snow": 1 } },
      { in: { x: [-22, 10], z: [-18, -14.5] }, density: 5, mix: { "dry-stalks": 4, "bush-snow": 1 } },
      { in: { x: [-20, -12.8], z: [3.4, 6] }, density: 9, mix: { "dry-stalks": 1 }, size: [0.5, 0.8] },
    ],
    keepClear: [
      // From the lane to the lit windows, and to the porch.
      { line: [{ x: -26, z: -3 }, { x: -28.5, z: -12 }], width: 11 },
      // From the lane to the fire.
      { line: [{ x: FIRE.x, z: -3 }, FIRE], width: 7 },
    ],
    places: {
      [POOR_YARD]: { ...AIR, light: 3.2 },
      [LANE]: { ...AIR, backdrop: "snowy-fields", open: true, light: 3.2 },
      [RICH_YARD]: { ...AIR, light: 3.2 },
      [FIELD.id]: { ...AIR, light: 3.2 },
      [BEHIND]: { ...AIR, backdrop: "snowy-fields", light: 3.2 },
    },
  },
};
