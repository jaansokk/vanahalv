// A bench that is something else in disguise. It is short, and grows until there is room for whoever
// comes. Then it rattles, breaks open and gives off planks, more than it could be made of, which
// swarm round those who sit, draw together into two rows of huge teeth, and shut on them. Then they
// fall, and it is an old bench again. Struck with an axe it cracks, and struck again it is dead wood.
// The bench after the one that splits (./bench.ts), deeper.

import { Euler, Matrix4, Quaternion, Vector3, type BufferGeometry } from "three";
import { hash3 } from "../../random";
import type { BodyBox, MadeThing, PartPose, PiecePose, Stir, Swarm } from "../contract";
import { cut, grained, hewn, put, rod, type Drawn, type V2, type V3 } from "../kit";
import { toned } from "../logs";
import benches from "./bench";
import { benchLegs, laid, wander } from "./furniture";

const HIGH = 0.45;
const DEEP = 0.36;
const THICK = 0.06;
/** How long it is at rest, and how many times as long it grows for all who come. */
const LONG = 1.5;
const GROWN = 1.8;
/** How far out its legs go through the seat. */
const HIP = LONG / 2 - 0.24;

// Where it breaks, as the splitting bench does: a place across the seat, how far from the middle the
// break is there, and how much further to the right its lower half gave way.
const BREAK: readonly V3[] = [[-0.5, 0.03, -0.07], [-0.43, -0.05, 0.1], [-0.33, 0.06, -0.12], [-0.24, 0.0, 0.06], [-0.15, 0.08, -0.15], [-0.06, -0.04, 0.02], [0.03, 0.03, 0.13], [0.12, -0.08, 0.05], [0.21, 0.07, -0.05], [0.3, -0.02, -0.14], [0.39, 0.05, 0.08], [0.5, -0.01, 0.1]];

/** Both halves of the seat are one plank, so they share its grain. */
const oneGrain = (g: BufferGeometry): BufferGeometry => grained(g.deleteAttribute("grain"), 83);

/** Drawn as the seat's own wood, darker or paler. Every part of it moves by itself, so each surface it has fewer is one thing fewer to draw. */
const asWood = (d: Drawn): Drawn => {
  const tone = { woodDark: 0.6, woodPale: 1.6 }[d.surface as string];
  return tone ? { ...d, surface: "wood", geometry: toned(d.geometry.getAttribute("grain") ? d.geometry : grained(d.geometry), tone) } : d;
};

