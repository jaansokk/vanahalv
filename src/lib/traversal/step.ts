// How Elli moves through a level's terrain, one frame at a time: walking and running, jumping with a
// little forgiveness either side of the ground, wading into swimming, diving in the side view,
// catching a ledge or a branch, hanging, moving along it, pulling up, dropping, sliding down a
// slippery slope, which she can jump out of, and stepping short on level ice, or gliding over it.
// With her hands full she wades but doesn't swim. Pure: it reads what the physics senses and the
// player asks, and returns how to drive the body. The physics keeps her out of solid geometry. See
// ../level/README.md.
//
// The lengths and speeds here are the grown Elli's. Where a rule runs, a length of her body is
// `sized` and a speed of hers `paced` for Elli (./body.ts): a child, she wades, swims and dives in
// shallower water, and jumps as high for her height. Times, angles and shares stay, and so
// does the speed of a slide, which the slope gives her and not her legs.

import type { View } from "../controls";
import type { Restriction } from "../level/contract";
import { body, paced, sized, type Flat, type Vec3 } from "./body";
import { climbable, climbsOut, findCatch, type Catch, type SafeSpot } from "./catch";
import { ICE, iceAt, stepGlide, type Glide } from "./ice";
import { STILL, groundIntent, holds, stepGait, type Gait, type Intent, type Pace } from "./intent";
import { askOf, runsOn, shuffle, shuffleSpeed } from "./shuffle";
import { stepSwing, swingFrom, swingRoom, type Swing } from "./swing";
import { groundBelow, slopeAt, topAt, waterAt, type SlopeFace, type Terrain } from "./terrain";

/** A jump's take-off speed, as in the regular game, and the smaller ones from water. */
export const JUMP = 5.6;
export const WADE_JUMP = 4.4;
export const SWIM_HOP = 3.6;
/** Seconds after leaving the ground that a jump still takes off, and before landing that it waits. */
export const COYOTE = 0.12;
export const JUMP_WAIT = 0.12;

/** How far below the surface her feet must be to wade. */
export const WADE_FROM = 0.25;
/** How deep the water must be to swim, and how shallow before she stands again. */
export const SWIM_FROM = 1.2;
export const SWIM_UNTIL = 1.05;
/** How deep the water is that she goes no further into with a basket on her arm, which hangs just clear of it there: a trial value. */
export const BASKET_FROM = 0.7;
/** How deep the water must be to dive. */
export const DIVE_FROM = 2.0;
/** How far below the surface her feet float while she swims. */
export const FLOAT = 1.1;
/** Wading's share of her speed on land. */
export const WADE_SHARE = 0.6;
export const SWIM_SPEED = 1.2;
export const DIVE_SPEED = 1.1;
/** How fast she rises underwater with no input. */
export const BUOYANCY = 0.6;
/** A dive takes the stick or keys held down, within this angle of straight down, for this long. */
export const DIVE_CONE = 30;
export const DIVE_HOLD = 0.3;
const DIVE_PUSH = 0.6;
/**
 * How near the deep, beyond where it holds her back with her hands full, the controls say why
 * (`Drive.tooDeep`): a trial value, the grown Elli's, `sized` for Elli.
 */
export const DEEP_NEAR = 0.3;

/** Seconds a catch settles before a pull-up or a drop, and a pull-up takes. */
export const HANG_SETTLE = 0.2;
export const CLIMB_TIME = 0.7;
/**
 * Seconds that up or down alone must be held on the keys, in the isometric view, before it counts
 * there: two keys pressed together for a slant along an edge never land in the same frame. Let go
 * sooner, it counts at once.
 */
export const SURE = 0.06;
/**
 * Seconds that up or down must be held where the player turned to it from another direction, as a
 * thumb rolled from the side to straight down, rather than pressing it afresh. A key of a slant let
 * go a moment after the other, and a stick passing through on its way across, are no longer than that.
 */
export const TURNED = 0.25;

/** A slide's speed down the slope as it starts and at most, and how far she can steer across it. */
export const SLIDE_START = 1.5;
export const SLIDE_MAX = 5.5;
export const SLIDE_STEER = 0.9;
/** Seconds over which the speed of a slide fades once she leaves the slope. */
export const CARRY_FADE = 0.35;
/** Seconds she takes to settle onto a walkable slope she comes down near. */
export const SLOPE_SETTLE = 0.1;
/** How far above a walkable slope she may ride while she walks on it. */
export const SLOPE_RIDE = 0.05;

