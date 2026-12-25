// Moving along what Elli hangs from: sideways along a ledge or a branch, facing it, one hand and then
// the other. Which way the player asks for, where a step takes her, round a ledge's corners in the
// isometric view, and where each hand is on the hold. Pure, so it can be tested. See ../level/README.md.
//
// Her right as she faces what she holds is the positive way along it, all the way round a block.

import type { View } from "../controls";
import { body, paced, sized, type Flat, type Vec3 } from "./body";
import { CLIMB_IN, END_MARGIN, HANG_GAP, handsOn, hangHeight, hangsFree, type Catch } from "./catch";
import { onScreen, type Intent } from "./intent";
import type { Branch, LedgeEdge, Terrain } from "./terrain";

/** How fast she moves along a hold, the grown Elli's, `paced` for Elli: about half her walk, whatever the pace or Shift. A trial value. */
export const SHUFFLE = 0.6;
/** How fast she comes down to hang full length where the ground under a low hold falls away. */
const LOWER = 1.5;
/** The slowest a slight push of the stick moves her, as a share, and how far it is pushed for all of it. */
const STICK = { creep: 0.35, full: 0.7 } as const;
/** The least of a hold there must be to move along for it to count as one, beyond its ends' margins. */
const WORTH = 0.1;

/** What the player asks for while she hangs: along the hold to her right or her left, up onto it, or down off it. */
export type Ask = "right" | "left" | "up" | "down";

/** Her right, as she faces `f`. */
export const rightOf = (f: Flat): Flat => ({ x: -f.z, z: f.x });

const dot = (a: { x: number; z: number }, b: { x: number; z: number }) => a.x * b.x + a.z * b.z;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Whether a hold runs across the lane of a side view, which she never leaves, so she can't move along it. */
const crosswise = (c: Catch, view: View) => view === "side" && Math.abs(rightOf(c.facing).x) < 0.5;

/** The sides of a caught block's top, seen from above, or null for one that has none. */
interface Rim {
  min: Flat;
  max: Flat;
}

function rimOf(t: Terrain, c: Catch): Rim | null {
  const edges = t.grips.filter((g): g is LedgeEdge => g.kind === "ledge" && g.shape === c.shape);
  if (edges.length === 0) return null;
  const xs = edges.flatMap((e) => [e.a.x, e.b.x]);
  const zs = edges.flatMap((e) => [e.a.z, e.b.z]);
  return { min: { x: Math.min(...xs), z: Math.min(...zs) }, max: { x: Math.max(...xs), z: Math.max(...zs) } };
}

const branchOf = (t: Terrain, c: Catch) => t.grips.find((g): g is Branch => g.kind === "branch" && g.shape === c.shape) ?? null;

/** Whether she can move along `c` at all in `view`: it doesn't run across a side view's lane, and it goes on past her hands. */
export function runsOn(t: Terrain, c: Catch, view: View): boolean {
  if (crosswise(c, view)) return false;
  if (c.kind === "branch") {
    const b = branchOf(t, c);
    return b !== null && Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z) - 2 * sized(END_MARGIN) > WORTH;
  }
  const rim = rimOf(t, c);
  if (!rim) return false;
  return view === "iso" || rim.max.x - rim.min.x - 2 * sized(END_MARGIN) > WORTH;
}

/**
 * What `intent` asks for as she hangs facing `facing`, or null. On screen an edge in the isometric
 * view runs slantwise, so a push along it as it is drawn is as much up or down as sideways. The
 * nearest of these is meant: straight left or right, or along the edge as it is drawn; straight up,
 * or in over the edge; straight down. A push straight away from the hold asks for nothing, so she
 * only drops when told to go down. Where she can't move along it (`along` false), only up and down count.
 */
export function askOf(intent: Intent, view: View, facing: Flat, along: boolean): Ask | null {
  const push = Math.hypot(intent.x, intent.y);
  if (push === 0) return null;
  if (!along) return intent.y > 0.5 ? "up" : intent.y < -0.5 ? "down" : null;
  const right = onScreen(rightOf(facing), view);
  const into = onScreen(facing, view);
  const side = right.x < 0 ? -1 : 1;
  const ways: [number, number, Ask | null][] = [
    [side, 0, "right"],
    [-side, 0, "left"],
    [right.x, right.y, "right"],
    [-right.x, -right.y, "left"],
    [0, 1, "up"],
    [0, -1, "down"],
    [into.x, into.y, "up"],
    [-into.x, -into.y, null],
  ];
  let best: Ask | null = null;
  let nearest = 0;
  for (const [x, y, ask] of ways) {
    const near = (x * intent.x + y * intent.y) / push;
    // A tie goes to the first, so a diagonal in the side view moves her along.
    if (near > nearest + 1e-6) [best, nearest] = [ask, near];
  }
  return best;
}

