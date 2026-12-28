// Things in a level that sweep over the ground like the hand of a clock, for Elli to jump over: the
// rhythm each keeps, how it comes out of its root and draws back, where every part of it lies, whether
// it touches Elli, and how it is held. One spine serves the rule and the drawing, so what is drawn is
// what touches her. Pure, so it can be tested. See ./README.md, Sweeps.

import { body, paced } from "../traversal/body";
import { JUMP } from "../traversal/step";
import type { FailText, HeldDef, Id, LevelContext, LevelModule, LevelState, Spot, SweepDef, SweepReading } from "./contract";
import { REACTION_S } from "./movers";
import { groundDistance } from "./place";

const DEG = Math.PI / 180;
const GRAVITY = 9.81;
const FRAME = 1 / 60;

/** How sweeps lie and go, as trial values, in metres and seconds of play. A level can set its own thickness, `pass` and `rest`. */
export const SWEEPS = Object.freeze({
  /** How wide one is at its root and at its tip. */
  thick: Object.freeze({ root: 0.3, tip: 0.17 }),
  /** Its height as a share of its width: it lies flat. */
  flat: 0.5,
  pass: 2.4,
  rest: 1.8,
  /** How long its tip lifts before a pass, at the end of each rest. Nothing is offered on it meanwhile, unless it is held. */
  tell: 0.6,
  /** How long it takes to gather speed as a pass begins, and to lose it as it ends. */
  ramp: 0.2,
  /** How far behind its root its tip comes, so that it bends as it goes. It lies straight again as the pass ends. */
  lag: 0.12,
  /** How long it takes to come out of its root and to draw back into it. It touches no one meanwhile. */
  out: 0.6,
  /** The height of the hole it comes out of, above the ground, and how far from it the body has come down to lie on the ground. */
  hole: 0.25,
  droop: 0.6,
  /** How deep she may be in it, or her feet below its top, without being caught: a brush is no capture. */
  graze: 0.04,
  /** How long the time to jump must be, for a jump begun within it to clear it. */
  window: 0.35,
  /** The most of its length, as a share, that may be too near its root to catch anyone. */
  harmless: 0.5,
  /** The nearest to its root that it can be reached and held. */
  near: 0.5,
  /** How far from its tip it is held where the level doesn't say. */
  held: 0.35,
  /** How fast it comes round to the angle it is held at, in degrees a second. */
  turn: 240,
  /** How long it takes to come taut or slack, and how long one pull keeps it taut. */
  taut: 0.12,
  pull: 0.6,
  /** How far it bends aside between its root and where it is held once it lies slack, as a share of that length, how long it takes to, and how much narrower it is when taut. */
  slack: 0.08,
  slacken: 0.8,
  thin: 0.2,
  /** How many parts its spine is worked out in. */
  parts: 24,
});

/** Where a sweep has come to since play last restarted. */
export interface Swing {
  /** How far out of its root it is, from 0 to 1. */
  out: number;
  /** Whether it is drawing back, which it finishes before it comes out again. */
  leaving: boolean;
  /** How long it has been out, in seconds of play, which its rhythm goes by. */
  t: number;
  /** The way it lies held, in degrees, coming round to where the level holds it, or null while it goes by its rhythm. */
  held: number | null;
  /** How far from its root it is held, in metres, or null for near its tip. */
  along: number | null;
  /** How far it has slackened since it was held, from 0 to 1. */
  slack: number;
  /** How taut it is, from 0 to 1, how many pulls it has felt, and how long the last still keeps it taut. */
  taut: number;
  pulls: number;
  pull: number;
}

/** The level's sweeps, `seconds` of play after play last restarted, by id. Never saved. */
export interface Sweeps {
  seconds: number;
  going: Readonly<Record<Id, Swing>>;
}

const IN: Swing = Object.freeze({ out: 0, leaving: false, t: 0, held: null, along: null, slack: 0, taut: 0, pulls: 0, pull: 0 });

/** What the level says of a sweep now: whether it is there, and how it is held. */
interface Said {
  here: boolean;
  held: HeldDef | null;
}
const UNSAID: Said = { here: false, held: null };
const said = new WeakMap<LevelState, WeakMap<LevelModule, Record<Id, Said>>>();

