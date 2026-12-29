// The field by the level's rules, in order and out of it. Each scene has a test like this beside it.
import { describe, expect, it } from "vitest";
import type { Place } from "@vanahalv/level";
import { begin, caught, comes, does, offered } from "../../playTesting";
import level from "../starter.level";
import { PLANKS } from "./field";
import { BENCH } from "./lane";

const START = begin(level);
const BY_THE_PLANKS: Place = { location: "field", x: PLANKS.x - 0.4, z: PLANKS.z - 0.7 };
const FAR_SIDE: Place = { location: "field", x: 20, z: 0 };
const BY_THE_BENCH: Place = { location: "lane", x: BENCH.x, z: 0 };
const laid = () => does(level, START, "lay-the-planks", BY_THE_PLANKS);

describe("the field", () => {
  it("lets her lay the planks once, and the boy comes with her", () => {
    const s = laid();
    expect([s.world.objects.planks!.state, s.world.companions?.boy?.doing, s.checkpoint]).toEqual(["across", "following", "by-the-ditch"]);
    expect(offered(level, s, BY_THE_PLANKS)).toBeNull();
  });

  it("puts her back when she falls into the ditch, and not while she is on the planks", () => {
    expect(caught(level, START, { location: "field", x: 14, z: 0, y: -1.1 })).toBe(true);
    expect(caught(level, laid(), { location: "field", x: 14, z: 0, y: 0.1 })).toBe(false);
  });

  it("turns to night as she walks on, once", () => {
    const over = comes(level, laid(), FAR_SIDE);
    expect(over.happened).toEqual(["over-the-ditch"]);
    expect(comes(level, over.state, FAR_SIDE).happened).toEqual([]);
  });
});

describe("the bench", () => {
  it("is offered only once the boy is there too", () => {
    expect(offered(level, laid(), BY_THE_BENCH, undefined, { boy: { location: "lane", x: 34, z: 0 } })).toBeNull();
    expect(offered(level, laid(), BY_THE_BENCH)).toBe("sit-down");
  });
});
