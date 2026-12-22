// Where Elli is while she is being put somewhere, as the level's watch and its fading read it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ELLI } from "../lib/traversal/body";

// How far Elli's middle stands above her feet.
const CENTER = ELLI.center;

// The keyboard's listeners need a window; these tests press no keys.
vi.hoisted(() => {
  (globalThis as { window?: unknown }).window ??= { addEventListener: () => {}, removeEventListener: () => {}, location: { search: "" } };
});
const { elliNow, playerState } = await import("./input");

afterEach(() => {
  playerState.teleport = null;
  playerState.position.set(0, 0.8, 0);
});

describe("where Elli is", () => {
  it("is where she stands, and where she is being put until her next frame puts her there", () => {
    playerState.position.set(-3, 0.8, 3);
    expect(elliNow()).toBe(playerState.position);
    // Resumed in a room: the watch reads the room at once, so no walk is told from where she stood.
    playerState.teleport = { x: 18.6, z: 0 };
    expect(elliNow().toArray()).toEqual([18.6, CENTER, 0]);
    expect(CENTER).toBeCloseTo(0.575, 9);
    playerState.teleport = { x: 2, z: 1, y: 0.5 };
    expect(elliNow().y).toBeCloseTo(0.5 + CENTER, 9);
    expect(playerState.position.toArray()).toEqual([-3, 0.8, 3]);
    playerState.teleport = null;
    expect(elliNow()).toBe(playerState.position);
  });
});
