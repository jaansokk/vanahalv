// The book Elli finds and reads, the same in every level: old, thick and plain, in brown leather over
// boards, without a title, a mark or an ornament, since it is the game's own and no museum's. Its
// pages are pale and a little larger than a real one's would be to a child, so that it reads as an
// open book from as far as the camera stands.
//
// Closed, it lies on its back with its foot towards -z, where whoever reads it stands, and its spine
// on +x, their left. Open, its two halves turn about the gutter into a shallow V round x 0.

import type { MadeThing } from "../contract";
import { cut, hewn, put, sheet, type Drawn, type V2, type V3 } from "../kit";

/** Its width, height and thickness closed, in metres, and how thick a board is. */
const [W, H, T] = [0.21, 0.28, 0.062];
const BOARD = 0.007;
/** The middle of its thickness, where its two halves meet, and the gutter they turn about. */
const HALF = T / 2;
const GUTTER: V3 = [W / 2, HALF, 0];
/** How far each half's outer edge stands up when it is open, in radians. */
const LIFT = 0.16;
/** How far the pages stand in from the boards' edges. */
const IN = 0.008;

/** How high the top page lies, a share `u` of the way from the gutter out: down into the gutter, full beside it, and falling away. */
const leaf = (u: number): number => HALF - 0.011 * (1 - Math.min(1, u / 0.16)) ** 2 + 0.0015 * Math.sin(Math.min(1, u / 0.4) * Math.PI * 0.5) - 0.003 * u * u;

/** Where a page's point lies, `u` out from the gutter and `z` along: the half that lies under when the book is closed. */
const on = (u: number, z: number, lift = 0): V3 => [W / 2 - 0.004 - u * (W - 0.004 - IN), leaf(u) + lift, z];

/** The half that lies under when it is closed: a board, its pages, and their lines, which nobody could read. */
function half(part: string, seed: number): Drawn[] {
  const steps = Array.from({ length: 13 }, (_, i) => i / 12);
  const outline: V2[] = [...steps.map((u): V2 => [on(u, 0)[0], on(u, 0)[1]]), [on(1, 0)[0], BOARD], [on(0, 0)[0], BOARD]];
  const lines = Array.from({ length: 13 }, (_, i) => {
    const z = H / 2 - 0.036 - i * 0.0175;
    // The last line of a paragraph falls short, as on any page.
    const [from, to] = [0.14, i % 5 === (seed + 3) % 5 ? 0.52 : 0.9];
    return { surface: "ink" as const, part, geometry: sheet(6, 1, (u, v) => on(seed ? 1.04 - (from + (to - from) * u) : from + (to - from) * u, z + (v - 0.5) * 0.0045, 0.0007), { flip: seed === 0 }) };
  });
  return [
    { surface: "leather", part, geometry: put(hewn(W, BOARD, H, 0.002, 0.0008), [0, BOARD / 2, 0]) },
    { surface: "paper", part, geometry: cut(outline, H - 2 * IN) },
    ...lines,
  ];
}

/** The other half, which lies over it: the same turned about the middle of the book's thickness. */
function over(d: Drawn): Drawn {
  const g = put(d.geometry, [0, 0, 0], [0, 0, Math.PI]);
  // Turned over about the book's length, its spine side has gone to -x: turned again about its upright, it is back.
  return { ...d, geometry: put(put(g, [0, 0, 0], [0, Math.PI, 0]), [0, T, 0]) };
}

const book: MadeThing = {
  id: "book",
  name: "Old book",
  category: "prop",
  settings: ["house", "yard", "road", "forest"],
  draw: () => [
    ...half("back", 0),
    ...half("front", 1).map(over),
    { surface: "leather", part: "spine", geometry: put(hewn(0.008, T, H, 0.003, 0.0008), [W / 2 + 0.003, HALF, 0]) },
    // The cords it is sewn on, standing up under the leather.
    ...[-0.09, -0.03, 0.03, 0.09].map((z): Drawn => ({ surface: "leather", part: "spine", geometry: put(hewn(0.005, T * 0.94, 0.01, 0.002, 0.0005), [W / 2 + 0.008, HALF, z]) })),
  ],
  states: {
    closed: { label: "Closed", seconds: 0.45 },
    open: {
      label: "Open",
      seconds: 0.7,
      parts: {
        back: { at: [-W / 2, 0, 0], turn: [0, 0, -LIFT], about: GUTTER },
        front: { at: [-W / 2, 0, 0], turn: [0, 0, -(Math.PI - LIFT)], about: GUTTER },
        spine: { at: [-W / 2, 0.012 - HALF, 0], turn: [0, 0, -Math.PI / 2], about: GUTTER },
      },
    },
  },
  body: [
    { at: [0, HALF, 0], size: [W, T, H], in: ["closed"] },
    { at: [0, HALF, 0], size: [W * 2, T, H], in: ["open"] },
  ],
  references: [],
  changed: "",
  guessed: "All of it: a design of the game's own, a plain old book in brown leather over boards, sewn on cords, with a page's lines suggested and nothing written that could be read. It copies no book in a collection, and has no title, cross or ornament.",
};

export default [book];
