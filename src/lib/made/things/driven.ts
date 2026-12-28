// The hole somebody was struck into the ground in, waist deep once and half filled since: the earth
// burst up round it as it does round a driven stake.

import { mulberry32 } from "../../random";
import type { MadeThing } from "../contract";
import { ease, mix, rolls, strewn } from "../growing";
import { ball, box, put, type Drawn } from "../kit";

const every = (from: number, to: number, step: number): number[] => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

/** Half the hole, how deep it still is, and how high the earth stands round it. */
export const DRIVEN = { half: 0.42, deep: 0.29, rim: 0.13 } as const;

/** How far outside the hole a point is, its corners rounded. */
const out = (x: number, z: number): number => {
  const [dx, dz] = [Math.abs(x) - DRIVEN.half + 0.12, Math.abs(z) - DRIVEN.half + 0.12];
  return Math.hypot(Math.max(0, dx), Math.max(0, dz)) + Math.min(0, Math.max(dx, dz)) - 0.12;
};

/** The earth's height: steep at the hole, and running out unevenly over the sand, further on some sides. */
function heaved(x: number, z: number): number {
  const d = out(x, z);
  const reach = 0.42 + 0.2 * rolls(x * 1.7, 3, z * 1.7);
  const top = DRIVEN.rim * (0.8 + 0.45 * rolls(x * 2.6, 8, z * 2.6));
  const up = d < 0.09 ? mix(0.35, 1, ease(-0.02, 0.09, d)) : mix(1, 0, ease(0.09, reach, d));
  return top * up - 0.025 * ease(reach * 0.7, reach, d) + 0.022 * rolls(x * 9, 5, z * 9) * up;
}

function drivenHole(): Drawn[] {
  const random = mulberry32(1937);
  const steps = every(-1.1, 1.1, 0.04);
  const out3: Drawn[] = [{ surface: "earth", geometry: strewn(steps, steps, heaved, (x, z) => 0.95 + 0.35 * rolls(x * 5, 2, z * 5), 12, (x, z) => out(x, z) > -0.03 && heaved(x, z) > -0.024) }];
  // Its sides, dark, down to where it is filled.
  const { half, deep } = DRIVEN;
  for (const side of [0, 1, 2, 3]) out3.push({ surface: "earth", geometry: put(box(2 * half + 0.04, deep + 0.05, 0.03), [side === 1 ? half : side === 3 ? -half : 0, -deep / 2 + 0.02, side === 0 ? half : side === 2 ? -half : 0], [0, (side * Math.PI) / 2, 0]) });
  // Clods, the larger ones nearer.
  for (let i = 0; i < 46; i++) {
    const a = random() * Math.PI * 2;
    const far = 0.5 + 0.62 * random() ** 1.6;
    const [x, z] = [Math.cos(a) * far, Math.sin(a) * far];
    if (out(x, z) < 0.04) continue;
    const size = mix(0.055, 0.018, (far - 0.5) / 0.62) * (0.6 + 0.8 * random());
    out3.push({ surface: "earth", geometry: put(ball(size, [1.25, 0.8, 1], 0.35, 1), [x, Math.max(0, heaved(x, z)) + size * 0.35, z], [0, i, 0]) });
  }
  return out3;
}

const driven: MadeThing = {
  id: "driven-hole",
  name: "Hole somebody was struck into",
  category: "prop",
  settings: ["road", "forest", "water"],
  draw: drivenHole,
  body: [{ at: [0, -0.07, 0], size: [2, 0.46, 2] }],
  references: [],
  changed: "",
  guessed: "All of it: nobody has seen one. Earth bursts up round a driven stake, and this is as wide as a child's shoulders leave it.",
};

export default [driven];
