// Fire and what holds it: an open hearth of fieldstones, glowing coals by the handful and strewn
// about, the front of a shirt gathered up to carry them in, and a long shovel. The coals of all of
// them are the same: broken blocks of charred wood, red where they burn, grey where ash lies.

import { Euler, IcosahedronGeometry, Quaternion, Vector3, type BufferAttribute, type BufferGeometry } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { hash3, mulberry32 } from "../../random";
import type { MadeState, MadeThing, PartPose, PiecePose, Swarm } from "../contract";
import { ball, bent, box, cut, hewn, merged, own, put, rod, sheet, smooth, type Drawn, type V2, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";
import { toned } from "../logs";
import { loft, settled, shell, squareRing } from "./iron";
import { flatTone } from "./light";

const TURN = Math.PI * 2;
const HIDDEN: PartPose = { hidden: true };

// Coals.

/** One piece of charcoal, `size` metres long: a short length of burnt wood, broken square across. */
function coal(size: number, random: () => number): BufferGeometry {
  return hewn(size, size * (0.5 + 0.25 * random()), size * (0.55 + 0.3 * random()), size * 0.16, size * 0.09);
}

/** Where one coal lies, and how it glows: burning, going over to ash, or black. */
interface Lying {
  at: V3;
  turn: V3;
  size: number;
  kind: "burning" | "ashy" | "black";
  /** One of the few that still show red when the rest are nearly out. */
  last: boolean;
}

/**
 * Coals in two parts: `hot`, as they burn, and `dull`, the same ones nearly out. The black ones and
 * those gone to ash are in neither, so they stay as they are. `bed` is what lies under and between
 * them, which is where a heap of coals glows most.
 */
export function coals(lying: readonly Lying[], bed: () => BufferGeometry[], seed: number, still?: string): Drawn[] {
  const random = mulberry32(seed);
  const out: Drawn[] = [];
  for (const c of lying) {
    const g = put(coal(c.size, random), c.at, c.turn);
    if (c.kind !== "burning") {
      out.push({ surface: c.kind === "ashy" ? "coalAshy" : "coal", part: still, geometry: g });
      continue;
    }
    out.push({ surface: "emberCrust", part: "hot", geometry: g });
    out.push({ surface: c.last ? "emberLow" : random() < 0.4 ? "coalAshy" : "coal", part: "dull", geometry: g.clone() });
  }
  for (const g of bed()) {
    out.push({ surface: "ember", part: "hot", geometry: g });
    out.push({ surface: "emberLow", part: "dull", geometry: g.clone() });
  }
  return out;
}

/** A heap of `n` coals, `r` across from its middle and `h` high, on something whose height at a point is `under`. */
export function heaped(n: number, r: number, h: number, size: number, seed: number, under: (x: number, z: number) => number = () => 0): Lying[] {
  const random = mulberry32(seed);
  return Array.from({ length: n }, (_, i): Lying => {
    const share = Math.sqrt((i + 0.4) / n);
    const a = i * 2.39996 + random() * 0.5;
    const [x, z] = [Math.cos(a) * r * share, Math.sin(a) * r * share];
    const s = size * (0.7 + 0.6 * random());
    const y = under(x, z) + h * (1 - share ** 2) + s * 0.25;
    const pick = random();
    return { at: [x, y, z], turn: [random() * 0.9 - 0.45, random() * TURN, random() * 0.9 - 0.45], size: s, kind: pick < 0.56 ? "burning" : pick < 0.68 ? "ashy" : "black", last: random() < 0.22 };
  });
}

const GLOWING: Readonly<Record<string, MadeState>> = {
  glowing: { label: "Glowing", parts: { dull: HIDDEN } },
  dull: { label: "Nearly out", seconds: 2, parts: { hot: HIDDEN } },
};

const handful = (): Drawn[] => settled(coals(heaped(30, 0.098, 0.062, 0.05, 11), () => [put(ball(0.082, [1, 0.5, 0.95], 0.18, 2), [0, 0.02, 0])], 12), 0.002).map((d) => above(d, 0));

/** Presses what is below `y` up to it, so a heap sits flat. */
export function above(d: Drawn, y: number): Drawn {
  const at = d.geometry.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < at.count; i++) if (at.getY(i) < y) at.setY(i, y);
  return d;
}

/** Ash fallen on a floor: a thin, ragged patch, `high` in its middle and nothing at its edge. */
export function smudge(r: number, high: number, seed: number): BufferGeometry {
  return sheet(40, 5, (u, v) => {
    const a = -u * TURN;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const far = r * v * (0.55 + 0.45 * smooth(c * 1.5 + seed, s * 1.5, 1) + 0.3 * smooth(c * 3.1, s * 3.1 + seed, 2) * v);
    return [c * far, high * (1 - v ** 1.5) * (0.6 + 0.8 * smooth(c * far * 40, seed, s * far * 40)) + 0.0008, s * far];
  });
}

/** Every coal of those strewn about: thick where they fell and thin where they rolled, some of them on others in the middle. */
const STREWN: readonly Lying[] = (() => {
  const random = mulberry32(31);
  const lying: Lying[] = [];
  // One spray goes further out than the others.
  for (let i = 0; i < 88; i++) {
    const a = i * 2.39996 + random();
    const far = 0.64 * Math.min(1, random() ** 0.62 * (0.82 + 0.3 * smooth(Math.cos(a) * 1.4 + 9, Math.sin(a) * 1.4, 3)));
    const size = (0.026 + 0.034 * random()) * (1.12 - 0.5 * far);
    const pick = random();
    lying.push({ at: [Math.cos(a) * far, size * 0.27, Math.sin(a) * far * 0.95], turn: [random() * 0.4 - 0.2, random() * TURN, random() * 0.4 - 0.2], size, kind: pick < 0.62 ? "burning" : pick < 0.74 ? "ashy" : "black", last: random() < 0.18 });
  }
  return [...lying, ...heaped(16, 0.15, 0.03, 0.05, 32).map((c): Lying => ({ ...c, at: [c.at[0] + 0.04, c.at[1] + 0.006, c.at[2] - 0.02] }))];
})();
/** The one that is still red when all the others are dead: a large one, to the front. */
const ONE: V3 = [0.19, 0.03, 0.24];

