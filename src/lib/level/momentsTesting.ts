// Plays every staged moment of a level from several places where Elli may stand as it begins, with
// everybody as they are drawn, and tells what goes wrong: somebody inside something solid, inside
// another or in the way of a door as it swings, a seat with nothing under it or that nobody gets to, and
// somebody who doesn't arrive. Elli also stands on each spot where somebody goes, in a moment and between
// them, and what was to come of it has to come all the same. The level needs only its way through
// (./playTesting.ts). The moments that mistakes and other ways bring on are found from there.
// ./tellings.moments.test.ts runs it over every level made from a telling.

import { Box3, Euler, Quaternion, Vector3 } from "three";
import { findPerson, findThing, layersOf, madeId, poseOf, shownState, statesOf, BODY_PART } from "../made/catalogue";
import type { MadeThing } from "../made/contract";
import { changeOf, during, placing, type Change, type Placing } from "../made/moving";
import { body, sized, type Vec3 } from "../traversal/body";
import type { Solid } from "../traversal/terrain";
import { bodyOf, elliParts, figureRadius, heights, nearest, type Part, type Post } from "./bodies";
import { companyParts, gather, gone, heightIn, join, standsOf, type Company, type Walker } from "./companions";
import { RUN, actOut, frame, outing, stand, DT, type Doing, type Outing } from "./companionsTesting";
import type { ArrivalDef, Id, LevelModule, LevelState, Place, SeatDef, Spot, WorldState } from "./contract";
import { eased } from "./gliding";
import { glidingIn, seatIn, stagedState, wayOf, type Staging } from "./moments";
import { groundDistance, inArea, locationAt } from "./place";
import { groundAbout, stopsOn, sweepsWhen, together, type Stop } from "./playTesting";
import { boxesIn, worldTerrain } from "./reach";
import { SIT, UPRIGHT, beforeSeat, seatAhead, stepSeated, wayTo, type Seated } from "./sitting";
import { arrivalAt, arrive, commitStaged, dueFor, failStaged, finishBook, hazardsNow, interact, offerAt, offers, seePage, type Due, type Staged, type Stands, type Step } from "./state";
import { stepSweeps } from "./sweeps";
import { between, due as canCome } from "./waitingTesting";

/** How it plays, in metres and seconds. */
const PLAYS = {
  /** A frame, short enough for everybody to be stepped as in play. */
  dt: 1 / 30,
  /** From how many places it begins each moment, as far from one another as they can be. It begins it once more from each spot where somebody goes or something swings in it. */
  starts: 4,
  /** How long she stands where something happens once the others are there too. */
  stands: 6,
  /** How far round where she was, and round what she does something with, she is looked for. */
  round: 5,
  /** How far off something that happens where she comes may be. */
  far: 20,
  /** How many things she does beside the way, one after another, to bring on what nothing on it does, and from how many different states she tries each. */
  aside: 4,
  tries: 6,
  /** And in how many moments of a sweep's swinging, 0.7 s apart. */
  swings: 24,
  /** How many moments that follow straight on one another it goes on through. */
  chain: 4,
  /** How long play goes on after the last for everybody to get to their places, and for how long of that nobody has to have come nearer. */
  after: 40,
  still: 10,
  /** How near one counts as being where it was sent, and how far round there she may stand for what was to come of it. */
  there: 1,
  about: 1.5,
} as const;

/** How much of something wrong is let pass, in metres. */
const SLACK = {
  /** Somebody in something solid, in another, or in Elli. */
  solid: 0.03,
  other: 0.03,
  /** The trunk of one who gets up or sits down, 0.16 m round, in a table. */
  trunk: 0.03,
  /** Somebody from where they were sent. */
  place: 0.35,
  /** Elli from her seat as she sits down, and what is under a seat from its height. */
  seat: 0.3,
  top: 0.08,
} as const;
const TRUNK = 0.16;
/** One that goes further than this in a frame is put there, and not seen to go (../../world/LevelWorld.tsx). */
const PUT = 1.5;

/** One thing that went wrong, the same however many places it goes wrong from: `key` names it, and `worst` says where it is worst and by how much. */
export interface Fault {
  /** `moment: what`, or `arrival: what` for one that waits, for a list of those that are known. */
  key: string;
  worst: string;
  by: number;
  /** From how many of the places it goes wrong. */
  from: number;
}

/** What playing a level's moments came to. */
export interface MomentsPlayed {
  faults: Fault[];
  /** The moments that nothing on the way through or beside it was found to stage. */
  unplayed: Id[];
  /** How often each was played. */
  played: Map<Id, number>;
}

/** What brings on a moment: in which state, by what, and where Elli may be. */
interface Cue {
  state: LevelState;
  moment: Id;
  by: Id;
  starts: Place[];
  /** Where she comes from, for what happens as she comes somewhere: she runs there, and it happens where it does. Otherwise it begins with her at the start, and with whoever follows her about her. */
  from?: Place;
  /** One who waits elsewhere but has been held up, and is beside her. */
  held?: Id;
  /** What stages it with her at `at` and the others where they stand, or null from there. */
  stage(at: Place, stands: Stands): Staged | null;
}

