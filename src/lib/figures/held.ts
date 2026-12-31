// What a person has in their hands. A tool for one of their movements, as an axe for chopping or a
// shovel, goes from hand to hand, so both hands stay on the shaft however the arms swing. A stick of
// their own goes with them as they stand and walk, from the ground through the right hand. Each is
// part of their mesh and follows a joint of its own, laid each frame. While it isn't in use it is
// drawn as nothing. The front of their own shirt is no tool: the hands take it up where it hangs
// (./hang.ts), and what a level puts in it goes between their palms.

import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from "three";
import type { Rig } from "../gait";
import { coals, heaped } from "../made/things/fire";
import { toned } from "../made/growing";
import { ball, bent, box, cut, hewn, merged, put, rod, sheet, turned, uneven, type Drawn, type V2, type V3 } from "../made/kit";
import { hash3 } from "../random";
import type { Gathered } from "./hang";
import { heapOfBerries, towards, twig } from "./hatful";
import type { Move } from "./moves";
import { IN_HAND } from "./posture";
import type { Performer } from "./performer";
import { GATHERED, HELD, LOAD } from "./tables";

/** How thick a branch is `t` of the way along, with a swelling at each of its knots. */
const knotted = (r0: number, r1: number, knots: readonly number[], swell: number) => (t: number): number =>
  (r0 + (r1 - r0) * t) * (1 + knots.reduce((s, k) => s + swell * Math.exp(-(((t - k) / 0.025) ** 2)), 0));

/** A flat strap along a line, `wide` metres broad, lying on what is inside its curve. */
function strap(points: readonly V3[], wide: number): Drawn["geometry"] {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  return sheet(2, 40, (u, v): V3 => {
    const p = curve.getPointAt(v);
    return [p.x + (u - 0.5) * wide, p.y, p.z];
  }, { thick: 0.007, way: [0, 0, 1] });
}

/** How thick a full sack is along its length: heavy at the bottom, narrow over the shoulder. */
function sackAt(t: number): number {
  const at = [0.13, 0.225, 0.25, 0.225, 0.16, 0.1, 0.066, 0.05, 0.036];
  const x = t * (at.length - 1);
  const i = Math.min(at.length - 2, Math.floor(x));
  return at[i]! + (at[i + 1]! - at[i]!) * (x - i);
}

/** The shovel's pan, from the hand behind: where its back and its front are, and half its width. As the long fire shovel's (../made/things/fire.ts). */
const PAN = { back: 0.88, front: 1.205, wide: 0.1, high: 0.066 };

/** A soldier's rifle from the hand behind its trigger: how far its butt is behind that, and its muzzle and the point of its bayonet before it. */
export const RIFLE = { butt: 0.36, muzzle: 0.94, point: 1.27 };

/** The rifle: a straight stock nearly to the muzzle, a bolt with its knob, and a thin bayonet, all a little thicker than life. Its butt is towards +y and its top towards +z. */
const rifle = (): Drawn[] => {
  const { butt, muzzle, point } = RIFLE;
  const side: V2[] = [[0.052, butt - 0.004], [-0.062, butt], [-0.066, butt - 0.03], [-0.03, 0.12], [-0.024, 0.03], [-0.03, -0.05], [-0.036, -0.12], [-0.026, -0.3], [-0.02, -0.78], [0.012, -0.78], [0.014, -0.2], [0.014, -0.02], [0.006, 0.06], [0.02, 0.14]];
  const top = 0.02;
  return [
    { surface: "wood", geometry: put(cut(side, 0.042, [], 0.009), [0, 0, 0], [0, -Math.PI / 2, 0]) },
    { surface: "ironWorn", geometry: put(cut([[0.053, butt + 0.005], [-0.063, butt + 0.009], [-0.064, butt - 0.004], [0.053, butt - 0.008]], 0.04, [], 0.002), [0, 0, 0], [0, -Math.PI / 2, 0]) },
    { surface: "ironWorn", geometry: merged([
      rod([0, 0.0, top], [0, -0.2, top], 0.019, 0.018, 9),
      rod([0, -0.19, top], [0, -muzzle, top - 0.004], 0.0165, 0.0125, 9),
      // The bolt's knob, the trigger's guard, and three bands.
      rod([0, -0.02, top], [-0.05, -0.016, top + 0.004], 0.007, 0.007, 6), put(box(0.022, 0.022, 0.022), [-0.056, -0.015, top + 0.004]),
      bent([[0, 0.005, -0.026], [0, -0.02, -0.058], [0, -0.08, -0.058], [0, -0.1, -0.03]], 0.006, 6, 10),
      ...[-0.42, -0.74].map((y) => put(box(0.05, 0.022, 0.054), [0, y, 0.002])),
    ]) },
    // The bayonet beside the muzzle: a thin blade of four edges.
    { surface: "ironBright", geometry: merged([rod([0.02, -muzzle + 0.07, top - 0.004], [0.02, -muzzle - 0.02, top - 0.004], 0.01, 0.01, 7), rod([0.02, -muzzle - 0.01, top - 0.004], [0.012, -point, top - 0.004], 0.0115, 0.003, 4)]) },
  ];
};

