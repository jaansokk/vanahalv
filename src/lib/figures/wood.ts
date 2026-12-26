// A body of dead wood: a pollard willow that walks. It stands on a person's skeleton (./frame.ts)
// and does what a person does, but nothing of it is flesh or cloth. Each limb is a hard piece that
// turns whole with its bone, and where two of them meet there is a burl, big enough to hide the
// joint however far it turns. Only the trunk gives a little, as its bones do.
//
// The wood is charred. What is black is bark in long plates, each a shape of its own that ends
// raggedly and stands off the wood under it. What is silver grey is that wood, seen in the cracks
// between them. Where a branch was cut from the tree there is a knot, and the heads are such knots:
// rings round one dark hollow, and nothing else of a face. The shapes are Claude's, after how an old
// pollard willow grows: a trunk that widens to its top, where every cut has healed into a lump.

import { CatmullRomCurve3, Euler, Quaternion, Vector3 } from "three";
import type { V3 } from "../made/kit";
import type { SurfaceId } from "../made/surfaces";
import { hash3 } from "../random";
import { SIDES, TURN, hoop, type Tailor } from "./body";
import { boneNumber, type Side } from "./frame";
import { blend, curve, mix, smooth, type Knot, type Shares, type Weave } from "./weave";

const BARK: SurfaceId = "woodCharred";
const CRACK: SurfaceId = "woodBurntGrey";
const HOLLOW: SurfaceId = "soot";

const only = (bone: string): Shares => [[boneNumber(bone), 1]];
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Slow unevenness from -1 to 1 along a line, another for each `seed`. */
const wanders = (t: number, seed: number) => 0.6 * Math.sin(t * 5.3 + seed * 2.4) + 0.4 * Math.sin(t * 11.7 + seed * 5.1);

interface Stem {
  /** Where its middle runs, from its foot to its end. */
  line: readonly Vector3[];
  /** How thick it is, as a radius, a share of the way along and round from what is ahead of it to its left. */
  thick: (t: number, angle: number) => number;
  /** Which bones it follows a share of the way along. A plate of bark is hard, and follows them as its own middle does. */
  on: (t: number) => Shares;
  /** How many plates of bark go round it: none for a root or a twig, which is bark all through. */
  plates: number;
  /** Rows along it, and points round the wood under the bark. */
  steps: number;
  sides: number;
  seed: number;
  /** How far the plates stand off the wood, as a share of its thickness, and how much they turn round it on their way. */
  deep?: number;
  twist?: number;
  /** Where along it there is bark, from one share to another. */
  from?: number;
  to?: number;
  /** Which way is ahead of it, for a stem that doesn't stand. */
  ahead?: Vector3;
  /** Fewer triangles in its bark, for a limb that is thinner than a trunk. */
  thin?: boolean;
  ends?: "both" | "last" | "first";
}

