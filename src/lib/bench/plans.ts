// Changes put together, to play with and to time for minutes on end. A phone may start quick and
// then slow its graphics down, so what a change saves in two seconds doesn't say whether the phone
// stays quick with it.

export interface Plan {
  id: string;
  label: string;
  /** What it is, for a person choosing it. */
  says: string;
  /** The ids of its changes, as in `changesFor` (../../world/bench/changes.ts). */
  changes: readonly string[];
}

/** What every plan has. The longer lens leaves fewer things to draw, and makes up for some of what a smaller picture loses. */
const LENS = "lens-1.2";

/** In the order they are timed. The game as it is comes last, so its heat isn't left over for the others. */
export const PLANS: readonly Plan[] = [
  { id: "a", label: "Plan A", says: "pixel ratio 1, no smooth edges, a lens 1.2 times as long", changes: ["ratio-1", LENS, "edges"] },
  { id: "e", label: "Plan E", says: "Plan C without shadows, bloom, grading and grain", changes: ["ratio-1", LENS, "calm", "shadows", "last"] },
  { id: "c", label: "Plan C", says: "Plan A with smooth edges, and patterns that stop where they are too fine to see", changes: ["ratio-1", LENS, "calm"] },
  { id: "d", label: "Plan D", says: "Plan C at a pixel ratio of 1.25", changes: ["ratio-1.25", LENS, "calm"] },
  { id: "now", label: "As it is", says: "the game as it is", changes: [] },
];

/** One frame's time, and when it was shown since the plan began, in ms. */
export interface Beat {
  at: number;
  gap: number;
}

/** The frames a second in each stretch of `each` ms, from the frames shown in it. A last stretch cut short is left out. */
export function rates(beats: readonly Beat[], each: number): number[] {
  const last = beats.at(-1)?.at ?? 0;
  return Array.from({ length: Math.floor(last / each) }, (_, i) => {
    const mine = beats.filter((b) => b.at > i * each && b.at <= (i + 1) * each);
    const time = mine.reduce((sum, b) => sum + b.gap, 0);
    return time > 0 ? (mine.length * 1000) / time : 0;
  });
}

export interface Timed {
  plan: Pick<Plan, "label" | "says">;
  picture: string;
  /** Frames a second in each stretch, from the first. */
  rates: number[];
  /** How many times a second the browser let the page draw at the end of the rest before it, with nothing drawn. */
  free: number;
  /** How long the fixed piece of code (./speed.ts) took right after it, in ms. */
  code: number;
}

/** Whether the browser itself holds the page back. Safari halves a page's 60 in Low Power Mode, and may when the phone is hot. */
export const held = (free: number): boolean => free < 45;
export const HELD = "The browser lets the page draw only about 30 times a second, as Safari does in Low Power Mode";

export interface TimedPlace {
  place: string;
  view: string;
  /** How long each stretch and each rest before a plan is, in ms. */
  each: number;
  rest: number;
  timed: Timed[];
}

/** Whether play kept its first speed: its last third beside its first stretches. */
export function kept(perSecond: readonly number[]): string {
  if (perSecond.length < 3) return "too short to say";
  const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const first = Math.max(...perSecond.slice(0, 2));
  const late = mean(perSecond.slice(-Math.ceil(perSecond.length / 3)));
  const lowest = Math.min(...perSecond);
  const ends = `${Math.round(late)} a second at the end, ${Math.round(lowest)} at the lowest`;
  return late >= first * 0.85 ? `held steady: ${ends}` : `slowed down from ${Math.round(first)}: ${ends}`;
}

export function plansReport(r: TimedPlace): string {
  const each = Math.round(r.each / 1000);
  return [
    `== ${r.place} (${r.view}), the plans over time`,
    `Frames a second, every ${each} s, each plan after ${Math.round(r.rest / 1000)} s of rest.`,
    ...(r.timed.some((t) => held(t.free)) ? [`THE PAGE WAS HELD BACK. ${HELD}. These figures don't show what the phone can do.`] : []),
    ...r.timed.flatMap((t) => ["", `${t.plan.label}: ${t.plan.says}. ${t.picture}.`, `  ${t.rates.map((v) => String(Math.round(v)).padStart(3)).join(" ")}`, `  It ${kept(t.rates)}.`, `  With nothing drawn before it, the page could draw ${Math.round(t.free)} times a second. Code ran in ${t.code.toFixed(1)} ms right after.`]),
  ].join("\n");
}
