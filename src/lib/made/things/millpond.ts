// A small mill's pond and the wooden dam that holds it: a brook comes in out of the wood, the water
// stands behind planks and earth, a little of it always spills over, and the brook goes on below.
// The gate is lifted by a long beam over a forked post, whose far end hangs over the grass. The pond
// is someone in disguise: it has two eyes under its water, and something large and dark lies in its mud.
//
// Two things, so that each can be in a state of its own: the pond, from its own middle, and the dam,
// from its gate. `GATE` is where the one stands in the other's space. A level lays its own ground up to
// the water: `openings` is what it leaves out for the pond, and the pond's own mud goes under its edge.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { eyes, shutEyes, type EyePair } from "../eyes";
import { clamp, ease, mix, rolls, skin, stem, toned } from "../growing";
import { ball, bent, merged, put, sheet, type Drawn, type V2, type V3 } from "../kit";
import { grownIn, restStone } from "../stones";
import { tuft } from "./folded";

const PI = Math.PI;

// ---- The shape of it, which the drawing, the bodies and a level's ground all go by.

/** How high the water stands, how deep the pond is, and half its length and its width. */
export const WATER = -0.1;
const BED = -0.86;
const [A, B] = [3.45, 2.55];
/** The dam's face on the water, along x. */
const FACE = 3.8;
/** Between where and where across the dam's planks stand in the water, from the pond's middle. */
const WOODWORK = [-2.42, 1.06] as const;
/** Where the gate stands, from the pond's middle. */
export const GATE = { x: 4.05, z: 0.5 } as const;
/** Where the brook comes in, and the way it takes to there, from upstream. */
const BROOK_IN: readonly V2[] = [[-7.2, -11.6], [-8, -9.4], [-6.9, -7.4], [-5.3, -6], [-4.9, -4.5], [-3.5, -3.3], [-2.5, -2.2], [-1.7, -1.35]];

/** How far out the shore is at `turn`, from +x towards the near side: widest and blunt by the dam, where the water has backed up, and narrowing to where the brook comes in. */
function reach(turn: number): number {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const blunt = mix(2, 4.4, ease(-0.1, 0.5, c));
  const oval = (Math.abs(c / (c > 0 ? FACE + 0.35 : A)) ** blunt + Math.abs(s / B) ** blunt) ** (-1 / blunt);
  const r = oval * (1 + 0.075 * rolls(c * 1.7, 14, s * 1.7) + 0.03 * rolls(c * 4.4, 3, s * 4.4));
  return c > 0 ? Math.min(r, FACE / c) : r;
}
const turnOf = (x: number, z: number) => (Math.atan2(z, x) + 2 * PI) % (2 * PI);
/** How far a point is out from the shore, in metres, below 0 over the water. */
export const outOf = (x: number, z: number): number => {
  const far = Math.hypot(x, z);
  const [c, s] = far < 1e-6 ? [1, 0] : [x / far, z / far];
  // Along the way out from the middle, made square to an oval's shore.
  const lean = 1 / Math.hypot(c / A, s / B);
  const square = (lean * Math.hypot(c / A ** 2, s / B ** 2)) ** -1 / lean;
  return (far - reach(turnOf(x, z))) * clamp(square, 0.7, 1);
};

/** How far from the middle of a line a point is, and how far along it, in metres. */
function by(line: readonly V2[], x: number, z: number): { off: number; along: number } {
  let best = { off: Infinity, along: 0 };
  let gone = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i]!, line[i + 1]!];
    const long = Math.hypot(bx - ax, bz - az);
    const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long ** 2);
    const off = Math.hypot(x - mix(ax, bx, t), z - mix(az, bz, t));
    if (off < best.off) best = { off, along: gone + long * t };
    gone += long;
  }
  return best;
}

