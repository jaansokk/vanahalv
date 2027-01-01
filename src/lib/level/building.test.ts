// Buildings in levels: a building written out as a level's own data, turned each way, with
// its walls gapped at its doorways and each part hidden from the rooms it would hide; several rooms
// and storeys, doors in any wall and parts of a kind the pieces have no word for; and what the
// validator says of a building. Every building but the farmhouse is invented.
import { BoxGeometry } from "three";
import { describe, expect, it } from "vitest";
import { BUILDINGS, solids, type Box as BuildingBox, type LogStyle, type Wall } from "../buildings";
import { roomFor, terrainOf } from "../traversal/terrain";
import { WALK_INS, partBoxes, ramp, type PartBox, type WalkIn } from "../walkIn";
import { hidesFrom, openDoors, snowIn, without, writeOut, type BuildingUse } from "./building";
import { wallHiddenFrom } from "./fading";
import { inBuilding, placeBuilding } from "./placeBuilding";
import type { BuildingDef, LevelContext, LevelModule, ShapeDef, WorldState } from "./contract";
import { ID_PATTERN, LIBRARY_CATALOG, validateLevel } from "./validate";
import { walkLevel } from "./walkLevel";

const farmhouse = WALK_INS.find((b) => b.id === "heritage_farmhouse")!;
const YAWS = [0, 90, 180, 270] as const;
const use = (more: Partial<BuildingUse> = {}): BuildingUse => ({
  id: "house",
  at: { x: 0, z: 0 },
  outside: "yard",
  rooms: { room: { id: "house-room", name: "t", view: "iso" } },
  ...more,
});

/** A level of nothing but level ground and what is given. */
function level(more: Partial<LevelModule> = {}): LevelModule {
  return {
    format: 1,
    id: "test-yard",
    revision: 1,
    title: "t",
    languages: ["en"],
    strings: { en: { t: "Test yard" } },
    checkpoints: [{ id: "start", location: "yard", at: { x: 15, z: 15 } }],
    start: "start",
    endings: [{ id: "end", text: "t" }],
    ...more,
    locations: [{ id: "yard", name: "t", kind: "exterior", view: "iso", area: { x: [-20, 20], z: [-20, 20] } }, ...(more.locations ?? [])],
    shapes: [{ id: "ground", at: [0, -0.5, 0], size: [40, 1, 40] }, ...(more.shapes ?? [])],
  };
}
const withHouse = (more: Partial<BuildingUse> = {}, building = "heritage_farmhouse") => {
  const { opened: _, leaves: __, ...lists } = placeBuilding(building, use(more));
  return lists;
};
const said = (m: LevelModule, options = {}) => validateLevel(m, options).problems.map((p) => `${p.code} ${p.message}`);

describe("a building's parts", () => {
  it("are solid as the whole building is, but for its doorways and its steps", () => {
    const b = BUILDINGS.heritage_farmhouse;
    const key = (x: PartBox) => [...x.at, ...x.size].map((n) => n.toFixed(3)).join();
    const centred = (x: BuildingBox): PartBox => ({ at: [0, 1, 2].map((k) => (x.min[k]! + x.max[k]!) / 2) as never, size: [0, 1, 2].map((k) => x.max[k]! - x.min[k]!) as never });
    const mine = new Set(farmhouse.parts.flatMap((p) => partBoxes(farmhouse, p)).map(key));
    const missing = solids(b).map(centred).filter((x) => !mine.has(key(x)));
    // The wall with the door, which now has a gap, and the boulder, which is a ramp.
    expect(missing).toHaveLength(2);
  });

  it("leave a doorway open from its sill to its lintel, and keep a window shut", () => {
    const wall = partBoxes(farmhouse, farmhouse.parts.find((p) => p.name === "wall-door")!);
    const door = farmhouse.doorways[0]!.panel;
    const covers = (y: number) => wall.some((x) => Math.abs((door.from + door.to) / 2 - x.at[0]) < x.size[0] / 2 && Math.abs(y - x.at[1]) < x.size[1] / 2);
    expect(covers(1)).toBe(false);
    expect(covers(door.top - 0.01)).toBe(false);
    expect(covers(door.top + 0.01)).toBe(true);
    expect(partBoxes(farmhouse, farmhouse.parts.find((p) => p.name === "wall-east")!)).toHaveLength(1);
  });

  it("have a ramp she can walk up, from the ground to the floor", () => {
    for (const [axis, down] of [["x", "-x"], ["z", "-z"]] as const) {
      const r = ramp(axis, [-0.5, 0.5], { at: 0, y: 0 }, { at: 1, y: 0.45 });
      expect(r.slope!.down).toBe(down);
      expect(r.slope!.degrees).toBeCloseTo(24.23, 1);
      const m = level({ shapes: [{ id: "ramp", ...r }] });
      const top = (d: number) => (axis === "x" ? { x: d, z: 0 } : { x: 0, z: d });
      const slope = terrainOf(m).solids.find((s) => s.id === "ramp")!;
      // Its top runs through both ends.
      for (const d of [0.02, 0.5, 0.98]) {
        const p = top(d);
        const feet = { x: p.x, z: p.z };
        expect(roomFor({ ...terrainOf(m), solids: [slope] }, { ...feet, y: 0.46 }, { ...feet, y: 0.47 })).toBe(true);
      }
    }
  });
});

