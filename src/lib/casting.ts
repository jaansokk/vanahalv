// Casting: which model of the asset library (assets/library/) stands for a scene's character or item.
// Jaan chose on 1 December 2026 to replace the capsules with the library's figures as they are:
// the animals play their own clips, and the humans stand in their rest pose until clips are
// retargeted onto them. On 8 December 2026 he decided that no asset is shown as a box: the items
// are cast from the library too, and an item that names an animal, such as a goat, stands as an
// animal figure. The hiding place has a table of its own (./hidingPlaces). On 25 December 2026 he took
// the library's people out, all but the king: the people built in code (./made) stand for them.

import manifest from "../../assets/library/manifest.v1.json";

/** Who a cast member or an item can stand as: a figure of the library, or a person built in code. */
export interface Castable {
  id: string;
  tags: readonly string[];
  character_kinds: readonly string[];
  suitable_roles: readonly string[];
  stand_in: boolean;
}

export interface Figure extends Castable {
  /** Under assets/library/. */
  path: string;
  /** How fast its feet go in the clips that carry it along, by the clip's name, in heights of the figure a second. */
  gaits?: Record<string, number>;
}

export interface CastMember {
  type_en: string;
  gloss_en: string;
  kind: string;
  role: string;
}

/**
 * The muted materials of the library's models in a scene: one for each kind of cast member, one for
 * the items, and one for the props, such as the hiding place.
 */
export type MutedTone = "human" | "animal" | "supernatural" | "item" | "prop";

/** A model of the asset library's manifest, with the fields casting reads. */
export interface LibraryAsset {
  id: string;
  /** Under assets/library/. */
  path: string;
  category: string;
  tags: string[];
  affordances: string[];
  character_kinds: string[];
  item_functions: string[];
  settings: string[];
  stand_in: boolean;
}

export const ASSETS: readonly LibraryAsset[] = manifest.assets as LibraryAsset[];

export const FIGURES: Figure[] = (manifest.assets as unknown as (Figure & { category: string })[]).filter((a) => a.category === "character");

/** The fallback when no figure fits even by kind: a plain man. */
export const DEFAULT_FIGURE = "made:man-plain";

/**
 * The people built in code who can be cast, with their height and what each stands for. A scene
 * names them here rather than read them from ./made/catalogue.ts, so that one without any of them
 * doesn't load them. Each can have any role, and stand for a supernatural character too, tinted as
 * one. Claude's choice, to revisit.
 */
const PEOPLE: Readonly<Record<string, readonly [height: number, ...tags: string[]]>> = {
  "man-plain": [
    1.74,
    ...["man", "men", "farmer", "peasant", "father", "parents", "husband", "master", "people", "household", "human"],
    ...["servant", "servants", "workman", "farmhand", "hired hand", "smith", "blacksmith", "coachman", "shepherd", "herder", "herders", "herdsman"],
    ...["tailor", "shoemaker", "carpenter", "thief", "robber", "hunter", "watchman", "townspeople", "villager", "villagers", "crowd", "relatives", "guest", "guests"],
    // What has no figure of its own is a plain man, tinted.
    ...["spirit", "forest spirit", "water spirit", "ghost", "corpse", "dead man", "wind", "frost", "death"],
  ],
  "man-young": [1.71, "young man", "brother", "brothers", "son", "sons", "prince", "youth", "hero", "friend", "suitor", "messenger", "companion"],
  "man-old": [1.62, "old man", "elder", "saint", "god", "beggar", "sorcerer", "wizard", "wise man", "wise person"],
  "man-stout": [1.69, "merchant", "miller", "innkeeper"],
  "traveller-tall": [1.78, "traveller"],
  boy: [1.28, "boy", "boys", "child", "children"],
  soldier: [1.75, "soldier", "soldiers", "guard", "guards", "warrior", "general", "captain", "officer", "executioner", "knight"],
  strongman: [1.95, "strongman", "giant", "ogre", "bandit", "villain"],
  devil: [2.3, "devil", "devils", "demon"],
  "woman-plain": [1.62, "woman", "women", "mother", "godmother", "wife", "widow", "nurse"],
  "woman-young": [1.6, "daughter", "daughters", "princess", "sister", "sisters", "bride", "maiden", "maid"],
  "woman-tall": [1.73, "queen", "fairy", "angel", "moon"],
  "woman-old": [1.52, "old woman", "grandmother"],
  girl: [1.22, "girl", "girls"],
  stepmother: [1.76, "stepmother"],
  witch: [1.46, "wise woman"],
  "witch-humped": [1.37, "witch", "sorceress", "crone"],
};

