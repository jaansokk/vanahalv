// TEMPORARY. The heritage farmhouse cut into parts, with the least inside needed to try walking in:
// one bare room behind its door, with a stand-in floor, partition and bench. It is no farmhouse room
// and follows no source. The house's own file will replace it. The outside is ../buildings.ts's,
// unchanged. Pending Kaisa Langer's review, like every heritage asset: never for villains.

import { BUILDINGS, wallTop, type Wall } from "../buildings";
import { ramp, type Pieces, type WalkIn } from "./building";

const b = BUILDINGS.heritage_farmhouse;
const [back, front, west, east, entrance, galleryWest, galleryEast] = b.walls as [Wall, Wall, Wall, Wall, Wall, Wall, Wall];
const STAND_IN = "a bare stand-in for the farmhouse's inside, which no source has shaped yet";

const gallery = b.floors[0]!;
/** The room's floor, level with the gallery's, so nothing trips Elli in the doorway. */
const floor = gallery.max[1];
const top = wallTop(back, b.log);
const line = entrance.at;

export const farmhouse: WalkIn = {
  id: b.id,
  front: b.front,
  log: b.log,
  roof: b.roof,
  parts: [
    { name: "base", pieces: { plinths: b.plinths, floors: b.floors } },
    // The boulder she steps up by, as a ramp: she walks up a slope, but would have to hop onto a step.
    { name: "step", pieces: { stones: b.stones }, boxes: [ramp("z", [b.stones[0]!.at[0] - 0.38, b.stones[0]!.at[0] + 0.38], { at: gallery.max[2] + 0.7, y: 0 }, { at: gallery.max[2], y: floor })] },
    { name: "wall-back", pieces: { walls: [back] } },
    { name: "wall-front", pieces: { walls: [front], windows: b.windows.slice(0, 2) } },
    { name: "wall-west", pieces: { walls: [west] } },
    { name: "wall-east", pieces: { walls: [east], windows: b.windows.slice(2) } },
    { name: "wall-door", pieces: { walls: [entrance] } },
    { name: "gallery-west", pieces: { walls: [galleryWest] } },
    { name: "gallery-east", pieces: { walls: [galleryEast] } },
    { name: "parapet", pieces: { boards: b.boards.slice(0, 1) } },
    { name: "post", pieces: { boards: b.boards.slice(1) } },
    { name: "roof", pieces: { roof: b.roof } },
    { name: "stand-in-floor", pieces: { floors: [{ min: [west.at, b.plinths[0]!.max[1], back.at], max: [east.at, floor, line] }] }, temporary: STAND_IN },
    // The end walls start half a course higher than the long ones, which leaves a gap over the plinth that shows light from inside.
    ...[west, east].map((w, i) => ({
      name: `stand-in-sill-${i === 0 ? "west" : "east"}`,
      pieces: { boards: [{ min: [w.at - 0.08, w.base, w.from], max: [w.at + 0.08, w.base + b.log.rise / 2 + 0.03, w.to] }] } satisfies Pieces,
      temporary: STAND_IN,
    })),
    {
      name: "stand-in-partition",
      pieces: {
        boards: [
          { min: [west.at, floor, line - 0.05], max: [galleryWest.at, top, line + 0.05] },
          { min: [galleryEast.at, floor, line - 0.05], max: [east.at, top, line + 0.05] },
        ],
      },
      temporary: STAND_IN,
    },
    { name: "stand-in-bench", pieces: { boards: [{ min: [0.6, floor, back.at + 0.2], max: [3, floor + 0.35, back.at + 0.65] }] }, temporary: STAND_IN },
  ],
  rooms: [{ name: "room", area: { x: [west.at, east.at], z: [back.at, line] }, floor, ceiling: top }],
  doorways: [{ name: "entrance", panel: { ...b.doors[0]!, bottom: floor }, into: "room", porch: { x: [galleryWest.at, galleryEast.at], z: [line, gallery.max[2]] } }],
  lights: [
    { name: "window-east", room: "room", at: [east.at - 0.6, 1.6, 0], colour: "#dfe6ee", strength: 4, reach: 6, window: true },
    { name: "doorway", room: "room", at: [(b.doors[0]!.from + b.doors[0]!.to) / 2, floor + 1.2, line - 0.6], colour: "#dfe6ee", strength: 3, reach: 5, window: true, doorway: "entrance" },
  ],
};
