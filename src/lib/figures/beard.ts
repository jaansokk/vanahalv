// A full untrimmed beard and the moustache that runs into it, as countrymen and village priests wore
// them. It grows from the sideburns along the jaw and up to the lip, thins out on the cheek, fills
// the throat, and falls from the chin onto the chest. It is a body of hair with locks laid over it
// in layers, each of its own length and width. The part under the chin hangs on a few joints of its
// own, laid anew for each pose: down by its weight, clear of the chest when its wearer bends, and on
// the chest when it reaches it. Shapes are Claude's, after the pictures the figures credit. Pure
// three.js, and nothing is made as it hangs.

import { Matrix4, Vector3 } from "three";
import type { Rig } from "../gait";
import type { V3 } from "../made/kit";
import type { SurfaceId } from "../made/surfaces";
import { mulberry32 } from "../random";
import { HEAD_BONE, headPlace, onHead, type Section, type Tailor } from "./body";
import { boneNumber, type Frame } from "./frame";
import { blend, curve, mix, smooth, type Knot, type Shares } from "./weave";

export interface FullBeard {
  /** Most of it, and what stays dark longest, at the sideburns and under the lip. */
  of: SurfaceId;
  dark?: SurfaceId;
  /** How light his sideburns are against the middle of it. */
  sides?: number;
  /** How far below the chin it comes, and how thick it stands off the jaw, in heads. */
  long: number;
  full?: number;
  /** How wide it is halfway down and at its end, as shares of its width at the jaw. */
  wide?: readonly [number, number];
  /** How much higher it grows on the cheeks than from the ear lobe to the mouth, in heads. */
  cheek?: number;
  /** How long it is across, from his right side to his left, as shares of `long`: its end is rounded, parted or drawn to one side. */
  ends?: readonly number[];
  /** Where the locks of its end grow together, from -1 at his right side to 1, and how far down each tuft comes, 1 being its end. Without them the locks end side by side. */
  tufts?: readonly (readonly [at: number, long: number])[];
  /** How far its locks wave from side to side, in heads. */
  wave?: number;
  /** How long the ends of the moustache are, in heads. */
  whiskers?: number;
  /** How thick the clothes are that it lies on, in metres. */
  off?: number;
  /** Which unevenness is his. */
  seed?: number;
}

/** How far round the head it goes from the middle of the face, in radians: to behind the ear lobe. */
const ROUND = 1.95;
/** How far down the way from its upper edge to its end the jaw is. */
const JAW = 0.36;
/** Its upper edge from the middle of the lower lip, up past the corner of the mouth and over the cheek to the sideburn, in heads. */
const EDGE = curve([0, 0.1, 0.18, 0.3, 0.46, 0.64, 0.8, 1], [-0.302, -0.296, -0.265, -0.235, -0.2, -0.13, -0.06, 0.0]);
const ENDS = [0.44, 0.84, 0.97, 1, 0.95, 0.85, 0.42];

type Cloth = (x: number, y: number) => number;
const NONE = -9;
/** The front of the clothes at a place across and a height, in metres: what a beard lies on. */
export function clothOf({ trunk, y }: Pick<Tailor, "trunk" | "y">, off: number): Cloth {
  const chest = trunk(y.chest);
  return (x, h) => {
    // Over the collar there is nothing.
    if (h > y.neck + 0.045) return NONE;
    const own: Section = trunk(h);
    const front = h < y.chest ? Math.max(own.front, chest.front) : own.front;
    const across = Math.abs(x) / own.side;
    if (across >= 1) return NONE;
    return own.z + front * (1 - across ** 2.35) ** (1 / 2.35) + off * (1 - 0.7 * smooth(y.shoulder - 0.03, y.neck, h));
  };
}

/** The larger of two, without an edge where one takes over from the other. */
const over = (a: number, b: number, k: number): number => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.max(a, b) + (h * h * k) / 4;
};

