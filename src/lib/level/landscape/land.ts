// The land a level draws over its plain boxes: how high it is and what it is made of at any point,
// and what must stay clear so that the camera sees Elli's feet wherever she can stand. Where she
// walks the land is the boxes' own tops, but for a roll too small to see her feet leave. Beyond them
// it goes on from their edges, rises and falls as the level says, and gives way to the camera. Pure,
// so it can be tested. See ../README.md, Landscape.

import { body } from "../../traversal/body";
import { slopeRotation } from "../../traversal/terrain";
import type { Area, LevelModule, ShapeDef } from "../contract";
import { locationAt } from "../place";
import { shotAt, shotPose } from "../turns";
import { LAND_KINDS, type LandKind, type LandscapeDef } from "./contract";
import { ease, roll, stretch, track } from "./lines";

/** The land's trial values, in metres. */
export const LAND = Object.freeze({
  /** How far what is drawn may lie from what is walked on, where anyone can stand. */
  true: 0.03,
  /** How far out a step's side reaches at its foot where Elli can stand: as near as her body comes to it before it lifts her. */
  bank: 0.19,
  /** The lowest step that has a side. */
  step: 0.02,
  /** Where nobody stands, a bank: the lowest step that is one, how far its edge wanders to either side, and how much further out its foot lies. */
  slump: { from: 0.4, wander: 0.8, foot: 0.75 },
  /** How far to either side of a lane others walk, and the land stays true. */
  lane: 1.3,
  /** How far beyond where she can be there is land: to either side, behind, and towards the camera. */
  beyond: { side: 85, back: 85, front: 17 },
  /** How far the land under the camera's line to her feet stays below it. */
  under: 0.08,
  /** How far under a side view's camera the land lies, and how far before the lane it has come down to that, so that she stands on a hill and not behind one. */
  fore: { under: 1.9, by: 9.5 },
  /** How high over the water a peat shore is bare all over, and how high it is all overgrown, but for how much higher or lower that is from place to place. */
  peat: { from: 0.02, to: 0.14, uneven: 0.07 },
});

/** A land shape's top: a level or tilted plane over a rectangle. */
interface Top {
  id: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** Its height is a + bx·x + bz·z. */
  a: number;
  bx: number;
  bz: number;
  kind: number;
  /** Whether it is a strip of a slope that is drawn as one. */
  smooth?: boolean;
}

export const kindIndex = (k: LandKind): number => LAND_KINDS.indexOf(k);

/** The top of a shape, tilted as its slope is (../../traversal/terrain.ts `topAt`). */
export function topOf(s: ShapeDef, kind = 0): Top {
  const [cx, cy, cz] = s.at;
  const [hx, hy, hz] = [s.size[0] / 2, s.size[1] / 2, s.size[2] / 2];
  const { rx, rz } = s.slope ? slopeRotation(s.slope) : { rx: 0, rz: 0 };
  const top = { id: s.id, kind, x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz, a: cy + hy, bx: 0, bz: 0 };
  if (rz !== 0) {
    const mid = cx - hy * Math.sin(rz);
    top.x0 = mid - hx * Math.cos(rz);
    top.x1 = mid + hx * Math.cos(rz);
    top.bx = Math.tan(rz);
    top.a = cy + hy * Math.cos(rz) - top.bx * mid;
  } else if (rx !== 0) {
    const mid = cz + hy * Math.sin(rx);
    top.z0 = mid - hz * Math.cos(rx);
    top.z1 = mid + hz * Math.cos(rx);
    top.bz = -Math.tan(rx);
    top.a = cy + hy * Math.cos(rx) - top.bz * mid;
  }
  return top;
}

const topY = (t: Top, x: number, z: number) => t.a + t.bx * x + t.bz * z;
const holds = (t: Top, x: number, z: number) => x >= t.x0 - 1e-6 && x <= t.x1 + 1e-6 && z >= t.z0 - 1e-6 && z <= t.z1 + 1e-6;

/** Rolls from -1 to 1, `wide` metres to a roll, with half as large ones over them. */
const rolls = (x: number, z: number, wide: number) => (roll(x / wide + 31.7, z / wide - 12.3) * 0.67 + roll((x * 2.1) / wide - 7.1, (z * 2.1) / wide + 45.9) * 0.33 - 0.5) * 2;

/** Where a road runs by a point: how far from its middle, half its width, how deep its ruts are, from 0 to 1, and how much grows between them there, from 0, worn away, to 1. */
export interface Way {
  side: number;
  half: number;
  ruts: number;
  grown: number;
}

