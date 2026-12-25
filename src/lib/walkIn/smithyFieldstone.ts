// The fieldstone smithy with a sauna behind it: a heavy smithy of split fieldstones in front, a
// stretch of boards, and a low log sauna at the back, all under one long roof whose front end is
// rounded. It follows the smithy and sauna of the Soka farm in Nogo, Võrumaa, dated 1889, and not a
// building from Setomaa. Where its forge was a kitchen range stands today, so the forge follows
// others that were drawn in 1959: a booth of brick on a hearth of fieldstone, away from the walls,
// with a beam across its mouth, a clay hood, and long bellows beside it.
//
// Shapes only: no photograph or drawing is copied. Pending an expert's review, like every heritage
// asset: never for villains.
//
// The frame is that of the printed plan: x runs along its length, with the smithy's door at +x and
// the sauna at -x. Seen from the door the forge and the steam room are on the left, at +z, and the
// window in the boards and the sauna's front room on the right, at -z.

import { BufferGeometry, Color, CylinderGeometry, IcosahedronGeometry, Quaternion, Vector3 } from "three";
import { wallLogs, type LogStyle, type Panel, type Point, type Roof, type Wall } from "../buildings";
import { hash3 } from "../random";
import { roofBoxes, type BuildingPart, type PartBox, type WalkIn } from "./building";
import type { DoorLook } from "./door";
import { bar, drawings, solidBox, type List } from "./house";
import { ridgeEnds, roundHipRafters, roundHipRoof, underRoundHip, type RoundHip } from "./roundHip";
import { coopered, dipper, ease, heapStone, lantern, mix, shaded, towel, whisk } from "./saunaGable";
import { block, board, polygons, rod, tint } from "./shapes";
import type { SmokeOutlet } from "./smoke";
import { bricks, crate, facing, hammer, horseshoe, lump, ring, tongs, wedge } from "./smithyLog";
import { BRICK, INSIDE, OUTSIDE, blockStone, mortarWall, stones, type Laying, type WallFrame } from "./stonework";

// Measures, in metres.

/** The smithy's inner faces: its back wall, its front, and its two sides, which the sauna shares. */
const [X0, X1, IZ] = [-0.57, 4.08, 2.6];
/** The stone walls' outer faces, how round their front corners are, and where they end along the sides. */
const [OX, OZ, ROUND, STONE_END] = [4.5, 3.02, 0.75, 2.15];
/** How high the stones go. Near the round corners the roof comes down lower, and they with it. */
const STONE_TOP = 2.4;
/** Hewn logs: the axes of the sauna's back wall, of the wall to the smithy and of its long walls. */
const LOG: LogStyle = { diameter: 0.28, rise: 0.27, overhang: 0.24 };
const R = LOG.diameter / 2;
const [BACK, MID, LZ] = [-4.31, X0 - R, IZ + R];
const [BASE, COURSES] = [0.2, 8];
/** The sauna's inner faces along x, and the board wall between its two rooms. */
const [SX0, SX1, PART] = [BACK + R, MID - R, -0.15];
const [EARTH, FLOOR] = [0.06, 0.12];
/** The underside of the sauna's ceiling. */
const CEILING = FLOOR + 2.12;

const ROOF: RoundHip = { back: -5.1, front: 5, half: 3.5, eave: 2, ridge: 5.32, radius: 1.6, fan: 6 };
/** The same roof with a plain hip at both ends, as a level's rules know it. */
const PLAIN: Roof = { cx: -0.05, cz: 0, length: 10.1, depth: 7, eave: ROOF.eave, ridge: ROOF.ridge, gablet: 0, thatch: 0.12 };
const under = (x: number, z: number) => underRoundHip(ROOF, x, z) ?? ROOF.eave;

const DOOR: Panel = { axis: "z", at: 4.12, facing: 1, from: -0.25, to: 1.2, bottom: 0.1, top: 2.02 };
const POST = 0.12;
const SAUNA_DOOR: Panel = { axis: "z", at: MID, facing: -1, from: -1.35, to: -0.35, bottom: 0.18, top: 1.76 };
const STEAM_DOOR: Panel = { axis: "x", at: PART, facing: 1, from: -2.12, to: -1.17, bottom: FLOOR + 0.06, top: 1.76 };
/** The windows: the re-used sash in the boards, a slit in the front room's logs and the steam room's small square one. */
const SASH = { from: 0.46, to: 1.12, bottom: 1.2, top: 1.98 } as const;
const SLIT = { from: -2.66, to: -2.38, bottom: 1.2, top: 1.92 } as const;
const PANE = { from: -2.88, to: -2.44, bottom: 1.2, top: 1.63 } as const;

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const put = (list: List, surface: List[number][0], ...gs: BufferGeometry[]) => void list.push(...gs.map((g): List[number] => [surface, g]));
const pole = (a: Vector3, b: Vector3, r: number, tone = 1, segments = 7) => tint(rod(a, b, r, segments, r * 0.9), tone * (0.88 + 0.24 * hash3(a.x + b.z, a.y, a.z + b.x)));

// Soot.

/** How black the smoke has made a place in the smithy, from 0 to 1: most over the forge's mouth and high up. */
function sooted(p: Vector3): number {
  const d = Math.hypot(p.x - 0.62, (p.z - 0.8) * 0.9);
  const rise = clamp((p.y - 0.4) / 1.5);
  return clamp(clamp(1.15 - d / 3.4) * (0.2 + 0.7 * rise) + 0.2 * rise);
}
const dimmed = (by = 1) => (p: Vector3) => by * (1 - 0.72 * sooted(p));
/** How much of its own colour a surface keeps in the sauna: black over the stove and high up in the steam room, browner in the front room. */
function steamed(p: Vector3): number {
  const high = ease(FLOOR + 0.1, FLOOR + 1.6, p.y);
  return p.z > PART ? mix(0.4, 0.13, high) * mix(1, 0.6, ease(1.5, 0.3, Math.hypot(p.x - STOVE.mid[0], p.z - STOVE.mid[1])) * high) : mix(0.72, 0.36, high);
}

// The stone walls. Their outer face is laid flat, in one piece from the left side round the front to
// the right side, and then bent round its two corners. So the stones run on round them.

const ARC = (ROUND * Math.PI) / 2;
const SIDE = OX - ROUND - STONE_END;
const FRONT = 2 * (OZ - ROUND);
const LONG = 2 * SIDE + 2 * ARC + FRONT;
/** Where a place along the outer face lies, and the way out of it. */
function bent(u: number): { x: number; z: number; out: readonly [number, number] } {
  if (u <= SIDE) return { x: STONE_END + u, z: OZ, out: [0, 1] };
  if (u >= LONG - SIDE) return { x: STONE_END + LONG - u, z: -OZ, out: [0, -1] };
  const [f0, f1] = [SIDE + ARC, SIDE + ARC + FRONT];
  if (u >= f0 && u <= f1) return { x: OX, z: OZ - ROUND - (u - f0), out: [1, 0] };
  const left = u < f0;
  const a = left ? (u - SIDE) / ROUND : Math.PI / 2 - (u - f1) / ROUND;
  const [s, c] = [Math.sin(a), Math.cos(a)];
  return { x: OX - ROUND + s * ROUND, z: (left ? 1 : -1) * (OZ - ROUND + c * ROUND), out: [s, left ? c : -c] };
}
/** The same for the inner face, which turns its corners square. */
const inner = (u: number): { x: number; z: number } => {
  const p = bent(u);
  if (u <= SIDE || u >= LONG - SIDE) return { x: p.x, z: Math.sign(p.z) * IZ };
  return u < SIDE + ARC || u > SIDE + ARC + FRONT ? { x: X1, z: Math.sign(p.z) * IZ } : { x: X1, z: Math.max(-IZ, Math.min(IZ, p.z * 1.0)) };
};
/** How high the stones go at a place along the outer face. */
const topAt = (u: number) => {
  const { x, z } = bent(u);
  return Math.min(STONE_TOP, under(x, z) - 0.03);
};
/** The doorway in it, by its posts' outer sides. */
const alongFront = (z: number) => SIDE + ARC + (OZ - ROUND - z);
const GAP = { from: alongFront(DOOR.to + POST), to: alongFront(DOOR.from - POST), top: DOOR.top + 0.2 } as const;

/** Bends a flat geometry, whose x lies along the outer face and whose z looks out of it, round the walls. In place. */
function bend(g: BufferGeometry): BufferGeometry {
  const [p, n] = [g.getAttribute("position"), g.getAttribute("normal")];
  for (let i = 0; i < p.count; i++) {
    const [u, w] = [p.getX(i), p.getZ(i)];
    const { x, z, out } = bent(u);
    p.setXYZ(i, x + out[0] * w, p.getY(i), z + out[1] * w);
    // The way along the face is a quarter turn from the way out of it.
    const [a, c] = [n.getX(i), n.getZ(i)];
    n.setXYZ(i, out[1] * a + out[0] * c, n.getY(i), -out[0] * a + out[1] * c);
  }
  return g;
}

/** Fieldstones as in the photo: large ones of every shape in wide pale mortar, set with small dark chips. */
const SOKA: Laying = { ...OUTSIDE, large: [0.14, 0.32], tries: [60, 46, 240], joint: 0.02, chips: 0.42 };
const SOKA_IN: Laying = { ...INSIDE, joint: 0.006, chips: 0.7 };
const LIME = new Color(1.42, 1.41, 1.36);
/** Old lime mortar: pale outside, darker near the ground, and smoked inside. */
const limed = (g: BufferGeometry) => shaded(g, (p) => LIME.clone().multiplyScalar(p.x < X1 + 0.01 && Math.abs(p.z) < IZ + 0.01 ? 0.78 * dimmed()(p) : mix(0.74, 1, p.y / 0.7)));
type Stretch = "left" | "front" | "right";
const stretchOf = (u: number): Stretch => (u < SIDE ? "left" : u > LONG - SIDE ? "right" : "front");

/** The outer stones by the wall they belong to, laid once for all three. */
const outerStones = (() => {
  let made: Record<Stretch, BufferGeometry> | undefined;
  return () => {
    if (made) return made;
    const flat = stones((u, y, w) => [u, y, w], { from: 0, to: LONG, bottom: 0, high: STONE_TOP }, SOKA, 71, (u, y) => y < topAt(u) - 0.01 && (u < GAP.from - 0.01 || u > GAP.to + 0.01 || y > GAP.top + 0.01));
    const [p, n, c] = ["position", "normal", "color"].map((k) => flat.getAttribute(k)) as [ReturnType<BufferGeometry["getAttribute"]>, ReturnType<BufferGeometry["getAttribute"]>, ReturnType<BufferGeometry["getAttribute"]>];
    const of = { left: [] as number[], front: [] as number[], right: [] as number[] };
    for (let i = 0; i < p.count; i += 3) of[stretchOf((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3)].push(i, i + 1, i + 2);
    const pick = (list: number[]) => {
      const g = flat.clone();
      for (const [name, a] of [["position", p], ["normal", n], ["color", c]] as const) {
        const own = a.clone();
        own.array = new Float32Array(list.flatMap((i) => [a.getX(i), a.getY(i), a.getZ(i)]));
        (own as { count: number }).count = list.length;
        g.setAttribute(name, own);
      }
      return bend(g);
    };
    made = { left: pick(of.left), front: pick(of.front), right: pick(of.right) };
    return made;
  };
})();

/** The mortar of one of the three walls: its outer and inner faces, its top, and the sides of the doorway. */
function mortarOf(which: Stretch): BufferGeometry {
  const [from, to] = which === "left" ? [0, SIDE] : which === "right" ? [LONG - SIDE, LONG] : [SIDE, LONG - SIDE];
  const cuts = new Set<number>([from, to]);
  for (let i = 0; i <= 8; i++) for (const a of [SIDE, SIDE + ARC + FRONT]) cuts.add(a + (ARC * i) / 8);
  for (let u = 0; u < LONG; u += 0.4) if (stretchOf(u) !== "front") cuts.add(u);
  for (const u of [GAP.from, GAP.to]) cuts.add(u);
  const us = [...cuts].filter((u) => u >= from - 1e-6 && u <= to + 1e-6).sort((a, b) => a - b);
  const quads: Point[][] = [];
  const at = (u: number, y: number, inside: boolean): Point => {
    const p = inside ? inner(u) : bent(u);
    return [p.x, y, p.z];
  };
  const add = (q: Point[], from_: Point) => quads.push(facing(q, from_));
  for (let i = 0; i + 1 < us.length; i++) {
    const [a, b] = [us[i]!, us[i + 1]!];
    if (b - a < 1e-6) continue;
    const mid = (a + b) / 2;
    const foot = mid > GAP.from && mid < GAP.to ? GAP.top : 0;
    const [m, k] = [bent(mid), inner(mid)];
    const heart = (y: number): Point => [(m.x + k.x) / 2, y, (m.z + k.z) / 2];
    add([at(a, foot, false), at(b, foot, false), at(b, topAt(b), false), at(a, topAt(a), false)], heart(1.5));
    if (Math.hypot(inner(a).x - inner(b).x, inner(a).z - inner(b).z) > 1e-4) add([at(a, foot, true), at(b, foot, true), at(b, STONE_TOP, true), at(a, STONE_TOP, true)], heart(1.5));
    add([at(a, topAt(a), false), at(b, topAt(b), false), at(b, STONE_TOP, true), at(a, STONE_TOP, true)], heart(-9));
    if (foot) add([at(a, foot, false), at(b, foot, false), at(b, foot, true), at(a, foot, true)], heart(9));
  }
  if (which === "front") {
    // The room's corners reach past the ends of the front's own inner face.
    for (const [u, side] of [[GAP.from, 1], [GAP.to, -1]] as const) add([at(u, 0, false), at(u, GAP.top, false), at(u, GAP.top, true), at(u, 0, true)], [OX - 0.2, 1, bent(u).z + side]);
  }
  return limed(polygons(quads.map((q) => q.filter((p, i) => { const o = q[(i + 1) % q.length]!; return Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) > 1e-6; })).filter((q) => q.length > 2)));
}

/** The stones of a wall's inner face and its two ends, sooty towards the forge. */
function innerStones(which: Stretch): List {
  const list: List = [];
  const area = { bottom: EARTH - 0.02, high: STONE_TOP };
  if (which === "front") {
    const free = (z: number, y: number) => z < DOOR.from - POST - 0.02 || z > DOOR.to + POST + 0.02 || y > GAP.top + 0.02;
    put(list, "granite", shaded(stones((u, y, w) => [X1 - w, y, u], { from: -IZ, to: IZ, ...area }, SOKA_IN, 83, free), dimmed(0.92)));
    return list;
  }
  const s = which === "left" ? 1 : -1;
  put(list, "granite", shaded(stones((u, y, w) => [u, y, s * (IZ - w)], { from: STONE_END, to: X1, ...area }, SOKA_IN, 89 + s, () => true), dimmed(0.92)));
  // The end that shows beside the boards, and the one the front wall covers until it is hidden.
  put(list, "granite", stones((u, y, w) => [STONE_END - w, y, s * (IZ + u)], { from: 0, to: OZ - IZ, bottom: 0, high: STONE_TOP }, { ...SOKA_IN, large: [0.1, 0.2] }, 97 + s));
  const [a, b] = [V(OX - ROUND, 0, s * OZ), V(X1, 0, s * IZ)];
  const d = b.clone().sub(a);
  const long = d.length();
  d.normalize();
  const out = V(Math.abs(d.z), 0, s * Math.abs(d.x));
  const cut: WallFrame = (u, y, w) => [a.x + d.x * u + out.x * w, y, a.z + d.z * u + out.z * w];
  put(list, "mortar", limed(mortarWall(cut, 0, long, 0, STONE_TOP - 0.16, 0.02)));
  put(list, "granite", stones(cut, { from: 0, to: long, bottom: 0, high: STONE_TOP - 0.16 }, { ...SOKA_IN, large: [0.1, 0.2] }, 101 + s));
  return list;
}

