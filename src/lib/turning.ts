// How an animal turns. One that stands on its feet never spins about its own axis: its head looks
// first, and only past what its neck can do does its body come round, at the pace its feet can step
// it (./footing.ts draws them). One that goes turns along an arc no tighter than its build allows,
// slower into a sharp turn, and one that must turn right about does it on the spot, stepping, before
// it sets off. What flies or swims has no feet on the ground and turns as it likes. Angles are in degrees,
// as an object's yaw: 0 faces +z, 90 faces +x. Pure, so it can be tested.

/** How one animal turns. */
export interface Turns {
  /** How fast it steps round on the spot, in degrees a second. */
  rate: number;
  /** The tightest arc it goes, as a radius in metres. */
  radius: number;
  /** How far its head turns from its chest, either way. */
  head: number;
  /** How far its chest turns ahead of its hips, either way. */
  bend: number;
  /** Whether it flies or swims, and so may turn on the spot without a step. */
  free: boolean;
}

/** Which way an animal faces now, and how it is turning. */
export interface Heading {
  /** The way its hips face. */
  yaw: number;
  /** How fast it turns, in degrees a second, to its left when positive. */
  spin: number;
  /** How far round its head looks, from where its hips face. */
  look: number;
  /** Whether it is stepping round on the spot. */
  turning: boolean;
}

/** Trial values. *Claude's choice, to revisit.* */
export const TURNING = Object.freeze({
  /** How near one that steps round comes to facing what it looks at. */
  enough: 8,
  /** How far off its way it may face and still go at full pace, and how far off it stands and turns first. */
  full: 25,
  halt: 70,
  /** How hard it may lean on its feet in a turn, in m/s²: the faster it goes, the wider it turns. */
  grip: 12,
  /** How soon it reaches its turning pace, and how soon its head gets there, in seconds. */
  gather: 0.15,
  glance: 0.25,
});

/** The animals of the library that are only ever seen in the air or in the water. A test holds this against their clips. */
const FREE: ReadonlySet<string> = new Set(["animal_bee", "animal_duck", "animal_ruffe", "animal_stork"]);

/** How far the head and the body of each turn, where it isn't like a grazing animal's: 55 and 16. */
const BUILDS: Readonly<Record<string, readonly [head: number, bend: number]>> = {
  animal_wolf: [65, 34],
  animal_fox: [65, 34],
  animal_dog: [65, 34],
  animal_hare: [70, 26],
  animal_bear: [50, 24],
  // Birds turn their heads far, and an owl's nearly all the way round, but have no waist to bend.
  animal_owl: [120, 8],
  animal_raven: [80, 8],
  animal_tit: [80, 8],
  animal_monster_bird: [70, 8],
  animal_frog: [15, 0],
  animal_rat: [40, 0],
  animal_dung_beetle: [8, 0],
};

const within = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

/** The shorter way round from `from` to `to`, between -180 and 180. */
export const round = (from: number, to: number): number => ((((to - from) % 360) + 540) % 360) - 180;

const upright = (yaw: number) => ((yaw % 360) + 360) % 360;

/**
 * How the library figure `asset`, with or without its `library:`, turns at `height` metres tall, or
 * null for one that isn't an animal. `flies` is for a bird on the wing. The larger, the slower.
 */
export function turnsOf(asset: string, height: number, flies = false): Turns | null {
  const id = asset.replace(/^library:/, "");
  if (!id.startsWith("animal_")) return null;
  const [head, bend] = BUILDS[id] ?? [55, 16];
  const tall = Math.max(0.05, height);
  return { rate: within(80 / tall ** 1.6, 45, 200), radius: 0.6 * tall, head, bend, free: flies || FREE.has(id) };
}

/** An animal that faces `yaw` and is still. */
export const facing = (yaw: number): Heading => ({ yaw: upright(yaw), spin: 0, look: 0, turning: false });

/** Turned `dt` seconds on at up to `most` towards `goal`, easing off as it comes there. */
function spun(h: Heading, goal: number, most: number, dt: number): Pick<Heading, "yaw" | "spin"> {
  const off = round(h.yaw, goal);
  const wanted = Math.sign(off) * Math.min(most, Math.abs(off) / TURNING.gather);
  const spin = h.spin + (wanted - h.spin) * (1 - Math.exp(-dt / (TURNING.gather / 2)));
  const by = spin * dt;
  // Never past it.
  if (Math.abs(by) >= Math.abs(off) && Math.sign(by) === Math.sign(off)) return { yaw: upright(goal), spin: 0 };
  return { yaw: upright(h.yaw + by), spin };
}

const glanced = (from: number, to: number, dt: number) => from + (to - from) * (1 - Math.exp(-dt / TURNING.glance));

/**
 * An animal that stands, `dt` seconds on, looking at what lies at `goal`: with its head alone while
 * its neck reaches, and once it doesn't, stepping round until it faces it within `enough`.
 */
export function stand(h: Heading, goal: number, dt: number, turns: Turns, enough: number = TURNING.enough): Heading {
  const off = Math.abs(round(h.yaw, goal));
  const turning = turns.free || (h.turning ? off > enough : off > Math.max(turns.head, enough));
  const next = turning ? spun(h, goal, turns.rate, dt) : spun(h, h.yaw, turns.rate, dt);
  const reach = turns.head + (turning ? turns.bend : 0);
  return { ...next, turning: turning && !turns.free, look: glanced(h.look, within(round(next.yaw, goal), -reach, reach), dt) };
}

/** How fast an animal going at `speed` metres a second may turn, in degrees a second. */
export function steers(speed: number, turns: Turns): number {
  if (turns.free || speed <= 0) return turns.rate;
  const arc = (Math.min(speed / turns.radius, TURNING.grip / speed) * 180) / Math.PI;
  return Math.max(turns.rate, arc);
}

/** The share of its speed an animal facing `yaw` can go at towards `goal`: none until it nearly faces its way, all once it does. */
export const shareOf = (yaw: number, goal: number, turns: Turns): number =>
  turns.free ? 1 : within((TURNING.halt - Math.abs(round(yaw, goal))) / (TURNING.halt - TURNING.full), 0, 1);

/** An animal that goes, `dt` seconds on, turning towards `goal` at `speed` metres a second. */
export function go(h: Heading, goal: number, speed: number, dt: number, turns: Turns): Heading {
  const next = spun(h, goal, steers(speed, turns), dt);
  const reach = turns.head * 0.6 + turns.bend;
  return { ...next, turning: shareOf(next.yaw, goal, turns) === 0, look: glanced(h.look, within(round(next.yaw, goal), -reach, reach), dt) };
}

/** How far the chest of an animal turning as `h` does is ahead of its hips, at `speed`: as far as it bends in its tightest turn. */
export const bendOf = (h: Heading, speed: number, turns: Turns): number => within(h.spin / steers(speed, turns), -1, 1) * turns.bend;
