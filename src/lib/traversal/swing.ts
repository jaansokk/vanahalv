// How Elli swings on what she has caught: from where she was and how fast she went as her hands
// closed on it, like a pendulum from her hands that dies down over a few swings, her legs a little
// behind the rest of her, and down from bent arms to her arms' length. Against a wall she doesn't
// swing: her feet meet it and her knees fold. Only how she is drawn: the rules hold her still where she
// hangs (./step.ts). Pure, so it can be tested. The measures come from film and from the size of her:
// see ../level/README.md.

import { paced, sized, type Flat, type Vec3 } from "./body";
import { rightOf } from "./shuffle";
import type { Catch } from "./catch";
import { clearAhead, type Terrain } from "./terrain";

/**
 * The swing, as trial values. Lengths are the grown Elli's, `sized` for Elli. A hanging body swings
 * as a pendulum about 0.83 m long for her, there and back in about 1.8 s, and quicker to the side,
 * where her two hands steady her, in about 1.4 s.
 */
export const SWING = Object.freeze({
  /** The length of the pendulum her body makes from her hands. */
  length: 1.2,
  /** The length of the pendulum that swings to the side as quickly as she does. */
  sideways: 0.72,
  /** The share of her speed that goes into the swing: towards what she faces, and to a side, where two hands on the hold steady her. */
  keeps: { ahead: 0.9, side: 0.5 },
  /** How fast it dies down, as a share of what would stop it without a swing back: about half of it is left after each swing there and back. */
  damping: 0.11,
  /** The same with a wall in front of her nearer than `near`, in radians of swing, which her feet are against: she is still in a moment. */
  wall: { near: 0.3, damping: 0.6 },
  /** The furthest she swings, in radians. */
  most: 0.95,
  /** How stiffly her legs follow her body, in swings a second, and how fast that dies down. */
  legs: { rate: 1.5, damping: 0.35, most: 0.7 },
  /** How her knees fold as her feet meet a wall: how far for how fast she comes, at most how far, in radians, and how fast they open again, in a second. */
  fold: { by: 0.42, most: 1.1, rate: 1.4 },
  /** How far from her middle her knees and feet reach, for what they would swing into. */
  body: 0.2,
  /** How her arms take her weight as they straighten: how fast they give and come back, a second, how fast that dies down, and at most how far. */
  arms: { rate: 1.6, damping: 0.5, give: 0.06 },
  /** How much of the fall her arms stop goes into a small swing, even from a jump straight up, in radians a second for each metre a second of the grown Elli's, `paced`. */
  jolt: 0.15,
});

const GRAVITY = 9.81;
/** The longest step it is worked out in, in seconds. */
const STEP = 1 / 120;

/** An angle and how fast it changes, in radians, and radians a second. */
interface Turn {
  at: number;
  going: number;
}

/** Where a swing stands. Angles are from hanging straight down, positive towards what she faces, and to her right. */
export interface Swing {
  ahead: Turn;
  side: Turn;
  /** Her legs', from straight down too. */
  legsAhead: Turn;
  legsSide: Turn;
  /** How far above her arms' length she still is, and how fast that changes, in metres. */
  drop: Turn;
  /** How far her knees are folded, her feet against a wall, in radians. */
  fold: Turn;
}

const rest = (): Turn => ({ at: 0, going: 0 });

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The swing a catch starts, with her feet at `feet` and moving at `velocity` as her hands closed on `c`. */
export function swingFrom(c: Catch, feet: Vec3, velocity: Vec3): Swing {
  const length = sized(SWING.length);
  const right = rightOf(c.facing);
  const off = { x: feet.x - c.hang.x, z: feet.z - c.hang.z };
  const part = (v: Flat, way: Flat) => v.x * way.x + v.z * way.z;
  const turn = (way: Flat, keeps: number): Turn => ({
    at: clamp(part(off, way) / length, -SWING.most, SWING.most),
    going: (part(velocity, way) * keeps) / length,
  });
  const ahead = turn(c.facing, SWING.keeps.ahead);
  const side = turn(right, SWING.keeps.side);
  return {
    ahead,
    side,
    // Her legs go on as they were: they hang straight for a moment, then swing after her.
    legsAhead: { at: ahead.at, going: 0 },
    legsSide: { at: side.at, going: 0 },
    drop: { at: feet.y - c.hang.y, going: velocity.y },
    fold: rest(),
  };
}

/** How far a swing may go each way before she meets something solid, as angles: towards what she faces and away, to her right and her left. */
export interface Room {
  ahead: number;
  behind: number;
  right: number;
  left: number;
}

