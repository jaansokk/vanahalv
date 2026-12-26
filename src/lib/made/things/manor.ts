// A small country manor: the house from outside, the lord's room and the kitchen in its cellar. Its
// rooms are places of their own, since a level never walks from one of them straight into another.

import { hash3 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { ease, mix, toned } from "../growing";
import { BLOCKS, FACES, STUB, bareBrick, boards, cover, crack, doorIn, doorLeaf, dusk, inPart, leafBody, plankFloor, shutter, solid, stand, surround, swung, wall, wallBody, waver, windowIn, type Opening } from "../house";
import { ball, bent, box, cut, hewn, put, rod, sheet, smooth, turned, type Drawn, type V2, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";

const hidden = { hidden: true };
const QUARTER = Math.PI / 2;

// ---- The house from outside: a tall middle under a gable on four columns, and two lower wings.

/** The ground floor's height, over a plinth. */
const PLINTH = 0.7;
/** The middle and the wings: how far they reach along x, back and front, and how high their walls are. */
const MIDDLE = { x: 5.2, back: -4.9, front: 1.3, high: 6.2 };
const WING = { x: 10, back: -4.5, front: 0.8, high: 4.2 };
/** The porch: half its width, its front edge, its columns, and what they carry. */
const PORCH = { x: 3.35, front: 3.35, columns: [-2.95, -0.99, 0.99, 2.95], z: 2.95, under: 5.55 };
const STAIR = { x: 2.3, steps: 5, run: 0.3 };
const OVER = 0.38;
const DOOR: Opening = { x: 0, y: PLINTH, w: 1.3, h: 2.35 };
/** How far each face of the walls rolls, and the wall thickness that shows at a window. */
const ROLL = 0.012;
const DEEP = 0.24;

/** Stains: where water has run down from a gutter or a sill, how far along the wall, how wide and from what height down to what. */
type Stain = readonly [x: number, wide: number, from: number, to: number, dark: number];
/** Darker near the ground, where rain splashes up, under the eaves and where water runs. */
const weathered = (foot: number, top: number, stains: readonly Stain[], holes: readonly Opening[]) => (x: number, y: number): number => {
  // Rain has washed soot down from the eaves, more in some places than in others.
  const wash = smooth(x * 2.3 + top, 4, 1) * 0.6 + smooth(x * 7, 9, 2) * 0.4;
  let t = 1 - 0.34 * ease(0.4, 0.75, wash) * ease(top - 2.1, top - 0.4, y) - 0.27 * (1 - ease(0, 1.1 + 0.5 * hash3(Math.round(x * 3), 1, 2), y - foot)) - 0.1 * ease(top - 0.7, top, y);
  for (const [sx, wide, from, to, dark] of stains) {
    if (y > from) continue;
    const thin = 1 - 0.55 * ((from - y) / (from - to));
    t -= dark * Math.max(0, 1 - Math.abs(x - sx - 0.05 * Math.sin(y * 4)) / (wide * thin)) * ease(to, to + (from - to) * 0.5, y);
  }
  // A streak from each end of every sill.
  for (const h of holes) for (const s of [-1, 1]) {
    const d = h.y - y;
    if (d > 0 && d < 1.1) t -= 0.13 * Math.max(0, 1 - Math.abs(x - h.x - s * (h.w / 2 + 0.05)) / 0.16) * (1 - d / 1.1);
  }
  return t;
};

/** A window of the house in its opening: its raised band, its sill, and its frame set back in the wall. */
const windowAt = (o: Opening, head = false, panes: V2 = [2, 4], transom: number | undefined = 0.75): Drawn[] => [
  ...stand(surround({ w: o.w, h: o.h, surface: "plasterBand", head, wide: 0.12, out: 0.04 }), [o.x, o.y, 0]),
  ...stand(windowIn({ w: o.w, h: o.h, panes, transom, frame: "paintWhite", pane: "paneDark", bar: 0.034 }), [o.x, o.y, -0.13]),
];
/** A lit pane before the dark one, behind the bars, and a plain curtain hanging at each side of it, which shows dark against the light. */
const lit = (o: Opening): Drawn[] => [
  { surface: "paneLit", part: "lights", geometry: put(box(o.w - 0.1, o.h - 0.1, 0.008), [o.x, o.y + o.h / 2, -0.13 - 0.042]) },
  ...[-1, 1].map((s): Drawn => ({ surface: "linenCoarse", part: "lights", geometry: toned(put(sheet(8, 4, (u, v) => {
    // Gathered at the top, and drawn a little aside lower down.
    const wide = (0.24 - 0.1 * Math.sin(v * Math.PI * 0.8)) * (o.w - 0.1);
    return [o.x + s * ((o.w - 0.1) / 2 - u * wide), o.y + 0.05 + (1 - v) * (o.h - 0.1), -0.163 + 0.004 * Math.sin(u * 22)];
  }, { flip: s > 0 })), 0.5) })),
];

/** One straight face of the house: its wall, plinth and windows, in the wall's own space. */
function face({ from, to, top, windows, door, stains = [], seed, head = false, panes }: { from: number; to: number; top: number; windows: readonly Opening[]; door?: Opening; stains?: readonly Stain[]; seed: number; head?: boolean; panes?: V2 }): Drawn[] {
  const holes = door ? [...windows, door] : windows;
  const out = wall({ long: [from, to], high: [PLINTH, top], thick: DEEP, holes, face: "plasterWorn", tone: weathered(PLINTH, top, stains, windows), uneven: ROLL, cell: 0.22, seed });
  for (const w of windows) out.push(...windowAt(w, head, panes));
  return out;
}
/** The plinth stands out from the wall, of dressed stones along its length. */
function plinth(from: number, to: number, seed: number): Drawn[] {
  const out: Drawn[] = [];
  for (let x = from, i = 0; x < to - 0.05; i++) {
    const w = Math.min(to - x, mix(0.8, 1.5, hash3(seed, i, 1)));
    const end = to - x - w < 0.35 ? to : x + w;
    out.push({ surface: "flagstone", geometry: toned(put(hewn(end - x, PLINTH, 0.3, 0.014, 0.004), [(x + end) / 2, PLINTH / 2, -0.08]), 0.82) });
    x = end;
  }
  out.push({ surface: "plasterBand", geometry: put(hewn(to - from, 0.07, 0.2, 0.02, 0.002), [(from + to) / 2, PLINTH + 0.02, -0.01]) });
  return out;
}
/** Under the eaves: a flat band, and a moulding that steps out to the roof's edge. */
function cornice(from: number, to: number, top: number, more = 0): Drawn[] {
  const mid = (from + to) / 2;
  const long = to - from;
  return [
    { surface: "plasterBand", geometry: put(hewn(long + 0.06, 0.3, 0.1, 0.01, 0.003), [mid, top - 0.42, 0]) },
    { surface: "plasterBand", geometry: put(hewn(long + 0.3 + more, 0.12, 0.3, 0.03, 0.003), [mid, top - 0.21, 0.02]) },
    { surface: "plasterBand", geometry: put(hewn(long + 0.5 + more, 0.12, 0.52, 0.03, 0.003), [mid, top - 0.09, 0.02]) },
  ];
}
/** A gutter along the eaves, half a pipe, and a pipe down from one end of it to the ground. */
const gutter = (from: V3, to: V3): Drawn => ({ surface: "sheetMetal", geometry: toned(rod(from, to, 0.065, 0.065, 8, 0.006), 0.7) });
const downpipe = (x: number, z: number, top: number, out = 0.3): Drawn[] => [
  { surface: "sheetMetal", geometry: toned(rod([x, top, z + out], [x, top - 0.45, z + 0.09], 0.05, 0.05, 8), 0.72) },
  { surface: "sheetMetal", geometry: toned(rod([x, top - 0.42, z + 0.09], [x + 0.02, 0.28, z + 0.1], 0.05, 0.05, 8, 0.004), 0.72) },
  { surface: "sheetMetal", geometry: toned(rod([x + 0.02, 0.31, z + 0.1], [x + 0.02, 0.14, z + 0.32], 0.05, 0.055, 8), 0.72) },
  ...[1.1, 2.6].map((y): Drawn => ({ surface: "iron", geometry: put(box(0.14, 0.03, 0.13), [x + 0.01, y, z + 0.08]) })),
];

const sheets = (corners: readonly V3[], seed: number): Drawn[] =>
  cover(corners, { wide: [0.56, 0.66], course: 1.5, thick: 0.03, lap: 0.012, seam: 0.05, spread: 0.07, seed, tone: ([x, y, z]) => 0.94 + 0.12 * hash3(Math.round(x), Math.round(y * 2), Math.round(z)) }).map((geometry) => ({ surface: "sheetMetal", geometry }));
const ridge = (a: V3, b: V3): Drawn => ({ surface: "sheetMetal", geometry: toned(rod(a, b, 0.075, 0.075, 8, 0.008), 0.88) });

/** A hipped roof of sheet metal over a block, `open` where its end runs against a taller wall. */
function hipped(x0: number, x1: number, z0: number, z1: number, eaves: number, rise: number, open: "none" | "left" | "right", seed: number): Drawn[] {
  const [half, mid] = [(z1 - z0) / 2, (z0 + z1) / 2];
  const top = eaves + rise;
  const l = open === "left" ? x0 : x0 + half;
  const r = open === "right" ? x1 : x1 - half;
  const [fl, fr, br, bl]: V3[] = [[x0, eaves, z1], [x1, eaves, z1], [x1, eaves, z0], [x0, eaves, z0]];
  const [rl, rr]: V3[] = [[l, top, mid], [r, top, mid]];
  const out = [...sheets([fl!, fr!, rr!, rl!], seed), ...sheets([br!, bl!, rl!, rr!], seed + 1), ridge(rl!, rr!)];
  if (open !== "left") out.push(...sheets([bl!, fl!, rl!], seed + 2), ridge(fl!, rl!), ridge(bl!, rl!));
  if (open !== "right") out.push(...sheets([fr!, br!, rr!], seed + 3), ridge(fr!, rr!), ridge(br!, rr!));
  return out;
}

function chimney(x: number, z: number, foot: number, top: number, w = 0.7, d = 0.55): Drawn[] {
  const out: Drawn[] = [
    { surface: "plasterWorn", geometry: toned(put(hewn(w, top - foot, d, 0.02, 0.008), [x, (foot + top) / 2, z]), (_, y) => 1 - 0.32 * ease(top - 0.7, top, y)) },
    { surface: "sheetMetal", geometry: toned(put(hewn(w + 0.14, 0.1, d + 0.14, 0.02, 0.004), [x, foot + 0.52, z]), 0.8) },
  ];
  for (const [y, more, h] of [[top + 0.04, 0.12, 0.1], [top + 0.13, 0.22, 0.09]] as const) out.push({ surface: "brick", geometry: toned(put(hewn(w + more, h, d + more, 0.012, 0.004), [x, y, z]), 0.72) });
  out.push({ surface: "soot", geometry: put(box(w * 0.7, 0.02, d * 0.6), [x, top + 0.18, z]) });
  return out;
}

/** A plain column of plastered brick: it narrows upwards, more towards the top, on a square foot and under a square slab. */
function column(x: number, z: number, seed: number): Drawn[] {
  const [y0, y1] = [PLINTH, PORCH.under];
  const h = y1 - y0;
  const r = (t: number) => 0.275 - 0.045 * t ** 1.8;
  const line: V2[] = [[0.33, 0.12], [0.35, 0.16], [0.33, 0.21], [0.29, 0.23], [r(0), 0.28]];
  for (let i = 1; i <= 12; i++) line.push([r(i / 12), 0.28 + ((h - 0.62) * i) / 12]);
  line.push([0.26, h - 0.33], [0.265, h - 0.29], [0.235, h - 0.28], [0.24, h - 0.22], [0.31, h - 0.14]);
  return [
    { surface: "plasterBand", geometry: put(hewn(0.72, 0.13, 0.72, 0.012, 0.004), [x, y0 + 0.065, z]) },
    { surface: "plasterBand", geometry: toned(put(turned(line, 22), [x, y0, z]), (_, y) => 1 - 0.2 * (1 - ease(y0, y0 + 0.9 + 0.4 * hash3(seed, 1, 1), y)) - 0.06 * hash3(seed, Math.round(y * 2), 3)) },
    { surface: "plasterBand", geometry: put(hewn(0.7, 0.15, 0.7, 0.014, 0.004), [x, y1 - 0.07, z]) },
  ];
}

function porch(): Drawn[] {
  const { x, front, under } = PORCH;
  const out: Drawn[] = PORCH.columns.flatMap((c, i) => column(c, PORCH.z, i));
  const add = (surface: SurfaceId, geometry: ReturnType<typeof box>, k = 1) => out.push({ surface, geometry: k === 1 ? geometry : toned(geometry, k) });
  const back = MIDDLE.front;
  // The floor the columns stand on, of stone slabs, and the walls it stands on.
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
    const w = (2 * x + 0.1) / 6;
    add("flagstone", put(hewn(w - 0.008, 0.12, (front - back + 0.11) / 2 - 0.008, 0.012, 0.004), [-x - 0.05 + w * (i + 0.5), PLINTH - 0.06, back - 0.08 + ((front - back + 0.11) / 2) * (j + 0.5)]), 0.92 + 0.12 * hash3(i, j, 4));
  }
  add("flagstone", put(hewn(2 * x, PLINTH - 0.12, front - back + 0.06, 0.012, 0.004), [0, (PLINTH - 0.12) / 2, (front + back) / 2 - 0.04]), 0.8);
  // Steps, and a low block at each side of them.
  for (let i = 1; i < STAIR.steps; i++) {
    const y = PLINTH - (PLINTH / STAIR.steps) * i;
    const z = front + STAIR.run * (i - 1);
    for (const s of [-1, 0, 1]) add("flagstone", put(hewn((2 * STAIR.x) / 3 - 0.006, y, STAIR.run + 0.03, 0.016, 0.005), [(s * 2 * STAIR.x) / 3, y / 2, z + STAIR.run / 2 - 0.002]), 0.88 + 0.14 * hash3(i, s, 6));
  }
  for (const s of [-1, 1]) {
    const w = x - STAIR.x + 0.02;
    add("plasterWorn", put(hewn(w, PLINTH - 0.1, 0.92, 0.015, 0.006), [s * (STAIR.x + w / 2), (PLINTH - 0.1) / 2, front + 0.45]), 0.82);
    add("flagstone", put(hewn(w + 0.08, 0.1, 1, 0.015, 0.004), [s * (STAIR.x + w / 2), PLINTH - 0.05, front + 0.46]), 0.95);
  }
  // What the columns carry, and the ceiling behind it.
  add("plasterBand", put(hewn(2 * x + 0.1, 0.34, 0.56, 0.012, 0.004), [0, under + 0.17, PORCH.z]));
  for (const s of [-1, 1]) add("plasterBand", put(hewn(0.5, 0.34, PORCH.z - back + 0.1, 0.012, 0.004), [s * (x - 0.2), under + 0.17, (PORCH.z + back) / 2]));
  add("plasterWorn", put(box(2 * x - 0.1, 0.06, PORCH.z - back), [0, under + 0.3, (PORCH.z + back) / 2]), 0.75);
  const top = MIDDLE.high;
  out.push(...stand(cornice(-x - 0.05, x + 0.05, top, 0.1), [0, 0, PORCH.z + 0.28]));
  for (const s of [-1, 1]) out.push(...stand(cornice(-0.9, 0.9, top), [s * (x + 0.05), 0, (PORCH.z + 0.28 + back) / 2], s * QUARTER));
  // The gable: its wall, set back behind the mouldings that slope up either side, and a low round window.
  const half = x + 0.45;
  const rise = 1.42;
  const z = PORCH.z + 0.28;
  const arc = (r: number, ry: number): V2[] => Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI) * r, top + 0.36 + Math.sin((i / 12) * Math.PI) * ry]);
  add("plasterWorn", put(cut([[-half + 0.3, top - 0.05], [half - 0.3, top - 0.05], [0, top + rise - 0.12]], 0.2, [arc(0.82, 0.46)]), [0, 0, z - 0.12]), 0.96);
  add("paneDark", put(cut(arc(0.86, 0.5), 0.02), [0, 0, z - 0.14]));
  const band = [...arc(0.92, 0.56), ...[...arc(0.81, 0.45)].reverse()];
  add("plasterBand", put(cut(band, 0.08), [0, 0, z]));
  add("plasterBand", put(hewn(1.98, 0.08, 0.14, 0.01, 0.002), [0, top + 0.33, z + 0.01]));
  for (const a of [0.25, 0.5, 0.75]) add("paintWhite", rod([0, top + 0.37, z - 0.1], [Math.cos(a * Math.PI) * 0.82, top + 0.36 + Math.sin(a * Math.PI) * 0.46, z - 0.1], 0.02, 0.02, 5));
  const slope = Math.atan2(rise, half);
  const long = Math.hypot(half, rise);
  for (const s of [-1, 1]) for (const [off, w, d] of [[0.17, 0.13, 0.2], [0.06, 0.12, 0.42]] as const) {
    const g = put(hewn(long + 0.05, w, d, 0.02, 0.003), [0, 0, 0], [0, 0, -s * slope]);
    add("plasterBand", put(g, [s * (half / 2 - Math.sin(slope) * off), top + rise / 2 - Math.cos(slope) * off + 0.02, z + (d - 0.2) / 2 - 0.02]));
  }
  // Its roof runs back into the great one.
  const [e, zf, zb] = [half + 0.1, z + 0.26, -1.4];
  const drop = (0.1 * rise) / half;
  const y = top + 0.06;
  out.push(...sheets([[e, y - drop, zf], [e, y - drop, zb], [0, y + rise, zb], [0, y + rise, zf]], 31), ...sheets([[-e, y - drop, zb], [-e, y - drop, zf], [0, y + rise, zf], [0, y + rise, zb]], 32));
  out.push(ridge([0, y + rise + 0.02, zf], [0, y + rise + 0.02, zb]));
  // The balcony over the door, between the columns and the wall, with a plain iron rail.
  const [by, bz, bx] = [3.72, 2.62, 2.75];
  add("plasterBand", put(hewn(2 * bx, 0.16, bz - back + 0.1, 0.02, 0.004), [0, by, (bz + back) / 2]), 0.92);
  for (const s of [-1, 1]) add("plasterBand", put(hewn(0.16, 0.24, bz - back - 0.2, 0.02, 0.004), [s * 1.0, by - 0.18, (bz + back) / 2 - 0.1]), 0.86);
  const rail = (a: V3, b: V3) => {
    add("iron", rod(a, b, 0.024, 0.024, 6));
    add("iron", rod([a[0], by + 0.16, a[2]], [b[0], by + 0.16, b[2]], 0.016, 0.016, 6));
    const n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.17);
    for (let i = 0; i <= n; i++) add("iron", put(box(0.022, 0.86, 0.022), [mix(a[0], b[0], i / n), by + 0.51, mix(a[2], b[2], i / n)]));
  };
  rail([-bx + 0.04, by + 0.94, bz], [bx - 0.04, by + 0.94, bz]);
  for (const s of [-1, 1]) rail([s * (bx - 0.04), by + 0.94, bz], [s * (bx - 0.04), by + 0.94, back + 0.04]);
  return out;
}

