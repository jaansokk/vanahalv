import { describe, expect, it } from "vitest";
import { FIXTURE_SCENES } from "./fixtures";
import { REACH, affordances, stageFor, step, subjectFigure, type Spot } from "./stage";
import { planInteraction, verbOf } from "./verbs";

const forest = FIXTURE_SCENES["fx-forest"]!;
const road = FIXTURE_SCENES["fx-road"]!;
const castle = FIXTURE_SCENES["fx-castle"]!;

describe("verbs", () => {
  it("maps choice actions to verbs", () => {
    const [share, keep] = forest.interactions[0]!.options;
    expect(verbOf(share!)).toBe("approach");
    expect(verbOf(keep!)).toBe("leave");
    expect(verbOf(road.interactions[0]!.options[0]!)).toBe("hide");
  });

  it("picks in the bar when both options share a verb", () => {
    expect(planInteraction(castle.interactions[0]!).kind).toBe("pick");
    expect(planInteraction(forest.interactions[0]!).kind).toBe("verbs");
  });
});

describe("stage", () => {
  it("gives Elli's character no figure and stands the subject at its spot", () => {
    const stage = stageFor(forest, "iso");
    expect(stage.figures.map((f) => f.key)).toEqual(["character:fox", "item:bread"]);
    expect(stage.spots["character:fox"]).toBeDefined();
    expect(stage.hiding).toBeNull();
  });

  it("gives an item what casting reads, its gloss and function", () => {
    const bread = stageFor(forest, "iso").figures.find((f) => f.key === "item:bread")!;
    expect(bread).toMatchObject({ kind: "item", label: "a rye loaf", item: { gloss_en: "a rye loaf", function: "food" } });
    expect(bread.member).toBeUndefined();
  });

  it("keeps the side view's start, subject, hiding place and exits on the lane, and every figure within reach of it", () => {
    const stage = stageFor(road, "side");
    const subject = subjectFigure(stage, "character:giant")!;
    for (const s of [stage.start, stage.spots[subject]!, stage.hiding!, ...stage.exits]) expect(s.z).toBe(0);
    for (const f of stage.figures) expect(Math.abs(f.z)).toBeLessThan(REACH.near);
    expect(stage.hiding).not.toBeNull();
  });
});

describe("exit spots", () => {
  it("stand beyond where walking away lands, in both views, for up to four exits", () => {
    const four = { ...forest, exits: [0, 1, 2, 3].map((i) => ({ ...forest.exits[0]!, id: `e${i}` })) };
    for (const view of ["iso", "side"] as const) {
      const s = stageFor(four, view);
      const fox = s.spots["character:fox"]!;
      expect(new Set(s.exits.map((e) => `${e.x},${e.z}`)).size).toBe(4);
      for (const e of s.exits) expect(Math.hypot(e.x - fox.x, e.z - fox.z)).toBeGreaterThan(REACH.leave + REACH.exit + 0.8);
    }
  });

  it("hang the labels of two exits on the same side of the side lane at different heights", () => {
    const four = { ...forest, exits: [0, 1, 2, 3].map((i) => ({ ...forest.exits[0]!, id: `e${i}` })) };
    const s = stageFor(four, "side");
    const fox = s.spots["character:fox"]!;
    for (const a of s.exits) {
      for (const b of s.exits) {
        if (a === b || Math.sign(a.x - fox.x) !== Math.sign(b.x - fox.x)) continue;
        // About 90 px at 1440x900 in the side view: more than a label of three lines.
        expect(Math.abs(a.lift - b.lift)).toBeGreaterThanOrEqual(0.8);
      }
    }
  });

  it("don't count Elli as engaged where she starts", () => {
    for (const view of ["iso", "side"] as const) {
      const s = stageFor(forest, view);
      const fox = s.spots["character:fox"]!;
      expect(Math.hypot(s.start.x - fox.x, s.start.z - fox.z)).toBeGreaterThan(REACH.engage);
    }
  });
});

