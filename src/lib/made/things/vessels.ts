// Bowls, a dipper, a lidded vessel for food taken to the field, and a tub for a giant's drink. The
// turned ones are cut from one block, with its grain across them. The others are staves held by hoops.

import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from "three";
import type { MadeThing, Reference } from "../contract";
import { bent, circle, cut, hewn, own, put, smooth, turned, type Drawn, type V2, type V3 } from "../kit";
import { across, laid } from "./furniture";

const MUIS = "https://www.muis.ee/museaalview/";
const ERM = "Eesti Rahva Muuseum";
export const inMuseum = (title: string, id: number, year: string, took: string, licence = "public domain", maker = "maker not stated"): Reference => ({ title, maker, year, collection: ERM, url: MUIS + id, licence, took });

/** What a part of a round wall is cut from: `r` its outer radius at a height, `thick` through it, between two heights and two angles. */
interface Arc {
  r: (y: number) => number;
  thick: number;
  from: number;
  to: number;
  y0: number;
  y1: number;
  /** Pieces round it, and up it. */
  round?: number;
  up?: number;
  /** Whether its grain runs round, as in a bent hoop, or up, as in a stave. */
  hoop?: boolean;
}

/** A part of a round wall, closed on every side: a stave, or a hoop. Its faces are smooth and its edges sharp. */
export function arc({ r, thick, from, to, y0, y1, round = 3, up = 1, hoop = false }: Arc): BufferGeometry {
  const points: number[] = [];
  const normals: number[] = [];
  const whole = Math.abs(to - from - Math.PI * 2) < 1e-6;
  const at = (a: number, y: number, inner: boolean): V3 => {
    const k = r(y) - (inner ? thick : 0);
    return [Math.cos(a) * k, y, Math.sin(a) * k];
  };
  const face = (corners: V3[], n: V3[]) => {
    // Two triangles, turned to face the way their normals do.
    const [p, q, s] = corners as [V3, V3, V3, V3];
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]] as const;
    const v = [s[0] - p[0], s[1] - p[1], s[2] - p[2]] as const;
    const facing = (u[1] * v[2] - u[2] * v[1]) * n[0]![0] + (u[2] * v[0] - u[0] * v[2]) * n[0]![1] + (u[0] * v[1] - u[1] * v[0]) * n[0]![2];
    for (const i of facing > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
      points.push(...corners[i]!);
      normals.push(...n[i]!);
    }
  };
  const angle = (i: number) => from + ((to - from) * i) / round;
  const height = (j: number) => y0 + ((y1 - y0) * j) / up;
  const out = (a: number, s: number): V3 => [Math.cos(a) * s, 0, Math.sin(a) * s];
  for (let i = 0; i < round; i++) {
    const [a, b] = [angle(i), angle(i + 1)];
    for (let j = 0; j < up; j++) {
      const [c, d] = [height(j), height(j + 1)];
      for (const inner of [false, true]) {
        const s = inner ? -1 : 1;
        face([at(a, c, inner), at(a, d, inner), at(b, d, inner), at(b, c, inner)], [out(a, s), out(a, s), out(b, s), out(b, s)]);
      }
    }
    for (const [y, n] of [[y0, -1], [y1, 1]] as const) face([at(a, y, false), at(a, y, true), at(b, y, true), at(b, y, false)], Array.from({ length: 4 }, (): V3 => [0, n, 0]));
  }
  if (!whole) {
    for (const [a, s] of [[from, -1], [to, 1]] as const) {
      const n: V3 = [-Math.sin(a) * s, 0, Math.cos(a) * s];
      for (let j = 0; j < up; j++) face([at(a, height(j), false), at(a, height(j), true), at(a, height(j + 1), true), at(a, height(j + 1), false)], [n, n, n, n]);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  const made = own(g);
  if (hoop) {
    // Round the hoop, as the split sapling it is bent from has it.
    const grain = made.getAttribute("grain") as BufferAttribute;
    const p = made.getAttribute("position") as BufferAttribute;
    const [ox, oy, oz] = [grain.getX(0) - p.getX(0), grain.getY(0) - p.getY(0), grain.getZ(0) - p.getZ(0)];
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const k = Math.hypot(x, z);
      grain.setXYZW(i, k + ox, (Math.atan2(z, x) + 7) * k + oy, y + oz, grain.getW(i));
    }
  }
  return made;
}

