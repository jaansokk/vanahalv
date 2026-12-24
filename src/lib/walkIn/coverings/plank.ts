// Plank roof: long boards that run from the ridge to the eaves in two layers, the upper ones over
// the gaps of the lower, on poles laid along the roof. Grey with age, of uneven width, their ends in
// an uneven line, some curled up. One side's boards run past the ridge and cover the other's ends.
//
// It follows three pictures in MuIS: a farm building's roof on Muhu, Juta Saron 1975 (EVM N 231:40,
// https://www.muis.ee/museaalview/2872405), for the boards' width and tone, the dark lower layer in
// the gaps and the uneven eave; a roof in an Estonian village in Siberia, Arp Karm 1991 (ERM Fk
// 2415:247, https://www.muis.ee/museaalview/891543), for the two layers, the side that runs past the
// ridge and the wide gable with its poles seen from below; and the Sepa farm's sauna (EVM RA 66,
// https://www.muis.ee/museaalview/1679851), for the poles' ends under the gable. Pending an expert's
// review, like every heritage asset: never for villains.
//
// Everything lies on the roof's underside, which walls and rafters come up to: first the poles, then
// the two layers. On a hipped roof the boards of both slopes end at the hip, under two boards laid
// along it, one on each slope. That follows no picture: it is a guess.

import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import { roofShape, type Point } from "../../buildings";
import { hash3 } from "../../random";
import { board, merged, polygons, rod, tint, v } from "../shapes";
import type { CoveringMaker, Drawing } from "./index";

const PLANK = {
  /** How wide the boards are, and how far apart those of one layer lie. */
  wide: [0.15, 0.2] as const,
  gap: [0.02, 0.055] as const,
  thick: 0.025,
  /** The poles under them: their thickness and how far apart they lie. */
  pole: 0.05,
  poles: 0.34,
  /** How far one side's boards run past the ridge. */
  past: [0.19, 0.25] as const,
  /** How far the boards' lower ends reach past the eave. */
  eave: [0.02, 0.13] as const,
  /** How far the outermost board and the poles stand out past the roof's side. */
  verge: 0.05,
} as const;

/** The heights of the two layers' undersides over the roof's underside. */
const LOWER = PLANK.pole;
const UPPER = PLANK.pole + PLANK.thick + 0.002;

const mix = ([a, b]: readonly [number, number], t: number) => a + (b - a) * t;

/** A sloping face with its own axes: `s` level along it, `t` up the slope, `n` out of it. */
interface Slope {
  points: [number, number][];
  at: (s: number, t: number, n: number) => Vector3;
  up: Vector3;
  out: Vector3;
}

function slopeOf(face: readonly Point[]): Slope {
  const p = face.map(v);
  const out = new Vector3();
  for (let i = 1; i + 1 < p.length; i++) out.add(new Vector3().crossVectors(p[i]!.clone().sub(p[0]!), p[i + 1]!.clone().sub(p[0]!)));
  out.normalize();
  const along = new Vector3(0, 1, 0).cross(out);
  // A level face has no way down: any two axes will do.
  if (along.lengthSq() < 1e-8) along.set(1, 0, 0);
  along.normalize();
  const up = new Vector3().crossVectors(out, along).normalize();
  const from = p[0]!;
  return {
    points: p.map((q) => [q.clone().sub(from).dot(along), q.clone().sub(from).dot(up)]),
    at: (s, t, n) => from.clone().addScaledVector(along, s).addScaledVector(up, t).addScaledVector(out, n),
    up,
    out,
  };
}

/** Where a line across a convex outline at `value` of one coordinate enters and leaves it by the other. */
function spanAt(points: readonly [number, number][], axis: 0 | 1, value: number): [number, number] | null {
  let [min, max] = [Infinity, -Infinity];
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    if ((a[axis] - value) * (b[axis] - value) > 0) continue;
    const d = b[axis] - a[axis];
    for (const k of Math.abs(d) < 1e-9 ? [0, 1] : [(value - a[axis]) / d]) {
      const other = a[1 - axis]! + k * (b[1 - axis]! - a[1 - axis]!);
      min = Math.min(min, other);
      max = Math.max(max, other);
    }
  }
  return max >= min ? [min, max] : null;
}

