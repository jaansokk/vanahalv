// The house of white bread: that a level sees into each room and no further, that its doors and bites fit
// where they are placed, and that it is cheap enough to draw.
import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { partGeometry } from "../../world/HeritageBuildings";
import { placeBuilding } from "../level/placeBuilding";
import { layersOf, findThing, poseOf } from "../made/catalogue";
import { BITTEN, LOCKS, OPENINGS } from "../made/things/breadhouse";
import { placing } from "../made/moving";
import { breadHouse } from "./breadHouse";

const house = placeBuilding("bread_house", { id: "it", at: { x: 0, z: 0 }, yaw: 90, outside: "yard", rooms: { room: { id: "room", name: "room", view: "iso" }, chamber: { id: "chamber", name: "chamber", view: "iso" } } });
const hiddenFrom = (part: string) => [...new Set(house.shapes.filter((s) => s.of!.part === part).map((s) => (s.hiddenFrom ?? []).join(" ")))];
const pieces = breadHouse.parts.flatMap((p) => Object.values(partGeometry(breadHouse, p)).filter((g) => g !== null).map((geometry) => ({ part: p.name, geometry })));
/** Where a part of a made thing reaches, in a state. */
const reach = (id: string, part: string, state: string) => {
  const thing = findThing(id)!;
  const { at, turn } = placing(poseOf(thing, state, part));
  const box = new Box3();
  for (const l of layersOf(thing)) {
    const p = l.geometry.getAttribute("position");
    if (l.part === part) for (let i = 0; i < p.count; i++) box.expandByPoint(new Vector3().fromBufferAttribute(p, i).applyQuaternion(turn).add(at));
  }
  return box;
};

describe("the house of white bread", () => {
  it("opens the room and leaves the chamber closed, and opens both from the chamber", () => {
    expect(hiddenFrom("standing")).toEqual([""]);
    for (const part of ["room-front", "room-shell"]) expect(hiddenFrom(part)).toEqual(["room chamber"]);
    expect(hiddenFrom("chamber-shell")).toEqual(["chamber"]);
    expect(hiddenFrom("partition")).toEqual(["chamber"]);
  });

  it("keeps the crust of its front out of the room, whose light would leave it dark from outside", () => {
    const { area, ceiling } = breadHouse.rooms[0]!;
    let least = Infinity;
    for (const { geometry } of pieces.filter((p) => p.part === "room-front")) {
      const [p, n] = [geometry.getAttribute("position"), geometry.getAttribute("normal")];
      // The outer face: what is cut through the wall faces along it, and lies deeper.
      for (let i = 0; i < p.count; i++) if (n.getZ(i) > 0.7 && p.getY(i) < ceiling && p.getX(i) > area.x[0] + 0.2 && p.getZ(i) > 2.6 && Math.abs(p.getX(i)) > 2.4) least = Math.min(least, p.getZ(i));
    }
    expect(least).toBeGreaterThan(area.z[1] - 0.02);
  });

  it("costs not much more than half of what the whole loaf does", () => {
    const doors = ["bread-house-door", "bread-house-low-door", "bread-house-high-bite", "bread-house-low-bite"].flatMap((id) => layersOf(findThing(id)!));
    const all = [...pieces, ...doors].map((d) => d.geometry.getAttribute("position").count / 3);
    expect(all.reduce((a, b) => a + b, 0)).toBeLessThan(75_000);
    expect(all.length).toBeLessThanOrEqual(40);
  });

  it("has a front door that closes its opening, with its lock away from the hinge, and goes right back against the wall", () => {
    const { door } = OPENINGS;
    const shut = reach("bread-house-door", "leaf", "shut");
    expect([shut.min.x, shut.max.x, shut.max.y].map((v, i) => Math.abs(v) - [door.half, door.half, door.high][i]! > -0.01)).toEqual([true, true, true]);
    expect(LOCKS.front.x).toBeGreaterThan(0);
    const open = reach("bread-house-door", "leaf", "open");
    expect(open.max.x).toBeLessThan(-door.half + 0.1);
    // All of it before the crust, whose belly is 0.29 m before the leaf.
    expect(open.min.z).toBeGreaterThan(0.25);
  });

  it("has a bite to close with each piece of crust, clear of the door and the window", () => {
    const { door, window } = OPENINGS;
    BITTEN.forEach((b, i) => {
      const crust = reach(i ? "bread-house-low-bite" : "bread-house-high-bite", "crust", "torn");
      expect(crust.getSize(new Vector3()).x).toBeGreaterThan(0.3);
      expect(b.x + crust.min.x).toBeGreaterThan(door.x + door.half + 0.1);
      expect(crust.max.y < window.foot || b.x + crust.max.x < window.x - window.half).toBe(true);
    });
  });
});
