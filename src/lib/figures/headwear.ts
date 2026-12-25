// What is on a head: hair, a plait or a bun, a beard, a headscarf, a brimmed hat, a peaked cap. Each
// is laid over the head's own shape (./body.ts), in heads from the middle of it, so it fits any
// size of head. Shapes and measures are Claude's, after the photographs the figures credit.

import { Matrix4, Vector3 } from "three";
import type { V3 } from "../made/kit";
import type { SurfaceId } from "../made/surfaces";
import { HEAD_BONE, TURN, around, headHung, headPlace, hoop, onHead, type Tailor } from "./body";
import { boneNumber } from "./frame";
import { curve, mix, rumple, smooth, type Knot, type Shares } from "./weave";

export interface Hair {
  of?: SurfaceId;
  /** How thick it lies, in heads, and how far down the neck it comes: about -0.3 for a man's, cut short. */
  thick?: number;
  nape?: number;
  /** Drawn back, off the ears. */
  back?: boolean;
  /** Hangs over the ears down to the collar all round, as an old man's may. */
  falls?: boolean;
  /** Pressed flat on top, under a hat or a cap. */
  under?: boolean;
}

export function hair(t: Tailor, { of = "hairBrown", thick = 0.05, nape = -0.3, back = false, falls = false, under = false }: Hair): void {
  const n = 28;
  // Where it ends, round the head from the brow to the nape.
  const edge = falls ? curve([0, 0.5, 0.85, 1.15, 1.5, 2.2, Math.PI], [0.35, 0.3, 0.12, -0.2, mix(-0.3, nape, 0.6), mix(-0.3, nape, 0.92), nape]) : back ? curve([0, 0.6, 1.2, 1.75, 2.3, Math.PI], [0.33, 0.27, 0.1, 0.02, -0.14, nape]) : curve([0, 0.55, 0.95, 1.35, 1.65, 2.2, Math.PI], [0.31, 0.27, 0.14, -0.04, 0.06, -0.18, nape]);
  // Long hair starts closer round the crown, which would be flat otherwise.
  const rows = falls ? 11 : 9;
  const crown = falls ? 0.12 : 0.4;
  const grid = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: n }, (_, i): Knot => {
    const a = (i / n) * TURN;
    const low = edge(Math.min(a, TURN - a));
    const u = (r + crown) / (rows + crown);
    // From the crown down, thinning to nothing at its edge.
    const y = mix(0.5, low, 1 - (1 - u) ** 1.7 > 1 ? 1 : u ** (falls ? 1.3 : 1.7));
    // What falls to the collar stands off the neck, in strands.
    const strands = falls ? smooth(0.05, -0.45, y) * (0.02 + 0.018 * Math.sin(a * 11)) : 0;
    const thins = falls ? 0.35 * smooth(0.7, 1, u) : 0.8 * smooth(0.55, 1, u);
    const lies = strands + thick * (1 - 0.45 * smooth(0.2, 1, Math.cos(a))) * (r === rows ? -0.25 : 1 - thins) + (r < rows ? 0.01 * rumple(a * 0.2, u * 0.2, a * 0.13, 1.6) : 0);
    const flat = under ? mix(lies, 0.012, smooth(0.1, 0.2, y)) : lies;
    // Below the ears it hangs from there instead of following the jaw and the neck.
    const p = onHead(Math.min(0.495, falls ? Math.max(-0.2, y) : y), a, flat);
    if (falls) p.y = Math.min(p.y, y);
    p.y += flat * smooth(0.25, 0.48, y);
    const onNeck = falls ? smooth(-0.45, -0.95, y) * 0.7 : 0;
    return { at: headPlace(t.frame, p), follows: onNeck > 0 ? [[HEAD_BONE[0]![0], 1 - onNeck], [boneNumber("spine_03"), onNeck]] : HEAD_BONE };
  }));
  t.weave.sheet(of, grid, { round: true, closed: "first" });
}

