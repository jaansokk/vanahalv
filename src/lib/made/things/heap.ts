// The forest that swallows people: a great heap of old dead branches that fills a dry stream's bed
// from bank to bank, with somebody's eyes in it. It stirs, parts in the middle like a mouth, shuts,
// and at last gets up on its longest boughs and steps over whoever stands on the far bank. Its bed is
// the level's own ground, and over it reaches a bough to hang along (./bough.ts).

import { Euler, Quaternion, Vector3 } from "three";
import { mulberry32 } from "../../random";
import type { MadeThing, PartPose } from "../contract";
import { darkening, deadwood, type DeadBough } from "../deadwood";
import { eyes, shutEyes, type EyePair } from "../eyes";
import { branch, ease, grown, mix, plus, rolls, sprout, toned, unit, wooden } from "../growing";
import { ball, put, type Drawn, type V2, type V3 } from "../kit";

/** Half the bed from bank to bank, half the heap's depth, and how far down it goes: the bed may be anything from 0.9 to 1.6 m deep. */
const BED = { half: 2.3, deep: 2, low: -1.65 };

/** How high its boughs lie: 0.4 m over the banks at the back, and low along the middle, where somebody hanging over it has her feet, and in front of the eyes. */
function topAt(x: number, z: number): number {
  const back = ease(-0.5, -1.1, z);
  const round = 1 - 0.35 * (Math.abs(x) / 2.6) ** 4;
  return (mix(0.2, 0.42, back) + 0.06 * rolls(x * 1.3, 5, z * 1.3)) * round - 0.16 * ease(1.1, 2.0, z);
}

/** How high anything of it may reach: under the feet of whoever hangs over its middle, higher at the back, and lowest before its eyes. */
const lid = (x: number, z: number) => mix(mix(0.4, 0.5, ease(0.4, 0.9, z)), 0.8, ease(-0.55, -1.2, z)) * (1 - 0.3 * ease(1.6, 2.8, Math.abs(x))) - 0.24 * ease(0.95, 0.5, Math.abs(x + 0.1)) * ease(-0.72, -0.5, z);

/** A point of a bough as it has settled: under the lid, on top of the banks or between them, never half in the ground. */
function settled([x, y, z]: V3): V3 {
  const top = lid(x, z);
  const y1 = y > top ? top + 0.1 * Math.tanh((y - top) / 0.35) : y;
  const over = Math.abs(x) - (BED.half - 0.1);
  if (over <= 0) return [x, y1, z];
  return y1 > -0.12 ? [x, Math.max(y1, 0.05), z] : [Math.sign(x) * (BED.half - 0.1 + 0.08 * Math.tanh(over)), y1, z];
}

/** Darker the deeper it lies, yet never black: what is black takes no fog, and would stand out as a hole in it once it is up. */
const tone = darkening(0.36, -0.75, 0.2);

