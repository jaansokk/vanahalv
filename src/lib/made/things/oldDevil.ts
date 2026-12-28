// The old devil: a huge heap of dead branches, and alive. It has no body and no face but a pair of
// pale eyes and a gap like a mouth, and nothing on it is from anybody's heritage. It sits behind a wall 2.9 m high that stands 0.4 m from its front, at its +z side, and
// comes over the top of that wall, down to a hole at its foot, and against it.
//
// It is a rig of whole pieces: a bed that stays where it is, three humps on top of each other, the
// highest with the eyes, and eight long boughs with a hook at the end, each about its own foot. Every
// state says where those feet and middles are.

import { Euler, Vector3 } from "three";
import { mulberry32 } from "../../random";
import { deadBough, eye, gap, hollow, middleOf, mossed, rooted, shutEye, tangle, type Tangle } from "../branches";
import type { MadeState, MadeThing, PartPose, Stir } from "../contract";
import { clamp, mix, plus, type Random } from "../growing";
import { ball, put, type Drawn, type V3 } from "../kit";

/** How far its lowest boughs reach towards the wall. */
const FRONT = 0.96;
// How it is built: asleep, 2.2 m high.
const LOW: Tangle = { at: [0, 0.52, -0.05], half: [2.35, 0.6, 0.85], over: 52, out: 9, long: [1.3, 2.9], thick: [0.035, 0.085], tone: 0.82, bare: ([, , z]) => z > FRONT };
const MID: Tangle = { at: [0.1, 1.1, -0.1], half: [1.9, 0.58, 0.78], over: 44, out: 8, long: [1.1, 2.4], thick: [0.032, 0.078], tone: 0.95 };
const HEAD: Tangle = { at: [0, 1.56, 0], half: [1.3, 0.54, 0.64], over: 48, out: 12, long: [0.9, 2.2], thick: [0.028, 0.066], bare: ([x, y, z]) => z > 0.74 || (z > 0.35 && Math.abs(x) < 0.72 && Math.abs(y - 1.59) < 0.27) };
/** The eyes, from the middle of the hump they are on, the hollow they look out of, and the gap. */
const EYE = { x: 0.35, y: 0.03, z: 0.61, r: 0.13 } as const;
const HOLLOW = { at: [0, 1.59, 0.46], half: [0.72, 0.25, 0.19] } satisfies Record<string, V3>;
const EYES = { "eye-right": [-EYE.x, HEAD.at[1] + EYE.y, EYE.z], "eye-left": [EYE.x, HEAD.at[1] + EYE.y + 0.03, EYE.z] } satisfies Record<string, V3>;
const GAP: V3 = [0, 1.02, 0.72];

/** The long boughs: where each one's foot is across the heap, and how large it is. */
const BOUGHS = [[-2.3, 1.03], [-1.75, 1.13], [-1.22, 1.04], [-0.74, 1.09], [0.76, 1.04], [1.2, 1.12], [1.78, 1.05], [2.28, 1.1]] as const;
const FOOT: V3 = [0, 0, 0];

/**
 * One long bough, turned about the origin: it goes up from there, bends over towards +z and hangs down
 * there in fingers. Its foot is further down and `inward`, so that it ends in the heap and not in the air.
 */
function hooked(size: number, inward: number, random: Random): Drawn[] {
  const sway = (random() - 0.5) * 0.35;
  const side = (z: number) => sway * z + 0.07 * (random() - 0.5);
  const at = (y: number, z: number): V3 => [side(z) * size, y * size, z * size];
  const line: V3[] = [[inward, -1.05, -0.12], [inward * 0.45, -0.5, -0.07], at(0, 0), at(0.46, 0.16), at(0.82, 0.58), at(0.87, 1.08), at(0.66, 1.55), at(0.18, 1.86)];
  const tone = (_x: number, y: number, z: number) => mix(0.5, 1.05, clamp((y + z) / (1.1 * size)));
  const out = deadBough(line, random, { thick: 0.105, tip: 0.014, twigs: 5, twigLong: 0.17, from: 0.45, tone });
  for (const [s, from, far] of [[-1, 4, 0.95], [1, 4, 0.8], [random() < 0.5 ? -1 : 1, 5, 0.62]] as const) {
    const p = line[from]!;
    const q = line[from + 1]!;
    const start = plus(p, plus(q, p, -1), 0.3 + 0.5 * random());
    const f = far * size;
    const wide = s * (0.16 + 0.2 * random());
    out.push(...deadBough([start, plus(start, [wide * 0.5, 0.08, 0.36], f), plus(start, [wide, 0, 0.72], f), plus(start, [wide * 1.25, -0.36, 0.98], f)], random, { thick: 0.045, tip: 0.008, twigs: 3, twigLong: 0.28, tone }));
  }
  return out;
}

