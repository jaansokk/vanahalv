// The stages: the foreground a scene stands in, which its setting picks, with the backdrops that
// fit it and the variants its place name picks. Decided by Jaan on 8 December 2026: each setting
// picks a stage, a table says which backdrops match which stages, many to many, the place name picks
// a variant within the stage, and each episode's layout is mirrored and offset. The same episode
// always stands on the same stage and variant, with the same layout, while its backdrop, drawn from
// the session's seed and the scene's index, can differ between plays. The camp belongs to the dream.
// Pure, so the rules can be tested without a renderer; src/world/StageScenery.tsx builds the pieces.

import type { Adjustment } from "./atmosphere";
import type { Setting } from "./backdrops";
import { BUILDINGS, footprint, type BuildingId, type Rect } from "./buildings";
import { findTag, wordForms } from "./casting";

export const STAGE_IDS = ["farmyard", "forest-clearing", "forest-road", "kings-court", "lakeshore", "dark-forest", "bog-field"] as const;

export type StageId = (typeof STAGE_IDS)[number];

/**
 * A piece of a stage's scenery: a model of the asset library, scaled to `size` metres at its
 * largest, a heritage building with its entrance towards +z, or the household props of the heritage
 * set. `radius` is the ground it blocks round its centre, for its collider and for the rule that
 * every spot stays clear of it. A building blocks its footprint.
 */
export type Piece =
  | { kind: "model"; id: string; x: number; z: number; size: number; radius: number; rotation?: number }
  | { kind: "building"; id: BuildingId; x: number; z: number; turn?: number }
  | { kind: "household"; x: number; z: number; rotation?: number };

/** The household props stand within this distance of their centre. */
export const HOUSEHOLD_RADIUS = 1.6;

export interface Variant {
  /** Unique within its stage. */
  id: string;
  label: string;
  /**
   * Generic English words, one or several, matched as whole words in the place name, a plural
   * standing for its singular, as the hiding places' table matches them. Never a place name.
   */
  keywords: readonly string[];
  scenery: readonly Piece[];
  /** Open water, such as a river, in place of the stage's. */
  water?: readonly Rect[];
}

/**
 * What every stage adds to the light, since the camp's fire, which lit the clearing round the cast,
 * belongs to the dream: more fill from the sky. *Claude's value, to revisit.*
 */
export const NO_CAMP: Adjustment = { scale: { hemiIntensity: 1.5 } };

/** A stage's adjustment of the light, with what every stage adds for the fire it lacks. */
export function lightOf(stage: { adjustment: Adjustment | null }): Adjustment {
  const a = stage.adjustment ?? {};
  const scale = { ...(a.scale ?? {}) };
  for (const [k, f] of Object.entries(NO_CAMP.scale ?? {}) as [keyof typeof scale, number][]) scale[k] = (scale[k] ?? 1) * f;
  return { scale, tint: a.tint };
}

/** How a stage's ground is worn: a road along the side lane, one across it, a trodden yard. */
export interface GroundWear {
  /** Half the width of a road along x, through the side lane, or none. */
  road: number;
  /** Half the width of a road along z, through x = 0, or none. */
  crossroad: number;
  /** A trodden patch round the stage's middle, of this radius, or none. */
  trodden: number;
}

export interface StageDef {
  id: StageId;
  label: string;
  settings: readonly Setting[];
  /** The backdrop plates that fit what stands in front of it: many to many. */
  backdrops: readonly string[];
  /** How it changes the light of every time of day (`presetFor`). */
  adjustment: Adjustment | null;
  /** The share of the forest's trees and bushes that stand round it, and whether they stand dark. */
  forest: { trees: number; bushes: number; dark: boolean };
  ground: GroundWear;
  /** The clearing's rocks, log and stump to jump onto, at the ends of the side lane. */
  ledges: boolean;
  /** Open water, where Elli can't walk and no tree grows. */
  water: readonly Rect[];
  /** Scenery every variant has. */
  scenery: readonly Piece[];
  /** The first is the default, for a place name no keyword of the others names. */
  variants: readonly Variant[];
}