function strewn(): Drawn[] {
  const ashes = ([[0.03, -0.01, 0.23, "soot"], [-0.22, 0.17, 0.1, "soot"], [0.27, 0.19, 0.09, "soot"], [0.12, -0.27, 0.1, "soot"], [0.06, -0.02, 0.19, "ash"], [-0.13, 0.13, 0.09, "ash"], [0.2, 0.1, 0.08, "ash"], [0.1, -0.24, 0.07, "ash"], [-0.24, -0.12, 0.06, "ash"]] as const).map(([x, z, r, surface], i): Drawn => ({ surface, part: "ashes", geometry: put(smudge(r, surface === "ash" ? 0.011 : 0.005, i * 7), [x, 0, z]) }));
  const lying = coals(STREWN, () => [], 33, "still").flatMap((d): Drawn[] => {
    if (d.part !== "dull" || d.surface !== "emberLow") return [d];
    // The few that show red when the rest are nearly out are black too in the end.
    return [{ ...d, part: "last" }, { ...d, surface: "coal", part: "dead", geometry: d.geometry.clone() }];
  });
  const one = (surface: SurfaceId, part: string, k: number): Drawn => ({ surface, part, geometry: put(hewn(0.07 * k, 0.045 * k, 0.052 * k, 0.012, 0.006), ONE, [0.1, 0.7, 0.05]) });
  return [...lying, ...ashes, one("coal", "still", 1), one("ember", "one", 1.04)].map((d) => above(d, 0));
}

const turned = (x: number, y: number, z: number): PiecePose["turn"] => {
  const q = new Quaternion().setFromEuler(new Euler(x, y, z));
  return [q.x, q.y, q.z, q.w];
};

/** How long they roll, the last of them, in seconds. */
const ROLLS = 1.5;
/** How large a piece is drawn, in metres, before it has the size of the coal it comes to be. */
const ROLLER = 0.045;
/** The strewn coals as they roll out from where they were tipped, each to where it lies when they are still. */
const rollingIn: Swarm = {
  kinds: () => [
    { surface: "emberCrust", geometry: hewn(ROLLER, ROLLER * 0.62, ROLLER * 0.7, ROLLER * 0.16, ROLLER * 0.09) },
    { surface: "coal", geometry: hewn(ROLLER, ROLLER * 0.6, ROLLER * 0.68, ROLLER * 0.16, ROLLER * 0.09) },
  ],
  count: 80,
  shownIn: ["rolling-in"],
  // It is first seen in this one, so that it has no end for them to be at already.
  moving: { "rolling-in": Infinity },
  comes: (_, state, u) => (state === "rolling-in" || state === "glowing" ? 1 : u),
  at: (i, state, seconds) => {
    // Of its own kind: the even ones burn.
    const { at, turn, size } = KINDS[i % 2]![(i >> 1) % KINDS[i % 2]!.length]!;
    const c = (k: number) => hash3(i + 0.3, k, 4.4);
    // From where they rolled they give way to what lies still, which is drawn by itself, and between other states they aren't there.
    if (state !== "rolling-in") return { at, turn: turned(...turn), size: state === "glowing" ? size / ROLLER : 0.001 };
    const begins = 0.28 * c(1);
    const t = Math.min(1, Math.max(0, (seconds - begins) / (ROLLS - 0.28) / (0.55 + 0.45 * c(2))));
    const k = 1 - (1 - t) ** 2.2;
    const far = Math.hypot(at[0], at[2]);
    const [away, spin] = [Math.atan2(at[2], at[0]), ((1 - k) * far) / (size * 0.42)];
    // It drops the last hand's breadth, hops, and rolls on over its own edges.
    const hop = 0.12 * Math.max(0, 1 - t / 0.16) ** 2 + 0.035 * Math.abs(Math.sin(t * 13)) * (1 - t) ** 2 + size * 0.12 * Math.abs(Math.sin(spin * 2)) * (1 - t);
    return { at: [at[0] * k, at[1] + hop, at[2] * k], turn: turned(turn[0] + spin * Math.sin(away), turn[1], turn[2] - spin * Math.cos(away)), size: seconds < begins ? 0.001 : size / ROLLER };
  },
};
const KINDS: readonly (readonly Lying[])[] = [STREWN.filter((c) => c.kind === "burning"), STREWN.filter((c) => c.kind !== "burning")];

/** How far the runners get before they lie still, in metres, and how long the last one takes. */
const RUN = { far: 2.5, takes: 1.9 } as const;
const runners: Swarm = {
  kinds: () => [{ surface: "emberCrust", geometry: hewn(0.055, 0.04, 0.044, 0.01, 0.006) }],
  count: 6,
  shownIn: ["rolling"],
  moving: { rolling: RUN.takes },
  comes: () => 1,
  at: (i, state, seconds) => {
    const c = (k: number) => hash3(i + 0.7, k, 8.1);
    const size = 0.85 + 0.5 * c(1);
    if (state !== "rolling") return { at: [0, 0.02, 0], turn: turned(0, c(2) * 6, 0), size };
    const t = Math.min(1, Math.max(0, (seconds - 0.05 * i) / (RUN.takes - 0.3)));
    const k = 1 - (1 - t) ** 1.8;
    const far = RUN.far * (0.86 + 0.14 * c(3)) * k;
    const [aside, spin] = [(c(4) - 0.5) * 0.5, far / 0.024];
    return { at: [far, 0.02 * size + 0.022 * Math.abs(Math.sin(far * 11 + i)) * (1 - t), aside * k + 0.03 * Math.sin(far * 5 + i * 2)], turn: turned(0, aside, -spin), size };
  },
};

// The hearth.

/** A fieldstone: a rounded block with a few flat faces where it split. */
export function stone(w: number, h: number, d: number, random: () => number): BufferGeometry {
  const ico = new IcosahedronGeometry(1, 5);
  ico.deleteAttribute("normal");
  ico.deleteAttribute("uv");
  const g = mergeVertices(ico);
  const at = g.getAttribute("position") as BufferAttribute;
  const splits = Array.from({ length: 7 }, () => ({ way: new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), far: 0.74 + 0.16 * random() }));
  const seed = random() * 50;
  const p = new Vector3();
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i);
    p.multiplyScalar(1 / (Math.abs(p.x) ** 3.2 + Math.abs(p.y) ** 3.2 + Math.abs(p.z) ** 3.2) ** (1 / 3.2));
    for (const { way, far } of splits) {
      const over = p.dot(way) - far;
      if (over > 0) p.addScaledVector(way, -over * 0.94);
    }
    p.multiplyScalar(0.93 + 0.14 * smooth(p.x * 1.6 + seed, p.y * 1.6, p.z * 1.6 - seed));
    at.setXYZ(i, (p.x * w) / 2, (p.y * h) / 2, (p.z * d) / 2);
  }
  g.computeVertexNormals();
  return own(g);
}

/** Where its floor is, on top of its clay and flat stones. */
const FLOOR = 0.05;