/** One board on a slope, from its foot to its top at each of its sides. Its foot curls up by `curl`. */
function plankOn(f: Slope, s: readonly [number, number], foot: readonly [number, number], top: readonly [number, number], n: number, curl: number): BufferGeometry {
  // Cut into lengths only where it bends.
  const cuts = curl > 0.004 ? [0, 0.35, 0.8] : [0];
  const long = Math.min(top[0] - foot[0], top[1] - foot[1]);
  const rows = [...cuts.filter((d) => d < long * 0.8), Infinity].map((d) =>
    [0, 1].map((k) => {
      const t = d === Infinity ? top[k]! : foot[k]! + d;
      const lift = d === Infinity ? 0 : curl * Math.max(0, 1 - d / 0.8) ** 2;
      return [f.at(s[k]!, t, n + lift), f.at(s[k]!, t, n + lift + PLANK.thick)] as const;
    }),
  );
  const pos: number[] = [];
  const quad = (a: Vector3, b: Vector3, c: Vector3, d: Vector3) => {
    for (const q of [a, b, c, a, c, d]) pos.push(q.x, q.y, q.z);
  };
  const first = rows[0]!;
  const last = rows[rows.length - 1]!;
  quad(first[0]![0], first[1]![0], first[1]![1], first[0]![1]);
  quad(last[1]![0], last[0]![0], last[0]![1], last[1]![1]);
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[aL, aLt], [aR, aRt]] = rows[i]! as [readonly [Vector3, Vector3], readonly [Vector3, Vector3]];
    const [[bL, bLt], [bR, bRt]] = rows[i + 1]! as [readonly [Vector3, Vector3], readonly [Vector3, Vector3]];
    quad(aLt, aRt, bRt, bLt);
    quad(aR, aL, bL, bR);
    quad(aL, aLt, bLt, bL);
    quad(aRt, aR, bR, bRt);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

interface Edges {
  /** The boards' feet reach past the lower edge, as at an eave. */
  eave: boolean;
  /** Which sides stand out, as over a gable: by its left, seen from outside with its eave below, and its right. */
  verge: readonly [boolean, boolean];
  /** How far the upper and the lower layer run past the top edge. */
  past: (k: number) => number;
}

/** The poles and both layers of boards on one face. */
function covered(face: readonly Point[], edges: Edges): { boards: BufferGeometry[]; poles: BufferGeometry[]; surface: "roofBoardsX" | "roofBoardsZ" } {
  const f = slopeOf(face);
  const seed = f.at(0, 0, 0);
  const chance = (i: number, k: number) => hash3(i * 1.37 + seed.x, k * 3.1 + seed.y, seed.z + f.out.z * 5 + f.out.x * 9);
  const ss = f.points.map((p) => p[0]);
  const ts = f.points.map((p) => p[1]);
  const [outL, outR] = [edges.verge[0] ? PLANK.verge : 0, edges.verge[1] ? PLANK.verge : 0];
  const [s0, s1] = [Math.min(...ss), Math.max(...ss)];
  const [t0, t1] = [Math.min(...ts), Math.max(...ts)];
  const boards: BufferGeometry[] = [];
  const poles: BufferGeometry[] = [];

  const lay = (from: number, to: number, n: number, i: number, upper: boolean) => {
    // Clear of the outline's own corners, where a line would only touch it.
    const inside = (s: number) => Math.min(s1 - 1e-4, Math.max(s0 + 1e-4, s));
    const [a, b] = [spanAt(f.points, 0, inside(from)), spanAt(f.points, 0, inside(to))];
    if (!a || !b || Math.max(a[1] - a[0], b[1] - b[0]) < 0.08) return;
    const c = (k: number) => chance(i + (upper ? 500 : 0), k);
    const reach = edges.eave ? mix(PLANK.eave, c(1)) - (upper ? 0 : 0.03) - (c(2) > 0.94 ? 0.09 : 0) : 0;
    // Its foot is sawn a little askew.
    const skew = edges.eave ? (c(3) - 0.5) * 0.025 : 0;
    const past = edges.past(c(4)) - (upper ? 0 : 0.02);
    // Only what ends at the ridge runs past it: what ends at a hip stops there.
    const end = (top: number) => (top > t1 - 1e-3 ? top + past : top);
    const curl = edges.eave && upper && c(5) > 0.55 ? 0.05 * c(6) : 0;
    const g = plankOn(f, [from, to], [a[0] - reach - skew, b[0] - reach + skew], [end(a[1]), end(b[1])], n, curl);
    boards.push(tint(g, (upper ? 0.86 + 0.36 * c(7) : 0.5 + 0.16 * c(7)) * (c(8) > 0.9 ? 0.82 : 1)));
  };

  // The lower layer from side to side, then a board of the upper one over each gap and at each side.
  const joints: number[] = [];
  let s = s0 - outL;
  for (let i = 0; s < s1 + outR - 0.03; i++) {
    let end = s + mix(PLANK.wide, chance(i, 11));
    if (s1 + outR - end < 0.1) end = s1 + outR;
    lay(s + 0.004, end, LOWER, i, false);
    const next = end + mix(PLANK.gap, chance(i, 12));
    joints.push((end + next) / 2);
    s = next;
  }
  const middles = [s0 - outL + 0.08, ...joints.slice(0, -1), s1 + outR - 0.08];
  let covers = s0 - outL - 0.03;
  middles.forEach((m, i) => {
    const half = mix(PLANK.wide, chance(i, 13)) / 2;
    const next = middles[i + 1];
    // Never over its neighbours: they lie side by side with a gap.
    const from = Math.max(covers, m - half);
    const to = i === middles.length - 1 ? s1 + outR + 0.03 : Math.min(m + half, next === undefined ? Infinity : (m + next) / 2);
    if (to - from > 0.04) lay(from, to, UPPER, i, true);
    covers = to + mix(PLANK.gap, chance(i, 14)) * 0.6;
  });

  const r = PLANK.pole / 2;
  const count = Math.max(2, Math.round((t1 - t0) / PLANK.poles));
  for (let i = 0; i <= count; i++) {
    const t = t0 + 0.07 + ((t1 - t0 - 0.16) * i) / count + (i > 0 && i < count ? (chance(i, 21) - 0.5) * 0.06 : 0);
    const span = spanAt(f.points, 1, t);
    if (!span || span[1] - span[0] < 0.1) continue;
    const ends = [span[0] - outL * (0.2 + chance(i, 22)), span[1] + outR * (0.2 + chance(i, 23))] as const;
    poles.push(tint(rod(f.at(ends[0], t, r), f.at(ends[1], t, r), r, 6, r * 0.96), 0.62 + 0.25 * chance(i, 24)));
  }
  return { boards, poles, surface: Math.abs(f.out.x) > Math.abs(f.out.z) ? "roofBoardsX" : "roofBoardsZ" };
}