/** A wooden hoop round a vessel at a height, its ends lapped at `lap`. */
export function hoop(r: (y: number) => number, y: number, high: number, thick: number, lap: number, round = 40): BufferGeometry[] {
  const outer = (out: number) => (h: number) => r(h) + out;
  return [
    arc({ r: outer(thick), thick: thick + 0.002, from: 0, to: Math.PI * 2, y0: y - high / 2, y1: y + high / 2, round, hoop: true }),
    arc({ r: outer(thick * 1.75), thick: thick, from: lap, to: lap + 0.5, y0: y - high * 0.42, y1: y + high * 0.42, round: Math.max(4, Math.round(round / 12)), hoop: true }),
  ];
}

/** What a vessel holds: a round surface `r` across from its middle, `heap` higher there than at the edge, and lumpy by `lumps` metres. */
export function filling(r: number, y: number, heap = 0, lumps = 0, rings = 6, sides = 32): BufferGeometry {
  const at = (i: number, j: number): V3 => {
    const k = i / rings;
    const a = (j / sides) * Math.PI * 2;
    const [x, z] = [Math.cos(a) * r * k, Math.sin(a) * r * k];
    const n = lumps ? (smooth(x * 26 + 3, 1.5, z * 26) - 0.5) * 2 * lumps * (1 - k ** 6) : 0;
    return [x, y + heap * (1 - k * k) + n, z];
  };
  const points: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= sides; j++) points.push(...at(i, j));
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
    const [a, b, c, d] = [i * (sides + 1) + j, i * (sides + 1) + j + 1, (i + 1) * (sides + 1) + j, (i + 1) * (sides + 1) + j + 1];
    index.push(a, d, c);
    if (i > 0) index.push(a, b, d);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return own(g);
}

/** An outline for the lathe that runs smoothly through its points. */
export const flowing = (points: readonly V2[], between = 2): V2[] =>
  new CatmullRomCurve3(points.map(([r, y]) => new Vector3(r, y, 0)), false, "centripetal").getPoints((points.length - 1) * between).map((p): V2 => [Math.max(0, p.x), Math.max(0, p.y)]);

/** A dark lining inside a wall of staves, so that no light comes through its joints. */
const lining = (r: (y: number) => number, y1: number, round: number): Drawn => ({ surface: "woodDark", geometry: arc({ r, thick: 0.002, from: 0, to: Math.PI * 2, y0: 0.004, y1, round }) });

/** Years of use on a turned bowl: dirt in the line turned round it and under its rim, and an inside gone dark. */
function worn(g: BufferGeometry): BufferGeometry {
  const at = g.getAttribute("position") as BufferAttribute;
  const face = g.getAttribute("normal") as BufferAttribute;
  const grain = g.getAttribute("grain") as BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i);
    const inside = face.getX(i) * at.getX(i) + face.getZ(i) * at.getZ(i) < 0 && y > 0.012;
    const line = [0.0705, 0.0875].some((l) => Math.abs(y - l) < 0.002);
    grain.setW(i, grain.getW(i) * (inside ? 0.66 : line ? 0.68 : 1.05));
  }
  return g;
}

