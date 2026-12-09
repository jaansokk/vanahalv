import { describe, expect, it } from "vitest";
import {
  MAX_AHEAD,
  SKY,
  aheadOf,
  chanceText,
  constellationOf,
  departureForGoal,
  departureFrom,
  distanceText,
  facetText,
  landingOf,
  readGoal,
  readMeter,
  readingLine,
  readingOf,
  type Meter,
} from "./meter";

// Invented readings, shaped as the service sends them.
const meter = (over: Partial<Meter> = {}): Meter => ({ distance: 2.4, chance: 0.38, trend: "closer", matches: [], ...over });
const goal = { label: "A helper repaid for a kindness", facets: [{ facet: "role", value: "helper" }], card: "kindness" };

describe("reading the service's meter and goal", () => {
  it("reads a meter as the service sends it, without its quotes", () => {
    const raw = { distance: 2.4, chance: 0.38, trend: "closer", matches: [{ facet: { facet: "role", value: "helper" }, field: "roles", quote: { text: "invented" } }] };
    expect(readMeter(raw)).toEqual({ distance: 2.4, chance: 0.38, trend: "closer", matches: [{ facet: { facet: "role", value: "helper" } }] });
  });

  it("reads no meter as none, and a field in another shape as unknown", () => {
    expect(readMeter(null)).toBeNull();
    expect(readMeter(undefined)).toBeNull();
    expect(readMeter({ distance: "far", chance: 2, trend: "sideways", matches: [{ facet: "role" }, null] })).toEqual({ distance: null, chance: 1, trend: null, matches: [] });
    expect(readMeter({ distance: -1 })).toEqual({ distance: null, chance: null, trend: null, matches: [] });
  });

  it("reads a goal with a label, and none without one", () => {
    expect(readGoal({ ...goal, facets: [...goal.facets, { facet: 3 }] })).toEqual(goal);
    expect(readGoal({ label: "  " })).toBeNull();
    expect(readGoal(null)).toBeNull();
    expect(readGoal({ label: "Wit beats strength" })).toEqual({ label: "Wit beats strength", facets: [], card: null });
  });
});

describe("the reading in words", () => {
  it("gives the expected jumps to one decimal, as the text prototype does", () => {
    expect(distanceText(2.44)).toBe("About 2.4 jumps");
    expect(distanceText(1.02)).toBe("About 1 jump");
    expect(distanceText(0)).toBe("This tale fits your goal");
    expect(distanceText(null)).toBe("No distance estimate for this tale");
  });

  it("gives the best chance on the next jump, except at the goal or without one", () => {
    expect(chanceText(meter())).toBe("up to 38% on the next jump");
    expect(chanceText(meter({ chance: 0.003 }))).toBe("under 1% on the next jump");
    expect(chanceText(meter({ chance: 0 }))).toBe("no chance on the next jump");
    expect(chanceText(meter({ chance: null }))).toBeNull();
    expect(chanceText(meter({ distance: 0, chance: 1 }))).toBeNull();
  });

  it("joins the distance, the trend and the chance on one line, and lists the goal facets the tale has", () => {
    const r = readingOf(meter({ matches: [{ facet: { facet: "item_function", value: "magic_object" } }, { facet: { facet: "role", value: "helper" } }] }));
    expect(readingLine(r)).toBe("About 2.4 jumps · closer · up to 38% on the next jump");
    expect(r.carries).toBe("This tale has: magic object (item), helper (role)");
    expect(readingLine(readingOf(meter({ trend: "same", chance: null })))).toBe("About 2.4 jumps · about the same");
    expect(readingLine(readingOf(meter({ trend: null })))).toBe("About 2.4 jumps · up to 38% on the next jump");
    expect(readingOf(meter()).carries).toBeNull();
    // A walk that has ended has no next jump to give a chance for.
    expect(readingLine(readingOf(meter(), true))).toBe("About 2.4 jumps · closer");
  });

  it("writes a facet as the text prototype does", () => {
    expect(facetText({ facet: "action", value: "kindness" })).toBe("kindness (action)");
    expect(facetText({ facet: "new_facet", value: "a_b" })).toBe("a b (new facet)");
  });
});