/** Hanging from `hold`, `time` seconds since she caught it. */
export interface Hanging {
  kind: "hang";
  hold: Catch;
  time: number;
  /** How far her hands have carried her along it, her right positive, for which hand moves (./shuffle.ts `handsAlong`). */
  gone: number;
  /** How fast she moves along it now, her right positive, 0 where she stays. */
  pace: number;
  /** How much her hands are on the move along it and which way, eased from -1 to 1, her right positive, for her hands and her weight as she starts and stops. */
  stir: number;
  /**
   * The way along it she was last asked to go, and the direction that asked, which carries on round a
   * corner, where the same direction on screen would turn her back, until it is let go or changed.
   * `facing` is the way she faced as it last meant that way.
   */
  going: { way: 1 | -1; x: number; y: number; source: Intent["source"]; facing: Flat } | null;
  /** Up or down, where that is asked for now. Undefined before the first frame, whose push was held through the catch and is no press. */
  want?: "up" | "down" | null;
  /** A press up or down that waits to be sure, `SURE`, or `TURNED` where she was asked something else just before, and for how long. */
  press: { to: "up" | "down"; held: number; turned: boolean } | null;
  /** Whether she was asked to move along with her hands full, so it is refused once and not every frame. */
  balked: boolean;
  /** How she swings on it, from how she came: only how she is drawn (./swing.ts). */
  swing: Swing;
}

/** How fast `Hanging.stir` follows her setting off and stopping, each second. */
const STIR = 9;

/** Hanging from `hold` as she catches it, with what the physics tells of her. */
const hanging = (hold: Catch, { feet, velocity }: Sense): Hanging => ({ kind: "hang", hold, time: 0, gone: 0, pace: 0, stir: 0, going: null, press: null, balked: false, swing: swingFrom(hold, feet, velocity) });

export type Mode =
  | { kind: "ground" }
  | { kind: "air" }
  | { kind: "swim" }
  | { kind: "dive" }
  | Hanging
  | { kind: "climb"; hold: Catch; time: number; swing: Swing }
  | { kind: "slide"; slope: string; speed: number };

/** What the figure shows. A pose other than `stand` or `wade` is a stand-in for a clip Elli lacks. */
export type Pose = "stand" | "wade" | "swim" | "dive" | "hang" | "climb" | "slide" | "glide";

/** What the movement remembers between frames. */
export interface Traverse {
  mode: Mode;
  gait: Gait;
  /** Seconds since her feet left the ground. */
  airTime: number;
  /** Seconds since Jump was pressed, while a press waits to take off. */
  jumpWait: number;
  /** Whether she has jumped since she was last on the ground. */
  jumped: boolean;
  /** What was held last frame, so a hold acts once. */
  held: { jump: boolean; up: boolean; down: boolean };
  /** Seconds the dive input has been held. */
  diving: number;
  /** The shape she let go of, not caught again until she lands or swims. */
  dropped: string | null;
  /** Whether the deep held her back last frame, her hands full, so pressing on into it is refused once and not every frame. */
  balked: boolean;
  /** Speed carried from a slide, fading on level ground. */
  carry: Flat;
  /**
   * In a jump out of a slide, the speed the slide gave her, which she keeps until she lands or catches
   * something. What the player holds doesn't change it, so the one question is when to jump, and she
   * never hops back up the slope. Out of a glide over ice it is the glide's.
   */
  leap: Flat | null;
  /** Whether the ground she stands on, or last stood on, is ice. */
  ice: boolean;
  /** How she glides over ice, or null. She is on her feet all the while: `mode` is `ground`. */
  glide: Glide | null;
}

export const START: Traverse = {
  mode: { kind: "ground" },
  gait: STILL,
  airTime: 0,
  jumpWait: Infinity,
  jumped: false,
  held: { jump: false, up: false, down: false },
  diving: 0,
  dropped: null,
  balked: false,
  carry: { x: 0, z: 0 },
  leap: null,
  ice: false,
  glide: null,
};

/** What the physics tells the movement about Elli this frame. */
export interface Sense {
  feet: Vec3;
  velocity: Vec3;
  /** Whether the physics finds ground just under her. */
  grounded: boolean;
  view: View;
  /** Whether up and down take her across her lane in a side view, as where the camera turns. */
  across?: boolean;
  pace: Pace | null;
  /** The way she faces, a unit direction on the ground. */
  facing: Flat;
  /** What the thing she carries rules out, if anything: a catch and climb. */
  prevents?: ReadonlySet<Restriction>;
  /**
   * Whether her hands are full. Carrying, she wades but doesn't swim: the deep holds her back from
   * the shallows, and if she comes into it another way, as by a jump from a jetty, she lets go
   * (`Drive.letsGo`).
   */
  laden?: boolean;
  /**
   * Whether a basket hangs from her arm. It is a part of her, so she can't let go of it: water that it
   * would hang in (`BASKET_FROM`) holds her back like a wall wherever she comes to it, on her feet or in
   * the air, so she never swims, and she catches nothing.
   */
  basket?: boolean;
  /** Whether something other than the player says what she does now, as a staged moment, a book or what her hands are at: a glide ends in it. */
  busy?: boolean;
  /** Whether something is to happen as she lands here: then a jump pressed before she landed goes off a frame after it, so she has landed. */
  lands?: boolean;
  /**
   * Whether another character is in the way of her body, her feet going from one place to the next.
   * Her body doesn't collide while she hangs, so moving along a hold asks this.
   */
  blocked?: (from: Vec3, to: Vec3) => boolean;
}

