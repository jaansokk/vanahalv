// The goal meter: how close the walk is to the player's goal, as the service reads it at each
// scene from the second on. In the move between scenes it shows as a constellation that echoes the
// dream's night sky: each tale visited lights a star on Elli's walk, dim stars stand for the jumps
// expected ahead, and the goal is a bright star at the end, with the reading in words. In a scene a
// short line in the corner keeps the goal and the reading. The meter never marks an exit. Pure, so
// it can be tested.

import type { FacetValue } from "./sceneSpec";

/** Whether the last jump brought the walk closer to the goal, took it further, or left it about the same. */
export type Trend = "closer" | "further" | "same";

/** The player's goal, as the service holds it once the player has chosen one. */
export interface Goal {
  label: string;
  facets: FacetValue[];
  /** The goal card it came from, or null for a goal in the player's own words. */
  card: string | null;
}

/** A goal facet the scene's tale carries, as the service traces it. Its quote is not shown. */
export interface GoalMatch {
  facet: FacetValue;
}

/** The service's reading of the goal meter at a scene, from the second scene on. */
export interface Meter {
  /**
   * The expected jumps to a tale that fits the goal, under the best choices from the options and
   * exits this scene offers: 0 at such a tale, null where there is no finite estimate.
   */
  distance: number | null;
  /** The best chance, over the scene's options and exits, of reaching the goal on the next jump. */
  chance: number | null;
  /** How this reading compares with the previous scene's. */
  trend: Trend | null;
  /** The goal facets this tale carries. */
  matches: GoalMatch[];
}

const TRENDS: readonly Trend[] = ["closer", "further", "same"];

const isFacet = (f: unknown): f is FacetValue =>
  typeof f === "object" && f !== null && typeof (f as FacetValue).facet === "string" && typeof (f as FacetValue).value === "string";

const finiteOrNull = (n: unknown): number | null => (typeof n === "number" && Number.isFinite(n) ? n : null);

/**
 * The service's meter, as `service/app.py` sends it, or null when there is none, as in the first
 * scene. A field it leaves out or sends in another shape reads as unknown, so a partial meter never
 * stops the game.
 */
export function readMeter(raw: unknown): Meter | null {
  if (typeof raw !== "object" || raw === null) return null;
  const m = raw as Record<string, unknown>;
  const distance = finiteOrNull(m.distance);
  const chance = finiteOrNull(m.chance);
  const trend = TRENDS.find((t) => t === m.trend) ?? null;
  const matches = Array.isArray(m.matches)
    ? m.matches.flatMap((x: unknown) => {
        const facet = typeof x === "object" && x !== null ? (x as { facet?: unknown }).facet : undefined;
        return isFacet(facet) ? [{ facet: { facet: facet.facet, value: facet.value } }] : [];
      })
    : [];
  return { distance: distance !== null && distance < 0 ? null : distance, chance: chance === null ? null : Math.min(1, Math.max(0, chance)), trend, matches };
}

/** The service's goal, or null when the quest has none yet, or it comes in another shape. */
export function readGoal(raw: unknown): Goal | null {
  if (typeof raw !== "object" || raw === null) return null;
  const g = raw as Record<string, unknown>;
  if (typeof g.label !== "string" || !g.label.trim()) return null;
  const facets = Array.isArray(g.facets) ? g.facets.filter(isFacet).map((f) => ({ facet: f.facet, value: f.value })) : [];
  return { label: g.label, facets, card: typeof g.card === "string" ? g.card : null };
}

// How the facets' names read, as the text prototype writes them.
const FACET_NAMES: Record<string, string> = {
  action: "action",
  role: "role",
  item_function: "item",
  setting: "setting",
  mechanic: "mechanic",
};

/** A facet as the text prototype writes it, such as "kindness (action)". */
export function facetText(f: FacetValue): string {
  return `${f.value.replaceAll("_", " ")} (${FACET_NAMES[f.facet] ?? f.facet.replaceAll("_", " ")})`;
}

