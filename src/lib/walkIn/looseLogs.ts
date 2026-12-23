// Log walls laid with gaps, as a hay barn's: thin logs with no moss between them, so that air and
// light come through. ../buildings.ts lays out the courses, corners, openings and gables. Its
// `LogStyle` makes the gap when its `rise` is more than its `diameter`. This draws each log with a
// body of its own, so that no gap is as wide as the next or even along its length, and never closes.
// Pure, so it can be tested.

import { BufferGeometry, Float32BufferAttribute } from "three";
import { wallLogs, type Log, type LogStyle, type Point, type Roof, type Wall } from "../buildings";
import { hash3 } from "../random";

/** Thin logs with a gap over each. `diameter` is a log's height, and `rise` less that is about how wide a gap is. */
export interface LooseLogs extends LogStyle {
  /** How thick a log is through the wall, if it is hewn flatter there. The flatter, the more is seen through the gaps from above. */
  through?: number;
}

export interface LooseOptions {
  /** The side of the wall its room is on: its logs are browner there, and grey outside. */
  inward: 1 | -1;
  /** The roof its gable is cut to. */
  roof?: Roof;
  /** Only the logs this lets through, by their course from 0 at the bottom. */
  only?: (course: number) => boolean;
  /** About how long each piece of a log is, in metres. The shorter, the more it bends and costs. */
  piece?: number;
  /** How many sides a log has. */
  sides?: number;
}

/** The course a log of a wall belongs to, from 0 at the bottom. */
export const courseOf = (wall: Wall, style: LogStyle, l: Log): number => Math.round((l.y - style.diameter / 2 - wall.base) / style.rise - wall.offset);

/**
 * A log's middle and half its height at a place along it: thicker at its root, which lies by turns at
 * one end and the other, and a little crooked. It strays from its course by three eighths of the
 * gap at most, over and under, so two neighbours always leave a quarter of it open.
 */
export function logAt(wall: Wall, style: LooseLogs, l: Log, along: number): { y: number; r: number } {
  const k = courseOf(wall, style, l);
  const play = (3 / 8) * Math.max(0, style.rise - style.diameter);
  const [a, b, c] = [1, 2, 3].map((n) => hash3(l.at + n * 3.7, k * 1.9 + n, wall.axis === "x" ? 1 : 2)) as [number, number, number];
  const mid = (wall.from + wall.to) / 2;
  const root = (k % 2 ? 1 : -1) * Math.max(-1, Math.min(1, (along - mid) / Math.max(0.1, (wall.to - wall.from) / 2)));
  // Two thirds of the play bends it, one third makes it thicker or thinner.
  const bend = 0.66 * play * (0.6 * Math.sin(along * (0.9 + a) + b * 6.3) + 0.4 * Math.sin(along * (2.1 + c) + a * 6.3));
  return { y: l.y + bend, r: style.diameter / 2 + 0.34 * play * (0.7 * root + 0.3 * Math.sin(along * 3.1 + c * 6.3)) };
}

/** A wall's logs, grey outside and browner inside, their cut ends paler. Draw it in `logsX` or `logsZ`, by its axis. */
export function looseLogs(wall: Wall, style: LooseLogs, o: LooseOptions): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const sides = o.sides ?? 9;
  const alongX = wall.axis === "x";
  const flat = (style.through ?? style.diameter) / style.diameter;
  type Spot = { p: Point; n: Point; c: Point };
  const put = (list: readonly Spot[]) => {
    for (const q of list) {
      pos.push(...q.p);
      nor.push(...q.n);
      col.push(...q.c);
    }
  };
  for (const l of wallLogs(wall, style, o.roof)) {
    const k = courseOf(wall, style, l);
    if (o.only && !o.only(k)) continue;
    const n = Math.max(1, Math.round((l.to - l.from) / (o.piece ?? 0.7)));
    const tone = 0.84 + 0.32 * hash3(l.y, l.at, 5);
    const ring = (i: number): Spot[] => {
      const s = l.from + ((l.to - l.from) * i) / n;
      const { y, r } = logAt(wall, style, l, s);
      return Array.from({ length: sides }, (_, j) => {
        const turn = ((j + 0.5 * (k % 2)) / sides) * 2 * Math.PI;
        const [c, h] = [Math.cos(turn), Math.sin(turn)];
        const out = l.at + r * flat * c;
        // An ellipse's normal leans to its flatter side.
        const long = Math.hypot(c / flat, h);
        const [nc, nh] = [c / flat / long, h / long];
        const inside = Math.min(1, Math.max(0, c * o.inward * 1.6 + 0.2));
        const t = tone * (0.92 + 0.16 * hash3(Math.round(s * 5), j, l.y));
        return { p: alongX ? [s, y + r * h, out] : [out, y + r * h, s], n: alongX ? [0, nh, nc] : [nc, nh, 0], c: [t * (0.9 + 0.22 * inside), t * (0.91 + 0.1 * inside), t * (0.96 - 0.09 * inside)] };
      });
    };
    const cap = (rim: readonly Spot[], s: number, way: 1 | -1) => {
      const face: Point = alongX ? [way, 0, 0] : [0, 0, way];
      const light = 1.05 + 0.3 * hash3(l.y, s, 2);
      const edge: Point = [light, light * 0.95, light * 0.86];
      const mid: Spot = { p: alongX ? [s, logAt(wall, style, l, s).y, l.at] : [l.at, logAt(wall, style, l, s).y, s], n: face, c: [light * 0.7, light * 0.66, light * 0.6] };
      rim.forEach((q, j) => {
        const [u, w] = [q, rim[(j + 1) % sides]!].map((x): Spot => ({ p: x.p, n: face, c: edge })) as [Spot, Spot];
        put((way > 0) === alongX ? [mid, w, u] : [mid, u, w]);
      });
    };
    let a = ring(0);
    cap(a, l.from, -1);
    for (let i = 1; i <= n; i++) {
      const b = ring(i);
      for (let j = 0; j < sides; j++) {
        const m = (j + 1) % sides;
        put(alongX ? [a[j]!, b[j]!, b[m]!, a[j]!, b[m]!, a[m]!] : [a[j]!, b[m]!, b[j]!, a[j]!, a[m]!, b[m]!]);
      }
      a = b;
    }
    cap(a, l.to, 1);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  return g;
}

/** How wide the gap over a log is at a place along the wall, or null where no log lies over it there. */
export function gapOver(wall: Wall, style: LooseLogs, course: number, along: number, roof?: Roof): number | null {
  const logs = wallLogs(wall, style, roof).filter((l) => along >= l.from && along <= l.to);
  const [low, high] = [course, course + 1].map((k) => logs.find((l) => courseOf(wall, style, l) === k));
  if (!low || !high) return null;
  const [a, b] = [logAt(wall, style, low, along), logAt(wall, style, high, along)];
  return b.y - b.r - (a.y + a.r);
}
