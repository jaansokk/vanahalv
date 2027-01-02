// How cloth hangs from a person: a skirt, a shirt worn outside the trousers, an apron, the skirts of
// a coat, a cloak. Elli's gown is hung point by point for each pose (../drape.ts), which is too dear
// for eight people at once on a phone. Here a coarse net of joints is hung instead, sixteen lines
// of them round, and the cloth's own points follow the net on the graphics card as skin follows
// bones. All that hangs from one person's belt follows one net, so an apron never sinks into the
// skirt under it.
//
// Each line of the net is laid from the belt down as a cord: it hangs straight down, and where a leg
// is in its way it is swung outwards until it lies on the outside of it. Between the legs the net
// lies over a line from one to the other, as cloth does, so a lap stays a lap. Where the cloth meets
// the ground, or the seat a person sits on, it lies on it, and over the feet of someone kneeling.
// Lying down, it lies along the legs. Its front can be gathered up in both hands by two points of the
// hem, as a man takes up the front of his shirt to carry something in it: it runs from the belt down
// into a hollow and up again to the hands. Nothing is remembered from one pose to the next: the same pose
// hangs the same. Pure three.js, so it can be tested without a renderer, and nothing is made as it
// runs: not even a list to take numbers apart from, `const [x, y] = [a, b]`, which in these loops came
// to hundreds of MB a second for eight people and Elli.

import { Matrix4, Vector3, type Bone } from "three";

/** A net's cut: where its joints are round the body at rest, in metres. */
export interface NetCut {
  /** How many lines of joints go round. The first is in front, and the next towards the left. */
  columns: number;
  /** How high each row is, the first at the belt. */
  rows: readonly number[];
  /** Where a joint is, by its row's height and its line's way round in radians. */
  at: (y: number, angle: number) => Vector3;
  /** The bone its first row is fixed to. */
  bone: string;
  /** Drawn straight by its own weight from the belt to a knee that pushes it out, instead of falling plumb first. So it hangs on someone who stands bent. */
  taut?: boolean;
  /** Soft enough to fall down beside the thighs of somebody who sits, off the lap, instead of standing out over it. */
  limp?: boolean;
  /** A wide heavy cloak, this thick in metres: when its wearer lies down it falls to the ground on both sides and flat over the legs. */
  heavy?: number;
}

/** A rod the cloth can't go through: from one joint to another, so thick at each end. */
export interface Rod {
  from: string;
  to: string;
  /** Its thickness at either end, as a radius. */
  thick: readonly [number, number];
}

export interface HangFrom {
  /** The person's bones as they are now, by name, in the person's own space. */
  bones: ReadonlyMap<string, Bone>;
  /** What takes a point from the pose the cloth was cut in to the bone the net is fixed to. */
  inverse: Matrix4;
  /** The left leg's rods and the right's, matching: thigh, shin, and the foot where the cloth reaches it. */
  legs: readonly [readonly Rod[], readonly Rod[]];
}

/** The front of what hangs, held up by two points of its hem. */
export interface Gathered {
  /** How far each hand has its point of the hem, from 0, where that hangs as it does by itself, to 1. */
  l: number;
  r: number;
  /** How far the hollow has gone out of it, from 0 to 1, as it is tipped out. */
  spilt: number;
  /** Where the middle of each hand is, in the person's own space. */
  palms: { l: Vector3; r: Vector3 };
}

/** How many lines from the front the hands have the hem at. The cloth on the next two beside them goes some of the way with it. */
const HELD_AT = 3;
const BESIDE = [0.4, 0.12];
/** The hollow's floor under and behind the line between the hands, and its front: how far down and how far ahead each is, in metres. */
const HOLLOW = { floor: [0.195, -0.035], front: [0.13, 0.085], hem: [0.055, 0.09] } as const;
/** How much closer to the legs the rest of it is drawn while the front is held up, and how much less of it goes along with a leg that swings out beside it. */
const DRAWN = { in: 0.1, less: 0.5 } as const;
/** How long a shirt is below the belt, in metres, and how much deeper a hollow is for each metre more. */
const [SHIRT, DEEPER] = [0.45, 1.3];
const AXES = [[0, "x"], [1, "y"], [2, "z"]] as const;