const ROLES = ["hero", "antagonist", "victim", "helper", "donor", "false_hero", "trickster", "obstructor", "rival", "princess", "princess_father", "dispatcher", "other"];

/** A made person's own id, from the id it is cast by, or null for a model of the library. */
export const madePerson = (id: string): string | null => (id.startsWith("made:") ? id.slice(5) : null);

/** Everyone who can be cast: the people built in code first, as `made:ID`, then the library's figures. */
export const CAST: readonly Castable[] = [
  ...Object.entries(PEOPLE).map(([id, [, ...tags]]) => ({ id: `made:${id}`, tags, character_kinds: ["human", "supernatural"], suitable_roles: ROLES, stand_in: `made:${id}` === DEFAULT_FIGURE })),
  ...FIGURES,
];

export const words = (text: string) => text.toLowerCase().match(/[a-zõäöü]+/g) ?? [];

/** Whether `tag`, one word or several, appears in `text` as whole words. */
function mentions(text: string, tag: string): boolean {
  const t = words(text).join(" ");
  const g = words(tag).join(" ");
  return g.length > 0 && ` ${t} `.includes(` ${g} `);
}

/** Tags that say only what sort of creature it is. */
const GENERAL = new Set(["animal", "animals", "beast", "beasts", "bird", "birds"]);

/**
 * How well a figure's tags name the character. The type is the casting noun, so it counts most,
 * and a longer tag ("old man") beats a shorter one ("man"). A general one ("animal") gives way to a
 * gloss that says which ("the bear's two cubs").
 */
function nameScore(figure: Castable, member: CastMember): number {
  let best = 0;
  for (const tag of figure.tags) {
    const length = words(tag).length;
    const [byType, byGloss] = GENERAL.has(tag) ? [2, 1] : [10, 5];
    if (mentions(member.type_en, tag)) best = Math.max(best, byType + length);
    else if (mentions(member.gloss_en, tag)) best = Math.max(best, byGloss + length);
  }
  return best;
}

/**
 * The figure for a cast member: the best tag match of the right kind, then a stand-in of the
 * right kind and role, then any stand-in of the right kind. Ties go to the first in `CAST`, so a
 * scene always casts the same way.
 */
export function castFigure(member: CastMember, figures: readonly Castable[] = CAST): string {
  const ofKind = figures.filter((f) => f.character_kinds.includes(member.kind));
  let best: { id: string; score: number } | null = null;
  for (const f of ofKind) {
    const name = nameScore(f, member);
    if (name === 0) continue;
    const score = name + (f.suitable_roles.includes(member.role) ? 0.5 : 0);
    if (!best || score > best.score) best = { id: f.id, score };
  }
  if (best) return best.id;
  const standIns = ofKind.filter((f) => f.stand_in);
  return (standIns.find((f) => f.suitable_roles.includes(member.role)) ?? standIns[0])?.id ?? DEFAULT_FIGURE;
}

/**
 * The height a figure is scaled to, in metres, since the packs differ in units. Small animals are
 * kept large enough to read at isometric distance.
 */
const HEIGHTS: Record<string, number> = {
  animal_horse: 1.7,
  animal_horse_white: 1.7,
  animal_cow: 1.23,
  // At its horns' tips. It is 1.2 m at the withers.
  animal_ox_horned: 1.35,
  animal_bull: 1.5,
  animal_deer: 1.4,
  animal_bear: 1.26,
  animal_wolf: 1,
  animal_dog: 0.7,
  animal_sheep: 0.75,
  animal_fox: 0.55,
  animal_hare: 0.62,
  animal_owl: 0.45,
  // Afloat, from its feet to the top of its head. The water comes a quarter of the way up.
  animal_duck: 0.45,
  // A raven and a stork at their own size. A level that has one carry someone gives it a height of its own.
  animal_raven: 0.5,
  animal_stork: 1.1,
  // Two to three times life size, or it would be a few pixels.
  animal_tit: 0.28,
  animal_rat: 0.35,
  animal_frog: 0.35,
  // Three to four times life size, from its belly fins to its raised back fin.
  animal_ruffe: 0.214,
  animal_snake: 0.35,
  // Some ten times life size, or it couldn't be seen.
  animal_dung_beetle: 0.2,
  animal_monster_bird: 2.7,
};

