// Trees and what stands among them: an old ash that leans over a lane, an oak, an apple tree, a
// spruce torn up by its roots, a haystack and a gatepost. The ash in snow, and the rest of what is
// under snow, is in ./snow.ts. What they grow from is in ../growing.ts.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { BodyBox, MadeState, MadeThing, Reference } from "../contract";
import { ball, put, rod, type Drawn, type V3 } from "../kit";
import { along, bough, branch, clamp, clump, ease, every, grown, Leaves, mix, plus, ridged, rolls, skin, snowOn, sprout, stem, strewn, thickness, toned, unit, wooden, type Branch, type Random } from "../growing";

const PI = Math.PI;
const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;
const COMMONS = "Wikimedia Commons";

/** A root's place round a trunk: its angle from +x round to +z, how far it reaches and how thick it leaves. */
export type Root = readonly [angle: number, reach: number, thick: number];

/** The roots that show above the ground: ridges that go on from the trunk's foot, bend, fork, and go down into the earth. */
export function rootsOf(at: V3, roots: readonly Root[], random: Random, high = 0.3): Branch[] {
  return roots.flatMap(([a, reach, r]) => {
    const bend = (random() - 0.5) * 0.9;
    const line = [0.18, 0.38, 0.55, 0.72, 0.87, 1].map((k, i): V3 => {
      const turn = a + bend * (k - 0.3) ** 2 + (random() - 0.5) * 0.1 * i;
      const y = [high, high * 0.62, high * 0.36, high * 0.3, high * 0.02, -0.12][i]!;
      return [at[0] + Math.cos(turn) * reach * k, y + (i > 0 && i < 4 ? (random() - 0.5) * 0.06 : 0), at[2] + Math.sin(turn) * reach * k];
    });
    const root = branch(line, r, r * 0.3, 1, reach * 0.25);
    // It forks once, to the side it bends away from.
    const { p, way } = along(root, 0.45);
    const off = a + (bend > 0 ? -0.75 : 0.75);
    const l = reach * 0.42;
    const fork = branch([p, [p[0] + (Math.cos(off) + way[0]) * l * 0.3, p[1] * 0.75, p[2] + (Math.sin(off) + way[2]) * l * 0.3], [p[0] + (Math.cos(off) * 1.3 + way[0] * 0.7) * l * 0.55, -0.1, p[2] + (Math.sin(off) * 1.3 + way[2] * 0.7) * l * 0.55]], r * 0.55, r * 0.2, 2, r * 0.7);
    return [root, fork];
  });
}

/** An old trunk: its foot spread to its roots, and its bark in deep ridges, dark in the cracks. */
export function trunk(line: V3[], r: (t: number) => number, long: number, roots: readonly Root[], { sides = 100, steps = 44, ridges = 24, deep = 0.1, seed = 1, spread = 0.8, high = 0.36 } = {}): BufferGeometry {
  const foot = line[0]![1];
  const bark = (t: number, a: number) => ridged(a, t * long, ridges, seed);
  return stem(
    line,
    (t, a) => {
      const y = Math.max(0, t * long + foot);
      // Each root begins as a ridge high up the trunk, and stands out more and more towards the ground.
      const lobes = roots.reduce((n, [at, , k]) => n + (k / 0.2) * Math.max(0, Math.cos(a - at)) ** 9, 0);
      const flare = 1 + Math.min(1.25, lobes) * (spread * Math.exp(-y / high) + 0.16 * Math.exp(-y / (high * 4))) + 0.1 * Math.exp(-y / (high * 1.6));
      const burrs = 1 + 0.15 * rolls(Math.cos(a) * 1.3 + seed, t * long * 1.1, Math.sin(a) * 1.3);
      return r(t) * flare * burrs * (1 - deep + deep * 1.6 * bark(t, a));
    },
    { sides, steps, seed, tone: (t, a) => 0.36 + 0.86 * bark(t, a) },
  );
}

// ---- The ash over the lane. ----

export const RAIL = { x: 0.5, y: 0.36, z: 1.42, r: 0.052, long: 3.6 };
/** The rail's slope from its foot on the near side, in each state: caught on the stub of a dead branch, in the low fork, in the high one. */
export const SLOPES = { fallen: 0.265, low: 0.69, high: 1.228 };
const slope = (s: keyof typeof SLOPES) => Math.atan(SLOPES[s]);

const ASH_LINE: V3[] = [[0, -0.25, -1.62], [-0.05, 0.45, -1.68], [-0.13, 1.2, -1.62], [-0.1, 1.9, -1.36], [0, 2.5, -1.02], [0.04, 3.05, -0.74], [-0.12, 3.8, -0.38], [-0.42, 4.6, -0.12], [-0.5, 5.4, -0.15], [-0.2, 6.3, -0.4], [-0.12, 7.2, -0.35], [-0.45, 8.1, -0.55]];
const ASH_ROOTS: readonly Root[] = [[0.2, 1.9, 0.16], [1.25, 1.1, 0.12], [2.2, 1.2, 0.13], [3.2, 1.9, 0.16], [4.05, 1.95, 0.18], [5.35, 1.9, 0.18]];

/** What sets one old ash apart from another: its trunk, its lowest limbs, its roots and the stubs of its dead branches. The rest of its crown is the same. */
interface AshForm {
  line: V3[];
  /** Where its roots leave it, on the ground. */
  foot: V3;
  roots: readonly Root[];
  /** Great roots that go their own way, besides those. The trunk swells towards them as towards the others. */
  great: readonly Branch[];
  swells: readonly Root[];
  low: readonly Branch[];
  stubs: readonly Branch[];
  /** How finely its trunk is made: round it, and along it. */
  fine: readonly [sides: number, steps: number];
}

const OVER_LANE: AshForm = {
  line: ASH_LINE,
  foot: [0, 0, -1.62],
  roots: ASH_ROOTS,
  great: [],
  swells: [],
  low: [
    // The great limb over the lane, and the branch whose crotch is the low fork, are set by where the rail lies in them.
    branch([[-0.02, 2.4, -1.12], [0.48, 2.7, -0.85], [0.88, 2.98, -0.52], [1.18, 3.3, 0.2], [1.2, 3.5, 1.0], [1.45, 3.45, 1.7], [1.75, 3.7, 2.35], [1.8, 4.25, 2.8]], 0.23, 0.035, 1, 0.38),
    branch([[0.0, 1.55, -1.4], [0.46, 1.86, -1.08], [0.74, 2.18, -1.02], [0.86, 2.7, -1.15], [1.15, 3.2, -1.4], [1.35, 3.95, -1.5]], 0.125, 0.025, 1, 0.4),
  ],
  stubs: [
    // The stub of a branch long dead, where the rail catches when it falls, and another higher up.
    branch([[0, 0.78, -1.62], [0.34, 0.9, -1.36], [0.62, 0.995, -1.2]], 0.1, 0.075, 1, 0.42, true),
    branch([[-0.1, 2.1, -1.3], [-0.5, 2.4, -1.05], [-0.72, 2.75, -1.0]], 0.13, 0.085, 1, 0.38, true),
  ],
  fine: [100, 62],
};

/**
 * The same ash a step further back, with nothing in the lane or low over it. On its left two great roots
 * part round a hollow where a small fire can burn: the higher one runs behind it, and the short one ends beside it.
 */