/** How fast `intent` moves her along a hold: her whole pace on the keys, and as far as the stick is pushed. */
export function shuffleSpeed(intent: Intent): number {
  const push = Math.min(1, Math.hypot(intent.x, intent.y));
  return push === 0 ? 0 : paced(SHUFFLE) * (intent.source === "keys" ? 1 : Math.max(STICK.creep, Math.min(1, push / STICK.full)));
}

const QUARTER = Math.PI / 2;
/** The way out of a block at `turn` quarter turns round it from the side that faces +z, exact at its sides. */
function outward(turn: number): Flat {
  const whole = Math.round(turn);
  if (Math.abs(turn - whole) < 1e-6) return [{ x: 0, z: 1 }, { x: 1, z: 0 }, { x: 0, z: -1 }, { x: -1, z: 0 }][((whole % 4) + 4) % 4]!;
  return { x: Math.sin(turn * QUARTER), z: Math.cos(turn * QUARTER) };
}

/** Where her hands are on a ledge's rim, and which way out of the block she hangs, in quarter turns: between two whole turns, at a corner. */
interface OnRim {
  turn: number;
  hands: Flat;
}

/** The end of the side `turn` she comes to going `way` along it. */
function cornerAt(rim: Rim, turn: number, way: 1 | -1): Flat {
  const n = outward(turn);
  const r = rightOf({ x: -n.x, z: -n.z });
  const to = { x: n.x + r.x * way, z: n.z + r.z * way };
  return { x: to.x > 0 ? rim.max.x : rim.min.x, z: to.z > 0 ? rim.max.z : rim.min.z };
}

/**
 * Goes `metres` along a ledge's rim from `from`, her right positive. Along a side her hands and her
 * body go together. At a corner her hands stay on it while her body swings round to the next side,
 * if `corners` go on, and otherwise she stops `end` metres short of it. `went` is how far her hands moved.
 */
function alongRim(rim: Rim, from: OnRim, metres: number, out: number, corners: boolean, end: number): OnRim & { went: number } {
  const way = metres < 0 ? -1 : 1;
  let left = Math.abs(metres);
  let { turn, hands } = from;
  let went = 0;
  // Along a side, round a corner and along the next: a step is never longer than that.
  for (let i = 0; i < 4 && left > 1e-9; i++) {
    const whole = Math.round(turn);
    if (Math.abs(turn - whole) < 1e-6) {
      const n = outward(whole);
      const r = rightOf({ x: -n.x, z: -n.z });
      const corner = cornerAt(rim, whole, way);
      const room = Math.max(0, dot({ x: corner.x - hands.x, z: corner.z - hands.z }, r) * way - (corners ? 0 : end));
      const step = Math.min(left, room);
      hands = { x: hands.x + r.x * way * step, z: hands.z + r.z * way * step };
      went += way * step;
      left -= step;
      if (left <= 1e-9 || !corners) break;
      hands = corner;
      turn = whole + way * 1e-5;
    } else {
      const next = way > 0 ? Math.ceil(turn) : Math.floor(turn);
      const step = Math.min(left / (out * QUARTER), Math.abs(next - turn));
      turn = Math.abs(next - turn) - step < 1e-6 ? next : turn + way * step;
      left -= step * out * QUARTER;
    }
  }
  return { turn, hands, went };
}

/** Where a hold has her on its rim. */
function onRim(c: Catch): OnRim {
  const turn = Math.atan2(-c.facing.x, -c.facing.z) / QUARTER;
  const { at } = handsOn(c);
  return { turn: Math.abs(turn - Math.round(turn)) < 1e-6 ? Math.round(turn) : turn, hands: { x: at.x, z: at.z } };
}

/** Where her feet hang with her middle at `at`: over the highest ground under any of her, so she comes down past a bank only once she is clear of it. */
function hangsAt(t: Terrain, at: Flat, grip: number): number {
  const r = body.radius;
  return Math.max(...[[0, 0], [-r, -r], [-r, r], [r, -r], [r, r]].map(([x, z]) => hangHeight(t, { x: at.x + x!, z: at.z + z! }, grip)));
}

/** A step along a hold: where it has her, and how far her hands went, her right positive, 0 where she stayed. */
export interface Shuffled {
  hold: Catch;
  went: number;
}

/**
 * Moves her `metres` along what she holds, her right positive, over `dt` seconds: to its end, or on
 * round a ledge's corners in the isometric view. She stays where she is where something solid, or
 * ground too high to hang over, is in her way. In a side view she keeps to her lane.
 */
