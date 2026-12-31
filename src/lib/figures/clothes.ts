// Clothes from the neck down, each a piece of its own that a person's description lists
// (./person.ts). Every piece is cut to the person's own body (./body.ts), so the same shirt fits a
// slight man and a stout one. What hangs below the belt goes on the person's net (./hang.ts), and
// the rest on the skeleton. No piece has any pattern or ornament: that is living heritage, and is
// not added here. Shapes and measures are Claude's, after the photographs the figures credit.

import { Vector3 } from "three";
import type { SurfaceId } from "../made/surfaces";
import { SIDES, TURN, around, downLeg, hoop, legAt, type Section, type Tailor } from "./body";
import { boneNumber, type Frame } from "./frame";
import { blend, curve, mix, rumple, smooth, type Knot, type Shares } from "./weave";

const DOWN = new Vector3(0, -1, 0);
const AHEAD = new Vector3(0, 0, 1);

/** How much shorter a child's trunk is than a grown person's, from the chest to the belt and from the neck to the shoulder: what is cut in metres there is cut by so much less. */
const shortOf = ({ y }: Pick<Tailor, "y">): readonly [number, number] => [Math.min(1, (y.chest - y.belt) / 0.178), Math.min(1, (y.neck - y.shoulder) / 0.06)];

/** Where the cloth of a shirt, a bodice or a coat is above the belt: off the body by `ease`, falling from the chest rather than following the waist in, by `loose`, and drawn in at the belt. */
export function bodiceAt(t: Tailor, ease: number, loose: number, belted: boolean): (y: number) => Section {
  const { trunk, y } = t;
  const chest = trunk(y.chest);
  const k = shortOf(t)[0];
  return (at) => {
    const own = trunk(at);
    const falls = smooth(y.chest + 0.02 * k, y.chest - 0.08 * k, at) * loose;
    const drawn = belted ? smooth(y.belt + 0.11 * k, y.belt - 0.01, at) : 0;
    const wide = (mine: number, high: number) => mix(Math.max(mine, mix(mine, high, falls)), mine, drawn) + ease * (1 - 0.7 * drawn) * (1 - 0.75 * smooth(y.shoulder - 0.03, y.neck, at));
    return { side: wide(own.side, chest.side), front: wide(own.front, chest.front), back: wide(own.back, chest.back), z: own.z };
  };
}

export interface Bodice {
  of: SurfaceId;
  /** How far it stands off the body, in metres, and how much of the waist it hides, from 0 to 1. */
  ease?: number;
  loose?: number;
  /** Drawn in at the belt, with the cloth lying over it a little. */
  belted?: boolean;
  /** Open at the front from the neck down, this wide at the belt, in radians: a coat worn open. */
  open?: number;
  /** A standing band at the neck, this high in metres. */
  collar?: number;
  /** Worn unbelted, what hangs below the belt goes on from it without a seam. */
  into?: Omit<Hanging, "of">;
  /** How low the neck is cut in front, in metres. */
  neckline?: number;
}