/** What the level says of its sweeps in `state`, read once per state. A check that throws holds as false. */
function sayings(module: LevelModule, state: LevelState): Record<Id, Said> {
  let byModule = said.get(state);
  if (!byModule) said.set(state, (byModule = new WeakMap()));
  let all = byModule.get(module);
  if (all) return all;
  const solved = new Set(state.world.solved);
  const ctx: LevelContext = Object.freeze({ world: state.world, kept: state.kept, variation: state.variation, at: null, solved: (id: Id) => solved.has(id), sweep: () => null });
  const ask = <T>(check: () => T, otherwise: T): T => {
    try {
      return check();
    } catch {
      return otherwise;
    }
  };
  all = Object.fromEntries(
    (module.sweeps ?? []).map((s) => {
      const here = !s.active || ask(() => s.active!(ctx) === true, false);
      return [s.id, { here, held: here && s.held ? ask(() => s.held!(ctx) ?? null, null) : null }];
    }),
  );
  byModule.set(module, all);
  return all;
}

/** Held already: out and still at once, as a save restores it. */
const lying = (h: HeldDef): Swing => ({ ...IN, out: 1, held: h.angle, along: h.along ?? null, slack: 1, taut: h.taut ? 1 : 0, pulls: h.pulls ?? 0 });

/** The sweeps as play restarts, with the world as `state` has it: one that is held lies where it is held, and any other waits in its root. */
export function restartSweeps(module: LevelModule, state: LevelState): Sweeps {
  const says = sayings(module, state);
  return { seconds: 0, going: Object.fromEntries((module.sweeps ?? []).map((s) => [s.id, says[s.id]!.held ? lying(says[s.id]!.held!) : IN])) };
}

/**
 * The sweeps as they would be found lying still, each that is there resting where it first does, or
 * where it is held: what an interaction is asked with where no play runs, as in a check.
 */
export function stillSweeps(module: LevelModule, state: LevelState): Sweeps {
  const says = sayings(module, state);
  return { seconds: REACTION_S, going: Object.fromEntries((module.sweeps ?? []).map((s) => [s.id, says[s.id]!.held ? lying(says[s.id]!.held!) : says[s.id]!.here ? { ...IN, out: 1 } : IN])) };
}

const passOf = (def: SweepDef) => def.pass ?? SWEEPS.pass;
const restOf = (def: SweepDef) => def.rest ?? SWEEPS.rest;
const floorOf = (def: SweepDef) => def.floor ?? 0;

/** How much is left of the rest that a sweep is in `t` seconds after it came out, or 0 while it goes across. */
function restLeft(def: SweepDef, t: number): number {
  return Math.max(0, restOf(def) - (t % (restOf(def) + passOf(def))));
}

/** How far across its arc its root has turned, from 0 to 1, `s` seconds into a pass: evenly, but for gathering and losing speed. */
function across(def: SweepDef, s: number): number {
  const { ramp, lag } = SWEEPS;
  const whole = passOf(def) - lag;
  const even = whole - ramp;
  if (s <= 0) return 0;
  if (s >= whole) return 1;
  if (s < ramp) return (s * s) / (2 * ramp * even);
  if (s > whole - ramp) return 1 - (whole - s) ** 2 / (2 * ramp * even);
  return (s - ramp / 2) / even;
}

/** The way its root points, in degrees, `t` seconds after it came out. */
function wayAt(def: SweepDef, t: number): number {
  const leg = restOf(def) + passOf(def);
  const round = Math.max(0, t) % (2 * leg);
  const back = round >= leg;
  const k = across(def, (back ? round - leg : round) - restOf(def));
  return def.from + (def.to - def.from) * (back ? 1 - k : k);
}

/** The way its body points `r` metres from its root, in radians: further out it is a little behind, as the part before it was. */
function wayOut(def: SweepDef, swing: Swing, r: number): number {
  return (swing.held ?? wayAt(def, swing.t - SWEEPS.lag * (r / def.length) ** 2)) * DEG;
}

/** A part of a sweep's spine: the middle of its body `r` metres from its root, and how wide and how high it is there. */
export interface Knot {
  x: number;
  y: number;
  z: number;
  r: number;
  wide: number;
  high: number;
}

const smooth = (u: number) => {
  const v = Math.min(1, Math.max(0, u));
  return v * v * (3 - 2 * v);
};

