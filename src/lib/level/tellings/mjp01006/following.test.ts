// The five keep up with Elli whatever way she takes: behind a stone, through a gap only she fits
// through, round a bush and back again. Over every scene seen from above that the level has, as it
// is built now, so that a stone or a bush put somewhere else is tried too.
import { describe, expect, it } from "vitest";
import level from "../mjp01006.level";
import { COMPANIONS } from "../../companions";
import { outing, strolls } from "../../companionsTesting";
import type { LevelState } from "../../contract";
import { FIVE } from "./six";
import { through } from "./through";

const steps = through(level);
const places = level.locations.filter((l) => l.view === "iso").map((l) => l.id);
const checkpointIn = (id: string, s: LevelState) => level.checkpoints.find((c) => c.id === s.checkpoint)!.location === id;
/** The last step of the way through that is kept in `place`, with all five going with her, wherever the telling has them then. */
function stepIn(place: string): LevelState | null {
  const last = steps.filter((s) => checkpointIn(place, s.state) && s.state.world.ending === null).at(-1);
  if (!last) return null;
  const companions = Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }]));
  return { ...last.state, world: { ...last.state.world, companions } };
}

describe("the five, walking behind Elli", () => {
  it("are tried in every scene seen from above", () => {
    expect(places.length).toBeGreaterThan(2);
    expect(places.filter((id) => stepIn(id) !== null).length).toBeGreaterThan(2);
  });

  it.each(places.filter((id) => stepIn(id) !== null))("never stay stuck, nor run, in: %s", { timeout: 240_000 }, (place) => {
    const state = stepIn(place)!;
    const { area } = level.locations.find((l) => l.id === place)!;
    for (const seed of [1, 4, 8]) {
      const o = outing(level, state.checkpoint, 1.6, { ...state });
      let fastest = 0;
      o.watch = () => void (fastest = Math.max(fastest, ...o.company.walkers.map((w) => w.speed)));
      expect(strolls(o, area, seed, 5)).toEqual([]);
      expect(o.wrong).toEqual([]);
      expect(fastest).toBeLessThan(COMPANIONS.brisk * 1.1);
      expect(o.company.file).toHaveLength(FIVE.length);
    }
  });
});
