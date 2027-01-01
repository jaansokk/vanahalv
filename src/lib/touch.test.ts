import { describe, expect, it } from "vitest";
import { TABLET_SIDE, phoneUpright, wantsTouch } from "./touch";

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

describe("a phone held upright", () => {
  const phone = { width: 393, height: 852 };

  it("is asked to be turned, and not once it is held sideways", () => {
    expect(phoneUpright(true, phone, true)).toBe(true);
    expect(phoneUpright(true, phone, false)).toBe(false);
    // Some phones turn the screen's own measures round with them.
    expect(phoneUpright(true, { width: 852, height: 393 }, false)).toBe(false);
    expect(phoneUpright(true, { width: 852, height: 393 }, true)).toBe(true);
  });

  it("is never a tablet, nor half of one's screen, nor a narrow window without touch", () => {
    expect(phoneUpright(true, { width: 744, height: 1133 }, true)).toBe(false);
    expect(phoneUpright(true, { width: 1133, height: 744 }, true)).toBe(false);
    expect(phoneUpright(true, { width: TABLET_SIDE, height: 960 }, true)).toBe(false);
    expect(phoneUpright(false, phone, true)).toBe(false);
  });
});
