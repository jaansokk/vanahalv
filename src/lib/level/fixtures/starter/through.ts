// The whole level by its rules alone: the shortest way from its start to its end. Its test, the check of
// names and the check of the edges all play this, and so can whoever wants to open the level at a step.

import type { LevelModule } from "@vanahalv/level";
import { playthrough, type Passed } from "../../playTesting";
import { PLANKS } from "./field";
import { BENCH } from "./lane";

export function through(level: LevelModule): Passed[] {
  const { step, walks, act, passed } = playthrough(level);
  step("start");
  walks([PLANKS.x - 0.4, PLANKS.z - 0.7]);
  act("lay-the-planks");
  step("the-ditch-is-bridged");
  walks([PLANKS.x - 0.4, 0], [32, 0]);
  step("on-the-lane");
  walks([BENCH.x, 0]);
  act("sit-down");
  step("the-end");
  return passed;
}