const BY_LANE: AshForm = {
  line: [[0, -0.25, -1.76], [-0.05, 0.45, -1.82], [-0.13, 1.2, -1.82], [-0.1, 1.9, -1.72], [0, 2.5, -1.42], [0.04, 3.05, -0.94], ...ASH_LINE.slice(6)],
  foot: [0, 0, -1.76],
  roots: [[0.35, 1.7, 0.16], [1.45, 0.62, 0.12], [4.6, 1.6, 0.17], [5.6, 1.9, 0.18]],
  great: [
    branch([[-0.1, 0.3, -1.98], [-0.6, 0.24, -2.22], [-1.15, 0.19, -2.43], [-1.75, 0.17, -2.54], [-2.3, 0.08, -2.5], [-2.8, 0.02, -2.6], [-3.3, -0.16, -2.56]], 0.34, 0.11, 1, 0.42),
    branch([[-0.1, 0.24, -1.62], [-0.55, 0.15, -1.48], [-0.95, 0.09, -1.42], [-1.3, 0.02, -1.38], [-1.62, -0.11, -1.4]], 0.24, 0.08, 1, 0.4),
  ],
  swells: [[3.5, 3, 0.2], [2.75, 1.5, 0.15]],
  low: [
    branch([[-0.02, 2.45, -1.46], [0.48, 2.77, -1.12], [0.88, 3.05, -0.68], [1.18, 3.32, 0.1], [1.2, 3.52, 0.95], [1.45, 3.47, 1.7], [1.75, 3.7, 2.35], [1.8, 4.25, 2.8]], 0.23, 0.035, 1, 0.38),
    branch([[0.0, 1.7, -1.66], [0.48, 2.02, -1.58], [0.8, 2.36, -1.6], [0.95, 2.86, -1.72], [1.22, 3.4, -1.85], [1.4, 4.1, -1.9]], 0.125, 0.025, 1, 0.4),
  ],
  stubs: [branch([[-0.1, 2.15, -1.5], [-0.46, 2.4, -1.34], [-0.64, 2.66, -1.28]], 0.12, 0.08, 1, 0.38, true)],
  fine: [72, 46],
};

interface Grown {
  trunk: Branch;
  limbs: Branch[];
  twigs: Branch[];
  roots: Branch[];
}

function ashGrown(form: AshForm): Grown {
  const random = mulberry32(4107);
  const t = branch(form.line, 0.5, 0.05);
  const limbs = [
    ...form.low,
    branch([[0, 3.1, -0.75], [-0.6, 3.55, -0.95], [-1.35, 3.85, -1.25], [-2.1, 4.35, -1.2], [-2.6, 5.15, -1.35], [-2.75, 6.0, -1.25]], 0.2, 0.03, 1, 0.33),
    branch([[-0.3, 4.3, -0.2], [0.4, 4.85, -0.35], [1.2, 5.25, -0.3], [1.75, 5.95, -0.5], [1.95, 6.9, -0.45]], 0.16, 0.03, 1, 0.26),
    branch([[-0.45, 4.8, -0.1], [-0.95, 5.35, 0.35], [-1.55, 5.7, 0.7], [-2.0, 6.4, 0.7], [-2.1, 7.2, 0.85]], 0.14, 0.03, 1, 0.24),
    branch([[-0.4, 5.6, -0.2], [-0.3, 6.1, -0.9], [-0.65, 6.6, -1.5], [-0.6, 7.4, -1.8]], 0.12, 0.025, 1, 0.2),
    branch([[-0.35, 5.8, -0.25], [0.2, 6.5, 0.2], [0.65, 7.3, 0.3], [0.7, 8.2, 0.15]], 0.11, 0.025, 1, 0.18),
  ];
  const twigs: Branch[] = [];
  for (const l of limbs) {
    const second = sprout(l, random, { count: Math.round(3 + l.long * 1.2), from: 0.35, angle: [0.55, 1.1], long: 0.46, thick: 0.55, tip: 0.014, crook: 0.22, lift: 0.42, sag: 0.1, up: 0.8 });
    twigs.push(...second);
    for (const s of second) twigs.push(...sprout(s, random, { count: 6, from: 0.3, angle: [0.5, 0.95], long: 0.5, thick: 0.6, tip: 0.011, crook: 0.14, lift: 0.5, up: 0.85, pairs: true, steps: 3 }));
    twigs.push(...sprout(l, random, { count: 6, from: 0.72, angle: [0.4, 0.8], long: 0.2, thick: 0.5, tip: 0.011, crook: 0.14, lift: 0.5, up: 0.9, pairs: true, steps: 3 }));
  }
  const top = { ...t, line: ASH_LINE.slice(7), long: 3.7, r0: 0.18 };
  const last = sprout(top, random, { count: 6, from: 0.3, angle: [0.5, 0.9], long: 0.38, thick: 0.5, tip: 0.014, crook: 0.2, lift: 0.35, up: 0.8 });
  twigs.push(...last);
  for (const s of last) twigs.push(...sprout(s, random, { count: 6, from: 0.3, angle: [0.5, 0.95], long: 0.5, thick: 0.6, tip: 0.011, crook: 0.14, lift: 0.5, up: 0.85, pairs: true, steps: 3 }));
  return { trunk: t, limbs, twigs, roots: [...form.great, ...rootsOf(form.foot, form.roots, random)] };
}

const ashThick = (t: number) => mix(0.5, 0.34, ease(0, 0.4, t)) * mix(1, 0.14, ease(0.32, 1, t));

/** An ash's wood, and the snow on it if it has any. */
function ashWood(form: AshForm, snow: boolean): { wood: Drawn[]; snow: Drawn[] } {
  const { limbs, twigs, roots, trunk: t } = ashGrown(form);
  const [sides, steps] = form.fine;
  const wood: BufferGeometry[] = [
    trunk(form.line, ashThick, 9.2, [...form.roots, ...form.swells], { sides, steps, seed: 3 }),
    ...limbs.map((l, i) => wooden(l, i + 11, undefined, 26)),
    ...roots.map((r, i) => wooden(r, i + 31, undefined, 10)),
    ...twigs.map((b, i) => wooden(b, i + 60)),
    ...form.stubs.map((b, i) => wooden(b, i + 7, 9, 5)),
  ];
  return { wood: wood.map((geometry) => ({ surface: "barkGrey", geometry })), snow: snow ? ashSnow([t, ...limbs], twigs, roots, form.great.length, form.stubs[form.stubs.length - 1]!) : [] };
}

/** The ash that stands clear of the lane, in snow. */
export const ashByLane = (): Drawn[] => {
  const { wood, snow } = ashWood(BY_LANE, true);
  return [...wood, ...snow];
};

/** The ash and its rail, bare or with snow lying on it. */
export function ash(snow: boolean): Drawn[] {
  const { wood: out, snow: lying } = ashWood(OVER_LANE, snow);
  // On the near side the rail's foot stands on a flat stone, and against a bigger one.
  out.push(
    { surface: "fieldstone", geometry: put(ball(1, [0.3, 0.17, 0.24], 0.16, 3, 1.3), [0.5, 0.135, 1.44]) },
    { surface: "fieldstone", geometry: put(ball(1, [0.38, 0.34, 0.26], 0.16, 3, 1.2), [0.56, 0.13, 1.82]) },
    { surface: "fieldstoneDark", geometry: put(ball(1, [0.18, 0.16, 0.16], 0.2, 2, 1.3), [0.12, 0.04, 1.66]) },
  );
  const a = slope("fallen");
  const way = (s: number, dy = 0): V3 => [RAIL.x, RAIL.y + Math.sin(a) * s + Math.cos(a) * dy, RAIL.z - Math.cos(a) * s + Math.sin(a) * dy];
  out.push({ part: "rail", surface: "woodPale", geometry: rod(way(-0.08), way(RAIL.long - 0.08), RAIL.r, RAIL.r * 0.8, 9, 0.006) });
  for (const [s, k] of [[0.7, 1], [1.35, -1], [2.05, 1], [2.75, -1]] as const) out.push({ part: "rail", surface: "wood", geometry: put(ball(0.03, [1, 1, 1.2], 0.2, 1), plus(way(s, 0.022), [0.03 * k, 0, 0])) });
  out.push(...lying);
  // On the two bigger stones.
  if (snow) for (const geometry of [put(ball(1, [0.31, 0.1, 0.2], 0.14, 2, 1.4), [0.56, 0.415, 1.83]), put(ball(1, [0.13, 0.05, 0.11], 0.14, 2, 1.4), [0.12, 0.185, 1.66])]) out.push({ surface: "snow", geometry });
  return out;
}

function ashSnow(big: Branch[], twigs: Branch[], roots: Branch[], great: number, stub: Branch): Drawn[] {
  const pads: (BufferGeometry | null)[] = [];
  const [t, ...limbs] = big;
  pads.push(snowOn({ ...t!, r0: 0.42, r1: 0.06 }, 0.07, 1, 0.3, 0.98));
  limbs.forEach((l, i) => pads.push(snowOn(l, 0.13, i + 2, 0.12, 0.97)));
  // The great roots come first, and carry it from the trunk on.
  roots.forEach((r, i) => pads.push(snowOn({ ...r, r0: r.r0 * 1.12 }, i < great ? 0.09 : 0.075, i + 20, i < great ? 0.14 : 0.3, 0.85)));
  twigs.forEach((b, i) => pads.push(snowOn(b, b.r0 > 0.03 ? 0.08 : 0.05, i + 40, 0.08, 0.95)));
  // On the broken stub up on the left.
  const [x, y, z] = stub.line[2]!;
  pads.push(put(ball(1, [0.09, 0.06, 0.09], 0.14, 1), [x, y + 0.02, z]));
  return pads.filter((g): g is BufferGeometry => g !== null).map((geometry) => ({ surface: "snow", geometry }));
}

