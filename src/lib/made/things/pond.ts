// A village pond that is someone in disguise, waiting for whoever drinks. Its long banks rise and
// lean in over the water like lips, and at last they give way: earth slides in from both sides and
// leaves dry ground from one end to the other.

import { mulberry32 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { ball, bent, merged, put, sheet, smooth, type Drawn, type V2, type V3 } from "../kit";
import { tuft } from "./folded";

/** Half the ground it brings, and half its water, along the road and across. */
const LONG = 4.5;
const DEEP = 3.5;
const A = 3.5;
const B = 2.1;
const WATER = -0.15;
/** How high the two lips rise, the near one low enough to see over, and how far to either side they reach. */
const LIP = { far: 0.58, near: 0.4, reach: 3.65 };
/** How far they are pressed down while the pond is only a pond: a bank a few centimetres high. */
const FLAT = 0.12;

const rolls = (x: number, y: number, z: number) => (smooth(x + 50, y + 50, z + 50) - 0.5) * 2;
const ease = (a: number, b: number, n: number) => {
  const t = Math.min(1, Math.max(0, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The shore, `turn` round from +x towards the near side, `k` times as far out. It isn't quite an oval. */
function shore(turn: number, k = 1): V2 {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const wobble = 1 + 0.045 * rolls(c * 1.8, 3, s * 1.8);
  return [c * A * k * wobble, s * B * k * wobble];
}

/** Where a ray from the middle leaves the ground the pond brings. */
function edge(turn: number): V2 {
  const [c, s] = [Math.cos(turn) * A, Math.sin(turn) * B];
  const k = Math.min(LONG / Math.max(1e-6, Math.abs(c)), DEEP / Math.max(1e-6, Math.abs(s)));
  return [c * k, s * k];
}

/** The ground: grass from the edges in to the shore, where it breaks off, and mud from there down to the bottom. */
function basin(): Drawn[] {
  const N = 120;
  // Steps towards the shore, from the outer edge, with the turf's broken edge at the end.
  const grass = sheet(N, 10, (u, v) => {
    const turn = -u * Math.PI * 2;
    const [ox, oz] = corner(turn, u);
    // Its rim goes a little way in under the ground round it, so no gap shows.
    if (v === 0) return [ox + Math.sign(ox) * 0.03, -0.03, oz + Math.sign(oz) * 0.03];
    const [ex, ez] = [ox, oz];
    const [sx, sz] = shore(turn);
    const t = Math.min(1, Math.max(0, v - 0.1) / 0.79);
    const k = 1 - (1 - t) ** 1.2;
    const [x, z] = [ex + (sx - ex) * k, ez + (sz - ez) * k];
    const drop = v > 0.89 ? (v > 0.95 ? -0.075 : -0.012) : 0;
    const pull = v > 0.95 ? 1.012 : 1;
    return [x * pull, rolls(x * 1.6, 1, z * 1.6) * 0.022 * ease(0, 0.3, t) * ease(0, 0.12, 1 - t) + drop, z * pull];
  }, { flip: true });
  const MUD: readonly V2[] = [[1.05, -0.03], [1.0, -0.06], [0.965, -0.15], [0.93, -0.25], [0.86, -0.38], [0.7, -0.52], [0.45, -0.6], [0.01, -0.62]];
  const mud = sheet(N, MUD.length - 1, (u, v) => {
    const [k, y] = MUD[Math.round(v * (MUD.length - 1))]!;
    const turn = -u * Math.PI * 2;
    const [x, z] = shore(turn, k + (k < 1 && k > 0.5 ? 0.02 * rolls(Math.cos(turn) * 9, k * 5, Math.sin(turn) * 9) : 0));
    return [x, y + (k < 1 ? 0.02 * rolls(x * 3, 2, z * 3) : 0), z];
  }, { flip: true });
  return [{ surface: "grass", geometry: grass }, { surface: "mud", geometry: mud }];
}

/** The outer edge, with a point put exactly in each corner so that the ground is square. */
function corner(turn: number, u: number): V2 {
  const N = 120;
  const [x, z] = edge(turn);
  const step = (Math.PI * 2) / N;
  const at = Math.atan2(DEEP / B, LONG / A);
  for (const c of [-at, at - Math.PI, -at - Math.PI, at - Math.PI * 2]) if (Math.abs(-u * Math.PI * 2 - c) <= step / 2) return [Math.sign(x) * LONG, Math.sign(z) * DEEP];
  return [x, z];
}

// Across a lip, from its foot in the grass, over the top and back under itself to the water: how far
// from the shore, outwards, and how high, as a share of the lip's height.
const TURF: readonly V2[] = [[1.3, -0.06], [1.08, 0.08], [0.82, 0.28], [0.55, 0.57], [0.28, 0.85], [0.02, 0.99], [-0.2, 1], [-0.38, 0.92], [-0.49, 0.77]];
const TORN: readonly V2[] = [[-0.47, 0.8], [-0.5, 0.68], [-0.45, 0.56]];
const THROAT: readonly V2[] = [[-0.45, 0.57], [-0.34, 0.47], [-0.2, 0.36], [-0.06, 0.14], [0, -0.2], [0.03, -0.75]];

/** A lip, as it is when it has risen: highest in the middle, thinning to the corners of the mouth. */
function lip(side: 1 | -1): Drawn[] {
  const part = side === 1 ? "lip-near" : "lip-far";
  const high = side === 1 ? LIP.near : LIP.far;
  const swell = (x: number) => (1 - (x / LIP.reach) ** 2) ** 0.75;
  const strip = (line: readonly V2[], u: number, v: number, rough: number): V3 => {
    const x = side * (2 * u - 1) * LIP.reach * 0.995;
    const s = swell(x);
    const [out, y] = line[Math.round(v * (line.length - 1))]!;
    const inShore = B * Math.sqrt(Math.max(0, 1 - (x / A) ** 2)) * (1 + 0.045 * rolls((x / A) * 1.8, 3, side * Math.sqrt(Math.max(0, 1 - (x / A) ** 2)) * 1.8));
    const wide = 0.22 + 0.78 * s;
    const n = rolls(x * 2.1, y * 3, side * 5) * rough;
    return [x, (y + n) * high * s - (y < 0 ? 0.02 : 0), side * (inShore + out * wide + n * 0.25)];
  };
  const drawn: Drawn[] = [
    { surface: "grass", geometry: sheet(80, TURF.length - 1, (u, v) => strip(TURF, u, 1 - v, 0.1)) },
    { surface: "earth", geometry: sheet(80, TORN.length - 1, (u, v) => strip(TORN, u, 1 - v, 0.16)) },
    { surface: "dark", geometry: sheet(80, THROAT.length - 1, (u, v) => strip(THROAT, u, 1 - v, 0.16)) },
  ];
  // Grass that hangs from the torn edge. No roots: in a row they would look like teeth.
  const random = mulberry32(side + 40);
  const hang: Drawn["geometry"][] = [];
  for (let i = 0; i < 74; i++) {
    const u = 0.06 + 0.88 * ((i + random()) / 74);
    const p = strip(TURF, u, 1, 0.1);
    hang.push(put(tuft(0.1 + 0.06 * random(), 5, i + 3, 0.7), [p[0], p[1] + 0.03, p[2]], [-side * (1.2 + 0.7 * random()), 0, 0]));
  }
  drawn.push({ surface: "grass", geometry: merged(hang) });
  return drawn.map((d) => ({ ...d, part }));
}

/** The way over, as it is once it has come up: damp ground from one end to the other, level enough to walk, its sides running down into the puddles. */
function strip(): Drawn[] {
  const across: readonly V2[] = [[1.24, -0.62], [1.1, -0.34], [0.99, -0.12], [0.88, -0.03], [0.6, 0], [0.2, 0.004], [-0.2, 0.004], [-0.6, 0], [-0.88, -0.03], [-0.99, -0.12], [-1.1, -0.34], [-1.24, -0.62]];
  const top = (x: number, z: number) => -0.018 + 0.016 * rolls(x * 2.2, 6, z * 2.2) - 0.05 * ease(3.6, 3.95, Math.abs(x));
  const ground = sheet(60, across.length - 1, (u, v) => {
    const x = (2 * u - 1) * 3.95;
    const [z, y] = across[across.length - 1 - Math.round(v * (across.length - 1))]!;
    const side = 1 + 0.1 * rolls(x * 1.3, Math.sign(z), 8);
    return [x, y + top(x, z), z * side];
  });
  const trod = sheet(60, 6, (u, v) => {
    const x = (2 * u - 1) * 3.9;
    const [from, to] = [-0.52 + 0.14 * rolls(x * 1.6, 1, 1), 0.52 + 0.14 * rolls(x * 1.6, 9, 1)];
    const z = from + (to - from) * v;
    return [x, top(x, z) - 0.02 + 0.032 * ease(0, 0.25, Math.min(v, 1 - v)), z];
  });
  return [{ surface: "mud", geometry: ground, part: "strip" }, { surface: "earth", geometry: trod, part: "strip" }];
}

/** Earth that has slid in from a bank to the way over, between `x0` and `x1`, with clods and turf in it. */
function slide(side: 1 | -1, x0: number, x1: number): Drawn[] {
  const part = side === 1 ? "slide-near" : "slide-far";
  const random = mulberry32(side + 9);
  const at = (x: number, k: number): number => {
    const u = (x - x0) / (x1 - x0);
    // It runs out to both sides, and lies a little higher at the bank it came from.
    const round = ease(0, 0.24, Math.min(u, 1 - u));
    return -0.5 + round * (0.45 + 0.07 * k + 0.045 * rolls(x * 2.4, side, k * 3)) - 0.03 * ease(0.25, 0, k);
  };
  const place = (u: number, k: number): V3 => {
    const x = x0 + (x1 - x0) * u;
    return [x, at(x, k), side * (0.78 + 1.42 * k)];
  };
  const out: Drawn[] = [{ surface: "earth", geometry: sheet(24, 10, (u, v) => (side === 1 ? place(u, v) : place(u, 1 - v))) }];
  const tufts: Drawn["geometry"][] = [];
  for (let i = 0; i < 17; i++) {
    const [x, y, z] = place(0.18 + 0.64 * random(), 0.25 + 0.68 * random());
    const size = 0.05 + 0.08 * random();
    if (i % 3) out.push({ surface: i % 2 ? "earth" : "mud", geometry: put(ball(size, [1.3, 0.8, 1], 0.3, 2), [x, y + size * 0.25, z], [0, i, 0]) });
    else {
      // A sod that came down with it, grass and all.
      out.push({ surface: "grass", geometry: put(ball(size * 1.7, [1.3, 0.55, 1], 0.25, 2), [x, y + size * 0.3, z], [0.2 * side, i, 0.15]) });
      tufts.push(put(tuft(0.14, 9, i + 60, 0.8), [x, y + size * 0.9, z], [0.2 * side, i, 0.15]));
    }
  }
  out.push({ surface: "grass", geometry: merged(tufts) });
  return out.map((d) => ({ ...d, part }));
}

/** Reeds and bulrushes at the back, on the far lip, which takes them with it. */
function reeds(): Drawn[] {
  const random = mulberry32(77);
  const leaves: Drawn["geometry"][] = [];
  const heads: Drawn["geometry"][] = [];
  for (const [x, wide, count] of [[-1.9, 0.75, 30], [-0.75, 0.4, 13], [2.0, 0.55, 20]] as const) {
    for (let i = 0; i < count; i++) {
      const px = x + (random() + random() - 1) * wide;
      const z = -B * Math.sqrt(1 - (px / A) ** 2) - 0.05 - 0.4 * random();
      const high = 0.85 + 0.75 * random();
      const [lx, lz] = [(random() - 0.5) * 0.5 * high, (random() - 0.35) * 0.3 * high];
      if (i % 5 === 0) {
        const tip: V3 = [px + lx * 0.25, high * 1.05, z + lz * 0.25];
        leaves.push(bent([[px, -0.15, z], [px + lx * 0.08, high * 0.5, z], tip], 0.008, 4, 4));
        heads.push(bent([[tip[0] - lx * 0.03, tip[1] - 0.15, tip[2]], [tip[0], tip[1] - 0.06, tip[2]], [tip[0] + lx * 0.02, tip[1] + 0.03, tip[2]]], 0.021, 6, 4));
        continue;
      }
      // A long blade that bends over near its tip.
      const turn = random() * 3.1;
      const [cx, cz] = [Math.cos(turn), Math.sin(turn)];
      leaves.push(sheet(1, 6, (u, v) => {
        const w = 0.019 * (1 - v ** 2.2) * (u - 0.5) * 2;
        return [px + lx * v ** 2.2 + cx * w, -0.15 + (high + 0.15) * (v - 0.12 * v ** 5), z + lz * v ** 2.2 + cz * w];
      }));
    }
  }
  return [{ surface: "reed", geometry: merged(leaves), part: "reeds" }, { surface: "woodDark", geometry: merged(heads), part: "reeds" }];
}

function pond(): Drawn[] {
  const out: Drawn[] = [...basin(), ...lip(1), ...lip(-1), ...strip(), ...slide(1, -3.0, -0.25), ...slide(-1, 0.15, 3.0), ...reeds()];
  out.push({ surface: "waterPond", geometry: sheet(60, 8, (u, v) => {
    const [x, z] = shore(-u * Math.PI * 2, 1.0 - v * 0.995);
    return [x, WATER, z];
  }, { flip: true }), part: "water" });
  // A path comes to the water at both ends.
  for (const side of [1, -1]) {
    out.push({ surface: "earth", geometry: sheet(8, 8, (u, v) => {
      const x = side === 1 ? 3.42 + 1.08 * u : -4.5 + 1.08 * u;
      const half = 0.55 + 0.1 * rolls(x * 2, side, 3);
      const z = (2 * v - 1) * half;
      return [x, -0.02 + 0.035 * ease(0, 0.25, Math.min(v, 1 - v)) * ease(3.4, 3.6, Math.abs(x)), z];
    }) });
  }
  // The bare earth a lip leaves behind when it slides. Until then the lip lies over it.
  for (const side of [1, -1]) {
    out.push({ surface: "earth", geometry: sheet(64, 5, (u, v) => {
      const x = (2 * u - 1) * 2.9;
      const s = B * Math.sqrt(1 - (x / A) ** 2);
      const k = side === 1 ? v : 1 - v;
      const from = s - 0.05;
      const to = from + 0.12 + 0.75 * smooth(x * 1.4 + 9, side + 5, 4) ** 1.5 + 0.07 * rolls(x * 6, side, 4);
      return [x, -0.014 + 0.026 * ease(0, 0.3, Math.min(v, 1 - v)) * ease(0, 0.1, Math.min(u, 1 - u)), side * (from + (to - from) * k)];
    }) });
  }
  const random = mulberry32(12);
  // Field stones along the far bank, and grass wherever nobody treads.
  for (const [x, z, size] of [[-3.7, -2.75, 0.2], [-3.3, -3.0, 0.12], [0.55, -3.22, 0.15], [3.35, -2.6, 0.24], [3.75, -2.35, 0.13], [3.9, 2.95, 0.12]] as const) {
    out.push({ surface: "fieldstone", geometry: put(ball(size, [1.25, 0.75, 1], 0.18, 2), [x, size * 0.35, z], [0, x * 5, 0]) });
  }
  const tufts: Drawn["geometry"][] = [];
  for (let i = 0; i < 330; i++) {
    const [x, z] = [(random() * 2 - 1) * (LONG - 0.08), (random() * 2 - 1) * (DEEP - 0.08)];
    const q = Math.hypot(x / (A + 0.45), z / (B + 0.95));
    if (q < 1 || Math.abs(z) < 0.72) continue;
    tufts.push(put(tuft(z < 0 ? 0.14 + 0.14 * random() : 0.1 + 0.07 * random(), 8, i), [x, 0, z]));
  }
  out.push({ surface: "grass", geometry: merged(tufts) });
  return out;
}

function body(): BodyBox[] {
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, ...states: string[]): BodyBox => ({
    at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
    size: [x1 - x0, y1 - y0, z1 - z0],
    ...(states.length ? { in: states } : {}),
  });
  const out: BodyBox[] = [];
  // The ground round it, and its bottom.
  for (const s of [1, -1]) {
    out.push(s === 1 ? box(A, LONG, -0.8, 0, -DEEP, DEEP) : box(-LONG, -A, -0.8, 0, -DEEP, DEEP));
    out.push(s === 1 ? box(-A, A, -0.8, 0, B, DEEP) : box(-A, A, -0.8, 0, -DEEP, -B));
    for (const t of [1, -1]) out.push(box(s === 1 ? 2.6 : -A, s === 1 ? A : -2.6, -0.8, 0, t === 1 ? 1.45 : -B, t === 1 ? B : -1.45));
  }
  out.push(box(-A, A, -0.8, -0.6, -B, B));
  // Nobody wades in while there is water: it holds her off, higher than she jumps, from the lips too.
  for (const [state, high] of [["still", 1.25], ["mouth", 1.9]] as const) {
    for (const [x, z] of [[3.35, 0.7], [2.75, 1.3], [1.6, 1.85]] as const) out.push(box(-x, x, -0.6, high, -z, z, state));
  }
  out.push(box(-1.5, 1.5, 0, 0.5, -2.75, -1.75, "mouth"), box(-2.4, 2.4, 0, 0.2, -2.6, -1.3, "mouth"));
  out.push(box(-1.5, 1.5, 0, 0.36, 1.75, 2.7, "mouth"), box(-2.4, 2.4, 0, 0.16, 1.3, 2.6, "mouth"));
  // Once it has opened: the way over, the sunken lips, what slid in on both sides, and the puddles' bottom.
  out.push(box(-A, A, -0.6, 0, -0.95, 0.95, "open"), box(0.5, 2.6, -0.6, -0.02, -B, -0.95, "open"), box(-2.6, -0.6, -0.6, -0.02, 0.95, B, "open"), box(-A, A, -0.6, -0.3, -B, B, "open"));
  out.push(box(-2.7, 2.7, -0.6, 0.04, -2.45, -1.6, "open"), box(-2.7, 2.7, -0.6, -0.02, 1.6, B, "open"));
  return out;
}

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;
/** What waits under the pond's bed and banks until it opens. */
const WAITING = { strip: { at: [0, -0.5, 0] }, "slide-near": { at: [0, -0.72, 1.1] }, "slide-far": { at: [0, -0.72, -1.1] } } as const;

const openingPond: MadeThing = {
  id: "opening-pond",
  name: "Pond that opens a way over",
  category: "terrain",
  settings: ["water", "village", "road"],
  draw: pond,
  states: {
    still: {
      label: "Still",
      seconds: 1.6,
      parts: { ...WAITING, "lip-near": { at: [0, 0, 0.2], scale: [1, FLAT, 1] }, "lip-far": { at: [0, 0, -0.2], scale: [1, FLAT, 1] } },
    },
    mouth: {
      label: "Banks risen like lips",
      seconds: 1.6,
      parts: { ...WAITING, reeds: { at: [0, 0.4, 0.1], turn: [0.16, 0, 0], about: [0, 0, -2.3] } },
    },
    open: {
      label: "Opened",
      seconds: 2.4,
      parts: {
        water: { at: [0, -0.04, 0] },
        "lip-near": { at: [0, -0.13, 0.02], scale: [1, 0.34, 1] },
        "lip-far": { at: [0, -0.14, -0.02], scale: [1, 0.36, 1] },
        reeds: { at: [0, -0.1, 0.1], turn: [-0.3, 0, 0.12], about: [0, 0, -2.3] },
      },
    },
  },
  body: body(),
  references: [
    { title: "SUK127 147", maker: "Armas Otto Väisänen", year: "1912", collection: "Finnish Heritage Agency, on Wikimedia Commons", url: commons("SUK127_147.jpg"), licence: "CC BY-SA 4.0", took: "Dark still water just under a low bank, with field stones lying along the far side" },
    { title: "Sika küla 2023", maker: "Minnekon", year: "2023", collection: "Wikimedia Commons", url: commons("Sika_k%C3%BCla_2023.jpg"), licence: "CC BY-SA 4.0", took: "A small village pond's shape, with grass right down to the water" },
    { title: "Juba küla, Võrumaa - panoramio", maker: "urmasr", year: "2011", collection: "Wikimedia Commons", url: commons("Juba_k%C3%BCla,_V%C3%B5rumaa_-_panoramio.jpg"), licence: "CC BY 3.0", took: "A pond nearly empty: steep dark mud under the turf, and the last water low in the middle" },
    { title: "Tarvastu paistiik udusel Kolletamispäeval.", maker: "Olemiku", year: "2013", collection: "Wikimedia Commons", url: commons("Tarvastu_paistiik_udusel_Kolletamisp%C3%A4eval..JPG"), licence: "CC BY-SA 3.0", took: "Reeds and bulrushes in clumps on the bank, with gaps between them" },
  ],
  changed: "Much smaller than the ponds photographed, with its reeds at the back only, so that they hide nobody.",
  guessed: "That its banks rise and lean in like lips, how they give way, and the way over they leave. No picture shows it. The measures.",
};

export default [openingPond];