/** Where the rifle is on a soldier's back, from the joint between the shoulders: upright behind the left one, its butt at the thigh and its point over the head. Its sling goes round the shoulder. */
const SLUNG = { at: [0.15, -0.33, -0.21] as V3, turn: [Math.PI + 0.06, 0, 0.09] as V3 };

/**
 * The boy's hat upside down, from the middle of its crown, over its side and its brim, and back down
 * its inside: how far out each round of it is, in shares of the band and in metres beyond that, and how
 * high over the brim's plane. The same hat as the one on a table (../made/things/berryHat.ts).
 */
const FELT: readonly (readonly [share: number, out: number, y: number])[] = [
  [0.02, 0, -0.096], [0.66, 0, -0.107], [0.86, 0, -0.105], [0.94, 0, -0.092], [0.985, 0.001, -0.058], [1, 0.002, -0.004],
  [1, 0.02, 0.003], [1, 0.042, 0.003], [1, 0.056, 0.002], [1, 0.0565, 0.006], [1, 0.054, 0.0095], [1, 0.028, 0.0095], [1, 0, 0.005], [0.95, -0.003, -0.05], [0.9, -0.003, -0.08],
];
/** Half the hat's length at the band, from one hand to the other, and half its width. */
const BAND = [0.115, 0.098] as const;
/** How far from its middle the hands have its brim. */
export const BRIM_HELD = 0.155;
/** How far from the hand's middle its first finger is, towards the thumb, in lengths of the palm (`hands` in ./body.ts). */
const BY_THE_THUMB = 0.3;
/** How far off the palm the brim is: less than a shaft, since it is thin. */
const OFF_BRIM = 0.018;

/** The hat's felt. What it is full of is held apart from it, so that it can be one thing now and another then. */
function felt(): Drawn[] {
  const last = FELT.length - 1;
  return [
    {
      surface: "woolGrey",
      geometry: sheet(28, last, (u, v): V3 => {
        const [share, out, y] = FELT[Math.round(v * last)]!;
        const [c, s] = [Math.cos(u * Math.PI * 2), Math.sin(u * Math.PI * 2)];
        // Its brim is turned up at both ends, where the hands have it.
        const bends = Math.max(0, out / 0.056) * 0.014 * (0.9 * c * c - s * s);
        return [c * (BAND[0] * share + out), y + bends, s * (BAND[1] * share + out)];
      }, { flip: true }),
    },
  ];
}

/** Gold: few large coins, heaped well over the band. */
function gold(): Drawn[] {
  const heap = (k: number) => 0.05 * (1 - k * k) - 0.004;
  const coins = Array.from({ length: 19 }, (_, i) => {
    const [k, a] = [Math.sqrt((i + 0.35) / 19) * 0.92, i * 2.39996];
    const [x, z] = [Math.cos(a) * k * BAND[0], Math.sin(a) * k * BAND[1]];
    const r = 0.027 + 0.008 * hash3(i, 4, 1);
    const tilt = (n: number) => (hash3(i, n, 6) - 0.5) * 0.9;
    return put(turned([[0, 0], [r, 0], [r, 0.008], [0, 0.008]], 10), [x, heap(k), z], [tilt(1) + z * 7, 0, tilt(2) - x * 7]);
  });
  return [
    // Dark between the coins.
    { surface: "brass", geometry: put(ball(1, [BAND[0] * 0.97, 0.046, BAND[1] * 0.97], 0.04, 2), [0, -0.006, 0]) },
    { surface: "gold", geometry: merged(coins) },
  ];
}