/** A thick plait down the back, `long` metres from the nape. */
export function plait(t: Tailor, { of = "hairBrown", long = 0.42, thick = 0.026 }: { of?: SurfaceId; long?: number; thick?: number }): void {
  const { frame, trunk, y } = t;
  const from = headPlace(frame, [0, -0.14, -0.31]);
  const steps = Math.round(long / 0.017);
  const rows = Array.from({ length: steps + 1 }, (_, i) => {
    const u = i / steps;
    const h = from.y - long * u;
    const s = trunk(Math.max(h, y.belt));
    // Off the back of the clothes, whatever the back does under it.
    const chest = trunk(y.armpit);
    const z = Math.min(from.z, (h < y.shoulder ? Math.min(s.z - s.back, chest.z - chest.back) : mix(chest.z - chest.back, from.z, smooth(y.shoulder, from.y, h))) - 0.034 * (1 - 0.85 * smooth(y.shoulder, from.y, h)));
    const at = new Vector3(0.006 * Math.sin(u * 5), h, z);
    const bones: Shares = h > y.neck - 0.02 ? [[boneNumber("Head"), smooth(y.neck - 0.02, from.y, h)], [boneNumber("spine_03"), 1 - smooth(y.neck - 0.02, from.y, h)]] : t.trunkFollows(new Vector3(0, h, 0));
    // Three strands wound over each other: it swells and narrows from side to side.
    const swell = 1 + 0.2 * Math.sin(i * 1.9);
    const tail = u > 0.88 ? mix(1, 0.35, (u - 0.88) / 0.12) : mix(1.08, 0.86, u);
    return hoop(at.add(new Vector3(0.006 * Math.sin(i * 0.95), 0, 0)), new Vector3(0, -1, 0), new Vector3(0, 0, 1), 8, (a) => thick * tail * swell * (0.82 + 0.25 * Math.abs(Math.sin(a))), () => bones);
  });
  t.weave.sheet(of, rows, { round: true, closed: "both" });
}

/** A bun low on the back of the head. */
export function bun(t: Tailor, { of = "hairBrown", size = 0.17 }: { of?: SurfaceId; size?: number }): void {
  const rows = [0.95, 0.6, 0.1, -0.45, -0.9].map((v) => Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * TURN;
    const r = Math.sqrt(1 - v * v) * size * (1 + 0.06 * Math.sin(a * 3 + v * 4));
    return { at: headPlace(t.frame, [Math.sin(a) * r, -0.02 + v * size, -0.52 + Math.cos(a) * r * 0.8]), follows: HEAD_BONE };
  }));
  t.weave.sheet(of, rows, { round: true, closed: "both" });
}

export interface Beard {
  of?: SurfaceId;
  /** How far below the chin it comes, in heads. More than about 0.6 hangs on the chest. */
  long?: number;
  full?: number;
  /** How thick the clothes are that a long one lies on, in metres. */
  off?: number;
}

/** A full beard from ear to ear, and up to under the nose. A long one lies on the chest and follows it. */
export function beard(t: Tailor, { of = "beard", long = 0.18, full = 0.07, off = 0.02 }: Beard): void {
  const { frame } = t;
  // A long one is broad all the way down and round at its end, in thick strands.
  const lush = smooth(0.25, 0.38, long);
  const across = lush ? 23 : 17;
  const rows = lush ? 13 : 9;
  const grid = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: across }, (_, i): Knot => {
    const s = (i / (across - 1)) * 2 - 1;
    const u = r / rows;
    const a = s * 1.42;
    const side = Math.abs(s);
    const top = mix(-0.165, 0.0, smooth(0.35, 1, side));
    const on = onHead(mix(top, -0.44, Math.min(1, u * 1.7)), a, r === 0 ? -0.012 : full * (0.5 + 0.5 * Math.sin(Math.min(1, u * 1.7) * Math.PI * 0.6)) * mix(1, 0.6, side));
    // Below the jaw it hangs, drawing in towards its tip.
    const below = Math.max(0, u - 0.55) / 0.45;
    const tip = new Vector3(s * 0.17 * (1 - 0.35 * below), -0.44 - (0.06 + long) * (1 - 0.55 * side ** 2), 0.33 + 0.05 * (1 - side) - 0.1 * side);
    if (lush) {
      const strand = 0.014 * Math.sin(s * 17 + 2 * Math.sin(u * 4)) * smooth(0, 0.4, below);
      const falls = new Vector3(s * mix(0.31, 0.24, below ** 2), -0.4 - (0.1 + long) * below * (1 - 0.4 * side ** 2.5) + strand, 0.37 + 0.06 * (1 - side ** 2) * (1 - 0.4 * below) - 0.17 * side ** 2.5 + strand);
      tip.lerp(falls, lush);
    }
    const p = on.lerp(tip, lush ? smooth(0, 0.35, below) : smooth(0, 1, below));
    p.x += 0.012 * rumple(s * 0.4, u * 0.3, 0, 2);
    const at = headPlace(frame, p);
    const hangs = smooth(-0.62, -1.1, p.y);
    if (hangs > 0) {
      const body = t.trunk(at.y);
      // A broad one lies round the chest, over whatever is worn there.
      const round = lush ? (1 - Math.min(1, Math.abs(at.x) / body.side) ** 2.35) ** (1 / 2.35) : 1;
      at.z = Math.max(at.z, body.z + body.front * round + 0.03 + lush * (off + 0.008 * Math.sin(s * 17) - 0.012 * side ** 4));
    }
    return { at, follows: [[boneNumber("Head"), 1 - hangs], [boneNumber("spine_03"), hangs]] };
  }));
  t.weave.sheet(of, grid);
}

