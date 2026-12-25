// How a room's roof, its walls and its open doors fade: once Elli's place has set a fade going, it
// runs at its own pace, whether she stops, creeps or runs, and turns back when she does.
import { describe, expect, it } from "vitest";
import type { Id, LevelModule, Spot, WorldState } from "./contract";
import { FADE, doorKey, goneBy, opacityAt, roomsWith, stepFades, wallsKey, type Fades } from "./fading";
import yard from "./fixtures/cottage-yard.level";
import { occluders } from "./occlusion";
import { locate } from "./place";
import { initialWorld } from "./state";
import { shotAt } from "./turns";
import { walkLevel } from "./walkLevel";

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

describe("a room's door", () => {
  it("stays whole while shut, inside and out, and open while Elli is outside", () => {
    const shut = play(yard, initialWorld(yard), INSIDE, "cottage");
    expect(shut.go(FRONT, INSIDE, 0, 1).at(-1)).toBe(0);
    const open = play(yard, opened(yard, "front-door"), OUTSIDE, "yard");
    expect(open.go(FRONT, OUTSIDE, 0, 1).at(-1)).toBe(0);
    expect(open.solids()).toContain("front-door#0");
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
    const elli = play(yard, initialWorld(yard), INSIDE, "cottage");
    expect(elli.solids()).toContain("side-door#0");
    elli.world = opened(yard, "side-door");
    const seen = elli.go(SIDE, INSIDE, 0, 1);
    expect(seen[0]).toBeGreaterThan(0);
    expect(took(seen)).toBeCloseTo(FADE.seconds, 1);
    expect(elli.gone(FRONT)).toBe(0);
    expect(elli.solids()).not.toContain("side-door#0");
    // Shut again, it comes back.
    elli.world = initialWorld(yard);
    expect(elli.go(SIDE, INSIDE, 0, 1).at(-1)).toBe(0);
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