/** What covers the trunk from the neck to the belt: a shirt's, a blouse's or a coat's body. */
export function bodice(t: Tailor, { of, ease = 0.016, loose = 0.8, belted = true, open = 0, collar = 0.02, neckline = 0, into }: Bodice): void {
  const { weave, y } = t;
  const at = bodiceAt(t, ease, loose, belted);
  const n = into ? ROUND + (open ? 1 : 0) : 30;
  const top = y.neck + 0.012;
  const [k, j] = shortOf(t);
  const marks = [top, top - 0.016, y.neck - 0.004, y.neck - 0.022 * j, y.shoulder + 0.034 * j, y.shoulder + 0.012 * j, y.shoulder - 0.03 * j, y.armpit, y.chest, mix(y.chest, y.belt, 0.25), mix(y.chest, y.belt, 0.5), mix(y.chest, y.belt, 0.72), y.belt + 0.05 * k];
  // Over a hump it takes twice as many rows to be round.
  const above = t.frame.build.hump ? marks.flatMap((h, i) => (i > 3 && i < marks.length - 1 ? [h, mix(h, marks[i + 1]!, 0.5)] : [h])) : marks;
  const heights = [...above, ...(into ? [y.belt + 0.03 * k, y.belt + 0.012] : [y.belt + 0.022 * k, y.belt - 0.005])];
  const angles = open ? Array.from({ length: n }, (_, i) => mix(1, TURN - 1, i / (n - 1))) : Array.from({ length: n }, (_, i) => (i / n) * TURN);
  weave.sheet(of, heights.map((h, r) => angles.map((a, i) => {
    // Worn open, its edges run from the neck's side to `open` at the belt.
    const edge = open ? mix(0.35, open, smooth(top, y.chest, h)) : 0;
    const way = open ? mix(edge, TURN - edge, i / (n - 1)) : a;
    const low = r < 3 ? neckline * Math.max(0, Math.cos(way)) ** 2 : 0;
    const crease = h < y.shoulder + 0.03 * j ? 0.005 * (loose + 0.3) * rumple(Math.sin(way) * 0.2, h, Math.cos(way) * 0.2) : 0;
    if (into && t.hang && r === heights.length - 1) return hangsAt(t.hang, into, h, 0, way);
    const p = around(at(h), h - low, way, crease);
    return { at: p, follows: t.trunkFollows(p) };
  })), { round: !open });
  if (collar > 0 && !open) {
    const s = at(top);
    const ring = (h: number, out: number) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TURN;
      const p = around(s, h, a, out);
      return { at: p, follows: t.trunkFollows(new Vector3(0, top, 0)) };
    });
    weave.sheet(of, [ring(top + collar, -0.012), ring(top + collar, 0.002), ring(top - 0.014, 0.006)], { round: true });
  }
}

export interface Sleeves {
  of: SurfaceId;
  /** How far it stands off the arm at the shoulder and above the wrist, in metres. */
  ease?: number;
  full?: number;
  /** Gathered into a band at the wrist. Otherwise it ends open. */
  cuff?: boolean;
  /** How far down the arm it comes: 1 is the wrist. */
  to?: number;
}

export function sleeves(t: Tailor, { of, ease = 0.014, full = 0.026, cuff = true, to = 1 }: Sleeves): void {
  const { frame, weave } = t;
  const arm = frame.build.upperArm / 2;
  for (const s of SIDES) {
    const [shoulder, elbow, wrist] = [frame.at(`upperarm_${s}`), frame.at(`lowerarm_${s}`), frame.at(`hand_${s}`)];
    const [upper, whole] = [shoulder.distanceTo(elbow), shoulder.distanceTo(elbow) + elbow.distanceTo(wrist)];
    const end = whole * to + (cuff ? -0.012 : 0.012);
    const own = curve([0, 0.03, upper * 0.45, upper, upper * 1.3, whole], [arm * 1.02, arm * 1.08, arm * 1.02, arm * 0.86, arm * 0.88, arm * 0.6]);
    const loose = curve([-0.01, 0.06, upper * 0.6, end - 0.08, end - 0.035, end], cuff ? [0.004, ease, ease * 1.2, full, full * 0.55, 0.004] : [0.004, ease, ease * 1.1, full, full, full]);
    // Over the end of the shoulder it is round, as the shoulder is, and goes in under the bodice.
    const cap = arm * 0.9;
    const dome = (d: number) => (d < 0 ? Math.sqrt(Math.max(0, 1 - (d / cap) ** 2)) : 1);
    const steps = [-0.985, -0.88, -0.66, -0.36].map((u) => u * cap).concat([0, 0.035, 0.08, upper * 0.55, upper - 0.05, upper - 0.015, upper + 0.02, upper + 0.06, mix(upper, end, 0.45), mix(upper, end, 0.68), end - 0.06, end - 0.035, end - 0.018, end]);
    const follows = (d: number, at: Vector3): Shares => {
      const [on, bent] = [smooth(-0.045, 0.05, d), smooth(upper - 0.05, upper + 0.05, d)];
      const trunk: Shares = blend([[t.trunkFollows(at), 0.4], [[[boneNumber(`clavicle_${s}`), 1]], 0.6]]);
      return blend([[trunk, 1 - on], [[[boneNumber(`upperarm_${s}`), 1]], on * (1 - bent)], [[[boneNumber(`lowerarm_${s}`), 1]], bent]]);
    };
    const first = elbow.clone().sub(shoulder).normalize();
    const second = wrist.clone().sub(elbow).normalize();
    const rows: Knot[][] = steps.map((d) => {
      const at = d < upper ? shoulder.clone().addScaledVector(first, d) : elbow.clone().addScaledVector(second, d - upper);
      const way = first.clone().lerp(second, smooth(upper - 0.04, upper + 0.04, d)).normalize();
      return hoop(at, way, AHEAD, 16, (a) => (own(d) + loose(d)) * dome(d) + (d > 0.03 ? 0.0045 * rumple(d, a * 0.05, d * 2 + a * 0.03, 1.2) * smooth(end, end - 0.05, d) : 0), (p) => follows(d, p));
    });
    if (cuff) rows.push(hoop(elbow.clone().addScaledVector(second, end + 0.022 - upper), second, AHEAD, 16, () => own(whole) + 0.006, (p) => follows(end, p)));
    // Its edge turned in, so nobody looks up it.
    const last = cuff ? end + 0.022 : end;
    rows.push(hoop(elbow.clone().addScaledVector(second, last - upper - 0.004), second, AHEAD, 16, () => own(whole) * (cuff ? 0.8 : 0.9), (p) => follows(end, p)));
    weave.sheet(of, rows, { round: true, closed: "first" });
  }
}