/** One lick of flame: a red outside and a smaller, brighter inside, each a thin sheet, hollow across, that leans, twists and comes to a point. Seen from both sides. */
export function lick(at: V3, high: number, wide: number, lean: V2, seed: number): Drawn[] {
  const random = mulberry32(seed);
  const [a, b, twist, turn] = [random() * TURN, random() * TURN, (random() - 0.5) * 2.4, random() * TURN];
  const point = (k: number, off: number) => (u: number, v0: number): V3 => {
    const s = 2 * u - 1;
    const v = v0 * k;
    const body = v0 < 0.24 ? 0.5 + 0.5 * Math.sin((v0 / 0.24) * (Math.PI / 2)) : ((1 - v0) / 0.76) ** 0.85;
    const w = wide * 0.5 * (0.35 + 0.65 * k) * body * (1 + 0.22 * Math.sin(v * 9 + b));
    const [x, z] = [s * w, (s * s - 0.4) * w * 0.9 + off];
    const t = turn + twist * v;
    // It wavers more the higher it is, and its edges trail behind its middle.
    const way = v ** 1.3;
    return [
      at[0] + x * Math.cos(t) - z * Math.sin(t) + lean[0] * way + 0.075 * high * Math.sin(v * 6.5 + a) * v,
      at[1] + high * (v - 0.13 * s * s * Math.sin(v * Math.PI)),
      at[2] + x * Math.sin(t) + z * Math.cos(t) + lean[1] * way + 0.075 * high * Math.sin(v * 5.6 + b) * v,
    ];
  };
  const both = (k: number, off: number) => [sheet(4, 14, point(k, off)), sheet(4, 14, point(k, off), { flip: true })];
  return [...both(1, 0).map((geometry): Drawn => ({ surface: "flameEdge", part: "flames", geometry })), ...both(0.62, 0.004).map((geometry): Drawn => ({ surface: "flame", part: "flames", geometry }))];
}

/** Ash that is stirred up from the middle of the hearth: flakes that jump and sink again, and grey dust over them that thins out as it rises. Nothing in it glows. */
const PUFFS = 2.8;
const stirredUp: Swarm = {
  kinds: () => [
    { surface: "ash", geometry: hewn(0.026, 0.008, 0.02, 0.003, 0.002) },
    { surface: "steam", geometry: merged([0, 1].map((k) => sheet(8, 8, (u, v) => {
      // A ragged round patch, and another across it.
      const [r, a] = [0.055 * u * (0.8 + 0.4 * smooth(Math.cos(v * TURN) * 2 + 3, Math.sin(v * TURN) * 2, k * 5)), v * TURN];
      return k === 0 ? [Math.cos(a) * r, Math.sin(a) * r * 0.8, 0] : [0, Math.sin(a) * r * 0.8, Math.cos(a) * r];
    }))) },
  ],
  count: 44,
  shownIn: ["poked"],
  moving: { poked: PUFFS },
  comes: () => 1,
  at: (i, state, seconds) => {
    const c = (k: number) => hash3(i + 0.2, k, 6.3);
    // In two puffs, as the stick goes in twice.
    const t = seconds - (i % 4 < 2 ? 0 : 0.7) - 0.25 * c(1);
    const [a, far] = [c(2) * TURN, 0.05 + 0.17 * c(3)];
    const out = 1 - Math.exp(-3 * Math.max(0, t));
    const at = (y: number): V3 => [0.13 + Math.cos(a) * far * (0.3 + out), y, 0.06 + Math.sin(a) * far * (0.3 + out)];
    const turn = turned(c(4) * 6 + t * 2, c(5) * 6 + t * 3, c(6) * 6);
    if (state !== "poked" || t <= 0) return { at: at(FLOOR), turn, size: 0.001 };
    if (i % 2 === 0) return { at: at(Math.max(FLOOR + 0.02, FLOOR + 0.04 + (0.2 + 0.24 * c(7)) * out - 0.13 * t * t)), turn, size: 0.7 + 0.8 * c(8) };
    const u = Math.min(1, t / (1.5 + 0.5 * c(8)));
    return { at: at(FLOOR + 0.05 + (0.16 + 0.24 * c(7)) * out), turn: turned(0, c(5) * 6 + t, 0), size: Math.max(0.001, (0.5 + 0.9 * out) * Math.sin(Math.PI * Math.min(1, u ** 0.6))) };
  },
};

/** The end of the stick that catches first. */
const RUNS: V3 = [0.31, 0.1, 0.165];
/** Its flames before they have run along it, and after. */
const NOT_YET: PartPose = { scale: [0.03, 0.4, 0.4], about: RUNS, hidden: true };

