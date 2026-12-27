// What a coat or a cloak is finished with, and bare forearms under rolled sleeves: pieces like those
// in ./clothes.ts, for the few who wear them. Plain fur and plain cloth, without any ornament.
// Shapes and measures are Claude's, after the pictures the figures credit.

import { Vector3 } from "three";
import type { SurfaceId } from "../made/surfaces";
import { SIDES, TURN, around, hoop, type Section, type Tailor } from "./body";
import { bodiceAt } from "./clothes";
import { boneNumber } from "./frame";
import { blend, curve, mix, rumple, smooth, type Knot, type Shares } from "./weave";

const UP = new Vector3(0, 1, 0);

export interface FurEdge {
  of: SurfaceId;
  /** How far off the body the coat is above the belt, and off its net below it, in metres. */
  out?: number;
  /** How far open the coat is at the belt and at the hem, in radians either way: as `openCoat` has it. */
  parted?: number;
  open?: number;
  /** How broad the fur is over the shoulders, down the front edges and along the hem, in metres. */
  collar?: number;
  wide?: number;
  hem?: number;
}

/** Fur along the edge of a coat worn open: a broad collar over the shoulders, both front edges down to the ground, and the hem. */
export function furEdge(t: Tailor, { of, out = 0.05, parted = 0.42, open = 0.5, collar = 0.12, wide = 0.05, hem = 0.07 }: FurEdge): void {
  const { hang, weave, trunk, y } = t;
  if (!hang) return;
  const chest = trunk(y.chest);
  /** The coat's outside at a height above the belt. */
  const coat = (h: number): Section => {
    const own = trunk(h);
    const falls = smooth(y.chest + 0.02, y.chest - 0.08, h);
    const w = (a: number, b: number) => mix(a, Math.max(a, b), falls) + out * (1 - 0.6 * smooth(y.shoulder - 0.03, y.neck, h));
    return { side: w(own.side, chest.side), front: w(own.front, chest.front), back: w(own.back, chest.back), z: own.z };
  };
  // The collar lies round the neck and over the shoulders, down to the chest in front, like a deep shawl collar.
  const n = 36;
  const edge = (h: number) => mix(0.34, parted, smooth(y.neck, y.chest, h));
  const rows = [0, 0.18, 0.42, 0.68, 0.88, 1, 1.02, 0.9];
  weave.sheet(of, rows.map((r, i) => Array.from({ length: n + 1 }, (_, k): Knot => {
    const s = (k / n) * 2 - 1;
    const front = Math.abs(s) ** 3;
    const start = y.neck + 0.05 - 0.05 * front;
    const h = start - collar * mix(1.0, 1.35, front) * r;
    // It starts at one edge in front and goes round behind the neck to the other.
    const a = edge(h);
    const way = mix(a, TURN - a, (s + 1) / 2);
    const thick = [0.004, 0.026, 0.034, 0.034, 0.03, 0.016, -0.004, -0.008][i]!;
    const p = around(coat(h), h, way, thick + 0.006 * rumple(way * 0.35, h * 1.3, r * 0.2, 2.2), 2.2);
    return { at: p, follows: t.trunkFollows(p) };
  })), {});
  // Down each front edge it is a thick roll, on the coat's body and then on the net it hangs by.
  const steps = 30;
  const low = hang.hem + 0.01;
  const top = y.neck - collar * 0.9;
  for (const side of [1, -1]) {
    const point = (u: number): Knot => {
      const h = mix(top, low, u);
      if (h > y.belt + 0.03) {
        const p = around(coat(h), h, side * edge(h), 0.004);
        return { at: p, follows: t.trunkFollows(p) };
      }
      const share = (y.belt - h) / (y.belt - hang.hem);
      return hang.knot(h, side * mix(parted, open, smooth(0, 1, share)), out - 0.004 + 0.008 * share);
    };
    weave.sheet(of, Array.from({ length: steps + 1 }, (_, i) => {
      const u = i / steps;
      const { at, follows } = point(u);
      const along = point(Math.min(1, u + 0.02)).at.sub(point(Math.max(0, u - 0.02)).at).normalize();
      const ahead = new Vector3(Math.sin(side * parted), 0, Math.cos(parted));
      const ends = i === 0 || i === steps ? 0.7 : 1;
      return hoop(at, along, ahead, 9, (a) => {
        const [c, s] = [Math.cos(a) / 0.024, Math.sin(a) / wide];
        return (ends / Math.hypot(c, s)) * (1 + 0.1 * rumple(u * 2.4, a * 0.12, side, 1.6));
      }, () => follows);
    }), { round: true, closed: "both" });
  }
  // And round the hem.
  const ring = (h: number, off: number) => Array.from({ length: 45 }, (_, i) => {
    const way = mix(open, TURN - open, i / 44);
    return hang.knot(h, way, out + off + 0.006 * rumple(way * 0.6, h, way * 0.4, 2));
  });
  const foot = hang.hem;
  weave.sheet(of, [ring(foot + hem, 0.0), ring(foot + hem * 0.9, 0.02), ring(foot + hem * 0.5, 0.032), ring(foot + hem * 0.1, 0.026), ring(foot - 0.004, 0.006), ring(foot + 0.012, -0.016)]);
}

