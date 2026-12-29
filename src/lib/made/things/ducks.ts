// A flock of wild ducks on the water. By day they paddle about among reeds in loose groups, at night they
// sleep there in huddles, and when they are called they press together into a raft that carries two
// children who stand on it. No two of them are ever in step: each has strokes, drift and turns of its own.

import { BufferAttribute, Euler, Quaternion, Vector3, type BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { Before, MadeThing, PiecePose, Swarm } from "../contract";
import { ease, rolls, stem, toned } from "../growing";
import { ball, merged, put, ring, type Drawn, type V2, type V3 } from "../kit";

const COUNT = 40;
/** How far the raft reaches along x and z. It swims towards -x. */
export const RAFT = Object.freeze({ x: 2.4, z: 2 });
/** The middle of the raft, to either side along x and z, where the children stand: nothing but backs there, and necks held low. */
const [STOOD_ON, FOOT] = [0.75, 0.08];
/** How high a duck's back is over the water. */
const BACK = 0.15;

/** Where a duck's neck leaves its body, from the middle of the duck at the water's surface. */
const NECK: V3 = [-0.17, 0.075, 0];

/** The body: a boat with a full breast and a flat stern that ends in a tail, `pointed` up. */
function hull(size: V3, tail: number, detail = 3): BufferGeometry {
  const g = ball(1, [1, 1, 1], 0, detail);
  const at = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const back = Math.max(0, x);
    const narrow = 1 - 0.62 * back ** 2.2;
    at.setXYZ(i, (x < 0 ? x * 0.86 : x * 1.14) * size[0], (y * (1 - 0.6 * back ** 2) + tail * back ** 3) * size[1] + 0.045, z * narrow * size[2]);
  }
  g.computeVertexNormals();
  return g;
}

/** The two folded wings, which meet over the back and cross at the tail. */
function wings(): BufferGeometry {
  const one = (s: 1 | -1) => put(hull([0.185, 0.075, 0.062], 0.7, 1), [0.055, 0.022, s * 0.062], [s * 0.28, s * -0.1, 0.04]);
  return merged([one(1), one(-1)]);
}

/** Neck and head, from where the neck leaves the body. */
const head = (seed: number): BufferGeometry =>
  merged([
    stem([[0.035, -0.035, 0], [0.006, 0.04, 0], [0, 0.1, 0], [-0.02, 0.15, 0]], (t) => 0.056 - 0.022 * Math.min(1, t * 1.6), { sides: 7, steps: 5, seed }),
    put(ball(0.045, [1.28, 0.95, 0.9], 0, 1), [-0.035, 0.168, 0]),
  ]);
/** The bill, flat and broad at its end. */
const bill = (): BufferGeometry => {
  const g = ball(1, [0.042, 0.011, 0.017], 0, 1);
  const at = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < at.count; i++) if (at.getX(i) < 0) at.setZ(i, at.getZ(i) * 1.25);
  g.computeVertexNormals();
  return put(g, [-0.112, 0.156, 0], [0, 0, 0.16]);
};
const speckled = (g: BufferGeometry, amount: number) => toned(g, (x, y, z) => 1 + amount * rolls(x * 38, y * 38, z * 38));

const kinds = (): Drawn[] => [
  // The duck: brown all over, her wings darker.
  { surface: "duckBrown", geometry: merged([speckled(hull([0.24, 0.105, 0.122], 0.75), 0.35), toned(speckled(wings(), 0.3), 0.68)]) },
  { surface: "duckBrown", geometry: speckled(head(3), 0.25) },
  { surface: "duckBillBrown", geometry: bill() },
  // The drake: grey sides, a brown breast, dark wings, and a green head over a white ring.
  { surface: "duckGrey", geometry: merged([hull([0.235, 0.103, 0.12], 0.75), put(toned(ring(0.043, 0.011, 5, 9), 1.35), [-0.158, 0.108, 0], [Math.PI / 2, 0.25, 0])]) },
  { surface: "duckDark", geometry: wings() },
  { surface: "duckBreast", geometry: put(ball(0.1, [0.92, 0.95, 1.12], 0, 1), [-0.125, 0.044, 0]) },
  { surface: "duckGreen", geometry: head(5) },
  { surface: "duckBill", geometry: bill() },
];
/** Which of the kinds belong to a duck and which to a drake, and which of them go with the neck. */
const KINDS = 8;
const [HENS, WITH_NECK] = [3, new Set([1, 2, 6, 7])];

// ---- Where they lie. All of it is worked out once, as the first of them is drawn.

