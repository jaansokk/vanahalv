// A village fiddle with its bow, and a worn pack of cards.

import { CatmullRomCurve3, Matrix4, Vector3, type BufferGeometry } from "three";
import type { MadeThing } from "../contract";
import { circle, cut, put, rod, smooth, type Drawn, type V2, type V3 } from "../kit";
import { oval, slab, sweep } from "./cart";
import { loft } from "./iron";

// The fiddle.

/** From standing along y with its front to +z, to lying on its back along x, its head to +x. */
const LAID = new Matrix4().makeBasis(new Vector3(0, 0, 1), new Vector3(1, 0, 0), new Vector3(0, 1, 0));
const lie = (g: BufferGeometry): BufferGeometry => g.applyMatrix4(LAID);

/** Half of the body's outline, from its tail to where the neck goes in: how far along and how wide, with the two corners of its waist. */
const DRAWN: readonly V2[] = [
  [0, 0], [0.002, 0.03], [0.012, 0.064], [0.036, 0.096], [0.07, 0.112], [0.105, 0.112], [0.135, 0.101], [0.153, 0.093], [0.16, 0.096],
  [0.168, 0.08], [0.188, 0.066], [0.21, 0.062], [0.232, 0.066], [0.248, 0.076], [0.256, 0.087], [0.264, 0.083], [0.285, 0.09], [0.312, 0.091], [0.34, 0.082], [0.362, 0.062], [0.376, 0.034], [0.38, 0],
];
/** The same as curves between the corners. */
const HALF: readonly V2[] = [[0, 8], [8, 14], [14, 21]].flatMap(([a, b]) => {
  const curve = new CatmullRomCurve3(DRAWN.slice(a, b! + 1).map(([l, w]) => new Vector3(l, w, 0)), false, "centripetal");
  const n = (b! - a!) * 2;
  return Array.from({ length: b === 21 ? n + 1 : n }, (_, i): V2 => {
    const p = curve.getPoint(i / n);
    return [p.x, Math.max(0, p.y)];
  });
});
const BODY = { from: -0.29, long: 0.38, rib: 0.038, arch: 0.017 };

/** The body's outline drawn in by `inset`, from 0 to 1, towards its middle line, at height `z`. */
function outline(inset: number, z: number, out = 0): V3[] {
  const mid = BODY.long / 2;
  const at = ([l, w]: V2, s: number): V3 => {
    const k = 1 - inset;
    return [s * (w * k + (w > 0 ? out : 0)), BODY.from + mid + (l - mid) * (1 - inset * 0.62) + Math.sign(l - mid) * out, z];
  };
  return [...HALF.map((p) => at(p, 1)), ...HALF.slice(1, -1).reverse().map((p) => at(p, -1))];
}

/** How its belly rises from its edge to the middle: how far in, how high, and how far it stands out over the ribs. */
const EDGE = 0.005;
const RISE: readonly V3[] = [[0, 0, 0.0035], [0, EDGE, 0.0035], [0.06, EDGE + BODY.arch * 0.24, 0], [0.2, EDGE + BODY.arch * 0.62, 0], [0.42, EDGE + BODY.arch * 0.9, 0], [0.72, EDGE + BODY.arch, 0]];

/** How high the belly is over its ribs, `across` from its middle line and `l` along the body. */
function belly(across: number, l: number): number {
  const mid = BODY.long / 2;
  const wide = (k: number) => {
    const at = mid + (l - mid) / (1 - k * 0.62);
    const i = HALF.findIndex(([a], j) => j > 0 && a >= at);
    if (i < 1) return 0;
    const [[a, v], [b, w]] = [HALF[i - 1]!, HALF[i]!];
    return (v + ((w - v) * (at - a)) / Math.max(1e-6, b - a)) * (1 - k);
  };
  let k = 0;
  while (k < 0.72 && wide(k + 0.01) > Math.abs(across)) k += 0.01;
  const j = Math.max(2, RISE.findIndex(([a], n) => n > 1 && a >= Math.min(k, 0.72)));
  const [[a, v], [b, w]] = [RISE[j - 1]!, RISE[j]!];
  return v + ((w - v) * (k - a)) / Math.max(1e-6, b - a);
}