export interface Trousers {
  of: SurfaceId;
  ease?: number;
  /** How far down the leg they come: 1 is the ankle. They bag a little over what they are tucked into. */
  to?: number;
  tucked?: boolean;
  /** Cut narrow, close to the leg, as a townsman's. */
  slim?: boolean;
}

/** How far trousers stand out from the middle of the leg, `u` of the way from the hip to the ankle: loose ones fall from the thigh, and don't show the knee or the calf. */
export function trouserLeg(f: Frame, ease = 0.014, slim = false): (u: number) => number {
  const own = legAt(f);
  const r = f.build.thigh / 2;
  const falls = curve([0, 0.3, 0.55, 0.8, 1], slim ? [r * 1.02, r * 0.9, r * 0.7, r * 0.66, r * 0.68] : [r * 1.08, r * 1.04, r * 0.9, r * 0.82, r * 0.72]);
  return (u) => Math.max(own(u), falls(u)) + ease;
}

export function trousers(t: Tailor, { of, ease = 0.014, to = 0.98, tucked = false, slim = false }: Trousers): void {
  const { weave, trunk, y, frame } = t;
  const heights = [y.belt + 0.006, y.belt - 0.012, mix(y.belt, y.hip, 0.5), y.hip, y.hip - 0.05, y.hip - 0.085];
  weave.sheet(of, heights.map((h, r) => Array.from({ length: 22 }, (_, i) => {
    const s = trunk(h);
    const last = r === heights.length - 1;
    return { at: around(last ? { ...s, side: s.side * 0.8, front: s.front * 0.6, back: s.back * 0.7 } : s, h, (i / 22) * TURN, last || r < 2 ? 0 : 0.008), follows: [[boneNumber("pelvis"), 1]] as Shares };
  })), { round: true, closed: "last" });
  const wide = trouserLeg(frame, ease, slim);
  const steps = [-0.03, 0.05, 0.13, 0.24, 0.36, 0.45, 0.5, 0.54, 0.6, 0.72, 0.84, 0.92, 1].map((u) => u * to);
  for (const s of SIDES) {
    weave.sheet(of, steps.map((u) => {
      const { at, follows } = downLeg(frame, s, u);
      const bag = tucked ? 0.006 * smooth(to - 0.22, to - 0.08, u) * smooth(to, to - 0.05, u) : 0;
      return hoop(at, DOWN, AHEAD, 16, (a) => wide(u) + bag + 0.004 * rumple(u, a * 0.06, u * 3) * smooth(0, 0.2, u), () => follows);
    }), { round: true });
  }
}

export interface Shoes {
  of: SurfaceId;
  sole?: SurfaceId;
  /** How high a boot's shaft comes, as a share of the way from the ankle to the knee. 0 for a shoe. */
  shaft?: number;
  /** A bast shoe: broad and square in front, with no heel. */
  bast?: boolean;
  /** No shoe at all, but a bare foot with its toes. */
  bare?: boolean;
}

