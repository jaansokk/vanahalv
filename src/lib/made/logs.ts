// What log buildings share: a log, a wall of them with notched corners and openings, a frame and a
// plank door for an opening, and two roofs, of boards and of thatch. Pieces of pure geometry, like
// the kit's, which a building in ./things puts where it wants them.
//
// A wall runs along x or z, between the middles of its corners. Two walls that cross lie half a log
// apart in height, so their logs lie over each other in turn at the corner, with the ends sticking
// out: give the one `courses(...)` and the other `between(...)` of the same.
//
// A roof's slope is built flat, with y 0 along the ridge, the eaves at -y and the weather on +z.
// `pitched` leans it, for the side that falls towards +z or, with `back`, towards -z.
//
// Colour runs through a wall: its logs share one grain, so a stain goes over from log to log, and
// their tones differ only a little.

import { BufferAttribute, BufferGeometry } from "three";
import { hash3, mulberry32 } from "../random";
import { bent, hewn, merged, own, put, rod, smooth, type Drawn, type V2, type V3 } from "./kit";
import type { SurfaceId } from "./surfaces";

/** Makes a piece darker or lighter from place to place, on top of its grain. */
export function toned(g: BufferGeometry, tone: number | ((x: number, y: number, z: number) => number)): BufferGeometry {
  const at = g.getAttribute("position");
  const grain = g.getAttribute("grain") as BufferAttribute;
  for (let i = 0; i < at.count; i++) grain.setW(i, grain.getW(i) * (typeof tone === "number" ? tone : tone(at.getX(i), at.getY(i), at.getZ(i))));
  return g;
}

/** Turns and moves pieces together, and gives them a part. */
export function moved(drawn: readonly Drawn[], at: V3, turn: V3 = [0, 0, 0], part?: string): Drawn[] {
  return drawn.map((d) => ({ ...d, geometry: put(d.geometry, at, turn), ...(part ? { part } : {}) }));
}

// ---- Logs.

/** A log's shape: how long it is, half its height and half its depth, how many sides it is drawn with, and what makes it unlike the next. */
export interface LogShape {
  long: number;
  up: number;
  deep?: number;
  /** How much thinner it is at its far end, as a share. */
  taper?: number;
  /** How far it wanders from straight, in metres. */
  bow?: number;
  sides?: number;
  seed: number;
  /** Where its grain is taken from, across, along and through it: the same for a wall's logs, plus where each lies. */
  grain?: V3;
  /** How light it is, against its surface. */
  tone?: number;
  /** Burnt: how far apart cracks run across it, about, in metres. No crack goes all the way round. */
  char?: number;
}

