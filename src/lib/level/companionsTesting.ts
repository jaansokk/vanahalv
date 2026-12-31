// An invented level for the companions' tests and a stand-in for Elli walking it, which checks at
// every frame what must always hold: nobody passes through Elli, another or anything solid, nobody
// is seen to jump, and in a side view nobody who is off Elli's lane comes onto it near her.

import { SPEED } from "../locomotion";
import { paced, type Flat, type Vec3 } from "../traversal/body";
import { groundBelow } from "../traversal/terrain";
import { elliParts, heights, heldUp, inTheWay, nearest, type Part } from "./bodies";
import { bodyAt, COMPANIONS, companyGround, companyParts, figureInFrame, gather, heightIn, NO_COMPANY, stepCompany, type Company, type Walker } from "./companions";
import { defineLevel, type Area, type CompanionDef, type Id, type LevelModule, type LevelState, type Place, type SeatDef, type Spot } from "./contract";
import { laneRoom, onHerLane } from "./ground";
import { comesTo, ELLI, hasHold, stepGoing, type Going, type Short, type Stand as Standing } from "./holding";
import { setOff, stepLeaving, wayOff, type Leaving } from "./leaving";
import { carriedIn, holdingIn, leavesIn, ontoIn, play, seatIn, settle, stage, stagedState, watched, type Staging } from "./moments";
import { hopOnto, stepHop, type Hop } from "./onto";
import { groundDistance, locationAt } from "./place";
import { worldTerrain } from "./reach";
import { setsIn, stepSetting, type Setting } from "./setDown";
import { stepSitting, takenAlong, wayTo, wayToSeat, type Sitting } from "./sitting";
import { startLevel } from "./state";
import { bandOf, bandVelocity, shotAt, shotPose } from "./turns";
import { CELL, walkable, type Stand } from "./walking";

export const WALK = () => paced(SPEED.walk);
export const RUN = () => paced(SPEED.run);

/** Five figures, two of them small. */
export const FIVE: CompanionDef[] = [
  { id: "ash", name: "t", asset: "made:man-plain", height: 1.2 },
  { id: "birch", name: "t", asset: "made:man-stout", height: 1.1 },
  { id: "cedar", name: "t", asset: "made:man-young", height: 1.3 },
  { id: "dogwood", name: "t", asset: "made:woman-plain", height: 1.2 },
  { id: "elm", name: "t", asset: "made:woman-young", height: 1.25 },
];

/** Five animals, from a fox to a cow. */
export const BEASTS: CompanionDef[] = [
  { id: "wolf", name: "t", asset: "library:animal_wolf", height: 1 },
  { id: "fox", name: "t", asset: "library:animal_fox", height: 0.5 },
  { id: "sheep", name: "t", asset: "library:animal_sheep", height: 0.8 },
  { id: "cow", name: "t", asset: "library:animal_cow", height: 1.3 },
  { id: "dog", name: "t", asset: "library:animal_dog", height: 0.6 },
];

/** A yard, a lane seen from the side to its east, and a green beyond, flat all along: x from -14 to 60. */
export function walkLevel(extra: Partial<LevelModule> = {}): LevelModule {
  return defineLevel({
    format: 1,
    id: "test-walk",
    revision: 1,
    title: "t",
    languages: ["en"],
    strings: { en: { t: "Test" } },
    locations: [
      { id: "yard", name: "t", kind: "exterior", view: "iso", area: { x: [-14, 6], z: [-8, 8] } },
      { id: "lane", name: "t", kind: "exterior", view: "side", area: { x: [6, 40], z: [-2.5, 2.5] } },
      { id: "green", name: "t", kind: "exterior", view: "iso", area: { x: [40, 60], z: [-8, 8] } },
    ],
    companions: FIVE,
    checkpoints: [
      { id: "start", location: "yard", at: { x: 0, z: 0 } },
      { id: "on-lane", location: "lane", at: { x: 15, z: 0 } },
      { id: "on-green", location: "green", at: { x: 48, z: 0 } },
    ],
    start: "start",
    endings: [{ id: "end", text: "t" }],
    ...extra,
    shapes: [{ id: "ground", at: [23, -0.25, 0], size: [74, 0.5, 16] }, ...(extra.shapes ?? [])],
  });
}

