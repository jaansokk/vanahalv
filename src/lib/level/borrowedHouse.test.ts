// The invented borrowed house, which tries buildings in levels: the farmhouse as it is
// and the one the level changed, each walked into and out of by its doorways, solid by its boxes, its
// roof and camera-facing walls gone while she is inside and back when she is out, its rooms lit by day
// and by night, and the net shed's place held.
import { describe, expect, it } from "vitest";
import { ISO_OFFSET } from "../controls";
import { ELLI } from "../traversal/body";
import { play, seconds, simOn, stick } from "../traversal/testing";
import { groundBelow, roomFor, terrainOf } from "../traversal/terrain";
import type { LevelState, Place, Spot } from "./contract";
import { doorStates } from "./doors";
import { occluders } from "./occlusion";
import { locate, locationAt } from "./place";
import house from "./fixtures/borrowed-house.level";
import { worldTerrain } from "./reach";
import { ROOM_LIGHT, roomsLit, roomsOf, shiningAt } from "./roomLight";
import { interact, offerAt, restoreSave, snapshot, startLevel } from "./state";
import { stepFades } from "./fading";
import { hiddenIn, shotAt } from "./turns";
import { SILL_LIP, validateLevel } from "./validate";

const { height: HEIGHT, radius: RADIUS } = ELLI;
const FLOOR = 0.45;

function start(choices: Record<string, string> = {}): LevelState {
  const started = startLevel(house, choices);
  if (!started.ok) throw new Error(started.message);
  return started.state;
}
const at = (x: number, z: number, y = 0): Place => ({ location: locationAt(house.locations, { x, z })!, x, z, ...(y ? { y } : {}) });
const BY_THE_DOOR = at(-6.12, -2.85, FLOOR);
const NORTH = { x: 0, z: -1 };
const opened = (s = start()) => interact(house, s, "open-farmhouse-door", BY_THE_DOOR).state;

/** The way from the yard into the farmhouse, up its step and along its gallery, and the way along the lane through the other. */
const INTO: Spot[] = [{ x: -5.45, z: -1 }, { x: -5.45, z: -2.3 }, { x: -6.12, z: -2.85 }, { x: -6.12, z: -4.6 }, { x: -4.2, z: -5.6 }];
const ALONG: Spot[] = [{ x: 13, z: 0 }, { x: 31, z: 0 }];

/** Every 2 cm along `way`: where she is, on what ground, in which location and with what shot. */
function steps(way: readonly Spot[], s: LevelState, from: string) {
  const terrain = worldTerrain(house, s.world);
  let here = from;
  let y = groundBelow(terrain, way[0]!.x, way[0]!.z, 1);
  return way.slice(1).flatMap((b, i) => {
    const a = way[i]!;
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.02);
    return Array.from({ length: n + 1 }, (_, k) => {
      const p = { x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n };
      const rise = groundBelow(terrain, p.x, p.z, y + 0.3) - y;
      y += rise;
      here = locate(house.locations, p, here);
      // Over the highest floor under her, with the lip her rounded feet pass over. A slope holds her up and never stops her.
      const under = Math.max(...[[0, 0], [RADIUS, 0], [-RADIUS, 0], [0, RADIUS], [0, -RADIUS]].map(([dx, dz]) => groundBelow(terrain, p.x + dx!, p.z + dz!, y + 0.25)));
      const fits = roomFor(terrain, { x: p.x - RADIUS, y: under + SILL_LIP, z: p.z - RADIUS }, { x: p.x + RADIUS, y: under + HEIGHT, z: p.z + RADIUS }, new Set(terrain.slopes.map((f) => f.id)));
      return { p: { ...p, y }, rise, fits, location: here, shot: shotAt(house, here, p) };
    });
  });
}
const shape = (id: string) => house.shapes!.find((s) => s.id === id)!;
const hidden = (id: string, f: { shot: ReturnType<typeof shotAt> }) => hiddenIn(f.shot, shape(id).hiddenFrom);

