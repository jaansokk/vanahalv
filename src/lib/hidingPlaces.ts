// The hiding place: which prop of the asset library a scene's hiding place stands as. Decided by
// Jaan on 8 December 2026: the hide template's hiding-place slot, `hiding_place_en`, picks it
// through a table from hiding places to props, drafted once and reviewed, and a hiding place
// missing from the table gets a prop that suits the scene's setting. Every prop here has the
// `hide_in` affordance. Where it stands is the stage's (./stage).

import type { Setting } from "./backdrops";
import { ASSETS, findTag, wordForms } from "./casting";
import type { SceneSpec } from "./sceneSpec";

export interface HidingRow {
  /** Generic English words, one or several, matched as whole words; a plural stands for its singular. */
  keywords: readonly string[];
  /** The prop's id in the library's manifest. */
  prop: string;
}

/**
 * The table from hiding places to props. *Drafted by Claude on 9 December 2026, pending Jaan's
 * review; frozen once he has reviewed it.* The first row with a keyword in the hiding place wins, so
 * the things one hides in, under or behind come before the buildings and places they stand in: "the
 * miller's house, behind the stove" is the stove. Words for a whole place, such as a forest, a road
 * or a town, are left out, so the setting picks a prop for them (`HIDING_BY_SETTING`).
 */
export const HIDING_PLACES: readonly HidingRow[] = [
  // Things in a house.
  // The library's oven is a modern kitchen range, so an oven or a stove stands as the stone hearth.
  { keywords: ["oven", "stove", "furnace", "kiln", "hearth", "fireplace", "chimney"], prop: "house_hearth_fireplace" },
  { keywords: ["bed", "bedstead", "cradle", "bunk", "pillow"], prop: "house_bed_single" },
  { keywords: ["cupboard", "wardrobe", "closet", "cabinet", "chest of drawers"], prop: "house_wardrobe_drawer" },
  { keywords: ["chest", "trunk", "coffin", "box", "casket", "crate"], prop: "item_wooden_chest" },
  { keywords: ["barrel", "cask", "keg", "tub", "vat", "churn"], prop: "item_wooden_barrel" },
  { keywords: ["sack", "bag", "basket", "bundle"], prop: "item_cloth_sack" },
  { keywords: ["table"], prop: "house_table_round" },
  { keywords: ["bench"], prop: "house_bench_wooden" },
  // Things in a yard or on a farm.
  { keywords: ["haystack", "hay", "straw", "chaff", "hayloft", "fodder"], prop: "house_hay_bale" },
  { keywords: ["well"], prop: "house_well_stone" },
  { keywords: ["fence", "paling", "hedge"], prop: "house_fence_wooden" },
  { keywords: ["cart", "wagon", "carriage", "sledge", "sleigh"], prop: "road_wooden_cart" },
  // On the water.
  { keywords: ["ship", "sailboat", "sailing boat"], prop: "water_sailboat" },
  { keywords: ["boat", "rowboat", "ferry", "canoe", "skiff"], prop: "water_rowboat" },
  { keywords: ["bridge"], prop: "water_wooden_bridge" },
  // In a castle.
  { keywords: ["pillar", "column"], prop: "castle_column_stone" },
  { keywords: ["tapestry", "curtain", "banner", "drapery"], prop: "castle_banner_wall" },
  { keywords: ["parapet", "rampart", "wall"], prop: "castle_barrier_stone" },
  // Plants, stones and logs.
  { keywords: ["berry bush", "gooseberry bush", "currant bush", "raspberry bush"], prop: "forest_bush_berries" },
  { keywords: ["bush", "shrub", "thicket", "undergrowth", "hazel", "juniper", "garden"], prop: "forest_bush_green" },
  // A fallen tree before the trees, so "tree" doesn't take it.
  { keywords: ["log", "fallen tree", "stump"], prop: "forest_fallen_log_moss" },
  { keywords: ["willow"], prop: "water_willow_tree" },
  { keywords: ["birch"], prop: "forest_birch_tree" },
  { keywords: ["oak", "linden", "lime tree", "aspen", "maple", "rowan", "alder", "apple tree", "hollow tree", "orchard"], prop: "forest_broadleaf_tree" },
  { keywords: ["spruce", "pine", "fir", "tree"], prop: "forest_pine_tree_1" },
  { keywords: ["stone", "rock", "boulder"], prop: "forest_rock_moss" },
  { keywords: ["rye", "wheat", "barley", "oats", "corn", "grain field", "cornfield"], prop: "road_wheat_patch" },
  // At the water's edge.
  { keywords: ["bank", "riverbank", "shore", "seashore", "reeds"], prop: "water_willow_tree" },
  // Shelters and buildings.
  { keywords: ["tent", "camp", "shelter"], prop: "forest_camp_tent" },
  { keywords: ["sauna", "bathhouse", "barn", "shed", "storehouse", "granary", "stable", "stall", "pigsty", "pigpen", "cowshed", "smithy", "mill"], prop: "house_cottage_2" },
  { keywords: ["house", "home", "cottage", "hut", "cabin", "farmhouse", "farm", "room", "chamber", "bedroom", "inn", "tavern", "lodging"], prop: "house_cottage_1" },
  { keywords: ["castle", "palace", "tower", "fortress", "court"], prop: "castle_tower_large" },
  // Water a house can stand by: "the house beyond the river" is the house.
  { keywords: ["stream", "brook", "river", "lake", "pond"], prop: "water_willow_tree" },
  // Last, since "leaves" is a verb too: "the sauna where she leaves her soap" is the sauna.
  { keywords: ["leaves", "foliage"], prop: "forest_bush_green" },
];

