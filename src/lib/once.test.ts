import { describe, expect, it } from "vitest";
import { onceFor } from "./once";

describe("what is worked out once", () => {
  it("is the same each time for the same thing, and its own for another", () => {
    let times = 0;
    const doubled = onceFor((of: { n: number }) => (times++, [of.n * 2]));
    const [a, b] = [{ n: 1 }, { n: 1 }];
    expect(doubled(a)).toBe(doubled(a));
    expect(doubled(b)).toEqual([2]);
    expect(doubled(b)).not.toBe(doubled(a));
    expect(times).toBe(2);
  });

  it("is kept also where there is nothing", () => {
    let times = 0;
    const none = onceFor((_: object) => void times++);
    const of = {};
    none(of);
    none(of);
    expect(times).toBe(1);
  });
});