/** Boulders along the foot of the stone walls, as they stand out of the ground in the photo. */
function footing(which: Stretch): List {
  const list: List = [];
  const [from, to] = which === "left" ? [0.1, SIDE] : which === "right" ? [LONG - SIDE, LONG - 0.1] : [SIDE, LONG - SIDE];
  for (let u = from, i = 0; u < to - 0.2; i++) {
    const h = (k: number) => hash3(i + 0.5, k, from);
    const wide = 0.3 + 0.4 * h(1);
    const mid = u + wide / 2;
    u += wide * (0.95 + 0.5 * h(2));
    if (mid > GAP.from - 0.2 && mid < GAP.to + 0.2) continue;
    const high = 0.14 + 0.2 * h(3);
    const g = blockStone([mid - wide / 2, -0.12, -0.1], [mid + wide / 2, high, 0.1 + 0.08 * h(4)], [[0, 0, 1], [0, 1, 0], [1, 0, 0], [-1, 0, 0]], i * 3.3 + from, 0.13);
    put(list, "granite", bend(g));
  }
  return list;
}

// Logs and boards.

/** Weathered silver-grey outside, brown and sooty towards the smithy, black towards the sauna. */
function logColour(p: Vector3, n: Vector3): Color {
  const inSauna = p.x > SX0 - 0.05 && p.x < SX1 + 0.05 && Math.abs(p.z) < IZ + 0.05;
  const into = inSauna ? Math.max(p.x > SX1 - 0.12 ? -n.x : -1, p.x < SX0 + 0.12 ? n.x : -1, Math.abs(p.z) > IZ - 0.12 ? -Math.sign(p.z) * n.z : -1) : -1;
  const dark = ease(-0.1, 0.25, into);
  if (dark > 0) {
    const k = steamed(p) * (0.85 + 0.3 * hash3(Math.round(p.y * 6), Math.round(p.x * 2 + p.z * 3), 4));
    const o = 1.15 * (1 - dark);
    return new Color(k * dark + o, k * dark * 1.02 + o, k * dark * 1.08 + o);
  }
  if (p.x > MID && Math.abs(p.z) < IZ + 0.02) return new Color(1, 0.9, 0.78).multiplyScalar(dimmed(1)(p));
  return new Color(1.3, 1.36, 1.5).multiplyScalar(mix(0.72, 1, (p.y - 0.1) / 0.6));
}
/** A wall's logs, hewn flat on both faces, no two of a tone. */
function logs(w: Wall): List {
  return wallLogs(w, LOG).map((l) => {
    const long = l.to - l.from;
    const g = new CylinderGeometry(R, R, long, 12, Math.max(1, Math.round(long / 0.4)));
    g.deleteAttribute("uv");
    const tone = 0.84 + 0.34 * hash3(l.y, l.at, 2);
    shaded(tint(g, tone), (_, n) => (Math.abs(n.y) > 0.9 ? 1.2 : 1));
    g.applyQuaternion(new Quaternion().setFromUnitVectors(V(0, 1, 0), l.axis === "x" ? V(1, 0, 0) : V(0, 0, 1)));
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const along = l.axis === "x" ? p.getX(i) : p.getZ(i);
      const across = l.axis === "x" ? p.getZ(i) : p.getX(i);
      const k = 1 + 0.07 * (hash3(Math.round(along * 5), l.y, l.at) - 0.5);
      const flat = Math.sign(across) * Math.min(Math.abs(across) * k, R * 0.8);
      // A little higher than its course, so that no light comes through between two.
      const y = p.getY(i) * k * 1.03;
      if (l.axis === "x") p.setXYZ(i, along, y, flat);
      else p.setXYZ(i, flat, y, along);
    }
    const mid = (l.from + l.to) / 2;
    return [l.axis === "x" ? "logsX" : "logsZ", shaded(l.axis === "x" ? g.translate(mid, l.y, l.at) : g.translate(l.at, l.y, mid), logColour)];
  });
}
const wall = (axis: "x" | "z", at: number, from: number, to: number, openings: Wall["openings"] = []): Wall => ({ axis, at, from, to, base: BASE, courses: COURSES, offset: axis === "x" ? 0.5 : 0, openings });
const [CROSS_TOP, LONG_TOP] = [BASE + (COURSES - 1) * LOG.rise + LOG.diameter, BASE + (COURSES - 0.5) * LOG.rise + LOG.diameter];
const WALLS = {
  back: wall("z", BACK, -LZ, LZ),
  // Logs beside the sauna's door and over it, and boards from there to the left wall, as in the plan.
  middle: wall("z", MID, -LZ, LZ, [{ from: SAUNA_DOOR.from - 0.1, to: IZ, bottom: 0, top: 1.8 }]),
  left: wall("x", LZ, BACK, MID, [{ ...PANE }]),
  right: wall("x", -LZ, BACK, MID, [{ ...SLIT }]),
} as const;

/** Upright boards along a wall's line, no two of a width, by turns a little forward and back. */
function uprights(axis: "x" | "z", at: number, from: number, to: number, bottom: number, top: number, seed: number, thick = 0.03): BufferGeometry[] {
  const list: BufferGeometry[] = [];
  for (let u = from, i = 0; u < to - 1e-3; i++) {
    let wide = 0.13 + 0.12 * hash3(i, seed, 1);
    if (to - u - wide < 0.07) wide = to - u;
    const c = at + (i % 2 ? 0.006 : -0.006);
    const [a, b] = [u - 0.002, u + wide - 0.004];
    const tone = 0.8 + 0.42 * hash3(i, seed, 2);
    list.push(tint(axis === "x" ? bar([a, bottom, c - thick / 2], [b, top, c + thick / 2], 1, 0) : bar([c - thick / 2, bottom, a], [c + thick / 2, top, b], 1, 0), tone));
    u += wide;
  }
  return list;
}
/** Boards of a wall of the smithy: grey outside and brown with soot inside. */
const smithyBoard = (g: BufferGeometry) => shaded(g, (p, n) => (n.z * Math.sign(p.z) > 0.5 ? new Color(1.5, 1.52, 1.55).multiplyScalar(mix(0.6, 1, (p.y - 0.15) / 0.5)) : new Color(1.35, 1.12, 0.88).multiplyScalar(dimmed(1)(p))));

/** Stones under a stretch of wall, and a beam or a filling behind them. */
function sill(axis: "x" | "z", at: number, from: number, to: number, high: number, seed: number): List {
  const list: List = [];
  put(list, "granite", tint(axis === "x" ? bar([from, 0, at - 0.06], [to, high + 0.08, at + 0.06]) : bar([at - 0.06, 0, from], [at + 0.06, high + 0.08, to]), 0.2));
  for (let s = from, i = 0; s < to - 0.08; i++) {
    const wide = Math.min(to - s, 0.26 + 0.34 * hash3(i, seed, 7));
    const h = high * (0.68 + 0.4 * hash3(seed, i, 1));
    const out = 0.13 + 0.05 * hash3(i, 2, seed);
    const [min, max]: [Point, Point] = axis === "x" ? [[s + 0.008, -0.08, at - out], [s + wide - 0.008, h, at + out]] : [[at - out, -0.08, s + 0.008], [at + out, h, s + wide - 0.008]];
    put(list, "granite", blockStone(min, max, [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], i * 3.1 + seed, 0.085));
    s += wide;
  }
  return list.map(([k, g]): List[number] => [k, shaded(g, (p) => (Math.abs(p.z) < IZ && p.x > BACK + 0.05 ? 0.5 : new Color(0.82, 0.86, 0.9)))]);
}

/** The board on edge that closes the eaves over a wall, up to the roof's underside. */
function closing(axis: "x" | "z", at: number, from: number, to: number, bottom: number): List {
  const quads: Point[][] = [];
  const n = Math.max(1, Math.round((to - from) / 0.15));
  for (let i = 0; i < n; i++) {
    const [a, b] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n];
    const top = (u: number) => Math.max(bottom, (axis === "x" ? under(u, at) : under(at, u)) - 0.012);
    // Round the front corners the roof comes down below the board: it ends there.
    if (top(a) - bottom < 0.005 || top(b) - bottom < 0.005) continue;
    for (const s of [-0.015, 0.015]) {
      const p = (u: number, y: number): Point => (axis === "x" ? [u, y, at + s] : [at + s, y, u]);
      quads.push(facing([p(a, bottom), p(b, bottom), p(b, top(b)), p(a, top(a))], axis === "x" ? [a, bottom, at] : [at, bottom, a]));
    }
    quads.push(axis === "x" ? facing([[a, top(a), at - 0.015], [b, top(b), at - 0.015], [b, top(b), at + 0.015], [a, top(a), at + 0.015]], [a, -9, at]) : facing([[at - 0.015, top(a), a], [at - 0.015, top(b), b], [at + 0.015, top(b), b], [at + 0.015, top(a), a]], [at, -9, a]));
  }
  return [[axis === "x" ? "boardsX" : "boardsZ", tint(polygons(quads), 0.62)]];
}

// The smithy's long sides: stones in front, boards behind them.

function smithySide(which: "left" | "right"): List {
  const s = which === "left" ? 1 : -1;
  const list: List = [["mortar", mortarOf(which)], ["granite", outerStones()[which]], ...innerStones(which), ...footing(which)];
  const line = s * (IZ + 0.075);
  const [a, b] = [MID + 0.24, STONE_END];
  list.push(...sill("x", s * (IZ + 0.1), a, b, 0.24, 40 + s));
  const high = STONE_TOP;
  if (which === "left") put(list, "boards", ...uprights("x", line, a, b, 0.2, high, 51).map(smithyBoard));
  else {
    put(list, "boards", ...[...uprights("x", line, a, SASH.from - 0.09, 0.2, high, 53), ...uprights("x", line, SASH.to + 0.09, b, 0.2, high, 55), ...uprights("x", line, SASH.from - 0.09, SASH.to + 0.09, SASH.top + 0.08, high, 57)].map(smithyBoard));
    // An old door leaf set in as the window: two tall panes over a panel, in a wide frame.
    const at = (x0: number, x1: number, y0: number, y1: number, d0: number, d1: number, tone: number) => put(list, "boards", smithyBoard(tint(bar([x0, y0, line + s * d0], [x1, y1, line + s * d1], 1, 0.04), tone)));
    const { from, to, bottom, top } = SASH;
    at(from - 0.1, from, 0.22, top + 0.1, -0.05, 0.045, 1.05);
    at(to, to + 0.1, 0.22, top + 0.1, -0.05, 0.045, 1.1);
    at(from, to, top, top + 0.1, -0.05, 0.045, 1);
    at(from, to, bottom - 0.12, bottom, -0.03, 0.035, 1.15);
    at(from, to, 0.24, 0.36, -0.03, 0.035, 0.95);
    at(from, to, 0.36, bottom - 0.12, -0.012, 0.012, 0.85);
    at(from + 0.1, to - 0.1, 0.46, bottom - 0.22, 0.012, 0.026, 1.05);
    const mid = (from + to) / 2;
    at(mid - 0.02, mid + 0.02, bottom, top, -0.012, 0.022, 1.1);
    at(from, to, bottom + 0.36, bottom + 0.39, -0.01, 0.018, 1.1);
  }
  // The frame behind them: posts, a rail and the plate, which runs on over the stones.
  const post = (x: number, w = 0.14) => put(list, "wood", shaded(bar([x, EARTH - 0.02, s * (IZ - 0.03)], [x + w, high + 0.02, s * (IZ + 0.07)], 0.75), dimmed()));
  for (const x of which === "left" ? [a, 0.95, b - 0.15] : [a, b - 0.15]) post(x);
  if (which === "left") put(list, "wood", shaded(bar([a, 1.24, s * (IZ - 0.015)], [b, 1.35, s * (IZ + 0.07)], 0.85), dimmed()));
  put(list, "logsX", tint(bar([a - 0.1, high, s * (IZ + 0.02)], [3.5, high + 0.1, s * (IZ + 0.16)]), 0.85));
  if (which === "left") list.push(...toolWall());
  return list;
}

/** What hangs on the left wall: hammers on a rail over the bellows, then a smith's apron, a coil of wire, old shoes and sickles on the stones. */
function toolWall(): List {
  const list: List = [];
  const z = IZ - 0.015;
  put(list, "dryWood", bar([1.12, 1.78, z - 0.05], [2.12, 1.85, z + 0.03], 0.8));
  for (const [i, x] of [1.2, 1.36, 1.55, 1.74, 1.9, 2.04].entries()) list.push(...hammer([x, 1.88 + 0.008 * (i % 2), z - 0.085], [0.03 * (i - 2) * 0.3, -1, 0.02], [0, 0, 1], 0.3 + 0.07 * (i % 3), 0.04 + 0.009 * ((i * 2) % 3)));
  // A board on three pegs driven into the joints.
  const [x0, x1, y] = [2.3, 3.95, 1.93];
  put(list, "dryWood", bar([x0, y, z - 0.06], [x1, y + 0.11, z - 0.02], 1.05));
  const peg = (x: number) => put(list, "iron", rod(V(x, y + 0.05, z - 0.04), V(x, y + 0.075, z - 0.13), 0.008, 5));
  for (const x of [2.46, 2.95, 3.4, 3.62, 3.84]) peg(x);
  // Wire in a coil.
  for (const [dy, r] of [[0, 0.19], [0.012, 0.175], [-0.01, 0.2], [0.02, 0.185]] as const) put(list, "iron", tint(ring([2.46 + dy, y - 0.12 - dy, z - 0.09 - dy], r, 0.006, [0.04, 0, -1], 2 * Math.PI, 0, 20), 1.1));
  // The leather apron, by its neck strap, in shallow folds.
  const folds = 10;
  const p = (i: number, t: number): Point => {
    const k = i / folds - 0.5;
    const half = mix(0.15, 0.29, ease(0.12, 0.42, t));
    return [2.95 + 2 * k * half, y - 0.06 - t * 0.98 - (t > 0.99 ? 0.05 * Math.abs(k) : 0), z - 0.075 - 0.025 * Math.sin(i * 1.9) * t - 0.02 * t];
  };
  const quads: Point[][] = [];
  const steps = [0, 0.14, 0.3, 0.55, 0.8, 1];
  for (let i = 0; i < folds; i++) for (let j = 0; j + 1 < steps.length; j++) quads.push([p(i + 1, steps[j + 1]!), p(i, steps[j + 1]!), p(i, steps[j]!), p(i + 1, steps[j]!)]);
  put(list, "leather", shaded(polygons(quads), (q) => new Color(0.7, 0.8, 0.86).multiplyScalar(0.95 - 0.3 * ease(y - 0.5, y - 1, q.y))));
  for (const s of [-1, 1]) put(list, "leather", tint(rod(V(2.95 + s * 0.13, y - 0.07, z - 0.08), V(2.95, y + 0.07, z - 0.12), 0.009, 4), 0.8));
  // Shoes on nails, and two sickles that wait for an edge.
  for (const [i, x] of [3.32, 3.4, 3.48].entries()) put(list, "iron", horseshoe([x, y - 0.02 - 0.05 * (i % 2), z - 0.1 - 0.012 * i], [0, 0, -1], 0.1 * (i - 1)));
  for (const [x, k] of [[3.62, 1], [3.84, 1.3]] as const) {
    put(list, "iron", tint(ring([x, y - 0.13, z - 0.09], 0.15, 0.009, [0, 0, -1], 1.15 * Math.PI, -0.15 * Math.PI, 14), 1.4 * k));
    put(list, "dryWood", tint(rod(V(x - 0.13, y - 0.2, z - 0.09), V(x - 0.15, y - 0.35, z - 0.09), 0.014, 6), 1.2));
  }
  return list;
}

