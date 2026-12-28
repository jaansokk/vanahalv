import { describe, expect, it } from "vitest";
import { ADULT, ELLI, body, sized } from "./traversal/body";
import { CLIPS, ONE_SHOT, SPEED, STAND_IN_CLIP, SWIM, gaitClip, playbackRate, standInPitch, stepMotion, swimStretch, type MotionInput, type MotionState } from "./locomotion";

const input = (over: Partial<MotionInput> = {}): MotionInput => ({
  speed: 0,
  grounded: true,
  jumped: false,
  airTime: 0,
  ...over,
});

function run(s: MotionState, i: MotionInput, seconds: number, dt = 1 / 60): MotionState {
  for (let t = 0; t < seconds; t += dt) s = stepMotion(s, i, dt);
  return s;
}

describe("gaitClip", () => {
  it("stands, walks and runs by speed", () => {
    expect(gaitClip(0)).toBe(CLIPS.idle);
    expect(gaitClip(SPEED.walk)).toBe(CLIPS.walk);
    expect(gaitClip(SPEED.run)).toBe(CLIPS.run);
  });
});

describe("stepMotion", () => {
  const idle: MotionState = { clip: CLIPS.idle, time: 0 };

  it("counts time in a clip and resets it on a change", () => {
    const s = run(idle, input(), 0.5);
    expect(s.clip).toBe(CLIPS.idle);
    expect(s.time).toBeCloseTo(0.5, 1);
    expect(stepMotion(s, input({ speed: SPEED.walk }), 1 / 60)).toEqual({ clip: CLIPS.walk, time: 0 });
  });

  it("goes through take-off, air and landing, then back to the gait", () => {
    let s = stepMotion(idle, input({ jumped: true, grounded: true }), 1 / 60);
    expect(s.clip).toBe(CLIPS.jumpStart);
    s = run(s, input({ grounded: false, airTime: 0.3 }), ONE_SHOT.jumpStart + 0.05);
    expect(s.clip).toBe(CLIPS.jumpLoop);
    s = stepMotion(s, input({ grounded: true }), 1 / 60);
    expect(s.clip).toBe(CLIPS.jumpLand);
    s = run(s, input(), ONE_SHOT.jumpLand + 0.05);
    expect(s.clip).toBe(CLIPS.idle);
  });

  it("lands into a walk sooner when already moving", () => {
    let s: MotionState = { clip: CLIPS.jumpLand, time: 0 };
    s = run(s, input({ speed: SPEED.walk }), ONE_SHOT.jumpLandMoving + 0.05);
    expect(s.clip).toBe(CLIPS.walk);
  });

  it("lands early from a short hop", () => {
    let s = stepMotion(idle, input({ jumped: true }), 1 / 60);
    s = run(s, input({ grounded: false, airTime: 0.1 }), 0.25);
    s = stepMotion(s, input({ grounded: true }), 1 / 60);
    expect(s.clip).toBe(CLIPS.jumpLand);
  });

  it("falls when walking off a ledge, but not on a bump", () => {
    const walking: MotionState = { clip: CLIPS.walk, time: 1 };
    expect(stepMotion(walking, input({ speed: SPEED.walk, grounded: false, airTime: 0.05 }), 1 / 60).clip).toBe(CLIPS.walk);
    expect(stepMotion(walking, input({ speed: SPEED.walk, grounded: false, airTime: 0.3 }), 1 / 60).clip).toBe(CLIPS.jumpLoop);
  });
});

describe("playbackRate", () => {
  it("matches the clip to the ground speed, within limits", () => {
    expect(playbackRate(CLIPS.walk, 1.5, 1.2)).toBeCloseTo(1.25);
    expect(playbackRate(CLIPS.idle, 0, 1)).toBe(1);
    expect(playbackRate(CLIPS.walk, 1.5, undefined)).toBe(1);
  });

  it("lets a smaller figure step faster: the limits are the grown Elli's 0.6 to 1.6, and Elli's 0.72 to 1.92", () => {
    expect(playbackRate(CLIPS.run, 10, 3, ADULT.scale)).toBe(1.6);
    expect(playbackRate(CLIPS.run, 0.1, 3, ADULT.scale)).toBe(0.6);
    // Elli's are the body's in play, unless the figure drawn is said.
    expect(body).toEqual(ELLI);
    expect(playbackRate(CLIPS.run, 10, 3)).toBeCloseTo(1.6 / Math.sqrt(ELLI.scale));
    expect(playbackRate(CLIPS.run, 10, 3)).toBeCloseTo(1.922, 3);
    expect(playbackRate(CLIPS.run, 0.1, 3)).toBeCloseTo(0.721, 3);
    expect(playbackRate(CLIPS.run, 10, 3, ELLI.scale)).toBe(playbackRate(CLIPS.run, 10, 3));
  });
});

describe("stand-in poses", () => {
  it("borrows a clip for each movement Elli has none for", () => {
    expect(STAND_IN_CLIP.hang).toBe(CLIPS.jumpLoop);
    expect(STAND_IN_CLIP.swim).toBe(CLIPS.walk);
    expect(STAND_IN_CLIP.slide).toBe(CLIPS.idle);
  });

  it("tips her forward to swim and along a dive, and not to slide, which has a pose of its own", () => {
    expect(standInPitch("stand")).toBe(0);
    expect(standInPitch("swim")).toBeGreaterThan(1);
    expect(standInPitch("dive", 0)).toBeCloseTo(Math.PI / 2);
    expect(standInPitch("dive", -Math.PI / 2)).toBeGreaterThan(Math.PI / 2);
    expect(standInPitch("dive", Math.PI / 2)).toBeLessThan(0.5);
    expect(standInPitch("slide")).toBe(0);
  });

  it("brings a swimmer upright as a bank comes close ahead, so she doesn't lie into it", () => {
    // With open water ahead, or nothing said of it, she is laid out as she always was.
    expect(standInPitch("swim")).toBeCloseTo(SWIM.pitch);
    expect(standInPitch("swim", 0, sized(SWIM.reach))).toBeCloseTo(SWIM.pitch);
    expect(standInPitch("swim", 0, 5)).toBeCloseTo(SWIM.pitch);
    expect(swimStretch(undefined)).toBe(1);
    // Up against it, her middle her own radius from it, she treads water, nearly upright.
    expect(swimStretch(body.radius)).toBe(0);
    expect(standInPitch("swim", 0, body.radius)).toBeCloseTo(SWIM.tread);
    // In between, by how much room there is: the lengths are the grown Elli's, for her size.
    const pitches = [0.4, 0.6, 0.8, 1].map((room) => standInPitch("swim", 0, sized(room)));
    expect(pitches).toEqual([...pitches].sort((a, b) => a - b));
    expect(pitches[0]).toBeGreaterThan(SWIM.tread);
    expect(pitches[3]).toBeLessThan(SWIM.pitch);
    // Upright against a bank, her head, the grown Elli's 0.76 m above her hips and 0.1 m deep to her face for her size, stays within her body's own radius.
    expect(sized(0.76) * Math.sin(SWIM.tread) + sized(0.1)).toBeLessThan(body.radius);
  });
});
