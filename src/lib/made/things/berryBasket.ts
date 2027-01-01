// A small berry basket of split wood, as a child hangs in the crook of her arm. Its broad splints and
// its berries are larger than life, so that it reads as a basket with berries from as far as a level is
// seen. Its handle goes over it across x, so whoever's arm it is on is along x.

import { hash3 } from "../../random";
import type { MadeState, MadeThing, PartPose } from "../contract";
import { toned } from "../growing";
import { ball, bent, merged, put, sheet, smooth, turned, type Drawn, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";

const TURN = Math.PI * 2;
/** Half its length and its width, at its rim and on the ground, and how square its corners are there. */
const RIM = { long: 0.127, wide: 0.09, square: 3 } as const;
const BASE = { long: 0.102, wide: 0.068, square: 5 } as const;
/** How high its rim is, and the top of its handle: what hangs it is under that. */
const DEEP = 0.124;
export const HANDLE = 0.25;
/** How many splints stand up round it, and how many go round it one over the other. */
const [UPRIGHTS, ROWS] = [16, 4];

const mix = (a: number, b: number, u: number) => a + (b - a) * u;

/** A point of its side, `t` of the way up and at an angle, `out` of its wall. Its corners are round, the rounder the higher. */
function wall(t: number, a: number, out = 0): V3 {
  const [long, wide, n] = [mix(BASE.long, RIM.long, t), mix(BASE.wide, RIM.wide, t), mix(BASE.square, RIM.square, t)];
  const [c, s] = [Math.cos(a), Math.sin(a)];
  // Nothing woven by hand is quite true.
  const true_ = 1 + 0.025 * (smooth(c * 1.6 + 4, s * 1.6, t * 1.5) - 0.5);
  const r = (Math.abs(c / long) ** n + Math.abs(s / wide) ** n) ** (-1 / n) * true_ + out;
  return [c * r, 0.004 + t * (DEEP - 0.004) + 0.006 * (smooth(c + 3, s + 7, 1) - 0.5) * t, s * r];
}

/** The angles at which its uprights stand, as far from each other as they are wide, wherever its corners are. */
const STANDS: readonly number[] = (() => {
  const n = 720;
  const far = [0];
  for (let i = 1; i <= n; i++) {
    const [p, q] = [wall(0.6, ((i - 1) / n) * TURN), wall(0.6, (i / n) * TURN)];
    far.push(far[i - 1]! + Math.hypot(q[0] - p[0], q[2] - p[2]));
  }
  // One stands in the middle of each long side, where the handle goes down by it.
  return Array.from({ length: UPRIGHTS * 4 + 1 }, (_, i) => {
    const to = (far[n]! * i) / (UPRIGHTS * 4);
    const at = Math.max(1, far.findIndex((f) => f >= to));
    return i === 0 ? 0 : ((at - 1 + (to - far[at - 1]!) / (far[at]! - far[at - 1]!)) / n) * TURN;
  });
})();
/** The angle so many uprights round it, in between them too. */
const round = (upright: number): number => {
  const i = ((upright * 4) % (UPRIGHTS * 4) + UPRIGHTS * 4) % (UPRIGHTS * 4);
  const k = Math.floor(i);
  return mix(STANDS[k]!, STANDS[k + 1]!, i - k);
};

/** How far a splint stands out as it goes over one and under the next. */
const OVER = 0.0036;
/** Fresh split wood, each splint lighter or darker than the next. */
const pale = (i: number, j: number) => 1.75 * (0.78 + 0.44 * hash3(i, j, 11));

function splints(): Drawn[] {
  const pieces = [];
  for (let k = 0; k < ROWS; k++) {
    const [from, to] = [0.03 + (0.9 * k) / ROWS, 0.03 + (0.9 * (k + 0.93)) / ROWS];
    // Round it once, over one upright and under the next, and the row above the other way about.
    const row = sheet(UPRIGHTS * 4, 2, (u, v) => {
      const at = u * UPRIGHTS;
      return wall(mix(from, to, v), round(at), OVER * Math.cos((at + k) * Math.PI) + 0.0012 * Math.sin(v * Math.PI));
    });
    pieces.push(toned(row, pale(k, 0)));
  }
  for (let i = 0; i < UPRIGHTS; i++) {
    pieces.push(toned(sheet(2, ROWS * 3, (u, v) => wall(v, round(i + (u - 0.5) * 0.84), -OVER * Math.cos((i + v * ROWS / 0.9 - 0.5) * Math.PI) + 0.001 * Math.sin(u * Math.PI))), pale(i, 1)));
  }
  // Its inside, which no light comes through, and its bottom.
  pieces.push(toned(sheet(UPRIGHTS * 2, 3, (u, v) => wall(v, round(u * UPRIGHTS), -0.007), { flip: true }), 0.75));
  pieces.push(toned(sheet(UPRIGHTS * 2, 2, (u, v) => { const [x, y, z] = wall(0, round(u * UPRIGHTS), 0); return [x * v, y, z * v]; }), 0.8));
  // A splint laid round its rim, inside and out, and bound over.
  const rim = (out: number, flip = false) => sheet(UPRIGHTS * 3, 1, (u, v) => wall(mix(0.86, 1.03, v), round(u * UPRIGHTS), out), { flip });
  const top = sheet(UPRIGHTS * 3, 1, (u, v) => wall(1.03, round(u * UPRIGHTS), mix(0.0062, -0.0095, v)));
  pieces.push(toned(merged([rim(0.0062), rim(-0.0095, true), top]), 1.55));
  return pieces.map((geometry) => ({ surface: "splint" as const, geometry }));
}

/** A split branch bent over it, its round back out: down outside the rim, and in under the splints. */
function handle(): Drawn {
  const side = RIM.wide;
  const top = HANDLE - 0.0075;
  const half = (s: 1 | -1): V3[] => [[0, 0.045, s * (side + 0.001)], [0, 0.085, s * (side + 0.008)], [0, DEEP + 0.012, s * (side + 0.008)], [0, HANDLE - 0.062, s * (side - 0.002)], [0, HANDLE - 0.022, s * (side - 0.026)]];
  const g = bent([...half(-1), [0, top, 0], ...half(1).reverse()], (t) => 0.0078 - 0.0016 * Math.abs(2 * t - 1), 7, 28);
  return { surface: "woodVessel", geometry: toned(g, 1.12) };
}

/** Where something lies in it, `k` of the way from its middle to its side at an angle: heaped `high` over `level`. */
const heaped = (k: number, a: number, level: number, high: number): V3 => {
  const t = level / DEEP;
  const [x, , z] = wall(Math.min(1, t), a, -0.017);
  return [x * k, level + high * (1 - k * k), z * k];
};
const GOLDEN = 2.39996;

/** Berries of two kinds, here more of the one and there of the other, and the dark between them. */
function berries(part: string, n: number, level: number, high: number, seed: number): Drawn[] {
  const kinds = new Map<SurfaceId, Drawn["geometry"][]>();
  for (let i = 0; i < n; i++) {
    const p = heaped(Math.sqrt((i + 0.4) / n), i * GOLDEN, level, high);
    const red = smooth(p[0] * 21 + seed, 2, p[2] * 21 + seed) > 0.5;
    const r = 0.0148 * (0.9 + 0.22 * hash3(i, seed, 3));
    // The mark of the flower is a dark spot on top.
    const g = toned(ball(r, [1, 0.94, 1], 0, 1), (_x, y) => (y > r * 0.85 ? 0.6 : 1));
    toned(g, (red ? 1.1 : 0.95) * (0.85 + 0.3 * hash3(i, seed, 8)));
    const surface: SurfaceId = red ? "berryRed" : "berryBlue";
    kinds.set(surface, [...(kinds.get(surface) ?? []), put(g, p, [0.7 * (hash3(i, 1, seed) - 0.5), 0, 0.7 * (hash3(i, 2, seed) - 0.5)])]);
  }
  const under = sheet(20, 3, (u, v) => { const [x, y, z] = heaped(Math.max(0.01, v) * 1.12, u * TURN, level, high); return [x, y - 0.006, z]; }, { flip: true });
  return [...[...kinds].map(([surface, all]) => ({ surface, part, geometry: merged(all) })), { surface: "berryBlue", part, geometry: toned(under, 0.3) }];
}

/** How the berries lie in it, half full and full. */
const HALF = { level: 0.08, high: 0.016 } as const;
const FULL = { level: 0.112, high: 0.036 } as const;

/** How high the gold is heaped over the berries' edge: well over the rim, so that it shows from afar and from the side. */
const GOLD_HIGH = 0.072;
/** Coins on the full basket's berries, a heap of them out to its sides, with berries still between them there. */
function coins(): Drawn {
  const n = 46;
  const pieces = Array.from({ length: n }, (_, i) => {
    const k = 0.93 * Math.sqrt((i + 0.3) / n);
    const [x, y, z] = heaped(k, i * GOLDEN + 0.7, FULL.level, GOLD_HIGH);
    const tilt = (j: number) => (hash3(i, j, 5) - 0.5) * 0.9;
    // Nobody sees them from below.
    const g = turned([[0.022, 0], [0.022, 0.005], [0, 0.005]], 9);
    return toned(put(g, [x, y + 0.008 + 0.004 * hash3(i, 4, 2), z], [tilt(1) + z * 9, 0, tilt(2) - x * 8]), 0.8 + 0.5 * hash3(i, 3, 3));
  });
  // What they lie on: more of them, too deep down to be told apart.
  const under = sheet(16, 4, (u, v) => { const [x, y, z] = heaped(Math.max(0.01, v) * 0.93, u * TURN, FULL.level, GOLD_HIGH); return [x, y, z]; }, { flip: true });
  return { surface: "gold", part: "coins", geometry: merged([...pieces, toned(under, 0.55)]) };
}

const PARTS = ["half", "full", "coins"] as const;
const shows = (label: string, ...shown: readonly (typeof PARTS)[number][]): MadeState => ({ label, parts: Object.fromEntries(PARTS.filter((p) => !shown.includes(p)).map((p): [string, PartPose] => [p, { hidden: true }])), seconds: 0.25 });

const berryBasket: MadeThing = {
  id: "berry-basket",
  name: "Child's berry basket",
  category: "prop",
  settings: ["forest", "house", "field", "road"],
  draw: () => [...splints(), handle(), ...berries("half", 38, HALF.level, HALF.high, 4), ...berries("full", 50, FULL.level, FULL.high, 7), coins()],
  states: {
    "half-full": shows("Half full of berries", "half"),
    full: shows("Full of berries", "full"),
    gold: shows("Heaped with gold coins", "full", "coins"),
    empty: shows("Empty"),
    // The same, once whoever carried it on her arm has set it down.
    "half-full-down": shows("Half full, set down", "half"),
    "full-down": shows("Full, set down", "full"),
  },
  // Its bowl, with what is heaped in it, and its handle.
  body: [{ at: [0, 0.07, 0], size: [2 * RIM.long + 0.012, 0.14, 2 * RIM.wide + 0.012] }, { at: [0, HANDLE / 2, 0], size: [0.03, HANDLE, 2 * RIM.wide + 0.032] }],
  references: [
    { title: "Petseri laat, setu naine laastukorvidega (TLM Fn 10612:324)", maker: "Carl Sarap", year: "1936", collection: "Tallinna Linnamuuseum", url: "https://www.muis.ee/museaalview/4367276", licence: "CC BY 4.0", took: "The large plain check of broad, pale splints, which tells a Seto woman's baskets from afar" },
    { title: "marjakorv (ERM A 595:5)", maker: "maker not stated", year: "undated", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/472054", licence: "public domain", took: "A berry basket's form: a square bottom and a rounder rim, and one split branch for a handle, over its middle and down outside its long sides" },
    { title: "laastukorv (ERM A 600:79)", maker: "maker not stated", year: "about 1947", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/471161", licence: "public domain", took: "Its size, 18.5 cm by 13 cm at its bottom and 12.5 cm deep, for picking raspberries and strawberries, and the splint laid round its rim" },
  ],
  changed: "Its handle is higher than either basket's, so that a child's arm goes through it over the berries. The berries are nearly three times as large as real ones, and the coins larger than any that were in use, so that they show from afar.",
  guessed: "That a Seto child's berry basket was a small one of the kind sold in Petseri: the Seto berry basket in the museum's collection is woven of withes. The gold, in plain coins.",
};

export default [berryBasket];
