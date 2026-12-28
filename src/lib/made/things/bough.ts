// A tree that leans from the near bank of a dry stream, and its one long bough, which reaches out
// level to the far bank. Elli hangs from it and goes along it hand over hand, over whatever fills the
// bed (./heap.ts). A level lays an undrawn shape with `grip: "branch"` along it.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { MadeThing } from "../contract";
import { Leaves, along, branch, clamp, clump, ease, grown, mix, plus, ridged, rolls, sprout, stem, unit, wooden, type Branch } from "../growing";
import type { Drawn, V3 } from "../kit";
import { rootsOf, trunk, type Root } from "./trees";

/** How high the bough's top is all the way over, and between which places along x it is straight enough to hold. */
export const BOUGH = { top: 2.4, from: -2.75, to: 2.85 };

const LINE: V3[] = [[-4.45, -0.25, -2.35], [-4.42, 0.4, -2.3], [-4.34, 1.1, -2.2], [-4.18, 1.75, -2.02], [-3.92, 2.5, -1.75], [-3.55, 3.3, -1.45], [-3.35, 4.1, -1.3], [-3.45, 4.9, -1.35], [-3.2, 5.7, -1.2], [-3.3, 6.5, -1.3]];
const ROOTS: readonly Root[] = [[0.35, 0.95, 0.09], [1.7, 0.8, 0.08], [2.9, 1.15, 0.1], [4.1, 1.0, 0.09], [5.3, 0.9, 0.085]];
const TALL = 7.3;
const trunkThick = (t: number) => mix(0.33, 0.27, ease(0, 0.3, t)) * mix(1, 0.2, ease(0.34, 1, t));

/** The bough's thickness at x: it hardly thins until it is over the far bank. */
const thick = (x: number) => (x < 2.9 ? mix(0.145, 0.092, clamp((x + 2.9) / 5.8)) : mix(0.092, 0.02, clamp((x - 2.9) / 1.5)));

/** How far its top is from level at x: it rises, gives where it once bore weight, and rises again, but no more than hands on it bridge. */
const bend = (x: number) => 0.034 * Math.sin((x + 1.05) * 1.75) + 0.013 * Math.sin(x * 4.3 + 1);

/** The bough's middle: out of the trunk behind the lane, over whoever stands there, and then along the lane. */
function boughLine(): V3[] {
  const out: V3[] = [[-4.12, 1.86, -1.98], [-3.95, 2.0, -1.62], [-3.68, 2.14, -1.08], [-3.36, 2.23, -0.52], [-3.05, 2.255, -0.14]];
  for (let i = 0; i <= 14; i++) {
    const x = mix(-2.72, 2.9, i / 14);
    out.push([x, BOUGH.top - thick(x) + bend(x), 0.055 * Math.sin(x * 1.35 + 0.5) + 0.015 * Math.sin(x * 3.7)]);
  }
  return [...out, [3.35, 2.27, 0.1], [3.8, 2.36, 0.02], [4.2, 2.66, 0.1], [4.5, 2.98, 0.05]];
}

