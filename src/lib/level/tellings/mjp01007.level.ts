// A shirtful of fire, made from a telling (ERA II 173, 126,127/9 (2), 1938). Its scenes are in
// ./mjp01007, one file each, and this joins them. Pending an expert's review of the reading, and of both
// endings, neither of which is the telling's.

import { defineLevel, joinScenes, type Scene } from "@vanahalv/level";
import { COMPANIONS, NAMES } from "./mjp01007/cast";
import { feastScene } from "./mjp01007/feast";
import { fieldScene } from "./mjp01007/field";
import { hintsScene, TIMING } from "./mjp01007/hints";
import { COUNTRY, landScene } from "./mjp01007/land";
import { laneScene } from "./mjp01007/lane";
import { PASSAGES } from "./mjp01007/passages";
import { richScene } from "./mjp01007/rich";
import { roomScene } from "./mjp01007/room";
import { LIGHTS } from "./mjp01007/way";
import { yardScene } from "./mjp01007/yard";

const common: Scene = { text: { title: ["A shirtful of fire", "Särgitäis tuld"], ...NAMES }, lights: LIGHTS };

const { strings, land, ...lists } = joinScenes([common, roomScene, yardScene, richScene, laneScene, fieldScene, feastScene, hintsScene, landScene]);

/** The order in which they are solved, whichever scene each belongs to. */
const ORDER = ["woken", "door-open", "rail-up", "refused", "asked", "gift", "rail-home", "coals-down", "fire-lit", "new-house", "first-bowl", "enough", "guests-in", "confided", "rail-for-him", "second-gift"];

export default defineLevel({
  format: 1,
  id: "mjp01007",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings,
  passages: PASSAGES,
  variations: [{ id: "time", scope: "playthrough", options: ["evening"], default: "evening" }],
  companions: COMPANIONS,
  ...lists,
  encounters: ORDER.map((id) => lists.encounters!.find((e) => e.id === id)!),
  guidance: { ...lists.guidance!, timing: TIMING },
  landscape: { ...COUNTRY, ...land },
  detail: true,
  start: "at-the-start",
});