/** The mud: the pond's bed and its bank, up over the shore, and down again under the ground round it. */
function high(x: number, z: number): number {
  const out = outOf(x, z);
  const rough = 0.02 * rolls(x * 2.4, 2, z * 2.4) + 0.008 * rolls(x * 7, 5, z * 7);
  const lip = mix(WATER, 0.035, ease(0, 0.3, out)) - 0.12 * ease(0.38, 0.66, out);
  // Down from the shore, steeper a little way out, to a bed that dips towards the gate.
  const down = mix(WATER, BED + 0.05 * ease(1.5, -2, x), ease(0, -1.7, out) ** 0.85);
  const bank = out > 0 ? lip + rough * 0.6 : down + rough * ease(0, -0.4, out);
  // Before the dam's planks it is as deep as anywhere, and goes on so under them.
  const planks = ease(FACE - 1.5, FACE - 0.6, x) * ease(WOODWORK[0] - 0.35, WOODWORK[0], z) * ease(WOODWORK[1] + 0.35, WOODWORK[1], z);
  const y = mix(bank, BED + 0.12, planks);
  // The brook has cut its way in through the bank.
  const { off } = by(BROOK_IN, x, z);
  const cut = mix(WATER - 0.13, 1, ease(0.3, 0.75, off + 0.1 * rolls(x * 3, 8, z * 3)));
  return Math.min(y, cut);
}

/** What a level's own ground leaves out for the pond, from its middle: narrow strips across, whose ends its mud goes over. */
export function openings(): { x: readonly [number, number]; z: readonly [number, number] }[] {
  const [from, to, wide] = [-3.95, FACE + 0.45, 0.25];
  const out: { x: readonly [number, number]; z: readonly [number, number] }[] = [];
  for (let x = from; x < to - 1e-6; x += wide) {
    const at = x + wide / 2;
    if (at > FACE) {
      out.push({ x: [x, Math.min(to, x + wide)], z: [...WOODWORK] });
      continue;
    }
    const edge = (way: 1 | -1) => {
      for (let z = 0; z < 4; z += 0.02) if (outOf(at, way * z) > 0.3) return z;
      return 0;
    };
    const [near, far] = [edge(1), edge(-1)];
    if (near + far > 0.1) out.push({ x: [x, Math.min(to, x + wide)], z: [-far, near] });
  }
  return out;
}

/** The six stones to kneel on, round the near side and the end the road comes from: at which turns, in degrees, and how far out from the water. */
export const STONES = { turns: [80, 102, 123, 144, 165, 187], out: 0.42 } as const;
/** Where each stone lies, and the turn of whoever kneels on it to the water, in degrees as a yaw. */
export const kneelers = STONES.turns.map((deg) => {
  const turn = (deg / 180) * PI;
  const r = reach(turn) + STONES.out;
  return { x: Math.cos(turn) * r, z: Math.sin(turn) * r, yaw: (Math.atan2(-Math.cos(turn), -Math.sin(turn)) * 180) / PI };
});
/** Where the shore is at a turn in degrees, `out` metres out from it. */
export const shoreAt = (deg: number, out = 0): V2 => {
  const turn = (deg / 180) * PI;
  return [Math.cos(turn) * (reach(turn) + out), Math.sin(turn) * (reach(turn) + out)];
};