/** The spine at `k` of the way from its root, 0, to the end of its tip, 1. */
export function knotAt(def: SweepDef, swing: Swing, k: number): Knot {
  const thick = def.thick ?? SWEEPS.thick;
  const r = def.length * swing.out * k;
  const wide = (thick.root + (thick.tip - thick.root) * k) * (1 - SWEEPS.thin * swing.taut);
  const high = wide * SWEEPS.flat;
  const way = wayOut(def, swing, r);
  const lies = floorOf(def) + high / 2;
  const hole = def.root.y ?? floorOf(def) + SWEEPS.hole;
  const slack = hole + (lies - hole) * smooth(r / SWEEPS.droop);
  // Taut, it runs straight from its root to where it is fixed, and lies on the ground beyond. Slack,
  // it lies in a lazy bend between the two, towards the middle of its arc, where it has room.
  const along = swing.along ?? def.length - SWEEPS.held;
  const u = Math.min(1, r / along);
  const straight = hole + (lies - hole) * u;
  const middle = ((def.from + def.to) / 2) * DEG;
  const aside = swing.held === null ? 0 : (way > middle ? -1 : 1) * SWEEPS.slack * along * swing.slack * (1 - swing.taut) * Math.sin(Math.PI * u) ** 2;
  return { x: def.root.x + Math.sin(way) * r + Math.cos(way) * aside, y: slack + (straight - slack) * swing.taut, z: def.root.z + Math.cos(way) * r - Math.sin(way) * aside, r, wide, high };
}

/** The whole spine, from its root to the end of its tip, in `parts` parts. */
export function spineOf(def: SweepDef, swing: Swing, parts: number = SWEEPS.parts): Knot[] {
  return Array.from({ length: parts + 1 }, (_, i) => knotAt(def, swing, i / parts));
}

/** How high its back is above the ground it lies on, `along` metres from its root: where a hand takes hold of it, and a blow lands. */
export function gripOf(def: SweepDef, along: number): number {
  return knotAt(def, { ...IN, held: def.from }, Math.min(1, Math.max(0, along / def.length))).high;
}

/** How high its tip is lifted, from 0 to 1: up over the end of each rest, and down again as the pass begins. Shown only: the rule takes it where it lies. */
export function tipLift(def: SweepDef, swing: Swing): number {
  if (swing.held !== null || swing.out < 1 || swing.leaving) return 0;
  const left = restLeft(def, swing.t);
  if (left > 0) return smooth((SWEEPS.tell - left) / (SWEEPS.tell * 0.6));
  const gone = (swing.t % (restOf(def) + passOf(def))) - restOf(def);
  return 1 - smooth(gone / SWEEPS.ramp);
}

/** The part of the spine nearest `at` on the ground, between `from` metres from its root and the end of its tip, and how far that is. */
function nearestPart(def: SweepDef, swing: Swing, at: Spot, from = 0): Knot & { d: number } {
  // Its tip is round, so its spine ends half its width short of its end.
  const tip = (def.thick ?? SWEEPS.thick).tip / 2 / def.length;
  const [first, last] = [Math.min(1 - tip, from / def.length), 1 - tip];
  let best: (Knot & { d: number }) | null = null;
  let a = knotAt(def, swing, first);
  for (let i = 1; i <= SWEEPS.parts; i++) {
    const b = knotAt(def, swing, first + ((last - first) * i) / SWEEPS.parts);
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const long = dx * dx + dz * dz;
    const u = long === 0 ? 0 : Math.min(1, Math.max(0, ((at.x - a.x) * dx + (at.z - a.z) * dz) / long));
    const mix = (p: number, q: number) => p + (q - p) * u;
    const [x, z] = [mix(a.x, b.x), mix(a.z, b.z)];
    const d = Math.hypot(at.x - x, at.z - z);
    if (!best || d < best.d) best = { x, z, y: mix(a.y, b.y), r: mix(a.r, b.r), wide: mix(a.wide, b.wide), high: mix(a.high, b.high), d };
    a = b;
  }
  return best!;
}

/** Whether its body, all of it out, is in Elli's with her feet at `feet`: near enough on the ground, and her feet below its top. */
function touches(def: SweepDef, swing: Swing, feet: Spot): boolean {
  const part = nearestPart(def, swing, feet);
  if (part.d >= body.radius + part.wide / 2 - SWEEPS.graze) return false;
  const y = feet.y ?? 0;
  return y < part.y + part.high / 2 - SWEEPS.graze && y + body.height > part.y - part.high / 2;
}

