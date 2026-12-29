// How a room's roof, its walls and its doors fade: once Elli's place has set a fade going, it
// runs at its own pace, whether she stops, creeps or runs, and turns back when she does.
import { describe, expect, it } from "vitest";
import { hidesFrom } from "./building";
import type { Id, LevelModule, ObjectDef, ShapeDef, Spot, WorldState } from "./contract";
import { FADE, doorKey, goneBy, opacityAt, roomsWith, stepFades, wallHiddenFrom, wallsKey, type Fades } from "./fading";
import yard from "./fixtures/cottage-yard.level";
import { occluders } from "./occlusion";
import { locate } from "./place";
import { initialWorld } from "./state";
import { shotAt } from "./turns";
import { walkLevel } from "./walkLevel";
import { WALK_INS } from "../walkIn";

const DT = 1 / 60;
const WALLS = wallsKey(["cottage"])!;
const FRONT = doorKey("front-door");
const SIDE = doorKey("side-door");

const opened = (module: LevelModule, ...ids: Id[]): WorldState => {
  const world = initialWorld(module);
  return { ...world, objects: { ...world.objects, ...Object.fromEntries(ids.map((id) => [id, { ...world.objects[id]!, state: "open" }])) } };
};

/** Elli in a level, one frame after another. */
function play(module: LevelModule, world: WorldState, at: Spot, location: Id) {
  let fades: Fades = stepFades(module, world, shotAt(module, location, at));
  const run = {
    world,
    /** Stands or moves to `to` at `speed` metres a second, for `seconds` or until she is there. Returns how gone `key` was, frame by frame. */
    go(key: string, to: Spot = at, speed = 1.4, seconds = Infinity) {
      const seen: number[] = [];
      for (let t = 0; t < seconds - 1e-9; t += DT) {
        const [dx, dz] = [to.x - at.x, to.z - at.z];
        const left = Math.hypot(dx, dz);
        if (left < 1e-9 && seconds === Infinity) break;
        const step = left === 0 ? 0 : Math.min(1, (speed * DT) / left);
        at = { x: at.x + dx * step, z: at.z + dz * step };
        location = locate(module.locations, at, location) ?? location;
        fades = stepFades(module, run.world, shotAt(module, location, at), fades, DT);
        seen.push(goneBy(fades, key));
      }
      return seen;
    },
    gone: (key: string) => goneBy(fades, key),
    solids: () => occluders(module, run.world, fades).map((s) => s.id),
  };
  return run;
}

/** How long a fade took, from its first frame to its end, in seconds. */
const took = (seen: number[]) => (seen.findIndex((g) => g === 1) - seen.findIndex((g) => g > 0) + 1) * DT;

const OUTSIDE = { x: -8, z: -1 };
const SILL = { x: -8, z: -2.3 };
const INSIDE = { x: -8, z: -5 };

describe("what leans outside on a wall of a room", () => {
  const RAKE: ObjectDef = { id: "rake", name: "front-door", location: "yard", at: { x: -6.8, z: -2.6 }, boxes: [{ at: [0, 0.7, 0], size: [0.1, 1.4, 0.1] }] };
  const rakes = (hiddenFrom?: readonly Id[]): LevelModule => ({ ...yard, objects: [...yard.objects!, { ...RAKE, ...(hiddenFrom ? { hiddenFrom } : {}) }] });
  const isThere = (module: LevelModule, at: Spot, location: Id) => play(module, opened(module, "front-door"), at, location).solids().some((id) => id.startsWith("rake"));

  it("goes with it while Elli is inside, and is there again from outside", () => {
    const module = rakes(["cottage"]);
    expect(isThere(module, OUTSIDE, "yard")).toBe(true);
    expect(isThere(module, INSIDE, "cottage")).toBe(false);
    // Without that it stays, as anything out there does.
    expect(isThere(rakes(), INSIDE, "cottage")).toBe(true);
  });

  it("fades by itself where no wall goes with the same rooms", () => {
    const module = rakes(["cottage", "yard"]);
    expect(play(module, initialWorld(module), OUTSIDE, "yard").gone(wallsKey(["cottage", "yard"])!)).toBe(1);
  });
});