/** Water along a line: `half` as wide as `wide` says, as high as `y` says, by metres along it. Its edges, and its two ends, thin out. */
function flow(line: readonly V3[], wide: (along: number) => number, { surface, seed, part, ends = [0.5, 0.5], across = 8, each = 0.16 }: { surface: Drawn["surface"]; seed: number; part?: string; ends?: readonly [number, number]; across?: number; each?: number }): Drawn {
  // A line through its points without corners.
  const at = (t: number): V3 => {
    const n = line.length - 1;
    const i = Math.min(n - 1, Math.floor(t * n));
    const u = t * n - i;
    const p = [line[Math.max(0, i - 1)]!, line[i]!, line[i + 1]!, line[Math.min(n, i + 2)]!];
    const c = (k: 0 | 1 | 2) => 0.5 * (2 * p[1]![k] + (p[2]![k] - p[0]![k]) * u + (2 * p[0]![k] - 5 * p[1]![k] + 4 * p[2]![k] - p[3]![k]) * u * u + (3 * p[1]![k] - p[0]![k] - 3 * p[2]![k] + p[3]![k]) * u ** 3);
    return [c(0), c(1), c(2)];
  };
  const fine = Array.from({ length: 401 }, (_, i) => at(i / 400));
  const far: number[] = [0];
  for (let i = 1; i < fine.length; i++) far.push(far[i - 1]! + Math.hypot(...([0, 1, 2] as const).map((k) => fine[i]![k] - fine[i - 1]![k])));
  const long = far[far.length - 1]!;
  const steps = Math.max(4, Math.round(long / each));
  const [points, tones, grain, faces]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (let i = 0; i <= steps; i++) {
    const s = (i / steps) * long;
    let k = far.findIndex((f) => f >= s);
    k = Math.max(1, k);
    const u = (s - far[k - 1]!) / Math.max(1e-6, far[k]! - far[k - 1]!);
    const [p, q] = [fine[k - 1]!, fine[k]!];
    const [dx, dz] = [q[0] - p[0], q[2] - p[2]];
    const l = Math.hypot(dx, dz) || 1;
    const half = wide(s);
    for (let j = 0; j <= across; j++) {
      const t = (j / across) * 2 - 1;
      const off = t * half * (1 + 0.16 * rolls(s * 1.3 + Math.sign(t) * 9, seed, 2));
      points.push(mix(p[0], q[0], u) - (dz / l) * off, mix(p[1], q[1], u), mix(p[2], q[2], u) + (dx / l) * off);
      tones.push(ease(1, 0.62, Math.abs(t)) * ease(0, ends[0], s + 0.01) * ease(0, ends[1], long - s + 0.01));
      grain.push(s, 0, off);
      if (i === steps || j === across) continue;
      const a = i * (across + 1) + j;
      faces.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1);
    }
  }
  return { surface, geometry: skin(points, faces, tones, seed, grain), ...(part ? { part } : {}) };
}

// ---- The pond.

function mud(): Drawn[] {
  const [ROUND, RINGS] = [190, 34];
  const bowl = sheet(ROUND, RINGS, (u, v) => {
    const turn = -u * PI * 2;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    // Close together where it comes up out of the water.
    const r = v < 0.45 ? reach(turn) + mix(0.68, -0.25, v / 0.45) : (reach(turn) - 0.25) * (1 - (v - 0.45) / 0.55) + 0.0003;
    return [c * r, high(c * r, s * r), s * r];
  }, { flip: true });
  // Wet and dark by the water and under it, and paler where it has dried.
  toned(bowl, (_x, y) => mix(0.7, 2.1, ease(WATER - 0.03, 0.02, y)));
  // Bare earth and trodden grass from there out, thinning away into whatever ground is round it.
  const [AROUND, OUT] = [150, 8];
  const [points, tones, faces]: [number[], number[], number[]] = [[], [], []];
  for (let j = 0; j <= OUT; j++) for (let i = 0; i < AROUND; i++) {
    const turn = (i / AROUND) * PI * 2;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const far = 1.05 + 0.4 * rolls(c * 2.4, 31, s * 2.4) + 0.16 * rolls(c * 7, 8, s * 7);
    const out = mix(0.2, far, j / OUT);
    const r = reach(turn) + out;
    const [x, z] = [c * r, s * r];
    points.push(x, Math.max(high(x, z), out > 0.45 ? 0 : -1) + 0.012, z);
    tones.push(ease(0.2, 0.42, out + 0.1 * rolls(x * 5, 2, z * 5)) * ease(far, 0.5, out) * ease(0.35, 0.8, by(BROOK_IN, x, z).off) * (x > FACE - 0.25 ? 0 : 1));
    if (j === OUT) continue;
    const [q, n] = [j * AROUND + i, j * AROUND + ((i + 1) % AROUND)];
    faces.push(q, n, q + AROUND, n, n + AROUND, q + AROUND);
  }
  return [{ surface: "mud", geometry: bowl }, { surface: "turfEdge", geometry: skin(points, faces, tones, 41) }];
}

