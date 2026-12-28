// Tools of a farm and of giants: an auger, an axe and a spade too big for a person, a ladder and a
// harrow. Most are wood, with iron only where they bite.

import type { BufferGeometry } from "three";
import type { BodyBox, MadeThing } from "../contract";
import { bent, cut, hewn, put, rod, smooth, type Drawn, type V2, type V3 } from "../kit";
import { loft, settled, squareRing } from "./iron";

const QUARTER = Math.PI / 2;

/** An uneven round ring across y, for `loft`: a peeled pole, a worn handle. */
function round(y: number, rx: number, rz: number, x = 0, z = 0, seed = 0, sides = 12): V3[] {
  return Array.from({ length: sides }, (_, i): V3 => {
    const a = (i / sides) * Math.PI * 2;
    const k = 1 + (smooth(Math.cos(a) * 1.2 + seed, y * 5 + seed, Math.sin(a) * 1.2) - 0.5) * 0.16;
    return [x + Math.cos(a) * rx * k, y, z + Math.sin(a) * rz * k];
  });
}

/** From standing along y to lying along x, its top at +x and what faced +x now facing -z. */
const laid = (g: BufferGeometry): BufferGeometry => put(put(g, [0, 0, 0], [0, 0, -QUARTER]), [0, 0, 0], [QUARTER, 0, 0]);

// The auger.

/** Its handle lies along x, a hand at each end, and its bit points ahead, as somebody would hold it to bore. */
const AUGER = { handle: 0.3, back: -0.165, tip: 0.285, y: 0.021 };

/** An auger's pieces. Each is made along y or x and laid with `lay`, which gets the turn that has the handle lie along x and the shank run from it along +z. */
export function augerOf(handle: number, long: number, lay: (g: BufferGeometry, turn: V3) => BufferGeometry): Drawn[] {
  const ahead = (g: BufferGeometry) => lay(g, [0, -QUARTER, 0]);
  const across = (g: BufferGeometry) => lay(g, [0, 0, -QUARTER]);
  const grip = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    const r = 0.0155 + 0.003 * Math.sin(t * Math.PI) - (i === 0 || i === 10 ? 0.004 : 0);
    return round((t - 0.5) * handle, r, r, 0.002 * Math.sin(t * 5), 0, 3);
  });
  const shank = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const x = 0.012 + t * (long * 0.94 - 0.012);
    const flat = Math.max(0, 1 - t / 0.16);
    const r = 0.0088 - 0.0022 * t;
    return squareRing(x, r + 0.003 * flat, r + 0.009 * flat, 0, 0, 0.42);
  });
  // The twist runs forwards round the shank three times, and its lip bites at the end.
  const twist: V3[] = Array.from({ length: 50 }, (_, i) => {
    const t = i / 49;
    const a = t * Math.PI * 7;
    const r = 0.0118 * Math.min(1, 0.35 + t * 5);
    return [long * (0.52 + 0.4 * t), Math.sin(a) * r, Math.cos(a) * r];
  });
  const band = [-1, 1].map((k) => k * 0.017);
  return [
    { surface: "woodPale", geometry: across(loft(grip, 0.9)) },
    { surface: "ironWorn", geometry: ahead(loft(shank, 0.6)) },
    { surface: "ironWorn", geometry: ahead(bent(twist, (t) => 0.0075 - 0.0012 * t, 7, 96)) },
    // The screw at its tip that draws it into the wood.
    { surface: "ironWorn", geometry: ahead(rod([long * 0.93, 0, 0], [long, 0, 0], 0.0075, 0.0012, 8)) },
    // The shank's end is beaten flat and bent round the handle.
    { surface: "ironWorn", geometry: across(loft([round(band[0]!, 0.0225, 0.0225, 0, 0, 5), round(band[0]! * 0.4, 0.024, 0.024, 0, 0, 5), round(band[1]! * 0.4, 0.024, 0.024, 0, 0, 5), round(band[1]!, 0.0225, 0.0225, 0, 0, 5)], 0.9)) },
  ];
}
const auger = (): Drawn[] => settled(augerOf(AUGER.handle, AUGER.tip - AUGER.back, (g, turn) => put(g, [0, AUGER.y, AUGER.back], turn)));

// The giant's axe.

/** How far its eye is from its middle, along the shaft. */
const EYE = 0.6;