/** A piece without the faces that look down, for what lies in a heap: nobody sees those, and a person is drawn from as few as will do. */
function fromAbove(g: BufferGeometry): BufferGeometry {
  const [normal, seen] = [g.getAttribute("normal"), [] as number[]];
  for (let i = 0; i < normal.count; i += 3) if (normal.getY(i) + normal.getY(i + 1) + normal.getY(i + 2) > -0.9) seen.push(i, i + 1, i + 2);
  const out = new BufferGeometry();
  for (const [name, { array, itemSize }] of Object.entries(g.attributes)) out.setAttribute(name, new BufferAttribute(new Float32Array(seen.flatMap((i) => Array.from(array.slice(i * itemSize, (i + 1) * itemSize)))), itemSize));
  return out;
}

/** Berries, with the twig stuck in among them. It leans out over the brim ahead of the hand that has the hat, away from the one that picks. */
const berries = (): Drawn[] => [
  ...heapOfBerries().map((d) => ({ ...d, geometry: fromAbove(d.geometry) })),
  ...twig().map((d) => ({ ...d, geometry: put(d.geometry, [-0.01, 0.012, 0], towards([0.28, 0.74, 0.61], 0.4)) })),
];

/** What his hat can be full of. It is stuck in the hat, wherever that goes. */
const FILLS = { gold, berries } as const;
export type HatFill = keyof typeof FILLS;
export const HAT_FILLS = Object.keys(FILLS) as readonly HatFill[];

/** A wooden bowl, how wide it is at its rim and how high, as the one on a table (../made/things/vessels.ts). */
export const BOWL = { r: 0.12, h: 0.112 };
/** How far from its middle the hands have it. */
const BOWL_HELD = 0.128;
const bowl = (): Drawn[] => [{ surface: "woodVessel", geometry: turned([[0, 0], [0.052, 0], [0.08, 0.021], [0.1085, 0.067], [0.1145, 0.088], [BOWL.r, 0.095], [0.117, 0.109], [0.109, BOWL.h], [0.1, 0.085], [0.088, 0.053], [0.055, 0.022], [0, 0.016]], 20) }];

/** The middle of the shovel's pan along it, where the coals lie. */
const ON_PAN = -(PAN.back + PAN.front) / 2;

/** What lies on a tool, as much of it as the posture says, or goes with it in the other hand. */
const LOADS = {
  coals: (): Drawn[] => coals(heaped(15, 0.088, 0.05, 0.056, 61), () => [put(ball(0.08, [1.05, 0.45, 1.3], 0.16, 1), [0, 0.016, 0])], 62, "hot").filter((d) => d.part !== "dull").map((d) => ({ surface: d.surface, geometry: put(d.geometry, [0, ON_PAN, -0.004], [Math.PI / 2, 0, 0]) })),
  porridge: (): Drawn[] => [{ surface: "porridge", geometry: put(turned([[0, 0.012], [0.05, 0.009], [0.098, 0]], 16), [0, 0.086, 0]) }],
  torn: (): Drawn[] => crusty(0.062, [0.95, 0.8, 1], 5),
} as const;
type Load = keyof typeof LOADS;
/** What can lie on each tool. */
const LOADED: Partial<Record<string, Load>> = { shovel: "coals", bowl: "porridge", loaf: "torn" };

/** A piece torn off a dark loaf. */
const crusty = (r: number, scale: V3, seed: number, light = 1): Drawn[] => [{ surface: "breadCrumb", geometry: toned(ball(r, scale, 0.3, 2), (x, y, z) => (y > r * 0.2 ? 0.34 : 0.55) * light * (0.9 + 0.2 * hash3(x * 40, y * 40 + seed, z * 40))) }];

/**
 * A tool as it is held: along y from the lower hand, the left, to the upper one, which is at the
 * origin, with its edge or its open side towards +z. A thing in the left hand alone goes up along y
 * from between its fingers, and one in the right hand alone past its thumb. What is on the back is
 * given from the joint between the shoulders. The hat stands upright, its brim round the origin, and so does what it is full of.
 */
