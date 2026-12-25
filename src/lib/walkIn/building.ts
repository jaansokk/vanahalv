// What a building has to say of itself for a level to put
// it down and have Elli walk in: its parts, its rooms, its doorways and what lights it. A building
// file gives one `WalkIn`. ../level/building.ts turns it into the shapes, locations, sills and light
// sources a level is made of, and ../../world/LevelBuildings.tsx draws its parts. Pure, so it can be
// tested. See ../level/README.md, Buildings in levels.
//
// Everything is in the building's own frame, as in ../buildings.ts: x along its length, z across it,
// y up, in metres, with the ground at y = 0.

import type { Setting } from "../backdrops";
import { roofHeightAt, solids, wallTop, type Box, type Building, type LogStyle, type Panel, type Point, type Roof, type Wall } from "../buildings";
import type { HeritageSource } from "../heritage";
import type { Area, Downhill, Slope } from "../level/contract";
import type { Covering, Drawing } from "./coverings";
import type { DoorLook } from "./door";
import type { SmokeOutlet } from "./smoke";

/**
 * Some of a building's description, in the words of ../buildings.ts. Take the pieces from the
 * building itself (`b.walls[0]!`), so a wall is written once and drawn, solid and hidden from the
 * same numbers.
 */
export type Pieces = Partial<Pick<Building, "walls" | "doors" | "windows" | "plinths" | "stones" | "floors" | "boards" | "roof">>;

/** A box in the building's frame, centred at `at`. With `slope`, tilted about its centre so its top falls one way, as a ramp. */
export interface PartBox {
  at: Point;
  size: Point;
  slope?: Slope;
}

/**
 * One part: what a level can leave out or swap, and what is hidden as a whole while Elli is inside.
 * So give each outer wall a part of its own, with its windows, and the roof one too. Beyond that, cut
 * a building as it comes: an oven, a loft, a row of bins, a mill's sails.
 */
export interface BuildingPart {
  /** What it is, in lowercase words with hyphens, such as `wall-back`. Unique within the building. */
  name: string;
  /** What it is made of, in the building's words. */
  pieces?: Pieces;
  /**
   * Or anything else, drawn by the building itself (./shapes.ts has the shapes, ./surfaces.ts the
   * surfaces). Give its `boxes` too, or nothing of it blocks. `covering` is what the roof has where
   * it stands, for a lean-to or a gate that takes the same, or a verge board only some have.
   */
  draw?: (covering: Covering) => Drawing[];
  /**
   * The boxes that stand for it: what Elli can't walk through, what she stands on, what a reach and
   * a watcher's sight stop at, and what counts as hiding her. Worked out from the pieces by default,
   * with a gap at each doorway. Give them where that isn't right, as a `ramp` over a step, or the
   * sides and the vault of an oven she walks into.
   */
  boxes?: readonly PartBox[];
  /** False for what blocks nothing, as a cloth. A roof made of pieces blocks nothing by default. */
  solid?: boolean;
  /**
   * Which rooms it is hidden from, by name, while Elli is in them: worked out by default from where
   * it stands, as `hidesFrom` says. An empty list for a part that always shows.
   */
  hiddenFrom?: readonly string[];
  /** Smoke that rises from it all the while, as from the chimney over a lit forge. It goes with the part when that fades, and when a level leaves the part out. */
  smoke?: SmokeOutlet;
  /** Says it is a stand-in, and for what. The validator reports it as temporary in every level that uses it. */
  temporary?: string;
}

/**
 * A room: a rectangle of ground Elli can be on, from its floor to its ceiling. It becomes a location
 * of the level, if the level uses it. An L-shaped room is two. A room over another, as a loft or a
 * mill's upper floor, can be described, but a level can use only one of the two for now, since it
 * tells locations apart by the ground they cover.
 */
export interface BuildingRoom {
  name: string;
  /** Its ground, out to the middle of its walls. */
  area: Area;
  /** The heights of its floor and its ceiling. Open to the roof, take the tops of its walls. */
  floor: number;
  ceiling: number;
}

