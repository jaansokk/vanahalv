// An old dam's wooden gate in its frame, worked by a long beam pivoted on a post, as a well sweep is.
// Its outer end hangs free over the grass, worn pale by hands. It takes so little to dip it that even
// a child who hangs from it opens the gate. It stands in the outlet of the round pond (./sixpond.ts),
// or anywhere a ditch leaves still water.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { ease, mix, rolls, stem, toned } from "../growing";
import { ball, bent, hewn, merged, put, rod, sheet, type Drawn, type V3 } from "../kit";
import { restStone } from "../stones";
import { tuft } from "./folded";

const PI = Math.PI;
/** Half the opening between the posts, and how deep the ditch is there. */
const OPENING = 0.48;
const BED = -0.28;
/** Where the beam turns, how far its two ends are from the frame, and how high its top runs, level. */
const PIVOT = 4;
const INNER = -0.16;
const OUTER = 6.55;
const TOP = 2.4;
/** The outer end's thickness, which stays as it is for as far as anyone can hang from it. */
const THICK = 0.115;
/** How far it tips either way from level: its end dips 0.12 m, and the gate goes up by twice what the other end does. */
const TIP = 0.12 / (OUTER - PIVOT) / 2;
const RISE = 2 * PIVOT * TIP;
const LIFT = 2 * RISE;

/** The middle of the beam at x: its top runs straight, and it thins towards the gate. */
const beamThick = (x: number) => mix(0.072, THICK, ease(0, 3.6, x) ** 0.8);
const AXIS = TOP - THICK;

/** The level's own dam goes on from here: a low bank of logs and turf on either side of the gate. */
const WING = { from: OPENING + 0.1, to: 1.7, high: 0.3 };

/** The end of a log across x or y, sawn off a little rounded. */
const sawn = (at: V3, r: number, along: "x" | "y"): Drawn => ({ surface: "logEnd", geometry: toned(put(ball(r * 0.98, along === "x" ? [0.12, 1, 1] : [1, 0.16, 1], 0, 3), at), 0.8) });

function beam(): Drawn[] {
  const long = OUTER - INNER;
  const N = 34;
  const line = Array.from({ length: N + 1 }, (_, i): V3 => {
    const x = OUTER - (long * i) / N;
    // It was never quite straight between the gate and the post. Where hands go, it is.
    const off = 0.05 * Math.sin(((x - INNER) / (PIVOT - INNER)) * PI) * (x < PIVOT ? 1 : 0);
    return [x, TOP - beamThick(x) - off * 0.5, off];
  });
  const wood = stem(line, (t, a) => {
    const x = OUTER - long * t;
    const free = ease(PIVOT + 0.3, PIVOT + 0.6, x);
    // Hewn a little flat on four sides, and smooth where it is worn.
    const squared = 1 - 0.045 * Math.cos(4 * a);
    const knots = 0.045 * rolls(Math.cos(a) * 1.4, x * 2.2, Math.sin(a) * 1.4) + 0.02 * rolls(Math.cos(a) * 5, x * 9, Math.sin(a) * 5);
    return beamThick(x) * squared * (1 + knots * (1 - 0.75 * free)) * (x > OUTER - 0.03 ? 0.93 : 1);
  }, { sides: 16, steps: 60, seed: 4, end: "broken" });
  const worn = (x: number) => ease(PIVOT + 0.42, PIVOT + 0.75, x) * ease(OUTER + 0.02, OUTER - 0.16, x);
  const out: Drawn[] = [{ surface: "logOld", geometry: toned(wood, (x, y) => mix(0.72, 1.5, worn(x)) * (y > TOP - THICK ? 1.06 : 0.94)) }];
  out.push(sawn([OUTER, AXIS, 0], THICK, "x"), sawn([INNER, TOP - beamThick(INNER), 0], beamThick(INNER), "x"));
  // An iron band where it is pinned, and the rope that lies over its thin end in a worn groove.
  for (const dx of [-0.13, 0.13]) out.push({ surface: "ironRust", geometry: rod([PIVOT + dx - 0.02, AXIS, 0], [PIVOT + dx + 0.02, AXIS, 0], THICK * 1.035, THICK * 1.035, 18) });
  const r = beamThick(0) + 0.012;
  const mid = TOP - beamThick(0);
  for (const dx of [0, 0.034]) out.push({ surface: "rope", geometry: bent(Array.from({ length: 9 }, (_, i): V3 => [dx - 0.017, mid + Math.sin((i / 8) * PI) * r, Math.cos((i / 8) * PI) * r]), 0.016, 7, 20) });
  return out.map((d) => ({ ...d, part: "beam" }));
}