describe("a placed building", () => {
  it.each(YAWS)("turned %i, faces that way, and she fits through its doorway in its room's edge", (yaw) => {
    const placed = placeBuilding("heritage_farmhouse", use({ yaw, at: { x: 2, z: -1 }, doors: { entrance: { id: "house-door", name: "t" } } }));
    expect(placed.buildings[0]!.doorways![0]!.out).toBe({ 0: "+z", 90: "+x", 180: "-z", 270: "-x" }[yaw]);
    const { opened, ...lists } = placed;
    expect(said(level(lists))).toEqual([]);
    expect(Object.keys(opened)).toEqual(["house-door"]);
    for (const x of [...placed.shapes, ...placed.turns, ...placed.sources]) expect(x.id).toMatch(ID_PATTERN);
    // The door is in the doorway, and its light goes with it.
    expect(placed.sources.find((s) => s.object === "house-door")!.states).toEqual({ shut: 0 });
    expect(placed.locations[0]!.doors).toEqual(["house-door"]);
  });

  it("hides its roof and the walls that face the camera, whichever way it is turned, and never the others", () => {
    const hidden = (yaw: (typeof YAWS)[number], view: "iso" | "side") => {
      const { shapes } = placeBuilding("heritage_farmhouse", use({ yaw, rooms: { room: { id: "house-room", name: "t", view } } }));
      return [...new Set(shapes.filter((s) => s.hiddenFrom?.includes("house-room")).map((s) => s.of!.part!))].filter((p) => /^(wall|roof)/.test(p)).sort();
    };
    expect(hidden(0, "iso")).toEqual(["roof", "wall-door", "wall-east", "wall-front"]);
    expect(hidden(90, "iso")).toEqual(["roof", "wall-door", "wall-front", "wall-west"]);
    expect(hidden(180, "iso")).toEqual(["roof", "wall-back", "wall-west"]);
    expect(hidden(270, "iso")).toEqual(["roof", "wall-back", "wall-east"]);
    expect(hidden(0, "side")).toEqual(["roof", "wall-door", "wall-front"]);
    expect(hidden(270, "side")).toEqual(["roof", "wall-east"]);
  });

  it("keeps low things and what stands in the room on show, and hides a loft's floor over it", () => {
    const room = { area: { x: [0, 4], z: [0, 4] } as const, floor: 0.4 };
    expect(hidesFrom([{ at: [2, 0.6, 4.5], size: [2, 1.2, 0.1] }], room, "iso")).toBe(false);
    expect(hidesFrom([{ at: [2, 1, 2], size: [1, 2, 1] }], room, "iso")).toBe(false);
    expect(hidesFrom([{ at: [1, 2.4, 1], size: [2, 0.1, 2] }], room, "iso")).toBe(true);
    expect(hidesFrom([{ at: [4, 1, 2], size: [0.2, 2, 4] }], room, "side")).toBe(false);
  });

  it("clears a nearer room's furniture from the side, where the camera is low, but not its sill", () => {
    const room = { area: { x: [0, 4], z: [0, 4] } as const, floor: 0.4 };
    const table = [{ at: [2, 0.8, 6], size: [1, 0.8, 1] }] as const;
    const sill = [{ at: [2, 0.35, 4.1], size: [4, 0.7, 0.2] }] as const;
    expect([hidesFrom(table, room, "side"), hidesFrom(table, room, "iso")]).toEqual([true, false]);
    expect(hidesFrom(sill, room, "side")).toBe(false);
    // What stands in her own room, or behind it, stays.
    for (const z of [2, -2]) expect(hidesFrom([{ at: [2, 0.8, z], size: [1, 0.8, 1] }], room, "side"), `${z}`).toBe(false);
  });

  it("stands on raised ground whole", () => {
    const placed = placeBuilding("heritage_farmhouse", use({ at: { x: 0, z: 0, y: 1 } }));
    const flat = placeBuilding("heritage_farmhouse", use());
    placed.shapes.forEach((s, i) => expect(s.at[1]).toBeCloseTo(flat.shapes[i]!.at[1] + 1));
    expect(placed.locations[0]!.ceiling).toBeCloseTo(flat.locations[0]!.ceiling! + 1);
    expect(placed.buildings[0]!.doorways![0]!.at.y).toBeCloseTo(1.45);
    expect(inBuilding(placed.buildings[0]!, [1, 0.45, -2])).toEqual([1, 1.45, -2]);
  });

  it("gives up a part by name, and says which it has when it lacks one", () => {
    const { shapes } = placeBuilding("heritage_farmhouse", use());
    const less = without(shapes, "parapet", "roof");
    expect(less.some((s) => s.of!.part === "parapet" || s.of!.part === "roof")).toBe(false);
    expect(less.length).toBeLessThan(shapes.length);
    expect(() => without(shapes, "chimney")).toThrow(/no part "chimney".*wall-back/);
    expect(() => placeBuilding("heritage_farmhouse", use({ rooms: { attic: { id: "attic", name: "t", view: "iso" } } }))).toThrow('has no room "attic"');
  });
});

