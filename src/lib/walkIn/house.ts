// What the log houses are drawn with: boxes and turned things with a tint of their own, tubs, cloth,
// fieldstones, slabs with holes for an oven's front, and an icon that is only hinted at. Shapes only,
// each a geometry in one of the buildings' surfaces. Pure, so a house's drawing can be tested.

import { ExtrudeGeometry, IcosahedronGeometry, LatheGeometry, Path, Shape, Vector2, Vector3, type BufferGeometry } from "three";
import type { Axis, Point } from "../buildings";
import { hash3 } from "../random";
import type { PartBox } from "./building";
import type { Drawing } from "./coverings";
import { box, merged, polygons, rod, tint } from "./shapes";
import type { SurfaceName } from "./surfaces";

export type List = [SurfaceName, BufferGeometry][];

/** Geometries by surface, one drawing for each. */
export function drawings(list: List): Drawing[] {
  const by = new Map<SurfaceName, BufferGeometry[]>();
  for (const [surface, g] of list) by.set(surface, [...(by.get(surface) ?? []), g]);
  return [...by].map(([surface, gs]) => ({ surface, geometry: merged(gs) }));
}

/** A box between two corners in any order, tinted a little by where it lies, about `tone`. */
export function bar(a: Point, b: Point, tone = 1, amount = 0.12): BufferGeometry {
  const min: Point = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])];
  const max: Point = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])];
  return tint(box({ min, max }), tone * (1 + (hash3(min[0] + max[1], min[1] + max[2], min[2] + max[0]) - 0.5) * 2 * amount));
}

/** A box in a wall's own terms: along it, up, and across it from its middle, out of the room being positive with `out`. */
export function inWall(axis: Axis, at: number, out: 1 | -1, along: [number, number], y: [number, number], across: [number, number], tone = 1): BufferGeometry {
  const c: [number, number] = [at + out * across[0], at + out * across[1]];
  return axis === "x" ? bar([along[0], y[0], c[0]], [along[1], y[1], c[1]], tone, 0.05) : bar([c[0], y[0], along[0]], [c[1], y[1], along[1]], tone, 0.05);
}

export const solidBox = (a: Point, b: Point): PartBox => ({
  at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
  size: [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])],
});

/** Something turned on a wheel or coopered: its outline as radii and heights from its foot up. */
export function turned(outline: readonly [number, number][], at: Point, colour: string | number, segments = 10): BufferGeometry {
  const g = new LatheGeometry(outline.map(([r, y]) => new Vector2(r, y)), segments);
  return tint(g.translate(...at), colour);
}

export const bowl = (at: Point, r: number, colour: string) => turned([[0, 0.005], [r * 0.5, 0], [r * 0.95, r * 0.55], [r, r * 0.62], [r * 0.88, r * 0.56], [0, r * 0.14]], at, colour);
export const jug = (at: Point, h: number, colour: string) => turned([[h * 0.26, 0], [h * 0.4, h * 0.35], [h * 0.3, h * 0.72], [h * 0.24, h * 0.84], [h * 0.29, h], [h * 0.22, h * 0.98], [h * 0.18, h * 0.7]], at, colour);

/** A coopered tub, wider at its foot or its mouth, with two hoops. */
export function tub(list: List, at: Point, r: number, mouth: number, h: number, lid = false) {
  list.push(["wood", turned([[r, 0], [mouth, h], [mouth - 0.025, h], [r - 0.03, lid ? h - 0.02 : 0.04], [0, lid ? h - 0.02 : 0.04]], at, 0.95, 14)]);
  for (const y of [0.16, 0.8]) {
    const wide = r + (mouth - r) * y;
    list.push(["iron", rod(new Vector3(at[0], at[1] + h * y - 0.018, at[2]), new Vector3(at[0], at[1] + h * y + 0.018, at[2]), wide + 0.008, 14, wide + 0.008 + (mouth - r) * 0.05)]);
  }
}

/** Half the thickness of hung cloth: thick enough that its back throws no specks of shadow on its front. */
const CLOTH = 0.014;

/** Cloth that hangs from a line, in soft folds, seen from both sides. */
export function cloth(from: Point, to: Point, bottom: number, folds: number, deep: number, colour: string): BufferGeometry {
  const along = new Vector3(to[0] - from[0], 0, to[2] - from[2]);
  const n = new Vector3(along.z, 0, -along.x).normalize();
  const steps = Math.max(2, folds * 4);
  const spot = (i: number, y: number, k: number): Point => {
    const f = i / steps;
    const out = Math.sin(f * folds * Math.PI * 2) * deep * k;
    return [from[0] + along.x * f + n.x * out, y, from[2] + along.z * f + n.z * out];
  };
  const top = (i: number) => from[1] + ((to[1] - from[1]) * i) / steps;
  const faces = Array.from({ length: steps }, (_, i): Point[] => [spot(i, bottom, 1), spot(i + 1, bottom, 1), spot(i + 1, top(i + 1), 0.6), spot(i, top(i), 0.6)]);
  // Each side is moved as a whole, so that the folds stay closed.
  const side = (by: number) => faces.map((f) => f.map(([px, py, pz]): Point => [px + n.x * by, py, pz + n.z * by]));
  const normal = new Vector3().subVectors(new Vector3(...faces[0]![1]!), new Vector3(...faces[0]![0]!)).cross(new Vector3(0, 1, 0));
  const front = normal.dot(n) > 0 ? CLOTH : -CLOTH;
  return tint(merged([polygons(side(front)), polygons(side(-front).map((f) => [...f].reverse()))]), colour);
}