/** Where a duck has its place, and the way it looks there: 0 is towards -x, and a quarter turn towards +z. */
interface Lie {
  x: number;
  z: number;
  yaw: number;
  /** Which of the groups it is with. */
  group: number;
  /** How much room it takes for itself, against the others: 1 by default. */
  room?: number;
  /** It keeps watch while the others sleep. */
  awake?: boolean;
}
/** Ducks that keep together: how many, round which spot, how far to either side of it along x and z, and the way most of them look. */
interface Group {
  many: number;
  at: V2;
  wide: V2;
  yaw: number;
  /** Which of them keeps watch at night, if any does. */
  awake?: number;
}

/** In the reeds by day: groups of unlike size, a pair, and some by themselves. */
const BY_DAY: readonly Group[] = [
  { many: 13, at: [-0.1, -1.4], wide: [0.65, 0.4], yaw: 1.2 },
  { many: 9, at: [-2, 0.55], wide: [0.3, 0.6], yaw: 2.1 },
  { many: 6, at: [-0.05, 0.95], wide: [0.35, 0.35], yaw: 0.6 },
  { many: 4, at: [-2.2, -1.65], wide: [0.2, 0.35], yaw: 1.7 },
  { many: 2, at: [-0.95, 1.75], wide: [0.25, 0.1], yaw: 2.6 },
  { many: 1, at: [0.5, -0.1], wide: [0, 0], yaw: 2.4 },
  { many: 1, at: [-0.95, 0.35], wide: [0, 0], yaw: 0.8 },
  { many: 1, at: [-2.4, -0.6], wide: [0, 0], yaw: 1.9 },
  { many: 1, at: [-1.4, -2.15], wide: [0, 0], yaw: 3.4 },
  { many: 1, at: [-2.2, 1.8], wide: [0, 0], yaw: 0.3 },
  { many: 1, at: [0.5, 1.8], wide: [0, 0], yaw: 1.4 },
];
/** At night: four huddles, two of them with a duck that keeps watch, two pairs, and some alone. */
const AT_NIGHT: readonly Group[] = [
  { many: 14, at: [-0.4, -1.35], wide: [0.65, 0.45], yaw: -1.2, awake: 1 },
  { many: 9, at: [-1.85, 0.8], wide: [0.4, 0.6], yaw: -2.1, awake: 3 },
  { many: 6, at: [0.25, 0.85], wide: [0.4, 0.3], yaw: -0.6 },
  { many: 4, at: [-2.3, -1.6], wide: [0.2, 0.4], yaw: -1.7 },
  { many: 2, at: [-0.75, 1.9], wide: [0.1, 0.15], yaw: -2.6 },
  { many: 2, at: [-1.0, 0.05], wide: [0.15, 0.1], yaw: -0.9 },
  { many: 1, at: [0.6, -0.15], wide: [0, 0], yaw: -1.6 },
  { many: 1, at: [-1.45, -2.3], wide: [0, 0], yaw: -0.2 },
  { many: 1, at: [0.7, 1.9], wide: [0, 0], yaw: -1.9 },
];
/** Those that don't fit in the raft: where they lie beside it as it waits, and where they swim behind it and beside it. */
const LEFT_OVER: readonly { waits: Lie; swims: Lie }[] = [
  { waits: { x: -0.22, z: 1.3, yaw: 0.35, group: 1 }, swims: { x: 0.35, z: 1.5, yaw: 0, group: 1 } },
  { waits: { x: 0.25, z: 1.46, yaw: -0.5, group: 1 }, swims: { x: 1.75, z: 0.62, yaw: 0, group: 1 } },
  { waits: { x: -0.1, z: 1.72, yaw: 0.95, group: 1 }, swims: { x: 1.3, z: 1.75, yaw: 0, group: 1 } },
  { waits: { x: 0.12, z: -1.32, yaw: -0.25, group: 2 }, swims: { x: 1.9, z: -0.35, yaw: 0, group: 2 } },
  { waits: { x: -0.24, z: -1.62, yaw: -0.8, group: 2 }, swims: { x: 0.75, z: -1.55, yaw: 0, group: 2 } },
  { waits: { x: 0.24, z: -1.78, yaw: 0.6, group: 2 }, swims: { x: 2.65, z: 0.15, yaw: 0, group: 2 } },
];
const IN_RAFT = COUNT - LEFT_OVER.length;

