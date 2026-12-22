// The invented traversal course: every action where the course teaches it, driven by the traversal
// rules over the course's own terrain with the toy physics of ../traversal/testing.ts, and its
// paces, hazard and ending through the level's pure steps.
import { describe, expect, it } from "vitest";
import { sized } from "../traversal/body";
import { CLIMB_TIME, DIVE_HOLD, FLOAT } from "../traversal/step";
import { terrainOf, topAt } from "../traversal/terrain";
import { NO_INTENT } from "../traversal/intent";
import { keys, last, play, seconds, simOn, stick, untilHang } from "../traversal/testing";
import course from "./fixtures/traversal-course.level";
import { footing, interact, offerAt, paceAt, startLevel } from "./state";
import { validateLevel } from "./validate";

const terrain = terrainOf(course);
const solid = (id: string) => terrain.solids.find((s) => s.id === id)!;
/** In the isometric view, the stick's direction for due north (-z) on the ground. */
const NORTH = stick(0.633, 0.774);
/** North at a walk. */
const STROLL = stick(0.633 * 0.6, 0.774 * 0.6);

function start() {
  const started = startLevel(course);
  if (!started.ok) throw new Error(started.message);
  return started.state;
}

describe("the traversal course", () => {
  it("is a valid level with terrain of every kind", () => {
    expect(validateLevel(course, { file: "traversal-course" }).problems).toEqual([]);
    expect(terrain.water.map((w) => w.id)).toEqual(["pond"]);
    expect(terrain.slopes.map((s) => [s.id, s.slippery])).toEqual([
      ["chute", true],
      ["way-back", false],
    ]);
    expect(new Set(terrain.grips.map((g) => `${g.shape}:${g.kind}`))).toEqual(new Set(["loft:ledge", "bough:branch", "far-bank:ledge"]));
  });

  it("hops onto the low block", () => {
    // From 0.6 m short of it: her jump lifts her feet 1.1 m, over its 0.9 m, and at a walk carries her 0.8 m.
    const w = play(simOn(terrain, { x: -14.5, y: 0, z: 8.2 }, "iso"), STROLL, 5);
    play(w, { ...STROLL, jump: true }, 1);
    play(w, STROLL, seconds(1));
    expect(w.feet.y).toBeCloseTo(0.9, 1);
  });

  it("catches the loft's edge over open ground, and climbs onto it", () => {
    const w = play(simOn(terrain, { x: -14, y: 0, z: -2.8 }, "iso"), NORTH, 10);
    play(w, { ...NORTH, jump: true }, 1);
    untilHang(w, NORTH);
    expect(w.s.mode.kind).toBe("hang");
    play(w, keys("KeyW"), seconds(CLIMB_TIME) + 5);
    expect(w.feet.y).toBeCloseTo(2.4, 1);
    expect(w.feet.z).toBeLessThan(-4);
    // A miss just lands her back in the yard.
    const miss = play(simOn(terrain, { x: -14, y: 0, z: -1.5 }, "iso"), keys("Space"), 1);
    play(miss, NO_INTENT, seconds(2));
    expect(miss.feet.y).toBeCloseTo(0);
  });

  it("is fitted to her: she catches the loft's edge from the ground, and climbs out at the far bank", () => {
    // The loft's edge is 2.4 m up; her jump lifts her feet 1.1 m and she catches 1.46 m above them.
    const w = play(simOn(terrain, { x: -14, y: 0, z: -3.3 }, "iso"), NORTH, 10);
    play(w, { ...NORTH, jump: true }, 1);
    untilHang(w, NORTH);
    expect(w.s.mode.kind).toBe("hang");
    play(w, keys("KeyW"), seconds(CLIMB_TIME) + 5);
    expect(w.feet.y).toBeCloseTo(2.4, 1);
    // Out of the pond at the far bank, level with the water, where the controls say she can.
    const swimmer = play(simOn(terrain, { x: 16, y: -0.5, z: 0 }, "side"), keys("KeyD"), seconds(2));
    expect(last(swimmer)).toMatchObject({ pose: "swim", canClimb: true });
    play(swimmer, keys("KeyD", "Space"), 1);
    untilHang(swimmer, keys("KeyD"));
    expect(swimmer.s.mode.kind).toBe("hang");
    play(swimmer, keys("KeyW"), seconds(CLIMB_TIME) + 5);
    expect(swimmer.feet.y).toBeCloseTo(0, 1);
    expect(swimmer.feet.x).toBeGreaterThan(17);
  });

  it("slides down the chute to a landing in the yard, and walks back up the plain slope", () => {
    const top = topAt(solid("chute"), -11.6, -6.5)!;
    const w = play(simOn(terrain, { x: -11.6, y: top, z: -6.5 }, "iso"), NO_INTENT, seconds(4));
    expect(w.drives.some((d) => d.pose === "slide")).toBe(true);
    expect(w.s.mode.kind).toBe("ground");
    expect(w.feet.y).toBeCloseTo(0, 1);
    expect(w.feet.x).toBeGreaterThan(-6.5);
    expect(w.feet.x).toBeLessThan(-1);
    // Up the way back, onto the loft.
    const up = play(simOn(terrain, { x: -17.6, y: 0, z: 3.6 }, "iso"), STROLL, seconds(9));
    expect(up.feet.y).toBeCloseTo(2.4, 1);
    expect(up.feet.z).toBeLessThan(-4);
  });

  it("hangs from the bough", () => {
    const w = play(simOn(terrain, { x: -9, y: 0, z: 5 }, "iso"), keys("Space"), 1);
    untilHang(w, NO_INTENT);
    expect(w.s.mode.kind).toBe("hang");
    expect(last(w).pose).toBe("hang");
    play(w, keys("KeyS"), seconds(1.5));
    expect(w.feet.y).toBeCloseTo(0);
  });

  it("wades in, swims, dives under the wall, and climbs out over the far bank", () => {
    const w = play(simOn(terrain, { x: 7, y: -0.5, z: 0 }, "side"), keys("KeyD"), 10);
    expect(last(w).pose).toBe("wade");
    play(w, keys("KeyD"), seconds(7));
    expect(w.s.mode.kind).toBe("swim");
    // The wall stops her at the surface, her feet 0.76 m under it. It has no edge to catch, so the controls say only how to dive.
    expect(w.feet.x).toBeGreaterThan(12.6);
    expect(w.feet.x).toBeLessThan(12.9);
    expect(w.feet.y).toBeCloseTo(-sized(FLOAT), 2);
    expect(last(w)).toMatchObject({ canDive: true, canClimb: false });
    play(w, keys("KeyS"), seconds(DIVE_HOLD) + seconds(2.4));
    expect(w.s.mode.kind).toBe("dive");
    play(w, stick(1, -0.2), seconds(2));
    expect(w.feet.x).toBeGreaterThan(13.2);
    play(w, NO_INTENT, seconds(6));
    expect(w.s.mode.kind).toBe("swim");
    play(w, keys("KeyD"), seconds(4));
    // By the far bank, whose edge she can catch, they say how to climb out.
    expect(last(w)).toMatchObject({ pose: "swim", canClimb: true });
    play(w, keys("KeyD", "Space"), 1);
    untilHang(w, keys("KeyD"));
    expect(w.s.mode.kind).toBe("hang");
    play(w, keys("KeyW"), seconds(CLIMB_TIME) + 5);
    expect(w.feet.y).toBeCloseTo(0, 1);
    expect(w.feet.x).toBeGreaterThan(17);
  });

  it("creeps past the dog, and runs only once the race has started", () => {
    let state = start();
    expect(paceAt(course, state, { x: -3, z: 0 })).toBe("stealth");
    expect(paceAt(course, state, { x: -8, z: 0 })).toBeNull();
    expect(paceAt(course, state, { x: 23, z: 0 })).toBeNull();
    const post = { location: "lane", x: 21.4, z: 0 };
    const offer = offerAt(course, state, post)!;
    expect(offer.id).toBe("start-race");
    state = interact(course, state, offer.id, post).state;
    expect(paceAt(course, state, { x: 23, z: 0 })).toBe("pursuit");
    // Nothing about the pace is saved: it is read from the race's fact.
    expect(state.world.facts).toEqual({ racing: true });
    expect(offerAt(course, state, post)?.id).not.toBe("start-race");
  });

  it("fails an attempt in the ditch, and ends at the post", () => {
    const state = start();
    expect(footing(course, state, { location: "lane", x: 25.5, z: 0, y: -1.5 }, new Set())).toMatchObject({ kind: "fail", by: "ditch" });
    // The post stands on the lane and stops her: run up against it, she is offered it, facing it.
    const post = { location: "lane", x: 30, z: 0 };
    expect(offerAt(course, state, post, { facing: { x: 1, z: 0 } })?.id).toBe("finish");
    expect(offerAt(course, state, post, { facing: { x: -1, z: 0 } })).toBeNull();
    const end = interact(course, state, "finish", post);
    expect(end.events).toContainEqual({ kind: "ended", ending: "at-the-post" });
  });
});