export function started(module: LevelModule): LevelState {
  const s = startLevel(module);
  if (!s.ok) throw new Error(s.message);
  return s.state;
}

/** Not a slope that is walked up and down: it counts by the box round it, and whoever stands at its foot would be in that. */
const stands = (s: Part): boolean => !("rx" in s) || (s.rx === 0 && s.rz === 0);

/** Elli in a level with her company, and all that went wrong. */
export interface Outing {
  module: LevelModule;
  state: LevelState;
  feet: Vec3;
  company: Company;
  others: Part[];
  /** The width of the screen over its height. */
  aspect: number;
  wrong: string[];
  /** The way she asks to go. */
  going: { x: number; z: number };
  /** Seconds. */
  t: number;
  /** Told each frame, after everyone has moved. */
  watch?: (o: Outing) => void;
}

export function outing(module: LevelModule, at: Id = module.start, aspect = 16 / 9, state = started(module)): Outing {
  const c = module.checkpoints.find((x) => x.id === at)!;
  const place = { location: c.location, ...c.at };
  return { module, state, feet: { x: c.at.x, y: c.at.y ?? 0, z: c.at.z }, company: gather(module, state, place, at), others: [], aspect, wrong: [], t: 0, going: { x: 0, z: 0 } };
}

export const DT = 1 / 60;

export const cameraOf = (o: Outing) => {
  const location = locationAt(o.module.locations, o.feet) ?? o.module.locations[0]!.id;
  return { ...shotPose(shotAt(o.module, location, o.feet), o.feet), aspect: o.aspect };
};

/** One frame with Elli asking to go at (`vx`, `vz`): she is stopped by whoever and whatever is in her way, as the physics stops her. */
export function frame(o: Outing, vx: number, vz: number, ground = true): void {
  const solids = worldTerrain(o.module, o.state.world).solids.filter(stands);
  const blocks = (feet: Vec3): boolean => {
    const her = elliParts(feet);
    const now = elliParts(o.feet);
    const way = [...companyParts(o.module, o.company), ...o.others, ...solids.filter((s) => heights(s)[1] > feet.y + 0.3)];
    return way.some((p) => nearest(her, p) < -1e-3 && nearest(her, p) < nearest(now, p) - 1e-9);
  };
  for (const [dx, dz] of [
    [vx, vz],
    [vx, 0],
    [0, vz],
  ] as const) {
    const x = o.feet.x + dx * DT;
    const z = o.feet.z + dz * DT;
    const next = { x, y: ground ? groundBelow(worldTerrain(o.module, o.state.world), x, z, o.feet.y + 0.3) : o.feet.y, z };
    if (blocks(next)) continue;
    o.feet = next;
    break;
  }
  o.going = { x: vx, z: vz };
  const was = new Map(o.company.walkers.map((w) => [w.id, w]));
  const camera = cameraOf(o);
  const seen = (at: Vec3, height: number) => figureInFrame(camera, at, height);
  o.company = stepCompany(o.module, o.company, DT, { state: o.state, elli: { feet: o.feet, going: { x: vx, z: vz }, held: null, ground }, others: o.others, seen });
  o.t += DT;
  check(o, was, seen);
  o.watch?.(o);
}