/** The outside of the beard, in metres: `s` across from -1 at the right ear to 1 at the left, and `v` down from its upper edge to its end at 1. */
function outside(t: Tailor, { long, full = 0.14, wide = [1.12, 0.85], cheek = 0, ends = ENDS, off = 0.02 }: FullBeard): { at: (s: number, v: number, out?: number) => Vector3; facing: (s: number, v: number, near?: number) => Vector3; deep: (s: number, v: number) => number } {
  const { head } = t.frame;
  const cloth = clothOf(t, off);
  const reach = curve(ends.map((_, i) => (i / (ends.length - 1)) * 2 - 1), ends);
  /** How thick it is from front to back under the jaw, in heads. */
  const deep = (s: number, v: number) => mix(mix(0.2, 0.12, smooth(JAW, 0.8, v)), 0.04, smooth(0.8, 1.12, v) ** 1.5) * (1 - 0.4 * s * s);
  const fallen = new Map<number, readonly ((v: number) => number)[]>();
  const steps = [0.22, 0.5, 1, 1.25] as const;
  const places = [0, JAW * 0.5, JAW, ...steps.map((u) => mix(JAW, 1, u))];
  const widths = curve([0, 0.22, 0.5, 1, 1.25], [1, mix(1, wide[0], 0.75), wide[0], wide[1], wide[1] * 0.9]);
  /** The line one hair takes from the edge to the end. */
  const fall = (s: number) => {
    const hit = fallen.get(s);
    if (hit) return hit;
    const q = Math.min(1, Math.abs(s));
    const a = s * ROUND;
    const edge = EDGE(q) + cheek * smooth(0.25, 0.5, q) * smooth(1, 0.75, q);
    const jaw = mix(-0.41, -0.3, q * q);
    const from = onHead(edge, a, 0);
    const cheeks = onHead(mix(edge, jaw, 0.5), a, full * mix(0.72, 0.12, q ** 3));
    const at = onHead(jaw, a, full * (1 - 1.1 * q ** 5));
    const down = (0.09 + long) * reach(Math.max(-1, Math.min(1, s)));
    // From the jaw it falls straight, and what grows at the sides sweeps forward into the rest.
    const fore = 0.36 + full * 0.8 - 0.2 * q ** 2.4;
    // What grows under the ears goes in towards the throat, under the hair of the head.
    const tucked = 1 - 0.14 * smooth(0.76, 1, q);
    const hung = steps.map((u) => new Vector3(at.x * widths(u) * mix(1, tucked, Math.min(1, u * 2.5)), jaw - down * u, mix(at.z + 0.055 * (1 - q), fore, smooth(0.1 + 0.3 * q ** 4, 1.15, u))));
    const points = [from, cheeks, at, ...hung];
    const line = (["x", "y", "z"] as const).map((k) => curve(places, points.map((p) => p[k])));
    fallen.set(s, line);
    return line;
  };
  const at = (s: number, v: number, out = 0): Vector3 => {
    const line = fall(s);
    const p = headPlace(t.frame, [line[0]!(v), line[1]!(v), line[2]!(v)]);
    if (v > JAW) p.z = over(p.z, cloth(p.x, p.y) + 0.004 + deep(s, v) * head, 0.02);
    return out ? p.addScaledVector(facing(s, v), out * head) : p;
  };
  /** Which way it faces there, by what lies as `near` as that to either side. */
  const facing = (s: number, v: number, near = 0.04): Vector3 => {
    const w = Math.min(1.1, Math.max(0.05, v));
    const across = at(s + near, w).sub(at(s - near, w));
    return at(s, w + 0.04).sub(at(s, w - 0.04)).cross(across).normalize();
  };
  return { at, facing, deep };
}

/** One strand of the moustache along a line: thin where it starts, narrowing to its end, and raised along its middle. */
interface Strand {
  line: readonly Vector3[];
  /** Which way it faces at each point. */
  faces: readonly Vector3[];
  /** Half as wide as it is, and how high its middle stands, in metres. */
  wide: number;
  high: number;
  tone: number;
}
const SWELLS = curve([0, 0.18, 0.45, 0.85, 1], [0.4, 0.8, 1, 0.8, 0.26]);