/** Half of its seat, the right one or the left, each with the teeth that fit the other's. */
function half(side: 1 | -1): Drawn[] {
  const ends = [0.2, 0.4, 0.6, 0.8, 0.94, 1].map((k) => (side * k * LONG) / 2);
  const edge = (s: 1 | -1) => ends.map((x, i): V2 => [s * (DEEP / 2 - (i === 5 ? 0.01 : 0) + wander(x, s * 7, 0.008)), x]);
  const middle = HIGH - THICK / 2;
  const out: Drawn[] = [];
  const back = BREAK.map(([z, x, more]): V2 => [z * DEEP, x + (side * more > 0 ? more : 0) + side * 0.0012]);
  // Worn pale by all who have sat on it, so that it is seen before a grey wall.
  // Worn pale by whoever sat there, so that it stands out before old boards.
  const seat = (g: BufferGeometry, up: number) => out.push({ surface: "woodPale", geometry: toned(put(laid(oneGrain(put(g, [0, 0, up]))), [0, middle, 0]), 1.3) });
  seat(cut([...back, ...edge(1), ...edge(-1).reverse()], THICK), 0);
  for (const low of [false, true]) {
    const at = middle + (THICK / 4) * (low ? -1 : 1);
    const line = BREAK.map(([z, x, more]): V2 => [z * DEEP, x + (low ? more : 0)]);
    seat(cut([...line.map(([z, x]): V2 => [z, x + side * 0.0012]), ...back.map(([z, x]): V2 => [z, x + side * 0.012]).reverse()], THICK / 2), (THICK / 4) * (low ? -1 : 1));
    // The torn wood is pale, and all of it is inside the seat until that breaks.
    const inner = line.map(([z, x]): V2 => [z * 0.97, x + side * 0.0004]);
    const torn = (deep: number) => [...inner, ...inner.map(([z, x]): V2 => [z, x + side * deep]).reverse()];
    out.push({ surface: "woodPale", geometry: put(laid(cut(torn(0.012), THICK / 2 - 0.006)), [0, at, 0]) });
    if (low) out.push({ surface: "woodPale", geometry: put(laid(cut(torn(0.22), 0.004)), [0, middle + 0.0005, 0]) });
    line.forEach(([z, x], i) => {
      const [before, after] = [line[i - 1], line[i + 1]];
      if (!before || !after || side * x < side * before[1] || side * x < side * after[1]) return;
      out.push({ surface: "woodPale", geometry: rod([x + side * 0.03, at, z], [x - side * (0.1 + 0.05 * ((i * 5) % 3)), at + 0.004, z + 0.007 * side], 0.012, 0.001, 4) });
    });
  }
  // A batten under the seat, which the legs go through.
  out.push(asWood({ surface: "woodDark", geometry: put(hewn(0.1, 0.032, DEEP - 0.05, 0.005, 0.0015), [side * HIP, HIGH - THICK - 0.0155, 0]) }));
  return out.map((d) => ({ ...d, part: side === 1 ? "right" : "left" }));
}

/** The legs, two at each end: which end and side each is at, and how far it steps out as the seat grows. */
const LEGS = { "leg-right-front": 0.42, "leg-right-back": 0.39, "leg-left-front": -0.39, "leg-left-back": -0.42 } as const;
type Leg = keyof typeof LEGS;

function draw(): Drawn[] {
  const legs = ([1, -1] as const).flatMap((side) => {
    // Two pieces of leg and two of tenon for the front one, and then as many for the back one.
    const drawn = benchLegs(HIP, HIGH, THICK, DEEP, side);
    const each = drawn.length / 2;
    return drawn.map((d, i) => ({ ...asWood(d), part: `leg-${side === 1 ? "right" : "left"}-${i < each ? "front" : "back"}` }));
  });
  return [...half(1), ...half(-1), ...legs];
}

/** Each half of it and that half's legs, the half `grown` times as long and turned by `tip` about where its legs go through, which goes to `out` from its middle and `down`. */
function broken(grown: number, tip: number, out = 0, down = 0): Record<string, PartPose> {
  const poses: Record<string, PartPose> = {};
  for (const side of [1, -1] as const) {
    const name = side === 1 ? "right" : "left";
    const hip: V3 = [side * HIP, HIGH - THICK, 0];
    const legs = side * HIP * (grown - 1);
    poses[name] = { scale: [grown, 1, 1], turn: [0, 0, side * tip], about: hip, at: [legs + side * out, -down, 0] };
    // Its legs stay on their feet, and give a little.
    for (const [leg, steps] of Object.entries(LEGS) as [Leg, number][])
      if (leg.includes(name)) poses[leg] = { about: [side * HIP, 0, 0], turn: [0, 0, side * tip * 0.6], at: [(steps * (grown - 1)) / (GROWN - 1) + side * out, 0, 0] };
  }
  return poses;
}

/** How each part of it rattles, all out of step, `much` times as hard as at first. */
const rattle = (much: number): Record<string, Stir> =>
  Object.fromEntries(
    (["right", "left", ...Object.keys(LEGS)] as string[]).map((part, i) => [
      part,
      part.startsWith("leg") ? { every: 0.16 + 0.017 * i, on: i * 0.29, turn: [0.03 * much, 0, 0.045 * much] } : { every: 0.16 + 0.02 * i, on: i * 0.4, at: [0, 0.007 * much, 0], turn: [0.012 * much, 0.005 * much, 0.009 * much] },
    ]),
  );

