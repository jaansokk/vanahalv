// Where everything stands in the two brothers' houses, as the level writes it. The poor one is the
// catalogue's farmhouse, its inside drawn by made assets: a small old room until it is mended, which
// then runs on through the whole house. The rich one is the catalogue's house with two rooms, seen only
// from outside, by night.
//
// Places are given in the house's own frame, and written out for wherever the house is put.

import { placeBuilding, placeMade, without, type BeatDef, type Id, type LightSourceDef, type LocationDef, type Placing, type ShapeDef, type Spot } from "@vanahalv/level";
import { BUILDINGS, wallTop } from "../../../buildings";
import { LIT, PANES, shines } from "../../../made/things/richHouse";
import { BANK, BED, BENCH, HOME_PANES, OPENING, ROOM, SILL, TABLE, TABLE_LONG, YARD_WINDOWS } from "../../../made/things/poorHouse";
import { ramp } from "../../../walkIn/building";

const house = BUILDINGS.heritage_farmhouse;
const TOP = wallTop(house.walls[0]!, house.log);
const DOOR = { x: (house.doors[0]!.from + house.doors[0]!.to) / 2 } as const;

/** What the level leaves out of the house: the boulder she would go up by from the front alone, its stand-in inside, and the left end wall, which the made room draws with the shutter's window in it. */
const LEFT_OUT = ["step", "wall-west", "stand-in-floor", "stand-in-sill-west", "stand-in-partition", "stand-in-bench"] as const;

/** Where things stand on the floor, in the house's own frame. */
export const POOR = {
  hearth: { x: -3.4, z: -2.31 },
  /** Where coals lie on the floor, with a metre clear round them. */
  coals: { x: -3.3, z: -0.85 },
  shutter: { x: ROOM.left, z: OPENING.z },
  bed: { x: -1.53, z: -2.36 },
  /** The middle of the table's first end, the only one there is while it is short. */
  table: { x: -0.89, z: -0.95 },
  /** Its two ends, short and long, and how high it is over the floor. */
  tableFrom: -0.89 - TABLE.first / 2,
  tableTo: { short: -0.89 + TABLE.first / 2, long: -0.89 - TABLE.first / 2 + TABLE_LONG },
  tableHigh: TABLE.high,
  bench: { x: 0.75, z: -1.85 },
  /** The guest's stool: pushed in under the table's near end, half out from there once the house is new, so that it shows, and drawn out. */
  guest: { in: { x: -1.14, z: -0.95 }, half: { x: -1.46, z: -0.95 }, out: { x: -1.92, z: -0.95 } },
  host: { x: 2.72, z: -0.95 },
  /** Against the front wall, across from the table's middle: near the coals, and in the light over the table. Its open end is towards the door. */
  shelf: { x: 0.72, z: 1.1 },
} as const;

/** What stands on the table in both states, never moved by it: the bowl at the near end, and the book beyond it. */
export const ON_TABLE = { bowl: { x: -1.1, z: -0.9 }, book: { x: -0.72, z: -0.98 } } as const;
/** Bowls on the long table, one before each place. */
export const BOWLS = [ON_TABLE.bowl, { x: 0.05, z: -1.07 }, { x: 0.75, z: -1.07 }, { x: 1.45, z: -1.07 }, { x: 1.9, z: -0.95 }] as const;

/**
 * Where people sit, and which way they face: `y` is over the floor. A companion's seat is as high
 * as its movement's, 0.45 m, and it walks to `from` first, where there is room for it: beside a stool, and behind the bench.
 */