const turnTo = (s: keyof typeof SLOPES): MadeState["parts"] => ({ rail: { turn: [slope(s) - slope("fallen"), 0, 0], about: [RAIL.x, RAIL.y, RAIL.z] } });
export const ASH_STATES: Readonly<Record<string, MadeState>> = {
  fallen: { label: "Rail fallen across" },
  low: { label: "Rail in the low fork", seconds: 1.1, parts: turnTo("low") },
  high: { label: "Rail in the high fork", seconds: 1.4, parts: turnTo("high") },
};

/** A box round the rail between two places across the lane, from the ground up to its top. */
const under = (s: keyof typeof SLOPES, from: number, to: number): BodyBox => {
  const top = RAIL.y + SLOPES[s] * (RAIL.z - from) + 0.06;
  return { at: [RAIL.x, top / 2, (from + to) / 2], size: [0.14, top, to - from], in: [s] };
};
export const ASH_BODY: readonly BodyBox[] = [
  { at: [-0.05, 1.1, -1.6], size: [1.05, 2.2, 1.0] },
  { at: [0.0, 2.75, -0.95], size: [0.8, 1.1, 0.8] },
  // The two great roots at the back, with the hollow for a fire between them.
  { at: [-0.75, 0.15, -2.5], size: [0.5, 0.3, 0.9] },
  { at: [0.75, 0.15, -2.5], size: [0.5, 0.3, 0.9] },
  { at: [0.55, 0.2, 1.7], size: [0.7, 0.4, 0.75] },
  // The rail, wherever it is lower than she is: right across the lane when it has fallen, and only its near end when it is propped.
  under("fallen", -1.1, 0),
  under("fallen", 0, 1.35),
  under("low", 0.24, 0.5),
  under("low", 0.5, 1.35),
  under("high", 0.72, 1.35),
];

export const ASH_REFERENCES: readonly Reference[] = [
  { title: "File:Jesion wyniosły w Bobrownikach Śląskich (2).jpg", maker: "PanRedaktor", year: "2019", collection: COMMONS, url: commons("Jesion_wynios%C5%82y_w_Bobrownikach_%C5%9Al%C4%85skich_(2).jpg"), licence: "CC BY-SA 4.0", took: "An old ash in winter: a trunk that divides low into bent limbs, an open crown, and thick twigs that turn up" },
  { title: "File:20171209Fraxinus excelsior1.jpg", maker: "AnRo0002", year: "2017", collection: COMMONS, url: commons("20171209Fraxinus_excelsior1.jpg"), licence: "CC0", took: "How a young ash's lower branches arch down and turn up again, and its grey bark" },
];

const oldAsh: MadeThing = {
  id: "old-ash",
  name: "Old crooked ash over a lane, with a fence rail",
  category: "foliage",
  settings: ["road", "forest", "yard"],
  draw: () => ash(false),
  states: ASH_STATES,
  body: ASH_BODY,
  references: ASH_REFERENCES,
  changed: "Bent over much further than the trees photographed, lower, and with fewer and thicker twigs, so that they show from far off.",
  guessed: "Its lean, its two forks, its roots and their hollows. The rail and the stones that hold its foot.",
};

// ---- Trees in leaf: a crown made of clumps, each on a branch of its own. ----

/** The nearest point of any branch to a place, and how thick it is there, from which a branch can reach it. */
function nearest(branches: readonly Branch[], to: V3): { p: V3; way: V3; r: number } {
  let best = { p: branches[0]!.line[0]!, way: [0, 1, 0] as V3, r: 0.05 };
  let least = Infinity;
  for (const b of branches) for (let t = 0.3; t <= 1; t += 0.07) {
    const { p, way } = along(b, t);
    // Branches go up and out, so what is above the place, or further out than it, is no use.
    const d = Math.hypot(p[0] - to[0], p[1] - to[1], p[2] - to[2]) + 2 * Math.max(0, p[1] - to[1]) + 2 * Math.max(0, Math.hypot(p[0], p[2]) - Math.hypot(to[0], to[2]));
    if (d < least) {
      least = d;
      best = { p, way, r: thickness(b, t) };
    }
  }
  return best;
}

/** A branch from the nearest limb to the middle of a clump, bending as it goes. */
function reaching(branches: readonly Branch[], to: V3, tip: number, random: Random): Branch {
  const { p, way, r } = nearest(branches, to);
  const d = plus(to, p, -1);
  const l = Math.hypot(...d);
  const off = (k: number): V3 => [(random() - 0.5) * k * l, (random() - 0.5) * k * l, (random() - 0.5) * k * l];
  return branch([p, plus(plus(p, way, l * 0.2), d, 0.16), plus(plus(p, d, 0.6), off(0.22)), to], Math.max(tip * 1.3, r * 0.62), tip, 2, r);
}

const OAK_LINE: V3[] = [[0, -0.25, 0], [0.06, 0.9, 0.03], [-0.04, 1.9, 0], [0.1, 2.9, 0.06], [0.0, 4.0, 0.0], [0.25, 5.4, 0.15], [0.05, 7.0, 0.0], [0.35, 8.8, 0.05], [0.25, 10.2, 0]];
const OAK_ROOTS: readonly Root[] = [[0.35, 2.1, 0.17], [1.5, 1.8, 0.15], [2.6, 2.2, 0.18], [3.7, 2.0, 0.17], [4.75, 2.1, 0.17], [5.6, 1.8, 0.15]];

function oak(): Drawn[] {
  const random = mulberry32(8211);
  const long = 10.6;
  const thick = (t: number) => {
    const y = t * long - 0.25;
    return y < 3 ? mix(0.86, 0.72, ease(0, 3, y)) : mix(0.72, 0.09, clamp((y - 3) / 7.2) ** 0.62);
  };
  const main: Branch[] = [];
  for (let i = 0; i < 9; i++) {
    const a = 0.5 + i * 2.4 + (random() - 0.5) * 0.4;
    const u = i / 8;
    const y = 2.35 + 2.6 * u;
    const l = mix(5.4, 3.9, u) * (0.88 + 0.24 * random());
    // The low limbs go out nearly level and lift at their ends, the high ones climb.
    const from: V3 = [Math.cos(a) * 0.12, y, Math.sin(a) * 0.12];
    main.push(branch(grown(from, [Math.cos(a), mix(0.42, 1.1, u), Math.sin(a)], l, random, { crook: 0.3, lift: mix(0.3, 0.1, u), sag: mix(0.16, 0, u), steps: 7 }), mix(0.36, 0.22, u), 0.06, 1, 0.6));
  }
  const all = [...main, branch(OAK_LINE.slice(4), 0.4, 0.08, 1, 0.4)];
  const leaves = new Leaves();
  const cores: BufferGeometry[] = [];
  const twigs: Branch[] = [];
  const add = (to: V3, size: number, flat: number) => {
    // None hangs lower than a grown person can walk under.
    const at: V3 = [to[0], Math.max(to[1], 2.75 + size * flat * 1.15), to[2]];
    const light = mix(0.8, 1.12, clamp((at[1] - 3.5) / 7));
    cores.push(clump(leaves, random, { at, size: [size, size * flat, size], tufts: Math.round(118 * size * size), each: 4, leaf: [0.32, 0.18], tone: [0.5 * light, 1.18 * light], droop: 0.15 }));
  };
  // Each limb carries leaves at its end and part of the way there.
  for (const l of main) {
    const [end, half] = [along(l, 1).p, along(l, 0.66).p];
    add(plus(end, [0, 0.25, 0]), 1.15 + 0.35 * random(), 0.66);
    add(plus(half, [(random() - 0.5) * 1.4, 0.7, (random() - 0.5) * 1.4]), 0.95 + 0.3 * random(), 0.62);
  }
  const N = 34;
  for (let i = 0; i < N; i++) {
    const y = 0.98 - (1.62 * (i + 0.5)) / N;
    const a = i * 2.39996 + (random() - 0.5) * 0.7;
    const h = Math.sqrt(1 - y * y);
    // An uneven crown: some clumps stand far out of it and some lie deep, with the sky between them.
    const k = 0.66 + 0.36 * random();
    const at: V3 = [Math.cos(a) * h * 5.9 * k, 7.0 + y * 4.5 * k, Math.sin(a) * h * 5.9 * k];
    add(at, 0.95 + 0.6 * random(), 0.58 + 0.16 * random());
    twigs.push(reaching(all, at, 0.035, random));
  }
  // Within the crown: fewer leaves, in the shade.
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + 1;
    const at: V3 = [Math.cos(a) * (1.3 + random()), 6 + i * 0.55, Math.sin(a) * (1.3 + random())];
    cores.push(clump(leaves, random, { at, size: [1.3, 1, 1.3], tufts: 60, leaf: [0.32, 0.18], tone: [0.3, 0.5] }));
  }
  return [
    { surface: "bark", geometry: trunk(OAK_LINE, thick, long, OAK_ROOTS, { sides: 92, steps: 44, ridges: 24, deep: 0.1, seed: 9, spread: 0.62, high: 0.55 }) },
    ...rootsOf([0, 0, 0], OAK_ROOTS, random, 0.3).map((r, i): Drawn => ({ surface: "bark", geometry: wooden(r, i + 31, undefined, 9) })),
    ...main.map((l, i): Drawn => ({ surface: "bark", geometry: wooden(l, i + 11, 18, 18) })),
    ...twigs.map((b, i): Drawn => ({ surface: "bark", geometry: wooden(b, i + 60, 6, 6) })),
    { surface: "leaves", geometry: leaves.geometry(5) },
    ...cores.map((geometry): Drawn => ({ surface: "leaves", geometry })),
  ];
}