const stagedBy = (step: Step): Staged | null => step.events.find((e) => e.kind === "staged")?.staged ?? null;
const feetAt = (p: Place): Vec3 => ({ x: p.x, y: p.y ?? 0, z: p.z });
const clamp = (v: number, [low, high]: readonly [number, number]) => Math.min(high, Math.max(low, v));
/** Points between two ends, a metre apart, or fewer. */
const rows = ([low, high]: readonly [number, number]) => {
  const n = Math.min(7, Math.max(1, Math.ceil(high - low)));
  return Array.from({ length: n }, (_, i) => low + ((i + 0.5) * (high - low)) / n);
};
/** Where one stands who is right behind her. */
const besideHer = (at: Place): Place => ({ ...at, x: at.x + 0.6 });
/** Two stops that nothing in a level could tell apart, but for how often she has failed. */
const sameAs = ({ state, at }: Stop) => JSON.stringify([state.world, Object.entries(state.kept.attempts).map(([id, n]) => [id, Math.min(n, 2)]), Math.round(at.x / 4), Math.round(at.z / 4)]);
/** How often it looks all round what brings on a moment that is known already. */
const LOOKS = 3;
/** Long enough for every arrival that waits a while. */
const DUE = 1e6;

/** `count` of `spots`, the first of them and then each as far from those before it as there is. */
function spread(spots: readonly Place[], count: number): Place[] {
  const chosen = spots.slice(0, 1);
  const far = spots.map((p) => groundDistance(p, spots[0] ?? p));
  while (chosen.length < Math.min(count, spots.length)) {
    const next = far.indexOf(Math.max(...far));
    if (far[next]! < 0.25) break;
    chosen.push(spots[next]!);
    spots.forEach((p, i) => (far[i] = Math.min(far[i]!, groundDistance(p, spots[next]!))));
  }
  return chosen;
}

/** Where things happen in a moment: the middle of what swings, on its way, then where somebody walks, comes in or sits. */
function inTheWayOf(level: LevelModule, world: WorldState, moment: Id): Spot[] {
  const { beats } = level.moments!.find((m) => m.id === moment)!;
  const swings = new Swings(level, world);
  const swept = beats.flatMap(({ objects = {}, seconds }) => {
    const now = { ...world, objects: { ...world.objects, ...Object.fromEntries(Object.entries(objects).flatMap(([id, o]) => (world.objects[id] && o.state ? [[id, { ...world.objects[id]!, state: o.state }]] : []))) } };
    return Array.from({ length: Math.ceil(seconds / 0.2) }, () => swings.step(now, 0.2)).flat().map((s) => s.center);
  });
  return [...swept, ...beats.flatMap((b) => [...Object.values(b.walk ?? {}), ...Object.values(b.enter ?? {}), ...Object.values(b.sit ?? {}).flatMap((s) => (s ? [beforeSeat(s)] : []))])];
}

/** Finds what stages each moment, from the stops on the way through and then from what each moment leaves. */
class Cues {
  /** The moments found, and how often each cause has been looked at from all round: what it stages may be another from elsewhere, or later. */
  private readonly found = new Set<Id>();
  private readonly looked = new Map<Id, number>();
  constructor(private readonly level: LevelModule) {}

  /** That `moment` needs no cue of its own any more, as one that follows straight on another, which leaves her where it does. */
  knows(moment: Id): void {
    this.found.add(moment);
  }