export const SEATS = {
  guest: { x: POOR.guest.out.x + 0.165, z: POOR.guest.out.z, y: 0.42, yaw: 90, from: { x: POOR.guest.out.x + 0.1, z: POOR.guest.out.z + 0.55 } },
  host: { x: POOR.host.x - 0.165, z: POOR.host.z, y: 0.42, yaw: 270, from: { x: POOR.host.x - 0.1, z: POOR.host.z + 0.55 } },
  bench: [0.05, 0.75, 1.45].map((x) => ({ x, z: POOR.bench.z + BENCH.deep / 2, y: BENCH.high, yaw: 0, from: { x, z: -2.39 } })),
  bed: { x: -2.2, z: POOR.bed.z + BED.deep / 2, y: BED.high, yaw: 0, from: { x: -2.2, z: -1.6 } },
} as const;
/** Where he lies asleep: a movement of his own, done from the middle of the bed's edge. */
export const IN_BED = { x: POOR.bed.x, z: POOR.bed.z + BED.deep / 2, y: BED.high, yaw: 0, from: { x: POOR.bed.x, z: -1.62 } } as const;
/** Where a grown man lies on the bed, his head by the hearth, and which way he is turned. */
export const LIES = { x: -1.5, z: POOR.bed.z, y: BED.high + 0.01, yaw: 90 } as const;

/** The ids of what the room is made of, for a level's outcomes and beats. */
export const POOR_IDS = { room: "room", shutter: "shutter", hearth: "hearth", bed: "bed", table: "table", bench: "bench", guest: "guest-stool", host: "host-stool", shelf: "shelf" } as const;

/** How many rows of slopes the bank before the gallery is walked on as. */
const BANK_ROWS = 4;
/** How far before the gallery the camera begins to turn in, in metres. */
const COMES_IN = 0.55;
/** What goes with the house's door as it opens: as long as it is shut, that shows from inside too, where the front wall is out of the way. */
const LOW_DOOR = "door-low";
/** What of the evening then falls in through it. */
const FALLS_IN = "light-at-the-door";
export const OPENED = { [LOW_DOOR]: { state: "open" }, [FALLS_IN]: { state: "in" } } as const;
/** The poor house's windows from the yard. */
const HOME_WINDOWS = "home-windows";