const oldOak: MadeThing = {
  id: "old-oak",
  name: "Big old oak in leaf",
  category: "foliage",
  settings: ["field", "yard", "village", "road", "castle"],
  draw: oak,
  body: [
    { at: [0, 1.3, 0], size: [1.75, 2.6, 1.75] },
    { at: [0, 0.12, 0], size: [2.7, 0.24, 2.7] },
  ],
  references: [
    { title: "File:Püha tamm Võlla mõisa põllul kesk viljahakke.jpg", maker: "Johannes Pääsuke", year: "1913", collection: COMMONS, url: commons("P%C3%BCha_tamm_V%C3%B5lla_m%C3%B5isa_p%C3%B5llul_kesk_viljahakke.jpg"), licence: "Public domain", took: "The outline of a very old oak alone in a field: a crown of separate masses on bent limbs, low on its sides" },
    { title: "File:Tamme-Lauri tamm 2021 (2).jpg", maker: "Jaan Künnap", year: "2021", collection: COMMONS, url: commons("Tamme-Lauri_tamm_2021_(2).jpg"), licence: "CC BY-SA 4.0", took: "Its short thick trunk with a wide foot, a crown wider than high, and sky between its clumps" },
    { title: "File:Tamme-lauri tamm õhtuvalguses.jpg", maker: "Martin Suuroja", year: "2016", collection: COMMONS, url: commons("Tamme-lauri_tamm_%C3%B5htuvalguses.jpg"), licence: "CC BY-SA 3.0", took: "How its limbs leave the trunk and fork" },
    { title: "File:Tamme-Lauri tamm.jpg", maker: "Andres.Kuusk", year: "2004", collection: COMMONS, url: commons("Tamme-Lauri_tamm.jpg"), licence: "CC SA 1.0", took: "Deep bark in long ridges that run out into the foot" },
  ],
  changed: "Smaller than the oaks photographed, with leaves twice their size, so that they show from far off.",
  guessed: "Its height and width.",
};

// ---- The apple tree. ----

const APPLE_LINE: V3[] = [[0, -0.2, 0], [0.05, 0.35, 0.02], [-0.03, 0.75, 0.05], [0.06, 1.15, 0.02], [0.02, 1.5, 0]];
const APPLE_ROOTS: readonly Root[] = [[0.4, 0.6, 0.055], [2.3, 0.65, 0.06], [4.2, 0.6, 0.055]];

function apple(): Drawn[] {
  const random = mulberry32(2718);
  const thick = (t: number) => mix(0.17, 0.12, t);
  const main: Branch[] = [];
  for (let i = 0; i < 6; i++) {
    const a = 0.3 + i * 2.4;
    const from = along(branch(APPLE_LINE, 0.17, 0.12), 0.68 + 0.05 * i).p;
    main.push(branch(grown(from, [Math.cos(a), 0.75 + 0.12 * i, Math.sin(a)], 1.65 + 0.35 * random(), random, { crook: 0.42, lift: 0.05, sag: 0.1, steps: 6 }), 0.09, 0.018, 1, 0.12));
  }
  const leaves = new Leaves();
  const cores: BufferGeometry[] = [];
  const twigs: Branch[] = [];
  const fruit: BufferGeometry[] = [];
  const N = 25;
  for (let i = 0; i < N; i++) {
    const y = 0.95 - (1.62 * (i + 0.5)) / N;
    const a = i * 2.39996 + (random() - 0.5) * 0.6;
    const h = Math.sqrt(1 - y * y);
    const k = 0.72 + 0.24 * random();
    const size = 0.42 + 0.26 * random();
    const at: V3 = [Math.cos(a) * h * 2.0 * k, 2.2 + y * 1.1 * k, Math.sin(a) * h * 2.0 * k];
    const light = mix(0.8, 1.1, clamp((at[1] - 1.3) / 2));
    cores.push(clump(leaves, random, { at, size: [size, size * 0.74, size], tufts: Math.round(230 * size), each: 4, leaf: [0.14, 0.072], tone: [0.55 * light, 1.16 * light], droop: 0.1 }, 0.42));
    twigs.push(reaching(main, at, 0.012, random));
    // Apples hang from the outside of each clump, most of them low on it, two together here and there.
    const n = y > 0.8 ? 1 : 2 + Math.floor(random() * 2);
    for (let j = 0; j < n; j++) {
      const b = a + (random() - 0.5) * 2.2;
      const low = -0.75 + 1.1 * random();
      const w = Math.sqrt(1 - low * low) * size * 0.98;
      const p: V3 = [at[0] + Math.cos(b) * w, at[1] + low * size * 0.8, at[2] + Math.sin(b) * w];
      fruit.push(put(ball(0.052 + 0.008 * random(), [1, 0.9, 1], 0.05, 1), p));
      if (random() < 0.4) fruit.push(put(ball(0.05, [1, 0.9, 1], 0.05, 1), plus(p, [0.07 * Math.cos(b + 1.5), -0.05, 0.07 * Math.sin(b + 1.5)])));
    }
  }
  // Straight young shoots stand up out of the top of an old apple tree.
  const shoots: Branch[] = [];
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4;
    const d = 1.75 * Math.sqrt((i + 0.5) / 17);
    const from: V3 = [Math.cos(a) * d, 2.95 - 0.17 * d * d, Math.sin(a) * d];
    const l = 0.6 + 0.45 * random();
    const shoot = branch(grown(from, [Math.cos(a) * 0.25 * d, 1, Math.sin(a) * 0.25 * d], l, random, { crook: 0.08, lift: 0.1, steps: 3 }), 0.012, 0.006, 3);
    shoots.push(shoot);
    for (let j = 0; j < 14; j++) {
      const { p, way } = along(shoot, 0.12 + 0.88 * (j / 13));
      const b = j * 2.4;
      const out: V3 = [Math.cos(b), 0.5, Math.sin(b)];
      leaves.leaf(p, plus(out, way, 0.6), unit([-Math.cos(b) * 0.3, 1, -Math.sin(b) * 0.3]), 0.15, 0.08, 0.95 + 0.25 * random());
    }
  }
  const wood = [
    trunk(APPLE_LINE, thick, 1.75, APPLE_ROOTS, { sides: 40, steps: 18, ridges: 11, deep: 0.1, seed: 4, spread: 0.55, high: 0.14 }),
    ...rootsOf([0, 0, 0], APPLE_ROOTS, random, 0.11).map((r, i) => wooden(r, i + 31, 6, 6)),
    ...main.map((l, i) => wooden(l, i + 11, 9, 12)),
    ...twigs.map((b, i) => wooden(b, i + 60, 4, 4)),
    ...shoots.map((b, i) => wooden(b, i + 120, 3, 2)),
    wooden(branch([[0, 0.8, 0], [-0.18, 0.98, 0.1], [-0.27, 1.08, 0.14]], 0.05, 0.04, 1, 0.13, true), 7, 7, 3),
  ];
  // The ball of earth it is pulled up with, and its roots torn off all round.
  const earth: Drawn[] = [{ surface: "earth", geometry: put(ball(0.56, [1, 0.72, 1], 0.32, 4, 2.4), [0, -0.33, 0]) }];
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4;
    const down = -0.1 - 0.75 * ((i * 7) % 17) / 17;
    const from: V3 = [Math.cos(a) * 0.25, -0.28 + down * 0.25, Math.sin(a) * 0.25];
    earth.push({ surface: "woodDark", geometry: wooden(branch(grown(from, [Math.cos(a), down, Math.sin(a)], 0.55 + 0.4 * random(), random, { crook: 0.45, lift: -0.2, steps: 5 }), 0.034 + 0.02 * random(), 0.006, 1, 0), i + 200, 5, 6) });
  }
  return [
    ...wood.map((geometry): Drawn => ({ surface: "barkGrey", geometry, part: "tree" })),
    { surface: "leaves", geometry: leaves.geometry(6), part: "tree" },
    ...cores.map((geometry): Drawn => ({ surface: "leaves", geometry, part: "tree" })),
    ...fruit.map((geometry): Drawn => ({ surface: "apple", geometry, part: "apples" })),
    ...earth.map((d): Drawn => ({ ...d, part: "roots" })),
  ];
}

