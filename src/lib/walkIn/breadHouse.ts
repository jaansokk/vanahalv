// The house of white bread, to walk into: a loaf nine metres long, with a room and a chamber behind a
// low door. The loaf is drawn by the made house of white bread (../made/things/breadhouse.ts), in the
// parts a level hides, and its front door, its low door and its two bites are made things of their own
// (`bread-house-door`, `bread-house-low-door`, `bread-house-high-bite`, `bread-house-low-bite`), which a
// level places by the measures here.
//
// It is cut for one view: seen from above with its entrance turned to +x, yaw 90 in a level. There its
// front and the end by the room face the camera and go while somebody is inside, all but a foot, and the
// part over the chamber stays closed until somebody is in that. So most parts say themselves which
// rooms they are hidden from. Turned another way it can be walked into, but its rooms are harder to see.
//
// The frame is the loaf's: x runs along it, with the room at -x and the chamber at +x, and the entrance
// is at +z.

import { BufferAttribute, type BufferGeometry } from "three";
import type { Point } from "../buildings";
import { faced } from "../made/kit";
import { MEASURES, OPENINGS, partedLoaf, REFERENCES, type LoafPart } from "../made/things/breadhouse";
import type { BuildingPart, PartBox, WalkIn } from "./building";
import type { Drawing } from "./coverings";
import type { SurfaceName } from "./surfaces";

const { door, low, window } = OPENINGS;
const { inside, stub } = MEASURES;
/** How high the walls stand, and how high the loaf is. */
const [WALLS, TOP] = [2.42, 3.9];
/** The outer faces of its walls, about, and where its round corners begin. */
const OUT = { x: 4.58, z: 3.06 } as const;
const CORNER = { x: 3.9, z: 2.45 } as const;

/** What the loaf calls its surfaces here: its hearth is of the buildings' own stone. */
const nameOf = (surface: string): SurfaceName => (surface === "cutStone" ? "granite" : (surface as SurfaceName));

/** A piece with its grain's tone as its tint: its grain itself is where it lies in the building. */
function tinted(g: BufferGeometry): BufferGeometry {
  const out = faced(g.clone());
  const grain = out.getAttribute("grain");
  const colour = new Float32Array(grain.count * 3);
  for (let i = 0; i < grain.count; i++) colour.fill(grain.getW(i), i * 3, i * 3 + 3);
  out.deleteAttribute("grain");
  return out.setAttribute("color", new BufferAttribute(colour, 3));
}
const drawn = (part?: LoafPart) => (): Drawing[] => partedLoaf().filter((d) => d.part === part).map((d) => ({ surface: nameOf(d.surface), geometry: tinted(d.geometry) }));

const box = (x: readonly [number, number], y: readonly [number, number], z: readonly [number, number]): PartBox => {
  const middle = [x, y, z].map(([a, b]) => (a + b) / 2) as unknown as Point;
  return { at: middle, size: [x[1] - x[0], y[1] - y[0], z[1] - z[0]] };
};
const [DOOR, LOW] = [[door.x - door.half, door.x + door.half], [-low.x - low.half, -low.x + low.half]] as const;
const FRONT = [inside.b, OUT.z] as const;
/** The two pieces of a round corner, on the side `x` and the side `z` of the middle. */
const round = (x: 1 | -1, y: readonly [number, number], z: 1 | -1): PartBox => box(x < 0 ? [-4.35, -inside.a] : [inside.a, 4.35], y, z < 0 ? [-2.82, -CORNER.z] : [CORNER.z, 2.82]);
/** The front between two places along it, and the end by the room. */
const front = (y: readonly [number, number], from: number, to: number) => box([from, to], y, FRONT);
const end = (y: readonly [number, number]) => box([-OUT.x, -inside.a], y, [-CORNER.z, CORNER.z]);
const parting = (y: readonly [number, number], z: readonly [number, number]) => box([inside.wall[0], inside.wall[1]], y, z);
const FOOT = [0, stub] as const;
const OVER = [stub, WALLS] as const;