/** Everything in the poor house, for a house put at `at`, unturned. `names` are the keys of the names the player reads. */
export function poorRoomPlan({ id, at, room, outside, door, names }: { id: Id; at: Spot; room: Id; outside: Id; door: Id; names: Record<keyof typeof POOR_IDS | "light", string> }) {
  const placed = placeBuilding("heritage_farmhouse", { id, at, outside, snow: { lies: "thin", thawed: [{ x: POOR.hearth.x, z: -0.9, radius: 1.3 }], object: POOR_IDS.room, states: { new: { lies: "thick" } } }, rooms: { room: { id: room, name: names.room, view: "iso", distance: 0.68 } }, doors: { entrance: { id: door, name: door } } });
  const base = at.y ?? 0;
  const spot = (p: { x: number; z: number }, over = 0): Spot => ({ x: at.x + p.x, z: at.z + p.z, y: base + ROOM.floor + over });
  const put = (made: string, key: keyof typeof POOR_IDS, p: { x: number; z: number }, more: Partial<Placing> = {}, over = 0) => placeMade(made, { id: POOR_IDS[key], name: names[key], location: room, at: spot(p, over), ...more }).object;
  /** Drawn by the made room, and only stood on or walked into here. */
  const plain = (name: string, x: readonly [number, number], y: readonly [number, number], z: readonly [number, number]): ShapeDef => ({
    id: `${id}-${name}`,
    at: [at.x + (x[0] + x[1]) / 2, base + (y[0] + y[1]) / 2, at.z + (z[0] + z[1]) / 2],
    size: [x[1] - x[0], y[1] - y[0], z[1] - z[0]],
    undrawn: true,
    of: { building: id },
  });
  /** The same for the wall that goes away while she is in the room: nothing is there then to hide her. */
  const goes = (...as: Parameters<typeof plain>): ShapeDef => ({ ...plain(...as), hiddenFrom: [room] });
  const { left, right, front, back, floor } = ROOM;
  /** The trodden bank before the gallery, to walk up from the front and from both sides, where it is lower the further out one comes to it. */
  const slope = (name: string, { at: [x, y, z], size, slope: falls }: ReturnType<typeof ramp>): ShapeDef => ({ id: `${id}-${name}`, at: [at.x + x, base + y, at.z + z], size, ...(falls ? { slope: falls } : {}), undrawn: true, of: { building: id } });
  /** In rows from the gallery out: each goes down to the front, and to its two ends up to where that is as high. */
  const bank = Array.from({ length: BANK_ROWS }, (_, i) => {
    const [from, to] = [i, i + 1].map((n) => BANK.top + ((BANK.foot - BANK.top) * n) / BANK_ROWS) as [number, number];
    const [high, low] = [from, to].map((z) => BANK.high * ((BANK.foot - z) / (BANK.foot - BANK.top))) as [number, number];
    const run = (low / BANK.high) * BANK.side;
    const [left, right] = [BANK.from - BANK.side, BANK.to + BANK.side];
    return [
      slope(`bank-${i + 1}`, ramp("z", [left + run, right - run], { at: to, y: low }, { at: from, y: high })),
      ...(low > 0.01 ? [slope(`bank-left-${i + 1}`, ramp("x", [from, to], { at: left, y: 0 }, { at: left + run, y: low })), slope(`bank-right-${i + 1}`, ramp("x", [from, to], { at: right, y: 0 }, { at: right - run, y: low }))] : []),
    ];
  }).flat();
  /** The camera comes in from the trodden bank, a little before the gallery: on top of that she would be behind the corner of the wall until it goes. */
  const turns = placed.turns.map((t) => ({ ...t, area: { ...t.area, z: [t.area.z[0], t.area.z[1] + COMES_IN] as const }, begins: { ...t.begins, z: t.begins.z + COMES_IN } }));
  return {
    ...placed,
    turns,
    // The house's own lights are a bare room's.
    sources: [
      // The evening through the gaps and the shutter. As the table's, it comes from right before the open side, so that it falls on the side of whoever stands there that is seen. It goes as they close.
      { id: "gaps-light", at: { ...spot({ x: -0.9, z: 1.33 }), y: base + floor + 1.9 }, object: POOR_IDS.room, states: { old: 1, new: 0 }, colour: "#b8d0ff", strength: 20, reach: 10 },
      { id: "hearth-light", at: { ...spot({ x: POOR.hearth.x, z: POOR.hearth.z + 0.35 }), y: base + floor + 0.75 }, object: POOR_IDS.hearth, states: { cold: 0, stick: 0, poked: 0, caught: 0.35, lit: 1 }, colour: "#ff9a4a", strength: 14, reach: 8.5, rises: 3 },
      // The long room is warm to its far end. It comes from beyond the middle of the open side, so that it falls on the side of people that is seen, also of whoever stands right at the front.
      { id: "table-light", at: { ...spot({ x: 1.5, z: 1.33 }), y: base + floor + 1.9 }, object: POOR_IDS.room, states: { old: 0, new: 1 }, colour: "#ffb66e", strength: 20, reach: 12, rises: 5 },
      // Before the door. The snow's light lies on the gallery while the room is dark, so that from inside there is seen to be a way out, and most once the door is open. The fire's goes out there once the house is new. Both are outside, and light nothing in the room.
      { id: "home-door-snow", at: { x: at.x + DOOR.x, z: at.z + front + 0.9, y: base + 1.6 }, object: door, states: { shut: 0.8, open: 1 }, active: (ctx) => ctx.world.objects[POOR_IDS.room]?.state !== "new", colour: "#9db8ee", strength: 3.4, reach: 4 },
      { id: "home-door-fire", at: { x: at.x + DOOR.x + 0.3, z: at.z + front + 0.9, y: base + 1.6 }, object: door, states: { shut: 0, open: 1 }, active: (ctx) => ctx.world.objects[POOR_IDS.room]?.state === "new", colour: "#ff9d4d", strength: 3, reach: 5 },
      { id: "home-light", at: { x: at.x + (YARD_WINDOWS[0]!.x + YARD_WINDOWS[1]!.x) / 2, z: at.z + YARD_WINDOWS[0]!.z + 1.3, y: base + 1.3 }, object: HOME_WINDOWS, states: { dark: 0, lit: 1 }, colour: "#ff9d4d", strength: 3.5, reach: 5 },
    ] as LightSourceDef[],
    shapes: [
      ...without(placed.shapes, ...LEFT_OUT),
      plain("floor", [left, right], [house.plinths[0]!.max[1], floor], [back, front]),
      plain("left-wall", [left - 0.12, left + 0.12], [0.4, TOP], [house.walls[2]!.from, house.walls[2]!.to]),
      goes("front-left", [left, -3.6], [floor, TOP], [front - 0.05, front + 0.05]),
      goes("front-right", [-0.8, right], [floor, TOP], [front - 0.05, front + 0.05]),
      ...bank,
      // Nobody steps from it onto the stones under the wall.
      goes("over-the-stones", [-1, right], [floor, 1], [house.walls[1]!.at, house.plinths[0]!.max[2]]),
    ],
    objects: [
      ...placed.objects,
      put("poor-room", "room", { x: 0, z: 0 }),
      // Nothing to walk into, since the wall behind it is: its corner would stand in the way of whoever leans there.
      put("loose-shutter", "shutter", POOR.shutter, { yaw: 90, glowsWith: "hearth-light", solidIn: [] }, SILL),
      put("open-hearth", "hearth", POOR.hearth, { state: "stick" }),
      put("bed-low", "bed", POOR.bed),
      put("long-table", "table", POOR.table),
      put("long-bench", "bench", POOR.bench, { state: "below" }),
      put("plain-stool", "guest", POOR.guest.in, { state: "there" }),
      put("plain-stool", "host", POOR.host, { state: "below" }),
      put("low-shelf", "shelf", POOR.shelf, { state: "below" }),
      // The way in and out, seen from both sides.
      ...([["farmhouse-doorway", "doorway", undefined, floor], ["farmhouse-door-fire", "doorway-fire", "home-door-fire", 0], ["trodden-bank", "trodden", undefined, 0]] as const).map(
        ([made, key, glowsWith, y]) => placeMade(made, { id: `${id}-${key}`, name: names.room, location: outside, at: { x: at.x, z: at.z, y: base + y }, solidIn: [], ...(glowsWith ? { glowsWith } : {}) }).object,
      ),
      placeMade("farmhouse-door-snowlight", { id: FALLS_IN, name: names.room, location: outside, at: { x: at.x, z: at.z, y: base + floor }, state: "shut-out", solidIn: [], glowsWith: "home-door-snow" }).object,
      { ...placeMade("farmhouse-door-low", { id: LOW_DOOR, name: names.room, location: room, at: { x: at.x, z: at.z, y: base + floor }, state: "shut", solidIn: [] }).object, hiddenFrom: [outside] },
      // From the yard, once the house is new, the fire shows in its windows too.
      { ...placeMade("farmhouse-panes", { id: HOME_WINDOWS, name: names.light, location: outside, at: { x: at.x, z: at.z, y: base + HOME_PANES }, solidIn: [] }).object, hiddenFrom: [room] },
      ...YARD_WINDOWS.map((w, i) => ({ ...placeMade("window-light", { id: `home-light-${i + 1}`, name: names.light, location: outside, at: { x: at.x + w.x, z: at.z + w.z, y: base + 0.03 }, glowsWith: "home-light", solidIn: [] }).object, hiddenFrom: [room] })),
    ],
  };
}