// What lies in the mud, long and dark: from its thin end to the end its eyes are in.
const BACK: readonly V3[] = [[-2.35, -0.95, 0.35], [-1.8, -0.84, -0.2], [-1.0, -0.76, -0.62], [-0.1, -0.71, -0.72], [0.68, -0.72, -0.55], [1.2, -0.8, -0.36], [1.5, -0.95, -0.24]];
const backThick = (t: number) => 0.42 * Math.sin(PI * clamp(t * 0.86 + 0.07)) ** 0.6 * mix(0.7, 1.06, t);
const POND_EYES: EyePair = { size: 0.092, gap: 0.36, at: [0.78, WATER + 0.004, -0.42], way: [0, 1, 0.02], up: [0, 0, -1] };
/** How far down its eyes go with the water, to lie on it. */
const EYES_DOWN = -0.2;

function sunken(): Drawn[] {
  const g = stem(BACK, (t, a) => backThick(t) * (1 + 0.1 * rolls(Math.cos(a) * 1.5, t * 7, Math.sin(a) * 1.5) + 0.03 * rolls(Math.cos(a) * 5, t * 24, Math.sin(a) * 5)), { sides: 26, steps: 44, seed: 5 });
  return [{ surface: "slick", geometry: g }];
}

/** The way what is left of the brook takes over the empty bed, round what lies there and out by the gate. */
const RILL: readonly V2[] = [[-2.35, -2.05], [-1.5, -1.62], [-0.3, -1.66], [1.1, -1.45], [2.1, -0.7], [2.9, 0.1], [3.75, 0.5]];

/** The mud once it has dried: plates a hand wide with dark cracks between them, their edges curling up. None by the rill, nor on what lies in it. */
function plates(): Drawn[] {
  const random = mulberry32(31);
  const STEP = 0.16;
  const seeds: V2[] = [];
  for (let i = -24; i <= 24; i++) for (let j = -18; j <= 18; j++) seeds.push([(i + 0.5 * (j % 2) + (random() - 0.5) * 0.7) * STEP, (j + (random() - 0.5) * 0.7) * STEP]);
  const [points, faces, tones]: [number[], number[], number[]] = [[], [], []];
  const back = BACK.map(([x, , z]): V2 => [x, z]);
  for (const [x, z] of seeds) {
    if (outOf(x, z) > -0.22 || by(back, x, z).off < 0.4 || by(RILL, x, z).off < 0.24) continue;
    // The cell of what is nearer to this seed than to any other: a square cut by each neighbour's halfway line.
    let cell: V2[] = [[x - 0.26, z - 0.26], [x + 0.26, z - 0.26], [x + 0.26, z + 0.26], [x - 0.26, z + 0.26]];
    for (const [ox, oz] of seeds) {
      const [nx, nz] = [ox - x, oz - z];
      const d2 = nx * nx + nz * nz;
      if (d2 === 0 || d2 > 0.27) continue;
      const side = ([px, pz]: V2) => (px - x) * nx + (pz - z) * nz - d2 / 2;
      cell = cell.flatMap((p, i) => {
        const q = cell[(i + 1) % cell.length]!;
        const [a, b] = [side(p), side(q)];
        const cutAt: V2 = [p[0] + ((q[0] - p[0]) * a) / (a - b), p[1] + ((q[1] - p[1]) * a) / (a - b)];
        return a <= 0 ? (b <= 0 ? [p] : [p, cutAt]) : b <= 0 ? [cutAt] : [];
      });
    }
    if (cell.length < 3) continue;
    const [gap, tone] = [0.86 + 0.06 * random(), 0.86 + 0.26 * random()];
    const base = tones.length;
    const add = (px: number, pz: number, up: number, k: number) => {
      points.push(px, high(px, pz) + up, pz);
      tones.push(tone * k);
    };
    add(x, z, 0.02, 0.94);
    // Three rings: a shallow dish, its edge curled up, and its side going down into the crack.
    for (const [k, up, light] of [[0.62, 0.022, 1], [1, 0.032, 1.12], [1.05, -0.02, 0.4]] as const) for (const [px, pz] of cell) add(x + (px - x) * gap * k, z + (pz - z) * gap * k, up, light);
    const n = cell.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      faces.push(base, base + 1 + j, base + 1 + i);
      for (const r of [0, 1]) {
        const [p, q] = [base + 1 + r * n, base + 1 + (r + 1) * n];
        faces.push(p + i, p + j, q + i, p + j, q + j, q + i);
      }
    }
  }
  return [{ part: "cracks", surface: "mudDry", geometry: skin(points, faces, tones, 77) }];
}