/** A moustache, brushed out to both sides under the nose. */
export function moustache(t: Tailor, { of = "hairBrown", wide = 0.19 }: { of?: SurfaceId; wide?: number }): void {
  for (const side of [1, -1]) {
    const rows = [0, 0.2, 0.45, 0.75, 1].map((u, i) => {
      const a = side * mix(0.02, wide * 2.7, u);
      const at = onHead(-0.2 - 0.045 * u ** 2, a, 0.012);
      const r = [0.034, 0.04, 0.034, 0.022, 0.006][i]!;
      return hoop(headPlace(t.frame, at), new Vector3(side, -0.25 - 0.3 * u, -0.5 * u).normalize(), new Vector3(0, 0, 1), 7, (b) => r * t.frame.head * (1 - 0.25 * Math.abs(Math.cos(b))), () => HEAD_BONE);
    });
    t.weave.sheet(of, rows, { round: true, closed: "both" });
  }
}

// A headscarf's cloth as lines from its front edge back over the head to its hem: the first line
// starts under the chin and goes round the neck, and the last starts over the brow and goes over the
// crown down to the corner on the back. In heads from the middle of the head, on the left.
const SCARF: readonly (readonly V3[])[] = [
  [[0.04, -0.585, 0.32], [0.16, -0.56, 0.25], [0.26, -0.55, 0.16], [0.32, -0.57, 0.06], [0.36, -0.62, -0.02], [0.39, -0.67, -0.07], [0.41, -0.71, -0.1]],
  [[0.29, -0.22, 0.25], [0.365, -0.16, 0.12], [0.392, -0.18, -0.01], [0.398, -0.26, -0.12], [0.4, -0.42, -0.2], [0.41, -0.6, -0.22], [0.43, -0.77, -0.22]],
  [[0.33, 0.06, 0.26], [0.365, 0.14, 0.11], [0.374, 0.15, -0.06], [0.365, 0.06, -0.22], [0.375, -0.17, -0.33], [0.39, -0.48, -0.34], [0.41, -0.85, -0.38]],
  [[0.215, 0.265, 0.33], [0.255, 0.41, 0.17], [0.25, 0.485, -0.04], [0.225, 0.37, -0.32], [0.245, 0.0, -0.47], [0.27, -0.46, -0.49], [0.25, -1.04, -0.58]],
  [[0, 0.315, 0.41], [0, 0.48, 0.25], [0, 0.55, -0.02], [0, 0.42, -0.37], [0, 0.02, -0.54], [0, -0.45, -0.57], [0, -1.32, -0.68]],
];

/** How far below the neck's top a scarf ends that goes from a hanging head to a bent back, in metres, for each line of its cloth. */
const ENDS = curve([0, 0.3, 0.5, 0.75, 1], [0.045, 0.052, 0.066, 0.15, 0.27]);

