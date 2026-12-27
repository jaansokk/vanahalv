// A bench that is something else in disguise. It has room for five, and grows by one seat. Then it
// rears on its hind legs with its eyes open under the seat, or snaps shut like a book. Split in two
// it is only dead wood. After the bench that splits (./bench.ts), longer and deeper.

import { Euler, Quaternion, Vector3, type BufferGeometry } from "three";
import type { MadeThing, PartPose } from "../contract";
import { eyes, type EyePair } from "../eyes";
import { cut, grained, hewn, put, rod, type Drawn, type V2, type V3 } from "../kit";
import benches from "./bench";
import { benchLegs, laid, wander } from "./furniture";

const HIGH = 0.45;
const DEEP = 0.36;
const THICK = 0.06;
/** How long it is with room for five, and with room for six: grown by one more. */
const FIVE = 2.15;
const GROWN = 1.2;
/** How far out its legs go through the seat. */
const HIP = FIVE / 2 - 0.3;

// Where it breaks, as the splitting bench does: a place across the seat, how far from the middle the
// break is there, and how much further to the right its lower half gave way.
const BREAK: readonly V3[] = [[-0.5, 0.03, -0.07], [-0.43, -0.05, 0.1], [-0.33, 0.06, -0.12], [-0.24, 0.0, 0.06], [-0.15, 0.08, -0.15], [-0.06, -0.04, 0.02], [0.03, 0.03, 0.13], [0.12, -0.08, 0.05], [0.21, 0.07, -0.05], [0.3, -0.02, -0.14], [0.39, 0.05, 0.08], [0.5, -0.01, 0.1]];

/** Both halves of the seat are one plank, so they share its grain. */
const oneGrain = (g: BufferGeometry): BufferGeometry => grained(g.deleteAttribute("grain"), 83);

/** Half of its seat, the right one or the left, each with the teeth that fit the other's. */
function half(side: 1 | -1): Drawn[] {
  const ends = [0.2, 0.4, 0.6, 0.8, 0.94, 1].map((k) => (side * k * FIVE) / 2);
  const edge = (s: 1 | -1) => ends.map((x, i): V2 => [s * (DEEP / 2 - (i === 5 ? 0.01 : 0) + wander(x, s * 7, 0.008)), x]);
  const middle = HIGH - THICK / 2;
  const out: Drawn[] = [];
  const back = BREAK.map(([z, x, more]): V2 => [z * DEEP, x + (side * more > 0 ? more : 0) + side * 0.0012]);
  const seat = (g: BufferGeometry, up: number) => out.push({ surface: "wood", geometry: put(laid(oneGrain(put(g, [0, 0, up]))), [0, middle, 0]) });
  seat(cut([...back, ...edge(1), ...edge(-1).reverse()], THICK), 0);
  for (const low of [false, true]) {
    const at = middle + (THICK / 4) * (low ? -1 : 1);
    const line = BREAK.map(([z, x, more]): V2 => [z * DEEP, x + (low ? more : 0)]);
    seat(cut([...line.map(([z, x]): V2 => [z, x + side * 0.0012]), ...back.map(([z, x]): V2 => [z, x + side * 0.012]).reverse()], THICK / 2), (THICK / 4) * (low ? -1 : 1));
    // The torn wood is pale, and all of it is inside the seat until that breaks.
    const inner = line.map(([z, x]): V2 => [z * 0.97, x + side * 0.0004]);
    const torn = (deep: number) => [...inner, ...inner.map(([z, x]): V2 => [z, x + side * deep]).reverse()];
    out.push({ surface: "woodPale", geometry: put(laid(cut(torn(0.012), THICK / 2 - 0.006)), [0, at, 0]) });
    if (low) out.push({ surface: "woodPale", geometry: put(laid(cut(torn(0.22), 0.004)), [0, middle + 0.0005, 0]) });
    line.forEach(([z, x], i) => {
      const [before, after] = [line[i - 1], line[i + 1]];
      if (!before || !after || side * x < side * before[1] || side * x < side * after[1]) return;
      out.push({ surface: "woodPale", geometry: rod([x + side * 0.03, at, z], [x - side * (0.1 + 0.05 * ((i * 5) % 3)), at + 0.004, z + 0.007 * side], 0.012, 0.001, 4) });
    });
  }
  // A batten under the seat, which the legs go through.
  out.push({ surface: "woodDark", geometry: put(hewn(0.1, 0.032, DEEP - 0.05, 0.005, 0.0015), [side * HIP, HIGH - THICK - 0.0155, 0]) });
  return out.map((d) => ({ ...d, part: side === 1 ? "right" : "left" }));
}

// Its eyes are in the grain under the seat, near the end that rises, and inside the wood until then.
const SEAT_EYES: EyePair = { size: 0.056, gap: 0.175, at: [0.62, HIGH - THICK - 0.002, 0], way: [0, -1, 0], up: [1, 0, 0] };
const INSIDE = 0.034;

/** The legs, two at each end: which end and side each is at, and how far it steps out as the seat grows. */
const LEGS = { "leg-right-front": 0.165, "leg-right-back": 0.13, "leg-left-front": -0.135, "leg-left-back": -0.17 } as const;
type Leg = keyof typeof LEGS;

function draw(): Drawn[] {
  const legs = ([1, -1] as const).flatMap((side) => {
    // Two pieces of leg and two of tenon for the front one, and then as many for the back one.
    const drawn = benchLegs(HIP, HIGH, THICK, DEEP, side);
    const each = drawn.length / 2;
    return drawn.map((d, i) => ({ ...d, part: `leg-${side === 1 ? "right" : "left"}-${i < each ? "front" : "back"}` }));
  });
  return [...half(1), ...half(-1), ...legs, ...eyes(SEAT_EYES)];
}

