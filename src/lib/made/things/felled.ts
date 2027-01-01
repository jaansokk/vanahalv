// What stands where a wood has been felled, and where a willow has been cut back for its rods: stumps,
// the block that logs are split on with its chips, a pile of split logs, and fireweed, which comes up
// first of all on such ground.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { Leaves, along, branch, grown, mix, plus, ridged, rolls, stem, toned, unit, wooden, type Random } from "../growing";
import { ball, bent, box, circle, cut, merged, put, rod, sheet, type Drawn, type V2, type V3 } from "../kit";

const PI = Math.PI;

interface Stump {
  at: V3;
  r: number;
  high: number;
  seed: number;
  /** How far its foot spreads to its roots, as a share of its width. */
  foot?: number;
  ridges?: number;
}

/** A stump: its bark, and the wood of its top, pale, with its rings. */
export function stump({ at, r, high, seed, foot = 0.5, ridges = 15 }: Stump): Drawn[] {
  const roots = 4 + (seed % 3);
  const out = (t: number, a: number) => r * (1 + foot * (1 - t) ** 3.4 * (0.45 + 0.55 * Math.cos(a * roots + seed)) + 0.05 * rolls(Math.cos(a) * 1.6, seed, Math.sin(a) * 1.6));
  const bark = (t: number, a: number) => ridged(a, t * high * 2.4, ridges, seed);
  const lean = 0.03 * Math.sin(seed * 2.1);
  const top = (x: number, z: number) => high + lean * x + 0.012 * rolls(x * 9, seed, z * 9);
  const wood = sheet(34, 6, (u, v) => {
    const a = -u * PI * 2;
    const k = out(1, a) * 0.95 * (1 - v * 0.9995);
    const [x, z] = [Math.cos(a) * k, Math.sin(a) * k];
    return [x, top(x, z) + (v === 0 ? -0.02 : 0.012), z];
  }, { flip: true });
  return [
    { surface: "bark", geometry: put(stem([[0, -0.14, 0], [0, high * 0.5, 0], [0, high, 0]], (t, a) => out(t, a) * (0.9 + 0.13 * bark(t, a)), { sides: 44, steps: 12, seed, tone: (t, a) => 0.42 + 0.75 * bark(t, a), end: "broken" }), at) },
    { surface: "woodPale", geometry: put(toned(wood, (x, _y, z) => 0.54 + 0.09 * Math.sin((Math.hypot(x, z) + 0.01 * rolls(x * 4, 3, z * 4)) * 170)), at) },
  ];
}

/** Chips strewn round a place, most of them near it. */
export function chips(count: number, at: V2, out: number, random: Random): BufferGeometry {
  return merged(Array.from({ length: count }, () => {
    const [a, k] = [random() * PI * 2, out * (0.25 + 0.75 * random() ** 1.5)];
    const long = 0.05 + 0.09 * random();
    return put(box(long, 0.012, long * (0.35 + 0.4 * random())), [at[0] + Math.cos(a) * k, 0.012 + 0.012 * random(), at[1] + Math.sin(a) * k], [(random() - 0.5) * 0.5, random() * 6.3, (random() - 0.5) * 0.5]);
  }));
}

const across = (at: V3, w: number, h: number, d: number): BodyBox => ({ at: [at[0], h / 2, at[2]], size: [w, h, d] });

function willow(): Drawn[] {
  const random = mulberry32(41);
  const [R, HIGH] = [0.31, 0.5];
  const leaves = new Leaves();
  const rods: BufferGeometry[] = [];
  // Rods from under its rim, up and out, thickest on the side away from whoever looks.
  for (let i = 0; i < 22; i++) {
    const a = -PI / 2 + (i % 2 === 0 ? 1 : -1) * (0.3 + 2 * random() ** 1.2);
    const from: V3 = [Math.cos(a) * R * 0.95, HIGH - 0.03 - 0.16 * random(), Math.sin(a) * R * 0.95];
    const b = branch(grown(from, unit([Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5]), 0.6 + 0.55 * random(), random, { crook: 0.12, lift: 0.1 }), 0.011, 0.004, 1);
    rods.push(wooden(b, i + 5, 5, 6));
    for (let t = 0.2; t < 1; t += 0.052) {
      const { p, way } = along(b, t);
      const turn = random() * PI * 2;
      const side = unit([Math.cos(turn), 0.35, Math.sin(turn)]);
      leaves.leaf(p, unit(plus(way, side, 1.1)), unit(plus([0, 1, 0], side, -0.3)), 0.12 + 0.05 * random(), 0.024, 0.78 + 0.4 * random(), 0.2);
    }
  }
  return [...stump({ at: [0, 0, 0], r: R, high: HIGH, seed: 4, foot: 0.42, ridges: 13 }), { surface: "bark", geometry: merged(rods) }, { surface: "leavesBirch", geometry: leaves.geometry(3) }];
}

