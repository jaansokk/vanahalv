// What a figure's clips play as it stands, walks and runs, on clips made for the test: one bone that
// each clip turns its own way.
import { AnimationClip, AnimationMixer, NumberKeyframeTrack, Object3D } from "three";
import { describe, expect, it } from "vitest";
import { figureClips } from "./clips";
import { clipMoves, type Going } from "./moves";

/** A figure one metre tall with the clips named, each of which moves its leg from 1 to 2 and back in a second. */
function figure(names: string[], gaits: Record<string, number> = {}, animal = true) {
  const model = new Object3D();
  const leg = new Object3D();
  leg.name = "Leg";
  model.add(leg);
  const clips = names.map((n) => new AnimationClip(n, 1, [new NumberKeyframeTrack("Leg.position[y]", [0, 0.5, 1], [1, 2, 1])]));
  const mixer = new AnimationMixer(model);
  const moves = clipMoves(mixer, clips, model, figureClips(names, 1, gaits), animal)!;
  const after = (seconds: number, going: Going) => {
    for (let t = 0; t < seconds - 1e-6; t += 1 / 60) {
      moves(going);
      mixer.update(1 / 60);
    }
  };
  /** The clips that show now, and how fast each plays. */
  const plays = () =>
    Object.fromEntries(
      clips.flatMap((c) => {
        const a = mixer.existingAction(c, model);
        return a?.isRunning() && a.getEffectiveWeight() > 0.01 ? [[c.name, a.getEffectiveTimeScale()]] : [];
      }),
    );
  return { leg, after, plays };
}

const stands: Going = { speed: 0, how: { walks: false } };
const goes = (speed: number): Going => ({ speed, how: { walks: true } });

describe("a figure's clips as it goes", () => {
  it("stands, walks and runs, each at the pace it goes at", () => {
    const f = figure(["Idle", "Walk", "Gallop"], { Walk: 1, Gallop: 4 });
    f.after(0.5, stands);
    expect(f.plays()).toEqual({ Idle: 1 });
    f.after(0.5, goes(1.2));
    expect(f.plays()).toEqual({ Walk: 1.2 });
    f.after(0.5, goes(3));
    expect(f.plays()).toEqual({ Gallop: 0.75 });
    f.after(0.5, stands);
    expect(f.plays()).toEqual({ Idle: 1 });
  });

  it("runs what only runs, slower where it slows into a turn", () => {
    const f = figure(["Idle", "Run"], { Run: 4 });
    f.after(0.5, goes(3.2));
    expect(f.plays().Run).toBeCloseTo(0.8);
    f.after(0.5, goes(2.4));
    expect(f.plays().Run).toBeCloseTo(0.6);
  });

  it("stops a beetle, which has no idle, as its model stands, and lets it crawl on", () => {
    const f = figure(["Crawl", "Fall"], { Crawl: 1 });
    f.after(0.5, stands);
    expect(f.leg.position.y).toBe(0);
    f.after(0.5, goes(1));
    expect(f.leg.position.y).toBeGreaterThan(1);
    f.after(0.5, stands);
    expect(f.plays()).toEqual({});
    expect(f.leg.position.y).toBe(0);
    f.after(0.5, goes(1));
    expect(f.plays()).toEqual({ Crawl: 1 });
    expect(f.leg.position.y).toBeGreaterThan(1);
  });

  it("keeps a fish swimming slowly where it stops, and a bird of the air at its own beat", () => {
    const fish = figure(["Swim"], { Swim: 1 });
    fish.after(0.5, goes(1));
    fish.after(0.5, stands);
    expect(fish.plays()).toEqual({ Swim: 0.6 });
    const stork = figure(["Flying"]);
    stork.after(0.5, goes(5));
    stork.after(0.5, stands);
    expect(stork.plays()).toEqual({ Flying: 1 });
  });

  it("goes by its speed where it isn't an animal", () => {
    const f = figure(["Idle", "Walking"], { Walking: 1 }, false);
    f.after(0.5, { speed: 1, how: { walks: false } });
    expect(f.plays()).toEqual({ Walking: 1 });
    f.after(0.5, { speed: 0.1, how: { walks: false } });
    expect(f.plays()).toEqual({ Idle: 1 });
  });

  it("is nothing for a figure without clips to go with", () => {
    const model = new Object3D();
    expect(clipMoves(new AnimationMixer(model), [], model, figureClips([], 1), true)).toBeNull();
  });
});
