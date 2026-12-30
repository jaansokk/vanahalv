// The berry shrubs of a pine wood's floor: a blueberry's and a lingonberry's, with their berries on.

import { mulberry32 } from "../../random";
import type { MadeThing } from "../contract";
import { Leaves, plus, unit } from "../growing";
import { ball, merged, put, rod, type Drawn, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";

interface Kind {
  seed: number;
  stems: number;
  /** How high the tallest stem is, and how far out from the middle they are rooted. */
  tall: number;
  reach: number;
  leaf: readonly [long: number, wide: number];
  /** How many leaves are up a stem, and how many more in a ring at its tip. */
  up: number;
  ring: number;
  surfaces: { leaves: SurfaceId; stem: SurfaceId; berry: SurfaceId };
  berry: number;
  /** One stem in how many bears, and how many berries hang together there. */
  bears: number;
  together: number;
}

function shrub(k: Kind): Drawn[] {
  const random = mulberry32(k.seed);
  const leaves = new Leaves();
  const wood = [];
  const berries = [];
  for (let i = 0; i < k.stems; i++) {
    const a = i * 2.4 + random();
    const root = k.reach * Math.sqrt((i + 0.4) / k.stems);
    const foot: V3 = [Math.cos(a) * root, -0.01, Math.sin(a) * root];
    const high = k.tall * (1 - 0.4 * (root / k.reach) ** 2) * (0.75 + 0.35 * random());
    const bow = 0.05 + 0.07 * random();
    const tip: V3 = [foot[0] + Math.cos(a) * bow, high, foot[2] + Math.sin(a) * bow];
    const on = (t: number): V3 => [foot[0] + (tip[0] - foot[0]) * t * t, foot[1] + (tip[1] - foot[1]) * t, foot[2] + (tip[2] - foot[2]) * t * t];
    wood.push(rod(foot, on(0.55), 0.0045, 0.0035, 4), rod(on(0.55), tip, 0.0035, 0.002, 4));
    const leaf = (t: number, way: number, lift: number, tone: number) => {
      const out: V3 = [Math.cos(way), lift, Math.sin(way)];
      leaves.leaf(on(t), out, unit([out[0] * -0.35, 1, out[2] * -0.35]), k.leaf[0] * (0.8 + 0.4 * random()), k.leaf[1] * (0.85 + 0.3 * random()), tone * (0.85 + 0.3 * random()), 0.16);
    };
    for (let n = 0; n < k.up; n++) {
      const t = 0.32 + (0.62 * n) / k.up;
      leaf(t, a + n * 2.5 + random() * 0.6, 0.25 + 0.5 * random(), 0.55 + 0.5 * t);
    }
    for (let n = 0; n < k.ring; n++) leaf(1, a + (n / k.ring) * Math.PI * 2 + random() * 0.5, 0.55 + 0.4 * random(), 1.12);
    if (i % k.bears !== 0) continue;
    // They hang out from under the topmost leaves, on the side that faces out, where they show.
    const from = on(k.together > 1 ? 0.96 : 0.86);
    for (let n = 0; n < k.together; n++) {
      const way = a + (n - (k.together - 1) / 2) * 0.75;
      const at = plus(from, [Math.cos(way) * k.leaf[0] * 0.8, k.together > 1 ? 0.012 - 0.014 * (n % 2) : -0.004, Math.sin(way) * k.leaf[0] * 0.8]);
      berries.push(put(ball(k.berry * (0.88 + 0.24 * random()), [1, 0.94, 1], 0, 1), at));
    }
  }
  return [
    { surface: k.surfaces.leaves, geometry: leaves.geometry(k.seed) },
    { surface: k.surfaces.stem, geometry: merged(wood) },
    { surface: k.surfaces.berry, geometry: merged(berries) },
  ];
}

const LARGER = "The berries are about five times as large as they are, and the leaves twice, so that both can be told from the height a wood is seen from.";

const blueberry: MadeThing = {
  id: "blueberry-shrub",
  name: "Blueberry shrub",
  category: "foliage",
  settings: ["forest"],
  draw: () => shrub({ seed: 11, stems: 26, tall: 0.34, reach: 0.27, leaf: [0.075, 0.044], up: 8, ring: 2, surfaces: { leaves: "leavesBlueberry", stem: "stemGreen", berry: "berryBlue" }, berry: 0.026, bears: 2, together: 2 }),
  body: [{ at: [0, 0.18, 0], size: [0.84, 0.36, 0.84] }],
  references: [
    {
      title: "Blueberries in the forest (28213889520)",
      maker: "J. Triepke",
      year: "2016",
      collection: "Wikimedia Commons",
      url: "https://commons.wikimedia.org/wiki/File:Blueberries_in_the_forest_(28213889520).jpg",
      licence: "CC BY 2.0",
      took: "The green angled stems, the thin oval leaves one by one up them, and berries with a blue bloom that hang under the leaves.",
    },
    {
      title: "Chornychne vkryttya u sosnovomu lisi",
      maker: "Koshelyev",
      year: "undated",
      collection: "Wikimedia Commons",
      url: "https://commons.wikimedia.org/wiki/File:Chornychne_vkryttya_u_sosnovomu_lisi.jpg",
      licence: "CC BY-SA 3.0",
      took: "How it covers the floor of a pine wood: low, open and light green, with the needles showing between.",
    },
  ],
  changed: `${LARGER} Every other stem bears two berries, more than most do.`,
  guessed: "How many stems stand together, since the shrubs in the pictures run into each other.",
};

const lingonberry: MadeThing = {
  id: "lingonberry-shrub",
  name: "Lingonberry shrub",
  category: "foliage",
  settings: ["forest"],
  draw: () => shrub({ seed: 23, stems: 24, tall: 0.26, reach: 0.27, leaf: [0.066, 0.038], up: 7, ring: 5, surfaces: { leaves: "leavesLingonberry", stem: "barkGrey", berry: "berryRed" }, berry: 0.023, bears: 2, together: 3 }),
  body: [{ at: [0, 0.14, 0], size: [0.84, 0.28, 0.84] }],
  references: [
    {
      title: "2006-10-22Vaccinium01-02",
      maker: "Wildfeuer",
      year: "2006",
      collection: "Wikimedia Commons",
      url: "https://commons.wikimedia.org/wiki/File:2006-10-22Vaccinium01-02.jpg",
      licence: "CC BY 2.5",
      took: "The thick, dark, blunt leaves in a ring at each stem's tip, and the round red berries that hang together under it.",
    },
    {
      title: "Close-up van de kruidlaag van een bosbessen-dennenbos (Vaccinio-Pinetum)",
      maker: "Cultureel Gelderland",
      year: "2023",
      collection: "Wikimedia Commons",
      url: "https://commons.wikimedia.org/wiki/File:Close-up_van_de_kruidlaag_van_een_bosbessen-dennenbos_(Vaccinio-Pinetum).jpg",
      licence: "CC0",
      took: "The shrub from above on moss and needles, as it is seen in the game: rosettes of leaves, the young ones lighter.",
    },
  ],
  changed: LARGER,
  guessed: "How many stems stand together, and that every other one bears.",
};

export default [blueberry, lingonberry];