/** What the drawing of the land asks. */
export interface Land {
  def: LandscapeDef;
  seed: number;
  /** The rectangle Elli can be in: every location together. */
  play: Area;
  /** The rectangle that is drawn. */
  extent: Area;
  /** The ground someone can stand on, where the land is true to the shapes. */
  firm: readonly Area[];
  /** Its still water: each surface's height and stretch, whether it is the landscape's own, beyond play, and whether its shore is peat. */
  waters: readonly { y: number; area: Area; ours: boolean; dark: boolean; peaty: boolean }[];
  /** The top she walks on, or null off the land's shapes. */
  walked(x: number, z: number): number | null;
  /** How far it is to the firm ground, 0 on it. */
  loose(x: number, z: number): number;
  /** How high the land is drawn. */
  height(x: number, z: number): number;
  /** The share of each kind there, in the order of `LAND_KINDS`, summing to 1. */
  kinds(x: number, z: number): Float32Array;
  /** The road there, or null. */
  way(x: number, z: number): Way | null;
  /** The lowest line from a camera to Elli's feet that passes over there. Very high where none does. */
  line(x: number, z: number): number;
  /** The surface of the water there, or null where the land is dry. */
  water(x: number, z: number): number | null;
  /** Whether a made place draws its own ground there. */
  gap(x: number, z: number): boolean;
  /** Where the surface needs points of its own along x and z, for each step, slope and gap. */
  breaks: { x: readonly Break[]; z: readonly Break[] };
}

/** A line the surface's points lie on, `at`, over the stretch it matters for. */
export interface Break {
  at: number;
  from: number;
  to: number;
}

const lands = new WeakMap<LevelModule, Land | null>();

/** The land of `module`, worked out once, or null for a level without a landscape. */
export function landOf(module: LevelModule): Land | null {
  let land = lands.get(module);
  if (land === undefined) {
    land = module.landscape ? build(module, module.landscape) : null;
    lands.set(module, land);
  }
  return land;
}

/** The rectangle around `areas`. */
const around = (areas: readonly Area[]): Area => ({
  x: [Math.min(...areas.map((a) => a.x[0])), Math.max(...areas.map((a) => a.x[1]))],
  z: [Math.min(...areas.map((a) => a.z[0])), Math.max(...areas.map((a) => a.z[1]))],
});

/** How far `(x, z)` lies outside `a`, 0 within it. Asked hundreds of thousands of times as a level opens, so the slow sum is left for off its corners. */
export const outside = (a: Area, x: number, z: number): number => {
  const beside = Math.max(0, a.x[0] - x, x - a.x[1]);
  const before = Math.max(0, a.z[0] - z, z - a.z[1]);
  return beside === 0 ? before : before === 0 ? beside : Math.hypot(beside, before);
};

/** The side of a square that `nearestOf` sorts areas for, in metres. */
const SQUARE = 6;

/**
 * How far it is to the nearest of `areas`, 0 within one. It is asked hundreds of thousands of times as a level
 * opens, so each square of ground keeps those that could be the nearest to any place in it: no further from its
 * middle than the nearest to that, and the way across the square.
 */
function nearestOf(areas: readonly Area[]): (x: number, z: number) => number {
  const squares = new Map<number, readonly Area[]>();
  const sort = (i: number, j: number): readonly Area[] => {
    const off = areas.map((a) => outside(a, (i + 0.5) * SQUARE, (j + 0.5) * SQUARE));
    const most = Math.min(...off) + SQUARE * 1.4143;
    return areas.filter((_, n) => off[n]! <= most);
  };
  let last: readonly Area[] = [];
  let [lastI, lastJ] = [NaN, NaN];
  return (x, z) => {
    const i = Math.floor(x / SQUARE);
    const j = Math.floor(z / SQUARE);
    if (i !== lastI || j !== lastJ) {
      const key = (i + 0x4000) * 0x8000 + j + 0x4000;
      let here = squares.get(key);
      if (!here) squares.set(key, (here = sort(i, j)));
      [last, lastI, lastJ] = [here, i, j];
    }
    let best = Infinity;
    for (let n = 0; n < last.length; n++) {
      const off = outside(last[n]!, x, z);
      if (off < best) best = off;
    }
    return best;
  };
}

/**
 * How high the strips of a slope drawn as one are at a place: from the middle of each strip to the
 * middle of the next its height goes over into the next one's. Where only one of the two reaches, the
 * other is as high as what lies there, `floor`. Far below everything where neither does.
 */