function axe(): Drawn[] {
  // Across the blade from the poll, behind the shaft, to the edge: how far each slice reaches towards
  // the hand and away from it, and half how thick it is. The blade hangs down towards the hand.
  const slices: [number, number, number, number][] = [
    [-0.088, -0.075, 0.072, 0.056],
    [-0.074, -0.09, 0.086, 0.07],
    [0, -0.092, 0.088, 0.077],
    [0.066, -0.088, 0.083, 0.066],
    [0.112, -0.09, 0.078, 0.044],
    [0.18, -0.125, 0.088, 0.031],
    [0.25, -0.178, 0.112, 0.022],
    [0.312, -0.222, 0.138, 0.014],
    [0.358, -0.246, 0.154, 0.002],
  ];
  const ring = ([z, near, far, thick]: [number, number, number, number]): V3[] => {
    const curve = Math.max(0, (z - 0.12) / 0.24) * 0.045;
    // From one end over the top to the other, and back underneath.
    const along = [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1];
    const p = (u: number, side: 1 | -1): V3 => {
      const end = u === 0 || u === 1;
      const x = near + (far - near) * u;
      const dent = (smooth(x * 14 + 4, z * 14, side * 2) - 0.5) * 0.012 * Math.min(1, thick / 0.02);
      return [x, side * (thick * (end ? 0.55 : 1) + dent), z - curve * (2 * u - 1) ** 2 + (smooth(x * 20, 3, z * 9) - 0.5) * 0.01];
    };
    return [...along.map((u) => p(u, 1)), ...[...along].reverse().map((u) => p(u, -1))];
  };
  const rings = slices.map(ring);
  // A young tree, peeled: not straight, thicker towards the hand's end, with the stubs of its branches.
  const bow = (t: number): V2 => [0.012 * Math.sin(t * 5 + 0.4), 0.02 * Math.sin(t * Math.PI)];
  const from = -0.8;
  const long = EYE + 0.13 - from;
  const shaft = Array.from({ length: 24 }, (_, i) => {
    const t = i / 23;
    const [x, z] = bow(t);
    const end = i === 0 ? 0.82 : i === 23 ? 0.9 : 1;
    const r = (0.044 + 0.008 * Math.max(0, 1 - t / 0.12) - 0.004 * Math.sin(t * Math.PI)) * end;
    return round(from + t * long, r * 0.88, r * 1.05, x, z, 7);
  });
  const knot = (t: number, a: number): Drawn => {
    const [x, z] = bow(t);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const y = from + t * long;
    return { surface: "woodDark", part: "axe", geometry: laid(rod([x + c * 0.025, y - 0.008, z + s * 0.028], [x + c * 0.052, y + 0.006, z + s * 0.056], 0.016, 0.009, 7, 0.002)) };
  };
  const drawn: Drawn[] = [
    { surface: "ironWorn", part: "axe", geometry: put(loft(rings.slice(0, 8), 0.5), [EYE, 0, 0]) },
    { surface: "ironBright", part: "axe", geometry: put(loft(rings.slice(7), 0.5), [EYE, 0, 0]) },
    { surface: "woodPale", part: "axe", geometry: laid(loft(shaft, 0.8)) },
    knot(0.22, 0.6),
    knot(0.37, 3.6),
    knot(0.58, 5.2),
    // A wedge driven into the end of the shaft spreads it in the eye.
    { surface: "woodDark", part: "axe", geometry: put(hewn(0.075, 0.014, 0.066, 0.003, 0.002), [EYE + 0.104, 0, 0], [0.1, 0, 0]) },
  ];
  // It lies tipped onto the edge of its blade and the end of its shaft.
  for (const d of drawn) put(d.geometry, [0, 0, -0.06], [0.14, 0, 0.022]);
  return settled(drawn);
}

// The huge spade.

const SPADE = { long: 2.2, blade: 0.6, wide: 0.19 };