export function fullBeard(t: Tailor, how: FullBeard): void {
  const { frame, weave } = t;
  const { head } = frame;
  const { of, dark = of, sides = 0.52, full = 0.14, wave = 0.05, whiskers = 0.14, tufts, seed = 1 } = how;
  const { at, facing, deep } = outside(t, how);
  const next = mulberry32(seed * 977);
  const any = (a: number, b: number) => mix(a, b, next());
  const follows = (p: Vector3): Shares => (t.drop ? t.drop.follows(p) : fromHeadToChest(frame, p));
  const [p1, p2, p3] = [any(0, 6), any(0, 6), any(0, 6)];
  /** How far the hair winds to the side by the time it is there: all of it together, so that no lock runs across another. */
  const winds = (s: number, v: number) => wave * smooth(0.1, 0.6, v) * (Math.sin(v * 9 + s * 3.2 + p1) + 0.5 * Math.sin(v * 17 - s * 5 + p2));
  /** Thick strands with furrows between them, from 0 in a furrow to 1. */
  const strands = (s: number, v: number) => {
    const x = (s + winds(s, v)) * 9.5 + p3 + 0.5 * Math.sin(v * 5 + s * 7);
    return 0.72 * Math.abs(Math.sin(x)) ** 0.8 + 0.28 * (0.5 + 0.5 * Math.sin(x * 2.7 + v * 6));
  };

  /** Its grain runs down with the strands, and is finer than that of the hair of a head. */
  const fine = [4 * head, 1.4 * head] as const;
  const grainAt = (s: number, v: number): V3 => [(s + winds(s, v)) * 0.42 * fine[0], v * (how.long + 0.4) * fine[1], 0];

  const strand = (surface: SurfaceId, { line, faces, wide, high, tone }: Strand) => {
    const last = line.length - 1;
    let long = 0;
    const rows = line.map((p, i): Knot[] => {
      const u = i / last;
      const way = line[Math.min(last, i + 1)]!.clone().sub(line[Math.max(0, i - 1)]!).normalize();
      const n = faces[i]!;
      const side = n.clone().cross(way).normalize();
      const [w, h] = [wide * SWELLS(u), high * SWELLS(u)];
      // Darker in the furrows, and where it grows out from under others.
      const shade = tone * mix(0.93, 1.02, smooth(0, 0.5, u));
      long += i ? p.distanceTo(line[i - 1]!) : 0;
      const knot = (x: number, z: number, light: number): Knot => {
        const q = p.clone().addScaledVector(side, x * w).addScaledVector(n, z * h);
        return { at: q, follows: follows(q), tone: shade * light, grain: [x * wide * 4, long * 1.4, 0] };
      };
      return [knot(-1, -0.8, 0.88), knot(-0.1, 1, 1.02), knot(1, -0.8, 0.92), knot(0, -1.1, 0.75)];
    });
    weave.sheet(surface, rows, { round: true, closed: "last" });
  };

  /** How much of its light is left towards the sideburns, and along its upper edge and under the lip. */
  const shaded = (s: number, v: number) => {
    const q = Math.abs(s);
    return mix(1, sides, smooth(0.3, 0.75, q)) * mix(1, 1 - 0.63 * (1 - sides), smooth(0.42, 0.08, v));
  };
  /** A lock that lies on the beard, from one height on it to another. Its edges go into the rest, and only its middle stands up. */
  const along = (s: number, from: number, to: number, wide: number, high: number, { steps = 5, round = false, surface = of, curls = 0 }: { steps?: number; round?: boolean; surface?: SurfaceId; curls?: number } = {}) => {
    const [gx, gy] = grainAt(s, from);
    const own = any(0.94, 1.06) * (surface === of ? 1 : 1.12);
    const shift = any(-0.012, 0.012);
    weave.sheet(surface, Array.from({ length: steps + 1 }, (_, i): Knot[] => {
      const u = i / steps;
      const v = mix(from, to, u);
      const x = Math.max(-0.9, Math.min(0.9, s + winds(s, v) - winds(s, from) + curls * u * u));
      const half = wide * SWELLS(u);
      const by = (half * head) / (at(x + 0.03, v).distanceTo(at(x - 0.03, v)) / 0.06);
      // All its width stands off one way, or it would fold over where the beard turns to the side.
      const off = facing(x, v, 0.12);
      const light = own * mix(0.95, 1.02, u) * (surface === of ? shaded(x, v) : 1);
      const knot = (k: number, out: number, tone: number): Knot => {
        const p = at(x + k * by, v).addScaledVector(off, out * head);
        return { at: p, follows: follows(p), tone: light * tone, grain: [gx + k * half * fine[0], gy + (v - from) * (how.long + 0.4) * fine[1], shift] };
      };
      // Its end lies down into the rest, or thins out where it goes on past it.
      const lies = high * SWELLS(u) + (round ? -0.01 : 0.006 - 0.022 * u ** 3 - 0.04 * (1 - u) ** 5);
      const edge = round ? -0.012 : -0.014 - 0.03 * (1 - u) ** 5;
      return [knot(-1, edge, 0.88), knot(-0.12, lies, 1.02), knot(1, edge, 0.92), ...(round ? [knot(0, edge - 0.5 * high * SWELLS(u), 0.72)] : [])];
    }), { round, ...(round ? { closed: "last" as const } : {}) });
  };

  // The body of it, closed behind where it hangs clear.
  const [across, down] = [29, 12];
  const rows = Array.from({ length: down + 1 }, (_, r): Knot[] => {
    const u = r / down;
    const front = Array.from({ length: across }, (_, i): Knot & { s: number; v: number } => {
      const s = (i / (across - 1)) * 2 - 1;
      // Its own end is uneven, and rounded in under the longest locks.
      const v = u * (0.93 + 0.05 * Math.sin(s * 8 + p2) + 0.03 * Math.sin(s * 19 + p1));
      const lies = strands(s, v);
      // Below the jaw it is narrower than what lies on it, which hides its edges.
      const p = at(s * mix(0.95, 0.88, smooth(JAW, JAW + 0.25, v)), v, r === 0 ? -0.03 : -0.028 * smooth(0.25, 0, v) + 0.042 * (lies - 0.45) * smooth(0, 0.3, v) - 0.05 * smooth(0.88, 1, u) - smooth(0.72, 1, Math.abs(s)) * mix(0.1, 0.03, smooth(JAW, JAW + 0.3, v)));
      const light = mix(0.82, 1.02, lies) * shaded(s, v);
      return { s, v, at: p, follows: follows(p), tone: light, grain: grainAt(s, v) };
    });
    const back = front.slice(2, -2).filter((_, i) => i % 3 === 0).reverse().map(({ s, v, at: p }): Knot => {
      const q = new Vector3(p.x * mix(0.93, 0.84, smooth(JAW, 1, v)), p.y + 0.02 * head * smooth(JAW, 1, v), p.z - (v < JAW ? 0.12 : deep(s, v) * mix(1, 0.55, u)) * head);
      return { at: q, follows: follows(q), tone: 0.68, grain: grainAt(s, v) };
    });
    return [...front, ...back];
  });
  weave.sheet(of, rows, { round: true, closed: "last" });

  /** Places across it from side to side, not quite even. */
  const spread = (count: number, wide: number, each: (s: number) => void) => {
    for (let i = 0; i < count; i++) each(((i + 0.5 + any(-0.3, 0.3)) / count) * 2 * wide - wide);
  };
  /** The surface a lock has by where it is: his sideburns stay dark longest. */
  const aged = (s: number): { surface: SurfaceId } => ({ surface: next() < smooth(0.38, 0.7, Math.abs(s)) ? dark : of });
  // Its end: soft locks of unlike length side by side, and thinner ones that stray from between them.
  spread(14, 0.84, (s) => {
    const [from, to, wide, curls] = [any(0.5, 0.62), any(0.93, 1.08), any(0.055, 0.085), any(-0.09, 0.09)];
    // The locks of a tuft lean together, each a little longer or shorter than the next.
    const tuft = tufts?.reduce((a, b) => (Math.abs(b[0] - s) < Math.abs(a[0] - s) ? b : a));
    const own = tuft ? { to: tuft[1] + (to - 1) * 0.9, wide: wide * 1.8 - 0.063, curls: (tuft[0] - s) * 0.65 + curls * 0.5 } : { to, wide, curls };
    along(s, from, own.to, own.wide, 0.03, { round: true, steps: 6, curls: own.curls, ...aged(s) });
  });
  spread(9, 0.78, (s) => along(s, 0.7, any(0.98, 1.13), any(0.026, 0.042), 0.022, { round: true, steps: 4, curls: any(-0.16, 0.16), ...aged(s) }));
  // Shorter ones over them, higher and higher up.
  spread(12, 0.88, (s) => along(s, any(0.26, 0.42), any(0.74, 0.98), any(0.045, 0.075), 0.026, { curls: any(-0.06, 0.06), ...aged(s) }));
  spread(12, 0.9, (s) => along(s, any(0.1, 0.22), any(0.5, 0.76), any(0.035, 0.06), 0.024, { curls: any(-0.06, 0.06), ...aged(s) }));
  // Its upper edge: thin short locks that start here and there on the bare cheek, as far as the hair of the head.
  for (const side of [1, -1]) for (let i = 0; i < 10; i++) {
    const q = mix(0.18, 0.66, (i + any(0.1, 0.9)) / 10);
    along(side * q, any(-0.05, 0.05), any(0.24, 0.4), any(0.02, 0.034), 0.014, { curls: -side * any(0, 0.06), steps: 4, ...aged(side * q) });
  }

  // The moustache, parted under the nose: over the lip, out past the corners of the mouth, and down into the beard.
  for (const side of [1, -1]) {
    // Round the head, up and out from the face, then how high and how thick it is there.
    const path = [
      [0.012, -0.192, 0.012, 0.034, 0.03],
      [0.09, -0.203, 0.022, 0.05, 0.046],
      [0.22, -0.222, 0.032, 0.056, 0.054],
      [0.37, -0.255, full * 0.34, 0.056, 0.058],
      [0.49, -0.3, full * 0.6, 0.044, 0.048],
      [0.56, -0.345 - whiskers * 0.4, full * 0.84, 0.028, 0.032],
      [0.6, -0.345 - whiskers * 1.15, full * 0.9, 0.005, 0.006],
    ] as const;
    const n = 12;
    const spot = (a: number, y: number, out: number) => headPlace(frame, onHead(y, side * a, out));
    const middle = path.map(([a, y, out]) => spot(a, y, out));
    const whisker = path.map(([a, y, out, tall, thick], r): Knot[] => {
      const u = r / (path.length - 1);
      const way = middle[Math.min(path.length - 1, r + 1)]!.clone().sub(middle[Math.max(0, r - 1)]!).normalize();
      const face = spot(a, y, out + 0.05).sub(middle[r]!).normalize();
      const up = face.clone().cross(way).normalize();
      return Array.from({ length: n }, (_, i): Knot => {
        const b = (i / n) * Math.PI * 2;
        const furrow = Math.abs(Math.sin(b * 3 + u * 2.6 + p1));
        const k = (0.84 + 0.24 * furrow) * head;
        const q = middle[r]!.clone().addScaledVector(face, Math.cos(b) * thick * k).addScaledVector(up, Math.sin(b) * tall * k);
        return { at: q, follows: follows(q), tone: mix(0.82, 1.04, furrow) * mix(0.88, 1.02, u), grain: [b * 0.08 + side * 0.31, u * 0.14, 0.4] };
      });
    });
    weave.sheet(of, whisker, { round: true, closed: "both" });
    for (const [low, tone] of [[-0.012, 1.05], [0.016, 0.92]] as const) {
      const line = path.slice(1).map(([a, y, out, , thick], i) => spot(a + 0.02 * i * Math.sign(low), y - low * (1 + i * 0.5) - (i > 4 ? any(0, 0.05) : 0), out + thick * 0.75));
      const faces = path.slice(1).map(([a, y, out]) => spot(a, y, out + 0.05).sub(spot(a, y, out)).normalize());
      strand(tone > 1 ? of : dark, { line, faces, wide: 0.026 * head, high: 0.02 * head, tone });
    }
  }
}