/**
 * The prop for a hiding place the table doesn't name, by the scene's setting. *Claude's choice,
 * pending Jaan's review with the table.* Each suits its setting in the library's manifest.
 */
export const HIDING_BY_SETTING: Readonly<Record<Setting, string>> = {
  house: "house_hearth_fireplace",
  yard: "house_hay_bale",
  sauna: "house_bench_wooden",
  village: "road_wooden_cart",
  road: "forest_bush_green",
  field: "house_hay_bale",
  forest: "forest_bush_green",
  water: "water_rowboat",
  sea: "water_shore_rock",
  castle: "castle_column_stone",
  underworld: "forest_rock_moss",
  sky: "forest_bush_green",
  other: "forest_bush_green",
};

/** The prop for a setting outside the contract's list: a bush, as in the clearing. */
export const DEFAULT_HIDING = "forest_bush_green";

/**
 * The size a hiding prop is scaled to, in metres: its height, or its length or width where that is
 * greater. Large enough for Elli to hide in or behind, and kept small enough that a building leaves
 * room on the stage. *Claude's choice, to revisit with the stages.*
 */
export const HIDING_SIZES: Readonly<Record<string, number>> = {
  house_cottage_1: 3.2,
  house_cottage_2: 2.6,
  house_fence_wooden: 2.0,
  house_well_stone: 1.6,
  house_bench_wooden: 1.6,
  house_hay_bale: 1.5,
  house_bed_single: 2.0,
  house_hearth_fireplace: 2.2,
  house_oven_stove: 1.8,
  house_table_round: 1.8,
  house_wardrobe_drawer: 2.0,
  castle_tower_large: 4.0,
  castle_column_stone: 3.2,
  castle_banner_wall: 2.6,
  castle_barrier_stone: 2.4,
  forest_pine_tree_1: 3.4,
  forest_pine_tree_2: 3.6,
  forest_birch_tree: 3.8,
  forest_broadleaf_tree: 3.6,
  forest_bush_green: 1.7,
  forest_bush_berries: 1.7,
  forest_fallen_log_moss: 2.4,
  forest_rock_moss: 1.5,
  forest_camp_tent: 3.2,
  road_wooden_cart: 2.0,
  road_roadside_boulder: 1.4,
  road_wheat_patch: 1.3,
  water_wooden_bridge: 2.4,
  water_rowboat: 2.6,
  water_sailboat: 2.6,
  water_willow_tree: 3.6,
  water_shore_rock: 1.6,
  item_cloth_sack: 1.2,
  item_wooden_barrel: 1.2,
  item_wooden_chest: 1.2,
};

export function hidingSize(id: string): number {
  return HIDING_SIZES[id] ?? 1.5;
}

export interface HidingCast {
  /** The prop's id in the library's manifest. */
  id: string;
  /** Whether the table named it, or the setting picked it. */
  by: "table" | "setting";
}

/** The hide template's hiding place, `slots.hiding_place_en`, or null where a scene has none. */
export function hidingPlaceOf(spec: Pick<SceneSpec, "slots">): string | null {
  const place = spec.slots.hiding_place_en;
  return typeof place === "string" && place.trim() ? place : null;
}

/** The prop a hiding place stands as: the first row of the table it names, else the setting's. */
export function castHidingPlace(place: string | null, setting: string, table: readonly HidingRow[] = HIDING_PLACES): HidingCast {
  if (place) {
    const text = wordForms(place);
    const row = table.find((r) => r.keywords.some((k) => findTag(text, k).length > 0));
    if (row) return { id: row.prop, by: "table" };
  }
  const id = Object.hasOwn(HIDING_BY_SETTING, setting) ? HIDING_BY_SETTING[setting as Setting] : DEFAULT_HIDING;
  return { id, by: "setting" };
}

/** The hiding place of a scene: its slot through the table, else its setting's prop. */
export function hidingFor(spec: Pick<SceneSpec, "slots" | "episode">): HidingCast {
  return castHidingPlace(hidingPlaceOf(spec), spec.episode.setting);
}

/** The props of the library a hiding place can stand as: those with the `hide_in` affordance. */
export const HIDING_PROPS: readonly string[] = ASSETS.filter((a) => a.affordances.includes("hide_in")).map((a) => a.id);

/** The props a scene's hiding place can be cast as: the table's, the settings' and the default. */
export const HIDING_CHOICES: ReadonlySet<string> = new Set([...HIDING_PLACES.map((r) => r.prop), ...Object.values(HIDING_BY_SETTING), DEFAULT_HIDING]);