  /** What can stage a moment not found before with play at `stop`. */
  *at(stop: Stop): Generator<Cue> {
    const { level } = this;
    const { state } = stop;
    if (state.world.ending !== null) return;
    const sweeps = stop.sweeps ?? (level.sweeps?.length ? sweepsWhen(level, state, () => true) : undefined);
    const here = together(state, stop.at);
    /** The cues for every new moment that `stage` brings on, from wherever of `starts` it does. */
    const cue = function* (this: Cues, by: Id, first: Staged | null, starts: () => Place[], stage: Cue["stage"], how: Pick<Cue, "from" | "held"> = {}): Generator<Cue> {
      const looked = this.looked.get(by) ?? 0;
      if (!first || (this.found.has(first.moment) && looked >= LOOKS)) return;
      this.looked.set(by, looked + 1);
      const from = new Map<Id, Place[]>();
      for (const p of starts()) {
        const moment = stage(p, together(state, p))?.moment;
        if (moment !== undefined && !this.found.has(moment)) from.set(moment, [...(from.get(moment) ?? []), p]);
      }
      for (const [moment, places] of from) {
        if (this.found.has(moment)) continue;
        this.found.add(moment);
        const about = inTheWayOf(level, state.world, moment).flatMap((to) => {
          const near = places.reduce((a, b) => (groundDistance(b, to) < groundDistance(a, to) ? b : a));
          return groundDistance(near, to) < 0.5 ? [near] : [];
        });
        yield { state, moment, by, starts: [...new Set([...spread(places, PLAYS.starts), ...spread(about, about.length)])], stage, ...how };
      }
    }.bind(this);

    for (const o of offers(level, state, sweeps, here)) {
      if (o.kind !== "level" || !o.place) continue;
      const to = o.place;
      const act = (at: Place, stands: Stands) => stagedBy(interact(level, state, o.id, at, undefined, stands, sweeps));
      const offered = (p: Place) => {
        const far = Math.max(1e-6, groundDistance(p, to));
        return far <= o.reach && offerAt(level, state, p, { sweeps, stands: together(state, p), facing: { x: (to.x - p.x) / far, z: (to.z - p.z) / far } })?.id === o.id;
      };
      // What she does from one place only, she walks to first.
      const stands = level.interactions?.find((i) => i.id === o.id)?.stands;
      const starts = () => {
        const all = this.spots(state, stop.at, to, offered);
        return stands && all.length > 0 ? [{ ...all[0]!, ...stands }] : all;
      };
      yield* cue(o.id, act(stop.at, here), starts, act);
    }
    for (const { object, passages } of level.books ?? []) {
      const lies = state.world.objects[object]?.place;
      if (typeof lies !== "object") continue;
      const seen = passages.reduce((now, page) => seePage(level, now, page), state);
      const read = (at: Place, stands: Stands) => stagedBy(finishBook(level, seen, object, at, stands));
      yield* cue(object, read(stop.at, here), () => this.spots(state, stop.at, lies, (p) => offerAt(level, state, p, { stands: together(state, p) })?.id === `read:${object}`), read);
    }
    for (const a of level.arrivals ?? []) {
      const there = (this.looked.get(a.id) ?? 0) < LOOKS ? this.comesTo(stop, a) : null;
      if (!there) continue;
      const comes = this.coming(state, a);
      const starts = () => (a.hangs === undefined ? this.spots(state, stop.at, there.at, (p) => inArea(a.area, p)) : [there.at]);
      yield* cue(a.id, there.staged, starts, comes, a.hangs === undefined ? { from: stop.at } : {});
      // Something else may come of it where one who should have been elsewhere by now is still about her.
      for (const [id, told] of Object.entries(state.world.companions ?? {})) {
        if (told.doing !== "waiting") continue;
        const late: Cue["stage"] = (at, stands) => comes(at, { ...stands, [id]: besideHer(at) });
        yield* cue(`${a.id} with ${id}`, late(there.at, here), () => starts().filter((p) => groundDistance(p, there.at) < 1.2), late, { held: id });
      }
    }
    // What catches her or fails her with a moment has her where it does, so it is played from there alone.
    const fails = (by: Id, text: Parameters<typeof failStaged>[2], moment: Id | undefined, at: Place) => {
      const caught = (p: Place) => (moment === undefined ? null : stagedBy(failStaged(state, by, text, moment, p, "slip")));
      return cue(by, caught(at), () => [at], caught);
    };
    for (const h of hazardsNow(level, state)) {
      const middle = { x: (h.area.x[0] + h.area.x[1]) / 2, z: (h.area.z[0] + h.area.z[1]) / 2 };
      yield* fails(h.id, h.fail, h.stage, { location: locationAt(level.locations, middle) ?? stop.at.location, ...middle, y: h.below === undefined ? 0 : h.below - 0.1 });
    }
    for (const w of level.sweeps ?? []) if (w.catches && w.location === stop.at.location) yield* fails(w.id, w.catches.fail, w.catches.stage, stop.at);
  }

  /** What `a` stages as she comes to it in `state`. */
  private coming(state: LevelState, a: ArrivalDef): Cue["stage"] {
    const hanging = a.hangs === undefined ? null : { shape: a.hangs, time: Infinity, still: true };
    return (at, stands) => {
      const due = dueFor(this.level, state, at, true, {}, DUE, stands);
      return arrivalAt(this.level, state, at, true, hanging, stands, due)?.id === a.id ? stagedBy(arrive(this.level, state, a.id, at, stands)) : null;
    };
  }

  /** The nearest place where she comes to `a` from `stop` and it stages something, or null: it may ask for more than to be in its area. */
  comesTo({ state, at }: Stop, a: ArrivalDef): { at: Place; staged: Staged } | null {
    if (state.world.arrived?.includes(a.id)) return null;
    const near = { ...at, x: clamp(at.x, a.area.x), z: clamp(at.z, a.area.z) };
    if (groundDistance(near, at) > PLAYS.far) return null;
    const about = [near, ...rows(a.area.x).flatMap((x) => rows(a.area.z).map((z) => ({ ...near, x, z })))].filter((p) => groundDistance(p, at) <= PLAYS.far);
    about.sort((p, q) => groundDistance(p, at) - groundDistance(q, at));
    const comes = this.coming(state, a);
    for (const p of about) {
      const staged = comes(p, together(state, p));
      if (staged) return { at: p, staged };
    }
    return null;
  }

  /** What she can do or pick up at `stop` that stages nothing, and what it leaves: with a sweep, at whatever moment she does it. */
  *beside({ state, at }: Stop, tried: Map<Id, number>): Generator<Stop> {
    const { level } = this;
    if (state.world.ending !== null) return;
    const here = together(state, at);
    const about = this.ground(state, at, [at], PLAYS.round * 1.5);
    let sweeps = level.sweeps?.length ? sweepsWhen(level, state, () => true) : undefined;
    for (let i = 0; i < (sweeps ? PLAYS.swings : 1); i++) {
      for (const o of offers(level, state, sweeps, here)) {
        const def = o.kind === "level" ? level.interactions?.find((x) => x.id === o.id) : undefined;
        if ((!def && o.kind !== "take") || !o.place || (i > 0 && !(def && "sweep" in def.target)) || (tried.get(o.id) ?? 0) >= PLAYS.tries * (i > 0 ? 3 : 1)) continue;
        const to = about.find((p) => groundDistance(p, o.place!) <= o.reach);
        const step = to && interact(level, state, o.id, to, undefined, here, sweeps);
        if (step && step.state !== state && !step.events.some((e) => ["staged", "failed", "ignored", "error"].includes(e.kind))) {
          tried.set(o.id, (tried.get(o.id) ?? 0) + 1);
          yield { state: step.state, at: to };
        }
      }
      if (sweeps) for (let t = 0; t < 0.7; t += 1 / 60) sweeps = stepSweeps(level, sweeps, 1 / 60, state);
    }
  }

