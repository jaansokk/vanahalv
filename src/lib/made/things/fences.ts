// A fence of poles between pairs of stakes, in winter, and the one long rail that bars the way through
// it: it turns on a pin at one end, and lies in one of two forks on the post at the other, the low one
// or the high one. Beside that post is a gap that only a child goes through, and an old stump to stand on.

import { Quaternion, Euler, type BufferGeometry } from "three";
import { hash3, mulberry32 } from "../../random";
import type { BodyBox, MadeState, MadeThing, PartPose, Reference, Swarm } from "../contract";
import { cross, ease, mix, plus, ridged, rolls, skin, stem, strewn, every, toned, unit } from "../growing";
import { ball, bent, rod, put, sheet, type Drawn, type V2, type V3 } from "../kit";
import { endAt, FORKS, LIES, LOWERED, LOWERS, OVER, RAIL, RAISED, RAISES, TIPS, type End, type Step } from "../railWay";

/**
 * Snow lying along a pole of radius `r` between two points: as thick as the pole itself, higher here and
 * lower there, round over its edges, and closed at both ends.
 */
export function laidSnow(from: V3, to: V3, r: number, deep: number, seed: number, steps = 6): BufferGeometry {
  const way = unit(plus(to, from, -1));
  const side = unit(cross(way, [0, 1, 0]));
  const up = cross(side, way);
  // Half of what is seen across it, from its foot on the pole to its back.
  const line: readonly V2[] = [[-1.02, 0.1], [-1.06, 0.62], [-0.5, 1], [0.5, 1], [1.06, 0.62], [1.02, 0.1]];
  const [points, faces, tones]: [number[], number[], number[]] = [[], [], []];
  const n = line.length;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const end = i === 0 || i === steps;
    const p = plus(from, plus(to, from, -1), t);
    const h = deep * (0.85 + 0.3 * hash3(i, seed, 2)) * (end ? 0.35 : 1);
    for (const [x, y] of line) {
      points.push(...plus(plus(p, side, x * r * (end ? 0.8 : 1)), up, r * 0.45 + (r * 0.5 + h) * y));
      tones.push(0.86 + 0.2 * y);
    }
    if (i === steps) continue;
    for (let j = 0; j + 1 < n; j++) {
      const q = i * n + j;
      faces.push(q, q + 1, q + n, q + 1, q + n + 1, q + n);
    }
  }
  for (const [q, s] of [[0, 1], [steps * n, -1]] as const) for (let j = 1; j + 1 < n; j++) faces.push(...(s > 0 ? [q, q + j + 1, q + j] : [q, q + j, q + j + 1]));
  return skin(points, faces, tones, seed);
}

/** A knob of snow on what stands up. */
const cap = (at: V3, r: number, high = r * 0.8): BufferGeometry => put(ball(1, [r, high, r], 0.14, 1), at);

/** Snow blown up round the foot of a post, thickest against it. */
const foot = (at: V3, r: number, high: number): BufferGeometry => put(ball(1, [r, high, r * 0.68], 0.16, 1), at);

// ---- The rail across the lane.

/** The posts' middles are so far from the thing's own. The pin's post is at +x, and the one with the forks at -x. */
const POST = { x: 1.15, r: 0.078, pin: 1.86, fork: 2.12 } as const;
/** How far before the posts the rail hangs, on the side it is lifted off to. */
const BEFORE = RAIL.before;
/** Where the rail turns. */
const PIN: V3 = [POST.x, RAIL.pin, BEFORE];
const POLE = { butt: 0.3, past: 0.13 } as const;

/** Which way it lies in each state, the last two and the low ones alike but for how it comes there. */
const ENDS: Readonly<Record<string, End>> = { ...LIES, "low-marked": LIES.low, lowered: LIES.low, slipped: LIES.low, raised: LIES.high };
const LONG = RAIL.long;
const rises = (y: number) => Math.atan((y - PIN[1]) / LONG);
const LOW = rises(LIES.low.y);

