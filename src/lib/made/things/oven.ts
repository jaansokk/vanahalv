// A baking oven that stands in the corner of a room: a block of clay over brick with its flue near the
// front, a low arched mouth, a hollow as deep as the block, and a loose board that shuts it.

import type { BufferGeometry } from "three";
import { hash3 } from "../../random";
import type { MadeThing, PartPose } from "../contract";
import { ease, mix, rolls, skin } from "../growing";
import { bent, cut, hewn, merged, put, type Drawn, type V2, type V3 } from "../kit";
import { toned } from "../logs";
import { piece } from "./felled";
import { coals, heaped, lick } from "./fire";
import { commons } from "./shore";

const TURN = Math.PI * 2;

/** The block. Its front is at z `front`, and the flue goes up to a room's ceiling. */
export const OVEN = { wide: 1.6, high: 1.5, front: 0.68, back: -0.68, flue: 2.4 } as const;
/** The mouth: half its width, and how high its floor, the foot of its arch and its top are. The floor is so low that a peel on low blocks slides in level. */
export const MOUTH = { half: 0.4, floor: 0.24, spring: 0.55, top: 0.8 } as const;
/** How far the floor's bricks run out over the front, and how wide they lie there. */
export const LIP = { out: 0.085, half: 0.52 } as const;
/** The hollow behind the mouth: wider than it, and as deep as the block leaves room for. */
export const HOLLOW = { half: 0.68, spring: 0.6, top: 0.94, front: OVEN.front - 0.17, back: OVEN.back + 0.07 } as const;
/** How deep the bricks round the mouth are, outwards, and how far they stand out of the clay. */
const RING = { deep: 0.115, out: 0.012 } as const;
const BRICK = { long: 0.262, wide: 0.134, thick: 0.062 } as const;

// ---- Outlines, each seen from the front, and all of them round one point.

const MIDDLE: V2 = [0, 0.46];

/** Upright sides on a flat foot, and an arch over them. */
function arched({ half, spring, top }: { half: number; spring: number; top: number }, foot: number, n = 28): V2[] {
  return [[half, foot], ...Array.from({ length: n + 1 }, (_, i): V2 => {
    const a = (i / n) * Math.PI;
    return [Math.cos(a) * half, spring + Math.sin(a) * (top - spring)];
  }), [-half, foot]];
}
/** The mouth's outline, `more` metres outside its edge at the sides and over it. */
const mouthLine = (more: number, foot: number = MOUTH.floor): V2[] => arched({ half: MOUTH.half + more, spring: MOUTH.spring, top: MOUTH.top + more }, foot);

/** The block's outline, drawn in by `inset` at its sides and its top, never at its foot. */
function blockLine(inset: number): V2[] {
  const [w, h, r] = [OVEN.wide / 2 - inset, OVEN.high - inset, 0.1];
  const corner = (side: 1 | -1) => Array.from({ length: 7 }, (_, i): V2 => {
    const a = ((side === 1 ? i : 6 - i) / 6) * (Math.PI / 2);
    return [side * (w - r + Math.cos(a) * r), h - r + Math.sin(a) * r];
  });
  return [[w, 0], ...corner(1), ...corner(-1), [-w, 0]];
}

/** Where a ray from the middle, at an angle, meets an outline. */
function meets(line: readonly V2[], a: number): V2 {
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  let far = 0;
  line.forEach((p, i) => {
    const q = line[(i + 1) % line.length]!;
    const [ex, ey] = [q[0] - p[0], q[1] - p[1]];
    const det = ex * dy - dx * ey;
    if (Math.abs(det) < 1e-12) return;
    const [px, py] = [p[0] - MIDDLE[0], p[1] - MIDDLE[1]];
    const t = (ex * py - ey * px) / det;
    const k = (dx * py - dy * px) / det;
    if (t > 0 && k > -1e-6 && k < 1 + 1e-6) far = Math.max(far, t);
  });
  return [MIDDLE[0] + dx * far, MIDDLE[1] + dy * far];
}