/** Pushes apart those that lie closer than `long` behind each other and `wide` side by side, `rounds` times over. With `pull` all press towards the middle as well. */
function settled(lies: Lie[], long: number, wide: number, rounds: number, pull: V2 = [0, 0]): Lie[] {
  for (let r = 0; r < rounds; r++)
    for (let i = 0; i < lies.length; i++) {
      const a = lies[i]!;
      // The further out, the harder.
      a.x -= pull[0] * a.x * (0.3 + a.x ** 2);
      a.z -= pull[1] * a.z * (0.3 + a.z ** 2);
      for (let k = 0; k < i; k++) {
        const b = lies[k]!;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const reach = (long * ((a.room ?? 1) + (b.room ?? 1))) / 2;
        if (dx * dx + dz * dz >= reach * reach) continue;
        const c = Math.cos((a.yaw + b.yaw) / 2);
        const s = Math.sin((a.yaw + b.yaw) / 2);
        const along = dx * c - dz * s;
        const across = ((dx * s + dz * c) * long) / wide;
        const near = Math.sqrt(along * along + across * across) / reach;
        if (near >= 1) continue;
        const off = (0.4 * (1 - near)) / Math.max(0.05, near);
        const px = (along * c + (across * wide * s) / long) * off;
        const pz = ((across * wide * c) / long - along * s) * off;
        a.x -= px;
        a.z -= pz;
        b.x += px;
        b.z += pz;
      }
    }
  return lies;
}
/** The ducks of these groups, strewn about and then pushed apart, each looking up to half of `strays` past the way its group does. */
function strewn(groups: readonly Group[], long: number, wide: number, strays: number, seed: number): Lie[] {
  const dice = mulberry32(seed);
  const lies = groups.flatMap(({ many, at, wide: [x, z], yaw, awake }, group) =>
    Array.from({ length: many }, (_, n): Lie => {
      const [a, r] = [dice() * Math.PI * 2, Math.sqrt(dice())];
      return { x: at[0] + Math.cos(a) * r * x, z: at[1] + Math.sin(a) * r * z, yaw: yaw + strays * (dice() - 0.5), group, room: 0.9 + 0.3 * dice(), awake: n === awake };
    }),
  );
  return settled(lies, long, wide, 60);
}
/** The raft: strewn about in it, and pressed together until nobody finds more room. */
function pressed(): Lie[] {
  const dice = mulberry32(70);
  const lies = Array.from({ length: IN_RAFT }, (): Lie => ({ x: RAFT.x * (dice() - 0.5), z: RAFT.z * (dice() - 0.5), yaw: 0.65 * (dice() - 0.5), group: 0, room: 0.85 + 0.3 * dice() }));
  return settled(lies, 0.46, 0.25, 260, [0.045, 0.02]);
}
/** Gives everyone the place that is on their way: `places` in the order of `from`, so that all together go as short a way as they can and few cross. */
function nearest(places: Lie[], from: readonly Lie[]): Lie[] {
  const way = (p: Lie, f: Lie) => (p.x - f.x) ** 2 + (p.z - f.z) ** 2;
  for (let better = true; better; ) {
    better = false;
    for (let i = 0; i < places.length; i++)
      for (let k = 0; k < i; k++) {
        const [a, b] = [places[i]!, places[k]!];
        if (way(a, from[i]!) + way(b, from[k]!) <= way(b, from[i]!) + way(a, from[k]!) + 1e-9) continue;
        [places[i], places[k]] = [b, a];
        better = true;
      }
  }
  return places;
}

type State = "in-reeds" | "asleep" | "closed" | "swims";
let kept: Record<State, readonly Lie[]> | null = null;
function lies(): Record<State, readonly Lie[]> {
  if (kept) return kept;
  const raft = pressed();
  // Hens and drakes in no order.
  const mixed = <T>(all: readonly T[]) => all.map((_, d) => all[(d * 17) % COUNT]!);
  const closed = mixed([...raft, ...LEFT_OVER.map((l) => l.waits)]);
  const swims = mixed([...raft, ...LEFT_OVER.map((l) => l.swims)]);
  kept = {
    closed,
    swims,
    "in-reeds": nearest(strewn(BY_DAY, 0.53, 0.35, 1.2, 16), closed),
    asleep: nearest(strewn(AT_NIGHT, 0.47, 0.27, 1.3, 5), closed),
  };
  return kept;
}

// ---- How they move.

const TURN = Math.PI * 2;
/** What sets duck `d` apart, from 0 to 1, a number for each thing. */
const OWN = Array.from({ length: COUNT }, (_, d) => {
  const dice = mulberry32(d * 131 + 5);
  return Array.from({ length: 10 }, dice);
});

