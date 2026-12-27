// An old hunting gun, loaded from the muzzle, as one hung on a farmhouse wall about 1900.

import type { MadeThing } from "../contract";
import { bent, hewn, put, rod, type Drawn, type V2, type V3 } from "../kit";
import { oval, slab, sweep } from "./cart";
import { loft } from "./iron";

/** It lies on its side along x, its muzzle to +x, its top to -z and its lock up. `y` is the middle of its thickness. */
const GUN = { butt: -0.7, muzzle: 0.7, breech: -0.24, y: 0.027, barrel: -0.022 };

/** The stock from the butt to its fore-end: how far along, the middle of its height in z, half its height, and half its thickness. */
const STOCK: readonly (readonly [number, number, number, number])[] = [
  [-0.7, 0.092, 0.068, 0.023], [-0.69, 0.091, 0.07, 0.025], [-0.6, 0.074, 0.06, 0.0265], [-0.5, 0.055, 0.048, 0.0255], [-0.42, 0.037, 0.034, 0.023],
  [-0.365, 0.024, 0.026, 0.0215], [-0.315, 0.012, 0.0265, 0.022], [-0.27, 0.004, 0.033, 0.0255], [-0.17, 0.002, 0.034, 0.0265], [-0.09, 0, 0.029, 0.024], [0.04, -0.003, 0.025, 0.0215], [0.17, -0.006, 0.021, 0.019], [0.21, -0.008, 0.016, 0.015],
];