/**
 * Where all that belongs to one half goes when that half, grown to its length for six, is turned by
 * `turn` about its own point `on`, which then lies at `to`. Without `turn` it only grows.
 */
function carried(side: 1 | -1, turn: V3, on: V3, to: V3, paw: Partial<Record<Leg, number>> = {}): Record<string, PartPose> {
  const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const name = side === 1 ? "right" : "left";
  const wood: V3 = [on[0] / GROWN, on[1], on[2]];
  const out: Record<string, PartPose> = { [name]: { scale: [GROWN, 1, 1], turn, about: wood, at: less(to, wood) } };
  for (const leg of Object.keys(LEGS) as Leg[]) {
    if (!leg.includes(name)) continue;
    const about: V3 = [on[0] - LEGS[leg], on[1], on[2]];
    const more = paw[leg] ?? 0;
    // A leg that paws turns further, about its own hip.
    const v = new Vector3(side * HIP + LEGS[leg] - on[0], HIGH - THICK - on[1], 0);
    const hip = v.clone().applyEuler(new Euler(...turn)).sub(v.clone().applyEuler(new Euler(turn[0], turn[1], turn[2] + more)));
    out[leg] = { turn: [turn[0], turn[1], turn[2] + more], about, at: less([to[0] + hip.x, to[1] + hip.y, to[2] + hip.z], about) };
  }
  return out;
}

const NONE: V3 = [0, 0, 0];
/** Its hind hips, which it rears on. */
const HAUNCH: V3 = [-HIP * GROWN, HIGH - THICK, 0];
const RISE = (57 * Math.PI) / 180;
const grown = { ...carried(1, NONE, HAUNCH, HAUNCH), ...carried(-1, NONE, HAUNCH, HAUNCH) };
const reared: Record<string, PartPose> = {
  ...carried(1, [0, 0, RISE], HAUNCH, HAUNCH, { "leg-right-front": 0.1, "leg-right-back": -0.13 }),
  ...carried(-1, [0, 0, RISE], HAUNCH, HAUNCH),
  // Its hind legs stay where they stand, and give a little.
  ...Object.fromEntries((["leg-left-front", "leg-left-back"] as const).map((leg, i) => [leg, { about: [-HIP, HIGH - THICK, 0], at: [LEGS[leg] + (HAUNCH[0] + HIP - LEGS[leg]), 0, 0], turn: [0, 0, 0.1 + 0.12 * i] } satisfies PartPose])),
};

const SHUT = (88.5 * Math.PI) / 180;
const hinge: V3 = [0, HIGH, 0];
const spine: V3 = [0, 0.17, 0];

/** A turn as three.js takes one, from a tip about z, then a roll about x, and then a turn on the ground. */
function tumbled(tip: number, roll: number, round: number): V3 {
  const about = (x: number, y: number, z: number, a: number) => new Quaternion().setFromAxisAngle(new Vector3(x, y, z), a);
  const e = new Euler().setFromQuaternion(about(0, 1, 0, round).multiply(about(1, 0, 0, roll)).multiply(about(0, 0, 1, tip)));
  return [e.x, e.y, e.z];
}

const HALF = (FIVE * GROWN) / 2;
/** Its eyes, still shut inside the wood of the right half. Nobody sees them there. */
const sunk = (about?: V3): PartPose => ({ at: [0, INSIDE, 0], hidden: true, ...(about ? { about } : {}) });

const seat: MadeThing = {
  id: "seat-for-six",
  name: "Bench that finds room for six",
  category: "prop",
  settings: ["yard", "road", "village", "house"],
  draw,
  states: {
    five: { label: "Room for five", parts: { eyes: sunk() } },
    six: { label: "Room for six", seconds: 1.2, parts: { ...grown, eyes: sunk(HAUNCH) } },
    reared: { label: "Up on its hind legs, eyes open", seconds: 0.55, parts: { ...reared, eyes: { turn: [0, 0, RISE], about: HAUNCH } } },
    folded: {
      label: "Snapped shut",
      seconds: 0.2,
      parts: { ...carried(1, [0, 0, SHUT], hinge, spine), ...carried(-1, [0, 0, -SHUT], hinge, spine), eyes: sunk() },
    },
    split: {
      label: "Split in two, dead wood",
      seconds: 0.5,
      parts: {
        // One half on its back with its legs in the air, and one tipped over its own feet, each to its side of the way.
        ...carried(1, tumbled(0, Math.PI * 0.985, 1.32), [HALF / 2, HIGH, 0], [1.28, 0.012, 0.1]),
        ...carried(-1, tumbled(-0.43, 0.06, 1.42), [-HIP * GROWN - 0.1, 0, 0], [-1.26, 0.02, 0.42]),
        eyes: sunk(),
      },
    },
  },
  body: [
    { at: [0, HIGH / 2, 0], size: [FIVE, HIGH, DEEP + 0.03], in: ["five"] },
    { at: [0, HIGH / 2, 0], size: [FIVE * GROWN, HIGH, DEEP + 0.03], in: ["six"] },
    { at: [-0.45, 1.1, 0], size: [1.7, 2.2, DEEP + 0.03], in: ["reared"] },
    { at: [0, 0.72, 0], size: [1.05, 1.44, DEEP + 0.03], in: ["folded"] },
    { at: [1.28, 0.25, 0.08], size: [0.78, 0.5, 1.4], in: ["split"] },
    { at: [-1.24, 0.4, 0.05], size: [0.68, 0.8, 1.6], in: ["split"] },
  ],
  references: benches[0]!.references,
  changed: "Longer, deeper and thicker than the bench photographed, with a batten under the seat at each pair of legs.",
  guessed: "That it is someone in disguise: that it grows, rears, looks out from under its seat, folds and breaks, and how. The measures.",
};

export default [seat];