/** A stem of wood: a trunk, a limb, a finger. */
function stem(weave: Weave, { line, thick, on, plates, steps, sides, seed, deep = 0.2, twist = 0.5, from = 0, to = 1, ahead = v3(0, 0, 1), thin = false, ends = "both" }: Stem): void {
  const path = new CatmullRomCurve3(line as Vector3[], false, "centripetal");
  const long = path.getLength();
  const row = (t: number, count: number, radius: (a: number) => number, follows: Shares) => hoop(path.getPointAt(t), path.getTangentAt(t), ahead, count, radius, () => follows);
  const rows = Array.from({ length: steps + 1 }, (_, i) => i / steps);
  const under = plates ? 1 - deep * 0.55 : 1;
  weave.sheet(plates ? CRACK : BARK, rows.map((t) => row(t, sides, (a) => thick(t, a) * under, on(t))), { round: true, closed: ends });
  // A plate lies between two cracks, which open and close along it, and is broken across here and there.
  const f = v3(0, 0, 0);
  const place = (t: number, a: number, r: number): Vector3 => {
    const [middle, way] = [path.getPointAt(t), path.getTangentAt(t)];
    f.copy(ahead).addScaledVector(way, -ahead.dot(way)).normalize();
    const side = f.clone().cross(way);
    return middle.addScaledVector(f, Math.cos(a) * r).addScaledVector(side, Math.sin(a) * r);
  };
  const half = Math.PI / Math.max(1, plates);
  for (let k = 0; k < plates; k++) {
    const n = (i: number) => hash3(seed * 1.7 + k, i * 3.1, seed + 0.5);
    const middle = (t: number) => (k / plates) * TURN + twist * t + 0.35 * half * wanders(t * 0.7, seed);
    const start = Math.max(0, mix(from, to, 0.1 * n(1)));
    const end = Math.min(1, mix(from, to, 1 - 0.14 * n(2)));
    const count = Math.max(1, Math.round((long * (end - start)) / ((thin ? 0.34 : 0.26) + 0.24 * n(3))));
    const cuts = Array.from({ length: count + 1 }, (_, i) => mix(start, end, (i + (i > 0 && i < count ? (n(4 + i) - 0.5) * 0.7 : 0)) / count));
    for (let i = 0; i < count; i++) {
      const gap = 0.004 / long;
      const [a, b] = [cuts[i]! + (i ? gap : 0), cuts[i + 1]! - gap];
      const at = (a + b) / 2;
      if (b - a < 0.02) continue;
      const follows = on(at);
      const raised = 1 + deep * 0.6 * (n(20 + i) - 0.4);
      const rough = (t: number, s: number) => 1 + deep * 0.5 * (hash3(t * 9.7 + s, seed + k, i) - 0.5);
      const m = Math.max(1, Math.round((b - a) * steps * (thin ? 0.75 : 0.95)));
      // A crack is narrow for the most of it, and gapes where the wood has drawn apart. Two plates share it, and leave it unevenly.
      const gapes = (t: number, side: number) => 0.07 + 0.34 * Math.max(0, wanders(t * 0.8 + side * 3.7, seed + ((k + side + plates) % plates) * 2.3)) ** 1.5;
      const edge = (t: number, s: number) => middle(t) + s * half * (0.98 - gapes(t, s > 0 ? 0 : -1) + 0.1 * (hash3(t * 13.1, s, seed + k) - 0.5) - 0.35 * Math.abs((2 * (t - a)) / (b - a) - 1) ** 6);
      const across = (t: number, high: number): Knot[] => (thin ? [[-1, 0], [-0.8, 1], [0.8, 1], [1, 0]] : [[-1, 0], [-0.9, 0.98], [0.1, 1.04], [0.9, 0.98], [1, 0]]).map(([s, up]) => {
        const way = s === 0.1 ? middle(t) : mix(middle(t), edge(t, Math.sign(s!)), Math.abs(s!));
        const own = thick(t, way);
        return { at: place(t, way, own * mix(1 - deep * 1.05, raised * rough(t, s!), up! * high)), follows };
      });
      const lift = Math.min(0.24 * (b - a), 0.012 / long);
      weave.sheet(BARK, [across(a, 0), across(a + lift, 1), ...Array.from({ length: Math.max(0, m - 1) }, (_, j) => across(mix(a, b, (j + 1) / m), 1)), across(b - lift, 0.92), across(b, 0)], { tone: 0.82 + 0.36 * n(40 + i) });
    }
  }
}

/** A burl: a lump of bark over a joint, `r` metres across its half. */
function burl(weave: Weave, at: Vector3, r: number, follows: Shares, seed: number, [x, y, z]: V3 = [1, 1, 1]): void {
  const rows = [0.94, 0.62, 0.12, -0.4, -0.86];
  weave.sheet(BARK, rows.map((up, i) => Array.from({ length: 9 }, (_, j): Knot => {
    const a = (j / 9) * TURN + i * 0.35;
    const lump = r * (1 + 0.24 * (hash3(i * 2.1 + seed, j * 1.3, seed) - 0.5) * 2);
    const flat = Math.sqrt(1 - up * up);
    return { at: at.clone().add(v3(Math.sin(a) * flat * lump * x, up * lump * y, Math.cos(a) * flat * lump * z)), follows };
  })), { round: true, closed: "both" });
}