const ease = (a: number, b: number, n: number) => {
  const t = Math.min(1, Math.max(0, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Where a log is drawn along its length: how deep it is cracked there, how light it is, and which crack it belongs to. */
interface Station {
  x: number;
  dip: number;
  light: number;
  crack: number;
}

/** The stations of a burnt log: three at every crack, its two edges and its bottom, no two pieces between them equally long. */
function burnt(long: number, each: number, seed: number): Station[] {
  const out: Station[] = [{ x: 0, dip: 0, light: 0.8, crack: -1 }];
  let x = each * (0.3 + 0.6 * hash3(seed, 1, 21));
  for (let n = 0; x < long - 0.06; n++) {
    const [before, after] = [hash3(seed, n, 22), hash3(seed, n + 1, 22)].map((h) => 0.88 + 0.3 * h) as [number, number];
    const deep = 0.5 + 0.5 * hash3(seed, n, 24);
    out.push({ x: x - 0.013, dip: 0, light: before, crack: n }, { x, dip: 0.17 * deep, light: 0.2, crack: n }, { x: x + 0.013, dip: 0, light: after, crack: n });
    x += each * (0.35 + 1.5 * hash3(seed, n, 23) ** 1.6);
  }
  out.push({ x: long, dip: 0, light: 0.8, crack: -1 });
  return out;
}

/**
 * A log along x, from 0, its middle on the x axis: the round of it, and its two sawn ends. It is a
 * little flat above and below, darker towards the groove it shares with the next, and no two are
 * equally straight.
 */
export function log({ long, up, deep = up, taper = 0, bow = 0.01, sides = 12, seed, grain, tone = 1, char = 0 }: LogShape): { round: BufferGeometry; ends: BufferGeometry } {
  const plain = Math.max(2, Math.round(long / 0.62));
  const stations: readonly Station[] = char > 0 ? burnt(long, char, seed) : Array.from({ length: plain + 1 }, (_, k) => ({ x: (long * k) / plain, dip: 0, light: 1, crack: -1 }));
  const steps = stations.length - 1;
  const from: V3 = grain ?? [hash3(seed, 1, 1) * 40, hash3(seed, 2, 1) * 40, hash3(seed, 3, 1) * 40];
  /** How far a crack opens where it meets each side of the log: not at all on some. */
  const opens = (k: number, j: number) => (stations[k]!.crack < 0 ? 0 : ease(0.3, 0.62, smooth(j * 0.55 + 3 * hash3(seed, stations[k]!.crack, 25), seed, stations[k]!.crack * 3.3)));
  const at = (k: number, j: number, inset = 0): V3 => {
    const { x: middle, dip, crack } = stations[k]!;
    // A crack doesn't go straight round, nor equally deep.
    const x = crack < 0 ? middle : middle + 0.05 * (hash3(seed, crack, j % sides) - 0.5);
    const a = (j / sides) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const wide = (1 - (taper * x) / long) * (1 - dip * opens(k, j % sides)) * (1 + 0.11 * (smooth(x * 1.1 + seed * 3.7, j % sides, seed) - 0.5)) * (1 - inset);
    const round = (Math.abs(c) ** 2.5 + Math.abs(s) ** 2.5) ** (-1 / 2.5);
    const sway = (n: number) => 2 * bow * (smooth(x * 0.6 + seed * 5.3, n, seed * 1.9) - 0.5);
    return [x, s * round * up * wide + sway(1) * 0.5, c * round * deep * wide + sway(7)];
  };
  const points: number[] = [];
  const grains: number[] = [];
  const faces: number[] = [];
  const add = ([x, y, z]: V3, t: number) => {
    points.push(x, y, z);
    grains.push(from[0] + y, from[1] + x, from[2] + z, t);
  };
  for (let k = 0; k <= steps; k++) for (let j = 0; j <= sides; j++) {
    const s = Math.abs(Math.sin((j / sides) * Math.PI * 2));
    const light = stations[k]!.dip > 0 ? 1.03 + (stations[k]!.light - 1.03) * opens(k, j % sides) : stations[k]!.light;
    add(at(k, j % sides), tone * light * (1.03 - 0.46 * s ** 3));
    if (k === steps || j === sides) continue;
    const [a, b] = [k * (sides + 1) + j, (k + 1) * (sides + 1) + j];
    faces.push(a, b, a + 1, a + 1, b, b + 1);
  }
  // Checks where it has dried and split: long, thin and dark, along the grain, on the sides that show.
  for (let i = 0; i < Math.round(long / 1.6); i++) {
    const j = [0, 1, sides - 1, sides / 2, sides / 2 - 1, sides / 2 + 1][Math.floor(hash3(seed, i, 11) * 6)]!;
    const reach = Math.min(long * 0.6, 0.5 + 1.1 * hash3(seed, i, 12));
    const start = 0.1 + (long - reach - 0.2) * hash3(seed, i, 13);
    const a = (Math.round(j) / sides) * Math.PI * 2;
    // Bends lie where the log's own do, so that it stays on the wood.
    const xs = [start, ...stations.slice(1, -1).map((st) => st.x).filter((x) => x > start + 0.05 && x < start + reach - 0.05), start + reach];
    const base = points.length / 3;
    xs.forEach((x, n) => {
      const k = Math.max(0, Math.min(steps - 1, stations.findIndex((st) => st.x > x + 1e-6) - 1));
      const t = (x - stations[k]!.x) / (stations[k + 1]!.x - stations[k]!.x);
      const [p, q] = [at(k, Math.round(j)), at(k + 1, Math.round(j))];
      const wide = n === 0 || n === xs.length - 1 ? 0.001 : 0.008;
      for (const side of [-1, 1]) add([x, p[1] + (q[1] - p[1]) * t + Math.sin(a) * 0.003 + side * Math.cos(a) * wide, p[2] + (q[2] - p[2]) * t + Math.cos(a) * 0.003 - side * Math.sin(a) * wide], tone * 0.36);
      if (n > 0) {
        const m = base + n * 2;
        faces.push(m - 2, m, m - 1, m - 1, m, m + 1);
      }
    });
  }
  const shape = () => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
    g.setAttribute("grain", new BufferAttribute(new Float32Array(grains), 4));
    g.setIndex([...faces]);
    return own(g);
  };
  const round = shape();
  points.length = grains.length = faces.length = 0;
  // Each end: a worn rim, and a check or two that the sun has opened from it to the middle.
  for (const [k, out] of [[0, -1], [steps, 1]] as const) {
    const base = points.length / 3;
    const crack = Math.floor(hash3(seed, k, 5) * sides);
    for (const [inset, by, t] of [[0, 0, 0.72], [0.12, 0.014, 1]] as const) {
      for (let j = 0; j < sides; j++) {
        const [x, y, z] = at(k, j, inset);
        add([x + out * by, y, z], t * (j === crack || j === (crack + 5) % sides ? 0.62 : 1));
      }
    }
    const [mx, my, mz] = at(k, 0, 1);
    add([mx + out * 0.018, my, mz], 0.75);
    const quad = (a: number, b: number, c: number) => (out > 0 ? faces.push(base + a, base + b, base + c) : faces.push(base + a, base + c, base + b));
    for (let j = 0; j < sides; j++) {
      const n = (j + 1) % sides;
      quad(j, sides + j, n);
      quad(n, sides + j, sides + n);
      quad(sides + j, 2 * sides, sides + n);
    }
  }
  return { round, ends: shape() };
}

/** A log between two points, for a beam or a post, thinner at `to` by `taper`. */
export function beam(from: V3, to: V3, r: number, { seed, taper = 0, sides = 10, tone = 1, char = 0, surface = "logOld" as SurfaceId }: { seed: number; taper?: number; sides?: number; tone?: number; char?: number; surface?: SurfaceId }): Drawn[] {
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]] as const;
  const long = Math.hypot(...d);
  const { round, ends } = log({ long, up: r, taper, sides, seed, tone, char, bow: 0.012 });
  const turn: V3 = [0, -Math.atan2(d[2], d[0]), Math.asin(d[1] / long)];
  // About z first, then about the upright.
  const lay = (g: BufferGeometry) => put(put(g, [0, 0, 0], [0, 0, turn[2]]), from, [0, turn[1], 0]);
  return [{ surface, geometry: lay(round) }, { surface: "logEnd", geometry: lay(ends) }];
}

