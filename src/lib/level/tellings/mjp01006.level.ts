// Room for six, the first level made from a telling (ERA II 174, 160/4 (18), 1937). Its scenes are in
// ./mjp01006, one file each, and this joins them. Pending an expert's review of the reading.

import { defineLevel } from "@vanahalv/level";
import { bridgeScene } from "./mjp01006/bridge";
import { campScene } from "./mjp01006/camp";
import { clearingScene } from "./mjp01006/clearing";
import { forestScene } from "./mjp01006/forest";
import { PASSAGES } from "./mjp01006/passages";
import { pondScene } from "./mjp01006/pond";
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
  checkpoints: [{ id: "at-the-start", location: "stream", at: { x: 4, z: 0 } }],
};

const { strings, land, ...lists } = join([common, bridgeScene, campScene, pondScene, clearingScene, forestScene, shoreScene, smithyScene]);

export default defineLevel({
  format: 1,
  id: "mjp01006",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings,
  // Only what the scenes built so far show.
  passages: PASSAGES.filter(({ id, after }) => (after && "solved" in after ? lists.encounters?.some((e) => e.id === after.solved) : lists.books?.some((b) => b.passages.includes(id)))),
  variations: [{ id: "time", scope: "playthrough", options: ["sunset"], default: "sunset" }],
  companions: COMPANIONS,
  ...lists,
  landscape: { seed: 6, around: "meadow", ...land },
  facts: { tongue: false, pulls: 0 },
  start: "at-the-start",
});