/** The reading in words, in parts, so the trend can be set apart. */
export interface Reading {
  /** How far the goal is, such as "About 2.4 jumps", or that this tale fits it. */
  distance: string;
  trend: Trend | null;
  /** The trend in words, such as "closer", or null in the first measured scene's absence of one. */
  trendText: string | null;
  /** The best chance on the next jump, such as "up to 38% on the next jump", or null when there is none to give. */
  chance: string | null;
  /** The goal facets this tale carries, such as "This tale has: helper (role)", or null for none. */
  carries: string | null;
}

const TREND_TEXT: Record<Trend, string> = { closer: "closer", further: "further", same: "about the same" };

/** The distance in words: the expected jumps to one decimal, as the text prototype rounds them. */
export function distanceText(distance: number | null): string {
  if (distance === 0) return "This tale fits your goal";
  if (distance === null) return "No distance estimate for this tale";
  const jumps = Math.round(distance * 10) / 10;
  return `About ${jumps} ${jumps === 1 ? "jump" : "jumps"}`;
}

/** The best chance of reaching the goal on the next jump in words, or null at the goal or with no estimate. */
export function chanceText(meter: Meter): string | null {
  if (meter.distance === 0 || meter.chance === null) return null;
  if (meter.chance === 0) return "no chance on the next jump";
  const percent = Math.round(meter.chance * 100);
  return percent === 0 ? "under 1% on the next jump" : `up to ${percent}% on the next jump`;
}

/** The reading in words. A walk that has `ended` has no next jump, so the chance is left out. */
export function readingOf(meter: Meter, ended = false): Reading {
  return {
    distance: distanceText(meter.distance),
    trend: meter.trend,
    trendText: meter.trend ? TREND_TEXT[meter.trend] : null,
    chance: ended ? null : chanceText(meter),
    carries: meter.matches.length > 0 ? `This tale has: ${meter.matches.map((m) => facetText(m.facet)).join(", ")}` : null,
  };
}

/** The reading on one line, as the constellation and the corner show it, without what the tale carries. */
export function readingLine(r: Reading): string {
  return [r.distance, r.trendText, r.chance].filter((part): part is string => part !== null).join(" · ");
}

// The constellation

/**
 * Where a move between scenes sets out from: the goal, how many tales the walk has visited, and
 * the distance at the tale it leaves. `before` is undefined where the walk has no reading yet, as
 * in the first scene, whose meter the service doesn't send, and null where it has no estimate.
 */
export interface Departure {
  goal: string;
  visited: number;
  before: number | null | undefined;
}

/**
 * Where a move between scenes lands, once its answer has come: the tales visited, the new reading,
 * and whether the walk has ended there, as when it used its last jump, so that no jump lies ahead.
 */
export interface Landing {
  visited: number;
  meter: Meter | null;
  ended: boolean;
}

/**
 * The kinds of star: the tales already walked, the one Elli stands at, the next tale while it is
 * being found, the jumps expected ahead, the goal, and the goal once the walk has reached it.
 */
export type StarKind = "walked" | "here" | "seeking" | "ahead" | "goal" | "reached";

export interface Star {
  /** Stable across a move, so the next tale's star stays the same star once it is found. */
  key: string;
  kind: StarKind;
  x: number;
  y: number;
}

export interface Link {
  key: string;
  from: Star;
  to: Star;
  /** Walked links join tales visited, drawn solid; the rest, ahead, are dashed. */
  walked: boolean;
}

export interface Constellation {
  stars: Star[];
  links: Link[];
}

/** The constellation's drawing space, which the veil scales to fit. */
export const SKY = { width: 560, height: 200 };

/** At most this many stars stand for the jumps expected ahead, however far the goal is. */
export const MAX_AHEAD = 5;

// The walk runs from the lower left up to the goal at the upper right, and wavers a little, the
// same way for the same star on every move.
const LEFT = 44;
const RIGHT = 500;
const LOW = 150;
const HIGH = 62;
const WAVER = [0, -16, 12, -6, 14, -12, 8, -14, 10, -4, 16, -10];