/**
 * A movement asked for that she doesn't make. Because of what she carries: a catch and climb that the
 * thing rules out, `swim`, wading on into water too deep to stand in with her hands full, or `along`,
 * moving along what she hangs from with them full. Or `room`: a pull-up where there is no room, or no
 * safe place, on top.
 */
export type Refused = Restriction | "swim" | "along" | "room";

/** How to drive the body this frame. */
export interface Drive {
  /** The velocity to set. A null y keeps the body's own, which gravity pulls. */
  velocity: { x: number; y: number | null; z: number };
  /** Gravity's share: 1 on land and in the air, 0 in water, on a slope and while held. */
  gravity: number;
  /** Where to put her feet instead of moving her, while she hangs or climbs. */
  place: Vec3 | null;
  /** Whether her body collides: not while she hangs or climbs, so what she holds doesn't push her. */
  solid: boolean;
  /** True on the frame a jump takes off. */
  jumped: boolean;
  /** Whether she goes on short steps, as on ice. */
  short: boolean;
  /** The way to face, or null to turn towards her movement. */
  face: Flat | null;
  pose: Pose;
  /** Whether holding down would dive here: swimming in deep water in the side view. */
  canDive: boolean;
  /**
   * Whether a hop would catch a bank's edge here, or a stroke nearer it: swimming, which she does
   * with empty hands, by an edge she can climb out over (./catch.ts `climbsOut`). Hanging, whether
   * she can pull up where she is.
   */
  canClimb: boolean;
  /** Whether she can move along what she hangs from: it goes on, and her hands are free. */
  canMove: boolean;
  /**
   * A movement asked for that she doesn't make, this frame: a catch she would have made but for what
   * she carries, each frame of it, a step on into the deep or along a hold with her hands full, once
   * for as long as she presses on, or a pull-up with no room, once a press. Her posture shows why.
   */
  refused: Refused | null;
  /**
   * Whether the deep holds her back, or lies just ahead the way she pushes or faces, while she wades
   * with her hands full: for the controls' hint, which says to put the thing down.
   */
  tooDeep: boolean;
  /**
   * True while she swims with her hands full, as after a jump or a fall into deep water: she lets go
   * of what she carries at once. The level takes it from her and puts it back (../level/state.ts `letGo`).
   */
  letsGo: boolean;
}

const ZERO: Flat = { x: 0, z: 0 };
const smooth = (u: number) => u * u * (3 - 2 * u);

/** How fast a slope's surface rises under someone moving at `v` across it. */
export function surfaceRise(slope: SlopeFace, v: Flat): number {
  return -(v.x * slope.down.x + v.z * slope.down.z) * Math.tan(slope.angle);
}

/**
 * Back on her feet after a restore: still, with nothing pending, but with what is held kept, so a
 * press held through the restore doesn't act again.
 */
export function restart(s: Traverse): Traverse {
  return { ...START, held: s.held };
}

/** Whether she has her feet on the ground now, not still rising from a jump. */
export const standing = (s: Traverse): boolean => s.mode.kind === "ground" && s.airTime === 0 && !s.jumped;

/** What `intent` holds down, so a hold acts once. */
const heldIn = (intent: Intent): Traverse["held"] => ({ jump: intent.jump, up: intent.y > 0.5, down: intent.y < -0.5 });

/**
 * While something holds her where she is, as a staged moment does, and `asked` is what the player
 * holds down: nothing pressed meanwhile waits for the end of it, and what is still held then is no
 * new press. Asked before and after each step taken with no intent.
 */
export function whileHeld(s: Traverse, asked: Intent): Traverse {
  const mode: Mode = s.mode.kind === "hang" ? { ...s.mode, want: undefined, press: null } : s.mode;
  return { ...s, mode, jumpWait: Infinity, held: heldIn(asked) };
}

/**
 * How far her feet are above where they rest on a slope. Her body is round at the bottom, so on a
 * slope her feet rest a little above the surface under them.
 */
function aboveSlope(slope: SlopeFace, feet: Vec3): number {
  const surface = topAt(slope.solid, feet.x, feet.z) ?? feet.y;
  return feet.y - surface - body.radius * (1 / Math.cos(slope.angle) - 1);
}