function stripsOf(tops: readonly Top[]): (x: number, z: number, floor: number) => number {
  const rows = new Map<number, { from: number; to: number; tops: Top[] }>();
  for (const t of tops) if (t.smooth) (rows.get(t.z0) ?? rows.set(t.z0, { from: t.z0, to: t.z1, tops: [] }).get(t.z0)!).tops.push(t);
  const strips = [...rows.values()].sort((a, b) => a.from - b.from);
  const on = (i: number, x: number) => strips[i]!.tops.reduce((y, t) => (x >= t.x0 && x <= t.x1 ? Math.max(y, topY(t, x, strips[i]!.from)) : y), -Infinity);
  return (x, z, floor) => {
    let i = 0;
    while (i < strips.length && !(z >= strips[i]!.from && z <= strips[i]!.to)) i++;
    if (i === strips.length) return -Infinity;
    const { from, to } = strips[i]!;
    const off = (z - (from + to) / 2) / (to - from);
    const next = strips[off < 0 ? i - 1 : i + 1];
    const [here, there] = [on(i, x), next ? on(off < 0 ? i - 1 : i + 1, x) : on(i, x)];
    if (here === -Infinity && there === -Infinity) return -Infinity;
    const [a, b] = [here, there].map((y) => (y === -Infinity ? floor : y)) as [number, number];
    return a === -Infinity || b === -Infinity ? Math.max(a, b) : a + (b - a) * Math.abs(off);
  };
}