/** What lies round it on the ground and never moves: boughs, roots, moss and torn earth. */
function bed(random: Random): Drawn[] {
  const out: Drawn[] = [{ surface: "earthDark", geometry: put(ball(1, [2.35, 0.14, 0.86], 0.14, 4, 4), [0, 0, 0]) }];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + 0.2 * random();
    const at: V3 = [Math.cos(a) * 1.75, 0.09 + 0.13 * random(), Math.sin(a) * 0.68];
    const long = 1 + 1.2 * random();
    const way = a + (random() - 0.5) * 2.2 + (i % 2 ? Math.PI / 2 : 0);
    const line = Array.from({ length: 6 }, (_, k): V3 => {
      const u = (k / 5 - 0.45) * long;
      const bend = 0.22 * Math.sin((k / 5) * Math.PI) * (i % 3 ? 1 : -1);
      return [
        Math.max(-2.5, Math.min(2.5, at[0] + Math.cos(way) * u - Math.sin(way) * bend)),
        Math.max(0.04, at[1] + 0.12 * Math.sin((k / 5) * Math.PI) - 0.02 * k),
        Math.max(-1.02, Math.min(1, at[2] + Math.sin(way) * u * 0.5 + Math.cos(way) * bend)),
      ];
    });
    out.push(...deadBough(line, random, { thick: 0.035 + 0.045 * random(), twigs: 4, tone: 0.8 }));
  }
  out.push(...mossed({ at: [0, 0.02, 0], half: [2.1, 0.24, 0.85] }, 12, random));
  return out;
}

/** Boughs that stand on the ground all round and lean in on the heap: they rise with it, and make one thing of its humps. */
function flank(random: Random): Drawn[] {
  const out: Drawn[] = [];
  const count = 44;
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.8 * random()) / count) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const wide = 0.72 + 0.32 * random();
    const foot: V3 = [c * 2.5 * wide, -0.05, s * mix(0.8, 0.98, random())];
    // In front they end below the hollow that the eyes look out of.
    const front = s > 0.2 && Math.abs(foot[0]) < 1.5;
    const high = front ? 0.62 + 0.5 * random() : 0.95 + 0.95 * random();
    const lean = (random() - 0.5) * 1.5;
    const over = front ? 0.35 : 0;
    const wob = () => 0.16 * (random() - 0.5);
    const at = (u: number, k: number, deep: number): V3 => [foot[0] * k + lean * u + wob(), high * u, foot[2] * deep + wob() * 0.6];
    const line: V3[] = [foot, at(0.3, 0.98, 1.02), at(0.62, 0.8, 0.98), at(0.86, 0.6, 0.8 + over * 0.4), at(1.05, 0.42, 0.62 + over)];
    if (line.some(HEAD.bare!)) continue;
    out.push(...deadBough(line, random, { thick: 0.035 + 0.05 * random(), tip: 0.01, twigs: 5, twigLong: 0.28, from: 0.35, tone: (_x, y) => mix(0.5, 1, Math.min(1, y * 1.2)) }));
  }
  return out;
}

const part = (name: string, drawn: Drawn[]): Drawn[] => drawn.map((d) => ({ ...d, part: name }));

function draw(): Drawn[] {
  const random = mulberry32(4801);
  const along = (n: number, wide: number, y: number, z: number): V3[] => Array.from({ length: n }, (_, i): V3 => [mix(-wide, wide, (i + random()) / n), y, z * (i % 2 ? 1 : -1) * (0.6 + 0.4 * random())]);
  const eyes = Object.values(EYES);
  const looks = hollow(HOLLOW.at, HOLLOW.half, eyes, random);
  return [
    ...part("bed", bed(random)),
    ...part("flank", flank(random)),
    ...part("low", [...tangle(LOW, random), ...mossed(LOW, 11, random)]),
    ...part("low-dark", [middleOf(LOW)]),
    ...part("mid", [...tangle(MID, random), ...mossed(MID, 7, random), ...rooted(along(9, 1.3, 0.75, 0.6), 0.75, random)]),
    ...part("mid-dark", [middleOf(MID)]),
    ...part("head", [...tangle(HEAD, random), ...mossed(HEAD, 6, random), ...rooted(along(7, 0.8, 1.25, 0.5), 0.6, random), ...looks.filter((d) => d.surface !== "dark")]),
    ...part("head-dark", [middleOf(HEAD), ...looks.filter((d) => d.surface === "dark")]),
    ...Object.entries(EYES).flatMap(([name, at]) => part(name, [eye(at, EYE.r)])),
    ...part("shut", eyes.flatMap((at) => shutEye(at, EYE.r * 1.16, random))),
    ...part("gap", gap(GAP, [0.46, 0.19, 0.2], 22, random)),
    ...BOUGHS.flatMap(([x, size], i) => part(`bough-${i + 1}`, hooked(size, -0.42 * x, mulberry32(4810 + i)))),
  ];
}