// An invented house with what a real one may need and the farmhouse lacks: two rooms and a doorway
// between them, a loft over one, doorways in two outer walls, an oven she could walk into, and a part
// drawn by the building itself.
const log: LogStyle = { diameter: 0.2, rise: 0.2, overhang: 0.2 };
const wall = (axis: "x" | "z", at: number, from: number, to: number): Wall => ({ axis, at, from, to, base: 0, courses: 12, offset: 0 });
const panel = (axis: "x" | "z", at: number, from: number, facing: 1 | -1) => ({ axis, at, facing, from, to: from + 1, bottom: 0, top: 1.8 });
const twoRooms: WalkIn = {
  id: "heritage_farmhouse",
  front: 0,
  log,
  parts: [
    { name: "south", pieces: { walls: [wall("x", 2, -4, 4)] } },
    { name: "north", pieces: { walls: [wall("x", -2, -4, 4)] } },
    { name: "west", pieces: { walls: [wall("z", -4, -2, 2)] } },
    { name: "east", pieces: { walls: [wall("z", 4, -2, 2)] } },
    { name: "between", pieces: { walls: [wall("z", 0, -2, 2)] } },
    { name: "loft-floor", pieces: { floors: [{ min: [0, 2, -2], max: [4, 2.1, 2] }] } },
    // Two sides, a back and a vault, open in front.
    { name: "oven", boxes: [{ at: [-3.4, 0.7, -1.6], size: [0.2, 1.4, 0.8] }, { at: [-1.9, 0.7, -1.6], size: [0.2, 1.4, 0.8] }, { at: [-2.65, 1.5, -1.6], size: [1.7, 0.2, 0.8] }], draw: () => [{ surface: "stone", geometry: new BoxGeometry(1.7, 1.6, 0.8) }] },
  ],
  rooms: [
    { name: "kitchen", area: { x: [-4, 0], z: [-2, 2] }, floor: 0, ceiling: 2.4 },
    { name: "chamber", area: { x: [0, 4], z: [-2, 2] }, floor: 0, ceiling: 2 },
    { name: "loft", area: { x: [0, 4], z: [-2, 2] }, floor: 2.1, ceiling: 3 },
  ],
  doorways: [
    { name: "front", panel: panel("x", 2, -2.5, 1), into: "kitchen" },
    { name: "back", panel: panel("z", 4, -0.5, 1), into: "chamber" },
    { name: "inner", panel: panel("z", 0, -0.5, -1), into: "chamber", from: "kitchen" },
  ],
  lights: [],
};
const catalog = { ...LIBRARY_CATALOG, buildings: [twoRooms] };

