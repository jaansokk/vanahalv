import { describe, expect, it } from "vitest";
import { endingOf, recordVisit } from "./ending";
import { FIXTURE_SCENES } from "./fixtures";

describe("endingOf", () => {
  it("reads a final tale at distance zero as reaching the goal, even on the last jump", () => {
    expect(endingOf(0, { used: 2, cap: 5 })).toBe("goal");
    expect(endingOf(0, { used: 5, cap: 5 })).toBe("goal");
  });

  it("reads the last jump away from the goal as running out of jumps", () => {
    expect(endingOf(1.4, { used: 5, cap: 5 })).toBe("out_of_jumps");
    expect(endingOf(null, { used: 5, cap: 5 })).toBe("out_of_jumps");
  });

  it("reads any other end, such as leaving the quest, as an end", () => {
    expect(endingOf(2.2, { used: 3, cap: 5 })).toBe("ended");
    expect(endingOf(undefined, null)).toBe("ended");
  });
});

describe("recordVisit", () => {
  const forest = FIXTURE_SCENES["fx-forest"]!;
  const road = FIXTURE_SCENES["fx-road"]!;
  const castle = FIXTURE_SCENES["fx-castle"]!;

  it("lists each tale once, in order, with its place and archive reference", () => {
    let walk = recordVisit([], 0, forest);
    walk = recordVisit(walk, 0, forest);
    walk = recordVisit(walk, 1, road);
    expect(walk).toEqual([
      { index: 0, place: forest.episode.place_en, archiveRef: forest.episode.archive_ref },
      { index: 1, place: road.episode.place_en, archiveRef: road.episode.archive_ref },
    ]);
  });

  it("drops what came after when a walk starts over", () => {
    const walk = recordVisit(recordVisit(recordVisit([], 0, forest), 1, road), 0, castle);
    expect(walk.map((v) => v.archiveRef)).toEqual([castle.episode.archive_ref]);
  });
});