function spade(): Drawn[] {
  const { long, blade, wide } = SPADE;
  const top = long / 2;
  const shoulder = top - blade;
  // One side of the blade's outline: straight down from its square shoulder, then round to a blunt point.
  const point = 0.36;
  const side = (t: number, out: number): V2 => {
    const u = Math.max(0, (t - 0.3) / 0.7);
    const x = wide * (1 - u ** 2.5);
    const y = shoulder + 0.17 + (t < 0.3 ? (t / 0.3) * (blade - point - 0.17) : blade - point - 0.17 + point * u);
    // Its way outwards, square to the edge.
    const [nx, ny] = [1, (wide * 2.5 * u ** 1.5) / point];
    const l = Math.hypot(nx, ny);
    return [Math.max(0, x + (nx / l) * out), y + (ny / l) * out * (u > 0.98 ? 1.3 : 1)];
  };
  const edge = Array.from({ length: 15 }, (_, i) => side(i / 14, -0.045));
  const wood: V2[] = [[-wide * 0.95, shoulder], [wide * 0.96, shoulder + 0.006], [wide * 0.95, shoulder + 0.16], ...edge, ...[...edge].reverse().slice(1).map(([x, y]): V2 => [-x, y]), [-wide * 0.96, shoulder + 0.15]];
  // The shoe is one strip of iron bent round the blade, wide at the point and thin at its edge.
  const strip = Array.from({ length: 31 }, (_, i) => {
    const s = i / 15 - 1;
    const t = 1 - Math.abs(s);
    const broad = 0.066 + 0.05 * t ** 3;
    const at = (out: number, z: number): V3 => {
      const [x, y] = side(t, out);
      return [Math.abs(s) < 1e-9 ? 0 : Math.sign(s) * x, y, z];
    };
    return [at(-broad, 0.0255), at(-0.036, 0.0265), at(0.012, 0.003), at(0.012, -0.003), at(-0.036, -0.0265), at(-broad, -0.0255)];
  });
  const shaft = Array.from({ length: 20 }, (_, i) => {
    const t = i / 19;
    const y = -top + 0.02 + t * (shoulder + 0.27 + top - 0.02);
    // It runs out on the blade as a ridge, and it is bowed a little, as it grew.
    const run = Math.max(0, (y - shoulder) / 0.27);
    const r = 0.037 - 0.004 * Math.sin(t * Math.PI);
    return round(y, r * (1 + 0.5 * run), r * (1 - 0.62 * run), 0.008 * Math.sin(t * 6), -0.045 * Math.sin(t * Math.PI * 0.9) * (1 - run), 11);
  });
  const parts: [Drawn["surface"], BufferGeometry][] = [
    ["wood", cut(wood, 0.044, [], 0.006)],
    ["wood", loft(shaft, 0.8)],
    ["ironWorn", loft(strip, 0.6)],
    // The grip across its end, pinned on.
    ["woodDark", put(loft(Array.from({ length: 8 }, (_, i) => round((i / 7 - 0.5) * 0.4, 0.027 * (i % 7 ? 1 : 0.8), 0.029 * (i % 7 ? 1 : 0.8), 0, 0.006 * Math.sin(i), 2)), 0.8), [0, -top + 0.03, 0.002], [0, 0, QUARTER])],
    ...([[-1, 0.2], [1, 0.22], [-1, 0.31], [1, 0.3]] as const).map(([s, y]): [Drawn["surface"], BufferGeometry] => ["ironBright", put(hewn(0.018, 0.018, 0.06, 0.004), [s * (wide - 0.032), shoulder + y, 0])]),
  ];
  return settled(parts.map(([surface, g]): Drawn => ({ surface, part: "spade", geometry: laid(g) })));
}

// The ladder.

const LADDER = { long: 3.2, foot: 0.25, head: 0.205, rungs: 9, first: 0.3, step: 0.33, snaps: 6 };
/** Its lean from upright, at 70 degrees to the ground, its head towards -z. */
const LEAN = (20 * Math.PI) / 180;

