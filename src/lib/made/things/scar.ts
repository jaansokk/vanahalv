// A scar in the side of a small ravine, where the turf has slid away and shows what lies under it:
// level beds of soft sandstone, pale, yellow and pink, with bare roots along the edge and loose sand at
// the foot. It is a face to stand behind a way down, highest at its -x end and running out at +x.

import { BufferAttribute, BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { MadeThing } from "../contract";
import { grown } from "../growing";
import { ball, bent, merged, own, put, type Drawn, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";
import { tuft } from "./folded";
import { commons, ease, rolls } from "./shore";

/** How far it goes to either side, and how high its edge stands, above the foot of the way down. At both ends it goes down into the ground. */
const [FROM, TO] = [-4.6, 4.4];
const BOTTOM = -0.4;
const edge = (x: number) => 3.12 + 0.1 * rolls(x * 0.7, 2, 5) - 3.7 * ease(-0.4, 4.6, x) - 0.35 * ease(0.2, 0.9, x) * ease(2, 1.2, x) - 0.75 * ease(FROM + 1.5, FROM, x) ** 1.5;

/** The beds, from below: each one's top, and how far it stands out. */
const BEDS: readonly { surface: SurfaceId; top: number; out: number }[] = [
  { surface: "sandstonePale", top: 0.5, out: 0.06 },
  { surface: "sandstonePink", top: 0.86, out: -0.02 },
  { surface: "sandstoneYellow", top: 1.2, out: 0.1 },
  { surface: "sandstonePink", top: 1.72, out: 0.02 },
  { surface: "sandstonePale", top: 1.9, out: 0.13 },
  { surface: "sandstoneYellow", top: 2.45, out: 0 },
  { surface: "sandstonePale", top: 2.62, out: 0.09 },
  { surface: "sandstoneYellow", top: 4, out: -0.04 },
];
const topOf = (i: number, x: number) => (i < 0 ? BOTTOM : BEDS[i]!.top + 0.1 * rolls(x * 0.3, 1, 8) + 0.05 * rolls(x * 0.9, i * 5, 3) - 0.02 * x);
/** How far out the face is there: it leans back, is broken in blocks, and goes round into the slope at both ends. */
const face = (x: number, y: number) => -0.24 * Math.max(0, y) + 0.16 * rolls(x * 0.8, y * 0.4, 3) + 0.05 * rolls(x * 3.1, y * 2.6, 9) - 0.13 * Math.exp(-(((x + 1.7 + 0.12 * y) / 0.09) ** 2)) - 0.1 * Math.exp(-(((x - 1.15 - 0.1 * y) / 0.08) ** 2)) - 1.5 * ease(FROM + 1.1, FROM, x) ** 2 - 0.8 * ease(TO - 1.4, TO, x) ** 2;

/** How high the way down beside it is there, from its foot at x 0.9 up to its top. */
const way = (x: number) => (x > 0.9 ? 0 : x > -2.4 ? ((0.9 - x) / 3.3) * 2.7 : 2.7 + (-2.4 - x) * 0.15);

/** Rows of points joined to a skin, each with how light it is. Its grain lies level, as the beds do. */
function rows(list: readonly (readonly V3[])[], tone: (p: V3) => number): BufferGeometry {
  const g = new BufferGeometry();
  const w = list[0]!.length;
  const points = list.flat();
  const index: number[] = [];
  for (let j = 0; j + 1 < list.length; j++) for (let i = 0; i + 1 < w; i++) {
    const [a, b, c, d] = [j * w + i, j * w + i + 1, (j + 1) * w + i, (j + 1) * w + i + 1];
    index.push(a, b, c, b, d, c);
  }
  g.setAttribute("position", new BufferAttribute(new Float32Array(points.flat()), 3));
  g.setAttribute("grain", new BufferAttribute(new Float32Array(points.flatMap((p) => [...p, tone(p)])), 4));
  g.setIndex(index);
  return own(g);
}

function scar(): Drawn[] {
  const random = mulberry32(866);
  const xs = Array.from({ length: 121 }, (_, i) => FROM + ((TO - FROM) * i) / 120);
  const stained = (p: V3) => (1.14 + 0.16 * rolls(p[0] * 0.7, p[1] * 0.8, 21)) * (1 - 0.22 * ease(0.3, 0, edge(p[0]) - p[1])) * (1 - 0.2 * ease(0.5, 0.8, 0.5 + 0.5 * rolls(p[0] * 2.6, p[1] * 0.25, 23)));
  const out: Drawn[] = BEDS.map((bed, i) => ({
    surface: bed.surface,
    geometry: rows(
      [0, 0.04, 0.5, 0.94, 1].map((v) => xs.map((x): V3 => {
        const [lo, hi] = [Math.min(topOf(i - 1, x), edge(x)), Math.min(topOf(i, x), edge(x))];
        const y = lo + (hi - lo) * v;
        // A bed's own edges are worn round.
        return [x, y, face(x, y) + bed.out * (v === 0 || v === 1 ? 0.25 : 1)];
      })),
      stained,
    ),
  }));
  // The turf over it: a hand thick, torn along its hem, and gone at both ends. It hangs over the edge
  // where the sand has fallen from under it, and goes back into the slope.
  const all = (x: number) => ease(FROM + 0.2, FROM + 1.5, x) * ease(TO - 0.5, TO - 2, x);
  const over = (x: number) => 0.02 + (0.09 + 0.11 * rolls(x * 1.6, 4, 4) + 0.05 * rolls(x * 5, 4, 4)) * all(x);
  const hem = (x: number) => (0.035 + 0.055 * Math.max(0, rolls(x * 2.3, 9, 2)) + 0.075 * Math.max(0, rolls(x * 13, 2, 7)) ** 1.5 + 0.03 * rolls(x * 31, 5, 1)) * all(x);
  const fine = Array.from({ length: 361 }, (_, i) => FROM + ((TO - FROM) * i) / 360);
  const high = (x: number, back: number) => edge(x) + 0.015 + (0.05 * rolls(x * 2, 3, back * 3) - 0.06) * ease(0, 0.7, back) - 0.1 * ease(0.7, 1.9, back);
  out.push({ surface: "earthDark", geometry: rows([0.5, 1].map((v) => fine.map((x): V3 => [x, edge(x) + 0.01 - hem(x) * (1 - v) * 2, face(x, edge(x)) + over(x) * (v === 1 ? 1 : 0.8)])), (p) => 0.7 + 0.3 * rolls(p[0] * 7, p[1] * 4, 2)) });
  out.push({ surface: "turf", geometry: rows([-1, 0, 0.12, 0.4, 0.9, 1.9].map((back) => xs.map((x): V3 => (back < 0 ? [x, edge(x) - 0.01, face(x, edge(x)) + over(x) + 0.012] : [x, high(x, back), face(x, edge(x)) + over(x) - back - 0.02]))), (p) => 0.95 + 0.25 * rolls(p[0] * 2, p[1], p[2] * 2)) });
  // Its grass stands along the edge, and falls over it.
  const grass: BufferGeometry[] = [];
  for (let i = 0; i < 150; i++) {
    const x = FROM + 0.4 + (TO - FROM - 0.8) * random();
    const back = 0.5 * random() ** 2;
    const falls = back < 0.05 && random() < 0.7;
    grass.push(put(tuft((falls ? 0.12 : 0.09) + 0.12 * random(), 6, i + 1700, 0.7, 0.011), [x, high(x, back) - 0.01, face(x, edge(x)) + over(x) - back], falls ? [1.3 + 0.6 * random(), 0, 0] : [0.35 * random(), 0, 0]));
  }
  out.push({ surface: "turf", geometry: merged(grass) });
  // Roots of the pines above, bare where the sand has gone from under them.
  const roots = Array.from({ length: 13 }, (_, i) => {
    const x = FROM + 1 + 0.42 * i + 0.3 * (random() - 0.5);
    const y = edge(x) - 0.03;
    const line = grown([x, y, face(x, y) - 0.05], [0.5 * (random() - 0.5), -0.7, 0.75], 0.45 + 0.6 * random(), random, { crook: 0.35, lift: -0.7, steps: 5 });
    return bent(line, (t) => 0.024 * (1 - 0.8 * t), 4, 8);
  });
  out.push({ surface: "deadwood", geometry: merged(roots) });
  // Loose sand along the foot.
  const loose = (x: number) => 0.34 + 0.16 * rolls(x * 0.8, 6, 6);
  out.push({ surface: "sandDugYellow", geometry: rows([[1.25, 0], [0.75, 0.28], [0.35, 0.62], [0, 1]].map(([z, up]) => xs.map((x): V3 => {
    const foot = way(x);
    // It thins out to nothing below the turf, and where the scar runs out.
    const much = ease(-3.2, -1.6, x) * ease(TO - 0.6, TO - 2.4, x);
    return [x, foot + ((loose(x) + 0.25) * up! + 0.18) * much - 0.3, face(x, foot) + 0.02 + z! * (0.8 + 0.2 * rolls(x, 1, 1))];
  })), (p) => 1.05 + 0.12 * rolls(p[0] * 3, 2, p[2] * 3)) });
  return out;
}

const sandScar: MadeThing = {
  id: "sand-scar",
  name: "Scar of sand and sandstone",
  category: "terrain",
  settings: ["forest", "water", "field"],
  draw: scar,
  body: [
    { at: [-1.9, 1.35, -1], size: [5, 3.3, 1.9] },
    { at: [1.6, 0.7, -1], size: [2, 1.9, 1.7] },
  ],
  references: [
    { title: "Makõ sandstone wall in Piusa River Valley Landscape Reserve", maker: "Toomas Tsamoot", year: "2009", collection: "Wikimedia Commons", url: commons("Makõ_sandstone_wall_in_Piusa_River_Valley_Landscape_Reserve_-_panoramio.jpg"), licence: "CC BY 3.0", took: "The level beds of pale, yellow and pink stone, each thickening and thinning by itself, the hard ones standing out, and the upright cracks" },
    { title: "Kilátás a Piusa-folyóra", maker: "Porbóllett", year: "2017", collection: "Wikimedia Commons", url: commons("Kil%C3%A1t%C3%A1s_a_Piusa-foly%C3%B3ra.jpg"), licence: "CC BY-SA 4.0", took: "Bare roots and loose sand at the top edge" },
  ],
  changed: "Low and small beside the walls photographed: 3 m at its highest, and 9 m long. It runs out into the slope at one end.",
  guessed: "That a ravine's side shows its beds like this. The loose sand along its foot.",
};

// ---- A stream's bank where a road comes up out of the bed. ----

/** How far along the bank it is broken, to either side of the road's middle, and how high the bank is. */
export const BANK = { half: 2.1, high: 0.95, out: 0.26 } as const;
/** Its turf holds between the ruts and beside them, and is worn through where the wheels went. */
const holds = (z: number) => (1 - 0.95 * ease(0.34, 0.2, Math.abs(Math.abs(z + 0.05) - 0.7))) * ease(BANK.half, BANK.half - 0.55, Math.abs(z));
/** How far the edge stands out over the bed: as sods of uneven length, with the corners between them worn away. */
const lip = (z: number) => {
  const sod = 0.5 + 0.5 * rolls(z * 1.9 + 1.4, 3, 7);
  return holds(z) * (0.07 + (BANK.out - 0.07) * ease(0.2, 0.75, sod)) + 0.02 * rolls(z * 9, 1, 3) * holds(z);
};
/** Whether the bank is there at all: at both ends it goes back into the ground. */
const near = (z: number) => ease(BANK.half, BANK.half - 0.35, Math.abs(z));

function tornBank(): Drawn[] {
  const random = mulberry32(1442);
  const zs = Array.from({ length: 141 }, (_, i) => -BANK.half + (2 * BANK.half * i) / 140);
  const top = (z: number) => 0.02 * near(z) - 0.12 * (1 - near(z));
  // Sandy earth from under the turf down to the bed, where it has slid out unevenly.
  const foot = (z: number) => 0.24 + 0.3 * (0.5 + 0.5 * rolls(z * 1.3 + 8, 5, 2)) + 0.16 * (1 - holds(z));
  const down: readonly (readonly [share: number, y: number])[] = [[0, -0.09], [0.12, -0.045], [0.2, -0.1], [0.36, -0.32], [0.5, -0.52], [0.72, -0.76], [1, -0.96], [1.25, -1.05]];
  const face = (z: number, share: number, y: number): V3 => {
    const under = Math.max(lip(z) * (y > -0.2 ? 0.9 : 0.35), 0.04 + 0.05 * (1 - holds(z)));
    const x = share === 0 ? 0.12 : -Math.max(under, 0.06 + foot(z) * share) - 0.035 * rolls(z * 4.5, y * 5, 6);
    return [x * near(z) + 0.2 * (1 - near(z)), y + top(z), z];
  };
  const out: Drawn[] = [{ surface: "earthSandy", geometry: rows([...down].reverse().map(([share, y]) => zs.map((z) => face(z, share, y))), (p) => 0.8 + 0.22 * rolls(p[2] * 3, p[1] * 5, 4) - 0.2 * ease(-0.3, -0.05, p[1])) }];
  // The turf's own thickness, dark with roots, and its grass over it.
  const hem = (z: number) => 0.06 + 0.05 * Math.max(0, rolls(z * 3.1, 2, 9)) + 0.05 * Math.max(0, rolls(z * 14, 2, 1));
  out.push({ surface: "earthDark", geometry: rows([0.7, 1].map((v) => zs.map((z): V3 => [-lip(z) * (v === 1 ? 1 : 0.86) + 0.2 * (1 - near(z)), top(z) - (1 - v) * 3 * hem(z) * holds(z) - 0.004, z])), (p) => 0.75 + 0.3 * rolls(p[2] * 9, p[1] * 8, 2)) });
  out.push({ surface: "grass", geometry: rows([0, 0.05, 0.2, 0.42, 0.8].map((back) => zs.map((z): V3 => {
    // Behind the edge it goes over into the ground's own grass, further back in one place than in the next.
    const into = 0.045 * ease(0.1, 0.8, back) * (1 + 0.9 * rolls(z * 2.7, back * 4, 3));
    return [-lip(z) - 0.012 + back + 0.2 * (1 - near(z)), top(z) * holds(z) + (back === 0 ? -0.012 : 0.006 * holds(z)) - into - 0.05 * (1 - holds(z)), z];
  })), (p) => 1.42 + 0.3 * rolls(p[0] * 2, p[1], p[2] * 2)) });
  const [grass, sods]: [BufferGeometry[], BufferGeometry[]] = [[], []];
  for (let i = 0; i < 46; i++) {
    const z = (BANK.half - 0.4) * (2 * random() - 1);
    if (holds(z) < 0.6) continue;
    const back = 0.3 * random() ** 2;
    const falls = back < 0.06 && random() < 0.6;
    grass.push(put(tuft(0.1 + 0.13 * random(), 6, i + 2300, 0.7, 0.011), [back - lip(z), top(z), z], [0, 0, falls ? 1.2 + 0.6 * random() : 0.3 * random()]));
  }
  // Sods that have come away and lie in the bed, their grass still on them.
  for (const [x, z, w, turn, tip] of [[-0.62, -1.25, 0.34, 0.4, 0.35], [-0.95, -0.35, 0.2, 1.9, -0.2], [-0.58, 0.28, 0.3, 2.7, 0.5], [-0.74, 1.35, 0.4, 5.1, 0.28], [-1.15, 0.95, 0.17, 3.9, 0.1]] as const) {
    const at: V3 = [x, -BANK.high + 0.2 * w, z];
    sods.push(put(ball(w * 0.5, [1.25, 0.62, 0.9], 0.3, 3), at, [0, turn, tip]));
    for (let k = 0; k < 5; k++) grass.push(put(tuft(0.09 + 0.08 * random(), 5, k + Math.round(w * 1000), 0.9, 0.011), [x + (random() - 0.5) * w, at[1] + 0.24 * w, z + (random() - 0.5) * w * 0.8], [0.5 * (random() - 0.5), 0, tip]));
  }
  out.push({ surface: "earthDark", geometry: merged(sods) }, { surface: "grass", geometry: merged(grass) });
  return out;
}

const bank: MadeThing = {
  id: "torn-bank",
  name: "Broken edge of a stream's bank",
  category: "terrain",
  settings: ["forest", "water", "field", "road"],
  draw: tornBank,
  body: [{ at: [-0.35, -0.45, 0], size: [1.4, 1, 4] }],
  references: [],
  changed: "",
  guessed: "All of it: sods of uneven length that hang over a sandy bank a metre high, worn through where a road's wheels went, with some fallen into the bed. The bank is to +x, its bed to -x, and its two ends go back into the ground.",
};

export default [sandScar, bank];
