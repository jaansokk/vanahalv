// What the lit materials are told of the rooms' light. How they light by it is in ./gpu/lit.test.ts.

import { describe, expect, it } from "vitest";
import type { Shining } from "../lib/level/roomLight";
import { PLACES, ROOMS, SOURCES, roomsAre, shine, uniforms } from "./roomShaders";

describe("the rooms' light", () => {
  it("keeps a place for every room's sources", () => {
    const at = (id: string, room: number, x: number): Shining => ({ id, at: [x, 1, 0], colour: "#ffffff", strength: 2, reach: 5, room });
    shine([at("yard", -1, 9), at("a", 0, 1), at("b", 2, 2), at("c", 0, 3)]);
    const { uRoomSourceAt, uRoomSourceColour } = uniforms;
    const placed = () => uRoomSourceColour.value.flatMap((c, i) => (c.w > 0 ? [[Math.floor(i / SOURCES), uRoomSourceAt.value[i]!.x, c.x, c.w]] : []));
    expect(placed()).toEqual([[0, 1, 2, 5], [0, 3, 2, 5], [2, 2, 2, 5], [ROOMS, 9, 2, 5]]);
    // One that goes out leaves nothing behind.
    shine([at("c", 0, 3)]);
    expect(placed()).toEqual([[0, 3, 2, 5]]);
    shine([]);
    expect(placed()).toEqual([]);
    expect(uRoomSourceAt.value).toHaveLength(PLACES);
  });

  it("knows the box round all the rooms, and that nothing is in one where there are none", () => {
    const { uRoomCount, uRoomsLeast, uRoomsMost, uRoomMax } = uniforms;
    roomsAre([{ min: [1, 0, -4], max: [3, 2, -2] }, { min: [-5, 1, -3], max: [-1, 4, 6] }]);
    expect(uRoomCount.value).toBe(2);
    expect(uRoomMax.value[1]!.toArray()).toEqual([-1, 4, 6]);
    expect([uRoomsLeast.value.toArray(), uRoomsMost.value.toArray()]).toEqual([[-5, 0, -4], [3, 4, 6]]);
    roomsAre([]);
    expect(uRoomCount.value).toBe(0);
    expect(uRoomsLeast.value.x).toBeGreaterThan(uRoomsMost.value.x);
  });
});
