// Plain farm furniture: a bench, a stool, a table that grows, a bed, and a tall box with a lid.
// All of it is boards and squared legs, joined by tenons and pegs, as in a bare Seto room of 1953.

import { hash3 } from "../../random";
import type { MadeThing, Reference } from "../contract";
import { circle, cut, hewn, own, put, rod, sheet, smooth, turned, type Drawn, type V2, type V3 } from "../kit";
import { BufferAttribute, CylinderGeometry, type BufferGeometry } from "three";

const MUIS = "https://www.muis.ee/museaalview/";
const ERM = "Eesti Rahva Muuseum";

/** The photograph most of the furniture follows. */
export const seto1953 = (took: string): Reference => ({ title: "Toavaade: laud, toolid ja voodi, Setumaa, ERM Fk 1194:150", maker: "Uudu Rips", year: "1953", collection: ERM, url: `${MUIS}717477`, licence: "CC BY 4.0", took });

/**
 * A leg that stands splayed: `h` tall, its top over the origin and its foot `out` from there. It is
 * cut level at both ends, so the foot is flat on the floor, and `taper` thins it towards the foot.
 * `sides` 4 is squared, more is rounded with a drawknife.
 */
export function leg(h: number, w: number, out: V2 = [0, 0], taper = 0.85, sides = 4): BufferGeometry {
  const g = sides === 4 ? hewn(w, h, w, w * 0.12, 0.0015) : own(new CylinderGeometry(w / 2, w / 2, h, sides, 3).toNonIndexed());
  const at = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const down = 0.5 - at.getY(i) / h;
    const k = 1 + (taper - 1) * down;
    at.setXYZ(i, at.getX(i) * k + out[0] * down, at.getY(i) + h / 2, at.getZ(i) * k + out[1] * down);
  }
  g.computeVertexNormals();
  return g;
}

/** Turns a shape cut with its length along y to lie as a board does: its length along x, its first axis along z, its thickness upright. */
export const laid = (g: BufferGeometry): BufferGeometry => put(put(g, [0, 0, 0], [0, 0, -Math.PI / 2]), [0, 0, 0], [-Math.PI / 2, 0, 0]);
/** Turns a shape cut with its length along y to stand on its edge, its length along x. */
const onEdge = (g: BufferGeometry): BufferGeometry => put(g, [0, 0, 0], [0, 0, -Math.PI / 2]);

/** How far a board's edge wanders at `along`, in metres. */
export const wander = (along: number, seed: number, wave: number): number => (smooth(along * 2.6 + seed * 9.1, seed * 3.3, 0.5) - 0.5) * 2 * wave;

/** The outline of a sawn board, its length along y, with edges that wander a little. */
export function boardOutline(long: number, wide: number, seed: number, wave = 0.004): V2[] {
  const n = Math.max(2, Math.round(long / 0.22));
  const edge = (side: 1 | -1): V2[] => Array.from({ length: n + 1 }, (_, i) => {
    const y = -long / 2 + (i / n) * long;
    return [side * (wide / 2 + wander(y, seed + side * 2, wave)), y + (i === 0 || i === n ? wander(side, seed, 0.004) : 0)];
  });
  return [...edge(1), ...edge(-1).reverse()];
}

/** A sawn board lying flat, its length along x, its middle at the origin. */
export const board = (long: number, wide: number, thick: number, seed: number, wave = 0.004): BufferGeometry => laid(cut(boardOutline(long, wide, seed, wave), thick, [], 0.003));
/** The same on its edge, facing z. Holes are given as height and length. */
const plank = (long: number, high: number, thick: number, seed: number, holes: V2[][] = []): BufferGeometry => onEdge(cut(boardOutline(long, high, seed, 0), thick, holes, 0.0025));

