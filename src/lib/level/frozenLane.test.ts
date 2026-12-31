// The invented frozen lane: it is valid, its puddles lie where they can be glided over, its ground takes
// prints where it should, and it plays from the yard to the gate.
import { describe, expect, it } from "vitest";
import { ELLI } from "../traversal/body";
import { iceAt, isOn } from "../traversal/ice";
import { keys, play, simOn } from "../traversal/testing";
import { groundBelow } from "../traversal/terrain";
import type { LevelState, Place } from "./contract";
import frozen from "./fixtures/frozen-lane.level";
import { landOf } from "./landscape/land";
import { checkpointsAt } from "./place";
import { worldTerrain } from "./reach";
import { glowShares } from "./roomLight";
import { arrive, commitStaged, interact, offerAt, reach, startLevel } from "./state";
import { keepsTracks, takesPrint } from "./tracks";
import { validateLevel } from "./validate";

function started(): LevelState {
  const s = startLevel(frozen, {});
  if (!s.ok) throw new Error(s.message);
  return s.state;
}
/** The world once she has whistled and the moment it stages is over. */
function whistled(s: LevelState, at: Place): LevelState {
  const step = interact(frozen, s, "whistle", at);
  const e = step.events.find((x) => x.kind === "staged");
  if (e?.kind !== "staged") throw new Error("nothing is staged");
  return commitStaged(frozen, step.state, e.staged).state;
}
const terrain = worldTerrain(frozen, started().world);

describe("the frozen lane", () => {
  it("is valid", () => {
    expect(validateLevel(frozen, { file: "frozen-lane" }).problems).toEqual([]);
  });

  it("has ground without a step all along its lane, the ice included", () => {
    for (let x = 8.2; x < 45.8; x += 0.1) expect(Math.abs(groundBelow(terrain, x, 0, 0.4)), `at x ${x.toFixed(1)}`).toBeLessThan(ELLI.radius / 4);
  });

  it("has a puddle in the yard and one across the lane, long enough to glide on", () => {
    const [yard, lane] = terrain.ice;
    expect([yard!.id, lane!.id]).toEqual(["yard-puddle", "lane-puddle"]);
    const w = play(simOn(terrain, { x: 18, y: 0, z: 0 }, "side"), keys("KeyD", "ShiftLeft"), 240);
    const gliding = w.drives.filter((d) => d.pose === "glide");
    expect(gliding.length).toBeGreaterThan(60);
    const back = play(simOn(terrain, { x: 32, y: 0, z: 0 }, "side"), keys("KeyA", "ShiftLeft"), 240);
    expect(back.drives.some((d) => d.pose === "glide" && d.velocity.x < 0)).toBe(true);
  });

  it("takes prints in the yard and on the lane, and none in the shed, on the ice or where the snow is gone", () => {
    expect(keepsTracks(frozen)).toBe(true);
    const land = landOf(frozen)!;
    const takes = (x: number, z: number) => takesPrint(frozen, land, terrain, { x, z, yaw: 0, long: 0.23, side: 1 }, 0);
    expect([takes(-1, 4), takes(16, 0), takes(5, 0.2)]).toEqual([true, true, true]);
    expect([takes(-10.4, -6), takes(-5, 3), takes(24.7, 0), takes(-11.5, 6)]).toEqual([false, false, false, false]);
  });

  it("has its window go dark for good once she has whistled, and with it what the ice gives back", () => {
    const s = started();
    const at = { location: "lane", x: 25.6, z: 0 };
    expect(iceAt(terrain.ice, { ...at, y: 0 })?.id).toBe("lane-puddle");
    expect(glowShares(frozen, s, "evening")["window-light"]).toBe(1);
    expect(offerAt(frozen, s, at)?.id).toBe("whistle");
    const dark = whistled(s, at);
    expect(glowShares(frozen, dark, "evening")["window-light"]).toBe(0);
    expect(offerAt(frozen, dark, at)).toBeNull();
  });

  it("has its lamps where the ice can give them back, its leaf in it, and nothing standing on it", () => {
    const [yard, lane] = terrain.ice;
    expect(isOn(yard!, -5.5, 3.5)).toBe(true);
    for (const s of frozen.shapes!.filter((o) => ["post", "cottage", "spruce"].includes(o.id))) for (const i of [yard!, lane!]) expect(isOn(i, s.at[0], s.at[2])).toBe(false);
  });

  it("plays from the yard, along the lane and in at the gate, to its end", () => {
    let s = arrive(frozen, started(), "comes-onto-the-lane", { location: "lane", x: 9.5, z: 0 }).state;
    expect(s.world.facts["on-the-lane"]).toBe(true);
    s = reach(frozen, s, checkpointsAt(frozen, { x: 14, z: 0 })[0]!).state;
    expect(s.checkpoint).toBe("by-the-lane");
    s = whistled(s, { location: "lane", x: 26, z: 0 });
    const gate = { location: "lane", x: 43.6, z: 0 };
    expect(offerAt(frozen, s, gate)?.id).toBe("home");
    expect(interact(frozen, s, "home", gate).state.world.ending).toBe("at-home");
  });
});