/** The rail turned on its pin, so that its other end is there. */
const railAt = ({ y, out }: End): PartPose => ({ turn: [0, Math.atan(out / LONG), LOW - rises(y)], about: PIN });

/**
 * How long the rail takes, in seconds, so that a person's hands can go with it: out of the low fork, from
 * there up to a child's stretch or into the high fork, and down again. A fall is in three: it rocks out
 * of the notch, drops, and bounces. It `slips` by itself: that rocking goes on for more than a second first.
 */
export const RAIL_TAKES = { out: 0.3, up: 0.8, down: 1.05, slips: 3 } as const;

const along = (steps: readonly Step[], u: number): PartPose => railAt(endAt(steps, u));
const { low: lies, out: lifted, tried, high } = LIES;
const isDown = (was: string) => ENDS[was] === lies;
const isUp = (was: string) => ENDS[was] === high;
const bounced: End = { y: lies.y + 0.075, out: 0 };
/** Rocked in its notch by nobody, a little further each time, until it is over the tip. */
const SLIPS: readonly Step[] = [[0, high], [0.05, { y: high.y + 0.03, out: 0.02 }], [0.1, high], [0.16, high], [0.23, { y: high.y + 0.055, out: 0.035 }], [0.3, high], [0.36, high], [0.45, { y: high.y + 0.09, out: 0.04 }], [0.51, { y: high.y + 0.07, out: 0.04 }], [0.59, { y: OVER + 0.02, out: 0.06 }], [0.665, { y: OVER - 0.02, out: 0.3 }], [0.87, lies, "falls"], [0.915, bounced, "thrown"], [0.96, lies, "falls"], [1, lies]];
const WAYS: Readonly<Record<"out" | "high" | "down" | "raised" | "lowered" | "slipped", (u: number, was: string) => PartPose | null>> = {
  // Up over the fork's tip, and then out from it. From above it comes down the same way.
  out: (u, was) => (isDown(was) ? along([[0, lies], [0.65, { y: lifted.y, out: 0.04 }], [1, lifted]], u) : isUp(was) ? along([[0, high], [0.25, { y: OVER, out: 0.02 }], [0.4, { y: OVER - 0.01, out: 0.3 }], [1, lifted]], u) : null),
  // Up before the post until it is over the high fork, and then in and down.
  high: (u, was) => (was === "out" || was === "tried" ? along([[0, LIES[was]], [0.72, { y: OVER, out: 0.3 }], [0.88, { y: OVER, out: 0.02 }], [1, high]], u) : null),
  down: (u, was) => {
    if (isUp(was)) return along([[0, high], [0.09, { y: high.y + 0.03, out: 0.03 }], [0.17, { y: high.y, out: 0 }], [0.3, { y: OVER, out: 0.12 }], [0.36, { y: OVER - 0.02, out: 0.3 }], [0.72, lies, "falls"], [0.83, bounced, "thrown"], [0.94, lies, "falls"], [1, lies]], u);
    if (was === "tried") return along([[0, tried], [0.15, { y: tried.y, out: 0.1 }], [0.45, lies, "falls"], [0.6, bounced, "thrown"], [0.75, lies, "falls"], [1, lies]], u);
    return was === "out" ? along([[0, lifted], [0.2, { y: lifted.y, out: 0.02 }], [0.45, lies, "falls"], [1, lies]], u) : null;
  },
  raised: (u, was) => (isDown(was) ? along(RAISED, u) : null),
  lowered: (u, was) => (isUp(was) ? along(LOWERED, u) : null),
  slipped: (u, was) => (isUp(was) ? along(SLIPS, u) : null),
};

/** A point on the rail as it lies in the low fork, so far from its pin and so far above its middle. */
const onRail = (s: number, over = 0): V3 => [PIN[0] - Math.cos(LOW) * s + Math.sin(LOW) * over, PIN[1] + Math.sin(LOW) * s + Math.cos(LOW) * over, PIN[2]];
const TIP = LONG / Math.cos(LOW) + POLE.past;
/** How far from the pin the snow is gone where somebody held it, one place for each hand. */
const HANDS: readonly V2[] = [[1.3, 1.56], [1.72, 1.98]];