const FOOT = MOUTH.floor - BRICK.thick - 0.006;
/** The angles every ring of the skin has its points at: even ones, and those of the outlines' own corners. */
const ANGLES = [
  ...Array.from({ length: 108 }, (_, i) => (i / 108) * TURN),
  ...([[OVEN.wide / 2, 0], [HOLLOW.half, FOOT], [MOUTH.half + 0.06, FOOT]] as const).flatMap(([x, y]) => [x, -x].map((s) => (Math.atan2(y - MIDDLE[1], s) + TURN) % TURN)),
].sort((a, b) => a - b);

// ---- The clay.

/** How much light the soot leaves on the outside at a point: least right over the mouth, and less and less up the flue. */
function sooted(x: number, y: number, z: number): number {
  const drift = 0.05 * rolls(x * 3, y * 2.4, 4);
  const wide = mix(0.46, 0.27, ease(0.7, 1.5, y));
  const plume = ease(wide + 0.16, wide * 0.35, Math.abs(x + drift)) * ease(0.42, 0.72, y) * mix(1, 0.42, ease(0.9, 2.3, y));
  return 1 - 0.8 * plume * ease(OVEN.front - 0.42, OVEN.front - 0.06, z);
}
const worn = (x: number, y: number, z: number) => sooted(x, y, z) * mix(0.7, 1, ease(0, 0.45, y)) * (1 + 0.1 * rolls(x * 2.2, y * 2.2, z * 2.2));

/** A skin through rings of points, each ring with as many, with a tone for each ring or point. */
function ringed(rings: readonly { points: readonly V3[]; tone: (p: V3) => number }[], seed: number): BufferGeometry {
  const n = rings[0]!.points.length;
  const faces: number[] = [];
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) {
    const [p, q, r, s] = [j * n + i, j * n + ((i + 1) % n), (j + 1) * n + i, (j + 1) * n + ((i + 1) % n)];
    faces.push(p, r, q, q, r, s);
  }
  return skin(rings.flatMap((r) => r.points.flatMap((p) => [...p])), faces, rings.flatMap((r) => r.points.map(r.tone)), seed);
}

/** The block, from the back of its hollow out through the mouth, over its front and round to its back: one skin, so that every edge is worn round. */
function block(): BufferGeometry {
  const rings: { points: V3[]; tone: (p: V3) => number }[] = [];
  const ring = (line: readonly V2[], z: number, tone: (p: V3) => number, k = 1) => rings.push({ points: ANGLES.map((a): V3 => {
    const [x, y] = meets(line, a);
    return [MIDDLE[0] + (x - MIDDLE[0]) * k, MIDDLE[1] + (y - MIDDLE[1]) * k, z];
  }), tone });
  // Black at the back, and still dark at the mouth.
  const inside = ([, , z]: V3) => mix(0.035, 0.3, ease(HOLLOW.back + 0.3, OVEN.front, z) ** 1.6);
  const hollow = arched(HOLLOW, FOOT);
  const throat = mouthLine(0.06, FOOT);
  for (const k of [0.0005, 0.5, 0.9]) ring(hollow, HOLLOW.back, inside, k);
  for (let i = 0; i <= 6; i++) ring(hollow, mix(HOLLOW.back + 0.05, HOLLOW.front, i / 6), inside);
  ring(throat, HOLLOW.front, inside);
  ring(throat, OVEN.front - 0.02, inside);
  // The front, from under the bricks out to where it turns over the edge.
  const round = 0.085;
  const outside = ([x, y, z]: V3) => worn(x, y, z);
  const [near, far] = [ANGLES.map((a) => meets(throat, a)), ANGLES.map((a) => meets(blockLine(round), a))];
  for (let i = 0; i <= 11; i++) rings.push({ points: near.map((p, j): V3 => [mix(p[0], far[j]![0], i / 11), mix(p[1], far[j]![1], i / 11), OVEN.front]), tone: outside });
  for (let i = 1; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    ring(blockLine(round * (1 - Math.sin(a))), OVEN.front - round * (1 - Math.cos(a)), outside);
  }
  for (let i = 1; i <= 7; i++) ring(blockLine(0), mix(OVEN.front - round, OVEN.back + round, i / 7), outside);
  for (let i = 1; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2);
    ring(blockLine(round * (1 - Math.cos(a))), OVEN.back + round * (1 - Math.sin(a)), outside);
  }
  ring(blockLine(round), OVEN.back, outside, 0.0005);
  // Smoothed on by hand: nothing outside is flat or straight. Its foot stays on the floor.
  for (const r of rings.slice(11)) r.points = r.points.map(([x, y, z]): V3 => {
    const wave = (k: number) => 0.013 * rolls(x * 1.9 + k, y * 1.9, z * 1.9 - k) + 0.004 * rolls(x * 6, y * 6 + k, z * 6);
    const up = ease(0, 0.2, y);
    // Its shoulders have sunk a little, so that the top is higher in the middle.
    const sunk = 0.035 * ease(1.2, 1.5, y) * (x / 0.8) ** 2;
    return [x + wave(3), y + (wave(11) - sunk) * up, z + wave(23) * (Math.abs(z) > 0.6 ? 0.7 : 0.4)];
  });
  return ringed(rings, 1);
}

