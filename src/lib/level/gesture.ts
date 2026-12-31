// How Elli answers Interact with her body: one action for each press held, a turn, a short step and
// a reach towards what she acts on, and a hesitation that shows why she won't do something with what
// she carries. Pure, so it can be tested; the figure and the controller read it each frame. See
// ./README.md.

import { body, paced, sized, type Flat, type Vec3 } from "../traversal/body";
import type { Refused } from "../traversal/step";
import type { GestureKind, ObjectDef, ObjectState, WorldState } from "./contract";
import { REACH_HIGH, TIPTOE, tiptoeGain } from "./reach";
import { besideAt } from "./oneHand";
import { HELD_UP, spanOf, WORK, type Tool } from "./work";

/**
 * Presses that act once each, however long they are held: a key or a touch acts as it goes down,
 * and not again until it is let go. A key the browser repeats while held, or a second finger on a
 * button already held, does nothing.
 */
export interface PressGate {
  /** Whether a press from `source`, such as `KeyE` or `touch`, acts now. */
  down(source: string): boolean;
  up(source: string): void;
  /** Lets go of everything, as when the page loses focus. */
  clear(): void;
}

export function createPressGate(): PressGate {
  const held = new Set<string>();
  return {
    down(source) {
      if (held.has(source)) return false;
      held.add(source);
      return true;
    },
    up(source) {
      held.delete(source);
    },
    clear() {
      held.clear();
    },
  };
}

/**
 * Why Elli hesitates: carrying something that rules out a climb, pressing on into water too deep to
 * wade with her hands full (`swim`), moving along what she hangs from with them full (`along`), a
 * pull-up where there is no room or no safe place on top (`room`), or `keep`, refusing to put what she
 * carries down where it would be lost, as in water or over an edge.
 */
export type Refusal = Refused | "keep";

/**
 * What changes hands as she reaches: a thing she takes, which rests at `thing` until her hand gets
 * there, one she puts down or places, which goes from her hands to rest at `thing`, or one she gives
 * or spends, which goes from her hands towards `thing` and is gone.
 */
export interface Handover {
  way: "take" | "put" | "give";
  thing: Vec3;
  /** Its turn where it rests, in radians. */
  yaw: number;
  /** That it is the basket that hangs from her arm (./setDown.ts), which goes there by its handle in her left hand. */
  basket?: true;
}

/**
 * What her body is doing for Interact: reaching for what she acts on, at `at`, squatting `low` of the
 * way for it, or risen `toes` of the way onto her toes for it, with what changes hands, working at it
 * with her whole body (`Work`), or hesitating over what she carries, `t` seconds in. A hand that
 * `stays` is on it that much longer, in seconds.
 */
export type Gesture = { kind: "reach"; at: Vec3; t: number; low: number; toes?: number; stays?: number; hands: Handover | null } | Work | { kind: "hesitate"; why: Refusal; at: Vec3 | null; t: number };

/** She strikes, heaves, bores, eats, scoops, picks, knocks, shows her hem, beckons, hoists or lifts a latch at `at`, a point of the level, with `tool` in her hands or with nothing (./work.ts). */
export interface Work {
  kind: "work";
  how: GestureKind;
  at: Vec3;
  t: number;
  tool: Tool | null;
  hands: Handover | null;
  /** How far into it she was as she was asked to go on, where she straightens from how she then stood. */
  kept?: number;
  /** What she hoists by its end (./hoisting.ts), and that it is too high for her, so that she lets it down again. */
  hoists?: string;
  sinks?: true;
  /** The made thing that is in her hand as she eats, by its id. */
  bite?: string;
}

/**
 * The movements of Interact, as trial values. Where her hand goes to lies below `hip` above her feet,
 * she squats as far as it is low, fully at `ground`, and leans; at `hip` or above she only reaches.
 * Each movement takes `s` seconds, during which further presses wait, and her hand arrives `contact`
 * seconds in, when the thing changes hands and the interaction takes effect. A full squat lowers her
 * hips `depth` metres and leans her `lean` radians: stand-ins, posed by code, until clips replace them.
 * The heights and the depth are the grown Elli's, `sized` where they are used for Elli
 * (../traversal/body.ts); the times and the lean are anyone's.
 */