function fiddle(): Drawn[] {
  const { rib, arch } = BODY;
  const out: Drawn[] = [];
  // Its back and belly stand out a little over its ribs, and rise to the middle.
  const edge = EDGE;
  const base = 0.009;
  out.push({ surface: "varnish", geometry: loft(RISE.map(([k, z, o]) => outline(k, base - Math.min(z, EDGE + (z - EDGE) * 0.2), o)), 0.7) });
  out.push({ surface: "varnish", geometry: loft([outline(0, base - 0.001), outline(0, base + rib + 0.001)], 0.8) });
  const top = base + rib;
  out.push({ surface: "varnish", geometry: loft(RISE.map(([k, z, o]) => outline(k, top + z, o)), 0.7) });
  // The holes in its belly.
  for (const s of [1, -1]) {
    const line: V2[] = [[0.031, 0.143], [0.04, 0.137], [0.043, 0.147], [0.04, 0.164], [0.043, 0.182], [0.05, 0.196], [0.052, 0.208], [0.044, 0.212]];
    out.push({ surface: "dark", geometry: sweep(line.map(([x, l]): V3 => [s * x, BODY.from + l, top + belly(x, l) - 0.0014]), (t) => oval(0.0026 + 0.0022 * Math.abs(t * 2 - 1) ** 4, 0.0026 + 0.0022 * Math.abs(t * 2 - 1) ** 4, 6), [0, 0, 1], { steps: 26, crease: 3 }) });
  }
  // The bridge, the tailpiece, the neck with its dark fingerboard, and four strings over them.
  const at = (l: number) => BODY.from + l;
  const [bridge, nut] = [at(0.177), at(0.38) + 0.142];
  const high = top + edge + arch + 0.034;
  const feet: V2[] = [[-0.022, 0], [-0.012, 0], [-0.008, 0.008], [0.008, 0.008], [0.012, 0], [0.022, 0], [0.023, 0.012], [0.02, 0.028], [0, 0.0345], [-0.02, 0.028], [-0.023, 0.012]];
  out.push({ surface: "woodPale", geometry: put(cut(feet, 0.006, [], 0.001), [0, bridge, top + edge + arch - 0.002], [Math.PI / 2, 0, 0]) });
  out.push({ surface: "woodCharred", geometry: loft([[at(0.012), 0.009, top + 0.013], [at(0.03), 0.011, top + 0.019], [at(0.1), 0.019, top + 0.037], [at(0.118), 0.02, top + 0.041]].map(([y, w, z]) => slab(w! * 2, 0.008, 0.002).map(([a, b]): V3 => [a, y!, z! + b])), 0.5) });
  out.push({ surface: "woodCharred", geometry: rod([0, at(-0.008), top - 0.012], [0, at(0.004), top - 0.012], 0.006, 0.006, 8) });
  out.push({ surface: "leatherBlack", geometry: sweep([[0, at(-0.007), top - 0.012], [0, at(-0.007), top + 0.006], [0, at(0.014), top + 0.013]], slab(0.008, 0.003, 0.0005), [1, 0, 0], { steps: 8 }) });
  const neck: V3[] = [[0, at(0.372), top - 0.014], [0, at(0.4), top - 0.002], [0, at(0.45), top + 0.004], [0, nut, top + 0.006], [0, nut + 0.03, top + 0.001], [0, nut + 0.075, top - 0.01]];
  out.push({ surface: "varnish", geometry: sweep(neck, (t) => oval(0.0165 - 0.002 * t, t < 0.12 ? 0.03 - 0.1 * t : 0.0155, 12), [1, 0, 0], { steps: 22, crease: 1.2 }) });
  const board = (y: number): number => high - 0.0055 - ((y - bridge) / (nut - bridge)) * (high - 0.0055 - (top + 0.0265));
  out.push({ surface: "woodCharred", geometry: loft([at(0.245), nut].map((y, i) => {
    const w = i ? 0.0125 : 0.021;
    const z = board(y) - 0.004;
    return [[-w, -0.009], [w, -0.009], [w, -0.002], [w * 0.5, 0.0015], [0, 0.0025], [-w * 0.5, 0.0015], [-w, -0.002]].map(([a, b]): V3 => [a!, y, z + b!]);
  }), 0.4) });
  for (const x of [-1.5, -0.5, 0.5, 1.5]) {
    const over = high - 0.0025 * Math.abs(x) - 0.0005;
    out.push({ surface: "ironBright", geometry: rod([x * 0.0075, at(0.115), top + 0.045], [x * 0.0115, bridge, over], 0.0011, 0.0011, 4) });
    out.push({ surface: "ironBright", geometry: rod([x * 0.0115, bridge, over], [x * 0.0055, nut + 0.004, top + 0.0275], 0.0011, 0.0011, 4) });
    out.push({ surface: "ironBright", geometry: rod([x * 0.0055, nut + 0.004, top + 0.0275], [x * 0.003, nut + 0.05 + 0.01 * x, top + 0.008], 0.001, 0.001, 4) });
  }
  // The head: a box for the pegs, and a scroll, turned back on itself.
  const head: V3[] = Array.from({ length: 22 }, (_, i): V3 => {
    const a = -0.5 + (i / 21) * Math.PI * 3.3;
    const r = 0.024 - 0.0165 * (i / 21);
    return [0, nut + 0.092 + Math.sin(a) * r, top + 0.004 - Math.cos(a) * r];
  });
  out.push({ surface: "varnish", geometry: sweep(head, (t) => slab(0.024 + 0.014 * t, 0.013 - 0.004 * t, 0.002), [1, 0, 0], { steps: 44 }) });
  for (const [k, s] of [[0.014, 1], [0.03, -1], [0.046, 1], [0.062, -1]] as const) {
    const z = top + 0.004 - k * 0.12;
    out.push({ surface: "woodCharred", geometry: rod([-s * 0.018, nut + k, z], [s * 0.034, nut + k, z], 0.0035, 0.0045, 7) });
    out.push({ surface: "woodCharred", geometry: put(loft([[0, 0.004, 0.004], [0.005, 0.012, 0.0045], [0.015, 0.0135, 0.0045], [0.021, 0.008, 0.003]].map(([x, a, b]) => oval(a!, b!, 8).map(([u, v]): V3 => [s * x!, u, v])), 1), [s * 0.033, nut + k, z], [k * 40, 0, 0]) });
  }
  for (const d of out) lie(d.geometry);
  out.push(...bow());
  return out;
}