function hearth(): Drawn[] {
  const random = mulberry32(5);
  const out: Drawn[] = [];
  const add = (surface: SurfaceId, geometry: BufferGeometry, part?: string) => out.push({ surface, geometry, part });

  // The floor: a pad of clay with flat stones let into its front.
  const pad: V2[] = Array.from({ length: 26 }, (_, i): V2 => {
    const a = (i / 26) * TURN;
    const k = (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** -0.2 * (0.97 + 0.05 * smooth(Math.cos(a) * 3, Math.sin(a) * 3, 4));
    return [Math.cos(a) * 0.53 * k, Math.sin(a) * 0.43 * k];
  });
  add("mud", put(cut(pad, FLOOR - 0.012, [], 0.008), [0, (FLOOR - 0.012) / 2, 0], [-Math.PI / 2, 0, 0]));
  for (const [x, z, w, d, turn] of [[-0.31, 0.32, 0.3, 0.21, 0.06], [0.0, 0.335, 0.29, 0.18, -0.04], [0.3, 0.315, 0.28, 0.22, 0.1]] as const) add("fieldstone", put(stone(w, 0.09, d, random), [x, FLOOR - 0.038, z], [0, turn, 0.01]));

  // The edge: two courses of stones at the back, and at the sides two that come down to one in front.
  const stones: [number, number, number, number, number, number, number][] = [
    // x, y, z, width, height, depth, turn.
    [-0.42, 0.11, -0.33, 0.27, 0.22, 0.24, 0.3], [-0.15, 0.12, -0.35, 0.28, 0.24, 0.2, -0.05], [0.13, 0.11, -0.35, 0.29, 0.22, 0.21, 0.06], [0.41, 0.12, -0.32, 0.28, 0.24, 0.24, -0.3],
    [-0.45, 0.1, -0.08, 0.2, 0.2, 0.28, 0.05], [-0.445, 0.11, 0.19, 0.21, 0.21, 0.27, -0.12],
    [0.45, 0.105, -0.07, 0.2, 0.21, 0.29, -0.06], [0.45, 0.095, 0.2, 0.2, 0.19, 0.25, 0.14],
    [-0.31, 0.29, -0.345, 0.32, 0.17, 0.2, 0.12], [0.02, 0.3, -0.355, 0.33, 0.17, 0.18, -0.05], [0.33, 0.29, -0.34, 0.29, 0.16, 0.21, -0.14],
    [-0.455, 0.265, -0.14, 0.18, 0.15, 0.27, 0.08], [0.455, 0.27, -0.12, 0.18, 0.15, 0.25, -0.1],
  ];
  for (const [x, y, z, w, h, d, turn] of stones) add("fieldstone", put(stone(w * 1.05, h * 1.06, d * 1.05, random), [x, y + 0.01, z], [0, turn, (random() - 0.5) * 0.08]));
  // Clay fills the gaps between them, and lines the inside, where the fire has blackened it.
  add("mud", put(hewn(0.9, 0.3, 0.13, 0.03, 0.012), [0, 0.17, -0.345]));
  for (const s of [-1, 1]) add("mud", put(hewn(0.09, 0.17, 0.48, 0.03, 0.01), [s * 0.445, 0.09, -0.05]));
  const lining = (u: number, v: number): V3 => {
    // Round the inside from the front of one side to the front of the other.
    const a = Math.PI * (u * 1.24 - 0.12);
    const k = (Math.abs(Math.cos(a)) ** 4.5 + Math.abs(Math.sin(a)) ** 4.5) ** (-1 / 4.5);
    const back = Math.max(0, Math.sin(a));
    const top = 0.15 + 0.17 * back ** 0.8 + 0.03 * smooth(u * 14, 2, 1);
    const lump = 0.03 * (smooth(u * 13, v * 3.5, 6) - 0.5);
    return [-Math.cos(a) * k * (0.35 + lump + 0.03 * v), FLOOR - 0.02 + v * top, 0.05 - Math.sin(a) * k * (0.272 + lump + 0.02 * v)];
  };
  add("soot", shell(46, 7, lining, 0.03, 1.1));

  // Ash on the floor, always.
  add("soot", put(ball(0.37, [1, 0.06, 0.86], 0.2, 3), [0, FLOOR - 0.004, 0.02]));
  add("ash", put(ball(0.26, [1, 0.17, 0.82], 0.28, 4, 2.6), [0.01, FLOOR, 0.0]));

  // Cold, it holds a few charred ends of what burned.
  for (const [x, z, turn, long, r] of [[-0.12, 0.05, 0.5, 0.2, 0.022], [0.12, -0.06, 2.3, 0.17, 0.026], [0.05, 0.12, 1.25, 0.13, 0.018], [-0.06, -0.12, -0.25, 0.15, 0.02], [0.2, 0.08, 0.1, 0.09, 0.02]] as const) {
    const [c, s] = [Math.cos(turn) * long * 0.5, Math.sin(turn) * long * 0.5];
    add("woodCharred", rod([x - c, FLOOR + 0.043, z - s], [x + c, FLOOR + 0.034, z + s], r, r * 0.72, 7, 0.006), "ends");
  }

  // One stick laid across, from the ash to the low stones at the side.
  add("woodGrey", bent([[0.33, 0.09, 0.17], [0.12, 0.128, 0.12], [-0.12, 0.165, 0.1], [-0.34, 0.205, 0.08], [-0.5, 0.224, 0.07]], (t) => 0.021 - 0.007 * t + 0.002 * Math.sin(t * 17), 8, 22), "stick");
  add("woodGrey", bent([[-0.1, 0.165, 0.1], [-0.15, 0.205, 0.13], [-0.2, 0.232, 0.17]], (t) => 0.011 - 0.005 * t, 6, 6), "stick");
  // Small flames that run along it from the ash, once it has caught.
  for (const [x, y, z, high, seed] of [[...RUNS, 0.1, 81], [0.16, 0.13, 0.125, 0.13, 82], [-0.02, 0.155, 0.108, 0.15, 83], [-0.19, 0.185, 0.095, 0.13, 84], [-0.35, 0.21, 0.08, 0.1, 85]] as const) out.push(...lick([x, y - 0.012, z], high, 0.075, [0.012, -0.01], seed).map((d) => ({ ...d, part: "run" })));

  // Lit: sticks leaned together over embers, burnt black where they meet.
  const top: V3 = [0.0, 0.2, -0.01];
  const sticks: [V3, V3, number][] = [
    [[-0.3, 0.085, 0.13], [0.07, 0.215, -0.05], 0.022], [[0.3, 0.085, 0.12], [-0.07, 0.2, -0.03], 0.024], [[0.03, 0.08, 0.27], [-0.01, 0.235, -0.06], 0.02],
    [[-0.24, 0.085, -0.17], [0.08, 0.19, 0.05], 0.021], [[0.25, 0.085, -0.18], [-0.05, 0.225, 0.04], 0.019],
  ];
  for (const [from, to, r] of sticks) {
    const at = (t: number): V3 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
    add("wood", rod(from, at(0.42), r, r * 0.95, 8, 0.003), "wood");
    add("woodCharred", rod(at(0.4), to, r * 0.97, r * 0.6, 8, 0.005), "wood");
  }
  const mound = (x: number, z: number) => FLOOR + 0.02 + 0.02 * Math.max(0, 1 - Math.hypot(x, z) / 0.2);
  for (const d of coals(heaped(40, 0.19, 0.035, 0.05, 21, mound), () => [put(ball(0.175, [1, 0.24, 0.9], 0.2, 3), [0, FLOOR + 0.035, 0])], 22, "wood")) if (d.part !== "dull") out.push(d);
  const licks: [V3, number, number, V2, number][] = [
    [[top[0], 0.13, 0.0], 0.42, 0.15, [0.03, 0], 41], [[-0.08, 0.12, 0.05], 0.3, 0.12, [-0.04, 0.01], 42], [[0.09, 0.12, 0.03], 0.33, 0.12, [0.0, -0.02], 43],
    [[0.03, 0.12, -0.08], 0.29, 0.12, [0.05, 0], 44], [[-0.13, 0.1, -0.04], 0.19, 0.08, [-0.01, 0], 45], [[0.15, 0.1, 0.08], 0.16, 0.075, [0.02, 0], 46], [[-0.02, 0.1, 0.12], 0.19, 0.085, [0.02, 0.01], 47],
  ];
  for (const l of licks) out.push(...lick(...l));
  return out;
}

// The shirt front.

/** Where the hands hold its hem, on each side. */
const HAND: V3 = [0.212, 0.218, 0.09];

/** A smooth line through points, by the share `t` of the way along them. */
function through(points: readonly V2[], t: number): V2 {
  const k = t * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(k));
  const f = k - i;
  const p = (j: number) => points[Math.max(0, Math.min(points.length - 1, j))]!;
  const mix = (n: 0 | 1) => {
    const [a, b, c, d] = [p(i - 1)[n], p(i)[n], p(i + 1)[n], p(i + 2)[n]];
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3);
  };
  return [mix(0), mix(1)];
}

