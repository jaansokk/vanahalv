// Two or more who have hold of something too heavy for one, in a staged moment (./contract.ts
// `HoldsDef`): where each stands as it goes, where their feet are, which stand still on the ground but for
// the step each heave brings, and where their hands are, which stay on it. All of it follows from the
// moment's clock and where the thing lies, for Elli and a made person alike, each in their own size.
// Elli's body for it is here, as ../workPose.ts lays it on her, and a person's in ../figures/holds.ts.
// Only how they are drawn, and where they stand. Pure, so it can be tested. See ./README.md, Staged moments.

import { body, paced, sized, type Flat, type Vec3 } from "../traversal/body";
import type { BeatDef, GripDef, HoldsDef, Id } from "./contract";
import { STEP_SPEED } from "./gesture";
import { eased, givesAt, heaveAt, pointOn, type Lying, type Way } from "./gliding";
import { PALM, sinkFor, type WorkHand, type WorkPose } from "./work";

const DEG = Math.PI / 180;

/** Who holds what: a companion by its id, and Elli by this. */
export const ELLI = "@elli";

/** Trial values: lengths are for somebody as tall as Elli, and in proportion for the rest, times are in seconds and angles in radians. */
export const HOLDS = Object.freeze({
  /** How long one takes to bend down to it and take hold, and to let go of it and straighten up. */
  takes: 0.85,
  lets: 0.55,
  /** How near the place one stands at they are there, and how long Elli walks to it at most before she takes hold from where she is. */
  there: 0.08,
  walk: 6,
  /** How far from where one stands a palm can be, over the ground, and how high at most: they bend down to it. */
  reach: 0.6,
  high: 0.6,
  /** How far one bends for an edge low before them, and for a bar they push at, and how much more as it doesn't give yet. */
  lean: { under: 0.86, round: 1.02, strains: 0.14 },
  /** How far their hips are drawn back, and how much lower they go before it gives. */
  back: { under: 0.09, round: 0.03 },
  sinks: 0.03,
  /** How far they throw their weight to the side it goes to. */
  throws: 0.2,
  /** Their feet: how far to each side, and how far one is before the other. */
  feet: { side: 0.13, ahead: 0.05 },
  /** The share of a heave by which they strain at it with all they have, and those through which that leaves them. */
  strains: { by: 0.26, eases: [0.6, 0.95] },
  /** The shares of a heave in which the foot on that side steps, and the other after it, and how high each is lifted. */
  steps: [0.2, 0.9],
  lifts: 0.05,
  /** The longest step from one grip to another, and the shares of that beat in which their hands leave the one and are at the other. */
  stride: 0.36,
  over: [0.2, 0.74],
  /** The shares of it in which their body goes, and in which their feet step. */
  goes: [0.12, 0.82],
  treads: [0.08, 0.88],
  /** Where their hands are on the way, bent as they are: to the side, up, and ahead. */
  free: { side: 0.13, up: 0.42, ahead: 0.24 },
});

type Side = "l" | "r";

/** What one of them does now: goes to where they take hold, has hold for so many seconds, goes over from another grip, or lets go. */
export type Grasp = { object: Id; grip: GripDef } & (
  | { how: "goes" }
  | { how: "has"; for: number }
  | { how: "changes"; from: GripDef; u: number }
  | { how: "lets"; for: number }
);

const gripIn = (holds: HoldsDef | null | undefined, who: Id): GripDef | undefined => (holds ? (who === ELLI ? holds.elli : holds.with?.[who]) : undefined);