/** One side of the mouth: boughs that come in from one bank and reach past the middle, among the other side's. */
function jaw(side: 1 | -1, random: () => number): Drawn[] {
  const part = side === 1 ? "right" : "left";
  const boughs: DeadBough[] = [];
  const rows = 7;
  for (let layer = 0; layer < 4; layer++) for (let i = 0; i < rows; i++) {
    // From the bank inwards. The lower a layer lies, the further in its feet are, as the bed's sides lean.
    const z = mix(-1.75, 1.8, (i + 0.5 * (layer % 2) + 0.35 * random()) / rows);
    const x = side * (2.75 - 0.32 * layer - 0.5 * random());
    const long = 2.7 + 0.9 * random() - 0.2 * layer;
    const turn = (random() - 0.5) * 0.9;
    const y = layer === 0 ? topAt(x * 0.6, z) - 0.12 : -0.08 - 0.42 * (layer - 1) - 0.2 * random();
    // Some of those within lie the other way round, their twigs towards the bank.
    const about = layer > 0 && i % 3 === 0;
    boughs.push({ from: [about ? side * (0.1 + 0.4 * random()) : x, y + 0.05 * random(), z], way: [(about ? side : -side) * Math.cos(turn), layer === 0 ? -0.03 : 0.05, Math.sin(turn)], long, thick: 0.042 + 0.045 * random() ** 1.5, crook: 0.18, lift: layer === 0 ? 0 : 0.1, sag: 0.02, forks: layer < 2 ? 5 : 3, twigs: layer < 2 ? 3 : 0 });
  }
  // Others lie across them, their ends out towards whoever comes along the lane.
  for (let i = 0; i < 9; i++) {
    const x = side * mix(0.75, 2.6, (i + random()) / 9);
    const front = random() < 0.6;
    const z = front ? 1.9 - 0.3 * random() : -1.9 + 0.3 * random();
    boughs.push({ from: [x, topAt(x, z) - 0.1 - 0.5 * random(), z], way: [(random() - 0.5) * 0.8, 0.12 * random(), front ? -1 : 1], long: 1.9 + 1.2 * random(), thick: 0.05 + 0.035 * random(), crook: 0.18, lift: 0.02, forks: 4, twigs: 2 });
  }
  // The front, where the heap comes down to the bed.
  for (let i = 0; i < 11; i++) {
    const x = side * mix(0.2, 2.6, (i + random()) / 11);
    const steep = i % 3 ? 0.18 + 0.3 * random() : 0.8;
    boughs.push({ from: [x + side * 0.5, mix(BED.low + 0.15, -0.55, random()), 1.5 + 0.4 * random()], way: [-side, steep, (random() - 0.6) * 0.4], long: 1.6 + 0.9 * random(), thick: 0.045 + 0.03 * random(), crook: 0.2, forks: 4, twigs: 1 });
  }
  // And along its foot, one over the other, down to the bed.
  for (let i = 0; i < 9; i++) {
    const y = mix(BED.low + 0.12, -0.45, (i + 0.5 * random()) / 9);
    boughs.push({ from: [side * (1.4 + 0.9 * random()), y, mix(2.0, 1.55, i / 9) + 0.12 * random()], way: [-side, 0.03 + 0.14 * random(), (random() - 0.5) * 0.24], long: 1.9 + 1.2 * random(), thick: 0.045 + 0.035 * random(), crook: 0.2, forks: 4, twigs: 2 });
  }
  const own = deadwood(boughs, random, part, tone, side * 40 + 100, settled);
  // Right over its dark inside, for whoever looks down into it from above.
  const roll = mulberry32(side * 9 + 60);
  const under: DeadBough[] = Array.from({ length: 14 }, (_, i): DeadBough => {
    const turn = mix(-0.7, 0.7, roll()) + (i % 3 === 0 ? 1.4 : 0);
    return { from: [side * (1.15 + 0.9 * Math.cos(turn)), -0.2 + 0.1 * roll(), mix(-1.2, 1.35, (i + roll()) / 14) - 0.9 * Math.sin(turn)], way: [-side * Math.cos(turn), 0.02, Math.sin(turn)], long: 2 + 0.6 * roll(), thick: 0.06 + 0.035 * roll(), crook: 0.16, forks: 3, twigs: 0 };
  });
  // And in its end, which lies against the bank until it gets up: some along it, some out of it, none as long as the next.
  for (let i = 0; i < 13; i++) {
    const s = i % 2 ? 1 : -1;
    const [y, out] = [mix(-1.4, -0.2, (i + roll()) / 13), 0.25 + 0.75 * roll()];
    under.push({ from: [side * (1.3 + 0.5 * roll()), y, s * (0.3 + 1.1 * roll())], way: [side * 0.45 * out, 0.5 * (roll() - 0.35), -s * (1.1 - 0.6 * out)], long: 1.2 + 1.5 * roll(), thick: 0.045 + 0.045 * roll(), crook: 0.26, forks: 5, twigs: 1 });
  }
  return [...own, ...deadwood(under, roll, part, tone, side * 40 + 180, settled)];
}

/** What keeps the light out: its dark inside, one lump on each side of the mouth, and one behind and under it. So low a tone lets little of the fog lie over it, so it stays dark by day. They are parts of their own, since they shrink as it gets up: what stands on the road is branches, with the day between them. */
function inside(): Drawn[] {
  const lump = (part: string, at: V3, size: V3): Drawn => ({ part, surface: "dark", geometry: toned(put(ball(1, size, 0.16, 4, 1.9), at), 0.03) });
  return [
    lump("dark-right", [0.95, -0.9, 0.12], [0.98, 0.62, 1.4]),
    lump("dark-left", [-0.95, -0.9, 0.12], [0.98, 0.62, 1.4]),
    lump("dark-back", [0, -0.7, -1.15], [1.95, 0.88, 0.5]),
    lump("dark-back", [0, -1.24, 0.1], [1.7, 0.3, 1.35]),
  ];
}