function check(o: Outing, was: ReadonlyMap<Id, Walker>, seen: (at: Vec3, height: number) => boolean) {
  const say = (what: string) => o.wrong.length < 12 && o.wrong.push(`${o.t.toFixed(2)} s: ${what}`);
  const solids = worldTerrain(o.module, o.state.world).solids.filter(stands);
  const posts = companyParts(o.module, o.company);
  const her = elliParts(o.feet);
  posts.forEach((p, i) => {
    const w = o.company.walkers.find((x) => x.id === p.id)!;
    if (nearest(her, p) < -0.02) say(`${p.id} is ${(-nearest(her, p)).toFixed(3)} m into Elli`);
    for (const q of posts.slice(i + 1)) if (nearest([p], q) < -0.005) say(`${p.id} is in ${q.id}`);
    // One on its seat is in the seat, and its knees are under the table.
    const around = bodyAt(w) === w ? solids.filter((s) => heights(s)[1] > p.y0 + 0.35) : [];
    for (const q of [...o.others, ...around]) if (nearest([p], q) < -0.005) say(`${p.id} is in ${q.id}`);
    const before = was.get(p.id);
    if (!before) return;
    const went = Math.hypot(w.x - before.x, w.z - before.z);
    if (went > 4.6 * DT && (seen(before, heightIn(o.module, p.id)) || seen(w, heightIn(o.module, p.id)))) say(`${p.id} is seen to jump ${went.toFixed(2)} m`);
    const here = locationAt(o.module.locations, o.feet)!;
    if (onHerLane(o.module, w, here) && !onHerLane(o.module, before, here) && Math.abs(w.x - o.feet.x) < 1.6 && Math.abs(before.z) >= laneRoom() && (w.x - o.feet.x) * o.going.x > 0) say(`${p.id} comes onto the lane beside Elli`);
  });
}

/** Has Elli go straight towards `to` at `speed`, for as long as she would take with nothing in her way and `more` seconds. How far short of it she ends. */
export function goTo(o: Outing, to: Spot, speed: number, more = 0.6): number {
  const d = () => Math.hypot(to.x - o.feet.x, to.z - o.feet.z);
  const frames = Math.ceil((d() / speed + more) / DT);
  for (let i = 0; i < frames && d() > speed * DT; i++) frame(o, ((to.x - o.feet.x) / d()) * speed, ((to.z - o.feet.z) / d()) * speed);
  return d();
}

/** Elli's frame as play leads her: along her lane in a side view, and never off the ground. */
function led(o: Outing, vx: number, vz: number): void {
  const location = locationAt(o.module.locations, o.feet) ?? o.module.locations[0]!.id;
  const band = bandOf(shotAt(o.module, location, o.feet));
  const z = bandVelocity(band, o.feet.z, band && band.half === 0 ? 0 : vz, DT);
  const terrain = worldTerrain(o.module, o.state.world);
  const over = (x: number, at: number) => groundBelow(terrain, x, at, o.feet.y + 0.3) > -0.3;
  frame(o, over(o.feet.x + vx * DT * 4, o.feet.z) ? vx : 0, over(o.feet.x, o.feet.z + z * DT * 4) ? z : 0);
}

/**
 * Has Elli walk and run to `legs` places in turn, drawn from `seed` within `x` and `z`, straight at
 * each whatever stands between, and now and then stop. The longest a companion held her where she
 * would have gone on without them, in seconds.
 */