/** What one does `seconds` into a beat who did `was` as it began, and has `grip` in what it `holds`. */
function graspIn({ holds, seconds: lasts }: BeatDef, was: Grasp | null, grip: GripDef | undefined, seconds: number): Grasp | null {
  const has = was?.how === "lets" ? null : was;
  if (holds && grip) return has ? { object: holds.object, grip, how: "changes", from: has.grip, u: Math.min(1, seconds / lasts) } : { object: holds.object, grip, how: "goes" };
  if (holds !== undefined) return has && { object: has.object, grip: has.grip, how: "lets", for: seconds };
  if (was?.how === "lets") return { ...was, for: was.for + seconds };
  // Whoever has gone over to another grip has it already, and who has just come to the thing takes hold.
  return was && { object: was.object, grip: was.grip, how: "has", for: was.how === "changes" ? Infinity : (was.how === "has" ? was.for : 0) + seconds };
}

/** What `who` does by the beat the moment is in, of its `beats` from the first to that one, `at` seconds into the last. */
export function graspOf(beats: readonly BeatDef[], at: number, who: Id): Grasp | null {
  const does = beats.reduce<Grasp | null>((was, b, i) => graspIn(b, was, gripIn(b.holds, who), i === beats.length - 1 ? at : b.seconds), null);
  return does?.how === "lets" && does.for >= HOLDS.lets ? null : does;
}

/** All who have hold of something in a beat that says `holds`. */
export const holdersOf = (holds: HoldsDef | null | undefined): Id[] => (holds ? [...(holds.elli ? [ELLI] : []), ...Object.keys(holds.with ?? {})] : []);

/** Where one with that grip stands, the thing lying so. */
export function placeOf(grip: GripDef, { x, z }: Lying, yaw: number): Flat {
  const at = pointOn({ x, y: 0, z }, yaw, [grip.stand[0], 0, grip.stand[1]]);
  return { x: at.x, z: at.z };
}

/** Where a foot is: its ankle, over the place it stands at when it is `up`, and how far it is turned out of the way they face, in radians, to the left. */
export interface Foot extends Vec3 {
  turn: number;
}

/** How one of them is at one moment, in their own space: x to their left, y up from the ground, z the way they face, in metres. */
export interface HoldNow {
  /** How far they are bent to it with their hands on it, from 0, as they stood, to 1. */
  weight: number;
  /** How far they lean ahead, to the left, and how much lower they go than their arms need, in radians and metres. */
  lean: number;
  aside: number;
  sinks: number;
  back: number;
  /** Where each palm is, and how far that hand is on the thing, from 0 to 1, and whether over it, as a bar, or under it. */
  hands: Readonly<Record<Side, { palm: Vec3; on: number }>>;
  round: number;
  feet: Readonly<Record<Side, Foot>>;
  /** Which way they look, in radians to the left: to where it goes. */
  look: number;
}

/** The same for a body that is drawn `scale` times its own size, in its own measure. */
export function measuredIn(now: HoldNow, scale: number): HoldNow {
  const own = <T extends Vec3>(p: T): T => ({ ...p, x: p.x / scale, y: p.y / scale, z: p.z / scale });
  const { l, r } = now.hands;
  return { ...now, sinks: now.sinks / scale, back: now.back / scale, hands: { l: { ...l, palm: own(l.palm) }, r: { ...r, palm: own(r.palm) } }, feet: { l: own(now.feet.l), r: own(now.feet.r) } };
}

/** Where one of them stands now, the way they face, in degrees, and how they are: nothing yet on their way there. */
export interface Holder {
  place: Flat;
  yaw: number;
  now: HoldNow;
}
export type Stand = Pick<Holder, "place" | "yaw">;
export const hasHold = (s: Stand | Holder): s is Holder => "now" in s;

/** How far `v` is through a part of the way, from 0 to 1, evenly or eased at either end. */
const within = (v: number, [from, to]: readonly number[]) => (v - from!) / (to! - from!);
const share = (v: number, part: readonly number[]) => eased(within(v, part));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const mixed = (a: Vec3, b: Vec3, u: number): Vec3 => ({ x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), z: mix(a.z, b.z, u) });
/** The way from `a` to `b` in degrees, the short way round. */
const turned = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;

