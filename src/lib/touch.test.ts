import { describe, expect, it } from "vitest";
import { wantsTouch } from "./touch";

describe("the touch controls", () => {
  it("show on a device whose main pointer is a finger, and not with a mouse", () => {
    expect(wantsTouch({ touchPoints: 5, coarse: true, param: null })).toBe(true);
    expect(wantsTouch({ touchPoints: 0, coarse: false, param: null })).toBe(false);
    // A touch screen on a laptop, used with a mouse, keeps the keys.
    expect(wantsTouch({ touchPoints: 10, coarse: false, param: null })).toBe(false);
  });

  it("follow ?touch to check them, or ?touch=0 to hide them", () => {
    expect(wantsTouch({ touchPoints: 0, coarse: false, param: "" })).toBe(true);
    expect(wantsTouch({ touchPoints: 5, coarse: true, param: "0" })).toBe(false);
  });
});