const model = (id: string, x: number, z: number, size: number, radius: number, rotation = 0): Piece => ({ kind: "model", id, x, z, size, radius, rotation });
const building = (id: BuildingId, x: number, z: number, turn = 0): Piece => ({ kind: "building", id, x, z, turn });

/** The lake behind the lakeshore, from the shore back. */
const LAKE: Rect = { minX: -90, maxX: 90, minZ: -90, maxZ: -9.5 };
/** A river across the back of a stage. */
const RIVER: Rect = { minX: -90, maxX: 90, minZ: -16.5, maxZ: -10 };

const NO_WEAR: GroundWear = { road: 0, crossroad: 0, trodden: 0 };
const LANE_PATH: GroundWear = { road: 1.1, crossroad: 0, trodden: 0 };

/**
 * The stages, *Claude's proposal on #51, pending Jaan's review*: the settings each covers, the
 * backdrops that match it, its variants with their keywords, drafted from the words most common in
 * the episode index's place names, and its scenery. Scenery stands behind the play area, where both
 * the isometric camera and the side view see it, or at the ends of the side lane.
 */
export const STAGES: readonly StageDef[] = [
  {
    id: "farmyard",
    label: "Farmyard",
    settings: ["house", "yard", "village", "sauna"],
    backdrops: ["village-edge", "misty-forest"],
    adjustment: null,
    forest: { trees: 0.8, bushes: 0.7, dark: false },
    ground: { road: 0.9, crossroad: 0, trodden: 7 },
    ledges: false,
    water: [],
    scenery: [model("house_fence_wooden", 13.6, 1.6, 2.6, 1.3, Math.PI / 2), model("house_hay_bale", -13, -0.6, 1.4, 0.8)],
    variants: [
      {
        id: "farm",
        label: "Farm",
        keywords: ["farm", "farmhouse", "farmstead", "homestead", "household", "house", "home", "hut", "cottage", "room", "yard"],
        scenery: [
          building("heritage_farmhouse", -5, -14),
          building("heritage_granary", 5.5, -13),
          building("heritage_sauna", 14.5, -10.5),
          { kind: "household", x: -2.2, z: -9.4, rotation: 0.3 },
          model("house_well_stone", 9.6, -9.6, 1.6, 1),
          model("house_fence_wooden", 1.4, -9.8, 2.6, 1.3),
        ],
      },
      {
        id: "sauna",
        label: "Sauna",
        keywords: ["sauna", "bathhouse", "bath house", "bath"],
        scenery: [
          building("heritage_sauna", 0.5, -11.5),
          building("heritage_farmhouse", -11, -16),
          building("heritage_granary", 10.5, -15),
          { kind: "household", x: 3.6, z: -9.6, rotation: -0.4 },
          model("house_bench_wooden", -2.6, -9.6, 1.8, 1),
        ],
      },
      {
        id: "outbuildings",
        label: "Outbuildings",
        keywords: ["storehouse", "granary", "barn", "shed", "stable", "cowshed", "byre", "threshing", "hayloft", "cattle", "pen", "smithy", "forge", "mill"],
        scenery: [
          building("heritage_granary", -1, -12),
          building("heritage_farmhouse", -12, -16),
          model("house_cottage_2", 8, -13, 6, 3),
          model("house_hay_bale", 3.6, -10, 1.6, 0.9),
          model("road_wooden_cart", -6, -10.2, 2.6, 1.4, 0.6),
        ],
      },
      {
        id: "village",
        label: "Village",
        keywords: ["village", "neighbour", "neighbor", "street", "farms"],
        scenery: [
          building("heritage_farmhouse", -5, -14),
          model("house_cottage_1", 6, -14.5, 6.5, 3.2, -0.3),
          model("house_cottage_1", 15, -12, 6, 3, 0.4),
          model("house_cottage_2", -15, -11, 5.5, 2.8, -0.5),
          model("house_fence_wooden", 1.4, -9.8, 2.6, 1.3),
        ],
      },
    ],
  },
  {
    id: "forest-clearing",
    label: "Forest clearing",
    settings: ["forest", "other", "sky"],
    backdrops: ["misty-forest", "mossy-forest"],
    adjustment: null,
    forest: { trees: 1, bushes: 1, dark: false },
    ground: LANE_PATH,
    ledges: true,
    water: [],
    scenery: [model("forest_tree_stump_moss", -4, -10, 1, 0.6), model("forest_mushrooms", 3, -10.4, 0.5, 0.3)],
    variants: [
      { id: "clearing", label: "Clearing", keywords: ["clearing", "glade", "forest", "wood", "woods", "grove"], scenery: [model("forest_bush_berries", 5, -10, 1.3, 0.8)] },
      { id: "hut", label: "Hut", keywords: ["hut", "cottage", "cabin", "lodge", "house", "home", "dwelling"], scenery: [model("house_cottage_1", -1, -13, 6, 3)] },
      {
        id: "great-tree",
        label: "Great tree",
        keywords: ["tree", "oak", "linden", "lime tree", "birch", "rowan", "spruce", "pine", "fir", "apple tree"],
        scenery: [model("forest_broadleaf_tree", -1, -12.5, 13, 2)],
      },
      {
        id: "stone",
        label: "Stone",
        keywords: ["stone", "rock", "boulder", "mountain", "hill", "cliff", "cave"],
        scenery: [model("forest_rock_moss", 0, -12, 5, 2.6), model("forest_rock_moss", 4, -10.6, 1.6, 0.9)],
      },
    ],
  },
  {
    id: "forest-road",
    label: "Forest road",
    settings: ["road"],
    backdrops: ["forest-road", "mossy-forest"],
    adjustment: null,
    forest: { trees: 1, bushes: 1, dark: false },
    ground: { road: 1.8, crossroad: 0, trodden: 0 },
    ledges: false,
    water: [],
    scenery: [model("road_roadside_boulder", 12.8, -1.6, 1.2, 0.8), model("road_wooden_cart", -14, -1.4, 2.8, 1.5, 0.3)],
    variants: [
      { id: "road", label: "Road", keywords: ["road", "way", "path", "track", "route", "roadside", "journey"], scenery: [model("road_dead_tree", 4, -10.5, 5, 0.8)] },
      {
        id: "crossroads",
        label: "Crossroads",
        keywords: ["crossroads", "crossroad", "junction", "fork"],
        scenery: [model("road_roadside_boulder", 2.8, -9.8, 1.2, 0.8)],
      },
      {
        id: "bridge",
        label: "Bridge",
        keywords: ["bridge", "river", "stream", "brook", "ford"],
        scenery: [model("water_wooden_bridge", 0, -13.2, 8, 1.6, Math.PI / 2), model("water_willow_tree", 8, -9.4, 6, 1)],
        water: [RIVER],
      },
      { id: "well", label: "Well", keywords: ["well", "spring"], scenery: [model("house_well_stone", 1, -10.4, 1.8, 1.1), model("house_bench_wooden", 4, -10, 1.6, 0.9)] },
    ],
  },
  {
    id: "kings-court",
    label: "King's court",
    settings: ["castle"],
    backdrops: ["far-castle", "village-edge"],
    adjustment: { scale: { mistOpacity: 0.85 } },
    forest: { trees: 0.6, bushes: 0.5, dark: false },
    ground: { road: 0, crossroad: 1.6, trodden: 8 },
    ledges: false,
    water: [],
    scenery: [model("castle_column_stone", 13, -1.6, 3, 0.7), model("castle_column_stone", -13, -1.6, 3, 0.7)],
    variants: [
      {
        id: "court",
        label: "Court",
        keywords: ["court", "castle", "palace", "hall", "chamber", "throne", "royal", "king", "kingdom", "manor", "prince", "princess"],
        scenery: [
          model("castle_gate_entrance", 0, -14, 6.5, 2.6),
          model("castle_wall_stone", -8.5, -14.5, 7, 3.5),
          model("castle_wall_stone", 8.5, -14.5, 7, 3.5),
          model("castle_tower_large", -15, -18, 14, 4),
        ],
      },
      {
        id: "town",
        label: "Town",
        keywords: ["town", "city", "capital", "market", "street", "square"],
        scenery: [
          model("house_cottage_1", -6, -13, 6.5, 3.2, 0.2),
          model("house_cottage_2", 3, -12.5, 6, 3, -0.2),
          model("house_cottage_1", 12, -11.5, 6, 3, -0.6),
          model("castle_tower_large", -2, -24, 18, 4),
          model("house_well_stone", -12.5, -9.8, 1.6, 1),
        ],
      },
      {
        id: "prison",
        label: "Prison",
        keywords: ["prison", "cellar", "dungeon", "jail", "gaol", "tower", "cell"],
        scenery: [
          model("castle_tower_large", -4, -15, 16, 4),
          model("castle_iron_bars", 3.4, -10.4, 3, 1.6),
          model("castle_stairs_stone", 7.6, -11, 4, 2),
          model("castle_wall_stone", 13, -12.5, 8, 4),
        ],
      },
      {
        id: "garden",
        label: "Garden",
        keywords: ["garden", "orchard", "park"],
        scenery: [
          model("forest_broadleaf_tree", -5, -12, 8, 1.4),
          model("forest_broadleaf_tree", 4, -13, 9, 1.4),
          model("forest_bush_berries", 0, -10, 1.4, 0.8),
          model("castle_wall_stone", 0, -17, 12, 6),
          model("house_bench_wooden", 8, -10, 1.8, 1),
        ],
      },
    ],
  },
  {
    id: "lakeshore",
    label: "Lakeshore",
    settings: ["water", "sea"],
    backdrops: ["lake"],
    adjustment: { scale: { mistOpacity: 1.4, fogDensity: 1.1 }, tint: { mistColor: ["#aab8c8", 0.25] } },
    forest: { trees: 0.7, bushes: 0.8, dark: false },
    ground: LANE_PATH,
    ledges: false,
    water: [LAKE],
    scenery: [model("water_shore_rock", 13.2, -1.2, 1.6, 1), model("water_willow_tree", -14, -4, 7, 1.2)],
    variants: [
      {
        id: "shore",
        label: "Shore",
        keywords: ["shore", "seashore", "lakeshore", "beach", "coast", "seaside", "lake", "pond", "sea", "island", "water"],
        scenery: [model("water_rowboat", 4, -9, 3.4, 1.8, 0.4), model("water_shore_rock", -4, -9.4, 1.8, 1.1), model("water_lilypad", -9, -12, 2, 0)],
      },
      {
        id: "river",
        label: "River",
        keywords: ["river", "stream", "brook", "riverbank", "bank", "ford", "bridge", "spring"],
        scenery: [model("water_wooden_bridge", 2, -13.2, 8, 1.6, Math.PI / 2), model("water_willow_tree", -6, -9.2, 6, 1)],
        water: [RIVER],
      },
      {
        id: "landing",
        label: "Landing",
        keywords: ["boat", "ship", "harbour", "harbor", "pier", "jetty", "landing", "port", "raft"],
        scenery: [model("water_wooden_raft", 1, -10.6, 3.6, 0), model("water_rowboat", -3.6, -12, 3.4, 0, 1.2), model("water_sailboat", 9, -22, 7, 0)],
      },
    ],
  },
  {
    id: "dark-forest",
    label: "Dark forest",
    settings: ["underworld"],
    backdrops: ["dark-misty-forest", "misty-forest"],
    adjustment: {
      scale: { fogDensity: 1.35, hemiIntensity: 0.7, keyIntensity: 0.55, saturation: 0.85 },
      tint: { fogColor: ["#10141a", 0.35], hemiGround: ["#0c0e10", 0.3], backdropTint: ["#5a6478", 0.35] },
    },
    forest: { trees: 1.4, bushes: 0.8, dark: true },
    ground: NO_WEAR,
    ledges: true,
    water: [],
    scenery: [model("road_dead_tree", -5, -10, 5, 0.8), model("road_dead_tree", 6, -10.6, 4.4, 0.7, 1.3)],
    variants: [
      { id: "deep-wood", label: "Deep wood", keywords: ["forest", "wood", "woods", "darkness", "dark"], scenery: [model("forest_fallen_log_moss", 1, -10.6, 4, 2, 0.3)] },
      {
        id: "descent",
        label: "Descent",
        keywords: ["hole", "pit", "underground", "passage", "cave", "tunnel", "well", "earth", "abyss", "cellar"],
        scenery: [model("castle_stairs_stone", 0, -11, 4, 2), model("forest_rock_moss", -3.4, -10.4, 2, 1.1), model("forest_rock_moss", 3.4, -10.6, 2.2, 1.2)],
      },
      {
        id: "dark-hall",
        label: "Dark hall",
        keywords: ["castle", "palace", "town", "city", "kingdom", "king", "manor", "house", "home", "hut", "hall"],
        scenery: [model("castle_tower_large", -3, -20, 16, 4), model("house_cottage_2", 5, -12.5, 6, 3, -0.3)],
      },
    ],
  },
  {
    id: "bog-field",
    label: "Bog field",
    settings: ["field"],
    backdrops: ["bog-at-dawn", "village-edge"],
    adjustment: { scale: { mistOpacity: 1.3 } },
    forest: { trees: 0.25, bushes: 0.35, dark: false },
    ground: NO_WEAR,
    ledges: false,
    water: [],
    scenery: [model("road_dead_tree", -12.6, -1.8, 4, 0.7), model("road_roadside_boulder", 12.8, -1.4, 1.4, 0.9)],
    variants: [
      {
        id: "field",
        label: "Field",
        keywords: ["field", "rye", "wheat", "barley", "oats", "flax", "ploughing", "plowing", "harrowing", "sowing", "harvest", "land"],
        scenery: [
          model("road_wheat_patch", -6, -10.6, 1.8, 1.2),
          model("road_wheat_patch", -2, -11.4, 1.8, 1.2),
          model("road_wheat_patch", 2.4, -10.8, 1.8, 1.2),
          model("road_wheat_patch", 6.6, -11.4, 1.8, 1.2),
        ],
      },
      {
        id: "pasture",
        label: "Pasture",
        keywords: ["pasture", "meadow", "herd", "grazing", "hay", "haystack", "horse", "cows"],
        scenery: [
          model("house_hay_bale", -4, -10.4, 1.6, 0.9),
          model("house_hay_bale", 3, -11, 1.8, 1),
          model("house_fence_wooden", -9, -10.2, 2.6, 1.3),
          model("house_fence_wooden", 8, -10.2, 2.6, 1.3),
        ],
      },
      {
        id: "bog",
        label: "Bog",
        keywords: ["bog", "marsh", "swamp", "mire", "fen", "heath"],
        scenery: [model("road_dead_tree", 2, -11, 4.2, 0.7), model("water_lilypad", -3, -12.4, 2, 0)],
        water: [{ minX: -8, maxX: 1, minZ: -15, maxZ: -10.5 }],
      },
    ],
  },
];

