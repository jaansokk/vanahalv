import { afterEach, describe, expect, it } from "vitest";
import { BUILDS, BUILDS_READY, DEFAULT_CHOICE, FIGURES, FIGURE_LEVEL, figureStore, nextBuild, nextFigure, readChoice, statureOf, switchShown, writeChoice } from "./figure";
import { ADULT, asAdult, body, bodyOf, paced, setBody, sized } from "./traversal/body";

afterEach(() => {
  figureStore.set(DEFAULT_CHOICE);
  setBody(1);
});

describe("the figures", () => {
  it("are the grown Elli and a child at 10, 8 and 6, tallest first", () => {
    expect(FIGURES.map((f) => f.age)).toEqual([null, 10, 8, 6]);
    const heights = FIGURES.map((f) => f.height);
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
    expect(heights[0]).toBeCloseTo(1.66);
    expect(heights[3]).toBeCloseTo(1.15);
  });

  it("stand in proportion to the grown Elli", () => {
    expect(statureOf("adult")).toBe(1);
    expect(statureOf("child-6")).toBeCloseTo(1.15 / 1.66);
  });

  it("go round from the last to the first", () => {
    expect(nextFigure("adult")).toBe("child-10");
    expect(nextFigure("child-6")).toBe("adult");
  });

  it("can be made both ways, and a key goes from one to the other and back", () => {
    expect([...BUILDS_READY].sort()).toEqual([...BUILDS].sort());
    expect(nextBuild("reshaped")).toBe("mesh");
    expect(nextBuild("mesh")).toBe("reshaped");
  });
});

describe("the page's address", () => {
  it("chooses nothing by default: the grown Elli in her dark clothes", () => {
    expect(readChoice("")).toEqual(DEFAULT_CHOICE);
    expect(readChoice("?elli=7&outfit=armour&body=clay")).toEqual(DEFAULT_CHOICE);
  });

  it("chooses a child by her age, what she wears and how she is made", () => {
    expect(readChoice("?elli=6")).toEqual({ figure: "child-6", outfit: "dark", build: "reshaped" });
    expect(readChoice("?level=practice-yard&elli=10&outfit=nightgown&body=mesh")).toEqual({ figure: "child-10", outfit: "nightgown", build: "mesh" });
    expect(readChoice("?elli=adult&outfit=nightgown").figure).toBe("adult");
  });

  it("is written back with the default left out and the rest kept", () => {
    expect(writeChoice("?level=practice-yard&debug", { figure: "child-8", outfit: "nightgown", build: "reshaped" })).toBe("?level=practice-yard&debug&elli=8&outfit=nightgown");
    expect(writeChoice("?level=practice-yard&elli=8&outfit=nightgown&body=mesh", DEFAULT_CHOICE)).toBe("?level=practice-yard");
    expect(writeChoice("?elli=6", DEFAULT_CHOICE)).toBe("");
  });

  it("reads back what it wrote", () => {
    for (const figure of FIGURES) {
      const choice = { figure: figure.id, outfit: "nightgown", build: "mesh" } as const;
      expect(readChoice(writeChoice("?level=x", choice))).toEqual(choice);
    }
  });
});

describe("the switch between the figures", () => {
  it("shows in the level made for trying them, and where the address names a figure", () => {
    expect(switchShown("?level=figure-yard", FIGURE_LEVEL)).toBe(true);
    expect(switchShown("?level=practice-yard&elli=8", "practice-yard")).toBe(true);
    expect(switchShown("?level=practice-yard&outfit=nightgown", "practice-yard")).toBe(true);
    expect(switchShown("?level=practice-yard&figures", "practice-yard")).toBe(true);
  });

  it("never shows to a player who was given none of these", () => {
    expect(switchShown("?level=practice-yard", "practice-yard")).toBe(false);
    expect(switchShown("", null)).toBe(false);
    expect(switchShown("?level=practice-yard&lang=et&debug", "practice-yard")).toBe(false);
  });
});

describe("the body in play", () => {
  it("is the grown Elli's until a figure is chosen", () => {
    expect(body).toEqual(ADULT);
    expect(ADULT.height).toBeCloseTo(1.66);
    expect(ADULT.radius).toBeCloseTo(0.28);
  });

  it("follows the figure, before anyone who listens hears of it", () => {
    const heard: number[] = [];
    const stop = figureStore.subscribe(() => heard.push(body.height));
    figureStore.set({ figure: "child-6" });
    figureStore.set({ figure: "child-6" });
    figureStore.set({ outfit: "nightgown" });
    stop();
    figureStore.set({ figure: "child-8" });
    expect(heard).toHaveLength(2);
    expect(heard[0]).toBeCloseTo(1.15);
    expect(body.height).toBeCloseTo(1.27);
  });

  it("keeps every length in proportion", () => {
    const child = bodyOf(0.5);
    expect(child.height).toBeCloseTo(ADULT.height / 2);
    expect(child.radius).toBeCloseTo(ADULT.radius / 2);
    expect(child.center).toBeCloseTo(child.half + child.radius);
  });

  it("sizes her lengths with her height and paces her speeds with its square root", () => {
    setBody(0.64);
    expect(sized(1.3)).toBeCloseTo(0.832);
    expect(paced(5)).toBeCloseTo(4);
    // A jump's height goes with the square of the speed she leaves the ground at, so with her size.
    expect(paced(5.6) ** 2 / 5.6 ** 2).toBeCloseTo(0.64);
  });

  it("can be the grown Elli's for a rule, and is put back after it, even when the rule throws", () => {
    setBody(0.7);
    expect(asAdult(() => body.height)).toBeCloseTo(1.66);
    expect(body.scale).toBe(0.7);
    expect(() =>
      asAdult(() => {
        throw new Error("refused");
      }),
    ).toThrow("refused");
    expect(body.scale).toBe(0.7);
  });
});
