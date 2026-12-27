// A thin board let into a log wall, which a hole is bored through until it gives way, and the auger
// that stands in it. The two share an origin: the floor at the foot of the wall's inner face, under
// the middle of the board, with the room towards +z. The board fills the hatch of the tall log
// smithy (../../walkIn/smithyLogTall.ts).

import { Euler, Quaternion, Vector3 } from "three";
import type { MadeState, MadeThing, PartPose } from "../contract";
import { ball, box, circle, cut, grained, hewn, put, ring, rod, sheet, type Drawn, type V2, type V3 } from "../kit";
import { mulberry32 } from "../../random";
import { augerOf } from "./tools";

/** The hatch it fills: half its width, and its sill and head over the floor. */
const HATCH = { half: 0.65, bottom: 0.16, top: 0.985 } as const;
/** The board: its middle, half its size, and how thick it is. */
const BOARD = { y: 0.5, half: 0.3, thick: 0.034, z: -0.011 } as const;
const FACE = BOARD.z + BOARD.thick / 2;
/** The hole: its middle over the floor, and its radius. */
const HOLE = { y: 0.35, r: 0.08 } as const;
/** The wall's logs across the hatch, as the smithy lays them: their middles over the floor, and their radius. */
const COURSES = [0.375, 0.625, 0.875] as const;
const LOG = { r: 0.14, z: -0.14 } as const;
/** How far out from the middle the logs break off when the wall is burst. */
const TORN = 0.47;

// How the auger stands: its tip in the hole, and its handle where a child of six pushes with straight arms.
const AUGER = { handle: 0.42, long: 0.62, high: 0.68, sunk: 0.03 } as const;
const LEAN = Math.asin((AUGER.high - HOLE.y) / (AUGER.long - AUGER.sunk));
/** The way out of the hole along the auger. */
const OUT: V3 = [0, Math.sin(LEAN), Math.cos(LEAN)];
const alongIt = (d: number): V3 => [0, HOLE.y + OUT[1] * d, FACE + OUT[2] * d];

/** Where the board parts, from its foot up, on either side of the hole. */
const SEAM: readonly V2[] = [[0.02, -0.3], [0.006, -0.262], [0, -0.15 - HOLE.r]];
const SEAM_UP: readonly V2[] = [[0, -0.15 + HOLE.r], [0.013, -0.02], [-0.011, 0.06], [0.019, 0.13], [0.002, 0.19], [0.016, 0.25], [0.004, 0.3]];
const oneBoard = (outline: readonly V2[]) => put(grained(cut(outline, BOARD.thick).deleteAttribute("grain"), 41), [0, BOARD.y, BOARD.z]);

/** One half of the bored board, to the right or the left of the seam, round its half of the hole. */
function half(side: 1 | -1): Drawn {
  const round = Array.from({ length: 13 }, (_, i): V2 => {
    const a = -Math.PI / 2 + side * ((i + 0) / 12) * Math.PI;
    return [Math.cos(a) * HOLE.r, HOLE.y - BOARD.y + Math.sin(a) * HOLE.r];
  });
  const h = BOARD.half;
  const line = [...SEAM.slice(0, -1), ...round, ...SEAM_UP.slice(1)];
  const outline: V2[] = [...line, [side * h, h], [side * h, -h]];
  return { surface: "woodPale", part: side === 1 ? "right" : "left", geometry: oneBoard(side === 1 ? outline.reverse() : outline) };
}

/** A log of the wall, from one place across it to another. */
const log = (y: number, from: number, to: number): Drawn["geometry"] => rod([from, y, LOG.z], [to, y, LOG.z], LOG.r, LOG.r, 14, 0.004);