describe("a room's roof and walls", () => {
  it("go in a set time however fast Elli walks in, and at the same even pace", () => {
    for (const speed of [0.7, 1.4, 3]) {
      const seen = play(yard, opened(yard, "front-door"), OUTSIDE, "yard").go(WALLS, INSIDE, speed);
      expect(seen[0]).toBe(0);
      expect(took(seen), `${speed} m/s`).toBeCloseTo(FADE.seconds, 1);
      const steps = seen.slice(1).map((g, i) => g - seen[i]!).filter((d) => d > 0);
      for (const d of steps.slice(0, -1)) expect(d).toBeCloseTo(DT / FADE.seconds, 9);
    }
  });

  it("go all the way when she stops on the sill, and stay gone while she stands there", () => {
    const elli = play(yard, opened(yard, "front-door"), OUTSIDE, "yard");
    elli.go(WALLS, SILL);
    expect(elli.gone(WALLS)).toBeLessThan(1);
    const still = elli.go(WALLS, SILL, 0, 1);
    expect(still.at(-1)).toBe(1);
    expect(still.every((g, i) => g >= (still[i - 1] ?? 0))).toBe(true);
  });

  it("come back in the same way as she leaves, and turn round partway when she does", () => {
    const elli = play(yard, opened(yard, "front-door"), INSIDE, "cottage");
    expect(elli.gone(WALLS)).toBe(1);
    const out = elli.go(WALLS, OUTSIDE);
    elli.go(WALLS, OUTSIDE, 0, 1);
    expect(out.filter((g) => g < 1).length).toBeGreaterThan(0);
    expect(elli.gone(WALLS)).toBe(0);
    // In for a moment and out again: it goes back from where it was, with no jump.
    const seen = [...elli.go(WALLS, SILL), ...elli.go(WALLS, OUTSIDE, 3), ...elli.go(WALLS, OUTSIDE, 0, 1)];
    expect(Math.max(...seen)).toBeGreaterThan(0);
    expect(Math.max(...seen)).toBeLessThan(1);
    expect(seen.at(-1)).toBe(0);
    seen.forEach((g, i) => expect(Math.abs(g - (seen[i - 1] ?? 0))).toBeLessThanOrEqual(DT / FADE.seconds + 1e-9));
  });

  it("never flicker as she sways where a fade starts", () => {
    const elli = play(yard, opened(yard, "front-door"), OUTSIDE, "yard");
    // Where the shot is `FADE.goes` the cottage's: a step onto the sill.
    let z = -1.9;
    while (shotAt(yard, "yard", { x: -8, z }).blend < FADE.goes) z -= 0.001;
    const seen = Array.from({ length: 60 }, (_, i) => elli.go(WALLS, { x: -8, z: z + (i % 2 ? 0.02 : -0.02) }, 2, 2 * DT)).flat();
    seen.forEach((g, i) => expect(g).toBeGreaterThanOrEqual(seen[i - 1] ?? 0));
    expect(seen.at(-1)).toBe(1);
  });

  it("are at their end at once where she is put, and ease at both ends", () => {
    expect(play(yard, initialWorld(yard), INSIDE, "cottage").gone(WALLS)).toBe(1);
    expect(play(yard, initialWorld(yard), OUTSIDE, "yard").gone(WALLS)).toBe(0);
    expect([0, 0.5, 1].map(opacityAt)).toEqual([1, 0.5, 0]);
    expect(1 - opacityAt(0.1)).toBeLessThan(0.05);
  });
});

