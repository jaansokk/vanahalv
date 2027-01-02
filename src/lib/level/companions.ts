// The figures that go with Elli: where each walks, waits and steps aside. A follower keeps to the way
// she came, about a metre behind her or the one before it, at her walk or run. It is a body like any
// character's, so it never passes through her, another or anything solid, and it keeps out of her
// way: off her lane in a side view, and aside for her everywhere. One that falls behind hurries, and
// one left far behind walks in again from just outside the frame, never while the player can see it.
// Who is present, and who waits where, is the world's (./state.ts); where followers are between
// checkpoints is only play's, and never saved. Pure, so it can be tested. See ./README.md, Companions.

import type { Quaternion } from "three";
import { SPEED } from "../locomotion";
import { body, paced, type Flat, type Vec3 } from "../traversal/body";
import { iceAt } from "../traversal/ice";
import { terrainOf } from "../traversal/terrain";
import { facing, go, shareOf, stand, turnsOf, type Turns } from "../turning";
import { BODY, elliParts, heldUp, nearest, type Part, type Post } from "./bodies";
import type { CompanionDef, CompanionState, Id, LeapDef, LevelModule, LevelState, Place, SeatDef, Spot } from "./contract";
import { figurePost, groundOf, laneAt, laneRoom, onHerLane, spotsAround, WALKS, walksStraight, wayRound, type Ground } from "./ground";
import { alongWith, leanOf, lyingAt, type Way } from "./gliding";
import { inFrame, type Camera } from "./guidance";
import type { HoldNow, Short } from "./holding";
import type { Clearing, Melting } from "./melting";
import { groundDistance, locationAt } from "./place";
import { SIT, toSeat } from "./sitting";
import type { LevelEvent, Stands } from "./state";

/** How companions keep with Elli, as trial values in metres, metres a second and seconds. */
export const COMPANIONS = Object.freeze({
  /** How far behind Elli, and behind one another, they walk. */
  apart: 1,
  /** How much further she gets before one that stands sets off after her. */
  slack: 0.35,
  /** One more than this behind its place hurries at this speed until it is back in it. */
  behind: 2,
  hurry: 4,
  /** The fastest one that only walks ever goes: a brisk walk. */
  brisk: 1.8,
  /** One further than this from her, and out of the frame for so long, walks in again from just outside the frame. */
  far: 10,
  lost: 2,
  /** How far beyond touching her one keeps as it steps aside. */
  aside: 0.05,
  /** How near its place one that waits stands. */
  there: 0.08,
  /** One on its way to where it waits stands where it has got to after so long without coming nearer, or once it has looked for a way round more often than this. */
  gives: 1.2,
  tries: 3,
  /** How far one that stands and waits is moved, as out of Elli's way, before it sets off for its place again. */
  moved: 0.12,
  /** How far from its place one still is beside it, having made way for Elli: it lets her stand there. */
  beside: 1.2,
  /** How far Elli has gone from where she stood in the only way of one that gave up, at the most, before it tries again. */
  again: 1,
  /** How long one looks for no other way round after it has looked. */
  rest: 1.5,
  /** How long one waits for the place it comes in at to clear, before it walks in from out of sight instead. */
  door: 6,
  /** How long one takes to show where it comes in. */
  appear: 0.35,
  /** The longest step of play they take at once, as movers do. */
  step: 1 / 20,
});

/** A companion's height, in metres, unless the level gives one. */
export const COMPANION_HEIGHT = 1.6;

/** A companion where it is now. */
export interface Walker extends Vec3 {
  id: Id;
  /** The way it faces, in degrees as an object's yaw: 0 faces +z, 90 faces +x. */
  yaw: number;
  /** How it turns, for one that is an animal (../turning.ts): how fast, how far its head looks round, and whether it steps round on the spot. */
  spin: number;
  look: number;
  turning: boolean;
  /** How fast it goes, in m/s, for how it moves. */
  speed: number;
  doing: "following" | "waiting";
  /** How much of it shows, from 0 to 1, as it comes in or vanishes. */
  shown: number;
  /** How far along the way Elli came it is, in metres, and how far along it was when it last stood on it. */
  arc: number;
  trod: number;
  /** Whether it is on its way to its place, and whether it hurries there. */
  keeping: boolean;
  hurries: boolean;
  /** Where it waits. */
  to: Spot | null;
  /** Where it has come to stand as it waits: at its place, or as near as it got. */
  stands?: Spot;
  /** Where Elli stood in its only way to its place as it gave up, if she did: it tries again once she has gone from there. */
  barred?: Flat;
  /** Its way to where it waits: how far it has left to go, for how long it has come no nearer, more than nearer, how often it has found a way round, and whether it is without one: it hasn't looked yet, or there was none when it last did. */
  tries?: { left: number; late: number; plans: number; none: boolean };
  /** For how long it has been far from Elli and out of the frame. */
  lost: number;
  /** For how long something has kept it from going on, the way round it goes, and how long it looks for no other. */
  stuck: number;
  path: Vec3[];
  rest: number;
  /** Which way it last went round something. */
  veer: 1 | -1;
  /** Where it walks first, to leave the way it came in by clear for the next. */
  off: Spot | null;
  /** Where it was going when it found no way there: it stands until it is to go somewhere else, or has stood a while. */
  noWay: Spot | null;
  /** What a staged moment has it do (./moments.ts). */
  walk?: {
    to: Spot;
    run: boolean;
    /** Whether the beat waits for it to get there. */
    waited?: boolean;
    /** The nearest to it so far, and for how long it has come no nearer: then it goes past the others as if they weren't there (`PASSES`). */
    least?: number;
    late?: number;
  };
  leap?: { from: Vec3; by: LeapDef; seconds: number; at: number };
  vanish?: { seconds: number; at: number };
  /** What glides along with it on it: that one's way and how it is turned, and where it was itself as that set off, what it sat on and faced. */
  ride?: { from: Vec3; way: Way; turned: number; seconds: number; at: number; sit?: SeatDef; face?: Spot };
  /** How what it lies on has tilted it, as a turn in the world. */
  tilt?: Quaternion;
  /** What it has hold of with both hands, and how (./holding.ts), and how far short it was of its place there as it took hold. */
  holds?: { now: HoldNow; short: Short };
  /** One of its movements that it does where it stands. Under a failure and an ending too. */
  does?: string;
  /** How far it has turned to water (./melting.ts). Under a failure too. */
  clear?: Clearing;
  melt?: Melting;
  face?: Spot;
  /** What it sits on once it has walked where it goes. Only its figure sits: it stands there for everything else. Under an ending too. */
  sit?: SeatDef;
  /** How far its figure is from where it stands, on its seat or on the way to it or back. It goes nowhere until it is back, or its figure would cut across whatever stands by the seat. */
  seatward?: Flat;
}

/** A point of the way Elli came, `s` metres along it. */
interface Crumb extends Vec3 {
  s: number;
}

/** One that has come back and isn't in the level yet: until where it comes in is clear, or out of the player's sight. */
interface Coming {
  id: Id;
  from: Spot | null;
  waited: number;
  rest: number;
}

/** The companions in the level, and the way Elli came. Only play knows it: it is never saved. */
export interface Company {
  walkers: readonly Walker[];
  /** The followers in file, nearest Elli first. */
  file: readonly Id[];
  coming: readonly Coming[];
  trail: readonly Crumb[];
  /** Whether Elli last walked or ran. */
  runs: boolean;
}

/** What companions keep to as they walk: the level as play shows it, Elli, the bodies that move by their own rules, and what the player sees. */
export interface Around {
  state: LevelState;
  elli: {
    feet: Vec3;
    /** The way her movement asks to go and how fast, whether or not something stops her. */
    going: Flat;
    /** Where she holds what she carries, if anything. */
    held: Vec3 | null;
    /** Whether she stands on the ground. */
    ground: boolean;
  };
  others: readonly Part[];
  /** Whether any of a figure `height` tall standing at `at` is in the frame. */
  seen: (at: Vec3, height: number) => boolean;
}

export const NO_COMPANY: Company = Object.freeze({ walkers: Object.freeze([]), file: Object.freeze([]), coming: Object.freeze([]), trail: Object.freeze([]), runs: false }) as Company;

/** The share of the frame, from the middle to its edges, one must be out of to be out of sight: a little past them, so no shadow or sleeve shows. */
const FRAME = 1.08;

const DEG = 180 / Math.PI;

const turnsIn = new WeakMap<LevelModule, Map<Id, Turns | null>>();

