// The whole telling, played from the stream to the bench by the level's rules alone: the shortest way
// through, one step after another, each with the state it leaves. For the level's own test, and to
// open play at any step.

import type { Id, LevelModule, LevelState, Place } from "@vanahalv/level";
import { groundBelow } from "../../../traversal/terrain";
import { checkpointsAt, locationAt } from "../../place";
import { worldTerrain } from "../../reach";
import { hazardAt, reach } from "../../state";
import { readSweeps } from "../../sweeps";
import { STONE } from "./camp";
import { BENCH, BLOCK, STUMPS } from "./clearing";
import { comes } from "./coming";
import { BANK, BOUGH, DOWN } from "./forest";
import { after, begin, does, offered, reads, sweepsWhen } from "./playing";
import { BEAM_STONE, STUMP } from "./pond";
import { STONE as BY_THE_BOOK } from "./bridge";
import { BOOK, REAL_BENCH, SMITHY } from "./smithy";

export interface Step {
  name: string;
  state: LevelState;
}

type Spot = readonly [x: number, z: number];

/** Every step of the way through `level`, in order. It throws where one can't be done, or something catches her on the way. */
export function through(level: LevelModule): Step[] {
  const steps: Step[] = [];
  let state = begin(level);
  let at: Place = { ...level.checkpoints.find((c) => c.id === level.start)!.at, location: "stream" };
  const step = (name: string) => void steps.push({ name, state });

  /** Her feet come to `to`: what arrives there happens, and what saves there saves. */
  const come = (to: Place, hangs: Id | null = null) => {
    const failed = state.kept.restored;
    state = comes(level, state, to, hangs).state;
    for (const id of checkpointsAt(level, to)) state = after(level, reach(level, state, id));
    const caught = hazardAt(level, state, { x: to.x, y: to.y ?? 0, z: to.z });
    if (caught || state.kept.restored > failed) throw new Error(`${caught?.id ?? "something"} catches her at ${to.x}, ${to.z}`);
    at = to;
  };
  /** She walks to each of `spots`, straight from one to the next. */
  const walks = (...spots: readonly Spot[]) => {
    for (const [x, z] of spots) {
      const [from, far] = [at, Math.hypot(x - at.x, z - at.z)];
      for (let gone = 0.2; gone < far + 0.2; gone += 0.2) {
        const share = Math.min(1, gone / far);
        const spot = { x: from.x + (x - from.x) * share, z: from.z + (z - from.z) * share };
        const y = groundBelow(worldTerrain(level, state.world), spot.x, spot.z, (at.y ?? 0) + 0.5);
        const location = locationAt(level.locations, spot);
        if (location === null || y < -90) throw new Error(`There is no ground at ${spot.x}, ${spot.z}`);
        come({ location, ...spot, y });
      }
    }
  };
  const act = (id: string) => void (state = does(level, state, id, at));
  const read = (book: Id) => void (state = reads(level, state, book, at));

  step("start");
  walks([BY_THE_BOOK.x, 0]);
  read("stream-book");
  step("the-five-have-come");
  walks([46, 0], [55, 0]);
  step("at-the-fire");
  walks([55.4, -6.4], [59.2, -6.4], [STONE.x - 0.9, STONE.z]);
  read("camp-book");
  step("the-plan-is-heard");
  walks([62, -5.5], [62, 0], [STUMP.x, STUMP.z + 1.4]);
  step("by-the-pond");
  act("ask-at-the-pond");
  walks([84.4, 1.6], [88.4, 1.8], [BEAM_STONE.x, BEAM_STONE.z]);
  come({ ...at, y: 1 }, "pond-beam");
  step("the-pond-is-drained");
  walks([90.2, 1.9], [93.4, 1.3], [96.2, 0.1], [STUMPS.x, STUMPS.z + 1.2]);
  act("ask-in-the-clearing");
  step("in-the-clearing");
  walks([BLOCK.x + 0.2, BLOCK.z + 0.9]);
  act("take-the-axe");
  walks([BENCH.x - 1, 0.3], [BENCH.x, BENCH.z + 0.75]);
  act("strike-the-bench");
  act("strike-it-again");
  step("the-bench-is-broken");
  walks([112, 0], [118, 0], [128.6, 0]);
  step("on-the-brow");
  // She jumps where the roots are, and hangs from the pine's limb.
  walks([134.6, 0]);
  for (let x = BOUGH.from + 0.2; x <= BANK + 0.3; x += 0.2) come({ location: "valley", x, y: BOUGH.top - 1.39, z: 0 }, "valley-bough");
  come({ location: "valley", x: BANK + 0.4, y: DOWN, z: 0 });
  step("the-five-are-gone");
  walks([178.6, 0]);
  read("shore-book");
  step("on-the-shore");
  walks([199.5, 0]);
  step("by-the-smithy");
  const inside = (x: number, z: number): Place => ({ location: "smithy-room", x: SMITHY.x + x, y: 0.06, z: SMITHY.z + z });
  at = inside(-0.95, 0.35);
  act("bore");
  act("bore");
  at = inside(BOOK.x + 0.5, BOOK.z);
  read("answer");
  step("the-tongue-is-in");
  at = inside(1, -2.1);
  act("take:nail");
  at = inside(-0.55, -1.75);
  state = does(level, state, "strike-tongue", at, sweepsWhen(level, state, (w) => offered(level, state, at, w) === "strike-tongue"));
  step("the-tongue-is-nailed");
  for (let pull = 1; pull <= 4; pull++) {
    const sweeps = sweepsWhen(level, state, () => true);
    const near = readSweeps(level, sweeps, at).tongue!.near!;
    state = does(level, state, "pull-tongue", inside(near.x - SMITHY.x, near.z - SMITHY.z + 0.4), sweeps);
    step(`pulled-${pull}`);
  }
  come({ location: "smithy-yard", x: SMITHY.x, z: SMITHY.z + 6.4 });
  step("the-five-lead-her-out");
  at = { location: "smithy-yard", x: SMITHY.x + REAL_BENCH.x, z: SMITHY.z + 5.5 };
  act("sit-down");
  step("the-end");
  return steps;
}
