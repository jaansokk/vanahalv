// A stand-in for "A shirtful of fire" until its level is built, so that a dream can be walked through to
// its end (../../journey/paths.ts). A short lane in the evening with a heap of embers at its end: warming
// her hands there ends it. Nothing here comes from the telling. Delete it once the level is here.

import { bound, defineLevel, flat, joinScenes, type Scene } from "@vanahalv/level";

const PLACE = "lane";
const END = 20;
export const EMBERS = { x: 16, z: -0.6 } as const;

const lane: Scene = {
  text: {
    title: ["A shirtful of fire (placeholder)", "Särgitäis tuld (kohatäide)"],
    lane: ["Lane", "Tee"],
    embers: ["the embers", "söed"],
    warm: ["Warm your hands", "Soojenda käsi"],
    "ending-warm": ["This tale is still being made. The dream goes on without it.", "See lugu on alles tegemisel. Uni läheb ilma selleta edasi."],
  },
  locations: [{ id: PLACE, name: "lane", kind: "exterior", view: "side", lane: 0, area: { x: [0, END], z: [-2.5, 2.5] } }],
  shapes: [flat("lane-ground", [0, END], [-2.5, 2.5]), bound("lane-start", [-0.2, 0], [-2.7, 2.7]), bound("lane-end", [END, END + 0.2], [-2.7, 2.7])],
  objects: [
    {
      id: "embers",
      name: "embers",
      location: PLACE,
      at: EMBERS,
      boxes: [
        { at: [0, 0.06, 0], size: [0.9, 0.12, 0.6], colour: "#3a2a24" },
        { at: [-0.12, 0.16, 0.05], size: [0.34, 0.1, 0.3], colour: "#ff8a3c" },
        { at: [0.18, 0.15, -0.04], size: [0.24, 0.08, 0.24], colour: "#ffb070" },
      ],
    },
  ],
  interactions: [{ id: "warm-hands", target: { object: "embers" }, prompt: "warm", reach: 1.6, act: () => ({ end: "warm" }) }],
  checkpoints: [{ id: "at-the-start", location: PLACE, at: { x: 2, z: 0 } }],
  endings: [{ id: "warm", text: "ending-warm" }],
  land: {
    ground: [{ shapes: ["lane-ground"], of: "meadow" }],
    roads: [{ line: [{ x: -20, z: 0 }, { x: END + 20, z: 0 }], width: 1.6 }],
    bounds: ["lane-start", "lane-end"],
    places: { [PLACE]: { backdrop: "village-edge", light: 2.5 } },
  },
};

const { strings, land, ...lists } = joinScenes([lane]);

export default defineLevel({
  format: 1,
  id: "shirtful-placeholder",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings,
  variations: [{ id: "time", scope: "playthrough", options: ["evening"], default: "evening" }],
  ...lists,
  landscape: { seed: 5, around: "meadow", ...land },
  start: "at-the-start",
});