/** Behind the mouth: boughs along the bed and up out of it, which stay as they are when it parts. */
function behind(random: () => number): Drawn[] {
  const boughs: DeadBough[] = [];
  for (let i = 0; i < 11; i++) {
    const s = i % 2 ? 1 : -1;
    const z = -0.95 - 0.95 * random();
    boughs.push({ from: [s * (1.9 + 0.7 * random()), -0.5 + 0.65 * random(), z], way: [-s, 0.06 + 0.12 * random(), (random() - 0.5) * 0.3], long: 2.6 + 0.9 * random(), thick: 0.06 + 0.035 * random(), crook: 0.16, lift: -0.02, forks: 5, twigs: 3 });
  }
  for (let i = 0; i < 6; i++) {
    const x = mix(-1.5, 1.5, (i + random()) / 6);
    boughs.push({ from: [x, -1.3, -1.1 - 0.6 * random()], way: [(random() - 0.5) * 1.1, 1, -0.15], long: 1.65 + 0.35 * random(), thick: 0.05 + 0.02 * random(), crook: 0.2, forks: 4, twigs: 2 });
  }
  // Under it all lie some that only show once it gets up, with the bed's earth and roots hanging from them.
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1;
    boughs.push({ from: [s * (1.5 + 0.8 * random()), -1.25 - 0.35 * random(), mix(-1.75, 1.75, (i + random()) / 26)], way: [-s, -0.12 + 0.2 * random(), (random() - 0.5) * 1.1], long: 2.0 + 1.3 * random(), thick: 0.05 + 0.045 * random(), crook: 0.24, forks: 4, twigs: 1 });
  }
  return deadwood(boughs, random, "back", (x, y, z) => (y < -0.95 ? 0.3 + 0.14 * rolls(x * 2, 1, z * 2) : tone(x, y, z)), 300, settled);
}

/** What hangs from under it and out of its sides once it is up: crooked boughs of every length, their ends torn off or thin. Until then they lie folded in it, where nobody sees them. */
function ragged(): Drawn[] {
  const random = mulberry32(77);
  const boughs = Array.from({ length: 30 }, (_, i): DeadBough => {
    // Most of them down, by turns longer and shorter, and the rest out to every side.
    const a = i * 2.4 + 0.7 * random();
    const down = i % 3 ? 0.35 + 0.75 * random() : -0.15 + 0.4 * random();
    const far = 0.35 + 0.65 * Math.sqrt(random());
    const long = i % 4 === 0 ? 1.5 + 0.9 * random() : 0.6 + 0.8 * random();
    return { from: [1.75 * far * Math.cos(a), -0.75 - 0.35 * random(), 1.3 * far * Math.sin(a)], way: [Math.cos(a + 0.6 * (random() - 0.5)), -down, 0.8 * Math.sin(a)], long, thick: 0.035 + 0.05 * random(), crook: 0.34, lift: 0.22, sag: 0.05, forks: 4, twigs: 2 };
  });
  return deadwood(boughs, random, "ragged", (x, y, z) => 0.34 + 0.4 * ease(0.7, 2.4, Math.hypot(x, z * 1.2)) + 0.2 * ease(-1.1, -2.1, y) + 0.1 * rolls(x * 2, y, z * 2), 1100);
}
/** Folded in among the rest. */
const FOLDED: PartPose = { about: [0, -0.8, 0], scale: [0.62, 0.3, 0.6] };

// ---- What moves. ----

/** Boughs near the top that shift when it stirs: each a part, its foot and its way, how long and thick it is, and how it turns about its foot. */
const LOOSE: Readonly<Record<string, { from: V3; way: V3; long: number; thick: number; stir: V3 }>> = {
  "loose-a": { from: [-2.35, 0.06, 0.95], way: [1, 0.03, -0.25], long: 2.5, thick: 0.075, stir: [0, 0.16, 0.2] },
  "loose-b": { from: [2.45, 0.1, -0.75], way: [-1, 0.06, 0.16], long: 2.7, thick: 0.08, stir: [0.05, 0.2, -0.17] },
  "loose-c": { from: [1.3, 0.0, 1.75], way: [-0.35, 0.02, -1], long: 2.1, thick: 0.065, stir: [0.24, -0.2, 0] },
  "loose-d": { from: [-1.5, 0.12, -1.7], way: [0.4, 0.04, 1], long: 2.3, thick: 0.07, stir: [-0.2, 0.22, 0.05] },
};

