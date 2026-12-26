// Things of bast, birch and plain wood: strips of lime bast, shoes plaited of them, a whisk for the
// sauna and a bat for beating laundry.

import { BufferAttribute, BufferGeometry } from "three";
import type { MadeThing } from "../contract";
import { ball, bent, cut, merged, own, put, smooth, turned, uneven, type Drawn, type V2, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";
import { eased, net, skin, type Net } from "./hide";
import { laidRope } from "./sacks";

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const d = Math.hypot(...a) || 1;
  return [a[0] / d, a[1] / d, a[2] / d];
};

/** A strip of bast along a line, `wide` across the way `side` points, a little hollow, as bast dries. */
function strip(part: string, line: (t: number) => V3, side: (t: number) => V3, wide: number, long: number, steps = 9, seed = 0): Drawn[] {
  const n = net(3, steps + 1, false, (u, v) => {
    const w = wide * (0.86 + 0.2 * smooth(v * 5, seed, 2)) * Math.min(1, 0.5 + 6 * Math.min(v, 1 - v));
    const p = add(line(v), side(v), (u - 0.5) * w);
    return [p[0], Math.max(0.003, u === 0.5 ? p[1] - wide * 0.07 : p[1]), p[2]];
  });
  return skin(n, { outside: "bastPale", part, size: [wide, long], seed });
}

// A bundle of strips. It lies along x.

function bundle(): Drawn[] {
  const out: Drawn[] = [];
  const count = 38;
  for (let i = 0; i < count; i++) {
    // Each has its place in the bunch, tight where it is tied and spread at both ends, more at one.
    const [a, r] = [i * 2.39996, Math.sqrt((i + 0.5) / count)];
    const [n1, n2, n3] = [smooth(i * 1.7, 1, 1), smooth(i * 2.3, 4, 2), smooth(i * 3.1, 8, 3)];
    const [from, to] = [-0.34 - 0.08 * n1, 0.38 + 0.13 * n2];
    const line = (t: number): V3 => {
      const x = from + (to - from) * t;
      const far = Math.max(0, Math.abs(x) - 0.03);
      const spread = 0.036 + (x > 0 ? 0.5 : 0.2) * far ** 1.35;
      const wave = 0.05 * far * (smooth(x * 9, i * 1.3, 5) - 0.5);
      return [x, Math.max(0.004 + 0.0014 * (i % 7), 0.05 + Math.sin(a) * r * spread * 0.8 - 0.26 * far ** 1.6 * (0.5 + n3) + wave), Math.cos(a) * r * spread * 1.3 + wave];
    };
    // Flat against the bunch where it is tied, and turned its own way further out.
    const roll = (t: number) => a + Math.PI / 2 + (n3 - 0.5) * 3 * Math.abs(t - 0.45);
    out.push(...strip("bundle", line, (t) => [0, Math.sin(roll(t)), Math.cos(roll(t))], 0.03 + 0.02 * n1, 0.8, 10, i));
  }
  // The middle of the bunch, so that no light comes through it.
  out.push({ surface: "bast", part: "bundle", geometry: bent([[-0.2, 0.04, 0], [-0.1, 0.048, 0], [0, 0.05, 0], [0.12, 0.046, 0], [0.24, 0.036, 0]], (t) => 0.014 + 0.018 * Math.sin(t * Math.PI), 7, 8) });
  // It is tied with bast too, round and round and through.
  const tie = Array.from({ length: 31 }, (_, i): V3 => {
    const b = (i / 30) * Math.PI * 6;
    return [-0.018 + (i / 30) * 0.04, 0.05 + Math.sin(b) * 0.036, Math.cos(b) * 0.048];
  });
  out.push({ surface: "bast", part: "bundle", geometry: laidRope(tie, 0.008, { pitch: 0.05, steps: 4 }) });
  for (const s of [1, -1]) out.push({ surface: "bast", part: "bundle", geometry: laidRope([[0, 0.084, 0.012], [0.014 * s, 0.098, 0.03], [0.035 * s, 0.08, 0.058], [0.05 * s, 0.042, 0.074]], 0.007, { pitch: 0.05, steps: 4 }) });
  return out;
}