const BY_ID = new Map(STAGES.map((s) => [s.id, s]));

export function stageById(id: StageId): StageDef {
  return BY_ID.get(id)!;
}

export function isStageId(value: unknown): value is StageId {
  return (STAGE_IDS as readonly unknown[]).includes(value);
}

/** The stage a setting stands on. Every setting of the scene contract has one. */
export function stageOfSetting(setting: Setting): StageDef {
  return STAGES.find((s) => s.settings.includes(setting)) ?? stageById("forest-clearing");
}

export interface VariantPick {
  variant: Variant;
  /** Whether a keyword in the place name picked it, or it is the stage's default. */
  by: "keyword" | "default";
}

/** The variant of `stage` a place name picks: the first with a keyword in it, else the default. */
export function variantOf(stage: StageDef, place: string | null): VariantPick {
  if (place) {
    const text = wordForms(place);
    // The default comes last, so that a place naming another variant's word picks that one.
    const order = [...stage.variants.slice(1), stage.variants[0]!];
    const found = order.find((v) => v.keywords.some((k) => findTag(text, k).length > 0));
    if (found) return { variant: found, by: "keyword" };
  }
  return { variant: stage.variants[0]!, by: "default" };
}

/** A 32-bit FNV-1a hash of a text, for picks that must stay the same each time. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * The backdrop a scene shows: one of its stage's matching plates, drawn from the session's seed and
 * the scene's index, so a session replays the same way while the same episode can show another
 * matching plate in another session (the orchestrator's decision 3 on #51).
 */
