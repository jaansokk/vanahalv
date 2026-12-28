// The starter: the smallest level that has everything a level made from a telling needs, to copy and
// fill in (see ../AUTHORS.md). Nothing here comes from a tale. A boy waits where a ditch crosses the
// path. Elli lays planks over it, he comes with her, the camera turns onto a lane, and they sit down on
// a bench at its end. The scenes are in ./starter, one file each, and this joins them.

import { defineLevel, joinScenes, type Scene } from "@vanahalv/level";
import { COMPANIONS, NAMES } from "./starter/cast";
import { fieldScene, START } from "./starter/field";
import { laneScene } from "./starter/lane";
import { PASSAGES } from "./starter/passages";
import { LIGHTS } from "./starter/way";

/** What belongs to no one scene. */
const common: Scene = {
  text: { title: ["Starter (invented)", "Algus (välja mõeldud)"], ...NAMES },
  lights: LIGHTS,
  checkpoints: [{ id: "at-the-start", location: "field", at: START }],
};

const { strings, land, ...lists } = joinScenes([common, fieldScene, laneScene]);

export default defineLevel({
  format: 1,
  id: "starter",
  // Raise it when a change could break a save, and say in `restores` what an older one needs.
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings,
  passages: PASSAGES,
  variations: [{ id: "time", scope: "playthrough", options: ["evening"], default: "evening" }],
  companions: COMPANIONS,
  ...lists,
  landscape: { seed: 1, around: "meadow", ...land },
  start: "at-the-start",
});