/** Faces that lie in one slope as one: under a gable in a hip a long side has two, whose boards run on from one to the other. */
function whole(faces: readonly Point[][]): Point[][] {
  const out: Point[][] = [];
  for (const face of faces) {
    const n = slopeOf(face).out;
    const i = out.findIndex((f) => slopeOf(f).out.distanceTo(n) < 1e-4);
    if (i < 0) {
      out.push(face);
      continue;
    }
    // Round the lower one from its eave, and over the upper one between the two corners they share.
    const same = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6;
    const low = out[i]!;
    const k = low.findIndex((p, j) => face.some((q) => same(p, q)) && face.some((q) => same(low[(j + 1) % low.length]!, q)));
    const first = face.findIndex((q) => same(q, low[k]!));
    const turned = [...face.slice(first), ...face.slice(0, first)];
    const between = turned.filter((q) => !low.some((p) => same(p, q)));
    out[i] = [...low.slice(0, k + 1), ...between, ...low.slice(k + 1)];
  }
  return out;
}

/** How wide the boards along a hip are. */
const HIP = 0.17;

/** Two boards along a hip, one on each of its slopes, the one lapping over the other's edge. */
function alongHip([a, b]: readonly [Point, Point], slopes: readonly Vector3[]): BufferGeometry[] {
  const [low, high] = [v(a), v(b)];
  const along = high.clone().sub(low);
  if (along.length() < 0.05) return [];
  along.normalize();
  // The two slopes it lies in, the long side's first.
  const [n1, n2] = slopes.filter((n) => Math.abs(n.dot(along)) < 1e-3).sort((p, q) => Math.abs(p.x) - Math.abs(q.x));
  if (!n1 || !n2) return [];
  return [n1, n2].map((n, i) => {
    const other = i ? n1 : n2;
    const lift = UPPER + PLANK.thick * 1.5 + 0.004;
    // Where both slopes meet when lifted so far, and from there down this one.
    const edge = n1.clone().add(n2).multiplyScalar(lift / (1 + n1.dot(n2)));
    const inward = new Vector3().crossVectors(n, along).normalize();
    if (inward.dot(other) > 0) inward.negate();
    edge.addScaledVector(inward, HIP / 2 - (i ? 0 : PLANK.thick * 0.7));
    return greyed(board(low.clone().addScaledVector(along, -0.1).add(edge), high.clone().addScaledVector(along, i ? 0.02 : 0.05).add(edge), HIP, PLANK.thick, n), 0.76 + 0.2 * hash3(a[0], i, a[2]));
  });
}