/** A turn as three.js takes one, from a tip about z, then a roll about x, and then a turn on the ground. */
function tumbled(tip: number, roll: number, round: number): V3 {
  const about = (x: number, y: number, z: number, a: number) => new Quaternion().setFromAxisAngle(new Vector3(x, y, z), a);
  const e = new Euler().setFromQuaternion(about(0, 1, 0, round).multiply(about(1, 0, 0, roll)).multiply(about(0, 0, 1, tip)));
  return [e.x, e.y, e.z];
}

/** Struck to pieces: half of it on its back, half slid off its legs, and the legs lying. */
const dead: Record<string, PartPose> = (() => {
  const lies = (on: V3, to: V3, turn: V3): PartPose => ({ about: on, turn, at: [to[0] - on[0], to[1] - on[1], to[2] - on[2]] });
  const middle = HIGH - THICK / 2;
  const leg = (name: Leg, to: V3, turn: V3) => {
    const side = name.includes("right") ? 1 : -1;
    return lies([side * (HIP + 0.05), HIGH / 2, name.endsWith("front") ? DEEP / 2 - 0.04 : -DEEP / 2 + 0.04], to, turn);
  };
  return {
    right: lies([LONG / 4, middle, 0], [0.5, 0.05, 0.16], tumbled(0.02, Math.PI * 0.99, 0.35)),
    left: lies([-LONG / 4, middle, 0], [-0.5, 0.17, -0.02], tumbled(-0.36, 0.1, -0.22)),
    "leg-right-front": leg("leg-right-front", [0.75, 0.1, 0.45], tumbled(1.5, 0, 0.7)),
    "leg-right-back": leg("leg-right-back", [0.95, 0.03, -0.02], tumbled(-1.52, 0, 1.9)),
    "leg-left-front": leg("leg-left-front", [-0.2, 0.03, 0.5], tumbled(1.52, 0, -0.5)),
    "leg-left-back": leg("leg-left-back", [-0.88, 0.03, 0.32], tumbled(1.5, 0, 2.2)),
  };
})();

// ---- Its planks. The numbers are the bench's own space: x along it, z out before it.

/** How wide a plank is, and how long before it is drawn out. */
const PLANK = { wide: 0.17, long: 1, thick: 0.03 } as const;

/** A torn plank, pointed at its upper end: straight, or with its point to one side. */
function plank(side: -1 | 0 | 1): Drawn {
  const w = PLANK.wide / 2;
  const outline: Record<string, V2[]> = {
    "0": [[-w, -0.5], [-0.03, -0.475], [0.012, -0.5], [0.05, -0.468], [w, -0.49], [w, 0.14], [w * 0.7, 0.32], [0.026, 0.465], [0.006, 0.5], [-0.018, 0.45], [-w * 0.66, 0.31], [-w, 0.12]],
    "1": [[-w, -0.48], [-0.02, -0.5], [0.02, -0.47], [w, -0.5], [w, 0.14], [w * 0.5, 0.3], [-w * 0.2, 0.42], [-w * 0.72, 0.5], [-w * 0.95, 0.43], [-w, 0.24]],
  };
  const line = side === 0 ? outline["0"]! : outline["1"]!.map(([x, y]): V2 => [x * side, y]);
  const g = cut(side === -1 ? [...line].reverse() : line, PLANK.thick, [], 0.005);
  // Fresh wood, as it is inside a log, so that the mouth is seen in the shade. Its torn ends are paler still.
  return { surface: "woodPale", geometry: toned(grained(g), (_x, y) => (side === 0 ? 1.02 : 0.78) * (1 + 0.2 * Math.max(0, (Math.abs(y + 0.02) - 0.3) / 0.2))) };
}