/**
 * A doorway Elli walks through, in any wall, from outside or from another room. Elli walks up
 * a sill of 0.15 m or less: where the building has a higher step, on the way or in the doorway, give
 * that part a `ramp`.
 */
export interface BuildingDoorway {
  name: string;
  /** Where its door hangs, as in the building's `doors`: the wall's axis and line, its sides, sill and lintel. It faces out of the room it leads into. */
  panel: Panel;
  into: string;
  /** The room on its other side. Outside, by default. */
  from?: string;
  /**
   * The covered ground before it, as a porch or a gallery under the roof, where the camera couldn't
   * see her. The camera turns from its outer edge rather than from the door, and the roof and the
   * walls begin to fade there, once the door is open.
   */
  porch?: Area;
  /** How its door looks where a level hangs one: boards on two battens by default. */
  door?: DoorLook;
  /** An opening that never had a door, as an open shelter's front. */
  open?: true;
}

/** What lights a room, as a window, an open doorway or a hearth: at most four to a room (../level/README.md, A room's light). */
export interface BuildingLight {
  name: string;
  room: string;
  at: Point;
  colour: string;
  strength: number;
  reach: number;
  /** Follows the time of day, as a window or a doorway does. */
  window?: boolean;
  /** The doorway it comes in by, by name: none while its door is shut. */
  doorway?: string;
}

/** A source a building's shape follows, and what was taken from it. */
export interface BuildingSource extends HeritageSource {
  took: string;
}

/**
 * What a building is and what it follows: what the asset gallery says of it, and its entry in
 * assets/heritage/CREDITS.md, which is written from this (./credits.ts).
 */
export interface BuildingAbout {
  name: string;
  /** What it was built after: which building, where it stood and when it was built or recorded. */
  follows: string;
  settings: readonly Setting[];
  references: readonly BuildingSource[];
  /** What differs from the sources on purpose, a sentence each: what was simplified, left out or enlarged for play, and by how much. */
  changed: readonly string[];
  /** What no source shows, a sentence each: a side, a roof, a size. */
  guessed: readonly string[];
  /** What was copied from another building here, since its own sources show nothing distinct. */
  shared?: readonly string[];
  /** What of it wouldn't suit a level set around 1900 or 1875, if anything. */
  tooNew?: string;
}

/** A building to walk into. Only `parts` is needed to put it in a level: one with no rooms is an exterior. */
export interface WalkIn {
  /** Its name in the catalogue, in lowercase words with underscores. */
  id: string;
  about?: BuildingAbout;
  /**
   * The roof coverings that suit it, its usual one first. A level picks one for each location. A
   * building without them keeps the heritage buildings' own thatch.
   */
  coverings?: readonly [Covering, ...Covering[]];
  /** The rotation about y that turns its entrance to face +z, in radians, as in ../buildings.ts. */
  front: number;
  log: LogStyle;
  /** Its roof, which log gables are cut to. A part draws it. */
  roof?: Roof;
  parts: readonly BuildingPart[];
  rooms: readonly BuildingRoom[];
  doorways: readonly BuildingDoorway[];
  lights: readonly BuildingLight[];
}

/** The pieces a part has none of. */
export const NO_PIECES = { walls: [], doors: [], windows: [], plinths: [], stones: [], floors: [], boards: [] } satisfies Pieces;

const centred = (b: Box): PartBox => ({
  at: [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2],
  size: [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]],
});

const inWall = (w: Wall, p: Panel) => p.axis === w.axis && Math.abs(p.at - w.at) < 0.01 && p.from >= w.from && p.to <= w.to;

/** How many boxes stand for a roof, one on another. */
const LAYERS = 4;