/** Whether nobody kneels or passes there, so that sedge and reeds can stand high. */
const wild = (deg: number) => ease(196, 214, deg) * ease(364, 350, deg) + ease(52, 40, deg) * ease(4, 14, deg);

/** Reeds with their brown heads on the far side, and sedge in tussocks round it, none where people come to drink. */
function sedge(): Drawn[] {
  const random = mulberry32(177);
  const [leaves, heads, tufts]: [BufferGeometry[], BufferGeometry[], BufferGeometry[]] = [[], [], []];
  for (const [from, to, count] of [[238, 262, 44], [284, 322, 60], [16, 34, 18]] as const) for (let i = 0; i < count; i++) {
    const deg = mix(from, to, (random() + random()) / 2);
    const [x, z] = shoreAt(deg, -0.55 + 0.75 * random());
    const tall = 0.75 + 0.75 * random();
    const foot = high(x, z) - 0.05;
    const [lx, lz] = [(random() - 0.5) * 0.45 * tall, (random() - 0.4) * 0.3 * tall];
    if (i % 5 === 0) {
      const tip: V3 = [x + lx * 0.25, tall * 1.1, z + lz * 0.25];
      leaves.push(bent([[x, foot, z], [x + lx * 0.08, tall * 0.5, z], tip], 0.008, 4, 4));
      heads.push(bent([[tip[0] - lx * 0.03, tip[1] - 0.15, tip[2]], [tip[0], tip[1] - 0.06, tip[2]], [tip[0] + lx * 0.02, tip[1] + 0.03, tip[2]]], 0.02, 6, 4));
      continue;
    }
    const turn = random() * 3.1;
    const [cx, cz] = [Math.cos(turn), Math.sin(turn)];
    leaves.push(sheet(1, 6, (u, v) => {
      const w = 0.02 * (1 - v ** 2.2) * (u - 0.5) * 2;
      return [x + lx * v ** 2.2 + cx * w, mix(foot, tall, v - 0.12 * v ** 5), z + lz * v ** 2.2 + cz * w];
    }));
  }
  for (let i = 0; i < 520; i++) {
    const deg = random() * 360;
    const there = wild(deg);
    const out = -0.1 + 0.95 * random() ** 1.4;
    const [x, z] = shoreAt(deg, out);
    if (x > FACE - 0.15 || by(BROOK_IN, x, z).off < 0.42) continue;
    // In tussocks, not evenly, and only short grass where people come to drink.
    const thick = rolls(x * 1.9, 4, z * 1.9);
    if (there > 0.3 ? thick < -0.15 : out < 0.3 || thick < 0.1) continue;
    tufts.push(put(tuft(there > 0.3 ? 0.24 + 0.34 * random() : 0.09 + 0.08 * random(), there > 0.3 ? 11 : 7, i, 0.75, 0.012), [x, Math.max(high(x, z), out > 0.45 ? 0 : -1), z]));
  }
  return [{ surface: "reed", geometry: merged(leaves) }, { surface: "woodDark", geometry: merged(heads) }, { surface: "turf", geometry: merged(tufts) }];
}

