// A rye loaf and the peel that carries it into the oven, and three small things a child may hold: a
// stick, a twig as thin as a finger, and a cake of soap.

import { BoxGeometry, BufferAttribute, BufferGeometry } from "three";
import { hash3 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { skin, toned } from "../growing";
import { ball, bent, cut, hewn, own, put, smooth, type Drawn, type V2, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";
import { laid } from "./furniture";

const LOAF = { r: 0.15, high: 0.128, waist: 0.046, sides: 84, rows: 34, wedge: 15 };

/** How near a point on the crust is to a crack, 0 in it: the cracks run between lumps of dough that rose apart. */
function crack(x: number, z: number): number {
  const [u, v] = [x * 10.5 + 0.5 * smooth(x * 38, 1, z * 38) + 0.4, z * 10.5 + 0.5 * smooth(x * 38, 7, z * 38)];
  let [first, second] = [9, 9];
  for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
    const d = Math.hypot(u - i - 0.15 - 0.7 * hash3(i, j, 3), v - j - 0.15 - 0.7 * hash3(i, j, 8));
    if (d < first) [first, second] = [d, first];
    else if (d < second) second = d;
  }
  return second - first;
}

/**
 * The loaf's outside at a share `k` of the way from the middle of its top, over its side, to the
 * middle of its flat bottom, and at an angle.
 */
function crust(k: number, a: number): { at: V3; tone: number } {
  const { r, high, waist } = LOAF;
  const round = 1 + 0.045 * (smooth(Math.cos(a) * 1.3 + 4, 2, Math.sin(a) * 1.3) - 0.5) * 2;
  let [out, y] = [0, 0];
  if (k < 0.72) {
    const p = (k / 0.72) * (Math.PI / 2);
    [out, y] = [r * Math.pow(Math.sin(p), 0.9), waist + (high - waist) * Math.pow(Math.cos(p), 0.92)];
  } else if (k < 0.88) {
    const p = ((k - 0.72) / 0.16) * (Math.PI / 2);
    [out, y] = [r * (0.84 + 0.16 * Math.cos(p)), waist * (1 - Math.sin(p))];
  } else [out, y] = [r * 0.84 * (1 - (k - 0.88) / 0.12), 0];
  const [x, z] = [Math.cos(a) * out * round, Math.sin(a) * out * round];
  if (k >= 0.8) return { at: [x, y, z], tone: 0.42 };
  const near = crack(x * (1 + (0.09 - y) * 3), z * (1 + (0.09 - y) * 3));
  // Some cracks open wide and some hardly at all, so that they don't make a net over the crust.
  const open = Math.min(1, Math.max(0.12, (smooth(x * 13 + 5, 3, z * 13) - 0.3) * 2.6));
  const depth = Math.max(0, 1 - near / 0.17) * Math.min(1, (0.8 - k) * 6) * open;
  const lump = 1 + 0.02 * (smooth(x * 24, y * 24, z * 24) - 0.5) - 0.075 * depth;
  // Flour lies on top, and none in the cracks or down the side.
  const dusted = Math.min(1, Math.max(0, (y - 0.052 + 0.034 * (smooth(x * 26, 4, z * 26) - 0.5)) / 0.03));
  return { at: [x * lump, waist + (y - waist) * lump, z * lump], tone: (0.42 + 0.62 * dusted) * (1 - 0.46 * Math.min(1, depth * 1.4)) };
}

function loaf(): Drawn[] {
  const { sides, rows, wedge, waist } = LOAF;
  const points = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: sides }, (_, j) => crust(i / rows, (j / sides) * Math.PI * 2)));
  // Its normals are worked out for the whole loaf, so that the cut doesn't show before it is made.
  const index: number[] = [];
  const id = (i: number, j: number) => i * sides + (j % sides);
  for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) index.push(id(i, j), id(i + 1, j + 1), id(i + 1, j), id(i, j), id(i, j + 1), id(i + 1, j + 1));
  const whole = new BufferGeometry();
  whole.setAttribute("position", new BufferAttribute(new Float32Array(points.flatMap((row) => row.flatMap((p) => [...p.at]))), 3));
  whole.setIndex(index);
  whole.computeVertexNormals();
  const normal = whole.getAttribute("normal");
  const groups = new Map<string, { surface: SurfaceId; part?: string; at: number[]; n: number[]; tone: number[] }>();
  const into = (surface: SurfaceId, part?: string) => {
    const key = `${surface}|${part ?? ""}`;
    if (!groups.has(key)) groups.set(key, { surface, part, at: [], n: [], tone: [] });
    return groups.get(key)!;
  };
  const partOf = (j: number) => (j < wedge ? "slice" : undefined);
  for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) {
    for (const corners of [[[i, j], [i + 1, j + 1], [i + 1, j]], [[i, j], [i, j + 1], [i + 1, j + 1]]] as const) {
      const all = corners.map(([a, b]) => points[a]![b % sides]!);
      const g = into("breadFloured", partOf(j));
      corners.forEach(([a, b], k) => {
        g.at.push(...all[k]!.at);
        g.tone.push(all[k]!.tone);
        g.n.push(normal.getX(id(a, b)), normal.getY(id(a, b)), normal.getZ(id(a, b)));
      });
    }
  }
  // Where the wedge is cut out: crumb inside a rim of crust, on the loaf's two faces and the slice's.
  const cutFace = (j: number, part: string | undefined, way: 1 | -1) => {
    const a = (j / sides) * Math.PI * 2;
    const n: V3 = [-Math.sin(a) * way, 0, Math.cos(a) * way];
    const inside = (p: V3, by: number): V3 => [p[0] * (1 - by), waist + (p[1] - waist) * (1 - by * 1.25), p[2] * (1 - by)];
    const tri = (surface: SurfaceId, p: V3, q: V3, s: V3) => {
      const g = into(surface, part);
      g.at.push(...p, ...(way === 1 ? [...s, ...q] : [...q, ...s]));
      g.n.push(...n, ...n, ...n);
      g.tone.push(...Array.from({ length: 3 }, () => (surface === "breadCrust" ? 0.75 : 0.95)));
    };
    for (let i = 0; i < rows; i++) {
      const [p, q] = [points[i]![j % sides]!.at, points[i + 1]![j % sides]!.at];
      const [pi, qi] = [inside(p, 0.055), inside(q, 0.055)];
      tri("breadCrust", p, q, qi);
      tri("breadCrust", p, qi, pi);
      tri("breadCrumb", [0, waist, 0], pi, qi);
    }
  };
  cutFace(0, undefined, 1);
  cutFace(wedge, undefined, -1);
  cutFace(0, "slice", -1);
  cutFace(wedge, "slice", 1);
  return [...groups.values()].map(({ surface, part, at, n, tone }) => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(n), 3));
    // The slice's crust goes on from the loaf's, so they share one grain.
    g.setAttribute("grain", new BufferAttribute(new Float32Array(tone.flatMap((w, i) => [at[i * 3]! + 5, at[i * 3 + 1]! + 9, at[i * 3 + 2]! + 2, w])), 4));
    return { surface, part, geometry: own(g) };
  });
}