export function wander(o: Outing, seed: number, legs: number, x: readonly [number, number], z: readonly [number, number]): number {
  let n = seed;
  const draw = () => (n = (n * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < 5; i++) draw();
  let held = 0;
  let longest = 0;
  for (let leg = 0; leg < legs; leg++) {
    const to = { x: x[0] + draw() * (x[1] - x[0]), z: z[0] + draw() * (z[1] - z[0]) };
    const speed = draw() < 0.6 ? RUN() : WALK();
    for (let i = 0; i < 8 / DT; i++) {
      const d = Math.hypot(to.x - o.feet.x, to.z - o.feet.z);
      if (d < 0.15) break;
      const vx = ((to.x - o.feet.x) / d) * speed;
      const vz = ((to.z - o.feet.z) / d) * speed;
      const was = o.feet;
      const alone: Outing = { ...o, company: NO_COMPANY, wrong: [], watch: undefined };
      led(o, vx, vz);
      let still = Math.hypot(o.feet.x - was.x, o.feet.z - was.z) < 0.2 * speed * DT;
      if (still) {
        led(alone, vx, vz);
        still = Math.hypot(alone.feet.x - was.x, alone.feet.z - was.z) > 0.3 * speed * DT;
      }
      held = still ? held + DT : 0;
      longest = Math.max(longest, held);
    }
    if (draw() < 0.3) stand(o, 1);
  }
  return longest;
}

/** The eight ways over a grid. */
const KING = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** The spots of a grid of `stands`, and the shortest ways over it. */
class Grid {
  private readonly at = new Map<string, Stand>();
  constructor(
    readonly stands: readonly Stand[],
    private readonly from: Spot,
  ) {
    for (const p of stands) this.at.set(this.key(p), p);
  }
  private key(p: Spot): string {
    return `${Math.round((p.x - this.from.x) / CELL)},${Math.round((p.z - this.from.z) / CELL)}`;
  }
  nearest(p: Spot): Stand {
    return this.stands.reduce((a, b) => (groundDistance(b, p) < groundDistance(a, p) ? b : a));
  }
  /** Every spot that can be walked to from `start` over spots that `fits`, with the one before it on the way. */
  flood(start: Stand, fits: (p: Stand) => boolean = () => true): Map<Stand, Stand | null> {
    const by = new Map<Stand, Stand | null>([[start, null]]);
    for (const p of by.keys()) {
      for (const [dx, dz] of KING) {
        const q = this.at.get(this.key({ x: p.x + dx * CELL, z: p.z + dz * CELL }));
        if (q && !by.has(q) && fits(q)) by.set(q, p);
      }
    }
    return by;
  }
  way(from: Spot, to: Stand): Stand[] {
    const by = this.flood(to);
    const way: Stand[] = [];
    for (let p: Stand | null = this.nearest(from); p; p = by.get(p) ?? null) way.push(p);
    return way;
  }
}

/**
 * How much further than its place in file one may stand from Elli and be with her, in metres: it sets
 * off only once she is so far on, and may stand 1.2 m beside the way she came.
 */
const WITH_HER = COMPANIONS.slack + 1.2;
/** How near her there must be room for a grown body for them to come to her there. */
const ROOM_BY_HER = 0.6;
/** How long her followers have to come up to her once she stands. */
const COME_UP = 20;

/**
 * Has Elli walk and run to `legs` spots in turn within `area`, by the shortest way over all ground
 * she can stand on, so close by what stands there and through gaps too narrow for a grown body. At
 * each she waits. Whatever way she took, everyone who follows must come up to her by their own feet,
 * or as near as a body as wide as theirs can get, unless she stops deep in a passage that only she
 * fits through. Tells of each one who doesn't.
 */
export function strolls(o: Outing, area: Area, seed: number, legs: number): string[] {
  const grid = new Grid(walkable(o.module, o.state.world, o.feet, area), { ...o.feet });
  const ground = companyGround(o.module, o.state);
  const room = new Map(grid.stands.map((p) => [p, ground.room(p.x, p.z, p.y) !== null]));
  const narrow = grid.stands.filter((p) => !room.get(p));
  let n = seed * 7919;
  const draw = () => (n = (n * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < 5; i++) draw();
  const stuck: string[] = [];
  for (let leg = 0; leg < legs; leg++) {
    // Often to where only she fits, as behind a stone.
    const among = draw() < 0.4 && narrow.length > 0 ? narrow : grid.stands;
    const to = among[Math.floor(draw() * among.length)]!;
    const speed = draw() < 0.5 ? RUN() : WALK();
    const from = o.feet;
    for (const p of grid.way(from, to)) goTo(o, p, speed, 0.25);
    const behind = () => o.company.file.map((id) => walker(o, id)).filter((w, place) => groundDistance(w, o.feet) > (place + 1) * COMPANIONS.apart + WITH_HER);
    for (let t = 0; t < COME_UP && (t < 1 || behind().length > 0); t++) stand(o, 1);
    // Well inside a passage that only she fits through, she is alone: they wait where she
    // went in, and come round once she is out.
    if (!grid.stands.some((p) => room.get(p) && groundDistance(p, o.feet) < ROOM_BY_HER)) continue;
    for (const w of behind()) {
      const nearer = Math.min(...[...grid.flood(grid.nearest(w), (p) => room.get(p)!).keys()].map((p) => groundDistance(p, o.feet)));
      if (nearer < groundDistance(w, o.feet) - WITH_HER) stuck.push(`seed ${seed}, leg ${leg}, from ${from.x.toFixed(1)}, ${from.z.toFixed(1)} to ${o.feet.x.toFixed(1)}, ${o.feet.z.toFixed(1)}: ${w.id} is left at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`);
    }
  }
  return stuck;
}

/** Has Elli stand for `seconds`. */
export function stand(o: Outing, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) frame(o, 0, 0);
}

export const walker = (o: Outing, id: Id): Walker => o.company.walkers.find((w) => w.id === id)!;
export const distances = (o: Outing): number[] => o.company.walkers.map((w) => Math.hypot(w.x - o.feet.x, w.z - o.feet.z)).sort((a, b) => a - b);

/** What Elli does in a moment beside where her feet are: whether she is on her way to a seat or on it, sets down her basket, or has hold of something. */
export interface Doing {
  sitting: Sitting | null;
  setting: Setting | null;
  holds: boolean;
  /** Whether something she stands on takes her along. */
  carried: boolean;
}

/** How long her arm takes to set down the basket or to take it up, about, in seconds. */
const HANDS_IT = 0.7;

/**
 * Plays the moment an outcome staged to its end, `dt` a frame, telling `each` of every frame, where her
 * feet are and what she does. Elli stands at `at`, steps off the ground it has her leave, or goes as play
 * has her go to the seat it gives her, to where she sets down her basket, or to what she takes hold of.
 */
export function actOut(m: LevelModule, s: LevelState, company: Company, id: Id, at: Place, dt = 1 / 60, each?: (c: Company, st: Staging, feet: Vec3, her: Doing) => void) {
  const first = stage(m, s, company, id, elliParts({ x: at.x, y: at.y ?? 0, z: at.z }))!;
  let { staging: st, company: c } = first;
  const said = [...first.say];
  let frames = 0;
  let feet = { x: at.x, y: at.y ?? 0, z: at.z };
  let sitting: Sitting | null = null;
  let [ground, leaving, yaw]: [Area | null, Leaving | null, number] = [null, null, 0];
  let [going, short]: [Going | null, Short | undefined] = [null, undefined];
  let [seat, round]: [SeatDef | null, readonly Flat[]] = [null, []];
  let [beat, setting, reached]: [number, Setting | null, number] = [-1, null, 0];
  let from: Vec3 | null = null;
  const turn = (to: Flat) => {
    if (to.x === 0 && to.z === 0) return;
    const off = Math.atan2(to.x, to.z) - yaw;
    yaw += Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-6 * dt));
  };
  let [hop, asked]: [Hop | null, number] = [null, -1];
  for (;;) {
    const [leaves, watch, shown] = [leavesIn(m, st), watched(m, st), stagedState(m, s, st)];
    /** She goes no further than whatever is in her way, and any of `people`, lets her, as the physics has it, or slides along them. `low` is how high what she steps up on may be. */
    const goes = (v: Flat, low: number, slides: boolean, people = companyParts(m, c)) => {
      const way = inTheWay(m, shown.world, feet.y + low, people);
      const [dx, dz] = [v.x * dt, v.z * dt];
      // Past somebody she slips to the side, however straight at them she goes.
      const aside = people
        .filter((p) => nearest(elliParts(feet), p) < 0.05)
        .map((p) => {
          const [nx, nz] = [p.x - feet.x, p.z - feet.z];
          const n = Math.hypot(nx, nz) || 1;
          const along = (-nz * dx + nx * dz) / n;
          const far = Math.sign(along || 1) * Math.max(Math.abs(along), Math.hypot(dx, dz) * 0.3);
          return [(-nz / n) * far, (nx / n) * far] as const;
        });
      const to = (slides ? [[dx, dz], ...aside, [0, dz], [dx, 0]] : [[dx, dz]]).map(([x, z]) => ({ ...feet, x: feet.x + x!, z: feet.z + z! })).find((p) => !heldUp(elliParts(feet), elliParts(p), way, 0));
      if (to) feet = to;
    };
    if (leaves && leaves !== ground) leaving = setOff(wayOff(m, shown, feet, leaves, watch, companyParts(m, c)), feet, watch);
    ground = leaves;
    const off = stepLeaving(leaving, feet, yaw, watch, dt);
    leaving = off.next;
    if (off.face) turn(off.face);
    if (off.velocity) goes(off.velocity, 0.3, true);
    if (st.beat !== beat) {
      beat = st.beat;
      [setting, reached] = [setsIn(m, s, shown.world, st, feet, companyParts(m, c)), 0];
    }
    if (setting && !setting.done) {
      const { next, velocity, face, reaches } = stepSetting(setting, feet, yaw, dt);
      setting = next;
      goes(velocity, 0.1, true);
      if (face) turn(face);
      else turn(velocity);
      if (reaches || reached > 0) setting = { ...setting, done: (reached += dt) > HANDS_IT };
    }
    const sits = seatIn(m, st);
    if (sits && sits !== seat) round = wayToSeat(m, s, feet, sits, companyParts(m, c));
    seat = sits;
    const taken = carriedIn(m, s.world, st);
    from = taken ? (from ?? { ...feet }) : null;
    const sat = stepSitting(from ? takenAlong(sitting, from) : sitting, seat, from ?? feet, yaw, dt, round);
    sitting = sat.next;
    if (sat.velocity && !from) goes(sat.velocity, 0.1, true);
    if (sat.face) turn(sat.face);
    else if (sat.velocity) turn(sat.velocity);
    if (sat.place) feet = { ...sat.place };
    if (from) feet = { x: (sat.place ?? from).x + taken!.x, y: (sat.place ?? from).y + taken!.y, z: (sat.place ?? from).z + taken!.z };
    const onto = ontoIn(m, st);
    if (onto && st.beat !== asked) hop = hopOnto(onto, feet);
    asked = st.beat;
    if (hop) ({ next: hop, place: feet } = stepHop(hop, dt));
    const holds = holdingIn(m, s.world, st, ELLI, feet.y);
    if (holds && !hasHold(holds)) {
      going ??= { way: wayTo(m, shown, feet, holds.place, companyParts(m, c), true), walked: 0 };
      const step = stepGoing(going, holds.place, feet, dt);
      going = step.next;
      // She steps up on nothing on the way, so whatever is higher than the floor stops her, or she slides along it.
      // Those who take hold with her go by at the same time, and don't count.
      if (step.velocity) goes(step.velocity, 0.1, true, []);
    }
    const holding: (Standing & { short: Short }) | null = holds && hasHold(holds) ? comesTo(holds, { x: feet.x, z: feet.z, yaw: (yaw * 180) / Math.PI }, short) : null;
    short = holding?.short;
    if (holding) [feet, yaw] = [{ ...feet, ...holding.place }, (holding.yaw * Math.PI) / 180];
    c = stepCompany(m, c, dt, { state: stagedState(m, s, st), elli: { feet, going: { x: 0, z: 0 }, held: null, ground: true }, others: [], seen: () => true }, true);
    const next = play(m, s, c, st, dt, elliParts(feet), setting?.done === false);
    ({ staging: st, company: c } = next);
    said.push(...next.say);
    frames += 1;
    each?.(c, st, feet, { sitting, setting, holds: holding !== null, carried: from !== null });
    if (next.over || frames > 10_000) return { company: settle(m, s, c), seconds: frames * dt, said, frames, feet };
  }
}