/** Pulled up and laid down, it rests on its ball of earth and the edge of its crown. */
const LAID = { at: [-1.25, 0.52, 0], turn: [0.12, 0, -1.06] } as const;

const appleTree: MadeThing = {
  id: "apple-tree",
  name: "Old apple tree",
  category: "foliage",
  settings: ["yard", "village", "castle", "field"],
  draw: apple,
  states: {
    fruit: { label: "With apples", parts: { roots: { hidden: true } } },
    bare: { label: "Apples gone", parts: { roots: { hidden: true }, apples: { hidden: true } } },
    uprooted: { label: "Pulled up whole", seconds: 1.4, parts: { tree: LAID, apples: LAID, roots: LAID } },
  },
  body: [
    { at: [0.01, 0.65, 0.02], size: [0.42, 1.3, 0.42], in: ["fruit", "bare"] },
    { at: [-1.35, 0.5, 0], size: [1.1, 1.0, 1.1], in: ["uprooted"] },
    { at: [0.7, 0.9, 0], size: [3.0, 1.8, 2.6], in: ["uprooted"] },
  ],
  references: [
    { title: "File:Livadă de meri.jpg", maker: "Ciuca Iuliana", year: "2021", collection: COMMONS, url: commons("Livad%C4%83_de_meri.jpg"), licence: "CC BY-SA 4.0", took: "The outline: a short trunk, a low wide crown with gaps, young shoots standing up out of it, and where the apples are" },
    { title: "File:Bountiful harvest - Flickr - Muffet.jpg", maker: "liz west from Boxborough, MA, USA", year: "2013", collection: COMMONS, url: commons("Bountiful_harvest_-_Flickr_-_Muffet.jpg"), licence: "CC BY 2.0", took: "How the apples hang, singly and in twos, on the outside of the leaves" },
    { title: "File:Orchard - Flickr - ms.Tea.jpg", maker: "tracy ducasse from Massachusetts, usa", year: "2005", collection: COMMONS, url: commons("Orchard_-_Flickr_-_ms.Tea.jpg"), licence: "CC BY 2.0", took: "Its crooked limbs and their upright shoots, seen without leaves" },
  ],
  changed: "Leaves and apples larger than life, so that they show from far off.",
  guessed: "The tree pulled up whole: the ball of earth, its roots and how it lies.",
};

// ---- The spruce torn up by its roots. ----

/** Where the fallen trunk's middle runs, from its roots to its top, and how thick it is there. */
const FELLED: V3[] = [[-4.25, 0.98, 0], [-3.4, 0.86, 0.02], [-2.0, 0.66, -0.05], [-0.4, 0.47, 0.02], [1.2, 0.36, 0.06], [2.9, 0.34, 0], [4.55, 0.42, -0.08]];

function uprooted(): Drawn[] {
  const random = mulberry32(6150);
  const stemOf = branch(FELLED, 0.24, 0.02);
  const thick = (t: number) => mix(0.235, 0.02, clamp(t) ** 1.35) + 0.12 * Math.exp(-t * 26);
  const bark = (t: number, a: number) => smoothScales(t * 8.9, a);
  const out: Drawn[] = [
    { surface: "bark", geometry: stem(FELLED, (t, a) => thick(t) * (0.95 + 0.1 * bark(t, a)), { sides: 26, steps: 60, seed: 21, tone: (t, a) => 0.6 + 0.55 * bark(t, a) }) },
  ];
  // Dead stubs, broken off where the trunk has no boughs.
  for (let i = 0; i < 13; i++) {
    const t = 0.1 + 0.032 * i;
    const { p } = along(stemOf, t);
    const a = i * 2.4 + 0.4;
    // None on top of the middle, where it is climbed over.
    if (Math.sin(a) > 0.5 && t > 0.25) continue;
    const l = 0.16 + 0.22 * random();
    out.push({ surface: "bark", geometry: wooden(branch([p, plus(p, [0.1 * l, Math.sin(a) * 0.6 * (l + 0.2), Math.cos(a) * 0.6 * (l + 0.2)]), plus(p, [0.3 * l, Math.sin(a) * (l + 0.2), Math.cos(a) * (l + 0.2)])], 0.024, 0.014, 1, thick(t), true), i + 300, 5, 3) });
  }
  const needles = new Leaves();
  for (let i = 0; i < 16; i++) {
    const u = i / 15;
    const { p } = along(stemOf, 0.5 + 0.48 * u);
    const n = Math.round(9 - 4.5 * u);
    const start = random() * 6;
    for (let k = 0; k < n; k++) {
      const a = start + ((k + 0.5 * random()) / n) * PI * 2;
      const [c, up] = [Math.cos(a), Math.sin(a)];
      const under = up < -0.2;
      const long = mix(1.75, 0.32, u ** 0.85) * (0.7 + 0.5 * random()) * (under ? 0.8 : 1);
      // The boughs under it are crushed out flat along the ground. Those above stand up, lean to its top and hang over.
      const way: V3 = [0.4 + 0.5 * random(), under ? -0.1 : up * 0.85, c + (under ? Math.sign(c) * 0.6 : 0)];
      const face = unit([0.35, 0.75 * (1 - Math.max(0, up)) + 0.15, Math.sign(c) * 0.75 * Math.max(0, up)]);
      bough(needles, random, plus(p, [0, under ? 0 : 0.02, 0]), way, long, under ? 0.03 : 0.3 + 0.25 * random(), { tufts: long > 0.6 ? 11 : 6, wide: 0.27, tone: 1.1, hang: under ? 0.05 : 0.5, narrow: 0.4, up: face });
      if (long > 0.8) out.push({ surface: "bark", geometry: wooden(branch([p, plus(p, unit(way), long * 0.4), plus(plus(p, unit(way), long * 0.8), [0, under ? 0 : -0.12 * long, 0])], 0.022, 0.007, 1, 0.1), i * 20 + k + 500, 4, 3) });
    }
  }
  out.push({ surface: "needles", geometry: needles.geometry(8) });
  out.push({ surface: "needles", geometry: toned(rod([1.0, 0.36, 0.04], [4.2, 0.4, -0.05], 0.26, 0.05, 8, 0.05), 0.6) });

  // The plate: a wall of earth as wide as the roots ran, flat towards the trunk, where the moss grew, and torn on its other side.
  const middle: V3 = [-4.36, 0.95, 0];
  out.push({ surface: "earth", geometry: toned(put(ball(1, [0.3, 1.12, 1.3], 0.3, 5, 2.3), middle), (x) => mix(0.7, 1.1, ease(-4.2, -4.75, x))) });
  for (const [y, z, r] of [[1.45, 0.5, 0.52], [1.3, -0.6, 0.55], [0.6, 0.85, 0.42], [0.5, -0.8, 0.4], [1.75, -0.1, 0.4]] as const) out.push({ surface: "moss", geometry: put(ball(r, [0.24, 1, 1], 0.3, 3, 2.6), [-4.17, y, z]) });
  for (const [y, z, r] of [[1.25, 0.45, 0.12], [0.7, -0.5, 0.15], [1.5, -0.55, 0.09]] as const) out.push({ surface: "fieldstone", geometry: put(ball(r, [0.8, 0.8, 1], 0.2, 2), [-4.62, y, z]) });
  const roots: Branch[] = [];
  for (let i = 0; i < 19; i++) {
    const a = (i / 19) * PI * 2 + (random() - 0.5) * 0.25;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // They run along the torn face, out past its edge, and end where they broke. None goes into the ground far.
    const reach = (1.35 + 0.5 * random()) * (s < -0.3 ? 0.62 : 1);
    const at = (k: number, x: number): V3 => [-4.5 - x, Math.max(-0.05, 0.95 + s * reach * k + (random() - 0.5) * 0.1), c * reach * 1.12 * k + (random() - 0.5) * 0.12];
    const root = branch([at(0.05, 0.05), at(0.35, 0.16), at(0.6, 0.12), at(0.82, 0.06 + 0.1 * random()), at(1, 0.25 * (random() - 0.3))], 0.085 + 0.03 * random(), 0.018, 1, 0);
    roots.push(root);
    roots.push(...sprout(root, random, { count: 3, from: 0.45, angle: [0.4, 0.9], long: 0.4, thick: 0.5, tip: 0.008, crook: 0.35, lift: -0.35, up: 0, steps: 4 }));
  }
  // Thin ones hang from the top edge and the face.
  for (let i = 0; i < 26; i++) {
    const z = (random() - 0.5) * 2.1;
    const y = 0.95 + (0.3 + 0.75 * random()) * Math.sqrt(Math.max(0.05, 1 - (z / 1.4) ** 2));
    roots.push(branch(grown([-4.52, y, z], [-0.7, -0.2, (random() - 0.5) * 0.8], 0.3 + 0.35 * random(), random, { crook: 0.3, lift: -1.2, steps: 4 }), 0.012, 0.005, 2, 0));
  }
  out.push(...roots.map((b, i): Drawn => ({ surface: "woodDark", geometry: wooden(b, i + 400, b.r0 > 0.06 ? 7 : undefined, b.r0 > 0.06 ? 8 : 4) })));
  // The torn ground it stood in: loose earth in heaps about the foot of the plate.
  out.push({
    surface: "earth",
    geometry: strewn(every(-6.1, -3.5, 0.13), every(-1.7, 1.7, 0.13), (x, z) => {
      const d = Math.hypot((x + 4.75) / 1.15, z / 1.45);
      const rim = Math.exp(-(((d - 0.72) / 0.2) ** 2));
      return (0.05 + 0.13 * rim) * ease(1.1, 0.75, d + 0.18 * rolls(x * 2, 1, z * 2)) * (0.7 + 0.6 * rolls(x * 3, 4, z * 3)) + 0.16 * Math.exp(-(((x + 4.4) / 0.3) ** 2)) * ease(1.35, 0.9, Math.abs(z)) - 0.012;
    }, (x, z) => 0.75 + 0.3 * ease(0.4, 1, Math.hypot((x + 4.75) / 1.15, z / 1.45)) + 0.1 * rolls(x * 4, 2, z * 4), 23),
  });
  return out;
}