/** Where a bench's or a stool's leg is let through its seat: its tenon's end, just proud, and the wedge that spreads it. */
export function tenon(x: number, y: number, z: number, w: number, turn = 0): Drawn[] {
  return [
    { surface: "woodDark", geometry: put(hewn(w, 0.02, w, 0.002, 0), [x, y - 0.0065, z], [0, turn, 0]) },
    { surface: "woodPale", geometry: put(hewn(w * 0.16, 0.02, w * 0.9, 0.001, 0), [x, y - 0.0053, z], [0, turn, 0]) },
  ];
}

/** A bench's four legs with their tenons: `x` is how far out they go through the seat. */
export function benchLegs(x: number, high: number, thick: number, deep: number, side: 1 | -1): Drawn[] {
  const w = 0.046;
  return ([1, -1] as const).flatMap((s, i): Drawn[] => {
    const lean = 1 + 0.12 * (i - 0.5) * side;
    const top: V3 = [side * x, 0, s * (deep / 2 - 0.075)];
    return [{ surface: "wood", geometry: put(leg(high - thick * 0.5, w, [side * 0.1 * lean, s * 0.075], 0.86), top) }, ...tenon(top[0], high, top[2], 0.036)];
  });
}

const BENCH = { long: 1.6, high: 0.44, deep: 0.27, thick: 0.045 };
const plainBench: MadeThing = {
  id: "plain-bench",
  name: "Bench",
  category: "prop",
  settings: ["house", "yard", "sauna"],
  draw: () => {
    const { long, high, deep, thick } = BENCH;
    return [
      { surface: "wood", geometry: put(board(long, deep, thick, 3, 0.006), [0, high - thick / 2, 0]) },
      ...benchLegs(long / 2 - 0.24, high, thick, deep, 1),
      ...benchLegs(long / 2 - 0.22, high, thick, deep, -1),
    ];
  },
  body: [{ at: [0, BENCH.high / 2, 0], size: [BENCH.long, BENCH.high, 0.3] }],
  references: [seto1953("The bench: one plank, four squared legs splayed both ways and let through the seat, their ends showing on top")],
  changed: "The splay is a little wider than in the photograph, so that the legs show from above.",
  guessed: "The measures, taken from the table beside it. The wedges in the tenons.",
};

/** Room for four grown people who sit close: about 0.42 m each. */
const SHORT = { long: 1.72, high: 0.45, deep: 0.29, thick: 0.05 };
const shortBench: MadeThing = {
  id: "short-bench",
  name: "Short bench",
  category: "prop",
  settings: ["house", "yard", "sauna"],
  draw: () => {
    const { long, high, deep, thick } = SHORT;
    return [
      { surface: "wood", geometry: put(board(long, deep, thick, 11, 0.004), [0, high - thick / 2, 0]) },
      ...benchLegs(long / 2 - 0.25, high, thick, deep, 1),
      ...benchLegs(long / 2 - 0.26, high, thick, deep, -1),
    ];
  },
  body: [{ at: [0, SHORT.high / 2, 0], size: [SHORT.long, SHORT.high, 0.31] }],
  references: [seto1953("The bench: one plank, four squared legs splayed both ways and let through the seat, their ends showing on top")],
  changed: "It is the bench above, a little longer and thicker, so that four grown people can sit on it close together.",
  guessed: "The measures.",
};

/** For furniture that comes up out of a floor in play: it is there, or it stands under the floor, out of sight. */
export const COMES_UP = {
  there: { label: "There", seconds: 1.3 },
  below: { label: "Under the floor", seconds: 1.3, parts: { body: { at: [0, -0.62, 0], hidden: true } } },
} satisfies NonNullable<MadeThing["states"]>;