/** How far a scarf lies off the body under the clothes, in metres. */
const LIES_OFF = 0.026;

export interface Scarf {
  of: SurfaceId;
  /** How far its corner comes down the back, as a share of an everyday one's. Over a back that a head hangs before it has a length of its own. */
  long?: number;
  /** How far its front edge is pulled forward over the brow, in heads, so that the face is in its shade. */
  peak?: number;
  /** How far its front edge is set back off the brow and the cheeks, as a share of the way to its hem, so that the face stands clear of it from the side. */
  back?: number;
  /** How far it lies off the body where it comes down on thick clothes, in metres. */
  off?: number;
}

/** A headscarf tied under the chin, its corner down the back, as the women in the photographs wear one. */
export function headscarf(t: Tailor, { of, long = 1, peak = 0, back: setBack = 0, off = LIES_OFF }: Scarf): void {
  const { frame, weave } = t;
  const starts = [0, 0.25, 0.5, 0.77, 1];
  const steps = SCARF[0]!.map((_, k) => k / (SCARF[0]!.length - 1));
  const lines = steps.map((_, k) => [0, 1, 2].map((i) => curve(starts, SCARF.map((l) => l[k]![i]!))));
  /** A place on the cloth: `s` of the way along its front edge from the chin to the brow, and `v` of the way back from there. */
  const cloth = (s: number, along: number): Vector3 => {
    const from = setBack * smooth(0.03, 0.3, s);
    const v = from + (1 - from) * along;
    const [x, y, z] = [0, 1, 2].map((i) => curve(steps, lines.map((l) => l[i]!(s)))(v)) as [number, number, number];
    const p = new Vector3(x, y < -0.5 ? -0.5 + (y + 0.5) * mix(1, long, smooth(0.4, 1, s)) : y, z);
    // Creases run back from the knot under the chin, closest together there.
    const crease = 0.02 * Math.sin(13 * Math.sqrt(s) + 1.2 * Math.sin(v * 4)) * smooth(0, 0.18, v) * (1 - 0.65 * smooth(0.45, 0.85, s) * smooth(0.75, 0.5, v));
    const out = new Vector3(x, y > 0 ? y * 0.8 : 0, z + 0.05).normalize();
    if (peak) {
      // Pulled forward it stands out most over the brow, folded along its middle.
      const far = smooth(0.42, 0, v) * smooth(0.12, 0.85, s);
      p.z += peak * far;
      p.y -= 0.42 * peak * far * (1 - 0.35 * s);
    }
    return p.addScaledVector(out, crease);
  };
  const laid = (p: Vector3): Vector3 => {
    const at = headPlace(frame, p);
    // Where it comes down on the shoulders and the back it lies on them: over them or behind them, whichever is nearer.
    if (p.y < -0.5) {
      const inside = (y: number) => {
        const body = t.trunk(y);
        return Math.hypot(at.x / (body.side + off), (at.z - body.z) / ((at.z < body.z ? body.back : body.front) + off));
      };
      const deep = inside(at.y);
      if (deep < 1 && deep > 0.05) {
        let up = 0;
        while (up < 0.1 && inside(at.y + up) < 1) up += 0.004;
        const { z } = t.trunk(at.y);
        const out = Math.hypot(at.x, at.z - z) * (1 / deep - 1);
        if (up < out) at.y += up;
        else at.set(at.x / deep, at.y, z + (at.z - z) / deep);
      }
    }
    return at;
  };
  const shared = (hangs: number): Shares => [[boneNumber("Head"), 1 - hangs], [boneNumber("spine_03"), hangs]];
  const plain = (p: Vector3): Knot => ({ at: laid(p), follows: shared(smooth(-0.45, -0.85, p.y)) });
  const flipped = (p: Vector3, side: number) => p.setX(p.x * side);
  /** Where a cloth lies on what is worn on the body as the person stands, `way` round it from its front and `h` high at rest: a finger's breadth off it however steep a hump is, or `close` on it. */
  const onBody = (way: number, h: number, close = 0): Vector3 => {
    const lies = (a: number, y: number) => weave.shaped({ at: around(t.trunk(y), y, a, mix(0.012, off, smooth(t.y.neck, t.y.shoulder - 0.02, y))), follows: shared(1) });
    const e = 0.006;
    const out = lies(way + 0.03, h).sub(lies(way - 0.03, h)).cross(lies(way, h + e).sub(lies(way, h - e))).normalize();
    return lies(way, h).addScaledVector(out, mix(0.012 + 0.01 * smooth(1.8, 2.8, Math.abs(way)), 0.006, close));
  };
  // A head that hangs before a bent back is far from where it rests. There the cloth leaves the back of the head
  // and goes over to the back in one sagging curve: its points are put so that they come there as the person stands.
  const hung = frame.build.droop ? headHung(frame) : null;
  /** Bends the cloth round the back of the skull and its hair where it would go through them: an egg, `u` of the way from where the cloth leaves the head. */
  const roundSkull = (at: Vector3, u: number): Vector3 => {
    const [middle, egg] = [headPlace(frame, [0, 0.05, -0.03]), new Vector3(0.375, 0.5, 0.475).multiplyScalar(frame.head)];
    const p = at.clone().applyMatrix4(hung!.clone().invert()).sub(middle);
    const far = p.toArray().reduce((sum, x, i) => sum + Math.abs(x / egg.getComponent(i)) ** 2.5, 0) ** (1 / 2.5);
    const soft = 0.07 * Math.log(1 + Math.exp((1 - far) / 0.07));
    return p.multiplyScalar(1 + (soft * smooth(0, 0.2, u)) / far).add(middle).applyMatrix4(hung!);
  };
  /** Where a point of the cloth is as the person stands, and how far it is on the way from the head (0) to the back (1). */
  const bridge = (s: number, v: number, side: number): { at: Vector3; u: number } => {
    // It leaves the head at the knot, and behind the ears and the crown, before the head rounds in to the neck.
    const cheek = smooth(0, 0.3, s);
    const [leaves, lands] = [mix(0.02, mix(0.3, 0.45, s), cheek), mix(0.74, 0.87, s)];
    const onIt = (at: number) => headPlace(frame, flipped(cloth(s, at), side)).applyMatrix4(hung!);
    // It comes down all round the neck, so that no throat shows, and ends on the chest in front and far down the back.
    const offIt = (at: number) => {
      const w = (at - lands) / (1 - lands);
      return onBody(side * Math.PI * s, t.y.neck - ENDS(s) * w, smooth(0.75, 1, w));
    };
    const u = Math.min(1, Math.max(0, (v - leaves) / (lands - leaves)));
    if (u === 0 || u === 1) return { at: u ? offIt(v) : onIt(v), u };
    const [from, to] = [onIt(leaves), offIt(lands)];
    const long = from.distanceTo(to);
    const straight = to.clone().sub(from).normalize();
    const way = (of: (at: number) => Vector3, at: number, tight: number) => of(at + 0.02).sub(of(at - 0.02)).normalize().lerp(straight, tight).setLength(long * 0.9);
    const at = from.clone().multiplyScalar((1 + 2 * u) * (1 - u) ** 2)
      .addScaledVector(way(onIt, leaves, 1 - cheek), u * (1 - u) ** 2)
      .addScaledVector(to, u * u * (3 - 2 * u))
      .addScaledVector(way(offIt, lands, 0), u * u * (u - 1));
    return { at, u };
  };
  /** Draws the cloth between the head and the back smooth, so that it lies in one hollow without a fold, and puts it where it rests. */
  const drawn = (net: { at: Vector3; u: number }[][]): Knot[][] => {
    for (let n = 0; n < 14; n++) {
      const were = net.map((r) => r.map((k) => k.at.clone()));
      net.forEach((r, i) => r.forEach((k, c) => {
        const free = smooth(0, 0.25, k.u) * smooth(1, 0.75, k.u);
        if (free <= 0) return;
        const near = [were[i - 1]?.[c], were[i + 1]?.[c], ...(c > 0 && c < r.length - 1 ? [were[i]![c - 1], were[i]![c + 1]] : [])].filter((p) => p !== undefined);
        k.at.lerp(near.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(near.length), 0.6 * free);
      }));
    }
    // Its two edges meet behind the knot.
    for (const r of net) {
      const [a, b] = [r[0]!, r[r.length - 1]!];
      const middle = a.at.clone().lerp(b.at, 0.5);
      for (const edge of [a, b]) edge.at.lerp(middle, smooth(0, 0.3, edge.u));
    }
    return net.map((r) => r.map(({ at, u }) => {
      // By her jaw it still goes with the head, so that her chin stays in it as she nods.
      const hangs = smooth(0.15, 1, u);
      const both = new Matrix4();
      both.elements.forEach((e, i) => (both.elements[i] = mix(hung!.elements[i]!, e, hangs)));
      return { at: (u > 0 && u < 1 ? roundSkull(at, u) : at).applyMatrix4(both.invert()), follows: shared(hangs), placed: true };
    }));
  };
  const half = 13;
  const back = hung ? 24 : 17;
  const row = <K>(place: (s: number, side: number) => K): K[] => {
    // From the right of the chin over the brow to the left, so that its outside is out.
    const ways = Array.from({ length: half + 1 }, (_, i) => i / half);
    return [...ways.map((s) => place(s, -1)), ...ways.slice(0, -1).reverse().map((s) => place(s, 1))];
  };
  const down = Array.from({ length: back + 1 }, (_, r) => r / back);
  // Its front edge is turned under, towards the face.
  const under = (s: number) => {
    const p = cloth(s, 0);
    return new Vector3(p.x * 0.88, p.y - 0.03 * smooth(0.5, 0.9, s), p.z - 0.05);
  };
  weave.sheet(of, [row((s, side) => (hung ? { at: headPlace(frame, flipped(under(s), side)), follows: HEAD_BONE } : plain(flipped(under(s), side)))), ...(hung ? drawn(down.map((v) => row((s, side) => bridge(s, 1 - (1 - v) ** 1.6, side)))) : down.map((v) => row((s, side) => plain(flipped(cloth(s, v), side)))))], { flip: true });
  // The knot under the chin and its two ends.
  weave.sheet(of, [0.9, 0.45, -0.1, -0.6, -0.95].map((v) => Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * TURN;
    const r = Math.sqrt(1 - v * v);
    return { at: headPlace(frame, [Math.sin(a) * r * 0.075, -0.6 + v * 0.055, 0.29 + Math.cos(a) * r * 0.055]), follows: HEAD_BONE };
  })), { round: true, closed: "both" });
  for (const side of [1, -1]) {
    const end = Array.from({ length: 6 }, (_, r) => {
      const u = r / 5;
      const wide = mix(0.03, 0.1, u ** 0.8) * (r === 5 ? 0.35 : 1);
      return [-1, 0, 1].map((s) => {
        // From a head that hangs before the chest they hang free.
        const p = headPlace(frame, [side * (0.03 + 0.12 * u) + s * wide, -0.61 - 0.4 * u - (s === 0 ? 0 : 0.03 * u), 0.31 - (hung ? -0.05 : 0.18) * u + 0.02 * (1 - s * s)]);
        if (hung) return { at: p, follows: HEAD_BONE };
        const body = t.trunk(p.y);
        p.z = Math.max(p.z, body.z + body.front * Math.sqrt(Math.max(0, 1 - (p.x / body.side) ** 2)) + 0.03);
        return { at: p, follows: [[boneNumber("Head"), 1 - u * 0.9], [boneNumber("spine_03"), u * 0.9]] as Shares };
      });
    });
    weave.sheet(of, end);
  }
}