export interface CoatFront {
  of: SurfaceId;
  /** As the coat's own body has them. */
  ease?: number;
  loose?: number;
  belted?: boolean;
  /** Which way round the edge lies, from the middle towards the right, in radians, and how far it stands off, in metres. */
  way?: number;
  out?: number;
  /** How far down the front it goes, as a share of the way from the belt to the hem. */
  to?: number;
}

/** The edge of a closed coat's front, where one side lies over the other from the collar down. */
export function coatFront(t: Tailor, { of, ease = 0.02, loose = 1, belted = true, way = 0.34, out = 0.004, to = 1 }: CoatFront): void {
  const { hang, weave, y } = t;
  const at = bodiceAt(t, ease, loose, belted);
  const low = hang ? mix(y.belt, hang.hem, to) : y.belt;
  const steps = 26;
  const top = y.neck - 0.005;
  weave.sheet(of, Array.from({ length: steps + 1 }, (_, i) => {
    const h = mix(top, low, i / steps);
    // It starts at the middle of the collar and slants to its own line.
    const a = -way * smooth(y.neck, y.chest + 0.02, h);
    return [-0.1, -0.012, 0, 0.004].map((over, k): Knot => {
      const off = [-0.004, 0.009, 0.006, -0.006][k]!;
      if (hang && h < y.belt) return hang.knot(h, a - over, out + off);
      const p = around(at(h), h, a - over, off);
      return { at: p, follows: t.trunkFollows(p) };
    }).reverse();
  }), {});
}

/** A turned-down collar round the neck, its points lying on the chest. */
export function collar(t: Tailor, { of, ease = 0.02, wide = 0.062, open = 0.06 }: { of: SurfaceId; ease?: number; wide?: number; open?: number }): void {
  const { weave, y } = t;
  const at = bodiceAt(t, ease, 1, false);
  const n = 28;
  const stand = at(y.neck + 0.012);
  weave.sheet(of, [0, 0.25, 0.5, 0.8, 1, 0.97].map((r, i) => Array.from({ length: n + 1 }, (_, k): Knot => {
    const s = (k / n) * 2 - 1;
    const front = Math.abs(s) ** 6;
    const way = mix(open, TURN - open, (s + 1) / 2);
    const h = y.neck + 0.034 - r * (wide + 0.028 * front);
    const own = at(h);
    const w = (a: number, b: number) => Math.max(a, b);
    const p = around({ side: w(own.side, stand.side), front: w(own.front, stand.front), back: w(own.back, stand.back), z: own.z }, h, way, [0.002, 0.014, 0.016, 0.014, 0.012, 0.002][i]!);
    return { at: p, follows: t.trunkFollows(new Vector3(p.x * 0.5, Math.max(p.y, y.neck - 0.03), p.z)) };
  })));
}

