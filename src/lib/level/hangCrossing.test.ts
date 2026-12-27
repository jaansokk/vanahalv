// The invented hanging crossing: every place it teaches moving along a hold, driven by the traversal
// rules over the level's own terrain with the toy physics of ../traversal/testing.ts, with its hazards
// and its hedgehog as the level's pure steps have them.
import { describe, expect, it } from "vitest";
import { NO_INTENT, type Intent } from "../traversal/intent";
import type { Hanging } from "../traversal/step";
import { terrainOf } from "../traversal/terrain";
import { keys, last, play, seconds, simOn, stick, untilHang, type Sim } from "../traversal/testing";
import type { View } from "./contract";
import crossing from "./fixtures/hang-crossing.level";
import { caughtBy, freeRounds } from "./movers";
import { hazardAt, interact, offerAt, startLevel } from "./state";
import { validateLevel } from "./validate";

const terrain = terrainOf(crossing);

function start() {
  const started = startLevel(crossing);
  if (!started.ok) throw new Error(started.message);
  return started.state;
}

/** Elli at `x`, `z` in the level, with its hazards deciding where it is safe to stand. */
function at(x: number, z: number, view: View): Sim {
  const w = simOn(terrain, { x, y: 0, z }, view, view === "iso" ? { x: 0, z: -1 } : { x: 1, z: 0 });
  w.safe = (feet) => hazardAt(crossing, start(), feet) === null;
  return w;
}

/** A jump straight up into whatever is over her. */
function hang(w: Sim): Sim {
  play(w, keys("Space"), 1);
  untilHang(w, NO_INTENT);
  expect(w.s.mode.kind).toBe("hang");
  return w;
}

/** Whether the level's hazards catch her anywhere on her way from frame `from` on. */
const slipped = (w: Sim, from = 0) => w.drives.slice(from).some((d) => d.place && hazardAt(crossing, start(), d.place) !== null);

describe("the hanging crossing", () => {
  it("is a valid level", () => {
    expect(validateLevel(crossing, { file: "hang-crossing" }).problems).toEqual([]);
    expect(new Set(terrain.grips.map((g) => `${g.shape}:${g.kind}`))).toEqual(new Set(["yard-bough:branch", "block:ledge", "lane-bough:branch", "long-bough:branch", "wall:ledge"]));
  });

  it("teaches it first over plain ground, along a bough she can climb onto", () => {
    const w = hang(at(-13.5, 4, "iso"));
    expect(last(w)).toMatchObject({ canMove: true, canClimb: true });
    play(w, keys("KeyD"), seconds(4));
    expect(w.feet.x).toBeGreaterThan(-12.2);
    expect(play(w, keys("KeyS"), seconds(1.5)).feet.y).toBeCloseTo(0, 1);
  });

  it("goes along the thorny block over the ditch and round its corner to the landing, with one direction held", () => {
    const w = hang(at(-9.5, -1.75, "iso"));
    expect(last(w)).toMatchObject({ canMove: true, canClimb: false });
    // The thorns are no place to pull up onto.
    play(w, keys("KeyW"), seconds(0.5));
    expect(w.s.mode.kind).toBe("hang");
    expect(w.drives.some((d) => d.refused === "room")).toBe(true);
    play(w, NO_INTENT, 5);
    const from = w.drives.length;
    play(w, keys("KeyD"), seconds(14));
    const { hold } = w.s.mode as Hanging;
    expect(hold.facing).toMatchObject({ x: -1 });
    expect(w.feet.z).toBeLessThan(-3.3);
    expect(w.feet.z).toBeGreaterThan(-4.9);
    expect(slipped(w, from)).toBe(false);
    play(w, NO_INTENT, 5);
    play(w, keys("KeyS"), 6);
    play(w, NO_INTENT, seconds(1.5));
    expect(w.feet.y).toBeCloseTo(0, 1);
    expect(w.feet.x).toBeGreaterThan(-6);
  });

  it("can't be crossed by a jump over the yard's ditch, nor by letting go before the corner", () => {
    const run = stick(0.774, -0.633);
    const jump = play(at(-9.6, 1, "iso"), { ...run, run: true } as Intent, 20);
    play(jump, { ...run, run: true, jump: true } as Intent, 1);
    play(jump, { ...run, run: true } as Intent, seconds(2));
    expect(jump.feet.y).toBeLessThan(-1);
    const w = play(hang(at(-9.5, -1.75, "iso")), keys("KeyD"), seconds(6));
    play(w, NO_INTENT, 5);
    play(w, keys("KeyS"), 6);
    play(w, run, seconds(1.5));
    expect(w.feet.y).toBeLessThan(-1);
  });

  it("carries her over the hedgehog, which is too low to reach her, but not past it on the ground", () => {
    const state = start();
    const w = hang(at(11.3, 0, "side"));
    const from = w.drives.length;
    play(w, keys("KeyD"), seconds(16));
    expect(w.feet.x).toBeGreaterThan(16.6);
    let under = 0;
    for (let i = from; i < w.drives.length; i++) {
      const rounds = freeRounds(crossing, "before-the-hedgehog", (i - from) / 60);
      const spot = { location: "lane", ...w.drives[i]!.place! };
      expect(caughtBy(crossing, state, spot, rounds, true, true)).toBeNull();
      if (caughtBy(crossing, state, { ...spot, y: 0 }, rounds, true, true)) under++;
    }
    expect(under).toBeGreaterThan(30);
    expect(play(w, keys("KeyS"), seconds(1.5)).feet.y).toBeCloseTo(0, 1);
  });

  it("goes along the wall beside the lane, over the ditch, from bank to bank", () => {
    const w = hang(at(19.4, 0, "side"));
    expect(last(w)).toMatchObject({ canMove: true, canClimb: false });
    const from = w.drives.length;
    play(w, keys("KeyD"), seconds(18));
    expect(w.feet.x).toBeGreaterThan(26);
    expect(slipped(w, from)).toBe(false);
    play(w, NO_INTENT, 5);
    expect(play(w, keys("KeyS"), seconds(1.5)).feet.y).toBeCloseTo(0, 1);
    // A running jump along the wall brings its edge into her hands, and she goes on along it.
    const run = keys("KeyD", "ShiftLeft");
    const jump = play(at(18.8, 0, "side"), run, seconds(0.35));
    play(jump, { ...run, jump: true }, 1);
    play(jump, run, seconds(2));
    expect(jump.s.mode.kind).toBe("hang");
    expect((jump.s.mode as Hanging).pace).toBeGreaterThan(0);
    // Letting go over the ditch, she falls in.
    play(jump, NO_INTENT, 5);
    expect(play(jump, keys("KeyS"), seconds(1.5)).feet.y).toBeLessThan(-1);
  });

  it("ends at the post", () => {
    const post = { location: "lane", x: 28.9, z: 0 };
    const offer = offerAt(crossing, start(), post, { facing: { x: 1, z: 0 } })!;
    expect(offer.id).toBe("finish");
    expect(interact(crossing, start(), offer.id, post).events).toContainEqual({ kind: "ended", ending: "at-the-post" });
  });
});
