// The rules of doors and closed rooms on small invented cases: where a door stands and which way is
// out, the world shown with a closed room's doors held shut, and what play holds back.
import { describe, expect, it } from "vitest";
import type { LevelModule, ObjectDef, WorldState } from "./contract";
import { closedOff, closedRoomAt, closedRooms, doorMiddle, heldShut, nearestEdge, OUTSIDE, outsideDoor, restartPlace, roomOfDoor } from "./doors";
import yard from "./fixtures/cottage-yard.level";
import practice from "./fixtures/practice-yard.level";
import { startLevel, type Offer } from "./state";

const world = (m: LevelModule): WorldState => {
  const s = startLevel(m);
  if (!s.ok) throw new Error(s.message);
  return s.state.world;
};

describe("a door", () => {
  it("stands at the middle of its boxes as written, turned with it", () => {
    const d: ObjectDef = { id: "d", name: "d", location: "x", at: { x: 10, z: 5 }, yaw: 90, boxes: [{ at: [0.5, 1, 0], size: [1, 2, 0.1] }] };
    const m = doorMiddle(d);
    expect(m.x).toBeCloseTo(10, 9);
    expect(m.z).toBeCloseTo(4.5, 9);
  });

  it("leads out through the nearest wall of its room", () => {
    const area = { x: [0, 4], z: [0, 4] } as const;
    expect(nearestEdge(area, { x: 2, z: 4.05 })).toMatchObject({ out: { x: 0, z: 1 }, line: { x: 2, z: 4 } });
    expect(nearestEdge(area, { x: -0.1, z: 1 })).toMatchObject({ out: { x: -1, z: 0 } });
    expect(OUTSIDE).toBeGreaterThan(0.5 + 0.28);
  });

  it("is left, seen from the side, onto the lane, where a restore puts Elli", () => {
    const barn = yard.locations.find((l) => l.id === "barn")!;
    const door = yard.objects!.find((o) => o.id === "barn-door")!;
    expect(outsideDoor(yard, barn, door)).toMatchObject({ location: "lane", z: 0 });
    expect(outsideDoor(yard, barn, door)!.x).toBeCloseTo(16 - OUTSIDE, 9);
  });

  it("belongs to the room that lists it", () => {
    expect(roomOfDoor(yard, "barn-door")?.id).toBe("barn");
    expect(roomOfDoor(yard, "sack")).toBeNull();
  });
});

describe("a closed room", () => {
  it("closes only rooms that need a model that failed", () => {
    expect([...closedRooms(yard, new Set(["library:house_hay_bale"]))]).toEqual([]);
    expect([...closedRooms(yard, new Set(["library:house_oven_stove"]))]).toEqual(["bake-house"]);
    expect([...closedRooms(practice, new Set(["library:item_bell_hand"]))]).toEqual([]);
  });

  it("shows the world unchanged with nothing closed, and the same shown world each time", () => {
    const w = world(yard);
    expect(heldShut(yard, w, new Set())).toBe(w);
    const closed = new Set(["bake-house"]);
    expect(heldShut(yard, w, closed)).toBe(heldShut(yard, w, closed));
    // Another closed set is another view of it.
    expect(heldShut(yard, w, new Set(["bake-house"]))).toEqual(heldShut(yard, w, closed));
  });

  it("holds back what leads into it, and nothing else", () => {
    const closed = new Set(["bake-house"]);
    const offer = (o: Partial<Offer>): Offer => ({ id: "x", kind: "level", prompt: "p", name: null, place: null, reach: 1.2, ...o });
    expect(closedOff(yard, offer({ object: "bake-house-door", place: { location: "bake-house", x: 2, z: -5.5 } }), closed)).toBe(true);
    expect(closedOff(yard, offer({ kind: "take", object: "owl", place: { location: "bake-house", x: 1, z: -8 } }), closed)).toBe(true);
    expect(closedOff(yard, offer({ object: "front-door", place: { location: "cottage", x: -8, z: -2 } }), closed)).toBe(false);
    expect(closedOff(yard, offer({ kind: "put", object: "sack" }), closed)).toBe(false);
    // Put down on the yard just outside its shut door, within the sill's margin, the sack stays hers to take.
    expect(closedOff(yard, offer({ kind: "take", object: "sack", place: { location: "yard", x: 2, z: -5.1 } }), closed)).toBe(false);
    expect(closedOff(yard, offer({ object: "bake-house-door", place: { location: "bake-house", x: 2, z: -5.5 } }), new Set())).toBe(false);
  });

  it("holds its sill's margin too for where Elli stands, and restarts her outside it", () => {
    const closed = new Set(["bake-house"]);
    expect(closedRoomAt(yard, { x: 2, z: -5.2 }, closed)?.id).toBe("bake-house");
    expect(closedRoomAt(yard, { x: 2, z: -5.2 }, closed, 0)).toBeNull();
    expect(closedRoomAt(yard, { x: 2, z: -4.9 }, closed)).toBeNull();
    expect(restartPlace(yard, "in-the-bake-house", closed).location).toBe("yard");
    expect(() => restartPlace(yard, "nowhere", closed)).toThrow();
  });
});