// ---- Walls.

/** The heights where one log meets the next, from `low` to `high`, each log about `each` high. A wall's logs are between them. */
export function courses(low: number, high: number, each: number, seed: number): number[] {
  const n = Math.max(1, Math.round((high - low) / each));
  return Array.from({ length: n + 1 }, (_, i) => low + ((high - low) * (i + (i > 0 && i < n ? (hash3(seed, i, 2) - 0.5) * 0.24 : 0))) / n);
}

/** The same for the walls that cross those: half a log higher, with a split log at the foot and one at the top. */
export function between(lines: readonly number[]): number[] {
  return [lines[0]!, ...lines.slice(1).map((y, i) => (y + lines[i]!) / 2), lines[lines.length - 1]!];
}

/** A hole in a wall, along it and up. The logs it meets are cut at its sides: make it 0.05 wider on each than the frame's opening, so that the frame takes their ends in. */
export interface Hole {
  from: number;
  to: number;
  low: number;
  high: number;
}

export interface LogWall {
  /** Which way it runs, and where on the other axis it stands. */
  runs: "x" | "z";
  at: number;
  /** The middles of its two corners, or wherever it ends. */
  from: number;
  to: number;
  lines: readonly number[];
  /** Half its thickness. */
  deep?: number;
  /** How far its logs stick out beyond `from` and `to`. */
  past?: V2;
  holes?: readonly Hole[];
  /** Which part a log at a height belongs to, by its middle, so that a wall can be hidden above a stub. */
  part?: (y: number) => string | undefined;
  /** Its ends at a height, for a gable: `from` and `to` are its corners by default. */
  ends?: (y: number) => V2;
  surface?: SurfaceId;
  /** How light it is, before its foot is darkened. */
  tone?: number;
  /** The height of the ground, or the floor, it is dark over: its own foot by default. */
  foot?: number;
  /** Burnt, as a log is, and how many sides its logs are drawn with. */
  char?: number;
  sides?: number;
  seed: number;
}