/** Whether `intent` asks to dive: held down, within `DIVE_CONE` of straight down. */
export function divePush(intent: Intent): boolean {
  return intent.y <= -DIVE_PUSH && Math.abs(intent.x) <= Math.tan((DIVE_CONE * Math.PI) / 180) * -intent.y;
}

/** Whether she would swim at `at`, coming to it on her feet: water there over her feet, deep enough to swim in. */
export function swimsAt(t: Terrain, at: Vec3): boolean {
  const water = waterAt(t, at);
  return water !== null && water.depth >= sized(SWIM_FROM);
}

/** How deep she would stand in water if she went on to `at` and came down there: 0 where there is none. */
function wouldStandIn(t: Terrain, at: Vec3): number {
  const ground = groundBelow(t, at.x, at.z, at.y + 0.3);
  return Math.max(0, ...t.water.filter((w) => at.x >= w.min.x && at.x <= w.max.x && at.z >= w.min.z && at.z <= w.max.z && at.y >= w.min.y - 0.5).map((w) => w.max.y - Math.max(ground, w.min.y)));
}

/** Whether the basket on her arm would hang in water if she went on to `at` and came down there. */
export const wetsBasket = (t: Terrain, at: Vec3): boolean => wouldStandIn(t, at) >= sized(BASKET_FROM);

/**
 * What holds her back with a basket on her arm, with her feet at `feet`. As she presses along a
 * sloping shore her feet slip down it, a little past the line at last. From there every way is shut
 * that doesn't lead up out of it, or she would be free to swim. Where she would swim already, put
 * there by a level, she goes as she likes.
 */
function basketHolds(feet: Vec3): (t: Terrain, at: Vec3) => boolean {
  return (t, at) => {
    const now = wouldStandIn(t, feet);
    return now < sized(BASKET_FROM) ? wetsBasket(t, at) : now < sized(SWIM_FROM) && wouldStandIn(t, at) >= now - 0.01;
  };
}

/**
 * Her movement `v` over the ground with her hands full, wading with her feet at `feet`: the same,
 * or what is left of it where it would take her on to water deep enough to swim in. The deep holds
 * her back like a wall her own radius short of it, so she stands whole in the shallows, and she
 * slides along it by whichever part of her movement stays there: each way along the ground is asked
 * for itself, and then the two together, as past a corner of the deep. Any way that doesn't lead
 * into the deep is free, so she can always turn back. Returns `v` itself where nothing holds her.
 * `deep` says where that is: for a wader, water she would swim in at her own height.
 */
export function heldToShallows(t: Terrain, feet: Vec3, v: Flat, dt: number, deep: (t: Terrain, at: Vec3) => boolean = swimsAt): Flat {
  const open = (x: number, z: number) => {
    const speed = Math.hypot(x, z);
    if (speed === 0) return true;
    const ahead = body.radius + speed * dt;
    return !deep(t, { x: feet.x + (x / speed) * ahead, y: feet.y, z: feet.z + (z / speed) * ahead });
  };
  const x = open(v.x, 0) ? v.x : 0;
  const z = open(0, v.z) ? v.z : 0;
  if (x !== v.x || z !== v.z) return x === 0 && z === 0 ? ZERO : { x, z };
  if (open(v.x, v.z)) return v;
  return Math.abs(v.x) >= Math.abs(v.z) ? { x: v.x, z: 0 } : { x: 0, z: v.z };
}

/** Where a pull-up has her feet, `u` of the way through: up past the grip, then in onto the top. */
export function climbPath(hold: Catch, u: number): Vec3 {
  const lift = hold.top.y + 0.05;
  if (u < 0.6) {
    const k = smooth(u / 0.6);
    return { x: hold.hang.x, y: hold.hang.y + (lift - hold.hang.y) * k, z: hold.hang.z };
  }
  const k = smooth(Math.min(1, (u - 0.6) / 0.4));
  return { x: hold.hang.x + (hold.top.x - hold.hang.x) * k, y: lift, z: hold.hang.z + (hold.top.z - hold.hang.z) * k };
}

/**
 * One frame of Elli's movement: the next state, and how to drive her body. `safe` says whether a
 * spot is safe to hang at and to pull up onto.
 */
