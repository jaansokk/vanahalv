// The asset gallery of developer mode: every model of the asset library's manifest, the heritage
// assets and every backdrop, with what the gallery shows of each, its filters and the framing of
// its orbit camera. Pure, so it can be tested.

import manifest from "../../assets/library/manifest.v1.json";
import { backdropTimeUrl } from "./assets";
import { DREAM_PLATE, LEVEL_PLATES, PLATES, SETTINGS, type Setting } from "./backdrops";
import { TIME_LABELS, TIMES_OF_DAY, type TimeOfDay } from "./timeOfDay";
import { ITEM_MODELS, figureHeight, itemSize, type MutedTone } from "./casting";
import { CODE_LICENCE, HERITAGE, HERITAGE_STATUS } from "./heritage";
import { WALK_INS, type WalkIn } from "./walkIn";
import { COVERING_ABOUT } from "./walkIn/coverings/sources";
import { changesOf } from "./walkIn/credits";
import { HIDING_CHOICES, hidingSize } from "./hidingPlaces";
import { PEOPLE, STATUS, THINGS, statesOf } from "./made/catalogue";
import type { MadeAbout } from "./made/contract";

export type Collection = "library" | "heritage" | "made" | "backdrops";

export const CATEGORIES = ["character", "building", "prop", "foliage", "terrain", "item", "pattern", "backdrop"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  character: "Characters",
  building: "Buildings",
  prop: "Props",
  foliage: "Foliage",
  terrain: "Terrain",
  item: "Items",
  pattern: "Textile patterns",
  backdrop: "Backdrops",
};

export const COLLECTION_LABELS: Record<Collection, string> = {
  library: "Asset library",
  heritage: "Heritage",
  made: "Built for levels",
  backdrops: "Backdrops",
};

/** Where an asset comes from: a title, its creator, and a link where there is one. */
export interface Credit {
  title: string;
  creator: string | null;
  url: string | null;
}

export interface GalleryEntry {
  id: string;
  name: string;
  collection: Collection;
  category: Category;
  /** The scene settings it belongs to, which the setting filter reads. */
  settings: readonly Setting[];
  /** A library model's path under assets/library/, or a backdrop's plate id. Null for heritage. */
  path: string | null;
  /** A figure's character kinds, which pick its muted material. Empty for anything else. */
  kinds: readonly string[];
  /** Null where its credits state none. */
  licence: { name: string; url: string | null } | null;
  sources: readonly Credit[];
  /** The photos and videos a model made for the game follows. */
  follows: readonly Credit[];
  changes: string | null;
  /** A review it waits on, for the heritage and the made assets. */
  status: string | null;
  /** What a made asset can be shown in: a thing's states, or a person's movements, the first of them how it starts. */
  shows: readonly { id: string; label: string }[];
}

interface ManifestAsset {
  id: string;
  name: string;
  path: string;
  category: Exclude<Category, "backdrop" | "pattern">;
  settings: Setting[];
  character_kinds: string[];
  licence: { name: string; url: string };
  sources: { title: string; creator: string; source_url: string }[];
  changes: string;
}

/** What a source's title starts with when a model follows it and holds nothing of it. */
const REFERENCE = "Reference: ";
const credit = (s: ManifestAsset["sources"][number]): Credit => ({ title: s.title.replace(REFERENCE, ""), creator: s.creator, url: s.source_url });

const library: GalleryEntry[] = (manifest.assets as ManifestAsset[]).map((a) => ({
  id: a.id,
  name: a.name,
  collection: "library",
  category: a.category,
  settings: a.settings,
  path: a.path,
  kinds: a.character_kinds,
  licence: { name: a.licence.name, url: a.licence.url },
  sources: a.sources.filter((s) => !s.title.startsWith(REFERENCE)).map(credit),
  follows: a.sources.filter((s) => s.title.startsWith(REFERENCE)).map(credit),
  changes: a.changes,
  status: null,
  shows: [],
}));

const heritage: GalleryEntry[] = HERITAGE.map((h) => ({
  id: h.id,
  name: h.name,
  collection: "heritage",
  category: h.category,
  settings: h.settings,
  path: null,
  kinds: [],
  licence: h.licence,
  sources: h.references.map((r) => ({
    title: `${h.made === "crop" ? "Cropped from" : "Shape reference"}: ${r.title} (${r.licence})`,
    creator: r.creator,
    url: r.url,
  })),
  follows: [],
  changes: h.changes,
  status: HERITAGE_STATUS,
  shows: [],
}));