/** The strips loosened over the ground, crossing each other. */
function laid(): Drawn[] {
  return Array.from({ length: 18 }, (_, i) => {
    const [n1, n2, n3] = [smooth(i * 1.9, 3, 1), smooth(i * 2.9, 5, 2), smooth(i * 1.3, 7, 3)];
    const turn = (n1 - 0.5) * 1.1;
    const long = 0.9 + 0.35 * n2;
    const z0 = (((i * 7) % 18) / 17 - 0.5) * 0.6;
    const at = (t: number): V3 => {
      const x = (t - 0.5) * long;
      // Where it crosses others it lies on them, and its ends curl up.
      const ends = Math.max(0, Math.abs(t - 0.5) * 2 - 0.7) / 0.3;
      const bend = 0.09 * Math.sin(t * 3.1 + i * 2) + 0.06 * (smooth(t * 4, i, 8) - 0.5);
      const y = 0.006 + 0.0016 * i + 0.02 * smooth(t * 5, i * 2, 4) ** 2 + 0.08 * ends ** 2 * (t > 0.5 ? n2 : n3);
      return [x * Math.cos(turn) - bend * Math.sin(turn) + 0.12 * (n2 - 0.5), y, z0 + x * Math.sin(turn) + bend * Math.cos(turn)];
    };
    return strip("laid", at, (t) => [-Math.sin(turn), 0.45 * Math.sin(t * 5 + i), Math.cos(turn)], 0.036 + 0.02 * n3, long, 14, i + 50);
  }).flat();
}

// Shoes plaited of bast, a grown person's. The toe is at +z.

const SHOE = 0.31;
/** For a share of the way from the toe to the heel: half its width, and how high its top would be if it were closed. */
const HALF = eased([[0, 0.003], [0.035, 0.03], [0.13, 0.049], [0.32, 0.054], [0.6, 0.043], [0.85, 0.041], [0.95, 0.032], [1, 0.005]]);
const HIGH = eased([[0, 0.02], [0.05, 0.044], [0.2, 0.058], [0.42, 0.078], [0.6, 0.1], [1, 0.12]]);
/** How far round it is plaited, as a share: all the way over the toes, and only up the sides behind them. */
const ROUND = eased([[0, 1], [0.4, 1], [0.52, 0.7], [0.75, 0.62], [1, 0.66]]);

/** A place on a shoe: `s` from the toe to the heel, `a` from -1 round under the sole to 1, `out` from its surface. */
function onShoe(s: number, a: number, out = 0): V3 {
  const turn = a * Math.PI * ROUND(s);
  const [c, n] = [Math.cos(turn), Math.sin(turn)];
  const [w, h] = [HALF(s) + out, HIGH(s) + out * 2];
  // Flat under the foot, with rounded edges.
  const x = Math.sign(n) * Math.abs(n) ** 0.7 * w;
  const y = ((1 - Math.sign(c) * Math.abs(c) ** 0.72) / 2) * h;
  // The toe turns up a little.
  return [x, 0.008 + y - out + 0.02 * Math.max(0, 0.16 - s) ** 1.3 * 8, (0.5 - s) * SHOE];
}

/**
 * Plaiting over a surface: every strip goes slantwise over one and under the next, so what shows is
 * short lengths, each lying across its neighbours. `at` is the surface, with a height above it.
 */
