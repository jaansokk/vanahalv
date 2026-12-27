// Room for six, the first level made from a telling (ERA II 174, 160/4 (18), 1937). Its scenes are in
// ./mjp01006, one file each, and this joins them. Pending an expert's review of the reading.

import { defineLevel } from "@vanahalv/level";
import { PASSAGES } from "./mjp01006/passages";
import { join, type Scene } from "./mjp01006/scene";
import { COMPANIONS, NAMES } from "./mjp01006/six";
import { SMITHY, smithyScene } from "./mjp01006/smithy";

const common: Scene = {
  text: {
    title: ["Room for six", "Ruumi kuuele"],
    book: ["a book", "raamat"],
    strike: ["Strike", "Löö"],
    ...NAMES,
  },
  // Rough ground until the landscape stands on it.
  shapes: [{ id: "ground", at: [SMITHY.x, -0.5, SMITHY.z], size: [60, 1, 60], colour: "#4f5140" }],
};

const { strings, ...lists } = join([common, smithyScene]);

export default defineLevel({
  format: 1,
  id: "mjp01006",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings,
  // Only what the scenes built so far show.
  passages: PASSAGES.filter(({ id, after }) => (after && "solved" in after ? lists.encounters?.some((e) => e.id === after.solved) : lists.books?.some((b) => b.passages.includes(id)))),
  variations: [{ id: "time", scope: "playthrough", options: ["night"], default: "night" }],
  companions: COMPANIONS,
  ...lists,
  facts: { tongue: false, pulls: 0 },
  start: "by-the-smithy",
});