const breadLoaf: MadeThing = {
  id: "bread-loaf",
  name: "Loaf of rye bread",
  category: "prop",
  settings: ["house", "yard", "road", "field"],
  carry: true,
  draw: loaf,
  states: {
    whole: { label: "Whole" },
    cut: { label: "A wedge cut out", parts: { slice: { hidden: true } } },
  },
  body: [{ at: [0, 0.064, 0], size: [0.28, 0.128, 0.28] }],
  references: [
    { title: "Bread loaf", maker: "Tiia Monto", year: "2016", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Bread_loaf.jpg", licence: "CC BY-SA 4.0", took: "The outline of a loaf baked on the oven floor: flat below, domed above, widest low down. How thick the crust is, and the crumb" },
    { title: "2005-11-05 - United Kingdom - England - London - Covent Garden - Food Lovers Fairs - Bread", maker: "CGP Grey", year: "2005", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:2005-11-05_-_United_Kingdom_-_England_-_London_-_Covent_Garden_-_Food_Lovers_Fairs_-_Bread_4888406864.jpg", licence: "CC BY 2.0", took: "A dark crust under flour, split in long cracks" },
  ],
  changed: "Darker than either, as black rye bread is.",
  guessed: "Its size. No photograph of a farm loaf from here was found.",
};

/** Half of a loaf broken in two: how many pieces round its crust and down it, how many of them are the corner that is torn off, and how far its own middle is from the whole loaf's. */
const HALF = { sides: 30, rows: 16, corner: 8, out: 0.062 } as const;

/** A half, its broken side towards -x. Turned round, another fits it. The corner towards +z comes off. */
function half(): Drawn[] {
  const { sides, rows, corner, out } = HALF;
  const { waist } = LOAF;
  const groups = new Map<string, { surface: SurfaceId; part?: string; points: number[]; faces: number[]; tones: number[] }>();
  const into = (surface: SurfaceId, part?: string) => {
    const key = `${surface}|${part ?? ""}`;
    if (!groups.has(key)) groups.set(key, { surface, part, points: [], faces: [], tones: [] });
    return groups.get(key)!;
  };
  const at = (i: number, j: number) => {
    const p = crust(i / rows, (j / sides - 0.5) * Math.PI);
    return { at: [p.at[0] - out, p.at[1], p.at[2]] as V3, tone: p.tone };
  };
  for (const [part, from, to] of [[undefined, 0, sides - corner], ["corner", sides - corner, sides]] as const) {
    const g = into("breadFloured", part);
    const [first, w] = [g.tones.length, to - from + 1];
    for (let i = 0; i <= rows; i++) for (let j = from; j <= to; j++) {
      const p = at(i, j);
      g.points.push(...p.at);
      g.tones.push(p.tone);
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < w - 1; j++) {
      const q = first + i * w + j;
      g.faces.push(q, q + 1 + w, q + w, q, q + 1, q + 1 + w);
    }
  }
  // Where it was broken: crumb, torn and uneven, inside a rim of crust. `way` is the side of the plane that it is seen from.
  const broken = (j: number, part: string | undefined, way: 1 | -1) => {
    const a = (j / sides - 0.5) * Math.PI;
    const n: V3 = [-Math.sin(a) * way, 0, Math.cos(a) * way];
    const [rim, crumb] = [into("breadCrust", part), into("breadCrumb", part)];
    const inside = (p: V3, by: number): V3 => [(p[0] + out) * (1 - by) - out, waist + (p[1] - waist) * (1 - by), p[2] * (1 - by)];
    const rough = (p: V3, by: number): V3 => {
      // It meets the crust, and the other side of the break, where it is even.
      const k = (by < 0.1 || by > 0.9 ? 0 : 0.02) * (smooth(p[0] * 45 + 2, p[1] * 45, p[2] * 45) - 0.35);
      return [p[0] + n[0] * k, p[1], p[2] + n[2] * k];
    };
    const strip = (g: typeof rim, from: (p: V3) => V3, to: (p: V3) => V3, tone: number) => {
      const first = g.tones.length;
      for (let i = 0; i <= rows; i++) {
        const p = at(i, j).at;
        g.points.push(...from(p), ...to(p));
        g.tones.push(tone, tone);
      }
      for (let i = 0; i < rows; i++) {
        const q = first + i * 2;
        g.faces.push(...(way === 1 ? [q, q + 1, q + 2, q + 1, q + 3, q + 2] : [q, q + 2, q + 1, q + 1, q + 2, q + 3]));
      }
    };
    strip(rim, (p) => p, (p) => inside(p, 0.05), 0.8);
    for (const [k0, k1] of [[0.05, 0.3], [0.3, 0.62], [0.62, 0.999]] as const) strip(crumb, (p) => rough(inside(p, k0), k0), (p) => rough(inside(p, k1), k1), 1.3);
  };
  // Its broken side is in two, to either side of the loaf's middle, and the corner has two of its own.
  broken(0, undefined, -1);
  broken(sides, "corner", 1);
  broken(sides - corner, undefined, 1);
  broken(sides - corner, "corner", -1);
  return [...groups.values()].map(({ surface, part, points, faces, tones }, i) => ({ surface, part, geometry: skin(points, faces, tones, i) }));
}

const breadHalf: MadeThing = {
  id: "bread-half",
  name: "Half a loaf of rye bread",
  category: "prop",
  settings: ["house", "yard", "road", "field"],
  carry: true,
  draw: half,
  states: {
    half: { label: "Half a loaf" },
    torn: { label: "A corner torn off", seconds: 0.3, parts: { corner: { hidden: true } } },
  },
  body: [{ at: [0.012, 0.064, 0], size: [0.16, 0.128, 0.29] }],
  references: breadLoaf.references,
  changed: "The loaf of rye bread, broken across its middle.",
  guessed: "How it breaks.",
};
/** How far each half's middle lies from the loaf's when the two are one, on either side along x: the one on +x as it is, the other turned round. */
export const HALVES = HALF.out;

const breadPiece: MadeThing = {
  id: "bread-piece",
  name: "Piece torn off a loaf",
  category: "prop",
  settings: ["house", "yard", "road", "field"],
  carry: true,
  draw: () => [
    { surface: "breadCrumb", geometry: toned(put(ball(0.05, [1.15, 0.62, 0.85], 0.42, 2, 2.6), [0, 0.03, 0]), 1.3) },
    // Its crust, on one side of it.
    { surface: "breadFloured", geometry: toned(put(ball(0.052, [1.12, 0.36, 0.86], 0.3, 2, 2.2), [0.004, 0.047, -0.008], [-0.35, 0, -0.12]), 0.62) },
  ],
  body: [{ at: [0, 0.032, 0], size: [0.12, 0.066, 0.1] }],
  references: breadLoaf.references,
  changed: "A lump of the same bread, crust on one side.",
  guessed: "Its shape.",
};

/** The two it rests on: where each is along it, how long that way, and how deep. */
const BLOCKS = [[0.76, 0.17, 0.5], [-0.12, 0.15, 0.46]] as const;
/** They are so low that whoever is to lie on it can step up. */
const PEEL = { lift: 0.25, blade: [-0.4, 1.05] as V2, wide: 0.58, handle: -1.05 };
const breadPeel: MadeThing = {
  id: "bread-peel",
  name: "Bread peel",
  category: "prop",
  settings: ["house", "yard"],
  draw: () => {
    const [from, to] = PEEL.blade;
    const w = PEEL.wide / 2;
    const half: V2[] = [[0.026, from - 0.05], [0.036, from - 0.01], [0.075, from + 0.035], [0.15, from + 0.07], [0.2, from + 0.115], [w - 0.004, from + 0.19], [w, from + 0.32], [w - 0.004, to - 0.13], [w - 0.022, to - 0.065], [w - 0.066, to - 0.022], [w - 0.13, to - 0.004], [0.05, to]];
    const blade = [...half, ...half.map(([x, y]): V2 => [-x * 0.985, y]).reverse()];
    const y = PEEL.lift + 0.024;
    const out: Drawn[] = [
      { surface: "woodScrubbed", part: "peel", geometry: put(laid(cut(blade, 0.03, [], 0.009)), [0, y, 0]) },
      // The handle, of one piece with the blade, thins out along it.
      { surface: "woodScrubbed", part: "peel", geometry: bent([[PEEL.handle, y, 0.004], [-0.85, y, -0.003], [-0.62, y, 0.002], [from - 0.05, y, 0], [from + 0.09, y + 0.001, 0], [from + 0.21, y - 0.006, 0]], (t) => (t < 0.02 ? 0.021 : t > 0.84 ? 0.024 - 0.05 * (t - 0.84) : 0.0235), 10, 26) },
    ];
    for (const [x, long, deep] of BLOCKS) out.push({ surface: "woodDark", part: "blocks", geometry: put(hewn(long, PEEL.lift + 0.0085, deep, 0.014, 0.003), [x, PEEL.lift / 2 + 0.0042, 0.01]) });
    return out;
  },
  states: {
    laid: { label: "Laid on two blocks" },
    blocks: { label: "Only its blocks", parts: { peel: { hidden: true } } },
  },
  body: [
    { at: [(PEEL.blade[0] + PEEL.blade[1]) / 2, (PEEL.lift + 0.039) / 2, 0], size: [PEEL.blade[1] - PEEL.blade[0], PEEL.lift + 0.039, PEEL.wide], in: ["laid"] },
    { at: [(PEEL.handle + PEEL.blade[0]) / 2, PEEL.lift + 0.024, 0], size: [PEEL.blade[0] - PEEL.handle, 0.05, 0.05], in: ["laid"] },
    ...BLOCKS.map(([x, long, deep]): BodyBox => ({ at: [x, PEEL.lift / 2, 0.01], size: [long, PEEL.lift, deep], in: ["blocks"] })),
  ],
  references: [
    { title: "Leivalabidas, AT _ 185 Aj 21:1", maker: "maker not stated", year: "undated", collection: "A.H. Tammsaare Muuseum Vargamäel", url: "https://www.muis.ee/museaalview/3425030", licence: "public domain", took: "Blade and round handle from one piece of wood, 1.59 m long, the handle 5 cm through and the blade 2 cm thick" },
    { title: "Leivalabidas, AT _ 160 Aj 6:5", maker: "maker not stated", year: "undated", collection: "A.H. Tammsaare Muuseum Vargamäel", url: "https://www.muis.ee/museaalview/3425239", licence: "public domain", took: "The blade's outline: straight sides, shoulders by the handle and rounded corners" },
  ],
  changed: "The blade is far larger and thicker than the museum's, 58 cm broad where they have 23 and 28, and 145 cm long, so that a grown person can lie on it. The handle is shorter.",
  guessed: "The two blocks it rests on.",
};

/** A stick's thickness along it: thinner towards one end, with a swelling at each of its knots. */
const knotted = (r0: number, r1: number, knots: readonly number[], swell: number, width: number) => (t: number): number =>
  (r0 + (r1 - r0) * t) * (1 + knots.reduce((s, k) => s + swell * Math.exp(-(((t - k) / width) ** 2)), 0));

const stick: MadeThing = {
  id: "plain-stick",
  name: "Stick",
  category: "prop",
  settings: ["house", "yard", "road", "field", "forest", "village"],
  carry: true,
  draw: () => [{
    surface: "woodScrubbed",
    geometry: bent([[-0.65, 0.021, 0.012], [-0.46, 0.022, -0.012], [-0.24, 0.024, 0.006], [0, 0.028, 0.016], [0.2, 0.024, -0.004], [0.42, 0.02, 0.004], [0.65, 0.017, -0.014]], knotted(0.0195, 0.0145, [0.19, 0.41, 0.66, 0.83], 0.17, 0.014), 8, 60),
  }],
  body: [{ at: [0, 0.024, 0], size: [1.3, 0.048, 0.05] }],
  references: [
    { title: "Johannes Pääsuke 214 209", maker: "Johannes Pääsuke", year: "undated", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Johannes_P%C3%A4%C3%A4suke_214_209.jpg", licence: "public domain", took: "An old man's staff: a long, thin, nearly straight branch with its bark off" },
  ],
  changed: "Shorter than the man's, and more crooked.",
  guessed: "Its knots and its exact size.",
};

const twig: MadeThing = {
  id: "finger-stick",
  name: "Twig as thin as a finger",
  category: "prop",
  settings: ["house", "yard", "road", "field", "forest"],
  carry: true,
  draw: () => [
    { surface: "wood", geometry: bent([[-0.1, 0.0075, 0.004], [-0.04, 0.0085, -0.002], [0.015, 0.0095, 0.002], [0.055, 0.0085, 0.001], [0.1, 0.006, -0.006]], knotted(0.0072, 0.0052, [0.3, 0.62], 0.24, 0.035), 8, 44) },
    // The stub of a shoot at one of its joints.
    { surface: "wood", geometry: bent([[-0.039, 0.0095, 0], [-0.032, 0.014, 0.0035], [-0.028, 0.0185, 0.0055]], (t) => 0.0032 - 0.0012 * t, 6, 6) },
  ],
  body: [{ at: [0, 0.009, 0], size: [0.2, 0.018, 0.02] }],
  references: [],
  changed: "",
  guessed: "All of it: a bare twig, with two joints that swell as a finger's do.",
};

const soap: MadeThing = {
  id: "soap",
  name: "Cake of soap",
  category: "prop",
  settings: ["house", "yard", "sauna", "road"],
  carry: true,
  draw: () => {
    const [w, h, d] = [0.09, 0.036, 0.062];
    const g = new BoxGeometry(w, h, d, 14, 6, 10);
    g.deleteAttribute("normal");
    g.deleteAttribute("uv");
    const at = g.getAttribute("position") as BufferAttribute;
    const soft = 0.0045;
    for (let i = 0; i < at.count; i++) {
      const p = [at.getX(i), at.getY(i), at.getZ(i)] as const;
      // Worn round at its corners, sagged a little on top, and cut askew at one end.
      const core = [w, h, d].map((s, k) => Math.max(-(s / 2 - soft), Math.min(s / 2 - soft, p[k]!))) as [number, number, number];
      const off = p.map((v, k) => v - core[k]!) as [number, number, number];
      const l = Math.hypot(...off) || 1;
      const n = (smooth(p[0] * 55 + 9, p[1] * 55, p[2] * 55) - 0.5) * 0.0032;
      let [x, y, z] = [0, 1, 2].map((k) => core[k]! + (off[k]! / l) * (soft + n)) as [number, number, number];
      x += x > 0 ? z * 0.11 : z * -0.04;
      if (y > 0) y -= 0.0035 * Math.exp(-((x / 0.03) ** 2) - (z / 0.022) ** 2) + x * 0.045;
      else y = Math.max(y, -h / 2 + 0.0002);
      z *= 1 + x * 0.6;
      at.setXYZ(i, x, y + h / 2, z);
    }
    // One corner to each point, so that the light rolls over the edges.
    return [{ surface: "soap", geometry: own(joined(g)) }];
  },
  body: [{ at: [0, 0.018, 0], size: [0.09, 0.036, 0.062] }],
  references: [
    { title: "Handmade soap", maker: "Malene Thyssen", year: "2005", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Handmade_soap.jpg", licence: "CC BY 2.5", took: "A plain cut cake, its edges a little worn, and its yellowish white" },
  ],
  changed: "Rougher and more uneven, as boiled at home and cut with a knife.",
  guessed: "Its size.",
};

/** Joins the points that lie in one place, for smooth normals. */
function joined(g: BufferGeometry): BufferGeometry {
  const at = g.getAttribute("position");
  const seen = new Map<string, number>();
  const points: number[] = [];
  const to = Array.from({ length: at.count }, (_, i) => {
    const p = [at.getX(i), at.getY(i), at.getZ(i)];
    const key = p.map((v) => Math.round(v * 1e5)).join();
    if (!seen.has(key)) {
      seen.set(key, points.length / 3);
      points.push(...p);
    }
    return seen.get(key)!;
  });
  const out = new BufferGeometry();
  out.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  out.setIndex(Array.from(g.index!.array, (i) => to[i]!));
  out.computeVertexNormals();
  return out;
}

export default [breadLoaf, breadHalf, breadPiece, breadPeel, stick, twig, soap];
