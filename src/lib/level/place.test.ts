import { describe, expect, it } from "vitest";
import type { LocationDef, Place, TurnDef } from "./contract";
import { LOCATION_MARGIN, checkpointsAt, inArea, locate, locationAt, nearestOffer, type Placed } from "./place";
import yard from "./fixtures/practice-yard.level";

const LOCATIONS: LocationDef[] = [
  { id: "yard", name: "yard", kind: "exterior", view: "iso", area: { x: [-10, 4], z: [-5, 5] } },
  { id: "room", name: "room", kind: "interior", view: "iso", area: { x: [-8, -4], z: [-4, 0] } },
  { id: "lane", name: "lane", kind: "exterior", view: "side", area: { x: [4, 20], z: [-1, 1] } },
];

/** Walks along `xs` at `z`, from `current`, and returns the location after each step. */
function walk(xs: number[], z: number, current: string): string[] {
  const seen: string[] = [];
  for (const x of xs) {
    current = locate(LOCATIONS, { x, z }, current);
    seen.push(current);
  }
  return seen;
}

describe("inArea", () => {
  it("includes the edges, grows with a margin and shrinks with a negative one", () => {
    const a = { x: [0, 2], z: [0, 2] } as const;
    expect(inArea(a, { x: 2, z: 0 })).toBe(true);
    expect(inArea(a, { x: 2.3, z: 1 })).toBe(false);
    expect(inArea(a, { x: 2.3, z: 1 }, 0.5)).toBe(true);
    expect(inArea(a, { x: 0.3, z: 1 }, -0.5)).toBe(false);
  });
});

describe("locate", () => {
  it("puts Elli in the smallest location holding her, as a room within a yard", () => {
    expect(locate(LOCATIONS, { x: -6, z: -2 }, "room")).toBe("room");
    expect(locate(LOCATIONS, { x: -6, z: -2 }, "yard")).toBe("room");
    expect(locate(LOCATIONS, { x: 0, z: 3 }, "yard")).toBe("yard");
  });

  it("has her in the room as she steps off its sill to the side, close along the wall she came through", () => {
    const sill: TurnDef = { id: "door", from: "yard", to: "room", area: { x: [-6.5, -5.5], z: [-1, 0] }, begins: { x: -6, z: 0 }, settles: { x: -6, z: -1 } };
    const at = (x: number, z: number, current: string) => locate(LOCATIONS, { x, z }, current, [sill]);
    // On the sill the margin holds, both ways.
    expect([at(-6, -0.3, "yard"), at(-6, -0.6, "yard"), at(-6, -0.3, "room"), at(-6, 0.3, "room")]).toEqual(["yard", "room", "room", "room"]);
    // Beside it there is a wall between her and the yard, and stepping back onto it changes nothing.
    expect([at(-6.6, -0.3, "yard"), at(-6.4, -0.3, "room")]).toEqual(["room", "room"]);
    // Out in the yard by that wall she is in the yard, and another room's sill says nothing of this one.
    expect(at(-7, 0.2, "yard")).toBe("yard");
    expect(locate(LOCATIONS, { x: -7, z: -0.3 }, "yard", [{ ...sill, to: "lane" }])).toBe("yard");
  });

  it("changes the view only past a margin either way, so a pause on the boundary doesn't flicker", () => {
    // Walking east into the lane: the yard holds until she is the margin inside the lane.
    expect(walk([3.9, 4.1, 4.4, 4.6], 0, "yard")).toEqual(["yard", "yard", "yard", "lane"]);
    // Pausing and turning just inside the lane keeps the side view.
    expect(walk([4.2, 4.6, 4.2, 4.0, 3.8], 0, "lane")).toEqual(["lane", "lane", "lane", "lane", "lane"]);
    // Walking back changes it back, once she is the margin inside the yard.
    expect(walk([3.6, 3.4], 0, "lane")).toEqual(["lane", "yard"]);
    expect(LOCATION_MARGIN).toBe(0.5);
  });

  it("holds the room on its sill in both directions", () => {
    // The room's south wall is at z = 0. Coming in from the yard, then backing out.
    expect(walk([-6], 0.3, "yard")).toEqual(["yard"]);
    expect(locate(LOCATIONS, { x: -6, z: -0.3 }, "yard")).toBe("yard");
    expect(locate(LOCATIONS, { x: -6, z: -0.6 }, "yard")).toBe("room");
    expect(locate(LOCATIONS, { x: -6, z: 0.3 }, "room")).toBe("room");
    expect(locate(LOCATIONS, { x: -6, z: 0.6 }, "room")).toBe("yard");
  });

  it("keeps the last location outside every one, and follows a jump straight into another", () => {
    expect(locate(LOCATIONS, { x: 50, z: 50 }, "lane")).toBe("lane");
    // A restored checkpoint far away is well inside its location.
    expect(locate(LOCATIONS, { x: 15, z: 0 }, "room")).toBe("lane");
  });
});

describe("locationAt", () => {
  it("is where Elli stands, without the camera's margin", () => {
    // Just inside the room's sill, where the camera still shows the yard.
    expect(locationAt(LOCATIONS, { x: -6, z: -0.3 })).toBe("room");
    expect(locate(LOCATIONS, { x: -6, z: -0.3 }, "yard")).toBe("yard");
    expect(locationAt(LOCATIONS, { x: 50, z: 50 })).toBeNull();
  });
});

describe("checkpointsAt", () => {
  it("finds the checkpoints whose reach holds a spot", () => {
    expect(checkpointsAt(yard, { x: 6, z: 0 })).toEqual(["lane-start"]);
    expect(checkpointsAt(yard, { x: -4, z: 4 })).toEqual([]);
  });
});

describe("nearestOffer", () => {
  const at: Place = { location: "yard", x: 0, z: 0 };
  const offer = (id: string, place: Place | null, reach = 1.2): Placed => ({ id, place, reach });

  it("picks the nearest offer in reach, in Elli's own location", () => {
    const offers = [offer("far", { location: "yard", x: 1.1, z: 0 }), offer("near", { location: "yard", x: 0.5, z: 0.5 }), offer("out", { location: "yard", x: 2, z: 0 })];
    expect(nearestOffer(offers, at)?.id).toBe("near");
  });

  it("never reaches into another location, as through a wall", () => {
    expect(nearestOffer([offer("inside", { location: "room", x: 0.2, z: 0 })], at)).toBeNull();
  });

  it("falls back to an offer that needs no target, such as putting something down", () => {
    expect(nearestOffer([offer("out", { location: "yard", x: 3, z: 0 }), offer("put", null, 0)], at)?.id).toBe("put");
    expect(nearestOffer([offer("near", { location: "yard", x: 0.3, z: 0 }), offer("put", null, 0)], at)?.id).toBe("near");
  });
});
