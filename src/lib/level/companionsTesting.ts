// An invented level for the companions' tests and a stand-in for Elli walking it, which checks at
// every frame what must always hold: nobody passes through Elli, another or anything solid, nobody
// is seen to jump, and in a side view nobody who is off Elli's lane comes onto it near her.

import { SPEED } from "../locomotion";
import { paced, type Vec3 } from "../traversal/body";
import { groundBelow } from "../traversal/terrain";
import { elliParts, heights, nearest, type Part } from "./bodies";
import { companyParts, figureInFrame, gather, heightIn, stepCompany, type Company, type Walker } from "./companions";
import { defineLevel, type CompanionDef, type Id, type LevelModule, type LevelState, type Place, type Spot } from "./contract";
import { laneRoom, onHerLane } from "./ground";
import { play, settle, stage, type Staging } from "./moments";
import { locationAt } from "./place";
import { worldTerrain } from "./reach";
import { startLevel } from "./state";
import { shotAt, shotPose } from "./turns";

export const WALK = () => paced(SPEED.walk);
export const RUN = () => paced(SPEED.run);

/** Five figures, two of them small. */
export const FIVE: CompanionDef[] = [
  { id: "ash", name: "t", asset: "library:human_farmer", height: 1.2 },
  { id: "birch", name: "t", asset: "library:human_villager", height: 1.1 },
  { id: "cedar", name: "t", asset: "library:human_adventurer", height: 1.3 },
  { id: "dogwood", name: "t", asset: "library:human_woman_medieval", height: 1.2 },
  { id: "elm", name: "t", asset: "library:human_woman_adventurer", height: 1.25 },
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

export function outing(module: LevelModule, at: Id = module.start, aspect = 16 / 9): Outing {
  const state = started(module);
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
  const solids = worldTerrain(o.module, o.state.world).solids;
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
  const solids = worldTerrain(o.module, o.state.world).solids;
  const posts = companyParts(o.module, o.company);
  const her = elliParts(o.feet);
  posts.forEach((p, i) => {
    const w = o.company.walkers.find((x) => x.id === p.id)!;
    if (nearest(her, p) < -0.02) say(`${p.id} is ${(-nearest(her, p)).toFixed(3)} m into Elli`);
    for (const q of posts.slice(i + 1)) if (nearest([p], q) < -0.005) say(`${p.id} is in ${q.id}`);
    for (const q of [...o.others, ...solids.filter((s) => heights(s)[1] > p.y0 + 0.35)]) if (nearest([p], q) < -0.005) say(`${p.id} is in ${q.id}`);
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

/** Has Elli stand for `seconds`. */
export function stand(o: Outing, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) frame(o, 0, 0);
}

export const walker = (o: Outing, id: Id): Walker => o.company.walkers.find((w) => w.id === id)!;
export const distances = (o: Outing): number[] => o.company.walkers.map((w) => Math.hypot(w.x - o.feet.x, w.z - o.feet.z)).sort((a, b) => a - b);

/** Plays the moment an outcome staged to its end, `dt` a frame, telling `each` of every frame. */
export function actOut(m: LevelModule, s: LevelState, company: Company, id: Id, at: Place, dt = 1 / 60, each?: (c: Company, st: Staging) => void) {
  const first = stage(m, s, company, id)!;
  let { staging: st, company: c } = first;
  const said = [...first.say];
  let frames = 0;
  const around = { state: s, elli: { feet: { x: at.x, y: at.y ?? 0, z: at.z }, going: { x: 0, z: 0 }, held: null, ground: true }, others: [], seen: () => true };
  for (;;) {
    c = stepCompany(m, c, dt, around, true);
    const next = play(m, s, c, st, dt);
    ({ staging: st, company: c } = next);
    said.push(...next.say);
    frames += 1;
    each?.(c, st);
    if (next.over || frames > 10_000) return { company: settle(m, s, c), seconds: frames * dt, said, frames };
  }
}