/** How dark a wall is at a height over its foot: damp below, and evenly weathered above. */
const weather = (over: number) => 0.8 + 0.2 * Math.min(1, Math.max(0, over / 0.9));

/** A wall of logs. */
export function logWall(w: LogWall): Drawn[] {
  const { runs, at, from, to, lines, deep = 0.13, past = [0, 0], holes = [], part, ends, surface = "logOld", tone = 1, foot = lines[0]!, char = 0, sides = 12, seed } = w;
  const kept = new Map<string | undefined, { rounds: BufferGeometry[]; ends: BufferGeometry[] }>();
  for (let i = 0; i + 1 < lines.length; i++) {
    const [low, high] = [lines[i]!, lines[i + 1]!];
    const y = (low + high) / 2;
    const [a, b] = ends ? ends(y) : [from, to];
    const stick = (k: number) => past[k as 0 | 1] + (past[k as 0 | 1] > 0.05 ? (hash3(seed, i, k + 3) - 0.5) * 0.09 : 0);
    let spans: V2[] = [[a - stick(0), b + stick(1)]];
    for (const h of holes) {
      if (high < h.low + 0.03 || low > h.high - 0.03) continue;
      spans = spans.flatMap(([s, e]): V2[] => (h.to <= s || h.from >= e ? [[s, e]] : ([[s, h.from], [h.to, e]] as V2[]).filter(([p, q]) => q - p > 0.04)));
    }
    const into = part?.(y);
    const bin = kept.get(into) ?? { rounds: [], ends: [] };
    kept.set(into, bin);
    const light = tone * weather(y - foot) * (0.955 + 0.09 * hash3(seed, i, 9));
    // Butts and tops lie in turn, as they are laid to keep a wall level.
    const turn = i % 2 === 1;
    for (const [s, e] of spans) {
      const long = e - s;
      const made = log({ long, up: ((high - low) / 2) * 1.1, deep: deep * (0.95 + 0.1 * hash3(seed, i, 6)), taper: Math.min(0.09, long * 0.012), seed: seed * 7.7 + i, bow: 0.014, tone: light, char, sides, grain: [seed * 3.1 + y, seed * 5.7 + (turn ? -e : s), seed * 2.3] });
      for (const [g, list] of [[made.round, bin.rounds], [made.ends, bin.ends]] as const) {
        // The far end of every second one is turned round, so its grain goes on being the wall's.
        const lay = put(g, [turn ? e : s, 0, 0], [0, turn ? Math.PI : 0, 0]);
        list.push(runs === "x" ? put(lay, [0, y, at]) : put(lay, [at, y, 0], [0, -Math.PI / 2, 0]));
      }
    }
  }
  return [...kept].flatMap(([into, bin]): Drawn[] => {
    const more = into ? { part: into } : {};
    return [{ surface, geometry: merged(bin.rounds), ...more }, { surface: "logEnd", geometry: merged(bin.ends), ...more }];
  });
}

/** The frame of a door or a window, its opening's middle at x 0 and its foot at y 0, facing z: thick planks that take in the logs' cut ends. `sill` is a window's lower plank, or how high a door's is. */
export function frame({ wide, high, deep = 0.32, plank = 0.13, lintel = 0.2, sill = 0, seed, surface = "plankOld" }: { wide: number; high: number; deep?: number; plank?: number; lintel?: number; sill?: number; seed: number; surface?: SurfaceId }): Drawn[] {
  const post = (side: number) => put(hewn(plank, high + 0.02, deep, 0.014, 0.005), [side * (wide / 2 + plank / 2), high / 2 + 0.01, 0], [0, 0, side * 0.006 * hash3(seed, side, 1)]);
  const parts = [post(-1), post(1), put(hewn(wide + 2 * plank + 0.14, lintel, deep + 0.03, 0.016, 0.006), [0.02 * (hash3(seed, 3, 3) - 0.5), high + lintel / 2, 0])];
  if (sill > 0) parts.push(put(hewn(wide + 0.02, sill, deep + 0.02, 0.012, 0.004), [0, sill / 2, 0]));
  return parts.map((geometry) => ({ surface, geometry }));
}

// ---- Doors.

export interface PlankDoor {
  wide: number;
  high: number;
  thick?: number;
  /** How wide its boards are, about. */
  board?: number;
  /** A brace from corner to corner on its back, for a gate's heavy leaf. */
  brace?: boolean;
  /** How far its pull is from the edge that opens, and how high: none by default. */
  pull?: V2;
  surface?: SurfaceId;
  tone?: number;
  /** How high its two hinges and battens are, in shares of the leaf. */
  rows?: V2;
  seed: number;
}