/** The wall round the board: what stays when it bursts, and what goes. */
function wall(random: () => number): Drawn[] {
  const { half: h, bottom } = HATCH;
  const out: Drawn[] = [{ surface: "woodDark", geometry: put(hewn(2 * h - 0.02, 0.1, 0.25, 0.01, 0.003), [0, bottom + 0.045, -0.145]) }];
  COURSES.forEach((y, i) => {
    const whole = i === 2;
    for (const s of [-1, 1] as const) {
      out.push({ surface: "logOld", geometry: log(y, s * (h - 0.005), s * TORN) });
      // Where the log broke off: pale splinters, inside the rest of it until then.
      out.push({ surface: "woodPale", geometry: put(ball(LOG.r - 0.012, [0.12, 1, 1], 0.2, 2), [s * TORN, y, LOG.z]) });
      for (let k = 0; k < 7; k++) {
        const a = random() * Math.PI * 2;
        const r = random() * (LOG.r - 0.03);
        const at: V3 = [s * (TORN + 0.02), y + Math.sin(a) * r, LOG.z + Math.cos(a) * r];
        out.push({ surface: "woodPale", geometry: rod(at, [at[0] - s * (0.05 + 0.09 * random()), at[1] + 0.02 * (random() - 0.5), at[2] + 0.02 * (random() - 0.5)], 0.016, 0.002, 4) });
      }
      if (!whole) out.push({ surface: "logOld", part: "round", geometry: log(y, s * TORN, s * (BOARD.half - 0.004)) });
    }
    if (whole) out.push({ surface: "logOld", part: "round", geometry: log(y, -TORN, TORN) });
  });
  // Behind the board's two edges, so that nothing shows between it and the logs.
  for (const s of [-1, 1]) out.push({ surface: "woodDark", part: "round", geometry: put(box(0.09, 0.7, 0.16), [s * BOARD.half, bottom + 0.36, -0.12]) });
  return out;
}

/** Shavings under the hole: curls of pale wood, and crumbs. */
function shavings(random: () => number, count: number, spread: number): Drawn["geometry"][] {
  const out: Drawn["geometry"][] = [];
  for (let i = 0; i < count; i++) {
    const [d, a] = [Math.sqrt(random()) * spread, (random() - 0.5) * Math.PI];
    const at: V3 = [Math.sin(a) * d * 1.3, 0.008 + 0.05 * Math.max(0, 1 - d / spread) * random(), 0.09 + Math.cos(a) * d];
    const [r, turns, long] = [0.011 + 0.012 * random(), 1.2 + 1.6 * random(), 0.02 + 0.03 * random()];
    const curl = sheet(10, 1, (u, v): V3 => [Math.cos(u * turns * 6.28) * r * (0.6 + 0.4 * u), Math.sin(u * turns * 6.28) * r * (0.6 + 0.4 * u) + r, (v - 0.5) * 0.013 + u * long], { thick: 0.0012, way: [0, 0.3, 0.95] });
    out.push(put(curl, at, [random() * 0.5, random() * 6.28, random() * 0.4]));
  }
  for (let i = 0; i < count; i++) {
    const [d, a] = [Math.sqrt(random()) * spread * 1.2, (random() - 0.5) * Math.PI];
    out.push(put(box(0.012 + 0.012 * random(), 0.003, 0.006), [Math.sin(a) * d * 1.3, 0.003, 0.08 + Math.cos(a) * d], [0, random() * 6, 0]));
  }
  return out;
}

/** The light through the hole: a pale round of it, its shaft through the room's dust, and where it falls on the floor. */
function light(): Drawn[] {
  const z = BOARD.z - BOARD.thick / 2 - 0.004;
  const fall = 0.72;
  const shaft = (k: number, far: number) => sheet(18, 5, (u, v): V3 => {
    const a = u * Math.PI * 2;
    const r = HOLE.r * k * (1 + 0.5 * v * far);
    const y = HOLE.y * (1 - v * far) + Math.sin(a) * r * (1 - 0.8 * v * far) + 0.012;
    return [Math.cos(a) * r, Math.max(0.012, y), z + 0.02 + v * far * fall];
  });
  return [
    { surface: "daylight", part: "light", geometry: put(cut(circle(HOLE.r + 0.012, 24), 0.004), [0, HOLE.y, z]) },
    ...[0.96, 0.8, 0.6].map((k): Drawn => ({ surface: "daylightFall", part: "light", geometry: shaft(k, 1) })),
    ...[1.75, 1.45, 1.1, 0.7].map((k, i): Drawn => ({ surface: "daylightFall", part: "light", geometry: put(cut(circle(HOLE.r * k, 24, HOLE.r * k * 1.7), 0.0015), [0, 0.011 + 0.002 * i, z + 0.02 + fall], [-Math.PI / 2, 0, 0]) })),
  ];
}

