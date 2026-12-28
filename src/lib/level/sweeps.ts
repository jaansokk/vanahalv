// Things in a level that sweep over the ground like the hand of a clock, for Elli to jump over: the
// rhythm each keeps, how it comes out of its root and draws back, where every part of it lies, whether
// it touches Elli, and how it is held. One spine serves the rule and the drawing, so what is drawn is
// what touches her. Pure, so it can be tested. See ./README.md, Sweeps.

import { body, paced } from "../traversal/body";
import { JUMP } from "../traversal/step";
import type { FailText, HeldDef, Id, LevelContext, LevelModule, LevelState, Spot, SweepDef, SweepReading } from "./contract";
import { coilAt, type Hold, type Taken } from "./grapple";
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
  /** How long one that has died takes to go limp, to dry, and to fall to dust: from when to when each is, as shares of it. */
  dies: 4.2,
  limp: [0, 0.14],
  dries: [0.12, 0.5],
  dust: [0.46, 1],
  /** How many parts its spine is worked out in. */
  parts: 24,
} as const);

/**
 * How one goes that is a `whip` (./contract.ts), as trial values, in metres, seconds of play and
 * degrees: the same rhythm, and a body that follows its root like a lash. All of it is in the spine
 * that touches Elli, and so in what `jumpWindow` reckons with.
 */