describe("a building of several rooms", () => {
  const rooms = { kitchen: { id: "kitchen", name: "t", view: "iso" as const }, chamber: { id: "chamber", name: "t", view: "iso" as const } };

  it("writes out a location for each room used, with a sill at every doorway between them and outside", () => {
    const { opened: _, leaves: __, ...placed } = writeOut(twoRooms, use({ rooms }));
    expect(placed.locations.map((l) => l.id)).toEqual(["kitchen", "chamber"]);
    expect(placed.turns.map((t) => [t.id, t.from, t.to])).toEqual([
      ["house-front-sill", "yard", "kitchen"],
      ["house-back-sill", "yard", "chamber"],
      ["house-inner-sill", "kitchen", "chamber"],
    ]);
    expect(said(level(placed), { catalog })).toEqual([]);
    const from = (part: string) => placed.shapes.find((s) => s.of!.part === part)!.hiddenFrom ?? [];
    expect(from("between")).toEqual(["kitchen"]);
    // Over the chamber, and between the camera and the kitchen.
    expect(from("loft-floor")).toEqual(["kitchen", "chamber"]);
    expect(from("south")).toEqual(["kitchen", "chamber"]);
    expect(from("oven")).toEqual([]);
  });

  it("keeps the wall between two rooms where the level gives its doorway a door, and what is beyond it", () => {
    const hidden = (doors: BuildingUse["doors"], b = twoRooms) => {
      const { shapes } = writeOut(b, use({ rooms, doors }));
      return (part: string) => shapes.find((s) => s.of!.part === part)!.hiddenFrom ?? [];
    };
    const shut = hidden({ inner: { id: "inner-door", name: "t" }, front: { id: "front-door", name: "t" } });
    expect(shut("between")).toEqual([]);
    // The roof over a room and the outer walls that face the camera go as ever, whatever doors they have.
    expect(shut("loft-floor")).toEqual(["kitchen", "chamber"]);
    expect(shut("south")).toEqual(["kitchen", "chamber"]);
    expect(shut("east")).toEqual(["kitchen", "chamber"]);
    // Left open, the two are seen as one, whatever doors the outer walls have.
    expect(hidden({ front: { id: "front-door", name: "t" } })("between")).toEqual(["kitchen"]);
    // What stands in the chamber shows from the kitchen as it does in there, behind a door, and goes with the wall without one.
    const furnished: WalkIn = { ...twoRooms, parts: [...twoRooms.parts, { name: "cupboard", boxes: [{ at: [1, 0.9, -1.6], size: [0.8, 1.8, 0.5] }], draw: () => [] }] };
    expect(hidden({ inner: { id: "inner-door", name: "t" } }, furnished)("cupboard")).toEqual([]);
    expect(hidden({}, furnished)("cupboard")).toEqual(["kitchen"]);
  });

  it("never leaves a door between two rooms of the catalogue in a wall that goes, and lets a wall with an open doorway go", () => {
    let doors = 0;
    for (const b of WALK_INS) {
      const m = walkLevel(b.id);
      expect(validateLevel(m).problems.filter((p) => p.code === "bad-door"), b.id).toEqual([]);
      for (const d of b.doorways.filter((x) => x.from !== undefined && !x.open)) {
        const door = m.objects!.find((o) => o.id === `yard-${d.name}`)!;
        expect(wallHiddenFrom(m, door), `${b.id} ${d.name}`).toEqual([]);
        doors += 1;
      }
    }
    expect(doors).toBeGreaterThan(5);
    const shed = walkLevel("shed_fieldstone");
    expect(shed.shapes!.find((s) => s.of?.building === "yard-one" && s.of.part === "partition")!.hiddenFrom).toEqual(["yard-cattle"]);
  });

  it("leaves out the sills of a room the level doesn't use", () => {
    const placed = writeOut(twoRooms, use({ rooms: { kitchen: rooms.kitchen } }));
    expect(placed.turns.map((t) => t.id)).toEqual(["house-front-sill"]);
    expect(placed.buildings[0]!.doorways).toHaveLength(1);
  });

  it("stands as an exterior with no room used", () => {
    const { opened: _, leaves: __, ...placed } = writeOut(twoRooms, use({ rooms: {} }));
    expect([placed.locations, placed.turns, placed.sources]).toEqual([[], [], []]);
    expect(said(level(placed), { catalog })).toEqual([]);
  });
});