export const MOVE = {
  hip: 0.9,
  ground: 0.3,
  reach: { s: 0.45, contact: 0.15 },
  squat: { s: 0.8, contact: 0.35, depth: 0.38, lean: 0.95 },
  /** Setting down the basket from her arm, or taking it up. */
  sets: { s: 1.4, contact: 0.8 },
  takes: { s: 1.4, contact: 0.55 },
} as const;

/** How long a reach takes, during which further presses wait, and how long a hesitation shows, in seconds. */
export const REACH_S = MOVE.reach.s;
export const HESITATE_S = 1.2;

/** How far she squats for her hand to go to `at` with her feet at `feet`: 0 at her hips or above, 1 at the ground. */
export function squatFor(feet: Vec3, at: Vec3): number {
  const h = at.y - feet.y;
  const hip = sized(MOVE.hip);
  if (h >= hip - 1e-9) return 0;
  return Math.min(1, (hip - h) / (hip - sized(MOVE.ground)));
}

/**
 * How far onto her toes she rises for her hand to go to `at` with her feet at `feet`: 0 within her
 * flat-footed reach, 1 at the top of what her toes add, and in between for what lies between, though
 * never by less than `TIPTOE.least`, so that it shows.
 */
export function toesFor(feet: Vec3, at: Vec3): number {
  const gain = tiptoeGain();
  const over = at.y - feet.y - sized(REACH_HIGH);
  return gain > 0 && over > 1e-9 ? Math.min(1, Math.max(TIPTOE.least, over / gain)) : 0;
}

/**
 * A reach for `at`, as a press acts, with what changes hands. Standing, with her feet at `feet`, she
 * squats to take a thing from, or put it down at, a place below her hips, and rises on her toes for
 * anything above her flat-footed reach. Using something, or giving a thing away, is a reach.
 */
export function reachFor(at: Vec3, feet: Vec3 | null = null, hands: Handover | null = null): Gesture {
  const low = feet && (hands?.way === "take" || hands?.way === "put") ? squatFor(feet, at) : 0;
  const toes = feet ? toesFor(feet, at) : 0;
  return toes > 0 ? { kind: "reach", at, t: 0, low, toes, hands } : { kind: "reach", at, t: 0, low, hands };
}

/** Work at `at` as a press asks for it, with what changes hands: `tool` is what she strikes with. */
export function workFor(how: GestureKind, at: Vec3, tool: Tool | null = null, hands: Handover | null = null): Work {
  return { kind: "work", how, at, t: 0, tool, hands };
}

/** The movement a gesture for Interact makes: a squat for something low, else a reach, or the work's own. */
const movementOf = (g: { low: number; stays?: number; hands: Handover | null } | Work): { s: number; contact: number } => ("how" in g ? spanOf(g) : g.hands?.basket ? (g.hands.way === "put" ? MOVE.sets : MOVE.takes) : g.low > 0 ? MOVE.squat : g.stays ? { ...MOVE.reach, s: MOVE.reach.s + g.stays } : MOVE.reach);

/** Whether her hand arrives, so the thing changes hands, or her work takes effect, within the next `dt` seconds of `g`. */
export function handsMeet(g: Gesture | null, dt: number): boolean {
  if (g?.kind !== "reach" && g?.kind !== "work") return false;
  const { contact } = movementOf(g);
  return g.t < contact && g.t + dt >= contact;
}

const ease = (u: number) => {
  const v = Math.min(1, Math.max(0, u));
  return v * v * (3 - 2 * v);
};
const lerp = (a: Vec3, b: Vec3, u: number): Vec3 => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u });

/**
 * How far the thing that changes hands is in her hold as she reaches, from 0, where it rests, to 1:
 * one she takes rests where it is until her hand arrives, then comes up with her hand into her hold;
 * one she puts down goes with her hand from her hold to where it comes to rest, and stays there. Null
 * outside such a movement.
 */
export function handedWeight(g: Gesture | null): number | null {
  // What her work leaves in her hands comes up with them as she straightens. What it takes from them goes with the blow.
  if (g?.kind === "work") return g.hands?.way === "take" ? ease((g.t - spanOf(g).out) / (spanOf(g).s - spanOf(g).out)) : null;
  if (g?.kind !== "reach" || !g.hands || g.hands.basket) return null;
  const { s, contact } = movementOf(g);
  if (g.hands.way === "take") return g.t < contact ? 0 : ease((g.t - contact) / (s - contact));
  return g.t < contact ? 1 - ease(g.t / contact) : 0;
}