function ladder(): Drawn[] {
  const { long, foot, head, rungs, first, step, snaps } = LADDER;
  const poleAt = (side: 1 | -1, y: number): V2 => {
    const t = y / long;
    return [side * (foot + (head - foot) * t) + 0.01 * Math.sin(t * 5 + side), 0.012 * Math.sin(t * 4 + side * 2)];
  };
  const out: Drawn[] = [];
  const add = (surface: Drawn["surface"], part: string, g: BufferGeometry) => out.push({ surface, part, geometry: put(g, [0, 0.013, 0], [-LEAN, 0, 0]) });
  for (const side of [1, -1] as const) {
    add("wood", "ladder", loft(Array.from({ length: 22 }, (_, i) => {
      const y = (i / 21) * (long + side * 0.02);
      const r = 0.039 - 0.008 * (y / long);
      const [x, z] = poleAt(side, y);
      return round(y, r, r * 0.95, x, z, side * 4 + 9);
    }), 0.8));
  }
  for (let i = 0; i < rungs; i++) {
    const y = first + i * step + 0.012 * Math.sin(i * 2.4);
    const [lx, lz] = poleAt(-1, y);
    const [rx, rz] = poleAt(1, y);
    const tilt = 0.008 * Math.sin(i * 1.7);
    // Let right through both poles, its ends showing outside them.
    const [l, r]: [V3, V3] = [[lx - 0.052, y + tilt, lz], [rx + 0.05, y - tilt, rz]];
    if (i !== snaps) {
      add("woodPale", "ladder", rod(l, r, 0.0185, 0.0195, 9, 0.002));
      continue;
    }
    add("woodPale", "rung", rod(l, r, 0.0185, 0.0195, 9, 0.002));
    // Snapped off its middle: each half hangs from its hole by the fibres, its end in splinters.
    for (const [side, at, from, length, drop] of [[-1, l, lx, 0.24, 0.72], [1, r, rx, 0.15, 1.12]] as const) {
      const hole: V3 = [from - side * 0.012, y, at[2]];
      const way: V3 = [-side * Math.cos(drop), -Math.sin(drop), 0.1];
      const along = (d: number, dx = 0, dy = 0, dz = 0): V3 => [hole[0] + way[0] * d + dx, hole[1] + way[1] * d + dy, hole[2] + way[2] * d + dz];
      add("woodPale", "snapped", rod(at, hole, 0.0185, 0.0185, 9, 0.002));
      add("woodPale", "snapped", rod(along(-0.012), along(length), 0.0185, 0.0175, 9, 0.002));
      for (let k = 0; k < 5; k++) {
        const a = k * 1.3 + side;
        const [dx, dz] = [Math.cos(a) * 0.009, Math.sin(a) * 0.009];
        add("woodPale", "snapped", rod(along(length - 0.012, dx, dx * 0.5, dz), along(length + 0.028 + 0.02 * ((k * 3) % 4), dx * 1.5, dx * 0.6, dz * 1.4), 0.0085, 0.0012, 5));
      }
    }
  }
  return out;
}

/** What blocks her as it leans: boxes up the slope of it, so she can pass in front and stand close to its foot. */
const LEANING: BodyBox[] = [0, 1, 2, 3].map((i): BodyBox => ({ at: [0, 0.375 + i * 0.75, -(0.375 + i * 0.75) * Math.tan(LEAN)], size: [0.58, 0.75, 0.34], in: ["whole", "broken"] }));

// The harrow.

const HARROW = { half: 0.61, back: -0.68, bar: 0.128 };

function harrow(): Drawn[] {
  const { half, back, bar } = HARROW;
  const out: Drawn[] = [];
  for (const side of [1, -1] as const) {
    // Each side is one timber: a deep beam, then an elbow where the tree bent, and a horn to hitch to.
    const line: [number, number, number, number, number][] = [
      // How far along, how high, how far in, and half its height and width.
      [0, bar, 0, 0.044, 0.03], [0.03, bar, 0, 0.056, 0.036], [0.4, bar + 0.004, 0.004, 0.06, 0.038], [0.8, bar + 0.002, 0, 0.058, 0.038], [0.92, bar + 0.012, 0, 0.052, 0.036],
      [0.99, bar + 0.044, 0.006, 0.038, 0.032], [1.07, bar + 0.088, 0.016, 0.032, 0.029], [1.18, bar + 0.108, 0.026, 0.03, 0.027], [1.3, bar + 0.112, 0.03, 0.028, 0.026], [1.38, bar + 0.108, 0.032, 0.022, 0.02],
    ];
    const rings = line.map(([along, up, inwards, a, b], i) =>
      squareRing(0, a * (1 + (smooth(i * 1.3, side * 3, 1) - 0.5) * 0.08), b, 0, 0, 0.32).map(([, p, q]): V3 => [q + side * -inwards, along, -(p + up)]),
    );
    // Along y for its grain, then turned to run along z.
    out.push({ surface: "wood", geometry: put(loft(rings, 0.55), [side * half, 0, back], [QUARTER, 0, 0]) });
  }
  [-0.5, -0.13, 0.17].forEach((z, row) => {
    const end = half + 0.062;
    out.push({ surface: "wood", geometry: put(hewn(end * 2 + 0.01 * row, 0.052, 0.07, 0.008, 0.003), [0.004 * row, bar, z], [0, 0.012 * (row - 1), 0]) });
    const teeth = 7;
    for (let i = 0; i < teeth; i++) {
      // The rows are set a third of a step apart, so that no tooth follows in another's furrow.
      const x = -half + 0.105 + ((i + (row - 1) * 0.3) * (2 * half - 0.21)) / (teeth - 1);
      if (Math.abs(x) > half - 0.055) continue;
      const wobble = (k: number) => (smooth(i * 1.9 + k, row * 2.7, k) - 0.5) * 0.12;
      const head = 0.082 + 0.03 * smooth(i * 3.1, row, 4);
      const tooth = [[head, 0.023], [head - 0.012, 0.026], [0.03, 0.021], [-0.06, 0.016], [-0.115, 0.011], [-0.162, 0.003]].map(([y, r]) => squareRing(0, r!, r! * 0.85, 0, 0, 0.25).map(([, p, q]): V3 => [p, y!, q]));
      out.push({ surface: "woodDark", geometry: put(loft(tooth, 0.6), [x, bar, z], [wobble(1), 0, wobble(2)]) });
    }
  });
  return out;
}