describe("a shut door", () => {
  const WAY = { "+x": [1, 0], "-x": [-1, 0], "+z": [0, 1], "-z": [0, -1] } as const;

  it("keeps every building's room closed as she comes up to it, whatever porch it has, until it opens", () => {
    let porches = 0;
    for (const b of WALK_INS) {
      const m = walkLevel(b.id);
      const within = (x: number, z: number) => m.locations.some((l) => l.kind === "interior" && x > l.area.x[0] && x < l.area.x[1] && z > l.area.z[0] && z < l.area.z[1]);
      const outer = m.buildings!.flatMap((x) => x.doorways ?? []).filter((d) => !within(d.at.x + WAY[d.out][0] * 0.6, d.at.z + WAY[d.out][1] * 0.6));
      for (const d of outer) {
        const [x, z] = WAY[d.out];
        const before = (far: number) => ({ x: d.at.x + x * far, z: d.at.z + z * far, y: d.at.y ?? 0 });
        // An opening that never had a door, as an open shelter's front, holds nothing back.
        const doors = m.locations.find((l) => l.id === d.room)!.doors?.filter((id) => {
          const at = m.objects!.find((o) => o.id === id)!.at;
          return Math.hypot(at.x - d.at.x, at.z - d.at.z) < 1.2;
        });
        if (!doors?.length) continue;
        const outside = locate(m.locations, before(3), "yard")!;
        const elli = play(m, initialWorld(m), before(3), outside);
        const roof = wallsKey(m.shapes!.find((s) => s.hiddenFrom?.includes(d.room))!.hiddenFrom)!;
        elli.go(roof, before(0.3));
        elli.go(roof, before(0.3), 0, 1);
        const name = `${b.id}: ${doors.join(" and ")}`;
        expect(m.shapes!.filter((s) => s.hiddenFrom && elli.gone(wallsKey(s.hiddenFrom)!) > 0).map((s) => s.id), name).toEqual([]);
        for (const id of doors) expect(elli.gone(doorKey(id)), name).toBe(0);
        // Under a porch, where the camera has turned part of the way by now, it goes as soon as the door opens.
        const early = shotAt(m, outside, before(0.3)).blend >= FADE.goes;
        elli.world = opened(m, ...doors);
        const seen = elli.go(roof, before(0.3), 0, 1);
        expect(seen.at(-1), name).toBe(early ? 1 : 0);
        if (early) {
          expect(took(seen), name).toBeCloseTo(FADE.seconds, 1);
          porches += 1;
        }
      }
    }
    expect(porches).toBeGreaterThan(5);
  });

  it("leaves the room open to view while she stands inside, right up to it", () => {
    const elli = play(yard, initialWorld(yard), INSIDE, "cottage");
    const seen = [...elli.go(WALLS, { x: -8, z: -2.3 }), ...elli.go(WALLS, { x: -8, z: -2.3 }, 0, 1)];
    expect(Math.min(...seen)).toBe(1);
  });
});