/** Boots or shoes: a foot with a sole and a heel, and a shaft as high as a boot's is. */
export function shoes(t: Tailor, { of, sole = "leatherBlack", shaft = 0, bast = false, bare = false }: Shoes): void {
  const { frame, weave } = t;
  const long = frame.build.foot + (bare ? 0 : 0.012);
  const own = legAt(frame);
  for (const s of SIDES) {
    const ankle = frame.at(`foot_${s}`);
    const [heel, toe] = [ankle.z - 0.27 * long, ankle.z + 0.73 * long];
    const ball = frame.at(`ball_${s}`).z;
    const follows = (z: number): Shares => {
      const bends = smooth(ball - 0.025, ball + 0.03, z);
      return [[boneNumber(`foot_${s}`), 1 - bends], [boneNumber(`ball_${s}`), bends]];
    };
    const inward = s === "l" ? -1 : 1;
    // From the heel to the toe: how far along, half the width, how high the top is.
    const w = long * (bast ? 0.19 : 0.172);
    const cuts = bare
      ? [[0, 0.34, 0.03], [0.03, 0.52, 0.05], [0.12, 0.6, 0.075], [0.26, 0.58, 0.1], [0.4, 0.62, 0.085], [0.55, 0.78, 0.062], [0.7, 0.88, 0.044], [0.79, 0.84, 0.034], [0.83, 0.7, 0.026]]
      : bast
      ? [[0, 0.5, 0.045], [0.03, 0.74, 0.06], [0.14, 0.8, 0.07], [0.3, 0.82, 0.075], [0.45, 0.9, 0.07], [0.62, 1, 0.055], [0.8, 1, 0.045], [0.93, 0.9, 0.038], [0.985, 0.78, 0.03], [1, 0.62, 0.02]]
      : [[0, 0.42, 0.05], [0.025, 0.66, 0.075], [0.1, 0.78, 0.09], [0.24, 0.76, 0.105], [0.38, 0.78, 0.092], [0.52, 0.92, 0.072], [0.68, 1, 0.058], [0.82, 0.92, 0.05], [0.93, 0.68, 0.041], [0.985, 0.38, 0.03], [1, 0.16, 0.02]];
    const thick = bare ? 0.004 : bast ? 0.01 : 0.014;
    // The upper is drawn together behind the heel and before the toe.
    const rows = (upper: boolean) => (upper ? [[-0.012, 0, 0], ...cuts, [bare ? 0.85 : 1.008, 0, 0]] : cuts).map(([u, wide, high]) => {
      const z = mix(heel, toe, u!);
      const half = Math.max(0.001, wide! * w + (upper || bare ? 0 : 0.004));
      // Feet are not straight: the toes lie a little towards the other foot.
      const x = ankle.x + inward * 0.05 * long * smooth(0.35, 0.8, u!) * (1 - 0.4 * smooth(0.8, 1, u!));
      const raised = bast || bare ? 0 : 0.012 * smooth(0.26, 0.31, u!) * smooth(0.6, 0.48, u!);
      const count = upper ? 9 : 4;
      return Array.from({ length: count }, (_, i): Knot => {
        if (!upper) {
          const [px, py] = [[-1, 0], [1, 0], [1, 1], [-1, 1]][i]!;
          return { at: new Vector3(x + px! * half, raised * (1 - py!) + py! * (thick + raised * 0.2), z), follows: follows(z) };
        }
        const a = (i / (count - 1)) * Math.PI;
        const [c, n] = [Math.cos(a), Math.sin(a)];
        return { at: new Vector3(x + Math.sign(c) * Math.abs(c) ** 0.8 * half, thick + Math.max(0.008, high! - thick) * n ** 0.75, z), follows: follows(z) };
      });
    });
    weave.sheet(of, rows(true), { flip: false });
    weave.sheet(sole, rows(false), { round: true, closed: "both", flip: true });
    if (bare) {
      // The toes, the big one on the inside.
      ([[-0.62, 0.2, 0.024], [-0.24, 0.185, 0.0165], [0.07, 0.165, 0.0155], [0.35, 0.14, 0.0145], [0.6, 0.11, 0.0135]] as const).forEach(([across, far, r]) => {
        const middle = new Vector3(ankle.x + inward * 0.05 * long - inward * across * 0.86 * w, r * 4.2 * long, mix(heel, toe, 0.76));
        weave.sheet(of, [0, 0.5, 0.85, 1].map((u, i) => hoop(middle.clone().add(new Vector3(0, -r * long * 0.6 * u, far * long * u)), AHEAD, new Vector3(0, 1, 0), 7, () => r * 4 * long * [1, 1.05, 0.8, 0.3][i]!, () => follows(mix(heel, toe, 0.9)))), { round: true, closed: "last" });
      });
    }
    if (shaft <= 0) {
      // A shoe's own opening, up to the ankle.
      weave.sheet(of, [0.034, 0.0, -0.045].map((up, i) => hoop(new Vector3(ankle.x, ankle.y + up, ankle.z - 0.004), DOWN, AHEAD, 14, () => own(1) + (bare ? 0.0035 : [0.009, 0.007, -0.008][i]!), () => follows(ankle.z))), { round: true });
      continue;
    }
    const knee = frame.at(`calf_${s}`);
    const bend = (frame.at(`thigh_${s}`).y - knee.y) / (frame.at(`thigh_${s}`).y - ankle.y);
    const tall = [shaft, shaft - 0.02, shaft * 0.7, shaft * 0.42, shaft * 0.2, 0.06, -0.1];
    weave.sheet(of, [
      // Its top is turned in, so the leg goes down into it.
      hoop(downLeg(frame, s, 1 - (1 - bend) * (shaft - 0.05)).at, DOWN, AHEAD, 16, () => own(1 - (1 - bend) * shaft) * 0.9, () => [[boneNumber(`calf_${s}`), 1]]),
      ...tall.map((up) => {
        const u = Math.min(1, 1 - (1 - bend) * up);
        const at = downLeg(frame, s, u).at;
        if (up < 0) at.y = ankle.y - 0.035;
        const low = smooth(0.3, 0, up);
        const shares: Shares = [[boneNumber(`calf_${s}`), smooth(-0.05, 0.2, up)], [boneNumber(`foot_${s}`), 1 - smooth(-0.05, 0.2, up)]];
        return hoop(at, DOWN, AHEAD, 16, (a) => own(u) + (up < 0 ? -0.004 : mix(0.014, 0.012, low)) + 0.004 * low * rumple(a * 0.1, up * 0.4, a * 0.07, 1.4), () => shares);
      }),
    ], { round: true });
  }
}