/** The front door: two tall leaves that open inwards, a light over them, and the dark hall behind. */
const LEAF = { w: DOOR.w / 2 - 0.03, h: DOOR.h - 0.44, z: MIDDLE.front - 0.16 };
function entrance(): Drawn[] {
  const out: Drawn[] = [];
  const at: V3 = [0, PLINTH, MIDDLE.front];
  out.push(...stand(surround({ w: DOOR.w, h: DOOR.h, surface: "plasterBand", sill: false, head: true, wide: 0.17, out: 0.05 }), at));
  out.push(...stand(windowIn({ w: DOOR.w, h: 0.42, panes: [3, 1], frame: "paintWhite", pane: "paneDark", bar: 0.034 }), [0, PLINTH + LEAF.h + 0.02, MIDDLE.front - 0.12]));
  for (const s of [-1, 1]) {
    const leaf = doorLeaf({ w: LEAF.w, h: LEAF.h, panels: [1, 3], surface: "paintDark", seed: s + 2 });
    // The right leaf is the left one turned about, so that both hang by the wall.
    out.push(...inPart(stand(leaf, [s * (DOOR.w / 2 - 0.02), PLINTH, LEAF.z], s > 0 ? Math.PI : 0), s < 0 ? "door-l" : "door-r"));
  }
  // The hall: five sides of a dark box, its floor catching a little light.
  const [hx, hz, hh] = [1.15, 1.3, 2.5];
  const [zf, y] = [MIDDLE.front - DEEP + 0.005, PLINTH];
  const inside = (g: ReturnType<typeof box>, surface: SurfaceId = "dark", k = 1) => out.push({ surface, geometry: toned(g, k) });
  inside(put(box(2 * hx, hh, 0.04), [0, y + hh / 2, zf - hz]));
  for (const s of [-1, 1]) inside(put(box(0.04, hh, hz), [s * hx, y + hh / 2, zf - hz / 2]));
  inside(put(box(2 * hx, 0.04, hz), [0, y + hh, zf - hz / 2]));
  for (const g of boards({ long: [-hx, hx], high: [0, hz + 0.2], way: "along", wide: [0.2, 0.28], thick: 0.03, seed: 40 })) inside(put(g, [0, y - 0.02, zf + 0.2], [-QUARTER, 0, 0]), "woodDark", 0.55);
  return out;
}