/** How companion `id` turns, or null where it isn't an animal of the library. */
export function companionTurns(module: LevelModule, id: Id): Turns | null {
  let of = turnsIn.get(module);
  if (!of) turnsIn.set(module, (of = new Map((module.companions ?? []).map((c) => [c.id, turnsOf(c.asset, heightOf(c))]))));
  return of.get(id) ?? null;
}

const heightOf = (def: CompanionDef | undefined): number => def?.height ?? COMPANION_HEIGHT;

/** How tall the companion `id` is. */
export const heightIn = (module: LevelModule, id: Id): number => heightOf(module.companions?.find((c) => c.id === id));

/** Whether whoever has their feet at `at` stands or walks on ice. */
export const onIce = (module: LevelModule, at: Vec3): boolean => iceAt(terrainOf(module).ice, at) !== null;

/** Whether companion `id` only walks, however far behind it is (./contract.ts `CompanionDef.walks`). */
export const onlyWalks = (module: LevelModule, id: Id): boolean => module.companions?.find((c) => c.id === id)?.walks === true;

const tallest = (module: LevelModule): number => Math.max(...(module.companions ?? []).map(heightOf));
/** How deep the companion `id` wades, or without one the one of them that wades least. */
const wadesIn = (module: LevelModule, id?: Id): number => Math.min(...(module.companions ?? []).filter((c) => id === undefined || c.id === id).map((c) => c.wades ?? WALKS.wade));

/** The ground as all of the level's companions walk it. */
export const companyGround = (module: LevelModule, state: LevelState): Ground => groundOf(module, state, tallest(module), wadesIn(module));

/** The companions' bodies where they stand, for what keeps clear of them. One that has vanished has none. */
export function companyParts(module: LevelModule, company: Company, except?: Id): Post[] {
  return company.walkers.filter((w) => w.id !== except && !gone(w)).map((w) => figurePost(w.id, bodyAt(w), heightIn(module, w.id)));
}

/** Whether `camera` frames any of a figure `height` tall standing at `at`, or nearly does: its feet, its middle, its head or its sides. */
export function figureInFrame(camera: Camera, at: Vec3, height: number): boolean {
  const r = BODY.figure;
  for (const y of [0, height / 2, height]) {
    for (const [dx, dz] of [
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ] as const) {
      if (inFrame(camera, { x: at.x + dx, y: at.y + y, z: at.z + dz }, FRAME)) return true;
    }
  }
  return false;
}

/**
 * For how long one that a staged moment waits for (`BeatDef.waits`) lets the others keep it from getting
 * any nearer to where it walks, in seconds. A moment has only so long, and five round one bench can stand
 * in each other's way for good. Then it goes through them, which hardly shows among so many.
 */
const PASSES = 0.6;
const passes = (w: Walker | undefined): boolean => (w?.walk?.late ?? 0) > PASSES;

/** Whether one has vanished or run away as water in a staged moment, when nothing of it is left in the level. Its clock, summed over frames, may come a hair short of its end. */
export const gone = (w: Walker): boolean => [w.vanish, w.melt].some((x) => x !== undefined && x.at >= x.seconds - 1e-6);

/** Whether a figure `height` tall can be put at `p` now: nothing that stands still is there, as a door shut since, and none of `taken` is nearer than `gap`. */
export function freeAt(ground: Ground, p: Vec3, height: number, taken: readonly Part[], gap = 0): boolean {
  const post = [figurePost("@", p, height)];
  return !taken.some((t) => nearest(post, t) < gap) && !ground.way(p.y).some((o) => nearest(post, o) < 0);
}

/** Where each companion in the level stands, for one told to wait there (./state.ts `Stands`). */
export function standsOf(module: LevelModule, company: Company): Stands {
  return Object.fromEntries(company.walkers.map((w) => [w.id, placeOf(module, w)]));
}

function placeOf(module: LevelModule, w: Vec3): Place {
  const location = locationAt(module.locations, w) ?? module.locations[0]!.id;
  const at = { location, x: Math.round(w.x * 1000) / 1000, z: Math.round(w.z * 1000) / 1000 };
  return Math.abs(w.y) < 0.05 ? at : { ...at, y: Math.round(w.y * 1000) / 1000 };
}

const newWalker = (id: Id, at: Vec3, yaw: number, doing: Walker["doing"], to: Spot | null, shown: number): Walker => ({
  id,
  x: at.x,
  y: at.y,
  z: at.z,
  ...facing(yaw),
  speed: 0,
  doing,
  shown,
  arc: -Infinity,
  trod: -Infinity,
  keeping: false,
  hurries: false,
  to,
  lost: 0,
  stuck: 0,
  path: [],
  rest: 0,
  veer: 1,
  off: null,
  noWay: null,
});

/** Whether `w` sits or lies where it waits, so it neither steps aside nor is moved. */
const stays = (w: Walker): boolean => w.doing === "waiting" && (w.sit !== undefined || w.does !== undefined);

/**
 * Where the body of `w` is, for everybody else: where it stands, and for one that stays seated on its
 * seat, where it is seen. Its place before the seat is free ground then.
 */
export const bodyAt = (w: Walker): Vec3 => (stays(w) && w.sit && !w.walk ? { x: w.sit.x, y: w.y, z: w.sit.z } : w);

/** Whether `w` has got up, but isn't back yet where it stands. */
const rises = (w: Walker): boolean => w.seatward !== undefined && (!w.sit || w.walk !== undefined);

/** `w.seatward` `dt` seconds on, as its figure steps (./sitting.ts `stepSeated`). */
function stepSeatward(w: Walker, height: number, dt: number): Flat | undefined {
  const sits = w.sit && !w.walk;
  if (!sits && !w.seatward) return undefined;
  const [now, to] = [w.seatward ?? { x: 0, z: 0 }, sits ? toSeat(w.sit!, w, height) : { x: 0, z: 0 }];
  const far = Math.hypot(to.x - now.x, to.z - now.z);
  const share = far < 1e-4 ? 1 : Math.min(1, (SIT.step * dt) / far);
  return !sits && share === 1 ? undefined : { x: now.x + (to.x - now.x) * share, z: now.z + (to.z - now.z) * share };
}

/** How far from its place one may be and still sit down, or do there what it does. */
const BY_ITS_PLACE = 0.5;

/** `w` as `told` has it stay, once it is at its place: seated or doing what it does there, and facing that way. */
function staying(w: Walker, told: CompanionState | undefined): Walker {
  const as = told?.doing === "waiting" && (!told.place || groundDistance(w, told.place) < BY_ITS_PLACE) ? told.stays : undefined;
  if (!as && !w.sit && !w.does && !w.clear) return w;
  const yaw = as?.sit?.yaw ?? as?.yaw;
  const far = yaw === undefined ? undefined : { x: w.x + 100 * Math.sin((yaw * Math.PI) / 180), z: w.z + 100 * Math.cos((yaw * Math.PI) / 180) };
  return { ...w, sit: as?.sit, does: as?.does, face: far, clear: undefined };
}

/** One a staged moment brings in at `at`, facing `towards`: fading in as it comes. */
export const enterWalker = (id: Id, at: Vec3, towards: Spot): Walker => newWalker(id, at, yawTo(at, towards), "following", null, 0);

const yawTo = (from: Spot, to: Spot): number => (((Math.atan2(to.x - from.x, to.z - from.z) * 180) / Math.PI) + 360) % 360;

/** The way back from checkpoint `id`: towards the one before it in the level's order, or towards -x from the first. */
function backFrom(module: LevelModule, at: Spot, id: Id): Flat {
  const i = module.checkpoints.findIndex((c) => c.id === id);
  const before = module.checkpoints[i - 1]?.at;
  const d = before ? groundDistance(before, at) : 0;
  return before && d > 0.5 ? { x: (before.x - at.x) / d, z: (before.z - at.z) / d } : { x: -1, z: 0 };
}

/**
 * Where each of `ids` stands beside Elli at `at`, put there as play starts or restarts at
 * checkpoint `restart`: on ground each could walk to her from, off her lane, clear of `others` and of
 * one another, about a metre apart and rather behind her than ahead. One there is no room for is left out.
 */