  private readonly grounds = new WeakMap<WorldState, Map<string, Place[]>>();

  /** Where she can walk to from `at` and `fits`, about there and about `to`, with `at` first where it fits itself. */
  private spots(state: LevelState, at: Place, to: Spot | null, fits: (p: Place) => boolean): Place[] {
    return [...(fits(at) ? [at] : []), ...this.ground(state, at, to ? [at, to] : [at], PLAYS.round).filter(fits)];
  }

  /** `groundAbout`, once for each world. */
  private ground({ world }: LevelState, at: Place, ends: readonly Spot[], round: number): readonly Place[] {
    let known = this.grounds.get(world);
    if (!known) this.grounds.set(world, (known = new Map()));
    const key = JSON.stringify([at, ends, round]);
    let all = known.get(key);
    if (!all) known.set(key, (all = groundAbout(this.level, world, at, ends, round)));
    return all;
  }
}

/** The parts of a made thing that move by themselves, each by the box round it as it was built. */
const partsOf = (() => {
  const known = new Map<string, ReadonlyMap<string, Box3>>();
  return (t: MadeThing): ReadonlyMap<string, Box3> => {
    let parts = known.get(t.id);
    if (!parts) {
      const all = new Map<string, Box3>();
      for (const { part, geometry } of layersOf(t)) {
        if (part === BODY_PART) continue;
        if (!geometry.boundingBox) geometry.computeBoundingBox();
        all.set(part, (all.get(part) ?? new Box3()).union(geometry.boundingBox!));
      }
      known.set(t.id, (parts = all));
    }
    return parts;
  };
})();

/** Everything in the level that swings as its state changes, as a door on its hinges: where each is now, as it is drawn (../../world/made/Made.tsx). */
class Swings {
  private readonly now = new Map<Id, { state: string; parts: Map<string, { at: Placing; change: (Change & { t: number; takes: number }) | null }> }>();
  private readonly made: { id: Id; thing: MadeThing }[];

  constructor(level: LevelModule, world: WorldState) {
    this.made = (level.objects ?? []).flatMap((o) => {
      const thing = o.asset ? findThing(madeId(o.asset) ?? "") : null;
      return thing && partsOf(thing).size > 0 && Object.values(statesOf(thing)).some((s) => Object.values(s.parts ?? {}).some((p) => Math.abs(p.turn?.[1] ?? 0) > 0.3)) ? [{ id: o.id, thing }] : [];
    });
    for (const { id, thing } of this.made) {
      const state = shownState(thing, world.objects[id]?.state);
      this.now.set(id, { state, parts: new Map([...partsOf(thing).keys()].map((part) => [part, { at: placing(poseOf(thing, state, part)), change: null }])) });
    }
  }

  /** `dt` seconds on, with the world as it is shown: each upright part that swings now, as a box in the level. */
  step(world: WorldState, dt: number): Solid[] {
    return this.made.flatMap(({ id, thing }) => {
      const shown = world.objects[id];
      const was = this.now.get(id)!;
      if (!shown || typeof shown.place !== "object") return [];
      const { place, yaw } = shown;
      const state = shownState(thing, shown.state);
      if (state !== was.state) {
        const into = statesOf(thing)[state]!;
        for (const [part, p] of was.parts) p.change = { ...changeOf(p.at, poseOf(thing, was.state, part), poseOf(thing, state, part)), t: 0, takes: into.takes?.[part] ?? into.seconds ?? 0.6 };
        was.state = state;
      }
      return [...was.parts].flatMap(([part, p]) => {
        const { change } = p;
        if (!change) return [];
        const u = Math.min(1, (change.t += dt) / change.takes);
        p.at = during(change, eased(u));
        if (u === 1) p.change = null;
        const swings = new Euler().setFromQuaternion(change.from.turn.clone().invert().multiply(change.to.turn), "YXZ");
        if (Math.abs(swings.y) < 0.3 || !p.at.shown) return [];
        const box = partsOf(thing).get(part)!;
        const turn = new Quaternion().setFromEuler(new Euler(0, (yaw * Math.PI) / 180, 0));
        const middle = box.getCenter(new Vector3()).multiply(p.at.scale).applyQuaternion(p.at.turn).add(p.at.at).applyQuaternion(turn).add(new Vector3(place.x, place.y ?? 0, place.z));
        const half = box.getSize(new Vector3()).multiply(p.at.scale).multiplyScalar(0.5);
        const faces = new Euler().setFromQuaternion(turn.multiply(p.at.turn), "YXZ");
        return [{ id: `${id}'s ${part}`, center: { x: middle.x, y: middle.y, z: middle.z }, half: { x: half.x, y: half.y, z: half.z }, rx: 0, rz: 0, ry: faces.y }];
      });
    });
  }
}