/** How far forward and how high the cloth runs, from the breast to the hem: down its middle, and along a side, which is pulled straight between the body and the hand. */
const MIDDLE: readonly V2[] = [[-0.15, 0.29], [-0.146, 0.205], [-0.132, 0.115], [-0.085, 0.043], [-0.01, 0.012], [0.07, 0.03], [0.124, 0.084], [0.145, 0.14]];
const SIDE: readonly V2[] = [[-0.148, 0.29], [-0.145, 0.262], [-0.13, 0.24], [-0.07, 0.222], [0.0, 0.212], [0.055, 0.21], [0.08, 0.214], [HAND[2], HAND[1]]];

function cloth(u: number, v: number): V3 {
  const s = 2 * u - 1;
  const side = Math.abs(s);
  const [mz, my] = through(MIDDLE, v);
  const [ez, ey] = through(SIDE, v);
  const k = side ** 1.75;
  const [z, y] = [mz + (ez - mz) * k, my + (ey - my) * k];
  const x = s * (0.19 + (HAND[0] - 0.19) * v ** 2);
  // Held by two points, the front hangs in swags: folds that run from hand to hand, one below another.
  const front = Math.max(0, Math.min(1, (v - 0.42) / 0.2));
  const swag = Math.sin((v + 0.02 * Math.sin(s * 2.3 + 0.8)) * 39 + 0.5 * s) * 0.0125 * front * (1 - side ** 5) * (0.75 + 0.5 * smooth(s * 1.5 + 4, v * 3, 1));
  // From the breast it falls in soft upright folds, which are gone where it is pulled out.
  const fall = (Math.sin(s * 11 + 0.9) + 0.6 * Math.sin(s * 19 + 2)) * 0.0085 * Math.max(0, 1 - v / 0.46);
  // And short creases spread from where each hand grips it.
  const [dx, dv] = [1 - side, (1 - v) * 1.3];
  const crease = Math.sin(Math.atan2(dv, dx) * 11 + (s > 0 ? 0 : 2)) * 0.011 * Math.max(0, 1 - Math.hypot(dx, dv) / 0.5) * Math.min(1, Math.hypot(dx, dv) * 7);
  // The swags push out square to the cloth: forwards where it stands up in front, down where it lies.
  const up = Math.min(1, Math.max(0, (v - 0.62) / 0.25));
  return [x, y + swag * (0.25 - 0.9 * (1 - up)) + crease, z + swag * up + fall + crease * 0.4];
}

/** How high the inside of the hollow is at a point, so what is in it lies on the cloth. */
function hollow(): (x: number, z: number) => number {
  const points: V3[] = [];
  for (let i = 0; i <= 50; i++) for (let j = 12; j <= 60; j++) points.push(cloth(i / 50, j / 60));
  return (x, z) => {
    let high = 0;
    for (const [px, py, pz] of points) if (Math.hypot(px - x, pz - z) < 0.024) high = Math.max(high, py);
    return high;
  };
}

function shirt(): Drawn[] {
  const out: Drawn[] = [{ surface: "linen", geometry: shell(38, 38, cloth, 0.003, 1.4) }];
  // Its hem, turned over once and sewn down.
  out.push({ surface: "linen", geometry: shell(38, 1, (u, v) => {
    const [x, y, z] = cloth(u, 1);
    const [bx, by, bz] = cloth(u, 0.965);
    return [x + (bx - x) * (1 - v) * 1.1, y + (by - y) * (1 - v) * 1.1 + 0.002 * v, z + (bz - z) * (1 - v) * 1.1 + 0.004];
  }, 0.0035, 1.4) });
  // The corner of the hem hangs over each hand, folded on itself.
  for (const side of [1, -1] as const) {
    const long = side === 1 ? 0.115 : 0.09;
    const corner = (u: number, v: number): V3 => {
      const a = u * TURN;
      const fold = 1 + (0.12 + 0.3 * v) * Math.sin(a * 3 + side * 1.4);
      return [
        side * (HAND[0] - 0.004 + 0.016 * Math.sin(v * 2.2)) + Math.cos(a) * (0.01 + 0.007 * v) * fold,
        HAND[1] + 0.012 * Math.min(1, v * 6) - long * v * (1 + 0.24 * Math.sin(a + 0.6)),
        HAND[2] - 0.004 + Math.sin(a) * (0.012 + 0.036 * v ** 0.8) * fold - 0.01 * v,
      ];
    };
    out.push({ surface: "linen", geometry: shell(30, 7, (u, v) => corner(1 - u, v), 0.0025, 1.4) });
  }
  const under = hollow();
  const lying = heaped(34, 0.1, 0.05, 0.046, 51).map((c): Lying => {
    const [x, z] = [c.at[0] * 1.05, c.at[2] * 0.7 - 0.004];
    const r = c.size * 0.55;
    const cloth = Math.max(under(x, z), under(x + r, z), under(x - r, z), under(x, z + r), under(x, z - r));
    return { ...c, at: [x, Math.max(c.at[1] + 0.058, cloth + c.size * 0.4), z] };
  });
  const load = coals(lying, () => [put(ball(0.06, [1.1, 0.5, 0.75], 0.12, 2), [0, 0.094, -0.004])], 52, "hot");
  return [...out, ...load.filter((d) => d.part !== "dull")];
}

/**
 * Coals for the front of a shirt that somebody wears, whose own cloth is gathered up under them
 * (../../figures/hang.ts): only what lies in it, given from between the hands. The hollow is as deep
 * there as the cloth is made.
 */
function inShirt(): Drawn[] {
  const under = (x: number, z: number) => 0.04 + 0.16 * (Math.abs(x) / 0.18) ** 2.6 + 5 * z * z;
  const lying = heaped(26, 0.105, 0.05, 0.05, 71).map((c): Lying => {
    const [x, z] = [c.at[0] * 0.92, c.at[2] * 0.7 + 0.003];
    return { ...c, at: [x, Math.max(c.at[1] + 0.045, under(x, z) + c.size * 0.42), z] };
  });
  // The three that come loose when it is held askew lie on top, and all burn.
  const loose = ([[0.02, 0.135, 0.02, 0.05], [-0.035, 0.13, -0.015, 0.046], [0.055, 0.125, -0.02, 0.043]] as const).map(([x, y, z, size], i): Lying => ({ at: [x, y, z], turn: [0.3 * i, 1.1 * i, 0.2], size, kind: "burning", last: false }));
  // The fold round them shines through, most where they lie against it, and not at its rim.
  const fold = sheet(20, 16, (u, v) => {
    const [x, z] = [(u - 0.5) * 0.4, (v - 0.5) * 0.34];
    return [x, under(x, z) - 0.035, z];
  }, { flip: true });
  const shining: Drawn = { surface: "clothGlow", part: "hot", geometry: toned(flatTone(fold), (x, y) => Math.max(0, 0.95 - 0.35 * (Math.abs(x) / 0.2) ** 2 - Math.max(0, y) / 0.22)) };
  return [
    shining,
    ...coals(lying, () => [put(ball(0.07, [1.15, 0.4, 0.78], 0.12, 2), [0, 0.078, 0])], 72, "hot"),
    ...coals(loose, () => [], 73).map((d) => ({ ...d, part: d.part === "dull" ? "dull" : "loose" })),
  ].filter((d) => d.part !== "dull");
}

