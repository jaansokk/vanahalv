// What a level's country looks like, written in the level module beside its shapes. All of it is only
// drawn: the plain boxes stay what Elli walks on, nothing here is solid, and nothing here is saved.
// Data only. See ../README.md, Landscape.

import type { TimeOfDay } from "../../timeOfDay";
import type { Area, Id, Spot } from "../contract";

/**
 * What land can be made of. `peat` is the bare ground by a forest lake: brown sand with black soil
 * showing through it and dropped needles on it, darkest by the water, and with no shine to it. `snow`
 * lies soft, uneven and unbroken, and nothing grows through it but what is planted there.
 */
export const LAND_KINDS = ["meadow", "forest", "road", "mud", "stream-bed", "sand", "cinders", "moss", "peat", "snow"] as const;
export type LandKind = (typeof LAND_KINDS)[number];

/** What can stand or lie on it. The last six are for a land under snow: `birch-snow` and `bush-snow` are bare and white with frost, and `dry-stalks` are what a meadow leaves standing through it. */
export const PLANT_IDS = ["spruce", "pine", "birch", "alder", "bush", "tall-grass", "reeds", "stone", "fallen-wood", "low-shrub", "moss-cushion", "fern", "sedge", "lily-pads", "spruce-snow", "pine-snow", "birch-snow", "bush-snow", "stone-snow", "dry-stalks"] as const;
export type PlantId = (typeof PLANT_IDS)[number];

/** A stretch of ground: a rectangle, a round, or a strip along a line, whose corners are rounded off. */
export type Region = Area | { at: Spot; radius: number } | { line: readonly Spot[]; width: number };

/** Shapes of the level's that are land. Their boxes and slopes aren't drawn: one surface over them all is. */
export interface GroundDef {
  shapes: readonly Id[];
  of: LandKind;
  /**
   * Whether they lie side by side along z as strips of one slope, as a winding shore's do: then each is
   * drawn running into the next, with no edge between them. Give neighbours nearly the same height.
   */
  smooth?: boolean;
}

/** A road, along a line whose corners are rounded off. It can go on beyond where Elli walks. */
export interface RoadDef {
  line: readonly Spot[];
  /** From edge to edge, in metres. */
  width: number;
  /** What it is trodden or worn of: `road` by default, and where it runs over snow the snow itself, packed and greyer, with a softer ridge between its ruts. */
  of?: LandKind;
  /** Two wheel ruts, with grass between them: from 1.8 m wide by default. */
  ruts?: boolean;
}

/**
 * A rise or a hollow of the land beyond play: along its line the land comes to each point's height,
 * `y`, and its sides run out over `spread`. One point is a knoll or a pit. It gives way to where Elli
 * walks, and to what the camera needs to see past it.
 */
export interface RiseDef {
  line: readonly Spot[];
  /** How far from its line its sides run out, in metres. */
  spread: number;
}

/**
 * Still water: a stretch beyond play, under which the land goes down from a ragged shore, or a
 * `water` shape of the level's, drawn as the same water in place of its box. With `dark` it is a forest
 * lake's or a bog pool's: greenish black from a step off its shore, and it gives back little of the sky.
 * A `shore` of `peat` is bare only where it lies low, and unevenly: what grows on the land under it comes
 * down over it in tongues, here and there right to the water.
 */
export type WaterDef = ({ in: Area; y: number } | { shape: Id }) & { shore?: LandKind; dark?: true };

/**
 * Plants scattered over a stretch of ground, the same on every load. None stands where anyone walks but
 * the undergrowth, `low-shrub`, `moss-cushion`, `fern` and `sedge`: that grows there too, and Elli goes
 * through it. `sedge` stands in the shallows as well, and `lily-pads` lie only on deeper water.
 */
export interface PlantingDef {
  in: Region | readonly Region[];
  /** How many to 100 square metres, before any gives way to a road, a sightline or Elli. */
  density: number;
  /** What is planted, and each one's share. */
  mix: Readonly<Partial<Record<PlantId, number>>>;
  /** How large, as a share of its usual size: from 0.8 to 1.25 by default. */
  size?: readonly [number, number];
}

/**
 * Solid shapes drawn as something that grows or lies there: a trunk's box as its tree, a block as a
 * stone or a bush, a long box as a fallen trunk. The shape still blocks, and hides Elli, as any shape does.
 */
