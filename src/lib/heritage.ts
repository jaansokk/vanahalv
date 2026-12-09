// The heritage assets for Seto scenes: what each is, where it belongs, and its credits, as
// assets/heritage/CREDITS.md records them. The shapes are built in code, in
// src/world/HeritageProps.tsx. They show in the clearing with ?heritage, and in the asset gallery.
// They are pending Kaisa Langer's review, so they are never used on villains.

import type { Setting } from "./backdrops";

export interface HeritageSource {
  title: string;
  creator: string;
  url: string | null;
  licence: string;
}

export interface HeritageAsset {
  id: string;
  name: string;
  category: "prop" | "building";
  /** Where it may stand until the review: houses and yards. */
  settings: readonly Setting[];
  /** The licence of the code that builds it. */
  licence: { readonly name: string; readonly url: string };
  /** What the shape was taken from. Empty while it waits for a source. */
  references: readonly HeritageSource[];
  changes: string;
}

const CODE_LICENCE = { name: "Apache-2.0, as the project's code", url: "https://www.apache.org/licenses/LICENSE-2.0" };

/** The status every heritage asset carries until it has been reviewed. */
export const HERITAGE_STATUS = "Pending Kaisa Langer's review. Never used on villains.";

const WOMEN_POUNDING: HeritageSource = {
  title: "Naiset survomassa kisuja (1913, inscribed 1912), National Museum of Finland, Finnish Heritage Agency",
  creator: "Armas Otto Väisänen",
  url: "https://commons.wikimedia.org/wiki/File:Naiset_survomassa_kisuja.tif",
  licence: "CC BY 4.0",
};

const SHAPES_ONLY = "Built in code from the game's wood surface. Shapes only, simplified. No image is copied.";

/** The heritage assets, in the order the gallery lists them. */
export const HERITAGE = [
  {
    id: "heritage_mortar",
    name: "Mortar and pestle",
    category: "prop",
    settings: ["house", "yard"],
    licence: CODE_LICENCE,
    references: [WOMEN_POUNDING],
    changes: SHAPES_ONLY,
  },
  {
    id: "heritage_tub",
    name: "Staved tub",
    category: "prop",
    settings: ["house", "yard"],
    licence: CODE_LICENCE,
    references: [WOMEN_POUNDING],
    changes: SHAPES_ONLY,
  },
  {
    id: "heritage_bucket",
    name: "Staved bucket",
    category: "prop",
    settings: ["house", "yard"],
    licence: CODE_LICENCE,
    references: [WOMEN_POUNDING],
    changes: SHAPES_ONLY,
  },
  {
    id: "heritage_chest",
    name: "Board chest",
    category: "prop",
    settings: ["house", "yard"],
    licence: CODE_LICENCE,
    references: [],
    changes: "Built in code from the game's wood surface. Its shape reference is still to be confirmed.",
  },
] as const satisfies readonly HeritageAsset[];

export type HeritageId = (typeof HERITAGE)[number]["id"];