export function backdropOf(stage: StageDef, seed: number, index: number): string {
  return stage.backdrops[hash(`${seed}:${index}`) % stage.backdrops.length]!;
}

/** How an episode's layout stands: mirrored across x = 0 or not, then moved by `dx` and `dz`. */
export interface Layout {
  mirror: boolean;
  dx: number;
  dz: number;
}

export const NO_LAYOUT: Layout = { mirror: false, dx: 0, dz: 0 };

/** The steps an offset takes, in metres: along the lane, and across it in the isometric view only. */
export const OFFSETS_X = [-1.5, -1, -0.5, 0, 0.5, 1, 1.5] as const;
export const OFFSETS_Z = [-1, -0.5, 0, 0.5, 1] as const;

/** Every layout an episode can have, for the tests. */
export const LAYOUTS: readonly Layout[] = [false, true].flatMap((mirror) => OFFSETS_X.flatMap((dx) => OFFSETS_Z.map((dz) => ({ mirror, dx, dz }))));

/** The layout an episode stands in, from its ID: the same for the same episode, different between episodes. */
export function layoutOf(episodeKey: string): Layout {
  const h = hash(episodeKey);
  return { mirror: (h & 1) === 1, dx: OFFSETS_X[(h >>> 1) % OFFSETS_X.length]!, dz: OFFSETS_Z[(h >>> 8) % OFFSETS_Z.length]! };
}

