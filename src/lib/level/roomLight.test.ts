// A room's own light: which rooms a level has, what is in them, and which sources shine, where and how strongly.

import { describe, expect, it } from "vitest";
import type { InteractionDef, LevelModule, LevelState, LightSourceDef, LocationDef, ObjectDef, Outcome } from "./contract";
import yard from "./fixtures/cottage-yard.level";
import ferry from "./fixtures/ferry-landing.level";
import { ROOM_LIGHT, WINDOW_LIGHT, allShining, eased, glowShares, roomAt, roomsLit, roomsOf, shinesFrom, shiningAt, strengthAfter, type Easing, type InHands, type Shining } from "./roomLight";
import { failAttempt, interact, startLevel } from "./state";
import { walkLevel } from "./walkLevel";
import { TIMES_OF_DAY } from "../timeOfDay";
import { WALK_INS } from "../walkIn";

/** A small level: a room with a ceiling, an open shed without one, and the sources given. */
function level(sources: LightSourceDef[], objects: ObjectDef[] = [], more: Partial<LevelModule> = {}): LevelModule {
  return {
    ...more,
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
      { id: "fire", at: [0.5, 0.8, 3.5], colour: "#ff9a4a", strength: 6, reach: 5, room: 0 },
      { id: "glass", at: [2, ROOM_LIGHT.height, 0.3], colour: "#dfe6ee", strength: 3, reach: 4, room: 0 },
    ]);
    expect(shiningAt(m, s, "evening", { x: 2, y: 0, z: 2 }).find((l) => l.id === "glass")?.strength).toBeCloseTo(3 * WINDOW_LIGHT.evening);
    // At night a window lets nothing in: a room with no other source is dark.
    expect(shiningAt(m, s, "night", { x: 2, y: 0, z: 2 }).map((l) => l.id)).toEqual(["fire"]);
    expect(shiningAt(level([glass]), s, "night", { x: 2, y: 0, z: 2 })).toEqual([]);
  });

  it("has a source come up in about a second, or evenly over as long as it rises, and go down in a second either way", () => {
    const m = level([{ ...fire, rises: 8 }, { ...fire, id: "quick" }]);
    expect(shiningAt(m, stateOf(m), "daytime", null).map((l) => l.rises)).toEqual([8, undefined]);
    const after = (seconds: number, to: number, rises?: number) => {
      let now = 6 - to;
      for (let t = 0; t < seconds - 1e-9; t += 1 / 60) now = strengthAfter(now, to, 1 / 60, rises);
      return now;
    };
    expect(after(1, 6)).toBeGreaterThan(5.5);
    expect([2, 4, 6].map((t) => after(t, 6, 8))).toEqual([1.5, 3, 4.5].map((v) => expect.closeTo(v, 1)));
    expect(after(8.1, 6, 8)).toBe(6);
    for (const rises of [undefined, 8]) expect(after(1, 0, rises)).toBeLessThan(0.5);
    // At once, as under a veil.
    expect([strengthAfter(0, 6, Infinity, 8), strengthAfter(6, 0, Infinity, 8)]).toEqual([6, 0]);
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

  describe("in a companion's hands", () => {
    const light: LightSourceDef = { id: "lamp-light", object: "lamp", colour: "#ffc27a", strength: 4, reach: 5, states: { out: 0 } };
    const borne: ObjectDef = { ...lamp, state: "his", states: ["his", "out", "lit"], hiddenIn: ["his", "out"] };
    const m = level([light], [borne], { companions: [{ id: "ann", name: "t", asset: "made:man-plain", bears: { object: "lamp", held: { his: "carry", out: "carry" } } }] });
    const his = stateOf(m);
    const elli = { x: 6, y: 0, z: 2 };
    const at = (x: number, shown = 1): ReadonlyMap<string, InHands> => new Map([["lamp", { x, y: 0.9, z: 2, yaw: 0, shown }]]);

    it("shines from where it is drawn there, in the room that is in, and as much as whoever bears it shows", () => {
      expect(shiningAt(m, his, "evening", { ...elli, borne: at(3) })).toMatchObject([{ at: [3, 0.9 + ROOM_LIGHT.resting, 2], room: 0, strength: 4 }]);
      expect(shiningAt(m, his, "evening", { ...elli, borne: at(-1) })).toMatchObject([{ at: [-1, 0.9 + ROOM_LIGHT.resting, 2], room: -1 }]);
      expect(shiningAt(m, his, "evening", { ...elli, borne: at(3, 0.25) })).toMatchObject([{ strength: 1 }]);
      expect(shiningAt(m, his, "evening", { ...elli, borne: at(3, 0) })).toEqual([]);
      // Not drawn anywhere, it shines nowhere: never from where it last lay.
      expect(shiningAt(m, his, "evening", { ...elli, borne: new Map() })).toEqual([]);
      expect(shinesFrom(m, his.world, { ...elli, borne: at(3) }, "lamp-light")).toEqual([3, 0.9 + ROOM_LIGHT.resting, 2]);
      expect(shinesFrom(m, his.world, elli, "lamp-light")).toBeNull();
    });

    it("glows and lights by its state there, though it isn't seen where it lies", () => {
      expect(glowShares(m, his, "evening")).toEqual({ "lamp-light": 1 });
      const out = stateOf(m, { lamp: { ...his.world.objects.lamp!, state: "out" } });
      expect(glowShares(m, out, "evening")).toEqual({ "lamp-light": 0 });
      expect(shiningAt(m, out, "evening", { ...elli, borne: at(3) })).toEqual([]);
    });

    it("counts in every room while its bearer is there, and in none while they are away", () => {
      expect(roomsLit(m, his, "night")).toMatchObject([{ existing: false }]);
      const away = { ...his, world: { ...his.world, companions: { ann: { doing: "away" as const } } } };
      expect(roomsLit(m, away, "night")).toMatchObject([{ existing: true }]);
    });

    it("goes over a sill as one light: down in the one room while it comes up in the other, both from where it is", () => {
      const rising = level([{ ...light, rises: 10 }], [borne], { companions: m.companions });
      let now: ReadonlyMap<string, Easing> = eased(new Map(), shiningAt(rising, his, "evening", { ...elli, borne: at(-0.1) }), Infinity);
      expect([...now.values()]).toMatchObject([{ room: -1, strength: 4 }]);
      let least = Infinity;
      for (let i = 1; i <= 180; i++) {
        const x = 0.01 + i * 0.02;
        now = eased(now, shiningAt(rising, his, "evening", { ...elli, borne: at(x) }), 1 / 60);
        for (const s of now.values()) expect(s.at[0]).toBeCloseTo(x);
        least = Math.min(least, [...now.values()].reduce((sum, s) => sum + s.strength, 0));
      }
      expect(least).toBeGreaterThan(3.5);
      expect([...now.values()]).toMatchObject([{ room: 0 }]);
      expect([...now.values()][0]!.strength).toBeGreaterThan(3.9);
    });

    it("goes out where it is by then, as slowly as it falls, and not where it was as it was put out", () => {
      const s: Shining = { id: "coals", at: [0, 1, 0], colour: "#ff0000", strength: 6, reach: 4, room: -1, falls: 2 };
      let now = eased(new Map(), [s], Infinity);
      for (let i = 1; i <= 60; i++) now = eased(now, [], 1 / 60, () => [i / 60, 1, 0]);
      expect([...now.values()][0]!.strength).toBeCloseTo(3);
      expect([...now.values()][0]!.at[0]).toBeCloseTo(1);
      for (let i = 0; i < 61; i++) now = eased(now, [], 1 / 60);
      expect(now.size).toBe(0);
      // Only dimmed, it falls as slowly, and stops there.
      now = eased(new Map(), [s], Infinity);
      for (let i = 0; i < 60; i++) now = eased(now, [{ ...s, strength: 1 }], 1 / 60);
      expect([...now.values()][0]!.strength).toBeCloseTo(3);
      for (let i = 0; i < 120; i++) now = eased(now, [{ ...s, strength: 1 }], 1 / 60);
      expect([...now.values()][0]!.strength).toBe(1);
    });
  });

  it("shines a lamp's light from the middle of its boxes that glow with it, turned with it, where it rests and in Elli's hands", () => {
    const light: LightSourceDef = { id: "lamp-light", object: "lamp", colour: "#ffc27a", strength: 4, reach: 5 };
    const glassy: ObjectDef = {
      ...lamp,
      boxes: [
        { at: [0, 0.02, 0], size: [0.2, 0.04, 0.2] },
        { at: [0.1, 0.2, 0], size: [0.1, 0.2, 0.1], glow: "#ffd38a", glowsWith: "lamp-light" },
        { at: [0.1, 0.4, 0], size: [0.1, 0.2, 0.1], glow: "#ffd38a", glowsWith: "lamp-light" },
        { at: [0, 0.6, 0], size: [0.1, 0.1, 0.1], glow: "#ffd38a", glowsWith: "another" },
      ],
    };
    const m = level([light], [glassy]);
    // Resting, turned a quarter, from the two panes' middle: [0.1, 0.3, 0] turned to [0, 0.3, -0.1].
    const turnedLamp = stateOf(m, { lamp: { place: { location: "room", x: 1, z: 1, y: 0.5 }, state: "lit", yaw: 90 } });
    const resting = shiningAt(m, turnedLamp, "evening", { x: 3, y: 0, z: 3 })[0]!;
    [1, 0.8, 0.9].forEach((v, i) => expect(resting.at[i]).toBeCloseTo(v));
    // In her hands, from where she holds it, turned as she holds it.
    const carried = stateOf(m, { lamp: { place: "carried", state: "lit", yaw: 0 } }, "lamp");
    const inHand = shiningAt(m, carried, "evening", { x: 3, y: 0, z: 3, held: { x: 3, y: 0.93, z: 3.3 }, heldYaw: Math.PI })[0]!;
    [2.9, 1.23, 3.3].forEach((v, i) => expect(inHand.at[i]).toBeCloseTo(v));
    expect(inHand.room).toBe(0);
  });

  it("gives each source's share of its strength now, for what glows with it, every source and not only those that shine", () => {
    const banked: LightSourceDef = { ...fire, id: "hearth", object: "lamp", states: { banked: 0.2 } };
    const lit: LightSourceDef = { id: "lamp-light", object: "lamp", colour: "#ffc27a", strength: 4, reach: 5, active: (ctx) => ctx.world.carrying === "lamp" };
    const far = (id: string, x: number): LightSourceDef => ({ ...fire, id, at: { x, z: 2 } });
    const m = level([glass, banked, lit, far("a", 1), far("b", 2), far("c", 3)], [lamp]);
    const s = stateOf(m, { lamp: { place: { location: "room", ...lamp.at }, state: "banked", yaw: 0 } });
    expect(glowShares(m, s, "sunset")).toEqual({ glass: 0.5, hearth: 0.2, "lamp-light": 0, a: 1, b: 1, c: 1 });
    expect(glowShares(m, s, "night").glass).toBe(0);
    expect(glowShares(m, stateOf(m, { lamp: { place: "gone", state: "banked", yaw: 0 } }), "daytime").hearth).toBe(0);
  });

  it("shines only while its check holds", () => {
    const light: LightSourceDef = { id: "lamp-light", object: "lamp", colour: "#ffc27a", strength: 4, reach: 5, active: (ctx) => ctx.world.carrying === "lamp" };
    const broken: LightSourceDef = { ...fire, id: "broken", active: () => { throw new Error("no"); } };
    const m = level([light, broken], [lamp]);
    expect(shiningAt(m, stateOf(m), "evening", { x: 3, y: 0, z: 3 })).toEqual([]);
    const carried = stateOf(m, { lamp: { place: "carried", state: "lit", yaw: 0 } }, "lamp");
    expect(shiningAt(m, carried, "evening", { x: 3, y: 0, z: 3 }).map((l) => l.id)).toEqual(["lamp-light"]);
  });

  it("keeps every room's light, and the yard's, wherever Elli goes", () => {
    const at = (id: string, x: number): LightSourceDef => ({ ...fire, id, at: { x, z: 2 } });
    const m = level([at("out-a", 5), at("out-b", 9), at("in-a", 1), at("in-b", 3), at("in-c", 2), at("in-d", 2.5), at("shed", 12)]);
    const all = ["out-a", "out-b", "in-a", "in-b", "in-c", "in-d", "shed"];
    for (const x of [2, 8, -15, 19]) expect(shiningAt(m, stateOf(m), "daytime", { x, y: 0, z: 2 }).map((l) => l.id), `from ${x}`).toEqual(all);
    // As in the walk levels, whose rooms side by side have four each: none goes out as she passes from one to the next.
    for (const b of WALK_INS) {
      const walk = walkLevel(b.id);
      const s = stateOf(walk);
      const lit = (p: { x: number; z: number }) => shiningAt(walk, s, "daytime", { ...p, y: 0 }).map((l) => l.id);
      const middle = (l: LocationDef) => ({ x: (l.area.x[0] + l.area.x[1]) / 2, z: (l.area.z[0] + l.area.z[1]) / 2 });
      for (const l of walk.locations) expect(lit(middle(l)), `${b.id} from ${l.id}`).toEqual(lit({ x: 0, z: 0 }));
    }
  });

  it("shines the nearest to Elli where more than a few would in one place", () => {
    const at = (id: string, x: number): LightSourceDef => ({ ...fire, id, at: { x, z: 2 } });
    const light: LightSourceDef = { id: "lamp-light", object: "lamp", colour: "#ffc27a", strength: 4, reach: 5 };
    // A lamp carried into a room with four lights of its own puts out the furthest of them, and no light elsewhere.
    const m = level([at("a", 0.5), at("b", 1.5), at("c", 2.5), at("d", 3.5), light, at("out", 9)], [lamp]);
    const carried = stateOf(m, { lamp: { place: "carried", state: "lit", yaw: 0 } }, "lamp");
    const inside = shiningAt(m, carried, "daytime", { x: 3, y: 0, z: 2 });
    expect(inside.map((l) => l.id)).toEqual(["b", "c", "d", "lamp-light", "out"]);
    expect(inside.filter((l) => l.room === 0)).toHaveLength(ROOM_LIGHT.most);
    expect(shiningAt(m, carried, "daytime", { x: 6, y: 0, z: 2 }).map((l) => l.id)).toEqual(["a", "b", "c", "d", "lamp-light", "out"]);
    // What gives lights back, as ice does, still finds them all, the lamp where she carries it.
    const all = allShining(m, carried, "daytime", { x: 3, y: 0, z: 2 });
    expect(all.map((l) => l.id)).toEqual(["a", "b", "c", "d", "lamp-light", "out"]);
    expect(Math.hypot(all[4]!.at[0] - 3, all[4]!.at[2] - 2)).toBeLessThan(1);
  });

  it("lights the cottage yard's cottage by its hearth, which glows low once banked", () => {
    const s = (startLevel(yard) as { state: LevelState }).state;
    const inside = { x: -8, y: 0, z: -4 };
    expect(shiningAt(yard, s, "daytime", inside).find((l) => l.id === "hearth-fire")?.strength).toBe(8);
    const banked = { ...s, world: { ...s.world, objects: { ...s.world.objects, hearth: { ...s.world.objects.hearth!, state: "banked" } } } };
    expect(shiningAt(yard, banked, "sunset", inside).find((l) => l.id === "hearth-fire")?.strength).toBeCloseTo(1.6);
  });
});