/**
 * A door's leaf of planks, on two long iron hinges and two battens. It hangs at the origin, by its
 * foot, and reaches to +x, its front facing +z and its battens behind. Mirror it for one that hangs
 * on its other side (`mirrored` in ./kit).
 */
export function plankDoor({ wide, high, thick = 0.042, board = 0.2, brace = false, pull, surface = "plankOld", tone = 1, rows: across = [0.16, 0.82], seed }: PlankDoor): Drawn[] {
  const random = mulberry32(seed * 977 + 5);
  const out: Drawn[] = [];
  const n = Math.max(2, Math.round(wide / board));
  const cuts = Array.from({ length: n + 1 }, (_, i) => (wide * (i + (i > 0 && i < n ? (random() - 0.5) * 0.4 : 0))) / n);
  for (let i = 0; i < n; i++) {
    const w = cuts[i + 1]! - cuts[i]! + 0.004;
    const h = high - random() * 0.03;
    const foot = random() * 0.018;
    const g = put(hewn(w, h - foot, thick, 0.007, 0.0025), [(cuts[i]! + cuts[i + 1]!) / 2, foot + (h - foot) / 2, (i % 2 ? 0.003 : -0.003) + (random() - 0.5) * 0.006]);
    out.push({ surface, geometry: toned(g, (_x, y) => tone * (0.78 + 0.22 * Math.min(1, y / 0.5))) });
  }
  const rows = across.map((k) => high * k);
  for (const y of rows) out.push({ surface, geometry: toned(put(hewn(wide - 0.08, 0.13, 0.035, 0.009, 0.003), [wide / 2, y, -thick / 2 - 0.016], [0, 0, (random() - 0.5) * 0.02]), tone * 0.95) });
  if (brace) {
    const [dx, dy] = [wide - 0.22, rows[1]! - rows[0]! - 0.14];
    out.push({ surface, geometry: toned(put(hewn(0.12, Math.hypot(dx, dy), 0.032, 0.009, 0.003), [wide / 2, (rows[0]! + rows[1]!) / 2, -thick / 2 - 0.015], [0, 0, -Math.atan2(dx, dy)]), tone * 0.95) });
  }
  // The hinges, beaten out thin towards their ends, and the pins they turn on.
  for (const y of rows) {
    const reach = wide * 0.62;
    const strap = put(hewn(reach, 0.055, 0.014, 0.004, 0.0015), [reach / 2, y, thick / 2 + 0.009]);
    const at = strap.getAttribute("position");
    for (let i = 0; i < at.count; i++) at.setY(i, y + (at.getY(i) - y) * (1.15 - 0.6 * Math.max(0, at.getX(i) / reach)));
    out.push({ surface: "iron", geometry: strap }, { surface: "iron", geometry: rod([-0.012, y - 0.06, thick / 2 + 0.012], [-0.012, y + 0.075, thick / 2 + 0.012], 0.02, 0.02, 8) });
    for (const k of [0.12, 0.5, 0.88]) out.push({ surface: "iron", geometry: rod([reach * k, y, thick / 2 + 0.012], [reach * k, y, thick / 2 + 0.026], 0.015, 0.009, 6) });
  }
  if (pull) {
    const [x, y] = [wide - pull[0], pull[1]];
    const z = thick / 2;
    out.push({ surface: "woodDark", geometry: bent([[x, y - 0.12, z - 0.01], [x, y - 0.1, z + 0.05], [x + 0.004, y, z + 0.065], [x, y + 0.1, z + 0.05], [x, y + 0.12, z - 0.01]], 0.016, 7, 12) });
  }
  return out;
}

// ---- Roofs.

/** Leans a flat slope to `pitch`, in radians, from a ridge along x at height `y`: towards +z or, with `back`, towards -z. */
export function pitched(drawn: readonly Drawn[], pitch: number, y: number, back = false, part?: string): Drawn[] {
  return moved(moved(drawn, [0, 0, 0], [pitch - Math.PI / 2, 0, 0]), [0, y, 0], [0, back ? Math.PI : 0, 0], part);
}

