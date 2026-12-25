// A hipped roof whose one end is rounded: its eave turns two of its corners in an arc, and narrow
// faces fan up from each arc to the end of the ridge. After the smithy and sauna of the Soka farm in
// Nogo, Võrumaa, where the roofing felt lies in just such a fan. The other end is a plain hip. It is
// covered with the same shingles and boards as other roofs (./coverings/). Pure, so it can be tested.
//
// The ridge runs along x at z = 0, and the round end is at +x.

import { Vector3, type BufferGeometry } from "three";
import type { Point } from "../buildings";
import { hash3 } from "../random";
import type { Covering, Drawing } from "./coverings";
import { plankFaces } from "./coverings/plank";
import { shingleFaces } from "./coverings/shingle";
import { board, merged, rod, tint, v } from "./shapes";

export interface RoundHip {
  /** Where its eaves lie: the plain end's and the round end's along x, and how far out they reach on both sides. */
  back: number;
  front: number;
  half: number;
  /** The heights of its underside at the eaves and at the ridge. */
  eave: number;
  ridge: number;
  /** The radius of the eave's arcs, and how many faces fan up from each. */
  radius: number;
  fan: number;
}

/** The two ends of its ridge: the plain one's, and the round one's. */
export const ridgeEnds = (r: RoundHip): [Point, Point] => [[r.back + r.half, r.ridge, 0], [r.front - r.half, r.ridge, 0]];

/** The points its eave turns at round the end, from the +z side to the -z side. */
function roundEave(r: RoundHip): Point[] {
  const c = r.half - r.radius;
  const arc = (side: 1 | -1) =>
    Array.from({ length: r.fan + 1 }, (_, i): Point => {
      const a = ((side > 0 ? i : r.fan - i) / r.fan) * (Math.PI / 2);
      return [r.front - r.radius + Math.sin(a) * r.radius, r.eave, side * (c + Math.cos(a) * r.radius)];
    });
  return [...arc(1), ...arc(-1)];
}

/** Its underside as flat faces, each wound so that it faces up and out: a long side, the fan, the other long side and the plain hip. */
export function roundHipFaces(r: RoundHip): Point[][] {
  const [b, a] = ridgeEnds(r);
  const round = roundEave(r);
  const corner = (side: 1 | -1): Point => [r.back, r.eave, side * r.half];
  return [
    [corner(1), round[0]!, a, b],
    ...round.slice(1).map((p, i): Point[] => [round[i]!, p, a]),
    [round[round.length - 1]!, corner(-1), b, a],
    [corner(-1), corner(1), b],
  ];
}

/** The height of its underside over a place, or null outside its eaves. */
export function underRoundHip(r: RoundHip, x: number, z: number): number | null {
  let least = Infinity;
  for (const f of roundHipFaces(r)) {
    const o = v(f[0]!);
    const n = v(f[1]!).sub(o).cross(v(f[2]!).sub(o));
    least = Math.min(least, o.y - (n.x * (x - o.x) + n.z * (z - o.z)) / n.y);
  }
  return least < r.eave - 1e-9 ? null : least;
}

/** Laths nailed up the fan, over the joints between its boards: every other one ends short of the top, where they draw together. */
function fanLaths(r: RoundHip): BufferGeometry[] {
  const [, top] = ridgeEnds(r);
  const round = roundEave(r);
  const faces = roundHipFaces(r).slice(0, round.length + 1).map((f) => {
    const o = v(f[0]!);
    return v(f[1]!).sub(o).cross(v(f[2]!).sub(o)).normalize();
  });
  return round.map((p, i) => {
    const [n1, n2] = [faces[i]!, faces[i + 1]!];
    const n = n1.clone().add(n2).normalize();
    // Clear of both layers of boards on either side of the joint.
    const lift = n.clone().multiplyScalar(0.118 / n.dot(n1));
    const [low, high] = [v(p), v(top)];
    const along = high.clone().sub(low);
    const end = i % 2 ? 0.62 + 0.1 * hash3(i, 1, 1) : 0.93;
    const lath = board(low.clone().addScaledVector(along, -0.012 - 0.012 * hash3(i, 2, 1)).add(lift), low.clone().addScaledVector(along, end).add(lift), 0.085, 0.024, n);
    const by = 0.95 + 0.3 * hash3(i, 3, 1);
    return grey(lath, by);
  });
}
/** Tints `dryWood` as grey as the roofs' other boards, as ./coverings/plank.ts does along a hip. */
function grey(g: BufferGeometry, by: number): BufferGeometry {
  tint(g, by);
  const c = g.getAttribute("color");
  for (let i = 0; i < c.count; i++) c.setXYZ(i, 0.97 * by, 1.17 * by, 1.72 * by);
  return g;
}

