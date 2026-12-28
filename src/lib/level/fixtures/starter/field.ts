// The field: a ditch too wide to jump crosses the path, and the boy waits before it. Two planks lie beside
// the path. Elli lays them over, and he comes with her. Whoever falls in is put back.
//
// The path runs along z 0, and the grass is open 7 m to either side of it: Elli can leave the path, and
// is stopped, by walls nobody sees, only where she is plainly too far off. Nothing taller than she is
// stands between her and the camera, which looks from +x and +z.

import { bound, flat, type LevelContext, type ObjectBox, type ObjectDef, type Scene } from "@vanahalv/level";
import { SEAM } from "./way";

const PLACE = "field";
export const START = { x: 1.5, z: 0 } as const;
/** Wider than her longest jump, 2.7 m, by a good deal. */
export const DITCH = { from: 12, to: 16 } as const;
const [OPEN, NARROW, EAST] = [7, 2.5, 22];

/** Where the planks lie at first, from the middle of the ditch: along its near side, one end out over it. */
export const PLANKS = { x: 11.2, z: 1.7 } as const;
const MIDDLE = (DITCH.from + DITCH.to) / 2;
const plank = (state: string, x: number, z: number): ObjectBox => ({ at: [x, 0.05, z], size: [4.8, 0.1, 0.52], colour: "#a08a68", in: [state] });

const laid = (ctx: LevelContext) => ctx.solved("ditch-bridged");

// Rough boxes, until there is a made thing for it: then `placeMade` places it, with its own states.
const planks: ObjectDef = {
  id: "planks",
  name: "planks",
  location: PLACE,
  at: { x: PLANKS.x, z: PLANKS.z },
  state: "beside",
  boxes: [
    plank("beside", 0, 0),
    plank("beside", -0.1, 0.55),
    plank("across", MIDDLE - PLANKS.x, -PLANKS.z - 0.26),
    plank("across", MIDDLE - PLANKS.x, -PLANKS.z + 0.26),
  ],
  solidIn: ["beside", "across"],
};

export const fieldScene: Scene = {
  // 1. Its lines in both languages, and the facts it reads or sets.
  text: {
    field: ["Field", "Põld"],
    planks: ["two planks", "kaks lauda"],
    "lay-planks": ["Lay the planks across", "Pane lauad üle kraavi"],
  },
  facts: { over: null },
  // 2. Its places and their light.
  locations: [{ id: PLACE, name: "field", kind: "exterior", view: "iso", area: { x: [0, SEAM.lane], z: [-9, 9] } }],
  turns: [{ id: "onto-the-lane", from: PLACE, to: "lane", area: { x: [22, 30], z: [-NARROW, NARROW] }, begins: { x: 22.5, z: 0 }, settles: { x: 29.5, z: 0 } }],
  // 3. What stands there.
  shapes: [
    flat("field-near", [0, DITCH.from], [-OPEN, OPEN], 0, 1.4),
    flat("field-ditch", [DITCH.from, DITCH.to], [-OPEN, OPEN], -1.1, 0.3),
    flat("field-far", [DITCH.to, EAST], [-OPEN, OPEN], 0, 1.4),
    flat("field-way-out", [EAST, SEAM.lane], [-NARROW, NARROW]),
    bound("field-west", [-0.2, 0], [-OPEN, OPEN]),
    bound("field-north", [0, EAST], [-OPEN - 0.2, -OPEN], [-1.4, 4]),
    bound("field-south", [0, EAST], [OPEN, OPEN + 0.2], [-1.4, 4]),
    bound("field-east-north", [EAST, EAST + 0.2], [-OPEN, -NARROW]),
    bound("field-east-south", [EAST, EAST + 0.2], [NARROW, OPEN]),
    bound("way-out-north", [EAST, SEAM.lane], [-NARROW - 0.2, -NARROW]),
    bound("way-out-south", [EAST, SEAM.lane], [NARROW, NARROW + 0.2]),
  ],
  objects: [planks],
  // 4. What happens there.
  encounters: [{ id: "ditch-bridged", area: { x: [7, DITCH.to], z: [-OPEN, OPEN] } }],
  interactions: [
    {
      id: "lay-the-planks",
      target: { object: "planks" },
      prompt: "lay-planks",
      // As wide as the thing is long: whoever runs past it has a second to see the prompt.
      reach: 2.6,
      gesture: "heave",
      offered: (ctx) => !laid(ctx),
      act: () => ({ objects: { planks: { state: "across" } }, companions: { boy: { doing: "following" } }, solve: "ditch-bridged", checkpoint: "by-the-ditch" }),
    },
  ],
  // `true` where the picture says it all, and no line comes.
  hazards: [{ id: "in-the-ditch", area: { x: [DITCH.from, DITCH.to], z: [-OPEN, OPEN] }, below: -0.6, fail: true }],
  arrivals: [{ id: "over-the-ditch", area: { x: [19, SEAM.lane], z: [-OPEN, OPEN] }, act: () => ({ facts: { over: true } }) }],
  checkpoints: [{ id: "by-the-ditch", location: PLACE, at: { x: 9.6, z: 0 } }],
  // 5. Its hints: what marks the way from the start, and what stirs if she is long about it.
  guidance: {
    // A tit, larger than life so that it can be seen, flies over to the planks, waits there and leaves.
    guides: [{ id: "tit", asset: "library:animal_tit", height: 0.36, flies: true, path: [{ x: 4, y: 2, z: -3 }, { x: 8, y: 1.8, z: 0 }, { x: 11, y: 1.4, z: 1.2 }], leave: [{ x: 16, y: 4.5, z: -6.5 }], speed: 3.5 }],
    steps: [{ id: "find-the-planks", objective: "ditch-bridged", target: { object: "planks" }, clue: ["planks"], stir: { location: PLACE, at: { x: 10.4, z: 1 } }, guides: ["tit"] }],
  },
  // 6. Its share of the land, last: what is drawn over the boxes.
  land: {
    ground: [
      { shapes: ["field-near", "field-far", "field-way-out"], of: "meadow" },
      { shapes: ["field-ditch"], of: "mud" },
    ],
    roads: [{ line: [{ x: -20, z: 0 }, { x: DITCH.from - 0.6, z: 0 }], width: 1.6 }, { line: [{ x: DITCH.to + 0.6, z: 0 }, { x: SEAM.lane, z: 0 }], width: 1.6 }],
    bounds: ["field-west", "field-north", "field-south", "field-east-north", "field-east-south", "way-out-north", "way-out-south"],
    // Only where the edge comes near the path does something grow at it, as a reason for it.
    borders: [{ along: ["field-east-north", "field-east-south", "way-out-north", "way-out-south"] }],
    // More of its evening's light than it has by itself: look at each place on a phone's screen.
    places: { [PLACE]: { light: 2.5 } },
  },
};