function build(module: LevelModule, def: LandscapeDef): Land {
  const shapes = new Map((module.shapes ?? []).map((s) => [s.id, s]));
  const tops: Top[] = def.ground.flatMap((g) => g.shapes.flatMap((id) => (shapes.has(id) ? [{ ...topOf(shapes.get(id)!, kindIndex(g.of)), ...(g.smooth ? { smooth: true } : {}) }] : [])));
  const strips = stripsOf(tops);
  const everything = kindIndex(def.around ?? "meadow");
  const play = around(module.locations.map((l) => l.area));
  const { side, back, front } = LAND.beyond;
  const extent: Area = { x: [play.x[0] - side, play.x[1] + side], z: [play.z[0] - back, play.z[1] + front] };
  const gaps = def.gaps ?? [];
  const floors = [...gaps, ...(module.buildings ?? []).map((b) => b.area)];
  const firm = firmOf(module, tops);
  const patches = (def.patches ?? []).map((p) => ({ kind: kindIndex(p.of), at: stretch(p.in) }));
  const roads = (def.roads ?? []).map((r) => ({ kind: kindIndex(r.of ?? "road"), plain: r.of === undefined, half: r.width / 2, ruts: (r.ruts ?? r.width >= 1.8) ? 1 : 0, at: track(r.line, r.width / 2 + 3) }));
  const leadsOn = roads.map((a) => roads.map((b) => runsOn(a.at.points, b.at.points) || runsOn(b.at.points, a.at.points)));
  const rises = (def.rises ?? []).map((r) => ({ spread: r.spread, at: track(r.line, r.spread * 1.15) }));
  const waters = (def.water ?? []).flatMap((w) => {
    const [shore, dark] = [kindIndex(w.shore ?? "mud"), w.dark === true];
    if ("in" in w) return [{ y: w.y, area: w.in, shore, ours: true, dark }];
    const s = shapes.get(w.shape);
    return s ? [{ y: s.at[1] + s.size[1] / 2, area: footprint(s), shore, ours: false, dark }] : [];
  });

  const walked = (x: number, z: number): number | null => {
    let best = -Infinity;
    for (const t of tops) if (!t.smooth && holds(t, x, z)) best = Math.max(best, topY(t, x, z));
    best = Math.max(best, strips(x, z, best));
    return best === -Infinity ? null : best;
  };
  const loose = nearestOf(firm);
  /** How far off the nearest floor of a made place or a building is. */
  const toFloor = (x: number, z: number) => floors.reduce((d, a) => Math.min(d, outside(a, x, z)), Infinity);
  const gap = (x: number, z: number) => gaps.some((a) => x > a.x[0] && x < a.x[1] && z > a.z[0] && z < a.z[1]);

  const lines = sightlines(module, extent, walked);
  const fores = foresOf(module, walked);

  /** The land `y` at a place on the tops `w` high, near a bank beside it: broken down here and slid out there, more so away from where anyone stands. */
  const slumped = (x: number, z: number, w: number, y: number, off: number): number => {
    const { from, wander, foot } = LAND.slump;
    let out = y;
    for (const t of tops) {
      if (t.smooth) continue;
      // Just within the other top, so that an edge has it to one side of it.
      const px = Math.min(t.x1 - 0.02, Math.max(t.x0 + 0.02, x));
      const pz = Math.min(t.z1 - 0.02, Math.max(t.z0 + 0.02, z));
      const d = Math.hypot(x - px, z - pz) - 0.02;
      if (d > wander + LAND.bank + foot) continue;
      const there = topY(t, px, pz);
      const rise = there - w;
      if (Math.abs(rise) < from || walked(px, pz)! - there > 0.02) continue;
      // At its ends it runs into the land beyond, which knows nothing of it.
      const ends = Math.abs(x - px) > Math.abs(z - pz) ? Math.min(pz - t.z0, t.z1 - pz) : Math.min(px - t.x0, t.x1 - px);
      const torn = ease(0, 0.9, off) * ease(0, 0.5, ends);
      const past = (rise > 0 ? d : -d) - torn * wander * rolls(px, pz, 1.6);
      const reach = LAND.bank + torn * foot * (0.35 + 0.65 * roll(px / 1.1 + 5.3, pz / 1.1));
      const share = past <= 0 ? 1 : Math.max(0, 1 - past / reach) ** (0.8 + 0.8 * roll(x * 1.7 + 9, z * 1.7));
      const bank = Math.min(w, there) + Math.abs(rise) * share;
      out = rise > 0 ? Math.max(out, bank) : Math.min(out, bank);
    }
    return out;
  };

  const height = (x: number, z: number): number => {
    const w = walked(x, z);
    const off = loose(x, z);
    const even = ease(0, 0.5, toFloor(x, z));
    let y: number;
    if (w !== null) {
      y = w;
      // The side of a higher step, out as far as Elli's body keeps from it, never quite straight, and
      // a gentler bank where nobody can stand.
      const reach = LAND.bank * (1 + 2 * ease(0, 1, off));
      for (const t of tops) {
        if (t.smooth) continue;
        const px = Math.min(t.x1, Math.max(t.x0, x));
        const pz = Math.min(t.z1, Math.max(t.z0, z));
        const d = Math.hypot(x - px, z - pz);
        if (d >= reach || d < 1e-6) continue;
        const rise = topY(t, px, pz) - w;
        if (rise < LAND.step) continue;
        y = Math.max(y, w + rise * Math.min(1, (1 - d / reach) ** (0.7 + 0.9 * roll(x * 1.7 + 9, z * 1.7))));
      }
      if (off > 0) y = slumped(x, z, w, y, off);
      y += (0.011 * rolls(x, z, 1.3) - 0.009 + 0.03 * rolls(x, z, 1.7) * ease(0, 1, off)) * even;
      if (off === 0) return y;
    } else {
      let sum = 0;
      let share = 0;
      let nearest = Infinity;
      for (const t of tops) {
        const px = Math.min(t.x1, Math.max(t.x0, x));
        const pz = Math.min(t.z1, Math.max(t.z0, z));
        const d2 = (x - px) ** 2 + (z - pz) ** 2;
        const top = topY(t, px, pz);
        // A block that lies under another doesn't pull the land down where the other's edge is.
        if (d2 < 16 && walked(px, pz)! - top > 0.02) continue;
        const k = 1 / (d2 * d2 + 1e-9);
        sum += k * top;
        share += k;
        nearest = Math.min(nearest, d2);
      }
      const away = Math.sqrt(nearest);
      y = share > 0 ? sum / share : 0;
      y += (0.05 * rolls(x, z, 1.7) * ease(0, 1.5, away) + 0.45 * rolls(x, z, 13) * ease(1, 14, away)) * even - 0.009 * (1 - ease(0, 0.6, away));
    }
    const free = ease(0.1, 2.5, off) * even;
    for (const f of fores) {
      const ahead = z - f.lane;
      const past = Math.max(0, f.from - x, x - f.to);
      if (ahead <= LAND.lane || past >= 12) continue;
      const most = f.eyes[Math.min(f.eyes.length - 1, Math.max(0, Math.round((x - f.from) * 2)))]! - LAND.fore.under;
      if (y > most) y += (most - y) * ease(LAND.lane, LAND.fore.by, ahead) * ease(12, 0, past) * free;
    }
    for (const r of rises) {
      const near = r.at.near(x, z);
      if (near) y += (near.y - y) * (1 - ease(0, r.spread * (0.85 + 0.15 * rolls(x, z, 5)), near.away)) * free;
    }
    for (const v of waters) {
      if (!v.ours) continue;
      // Down under the water from a ragged shore, and nearly level by it.
      const inside = depthIn(v.area, x, z) + 1.1 * rolls(x, z, 4.3) - 0.6;
      if (inside < -3) continue;
      const bed = v.y + 0.05 - (inside > 0 ? Math.min(1.1, inside * 0.22) : inside * 0.12);
      y += (Math.min(y, bed) - y) * ease(-3, 0, inside) * ease(0, 1.2, off);
    }
    // Under the camera's line to her feet, rounded off where it meets it.
    const most = lines.open(x, z) - LAND.under;
    const under = y > most + 0.15 ? most : y > most - 0.15 ? most - (most + 0.15 - y) ** 2 / 0.6 : y;
    return y + (under - y) * ease(0, 0.8, off);
  };

  const water = (x: number, z: number): number | null => {
    let best: number | null = null;
    for (const v of waters) if (outside(v.area, x, z) === 0 && height(x, z) < v.y) best = Math.max(best ?? -Infinity, v.y);
    return best;
  };

  /** The kinds without the roads over them. */
  const bare = (px: number, pz: number): Float32Array => {
    const out = new Float32Array(LAND_KINDS.length);
    // As it is a little way off, one way here and another there, so that no kind ends along a box's straight edge.
    let x = px + 1.1 * rolls(px, pz, 2.6);
    let z = pz + 1.1 * rolls(px + 40, pz - 17, 2.6);
    let w = walked(x, z);
    // But not from over a bank's edge: what lies in a bed doesn't lie on its banks.
    const own = walked(px, pz);
    if (w !== null && own !== null && Math.abs(w - own) >= LAND.slump.from) [x, z, w] = [px, pz, own];
    let nearest = Infinity;
    for (const t of tops) {
      const ex = Math.min(t.x1, Math.max(t.x0, x));
      const ez = Math.min(t.z1, Math.max(t.z0, z));
      const d2 = (x - ex) ** 2 + (z - ez) ** 2;
      if (w !== null) {
        // A little of the next shape's kind over its edge, where the two are about as high.
        const d = Math.sqrt(d2);
        const step = Math.abs(topY(t, ex, ez) - w);
        if (d === 0 ? step < 0.01 : d < 0.7 && step < 0.6) out[t.kind]! += d === 0 ? 1 : 0.5 * (1 - d / 0.7);
      } else out[t.kind]! += 1 / (d2 + 0.02) ** 2;
      nearest = Math.min(nearest, d2);
    }
    level(out);
    if (tops.length === 0) out[everything] = 1;
    else if (w === null) turn(out, everything, ease(0.3, 5, Math.sqrt(nearest) + 2 * rolls(x, z, 3)));
    const ragged = patches.length > 0 ? 0.6 * rolls(px, pz, 1.9) : 0;
    for (const p of patches) turn(out, p.kind, ease(-0.5, 0.5, p.at.inside(px, pz) + ragged));
    for (const v of waters) {
      const deep = depthIn(v.area, px, pz);
      if (deep <= -2.5) continue;
      const over = height(px, pz) - v.y;
      const bared = v.shore === PEAT ? ease(LAND.peat.to, LAND.peat.from, over + LAND.peat.uneven * rolls(px, pz, 2.4)) : ease(0.34, 0.08, over + 0.14 * rolls(px, pz, 1.4));
      turn(out, v.shore, bared * ease(-1.2, -0.2, deep + 0.7 * rolls(px, pz, 2.6)) * (v.ours ? ease(0, 0.6, loose(px, pz)) : 1));
    }
    return out;
  };

  const kinds = (x: number, z: number): Float32Array => {
    const out = bare(x, z);
    // Where a road fords a stream's bed, its stones show through.
    const stones = 1 - 0.7 * out[STONES]!;
    const snow = out[SNOW]!;
    for (const r of roads) {
      const near = r.at.near(x, z);
      // Its edge frays, the more the wider it is: what grows beside it comes in over it, and a footpath stays whole.
      const fray = Math.min(1, r.half / 0.6);
      if (near) turn(out, r.kind, ease(-0.35, 0.5 * fray, r.half - near.away + 0.3 * fray * rolls(x, z, 1.1)) * stones * (r.plain ? 1 - snow : 1));
    }
    return out;
  };

  const way = (x: number, z: number): Way | null => {
    let best: Way | null = null;
    let least = Infinity;
    let which = -1;
    const outs = roads.map((r, i) => {
      const near = r.at.near(x, z);
      if (!near) return Infinity;
      const out = near.away - r.half;
      if (out < least) {
        [least, which] = [out, i];
        best = { side: near.side, half: r.half, ruts: r.ruts, grown: 0 };
      }
      return out;
    });
    if (!best) return null;
    best = best as Way;
    // Where two roads cross, neither's ruts run on through the other. But they do into one that takes the road further, and past a footpath.
    const second = roads.reduce((d, r, i) => (i === which || r.ruts === 0 || leadsOn[which]![i] ? d : Math.min(d, outs[i]!)), Infinity);
    if (second < 1) best.ruts *= ease(0, 1, second);
    if (best.ruts > 0 && least < 1) best.ruts *= 1 - bare(x, z)[STONES]!;
    if (best.ruts > 0) best.grown = best.ruts * ease(0.36, 0.64, 0.62 * roll(x / 3.1 + 11, z / 3.1) + 0.38 * roll(x / 1.1, z / 1.1 + 7));
    // Nothing grows between the ruts of a lane trodden in snow.
    if (best.grown > 0 && roads[which]!.plain) best.grown *= 1 - bare(x, z)[SNOW]!;
    return best;
  };

  return {
    def,
    seed: def.seed ?? 1,
    play,
    extent,
    firm,
    waters: waters.map(({ y, area, ours, dark, shore }) => ({ y, area, ours, dark, peaty: shore === PEAT })),
    walked,
    loose,
    height,
    kinds,
    way,
    line: lines.line,
    water,
    gap,
    breaks: breaksOf(tops, gaps, walked),
  };
}