function stones(): Drawn[] {
  const [flat, round, grass]: [BufferGeometry[], BufferGeometry[], BufferGeometry[]] = [[], [], []];
  kneelers.forEach(({ x, z, yaw }, i) => {
    const [w, d] = [0.66 * (1 + 0.16 * Math.sin(i * 7)), 0.46 * (1 + 0.16 * Math.cos(i * 5))];
    const turn = (yaw / 180) * PI + 0.35 * Math.sin(i * 4.3);
    flat.push(toned(put(restStone(w, 0.085, d, 3 + i * 5.3, 4), [x, 0, z], [0, turn, 0]), 1.05 + 0.08 * Math.sin(i * 3)));
    grass.push(put(grownIn(w, d, 90 + i * 31, 8, 0.1), [x, 0, z], [0, turn, 0]));
  });
  // Boulders the water has washed out of its bank, and a few it stands round.
  const random = mulberry32(23);
  for (const [deg, out, size] of [[206, 0.1, 0.24], [213, 0.42, 0.15], [231, 0.22, 0.2], [276, 0.3, 0.17], [330, 0.2, 0.22], [24, 0.32, 0.18], [40, 0.05, 0.13], [142, -0.22, 0.12], [96, -0.28, 0.1]] as const) {
    const [x, z] = shoreAt(deg, out);
    round.push(put(ball(size, [1.3, 0.72, 1], 0.2, 3), [x, high(x, z) + size * 0.22, z], [0, random() * 6, 0]));
  }
  return [{ surface: "fieldstone", geometry: merged([...flat, ...round]) }, { surface: "turf", geometry: merged(grass) }];
}

function pondDrawn(): Drawn[] {
  // Its eyes first: a ball's bumps are by how many pieces came before it.
  const out: Drawn[] = [...eyes(POND_EYES), ...mud(), ...sunken(), ...plates(), ...sedge(), ...stones()];
  // Its water, a little wider than it stands, so that its edge is wherever the bank comes up through it, also as it sinks.
  out.push({ part: "water", surface: "waterMill", geometry: sheet(120, 14, (u, v) => {
    const turn = -u * PI * 2;
    const r = (reach(turn) + 0.09) * (1 - v * 0.9999);
    return [Math.cos(turn) * r, WATER, Math.sin(turn) * r];
  }, { flip: true }) });
  const y = (i: number) => WATER + 0.012 + 0.045 * (BROOK_IN.length - 1 - i);
  out.push(flow(BROOK_IN.map(([x, z], i): V3 => [x, y(i), z]), (s) => 0.44 + 0.08 * Math.sin(s * 1.7), { surface: "waterBrook", seed: 61, ends: [1.5, 0.8] }));
  out.push(flow(RILL.map(([x, z]): V3 => [x, high(x, z) + 0.045, z]), (s) => 0.2 + 0.05 * Math.sin(s * 2.3), { surface: "waterBrook", seed: 62, part: "rill", ends: [0.2, 0.2] }));
  return out;
}

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, more: Partial<BodyBox> = {}): BodyBox => ({ at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0], ...more });
/** A slope across x from `a` down to `b`, each a height at a z. */
function slope(x0: number, x1: number, [az, ay]: V2, [bz, by1]: V2): BodyBox {
  const [dz, dy] = [bz - az, ay - by1];
  const long = Math.hypot(dz, dy);
  const thick = 0.4;
  const [ny, nz] = [Math.abs(dz) / long, (Math.sign(dz) * dy) / long];
  return { at: [(x0 + x1) / 2, (ay + by1) / 2 - (ny * thick) / 2, (az + bz) / 2 - (nz * thick) / 2], size: [x1 - x0, thick, long], slope: { down: dz > 0 ? "+z" : "-z", degrees: (Math.atan2(dy, Math.abs(dz)) * 180) / PI } };
}

/** A slope along x from height 0 at `x0` down to `low` at `x1`. */
function endBank(x0: number, x1: number, low: number, z0: number, z1: number): BodyBox {
  const [dx, thick] = [x1 - x0, 0.4];
  const long = Math.hypot(dx, low);
  return { at: [(x0 + x1) / 2 + ((low / long) * thick) / 2, low / 2 - ((dx / long) * thick) / 2, (z0 + z1) / 2], size: [long, thick, z1 - z0], slope: { down: "+x", degrees: (Math.atan2(-low, dx) * 180) / PI } };
}

/** The ground the pond brings with it: how far out from its middle it goes on each side. */
export const BRINGS = { x: [-4.3, 4.7], z: [-3.2, 3.15] } as const;
const DEEP = -1.3;

