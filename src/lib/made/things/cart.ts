// A farm cart, a work sledge, and the harness that ties a horse to either. The shafts turn where they
// are tied to the axle or the runners, so an unharnessed cart rests their ends on the ground. The
// other files of this group borrow `sweep`, `oval`, `slab` and `poseTo`.

import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Euler, Matrix4, Quaternion, Vector3 } from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import type { BodyBox, MadeThing, PartPose, Reference } from "../contract";
import { bent, cut, hewn, merged, mirrored, own, put, ring, rod, smooth, turned, type Drawn, type V2, type V3 } from "../kit";
import { loft } from "./iron";

const TURN = Math.PI * 2;

// What the group is built with.

/** A rectangle with its corners off, for `sweep`: `w` across and `h` the other way. */
export function slab(w: number, h: number, off = Math.min(w, h) * 0.2): V2[] {
  const [a, b] = [w / 2, h / 2];
  return [[-a + off, -b], [a - off, -b], [a, -b + off], [a, b - off], [a - off, b], [-a + off, b], [-a, b - off], [-a, -b + off]];
}

/** An oval, for `sweep`. */
export function oval(rx: number, ry = rx, n = 8): V2[] {
  return Array.from({ length: n }, (_, i): V2 => [Math.cos((i / n) * TURN) * rx, Math.sin((i / n) * TURN) * ry]);
}

interface Sweep {
  steps?: number;
  closed?: boolean;
  /** How far the hand that shaped it strayed, in metres. */
  rough?: number;
  /** Edges sharper than this, in radians, show. */
  crease?: number;
}

/**
 * One piece shaped along a line, its grain following every bend: a felloe, a runner, a shaft bow, a
 * strap. `section` is its outline for a share of the way: first across, towards `side`, and then
 * square to that. The kit's `bent` does it for what is round.
 */
export function sweep(points: readonly V3[], section: readonly V2[] | ((t: number) => readonly V2[]), side: V3 | ((t: number) => V3), { steps = 0, closed = false, rough = 0, crease = 0.6 }: Sweep = {}): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), closed, "centripetal");
  const n = steps || Math.max(1, (points.length - 1) * 4);
  const long = curve.getLength();
  const at = (t: number) => (typeof section === "function" ? section(t) : section);
  const m = at(0).length;
  // Its place in the noise and its tone come from where it starts, so no two pieces look alike.
  const [px, py, pz] = points[0]!;
  const seed = smooth(px * 37 + 5, py * 41 + long * 13, pz * 43 + 9) * 90;
  const tone = 0.88 + 0.24 * smooth(seed * 3.1, long * 17, 4.5);
  const place: number[] = [];
  const grain: number[] = [];
  const [T, S, N, P] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const rings = closed ? n : n + 1;
  for (let j = 0; j < rings; j++) {
    const t = j / n;
    curve.getPointAt(t, P);
    curve.getTangentAt(t, T);
    S.set(...(typeof side === "function" ? side(t) : side));
    S.addScaledVector(T, -S.dot(T)).normalize();
    N.crossVectors(S, T);
    at(t).forEach(([a, b], i) => {
      const stray = (k: number) => (smooth(t * long * 7 + seed, i * 1.7 + k, seed + k) - 0.5) * 2 * rough;
      const [u, v] = [a + stray(1), b + stray(5)];
      place.push(P.x + S.x * u + N.x * v, P.y + S.y * u + N.y * v, P.z + S.z * u + N.z * v);
      grain.push(u + seed, t * long + seed, v + seed, tone);
    });
  }
  const faces: number[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) {
    const [p, q, r, s] = [j * m + i, j * m + ((i + 1) % m), ((j + 1) % rings) * m + i, ((j + 1) % rings) * m + ((i + 1) % m)];
    faces.push(p, q, r, q, s, r);
  }
  if (!closed) for (const [j, out] of [[0, false], [rings - 1, true]] as const) {
    const c = place.length / 3;
    for (const [list, size] of [[place, 3], [grain, 4]] as const) for (let k = 0; k < size; k++) {
      let sum = 0;
      for (let i = 0; i < m; i++) sum += list[(j * m + i) * size + k]!;
      list.push(sum / m);
    }
    for (let i = 0; i < m; i++) {
      const [p, q] = [j * m + i, j * m + ((i + 1) % m)];
      faces.push(...(out ? [p, q, c] : [q, p, c]));
    }
  }
  // Turned outwards: the volume is negative where the faces look in.
  let volume = 0;
  const [A, B, C] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < faces.length; i += 3) volume += A.fromArray(place, faces[i]! * 3).dot(B.fromArray(place, faces[i + 1]! * 3).cross(C.fromArray(place, faces[i + 2]! * 3)));
  if (volume < 0) for (let i = 0; i < faces.length; i += 3) [faces[i + 1], faces[i + 2]] = [faces[i + 2]!, faces[i + 1]!];
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(place), 3));
  g.setAttribute("grain", new BufferAttribute(new Float32Array(grain), 4));
  g.setIndex(faces);
  return own(toCreasedNormals(g, crease));
}

/** Where something is: its place and its turn, as `put` takes them. */
export interface Where {
  at: V3;
  turn?: V3;
}

const matrix = ({ at, turn = [0, 0, 0] }: Where) => new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1));

/** The pose that takes a part built at `from` to `to`, about where it was built. */
export function poseTo(from: Where, to: Where): PartPose {
  const move = matrix(to).multiply(matrix(from).invert());
  const turn = new Euler().setFromRotationMatrix(move);
  const about = new Vector3(...from.at);
  const at = about.clone().applyMatrix4(move).sub(about);
  return { at: [at.x, at.y, at.z], turn: [turn.x, turn.y, turn.z], about: from.at };
}

const moved = (drawn: readonly Drawn[], w: Where, part?: string): Drawn[] => drawn.map((d) => ({ ...d, geometry: put(d.geometry, w.at, w.turn), ...(part ? { part } : {}) }));

/** Turns of a rope or a strip of leather round an oval at the origin, `rx` by `ry` in x and y and going along z. */
function wound(rx: number, ry: number, r: number, turns: number, gap = 1.75): BufferGeometry {
  const n = Math.round(turns * 10);
  return bent(Array.from({ length: n + 1 }, (_, i): V3 => {
    const a = (i / 10) * TURN;
    return [Math.cos(a) * (rx + r), Math.sin(a) * (ry + r), (i / n - 0.5) * turns * r * gap];
  }), r, 6, n);
}