/**
 * Where the thing that changes hands is drawn (`handedWeight`), with her hold at `hold` (`heldAt`):
 * on the straight way between where it rests and her hold. Where it rests higher than she holds it,
 * as on a table above her hold, it is lifted beside her first and then goes across, and comes
 * off across before it comes down, so it goes over the edge of what it rests on and not through it.
 */
export function handedAt(g: Gesture | null, hold: Vec3): Vec3 | null {
  const w = handedWeight(g);
  if (w === null || !g || g.kind === "hesitate" || !g.hands) return null;
  const rest = g.hands.thing;
  if (g.hands.way === "give" || rest.y <= hold.y) return lerp(rest, hold, w);
  // From its rest, 0, to her hold, 1: across over the first part of the way, down over the last.
  const across = Math.min(1, w / LIFT_FIRST);
  const down = Math.max(0, (w - (1 - LIFT_FIRST)) / LIFT_FIRST);
  return { x: rest.x + (hold.x - rest.x) * across, y: rest.y + (hold.y - rest.y) * down, z: rest.z + (hold.z - rest.z) * across };
}

/** The share of a thing's way between a higher rest and her hold that it takes to go across, and to go up or down: they overlap in the middle. */
const LIFT_FIRST = 0.7;

/**
 * What changes hands between `before` and `after`, the world before and after an interaction whose
 * hand goes to `at`, her feet at `feet`: a thing taken from where it rests, or one put down where it
 * comes to rest, or, given or spent, held out towards `at`, no lower than her hold. Nothing when what
 * she carries stays the same.
 */
export function handover(before: WorldState, after: WorldState, at: Vec3, feet: Vec3): Handover | null {
  if (before.carrying === after.carrying) return null;
  const spot = (o: ObjectState | undefined) => (o && typeof o.place === "object" ? { x: o.place.x, y: o.place.y ?? 0, z: o.place.z } : null);
  const yaw = (o: ObjectState | undefined) => ((o?.yaw ?? 0) * Math.PI) / 180;
  if (after.carrying !== null) {
    const from = before.objects[after.carrying];
    const thing = spot(from);
    return thing && { way: "take", thing, yaw: yaw(from) };
  }
  const to = after.objects[before.carrying!];
  const thing = spot(to);
  return thing ? { way: "put", thing, yaw: yaw(to) } : { way: "give", thing: { ...at, y: Math.max(at.y, feet.y + sized(HOLD.height)) }, yaw: NaN };
}

/**
 * A hesitation over what she carries. Asked again for the same reason while it shows, as each frame
 * of a jump at an edge she can't catch with it, it holds its pose rather than starting over.
 */
export function hesitate(g: Gesture | null, why: Refusal, at: Vec3 | null = null): Gesture {
  if (g?.kind === "hesitate" && g.why === why) return { ...g, t: Math.min(g.t, 0.3) };
  return { kind: "hesitate", why, at, t: 0 };
}

/** The gesture `dt` seconds on, or null once it is over. */
export function stepGesture(g: Gesture | null, dt: number): Gesture | null {
  if (!g) return null;
  const t = g.t + dt;
  return t >= (g.kind === "hesitate" ? HESITATE_S : movementOf(g).s) ? null : { ...g, t };
}

/** Whom she waves in as she beckons: where the level says that they wait, `calls`, or else the companion who follows her by `after` and didn't in `before`, where they stand now. Null where there is none, as for somebody who only then comes. */
export function beckoned(before: WorldState, after: WorldState, stands: Readonly<Record<string, Flat | undefined>>, calls?: Flat): Flat | null {
  if (calls) return calls;
  const id = Object.keys(after.companions ?? {}).find((c) => after.companions![c]!.doing === "following" && before.companions?.[c]?.doing !== "following");
  return (id !== undefined && stands[id]) || null;
}

/** What a staged moment has her do where she stands (./moments.ts `doesIn`), `t` seconds in, and whether she goes on holding it. Nothing waits for it: she turns to what she is to face, and play goes on. */
export interface Doing {
  how: "hem" | "beckon";
  t: number;
  held: boolean;
}