const row = (xs: readonly number[], y: number, w: number, h: number): Opening[] => xs.map((x) => ({ x, y, w, h }));
const WING_WINDOWS = row([-1.2, 1.2], PLINTH + 0.72, 1.0, 1.75);

function wing(s: 1 | -1): Drawn[] {
  const mid = (MIDDLE.x + WING.x) / 2;
  const half = (WING.x - MIDDLE.x) / 2;
  const out: Drawn[] = [];
  const seed = s > 0 ? 12 : 11;
  // The wing's wall from the middle's side out: on the left it is seen the other way round, so its stains are its own.
  const inner = -s * half;
  const stains: Stain[] = [[inner + s * 0.2, 0.42, WING.high - 0.4, 0.8, 0.42], [s * 1.95, 0.16, WING.high - 0.4, 2.2, 0.12]];
  const front = [
    ...face({ from: -half - 0.05, to: half, top: WING.high, windows: WING_WINDOWS.map((w) => ({ ...w, x: w.x * s })), stains, seed }),
    ...plinth(-half, half + 0.12, seed),
    ...cornice(-half, half, WING.high),
  ];
  // Shutters folded back against the wall. The one furthest out on the right has lost its upper hinge.
  WING_WINDOWS.forEach((w, i) => {
    for (const side of [-1, 1]) {
      const loose = s > 0 && i === 1 && side > 0;
      const x = w.x * s + side * (w.w / 2 + 0.03);
      const wide = 0.46;
      const leaf = shutter(wide, w.h + 0.04, "paintDark", "iron", 50 + i * 4 + side + s * 2);
      // Hung at its left edge: the other side's is turned about its middle by moving it over.
      const moved = stand(leaf, [side > 0 ? 0 : -wide, -w.h - 0.02, 0]);
      for (const d of moved) put(d.geometry, [0, 0, 0], [0, 0, loose ? -0.15 : 0]);
      front.push(...stand(moved, [x, w.y + w.h, loose ? 0.075 : 0.05]));
    }
  });
  const at = (x: number, y: number) => waver(x, y, seed, ROLL);
  if (s > 0) {
    front.push({ surface: "soot", geometry: crack([[-0.72, 1.45], [-0.35, 1.02], [-0.42, 0.78]], 0.022, at) });
    front.push(...bareBrick(1.72, 0.98, 1.1, 0.42, at, "plasterWorn", 3));
  } else {
    front.push({ surface: "soot", geometry: crack([[0.1, 3.6], [-0.08, 3.0], [0.06, 2.35], [-0.1, 1.75]], 0.026, at) });
    front.push(...bareBrick(2.0, 3.28, 0.62, 0.6, at, "plasterWorn", 5));
  }
  out.push(...stand(front, [s * mid, 0, WING.front]));
  const deep = (WING.front - WING.back) / 2;
  const zm = (WING.front + WING.back) / 2;
  const side = [...face({ from: -deep, to: deep, top: WING.high, windows: row([-1.2, 1.2], PLINTH + 0.72, 1.0, 1.75), seed: seed + 4 }), ...plinth(-deep, deep, seed + 4), ...cornice(-deep, deep, WING.high)];
  out.push(...stand(side, [s * WING.x, 0, zm], s * QUARTER));
  const back = [...face({ from: -half, to: half, top: WING.high, windows: row([-1.2, 1.2], PLINTH + 0.72, 1.0, 1.75), seed: seed + 8 }), ...plinth(-half, half, seed + 8), ...cornice(-half, half, WING.high)];
  out.push(...stand(back, [s * mid, 0, WING.back], Math.PI));
  const [x0, x1] = s > 0 ? [MIDDLE.x, WING.x + OVER] : [-WING.x - OVER, -MIDDLE.x];
  out.push(...hipped(x0, x1, WING.back - OVER, WING.front + OVER, WING.high, 1.42, s > 0 ? "left" : "right", seed + 60));
  out.push(gutter([s * (MIDDLE.x + 0.05), WING.high - 0.06, WING.front + OVER + 0.05], [s * (WING.x + OVER), WING.high - 0.03, WING.front + OVER + 0.05]));
  out.push(...downpipe(s * (MIDDLE.x + 0.13), WING.front, WING.high - 0.08, OVER));
  out.push(...chimney(s * 7.9, zm - 0.5, WING.high + 0.75, 6.35));
  return out;
}