/** A spot of the world as one at `place` facing `yaw` has it before them, and back. */
const own = (p: Flat, place: Flat, yaw: number): Flat => {
  const [c, s] = [Math.cos(yaw * DEG), Math.sin(yaw * DEG)];
  const [x, z] = [p.x - place.x, p.z - place.z];
  return { x: x * c - z * s, z: x * s + z * c };
};
const outside = (p: Flat, place: Flat, yaw: number): Flat => {
  const [c, s] = [Math.cos(yaw * DEG), Math.sin(yaw * DEG)];
  return { x: place.x + p.x * c + p.z * s, z: place.z - p.x * s + p.z * c };
};

/** Two feet that go so far in `n` steps, one after the other, `u` of the time that takes: the share each has gone, and how far it is lifted. */
interface Tread {
  gone: number;
  up: number;
}
function treads(u: number, n: number): { first: Tread; then: Tread } {
  const feet: [Tread, Tread] = [{ gone: 0, up: 0 }, { gone: 0, up: 0 }];
  for (let j = 1; j <= n; j++) {
    const foot = feet[(j - 1) % 2]!;
    const v = Math.min(1, Math.max(0, u * n - (j - 1)));
    foot.gone = mix(foot.gone, Math.min(1, j / (n - 1)), eased(v));
    if (v > 0 && v < 1) foot.up = Math.sin(Math.PI * v);
  }
  return { first: feet[0], then: feet[1] };
}