export function placesBeside(module: LevelModule, state: LevelState, at: Place, restart: Id, ids: readonly Id[], others: readonly Part[] = []): Map<Id, Vec3> {
  const places = new Map<Id, Vec3>();
  if (ids.length === 0) return places;
  const ground = companyGround(module, state);
  const feet: Vec3 = { x: at.x, y: at.y ?? 0, z: at.z };
  const back = backFrom(module, at, restart);
  // In a side view, behind her lane, where they never hide her.
  const lane = laneAt(module, at, at.location);
  const spots: Vec3[] = [];
  for (const s of spotsAround(ground, feet, ids.length * COMPANIONS.apart + 3)) {
    if (!onHerLane(module, s, at.location)) spots.push({ x: s.x, y: s.y, z: s.z });
  }
  const taken: Part[] = [...elliParts(feet), ...others];
  ids.forEach((id, i) => {
    const height = heightIn(module, id);
    let best: Vec3 | null = null;
    let least = Infinity;
    for (const s of spots) {
      const d = groundDistance(s, at);
      // A place in file behind her costs nothing. One ahead of her costs as much as three metres.
      const ahead = d === 0 ? 1 : (1 - ((s.x - at.x) * back.x + (s.z - at.z) * back.z) / d) / 2;
      const cost = Math.abs(d - (i + 1) * COMPANIONS.apart) + 3 * ahead + (lane !== null && s.z > lane.center ? 1.5 : 0);
      if (cost >= least) continue;
      const post = [figurePost(id, s, height)];
      if (taken.some((t) => nearest(post, t) < BODY.gap)) continue;
      best = s;
      least = cost;
    }
    if (!best) return;
    places.set(id, best);
    taken.push(figurePost(id, best, height));
  });
  return places;
}

/**
 * The company as play starts or restarts with Elli at `at`, checkpoint `restart`'s place or outside
 * a closed room: exactly those the world has present, each once. One that waits at a place stands
 * there, and the rest stand by her. One there is no room for walks in when there is.
 */
export function gather(module: LevelModule, state: LevelState, at: Place, restart: Id, others: readonly Part[] = []): Company {
  const world = state.world.companions;
  if (!module.companions?.length || !world) return NO_COMPANY;
  const feet: Vec3 = { x: at.x, y: at.y ?? 0, z: at.z };
  const present = module.companions.filter((c) => world[c.id] && world[c.id]!.doing !== "away");
  const ground = companyGround(module, state);
  const walkers: Walker[] = [];
  const beside: Id[] = [];
  const taken: Part[] = [...elliParts(feet), ...others];
  for (const c of present) {
    const s = world[c.id]!;
    const y = s.doing === "waiting" && s.place ? ground.foot(s.place.x, s.place.z, s.place.y ?? 0) : null;
    const spot = y === null ? null : { x: s.place!.x, y, z: s.place!.z };
    // Its waiting place, unless Elli or something else stands there now: then beside her, and it walks there.
    if (!spot || !freeAt(ground, spot, heightOf(c), taken)) {
      beside.push(c.id);
      continue;
    }
    const w = staying(newWalker(c.id, spot, s.stays?.sit?.yaw ?? s.stays?.yaw ?? yawTo(spot, at), "waiting", s.place!, 1), s);
    // One that stays seated is on its seat already.
    if (w.sit) w.seatward = toSeat(w.sit, w, heightOf(c));
    walkers.push(w);
    taken.push(figurePost(c.id, bodyAt(w), heightOf(c)));
  }
  const places = placesBeside(module, state, at, restart, beside, taken.slice(1));
  for (const [id, spot] of places) {
    const s = world[id]!;
    walkers.push(newWalker(id, spot, yawTo(spot, at), s.doing === "waiting" ? "waiting" : "following", s.doing === "waiting" ? (s.place ?? spot) : null, 1));
  }
  const coming = beside.filter((id) => !places.has(id)).map((id) => ({ id, from: null, waited: 0, rest: 0 }));
  return { walkers, file: [...places.keys()].filter((id) => world[id]!.doing === "following"), coming, trail: [{ ...feet, s: 0 }], runs: false };
}

/** The company once a step's `events` have told who left, and who came back and where they come in. */
export function join(company: Company, events: readonly LevelEvent[]): Company {
  let { coming, walkers } = company;
  for (const e of events) {
    if (e.kind === "left") {
      coming = coming.filter((c) => c.id !== e.companion);
      walkers = walkers.filter((w) => w.id !== e.companion);
    }
    // One a staged moment has already brought in stays where it stands.
    if (e.kind !== "joined" || walkers.some((w) => w.id === e.companion && !gone(w))) continue;
    coming = [...coming.filter((c) => c.id !== e.companion), { id: e.companion, from: e.from ?? null, waited: 0, rest: 0 }];
  }
  if (coming === company.coming && walkers === company.walkers) return company;
  return { ...company, coming, walkers, file: company.file.filter((id) => walkers.some((w) => w.id === id)) };
}

/** How far Elli has come along her way, in metres. */
const lengthOf = (trail: readonly Crumb[]): number => trail[trail.length - 1]?.s ?? 0;

/** The point `s` metres along the way she came, its first point before it. */
function pointAt(trail: readonly Crumb[], s: number): Vec3 {
  let hi = trail.length - 1;
  if (s >= trail[hi]!.s) return trail[hi]!;
  if (s <= trail[0]!.s) return trail[0]!;
  let lo = 0;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (trail[mid]!.s <= s) lo = mid;
    else hi = mid;
  }
  const a = trail[lo]!;
  const b = trail[hi]!;
  const k = b.s === a.s ? 0 : (s - a.s) / (b.s - a.s);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
}

/** How near the way she came one must be to be on it: as far as it walks off her lane, and a little. */
const ON_TRAIL = WALKS.lane + 0.45;
const CRUMB = 0.25;
/** How long a stretch of her way with no room for one that follows has to be for it to go round. */
const CLOSED = 1;
/** How much of the way she came is kept, in metres. */
const TRAIL = 60;
/** How far she goes in one frame before she has been put somewhere, not walked. */
const PUT = 1.5;

/** The way she came with her feet now at `feet`. */
function trod(trail: readonly Crumb[], feet: Vec3): readonly Crumb[] {
  const last = trail[trail.length - 1];
  if (!last || groundDistance(last, feet) > PUT) return [{ ...feet, s: 0 }];
  const settled = trail[trail.length - 2];
  const s = last.s + groundDistance(last, feet);
  // The last crumb goes with her until she is a step from the one before it.
  if (settled && last.s - settled.s < CRUMB) {
    const next = { ...feet, s: settled.s + groundDistance(settled, feet) };
    return [...trail.slice(0, -1), next];
  }
  if (s === last.s) return trail;
  const kept = s - trail[0]!.s > TRAIL ? trail.slice(1) : trail;
  return [...kept, { ...feet, s }];
}

/**
 * Notes how far along the way she came `w` is: the latest part of it by which it stands, so a way she
 * has doubled back over is never walked twice. One off it counts by how far from her it stands.
 */
function follows(trail: readonly Crumb[], w: Walker): void {
  for (let i = trail.length - 1; i >= 0 && trail[i]!.s >= w.trod; i--) {
    let d = groundDistance(trail[i]!, w);
    if (d > ON_TRAIL || Math.abs(trail[i]!.y - w.y) > 0.8) continue;
    // Back to the nearest point of that part.
    let near = i;
    for (let j = i - 1; j >= 0; j--) {
      const e = groundDistance(trail[j]!, w);
      if (e >= d) break;
      d = e;
      near = j;
    }
    // And between it and the next, or before the way's beginning.
    const a = trail[near]!;
    const b = trail[near + 1];
    const past = b && b.s > a.s ? ((w.x - a.x) * (b.x - a.x) + (w.z - a.z) * (b.z - a.z)) / (b.s - a.s) : 0;
    w.arc = w.trod = Math.max(a.s + (near === 0 ? past : Math.max(0, past)), w.trod);
    return;
  }
  w.arc = lengthOf(trail) - groundDistance(trail[trail.length - 1]!, w);
}

/** A place to come in at, and how far along the way she came it is, if it is by it. */
interface OnHerWay extends Vec3 {
  s?: number;
}

/** From where on the way she came counts for one that comes in at `at`: the part it was found by, or none, so it goes straight to its place. */
const lastPassed = (trail: readonly Crumb[], at: OnHerWay): number => (at.s === undefined ? lengthOf(trail) : at.s - ON_TRAIL);

/** How far before Elli one may cross her lane, and half as far behind her; and how wide a turn's way onto the lane is, either side, when one starts to be led behind it. */
const CROSSES = 2;
const LED = 2;

/** How near before her a wall turns her way along it, in metres. */
const NEAR_WALL = 0.08;

/** The angles one tries as it goes round something, in radians, nearest its way first: each still brings it nearer where it goes, so it never paces to and fro. */
const TURNS = [0, 0.35, 0.8, 1.25];

/** Which way one makes way, as a direction, and how far in one step at most. */
interface Aim {
  x: number;
  z: number;
  by: number;
}

/** How far `w` still has to walk to `goal`, by the way round it has found if it goes one. */
function leftOf(w: Walker, goal: Spot): number {
  let [left, at]: [number, Spot] = [0, w];
  for (const p of w.path) [left, at] = [left + groundDistance(at, p), p];
  return left + groundDistance(at, goal);
}