const DOWN = 0.05;
const UPPER = 9;
const LOWER = 10;
/** Three planks make a tooth. */
const PLANKS = (UPPER + LOWER) * 3;
/**
 * The two rows of teeth, open and shut: each the line its roots are on and the line its points are on,
 * as half an oval round the front of the bench, `x` to either side and `z` out before it, at height
 * `y`. Open, the upper row stands over the heads of those who sit, high enough for them to be seen in
 * it from above. Shut, it comes over them as a lid does, and the two rows fit into each other. The
 * points stay clear of their knees all the way.
 */
const ROW = {
  upper: {
    open: { root: { x: 1.62, y: 2.95, z: 0.42 }, point: { x: 2.12, y: 2.62, z: 1.42 } },
    shut: { root: { x: 1.52, y: 2.12, z: 0.45 }, point: { x: 1.87, y: 0.3, z: 1.2 } },
  },
  lower: {
    open: { root: { x: 1.98, y: DOWN, z: 1.12 }, point: { x: 2.12, y: 0.8, z: 1.3 } },
    shut: { root: { x: 1.88, y: 0, z: 1.2 }, point: { x: 1.74, y: 1.6, z: 0.97 } },
  },
} as const;
const JAW = { mid: 0.04 } as const;

const chance = (i: number, k: number) => hash3(i * 1.37 + 0.3, k * 2.11, 7.7);

/** Which tooth of which row a plank belongs to: its place along the row, from 0 at the right end to 1 at the left, and which of the tooth's three it is. */
function toothOf(i: number): { row: "upper" | "lower"; along: number; share: number; third: -1 | 0 | 1 } {
  const upper = i < UPPER * 3;
  const n = Math.floor((upper ? i : i - UPPER * 3) / 3);
  // The lower teeth are where the upper ones leave gaps.
  return { row: upper ? "upper" : "lower", along: upper ? (n + 0.5) / UPPER : n / UPPER, share: 1 / UPPER, third: ((i % 3) - 1) as -1 | 0 | 1 };
}
const SPAN = Math.PI * 0.94;
const round = (along: number) => Math.PI / 2 + (along - 0.5) * SPAN;

const basis = new Matrix4();
/** A plank from `root` to `point`, `wide` times its width, its face as nearly towards `out` as that lets it be. */
function set(root: Vector3, point: Vector3, wide: number, out: Vector3): PiecePose {
  const long = root.distanceTo(point);
  const y = point.clone().sub(root).divideScalar(long);
  const z = out.clone().addScaledVector(y, -out.dot(y)).normalize();
  const turn = new Quaternion().setFromRotationMatrix(basis.makeBasis(new Vector3().crossVectors(y, z), y, z));
  const at = root.clone().add(point).multiplyScalar(0.5);
  return { at: [at.x, at.y, at.z], turn: [turn.x, turn.y, turn.z, turn.w], size: [wide, long / PLANK.long, 1] };
}

/** Plank `i` in the teeth. */
function toothed(i: number, how: "open" | "shut"): PiecePose {
  const { row, along, share, third } = toothOf(i);
  const { root, point } = ROW[row][how];
  const each = (share * SPAN) / 3;
  const a = round(along);
  const on = (line: { x: number; y: number; z: number }, at: number, up = 0) => new Vector3(Math.cos(at) * line.x, line.y + up, JAW.mid + Math.sin(at) * line.z);
  const from = on(root, a + third * each, (chance(i, 1) - 0.5) * 0.1);
  const to = on(point, a + third * each * 0.68);
  // The outer two of a tooth are shorter, so it comes to a point.
  if (third !== 0) to.lerp(from, 0.15 + 0.06 * chance(i, 2));
  // As wide as its share of the row at its widest end, and a little over its neighbour.
  const line = root.x + root.z > point.x + point.z ? root : point;
  const wide = (Math.hypot(Math.sin(a) * line.x, Math.cos(a) * line.z) * each * 1.2) / PLANK.wide;
  const out = new Vector3(Math.cos(a) / line.x, 0, Math.sin(a) / line.z).normalize();
  const pose = set(from, to, wide, out);
  // No two in one plane, or they would flicker.
  const lap = 0.012 * third + (row === "upper" ? 0.02 : -0.02);
  return { ...pose, at: [pose.at[0] + out.x * lap, pose.at[1], pose.at[2] + out.z * lap] };
}