/** One duck, now: where its middle is, and how its body and its neck are turned. Used again for each, so that nothing is made anew in a frame. */
const now = { x: 0, z: 0, yaw: 0, tip: 0, roll: 0, afloat: { up: 0, tip: 0, roll: 0 }, neck: { yaw: 0, tip: 0, down: 0 } };

/** How far duck `d` is in its strokes, one with either foot in each round. A mallard filmed as it swam fast made some 2.2 strokes a second, no two of them alike. */
const strokes = (own: readonly number[], t: number) => TURN * (own[0]! + (0.95 + 0.35 * own[1]!) * t) + 1.1 * Math.sin((0.5 + 0.4 * own[2]!) * t + own[3]! * TURN);
/** A slow wave of its own, from -1 to 1. */
const slow = (own: readonly number[], n: number, every: number, t: number) => Math.sin(TURN * (own[n]! + t / (every * (0.8 + 0.4 * own[(n + 3) % 10]!))));
/** Now and then, for a `share` of the time about: from 0 to 1 and back. */
const atTimes = (own: readonly number[], n: number, every: number, share: number, t: number) => ease(1 - 2 * share, 1 - share, slow(own, n, every, t));

/** Lying about by day. Those by themselves paddle round in loops. A group drifts about as one, and each in it swims up a little and falls back, or dabbles, or preens. */
function potters(d: number, lie: Lie, t: number): void {
  const [own, all] = [OWN[d]!, OWN[lie.group]!];
  const foot = strokes(own, t * 0.6);
  if (BY_DAY[lie.group]!.many <= 2) {
    // Loops that are nowhere round, a pair in the same one.
    const [r, about] = [0.17, lie.group % 2 ? 1 : -1];
    const a = (TURN * t) / (19 + 9 * all[2]!) + 0.5 * slow(all, 5, 21, t);
    const b = 2 * a + all[6]! * TURN;
    // Along the way it looks to begin with, and to its side.
    const [u, v] = [r * (Math.sin(a) + 0.3 * Math.sin(b)), -about * r * (Math.cos(a) + 0.3 * Math.cos(b))];
    now.x = lie.x - u * Math.cos(lie.yaw) + v * Math.sin(lie.yaw) + 0.04 * slow(own, 9, 13, t);
    now.z = lie.z + u * Math.sin(lie.yaw) + v * Math.cos(lie.yaw) + 0.04 * slow(own, 4, 11, t);
    now.yaw = lie.yaw + Math.atan2(about * (Math.sin(a) + 0.6 * Math.sin(b)), Math.cos(a) + 0.6 * Math.cos(b)) + 0.15 * slow(own, 7, 9, t);
  } else {
    const on = 0.06 * (slow(own, 5, 11, t) + 0.4 * slow(own, 6, 5, t));
    now.yaw = lie.yaw + 0.35 * slow(all, 7, 31, t) + 0.17 * slow(own, 7, 15, t) + 0.1 * slow(own, 8, 6, t);
    now.x = lie.x + 0.09 * slow(all, 1, 37, t) - on * Math.cos(now.yaw) + 0.03 * slow(own, 9, 19, t);
    now.z = lie.z + 0.09 * slow(all, 2, 29, t) + on * Math.sin(now.yaw) + 0.03 * slow(own, 4, 23, t);
  }
  now.yaw += 0.05 * Math.sin(foot);
  now.roll = 0.03 * Math.sin(foot);
  now.neck.yaw = 0.55 * Math.sin(2 * slow(own, 1, 9, t));
  now.neck.tip = 0.06 + 0.05 * Math.sin(2 * foot);
  if (own[7]! < 0.3) {
    // Its bill in the water before it, nibbling.
    const dips = atTimes(own, 2, 12, 0.3, t);
    now.neck.tip += dips * (1.75 + 0.1 * Math.sin(9 * t + d));
    now.neck.yaw *= 1 - 0.7 * dips;
    now.tip += 0.12 * dips;
  } else if (own[7]! > 0.82) {
    // Its bill in the feathers of its back.
    const preens = atTimes(own, 2, 15, 0.35, t);
    now.neck.yaw += preens * ((own[8]! < 0.5 ? 2.3 : -2.3) - now.neck.yaw + 0.16 * Math.sin(7 * t + d));
    now.neck.tip += preens * (0.75 + 0.08 * Math.sin(11 * t + d));
  }
}