/** Cloths wound round the shins and bound with cord, as worn with bast shoes. */
export function footCloths(t: Tailor, { of = "linen", cord = "rope", to = 0.8 }: { of?: SurfaceId; cord?: SurfaceId; to?: number }): void {
  const { frame, weave } = t;
  const own = legAt(frame);
  for (const s of SIDES) {
    const [hip, knee, ankle] = [frame.at(`thigh_${s}`).y, frame.at(`calf_${s}`).y, frame.at(`foot_${s}`).y];
    const bend = (hip - knee) / (hip - ankle);
    const u = (up: number) => 1 - (1 - bend) * up;
    const off = (up: number) => 0.012 + 0.0035 * Math.sin(up * 34);
    const place = (up: number) => downLeg(frame, s, u(up));
    const follows = (up: number): Shares => [[boneNumber(`calf_${s}`), smooth(-0.05, 0.16, up)], [boneNumber(`foot_${s}`), 1 - smooth(-0.05, 0.16, up)]];
    const ups = Array.from({ length: 15 }, (_, i) => mix(to, -0.06, i / 14));
    weave.sheet(of, [hoop(place(to - 0.03).at, DOWN, AHEAD, 14, () => own(u(to)) * 0.9, () => follows(to)), ...ups.map((up) => hoop(place(up).at, DOWN, AHEAD, 14, (a) => own(u(up)) + off(up) + 0.002 * Math.sin(a * 3 + up * 20), () => follows(up)))], { round: true });
    // The cord goes up crosswise, twice round each way.
    for (const way of [1, -1]) {
      const turns = 2.5;
      const steps = 34;
      weave.sheet(cord, Array.from({ length: steps }, (_, i) => {
        const up = mix(to - 0.04, 0.02, i / (steps - 1));
        const a = way * (i / (steps - 1)) * turns * TURN + 0.4;
        const r = own(u(up)) + off(up) + 0.004;
        const out = new Vector3(Math.sin(a), 0, Math.cos(a));
        const at = place(up).at.addScaledVector(out, r);
        const along = new Vector3(Math.cos(a) * way, -0.45, -Math.sin(a) * way).normalize();
        return hoop(at, along, out, 3, () => 0.0042, () => follows(up));
      }), { round: true });
    }
  }
}