/** A short thick branch that leaves the post towards +z and turns up, and holds the rail between itself and the post. */
function fork(y: number, tip: number): V3[] {
  const x = -POST.x;
  return [[x, y - 0.32, 0.01], [x, y - 0.17, 0.07], [x, y - 0.06, BEFORE], [x, y + 0.045, BEFORE + 0.118], [x, y + tip, BEFORE + 0.165]];
}

function rail(): Drawn[] {
  const { x, r } = POST;
  const old: BufferGeometry[] = [
    rod([x, -0.2, 0], [x + 0.015, POST.pin, -0.01], r * 1.1, r * 0.95, 8, 0.006),
    rod([-x, -0.2, 0], [-x, POST.fork, -0.012], r * 1.18, r * 0.9, 8, 0.006),
  ];
  // The pin is so long that the rail can swing out past the forks.
  const pin = rod([x, PIN[1], 0.02], [x, PIN[1], BEFORE + 0.2], 0.026, 0.023, 7);
  const snow: BufferGeometry[] = [cap([x + 0.015, POST.pin, -0.01], r * 1.05), cap([-x, POST.fork, -0.012], r * 1.05), foot([x, 0, 0], 0.27, 0.09), foot([-x, 0, 0], 0.27, 0.09)];
  const forks: BufferGeometry[] = [];
  for (const k of ["low", "high"] as const) {
    const line = fork(FORKS[k], TIPS[k]);
    // Bare and pale where the rail has lain and worn it.
    forks.push(toned(bent(line, (t) => 0.066 - 0.02 * t, 7, 9), (_x, y) => mix(0.72, 2.1, Math.exp(-(((y - FORKS[k]) / 0.075) ** 2)))));
    snow.push(cap(plus(line[4]!, [0, 0.012, 0]), 0.05));
  }
  // The rail, its bark long gone, thicker at the end that hangs over behind the pin.
  const pole = bent([onRail(-POLE.butt), onRail(0.5, 0.008), onRail(1.4, -0.012), onRail(TIP)], (t) => RAIL.r * (1.2 - 0.24 * t), 9, 12);
  const lying = (from: number, to: number, deep: number, seed: number) => laidSnow(onRail(from), onRail(to), RAIL.r * 0.98, deep, seed, Math.max(3, Math.round((to - from) / 0.17)));
  const [a, b] = HANDS as [V2, V2];
  return [
    ...old.map((geometry): Drawn => ({ surface: "woodGrey", geometry: toned(geometry, (_x, y) => mix(0.62, 0.9, ease(0, 0.9, y))) })),
    ...[toned(pin, 1.2), ...forks].map((geometry): Drawn => ({ surface: "woodGrey", geometry })),
    ...snow.map((geometry): Drawn => ({ surface: "snow", geometry })),
    { surface: "wood", part: "rail", geometry: toned(pole, 0.92) },
    { surface: "snow", part: "rail", geometry: lying(0.13, a[0], 0.05, 3) },
    { surface: "snow", part: "rail", geometry: lying(b[1], TIP - 0.04, 0.05, 4) },
    // What is left between the hands, pressed down.
    { surface: "snow", part: "rail", geometry: lying(a[1] + 0.02, b[0] - 0.02, 0.012, 5) },
    // Unbroken, one strip lies over all of it.
    { surface: "snow", part: "strip", geometry: lying(0.12, TIP - 0.03, 0.055, 6) },
  ];
}

