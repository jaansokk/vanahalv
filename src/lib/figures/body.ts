// The body of a made person, and what its clothes are cut to: how wide and deep the trunk is at
// each height, the head's shape, the hands. The head has a plain face, with a nose, a brow, a jaw
// and ears, and no eyes or mouth. Built from the person's own proportions (./frame.ts) in the pose
// the clothes are cut in. Shapes are Claude's, from common proportions of the body.

import { Vector3 } from "three";
import type { SurfaceId } from "../made/surfaces";
import type { V3 } from "../made/kit";
import type { Drop } from "./beard";
import { boneNumber, type Frame, type Side } from "./frame";
import type { Net } from "./hang";
import { Weave, blend, curve, mix, smooth, type Knot, type Shares } from "./weave";

/** How wide the body is from its middle at a height: to either side, in front and behind, and where that middle is. */
export interface Section {
  side: number;
  front: number;
  back: number;
  z: number;
}

/** What the pieces of a person are built with. */
export interface Tailor {
  frame: Frame;
  weave: Weave;
  /** The trunk's own size at a height, without clothes. */
  trunk: (y: number) => Section;
  /** Heights on the person, in metres. */
  y: { neck: number; shoulder: number; armpit: number; chest: number; belt: number; hip: number; knee: number; ankle: number };
  /** Which bones a point on the trunk follows. */
  trunkFollows: (at: Vector3) => Shares;
  /** The net that cloth below the belt hangs by, and where a point of it is at a height and a way round, `out` metres off it. Null for a person nothing hangs from. */
  hang: { net: Net; knot: (y: number, angle: number, out: number) => Knot; hem: number } | null;
  /** The joints a full beard hangs by. Null for a person without one. */
  drop?: Drop | null;
}

export const SIDES = ["l", "r"] as const;
export const TURN = Math.PI * 2;

/** How square a section is seen from above: 2 is an oval. */
const SQUARE = 2.35;
/** A point on a section `out` metres off it, `angle` round from the front to the left. */
export function around(s: Section, y: number, angle: number, out = 0, square = SQUARE): Vector3 {
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const k = 2 / square;
  return new Vector3(Math.sign(sin) * Math.abs(sin) ** k * (s.side + out), y, s.z + Math.sign(cos) * Math.abs(cos) ** k * ((cos > 0 ? s.front : s.back) + out));
}

