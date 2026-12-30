// The hole in the box, made from a telling (ERA II 174, 221/3 (5), 1938). Its scenes are in ./mjp01100,
// one file each, and this joins them. A rough build: boxes stand in for what isn't made yet. Pending an
// expert's review of the reading.

import { defineLevel, joinScenes, type Scene } from "@vanahalv/level";
import { COMPANIONS, NAMES } from "./mjp01100/cast";
import { clearingScene } from "./mjp01100/clearing";
import { houseScene } from "./mjp01100/house";
import { lakeScene } from "./mjp01100/lake";
import { PASSAGES } from "./mjp01100/passages";
import { roomScene } from "./mjp01100/room";
import { LIGHTS } from "./mjp01100/way";
import { BASKET_STANDS, START, woodScene } from "./mjp01100/wood";

const common: Scene = {
  text: { title: ["The hole in the box", "Auk kastis"], ...NAMES },
  lights: LIGHTS,
  // She faces the boy, and the basket on her arm is on this side of her.
  checkpoints: [{ id: "at-the-start", location: "wood", at: START, yaw: 302 }],
};

const { strings, land, ...lists } = joinScenes([common, woodScene, lakeScene, clearingScene, houseScene, roomScene]);

export default defineLevel({
  format: 1,
  id: "mjp01100",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings,
  passages: PASSAGES,
  variations: [{ id: "time", scope: "playthrough", options: ["sunset"], default: "sunset" }],
  companions: COMPANIONS,
  basket: { object: "basket", hung: ["half-full", "full", "gold"], stands: BASKET_STANDS },
  ...lists,
  landscape: { seed: 11, around: "forest", ...land },
  start: "at-the-start",
});
