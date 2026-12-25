// The heritage assets for Seto scenes: what each is, where it belongs, and its credits, as
// assets/heritage/CREDITS.md records them. The props and buildings are built in code, in
// src/world/HeritageProps.tsx and src/world/HeritageBuildings.tsx. The textile patterns are cropped
// from photographs, in assets/heritage/patterns/, and shown by src/world/HeritagePatterns.tsx.
// They show with ?heritage, and in the asset gallery. They are pending Kaisa Langer's review, so
// they are never used on villains.

import type { Setting } from "./backdrops";
import { COVERING_ABOUT } from "./walkIn/coverings/sources";

export interface HeritageSource {
  title: string;
  creator: string;
  url: string | null;
  licence: string;
}

export interface HeritageAsset {
  id: string;
  name: string;
  category: "prop" | "building" | "pattern";
  /** Where it may stand until the review. A pattern belongs to dress, not to a setting. */
  settings: readonly Setting[];
  /** Its licence: the code's for what is built in code, the photograph's for a pattern cropped from one. */
  licence: { readonly name: string; readonly url: string };
  /** How it was made from its sources: a shape built in code after them, or cropped from a photograph. */
  made: "shape" | "crop";
  /** What the shape was taken from, or the photograph it was cropped from. Empty while it waits for a source. */
  references: readonly HeritageSource[];
  changes: string;
}

/** A textile pattern: its image in assets/heritage/patterns/, and the size one tile of it covers on the textile. */
export interface HeritagePattern extends HeritageAsset {
  category: "pattern";
  made: "crop";
  file: string;
  /** Metres along the band and across it. */
  tile: { readonly along: number; readonly across: number };
  /** Whether that size is measured on the source, or estimated. */
  measured: boolean;
}

/** What is built in code here is under the code's licence, whatever it follows. */
export const CODE_LICENCE = { name: "Apache-2.0, as the project's code", url: "https://www.apache.org/licenses/LICENSE-2.0" };

/** The status every heritage asset carries until it has been reviewed. */
export const HERITAGE_STATUS = "Pending Kaisa Langer's review. Never used on villains.";

const WOMEN_POUNDING: HeritageSource = {
  title: "Naiset survomassa kisuja (1913, inscribed 1912), National Museum of Finland, Finnish Heritage Agency",
  creator: "Armas Otto Väisänen",
  url: "https://commons.wikimedia.org/wiki/File:Naiset_survomassa_kisuja.tif",
  licence: "CC BY 4.0",
};

const HOUSE_FROM_THE_YARD: HeritageSource = {
  title: "House from the yard, SUK127:84 (Setomaa, 1912), National Museum of Finland, Finnish Heritage Agency",
  creator: "Armas Otto Väisänen",
  url: "https://commons.wikimedia.org/wiki/File:House_from_the_yard_SUK127_84.jpg",
  licence: "CC BY 4.0",
};

const TSANGU_FARM: HeritageSource = {
  title: "People on the Tsängu farm, SUK127:49 (Tuplova, 1912), National Museum of Finland, Finnish Heritage Agency",
  creator: "Armas Otto Väisänen",
  url: "https://commons.wikimedia.org/wiki/File:People_on_the_Ts%C3%A4ngu_farm_(SUK127-49).jpg",
  licence: "CC BY 4.0",
};

const indreko = (title: string, accession: string, record: string): HeritageSource => ({
  title: `${title}, ${accession} (drawing, 1924), Eesti Rahva Muuseum`,
  creator: "Richard Indreko",
  url: `https://www.muis.ee/museaalview/${record}`,
  licence: "CC BY-NC 4.0",
});

/** What the buildings' thatch follows: the covering of ./walkIn/, which they share. */
const THATCH: readonly HeritageSource[] = COVERING_ABOUT.thatch.references.map((r) => ({ title: `${r.title}, for the thatch`, creator: r.creator, url: r.url!, licence: r.licence }));

const SHAPES_ONLY = "Built in code from the game's wood surface. Shapes only, simplified. No image is copied.";
const BUILT =
  "Built in code from the game's log, board, thatch and stone surfaces. Shapes only, simplified, with no carved or painted ornament. No image is copied.";
const AS_PHOTOGRAPHED = "Colours and weave as photographed, not redrawn.";