const STONES = kindIndex("stream-bed");
const PEAT = kindIndex("peat");
const SNOW = kindIndex("snow");

/** Whether the line `b` starts about where `a` ends, and goes on the same way. */
function runsOn(a: readonly { x: number; z: number }[], b: readonly { x: number; z: number }[]): boolean {
  if (a === b || a.length < 2 || b.length < 2) return false;
  const [p, q, r, s] = [a[a.length - 2]!, a[a.length - 1]!, b[0]!, b[1]!];
  if (Math.hypot(r.x - q.x, r.z - q.z) > 0.6) return false;
  const [ax, az, bx, bz] = [q.x - p.x, q.z - p.z, s.x - r.x, s.z - r.z];
  return ax * bx + az * bz > 0.8 * Math.hypot(ax, az) * Math.hypot(bx, bz);
}

/** How high a side view's camera stands over each half metre of its lane, from `from` to `to`. */
interface Fore {
  lane: number;
  from: number;
  to: number;
  eyes: Float32Array;
}

function foresOf(module: LevelModule, walked: (x: number, z: number) => number | null): Fore[] {
  return module.locations.flatMap((l) => {
    if (l.view !== "side") return [];
    const lane = l.lane ?? 0;
    const [from, to] = l.area.x;
    let ground = 0;
    const eyes = Float32Array.from({ length: Math.floor((to - from) * 2) + 1 }, (_, i) => {
      const x = from + i / 2;
      ground = walked(x, lane) ?? ground;
      return shotPose(shotAt(module, l.id, { x, z: lane }), { x, y: ground + body.center, z: lane }).position.y;
    });
    return [{ lane, from, to, eyes }];
  });
}