export function stepTraverse(t: Terrain, s: Traverse, intent: Intent, sense: Sense, safe: SafeSpot, dt: number): { state: Traverse; drive: Drive } {
  const held = heldIn(intent);
  const pressed = { jump: held.jump && !s.held.jump, up: held.up && !s.held.up, down: held.down && !s.held.down };
  const base = { ...s, held, balked: false, leap: null, ice: false, glide: null };
  const drive = (d: Partial<Drive>): Drive => ({ velocity: { x: 0, y: null, z: 0 }, gravity: 1, place: null, solid: true, jumped: false, short: false, face: null, pose: "stand", canDive: false, canClimb: false, canMove: false, refused: null, tooDeep: false, letsGo: false, ...d });
  const { feet, view } = sense;

  // Held: hanging, moving along, then a pull-up or a drop.
  if (s.mode.kind === "hang") {
    const m = s.mode;
    const time = m.time + dt;
    const settled = time >= HANG_SETTLE;
    const along = runsOn(t, m.hold, view);
    // What is asked for. A direction that took her along carries on round a corner, for as long as it is held.
    const { facing } = m.hold;
    let ask = askOf(intent, view, facing, along);
    const was = m.going;
    const round = was !== null && was.facing.x * facing.x + was.facing.z * facing.z < 1 - 1e-6;
    let going: Hanging["going"] = ask === "right" || ask === "left" ? { way: ask === "right" ? 1 : -1, x: intent.x, y: intent.y, source: intent.source, facing } : null;
    if (round && along && holds(was, intent)) {
      const way = was.way > 0 ? "right" : "left";
      if (ask !== way) going = was;
      ask = way;
    }
    // Up or down, pressed afresh or turned to. Two keys for a slant are never pressed in the same
    // frame, so the first of them alone waits a moment for the other. Let go within that moment it
    // counts; with a key added that makes it another direction, it doesn't.
    const want = (ask === "up" || ask === "down") && Math.hypot(intent.x, intent.y) > 0.5 ? ask : null;
    let press = m.press;
    // A key goes down. A thumb presses by leaving the middle: on its way round, it only turns to it.
    const fresh = want !== null && (intent.source === "keys" ? pressed[want] : was === null && m.want === null);
    if (settled && want && fresh) press = { to: want, held: 0, turned: false };
    else if (settled && want && m.want !== undefined && want !== m.want) press = { to: want, held: 0, turned: true };
    else if (press && want === press.to) press = { ...press, held: press.held + dt };
    else if (press) press = !press.turned && intent.x === 0 && intent.y === 0 ? { ...press, held: Infinity } : null;
    const wait = press?.turned ? TURNED : along && view === "iso" && intent.source === "keys" ? SURE : 0;
    const act = press && press.held >= wait ? press.to : null;
    if (act) press = null;

    if (act === "down") {
      const { hold } = m;
      const away = hold.kind === "ledge" ? 0.06 : 0;
      const at = { x: hold.hang.x - hold.facing.x * away, y: hold.hang.y, z: hold.hang.z - hold.facing.z * away };
      return { state: { ...base, mode: { kind: "air" }, dropped: hold.shape, airTime: COYOTE, jumped: true }, drive: drive({ place: at, velocity: { x: 0, y: 0, z: 0 }, face: hold.facing }) };
    }
    const canClimb = climbable(t, m.hold, safe);
    const pullUp = act === "up" || (settled && pressed.jump);
    if (pullUp && canClimb) {
      return { state: { ...base, mode: { kind: "climb", hold: m.hold, time: 0, swing: m.swing } }, drive: drive({ place: m.hold.hang, gravity: 0, solid: false, face: m.hold.facing, pose: "climb" }) };
    }
    // Along it, once she has settled, unless her hands are full.
    const laden = sense.laden === true;
    const asked = settled && going !== null;
    const speed = asked && !laden ? going!.way * shuffleSpeed(intent) : 0;
    const on = shuffle(t, m.hold, speed * dt, view, dt);
    const { hold, went } = on.hold !== m.hold && sense.blocked?.(m.hold.hang, on.hold.hang) ? { hold: m.hold, went: 0 } : on;
    const refused: Refused | null = pullUp ? "room" : asked && laden && !m.balked ? "along" : null;
    const pace = hold !== m.hold ? speed : 0;
    // At a corner her hands stay on it, both of them, while her body swings round.
    const stir = m.stir + (Math.sign(went) - m.stir) * (1 - Math.exp(-dt * STIR));
    const swing = stepSwing(m.swing, swingRoom(t, hold), dt, pace - m.pace);
    return {
      state: { ...base, mode: { kind: "hang", hold, time, gone: m.gone + went, pace, stir, going, want, press, balked: asked && laden, swing } },
      drive: drive({ place: hold.hang, gravity: 0, solid: false, face: hold.facing, pose: "hang", canClimb, canMove: along && !laden, refused }),
    };
  }
  if (s.mode.kind === "climb") {
    const hold = s.mode.hold;
    const time = s.mode.time + dt;
    if (time >= CLIMB_TIME) {
      const top = { ...hold.top, y: hold.top.y + 0.02 };
      return {
        state: { ...base, mode: { kind: "ground" }, airTime: 0, jumped: false, dropped: null, jumpWait: Infinity },
        drive: drive({ place: top, velocity: { x: 0, y: 0, z: 0 }, face: hold.facing }),
      };
    }
    return { state: { ...base, mode: { kind: "climb", hold, time, swing: s.mode.swing } }, drive: drive({ place: climbPath(hold, time / CLIMB_TIME), gravity: 0, solid: false, face: hold.facing, pose: "climb" }) };
  }

  const ground = groundIntent(intent, view, sense.across);
  // A slope underfoot, unless she is rising away from its surface, as in a jump.
  const beneath = slopeAt(t, feet);
  const slope = beneath && sense.velocity.y - surfaceRise(beneath, sense.velocity) <= 0.5 ? beneath : null;
  const grounded = sense.grounded || slope !== null;
  const water = waterAt(t, feet);
  const wasSwimming = s.mode.kind === "swim" || s.mode.kind === "dive";
  const deep = water !== null && water.depth >= sized(wasSwimming ? SWIM_UNTIL : SWIM_FROM) && feet.y < water.surface - sized(0.6);
  // Coming down into deep water, or already in it, she swims. Rising out of it, as after a hop, she doesn't.
  const swimming = deep && (wasSwimming || sense.velocity.y <= 0);
  const jumpWait = pressed.jump ? 0 : s.jumpWait + dt;
  const airTime = grounded ? 0 : s.airTime + dt;
  const fade = Math.exp(-dt / CARRY_FADE);
  // A jump out of a slide keeps its speed all the way down, and it fades from there.
  const leap = grounded && sense.velocity.y <= 0.5 ? null : s.leap;
  const carry = leap ?? { x: s.carry.x * fade, z: s.carry.z * fade };

  if (swimming && water) {
    const scale = intent.source === "keys" ? 1 : Math.min(1, ground.push / 0.7);
    const pace = sense.pace === "pursuit" ? 1.3 : sense.pace === "stealth" ? 0.6 : 1;
    const speed = ground.push === 0 ? 0 : paced(SWIM_SPEED) * scale * pace;
    const common = { ...base, gait: STILL, airTime: 0, jumped: false, jumpWait: Infinity, dropped: null, carry: ZERO };
    // She never swims with her hands full: come into the deep with something in them, as by a jump
    // from a jetty, she lets go of it at once and swims free.
    const letsGo = sense.laden === true;
    const canDive = view === "side" && water.depth >= sized(DIVE_FROM);
    const diving = canDive && divePush(intent) ? s.diving + dt : 0;
    const under = s.mode.kind === "dive" && view === "side";
    if (under || (canDive && diving >= DIVE_HOLD)) {
      const surfaced = feet.y >= water.surface - sized(FLOAT) - 0.05 && intent.y > -0.2;
      if (!(under && surfaced)) {
        const vy = Math.abs(intent.y) >= 0.2 ? intent.y * paced(DIVE_SPEED) : paced(BUOYANCY);
        return {
          state: { ...common, mode: { kind: "dive" }, diving: 0 },
          drive: drive({ velocity: { x: intent.x * paced(DIVE_SPEED), y: vy, z: 0 }, gravity: 0, pose: "dive", canDive: true, letsGo }),
        };
      }
    }
    if (pressed.jump) {
      return {
        state: { ...common, mode: { kind: "air" }, jumped: true, diving: 0 },
        drive: drive({ velocity: { x: ground.dir.x * speed, y: paced(SWIM_HOP), z: ground.dir.z * speed }, jumped: true, letsGo }),
      };
    }
    // Towards where she floats, no faster than she bobs.
    const bob = paced(1.5);
    const vy = Math.max(-bob, Math.min(bob, (water.surface - sized(FLOAT) - feet.y) * 3));
    // Whether a hop here would catch an edge to climb out by, as high as a hop lifts her.
    const canClimb = climbsOut(t, feet, paced(SWIM_HOP) ** 2 / (2 * 9.81), view, safe);
    return {
      state: { ...common, mode: { kind: "swim" }, diving },
      drive: drive({ velocity: { x: ground.dir.x * speed, y: vy, z: ground.dir.z * speed }, gravity: 0, pose: "swim", canDive, canClimb, letsGo }),
    };
  }

  // A slippery slope underfoot takes over: a slide down it, steered a little across in the isometric
  // view. She can jump out of it at any moment, with the speed it has given her.
  if (slope?.slippery && grounded) {
    const along = s.mode.kind === "slide" ? s.mode.speed : Math.max(SLIDE_START, (sense.velocity.x * slope.down.x + sense.velocity.z * slope.down.z) / Math.cos(slope.angle));
    const speed = Math.min(SLIDE_MAX, along + 9.81 * Math.sin(slope.angle) * 0.6 * dt);
    const across = { x: -slope.down.z, z: slope.down.x };
    const steer = view === "side" ? 0 : (ground.dir.x * across.x + ground.dir.z * across.z) * ground.push * paced(SLIDE_STEER);
    const h = speed * Math.cos(slope.angle);
    const v = { x: slope.down.x * h + across.x * steer, z: slope.down.z * h + across.z * steer };
    if (jumpWait <= JUMP_WAIT) {
      return {
        state: { ...base, mode: { kind: "air" }, gait: STILL, airTime: 0, jumped: true, jumpWait: Infinity, dropped: null, carry: v, leap: v, diving: 0 },
        drive: drive({ velocity: { x: v.x, y: paced(JUMP), z: view === "side" ? 0 : v.z }, jumped: true, face: slope.down }),
      };
    }
    return {
      state: { ...base, mode: { kind: "slide", slope: slope.id, speed }, gait: STILL, airTime: 0, jumped: false, jumpWait: Infinity, dropped: null, carry: v, diving: 0 },
      drive: drive({ velocity: { x: v.x, y: -speed * Math.sin(slope.angle) - 0.2, z: view === "side" ? 0 : v.z }, gravity: 0, face: slope.down, pose: "slide" }),
    };
  }

  const wading = water !== null && feet.y < water.surface - sized(WADE_FROM);
  const g = stepGait(s.gait, intent, ground, sense.pace, dt);
  const landed = grounded && sense.velocity.y <= 0.5;
  // Off the ground she is no faster than the ice she left let her be, or a hop on it would be a run-up.
  // And what she only comes up over, as a puddle's rim, she isn't on until her feet are down on it: as
  // long as she rises she can't glide, and then the run that brought her would be spent.
  const ice = landed ? !wading && iceAt(t.ice, feet) !== null : s.ice;
  const speed = g.speed * (wading ? WADE_SHARE : 1) * (ice ? ICE.share : 1);
  const own = leap ? 0 : speed;
  const glides = landed && ice && !sense.busy ? gliding(s, sense, ground, view) : null;
  const glided = glides && stepGlide(glides, dt);
  // Once a glide is over, or the ice, her boots hold, and what is left of its speed takes her a step or two.
  const caught = landed && !glides && (s.glide !== null || (s.leap !== null && s.ice));
  if (caught) {
    carry.x = (sense.velocity.x - ground.dir.x * own) * ICE.stumbles;
    carry.z = view === "side" ? 0 : (sense.velocity.z - ground.dir.z * own) * ICE.stumbles;
  }
  const wish = glided ? glideOver(glides, glided.speed, ground, view) : { x: ground.dir.x * own + carry.x, z: view === "side" && !sense.across ? 0 : ground.dir.z * own + carry.z };
  // Her hands full, she wades but doesn't swim: in the shallows the deep holds her back like a wall,
  // and she turns to it as she presses on. Pressing on is refused once, not every frame she holds
  // the direction, and the controls are told for as long as the deep is just ahead of her.
  const shallows = sense.laden === true && water !== null && !swimsAt(t, feet);
  // With a basket on her arm it holds her everywhere, in a jump too, which shows only once she stands.
  const kept = sense.basket ? heldToShallows(t, feet, wish, dt, basketHolds(feet)) : shallows ? heldToShallows(t, feet, wish, dt) : wish;
  const balked = kept !== wish && (grounded || !sense.basket);
  const vx = kept.x;
  const vz = kept.z;
  const stopped = balked && vx === 0 && vz === 0;
  const toward = ground.push > 0 ? ground.dir : sense.facing;
  const near = body.radius + sized(DEEP_NEAR);
  const tooDeep = shallows && (balked || swimsAt(t, { x: feet.x + toward.x * near, y: feet.y, z: feet.z + toward.z * near }));
  const refused: Refused | null = balked && !s.balked && ground.push > 0 ? "swim" : null;
  const face = stopped && ground.push > 0 ? ground.dir : null;
  const jumped = landed ? false : s.jumped;
  const common = { ...base, gait: g.gait, airTime, carry: glides ? ZERO : carry, leap, diving: 0, dropped: landed ? null : s.dropped, balked, ice, glide: glided?.next ?? null };

  // Where something happens as she lands, she stands for a frame before a jump pressed too early goes off.
  if (sense.lands && landed && (s.jumped || s.airTime > 0) && jumpWait <= JUMP_WAIT) {
    return { state: { ...common, mode: { kind: "ground" }, jumped: false, jumpWait: 0 }, drive: drive({ velocity: { x: vx, y: null, z: vz }, face }) };
  }

  // A jump: from the ground, a moment after leaving it, or pressed a moment before landing.
  if (jumpWait <= JUMP_WAIT && !jumped && (grounded || airTime <= COYOTE)) {
    return {
      state: { ...common, mode: { kind: "air" }, jumped: true, jumpWait: Infinity, ...(glides ? { leap: kept, glide: null } : {}) },
      drive: drive({ velocity: { x: vx, y: paced(wading ? WADE_JUMP : JUMP), z: vz }, jumped: true, pose: wading ? "wade" : "stand" }),
    };
  }

  if (!grounded) {
    const toward = ground.push > 0 && !leap ? ground.dir : sense.facing;
    const hold = findCatch(t, { feet, toward, rising: sense.velocity.y, wet: water !== null }, view, safe, common.dropped);
    // What she carries may rule a climb out, and a basket on her arm does: she doesn't catch, and falls back as from a miss.
    if (hold && (sense.basket || sense.prevents?.has("climb"))) {
      return { state: { ...common, mode: { kind: "air" }, jumped, jumpWait }, drive: drive({ velocity: { x: vx, y: null, z: vz }, refused: "climb" }) };
    }
    if (hold) {
      return {
        state: { ...common, mode: hanging(hold, sense), carry: ZERO, leap: null, jumpWait: Infinity },
        drive: drive({ place: hold.hang, gravity: 0, solid: false, face: hold.facing, pose: "hang", canClimb: climbable(t, hold, safe), canMove: sense.laden !== true && runsOn(t, hold, view) }),
      };
    }
    return { state: { ...common, mode: { kind: "air" }, jumped, jumpWait }, drive: drive({ velocity: { x: vx, y: null, z: vz }, face, refused, tooDeep }) };
  }

  // On a walkable slope she keeps to its surface, and stands still on it when she stops. Come down
  // near it, as from a jump, she settles onto it. Walking, she may ride a little above it, as over a
  // seam onto a block.
  if (slope) {
    const follow = surfaceRise(slope, { x: vx, z: vz });
    const still = (speed === 0 || stopped) && Math.hypot(carry.x, carry.z) < 0.05;
    const above = aboveSlope(slope, feet);
    const settles = above > 0 ? -above / SLOPE_SETTLE : 0;
    // Along the deep that holds her she isn't pressed onto it as well, or she would creep down into it.
    const vy = still ? settles : kept !== wish ? follow + settles : follow - 0.1 - Math.max(0, above - SLOPE_RIDE) / SLOPE_SETTLE;
    return {
      state: { ...common, mode: { kind: "ground" }, jumped, jumpWait },
      drive: drive({ velocity: { x: vx, y: vy, z: vz }, gravity: 0, face, pose: wading ? "wade" : "stand", refused, tooDeep }),
    };
  }
  return {
    state: { ...common, mode: { kind: "ground" }, jumped, jumpWait },
    drive: drive({ velocity: { x: vx, y: null, z: vz }, face: glides ? glides.dir : face, short: ice && !glides, pose: glides ? "glide" : wading ? "wade" : "stand", refused, tooDeep }),
  };
}