/** A roof as boxes one on another, each as wide as the roof halfway up it: what hides Elli, seen from outside. */
export function roofBoxes(r: Roof): PartBox[] {
  const rise = (r.ridge - r.eave) / LAYERS;
  return Array.from({ length: LAYERS }, (_, i) => {
    const y = r.eave + (i + 0.5) * rise;
    // How far in from each eave the underside comes down to that height.
    const across = r.depth / 2 - ((i + 0.5) / LAYERS) * (r.depth / 2);
    // The same along it, at each end, which need not be alike.
    const reach = (way: 1 | -1) => {
      let along = r.length / 2;
      while (along > 0.05 && (roofHeightAt(r, r.cx + way * along, r.cz) ?? 0) < y) along -= 0.05;
      return along;
    };
    const [low, high] = [reach(-1), reach(1)];
    return { at: [r.cx + (high - low) / 2, y, r.cz], size: [low + high, rise, 2 * across] };
  });
}

/** The boxes that stand for a part: its own, or its pieces', each wall with a gap at each doorway in it. */
export function partBoxes(b: WalkIn, part: BuildingPart): PartBox[] {
  if (part.boxes) return [...part.boxes];
  const p = { ...NO_PIECES, ...part.pieces };
  const boxes: Box[] = [];
  const walls = p.walls.map((w) => {
    const panels = b.doorways.map((d) => d.panel).filter((d) => inWall(w, d));
    const r = b.log.diameter / 2;
    const top = wallTop(w, b.log);
    for (const d of panels) {
      // Over the doorway, and under it where it has a high sill.
      for (const [y0, y1] of [
        [d.top, top],
        [w.base, d.bottom],
      ] as const) {
        if (y1 - y0 < 0.01) continue;
        boxes.push(w.axis === "x" ? { min: [d.from, y0, w.at - r], max: [d.to, y1, w.at + r] } : { min: [w.at - r, y0, d.from], max: [w.at + r, y1, d.to] });
      }
    }
    // `solids` leaves a gap where an opening runs a wall's full height.
    return { ...w, openings: [...(w.openings ?? []), ...panels.map((d) => ({ from: d.from, to: d.to, bottom: -Infinity, top: Infinity }))] };
  });
  boxes.push(...solids({ ...p, log: b.log, walls }));
  for (const d of p.doors) boxes.push(d.axis === "x" ? { min: [d.from, d.bottom, d.at - 0.04], max: [d.to, d.top, d.at + 0.04] } : { min: [d.at - 0.04, d.bottom, d.from], max: [d.at + 0.04, d.top, d.to] });
  return [...boxes.map(centred), ...(p.roof ? roofBoxes(p.roof) : [])];
}

/** Whether a part blocks: unless it says otherwise, all but a roof made of pieces. */
export const partSolid = (part: BuildingPart): boolean => part.solid ?? !(part.pieces?.roof && !part.boxes);

/**
 * A ramp from the ground at `foot` up to a floor at `top`, each a height at a place along the axis it
 * climbs, `across` wide on the other: the box for a step or a raised sill, since Elli walks up a
 * slope of 40° or less but has to hop onto a step higher than 0.15 m.
 */
export function ramp(axis: "x" | "z", across: readonly [number, number], foot: { at: number; y: number }, top: { at: number; y: number }): PartBox {
  const run = top.at - foot.at;
  const rise = top.y - foot.y;
  const angle = Math.atan2(rise, Math.abs(run));
  const thick = 0.1;
  // Its top runs from foot to top, so its centre lies half its thickness under the middle of that.
  const way = Math.sign(run);
  const along = (foot.at + top.at) / 2 + (way * Math.sin(angle) * thick) / 2;
  const y = (foot.y + top.y) / 2 - (Math.cos(angle) * thick) / 2;
  const long = Math.hypot(run, rise);
  const mid = (across[0] + across[1]) / 2;
  const wide = across[1] - across[0];
  const down = `${way > 0 ? "-" : "+"}${axis}` as Downhill;
  return {
    at: axis === "x" ? [along, y, mid] : [mid, y, along],
    size: axis === "x" ? [long, thick, wide] : [wide, thick, long],
    slope: { down, degrees: (angle * 180) / Math.PI },
  };
}