// The shovel.

/** How far its lip goes down as it tips, in radians, about the middle between the hands, and how high above what the coals fall into it is held, in metres. */
const TIPS = { by: 0.3, about: [-0.03, 0.04, 0] as V3, over: 0.3 } as const;
/** How long the coals go on falling, in seconds. */
const TIPPED = 1;
/** Coals that slide off the lip of the tipped shovel and drop, each until it is in what is held below. */
const tipping: Swarm = {
  kinds: () => [{ surface: "emberCrust", geometry: hewn(0.05, 0.034, 0.038, 0.009, 0.005) }],
  count: 14,
  shownIn: ["tipping"],
  moving: { tipping: TIPPED },
  comes: () => 1,
  at: (i, state, seconds) => {
    const c = (k: number) => hash3(i + 0.9, k, 2.6);
    const turn = (k: number) => turned(c(5) * 6 + k * 5, c(6) * 6, c(7) * 6 - k * 9);
    const pan = (along: number): V3 => {
      const [dx, dy] = [along - TIPS.about[0], 0.045 - TIPS.about[1]];
      return [TIPS.about[0] + dx * Math.cos(TIPS.by) + dy * Math.sin(TIPS.by), TIPS.about[1] + dy * Math.cos(TIPS.by) - dx * Math.sin(TIPS.by), (c(1) - 0.5) * 0.15];
    };
    if (state !== "tipping") return { at: [0.5, 0.05, 0], turn: turn(0), size: 0.001 };
    const [leaves, z] = [0.1 + 0.55 * ((i + c(2)) / 14), (c(1) - 0.5) * 0.15];
    if (seconds < leaves) return { at: pan(0.52 + 0.14 * Math.min(1, seconds / leaves) ** 2), turn: turn(0), size: 0.9 + 0.4 * c(3) };
    const t = seconds - leaves;
    const from = pan(0.66);
    const y = from[1] - 0.5 * t - 4.9 * t * t;
    // Gone once it is down in the cloth, or whatever it falls into.
    return { at: [from[0] + 0.32 * t, Math.max(from[1] - TIPS.over, y), z], turn: turn(t), size: y > from[1] - TIPS.over ? 0.9 + 0.4 * c(3) : 0.001 };
  },
};

const SHOVEL = { back: 0.33, front: 0.655, wide: 0.12, high: 0.068 };

function shovel(): Drawn[] {
  const { back, front, wide, high } = SHOVEL;
  // One sheet of iron, its back and sides bent up, wider and ragged at its front.
  const pan = (u: number, v: number): V3 => {
    const s = 2 * u - 1;
    const flat = 0.74;
    const side = Math.max(0, (Math.abs(s) - flat) / (1 - flat));
    const rear = Math.max(0, (0.16 - v) / 0.16);
    const w = wide * (0.84 + 0.2 * v);
    const x = back + Math.min(1, Math.max(0, v - 0.16) / 0.84) * (front - back) + 0.016 * (1 - rear) + (v === 1 ? 0.012 * (smooth(s * 7 + 3, 1, 2) - 0.5) : 0) - 0.012 * v ** 8 * s * s;
    const wall = side * (high * (1 - 0.62 * v ** 1.6)) * (1 + 0.1 * (smooth(v * 9, s, 1) - 0.5));
    const y = Math.max(wall, rear * high) + 0.004 * (1 - v);
    return [x, y, Math.sign(s) * (Math.min(Math.abs(s), flat) / flat) * w * 0.9 + Math.sign(s) * side * w * 0.12];
  };
  const [grip, neck]: [V3, V3] = [[-0.65, 0.026, 0.006], [0.2, 0.052, 0]];
  const handle = Array.from({ length: 16 }, (_, i) => {
    const t = i / 15;
    const y = t * 0.86;
    const r = 0.0165 + 0.0025 * Math.sin(t * 9) * 0.4 - 0.002 * t - (i === 0 ? 0.004 : 0);
    return Array.from({ length: 10 }, (_, j): V3 => {
      const a = (j / 10) * TURN;
      return [0.006 * Math.sin(t * 4) + Math.cos(a) * r, y, 0.006 * Math.sin(t * 5 + 1) + Math.sin(a) * r];
    });
  });
  const lean = Math.atan2(neck[1] - grip[1], neck[0] - grip[0]);
  const socket = [[0.115, 0.018], [0.13, 0.0215], [0.24, 0.0205], [0.275, 0.013], [0.325, 0.011], [0.345, 0.012]].map(([x, r]) => squareRing(x!, r!, r!, neck[1] + (x! - neck[0]) * 0.02, 0, 0.42));
  return [
    ...settled([
      { surface: "wood", geometry: put(loft(handle, 0.9), grip, [0, 0, lean - Math.PI / 2]) },
      { surface: "ironWorn", geometry: shell(26, 16, pan, 0.0045, 0.8) },
      { surface: "ironWorn", geometry: loft(socket, 0.7) },
      // The strap that is riveted to the pan's back.
      { surface: "ironWorn", geometry: put(hewn(0.012, 0.05, 0.062, 0.004, 0.002), [0.343, 0.047, 0], [0, 0, 0.1]) },
      ...([-1, 1] as const).map((z): Drawn => ({ surface: "ironBright", geometry: put(box(0.022, 0.011, 0.011), [0.343, 0.052, z * 0.022]) })),
    ]).map((d): Drawn => ({ ...d, part: "shovel" })),
    ...coals(heaped(26, 0.105, 0.05, 0.046, 61, () => 0.02).map((c): Lying => ({ ...c, at: [0.49 + c.at[0] * 1.15, c.at[1], c.at[2] * 0.86] })), () => [put(ball(0.09, [1.2, 0.45, 0.9], 0.18, 2), [0.49, 0.03, 0])], 62, "hot").filter((d) => d.part !== "dull").map((d) => above(d, 0.009)),
  ];
}