/** How long a jump straight up from the ground keeps her feet higher than `h` above it, in seconds. */
function aloftFor(h: number): number {
  const up = paced(JUMP);
  return (2 * Math.sqrt(Math.max(0, up * up - 2 * GRAVITY * Math.max(0, h)))) / GRAVITY;
}

/**
 * How long the time to jump is for Elli standing `r` metres from its root, in seconds: how much longer
 * a jump keeps her feet above it than it takes to go by under her. The least over its arc, but for
 * where it lies against her as it rests, from which she has to move. Never more than a jump's length.
 */
export function jumpWindow(def: SweepDef, r: number): number {
  const [rest, pass] = [restOf(def), passOf(def)];
  const at = (t: number): Swing => ({ ...IN, out: 1, t });
  const arc = Math.abs(def.to - def.from);
  // It goes slowest by whoever stands just clear of where it lies, as it sets off or as it comes to rest.
  const clear = body.radius + knotAt(def, at(0), Math.min(1, Math.max(0, r - body.radius) / def.length)).wide / 2 - SWEEPS.graze;
  if (clear >= r) return 0;
  const beside = Math.asin(clear / r) / DEG + 1;
  const step = 1 / 120;
  let longest = 0;
  for (const off of [beside, arc / 2, arc - beside]) {
    const way = (def.from + Math.sign(def.to - def.from) * off) * DEG;
    const feet = { x: def.root.x + Math.sin(way) * r, y: floorOf(def), z: def.root.z + Math.cos(way) * r };
    // An arc so short that it only goes from one side of her onto her has no going by.
    if (off < beside || off > arc - beside + 1e-9 || touches(def, at(0), feet) || touches(def, at(rest + pass), feet)) return 0;
    let first: number | null = null;
    for (let s = 0; s <= pass; s += step) {
      if (touches(def, at(rest + s), feet)) {
        first ??= s;
        longest = Math.max(longest, s - first);
      } else if (first !== null) break;
    }
  }
  // Play goes by whole frames: up to one is lost at each end of the jump, and one of its going by.
  return Math.max(0, aloftFor(top(def, r)) - longest - 3 * FRAME);
}

/** How high above the ground its top is `r` metres from its root, less what may brush her. */
function top(def: SweepDef, r: number): number {
  const part = knotAt(def, { ...IN, out: 1 }, Math.min(1, Math.max(0, r - body.radius) / def.length));
  return part.y + part.high / 2 - floorOf(def) - SWEEPS.graze;
}

const fair = new WeakMap<SweepDef, Map<number, number>>();

/**
 * How far from its root Elli's middle must be for it to touch her at all, in metres. Nearer than this
 * it takes so long to go by that no jump, or hardly any, would clear it, so there it catches no one: the
 * least distance beyond which the time to jump is at least `SWEEPS.window`. Infinity where even its
 * tip leaves no such time, which the checks refuse.
 */
export function fairFrom(def: SweepDef): number {
  let bySize = fair.get(def);
  if (!bySize) fair.set(def, (bySize = new Map()));
  const known = bySize.get(body.scale);
  if (known !== undefined) return known;
  let [no, yes] = [0, def.length];
  if (jumpWindow(def, yes) < SWEEPS.window) no = yes = Infinity;
  // Further out its parts are thinner and go faster, so the time to jump only grows.
  while (yes - no > 0.01) {
    const r = (no + yes) / 2;
    if (jumpWindow(def, r) >= SWEEPS.window) yes = r;
    else no = r;
  }
  bySize.set(body.scale, yes);
  return yes;
}

/** Comes `by` closer to `to` from `from`, without passing it. */
const toward = (from: number, to: number, by: number) => (Math.abs(to - from) <= by ? to : from + Math.sign(to - from) * by);

/**
 * The sweeps `dt` seconds of play on, with the world as `state` has it. `grip` is one that Elli's
 * hand is on its way to: it lies still until her hand has come, so a press on one that rests always
 * lands.
 */
export function stepSweeps(module: LevelModule, sweeps: Sweeps, dt: number, state: LevelState, grip: Id | null = null): Sweeps {
  const says = sayings(module, state);
  const seconds = sweeps.seconds + Math.max(0, dt);
  const going: Record<Id, Swing> = {};
  for (const def of module.sweeps ?? []) going[def.id] = stepOne(def, sweeps.going[def.id] ?? IN, Math.max(0, dt), says[def.id] ?? UNSAID, seconds, grip === def.id);
  return { seconds, going };
}