function frontWall(): List {
  const list: List = [["mortar", mortarOf("front")], ["granite", outerStones().front], ...innerStones("front"), ...footing("front")];
  // Thick posts through the wall, a lintel, and a stone sill worn level.
  const [x0, x1] = [X1 - 0.03, OX + 0.02];
  for (const [i, z] of [DOOR.from - POST, DOOR.to].entries()) put(list, "boards", bar([x0, 0, z - (i ? 0 : 0.01)], [x1, DOOR.top + 0.02, z + POST + (i ? 0.01 : 0)], 1.25));
  put(list, "boardsZ", bar([x0 - 0.01, DOOR.top, DOOR.from - POST - 0.12], [x1 + 0.012, GAP.top + 0.005, DOOR.to + POST + 0.12], 1.1));
  // Strips the shut leaves lie against.
  put(list, "boardsZ", bar([DOOR.at + 0.045, DOOR.top - 0.06, DOOR.from], [DOOR.at + 0.12, DOOR.top + 0.01, DOOR.to], 0.8));
  for (const [z, s] of [[DOOR.from, 1], [DOOR.to, -1]] as const) put(list, "boards", bar([DOOR.at + 0.045, DOOR.bottom, z], [DOOR.at + 0.12, DOOR.top - 0.06, z + s * 0.045], 0.8));
  const joints = [DOOR.from, 0.1, 0.52, 0.86, DOOR.to];
  for (let i = 0; i < 4; i++) put(list, "granite", blockStone([X1 - 0.02, -0.1, joints[i]! + 0.006], [OX + 0.1 + 0.06 * hash3(i, 1, 1), DOOR.bottom + 0.004 * i, joints[i + 1]! - 0.006], [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], i + 3, 0.03));
  put(list, "logsZ", tint(bar([X1 + 0.02, STONE_TOP, -1.75], [X1 + 0.18, STONE_TOP + 0.1, 1.75]), 0.85));
  return list;
}

// The wall between the smithy and the sauna, and the boards between the sauna's rooms.

/** A low door's posts and lintel. */
function frame(d: Panel, thick: number, tone: number): List {
  const list: List = [];
  const at = (u0: number, u1: number, y0: number, y1: number, w = thick): BufferGeometry => (d.axis === "z" ? bar([d.at - w, y0, u0], [d.at + w, y1, u1], tone) : bar([u0, y0, d.at - w], [u1, y1, d.at + w], tone));
  put(list, "wood", at(d.from - 0.1, d.from, 0.05, d.top + 0.09), at(d.to, d.to + 0.1, 0.05, d.top + 0.09), at(d.from, d.to, d.top, d.top + 0.09, thick - 0.006), at(d.from, d.to, 0.02, d.bottom, thick - 0.004));
  return list.map(([s, g]): List[number] => [s, shaded(g, (p) => (p.x < MID ? 1.3 * steamed(p) : dimmed()(p)))]);
}
function middleWall(): List {
  const list: List = [...logs(WALLS.middle), ...frame(SAUNA_DOOR, R + 0.02, 1), ...sill("z", MID, -LZ, SAUNA_DOOR.from - 0.1, 0.16, 61), ...sill("z", MID, SAUNA_DOOR.to + 0.1, LZ, 0.1, 63)];
  // Two skins of boards, wide and pale towards the smithy.
  const [a, b] = [SAUNA_DOOR.to + 0.1, IZ + 0.02];
  put(list, "boards", ...uprights("z", X0 - 0.03, a, b, 0.1, 1.85, 65).map((g) => shaded(g, (p) => new Color(1.9, 1.55, 1.15).multiplyScalar(dimmed()(p)))));
  put(list, "boards", ...uprights("z", SX1 + 0.03, a, b, 0.1, 1.85, 67).map((g) => shaded(g, (p) => 1.3 * steamed(p))));
  put(list, "earth", tint(bar([SX1 + 0.05, 0.08, a], [X0 - 0.05, 1.8, b]), 0.25));
  // Hoops and an ox-bow of iron on the logs over them, and a chain on the logs beside the door.
  const x = X0 + 0.015;
  put(list, "iron", rod(V(x - 0.06, 1.99, 0.12), V(x + 0.09, 2.01, 0.12), 0.01, 5), rod(V(x - 0.06, 1.75, -1.85), V(x + 0.09, 1.77, -1.85), 0.01, 5));
  for (const [r, d] of [[0.3, 0.02], [0.24, 0.035], [0.2, 0.05]] as const) put(list, "iron", tint(ring([x + d, 2.0 - r, 0.12 + 0.02 * (r - 0.25)], r, 0.009, [1, 0, 0.05], 2 * Math.PI, 0, 22), 1.15));
  for (let i = 0; i < 26; i++) {
    const t = i / 25 - 0.5;
    const [cy, cz] = [1.2 + 2.2 * t * t, -1.85 + t * 0.34];
    put(list, "iron", tint(ring([x + 0.05, cy, cz], 0.024, 0.006, i % 2 ? [1, 0, 0.2] : [0.2, 0.4, 1], 2 * Math.PI, 0, 6), 1.2));
  }
  return list;
}
function partition(): List {
  const list: List = [...frame(STEAM_DOOR, 0.055, 1.1)];
  const tops = CEILING + 0.02;
  const colour = (g: BufferGeometry) => shaded(g, (p) => new Color(1.5, 1.3, 1.05).multiplyScalar(steamed(p)));
  put(list, "boards", ...[...uprights("x", PART, SX0 - 0.02, STEAM_DOOR.from - 0.1, 0.06, tops, 71, 0.045), ...uprights("x", PART, STEAM_DOOR.to + 0.1, SX1 + 0.02, 0.06, tops, 73, 0.045), ...uprights("x", PART, STEAM_DOOR.from - 0.1, STEAM_DOOR.to + 0.1, STEAM_DOOR.top + 0.08, tops, 75, 0.045)].map(colour));
  // Pegs on the front room's side, two towels on them and a whisk.
  const z = PART - 0.03;
  for (const x of [-3.85, -3.55, -3.25, -2.95, -2.65]) put(list, "wood", tint(rod(V(x, 1.62, z + 0.02), V(x, 1.66, z - 0.15), 0.014, 6), 1.1));
  towel(list, [-3.55, 1.655, z - 0.1], "x", 0.3, 0.66, 1);
  towel(list, [-2.95, 1.655, z - 0.1], "x", 0.28, 0.5, 0.9);
  whisk(list, [-3.25, 1.63, z - 0.1], [0.02, -1, 0], 17, 0.46);
  return list;
}

/** A small window's frame through the logs, without glass, and with one bar. */
function smallWindow(w: { from: number; to: number; bottom: number; top: number }, side: 1 | -1, barred: boolean): List {
  const list: List = [];
  const { from, to, bottom, top } = w;
  const at = (x0: number, x1: number, y0: number, y1: number, d0: number, d1: number, tone = 1) => put(list, "boards", shaded(bar([x0, y0, side * (LZ + d0)], [x1, y1, side * (LZ + d1)], tone, 0.05), (p, n) => (n.z * side < -0.5 || Math.abs(p.z) < LZ - 0.02 ? 0.6 : 1.5)));
  for (const [a, b] of [[from - 0.07, from + 0.015], [to - 0.015, to + 0.07]] as const) at(a, b, bottom - 0.05, top + 0.06, -R - 0.012, R + 0.02);
  at(from - 0.09, to + 0.09, top - 0.012, top + 0.08, -R - 0.016, R + 0.028);
  at(from - 0.1, to + 0.1, bottom - 0.08, bottom + 0.012, -R - 0.02, R + 0.045);
  const mid = (from + to) / 2;
  if (barred) at(mid - 0.013, mid + 0.013, bottom, top, 0, 0.03);
  return list;
}

function saunaSide(side: 1 | -1): List {
  const list: List = [...logs(side > 0 ? WALLS.left : WALLS.right), ...sill("x", side * LZ, BACK - 0.2, MID + 0.2, 0.3, 80 + side), ...(side > 0 ? smallWindow(PANE, 1, true) : smallWindow(SLIT, -1, false))];
  return list;
}
const saunaBack = (): List => [...logs(WALLS.back), ...sill("z", BACK, -LZ - 0.1, LZ + 0.1, 0.18, 85)];

// The ground and the floors.

/** Stamped earth, black round the forge, with stones let into it inside the door, as in the plan from Veelikse. */
function smithyFloor(): List {
  const list: List = [];
  const [nx, nz] = [24, 26];
  const [xa, xb, za, zb] = [X0 - 0.04, X1 + 0.03, -IZ - 0.08, IZ + 0.08];
  const p = (i: number, j: number): Point => [xa + ((xb - xa) * i) / nx, EARTH + 0.016 * (hash3(i, j, 3) - 0.75), za + ((zb - za) * j) / nz];
  const quads: Point[][] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) quads.push([p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)]);
  const skin = polygons(quads);
  put(list, "earth", shaded(tint(skin, 1), (q) => {
    const near = clamp(1 - Math.hypot(q.x - 0.9, q.z - 0.3) / 2.6);
    const trodden = clamp(1 - Math.abs(q.z - 0.3 + (4 - q.x) * 0.25) / 1.2) * 0.25;
    const t = 0.78 + trodden - 0.42 * near + 0.1 * (hash3(Math.round(q.x * 6), 1, Math.round(q.z * 6)) - 0.5);
    return new Color(t, t * (1 - 0.01 * near), t * (1 + 0.08 * near));
  }));
  const [cx, cz] = [X1 + 0.1, 0.42];
  const paved = (x: number, z: number) => Math.hypot((x - cx) / 1.25, (z - cz) / 1.15) < 1 - 0.14 * Math.sin(Math.atan2(z - cz, x - cx) * 5 + 1) && x < X1 + 0.02;
  put(list, "granite", shaded(stones((u, y, w) => [u, EARTH + w, y], { from: 2.7, to: X1 + 0.02, bottom: -1, high: 1.8 }, { large: [0.12, 0.22], tries: [60, 26, 0], out: 0.016, bevel: true, joint: 0.008 }, 111, paved), () => 0.74));
  // Scale off the hot iron round the anvil, and crumbs of coal between the crib and the forge.
  const flecks = (count: number, c: readonly [number, number], spread: number, coal: boolean, seed: number) => {
    for (let i = 0; i < count; i++) {
      const [a, d] = [hash3(i, seed, 1) * 2 * Math.PI, Math.sqrt(hash3(i, seed, 2)) * spread];
      const [x, z] = [c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d];
      if (z > FORGE.z0 - 0.03 && x < FORGE.x1 + 0.03) continue;
      const s = (coal ? 0.024 : 0.018) * (0.5 + hash3(i, seed, 3));
      if (coal) put(list, "soot", lump([x, EARTH + s * 0.25, z], s, 1.2 + 1.4 * hash3(i, seed, 5), i + seed, 0.7));
      else {
        const q = (k: number): Point => [x + Math.cos(a + k * 2.1) * s, EARTH + 0.006 + 0.004 * k, z + Math.sin(a + k * 2.1) * s];
        put(list, "iron", tint(polygons([facing([q(0), q(1), q(2)], [x, -5, z])]), 0.9 + 1.5 * hash3(i, seed, 4)));
      }
    }
  };
  flecks(110, [ANVIL.x, ANVIL.z], 0.8, false, 3);
  flecks(50, [0.7, 0.35], 0.75, true, 5);
  flecks(34, [CRIB.x0 + 0.3, CRIB.z0 - 0.15], 0.5, true, 9);
  // Two flat stones before the door.
  for (const [i, [x, z, w, d]] of ([[4.66, -0.2, 0.55, 0.62], [4.7, 0.5, 0.6, 0.56], [5.35, 0.12, 0.5, 0.6]] as const).entries()) put(list, "granite", blockStone([x, -0.12, z], [x + w, 0.03 + 0.012 * hash3(i, 1, 1), z + d], [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], i * 5.1, 0.11));
  return list;
}
/** Long boards on the earth, dark and wet in the steam room. */
function saunaFloor(): List {
  const list: List = [["planksX", tint(bar([SX0 - 0.05, 0, -IZ - 0.05], [SX1 + 0.05, FLOOR - 0.03, IZ + 0.05]), 0.25)]];
  for (let z = -IZ, i = 0; z < IZ - 1e-3; i++) {
    const wide = Math.min(IZ - z, 0.17 + 0.1 * hash3(i, 9, 1));
    const cut = -2.4 + 1.1 * (hash3(i, 9, 2) - 0.5);
    for (const [a, b, k] of [[SX0, cut, 1], [cut + 0.006, SX1, 2]] as const) put(list, "planksX", tint(bar([a, FLOOR - 0.035, z + 0.004], [b, FLOOR - 0.004 * hash3(i, 9, k), z + wide - 0.004], 1, 0), (z + wide / 2 > PART ? 0.5 : 0.78) * (0.82 + 0.36 * hash3(i, 9, 3 + k))));
    z += wide;
  }
  return list;
}

