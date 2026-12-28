// A level's light on the invented sluice crossing: the playthrough's time and weather, changed by a
// story event and by a landmark, brought back as designed by a restore and a resume, a permitted
// variation, and the player's local time where the level allows it.
import { describe, expect, it } from "vitest";
import { presetFor, showsClearSky } from "../atmosphere";
import type { LevelState, Place } from "./contract";
import crossing from "./fixtures/sluice-crossing.level";
import { laterTime, lightAt, shade } from "./light";
import { failAttempt, interact, reach, restartPoint, restoreSave, snapshot, startLevel } from "./state";

function start(choices: Record<string, string> = {}, local: string | null = null): LevelState {
  const started = startLevel(crossing, choices, local);
  if (!started.ok) throw new Error(started.message);
  return started.state;
}
const YARD: Place = { location: "yard", x: -10, z: 2 };
const SLUICE: Place = { location: "yard", x: -6, z: -5.6 };
const UNDER_ALDER: Place = { location: "yard", x: 0.5, z: 0 };
const LANE: Place = { location: "lane", x: 11, z: 0 };
const open = (s: LevelState) => interact(crossing, s, "open-sluice", SLUICE).state;

describe("the light", () => {
  it("is the playthrough's time and weather to begin with", () => {
    expect(lightAt(crossing, start(), YARD)).toEqual({ time: "daytime", weather: "fog", dim: 0, over: 20, by: [] });
  });

  it("changes at a story event, a time of day later, and keeps the weather", () => {
    expect(lightAt(crossing, open(start()), YARD)).toEqual({ time: "sunset", weather: "fog", dim: 0, over: 20, by: ["water-turned"] });
  });

  it("comes as slowly as the light that brings its time of day says", () => {
    const slow = { ...crossing, lights: crossing.lights!.map((l) => (l.id === "water-turned" ? { ...l, over: 45 } : l)) };
    expect(lightAt(slow, open(start()), YARD).over).toBe(45);
    // A shade has no say in it.
    expect(lightAt(slow, open(start()), UNDER_ALDER)).toMatchObject({ dim: 0.35, over: 45 });
    expect(lightAt(slow, start(), YARD).over).toBe(20);
  });

  it("changes at a landmark while Elli stands by it, and back once she walks on", () => {
    const s = start();
    expect(lightAt(crossing, s, UNDER_ALDER)).toMatchObject({ time: "daytime", dim: 0.35, by: ["alder-shade"] });
    expect(lightAt(crossing, s, LANE).dim).toBe(0);
    // Both at once: the event's time, the landmark's shade.
    expect(lightAt(crossing, open(s), UNDER_ALDER)).toMatchObject({ time: "sunset", dim: 0.35 });
  });

  it("comes back as designed for the checkpoint after a failure from before the event", () => {
    // Saved by the race before the sluice was opened, then opened, then failed: the day's light again.
    let s = reach(crossing, start(), "by-the-race").state;
    s = open(s);
    // The sluice's own outcome saves at its checkpoint, so fail from a playthrough that hasn't.
    const unsaved = { ...s, checkpoint: "by-the-race", saved: reach(crossing, start(), "by-the-race").state.saved };
    const failed = failAttempt(unsaved, "deep-race", "race-fail", { module: crossing }).state;
    expect(restartPoint(crossing, failed).light).toEqual({ time: "daytime", weather: "fog" });
    // After the event was saved, a failure keeps its light.
    const after = failAttempt(reach(crossing, s, "by-the-race").state, "deep-race", "race-fail", { module: crossing }).state;
    expect(restartPoint(crossing, after).light).toEqual({ time: "sunset", weather: "fog" });
  });

  it("is the world on show's while a failure is shown, and the checkpoint's once Elli is put back", () => {
    // Opened after the last save, then failed: the failure shows the world before it, in its light,
    // and the restored playthrough calls for the day's light again, which comes under the veil.
    const saved = reach(crossing, start(), "by-the-race").state;
    const opened = { ...open(saved), checkpoint: "by-the-race", saved: saved.saved };
    const failed = failAttempt(opened, "deep-race", "race-fail", { module: crossing }).state;
    expect(lightAt(crossing, { ...failed, world: opened.world }, LANE).time).toBe("sunset");
    expect(lightAt(crossing, failed, LANE).time).toBe("daytime");
  });

  it("comes back from a save, which holds no light of its own", () => {
    const s = reach(crossing, open(start()), "by-the-race").state;
    const save = snapshot(s);
    expect(Object.keys(save).sort()).toEqual(["checkpoint", "format", "kept", "level", "revision", "variation", "world"]);
    const back = restoreSave(crossing, JSON.parse(JSON.stringify(save)));
    expect(back.ok && restartPoint(crossing, back.state).light).toEqual({ time: "sunset", weather: "fog" });
  });

  it("follows a permitted variation, and the event moves it on from there", () => {
    const evening = start({ time: "evening" });
    expect(lightAt(crossing, evening, YARD).time).toBe("evening");
    expect(lightAt(crossing, open(evening), YARD).time).toBe("night");
    expect(laterTime("night", 1)).toBe("night");
    expect(laterTime("sunrise", 2)).toBe("sunset");
  });

  it("never clears the sky in shade", () => {
    for (const dim of [0.2, 0.35, 0.8]) {
      const plain = presetFor({ time: "daytime", weather: "fog" });
      const shaded = presetFor({ time: "daytime", weather: "fog" }, shade(dim));
      expect(shaded.keyIntensity).toBeLessThan(plain.keyIntensity);
      expect(showsClearSky(shaded)).toBe(false);
    }
    expect(shade(0)).toBeNull();
  });
});

describe("the player's local time", () => {
  it("starts a new playthrough at it where the level allows and offers it", () => {
    expect(start({}, "sunset").variation.time).toBe("sunset");
    expect(start({}, "evening").variation.time).toBe("evening");
  });

  it("gives way to the default where the level doesn't offer it, and to an explicit choice", () => {
    expect(start({}, "night").variation.time).toBe("daytime");
    expect(start({ time: "sunrise" }, "evening").variation.time).toBe("sunrise");
  });

  it("is ignored by a level whose time doesn't follow it", async () => {
    const trail = (await import("./fixtures/encounter-trail.level")).default;
    const s = startLevel(trail, {}, "evening");
    expect(s.ok && s.state.variation.time).toBe("daytime");
  });

  it("never changes a resumed playthrough's time", () => {
    const save = snapshot(start({}, "sunset"));
    const back = restoreSave(crossing, save);
    expect(back.ok && back.state.variation.time).toBe("sunset");
  });
});