const UPPER = 4.2;
function middle(): Drawn[] {
  const { x, back, front, high } = MIDDLE;
  const tall = (xs: readonly number[]) => row(xs, PLINTH + 0.72, 1.0, 1.75);
  const short = (xs: readonly number[]) => row(xs, UPPER, 1.0, 1.25);
  const windows = [...tall([-4.27, -1.95, 1.95, 4.27]), ...short([-4.27, -1.95, 1.95, 4.27]), { x: 0, y: 3.84, w: 1.05, h: 1.62 }];
  const stains: Stain[] = [[-4.8, 0.5, high - 0.4, 2.8, 0.36], [3.6, 0.3, high - 0.4, 3.4, 0.3]];
  const out = [...stand([...face({ from: -x, to: x, top: high, windows, door: DOOR, stains, seed: 20 })], [0, 0, front])];
  // Its plinth is broken where the porch stands against it.
  out.push(...stand([...plinth(-x - 0.12, -PORCH.x, 20), ...plinth(PORCH.x, x + 0.12, 21)], [0, 0, front]));
  for (const [a, b] of [[-x, -PORCH.x - 0.1], [PORCH.x + 0.1, x]] as const) {
    out.push(...stand([...cornice(a, b, high).slice(0, 1), { surface: "plasterBand" as const, geometry: put(hewn(b - a, 0.16, 0.08, 0.012, 0.003), [(a + b) / 2, 3.72, 0.02]) }], [0, 0, front]));
  }
  out.push(...stand(cornice(-x, x, high).slice(1), [0, 0, front]));
  // Raised strips at its corners.
  for (const s of [-1, 1]) out.push({ surface: "plasterBand", geometry: toned(put(hewn(0.42, high - PLINTH - 0.5, 0.09, 0.01, 0.004), [s * (x - 0.17), (high + PLINTH - 0.45) / 2, front + 0.005]), (_, y) => 1 - 0.22 * (1 - ease(PLINTH, PLINTH + 1.3, y))) });
  const at = (cx: number, cy: number) => waver(cx, cy, 20, ROLL);
  out.push(...stand([{ surface: "soot", geometry: crack([[3.86, 4.12], [3.62, 3.86]], 0.02, at) }, { surface: "soot", geometry: crack([[-3.7, 3.6], [-3.55, 3.1], [-3.72, 2.5], [-3.6, 1.9]], 0.022, at) }], [0, 0, front]));
  const deep = (front - back) / 2;
  const zm = (front + back) / 2;
  for (const s of [1, -1] as const) out.push(...stand([...face({ from: -deep, to: deep, top: high, windows: [], seed: 24 + s }), ...plinth(-deep, deep, 24 + s), ...cornice(-deep, deep, high)], [s * x, 0, zm], s * QUARTER));
  out.push(...stand([...face({ from: -x, to: x, top: high, windows: [...tall([-3.9, -1.3, 1.3, 3.9]), ...short([-3.9, -1.3, 1.3, 3.9])], seed: 28 }), ...plinth(-x, x, 28), ...cornice(-x, x, high)], [0, 0, back], Math.PI));
  out.push(...hipped(-x - OVER, x + OVER, back - OVER, front + OVER, high, 1.75, "none", 70));
  for (const s of [-1, 1]) out.push(gutter([s * (PORCH.x + 0.7), high - 0.03, front + OVER + 0.05], [s * (x + OVER), high - 0.05, front + OVER + 0.05]));
  out.push(...chimney(-2.7, zm - 0.1, high + 1.2, 8.7, 0.95, 0.6), ...chimney(2.7, zm - 0.1, high + 1.2, 8.62, 0.95, 0.6));
  // By night a light burns in two rooms of the left wing and in one upstairs.
  const wingAt = -(MIDDLE.x + WING.x) / 2;
  out.push(...stand(WING_WINDOWS.flatMap((w) => lit({ ...w, x: -w.x })), [wingAt, 0, WING.front]), ...stand(lit(short([4.27])[0]!), [0, 0, front]));
  return out;
}

const SWING = 1.12;
const doorsOpen = {
  "door-l": { turn: [0, SWING, 0] as V3, about: [-DOOR.w / 2 + 0.02, PLINTH, LEAF.z] as V3 },
  "door-r": { turn: [0, -SWING, 0] as V3, about: [DOOR.w / 2 - 0.02, PLINTH, LEAF.z] as V3 },
};

const manorHouse: MadeThing = {
  id: "manor-house",
  name: "Manor house",
  category: "building",
  settings: ["yard", "road", "field"],
  draw: () => [...middle(), ...wing(-1), ...wing(1), ...porch(), ...entrance()],
  states: {
    shut: { label: "Its door shut", parts: { lights: hidden } },
    open: { label: "Its front door open", parts: { lights: hidden, ...doorsOpen }, seconds: 1.6 },
    night: { label: "Light in three windows", seconds: 0.2 },
  },
  body: [
    solid(-WING.x, -MIDDLE.x, WING.back, WING.front + 0.07, WING.high),
    solid(MIDDLE.x, WING.x, WING.back, WING.front + 0.07, WING.high),
    // The middle, with a step's depth of the dark hall to stand in when the door is open.
    solid(-MIDDLE.x, MIDDLE.x, MIDDLE.back, MIDDLE.front - 0.75, MIDDLE.high),
    solid(-MIDDLE.x, -DOOR.w / 2, MIDDLE.front - 0.75, MIDDLE.front + 0.07, MIDDLE.high),
    solid(DOOR.w / 2, MIDDLE.x, MIDDLE.front - 0.75, MIDDLE.front + 0.07, MIDDLE.high),
    solid(-DOOR.w / 2, DOOR.w / 2, MIDDLE.front - 0.75, MIDDLE.front, PLINTH),
    { ...solid(-DOOR.w / 2, DOOR.w / 2, LEAF.z - 0.04, LEAF.z + 0.04, PLINTH + 2, PLINTH), in: ["shut", "night"] },
    // The porch's floor, its columns, its steps and the blocks beside them.
    solid(-PORCH.x - 0.05, PORCH.x + 0.05, MIDDLE.front, PORCH.front + 0.03, PLINTH),
    ...PORCH.columns.map((c) => solid(c - 0.3, c + 0.3, PORCH.z - 0.3, PORCH.z + 0.3, PORCH.under, PLINTH)),
    ...[-1, 1].map((s) => solid(s > 0 ? STAIR.x : -PORCH.x - 0.05, s > 0 ? PORCH.x + 0.05 : -STAIR.x, PORCH.front, PORCH.front + 0.96, PLINTH)),
    stairs(),
  ],
  references: [
    { title: "Räpina mõisa peahoone (EAA.5238.1.598.24)", maker: "maker not stated", year: "undated", collection: "National Archives of Estonia", url: "https://ajapaik.ee/photo/595342/rapina-moisa-peahoone/", licence: "copyright not evaluated", took: "The front: a tall middle under a gable on four columns, a half-round window in the gable, lower wings with even rows of tall windows, a low roof of seamed sheet metal, chimneys and downpipes" },
  ],
  changed: "Much smaller, about 21 m long with its eaves. The columns and windows are fewer and thicker than on so small a house, so that they show from afar. Nothing is behind the front door but a step's depth of dark.",
  guessed: "The colours, since the photograph is grey. The cracks, the patches of bare brick, the stain under the gutter and the shutter that hangs. The back and the ends, and which windows are lit at night.",
};

/** The slope her feet follow over the steps, from the porch's edge to the ground. */
function stairs() {
  const run = STAIR.steps * STAIR.run;
  const degrees = (Math.atan2(PLINTH, run) * 180) / Math.PI;
  const a = (degrees * Math.PI) / 180;
  const [long, thick] = [Math.hypot(run, PLINTH), 0.2];
  // Its top's middle is halfway down; its own middle lies half its thickness below, square to the slope.
  return { at: [0, PLINTH / 2 - (Math.cos(a) * thick) / 2, PORCH.front + run / 2 - (Math.sin(a) * thick) / 2] as V3, size: [2 * STAIR.x, thick, long] as V3, slope: { down: "+z" as const, degrees } };
}

// ---- Its rooms. Each stands open to the front and the right, where its walls are cut down to a low stub.

interface Shell {
  /** Its floor inside, and how thick its walls are. */
  w: number;
  d: number;
  thick: number;
  /** How high the back and the left wall go. */
  high: number;
  left?: number;
  top?: (x: number) => number;
  inside: SurfaceId;
  reveal?: SurfaceId;
  windows: readonly Opening[];
  /** The doorways' places along z, and their size. */
  doors: { left?: number; right?: number; w: number; h: number };
  tone: Tone4;
  seed: number;
}
/** How light a wall is at a point: which wall, how far along it from the room's middle, and how high. */
type Tone4 = (side: "back" | "left" | "stub", x: number, y: number) => number;