/** The sauna's ceiling of thin poles on one beam, black below, with earth and moss heaped on it. */
function ceiling(): List {
  const list: List = [];
  const r = 0.055;
  const n = Math.round((SX1 - SX0) / 0.108);
  for (let i = 0; i <= n; i++) {
    const x = SX0 + ((SX1 - SX0) * i) / n;
    const g = tint(rod(V(x, CEILING + r, -IZ - 0.02), V(x, CEILING + r, IZ + 0.02), r * (0.94 + 0.12 * hash3(i, 1, 4)), 6), 0.85 + 0.3 * hash3(i, 2, 4));
    put(list, "logsZ", shaded(g, (_, m) => (m.y > 0.1 ? 0.6 : 0.24)));
  }
  put(list, "logsX", shaded(tint(rod(V(SX0, CEILING - 0.07, 1.25), V(SX1, CEILING - 0.07, 1.25), 0.075, 9), 1), () => 0.26));
  const [nx, nz] = [12, 20];
  const p = (i: number, j: number): Point => [SX0 + ((SX1 - SX0) * i) / nx, CEILING + 0.13 + 0.035 * hash3(i, j, 6), -IZ + (2 * IZ * j) / nz];
  const quads: Point[][] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) quads.push([p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)]);
  put(list, "earth", shaded(tint(polygons(quads), 1), (q) => {
    const t = 0.6 + 0.3 * hash3(Math.round(q.x * 3), 4, Math.round(q.z * 3));
    return hash3(Math.round(q.x * 1.6), 5, Math.round(q.z * 1.6)) > 0.6 ? new Color(t * 0.78, t * 0.92, t * 0.6) : t;
  }));
  return list;
}

// The forge.

/** The booth's outer sides, the top of its hearth, the foot and top of the beam across its mouth, and where its hood ends. */
const FORGE = { x0: -0.1, x1: 1.35, z0: 0.75, z1: 1.95, hearth: 0.78, beam: 1.68, hood: 1.85, top: 2.48 } as const;
const CHEEK = 0.2;
const FIRE = { x: 0.68, z: 1.3 } as const;
/** The chimney, from the hood up through the roof's left slope. */
const STACK = { x0: 0.32, x1: 0.93, z0: 1.18, z1: 1.68, top: 4.86 } as const;
/** How far in from the chimney's sides its hole begins. */
const HOLE = 0.13;
/** The forge's smoke leaves by the hole between its bricks. */
const SMOKE: SmokeOutlet = { at: [(STACK.x0 + STACK.x1) / 2, STACK.top, (STACK.z0 + STACK.z1) / 2], size: [STACK.x1 - STACK.x0 - 2 * HOLE, STACK.z1 - STACK.z0 - 2 * HOLE] };
const ASH = { from: 0.35, to: 0.86, top: 0.4 } as const;

function forge(): List {
  const list: List = [];
  const { x0, x1, z0, z1, hearth, beam, hood, top } = FORGE;
  const base = hearth - 0.1;
  const front: WallFrame = (u, y, w) => [u, y, z0 - w];
  const right: WallFrame = (u, y, w) => [x1 + w, y, u];
  const left: WallFrame = (u, y, w) => [x0 - w, y, u];
  // The hearth: fieldstones round a filling, with a square hole for the ash under a long stone.
  const clay = "#a08a70";
  put(list, "mortar", tint(mortarWall(front, x0, x1, 0, base, 0.5, [{ from: ASH.from, to: ASH.to, bottom: 0, top: () => ASH.top }]), clay), tint(bar([x0, 0, z0 + 0.5], [x1, base, z1], 1, 0), clay));
  const laid: Laying = { large: [0.12, 0.23], tries: [80, 50, 60], out: 0.035, bevel: true, joint: 0.004, chips: 0.6 };
  const dark = (g: BufferGeometry) => shaded(g, (p) => 0.82 * (1 - 0.5 * ease(0.35, 0.75, p.y) * ease(0.8, 0.1, Math.abs(p.x - FIRE.x))));
  put(list, "granite", ...[
    stones(front, { from: x0, to: x1, bottom: EARTH - 0.03, high: base }, laid, 121, (u, y) => u < ASH.from - 0.015 || u > ASH.to + 0.015 || y > ASH.top + 0.15),
    stones(right, { from: z0, to: z1, bottom: EARTH - 0.03, high: base }, laid, 123),
    stones(left, { from: z0, to: z1, bottom: EARTH - 0.03, high: base }, laid, 125),
    blockStone([ASH.from - 0.12, ASH.top, z0 - 0.045], [ASH.to + 0.14, ASH.top + 0.14, z0 + 0.12], [[0, 0, -1], [0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0]], 7, 0.03),
  ].map(dark));
  put(list, "soot", bar([ASH.from - 0.01, EARTH - 0.02, z0 + 0.47], [ASH.to + 0.01, ASH.top + 0.01, z0 + 0.51]));
  for (let i = 0; i < 34; i++) put(list, "soot", lump([ASH.from + 0.05 + 0.41 * hash3(i, 7, 3), EARTH + 0.015 + 0.09 * hash3(i, 7, 2) * hash3(i, 7, 5), z0 + 0.03 + 0.38 * hash3(i, 7, 1)], 0.034, 1.4 + 3.4 * hash3(i, 7, 4), i + 500));

  // A course of brick on edge round the hearth's rim.
  const rim = 0.035;
  for (const [n, at, seed] of [[Math.round((x1 - x0 + 2 * rim) / 0.125), "front", 1], [Math.round((z1 - z0) / 0.125), "right", 2], [Math.round((z1 - z0) / 0.125), "left", 3]] as const)
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i + 0.03) / n, (i + 0.97) / n];
      const tone = brick(i * 2.7 + seed * 31);
      const y = hearth + 0.006 * hash3(i, seed, 1);
      const g = at === "front" ? bar([mix(x0 - rim, x1 + rim, a), base, z0 - rim], [mix(x0 - rim, x1 + rim, b), y, z0 + 0.2], 1, 0) : at === "right" ? bar([x1 - 0.1, base, mix(z0 + 0.2, z1, a)], [x1 + rim, y, mix(z0 + 0.2, z1, b)], 1, 0) : bar([x0 - rim, base, mix(z0 + 0.2, z1, a)], [x0 + 0.1, y, mix(z0 + 0.2, z1, b)], 1, 0);
      put(list, "brick", shaded(tint(g, 1), (p) => tone.clone().multiplyScalar(at === "front" ? mix(0.35, 1, Math.abs(p.x - FIRE.x) / 0.8) : 0.9)));
    }
  put(list, "soot", tint(bar([x0 + 0.05, base, z0 + 0.19], [x1 - 0.05, hearth + 0.003, z1 - 0.05], 1, 0), 1.5));

  // The cheeks and the back, of brick, with a small square hole for the poker's rest in each cheek.
  const wide = "#8f7a66";
  put(list, "mortar", tint(bar([x0, hearth, z0], [x0 + CHEEK, hood, z1], 1, 0), wide), tint(bar([x1 - CHEEK, hearth, z0], [x1, hood, z1], 1, 0), wide), tint(bar([x0 + CHEEK, hearth, z1 - 0.16], [x1 - CHEEK, hood, z1], 1, 0), wide));
  const burnt = (p: { x: number; y: number }) => clamp(1.1 - 0.5 * Math.hypot(p.x - FIRE.x, p.y - 1.35));
  const inside = { bottom: hearth, top: hood };
  put(list, "brick",
    bricks((u, y, w) => [u, y, z1 - 0.16 - w], { from: () => x0 + CHEEK, to: () => x1 - CHEEK, ...inside, soot: (u, y) => burnt({ x: u, y }) }, 131),
    bricks((u, y, w) => [x0 + CHEEK + w, y, u], { from: () => z0, to: () => z1 - 0.16, ...inside, soot: (_, y) => 0.55 + 0.25 * (y - hearth) }, 133),
    bricks((u, y, w) => [x1 - CHEEK - w, y, u], { from: () => z0, to: () => z1 - 0.16, ...inside, soot: (_, y) => 0.55 + 0.25 * (y - hearth) }, 135),
    bricks(right, { from: () => z0, to: () => z1, bottom: hearth, top: hood, soot: (u, y) => 0.1 + 0.2 * (y - hearth) + 0.15 * clamp(1 - (u - z0) * 3) }, 137),
  );
  // Its left side faces the wall and is seen from no room: plain.
  put(list, "brick", tint(bar([x0 - 0.008, hearth, z0], [x0 + 0.02, hood, z1], 1, 0), 0.75));
  for (const [a, seed] of [[x0, 141], [x1 - CHEEK, 143]] as const) {
    const [n0, n1] = [a + 0.05, a + CHEEK - 0.05];
    const hole = (u: number, y: number) => u < n0 - 0.004 || u > n1 + 0.004 || y < 1.13 || y > 1.25;
    put(list, "brick", bricks(front, { from: () => a, to: () => a + CHEEK, bottom: hearth, top: beam, free: hole, soot: (_, y) => 0.12 + 0.45 * clamp((y - 1) / 0.7) }, seed));
    put(list, "soot", polygons([facing([[n0, 1.13, z0 - 0.003], [n1, 1.13, z0 - 0.003], [n1, 1.25, z0 - 0.003], [n0, 1.25, z0 - 0.003]], [a, 1.2, 9])]));
  }

  // The beam across its mouth, longer than the forge is wide, and an iron rod under it for the tongs.
  put(list, "wood", shaded(bar([x0 - 0.24, beam, z0 - 0.09], [x1 + 0.22, hood, z0 + 0.1], 1, 0), (p) => 0.95 - 0.5 * clamp(1 - Math.abs(p.x - FIRE.x) / 0.9)));
  put(list, "wood", shaded(bar([x0 + 0.4, beam - 0.001, z0 - 0.092], [x1 - 0.35, hood + 0.001, z0 + 0.09], 1, 0), () => 0.5));
  const hung = { y: beam + 0.02, z: z0 - 0.15 } as const;
  put(list, "iron", tint(rod(V(x0 - 0.1, hung.y, hung.z), V(x1 + 0.1, hung.y, hung.z), 0.01, 6), 1.2));
  for (const x of [x0 - 0.05, FIRE.x + 0.1, x1 + 0.05]) put(list, "iron", rod(V(x, hung.y, hung.z), V(x, hung.y + 0.05, z0 - 0.08), 0.009, 5));
  for (const [i, x] of [x0 - 0.02, x0 + 0.1, x1 - 0.32, x1 - 0.18, x1 - 0.05].entries())
    for (const [s, g] of tongs([0, 0, 0], 0.36 + 0.12 * hash3(i, 1, 4), i)) put(list, s, g.rotateY(Math.PI / 2 + 0.15 * (hash3(i, 5, 5) - 0.5)).translate(x, hung.y + 0.012, hung.z - 0.012));
  // A flat bar with holes for bending nails, hung beside them, as in the drawing from Karula.
  put(list, "iron", tint(bar([x0 + 0.2, hung.y - 0.42, hung.z - 0.012], [x0 + 0.245, hung.y + 0.01, hung.z - 0.002], 1, 0), 1.3));

  // The hood: clay over laths, smooth and smoked, drawn in to the chimney.
  const low = [x0 - 0.03, x1 + 0.03, z0 - 0.06, z1 + 0.02] as const;
  const high = [STACK.x0 - 0.02, STACK.x1 + 0.02, STACK.z0 - 0.02, STACK.z1 + 0.02] as const;
  // It bends: steeper towards the top.
  const at = (t: number, inset: number): Point[] => {
    const k = 1 - (1 - t) ** 1.35;
    const [a, b, c, d] = low.map((q, i) => mix(q, high[i]!, k) + (i % 2 ? -inset : inset)) as [number, number, number, number];
    const y = mix(hood, top, t);
    return [[a, y, d], [b, y, d], [b, y, c], [a, y, c]];
  };
  const shell = (inset: number, turnedIn: boolean) => {
    const quads: Point[][] = [];
    const [rows, cols] = [6, 6];
    for (let j = 0; j < rows; j++) {
      const [lo, hi] = [at(j / rows, inset), at((j + 1) / rows, inset)];
      for (let i = 0; i < 4; i++)
        for (let k = 0; k < cols; k++) {
          const e = (r: Point[], t: number): Point => [0, 1, 2].map((q) => mix(r[i]![q]!, r[(i + 1) % 4]![q]!, t)) as Point;
          const q = facing([e(lo, k / cols), e(lo, (k + 1) / cols), e(hi, (k + 1) / cols), e(hi, k / cols)], [FIRE.x, 2.1, 1.35]);
          quads.push(turnedIn ? q.reverse() : q);
        }
    }
    return polygons(quads);
  };
  put(list, "mortar", shaded(tint(shell(0, false), 1.25), (p) => {
    const smoke = p.z < 1.1 ? ease(0.75, 0.1, Math.abs(p.x - FIRE.x)) * ease(2.5, 1.9, p.y) : 0.15;
    return (0.92 + 0.16 * hash3(Math.round(p.x * 7), Math.round(p.y * 9), Math.round(p.z * 7))) * (1 - 0.55 * smoke);
  }));
  put(list, "soot", shell(0.05, true));
  put(list, "soot", polygons([facing(at(0.96, 0.05), [FIRE.x, 0, 1.4])]));
  const [a, b] = [at(1, 0), at(1, 0.05)];
  put(list, "mortar", tint(polygons([0, 1, 2, 3].map((i) => facing([a[i]!, a[(i + 1) % 4]!, b[(i + 1) % 4]!, b[i]!], [FIRE.x, 0, 1.4]))), 0.55));

  // The fire: coals heaped round embers, low flames, the bellows' iron mouth, and a bar heating in it.
  put(list, "iron", rod(V(x1 - CHEEK + 0.02, hearth + 0.12, FIRE.z), V(FIRE.x + 0.3, hearth + 0.075, FIRE.z), 0.04, 8, 0.03));
  const heap = (x: number, z: number) => 0.17 * Math.exp(-(((x - FIRE.x) / 0.32) ** 2) - ((z - FIRE.z) / 0.3) ** 2) + 0.012;
  for (let i = 0; i < 130; i++) {
    const [x, z] = [mix(x0 + CHEEK + 0.04, x1 - CHEEK - 0.04, hash3(i, 5, 1)), mix(z0 + 0.22, z1 - 0.2, hash3(i, 5, 2))];
    const d = Math.hypot(x - FIRE.x, z - FIRE.z);
    if (d < 0.17 || (d > 0.42 && hash3(i, 5, 3) > 0.6)) continue;
    put(list, "soot", lump([x, hearth + heap(x, z), z], 0.03 + 0.024 * hash3(i, 5, 4), 1.1 + 1.6 * hash3(i, 5, 6), i));
  }
  for (let i = 0; i < 48; i++) {
    const [t, d] = [i * 2.4, 0.22 * Math.sqrt(i / 48)];
    const [x, z] = [FIRE.x + Math.cos(t) * d, FIRE.z + Math.sin(t) * d];
    put(list, "embers", lump([x, hearth + heap(x, z) - 0.01 + 0.012 * hash3(i, 6, 1), z], 0.034, 0.45 + 0.75 * hash3(i, 6, 2) * (1.2 - d * 3), i + 300));
  }
  for (const [i, [x, z, h]] of ([[0.01, 0.02, 0.18], [-0.08, -0.03, 0.12], [0.07, -0.06, 0.13], [-0.02, 0.09, 0.1], [0.09, 0.06, 0.08]] as const).entries())
    put(list, i % 2 ? "embers" : "flame", tint(rod(V(FIRE.x + x, hearth + 0.15, FIRE.z + z), V(FIRE.x + x - 0.015 * (i - 2), hearth + 0.17 + h, FIRE.z + z + 0.01), 0.026, 5, 0.002), 0.95));
  const [near, far] = [V(FIRE.x - 0.12, hearth + 0.06, z0 - 0.08), V(FIRE.x - 0.02, hearth + 0.17, FIRE.z - 0.04)];
  const part = (k: number) => near.clone().lerp(far, k);
  put(list, "iron", tint(rod(part(-0.35), part(0.7), 0.012, 6), 1));
  put(list, "embers", rod(part(0.7), part(1), 0.0125, 6));
  return list;
}
/** A colour for one brick: brown-red, burnt dark, or pale with lime. */
function brick(seed: number): Color {
  const by = 0.86 + 0.34 * hash3(seed, 4.5, 0.5);
  const r = hash3(seed, 1.5, 2.5);
  return r > 0.86 ? new Color(1.5 * by, 1.36 * by, 1.24 * by) : r < 0.14 ? new Color(0.92 * by, 0.7 * by, 0.66 * by) : new Color(1.5 * by, 0.98 * by, 0.8 * by);
}

