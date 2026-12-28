// The whole telling, played from the stream to the bench by the level's rules alone: the shortest way
// through, one step after another, each with the state it leaves. For the level's own test, and to
// open play at any step.

import { readSweeps, type LevelModule, type Place } from "@vanahalv/level";
import { offered, playthrough, sweepsWhen, type Passed } from "../../playTesting";
import { STONE as BY_THE_BOOK } from "./bridge";
import { STONE } from "./camp";
import { BENCH, BLOCK, STUMPS } from "./clearing";
import { BANK, BOUGH, DOWN } from "./forest";
import { BEAM_STONE, STUMP } from "./pond";
import { BOOK, REAL_BENCH, SMITHY } from "./smithy";

/** Every step of the way through `level`, in order. It throws where one can't be done, or something catches her on the way. */
export function through(level: LevelModule): Passed[] {
  const her = playthrough(level);
  const { step, come, walks, act, read } = her;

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
  come({ ...her.at, y: 1 }, { hangs: "pond-beam" });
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
  for (let x = BOUGH.from + 0.2; x <= BANK + 0.3; x += 0.2) come({ location: "valley", x, y: BOUGH.top - 1.39, z: 0 }, { hangs: "valley-bough" });
  come({ location: "valley", x: BANK + 0.4, y: DOWN, z: 0 });
  step("the-five-are-gone");
  walks([178.6, 0]);
  read("shore-book");
  step("on-the-shore");
  walks([199.5, 0]);
  step("by-the-smithy");
  const inside = (x: number, z: number): Place => ({ location: "smithy-room", x: SMITHY.x + x, y: 0.06, z: SMITHY.z + z });
  her.at = inside(-0.95, 0.35);
  act("bore");
  act("bore");
  her.at = inside(BOOK.x + 0.5, BOOK.z);
  read("answer");
  step("the-tongue-is-in");
  her.at = inside(1, -2.1);
  act("take:nail");
  her.at = inside(-0.55, -1.75);
  act("strike-tongue", sweepsWhen(level, her.state, (w) => offered(level, her.state, her.at, w) === "strike-tongue"));
  step("the-tongue-is-nailed");
  for (let pull = 1; pull <= 4; pull++) {
    const sweeps = sweepsWhen(level, her.state, () => true);
    const near = readSweeps(level, sweeps, her.at).tongue!.near!;
    her.at = inside(near.x - SMITHY.x, near.z - SMITHY.z + 0.4);
    act("pull-tongue", sweeps);
    step(`pulled-${pull}`);
  }
  come({ location: "smithy-yard", x: SMITHY.x, z: SMITHY.z + 6.4 });
  step("the-five-lead-her-out");
  her.at = { location: "smithy-yard", x: SMITHY.x + REAL_BENCH.x, z: SMITHY.z + 5.5 };
  act("sit-down");
  step("the-end");
  return her.passed;
}
