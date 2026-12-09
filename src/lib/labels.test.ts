import { describe, expect, it } from "vitest";
import { LABEL_EDGE, keepOnAxis, keepOnScreen } from "./labels";

describe("keepOnAxis", () => {
  // A screen 1440 wide, a label 200 wide, 16 kept from each edge.
  const x = (a: number) => keepOnAxis(a, 100, 1440, 16, 16);

  it("leaves a label in the middle of the screen where its anchor is", () => {
    expect(x(720)).toBe(720);
    expect(x(116)).toBe(116);
  });

  it("stops a label at the edge while its anchor is on screen, so it shows whole", () => {
    expect(x(40)).toBe(116);
    expect(x(0)).toBe(116);
    expect(x(1430)).toBe(1324);
    expect(x(1440)).toBe(1324);
  });

  it("holds a label at the edge while its anchor is less than the label's half and the margin past it", () => {
    expect(x(-116)).toBe(116);
    expect(x(1556)).toBe(1324);
  });

  it("moves a label off with its anchor once the anchor is farther past, without a jump", () => {
    expect(x(-117)).toBe(115);
    expect(x(-400)).toBe(-168);
    expect(x(1557)).toBe(1325);
    for (const a of [-116.001, 1556.001]) expect(Math.abs(x(a) - x(Math.round(a)))).toBeLessThan(0.01);
  });

  it("centres a label wider than the screen between the edges", () => {
    expect(keepOnAxis(30, 300, 500, 16, 16)).toBe(250);
  });
});

describe("keepOnScreen", () => {
  it("keeps clear of the title and the menu button at the top", () => {
    const size = { width: 1920, height: 1080 };
    expect(keepOnScreen({ x: 960, y: 10 }, { x: 80, y: 18 }, size)).toEqual({ x: 960, y: LABEL_EDGE.top + 18 });
    expect(keepOnScreen({ x: 1910, y: 1075 }, { x: 80, y: 18 }, size)).toEqual({ x: 1920 - LABEL_EDGE.side - 80, y: 1080 - LABEL_EDGE.bottom - 18 });
  });
});