/** What is solid around her as she hangs from `c`, as far as she could swing. */
export function swingRoom(t: Terrain, c: Catch): Room {
  const right = rightOf(c.facing);
  const own = c.kind === "branch" ? new Set([c.shape]) : undefined;
  const length = sized(SWING.length);
  const reach = length * Math.sin(SWING.most);
  const deep = sized(SWING.body);
  const to = (way: Flat) => {
    let least: number = SWING.most;
    // By her knees and by her hips.
    for (const up of [0.45, 0.95]) {
      const from = { x: c.hang.x, y: c.hang.y + sized(up), z: c.hang.z };
      const clear = clearAhead(t, from, { x: way.x, y: 0, z: way.z }, reach + deep, own);
      least = Math.min(least, Math.asin(clamp((clear - deep) / length, 0, Math.sin(SWING.most))));
    }
    return least;
  };
  const back = (f: Flat): Flat => ({ x: -f.x, z: -f.z });
  return { ahead: to(c.facing), behind: to(back(c.facing)), right: to(right), left: to(back(right)) };
}

/** One step of a spring that pulls `t` to `to`: `rate` its own swings in radians a second, `damping` a share of what stops it dead. */
function spring(t: Turn, to: number, rate: number, damping: number, dt: number): Turn {
  const going = t.going + (-(rate ** 2) * (t.at - to) - 2 * damping * rate * t.going) * dt;
  return { at: t.at + going * dt, going };
}

/** Keeps `t` between `lo` and `hi`: at either it stops, with no swing back from it. */
function within(t: Turn, lo: number, hi: number): Turn {
  if (t.at > hi) return { at: hi, going: Math.min(0, t.going) };
  if (t.at < lo) return { at: lo, going: Math.max(0, t.going) };
  return t;
}

/**
 * The swing `dt` seconds on, in `room`. `shove` is how much faster her hands go to her right along the
 * hold than they did, in metres a second: her body hangs back as she sets off, and swings on as she stops.
 */
export function stepSwing(s: Swing, room: Room, dt: number, shove = 0): Swing {
  let { ahead, side, legsAhead, legsSide, drop, fold } = s;
  if (shove !== 0) side = { at: side.at, going: side.going - (shove * SWING.keeps.side) / sized(SWING.length) };
  const rate = Math.sqrt(GRAVITY / sized(SWING.length));
  const across = Math.sqrt(GRAVITY / sized(SWING.sideways));
  const knees = 2 * Math.PI * SWING.fold.rate;
  const damping = room.ahead < SWING.wall.near ? SWING.wall.damping : SWING.damping;
  const legs = 2 * Math.PI * SWING.legs.rate;
  const arms = 2 * Math.PI * SWING.arms.rate;
  const give = sized(SWING.arms.give);
  const follow = (l: Turn, b: Turn, lo: number, hi: number): Turn => {
    const n = spring({ at: l.at, going: l.going }, b.at, legs, SWING.legs.damping, h);
    // No further from her body than her hips and knees bend, nor into a wall.
    const at = clamp(n.at, Math.max(lo, b.at - SWING.legs.most), Math.min(hi, b.at + SWING.legs.most));
    return at === n.at ? n : { at, going: b.going };
  };
  const steps = Math.max(1, Math.ceil(dt / STEP));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const on = spring(ahead, 0, rate, damping, h);
    ahead = within(on, -room.behind, room.ahead);
    // Her feet meet what stops her, and her knees take up what is left of the swing: a push that has
    // them folded by `fold.by` of it at the most, and lets them open again.
    if (on.at > room.ahead && on.going > 0) fold = { at: fold.at, going: fold.going + on.going * SWING.fold.by * knees * Math.E };
    fold = spring(fold, 0, knees, 1, h);
    if (fold.at > SWING.fold.most) fold = { at: SWING.fold.most, going: Math.min(0, fold.going) };
    side = within(spring(side, 0, across, damping, h), -room.left, room.right);
    legsAhead = follow(legsAhead, ahead, -room.behind, room.ahead);
    legsSide = follow(legsSide, side, -room.left, room.right);
    // Above her arms' length she falls. At it her arms and shoulders take her weight, and give a little.
    if (drop.at > 0) {
      const going = drop.going - GRAVITY * h;
      drop = { at: drop.at + going * h, going };
      if (drop.at <= 0 && going < 0) {
        const jolt = (-going / paced(1)) * SWING.jolt;
        ahead = { at: ahead.at, going: ahead.going + jolt };
        legsAhead = { at: legsAhead.at, going: legsAhead.going + 2 * jolt };
      }
    } else drop = spring(drop, 0, arms, SWING.arms.damping, h);
    // Lower than they give, as where she caught it at the end of her reach, they only draw her up.
    if (drop.at < -give) drop = { at: drop.at, going: Math.max(0, drop.going) };
  }
  return { ahead, side, legsAhead, legsSide, drop, fold };
}

/** Whether a swing has died down, to where it doesn't show. */
export function settled(s: Swing): boolean {
  return [s.ahead, s.side, s.legsAhead, s.legsSide, s.drop, s.fold].every((t) => Math.abs(t.at) < 0.01 && Math.abs(t.going) < 0.03);
}