const WOODEN = { r: 0.12, h: 0.112 };
export const woodenBowl: MadeThing = {
  id: "wooden-bowl",
  name: "Wooden bowl",
  category: "prop",
  settings: ["house", "yard", "castle"],
  carry: true,
  draw: () => {
    const { r, h } = WOODEN;
    // Up the outside, over the thick rim, and down the inside.
    const outline: V2[] = [[0, 0.002], [0.042, 0.002], [0.047, 0], [0.056, 0.003], [0.079, 0.021], [0.098, 0.046], [0.1085, 0.067], [0.1095, 0.0715], [0.1115, 0.076], [0.1145, 0.0845], [0.1145, 0.088], [r, 0.093], [r, 0.103], [0.1175, 0.1095], [0.112, h], [0.106, 0.1105], [0.103, 0.106], [0.099, 0.08], [0.088, 0.053], [0.068, 0.031], [0.042, 0.019], [0, 0.0155]];
    return [
      { surface: "woodVessel", part: "bowl", geometry: across(worn(turned(flowing(outline), 36)), 1, 0.965) },
      { surface: "porridge", part: "porridge", geometry: across(filling(0.1025, 0.093, 0.016, 0.005, 9, 36), 1, 0.965) },
    ];
  },
  states: {
    empty: { label: "Empty", parts: { porridge: { hidden: true, at: [0, -0.05, 0], scale: [0.7, 1, 0.7] } } },
    porridge: { label: "Full of porridge" },
    upturned: { label: "Upturned", parts: { bowl: { turn: [Math.PI, 0, 0], about: [0, WOODEN.h / 2, 0] }, porridge: { hidden: true, at: [0, -0.05, 0], scale: [0.7, 1, 0.7] } } },
  },
  body: [{ at: [0, 0.056, 0], size: [0.236, 0.112, 0.24] }],
  references: [
    inMuseum("puukauss, ERM 5878", 552349, "undated, collected in 1912", "The deep round shape, the thick rim that stands out over a turned line, and the small foot"),
    inMuseum("puukauss, ERM A 73:13", 543813, "undated, collected in 1920", "Its pale scrubbed wood, and that it has dried a little oval"),
  ],
  changed: "Deeper than either, so that it reads from the side. Without their cracks and mends.",
  guessed: "Its size, which neither page gives.",
};

const clayBowl: MadeThing = {
  id: "clay-bowl",
  name: "Clay bowl",
  category: "prop",
  settings: ["house", "yard", "castle"],
  carry: true,
  draw: () => {
    // The glaze stops short of the foot, where the red clay shows.
    const glazed: V2[] = [[0.0555, 0.011], [0.0585, 0.0135], [0.075, 0.034], [0.09, 0.057], [0.0925, 0.0625], [0.0905, 0.066], [0.0935, 0.071], [0.1, 0.0755], [0.1025, 0.082], [0.1005, 0.088], [0.0955, 0.0895], [0.0915, 0.086], [0.087, 0.07], [0.083, 0.056], [0.068, 0.034], [0.05, 0.0165], [0.03, 0.0105], [0, 0.0095]];
    const foot: V2[] = [[0, 0.003], [0.046, 0.003], [0.048, 0], [0.0535, 0], [0.0545, 0.004], [0.0565, 0.0125]];
    const soup: Drawn[] = [{ surface: "soup", part: "soup", geometry: filling(0.0885, 0.0745, 0, 0.0004, 4, 36) }];
    // Barley and roots in it.
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4;
      const d = 0.018 + 0.056 * Math.sqrt(((i * 7) % 11) / 11);
      const s = 0.006 + 0.004 * ((i * 5) % 3) * 0.5;
      soup.push({ surface: i % 3 === 0 ? "porridge" : i % 3 === 1 ? "whiteCrust" : "leaves", part: "soup", geometry: put(hewn(s * 1.7, 0.006, s * 1.2, 0.002, 0.001), [Math.cos(a) * d, 0.0745, Math.sin(a) * d], [0.12, a * 1.7, 0.08]) });
    }
    return [{ surface: "clayGlazed", geometry: turned(flowing(glazed), 36) }, { surface: "brick", geometry: turned(foot, 32) }, ...soup];
  },
  states: {
    empty: { label: "Empty", parts: { soup: { hidden: true, at: [0, -0.045, 0], scale: [0.68, 1, 0.68] } } },
    soup: { label: "With soup" },
  },
  // A little wider than the bowl, so that her fingers stay outside its thin wall.
  body: [{ at: [0, 0.045, 0], size: [0.235, 0.09, 0.25] }],
  references: [
    { title: "Bowl. Setu (Миска. Сету), РЭМ 13352-9", maker: "maker not stated", year: "1920–1940s", collection: "The Russian Museum of Ethnography", url: "https://catalog.ethnomuseum.ru/entity/OBJECT/694246", licence: "all rights reserved", took: "The shape: a small foot, a wide flare, a ridge under a rounded rim, the brown glaze and the bare red foot. Its width, 20.5 cm" },
  ],
  changed: "The glaze is duller than on the bowl, to sit in the game's light.",
  guessed: "Its height, taken from the photograph: the page's own doesn't fit it. The soup.",
};