// Where everything is in a state.

interface Spot {
  /** Where its middle is, or for a bough its foot. */
  at: V3;
  turn?: V3;
  scale?: V3;
}

interface Stance {
  /** The boughs that stand round it: how much higher than asleep, and how far they lean over, out and in depth. */
  flank: Spot;
  low: Spot;
  mid: Spot;
  head: Spot;
  /** How wide its eyes are, against how they were built, or that they are shut or gone. */
  eyes: number | "shut" | "gone";
  /** Where the gap is, when it is open. */
  gap?: Spot;
  /** Each long bough's foot, across, up and out, and its turn. `x` is its place across the heap. */
  bough: (i: number, x: number) => Spot;
  /** Nothing is dark inside it any more: it is only branches. */
  dead?: boolean;
}

const spot = (built: V3, { at, turn, scale }: Spot, hidden = false): PartPose => ({ at: plus(at, built, -1), about: built, ...(turn ? { turn } : {}), ...(scale ? { scale } : {}), ...(hidden ? { hidden } : {}) });

/** The pose of something on the head, at `p` as built, which goes where the head goes and can be of its own size. */
function onHead(head: Spot, p: V3, size = 1, hidden = false): PartPose {
  const from = new Vector3(...p).sub(new Vector3(...HEAD.at)).multiply(new Vector3(...(head.scale ?? [1, 1, 1])));
  const to = from.applyEuler(new Euler(...(head.turn ?? [0, 0, 0]))).add(new Vector3(...head.at));
  return spot(p, { at: [to.x, to.y, to.z], ...(head.turn ? { turn: head.turn } : {}), scale: [size, size, size] }, hidden);
}
/** Where the head has to be, so turned, for one eye to be at `at`. */
function headWithEyeAt(name: keyof typeof EYES, at: V3, turn: V3): Spot {
  const e = new Vector3(...EYES[name]).sub(new Vector3(...HEAD.at)).applyEuler(new Euler(...turn));
  return { at: [at[0] - e.x, at[1] - e.y, at[2] - e.z], turn };
}

function posed(s: Stance): Record<string, PartPose> {
  const [shut, seen] = [s.eyes === "shut", typeof s.eyes === "number"];
  const size = typeof s.eyes === "number" ? s.eyes : 1;
  return {
    flank: spot(FOOT, s.flank),
    low: spot(LOW.at, s.low),
    "low-dark": spot(LOW.at, s.low, s.dead),
    mid: spot(MID.at, s.mid),
    "mid-dark": spot(MID.at, s.mid, s.dead),
    head: spot(HEAD.at, s.head),
    "head-dark": spot(HEAD.at, s.head, s.dead),
    ...Object.fromEntries(Object.entries(EYES).map(([name, at]) => [name, onHead(s.head, at, size, !seen)])),
    shut: { ...spot(HEAD.at, s.head), ...(shut ? {} : { hidden: true }) },
    gap: spot(GAP, s.gap ?? { at: plus(s.mid.at, [0, -0.1, 0.5]), scale: [1, 0.12, 1] }, !s.gap),
    ...Object.fromEntries(BOUGHS.map(([x], i) => [`bough-${i + 1}`, spot(FOOT, s.bough(i, x))])),
  };
}

const each = (stir: (i: number) => Stir): Record<string, Stir> => Object.fromEntries(BOUGHS.map((_, i) => [`bough-${i + 1}`, stir(i)]));
/** The head and what is on it, moving as one would need one place to turn about, so they only go to and fro together. */
const heads = (stir: Stir): Record<string, Stir> => Object.fromEntries(["head", "head-dark", "shut", ...Object.keys(EYES)].map((p) => [p, stir]));
const mids = (stir: Stir): Record<string, Stir> => ({ mid: stir, "mid-dark": stir });

/** Uneven from bough to bough, from -1 to 1. */
const odd = (i: number, k = 1) => Math.sin(i * 2.4 * k + k);

