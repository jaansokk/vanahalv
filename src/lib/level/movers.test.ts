// Movers: where one walking its way back and forth stands, the reaction window after a restart, and
// a catch within reach; a watcher's eyes on their rhythm, a mover that waits while they are open,
// a watcher that catches only movement, and one that only shows it saw her.
import { describe, expect, it } from "vitest";
import type { LevelModule, LevelState, MoverDef } from "./contract";
import { along, caughtBy, eyesOpen, moverAt, REACTION_S, shutFor, watcherOf } from "./movers";
import { startLevel } from "./state";

const WAY = [
  { x: 0, z: 0 },
  { x: 4, z: 0 },
  { x: 4, z: 3 },
];

describe("a mover's way", () => {
  it("goes from the first point to the last and back, facing the way it walks", () => {
    expect(along(WAY, 0)).toMatchObject({ x: 0, z: 0, yaw: 90 });
    expect(along(WAY, 2)).toMatchObject({ x: 2, z: 0, yaw: 90 });
    expect(along(WAY, 5)).toMatchObject({ x: 4, z: 1, yaw: 0 });
    // 7 m long: at 9 m it is 2 m back from the end, walking towards the start.
    expect(along(WAY, 9)).toMatchObject({ x: 4, z: 1, yaw: 180 });
    expect(along(WAY, 14)).toMatchObject({ x: 0, z: 0 });
    expect(along(WAY, 16)).toMatchObject({ x: 2, z: 0 });
  });

  it("stands where a checkpoint puts it and waits through the reaction window", () => {
    const m: MoverDef = { id: "cart", name: "cart", location: "yard", path: WAY, speed: 2, boxes: [{ at: [0, 0, 0], size: [1, 1, 1] }], restart: { gate: 4 } };
    expect(moverAt(m, "gate", 0)).toMatchObject({ x: 4, z: 0 });
    expect(moverAt(m, "gate", REACTION_S)).toMatchObject({ x: 4, z: 0 });
    expect(moverAt(m, "gate", REACTION_S + 1)).toMatchObject({ x: 4, z: 2 });
    // Elsewhere, from the start of its way.
    expect(moverAt(m, "yard-start", REACTION_S + 1)).toMatchObject({ x: 2, z: 0 });
  });
});

describe("a watcher's eyes", () => {
  const owl: MoverDef = {
    id: "owl",
    name: "owl",
    location: "yard",
    path: [
      { x: 0, z: 0 },
      { x: 0, z: 0 },
    ],
    speed: 0.1,
    boxes: [{ at: [0, 0.2, 0], size: [0.3, 0.4, 0.3] }],
    eyes: { boxes: [{ at: [0, 0.3, 0.15], size: [0.05, 0.05, 0.02], glow: "#ffd25a" }], open: 2, shut: 3 },
    catches: { reach: 5, fail: "seen", moving: true },
  };
  const mouse: MoverDef = { id: "mouse", name: "mouse", location: "yard", path: [{ x: -4, z: 2 }, { x: 4, z: 2 }], speed: 1, waits: "owl", boxes: [{ at: [0, 0.05, 0], size: [0.1, 0.1, 0.2] }] };
  const yard = {
    format: 1,
    id: "test-yard",
    revision: 1,
    title: "t",
    languages: ["en"],
    strings: { en: { t: "Yard" } },
    locations: [{ id: "yard", name: "t", kind: "exterior", view: "iso", area: { x: [-10, 10], z: [-10, 10] } }],
    movers: [owl, mouse],
    checkpoints: [{ id: "start", location: "yard", at: { x: 0, z: 6 } }],
    start: "start",
    endings: [{ id: "end", text: "t" }],
  } as LevelModule;
  const state = (startLevel(yard) as { state: LevelState }).state;

  it("open and close on a steady rhythm that starts shut at every restart", () => {
    expect([0, 2.9, 3, 4.9, 5, 7.9, 8].map((t) => eyesOpen(owl, t))).toEqual([false, false, true, true, false, false, true]);
    expect(shutFor(owl, 10)).toBe(6);
    expect(eyesOpen(mouse, 4)).toBe(false);
  });

  it("let a mover that waits for them move only while they are shut, the same way every retry", () => {
    expect(watcherOf(yard, mouse)).toBe(owl);
    // Shut from 1.5 s, the reaction window, to 3: it walks 1.5 m; open to 5: it stands; shut again: on.
    expect(moverAt(mouse, "start", 3, owl)).toMatchObject({ x: -2.5 });
    expect(moverAt(mouse, "start", 5, owl)).toMatchObject({ x: -2.5 });
    expect(moverAt(mouse, "start", 6, owl)).toMatchObject({ x: -1.5 });
    expect(moverAt(mouse, "start", 6, owl)).toEqual(moverAt(mouse, "start", 6, watcherOf(yard, mouse)));
  });

  it("catch only movement, and only while open", () => {
    const near = { location: "yard", x: 0, z: 3 };
    expect(caughtBy(yard, state, near, "start", 4, true)).toEqual({ by: "owl", text: "seen" });
    expect(caughtBy(yard, state, near, "start", 4, false)).toBeNull();
    expect(caughtBy(yard, state, near, "start", 2, true)).toBeNull();
  });

  it("only show they saw her where the catch is harmless", () => {
    const safe = { ...yard, movers: [{ ...owl, catches: { ...owl.catches!, harmless: true } }] } as LevelModule;
    expect(caughtBy(safe, state, { location: "yard", x: 0, z: 3 }, "start", 4, true)).toEqual({ by: "owl", text: "seen", harmless: true });
  });

  it("never let a harmless sighting hide a real catch in the same moment", () => {
    const hound: MoverDef = { ...owl, id: "hound", name: "hound", eyes: undefined, catches: { reach: 5, fail: "caught" } };
    const both = { ...yard, movers: [{ ...owl, catches: { ...owl.catches!, harmless: true } }, hound] } as LevelModule;
    expect(caughtBy(both, state, { location: "yard", x: 0, z: 3 }, "start", 4, true)).toEqual({ by: "hound", text: "caught" });
  });
});