/** The bow, laid over the fiddle: on the fingerboard's edge and on the belly's. The stick curves in towards the hair, and a block holds the hair off it. */
function bow(): Drawn[] {
  const long = 0.73;
  const out: Drawn[] = [];
  const stick: V3[] = [[0, 0, 0.026], [0.1, 0, 0.0255], [0.3, 0, 0.0165], [0.5, 0, 0.0155], [0.66, 0, 0.0225], [0.718, 0, 0.03]];
  out.push({ surface: "woodDark", geometry: sweep(stick, (t) => oval(0.0062 - 0.0018 * t, 0.0062 - 0.0018 * t, 8), [0, 1, 0], { steps: 24, crease: 1.2 }) });
  // Its tip turns down to the hair.
  out.push({ surface: "woodDark", geometry: loft([[0.03, 0.0052, 0], [0.018, 0.007, 0.006], [0.004, 0.0085, 0.01], [0, 0.0075, 0.01]].map(([z, l, x]) => slab(l! * 2, 0.0095, 0.002).map(([a, b]): V3 => [0.716 + x! + a, b, z!]))) });
  out.push({ surface: "woodCharred", geometry: loft([[0.001, 0.027], [0.011, 0.026], [0.0215, 0.02]].map(([z, l]) => slab(l! * 2, 0.0125, 0.002).map(([a, b]): V3 => [0.062 + a, b, z!]))) });
  out.push({ surface: "bone", geometry: rod([-0.012, 0, 0.026], [0.003, 0, 0.026], 0.0062, 0.0062, 8) });
  out.push({ surface: "linen", geometry: sweep([[0.05, 0, 0.0025], [0.722, 0, 0.003]], slab(0.0105, 0.0022, 0.0004), [0, 1, 0], { steps: 2 }) });
  // On its side, hair to the strings, crossing them at a slant.
  const place = new Matrix4().makeRotationY(0.115).setPosition(new Vector3(-0.385, 0.0785, 0.062)).multiply(new Matrix4().makeRotationZ(0.012)).multiply(new Matrix4().makeRotationX(-Math.PI / 2 - 0.12)).multiply(new Matrix4().makeTranslation((long - 0.73) / 2, 0, -0.012));
  for (const d of out) d.geometry.applyMatrix4(place);
  return out;
}

// The cards.

const CARD = { w: 0.09, h: 0.13, t: 0.0016 };
type Suit = "heart" | "diamond" | "spade" | "club";
const RED = new Set<Suit>(["heart", "diamond"]);