/** Plank `i` inside the seat, with the bench `grown` times as long. */
function seated(i: number, grown: number): PiecePose {
  const x = (((i % 4) - 1.5) / 4) * LONG * grown;
  const lie = set(new Vector3(x - 0.17 * grown, HIGH - THICK / 2, 0.085 * (i % 8 < 4 ? 1 : -1)), new Vector3(x + 0.17 * grown, HIGH - THICK / 2, 0.085 * (i % 8 < 4 ? 1 : -1)), 0.9, new Vector3(0, 1, 0));
  return { ...lie, at: [lie.at[0], lie.at[1] + 0.0018 * ((i >> 3) - 3), lie.at[2]] };
}

/** How long they swarm, in seconds, and how far round they go by then. */
const SWARMS = 1.5;
const TURNS = 4.6;

/** Plank `i` in the swarm: they go round those on the bench, over their heads and before their feet, and each is at its tooth's place as they are to draw together. */
function whirled(i: number, seconds: number): PiecePose {
  const { row, along } = toothOf(i);
  const at = row === "upper" ? round(along) : -round(along);
  const left = 1 - Math.min(1.25, seconds / SWARMS);
  const a = at + TURNS * left + 0.25 * (chance(i, 3) - 0.5);
  const [wide, high] = [1.92 + 0.3 * chance(i, 4), 1.05 + 0.28 * chance(i, 5)];
  const p = new Vector3(Math.cos(a) * wide, 1.62 + Math.sin(a) * high, 0.95 + 0.42 * chance(i, 6) + 0.12 * Math.sin(seconds * 6 + i));
  // Along the way it goes, tipping and rolling over as it does.
  const way = new Vector3(Math.sin(a) * wide, -Math.cos(a) * high, 0.5 * Math.sin(seconds * 5 + i * 2)).normalize();
  const roll = seconds * (4 + 5 * chance(i, 7)) + i;
  const out = new Vector3(Math.cos(a) * Math.cos(roll), Math.sin(a) * Math.cos(roll), Math.sin(roll) + 0.2);
  const half = 0.36 + 0.16 * chance(i, 8);
  return set(p.clone().addScaledVector(way, -half), p.clone().addScaledVector(way, half), 1, out);
}

/** How many of them are left lying where it was struck to pieces. */
const LEFT = 9;