export function shuffle(t: Terrain, c: Catch, metres: number, view: View, dt: number): Shuffled {
  const still = { hold: c, went: 0 };
  if (metres === 0 || !runsOn(t, c, view)) return still;
  const end = sized(END_MARGIN);
  /** `c` with her body at `hang`, at the height it hangs there, or null where something is in her way. */
  const placed = (n: Catch): Catch | null => {
    // Where the ground falls away under a low hold she comes down to hang her full length. Where it
    // rises, it is in her way.
    const y = hangsAt(t, n.hang, c.grip);
    if (y > c.hang.y + 0.05) return null;
    const at = { ...n, hang: { ...n.hang, y: Math.max(y, c.hang.y - paced(LOWER) * dt) } };
    return hangsFree(t, at) ? at : null;
  };
  let next: Catch;
  let went: number;
  if (c.kind === "branch") {
    const b = branchOf(t, c)!;
    const len = Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z);
    const u = { x: (b.b.x - b.a.x) / len, z: (b.b.z - b.a.z) / len };
    const way = dot(rightOf(c.facing), u) < 0 ? -1 : 1;
    const from = dot({ x: c.hang.x - b.a.x, z: c.hang.z - b.a.z }, u);
    const by = clamp(from + metres * way, end, len - end) - from;
    went = by * way;
    const to = { x: c.hang.x + u.x * by, z: c.hang.z + u.z * by };
    next = { ...c, hang: { ...to, y: c.hang.y }, top: { ...to, y: c.top.y } };
  } else {
    const rim = rimOf(t, c)!;
    const out = c.out ?? body.radius + HANG_GAP;
    const onto = body.radius + sized(CLIMB_IN);
    const at = (p: OnRim): Catch => {
      const n = outward(p.turn);
      return {
        ...c,
        hang: { x: p.hands.x + n.x * out, y: c.hang.y, z: p.hands.z + n.z * out },
        top: { x: p.hands.x - n.x * onto, y: c.top.y, z: p.hands.z - n.z * onto },
        facing: { x: -n.x, z: -n.z },
      };
    };
    const from = onRim(c);
    let corners = view === "iso";
    // She goes on round a corner only where there is room for her on its other side, as there isn't
    // where another block stands against it: there the hold ends, as short of the corner as any end.
    if (corners && Number.isInteger(from.turn)) {
      const way = metres < 0 ? -1 : 1;
      const corner = cornerAt(rim, from.turn, way);
      const near = Math.hypot(corner.x - from.hands.x, corner.z - from.hands.z) - Math.abs(metres) < end;
      if (near && !placed(at({ turn: from.turn + way, hands: corner }))) corners = false;
    }
    const to = alongRim(rim, from, metres, out, corners, end);
    went = to.went;
    next = at(to);
  }
  if (Math.hypot(next.hang.x - c.hang.x, next.hang.z - c.hang.z) < 1e-9) return still;
  const hold = placed(next);
  return hold ? { hold, went } : still;
}

/** The point on a hold `offset` metres to her right of the middle of her hands: round a ledge's corner in the isometric view, and no further than its end. */
export function pointAlong(t: Terrain, c: Catch, offset: number, view: View): Vec3 {
  const { at } = handsOn(c);
  if (c.kind === "branch") {
    const b = branchOf(t, c);
    const r = rightOf(c.facing);
    if (!b) return { x: at.x + r.x * offset, y: at.y, z: at.z + r.z * offset };
    const len = Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z);
    const u = { x: (b.b.x - b.a.x) / len, z: (b.b.z - b.a.z) / len };
    const from = dot({ x: at.x - b.a.x, z: at.z - b.a.z }, u);
    const by = clamp(from + offset * dot(r, u), 0, len) - from;
    return { x: at.x + u.x * by, y: at.y, z: at.z + u.z * by };
  }
  const rim = rimOf(t, c);
  if (!rim) return at;
  // Her hands turn a corner at once: no swing between the sides.
  const to = alongRim(rim, onRim(c), offset, 1e-6, view === "iso", 0);
  return { x: to.hands.x, y: at.y, z: to.hands.z };
}

/** How her hands take turns, as trial values: how far each goes at a time, and how high it comes off the hold, the grown Elli's, `sized`. */
export const HANDOVER = { stride: 0.36, up: 0.06 } as const;

const smooth = (u: number) => u * u * (3 - 2 * u);

/** Where one hand is: how far to her right of its place beside her shoulder, and how high off the hold. */
export interface HandAt {
  along: number;
  up: number;
}

/**
 * Where her hands are, once they have carried her `gone` metres along a hold, her right positive.
 * The one on the side she goes towards moves first, while the other stays planted and her body
 * passes under them; then the other catches up. Each stands still on the hold between its moves.
 * `moving`, from 0 to 1, is how much she is on the move: as she stops, a hand in the air comes down
 * where it is.
 */
export function handsAlong(gone: number, moving: number): { l: HandAt; r: HandAt } {
  const stride = sized(HANDOVER.stride);
  const turns = gone / stride;
  const u = turns - Math.floor(turns);
  const [first, second] = [Math.min(1, 2 * u), Math.max(0, 2 * u - 1)];
  const lift = (k: number) => Math.sin(Math.PI * k) * sized(HANDOVER.up) * clamp(moving, 0, 1);
  return {
    r: { along: (smooth(first) - u) * stride, up: lift(first) },
    l: { along: (smooth(second) - u) * stride, up: lift(second) },
  };
}