describe("the constellation", () => {
  const kinds = (c: ReturnType<typeof constellationOf>) => c.stars.map((s) => s.kind);

  it("stands a star for each jump expected ahead, short of the goal, up to a few", () => {
    expect(aheadOf(2.4)).toBe(1);
    expect(aheadOf(1.2)).toBe(0);
    expect(aheadOf(3.6)).toBe(3);
    expect(aheadOf(40)).toBe(MAX_AHEAD);
    expect(aheadOf(0)).toBe(0);
    expect(aheadOf(null)).toBe(0);
    expect(aheadOf(undefined)).toBe(0);
  });

  it("shows only the goal and the first tale being sought on the way from the dream", () => {
    const c = constellationOf(departureForGoal(goal.label), null);
    expect(kinds(c)).toEqual(["seeking", "goal"]);
    expect(c.links.map((l) => l.walked)).toEqual([false]);
    expect(kinds(constellationOf(departureForGoal(goal.label), { visited: 1, meter: null, ended: false }))).toEqual(["here", "goal"]);
  });

  it("seeks the next tale from the walk so far, then lights it with the new reading", () => {
    const from = { goal: goal.label, visited: 2, before: 2.4 };
    const waiting = constellationOf(from, null);
    expect(kinds(waiting)).toEqual(["walked", "here", "seeking", "goal"]);
    const landed = constellationOf(from, { visited: 3, meter: meter({ distance: 2.45, trend: "further" }), ended: false });
    expect(kinds(landed)).toEqual(["walked", "walked", "here", "ahead", "goal"]);
    // The star sought is the one lit, in the same place when the walk came one jump closer.
    expect(waiting.stars[2]!.key).toBe(landed.stars[2]!.key);
    const closer = constellationOf({ ...from, before: 3.4 }, { visited: 3, meter: meter({ distance: 2.3 }), ended: false });
    const sought = constellationOf({ ...from, before: 3.4 }, null);
    expect(closer.stars.map((s) => [s.x, s.y])).toEqual(sought.stars.map((s) => [s.x, s.y]));
    expect(landed.links.map((l) => l.walked)).toEqual([true, true, false, false]);
  });

  it("leaves the way to the goal open where there is no estimate", () => {
    expect(kinds(constellationOf({ goal: goal.label, visited: 1, before: undefined }, null))).toEqual(["here", "seeking", "goal"]);
    expect(kinds(constellationOf({ goal: goal.label, visited: 1, before: 2 }, { visited: 2, meter: meter({ distance: null }), ended: false }))).toEqual(["walked", "here", "goal"]);
  });

  it("draws no jumps ahead for a walk that has ended short of the goal", () => {
    const c = constellationOf({ goal: goal.label, visited: 2, before: 2.4 }, { visited: 3, meter: meter({ distance: 1.8 }), ended: true });
    expect(kinds(c)).toEqual(["walked", "walked", "here", "goal"]);
    expect(c.links.map((l) => l.walked)).toEqual([true, true, false]);
  });

  it("ends a walk that reaches the goal on the goal's own star, joined to the walk", () => {
    const c = constellationOf({ goal: goal.label, visited: 2, before: 1.3 }, { visited: 3, meter: meter({ distance: 0, chance: null }), ended: false });
    expect(kinds(c)).toEqual(["walked", "walked", "reached"]);
    expect(c.links.every((l) => l.walked)).toBe(true);
  });

  it("runs from the lower left up to the goal at the upper right, inside the sky", () => {
    const c = constellationOf({ goal: goal.label, visited: 9, before: 40 }, { visited: 10, meter: meter({ distance: 40 }), ended: false });
    expect(c.stars).toHaveLength(10 + MAX_AHEAD + 1);
    const first = c.stars[0]!;
    const last = c.stars[c.stars.length - 1]!;
    expect(first.x).toBeLessThan(last.x);
    expect(first.y).toBeGreaterThan(last.y);
    for (const s of c.stars) {
      expect(s.x).toBeGreaterThan(0);
      expect(s.x).toBeLessThan(SKY.width);
      expect(s.y).toBeGreaterThan(0);
      expect(s.y).toBeLessThan(SKY.height);
    }
    expect(new Set(c.stars.map((s) => s.key)).size).toBe(c.stars.length);
  });
});

describe("a move between scenes", () => {
  it("sets out from a scene with its goal, the tales visited and its reading", () => {
    expect(departureFrom({ index: 0, goal, meter: null })).toEqual({ goal: goal.label, visited: 1, before: undefined });
    expect(departureFrom({ index: 2, goal, meter: meter({ distance: null }) })).toEqual({ goal: goal.label, visited: 3, before: null });
    expect(departureFrom({ index: 2, goal: null, meter: null })).toBeNull();
  });

  it("lands on a new tale with its reading, and nowhere when the answer brings none", () => {
    const from = { goal: goal.label, visited: 2, before: 2.4 };
    const m = meter();
    expect(landingOf(from, { phase: "scene", index: 2, meter: m })).toEqual({ visited: 3, meter: m, ended: false });
    // A jump that ends the walk, as on the last one, lands with no jump ahead.
    expect(landingOf(from, { phase: "over", index: 2, meter: m })).toEqual({ visited: 3, meter: m, ended: true });
    // A walk that ran out of tales at the exit ends where it stood.
    expect(landingOf(from, { phase: "over", index: 1, meter: m })).toBeNull();
    expect(landingOf(from, { phase: "over", index: null, meter: null })).toBeNull();
    expect(landingOf(from, { phase: "dream" })).toBeNull();
  });
});