export interface Hat {
  of: SurfaceId;
  /** How wide the brim is and how high the crown, in metres. */
  brim?: number;
  crown?: number;
  /** How much too big it is, in heads: it stands off the head, and comes down lower. */
  loose?: number;
  /** Its crown is round, never pressed in: old felt that has lost its shape, its brim hanging. */
  round?: boolean;
  /** Stiff, with a round crown and a narrow brim that curls up at the sides: a gentleman's. */
  hard?: boolean;
}

/** A felt hat with a brim, its crown pressed in along the top. */
export function hat(t: Tailor, { of, brim = 0.058, crown = 0.105, loose = 0, round = false, hard = false }: Hat): void {
  const { frame, weave } = t;
  const n = 28;
  const [b, c] = [brim / frame.head, crown / frame.head];
  // It sits just over the ears, a little lower behind.
  const seat = 0.215 - loose * 0.9;
  const rows: Knot[][] = [];
  const row = (y: number, out: number, shape: (a: number) => number = () => 0, wide = 1) => rows.push(Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TURN;
    const p = onHead(seat, a, 0.045 + loose + out);
    return { at: headPlace(frame, [p.x * wide, y + 0.05 * p.z + shape(a), p.z * wide - 0.01]), follows: HEAD_BONE };
  }));
  // The top, with a crease from front to back and the front pinched in.
  const crease = (much: number) => (a: number) => (hard ? 0 : round ? 0.7 * much * Math.sin(a * 2 + 1) : -much * Math.abs(Math.cos(a)) ** 3);
  const dome = hard ? 0.9 : round ? 1 : 0;
  row(seat + c - 0.03 + 0.055 * dome, 0, crease(0.02), 0.32);
  row(seat + c + 0.015 - 0.035 * dome, 0, crease(0.045), 0.66 - 0.09 * dome);
  row(seat + c + 0.01 - 0.1 * dome, 0, crease(0.04), 0.84 - 0.09 * dome);
  row(seat + c - 0.05 - 0.13 * dome, 0, crease(0.02), 0.93 - 0.07 * dome);
  row(seat + c * 0.55 - 0.07 * dome, 0.004, undefined, 0.985 - 0.03 * dome);
  row(seat + 0.09, 0.006);
  row(seat + 0.01, 0.01);
  // The brim: down in front and behind, up at the sides, with an edge.
  const bends = (much: number) => (a: number) => much * (hard ? 0.02 + 0.085 * Math.sin(a) ** 2 : round ? -0.075 + 0.035 * Math.sin(a * 2 + 0.7) + 0.015 * Math.sin(a * 3) : 0.055 * Math.sin(a) ** 2 - 0.05 * Math.cos(a) ** 2);
  row(seat - 0.012, b * 0.35, bends(0.3));
  row(seat - 0.012, b * 0.75, bends(0.8));
  row(seat - 0.008, b, bends(1.15));
  row(seat - 0.03, b, bends(1.15));
  row(seat - 0.035, b * 0.5, bends(0.5));
  row(seat - 0.03, -0.02);
  weave.sheet(of, rows, { round: true, closed: "first" });
}