describe("the borrowed house", () => {
  it("is valid, and says what in it is temporary: the net shed's place and the farmhouse's stand-in inside", () => {
    const v = validateLevel(house, { file: "borrowed-house" });
    expect(v.problems).toEqual([]);
    expect(v.temporary!.map((t) => t.path)).toEqual(["buildings[2]", "buildings[0]", "buildings[1]"]);
    expect(house.passages).toBeUndefined();
  });

  it("holds her at the shut door, and lets her through once it is open", () => {
    const s = start();
    expect(doorStates(house, s)).toEqual([{ id: "farmhouse-door", room: "farmhouse-room", shut: true, offered: ["open-farmhouse-door"], closed: false }]);
    expect(offerAt(house, s, BY_THE_DOOR, { facing: NORTH })?.id).toBe("open-farmhouse-door");
    // Straight north, as the iso view's stick has it.
    const d = Math.hypot(ISO_OFFSET.x, ISO_OFFSET.z);
    const north = stick(ISO_OFFSET.x / d, ISO_OFFSET.z / d);
    const from = { x: BY_THE_DOOR.x, y: FLOOR, z: BY_THE_DOOR.z };
    const shut = play(simOn(worldTerrain(house, s.world), from, "iso", NORTH), north, seconds(2));
    expect(shut.feet.z).toBeGreaterThan(-3.6);
    const open = play(simOn(worldTerrain(house, opened(s).world), from, "iso", NORTH), north, seconds(2));
    expect(open.feet.z).toBeLessThan(-5);
    expect(open.feet.y).toBeCloseTo(FLOOR);
  });

  it.each([
    ["into the farmhouse", INTO, "yard", ["yard", "farmhouse-room"]],
    ["along the lane through the changed house", ALONG, "lane", ["lane", "lane-room", "lane"]],
  ] as const)("has a way %s and back that she walks without a jump", (_, way, from, through) => {
    for (const [w, start_, places] of [[[...way], from, [...through]], [[...way].reverse(), through.at(-1)!, [...through].reverse()]] as const) {
      const walked = steps(w, opened(), start_);
      expect(walked.filter((f) => !f.fits).map((f) => f.p)).toEqual([]);
      expect(Math.max(...walked.map((f) => Math.abs(f.rise)))).toBeLessThanOrEqual(SILL_LIP);
      expect(walked.filter((f, i) => f.location !== walked[i - 1]?.location).map((f) => f.location)).toEqual(places);
    }
    for (const f of terrainOf(house).slopes) expect(f.angle * (180 / Math.PI)).toBeLessThan(40);
  });

  it("stops her at its walls and its furniture", () => {
    const terrain = worldTerrain(house, opened().world);
    const stands = (x: number, z: number) => roomFor(terrain, { x: x - RADIUS, y: FLOOR + 0.05, z: z - RADIUS }, { x: x + RADIUS, y: FLOOR + HEIGHT, z: z + RADIUS });
    expect(stands(-4.2, -5.6)).toBe(true);
    // The back wall, the partition, the bench, and the level's own table.
    for (const [x, z] of [[-4, -7.9], [-2, -3.6], [-2.2, -7.4], [-2, -6.2]] as const) expect(stands(x, z), `${x}, ${z}`).toBe(false);
  });

  it("fades the roof and the camera-facing walls as she comes in under its gallery, and leaves the far ones", () => {
    const walked = steps(INTO, opened(), "yard");
    const first = walked[0]!;
    const last_ = walked.at(-1)!;
    for (const id of ["farmhouse-roof-1", "farmhouse-wall-front-1", "farmhouse-wall-door-1", "farmhouse-wall-east", "farmhouse-stand-in-partition-1"]) {
      expect(hidden(id, first), id).toBe(0);
      expect(hidden(id, last_), id).toBe(1);
    }
    for (const id of ["farmhouse-wall-back", "farmhouse-wall-west", "farmhouse-base-1", "farmhouse-stand-in-floor", "farmhouse-stand-in-bench"]) expect(hidden(id, last_), id).toBe(0);
    // Never less hidden a step further in, and the other house keeps its roof.
    const roof = walked.map((f) => hidden("farmhouse-roof-1", f));
    roof.forEach((h, i) => expect(h).toBeGreaterThanOrEqual((roof[i - 1] ?? 0) - 1e-9));
    expect(hidden("lane-house-roof-1", last_)).toBe(0);
    // What is hidden no longer counts as hiding her.
    const ids = (shot: ReturnType<typeof shotAt>) => occluders(house, start().world, stepFades(house, start().world, shot)).map((s) => s.id);
    expect(ids(first.shot)).toContain("farmhouse-roof-1");
    expect(ids(last_.shot)).not.toContain("farmhouse-roof-1");
  });

  it("fades the changed house's roof and the side towards the camera from the lane, and brings them back past its back doorway", () => {
    const walked = steps(ALONG, start(), "lane");
    const inside = walked.find((f) => f.p.x > 22.5)!;
    for (const id of ["lane-house-roof-1", "lane-house-wall-east", "lane-house-gallery-east"]) {
      expect(hidden(id, walked[0]!), id).toBe(0);
      expect(hidden(id, inside), id).toBe(1);
      expect(hidden(id, walked.at(-1)!), id).toBe(0);
    }
    expect(hidden("lane-house-wall-west", inside)).toBe(0);
  });

  it("shows what the level changed: parts left out, a wall swapped, its own planks", () => {
    const parts = (id: string) => new Set(house.shapes!.filter((s) => s.of?.building === id).map((s) => s.of!.part));
    for (const p of ["parapet", "step", "wall-back"]) {
      expect(parts("farmhouse").has(p), p).toBe(true);
      expect(parts("lane-house").has(p), p).toBe(false);
    }
    expect(house.shapes!.filter((s) => s.of?.building === "lane-house" && s.of.part === undefined).map((s) => s.id)).toEqual(["lane-house-plank", "lane-house-back-far", "lane-house-back-near", "lane-house-back-lintel", "lane-house-back-sill", "lane-house-back-plank"]);
  });

  it("lights its rooms by window and doorway by day and leaves neither dark at night", () => {
    expect(roomsOf(house).map((r) => r.id)).toEqual(["farmhouse-room", "lane-room"]);
    const existing = (time: "daytime" | "evening" | "night") => Object.fromEntries(roomsLit(house, opened(start({ time })), time).map((r) => [r.room, r.existing]));
    // The window is enough by day. At night nothing of the farmhouse's own shines, so it has existing light. The lantern is the level's.
    expect(existing("daytime")).toEqual({ "farmhouse-room": false, "lane-room": false });
    expect(existing("evening")).toEqual({ "farmhouse-room": true, "lane-room": false });
    expect(existing("night")).toEqual({ "farmhouse-room": true, "lane-room": false });
    const feet = { x: -4.2, y: FLOOR, z: -5.6 };
    const shining = (s: LevelState, time: "daytime" | "night") => shiningAt(house, s, time, feet).filter((x) => x.room === 0).map((x) => x.id).sort();
    expect(shining(start(), "daytime")).toEqual(["farmhouse-window-east"]);
    expect(shining(opened(), "daytime")).toEqual(["farmhouse-doorway", "farmhouse-window-east"]);
    expect(shining(opened(), "night")).toEqual([]);
    for (const r of roomsOf(house)) expect(house.sources!.filter((s) => s.id.startsWith(r.id.replace("-room", ""))).length).toBeLessThanOrEqual(ROOM_LIGHT.most);
  });

  it("restores her inside on its floor with the door as she left it, and ends at the bell", () => {
    const s = opened();
    const saved = snapshot({ ...s, checkpoint: "in-the-farmhouse", saved: s.world });
    const restored = restoreSave(house, JSON.parse(JSON.stringify(saved)));
    expect(restored.ok && restored.state.world.objects["farmhouse-door"]?.state).toBe("open");
    expect(house.checkpoints[1]!.at.y).toBe(FLOOR);
    const by = at(31.2, 0);
    expect(offerAt(house, s, by, { facing: { x: 1, z: 0 } })?.id).toBe("ring-bell");
    expect(interact(house, s, "ring-bell", by).state.world.ending).toBe("bell-rung");
  });
});