const inState = (state: Record<string, string>): NonNullable<BeatDef["objects"]> => Object.fromEntries(Object.entries(state).map(([k, s]) => [k, { state: s }]));
const LONG_ROOM = { [POOR_IDS.table]: "long", [POOR_IDS.bench]: "there", [POOR_IDS.host]: "there", [POOR_IDS.shelf]: "there" };
/** What the mending leaves, for the outcome that stages it. */
export const MENDED = inState({ [POOR_IDS.room]: "new", ...LONG_ROOM, [HOME_WINDOWS]: "lit" });
/** The mending, as the beats of a staged moment. The room mends, and once the partition has gone the table runs out over the last of the new boards. */
export const MENDING: readonly BeatDef[] = [
  { seconds: 4.6, objects: inState({ [POOR_IDS.room]: "new", [POOR_IDS.table]: "short", [POOR_IDS.bench]: "below", [POOR_IDS.host]: "below", [POOR_IDS.shelf]: "below" }) },
  { seconds: 2.8, objects: MENDED },
];

// ---- The rich brother's house.

/** What the level leaves out: what no one sees by night, all that shines by itself, and whatever could show the holy corner, whose room stays dark and shut. */
const RICH_LEFT_OUT = ["holy-corner", "east-corner", "hall-lantern", "things-west", "things-east", "oven-west", "oven-east", "loom", "ceiling-west", "ceiling-east"] as const;