/** A room's four walls: the back and the left one whole, the others cut down. */
function shell({ w, d, thick, high, left = high, top, inside, reveal, windows, doors, tone, seed }: Shell): Drawn[] {
  const [x, z] = [w / 2, d / 2];
  const common = { thick, face: inside, back: "plasterWorn" as const, edge: "wallCut" as const, uneven: 0.012, cell: 0.24, ...(reveal ? { reveal } : {}) };
  const door = (at: number | undefined, way: 1 | -1): Opening[] => (at === undefined ? [] : [{ x: at * way, y: 0, w: doors.w, h: doors.h }]);
  return [
    ...stand(wall({ ...common, long: [-x - thick, x], high: [0, high], holes: windows, tone: (p, q) => tone("back", p, q), seed, ...(top ? { top } : {}) }), [0, 0, -z], FACES.back),
    ...stand(wall({ ...common, long: [-z, z], high: [0, left], holes: door(doors.left, -1), tone: (p, q) => tone("left", -p, q), seed: seed + 1 }), [-x, 0, 0], FACES.left),
    ...stand(wall({ ...common, long: [-z - thick, z], high: [0, STUB], holes: door(doors.right, 1), tone: (p, q) => tone("stub", p, q), seed: seed + 2 }), [x, 0, 0], FACES.right),
    ...stand(wall({ ...common, long: [-x - thick, x + thick], high: [0, STUB], tone: (p, q) => tone("stub", p, q), seed: seed + 3 }), [0, 0, z], FACES.front),
    // The front stub's right end is the house's outside, and not a cut.
    { surface: "plasterWorn", geometry: put(box(0.012, STUB - 0.003, thick), [x + thick + 0.002, (STUB - 0.003) / 2, z + thick / 2]) },
  ];
}
/** The walls' bodies: whole on every side, but for the doorways. */
const shellBody = ({ w, d, thick, doors }: Pick<Shell, "w" | "d" | "thick" | "doors">): BodyBox[] => {
  const [x, z] = [w / 2, d / 2];
  const gap = (at?: number): V2[] => (at === undefined ? [] : [[at, doors.w - 0.2]]);
  return [
    ...wallBody(-x - thick, x + thick, [-z - thick, -z], BLOCKS),
    ...wallBody(-x - thick, x + thick, [z, z + thick], BLOCKS),
    ...wallBody(-z, z, [-x - thick, -x], BLOCKS, gap(doors.left), true),
    ...wallBody(-z, z, [x, x + thick], BLOCKS, gap(doors.right), true),
  ];
};

// ---- The lord's room.

const LORD = { w: 6, d: 5, thick: 0.42, high: 3.15, doors: { left: 0.75, right: 0.75, w: 1.24, h: 2.2 } };
const LORD_WINDOWS: readonly Opening[] = [{ x: -0.75, y: 0.82, w: 1.02, h: 1.86 }, { x: 1.45, y: 0.82, w: 1.02, h: 1.86 }];

/** The stove in the corner, of white tiles, from the floor nearly to the ceiling. */
const STOVE = { x0: -2.98, x1: -2.02, z0: -2.48, z1: -1.7, high: 2.62 };
function tiledStove(): Drawn[] {
  const { x0, x1, z0, z1, high } = STOVE;
  const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  const out: Drawn[] = [];
  const add = (surface: SurfaceId, geometry: ReturnType<typeof box>, k = 1) => out.push({ surface, geometry: toned(geometry, k) });
  add("tileWhite", put(hewn(w, 0.2, d, 0.02, 0.003), [cx, 0.1, cz]), 0.82);
  add("mortar", put(box(w - 0.2, high - 0.3, d - 0.2), [cx, high / 2, cz]), 0.7);
  const rows = 10;
  const [y0, y1] = [0.21, high - 0.2];
  const th = (y1 - y0) / rows;
  // Tiles on the two sides one sees, no two set quite alike. The stove draws in above its middle.
  const course = (n: number, long: number, j: number, place: (a: number, y: number, tw: number, inset: number) => void) => {
    const inset = j >= 6 ? 0.07 : 0.02;
    const l = long - 2 * inset;
    for (let i = 0; i < n; i++) place(-l / 2 + (l / n) * (i + 0.5), y0 + th * (j + 0.5), l / n, inset);
  };
  for (let j = 0; j < rows; j++) {
    course(4, w, j, (a, y, tw, inset) => {
      if (j < 2 && a > -0.26 && a < 0.26 && j === 1) return;
      add("tileWhite", put(hewn(tw - 0.008, th - 0.008, 0.06, 0.01, 0.0015), [cx + a, y, z1 - inset - 0.03 + 0.003 * (hash3(j, a, 1) - 0.5)]), 0.9 + 0.13 * hash3(j, a * 9, 2));
    });
    course(3, d, j, (a, y, tw, inset) => add("tileWhite", put(hewn(0.06, th - 0.008, tw - 0.008, 0.01, 0.0015), [x1 - inset - 0.03 + 0.003 * (hash3(j, a, 5) - 0.5), y, cz + a]), 0.9 + 0.13 * hash3(j, a * 9, 7)));
  }
  add("tileWhite", put(hewn(w - 0.02, 0.08, d - 0.02, 0.02, 0.002), [cx, y0 + th * 6, cz]), 0.95);
  add("tileWhite", put(hewn(w - 0.02, 0.09, d - 0.02, 0.02, 0.002), [cx, high - 0.16, cz]), 0.95);
  add("tileWhite", put(hewn(w + 0.06, 0.12, d + 0.06, 0.03, 0.002), [cx + 0.02, high - 0.06, cz + 0.02]));
  // The iron door of the fire, and the plate on the floor before it.
  const y = y0 + th * 1.5;
  add("iron", put(hewn(0.47, th + 0.02, 0.05, 0.008, 0.001), [cx, y, z1 - 0.03]));
  add("iron", put(hewn(0.36, th - 0.07, 0.03, 0.008, 0.001), [cx, y, z1 + 0.005]), 1.3);
  add("iron", rod([cx + 0.11, y + 0.01, z1 + 0.02], [cx + 0.11, y - 0.07, z1 + 0.045], 0.012, 0.012, 6));
  add("iron", put(hewn(0.8, 0.012, 0.42, 0.004, 0.001), [cx, 0.026, z1 + 0.24]), 1.2);
  return out;
}

function lordsRoom(): Drawn[] {
  const { w, d, thick, high, doors } = LORD;
  const [x, z] = [w / 2, d / 2];
  const out = shell({
    ...LORD, inside: "gluePaintRed", reveal: "limewash", windows: LORD_WINDOWS, seed: 80,
    tone: (side, p, y) => (side === "stub" ? 0.8 : dusk(side === "back" ? x : z, p, y) * (1 - 0.14 * ease(1.1, 0, Math.abs(p + 2.5) + Math.max(0, 2.3 - y)) * (side === "back" ? 1 : 0))),
  });
  out.push(...plankFloor(w, d, "woodFloor", 81));
  // Along the foot of the walls a painted board, and along the top the white moulding of the ceiling, and its edge.
  const skirt = (from: number, to: number, side: keyof typeof FACES, high_ = 0.2) => stand([{ surface: "paintDark" as const, geometry: toned(put(hewn(to - from, high_, 0.05, 0.012, 0.002), [(from + to) / 2, high_ / 2 + 0.02, 0.018]), 1.1) }], side === "back" ? [0, 0, -z] : side === "left" ? [-x, 0, 0] : side === "right" ? [x, 0, 0] : [0, 0, z], FACES[side]);
  out.push(...skirt(STOVE.x1, x, "back"), ...skirt(-z, -doors.left - doors.w / 2, "left"), ...skirt(-doors.left + doors.w / 2, z, "left"));
  const mould = (from: number, to: number): Drawn[] => ([[0.1, 0.07, 0.16], [0.07, 0.13, 0.08], [0.1, 0.24, 0]] as const).map(([h, deep, down]) => ({ surface: "limewash", geometry: toned(put(hewn(to - from, h, deep + 0.03, 0.02, 0.002), [(from + to) / 2, high - down - h / 2 + 0.02, (deep - 0.03) / 2]), 1.08) }));
  out.push(...stand(mould(-x, x), [0, 0, -z]), ...stand(mould(-z, z), [-x, 0, 0], FACES.left));
  for (const o of LORD_WINDOWS) {
    out.push(...stand(windowIn({ w: o.w, h: o.h, panes: [2, 4], transom: 0.75, frame: "paintWhite", pane: "glass", bar: 0.034, deep: 0.09 }), [o.x, o.y, -z - thick + 0.16]));
    out.push({ surface: "paintWhite", geometry: put(hewn(o.w + 0.2, 0.05, 0.36, 0.014, 0.002), [o.x, o.y + 0.012, -z - 0.09]) });
  }
  out.push(...tiledStove());
  const leaf = (seed: number) => doorLeaf({ w: doors.w - 0.22, h: doors.h - 0.13, panels: [1, 3], surface: "paintWhite", seed });
  out.push(...doorIn("left", x, doors.left, doors.w, doors.h, thick, leaf(1), "paintWhite", "woodScrubbed"), ...doorIn("right", x, doors.right, doors.w, doors.h, thick, leaf(2), "paintWhite", "woodScrubbed"));
  return out;
}