/** A small cap of short boards over the point where the fan meets the ridge, so that no rain runs in there. */
function cap(r: RoundHip): BufferGeometry[] {
  const [, a] = ridgeEnds(r);
  const list: BufferGeometry[] = [];
  const top = new Vector3(a[0] - 0.06, a[1] + 0.27, 0);
  const slope = (r.ridge - r.eave) / r.half;
  for (let i = 0; i < 11; i++) {
    const turn = -0.62 * Math.PI + (1.24 * Math.PI * i) / 10;
    const out = new Vector3(Math.cos(turn), 0, Math.sin(turn));
    const long = 0.4 + 0.07 * hash3(i, 4, 1);
    const foot = top.clone().addScaledVector(out, long).add(new Vector3(0, -long * slope * 0.94, 0));
    const up = new Vector3(out.x * slope, 1, out.z * slope).normalize();
    const lift = up.clone().multiplyScalar(i % 2 ? 0.02 : 0);
    list.push(grey(board(foot.add(lift), top.clone().add(lift), 0.17, 0.022, up), 0.8 + 0.3 * hash3(i, 5, 1)));
  }
  return list;
}

/** The poles that carry it: a pair at each place along the ridge, and one up the middle of every other face of the fan and of the plain hip. */
export function roundHipRafters(r: RoundHip, apart = 0.95, thick = 0.055): BufferGeometry[] {
  const [b, a] = ridgeEnds(r);
  const list: BufferGeometry[] = [];
  const pole = (low: Point, high: Point, n: Vector3, i: number) => {
    const drop = n.clone().multiplyScalar(-thick - 0.004);
    const [p, q] = [v(low), v(high)];
    const along = q.clone().sub(p);
    list.push(tint(rod(p.clone().addScaledVector(along, 0.02).add(drop), p.clone().addScaledVector(along, 0.985).add(drop), thick, 6, thick * 0.85), 0.62 + 0.3 * hash3(i, low[0], low[2])));
  };
  const slope = (r.ridge - r.eave) / r.half;
  const cos = 1 / Math.hypot(1, slope);
  const n = Math.max(1, Math.round((a[0] - b[0]) / apart));
  for (let i = 0; i <= n; i++) {
    const x = b[0] + ((a[0] - b[0]) * i) / n;
    for (const s of [1, -1]) pole([x, r.eave, s * r.half], [x, r.ridge, 0], new Vector3(0, cos, s * slope * cos), i);
  }
  // Jack rafters beside the plain hips and the fan, each up to where the hip cuts it.
  for (const s of [1, -1]) {
    for (let x = b[0] - apart; x > r.back + 0.3; x -= apart) pole([x, r.eave, s * r.half], [x, r.eave + (x - r.back) * slope, s * (r.half - (x - r.back))], new Vector3(0, cos, s * slope * cos), x);
  }
  for (let z = -r.half + apart; z < r.half - 0.3; z += apart) pole([r.back, r.eave, z], [r.back + (r.half - Math.abs(z)), r.eave + (r.half - Math.abs(z)) * slope, z], new Vector3(-slope * cos, cos, 0), z);
  roundHipFaces(r).slice(1, -2).forEach((f, i) => {
    if (i % 2) return;
    const o = v(f[0]!);
    const m = v(f[1]!).sub(o).cross(v(f[2]!).sub(o)).normalize();
    const mid = v(f[0]!).add(v(f[1]!)).multiplyScalar(0.5);
    pole([mid.x, mid.y, mid.z], f[2]!, m, i + 0.5);
  });
  return list;
}

/** The whole roof in a covering, seen from below too. */
export function roundHipRoof(r: RoundHip, covering: Covering): Drawing[] {
  const faces = roundHipFaces(r);
  const long = (n: Vector3) => Math.abs(n.x) < 0.01;
  if (covering === "thatch") throw new Error("No thatch is laid over a rounded end yet.");
  if (covering === "shingle") return [...shingleFaces(faces, (n) => long(n) && n.z > 0), { surface: "dryWood", geometry: merged(cap(r)) }];
  const [b] = ridgeEnds(r);
  const hips = [1, -1].map((s): [Point, Point] => [[r.back, r.eave, s * r.half], b]);
  return plankFaces(faces, hips, long, [...fanLaths(r), ...cap(r)]);
}
