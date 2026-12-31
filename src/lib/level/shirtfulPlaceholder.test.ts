// The stand-in for a level that is still being built: all it has to do is come to its end.
import { describe, expect, it } from "vitest";
import level, { EMBERS } from "./fixtures/shirtful-placeholder.level";
import { begin, does, offered } from "./playTesting";

describe("the placeholder of A shirtful of fire", () => {
  it("ends once Elli has warmed her hands, and offers that nowhere near its start", () => {
    const by = { location: "lane", x: EMBERS.x, z: 0 };
    expect(offered(level, begin(level), { location: "lane", x: 2, z: 0 })).toBeNull();
    expect(offered(level, begin(level), by)).toBe("warm-hands");
    expect(does(level, begin(level), "warm-hands", by).world.ending).toBe("warm");
  });
});
