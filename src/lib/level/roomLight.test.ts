// A room's own light: which rooms a level has, what is in them, and which sources shine, where and how strongly.

import { describe, expect, it } from "vitest";
import type { LevelModule, LevelState, LightSourceDef, ObjectDef } from "./contract";
import yard from "./fixtures/cottage-yard.level";
import { ROOM_LIGHT, WINDOW_LIGHT, roomAt, roomsOf, shiningAt } from "./roomLight";
import { startLevel } from "./state";

/** A small level: a room with a ceiling, an open shed without one, and the sources given. */
function level(sources: LightSourceDef[], objects: ObjectDef[] = []): LevelModule {
  return {
    format: 1,
    id: "test-rooms",
    revision: 1,
    title: "t",
    languages: ["en"],
    strings: { en: { t: "Rooms" } },
    checkpoints: [{ id: "start", location: "out", at: { x: -5, z: 0 } }],
    start: "start",
    endings: [{ id: "end", text: "t" }],
    locations: [
      { id: "out", name: "t", kind: "exterior", view: "iso", area: { x: [-20, 20], z: [-20, 20] } },
      { id: "room", name: "t", kind: "interior", view: "iso", area: { x: [0, 4], z: [0, 4] }, ceiling: 2.5 },
      { id: "shed", name: "t", kind: "interior", view: "iso", area: { x: [10, 14], z: [0, 4] } },
    ],
    sources,
    objects,
  } as LevelModule;
}

const lamp: ObjectDef = { id: "lamp", name: "lamp", location: "room", at: { x: 1, z: 1, y: 0.5 }, carry: true, state: "lit", hiddenIn: ["hidden"], boxes: [{ at: [0, 0.1, 0], size: [0.2, 0.2, 0.2] }] };
const fire: LightSourceDef = { id: "fire", at: { x: 0.5, z: 3.5, y: 0.8 }, colour: "#ff9a4a", strength: 6, reach: 5 };
const glass: LightSourceDef = { id: "glass", at: { x: 2, z: 0.3 }, colour: "#dfe6ee", strength: 3, reach: 4, window: true };

const stateOf = (m: LevelModule, objects: Partial<LevelState["world"]["objects"]> = {}, carrying: string | null = null): LevelState => {
  const s = (startLevel(m) as { state: LevelState }).state;
  return { ...s, world: { ...s.world, carrying, objects: { ...s.world.objects, ...objects } as LevelState["world"]["objects"] } };
};