/** A place some of the way from one joint to the next, and off the straight line between them. */
const off = (a: Vector3, b: Vector3, u: number, x: number, z: number): Vector3 => a.clone().lerp(b, u).add(v3(x, 0, z));

export interface Bole {
  /** Dead shoots standing out of its head, and the stubs of cut ones. None where heads grow. */
  shoots?: number;
  stubs?: number;
  seed?: number;
}

/** The trunk: narrow over the legs, split up its front from between them, and widening to a pollard's lumpy head, with the stubs of cut branches on it. */
export function bole(t: Tailor, { shoots = 5, stubs = 5, seed = 3 }: Bole = {}): void {
  const { frame, weave, trunkFollows } = t;
  const b = frame.build;
  const [hip, neck] = [frame.at("thigh_l").y, frame.at("neck_01").y];
  const up = (share: number) => mix(hip, neck, share);
  const [low, high] = [up(-0.42), up(1.12)];
  const [seat, waist, chest] = [b.seat, b.waist, b.chest].map(([w, d]) => [w / 2, d / 2] as const) as [readonly [number, number], readonly [number, number], readonly [number, number]];
  const at = [-0.42, -0.24, -0.04, 0.2, 0.42, 0.66, 0.86, 0.98, 1.06, 1.12].map((s) => (s + 0.42) / 1.54);
  const wide = (i: 0 | 1) => curve(at, [seat[i] * 0.42, seat[i] * 0.84, seat[i], waist[i], waist[i] * 1.04, mix(waist[i], chest[i], 0.6), chest[i], chest[i] * 1.02, chest[i] * 0.8, chest[i] * 0.35]);
  const [side, deep] = [wide(0), wide(1)];
  const z = -0.02 * b.height;
  const line = [v3(0, low, z), v3(0.01, up(0.1), z), v3(0.022, up(0.45), z + 0.012), v3(-0.004, up(0.8), z - 0.008), v3(0, high, z)];
  // The split goes up the front a little to one side, and the wood is drawn in along it.
  const splits = (u: number, a: number) => {
    const from = Math.atan2(Math.sin(a - 0.12 - 0.5 * u), Math.cos(a - 0.12 - 0.5 * u));
    return smooth(0.3, 0.06, Math.abs(from)) * smooth(0.66, 0.3, u);
  };
  const lumps = (u: number, a: number) => smooth(0.62, 0.85, u) * (0.11 * Math.cos(3 * a + 0.6) + 0.07 * Math.cos(5 * a + 2.1 + u * 4)) + 0.05 * wanders(u * 1.2 + Math.cos(a), seed + Math.sin(a) * 0.6);
  stem(weave, {
    line,
    thick: (u, a) => {
      const [s, c] = [Math.sin(a) / side(u), Math.cos(a) / deep(u)];
      return (1 / Math.hypot(s, c)) * (1 + lumps(u, a)) * (1 - 0.45 * splits(u, a));
    },
    on: (u) => trunkFollows(v3(0, mix(low, high, u), 0)),
    plates: 13, steps: 15, sides: 24, seed, deep: 0.15, twist: 1.5, from: -0.05, to: 1.06,
  });
  const chestOn = only("spine_03");
  const top = up(0.98);
  // Every cut has healed into a lump, and the lumps have grown together.
  burl(weave, v3(0.01, top + 0.005, z), b.chest[0] * 0.5, chestOn, seed + 50, [0.98, 0.44, 0.76]);
  ([[0.8, 0.62, 0.075, 0.0], [1.5, 0.7, 0.115, 0.005], [2.5, 0.55, 0.12, 0.03], [-2.2, 0.62, 0.08, 0.02], [-1.45, 0.72, 0.1, -0.02], [-0.55, 0.6, 0.06, 0.0]] as const).forEach(([a, k, r, h], i) =>
    burl(weave, v3(Math.sin(a) * chest[0] * k, top + h, z + Math.cos(a) * chest[1] * k), r * (b.chest[0] / 0.5), chestOn, seed + i * 3, [1.1, 0.8, 1]));
  /** A place on the rim of its head, `a` round from the front to the left. */
  const rim = (a: number, k: number, h: number) => v3(Math.sin(a) * chest[0] * k, top + h, z + Math.cos(a) * chest[1] * k);
  ([[2.0, 0.09, 0.058], [-1.35, 0.13, 0.05], [2.95, 0.07, 0.052], [-2.4, 0.15, 0.044], [0.75, 0.06, 0.05], [-0.6, 0.08, 0.04]] as const).slice(0, stubs).forEach(([a, long, r], i) => {
    const [foot, out] = [rim(a, 0.66, -0.05), v3(Math.sin(a) * 0.75, 1, Math.cos(a) * 0.6).normalize()];
    const line = [foot, foot.clone().addScaledVector(out, long * 0.6 + 0.03), foot.clone().addScaledVector(out, long + 0.075)];
    const thick = (u: number, w: number) => r * (1.35 - 0.35 * smooth(0, 0.6, u) + 0.16 * smooth(0.6, 0.95, u)) * (1 + 0.1 * Math.cos(3 * w + i));
    stem(weave, { line, thick, on: () => chestOn, plates: 0, steps: 3, sides: 8, seed: seed + i * 7, ahead: v3(1, 0, 0), ends: "first" });
    // Its cut end, bleached, a little inside the ring of its bark.
    const end = line[2]!;
    weave.sheet(CRACK, [[0.004, 0.95], [0.001, 0.75]].map(([h, k]) => hoop(end.clone().addScaledVector(out, h!), out, v3(1, 0, 0), 8, (w) => thick(1, w) * k!, () => chestOn)), { round: true, closed: "last" });
  });
  ([[1.75, 0.4, 0.5], [-1.85, 0.48, 0.8], [1.45, 0.3, 1.25], [-1.25, 0.28, 0.3], [-1.1, 0.24, 1.5], [0.5, 0.2, 0.9]] as const).slice(0, shoots).forEach(([a, long, steep], i) => {
    const foot = rim(a, 0.82, -0.04);
    const out = v3(Math.sin(a), steep, Math.cos(a) * 0.8).normalize();
    const bend = v3(hash3(i, seed, 1) - 0.5, 0.5, hash3(i, seed, 2) - 0.5);
    twig(weave, [foot, foot.clone().addScaledVector(out, long * 0.45), foot.clone().addScaledVector(out, long * 0.8).addScaledVector(bend, long * 0.16), foot.clone().addScaledVector(out, long).addScaledVector(bend, long * 0.4)], 0.02, 0.008, () => chestOn);
  });
}