/** Bare or stockinged legs, seen under a skirt. */
export function stockings(t: Tailor, { of = "woolDark" }: { of?: SurfaceId }): void {
  const own = legAt(t.frame);
  for (const s of SIDES) {
    t.weave.sheet(of, [0.02, 0.25, 0.44, 0.5, 0.56, 0.68, 0.84, 1].map((u) => {
      const { at, follows } = downLeg(t.frame, s, u);
      return hoop(at, DOWN, AHEAD, 12, () => own(u) + 0.004, () => follows);
    }), { round: true });
  }
}

export interface Hanging {
  of: SurfaceId;
  /** How far it stands off the person's net, in metres: more for what is worn over something. */
  out?: number;
  /** Where it ends, as a share of the way from the belt to the net's hem. */
  to?: number;
  /** How many folds go round it, and how deep they are at the hem, in metres. */
  folds?: number;
  deep?: number;
  /** Open in front, this far to either side at the hem and at the belt, in radians. */
  open?: number;
  parted?: number;
  /** Only the front, this far to either side, in radians: an apron. */
  front?: number;
  /** How far off the net it lies at the belt. */
  at?: number;
  /** It hangs crooked: `by` how much its hem is higher on one side, in metres, and which way round that is, in radians. Its edge is worn uneven too. */
  askew?: { by: number; way: number };
}

/** How many points go round what hangs. */
const ROUND = 44;

/** A point of hanging cloth, `u` of the way from the belt to the hem, with its folds. They are not all alike, and each is narrower than the hollow beside it, or it would be a fluted column. */
function hangsAt(hang: NonNullable<Tailor["hang"]>, { out = 0, at = 0.004, folds = 11, deep = 0.02 }: Omit<Hanging, "of">, y: number, u: number, a: number): Knot {
  const wave = (0.5 + 0.5 * Math.cos(folds * a + 1.1 * Math.sin(2 * a + 0.6) + 0.5 * Math.sin(5 * a))) ** 1.5 * (0.65 + 0.35 * Math.cos(3 * a + 1));
  return hang.knot(y, a, at + out + deep * (0.25 + 0.75 * u ** 0.6) * smooth(-0.02, 0.05, u) * wave);
}

/** Cloth hanging from the belt: a skirt, the tail of a shirt or a coat, an apron. */
export function hanging(t: Tailor, { of, out = 0, to = 1, folds = 11, deep = 0.02, open = 0, parted = 0, front = 0, at = 0.004, askew }: Hanging): void {
  const { hang, weave, y } = t;
  if (!hang) return;
  const top = y.belt + 0.012;
  const hem = mix(y.belt, hang.hem, to);
  // An apron has the skirt's own points, so its folds lie on the skirt's.
  const all = ROUND;
  const rows = Math.max(5, Math.round((top - hem) / 0.065));
  const span = front ? Math.round((front / TURN) * all) : 0;
  const ways = front ? Array.from({ length: span * 2 + 1 }, (_, i) => ((i - span) / all) * TURN) : Array.from({ length: open ? all + 1 : all }, (_, i) => (i / all) * TURN);
  const ends = (a: number) => (askew ? hem + askew.by * (0.5 + 0.5 * Math.cos(a - askew.way)) + 0.012 * rumple(Math.sin(a) * 0.12, 0.3, Math.cos(a) * 0.12) : hem);
  const row = (u: number, inner = 0) => ways.map((a) => {
    const h = mix(top, ends(a), u);
    const share = (y.belt - h) / (y.belt - hang.hem);
    const edge = mix(parted, open, smooth(0, 1, u));
    const way = open ? mix(edge, TURN - edge, a / TURN) : a;
    return hangsAt(hang, { at: at + out - inner * 0.012, folds, deep }, h, Math.max(0, share), way);
  });
  // Its hem is turned under, so its edge has some thickness.
  weave.sheet(of, [...Array.from({ length: rows + 1 }, (_, r) => row(r / rows)), row(1 - 0.012 / (top - hem), 1)], { round: !open && !front });
}