/** The chimney from the hood's top up through the roof, square and plain, with lime where the covering meets it. */
function chimney(): List {
  const { x0, x1, z0, z1, top } = STACK;
  const list: List = [["mortar", tint(bar([x0, FORGE.top + 0.02, z0], [x1, top, z1], 1, 0), 0.9)]];
  const soot = (_: number, y: number) => 0.5 * clamp((y - top + 0.5) / 0.6);
  const over = (z: number) => under(0.6, z) + 0.1;
  const faces: [WallFrame, number, number, number][] = [[(u, y, w) => [u, y, z0 - w], x0, x1, over(z0)], [(u, y, w) => [u, y, z1 + w], x0, x1, over(z1)], [(u, y, w) => [x1 + w, y, u], z0, z1, over(z1)], [(u, y, w) => [x0 - w, y, u], z0, z1, over(z1)]];
  for (const [i, [f, a, b, foot]] of faces.entries()) put(list, "brick", bricks(f, { from: () => a, to: () => b, bottom: foot - 0.1, top: top - 2 * BRICK.rise, soot }, 151 + i * 3), bricks((u, y, w) => f(u, y, w + 0.035), { from: () => a - 0.035, to: () => b + 0.035, bottom: top - 2 * BRICK.rise, top, soot }, 171 + i * 3));
  put(list, "mortar", tint(bar([x0 - 0.034, top - 2 * BRICK.rise, z0 - 0.034], [x1 + 0.034, top - 0.004, z1 + 0.034], 1, 0), 0.7));
  put(list, "soot", bar([x0 + HOLE, top - 0.05, z0 + HOLE], [x1 - HOLE, top + 0.004, z1 - HOLE]));
  const m = 0.09;
  const [y0, y1] = [over(z0) + 0.02, over(z1) + 0.02];
  const p = (ROOF.ridge - ROOF.eave) / ROOF.half;
  const skirt: Point[][] = [
    [[x0 - m, y0 + m * p, z0 - m], [x1 + m, y0 + m * p, z0 - m], [x1, y0 + 0.13, z0 - 0.012], [x0, y0 + 0.13, z0 - 0.012]],
    [[x0 - m, y1 - m * p, z1 + m], [x1 + m, y1 - m * p, z1 + m], [x1, y1 + 0.08, z1 + 0.012], [x0, y1 + 0.08, z1 + 0.012]],
    ...([[x0, -1], [x1, 1]] as const).map(([x, s]): Point[] => [[x + s * m, y0 + m * p, z0 - m], [x + s * m, y1 - m * p, z1 + m], [x + s * 0.012, y1 + 0.08, z1], [x + s * 0.012, y0 + 0.13, z0]]),
  ];
  put(list, "mortar", tint(polygons(skirt.map((q) => facing(q, [(x0 + x1) / 2, 2.4, (z0 + z1) / 2]))), 1.35));
  return list;
}

// The bellows: long, on two bars between the forge and a trestle, as in the stone smithy from Pulga.

const BELLOWS = { nose: FORGE.x1 + 0.17, tail: 2.92, z: 1.36, half: 0.43, y: 0.98 } as const;
function bellows(): List {
  const list: List = [];
  const { nose, tail, z, half, y } = BELLOWS;
  const share = (x: number) => clamp((x - nose) / (tail - nose));
  // From above: straight sides that open from the snout, and a tail cut off round.
  const plan = (t: number) => half * (0.24 + 0.76 * Math.min(1, t / 0.72)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.8) / 0.2) ** 3));
  const ts = [0, 0.2, 0.4, 0.58, 0.72, 0.85, 0.94, 0.985];
  // From the tail, so that its first three points don't lie in one line.
  const side = (s: 1 | -1) => ts.map((t): [number, number] => [nose + (tail - nose) * t, z + s * plan(t)]);
  const round = [...side(1), ...side(-1).reverse()];
  const rim = [...round.slice(6), ...round.slice(0, 6)];
  const levels = [(x: number) => y - 0.05 - 0.3 * share(x), () => y, (x: number) => y + 0.05 + 0.27 * share(x)] as const;
  for (const [i, level] of levels.entries()) {
    const [up, down] = [0.017, -0.017].map((d) => rim.map(([a, b]): Point => [a, level(a) + d, b])) as [Point[], Point[]];
    const c: Point = [2.3, level(2.3), z];
    put(list, "dryWood", tint(polygons([facing(up, [c[0], -9, c[2]]), facing(down, [c[0], 9, c[2]]), ...rim.map((_, k) => { const j = (k + 1) % rim.length; return facing([down[k]!, down[j]!, up[j]!, up[k]!], c); })]), [0.7, 0.85, 1.0][i]!));
  }
  // Leather between them, in four deep folds, with a row of nails.
  for (const [lo, hi] of [[levels[0], levels[1]], [levels[1], levels[2]]] as const) {
    const steps = 6;
    const spot = (i: number, k: number): Point => {
      const [a, b] = rim[i % rim.length]!;
      const inset = k % 2 ? 0.07 * Math.min(1, 0.2 + share(a)) : -0.004;
      const [dx, dz] = [a - 2.2, b - z];
      const d = Math.hypot(dx * 0.6, dz) || 1;
      return [a - ((dx * 0.6) / d) * inset, mix(lo(a), hi(a), k / steps), b - (dz / d) * inset];
    };
    for (let k = 0; k < steps; k++) put(list, "leather", tint(polygons(rim.map((_, i) => facing([spot(i, k), spot(i + 1, k), spot(i + 1, k + 1), spot(i, k + 1)], [2.2, spot(i, k)[1] + (k % 2 ? -0.02 : 0.02), z]))), k % 2 ? 1.1 : 0.72));
    for (const [i, [a, b]] of rim.entries()) if (a > nose + 0.2 && i % 2) put(list, "iron", tint(block([0.018, 0.018, 0.018], [a, hi(a), b + Math.sign(b - z) * 0.006]), 1.6));
  }
  for (const t of [0.3, 0.62, 0.9]) {
    const x = nose + (tail - nose) * t;
    put(list, "dryWood", bar([x - 0.035, levels[2](x) + 0.012, z - plan(t) + 0.03], [x + 0.035, levels[2](x) + 0.055, z + plan(t) - 0.03], 0.75));
  }
  const s = nose + (tail - nose) * 0.76;
  put(list, "granite", shaded(blockStone([s - 0.13, levels[2](s) + 0.01, z - 0.12], [s + 0.09, levels[2](s) + 0.15, z + 0.13], [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], 12, 0.05), () => 0.75));
  // The snout, a block bound with iron and a pipe into the forge's cheek.
  put(list, "dryWood", tint(rod(V(nose + 0.05, y, z), V(nose - 0.07, y - 0.01, z - 0.02), 0.1, 9, 0.085), 0.8));
  put(list, "iron", tint(rod(V(nose - 0.02, y, z - 0.01), V(nose - 0.05, y, z - 0.015), 0.1, 9), 1.1), rod(V(nose - 0.06, y - 0.01, z - 0.02), V(FORGE.x1 - 0.03, FORGE.hearth + 0.13, FIRE.z), 0.045, 8, 0.04));

  // Two bars from the forge to a trestle, on which the middle board lies.
  const foot = tail + 0.05;
  for (const d of [-0.33, 0.33]) {
    put(list, "logsX", tint(rod(V(FORGE.x1 - 0.02, y - 0.06, z + d), V(foot + 0.12, y - 0.06, z + d), 0.042, 7), 1.15));
    put(list, "logsZ", pole(V(foot, EARTH - 0.02, z + d * 1.35), V(foot, y - 0.09, z + d), 0.045, 1));
  }
  put(list, "logsZ", pole(V(foot, 0.36, z - 0.42), V(foot, 0.36, z + 0.42), 0.028, 1.1));
  // A tall post beside it carries the pole: pulled down by the fire, it lifts the lower board by a rope.
  const post = V(2.3, 0, 0.84);
  put(list, "logsZ", tint(rod(V(post.x, EARTH - 0.03, post.z), V(post.x, 1.98, post.z), 0.055, 8, 0.045), 1.05));
  put(list, "iron", ring([post.x, 1.9, post.z], 0.054, 0.007, [0, 1, 0], 2 * Math.PI, 0, 8), rod(V(post.x, 1.95, post.z), V(post.x, 2.12, post.z), 0.011, 5));
  const [grip, pivot] = [V(1.12, 1.6, 0.42), V(post.x, 2.03, post.z)];
  const back = pivot.clone().add(pivot.clone().sub(grip).multiplyScalar(0.62));
  put(list, "dryWood", tint(rod(grip, back, 0.021, 8, 0.034), 1.4));
  const low = V(tail - 0.03, levels[0](tail), z - 0.05);
  put(list, "sacking", rod(back.clone().addScaledVector(pivot.clone().sub(grip).normalize(), -0.06), low, 0.009, 5));
  put(list, "iron", ring([low.x, low.y, low.z], 0.026, 0.006, [1, 0, 0], 2 * Math.PI, 0, 8));
  // Under it a chest for old iron, and slabs kept to mend the hearth.
  list.push(...crate([2.0, 2.56], [0.98, 1.38], EARTH, 0.32, 0.95));
  put(list, "iron", tint(bar([2.03, EARTH + 0.16, 1.01], [2.53, EARTH + 0.2, 1.35]), 0.6));
  for (let i = 0; i < 12; i++) put(list, "iron", tint(rod(V(2.06 + 0.42 * hash3(i, 9, 1), EARTH + 0.21, 1.04 + 0.28 * hash3(i, 9, 3)), V(2.06 + 0.42 * hash3(i, 9, 4), EARTH + 0.25 + 0.12 * hash3(i, 9, 5), 1.04 + 0.28 * hash3(i, 9, 6)), 0.012, 5), 0.8 + 0.9 * hash3(i, 9, 7)));
  for (let i = 0; i < 4; i++) put(list, "granite", shaded(blockStone([1.5 + 0.03 * i, EARTH + i * 0.062, 1.12 + 0.02 * (i % 2)], [1.86 - 0.02 * i, EARTH + 0.058 + i * 0.062, 1.5 - 0.03 * i], [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], i * 4.3, 0.022), () => 0.8));
  return list;
}

// What else a smith needs.

const ANVIL = { x: 1.12, z: -0.2, stump: 0.6, high: 0.86 } as const;
/** A tall hewn stump with a chain round it, and an old anvil with a point at each end. */
function anvil(): List {
  const list: List = [];
  const { x, z, high } = ANVIL;
  const y = EARTH + ANVIL.stump - 0.06;
  const sides = 7;
  const at = (i: number, r: number, h: number): Point => [x + Math.cos((i / sides) * 2 * Math.PI + 0.3) * r * (1 + 0.06 * Math.sin(i * 2.3)), h, z + Math.sin((i / sides) * 2 * Math.PI + 0.3) * r * (1 + 0.06 * Math.cos(i * 1.7))];
  const quads = Array.from({ length: sides }, (_, i) => facing([at(i, 0.285, EARTH - 0.03), at(i + 1, 0.285, EARTH - 0.03), at(i + 1, 0.25, y), at(i, 0.25, y)], [x, 0.3, z]));
  put(list, "dryWood", shaded(tint(polygons(quads), 1), (p) => 0.7 + 0.4 * hash3(Math.round(p.x * 9), 1, Math.round(p.z * 9))), tint(polygons([facing(Array.from({ length: sides }, (_, i) => at(i, 0.25, y)), [x, 0, z])]), 1.15));
  // A chain round its top, against splitting.
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * 2 * Math.PI;
    const h = y - 0.09 + 0.018 * Math.sin(a * 2);
    const o: Point = [Math.cos(a), i % 2 ? 1.2 : 0, Math.sin(a)];
    put(list, "iron", tint(ring([x + Math.cos(a) * 0.275, h, z + Math.sin(a) * 0.275], 0.031, 0.008, o, 2 * Math.PI, 0, 6), 1.2));
  }
  const rect = (hx: number, hz: number): [number, number, number, number] => [x - hx, x + hx, z - hz, z + hz];
  put(list, "iron", wedge(rect(0.13, 0.1), y, rect(0.12, 0.09), y + 0.05, 0.9), wedge(rect(0.12, 0.09), y + 0.05, rect(0.07, 0.055), y + 0.12, 0.85), wedge(rect(0.07, 0.055), y + 0.12, rect(0.15, 0.07), high - 0.08, 0.85), wedge(rect(0.15, 0.07), high - 0.08, rect(0.155, 0.072), high - 0.01, 1.05), wedge(rect(0.155, 0.072), high - 0.01, rect(0.15, 0.068), high, 2.2));
  // A round point one way and a flat one the other.
  put(list, "iron", tint(rod(V(x + 0.13, high - 0.055, z), V(x + 0.37, high - 0.022, z), 0.055, 10, 0.008), 1.4), tint(polygons([[[x - 0.15, high - 0.002, z + 0.068], [x - 0.15, high - 0.002, z - 0.068], [x - 0.33, high - 0.006, z]].map((p) => p as Point), [[x - 0.15, high - 0.08, z - 0.07], [x - 0.15, high - 0.08, z + 0.07], [x - 0.33, high - 0.014, z]].map((p) => p as Point), [[x - 0.15, high - 0.08, z + 0.07], [x - 0.15, high - 0.002, z + 0.068], [x - 0.33, high - 0.008, z]].map((p) => p as Point), [[x - 0.15, high - 0.002, z - 0.068], [x - 0.15, high - 0.08, z - 0.07], [x - 0.33, high - 0.008, z]].map((p) => p as Point)].map((q) => facing(q, [x - 0.2, high - 0.03, z]))), 1.3));
  list.push(...hammer([x + 0.05, high + 0.026, z - 0.02], [-0.25, 0.02, -1], [1, 0, -0.25], 0.32, 0.05));
  list.push(...hammer([x + 0.3, EARTH + 0.045, z - 0.24], [-0.1, 1, 0.16], [0.7, 0, -0.7], 0.72, 0.08));
  return list;
}

