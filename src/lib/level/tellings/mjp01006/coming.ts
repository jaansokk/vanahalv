// What happens to Elli by where she comes, for the scenes' tests: the arrivals and the hazards, by the
// level's rules alone.

import type { Id, LevelModule, LevelState, Place } from "@vanahalv/level";
import { arrivalAt, arrive, hazardAt } from "../../state";
import { after } from "./playing";

/** What happens with Elli standing at `at`, or hanging there from `hangs` for as long as it takes, one arrival after another, each with any moment it stages over. */
export function comes(level: LevelModule, state: LevelState, at: Place, hangs: Id | null = null): { state: LevelState; happened: Id[] } {
  const happened: Id[] = [];
  for (let s = state; ; ) {
    const next = arrivalAt(level, s, at, hangs === null, hangs === null ? null : { shape: hangs, time: Infinity, still: true });
    // A failure put her back at the checkpoint, away from here.
    if (!next || happened.length > 5) return { state: s, happened };
    const before = s.kept.restored;
    s = after(level, arrive(level, s, next.id, at));
    happened.push(next.id);
    if (s.kept.restored > before) return { state: s, happened };
  }
}

/** The state once she has come to each of `places` in turn. */
export const goes = (level: LevelModule, state: LevelState, ...places: Place[]): LevelState => places.reduce((s, at) => comes(level, s, at).state, state);

/** Whether anything catches her or fails her at `at`. */
export const caught = (level: LevelModule, state: LevelState, at: Place): boolean =>
  hazardAt(level, state, { x: at.x, y: at.y ?? 0, z: at.z }) !== null || comes(level, state, at).state.kept.restored > state.kept.restored;