/** Asleep: each huddle drifts as one, a hand's breadth in half a minute, and each in it a little by itself. */
function sleeps(d: number, lie: Lie, t: number): void {
  const [own, g] = [OWN[d]!, lie.group];
  now.x = lie.x + 0.04 * Math.sin(t / (4.6 + (g % 3)) + g * 2) + 0.012 * slow(own, 1, 11, t);
  now.z = lie.z + 0.04 * Math.sin(t / (5.9 - (g % 2)) + g * 4) + 0.012 * slow(own, 2, 14, t);
  now.yaw = lie.yaw + 0.05 * slow(own, 3, 19, t);
  if (lie.awake) {
    now.neck.yaw = 0.8 * Math.sin(2 * slow(own, 4, 12, t));
    now.neck.tip = 0.02;
    return;
  }
  // The head lies back on the wings, to one side.
  now.neck.yaw = Math.PI + (own[5]! < 0.5 ? 0.2 + 0.35 * own[6]! : -0.2 - 0.35 * own[6]!);
  now.neck.tip = 0.86 + 0.12 * own[7]!;
  now.neck.down = 0.02;
}

/** Whether the neck of a duck that lies there would be among the children's feet. */
const amongFeet = ({ x, z, yaw }: Lie) => Math.abs(x + NECK[0] * Math.cos(yaw)) < STOOD_ON + FOOT && Math.abs(z - NECK[0] * Math.sin(yaw)) < STOOD_ON + FOOT + 0.04;
/** The neck of a duck in the raft: up and looking about, or held low before it. */
function holdsNeck(lie: Lie, own: readonly number[], t: number): void {
  const looks = Math.sin(2 * slow(own, 4, 8, t));
  if (amongFeet(lie)) {
    now.neck.yaw = 0.6 * (own[5]! - 0.5) + 0.12 * looks;
    now.neck.tip = 1.08 + 0.14 * own[6]!;
  } else {
    now.neck.yaw = 0.5 * looks;
    now.neck.tip = 0.06;
  }
}

/** Pressed together against the bank: a paddle now and then to stay there, and a shove from a neighbour. */
function waits(d: number, lie: Lie, t: number): void {
  const own = OWN[d]!;
  const [foot, loose] = [strokes(own, t * 0.7), lie.group === 0 ? 1 : 2.4];
  const paddles = 0.35 + 0.65 * atTimes(own, 7, 7, 0.4, t);
  const shoved = atTimes(own, 8, 6, 0.22, t) * (own[9]! < 0.5 ? 1 : -1);
  now.x = lie.x + loose * (0.014 * slow(own, 1, 5, t) + 0.012 * slow(own, 2, 11, t)) - 0.012 * paddles * Math.sin(2 * foot);
  now.z = lie.z + loose * 0.015 * slow(own, 3, 8, t) + 0.028 * shoved;
  now.yaw = lie.yaw + loose * 0.06 * slow(own, 6, 9, t) + 0.1 * shoved + 0.07 * paddles * Math.sin(foot);
  now.roll = 0.03 * paddles * Math.sin(foot);
  holdsNeck(lie, own, t);
}

/** Crossing the lake: each surges and falls back with its own strokes, its body swings with them, and it drifts among the others. */
function swims(d: number, lie: Lie, t: number): void {
  const own = OWN[d]!;
  const foot = strokes(own, t);
  // It lies back at times and then catches up with stronger strokes, one foot always stronger than the other.
  const hard = 1 + 0.45 * slow(own, 7, 3.4, t);
  const [surge, swing] = [hard * (Math.sin(2 * foot) + 0.45 * Math.sin(foot + 0.6)), hard * Math.sin(foot)];
  if (lie.group === 0) {
    now.x = lie.x + 0.03 * slow(own, 1, 4.2, t) + 0.02 * slow(own, 2, 7, t) - 0.022 * surge;
    now.z = lie.z + 0.018 * slow(own, 3, 5.2, t) + 0.006 * swing;
    now.yaw = lie.yaw * 0.6 + 0.06 * slow(own, 6, 4.6, t) + 0.085 * swing;
  } else {
    // By itself it weaves, and looks the way that takes it.
    const [every, wide] = [5.5 + 3 * own[8]!, 0.12 + 0.1 * own[9]!];
    const a = TURN * (own[3]! + t / every);
    now.x = lie.x + 0.16 * slow(own, 1, 5, t) + 0.08 * slow(own, 2, 3.1, t) - 0.032 * surge;
    now.z = lie.z + wide * Math.sin(a);
    now.yaw = ((wide * TURN) / every) * Math.cos(a) + 0.1 * swing;
  }
  now.roll = 0.045 * swing;
  now.tip = -0.02 * Math.sin(2 * foot + 1);
  holdsNeck(lie, own, t);
  // The head goes straight on while the body swings, and nods forward with each stroke.
  now.neck.yaw -= 0.08 * swing;
  now.neck.tip += amongFeet(lie) ? 0 : 0.1 + 0.07 * hard * Math.sin(2 * foot + 1.2);
}