function gun(): Drawn[] {
  const { butt, muzzle, breech, y, barrel } = GUN;
  const out: Drawn[] = [];
  const ring = (x: number, z: number, h: number, t: number): V3[] => Array.from({ length: 14 }, (_, i): V3 => {
    const a = (i / 14) * Math.PI * 2;
    // Fuller than an oval, as a stock is.
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return [x, y + Math.sign(s) * Math.abs(s) ** 0.8 * t, z + Math.sign(c) * Math.abs(c) ** 0.85 * h];
  });
  // Made in stretches along x, so that the grain runs with it.
  out.push({ surface: "woodDark", geometry: sweep(STOCK.map(([x, z]): V3 => [x, y, z]), (t) => {
    const x = butt + t * 0.91;
    const i = STOCK.findIndex(([a], j) => j > 0 && a >= x);
    const [a, b] = STOCK.slice(i < 0 ? -2 : i - 1) as [(typeof STOCK)[number], (typeof STOCK)[number]];
    const k = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
    const [h, w] = [a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
    return ring(0, 0, h, w).map(([, v, u]): V2 => [u, v - y]);
  }, [0, 0, 1], { steps: 44, rough: 0.0014, crease: 0.9 }) });
  out.push({ surface: "ironWorn", geometry: loft([ring(butt - 0.009, 0.092, 0.066, 0.022), ring(butt - 0.005, 0.092, 0.07, 0.025), ring(butt + 0.004, 0.092, 0.0705, 0.0255)], 0.5) });
  // The barrel: eight-sided at the breech and round from there, a little thicker than life.
  out.push({ surface: "ironWorn", geometry: loft([[breech - 0.02, 0.017], [breech, 0.0205], [breech + 0.14, 0.0195], [breech + 0.15, 0.0185]].map(([x, r]) => Array.from({ length: 8 }, (_, i): V3 => [x!, y + Math.sin(((i + 0.5) / 8) * Math.PI * 2) * r!, barrel + Math.cos(((i + 0.5) / 8) * Math.PI * 2) * r!])), 0.4) });
  out.push({ surface: "ironWorn", geometry: rod([breech + 0.14, y, barrel], [muzzle, y, barrel], 0.0185, 0.0155, 14) });
  out.push({ surface: "ironWorn", geometry: rod([muzzle - 0.014, y, barrel], [muzzle, y, barrel], 0.0185, 0.0185, 14) });
  out.push({ surface: "dark", geometry: rod([muzzle - 0.01, y, barrel], [muzzle + 0.0008, y, barrel], 0.0095, 0.0095, 12) });
  out.push({ surface: "brass", geometry: put(hewn(0.012, 0.005, 0.01, 0.001, 0), [muzzle - 0.035, y, barrel - 0.0185]) });
  // The ramrod under the barrel, in two pipes.
  out.push({ surface: "wood", geometry: rod([0.18, y, barrel + 0.027], [muzzle - 0.03, y, barrel + 0.025], 0.006, 0.0065, 8) });
  for (const x of [0.32, 0.55]) out.push({ surface: "ironWorn", geometry: loft([x - 0.018, x + 0.018].map((at) => oval(0.0095, 0.012, 10).map(([a, b]): V3 => [at, y + a, barrel + 0.024 + b]))) });
  // Two bands hold the barrel to the stock.
  for (const [x, h] of [[0.0, 0.041], [0.155, 0.037]] as const) out.push({ surface: "ironWorn", geometry: loft([x - 0.009, x + 0.009].map((at) => oval(0.0255 - 0.03 * x, h, 16).map(([a, b]): V3 => [at, y + a, -0.0125 + b]))) });
  // The lock: a plate let into the side, a cock drawn back as far as it rests, and the nipple it falls on.
  const plate: V2[] = [[-0.345, 0.012], [-0.32, -0.003], [-0.26, -0.011], [-0.2, -0.013], [-0.165, -0.004], [-0.168, 0.012], [-0.22, 0.022], [-0.3, 0.024]];
  out.push({ surface: "ironWorn", geometry: loft([0.018, 0.0285, 0.0298].map((h, i) => plate.map(([x, z]): V3 => [x + (i === 2 ? (x < -0.25 ? 0.002 : -0.002) : 0), y + h, z + (i === 2 ? (z > 0.005 ? -0.002 : 0.002) : 0)]))) });
  out.push({ surface: "ironWorn", geometry: sweep([[-0.272, y + 0.035, 0.012], [-0.283, y + 0.036, -0.014], [-0.28, y + 0.034, -0.043], [-0.262, y + 0.026, -0.06], [-0.243, y + 0.02, -0.056]], (t) => slab(0.02 - 0.006 * t, 0.012, 0.003), [1, 0, 0], { steps: 12 }) });
  out.push({ surface: "ironWorn", geometry: bent([[-0.279, y + 0.034, -0.05], [-0.297, y + 0.034, -0.066], [-0.317, y + 0.034, -0.068]], (t) => 0.0058 - 0.002 * t, 6, 6) });
  out.push({ surface: "ironWorn", geometry: rod([-0.272, y + 0.026, 0.012], [-0.272, y + 0.045, 0.012], 0.0105, 0.009, 10) });
  out.push({ surface: "ironWorn", geometry: rod([breech + 0.003, y + 0.012, barrel - 0.012], [breech - 0.003, y + 0.018, barrel - 0.032], 0.0085, 0.006, 8) });
  // The trigger in its guard.
  out.push({ surface: "ironWorn", geometry: sweep([[-0.36, y, 0.044], [-0.335, y, 0.0495], [-0.305, y, 0.077], [-0.262, y, 0.084], [-0.226, y, 0.066], [-0.205, y, 0.04], [-0.165, y, 0.0335], [-0.15, y, 0.03]], slab(0.017, 0.006, 0.0015), [0, 1, 0], { steps: 26 }) });
  out.push({ surface: "ironWorn", geometry: bent([[-0.268, y, 0.03], [-0.272, y, 0.052], [-0.262, y, 0.07]], (t) => 0.0052 - 0.002 * t, 6, 6) });
  return out;
}

const things: MadeThing[] = [
  {
    id: "old-gun",
    name: "Old gun",
    category: "prop",
    settings: ["house", "forest", "yard"],
    carry: true,
    draw: gun,
    body: [{ at: [0, 0.035, 0.03], size: [1.42, 0.07, 0.23] }],
    hands: { l: [0.17, 0.03, 0.005], r: [-0.17, 0.03, 0.005] },
    references: [
      { title: "Jahipüss, ERM A 565:350", maker: "maker not stated", year: "undated", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/471716", licence: "public domain", took: "The outline: a long plain barrel, a worn straight stock with an iron plate at its butt, and the measures" },
      { title: "Jahipüss, ERM A 688:78", maker: "maker not stated", year: "undated", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/499175", licence: "public domain", took: "The lock with its cock, the trigger's guard, and that it is loaded from the muzzle" },
    ],
    changed: "One barrel, and one gun made of the two. The barrel and the small parts of the lock are thicker than life.",
    guessed: "The ramrod and its pipes, and the two bands round the barrel.",
  },
];

export default things;