/**
 * The glide she is in on ice underfoot, or null. It begins as she comes onto the ice at a run, on her feet
 * or down from a jump, and goes the way she then went, whatever is held. It is over once she is slow and
 * asks to step on. What is in her way takes its speed, and nothing gives it back.
 */
function gliding(s: Traverse, sense: Sense, ground: { dir: Flat; push: number }, view: View): Glide | null {
  const { x, z } = view === "side" ? { x: sense.velocity.x, z: 0 } : sense.velocity;
  if (!s.glide) {
    const speed = Math.hypot(x, z);
    const comes = !s.ice || s.airTime > 0;
    return comes && speed >= paced(ICE.from) ? { dir: { x: x / speed, z: z / speed }, speed: Math.min(speed, ICE.most) } : null;
  }
  const { dir, speed } = s.glide;
  const goes = x * dir.x + z * dir.z;
  const now = goes < speed * ICE.held ? Math.max(0, goes) : speed;
  return now < 0.05 || (ground.push > 0 && now < paced(ICE.steps)) ? null : { dir, speed: now };
}

/** Her movement as she glides at `speed`: on the way she came, and a little to the side a held direction asks for, where she isn't kept to a lane. */
function glideOver({ dir }: Glide, speed: number, ground: { dir: Flat; push: number }, view: View): Flat {
  if (view === "side") return { x: dir.x * speed, z: 0 };
  const across = { x: -dir.z, z: dir.x };
  const steer = (ground.dir.x * across.x + ground.dir.z * across.z) * ground.push * paced(ICE.steer) * Math.min(1, speed);
  return { x: dir.x * speed + across.x * steer, z: dir.z * speed + across.z * steer };
}
