// Where Elli is while she is being put somewhere, as the level's watch and its fading read it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ADULT, body } from "../lib/traversal/body";

// These tests play the grown Elli, whose middle stands this far above her feet.
const CENTER = ADULT.center;

// The keyboard's listeners need a window; these tests press no keys.
vi.hoisted(() => {
  (globalThis as { window?: unknown }).window ??= { addEventListener: () => {}, removeEventListener: () => {}, location: { search: "" } };
});
const { elliNow, playerState } = await import("./input");
const { figureStore } = await import("../lib/figure");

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
    playerState.teleport = { x: 2, z: 1, y: 0.5 };
    expect(elliNow().y).toBeCloseTo(0.5 + CENTER, 9);
    expect(playerState.position.toArray()).toEqual([-3, 0.8, 3]);
    playerState.teleport = null;
    expect(elliNow()).toBe(playerState.position);
  });
});

describe("where Elli is as the figure changes", () => {
  afterEach(() => figureStore.set({ figure: "adult", outfit: "dark" }));

  it("is on the same feet: her middle moves with her size at once, before her body is built anew", () => {
    // Standing on a ledge 2 m up.
    playerState.position.set(-3, 2 + CENTER, 3);
    figureStore.set({ figure: "child-6" });
    expect(body.center).toBeCloseTo(0.575, 9);
    expect(playerState.position.toArray()).toEqual([-3, expect.closeTo(2 + body.center, 9), 3]);
    // Put somewhere, she is read with her own middle too.
    playerState.teleport = { x: 1, z: 1 };
    expect(elliNow().y).toBeCloseTo(body.center, 9);
    playerState.teleport = null;
    figureStore.set({ figure: "adult" });
    expect(playerState.position.y).toBeCloseTo(2 + CENTER, 9);
  });

  it("doesn't move for what she wears", () => {
    playerState.position.set(0, CENTER, 0);
    figureStore.set({ outfit: "nightgown" });
    expect(playerState.position.y).toBe(CENTER);
  });
});