function pondBody(): BodyBox[] {
  const out: BodyBox[] = [];
  const wide = 0.5;
  let ended = false;
  for (let x = BRINGS.x[0]; x < FACE - 1e-6; x += wide) {
    const x1 = Math.min(FACE, x + wide);
    const mid = (x + x1) / 2;
    const edge = (way: 1 | -1) => {
      for (let z = 0; z < 4; z += 0.02) if (outOf(mid, way * z) > 0) return z;
      return 0;
    };
    const [near, far] = [edge(1), -edge(-1)];
    if (near - far < 0.3) {
      out.push(box(x, x1, DEEP, 0, BRINGS.z[0], BRINGS.z[1]));
      continue;
    }
    // The bank goes down from the narrow end too, so that nobody walks along a wall there.
    if (!ended) out.push(endBank(x, x + 1.7, BED, BRINGS.z[0], BRINGS.z[1]));
    ended = true;
    const top = near + 0.2;
    // Down the near bank to the bed, or as far down as there is room for.
    const foot = Math.max(near - 1.35, (near + far) / 2);
    const low = mix(0, BED, (top - foot) / 1.55);
    out.push(box(x, x1, DEEP, 0, top, BRINGS.z[1]), slope(x, x1, [top, 0], [foot, low]), box(x, x1, DEEP, low, far + 0.3, foot), box(x, x1, DEEP, 0, BRINGS.z[0], far));
    out.push(box(x, x1, DEEP, low / 2, far, far + 0.3));
  }
  // The dam, from its face on.
  out.push(box(FACE, BRINGS.x[1], DEEP, 0, BRINGS.z[0], BRINGS.z[1]));
  return out;
}

const CRACKS_UNDER = { cracks: { at: [0, -0.05, 0], hidden: true } } as const;
const NO_RILL = { rill: { at: [0, -0.06, 0], hidden: true } } as const;
const SUNK = [0, BED - 0.12 - WATER, 0] as const;
/** How long the pond takes to run out, and to fill again. */
export const RUNS_OUT = 5;

const pond: MadeThing = {
  id: "mill-pond",
  name: "Mill pond",
  category: "terrain",
  settings: ["water", "village", "road"],
  draw: pondDrawn,
  states: {
    full: { label: "Full", seconds: 1.4, parts: { ...CRACKS_UNDER, ...NO_RILL, eyes: shutEyes(POND_EYES) } },
    watching: { label: "Eyes under the water", seconds: 0.7, takes: { water: 11 }, parts: { ...CRACKS_UNDER, ...NO_RILL } },
    draining: { label: "Running out", seconds: RUNS_OUT, parts: { ...CRACKS_UNDER, ...NO_RILL, water: { at: SUNK }, eyes: { at: [0, EYES_DOWN, 0] } } },
    dry: { label: "Dry", seconds: 2.6, takes: { water: 0.6 }, parts: { water: { at: SUNK, hidden: true }, eyes: { ...shutEyes(POND_EYES), at: [0, EYES_DOWN, 0] } } },
  },
  body: pondBody(),
  references: [
    { title: "WMEE-exp2019-(036) Kaugu veski", maker: "Ivo Kruusamägi", year: "2019", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:WMEE-exp2019-%28036%29_Kaugu_veski.jpg", licence: "CC BY-SA 4.0", took: "The pond widest by the dam, its still brown water, the worn near bank with short grass, and sedge in loose patches near the gates" },
    { title: "SUK127 147", maker: "Armas Otto Väisänen", year: "1912", collection: "Finnish Heritage Agency, on Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:SUK127_147.jpg", licence: "CC BY-SA 4.0", took: "The low far edge with loose field stones at the waterline, and grass and sedge that run straight into the water" },
    { title: "Patshkovka (Patškovka) org ja küla Petseri lähistel", maker: "Carl Sarap", year: "1939", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Patshkovka_%28Pat%C5%A1kovka%29_org_ja_k%C3%BCla_Petseri_l%C3%A4histel.jpg", licence: "Public domain", took: "The brook that comes to it in bends through grazed turf" },
  ],
  changed: "Far smaller than a real mill's pond, for the whole of it to be seen at once.",
  guessed: "That it is someone in disguise: the six stones on its near side, the eyes under its water, and what lies in its mud.",
};

export default [pond];
export { flow, high as bedAt };
