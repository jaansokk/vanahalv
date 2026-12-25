// How Elli swings on what she has caught: from where she was and how fast she went as her hands
// closed on it, like a pendulum from her hands that settles in a few swings, her legs a little
// behind the rest of her, and down from bent arms to her arms' length. Only how she is drawn: the
// rules hold her still where she hangs (./step.ts). Pure, so it can be tested. See ../level/README.md.

import { sized, type Flat, type Vec3 } from "./body";
import { rightOf } from "./shuffle";
import type { Catch } from "./catch";
import { clearAhead, type Terrain } from "./terrain";

/**
 * The swing, as trial values. Lengths are the grown Elli's, `sized` for Elli. A hanging body swings
 * as a pendulum about 0.8 m long for her, a swing there and back in about 1.8 s.
 */
export const SWING = Object.freeze({
  /** The length of the pendulum her body makes from her hands. */
  length: 1.15,
  /** The share of her speed that goes into the swing: towards what she faces, and to a side, where two hands on the hold steady her. */
  keeps: { ahead: 0.6, side: 0.35 },
  /** How fast it dies down, as a share of what would stop it without a swing back. */
  damping: 0.22,
  /** The furthest she swings, in radians. */
  most: 0.75,
  /** How stiffly her legs follow her body, in swings a second, and how fast that dies down. */
  legs: { rate: 1.5, damping: 0.35, most: 0.6 },
  /** What is left of a swing that brings her against a wall, turned back. */
  bounce: 0.25,
  /** How far from her middle her knees and feet reach, for what they would swing into. */
  body: 0.2,
  /** How her arms take her weight as they straighten: how fast they give and come back, a second, how fast that dies down, and at most how far. */
  arms: { rate: 2.6, damping: 0.45, give: 0.06 },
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
}

const rest = (): Turn => ({ at: 0, going: 0 });

export const STILL_SWING: Readonly<Swing> = Object.freeze({ ahead: rest(), side: rest(), legsAhead: rest(), legsSide: rest(), drop: rest() });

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

/** Keeps `t` between `lo` and `hi`: at either it turns back with what is left of its speed. */
function within(t: Turn, lo: number, hi: number): Turn {
  if (t.at > hi) return { at: hi, going: t.going > 0 ? -t.going * SWING.bounce : t.going };
  if (t.at < lo) return { at: lo, going: t.going < 0 ? -t.going * SWING.bounce : t.going };
  return t;
}

/** The swing `dt` seconds on, in `room`. */
export function stepSwing(s: Swing, room: Room, dt: number): Swing {
  let { ahead, side, legsAhead, legsSide, drop } = s;
  const rate = Math.sqrt(GRAVITY / sized(SWING.length));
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
    ahead = within(spring(ahead, 0, rate, SWING.damping, h), -room.behind, room.ahead);
    side = within(spring(side, 0, rate, SWING.damping, h), -room.left, room.right);
    legsAhead = follow(legsAhead, ahead, -room.behind, room.ahead);
    legsSide = follow(legsSide, side, -room.left, room.right);
    // Above her arms' length she falls. At it her arms and shoulders take her weight, and give a little.
    if (drop.at > 0) {
      const going = drop.going - GRAVITY * h;
      drop = { at: drop.at + going * h, going };
    } else drop = spring(drop, 0, arms, SWING.arms.damping, h);
    if (drop.at < -give) drop = { at: -give, going: Math.max(0, drop.going) };
  }
  return { ahead, side, legsAhead, legsSide, drop };
}

/** Whether a swing has died down, to where it doesn't show. */
export function settled(s: Swing): boolean {
  return [s.ahead, s.side, s.legsAhead, s.legsSide, s.drop].every((t) => Math.abs(t.at) < 0.01 && Math.abs(t.going) < 0.03);
}