/** What identifies an episode: its record and number, or the scene's ID where there is no record, as in the fixtures. */
export function episodeKey(spec: { id: string; episode: { record_id?: string; episode?: number } }): string {
  const { record_id, episode } = spec.episode;
  return record_id ? `${record_id}.${episode ?? 0}` : spec.id;
}

/** Where a scene stands: its stage, the variant its place name picks, and its episode's layout. */
export interface SceneStagePick {
  stage: StageDef;
  variant: Variant;
  layout: Layout;
}

/** The stage, variant and layout of a scene, which depend on its episode alone. `pin` overrides the stage and variant. */
export function stagePickOf(
  spec: { id: string; episode: { setting: Setting; place_en: string; record_id?: string; episode?: number } },
  pin: StagePin | null = null,
): SceneStagePick {
  const stage = pin ? stageById(pin.stage) : stageOfSetting(spec.episode.setting);
  const pinned = pin?.variant ? stage.variants.find((v) => v.id === pin.variant) : undefined;
  return { stage, variant: pinned ?? variantOf(stage, spec.episode.place_en).variant, layout: layoutOf(episodeKey(spec)) };
}

/** A stage and variant pinned by the address, `?stage=farmyard` or `?stage=farmyard/sauna`, for screenshots. */
export interface StagePin {
  stage: StageId;
  variant: string | null;
}