/** Where one `size` times Elli's height stands and how they are, with what `does` has them do. `way` is the thing's own way in this beat, if it goes, and `u` how far on it is. */
export function holderAt(does: Exclude<Grasp, { how: "goes" }>, lying: Lying, yaw: number, way: Way | null, u: number, size = 1): Holder {
  const { grip } = does;
  const before = does.how === "changes" ? does.from : grip;
  const over = does.how === "changes" ? does.u : 1;
  const here = placeOf(grip, lying, yaw);
  const there = placeOf(before, lying, yaw);
  // They are on their way from the one place to the other as their hands are.
  const walked = share(over, HOLDS.goes);
  const place = { x: mix(there.x, here.x, walked), z: mix(there.z, here.z, walked) };
  const faces = yaw + before.yaw + turned(before.yaw, grip.yaw) * walked;

  // What it gives in this heave, and how they strain at it.
  const heave = way?.heaves ? heaveAt(u, way.heaves) : null;
  const goes = heave ? { x: (way!.to.x - way!.from.x) / way!.heaves!, z: (way!.to.z - way!.from.z) / way!.heaves! } : { x: 0, z: 0 };
  const strains = heave ? eased(heave.v / HOLDS.strains.by) * (1 - share(heave.v, HOLDS.strains.eases)) : 0;

  // Their feet stand where they stood, but for the steps they take.
  const stance = (side: 1 | -1): Flat => ({ x: side * HOLDS.feet.side * size, z: side * HOLDS.feet.ahead * size });
  const [from, by, steps, along] = does.how === "changes"
    ? [{ place: there, yaw: yaw + before.yaw }, { x: here.x - there.x, z: here.z - there.z }, Math.max(2, Math.ceil(Math.hypot(here.x - there.x, here.z - there.z) / (HOLDS.stride * size)) + 1), within(over, HOLDS.treads)]
    : [{ place: heave ? { x: place.x - goes.x * givesAt(heave.v), z: place.z - goes.z * givesAt(heave.v) } : place, yaw: faces }, goes, 2, heave ? within(heave.v, HOLDS.steps) : 0];
  const far = Math.hypot(by.x, by.z);
  const to = { place: { x: from.place.x + by.x, z: from.place.z + by.z }, yaw: does.how === "changes" ? yaw + grip.yaw : from.yaw };
  const goesLeft = own({ x: place.x + by.x, z: place.z + by.z }, place, faces);
  const tread = treads(far > 1e-3 ? along : 0, steps);
  const foot = (s: Side, side: 1 | -1): Foot => {
    // The foot on the side they go to is the first.
    const { gone, up } = (s === "l") === goesLeft.x >= 0 ? tread.first : tread.then;
    const [a, b] = [outside(stance(side), from.place, from.yaw), outside(stance(side), to.place, to.yaw)];
    const at = own({ x: mix(a.x, b.x, gone), z: mix(a.z, b.z, gone) }, place, faces);
    return { ...at, y: HOLDS.lifts * size * up, turn: (from.yaw + turned(from.yaw, to.yaw) * gone - faces) * DEG };
  };

  // Their hands, on it, or on their way from the one grip to the other.
  const on = does.how === "changes" ? 1 - share(over, [0, HOLDS.over[0]!]) + share(over, [HOLDS.over[1]!, 1]) : 1;
  const palmOf = (g: GripDef, s: Side): Vec3 => {
    const at = pointOn(lying, yaw, g[s]);
    return { ...own(at, place, faces), y: at.y };
  };
  const latter = over > 0.5;
  const hand = (s: Side, side: 1 | -1) => {
    const free = { x: side * HOLDS.free.side * size, y: HOLDS.free.up * size, z: HOLDS.free.ahead * size };
    return { palm: mixed(free, palmOf(latter ? grip : before, s), on), on };
  };
  const kind = (g: GripDef) => (g.round ? 1 : 0);
  const round = mix(kind(before), kind(grip), walked);
  const taken = does.how === "has" ? eased(does.for / HOLDS.takes) : does.how === "lets" ? 1 - eased(does.for / HOLDS.lets) : 1;
  const aside = far > 1e-3 ? goesLeft.x / far : 0;
  return {
    place,
    yaw: faces,
    now: {
      weight: taken,
      lean: mix(HOLDS.lean.under, HOLDS.lean.round, round) * mix(0.62, 1, on) + HOLDS.lean.strains * strains,
      aside: HOLDS.throws * strains * aside,
      sinks: HOLDS.sinks * size * (strains + 0.4 * (1 - on)),
      back: mix(HOLDS.back.under, HOLDS.back.round, round) * size,
      hands: { l: hand("l", 1), r: hand("r", -1) },
      round,
      feet: { l: foot("l", 1), r: foot("r", -1) },
      look: does.how === "changes" || far < 1e-3 ? 0 : 0.6 * Math.atan2(goesLeft.x, Math.max(0.2 * far, goesLeft.z)),
    },
  };
}
/** How a hand goes from its wrist to its knuckles, and from the first finger's to the little one's, for the left hand: under an edge with its palm up, or over a bar. */
export const HANDS = Object.freeze({
  under: { along: { x: 0, y: -0.12, z: 1 }, across: { x: -1, y: 0, z: 0 }, over: -0.022, curl: 0.4 },
  round: { along: { x: 0, y: -0.5, z: 0.85 }, across: { x: 1, y: 0, z: 0 }, over: 0.034, curl: 1 },
  free: { along: { x: -0.15, y: -1, z: 0.35 }, across: { x: 0, y: -0.3, z: -1 }, curl: 0.4 },
} as const);

/** How the hand `s` of `now` lies: its way, its breadth and how far it is closed, and how far its wrist's end of the palm is over the wood. */
export function handOf(now: HoldNow, s: Side): { along: Vec3; across: Vec3; curl: number; over: number } {
  const side = s === "l" ? 1 : -1;
  const { on } = now.hands[s];
  const { under, round, free } = HANDS;
  // Half-way from palm up to palm down a hand is on neither.
  const held = now.round > 0.5 ? round : under;
  const flip = (v: Vec3): Vec3 => ({ ...v, x: side * v.x });
  return { along: flip(mixed(free.along, held.along, on)), across: flip(mixed(free.across, held.across, on)), curl: mix(free.curl, held.curl, on), over: held.over * on };
}