function tree(): Drawn[] {
  const random = mulberry32(560);
  const b = branch(boughLine(), 0.17, 0.02, 1, 0.3);
  const wood: BufferGeometry[] = [];
  wood.push(stem(b.line, (t, a) => {
    const { p } = along(b, t);
    const x = p[0] < -3 && p[2] < -0.1 ? -2.9 : p[0];
    const swell = 1 + 0.55 * Math.exp((-t * b.long) / 0.35);
    const knots = 1 + 0.09 * rolls(Math.cos(a) * 1.3, t * 21, Math.sin(a) * 1.3) * (Math.sin(a) < 0.3 ? 1 : 0.6);
    return thick(x) * swell * knots * (0.93 + 0.1 * ridged(a, t * b.long, 7, 5));
  }, { sides: 24, steps: 90, seed: 21, tone: (t, a) => 0.62 + 0.55 * ridged(a, t * b.long, 7, 5) }));
  // Stubs of shed branches, on its back and its near side, where no hand goes.
  for (const [x, s] of [[-1.9, -1], [-0.35, 1], [1.2, -1], [2.2, 1]] as const) {
    const r = thick(x);
    const p: V3 = [x, BOUGH.top - r - 0.02, 0];
    wood.push(wooden(branch([p, plus(p, [0.05, 0.0, s * (r + 0.02)]), plus(p, [0.1, 0.015, s * (r + 0.07)])], 0.03, 0.022, 2, r, true), 40 + x * 10, 6, 3));
  }

  // The tree's own crown, up and away from the lane.
  const top = branch(LINE.slice(5), 0.17, 0.05, 1, 0.2);
  const limbs: Branch[] = [
    branch(grown([-3.75, 2.9, -1.6], [-0.9, 0.75, -0.5], 2.6, random, { crook: 0.24, lift: 0.2, steps: 6 }), 0.12, 0.025, 1, 0.25),
    branch(grown([-3.4, 3.8, -1.35], [0.75, 0.9, -0.55], 2.3, random, { crook: 0.24, lift: 0.2, steps: 6 }), 0.1, 0.02, 1, 0.2),
    branch(grown([-3.4, 4.5, -1.3], [-0.7, 0.8, 0.45], 2.1, random, { crook: 0.24, lift: 0.2, steps: 6 }), 0.09, 0.02, 1, 0.17),
    branch(grown([-3.35, 5.1, -1.3], [0.6, 0.8, 0.3], 1.7, random, { crook: 0.24, lift: 0.2, steps: 5 }), 0.075, 0.018, 1, 0.14),
  ];
  const second = limbs.flatMap((l) => sprout(l, random, { count: 5, from: 0.35, angle: [0.5, 1], long: 0.5, thick: 0.5, tip: 0.012, crook: 0.2, lift: 0.3, up: 0.8 }));
  second.push(...sprout(top, random, { count: 6, from: 0.3, angle: [0.5, 0.95], long: 0.55, thick: 0.5, tip: 0.012, crook: 0.2, lift: 0.3, up: 0.8 }));
  // And the fine end of the bough, over the far bank.
  const last = branch(b.line.slice(-4), 0.09, 0.02, 1, 0.09);
  const ends = sprout(last, random, { count: 6, from: 0.15, angle: [0.45, 0.85], long: 0.62, thick: 0.5, tip: 0.008, crook: 0.18, lift: 0.35, up: 0.9 });

  const leaves = new Leaves();
  const cores: BufferGeometry[] = [];
  const add = (at: V3, size: number, tufts: number, core = 0.42) => {
    const light = mix(0.82, 1.1, clamp((at[1] - 2.5) / 4));
    cores.push(clump(leaves, random, { at, size: [size, size * 0.7, size], tufts: Math.round(tufts * size * size), each: 4, leaf: [0.17, 0.115], tone: [0.52 * light, 1.16 * light], droop: 0.3 }, core));
  };
  for (const s of second) add(plus(along(s, 0.92).p, [0, 0.08, 0]), 0.62 + 0.3 * random(), 150);
  for (const l of [...limbs, top]) add(plus(along(l, 1).p, [0, 0.12, 0]), 0.7 + 0.25 * random(), 150);
  for (const e of ends) add(along(e, 0.95).p, 0.26 + 0.12 * random(), 420, 0.3);
  // A few sprigs off its back, which say that it lives.
  const sprigs: Branch[] = [];
  for (const [x, l] of [[-2.5, 0.75], [-0.2, 0.55], [1.75, 0.8]] as const) {
    const s = branch(grown([x, BOUGH.top - thick(x), -thick(x) * 0.6], [1, 0.42, -0.75], l, random, { crook: 0.2, lift: 0.1, steps: 5 }), 0.015, 0.005, 3, 0.05);
    sprigs.push(s);
    for (let j = 0; j < 16; j++) {
      const { p, way } = along(s, 0.25 + 0.75 * (j / 15));
      const a = j * 2.4;
      const out: V3 = [Math.cos(a), 0.4, Math.sin(a) - 0.4];
      leaves.leaf(p, plus(out, way, 0.7), unit([-Math.cos(a) * 0.3, 1, -Math.sin(a) * 0.3]), 0.15, 0.1, 0.9 + 0.25 * random());
    }
  }
  wood.push(
    trunk(LINE, trunkThick, TALL, ROOTS, { sides: 56, steps: 40, ridges: 15, deep: 0.08, seed: 12, spread: 0.5, high: 0.24 }),
    ...rootsOf([-4.45, 0, -2.35], ROOTS, random, 0.18).map((r, i) => wooden(r, i + 31, 8, 7)),
    ...limbs.map((l, i) => wooden(l, i + 11, 10, 12)),
    ...second.map((s, i) => wooden(s, i + 60, 5, 5)),
    ...ends.map((s, i) => wooden(s, i + 120, 4, 4)),
    ...sprigs.map((s, i) => wooden(s, i + 140, 3, 3)),
  );
  return [
    ...wood.map((geometry): Drawn => ({ surface: "barkGrey", geometry })),
    { surface: "leaves", geometry: leaves.geometry(14) },
    ...cores.map((geometry): Drawn => ({ surface: "leaves", geometry })),
  ];
}

const hangingBough: MadeThing = {
  id: "hanging-bough",
  name: "Leaning tree with a long level bough",
  category: "foliage",
  settings: ["forest", "field", "water"],
  draw: tree,
  // Only its trunk, behind the lane. The bough is a level's to lay, as a shape she can hang from.
  body: [{ at: [-4.35, 1, -2.25], size: [0.7, 2, 0.7] }],
  references: [],
  changed: "",
  guessed: "All of it is a design of our own, grown in the way the other trees here are: a tree that leans over a bank, with one bough far longer and straighter than a tree would have, for hanging along.",
};

export default [hangingBough];