/** What she does as a beat has her do `how`, or null, nothing of it any more: on from the same thing as a press began it, in `g`, and from how she held it when she lets go. A wave she is at from a press isn't begun again. */
export function doingNow(was: Doing | null, g: Gesture | null, how: Doing["how"] | null): Doing | null {
  if (how === "beckon") return g?.kind === "work" && g.how === "beckon" ? null : { how, t: 0, held: false };
  if (how === "hem") return was?.how === "hem" && was.held ? was : { how, t: g?.kind === "work" && g.how === "hem" ? g.t : 0, held: true };
  if (was?.how !== "hem" || !was.held) return was;
  return { ...was, held: false, t: was.t < WORK.hem.contact ? was.t : WORK.hem.out };
}

/** The same `dt` seconds on, or null once it is over. */
export function stepDoing(d: Doing | null, dt: number): Doing | null {
  if (!d) return null;
  const t = d.held ? Math.min(HELD_UP, d.t + dt) : d.t + dt;
  return t >= WORK[d.how].s ? null : { ...d, t };
}

/** Whether presses wait: while she reaches or works, one press is one action. */
export function busy(g: Gesture | null): boolean {
  return g?.kind === "reach" || g?.kind === "work";
}

/** Her work once the player asks her to go on: with its effect over, or her mouthful taken, she straightens at once, and before that she carries on. */
export function hurried(g: Gesture | null): Gesture | null {
  if (g?.kind !== "work") return g;
  const { contact, out, free } = spanOf(g);
  if (g.t < (free ?? contact) || g.t >= out) return g;
  return free === undefined ? { ...g, t: out } : { ...g, t: out, kept: g.t };
}

/** Rises from 0 to 1 over `rise` seconds, holds, and falls back to 0 by `end`. */
function envelope(t: number, rise: number, end: number): number {
  if (t <= 0 || t >= end) return 0;
  const fall = Math.min(rise * 1.5, end / 2);
  if (t < rise) return t / rise;
  if (t > end - fall) return (end - t) / fall;
  return 1;
}

/**
 * The pose a gesture asks for: how far her arm reaches towards its point, from 0 to 1, how far she
 * squats, from 0 to 1 (`MOVE.squat`), how high she lifts what she carries, from -1 (lowered, as if to
 * put it down) to 1 (raised above her shoulders), and where she looks: at
 * the point she reaches for, at what she carries, or at the spot she won't put it on. A reach and a
 * squat go down by the time her hand arrives, hold a moment and come back up.
 */
export interface GesturePose {
  reach: number;
  crouch: number;
  /** How far she is on her toes, from 0 to 1 (./reach.ts `TIPTOE`): up by the time her hand arrives, and down again with it. */
  toes: number;
  lift: number;
  /** How far she heaves herself up towards what she hangs from before she gives up, from 0 to 1. */
  heave: number;
  look: "point" | "held" | null;
}

export function gesturePose(g: Gesture | null): GesturePose {
  if (!g) return { reach: 0, crouch: 0, toes: 0, lift: 0, heave: 0, look: null };
  // Her work has a pose of its own (./work.ts). She keeps her eyes on what she works at.
  if (g.kind === "work") return { reach: 0, crouch: 0, toes: 0, lift: 0, heave: 0, look: "point" };
  // So has setting her basket down, or taking it up (./setDown.ts).
  if (g.kind === "reach" && g.hands?.basket) return { reach: 0, crouch: 0, toes: 0, lift: 0, heave: 0, look: "point" };
  if (g.kind === "reach") {
    const { s, contact } = movementOf(g);
    const k = envelope(g.t, contact, s);
    return { reach: k, crouch: k * g.low, toes: k * (g.toes ?? 0), lift: 0, heave: 0, look: "point" };
  }
  const k = envelope(g.t, 0.2, HESITATE_S);
  // Keeping it: she lowers it a little towards the ground, looks there, and draws it back. A climb,
  // or the deep she can't swim with it: she lifts it and looks at it.
  if (g.why === "keep") return { reach: 0, crouch: 0, toes: 0, lift: g.t < HESITATE_S / 2 ? -0.5 * k : 0, heave: 0, look: g.at ? "point" : "held" };
  // No way up from where she hangs: she looks up at what is over her, pulls, and sinks back.
  if (g.why === "room") return { reach: 0, crouch: 0, toes: 0, lift: 0, heave: envelope(g.t, 0.25, HESITATE_S * 0.6), look: g.at ? "point" : null };
  return { reach: 0, crouch: 0, toes: 0, lift: k, heave: 0, look: "held" };
}