function plaited(at: (s: number, a: number, out: number) => V3, along: number, round: number, part: string, flip = false, surface: SurfaceId = "bast"): Drawn {
  const [points, grain, faces]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i <= along; i++) for (let j = 0; j <= round; j++) {
    if ((i + j) % 2) continue;
    const way = i % 2 ? 1 : -1;
    const shade = 0.82 + 0.36 * smooth(i * 1.7, j * 1.3, 3);
    const base = points.length / 3;
    for (let k = 0; k <= 3; k++) for (const e of [-1, 0, 1]) {
      // Along the strip from one side of its square to the other, and across it.
      const [p, q] = [(k / 3 - 0.5) * 1.22, e * 0.46];
      const [di, dj] = [p + q, way * (p - q)];
      const s = Math.min(1, Math.max(0, (i + di) / along));
      const a = Math.min(1, Math.max(-1, ((j + dj) / round) * 2 - 1));
      const lift = [-0.0022, 0.0034, 0.0034, -0.0022][k]! + (e === 0 ? 0.0007 : 0);
      points.push(...at(s, a, lift));
      grain.push(q * 0.02 + i * 0.7, p * 0.02 + j * 1.3, i * 0.31 + j, shade);
    }
    for (let k = 0; k < 3; k++) for (let e = 0; e < 2; e++) {
      const v = base + k * 3 + e;
      if (way > 0 !== flip) faces.push(v, v + 3, v + 1, v + 1, v + 3, v + 4);
      else faces.push(v, v + 1, v + 3, v + 1, v + 4, v + 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setAttribute("grain", new BufferAttribute(new Float32Array(grain), 4));
  g.setIndex(faces);
  return { surface, part, geometry: own(g) };
}

function shoe(part: string): Drawn[] {
  const base: Net = net(17, 20, false, (u, v) => onShoe(v, u * 2 - 1, -0.0035));
  const edge = [0.43, 0.47, 0.52, 0.6, 0.7, 0.8, 0.9, 0.97, 1];
  // The cord round the opening, with a loop standing up at the heel.
  const [l, r] = [edge.map((s) => onShoe(s, 1, 0)), edge.map((s) => onShoe(s, -1, 0)).reverse()];
  const back = l[l.length - 1]!;
  const loop: V3[] = [[0.011, back[1] + 0.008, back[2] - 0.003], [0, back[1] + 0.026, back[2] - 0.006], [-0.011, back[1] + 0.008, back[2] - 0.003]];
  const top = onShoe(0.4, 1, 0.003);
  return [
    ...skin(base, { outside: "bast", inside: "bast", thick: 0.003, part, size: [0.25, SHOE], flip: true }),
    plaited(onShoe, 20, 16, part, true),
    { surface: "bast", part, geometry: laidRope([top, ...l.slice(1), ...loop, ...r.slice(0, -1)], 0.0062, { closed: true, pitch: 0.032, steps: 4 }) },
  ];
}

/** The second shoe, begun: its sole is plaited, and the strips for its sides stick out all round. */
function begun(part: string): Drawn[] {
  const sole = (s: number, a: number, out: number): V3 => {
    const w = HALF(s) * 1.02;
    const x = Math.sin((a * Math.PI) / 2) * w;
    return [x, 0.012 + out + 0.014 * Math.abs(a) ** 4 + 0.02 * Math.max(0, 0.16 - s) * 2, (0.5 - s) * SHOE];
  };
  const base = net(9, 16, false, (u, v) => sole(v, u * 2 - 1, -0.003));
  const out: Drawn[] = [...skin(base, { outside: "bast", inside: "bast", thick: 0.004, part, size: [0.1, SHOE] }), plaited(sole, 20, 8, part)];
  const count = 22;
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.5) / count) * Math.PI * 2;
    const s = Math.min(0.97, Math.max(0.03, 0.5 - Math.sin(a) * 0.52));
    const from = sole(s, Math.sign(Math.cos(a)) * Math.min(1, Math.abs(Math.cos(a)) * 2.2) * 0.9, -0.001);
    const [n1, n2] = [smooth(i * 2.1, 3, 1), smooth(i * 1.7, 6, 2)];
    // They run on slantwise, as they lie in the plait, and rise and droop.
    const slant = a + (i % 2 ? 0.55 : -0.55);
    const dir: V3 = [Math.cos(slant), 0, Math.sin(slant)];
    const long = 0.1 + 0.09 * n1;
    const line = (t: number): V3 => [from[0] + dir[0] * t * long, Math.max(0.005, from[1] + 0.055 * (0.5 + n2) * Math.sin(t * (1.5 + n1)) + 0.012 * t * (n2 - 0.5)), from[2] + dir[2] * t * long];
    out.push(...strip(part, line, () => [-dir[2], 0, dir[0]], 0.015, long, 6, i + 90));
  }
  return out;
}