const TUB = { x: 1.78, z: 0.36, r: 0.22, high: 0.46 } as const;
/** Half a barrel of water to cool the iron, with a pair of tongs in it. */
function quench(): List {
  const list: List = [];
  coopered(list, [TUB.x, EARTH, TUB.z], TUB.r - 0.02, TUB.r, TUB.high, 0.9, 0.38);
  put(list, "iron", tint(rod(V(TUB.x - 0.05, EARTH + 0.2, TUB.z), V(TUB.x + 0.2, EARTH + 0.78, TUB.z - 0.08), 0.01, 5), 1.3), tint(rod(V(TUB.x - 0.02, EARTH + 0.2, TUB.z + 0.03), V(TUB.x + 0.16, EARTH + 0.8, TUB.z - 0.02), 0.01, 5), 1.2));
  return list;
}

const CRIB = { x0: 3.0, x1: 3.98, z0: 1.92, high: 0.52 } as const;
/** Charcoal in the corner behind the bellows, held by two boards between posts, with a shovel and a sieve. */
function coal(): List {
  const list: List = [];
  const { x0, x1, z0, high } = CRIB;
  const y = EARTH + high;
  for (const [a, b] of [[0, 0.24], [0.25, high]] as const) {
    put(list, "boardsX", bar([x0, EARTH + a, z0], [x1 + 0.08, EARTH + b, z0 + 0.03], 1.25));
    put(list, "boardsZ", bar([x0, EARTH + a, z0 + 0.03], [x0 + 0.03, EARTH + b, IZ], 1.1));
  }
  for (const x of [x0 - 0.02, x1 - 0.1]) put(list, "wood", bar([x, EARTH - 0.02, z0 - 0.06], [x + 0.07, y + 0.1, z0 + 0.005], 0.9));
  const heap = (x: number, z: number) => y - 0.16 + 0.3 * ease(x0, x1, x) + 0.22 * ease(z0, IZ, z);
  const quads: Point[][] = [];
  const n = 5;
  const p = (i: number, j: number): Point => { const [x, z] = [mix(x0 + 0.03, X1, i / n), mix(z0 + 0.03, IZ, j / n)]; return [x, heap(x, z) - 0.02, z]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) quads.push([p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)]);
  put(list, "soot", tint(polygons(quads), 1.2));
  for (let i = 0; i < 125; i++) {
    const [x, z] = [mix(x0 + 0.07, X1 - 0.05, hash3(i, 11, 1)), mix(z0 + 0.07, IZ - 0.05, hash3(i, 11, 2))];
    put(list, "soot", lump([x, heap(x, z), z], 0.036 + 0.036 * hash3(i, 11, 3), 1.1 + 2.1 * hash3(i, 11, 4), i + 700));
  }
  const [a, b] = [V(3.3, y + 0.06, 2.16), V(3.12, y + 0.78, 1.86)];
  put(list, "dryWood", tint(rod(a, b, 0.016, 7), 1.3));
  put(list, "iron", tint(board(a.clone().add(V(0.09, -0.17, 0.16)), a.clone().add(V(-0.01, 0.02, -0.02)), 0.2, 0.008, V(0.3, 0.7, -0.6)), 1.4));
  return list;
}

const BENCH = { x0: 0.72, x1: 2.42, z1: -2.05, high: 0.84 } as const;
/** The workbench under the window: two thick planks on trestles, a leg vice, files, and the lantern. */
const LAMP: Point = [1.72, EARTH + BENCH.high, -2.45];
function bench(): List {
  const list: List = [];
  const { x0, x1, z1, high } = BENCH;
  const y = EARTH + high;
  const z0 = -IZ + 0.05;
  put(list, "wood", bar([x0, y - 0.08, z0], [x1 - 0.06, y, -2.325], 0.95), bar([x0 - 0.05, y - 0.08, -2.315], [x1, y - 0.004, z1], 1.1));
  for (const x of [x0 + 0.24, x1 - 0.26]) {
    for (const s of [-1, 1]) put(list, "wood", tint(rod(V(x + 0.1 * s, EARTH - 0.02, z1 - 0.06), V(x + 0.02 * s, y - 0.07, z1 - 0.12), 0.04, 6), 0.8), tint(rod(V(x + 0.1 * s, EARTH - 0.02, z0 + 0.04), V(x + 0.02 * s, y - 0.07, z0 + 0.1), 0.04, 6), 0.7));
    put(list, "wood", bar([x - 0.05, y - 0.15, z0 + 0.03], [x + 0.05, y - 0.08, z1 - 0.03], 0.75));
  }
  // The vice at its front edge: two jaws, a screw with its bar, and a leg down to the floor.
  const [v, f] = [1.95, z1];
  put(list, "iron", wedge([v - 0.035, v + 0.035, f - 0.02, f + 0.03], y - 0.3, [v - 0.065, v + 0.065, f - 0.03, f + 0.035], y + 0.1, 1.05), wedge([v - 0.03, v + 0.03, f + 0.065, f + 0.1], y - 0.4, [v - 0.065, v + 0.065, f + 0.05, f + 0.105], y + 0.1, 1.25));
  put(list, "iron", tint(rod(V(v, y - 0.08, f - 0.02), V(v, y - 0.08, f + 0.21), 0.022, 8), 1.2), tint(rod(V(v - 0.12, y - 0.14, f + 0.195), V(v + 0.12, y - 0.02, f + 0.195), 0.009, 6), 1.6), tint(rod(V(v, y - 0.3, f + 0.02), V(v, EARTH, f + 0.03), 0.021, 6), 0.95));
  for (let i = 0; i < 4; i++) put(list, "iron", tint(board(V(1.28 + i * 0.08, y + 0.005, -2.13 - 0.03 * (i % 2)), V(1.32 + i * 0.075, y + 0.005, -2.4), 0.024, 0.012, V(0, 1, 0)), 1.2 + 0.7 * hash3(i, 8, 1))), put(list, "dryWood", tint(rod(V(1.28 + i * 0.08, y + 0.012, -2.13 - 0.03 * (i % 2)), V(1.27 + i * 0.08, y + 0.014, -2.06 - 0.03 * (i % 2)), 0.013, 6), 1.3));
  list.push(...crate([2.08, 2.34], [-2.5, -2.3], y, 0.1), ...hammer([0.95, y + 0.024, -2.36], [0.9, 0, 0.35], [-0.35, 0, 0.9], 0.28, 0.046));
  put(list, "iron", tint(bar([2.1, y + 0.05, -2.48], [2.32, y + 0.075, -2.32]), 1.4));
  lantern(list, LAMP);
  // Under it, two new wheel hoops and a block to sit on.
  put(list, "iron", tint(ring([1.6, EARTH + 0.014, -2.32], 0.24, 0.013, [0, 1, 0], 2 * Math.PI, 0, 22), 1.3), tint(ring([1.63, EARTH + 0.04, -2.3], 0.22, 0.013, [0.06, 1, 0], 2 * Math.PI, 0, 22), 1.1));
  return list;
}

/** Split firewood for the sauna, stacked along the right wall, as the plan has it. */
const WOOD = { x: [-0.42, 0.56], z: [-IZ + 0.03, -2.14], high: 0.86 } as const;
function firewood(): List {
  const list: List = [];
  const step = 0.115;
  for (let row = 0; row * step < WOOD.high; row++)
    for (let i = 0; ; i++) {
      const x = WOOD.x[0] + 0.06 + (i + (row % 2) * 0.5) * 0.122;
      if (x > WOOD.x[1] - 0.04) break;
      const h = (k: number) => hash3(i, row, k);
      const g = new CylinderGeometry(0.066, 0.062, WOOD.z[1] - WOOD.z[0] - 0.05 * h(1), h(2) > 0.5 ? 3 : 4, 1).toNonIndexed();
      g.deleteAttribute("uv");
      g.computeVertexNormals();
      shaded(tint(g, 0.9 + 0.35 * h(3)), (_, n) => (Math.abs(n.y) > 0.9 ? new Color(1.25, 1.12, 0.98) : h(4) > 0.45 ? new Color(1.0, 0.92, 0.82) : 0.6));
      put(list, "logsZ", g.rotateY(h(5) * 6).rotateX(Math.PI / 2).translate(x, EARTH + 0.055 + row * step, (WOOD.z[0] + WOOD.z[1]) / 2 + 0.03 * (h(6) - 0.5)));
    }
  put(list, "wood", bar([WOOD.x[1], EARTH - 0.02, -2.3], [WOOD.x[1] + 0.06, 0.98, -2.23], 0.9));
  return list;
}

const STONE = { x: 3.2, z: -1.78, r: 0.27, y: 0.66 } as const;
/** A grindstone on its frame over a trough, and by the wall a low bench with a box of tongs. */
function grindstone(): List {
  const list: List = [];
  const { x, z, r, y } = STONE;
  put(list, "granite", tint(rod(V(x, y, z - 0.045), V(x, y, z + 0.045), r, 22), "#c9b79c"));
  put(list, "iron", rod(V(x, y, z - 0.3), V(x, y, z + 0.26), 0.016, 7), tint(rod(V(x, y, z + 0.25), V(x + 0.13, y - 0.12, z + 0.25), 0.012, 6), 1.2));
  put(list, "dryWood", tint(rod(V(x + 0.13, y - 0.12, z + 0.24), V(x + 0.13, y - 0.12, z + 0.36), 0.017, 7), 1.4));
  for (const s of [-1, 1]) {
    put(list, "wood", bar([x - 0.42, y - 0.09, z + s * 0.16 - 0.035], [x + 0.42, y - 0.015, z + s * 0.16 + 0.035], 0.95));
    for (const t of [-1, 1]) put(list, "wood", tint(rod(V(x + t * 0.42, EARTH - 0.02, z + s * 0.21), V(x + t * 0.33, y - 0.05, z + s * 0.16), 0.032, 6), 0.85));
  }
  put(list, "wood", bar([x - 0.3, 0.22, z - 0.11], [x + 0.3, 0.25, z + 0.11], 0.8), bar([x - 0.3, 0.25, z - 0.11], [x + 0.3, 0.38, z - 0.085], 0.85), bar([x - 0.3, 0.25, z + 0.085], [x + 0.3, 0.38, z + 0.11], 0.9));
  for (const t of [-1, 1]) put(list, "wood", bar([x + t * 0.3 - 0.015, 0.2, z - 0.13], [x + t * 0.3 + 0.015, 0.4, z + 0.13], 0.75));
  return list;
}
const LOW = { x: [2.72, 3.92], z: [-IZ + 0.06, -2.24], high: 0.4 } as const;
function lowBench(): List {
  const list: List = [];
  const [x0, x1] = LOW.x;
  const [z0, z1] = LOW.z;
  put(list, "wood", bar([x0, EARTH + LOW.high - 0.05, z0], [x1, EARTH + LOW.high, z1], 0.95));
  for (const x of [x0 + 0.14, x1 - 0.14]) for (const z of [z0 + 0.06, z1 - 0.06]) put(list, "wood", tint(rod(V(x + Math.sign(x - 3.3) * 0.05, EARTH - 0.02, z), V(x, EARTH + LOW.high - 0.04, z), 0.028, 6), 0.8));
  const y = EARTH + LOW.high;
  list.push(...crate([2.95, 3.55], [z0 + 0.03, z1 - 0.02], y, 0.2, 1));
  for (let i = 0; i < 7; i++) put(list, "iron", tint(rod(V(3.0 + 0.07 * i, y + 0.06, z0 + 0.1 + 0.05 * (i % 3)), V(3.05 + 0.075 * i, y + 0.42 + 0.14 * hash3(i, 3, 1), z0 + 0.05 + 0.05 * (i % 3)), 0.0095, 5), 0.9 + 0.8 * hash3(i, 3, 2)));
  // Bars of iron on end in the corner.
  for (let i = 0; i < 9; i++) put(list, "iron", tint(rod(V(3.98 - 0.02 * i, EARTH, -2.3 + 0.03 * i), V(4.02 - 0.01 * i, EARTH + 1.1 + 0.6 * hash3(i, 4, 1), -2.52 + 0.02 * i), 0.009 + 0.005 * hash3(i, 4, 2), 5), 0.8 + 0.8 * hash3(i, 4, 3)));
  return list;
}

// The sauna's furniture.

/** The table along the front room's back wall, on legs that stand askew with a cross between them, as in the photo. */
const TABLE = { x: [SX0 + 0.02, SX0 + 0.54], z: [-1.8, -0.28], high: 0.74 } as const;
const TABLE_LAMP: Point = [SX0 + 0.27, FLOOR + TABLE.high, -0.6];
function table(): List {
  const list: List = [];
  const [x0, x1] = TABLE.x;
  const [z0, z1] = TABLE.z;
  const y = FLOOR + TABLE.high;
  const mid = (x0 + x1) / 2;
  for (const [i, [a, b]] of ([[x0, mid - 0.004], [mid + 0.004, x1]] as const).entries()) put(list, "wood", bar([a, y - 0.04, z0 + 0.01 * i], [b, y - 0.003 * i, z1], 0.9 + 0.12 * i));
  for (const [z, s] of [[z0 + 0.2, -1], [z1 - 0.2, 1]] as const) {
    for (const [x, t] of [[x0 + 0.08, 0], [x1 - 0.07, 1]] as const) put(list, "wood", tint(rod(V(x + 0.03 * t, FLOOR - 0.01, z + s * 0.1), V(x, y - 0.03, z), 0.027, 6), 0.95));
    put(list, "wood", tint(rod(V(x1 - 0.06, FLOOR + 0.16, z + s * 0.07), V(x1 - 0.07, y - 0.05, (z0 + z1) / 2 - s * 0.03), 0.017, 6), 1.05));
  }
  coopered(list, [mid, y, -1.15], 0.13, 0.155, 0.14, 1.2);
  dipper(list, [mid - 0.05, y, -1.5], 0.9);
  lantern(list, TABLE_LAMP);
  return list;
}
/** Two benches one behind the other along the right wall, a high one and a low one before it. */
const TIERS = { x: [-3.4, -1.3], high: [0.66, 0.4], z: [[-IZ + 0.03, -IZ + 0.36], [-IZ + 0.4, -IZ + 0.72]] } as const;
function tiers(): List {
  const list: List = [];
  const [x0, x1] = TIERS.x;
  TIERS.z.forEach(([z0, z1], i) => {
    const y = FLOOR + TIERS.high[i]!;
    put(list, "wood", bar([x0 + 0.1 * i, y - 0.045, z0], [x1 - 0.06 * i, y, z1], 0.95 + 0.1 * i));
    // Each stands on two boards with a notch cut in the foot.
    for (const x of [x0 + 0.3, x1 - 0.28]) for (const [a, b] of [[z0 + 0.03, z0 + 0.13], [z1 - 0.13, z1 - 0.03]] as const) put(list, "wood", bar([x - 0.02, FLOOR - 0.01, a], [x + 0.02, y - 0.045, b], 1.15), bar([x - 0.019, FLOOR + 0.12, a + 0.01], [x + 0.019, y - 0.045, (z0 + z1) / 2 + 0.01 * Math.sign(a - z0)], 1.1));
  });
  // Clothes left on it: a folded shirt of plain linen, and a wooden bucket under the high one's end.
  for (let i = 0; i < 3; i++) put(list, "sacking", tint(bar([-2.95 + 0.01 * i, FLOOR + 0.66 + i * 0.028, -IZ + 0.07], [-2.62 - 0.012 * i, FLOOR + 0.686 + i * 0.028, -IZ + 0.33 - 0.01 * i], 1), 1.45 - 0.12 * i));
  return list;
}