/** A patch sewn on what hangs, over a hole: a square of another cloth, `size` metres across, its middle `y` metres above the ground and `way` round to the left from the front, in radians. */
export function patch(t: Tailor, { of, y, way, size, folds = 8, deep = 0.016, at = 0.01 }: { of: SurfaceId; y: number; way: number; size: number } & Omit<Hanging, "of">): void {
  const { hang } = t;
  if (!hang) return;
  const wide = size / t.trunk(t.y.hip).side;
  const n = 5;
  const over = (off: number, k: number) => (h: number, a: number): Knot => {
    const [v, u] = [y + (0.5 - h / n) * size * k, way + (a / n - 0.5) * wide * k];
    return hangsAt(hang, { at: at + off, folds, deep }, v, (t.y.belt - v) / (t.y.belt - hang.hem), u);
  };
  const [cloth, seam] = [over(0.011, 1), over(-0.001, 1.06)];
  // It is a little askew, and its edge goes down to the cloth under it.
  weaveSquare(t, of, n, (h, a) => (h < 0 || a < 0 || h > n || a > n ? seam(Math.min(n, Math.max(0, h)), Math.min(n, Math.max(0, a))) : cloth(h, a)));
}
/** A square of `n` by `n` with one more point beyond it on every side. */
const weaveSquare = (t: Tailor, of: SurfaceId, n: number, at: (row: number, across: number) => Knot): void =>
  t.weave.sheet(of, Array.from({ length: n + 3 }, (_, r) => Array.from({ length: n + 3 }, (_, i) => at(r - 1, i - 1))));

/** A small bundle carried on the back: a sack tied at its neck, on a cord that goes over the left shoulder and under the right arm. It lies `off` metres outside the body. */
export function bundle(t: Tailor, { of = "sacking", cord = "rope", size = 0.15, off = 0.03 }: { of?: SurfaceId; cord?: SurfaceId; size?: number; off?: number }): void {
  const { weave, trunk, y } = t;
  const [low, high] = [mix(y.belt, y.chest, 0.3), y.armpit + 0.02];
  const middle = mix(low, high, 0.45);
  const s = trunk(y.chest);
  const back = s.z - s.back - off + size * 0.3;
  const on = (h: number, way: number, out: number) => around({ ...trunk(h), side: Math.max(trunk(h).side, s.side), front: Math.max(trunk(h).front, s.front), back: Math.max(trunk(h).back, s.back) }, h, way, off + out);
  const follows: Shares = [[boneNumber("spine_03"), 0.6], [boneNumber("spine_02"), 0.4]];
  // Full at the bottom, drawn together towards its neck, and flat against the back.
  const rows = [[-0.98, 0.3], [-0.86, 0.66], [-0.6, 0.94], [-0.2, 1.03], [0.2, 0.92], [0.55, 0.66], [0.78, 0.36], [0.9, 0.2], [1.02, 0.26], [1.14, 0.36], [1.18, 0.2]] as const;
  weave.sheet(of, rows.map(([up, wide]) => Array.from({ length: 18 }, (_, i): Knot => {
    const a = (i / 18) * TURN;
    const r = size * wide * (1 + 0.05 * rumple(a * 0.3, up * 0.3, a * 0.2, 2));
    const deep = Math.cos(a);
    const at = new Vector3(0.015 + Math.sin(a) * r, middle + up * size * 0.98, back - size * (0.42 + 0.1 * wide) + deep * r * (deep > 0 ? 0.42 : 0.72));
    return { at, follows };
  })).reverse(), { round: true, closed: "both" });
  // Round its neck, and round the person.
  weave.sheet(cord, [-1, 1].map((v) => hoop(new Vector3(0.015, middle + size * (0.89 + v * 0.06), back - size * 0.53), DOWN, AHEAD, 10, () => size * 0.24, () => follows)).reverse(), { round: true });
  const steps = 44;
  weave.sheet(cord, Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * TURN;
    // High on the left, low on the right.
    const place = (w: number) => {
      const h = mix(mix(y.belt, y.chest, 0.55), y.shoulder + 0.05, 0.5 + 0.5 * Math.sin(w));
      const p = on(h, w, 0.004);
      const top = smooth(y.shoulder - 0.05, y.shoulder + 0.04, h);
      // Over the shoulder it lies beside the neck, not out on the arm.
      p.x = mix(p.x, t.frame.build.shoulders * 0.33, top);
      return p;
    };
    const at = place(a);
    const along = place(a + 0.05).sub(place(a - 0.05)).normalize();
    const out = new Vector3(Math.sin(a), 0.4, Math.cos(a)).normalize();
    return hoop(at, along, out, 5, () => 0.0085, (p) => t.trunkFollows(new Vector3(p.x * 0.5, p.y, p.z)));
  }), { round: true });
}