/**
 * Where her hands hold what she carries: `height` above her feet and `out` ahead of her, the way she
 * faces, and `lift` higher at a lift of 1. The three lengths are the grown Elli's, `sized` for Elli
 * (`heldAt`). She never swims with it, so there is no hold for the water.
 */
export const HOLD = { height: 0.93, out: 0.3, lift: 0.75 } as const;

/** What she carries, as her hold reads it: how tall it is, and how far it reaches from its middle ahead of her and to each side, in metres. */
export interface CarriedThing {
  height: number;
  depth: number;
  width: number;
  /** Where her palms go on it, in its own space, where that isn't its sides (./contract.ts `ObjectDef.hands`). */
  hands?: ObjectDef["hands"];
  /** Held by her side in one hand, by its handle (./oneHand.ts). */
  haft?: ObjectDef["haft"];
}

/**
 * How Elli, smaller than the grown Elli, carries, as trial values: the grown Elli's own lengths,
 * `sized` for her. The things she carries keep their size while she is smaller, so at the grown
 * Elli's hold a basket would cover her face. So the top of what she carries comes no
 * higher than her `collar`, a tall thing lower, in front of her tummy or her thighs, its base never
 * below `low`, above her knees. Its near side stays `clear` of her middle, ahead of her tummy and of
 * her thighs as she walks, with its middle no further ahead than `far`. Her hands hold its sides, no
 * further apart than `wide`, towards its near side, as low on it as her arms reach: `arm` long, from
 * shoulders `shoulder.height` up and `shoulder.half` to each side. On a handle, her palms go where it
 * says, so her wrists are `palm` above and behind that. For her: collar 0.89 m, low 0.43 m,
 * clear 0.11 m, far 0.31 m, an arm of 0.33 m from shoulders 0.87 m up.
 */
export const CARRY = { collar: 1.28, low: 0.62, clear: 0.16, far: 0.45, wide: 0.33, arm: 0.47, palm: { up: 0.02, back: 0.08 }, shoulder: { height: 1.26, half: 0.145 } } as const;

/**
 * How high above her feet she holds the base of `thing`, and how far ahead of her its middle. A body
 * the grown Elli's size holds everything at `HOLD`, and so does anyone with nothing said of what
 * she carries. Elli, smaller, carries lower what would hide her face (`CARRY`).
 */
export function holdOf(thing: CarriedThing | null = null): { height: number; out: number } {
  const waist = sized(HOLD.height);
  const out = sized(HOLD.out);
  if (!thing || body.scale >= 1) return { height: waist, out };
  return {
    height: Math.max(sized(CARRY.low), Math.min(waist, sized(CARRY.collar) - thing.height)),
    out: Math.min(sized(CARRY.far), Math.max(out, sized(CARRY.clear) + thing.depth)),
  };
}

/**
 * Where her hands hold what she carries, with her feet at `feet`, facing `yaw` (0 faces +z, a
 * quarter turn +x) and lifted `lift`, from -0.5, lowered, to 1, raised: in front of her, turned with
 * her, so it is never behind her back. It is the place of the thing's base (`holdOf`). Raised, it goes
 * as high as the grown Elli's hold would for her size, however low she carries it. Only where it is
 * drawn and where her arms and eyes go: what she reaches and where she puts it down are her body's.
 * What has a handle is by her right side instead, and is drawn in that hand (./oneHand.ts): this is
 * where its head is, near enough, for her eyes and for whoever would stand there.
 */
export function heldAt(feet: Vec3, yaw: number, lift: number, thing: CarriedThing | null = null): Vec3 {
  if (thing?.haft) return besideAt(feet, yaw, lift);
  const hold = holdOf(thing);
  const rise = lift > 0 ? sized(HOLD.lift) + (sized(HOLD.height) - hold.height) : sized(HOLD.lift);
  return { x: feet.x + Math.sin(yaw) * hold.out, y: feet.y + hold.height + rise * lift, z: feet.z + Math.cos(yaw) * hold.out };
}