/** The teeth: short bare boughs that lie among the others, and stand up round the mouth when it parts. */
const TEETH: readonly (readonly [side: 1 | -1, z: number, long: number, thick: number])[] = [[1, 1.45, 1.35, 0.085], [1, 0.8, 1.15, 0.075], [1, 0.1, 0.95, 0.07], [1, -0.55, 1.2, 0.08], [-1, 1.7, 1.15, 0.075], [-1, 1.1, 1.4, 0.09], [-1, 0.45, 1.0, 0.07], [-1, -0.2, 1.05, 0.075], [-1, -0.8, 1.35, 0.085]];
const GUM: V3 = [1.3, -0.42, 0];

function teeth(random: () => number): Drawn[] {
  return TEETH.flatMap(([side, z, long, thick], i): Drawn[] => {
    const from: V3 = [side * (GUM[0] + 0.1 * Math.sin(i * 4)), GUM[1] + 0.05 * Math.cos(i * 3), z];
    // Bent like a claw: over and down at the end while it lies, and in towards the mouth when it stands.
    const line = [0, 0.3, 0.6, 0.85, 1].map((t): V3 => [from[0] - side * long * t, from[1] + 0.1 * Math.sin(t * 2.4) * long - 0.02 * i * t, z + 0.09 * Math.sin(t * 5 + i)]);
    const b = branch(line, thick, 0.012, 0, 0.02);
    const spurs = sprout(b, random, { count: 2, from: 0.2, angle: [0.4, 0.8], long: 0.24, thick: 0.45, tip: 0.008, crook: 0.2, steps: 3 });
    return [b, ...spurs].map((w, j) => ({ part: side === 1 ? "teeth-right" : "teeth-left", surface: "deadwood", geometry: toned(wooden(w, 500 + i * 9 + j), (x) => mix(0.35, 1.05, ease(1.3, 0.55, Math.abs(x)))) }));
  });
}

/**
 * Its legs: the longest boughs there are. Each is a part, its thick end and its way as it lies, how long and thick it is,
 * where its foot comes down as the heap goes over, off from its hip over the ground, how high the ground is there, and then the way it
 * reaches a step later. One foot is still down in the bed, behind whoever stands on the bank.
 */
const LEGS: Readonly<Record<string, { from: V3; way: V3; long: number; thick: number; step: V2; ground?: number; next: V2 }>> = {
  "leg-a": { from: [-1.7, -0.2, 1.55], way: [1, 0.05, -0.05], long: 4.0, thick: 0.115, step: [-1.7, 0.35], ground: BED.low + 0.35, next: [-1, 1.8] },
  "leg-b": { from: [1.75, -0.25, 1.3], way: [-1, 0.04, 0.1], long: 3.6, thick: 0.12, step: [1.5, 1.7], next: [-0.5, 1] },
  "leg-c": { from: [-1.5, -0.3, -1.45], way: [1, 0.06, 0.06], long: 3.95, thick: 0.115, step: [-0.75, -0.8], ground: 0.12, next: [-1, -0.3] },
  "leg-d": { from: [1.6, -0.15, -1.6], way: [-1, 0.05, 0.05], long: 3.7, thick: 0.125, step: [1.3, -0.9], ground: 0.2, next: [1, -0.4] },
  "leg-e": { from: [-0.9, -0.45, 0.6], way: [1, 0.04, -0.2], long: 3.2, thick: 0.11, step: [0.1, 1.2], next: [0.5, 1] },
};
/** How high the end of a leg is over the ground its toes are on. */
const HEEL = 0.3;
/** How much stouter a leg is once it carries the heap, against the bough it was among the others. */
const STOUT = 1.45;

/** One leg as it lies: a long bough with a knee in it, a few short stubs, and at its thin end three more that spread like toes. */
function leg(id: string, seed: number): Drawn[] {
  const { from, way, long, thick } = LEGS[id]!;
  const random = mulberry32(seed);
  const along = unit(way);
  const knee = 0.09 + 0.05 * random();
  // It ends just where a straight one would, so that its foot comes down where it is put.
  const line = [0, 0.16, 0.34, 0.5, 0.66, 0.84, 1].map((t, i): V3 => plus(plus(from, along, long * t), [0, Math.sin(Math.PI * t ** 0.8) * knee * long * 0.5, (i % 2 ? 1 : -1) * 0.03 * Math.sin(Math.PI * t) * long * 0.5]));
  const main = branch(line, thick, thick * 0.42, 0, 0.02);
  const stubs = sprout(main, random, { count: 4, from: 0.3, angle: [0.5, 0.9], long: 0.17, thick: 0.5, tip: 0.008, crook: 0.3, steps: 4 });
  const toes = [-1, 0, 1].map((s) => {
    const start = plus(from, along, long * (0.93 - 0.015 * s));
    return branch(grown(start, [along[0] + 0.1 * random(), 0.35 * (s === 0 ? 1 : -0.3), along[2] + s * 1.1], 0.42 + 0.14 * random(), random, { crook: 0.16, steps: 4 }), thick * 0.4, 0.012, 1, thick * 0.4);
  });
  return [main, ...stubs, ...toes].map((b, i) => ({ part: id, surface: "deadwood", geometry: toned(wooden({ ...b, line: b.line.map(settled) }, seed + i, i === 0 ? 10 : 6, i === 0 ? 18 : 5), (x, y, z) => mix(0.35, 0.95, tone(x, y + 0.35, z))) }));
}

