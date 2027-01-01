import { describe, expect, it } from "vitest";
import { defineLevel, placePerson, validateLevel, type Box, type LevelModule, type ObjectDef } from "@vanahalv/level";
import { WALK_INS } from "../../../walkIn";
import { findThing } from "../../../made/catalogue";
import { goTo, outing, WALK } from "../../companionsTesting";
import { MENDS, ROOM, TABLE } from "../../../made/things/poorHouse";
import { BOWLS, COME_BACK, doorStands, GO_OUT, MENDED, MENDING, ON_TABLE, POOR, POOR_IDS, poorRoomPlan, RICH_IDS, richHousePlan, SEATS, windowsAre } from "./houses";

const names = Object.fromEntries([...Object.keys(POOR_IDS), "light"].map((k) => [k, "thing"])) as Record<keyof typeof POOR_IDS | "light", string>;
/** What shines before this is out in the yard. */
const POOR_FRONT = ROOM.front;
const poor = poorRoomPlan({ id: "poor", at: { x: 0, z: 0 }, room: "poor-room", outside: "yard", door: "poor-door", names });
const rich = richHousePlan({ id: "rich", at: { x: -34, z: -10 }, outside: "lane", hall: "rich-hall", names: { door: "thing", light: "thing", hall: "thing" } });

/** A seat as a level writes it, for a house at the origin. */
const seat = ({ x, y, z, yaw }: { x: number; z: number; y: number; yaw: number }) => ({ x, y: y + ROOM.floor, z, yaw });
const before = ({ from }: { from: { x: number; z: number } }) => ({ ...from, y: ROOM.floor });

const level: LevelModule = defineLevel({
  format: 1,
  id: "houses",
  revision: 1,
  title: "thing",
  languages: ["en"],
  strings: { en: { thing: "Thing", "poor-door": "Door", end: "End" } },
  variations: [{ id: "time", scope: "playthrough", options: ["night"], default: "night" }],
  buildings: [...poor.buildings, ...rich.buildings],
  locations: [{ id: "yard", name: "thing", kind: "exterior", view: "iso", area: { x: [-9, 9], z: [-6, 9] } }, { id: "lane", name: "thing", kind: "exterior", view: "iso", area: { x: [-50, -9], z: [-16, 9] } }, ...poor.locations, ...rich.locations],
  turns: poor.turns,
  sources: [...poor.sources, ...rich.sources],
  shapes: [{ id: "ground", at: [-20, -0.25, -3], size: [62, 0.5, 26] }, ...poor.shapes, ...rich.shapes],
  objects: [...poor.objects, ...rich.objects],
  companions: ["host", "one", "two", "three", "sleeper"].map((id) => ({ id, name: "thing", ...placePerson("man-plain"), starts: "waiting" as const, waits: { location: "poor-room", x: -2.1, z: 0.5, y: ROOM.floor } })),
  interactions: [
    { id: "eat", target: { object: POOR_IDS.table }, prompt: "thing", offered: (c) => c.world.objects[POOR_IDS.room]?.state === "new", act: () => ({ stage: "supper" }) },
    { id: "open", target: { object: "poor-door" }, prompt: "thing", offered: (c) => c.world.objects["poor-door"]?.state === "shut", act: () => ({ objects: { "poor-door": poor.opened["poor-door"]! } }) },
    { id: "mend", target: { object: POOR_IDS.guest }, prompt: "thing", act: () => ({ stage: "mending", objects: MENDED }) },
    { id: "knock", target: { object: RICH_IDS.door }, prompt: "thing", consequential: true, act: () => ({ stage: "opens", objects: { ...doorStands("open"), ...windowsAre("dark") }, end: "end" }) },
  ],
  moments: [
    {
      id: "supper",
      beats: [
        {
          seconds: 6,
          objects: { ...MENDED, [POOR_IDS.guest]: { state: "there", at: { ...POOR.guest.out, y: ROOM.floor } } },
          walk: { host: before(SEATS.host), one: before(SEATS.bench[0]!), two: before(SEATS.bench[1]!), three: before(SEATS.bench[2]!), sleeper: before(SEATS.bed) },
        },
        { seconds: 4, elli: { sit: seat(SEATS.guest), eats: true }, sit: { host: seat(SEATS.host), one: seat(SEATS.bench[0]!), two: seat(SEATS.bench[1]!), three: seat(SEATS.bench[2]!), sleeper: seat(SEATS.bed) } },
      ],
    },
    { id: "mending", beats: MENDING }, { id: "opens", beats: [{ seconds: 1, objects: doorStands("shaken") }, { seconds: 2, objects: doorStands("open") }, { seconds: 2, objects: windowsAre("dark") }] },
  ],
  checkpoints: [{ id: "start", location: "yard", at: { x: -1.45, z: 6 } }],
  start: "start",
  endings: [{ id: "end", text: "end" }],
});