/** Places before and in the house, in its own frame, its front wall at z 3. */
export const RICH = {
  floor: 0.47,
  door: { x: 0, z: 3 },
  /** Where a man stands in the open doorway so that he shows from above, and where he tips out coals inside. */
  man: { x: -0.12, z: 2.72 },
  coals: { x: -0.4, z: 1.9 },
  block: { x: 0, z: 6.6 },
  windows: LIT.front,
} as const;

/** The ids of what the house has, for a level's outcomes and beats: each `state` of the door is given to its light too (`doorStands`). */
export const RICH_IDS = { door: "rich-door", windows: "windows", porchLight: "door-light", snowLight: "door-light-snow", fire: "oven-light", fires: ["oven-light", "oven-light-2"], gable: "gable-light" } as const;

type DoorState = "shut" | "shaken" | "shaken-again" | "latch-up" | "held" | "slammed" | "open";
/** The door in one of its states by itself, and the light that falls out of it. */
export const doorIs = (state: DoorState): NonNullable<BeatDef["objects"]> => inState({ [RICH_IDS.door]: state });
export const doorLightIs = (light: "open" | "shut"): NonNullable<BeatDef["objects"]> => inState({ [RICH_IDS.porchLight]: light, [RICH_IDS.snowLight]: light });
/** Both together. */
export const doorStands = (state: DoorState): NonNullable<BeatDef["objects"]> => ({ ...doorIs(state), ...doorLightIs(state === "open" || state === "held" ? "open" : "shut") });
type WindowState = "lit" | "one-out" | "two-out" | "dark" | "one-back" | "two-back";
/** The lit windows, and with each the light that comes out of it: they go out one after the other, from the porch on and round to the gable, and come back in the same order. */
export const windowsAre = (state: WindowState): NonNullable<BeatDef["objects"]> => inState({ [RICH_IDS.windows]: state });
export const GO_OUT = ["one-out", "two-out", "dark"] as const satisfies readonly WindowState[];
export const COME_BACK = ["one-back", "two-back", "lit"] as const satisfies readonly WindowState[];

/**
 * Everything of the rich house, for a house put at `at`, unturned, in the location `outside`. `snow` is how high the snow lies before it, and `eastOf`
 * another location that begins at an x before its front. Without its `porch`'s roof and posts, whoever stands
 * in the open doorway shows from above down from the chest at the least; with them, a post and the eave hide most of him.
 */
