// Format 1 gained optional traversal terrain and paces. A level written without them reads exactly as
// before: the practice yard's validation and a save taken from it are pinned here, as they were
// before the terrain was added, so saves and the validation stay stable for what builds on them.
import { describe, expect, it } from "vitest";
import yard from "./fixtures/practice-yard.level";
import { nearestOffer } from "./place";
import { interact, offers, reach, restoreSave, snapshot, startLevel } from "./state";
import { validateLevel } from "./validate";

const VALIDATION = {
  level: "practice-yard",
  revision: 1,
  format: 1,
  ok: true,
  problems: [],
  languages: ["en", "et"],
  variations: { time: ["daytime", "evening"], wind: ["east", "west"] },
  endings: ["bell-hung"],
};

const SAVE = {
  format: 1,
  level: "practice-yard",
  revision: 1,
  variation: { time: "evening", wind: "west" },
  checkpoint: "lane-start",
  world: {
    carrying: "bell",
    objects: {
      bell: { place: "carried", state: "rest", yaw: 0 },
      "vane-1": { place: { location: "lane", x: 14, z: -0.6 }, state: "n", yaw: 180 },
      "vane-2": { place: { location: "lane", x: 15.6, z: -0.6 }, state: "w", yaw: 270 },
      "vane-3": { place: { location: "lane", x: 17.2, z: -0.6 }, state: "s", yaw: 0 },
      pennant: { place: { location: "lane", x: 18.6, z: -0.9 }, state: "rest", yaw: 270 },
      gate: { place: { location: "lane", x: 19.2, z: 0 }, state: "closed", yaw: 0 },
    },
    solved: [],
    facts: {},
    ending: null,
  },
  kept: { attempts: {}, restored: 0 },
};

/** The same save as this runtime makes it: its kept part also holds the encounter tries and the passages seen. */
const SAVE_NOW = { ...SAVE, kept: { attempts: {}, restored: 0, tries: {}, passages: [] } };

describe("a format 1 level without traversal terrain", () => {
  it("validates exactly as before", () => {
    expect(JSON.parse(JSON.stringify(validateLevel(yard, { file: "practice-yard" })))).toEqual(VALIDATION);
  });

  it("saves as before but for the kept part's two new lists, and restores a save made before them", () => {
    const started = startLevel(yard, { wind: "west", time: "evening" });
    if (!started.ok) throw new Error(started.message);
    const hut = { location: "hut", x: -11, z: -5.5 };
    let state = interact(yard, started.state, nearestOffer(offers(yard, started.state), hut)!.id, hut).state;
    state = reach(yard, state, "lane-start").state;
    const save = JSON.parse(JSON.stringify(snapshot(state)));
    expect(save).toEqual(SAVE_NOW);
    for (const old of [SAVE, SAVE_NOW]) {
      const restored = restoreSave(yard, old);
      if (!restored.ok) throw new Error(restored.reason);
      expect(snapshot(restored.state)).toEqual(SAVE_NOW);
      expect(restored.state.world).toEqual(state.saved);
    }
  });
});