/** What a slope lies on: poles along it, seen under the eaves and at the gables, and rafters under them. */
export function roofPoles({ long, down, seed, each = 0.6, rafter = 1.6, r = 0.045 }: { long: number; down: number; seed: number; each?: number; rafter?: number; r?: number }): Drawn[] {
  const out: BufferGeometry[] = [];
  const n = Math.max(1, Math.round((down - 0.2) / each));
  for (let i = 0; i <= n; i++) {
    const y = -0.1 - ((down - 0.24) * i) / n;
    out.push(rod([-long / 2 + 0.07 + 0.06 * hash3(seed, i, 1), y, -r], [long / 2 - 0.07 - 0.06 * hash3(seed, i, 2), y + 0.02, -r], r, r * 0.85, 7, 0.004));
  }
  const m = Math.max(1, Math.round((long - 0.5) / rafter));
  for (let i = 0; i <= m; i++) {
    const x = -long / 2 + 0.25 + ((long - 0.5) * i) / m;
    out.push(rod([x, -down + 0.05, -2 * r - 0.055], [x + 0.02, 0.03, -2 * r - 0.055], 0.065, 0.055, 7, 0.005));
  }
  return [{ surface: "logOld", geometry: toned(merged(out), 0.75) }];
}

/** A slope of boards that run from the ridge to the eaves in two layers, the upper over the lower one's gaps, no two equally long. It is about 0.07 thick. */
export function boardSlope({ long, down, seed, wide = 0.23, surface = "plankOld", tone = 1 }: { long: number; down: number; seed: number; wide?: number; surface?: SurfaceId; tone?: number }): Drawn[] {
  const random = mulberry32(seed * 311 + 17);
  const out: BufferGeometry[] = [];
  const n = Math.max(2, Math.round(long / wide));
  const each = long / n;
  for (const upper of [false, true]) {
    for (let i = 0; i < (upper ? n + 1 : n); i++) {
      const w = upper ? each * (0.7 + 0.24 * random()) : each * (0.86 + 0.08 * random());
      const middle = upper ? Math.min(long / 2 - w / 2 + 0.03, Math.max(-long / 2 + w / 2 - 0.03, -long / 2 + i * each)) : -long / 2 + (i + 0.5) * each;
      const high = down + (upper ? 0.03 : -0.02) + (random() - 0.35) * 0.13;
      const g = put(hewn(w, high, 0.03, 0.007, 0.0035), [middle + (random() - 0.5) * 0.02, -high / 2 + 0.01, (upper ? 0.05 : 0.016) + random() * 0.006], [upper ? 0.004 : 0, (random() - 0.5) * 0.05, (random() - 0.5) * 0.012]);
      const light = tone * (0.93 + 0.14 * random());
      // Greyer where the rain runs off, and darker under the ridge.
      out.push(toned(g, (_x, y) => light * (0.92 + 0.12 * Math.min(1, -y / down)) * (upper ? 1 : 0.82)));
    }
  }
  return [{ surface, geometry: merged(out) }];
}

/** The two boards along a board roof's ridge, one lapped over the other, in lengths. Its apex is at the origin, over the roof's own thickness. */
export function ridgeBoards({ long, pitch, seed, wide = 0.24, surface = "plankOld" }: { long: number; pitch: number; seed: number; wide?: number; surface?: SurfaceId }): Drawn[] {
  const out: BufferGeometry[] = [];
  const n = Math.max(1, Math.round(long / 3));
  for (const side of [1, -1]) for (let i = 0; i < n; i++) {
    const each = long / n;
    const g = put(hewn(each + 0.05, 0.034, wide, 0.008, 0.004), [0, 0.017, wide / 2 - (side === 1 ? 0.03 : 0)]);
    put(g, [0, 0, 0], [pitch, 0, 0]);
    out.push(put(g, [-long / 2 + (i + 0.5) * each, 0.012 * (i % 2) + 0.012 * hash3(seed, i, side), 0], [0, side === 1 ? 0 : Math.PI, 0.006 * (hash3(seed, i, side + 4) - 0.5)]));
  }
  return [{ surface, geometry: merged(out) }];
}

/**
 * A slope of thatch, `thick` through: straw in courses, each ending in a shaggy step over the one
 * below, the eave cut straight, with its butts showing. Its under side and its gable ends are closed.
 */