const TOOLS = {
  axe: (): Drawn[] => [
    { surface: "woodPale", geometry: rod([0, -0.36, 0], [0, 0.36, 0], 0.017, 0.015, 8) },
    // The head from the side: its back behind the shaft, its edge longer than its neck.
    { surface: "ironWorn", geometry: put(cut([[-0.03, -0.028], [0.03, -0.026], [0.095, -0.062], [0.13, -0.072], [0.138, 0.0], [0.13, 0.052], [0.08, 0.036], [-0.03, 0.03]], 0.026, [], 0.004), [0, 0.325, 0], [0, -Math.PI / 2, 0]) },
    { surface: "ironWorn", geometry: put(box(0.034, 0.05, 0.05), [0, 0.325, 0]) },
  ],
  shovel: (): Drawn[] => [
    { surface: "wood", geometry: rod([0, 0.1, 0], [0, -0.77, 0], 0.0175, 0.0155, 9) },
    { surface: "ironWorn", geometry: merged([rod([0, -0.66, 0], [0, -0.8, 0], 0.021, 0.02, 8), rod([0, -0.79, 0], [0, -0.9, 0.0], 0.012, 0.012, 7)]) },
    // One sheet of iron, its back and its sides bent up, its sides lower towards the front.
    {
      surface: "ironWorn",
      geometry: sheet(12, 6, (u, v): V3 => {
        const s = 2 * u - 1;
        const side = Math.max(0, (Math.abs(s) - 0.72) / 0.28);
        const rear = Math.max(0, 1 - v * 6);
        return [s * PAN.wide * (0.88 + 0.16 * v), -(PAN.back + (PAN.front - PAN.back) * v), -0.022 + Math.max(side * PAN.high * (1 - 0.6 * v), rear * PAN.high)];
      }, { thick: 0.005, way: [0, 0, -1] }),
    },
  ],
  rifle,
  slung: (): Drawn[] => [
    ...rifle().map((d) => ({ ...d, geometry: put(d.geometry, SLUNG.at, SLUNG.turn) })),
    // The sling: a strap from its fore-end over the shoulder, down before the arm and back under it to the butt.
    { surface: "leather", geometry: strap([[0.19, 0.27, -0.16], [0.158, 0.205, -0.125], [0.155, 0.207, -0.05], [0.155, 0.17, 0.042], [0.158, 0.075, 0.106], [0.17, -0.02, 0.105], [0.19, -0.1, 0.03], [0.185, -0.2, -0.1], [0.165, -0.36, -0.16]], 0.034) },
  ],
  sword: (): Drawn[] => [
    { surface: "ironBright", geometry: put(cut([[-0.018, 0.06], [0.02, 0.06], [0.026, 0.3], [0.04, 0.56], [0.066, 0.8], [0.078, 0.875], [0.05, 0.82], [0.012, 0.6], [-0.01, 0.34]], 0.012, [], 0.004), [0, 0, 0], [0, -Math.PI / 2, 0]) },
    { surface: "leatherBlack", geometry: rod([0, -0.075, 0], [0, 0.055, 0.002], 0.0155, 0.0145, 8) },
    // A plain guard, and a bow from it round the fingers.
    { surface: "brass", geometry: merged([put(hewn(0.034, 0.012, 0.1, 0.003, 0), [0, 0.058, 0.012]), bent([[0, 0.056, 0.052], [0, 0.03, 0.078], [0, -0.04, 0.07], [0, -0.078, 0.02], [0, -0.082, 0]], 0.0065, 6, 14), rod([0, -0.07, 0], [0, -0.09, 0], 0.019, 0.014, 8)]) },
  ],
  sack: (): Drawn[] => [
    // Full at the bottom, over the right shoulder to the hand that holds its neck.
    { surface: "sackCoarse", geometry: uneven(bent([[-0.02, -0.47, -0.36], [-0.025, -0.3, -0.42], [-0.04, -0.05, -0.41], [-0.07, 0.16, -0.31], [-0.11, 0.245, -0.16], [-0.14, 0.245, -0.03], [-0.15, 0.19, 0.09], [-0.15, 0.13, 0.15]], sackAt, 18, 40), 0.013, 6) },
    { surface: "sackCoarse", geometry: bent([[-0.15, 0.15, 0.13], [-0.15, 0.15, 0.18], [-0.15, 0.135, 0.225]], (t) => 0.026 + 0.026 * t, 10, 6) },
    { surface: "rope", geometry: bent([[-0.15, 0.158, 0.122], [-0.151, 0.135, 0.146]], 0.036, 10, 3) },
  ],
  spade: (): Drawn[] => [
    { surface: "wood", geometry: merged([bent([[0, 0.12, 0], [0.004, -0.3, -0.004], [-0.003, -0.6, 0.003], [0, -0.9, 0]], (t) => 0.021 - 0.002 * Math.sin(t * Math.PI), 9, 12), put(rod([-0.075, 0, 0], [0.075, 0, 0], 0.019, 0.017, 8), [0, 0.125, 0])]) },
    // A blade cut from one board with its shaft, shod with iron.
    { surface: "wood", geometry: cut([[-0.115, -0.82], [-0.02, -0.79], [0.02, -0.79], [0.115, -0.815], [0.112, -1.1], [0, -1.13], [-0.112, -1.1]], 0.034, [], 0.006) },
    { surface: "ironWorn", geometry: cut([[-0.121, -1.02], [-0.085, -1.03], [-0.07, -1.09], [0, -1.115], [0.07, -1.09], [0.085, -1.03], [0.121, -1.02], [0.116, -1.13], [0.07, -1.2], [0, -1.225], [-0.07, -1.2], [-0.116, -1.13]], 0.044, [], 0.012) },
  ],
  twig: (): Drawn[] => [{ surface: "wood", geometry: bent([[0, -0.05, 0], [0.003, 0.02, 0.002], [-0.002, 0.08, -0.002], [0.001, 0.15, 0.003]], knotted(0.0085, 0.0065, [0.35, 0.68], 0.3), 7, 18) }],
  // The hands' fingers bend all together, so one that points is a finger of its own, out of the closed left hand where the first one is. A little longer and thicker than life, or it is lost at the game's distance.
  finger: (): Drawn[] => [{ surface: "skin", geometry: bent([[0, -0.012, 0], [0, 0.034, 0.002], [0, 0.07, 0], [0, 0.1, -0.004]], (t) => 0.013 - 0.003 * t - (t > 0.9 ? 0.004 : 0), 6, 5) }],
  /** The same on the right hand. */
  "finger-right": (): Drawn[] => TOOLS.finger(),
  hat: felt,
  bowl,
  /** A piece of bread in the right hand, and one in the left. */
  bread: (): Drawn[] => crusty(0.052, [1.15, 0.75, 0.95], 1),
  // Larger and paler, as it is seen from across a yard, before a dark shirt or a lit room.
  "bread-left": (): Drawn[] => crusty(0.085, [1.15, 0.7, 0.95], 2, 2.1),
  /** Half a loaf in both hands: most of it in the left, and what is torn off it in the right. */
  loaf: (): Drawn[] => crusty(0.088, [0.92, 0.72, 1.1], 3),
  /** A wooden spoon in the right hand, its bowl past the thumb. */
  spoon: (): Drawn[] => [{ surface: "woodPale", geometry: merged([bent([[0, -0.05, 0], [0, 0.04, 0], [0, 0.105, 0.006]], (t) => 0.0075 - 0.0015 * t, 6, 6), put(ball(0.03, [0.85, 1.25, 0.42], 0, 1), [0, 0.135, 0.004])]) }],
} as const;
export type Tool = keyof typeof TOOLS;

