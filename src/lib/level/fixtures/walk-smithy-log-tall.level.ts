// Tries the tall log smithy (../../walkIn/smithyLogTall.ts), with a board in its hatch, an auger in
// the board and something large asleep behind the wall. Boring goes on step by step, for the poses to
// be seen from inside and out. Nothing here comes from a tale.

import { placeMade } from "../../made/place";
import type { LevelModule } from "../contract";
import { walkLevel } from "../walkLevel";

const walk = walkLevel("smithy_log_tall");
const FLOOR = 0.06;
/** The wall's inner face and its outer one, which the yard has at -x. */
const [INSIDE, OUTSIDE] = [-1.93, -2.21];

const things = [
  placeMade("bored-board", { id: "board", name: "board", location: "yard-smithy", at: { x: INSIDE, z: 0, y: FLOOR }, yaw: 90 }),
  placeMade("auger-standing", { id: "auger", name: "auger", location: "yard-smithy", at: { x: INSIDE, z: 0, y: FLOOR }, yaw: 90 }),
  placeMade("old-devil", { id: "heap", name: "heap", location: "yard", at: { x: OUTSIDE - 1.4, z: 0 }, yaw: 90 }),
  placeMade("short-bench", { id: "bench", name: "bench", location: "yard", at: { x: 5, z: 7 } }),
];

/** What the board, the auger and the heap are like, one step after another. */
const STEPS = [
  ["whole", "standing", "asleep"],
  ["begun", "turned", "asleep"],
  ["halfway", "deep", "asleep"],
  ["through", "fallen", "asleep"],
  ["eyed", "fallen", "peering"],
  ["eyed", "fallen", "leaning"],
  ["dark", "fallen", "tongue"],
  ["cracked", "fallen", "straining"],
  ["split", "fallen", "slammed"],
  ["burst", "fallen", "broken"],
] as const;

const level: LevelModule = {
  ...walk,
  strings: { en: { ...walk.strings.en, board: "the board", auger: "the auger", heap: "the heap of branches", bench: "the bench", on: "Go on" } },
  // Further off than a room is seen from as a rule, so that what comes over the wall is in the picture.
  locations: walk.locations.map((l) => (l.id === "yard-smithy" ? { ...l, distance: 1 } : l)),
  objects: [...walk.objects!, ...things.map((t) => t.object)],
  shapes: [...walk.shapes!, ...things.flatMap((t) => t.shapes)],
  interactions: [
    ...walk.interactions!,
    {
      id: "go-on",
      target: { place: { location: "yard-smithy", x: 0.4, z: 0.8, y: 0.8 } },
      prompt: "on",
      reach: 1.8,
      act: ({ world }) => {
        const now = STEPS.findIndex(([b, , h]) => b === (world.objects.board?.state ?? "whole") && h === (world.objects.heap?.state ?? "asleep"));
        const [board, auger, heap] = STEPS[(now + 1) % STEPS.length]!;
        return { objects: { board: { state: board }, auger: { state: auger }, heap: { state: heap } } };
      },
    },
  ],
};

export default level;
