// The camera's turns between locations and the lane's band, on the invented sluice crossing: where a
// turn begins and settles, a camera that follows how far along Elli is, so stopping holds it and
// walking back reverses it, the lens of each location, and leading Elli onto a lane without a snap.
import { describe, expect, it } from "vitest";
import { cameraPose, type Vec3 } from "../controls";
import type { LevelModule, LocationDef } from "./contract";
import crossing from "./fixtures/sluice-crossing.level";
import { BAND_MAX, BOOK_VIEW, bandOf, bandVelocity, hiddenIn, lensOf, movementView, onLane, readingPose, shotAt, shotPose, turnAt, turnProgress, type Pose } from "./turns";

const turn = (id: string) => crossing.turns!.find((t) => t.id === id)!;
const at = (x: number, z: number, y = 0.83): Vec3 => ({ x, y, z });
const close = (a: Pose, b: Pose) => {
  for (const k of ["x", "y", "z"] as const) {
    expect(a.position[k]).toBeCloseTo(b.position[k], 9);
    expect(a.target[k]).toBeCloseTo(b.target[k], 9);
  }
  expect(a.fov).toBeCloseTo(b.fov, 9);
};
const gap = (a: Pose, b: Pose) => Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y, a.position.z - b.position.z);

describe("a location's lens", () => {
  it("is the game's own camera at full distance, in either view, on the lane at z = 0", () => {
    for (const view of ["iso", "side"] as const) {
      const location: LocationDef = { id: "here", name: "here", kind: "exterior", view, area: { x: [-5, 5], z: [-5, 5] } };
      const module = { locations: [location] } as unknown as LevelModule;
      const p = at(1.5, view === "side" ? 0 : 2, 1.2);
      close(shotPose(shotAt(module, "here", p), p), cameraPose(view, p));
    }
  });

  it("comes closer along the same sightline, at the same field of view, in a closer interior of either view", () => {
    const sight = (q: Pose) => ({ x: q.position.x - q.target.x, y: q.position.y - q.target.y, z: q.position.z - q.target.z });
    const p = at(39.5, -4.6);
    const shed = shotPose(shotAt(crossing, "shed", p), p);
    const meadow = shotPose(shotAt(crossing, "meadow", p), p);
    expect(shed.fov).toBe(meadow.fov);
    expect(shed.target).toEqual(meadow.target);
    for (const k of ["x", "y", "z"] as const) expect(sight(shed)[k] / sight(meadow)[k]).toBeCloseTo(0.8, 9);
    // A side view's interior at half the distance still looks down at Elli as the side view does.
    const room = (distance: number) => ({ locations: [{ id: "room", name: "room", kind: "interior", view: "side", distance, area: { x: [0, 4], z: [-1, 1] } }] }) as unknown as LevelModule;
    const q = at(2, 0);
    const near = sight(shotPose(shotAt(room(0.5), "room", q), q));
    const far = sight(shotPose(shotAt(room(1), "room", q), q));
    for (const k of ["y", "z"] as const) expect(near[k] / far[k]).toBeCloseTo(0.5, 9);
    expect(near.y).toBeGreaterThan(0);
  });

  it("follows a side view's own lane", () => {
    expect(lensOf({ id: "l", name: "l", kind: "exterior", view: "side", lane: -3, area: { x: [0, 1], z: [-4, 0] } })).toEqual({ view: "side", lane: -3, distance: 1 });
  });
});