describe("a building behind a lane", () => {
  it("stands with its entrance step made level, since a slope there would fall across the lane", () => {
    const placed = placeBuilding("heritage_farmhouse", use({ at: { x: 0, z: -10 }, rooms: undefined, outside: "yard" }));
    const lane = (shapes: ShapeDef[]) => {
      const m = level({ buildings: placed.buildings, shapes });
      return said({ ...m, locations: [{ ...m.locations[0]!, view: "side", lane: 15 }] });
    };
    expect(lane(placed.shapes).join()).toMatch(/^bad-terrain .*keeps to the lane/);
    expect(lane(placed.shapes.map(({ slope: _, ...shape }) => shape))).toEqual([]);
  });
});

describe("a door", () => {
  /** A point of an object's own frame, in the level: turned about y by `yaw` degrees, then moved. */
  const put = (at: { x: number; z: number }, yaw: number, x: number) => ({ x: at.x + x * Math.cos((yaw * Math.PI) / 180), z: at.z - x * Math.sin((yaw * Math.PI) / 180) });
  const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

  it.each(YAWS)("swings about its hinge into the room, its handle at its free edge, in every building turned %i", (yaw) => {
    for (const b of WALK_INS) {
      const rooms = Object.fromEntries(b.rooms.map((r) => [r.name, { id: r.name.replaceAll("_", "-"), name: "t", view: "iso" as const }]));
      const doors = Object.fromEntries(b.doorways.map((d) => [d.name, { id: `door-${d.name}`, name: "t" }]));
      const placed = writeOut(b, use({ yaw, rooms, doors }));
      expect(placed.objects.length, b.id).toBeGreaterThan(0);
      for (const o of placed.objects) {
        const open = placed.opened[o.id]! as { yaw: number; place: { x: number; z: number } };
        const shut = o.at as { x: number; z: number };
        // The handles are the last two boxes, near the free edge.
        const handle = o.boxes!.at(-1)!.at[0];
        const half = Math.max(...o.boxes!.map((x) => Math.abs(x.at[0]) + x.size[0] / 2));
        const [hinge, free] = [-Math.sign(handle) * half, Math.sign(handle) * half];
        const name = `${b.id} ${o.id}`;
        expect(far(put(shut, o.yaw!, hinge), put(open.place, open.yaw, hinge)), `${name}'s hinge`).toBeLessThan(0.3);
        // A quarter turn, so its free edge goes by the leaf's width along the wall and about as far into the room.
        expect(far(put(shut, o.yaw!, free), put(open.place, open.yaw, free)), `${name}'s free edge`).toBeGreaterThan(2 * half);
      }
    }
  });

  it("opens by itself, whatever it is called", () => {
    const placed = writeOut(twoRooms, use({ rooms: { kitchen: { id: "kitchen", name: "t", view: "iso" }, chamber: { id: "chamber", name: "t", view: "iso" } }, doors: { front: { id: "door", name: "t" }, back: { id: "door-2", name: "t" } } }));
    expect(placed.leaves).toEqual([["door"], ["door-2"]]);
    const ctx = {} as LevelContext;
    expect(openDoors(placed, "t").map((i) => Object.keys((i.act(ctx) as { objects: object }).objects))).toEqual([["door"], ["door-2"]]);
  });
});

