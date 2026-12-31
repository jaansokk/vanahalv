// Finds the saves of a level where Elli is lost while she only stands there: where a press set off
// something that goes by itself to a loss, and the save came after the press, she is put back into it, and
// lost again, for ever. ./tellings.saves.test.ts runs it over every level made from a telling.

import type { LevelModule, Place } from "./contract";
import { caught, comes, resumed, stopsOn } from "./playTesting";

/** For how long she stands still at each save, in seconds of play. */
export const STANDS = 600;

/** Each save on the way `through` a level where something fails her though she does nothing, in a line for a person. */
export function lostAtSaves(level: LevelModule, through: (level: LevelModule) => unknown): string[] {
  const seen = new Set<string>();
  return stopsOn(level, through).flatMap(({ state, after }) => {
    const save = JSON.stringify([state.checkpoint, state.saved]);
    if (seen.has(save)) return [];
    seen.add(save);
    const back = resumed(level, state);
    if (back.world.ending !== null) return [];
    const { location, at } = level.checkpoints.find((c) => c.id === back.checkpoint)!;
    const there: Place = { location, ...at };
    const stood = comes(level, back, there, { stays: STANDS });
    const lost = stood.state.kept.restored > back.kept.restored;
    if (!lost && !caught(level, back, there)) return [];
    return [`${back.checkpoint}, ${after ? `first after "${after}"` : "from the start"}: ${lost ? stood.happened.at(-1) : "a hazard"} loses her while she only stands there`];
  });
}