/** One step of the whole company, its walkers drafts to change. */
class Stepping {
  readonly walkers: Walker[];
  readonly ground: Ground;
  readonly elli: Post[];
  readonly feet: Vec3;
  /** Where each was as the step began, for the way it faces and its gait, and how far it has gone since. */
  readonly from = new Map<Id, Spot>();
  readonly went = new Map<Id, number>();
  /** The way she goes: as she asks to, or where a wall stops her, along it. */
  readonly way: Flat;
  /** Which way each animal means to go in this step, in degrees. */
  readonly heads = new Map<Id, number>();
  /** Who makes way for Elli in this step, themselves or for another that does, and which way: nothing else moves them in it. */
  readonly aside = new Map<Id, Aim>();
  /** Whether anyone has looked for a way round in this step: one at a time, since it takes a while. */
  planned = false;

  constructor(
    readonly module: LevelModule,
    company: Company,
    readonly around: Around,
    readonly trail: readonly Crumb[],
    readonly dt: number,
  ) {
    // With clocks of their own, so the company it steps from stays as it is.
    this.walkers = company.walkers.map((w) => ({ ...w, leap: w.leap && { ...w.leap }, vanish: w.vanish && { ...w.vanish }, clear: w.clear && { ...w.clear }, ride: w.ride && { ...w.ride }, melt: w.melt && { ...w.melt } }));
    this.ground = companyGround(module, around.state);
    this.feet = around.elli.feet;
    this.elli = elliParts(this.feet, around.elli.held);
    this.way = this.along(around.elli.going);
    for (const w of this.walkers) this.from.set(w.id, { x: w.x, z: w.z });
  }

  /** `going` without what a wall or two just before Elli keep her from, as she slides along them. */
  along(going: Flat): Flat {
    const solids = this.ground.way(this.feet.y);
    const at = (dx: number, dz: number) => elliParts({ x: this.feet.x + dx, y: this.feet.y, z: this.feet.z + dz });
    let way = going;
    for (let i = 0; i < 2; i++) {
      const pace = Math.hypot(way.x, way.z);
      if (pace < 0.1) return way;
      const wall = heldUp(this.elli, at((way.x / pace) * NEAR_WALL, (way.z / pace) * NEAR_WALL), solids, 0);
      if (!wall) return way;
      // Straight away from the wall, by how much further each way takes her from it.
      const d = nearest(this.elli, wall);
      const nx = nearest(at(0.01, 0), wall) - d;
      const nz = nearest(at(0, 0.01), wall) - d;
      const n = Math.hypot(nx, nz);
      const into = n > 1e-6 ? (way.x * nx + way.z * nz) / n : 0;
      if (into >= 0) return way;
      way = { x: way.x - (into * nx) / n, z: way.z - (into * nz) / n };
    }
    return way;
  }

  height(id: Id): number {
    return heightIn(this.module, id);
  }

  /** The ground as `w` finds its way over it, by its own height and as deep as it wades: a child goes through a door that is too low for the tallest of them. */
  groundOf(w: Walker): Ground {
    return groundOf(this.module, this.around.state, this.height(w.id), wadesIn(this.module, w.id));
  }

  /** The fastest `id` ever goes, in m/s. */
  most(id: Id): number {
    return onlyWalks(this.module, id) ? COMPANIONS.brisk : COMPANIONS.hurry;
  }

  post(w: Vec3 & { id: Id }): Post {
    return figurePost(w.id, w, this.height(w.id));
  }

  /** Another's body, on its seat if it stays there. */
  bodyOf(w: Walker): Post {
    return this.post({ ...bodyAt(w), id: w.id });
  }

  /** Everyone but `id`: Elli, the movers and the other companions. */
  bodies(id: Id): Part[] {
    const past = passes(this.walkers.find((w) => w.id === id));
    return [...this.elli, ...this.around.others, ...(past ? [] : this.walkers.filter((o) => o.id !== id && !gone(o)).map((o) => this.bodyOf(o)))];
  }

  private here: Id | null = null;
  /** Where she is. */
  location(): Id {
    return (this.here ??= locationAt(this.module.locations, this.feet) ?? this.module.locations[0]!.id);
  }

  onLane(p: Spot): boolean {
    return onHerLane(this.module, p, this.location());
  }

  /** Whether `p` may be walked over: not on her lane where she is, nor where she comes. */
  readonly passable = (p: Spot): boolean => {
    if (!this.onLane(p)) return true;
    const { going } = this.around.elli;
    const comes = (p.x - this.feet.x) * going.x + (p.z - this.feet.z) * going.z > 0.1;
    return groundDistance(p, this.feet) > (comes ? CROSSES : CROSSES / 2);
  };

  /** Whether a figure could stand at `p` now, clear of every body and of everything that stands still. */
  clear(id: Id, p: Vec3): boolean {
    return freeAt(this.ground, p, this.height(id), this.bodies(id), BODY.gap);
  }

  /** Moves `w` to (x, z) if it can stand there and nothing is in its way. `crosses` lets it cross her lane away from her. `shoves` is how many others in its way, one before the next, it makes give way (`shove`). */
  go(w: Walker, x: number, z: number, crosses: boolean, shoves = 0): boolean {
    // However many make it give way in one step, it goes no faster than it hurries.
    const sum = (this.went.get(w.id) ?? 0) + Math.hypot(x - w.x, z - w.z);
    if (sum > this.most(w.id) * this.dt * 1.1) return false;
    const y = this.ground.foot(x, z, w.y);
    if (y === null) return false;
    const next = { id: w.id, x, y, z };
    if (this.onLane(next) && !(crosses && this.passable(next))) {
      const lane = laneAt(this.module, next, this.location())!;
      if (Math.abs(z - lane.center) < Math.abs(w.z - lane.center) - 1e-9) return false;
    }
    const now = [this.post(w)];
    const then = [this.post(next)];
    if (heldUp(now, then, this.ground.near(Math.max(w.y, y), x, z), WALKS.wall)) return false;
    const held = heldUp(now, then, this.bodies(w.id));
    if (held) {
      const other = shoves > 0 ? this.walkers.find((o) => o.id === held.id && !gone(o)) : undefined;
      // One that has come to where it waits stands: two on their way past it would push it to and fro.
      if (!other || (w.doing === "waiting" && other.stands) || !this.shove(other, x - w.x, z - w.z, shoves - 1) || heldUp(now, then, this.bodies(w.id))) return false;
    }
    w.x = x;
    w.y = y;
    w.z = z;
    this.went.set(w.id, sum);
    return true;
  }

  /** Makes `w` give way to one that comes by (dx, dz), to a side of it, unless it already makes way for Elli. */
  shove(w: Walker, dx: number, dz: number, shoves: number): boolean {
    if (this.aside.has(w.id)) return false;
    const len = Math.hypot(dx, dz) * 1.05 + 1e-4;
    const yaw = Math.atan2(dx, dz);
    for (const turn of [1.4, -1.4, 0.7, -0.7]) {
      if (this.go(w, w.x + Math.sin(yaw + turn) * len, w.z + Math.cos(yaw + turn) * len, true, shoves)) return true;
    }
    return false;
  }

  /** Walks `w` straight towards `goal`, going round what is just before it. Whether it moved. */
  toward(w: Walker, goal: Spot, speed: number, dt: number, crosses: boolean): boolean {
    const d = groundDistance(w, goal);
    // Over ice nobody goes faster than at a walk, and only Elli glides.
    const len = Math.min((onIce(this.module, w) ? Math.min(speed, paced(SPEED.walk)) : speed) * dt, d);
    if (len < 1e-5) return false;
    const yaw = Math.atan2(goal.x - w.x, goal.z - w.z);
    const turns = companionTurns(this.module, w.id);
    if (turns && d > 0.3) {
      // An animal goes the way it faces, so round an arc, once it nearly faces its goal.
      const [a, by] = [w.yaw / DEG, len * shareOf(w.yaw, yaw * DEG, turns)];
      if (by > 0 && this.go(w, w.x + Math.sin(a) * by, w.z + Math.cos(a) * by, crosses)) {
        this.heads.set(w.id, yaw * DEG);
        w.stuck = Math.max(0, w.stuck - dt);
        return true;
      }
    }
    // Kept from going on for a while, it has another that stands in its way make room.
    const shoves = w.stuck > 0.3 ? 2 : 0;
    for (const turn of TURNS) {
      for (const side of turn === 0 ? [1] : [w.veer, -w.veer]) {
        const a = yaw + turn * side;
        const share = turns ? shareOf(w.yaw, a * DEG, turns) : 1;
        if (share === 0 ? !this.could(w, a, len, crosses) : !this.go(w, w.x + Math.sin(a) * len * share, w.z + Math.cos(a) * len * share, crosses, shoves)) continue;
        if (turns) this.heads.set(w.id, a * DEG);
        // It steps round to go that way first.
        if (share === 0) return false;
        if (turn !== 0) w.veer = side as 1 | -1;
        // Along something rather than towards the goal is little headway.
        w.stuck = turn > 1 ? w.stuck + dt : Math.max(0, w.stuck - dt);
        return true;
      }
    }
    w.stuck += dt;
    return false;
  }