const [turn, neck] = [new Quaternion(), new Quaternion()];
const [angles, spot] = [new Euler(), new Vector3()];

/** How long they take to come into a state, in seconds. */
const TAKES: Readonly<Record<State, number>> = { "in-reeds": 5, asleep: 6, closed: 5.2, swims: 3 };
/** When duck `d` sets off for its place in a state, and when it is there, as shares of that: each in its own time, and a few late, those without a place in the raft among them. */
function setsOff(d: number, state: State): number {
  const own = OWN[d]!;
  const late = state === "closed" || state === "swims" ? lies()[state][d]!.group !== 0 : own[9]! > 0.88;
  // They swim all the way, and nobody waits for long.
  if (state !== "swims") return late ? 0.08 + 0.08 * own[8]! : 0.08 * own[8]!;
  return late ? 0.2 + 0.15 * own[8]! : 0.2 * own[8]!;
}
const arrives = (d: number, state: State) => setsOff(d, state) + (state !== "swims" ? 0.72 + 0.12 * OWN[d]![7]! : 0.5 + 0.15 * OWN[d]![7]!);

/** The small waves that come in from the open water lift duck `d`, one after the other, and higher among the reeds, where they have the lake before them. */
function lifted(d: number, state: State, t: number): void {
  const [wave, high] = [1.7 * t + 2.1 * now.x + 1.3 * now.z, state === "in-reeds" ? 0.007 : 0.004];
  now.afloat = { up: high * (Math.sin(wave) + 0.6 * slow(OWN[d]!, 0, 2.9, t)), tip: 2.5 * high * Math.cos(wave), roll: 2.5 * high * Math.sin(wave + 1) };
}
/** Puts duck `d` where it is in `state`, that many seconds after it began. */
function lying(d: number, state: State, t: number): void {
  moving(d, state, t);
  lifted(d, state, t);
}
function moving(d: number, state: State, t: number): void {
  const lie = lies()[state][d]!;
  now.tip = 0;
  now.roll = 0;
  now.neck.down = 0;
  if (state === "swims") return swims(d, lie, t);
  // It keeps still until it is there. If it looked about on the way, the shorter way round to where it looks could change, and it would jump.
  const there = Math.max(0, t - arrives(d, state) * TAKES[state]);
  if (state === "in-reeds") potters(d, lie, there);
  else if (state === "asleep") sleeps(d, lie, there);
  else waits(d, lie, there);
}

/** How far it has come, `x` of the time gone: it gathers speed, and slows down as it gets there. */
function swum(x: number): number {
  const [on, off] = [0.12, 0.42];
  const top = 1 / (1 - (on + off) / 2);
  return top * (x < on ? (x * x) / (2 * on) : x < 1 - off ? x - on / 2 : 1 - (on + off) / 2 - (1 - x) ** 2 / (2 * off));
}
/** How finely its curve is measured. */
const POINTS = 24;
/** The turn from one way to look to another, the shorter way round. */
const round = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * Puts duck `d` on its way from where it was to its place in `state`, with `u` of the state's seconds gone. It turns from
 * the way it lay towards its place, swims there in a curve with its bill before it, and turns into line as it comes up.
 * Only over a hand's breadth or two does it drift there sideways, as it is.
 */