/** How far a spruce's bark stands out in flakes, from 0 to 1. */
const smoothScales = (along: number, a: number) => 0.5 + 0.5 * rolls(Math.cos(a) * 3.2, along * 4.5, Math.sin(a) * 3.2);

const uprootedSpruce: MadeThing = {
  id: "uprooted-spruce",
  name: "Spruce torn up by its roots",
  category: "foliage",
  settings: ["forest", "road"],
  draw: uprooted,
  body: [
    { at: [-4.42, 1.0, 0], size: [0.75, 2.0, 2.5] },
    { at: [-3.0, 0.52, 0], size: [2.1, 1.04, 0.44] },
    { at: [-1.1, 0.36, 0], size: [1.7, 0.72, 0.4] },
    { at: [0.3, 0.29, 0.03], size: [1.1, 0.58, 0.36] },
    { at: [2.5, 0.45, 0], size: [3.3, 0.9, 1.5] },
  ],
  references: [
    { title: "File:Chotěboř, lesní cesta a vyvrácený strom.jpg", maker: "ŠJů", year: "2022", collection: COMMONS, url: commons("Chot%C4%9Bbo%C5%99,_lesn%C3%AD_cesta_a_vyvr%C3%A1cen%C3%BD_strom.jpg"), licence: "CC BY 4.0", took: "The whole: a straight trunk lying, its flat plate of roots on edge beside a road, taller than a person" },
    { title: "File:Abattage culée noire sapin Molières 12.jpg", maker: "Moinats", year: "2019", collection: COMMONS, url: commons("Abattage_cul%C3%A9e_noire_sapin_Moli%C3%A8res_12.jpg"), licence: "CC BY-SA 4.0", took: "The torn face: lumps of earth between roots that run out past its edge and are broken off" },
  ],
  changed: "A shorter tree than those photographed, with its boughs still on it. Its earth is brown, not red.",
  guessed: "How its boughs lie. The heaps of loose earth.",
};

// ---- The haystack. ----

/** How far out a stack stands at a height: widest above its foot, then in to a point. */
const STACK: readonly (readonly [y: number, r: number])[] = [[0, 1.1], [0.3, 1.2], [0.8, 1.29], [1.25, 1.24], [1.7, 1.06], [2.1, 0.82], [2.5, 0.52], [2.8, 0.27], [3.0, 0.08]];
function stackOut(a: number, y: number): number {
  const i = Math.max(1, STACK.findIndex(([h]) => h >= y));
  const [[y0, r0], [y1, r1]] = [STACK[i - 1]!, STACK[i]!];
  const r = mix(r0, r1, clamp((y - y0) / (y1 - y0)));
  const [c, s] = [Math.cos(a), Math.sin(a)];
  // It has settled unevenly, and rain and the rake have drawn it down in locks.
  return r * (1 + 0.1 * rolls(c * 1.2 + 3, y * 0.8, s * 1.2)) + 0.035 * rolls(c * 4.5, y * 0.8 + 7, s * 4.5) * Math.min(1, r * 2);
}
const lock = (a: number, y: number) => 0.5 + 0.5 * rolls(Math.cos(a) * 11, y * 1.3, Math.sin(a) * 11);
const onStack = (a: number, y: number, more = 0): V3 => {
  const r = stackOut(a, y) + 0.035 * lock(a, y) + more;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
};
/** How far a place on it is from the middle of the hollow in its front: 1 at the hollow's edge. */
const HOLLOW = { half: 0.4, high: 1.24, deep: 0.9 };
const fromHollow = (a: number, y: number) => {
  const off = Math.atan2(Math.sin(a - PI / 2), Math.cos(a - PI / 2));
  return (Math.abs(off / HOLLOW.half) ** 2.4 + (y / HOLLOW.high) ** 2.4) ** (1 / 2.4);
};

/** Its grain runs down it, on its slope as on its sides. */
const downStack = ([x, y, z]: V3): V3 => {
  const r = Math.hypot(x, z) || 1;
  return [(x / r) * 1.2, y * 1.25 - r * 0.6, (z / r) * 1.2];
};