/** A mouth, no more than a shadow under the moustache and the edge of the lower lip. */
export function mouth(t: Tailor, { of = "skin" }: { of?: SurfaceId } = {}): void {
  const row = (y: number, out: number, tone: number) => [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((a): Knot => ({ at: headPlace(t.frame, onHead(y, a, mix(out, -0.006, (a / 0.3) ** 2))), follows: HEAD_BONE, tone }));
  t.weave.sheet(of, [row(-0.245, 0.004, 0.5), row(-0.262, 0.006, 0.38), row(-0.272, 0.016, 0.72), row(-0.292, 0.018, 0.86), row(-0.318, 0.002, 0.8)]);
}

/** Without joints of its own it goes over from the head to the chest by its height. */
function fromHeadToChest(frame: Frame, p: Vector3): Shares {
  const y = (p.y - frame.at("Head").y) / frame.head - 0.435;
  const hangs = smooth(-0.6, -1.1, y);
  return [[boneNumber("Head"), 1 - hangs], [boneNumber("spine_03"), hangs]];
}

/** How many joints a beard hangs by, from under the chin to its end. */
const JOINTS = 4;
/** How much of each stretch hangs straight down, and how much is held as it grows. */
const WEIGHT = [0.55, 0.85, 0.95, 1] as const;
/** How far each joint keeps the turn of the head, against the way the line goes there: hair is stiff enough not to kink where it meets the chest. */
const STIFF = 0.9;

/** What a beard hangs by, and what of it follows which. */
export interface Drop {
  follows: (at: Vector3) => Shares;
  joints: () => Matrix4[];
  /** What takes a point of the beard to the space of each joint. */
  inverses: Matrix4[];
  lay: (rig: Rig, joints: readonly Matrix4[]) => void;
}

/** The joints a beard hangs by, numbered from `first`: a line from under the chin that falls by its weight, as long in any pose, and never into the chest. */
export function dropFor(t: Omit<Tailor, "hang">, { long, ends = ENDS, off = 0.02 }: FullBeard, first: number): Drop {
  const { frame, y } = t;
  const cloth = clothOf(t, off);
  const step = ((long * Math.max(...ends)) * frame.head) / JOINTS;
  const root = headPlace(frame, [0, -0.45, 0.41]);
  /** How far off the chest the middle of its thickness lies there. */
  const thick = Array.from({ length: JOINTS + 1 }, (_, j) => mix(0.05, 0.025, j / JOINTS) * frame.head);
  const [head, chest, waist] = ["Head", "spine_03", "spine_02"].map(boneNumber) as [number, number, number];
  const bends = [y.chest - 0.02, y.armpit + 0.03] as const;

  const turns = Array.from({ length: 3 }, () => new Matrix4()) as [Matrix4, Matrix4, Matrix4];
  const line = Array.from({ length: JOINTS + 1 }, () => new Vector3());
  const lies = new Float32Array(JOINTS + 1);
  const [p, q, held, way, side, ahead, aside, back] = Array.from({ length: 8 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
  const undo = [new Matrix4(), new Matrix4()] as const;

  /** Moves a point out of the chest, as a bone of the back has it, and gives how near it was. */
  const clear = (at: Vector3, off: number, to: Vector3, turn: Matrix4, before: Matrix4): number => {
    to.copy(at).applyMatrix4(before);
    const by = to.z - cloth(to.x, to.y) - off;
    if (by < 0) to.z -= by;
    to.applyMatrix4(turn);
    return by;
  };
  const out = (at: Vector3, off: number): number => {
    // Low down it lies on what follows the middle of the back.
    const high = smooth(bends[0], bends[1], p.copy(at).applyMatrix4(undo[0]).y);
    const a = clear(at, off, p, turns[1], undo[0]);
    const b = high < 1 ? clear(at, off, q, turns[2], undo[1]) : a;
    at.copy(high < 1 ? q.lerp(p, high) : p);
    return mix(b, a, high);
  };
  const hang = (joints: readonly Matrix4[]) => {
    undo[0].copy(turns[1]).invert();
    undo[1].copy(turns[2]).invert();
    line[0]!.copy(root).applyMatrix4(turns[0]);
    held.set(0, -1, 0).transformDirection(turns[0]);
    // On his back it lies on his throat, and weighs on it less than it hangs.
    const light = 1 - 0.6 * smooth(0.3, 1, ahead.set(0, 0, 1).transformDirection(turns[0]).y);
    for (let j = 1; j <= JOINTS; j++) {
      const [from, at] = [line[j - 1]!, line[j]!];
      const w = WEIGHT[j - 1]! * light;
      way.copy(held).multiplyScalar(1 - w);
      way.y -= w;
      at.copy(from).addScaledVector(way.normalize(), step);
      let near = out(at, thick[j]!);
      // Pushed off the chest it slides on along it, until it is as long as it was.
      for (let k = 0; k < 4; k++) {
        way.copy(at).sub(from);
        if (way.lengthSq() < 1e-10) way.copy(held);
        at.copy(from).addScaledVector(way.normalize(), step);
        at.y = Math.max(at.y, 0.03);
        near = Math.min(near, out(at, thick[j]!));
      }
      lies[j] = smooth(0.03, 0, near);
    }
    // It is too thick to follow every hollow: it goes nearly straight from the chin to where its end lies.
    for (let j = 1; j < JOINTS; j++) line[j]!.lerp(way.copy(root).applyMatrix4(turns[0]).lerp(line[JOINTS]!, j / JOINTS), 0.7);
    // Each joint is turned as the line goes there, and from side to side with the head, or with the chest where it lies on it.
    ahead.set(1, 0, 0).transformDirection(turns[0]);
    aside.set(1, 0, 0).transformDirection(turns[1]);
    for (let j = 1; j <= JOINTS; j++) {
      way.copy(line[j - 1]!).sub(line[Math.min(JOINTS, j + 1)]!).normalize().addScaledVector(held, -STIFF).normalize();
      side.copy(ahead).lerp(aside, (lies[j]! * j) / JOINTS);
      side.addScaledVector(way, -side.dot(way)).normalize();
      back.crossVectors(side, way);
      joints[j - 1]!.makeBasis(side, way, back).setPosition(line[j]!);
    }
  };
  const joints = () => Array.from({ length: JOINTS }, () => new Matrix4());
  const rest = joints();
  hang(rest);
  const heights = line.map((at) => at.y);

  return {
    joints,
    inverses: rest.map((m) => m.clone().invert()),
    follows: (at) => {
      // The jaw goes with the head, and below it each part with the joints above and below it.
      if (at.y >= heights[0]!) return HEAD_BONE;
      let j = 0;
      while (j < JOINTS - 1 && heights[j + 1]! > at.y) j++;
      const u = Math.min(1, (heights[j]! - at.y) / (heights[j]! - heights[j + 1]!));
      const upper: Shares = j === 0 ? HEAD_BONE : [[first + j - 1, 1]];
      return blend([[upper, 1 - u], [[[first + j, 1]], u]]);
    },
    lay: (rig, joints) => {
      [head, chest, waist].forEach((bone, i) => turns[i]!.multiplyMatrices(rig.bones.get(NAMES[i]!)!.matrixWorld, frame.inverses[bone]!));
      hang(joints);
    },
  };
}
const NAMES = ["Head", "spine_03", "spine_02"] as const;