const parts: readonly BuildingPart[] = [
  {
    // The back, the far end, the floor, and the foot of every wall that goes.
    name: "standing",
    draw: drawn(),
    boxes: [
      box([-CORNER.x, CORNER.x], [0, WALLS], [-OUT.z, -inside.b]),
      box([inside.a, OUT.x], [0, WALLS], [-CORNER.z, CORNER.z]),
      round(-1, [0, WALLS], -1),
      round(1, [0, WALLS], -1),
      front(FOOT, -CORNER.x, DOOR[0]),
      front(FOOT, DOOR[1], CORNER.x),
      end(FOOT),
      round(-1, FOOT, 1),
      round(1, FOOT, 1),
      parting(FOOT, [-inside.b, LOW[0]]),
      parting(FOOT, [LOW[1], inside.b]),
    ],
    hiddenFrom: [],
  },
  {
    // The front before the room, with the lit window. It goes with the shell, or by itself where the house is turned another way.
    name: "room-front",
    draw: drawn("room-front"),
    boxes: [front(OVER, -CORNER.x, DOOR[0]), front(OVER, DOOR[1], inside.wall[0]), front([door.high, WALLS], DOOR[0], DOOR[1])],
  },
  {
    // The end by the room and the roof over it, with the chimney over the hearth.
    name: "room-shell",
    draw: drawn("room-shell"),
    boxes: [
      end(OVER),
      round(-1, OVER, 1),
      box([-OUT.x, inside.wall[0]], [WALLS, 3.2], [-2.8, 2.8]),
      box([-3.9, inside.wall[0]], [3.2, TOP], [-1.9, 1.9]),
    ],
    hiddenFrom: ["room", "chamber"],
  },
  {
    // The same before and over the chamber.
    name: "chamber-shell",
    draw: drawn("chamber-shell"),
    boxes: [front(OVER, inside.wall[0], CORNER.x), round(1, OVER, 1), box([inside.wall[0], OUT.x], [WALLS, 3.2], [-2.8, 2.8]), box([inside.wall[0], 3.9], [3.2, TOP], [-1.9, 1.9])],
    hiddenFrom: ["chamber"],
  },
  {
    name: "partition",
    draw: drawn("partition"),
    boxes: [parting(OVER, [-inside.b, LOW[0]]), parting(OVER, [LOW[1], inside.b]), parting([low.high, WALLS], LOW)],
    hiddenFrom: ["chamber"],
  },
];

export const breadHouse: WalkIn = {
  id: "bread_house",
  about: {
    name: "House of white bread",
    follows: "A loaf of white bread, large enough to live in, and no building. Its loaf is the made house of white bread's, and all its roof is crust, whatever covering a level picks.",
    settings: ["yard", "road", "forest", "field"],
    references: REFERENCES.map(({ title, maker, year, collection, url, licence, took }) => ({ title: `${title} (${year}), ${collection}`, creator: maker, url, licence, took })),
    changed: ["The crumb in the cuts is paler than in the photographs, where it has browned.", "The wall between its two rooms is a slice right through the loaf."],
    guessed: ["That a loaf is a house at all: its size, its rooms, its doors, window and chimney."],
  },
  coverings: ["plank"],
  // Its entrance faces +z already.
  front: 0,
  // It has no logs: this is how thick its walls are.
  log: { diameter: OUT.z - inside.b, rise: 0.4, overhang: 0 },
  parts,
  rooms: [
    { name: "room", area: { x: [-inside.a - 0.2, inside.wall[0] + 0.1], z: [-inside.b - 0.2, 2.8] }, floor: 0, ceiling: 2.4 },
    { name: "chamber", area: { x: [inside.wall[0] + 0.1, inside.a + 0.2], z: [-inside.b - 0.2, inside.b + 0.2] }, floor: 0, ceiling: 2.4 },
  ],
  doorways: [
    { name: "entrance", panel: { axis: "x", at: 2.79, from: DOOR[0], to: DOOR[1], bottom: 0, top: door.high, facing: 1 }, into: "room", door: { colour: "#a5733a" } },
    { name: "low", panel: { axis: "z", at: (inside.wall[0] + inside.wall[1]) / 2, from: LOW[0], to: LOW[1], bottom: 0, top: low.high, facing: -1 }, into: "chamber", from: "room", door: { colour: "#a5733a" } },
  ],
  lights: [
    { name: "window", room: "room", at: [window.x, 1.4, 2.2], colour: "#cfd8e2", strength: 7, reach: 6, window: true },
    { name: "lamp", room: "room", at: [-1.6, 2, 0.6], colour: "#ffc88c", strength: 12, reach: 8 },
    { name: "shine", room: "chamber", at: [2.6, 1.4, 0], colour: "#ffcf5a", strength: 9, reach: 5 },
  ],
};