const DIPPER = { r: 0.07, h: 0.115 };
const dipper: MadeThing = {
  id: "dipper",
  name: "Dipper",
  category: "prop",
  settings: ["house", "yard", "sauna", "castle"],
  carry: true,
  draw: () => {
    const { r, h } = DIPPER;
    const cup: V2[] = [[0, 0.003], [0.038, 0.002], [0.045, 0], [0.053, 0.006], [0.0585, 0.02], [0.065, 0.06], [r, 0.104], [r, 0.111], [0.0675, h], [0.0615, h], [0.0595, 0.111], [0.056, 0.07], [0.052, 0.036], [0.044, 0.028], [0, 0.025]];
    // The handle grows out of the cup's side, thick where it leaves it, and rises a little.
    const half: V2[] = [[0.034, 0], [0.027, 0.012], [0.0215, 0.028], [0.0185, 0.06], [0.0175, 0.11], [0.019, 0.143], [0.0145, 0.156], [0.006, 0.161]];
    const grip = laid(cut([...half, ...half.map(([a, b]): V2 => [-a, b]).reverse()], 0.026, [], 0.0065));
    return [
      { surface: "woodVessel", geometry: turned(flowing(cup), 32) },
      { surface: "woodVessel", geometry: put(grip, [r - 0.013, 0.089, 0], [0, 0, 0.16]) },
      { surface: "ale", part: "drink", geometry: filling(0.0592, 0.099, 0, 0.0003, 4, 32) },
    ];
  },
  states: {
    empty: { label: "Empty", parts: { drink: { hidden: true, at: [0, -0.07, 0], scale: [0.86, 1, 0.86] } } },
    full: { label: "Full" },
  },
  // Round the cup, which she holds in both hands. The handle stands out to her left.
  body: [{ at: [0, 0.058, 0], size: [0.214, 0.116, 0.195] }],
  references: [inMuseum("kopsik, ERM A 273:97", 595621, "undated, collected in 1920–1922", "All of it from one block: a cup as deep as it is wide, narrower at the foot, with a straight flat handle that rises a little from just under the rim")],
  changed: "Without the strip of bark left on its side.",
  guessed: "Its size, which the page doesn't give, and the drink's colour, a home-brewed ale's.",
};