/** How long fire is on its way from one place to another, in seconds. */
export const FIRE_FLIES = 1.15;
const FLYING = 80;
/** Its ways: how long each is, how far to the side it bows out, and how high over the straight line it goes, in metres. What flies further is seen from further off, so its sparks are larger. */
const FLIES: Readonly<Record<string, { far: number; out: number; up: number; size: number }>> = { near: { far: 6, out: 1, up: 0.5, size: 0.55 }, far: { far: 9, out: 2.6, up: 0.9, size: 0.8 }, "very-far": { far: 13, out: 5, up: 1.1, size: 1 } };
/** A handful of bright sparks with a long tail: whoever sends it glides the thing itself, and this has it bow out to its own +z side, with its tail along the way it came. */
const flyingFire: Swarm = {
  kinds: () => [{ surface: "flame", geometry: hewn(0.12, 0.12, 0.12, 0.035, 0.005) }, { surface: "flameEdge", geometry: hewn(0.15, 0.13, 0.13, 0.035, 0.005) }],
  count: FLYING,
  shownIn: Object.keys(FLIES),
  moving: Object.fromEntries(Object.keys(FLIES).map((state) => [state, FIRE_FLIES])),
  comes: () => 1,
  at: (i, state, seconds) => {
    const way = FLIES[state];
    const c = (k: number) => hash3(i + 0.7, k, 5.7);
    // The last of them are a fifth of the way's time behind the first.
    const behind = 0.2 * (i / FLYING) ** 1.5;
    const gone = (u: number) => { const t = Math.min(1, Math.max(0, u)); return t * t * (3 - 2 * t); };
    const [all, own] = [gone(seconds / FIRE_FLIES), gone(seconds / FIRE_FLIES - behind)];
    const turn = turned(i * 1.7 + seconds * 3, i * 2.3, 0);
    if (!way) return { at: [0, 0, 0], turn, size: 0.001 };
    const [a, r, bow] = [c(1) * 2 * Math.PI + seconds * (3 + 3 * c(2)), (0.04 + 0.13 * c(3)) * (1 + 6 * behind), Math.sin(Math.PI * own)];
    return { at: [way.far * (own - all) + Math.cos(a) * r, way.up * bow + 0.13 * Math.sin(c(4) * 6.28 + seconds * 4), way.out * bow + Math.sin(a) * r], turn, size: way.size * (0.7 + 0.6 * c(5)) * (1 - 3 * behind) };
  },
};

const EMBERS = {
  title: "Afterglowing fire.JPG",
  maker: "Marcus Kircher MKir 13",
  year: "2010",
  collection: "Wikimedia Commons",
  url: "https://commons.wikimedia.org/wiki/File:Afterglowing_fire.JPG",
  licence: "GFDL 1.2",
  took: "Broken blocks of charred wood, black on top and brightest between and underneath, with white ash on some",
};

