// Old dead branches, by the heap: long bare grey-brown boughs, bent, thick at the foot and thinning
// into twigs, that lie every way round a dark middle. And what makes such a heap alive: a pair of pale
// round eyes, the bark that shuts over them, and a gap like a mouth. No body, no face of its own.

import { toned, branch, clamp, ease, grown, mix, plus, sprout, unit, wooden, type Branch, type Random } from "./growing";
import { ball, bent, put, type Drawn, type V3 } from "./kit";

export interface BoughLook {
  /** How thick it is at its foot, and at its tip. */
  thick: number;
  tip?: number;
  /** How many twigs are left on it, how long against it, and where along it they begin. */
  twigs?: number;
  twigLong?: number;
  from?: number;
  /** How light each of its points is. */
  tone?: number | ((x: number, y: number, z: number) => number);
}

/** One dead bough along a line, with the twigs that are left on it. */
export function deadBough(line: V3[], random: Random, { thick, tip = 0.007, twigs = 4, twigLong = 0.34, from = 0.3, tone = 1 }: BoughLook): Drawn[] {
  const main = branch(line, thick, tip);
  const some = twigs > 0 ? sprout(main, random, { count: twigs, from, angle: [0.45, 1.05], long: twigLong, thick: 0.55, tip: 0.0035, crook: 0.42, lift: 0.1, steps: 3, up: 0.35 }) : [];
  const wood = (b: Branch, sides: number, steps: number): Drawn => ({ surface: "deadwood", geometry: toned(wooden(b, Math.floor(random() * 997), sides, steps), tone) });
  return [wood(main, thick > 0.05 ? 7 : 5, Math.max(5, Math.min(11, Math.round(main.long / 0.24)))), ...some.map((b) => wood(b, 3, 3))];
}

export interface Tangle {
  /** Its middle, and half its size each way. */
  at: V3;
  half: V3;
  /** How many boughs lie over it, and how many stick out of it. */
  over: number;
  out: number;
  /** How long and how thick a bough is, from the least to the most. */
  long: readonly [number, number];
  thick: readonly [number, number];
  /** How light its outermost boughs are. */
  tone?: number;
  /** Where no bough lies, as before its eyes. */
  bare?: (p: V3) => boolean;
}

/** How light a point of a heap is: darker inside, and a little darker low down. */
function shade({ at, half, tone = 1 }: Tangle) {
  return (x: number, y: number, z: number) => {
    const d = Math.hypot((x - at[0]) / half[0], (y - at[1]) / half[1], (z - at[2]) / half[2]);
    return tone * mix(0.16, 1.08, ease(0.72, 1.12, d)) * mix(0.72, 1, clamp((y - at[1]) / half[1] / 2 + 0.6));
  };
}