  /** Whether `w` could go `len` metres that way, which it doesn't yet face. */
  could(w: Walker, a: number, len: number, crosses: boolean): boolean {
    const { x, y, z } = w;
    const went = this.went.get(w.id) ?? 0;
    const free = this.go(w, x + Math.sin(a) * len, z + Math.cos(a) * len, crosses);
    Object.assign(w, { x, y, z });
    this.went.set(w.id, went);
    return free;
  }

  /** Walks `w` to `goal`, looking for a way round when something keeps it from going on. Whether it moved. */
  walk(w: Walker, goal: Spot, speed: number, dt: number): boolean {
    if (w.noWay && (w.rest <= 0 || groundDistance(w.noWay, goal) > 1)) w.noWay = null;
    if (w.noWay) return false;
    while (w.path.length > 0 && groundDistance(w.path[0]!, w) < 0.15) w.path = w.path.slice(1);
    const lane = laneAt(this.module, goal, this.location());
    // Its place may be over her lane from it, as where the ground behind it ends.
    const over = lane !== null && lane.half < laneRoom() && (goal.z - lane.center) * (w.z - lane.center) < 0;
    const moved = this.toward(w, w.path[0] ?? goal, speed, dt, over || w.path.length > 0);
    if (w.stuck > 0.5) this.plan(w, goal);
    return moved;
  }