const states: Record<string, MadeState> = {
  asleep: {
    label: "Asleep",
    seconds: 1.8,
    parts: posed({
      flank: { at: FOOT },
      low: { at: LOW.at },
      mid: { at: MID.at },
      head: { at: HEAD.at, turn: [0.1, 0, 0.05] },
      eyes: "shut",
      // The long boughs lie folded over it, their feet behind.
      bough: (i, x) => ({ at: [x * 0.92, 0.92 - 0.12 * Math.abs(x) + 0.05 * odd(i), -0.92], turn: [0.06 * odd(i, 2), 0.18 * odd(i, 3), 0.12 * odd(i)], scale: [1, 1, 0.84] }),
    }),
    // It breathes.
    stirs: { ...mids({ every: 5, at: [0, 0.035, 0], swell: 0.012 }), ...heads({ every: 5, at: [0, 0.06, 0.01], on: -0.04 }), ...each((i) => ({ every: 5, at: [0, 0.03, 0], on: -0.02 * (i % 3) })) },
  },
  leaning: {
    label: "Leaning over the wall",
    seconds: 1.8,
    parts: posed({
      flank: { at: [0, 0, 0.02], turn: [0.06, 0, 0], scale: [1, 1.95, 1.05] },
      low: { at: [0, 0.85, 0], scale: [1, 1.7, 1] },
      mid: { at: [0, 2.1, 0.08], scale: [1, 1.8, 1.02] },
      head: { at: [0, 3.55, 0.46], turn: [0.24, 0, 0.07] },
      eyes: 1,
      gap: { at: [0.02, 2.72, 0.96], turn: [0.35, 0, 0.06] },
      bough: (i, x) => ({ at: [x * 0.95, 2.42 + 0.1 * odd(i), 0.04], turn: [0.05 * odd(i, 2), 0.1 * odd(i, 3), -0.05 * x] }),
    }),
    stirs: { ...heads({ every: 3.4, at: [0.04, 0.03, 0.02] }), gap: { every: 3.4, at: [0.04, 0.03, 0.02] }, ...each((i) => ({ every: 3.4, turn: [0.018, 0.02, 0.01], on: i * 0.13 })) },
  },
  peering: {
    label: "Peering through the hole",
    seconds: 1.3,
    parts: posed({
      flank: { at: [0.05, 0, 0.12], turn: [0.08, 0, 0], scale: [1, 1.05, 1] },
      low: { at: [0.1, 0.56, 0.08] },
      mid: { at: [0.35, 1.2, 0.18], turn: [0.12, 0, -0.1] },
      head: headWithEyeAt("eye-right", [0, 0.35, 1.08], [0.06, 0, 0.62]),
      eyes: 1,
      // Two hold on to the top of the wall. The others lie down over its back.
      bough: (i, x) => (i === 1 || i === 6 ? { at: [x, 1.4, 0.14], scale: [1, 2.12, 1] } : { at: [x * 0.95, 1.02 - 0.1 * Math.abs(x) + 0.05 * odd(i), -0.82], turn: [0.06 + 0.06 * odd(i, 2), 0.14 * odd(i, 3), 0.1 * odd(i)], scale: [1, 1, 0.84] }),
    }),
    stirs: { ...mids({ every: 3, at: [0, 0.03, 0] }), ...each((i) => ({ every: 3, turn: [0.015, 0.02, 0], on: i * 0.17 })) },
  },
  tongue: {
    label: "At the hole, the rest reared up",
    seconds: 0.8,
    parts: posed({
      flank: { at: [0, 0, 0.05], turn: [0.04, 0, 0], scale: [1, 1.95, 1] },
      low: { at: [0, 0.85, 0.14], scale: [1, 1.7, 0.95] },
      mid: { at: [0, 2.1, 0.05], scale: [1, 1.8, 1] },
      head: { at: [0, 3.55, 0.2], turn: [0.06, 0, -0.08] },
      eyes: 1.1,
      gap: { at: [0, 0.42, 1.2] },
      bough: (i, x) => ({ at: [x * 0.95, 2.45 + 0.1 * odd(i), 0.12], turn: [-0.3 - 0.22 * odd(i, 2), 0.16 * odd(i, 3), -0.1 * x] }),
    }),
    stirs: { ...heads({ every: 0.9, at: [0.05, 0.05, 0] }), ...mids({ every: 0.9, at: [0.03, 0, 0], on: 0.2 }), ...each((i) => ({ every: 0.34 + 0.05 * (i % 4), turn: [0.09, 0.05, 0.04], on: i * 0.29 })) },
  },
  straining: {
    label: "Straining back from the wall",
    seconds: 0.45,
    parts: posed({
      flank: { at: [0, 0, -0.15], turn: [-0.24, 0, 0], scale: [1, 1.95, 1.05] },
      low: { at: [0, 0.8, -0.3], turn: [-0.12, 0, 0], scale: [1, 1.65, 1.1] },
      mid: { at: [0, 2, -0.58], turn: [-0.24, 0, 0], scale: [1, 1.75, 1] },
      head: { at: [0, 3.3, -0.86], turn: [0.12, 0, 0.05] },
      eyes: 1.4,
      // Its tongue is held there.
      gap: { at: [0, 0.42, 1.12] },
      // Those in the middle brace against the wall, and the outer ones are thrown up.
      bough: (i, x) => (Math.abs(x) < 1 ? { at: [x * 1.05, 2.3 + 0.1 * odd(i), -0.72], turn: [0.02 * odd(i, 2), 0.1 * odd(i, 3), -0.1 * x] } : { at: [x * 0.95, 2.5, -0.85], turn: [-0.85 - 0.2 * odd(i, 2), 0, -0.2 * x] }),
    }),
    stirs: { ...heads({ every: 0.23, at: [0.022, 0.012, 0.03] }), ...mids({ every: 0.23, at: [0.012, 0, 0.025], on: 0.3 }), ...each((i) => ({ every: 0.21 + 0.03 * (i % 3), turn: [0.028, 0.02, 0.015], on: i * 0.31 })) },
  },
  slammed: {
    label: "Slammed against the wall",
    seconds: 0.18,
    parts: posed({
      flank: { at: [0, 0, 0.5], turn: [0.02, 0, 0], scale: [1.12, 1.9, 0.78] },
      low: { at: [0, 0.85, 0.5], scale: [1.1, 1.7, 0.7] },
      mid: { at: [0, 2.05, 0.62], scale: [1.15, 1.75, 0.72] },
      head: { at: [0, 3.48, 0.66], turn: [0.1, 0, 0.14], scale: [1.12, 0.92, 0.8] },
      eyes: 1.25,
      gap: { at: [0, 0.42, 1.24] },
      bough: (i, x) => ({ at: [x * 1.02, 2.55 + 0.1 * odd(i), 0.62], turn: [0.1 + 0.07 * odd(i, 2), 0.22 * odd(i, 3), -0.12 * x] }),
    }),
  },
  broken: {
    label: "Fallen to dead branches",
    seconds: 1.5,
    parts: posed({
      flank: { at: [0, 0.04, 0], scale: [1.12, 0.3, 1.15] },
      low: { at: [0, 0.3, 0], scale: [1.08, 0.55, 1.06] },
      mid: { at: [-0.55, 0.42, 0.04], turn: [0, 0.3, 0.05], scale: [0.95, 0.46, 1] },
      head: { at: [1, 0.36, 0], turn: [0, -0.4, -0.07], scale: [0.95, 0.5, 1] },
      eyes: "gone",
      dead: true,
      // Two stay hanging on the top of the wall. The others lie flat on the ground, thrown out behind it to
      // either side, so far back that they are seen over the wall, and none as far as the wall.
      bough: (i, x) => {
        const out = x > 0 ? 1 : -1;
        if (i === 1 || i === 6) return { at: [x * 1.05, 2.42, 0.62], turn: [0.24, 0.3 * out, -0.24 * out], scale: [1, 0.9, 1] };
        const back = i % 2 ? 1 : -1;
        return { at: [x * 0.8, 0.16 + 0.04 * (i % 3), back * 0.7 - 1.9], turn: [0.04 * odd(i), out * (1.62 + 0.24 * odd(i, 3)), -back * out * 1.42], scale: [0.45, 1, 1] };
      },
    }),
  },
};

const ALIVE = Object.keys(states).filter((s) => s !== "broken");

const oldDevil: MadeThing = {
  id: "old-devil",
  name: "Old devil, a heap of dead branches",
  category: "foliage",
  settings: ["forest", "yard"],
  draw,
  states,
  body: [
    { at: [0, 1, 0], size: [4.4, 2, 1.8], in: ALIVE },
    { at: [0, 0.25, 0], size: [4.2, 0.5, 1.6], in: ["broken"] },
  ],
  references: [],
  changed: "Nothing.",
  guessed: "All of it: a design of our own. It is a heap of dead branches with moss, roots and earth in it, two pale eyes and a gap like a mouth. It has no body, clothes or horns, and nothing Seto or Orthodox.",
};

export default [oldDevil];