/** Their grain lies askew to every surface for roofs, so they take `dryWood`, whose grain is short, tinted as grey as the rest. */
function greyed(g: BufferGeometry, by: number): BufferGeometry {
  const n = g.getAttribute("position").count;
  return g.setAttribute("color", new Float32BufferAttribute(Array.from({ length: n }, () => [0.97 * by, 1.17 * by, 1.72 * by]).flat(), 3));
}

/** What is drawn of some faces, and of boards laid over their edges. */
function drawn(faces: readonly ReturnType<typeof covered>[], over: readonly BufferGeometry[] = []): Drawing[] {
  return (["roofBoardsX", "roofBoardsZ"] as const).flatMap((surface) => {
    const list = [...faces.filter((f) => f.surface === surface).flatMap((f) => [...f.boards, ...f.poles]), ...(surface === "roofBoardsZ" ? over : [])];
    return list.length ? [{ surface, geometry: merged(list) }] : [];
  });
}

export const plank: CoveringMaker = {
  roof: (roof) => {
    const shape = roofShape(roof);
    const pitch = Math.atan2(roof.ridge - roof.eave, roof.depth / 2);
    // The far side's boards stop under the near side's, which run on past the ridge.
    const under = Math.max(0, (LOWER - (UPPER + PLANK.thick) * Math.cos(2 * pitch)) / Math.sin(2 * pitch) - 0.004);
    const slopes = whole(shape.faces);
    const faces = slopes.map((face) => {
      const ys = face.map((p) => p[1]);
      const n = slopeOf(face).out;
      const long = Math.abs(n.z) > Math.abs(n.x);
      const atRidge = long && Math.max(...ys) > roof.ridge - 1e-6;
      return covered(face, {
        eave: Math.min(...ys) < roof.eave + 1e-6,
        verge: [-1, 1].map((side) => atRidge && (roof.gablet >= 1 || roof.gabled === side * Math.sign(n.z))) as [boolean, boolean],
        past: (k) => (!atRidge ? 0 : n.z > 0 ? mix(PLANK.past, k) : under - 0.01 * k),
      });
    });
    // A board along the edge of a small gable in a hip, lying on the long side.
    const over = (roof.gablet < 1 && !roof.gabled ? shape.verges : []).flatMap(([a, b]) => {
      const [from, to] = [v(a), v(b)];
      if (from.distanceTo(to) < 0.05) return [];
      const n = slopes.map((f) => slopeOf(f).out).find((o) => Math.abs(o.z) > Math.abs(o.x) && o.z * (from.z - roof.cz) > 0)!;
      const place = (p: Vector3) => p.addScaledVector(n, UPPER + PLANK.thick * 1.5 + 0.004).add(new Vector3(Math.sign(from.x - roof.cx) * (PLANK.verge - 0.09), 0, 0));
      return [tint(board(place(from), place(to), 0.18, PLANK.thick, n), 1)];
    });
    const hips = shape.hips.flatMap((h) => alongHip(h, slopes.map((f) => slopeOf(f).out)));
    return [...drawn(faces, over), ...(hips.length ? [{ surface: "dryWood" as const, geometry: merged(hips) }] : [])];
  },
  slope: (face) => drawn([covered(face, { eave: true, verge: [true, true], past: () => 0 })]),
};

/**
 * The same boards over the faces of a roof of any shape, as a round end made of many narrow ones
 * (../roundHip.ts), with two boards along each of its sharp `hips`. `over` is laid on top of them.
 * The faces that `ridge` picks end at the ridge, the +z one past it.
 */
export function plankFaces(list: readonly Point[][], hips: readonly (readonly [Point, Point])[], ridge: (n: Vector3) => boolean, over: readonly BufferGeometry[] = []): Drawing[] {
  const outs = list.map((f) => slopeOf(f).out);
  const faces = list.map((face, i) => {
    const n = outs[i]!;
    const pitch = Math.acos(n.y);
    const under = Math.max(0, (LOWER - (UPPER + PLANK.thick) * Math.cos(2 * pitch)) / Math.sin(2 * pitch) - 0.004);
    return covered(face, { eave: true, verge: [false, false], past: (k) => (!ridge(n) ? 0 : n.z > 0 ? mix(PLANK.past, k) : under - 0.01 * k) });
  });
  // Narrow boards that draw together leave wide gaps low down: old boards lie under them.
  const lining = list.filter((_, i) => !ridge(outs[i]!)).map((f) => tint(polygons([f], 0.03), 0.42));
  const laid = [...hips.flatMap((h) => alongHip(h, outs)), ...over, ...lining];
  return [...drawn(faces), ...(laid.length ? [{ surface: "dryWood" as const, geometry: merged(laid) }] : [])];
}