/** How far the cloth stays off a leg, in metres. */
const CLEAR = 0.012;
/** How many lines the cloth between two legs is held up by, besides the legs themselves. */
const BETWEEN = 2;
/** Of what cloth is left over where it meets the ground, how much spreads out on it. */
const SPREAD = 0.3;
/** How much further a heel stands from the ankle than a foot is thick. */
const HEEL = 0.045;
/** How high the net lies over the ground, so that the cloth under it doesn't sink in. */
const LIES = 0.03;
/** How many balls stand for a rod, and how far cloth can be swung up, in radians. */
const BALLS = 6;
const MOST = 1.8;

export interface Net {
  columns: number;
  rows: number;
  /** For each joint, row by row: what takes a point from the pose the cloth was cut in to the joint's own space, and the joint now. */
  inverses: Matrix4[];
  joints: Matrix4[];
  /** Hangs the net for the pose the bones are in. `seated` is how far there is a seat under the person, from 0 to 1, `seat` metres high, behind their place. `lifted` is how much of the cloth's length is gathered up, and `gathered` its front in the hands. */
  hang(from: HangFrom, seated: number, seat: number, lifted?: number, gathered?: Gathered | null): void;
}

const [round, fall, outward] = [new Vector3(), new Vector3(), new Vector3()];
const [origin, down, left, ahead, up, along] = Array.from({ length: 6 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
const fixed = new Matrix4();
const WORLD_DOWN = new Vector3(0, -1, 0);

export function netFor(cut: NetCut): Net {
  const { columns } = cut;
  const rows = cut.rows.length;
  const count = rows * columns;
  const rest = new Float32Array(count * 3);
  const now = new Float32Array(count * 3);
  const angles = Array.from({ length: columns }, (_, c) => (c / columns) * Math.PI * 2);
  cut.rows.forEach((y, r) => angles.forEach((a, c) => cut.at(y, a).toArray(rest, (r * columns + c) * 3)));
  const middle = new Vector3();
  for (let c = 0; c < columns; c++) middle.add(up.fromArray(rest, c * 3));
  middle.divideScalar(columns);

  // How long the cloth is from each joint to the one above, and how far out each hangs from the middle.
  const long = new Float32Array(count);
  const wide = new Float32Array(count);
  const drop = new Float32Array(rows);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [rest[i * 3]!, rest[i * 3 + 1]!, rest[i * 3 + 2]!];
    wide[i] = Math.hypot(x - middle.x, z - middle.z);
    drop[Math.floor(i / columns)] = middle.y - cut.rows[Math.floor(i / columns)]!;
    if (i >= columns) long[i] = Math.hypot(x - rest[(i - columns) * 3]!, y - rest[(i - columns) * 3 + 1]!, z - rest[(i - columns) * 3 + 2]!);
  }
  // How much cloth hangs below the joint above each.
  const below = long.slice();
  if (cut.taut) for (let i = count - 1 - columns; i >= columns; i--) below[i] = below[i]! + below[i + columns]!;
  // Each line's way round, from the middle at rest: an oval's points don't lie at even angles.
  const ways = angles.map((_, c) => {
    const i = (rows - 1) * columns + c;
    return [(rest[i * 3]! - middle.x) / wide[i]!, (rest[i * 3 + 2]! - middle.z) / wide[i]!] as const;
  });

  const inverses = Array.from({ length: count }, () => new Matrix4());
  const joints = Array.from({ length: count }, () => new Matrix4());
  frames(rest, inverses, columns, rows);
  const restFrames = inverses.map((m) => m.clone());
  for (const m of inverses) m.invert();

  /** The legs now, and the lines between them, as balls: where each is and how thick. */
  const balls = new Float32Array(256 * 4);
  let ballCount = 0;
  /** The first ball of the feet: after the thighs' and the shins'. */
  const FEET = 2 * (BETWEEN + 2) * BALLS;
  const swing = new Float32Array(columns);
  const evened = new Float32Array(columns);

  function setBalls(from: HangFrom): void {
    const [l, r] = from.legs;
    ballCount = 0;
    const place = (name: string, to: Vector3) => to.setFromMatrixPosition(from.bones.get(name)!.matrixWorld);
    for (let n = 0; n < l.length; n++) {
      const [a, b] = [l[n]!, r[n]!];
      for (let k = 0; k <= BETWEEN + 1; k++) {
        const u = k / (BETWEEN + 1);
        // The cloth sags a little between the legs.
        const sag = k === 0 || k === BETWEEN + 1 ? 1 : 0.75;
        place(a.from, round).lerp(place(b.from, along), u);
        place(a.to, fall).lerp(place(b.to, along), u);
        for (let m = 0; m < BALLS; m++) {
          const v = m / (BALLS - 1);
          const i = ballCount++ * 4;
          along.lerpVectors(round, fall, v).toArray(balls, i);
          balls[i + 3] = (a.thick[0] + (a.thick[1] - a.thick[0]) * v) * sag + CLEAR;
        }
      }
    }
  }

  let kept = 1;
  /** How far the front is taken up, from 0 to 1. */
  let drawn = 0;
  function hang(from: HangFrom, seated: number, seat: number, lifted = 0, gathered: Gathered | null = null): void {
    kept = 1 - lifted;
    fixed.multiplyMatrices(from.bones.get(cut.bone)!.matrixWorld, from.inverse);
    const e = fixed.elements;
    origin.copy(middle).applyMatrix4(fixed);
    up.set(e[4]!, e[5]!, e[6]!);
    // Upright, cloth falls straight down however the hips are tipped. Lying down it lies along the body.
    const lying = 1 - smooth(0.2, 0.6, Math.abs(up.y));
    down.copy(WORLD_DOWN).multiplyScalar(1 - lying).addScaledVector(up, -lying).normalize();
    ahead.set(e[8]!, e[9]!, e[10]!);
    ahead.addScaledVector(down, -ahead.dot(down)).normalize();
    left.crossVectors(ahead, down).normalize();
    setBalls(from);
    drawn = gathered ? smooth(0, 0.3, Math.max(gathered.l, gathered.r)) : 0;

    // The belt's row goes with the hips.
    for (let c = 0; c < columns; c++) along.fromArray(rest, c * 3).applyMatrix4(fixed).toArray(now, c * 3);

    for (let r = 1; r < rows; r++) {
      for (let c = 0; c < columns; c++) swing[c] = lay(r, c, -1, seated, seat, lying);
      // The cloth beside what is pushed out goes some of the way with it.
      for (let c = 0; c < columns; c++) {
        const a = swing[(c + 1) % columns]!;
        const b = swing[(c + columns - 1) % columns]!;
        const goes = 1 - DRAWN.less * drawn;
        evened[c] = Math.max(swing[c]!, (a + b) * 0.46 * goes, Math.max(a, b) * 0.75 * goes);
      }
      for (let c = 0; c < columns; c++) lay(r, c, evened[c]!, seated, seat, lying);
    }
    // Not while they still lean far back, as in getting up from a bed.
    if (cut.limp && seated > 0) fallBeside(from, seated * (1 - smooth(0.35, 0.65, e[9]!)), seat);
    if (gathered && Math.max(gathered.l, gathered.r) > 0) gather(gathered);
    frames(now, joints, columns, rows);
    for (let c = 0; c < columns; c++) joints[c]!.multiplyMatrices(fixed, restFrames[c]!);
  }

  /**
   * Lays the joint in row `r` of line `c` at the end of its cloth from the one above, swung outwards
   * from hanging by `angle`, or for less than nothing by as much as clears the legs. Gives the angle.
   */
  function lay(r: number, c: number, angle: number, seated: number, seat: number, lying: number): number {
    const i = r * columns + c;
    const above = (i - columns) * 3;
    const ax = now[above]!;
    const ay = now[above + 1]!;
    const az = now[above + 2]!;
    const s = ways[c]![0];
    const f = ways[c]![1];
    const wx = left.x * s + ahead.x * f;
    const wy = left.y * s + ahead.y * f;
    const wz = left.z * s + ahead.z * f;
    const length = long[i]! * kept;
    let by = angle;
    if (by < 0) {
      // Straight down from the belt as it is cut, and no further in than the cloth above it.
      const out = (ax - origin.x) * wx + (ay - origin.y) * wy + (az - origin.z) * wz;
      // Lying down, what stands up from the legs sinks onto them.
      const sinks = 1 - lying * (0.3 + (cut.heavy ? 0.6 : 0.2) * Math.max(0, wy));
      const lean = Math.asin(Math.min(0.9, Math.max(lying > 0.5 ? -0.5 : 0, ((wide[i]! * sinks * (1 - DRAWN.in * drawn) - out) * kept) / length)));
      by = lean;
      const most = r < 3 && rows > 4 ? MOST + 0.5 : MOST;
      const knees = rows > 4 ? -2.5 : -0.8;
      // For each ball the cloth can reach, the way it has to go to pass on the outside of it.
      for (let k = 0; k < ballCount; k++) {
        const n = k * 4;
        const bx = balls[n]! - ax;
        const by_ = balls[n + 1]! - ay;
        const bz = balls[n + 2]! - az;
        const thick = balls[n + 3]!;
        const o = bx * wx + by_ * wy + bz * wz;
        const d = bx * down.x + by_ * down.y + bz * down.z;
        const beside = bx * bx + by_ * by_ + bz * bz - o * o - d * d;
        const wideHere = thick * thick - beside * 0.8;
        // Knees drawn up lift the cloth over them, a skirt's more than a shirt's. Lower down, what is well above doesn't hold up cloth that already hangs below it.
        if (wideHere <= 0 || d < (r < 3 ? knees : -0.3) * thick) continue;
        const half = Math.sqrt(wideHere);
        const far = Math.sqrt(o * o + d * d);
        if (far - half > below[i]! * kept) continue;
        const way = Math.atan2(o, d);
        if (way < most) by = Math.max(by, Math.min(most, way + Math.asin(Math.min(1, half / far))));
      }
    }
    const o = Math.sin(by) * length;
    const d = Math.cos(by) * length;
    let x = ax + wx * o + down.x * d;
    let y = ay + wy * o + down.y * d;
    let z = az + wz * o + down.z * d;
    // On the ground, or on the seat behind the person's place: what is left of it spreads a little, and lies.
    const floor = LIES + (cut.heavy ?? 0) * lying + (seated > 0 ? seat * seated * smooth(0.06, -0.02, z) : 0);
    if (cut.heavy && lying > 0) y = Math.max(floor, y - lying * Math.max(0, 1 - Math.abs(wy) * 1.3) * Math.max(0, y - floor) * Math.min(1, r / 4));
    if (y < floor && lying > 0.5) {
      // Along the ground already.
      y = floor;
    } else if (y < floor) {
      const reached = ay > floor + 1e-3 && ay > y ? (ay - floor) / (ay - y) : 0;
      const left = length * (1 - reached) * (floor > LIES ? SPREAD * 0.4 : SPREAD);
      const flat = Math.hypot(wx, wz) || 1;
      x = ax + (x - ax) * reached + (wx / flat) * left;
      z = az + (z - az) * reached + (wz / flat) * left;
      y = floor + over(x, floor, z);
    }
    now[i * 3] = x;
    now[i * 3 + 1] = y;
    now[i * 3 + 2] = z;
    return by;
  }

  /** What stands out past the thighs of somebody who sits falls down beside them, as far as the seat. */
  function fallBeside({ bones, legs }: HangFrom, much: number, seat: number): void {
    legs.forEach((rods, n) => {
      const { from: hip, to: knee, thick } = rods[0]!;
      const s = n === 0 ? 1 : -1;
      round.setFromMatrixPosition(bones.get(hip)!.matrixWorld);
      fall.setFromMatrixPosition(bones.get(knee)!.matrixWorld).sub(round).setY(0);
      const long = Math.max(0.05, fall.length());
      fall.divideScalar(long);
      for (let i = columns; i < count; i++) {
        const x = now[i * 3]!;
        const y = now[i * 3 + 1]!;
        const z = now[i * 3 + 2]!;
        const u = Math.min(1, Math.max(0, ((x - round.x) * fall.x + (z - round.z) * fall.z) / long));
        const beside = s * ((x - round.x) * fall.z - (z - round.z) * fall.x) - (thick[0] + (thick[1] - thick[0]) * u + CLEAR);
        if (beside <= 0) continue;
        const out = Math.min(0.14, beside) * much;
        now[i * 3] = x - s * fall.z * out * 0.8;
        now[i * 3 + 1] = Math.max(Math.min(y, LIES + seat * smooth(0.06, -0.02, z)), y - out);
        now[i * 3 + 2] = z + s * fall.x * out * 0.8;
      }
    });
  }

  /** How far down the front each row is, as a share of its length from the belt to the hem. */
  const sofar = Array.from({ length: rows }, (_, r) => Array.from({ length: r }, (_, i) => long[(i + 1) * columns]!).reduce((a, b) => a + b, 0));
  const front = sofar[rows - 1]!;
  const corners = { l: new Vector3(), r: new Vector3() };
  const line = Array.from({ length: 5 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3];
  const [hem, between, before] = [new Vector3(), new Vector3(), new Vector3()];
  const joint = (r: number, c: number) => (r * columns + ((c + columns) % columns)) * 3;

  /** Moves a point of the front out of the legs, as over the knees of somebody who stoops. */
  function clear(p: Vector3): void {
    for (let k = 0; k < ballCount; k++) {
      const n = k * 4;
      const x = p.x - balls[n]!;
      const y = p.y - balls[n + 1]!;
      const z = p.z - balls[n + 2]!;
      const thick = balls[n + 3]! + CLEAR;
      const far = Math.hypot(x, y, z);
      if (far < thick) p.set(balls[n]! + (x / far) * thick, balls[n + 1]! + (y / far) * thick, balls[n + 2]! + (z / far) * thick);
    }
  }

  /** Takes up the front, which hangs already, by the two points of its hem that the hands have. */
  function gather({ l, r, spilt, palms }: Gathered): void {
    const much = smooth(0, 0.3, Math.max(l, r));
    const last = rows - 1;
    corners.l.fromArray(now, joint(last, HELD_AT)).lerp(palms.l, l);
    corners.r.fromArray(now, joint(last, -HELD_AT)).lerp(palms.r, r);
    // Out from between the hands, level, once both have it.
    between.copy(corners.l).sub(corners.r).setY(0);
    ahead.setY(0).normalize();
    if (between.lengthSq() > 0.01) ahead.lerp(between.set(-between.z, 0, between.x).normalize(), Math.min(l, r)).normalize();
    const deep = 1 + Math.max(0, front - SHIRT) * DEEPER;
    for (let c = -HELD_AT; c <= HELD_AT; c++) {
      const s = c / HELD_AT;
      const has = r + ((l - r) * (s + 1)) / 2;
      const middle = 1 - Math.abs(s) ** 2.6;
      between.lerpVectors(corners.r, corners.l, (s + 1) / 2);
      hem.fromArray(now, joint(last, c));
      // There is no hollow yet while the hands are as low as the hem hangs.
      const hollow = has * (1 - spilt) * middle * smooth(0.03, 0.2, between.y - hem.y);
      hem.lerp(between, has);
      hem.addScaledVector(ahead, HOLLOW.hem[1] * has * middle).setY(hem.y - HOLLOW.hem[0] * has * middle);
      // From the belt down before the body, over the floor of the hollow, and up its front to the hem.
      const [belt, falls, floor, rises, end] = line;
      belt.fromArray(now, joint(0, c));
      line.forEach((p, i) => void (i && p.lerpVectors(belt, hem, i / 4)));
      end.copy(hem);
      if (hollow > 0) {
        before.copy(between).addScaledVector(ahead, HOLLOW.floor[1]).setY(between.y - HOLLOW.floor[0] * deep);
        floor.lerp(before, hollow);
        before.set(belt.x + (before.x - belt.x) * 0.3, belt.y + (before.y - belt.y) * 0.68, belt.z + (before.z - belt.z) * 0.3);
        falls.lerp(before, hollow);
        before.copy(between).addScaledVector(ahead, HOLLOW.front[1]).setY(between.y - HOLLOW.front[0] * deep);
        rises.lerp(before, hollow);
      }
      for (let n = 1; n < rows; n++) {
        const t = (sofar[n]! / front) * 4;
        const i = Math.min(3, Math.floor(t));
        const u = t - i;
        // Smoothly through all five.
        const [p, q, v, w] = [line[Math.max(0, i - 1)]!, line[i]!, line[i + 1]!, line[Math.min(4, i + 2)]!];
        const at = joint(n, c);
        for (const [, axis] of AXES) {
          const [a0, a1, a2, a3] = [p[axis], q[axis], v[axis], w[axis]];
          before[axis] = 0.5 * (2 * a1 + (a2 - a0) * u + (2 * a0 - 5 * a1 + 4 * a2 - a3) * u * u + (3 * a1 - a0 - 3 * a2 + a3) * u ** 3);
        }
        for (const [k, axis] of AXES) {
          const by = (before[axis] - now[at + k]!) * much;
          now[at + k] = now[at + k]! + by;
          // What hangs beside the hands is drawn after them.
          if (Math.abs(c) === HELD_AT) BESIDE.forEach((share, j) => (now[joint(n, c + Math.sign(c) * (j + 1)) + k]! += by * share));
        }
      }
    }
    const all = HELD_AT + BESIDE.length;
    for (let c = -all; c <= all; c++) {
      // Where the hands have it, it stays in them.
      for (let n = 1; n < (Math.abs(c) === HELD_AT ? last : rows); n++) {
        before.fromArray(now, joint(n, c));
        clear(before);
        before.toArray(now, joint(n, c));
      }
    }
  }

  /** How far what lies on the ground at a place, a kneeling person's feet, lifts the cloth over it. */
  function over(x: number, floor: number, z: number): number {
    let lifted = 0;
    for (let k = FEET; k < ballCount; k++) {
      const n = k * 4;
      const bx = balls[n]! - x;
      const bz = balls[n + 2]! - z;
      const thick = balls[n + 3]! + HEEL;
      const wideHere = thick * thick - bx * bx - bz * bz;
      if (wideHere > 0 && balls[n + 1]! < floor + thick) lifted = Math.max(lifted, balls[n + 1]! + Math.sqrt(wideHere) - floor);
    }
    return lifted;
  }

  return { columns, rows, inverses, joints, hang };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Turns each joint the way the net lies there: down its line, round its row, and outwards. */
function frames(at: Float32Array, to: Matrix4[], columns: number, rows: number): void {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const i = r * columns + c;
      const next = r * columns + ((c + 1) % columns);
      const last = r * columns + ((c + columns - 1) % columns);
      const over = Math.max(0, r - 1) * columns + c;
      const under = Math.min(rows - 1, r + 1) * columns + c;
      round.set(at[next * 3]! - at[last * 3]!, at[next * 3 + 1]! - at[last * 3 + 1]!, at[next * 3 + 2]! - at[last * 3 + 2]!).normalize();
      fall.set(at[under * 3]! - at[over * 3]!, at[under * 3 + 1]! - at[over * 3 + 1]!, at[under * 3 + 2]! - at[over * 3 + 2]!);
      fall.addScaledVector(round, -fall.dot(round));
      if (fall.lengthSq() < 1e-10) fall.set(0, -1, 0).addScaledVector(round, round.y);
      fall.normalize();
      outward.crossVectors(fall, round);
      const e = to[i]!.elements;
      e[0] = round.x; e[1] = round.y; e[2] = round.z; e[3] = 0;
      e[4] = -fall.x; e[5] = -fall.y; e[6] = -fall.z; e[7] = 0;
      e[8] = outward.x; e[9] = outward.y; e[10] = outward.z; e[11] = 0;
      e[12] = at[i * 3]!; e[13] = at[i * 3 + 1]!; e[14] = at[i * 3 + 2]!; e[15] = 1;
    }
  }
}