/** A low cap of thick felt without a brim, close to the head and a little higher in the middle. A `soft` one is lower, of cloth, round on top. */
export function feltCap(t: Tailor, { of, soft = false }: { of: SurfaceId; soft?: boolean }): void {
  const { frame, weave } = t;
  const seat = 0.17;
  const ring = (y: number, out: number, wide = 1) => Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * TURN;
    const p = onHead(0.2, a, out + 0.006 * Math.sin(a * 3 + 1));
    return { at: headPlace(frame, [p.x * wide, y + 0.13 * p.z, p.z * wide - 0.012]), follows: HEAD_BONE };
  });
  if (soft) weave.sheet(of, [ring(0.585, 0.05, 0.3), ring(0.568, 0.05, 0.6), ring(0.525, 0.056, 0.83), ring(0.45, 0.066, 0.95), ring(0.36, 0.07), ring(0.27, 0.07), ring(0.225, 0.068), ring(0.215, 0.045), ring(0.235, 0.02)], { round: true, closed: "first" });
  else weave.sheet(of, [ring(0.625, 0.05, 0.3), ring(0.59, 0.05, 0.62), ring(0.52, 0.06, 0.86), ring(0.42, 0.07, 0.97), ring(0.31, 0.075), ring(seat + 0.05, 0.08), ring(seat, 0.082), ring(seat - 0.012, 0.05), ring(seat + 0.02, 0.02)], { round: true, closed: "first" });
}

