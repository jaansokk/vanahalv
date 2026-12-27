// A bench that is something else in disguise: it breaks in two under whoever sits on it, and folds.

import type { MadeThing } from "../contract";
import type { BufferGeometry } from "three";
import { cut, grained, hewn, put, rod, type Drawn, type V2, type V3 } from "../kit";
import { benchLegs, laid, seto1953, wander } from "./furniture";

const LONG = 2;
const HIGH = 0.45;
const DEEP = 0.3;
const THICK = 0.055;

// Where it breaks: long teeth along the grain, from the back edge to the front. Each point is a
// place across the seat, how far from the middle the break is there, and how much further to the
// right its lower half gave way.
const BREAK: readonly V3[] = [[-0.5, -0.02, 0.09], [-0.42, 0.04, 0.05], [-0.34, -0.1, 0.16], [-0.25, -0.03, 0.03], [-0.17, -0.06, -0.04], [-0.07, 0.09, -0.17], [0.02, -0.02, -0.06], [0.1, 0.02, 0.04], [0.18, -0.1, 0.18], [0.28, 0.05, 0.02], [0.36, 0.01, -0.09], [0.44, 0.09, -0.17], [0.5, 0.05, -0.1]];
const FOLD = 0.415;

/** Both halves of the seat are one plank, so they share its grain. */
const oneGrain = (g: BufferGeometry): BufferGeometry => grained(g.deleteAttribute("grain"), 77);

/** Half of the bench, the right one or the left. The two fit each other's teeth. */
function half(side: 1 | -1): Drawn[] {
  const part = side === 1 ? "right" : "left";
  const along = [0.2, 0.4, 0.6, 0.8, 0.94, 1].map((k) => (side * k * LONG) / 2);
  const edge = (s: 1 | -1) => along.map((x, i): V2 => [s * (DEEP / 2 - (i === 5 ? 0.007 : 0) + wander(x, s * 4, 0.006)), x]);
  const middle = HIGH - THICK / 2;
  const out: Drawn[] = [];
  // The seat is whole up to where it is torn back furthest. Beyond that its upper and its lower half go on, each to its own teeth.
  const back = BREAK.map(([z, x, more]): V2 => [z * DEEP, x + (side * more > 0 ? more : 0) + side * 0.0012]);
  const seat = (g: BufferGeometry, up: number) => out.push({ surface: "wood", geometry: put(laid(oneGrain(put(g, [0, 0, up]))), [0, middle, 0]) });
  seat(cut([...back, ...edge(1), ...edge(-1).reverse()], THICK), 0);
  for (const low of [false, true]) {
    const line = BREAK.map(([z, x, more]): V2 => [z * DEEP, x + (low ? more : 0)]);
    const tongue = [...line.map(([z, x]): V2 => [z, x + side * 0.0012]), ...back.map(([z, x]): V2 => [z, x + side * 0.012]).reverse()];
    seat(cut(tongue, THICK / 2), (THICK / 4) * (low ? -1 : 1));
    // The torn wood is pale: a skin on the lower half where the upper has gone, and the torn ends of both.
    // All of it is inside the seat until that breaks.
    const inner = line.map(([z, x]): V2 => [z * 0.97, x + side * 0.0004]);
    const torn = (deep: number) => [...inner, ...inner.map(([z, x]): V2 => [z, x + side * deep]).reverse()];
    out.push({ surface: "woodPale", geometry: put(laid(cut(torn(0.012), THICK / 2 - 0.006)), [0, middle + (THICK / 4) * (low ? -1 : 1), 0]) });
    if (low) out.push({ surface: "woodPale", geometry: put(laid(cut(torn(0.24), 0.004)), [0, middle + 0.0005, 0]) });
    // Splinters that ran into the other half, from where this one is torn back furthest.
    line.forEach(([z, x], i) => {
      const [before, after] = [line[i - 1], line[i + 1]];
      if (!before || !after || side * x < side * before[1] || side * x < side * after[1]) return;
      const y = middle + (THICK / 4) * (low ? -1 : 1);
      out.push({ surface: "woodPale", geometry: rod([x + side * 0.03, y, z], [x - side * (0.11 + 0.05 * ((i * 5) % 3)), y + 0.004, z + 0.007 * side], 0.011, 0.001, 4) });
    });
  }
  out.push(...benchLegs(LONG / 2 - 0.3, HIGH, THICK, DEEP, side));
  // A batten under the seat, which the legs go through.
  out.push({ surface: "woodDark", geometry: put(hewn(0.1, 0.03, DEEP - 0.05, 0.005, 0.0015), [side * (LONG / 2 - 0.3), HIGH - THICK - 0.0145, 0]) });
  return out.map((d) => ({ ...d, part }));
}

const FOOT = LONG / 2 - 0.2;

const bench: MadeThing = {
  id: "splitting-bench",
  name: "Bench that splits in two",
  category: "prop",
  settings: ["house"],
  draw: () => [...half(1), ...half(-1)],
  states: {
    whole: { label: "Whole" },
    split: {
      label: "Split in two",
      seconds: 0.35,
      // Each half tips in over its feet, until its broken end is on the floor.
      parts: {
        left: { at: [-0.185, 0, 0], turn: [0, 0.05, -FOLD], about: [-FOOT, 0, 0] },
        right: { at: [0.185, 0, 0], turn: [0, 0.04, FOLD], about: [FOOT, 0, 0] },
      },
    },
  },
  body: [
    { at: [0, HIGH / 2, 0], size: [LONG, HIGH, 0.33], in: ["whole"] },
    { at: [-0.62, 0.28, 0], size: [1.06, 0.56, 0.36], in: ["split"] },
    { at: [0.62, 0.28, 0], size: [1.06, 0.56, 0.36], in: ["split"] },
  ],
  references: [
    seto1953("The bench: one plank, four squared legs splayed both ways and let through the seat, their ends showing on top"),
    { title: "Kala talu mõtsu pink ja pingi jalg, ERM EJ 14:64", maker: "Richard Indreko", year: "1924", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/622206", licence: "CC BY-NC 4.0", took: "Wood that opens along its grain, for the way it breaks" },
  ],
  changed: "Longer than the bench photographed, with a batten under the seat at each pair of legs.",
  guessed: "That it breaks, how, and how it folds. The measures.",
};

export default [bench];
