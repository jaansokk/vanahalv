import { afterEach, describe, expect, it } from "vitest";
import { CHILD, FIGURES, GROWN, WEIGHTS, figureOf, readKit, readWeight } from "./figure";
import { ADULT, ELLI, HEIGHT, body, bodyOf, paced, setBody, sized } from "./traversal/body";

afterEach(() => setBody(ELLI.scale));

describe("Elli", () => {
  it("is a child of six in a nightgown, 1.15 m tall", () => {
    expect(CHILD).toEqual({ id: "child", age: 6, height: 1.15, outfit: "nightgown" });
    expect(CHILD.height).toBe(HEIGHT);
    expect(figureOf("child")).toBe(CHILD);
  });

  it("has the grown Elli beside her to draw, in her dark clothes, the taller first", () => {
    expect(GROWN.age).toBeNull();
    expect(GROWN.height).toBeCloseTo(1.66);
    expect(GROWN.outfit).toBe("dark");
    expect(figureOf("grown")).toBe(GROWN);
    expect(FIGURES).toEqual([GROWN, CHILD]);
  });

  it("has the fuller build, and the line-up page's address can ask for the slight one to compare", () => {
    expect([...WEIGHTS]).toEqual(["fuller", "slight"]);
    expect(readWeight("?figures")).toBe("fuller");
    expect(readWeight("?figures&weight=slight")).toBe("slight");
    expect(readWeight("?figures&weight=fuller")).toBe("fuller");
    expect(readWeight("?figures&weight=heavy")).toBe("fuller");
  });

  it("plays her own clips, and the line-up page's address can ask for the kit's to compare", () => {
    expect(readKit("?figures")).toBe(false);
    expect(readKit("?figures&gait=kit")).toBe(true);
    expect(readKit("?figures&gait=child")).toBe(false);
  });
});

describe("the body in play", () => {
  it("is Elli's from the start, with nothing to choose it: a capsule 1.15 m tall and 0.19 m in radius", () => {
    expect(body).toEqual(ELLI);
    expect(body.height).toBeCloseTo(1.15);
    expect(body.radius).toBeCloseTo(0.194, 3);
    expect(body.center).toBeCloseTo(0.575);
    expect(body.scale).toBeCloseTo(1.15 / 1.66);
  });

  it("is the grown Elli's capsule in proportion, which the rules' lengths are written for", () => {
    expect(ADULT.height).toBeCloseTo(1.66);
    expect(ADULT.radius).toBeCloseTo(0.28);
    expect(ADULT.scale).toBe(1);
    expect(ELLI.radius / ADULT.radius).toBeCloseTo(ELLI.height / ADULT.height);
  });

  it("keeps every length in proportion", () => {
    const half = bodyOf(0.5);
    expect(half.height).toBeCloseTo(ADULT.height / 2);
    expect(half.radius).toBeCloseTo(ADULT.radius / 2);
    expect(half.center).toBeCloseTo(half.half + half.radius);
  });

  it("sizes the grown Elli's lengths with her height and paces her speeds with its square root", () => {
    // For Elli: the grown Elli's 1.3 m/s walk is 1.08, and her 5.6 m/s take-off 4.66.
    expect(sized(1.66)).toBeCloseTo(1.15);
    expect(paced(1.3)).toBeCloseTo(1.082, 3);
    expect(paced(5.6)).toBeCloseTo(4.661, 3);
    setBody(0.64);
    expect(sized(1.3)).toBeCloseTo(0.832);
    expect(paced(5)).toBeCloseTo(4);
    // A jump's height goes with the square of the speed she leaves the ground at, so with her size.
    expect(paced(5.6) ** 2 / 5.6 ** 2).toBeCloseTo(0.64);
  });

  it("can be set to the grown Elli's for a test of a rule in her numbers, exactly", () => {
    setBody(ADULT.scale);
    expect(body).toEqual(ADULT);
    expect(sized(1.3)).toBe(1.3);
    expect(paced(5.6)).toBe(5.6);
    setBody(ELLI.scale);
    expect(body).toEqual(ELLI);
  });
});