const aboutMade = (a: MadeAbout) => ({
  id: a.id,
  name: a.name,
  collection: "made" as const,
  settings: a.settings,
  path: null,
  licence: CODE_LICENCE,
  sources: a.references.map((r) => ({ title: `Follows: ${r.title}, ${r.year}. ${r.collection} (${r.licence}). Taken from it: ${r.took}`, creator: r.maker, url: r.url })),
  follows: [],
  changes: [a.changed && `Changed: ${a.changed}`, a.guessed && `Guessed: ${a.guessed}`].filter(Boolean).join(" "),
  status: a.status ?? STATUS,
});

/** The things, places and people built in code for levels (./made). */
const made: GalleryEntry[] = [
  ...PEOPLE.map((p) => ({ ...aboutMade(p), category: "character" as const, kinds: [p.kind], shows: Object.entries(p.moves).map(([id, m]) => ({ id, label: m.label })) })),
  ...THINGS.map((t) => ({ ...aboutMade(t), category: t.category, kinds: [], shows: Object.entries(statesOf(t)).map(([id, s]) => ({ id, label: s.label })) })),
];
// The buildings Elli can walk into, each with the credits its own file gives (./walkIn/).
const walkIns: GalleryEntry[] = WALK_INS.flatMap((b) =>
  b.about
    ? [
        {
          id: b.id,
          name: b.about.name,
          collection: "heritage" as const,
          category: "building" as const,
          settings: [...b.about.settings],
          path: null,
          kinds: [],
          licence: { name: "Apache-2.0, as the project's code", url: "https://www.apache.org/licenses/LICENSE-2.0" },
          sources: [
            ...b.about.references.map((r) => ({ title: `Shape reference: ${r.title} (${r.licence}): ${r.took}`, creator: r.creator, url: r.url })),
            ...(b.coverings ?? []).flatMap((c) => COVERING_ABOUT[c].references.map((r) => ({ title: `Shape reference for its ${c} roof: ${r.title} (${r.licence}): ${r.took}`, creator: r.creator, url: r.url }))),
          ],
          follows: [],
          changes: `${b.about.follows} ${changesOf(b.about)}`,
          status: HERITAGE_STATUS,
          shows: [],
        },
      ]
    : [],
);

/** The building to walk into that an entry shows, or null for any other. */
export function walkInOf(entry: GalleryEntry): WalkIn | null {
  return WALK_INS.find((b) => b.about && b.id === entry.id) ?? null;
}

// The model that painted each plate, as assets/backdrops/CREDITS.md records. Jaan picked the
// sunburst image for every plate but the night sky. Claude picked the sunburst image for the levels' plates.
const painter = (plate: string) => (plate === DREAM_PLATE ? "gpt-image-2.6-flare" : "gpt-image-2.6-sunburst");

const levels = new Set(LEVEL_PLATES.map((p) => p.id));
const painted = (plate: string) => (levels.has(plate) ? "27 December 2026" : "1 December 2026");

const backdrop = (id: string, name: string, settings: Setting[]): GalleryEntry => ({
  id,
  name,
  collection: "backdrops",
  category: "backdrop",
  settings,
  path: id,
  kinds: [],
  // The backdrops' credits record the model, the prompt and the reference photos, but no licence.
  licence: null,
  sources: [{ title: `Painted by ${painter(id)} from a prompt, ${painted(id)}. Prompt and references: assets/backdrops/CREDITS.md`, creator: null, url: null }],
  follows: [],
  changes: null,
  status: null,
  shows: [],
});

// Each plate's variants for the times of day, repainted from the plate, where one was kept.
const variant = (p: (typeof PLATES)[number], time: TimeOfDay): GalleryEntry => ({
  ...backdrop(`${p.id}.${time}`, `${p.label}, ${TIME_LABELS[time].toLowerCase()}`, [p.setting]),
  path: `${time}/${p.id}`,
  sources: [{ title: `Repainted from the plate for its time of day by gpt-image-2.6-sunburst, ${levels.has(p.id) ? painted(p.id) : "9 December 2026"}. Prompt: assets/backdrops/CREDITS.md`, creator: null, url: null }],
});

const plates = [...PLATES, ...LEVEL_PLATES];
const backdrops: GalleryEntry[] = [
  ...plates.map((p) => backdrop(p.id, p.label, [p.setting])),
  ...plates.flatMap((p) => TIMES_OF_DAY.filter((t) => backdropTimeUrl(p.id, t)).map((t) => variant(p, t))),
  backdrop(DREAM_PLATE, "Night sky, the dream's", []),
];

/** Everything the gallery shows: the library in the manifest's order, the heritage assets, the buildings to walk into, the made assets, then the backdrops. */
export const GALLERY: readonly GalleryEntry[] = [...library, ...heritage, ...walkIns, ...made, ...backdrops];

export function findEntry(id: string | null, entries: readonly GalleryEntry[] = GALLERY): GalleryEntry | null {
  return entries.find((e) => e.id === id) ?? null;
}