const manorRoom: MadeThing = {
  id: "manor-room",
  name: "Lord's room",
  category: "building",
  settings: ["house"],
  draw: lordsRoom,
  states: {
    shut: { label: "Both doors shut" },
    open: { label: "The left door open", parts: { "door-left": swung("left", LORD.w / 2, LORD.doors.left, LORD.doors.w) }, seconds: 1.2 },
    both: { label: "Both doors open", parts: { "door-left": swung("left", LORD.w / 2, LORD.doors.left, LORD.doors.w), "door-right": swung("right", LORD.w / 2, LORD.doors.right, LORD.doors.w) }, seconds: 1.2 },
  },
  body: [
    ...shellBody(LORD),
    solid(STOVE.x0, STOVE.x1, STOVE.z0, STOVE.z1, STOVE.high),
    ...leafBody("left", LORD.w / 2, LORD.doors.left, LORD.doors.w, ["shut"], ["open", "both"]),
    ...leafBody("right", LORD.w / 2, LORD.doors.right, LORD.doors.w, ["shut", "open"], ["both"]),
  ],
  references: [
    { title: "Palmse manor, interior.JPG", maker: "Ivo Kruusamägi", year: "2008", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Palmse_manor,_interior.JPG", licence: "CC BY-SA 3.0", took: "The plain dark red walls, the grey-green skirting, the white moulding under the ceiling, the deep pale window openings and the plank floor" },
  ],
  changed: "Smaller, and emptied of its furniture and pictures, so that a level can furnish it. Nothing is made beyond the windows. Cut away in front and on the right.",
  guessed: "The tiled stove, its size and its corner. The doors: where they are, and their panels.",
};

// ---- The kitchen in the cellar.

const COOK = { w: 6, d: 5, thick: 0.45, doors: { right: 0.7, w: 1.24, h: 2.15 } };
/** The vault: where it springs from the walls, and how high it rises over that in the middle. */
const VAULT = { foot: 1.72, rise: 1.24, thick: 0.24 };
const underVault = (x: number): number => VAULT.foot + VAULT.rise * Math.sqrt(Math.max(0, 1 - (x / (COOK.w / 2)) ** 2));
const COOK_WINDOW: Opening = { x: 2.02, y: 1.5, w: 0.86, h: 0.66 };
/** The raised hearth in the corner, and the hood over it. */
const HEARTH = { x0: -2.86, x1: -1.36, z0: -2.5, z1: -1.3, high: 0.86, hood: 1.78 };
const DRESSER = { x0: -0.98, x1: 2.72, deep: 0.52, high: 0.9, shelf: 1.74, shelfTo: 1.42 };

/**
 * What is left of the vault where it is cut away: it leans in from the left wall, and a band of it
 * crosses the back wall as an arch, deeper over the hearth. `u` goes over the arch from the left
 * wall to the right, and `v` from the back wall forwards.
 */
function vault(): Drawn[] {
  const [half, back, front] = [COOK.w / 2, -COOK.d / 2, COOK.d / 2];
  const reach = (u: number) => mix(front - back, mix(0.95, 0.42, ease(0.28, 0.5, u)), ease(0.1, 0.235, u));
  const inner = (u: number, v: number, out = 0): V3 => {
    const a = u * Math.PI;
    const roll = 0.02 * (smooth(u * 9, v * 5, 3) - 0.5);
    return [-Math.cos(a) * (half + out - roll), VAULT.foot + Math.sin(a) * (VAULT.rise + (out * VAULT.thick) / 0.45 - roll), back - 0.1 + v * (reach(u) + 0.1)];
  };
  const thick = COOK.thick;
  // Darker towards the corners, and black with smoke over the hearth.
  const shade = (x: number, y: number, z: number) => {
    const smoke = ease(1.15, 0.1, Math.hypot(x + 2.1, z + 1.9)) * ease(1.7, 2.6, y);
    return (0.9 + 0.1 * ease(back, back + 0.8, z)) * (1 - 0.5 * smoke);
  };
  const cutEdge = (v: number, flip: boolean) => sheet(44, 1, (u, k) => inner(u, v, k * thick), { flip });
  return [
    { surface: "limewash", geometry: toned(sheet(44, 14, (u, v) => inner(u, v), { flip: true }), shade) },
    { surface: "wallCut", geometry: toned(sheet(44, 14, (u, v) => inner(u, v, thick)), 0.9) },
    { surface: "wallCut", geometry: cutEdge(1, true) },
    // Its back edge shows above the back wall, from behind.
    { surface: "wallCut", geometry: cutEdge(0, false) },
    { surface: "wallCut", geometry: put(box(thick, 0.02, reach(1)), [half + thick / 2, VAULT.foot, back + reach(1) / 2]) },
  ];
}

/** An arched opening's outline for a board of plaster `w` by `h`: a flat piece with a doorway-like arch cut up from its foot. */
const arched = (w: number, h: number, half: number, foot: number, top: number): V2[] => {
  const arch = Array.from({ length: 13 }, (_, i): V2 => {
    const a = (i / 12) * Math.PI;
    return [Math.cos(a) * half, foot + Math.sin(a) ** 0.8 * (top - foot)];
  });
  return [[-w / 2, 0], [-w / 2, h], [w / 2, h], [w / 2, 0], [half, 0], ...arch, [-half, 0]];
};

/** A fire laid of split logs, and the ash under it. Lit, there are embers and flames; out, the logs are charred. */
function fire(x: number, y: number, z: number): Drawn[] {
  const out: Drawn[] = [{ surface: "ash", geometry: toned(put(ball(0.3, [1, 0.16, 0.8], 0.2, 2), [x, y + 0.02, z]), 0.7) }];
  const logs: [V3, V3][] = [[[-0.28, 0.06, 0.1], [0.24, 0.08, -0.06]], [[-0.22, 0.07, -0.12], [0.27, 0.06, 0.09]], [[-0.24, 0.15, 0.0], [0.22, 0.15, 0.03]]];
  for (const [a, b] of logs) out.push({ surface: "woodCharred", geometry: rod([x + a[0], y + a[1], z + a[2]], [x + b[0], y + b[1], z + b[2]], 0.05, 0.043, 7, 0.008) });
  for (let i = 0; i < 9; i++) out.push({ surface: "emberCrust", part: "fire", geometry: put(ball(0.045 + 0.02 * hash3(i, 2, 1), [1, 0.8, 1], 0.25, 1), [x + (hash3(i, 1, 1) - 0.5) * 0.42, y + 0.07 + 0.05 * hash3(i, 4, 1), z + (hash3(i, 1, 7) - 0.5) * 0.3]) });
  return out;
}
/** The flames, made at the origin, where they flicker, and set on the hearth by the lit state. */
function flames(): Drawn[] {
  const out: Drawn[] = [];
  for (const [x, z, h, r, lean] of [[-0.13, 0.03, 0.34, 0.07, -0.04], [0.02, -0.02, 0.46, 0.085, 0.03], [0.15, 0.04, 0.3, 0.065, 0.05], [0.05, 0.09, 0.22, 0.05, -0.02], [-0.05, -0.08, 0.27, 0.055, 0.02]] as const) {
    const tongue = (k: number) => bent([[x, 0.05, z], [x + lean * 0.3, 0.05 + h * 0.35 * k, z], [x - lean * 0.5, 0.05 + h * 0.7 * k, z + 0.01], [x + lean, 0.05 + h * k, z]], (t) => r * k * (t < 0.3 ? 0.55 + 1.5 * t : 1 - ((t - 0.3) / 0.7) ** 1.25) + 0.002, 7, 9);
    out.push({ surface: "flameEdge", part: "flames", geometry: tongue(1) }, { surface: "flame", part: "flames", geometry: tongue(0.66) });
  }
  return out;
}
const FIRE: V3 = [(HEARTH.x0 + HEARTH.x1) / 2, HEARTH.high + 0.05, (HEARTH.z0 + HEARTH.z1) / 2 + 0.02];

/** The hearth: a table of whitewashed brick on arches, an iron-edged slab with the fire on it, and a sheet-iron hood on two posts. */
function hearth(): Drawn[] {
  const { x0, x1, z0, z1, high, hood } = HEARTH;
  const [w, d, cx, cz] = [x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2];
  const out: Drawn[] = [];
  const add = (surface: SurfaceId, geometry: ReturnType<typeof box>, k: number | ((x: number, y: number, z: number) => number) = 1) => out.push({ surface, geometry: toned(geometry, k) });
  const worn = (_: number, y: number) => 0.78 + 0.22 * ease(0.05, 0.5, y);
  add("limewash", put(cut(arched(w, high - 0.06, 0.46, 0.2, 0.62), 0.2, [], 0.012), [cx, 0, z1 - 0.1]), worn);
  add("limewash", put(cut(arched(d - 0.22, high - 0.06, 0.32, 0.2, 0.6), 0.2, [], 0.012), [x1 - 0.1, 0, cz - 0.1], [0, QUARTER, 0]), worn);
  // Inside it is dark: the two far sides, the floor, and firewood kept dry.
  add("limewash", put(box(w - 0.1, high - 0.1, 0.04), [cx, high / 2, z0 + 0.03]), 0.42);
  add("limewash", put(box(0.06, high - 0.1, d - 0.12), [x0 + 0.03, high / 2, cz]), 0.42);
  add("flagstone", put(hewn(w + 0.16, 0.09, d + 0.1, 0.03, 0.006), [cx + 0.05, 0.045, cz + 0.05]), 0.92);
  for (const [i, [px, py]] of [[-0.24, 0.15], [-0.11, 0.15], [0.03, 0.155], [0.17, 0.15], [-0.17, 0.26], [-0.02, 0.265], [0.11, 0.26]].entries()) add("wood", rod([cx + px!, py!, z1 - 0.3], [cx + px! + 0.02, py!, z1 - 0.85], 0.06, 0.055, 7, 0.008), 0.85 + 0.2 * hash3(i, 1, 1));
  // The slab: brick, with a dark wooden edge, as one leans on.
  add("brick", put(hewn(w - 0.12, 0.06, d - 0.12, 0.01, 0.003), [cx, high + 0.012, cz]), 0.72);
  add("woodDark", put(hewn(w + 0.06, 0.09, 0.1, 0.012, 0.003), [cx, high, z1 + 0.0]));
  add("woodDark", put(hewn(0.1, 0.088, d - 0.02, 0.012, 0.003), [x1, high, cz - 0.04]));
  out.push(...fire(...FIRE));
  // A grate over the fire on four feet, bars and all, for pots to stand on.
  const gy = high + 0.42;
  const [gw, gd] = [0.72, 0.52];
  for (const s of [-1, 1]) {
    add("iron", rod([FIRE[0] - gw / 2, gy, FIRE[2] + (s * gd) / 2], [FIRE[0] + gw / 2, gy, FIRE[2] + (s * gd) / 2], 0.016, 0.016, 6));
    for (const t of [-1, 1]) add("iron", rod([FIRE[0] + (t * gw) / 2, high + 0.03, FIRE[2] + (s * gd) / 2], [FIRE[0] + (t * gw) / 2, gy + 0.07, FIRE[2] + (s * gd) / 2], 0.018, 0.015, 6));
  }
  for (let i = 0; i <= 7; i++) add("iron", rod([FIRE[0] - gw / 2 + (gw * i) / 7, gy + 0.012, FIRE[2] - gd / 2 - 0.02], [FIRE[0] - gw / 2 + (gw * i) / 7, gy + 0.012, FIRE[2] + gd / 2 + 0.02], 0.011, 0.011, 5));
  // The hood: a band round it, and four sides that lean in to a flue which goes up through the vault.
  for (const x of [x0 + 0.08, x1 - 0.06]) add("iron", rod([x, high + 0.03, z1 - 0.06], [x, hood + 0.03, z1 - 0.06], 0.03, 0.027, 8, 0.003));
  const band = 0.17;
  add("iron", put(hewn(w + 0.06, band, 0.03, 0.006, 0.002), [cx, hood + band / 2, z1 + 0.01]), 0.95);
  for (const x of [x0 - 0.01, x1 + 0.01]) add("iron", put(hewn(0.03, band, d, 0.006, 0.002), [x, hood + band / 2, cz]), 0.95);
  const [fx, fz, fw] = [cx - 0.02, z0 + 0.42, 0.2];
  const [b, t] = [hood + band - 0.01, hood + band + 0.52];
  const low: V3[] = [[x0 - 0.02, b, z1 + 0.02], [x1 + 0.02, b, z1 + 0.02], [x1 + 0.02, b, z0], [x0 - 0.02, b, z0]];
  const up: V3[] = [[fx - fw, t, fz + fw], [fx + fw, t, fz + fw], [fx + fw, t, fz - fw], [fx - fw, t, fz - fw]];
  for (let i = 0; i < 4; i++) {
    const [p, q, r, s] = [low[i]!, low[(i + 1) % 4]!, up[(i + 1) % 4]!, up[i]!];
    const side = (u: number, v: number): V3 => [0, 1, 2].map((k) => mix(mix(p[k]!, q[k]!, u), mix(s[k]!, r[k]!, u), v)) as unknown as V3;
    add("iron", sheet(4, 4, side), (_, y) => 1.05 - 0.2 * ease(b, t, y));
    add("soot", sheet(1, 1, (u, v) => { const o = side(u, v); return [mix(o[0], cx, 0.03), o[1] - 0.02, mix(o[2], cz, 0.03)]; }, { flip: true }));
  }
  for (const [i, p] of low.entries()) add("iron", rod(p, up[i]!, 0.016, 0.014, 5));
  add("iron", put(hewn(2 * fw, 0.34, 2 * fw, 0.01, 0.003), [fx, t + 0.1, fz]), 0.9);
  return out;
}

/** A copper pot or pan, tinned dark inside, with a straight iron handle to one side, `way` radians round from +x. */
function pan(at: V3, r: number, h: number, way: number, lid = false): Drawn[] {
  const line: V2[] = lid ? [[0, 0], [r, 0], [r, h], [r + 0.012, h + 0.005], [r + 0.012, h + 0.02], [r * 0.5, h + 0.045], [0, h + 0.05]] : [[0, 0], [r * 0.96, 0], [r, 0.02], [r, h], [r + 0.008, h + 0.006], [r - 0.012, h + 0.002], [r - 0.014, 0.02], [0, 0.016]];
  const [c, s] = [Math.cos(way), -Math.sin(way)];
  const from = r * 0.98;
  return [
    { surface: "copperDull", geometry: put(turned(line, 20), at) },
    { surface: "iron", geometry: rod([at[0] + c * from, at[1] + h * 0.8, at[2] + s * from], [at[0] + c * (from + 0.24), at[1] + h * 0.8 + 0.06, at[2] + s * (from + 0.24)], 0.014, 0.011, 6) },
    ...(lid ? [{ surface: "iron" as const, geometry: put(ball(0.022, [1, 0.8, 1], 0, 1), [at[0], at[1] + h + 0.062, at[2]]) }] : []),
  ];
}
/** The same hung flat against a wall by its handle, its hollow to the wall. */
function hung(x: number, y: number, z: number, r: number, h: number): Drawn[] {
  const line: V2[] = [[0, h], [r * 0.93, h], [r, h - 0.02], [r + 0.012, 0.004], [r, 0], [0, 0.004]];
  return [
    { surface: "copperDull", geometry: put(turned([...line].reverse(), 22), [x, y - 0.28 - r, z], [QUARTER, 0, 0]) },
    { surface: "iron", geometry: rod([x, y - 0.27, z + 0.02], [x, y + 0.01, z + 0.025], 0.014, 0.011, 6) },
  ];
}

/** The dresser built along the back wall: cupboards under a thick top, and a shelf on posts over most of it, with pans. */
function dresser(): Drawn[] {
  const { x0, x1, deep, high, shelf, shelfTo } = DRESSER;
  const back = -COOK.d / 2;
  const front = back + deep;
  const out: Drawn[] = [];
  const add = (geometry: ReturnType<typeof box>, k = 1, surface: SurfaceId = "woodDark") => out.push({ surface, geometry: toned(geometry, k) });
  const w = x1 - x0;
  add(put(box(w - 0.06, high - 0.14, deep - 0.08), [(x0 + x1) / 2, (high - 0.14) / 2 + 0.08, back + (deep - 0.08) / 2]), 0.6);
  add(put(hewn(w + 0.08, 0.06, deep + 0.06, 0.014, 0.003), [(x0 + x1) / 2, high - 0.03, back + deep / 2 + 0.03]), 1.12);
  add(put(hewn(w, 0.1, deep - 0.05, 0.01, 0.003), [(x0 + x1) / 2, 0.06, back + (deep - 0.05) / 2]), 0.7);
  const n = 5;
  for (let i = 0; i <= n; i++) add(put(hewn(0.09, high - 0.06, 0.07, 0.01, 0.002), [x0 + 0.045 + ((w - 0.09) * i) / n, (high - 0.06) / 2 + 0.005, front - 0.035]));
  for (let i = 0; i < n; i++) {
    const pitch = (w - 0.09) / n;
    const x = x0 + 0.045 + pitch * (i + 0.5);
    const [dw, dh] = [pitch - 0.1, high - 0.26];
    // One of its doors never quite shuts.
    const ajar = i === 3 ? 0.16 : 0;
    const door: Drawn[] = [];
    for (const g of boards({ long: [0, dw], high: [0, dh], wide: [0.13, 0.19], thick: 0.026, seed: 90 + i })) door.push({ surface: "woodDark", geometry: toned(g, 1.18) });
    for (const y of [0.09, dh - 0.09]) door.push({ surface: "iron", geometry: put(box(dw * 0.72, 0.035, 0.012), [dw * 0.36, y, 0.034]) });
    door.push({ surface: "iron", geometry: put(ball(0.022, [1, 1, 0.8], 0, 1), [dw - 0.05, dh * 0.55, 0.045]) });
    out.push(...stand(door, [x - dw / 2, 0.14, front - 0.055], -ajar));
  }
  // Two posts, a board between them with hooks, and the shelf on top.
  for (const x of [x0 + 0.06, shelfTo - 0.06]) {
    add(put(hewn(0.08, shelf - high + 0.02, 0.09, 0.01, 0.002), [x, (shelf + high) / 2, back + 0.12]));
    add(put(hewn(0.05, 0.2, 0.2, 0.012, 0.002), [x, shelf - 0.12, back + 0.22]));
  }
  add(put(hewn(shelfTo - x0, 0.045, 0.34, 0.01, 0.003), [(x0 + shelfTo) / 2, shelf, back + 0.19]), 1.12);
  add(put(hewn(shelfTo - x0 - 0.1, 0.16, 0.03, 0.008, 0.002), [(x0 + shelfTo) / 2, shelf - 0.11, back + 0.07]));
  const y = shelf + 0.023;
  const z = back + 0.2;
  out.push(...pan([x0 + 0.28, y, z], 0.14, 0.17, 0.35), ...pan([x0 + 0.78, y, z], 0.125, 0.2, -0.2, true), ...pan([x0 + 1.28, y, z], 0.15, 0.13, 0.25), ...pan([x0 + 1.78, y, z], 0.115, 0.15, -0.3, true), ...pan([x0 + 2.16, y, z + 0.01], 0.09, 0.1, 0.9));
  out.push(...hung(x0 + 0.42, shelf - 0.1, back + 0.11, 0.17, 0.06), ...hung(x0 + 0.9, shelf - 0.1, back + 0.11, 0.13, 0.07), ...hung(x0 + 1.36, shelf - 0.1, back + 0.11, 0.155, 0.05));
  // A ladle and a skimmer by the last pan.
  for (const [i, x] of [x0 + 1.75, x0 + 1.95].entries()) {
    add(rod([x, shelf - 0.09, back + 0.1], [x + 0.01, shelf - 0.5, back + 0.1], 0.011, 0.013, 6), 1, "iron");
    out.push({ surface: i ? "iron" : "copperDull", geometry: put(ball(0.055, [1, 1, 0.5], 0, 2), [x + 0.01, shelf - 0.54, back + 0.11]) });
  }
  // A wide basin stands on the dresser, under the window.
  out.push({ surface: "copperDull", geometry: put(turned([[0, 0], [0.17, 0], [0.24, 0.11], [0.26, 0.115], [0.25, 0.125], [0.23, 0.118], [0.16, 0.02], [0, 0.018]], 26), [2.05, high, back + 0.29]) });
  return out;
}

function kitchen(): Drawn[] {
  const { w, d, thick, doors } = COOK;
  const [x, z] = [w / 2, d / 2];
  const sooty = (p: number, y: number) => 1 - 0.42 * ease(1.25, 0.15, Math.abs(p - FIRE[0])) * ease(0.8, 1.5, y);
  const out = shell({
    ...COOK, high: VAULT.foot + VAULT.rise + 0.05, left: VAULT.foot, top: (p) => underVault(p * 0.93) + 0.06, inside: "limewash", windows: [COOK_WINDOW], seed: 100,
    tone: (side, p, y) => (side === "stub" ? 0.8 : side === "back" ? dusk(x, p, y) * sooty(p, y) * (0.5 + 0.5 * ease(-0.05, 0.22, underVault(p) - y)) : dusk(z, p, y) * (1 - 0.25 * ease(1.1, 0, Math.abs(p + 1.9)) * ease(0.8, 1.5, y))),
  });
  // What is left of the right wall at the back, which carries the vault's end.
  out.push(...stand(wall({ long: [-z, -z + 0.42], high: [STUB, VAULT.foot], thick, face: "limewash", back: "plasterWorn", edge: "wallCut", tone: (_, y) => 0.72 + 0.2 * ease(0, 1.3, y), seed: 104 }), [x, 0, 0], FACES.right));
  out.push(...vault());
  // Its floor: slabs of stone in rows, no two as long, with dark joints.
  out.push({ surface: "mortar", geometry: toned(put(box(w, 0.02, d), [0, 0, 0]), 0.5) });
  for (const g of cover([[-x, 0.004, z], [x, 0.004, z], [x, 0.004, -z], [-x, 0.004, -z]], { wide: [0.6, 1.05], course: 0.625, thick: 0.018, gap: 0.014, spread: 0.06, seed: 105, tone: ([a, , b]) => 0.84 + 0.16 * ease(0, 1, Math.min(x - Math.abs(a), z - Math.abs(b))) })) out.push({ surface: "flagstone", geometry: g });
  out.push(...stand(windowIn({ w: COOK_WINDOW.w, h: COOK_WINDOW.h, panes: [2, 2], frame: "paintWhite", pane: "glass", bar: 0.034, deep: 0.09 }), [COOK_WINDOW.x, COOK_WINDOW.y, -z - thick + 0.14]));
  out.push(...hearth(), ...flames(), ...dresser());
  const leaf = doorLeaf({ w: doors.w - 0.22, h: doors.h - 0.13, kind: "boards", surface: "woodDark", seed: 6 });
  out.push(...doorIn("right", x, doors.right, doors.w, doors.h, thick, leaf, "woodDark", "flagstone"));
  return out;
}

const unlit = { fire: hidden, flames: hidden };
const manorKitchen: MadeThing = {
  id: "manor-kitchen",
  name: "Manor kitchen",
  category: "building",
  settings: ["house"],
  draw: kitchen,
  flickers: ["flames"],
  states: {
    shut: { label: "Its door shut, the fire out", parts: unlit },
    open: { label: "Its door open", parts: { ...unlit, "door-right": swung("right", COOK.w / 2, COOK.doors.right, COOK.doors.w) }, seconds: 1.2 },
    lit: { label: "A fire on the hearth", parts: { flames: { at: FIRE } } },
    "lit-open": { label: "A fire on the hearth and its door open", parts: { flames: { at: FIRE }, "door-right": swung("right", COOK.w / 2, COOK.doors.right, COOK.doors.w) }, seconds: 1.2 },
  },
  body: [
    ...shellBody(COOK),
    solid(HEARTH.x0 - 0.14, HEARTH.x1 + 0.05, HEARTH.z0, HEARTH.z1 + 0.05, 2.4),
    solid(DRESSER.x0 - 0.04, DRESSER.x1 + 0.04, -COOK.d / 2, -COOK.d / 2 + DRESSER.deep + 0.06, DRESSER.high),
    solid(DRESSER.x0, DRESSER.shelfTo, -COOK.d / 2, -COOK.d / 2 + 0.36, DRESSER.shelf + 0.2, DRESSER.shelf - 0.05),
    solid(COOK.w / 2, COOK.w / 2 + COOK.thick, -COOK.d / 2, -COOK.d / 2 + 0.42, BLOCKS),
    ...leafBody("right", COOK.w / 2, COOK.doors.right, COOK.doors.w, ["shut", "lit"], ["open", "lit-open"]),
  ],
  references: [
    { title: "Palmse manor house - kitchen.JPG", maker: "Pudelek (Marcin Szala)", year: "2011", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Palmse_manor_house_-_kitchen.JPG", licence: "CC BY-SA 3.0", took: "The raised hearth on arches, the hood on posts over it, and the grate" },
    { title: "Palmse gutshaus kueche.jpg", maker: "Jörg Rittmeister", year: "2009", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Palmse_gutshaus_kueche.jpg", licence: "CC BY-SA 3.0", took: "The dresser, the shelf, the copper pans and the stone slabs" },
    { title: "Palmse mõisaköök.JPG", maker: "Kärt Urman", year: "2013", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Palmse_m%C3%B5isak%C3%B6%C3%B6k.JPG", licence: "CC BY-SA 3.0", took: "The white vault and the small window high in the wall" },
  ],
  changed: "Put together from three views of one kitchen, and smaller. The vault covers only the back half, so that the room can be looked into. Fewer pans than there are, and larger.",
  guessed: "The dresser's doors, since the photographs show a museum's furnishing. The door on the right. How the flue goes into the vault.",
};

export default [manorHouse, manorRoom, manorKitchen] satisfies MadeThing[];