describe("a door of two leaves", () => {
  // The same house with a wide gate for its front door.
  const gated: WalkIn = {
    ...twoRooms,
    doorways: twoRooms.doorways.map((d) => (d.name === "front" ? { ...d, panel: { ...d.panel, from: -3, to: -1 }, door: { leaves: 2, straps: [0.2, 0.8] } } : d)),
  };
  const uses = use({ rooms: { kitchen: { id: "kitchen", name: "t", view: "iso" } }, doors: { front: { id: "gate", name: "t" } } });

  it.each(YAWS)("fills its doorway shut and clears it open, turned %i", (yaw) => {
    const placed = writeOut(gated, { ...uses, yaw });
    expect(placed.objects.map((o) => o.id)).toEqual(["gate", "gate-2"]);
    expect(placed.locations[0]!.doors).toEqual(["gate", "gate-2"]);
    const [first, second] = placed.objects.map((o) => o.at!) as [{ x: number; z: number }, { x: number; z: number }];
    const doorway = placed.buildings[0]!.doorways![0]!.at;
    // Side by side about the doorway's middle, each half as wide as it.
    expect(Math.hypot(first.x - second.x, first.z - second.z)).toBeCloseTo(1, 1);
    expect((first.x + second.x) / 2).toBeCloseTo(doorway.x);
    expect((first.z + second.z) / 2).toBeCloseTo(doorway.z);
    // Open, each stands by its own side of the doorway.
    for (const id of ["gate", "gate-2"]) {
      const { place } = placed.opened[id]! as { place: { x: number; z: number } };
      const across = yaw % 180 === 0 ? place.x - doorway.x : place.z - doorway.z;
      expect(Math.abs(across)).toBeGreaterThan(0.9);
    }
  });

  it("opens whole from either leaf, once", () => {
    const placed = writeOut(gated, uses);
    const does = openDoors(placed, "t");
    expect(does.map((i) => i.target)).toEqual([{ object: "gate" }, { object: "gate-2" }]);
    const ctx = (state: string) => ({ world: { objects: { gate: { state }, "gate-2": { state } } } }) as unknown as LevelContext;
    for (const i of does) {
      expect(Object.keys((i.act(ctx("shut")) as { objects: object }).objects)).toEqual(["gate", "gate-2"]);
      expect([i.offered!(ctx("shut")), i.offered!(ctx("open"))]).toEqual([true, false]);
    }
  });
});

describe("a roof's covering", () => {
  const covered: WalkIn = { ...twoRooms, coverings: ["plank", "shingle"] };
  const uses = use({ rooms: {} });

  it("is written down when a level picks one, and refused when it doesn't suit the building", () => {
    expect(writeOut(covered, uses).buildings[0]).not.toHaveProperty("covering");
    expect(writeOut(covered, { ...uses, covering: "shingle" }).buildings[0]!.covering).toBe("shingle");
    expect(() => writeOut(covered, { ...uses, covering: "thatch" })).toThrow("doesn't take thatch: plank, shingle");
    expect(() => writeOut(twoRooms, { ...uses, covering: "plank" })).toThrow("it keeps its own thatch");
  });

  it("is a problem in a level whose building doesn't take it", () => {
    const { opened: _, leaves: __, ...placed } = writeOut(covered, { ...uses, covering: "shingle" });
    const catalogOf = { ...LIBRARY_CATALOG, buildings: [covered] };
    expect(said(level(placed), { catalog: catalogOf })).toEqual([]);
    const thatched = placed.buildings.map((b) => ({ ...b, covering: "thatch" as const }));
    expect(said(level({ ...placed, buildings: thatched }), { catalog: catalogOf })).toEqual([expect.stringMatching(/^bad-building .*thatch/)]);
  });
});