/** A thin dead shoot or a root's end, bark all through. */
function twig(weave: Weave, line: readonly Vector3[], r0: number, r1: number, on: (t: number) => Shares, { steps = 5, sides = 5, knots = 0.18, seed = 0 } = {}): void {
  const path = new CatmullRomCurve3(line as Vector3[], false, "centripetal");
  const way = path.getTangentAt(0.5);
  stem(weave, { line, thick: (t) => mix(r0, r1, t ** 0.8) * (1 + knots * wanders(t * 1.6, seed + r0 * 90)), on, plates: 0, steps, sides, seed, ahead: Math.abs(way.z) > 0.7 ? v3(0, 1, 0) : v3(0, 0, 1) });
}

/** The arms: two crooked limbs with a burl at the shoulder and at the elbow, and a hand of root ends. They reach past the knees by the build. */
export function boughs(t: Tailor, { seed = 11, thick = 1, stub = true, sleeved = false }: { seed?: number; thick?: number; stub?: boolean; /** Bare and thin above the elbow, where a sleeve is over it. */ sleeved?: boolean } = {}): void {
  const { frame, weave } = t;
  const r = (frame.build.upperArm / 2) * thick;
  for (const s of SIDES) {
    const out = s === "l" ? 1 : -1;
    const [shoulder, elbow, wrist] = [frame.at(`upperarm_${s}`), frame.at(`lowerarm_${s}`), frame.at(`hand_${s}`)];
    const own = seed + (s === "l" ? 0 : 5);
    const [upper, lower, hand] = [only(`upperarm_${s}`), only(`lowerarm_${s}`), only(`hand_${s}`)];
    if (!sleeved) burl(weave, shoulder, r * 1.3, blend([[only(`clavicle_${s}`), 0.5], [upper, 0.5]]), own);
    // No two limbs are crooked alike.
    const crook = s === "l" ? 1 : -0.7;
    stem(weave, { line: [shoulder, off(shoulder, elbow, 0.3, 0.03 * crook, 0.024), off(shoulder, elbow, 0.68, -0.022 * crook, 0.012 * crook), elbow], thick: (u, a) => r * (sleeved ? 0.72 : 1) * mix(1.16, 0.88, smooth(0, 0.5, u)) * (1 + 0.1 * smooth(0.8, 1, u)) * (1 + 0.07 * Math.cos(2 * a + own)), on: () => upper, plates: sleeved ? 0 : 5, thin: true, steps: 6, sides: 7, seed: own, twist: 1.3 * out, from: 0.04, to: 1 });
    burl(weave, elbow.clone().add(v3(0, 0, -0.006)), r * (sleeved ? 0.74 : 0.98), blend([[upper, 0.5], [lower, 0.5]]), own + 1, [1, 1.12, 1.05]);
    stem(weave, { line: [elbow, off(elbow, wrist, 0.28, 0.028 * out, -0.026), off(elbow, wrist, 0.68, -0.028 * crook, 0.014), wrist], thick: (u, a) => r * mix(0.86, 0.6, smooth(0.05, 0.75, u)) * (1 + 0.2 * smooth(0.82, 1, u)) * (1 + 0.08 * Math.cos(2 * a + own + 1)), on: () => lower, plates: 5, thin: true, steps: 6, sides: 7, seed: own + 2, twist: -1.2 * out, from: 0.02, to: 0.99 });
    if (stub && s === "r") {
      const foot = off(elbow, wrist, 0.22, 0, 0);
      twig(weave, [foot, foot.clone().add(v3(out * 0.07, 0.05, -0.035)), foot.clone().add(v3(out * 0.115, 0.13, -0.06))], r * 0.42, r * 0.2, () => lower, { steps: 3 });
    }
    rootHand(t, s, r * 0.6, hand);
  }
}