describe("a room's own light", () => {
  it("knows its rooms: interiors with a ceiling, from the ground below to the ceiling", () => {
    const m = level([]);
    const rooms = roomsOf(m);
    expect(rooms.map((r) => r.id)).toEqual(["room"]);
    expect(roomAt(rooms, 2, 0, 2)).toBe(0);
    expect(roomAt(rooms, 2, 2.4, 2)).toBe(0);
    // Its roof's top, outside it and the open shed take the light outside.
    expect(roomAt(rooms, 2, 2.5, 2)).toBe(-1);
    expect(roomAt(rooms, -0.1, 1, 2)).toBe(-1);
    expect(roomAt(rooms, 12, 1, 2)).toBe(-1);
    expect(roomsOf(yard).map((r) => r.id)).toEqual(["cottage", "bake-house", "barn"]);
  });

  it("shines a source from where it is, at its strength, in its room, and a window by the time of day", () => {
    const m = level([fire, glass]);
    const s = stateOf(m);
    const day = shiningAt(m, s, "daytime", { x: 2, y: 0, z: 2 });
    expect(day).toEqual([
      { id: "glass", at: [2, ROOM_LIGHT.height, 0.3], colour: "#dfe6ee", strength: 3, reach: 4, room: 0 },
      { id: "fire", at: [0.5, 0.8, 3.5], colour: "#ff9a4a", strength: 6, reach: 5, room: 0 },
    ]);
    expect(shiningAt(m, s, "evening", { x: 2, y: 0, z: 2 }).find((l) => l.id === "glass")?.strength).toBeCloseTo(3 * WINDOW_LIGHT.evening);
    // At night a window lets nothing in: a room with no other source is dark.
    expect(shiningAt(m, s, "night", { x: 2, y: 0, z: 2 }).map((l) => l.id)).toEqual(["fire"]);
    expect(shiningAt(level([glass]), s, "night", { x: 2, y: 0, z: 2 })).toEqual([]);
  });

  it("dims a source by its object's state, and puts it out while the object is hidden or gone", () => {
    const banked: LightSourceDef = { ...fire, object: "lamp", states: { banked: 0.2, out: 0 } };
    const m = level([banked], [lamp]);
    const at = { x: 2, y: 0, z: 2 };
    expect(shiningAt(m, stateOf(m), "daytime", at)[0]?.strength).toBe(6);
    expect(shiningAt(m, stateOf(m, { lamp: { place: { location: "room", ...lamp.at }, state: "banked", yaw: 0 } }), "daytime", at)[0]?.strength).toBeCloseTo(1.2);
    expect(shiningAt(m, stateOf(m, { lamp: { place: { location: "room", ...lamp.at }, state: "out", yaw: 0 } }), "daytime", at)).toEqual([]);
    expect(shiningAt(m, stateOf(m, { lamp: { place: { location: "room", ...lamp.at }, state: "hidden", yaw: 0 } }), "daytime", at)).toEqual([]);
    expect(shiningAt(m, stateOf(m, { lamp: { place: "gone", state: "lit", yaw: 0 } }), "daytime", at)).toEqual([]);
  });

  it("carries a lamp's light in Elli's hand, into a room and out of it, and lights where it rests", () => {
    const light: LightSourceDef = { id: "lamp-light", object: "lamp", colour: "#ffc27a", strength: 4, reach: 5 };
    const m = level([light], [lamp]);
    const resting = shiningAt(m, stateOf(m), "evening", { x: 3, y: 0, z: 3 })[0];
    expect(resting).toMatchObject({ at: [1, 0.5 + ROOM_LIGHT.resting, 1], room: 0 });
    const carried = stateOf(m, { lamp: { place: "carried", state: "lit", yaw: 0 } }, "lamp");
    expect(shiningAt(m, carried, "evening", { x: 3, y: 0, z: 3 })[0]).toMatchObject({ at: [3, ROOM_LIGHT.carried, 3], room: 0 });
    // Outside, it lights the yard round her, and nothing in the room.
    expect(shiningAt(m, carried, "evening", { x: 6, y: 0, z: 2 })[0]).toMatchObject({ at: [6, ROOM_LIGHT.carried, 2], room: -1 });
  });

  it("shines only while its check holds", () => {
    const light: LightSourceDef = { id: "lamp-light", object: "lamp", colour: "#ffc27a", strength: 4, reach: 5, active: (ctx) => ctx.world.carrying === "lamp" };
    const broken: LightSourceDef = { ...fire, id: "broken", active: () => { throw new Error("no"); } };
    const m = level([light, broken], [lamp]);
    expect(shiningAt(m, stateOf(m), "evening", { x: 3, y: 0, z: 3 })).toEqual([]);
    const carried = stateOf(m, { lamp: { place: "carried", state: "lit", yaw: 0 } }, "lamp");
    expect(shiningAt(m, carried, "evening", { x: 3, y: 0, z: 3 }).map((l) => l.id)).toEqual(["lamp-light"]);
  });

  it("shines no more than a few at once: those in Elli's room first, then the nearest", () => {
    const far = (id: string, x: number): LightSourceDef => ({ ...fire, id, at: { x, z: 2 } });
    const m = level([far("out-near", 5), far("out-far", 9), far("in-a", 1), far("in-b", 3), far("in-c", 2), far("shed", 12)]);
    const inside = shiningAt(m, stateOf(m), "daytime", { x: 2, y: 0, z: 2 });
    expect(inside.map((l) => l.id)).toEqual(["in-c", "in-a", "in-b", "out-near"]);
    expect(inside).toHaveLength(ROOM_LIGHT.most);
    const outside = shiningAt(m, stateOf(m), "daytime", { x: 8, y: 0, z: 2 });
    expect(outside.map((l) => l.id)).toEqual(["out-far", "out-near", "shed", "in-b"]);
  });

  it("lights the cottage yard's cottage by its hearth, which glows low once banked", () => {
    const s = (startLevel(yard) as { state: LevelState }).state;
    const inside = { x: -8, y: 0, z: -4 };
    expect(shiningAt(yard, s, "daytime", inside).find((l) => l.id === "hearth-fire")?.strength).toBe(8);
    const banked = { ...s, world: { ...s.world, objects: { ...s.world.objects, hearth: { ...s.world.objects.hearth!, state: "banked" } } } };
    expect(shiningAt(yard, banked, "sunset", inside).find((l) => l.id === "hearth-fire")?.strength).toBeCloseTo(1.6);
  });
});