/** The post the beam turns on: a tree's own fork, with a pin through it. */
function post(): Drawn[] {
  const out: Drawn[] = [];
  const at = (y: number, z = 0, x = 0): V3 => [PIVOT + x, y, z];
  const ridge = (r: number, seed: number) => (t: number, a: number) => r * (1 - 0.14 * t) * (1 + 0.08 * rolls(Math.cos(a) * 1.6 + seed, t * 5, Math.sin(a) * 1.6));
  out.push({ surface: "logOld", geometry: toned(stem([at(-0.3), at(0.5, 0.01, -0.02), at(1.2, -0.01, 0.015), at(1.92)], ridge(0.135, 1), { sides: 14, steps: 18, seed: 8 }), 0.82) });
  for (const s of [1, -1]) out.push({ surface: "logOld", geometry: toned(stem([at(1.62, s * 0.03), at(1.88, s * 0.14), at(2.14, s * 0.2), at(2.54 + 0.05 * s, s * 0.215, 0.02 * s)], ridge(0.078, s + 3), { sides: 11, steps: 12, seed: 9 + s, end: "broken" }), 0.86) }, sawn(at(2.54 + 0.05 * s, s * 0.215, 0.02 * s), 0.066, "y"));
  out.push({ surface: "woodDark", geometry: rod(at(AXIS, -0.33), at(AXIS, 0.33), 0.026, 0.024, 10, 0.002) });
  // Stones wedged round its foot, on the gate's side, so nobody's feet meet them.
  for (const [x, z, size] of [[-0.2, 0.16, 0.24], [-0.22, -0.15, 0.27], [0.12, 0.2, 0.19], [0.1, -0.21, 0.2]] as const) out.push({ surface: "fieldstone", geometry: put(restStone(size * 1.3, size * 0.55, size, x * 40 + z, 3), at(0, z, x), [0, x * 9, 0]) });
  return out;
}

/** The frame: two grooved posts, a sill in the bed, and a beam over them that the rope is tied to. */
function frame(): Drawn[] {
  const out: Drawn[] = [];
  const old = (geometry: BufferGeometry, k = 0.95): void => void out.push({ surface: "plankOld", geometry: toned(geometry, k) });
  for (const s of [1, -1]) {
    // Two cheeks and a back, with the groove between them that the gate slides in.
    for (const z of [0.085, -0.085]) old(put(hewn(0.13, 1.61, 0.085, 0.012, 0.005), [s * (OPENING + 0.045), 0.48, z], [0, 0, s * 0.006]));
    old(put(hewn(0.075, 1.59, 0.2, 0.01, 0.004), [s * (OPENING + 0.118), 0.48, 0], [0, 0, s * 0.006]), 0.8);
  }
  old(put(hewn(1.5, 0.12, 0.15, 0.014, 0.006), [0, 1.27, -0.1], [0, 0, 0.012]), 1.02);
  old(put(hewn(1.2, 0.08, 0.28, 0.012, 0.004), [0, BED - 0.015, 0]), 0.55);
  // The rope's end, wound round the frame's beam and tied.
  const over = Array.from({ length: 26 }, (_, i): V3 => {
    const a = (i / 25) * PI * 5;
    return [-0.05 + (i / 25) * 0.12, 1.27 + Math.sin(a) * 0.076, -0.1 + Math.cos(a) * 0.09];
  });
  out.push({ surface: "rope", geometry: bent(over, 0.015, 6, 70) });
  out.push({ surface: "rope", geometry: bent([[0.06, 1.2, -0.02], [0.075, 1.1, 0], [0.06, 0.98, 0.005]], (t) => 0.014 * (1 - 0.3 * t), 6, 8) });
  return out;
}