/** Each finger of a hand of roots, in hand's lengths as the hand rests, its fingers outwards and its palm down: across to the thumb's side, how far it reaches, how much of the wrist's thickness it has, and how it strays. */
const FINGERS: readonly (readonly [number, number, number, number])[] = [[0.2, 1.0, 0.72, 0.1], [0.05, 1.12, 0.8, -0.03], [-0.12, 0.98, 0.74, 0.05], [-0.25, 0.74, 0.6, -0.09]];

/** A hand of root ends: the wood of the wrist parts into four long fingers and a thumb, which bend where a person's do. */
function rootHand(t: Tailor, s: Side, r: number, hand: Shares): void {
  const { frame, weave } = t;
  const h = frame.build.hand;
  const out = s === "l" ? 1 : -1;
  const place = (x: number, y: number, z: number) => frame.from(`hand_${s}`, out * x * h, y * h, z * h);
  const [fingers, tips, thumb] = [only(`fingers_${s}`), only(`tips_${s}`), only(`thumb_${s}`)];
  burl(weave, place(0.05, 0, 0), r * 1.25, hand, 31 + out, [1.1, 1, 1.15]);
  FINGERS.forEach(([z, far, thick, stray], i) => {
    // Drawn in three straight lengths, since each is hard and only bends between them.
    const at = [place(0, 0, z * 0.3), place(0.28, 0.02, z * 0.8), place(0.5, 0.01, z), place(0.73, -0.035 + stray * 0.3, z * 1.25 + stray * 0.5), place(far * 0.9, -0.02, z * 1.35 + stray), place(far, -0.05, z * 1.35 + stray * 1.4)] as const;
    const on = (u: number): Shares => (u < 0.46 ? hand : u < 0.54 ? blend([[hand, 0.5], [fingers, 0.5]]) : u < 0.7 ? fingers : u < 0.76 ? blend([[fingers, 0.5], [tips, 0.5]]) : tips);
    twig(weave, at, r * thick, r * 0.2, (u) => on(u * far), { steps: 8, sides: 5, seed: i * 1.7 + out });
  });
  twig(weave, [place(0.02, -0.02, 0.05), place(0.16, -0.05, 0.2), place(0.4, -0.08, 0.36), place(0.62, -0.13, 0.36)], r * 0.72, r * 0.2, (u) => (u < 0.24 ? hand : thumb), { steps: 5, sides: 5, seed: 9 });
}