describe("step", () => {
  const stage = stageFor(forest, "iso");
  const fox = stage.spots["character:fox"]!;
  const at = (dx: number): Spot => ({ x: fox.x + dx, z: fox.z });
  const fresh = { chosen: [], engaged: false, bar: false };

  it("shows E by the subject when Elli is near, and E opens the bar rather than picking", () => {
    expect(step(forest, stage, fresh, [], at(1), false)).toMatchObject({ event: null, e: true, bar: false });
    expect(step(forest, stage, fresh, [], at(1), true)).toMatchObject({ event: null, e: false, bar: true });
    expect(step(forest, stage, fresh, [], at(REACH.near + 0.2), true)).toMatchObject({ event: null, e: false, bar: false });
  });

  it("keeps the bar open beside the subject, and closes it when Elli walks away, before she has left", () => {
    const open = { ...fresh, engaged: true, bar: true };
    expect(step(forest, stage, open, [], at(REACH.near + 0.3), false)).toMatchObject({ bar: true, e: false, event: null });
    expect(step(forest, stage, open, [], at(REACH.bar + 0.1), false)).toMatchObject({ bar: false, event: null });
    expect(REACH.bar).toBeLessThan(REACH.leave);
  });

  it("closes the bar once every interaction is answered, and shows no E", () => {
    expect(step(forest, stage, { chosen: ["share-yes"], engaged: true, bar: true }, [], at(1), true)).toMatchObject({ bar: false, e: false, event: null });
  });

  it("picks the leave option only after Elli came near and walked away", () => {
    expect(step(forest, stage, fresh, [], at(REACH.leave + 1), false).event).toBeNull();
    const engaged = step(forest, stage, fresh, [], at(2), false).engaged;
    expect(engaged).toBe(true);
    expect(step(forest, stage, { ...fresh, engaged }, [], at(REACH.leave + 1), false).event).toEqual({ type: "pick", option: "share-no" });
  });

  it("takes an open exit when Elli walks onto its path", () => {
    const path = stage.exits.find((e) => e.id === "follow-fox")!;
    const after = { chosen: ["share-yes"], engaged: true, bar: false };
    expect(step(forest, stage, after, ["follow-fox"], path, false).event).toEqual({ type: "exit", id: "follow-fox" });
    expect(step(forest, stage, after, [], path, false).event).toBeNull();
  });

  it("hides when Elli steps into the hiding place", () => {
    const s = stageFor(road, "side");
    expect(step(road, s, fresh, [], s.hiding!, false).event).toEqual({ type: "pick", option: "hide-ditch" });
  });

  it("opens the bar when the options share a verb, and picks nothing by itself", () => {
    const s = stageFor(castle, "iso");
    const guard = s.spots["character:guard"]!;
    expect(step(castle, s, fresh, [], guard, true)).toMatchObject({ bar: true, event: null });
    expect(step(castle, s, { ...fresh, engaged: true }, [], { x: guard.x + REACH.leave + 1, z: guard.z }, false).event).toBeNull();
  });
});

describe("subjectFigure", () => {
  it("is the subject's own figure, or the first one when the subject has none on the stage", () => {
    const stage = stageFor(forest, "iso");
    expect(subjectFigure(stage, "character:fox")).toBe("character:fox");
    expect(subjectFigure(stage, "character:girl")).toBe("character:fox");
    expect(subjectFigure(stage, null)).toBe("character:fox");
    expect(subjectFigure({ ...stage, figures: [], spots: {} }, null)).toBeNull();
  });
});

describe("affordances", () => {
  it("say what Elli can do, by verb", () => {
    expect(affordances(forest, [], "fox")).toEqual(["Go to the fox and press E: Share the bread", "Walk away from the fox: Keep it"]);
    expect(affordances(forest, ["share-yes"], "fox")).toEqual([]);
    expect(affordances(forest, [], "the marksman")[0]).toBe("Go to the marksman and press E: Share the bread");
  });
});