const FELLED: readonly Stump[] = [
  { at: [0, 0, 0], r: 0.33, high: 0.4, seed: 7 },
  { at: [1.35, 0, -0.95], r: 0.25, high: 0.29, seed: 12 },
  { at: [-1.25, 0, -1.2], r: 0.29, high: 0.35, seed: 20 },
  { at: [0.35, 0, -2.3], r: 0.22, high: 0.46, seed: 33 },
];

function felled(): Drawn[] {
  const random = mulberry32(7);
  return [...FELLED.flatMap(stump), { surface: "woodPale", geometry: merged(FELLED.map(({ at, r }) => chips(26, [at[0], at[2]], r + 0.55, random))) }];
}

/** A piece of a split log as its end shows it: round, a half or a quarter. */
export function piece(r: number, kind: number): V2[] {
  if (kind === 0) return circle(r * 0.86, 11);
  const turn = kind === 1 ? PI : PI / 2;
  const k = kind === 1 ? 1.12 : 1.5;
  const rim = Array.from({ length: 7 }, (_, i): V2 => [Math.cos((i / 6 - 0.5) * turn) * r * k, Math.sin((i / 6 - 0.5) * turn) * r * k]);
  const back = kind === 1 ? 0.42 : 0.74;
  return [[-r * 0.06, 0] as V2, ...rim].map(([x, y]): V2 => [x - r * back, y]);
}

const PILE = { wide: 2.9, high: 0.92, deep: 0.95 };

function pile(): Drawn[] {
  const random = mulberry32(83);
  const R = 0.092;
  const parts = { bark: [] as BufferGeometry[], woodPale: [] as BufferGeometry[] };
  const row = R * 1.72;
  for (let j = 0; 0.1 + (j + 0.5) * row < PILE.high + 0.03; j++) {
    for (let x = -PILE.wide / 2 + R * (j % 2 === 0 ? 1.1 : 2); x < PILE.wide / 2 - R; x += R * (1.94 + 0.16 * random())) {
      // Its top row has gaps, where some have been taken.
      if (0.1 + (j + 1.5) * row > PILE.high + 0.03 && rolls(x * 1.3, 4, 2) > 0.12) continue;
      const kind = random() < 0.2 ? 0 : random() < 0.45 ? 1 : 2;
      const line = piece(R * (0.92 + 0.14 * random()), kind);
      const long = PILE.deep * (0.93 + 0.1 * random());
      const at: V3 = [x, 0.1 + (j + 0.5) * row, 0.05 * (random() - 0.5)];
      const turn = random() * PI * 2;
      const [body, end] = [cut(line, long), cut(line.map(([a, b]): V2 => [a * 0.97, b * 0.97]), long + 0.014)];
      const tone = 0.8 + 0.34 * random();
      // Weathered along its split sides, and bright at its ends.
      parts[kind === 0 ? "bark" : "woodPale"].push(put(toned(body, tone * (kind === 0 ? 1 : 0.68)), at, [0, 0, turn]));
      parts.woodPale.push(put(toned(end, tone * 1.04), at, [0, 0, turn]));
    }
  }
  // Two poles under it, and a stake at each corner that keeps it from rolling.
  for (const z of [-0.3, 0.3]) parts.bark.push(rod([-PILE.wide / 2 - 0.12, 0.05, z], [PILE.wide / 2 + 0.12, 0.05, z], 0.055, 0.05, 8, 0.006));
  for (const x of [-1, 1]) for (const z of [-0.28, 0.3]) parts.bark.push(rod([x * (PILE.wide / 2 + 0.03), -0.1, z], [x * (PILE.wide / 2 + 0.09), PILE.high + 0.2, z + 0.02], 0.035, 0.028, 7, 0.006));
  return (Object.keys(parts) as (keyof typeof parts)[]).map((surface) => ({ surface, geometry: merged(parts[surface]) }));
}

