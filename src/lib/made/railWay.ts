// The way that the rail across a lane (./things/fences.ts) goes between its two forks, and where along it
// somebody has it in his hands. The rail and the movements of whoever lifts it (../figures/houseMoves.ts)
// both read this, so it goes up and down in his hands, and lies still before he has it and once he has let go.

/** Where the rail turns, how far that is from the forks, how thick the rail is, and how far before the posts it hangs. */
export const RAIL = { pin: 1.5, long: 2.3, r: 0.055, before: 0.14 } as const;
/** How high the underside of the rail lies over the ground in each fork. */
export const FORKS = { low: 0.7, high: 1.9 } as const;
/** How high the forks' tips stand over that. */
export const TIPS = { low: 0.2, high: 0.2 } as const;

/** Where the rail's middle is at the post with the forks: how high, and how far out from where the forks hold it. */
export interface End {
  y: number;
  out: number;
}
export const LIES = {
  low: { y: FORKS.low + RAIL.r, out: 0 },
  // Just over the low fork's tip, and before it.
  out: { y: FORKS.low + TIPS.low + RAIL.r + 0.05, out: 0.28 },
  tried: { y: 1.4, out: 0.28 },
  high: { y: FORKS.high + RAIL.r, out: 0 },
} as const satisfies Readonly<Record<string, End>>;
/** Just clear of the high fork's tip. */
export const OVER = FORKS.high + TIPS.high + RAIL.r + 0.08;

/** A place on the rail's way, with so much of the time gone, and how it comes there: easing, or as something falls or is thrown up. */
export type Step = readonly [u: number, end: End, how?: "falls" | "thrown"];

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Where the rail's end is with `u` of the time gone. */
export function endAt(steps: readonly Step[], u: number): End {
  const i = Math.max(1, steps.findIndex(([at]) => u <= at));
  const [[u0, a], [u1, b, how]] = [steps[i - 1]!, steps[i]!];
  const t = Math.min(1, Math.max(0, (u - u0) / (u1 - u0)));
  const k = how === "falls" ? t * t : how === "thrown" ? 1 - (1 - t) ** 2 : t * t * (3 - 2 * t);
  return { y: mix(a.y, b.y, k), out: mix(a.out, b.out, how ? k * t : k) };
}

/** What a man does with it, in seconds and shares of them: when he has it in his hands, and when it lies again. */
export const RAISES = { seconds: 3.4, has: 0.21, lies: 0.88 } as const;
export const LOWERS = { seconds: 3.6, has: 0.27, lies: 0.83 } as const;

const within = ({ has, lies }: { has: number; lies: number }, share: number) => has + (lies - has) * share;
/** Up out of the low fork, up before the post until it is over the high one, and in and down. */
export const RAISED: readonly Step[] = [
  [0, LIES.low],
  [RAISES.has, LIES.low],
  [within(RAISES, 0.14), { y: LIES.out.y, out: 0.05 }],
  [within(RAISES, 0.25), { y: LIES.out.y + 0.15, out: 0.3 }],
  [within(RAISES, 0.8), { y: OVER, out: 0.3 }],
  [within(RAISES, 0.92), { y: OVER, out: 0.02 }],
  [RAISES.lies, LIES.high],
  [1, LIES.high],
];
/** The same way down. */
export const LOWERED: readonly Step[] = [
  [0, LIES.high],
  [LOWERS.has, LIES.high],
  [within(LOWERS, 0.1), { y: OVER, out: 0.02 }],
  [within(LOWERS, 0.2), { y: OVER, out: 0.3 }],
  [within(LOWERS, 0.77), { y: LIES.out.y + 0.15, out: 0.3 }],
  [within(LOWERS, 0.88), { y: LIES.out.y, out: 0.05 }],
  [LOWERS.lies, LIES.low],
  [1, LIES.low],
];

/** With its end there, how high its underside is `from` metres along from the pin, and how far out it hangs there. */
export const heldAt = ({ y, out }: End, from: number): { up: number; out: number } => ({ up: RAIL.pin + ((y - RAIL.pin) * from) / RAIL.long - RAIL.r, out: (out * from) / RAIL.long });