const HEAP_EYES: EyePair = { size: 0.125, gap: 0.5, at: [-0.1, 0.44, -0.6], way: [0.1, 0.2, 1] };
/** Where its eyes come to as it goes over: round to the front of it, and how they turn to look down on whoever is under it. */
const LOOKING: { at: V3; turn: V3 } = { at: [-0.75, -0.12, 2.1], turn: [0.45, -0.3, 0] };

function heap(): Drawn[] {
  const random = mulberry32(1600);
  const one = (id: string, b: DeadBough, light: (x: number, y: number, z: number) => number, seed: number) => deadwood([b], random, id, light, seed, settled);
  return [
    ...jaw(1, random),
    ...jaw(-1, random),
    ...behind(random),
    ...inside(),
    ...ragged(),
    ...teeth(random),
    ...Object.entries(LOOSE).flatMap(([id, b], i) => one(id, { ...b, crook: 0.15, lift: 0.03, forks: 6, twigs: 3 }, tone, 600 + i * 40)),
    ...Object.keys(LEGS).flatMap((id, i) => leg(id, 800 + i * 40)),
    ...eyes(HEAP_EYES),
  ];
}

// How it goes over. The bough lies along the lane right above it, and somebody stands on the bank. So it
// draws back along the bed as it rises, clears the bough behind it, and comes down on its legs round them both.
const LEAN = -0.24;
const OVER: V3 = [4.6, 3.6, -2.8];
const MIDDLE: V3 = [0, -0.6, 0];
const RISE: V3 = [-2.2, 1.65, -3.2];
const ON: V3 = [9.5, -0.4, 0];
const leaning = new Quaternion().setFromEuler(new Euler(0, 0, LEAN));

/** Where a point of the heap is once the heap has gone over, and then on by `more`. */
function carried(p: V3, more: V3 = [0, 0, 0]): V3 {
  const v = new Vector3(...plus(p, MIDDLE, -1)).applyQuaternion(leaning);
  return plus(plus(plus([v.x, v.y, v.z], MIDDLE), OVER), more);
}

/** A leg held in the heap where that has gone on by `more`: its foot where it comes down, or a step later as far off the way it reaches as its length lets it. */
function standing(id: string, more: V3, step: "step" | "next"): PartPose {
  const { from, way, long, ground = 0, ...to } = LEGS[id]!;
  const hip = carried(from, more);
  const deep = hip[1] - HEEL - (step === "step" ? ground : 0);
  const far = step === "step" ? 1 : Math.sqrt(Math.max(0, long ** 2 - deep ** 2)) / Math.hypot(...to.next);
  const [x, z] = [to[step][0] * far, to[step][1] * far];
  const e = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(...unit(way)), new Vector3(...unit([x, -deep, z]))));
  return { about: from, at: plus(hip, from, -1), turn: [e.x, e.y, e.z], scale: [Math.max(1, Math.hypot(x, deep, z) / long), STOUT, STOUT] };
}

/** The parts that go over with it as one, each a little its own way, so that it gets up as a heap of boughs and not as the bed's shape. */
const LIFTED: Readonly<Record<string, Partial<PartPose>>> = {
  right: { turn: [0.1, 0.12, LEAN + 0.34] },
  left: { turn: [-0.08, -0.14, LEAN - 0.38] },
  back: { turn: [-0.12, 0, LEAN] },
  "dark-right": { scale: [0.62, 0.5, 0.6] },
  "dark-left": { scale: [0.62, 0.5, 0.6] },
  "dark-back": { scale: [0.55, 0.45, 0.6] },
  "teeth-right": {},
  "teeth-left": {},
  ragged: {},
  ...Object.fromEntries(Object.keys(LOOSE).map((id) => [id, {}])),
};

