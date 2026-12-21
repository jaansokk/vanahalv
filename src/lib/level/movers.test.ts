// Movers: where one walking its way back and forth stands, the reaction window after a restart, and
// a catch within reach.
import { describe, expect, it } from "vitest";
import type { MoverDef } from "./contract";
import { along, moverAt, REACTION_S } from "./movers";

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