describe("a room the player has no way to light has existing light", () => {
  const door: ObjectDef = { id: "door", name: "door", location: "room", at: { x: 2, z: 0, y: 0.7 }, state: "shut", solidIn: ["shut"], boxes: [{ at: [0, 0.35, 0], size: [1, 2, 0.08] }] };
  const doorway: LightSourceDef = { id: "doorway", object: "door", at: { x: 2, z: 0.4, y: 1.2 }, colour: "#dfe6ee", strength: 6, reach: 4, states: { shut: 0 }, window: true };
  const opens: InteractionDef = { id: "open-door", target: { object: "door" }, prompt: "t", offered: (ctx) => ctx.world.objects.door?.state === "shut", act: () => ({ objects: { door: { state: "open" } } }) };
  // A lamp on a bench outside, lit once she takes it up.
  const yardLamp: ObjectDef = { ...lamp, location: "out", at: { x: -4, z: 0, y: 0.5 }, state: "rest" };
  const lampLight: LightSourceDef = { id: "lamp-light", object: "lamp", colour: "#ffc27a", strength: 4, reach: 5, active: (ctx) => ctx.world.carrying === "lamp" };
  const hearth: ObjectDef = { id: "hearth", name: "hearth", location: "room", at: { x: 0.5, z: 3.5 }, state: "out", boxes: [{ at: [0, 0.4, 0], size: [0.8, 0.8, 0.8] }] };
  const hearthFire: LightSourceDef = { ...fire, object: "hearth", states: { out: 0, banked: 0.1 } };
  const flint: ObjectDef = { id: "flint", name: "flint", location: "out", at: { x: -6, z: 2 }, carry: true, boxes: [{ at: [0, 0.05, 0], size: [0.1, 0.1, 0.1] }] };
  const kindle: InteractionDef = { id: "kindle", target: { object: "hearth" }, prompt: "t", offered: (ctx) => ctx.world.carrying === "flint" && ctx.world.objects.hearth?.state === "out", act: () => ({ objects: { hearth: { state: "lit" } } }) };
  const room = (m: LevelModule, s: LevelState, time: (typeof TIMES_OF_DAY)[number]) => roomsLit(m, s, time).find((r) => r.room === "room")!;

  it("gives it to a room with no source at all, at every time of day, and to none outside rooms", () => {
    const m = level([]);
    for (const time of TIMES_OF_DAY) expect(room(m, stateOf(m), time)).toMatchObject({ existing: true, best: null });
    expect(roomsLit(m, stateOf(m), "night").map((r) => r.room)).toEqual(["room"]);
    expect(room(m, stateOf(m), "night").why).toMatch(/no source shines in it/);
  });

  it("gives it to a room lit only by a window that gives too little, and adds the window's light to it", () => {
    // A window of 3 never lights the floor round it as daylight does: the room always has existing light.
    for (const time of TIMES_OF_DAY) expect(room(level([glass]), stateOf(level([glass])), time).existing).toBe(true);
    expect(room(level([glass]), stateOf(level([glass])), "sunset")).toMatchObject({ best: { source: "glass", strength: 1.5 } });
    // A large one does by day and at sunset, but not in the evening or at night, and nothing the player can do lets in more.
    const large = level([{ ...glass, strength: 8 }]);
    expect(room(large, stateOf(large), "daytime")).toMatchObject({ existing: false, best: { source: "glass", strength: 8, after: [] } });
    expect(room(large, stateOf(large), "sunset")).toMatchObject({ existing: false, best: { source: "glass", strength: ROOM_LIGHT.enough } });
    expect(room(large, stateOf(large), "evening")).toMatchObject({ existing: true, best: { source: "glass" } });
    expect(room(large, stateOf(large), "evening").best!.strength).toBeCloseTo(8 * WINDOW_LIGHT.evening);
    expect(room(large, stateOf(large), "night")).toMatchObject({ existing: true, best: null });
    expect(room(large, stateOf(large), "evening").why).toMatch(/the most light the player could get in it is glass at 1.2, below 4/);
  });

  it("gives it to a room lit only by a doorway at night, whether its door is open or shut", () => {
    const m = level([doorway], [door], { interactions: [opens] });
    const shut = stateOf(m);
    const open = interact(m, shut, "open-door", { location: "room", x: 2, z: 0.5 }).state;
    expect(open.world.objects.door!.state).toBe("open");
    for (const s of [shut, open]) expect(room(m, s, "night").existing).toBe(true);
    // By day the door can be opened, so the room may stay dark until it is: that is the player's to do.
    expect(room(m, shut, "daytime")).toMatchObject({ existing: false, best: { source: "doorway", strength: 6, after: ["open-door"] } });
    expect(room(m, open, "daytime")).toMatchObject({ existing: false, best: { after: [] } });
  });

  it("counts what reading a book to its end sets off, at once or after a moment", () => {
    const book: ObjectDef = { id: "diary", name: "diary", asset: "made:book", location: "out", at: { x: -4, z: 2, y: 0 }, state: "closed" };
    const lights = (outcome: Outcome) => level([hearthFire], [hearth, book], { books: [{ object: "diary", passages: ["a-page"], read: () => outcome }], passages: [{ id: "a-page", original: "Välja mõeldud.", ref: "INVENTED 1", credit: "Invented for tests", permission: "text", invented: true }] });
    const lit: Outcome = { objects: { hearth: { state: "lit" } } };
    for (const m of [lights(lit), { ...lights({ ...lit, stage: "a-moment" }), moments: [{ id: "a-moment", beats: [{ seconds: 1 }] }] }]) {
      expect(room(m, stateOf(m), "night")).toMatchObject({ existing: false, best: { source: "fire", after: ["read:diary"] } });
    }
    const nothing = lights({});
    expect(room(nothing, stateOf(nothing), "night").existing).toBe(true);
  });

  it("judges by what the player can do, not by what could change: a door nobody can open lets nothing in", () => {
    const m = level([doorway], [door]);
    expect(room(m, stateOf(m), "daytime")).toMatchObject({ existing: true, best: null });
    const never: InteractionDef = { ...opens, offered: () => false };
    expect(room(level([doorway], [door], { interactions: [never] }), stateOf(level([doorway], [door])), "daytime").existing).toBe(true);
  });

  it("leaves a room dark while she can carry a light into it, and gives it existing light once she can't", () => {
    const m = level([lampLight], [yardLamp]);
    for (const time of TIMES_OF_DAY) expect(room(m, stateOf(m), time)).toMatchObject({ existing: false, best: { source: "lamp-light", strength: 4, after: ["take:lamp"] } });
    // Carried anywhere, it counts in every room, since she can carry it in.
    expect(room(m, stateOf(m, { lamp: { place: "carried", state: "rest", yaw: 0 } }, "lamp"), "night")).toMatchObject({ existing: false, best: { after: [] } });
    // Gone, or hidden where she can't take it, it lights nothing.
    expect(room(m, stateOf(m, { lamp: { place: "gone", state: "rest", yaw: 0 } }), "night").existing).toBe(true);
    expect(room(m, stateOf(m, { lamp: { place: { location: "out", x: -4, z: 0 }, state: "hidden", yaw: 0 } }), "night").existing).toBe(true);
  });

  it("finds a fire the player can light, even in more than one step, and one that only fails or ends the level lights nothing", () => {
    const m = level([hearthFire], [hearth, flint], { interactions: [kindle] });
    expect(room(m, stateOf(m), "night")).toMatchObject({ existing: false, best: { source: "fire", strength: 6, after: ["take:flint", "kindle"] } });
    // A moment before it takes effect makes no difference.
    const staged: InteractionDef = { ...kindle, act: () => ({ objects: { hearth: { state: "lit" } }, stage: "sparks" }) };
    const slow = level([hearthFire], [hearth, flint], { interactions: [staged], moments: [{ id: "sparks", beats: [{ seconds: 1 }] }] });
    expect(room(slow, stateOf(slow), "night")).toEqual(room(m, stateOf(m), "night"));
    const fails: InteractionDef = { ...kindle, act: () => ({ objects: { hearth: { state: "lit" } }, fail: "t" }) };
    const ends: InteractionDef = { ...kindle, act: () => ({ objects: { hearth: { state: "lit" } }, end: "end" }) };
    for (const k of [fails, ends]) {
      const n = level([hearthFire], [hearth, flint], { interactions: [k] });
      expect(room(n, stateOf(n), "night")).toMatchObject({ existing: true, best: null });
    }
    // Lit now, it lights the room as it is.
    const lit = stateOf(m, { hearth: { place: { location: "room", x: 0.5, z: 3.5 }, state: "lit", yaw: 0 } });
    expect(room(m, lit, "night")).toMatchObject({ existing: false, best: { source: "fire", after: [] } });
  });

  it("counts a fire dimmed too low to light the room, as it is, and a check the player can meet", () => {
    const banked = stateOf(level([hearthFire], [hearth]), { hearth: { place: { location: "room", x: 0.5, z: 3.5 }, state: "banked", yaw: 0 } });
    expect(room(level([hearthFire], [hearth]), banked, "daytime")).toMatchObject({ existing: true, best: { source: "fire" } });
    const candle: LightSourceDef = { ...fire, id: "candle", active: (ctx) => ctx.solved("candle-lit") };
    const light: InteractionDef = { id: "light-candle", target: { place: { location: "room", x: 1, z: 1 } }, prompt: "t", offered: (ctx) => !ctx.solved("candle-lit"), act: () => ({ solve: "candle-lit" }) };
    const m = level([candle], [], { interactions: [light] });
    expect(room(m, stateOf(m), "night")).toMatchObject({ existing: false, best: { source: "candle", after: ["light-candle"] } });
    expect(room(level([candle]), stateOf(level([candle])), "night").existing).toBe(true);
  });

  it("stops looking after a while, as if nothing further lit it, and works each world out once", () => {
    // Every press counts on, so there is no end of worlds, and the candle lights only after a thousand.
    const count: InteractionDef = { id: "count", target: { place: { location: "out", x: 0, z: 0 } }, prompt: "t", act: (ctx) => ({ facts: { n: Number(ctx.world.facts.n ?? 0) + 1 } }) };
    const candle: LightSourceDef = { ...fire, id: "candle", active: (ctx) => Number(ctx.world.facts.n ?? 0) >= 1000 };
    const m = level([candle], [], { interactions: [count] });
    const s = stateOf(m);
    const first = roomsLit(m, s, "night");
    expect(first[0]).toMatchObject({ existing: true, best: null });
    expect(roomsLit(m, s, "night")).toBe(first);
    expect(roomsLit(m, s, "daytime")).not.toBe(first);
  });

  it("works it out again for what else a check reads: a failure brings back the same world, but the player has failed once more", () => {
    // A candle that goes out for good at the first failed attempt.
    const candle: LightSourceDef = { ...fire, id: "candle", active: (ctx) => (ctx.kept.attempts.pit ?? 0) === 0 };
    const m = level([candle]);
    const s = stateOf(m);
    const lit = roomsLit(m, { ...s, saved: s.world }, "night");
    expect(lit[0]).toMatchObject({ existing: false, best: { source: "candle" } });
    const failed = failAttempt({ ...s, saved: s.world }, "pit", "t").state;
    expect(failed.world).toBe(s.world);
    expect(shiningAt(m, failed, "night", { x: 2, y: 0, z: 2 })).toEqual([]);
    const after = roomsLit(m, failed, "night");
    expect(after[0]).toMatchObject({ existing: true, best: null });
    // Still once for each, however often it is asked.
    expect(roomsLit(m, failed, "night")).toBe(after);
    expect(roomsLit(m, s, "night")).toBe(lit);
  });

  it("works it out again for another variation of the same world", () => {
    const wind: LightSourceDef = { ...fire, id: "candle", active: (ctx) => ctx.variation.wind !== "west" };
    const m = level([wind]);
    const s = stateOf(m);
    expect(room(m, { ...s, variation: { wind: "east" } }, "night").existing).toBe(false);
    expect(room(m, { ...s, variation: { wind: "west" } }, "night").existing).toBe(true);
  });

  it("leaves the invented fixtures' rooms to their own light, but for the cottage once its fire is banked", () => {
    const y = (startLevel(yard) as { state: LevelState }).state;
    for (const time of ["daytime", "sunset", "evening", "night"] as const) {
      expect(roomsLit(yard, y, time).map((r) => [r.room, r.existing, r.best?.source, r.best?.after])).toEqual([
        ["cottage", false, "hearth-fire", []],
        ["bake-house", false, "oven-fire", []],
        ["barn", false, "lantern-light", []],
      ]);
    }
    // Banked, the hearth glows too low, and nothing lights it again: the cottage has existing light,
    // whatever time banking it brings. It already has the four sources a room may have.
    const banked = interact(yard, y, "bank-fire", { location: "cottage", x: -10.5, z: -3.5 }).state;
    for (const time of ["sunset", "night"] as const) {
      expect(roomsLit(yard, banked, time).find((r) => r.room === "cottage")).toMatchObject({ existing: true, best: { source: "hearth-fire" } });
      expect(roomsLit(yard, banked, time).filter((r) => r.existing).map((r) => r.room)).toEqual(["cottage"]);
    }
    // The boathouse is dark until Elli takes up the lamp, at every time of day: it is the player's to light.
    for (const start of ["sunset", "evening"] as const) {
      const f = (startLevel(ferry, { time: start }) as { state: LevelState }).state;
      for (const time of ["daytime", "sunset", "evening", "night"] as const) {
        expect(roomsLit(ferry, f, time)).toEqual([expect.objectContaining({ room: "boathouse", existing: false, best: { source: "lamp-light", strength: 4, after: ["take:lamp"] } })]);
      }
    }
  });
});