/** What glides now in the moment, or the part of it that does, where it is. How it is tilted doesn't count. */
function gliding(level: LevelModule, state: LevelState, staging: Staging): Solid[] {
  return Object.entries(glidingIn(level, state.world, staging)).flatMap(([id, at]) => {
    const def = level.objects?.find((o) => o.id === id);
    const now = state.world.objects[id];
    if (!def || !now || !wayOf(level, state.world, staging, id)) return [];
    if (!at.part) return bodyOf(id, boxesIn(def, now.state), at, now.yaw);
    const box = partsOf(findThing(madeId(def.asset ?? "") ?? "")!).get(at.part);
    if (!box) return [];
    const [middle, size] = [box.getCenter(new Vector3()), box.getSize(new Vector3())];
    return bodyOf(id, [{ at: [middle.x, middle.y, middle.z], size: [size.x, size.y, size.z] }], at, now.yaw);
  });
}

/** Everything a seat could be, drawn or solid: how far the nearest top of it under the seat is from the seat's height. */
function underSeat(level: LevelModule, world: WorldState, seat: SeatDef): number {
  const ahead = seatAhead(seat);
  const at = { x: seat.x - ahead.x * sized(SIT.deep), z: seat.z - ahead.z * sized(SIT.deep) };
  const things = (level.objects ?? []).flatMap((o): Part[] => {
    const now = world.objects[o.id];
    if (!now || typeof now.place !== "object" || o.hiddenIn?.includes(now.state)) return [];
    const { place, yaw } = now;
    const r = (yaw * Math.PI) / 180;
    return boxesIn(o, now.state).map((b) => ({ id: o.id, center: { x: place.x + b.at[0] * Math.cos(r) + b.at[2] * Math.sin(r), y: (place.y ?? 0) + b.at[1], z: place.z - b.at[0] * Math.sin(r) + b.at[2] * Math.cos(r) }, half: { x: b.size[0] / 2, y: b.size[1] / 2, z: b.size[2] / 2 }, rx: 0, rz: 0, ry: r }));
  });
  const point = (y: number): Post[] => [{ id: "@", ...at, r: 0.05, y0: y - 10, y1: y + 10 }];
  const tops = [...things, ...worldTerrain(level, world).solids].filter((p) => nearest(point(seat.y), p) < 0).map((p) => heights(p)[1] - seat.y);
  return tops.reduce((least, d) => (Math.abs(d) < Math.abs(least) ? d : least), -seat.y);
}

type Wrong = (key: string, by: number, slack: number) => void;
const there = (w: Walker): boolean => !gone(w) && w.shown > 0.05;
const person = (level: LevelModule, id: Id) => findPerson(madeId(level.companions!.find((c) => c.id === id)!.asset ?? "") ?? "");

/** Watches one moment being played, and says each frame what is wrong. */
class Watch {
  private readonly swings: Swings;
  private readonly seated = new Map<Id, Seated & { at: Vec3; seat?: SeatDef }>();
  private readonly solids = new WeakMap<WorldState, Part[]>();
  /** Who was in something as it began: only what comes of the moment counts. */
  private readonly began = new Set<string>();
  private beat = 0;
  private was: Company | null = null;

  constructor(
    private readonly level: LevelModule,
    private readonly state: LevelState,
    private readonly moment: Id,
    private readonly say: (what: string, by: number) => void,
  ) {
    this.swings = new Swings(level, state.world);
  }

  private inWorld(world: WorldState): Part[] {
    let parts = this.solids.get(world);
    // A slope is ground, and would count by the box round it.
    if (!parts) this.solids.set(world, (parts = worldTerrain(this.level, world).solids.filter((s) => s.rx === 0 && s.rz === 0)));
    return parts;
  }

  /** The solids that a body with its feet at `y` could be in, and not what it stands or steps on. */
  private around(world: WorldState, y: number): Part[] {
    return this.inWorld(world).filter((s) => heights(s)[1] > y + 0.35);
  }

  /** Before it begins, with everybody where they were. */
  before(company: Company, feet: Vec3): void {
    this.bodies(this.state.world, company, feet, null, (key, by, slack) => void (by > slack && this.began.add(key)));
  }

  see(company: Company, staging: Staging, feet: Vec3, her: Doing): void {
    const { level, moment } = this;
    const def = level.moments!.find((m) => m.id === moment)!;
    const { world } = stagedState(level, this.state, staging);
    // Nobody sees what goes on in the dark.
    const dark = def.beats[staging.beat]?.dark === true;
    const wrong: Wrong = (key, by, slack) => {
      if (by > slack && !dark && !this.began.has(key)) this.say(key, by);
    };
    const people = company.walkers.filter(there);
    this.bodies(world, company, feet, her, wrong);

    const elli = elliParts(feet);
    const posts = new Map(companyParts(level, company).map((p) => [p.id, p]));
    for (const d of this.swings.step(world, PLAYS.dt)) {
      wrong(`${d.id} swings through Elli`, -nearest(elli, d), 0);
      for (const w of people) wrong(`${d.id} swings through ${w.id}`, -nearest([posts.get(w.id)!], d), 0);
    }
    for (const g of gliding(level, this.state, staging)) {
      if (!her.holds && !her.carried) wrong(`${named(g)} glides through Elli`, -nearest(elli, g), SLACK.solid);
      for (const w of people) if (!w.ride && !w.holds) wrong(`${named(g)} glides through ${w.id}`, -nearest([posts.get(w.id)!], g), SLACK.solid);
    }

    for (const id of this.seated.keys()) if (!people.some((w) => w.id === id)) this.seated.delete(id);
    for (const w of people) this.sees(w, heightIn(level, w.id), person(level, w.id)?.moves.sit?.seat ?? 0.45, world, wrong);

    // Once a beat is over, whoever was to do something in it has got there.
    if (staging.beat !== this.beat && this.was) {
      const beat = def.beats[this.beat]!;
      for (const [id, does] of Object.entries(beat.does ?? {})) {
        const w = this.was.walkers.find((x) => x.id === id);
        if (w?.walk && !beat.walk?.[id]) wrong(`${id} isn't there yet to ${does}`, groundDistance(w, w.walk.to), SLACK.place);
      }
    }
    this.beat = staging.beat;
    this.was = company;
    const seat = seatIn(level, staging);
    const sits = her.sitting?.from;
    if (seat && sits && her.sitting!.t < PLAYS.dt * 1.5) wrong("Elli sits down away from her seat", groundDistance(sits, beforeSeat(seat)), SLACK.seat);
    if (seat && sits) wrong("Elli's seat has nothing under it", Math.abs(underSeat(level, world, seat)), SLACK.top);
    if (seat && !sits && staging.beat >= def.beats.length) wrong("Elli never gets to her seat", groundDistance(feet, beforeSeat(seat)), 0);
  }

