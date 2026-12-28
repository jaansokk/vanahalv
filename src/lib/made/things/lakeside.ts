// What stands along a still shore towards evening: an old willow with its feet in the water, a smithy so
// far off that it is only an outline, a lit doorway and its smoke, and a few pebbles that hop.

import { BufferAttribute, BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { MadeThing } from "../contract";
import { along, branch, clamp, grown, Leaves, mix, rolls, sprout, toned, wooden, type Branch } from "../growing";
import { ball, box, merged, own, put, sheet, type Drawn, type V3 } from "../kit";
import { rootsOf, trunk, type Root } from "./trees";

const PI = Math.PI;

// ---- The willow. ----

/** It leans to -x, over the water, and its trunk ends where three limbs leave it. */
const WILLOW_LINE: V3[] = [[0.42, -0.7, 0], [0.28, 0, 0.02], [0.1, 0.6, 0.05], [-0.2, 1.2, 0], [-0.55, 1.75, -0.05], [-0.85, 2.15, 0]];
const WILLOW_ROOTS: readonly Root[] = [[0.3, 1.2, 0.12], [1.5, 0.9, 0.09], [2.7, 1.1, 0.1], [4.0, 1.0, 0.1], [5.2, 1.1, 0.11]];
const LIMBS: readonly (readonly [from: number, way: V3, long: number, thick: number])[] = [
  [0.97, [-0.85, 0.75, 0.1], 3.1, 0.19],
  [0.93, [0.15, 1, -0.25], 3.4, 0.2],
  [0.82, [0.85, 0.85, 0.3], 2.5, 0.14],
  [0.7, [-0.75, 0.5, -0.6], 1.9, 0.09],
];

function willow(): Drawn[] {
  const random = mulberry32(1931);
  const long = 3.3;
  const bole = branch(WILLOW_LINE, 0.42, 0.24);
  const limbs: Branch[] = LIMBS.map(([t, way, l, r], i) => branch(grown(along(bole, t).p, way, l, random, { crook: 0.24, lift: 0.22, steps: 6 }), r, 0.035, 1, 0.2, i === 3));
  const boughs = limbs.slice(0, 3).flatMap((b) => sprout(b, random, { count: 8, from: 0.28, angle: [0.45, 0.95], long: 0.6, thick: 0.5, tip: 0.012, crook: 0.2, lift: 0.3, steps: 5, up: 0.9 }));
  const twigs = boughs.flatMap((b) => sprout(b, random, { count: 6, from: 0.2, angle: [0.35, 0.8], long: 0.72, thick: 0.5, tip: 0.006, crook: 0.14, lift: 0.1, steps: 4, up: 0.8 }));
  // Its last twigs are long and thin, and hang a little.
  const whips = [...boughs, ...twigs].filter((_, i) => i % 4 !== 3).flatMap((b) => sprout(b, random, { count: 4, from: 0.45, angle: [0.3, 0.8], long: 0.6, thick: 0.4, tip: 0.0045, crook: 0.08, lift: -0.55, steps: 4, up: 0.2 }));
  const out: Drawn[] = [
    { surface: "barkGrey", geometry: trunk(WILLOW_LINE, (t) => mix(0.4, 0.25, t), long, WILLOW_ROOTS, { sides: 44, steps: 26, ridges: 17, deep: 0.16, seed: 31, spread: 0.6, high: 0.3 }) },
    ...rootsOf([0.28, 0, 0.02], WILLOW_ROOTS, random, 0.3).map((b, i): Drawn => ({ surface: "barkGrey", geometry: wooden(b, 20 + i, 8, 8) })),
    ...limbs.map((b, i): Drawn => ({ surface: "barkGrey", geometry: wooden(b, 40 + i, 12, 10) })),
    ...boughs.map((b, i): Drawn => ({ surface: "barkGrey", geometry: wooden(b, 60 + i, 5) })),
    ...twigs.map((b, i): Drawn => ({ surface: "barkGrey", geometry: wooden(b, 90 + i, 3) })),
    ...whips.map((b, i): Drawn => ({ surface: "barkGrey", geometry: wooden(b, 200 + i, 3, 3) })),
  ];
  // Late in the year: narrow leaves, one here and there along the last twigs.
  const leaves = new Leaves();
  for (const b of whips) {
    for (let i = 0; i < 7; i++) {
      if (random() < 0.3) continue;
      const { p, way } = along(b, 0.15 + 0.85 * (i / 6));
      const a = random() * PI * 2;
      const off: V3 = [way[0] * 0.8 + Math.cos(a) * 0.6, way[1] * 0.8 - 0.35, way[2] * 0.8 + Math.sin(a) * 0.6];
      leaves.leaf(p, off, [Math.cos(a + 1), 0.6, Math.sin(a + 1)], 0.13 + 0.07 * random(), 0.026, 0.75 + 0.4 * random());
    }
  }
  // It stands on a hummock held together by its roots, so that it rises from land and not out of the water, with sedge on it.
  out.push({ surface: "earthDark", geometry: put(ball(1, [1.35, 0.34, 0.85], 0.3, 4, 2.2), [0.32, -0.14, 0.05]) });
  for (let i = 0; i < 26; i++) {
    const [a, far] = [random() * PI * 2, 0.7 + 0.32 * random()];
    const at: V3 = [0.32 + Math.cos(a) * 1.3 * far, 0.02 + 0.1 * (1 - far), 0.05 + Math.sin(a) * 0.82 * far];
    for (let k = 0; k < 6; k++) leaves.leaf(at, [Math.cos(a) * 0.5 + (random() - 0.5) * 0.8, 1.2, Math.sin(a) * 0.5 + (random() - 0.5) * 0.8], [Math.cos(a), 0.4, Math.sin(a)], 0.24 + 0.3 * random(), 0.016, 0.6 + 0.35 * random());
  }
  out.push({ surface: "leaves", geometry: leaves.geometry(12) });
  return out;
}

const oldWillow: MadeThing = {
  id: "old-willow",
  name: "Old willow, its feet in the water",
  category: "foliage",
  settings: ["water", "field"],
  draw: willow,
  body: [{ at: [0.15, 0.7, 0], size: [0.9, 2.2, 0.8] }],
  references: [],
  changed: "",
  guessed: "All of it: a willow of the common kind along a lake's shore, leaning out from the bank, late in the year with few leaves left.",
};

// ---- The smithy, far off. ----

/**
 * The measures of the tall log smithy she comes to (../../walkIn/smithyLogTall.ts), its door's wall at z 0:
 * half its width and its length, its walls, and its roof, which reaches out far over the door, is hipped at
 * both ends, and has a small gable over each hip.
 */
export const HUT = { half: 2.07, long: 8.94, wall: 2.8, eave: 2.43, ridge: 4.6, out: 2.72, front: 1.5, back: -9.59, gable: { half: 0.54, foot: 4.17, front: -0.68, back: -7.41 } } as const;
export const DOORWAY = { half: 0.75, from: 0.12, high: 2.02 } as const;
const STACK = { x: 1.35, z: -6.95, wide: 0.86, long: 1.08, top: 4.72 };

/** A flat piece from corners, turned to face the way they go round. */
function faces(points: readonly V3[], tone = 1): BufferGeometry {
  const g = new BufferGeometry();
  const at: number[] = [];
  for (let i = 1; i + 1 < points.length; i++) at.push(...points[0]!, ...points[i]!, ...points[i + 1]!);
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  const grain = new Float32Array((at.length / 3) * 4);
  for (let i = 0; i < at.length / 3; i++) grain.set([at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!, tone], i * 4);
  g.setAttribute("grain", new BufferAttribute(grain, 4));
  return own(g);
}

/** Smoke going straight up: a thin trail that widens, in layers one inside the other, and thins out at its end. */
function plume(): Drawn[] {
  const [rows, round, high] = [26, 8, 15];
  return [0.4, 0.75, 1.1].map((grow, k) => {
    const points: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      const y = STACK.top + high * t;
      const [cx, cz] = [STACK.x + 0.9 * t ** 2 + 0.32 * t * rolls(t * 5, 3, 7), STACK.z + 0.32 * t * rolls(t * 5, 8, 2)];
      const r = (0.2 + 0.85 * t ** 0.8) * grow * clamp((1 - t) * (2.2 - 0.5 * k)) ** 0.5;
      for (let i = 0; i < round; i++) {
        const a = (i / round) * PI * 2;
        const lump = 0.8 + 0.4 * (rolls(t * 9 + k, Math.cos(a) * 1.4, Math.sin(a) * 1.4) + 0.5);
        points.push(cx + Math.cos(a) * r * lump, y, cz + Math.sin(a) * r * lump);
      }
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < round; i++) {
      const [a, b] = [j * round + i, j * round + ((i + 1) % round)];
      index.push(a, a + round, b, b, a + round, b + round);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
    g.setIndex(index);
    return { surface: "smoke", geometry: own(g), part: "smoke" };
  });
}

/** Its roof: two long faces and two hips, each a slab thick enough to show at the eaves, and boards in the gables. */
function hutRoof(): { shingles: BufferGeometry; gables: BufferGeometry } {
  const { eave, ridge, out, front, back, gable } = HUT;
  const thick = 0.17;
  const slab = (points: readonly V3[], eaves = 1): BufferGeometry[] => {
    const over = points.map(([x, y, z]): V3 => [x, y + thick, z]);
    // Round under it at the eaves, which are its first two corners.
    const rim: V3[] = [points[0]!, points[1]!, over[1]!, over[0]!];
    return [faces(over), faces([...points].reverse(), 0.4), ...(eaves ? [faces(rim, 0.75)] : [])];
  };
  const pieces: BufferGeometry[] = [];
  for (const s of [1, -1] as const) {
    const turned = (points: V3[]) => (s === 1 ? points : [points[1]!, points[0]!, ...points.slice(2).reverse()]);
    pieces.push(...slab(turned([[s * out, eave, front], [s * out, eave, back], [s * gable.half, gable.foot, gable.back], [s * gable.half, gable.foot, gable.front]])));
    pieces.push(...slab(turned([[s * gable.half, gable.foot, gable.front], [s * gable.half, gable.foot, gable.back], [0, ridge, gable.back], [0, ridge, gable.front]]), 0));
  }
  pieces.push(...slab([[-out, eave, front], [out, eave, front], [gable.half, gable.foot, gable.front], [-gable.half, gable.foot, gable.front]]));
  pieces.push(...slab([[out, eave, back], [-out, eave, back], [-gable.half, gable.foot, gable.back], [gable.half, gable.foot, gable.back]]));
  // Its ridge boards, and the poles down its hips.
  pieces.push(put(box(0.2, 0.09, gable.front - gable.back + 0.3), [0, ridge + thick, (gable.front + gable.back) / 2]));
  const boards = ([[gable.front, 1], [gable.back, -1]] as const).map(([z, s]) => faces([[-s * gable.half, gable.foot, z], [s * gable.half, gable.foot, z], [s * gable.half, gable.foot + thick, z], [0, ridge + thick, z], [-s * gable.half, gable.foot + thick, z]], 0.5));
  return { shingles: merged(pieces), gables: merged(boards) };
}

/** The knoll it stands on: level under it and round it, and down to all sides from there, further out on one side than on another. */
function knoll(): BufferGeometry {
  const [round, rows] = [48, 14];
  const middle = -HUT.long / 2;
  return sheet(round, rows, (u, v) => {
    const a = -u * PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // A rounded oblong, so that every corner of the smithy is well on it.
    const edge = (Math.abs(c / 3.7) ** 4 + Math.abs(s / 6.6) ** 4) ** -0.25;
    const past = Math.max(0, v - 0.35) / 0.65;
    const r = v < 0.35 ? edge * (v / 0.35) + 0.001 : edge + past * (7 + 2.2 * rolls(c * 1.6, 3, s * 1.6));
    const [x, z] = [c * r, middle + s * r];
    return [x, -0.02 - 2.6 * past ** 1.7 + 0.16 * rolls(x * 0.5, 2, z * 0.5) * Math.min(1, past * 5), z];
  });
}

function hut(): Drawn[] {
  const { half, long, wall } = HUT;
  const { half: door, from: sill, high } = DOORWAY;
  const logs: BufferGeometry[] = [];
  // Its courses, round three sides and on both sides of the door. Their ends stand out at the corners.
  const [course, out, jamb] = [0.25, 0.3, 0.17];
  for (let i = 0; i < Math.round((wall - 0.05) / course); i++) {
    const y = 0.17 + course * (i + 0.5);
    const tone = 0.86 + 0.2 * Math.abs(Math.sin(i * 5.3));
    // The last few are under the roof, ends and all.
    const past = y > HUT.eave - 0.05 ? 0.12 : out;
    for (const x of [-half, half]) logs.push(toned(put(box(0.24, course * 0.95, long + 2 * past), [x, y, -long / 2]), tone));
    logs.push(toned(put(box(2 * (half + past), course * 0.95, 0.24), [0, y + course / 2, -long]), tone));
    if (y + course / 2 > high + 0.1) logs.push(toned(put(box(2 * (half + past), course * 0.95, 0.24), [0, y + course / 2, 0]), tone));
    else for (const side of [-1, 1]) logs.push(toned(put(box(half + out - door - jamb, course * 0.95, 0.24), [(side * (half + out + door + jamb)) / 2, y + course / 2, 0]), tone));
  }
  const roof = hutRoof();
  // Two posts and a lintel stand out from the wall round the door, a sill lies under it, and its leaves are open against the wall.
  const frame: BufferGeometry[] = [put(box(2 * (door + jamb) + 0.16, 0.2, 0.36), [0, high + 0.1, 0.04]), put(box(2 * (door + jamb), 0.13, 0.4), [0, sill - 0.05, 0.05])];
  for (const side of [-1, 1]) {
    frame.push(put(box(jamb, high, 0.34), [side * (door + jamb / 2), high / 2, 0.04]));
    frame.push(put(box(0.05, high - sill - 0.08, door), [side * (door + jamb + 0.03), (high + sill) / 2, 0.17 + door / 2], [0, side * 0.5, 0]));
  }
  // Under the logs it is dark, and stones carry them.
  const under = [...[-1, 1].map((side) => put(box(half - door, 0.62, 0.12), [(side * (half + door)) / 2, 0.02, 0])), put(box(2 * half, 0.62, 0.12), [0, 0.02, -long]), ...[-1, 1].map((side) => put(box(0.12, 0.62, long), [side * half, 0.02, -long / 2]))];
  const stones: BufferGeometry[] = [];
  for (const [x, z] of [[-half, 0], [half, 0], [-half, -long], [half, -long], [-half, -3], [half, -3], [-half, -6], [half, -6], [-1.35, 0.02], [1.35, 0.02]] as const) stones.push(put(ball(0.26, [1.3, 0.75, 1.1], 0.14, 2), [x, 0.05, z], [0, x + z, 0]));
  return [
    { surface: "logOld", geometry: merged(logs) },
    { surface: "woodDark", geometry: merged([...frame, roof.gables, put(box(STACK.wide, STACK.top - 2.4, STACK.long), [STACK.x, (STACK.top + 2.4) / 2, STACK.z]),
      // The anvil on its block, before the light.
      put(box(0.34, 0.5, 0.34), [0.28, 0.3, -0.75]), put(box(0.52, 0.13, 0.14), [0.22, 0.72, -0.75]), put(box(0.2, 0.16, 0.13), [0.3, 0.58, -0.75])]) },
    { surface: "shingle", geometry: roof.shingles },
    { surface: "fieldstone", geometry: merged(stones) },
    // The fire's light, which fills the doorway from within.
    { surface: "paneLit", geometry: put(box(2 * (door + jamb), high, 0.04), [0, high / 2, -1.1]) },
    { surface: "dark", geometry: merged([...under, ...[-1, 1].map((side) => put(box(0.05, high + 0.1, 1.05), [side * (door + jamb), (high + 0.1) / 2, -0.58]))]) },
    { surface: "grass", geometry: knoll() },
    ...plume(),
  ];
}

const farSmithy: MadeThing = {
  id: "far-smithy",
  name: "Smithy far off, its door lit",
  category: "terrain",
  settings: ["water", "village", "field"],
  draw: hut,
  body: [{ at: [0, HUT.ridge / 2, -HUT.long / 2], size: [2 * HUT.half + 0.4, HUT.ridge, HUT.long + 0.4] }],
  references: [],
  changed: "",
  guessed: "It is the long log smithy of the buildings to walk into, drawn as plainly as something seen from fifty metres off needs, to the same measures: its log walls on stones, its hipped roof with a small gable at the top, its chimney, its doorway full of light between two posts, and its smoke, which goes straight up as on a still evening. The knoll under it is its own, to stand on sloping ground.",
};

// ---- Pebbles that hop. ----

/** Five of them, as they lie: where, and how large. */
const PEBBLES: readonly (readonly [x: number, z: number, r: number])[] = [[-0.13, 0.05, 0.05], [0.02, -0.08, 0.04], [0.12, 0.07, 0.045], [-0.02, 0.17, 0.036], [0.04, 0.03, 0.032]];

const pebbles: MadeThing = {
  id: "five-pebbles",
  name: "Five pebbles that hop",
  category: "prop",
  settings: ["road", "water", "field"],
  draw: () => PEBBLES.map(([x, z, r], i) => ({ surface: i % 2 ? "fieldstone" : "fieldstoneRed", geometry: put(ball(r, [1.2, 0.8, 1], 0.12, 2), [x, r * 0.55, z], [0, i, 0]), part: `pebble-${i + 1}` })),
  states: {
    hopping: { label: "Hopping", stirs: Object.fromEntries(PEBBLES.map(([, , r], i) => [`pebble-${i + 1}`, { every: 1.3, at: [0, 0.055 + r * 0.5, 0], turn: [0.15, 0, 0.2], on: i * 0.09 }])) },
    still: { label: "Still" },
  },
  body: [{ at: [0, 0.03, 0.03], size: [0.36, 0.08, 0.34] }],
  references: [],
  changed: "",
  guessed: "All of it: they lie loose on ground that is knocked on from below.",
};

export default [oldWillow, farSmithy, pebbles];