export function figureHeight(id: string): number {
  const person = madePerson(id);
  return (person === null ? HEIGHTS[id] : PEOPLE[person]?.[0]) ?? 1.72;
}

/** Giants and the like read taller than the figure's own height, unless it is built as tall as one. */
export function heightFor(id: string, member: CastMember): number {
  const tall = ["giant", "strongman", "devil", "ogre"].some((t) => mentions(member.type_en, t) || mentions(member.gloss_en, t));
  const own = figureHeight(id);
  return tall && own < 2 ? own * 1.35 : own;
}

// Items --------------------------------------------------------------------------------------

/** What casting reads of a scene's item. */
export interface ItemLike {
  gloss_en: string;
  function: string;
}

export interface ItemCast {
  /** The library model it stands as, or a person built in code, as `made:ID`. */
  id: string;
  /** Set when the item names an animal or a person: it stands as that figure, of that kind. */
  figure: CastMember | null;
  /** Whether a tag named it in its gloss, or it is the stand-in for its function. */
  by: "gloss" | "stand-in";
}

/** The models an item can be cast as: the library's items, and the setting props that declare item functions. */
export const ITEM_MODELS: readonly LibraryAsset[] = ASSETS.filter((a) => a.category === "item" || (a.category !== "character" && a.item_functions.length > 0));

/** The library's generic stand-in for an item, a glowing crystal, for a function it has no stand-in for. */
export const GENERIC_ITEM = "item_glowing_crystal";

// A few plurals the endings below don't reach.
const IRREGULAR: Record<string, string> = {
  men: "man",
  women: "woman",
  children: "child",
  oxen: "ox",
  geese: "goose",
  mice: "mouse",
  lice: "louse",
  teeth: "tooth",
  feet: "foot",
};

/** A word and the singulars it may stand for: "berries" may be "berry", "loaves" a "loaf". */
export function forms(word: string): string[] {
  const out = new Set([word]);
  const irregular = IRREGULAR[word];
  if (irregular) out.add(irregular);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) {
    out.add(word.slice(0, -1));
    if (word.endsWith("es")) out.add(word.slice(0, -2));
    if (word.endsWith("ies")) out.add(`${word.slice(0, -3)}y`);
    if (word.endsWith("ves")) {
      out.add(`${word.slice(0, -3)}f`);
      out.add(`${word.slice(0, -3)}fe`);
    }
  }
  return [...out];
}

/**
 * The words of a text, each with the singulars it may stand for. A hyphenated word stays one, and
 * stands for its last part too: "ox-hide" is a hide, and "food-bearing" no participle.
 */