/** A person's own stick, and how they hold it. Lengths are in metres. */
export interface Stick {
  /** A walking stick for the hand's height, a crooked branch full of knots, or a long straight one with its bark off. */
  kind: keyof typeof STICKS;
  long: number;
  /** How high the hand is on it. */
  hand: number;
  /** Where it stands on the ground: out to the right of the person's middle, and ahead. */
  out: number;
  ahead: number;
}

/** A stick by its length, up along y from its foot. */
const STICKS = {
  plain: (long: number): Drawn[] => [{ surface: "woodScrubbed", geometry: bent([[0, 0.004, 0], [0.006, long * 0.3, -0.005], [-0.005, long * 0.62, 0.004], [0.002, long * 0.9, 0], [0, long, 0]], (t) => knotted(0.0125, 0.0165, [0.22, 0.47, 0.71], 0.13)(t) * (t > 0.96 ? 1.3 : 1), 8, 40) }],
  gnarled: (long: number): Drawn[] => [
    { surface: "woodDark", geometry: bent([[0, 0.004, 0], [0.026, long * 0.14, 0.012], [-0.016, long * 0.31, -0.02], [0.022, long * 0.47, 0.016], [0, long * 0.62, 0], [-0.004, long * 0.74, 0.004], [0.034, long * 0.86, 0.02], [0.006, long * 0.95, 0.052], [-0.036, long, 0.03]], knotted(0.0145, 0.026, [0.13, 0.3, 0.46, 0.8, 0.9], 0.38), 8, 64) },
    // The stubs of two branches.
    { surface: "woodDark", geometry: bent([[0.022, long * 0.47, 0.016], [0.05, long * 0.495, 0.03], [0.062, long * 0.52, 0.038]], (t) => 0.013 - 0.006 * t, 7, 6) },
    { surface: "woodDark", geometry: bent([[0.034, long * 0.85, 0.02], [0.068, long * 0.885, 0.012], [0.08, long * 0.92, 0.01]], (t) => 0.016 - 0.007 * t, 7, 6) },
  ],
  // A gentleman's thin cane, with a round knob and an iron tip.
  cane: (long: number): Drawn[] => [
    { surface: "woodDark", geometry: rod([0, 0.03, 0], [0, long - 0.02, 0], 0.0095, 0.012, 9) },
    { surface: "ironWorn", geometry: rod([0, 0.002, 0], [0, 0.045, 0], 0.0095, 0.0115, 9) },
    { surface: "bone", geometry: bent([[0, long - 0.035, 0], [0, long - 0.025, 0], [0, long - 0.012, 0], [0, long + 0.004, 0], [0, long + 0.014, 0]], (t) => 0.013 + 0.012 * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)) ** 0.7, 10, 10) },
  ],
  staff: (long: number): Drawn[] => [{ surface: "woodPale", geometry: bent([[0, 0.004, 0], [0.007, long * 0.25, 0.004], [-0.006, long * 0.55, -0.005], [0.004, long * 0.8, 0.003], [0, long, 0]], knotted(0.0165, 0.0185, [0.17, 0.38, 0.56, 0.83], 0.12), 8, 48) }],
} as const;