const GATE = { high: 0.64, from: BED };
/** The gate: three upright boards on two battens, wet and dark below, with an eye for the rope. */
function gate(): Drawn[] {
  const out: Drawn[] = [];
  const wet = (g: BufferGeometry, k: number) => toned(g, (_x, y) => k * mix(0.34, 1, ease(-0.16, -0.02, y)));
  for (let i = 0; i < 4; i++) {
    const w = (2 * OPENING + 0.04) / 4;
    out.push({ surface: "plankOld", geometry: wet(put(hewn(w - 0.008, GATE.high + 0.03 * Math.sin(i * 5), 0.045, 0.006, 0.003), [-OPENING - 0.02 + w * (i + 0.5), GATE.from + GATE.high / 2, 0]), 0.86 + 0.09 * Math.sin(i * 3)) });
  }
  for (const y of [-0.17, 0.22]) out.push({ surface: "plankOld", geometry: wet(put(hewn(2 * OPENING - 0.06, 0.09, 0.03, 0.006, 0.003), [0, y, 0.036]), 0.75) });
  const top = GATE.from + GATE.high;
  // An iron strap up the middle that ends in a ring.
  out.push({ surface: "ironRust", geometry: put(hewn(0.05, 0.42, 0.012, 0.003, 0.001), [0, top - 0.16, 0.057]) });
  out.push({ surface: "ironRust", geometry: bent(Array.from({ length: 12 }, (_, i): V3 => [Math.cos((i / 12) * PI * 2) * 0.04, top + 0.07 + Math.sin((i / 12) * PI * 2) * 0.045, 0.057]), 0.009, 6, 24, true) });
  out.push({ surface: "rope", geometry: put(ball(0.03, [0.9, 1.2, 0.8], 0.25, 2), [0, top + 0.13, 0.062]) });
  return out.map((d) => ({ ...d, part: "gate" }));
}

const ROPE = { gate: GATE.from + GATE.high + 0.12, frame: 1.33, over: TOP - beamThick(0) - RISE / 2 };
/** The two lengths of rope, from the gate up to the beam's end and down again to the frame. They stretch a little, where a rope would run. */
function ropes(): Drawn[] {
  const r = beamThick(0) + 0.012;
  const strand = (from: V3, to: V3) => merged([-0.017, 0.017].map((dx) => bent([[from[0] + dx * 0.4, from[1], from[2]], [dx, mix(from[1], to[1], 0.5), mix(from[2], to[2], 0.5)], [to[0] + dx, to[1], to[2]]], 0.0145, 6, 16)));
  return [
    { part: "rope-gate", surface: "rope", geometry: strand([0, ROPE.gate, 0.062], [0, ROPE.over, r]) },
    { part: "rope-frame", surface: "rope", geometry: strand([0, ROPE.frame, -0.1], [0, ROPE.over, -r]) },
  ];
}

/** The dam on either side: two logs one over the other with turf grown over them. */
function dam(): Drawn[] {
  const out: Drawn[] = [];
  const random = mulberry32(8);
  const tufts: BufferGeometry[] = [];
  for (const s of [1, -1] as const) {
    const span = WING.to - WING.from;
    for (const [y, r, more] of [[-0.17, 0.125, -0.04], [0.09, 0.125, 0.03]] as const) {
      const line: V3[] = [[s * WING.from, y, 0.02], [s * (WING.from + span * 0.5), y + 0.012 * s, 0.04], [s * (WING.to + more), y - 0.02, 0.01]];
      out.push({ surface: "logOld", geometry: toned(stem(line, (t, a) => r * (1 + 0.07 * rolls(Math.cos(a) * 1.5, t * 4 + y * 9, Math.sin(a) * 1.5 + s)), { sides: 12, steps: 10, seed: 20 + y * 10 + s, end: "broken" }), 0.62 + y * 0.5) }, sawn(line[2]!, r, "x"));
    }
    // Turf over them, falling away behind and out to the end.
    const top = (x: number, z: number) => {
      const out1 = ease(WING.to + 0.45, WING.to - 0.25, Math.abs(x));
      const back = ease(-0.95, -0.12, z) * ease(0.15, 0.01, z);
      return -0.03 + (WING.high + 0.06 + 0.035 * rolls(x * 3, 2, z * 3)) * out1 * back;
    };
    out.push({ surface: "grass", geometry: sheet(26, 14, (u, v) => {
      const x = s * mix(WING.from, WING.to + 0.5, u);
      const z = mix(-1, 0.13, v);
      return [x, top(x, z), z];
    }, { flip: s === -1 }) });
    for (let i = 0; i < 34; i++) {
      const [x, z] = [s * mix(WING.from + 0.06, WING.to + 0.3, random()), mix(-0.85, 0.02, random())];
      tufts.push(put(tuft(0.12 + 0.12 * random(), 7, i + s * 40), [x, top(x, z) - 0.01, z]));
    }
  }
  out.push({ surface: "grass", geometry: merged(tufts) });
  return out;
}