/** Boughs that lie every way over a hump, bent round it, with their ends out of it. */
export function tangle(t: Tangle, random: Random): Drawn[] {
  const { at, half, over, out } = t;
  const tone = shade(t);
  const drawn: Drawn[] = [];
  const between = ([a, b]: readonly [number, number]) => mix(a, b, random() ** 1.4);
  /** A direction from its middle, seldom straight down. */
  const way = (): V3 => {
    const a = random() * Math.PI * 2;
    const y = mix(-0.55, 0.98, random());
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const on = (d: V3, k: number): V3 => [at[0] + d[0] * half[0] * k, at[1] + d[1] * half[1] * k, at[2] + d[2] * half[2] * k];
  for (let i = 0; i < over; i++) {
    const middle = way();
    // Across the hump, more often along it than up it.
    const turn = (random() - 0.5) * Math.PI * (i % 3 === 0 ? 1 : 0.55);
    const side = unit([-middle[2], 0, middle[0]]);
    const up = unit([middle[1] * side[2], middle[2] * side[0] - middle[0] * side[2], -middle[1] * side[0]]);
    const s = i % 2 ? 1 : -1;
    const along: V3 = plus([side[0] * Math.cos(turn) * s, side[1], side[2] * Math.cos(turn) * s], up, Math.sin(turn));
    const long = between(t.long);
    // One in three lies deep in it, dark, and fills what the others leave.
    const depth = i % 3 === 1 ? 0.64 + 0.1 * random() : 0.84 + 0.2 * random();
    const n = 6;
    const line = Array.from({ length: n + 1 }, (_, k): V3 => {
      const u = k / n - 0.42;
      const reach = (u * long) / Math.max(half[0], 0.8);
      const d = unit(plus(middle, along, reach * 1.15));
      const lift = depth + 0.07 * (random() - 0.5) + 0.3 * Math.max(0, u - 0.25) + 0.12 * Math.max(0, -u - 0.3);
      return on(d, lift);
    });
    if (t.bare && line.some(t.bare)) continue;
    drawn.push(...deadBough(line, random, { thick: between(t.thick), twigs: i % 3 === 1 ? 0 : 3 + Math.floor(random() * 3), tone }));
  }
  for (let i = 0; i < out; i++) {
    const d = way();
    const line = grown(on(d, 0.45), unit([d[0] * 1.3, Math.abs(d[1]) * 0.8 + 0.15, d[2]]), between(t.long) * 0.52, random, { crook: 0.32, lift: 0.1, sag: 0.1, steps: 5 });
    if (t.bare && line.some(t.bare)) continue;
    drawn.push(...deadBough(line, random, { thick: between(t.thick) * 0.85, twigs: 4, from: 0.45, tone }));
  }
  return drawn;
}

/** The black in the middle of a heap. */
export const middleOf = ({ at, half }: Pick<Tangle, "at" | "half">, share = 0.62): Drawn => ({ surface: "dark", geometry: put(ball(1, [half[0] * share, half[1] * share, half[2] * share], 0.3, 3, 3), at) });

/** Moss on what lies uppermost, in cushions. */
export function mossed({ at, half }: Pick<Tangle, "at" | "half">, count: number, random: Random): Drawn[] {
  return Array.from({ length: count }, (): Drawn => {
    const [a, r] = [random() * Math.PI * 2, 0.75 * Math.sqrt(random())];
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const y = Math.sqrt(1 - x * x - z * z) * 0.97;
    const size = 0.06 + 0.09 * random();
    return { surface: "moss", geometry: toned(put(ball(size, [1.3, 0.38, 1], 0.4, 2, 3), [at[0] + x * half[0], at[1] + y * half[1], at[2] + z * half[2]], [z * 0.8, random() * 6, -x * 0.8]), 0.62) };
  });
}

/** Roots, thin and crooked, from a line of places, with earth caught in them. */
export function rooted(places: readonly V3[], long: number, random: Random): Drawn[] {
  return places.flatMap((p): Drawn[] => {
    const line = grown(p, [(random() - 0.5) * 0.9, -0.55, (random() - 0.5) * 0.9], long * (0.6 + 0.7 * random()), random, { crook: 0.7, lift: 0.25, steps: 6 });
    const clod = random() < 0.4;
    return [
      { surface: "deadwood", geometry: toned(bent(line, (t) => mix(0.022, 0.003, t), 5, 9), 0.55) },
      ...(clod ? [{ surface: "earthDark", geometry: put(ball(0.05 + 0.07 * random(), [1.2, 0.8, 1], 0.45, 2, 3), line[2]!) } satisfies Drawn] : []),
    ];
  });
}

/** How round and how pale: an eye is a ball that shows most of its front, with nothing in it. */
export const eye = (at: V3, r: number): Drawn => ({ surface: "eyePale", geometry: put(ball(r, [1, 1, 0.72], 0.03, 3), at) });

/**
 * The black hollow a pair of eyes looks out of, and what frames it: heavy boughs that sag across its
 * top, as a brow does, thinner ones under it, and a few twigs that hang before it, clear of `eyes`.
 */
export function hollow(at: V3, half: V3, eyes: readonly V3[], random: Random): Drawn[] {
  const out: Drawn[] = [{ surface: "dark", geometry: put(ball(1, half, 0.12, 3), at) }];
  const across = (y: number, sag: number, z: number, thick: number, tone: number, tilt: number) => {
    const wide = half[0] * (1.1 + 0.5 * random());
    const off = 0.3 * (random() - 0.5);
    const line = Array.from({ length: 7 }, (_, k): V3 => {
      const u = (k / 6) * 2 - 1;
      return [at[0] + u * wide + off, at[1] + y + u * tilt - sag * (1 - u * u) + 0.07 * (random() - 0.5), at[2] + z * (1 - 0.75 * u * u) - 0.05 + 0.05 * (random() - 0.5)];
    });
    out.push(...deadBough(random() < 0.5 ? line : line.reverse(), random, { thick, tip: thick * 0.4, twigs: 3, twigLong: 0.2, from: 0.55, tone }));
  };
  const h = half[1];
  for (const [y, sag, z, thick, tilt] of [[1.32, 0.15, 1.1, 0.066, 0.05], [1.6, 0.1, 1.2, 0.05, -0.2], [1.75, 0.02, 1, 0.07, 0.3], [2.1, 0, 0.7, 0.045, -0.34]] as const) across(y * h, sag, z * half[2] + 0.06, thick, 0.95, tilt);
  for (const [y, sag, z, thick, tilt] of [[-1.15, -0.05, 1.05, 0.05, 0.12], [-1.75, 0.03, 1, 0.062, -0.36]] as const) across(y * h, sag, z * half[2] + 0.04, thick, 0.8, tilt);
  for (let i = 0; i < 9; i++) {
    const x = at[0] + (random() * 2 - 1) * half[0] * 1.05;
    if (eyes.some((e) => Math.abs(e[0] - x) < 0.17)) continue;
    const top: V3 = [x, at[1] + h * 1.15, at[2] + half[2] + 0.1];
    out.push({ surface: "deadwood", geometry: toned(bent([top, [x + 0.05 * (random() - 0.5), at[1] + 0.1 * h, top[2] + 0.03], [x + 0.12 * (random() - 0.5), at[1] - h * (0.3 + 0.8 * random()), top[2] - 0.03]], (t) => mix(0.014, 0.004, t), 4, 6), 0.8) });
  }
  return out;
}

/** The bark that shuts over an eye: a swelling in the wood, with folds over it and one dark line where it meets. */
export function shutEye(at: V3, r: number, random: Random): Drawn[] {
  const deep = 0.72;
  const out: Drawn[] = [{ surface: "deadwood", geometry: toned(put(ball(r, [1.08, 0.92, deep], 0.08, 3), at), 0.62) }];
  /** A fold along the swelling, `y` up it at the middle and hanging by `sag`. */
  const fold = (y: number, sag: number, thick: number, tone: number, wide: number) => {
    const line = Array.from({ length: 7 }, (_, j): V3 => {
      const u = ((j / 6) * 2 - 1) * wide;
      const v = y - sag * (1 - u * u);
      return [at[0] + u * r * 1.08, at[1] + v * r * 0.92, at[2] + r * deep * Math.sqrt(Math.max(0, 1 - u * u - v * v))];
    });
    out.push({ surface: "deadwood", geometry: toned(bent(line, (t) => r * thick * (1 - 1.3 * Math.abs(t - 0.5)), 5, 9), tone) });
  };
  fold(0.72, -0.05, 0.13, 0.85 + 0.1 * random(), 0.62);
  fold(0.42, 0.06, 0.15, 0.95, 0.84);
  fold(0.1, 0.2, 0.16, 0.8 + 0.1 * random(), 0.95);
  fold(0, 0.32, 0.09, 0.08, 0.97);
  fold(-0.2, 0.36, 0.11, 0.75, 0.8);
  return out;
}

/** A gap like a mouth: a black hollow, wider than high, torn open, with broken ends over it and under it that point across it. */
export function gap(at: V3, half: V3, count: number, random: Random): Drawn[] {
  const out: Drawn[] = [{ surface: "dark", geometry: put(ball(1, [half[0], half[1], half[2]], 0.22, 3), [at[0], at[1], at[2] - half[2] * 0.6]) }];
  for (let i = 0; i < count; i++) {
    const s = i % 2 ? 1 : -1;
    const u = ((i + 0.2 + 0.7 * random()) / count) * 2 - 1;
    const edge = Math.sqrt(1 - u * u * 0.85);
    const from: V3 = [at[0] + u * half[0] * 1.15, at[1] + s * half[1] * (edge + 0.55 + 0.5 * random()), at[2] - 0.06];
    const reach = half[1] * (0.35 + 1.15 * random() ** 1.6);
    const to: V3 = [from[0] + (random() - 0.5) * 0.22 - u * 0.06, at[1] + s * (half[1] * edge - reach), at[2] + half[2] * (0.2 + 0.4 * random())];
    const thick = 0.02 + 0.034 * random();
    const line: V3[] = [from, [mix(from[0], to[0], 0.5) + 0.05 * (random() - 0.5), mix(from[1], to[1], 0.45), at[2] + half[2] * 0.62], to];
    out.push({ surface: "deadwood", geometry: toned(wooden(branch(line, thick, thick * 0.35, 0, 0, i % 3 === 0), i * 31 + 5, 5, 4), 0.5 + 0.45 * random()) });
  }
  // Two boughs run along it, as lips would.
  for (const s of [-1, 1]) {
    const line = Array.from({ length: 6 }, (_, k): V3 => {
      const u = (k / 5) * 2 - 1;
      return [at[0] + u * half[0] * 1.5, at[1] + s * half[1] * (1.35 - 0.75 * u * u) + 0.05 * (random() - 0.5), at[2] + 0.02 - 0.16 * u * u];
    });
    out.push(...deadBough(s > 0 ? line : line.reverse(), random, { thick: 0.055, tip: 0.02, twigs: 3, twigLong: 0.2, from: 0.5, tone: 0.8 }));
  }
  return out;
}
