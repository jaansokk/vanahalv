// The shore by the level's rules: that nothing on it has to be done, and that whoever walks on along
// the water comes to the smithy with all that was solved before.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import { groundBelow, terrainOf } from "../../../traversal/terrain";
import { keys, play, seconds, simOn } from "../../../traversal/testing";
import level from "../mjp01006.level";
import { checkpointsAt } from "../../place";
import { applyOutcome, arrivalAt, arrive, hazardAt, objective, reach } from "../../state";
import { FLATS, FOOTPRINTS, SHORE } from "./forest";
import { after, begin, does, offered, reads, resumed } from "./playing";
import { FIVE } from "./six";
import { SEAM } from "./way";

const terrain = terrainOf(level);
const at = (x: number): Required<Place> => ({ location: "shore", x, y: groundBelow(terrain, x, 0, 2), z: 0 });

// She comes from the valley alone.
const START = after(
  level,
  applyOutcome(level, begin(level, { companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "away" as const }])), objects: Object.fromEntries(FOOTPRINTS.map((id) => [id, { state: "rest" }])) }), { solve: "forest-crossed", checkpoint: "valley-far-side" }, null, "before"),
);

/** She walks along the lane from one place to another, and nothing else. */
function walks(s: LevelState, from: number, to: number): LevelState {
  for (let x = from; x <= to; x += 0.2) {
    for (let now = arrivalAt(level, s, at(x), true); now; now = arrivalAt(level, s, at(x), true)) s = after(level, arrive(level, s, now.id, at(x)));
    for (const id of checkpointsAt(level, at(x))) s = after(level, reach(level, s, id));
    expect(hazardAt(level, s, at(x))).toBeNull();
  }
  return s;
}

describe("the lake's shore", () => {
  it("can be passed by, with nothing done", () => {
    const s = walks(START, SHORE, 188);
    expect(s.world.arrived).toEqual(expect.arrayContaining(["at-the-shore", "shore-knocking"]));
    expect(s.checkpoint).toBe("shore-last");
    expect(s.world.solved).toEqual(START.world.solved);
    expect(objective(level, s)).toBe(objective(level, START));
    expect(resumed(level, s).world).toEqual(s.world);
  });

  it("saves as she comes out on the sand", () => {
    expect(walks(START, SHORE, 171).checkpoint).toBe("shore-first");
  });

  it("has a book to read on its stone, as often as she likes, and it changes nothing else", () => {
    const s = walks(START, SHORE, 178.6);
    expect(offered(level, s, at(178.6))).toBe("read:shore-book");
    const read = reads(level, s, "shore-book", at(178.6));
    expect(read.kept.passages).toEqual(expect.arrayContaining(["into-a-lake", "the-ruffe"]));
    expect(read.world.solved).toEqual(s.world.solved);
    expect(offered(level, read, at(178.6))).toBe("read:shore-book");
  });

  it("lets her knock back at the print, once the five are gone, and changes nothing by it", () => {
    const s = walks(START, SHORE, 175);
    expect(offered(level, s, at(175))).toBe("shore-knock");
    expect(does(level, s, "shore-knock", at(175)).world).toEqual(s.world);
    expect(offered(level, begin(level), at(175))).toBeNull();
    // Nobody knocks once they are out.
    const out = after(level, applyOutcome(level, s, { solve: "brothers-out" }, null, "before"));
    expect(offered(level, out, at(175))).toBeNull();
  });

  it("doesn't take the place she is put back in from her, when she comes back this way from the smithy", () => {
    const s = after(level, applyOutcome(level, walks(START, SHORE, 188), { checkpoint: "by-the-book" }, null, "before"));
    expect(walks(s, 171, 188).checkpoint).toBe("by-the-book");
  });

  it("is one way from the flats to the yard at height 0, walked without a jump", () => {
    const w = simOn(terrain, { x: SHORE - 2, y: FLATS, z: 0 }, "side", { x: 1, z: 0 });
    for (let i = 0; i < seconds(40) && w.feet.x < 191; i++) play(w, keys("KeyD"), 1);
    expect(w.feet.x).toBeGreaterThan(190.9);
    expect(w.feet.y).toBeCloseTo(0, 1);
    for (let x: number = SEAM.yard - 5; x <= SEAM.yard + 5; x += 0.5) expect(groundBelow(terrain, x, 0, 2)).toBeCloseTo(0, 2);
  });
});