const [LEFT, RIGHT] = [0.062, -0.062];
const shoes = (): Drawn[] => {
  const to = (drawn: Drawn[], x: number, turn: number, z = 0) => drawn.map((d) => ({ ...d, geometry: put(d.geometry, [x, 0, z], [0, turn, 0]) }));
  return [...to(shoe("done"), LEFT, 0.05), ...to(shoe("second"), RIGHT, -0.07, 0.008), ...to(begun("begun"), RIGHT - 0.045, -0.12, 0.01)];
};

// The whisk: birch twigs with their leaves on. Its handle is at -x.

function whisk(): Drawn[] {
  const out: Drawn[] = [];
  /** The line through its middle: the handle's end is on the ground, and the leaves hold the rest up. */
  const middle = (x: number): V3 => [x, 0.026 + 0.042 * Math.max(0, Math.min(1, (x + 0.27) / 0.3)), 0];
  const twigs = 19;
  for (let i = 0; i < twigs; i++) {
    const [a, r] = [i * 2.39996, Math.sqrt((i + 0.5) / twigs)];
    const [n1, n2] = [smooth(i * 1.9, 2, 1), smooth(i * 2.7, 5, 2)];
    const at = (x: number, spread: number): V3 => add(middle(x), [0, Math.sin(a) * r * spread * 0.75, Math.cos(a) * r * spread]);
    out.push({ surface: i % 3 ? "woodDark" : "bark", geometry: bent([at(-0.275 + 0.022 * n1, 0.027), at(-0.18, 0.0215), at(-0.115, 0.019), at(-0.03, 0.032), at(0.1, 0.066), at(0.2 + 0.05 * n2, 0.082)], (t) => 0.0046 - 0.0032 * t, 5, 8) });
  }
  // Bound with bast in two places.
  for (const [x0, laps] of [[-0.125, 4], [-0.205, 2]] as const) {
    const turns = Array.from({ length: laps * 8 + 1 }, (_, i): V3 => {
      const b = (i / 8) * Math.PI * 2;
      return add(middle(x0 + (i / 8) * 0.009), [0, Math.sin(b) * 0.021, Math.cos(b) * 0.027]);
    });
    out.push({ surface: "bast", geometry: bent(turns, 0.0052, 5, laps * 14) });
  }
  // Leaves, thick enough to hide the twigs: each a small pointed leaf bent along its rib.
  const [points, grain, faces]: [number[], number[], number[]] = [[], [], []];
  const count = 330;
  for (let i = 0; i < count; i++) {
    const [n1, n2, n3] = [smooth(i * 1.37, 2, 1), smooth(i * 2.11, 5, 2), smooth(i * 3.3, 1, 7)];
    const t = ((i * 7919 * 0.137) % 1) ** 0.85;
    const x = -0.085 + 0.325 * t;
    // The whisk's outline: narrow at the binding, widest two thirds on, and round at its end.
    const full = 0.1 * Math.sin(Math.min(1, t * 1.12) ** 0.75 * Math.PI * 0.62) ** 0.9 * (t > 0.8 ? Math.sqrt(1 - ((t - 0.8) / 0.24) ** 2) : 1);
    const a = i * 2.39996;
    const r = full * (0.62 + 0.42 * n1);
    const out1: V3 = [0, Math.sin(a), Math.cos(a)];
    const m = middle(x);
    const at: V3 = [x, Math.max(0.006 + 0.01 * n2, m[1] + out1[1] * r * 0.74), out1[2] * r];
    // It points on towards the end and a little out, and lies like a shingle on those before it.
    const way = unit([0.75 + 0.3 * n3, out1[1] * (0.2 + 0.55 * n2) + (at[1] < 0.02 ? 0.25 : 0), out1[2] * (0.2 + 0.55 * n2) + (n3 - 0.5) * 1.1]);
    const flat = unit(cross(way, add(out1, [0, 0.35 * (n1 - 0.5), 0.8 * (n2 - 0.5)])));
    const up = cross(flat, way);
    const [long, wide] = [0.05 + 0.014 * n2, 0.019 + 0.005 * n3];
    const base = points.length / 3;
    const shade = 0.72 + 0.5 * n3;
    for (const [p, q, h] of [[0, 0, 0], [0.36, 1, 0.006], [0.4, 0, -0.002], [0.36, -1, 0.006], [1, 0, -0.006]] as const) {
      const v = add(add(add(at, way, (p - 0.2) * long), flat, q * wide), up, h);
      points.push(v[0], Math.max(0.003, v[1]), v[2]);
      grain.push(q * 0.02 + i, p * long + i * 0.3, i * 0.7, shade);
    }
    faces.push(base, base + 1, base + 2, base, base + 2, base + 3, base + 1, base + 4, base + 2, base + 2, base + 4, base + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setAttribute("grain", new BufferAttribute(new Float32Array(grain), 4));
  g.setIndex(faces);
  out.push({ surface: "leavesBirch", geometry: own(g) });
  out.push({ surface: "leavesBirch", geometry: put(ball(1, [0.12, 0.036, 0.052], 0.18, 2), [0.085, 0.066, 0]) });
  return out;
}

// The bat. It is made along y, and laid along x with its handle at -x.

function bat(): Drawn[] {
  const blade: V2[] = [[0, -0.105], [0.05, -0.1], [0.052, -0.06], [0.047, 0.02], [0.039, 0.12], [0.032, 0.2], [0.027, 0.236], [0.018, 0.25], [0.004, 0.25], [0, 0.243]];
  const body = uneven(cut(blade.map(([x, y]): V2 => [-x, y]).reverse(), 0.088, [], 0.007), 0.0016, 9);
  const at = body.getAttribute("position") as BufferAttribute;
  // It widens a little towards its end.
  for (let i = 0; i < at.count; i++) at.setZ(i, at.getZ(i) * (0.92 + 0.45 * (at.getY(i) + 0.1)));
  body.deleteAttribute("normal");
  body.computeVertexNormals();
  const handle = turned([[0, -0.25], [0.017, -0.249], [0.0225, -0.24], [0.0225, -0.23], [0.0175, -0.215], [0.0165, -0.17], [0.018, -0.12], [0.019, -0.09]], 12);
  return [{ surface: "woodScrubbed", geometry: put(merged([body, put(uneven(handle, 0.0012, 14), [-0.0265, 0, 0])]), [0, 0.0015, 0], [0, 0, -Math.PI / 2]) }];
}

const things: MadeThing[] = [
  {
    id: "bast-strips",
    name: "Bast strips",
    category: "prop",
    settings: ["house", "yard", "forest"],
    carry: true,
    hands: { l: [0.13, 0.012, 0.015], r: [-0.13, 0.012, 0.015] },
    draw: () => [...bundle(), ...laid()],
    states: {
      bundle: { label: "Tied in a bundle", parts: { laid: { hidden: true } } },
      laid: { label: "Loosened over the ground", parts: { bundle: { hidden: true } } },
    },
    body: [
      { at: [0.03, 0.055, 0], size: [0.88, 0.11, 0.36], in: ["bundle"] },
      { at: [0, 0.03, 0], size: [1.1, 0.06, 0.7], in: ["laid"] },
    ],
    references: [
      { title: "Mida pärnaniinest saab valmistada, sõltub sellest, millal pärn on langetatud ja kui kaua koort leos hoitud (ERM Fk 3013:77)", maker: "Toomas Kalve", year: "2016", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/3357228", licence: "CC BY-NC 4.0", took: "The pale strips, held together at one end and loose at the other, how wide they are, and the twisted bast" },
    ],
    changed: "The bundle is tied in its middle and not at its end, so that it can be carried across.",
    guessed: "How many strips there are, and how they lie loose.",
  },
  {
    id: "bast-shoes",
    name: "Bast shoes",
    category: "prop",
    settings: ["house", "yard", "road", "forest"],
    carry: true,
    hands: { l: [0.112, 0.03, -0.06], r: [-0.112, 0.03, -0.06] },
    draw: shoes,
    states: {
      pair: { label: "A pair", parts: { begun: { hidden: true } } },
      half: { label: "One done, one begun", parts: { second: { hidden: true }, done: { at: [0.045, 0, 0] }, begun: { at: [-0.04, 0, 0] } } },
    },
    body: [{ at: [0, 0.045, 0], size: [0.24, 0.09, 0.32], in: ["pair"] }, { at: [-0.02, 0.045, 0], size: [0.4, 0.09, 0.4], in: ["half"] }],
    references: [
      { title: "Kurpie (buty) plecione z łyka lipowego 01.jpg", maker: "Parciaki", year: "2025", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Kurpie_(buty)_plecione_z_%C5%82yka_lipowego_01.jpg", licence: "CC BY 4.0", took: "The slanting plait, the closed toe, the low open sides, the cord along the edge and the loop at the heel" },
      { title: "Kasetohust viisud Avinurmest (AM _ 14168:12 E 869)", maker: "maker not stated", year: "undated", collection: "Eesti Ajaloomuuseum", url: "https://www.muis.ee/museaalview/3171619", licence: "public domain", took: "Their size, 31 cm and 33 cm long, and the straight narrow shape" },
    ],
    changed: "Fewer and wider strips, so that the plait shows. The cords for tying them on are left out.",
    guessed: "The shoe that is only begun: a plaited sole with the strips for its sides sticking out.",
  },
  {
    id: "bath-whisk",
    name: "Bath whisk",
    category: "prop",
    settings: ["sauna", "house", "yard"],
    carry: true,
    hands: { l: [0.02, 0.012, 0], r: [-0.17, 0.02, 0] },
    draw: whisk,
    body: [{ at: [0, 0.07, 0], size: [0.54, 0.14, 0.2] }],
    references: [
      { title: "saunaviht (ERM B 136:23)", maker: "Mihhail Rodionov", year: "1981", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/616698", licence: "public domain", took: "Its outline, the bare twigs of the handle, the bast binding, and the leaves lying one on another" },
      { title: "Kaseviht, plastpanged ja plekk-kopsik suitsusauna juures. Kinerma (Kinnermä) (ERM Fk 2997:304)", maker: "Anu Ansu", year: "undated", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/3189815", licence: "CC BY 4.0", took: "The green of a fresh whisk, and how full it is" },
    ],
    changed: "The one measured is 60 cm long. This one is shorter, with larger leaves.",
    guessed: "The second binding.",
  },
  {
    id: "washing-bat",
    name: "Washing bat",
    category: "prop",
    settings: ["house", "yard", "sauna", "water"],
    carry: true,
    hands: { l: [0.1, 0.005, 0], r: [-0.17, 0.01, 0] },
    draw: bat,
    body: [{ at: [0, 0.027, 0], size: [0.5, 0.054, 0.1] }],
    references: [
      { title: "pesukurikas (AM _ 9274 E 165)", maker: "maker not stated", year: "undated", collection: "Eesti Ajaloomuuseum", url: "https://www.muis.ee/museaalview/2096801", licence: "public domain", took: "The thick shoulder, the blade that thins and widens to its end, the round handle with a knob, and the measures: 44 cm long, 8 cm wide, 5 cm thick" },
      { title: "Pesukurikas (AT _ 185 Aj 21:3)", maker: "maker not stated", year: "undated", collection: "A.H. Tammsaare Muuseum Vargamäel", url: "https://www.muis.ee/museaalview/3425033", licence: "public domain", took: "The grey scrubbed wood and the flat underside" },
    ],
    changed: "A little longer, 50 cm.",
    guessed: "Nothing more.",
  },
];

export default things;