/** Tints a stone as the granite of fields in Setomaa: grey, and a little pink where `pink` is near 1. */
export const granite = (g: BufferGeometry, tone: number, pink: number) => {
  tint(g, tone);
  const own = g.getAttribute("color");
  for (let i = 0; i < own.count; i++) own.setXYZ(i, tone * (0.43 + 0.05 * pink), tone * (0.42 - 0.03 * pink), tone * (0.39 - 0.05 * pink));
  return g;
};

/** A fieldstone: a lump about its middle, `size` across each way. */
export function stone(at: Point, size: Point): BufferGeometry {
  const g = new IcosahedronGeometry(1, 1);
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  for (let i = 0; i < p.count; i++) {
    const q = new Vector3().fromBufferAttribute(p, i);
    const k = 0.86 + 0.28 * hash3(q.x + at[0], q.y + at[2], q.z);
    // Squarer than a ball, as stones laid in a wall are.
    const square = (c: number) => Math.sign(c) * Math.abs(c) ** 0.72;
    p.setXYZ(i, (square(q.x) * k * size[0]) / 2, (square(q.y) * k * size[1]) / 2, (square(q.z) * k * size[2]) / 2);
    const m = new Vector3(q.x / size[0], q.y / size[1], q.z / size[2]).normalize();
    n.setXYZ(i, m.x, m.y, m.z);
  }
  return granite(g.translate(...at), 0.85 + 0.35 * hash3(...at), hash3(at[2], at[0], 1));
}

/** A row of fieldstones from `from` to `to` along an axis, their outer face at `at`. */
export function stoneRow(axis: Axis, at: number, from: number, to: number, high: number): BufferGeometry[] {
  const list: BufferGeometry[] = [];
  for (let s = from, i = 0; s < to - 0.1; i++) {
    const wide = Math.min(to - s, 0.42 + 0.34 * hash3(i, at, from));
    const h = high * (0.94 + 0.14 * hash3(at, i, 3));
    const mid = s + wide / 2;
    const size: Point = axis === "x" ? [wide * 1.08, h * 1.1, 0.36] : [0.36, h * 1.1, wide * 1.08];
    list.push(stone(axis === "x" ? [mid, h / 2 - 0.02, at] : [at, h / 2 - 0.02, mid], size));
    s += wide;
  }
  return list;
}

/** Lays a colour over a geometry's own tint. */
export function tintBy(g: BufferGeometry, colour: string): BufferGeometry {
  const over = tint(g.clone(), colour).getAttribute("color");
  const own = g.getAttribute("color");
  for (let i = 0; i < own.count; i++) own.setXYZ(i, own.getX(i) * over.getX(i), own.getY(i) * over.getY(i), own.getZ(i) * over.getZ(i));
  return g;
}

export type Hole = { mid: number; y: number; wide: number; high: number; head: "flat" | "round" | "point" };

/** A flat slab with holes in it, standing across z, or across x with `turnedTo`, from its near face `deep` back. */
export function pierced(from: number, to: number, y0: number, y1: number, holes: readonly Hole[]): Shape {
  const s = new Shape([new Vector2(from, y0), new Vector2(to, y0), new Vector2(to, y1), new Vector2(from, y1)]);
  for (const h of holes) {
    const p = new Path();
    const [a, b, c] = [h.mid - h.wide / 2, h.mid + h.wide / 2, h.y + h.high];
    p.moveTo(a, h.y);
    if (h.head === "round") {
      const spring = c - h.wide * 0.36;
      p.lineTo(a, spring);
      p.bezierCurveTo(a, spring + (c - spring) * 0.85, h.mid - h.wide * 0.28, c, h.mid, c);
      p.bezierCurveTo(h.mid + h.wide * 0.28, c, b, spring + (c - spring) * 0.85, b, spring);
    } else if (h.head === "point") {
      p.lineTo(a, c - h.wide * 0.55);
      p.lineTo(h.mid, c);
      p.lineTo(b, c - h.wide * 0.55);
    } else {
      p.lineTo(a, c);
      p.lineTo(b, c);
    }
    p.lineTo(b, h.y);
    p.closePath();
    s.holes.push(p);
  }
  return s;
}

export const extruded = (s: Shape, deep: number): BufferGeometry => new ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 5 });

/** An icon that is only hinted at: a dark panel in a plain frame, with a pale halo and no face. It hangs on a wall across x. */
export function icon(list: List, wall: number, out: 1 | -1, y: number, z: number, wide: number, high: number) {
  list.push(["wood", bar([wall, y, z - wide / 2], [wall + out * 0.03, y + high, z + wide / 2], 0.5)]);
  list.push(["painted", tint(box({ min: [Math.min(wall + out * 0.028, wall + out * 0.034), y + 0.03, z - wide / 2 + 0.03], max: [Math.max(wall + out * 0.028, wall + out * 0.034), y + high - 0.03, z + wide / 2 - 0.03] }), "#241a14")]);
  const disc = (r: number, h: number, colour: string, at: number) => list.push(["painted", tint(rod(new Vector3(wall + out * 0.03, y + high * h, z), new Vector3(wall + out * at, y + high * h, z), r, 16), colour)]);
  // Only a dark outline of a head and shoulders before the halo.
  disc(wide * 0.23, 0.64, "#b99b5c", 0.037);
  disc(wide * 0.14, 0.62, "#3a271c", 0.04);
  const shoulders: Point[] = Array.from({ length: 9 }, (_, i) => {
    const a = (Math.PI * i) / 8;
    return [wall + out * 0.041, y + 0.032 + Math.sin(a) * high * 0.42, z - out * Math.cos(a) * wide * 0.32];
  });
  list.push(["painted", tint(polygons([shoulders]), "#3a271c")]);
}

/** Drawings merged by surface. */
export function gather(list: readonly Drawing[]): Drawing[] {
  return drawings(list.map((d) => [d.surface, d.geometry]));
}