export function wordForms(text: string): string[][] {
  // A plural's possessive, "the wolves' den", reads as "the wolves's den" does.
  const possessive = text.toLowerCase().replace(/s['’](?=\s|$)/g, "s s");
  return (possessive.match(/[a-zõäöü]+(?:-[a-zõäöü]+)*/g) ?? []).map((w) => {
    const last = w.slice(w.lastIndexOf("-") + 1);
    return last === w ? forms(w) : [w, ...forms(last)];
  });
}

/**
 * Each place `tag` appears in `text` as whole words, as the indices of its first and last word, and
 * whether every word is as written rather than a plural standing for its singular.
 */
export function findTag(text: readonly string[][], tag: string): { first: number; last: number; exact: boolean }[] {
  const t = words(tag);
  const found: { first: number; last: number; exact: boolean }[] = [];
  if (t.length === 0) return found;
  for (let i = 0; i + t.length <= text.length; i++) {
    if (t.every((w, j) => text[i + j]!.includes(w))) found.push({ first: i, last: i + t.length - 1, exact: t.every((w, j) => text[i + j]![0] === w) });
  }
  return found;
}

/** Words that end the noun an item's gloss names: "bag of oats", "a basket with eggs", "a pipe that calls horses". */
const HEAD_ENDS = new Set([
  ...["of", "with", "for", "from", "in", "on", "at", "under", "by", "to", "and", "or", "as", "after", "before"],
  ...["into", "inside", "behind", "beneath", "beside", "near", "over", "through", "without", "full", "being"],
  ...["around", "across", "along", "among", "upon", "onto", "toward", "towards", "against", "between", "within", "beyond", "like"],
  ...["that", "which", "who", "whom", "whose", "where", "when"],
]);

/** Words for an amount of something, which name what follows "of": "a pair of mittens" are mittens. */
const AMOUNTS = new Set(["pair", "couple", "piece", "bit", "slice", "lump", "handful", "bunch", "heap", "pile", "lot", "kind", "sort", "half", "part", "drop", "scrap"]);

/** Words before a noun that say which or how many, so a participle can't follow them: "the circling hawk". */
const DETERMINERS = new Set([
  ...["the", "a", "an", "his", "her", "its", "their", "my", "your", "our", "this", "these", "those", "some", "any", "each", "every", "no"],
  ...["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "twelve", "many", "several"],
]);

/** Participles that don't end in -ed or -ing. */
const PARTICIPLES = new Set([
  ...["found", "made", "given", "brought", "taken", "hidden", "thrown", "shown", "broken", "left", "sent", "kept", "held", "put"],
  ...["cut", "used", "worn", "sewn", "woven", "stolen", "grown", "drawn", "eaten", "laid", "lost", "bought", "sold", "told", "set"],
  ...["stuck", "caught", "hung", "struck", "bound", "spun", "wound", "dug", "fed", "led", "won", "torn", "frozen", "chosen", "shot"],
  ...["burnt", "spent", "lent", "paid", "got", "gotten", "done", "seen", "known", "fallen", "risen", "ridden", "written", "baked"],
]);

/** Nouns that end in -ing, besides those the library's tags name, such as a ring. */
const ING_NOUNS = new Set(["thing", "wing", "sling", "clothing", "stocking", "earring", "offering", "bedding", "building", "pudding", "herring", "dumpling", "sapling", "duckling", "gosling", "lining", "wedding", "evening", "morning", "nothing", "something"]);

/** Every word of the tags of the library and of who can be cast, which are nouns. */
const TAG_WORDS = new Set([...ASSETS, ...CAST].flatMap((a) => a.tags.flatMap(words)));

/** An adverb in -ly, such as "freshly" or "newly". */
function isAdverb(w: string): boolean {
  return w.length > 4 && w.endsWith("ly");
}

/**
 * Whether the word at `i` starts a participle's phrase, which says what the noun before it does or
 * had done to it: "a crate holding soldiers", "a ring given to the bride". Not after a
 * determiner or a possessive ("the circling hawk", "the wolves' hidden den"), or after an adverb that
 * follows one ("a badly torn red cloak"), and not before one last singular noun, which it qualifies
 * ("a golden spinning wheel"). Nouns ending in -ing are nouns.
 */
function startsParticiple(text: readonly string[][], i: number): boolean {
  const w = text[i]![0]!;
  if (i === 0 || i + 1 >= text.length || w.includes("-")) return false;
  // After a determiner or a possessive it qualifies a noun, and before a possessive it is one.
  if (DETERMINERS.has(text[i - 1]![0]!) || text[i - 1]![0] === "s" || text[i + 1]![0] === "s") return false;
  // An adverb that opens the noun's phrase qualifies the participle, and both the noun: "a freshly baked loaf".
  if (isAdverb(text[i - 1]![0]!) && (i === 1 || DETERMINERS.has(text[i - 2]![0]!))) return false;
  const looks = PARTICIPLES.has(w) || (w.length >= 5 && (w.endsWith("ing") || w.endsWith("ed")));
  if (!looks || text[i]!.some((f) => ING_NOUNS.has(f) || TAG_WORDS.has(f))) return false;
  const next = text[i + 1]!;
  const lastSingular = i + 2 === text.length && next.length === 1 && !HEAD_ENDS.has(next[0]!) && !IRREGULAR[next[0]!];
  return !lastSingular;
}

/**
 * The index of the noun a gloss names, its head: the last word before "of", "with", a participle
 * and the like, so "the miller's sack of flour" is a sack, "the fox's tail" a tail, not a fox, and
 * "a letter inviting the miller" a letter. After an amount, such as "a piece of", the head is what
 * follows.
 */
export function headIndex(text: readonly string[][]): number {
  let from = 0;
  for (;;) {
    const end = text.findIndex((w, i) => i > from && (HEAD_ENDS.has(w[0]!) || startsParticiple(text, i)));
    let head = (end === -1 ? text.length : end) - 1;
    // An adverb before a participle belongs to its phrase: "a sword newly forged by the smith".
    if (end !== -1 && head > from && isAdverb(text[head]![0]!) && !HEAD_ENDS.has(text[end]![0]!)) head--;
    const amount = head >= 0 && text[head]!.some((f) => AMOUNTS.has(f));
    if (!amount || end === -1 || text[end]![0] !== "of" || end + 1 >= text.length) return head;
    from = end + 1;
  }
}

/**
 * How well a model's tags name an item: a tag that names its head counts most, and a tag after the
 * head less, as "a crust of bread" is bread to look at. A tag before the head names what it is made
 * of or whose it is, not what it is, so it doesn't count: a glass tower is no cup. A longer tag
 * beats a shorter one, and a tag as written beats one a plural stands for, so "spirits" to drink
 * are not a spirit. Zero when no tag counts.
 */
function tagScore(tags: readonly string[], text: readonly string[][], head: number, headOnly: boolean): number {
  let best = 0;
  for (const tag of tags) {
    for (const at of findTag(text, tag)) {
      const length = at.last - at.first + 1 - (at.exact ? 0 : 0.25);
      if (at.first <= head && head <= at.last) best = Math.max(best, 20 + length);
      else if (!headOnly && at.first > head) best = Math.max(best, 10 + length);
    }
  }
  return best;
}

/**
 * The stand-in for an item function: of the library's stand-ins that declare it, the one that lists
 * it first, ties going to the manifest's order, so the tool's stand-in is the shovel rather than the
 * bell. The generic stand-in for a function none declares.
 */
export function itemStandIn(fn: string, models: readonly LibraryAsset[] = ITEM_MODELS): string {
  let best: { id: string; rank: number } | null = null;
  for (const m of models) {
    if (!m.stand_in) continue;
    const rank = m.item_functions.indexOf(fn);
    if (rank !== -1 && (!best || rank < best.rank)) best = { id: m.id, rank };
  }
  return best?.id ?? GENERIC_ITEM;
}

/**
 * The model for a scene's item, as Jaan scoped it on 8 December 2026. An item whose head noun names
 * an animal or a person stands as that figure, of its kind, unless an item's tag names it better.
 * Otherwise the library's items and the setting props that declare item functions are matched by
 * their tags in the gloss. Declaring the item's function counts for less than any word of a tag,
 * but for more than whether a tag names the word as written or a plural's singular: those that
 * declare it win a tie, and a match that differs only in that form. Ties after that go to the
 * manifest's order. When no tag names it, it stands as the stand-in for its function.
 */
export function castItem(item: ItemLike, models: readonly LibraryAsset[] = ITEM_MODELS, figures: readonly Castable[] = CAST): ItemCast {
  const text = wordForms(item.gloss_en);
  const head = headIndex(text);
  let figure: { f: Castable; score: number } | null = null;
  for (const f of figures) {
    const score = tagScore(f.tags, text, head, true);
    if (score > 0 && (!figure || score > figure.score)) figure = { f, score };
  }
  let best: { id: string; score: number } | null = null;
  let named = 0;
  for (const m of models) {
    const name = tagScore(m.tags, text, head, false);
    if (name === 0) continue;
    named = Math.max(named, name);
    const score = name + (m.item_functions.includes(item.function) ? 0.5 : 0);
    if (!best || score > best.score) best = { id: m.id, score };
  }
  if (figure && figure.score >= named) {
    const kind = figure.f.character_kinds[0] ?? "human";
    const type = text[head]?.[0] ?? item.gloss_en;
    return { id: figure.f.id, figure: { type_en: type, gloss_en: item.gloss_en, kind, role: "other" }, by: "gloss" };
  }
  if (best) return { id: best.id, figure: null, by: "gloss" };
  return { id: itemStandIn(item.function, models), figure: null, by: "stand-in" };
}

/**
 * The size an item's model is scaled to, in metres: its height, or its length or width where that
 * is greater, as for a staff that lies on the ground. The packs differ in units, and small things
 * are kept large enough to read from the isometric camera, about the size of the smallest animals.
 * Claude's choice, to revisit.
 */
export const ITEM_SIZES: Readonly<Record<string, number>> = {
  // The library's items.
  item_bell_hand: 0.45,
  item_apple_red: 0.35,
  item_wood_log: 1.0,
  item_axe_hand: 0.9,
  item_shovel_tool: 1.3,
  item_iron_pot: 0.7,
  item_wooden_staff_paddle: 1.5,
  item_roasted_meat: 0.5,
  item_bottle_brown: 0.5,
  item_food_plate: 0.5,
  item_cloth_sack: 0.65,
  item_wooden_barrel: 0.9,
  item_wooden_box: 0.55,
  item_wooden_chest: 0.85,
  item_iron_sword: 1.0,
  item_wooden_club: 0.9,
  item_iron_dagger: 0.55,
  item_wooden_bow: 1.1,
  item_iron_spear: 1.7,
  item_treasure_chest_gold: 0.85,
  item_gold_ingots: 0.5,
  item_coin_stack: 0.45,
  item_golden_chalice: 0.45,
  item_royal_crown: 0.45,
  item_wrapped_gift: 0.5,
  item_silver_necklace: 0.45,
  item_lit_candle: 0.45,
  item_gold_ring: 0.4,
  item_iron_key: 0.45,
  item_small_pouch: 0.4,
  item_traveller_pack: 0.7,
  item_leather_tunic: 0.8,
  item_iron_helm: 0.5,
  item_leather_glove: 0.45,
  item_grain_sheaf: 0.8,
  item_rough_mineral: 0.55,
  item_iron_padlock: 0.45,
  item_iron_trap: 0.8,
  item_white_bone: 0.6,
  item_rolled_scroll: 0.5,
  item_glowing_crystal: 0.6,
  item_bound_book: 0.45,
  // The setting props that declare item functions, smaller than they would stand in a set, so
  // that they keep near their place beside the subject, 0.7 m from the next item.
  house_door_wooden: 1.6,
  house_fence_wooden: 1.3,
  house_hay_bale: 0.9,
  house_bed_single: 1.6,
  house_wardrobe_drawer: 1.4,
  castle_wall_stone: 1.6,
  castle_iron_bars: 1.5,
  castle_barrier_stone: 1.6,
  forest_broadleaf_tree: 2.2,
  forest_bush_berries: 1.1,
  forest_fallen_log_moss: 1.6,
  forest_rock_moss: 0.9,
  forest_mushrooms: 0.45,
  forest_campfire_lit: 0.8,
  road_wooden_cart: 1.4,
  road_roadside_boulder: 0.9,
  water_rowboat: 1.8,
  water_shore_rock: 1.1,
};

export function itemSize(id: string): number {
  return ITEM_SIZES[id] ?? 0.6;
}

/** The model a figure on the stage stands as: a figure of the library, a person built in code, as `made:ID`, or a prop that stands still. */
export type StageModel = { as: "figure"; id: string; kind: string; height: number } | { as: "prop"; id: string; size: number };

/** The model for a cast member or an item on the stage, and the size it is scaled to. */
export function modelFor(placed: { member?: CastMember; item?: ItemLike }): StageModel | null {
  if (placed.member) {
    const id = castFigure(placed.member);
    return { as: "figure", id, kind: placed.member.kind, height: heightFor(id, placed.member) };
  }
  if (placed.item) {
    const cast = castItem(placed.item);
    if (cast.figure) return { as: "figure", id: cast.id, kind: cast.figure.kind, height: heightFor(cast.id, cast.figure) };
    return { as: "prop", id: cast.id, size: itemSize(cast.id) };
  }
  return null;
}