describe("snow on a roof", () => {
  const uses = use({ rooms: {} });
  const snow = { lies: "thin", thawed: [{ x: 1, z: 0, radius: 1.2 }] } as const;

  it("is written down when a level asks for it", () => {
    expect(writeOut(twoRooms, uses).buildings[0]).not.toHaveProperty("snow");
    expect(writeOut(twoRooms, { ...uses, snow }).buildings[0]!.snow).toEqual(snow);
  });

  it("is a problem where it lies in a way there isn't, or is thawed nowhere in particular", () => {
    const { opened: _, leaves: __, ...placed } = writeOut(twoRooms, { ...uses, snow });
    const lying = (s: unknown) => said(level({ ...placed, buildings: placed.buildings.map((b) => ({ ...b, snow: s }) as typeof b) }), { catalog: { ...LIBRARY_CATALOG, buildings: [twoRooms] } });
    expect(lying(snow)).toEqual([]);
    expect(lying({ lies: "deep" })).toEqual([expect.stringMatching(/^malformed .*thin or thick/)]);
    expect(lying({ lies: "thin", thawed: [{ x: 1, z: 0 }] })).toEqual([expect.stringMatching(/^malformed .*radius/)]);
  });

  it("lies otherwise in a state of an object, if the level says so", () => {
    const { opened: _, leaves: __, ...placed } = writeOut(twoRooms, use({ rooms: { kitchen: { id: "kitchen", name: "t", view: "iso" } }, doors: { front: { id: "door", name: "t" } }, snow }));
    const lying = (s: unknown) => said(level({ ...placed, objects: placed.objects.map((o) => ({ ...o, states: ["shut", "open"] })), buildings: placed.buildings.map((b) => ({ ...b, snow: s }) as typeof b) }), { catalog: { ...LIBRARY_CATALOG, buildings: [twoRooms] } });
    const whole = { lies: "thick" } as const;
    const mended = { ...snow, object: "door", states: { open: whole } };
    expect(lying(mended)).toEqual([]);
    expect(lying({ ...mended, object: "window" })).toEqual([expect.stringMatching(/^unknown-reference .*window/)]);
    expect(lying({ ...mended, states: { ajar: whole } })).toEqual([expect.stringMatching(/^unknown-reference .*ajar/)]);
    expect(lying({ ...mended, states: { open: { lies: "deep" } } })).toEqual([expect.stringMatching(/^malformed .*thin or thick/)]);
    expect(lying({ ...snow, states: { open: whole } })).toEqual([expect.stringMatching(/^malformed .*object/)]);

    const world = (state: string) => ({ objects: { door: { state } } }) as unknown as WorldState;
    expect([snowIn(mended, world("shut")), snowIn(mended, world("open")), snowIn(snow, world("open"))]).toEqual([mended, whole, snow]);
  });
});

describe("a walk level", () => {
  it("has the building in a yard and across a lane, with a door to open at each doorway", () => {
    const m = walkLevel("heritage_farmhouse");
    expect(m.id).toBe("walk-heritage-farmhouse");
    expect(m.buildings!.map((b) => [b.id, b.yaw])).toEqual([["yard-one", 0], ["lane-one", 270]]);
    expect(m.objects!.map((o) => o.id)).toEqual(["yard-entrance", "lane-entrance", "bell"]);
    // The lane passes through the doorway that faces it.
    expect(m.buildings![1]!.doorways![0]).toMatchObject({ out: "-x", at: { z: 0 } });
    expect(said(m)).toEqual([]);
    expect(() => walkLevel("heritage_castle")).toThrow('no building "heritage_castle"');
  });
});