const footprint = (s: ShapeDef): Area => ({ x: [s.at[0] - s.size[0] / 2, s.at[0] + s.size[0] / 2], z: [s.at[2] - s.size[2] / 2, s.at[2] + s.size[2] / 2] });

const overlap = (a: Area, b: Area): Area | null => {
  const x: [number, number] = [Math.max(a.x[0], b.x[0]), Math.min(a.x[1], b.x[1])];
  const z: [number, number] = [Math.max(a.z[0], b.z[0]), Math.min(a.z[1], b.z[1])];
  return x[0] < x[1] && z[0] < z[1] ? { x, z } : null;
};

/**
 * The ground someone can stand on: the land's shapes within an isometric location, within a side
 * view's lane and either side of it where others walk, and within a turn, and a stride round each
 * figure and thing. There the land is true to the shapes.
 */
function firmOf(module: LevelModule, tops: readonly Top[]): Area[] {
  const places: Area[] = module.locations.flatMap((l) => {
    if (l.view === "iso") return [l.area];
    const lane = l.lane ?? 0;
    const on = overlap(l.area, { x: l.area.x, z: [lane - LAND.lane, lane + LAND.lane] });
    return on ? [on] : [];
  });
  for (const t of module.turns ?? []) places.push(t.area);
  for (const { at } of [...(module.actors ?? []), ...(module.objects ?? [])]) places.push({ x: [at.x - 0.8, at.x + 0.8], z: [at.z - 0.8, at.z + 0.8] });
  return places.flatMap((p) => tops.flatMap((t) => overlap(p, { x: [t.x0, t.x1], z: [t.z0, t.z1] }) ?? []));
}

/** How deep in `a` a point lies, below 0 outside it. */
const depthIn = (a: Area, x: number, z: number) => {
  const out = outside(a, x, z);
  return out > 0 ? -out : Math.min(x - a.x[0], a.x[1] - x, z - a.z[0], a.z[1] - z);
};

/** Makes the shares sum to 1. */
function level(shares: Float32Array): void {
  let sum = 0;
  for (const s of shares) sum += s;
  if (sum > 0) for (let i = 0; i < shares.length; i++) shares[i]! /= sum;
}

/** Turns `by` of the shares into `kind`. */
function turn(shares: Float32Array, kind: number, by: number): void {
  if (by <= 0) return;
  for (let i = 0; i < shares.length; i++) shares[i]! *= 1 - by;
  shares[kind]! += by;
}

/**
 * The lines the surface's points must lie on. A step takes its edge and the foot of its side, and two
 * tops that cross, as a slope running out into level ground, the line they cross on. So the surface
 * is the tops themselves there, however coarse it is elsewhere.
 */