/** The flue, spread at its foot where it was smeared onto the block, and open at its top. */
function flue(): BufferGeometry {
  const at = OVEN.front - 0.355;
  const n = 48;
  const ring = (half: number, y: number, tone?: number) => ({
    points: Array.from({ length: n }, (_, i): V3 => {
      const a = (i / n) * TURN;
      const k = (Math.abs(Math.cos(a)) ** 7 + Math.abs(Math.sin(a)) ** 7) ** (-1 / 7) * half;
      const [x, z] = [Math.cos(a) * k, Math.sin(a) * k];
      const wave = tone === undefined ? 0.009 * rolls(x * 3 + 7, y * 2.2, z * 3) : 0;
      return [x * (1 + wave * 3), y, at + z * (1 + wave * 3)];
    }),
    tone: ([x, y, z]: V3) => tone ?? worn(x, y, z),
  });
  return ringed([
    ring(0.4, 1.42), ring(0.36, 1.485), ring(0.325, 1.53), ring(0.306, 1.6), ...[1.75, 1.9, 2.05, 2.2, 2.32].map((y, i) => ring(0.303 - 0.003 * i, y)),
    ring(0.285, OVEN.flue - 0.012), ring(0.265, OVEN.flue), ring(0.19, OVEN.flue, 0.3), ring(0.17, OVEN.flue - 0.03, 0.12), ring(0.17, OVEN.flue - 0.3, 0.04), ring(0.004, OVEN.flue - 0.3, 0.03),
  ], 2);
}

// ---- The bricks.

/** The floor: flat bricks from the back of the hollow out over the lip, worn hollow and pale where the peel runs. */
function floor(): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  const joint = 0.007;
  const lay = (x: number, z: number, long: number, tone: number, seed: number) => {
    const down = 0.0025 * hash3(seed, 2, 9);
    out.push(toned(put(hewn(BRICK.wide, BRICK.thick, long, 0.008, 0.0012), [x, MOUTH.floor - BRICK.thick / 2 - 0.0015 - down, z]), tone * mix(0.86, 1.12, hash3(seed, 5, 1))));
  };
  const each = BRICK.wide + joint;
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * each;
    // Every second row starts half a brick further in, but for the row on the lip.
    let to = OVEN.front + LIP.out - 0.006 * hash3(i, 3, 3);
    for (let k = 0; to > HOLLOW.back; k++) {
      const long = Math.min(k === 0 && i % 2 ? BRICK.long * 0.72 : BRICK.long, to - HOLLOW.back + 0.02);
      const z = to - long / 2;
      if (k > 0 || Math.abs(x) < LIP.half - each / 2) lay(x, z, long, mix(0.1, 0.95, ease(OVEN.front - 0.4, OVEN.front + 0.07, z)), i * 17 + k);
      to -= long + joint;
    }
  }
  return out;
}

