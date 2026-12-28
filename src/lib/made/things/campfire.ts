// A fire that travellers make by a road for one night: a few loose stones round ash and embers, with
// what they found of dead wood pushed in from the sides. In the morning only the ash and the charred
// ends are left. The hearth of a house is in ./fire.ts, and its coals and flames are the same.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { MadeThing, PartPose } from "../contract";
import { ease, mix, plus, rolls, skin } from "../growing";
import { ball, bent, merged, put, rod, type Drawn, type V2, type V3 } from "../kit";
import { above, coals, heaped, lick, smudge, stone } from "./fire";

const HIDDEN: PartPose = { hidden: true };

/** The stones, as they came to hand: where each lies, its size and its turn. The ring is open to one side, and one was kicked out of it. */
const STONES: readonly (readonly [turn: number, far: number, wide: number, high: number, deep: number])[] = [
  [0.35, 0.34, 0.19, 0.13, 0.15],
  [1.2, 0.33, 0.13, 0.1, 0.12],
  [1.95, 0.35, 0.21, 0.15, 0.16],
  [2.85, 0.32, 0.12, 0.09, 0.11],
  [3.6, 0.35, 0.17, 0.12, 0.15],
  [4.3, 0.34, 0.14, 0.11, 0.12],
  [5.15, 0.36, 0.2, 0.12, 0.15],
  [5.9, 0.5, 0.12, 0.08, 0.1],
];
/** The wood, from its outer end in to the middle: where from, how long, and how thick. */
const WOOD: readonly (readonly [turn: number, from: number, up: number, r: number])[] = [
  [0.8, 0.47, 0.05, 0.026],
  [1.65, 0.38, 0.05, 0.019],
  [2.4, 0.5, 0.055, 0.03],
  [3.3, 0.42, 0.05, 0.021],
  [4.75, 0.52, 0.05, 0.027],
  [5.6, 0.4, 0.05, 0.02],
];

/** The ground burnt black round it, darkest under the ash and gone at a ragged edge. */
function scorch(): Drawn {
  const [round, rows] = [40, 7];
  const [points, tones, faces]: [number[], number[], number[]] = [[], [], []];
  for (let j = 0; j <= rows; j++) for (let i = 0; i < round; i++) {
    const a = (i / round) * Math.PI * 2;
    const far = (j / rows) * (0.56 + 0.1 * rolls(Math.cos(a) * 1.3, 4, Math.sin(a) * 1.3));
    points.push(Math.cos(a) * far, 0.012 - 0.006 * (j / rows), Math.sin(a) * far);
    tones.push(ease(1, 0.45, j / rows));
    if (j < rows) {
      const [q, r] = [j * round + i, j * round + ((i + 1) % round)];
      faces.push(q, r, q + round, r, r + round, q + round);
    }
  }
  return { surface: "scorched", geometry: skin(points, faces, tones, 5) };
}