/** A cloth cap with a stiff peak, broad and soft on top, as the men in the photographs of 1912 wear. */
export function cap(t: Tailor, { of, peak = "leatherBlack", stiff = false }: { of: SurfaceId; peak?: SurfaceId; stiff?: boolean }): void {
  const { frame, weave } = t;
  const n = 28;
  const seat = 0.2;
  const ring = (y: number, out: number, back = 0, wide = 1) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TURN;
    const p = onHead(seat, a, out);
    // Its top slopes from a high front to the back.
    return { at: headPlace(frame, [p.x * wide, y + (back + 0.09) * p.z, p.z * wide - 0.01]), follows: HEAD_BONE };
  });
  // A soldier's is stiff: a flat round top, wider than the straight band under it.
  if (stiff) weave.sheet(of, [ring(0.6, 0.05, 0.1, 0.4), ring(0.605, 0.12, 0.1, 0.9), ring(0.59, 0.185, 0.1), ring(0.565, 0.2, 0.09), ring(0.535, 0.17, 0.07), ring(0.45, 0.075, 0.03), ring(0.43, 0.058, 0.02), ring(0.3, 0.05), ring(0.22, 0.05), ring(0.215, 0.0)], { round: true, closed: "first" });
  else weave.sheet(of, [ring(0.55, 0.05, 0.1, 0.4), ring(0.555, 0.07, 0.1, 0.8), ring(0.525, 0.105, 0.1), ring(0.48, 0.118, 0.08), ring(0.44, 0.1, 0.04), ring(0.385, 0.05), ring(0.3, 0.042), ring(0.22, 0.045), ring(0.215, 0.0)], { round: true, closed: "first" });
  const visor = (out: number, low: number, up: number) => Array.from({ length: 13 }, (_, i) => {
    const s = (i / 12) * 2 - 1;
    const a = s * 1.02;
    const p = onHead(seat, a, 0.05 + out * (1 - s * s) ** 0.6);
    return { at: headPlace(frame, [p.x, 0.25 + 0.09 * p.z - low * (1 - s * s) + up, p.z - 0.01]), follows: HEAD_BONE };
  });
  weave.sheet(peak, [visor(-0.02, 0, 0), visor(0.1, 0.035, 0), visor(0.2, 0.095, 0), visor(0.2, 0.1, -0.012), visor(0.1, 0.05, -0.012), visor(-0.02, 0.015, -0.012)]);
}