/** The roots of a foot: which way each goes from straight ahead, outwards, in degrees, how far, in feet's lengths, and how thick it is against the shin. */
const ROOTS: readonly (readonly [number, number, number])[] = [[4, 0.92, 0.62], [38, 0.84, 0.56], [82, 0.6, 0.5], [-34, 0.66, 0.52], [148, 0.42, 0.52], [-128, 0.36, 0.46]];

/** The legs: the split trunk's two halves, with a burl for a knee, that spread into roots on the ground. */
export function rootLegs(t: Tailor, { seed = 23, thick = 1 }: { seed?: number; thick?: number } = {}): void {
  const { frame, weave } = t;
  const r = (frame.build.thigh / 2) * thick;
  const long = frame.build.foot;
  for (const s of SIDES) {
    const out = s === "l" ? 1 : -1;
    const own = seed + (s === "l" ? 0 : 4);
    const [hip, knee, ankle] = [frame.at(`thigh_${s}`), frame.at(`calf_${s}`), frame.at(`foot_${s}`)];
    const [thigh, calf, foot, ball] = [only(`thigh_${s}`), only(`calf_${s}`), only(`foot_${s}`), only(`ball_${s}`)];
    const crook = s === "l" ? 1 : -0.6;
    stem(weave, { line: [hip.clone().add(v3(-out * 0.01, 0.05, 0)), off(hip, knee, 0.35, out * 0.018, 0.012 * crook), off(hip, knee, 0.72, -0.012 * crook, 0.02), knee], thick: (u, a) => r * mix(0.8, 1, smooth(0, 0.14, u)) * mix(1.0, 0.84, smooth(0.15, 0.85, u)) * (1 + 0.07 * Math.cos(2 * a + own)), on: () => thigh, plates: 7, thin: true, steps: 6, sides: 9, seed: own, twist: 0.8 * out, from: 0, to: 1 });
    burl(weave, knee.clone().add(v3(0, 0, 0.004)), r * 0.84, blend([[thigh, 0.5], [calf, 0.5]]), own + 1, [0.98, 1.1, 1.05]);
    stem(weave, { line: [knee, off(knee, ankle, 0.35, -out * 0.014, -0.014), off(knee, ankle, 0.72, 0.012 * crook, 0.006), ankle.clone().add(v3(0, -0.012, 0))], thick: (u, a) => r * (mix(0.84, 0.74, smooth(0, 0.45, u)) + 0.42 * smooth(0.5, 1, u) ** 1.6) * (1 + (0.06 + 0.1 * smooth(0.6, 1, u)) * Math.cos(3 * a + own)), on: () => calf, plates: 7, thin: true, steps: 7, sides: 9, seed: own + 2, twist: -0.6 * out, from: 0, to: 1.08 });
    // The foot's own wood, from which its roots go out and down into nothing.
    burl(weave, v3(ankle.x, ankle.y * 0.62, ankle.z), r * 1.06, foot, own + 3, [1, 0.62, 1]);
    const bends = frame.at(`ball_${s}`).z;
    ROOTS.forEach(([degrees, far, k], i) => {
      const a = ((degrees + (hash3(i, own, 3) - 0.5) * 14) * Math.PI) / 180;
      const way = v3(Math.sin(a) * out, 0, Math.cos(a));
      const across = v3(way.z, 0, -way.x);
      const l = long * far * (0.92 + 0.2 * hash3(i, own, 5));
      const r0 = r * k;
      const at = (u: number, y: number, bend: number) => v3(ankle.x, y, ankle.z).addScaledVector(way, l * u).addScaledVector(across, l * bend);
      const bend = (hash3(i, own, 7) - 0.5) * 0.4;
      const line = [at(0.05, ankle.y * 0.85, 0), at(0.3, ankle.y * 0.62, bend * 0.4), at(0.56, r0 * 0.62 + 0.012, bend), at(0.8, r0 * 0.4 + 0.004, bend * 0.5), at(1, 0.009, -bend * 0.4)];
      twig(weave, line, r0, 0.008, (u) => (ankle.z + way.z * l * u > bends ? ball : foot), { steps: 6, sides: 5, knots: 0.12, seed: i + own });
      // Some fork.
      if (i < 3) {
        const from = at(0.55, r0 * 0.5 + 0.008, bend * 0.9);
        const to = from.clone().addScaledVector(way, l * 0.26).addScaledVector(across, (i % 2 ? 1 : -1) * l * 0.26);
        const on = from.z > bends ? ball : foot;
        twig(weave, [from, from.clone().lerp(to, 0.5).setY(r0 * 0.3 + 0.004), to.setY(0.008)], r0 * 0.5, 0.007, () => on, { steps: 3, seed: i });
      }
    });
  }
}