const STOVE = { x: [SX1 - 0.94, SX1 - 0.08], z: [1.7, IZ - 0.06], top: FLOOR + 0.66, mid: [SX1 - 0.51, 2.12] } as const;
const MOUTH = { from: STOVE.mid[0] - 0.19, to: STOVE.mid[0] + 0.19, bottom: FLOOR + 0.06, top: FLOOR + 0.4 } as const;
/** The stove without a chimney: fieldstones in clay round the fire, a long stone over its mouth, and a high heap of loose stones on it. */
function stove(): List {
  const list: List = [];
  const [x0, x1] = STOVE.x;
  const [z0, z1] = STOVE.z;
  const { top } = STOVE;
  const front: WallFrame = (u, y, w) => [u, y, z0 - w];
  const left: WallFrame = (u, y, w) => [x0 - w, y, u];
  const right: WallFrame = (u, y, w) => [x1 + w, y, u];
  const clay = "#6f5a48";
  // A bed of flat stones under it and before its mouth.
  put(list, "granite", ...[0, 1, 2, 3].map((i) => shaded(blockStone([mix(x0 - 0.12, x1 + 0.04, i / 4) + 0.006, FLOOR - 0.06, z0 - 0.42 - 0.05 * hash3(i, 1, 3)], [mix(x0 - 0.12, x1 + 0.04, (i + 1) / 4) - 0.006, FLOOR + 0.02, z0 + 0.05], [[0, 1, 0], [0, 0, -1], [1, 0, 0], [-1, 0, 0]], i * 2.9, 0.025), () => 0.5)));
  put(list, "mortar", tint(mortarWall(front, x0, x1, FLOOR - 0.04, top, 0.14, [{ from: MOUTH.from, to: MOUTH.to, bottom: MOUTH.bottom, top: () => MOUTH.top }]), clay), tint(bar([x0, FLOOR - 0.04, z0 + 0.14], [x0 + 0.1, top, z1], 1, 0), clay), tint(bar([x1 - 0.1, FLOOR - 0.04, z0 + 0.14], [x1, top, z1], 1, 0), clay), tint(bar([x0 + 0.1, FLOOR - 0.04, z1 - 0.1], [x1 - 0.1, top, z1], 1, 0), clay));
  const laid: Laying = { large: [0.11, 0.2], tries: [90, 50, 40], out: 0.05, bevel: true };
  const smoked = (g: BufferGeometry) => shaded(g, (p) => 0.62 * (1 - 0.72 * ease(0.45, 0.1, Math.abs(p.x - STOVE.mid[0])) * ease(MOUTH.top - 0.12, MOUTH.top + 0.1, p.y) * (p.z < z0 + 0.02 ? 1 : 0)) * mix(1, 0.6, (p.y - 0.4) / 0.4));
  const off = (u: number, y: number) => u < MOUTH.from - 0.015 || u > MOUTH.to + 0.015 || y > MOUTH.top + 0.15;
  put(list, "granite", ...[
    stones(front, { from: x0, to: x1, bottom: FLOOR, high: top }, laid, 201, off),
    stones(left, { from: z0, to: z1, bottom: FLOOR, high: top }, laid, 203),
    stones(right, { from: z0, to: z1, bottom: FLOOR, high: top }, { ...laid, tries: [70, 30, 0], out: 0.03 }, 205),
    blockStone([MOUTH.from - 0.13, MOUTH.top, z0 - 0.06], [MOUTH.to + 0.11, MOUTH.top + 0.145, z0 + 0.13], [[0, 0, -1], [0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0]], 5, 0.03),
  ].map(smoked));
  // The fire's room, black, and embers in it.
  const [ma, mb, mz] = [MOUTH.from - 0.05, MOUTH.to + 0.05, z0 + 0.7];
  const [my0, my1] = [MOUTH.bottom, MOUTH.top + 0.03];
  put(list, "soot", polygons([[[ma, my0, mz], [ma, my1, mz], [mb, my1, mz], [mb, my0, mz]], [[ma, my0, z0 + 0.13], [ma, my1, z0 + 0.13], [ma, my1, mz], [ma, my0, mz]], [[mb, my0, mz], [mb, my1, mz], [mb, my1, z0 + 0.13], [mb, my0, z0 + 0.13]], [[ma, my1, z0 + 0.13], [mb, my1, z0 + 0.13], [mb, my1, mz], [ma, my1, mz]], [[ma, my0 + 0.004, mz], [mb, my0 + 0.004, mz], [mb, my0 + 0.004, z0 + 0.02], [ma, my0 + 0.004, z0 + 0.02]]].map((q) => facing(q as Point[], [9, 9, 9]).slice()).map((q, i) => (i === 4 ? facing(q, [STOVE.mid[0], -9, z0]) : facing(q, [STOVE.mid[0], 0.35, z0 + 0.4]).slice().reverse()))));
  put(list, "soot", tint(bar([x0 + 0.08, top - 0.1, z0 + 0.12], [x1 - 0.08, top - 0.06, z1 - 0.08], 1, 0), 1));
  for (let i = 0; i < 46; i++) {
    const [a, b] = [hash3(i, 1, 6), hash3(i, 2, 6)];
    const size = 0.022 + 0.024 * hash3(i, 3, 6);
    const g = new IcosahedronGeometry(size, 0).rotateY(i).translate(STOVE.mid[0] + (a - 0.5) * 0.33, MOUTH.bottom + size * 0.6 + 0.05 * (1 - Math.abs(a - 0.5) * 2), z0 + 0.1 + b * 0.42);
    g.deleteAttribute("uv");
    put(list, i % 5 === 3 ? "soot" : "embers", tint(g, 0.6 + 0.5 * hash3(i, 4, 6)));
  }
  for (const [dx, t] of [[-0.06, 0.4], [0.08, -0.3]] as const) put(list, "soot", rod(V(STOVE.mid[0] + dx - t * 0.2, my0 + 0.13, z0 + 0.5), V(STOVE.mid[0] + dx + t * 0.14, my0 + 0.09, z0 + 0.06), 0.036, 7, 0.028));
  // The heap.
  let n = 0;
  for (const l of [{ y: 0, in: 0.06, r: 0.115 }, { y: 0.12, in: 0.14, r: 0.108 }, { y: 0.23, in: 0.24, r: 0.095 }, { y: 0.32, in: 0.35, r: 0.08 }]) {
    const [a0, a1, b0, b1] = [x0 + l.in, x1 - l.in, z0 + l.in, z1 - l.in];
    const [nx, nz] = [Math.max(1, Math.round((a1 - a0) / 0.19)), Math.max(1, Math.round((b1 - b0) / 0.19))];
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= nz; j++) {
        n++;
        put(list, "granite", shaded(heapStone([mix(a0, a1, i / nx) + (hash3(n, 1, 3) - 0.5) * 0.07, top + l.y + (hash3(n, 4, 3) - 0.5) * 0.03, mix(b0, b1, j / nz) + (hash3(n, 2, 3) - 0.5) * 0.07], l.r * (0.8 + 0.4 * hash3(n, 3, 3)), n + 0.7), () => 1.25));
      }
  }
  return list;
}

/** The platform along the back wall and the low bench that is its step, their edges worn pale. */
const BED = { x: [SX0, SX0 + 0.8], top: FLOOR + 0.96 } as const;
const STEP = { x: [BED.x[1] + 0.02, BED.x[1] + 0.34], top: FLOOR + 0.46, z: 1.36 } as const;
function platform(): List {
  const list: List = [];
  const [z0, z1] = [PART + 0.03, IZ];
  const plank = (a: number, b: number, y: number, tone: number, i: number, from = z0) => put(list, "wood", shaded(bar([a, y - 0.05, from + 0.008 * hash3(i, 1, 1)], [b, y - 0.004 * hash3(i, 2, 1), z1 - 0.006], tone, 0), (_, n) => (n.x > 0.5 ? 1.5 : n.y > 0.5 ? 1 : 0.5)));
  let x: number = BED.x[0];
  [0.21, 0.19, 0.22, 0.18].forEach((w, i) => { plank(x + 0.004, x + w - 0.004, BED.top, 0.66 + 0.2 * hash3(i, 6, 1), i); x += w; });
  plank(STEP.x[0], STEP.x[0] + 0.155, STEP.top, 0.8, 7, STEP.z);
  plank(STEP.x[0] + 0.163, STEP.x[1], STEP.top, 0.9, 8, STEP.z);
  for (const z of [z0 + 0.14, z1 - 0.14]) {
    put(list, "wood", tint(rod(V(BED.x[0], BED.top - 0.1, z), V(BED.x[1] - 0.03, BED.top - 0.1, z), 0.05, 8), 0.5));
    put(list, "wood", bar([BED.x[1] - 0.12, FLOOR - 0.03, z - 0.045], [BED.x[1] - 0.04, BED.top - 0.12, z + 0.045], 0.65));
  }
  for (const z of [STEP.z + 0.12, z1 - 0.14]) {
    put(list, "wood", tint(rod(V(BED.x[1] - 0.1, STEP.top - 0.09, z), V(STEP.x[1] - 0.02, STEP.top - 0.09, z), 0.042, 8), 0.55), bar([STEP.x[1] - 0.12, FLOOR - 0.03, z - 0.04], [STEP.x[1] - 0.05, STEP.top - 0.12, z + 0.04], 0.75));
  }
  whisk(list, [BED.x[0] + 0.5, BED.top + 0.05, 1.1], [0.12, 0.02, 1], 11, 0.54);
  whisk(list, [BED.x[0] + 0.3, BED.top + 0.05, 1.2], [-0.1, 0.02, 1], 12, 0.52);
  return list;
}
/** A tub of water with a dipper between the stove and the step, and a pail. */
const WATER = { x: -2.5, z: 2.33, r: 0.21 } as const;
function water(): List {
  const list: List = [];
  coopered(list, [WATER.x, FLOOR, WATER.z], WATER.r, WATER.r - 0.02, 0.44, 1, 0.36);
  put(list, "wood", bar([WATER.x - 0.2, FLOOR + 0.44, WATER.z - 0.06], [WATER.x + 0.2, FLOOR + 0.462, WATER.z + 0.07], 1.05));
  dipper(list, [WATER.x + 0.03, FLOOR + 0.462, WATER.z], -2.2);
  return list;
}

// The roof.

const [RIDGE_BACK, RIDGE_FRONT] = ridgeEnds(ROOF);
/** Collar beams between the pairs of rafters, and the ridge pole they lean on. */
const timbers = (): BufferGeometry[] => [
  ...roundHipRafters(ROOF),
  tint(rod(V(RIDGE_BACK[0] - 0.1, ROOF.ridge - 0.2, 0), V(RIDGE_FRONT[0] + 0.1, ROOF.ridge - 0.2, 0), 0.06, 7), 0.7),
];

/** The boards that close the eaves over the walls. They belong to the roof and go away with it. */
const eaves = (): List => [
  ...[1, -1].flatMap((s) => [...closing("x", s * (IZ + 0.11), MID + 0.14, OX - 0.2, STONE_TOP - 0.02), ...closing("x", s * LZ, BACK - 0.05, MID + 0.15, LONG_TOP - 0.08)]),
  ...closing("z", X1 + 0.11, -OZ + 0.2, OZ - 0.2, STONE_TOP - 0.02),
  ...closing("z", BACK, -LZ + 0.05, LZ - 0.05, CROSS_TOP - 0.08),
];

// The parts.

type As = Partial<Record<List[number][0], List[number][0]>>;
/** Draws one surface in another that looks nearly the same, so that a part takes fewer draw calls. */
const as = (list: List, map: As): List => list.map(([s, g]): List[number] => [map[s] ?? s, g]);
const ONE: As = { dryWood: "wood", flame: "lantern", straw: "freshStraw" };
const part = (name: string, list: () => List, boxes: PartBox[], more: Partial<BuildingPart> = {}, map: As = ONE): BuildingPart => ({ name, draw: () => drawings(as(list(), map)), boxes, ...more });
/** A wall as the level knows it: it is drawn by itself, so its pieces have only its line. */
const line = (axis: "x" | "z", at: number, from: number, to: number): BuildingPart["pieces"] => ({ walls: [{ axis, at, from, to, base: 0, courses: 0, offset: 0, openings: [] }] });

const LEAF: DoorLook = { leaves: 2, colour: "#7d776b", board: 0.2, battens: [0.16, 0.8], straps: [0.18, 0.82] };
const DAY = "#dfe6ee";
const GLOW = "#ff9448";
const LAMPLIGHT = "#ffb469";
const BOOK = "https://savvusann.ee/wp-content/uploads/2022/05/Savvusann_raamat.pdf";