/** A card's outline, its corners worn round. */
const corners = (w: number, h: number, r: number): V2[] => [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([sx, sy, q]) => [0, 1, 2, 3].map((i): V2 => {
  const a = ((q! + i / 3) * Math.PI) / 2;
  return [sx! * (w / 2 - r) + Math.cos(a) * r, sy! * (h / 2 - r) + Math.sin(a) * r];
}));

/** A suit's sign, about a metre high, for scaling down. */
function sign(suit: Suit): V2[][] {
  if (suit === "diamond") return [[[0, 0.56], [-0.4, 0], [0, -0.56], [0.4, 0]]];
  const heart = Array.from({ length: 26 }, (_, i): V2 => {
    const a = (i / 26) * Math.PI * 2;
    return [-(16 * Math.sin(a) ** 3) / 32, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2) / 31];
  });
  if (suit === "heart") return [heart];
  const stem: V2[] = [[0.055, 0], [0.07, -0.25], [0.2, -0.5], [-0.2, -0.5], [-0.07, -0.25], [-0.055, 0]];
  if (suit === "spade") return [heart.map(([x, y]): V2 => [-x, -y * 0.86 + 0.08]), stem];
  return [circle(0.23, 12, 0.23, 0, 0.28), circle(0.23, 12, 0.23, 0.25, -0.08), circle(0.23, 12, 0.23, -0.25, -0.08), circle(0.1, 8), stem];
}

/** Where a card's signs stand, across and along, from -1 to 1. */
const SPOTS: Record<number, readonly V2[]> = {
  1: [[0, 0]],
  2: [[0, 0.7], [0, -0.7]],
  3: [[0, 0.7], [0, 0], [0, -0.7]],
  4: [[-0.5, 0.65], [0.5, 0.65], [-0.5, -0.65], [0.5, -0.65]],
  5: [[-0.5, 0.65], [0.5, 0.65], [0, 0], [-0.5, -0.65], [0.5, -0.65]],
  6: [[-0.5, 0.65], [0.5, 0.65], [-0.5, 0], [0.5, 0], [-0.5, -0.65], [0.5, -0.65]],
};

interface Card {
  x: number;
  z: number;
  /** The way its top points: 0 away from the viewer, to -z. */
  turn?: number;
  /** Its underside's height. */
  y: number;
  face?: readonly [Suit, number];
  tilt?: number;
}

/** One card, lying flat: its face up with its signs, or its back. A worn card isn't quite flat. */
function card({ x, z, turn = 0, y, face, tilt = 0 }: Card): Drawn[] {
  const { w, h, t } = CARD;
  const lay = (g: BufferGeometry, up: number) => put(put(g, [0, 0, 0], [-Math.PI / 2, 0, 0]), [x, y + up, z], [0, turn, tilt]);
  const out: Drawn[] = [
    { surface: "paper", geometry: lay(cut(corners(w, h, 0.008), t * 0.7), t * 0.35) },
    { surface: face ? "paper" : "cardBack", geometry: lay(cut(corners(face ? w : w - 0.004, face ? h : h - 0.004, 0.007), t * 0.4), t * 0.8) },
  ];
  if (!face) return out;
  const [suit, n] = face;
  const size = n === 1 ? 0.052 : 0.0285;
  for (const [u, v] of SPOTS[n]!) for (const part of sign(suit)) {
    // The lower half stands on its head.
    const k = v < 0 ? -size : size;
    out.push({ surface: RED.has(suit) ? "cardRed" : "ink", geometry: lay(cut(part.map(([a, b]): V2 => [a * k + u * w * 0.5, b * k + v * h * 0.5]), 0.0012), t + 0.0005) });
  }
  return out;
}

/** A pack, squared up by hand, so its edges don't lie true. */
function pack(x: number, z: number, layers: number, seed: number, turn = 0): Drawn[] {
  const each = 0.0026;
  return Array.from({ length: layers }, (_, i): Drawn => {
    const n = (k: number) => smooth(i * 0.8 + seed, k * 3.3, seed) - 0.5;
    return { surface: "paper", geometry: put(put(cut(corners(CARD.w, CARD.h, 0.008), each * 0.86), [0, 0, 0], [-Math.PI / 2, 0, 0]), [x + n(1) * 0.007, each * (i + 0.5), z + n(2) * 0.007], [0, turn + n(3) * 0.12, 0]) };
  });
}