function comesUp(d: number, state: State, u: number, was: Before): void {
  const own = OWN[d]!;
  const x = Math.min(1, Math.max(0, (u - setsOff(d, state)) / (arrives(d, state) - setsOff(d, state))));
  if (x === 1) return lying(d, state, u * TAKES[state]);
  // Asleep or pottering, it goes on with that until it sets off.
  lying(d, was.state as State, was.seconds + Math.min(u, setsOff(d, state)) * TAKES[state]);
  const [cos, sin] = [Math.cos(was.yaw), Math.sin(was.yaw)];
  const a = { x: now.x * cos + now.z * sin + was.at[0], z: now.z * cos - now.x * sin + was.at[2], yaw: now.yaw + was.yaw, tip: now.tip, roll: now.roll, afloat: now.afloat, neck: { ...now.neck } };
  if (x === 0) {
    Object.assign(now, { x: a.x, z: a.z, yaw: a.yaw });
    return;
  }
  lying(d, state, 0);
  const b = { x: now.x, z: now.z, yaw: now.yaw, tip: now.tip, roll: now.roll, neck: { ...now.neck } };
  const far = Math.hypot(b.x - a.x, b.z - a.z);
  // It gets on in strokes, quicker than when it has all day.
  const foot = strokes(own, 1.25 * u * TAKES[state]);
  // Where it lies across its way or against it, it first turns about on the spot, and at the end what is left into line.
  const way = Math.atan2(b.z - a.z, a.x - b.x);
  const within = (yaw: number, most: number) => way + Math.max(-most, Math.min(most, round(way, yaw)));
  const [out, home] = [within(a.yaw, 0.9), within(b.yaw, 1.1)];
  const [turns, lines] = [round(out, a.yaw), round(home, b.yaw)];
  const waits = 0.18 * Math.min(1, Math.abs(turns) / 1.1);
  const [on, off] = [Math.min(0.7, 0.3 * far), Math.min(0.5, 0.3 * far)];
  const curve = [
    [a.x, a.z],
    [a.x - on * Math.cos(out), a.z + on * Math.sin(out)],
    [b.x + off * Math.cos(home), b.z - off * Math.sin(home)],
    [b.x, b.z],
  ] as const;
  const along = (k: 0 | 1, q: number) => (1 - q) ** 3 * curve[0][k] + 3 * q * (1 - q) ** 2 * curve[1][k] + 3 * q * q * (1 - q) * curve[2][k] + q ** 3 * curve[3][k];
  // How long the curve is up to each of its points, so that it swims it at an even speed.
  const gone = [0];
  for (let n = 1; n <= POINTS; n++) gone.push(gone[n - 1]! + Math.hypot(along(0, n / POINTS) - along(0, (n - 1) / POINTS), along(1, n / POINTS) - along(1, (n - 1) / POINTS)));
  const covered = swum(Math.max(0, x - waits) / (1 - waits));
  const at = covered * gone[POINTS]!;
  const n = Math.max(1, Math.min(POINTS, gone.findIndex((g) => g >= at)));
  const s = covered >= 1 ? 1 : (n - 1 + (at - gone[n - 1]!) / Math.max(1e-6, gone[n]! - gone[n - 1]!)) / POINTS;
  now.x = along(0, s);
  now.z = along(1, s);
  // Its way from a little behind it to a little before it: just where it looks at either end.
  const near = Math.max(1e-3, Math.min(0.06, s, 1 - s));
  const [p, q] = [Math.max(0, s - near), Math.min(1, s + near)];
  const heads = Math.atan2(along(1, q) - along(1, p), along(0, p) - along(0, q)) + turns * (1 - ease(0, 0.22, x)) + lines * ease(0.84, 1, x);
  const drifts = a.yaw + round(a.yaw, b.yaw) * s;
  const swimming = ease(waits, waits + 0.25, x) * (1 - ease(0.8, 1, x)) * ease(0.25, 0.9, far);
  now.yaw = drifts + round(drifts, heads) * ease(0.25, 0.9, far) + 0.09 * swimming * Math.sin(foot);
  now.x -= 0.02 * swimming * Math.sin(2 * foot) * Math.cos(now.yaw);
  now.z += 0.02 * swimming * Math.sin(2 * foot) * Math.sin(now.yaw);
  now.roll = a.roll + (b.roll - a.roll) * s + 0.05 * swimming * Math.sin(foot);
  now.tip = a.tip + (b.tip - a.tip) * ease(0, 0.2, x);
  // Its head comes up first and nods with the strokes, and goes down or about again once it is there.
  const [up, down] = [ease(0, 0.25, x), ease(0.62, 1, x)];
  const over = (from: number, way: number, to: number) => from + (way - from) * up + (to - way) * down;
  now.neck.yaw = over(a.neck.yaw, -0.09 * Math.sin(foot), b.neck.yaw);
  now.neck.tip = over(a.neck.tip, 0.14 + 0.07 * Math.sin(2 * foot + 1.2), b.neck.tip);
  now.neck.down = over(a.neck.down, 0, b.neck.down);
  lifted(d, state, u * TAKES[state]);
  const k = ease(0, 0.5, u);
  for (const by of ["up", "tip", "roll"] as const) now.afloat[by] = a.afloat[by] + (now.afloat[by] - a.afloat[by]) * k;
}