function breaksOf(tops: readonly Top[], gaps: readonly Area[], walked: (x: number, z: number) => number | null): { x: Break[]; z: Break[] } {
  const out: { x: Break[]; z: Break[] } = { x: [], z: [] };
  const pad = LAND.bank;
  for (const t of tops) {
    if (t.smooth) continue;
    const [mx, mz] = [(t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2];
    /** Whether the ground across this edge lies lower or higher than the edge. */
    const steps = (x: number, z: number, edge: number, least: number = LAND.step) => tops.some((o) => o !== t && !o.smooth && holds(o, x, z) && Math.abs(topY(o, x, z) - edge) > least);
    // A bank's edge wanders, so it takes points in and out from it and along it.
    const { from: high, wander, foot } = LAND.slump;
    const [least, most] = [-wander, wander + foot];
    const across = [0.3, 0.55, 0.8, 1.05].map((u) => u * most);
    const every = (from: number, to: number): number[] => {
      const count = Math.ceil((to - from) / 0.35);
      return Array.from({ length: Math.max(0, count - 1) }, (_, i) => from + ((to - from) * (i + 1)) / count);
    };
    for (const [at, way] of [[t.x0, -1], [t.x1, 1]] as const) {
      out.x.push({ at, from: t.z0 - 1, to: t.z1 + 1 });
      if ([0.02, 0.25, 0.5, 0.75, 0.98].some((u) => steps(at + way * 0.05, t.z0 + (t.z1 - t.z0) * u, topY(t, at, mz))))
        for (const d of [pad / 2, pad]) out.x.push({ at: at + way * d, from: t.z0 - 1, to: t.z1 + 1 });
      if (steps(at + way * 0.05, mz, topY(t, at, mz), high) && topY(t, at, mz) > (walked(at + way * 0.05, mz) ?? Infinity)) {
        for (const d of [least, least / 2, ...across]) out.x.push({ at: at + way * d, from: t.z0 - 1, to: t.z1 + 1 });
        for (const z of every(t.z0, t.z1)) out.z.push({ at: z, from: at - most, to: at + most });
      }
    }
    for (const [at, way] of [[t.z0, -1], [t.z1, 1]] as const) {
      out.z.push({ at, from: t.x0 - 1, to: t.x1 + 1 });
      if ([0.02, 0.25, 0.5, 0.75, 0.98].some((u) => steps(t.x0 + (t.x1 - t.x0) * u, at + way * 0.05, topY(t, mx, at))))
        for (const d of [pad / 2, pad]) out.z.push({ at: at + way * d, from: t.x0 - 1, to: t.x1 + 1 });
      if (steps(mx, at + way * 0.05, topY(t, mx, at), high) && topY(t, mx, at) > (walked(mx, at + way * 0.05) ?? Infinity))
        for (const d of [least, least / 2, ...across]) out.z.push({ at: at + way * d, from: t.x0 - 1, to: t.x1 + 1 });
    }
    for (const o of tops) {
      if (o === t || o.smooth || o.x0 > t.x1 || o.x1 < t.x0 || o.z0 > t.z1 || o.z1 < t.z0) continue;
      if (t.bx !== o.bx) {
        const at = (o.a + o.bz * mz - t.a - t.bz * mz) / (t.bx - o.bx);
        if (at > Math.max(t.x0, o.x0) && at < Math.min(t.x1, o.x1)) out.x.push({ at, from: t.z0, to: t.z1 });
      }
      if (t.bz !== o.bz) {
        const at = (o.a + o.bx * mx - t.a - t.bx * mx) / (t.bz - o.bz);
        if (at > Math.max(t.z0, o.z0) && at < Math.min(t.z1, o.z1)) out.z.push({ at, from: t.x0, to: t.x1 });
      }
    }
  }
  for (const g of gaps) {
    out.x.push({ at: g.x[0], from: g.z[0], to: g.z[1] }, { at: g.x[1], from: g.z[0], to: g.z[1] });
    out.z.push({ at: g.z[0], from: g.x[0], to: g.x[1] }, { at: g.z[1], from: g.x[0], to: g.x[1] });
  }
  return out;
}

/** Higher than any land. */
const OPEN = 1000;

/**
 * The lines from the camera to Elli's feet, from every metre of ground she could stand on, by the
 * camera of the place she is in, through its turns too (../turns.ts `shotPose`). For each square of the
 * ground it keeps the lowest line over it. Away from the lines it opens steeply.
 */
function sightlines(module: LevelModule, extent: Area, walked: (x: number, z: number) => number | null): { open(x: number, z: number): number; line(x: number, z: number): number } {
  const [x0, z0] = [extent.x[0], extent.z[0]];
  const w = Math.ceil(extent.x[1] - x0) + 1;
  const h = Math.ceil(extent.z[1] - z0) + 1;
  const low = new Float32Array(w * h).fill(OPEN);
  const look = (x: number, z: number, location: string) => {
    const ground = walked(x, z);
    if (ground === null) return;
    const feet = { x, y: ground, z };
    const { position: eye } = shotPose(shotAt(module, location, feet), { x, y: ground + body.center, z });
    const [dx, dy, dz] = [eye.x - x, eye.y - ground, eye.z - z];
    const long = Math.hypot(dx, dz);
    if (long < 1e-6) return;
    // Every square within a stride of the line, up to where the camera stands and a little past it.
    for (let i = Math.floor(Math.min(x, eye.x) - x0) - 1; i <= Math.ceil(Math.max(x, eye.x) - x0) + 1; i++) {
      for (let j = Math.floor(Math.min(z, eye.z) - z0) - 1; j <= Math.ceil(Math.max(z, eye.z) - z0) + 2; j++) {
        if (i < 0 || j < 0 || i >= w || j >= h) continue;
        const [px, pz] = [x0 + i - x, z0 + j - z];
        const t = (px * dx + pz * dz) / (long * long);
        if (t < 0.02 || Math.abs(px * dz - pz * dx) / long > 0.8) continue;
        const y = ground + 0.05 + (dy - 0.05) * Math.min(1, t) - (t > 0.9 ? 0.5 : 0);
        const k = i + w * j;
        if (t <= 1.15 && y < low[k]!) low[k] = y;
      }
    }
  };
  for (const l of module.locations) {
    if (l.view === "side") for (let x = l.area.x[0]; x <= l.area.x[1]; x += 0.5) look(x, l.lane ?? 0, l.id);
    else {
      for (let x = l.area.x[0]; x <= l.area.x[1]; x += 1) for (let z = l.area.z[0]; z <= l.area.z[1]; z += 1) if (locationAt(module.locations, { x, z }) === l.id) look(x, z, l.id);
    }
  }
  const raw = low.slice();
  // Away from the lines it opens by this much a metre, so that the land never jumps.
  const open = 2.5;
  const near = (k: number, n: number, d: number) => {
    if (low[n]! + d * open < low[k]!) low[k] = low[n]! + d * open;
  };
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = i + w * j;
      if (i > 0) near(k, k - 1, 1);
      if (j > 0) near(k, k - w, 1);
      if (i > 0 && j > 0) near(k, k - w - 1, Math.SQRT2);
      if (i < w - 1 && j > 0) near(k, k - w + 1, Math.SQRT2);
    }
  for (let j = h - 1; j >= 0; j--)
    for (let i = w - 1; i >= 0; i--) {
      const k = i + w * j;
      if (i < w - 1) near(k, k + 1, 1);
      if (j < h - 1) near(k, k + w, 1);
      if (i < w - 1 && j < h - 1) near(k, k + w + 1, Math.SQRT2);
      if (i > 0 && j < h - 1) near(k, k + w - 1, Math.SQRT2);
    }
  return {
    line(x, z) {
      const i = Math.min(w - 2, Math.max(0, Math.floor(x - x0)));
      const k = i + w * Math.min(h - 2, Math.max(0, Math.floor(z - z0)));
      return Math.min(raw[k]!, raw[k + 1]!, raw[k + w]!, raw[k + w + 1]!);
    },
    open(x, z) {
      const u = Math.min(w - 1.001, Math.max(0, x - x0));
      const v = Math.min(h - 1.001, Math.max(0, z - z0));
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const k = i + w * j;
      const [fu, fv] = [u - i, v - j];
      return (low[k]! * (1 - fu) + low[k + 1]! * fu) * (1 - fv) + (low[k + w]! * (1 - fu) + low[k + w + 1]! * fu) * fv;
    },
  };
}

/** The ids of the level's shapes that its landscape draws in place of their boxes, or that are only its bounds, so that no box of theirs is drawn. */
export function landShapes(module: LevelModule): ReadonlySet<string> {
  let ids = drawn.get(module);
  if (!ids) {
    const d = module.landscape;
    ids = new Set(d ? [...d.ground.flatMap((g) => g.shapes), ...(d.bounds ?? []), ...(d.standing ?? []).flatMap((s) => s.shapes), ...(d.water ?? []).flatMap((w) => ("shape" in w ? [w.shape] : []))] : []);
    drawn.set(module, ids);
  }
  return ids;
}
const drawn = new WeakMap<LevelModule, ReadonlySet<string>>();

/** Whether a shape only holds Elli in, and so hides nothing. */
export const isBound = (module: LevelModule, id: string): boolean => module.landscape?.bounds?.includes(id) === true;
