import { describe, expect, it } from "vitest";
import { figureClips, playedAt } from "./clips";

const pack = (...names: string[]) => names.map((n) => `AnimalArmature|${n}`);

describe("the clips a figure goes with", () => {
  it("finds a pack's idle, walk and run, and not the ones that only sound like them", () => {
    const clips = figureClips(pack("Idle_2", "Attack", "Gallop_Jump", "Gallop", "Idle", "Walk"), 1);
    expect(clips.idle).toBe("AnimalArmature|Idle");
    expect(clips.walk?.name).toBe("AnimalArmature|Walk");
    expect(clips.run?.name).toBe("AnimalArmature|Gallop");
  });

  it("takes a clip's pace from the manifest, for the figure's height, and guesses where it isn't said", () => {
    const clips = figureClips(pack("Walk", "Gallop"), 2, { Walk: 0.9 });
    expect(clips.walk?.pace).toBeCloseTo(1.8);
    expect(clips.run?.pace).toBeCloseTo(4.4);
  });

  it("walks a figure that only runs in its run, at the run's own pace", () => {
    const clips = figureClips(pack("Idle", "Run"), 0.5, { Run: 6 });
    expect(clips.walk).toEqual({ name: "AnimalArmature|Run", pace: 3 });
  });

  it("keeps a fish swimming where it stops, and lets a beetle crawl", () => {
    expect(figureClips(pack("Swim"), 0.2)).toMatchObject({ idle: "AnimalArmature|Swim", walk: { name: "AnimalArmature|Swim" }, run: { name: "AnimalArmature|Swim" } });
    expect(figureClips(pack("Crawl"), 0.1)).toMatchObject({ idle: null, walk: { name: "AnimalArmature|Crawl" } });
  });

  it("keeps a bird that never stands in the air", () => {
    expect(figureClips(pack("Flying", "FlyingCarrying"), 1).idle).toBe("AnimalArmature|Flying");
    expect(figureClips(pack("Flying", "Idle"), 1).idle).toBe("AnimalArmature|Idle");
  });

  it("has nothing for a figure without clips of its own", () => {
    expect(figureClips([], 1)).toEqual({ idle: null, walk: null, run: null });
  });

  it("plays a walk so that its feet keep up, and wings always at their own beat", () => {
    expect(playedAt({ name: "Walk", pace: 1 }, 1.5)).toBe(1.5);
    expect(playedAt({ name: "Walk", pace: 1 }, 9)).toBe(2.5);
    expect(playedAt({ name: "Walk", pace: 1 }, 0.1)).toBe(0.5);
    expect(playedAt({ name: "Flying", pace: null }, 9)).toBe(1);
  });
});