/** The shortest line round points, as a rope pulled tight goes. */
function round(points: readonly V2[]): V2[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: readonly V2[]) => {
    const out: V2[] = [];
    for (const p of list) {
      for (;;) {
        const [a, b] = [out.at(-2), out.at(-1)];
        if (!a || !b || (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** Turns of a rope pulled tight round `shapes`, each the outline of a piece it binds, in the plane of z and `way`, which is square to z. */
function bound(at: V3, way: V3, shapes: readonly (readonly V2[])[], r: number, turns: number): BufferGeometry {
  const off = shapes.flat().flatMap(([a, b]) => oval(r * 0.8, r * 0.8, 6).map(([u, v]): V2 => [a + u, b + v]));
  const line = round(off).filter((p, i, all) => i === 0 || Math.hypot(p[0] - all[i - 1]![0], p[1] - all[i - 1]![1]) > r * 0.6);
  const d = new Vector3(...way).normalize();
  const side = new Vector3(0, 0, 1).cross(d);
  const loops = Array.from({ length: turns }, (_, i) => {
    const k = (i - (turns - 1) / 2) * r * 1.9;
    return bent(line.map(([z, w]): V3 => [at[0] + d.x * w + side.x * k, at[1] + d.y * w + side.y * k, at[2] + z]), r, 6, 22, true);
  });
  return merged(loops);
}

// The harness.

/** The shaft bow, across z: its feet inside the shafts, which are tied to it at y 0, and its crown over the horse's neck. */
function shaftBow(): Drawn[] {
  const half: V3[] = [[0, -0.07, 0.393], [0, 0.1, 0.391], [0, 0.3, 0.373], [0, 0.51, 0.321], [0, 0.683, 0.217], [0, 0.779, 0.09]];
  const line: V3[] = [...half, [0, 0.8, 0], ...half.map(([x, y, z]): V3 => [x, y, -z]).reverse()];
  // One stick of willow, squared and steamed into its curve: thickest at the crown, and waisted near its feet, where it is tied.
  const thick = (t: number): V2[] => {
    const end = Math.min(t, 1 - t);
    const waist = end > 0.02 && end < 0.055 ? 0.8 : 1;
    return slab(0.062 * (0.9 + 0.2 * Math.sin(t * Math.PI)), 0.05 * waist * (0.95 + 0.15 * Math.sin(t * Math.PI)), 0.011);
  };
  return [
    { surface: "wood", geometry: sweep(line, thick, [1, 0, 0], { steps: 44, rough: 0.0025 }) },
    { surface: "ironWorn", geometry: put(ring(0.03, 0.005, 6, 14), [0, 0.745, 0], [0, 0, Math.PI / 2]) },
  ];
}

/** The collar, across z, its middle at the origin, its front to +x: a stuffed ring that lies on the shoulders, with a bent wood on each side of it that takes the pull. */
function collar(): Drawn[] {
  const egg: V2[] = [[0, 0.345], [0.095, 0.315], [0.155, 0.19], [0.198, 0], [0.2, -0.16], [0.135, -0.3], [0, -0.35]];
  const loop = [...egg, ...egg.slice(1, -1).map(([z, y]): V2 => [-z, y]).reverse()].map(([z, y]): V3 => [0, y, z]);
  const pad = sweep(loop, (t) => {
    // Fuller at the sides low down, where it presses.
    const low = 0.5 - 0.5 * Math.cos(t * TURN);
    return oval(0.052 + 0.012 * low, 0.044 + 0.016 * low, 10);
  }, [1, 0, 0], { steps: 40, closed: true, rough: 0.006, crease: 3 });
  const wood = sweep(
    [[0.012, 0.47, 0.04], [0.016, 0.38, 0.082], [0.022, 0.24, 0.178], [0.03, 0.04, 0.245], [0.032, -0.14, 0.258], [0.03, -0.28, 0.2], [0.026, -0.375, 0.105], [0.022, -0.42, 0.035]],
    (t) => slab(0.05 + 0.008 * Math.sin(t * Math.PI), 0.034 + 0.024 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 2, 0.009),
    [1, 0, 0],
    { steps: 26, rough: 0.003 },
  );
  const out: Drawn[] = [{ surface: "leatherBlack", geometry: pad }];
  for (const g of [wood, mirrored(wood, "z")]) out.push({ surface: "wood", geometry: g });
  // A strap ties the two woods over the neck, and another draws them together under it.
  out.push({ surface: "leather", geometry: put(wound(0.034, 0.062, 0.008, 3), [0.013, 0.425, 0], [Math.PI / 2, 0, 0]) });
  out.push({ surface: "leather", geometry: put(wound(0.036, 0.064, 0.008, 3), [0.023, -0.402, 0], [Math.PI / 2, 0, 0]) });
  // The loops the shafts are tied by.
  for (const s of [1, -1]) out.push({ surface: "leather", geometry: put(wound(0.034, 0.034, 0.009, 2.5), [0.032, -0.14, s * 0.258], [Math.PI / 2, 0, 0]) });
  return out;
}

/** The bridle, hanging flat in x and y from the top of its headband at the origin: the band down both cheeks, one over the brow, one over the nose, and a jointed iron bit between two rings. */
function bridle(): Drawn[] {
  const strap = slab(0.03, 0.007, 0.002);
  const flat: V3 = [0, 0, 1];
  // Straps lie with their flat side to z.
  const band = (points: readonly V3[], more: Sweep = {}) => sweep(points, strap.map(([a, b]): V2 => [b, a]), flat, { rough: 0.0012, ...more });
  const out: Drawn[] = [];
  out.push({ surface: "leather", geometry: band([[-0.135, -0.5, 0.004], [-0.15, -0.36, 0], [-0.142, -0.2, 0.006], [-0.105, -0.07, 0], [0, -0.006, 0], [0.108, -0.075, 0], [0.146, -0.2, -0.004], [0.147, -0.36, 0], [0.135, -0.5, 0.004]], { steps: 30 }) });
  out.push({ surface: "leather", geometry: band([[-0.145, -0.165, 0.008], [-0.06, -0.19, 0.012], [0.06, -0.186, 0.012], [0.145, -0.165, 0.006]], { steps: 10 }) });
  out.push({ surface: "leather", geometry: band([[-0.153, -0.37, 0.008], [-0.06, -0.345, 0.012], [0.05, -0.35, 0.012], [0.15, -0.375, 0.008]], { steps: 10 }) });
  for (const s of [1, -1]) {
    out.push({ surface: "ironWorn", geometry: put(ring(0.034, 0.0055, 6, 16), [s * 0.135, -0.53, 0.002], [Math.PI / 2, 0, 0]) });
    out.push({ surface: "ironWorn", geometry: bent([[s * 0.13, -0.562, 0.004], [s * 0.07, -0.578, 0.006], [s * 0.004, -0.6, 0.004]], (t) => 0.011 - 0.004 * t, 7, 8) });
    // Buckles on the cheeks.
    out.push({ surface: "ironWorn", geometry: put(hewn(0.04, 0.03, 0.008, 0.002, 0), [s * 0.149, -0.3, 0.008]) });
  }
  return out;
}

const REIN = slab(0.007, 0.024, 0.002);

/** The reins, one long strap from ring to ring, hung in loops from the peg beside the bridle. The peg is at the origin. */
function reinsHung(): Drawn[] {
  const line: V3[] = [[-0.135, -0.5, 0.012], [-0.19, -0.72, 0.02], [-0.12, -0.92, 0.03], [-0.03, -0.72, 0.034], [-0.012, -0.3, 0.034], [0, 0.012, 0.03], [0.03, -0.3, 0.044], [0.07, -0.74, 0.04], [0.13, -0.86, 0.034], [0.2, -0.72, 0.026], [0.135, -0.5, 0.012]];
  return [{ surface: "leather", geometry: sweep(line, REIN, [0, 0, 1], { steps: 60, rough: 0.001 }) }];
}

/** The turn that lays what stands across z on its back: its top to -z and its front up, the top raised by `tilt`. */
function onItsBack(tilt = 0): V3 {
  const flat = new Matrix4().makeBasis(new Vector3(0, 1, 0), new Vector3(0, 0, -1), new Vector3(-1, 0, 0));
  const e = new Euler().setFromRotationMatrix(new Matrix4().makeRotationX(tilt).multiply(flat));
  return [e.x, e.y, e.z];
}

/** The turn that lays the bridle down with its bit the way `a` says, from +z towards +x, and its top raised by `tilt`. */
function thrownDown(a: number, tilt: number): V3 {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const flat = new Matrix4().makeBasis(new Vector3(c, 0, -s), new Vector3(-s, 0, -c), new Vector3(0, 1, 0));
  const e = new Euler().setFromRotationMatrix(flat.multiply(new Matrix4().makeRotationX(tilt)));
  return [e.x, e.y, e.z];
}

const FRONT_OUT: V3 = [0, -Math.PI / 2, 0];
const PEG = { high: 1.42, apart: 0.29, long: 0.25 };

// The collar lies on its back. The bow lies round it, its crown propped on the collar's woods, and
// the bridle is thrown over one leg of the bow, with the reins in a coil. She lifts it by the crown.
const LIES = {
  collar: { at: [0, 0.064, 0.3], turn: onItsBack() },
  bow: { at: [0, 0.033, 0.62], turn: onItsBack(0.138) },
  bridle: { at: [0.27, 0.19, 0.01], turn: thrownDown(0.88, 0.32) },
} satisfies Record<string, Where>;
// And it hangs on two pegs: the bow by its ring with the collar before it, and the bridle with its reins.
const HANGS = {
  collar: { at: [-PEG.apart, PEG.high - 0.282, 0.178], turn: FRONT_OUT },
  bow: { at: [-PEG.apart, PEG.high - 0.75, 0.075], turn: FRONT_OUT },
  bridle: { at: [PEG.apart, PEG.high + 0.026, 0.09] },
} satisfies Record<string, Where>;

function harness(): Drawn[] {
  const out: Drawn[] = [...moved(collar(), LIES.collar, "collar"), ...moved(shaftBow(), LIES.bow, "bow"), ...moved(bridle(), LIES.bridle, "bridle")];
  // The reins as they lie: a coil over the bow's leg and the collar, and from it to both rings of the bit.
  const at = matrix(LIES.bridle);
  const [l, r] = [-0.135, 0.135].map((x): V3 => {
    const p = new Vector3(x, -0.53, 0.004).applyMatrix4(at);
    return [p.x, p.y + 0.006, p.z];
  }) as [V3, V3];
  const coil = Array.from({ length: 24 }, (_, i): V3 => {
    const a = (i / 8) * TURN + 0.4;
    const w = 0.105 + 0.012 * Math.sin(i * 1.9);
    return [0.3 + Math.cos(a) * w, 0.14 + i * 0.0026, 0.4 + Math.sin(a) * w * 1.2];
  });
  out.push({ surface: "leather", part: "reins", geometry: sweep([l, [l[0] - 0.02, 0.07, l[2] + 0.05], ...coil, [r[0] - 0.06, 0.1, r[2] + 0.06], r], REIN, [0, 1, 0], { steps: 110, rough: 0.001 }) });
  out.push({ surface: "woodGrey", part: "board", geometry: put(hewn(0.98, 0.15, 0.03, 0.006, 0.003), [0, PEG.high - 0.01, 0.0155]) });
  for (const s of [1, -1]) out.push({ surface: "wood", part: "board", geometry: rod([s * PEG.apart, PEG.high - 0.012, 0.02], [s * PEG.apart, PEG.high + 0.012, PEG.long], 0.016, 0.02, 9, 0.002) });
  out.push(...moved(reinsHung(), HANGS.bridle, "reins-hung"));
  return out;
}

// What carts and sledges share.

/** The shafts: `long` from where they are tied to where the horse's shoulders are, `apart` from the middle there, and that `high` with a horse in them. The bow and collar are tied `bow` back from their ends. */
const SHAFT = { apart: 0.45, r: 0.031, bow: 0.12, high: 0.95 };
const TIP = SHAFT.r + 0.004;

/** Where a pair of shafts is tied, `at` along x and up, `foot` from the middle, and how long they are from there. */
interface Pair {
  at: V2;
  foot: number;
  long: number;
}

/** How far the shafts slope: down to the ground without a horse, and up to its shoulders with one. */
const slope = ({ at, long }: Pair) => ({ down: Math.asin((at[1] - TIP) / long), up: Math.asin((SHAFT.high - at[1]) / long) });

/** The shafts as they lie on the ground: two peeled poles, a little bent, and the bar that keeps them apart. */
function shafts(p: Pair): Drawn[] {
  const { at, foot, long } = p;
  const out: Drawn[] = [];
  for (const s of [1, -1]) {
    const line: V3[] = [[-0.1, 0, foot], [0, 0, foot], [long * 0.3, 0.012 + 0.006 * s, foot + 0.012], [long * 0.65, 0.008, (foot + SHAFT.apart) / 2 + 0.022], [long, 0, SHAFT.apart]];
    out.push({ surface: "wood", geometry: sweep(line.map(([x, y, z]): V3 => [x, y, z * s]), (t) => oval(SHAFT.r * (1.16 - 0.16 * t), SHAFT.r * (1.2 - 0.2 * t), 10), [0, 0, 1], { steps: 18, rough: 0.003, crease: 1.2 }) });
  }
  const bar = 0.44;
  out.push({ surface: "wood", geometry: rod([bar, 0.008, -foot - 0.07], [bar, 0.008, foot + 0.07], 0.022, 0.022, 9, 0.003) });
  for (const s of [1, -1]) out.push({ surface: "rope", geometry: put(wound(0.038, 0.038, 0.009, 2.5), [bar, 0.008, s * (foot + 0.008)], [0.6, 0, 0]) });
  return moved(out, { at: [at[0], at[1], 0], turn: [0, 0, -slope(p).down] }, "shafts");
}

/** The bow and the collar, tied to the shafts where a horse's shoulders are. */
function tackle(p: Pair): Drawn[] {
  const { up } = slope(p);
  const x = p.at[0] + (p.long - SHAFT.bow) * Math.cos(up);
  const y = p.at[1] + (p.long - SHAFT.bow) * Math.sin(up);
  // The collar leans back as the shoulders do, and the bow a little less.
  const mid: V2 = [x - 0.05, 1.25];
  const lean = 0.3;
  const out: Drawn[] = [...moved(shaftBow(), { at: [x, y, 0], turn: [0, 0, 0.06] }), ...moved(collar(), { at: [mid[0], mid[1], 0], turn: [0, 0, lean] })];
  const hold: V2 = [mid[0] + 0.032 * Math.cos(lean) + 0.14 * Math.sin(lean), mid[1] - 0.14 * Math.cos(lean) + 0.032 * Math.sin(lean)];
  for (const s of [1, -1]) {
    // A strap binds each shaft to the bow's foot, and another ties both to the collar's wood.
    for (const w of [1, -1]) out.push({ surface: "leather", geometry: bound([x, y, s * 0.42], [1, w, 0], [oval(0.031, 0.043).map(([a, b]): V2 => [a + s * 0.03, b]), slab(0.05, 0.088, 0.01).map(([a, b]): V2 => [a - s * 0.027, b])], 0.0095, 2) });
    for (const k of [-1, 1]) out.push({ surface: "leather", geometry: bent([[hold[0] + k * 0.02, hold[1] - 0.01, s * 0.29], [(hold[0] + x) / 2 + k * 0.02, (hold[1] + y) / 2 - 0.02, s * 0.36], [x + k * 0.018, y + 0.03, s * 0.405]], 0.011, 6, 6) });
  }
  return out.map((d) => ({ ...d, part: "tackle" }));
}

/** What a cart or a sledge does: it stands with its shafts down, or has a horse's harness between them raised, and then a load too. */
const pulled = (p: Pair, load: string) => {
  const { down, up } = slope(p);
  const raised: PartPose = { turn: [0, 0, down + up], about: [p.at[0], p.at[1], 0] };
  return {
    standing: { label: "Standing", parts: { tackle: { hidden: true }, load: { hidden: true } } },
    harnessed: { label: "Harnessed", parts: { shafts: raised, load: { hidden: true } } },
    loaded: { label: load, parts: { shafts: raised } },
  };
};

/** The shafts' body, a box or two along each, with the way between them open for the animal, and the collar where it hangs. */
function shaftBody(p: Pair, from: number): BodyBox[] {
  const { down, up } = slope(p);
  const end = p.at[0] + p.long * Math.cos(up);
  const out: BodyBox[] = [];
  for (const s of [1, -1]) {
    const z = s * SHAFT.apart;
    const tip = p.at[0] + p.long * Math.cos(down);
    const high = p.at[1] - (from - p.at[0]) * Math.tan(down) + 0.05;
    out.push({ at: [(from + tip) / 2, high / 2, z], size: [tip - from, high, 0.09], in: ["standing"] });
    for (const [a, b] of [[from, (from + end) / 2], [(from + end) / 2, end]] as const) {
      const [y0, y1] = [a, b].map((x) => p.at[1] + (x - p.at[0]) * Math.tan(up)) as [number, number];
      out.push({ at: [(a + b) / 2, (y0 + y1) / 2, z], size: [b - a, y1 - y0 + 0.08, 0.09], in: ["harnessed", "loaded"] });
    }
  }
  out.push({ at: [end - 0.17, 1.24, 0], size: [0.3, 0.94, 0.6], in: ["harnessed", "loaded"] });
  return out;
}

// The cart.

/** Its wheels, axles and bed: the back wheels larger, and the bed's sides leaning out between them. */
const CART = { axle: 0.72, front: 0.36, back: 0.44, track: 0.62, floor: 0.6, bed: 2.2, wide: 0.36, lean: 0.48, rail: 1.0 };
const CART_SHAFTS: Pair = { at: [CART.axle, CART.front], foot: 0.442, long: 2.34 };

/** A wheel standing across z, its middle at the origin: a tarred hub, spokes let into it, and bent felloes that hold two spokes each, in an iron tyre. */
function wheel(r: number, spokes: number, turn: number): Drawn[] {
  const out: Drawn[] = [];
  const middle = r - 0.05;
  const point = (a: number, k: number): V3 => [Math.cos(a) * k, Math.sin(a) * k, 0];
  const felloes = spokes / 2;
  for (let i = 0; i < felloes; i++) {
    const [a, b] = [(i / felloes) * TURN + 0.008, ((i + 1) / felloes) * TURN - 0.008];
    out.push({ surface: "wood", geometry: sweep([0, 0.25, 0.5, 0.75, 1].map((k) => point(a + (b - a) * k, middle)), slab(0.066, 0.076, 0.012), [0, 0, 1], { steps: 6, rough: 0.002 }) });
  }
  out.push({ surface: "ironWorn", geometry: sweep(Array.from({ length: 16 }, (_, i) => point((i / 16) * TURN, r - 0.007)), slab(0.058, 0.014, 0.003), [0, 0, 1], { steps: 40, closed: true }) });
  for (let i = 0; i < spokes; i++) {
    const a = ((i + 0.5) / spokes) * TURN;
    out.push({ surface: "wood", geometry: sweep([point(a, 0.05), point(a, r * 0.5), point(a, middle - 0.02)], (t) => oval(0.026 - 0.006 * t, 0.018 - 0.002 * t, 8), [0, 0, 1], { steps: 3, rough: 0.0015 }) });
  }
  const lie = (g: BufferGeometry) => put(g, [0, 0, 0], [Math.PI / 2, 0, 0]);
  out.push({ surface: "woodTarred", geometry: lie(turned([[0, -0.125], [0.05, -0.125], [0.056, -0.115], [0.06, -0.06], [0.08, -0.035], [0.082, 0.035], [0.06, 0.06], [0.054, 0.115], [0.048, 0.125], [0, 0.125]], 16)) });
  for (const z of [-0.105, 0.105]) out.push({ surface: "ironWorn", geometry: lie(turned([[0.05, z - 0.011], [0.0605, z - 0.011], [0.0605, z + 0.011], [0.05, z + 0.011]], 16)) });
  return out.map((d) => ({ ...d, geometry: put(d.geometry, [0, 0, 0], [0, 0, turn]) }));
}

/** A coarse sack, full and tied at its neck, standing with its foot at the origin. */
function sack(high: number, seed: number): Drawn[] {
  const n = 18;
  const rows: V3[] = [[0, 0.7, 0.7], [0.02, 0.93, 0.95], [0.12, 1.02, 1.04], [0.34, 1.04, 1.06], [0.58, 0.98, 0.98], [0.74, 0.82, 0.8], [0.82, 0.52, 0.5], [0.862, 0.27, 0.27], [0.885, 0.26, 0.26], [0.93, 0.42, 0.34], [1, 0.58, 0.4]];
  const rings = rows.map(([h, a, b]) =>
    Array.from({ length: n }, (_, i): V3 => {
      const t = (i / n) * TURN;
      const [c, s] = [Math.cos(t), Math.sin(t)];
      // Squarish low down, where the grain fills its corners, and gathered in folds at the neck.
      const square = 1 - 0.1 * Math.max(0, 1 - h * 1.6) * Math.cos(4 * t);
      const folds = h > 0.7 ? 1 + 0.11 * Math.cos(t * 6 + seed) * (h > 0.88 ? 1.6 : 1) : 1;
      const lumps = 1 + (smooth(c * 1.6 + seed, h * 4, s * 1.6 + seed) - 0.5) * 0.2;
      return [c * a * 0.2 * square * folds * lumps, h * high + (h > 0.95 ? 0.02 * Math.cos(t * 3 + seed) : 0), s * b * 0.165 * square * folds * lumps];
    }),
  );
  return [
    { surface: "linenCoarse", geometry: loft(rings, 1.4) },
    { surface: "rope", geometry: put(wound(0.05, 0.043, 0.009, 2.5), [0, high * 0.874, 0], [Math.PI / 2, 0, 0]) },
  ];
}

function cart(): Drawn[] {
  const { axle, front, back, track, floor, bed, wide, lean, rail } = CART;
  const out: Drawn[] = [];
  let k = 0;
  for (const [x, r, spokes] of [[-axle, back, 12], [axle, front, 10]] as const) {
    for (const s of [1, -1]) out.push(...moved(wheel(r, spokes, 0.2 + 1.1 * k++), { at: [x, r, s * track] }));
    // The axle, its round ends through the hubs with a pin in each, and the blocks that carry the bed.
    out.push({ surface: "wood", geometry: put(hewn(0.1, 0.11, 0.96, 0.01, 0.003), [x, r, 0]) });
    out.push({ surface: "woodTarred", geometry: rod([x, r, -track - 0.165], [x, r, track + 0.165], 0.034, 0.034, 10) });
    for (const s of [1, -1]) out.push({ surface: "ironWorn", geometry: put(hewn(0.016, 0.12, 0.012, 0.002, 0.001), [x, r, s * (track + 0.145)], [0, 0, 0.25 * s]) });
    const [low, high] = [r + 0.055, floor - 0.018];
    if (x < 0) out.push({ surface: "wood", geometry: put(hewn(0.12, high - low, 0.86, 0.01, 0.003), [x, (low + high) / 2, 0]) });
    // In front there are two, so that the axle turns under the bed.
    else for (const i of [0, 1]) out.push({ surface: "wood", geometry: put(hewn(0.12 - 0.012 * i, (high - low) / 2 - 0.004, 0.82 + 0.05 * i, 0.01, 0.003), [x, low + ((high - low) * (1 + 2 * i)) / 4, 0]) });
  }
  // The pole that joins the axles under the bed.
  out.push({ surface: "wood", geometry: sweep([[-axle - 0.22, back + 0.01, 0], [0, (front + back) / 2 + 0.03, 0.01], [axle + 0.12, front + 0.02, 0]], slab(0.08, 0.075, 0.018), [0, 0, 1], { steps: 8, rough: 0.004 }) });
  // The floor: boards of unlike width.
  let z = -wide + 0.004;
  [0.2, 0.15, 0.21, 0.15].forEach((w, i) => {
    out.push({ surface: "wood", geometry: put(hewn(bed - 0.02 * ((i * 3) % 4), 0.032, w - 0.007, 0.004, 0.003), [0.008 * (i % 3), floor + 0.001 * i, z + w / 2]) });
    z += w;
  });
  // Its sides: a board on edge, laths let into it and into the rail above, which rises towards the back.
  const tilt = Math.atan(lean);
  const across = (y: number, more = 0) => wide + (y - floor) * lean + more;
  const railY = (x: number) => rail + 0.045 * Math.max(0, -x) ** 1.5;
  for (const s of [1, -1]) {
    out.push({ surface: "wood", geometry: put(hewn(bed + 0.03, 0.17, 0.026, 0.005, 0.003), [0, floor + 0.078, s * across(floor + 0.078, 0.014)], [s * tilt, 0, 0]) });
    for (let i = 0; i < 9; i++) {
      const x = -1.02 + i * 0.255 + 0.012 * Math.sin(i * 4 + s);
      const [y0, y1] = [floor + 0.1, railY(x) + 0.006];
      out.push({ surface: "wood", geometry: sweep([[x, y0, s * across(y0, 0.014)], [x + 0.01 * Math.sin(i * 7), y1, s * across(y1, 0.014)]], slab(0.046, 0.02, 0.004), [1, 0, 0], { steps: 2, rough: 0.002 }) });
    }
    const line = [-1.27, -0.8, -0.2, 0.5, 1.2].map((x, i): V3 => [x, railY(x), s * (across(railY(x), 0.014) + 0.006 * Math.sin(i * 2.2 + s))]);
    out.push({ surface: "wood", geometry: sweep(line, (t) => oval(0.031 - 0.004 * t, 0.029 - 0.004 * t, 9), [0, 0, 1], { steps: 14, rough: 0.003, crease: 1.2 }) });
    // Stakes at the ends of the blocks keep the sides from falling outwards.
    for (const x of [-axle, axle]) {
      const [y0, y1] = [floor - 0.09, floor + 0.3];
      out.push({ surface: "wood", geometry: sweep([[x, y0, s * across(y0, 0.056)], [x, y1, s * across(y1, 0.05)]], slab(0.056, 0.042, 0.009), [1, 0, 0], { steps: 2, rough: 0.003 }) });
    }
  }
  // Its ends: a low board, and a bar from rail to rail.
  for (const x of [-1.07, 1.07]) {
    const [y0, y1] = [floor + 0.018, floor + 0.2];
    // Cut lying along y, for its grain, and turned to stand across the bed.
    const outline: V2[] = [[y0, -across(y0, -0.006)], [y1, -across(y1, -0.006)], [y1, across(y1, -0.006)], [y0, across(y0, -0.006)]];
    out.push({ surface: "wood", geometry: put(cut(outline, 0.026, [], 0.003).applyMatrix4(new Matrix4().makeBasis(new Vector3(0, 1, 0), new Vector3(0, 0, 1), new Vector3(1, 0, 0))), [x, 0, 0]) });
    const y = railY(x) + 0.03;
    out.push({ surface: "wood", geometry: rod([x, y, -across(y, 0.05)], [x, y + 0.004, across(y, 0.05)], 0.024, 0.021, 9, 0.003) });
  }
  // The iron that ties each shaft to the axle.
  for (const s of [1, -1]) out.push({ surface: "ironWorn", geometry: put(turned([[0.036, -0.02], [0.053, -0.02], [0.053, 0.02], [0.036, 0.02]], 14), [axle, front, s * CART_SHAFTS.foot], [Math.PI / 2, 0, 0]) });
  out.push(...shafts(CART_SHAFTS), ...tackle(CART_SHAFTS));
  // The load: sacks standing two by two, leaning on each other.
  const sacks: (readonly [number, number, number, number, number])[] = [[-0.82, 0.19, 0.74, 0.1, -0.08], [-0.84, -0.2, 0.7, -0.14, 0.1], [-0.42, 0.2, 0.7, 0.07, -0.06], [-0.4, -0.19, 0.76, 0.04, 0.05], [0.02, 0.18, 0.74, -0.06, -0.07], [0, -0.2, 0.69, 0.1, 0.09], [0.43, 0.2, 0.7, -0.1, -0.09], [0.42, -0.19, 0.74, -0.05, 0.04], [0.82, 0.01, 0.68, -0.13, 0]];
  sacks.forEach(([x, w, high, lx, lz], i) => out.push(...moved(sack(high, i * 2.3 + 1), { at: [x, floor + 0.014, w], turn: [-lz, i * 0.4, lx] }, "load")));
  return out;
}

// The sledge.

/** Its runners, `apart` from the middle, their posts, and the deck of poles on the beams across them. */
const SLEDGE = { apart: 0.36, back: -1.15, beam: 0.34, deck: 0.42, stake: 0.47 };
const SLEDGE_SHAFTS: Pair = { at: [0.98, 0.205], foot: 0.45, long: 2.13 };
const BEAMS = [-0.85, -0.28, 0.29, 0.78] as const;

/** A load of logs in the sledge: how far each lies from the middle, how thick it is, how long, and how far along. Each comes to rest on those before it. */
const LOGS: readonly (readonly [number, number, number, number])[] = [
  [-0.33, 0.1, 1.95, 0.02], [-0.115, 0.115, 2, -0.05], [0.11, 0.105, 1.9, 0.04], [0.325, 0.108, 2, -0.02],
  [-0.225, 0.1, 1.9, -0.03], [0, 0.11, 2, 0.05], [0.22, 0.095, 1.88, 0], [-0.375, 0.07, 1.8, 0.06], [0.375, 0.065, 1.85, -0.06],
  [-0.12, 0.1, 1.95, 0.03], [0.105, 0.105, 1.9, -0.05], [-0.29, 0.075, 1.8, -0.02], [0.275, 0.075, 1.85, 0.05],
  [-0.015, 0.09, 1.9, 0], [-0.17, 0.065, 1.75, 0.06], [0.155, 0.07, 1.8, -0.02],
];

/** Where the logs come to rest: from the middle, up, and how thick. */
function piled(floor: number): V3[] {
  const done: V3[] = [];
  for (const [z, r] of LOGS) {
    let y = floor + r;
    for (const [z2, y2, r2] of done) {
      const d = Math.abs(z - z2);
      if (d < r + r2) y = Math.max(y, y2 + Math.sqrt((r + r2) ** 2 - d * d) - 0.004);
    }
    done.push([z, y, r]);
  }
  return done;
}

function sledge(): Drawn[] {
  const { apart, back, beam, deck, stake } = SLEDGE;
  const out: Drawn[] = [];
  for (const s of [1, -1]) {
    // One squared trunk, its front end steamed and bent up and back over the deck.
    const line: V3[] = [[back, 0.056], [-0.5, 0.05], [0.2, 0.05], [0.62, 0.056], [0.92, 0.12], [1.13, 0.28], [1.2, 0.49], [1.13, 0.69], [1.0, 0.77]].map(([x, y]): V3 => [x!, y!, s * apart]);
    out.push({ surface: "wood", geometry: sweep(line, (t) => slab(0.086 - 0.012 * t, 0.1 - 0.03 * t, 0.013), [0, 0, 1], { steps: 40, rough: 0.003 }) });
    for (const x of BEAMS) out.push({ surface: "wood", geometry: put(hewn(0.09, beam - 0.09, 0.06, 0.01, 0.003), [x, (beam + 0.055) / 2, s * apart], [0, 0, 0.03 * s]) });
    // The pole along each side of the deck ends at the runner's horn, and is bound to it.
    const side: V3[] = [[back - 0.07, deck + 0.012, s * 0.43], [-0.3, deck + 0.02, s * 0.44], [0.5, deck + 0.022, s * 0.428], [1.27, deck + 0.075, s * (apart + 0.078)]];
    out.push({ surface: "wood", geometry: sweep(side, (t) => oval(0.037 - 0.006 * t, 0.034 - 0.005 * t, 9), [0, 0, 1], { steps: 16, rough: 0.005, crease: 1.2 }) });
    for (const w of [1, -1]) out.push({ surface: "rope", geometry: bound([1.2, deck + 0.068, s * (apart + 0.04)], [1, w, 0], [slab(0.078, 0.1).map(([a, b]): V2 => [a - s * 0.04, b]), oval(0.034, 0.046).map(([a, b]): V2 => [a + s * 0.036, b])], 0.0095, 2) });
    // And the shaft is bound to the runner where it rises.
    out.push({ surface: "rope", geometry: bound([0.98, 0.18, s * (apart + 0.045)], [-0.45, 1, 0], [slab(0.084, 0.09).map(([a, b]): V2 => [a - s * 0.045, b - 0.024]), oval(0.037, 0.038).map(([a, b]): V2 => [a + s * 0.045, b + 0.022])], 0.0105, 4) });
  }
  BEAMS.forEach((x, i) => {
    out.push({ surface: "wood", geometry: put(hewn(0.1, 0.085, 1.04 - 0.02 * (i % 2), 0.013, 0.004), [x, beam + 0.012, 0]) });
    // Stakes in the ends of two beams keep logs from rolling off.
    if (i === 0 || i === 2) for (const s of [1, -1]) out.push({ surface: "wood", geometry: sweep([[x, beam - 0.06, s * (stake + 0.012)], [x + 0.01 * s, beam + 0.3, s * (stake + 0.026)], [x, beam + 0.66, s * (stake + 0.05)]], (t) => oval(0.031 - 0.007 * t, 0.031 - 0.007 * t, 9), [1, 0, 0], { steps: 6, rough: 0.004, crease: 1.2 }) });
  });
  // The deck: poles laid along it, split so that they lie flat on the beams.
  [-0.31, -0.19, -0.065, 0.06, 0.18, 0.305].forEach((z, i) => {
    const w = 0.047 + 0.007 * Math.sin(i * 2.3);
    out.push({ surface: "wood", geometry: sweep([[back + 0.03 * (i % 3), deck - 0.012, z], [-0.1, deck - 0.01, z + 0.012 * Math.sin(i * 3)], [1.0 - 0.04 * (i % 2), deck - 0.012, z * 0.96]], [[-w, -0.016], [w, -0.016], [w * 0.86, 0.008], [w * 0.4, 0.024], [-w * 0.4, 0.024], [-w * 0.86, 0.008]], [0, 0, 1], { steps: 9, rough: 0.004 }) });
  });
  out.push(...shafts(SLEDGE_SHAFTS), ...tackle(SLEDGE_SHAFTS));
  // The load.
  const floor = deck + 0.012;
  const pile = piled(floor);
  pile.forEach(([z, y, r], i) => {
    const [, , long, x] = LOGS[i]!;
    const [a, b] = [x - 0.09 - long / 2, x - 0.09 + long / 2];
    const birch = i % 4 === 1;
    out.push({ surface: birch ? "birchTrunk" : i % 3 === 0 ? "barkGrey" : "bark", part: "load", geometry: rod([a, y, z], [b, y, z], r * 1.02, r * 0.93, 12, 0.009) });
    for (const [e, k] of [[a, -1], [b, 1]] as const) out.push({ surface: "woodPale", part: "load", geometry: rod([e - k * 0.01, y, z], [e + k * 0.006, y, z], r * (k < 0 ? 0.92 : 0.84), r * (k < 0 ? 0.92 : 0.84), 12) });
  });
  for (const x of [-0.6, 0.47]) for (const k of [0, 1]) {
    const edge = pile.flatMap(([z, y, r]) => Array.from({ length: 14 }, (_, i): V2 => [z + Math.cos((i / 14) * TURN) * (r + 0.013), y + Math.sin((i / 14) * TURN) * (r + 0.013)]));
    // Under the poles at the deck's sides, and over the top.
    const under: V2[] = [[-0.45, deck - 0.03], [0.45, deck - 0.03]];
    const line = round([...edge, ...under]).filter((p, i, all) => i === 0 || Math.hypot(p[0] - all[i - 1]![0], p[1] - all[i - 1]![1]) > 0.02);
    out.push({ surface: "rope", part: "load", geometry: bent(line.map(([z, y], i): V3 => [x + k * 0.035 + 0.008 * Math.sin(i * 1.3 + k), y, z]), 0.013, 6, 60, true) });
  }
  return out;
}

const ERM = "Eesti Rahva Muuseum";
const EPM = "Eesti Maaelumuuseumid";
const page = (n: number) => `https://www.muis.ee/museaalview/${n}`;
const NAMELESS = "maker not stated";

const horseAndCart = (took: string): Reference => ({ title: "Hobune ja puuvanker P.-Jaagupi, Änge v, Anema küla, ERM Fk 451:31", maker: "Ilmari Manninen", year: "1925", collection: ERM, url: page(648370), licence: "CC BY 4.0", took });
const oxHarnessed = (took: string): Reference => ({ title: "Härg veoloomana Kuressaare tänaval, Kärla khk, ERM Fk 607:156", maker: "Alfred Veitmann", year: "1931", collection: ERM, url: page(644813), licence: "CC BY-NC 4.0", took });
const bowWithBell = (took: string): Reference => ({ title: "Look, EPM TR 373:5 E 119:5", maker: NAMELESS, year: "undated", collection: EPM, url: page(1238380), licence: "none stated", took });
const collarWood = (took: string): Reference => ({ title: "Rangipuu, ERM 8180:1", maker: NAMELESS, year: "undated", collection: ERM, url: page(560382), licence: "public domain", took });
const HARNESSED = [
  oxHarnessed("How shaft, bow and collar hold together: the shaft's end outside the bow's foot, both bound to the collar's wood"),
  bowWithBell("The bow's curve, and its waisted feet"),
  collarWood("The bent woods of the collar"),
];

const things: MadeThing[] = [
  {
    id: "horse-cart",
    name: "Horse cart",
    category: "prop",
    settings: ["road", "yard", "village"],
    draw: cart,
    states: pulled(CART_SHAFTS, "Loaded with sacks"),
    body: [
      { at: [-0.05, 0.53, 0], size: [2.34, 1.06, 1.4] },
      { at: [-0.05, 1.18, 0], size: [2, 0.36, 0.8], in: ["loaded"] },
      ...shaftBody(CART_SHAFTS, 1.12),
    ],
    references: [
      { title: "Ühehobuse puuvanker, ERM EJ 607:36", maker: "Lilian Kalvo", year: "1965", collection: ERM, url: page(3835249), licence: "CC BY-NC 4.0", took: "The measures: the bed, both sizes of wheel, the shafts, and a rail that rises towards the back" },
      { title: "Vanker. Vehmri ots, ERM EJ 6:17", maker: "Juhan Vasar", year: "1923", collection: ERM, url: page(617498), licence: "CC BY-NC 4.0", took: "Setomaa: the axles, the blocks on them with leaning stakes, and the pole between them" },
      { title: "Võõpsu (Võõbsu k.), setu elumaja, 1912, ERM Fk 213:364", maker: "Johannes Pääsuke", year: "1912", collection: ERM, url: page(605146), licence: "CC BY 4.0", took: "Setomaa: the leaning sides of laths under a round rail, and the size beside people" },
      { title: "Puuvanker, EVM N 123:170", maker: "Gea Troska", year: "1965", collection: "Eesti Vabaõhumuuseum", url: page(2150956), licence: "CC BY 4.0", took: "The wheels: thick felloes, long hubs, a pin in the axle's end. The bar across each end" },
      horseAndCart("How the shafts rise from the front axle to the horse's shoulders"),
      ...HARNESSED,
    ],
    changed: "One bed made of what several carts show: a shallow box of boards with laths above it. Wheels, shafts and bow are a little thicker than life. The strap over the horse's back, its bridle and the reins are left out, because they follow the animal.",
    guessed: "The iron tyres, the sacks and how they stand, and how the shafts are held to the axle.",
  },
  {
    id: "work-sledge",
    name: "Work sledge",
    category: "prop",
    settings: ["forest", "road", "yard"],
    draw: sledge,
    states: pulled(SLEDGE_SHAFTS, "Loaded with logs"),
    body: [
      { at: [-0.03, 0.32, 0], size: [2.36, 0.64, 1.04] },
      { at: [-0.09, 0.8, 0], size: [2.06, 0.64, 1], in: ["loaded"] },
      ...shaftBody(SLEDGE_SHAFTS, 1.16),
    ],
    references: [
      { title: "Regi, mudel, ERM A 392:14", maker: "Jaan Tilgor", year: "1927–1933", collection: ERM, url: page(588006), licence: "public domain", took: "From Räpina, next to Setomaa: the posts, the beams, the deck of poles, and shafts tied to the runners with rope" },
      { title: "Regi, ERM A 346:5", maker: "Reedik Panner", year: "about 1887", collection: ERM, url: page(599951), licence: "public domain", took: "The runner: one piece, bent up and back in front. The width" },
      { title: "Joonistus ERM-i esemest. Regi, AM _ 13684/14 G 6529", maker: "Aarne Mõttus", year: "1925", collection: "Eesti Ajaloomuuseum", url: page(3155347), licence: "CC BY 4.0", took: "The poles along the sides, uneven as they grew" },
      { title: "Pullijaama maatõugu sugupull saani ees, EPM FP 29:18", maker: NAMELESS, year: "1930–1940", collection: EPM, url: page(1217898), licence: "public domain", took: "How the shafts run from the runners to the animal's shoulders" },
      ...HARNESSED,
    ],
    changed: "Longer and thicker than the sledges in the museum, for logs. The strap over the horse's back, its bridle and the reins are left out, because they follow the animal.",
    guessed: "The stakes that hold the logs, the load and how it is lashed.",
  },
  {
    id: "harness",
    name: "Harness",
    category: "prop",
    settings: ["yard", "house", "road"],
    carry: true,
    draw: harness,
    states: {
      lying: { label: "Lying", parts: { board: { hidden: true }, "reins-hung": { hidden: true } } },
      hung: {
        label: "Hung on two pegs",
        parts: { collar: poseTo(LIES.collar, HANGS.collar), bow: poseTo(LIES.bow, HANGS.bow), bridle: poseTo(LIES.bridle, HANGS.bridle), reins: { hidden: true } },
      },
    },
    body: [{ at: [0.08, 0.09, 0.25], size: [1, 0.18, 0.92] }],
    hands: { l: [0.1, 0.14, -0.17], r: [-0.1, 0.14, -0.17] },
    references: [
      bowWithBell("The bow's curve, its waisted feet and the ring under its crown"),
      { title: "Look, EPM TR 373:1 E 119:1", maker: NAMELESS, year: "undated", collection: EPM, url: page(1224748), licence: "none stated", took: "A plain farm bow: its thickness and its width between the feet" },
      collarWood("The collar's bent wood: straight above, curved in below"),
      oxHarnessed("The collar whole: a stuffed ring between two woods"),
      { title: "Valjad, EPM TR 389:14 E 120:14", maker: NAMELESS, year: "1930", collection: EPM, url: page(1214412), licence: "none stated", took: "The bridle: its straps, and a jointed bit between two rings" },
    ],
    changed: "No bell, paint or line on the bow. The straps are wider and thicker than life. Buckles are plain plates.",
    guessed: "How the pieces lie and hang together, the pegs, and the stuffing and size of the collar.",
  },
];

export default things;