export interface FurHat {
  /** The fur of its edge, and the cloth of its crown. */
  of: SurfaceId;
  crown: SurfaceId;
  /** How far the fur stands out from the head, and how high it is, in heads. */
  wide?: number;
  high?: number;
}

/** A round hat with a broad edge of fur and a low plain crown of cloth, wide and low on the head. */
export function furHat(t: Tailor, { of, crown, wide = 0.24, high = 0.27 }: FurHat): void {
  const { frame, weave } = t;
  const n = 30;
  const seat = 0.13;
  const ring = (y: number, out: number, fur: number, across = 1) => Array.from({ length: n }, (_, i): Knot => {
    const a = (i / n) * TURN;
    const p = onHead(0.2, a, out + fur * 0.016 * rumple(a * 0.33, y * 0.5, a * 0.21, 2.4));
    return { at: headPlace(frame, [p.x * across, y + 0.1 * p.z + fur * 0.008 * rumple(a * 0.4, y, 1, 2), p.z * across - 0.01]), follows: HEAD_BONE };
  });
  weave.sheet(crown, [ring(seat + high + 0.2, 0.06, 0, 0.25), ring(seat + high + 0.185, 0.06, 0, 0.6), ring(seat + high + 0.13, 0.06, 0, 0.9), ring(seat + high + 0.04, 0.06, 0), ring(seat + high - 0.06, 0.05, 0)], { round: true, closed: "first" });
  // The fur, a thick roll all the way round.
  weave.sheet(of, [ring(seat + high - 0.03, 0.045, 1), ring(seat + high, wide * 0.5, 1), ring(seat + high * 0.93, wide * 0.8, 1), ring(seat + high * 0.72, wide * 0.98, 1), ring(seat + high * 0.45, wide, 1), ring(seat + high * 0.18, wide * 0.86, 1), ring(seat, wide * 0.55, 1), ring(seat + 0.01, 0.02, 0)], { round: true });
}