/** Snow shaken off the rail: it falls where the rail comes loose or lands, and lies there. */
const CRUMBS = 16;
/** As the rail is knocked: when it is lifted out, and when it lands again after it has dropped or been laid down. */
const LATE: Readonly<Record<string, number>> = { "low-marked": RAIL_TAKES.down * 0.72, out: 0.08, raised: RAISES.seconds * RAISES.has + 0.08, lowered: LOWERS.seconds * LOWERS.lies, slipped: RAIL_TAKES.slips * 0.87 };
const crumbs: Swarm = {
  kinds: () => [{ surface: "snow", geometry: ball(0.034, [1, 0.7, 1], 0.3, 1) }],
  count: CRUMBS,
  shownIn: ["low-marked", "out", "tried", "high", "raised", "lowered", "slipped"],
  moving: { "low-marked": 1.7, out: 0.9, raised: 1.6, lowered: LOWERS.seconds + 0.4, slipped: RAIL_TAKES.slips + 0.4 },
  comes: () => 1,
  at: (i, state, seconds) => {
    const c = (k: number) => hash3(i * 1.7 + 0.3, k, 5.1);
    const s = 0.5 + 1.95 * ((i + c(1)) / CRUMBS);
    const from = onRail(s, RAIL.r + 0.02);
    const late = LATE[state] ?? -9;
    const size = state === "low" ? 0 : 0.7 + 0.8 * c(2);
    const t = Math.max(0, seconds - late - 0.12 * c(3));
    const y = Math.max(0.015, from[1] - 4.9 * t * t);
    const far = Math.min(t, Math.sqrt((from[1] - 0.015) / 4.9));
    const turn = new Quaternion().setFromEuler(new Euler(c(4) * 3 + far * 6, c(5) * 6, 0));
    return { at: [from[0] + (c(6) - 0.5) * 0.4 * far, y, from[2] + (c(7) - 0.35) * 0.7 * far], turn: [turn.x, turn.y, turn.z, turn.w], size: t > 0 ? size : 0 };
  },
};

const railState = (label: string, state: string, more: Partial<MadeState> = {}): MadeState => ({
  label,
  ...more,
  parts: { ...(state === "low" ? {} : { strip: { hidden: true } }), rail: railAt(ENDS[state]!) },
});

/** The rail as boxes along it, each as high as it is there: whoever is lower goes under. */
const RAILED = 8;
/** Where it is no more than a hand's breadth too low for a child, she ducks: from there up it is as high as she is. */
const DUCKS = { from: 1.03, to: 1.17 } as const;
const bars = (state: string): BodyBox[] => {
  const a = rises(ENDS[state]!.y);
  const from = POST.x - 0.08;
  const long = LONG + POLE.past - 0.12;
  // In the high fork it bars nobody there, but by its pin it is still too low for a man's head.
  return Array.from({ length: state === "high" ? 1 : RAILED }, (_, i): BodyBox => {
    const [x0, x1] = [from - (long * i) / RAILED, from - (long * (i + 1)) / RAILED];
    const y = (x: number) => PIN[1] + Math.tan(a) * (POST.x - x);
    const [under, top] = [Math.min(y(x0), y(x1)) - RAIL.r, Math.max(y(x0), y(x1)) + RAIL.r];
    const low = under > DUCKS.from ? Math.min(Math.max(under, DUCKS.to), top - RAIL.r) : under;
    return { at: [(x0 + x1) / 2, (low + top) / 2, BEFORE], size: [x0 - x1, top - low, 0.12], in: state === "low" ? Object.keys(ENDS).filter(isDown) : state === "high" ? Object.keys(ENDS).filter(isUp) : [state] };
  });
};

const KURGJA: Reference = {
  title: "Talv Kurgjal. Vaade Kurgja-Linnutajale põhjast, CRJM F TR II 964 F 792/14",
  maker: "J. Koppel",
  year: "1981",
  collection: "Eesti Maaelumuuseumid, C. R. Jakobsoni Talumuuseum",
  url: "https://www.muis.ee/museaalview/1853355",
  licence: "none stated",
  took: "",
};
const SAAREMAA: Reference = {
  title: "Kurendikaed (püstandaed) Saaremaal, EPM FP 389:13",
  maker: "maker not stated",
  year: "1995",
  collection: "Eesti Maaelumuuseumid",
  url: "https://www.muis.ee/museaalview/3388553",
  licence: "none stated",
  took: "",
};