export interface Stalk {
  /** Where its head is: to the left of the person's middle, up from the ground and ahead, in metres. In the place of a person's head by default. */
  at?: V3;
  /** How large the head is, chin to crown, in metres: as the build has it by default. */
  size?: number;
  /** How the head is held: nodding forward, leaned to the left and turned to the left, in degrees. */
  tilt?: V3;
  /** How thick the stalk is at its foot, as a radius, and how far it bows out on its way, in metres. */
  thick?: number;
  bow?: number;
  /** With `at`, how much it moves as the person's head would, from 0 to 1: the rest of it stands with the trunk. The build's neck should be short then, for all of them to turn about the trunk's top. */
  sways?: number;
  /** Fewer triangles, for one of many. */
  plain?: boolean;
  seed?: number;
}

/** A head on a stalk of its own: a crooked shoot out of the pollard's top that ends in a knot of wood, with one dark hollow and no face. */
export function stalk(t: Tailor, { at, size, tilt = [8, 14, -6], thick, bow = 0.07, sways = 1, plain = false, seed = 41 }: Stalk = {}): void {
  const { frame, weave } = t;
  const high = size ?? frame.head;
  const middle = at ? v3(...at) : frame.at("Head").add(v3(0, 0.42 * frame.head, 0));
  const r0 = thick ?? frame.build.neck / 2;
  const foot = frame.at("neck_01").add(v3(middle.x * (at ? 0.3 : 0.16), at ? -0.13 : -0.05, (middle.z - frame.at("neck_01").z) * (at ? 0.35 : 0.2)));
  // A head in the middle turns as a person's does. One of many moves with the stalks together, some more than others.
  const [root, head] = [only("spine_03"), only("Head")];
  const upper = at ? blend([[head, sways], [root, 1 - sways]]) : only("neck_01");
  const holds = at ? upper : head;
  const turn = new Quaternion().setFromEuler(new Euler((tilt[0] * Math.PI) / 180, (tilt[2] * Math.PI) / 180, (-tilt[1] * Math.PI) / 180, "YXZ"));
  const end = middle.clone().add(v3(0, -0.36 * high, -0.1 * high).applyQuaternion(turn));
  const aside = Math.sign(middle.x || 1);
  // Out first, and then up to the light, as a shoot grows.
  const flat = Math.min(1, Math.abs(middle.x) / Math.max(0.1, middle.y - foot.y));
  const line = [
    foot,
    foot.clone().lerp(end, 0.28).add(v3(aside * bow * (0.4 + flat), -0.05 * flat, 0.26 * bow)),
    foot.clone().lerp(end, 0.62).add(v3(aside * bow * (flat - 0.75), -0.075 * flat, -0.31 * bow)),
    end,
    middle.clone().lerp(end, 0.4),
  ];
  stem(weave, { line, thick: (u, a) => r0 * (mix(1.25, 0.72, smooth(0, 0.42, u)) + 0.16 * smooth(0.72, 0.95, u)) * (1 + 0.09 * wanders(u * 2, seed) + 0.07 * Math.cos(2 * a + seed)), on: (u) => blend([[root, 1 - smooth(0, 0.2, u)], [upper, smooth(0, 0.2, u)]]), plates: plain ? 4 : 6, thin: plain, steps: plain ? 5 : 9, sides: plain ? 6 : 8, seed, deep: 0.2, twist: 1.2 * aside, from: 0, to: 1.1, ends: "last" });
  // Where the knot nods on its stalk there is a burl, as at every joint.
  if (!at) burl(weave, end, r0 * 0.96, blend([[upper, 0.5], [head, 0.5]]), seed + 1);
  knot(weave, middle, high, turn, holds, plain, seed);
}