  /** Who is in something solid, in Elli or in another, but for those who sit, ride or have hold of something, whose places are the moment's. */
  private bodies(world: WorldState, company: Company, feet: Vec3, her: Doing | null, wrong: Wrong): void {
    const { level } = this;
    const elli = elliParts(feet);
    const free = !her?.holds && !her?.carried;
    if (free && !her?.sitting?.from) for (const s of this.around(world, feet.y)) wrong(`Elli is in ${named(s)}`, -nearest(elli, s), SLACK.solid);
    const posts = new Map(companyParts(level, company).map((p) => [p.id, p]));
    const standing = company.walkers.filter((w) => there(w) && !w.sit && !w.seatward && !w.ride && !w.holds && !w.leap && !(w.does !== undefined && person(level, w.id)?.moves[w.does]?.lies));
    // One that a beat waits for goes through the others once they have kept it long enough (./companions.ts).
    const passes = (w: Walker) => (w.walk?.late ?? 0) > 0;
    for (const w of standing) {
      const post = [posts.get(w.id)!];
      for (const s of this.around(world, w.y)) wrong(`${w.id} is in ${named(s)}`, -nearest(post, s), SLACK.solid);
      if (passes(w)) continue;
      if (free) wrong(`${w.id} is in Elli`, -nearest(elli, post[0]!), SLACK.other);
      for (const o of standing) if (o.id > w.id && !passes(o)) wrong(`${w.id} is in ${o.id}`, -nearest(post, posts.get(o.id)!), SLACK.other);
    }
  }

  /** One who sits, or is on the way to a seat or back, as drawn. */
  private sees(w: Walker, height: number, high: number, world: WorldState, wrong: Wrong): void {
    // Put somewhere, as by a restore or by coming in there, it is drawn there at once (../../world/LevelCompanions.tsx).
    const was = this.seated.get(w.id);
    const put = !was || Math.hypot(w.x - was.at.x, w.z - was.at.z) > PUT;
    const now = stepSeated(put ? UPRIGHT : was, w, height, high, put ? Infinity : PLAYS.dt);
    // The seat it is on its way to, or comes from.
    const seat = w.sit ?? (put || now === UPRIGHT ? undefined : was.seat);
    this.seated.set(w.id, { ...now, at: { x: w.x, y: w.y, z: w.z }, seat });
    if (put) return;
    const at = { x: w.x + now.off.x, z: w.z + now.off.z };
    if (now.sits && w.sit) {
      wrong(`${w.id}'s seat has nothing under it`, Math.abs(underSeat(this.level, world, w.sit)), SLACK.top);
    } else if (now !== UPRIGHT) {
      const trunk: Post[] = [{ id: w.id, ...at, r: TRUNK, y0: w.y, y1: w.y + height }];
      for (const s of this.around(world, w.y)) {
        // What it sits on it comes up against.
        if (seat && nearest([{ ...trunk[0]!, x: seat.x, z: seat.z }], s) < 0) continue;
        wrong(`${w.id} goes through ${named(s)} to or from a seat`, -nearest(trunk, s), SLACK.trunk);
      }
    }
    if (w.sit && !w.walk) wrong(`${w.id} sits down away from the seat`, groundDistance(w, w.sit), SIT.near);
  }
}