/**
 * `dt` seconds of a staged moment: only one the level holds moves, so that what pulls it taut in the
 * moment shows. Every other stays where it is, as all else does that could catch Elli.
 */
export function stepHeld(module: LevelModule, sweeps: Sweeps, dt: number, state: LevelState): Sweeps {
  const says = sayings(module, state);
  const held = (module.sweeps ?? []).filter((def) => says[def.id]?.held && sweeps.going[def.id]?.out === 1);
  if (held.length === 0) return sweeps;
  const going = { ...sweeps.going };
  for (const def of held) going[def.id] = stepOne(def, going[def.id]!, Math.max(0, dt), says[def.id]!, sweeps.seconds, false);
  return { ...sweeps, going };
}

function stepOne(def: SweepDef, was: Swing, dt: number, { here, held }: Said, seconds: number, gripped: boolean): Swing {
  if (was.out > 0 && (was.leaving || !here || (was.held !== null && !held))) {
    const out = was.out - dt / SWEEPS.out;
    return out > 0 ? { ...was, out, leaving: true, taut: toward(was.taut, 0, dt / SWEEPS.taut) } : IN;
  }
  if (!here) return IN;
  let { t, held: way } = was;
  const out = held || seconds > REACTION_S ? Math.min(1, was.out + dt / SWEEPS.out) : was.out;
  if (held) way = toward(way ?? (was.out > 0 ? wayAt(def, t) : held.angle), held.angle, dt * SWEEPS.turn);
  else if (was.out === 1) {
    const left = restLeft(def, t);
    t += gripped && left > 0 ? Math.min(dt, left / 2) : dt;
  }
  const pulls = held?.pulls ?? 0;
  const pull = held && pulls > was.pulls ? SWEEPS.pull : Math.max(0, was.pull - dt);
  return { out, leaving: false, t, held: way, along: held ? (held.along ?? null) : was.along, slack: held ? toward(was.slack, 1, dt / SWEEPS.slacken) : 0, taut: toward(was.taut, held && (held.taut || pull > 0) ? 1 : 0, dt / SWEEPS.taut), pulls, pull };
}

/**
 * The sweep that touches Elli with her feet at `feet`, which is a capture, or null: never one that is
 * coming out, drawing back or held, nor nearer its root than `fairFrom`, nor once the level has ended.
 */
export function sweptBy(module: LevelModule, state: LevelState, feet: Spot, sweeps: Sweeps): { by: Id; text: FailText; stage?: Id } | null {
  if (state.world.ending !== null || !module.sweeps?.length) return null;
  const says = sayings(module, state);
  for (const def of module.sweeps) {
    const swing = sweeps.going[def.id];
    const now = says[def.id]!;
    if (!def.catches || !swing || swing.out < 1 || swing.leaving || swing.held !== null || !now.here || now.held) continue;
    const from = groundDistance(def.root, feet);
    if (from > def.length + body.radius || from < fairFrom(def)) continue;
    if (touches(def, swing, feet)) return { by: def.id, text: def.catches.fail, ...(def.catches.stage ? { stage: def.catches.stage } : {}) };
  }
  return null;
}

/** Where each sweep is now, as an interaction reads it, with Elli standing at `at` or nowhere. */
export function readSweeps(module: LevelModule, sweeps: Sweeps, at: Spot | null): Record<Id, SweepReading> {
  return Object.fromEntries(
    (module.sweeps ?? []).map((def) => {
      const swing = sweeps.going[def.id] ?? IN;
      const { out, held } = swing;
      const whole = out === 1 && !swing.leaving;
      const left = restLeft(def, swing.t);
      const near = at && out > 0 ? nearestPart(def, swing, at, SWEEPS.near) : null;
      return [
        def.id,
        Object.freeze({
          out,
          resting: whole && (held !== null || left > 0),
          telling: whole && held === null && left > 0 && left <= SWEEPS.tell,
          held: held !== null,
          angle: held ?? wayAt(def, swing.t),
          near: near && Object.freeze({ location: def.location, x: near.x, z: near.z, y: floorOf(def), along: near.r }),
        }),
      ];
    }),
  );
}