/** The piece `i` of the duck that has been put somewhere. */
function pieceOf(i: number): PiecePose {
  const { x, z, yaw, tip, roll, afloat } = now;
  turn.setFromEuler(angles.set(roll + afloat.roll, yaw, tip + afloat.tip, "YXZ"));
  if (!WITH_NECK.has(i % KINDS)) return { at: [x, afloat.up, z], turn: [turn.x, turn.y, turn.z, turn.w] };
  // Where the neck leaves the body, turned with it.
  spot.set(NECK[0], NECK[1] - now.neck.down, NECK[2]).applyQuaternion(turn);
  turn.multiply(neck.setFromEuler(angles.set(0, now.neck.yaw, now.neck.tip, "YXZ")));
  return { at: [x + spot.x, afloat.up + spot.y, z + spot.z], turn: [turn.x, turn.y, turn.z, turn.w] };
}

const swarm: Swarm = {
  kinds,
  count: (COUNT / 2) * KINDS,
  shownIn: ["in-reeds", "asleep", "closed", "swims"],
  moving: { "in-reeds": Infinity, asleep: Infinity, closed: Infinity, swims: Infinity },
  at: (i, state, t) => {
    lying(duckOf(i), state as State, t);
    return pieceOf(i);
  },
  // On the lake they keep to the children, and only fall back or catch up.
  goes: (i, state, u, was) => {
    if (state === "swims" || !(was.state in TAKES)) return null;
    comesUp(duckOf(i), state as State, u, was);
    return pieceOf(i);
  },
  comes: (i, state, u) => {
    const d = duckOf(i);
    const k = ease(setsOff(d, state as State), arrives(d, state as State), u);
    // It gets on in strokes.
    const n = 4 + Math.floor(OWN[d]![1]! * 4);
    return k + (0.4 * Math.sin(TURN * n * k)) / (TURN * n);
  },
};
/** The duck that piece `i` is of: a hen and a drake by turns. */
const duckOf = (i: number) => Math.floor(i / KINDS) * 2 + (i % KINDS < HENS ? 0 : 1);

const flock: MadeThing = {
  id: "flock-of-ducks",
  name: "Flock of ducks, and a raft of them",
  category: "prop",
  settings: ["water"],
  draw: () => [],
  states: {
    "in-reeds": { label: "Lying about", seconds: TAKES["in-reeds"] },
    asleep: { label: "Asleep", seconds: TAKES.asleep },
    closed: { label: "Closed up into a raft", seconds: TAKES.closed },
    swims: { label: "Swimming as a raft", seconds: TAKES.swims },
  },
  swarm,
  // Only the raft is meant to be solid, and none of it over the ducks' backs: a level says so with its `solidIn`.
  body: [
    { at: [-0.95, BACK / 2 - 0.1, -0.15], size: [4, BACK + 0.2, 4.7], in: ["in-reeds", "asleep"] },
    { at: [0, BACK / 2 - 0.1, 0], size: [RAFT.x, BACK + 0.2, RAFT.z], in: ["closed", "swims"] },
  ],
  references: [
    {
      title: "20130602 Anas platyrhynchos male 7466",
      maker: "Jakub Hałun",
      year: "2013",
      collection: "Wikimedia Commons",
      url: "https://commons.wikimedia.org/wiki/File:20130602_Anas_platyrhynchos_male_7466.jpg",
      licence: "CC BY-SA 3.0",
      took: "The drake's colours, how deep it floats, and the folded wing over its flank.",
    },
    {
      title: "20230415 mallard canoe meadows PD19765",
      maker: "Paul Danese",
      year: "2023",
      collection: "Wikimedia Commons",
      url: "https://commons.wikimedia.org/wiki/File:20230415_mallard_canoe_meadows_PD19765.jpg",
      licence: "CC BY-SA 4.0",
      took: "The proportions of the floating body, the neck and the tail, from the side.",
    },
    {
      title: "Duck Swimming Fast",
      maker: "Explore With Gajendra",
      year: "2023",
      collection: "YouTube",
      url: "https://www.youtube.com/watch?v=K23ky95q7fI",
      licence: "none stated",
      took: "The rhythm of a female mallard's strokes: some 2.2 a second and no two alike, how her body surges with each, and how her head goes forward and back over it.",
    },
  ],
  changed: "Simplified to be told from above and by many at once. They surge further with each stroke than the duck filmed does, so that it is seen from far off. The drakes wear their spring colours, which they don't have at the end of summer.",
  guessed: "That ducks press together into a raft and carry children is of a tale and not of ducks. How they spread out, keep watch, dabble and preen.",
};

export default [flock];