export function thatchSlope({ long, down, seed, thick = 0.3, each = 0.42, surface = "thatchOld", tone = 1 }: { long: number; down: number; seed: number; thick?: number; each?: number; surface?: SurfaceId; tone?: number }): Drawn[] {
  const across = Math.round(long / 0.095);
  const n = Math.max(2, Math.round(down / each));
  const step = down / n;
  const points: number[] = [];
  const grains: number[] = [];
  const faces: number[] = [];
  // Straw runs down the slope, so its grain is taken along y.
  const add = (x: number, y: number, z: number, t: number) => {
    points.push(x, y, z);
    grains.push(x + seed, y * 1.0 + seed * 3, z, t * tone);
    return points.length / 3 - 1;
  };
  const strip = (rows: number[][], turned = false) => {
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i + 1 < rows[r]!.length; i++) {
      const [a, b, c, d] = [rows[r]![i]!, rows[r]![i + 1]!, rows[r + 1]![i]!, rows[r + 1]![i + 1]!];
      if (turned) faces.push(a, b, c, b, d, c);
      else faces.push(a, c, b, b, c, d);
    }
  };
  const xs = Array.from({ length: across + 1 }, (_, i) => -long / 2 + (long * i) / across);
  const waves = (x: number, k: number) => smooth(x * 0.8 + seed, k * 1.7, 3.1) - 0.5;
  for (let k = 0; k < n; k++) {
    const eave = k === n - 1;
    const row = (f: (x: number, i: number) => readonly [number, number, number]) => xs.map((x, i) => {
      const end = i === 0 ? -1 : i === across ? 1 : 0;
      const [y, z, t] = f(x, i);
      return add(x + end * 0.05 * (hash3(seed, k, y * 3) - 0.3), y, z, t);
    });
    const strand = (i: number) => 0.8 + 0.24 * hash3(seed, i, k) + 0.18 * hash3(seed, Math.floor(i / 5), k + 0.5);
    const lip = (x: number, i: number) => -(k + 1) * step + (eave ? 0.05 : 0.2) * waves(x, k) + (eave ? 0.035 : 0.09) * (hash3(i, k, seed) - 0.5) - (eave ? 0 : 0.04);
    const swell = (x: number) => thick + 0.07 * waves(x * 1.6 + 9, k + 0.5) + 0.014 * (hash3(x, k, seed) - 0.5);
    strip([
      row((x, i) => [-k * step + (k ? 0.1 : 0.0), swell(x) - 0.085, 0.72 * strand(i)]),
      row((x, i) => [-(k + 0.25) * step, swell(x) - 0.06, 0.92 * strand(i)]),
      row((x, i) => [-(k + 0.7) * step, swell(x) - 0.02, 1.04 * strand(i)]),
      row((x, i) => [lip(x, i), swell(x) - 0.02 - 0.02 * hash3(i, k, 4), 1.12 * strand(i)]),
    ]);
    // The butts of the straw, in the step's own shade.
    strip([
      row((x, i) => [lip(x, i), swell(x) - 0.02 - 0.02 * hash3(i, k, 4), 0.86 * strand(i)]),
      ...(eave ? [row((x, i) => [lip(x, i) + 0.05, thick * 0.5, 0.74 * strand(i)])] : []),
      row((x, i) => [lip(x, i) + (eave ? 0.12 : 0.04), eave ? 0 : swell(x) - 0.11, (eave ? 0.5 : 0.45) * strand(i)]),
    ]);
  }
  // Below, where the straw lies on its poles, and the two ends at the gables.
  strip([xs.map((x) => add(x, 0, 0, 0.5)), xs.map((x) => add(x, -down + 0.1, 0, 0.55))], true);
  for (const end of [-1, 1]) {
    const layers = [0, 0.35, 0.7, 1];
    const cells = Math.round(down / 0.14);
    const rows = layers.map((h) => Array.from({ length: cells + 1 }, (_, i) => {
      const y = -(down - 0.02 - 0.1 * (1 - h)) * (i / cells);
      return add(end * (long / 2 + (h === 1 ? 0 : 0.02 + 0.05 * hash3(i, h * 7, seed + end))), y, h * (thick - 0.055), (0.6 + 0.4 * h) * (0.85 + 0.3 * hash3(i, h, 2)));
    }));
    strip(rows, end < 0);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setAttribute("grain", new BufferAttribute(new Float32Array(grains), 4));
  g.setIndex(faces);
  return [{ surface, geometry: own(g) }];
}