/** Every part where the heap has gone over, or on from there by `more`: its eyes come round to the front of it, and each leg takes a step. */
const gone = (more: V3, step: "step" | "next"): Record<string, PartPose> => ({
  ...Object.fromEntries(Object.entries(LIFTED).map(([part, own]): [string, PartPose] => [part, { about: MIDDLE, at: plus(OVER, more), turn: [0, 0, LEAN], ...own }])),
  eyes: { about: HEAP_EYES.at, at: plus(carried(LOOKING.at, more), HEAP_EYES.at, -1), turn: LOOKING.turn },
  ...Object.fromEntries(Object.keys(LEGS).map((id) => [id, standing(id, more, step)])),
});
const each = (parts: Record<string, PartPose>, more: Partial<PartPose>) => Object.fromEntries(Object.entries(parts).map(([part, pose]) => [part, { ...pose, ...more }]));

/** A side of the mouth drawn back over its bank by `by`, and tipped up at the middle by `tip`. */
const parted = (side: 1 | -1, by: number, tip: number): PartPose => ({ about: [side * 1.9, -1.4, 0], at: [side * by, 0, 0], turn: [0, 0, -side * tip] });
/** Both sides of it, each with its dark inside. */
const both = (pose: (side: 1 | -1) => PartPose): Record<string, PartPose> => ({ right: pose(1), "dark-right": pose(1), left: pose(-1), "dark-left": pose(-1) });
const bared = (side: 1 | -1, by: number, tip: number): PartPose => ({ about: [side * GUM[0], GUM[1], 0], at: [side * by, 0, 0], turn: [0, 0, -side * tip] });
const stirred = Object.fromEntries(Object.entries(LOOSE).map(([id, l]) => [id, { about: l.from, turn: l.stir } satisfies PartPose]));
const SHUT_EYES = shutEyes(HEAP_EYES);

const branchHeap: MadeThing = {
  id: "branch-heap",
  name: "Heap of branches in a stream's bed",
  category: "foliage",
  settings: ["forest", "field", "water"],
  draw: heap,
  states: {
    still: { label: "Still", seconds: 0.9, parts: { ragged: FOLDED, eyes: SHUT_EYES } },
    stirring: { label: "Eyes open, boughs shifting", seconds: 1.1, parts: { ragged: FOLDED, ...stirred, "teeth-right": bared(1, 0, 0.12), "teeth-left": bared(-1, 0, 0.1) } },
    gaping: {
      label: "Parted like a mouth",
      seconds: 0.8,
      parts: {
        ragged: FOLDED,
        ...both((side) => parted(side, 0.72, 0.25)),
        "teeth-right": bared(1, 0.3, 0.95),
        "teeth-left": bared(-1, 0.3, 0.92),
        "loose-a": { about: LOOSE["loose-a"]!.from, at: [-0.4, 0.05, 0], turn: [0, -0.95, 0.12] },
        "loose-b": { about: LOOSE["loose-b"]!.from, at: [0.4, 0.05, 0], turn: [0, -0.8, -0.16] },
        "loose-c": { about: LOOSE["loose-c"]!.from, at: [0.45, 0.05, 0.1], turn: [0.06, -0.85, 0] },
        "loose-d": { about: LOOSE["loose-d"]!.from, at: [-0.3, 0.05, 0], turn: [-0.05, -0.95, 0] },
      },
    },
    shut: {
      label: "Snapped shut",
      seconds: 0.25,
      parts: { ragged: FOLDED, ...both((side) => parted(side, -0.12, -0.05)), "teeth-right": bared(1, -0.25, 0.2), "teeth-left": bared(-1, -0.25, 0.2), eyes: SHUT_EYES },
    },
    over: { label: "Up, and stepping over", seconds: 1.6, parts: each(gone([0, 0, 0], "step"), { arc: RISE }) },
    gone: { label: "Gone", seconds: 1.3, parts: each(gone(ON, "next"), { hidden: true }) },
  },
  // Nothing in it is solid. This lies in the ground under the bed, and stops nobody.
  body: [{ at: [0, BED.low - 0.15, 0], size: [2 * BED.half, 0.1, 2 * BED.deep] }],
  references: [],
  changed: "",
  guessed: "All of it is a design of our own: a heap of dead branches that is somebody, its eyes, how it parts, and how it gets up and goes. The boughs are bare, and grown in the way the trees here are.",
};

export default [branchHeap];