/** Wide cuffs turned back over a coat's sleeves. */
export function cuffs(t: Tailor, { of, full = 0.026, high = 0.1 }: { of: SurfaceId; full?: number; high?: number }): void {
  const { frame, weave } = t;
  const wrist = (frame.build.upperArm / 2) * 0.6;
  for (const s of SIDES) {
    const [elbow, hand] = [frame.at(`lowerarm_${s}`), frame.at(`hand_${s}`)];
    const down = hand.clone().sub(elbow).normalize();
    weave.sheet(of, ([[high, 0.002], [high - 0.004, 0.013], [high * 0.5, 0.015], [-0.016, 0.014], [-0.02, 0.002]] as const).map(([up, out]) => hoop(hand.clone().addScaledVector(down, -up), down, new Vector3(0, 0, 1), 16, () => wrist * (1 + Math.max(0, up) * 1.6) + full + out, () => [[boneNumber(`lowerarm_${s}`), 1]])), { round: true });
  }
}

/** Shirt sleeves rolled up over the elbows: a thick soft roll round each arm. */
export function rolled(t: Tailor, { of, thick = 0.024 }: { of: SurfaceId; thick?: number }): void {
  const { frame, weave } = t;
  const arm = frame.build.upperArm / 2;
  for (const s of SIDES) {
    const [elbow, wrist] = [frame.at(`lowerarm_${s}`), frame.at(`hand_${s}`)];
    const down = wrist.clone().sub(elbow).normalize();
    weave.sheet(of, ([[-0.045, -0.01], [-0.05, thick * 0.7], [-0.02, thick * 1.15], [0.01, thick * 0.85], [0.022, thick * 1.1], [0.045, thick * 0.9], [0.05, 0.002], [0.03, -0.012]] as const).map(([low, out], i) => hoop(elbow.clone().addScaledVector(down, low + 0.012), down, UP, 16, (a) => arm * 0.98 + out + 0.003 * Math.sin(a * 5 + i), () => [[boneNumber(`lowerarm_${s}`), 0.55], [boneNumber(`upperarm_${s}`), 0.45]])), { round: true });
  }
}

/** Bare arms from the elbow to the wrist, seen under rolled-up sleeves. `thick` is how thick the forearm is against a common one. */
export function forearms(t: Tailor, { of = "skin", thick = 1 }: { of?: SurfaceId; thick?: number } = {}): void {
  const { frame, weave } = t;
  const arm = (frame.build.upperArm / 2) * thick;
  for (const s of SIDES) {
    const [shoulder, elbow, wrist] = [frame.at(`upperarm_${s}`), frame.at(`lowerarm_${s}`), frame.at(`hand_${s}`)];
    const [first, second] = [elbow.clone().sub(shoulder).normalize(), wrist.clone().sub(elbow).normalize()];
    const long = elbow.distanceTo(wrist);
    const r = curve([-0.35, 0, 0.25, 0.6, 0.9, 1], [arm * 0.8, arm * 0.8, arm * 0.88, arm * 0.7, arm * 0.52, frame.build.hand * 0.13]);
    weave.sheet(of, [-0.32, -0.12, 0, 0.12, 0.27, 0.45, 0.65, 0.85, 1.0, 1.05].map((u) => {
      const at = elbow.clone().addScaledVector(u < 0 ? first : second, u * long);
      const bent = smooth(-0.18, 0.18, u);
      const follows: Shares = blend([[[[boneNumber(`upperarm_${s}`), 1]], 1 - bent], [[[boneNumber(`lowerarm_${s}`), 1]], bent]]);
      return hoop(at, first.clone().lerp(second, smooth(-0.1, 0.1, u)).normalize(), UP, 12, () => r(u), () => follows);
    }), { round: true });
  }
}