/** Cracks run from the hole through the board, thin and dark. */
function cracks(random: () => number): Drawn[] {
  const run = (from: V2, way: number, long: number, wide: number): Drawn => {
    const left: V2[] = [];
    const right: V2[] = [];
    let [x, y] = from;
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const w = (wide * (1 - i / n)) / 2 + 0.0004;
      left.push([x - w * Math.sin(way), y + w * Math.cos(way)]);
      right.push([x + w * Math.sin(way), y - w * Math.cos(way)]);
      const a = way + (random() - 0.5) * 0.8;
      x += (Math.cos(a) * long) / n;
      y += (Math.sin(a) * long) / n;
    }
    return { surface: "dark", part: "cracks", geometry: put(cut([...right, ...left.reverse()], 0.002), [0, HOLE.y, FACE + 0.0012]) };
  };
  const from = (a: number): V2 => [Math.cos(a) * HOLE.r * 0.98, Math.sin(a) * HOLE.r * 0.98];
  return [run(from(1.45), 1.5, 0.35, 0.016), run(from(-1.62), -1.6, 0.066, 0.014), run(from(0.6), 1.1, 0.3, 0.011), run(from(2.6), 2.0, 0.34, 0.012), run(from(3.3), 3.5, 0.2, 0.009), run(from(-0.4), -0.5, 0.2, 0.009), run([-0.07, 0.2], 2.3, 0.16, 0.006)];
}

function boredBoard(): Drawn[] {
  const random = mulberry32(5219);
  const h = BOARD.half;
  const pegs = ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([x, y]): Drawn => ({ surface: "ironWorn", part: "nails", geometry: put(ball(0.011, [1, 1, 0.5], 0.1, 1), [x * (h - 0.035), BOARD.y + y * (h - 0.04), FACE + 0.001]) }));
  // A dark round with a torn pale edge, which grows as the bit goes in.
  const mark: Drawn[] = [
    { surface: "dark", part: "mark", geometry: put(cut(circle(HOLE.r * 0.9, 20), 0.002), [0, HOLE.y, FACE + 0.001]) },
    { surface: "woodPale", part: "mark", geometry: put(ring(HOLE.r * 0.92, 0.006, 6, 20), [0, HOLE.y, FACE + 0.001], [Math.PI / 2, 0, 0]) },
  ];
  return [
    ...wall(random),
    { surface: "woodPale", part: "whole", geometry: oneBoard([[-h, -h], [h, -h], [h, h], [-h, h]]) },
    half(1),
    half(-1),
    ...pegs,
    ...mark,
    // The bit's end, in line with the auger that stands in it (`auger-standing`), and inside its shank.
    { surface: "ironWorn", part: "bit", geometry: rod(alongIt(-0.01), alongIt(0.1), 0.006, 0.006, 8) },
    ...shavings(random, 46, 0.2).map((geometry): Drawn => ({ surface: "woodPale", part: "shavings", geometry })),
    ...light(),
    // What is behind the hole when something fills it: the dark, and an eye in it.
    { surface: "dark", part: "behind", geometry: put(cut(circle(HOLE.r + 0.014, 20), 0.004), [0, HOLE.y, BOARD.z - BOARD.thick / 2 - 0.006]) },
    { surface: "eyePale", part: "eye", geometry: put(ball(HOLE.r * 0.86, [1, 1, 0.5], 0, 3), [0, HOLE.y - 0.004, BOARD.z - 0.02]) },
    ...cracks(random),
  ];
}

const GONE: PartPose = { hidden: true };
const heap = (k: number): PartPose => ({ scale: [0.55 + 0.45 * k, k, 0.55 + 0.45 * k], about: [0, 0, 0.09] });
const holed = (k: number): PartPose => ({ scale: [k, k, 1], about: [0, HOLE.y, FACE] });
/** The states before the hole is through show the board in one piece, and those after it the two halves it comes apart in. */
const blind = (label: string, parts: Record<string, PartPose> = {}): MadeState => ({ label, parts: { left: GONE, right: GONE, mark: GONE, bit: GONE, shavings: GONE, light: GONE, behind: GONE, eye: GONE, cracks: GONE, ...parts } });
const open = (label: string, seconds: number, parts: Record<string, PartPose> = {}): MadeState => ({ label, seconds, parts: { whole: GONE, mark: GONE, bit: GONE, behind: GONE, eye: GONE, cracks: GONE, ...parts } });
/** A half of the board swung from its foot at the outer corner. */
const apart = (side: 1 | -1, by: number, lean: number): PartPose => ({ at: [side * by, 0, 0.004], turn: [lean, 0, -side * by * 1.4], about: [side * BOARD.half, BOARD.y - BOARD.half, BOARD.z] });