const things: MadeThing[] = [
  {
    id: "open-hearth",
    name: "Open hearth",
    category: "prop",
    settings: ["house", "sauna", "underworld"],
    draw: hearth,
    states: {
      cold: { label: "Cold", parts: { run: NOT_YET, stick: HIDDEN, wood: HIDDEN, hot: HIDDEN, flames: HIDDEN } },
      stick: { label: "A stick laid across", parts: { run: NOT_YET, wood: HIDDEN, hot: HIDDEN, flames: HIDDEN } },
      poked: { label: "Ash stirred up with the stick", seconds: 0.2, parts: { run: NOT_YET, wood: HIDDEN, hot: HIDDEN, flames: HIDDEN } },
      caught: { label: "The stick burning from end to end", seconds: 1.8, parts: { wood: HIDDEN, hot: HIDDEN, flames: HIDDEN } },
      lit: { label: "Lit", seconds: 1.2, parts: { run: HIDDEN, ends: HIDDEN, stick: HIDDEN } },
    },
    flickers: ["flames", "run"],
    swarm: stirredUp,
    body: [
      { at: [0, 0.19, -0.345], size: [1.1, 0.38, 0.21] },
      { at: [-0.45, 0.14, 0.04], size: [0.2, 0.28, 0.56] },
      { at: [0.45, 0.14, 0.04], size: [0.2, 0.28, 0.56] },
      { at: [0, 0.05, 0.1], size: [0.7, 0.1, 0.68] },
    ],
    references: [
      {
        title: "Rehetoa kolle (reheahi, umbahi) Läänemaal (AM F 23238:208)",
        maker: "J. & P. Parikas",
        year: "1912",
        collection: "Eesti Ajaloomuuseum",
        url: "https://www.muis.ee/museaalview/2049181",
        licence: "none stated",
        took: "A low hearth of rough blocks bound with clay, open to the room, with nothing over it",
      },
      {
        title: "Eesti Vabaõhumuuseum 208.jpg",
        maker: "SofiRussia",
        year: "2012",
        collection: "Wikimedia Commons",
        url: "https://commons.wikimedia.org/wiki/File:Eesti_Vaba%C3%B5humuuseum_208.jpg",
        licence: "CC BY-SA 4.0",
        took: "The rounded fieldstones standing behind the fire, and the fire on the floor in front of them",
      },
      EMBERS,
      {
        title: "Blacksmith coal fire (29567766834).jpg",
        maker: "David Whelan",
        year: "2016",
        collection: "Wikimedia Commons",
        url: "https://commons.wikimedia.org/wiki/File:Blacksmith_coal_fire_(29567766834).jpg",
        licence: "CC0",
        took: "Low flames in thin curling sheets, yellow in the middle and orange at the edge",
      },
    ],
    changed: "Smaller and lower than the hearths in the photographs, with an edge on three sides, and without a pot or the oven behind.",
    guessed: "The edge at the sides, the black clay lining, and how the sticks lie. How flames move is a design.",
  },
  {
    id: "glowing-coals",
    name: "Glowing coals",
    category: "prop",
    settings: ["house", "sauna", "underworld"],
    carry: true,
    hands: { l: [0.1, 0.03, 0], r: [-0.1, 0.03, 0] },
    draw: handful,
    states: GLOWING,
    body: [{ at: [0, 0.05, 0], size: [0.24, 0.1, 0.24] }],
    references: [EMBERS],
    changed: "A small heap, with larger coals for its size, so that they show.",
    guessed: "How a heap of them lies when it is carried, and how it looks when it is nearly out.",
  },
  {
    id: "coals-scattered",
    name: "Coals strewn over a floor",
    category: "prop",
    settings: ["house", "yard", "sauna", "underworld"],
    draw: strewn,
    states: {
      glowing: { label: "Glowing", parts: { dull: HIDDEN, last: HIDDEN, dead: HIDDEN, one: HIDDEN } },
      // Only the pieces that roll are seen, and they stop where those of `glowing` lie.
      "rolling-in": { label: "Rolling apart", seconds: 0, parts: { hot: HIDDEN, still: HIDDEN, ashes: HIDDEN, dull: HIDDEN, last: HIDDEN, dead: HIDDEN, one: HIDDEN } },
      dull: { label: "Nearly out", seconds: 2, parts: { hot: HIDDEN, dead: HIDDEN, one: HIDDEN } },
      "one-red": { label: "Dead but for one", seconds: 2, parts: { hot: HIDDEN, last: HIDDEN } },
      // The one goes out faster, as under a hand.
      cold: { label: "Cold", seconds: 2, takes: { one: 0.6 }, parts: { hot: HIDDEN, last: HIDDEN, one: HIDDEN } },
    },
    swarm: rollingIn,
    body: [{ at: [0, 0.03, 0], size: [1.1, 0.06, 1.1] }],
    references: [EMBERS],
    changed: "The same coals, scattered.",
    guessed: "How they fall: thick in the middle and thin at the edge, with ash under them.",
  },
  {
    id: "coal-runners",
    name: "Coals that roll away over a floor",
    category: "prop",
    settings: ["house", "yard", "sauna", "underworld"],
    draw: () => [],
    states: { waiting: { label: "Not yet" }, rolling: { label: "Rolling away", seconds: 0 } },
    swarm: runners,
    body: [{ at: [0, 0.02, 0], size: [0.08, 0.05, 0.08] }],
    references: [EMBERS],
    changed: "A few of the same coals, by themselves.",
    guessed: "How they roll: 2.5 m towards +x, a little apart, and they lie where they stop.",
  },
  {
    id: "flying-fire",
    name: "Fire that flies over to another place",
    category: "prop",
    settings: ["house", "yard", "field"],
    draw: () => [],
    states: { gone: { label: "Not there", seconds: 0 }, near: { label: "Flying a few metres", seconds: 0 }, far: { label: "Flying round a corner", seconds: 0 }, "very-far": { label: "Flying over a field", seconds: 0 } },
    swarm: flyingFire,
    body: [{ at: [0, 0, 0], size: [0.1, 0.1, 0.1] }],
    references: [],
    changed: "",
    guessed: "All of it: a handful of sparks with a long tail.",
  },
  {
    id: "shirt-of-coals",
    name: "Shirt front gathered up",
    category: "prop",
    settings: ["house", "yard", "road", "underworld"],
    carry: true,
    hands: { l: [0.21, 0.2, 0.05], r: [-0.21, 0.2, 0.05] },
    draw: shirt,
    states: {
      empty: { label: "Empty", parts: { hot: HIDDEN } },
      full: { label: "Full of coals" },
    },
    body: [{ at: [0, 0.14, 0], size: [0.44, 0.28, 0.3] }],
    references: [
      {
        title: "Hesdosi is manufacturing the kannel SUK127 69.jpg",
        maker: "Armas Otto Väisänen",
        year: "1912",
        collection: "National Museum of Finland, on Wikimedia Commons",
        url: "https://commons.wikimedia.org/wiki/File:Hesdosi_is_manufacturing_the_kannel_SUK127_69.jpg",
        licence: "CC BY 4.0",
        took: "A man's plain linen shirt worn loose outside the trousers, coarse and creased, long enough to gather up",
      },
      EMBERS,
    ],
    changed: "Only the front of the shirt, from the breast to the hem, without sleeves or collar. Its cloth is plain.",
    guessed: "How it folds when it is held out by the hem at two points, and the coals in it: a design, as no source shows it.",
  },
  {
    id: "coals-in-shirt",
    name: "Coals in somebody's shirt",
    category: "prop",
    settings: ["house", "yard", "road", "underworld"],
    carry: true,
    hands: { l: [0.19, 0.2, 0.05], r: [-0.19, 0.2, 0.05] },
    draw: inShirt,
    states: {
      full: { label: "Full", seconds: 0.5 },
      empty: { label: "Empty", parts: { hot: { hidden: true, at: [0, 0.14, 0.02], scale: 0.8 }, loose: { hidden: true, at: [0, 0.16, 0.02] } } },
      rolled: { label: "Rolled to one side", seconds: 0.4, parts: { hot: { at: [0.045, 0.012, 0.012], turn: [0, 0, 0.3], about: [0, 0.03, 0] }, loose: { at: [0.095, 0.05, 0.02], turn: [0.4, 0, -0.9], about: [0, 0.1, 0] } } },
      tipped: { label: "Tipped out", seconds: 0.45, parts: { hot: { hidden: true, at: [0, -0.5, 0.14] }, loose: { hidden: true, at: [0.05, -0.5, 0.2] } } },
    },
    body: [{ at: [0, 0.1, 0], size: [0.34, 0.24, 0.26] }],
    references: [EMBERS],
    changed: "A small heap, with large coals for its size, so that they show.",
    guessed: "How they lie in the front of a shirt held up by the hem, and how they roll: a design, as no source shows it. The shirt is its wearer's own.",
  },
  {
    id: "fire-shovel",
    name: "Long fire shovel",
    category: "prop",
    settings: ["house", "sauna", "underworld"],
    carry: true,
    hands: { l: [0.14, 0.05, 0], r: [-0.2, 0.035, 0] },
    draw: shovel,
    states: {
      empty: { label: "Empty", parts: { hot: HIDDEN } },
      coals: { label: "Heaped with coals" },
      // The heap slides after its lip, and is gone when the last of it has fallen.
      tipping: { label: "Tipping them out", seconds: 0.7, takes: { shovel: 0.3 }, parts: { shovel: { turn: [0, 0, -TIPS.by], about: TIPS.about }, hot: { hidden: true, turn: [0, 0, -TIPS.by], about: TIPS.about, at: [0.13, -0.05, 0], scale: [0.35, 0.5, 0.75] } } },
    },
    swarm: tipping,
    body: [{ at: [0, 0.045, 0], size: [1.3, 0.09, 0.14] }],
    references: [
      {
        title: "söekühvel (ERM B 122:37)",
        maker: "maker not stated",
        year: "undated",
        collection: "Eesti Rahva Muuseum",
        url: "https://www.muis.ee/museaalview/616130",
        licence: "public domain",
        took: "The pan bent from one sheet of iron with its back and sides up, its ragged front, and the rod fixed to its back",
      },
      {
        title: "Söekühvel (STM SSM 934 E)",
        maker: "maker not stated",
        year: "about 1940",
        collection: "Setomaa Muuseumid, Saatse Muuseum",
        url: "https://www.muis.ee/museaalview/3448947",
        licence: "public domain",
        took: "The pan longer than it is wide and a little broader at the front",
      },
      EMBERS,
    ],
    changed: "Twice as long, with a wooden handle in an iron socket instead of an iron rod, and without the holes.",
    guessed: "The wooden handle and its socket.",
  },
];

export default things;