/** A belt or a waistband: plain, without any woven pattern. */
export function belt(t: Tailor, { of = "leather", wide = 0.04, out = 0.008 }: { of?: SurfaceId; wide?: number; out?: number }): void {
  const { weave, trunk, y } = t;
  const row = (up: number, off: number) => Array.from({ length: 30 }, (_, i) => {
    const h = y.belt + 0.006 + up * wide;
    return { at: around(trunk(y.belt), h, (i / 30) * TURN, off + 0.006), follows: [[boneNumber("pelvis"), 1]] as Shares };
  });
  weave.sheet(of, [row(0.5, 0), row(0.46, out + 0.004), row(-0.46, out + 0.006), row(-0.5, 0)], { round: true });
}

export interface Shawl {
  of: SurfaceId;
  /** How far down it comes at the back and in front, in metres from the shoulder. */
  back?: number;
  front?: number;
}

/** A big plain shawl over the shoulders and the upper arms, its ends crossed before the chest. */
export function shawl(t: Tailor, { of, back = 0.37, front = 0.3 }: Shawl): void {
  const { frame, weave, trunk, y } = t;
  const [shoulder, elbow] = [frame.at("upperarm_l"), frame.at("lowerarm_l")];
  const arm = frame.build.upperArm / 2;
  const lean = (elbow.x - shoulder.x) / (shoulder.y - elbow.y);
  const across = 32;
  const top = y.neck + 0.03;
  const rows = 11;
  const grid = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: across + 1 }, (_, i): Knot => {
    const a = mix(-0.16, TURN + 0.16, i / across);
    const [side, behind] = [Math.abs(Math.sin(a)), Math.max(0, -Math.cos(a))];
    const u = (r / rows) ** 1.15;
    const hem = y.shoulder - mix(mix(front, 0.25, side ** 1.5), back, behind ** 1.4);
    const h = mix(top, hem, u);
    const s = trunk(h);
    // Beside the body it lies over the arms, which are held a little out as it is cut.
    const reach = shoulder.x + (arm + 0.024) * Math.hypot(1, lean) + Math.max(0, shoulder.y - h) * lean;
    const over = smooth(y.neck, y.shoulder - 0.02, h);
    const chest = trunk(Math.max(h, y.chest));
    // Square enough to go round the backs of the arms.
    const square = mix(2.1, 3.4, over);
    const wide: Section = { side: mix(s.side + 0.012, reach + 0.014, over), front: Math.max(s.front, chest.front * over) + mix(0.014, 0.03, over), back: Math.max(s.back, chest.back * over, arm + 0.02 * over) + mix(0.014, 0.036, over) + 0.04 * u, z: s.z };
    // The end that lies on top stands a little further out.
    const lap = i < 3 ? 0.01 : 0;
    const p = around(wide, h, a, lap + 0.008 * u * Math.sin(a * 9 + 1) + 0.004 * rumple(a * 0.1, h, a * 0.07), square);
    const l = p.x > 0 ? "l" : "r";
    // Its back stays on the back when the arms go forward.
    const onArm = smooth(shoulder.x * mix(0.55, 0.85, behind), shoulder.x * mix(1.02, 1.25, behind), Math.abs(p.x)) * 0.95;
    return { at: p, follows: blend([[t.trunkFollows(p), 1 - onArm], [[[boneNumber(`upperarm_${l}`), 1]], onArm]]) };
  }));
  weave.sheet(of, grid);
}