describe("a turn", () => {
  it("begins and settles where the level says, and is all one view or the other there", () => {
    const t = turn("onto-the-lane");
    expect(turnProgress(t, t.begins)).toBe(0);
    expect(turnProgress(t, t.settles)).toBe(1);
    expect(turnProgress(t, { x: -1.9, z: 2 })).toBe(0);
    const begins = shotAt(crossing, "yard", t.begins);
    const settles = shotAt(crossing, "lane", t.settles);
    expect([begins.blend, movementView(begins)]).toEqual([0, "iso"]);
    expect([settles.blend, movementView(settles)]).toEqual([1, "side"]);
    // Past where it settles, the lane's own camera takes over without a change.
    const p = at(6, 0);
    close(shotPose(settles, p), shotPose(shotAt(crossing, "lane", at(7.2, 0)), p));
    close(shotPose(begins, at(-1, 0)), cameraPose("iso", at(-1, 0)));
  });

  it("moves the camera a little with each step across it, never in a jump", () => {
    let last: Pose | null = null;
    for (let x = -2; x <= 8; x += 0.05) {
      const p = at(x, 0);
      // The location as the camera follows it, which changes half a metre past the boundary.
      const pose = shotPose(shotAt(crossing, x < 2.5 ? "yard" : "lane", p), p);
      if (last) expect(gap(pose, last)).toBeLessThan(0.15);
      last = pose;
    }
  });

  it("holds still where Elli stops, and reverses along the same poses when she walks back", () => {
    const p = at(2.4, 0.3);
    const there = shotPose(shotAt(crossing, "yard", p), p);
    expect(shotPose(shotAt(crossing, "yard", p), p)).toEqual(there);
    // Walking back, the location may still be the lane's: the pose is the same.
    expect(shotPose(shotAt(crossing, "lane", p), p)).toEqual(there);
  });

  it("hands the camera to the end she leaves by, even where the turn stops at a location's edge", () => {
    // The first turn cut short at the yard's edge, where Elli's location is still the yard's for half a metre.
    const short = { ...crossing, turns: [{ ...turn("onto-the-lane"), area: { x: [-2, 2], z: [-3, 3] }, settles: { x: 2, z: 0 } }] } as LevelModule;
    for (const x of [2.1, 2.3, 2.49]) {
      const shot = shotAt(short, "yard", { x, z: 0 });
      expect([shot.turn, movementView(shot), bandOf(shot)]).toEqual([null, "side", { center: 0, half: 0 }]);
    }
    // Walking back out where it begins, before her location has changed back, the yard's again.
    const back = { ...crossing, turns: [{ ...turn("onto-the-lane"), area: { x: [2, 7], z: [-3, 3] }, begins: { x: 2, z: 0 } }] } as LevelModule;
    expect(movementView(shotAt(back, "lane", { x: 1.8, z: 0 }))).toBe("iso");
    // Leaving by the side, or far from the turn, her location's own.
    expect(movementView(shotAt(short, "yard", { x: 1, z: 3.3 }))).toBe("iso");
    expect(movementView(shotAt(crossing, "yard", { x: -6, z: 0 }))).toBe("iso");
  });

  it("changes the view Elli's movement follows at its middle", () => {
    const t = turn("onto-the-lane");
    expect(movementView(shotAt(crossing, "yard", { x: 2.4, z: 0 }))).toBe("iso");
    expect(movementView(shotAt(crossing, "yard", { x: 2.6, z: 0 }))).toBe("side");
    expect(turnAt(crossing, { x: 2.4, z: 0 })?.id).toBe(t.id);
    expect(turnAt(crossing, { x: 10, z: 0 })).toBeNull();
  });
});

describe("the band across a lane", () => {
  it("narrows onto the lane through a turn, holds her on it, and widens as she leaves it", () => {
    const widths = [-1, 0, 1, 2, 3, 4, 5, 6].map((x) => bandOf(shotAt(crossing, "yard", { x, z: 0 }))?.half ?? Infinity);
    for (let i = 1; i < widths.length; i++) expect(widths[i]!).toBeLessThanOrEqual(widths[i - 1]!);
    // All turned, at the wide end, she is free: held just to the edge, she could never step over it.
    expect(widths[0]).toBe(Infinity);
    expect(widths[2]).toBeLessThan(3);
    expect(widths.at(-1)).toBe(0);
    expect(bandOf(shotAt(crossing, "lane", { x: 12, z: 0 }))).toEqual({ center: 0, half: 0 });
    expect(bandOf(shotAt(crossing, "yard", { x: -6, z: 0 }))).toBeNull();
    const out = [28, 30, 32.5].map((x) => bandOf(shotAt(crossing, "lane", { x, z: 0 }))?.half ?? Infinity);
    expect(out[0]).toBe(0);
    expect(out[1]).toBeGreaterThan(0);
    expect(out[2]).toBe(Infinity);
    // Between two locations of one view there is no band.
    expect(bandOf(shotAt(crossing, "meadow", { x: 39.5, z: -3 }))).toBeNull();
  });

  it("leads her onto the lane from where the turn left her, no faster than a step, without overshooting", () => {
    const band = { center: 0, half: 0 };
    let z = 1.2;
    const dt = 1 / 60;
    let fastest = 0;
    for (let i = 0; i < 120; i++) {
      const v = bandVelocity(band, z, 0, dt);
      fastest = Math.max(fastest, Math.abs(v));
      z += v * dt;
      expect(z).toBeGreaterThanOrEqual(-1e-9);
    }
    expect(fastest).toBeLessThanOrEqual(BAND_MAX);
    expect(onLane(band, z)).toBe(true);
  });

  it("lets her move freely within it, but not out of it, and leaves her alone without one", () => {
    const band = { center: 0, half: 1 };
    expect(bandVelocity(band, 0, 1.3, 1 / 60)).toBe(1.3);
    expect(bandVelocity(band, 0.99, 1.3, 1 / 60)).toBeCloseTo(0.6, 6);
    // Walking out of it from outside, she is led back instead.
    expect(bandVelocity(band, 1.5, 1.3, 1 / 60)).toBeLessThan(0);
    expect(bandVelocity(null, 4, 1.3, 1 / 60)).toBe(1.3);
    expect(onLane({ center: 0, half: 0.2 }, 0)).toBe(false);
  });
});

