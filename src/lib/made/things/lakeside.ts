// What stands along a still shore towards evening: an old willow with its feet in the water, a smithy so
// far off that it is only an outline, a lit doorway and its smoke, and a few pebbles that hop.

import { BufferAttribute, BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { MadeThing } from "../contract";
import { along, branch, clamp, grown, Leaves, mix, rolls, sprout, wooden, type Branch } from "../growing";
import { ball, box, merged, own, put, type Drawn, type V3 } from "../kit";
import { trunk, type Root } from "./trees";

const PI = Math.PI;

// ---- The willow. ----

/** It leans to -x, over the water, and its trunk ends where three limbs leave it. */
const WILLOW_LINE: V3[] = [[0.35, -0.7, 0], [0.28, 0, 0.02], [0.1, 0.6, 0.05], [-0.2, 1.2, 0], [-0.55, 1.75, -0.05], [-0.85, 2.15, 0]];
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

/** Half its width and its length, how high its walls and its ridge are, and how far the roof reaches out. */
const HUT = { half: 2.35, long: 9, wall: 2.35, ridge: 4.5, out: 0.55 };
const DOORWAY = { half: 0.62, high: 1.75 };
const STACK = { x: 1.0, z: -5.4, top: 5.1 };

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

function hut(): Drawn[] {
  const { half, long, wall, ridge, out } = HUT;
  const { half: door, high } = DOORWAY;
  const logs: BufferGeometry[] = [];
  // Its courses, round three sides and on both sides of the door.
  const course = 0.235;
  for (let i = 0; i < 10; i++) {
    const y = course * (i + 0.5);
    for (const x of [-half, half]) logs.push(put(box(0.2, course * 0.96, long + 0.5), [x, y, -long / 2]));
    logs.push(put(box(2 * half + 0.5, course * 0.96, 0.2), [0, y + 0.02, -long]));
    if (y > high) logs.push(put(box(2 * half + 0.5, course * 0.96, 0.2), [0, y + 0.02, 0]));
    else for (const side of [-1, 1]) logs.push(put(box(half + 0.25 - door, course * 0.96, 0.2), [(side * (half + 0.25 + door)) / 2, y + 0.02, 0]));
  }
  const [low, over] = [wall - 0.28, half + out];
  const [front, back] = [0.9, -long - 0.5];
  const roof = [-1, 1].flatMap((s) => {
    const [a, b, c, d]: V3[] = [[s * over, low, front], [s * over, low, back], [0, ridge, back], [0, ridge, front]];
    const under = ([a, b, c, d] as V3[]).map(([x, y, z]): V3 => [x, y - 0.14, z]);
    const top = s > 0 ? [a!, b!, c!, d!] : [d!, c!, b!, a!];
    const bottom = s > 0 ? [...under].reverse() : under;
    const rim = s > 0 ? [under[0]!, a!, d!, under[3]!] : [under[3]!, d!, a!, under[0]!];
    const drip = s > 0 ? [under[1]!, b!, a!, under[0]!] : [under[0]!, a!, b!, under[1]!];
    return [faces(top), faces(bottom, 0.5), faces(rim, 0.8), faces(drip, 0.8)];
  });
  return [
    { surface: "logOld", geometry: merged(logs) },
    { surface: "woodDark", geometry: merged([faces([[-half, wall, 0.02], [half, wall, 0.02], [0, ridge - 0.12, 0.02]]), faces([[half, wall, -long], [-half, wall, -long], [0, ridge - 0.12, -long]]), ...roof, put(box(0.75, STACK.top - 1.5, 0.75), [STACK.x, (STACK.top + 1.5) / 2, STACK.z])]) },
    // The fire's light, which fills the doorway.
    { surface: "paneLit", geometry: put(box(2 * door, high, 0.04), [0, high / 2, -0.25]) },
    // The knoll it stands on, which its corners go down into.
    { surface: "earthDark", geometry: put(ball(1, [5, 1.9, 7.5], 0.1, 2), [0, -1.85, -4]) },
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
  guessed: "It is the long log smithy of the buildings to walk into, drawn as plainly as something seen from fifty metres off needs: its walls, its roof, its chimney, its doorway full of light, and its smoke, which goes straight up as on a still evening. The knoll under it is its own, to stand on sloping ground.",
};

// ---- Pebbles that hop. ----

/** Five of them, as they lie: where, and how large. */
const PEBBLES: readonly (readonly [x: number, z: number, r: number])[] = [[-0.13, 0.05, 0.05], [0.02, -0.08, 0.04], [0.12, 0.07, 0.045], [-0.02, 0.17, 0.036], [0.04, 0.03, 0.032]];

const pebbles: MadeThing = {
  id: "five-pebbles",
  name: "Five pebbles that hop",
  category: "prop",
  settings: ["road", "water", "field"],
  draw: () => PEBBLES.map(([x, z, r], i) => ({ surface: "chalk", geometry: put(ball(r, [1.2, 0.8, 1], 0.12, 1), [x, r * 0.55, z], [0, i, 0]), part: `pebble-${i + 1}` })),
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