const stool: MadeThing = {
  id: "plain-stool",
  name: "Stool",
  category: "prop",
  settings: ["house", "yard", "sauna"],
  draw: () => {
    const [high, r, thick] = [0.42, 0.165, 0.058];
    const seat = turned([[0, 0], [r * 0.8, 0], [r * 0.93, 0.006], [r, 0.022], [r, 0.036], [r * 0.95, 0.052], [r * 0.86, thick], [r * 0.5, thick - 0.003], [0, thick - 0.005]], 28);
    const out: Drawn[] = [{ surface: "wood", geometry: put(across(seat, 0.985, 1.03), [0, high - thick, 0]) }];
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 2 + (i * Math.PI * 2) / 3 + 0.05 * (i - 1);
      const [x, z] = [Math.cos(a), Math.sin(a)];
      out.push({ surface: "wood", geometry: put(leg(high - thick * 0.5, 0.042, [x * 0.085, z * 0.085], 0.82, 8), [x * 0.095, 0, z * 0.095]) });
      out.push(...tenon(x * 0.09, high - 0.0035, z * 0.09, 0.028, -a + 0.3));
    }
    return out;
  },
  states: COMES_UP,
  body: [{ at: [0, 0.21, 0], size: [0.34, 0.42, 0.34], in: ["there"] }],
  references: [{ title: "Tabouret pour traire", maker: "Nerijp", year: "2012", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Tabouret_pour_traire.JPG", licence: "CC BY-SA 3.0", took: "The thick round seat with a rounded edge, and three round legs let through it" }],
  changed: "Taller than a milking stool, to sit at a table.",
  guessed: "That a farm here had one like it: the picture is of a milking stool from elsewhere. Its measures.",
};

/** Gives a turned piece the grain of the block it was cut from, which runs across it along x, and puts it a little out of round. */
export function across(g: BufferGeometry, kx = 1, kz = 1): BufferGeometry {
  const at = g.getAttribute("position") as BufferAttribute;
  const grain = g.getAttribute("grain") as BufferAttribute;
  const [ox, oy, oz] = [grain.getX(0) - at.getX(0), grain.getY(0) - at.getY(0), grain.getZ(0) - at.getZ(0)];
  for (let i = 0; i < at.count; i++) {
    grain.setXYZW(i, at.getY(i) + ox, at.getX(i) + oy, at.getZ(i) + oz, grain.getW(i));
    at.setXYZ(i, at.getX(i) * kx, at.getY(i), at.getZ(i) * kz);
  }
  return g;
}

// The table: its end at x -0.65 stays where it is, and a second length of table slides out of it.
const TABLE = { long: 1.3, high: 0.75, deep: 0.75, top: 0.034, apron: 0.115, leg: 0.066 };
/** A length of table from `x0` to `x1`, with legs at its right end and, for the first, its left. `less` is how much smaller it is all round, to have been inside the other. */
function tableLength(x0: number, x1: number, less: number, seed: number, part?: string): Drawn[] {
  const { high, deep, top, apron } = TABLE;
  const [long, middle] = [x1 - x0, (x0 + x1) / 2];
  const out: Drawn[] = [];
  const widths = [0.2, 0.165, 0.215, 0.17];
  let z = -deep / 2 + less;
  widths.forEach((w, i) => {
    const wide = w * ((deep - 2 * less) / deep);
    out.push({ surface: "woodScrubbed", part, geometry: put(board(long, wide - 0.003, top, seed + i, 0.0012), [middle, high - top / 2 - less * 0.4, z + wide / 2]) });
    z += wide;
  });
  const legIn = 0.1;
  const [lx, lz] = [x1 - legIn, deep / 2 - 0.09 - less];
  const under = high - top - less * 0.4;
  const legs = part ? [lx] : [lx, x0 + legIn];
  for (const x of legs) for (const s of [1, -1]) out.push({ surface: "wood", part, geometry: put(leg(under, TABLE.leg, [0, 0], 0.72), [x, 0, s * lz]) });
  const from = part ? x0 - legIn + 0.04 : x0 + legIn;
  for (const s of [1, -1] as const) {
    out.push({ surface: "wood", part, geometry: put(plank(lx - from, apron, 0.026, seed + 6 + s), [(from + lx) / 2, under - apron / 2 - 0.001, s * (lz + 0.012)]) });
    // The pegs that hold the apron in the leg.
    for (const x of legs) for (const dy of [0.03, 0.082]) out.push({ surface: "woodDark", part, geometry: rod([x + 0.008, under - dy, s * (lz + 0.02)], [x + 0.008, under - dy, s * (lz + TABLE.leg / 2 + 0.0035)], 0.0065, 0.0055, 6) });
  }
  for (const x of legs) out.push({ surface: "wood", part, geometry: put(plank(lz * 2, apron, 0.026, seed + 11), [x + (x === lx ? 0.012 : -0.012), under - apron / 2 - 0.002, 0], [0, Math.PI / 2, 0]) });
  return out;
}

const table: MadeThing = {
  id: "plain-table",
  name: "Table",
  category: "prop",
  settings: ["house", "yard"],
  draw: () => [...tableLength(-0.65, 0.65, 0, 1), ...tableLength(0.653, 1.95, 0.006, 5, "more")],
  states: {
    short: { label: "Short", seconds: 1.4, parts: { more: { at: [-1.29, 0, 0], hidden: true } } },
    long: { label: "Grown long", seconds: 1.4 },
  },
  body: [
    { at: [0, 0.375, 0], size: [1.3, 0.75, 0.75], in: ["short"] },
    { at: [0.65, 0.375, 0], size: [2.6, 0.75, 0.75], in: ["long"] },
  ],
  references: [
    seto1953("The table: a top of lengthwise boards that stands out over an apron, on four squared legs that thin towards the floor"),
    { title: "Aidaukse piit, lauajalg, söögilaud ja keedupott, ERM EJ 14:22", maker: "Richard Indreko", year: "1924", collection: ERM, url: `${MUIS}625534`, licence: "CC BY-NC 4.0", took: "The eating table's proportions: a top of a few wide boards, and a deep apron" },
  ],
  changed: "The drawn table's low rails and shaped legs are left out. The long table is two lengths end to end, the second sliding out of the first.",
  guessed: "The measures. How it grows, which is a wonder.",
};

const BED = { long: 1.8, deep: 0.85, rail: 0.44, head: 0.94, foot: 0.7 };
/** How high the straw lies at a point of the bed, lumpy, and pressed down where someone lay. */
const strawAt = (x: number, z: number): number => 0.445 + 0.05 * smooth(x * 5 + 3, z * 5, 1.5) + 0.03 * (1 - (z / 0.4) ** 2) - 0.045 * Math.exp(-((x * 1.3) ** 2) - (z * 5) ** 2);

/** The wool cover, spread: over the straw, over both rails and down their sides, in soft folds. */
function spread(inset: number, flip: boolean): BufferGeometry {
  const side = BED.deep / 2 + 0.016 - inset;
  return sheet(40, 34, (u, v) => {
    const x = -0.44 + v * 1.2;
    const s = (u - 0.5) * 2 * 0.64;
    const a = Math.abs(s);
    const hem = 0.02 * Math.sin(x * 7 + 2) + 0.012 * Math.sin(x * 17);
    const flat = side - 0.03;
    if (a <= flat) return [x, Math.max(strawAt(x, s) + 0.014, BED.rail + 0.016 + 0.01 * smooth(x * 6, s * 6, 3)) - inset, s];
    const t = a - flat;
    const bend = Math.min(1, t / 0.05);
    const down = Math.max(0, t - 0.03) * (1 + hem * 4);
    const fold = 0.014 * Math.sin(x * 21 + 3 * Math.sin(x * 3)) * Math.min(1, down * 7);
    return [x, BED.rail + 0.022 - inset - 0.024 * bend * bend - down, Math.sign(s) * (flat + 0.032 * Math.sin((bend * Math.PI) / 2) + Math.max(0, fold + 0.008))];
  }, { flip });
}

/** The cover thrown back: in ridges over the foot of the bed, one corner off the front. */
function thrown(inset: number, flip: boolean): BufferGeometry {
  return sheet(44, 40, (u, v) => {
    const s = (u - 0.42) * 1.16;
    const wave = v * 1 + 0.09 * Math.sin(u * 7) + 0.05 * Math.sin(u * 15 + 1);
    const x = 0.12 + 0.13 * Math.sin(u * 4.2 + 0.6) + v * (0.62 - 0.14 * Math.sin(u * 4.2 + 0.6));
    const ridge = 0.075 * Math.pow(Math.abs(Math.sin(wave * Math.PI * 3.1)), 0.8) * (0.5 + smooth(u * 6, v * 5, 2)) * Math.sin(Math.PI * Math.min(1, v * 5 + 0.15) * 0.5);
    const edge = BED.deep / 2 + 0.018;
    const rest = Math.max(strawAt(x, Math.max(-0.4, Math.min(0.4, s))) + 0.012, BED.rail + 0.02) + ridge - inset;
    if (s < -edge + 0.06) return [x, rest - 0.01 - 0.5 * Math.max(0, -edge + 0.06 - s), Math.max(s, -edge + 0.045)];
    if (s <= edge - 0.03) return [x, rest, s];
    const t = s - (edge - 0.03);
    return [x + t * 0.25, rest - (rest - BED.rail - 0.012) * Math.min(1, t / 0.05) - Math.max(0, t - 0.03) * 1.15, edge - 0.03 + (0.034 - inset) * Math.min(1, t / 0.04) + 0.016 * (1 + Math.sin(x * 19)) * Math.min(1, t * 6)];
  }, { flip });
}

const bed: MadeThing = {
  id: "plain-bed",
  name: "Bed",
  category: "prop",
  settings: ["house"],
  draw: () => {
    const { long, deep, rail, head, foot } = BED;
    const out: Drawn[] = [];
    const [px, pz] = [long / 2 - 0.035, deep / 2 - 0.035];
    for (const [x, high] of [[-px, head], [px, foot]] as const) {
      for (const s of [1, -1]) out.push({ surface: "wood", geometry: put(leg(high, 0.068, [0, 0], 0.88), [x, 0, s * pz]) });
      // Boards on edge between the posts, unlike in height.
      const rows = x < 0 ? [0.21, 0.17, 0.23] : [0.2, 0.19];
      let y = high - 0.001;
      rows.forEach((h, i) => {
        out.push({ surface: "wood", geometry: put(plank(pz * 2 - 0.03, h, 0.028, 20 + i + (x < 0 ? 0 : 5)), [x, y - h / 2, 0], [0, Math.PI / 2, 0]) });
        y -= h;
      });
      out.push({ surface: "wood", geometry: put(board(deep + 0.012, 0.084, 0.026, x < 0 ? 31 : 32, 0.002), [x, high + 0.0125, 0], [0, Math.PI / 2, 0]) });
    }
    for (const s of [1, -1]) {
      out.push({ surface: "wood", geometry: put(plank(px * 2 - 0.04, 0.2, 0.032, 36 + s), [0, rail - 0.1, s * (deep / 2 - 0.022)]) });
      for (const x of [-px, px]) out.push({ surface: "woodDark", geometry: rod([x, rail - 0.1, s * (deep / 2 - 0.01)], [x, rail - 0.1, s * (deep / 2 + 0.006)], 0.009, 0.007, 6) });
    }
    out.push({ surface: "woodDark", geometry: put(hewn(px * 2 - 0.07, 0.02, deep - 0.08, 0.003, 0), [0, rail - 0.17, 0]) });
    out.push({ surface: "straw", geometry: across(sheet(36, 18, (u, v) => {
      const [x, z] = [(u - 0.5) * (px * 2 - 0.034), (0.5 - v) * (deep - 0.078)];
      return [x, strawAt(x, z), z];
    }, { thick: 0.12, flip: true })) });
    // Straws that stick out over the rails and the head of the bed.
    for (let i = 0; i < 40; i++) {
      const r = (k: number) => hash3(i, k, 7);
      const front = i % 3 !== 0;
      const x = -0.8 + r(1) * (front ? 0.27 : 1.5);
      const z = (front ? 1 : -1) * (0.3 + 0.1 * r(2));
      const y = strawAt(x, z);
      const a = (r(3) - 0.5) * 2.4;
      const l = 0.1 + 0.1 * r(4);
      out.push({ surface: "hay", geometry: rod([x, y - 0.004, z], [x + Math.sin(a) * l, y + 0.012 + 0.05 * r(5), z + (front ? 1 : -1) * Math.cos(a) * l * 0.7], 0.0022, 0.0016, 4) });
    }
    out.push({ surface: "linenCoarse", part: "pillow", geometry: put(pillow(), [-0.66, 0.535, 0], [0, 0, 0.12]) });
    out.push({ surface: "woolCoarse", part: "spread", geometry: spread(0, true) }, { surface: "woolCoarse", part: "spread", geometry: spread(0.012, false) });
    out.push({ surface: "woolCoarse", part: "thrown", geometry: thrown(0, true) }, { surface: "woolCoarse", part: "thrown", geometry: thrown(0.012, false) });
    return out;
  },
  states: {
    made: { label: "Made", seconds: 0.5, parts: { thrown: { hidden: true } } },
    rumpled: { label: "Slept in", seconds: 0.5, parts: { spread: { hidden: true }, pillow: { at: [0.05, 0.005, 0.07], turn: [0.1, 0.42, -0.06], about: [-0.66, 0.5, 0] } } },
  },
  body: [
    { at: [0, 0.25, 0], size: [1.8, 0.5, 0.88] },
    { at: [-0.865, 0.48, 0], size: [0.08, 0.96, 0.86] },
    { at: [0.865, 0.36, 0], size: [0.08, 0.72, 0.86] },
  ],
  references: [
    { title: "Voodi Saaremäe majas, Košelki k, Petserimaa, ERM Fk 1194:155", maker: "Uudu Rips", year: "1953", collection: ERM, url: `${MUIS}717482`, licence: "CC BY 4.0", took: "Head and foot of boards on edge between posts, the head higher, and a woollen cover that hangs over the side" },
    seto1953("The bed at the back: squared posts, a straight top, and one plank for its side"),
  ],
  changed: "The scalloped boards and the cover's stripes are left out.",
  guessed: "Loose straw for a mattress, a pillow of sacking, and the measures.",
};

/** A pillow stuffed with straw: a cushion with four corners. */
function pillow(): BufferGeometry {
  const half = (up: 1 | -1) => sheet(14, 18, (u, v) => {
    const [a, b] = [(u - 0.5) * 2, (v - 0.5) * 2];
    const full = Math.pow((1 - a ** 4) * (1 - b ** 4), 0.55);
    const pinch = 1 - 0.07 * (1 - Math.abs(a * b));
    return [a * 0.17 * pinch, up * (0.062 * full + 0.012 * full * (smooth(a * 3 + 5, b * 3, up) - 0.5)), b * 0.3 * pinch];
  }, { flip: up === -1 });
  const [top, under] = [half(1), half(-1)];
  return mergedPair(top, under);
}

/** Two pieces as one. */
function mergedPair(a: BufferGeometry, b: BufferGeometry): BufferGeometry {
  for (const name of ["position", "normal", "grain"]) {
    const [x, y] = [a.getAttribute(name) as BufferAttribute, b.getAttribute(name) as BufferAttribute];
    const all = new Float32Array(x.array.length + y.array.length);
    all.set(x.array);
    all.set(y.array, x.array.length);
    a.setAttribute(name, new BufferAttribute(all, x.itemSize));
  }
  return a;
}

// The tall box: four corner posts with boards let in between them, as a grain bin is made, a lid on
// strap hinges, a finger hole in front, and a hatch that slides along the right side.
const BOX = { w: 0.9, d: 0.7, h: 1.3, post: 0.062, wall: 0.026, hole: 0.85 };
const HATCH = { y: 0.62, z: 0.15, wide: 0.26, high: 0.175, slide: -0.28 };
/** One wall's boards, `long` between its posts, their edges at the heights `edges`. `hole` goes in the board it falls in, at a height and a way along. */
function wall(long: number, edges: readonly number[], seed: number, hole?: { y: number; x: number; shape: readonly V2[] }): BufferGeometry[] {
  return edges.slice(1).map((top, i) => {
    const under = edges[i]!;
    const middle = (top + under) / 2;
    const here = hole && hole.y > under && hole.y < top;
    // Cut shapes are turned on their edge, so their first axis points down.
    return put(plank(long, top - under, BOX.wall, seed + i, here ? [hole.shape.map(([a, b]) => [-(a + hole.y - middle), b + hole.x] as V2)] : []), [0, middle, 0]);
  });
}

const tallBox: MadeThing = {
  id: "tall-box",
  name: "Tall box with a lid",
  category: "prop",
  settings: ["house", "castle"],
  draw: () => {
    const { w, d, h, post } = BOX;
    const out: Drawn[] = [];
    const [px, pz] = [(w - post) / 2, (d - post) / 2];
    for (const x of [-px, px]) for (const z of [-pz, pz]) out.push({ surface: "woodDark", geometry: put(hewn(post, h, post, 0.007, 0.0015), [x, h / 2, z]) });
    const [inX, inZ] = [w - 2 * post + 0.02, d - 2 * post + 0.02];
    for (const g of wall(inX, [0.07, 0.34, 0.69, 1.01, h - 0.004], 40, { y: BOX.hole, x: 0, shape: circle(0.026, 18) })) out.push({ surface: "wood", part: "front", geometry: put(g, [0, 0, pz]) });
    // The finger hole is wider than a finger needs, and its rim worn pale, so that it is seen across a room.
    out.push({ surface: "woodPale", part: "front", geometry: put(onEdge(cut(circle(0.052, 22), 0.008, [circle(0.026, 18)], 0.002)), [0, BOX.hole, pz + BOX.wall / 2 + 0.001]) });
    for (const g of wall(inX, [0.07, 0.31, 0.66, 0.96, h - 0.004], 46)) out.push({ surface: "wood", geometry: put(g, [0, 0, -pz]) });
    for (const g of wall(inZ, [0.07, 0.36, 0.63, 0.98, h - 0.004], 52)) out.push({ surface: "wood", geometry: put(g, [-px, 0, 0], [0, Math.PI / 2, 0]) });
    // Turned a quarter, a wall's length runs from the front to the back.
    const { y, z, wide, high } = HATCH;
    const opening: V2[] = [[-high / 2, -wide / 2], [high / 2, -wide / 2], [high / 2, wide / 2], [-high / 2, wide / 2]];
    for (const g of wall(inZ, [0.07, 0.27, 0.47, 0.77, 1.04, h - 0.004], 58, { y, x: -z, shape: opening })) out.push({ surface: "wood", geometry: put(g, [px, 0, 0], [0, Math.PI / 2, 0]) });
    // The floor.
    for (const [i, fz] of [-0.19, 0.02, 0.215].entries()) out.push({ surface: "wood", geometry: put(board(w - 0.07, [0.2, 0.215, 0.17][i]!, 0.024, 64 + i, 0.001), [0, 0.085, fz]) });
    // The hatch: a board in two grooved rails, with a peg to push it by.
    const face = px + BOX.wall / 2;
    const run = d - 2 * post - 0.002;
    for (const s of [1, -1]) {
      out.push({ surface: "woodDark", geometry: put(hewn(0.024, 0.028, run, 0.003, 0.001), [face + 0.012, y + s * (high / 2 + 0.036), 0]) });
      out.push({ surface: "woodDark", geometry: put(hewn(0.013, 0.046, run, 0.003, 0.001), [face + 0.0305, y + s * (high / 2 + 0.027), 0]) });
    }
    out.push({ surface: "woodScrubbed", part: "hatch", geometry: put(hewn(0.016, high + 0.036, wide + 0.036, 0.003, 0.001), [face + 0.0115, y, z - 0.004]) });
    out.push({ surface: "woodDark", part: "hatch", geometry: rod([face + 0.012, y, z + 0.07], [face + 0.052, y, z + 0.07], 0.012, 0.015, 8) });
    // The lid: three boards on two battens, and its strap hinges.
    const lidY = h + 0.017;
    const lid = [0.25, 0.225, 0.26];
    let lz = -d / 2 + 0.004;
    lid.forEach((deep, i) => {
      out.push({ surface: "wood", part: "lid", geometry: put(board(w + 0.06, deep - 0.002, 0.03, 70 + i, 0.0015), [0, lidY, lz + deep / 2]) });
      lz += deep;
    });
    for (const x of [-0.27, 0.27]) {
      out.push({ surface: "woodDark", part: "lid", geometry: put(hewn(0.07, 0.026, d - 0.17, 0.005, 0.001), [x, h - 0.0115, 0]) });
      out.push({ surface: "ironWorn", part: "lid", geometry: put(hewn(0.036, 0.005, 0.3, 0.0015, 0), [x, lidY + 0.0172, -d / 2 + 0.147]) });
      for (const nz of [-0.25, -0.13]) out.push({ surface: "ironWorn", part: "lid", geometry: put(turned([[0, 0], [0.009, 0], [0.007, 0.004], [0, 0.0055]], 8), [x, lidY + 0.0192, nz]) });
      out.push({ surface: "ironWorn", geometry: put(hewn(0.036, 0.22, 0.005, 0.0015, 0), [x, h - 0.09, -d / 2 + 0.0155]) });
      out.push({ surface: "ironWorn", geometry: rod([x - 0.024, h + 0.024, -d / 2 + 0.003], [x + 0.024, h + 0.024, -d / 2 + 0.003], 0.0115, 0.0115, 10) });
    }
    return out;
  },
  states: {
    shut: { label: "Shut" },
    open: { label: "Lid up", seconds: 0.9, parts: { lid: { turn: [-1.82, 0, 0], about: [0, BOX.h + 0.024, -BOX.d / 2 + 0.003] } } },
    hatch: { label: "Hatch open", seconds: 0.6, parts: { hatch: { at: [0, 0, HATCH.slide] } } },
  },
  body: [
    { at: [0, 0.05, 0], size: [0.9, 0.1, 0.7] },
    { at: [0, 0.66, 0.318], size: [0.9, 1.32, 0.064] },
    { at: [0, 0.66, -0.318], size: [0.9, 1.32, 0.064] },
    { at: [-0.418, 0.66, 0], size: [0.064, 1.32, 0.7] },
    { at: [0.425, 0.66, 0], size: [0.08, 1.32, 0.7] },
    { at: [0, 1.32, 0], size: [0.96, 0.035, 0.75], in: ["shut", "hatch"] },
  ],
  references: [
    { title: "Kaniku talu aida viljasalv ja seinte ristumisskeem, ERM EJ 234:113", maker: "Gennadi Leontjev", year: "1961", collection: ERM, url: `${MUIS}684452`, licence: "CC BY-NC 4.0", took: "Squared posts with boards let in between them, on their edges" },
    { title: "Nurga talu salved aidas, ERM EJ 219:19", maker: "Hillar Jaanus, Mati Ruljand", year: "1960", collection: ERM, url: `${MUIS}678419`, licence: "CC BY-NC 4.0", took: "A bin's front of four or five wide boards, one on another" },
    { title: "Rusi talu, tangukast aidas, ERM EJ 188:127", maker: "Eve Oruvee", year: "1959", collection: ERM, url: `${MUIS}657813`, licence: "CC BY-NC 4.0", took: "The hinged lid and its two iron straps" },
  ],
  changed: "A grain bin is built into a granary. This is one made to stand by itself, taller, with a lid.",
  guessed: "The tall box itself, its finger hole and its sliding hatch: none was found.",
};

export default [plainBench, shortBench, stool, table, bed, tallBox];