/**
 * Where each hand holds `thing`, its base at `hold` and she facing `yaw`: on its two sides, towards
 * its near side, as low on it as her arms reach from her shoulders, `feet` being where she stands
 * (`CARRY`), or on its handle where it says (`hands`). Null for the grown Elli, whose hands go to her
 * hold as they always have, and for what she has in one hand.
 */
export function gripsAt(hold: Vec3, feet: Vec3, yaw: number, thing: CarriedThing | null): { l: Vec3; r: Vec3 } | null {
  if (!thing || thing.haft || body.scale >= 1) return null;
  if (thing.hands) {
    const [ahead, across] = [{ x: Math.sin(yaw), z: Math.cos(yaw) }, { x: Math.cos(yaw), z: -Math.sin(yaw) }];
    const wrist = ([x, y, z]: readonly [number, number, number]): Vec3 => {
      const near = z - sized(CARRY.palm.back);
      return { x: hold.x + across.x * x + ahead.x * near, y: hold.y + y + sized(CARRY.palm.up), z: hold.z + across.z * x + ahead.z * near };
    };
    return { l: wrist(thing.hands.l), r: wrist(thing.hands.r) };
  }
  const side = Math.min(thing.width, sized(CARRY.wide));
  // How far ahead of her the grips are, and how far below her shoulders her arms then reach.
  const out = Math.hypot(hold.x - feet.x, hold.z - feet.z);
  const ahead = Math.max(0, out - thing.depth * 0.6);
  const reach = sized(CARRY.arm) * 0.97;
  const drop = Math.sqrt(Math.max(0, reach * reach - (side - sized(CARRY.shoulder.half)) ** 2 - ahead ** 2));
  const y = Math.min(hold.y + thing.height, Math.max(hold.y + sized(0.03), feet.y + sized(CARRY.shoulder.height) - drop));
  const middle = { x: hold.x - Math.sin(yaw) * (out - ahead), z: hold.z - Math.cos(yaw) * (out - ahead) };
  // Her left is +x when she faces +z.
  const across = { x: Math.cos(yaw) * side, z: -Math.sin(yaw) * side };
  return { l: { x: middle.x + across.x, y, z: middle.z + across.z }, r: { x: middle.x - across.x, y, z: middle.z - across.z } };
}

/**
 * How she holds an open book to read it, as trial values, the lengths the grown Elli's and `sized` for
 * her: its base `height` above her feet and `out` ahead of her, its far edge tilted up `tilt` radians
 * towards her face. Each of its halves stands up `splay` radians towards its outer edge, as the made
 * book's do (../made/things/book.ts), and a hand lies flat under each: her wrist `side` of the way out
 * from its gutter and `near` from its middle towards its foot, and `under` the board by her palm's
 * thickness. She turns `aside` radians from facing the camera, so that her bowed face, the pages and the book's
 * outline all show, from above and from the side.
 */
export const READING = { height: 1.05, out: 0.38, tilt: 0.55, side: 0.82, near: 0.138, under: 0.022, splay: 0.16, aside: 1.15 } as const;

/**
 * How a hand lies under a book held open: the way its fingers go, the way its palm faces, the way out
 * past the edge that its thumb comes round, all in world space, and how far it has gone there from
 * hanging loose, from 0 to 1.
 */
export interface Palm {
  along: Vec3;
  up: Vec3;
  out: Vec3;
  weight: number;
}

/**
 * Where an open book is as she reads it, `raised` of the way up from `hold`, where she would carry it,
 * how far it is tilted, and where her hands hold it, from `grips`, where they hold what she carries.
 */