const spadeAt = { long: SPADE.long, wide: 0.42 };

const things: MadeThing[] = [
  {
    id: "auger",
    name: "Auger",
    category: "prop",
    settings: ["house", "yard", "forest"],
    carry: true,
    hands: { l: [0.1, 0.025, -0.165], r: [-0.1, 0.025, -0.165] },
    draw: auger,
    body: [{ at: [0, 0.025, 0.06], size: [AUGER.handle, 0.05, 0.45] }],
    references: [
      {
        title: "oherdi (ERM TM E 460:2)",
        maker: "maker not stated",
        year: "undated",
        collection: "Eesti Rahva Muuseum",
        url: "https://www.muis.ee/museaalview/188158",
        licence: "public domain",
        took: "The round cross-handle, the iron bent round it, the plain shank, the open twist over the last third and the screw at its tip",
      },
    ],
    changed: "Three quarters of its length, with a thicker shank and twist so that they show. The handle has no turned lines.",
    guessed: "Nothing more.",
  },
  {
    id: "giant-axe",
    name: "Giant's axe",
    category: "prop",
    settings: ["house", "yard", "forest", "underworld"],
    draw: axe,
    states: {
      lying: { label: "Lying" },
      standing: { label: "Standing on its head", seconds: 0.9, parts: { axe: { turn: [-QUARTER, QUARTER - 0.045, 0], at: [-0.09, 0.743, 0.09] } } },
    },
    body: [
      { at: [-0.2, 0.06, -0.04], size: [1.2, 0.12, 0.14], in: ["lying"] },
      { at: [0.58, 0.075, 0.08], size: [0.44, 0.15, 0.46], in: ["lying"] },
      { at: [0, 0.2, 0], size: [0.46, 0.4, 0.18], in: ["standing"] },
      { at: [-0.18, 0.77, 0], size: [0.18, 1.54, 0.14], in: ["standing"] },
    ],
    references: [
      {
        title: "Tahumiskirves (STM SSM 252 E)",
        maker: "Toomas Tuul (photograph)",
        year: "2019 (photograph)",
        collection: "Setomaa Muuseumid, Saatse Muuseum",
        url: "https://www.muis.ee/museaalview/2892445",
        licence: "public domain",
        took: "The blade that widens to a long edge, the narrow neck, and the thick square socket",
      },
      {
        title: "tahumiskirves (ERM 14652)",
        maker: "maker not stated",
        year: "undated",
        collection: "Eesti Rahva Muuseum",
        url: "https://www.muis.ee/museaalview/519957",
        licence: "public domain",
        took: "The blade hanging down towards the hand, the curved edge, the pitted iron, and the shaft that comes out past the head",
      },
    ],
    changed: "Heavier than the axes: a thicker head for its size, no spike below the socket, and a shaft of a peeled young tree instead of a shaped handle.",
    guessed: "A giant's axe: its size, its shaft with branch stubs, and its wedge.",
  },
  {
    id: "huge-spade",
    name: "Huge spade",
    category: "prop",
    settings: ["yard", "field", "forest", "underworld"],
    draw: spade,
    states: {
      lying: { label: "Lying" },
      standing: { label: "Standing in the ground", seconds: 0.9, parts: { spade: { turn: [-0.09, QUARTER, -QUARTER], at: [0, 0.9, 0] } } },
    },
    body: [
      { at: [0, 0.05, 0], size: [spadeAt.long, 0.1, spadeAt.wide], in: ["lying"] },
      { at: [0, 0.95, -0.05], size: [0.42, 1.9, 0.26], in: ["standing"] },
    ],
    references: [
      {
        title: "puulabidas (ERM A 569:45)",
        maker: "maker not stated",
        year: "undated",
        collection: "Eesti Rahva Muuseum",
        url: "https://www.muis.ee/museaalview/470863",
        licence: "public domain",
        took: "A blade and shaft in one piece of wood, the square shoulders and blunt point, the iron shoe bent round the edge, and the slight bow of the shaft",
      },
    ],
    changed: "Far larger, with a thicker shaft and blade, and darker wood.",
    guessed: "The size, the nails in the shoe, and the grip across the end: the spade's shaft ends in a peg that looks made for one.",
  },
  {
    id: "ladder",
    name: "Ladder",
    category: "prop",
    settings: ["house", "yard", "forest", "castle"],
    draw: ladder,
    states: {
      whole: { label: "Leaning, whole", parts: { snapped: { hidden: true } } },
      broken: { label: "Leaning, a rung broken", seconds: 0.2, parts: { rung: { hidden: true } } },
      lying: {
        label: "Lying",
        seconds: 0.9,
        parts: {
          snapped: { hidden: true },
          ladder: { turn: [LEAN - QUARTER, 0, 0], at: [0, 0.04, LADDER.long / 2] },
          rung: { turn: [LEAN - QUARTER, 0, 0], at: [0, 0.04, LADDER.long / 2] },
        },
      },
    },
    // It leans with its foot at z 0 and its head 1.1 m back, 3 m up, against whatever stands there.
    // One stands in front of it, at z 0.3 or more, facing -z, to climb it or hold its foot.
    body: [...LEANING, { at: [0, 0.045, 0], size: [0.6, 0.09, LADDER.long], in: ["lying"] }],
    references: [
      {
        title: "Redel (AT _ 218 E 1:24)",
        maker: "maker not stated",
        year: "undated",
        collection: "A.H. Tammsaare Muuseum Vargamäel",
        url: "https://www.muis.ee/museaalview/3424884",
        licence: "public domain",
        took: "Two peeled spruce poles nearer each other at the top, round rungs let into holes bored in them, and the paler rungs",
      },
    ],
    changed: "Longer, with thicker rungs, whose ends show outside the poles.",
    guessed: "The snapped rung, whose halves hang from their holes.",
  },
  {
    id: "harrow",
    name: "Harrow",
    category: "prop",
    settings: ["yard", "field", "village"],
    draw: harrow,
    body: [
      { at: [0, 0.12, -0.18], size: [1.36, 0.24, 1] },
      { at: [0, 0.18, 0.51], size: [1.3, 0.16, 0.38] },
    ],
    references: [
      {
        title: "Äke ehg ägli (ERM EJ 6:19)",
        maker: "Juhan Vasar",
        year: "1923",
        collection: "Eesti Rahva Muuseum",
        url: "https://www.muis.ee/museaalview/617485",
        licence: "CC BY-NC 4.0",
        took: "The build: two deep side beams that bend up into horns in front, three bars let through them, and wooden teeth driven down through the bars, thick at the head",
      },
      {
        title: "pakk-äke (ERM A 326:22)",
        maker: "maker not stated",
        year: "undated",
        collection: "Eesti Rahva Muuseum",
        url: "https://www.muis.ee/museaalview/584763",
        licence: "public domain",
        took: "The dark, split, rough-hewn wood and the uneven wedges",
      },
    ],
    changed: "The drawing's harrow stands on runners for the road. This one is off them and at work, its teeth a little in the ground. It is wider for its length, so that it reads from the side.",
    guessed: "Its sizes, which the drawing does not give.",
  },
];

export default things;