  /** Looks for a way for `w` to `goal` round everything that stands still. Without one it stands a while. */
  plan(w: Walker, goal: Spot): void {
    if (w.rest > 0 || this.planned) return;
    this.planned = true;
    w.rest = COMPANIONS.rest;
    w.stuck = 0;
    const others = passes(w) ? [] : this.walkers.filter((o) => o.id !== w.id && !gone(o) && o.speed < 0.1).map((o) => this.bodyOf(o));
    const round = (still: readonly Post[], to: Spot = goal, near?: number) => wayRound(this.groundOf(w), w, to, (p) => this.passable(p) && !still.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + BODY.figure + BODY.gap), near);
    // Round the others too if it can. Where they stand in the only way it goes through them, and they
    // make room as it comes, or a few who each wait for the next to move would stand there for good.
    const found = round([this.elli[0]!, ...others]) ?? (others.length > 0 ? round([this.elli[0]!]) : null) ?? this.toHer(w, round) ?? this.besideHer(w, goal, round);
    // As good as there, it only has the last bit to go.
    w.path = found && found.length === 0 ? [{ x: goal.x, y: w.y, z: goal.z }] : (found ?? []);
    w.noWay = found ? null : { x: goal.x, z: goal.z };
  }

  /** The way straight to Elli for one that follows her and has none to where her way goes on, as where she squeezed through and now stands in the only way round. Null where there is none to beside her either, or it is there. */
  toHer(w: Walker, round: (still: readonly Post[], to: Spot, near: number) => Vec3[] | null): Vec3[] | null {
    if (w.doing !== "following" || groundDistance(w, this.feet) < COMPANIONS.apart + COMPANIONS.slack) return null;
    const way = round([this.elli[0]!], this.feet, COMPANIONS.apart);
    // Beside her, and not behind a wall that she stands by.
    return way?.length && walksStraight(this.groundOf(w), way.at(-1)!, this.feet) ? way : null;
  }

  /**
   * The way to beside Elli for one sent to wait on the very spot where she stands: round a wall or in
   * at a door to her, as far as she lets it, and not only to where it first found its place taken.
   * Null where she isn't in that place, and where it is beside her already or can't get there.
   */
  besideHer(w: Walker, goal: Spot, round: (still: readonly Post[], to: Spot, near: number) => Vec3[] | null): Vec3[] | null {
    const near = laneRoom() + WALKS.grid;
    if (w.doing !== "waiting" || w.walk || groundDistance(goal, this.feet) >= near || groundDistance(w, goal) <= near) return null;
    const way = round([this.elli[0]!], goal, near);
    // Not behind a wall that she stands by.
    return way?.length && walksStraight(this.groundOf(w), way.at(-1)!, this.feet) ? way : null;
  }

  /**
   * `p`, or in a side view off her lane beside it: behind the lane, where it never hides her, or
   * before it where it can't stand behind, or while it is there already and too near her to cross.
   * Through a turn onto a lane it is led behind the lane as she is led onto it. Null where there is
   * no ground for it on either side.
   */
  beside(w: Walker, p: Vec3): Vec3 | null {
    const lane = laneAt(this.module, p, this.location());
    if (!lane || lane.half >= LED) return p;
    const at = (z: number): Vec3 | null => {
      const y = this.ground.room(p.x, z, p.y);
      return y === null ? null : { x: p.x, y, z };
    };
    const behind = lane.center - WALKS.lane;
    if (lane.half >= laneRoom()) return at(p.z + ((behind - p.z) * (LED - lane.half)) / (LED - laneRoom())) ?? p;
    const stays = w.z - lane.center > laneRoom() - 0.05 && !this.passable({ x: w.x, z: lane.center });
    const sides = stays ? [WALKS.lane, -WALKS.lane] : [-WALKS.lane, WALKS.lane];
    return at(lane.center + sides[0]!) ?? at(lane.center + sides[1]!);
  }

  /**
   * Has everyone in Elli's way make way: first who must, and which way, those before her and then
   * those who stand where these are to go; and then the last of them first, so each finds the room
   * it needs. So a whole file backs out of a passage before her, round its corners too.
   */
  makeWay(dt: number): void {
    const { going } = this.around.elli;
    const pace = Math.hypot(going.x, going.z);
    const far = (id: Id) => Math.min(Math.max(2.2, 1.3 * pace), this.most(id)) * dt;
    for (const w of this.walkers) {
      const aim = gone(w) || stays(w) || rises(w) ? null : this.outOfHerWay(w, far(w.id));
      if (aim) this.aside.set(w.id, aim);
    }
    // The nearest to her first, each time again, as a Map keeps what is added while it is gone through.
    for (const [id, aim] of this.aside) {
      const w = this.walkers.find((o) => o.id === id)!;
      for (const o of this.walkers) {
        if (this.aside.has(o.id) || gone(o) || stays(o) || rises(o)) continue;
        const ahead = (o.x - w.x) * aim.x + (o.z - w.z) * aim.z;
        const off = Math.abs((o.z - w.z) * aim.x - (o.x - w.x) * aim.z);
        if (ahead > 0 && ahead < 2 * BODY.figure + 0.4 && off < 2 * BODY.figure + BODY.gap) this.aside.set(o.id, { ...this.wayFrom(o, w), by: far(o.id) });
      }
    }
    for (const [id, aim] of [...this.aside].reverse()) {
      const w = this.walkers.find((o) => o.id === id)!;
      // Along a wall it is against, if not straight.
      for (const turn of [0, 0.35, -0.35, 0.8, -0.8]) {
        const x = aim.x * Math.cos(turn) - aim.z * Math.sin(turn);
        const z = aim.x * Math.sin(turn) + aim.z * Math.cos(turn);
        if (this.go(w, w.x + x * aim.by, w.z + z * aim.by, true)) break;
      }
    }
  }

  /**
   * Which way `w` goes if Elli is coming at it or stands against it, at most `far` metres: to the
   * side of her way it is already on, or over it to the other where there is no room, or away from
   * her until there is. Null where it isn't in her way.
   */
  outOfHerWay(w: Walker, far: number): Aim | null {
    const going = this.way;
    const room = laneRoom() + COMPANIONS.aside;
    const rx = w.x - this.feet.x;
    const rz = w.z - this.feet.z;
    const pace = Math.hypot(going.x, going.z);
    if (pace < 0.1) return null;
    // Over her head or under her feet, it is not in her way.
    if (this.feet.y > w.y + this.height(w.id) || w.y > this.feet.y + body.height) return null;
    const ux = going.x / pace;
    const uz = going.z / pace;
    const ahead = rx * ux + rz * uz;
    // How far to the side of her way it is, the side (-uz, ux) counted as more than 0.
    const off = -rx * uz + rz * ux;
    if (ahead < -0.15 || ahead > room + 0.6 * pace || Math.abs(off) >= room) return null;
    const near = off < 0 ? -1 : 1;
    const fits = (side: number) => {
      const by = room + 0.02 - off * side;
      const p = { x: w.x - uz * side * by, z: w.z + ux * side * by };
      return this.ground.room(p.x, p.z, w.y) !== null && !this.onLane(p);
    };
    const side = fits(near) ? near : fits(-near) && ahead > room ? -near : 0;
    if (side !== 0) return { x: -uz * side, z: ux * side, by: Math.min(far, room + 0.02 - off * side) };
    return { ...this.wayFrom(w, this.feet), by: far };
  }

  /** The way `w` goes to get away from `from` where there is no room to a side: the most open, and of those the one furthest from it, so on round a corner. */
  wayFrom(w: Walker, from: Spot): { x: number; z: number } {
    const d = Math.hypot(w.x - from.x, w.z - from.z) || 1;
    const ax = (w.x - from.x) / d;
    const az = (w.z - from.z) / d;
    let best = { x: ax, z: az };
    let most = -Infinity;
    for (let i = 0; i < 16; i++) {
      const x = Math.sin((i * Math.PI) / 8);
      const z = Math.cos((i * Math.PI) / 8);
      const away = x * ax + z * az;
      if (away < -0.1) continue;
      let open = 0;
      while (open < 5 && this.ground.room(w.x + x * 0.15 * (open + 1), w.z + z * 0.15 * (open + 1), w.y) !== null) open++;
      const worth = open / 5 + 0.5 * away;
      if (worth <= most) continue;
      most = worth;
      best = { x, z };
    }
    return best;
  }

  /** The nearest ground out of the player's sight that one could walk to Elli from: on the way she came if there is any, `s` metres along it. */
  outOfSight(id: Id): OnHerWay | null {
    if (!this.around.elli.ground) return null;
    const height = this.height(id);
    const fits = (p: Vec3) => !this.onLane(p) && !this.around.seen(p, height) && this.clear(id, p);
    const total = lengthOf(this.trail);
    let y = this.feet.y;
    const w = { ...newWalker(id, this.feet, 0, "following", null, 1), z: this.feet.z };
    for (let s = total; s > this.trail[0]!.s; s -= CRUMB) {
      const p = pointAt(this.trail, s);
      const at = this.ground.foot(p.x, p.z, y);
      // As far back as it could follow her from, not over a ditch she jumped.
      if (at === null) break;
      y = at;
      const b = this.beside(w, { x: p.x, y, z: p.z });
      if (!b) continue;
      const by = this.ground.room(b.x, b.z, b.y);
      if (by !== null && fits({ x: b.x, y: by, z: b.z })) return { x: b.x, y: by, z: b.z, s };
    }
    // Or anywhere it can walk to her from, in a side view behind her lane if it can.
    let before: Vec3 | null = null;
    for (const p of spotsAround(this.ground, this.feet, 2 * COMPANIONS.far)) {
      if (!fits(p)) continue;
      const lane = laneAt(this.module, p, this.location());
      if (!lane || p.z < lane.center) return { x: p.x, y: p.y, z: p.z };
      before ??= { x: p.x, y: p.y, z: p.z };
    }
    return before;
  }

  /** Where one that comes in at a door goes to leave it clear: a little way from it, on her side, where nobody stands or is going. */
  offTheDoor(w: Walker): Spot | null {
    let best: Spot | null = null;
    let least = Infinity;
    for (const p of spotsAround(this.ground, w, 3.5)) {
      const d = groundDistance(p, w);
      if (d < 1.2 || this.onLane(p) || !this.clear(w.id, p)) continue;
      if (this.walkers.some((o) => o.id !== w.id && [o.off, o.to].some((t) => t && groundDistance(t, p) < 0.8))) continue;
      const cost = d + 0.5 * Math.abs(groundDistance(p, this.feet) - 1.2);
      if (cost >= least) continue;
      best = { x: p.x, z: p.z };
      least = cost;
    }
    return best;
  }

  /** Follows Elli as `place`th in file, from 0, at `pace` m/s. */
  follow(w: Walker, place: number, pace: number, dt: number): void {
    const behindHer = (place + 1) * COMPANIONS.apart;
    const goal = lengthOf(this.trail) - behindHer;
    this.cutsAcross(w, goal);
    const behind = goal - w.arc;
    const away = groundDistance(w, this.feet);
    // Left well behind, it may be near her and yet have a wall, a hedge or a stone between them: then she
    // isn't about, however near she is.
    const about = behind <= COMPANIONS.behind || away > behindHer + COMPANIONS.slack || walksStraight(this.groundOf(w), w, this.feet);
    // It waits while she is about, as when she doubles back, and sets off once she has gone on.
    if (!w.keeping && behind > COMPANIONS.slack && (away > behindHer + COMPANIONS.slack || !about)) w.keeping = true;
    if (behind <= 0.03 || (about && away < behindHer - 0.25)) w.keeping = false;
    if (behind > COMPANIONS.behind) w.hurries = true;
    else if (behind < 0.3) w.hurries = false;
    if (w.keeping || (w.off && groundDistance(w, w.off) <= COMPANIONS.there)) w.off = null;
    if (w.off) {
      this.walk(w, w.off, paced(SPEED.walk), dt);
      return;
    }
    if (!w.keeping) {
      w.hurries = false;
      w.path = [];
      w.stuck = 0;
      return;
    }
    const most = this.most(w.id);
    const speed = (w.hurries ? most : Math.min(pace, most)) * Math.min(1, Math.max(0.25, behind / 0.25));
    // Along the way she came, or from off it straight to its place.
    const [next, near] = this.nextFor(w, goal);
    // It sets off round a passage too narrow for it as soon as it knows, and not from its mouth, where
    // they would all stand in each other's way.
    const beyond = this.beyond(w, goal);
    if (beyond && w.path.length === 0) this.plan(w, beyond);
    if (w.path.length > 0) this.walk(w, beyond ?? next ?? w.path[w.path.length - 1]!, speed, dt);
    else if (next && near) this.walk(w, next, speed, dt);
    // Where she jumped, climbed or swam there is nothing for it to walk on, and where she squeezed
    // through it doesn't fit: it goes round to where the way goes on if there is a way, or stands there.
    else if (next && !this.barred(w, next)) this.plan(w, next);
  }

  /** Where she has gone a long way round and come by again, it doesn't walk the round after her but goes straight to its place, `goal` metres along her way. */
  cutsAcross(w: Walker, goal: number): void {
    if (w.arc !== w.trod || goal - w.arc < COMPANIONS.behind) return;
    const place = pointAt(this.trail, goal);
    if (goal - w.arc < 2 * groundDistance(w, place) + COMPANIONS.apart || laneAt(this.module, w, this.location()) || !walksStraight(this.groundOf(w), w, place)) return;
    w.trod = goal;
    follows(this.trail, w);
  }

  /**
   * Where `w` goes next on its way to its place, `goal` metres along the way she came, and whether
   * that is the very next part of the way: the first part of it on from `w` with room for a body, and
   * from off that way its place. Where its place has no room, as in a passage only she fits through,
   * it is the next that has on her side of it, so it doesn't wait at the wrong end, or else the last
   * before it. Null where there is none, so `w` is as near as it gets.
   */
  nextFor(w: Walker, goal: number): [next: Vec3 | null, near: boolean] {
    const first = this.trail[0]!.s;
    // Up to where she stands, as she may have stopped just short of the way out.
    const last = Math.max(goal, lengthOf(this.trail));
    const on = w.arc === w.trod;
    const from = on ? Math.min(goal, w.arc + 0.7) : goal;
    for (let s = from; s <= last; s = s < goal ? Math.min(goal, this.crumb(s + 1e-3)) : this.crumb(s + 1e-3)) {
      const p = this.roomBy(w, pointAt(this.trail, s));
      // Where it stands already, at the mouth of such a passage, is no way on. Nor is where it found no way to.
      if (p && (s === goal || (groundDistance(p, w) > COMPANIONS.there && (on || !this.barred(w, p))))) return [p, s < from + 0.5];
    }
    if (on) return [null, false];
    for (let s = goal; ; s = this.crumb(s - CRUMB)) {
      const p = this.roomBy(w, pointAt(this.trail, s));
      if (p) return [p, s > goal - 0.5];
      if (s <= first) return [null, false];
    }
  }

  /** Where the way she came goes on for `w` after a stretch with no room for it, if it comes to one before its place, `goal`. */
  beyond(w: Walker, goal: number): Vec3 | null {
    if (w.arc !== w.trod) return null;
    const last = lengthOf(this.trail);
    let open = w.arc;
    for (let s = this.crumb(w.arc + 1e-3); s <= last && open < goal; s += CRUMB) {
      const p = this.roomBy(w, pointAt(this.trail, s));
      if (p && s - open > CLOSED) return p;
      if (p) open = s;
    }
    return null;
  }

  /** The first crumb at or after `s`. From crumb to crumb, the same places are looked at again and again and are known already. */
  crumb(s: number): number {
    const first = this.trail[0]!.s;
    return first + Math.ceil((s - first) / CRUMB - 1e-6) * CRUMB;
  }

  /** Whether `w` has just looked for a way to about `p` and found none. */
  barred(w: Walker, p: Spot): boolean {
    return w.noWay !== null && w.rest > 0 && groundDistance(w.noWay, p) < 1;
  }

  /**
   * `p` on the way she came, off her lane, or the nearest to it with room for a body: she is slighter
   * than they are, so she goes closer by a wall or an edge, and through where they can't.
   */
  roomBy(w: Walker, p: Vec3): Vec3 | null {
    const b = this.beside(w, p);
    if (!b) return null;
    const room = (x: number, z: number): Vec3 | null => {
      const y = this.ground.room(x, z, b.y);
      return y === null || this.onLane({ x, z }) ? null : { x, y, z };
    };
    const y = this.ground.room(b.x, b.z, b.y);
    if (y !== null) return { x: b.x, y, z: b.z };
    for (const far of [0.15, 0.3, 0.45, 0.6]) {
      let best: Vec3 | null = null;
      for (let i = 0; i < 16; i++) {
        const at = room(b.x + far * Math.sin((i * Math.PI) / 8), b.z + far * Math.cos((i * Math.PI) / 8));
        // On the side it comes from.
        if (at && (!best || groundDistance(at, w) < groundDistance(best, w))) best = at;
      }
      if (best) return best;
    }
    return null;
  }

  /** Moves one on that has been far from Elli and out of the frame for a while to just outside the frame, to walk in. */
  catchUp(w: Walker, dt: number): void {
    const far = groundDistance(w, this.feet) > COMPANIONS.far && !this.around.seen(w, this.height(w.id));
    w.lost = far ? w.lost + dt : 0;
    if (w.lost < COMPANIONS.lost || this.planned) return;
    this.planned = true;
    // Looked for once a second until there is somewhere.
    w.lost -= 1;
    const at = this.outOfSight(w.id);
    if (!at || groundDistance(at, this.feet) >= groundDistance(w, this.feet)) return;
    // Never back along her way, however near her that is as the crow flies: it may be on its way round something there.
    if (at.s !== undefined && at.s <= w.trod) return;
    this.put(w, at);
  }

  put(w: Walker, at: OnHerWay): void {
    w.x = at.x;
    w.y = at.y;
    w.z = at.z;
    Object.assign(w, facing(yawTo(at, this.feet)));
    // On the way she came last, never on an older part of it that passes by there, which leads away from her.
    w.trod = lastPassed(this.trail, at);
    follows(this.trail, w);
    w.path = [];
    w.stuck = 0;
    w.lost = 0;
    w.noWay = null;
    this.from.set(w.id, { x: w.x, z: w.z });
  }

  /** Goes to where it waits, and back there once Elli has let it. */
  wait(w: Walker, dt: number): void {
    if (!w.to) w.to = { x: w.x, y: w.y, z: w.z };
    if (w.stands && groundDistance(w, w.stands) <= COMPANIONS.moved && !this.cleared(w)) return;
    w.stands = w.barred = undefined;
    // Not back into her way while she stands on its place, once it has made way for her. From further off it comes as near as it can.
    const off = groundDistance(w, w.to);
    if (!w.tries && off > COMPANIONS.there && off < COMPANIONS.beside && groundDistance(w.to, this.feet) < laneRoom() + 0.1) return;
    let { left: was, late, plans, none } = w.tries ?? { left: Infinity, late: 0, plans: 0, none: true };
    // Where others already stand between it and its place, it would push them about for good, and they it.
    const there = groundDistance(w, w.to) <= COMPANIONS.there;
    // Without a way it looks once more before it gives up: Elli may have gone on since it found none, as from a doorway.
    if (!there && none && late > COMPANIONS.gives && plans <= COMPANIONS.tries) {
      if (this.planned) return;
      w.rest = 0;
      this.plan(w, w.to);
      none = w.noWay !== null;
      if (!none) [was, late, plans] = [Infinity, 0, plans + 1];
    }
    if (there || late > COMPANIONS.gives || plans > COMPANIONS.tries) {
      Object.assign(w, { stands: { x: w.x, z: w.z }, barred: !there && this.bars(w, w.to) ? { x: this.feet.x, z: this.feet.z } : undefined, tries: undefined, path: [], stuck: 0, keeping: false, noWay: null });
      return;
    }
    const { path } = w;
    this.walk(w, w.to, paced(SPEED.walk), dt);
    const planned = w.path !== path && w.path.length > 0 && w.path[w.path.length - 1] !== path[path.length - 1];
    const left = leftOf(w, w.to);
    // A step round something may lead away for a while. To and fro is no headway.
    const nearer = was - left > 0.3 * paced(SPEED.walk) * dt;
    none = w.noWay !== null || (none && !planned);
    w.tries = planned ? { left, late: 0, plans: plans + 1, none } : { left, late: Math.max(0, late + (nearer ? -dt / 2 : dt)), plans, none };
  }

  /** Whether Elli, who stood in its only way as `w` gave up, has gone from there: far enough, or only a step or two, as from a doorway to beside it, where she leaves it room. */
  cleared(w: Walker): boolean {
    const gone = w.barred ? groundDistance(w.barred, this.feet) : 0;
    if (gone > COMPANIONS.again) return true;
    if (gone < COMPANIONS.moved || w.rest > 0 || this.planned) return false;
    // To look for that takes as long as to look for a way.
    this.planned = true;
    w.rest = COMPANIONS.rest;
    return !this.bars(w, w.to!);
  }

  /** Whether it is Elli who keeps `w` from `goal`, as in a doorway: there is a way, but not with her where she stands. */
  bars(w: Walker, goal: Spot): boolean {
    const ways = (still: readonly Post[]) => wayRound(this.groundOf(w), w, goal, (p) => this.passable(p) && !still.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + BODY.figure + BODY.gap));
    return ways([this.elli[0]!]) === null && ways([]) !== null;
  }

  /** What a staged moment has `w` do, `dt` seconds on. */
  perform(w: Walker, dt: number): void {
    if (w.ride) {
      // Where what it is on has got to, through whatever is in the way.
      const { from, way, turned, seconds, sit, face } = w.ride;
      w.ride.at = Math.min(seconds, w.ride.at + dt);
      const now = lyingAt(way, w.ride.at / seconds);
      const to = alongWith(from, way.from, now, turned);
      const by = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
      const along = <T extends Spot>(p: T): T => ({ ...p, x: p.x + by.x, z: p.z + by.z, ...(p.y !== undefined && { y: p.y + by.y }) });
      Object.assign(w, to, { tilt: now.tilt && leanOf(now.tilt, turned) }, sit && { sit: along(sit) }, face && { face: along(face) });
    } else if (w.leap) {
      const l = w.leap;
      const was = l.at / l.seconds;
      l.at = Math.min(l.seconds, l.at + dt);
      const u = l.at / l.seconds;
      // On from where it is, so one that something held up in the air never makes up for it in a hop.
      const next = { id: w.id, x: w.x + l.by.x * (u - was), y: w.y, z: w.z + l.by.z * (u - was) };
      const top = l.from.y + 4 * (l.by.height ?? 0.6) * u * (1 - u) - (l.by.fall ?? 0) * u * u;
      const under = this.ground.foot(next.x, next.z, Math.max(l.from.y, w.y));
      next.y = Math.max(top, under ?? -Infinity);
      const now = [this.post(w)];
      const goes = (to: typeof next) => !heldUp(now, [this.post(to)], [...this.ground.way(to.y, true), ...this.bodies(w.id)], 0);
      // As far as nothing stops it: under a roof on below it, and against a wall or another only up and down.
      const to = [next, ...(under === null || under <= w.y ? [{ ...next, y: w.y }] : []), { ...next, x: w.x, z: w.z }].find(goes);
      if (to) ({ x: w.x, y: w.y, z: w.z } = to);
    } else if (w.walk && !rises(w)) {
      const to = w.walk.to;
      this.walk(w, to, w.walk.run && !onlyWalks(this.module, w.id) ? paced(SPEED.run) : paced(SPEED.walk), dt);
      const left = groundDistance(w, to);
      const { least = Infinity, late = 0 } = w.walk;
      if (left <= COMPANIONS.there) w.walk = undefined;
      else if (w.walk.waited && !passes(w)) {
        w.walk = left < least - 0.02 ? { ...w.walk, least: left, late: 0 } : { ...w.walk, late: late + dt };
        // Straight on from here, whatever way round them it was looking for.
        if (passes(w)) Object.assign(w, { path: [], noWay: null, stuck: 0, rest: 0 });
      }
    }
    if (w.vanish) {
      const v = w.vanish;
      v.at = Math.min(v.seconds, v.at + dt);
      // Over the second half, so it is seen to act first.
      w.shown = v.seconds > 0 ? Math.min(1, Math.max(0, 2 * (1 - v.at / v.seconds))) : 0;
    }
    if (w.clear) w.clear.at = Math.min(w.clear.seconds, w.clear.at + dt);
    // On past its end, for the rings on the water that took it.
    if (w.melt) w.melt.at += dt;
  }

  /** Turns each the way it went, or while it stands towards Elli, and measures how fast it went. An animal steps round, or goes round an arc. */
  face(dt: number): void {
    for (const w of this.walkers) {
      // Ice doesn't look round.
      if (w.clear || w.melt) {
        w.speed = 0;
        continue;
      }
      const was = this.from.get(w.id)!;
      const went = w.ride || w.holds ? 0 : groundDistance(was, w) / dt;
      w.speed += (went - w.speed) * (1 - Math.exp(-dt * 12));
      if (w.speed < 0.02) w.speed = 0;
      const turns = companionTurns(this.module, w.id);
      if (turns) {
        // An animal: where it means to go, or is made to, and else at Elli, with its head first.
        const heads = this.heads.get(w.id) ?? (went > 0.3 ? yawTo(was, w) : null);
        Object.assign(w, heads === null ? stand(w, yawTo(w, w.face ?? this.feet), dt, turns) : go(w, heads, Math.max(w.speed, paced(SPEED.walk)), dt, turns));
        continue;
      }
      // Up from its seat it turns the way it steps.
      const back = rises(w) ? w.seatward! : null;
      const goal = back ? yawTo(back, { x: 0, z: 0 }) : went > 0.3 ? yawTo(was, w) : yawTo(w, w.face ?? this.feet);
      const d = ((goal - w.yaw + 540) % 360) - 180;
      // Feeling its way past something it turns slowly, or it would shake its shoulders with every try.
      w.yaw = (w.yaw + d * (1 - Math.exp(-dt * (went <= 0.3 && !back ? 4 : w.stuck > 0.1 ? 3 : 10))) + 360) % 360;
    }
  }
}