/** What blocks somebody walking in the poor room with its objects in `states`, from the knee to the chest. */
function blocks(states: Record<string, { state?: string }>): Box[] {
  const inside = (o: ObjectDef) => {
    const state = states[o.id]?.state ?? o.state ?? "";
    if (!(o.solidIn ?? []).includes(state)) return [];
    return (o.boxes ?? []).filter((b) => !b.in || b.in.includes(state)).map((b): Box => {
      const quarter = (o.yaw ?? 0) % 180 !== 0;
      return { at: [o.at.x + (quarter ? b.at[2] : b.at[0]), (o.at.y ?? 0) + b.at[1], o.at.z + (quarter ? b.at[0] : b.at[2])], size: quarter ? [b.size[2], b.size[1], b.size[0]] : [...b.size] };
    });
  };
  return [...poor.shapes.filter((s) => s.solid !== false), ...poor.objects.filter((o) => o.id !== "poor-door").flatMap(inside)].filter((b) => b.at[1] + b.size[1] / 2 > ROOM.floor + 0.12 && b.at[1] - b.size[1] / 2 < ROOM.floor + 1.1);
}

/** Every spot of a 5 cm grid that somebody `half` a body wide gets to from the doorway. */
function reached(boxes: readonly Box[], half: number): (x: number, z: number) => boolean {
  const STEP = 0.05;
  const free = (x: number, z: number) => x > ROOM.left && x < ROOM.right && z > ROOM.back && z < ROOM.front && boxes.every((b) => Math.abs(x - b.at[0]) >= b.size[0] / 2 + half || Math.abs(z - b.at[2]) >= b.size[2] / 2 + half);
  const seen = new Set<string>();
  const queue: [number, number][] = [[Math.round(-2.12 / STEP), Math.round(0.8 / STEP)]];
  while (queue.length > 0) {
    const [i, j] = queue.pop()!;
    if (seen.has(`${i},${j}`) || !free(i * STEP, j * STEP)) continue;
    seen.add(`${i},${j}`);
    queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return (x, z) => seen.has(`${Math.round(x / STEP)},${Math.round(z / STEP)}`);
}

describe("the two houses", () => {
  it("make a level that can be played", () => {
    expect(validateLevel(level).problems).toEqual([]);
    // And with the room mended as it starts, so that everybody finds room between the table and the walls.
    const mended = { ...level, objects: level.objects!.map((o) => ({ ...o, state: (MENDED as Record<string, { state: string }>)[o.id]?.state ?? o.state })) };
    expect(validateLevel(mended).problems).toEqual([]);
  });

  it("leave out only parts the houses have", () => {
    for (const [plan, id, out] of [
      [poor, "heritage_farmhouse", ["step", "wall-west", "stand-in-floor", "stand-in-sill-west", "stand-in-partition", "stand-in-bench"]],
      [rich, "house_two_rooms", ["holy-corner", "east-corner", "hall-lantern", "things-west", "things-east", "oven-west", "oven-east", "loom", "ceiling-west", "ceiling-east"]],
    ] as const) {
      const parts = WALK_INS.find((b) => b.id === id)!.parts.map((p) => p.name);
      const kept = new Set(plan.shapes.map((s) => s.of?.part));
      expect(parts.filter((p) => !kept.has(p)).sort()).toEqual([...out].sort());
    }
  });

  it("have a child and a man get from the door to the hearth and the bed while the room is small, and no further", () => {
    for (const half of [0.18, 0.25]) {
      const gets = reached(blocks({}), half);
      expect(gets(POOR.coals.x, POOR.coals.z)).toBe(true);
      expect(gets(POOR.hearth.x, POOR.hearth.z + 0.8)).toBe(true);
      expect(gets(-2, -1.6)).toBe(true);
      expect(gets(1, 0)).toBe(false);
    }
  });

  it("have them go right round the long table once it is mended, and by the stools", () => {
    for (const half of [0.18, 0.25]) {
      const gets = reached(blocks(MENDED), half);
      // Before the table, beyond its end, and behind its bench from both sides.
      for (const [x, z] of [[0.5, -0.2], [3.4, -1.05], [0.75, -2.39], [2.6, -2.2], [POOR.guest.out.x - 0.5, POOR.guest.out.z], [POOR.shelf.x, POOR.shelf.z - 0.5]] as const) expect(gets(x, z), `${half}: ${x}, ${z}`).toBe(true);
    }
  });

  it("keep a metre clear round the coals in both states, but for what stands against the walls", () => {
    for (const states of [{}, MENDED]) {
      const near = blocks(states).filter((b) => Math.hypot(Math.max(0, Math.abs(b.at[0] - POOR.coals.x) - b.size[0] / 2), Math.max(0, Math.abs(b.at[2] - POOR.coals.z) - b.size[2] / 2)) < 0.95);
      expect(near).toEqual([]);
    }
  });

  it("have a bowl and a book stand on the table's first end, whatever its length, and room to sit down to it", () => {
    for (const p of Object.values(ON_TABLE)) {
      expect(p.x).toBeGreaterThan(POOR.tableFrom + 0.1);
      expect(p.x).toBeLessThan(POOR.tableTo.short - 0.1);
    }
    expect(BOWLS).toHaveLength(5);
    expect(BOWLS.at(-1)!.x).toBeLessThan(POOR.tableTo.long - 0.1);
    expect(POOR.tableFrom - SEATS.guest.x).toBeGreaterThanOrEqual(0.44);
    expect(SEATS.host.x - POOR.tableTo.long).toBeGreaterThanOrEqual(0.44);
    for (const s of SEATS.bench) expect(POOR.table.z - TABLE.deep / 2 - s.z).toBeGreaterThanOrEqual(0.44);
  });

  it("mend one thing after another, and have it all in place at the end", () => {
    const { swarm, states } = findThing("poor-room")!;
    expect(states!.new!.seconds).toBe(MENDS);
    const over = (i: number) => Array.from({ length: 129 }, (_, k) => k / 128).find((u) => swarm!.comes!(i, "new", u) >= 1) ?? Infinity;
    const all = Array.from({ length: swarm!.count }, (_, i) => over(i));
    expect(all.every((u) => u <= 1)).toBe(true);
    // The gaps close from the first on, and the last board of the floor comes last.
    expect(over(3)).toBeLessThan(0.2);
    expect(Math.max(...all)).toBeGreaterThan(0.85);
    expect(new Set(all).size).toBeGreaterThan(20);
  });

  it.each(["old", "new"])("lay no two loose boards of the floor over each other, whose faces would flicker: %s", (state) => {
    const { swarm } = findThing("poor-room")!;
    const kinds = swarm!.kinds();
    const boards = Array.from({ length: swarm!.count }, (_, i) => i).filter((i) => i % kinds.length < 2).map((i) => {
      const { at, size = 1 } = swarm!.at(i, state, MENDS);
      const { geometry } = kinds[i % kinds.length]!;
      geometry.computeBoundingBox();
      const scale = typeof size === "number" ? [size, size, size] : size;
      const [min, max] = [geometry.boundingBox!.min, geometry.boundingBox!.max];
      return { x: [at[0] + min.x * scale[0]!, at[0] + max.x * scale[0]!], z: [at[2] + min.z * scale[2]!, at[2] + max.z * scale[2]!] } as const;
    }).filter(({ x }) => x[1] - x[0] > 0.05);
    const across = (a: readonly [number, number], b: readonly [number, number]) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 0.001;
    const both = boards.flatMap((a, i) => boards.slice(i + 1).filter((b) => across(a.x as [number, number], b.x as [number, number]) && across(a.z as [number, number], b.z as [number, number])));
    expect(both).toEqual([]);
  });

  it("put out every light of the rich house with its windows, and stay within four sources to a room", () => {
    const windows = [...RICH_IDS.fires, RICH_IDS.gable];
    expect(rich.objects.filter((o) => o.asset?.includes("light")).every((o) => (windows as string[]).includes(o.glowsWith!))).toBe(true);
    for (const id of windows) expect(rich.sources.find((l) => l.id === id)).toMatchObject({ object: RICH_IDS.windows, states: { dark: 0 } });
    // One of the four is left for the coals. The two at the door shine outside, and cost the room none.
    expect(poor.sources.filter((l) => l.at!.z < POOR_FRONT)).toHaveLength(3);
    // Three windows and the door. By the fire, with the coals beside it, the furthest window shines on nothing, which nobody sees from there.
    const outside = rich.sources.filter((l) => !l.id.startsWith("hall"));
    expect(outside).toHaveLength(4);
    expect(rich.sources.length - outside.length).toBeLessThanOrEqual(4);
  });

  it("have the rich house's windows go out one after the other, each with its light on the snow, and come back in the same order", () => {
    const share = (id: string, state: string) => rich.sources.find((l) => l.id === id)!.states![state];
    const windows = [...RICH_IDS.fires, RICH_IDS.gable];
    expect(GO_OUT.map((state) => windows.map((id) => share(id, state)))).toEqual([[0, 1, 1], [0, 0, 1], [0, 0, 0]]);
    expect(COME_BACK.map((state) => windows.map((id) => share(id, state)))).toEqual([[1, 0, 0], [1, 1, 0], [1, 1, 1]]);
    // The panes themselves, as the made thing has them.
    const { states } = findThing("rich-windows")!;
    const dark = (state: string) => Object.keys(states![state]!.parts ?? {}).length;
    expect([...GO_OUT, ...COME_BACK].map(dark)).toEqual([1, 2, 3, 2, 1, 0]);
  });

  it.each([
    ["the front", -1.45, 5],
    ["the left", -4, 3.5],
    ["the left, close by the wall", -4, 3.35],
    ["the right", 0.6, 3.5],
  ])("have Elli walk up the snow to the gallery from %s", (_, x, z) => {
    const o = { ...outing(level), feet: { x, y: 0, z } };
    // Straight on, with nothing but the way there held.
    goTo(o, { x: -1.42, z: Math.min(z, 3.5) }, WALK());
    goTo(o, { x: -1.42, z: 2.4 }, WALK());
    expect(o.feet.y).toBeCloseTo(ROOM.floor, 1);
    expect(o.feet.z).toBeLessThan(2.6);
  });
});