const about: WalkIn["about"] = {
  name: "Fieldstone smithy with a sauna, from Võrumaa",
  follows: "The smithy and sauna of the Soka farm in Nogo village, Rõuge parish, Võrumaa, not from Setomaa. A stone in its wall is dated 1889. It was photographed and measured for a book of 2012, when a kitchen range stood where the forge had been. The forge and the smith's things follow smithies from other parts of Estonia.",
  settings: ["yard", "village"],
  references: [
    { title: "The Soka sauna and smithy from outside, Mi uma savvusann, PDF p. 45", creator: "Epp Margna (compiler); photos by Toomas Kalve and others, 2012", licence: "Licence: none stated, © the authors and Võro Selts VKKF", url: `${BOOK}#page=45`, took: "the low walls under a high roof, the roof's round front end with its fan of laths and the lump at its top, the plain hip behind, fieldstones in wide pale mortar with dark chips, the boulders at their foot, the doorway's thick posts, the boards with an old sash and panel for a window, the hewn grey logs, and the slit in them. The text says that the sauna's stove used to be of stone." },
    { title: "The Soka sauna and smithy inside, with a plan, Mi uma savvusann, PDF p. 46", creator: "Epp Margna (compiler); photos by Toomas Kalve and others, 2012", licence: "Licence: none stated, © the authors and Võro Selts VKKF", url: `${BOOK}#page=46`, took: "the plan: three rooms, where stone, boards and logs begin and end, the doorways, the windows, the firewood along the wall, the stove, platform, step, benches and table; the sauna's height and its ceiling of thin poles; the wide pale boards between the smithy and the steam room; the smithy open to the roof; the table's crossed legs, the two benches one behind the other, and the board floor." },
    { title: "Smithy of Kalmi Lunte farm, ERM EJ 188:100, Karula parish", creator: "Eve Oruvee, 1959, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/657516", took: "the forge as a brick booth open on one side, the thick beam across its mouth that runs past it at both ends, the tongs and the bar with holes that hang there, a square hole in each cheek, and the anvil with two points." },
    { title: "Forge of Meo manor's smithy, ERM EJ 192:28", creator: "Aino Pori, 1959, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/641764", took: "the smooth hood that draws in towards the top, and the proportions of the mouth." },
    { title: "Inside the smithy of Pantaloni farm, ERM EJ 188:38, Karula parish", creator: "Linda Kohk, 1959, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/655718", took: "a forge that stands away from the corner, under a wide hood." },
    { title: "Plan of the Võidu farm's smithy, ERM EJ 194:55, Veelikse", creator: "A. Lüüs and E. Vaino, 1959, Estonian National Museum", licence: "CC BY-NC 4.0", url: "https://www.muis.ee/museaalview/643021", took: "the double door that opens inward, the stones let into the earth floor inside it, the workbench under a window, and the coal behind boards." },
    { title: "Rocca al Mare 2023 124838968", creator: "Michał Derela, 2023, Wikimedia Commons", licence: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Rocca_al_Mare_2023_124838968.jpg", took: "the inside of a stone smithy: a hearth of stones, the bellows on two bars with a pole over them, the chest and the slabs under them, a tall hewn stump with a chain round it, a coil of wire, leather on the wall, and a low bench with a box of tongs." },
  ],
  changed: [
    "The smithy is 5.2 m wide inside, not 4.8 m. Its length of 4.65 m is kept.",
    "The sauna is 3.3 m deep inside, not 2.8 m. The steam room is 2.7 m wide, not 2.25 m, and the front room 2.4 m, not 2.5 m.",
    "The door has two leaves and is 1.45 m wide. The plan has one leaf and about 1 m.",
    "The sauna's doors are 1 m and 0.95 m wide and 1.6 m high, so that Elli and what she carries fit through.",
    "The platform is 0.96 m over the floor, not 1.06 m, and its bench is lower and shorter.",
    "The roof has shingle or plank. In the photo it has roofing felt under laths. The laths over the fan are kept on the plank roof.",
    "The kitchen range, the iron barrel that is the sauna's stove today, and all plastic things are left out.",
    "The windows have bars and no glass.",
  ],
  guessed: [
    "The left side, the back and the roof's far side: no photo shows them. The openings follow the plan.",
    "How round the front corners are. The plan draws the stone walls' corners square, and in the photo the stones seem to run on round them.",
    "The wall's and the roof's heights, judged from the photo.",
    "The forge, which is gone. It stands where the range stands, with its mouth to the right. Its smoke goes up a low chimney behind the ridge, where the photo wouldn't show it.",
    "The sauna's stove of fieldstones, its size and its mouth. The range's corner and the barrel's place are its place.",
    "The double skin of boards towards the steam room, and the plate and boards that close the eaves.",
    "The grindstone, the apron, the sickles, the chain, the hoops and the tub of water, and where the smith's things lie.",
    "The things in the sauna, the lanterns, the earth and moss on its ceiling, and the stones before the door.",
  ],
  shared: [
    "The hammers, tongs, horseshoes, crates and lumps of coal, and the way bricks are laid, from the log smithy.",
    "The whisks, towels, dippers, tubs, lanterns and the stove's loose stones, from the sauna entered through its gable.",
  ],
  tooNew: "The lanterns with a glass and the sash with panes suit 1900 and later. For 1875 the building itself is too new: its stone says 1889. For 1900 take plank rather than shingle.",
};

const [IN0, IN1] = [-IZ - 0.07, IZ + 0.07];
const TOP = STONE_TOP + 0.1;
const FORGE_BOXES = [
  solidBox([FORGE.x0 - 0.03, 0, FORGE.z0 - 0.03], [FORGE.x1 + 0.03, FORGE.hearth, FORGE.z1]),
  solidBox([FORGE.x0, FORGE.hearth, FORGE.z0], [FORGE.x0 + CHEEK, FORGE.hood, FORGE.z1]),
  solidBox([FORGE.x1 - CHEEK, FORGE.hearth, FORGE.z0], [FORGE.x1, FORGE.hood, FORGE.z1]),
  solidBox([FORGE.x0 + CHEEK, FORGE.hearth, FORGE.z1 - 0.16], [FORGE.x1 - CHEEK, FORGE.hood, FORGE.z1]),
  solidBox([FORGE.x0 - 0.03, FORGE.beam, FORGE.z0 - 0.06], [FORGE.x1 + 0.03, FORGE.top, FORGE.z1]),
];
/** The sauna's outer walls and what is in it stay while Elli is in the smithy, or its ceiling would hang there alone. */
const SAUNA_ONLY = { hiddenFrom: ["front-room", "steam-room"] } as const;

export const smithyFieldstone: WalkIn = {
  id: "smithy_fieldstone",
  about,
  coverings: ["shingle", "plank"],
  front: -Math.PI / 2,
  log: LOG,
  roof: PLAIN,
  parts: [
    part("floor-smithy", smithyFloor, [solidBox([X0, -0.05, -IZ], [DOOR.at, EARTH, IZ])], {}, { iron: "soot" }),
    part("floor-sauna", saunaFloor, [solidBox([SX0, -0.05, -IZ], [SX1, FLOOR, IZ])]),
    part("wall-front", frontWall, [
      solidBox([X1, 0, -OZ], [OX, STONE_TOP, DOOR.from]),
      solidBox([X1, 0, DOOR.to], [OX, STONE_TOP, OZ]),
      solidBox([X1, DOOR.top, DOOR.from], [OX, STONE_TOP, DOOR.to]),
      solidBox([X1, 0, DOOR.from], [OX, DOOR.bottom, DOOR.to]),
    ], { pieces: line("z", (X1 + OX) / 2, -OZ, OZ) }, { logsZ: "boardsZ" }),
    part("wall-left", () => smithySide("left"), [solidBox([STONE_END, 0, IZ], [OX - ROUND, TOP, OZ]), solidBox([X0, 0, IZ], [STONE_END, TOP, IZ + 0.14])], { pieces: line("x", IZ + 0.1, X0, OX) }, { logsX: "boardsX", wood: "boards", dryWood: "wood" }),
    part("wall-right", () => smithySide("right"), [solidBox([STONE_END, 0, -OZ], [OX - ROUND, TOP, -IZ]), solidBox([X0, 0, -IZ - 0.14], [STONE_END, TOP, -IZ])], { pieces: line("x", -IZ - 0.1, X0, OX) }, { logsX: "boardsX", wood: "boards" }),
    part("wall-middle", middleWall, [
      solidBox([SX1, 0, -LZ], [X0, CROSS_TOP, SAUNA_DOOR.from]),
      solidBox([SX1, 0, SAUNA_DOOR.to], [X0, CROSS_TOP, LZ]),
      solidBox([SX1, SAUNA_DOOR.top, SAUNA_DOOR.from], [X0, CROSS_TOP, SAUNA_DOOR.to]),
      solidBox([SX1, 0, SAUNA_DOOR.from], [X0, SAUNA_DOOR.bottom, SAUNA_DOOR.to]),
    ], { pieces: line("z", MID, -LZ, LZ) }, { wood: "boards", earth: "boards" }),
    part("partition", partition, [
      solidBox([SX0, 0, PART - 0.05], [STEAM_DOOR.from, CEILING, PART + 0.05]),
      solidBox([STEAM_DOOR.to, 0, PART - 0.05], [SX1, CEILING, PART + 0.05]),
      solidBox([STEAM_DOOR.from, STEAM_DOOR.top, PART - 0.05], [STEAM_DOOR.to, CEILING, PART + 0.05]),
      solidBox([STEAM_DOOR.from, 0, PART - 0.05], [STEAM_DOOR.to, STEAM_DOOR.bottom, PART + 0.05]),
    ], {}, { wood: "boards", straw: "freshStraw" }),
    part("sauna-left", () => saunaSide(1), [solidBox([BACK - R, 0, IZ], [MID + R, LONG_TOP, IZ + 2 * R])], { pieces: line("x", LZ, BACK, MID) }),
    part("sauna-right", () => saunaSide(-1), [solidBox([BACK - R, 0, -IZ - 2 * R], [MID + R, LONG_TOP, -IZ])], { pieces: line("x", -LZ, BACK, MID), ...SAUNA_ONLY }),
    part("sauna-back", saunaBack, [solidBox([BACK - R, 0, -LZ], [SX0, CROSS_TOP, LZ])], { pieces: line("z", BACK, -LZ, LZ) }),
    { name: "roof", draw: (covering) => [...roundHipRoof(ROOF, covering), ...drawings([...timbers().map((g): List[number] => ["boards", g]), ...eaves(), ...chimney()])], boxes: roofBoxes(PLAIN), solid: false, smoke: SMOKE },
    part("ceiling", ceiling, [solidBox([SX0, CEILING, -IZ], [SX1, CEILING + 0.14, IZ])], {}, { logsX: "logsZ" }),
    part("forge", forge, FORGE_BOXES, { hiddenFrom: ["front-room", "steam-room"] }, {}),
    part("bellows", bellows, [solidBox([FORGE.x1, 0, 0.9], [3.05, 1.35, 1.8]), solidBox([2.24, 0, 0.78], [2.36, 2, 0.9])], { hiddenFrom: ["front-room", "steam-room"] }, { logsX: "dryWood", logsZ: "dryWood", sacking: "dryWood" }),
    part("stove", stove, [solidBox([STOVE.x[0], 0, STOVE.z[0] - 0.03], [STOVE.x[1], STOVE.top + 0.1, STOVE.z[1]]), solidBox([STOVE.x[0] + 0.2, STOVE.top, STOVE.z[0] + 0.2], [STOVE.x[1] - 0.2, STOVE.top + 0.36, STOVE.z[1] - 0.2])], { hiddenFrom: [] }),
    part("anvil", () => [...anvil(), ...quench()], [solidBox([ANVIL.x - 0.27, 0, ANVIL.z - 0.27], [ANVIL.x + 0.27, ANVIL.high, ANVIL.z + 0.27]), solidBox([TUB.x - TUB.r, 0, TUB.z - TUB.r], [TUB.x + TUB.r, EARTH + TUB.high, TUB.z + TUB.r])]),
    part("coal", coal, [solidBox([CRIB.x0, 0, CRIB.z0 - 0.05], [X1, EARTH + CRIB.high + 0.1, IZ])], {}, { boardsX: "wood", boardsZ: "wood", dryWood: "wood" }),
    part("workbench", () => [...bench(), ...firewood()], [
      solidBox([BENCH.x0 - 0.05, 0, -IZ], [BENCH.x1, EARTH + BENCH.high, BENCH.z1]),
      solidBox([1.85, 0, BENCH.z1], [2.05, 1, BENCH.z1 + 0.2]),
      solidBox([WOOD.x[0], 0, -IZ], [WOOD.x[1] + 0.06, 0.95, WOOD.z[1]]),
    ], {}, { ...ONE, logsZ: "wood" }),
    part("grindstone", () => [...grindstone(), ...lowBench()], [solidBox([STONE.x - 0.44, 0, STONE.z - 0.23], [STONE.x + 0.44, STONE.y + STONE.r, STONE.z + 0.25]), solidBox([LOW.x[0], 0, -IZ], [X1, 0.72, LOW.z[1]])]),
    part("table-and-benches", () => [...table(), ...tiers()], [
      solidBox([TABLE.x[0], 0, TABLE.z[0]], [TABLE.x[1], FLOOR + TABLE.high, TABLE.z[1]]),
      solidBox([TIERS.x[0], 0, TIERS.z[0][0]], [TIERS.x[1], FLOOR + TIERS.high[0], TIERS.z[0][1]]),
      solidBox([TIERS.x[0], 0, TIERS.z[1][0]], [TIERS.x[1], FLOOR + TIERS.high[1], TIERS.z[1][1]]),
    ]),
    part("platform", () => [...platform(), ...water()], [
      solidBox([BED.x[0], 0, PART + 0.05], [BED.x[1], BED.top, IZ]),
      solidBox([STEP.x[0], 0, STEP.z], [STEP.x[1], STEP.top, IZ]),
      solidBox([WATER.x - WATER.r, 0, WATER.z - WATER.r], [WATER.x + WATER.r, FLOOR + 0.5, WATER.z + WATER.r]),
    ], {}, { ...ONE, boards: "wood" }),
  ],
  rooms: [
    // It ends just behind its walls' inner faces: its light and shade must not reach the roof, which comes down low round its corners.
    { name: "smithy", area: { x: [MID, DOOR.at], z: [IN0, IN1] }, floor: EARTH, ceiling: TOP },
    { name: "front-room", area: { x: [BACK, MID], z: [IN0, PART] }, floor: FLOOR, ceiling: CEILING },
    { name: "steam-room", area: { x: [BACK, MID], z: [PART, IN1] }, floor: FLOOR, ceiling: CEILING },
  ],
  doorways: [
    { name: "entrance", panel: DOOR, into: "smithy", door: LEAF },
    { name: "sauna-door", panel: SAUNA_DOOR, into: "smithy", from: "front-room", door: { colour: "#5d5346", board: 0.2, battens: [0.12, 0.86] } },
    { name: "steam-door", panel: STEAM_DOOR, into: "front-room", from: "steam-room", door: { colour: "#54493c", board: 0.19, battens: [0.14, 0.84] } },
  ],
  lights: [
    { name: "forge-light", room: "smithy", at: [FIRE.x + 0.05, 1.3, 0.4], colour: GLOW, strength: 17, reach: 9.5 },
    { name: "doorway", room: "smithy", at: [3.8, 2.1, -0.3], colour: DAY, strength: 10, reach: 8, window: true, doorway: "entrance" },
    { name: "sash-light", room: "smithy", at: [2.1, 2.2, -2.5], colour: DAY, strength: 13, reach: 9, window: true },
    { name: "bench-lantern", room: "smithy", at: [LAMP[0] + 0.75, LAMP[1] + 0.95, LAMP[2] - 0.05], colour: LAMPLIGHT, strength: 8, reach: 8 },
    { name: "slit-light", room: "front-room", at: [-2.5, 1.65, -1.9], colour: DAY, strength: 9, reach: 7, window: true },
    { name: "from-the-smithy", room: "front-room", at: [-1.15, 1.3, -0.75], colour: DAY, strength: 4, reach: 6, window: true, doorway: "sauna-door" },
    { name: "table-lantern", room: "front-room", at: [TABLE_LAMP[0] + 0.5, TABLE_LAMP[1] + 0.7, TABLE_LAMP[2] - 0.45], colour: LAMPLIGHT, strength: 8, reach: 8 },
    { name: "pane-light", room: "steam-room", at: [-2.6, 1.55, 2.0], colour: DAY, strength: 12, reach: 7, window: true },
    { name: "embers", room: "steam-room", at: [STOVE.mid[0] - 0.25, 1.5, 1.1], colour: "#ff8a45", strength: 15, reach: 8 },
  ],
};