export function readStagePin(search: string): StagePin | null {
  const value = new URLSearchParams(search).get("stage");
  if (!value) return null;
  const [id, variant] = value.split("/");
  if (!isStageId(id)) return null;
  const stage = stageById(id);
  return { stage: id, variant: variant && stage.variants.some((v) => v.id === variant) ? variant : null };
}

/** All the scenery of a stage's variant. */
export function sceneryOf(stage: StageDef, variant: Variant): Piece[] {
  return [...stage.scenery, ...variant.scenery];
}

/** The open water of a stage's variant. */
export function waterOf(stage: StageDef, variant: Variant): readonly Rect[] {
  return variant.water ?? stage.water;
}

/** Where a building piece stands: its centre and its turn, its entrance towards +z unless turned. */
export function buildingPlacement(p: Extract<Piece, { kind: "building" }>) {
  return { x: p.x, z: p.z, rotation: BUILDINGS[p.id].front + (p.turn ?? 0) };
}

/** The ground a piece blocks: a circle, or a building's footprint. */
export type Obstacle = { circle: { x: number; z: number; r: number } } | { rect: Rect };

export function obstacleOf(p: Piece): Obstacle | null {
  if (p.kind === "building") return { rect: footprint(BUILDINGS[p.id], buildingPlacement(p)) };
  if (p.kind === "household") return { circle: { x: p.x, z: p.z, r: HOUSEHOLD_RADIUS } };
  return p.radius > 0 ? { circle: { x: p.x, z: p.z, r: p.radius } } : null;
}

