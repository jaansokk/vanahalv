// Room for six, the first level made from a telling (ERA II 174, 160/4 (18), 1937). Its scenes are in
// ./mjp01006, one file each, and this joins them. Pending an expert's review of the reading.

import { defineLevel } from "@vanahalv/level";
import { bridgeScene, START } from "./mjp01006/bridge";
import { campScene } from "./mjp01006/camp";
import { clearingScene } from "./mjp01006/clearing";
import { forestScene } from "./mjp01006/forest";
import { PASSAGES } from "./mjp01006/passages";
import { CULVERT, pondScene } from "./mjp01006/pond";
import { join, type Scene } from "./mjp01006/scene";
import { shoreScene } from "./mjp01006/shore";
import { COMPANIONS, NAMES } from "./mjp01006/six";
import { smithyScene } from "./mjp01006/smithy";
import { LIGHTS } from "./mjp01006/way";

const common: Scene = {
  text: {
    title: ["Room for six", "Ruumi kuuele"],
    book: ["a book", "raamat"],
    strike: ["Strike", "Löö"],
    "too-heavy": ["It is too heavy for Elli.", "See on Elli jaoks liiga raske."],
    ...NAMES,
  },
  lights: LIGHTS,
  checkpoints: [{ id: "at-the-start", location: "stream", at: START }],
};

const { strings, land, ...lists } = join([common, bridgeScene, campScene, pondScene, clearingScene, forestScene, shoreScene, smithyScene]);

export default defineLevel({
  format: 1,
  id: "mjp01006",
  // Revision 2 is the second build: every scene was laid out afresh, so a save from the first is set aside.
  // Revision 3 has a culvert by the pond, which an older save knows nothing of.
  revision: 3,
  restores: [{ from: 2, upgrade: (world) => ({ ...world, objects: { ...world.objects, culvert: CULVERT } }) }],
  title: "title",
  languages: ["en", "et"],
  strings,
  passages: PASSAGES,
  variations: [{ id: "time", scope: "playthrough", options: ["evening"], default: "evening" }],
  companions: COMPANIONS,
  ...lists,
  landscape: { seed: 6, around: "meadow", ...land },
  facts: { alone: false, tongue: false, pulls: 0, gathered: false },
  start: "at-the-start",
});