const planks: Swarm = {
  kinds: () => [plank(-1), plank(0), plank(1)],
  count: PLANKS,
  shownIn: ["cracks", "swarms", "gapes", "shuts", "split"],
  moving: { swarms: Infinity },
  at: (i, state, seconds) => {
    if (state === "swarms") return whirled(i, seconds);
    if (state === "gapes") return toothed(i, "open");
    if (state === "shuts") return toothed(i, "shut");
    if (state === "cracks") {
      // Up out of the seat, each its own way.
      const { at, turn, size } = seated(i, GROWN);
      const tip = new Quaternion().setFromEuler(new Euler((chance(i, 1) - 0.5) * 0.7, (chance(i, 2) - 0.5) * 0.5, (chance(i, 3) - 0.5) * 0.6)).multiply(new Quaternion(...turn));
      const up = i < 12 ? 0.03 + 0.1 * chance(i, 4) : 0;
      return { at: [at[0], at[1] + up, at[2] + (up > 0 ? 0.12 : 0) * (at[2] > 0 ? 1 : -0.3)], turn: up > 0 ? [tip.x, tip.y, tip.z, tip.w] : turn, size: size! };
    }
    if (state === "split") {
      if (i >= LEFT) return { ...seated(i, 1), size: 0 };
      const a = chance(i, 9) * 1.1 - 0.55 + (i % 3 === 0 ? 1.3 : 0);
      const p = new Vector3(-0.95 + (1.9 * (i + 0.5)) / LEFT, 0.03 + 0.012 * (i % 3), 0.12 + 0.42 * chance(i, 10));
      const way = new Vector3(Math.cos(a), 0.05 * (chance(i, 11) - 0.3), Math.sin(a)).multiplyScalar(0.27);
      return set(p.clone().sub(way), p.clone().add(way), 0.7, new Vector3(0.05, 1, 0.08));
    }
    return seated(i, state === "rest" || state === "struck" ? 1 : GROWN);
  },
  comes: (i, state, u) => {
    // A few at first, then twice as many, and then all of them.
    if (state === "swarms") return ease((u - [0, 0.12, 0.3, 0.42][i % 8 === 0 ? 0 : i % 4 === 0 ? 1 : i % 2 === 0 ? 2 : 3]! - 0.1 * chance(i, 12)) / 0.4);
    // The mouth shuts faster and faster, and with it done they drop as wood does.
    if (state === "shuts") return Math.min(1, u) ** 3;
    if (state === "falls") return Math.min(1, Math.max(0, (u - 0.18 * chance(i, 13)) / 0.8)) ** 2;
    return ease(u);
  },
};
const ease = (u: number) => {
  const k = Math.min(1, Math.max(0, u));
  return k * k * (3 - 2 * k);
};

const grown = broken(GROWN, 0);
const open = broken(GROWN, 0.1, 0.05);

const seat: MadeThing = {
  id: "seat-for-six",
  name: "Bench that finds room for six",
  category: "prop",
  settings: ["yard", "road", "village", "house"],
  draw,
  states: {
    rest: { label: "An old bench" },
    long: { label: "Grown, with room for all", seconds: 1.6, parts: grown },
    rattles: { label: "Rattling", seconds: 0.2, parts: grown, stirs: rattle(1) },
    shakes: { label: "Rattling hard", seconds: 0.15, parts: grown, stirs: rattle(2.4) },
    cracks: { label: "Breaking open", seconds: 0.3, parts: open },
    swarms: { label: "Its planks swarm", seconds: SWARMS, parts: open },
    gapes: { label: "Two rows of teeth", seconds: 0.7, parts: open },
    shuts: { label: "Shut", seconds: 0.3, parts: open },
    falls: { label: "Its planks fall, and it is a bench", seconds: 0.85, parts: grown },
    struck: { label: "Struck once", seconds: 0.25, parts: broken(1, 0.2, 0.02), stirs: rattle(1.3) },
    split: { label: "Struck to pieces, old planks", seconds: 0.55, parts: dead },
  },
  swarm: planks,
  body: [
    // In lengths, so that whoever stands before one that is turned a little has room there.
    ...[-1.5, -0.5, 0.5, 1.5].map((k): BodyBox => ({ at: [(k * LONG) / 4, HIGH / 2, 0], size: [LONG / 4, HIGH, DEEP], in: ["rest", "struck"] })),
    { at: [0, HIGH / 2, 0], size: [LONG * GROWN, HIGH, DEEP], in: ["long", "rattles", "shakes", "cracks", "swarms", "gapes", "shuts", "falls"] },
    { at: [0, 0.13, 0.12], size: [LONG + 0.2, 0.26, 0.5], in: ["split"] },
  ],
  references: benches[0]!.references,
  changed: "Deeper and thicker than the bench photographed, with a batten under the seat at each pair of legs.",
  guessed: "That it is someone in disguise: that it grows, rattles, breaks into planks, that these make a mouth, and how it breaks for good. The measures.",
};

export default [seat];