function haystack(): Drawn[] {
  const random = mulberry32(1904);
  const [round, up] = [96, 44];
  const place = (i: number, j: number): [number, number] => [(i / round) * PI * 2, 3.0 * (j / up)];
  const side = (inFront: boolean) => {
    const points: number[] = [];
    const tones: number[] = [];
    const faces: number[] = [];
    const grain: number[] = [];
    for (let j = 0; j <= up; j++) for (let i = 0; i < round; i++) {
      const [a, y] = place(i, j);
      const p = onStack(a, j === 0 ? -0.03 : y);
      points.push(...p);
      grain.push(...downStack(p));
      tones.push((0.84 + 0.2 * lock(a, y)) * mix(0.72, 1.04, ease(0, 0.7, y)));
    }
    for (let j = 0; j < up; j++) for (let i = 0; i < round; i++) {
      const [a, y] = place(i + 0.5, j + 0.5);
      if (fromHollow(a, y) < 1 !== inFront) continue;
      const [q, r] = [j * round + i, j * round + ((i + 1) % round)];
      faces.push(q, q + round, r, r, q + round, r + round);
    }
    return skin(points, faces, tones, 41, grain);
  };
  const out: Drawn[] = [
    { surface: "hayOld", geometry: side(false) },
    { surface: "hayOld", geometry: side(true), part: "front" },
    { surface: "hayOld", geometry: put(ball(0.11, [1, 1.5, 1], 0.25, 2, 3), [0.01, 2.97, 0]) },
  ];
  // Locks of hay, all combed down, loose at their ends: longest under the shoulder and at the foot.
  const strands = { still: new Leaves(downStack), front: new Leaves(downStack) };
  for (let i = 0; i < 1500; i++) {
    const a = i * 2.39996 + random() * 0.2;
    const y = 2.98 * (1 - Math.sqrt((i + 0.5) / 1500) * 0.985);
    const near = fromHollow(a, y);
    const l = (0.24 + 0.3 * random()) * (y > 2.3 ? 0.8 : 1);
    const from = onStack(a, y, 0.004);
    const to = onStack(a + (random() - 0.5) * 0.12, Math.max(0.0, y - l), 0.03 + 0.05 * random() ** 3);
    const outwards: V3 = [Math.cos(a), 0.35, Math.sin(a)];
    (near < 1.02 ? strands.front : strands.still).leaf(from, plus(to, from, -1), outwards, Math.min(l, y * 1.05 + 0.05), 0.03 + 0.025 * random(), 0.84 + 0.3 * random(), 0.3, 1);
  }
  // Round the hollow's edge it hangs loose over the opening.
  for (let i = 0; i < 150; i++) {
    const t = (i / 149) * PI;
    const [w, h] = [Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.83, Math.sin(t) ** 0.83];
    const a = PI / 2 + w * HOLLOW.half * (1 + 0.06 * random());
    const from = onStack(a, h * HOLLOW.high * 1.03, 0.015);
    if (from[1] > 0.2) strands.still.leaf(from, [-w * 0.5 * Math.cos(a - PI / 2) + (random() - 0.5) * 0.4, -1, -0.15 + 0.4 * random()], [Math.cos(a), 0.3, Math.sin(a)], 0.14 + 0.17 * random(), 0.03, 0.7 + 0.5 * random(), 0.25, 1);
  }
  out.push({ surface: "hayOld", geometry: strands.still.geometry(9) }, { surface: "hayOld", geometry: strands.front.geometry(10), part: "front" });
  // Inside the hollow the hay is still yellow, and it is dark at the back.
  const [across, deep] = [20, 9];
  const points: number[] = [];
  const tones: number[] = [];
  const faces: number[] = [];
  for (let j = 0; j <= deep; j++) for (let i = 0; i <= across; i++) {
    const k = 1.1 * (1 - j / deep);
    const t = (i / across) * PI;
    const [w, h] = [Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.83, Math.sin(t) ** 0.83];
    const a = PI / 2 - w * HOLLOW.half * k;
    const y = Math.max(0, h * HOLLOW.high * k);
    const p = onStack(a, y, -0.02);
    const back = k < 1 ? HOLLOW.deep * (1 - k ** 3) ** 0.5 : 0;
    const bump = back > 0 ? 0.05 * rolls(w * k * 4, h * k * 4, 3) : 0;
    points.push(p[0], y - 0.02 + bump * 0.6, p[2] - back + bump);
    tones.push(mix(0.85, 0.36, ease(0, HOLLOW.deep, back)) * (0.85 + 0.3 * random()));
    if (j < deep && i < across) {
      const q = j * (across + 1) + i;
      faces.push(q, q + 1, q + across + 1, q + 1, q + across + 2, q + across + 1);
    }
  }
  out.push({ surface: "hayDry", geometry: skin(points, faces, tones, 44) });
  // A bed of hay on its floor, and what was pulled out, in a heap beside it.
  out.push({ surface: "hayDry", geometry: toned(put(ball(1, [0.44, 0.07, 0.42], 0.2, 3, 3), [0, 0.02, 0.62]), 0.75) });
  const heap = new Leaves();
  const heaps: readonly (readonly [V3, V3])[] = [[[0.82, 0.08, 1.62], [0.46, 0.24, 0.34]], [[0.35, 0.03, 1.78], [0.4, 0.1, 0.26]]];
  for (const [at, size] of heaps) {
    out.push({ surface: "hayDry", part: "pulled", geometry: put(ball(1, size, 0.3, 3, 2.4), at) });
    for (let i = 0; i < 130; i++) {
      const [a, y] = [i * 2.4, random()];
      const h = Math.sqrt(1 - y * y);
      const v: V3 = [Math.cos(a) * h, y, Math.sin(a) * h];
      heap.leaf([at[0] + v[0] * size[0], at[1] + v[1] * size[1], at[2] + v[2] * size[2]], [random() - 0.5 + v[0], -0.5 * random(), random() - 0.5 + v[2]], v, 0.2 + 0.2 * random(), 0.028, 0.75 + 0.5 * random());
    }
  }
  out.push({ surface: "hayDry", part: "pulled", geometry: heap.geometry(11) });
  // The pole it is built round, and poles leaned on it against the wind.
  out.push({ surface: "woodGrey", geometry: rod([0.01, 2.75, 0], [0.05, 3.55, 0.02], 0.05, 0.038, 8, 0.004) });
  for (const [a, y, more, r] of [[0.3, 1.95, 0.72, 0.042], [2.8, 2.05, 0.68, 0.046], [4.9, 1.9, 0.74, 0.044]] as const) {
    const top = onStack(a, y, 0.045);
    const foot = onStack(a - 0.1, 0.02, more);
    const way = unit(plus(top, foot, -1));
    out.push({ surface: "woodGrey", geometry: stem([foot, plus(plus(foot, plus(top, foot, -1), 0.5), [0.02, 0, 0.03]), plus(top, way, 0.4)], (t) => r * (1.1 - 0.4 * t), { sides: 8, steps: 8, seed: Math.round(a * 10), end: "broken" }) });
  }
  return out;
}