/** The world's word on who is present and what each does, taken up by those in the level. Nobody sits any more, or does anything else a moment had it do, but where the world has it stay so. */
function reconcile(module: LevelModule, company: Company, state: LevelState): Company {
  const world = state.world.companions ?? {};
  const present = (id: Id) => world[id] !== undefined && world[id]!.doing !== "away";
  const walkers = company.walkers
    .filter((w) => present(w.id) && !gone(w))
    .map((w) => staying(w, world[w.id]))
    .map((w): Walker => {
      const s = world[w.id]!;
      const doing = s.doing === "waiting" ? "waiting" : "following";
      if (doing === "following") return w.doing === doing ? w : { ...w, doing, to: null, stands: undefined, barred: undefined, tries: undefined, path: [], stuck: 0, trod: -Infinity };
      const to = s.place ?? (w.doing === "waiting" ? w.to : null);
      const same = w.doing === doing && (to === w.to || (to !== null && w.to !== null && groundDistance(to, w.to) < 1e-6));
      return same ? w : { ...w, doing, to, stands: undefined, barred: undefined, tries: undefined, path: [], stuck: 0, keeping: false, hurries: false, lost: 0, off: null, noWay: null };
    });
  const coming = company.coming.filter((c) => present(c.id) && !walkers.some((w) => w.id === c.id));
  for (const c of module.companions ?? []) {
    if (present(c.id) && !walkers.some((w) => w.id === c.id) && !coming.some((x) => x.id === c.id)) coming.push({ id: c.id, from: null, waited: 0, rest: 0 });
  }
  return { ...company, walkers, coming };
}