const laneRail: MadeThing = {
  id: "lane-rail",
  name: "Rail across a lane, with a low fork and a high one",
  category: "prop",
  settings: ["road", "yard", "village", "field"],
  draw: rail,
  states: {
    low: railState("In the low fork", "low", { seconds: RAIL_TAKES.down, goes: { rail: WAYS.down } }),
    "low-marked": railState("In the low fork, held before", "low-marked", { seconds: RAIL_TAKES.down, goes: { rail: WAYS.down } }),
    out: railState("Lifted out", "out", { seconds: RAIL_TAKES.out, goes: { rail: WAYS.out } }),
    tried: railState("As high as a child reaches", "tried", { seconds: RAIL_TAKES.up }),
    high: railState("In the high fork", "high", { seconds: RAIL_TAKES.up, goes: { rail: WAYS.high } }),
    // As a man takes it there and back, in the time his own movement has.
    raised: railState("Raised into the high fork", "raised", { seconds: RAISES.seconds, goes: { rail: WAYS.raised } }),
    lowered: railState("Lowered into the low fork", "lowered", { seconds: LOWERS.seconds, goes: { rail: WAYS.lowered } }),
    slipped: railState("Rocked out of the high fork by itself", "slipped", { seconds: RAIL_TAKES.slips, goes: { rail: WAYS.slipped } }),
  },
  swarm: crumbs,
  body: [
    { at: [POST.x, POST.pin / 2, 0.07], size: [0.18, POST.pin, 0.34] },
    // Its forks stand out from it on the rail's side alone.
    { at: [-POST.x, POST.fork / 2, 0.015], size: [0.18, POST.fork, 0.21] },
    ...bars("low"),
    ...bars("out"),
    ...bars("tried"),
    ...bars("high"),
  ],
  references: [{ ...KURGJA, took: "Round poles with their bark off and snow lying along them as thick as they are, and stakes with a knob of snow on top" }],
  changed: "One rail in place of a gate, longer and thicker than a fence's poles.",
  guessed: "That a single rail bars the way, its pin, its two forks and how high they are, as they suit a child of six and a grown man. No picture of such a rail from here was found.",
};

// ---- The fence.

const FENCE = { long: 2.5, high: 1.15 } as const;

/** Round a garden: so low that a window behind it is seen over it from the road. */
const LOW_FENCE = { long: 5, high: 0.74 } as const;

/** A length of fence: poles that lie between pairs of stakes, held up by a withy round each pair, from `from` to `to` along x. Five of them, or as many as `rows` says, up to `high`. */
function poles(from: number, to: number, stakes: readonly number[], seed: number, { high, rows }: { high: number; rows: number } = { high: FENCE.high, rows: 5 }): Drawn[] {
  const random = mulberry32(seed);
  const wood: BufferGeometry[] = [];
  const snow: BufferGeometry[] = [];
  for (let i = 0; i < rows; i++) {
    const y = 0.16 + ((high - 0.21) * i) / (rows - 1);
    const r = 0.036 + 0.009 * random();
    // Each goes on past the next one's end, at one side of it or the other.
    const at = (x: number, k: number): V3 => [x, y + 0.05 * (hash3(i, k, seed) - 0.5), (i % 2 ? 0.012 : -0.012) + 0.02 * (hash3(k, i, seed) - 0.5)];
    const [a, b] = [at(from - 0.02 - 0.12 * random(), 1), at(to + 0.02 + 0.12 * random(), 2)];
    const middle = plus(plus(a, plus(b, a, -1), 0.5), [0, -0.018 - 0.02 * random(), 0]);
    wood.push(toned(bent([a, middle, b], (t) => r * (1.1 - 0.2 * t), 6, 5), 0.78 + 0.3 * random()));
    // In two, so that it sags with the pole, and sometimes a piece of it has slid off.
    const deep = i === rows - 1 ? 0.052 : 0.034;
    snow.push(laidSnow(plus(a, [0.05, 0, 0]), middle, r, deep, seed + i, 4), laidSnow(middle, plus(b, [i === 2 ? -0.7 : -0.05, 0, 0]), r, deep, seed + i + 9, 4));
  }
  for (const [k, x] of stakes.entries()) {
    for (const s of [1, -1]) {
      const top = high * (1.14 + 0.28 * random());
      const tip: V3 = [x + 0.05 * s + 0.1 * (random() - 0.5), top, 0.055 * s];
      wood.push(toned(rod([x + 0.02 * s, -0.12, 0.078 * s], tip, 0.03, 0.02, 6), 0.72 + 0.2 * random()));
      snow.push(cap(tip, 0.028));
    }
    // The withies that carry the poles, twisted round both stakes.
    for (const y of [(0.3 + 0.04 * (k % 2)) * high, (0.75 - 0.035 * (k % 2)) * high]) wood.push(toned(bent([[x - 0.045, y, 0.085], [x + 0.05, y + 0.03, 0.09], [x + 0.055, y + 0.02, -0.09], [x - 0.045, y - 0.02, -0.085]], 0.011, 4, 8, true), 0.62));
  }
  return [...wood.map((geometry): Drawn => ({ surface: "woodGrey", geometry })), ...snow.map((geometry): Drawn => ({ surface: "snow", geometry }))];
}