/**
 * Where the textile rail of the heritage set stands in the farmyard with ?heritage, in front of the
 * farmhouse: the belt and sleeve band at their true size, pending Kaisa's review, so not by default.
 */
export const TEXTILE_RAIL = { x: -9.8, z: -9.8, rotation: 0.2, r: 1 };

/** The clearing's ledges at the ends of the side lane: rocks to jump onto, a fallen log and a stump. */
export const LEDGES = {
  rock: { x: 13.8, z: 0.1, r: 1.6 },
  high: { x: 16.7, z: -0.6, r: 1.4 },
  log: { x: -14.5, z: 0.2, r: 2.4 },
  stump: { x: 13.0, z: -2.9, r: 0.5 },
} as const;

/** The ground a stage's variant blocks: its scenery, its ledges and its water. */
export function obstaclesOf(stage: StageDef, variant: Variant): Obstacle[] {
  const out: Obstacle[] = [];
  for (const p of sceneryOf(stage, variant)) {
    const o = obstacleOf(p);
    if (o) out.push(o);
  }
  if (stage.ledges) for (const l of Object.values(LEDGES)) out.push({ circle: { x: l.x, z: l.z, r: l.r } });
  if (stage.id === "farmyard") out.push({ circle: { x: TEXTILE_RAIL.x, z: TEXTILE_RAIL.z, r: TEXTILE_RAIL.r } });
  for (const w of waterOf(stage, variant)) out.push({ rect: w });
  return out;
}

/** How far the forest keeps back from scenery, and grass from a building's floor. */
export const SCENERY_MARGIN = 1.2;

/** The rectangles the forest keeps clear of trees and bushes, so the scenery and the water stand free. */
export function clearingsOf(stage: StageDef, variant: Variant, margin = SCENERY_MARGIN): Rect[] {
  const out: Rect[] = [];
  for (const p of sceneryOf(stage, variant)) {
    const o = obstacleOf(p);
    if (!o) {
      out.push({ minX: p.x - 1, maxX: p.x + 1, minZ: p.z - 1, maxZ: p.z + 1 });
      continue;
    }
    if ("rect" in o) out.push({ minX: o.rect.minX - margin, maxX: o.rect.maxX + margin, minZ: o.rect.minZ - margin, maxZ: o.rect.maxZ + margin });
    else out.push({ minX: o.circle.x - o.circle.r - margin, maxX: o.circle.x + o.circle.r + margin, minZ: o.circle.z - o.circle.r - margin, maxZ: o.circle.z + o.circle.r + margin });
  }
  // Trees keep back from the water's edge too, so a shore stands open.
  const shore = waterOf(stage, variant).map((w) => ({ minX: w.minX - SHORE_MARGIN, maxX: w.maxX + SHORE_MARGIN, minZ: w.minZ - SHORE_MARGIN, maxZ: w.maxZ + SHORE_MARGIN }));
  return [...out, ...shore];
}

/** How far the forest keeps back from open water. */
export const SHORE_MARGIN = 3;

/** The ground where no grass grows: the buildings' floors and the water. */
export function barrenOf(stage: StageDef, variant: Variant): Rect[] {
  const floors = sceneryOf(stage, variant).flatMap((p) => (p.kind === "building" ? [footprint(BUILDINGS[p.id], buildingPlacement(p))] : []));
  return [...floors, ...waterOf(stage, variant)];
}