/**
 * The company `dt` seconds of play on, with Elli and everything else as `around` has them. `staged`
 * while a moment is staged: then only what it has them do, and the rest stand.
 */
export function stepCompany(module: LevelModule, company: Company, dt: number, around: Around, staged = false): Company {
  if (!module.companions?.length) return company;
  let c = staged ? company : reconcile(module, company, around.state);
  let left = Math.max(0, dt);
  while (left > 1e-9) {
    const d = Math.min(left, COMPANIONS.step);
    c = stepOnce(module, c, d, around, staged);
    left -= d;
  }
  return c;
}

function stepOnce(module: LevelModule, company: Company, dt: number, around: Around, staged: boolean): Company {
  const { feet, going } = around.elli;
  const trail = trod(company.trail, feet);
  const afresh = trail.length === 1 && company.trail.length > 1;
  const s = new Stepping(module, company, around, trail, dt);
  const pace = Math.hypot(going.x, going.z);
  const middle = paced((SPEED.walk + SPEED.run) / 2);
  const runs = pace < 0.3 ? company.runs : pace > middle;
  for (const w of s.walkers) {
    w.rest = Math.max(0, w.rest - dt);
    if (!w.vanish) w.shown = Math.min(1, w.shown + dt / COMPANIONS.appear);
    if (afresh) w.trod = -Infinity;
    follows(trail, w);
    w.seatward = stepSeatward(w, s.height(w.id), dt);
  }
  if (staged) {
    for (const w of s.walkers) s.perform(w, dt);
    s.face(dt);
    return { ...company, walkers: s.walkers, trail, runs };
  }

  // In file by how far behind her each is, changing places only where one is clearly nearer.
  const followers = s.walkers.filter((w) => w.doing === "following");
  const byId = new Map(followers.map((w) => [w.id, w]));
  const file = company.file.filter((id) => byId.has(id));
  for (const w of followers) if (!file.includes(w.id)) file.push(w.id);
  for (let n = 0; n < file.length; n++) {
    for (let i = file.length - 1; i > 0; i--) {
      if (byId.get(file[i]!)!.arc > byId.get(file[i - 1]!)!.arc + 0.4) [file[i - 1], file[i]] = [file[i]!, file[i - 1]!];
    }
  }

  // Out of her way first, all of them, so one that follows never walks into one that steps aside.
  s.makeWay(dt);
  const walks = runs ? paced(SPEED.run) : paced(SPEED.walk);
  file.forEach((id, place) => {
    const w = byId.get(id)!;
    if (rises(w)) return;
    if (!s.aside.has(id)) s.follow(w, place, walks, dt);
    s.catchUp(w, dt);
  });
  for (const w of s.walkers) {
    if (w.doing !== "waiting" || rises(w)) continue;
    // Whatever way it had made, she has just undone.
    if (s.aside.has(w.id)) w.tries = undefined;
    else s.wait(w, dt);
  }

  // Those that come back, one at a time through the same door.
  const coming: Coming[] = [];
  for (const c of company.coming) {
    const next = { ...c, waited: c.waited + dt, rest: Math.max(0, c.rest - dt) };
    let at: OnHerWay | null = null;
    if (next.from) {
      const y = s.ground.foot(next.from.x, next.from.z, next.from.y ?? 0);
      const spot = y === null ? null : { x: next.from.x, y, z: next.from.z };
      if (spot && s.clear(c.id, spot)) at = spot;
      else if (!spot || next.waited > COMPANIONS.door) next.from = null;
    } else if (next.rest <= 0 && !s.planned) {
      s.planned = true;
      next.rest = COMPANIONS.rest;
      at = s.outOfSight(c.id);
    }
    if (!at) {
      coming.push(next);
      continue;
    }
    const told = around.state.world.companions?.[c.id];
    const waits = told?.doing === "waiting";
    const w = newWalker(c.id, at, yawTo(at, feet), waits ? "waiting" : "following", waits ? (told.place ?? at) : null, 0);
    if (next.from && !waits) w.off = s.offTheDoor(w);
    if (!next.from) w.trod = lastPassed(trail, at);
    follows(trail, w);
    s.walkers.push(w);
    s.from.set(c.id, { x: w.x, z: w.z });
    if (!waits) file.push(c.id);
  }
  s.face(dt);
  return { walkers: s.walkers, file, coming, trail, runs };
}