/** Measures a person: everything a piece needs but what hangs. */
export function measured(frame: Frame): Omit<Tailor, "hang"> {
  const b = frame.build;
  const k = b.height / 1.767;
  const [hip, neck] = [frame.at("thigh_l").y, frame.at("neck_01").y];
  const tall = neck - hip;
  const up = (share: number) => hip + share * tall;
  const shoulder = b.shoulders / 2;
  const [belly, bust] = [b.belly ?? 0, b.bust ?? 0];
  const n = b.neck / 2;
  const half = (v: readonly [number, number]) => [v[0] / 2, v[1] / 2] as const;
  const [[cw, cd], [ww, wd], [sw, sd]] = [half(b.chest), half(b.waist), half(b.seat)];
  // From below the seat to the neck: a height, then half the width, how deep in front and behind, and the middle.
  const keys: (readonly [number, number, number, number, number])[] = [
    [up(-0.2), sw * 0.88, sd * 0.78, sd * 0.86, -0.045 * k],
    [up(0.0), sw, sd * 0.92, sd * 1.05, -0.045 * k],
    [up(0.16), mix(sw, ww, 0.45), mix(sd, wd, 0.5) + belly * 0.75, mix(sd, wd, 0.4), -0.034 * k],
    [up(0.34), ww, wd + belly, wd * 0.95, -0.022 * k],
    [up(0.52), mix(ww, cw, 0.6), mix(wd, cd, 0.5) + belly * 0.6 + bust * 0.25, mix(wd, cd, 0.6), -0.018 * k],
    [up(0.7), cw, cd * 0.95 + bust, cd * 1.03, -0.02 * k],
    [up(0.82), cw * 1.03, cd * 0.88 + bust * 0.45, cd * 1.03, -0.024 * k],
    // The shoulder slopes from the neck to the top of the arm, which is as thick there as the arm is.
    [up(0.9), shoulder * 1.02, cd * 0.72, cd * 0.88, -0.032 * k],
    [up(0.945), shoulder * 1.0, cd * 0.56, cd * 0.7, -0.036 * k],
    [up(0.985), shoulder * 0.8, cd * 0.46, cd * 0.56, -0.038 * k],
    [up(1.02), shoulder * 0.48, n * 1.15, n * 1.2, -0.04 * k],
    [up(1.05), n * 1.18, n * 1.05, n * 1.1, -0.038 * k],
    [up(1.1), n, n, n * 1.02, -0.036 * k],
  ];
  const places = keys.map((q) => q[0]);
  const [side, front, back, z] = [1, 2, 3, 4].map((i) => curve(places, keys.map((q) => q[i]!))) as [(y: number) => number, (y: number) => number, (y: number) => number, (y: number) => number];

  const spine: (readonly [number, string])[] = [
    [up(0.32), "pelvis"],
    [up(0.43), "spine_01"],
    [up(0.57), "spine_02"],
    [up(0.76), "spine_03"],
    [up(1.0), "spine_03"],
    [up(1.07), "neck_01"],
  ];
  const trunkFollows = (at: Vector3): Shares => {
    let i = spine.findIndex(([y]) => at.y <= y);
    if (i < 0) i = spine.length - 1;
    const [low, high] = [spine[Math.max(0, i - 1)]!, spine[i]!];
    const u = i === 0 ? 1 : smooth(low[0], high[0], at.y);
    const own: Shares = [[boneNumber(low[1]), 1 - u], [boneNumber(high[1]), u]];
    // The top of the shoulder goes with the collarbone, and its outer end a little with the arm.
    const s = at.x > 0 ? "l" : "r";
    const far = Math.abs(at.x) / shoulder;
    const collar = smooth(0.4, 0.9, far) * smooth(up(0.68), up(0.86), at.y) * 0.75;
    const arm = smooth(0.85, 1.15, far) * smooth(up(0.62), up(0.8), at.y) * 0.25;
    return blend([[own, 1 - collar - arm], [[[boneNumber(`clavicle_${s}`), 1]], collar], [[[boneNumber(`upperarm_${s}`), 1]], arm]]);
  };
  return {
    frame,
    weave: new Weave(),
    trunk: (y) => ({ side: side(y), front: front(y), back: back(y), z: z(y) }),
    y: { neck, shoulder: frame.at("upperarm_l").y, armpit: up(0.78), chest: up(0.7), belt: up(0.33), hip, knee: frame.at("calf_l").y, ankle: frame.at("foot_l").y },
    trunkFollows,
  };
}

/** A hoop of points round a line: `ahead` is the first point's way from the middle, and they go round to the left of it as seen from behind. */
export function hoop(middle: Vector3, axis: Vector3, ahead: Vector3, count: number, radius: (angle: number) => number, follows: (at: Vector3) => Shares): Knot[] {
  const f = ahead.clone().addScaledVector(axis, -ahead.dot(axis)).normalize();
  const s = f.clone().cross(axis);
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * TURN;
    const r = radius(a);
    const at = middle.clone().addScaledVector(f, Math.cos(a) * r).addScaledVector(s, Math.sin(a) * r);
    return { at, follows: follows(at) };
  });
}

// The head, in heads from its middle: at each height, how wide it is to a side, and how far the face
// and the back of the head stand out.
const HEAD: readonly (readonly [number, number, number, number])[] = [
  [-0.5, 0.085, 0.32, -0.14],
  [-0.485, 0.14, 0.355, -0.05],
  [-0.44, 0.195, 0.372, 0.04],
  [-0.36, 0.243, 0.372, 0.15],
  [-0.24, 0.276, 0.37, 0.26],
  [-0.1, 0.297, 0.38, 0.35],
  [0.02, 0.308, 0.368, 0.4],
  [0.1, 0.318, 0.392, 0.425],
  [0.22, 0.322, 0.385, 0.435],
  [0.34, 0.292, 0.32, 0.4],
  [0.43, 0.215, 0.215, 0.305],
  [0.485, 0.11, 0.1, 0.17],
  [0.5, 0.02, 0.02, 0.03],
];
const headY = HEAD.map((r) => r[0]);
const [headSide, headFront, headBack] = [1, 2, 3].map((i) => curve(headY, HEAD.map((r) => r[i]!))) as [(y: number) => number, (y: number) => number, (y: number) => number];