const FENCE_CREDITS = {
  references: [
    { ...KURGJA, took: "All of a winter fence: five long poles, one over another, between pairs of thin stakes that stand far above them, snow lying as thick as the pole on each, and a knob of it on every stake" },
    { ...SAAREMAA, took: "The withies twisted round each pair of stakes, which carry the poles, how unevenly the poles lie, and how each runs on past the end of the next" },
  ],
  changed: "Fewer and thicker stakes and withies, so that they show from far off and many lengths can stand in a row.",
};

const poleFence: MadeThing = {
  id: "pole-fence-snow",
  name: "Fence of poles, in snow",
  category: "prop",
  settings: ["yard", "field", "road", "village"],
  draw: () => poles(-FENCE.long / 2, FENCE.long / 2, [-0.63, 0.62], 17),
  body: [{ at: [0, FENCE.high / 2 + 0.03, 0], size: [FENCE.long, FENCE.high + 0.06, 0.2] }],
  ...FENCE_CREDITS,
  guessed: "Its height. That a farm in the south-east had this kind: the pictures are from Pärnumaa and Saaremaa, as none from Setomaa or Võrumaa could be seen.",
};

const gardenFence: MadeThing = {
  id: "garden-fence-snow",
  name: "Low garden fence of poles, in snow",
  category: "prop",
  settings: ["yard", "field", "road", "village"],
  draw: () => {
    const [half, low] = [LOW_FENCE.long / 2, { high: LOW_FENCE.high, rows: 3 }];
    return [...poles(-half, 0, [-1.88, -0.63], 23, low), ...poles(0, half, [0.62, 1.87], 41, low)];
  },
  body: [{ at: [0, LOW_FENCE.high / 2 + 0.03, 0], size: [LOW_FENCE.long, LOW_FENCE.high + 0.06, 0.2] }],
  ...FENCE_CREDITS,
  changed: `${FENCE_CREDITS.changed} Three poles instead of five.`,
  guessed: "Its height, and that a garden had such a fence.",
};

/** The first post of the fence beyond the gap: stout, and rubbed smooth and pale where a child squeezes by. */
const END = { x: FENCE.long / 2 - 0.09, r: 0.085, high: 1.36 } as const;
const poleFenceEnd: MadeThing = {
  id: "pole-fence-end",
  name: "End of a fence of poles, its post worn smooth",
  category: "prop",
  settings: ["yard", "field", "road", "village"],
  draw: () => {
    const { x, r, high } = END;
    const smooth = (y: number) => 1 + 0.02 * Math.sin(y * 7) - 0.13 * ease(0.3, 0.5, y) * ease(1.12, 0.9, y);
    const post = stem([[x, -0.15, 0], [x, 0.5, 0], [x, high, 0]], (t) => r * smooth(mix(-0.15, high, t)), { sides: 9, steps: 13, seed: 4, end: "broken", tone: (t) => mix(0.72, 1.5, ease(0.26, 0.42, mix(-0.15, high, t)) * ease(1.12, 0.98, mix(-0.15, high, t))) });
    return [
      ...poles(-FENCE.long / 2, x - 0.02, [-0.7, 0.5], 29),
      { surface: "woodGrey", geometry: post },
      { surface: "snow", geometry: cap([x, high, 0], r) },
      { surface: "snow", geometry: foot([x, 0, 0], 0.2, 0.08) },
    ];
  },
  body: [
    { at: [-0.06, FENCE.high / 2 + 0.03, 0], size: [FENCE.long - 0.12, FENCE.high + 0.06, 0.2] },
    { at: [END.x, END.high / 2, 0], size: [0.17, END.high, 0.18] },
  ],
  ...FENCE_CREDITS,
  guessed: "Its height, and its end post, rubbed smooth by those who squeeze past it.",
};

