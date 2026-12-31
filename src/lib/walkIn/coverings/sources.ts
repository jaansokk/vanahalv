// What each roof covering follows. A covering is made once and drawn on every building that takes
// it, so its sources are given here and not with a building: ../credits.ts writes them into
// assets/heritage/CREDITS.md, and the asset gallery shows them with each building.

import type { BuildingSource } from "../building";
import type { Covering } from "./index";

export interface CoveringAbout {
  references: readonly BuildingSource[];
  /** What no source shows, a sentence each. */
  guessed: readonly string[];
}

export const COVERING_ABOUT: Readonly<Record<Covering, CoveringAbout>> = {
  thatch: {
    references: [
      { title: "How a granary is thatched, ERM EJ 214:20, Truba, Petseri district", creator: "Hugo Kajara, 1960, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/680917", took: "poles tied along the roof, straw in courses that lap, and the edge cut straight." },
      { title: "Smoke cottage in Setomaa, ERM Fk 669:3", creator: "Viktor Reier, 1903, Estonian National Museum", licence: "CC BY 4.0", url: "https://www.muis.ee/museaalview/675284", took: "its soft, uneven steps, its rounded hips and its plain ridge." },
      { title: "Eaves and corner, ERM Fk 1214:106, Serga, Setomaa", creator: "Uudu Rips, 1952, Estonian National Museum", licence: "CC BY 4.0", url: "https://www.muis.ee/museaalview/712660", took: "how thick it is at the eaves and how it hangs over the poles." },
      { title: "Katuseraamat, a roofing handbook, p. 66", creator: "compiled by Joosep Metslang, 2016, Estonian Open Air Museum and Tammerraamat", licence: "Licence: none stated, © the museum and the authors", url: "https://media.voog.com/0000/0048/7241/files/katuseraamat_teabekogu.pdf#page=66", took: "flat stones, or turf with stones, on the ridge." },
      { title: "Thatch from below, ERM Fk 3105:4105, Lithuania", creator: "Ants Viires, 1969, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/4778750", took: "straw tied to its lowest pole with twists of straw." },
      { title: "A reed roof being laid, on the Estonian Folk Culture Centre's site, uploaded in March 2020", creator: "Maker not stated", licence: "Licence: none stated", url: "https://rahvakultuur.ee/wp-content/uploads/2020/03/Pillirookatuse-ehitamine-armatuurrauda-kasutades-scaled.jpg", took: "how crisp and straight single stalks look from near. It shows reed, not straw." },
      { title: "The roof of Lepiku-Mihkli, on the Estonian Folk Culture Centre's site, uploaded in March 2020", creator: "Maker not stated", licence: "Licence: none stated", url: "https://rahvakultuur.ee/wp-content/uploads/2020/03/Lepiku-Mihkli-2-scaled.jpg", took: "how fine the stalks look over a whole roof. It shows reed, not straw." },
    ],
    guessed: [],
  },
  shingle: {
    references: [
      { title: "Vanatalo house, verge and eaves from below, 1979, EVM N 263:63, Estonian Open Air Museum", creator: "Leon-Hannes Paiken", url: "https://www.muis.ee/museaalview/2917802", licence: "Licence: none stated", took: "laths and the undersides of the shingles seen from below, and the thin board along the verge." },
      { title: "Shingle roof of a cattle shed, Helme, 1962, EVM N 75:3, Estonian Open Air Museum", creator: "Gea Troska", url: "https://www.muis.ee/museaalview/2135688", licence: "Licence: none stated", took: "rows that lean by turns to the one side and the other, their uneven ends, and the board along the verge." },
      { title: "The same roof, its surface and ridge, 1962, EVM N 75:5, Estonian Open Air Museum", creator: "Gea Troska", url: "https://www.muis.ee/museaalview/2135692", licence: "Licence: none stated", took: "the top row that stands past the ridge." },
      { title: "Shingles going onto laths, exhibition in Tartu, 2008, ERM Fk 2922:11, Estonian National Museum", creator: "Merylin Suve", url: "https://www.muis.ee/museaalview/900594", licence: "CC BY 4.0", took: "how the rows overlap, and the straight edge at the eaves." },
      { title: "Shingle, in Katuseraamat, a handbook of roofs, pages 90 to 94", creator: "Ahto Raudoja, in a book compiled by Joosep Metslang", url: "https://media.voog.com/0000/0048/7241/files/katuseraamat_teabekogu.pdf#page=90", licence: "Licence: none stated", took: "pieces 10 to 12 cm wide, rows 19 cm apart, the lowest row 10 cm past its lath, and pieces cut to a point at a hip." },
    ],
    guessed: [],
  },
  plank: {
    references: [
      { title: "Kitchen and sauna of a farm on Muhu island, EVM N 231:40", creator: "Juta Saron, 1975, Estonian Open Air Museum", licence: "Licence: none stated", url: "https://www.muis.ee/museaalview/2872405", took: "the boards' width and tone, the dark lower layer in the gaps, and the uneven eave." },
      { title: "House in an Estonian village in Siberia, ERM Fk 2415:247", creator: "Arp Karm, 1991, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/891543", took: "the two layers, the side that runs past the ridge, and the wide gable with its poles seen from below." },
      { title: "Sauna of the Sepa farm, EVM RA 66", creator: "Maker not stated, Estonian Open Air Museum", licence: "Licence: none stated", url: "https://www.muis.ee/museaalview/1679851", took: "the poles' ends under the gable." },
    ],
    guessed: ["The two boards along each hip, where the boards of both slopes end."],
  },
};

/** What the snow on any of them follows (../roofSnow.ts). */
export const SNOW_ABOUT: CoveringAbout = {
  references: [
    { title: "File:Piiri kõrts talvel.JPG, an old inn at Vastseliina", creator: "Ivo Kruusamägi, 2008, Wikimedia Commons", licence: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Piiri_k%C3%B5rts_talvel.JPG", took: "how thin snow goes first along the ridge and high up, and holds in ragged patches lower down." },
    { title: "File:Võõpsu alevik 1921.jpg", creator: "Maker not stated, 1921, Wikimedia Commons", licence: "Public domain", url: "https://commons.wikimedia.org/wiki/File:V%C3%B5%C3%B5psu_alevik_1921.jpg", took: "roofs evenly white to their edges over dark walls." },
  ],
  guessed: ["How it lies on thatch, how deep it is and its edge at the eaves: no photo of a thatched roof under snow was found."],
};