const named = (p: Part) => p.id.replace(/#\d+$/, "");
const spot = (p: Spot) => `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`;

/** Plays every moment of `level` that its way `through` or a step beside it brings on. */
export function playMoments(level: LevelModule, through: (level: LevelModule) => unknown): MomentsPlayed {
  const faults = new Map<string, Fault & { places: Set<string> }>();
  const played = new Map<Id, number>();
  const cues = new Cues(level);
  const queue: Stop[] = [];
  const seen = new Set<string>();
  /** The spots she has stood on as somebody was sent there. */
  const stoodOn = new Set<string>();
  const lookFrom = (stop: Stop): boolean => {
    const key = sameAs(stop);
    if (!stop.staged && seen.has(key)) return false;
    seen.add(key);
    queue.push(stop);
    return true;
  };
  stopsOn(level, through).forEach(lookFrom);
  const tell = (moment: Id, from: string) => (what: string, by: number) => {
    const key = `${moment}: ${what}`;
    const known = faults.get(key) ?? { key, worst: "", by: -Infinity, from: 0, places: new Set() };
    known.places.add(from);
    known.from = known.places.size;
    if (by > known.by) Object.assign(known, { by, worst: `${by.toFixed(2)} m, with Elli at ${from}` });
    faults.set(key, known);
  };

  /** One start of a moment, with everybody where they are once she has come there. */
  const run = (cue: Cue, start: Place, first: boolean): void => {
    const { state, held, from } = cue;
    const comes = (quietly: boolean) => comesOn(state, gather(level, state, from!, state.checkpoint), from!, start, quietly);
    let came = from && comes(false);
    // It happens where she is already, once something else is so: she may be anywhere about there by then.
    if (came?.staged && groundDistance(came.at, from!) < 0.5) came = comes(true);
    if (came?.staged) return plays(came.state, came.company, came.staged, came.at, first);
    const told = state.world.companions ?? {};
    const as = held ? { ...state, world: { ...state.world, companions: { ...told, [held]: { ...told[held]!, place: besideHer(start) } } } } : state;
    const company = gather(level, as, start, state.checkpoint);
    // She can't begin it from where another stands, or where one waits that had to be put beside her.
    if (companyParts(level, company).some((p) => nearest(elliParts(feetAt(start)), p) < 0)) return;
    const moved = company.walkers.some((w) => {
      const { doing, place } = told[w.id] ?? {};
      return w.id !== held && doing === "waiting" && place && groundDistance(place, w) > SLACK.place;
    });
    const staged = moved ? null : cue.stage(start, standsOf(level, company));
    if (staged) plays(state, company, staged, start, first);
  };

  /** A moment from its start, and whatever follows straight on from it. What is left in the end is new ground to look on from. With `on`, she also runs on ahead from there. */
  const plays = (state: LevelState, company: Company, staged: Staged, at: Place, on: boolean): void => {
    for (let i = 0; i < PLAYS.chain; i++) {
      const { moment } = staged;
      const say = tell(moment, spot(at));
      played.set(moment, (played.get(moment) ?? 0) + 1);
      cues.knows(moment);
      const watch = new Watch(level, state, moment, say);
      watch.before(company, feetAt(at));
      const end = actOut(level, state, company, moment, at, PLAYS.dt, (c, st, feet, her) => watch.see(c, st, feet, her));
      const step = commitStaged(level, state, staged, standsOf(level, end.company));
      if (step.events.some((e) => e.kind === "failed")) {
        const c = level.checkpoints.find((x) => x.id === step.state.checkpoint)!;
        lookFrom({ state: step.state, at: { location: c.location, ...c.at } });
        return;
      }
      state = step.state;
      company = join(end.company, step.events);
      at = placeOf(end.feet, at);
      const stands = standsOf(level, company);
      const next = arrivalAt(level, state, at, true, null, stands);
      const goesOn = next && stagedBy(arrive(level, state, next.id, at, stands));
      if (!goesOn) {
        lookFrom({ state, at });
        if (on) runsOn(state, company, at);
        if (on) onTheirSpots(state, company, at);
        return settles(state, company, at, say);
      }
      staged = goesOn;
    }
  };
  const placeOf = (feet: Vec3, was: Place): Place => ({ location: locationAt(level.locations, feet) ?? was.location, x: feet.x, z: feet.z, ...(Math.abs(feet.y) < 0.01 ? {} : { y: feet.y }) });
  const goingOn = (state: LevelState, company: Company, at: Place): Outing => ({ ...outing(level, state.checkpoint, 1.6, state), feet: feetAt(at), company });

  /** She runs `to` somewhere and stands there a while, and what comes there comes, up to the first moment, or `quietly` only once she is there. Where everybody is then. */
  const comesOn = (state: LevelState, company: Company, from: Place, to: Spot, quietly = false, stands: number = PLAYS.stands): { state: LevelState; company: Company; at: Place; staged: Staged | null } => {
    const o = goingOn(state, company, from);
    let [at, due]: [Place, Due] = [from, {}];
    /** One frame of it, or what it brings on. */
    const goes = (vx: number, vz: number): { staged: Staged | null } | null => {
      frame(o, vx, vz);
      if (quietly && (vx !== 0 || vz !== 0)) return null;
      at = placeOf(o.feet, from);
      const people = standsOf(level, o.company);
      due = dueFor(level, o.state, at, true, due, DT, people);
      const next = arrivalAt(level, o.state, at, true, null, people, due);
      if (!next) return null;
      const step = arrive(level, o.state, next.id, at, people);
      const staged = stagedBy(step);
      if (staged || step.events.some((e) => e.kind === "failed")) return { staged };
      o.state = step.state;
      o.company = join(o.company, step.events);
      return null;
    };
    const ended = (staged: Staged | null) => ({ state: o.state, company: o.company, at, staged });
    for (const corner of [...wayTo(level, state, o.feet, to, companyParts(level, company)), to]) {
      for (let t = groundDistance(corner, o.feet) / RUN() + 2; t > 0 && groundDistance(corner, o.feet) > 0.1; t -= DT) {
        const d = groundDistance(corner, o.feet);
        const came = goes(((corner.x - o.feet.x) / d) * RUN(), ((corner.z - o.feet.z) / d) * RUN());
        if (came) return ended(came.staged);
      }
    }
    for (let t = 0; t < stands; t += DT) {
      const came = goes(0, 0);
      if (came) return ended(came.staged);
    }
    return ended(null);
  };

  /** She runs straight on to whatever comes next, before the others have got anywhere. */
  const runsOn = (state: LevelState, company: Company, from: Place): void => {
    for (const a of level.arrivals ?? []) {
      const there = a.hangs === undefined ? cues.comesTo({ state, at: from }, a) : null;
      const came = there && comesOn(state, company, from, there.at);
      if (came?.staged) return plays(came.state, came.company, came.staged, came.at, false);
    }
  };

  /** She runs ahead to the very spot where somebody was sent, and stands there as they come: they stop beside her, and what was to come of it has to come all the same. */
  const onTheirSpots = (state: LevelState, company: Company, from: Place): void => {
    for (const [id, { doing, place }] of Object.entries(state.world.companions ?? {})) {
      const sent = company.walkers.find((w) => w.id === id);
      const key = JSON.stringify([id, place]);
      if (doing !== "waiting" || !place || !sent || groundDistance(sent, place) < PLAYS.there || stoodOn.has(key)) continue;
      stoodOn.add(key);
      const came = comesOn(state, company, from, place, false, PLAYS.after);
      if (came.staged) {
        plays(came.state, came.company, came.staged, came.at, false);
        continue;
      }
      const now = came.company.walkers.find((w) => w.id === id);
      if (came.state.world.ending !== null || JSON.stringify(came.state.world.companions?.[id]?.place) !== JSON.stringify(place) || groundDistance(came.at, place) > PLAYS.there || !now) continue;
      const stands = standsOf(level, came.company);
      const about = [came.at, ...groundAbout(level, came.state.world, came.at, [place], PLAYS.about)];
      // Only what waits for nothing but them, and not what would begin if she stood elsewhere (./waitingTesting.ts).
      const comes = (a: ArrivalDef, p: Place, at: Stands) => a.hangs === undefined && canCome(level, came.state, a, p, at);
      for (const a of level.arrivals ?? []) {
        if (!comes(a, came.at, stands) && about.some((p) => comes(a, p, { ...stands, [id]: place }) && !comes(a, p, stands))) tell(a.id, spot(came.at))(`waits for as long as Elli stands where ${id} is to`, groundDistance(now, place));
      }
    }
  };

  /** Play goes on with Elli standing where the moment left her: everybody who was told to wait somewhere gets there, and nobody is in anything on the way. */
  const settles = (state: LevelState, company: Company, at: Place, say: (what: string, by: number) => void): void => {
    if (state.world.ending !== null) return;
    const o = goingOn(state, company, at);
    const off = () =>
      Object.entries(state.world.companions ?? {}).flatMap(([id, told]) => {
        if (told.doing !== "waiting" || !told.place) return [];
        const w = o.company.walkers.find((x) => x.id === id);
        // She may stand there herself, and then it stops beside her.
        if (groundDistance(told.place, at) < body.radius + figureRadius(heightIn(level, id)) + 0.35) return [];
        return [{ id, far: w ? groundDistance(w, told.place) : Infinity }];
      });
    let [least, late] = [Infinity, 0];
    for (let t = 0; t < PLAYS.after && late < PLAYS.still; t += 0.5) {
      const left = off().reduce((sum, { far }) => sum + (far > 0.15 ? far : 0), 0);
      if (left === 0) break;
      late = left < least - 0.05 ? 0 : late + 0.5;
      least = Math.min(least, left);
      stand(o, 0.5);
    }
    for (const { id, far } of off()) if (far > SLACK.place) say(`${id} doesn't get to where it waits`, far);
    for (const w of o.wrong) say(`afterwards ${w.replace(/^[\d.]+ s: /, "").replace(/ [\d.]+ m into /, " into ")}`, Number(/([\d.]+) m/.exec(w)?.[1] ?? 0));
  };

  const lookOn = (i = 0): void => {
    for (; i < queue.length; i++) for (const cue of cues.at(queue[i]!)) cue.starts.forEach((start, n) => run(cue, start, n === 0));
  };
  const missing = () => (level.moments ?? []).map((m) => m.id).filter((id) => !played.has(id));
  lookOn();
  // Then a step or two beside the way, for what is still missing.
  const apart = (stops: Stop[]) => stops.filter(({ state }, i) => stops.findIndex((q) => JSON.stringify(q.state.world) === JSON.stringify(state.world)) === i);
  let beside = apart(queue);
  for (let n = 0; n < PLAYS.aside && missing().length > 0; n++) {
    const from = queue.length;
    const tried = new Map<Id, number>();
    for (const stop of beside) {
      for (const aside of cues.beside(stop, tried)) {
        const i = queue.length;
        if (lookFrom(aside)) lookOn(i);
      }
    }
    // From there, and from what the moments that this brought on leave.
    beside = apart(queue.slice(from));
  }
  // Whoever is sent somewhere by what she does or where she comes, without a moment, sets off from where it was.
  let before: Stop | null = null;
  for (const stop of between(level, stopsOn(level, through))) {
    if (before && !before.staged && stop.state.world.companions !== before.state.world.companions && stop.state.world.ending === null) onTheirSpots(stop.state, gather(level, before.state, stop.at, before.state.checkpoint), stop.at);
    before = stop;
  }
  return { faults: [...faults.values()].map(({ places: _, ...f }) => f), unplayed: missing(), played };
}