const POT = { h: 0.158, ear: 0.206 };
const potR = (y: number): number => 0.099 + (0.014 * y) / POT.h;
const LID = { y: POT.h + 0.0085, pin: POT.h + 0.0212 };
const foodVessel: MadeThing = {
  id: "food-vessel",
  name: "Food vessel",
  category: "prop",
  settings: ["house", "yard", "field", "road"],
  carry: true,
  draw: () => {
    const out: Drawn[] = [];
    out.push(lining((y) => potR(y) - 0.005, POT.h - 0.004, 40));
    // Eleven staves of unlike width. Two opposite each other stand up as ears for the lid's bar.
    const staves = [0.5, 0.62, 0.55, 0.7, 0.44, 0.33];
    const ear = 0.42;
    const gap = 0.008;
    for (const half of [0, 1]) {
      const room = Math.PI - ear;
      const list = half ? staves.slice(0, 5) : staves;
      const all = list.reduce((a, b) => a + b, 0);
      let a = half * Math.PI + ear / 2;
      list.forEach((w, i) => {
        const wide = (w / all) * room;
        out.push({ surface: "woodVessel", geometry: arc({ r: (y) => potR(y) + 0.0007 * ((i * 2) % 3), thick: 0.0115, from: a + gap / 2, to: a + wide - gap / 2, y0: 0, y1: POT.h - 0.001 * (i % 2), round: 4, up: 1 }) });
        a += wide;
      });
      const m = half * Math.PI;
      out.push({ surface: "woodVessel", geometry: arc({ r: potR, thick: 0.0125, from: m - ear / 2 + gap / 2, to: m + ear / 2 - gap / 2, y0: 0, y1: POT.h, round: 3 }) });
      // The ear, with its corners off and the hole the bar goes through.
      const wide = 0.021;
      const [y0, y1] = [POT.h - 0.012, POT.ear];
      const shape: V2[] = [[-wide, y0], [wide, y0], [wide, y1 - 0.012], [wide - 0.009, y1], [-wide + 0.009, y1], [-wide, y1 - 0.012]];
      out.push({ surface: "woodVessel", geometry: put(cut(shape, 0.012, [[[-0.0105, LID.pin - 0.0085], [0.0105, LID.pin - 0.0085], [0.0105, LID.pin + 0.0085], [-0.0105, LID.pin + 0.0085]]], 0.002), [(half ? -1 : 1) * (potR(POT.h) - 0.0062), 0, 0], [0, Math.PI / 2, 0]) });
    }
    out.push({ surface: "woodVessel", geometry: put(across(turned([[0, 0], [0.09, 0], [0.09, 0.01], [0, 0.01]], 28)), [0, 0.012, 0]) });
    for (const g of hoop(potR, 0.03, 0.013, 0.006, 1.2)) out.push({ surface: "woodPale", geometry: g });
    for (const g of hoop(potR, 0.133, 0.014, 0.006, 0.7)) out.push({ surface: "woodPale", geometry: g });
    out.push({ surface: "porridge", geometry: filling(0.0975, 0.098, 0.004, 0.003, 7, 32) });
    // The lid: one board, cut away round the ears, with a bar that goes through them and a loop to carry it by.
    const R = 0.121;
    const notch = 0.0235;
    const inner = potR(POT.h) - 0.0145;
    const round = (from: number, to: number): V2[] => Array.from({ length: 15 }, (_, i) => {
      const a = from + ((to - from) * i) / 14;
      return [Math.cos(a) * R, Math.sin(a) * R];
    });
    const a0 = Math.acos(notch / R);
    const shape: V2[] = [[notch, inner], ...round(a0, -a0), [notch, -inner], [-notch, -inner], ...round(Math.PI + a0, Math.PI - a0), [-notch, inner]];
    out.push({ surface: "woodVessel", part: "lid", geometry: put(laid(cut(shape, 0.013, [], 0.003)), [0, LID.y, 0]) });
    out.push({ surface: "woodVessel", part: "lid", geometry: put(hewn(0.246, 0.0135, 0.0175, 0.003, 0.0006), [0, LID.pin, 0]) });
    out.push({ surface: "woodPale", part: "lid", geometry: bent([[-0.04, LID.pin - 0.004, 0], [-0.04, 0.212, 0], [-0.026, 0.236, 0.001], [0, 0.2445, 0], [0.026, 0.236, -0.001], [0.04, 0.212, 0], [0.04, LID.pin - 0.004, 0]], 0.0062, 8, 28) });
    // The cord that ties the bar to an ear.
    out.push({ surface: "rope", part: "lid", geometry: bent([[-0.034, 0.194, 0.004], [-0.05, 0.1895, 0.0125], [-0.068, 0.184, 0.0115], [-0.084, 0.1885, 0.003]], 0.0027, 6, 14) });
    for (const x of [-0.041, -0.036]) out.push({ surface: "rope", part: "lid", geometry: put(put(arcRing(0.0078, 0.0024), [0, 0, 0], [0, 0, 0]), [x + 0.0015, 0.196 + (x + 0.041) * 0.9, 0]) });
    return out;
  },
  states: {
    shut: { label: "Shut" },
    open: { label: "Lid up", seconds: 0.5, parts: { lid: { turn: [0, 0, 2.2], about: [-0.108, LID.pin, 0], at: [-0.004, 0.006, 0] } } },
  },
  body: [{ at: [0, 0.115, 0], size: [0.225, 0.23, 0.225] }],
  references: [
    inMuseum("lännik, ERM A 282:47/ab", 579257, "undated, collected in 1923", "Broad staves, a little wider at the top, two split hoops, two staves that stand up as ears, and a board lid held by a bar between them with a bent loop to carry it by. It was collected in Obinitsa, Setomaa"),
    inMuseum("lännik, ERM A 319:63/ab", 595660, "undated, collected in 1925", "How the bar goes through an ear's hole, and the cord on it"),
  ],
  changed: "The bar turns in one ear, so that the lid can stand open on it.",
  guessed: "Its size, which neither page gives, and the porridge inside.",
};

/** A small ring standing upright round y: a lashing. */
function arcRing(r: number, tube: number): BufferGeometry {
  return bent(Array.from({ length: 8 }, (_, i): V3 => [Math.cos((i / 8) * Math.PI * 2) * r, 0, Math.sin((i / 8) * Math.PI * 2) * r]), tube, 5, 16, true);
}

