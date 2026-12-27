import { describe, expect, it } from "vitest";
import { PEOPLE, THINGS } from "./catalogue";
import { readReview } from "./review";

describe("readReview", () => {
  it("shows an asset from the front and the side, in a plain light, unless asked otherwise", () => {
    expect(readReview("?made=splitting-bench")).toEqual({ ids: ["splitting-bench"], look: "own", time: "daytime", views: ["three"], shows: [null], frames: 0, at: null, turn: 0, elli: null, zoom: 1, look_at: null });
  });
  it("reads the panes, the light, what it does and who stands by", () => {
    expect(readReview("?made=splitting-bench&views=iso,lane,nowhere&look=game&time=night&show=whole,split&frames=6&turn=90&elli=holds&zoom=2&target=0,1,0.5")).toMatchObject({
      views: ["iso", "lane"], look: "game", time: "night", shows: ["whole", "split"], frames: 6, turn: 90, elli: "holds", zoom: 2, look_at: [0, 1, 0.5],
    });
    expect(readReview("?made=splitting-bench&elli").elli).toBe("beside");
  });
  it("shows everything for all, and nothing for a name it doesn't know", () => {
    expect(readReview("?made=all").ids).toHaveLength(PEOPLE.length + THINGS.length);
    expect(readReview("?made=nothing").ids).toEqual([]);
  });
});