export interface GalleryFilter {
  category: Category | "all";
  setting: Setting | "all";
}

export const ALL: GalleryFilter = { category: "all", setting: "all" };

/** The entries of a category that belong to a setting, in the gallery's order. */
export function filterGallery(entries: readonly GalleryEntry[], filter: GalleryFilter): GalleryEntry[] {
  return entries.filter(
    (e) => (filter.category === "all" || e.category === filter.category) && (filter.setting === "all" || e.settings.includes(filter.setting)),
  );
}

export function isCategory(value: string): value is Category {
  return (CATEGORIES as readonly string[]).includes(value);
}

export function isSetting(value: string): value is Setting {
  return (SETTINGS as readonly string[]).includes(value);
}

/**
 * Which of the muted materials (src/world/libraryModel.ts) an entry shows in, as a scene shows it.
 * A figure takes its first kind's, as a cast member of that kind would, and an item the items'.
 * Anything else takes the props', as the hiding place does. A setting prop that a scene casts as an
 * item shows there in the items' material, and the heritage props in their own wood.
 */
export function mutedTone(entry: GalleryEntry): MutedTone {
  if (entry.category === "character") {
    const kind = entry.kinds[0];
    return kind === "animal" || kind === "supernatural" ? kind : "human";
  }
  return entry.category === "item" ? "item" : "prop";
}

/**
 * Whether the game's pane shows an entry in a muted material. A textile pattern keeps its own
 * colours there, under the scene's light: the Seto red, white and black belong to dress as its own
 * colours, and muted it would show nothing of itself. A building to walk into and a made thing or
 * place keep their own surfaces, as a level shows them, and a made person is muted like the rest of
 * the cast.
 */
export function mutes(entry: GalleryEntry): boolean {
  return entry.category !== "pattern" && walkInOf(entry) === null && !(entry.collection === "made" && entry.category !== "character");
}

const ITEM_IDS = new Set(ITEM_MODELS.map((m) => m.id));

/** What a scene scales a library model to, in the gallery's words: as a figure, an item or a hiding place. */
export function sceneSizes(entry: GalleryEntry): string[] {
  if (entry.collection !== "library") return [];
  if (entry.category === "character") return [`In a scene: scaled to ${figureHeight(entry.id).toFixed(2)} m tall, or 1.35 times that for a giant`];
  const lines: string[] = [];
  if (ITEM_IDS.has(entry.id)) lines.push(`As an item: scaled to ${itemSize(entry.id).toFixed(2)} m at its largest`);
  if (HIDING_CHOICES.has(entry.id)) lines.push(`As a hiding place: scaled to ${hidingSize(entry.id).toFixed(2)} m at its largest`);
  return lines;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Where the orbit camera starts: in front of the model, to its right and a little above. */
export const VIEW_DIRECTION: Vec3 = (() => {
  const d = { x: 0.55, y: 0.38, z: 1 };
  const n = Math.hypot(d.x, d.y, d.z);
  return { x: d.x / n, y: d.y / n, z: d.z / n };
})();

/**
 * How far from the middle of a model's bounds the camera stands to fit them in a view `fov`
 * degrees high and `aspect` times as wide as it is high.
 */
export function fitDistance(min: Vec3, max: Vec3, fov: number, aspect = 1): number {
  const radius = Math.max(Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2, 0.05);
  // A view narrower than it is high fits less across than up and down.
  const half = Math.atan(Math.tan((fov * Math.PI) / 360) * Math.min(1, aspect));
  return (radius / Math.sin(half)) * 1.1;
}

/**
 * The orbit camera's start for a model whose bounds run from `min` to `max`: it looks at the
 * middle of the bounds from far enough to fit them in a view `fov` degrees high and `aspect` times
 * as wide as it is high, with near and far planes that suit the model's size.
 */
export function framing(min: Vec3, max: Vec3, fov: number, aspect = 1): { position: Vec3; target: Vec3; near: number; far: number } {
  const target = { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 };
  const distance = fitDistance(min, max, fov, aspect);
  return {
    position: {
      x: target.x + VIEW_DIRECTION.x * distance,
      y: target.y + VIEW_DIRECTION.y * distance,
      z: target.z + VIEW_DIRECTION.z * distance,
    },
    target,
    near: distance / 100,
    far: distance * 100,
  };
}

/** A model's size, width × height × depth, in the units it comes in, read as metres. */
export function sizeLabel(min: Vec3, max: Vec3): string {
  const f = (n: number) => (n >= 10 ? n.toFixed(1) : n.toFixed(2));
  return `${f(max.x - min.x)} × ${f(max.y - min.y)} × ${f(max.z - min.z)} m`;
}