/** The heritage assets, in the order the gallery lists them. */
export const HERITAGE = [
  {
    id: "heritage_mortar",
    name: "Mortar and pestle",
    category: "prop",
    settings: ["house", "yard"],
    licence: CODE_LICENCE,
    made: "shape",
    references: [WOMEN_POUNDING],
    changes: SHAPES_ONLY,
  },
  {
    id: "heritage_tub",
    name: "Staved tub",
    category: "prop",
    settings: ["house", "yard"],
    licence: CODE_LICENCE,
    made: "shape",
    references: [WOMEN_POUNDING],
    changes: SHAPES_ONLY,
  },
  {
    id: "heritage_bucket",
    name: "Staved bucket",
    category: "prop",
    settings: ["house", "yard"],
    licence: CODE_LICENCE,
    made: "shape",
    references: [WOMEN_POUNDING],
    changes: SHAPES_ONLY,
  },
  {
    id: "heritage_chest",
    name: "Board chest",
    category: "prop",
    settings: ["house", "yard"],
    licence: CODE_LICENCE,
    made: "shape",
    references: [],
    changes: "Built in code from the game's wood surface. Its shape reference is still to be confirmed.",
  },
  {
    id: "heritage_farmhouse",
    name: "Farmhouse",
    category: "building",
    settings: ["house", "yard", "village"],
    licence: CODE_LICENCE,
    made: "shape",
    references: [HOUSE_FROM_THE_YARD, TSANGU_FARM, indreko("Sillaotsa talu", "ERM EJ 14:1", "624359"), ...THATCH],
    changes: `${BUILT} The gallery's parapet is plain boards, and the windows have plain frames and shutters.`,
  },
  {
    id: "heritage_granary",
    name: "Granary",
    category: "building",
    settings: ["yard", "village"],
    licence: CODE_LICENCE,
    made: "shape",
    references: [indreko("M. Ruusi talu aida otsavaade", "ERM EJ 14:30", "628058"), ...THATCH],
    changes: `${BUILT} The drawing shows only the end with the door, so the sides and the back are plain log walls.`,
  },
  {
    id: "heritage_sauna",
    name: "Sauna",
    category: "building",
    settings: ["sauna", "yard"],
    licence: CODE_LICENCE,
    made: "shape",
    references: [indreko("Piirikivi talu saun", "ERM EJ 14:15", "624935"), ...THATCH],
    changes: `${BUILT} The drawing doesn't show the door, so it stands where the porch leads.`,
  },
  {
    id: "heritage_belt_pattern",
    name: "Belt pattern",
    category: "pattern",
    settings: [],
    licence: { name: "No known copyright restrictions, as its source (MuIS)", url: "https://www.muis.ee/museaalview/529475" },
    made: "crop",
    references: [
      {
        title: "kirivöö, ERM A 751:109 (Saatse parish, Setomaa, before 1935), Eesti Rahva Muuseum",
        creator: "Maria Hammas (weaver) and the Eesti Rahva Muuseum (photograph)",
        url: "https://www.muis.ee/museaalview/529475",
        licence: "No known copyright restrictions (MuIS)",
      },
    ],
    changes: `Cropped from the museum's photograph: a straight length of the belt, levelled by 0.17°, two repeats of its pattern between its edges, scaled to 1024 px wide. ${AS_PHOTOGRAPHED}`,
    file: "belt.jpg",
    // The belt is 3.0 cm wide. The crop spans 1434 by 399 px of a photograph of about 123 px to the centimetre.
    tile: { along: 0.1166, across: 0.0324 },
    measured: true,
  },
  {
    id: "heritage_shirt_pattern",
    name: "Shirt sleeve pattern",
    category: "pattern",
    settings: [],
    licence: { name: "CC BY 4.0, as its source", url: "https://creativecommons.org/licenses/by/4.0/" },
    made: "crop",
    references: [
      {
        title: "Seto female festive shirt (19th century, collected by A. O. Heikel in 1902), National Museum of Finland",
        creator: "National Museum of Finland",
        url: "https://commons.wikimedia.org/wiki/File:Seto_female_festive_shirt.jpg",
        licence: "CC BY 4.0",
      },
    ],
    changes: `Cropped from the photograph: the woven band on the right sleeve, turned 31.5° to level it, one repeat of its motifs, a star and a pair of hearts, over the band's full height. Not scaled. ${AS_PHOTOGRAPHED}`,
    file: "shirt-sleeve.jpg",
    // The photograph has no scale, so the band's height of 12 cm is an estimate.
    tile: { along: 0.0392, across: 0.12 },
    measured: false,
  },
] as const satisfies readonly (HeritageAsset | HeritagePattern)[];

type Entry = (typeof HERITAGE)[number];
type Of<C extends HeritageAsset["category"]> = Extract<Entry, { category: C }>;
export type HeritageId = Entry["id"];
export type HeritagePropId = Of<"prop">["id"];
export type HeritageBuildingId = Of<"building">["id"];
export type HeritagePatternId = Of<"pattern">["id"];

/** The textile patterns, in the gallery's order. */
export const PATTERNS: readonly Of<"pattern">[] = HERITAGE.filter((h): h is Of<"pattern"> => h.category === "pattern");

export function patternFor(id: HeritagePatternId): HeritagePattern {
  return PATTERNS.find((p) => p.id === id)!;
}