export const WHIP = Object.freeze({
  /** How far behind its root its tip comes, and how long before the pass is over its root is there. */
  lag: 0.46,
  early: 0.3,
  /**
   * How far its tip shoots past the end of its arc before it is drawn back to it, in how long. It comes
   * back no further than its end: whoever has jumped over it beside there would have it under her again.
   */
  over: 7,
  swing: 0.62,
  /** The waves that run out along it as it goes: how far to either side, how many there are along it, and how many leave its root a second. */
  waves: Object.freeze({ side: 0.17, along: 1.35, beats: 1.15, fades: 0.7 }),
  /** The lazy bends it lies in, which it never quite loses. */
  bends: Object.freeze({ side: 0.075, along: 1.1 }),
  /** How long it swings on into its rest, before it lies still enough to be struck, and how long its end is, which never does. */
  settle: 0.45,
  end: 1,
  /** How its end searches as the rest of it lies still: how far to either side and how high it goes, and how often. */
  search: Object.freeze({ side: 0.36, lift: 0.2, often: 0.62 }),
  /** How high it rears as the sign that it is about to go, and how far it draws back first. */
  rears: Object.freeze({ lift: 0.42, back: 0.24 }),
  /** The end beyond where it is held: how far round it slaps, and how far that is towards the middle of its arc, where it has room, in degrees, how high, and how many times a second. */
  slaps: Object.freeze({ round: 46, towards: 32, lift: 0.42, often: 1.55 }),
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
  /** How long it has been held, which its end slaps about by, and how far gone it is since it died, from 0 to 1. */
  since: number;
  dead: number;
  /** Where Elli has hold of it in a staged moment, and how it has her. Null for as good as always. */
  hold: Hold | null;
  taken: Taken | null;
}

/** The level's sweeps, `seconds` of play after play last restarted, by id. Never saved. */
export interface Sweeps {
  seconds: number;
  going: Readonly<Record<Id, Swing>>;
}

const IN: Swing = Object.freeze({ out: 0, leaving: false, t: 0, held: null, along: null, slack: 0, taut: 0, pulls: 0, pull: 0, since: 0, dead: 0, hold: null, taken: null });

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
  const ctx: LevelContext = Object.freeze({ world: state.world, kept: state.kept, variation: state.variation, at: null, solved: (id: Id) => solved.has(id), sweep: () => null, companion: () => null });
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
const lying = (h: HeldDef): Swing => ({ ...IN, out: 1, held: h.angle, along: h.along ?? null, slack: 1, taut: h.taut ? 1 : 0, pulls: h.pulls ?? 0, dead: h.dead ? 1 : 0 });

/** The sweeps as play restarts, with the world as `state` has it: one that is held lies where it is held, and any other waits in its root. */
export function restartSweeps(module: LevelModule, state: LevelState): Sweeps {
  // Worked out here, once, and not as she first comes near one in play.
  for (const s of module.sweeps ?? []) if (s.catches) fairFrom(s);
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

/** Whether a sweep `t` seconds after it came out lies still enough to be struck: a whip swings on into its rest first. */
const settled = (def: SweepDef, t: number) => !def.whip || t < restOf(def) || t % (restOf(def) + passOf(def)) >= WHIP.settle;
/** The part of a sweep's length that Interact reaches: all but what is by its root, and not the end of a whip, which never lies still. */
const reachable = (def: SweepDef): readonly [number, number] => def.reach ?? [SWEEPS.near, def.whip ? def.length - WHIP.end : def.length];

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

/** Where a part of its body is, besides straight out from its root: the way it points, in radians, how far aside of that it is, towards `to`, and how high it is lifted. */
interface Bend {
  way: number;
  aside: number;
  lift: number;
}

/** The way its body points `r` metres from its root: further out it is a little behind, as the part before it was. */
function wayOut(def: SweepDef, swing: Swing, r: number): Bend {
  if (def.whip) return lashed(def, swing, r);
  return { way: (swing.held ?? wayAt(def, swing.t - SWEEPS.lag * (r / def.length) ** 2)) * DEG, aside: 0, lift: 0 };
}

/** How far across its arc a whip's root has turned, from 0 to 1, `s` seconds into a pass. */
function whipped(def: SweepDef, s: number): number {
  const whole = passOf(def) - WHIP.early;
  const [u, soft] = [Math.min(1, Math.max(0, s / whole)), 0.1];
  // Gathering speed and losing it over the same share at either end, and evenly between.
  if (u < soft) return (u * u) / (2 * soft * (1 - soft));
  if (u > 1 - soft) return 1 - (1 - u) ** 2 / (2 * soft * (1 - soft));
  return (u - soft / 2) / (1 - soft);
}

const TURN = 2 * Math.PI;
/** How far aside waves of its body go `u` of the way out: none at its root, where its hole holds it. */
const loose = (u: number) => smooth(u / 0.75) * (0.6 + 0.4 * u);

/**
 * How a whip lies `r` metres from its root. Its rhythm is every sweep's. Within it each part follows
 * the part before it, waves run out along it, its tip shoots past the end and is drawn back, and while
 * its body lies still its end goes on searching from side to side, and rears before it goes.
 */
function lashed(def: SweepDef, swing: Swing, r: number): Bend {
  const u = r / def.length;
  const { waves, bends, search, rears } = WHIP;
  const bend = bends.side * loose(u) * Math.sin(TURN * (bends.along * u + 0.1));
  if (swing.held !== null) return { way: swing.held * DEG, aside: 0, lift: 0 };
  const [rest, pass] = [restOf(def), passOf(def)];
  const leg = rest + pass;
  const n = Math.floor(swing.t / leg);
  // How long this rest has lasted, and how long the last pass, or this one, has.
  const rested = swing.t - n * leg;
  const going = rested >= rest;
  const s = going ? rested - rest : n > 0 ? rested + pass : -1;
  const ahead = (going ? n : n - 1) % 2 === 0 ? 1 : -1;
  const [a, b] = ahead === 1 ? [def.from, def.to] : [def.to, def.from];
  const late = s - WHIP.lag * u ** 1.6;
  const over = late - (pass - WHIP.early) + 0.14;
  // Out fast, and back slower.
  const past = over > 0 && over < WHIP.swing ? WHIP.over * u ** 1.5 * Math.sin(Math.PI * (over / WHIP.swing) ** 0.7) ** 2 : 0;
  const angle = s < 0 ? def.from : a + (b - a) * whipped(def, late) + Math.sign(b - a) * past;
  const lively = s < 0 ? 0 : smooth(s / 0.4) * (1 - smooth((s - pass + WHIP.early + 0.35) / waves.fades));
  let aside = bend + waves.side * loose(u) * Math.sin(TURN * (waves.along * u - waves.beats * s)) * lively;
  // It comes out of its root, and draws back in, wriggling.
  if (swing.out < 1) aside += 0.12 * loose(u) * Math.sin(TURN * (2 * u - 2.2 * swing.out));
  // Its end: how far along that a part is, and how far it is into its search and its sign.
  const v = Math.max(0, (r - def.length + WHIP.end) / WHIP.end);
  let lift = 0;
  if (v > 0 && swing.out === 1 && !swing.leaving) {
    const next = Math.sign(def.to - def.from) * (n % 2 === 0 ? 1 : -1);
    const tell = smooth((rested - rest + SWEEPS.tell) / (SWEEPS.tell * 0.7)) * (1 - smooth((rested - rest) / 0.24));
    const looks = smooth((rested - WHIP.settle * (n > 0 ? 0.6 : 0)) / 0.6) * (1 - smooth((rested - rest + SWEEPS.tell) / 0.3));
    const beat = TURN * search.often * rested;
    aside += v ** 2 * (looks * search.side * (Math.sin(beat) + 0.3 * Math.sin(2.7 * beat + 1)) - next * tell * rears.back);
    // Up to smell the air, and down again to feel the floor, its very tip never still.
    lift = v ** 1.5 * (looks * search.lift * (1 + 0.55 * Math.sin(2.1 * beat + 0.6) + 0.3 * v * Math.sin(5.3 * beat)) + tell * rears.lift);
  }
  return { way: angle * DEG, aside, lift };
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
  const { taken } = swing;
  const knot = lyingAt(def, swing, k);
  if (!taken) return knot;
  // It goes over into its coils from how it lay as it caught her.
  const coil = coilAt(def, taken, k, floorOf(def) + (thickOf(def).tip * SWEEPS.flat) / 2, holeOf(def));
  const share = smooth(taken.u / 0.09);
  const go = (a: number, b: number) => a + (b - a) * share;
  const wide = go(knot.wide, knot.wide * coil.share);
  // Round her it is as thick as it is wide, or nearly.
  return { x: go(knot.x, coil.x), y: go(knot.y, coil.y), z: go(knot.z, coil.z), r: knot.r, wide, high: wide * go(SWEEPS.flat, 0.72) };
}

const thickOf = (def: SweepDef) => def.thick ?? SWEEPS.thick;
/** How high the middle of the hole it comes out of is. */
const holeOf = (def: SweepDef) => def.root.y ?? floorOf(def) + SWEEPS.hole;
const middleWay = (def: SweepDef) => ((def.from + def.to) / 2) * DEG;

/** The spine as it lies or goes over the ground, and where it is held or pulled. */
function lyingAt(def: SweepDef, swing: Swing, k: number): Knot {
  const thick = thickOf(def);
  const r = def.length * swing.out * k;
  const dry = span(swing.dead, SWEEPS.dries);
  const wide = (thick.root + (thick.tip - thick.root) * k) * (1 - SWEEPS.thin * swing.taut) * (1 - 0.4 * dry);
  const high = wide * SWEEPS.flat;
  const { way, aside: bent, lift } = wayOut(def, swing, r);
  const lies = floorOf(def) + high / 2;
  const hole = holeOf(def);
  const slack = hole + (lies - hole) * smooth(r / SWEEPS.droop);
  // Taut, it runs straight from its root to where it is fixed, and lies on the ground beyond. Slack,
  // it lies in a lazy bend between the two, towards the middle of its arc, where it has room.
  const along = swing.along ?? def.length - SWEEPS.held;
  const u = Math.min(1, r / along);
  const straight = hole + (lies - hole) * u;
  const inward = way > middleWay(def) ? -1 : 1;
  const aside = swing.held === null ? bent : inward * SWEEPS.slack * along * swing.slack * (1 - swing.taut) * Math.sin(Math.PI * u) ** 2;
  const out = (r: number, aside: number): Spot => ({ x: def.root.x + Math.sin(way) * r + Math.cos(way) * aside, z: def.root.z + Math.cos(way) * r - Math.sin(way) * aside });
  const at = { ...out(r, aside), y: slack + (straight - slack) * swing.taut + lift };
  if (swing.held !== null && r > along && def.whip) {
    const slap = slapped(def, swing, (r - along) / (def.length - along), inward);
    const from = out(along, 0);
    const [q, turned] = [r - along, way + slap.round];
    return { x: from.x + Math.sin(turned) * q, y: at.y + slap.lift, z: from.z + Math.cos(turned) * q, r, wide, high };
  }
  if (swing.hold && r <= along) {
    const { hold } = swing;
    // Up out of the hole straight to her hands, and down from them to where it is held, loose.
    const to = Math.min(along - 0.2, Math.hypot(hold.x - def.root.x, hold.z - def.root.z));
    const past = Math.max(0, (r - to) / (along - to));
    const fixed = out(along, 0);
    const p =
      r <= to
        ? { x: def.root.x + (hold.x - def.root.x) * (r / to), y: hole + (hold.y - hole) * (r / to) - 0.05 * Math.sin((Math.PI * r) / to), z: def.root.z + (hold.z - def.root.z) * (r / to) }
        : { x: hold.x + (fixed.x - hold.x) * past, y: lies + (hold.y - lies) * (1 - Math.min(1, (r - to) / 0.34)) ** 1.6, z: hold.z + (fixed.z - hold.z) * past };
    // What she has pulled in lies in a loop beside her.
    const loop = r <= to ? 0 : inward * 0.24 * Math.sin(Math.PI * past);
    const goes = (a: number, b: number) => a + (b - a) * hold.share;
    return { x: goes(at.x, p.x + Math.cos(way) * loop), y: goes(at.y, p.y), z: goes(at.z, p.z - Math.sin(way) * loop), r, wide, high };
  }
  return { ...at, r, wide, high };
}

/** How far on something is that goes on from one share of a while to another, as `t` of all of it has gone. */
const span = (t: number, [from, to]: readonly [number, number]) => smooth((t - from) / (to - from));

/** How far gone one that has died is, from 0 to 1 each: limp, dry, and fallen to dust. */
export const deathOf = ({ dead }: Swing) => ({ limp: span(dead, SWEEPS.limp), dry: span(dead, SWEEPS.dries), dust: span(dead, SWEEPS.dust) });

/**
 * How the end beyond where a whip is held slaps about, `v` of the way along it: how far round it is
 * from the way the rest lies, in radians, and how high. It jerks from side to side, its tip behind, and
 * comes down on the ground hard, and can't get away. It is still once it has died.
 */
function slapped(def: SweepDef, { since, dead, taut }: Swing, v: number, inward: number): { round: number; lift: number } {
  const { round, towards, lift, often } = WHIP.slaps;
  const t = since - 0.15 * v;
  const beat = TURN * often * t;
  const alive = 1 - span(dead, SWEEPS.limp);
  const wild = alive * (0.8 + 0.2 * taut) * Math.min(1, 0.4 + since);
  const flung = (0.72 * Math.sin(beat * 0.5 + 0.4 * Math.sin(beat * 0.23)) + 0.42 * Math.sin(beat * 1.31 + 1)) * wild;
  const up = (often * t + 100) % 1;
  // Up slowly, and down all at once.
  const slap = up < 0.72 ? smooth(up / 0.72) : 1 - ((up - 0.72) / 0.28) ** 2;
  // Not as high every time.
  const height = lift * (0.55 + 0.45 * Math.sin(beat * 0.37 + 2)) * slap * v ** 1.3 * wild;
  const bend = (0.3 + 0.7 * v) * (inward * (towards * (0.5 + 0.5 * alive)) + round * flung) * DEG;
  return { round: bend * Math.min(1, v * 5 + 0.15), lift: Math.min(height, Math.max(0.2, def.length * 0.2)) };
}

/** The whole spine, from its root to the end of its tip, in `parts` parts. */
export function spineOf(def: SweepDef, swing: Swing, parts: number = SWEEPS.parts): Knot[] {
  return Array.from({ length: parts + 1 }, (_, i) => knotAt(def, swing, i / parts));
}

/** How high its back is above the ground it lies on, `along` metres from its root: where a hand takes hold of it, and a blow lands. */
export function gripOf(def: SweepDef, along: number): number {
  return knotAt(def, { ...IN, held: def.from }, Math.min(1, Math.max(0, along / def.length))).high;
}

/** How high its tip is lifted, from 0 to 1: up over the end of each rest, and down again as the pass begins. Shown only: the rule takes it where it lies. A whip's own spine has its tip where it is. */
export function tipLift(def: SweepDef, swing: Swing): number {
  if (def.whip || swing.held !== null || swing.out < 1 || swing.leaving) return 0;
  const left = restLeft(def, swing.t);
  if (left > 0) return smooth((SWEEPS.tell - left) / (SWEEPS.tell * 0.6));
  const gone = (swing.t % (restOf(def) + passOf(def))) - restOf(def);
  return 1 - smooth(gone / SWEEPS.ramp);
}

/** The spine between `from` metres from its root and `to`, or the end of its tip, in `SWEEPS.parts` parts. */
function lineOf(def: SweepDef, swing: Swing, from = 0, to = def.length): Knot[] {
  // Its tip is round, so its spine ends half its width short of its end.
  const tip = thickOf(def).tip / 2 / def.length;
  const [first, last] = [Math.min(1 - tip, from / def.length), Math.min(1 - tip, to / def.length)];
  return Array.from({ length: SWEEPS.parts + 1 }, (_, i) => knotAt(def, swing, first + ((last - first) * i) / SWEEPS.parts));
}

/** The part of `line` nearest `at` on the ground, and how far that is. */
function nearestPart(line: readonly Knot[], at: Spot): Knot & { d: number } {
  let best: (Knot & { d: number }) | null = null;
  let a = line[0]!;
  for (const b of line.slice(1)) {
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

/** The part of its body, all of it out, that is in Elli's with her feet at `feet`, or null: near enough on the ground, and her feet below its top. */
function against(line: readonly Knot[], feet: Spot): Knot | null {
  const part = nearestPart(line, feet);
  if (part.d >= body.radius + part.wide / 2 - SWEEPS.graze) return null;
  const y = feet.y ?? 0;
  return y < part.y + part.high / 2 - SWEEPS.graze && y + body.height > part.y - part.high / 2 ? part : null;
}
const touches = (def: SweepDef, swing: Swing, feet: Spot): boolean => against(lineOf(def, swing), feet) !== null;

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
  if (def.whip) return whipWindow(def, r);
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

/** How a jump over a whip is reckoned: how many spots of its arc, how many moments a second as it goes and as it rests, how much of the rest before a pass counts to the pass, and how far apart, in metres from its root, it is asked. */
const LASH = { spots: 32, often: 40, resting: 8, before: 0.05, step: 0.25 } as const;

const lies = new WeakMap<SweepDef, Map<number, readonly Knot[]>>();
/** How a whip lies `t` seconds after it came out, worked out once for all the spots it is asked about. */
function lieAt(def: SweepDef, t: number): readonly Knot[] {
  let byTime = lies.get(def);
  if (!byTime) lies.set(def, (byTime = new Map()));
  let line = byTime.get(t);
  if (!line) byTime.set(t, (line = lineOf(def, { ...IN, out: 1, t })));
  return line;
}

/**
 * The same for a whip, whose parts go now faster and now slower and come back a little: the longest she
 * may wait with a jump that keeps her feet over all of it as it goes by, at the worst spot of its arc and
 * just past both ends of it. Where it comes to lie against her, or its end finds her as it searches, she
 * has to move, as ever.
 */
function whipWindow(def: SweepDef, r: number): number {
  const [rest, pass] = [restOf(def), passOf(def)];
  const up = paced(JUMP);
  const dir = Math.sign(def.to - def.from);
  const beyond = WHIP.over * dir;
  let least = aloftFor(0);
  for (const back of [false, true]) {
    const begins = back ? 2 * rest + pass : rest;
    const still = Array.from({ length: Math.ceil((rest - WHIP.settle) * LASH.resting) }, (_, i) => WHIP.settle + i / LASH.resting);
    const resting = [begins - LASH.before, ...still.flatMap((s) => [begins - rest + s, begins + pass + s])].map((t) => lieAt(def, t));
    for (let i = 0; i <= LASH.spots; i++) {
      const way = (def.from - beyond + ((def.to - def.from + 2 * beyond) * i) / LASH.spots) * DEG;
      const feet = { x: def.root.x + Math.sin(way) * r, y: floorOf(def), z: def.root.z + Math.cos(way) * r };
      if (resting.some((line) => against(line, feet))) continue;
      // From when to when a jump may begin to be over it at every moment that it is under her.
      let [first, last] = [-Infinity, Infinity];
      let left = -Infinity;
      for (let s = -LASH.before; s <= pass + WHIP.settle; s += 1 / LASH.often) {
        const part = against(lieAt(def, begins + s), feet);
        if (!part) continue;
        // Come back once she could have landed and jumped again, it is another jump's.
        if (s - left > aloftFor(0)) [first, last] = [-Infinity, Infinity];
        left = s;
        const h = part.y + part.high / 2 - floorOf(def) - SWEEPS.graze;
        const half = Math.sqrt(Math.max(0, up * up - 2 * GRAVITY * Math.max(0, h))) / GRAVITY;
        first = Math.max(first, s - up / GRAVITY - half);
        last = Math.min(last, s - up / GRAVITY + half);
        least = Math.min(least, last - first - 3 * FRAME);
      }
    }
  }
  return Math.max(0, least);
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
  // Further out its parts are thinner and go faster, so the time to jump only grows. A whip's waves are
  // wider out there, so it is asked all along.
  if (def.whip) for (let r = yes - LASH.step; r > 0 && no === 0; r -= LASH.step) jumpWindow(def, r) >= SWEEPS.window ? (yes = r) : (no = r);
  while (yes - no > 0.01) {
    const r = (no + yes) / 2;
    if (jumpWindow(def, r) >= SWEEPS.window) yes = r;
    else no = r;
  }
  bySize.set(body.scale, yes);
  lies.delete(def);
  return yes;
}

/** Comes `by` closer to `to` from `from`, without passing it. */
const toward = (from: number, to: number, by: number) => (Math.abs(to - from) <= by ? to : from + Math.sign(to - from) * by);

/**
 * The sweeps `dt` seconds of play on, with the world as `state` has it. `grip` is one that Elli's
 * hand is on its way to: it lies still until her hand has come, so a press on one that rests always
 * lands. The end of a whip still stirs a little, and may catch her first if she stands close to it,
 * which is meant: striking one is no safe thing.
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

/** How `def`, as it is now, begins to carry off Elli, whose feet are at `feet`, in `seconds`: round from the side of her that it touched. */
export function takes(def: SweepDef, swing: Swing, feet: Spot, seconds: number): Taken {
  const [x, z] = [feet.x - def.root.x, feet.z - def.root.z];
  const part = knotAt(def, { ...swing, hold: null, taken: null }, Math.min(1, Math.hypot(x, z) / def.length));
  // Which side of the line from its root to her it is on: above 0 for towards greater angles.
  const aside = (part.x - feet.x) * z - (part.z - feet.z) * x;
  return { sweep: def.id, u: 0, seconds, from: { x: feet.x, y: floorOf(def), z: feet.z }, side: aside >= 0 ? 1 : -1 };
}

/** What Elli and a sweep have to do with each other in a staged moment now: where she has hold of one, and which has her. */
export interface Grappled {
  hold?: { sweep: Id; at: Hold } | null;
  taken?: Taken | null;
}

/** The sweeps with that in them, or with none of it any more. */
export function grappled(sweeps: Sweeps, { hold, taken }: Grappled): Sweeps {
  const going = Object.fromEntries(
    Object.entries(sweeps.going).map(([id, s]) => {
      const [h, t] = [hold?.sweep === id ? hold.at : null, taken?.sweep === id ? taken : null];
      return [id, s.hold === h && s.taken === t ? s : { ...s, hold: h, taken: t }];
    }),
  );
  return { ...sweeps, going };
}

function stepOne(def: SweepDef, was: Swing, dt: number, { here, held }: Said, seconds: number, gripped: boolean): Swing {
  if (!here && was.dead > 0) return IN;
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
    // Her hand on its way holds it off its pass, and the end of a whip from its search: it feels something.
    t += gripped && left > 0 ? (def.whip ? Math.min(dt * 0.2, left / 2) : Math.min(dt, left / 2)) : dt;
  }
  const pulls = held?.pulls ?? 0;
  const pull = held && pulls > was.pulls ? SWEEPS.pull : Math.max(0, was.pull - dt);
  return { ...was, since: held ? was.since + dt : 0, dead: held?.dead ? Math.min(1, was.dead + dt / SWEEPS.dies) : 0, out, leaving: false, t, held: way, along: held ? (held.along ?? null) : was.along, slack: held ? toward(was.slack, 1, dt / SWEEPS.slacken) : 0, taut: toward(was.taut, held && (held.taut || pull > 0) ? 1 : 0, dt / SWEEPS.taut), pulls, pull };
}

/**
 * The sweep that touches Elli with her feet at `feet`, which is a capture, or null: never one that is
 * coming out, drawing back or held, nor nearer its root than `fairFrom` unless it catches `close` by it,
 * nor once the level has ended.
 */
export function sweptBy(module: LevelModule, state: LevelState, feet: Spot, sweeps: Sweeps): { by: Id; text: FailText; stage?: Id } | null {
  if (state.world.ending !== null || !module.sweeps?.length) return null;
  const says = sayings(module, state);
  for (const def of module.sweeps) {
    const swing = sweeps.going[def.id];
    const now = says[def.id]!;
    if (!def.catches || !swing || swing.out < 1 || swing.leaving || swing.held !== null || !now.here || now.held) continue;
    const from = groundDistance(def.root, feet);
    if (from > def.length + body.radius || (!def.catches.close && from < fairFrom(def))) continue;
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
      const near = at && out > 0 ? nearestPart(lineOf(def, swing, ...reachable(def)), at) : null;
      return [
        def.id,
        Object.freeze({
          out,
          resting: whole && (held !== null || (left > 0 && settled(def, swing.t))),
          telling: whole && held === null && left > 0 && left <= SWEEPS.tell,
          held: held !== null,
          angle: held ?? wayAt(def, swing.t),
          near: near && Object.freeze({ location: def.location, x: near.x, z: near.z, y: floorOf(def), along: near.r }),
        }),
      ];
    }),
  );
}