/** A knot of wood as big as a head: rings round a dark hollow that goes well into it, wider at the brow than below, and rough behind. */
function knot(weave: Weave, middle: Vector3, high: number, turn: Quaternion, follows: Shares, plain: boolean, seed: number): void {
  const count = plain ? 9 : 16;
  // From the hollow's middle outwards and round to the back: an angle from straight ahead, and how far out the wood stands there.
  const place = (angle: number, out: number, j: number): Knot => {
    const a = (j / count) * TURN;
    // The hollow is taller than it is wide, and not in the middle.
    const [x, y] = [-Math.sin(a), Math.cos(a)];
    const rough = 1 + (angle > 0.75 ? 0.12 : 0.05) * (hash3(j * 1.9, angle * 3.3, seed) - 0.5) * 2;
    const p = v3(Math.sin(angle) * x, Math.sin(angle) * y, Math.cos(angle)).multiplyScalar(out * rough);
    const open = smooth(1.2, 0.35, angle);
    p.x *= 0.37 * mix(1, 0.86, open) * (1 + 0.14 * p.y);
    p.y = p.y * 0.5 * mix(1, 1.12, open) - 0.05 * open;
    p.z *= 0.42;
    return { at: p.multiplyScalar(high).applyQuaternion(turn).add(middle), follows };
  };
  const row = ([angle, out]: readonly [number, number]) => Array.from({ length: count }, (_, j) => place(angle, out, j));
  const sheet = (surface: SurfaceId, rows: readonly (readonly [number, number])[], closed?: "first" | "last") => weave.sheet(surface, rows.map(row), { round: true, closed });
  const lip = 0.5;
  sheet(HOLLOW, [[0.5, 0.2], [0.52, 0.55], [lip, 0.86]], "first");
  sheet(BARK, [[lip, 0.86], [lip + 0.03, 1.06], [lip + 0.17, 1.12], [lip + 0.25, 1.0]]);
  sheet(CRACK, [[lip + 0.25, 1.0], [lip + 0.29, 0.955], [lip + 0.35, 0.98]]);
  if (plain) {
    sheet(BARK, [[lip + 0.35, 0.98], [lip + 0.42, 1.05], [lip + 0.9, 1.03], [1.95, 1.02], [2.6, 0.92]], "last");
    return;
  }
  sheet(BARK, [[lip + 0.35, 0.98], [lip + 0.4, 1.05], [lip + 0.62, 1.06], [lip + 0.7, 0.97]]);
  sheet(CRACK, [[lip + 0.7, 0.97], [lip + 0.74, 0.93], [lip + 0.8, 0.95]]);
  sheet(BARK, [[lip + 0.8, 0.95], [lip + 0.86, 1.02], [1.7, 1.03], [2.1, 1.02], [2.6, 0.92]], "last");
}