/** The bricks on edge round the mouth, where the clay has worn away from them: four on each side, and the arch over them. */
function arch(): BufferGeometry[] {
  const line = mouthLine(RING.deep / 2).slice(1, -1);
  // Where each brick of the arch sits, at even steps along its middle line.
  const steps = [0];
  for (let i = 1; i < line.length; i++) steps.push(steps[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  const long = steps[steps.length - 1]!;
  const n = 15;
  const deep = 0.16;
  const z = OVEN.front + RING.out - deep / 2;
  const out: BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const at = ((i + 0.5) / n) * long;
    const k = steps.findIndex((s) => s >= at);
    const [p, q] = [line[k - 1]!, line[k]!];
    const t = (at - steps[k - 1]!) / (steps[k]! - steps[k - 1]!);
    const way = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const [x, y] = [mix(p[0], q[0], t), mix(p[1], q[1], t)];
    out.push(toned(put(hewn(long / n - 0.009, RING.deep - 0.006 * hash3(i, 2, 2), deep, 0.011, 0.0025), [x, y, z - 0.008 * hash3(i, 7, 1)], [0, 0, way]), mix(0.4, 0.56, hash3(i, 1, 6)) * mix(1, 0.62, ease(0.55, 0.85, y))));
  }
  const course = (MOUTH.spring - MOUTH.floor) / 4;
  for (const side of [1, -1]) for (let j = 0; j < 4; j++) {
    out.push(toned(put(hewn(RING.deep - 0.005 * hash3(j, side, 4), course - 0.008, deep, 0.01, 0.0025), [side * (MOUTH.half + RING.deep / 2), MOUTH.floor + (j + 0.5) * course, z - 0.007 * hash3(j, side, 8)]), mix(0.5, 0.7, hash3(j, side, 5))));
  }
  return out;
}

// ---- The fire. It keeps to the left of the floor, so that the peel can go in beside it.

/** What stays free of it: half as wide as the peel's blade, and as high as its top, each with a little to spare. */
export const FREE = { half: 0.3, high: 0.32 } as const;
/** Where the flames stand: the middle of their foot, on top of the wood. */
const FLAMES: V3 = [-0.42, MOUTH.floor + 0.07, 0.3];

/** Split logs: where each one's middle is, how long it is, how it is turned about the upright and about itself, and its kind (./felled.ts). */
const LOGS: readonly (readonly [x: number, y: number, z: number, long: number, turn: number, roll: number, kind: number])[] = [
  [-0.352, 0.05, 0.37, 0.56, 0, 1.2, 1],
  [-0.485, 0.052, 0.2, 0.55, -0.05, 0.4, 2],
  [-0.59, 0.05, 0.22, 0.5, 0.03, 2.6, 1],
  [-0.43, 0.135, 0.24, 0.5, 0.07, 1.9, 2],
  [-0.545, 0.135, 0.16, 0.48, -0.1, 0.9, 2],
];

function wood(): Drawn[] {
  const out: Drawn[] = [];
  for (const [i, [x, y, z, long, turn, roll, kind]] of LOGS.entries()) {
    const line = piece(0.058, kind);
    const lay = (g: BufferGeometry) => put(put(g, [0, 0, 0], [0, 0, roll]), [x, MOUTH.floor + y, z], [0, turn, 0]);
    // Black where it burns, and its sawn end still pale.
    out.push({ surface: "woodCharred", part: "wood", geometry: toned(lay(cut(line, long)), 1.25) });
    out.push({ surface: "woodPale", part: "wood", geometry: toned(lay(cut(line.map(([a, b]): V2 => [a * 0.9, b * 0.9]), long + 0.012)), mix(0.75, 1, hash3(i, 4, 4))) });
  }
  return out;
}

/** The red on everything inside, dim at the edge of the mouth and bright further in, and the embers under the wood. */
function glow(): Drawn[] {
  const foot = MOUTH.floor + 0.002;
  /** The hollow's own shape, drawn in by `by` so that it lies on what is there. */
  const inner = (by: number) => arched({ half: HOLLOW.half - by, spring: HOLLOW.spring, top: HOLLOW.top - by }, foot + by / 4);
  const points = (line: readonly V2[], z: (x: number, y: number) => number, k = 1) => ANGLES.map((a): V3 => {
    const [x, y] = meets(line, a);
    return [x * k, MIDDLE[1] + (y - MIDDLE[1]) * k, z(x, y)];
  });
  const lit = (rings: V3[][], seed: number) => ringed(rings.map((r) => ({ points: r, tone: () => 1 })), seed);
  const flat = (z: number) => () => z;
  const [back, front] = [HOLLOW.back + 0.012, HOLLOW.front - 0.008];
  const dim = [
    points(inner(0.008), flat(back)),
    points(inner(0.008), flat(front)),
    points(mouthLine(-0.006, foot), flat(front)),
    points(mouthLine(-0.006, foot), flat(OVEN.front - 0.03)),
  ];
  // What is brighter lies further in, one within the other, and each ends in tongues as far out as the heat has come.
  const bright = (by: number, to: number) => [
    ...[0.0005, 0.6, 1].map((k) => points(inner(by), flat(back + by - 0.006), k)),
    points(inner(by), (x, y) => to + 0.09 * rolls(x * 9, y * 9, by * 300)),
  ];
  const bed = coals(heaped(46, 1, 0.012, 0.05, 71).map((c) => ({ ...c, at: [-0.475 + c.at[0] * 0.14, MOUTH.floor + 0.012 + c.at[1] * 0.4, 0.2 + c.at[2] * 0.32] as V3 })), () => [], 72);
  return [
    { surface: "chinkEdge", part: "glow", geometry: lit(dim, 3) },
    { surface: "flameEdge", part: "glow", geometry: lit(bright(0.016, front - 0.1), 4) },
    { surface: "chinkGlow", part: "glow", geometry: lit(bright(0.02, front - 0.27), 5) },
    ...bed.filter((d) => d.surface === "emberCrust").map((d) => ({ ...d, part: "glow" })),
  ];
}

/** Flames about their own foot, for the place their pose gives them. They lean over to the right under the vault. */
function flames(): Drawn[] {
  const licks: readonly (readonly [at: V3, high: number, wide: number, lean: V2, seed: number])[] = [
    [[0.07, 0.02, 0.23], 0.34, 0.15, [0.22, 0.0], 81], [[-0.03, 0, 0.09], 0.42, 0.17, [0.2, 0.03], 82], [[-0.1, 0, 0.16], 0.36, 0.15, [0.1, 0], 83],
    [[0.02, 0, -0.04], 0.44, 0.17, [0.18, 0], 84], [[-0.1, 0, -0.12], 0.46, 0.18, [0.12, -0.02], 85], [[-0.16, 0, 0.02], 0.4, 0.15, [0.04, 0], 86], [[0.0, 0, -0.24], 0.4, 0.16, [0.16, 0], 87],
  ];
  return licks.flatMap((l) => lick(...l));
}

// ---- The board.

/** The board as it stands before the mouth: how much larger than it, how thick, and where its middle is. */
export const BOARD = { more: 0.04, thick: 0.036, at: [0, (MOUTH.floor + MOUTH.top + 0.04) / 2, OVEN.front + RING.out + 0.026] as V3 } as const;

function board(): Drawn[] {
  const [, middle, z] = BOARD.at;
  const line = mouthLine(BOARD.more, MOUTH.floor + 0.004);
  // Two boards side by side, their grain across, joined a little below the middle.
  const seam = 0.52;
  const low = line.filter(([, y]) => y < seam);
  const at = (y: number) => meets(line, Math.atan2(y - MIDDLE[1], 1))[0];
  const [half, right] = [at(seam), low.filter(([x]) => x > 0)];
  const lower: V2[] = [...right, [half - 0.001, seam - 0.003], [-half + 0.001, seam - 0.003], ...low.filter(([x]) => x < 0)];
  const upper: V2[] = [[half - 0.001, seam + 0.003], ...line.filter(([, y]) => y > seam + 0.003), [-half + 0.001, seam + 0.003]];
  // Cut with its length along y, for the grain, and turned back.
  const across = (l: readonly V2[]) => put(cut(l.map(([x, y]): V2 => [y - middle, -x]), BOARD.thick, [], 0.005), [0, middle, z], [0, 0, Math.PI / 2]);
  const burnt = (x: number, y: number) => mix(0.55, 1, ease(1, 0.8, Math.hypot(x / 0.44, (y - 0.4) / 0.44)));
  const [face, y] = [z + BOARD.thick / 2, middle + 0.02];
  return [
    ...[lower, upper].map((l, i): Drawn => ({ surface: "woodDark", part: "board", geometry: toned(across(l), (x, h) => burnt(x, h) * (i ? 1.12 : 0.98)) })),
    { surface: "woodDark", part: "board", geometry: toned(bent([[-0.13, y, face - 0.01], [-0.115, y, face + 0.035], [-0.05, y, face + 0.055], [0.05, y, face + 0.056], [0.115, y, face + 0.034], [0.13, y, face - 0.01]], 0.018, 8, 20), 1.6) },
  ];
}

/** The light that gets out round the board: a thin band just outside its edge, wider in some places than in others. */
function chink(): Drawn {
  const [mx, my] = [0, MOUTH.spring];
  const side = mouthLine(BOARD.more + 0.02);
  const band = side.map(([x, y], i): V2 => {
    const l = Math.hypot(x - mx, y - my);
    const m = i === 0 || i === side.length - 1 ? 0 : 0.007 * rolls(i * 0.6, 3, 8);
    return [x + ((x - mx) / l) * m, y + ((y - my) / l) * m];
  });
  return { surface: "chinkGlow", part: "chink", geometry: put(cut(band, 0.012, [mouthLine(0.012, MOUTH.floor + 0.002)]), [0, 0, OVEN.front + RING.out + 0.003]) };
}

/** How far out from the straight line, and up, it goes between the two places, clear of the lip. */
const OVER: V3 = [0, 0.08, 0.38];
/** Leaning on the front at the left of the mouth, on its end, its foot out on the floor. */
const LEANS: PartPose = (() => {
  const [half, lean, x] = [MOUTH.half + BOARD.more, 0.16, -0.8];
  const [cx, cy, cz] = BOARD.at;
  const [y, z] = [half * Math.cos(lean) + (BOARD.thick / 2) * Math.sin(lean), OVEN.front + 0.014 + half * Math.sin(lean) + (BOARD.thick / 2) * Math.cos(lean)];
  return { about: BOARD.at, at: [x - cx, y - cy, z - cz], turn: [-lean, 0, Math.PI / 2], arc: OVER };
})();

const HIDDEN: PartPose = { hidden: true };
/** Under the floor, where the flames come up from. */
const SUNK: PartPose = { at: [FLAMES[0], -0.32, FLAMES[2]], hidden: true };
/** Drawn back to the hollow's far end, from where the red comes forward. */
const DARK: PartPose = { about: [0, 0, HOLLOW.back], scale: [1, 1, 0.02], hidden: true };
/** Within the bricks round the mouth. */
const WITHIN: PartPose = { at: [0, 0, -0.06], hidden: true };

const oven: MadeThing = {
  id: "baking-oven",
  name: "Baking oven",
  category: "prop",
  settings: ["house"],
  draw: () => [
    { surface: "clayOven", geometry: merged([block(), flue()]) },
    // The clay under the lip that carries it.
    { surface: "clayOven", geometry: toned(put(hewn(2 * LIP.half + 0.03, 0.13, 0.17, 0.03, 0.004), [0, FOOT - 0.059, OVEN.front - 0.012]), 0.85) },
    { surface: "brick", geometry: merged([...floor(), ...arch()]) },
    ...wood(),
    ...glow(),
    ...flames(),
    ...board(),
    chink(),
  ],
  states: {
    cold: { label: "Cold", parts: { board: LEANS, wood: { at: [0, 0, 0.5], hidden: true }, glow: DARK, flames: SUNK, chink: WITHIN } },
    burning: { label: "Burning", seconds: 1.5, takes: { wood: 0.5 }, parts: { board: LEANS, flames: { at: FLAMES }, chink: WITHIN } },
    shut: { label: "Shut with its board", seconds: 0.9, parts: { board: { about: BOARD.at, arc: OVER }, wood: HIDDEN, glow: HIDDEN, flames: HIDDEN } },
  },
  flickers: ["flames"],
  body: [
    { at: [0, OVEN.high / 2, 0], size: [OVEN.wide, OVEN.high, OVEN.front - OVEN.back] },
    { at: [-0.8, 0.44, 0.77], size: [0.62, 0.88, 0.18], in: ["cold", "burning"] },
  ],
  references: [
    { title: "Kusta talu, rehetoaahi, ERM EJ 73:30", maker: "Ilmar Linnat", year: "1936", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/611402", licence: "CC BY-NC 4.0", took: "The block in section: thick clay with round shoulders and a top a little higher in the middle, and a hollow nearly as deep as the block, higher than its mouth, its floor low and run out over a sill" },
    { title: "Wilsum - Am Mühlenteich - Mühlenhof Schoneveld (DMT) - Backhaus in 01 ies.jpg", maker: "Frank Vincentz", year: "uploaded 2019", collection: "Wikimedia Commons", url: commons("Wilsum_-_Am_M%C3%BChlenteich_-_M%C3%BChlenhof_Schoneveld_(DMT)_-_Backhaus_in_01_ies.jpg"), licence: "CC BY-SA 3.0", took: "The flue that goes up to the ceiling right over the mouth, and the soot between them" },
    { title: "Wilsum - Am Mühlenteich - Mühlenhof Schoneveld (DMT) - Backhaus in 03 ies.jpg", maker: "Frank Vincentz", year: "uploaded 2019", collection: "Wikimedia Commons", url: commons("Wilsum_-_Am_M%C3%BChlenteich_-_M%C3%BChlenhof_Schoneveld_(DMT)_-_Backhaus_in_03_ies.jpg"), licence: "CC BY-SA 3.0", took: "The mouth: a wide low arch of bricks on edge, black with soot, and a floor of flat bricks that comes out to the lip, paler than what is round it" },
    { title: "Ahjusuu saunaesikus, ERM EJ 328:9", maker: "Erika Pedak", year: "1974", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/712313", licence: "CC BY-NC 4.0", took: "The loose board: arched as the mouth is, with one grip in its middle, leaning beside a mouth that is close to the floor" },
  ],
  changed: "One plain oven out of three, smaller than a farm's. Its floor is far lower than in any real one, at 24 cm, so that a peel on low blocks slides in level. The flue is square and as bare as the block, without the ledge and the brickwork of the one in the photograph. The board is of two pieces, and has a wooden bar for a grip.",
  guessed: "All its measures, the clay over the bricks, how the board leans, and how the fire lies on one side. The red inside and the light round the board are a design.",
};

export default [oven];