/** A point on the head, `y` heads above its middle, `angle` round from the face to the left, `out` heads off it, in heads. */
export function onHead(y: number, angle: number, out = 0): Vector3 {
  const s: Section = { side: headSide(y), front: headFront(y), back: headBack(y), z: 0 };
  return around(s, y, angle, out, 2.2);
}

/** Puts a point given in heads from the middle of the head where the person's head is. */
export function headPlace(f: Frame, p: Vector3 | V3): Vector3 {
  const [x, y, z] = p instanceof Vector3 ? [p.x, p.y, p.z] : p;
  return f.from("Head", x * f.head, (y + 0.435) * f.head, (z + 0.02) * f.head);
}

export const HEAD_BONE: Shares = [[boneNumber("Head"), 1]];

/** The head, with a face of no features but a nose, a brow and ears, and the neck under it. */
export function head(t: Tailor, { of = "skin", young = false }: { of?: SurfaceId; young?: boolean } = {}): void {
  const { frame, weave } = t;
  const across = 26;
  // A child's face is short and round under a high brow: full cheeks, a small chin.
  const childish = (p: Vector3): Vector3 => {
    if (!young) return p;
    const cheeks = smooth(-0.5, -0.3, p.y) * smooth(0.12, -0.12, p.y);
    p.x *= 1 + 0.1 * cheeks;
    if (p.z > 0) p.z *= 1 - 0.09 * smooth(-0.2, -0.45, p.y) + 0.03 * cheeks;
    p.y += 0.045 * smooth(-0.15, -0.5, p.y);
    return p;
  };
  const heights = [-0.5, -0.485, -0.45, -0.39, -0.3, -0.19, -0.08, 0.02, 0.1, 0.2, 0.3, 0.38, 0.44, 0.48, 0.499];
  weave.sheet(of, heights.slice().reverse().map((y) => Array.from({ length: across }, (_, i) => ({ at: headPlace(frame, childish(onHead(y, (i / across) * TURN))), follows: HEAD_BONE }))), { round: true, closed: "both" });
  // The nose: a ridge down from the brow, widest at its foot.
  const nose: readonly (readonly [number, number, number])[] = [[0.09, 0.03, 0.4], [0.02, 0.034, 0.415], [-0.06, 0.046, 0.455], [-0.11, 0.062, 0.475], [-0.145, 0.055, 0.43], [-0.155, 0.04, 0.37]];
  const small = young ? 0.6 : 1;
  weave.sheet(of, nose.map(([y, w, z]) => [-1, -0.55, 0, 0.55, 1].map((u) => ({ at: headPlace(frame, [u * w * small, y * (young ? 0.8 : 1), mix(young && z > 0.4 ? mix(0.4, z, small) : z, 0.36, u * u)]), follows: HEAD_BONE }))));
  // Ears: a flat shell each, standing off a little behind.
  for (const out of [1, -1]) {
    const ear = [0.1, 0.075, 0.0, -0.08, -0.125].map((y, i) => {
      const w = [0.012, 0.062, 0.066, 0.045, 0.012][i]!;
      return Array.from({ length: 8 }, (_, n) => {
        const a = (n / 8) * TURN;
        const back = Math.sin(a) * w;
        return { at: headPlace(frame, [out * (0.308 + Math.cos(a) * 0.022 + Math.max(0, -back) * 0.5), y, -0.03 + back]), follows: HEAD_BONE };
      });
    });
    weave.sheet(of, ear, { round: true, closed: "both", flip: out > 0 });
  }
  // The neck, from inside the collar to inside the jaw.
  const n = frame.build.neck / 2;
  const [foot, top] = [frame.at("neck_01"), headPlace(frame, [0, -0.2, -0.09])];
  const shares = [[["spine_03", 1]], [["neck_01", 0.8], ["spine_03", 0.2]], [["neck_01", 0.6], ["Head", 0.4]], [["Head", 1]]] as const;
  weave.sheet(of, [-0.35, 0.25, 0.65, 1].map((u, i) => hoop(foot.clone().lerp(top, u), new Vector3(0, -1, 0), new Vector3(0, 0, 1), 14, () => n * [1.2, 1, 0.98, 1][i]!, () => shares[i]!.map(([name, w]) => [boneNumber(name), w] as const))).reverse(), { round: true });
}