function campfire(): Drawn[] {
  const random = mulberry32(52);
  const out: Drawn[] = [
    // The ground is burnt black about it, and the ash lies on that.
    scorch(),
    { surface: "ash", geometry: smudge(0.36, 0.03, 11) },
    { surface: "fieldstone", geometry: merged(STONES.map(([turn, far, w, h, d]) => put(stone(w, h, d, random), [Math.cos(turn) * far, h * 0.36, Math.sin(turn) * far], [(random() - 0.5) * 0.3, -turn + Math.PI / 2 + (random() - 0.5) * 0.7, (random() - 0.5) * 0.3]))) },
  ];
  // Cold, the burnt ends of the wood lie in the ash as they were, with nothing left between them.
  const ends = WOOD.map(([turn, from, , r]) => {
    const at = (k: number, y: number): V3 => [Math.cos(turn) * k, y, Math.sin(turn) * k];
    return rod(at(from * 0.92, r * 1.1), at(from * 0.92 - 0.16 - 0.08 * random(), 0.03), r, r * 0.55, 7, 0.006);
  });
  out.push({ surface: "woodCharred", part: "ends", geometry: merged([...ends, ...heaped(9, 0.17, 0.012, 0.035, 8, () => 0.018).map((c) => put(ball(c.size * 0.5, [1.2, 0.7, 1], 0.3, 1), c.at, c.turn))]) });
  // One stick laid across the stones.
  out.push({ surface: "woodGrey", part: "stick", geometry: merged([bent([[-0.44, 0.1, 0.16], [-0.14, 0.125, 0.09], [0.14, 0.13, 0.05], [0.46, 0.11, -0.02]], (t) => 0.02 - 0.007 * t, 7, 16), bent([[0.12, 0.13, 0.05], [0.2, 0.16, 0.1], [0.27, 0.175, 0.16]], (t) => 0.01 - 0.005 * t, 5, 6)]) });
  // Lit, the ends lean on each other over the embers and burn where they meet.
  const [green, burnt]: [BufferGeometry[], BufferGeometry[]] = [[], []];
  for (const [i, [turn, from, up, r]] of WOOD.entries()) {
    const foot: V3 = [Math.cos(turn) * from, up, Math.sin(turn) * from];
    const top: V3 = [Math.cos(turn) * -0.05 + 0.02 * Math.cos(i * 2), 0.2 + 0.05 * (i % 3), Math.sin(turn) * -0.05 + 0.02 * Math.sin(i * 2)];
    const at = (t: number): V3 => plus(plus(foot, plus(top, foot, -1), t), [rolls(i, t * 3, 1) * 0.02, rolls(i, t * 3, 7) * 0.012, 0]);
    green.push(bent([at(0), at(0.28), at(0.52)], () => r, 7, 6));
    burnt.push(bent([at(0.5), at(0.75), at(1)], (t) => r * mix(0.98, 0.55, t), 7, 6));
  }
  out.push({ surface: "deadwood", part: "wood", geometry: merged(green) }, { surface: "woodCharred", part: "wood", geometry: merged(burnt) });
  const mound = (x: number, z: number) => 0.02 + 0.03 * Math.max(0, 1 - Math.hypot(x, z) / 0.22);
  for (const d of coals(heaped(44, 0.21, 0.035, 0.05, 23, mound), () => [put(ball(0.19, [1, 0.24, 0.92], 0.2, 3), [0, 0.035, 0])], 24, "wood")) if (d.part !== "dull") out.push(d);
  const licks: readonly (readonly [at: V3, high: number, wide: number, lean: V2, seed: number])[] = [
    [[0, 0.1, 0], 0.55, 0.18, [0.04, 0], 61], [[-0.1, 0.09, 0.05], 0.37, 0.14, [-0.03, 0.02], 62], [[0.11, 0.09, 0.03], 0.42, 0.14, [0.02, -0.02], 63],
    [[0.03, 0.09, -0.1], 0.35, 0.14, [0.05, 0], 64], [[-0.15, 0.07, -0.06], 0.22, 0.09, [0, 0], 65], [[0.17, 0.07, 0.1], 0.19, 0.085, [0.02, 0], 66], [[-0.03, 0.07, 0.15], 0.24, 0.1, [0.02, 0.01], 67],
  ];
  for (const [at, high, wide, lean, seed] of licks) out.push(...lick(at, high, wide, lean, seed));
  return out.map((d) => above(d, -0.02));
}

const things: MadeThing[] = [
  {
    id: "campfire",
    name: "Fire by the road",
    category: "prop",
    settings: ["road", "forest", "field"],
    draw: campfire,
    states: {
      cold: { label: "Cold", parts: { stick: HIDDEN, wood: HIDDEN, hot: HIDDEN, flames: HIDDEN } },
      stick: { label: "A stick laid across", parts: { wood: HIDDEN, hot: HIDDEN, flames: HIDDEN } },
      lit: { label: "Lit", seconds: 1.2, parts: { ends: HIDDEN, stick: HIDDEN } },
    },
    flickers: ["flames"],
    // Higher than its stones, so that nobody walks through it.
    body: [{ at: [0, 0.13, 0], size: [0.78, 0.26, 0.74] }],
    references: [],
    changed: "",
    guessed: "All of it is a design: a night's fire on bare ground, 0.7 m across, with eight loose stones that don't meet, its wood pushed in from the sides, and the ground burnt black round its ash. Its coals and its flames are those of the open hearth.",
  },
];

export default things;