function cards(): Drawn[] {
  const own = (drawn: Drawn[], part: string) => drawn.map((d) => ({ ...d, part }));
  const top = 13 * 0.0026;
  const out: Drawn[] = [
    ...own(pack(0, 0, 13, 2), "pack"),
    ...own(card({ x: 0.004, z: 0.002, y: top, turn: 0.1 }), "pack"),
    ...own(card({ x: -0.007, z: 0.006, y: top + CARD.t, turn: 0.3, face: ["heart", 5] }), "pack"),
  ];
  // Dealt: a hand before each of four players, and in the middle the pile, with what has been played beside it.
  const dealt: Drawn[] = [...pack(-0.075, -0.005, 7, 5, 0.12), ...card({ x: -0.075, z: -0.005, y: 7 * 0.0026, turn: 0.16 })];
  dealt.push(...card({ x: 0.075, z: -0.02, y: 0, turn: 0.35, face: ["spade", 6] }), ...card({ x: 0.1, z: 0.015, y: CARD.t + 0.0012, turn: -0.3, face: ["diamond", 1] }));
  const hand = (x: number, z: number, turn: number, faces: (Card["face"] | undefined)[]) => faces.forEach((face, i) => {
    // Fanned about a point below their feet.
    const a = turn - (i - (faces.length - 1) / 2) * 0.24;
    const r = 0.13;
    dealt.push(...card({ x: x - Math.sin(a) * r + Math.sin(turn) * r, z: z - Math.cos(a) * r + Math.cos(turn) * r, y: i * (CARD.t + 0.0012), turn: a, ...(face ? { face } : {}) }));
  });
  hand(0, 0.21, 0, [["club", 4], ["heart", 6], ["spade", 3], ["heart", 1], ["club", 5]]);
  hand(0.01, -0.215, Math.PI, [undefined, undefined, undefined, undefined, undefined]);
  hand(-0.3, 0.02, -Math.PI / 2, [undefined, undefined, undefined, undefined, undefined]);
  hand(0.3, -0.01, Math.PI / 2, [undefined, undefined, undefined, undefined]);
  out.push(...own(dealt, "dealt"));
  return out;
}

const ERM = "Eesti Rahva Muuseum";
const things: MadeThing[] = [
  {
    id: "fiddle",
    name: "Fiddle and bow",
    category: "prop",
    settings: ["house", "village"],
    carry: true,
    draw: fiddle,
    body: [{ at: [0, 0.05, 0], size: [0.72, 0.1, 0.23] }],
    hands: { l: [0.16, 0.035, 0.01], r: [-0.17, 0.03, -0.085] },
    references: [
      { title: "Viiul, poognaga, ERM 14341/ab", maker: "maker not stated", year: "undated", collection: ERM, url: "https://www.muis.ee/museaalview/655830", licence: "public domain", took: "The shape, the worn brown wood, and the bow laid on top" },
      { title: "Viiul, poognaga, ERM A 637:80/ab", maker: "maker not stated", year: "undated", collection: ERM, url: "https://www.muis.ee/museaalview/489926", licence: "public domain", took: "The tailpiece, the fingerboard, the pegs and the bow's black block" },
    ],
    changed: "About a tenth larger than life. The strings, the bow and the holes in the belly are thicker, so that they show.",
    guessed: "The bridge, which both have lost. The measures.",
  },
  {
    id: "playing-cards",
    name: "Playing cards",
    category: "prop",
    settings: ["house"],
    carry: true,
    draw: cards,
    states: {
      pack: { label: "A pack", parts: { dealt: { hidden: true } } },
      dealt: { label: "Dealt on a table", parts: { pack: { hidden: true } } },
    },
    body: [{ at: [0, 0.02, 0], size: [0.11, 0.04, 0.15] }],
    hands: { l: [0.055, 0.016, 0], r: [-0.055, 0.016, 0] },
    references: [
      { title: "Mängukaardid, AM _ 14317:3 K 2920", maker: "maker not stated", year: "1941–1944", collection: "Eesti Ajaloomuuseum", url: "https://www.muis.ee/museaalview/2344905", licence: "CC BY 4.0", took: "Yellowed card with corners worn round, plain backs, and how red and black look on it" },
    ],
    changed: "Larger than life, 9 by 13 cm, with large signs and no letters, numbers or picture cards. Fewer cards than a whole pack.",
    guessed: "The dull red of the backs, and how the cards lie when they are dealt.",
  },
];

export default things;