function block(): Drawn[] {
  const random = mulberry32(19);
  const lying = ([[0.62, 0.1, 0.45, 0.4, 2], [0.78, 0.1, 0.2, 1.2, 1], [-0.55, 0.09, 0.55, 2.3, 2]] as const).map(([x, y, z, turn, kind], i) => {
    const line = piece(0.1, kind);
    return [cut(line, 0.5), cut(line.map(([a, b]): V2 => [a * 0.96, b * 0.96]), 0.512)].map((g) => put(put(g, [0, 0, 0], [0, 0, 1.2 * i + 0.4]), [x, y, z], [0, turn, 0]));
  });
  return [...stump({ at: [0, 0, 0], r: 0.27, high: 0.42, seed: 9, foot: 0.12, ridges: 12 }), { surface: "woodPale", geometry: merged([...lying.flatMap(([body, end]) => [toned(body!, 0.72), end!]), chips(90, [0.1, 0.12], 1.15, random)]) }];
}

const OLD = { r: 0.29, high: 0.4 } as const;

/** A stump felled long ago: its top has gone grey, and moss has come up one side of it and over the edge. Its middle is bare and level, for something to lie on. */
function oldStump(): Drawn[] {
  const random = mulberry32(83);
  const moss: BufferGeometry[] = [];
  for (let i = 0; i < 150; i++) {
    const up = random();
    // Thickest at its foot, and on the side away from the sun.
    const a = up < 0.45 ? random() * PI * 2 : PI * (0.55 + 0.9 * random());
    const y = up < 0.45 ? 0.1 * random() : OLD.high * (0.15 + 0.88 * random());
    const over = y > OLD.high * 0.93;
    const out = over ? OLD.r * (0.82 + 0.16 * random()) : OLD.r * (1.02 + 0.42 * (1 - y / OLD.high) ** 3);
    const size = 0.03 + 0.035 * random();
    moss.push(put(ball(size, [1.3, over ? 0.35 : 0.8, 1.1], 0.4, 1), [Math.cos(a) * out, over ? OLD.high + 0.004 : y, Math.sin(a) * out], [0, -a, 0]));
  }
  const [bark, wood] = stump({ at: [0, 0, 0], r: OLD.r, high: OLD.high, seed: 14, foot: 0.5, ridges: 16 });
  return [{ ...bark!, geometry: toned(bark!.geometry, 0.8) }, { ...wood!, geometry: toned(wood!.geometry, 0.62) }, { surface: "moss", geometry: merged(moss) }];
}

/** An axe struck into wood at the origin and left there, its handle up and out along +x. As large as the library's hand axe at 0.45 m. */
function stuckAxe(): Drawn[] {
  const TILT: V3 = [0, 0, 0.42];
  const [sunk, eye] = [-0.026, 0.115];
  const head: V2[] = [[-0.032, eye + 0.026], [0.03, eye + 0.026], [0.034, eye - 0.03], [0.07, 0.03], [0.074, sunk], [-0.052, sunk], [-0.036, eye - 0.03]];
  const handle: V3[] = [[-0.05, eye, 0], [0.12, eye - 0.004, 0], [0.27, eye + 0.012, 0], [0.37, eye - 0.008, 0]];
  return [
    { surface: "ironWorn", geometry: put(cut(head, 0.03), [0, 0, 0], TILT) },
    { surface: "woodDark", geometry: put(bent(handle, (t) => 0.0155 + 0.004 * t ** 4, 9, 14), [0, 0, 0], TILT) },
  ];
}

const PATCH = { wide: 4.4, deep: 1.7 };

