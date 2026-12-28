// The lane, seen from the side: nothing to solve, and a bench at its end. Sitting down ends the level,
// once the boy has come too.

import { bound, flat, type Scene } from "@vanahalv/level";
import { SEAM } from "./way";

const PLACE = "lane";
const END = 44;
export const BENCH = { x: 41, z: -0.6 } as const;

export const laneScene: Scene = {
  text: {
    lane: ["Lane", "Tee"],
    bench: ["the bench", "pink"],
    sit: ["Sit down", "Istu maha"],
    "ending-rest": ["Elli and the boy rest. The starter is done.", "Elli ja poiss puhkavad. Algus on läbi."],
  },
  locations: [{ id: PLACE, name: "lane", kind: "exterior", view: "side", lane: 0, area: { x: [SEAM.lane, END], z: [-2.5, 2.5] } }],
  shapes: [flat("lane-ground", [SEAM.lane, END], [-2.5, 2.5]), bound("lane-end", [END, END + 0.2], [-2.7, 2.7])],
  objects: [{ id: "bench", name: "bench", location: PLACE, at: BENCH, boxes: [{ at: [0, 0.4, 0], size: [1.6, 0.08, 0.4], colour: "#7a6247" }, { at: [0, 0.18, 0], size: [1.2, 0.36, 0.3], colour: "#5f4c38" }] }],
  interactions: [
    {
      id: "sit-down",
      target: { object: "bench" },
      prompt: "sit",
      // Offered all along the bench. `consequential` would hide it as she draws level: on a lane she faces along it.
      reach: 1.6,
      // `companion` says where he stands now: whoever follows is about 1 m behind her.
      offered: (ctx) => Math.abs((ctx.companion("boy")?.x ?? 0) - BENCH.x) < 3,
      act: () => ({ end: "rest" }),
    },
  ],
  arrivals: [{ id: "on-the-lane", area: { x: [30, END], z: [-2.5, 2.5] }, act: () => ({ checkpoint: "lane-start" }) }],
  checkpoints: [{ id: "lane-start", location: PLACE, at: { x: 30.5, z: 0 } }],
  endings: [{ id: "rest", text: "ending-rest" }],
  land: {
    ground: [{ shapes: ["lane-ground"], of: "meadow" }],
    roads: [{ line: [{ x: SEAM.lane, z: 0 }, { x: END + 20, z: 0 }], width: 1.6 }],
    bounds: ["lane-end"],
    places: { [PLACE]: { backdrop: "village-edge", light: 2.5 } },
  },
};