const stack: MadeThing = {
  id: "haystack",
  name: "Haystack round a pole",
  category: "prop",
  settings: ["field", "yard", "road"],
  draw: haystack,
  states: {
    whole: { label: "Whole", parts: { pulled: { hidden: true } } },
    opened: { label: "A hollow pulled in its front", parts: { front: { hidden: true } } },
  },
  body: [
    { at: [0, 1.0, 0], size: [2.5, 2.0, 2.0], in: ["whole"] },
    { at: [0, 1.0, 0], size: [1.7, 2.0, 2.5], in: ["whole"] },
    { at: [0, 2.45, 0], size: [1.2, 0.95, 1.2] },
    // With its front opened: its back, its two sides, and what is over the hollow.
    { at: [0, 1.0, -0.45], size: [2.4, 2.0, 1.5], in: ["opened"] },
    { at: [-0.82, 0.8, 0.55], size: [0.7, 1.6, 0.7], in: ["opened"] },
    { at: [0.82, 0.8, 0.55], size: [0.7, 1.6, 0.7], in: ["opened"] },
    { at: [0, 1.62, 0.6], size: [1.1, 0.78, 0.8], in: ["opened"] },
  ],
  references: [
    { title: "Heinakuhi, kuhjavardaks on kasvav puu, ERM Fk 904:106", maker: "Aino Järvesoo", year: "1938–1939", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/704810", licence: "CC BY 4.0", took: "The outline of a stack round a pole: widest low down, straight in to a point, its hay all combed downwards" },
    { title: "Heinakuhi ja saadud (kokad), ERM Fk 452:46", maker: "Ferdinand Linnus", year: "1925", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/652461", licence: "CC BY 4.0", took: "Its round shoulder, and that it is narrower at the ground" },
    { title: "Heinakuhi, AM N 5647:416", maker: "maker not stated", year: "about 1900–1910", collection: "Eesti Ajaloomuuseum SA", url: "https://www.muis.ee/museaalview/2077056", licence: "none stated", took: "Poles leaned against a stack, and how hay hangs loose over a place where it was pulled out" },
  ],
  changed: "Round a cut pole, where the stack photographed stands round a growing pine.",
  guessed: "Its size, from a stack with people beside it. The hollow.",
};

// ---- The gatepost. ----

/** How much of it is in the ground, and how much stands above. It is built whole from the end up, and stands sunk by its lower part. */
const POST = { under: 0.65, over: 1.7, r: 0.125 };

function gatepost(): Drawn[] {
  const random = mulberry32(1912);
  const long = POST.under + POST.over;
  const line: V3[] = [[0.01, 0, 0], [-0.012, 0.65, 0.01], [0.015, 1.4, 0.0], [0, long, -0.012]];
  // Dried in the sun, it has split along its length in a few places.
  const cracks = (a: number, y: number) => {
    const split = ([[1.1, 0.75, 2.3], [2.35, 1.3, 2.4], [4.0, 0.7, 1.7], [5.5, 1.2, 2.4]] as const).reduce((n, [at, from, to]) => {
      const off = Math.atan2(Math.sin(a - at - 0.12 * rolls(y * 2.2, at, 0)), Math.cos(a - at - 0.12 * rolls(y * 2.2, at, 0)));
      return Math.max(n, Math.exp(-((off / 0.15) ** 2)) * ease(from, from + 0.25, y) * ease(to, to - 0.25, y));
    }, 0);
    return ridged(a, y, 7, 5, 0.08) * (1 - split) - 0.6 * split;
  };
  // Its end is cut to a blunt point with an axe, in four faces, and charred so that it lasts in the ground.
  const point = (y: number, a: number) => (y < 0.36 ? mix(0.36, 1, y / 0.36) * (1 - 0.12 * Math.abs(Math.sin(2 * a))) : 1);
  const of = (from: number, to: number, seed: number, end: "point" | "broken") => {
    const part = [0, 0.33, 0.67, 1].map((k): V3 => along(branch(line, 1, 1), mix(from, to, k) / long).p);
    return stem(part, (t, a) => {
      const y = mix(from, to, t);
      return POST.r * mix(1.04, 0.9, y / long) * point(y, a) * (0.95 + 0.08 * cracks(a, y)) * (1 + 0.03 * rolls(Math.cos(a), y * 2, Math.sin(a)));
    }, { sides: 48, steps: Math.max(6, Math.round((to - from) / 0.09)), seed, end, tone: (t, a) => 0.55 + 0.55 * cracks(a, mix(from, to, t)) });
  };
  const out: Drawn[] = [
    { surface: "woodGrey", part: "post", geometry: of(POST.under - 0.12, long, 1, "broken") },
    { surface: "woodCharred", part: "post", geometry: of(0, POST.under - 0.08, 2, "point") },
    { surface: "woodCharred", part: "post", geometry: put(ball(0.045, [1, 0.5, 1], 0.1, 1), [0.01, 0.012, 0]) },
  ];
  // The hinge: a strip of wood bent hot round the post and out in an eye, in which the gate's own post turned.
  const y = POST.under + 1.36;
  const n = 40;
  const loop = Array.from({ length: n }, (_, i): V3 => {
    const t = (i / n) * PI * 2;
    const x = 0.115 - 0.255 * Math.cos(t);
    // Narrower at its neck, between the post and the eye.
    const wide = 0.137 - 0.055 * ease(0.02, 0.24, x);
    return [x, 0.05 * x, wide * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.62];
  });
  const section = [[-0.012, -0.04], [-0.012, 0.04], [0.012, 0.036], [0.012, -0.036]] as const;
  const points: number[] = [];
  const grain: number[] = [];
  const faces: number[] = [];
  const tones: number[] = [];
  for (let c = 0; c < 4; c++) {
    // Each of its four sides has points of its own, so that its edges are sharp.
    const [p, q] = [section[c]!, section[(c + 1) % 4]!];
    for (let i = 0; i < n; i++) {
      const [before, at, after] = [loop[(i + n - 1) % n]!, loop[i]!, loop[(i + 1) % n]!];
      const way = unit(plus(after, before, -1));
      for (const [out1, high] of [p, q]) {
        points.push(at[0] + way[2] * out1, y + at[1] + high * (1 + 0.12 * rolls(i * 0.3, c, 1)), at[2] - way[0] * out1);
        grain.push(high, i * 0.022, out1);
        tones.push(c === 1 ? 1.1 : 0.95);
      }
      const [a0, b0] = [(c * n + i) * 2, (c * n + ((i + 1) % n)) * 2];
      faces.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
    }
  }
  out.push({ surface: "wood", part: "post", geometry: skin(points, faces, tones, 51, grain) });
  // It is pegged to itself at its neck, and wedged against the post.
  for (const dy of [0.018, -0.016]) out.push({ surface: "woodDark", part: "post", geometry: rod([0.155, y + dy, -0.15], [0.165, y + dy + 0.01, 0.15], 0.011, 0.009, 6) });
  // The ground: trodden up round its foot, then broken as it works loose, and a hole when it is out.
  const heap = (seed: number, high: number, reach: number, inner: number) => strewn(every(-0.62, 0.62, 0.05), every(-0.62, 0.62, 0.05), (x, z) => {
    const d = Math.hypot(x, z);
    return high * ease(reach, inner, d + 0.09 * rolls(x * 4, seed, z * 4)) * Math.max(0.3, 0.8 + 0.6 * rolls(x * 9, seed + 3, z * 9)) - 0.008;
  }, (x, z) => 0.85 + 0.2 * rolls(x * 8, seed, z * 8), seed);
  out.push({ surface: "earth", part: "mound", geometry: heap(3, 0.07, 0.36, 0.13) });
  const clods = (part: string, from: number, n: number, seed: number) => {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + seed;
      const d = from + 0.2 * random();
      const r = 0.022 + 0.05 * random() ** 1.6;
      out.push({ surface: i % 3 ? "earth" : "mud", part, geometry: put(ball(r, [1.25, 0.7, 1], 0.5, 1, 3.1), [Math.cos(a) * d, r * 0.45 + 0.02, Math.sin(a) * d], [random(), random() * 3, 0]) });
    }
  };
  clods("broken", 0.17, 17, 1);
  // The gap that opens behind it as it leans.
  out.push({ surface: "dark", part: "broken", geometry: put(ball(1, [0.1, 0.012, 0.12], 0.15, 2), [-0.15, 0.055, 0]) });
  clods("hole", 0.21, 20, 2);
  out.push({ surface: "dark", part: "hole", geometry: put(ball(1, [0.17, 0.014, 0.16], 0.12, 2), [0, 0.058, 0]) });
  return out;
}

const ground: V3 = [0, POST.under, 0];
const post: MadeThing = {
  id: "gatepost",
  name: "Gatepost that comes loose",
  category: "prop",
  settings: ["yard", "village", "road", "field"],
  draw: gatepost,
  states: {
    standing: { label: "Standing", parts: { post: { at: [0, -POST.under, 0] }, mound: {}, broken: { hidden: true }, hole: { hidden: true } } },
    loose: { label: "Leaning, its foot loose", seconds: 0.8, parts: { post: { at: [0.01, -POST.under + 0.03, 0], turn: [0.06, 0, -0.27], about: ground }, hole: { hidden: true } } },
    pulled: { label: "Pulled out", seconds: 1.1, parts: { post: { at: [-1.2, 0.128, 0.58], turn: [0, 0.14, -PI / 2] }, broken: { hidden: true } } },
  },
  body: [
    { at: [0.05, POST.over / 2, 0], size: [0.34, POST.over, 0.28], in: ["standing"] },
    { at: [0.18, 0.8, 0.04], size: [0.62, 1.6, 0.3], in: ["loose"] },
    { at: [-0.03, 0.14, 0.42], size: [2.35, 0.28, 0.58], in: ["pulled"] },
  ],
  references: [{ title: "File:SUK127 117.jpg", maker: "Armas Otto Väisänen", year: "1912–1914", collection: COMMONS, url: commons("SUK127_117.jpg"), licence: "CC BY-SA 4.0", took: "The gate's post: a plain thick log set in the ground beside the gate, grey, higher than a person's chest" }],
  changed: "Free standing and shorter. The post photographed carries a roof.",
  guessed: "The hinge of bent wood, since the picture doesn't show how the gate turned. How deep the post was set, and its charred point.",
};

export default [oldAsh, oldOak, appleTree, uprootedSpruce, stack, post];