function fireweed(): Drawn[] {
  const random = mulberry32(57);
  const [leaves, flowers] = [new Leaves(), new Leaves()];
  const stalks: BufferGeometry[] = [];
  for (let i = 0; i < 110; i++) {
    const x = (random() - 0.5) * PATCH.wide;
    const z = (random() - 0.5) * PATCH.deep;
    // In a few clumps of unlike height, and nothing at the patch's corners.
    const thick = rolls(x * 0.9, 2, z * 1.3);
    if (thick < -0.22 || Math.hypot(x / PATCH.wide, z / PATCH.deep) > 0.5) continue;
    const tall = 0.82 + 0.4 * random() + 0.3 * Math.max(0, thick);
    const [lx, lz] = [(random() - 0.5) * 0.2, (random() - 0.5) * 0.2];
    const line: V3[] = [[x, -0.03, z], [x + lx * 0.3, tall * 0.5, z + lz * 0.3], [x + lx, tall, z + lz]];
    stalks.push(rod(line[0]!, line[1]!, 0.008, 0.006, 4), rod(line[1]!, line[2]!, 0.006, 0.003, 4));
    const spot = (t: number): V3 => (t < 0.5 ? plus(line[0]!, plus(line[1]!, line[0]!, -1), t * 2) : plus(line[1]!, plus(line[2]!, line[1]!, -1), t * 2 - 1));
    const bloom = 0.6 + 0.08 * random();
    for (let t = 0.14, n = 0; t < bloom; t += 0.026, n++) {
      const a = n * 2.4 + i;
      const out: V3 = [Math.cos(a), 0, Math.sin(a)];
      leaves.leaf(spot(t), unit(plus([0, 0.45, 0], out, 1)), unit(plus([0, 1, 0], out, 0.2)), mix(0.17, 0.09, t / bloom), 0.024, 0.7 + 0.35 * random(), 0.2);
    }
    for (let t = bloom, n = 0; t < 0.985; t += 0.0125, n++) {
      const a = n * 2.4 + i * 2;
      const up = (t - bloom) / (1 - bloom);
      const out: V3 = [Math.cos(a), 0.2 + 0.7 * up, Math.sin(a)];
      // Open below, still in bud at its tip.
      const size = mix(0.075, 0.02, up ** 0.8);
      flowers.leaf(spot(t), unit(out), unit([-out[0] * 0.4, 1, -out[2] * 0.4]), size, size * 0.8, (up > 0.75 ? 0.66 : 0.95) * (0.85 + 0.3 * random()), 0.1);
    }
  }
  return [{ surface: "leavesBirch", geometry: merged([...stalks, leaves.geometry(1)]) }, { surface: "fireweed", geometry: flowers.geometry(2) }];
}

const GUESSED = "All of it, as such things commonly are in Estonia, after no one source.";
const plain = (id: string, name: string, category: MadeThing["category"], settings: MadeThing["settings"], draw: () => Drawn[], body: BodyBox[]): MadeThing => ({ id, name, category, settings, draw, body, references: [], changed: "", guessed: GUESSED });

export default [
  plain("willow-stump", "Willow stump sending up rods", "foliage", ["water", "road", "field"], willow, [across([0, 0, 0], 0.62, 0.5, 0.62)]),
  plain("felled-stumps", "Four stumps of felled trees", "foliage", ["forest", "road"], felled, FELLED.map(({ at, r, high }) => across(at, r * 2, high, r * 2))),
  plain("old-stump", "Old stump grown with moss", "foliage", ["forest"], oldStump, [across([0, 0, 0], OLD.r * 2, OLD.high, OLD.r * 2)]),
  plain("split-logs", "Pile of split logs", "prop", ["forest", "yard", "village"], pile, [across([0, 0, 0], PILE.wide + 0.1, PILE.high + 0.06, PILE.deep)]),
  plain("splitting-block", "Block for splitting logs, with its chips", "foliage", ["forest", "yard"], block, [across([0, 0, 0], 0.52, 0.42, 0.52)]),
  plain("stuck-axe", "Axe left standing in wood", "prop", ["forest", "yard"], stuckAxe, [{ at: [0.15, 0.13, 0], size: [0.42, 0.26, 0.06] }]),
  plain("fireweed", "Stretch of fireweed in flower", "foliage", ["forest", "road", "field"], fireweed, [across([0, 0, 0], PATCH.wide * 0.6, 0.5, PATCH.deep * 0.5)]),
];