const board: MadeThing = {
  id: "bored-board",
  name: "Board in a log wall, bored through",
  category: "prop",
  settings: ["house"],
  draw: boredBoard,
  states: {
    whole: blind("Whole"),
    begun: blind("Begun", { mark: holed(0.32), bit: {}, shavings: heap(0.35) }),
    halfway: blind("Halfway", { mark: holed(0.7), bit: {}, shavings: heap(0.7) }),
    through: open("Bored through", 0.25),
    dark: open("Something behind the hole", 0.2, { light: GONE, behind: {} }),
    eyed: open("An eye at the hole", 0.35, { light: GONE, behind: {}, eye: {} }),
    cracked: open("Cracked", 0.12, { light: GONE, cracks: {}, left: apart(-1, 0.006, 0.02), right: apart(1, 0.006, 0.03) }),
    split: open("Split in two", 0.15, { light: GONE, cracks: GONE, left: apart(-1, 0.045, 0.1), right: apart(1, 0.05, 0.16) }),
    burst: open("Burst", 0.28, {
      light: GONE,
      nails: GONE,
      // The halves are thrown into the room, one on its face, and the logs' ends out behind the wall.
      left: { at: [-0.3, 0.021 - BOARD.y, 0.42], turn: [-Math.PI / 2, 0, 0.5], about: [-0.15, BOARD.y, BOARD.z] },
      right: { at: [0.42, 0.021 - BOARD.y, 0.36], turn: [Math.PI / 2, 0, 0.35], about: [0.15, BOARD.y, BOARD.z] },
      round: { at: [0, -0.5, -0.8], hidden: true },
    }),
  },
  body: [{ at: [0, (HATCH.bottom + HATCH.top) / 2, LOG.z], size: [2 * HATCH.half, HATCH.top - HATCH.bottom, 2 * LOG.r], in: ["whole", "begun", "halfway", "through", "dark", "eyed", "cracked", "split"] }],
  references: [],
  changed: "Nothing.",
  guessed: "All of it: a design of our own, for a hole bored in a wall. The logs round the board are the log smithy's.",
};

const standAt = alongIt(AUGER.long - AUGER.sunk);
/** The auger turned about its own shank and pushed in further, in radians and metres. */
function bored(turn: number, into: number): PartPose {
  const q = new Quaternion().setFromAxisAngle(new Vector3(...OUT), turn);
  const e = new Euler().setFromQuaternion(q);
  return { at: [-OUT[0] * into, -OUT[1] * into, -OUT[2] * into], turn: [e.x, e.y, e.z], about: alongIt(0) };
}

const augerStanding: MadeThing = {
  id: "auger-standing",
  name: "Auger standing in a board",
  category: "prop",
  settings: ["house"],
  draw: () => [
    ...augerOf(AUGER.handle, AUGER.long, (g, turn) => put(put(g, [0, 0, 0], turn), standAt, [Math.PI - LEAN, 0, 0])).map((d) => ({ ...d, part: "auger" })),
    ...shavings(mulberry32(77), 5, 0.12).map((geometry): Drawn => ({ surface: "woodPale", geometry })),
  ],
  states: {
    standing: { label: "Standing in the board" },
    // Half a turn and nearly another, so that a change from one to the next turns it on the same way.
    turned: { label: "Turned once", seconds: 1.2, parts: { auger: bored(-3.06, 0.03) } },
    deep: { label: "Turned again", seconds: 1.2, parts: { auger: bored(0.17, 0.07) } },
    // On the floor by the wall, out of the way.
    fallen: { label: "Fallen", seconds: 0.45, parts: { auger: { at: [1.2, 0.041 - standAt[1], 0.62 - standAt[2]], turn: [LEAN - 0.02, 0.25, 0], about: standAt } } },
  },
  body: [{ at: [0, 0.36, 0.3], size: [AUGER.handle, 0.72, 0.56], in: ["standing", "turned", "deep"] }],
  references: [
    {
      title: "oherdi (ERM TM E 460:2)",
      maker: "maker not stated",
      year: "undated",
      collection: "Eesti Rahva Muuseum",
      url: "https://www.muis.ee/museaalview/188158",
      licence: "public domain",
      took: "What the auger above takes from it, since it is drawn by the same code",
    },
  ],
  changed: "It is longer than the auger above, 0.62 m, and its handle wider, so that it stands in a hole 0.35 m up with its handle at a child's chest.",
  guessed: "That it stands by itself.",
};

export default [board, augerStanding];