export function richHousePlan({ id, at, outside, hall, snow = 0, porch = true, eastOf, names }: { id: Id; at: Spot; outside: Id; hall: Id; snow?: number; porch?: boolean; eastOf?: { x: number; location: Id }; names: { door: string; light: string; hall: string } }) {
  const placed = placeBuilding("house_two_rooms", { id, at, outside });
  const base = at.y ?? 0;
  const spot = (x: number, z: number, y: number): Spot => ({ x: at.x + x, z: at.z + z, y: base + y });
  const put = (made: string, key: string, name: string, where: Spot, more: Partial<Placing> = {}) => placeMade(made, { id: key, name, location: eastOf && where.x > eastOf.x ? eastOf.location : outside, at: where, ...more }).object;
  /** Light blocks nobody. */
  const LIGHT = { glowsWith: RICH_IDS.fire, solidIn: [] } as const;
  const { floor, door } = RICH;
  const lies = snow + 0.03;
  const locations: LocationDef[] = [
    // The hall is a place of its own only so that neither the evening nor the light on the snow gets into it.
    { id: hall, name: names.hall, kind: "interior", view: "iso", area: { x: [at.x - 2.76, at.x + 2.76], z: [at.z - 2.86, at.z + 2.86] }, ceiling: base + 2.92 },
  ];
  return {
    ...placed,
    locations,
    shapes: [
      ...without(placed.shapes, ...RICH_LEFT_OUT, ...(porch ? [] : ["porch-roof"])),
      // Its back door is shut: through the front one no snow is to be seen behind the hall.
      { id: `${id}-back-door`, at: [at.x + door.x, base + floor + 1, at.z - door.z], size: [1.1, 2, 0.06], colour: "#3a2c20", hiddenFrom: [hall], of: { building: id } },
    ] as ShapeDef[],
    sources: [
      // The oven's fire, as it falls through the two windows in front and the one in the gable. All light from the house goes with them.
      ...LIT.front.map((x, i) => ({ id: RICH_IDS.fires[i]!, at: spot(x, 4.6, 1.5), object: RICH_IDS.windows, states: shines(i), colour: "#ff9d4d", strength: 1.8, reach: 4.6 })),
      ...LIT.gable.map(({ x, z }) => ({ id: RICH_IDS.gable, at: spot(x + 1.6, z, 1.5), object: RICH_IDS.windows, states: shines(LIT.front.length), colour: "#ff9d4d", strength: 1.8, reach: 4.6 })),
      { id: "door-fire", at: spot(0.15, 3.4, 1.75), object: RICH_IDS.porchLight, states: { shut: 0, open: 1 }, active: (ctx) => ctx.world.objects[RICH_IDS.windows]?.state !== "dark", colour: "#ff9d4d", strength: 3, reach: 4.5 },
      // Black, so it lights nothing: with no light of its own at all a room is given one, and this hall is to be dark once the fire is out.
      { id: "hall-dark", at: spot(0, 0, 1.5), colour: "#000000", strength: 4, reach: 0.5 },
      // From the side of the open door, so that it falls on the face of whoever opens it too.
      { id: "hall-fire", at: spot(0.8, 2.8, 1.75), object: RICH_IDS.windows, states: { lit: 1, dark: 0 }, colour: "#ff9444", strength: 6, reach: 4 },
    ] as LightSourceDef[],
    objects: [
      put("latch-door", RICH_IDS.door, names.door, spot(door.x, door.z, floor)),
      put("rich-windows", RICH_IDS.windows, names.light, spot(0, 0, PANES), { solidIn: [] }),
      ...LIT.front.map((x, i) => put("window-light", `window-light-${i + 1}`, names.light, spot(x, door.z, lies), { ...LIGHT, glowsWith: RICH_IDS.fires[i]! })),
      ...LIT.gable.map(({ x, z }, i) => put("window-light", `gable-light-${i + 1}`, names.light, spot(x, z, lies), { ...LIGHT, yaw: 90, glowsWith: RICH_IDS.gable })),
      put("door-light", RICH_IDS.porchLight, names.light, spot(door.x, door.z, floor), LIGHT),
      put("door-light-snow", RICH_IDS.snowLight, names.light, spot(door.x, door.z, lies), LIGHT),
      put("floor-light", "hall-floor-light", names.light, spot(2.7, 0.78, floor + 0.004), { ...LIGHT, yaw: 270 }),
    ],
  };
}