describe("the validator, of buildings", () => {
  const rough = (def: Partial<BuildingDef> = {}): BuildingDef => ({ id: "shed", proposed: "a shed on posts", at: { x: 12, z: 0 }, area: { x: [11, 13], z: [-1, 1] }, ...def });

  it("notes a place held for one not built yet, and the stand-in parts of one it uses, as temporary and not as problems", () => {
    const v = validateLevel(level({ ...withHouse(), buildings: [...withHouse().buildings, rough()] }));
    expect(v.problems).toEqual([]);
    expect(v.ok).toBe(true);
    expect(v.temporary!.map((t) => t.path)).toEqual(["buildings[1]", "buildings[0]"]);
    expect(v.temporary![0]!.message).toBe('"shed" holds the place of a building that isn\'t built yet: a shed on posts');
    expect(v.temporary![1]!.message).toContain("stand-in-floor, stand-in-sill-west, stand-in-sill-east, stand-in-partition, stand-in-bench");
    // Without its stand-ins, nothing of it is temporary. A level with nothing temporary says nothing of it.
    const { shapes } = withHouse({ rooms: {} });
    const bare = level({ ...withHouse({ rooms: {} }), shapes: without(shapes, "stand-in-floor", "stand-in-sill-west", "stand-in-sill-east", "stand-in-partition", "stand-in-bench") });
    expect("temporary" in validateLevel(bare)).toBe(false);
  });

  it("refuses one the catalogue doesn't have, a part it doesn't have, and a building that is neither or both", () => {
    expect(said(level(withHouse({ rooms: {} }, "heritage_castle")))).toEqual(['missing-asset The catalogue has no building "heritage_castle" to walk into. Hold its place with rough boxes, and say what it is in proposed.']);
    const { shapes, ...lists } = withHouse();
    expect(said(level({ ...lists, shapes: shapes.map((s) => (s.of!.part === "roof" ? { ...s, of: { building: "house", part: "dome" } } : s)) }))[0]).toContain('"house" has no part "dome" to draw');
    expect(said(level({ shapes: [{ id: "beam", at: [0, 1, 0], size: [1, 1, 1], of: { building: "nowhere" } }] }))).toEqual(['unknown-reference There is no building "nowhere".']);
    expect(said(level({ buildings: [rough({ building: "heritage_farmhouse" })] }))[0]).toContain("not both or neither");
    expect(said(level({ buildings: [rough({ proposed: undefined })] }))[0]).toContain("not both or neither");
    expect(said(level({ buildings: [rough({ yaw: 45 })] }))[0]).toContain("turns by quarters");
  });

  it("refuses one across another or across a fence, and lets a fence end at its wall and furniture stand inside", () => {
    const house = withHouse();
    const beside = (s: Partial<ShapeDef>) => said(level({ ...house, shapes: [...house.shapes, { id: "extra", at: [0, 0.5, 0], size: [1, 1, 1], ...s }] }));
    expect(said(level({ ...house, buildings: [...house.buildings, rough({ area: { x: [4, 6], z: [-1, 1] } })] }))).toEqual(['bad-building "shed" stands on the same ground as "house".']);
    expect(beside({ at: [7, 0.5, 0], size: [6, 1, 0.1] })).toEqual(['bad-building "extra" stands across a wall of "house". If it is meant to be part of the building, say so with its of.']);
    expect(beside({ at: [7, 0.5, 0], size: [6, 1, 0.1], of: { building: "house" } })).toEqual([]);
    expect(beside({ at: [7.8, 0.5, 0], size: [6, 1, 0.1] })).toEqual([]);
    expect(beside({ at: [1, 0.9, -1], size: [1, 1, 1] })).toEqual([]);
  });

  it("refuses a doorway she can't fit through, and one with a step too high to walk up", () => {
    const house = withHouse();
    const [x, , z] = inBuilding(house.buildings[0]!, [-2.125, 0, 1.4]);
    const put = (s: ShapeDef) => said(level({ ...house, shapes: [...house.shapes, { ...s, of: { building: "house" } }] }));
    expect(put({ id: "post", at: [x, 1, z - 0.3], size: [0.2, 2, 0.2] })[0]).toMatch(/^bad-building Elli .*"house-room"/);
    expect(put({ id: "beam", at: [x, 1.4, z], size: [1, 0.2, 0.2] })).toEqual([expect.stringContaining('Elli can\'t fit through the doorway into "house-room": "beam" is in her way')]);
    expect(put({ id: "sill", at: [x, 0.55, z], size: [1, 0.2, 0.2] })).toEqual([expect.stringContaining("hop over a step of 0.20 m")]);
    // As high as she walks up.
    expect(put({ id: "sill", at: [x, 0.5, z], size: [1, 0.2, 0.2] })).toEqual([]);
    const { shapes, ...lists } = house;
    expect(said(level({ ...lists, shapes: without(shapes, "base", "stand-in-floor") }))[0]).toContain("hop over a step");
  });
});