/**
 * The ridge of a thatched roof: straw bent over it, held by a pole along either side and by pairs of
 * poles that cross over the top. Its apex is at the origin, where the two slopes' upper faces meet.
 */
export function thatchRidge({ long, pitch, seed, wide = 0.62, surface = "thatchOld", tone = 1 }: { long: number; pitch: number; seed: number; wide?: number; surface?: SurfaceId; tone?: number }): Drawn[] {
  const across = Math.round(long / 0.095);
  const points: number[] = [];
  const grains: number[] = [];
  const faces: number[] = [];
  const M = 12;
  for (let j = 0; j <= M; j++) for (let i = 0; i <= across; i++) {
    const x = -long / 2 + (long * i) / across;
    const s = (j / M) * 2 - 1;
    const lip = Math.abs(s) === 1 ? 0.05 + 0.1 * hash3(i, s, seed) : 0;
    const d = Math.abs(s) * wide + lip;
    // Round over the top, and lying on the slopes below that.
    const bend = 0.2;
    const fall = d < bend ? (d * d) / (2 * bend) : d - bend / 2;
    const up = 0.075 + 0.05 * (smooth(x * 1.1, seed, 2) - 0.5) - (Math.abs(s) === 1 ? 0.03 : 0);
    points.push(x + (i === 0 ? -0.05 : i === across ? 0.05 : 0) * hash3(j, i, seed), up - fall * Math.sin(pitch) + 0.02, Math.sign(s) * d * (d < bend ? 1 : Math.cos(pitch) + (1 - Math.cos(pitch)) * (bend / d)));
    grains.push(x + seed * 5, s * wide, 0, tone * (0.9 + 0.2 * hash3(seed, i, 8)) * (Math.abs(s) > 0.9 ? 1.1 : 0.98));
    if (j === M || i === across) continue;
    const [a, b] = [j * (across + 1) + i, (j + 1) * (across + 1) + i];
    faces.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const top = points.length / 3;
  // Its under side, so that its ends and its edges have a thickness.
  for (let k = 0; k < top; k++) {
    points.push(points[k * 3]!, points[k * 3 + 1]! - 0.1, points[k * 3 + 2]!);
    grains.push(grains[k * 4]!, grains[k * 4 + 1]!, 1, grains[k * 4 + 3]! * 0.55);
  }
  const w = across + 1;
  for (let i = 0; i < across; i++) {
    faces.push(i, i + 1, top + i, i + 1, top + i + 1, top + i);
    const m = M * w + i;
    faces.push(m, top + m, m + 1, m + 1, top + m, top + m + 1);
  }
  for (let j = 0; j < M; j++) {
    const [a, b] = [j * w, (j + 1) * w];
    faces.push(a, top + a, b, b, top + a, top + b);
    faces.push(a + across, b + across, top + a + across, b + across, top + b + across, top + a + across);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setAttribute("grain", new BufferAttribute(new Float32Array(grains), 4));
  g.setIndex(faces);
  const poles: BufferGeometry[] = [];
  const at = (side: number, d: number, up: number): V2 => [side * (d * Math.cos(pitch) + up * Math.sin(pitch)), up * Math.cos(pitch) - d * Math.sin(pitch)];
  for (const side of [1, -1]) {
    const [z, y] = at(side, wide * 0.72, 0.15);
    poles.push(rod([-long / 2 + 0.1 + 0.2 * hash3(seed, side, 1), y, z], [long / 2 - 0.1 - 0.2 * hash3(seed, side, 2), y + 0.02, z], 0.042, 0.033, 7, 0.008));
  }
  const n = Math.max(2, Math.round(long / 1.25));
  for (let i = 0; i < n; i++) for (const side of [1, -1]) {
    const x = -long / 2 + 0.4 + ((long - 0.8) * i) / (n - 1) + 0.12 * (hash3(seed, i, 6) - 0.5) + side * 0.045;
    const [z0, y0] = at(side, wide * (1.15 + 0.25 * hash3(i, side, seed)), 0.19);
    const [z1, y1] = at(side, -0.3 - 0.14 * hash3(i, side, 3), 0.19);
    poles.push(rod([x, y0, z0], [x + 0.05 * (hash3(i, side, 5) - 0.5), y1, z1], 0.044, 0.034, 7, 0.006));
  }
  return [{ surface, geometry: own(g) }, { surface: "logOld", geometry: merged(poles) }];
}