/**
 * How many stars stand between the tale Elli is at and the goal: the expected jumps, rounded, less
 * the one that reaches the goal. None at the goal, or without an estimate.
 */
export function aheadOf(distance: number | null | undefined): number {
  if (distance === undefined || distance === null || distance <= 0) return 0;
  return Math.min(MAX_AHEAD, Math.max(0, Math.round(distance) - 1));
}

/**
 * The constellation for a move between scenes: before its answer comes, the walk so far, a star
 * being sought for the next tale, the jumps expected ahead from the last reading, and the goal; once
 * the answer has landed, the walk with the new tale lit and the jumps ahead from the new reading. A
 * walk that reaches the goal ends on it.
 */
export function constellationOf(departure: Departure, landing: Landing | null): Constellation {
  const kinds: { key: string; kind: StarKind }[] = [];
  const walk = (lit: number, here: boolean) => {
    for (let i = 0; i < lit; i++) kinds.push({ key: `t${i}`, kind: here && i === lit - 1 ? "here" : "walked" });
  };
  let ahead: number;
  const reached = landing?.meter?.distance === 0;
  if (!landing) {
    walk(departure.visited, true);
    kinds.push({ key: `t${departure.visited}`, kind: "seeking" });
    // The star being sought is the first of the jumps the last reading expected.
    ahead = Math.max(0, aheadOf(departure.before) - 1);
  } else if (reached) {
    // The walk ends on the goal's own star.
    walk(landing.visited - 1, false);
    ahead = 0;
  } else {
    walk(landing.visited, true);
    // A walk that has ended has no jumps ahead to draw, only the way it didn't go.
    ahead = landing.ended ? 0 : aheadOf(landing.meter?.distance);
  }
  for (let i = 0; i < ahead; i++) kinds.push({ key: `a${i}`, kind: "ahead" });
  kinds.push({ key: "goal", kind: reached ? "reached" : "goal" });

  const last = kinds.length - 1;
  const stars = kinds.map(({ key, kind }, i): Star => {
    const t = last === 0 ? 1 : i / last;
    const waver = i === 0 || i === last ? 0 : WAVER[i % WAVER.length]!;
    return { key, kind, x: LEFT + t * (RIGHT - LEFT), y: LOW + t * (HIGH - LOW) + waver };
  });
  const links = stars.slice(1).map((to, i): Link => {
    const from = stars[i]!;
    const done = (s: Star) => s.kind === "walked" || s.kind === "here" || s.kind === "reached";
    return { key: `${from.key}-${to.key}`, from, to, walked: done(from) && done(to) };
  });
  return { stars, links };
}

/** What a move's answer says about where the walk stands: a scene, the end of the quest, or the dream. */
export type Arrived = { phase: "scene"; index: number; meter: Meter | null } | { phase: "over"; index: number | null; meter: Meter | null } | { phase: "dream" };

/**
 * Where a move lands, from the answer it got: a new tale visited, with its reading, or null when
 * the answer brings no new tale, as when the walk ends at an exit that leads to none.
 */
export function landingOf(departure: Departure, next: Arrived): Landing | null {
  if (next.phase === "dream" || next.index === null) return null;
  const visited = next.index + 1;
  return visited > departure.visited ? { visited, meter: next.meter, ended: next.phase === "over" } : null;
}

/** Where a move sets out from a scene: its goal, the tales visited so far, and its reading. Null in a scene without a goal. */
export function departureFrom(scene: { index: number; goal: Goal | null; meter: Meter | null }): Departure | null {
  if (!scene.goal) return null;
  return { goal: scene.goal.label, visited: scene.index + 1, before: scene.meter ? scene.meter.distance : undefined };
}

/** Where the move from the dream sets out: the goal just chosen, and no tale yet. */
export function departureForGoal(label: string): Departure {
  return { goal: label, visited: 0, before: undefined };
}