// ---- The stump beside the gap.

const STUMP = { r: 0.265, high: 0.45 } as const;
function stump(): Drawn[] {
  const { r, high } = STUMP;
  const out = (t: number, a: number) => r * (1 + 0.6 * (1 - t) ** 2.2 * (0.4 + 0.6 * Math.cos(a * 5 + 1)) + 0.05 * rolls(Math.cos(a) * 1.6, 2, Math.sin(a) * 1.6));
  const bark = (t: number, a: number) => ridged(a, t * high * 2.4, 13, 6);
  const top = sheet(26, 5, (u, v) => {
    const a = -u * Math.PI * 2;
    const k = out(1, a) * 0.99 * (1 - v * 0.9995);
    return [Math.cos(a) * k, high + (v === 0 ? -0.018 : 0), Math.sin(a) * k];
  }, { flip: true });
  // Snow round its foot, trodden away to one side, and a rim of it that the boots have left on the far edge.
  const skirt = strewn(every(-0.72, 0.72, 0.08), every(-0.72, 0.72, 0.08), (x, z) => {
    const d = Math.hypot(x, z);
    return 0.12 * ease(0.68 + 0.08 * rolls(x * 2.2, 3, z * 2.2), 0.24, d) - 0.012;
  }, (x, z) => 0.97 + 0.05 * rolls(x * 3, 1, z * 3), 8);
  const rim = Array.from({ length: 5 }, (_, i) => {
    const a = -2.6 + i * 0.42;
    return put(ball(1, [0.075, 0.022, 0.035], 0.2, 1), [Math.cos(a) * r * 0.93, high + 0.004, Math.sin(a) * r * 0.93], [0, Math.PI / 2 - a, 0]);
  });
  return [
    { surface: "bark", geometry: stem([[0, -0.12, 0], [0, high * 0.5, 0], [0, high - 0.006, 0]], (t, a) => out(t, a) * (0.92 + 0.11 * bark(t, a)), { sides: 30, steps: 8, seed: 6, tone: (t, a) => 0.42 + 0.7 * bark(t, a), end: "broken" }) },
    // Wet and dark from boots, with its rings.
    { surface: "wood", geometry: toned(top, (x, _y, z) => 0.84 + 0.09 * Math.sin((Math.hypot(x, z) + 0.012 * rolls(x * 4, 3, z * 4)) * 95)) },
    { surface: "snow", geometry: skirt },
    ...rim.map((geometry): Drawn => ({ surface: "snow", geometry })),
  ];
}

const stumpSnow: MadeThing = {
  id: "stump-snow",
  name: "Old stump, wiped clear of snow by boots",
  category: "foliage",
  settings: ["yard", "road", "forest", "field"],
  draw: stump,
  body: [
    { at: [0, STUMP.high / 2, 0], size: [0.5, STUMP.high, 0.3] },
    { at: [0, STUMP.high / 2, 0], size: [0.3, STUMP.high, 0.5] },
    { at: [0, STUMP.high / 2, 0], size: [0.42, STUMP.high, 0.42] },
  ],
  references: [],
  changed: "",
  guessed: "All of it: a broad old stump of a child's knee height, level on top, its wood wet and dark where boots have wiped the snow off.",
};

export default [laneRail, poleFence, gardenFence, poleFenceEnd, stumpSnow];