/** What a person ever has in their hands, each with a joint of its own, in this order. */
export type Held = Tool | HatFill | Load | "stick";
const isFill = (held: Held): held is HatFill => held in FILLS;
const isLoad = (held: Held): held is Load => held in LOADS;
export const drawHeld = (held: Held, stick?: Stick): Drawn[] => (held === "stick" ? STICKS[stick!.kind](stick!.long) : isFill(held) ? FILLS[held]() : isLoad(held) ? LOADS[held]() : TOOLS[held]());
/** Whether what is held keeps how light or dark it was made in places. */
export const isToned = (held: Held): boolean => ["berries", "bread", "bread-left", "loaf", "torn"].includes(held);

/** All that a movement ever puts in the hands: its tool, with what can lie on it. */
export function heldIn({ tool, keys }: Move): readonly Held[] {
  if (!tool) return [];
  const load = LOADED[tool];
  return [tool, ...(tool === "hat" ? HAT_FILLS : load && keys.some((k) => k.load) ? [load] : [])];
}

const [upper, lower, along, edge, side, way] = Array.from({ length: 6 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
const [turn, rest] = [new Quaternion(), new Quaternion()];
const UP = new Vector3(0, 1, 0);

/** The middle of what a closed hand holds, `off` metres from its palm. */
export function inHand(rig: Rig, s: "l" | "r", to: Vector3, off: number = IN_HAND[1]): Vector3 {
  const [hand, fingers] = [rig.bones.get(`hand_${s}`)!, rig.bones.get(`fingers_${s}`)!];
  // The palm faces down as the skeleton rests.
  hand.getWorldQuaternion(turn).multiply(rest.copy(rig.world.get(`hand_${s}`)!).invert());
  side.set(0, -1, 0).applyQuaternion(turn);
  return to.setFromMatrixPosition(hand.matrixWorld).lerp(edge.setFromMatrixPosition(fingers.matrixWorld), IN_HAND[0]).addScaledVector(side, off);
}

const taken: Gathered = { l: 0, r: 0, spilt: 0, palms: { l: new Vector3(), r: new Vector3() } };
/** How the hands have the front of what the person wears in the pose a rig is in, or null when they have let it hang. Read it before the next is asked for. */
export function gatheredIn(rig: Rig, pose: Float32Array): Gathered | null {
  [taken.l, taken.r, taken.spilt] = [pose[GATHERED]!, pose[GATHERED + 1]!, pose[GATHERED + 2]!];
  if (taken.l <= 0 && taken.r <= 0) return null;
  for (const s of ["l", "r"] as const) inHand(rig, s, taken.palms[s], IN_CLOTH);
  return taken;
}
/** How far off the palm cloth in a closed hand is, in metres. */
const IN_CLOTH = 0.02;

/** Lays the joint of everything a person ever holds: what they hold now in their hands, and the rest as nothing. */
export function takeUp(rig: Rig, performer: Performer, held: readonly Held[], joints: readonly Matrix4[]): void {
  for (let i = 0; i < held.length; i++) {
    const [what, joint] = [held[i]!, joints[i]!];
    if (isFill(what)) {
      if (performer.holds === "hat" && performer.full === what) joint.copy(joints[held.indexOf("hat")]!);
      else joint.makeScale(0, 0, 0);
    } else if (isLoad(what)) {
      const [on, much] = [held.findIndex((h) => LOADED[h] === what && h === performer.holds), performer.pose[LOAD]!];
      if (on < 0 || much < 0.02) joint.makeScale(0, 0, 0);
      else if (what === "torn") palmed(rig, "r", joint);
      else if (what === "porridge") joint.copy(joints[on]!);
      else {
        // It grows and shrinks where it lies on the pan, and falls off a pan that is turned over.
        joint.copy(joints[on]!);
        const tipped = 1 - Math.min(1, Math.max(0, joint.elements[9]!) * 1.6);
        lower.set(0, ON_PAN, 0).applyMatrix4(joint);
        joint.scale(upper.setScalar(much)).setPosition(0, 0, 0);
        upper.set(0, ON_PAN, 0).applyMatrix4(joint);
        joint.setPosition(lower.sub(upper).addScaledVector(UP, -0.3 * (1 - much) * tipped));
      }
    } else if (what === "slung" ? performer.holds === "rifle" : what !== performer.holds) joint.makeScale(0, 0, 0).setPosition(inHand(rig, "r", upper));
    else if (what === "slung" || what === "sack") {
      // On the back, as the chest is turned.
      const back = rig.bones.get("spine_03")!;
      back.getWorldQuaternion(turn).multiply(rest.copy(rig.world.get("spine_03")!).invert());
      joint.makeRotationFromQuaternion(turn).setPosition(upper.setFromMatrixPosition(back.matrixWorld));
    } else if (what === "stick" || performer.planted) {
      // From its foot on the ground up through the hand, or as it lies by itself.
      lower.fromArray(performer.pose, HELD);
      along.copy(inHand(rig, "r", upper)).sub(lower).normalize();
      const free = performer.pose[HELD + 4]!;
      if (free > 0) along.multiplyScalar(1 - free).addScaledVector(way.fromArray(performer.pose, HELD + 5).normalize(), free).normalize();
      // A rifle stands on its butt.
      if (what === "rifle") stand(joint, lower.addScaledVector(along, RIFLE.butt), along.negate());
      else stand(joint, lower, along);
    } else if (what === "sword") {
      // Across the palm, up past the thumb and a little ahead, its edge the way the fingers point.
      inHand(rig, "r", upper);
      way.setFromMatrixPosition(rig.bones.get("fingers_r")!.matrixWorld).sub(lower.setFromMatrixPosition(rig.bones.get("hand_r")!.matrixWorld)).normalize();
      along.crossVectors(way, side).normalize().multiplyScalar(0.9).addScaledVector(way, 0.42).normalize();
      edge.copy(way).addScaledVector(along, -way.dot(along)).normalize();
      side.crossVectors(along, edge);
      joint.makeBasis(side, along, edge).setPosition(upper);
    } else if (what === "twig") {
      // Between the thumb and the fingers, and on past them.
      inHand(rig, "l", lower);
      const [hand, fingers] = [rig.bones.get("hand_l")!, rig.bones.get("fingers_l")!];
      along.setFromMatrixPosition(fingers.matrixWorld).sub(edge.setFromMatrixPosition(hand.matrixWorld)).normalize();
      stand(joint, lower, along);
    } else if (what === "finger" || what === "finger-right") {
      // On from the knuckle by the thumb, the way the hand points.
      const s = what === "finger" ? "l" : "r";
      const [hand, fingers] = [rig.bones.get(`hand_${s}`)!, rig.bones.get(`fingers_${s}`)!];
      hand.getWorldQuaternion(turn).multiply(rest.copy(rig.world.get(`hand_${s}`)!).invert());
      upper.setFromMatrixPosition(fingers.matrixWorld);
      along.copy(upper).sub(lower.setFromMatrixPosition(hand.matrixWorld));
      const palm = along.length();
      along.normalize();
      stand(joint, upper.addScaledVector(side.set(0, 0, 1).applyQuaternion(turn), palm * BY_THE_THUMB), along);
    } else if (what === "bread" || what === "bread-left" || what === "loaf") palmed(rig, what === "bread" ? "r" : "l", joint);
    else if (what === "spoon") {
      // Between the thumb and the first finger, on the way they point and a little up.
      inHand(rig, "r", lower, 0.026);
      const [hand, fingers] = [rig.bones.get("hand_r")!, rig.bones.get("fingers_r")!];
      way.setFromMatrixPosition(fingers.matrixWorld).sub(edge.setFromMatrixPosition(hand.matrixWorld)).normalize();
      hand.getWorldQuaternion(turn).multiply(rest.copy(rig.world.get("hand_r")!).invert());
      along.set(0, 0, 1).applyQuaternion(turn).multiplyScalar(0.55).addScaledVector(way, 0.85).normalize();
      // Its hollow is up.
      edge.copy(UP).addScaledVector(along, -along.y).normalize();
      side.crossVectors(along, edge);
      joint.makeBasis(side, along, edge).setPosition(lower);
    } else if (what === "bowl") {
      // By its rim in the right hand, and to the left of that hand as the chest is turned, or on the line to the left one once that has it too.
      rig.bones.get("spine_03")!.getWorldQuaternion(turn).multiply(rest.copy(rig.world.get("spine_03")!).invert());
      along.set(1, 0, 0).applyQuaternion(turn).setY(0).normalize();
      inHand(rig, "r", lower, OFF_BRIM);
      inHand(rig, "l", upper, OFF_BRIM);
      way.copy(upper).sub(lower);
      const share = 1 - Math.min(1, Math.max(0, (Math.abs(way.length() - 2 * BOWL_HELD) - 0.03) / 0.08));
      const wide = way.length() / 2;
      along.lerp(way.normalize(), share).normalize();
      lower.addScaledVector(along, BOWL_HELD + (wide - BOWL_HELD) * share);
      // Turned over about the line through the hands.
      edge.crossVectors(along, UP).normalize();
      way.crossVectors(edge, along).applyAxisAngle(along, performer.pose[HELD + 3]!);
      edge.crossVectors(along, way);
      joint.makeBasis(along, way, edge).setPosition(lower.addScaledVector(way, -BOWL.h * 0.72));
    } else if (what === "hat") {
      // Its brim is in the left hand and the rest of it to the right of that, as the chest is turned, or behind it as far as the posture turns it.
      rig.bones.get("spine_03")!.getWorldQuaternion(turn).multiply(rest.copy(rig.world.get("spine_03")!).invert());
      along.set(1, 0, 0).applyQuaternion(turn).setY(0).normalize().applyAxisAngle(UP, -performer.pose[HELD + 3]!);
      // `inHand` works with `side` and `edge`.
      inHand(rig, "l", lower, OFF_BRIM);
      if (performer.carried) {
        // The right hand has a share in it once it has come to its own side of the brim.
        inHand(rig, "r", upper, OFF_BRIM);
        way.copy(lower).addScaledVector(along, -2 * BRIM_HELD).sub(upper);
        const share = 1 - Math.min(1, Math.max(0, (way.length() - 0.06) / 0.1));
        lower.addScaledVector(way, -share / 2);
        along.addScaledVector(edge.copy(lower).sub(upper).setY(0).normalize(), share).normalize();
      }
      lower.addScaledVector(along, -BRIM_HELD);
      joint.makeBasis(along, UP, edge.crossVectors(along, UP)).setPosition(lower);
    } else {
      inHand(rig, "r", upper);
      along.copy(upper).sub(inHand(rig, "l", lower)).normalize();
      if (what === "shovel" || what === "spade" || what === "rifle") {
        // Its open side is up, but for how far it is turned over.
        edge.set(0, 1, 0).addScaledVector(along, -along.y).normalize().applyAxisAngle(along, performer.pose[HELD + 3]!);
        side.crossVectors(along, edge);
      } else {
        // Its edge goes the way it is swung: down and ahead.
        side.set(1, 0, 0).addScaledVector(along, -along.x).normalize();
        edge.crossVectors(side, along);
      }
      joint.makeBasis(side, along, edge).setPosition(upper);
    }
  }
}

/** Lays a joint in one closed hand, turned as that hand is. */
function palmed(rig: Rig, s: "l" | "r", joint: Matrix4): void {
  inHand(rig, s, upper, 0.045);
  rig.bones.get(`hand_${s}`)!.getWorldQuaternion(turn).multiply(rest.copy(rig.world.get(`hand_${s}`)!).invert());
  joint.makeRotationFromQuaternion(turn).setPosition(upper);
}

/** Stands a joint at a point with its y along a line, turned as the person is. */
function stand(joint: Matrix4, at: Vector3, y: Vector3): void {
  edge.set(0, 0, 1).addScaledVector(y, -y.z).normalize();
  side.crossVectors(y, edge);
  joint.makeBasis(side, y, edge).setPosition(at);
}