describe("what hides from where Elli is", () => {
  const roof = ["shed"];
  it("is all or nothing outside a turn, with the camera's location", () => {
    expect(hiddenIn(shotAt(crossing, "meadow", at(40, 0)), roof)).toBe(0);
    expect(hiddenIn(shotAt(crossing, "shed", at(39.5, -5)), roof)).toBe(1);
    expect(hiddenIn(shotAt(crossing, "shed", at(39.5, -5)), undefined)).toBe(0);
  });

  it("follows the camera through a turn over a sill, holding where Elli stops and coming back as she leaves", () => {
    const sill = turn("into-the-shed");
    let last = -1;
    for (let z = sill.begins.z; z >= sill.settles.z; z -= 0.1) {
      const shot = shotAt(crossing, "meadow", at(39.5, z));
      const h = hiddenIn(shot, roof);
      expect(h).toBeCloseTo(shot.blend, 12);
      expect(h).toBeGreaterThanOrEqual(last);
      last = h;
    }
    // Halfway, from either side: the same.
    expect(hiddenIn(shotAt(crossing, "meadow", at(39.5, -3.1)), roof)).toBe(hiddenIn(shotAt(crossing, "shed", at(39.5, -3.1)), roof));
    // Hidden from both ends, it stays hidden all the way.
    expect(hiddenIn(shotAt(crossing, "meadow", at(39.5, -3.1)), ["meadow", "shed"])).toBe(1);
  });

  it("names the locations a shot blends", () => {
    expect(shotAt(crossing, "meadow", at(39.5, -3.1)).places).toEqual({ from: "meadow", to: "shed" });
    expect(shotAt(crossing, "yard", at(-10, 0)).places).toEqual({ from: "yard", to: "yard" });
  });
});

describe("the camera while she reads a book", () => {
  it("comes nearer at the same angle, and has her lower on the screen by the share it says", () => {
    for (const l of crossing.locations.filter((x, i, all) => all.findIndex((y) => y.view === x.view) === i)) {
      const p = at((l.area.x[0] + l.area.x[1]) / 2, l.lane ?? 0);
      const was = shotPose(shotAt(crossing, l.id, p), p);
      const now = readingPose(was);
      const way = (a: Pose) => [a.target.x - a.position.x, a.target.y - a.position.y, a.target.z - a.position.z] as const;
      const [w, n] = [way(was), way(now)];
      n.forEach((v, k) => expect(v).toBeCloseTo(w[k]! * BOOK_VIEW.near, 9));
      // What it looked at, across the picture's upright from its middle, against half its height there.
      const d = Math.hypot(...n);
      const off = [was.target.x - now.target.x, was.target.y - now.target.y, was.target.z - now.target.z] as const;
      const deep = (off[0] * n[0] + off[1] * n[1] + off[2] * n[2]) / d;
      expect(deep).toBeCloseTo(0, 9);
      expect(Math.hypot(...off) / (2 * d * Math.tan((now.fov * Math.PI) / 360))).toBeCloseTo(BOOK_VIEW.down, 9);
      expect(off[1]).toBeLessThan(0);
    }
  });

  it("has her as low on the screen on a stream's bed or a hill as on level ground", () => {
    const l = crossing.locations.find((x) => x.view === "side")!;
    const p = at((l.area.x[0] + l.area.x[1]) / 2, l.lane ?? 0);
    const seen = (y: number) => {
      const feet = { ...p, y };
      return readingPose(shotPose(shotAt(crossing, l.id, feet), feet), y).target.y - y;
    };
    for (const y of [-2, 1.5]) expect(seen(y)).toBeCloseTo(seen(0), 9);
  });
});