describe("a room's door", () => {
  it("stays whole while Elli is outside, shut or open", () => {
    for (const world of [initialWorld(yard), opened(yard, "front-door")]) {
      const elli = play(yard, world, OUTSIDE, "yard");
      expect(elli.go(FRONT, OUTSIDE, 0, 1).at(-1)).toBe(0);
      expect(elli.solids()).toContain("front-door#0");
    }
  });

  it("shut, is never left standing without its wall, and stays in a wall that stays", () => {
    // In by the front door, past the side door, shut in a wall that goes with the front's, and the back door in the far wall.
    const elli = play(yard, opened(yard, "front-door"), OUTSIDE, "yard");
    for (const to of [SILL, INSIDE, OUTSIDE]) {
      elli.go(SIDE, to);
      expect(elli.gone(SIDE)).toBe(elli.gone(WALLS));
      expect(elli.gone(doorKey("back-door"))).toBe(0);
    }
    expect(play(yard, initialWorld(yard), INSIDE, "cottage").solids()).not.toContain("side-door#0");
    expect(play(yard, initialWorld(yard), INSIDE, "cottage").solids()).toContain("back-door#0");
  });

  it("shut, goes in every building from just the rooms that lose the wall it hangs in, and never between two rooms", () => {
    let went = 0;
    let stayed = 0;
    for (const b of WALK_INS) {
      const m = walkLevel(b.id);
      const world = initialWorld(m);
      const rooms = m.locations.filter((l) => l.kind === "interior");
      for (const l of rooms) for (const id of l.doors ?? []) {
        const door = m.objects!.find((o) => o.id === id)!;
        // What stands on the camera's side of a room is hidden from it: an outer wall there, and so the door in it. From the
        // room next to it, behind a door, a room shows as it does from inside.
        const between = b.doorways.some((d) => d.from !== undefined && id.replace(/-2$/, "").endsWith(`-${d.name}`));
        const turned = (door.yaw ?? 0) % 180 !== 0;
        const boxes = door.boxes!.map((x) => ({ at: [door.at.x, door.at.y! + x.at[1], door.at.z] as const, size: turned ? ([x.size[2], x.size[1], x.size[0]] as const) : x.size }));
        for (const from of rooms.filter((r) => roomsWith(m, l.id).includes(r.id))) {
          const at = { x: (from.area.x[0] + from.area.x[1]) / 2, z: from.lane ?? (from.area.z[0] + from.area.z[1]) / 2 };
          const gone = goneBy(stepFades(m, world, shotAt(m, from.id, at)), doorKey(id));
          expect(gone, `${b.id}: ${id} from ${from.id}`).toBe(!between && [l, from].every((r) => hidesFrom(boxes, { area: r.area, floor: door.at.y! - 0.7 }, r.view)) ? 1 : 0);
          if (gone) went += 1;
          else stayed += 1;
        }
      }
    }
    expect(went).toBeGreaterThan(15);
    expect(stayed).toBeGreaterThan(20);
  });

  it("isn't taken for its wall's by a wall it only meets in a corner, or by the roof on it", () => {
    const wall = (id: string, at: [number, number, number], size: [number, number, number], ...hiddenFrom: Id[]): ShapeDef => ({ id, at, size, ...(hiddenFrom.length ? { hiddenFrom } : {}) });
    const door: ObjectDef = { id: "d", name: "d", location: "room", at: { x: 1, z: 0, y: 1 }, state: "shut", solidIn: ["shut"], boxes: [{ at: [0, 0, 0], size: [1, 2, 0.1] }] };
    const level = (...shapes: ShapeDef[]) => ({ ...yard, shapes, locations: [{ ...yard.locations[0]!, id: "room" }, { ...yard.locations[0]!, id: "next" }] });
    const lintel = wall("over", [1, 2.3, 0], [1.2, 0.5, 0.2], "room");
    const right = wall("right", [2.1, 1.2, 0], [1.1, 2.4, 0.2], "room");
    expect(wallHiddenFrom(level(wall("corner", [0.3, 1.2, 1], [0.3, 2.4, 2.2]), lintel, right), door)).toEqual(["room"]);
    expect(wallHiddenFrom(level(wall("left", [0, 1.2, 0], [0.9, 2.4, 0.2]), wall("roof", [1, 2.2, 0], [6, 0.2, 6], "room", "next"), wall("right", [2.1, 1.2, 0], [1.1, 2.4, 0.2])), door)).toEqual([]);
    expect(wallHiddenFrom(level(), door)).toEqual([]);
  });

  it("standing open, goes with the walls as she walks in and comes back with them", () => {
    const elli = play(yard, opened(yard, "front-door"), OUTSIDE, "yard");
    for (const to of [SILL, INSIDE, OUTSIDE]) {
      elli.go(FRONT, to);
      expect(elli.gone(FRONT)).toBe(elli.gone(WALLS));
    }
    elli.go(FRONT, OUTSIDE, 0, 1);
    expect(elli.gone(FRONT)).toBe(0);
  });

  it("opened from inside, goes at once at the same pace, though she stands still, and no longer hides her", () => {
    // The back door, in the far wall, which stays.
    const BACK = doorKey("back-door");
    const elli = play(yard, initialWorld(yard), INSIDE, "cottage");
    expect(elli.solids()).toContain("back-door#0");
    elli.world = opened(yard, "back-door");
    const seen = elli.go(BACK, INSIDE, 0, 1);
    expect(seen[0]).toBeGreaterThan(0);
    expect(took(seen)).toBeCloseTo(FADE.seconds, 1);
    expect(elli.solids()).not.toContain("back-door#0");
    // Shut again, it comes back.
    elli.world = initialWorld(yard);
    expect(elli.go(BACK, INSIDE, 0, 1).at(-1)).toBe(0);
  });

  it("goes from every room of its own building, and from no other's", () => {
    expect(roomsWith(yard, "cottage")).toEqual(["cottage"]);
    const elli = play(yard, opened(yard, "front-door", "bake-house-door"), INSIDE, "cottage");
    expect(elli.gone(FRONT)).toBe(1);
    expect(elli.gone(doorKey("bake-house-door"))).toBe(0);
    const house = walkLevel("house_two_rooms");
    const yards = house.locations.filter((l) => l.kind === "interior" && l.id.startsWith("yard-"));
    const doors = yards.flatMap((l) => l.doors ?? []);
    expect(yards.length).toBeGreaterThan(1);
    expect(doors.length).toBeGreaterThan(1);
    for (const l of yards) {
      expect([...roomsWith(house, l.id)].sort()).toEqual(yards.map((r) => r.id).sort());
      const at = { x: (l.area.x[0] + l.area.x[1]) / 2, z: (l.area.z[0] + l.area.z[1]) / 2 };
      const inside = play(house, opened(house, ...doors), at, l.id);
      for (const d of doors) expect(inside.gone(doorKey(d)), `${d} from ${l.id}`).toBe(1);
    }
  });
});