const TUB = { h: 1.1, r0: 0.655, r1: 0.735, thick: 0.045 };
const tubR = (y: number): number => TUB.r0 + ((TUB.r1 - TUB.r0) * y) / TUB.h;
const FULL = 0.985;
const EMPTY = 0.19;
const giantTub: MadeThing = {
  id: "giant-tub",
  name: "Giant's drinking tub",
  category: "prop",
  settings: ["house", "yard", "castle", "underworld"],
  draw: () => {
    const out: Drawn[] = [];
    out.push(lining((y) => tubR(y) - 0.02, TUB.h - 0.03, 56));
    // Two staves stand up as ears. The rest are of unlike widths.
    const ear = 0.3;
    const gap = 0.007;
    for (const half of [0, 1]) {
      const n = 17 + half;
      const widths = Array.from({ length: n }, (_, i) => 0.8 + 0.5 * smooth(i * 1.7 + half * 9, 2.5, 0));
      const all = widths.reduce((a, b) => a + b, 0);
      let a = half * Math.PI + ear / 2;
      widths.forEach((w, i) => {
        const wide = (w / all) * (Math.PI - ear);
        const out1 = 0.004 * smooth(i * 3.1, half * 5, 1);
        out.push({ surface: "wood", geometry: arc({ r: (y) => tubR(y) + out1, thick: TUB.thick, from: a + gap / 2, to: a + wide - gap / 2, y0: 0, y1: TUB.h - 0.014 * smooth(i * 2.3, half * 7, 4), round: 2, up: 1 }) });
        a += wide;
      });
      const m = half * Math.PI;
      out.push({ surface: "wood", geometry: arc({ r: tubR, thick: TUB.thick, from: m - ear / 2 + gap / 2, to: m + ear / 2 - gap / 2, y0: 0, y1: TUB.h - 0.02, round: 3 }) });
      const wide = 0.098;
      const [y0, y1] = [TUB.h - 0.09, 1.34];
      const shape: V2[] = [[-wide, y0], [wide, y0], [wide, y1 - 0.06], [wide - 0.045, y1], [-wide + 0.045, y1], [-wide, y1 - 0.06]];
      out.push({ surface: "wood", geometry: put(cut(shape, TUB.thick, [circle(0.043, 18, 0.035, 0, 1.225)], 0.006), [(half ? -1 : 1) * (tubR(TUB.h) - 0.027), 0, 0], [0, Math.PI / 2, 0]) });
    }
    // The bottom, of boards let in between the staves.
    out.push({ surface: "woodDark", geometry: put(across(turned([[0, 0], [0.63, 0], [0.63, 0.04], [0, 0.04]], 40)), [0, 0.09, 0]) });
    for (const [y, high, lap] of [[0.13, 0.055, 0.9], [0.235, 0.05, 2.3], [0.62, 0.052, 1.4], [0.9, 0.055, 0.6], [1.0, 0.05, 2.0]] as const) for (const g of hoop(tubR, y, high, 0.017, lap, 72)) out.push({ surface: "woodDark", geometry: g });
    out.push({ surface: "ale", part: "drink", geometry: filling(tubR(FULL) - TUB.thick + 0.006, FULL, 0.004, 0.0015, 8, 56) });
    return out;
  },
  states: {
    full: { label: "Full" },
    empty: { label: "Drunk empty", seconds: 2.4, parts: { drink: { hidden: true, at: [0, EMPTY - FULL, 0], scale: [0.918, 1, 0.918] } } },
  },
  body: [
    { at: [0, 0.55, 0], size: [1.46, 1.1, 0.7] },
    { at: [0, 0.55, 0], size: [1.12, 1.1, 1.12] },
    { at: [0, 0.55, 0], size: [0.7, 1.1, 1.46] },
  ],
  references: [
    inMuseum("toober, ERM A 839:65", 609193, "undated", "A tub a little wider at the top, with two staves that stand up as ears, their corners off and a hole through each"),
    inMuseum("Võivitsikud, silgupütt, koorekapp, tõrvapütt, leivapütt, toober, pesupali, peremärk, ERM EJ 336:36", 706279, "1975", "The large tub on the sheet: many narrow staves, and hoops in pairs at the top and the foot", "CC BY-NC 4.0", "Matti Ruljand"),
  ],
  changed: "Five wooden hoops where the museum's tub has two of iron. It is built up from more staves, not made larger.",
  guessed: "Its size, which is a giant's, and the drink.",
};

export default [woodenBowl, clayBowl, dipper, foodVessel, giantTub];