/** The hands: a palm, four fingers that bend at two joints, and a thumb. */
export function hands(t: Tailor, { of = "skin" }: { of?: SurfaceId } = {}): void {
  const { frame, weave } = t;
  const h = frame.build.hand;
  for (const s of SIDES) {
    const out = s === "l" ? 1 : -1;
    // Laid out as the hand rests: the fingers outwards, the palm down, the thumb ahead.
    const place = (x: number, y: number, z: number) => frame.from(`hand_${s}`, out * x * h, y * h, z * h);
    const bone = (name: string, w = 1): Shares => [[boneNumber(`${name}_${s}`), w]];
    const ring = (x: number, y: number, z: number, thick: number, wide: number, count: number, follows: Shares): Knot[] =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * TURN;
        return { at: place(x, y + Math.cos(a) * thick, z + Math.sin(a) * wide), follows };
      });
    const palm = ([[-0.12, 0.085, 0.115, 0.0], [0.0, 0.085, 0.12, 0], [0.14, 0.085, 0.175, 0.01], [0.34, 0.08, 0.21, 0], [0.48, 0.065, 0.205, -0.01], [0.53, 0.04, 0.19, -0.01]] as const).map(([x, thick, wide, z], i) => ring(x, -0.01, z, thick, wide, 10, i === 0 ? blend([[bone("lowerarm"), 0.7], [bone("hand"), 0.3]]) : i < 4 ? bone("hand") : blend([[bone("hand"), 0.6], [bone("fingers"), 0.4]])));
    weave.sheet(of, palm, { round: true, closed: "last", flip: out > 0 });
    ([[0.15, 0.46, 0.93], [0.05, 0.5, 1.0], [-0.055, 0.49, 0.95], [-0.155, 0.45, 0.82]] as const).forEach(([z, from, to]) => {
      const long = to - from;
      const finger = ([[0, 0.05], [0.3, 0.05], [0.52, 0.047], [0.75, 0.042], [0.95, 0.034], [1, 0.015]] as const).map(([u, r]) => ring(from + long * u, -0.015, z * (1 + u * 0.05), r, r, 6, u < 0.4 ? bone("fingers") : u < 0.6 ? blend([[bone("fingers"), 0.5], [bone("tips"), 0.5]]) : bone("tips")));
      weave.sheet(of, finger, { round: true, closed: "last", flip: out > 0 });
    });
    const thumb = ([[0.05, -0.03, 0.09, 0.06], [0.2, -0.06, 0.2, 0.062], [0.36, -0.085, 0.27, 0.052], [0.5, -0.1, 0.29, 0.042], [0.55, -0.105, 0.293, 0.018]] as const).map(([x, y, z, r], i) => ring(x, y, z, r, r, 6, i === 0 ? bone("hand") : bone("thumb")));
    weave.sheet(of, thumb, { round: true, closed: "last", flip: out > 0 });
  }
}

/** How thick a leg is, as a radius, `u` of the way from the hip to the ankle. */
export function legAt(f: Frame): (u: number) => number {
  const r = f.build.thigh / 2;
  return curve([0, 0.2, 0.42, 0.53, 0.67, 0.85, 1], [r * 1.04, r, r * 0.8, r * 0.68, r * 0.68, r * 0.48, r * 0.43]);
}

/** A point down the middle of a leg, and what follows there: `u` of the way from the hip to the ankle. */
export function downLeg(f: Frame, s: Side, u: number): { at: Vector3; follows: Shares } {
  const [hip, knee, ankle] = [f.at(`thigh_${s}`), f.at(`calf_${s}`), f.at(`foot_${s}`)];
  const bend = (hip.y - knee.y) / (hip.y - ankle.y);
  const at = u < bend ? hip.clone().lerp(knee, u / bend) : knee.clone().lerp(ankle, (u - bend) / (1 - bend));
  const [below, thigh] = [smooth(bend - 0.07, bend + 0.07, u), smooth(-0.1, 0.09, u)];
  return { at, follows: [[boneNumber("pelvis"), 1 - thigh], [boneNumber(`thigh_${s}`), thigh * (1 - below)], [boneNumber(`calf_${s}`), below]] };
}