export function readAt(hold: Vec3, grips: { l: Vec3; r: Vec3 } | null, feet: Vec3, yaw: number, raised: number, thing: CarriedThing): { hold: Vec3; tilt: number; grips: { l: Vec3; r: Vec3 } | null; palms: { l: Palm; r: Palm } } {
  const [ahead, across] = [{ x: Math.sin(yaw), z: Math.cos(yaw) }, { x: Math.cos(yaw), z: -Math.sin(yaw) }];
  const out = sized(READING.out);
  const at = lerp(hold, { x: feet.x + ahead.x * out, y: feet.y + sized(READING.height), z: feet.z + ahead.z * out }, raised);
  const tilt = READING.tilt * raised;
  // The way up the tilted page, and the way the whole book faces.
  const along: Vec3 = { x: ahead.x * Math.cos(tilt), y: Math.sin(tilt), z: ahead.z * Math.cos(tilt) };
  const faces: Vec3 = { x: -ahead.x * Math.sin(tilt), y: Math.cos(tilt), z: -ahead.z * Math.sin(tilt) };
  // Each half stands up a little towards its outer edge, and a hand lies flat against it from below.
  const [flat, rise] = [Math.cos(READING.splay), Math.sin(READING.splay)];
  const palm = (side: 1 | -1): Palm => ({
    along,
    up: { x: faces.x * flat - across.x * side * rise, y: faces.y * flat, z: faces.z * flat - across.z * side * rise },
    out: { x: across.x * side * flat + faces.x * rise, y: faces.y * rise, z: across.z * side * flat + faces.z * rise },
    weight: raised,
  });
  // Her wrist: by the near corner, under the board by the thickness of her palm.
  const wrist = ({ up, out: to }: Palm): Vec3 => {
    const [far, near, under] = [thing.width * READING.side, READING.near, sized(READING.under)];
    return { x: at.x + to.x * far - along.x * near - up.x * under, y: at.y + to.y * far - along.y * near - up.y * under, z: at.z + to.z * far - along.z * near - up.z * under };
  };
  const palms = { l: palm(1), r: palm(-1) };
  return { hold: at, tilt, grips: grips && { l: lerp(grips.l, wrist(palms.l), raised), r: lerp(grips.r, wrist(palms.r), raised) }, palms };
}

/** The way she turns to read, seen from a camera that stands `towards` her on the ground: aside from it by `READING.aside`, on the side nearer the way she faces, `yaw`. */
export function readingWay(towards: Flat, yaw: number): Flat {
  const camera = Math.atan2(towards.x, towards.z);
  const off = Math.atan2(Math.sin(yaw - camera), Math.cos(yaw - camera));
  const to = camera + (off < 0 ? -READING.aside : READING.aside);
  return { x: Math.sin(to), z: Math.cos(to) };
}

/**
 * A short approach after a press: a turn to `face`, and a step to `to` if one is safe. It lasts at
 * most `left` seconds, and any movement the player asks for ends it.
 */
export interface Approach {
  to: Flat | null;
  face: Flat;
  left: number;
}

/** How long an approach may last, and how fast its step goes, in metres a second: the grown Elli's, `paced` for Elli. */
export const APPROACH_S = 0.5;
export const STEP_SPEED = 1.4;

/** An approach from `feet` towards `target`, stepping to `to` if a step is safe (./reach.ts `stepToward`). */
export function approach(feet: Flat, target: Flat, to: Flat | null): Approach {
  const dx = target.x - feet.x;
  const dz = target.z - feet.z;
  const d = Math.hypot(dx, dz);
  return { to, face: d < 1e-3 ? { x: 0, z: 0 } : { x: dx / d, z: dz / d }, left: APPROACH_S };
}

/** Somewhere further off she walks all the way to before her hands do anything: the approach, and how long before its hand arrives the gesture then begins, in seconds. */
export function walkUp(feet: Flat, target: Flat, to: Flat): { approach: Approach; before: number } {
  const before = Math.hypot(to.x - feet.x, to.z - feet.z) / paced(STEP_SPEED);
  return { approach: { ...approach(to, target, to), left: APPROACH_S + before }, before };
}

/**
 * One frame of an approach, her feet at `feet`: the velocity on the ground that steps her on without
 * passing its end, the way to face, and the approach that is left, or null once it is done.
 */
export function stepApproach(a: Approach, feet: Flat, dt: number): { velocity: Flat; face: Flat | null; next: Approach | null } {
  const face = a.face.x === 0 && a.face.z === 0 ? null : a.face;
  const left = a.left - dt;
  let to = a.to;
  let velocity = { x: 0, z: 0 };
  if (to) {
    const dx = to.x - feet.x;
    const dz = to.z - feet.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.03) to = null;
    else {
      const speed = Math.min(paced(STEP_SPEED), d / Math.max(dt, 1e-3));
      velocity = { x: (dx / d) * speed, z: (dz / d) * speed };
    }
  }
  return { velocity, face, next: left > 0 ? { ...a, to, left } : null };
}