const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, more: Partial<BodyBox> = {}): BodyBox => ({ at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0], ...more });

/** How a strand goes from one length to another: from `foot` and `ROPE.over` to where they are once it has moved. */
function stretched(foot: number, rise: number) {
  const k = (ROPE.over + RISE - foot - rise) / (ROPE.over - foot);
  return { scale: [1, k, 1], at: [0, foot + rise - k * foot, 0] } as const;
}

const sluice: MadeThing = {
  id: "sluice-beam",
  name: "Sluice with a long beam",
  category: "building",
  settings: ["water", "village", "field"],
  draw: () => [...frame(), ...gate(), ...ropes(), ...beam(), ...post(), ...dam()],
  states: {
    shut: { label: "Shut", seconds: 0.9, parts: { beam: { turn: [0, 0, TIP], about: [PIVOT, AXIS, 0] } } },
    lifted: {
      label: "Gate up, beam's end down",
      seconds: 0.9,
      parts: { beam: { turn: [0, 0, -TIP], about: [PIVOT, AXIS, 0] }, gate: { at: [0, LIFT, 0] }, "rope-gate": stretched(ROPE.gate, LIFT), "rope-frame": stretched(ROPE.frame, 0) },
    },
  },
  body: [
    block(-OPENING, OPENING, BED, GATE.from + GATE.high, -0.05, 0.07, { in: ["shut"] }),
    block(-OPENING, OPENING, BED + LIFT, GATE.from + GATE.high + LIFT, -0.05, 0.07, { in: ["lifted"] }),
    ...[1, -1].flatMap((s) => {
      const span = (a: number, b: number): [number, number] => (s === 1 ? [a, b] : [-b, -a]);
      return [block(...span(OPENING, OPENING + 0.16), BED, 1.28, -0.13, 0.13), block(...span(OPENING + 0.16, WING.to), BED, WING.high - 0.04, -0.3, 0.15)];
    }),
    block(-0.75, 0.75, 1.21, 1.33, -0.175, -0.025),
    block(PIVOT - 0.13, PIVOT + 0.13, 0, 2.05, -0.13, 0.13),
  ],
  references: [
    { title: "Kooguga kaev Rudolf Tobiase majamuuseumis, vaade kirdest", maker: "Ulla Kadakas", year: "2023", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:2023-04-21_kooguga_kaev_Rudolf_Tobiase_majamuuseumis,_vaade_kirdest.jpg", licence: "CC BY-SA 4.0", took: "The well sweep: a long pole that thins towards the end that lifts, pinned in the top of one post" },
    { title: "Aegna well.jpg", maker: "Mmh", year: "2006", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Aegna_well.jpg", licence: "CC BY-SA 3.0", took: "The post that is a tree with its own fork" },
  ],
  changed: "Laid nearly level, much lower than a well's sweep, and its heavy end left without a weight, for a child's to be enough.",
  guessed: "That a sluice was ever worked like a well. The gate, its frame and the dam were made without a picture, and so was the rope over the beam's end, which lifts the gate twice as far as the beam rises. The measures.",
};

export default [sluice];