const unit = ({ x, y, z }: Vec3): Vec3 => {
  const long = Math.hypot(x, y, z) || 1;
  return { x: x / long, y: y / long, z: z / long };
};
/** Where the wrist of a hand is whose palm is `long` from it. */
export function wristOf(now: HoldNow, s: Side, long: number): Vec3 {
  const { along, over } = handOf(now, s);
  const [a, p] = [unit(along), now.hands[s].palm];
  return { x: p.x - a.x * long, y: p.y - a.y * long + over, z: p.z - a.z * long };
}

/** How high the grown Elli's ankles are, and how low her hips go at most. */
const [FOOT, DEEP] = [0.068, 0.44];

/** Elli's body for `now`. */
export function elliHolds(now: HoldNow): WorkPose {
  const hand = (s: Side, side: 1 | -1): WorkHand => {
    const { along, across, curl } = handOf(now, s);
    return { wrist: wristOf(now, s, sized(PALM.out)), along, across, curl, elbow: { x: side * 0.8, y: 0.1, z: -0.7 } };
  };
  const hands = { l: hand("l", 1), r: hand("r", -1) };
  const foot = (s: Side) => {
    const { x, y, z, turn } = now.feet[s];
    return { at: { x, y: y + sized(FOOT), z }, toes: 0.5 * Math.min(1, y / HOLDS.lifts), turn };
  };
  return {
    weight: now.weight,
    down: Math.min(sized(DEEP), sinkFor({ l: hands.l.wrist, r: hands.r.wrist }, now.back, now.lean) + now.sinks),
    back: now.back,
    lean: now.lean,
    roll: -now.aside,
    heels: 0,
    shrug: 0,
    // Out of the stoop to see where it goes.
    nod: -0.45 * now.lean,
    feet: { l: foot("l"), r: foot("r") },
    hands,
    tool: null,
  };
}
/** How far short of the place one takes hold from they were, and of the way they face there, in metres and degrees. */
export interface Short extends Flat {
  yaw: number;
}
const NOT_SHORT: Short = Object.freeze({ x: 0, z: 0, yaw: 0 });

/** Where one who was at `was` is drawn as `holder`: they come the last of the way to their place as they bend down, and are there from then on. `short` is how far that is, once they have begun. */
export function comesTo(holder: Holder, was: Flat & { yaw: number }, short: Short | undefined): Holder & { short: Short } {
  const { place, yaw, now } = holder;
  const by = now.weight >= 1 ? NOT_SHORT : (short ?? { x: was.x - place.x, z: was.z - place.z, yaw: turned(yaw, was.yaw) });
  const left = 1 - now.weight;
  return { now, place: { x: place.x + by.x * left, z: place.z + by.z * left }, yaw: yaw + by.yaw * left, short: by };
}

/** Elli on her way to where she takes hold: the corners still before her, and how long she has walked. */
export interface Going {
  way: readonly Flat[];
  walked: number;
}

/** One frame of that, her feet at `feet`: how fast she goes, null once she is there, or has walked for as long as she may. */
export function stepGoing(now: Going, stand: Flat, feet: Vec3, dt: number): { next: Going; velocity: Flat | null } {
  // All the way to a corner: short of it she would cut it, and be held up by what it goes round.
  const way = now.way.length > 0 && Math.hypot(now.way[0]!.x - feet.x, now.way[0]!.z - feet.z) < 0.01 ? now.way.slice(1) : now.way;
  const to = way[0] ?? stand;
  const [dx, dz] = [to.x - feet.x, to.z - feet.z];
  const d = Math.hypot(dx, dz);
  const next = { way, walked: now.walked + dt };
  if ((way.length === 0 && d < 0.03) || next.walked > HOLDS.walk) return { next, velocity: null };
  const speed = Math.min(paced(STEP_SPEED), d / Math.max(dt, 1e-3));
  return { next, velocity: { x: (dx / d) * speed, z: (dz / d) * speed } };
}

/** How large somebody `height` metres tall is beside Elli. */
export const sizeOf = (height: number): number => height / body.height;