export interface StandingDef {
  shapes: readonly Id[];
  of: Exclude<PlantId, "tall-grass" | "reeds" | "dry-stalks" | "low-shrub" | "moss-cushion" | "fern" | "sedge" | "lily-pads">;
  /** A tree's size, as a share of its usual one: 1 by default. A stone, a bush and a trunk fit their boxes. */
  size?: number;
}

/**
 * A thicket right along the walls that hold Elli in, so that what stops her is something she sees.
 * What is planted keeps a step away from where she walks; this doesn't. By her it is only as high as
 * leaves her in the picture, and further out, where she can't get to, it grows higher (borders.ts).
 */
export interface BorderDef {
  /** Which of `bounds`. */
  along: readonly Id[];
  /** What grows in it, and each one's share: bushes with tall grass between them by default. */
  mix?: Readonly<Partial<Record<"bush" | "tall-grass" | "reeds" | "stone" | "bush-snow" | "dry-stalks" | "stone-snow", number>>>;
  /** How large what stands right at the wall is, as a share of its usual size: from 0.5 to 0.75 by default. */
  size?: readonly [number, number];
}

/** A share that says what the air is like: always the same, or by the time of day, and the default at those it leaves out. */
export type Air = number | Readonly<Partial<Record<TimeOfDay, number>>>;

/** How one location looks. */
export interface PlaceLook {
  /** A side view's painted plate, by its name (../../backdrops.ts), in its variant for the time of day. None by default. */
  backdrop?: string;
  /** Whether the land falls away before that plate, as from a brow or over a lake, so that it shows down to its foot and not only over rising land. */
  open?: boolean;
  /** Dark plants close to a side view's camera, low enough to hide nothing of Elli. None by default. */
  foreground?: boolean;
  /** How much of the time of day's mist and fog there is, from 0.25 to 2: 1 by default. One share, or one for each time of day that needs its own. No sky ever clears. */
  mist?: Air;
  fog?: Air;
  /** How pale they are, from 0 to 1: 0, the time of day's own colours, by default. A night's are nearly black, so where more `light` falls than a night has, they only darken it unless they are paler. */
  pale?: Air;
  /** How much of the time of day's own light falls there, from 0.5 to 10: 1 by default. More lets a dark place be read on a small screen, and leaves its sky, its fires and its lamps as they are. */
  light?: number;
}

/** A level's country. */
export interface LandscapeDef {
  /** A whole number that picks where each plant stands: 1 by default. */
  seed?: number;
  /** The shapes that are land. */
  ground: readonly GroundDef[];
  /** What the land beyond them is: `meadow` by default. */
  around?: LandKind;
  /** Stretches of another kind, over any land: mud by a trough, a forest's floor under it. A later one lies over an earlier. */
  patches?: readonly { of: LandKind; in: Region }[];
  roads?: readonly RoadDef[];
  /** Hills, banks and hollows beyond play. A later one shapes what the earlier ones made. */
  rises?: readonly RiseDef[];
  water?: readonly WaterDef[];
  /** Where a made place draws its own ground, so that none is drawn here. */
  gaps?: readonly Area[];
  /** Solid shapes that only hold Elli in: they aren't drawn and hide nothing. Raise a border where they stand. */
  bounds?: readonly Id[];
  borders?: readonly BorderDef[];
  /** How thick the meadows' short grass is, from 0 to 2: 1 by default. */
  grass?: number;
  /** Whether whoever walks on snow leaves prints in it (../tracks.ts): true by default, where there is any. */
  tracks?: boolean;
  planting?: readonly PlantingDef[];
  standing?: readonly StandingDef[];
  /** Where nothing is planted, such as the line of sight to a landmark. */
  keepClear?: readonly Region[];
  /**
   * Where the moon stands by night: how far to the right in a side view, less than 0 to the left, and how
   * high, each for a metre ahead. Its light falls from there, so all shadows do too. By default low on the
   * left, `{ side: -0.26, up: 0.22 }`, where it can lie right over a house with lit windows.
   */
  moon?: { side: number; up: number };
  /** How each location looks, by its id. */
  places?: Readonly<Record<Id, PlaceLook>>;
}
