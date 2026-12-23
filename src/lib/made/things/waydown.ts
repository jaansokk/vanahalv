// A way to the world under the ground, hidden under a stone: a grassy mound with a mouth of rough
// stones, as an old earth cellar has, and a great flat stone lying over it. Steps go down behind the
// mouth and end in the dark.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { box as block, hewn, merged, put, sheet, type Drawn, type V2, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";
import { tuft } from "./folded";
import { boulder, commons, ease, rolls, shaded } from "./shore";

/** Half the ground it brings. */
const [LONG, DEEP] = [5, 4.5];
/** The stair: half as wide as this, from here in front to where it ends, and how far down that is. */
const HALF = 0.55;
const STAIR = { from: 1.72, to: -1.58, steps: 12, down: 2.4 };
const END = -2.3;
/** The lintel's underside and top, and its front. */
const LINTEL = { under: 0.87, top: 1.15, front: 0.08 };
/** The opening slopes from the lintel down to the ground, and the stone lies on it. */
const slant = (z: number) => 0.06 + 0.92 * Math.min(1, Math.max(0, (STAIR.from - z) / (STAIR.from - LINTEL.front)));
const TILT = Math.atan2(0.92, STAIR.from - LINTEL.front);

/** How high the stair is at `z`, as a slope, and the roof over it. */
const stair = (z: number) => -STAIR.down * Math.min(1, Math.max(0, (STAIR.from - z) / (STAIR.from - STAIR.to)));
const roof = (z: number) => LINTEL.under + Math.min(0, stair(z) - stair(LINTEL.front)) * 0.78;

/** The daylight that gets down there. */
const light = (_: number, y: number, z: number) => 1 - 0.93 * ease(0.2, -1.75, y + 0.45 * Math.min(0, z));

/** The mound without its mouth: steep in the middle, with a long gentle foot. It is the ground's height everywhere. */
function mound(x: number, z: number): number {
  const [dx, dz] = [x / 3.5, (z + 1.3) / (z < -1.3 ? 3.05 : 3.1)];
  const r = Math.hypot(dx, dz) * (1 + 0.07 * rolls(x * 0.6, 3, z * 0.6));
  const top = 1.34 * ease(0.66, 0.26, r) * 0.68 + 1.34 * 0.32 * ease(1, 0.3, r);
  return top * (1 + 0.07 * rolls(x * 1.2, 6, z * 1.2)) + 0.014 * rolls(x * 2.4, 6, z * 2.4) * ease(1.25, 0.8, r);
}

/** Round the mouth once, `u` from 0 to 1, from its front left corner along the front: on its own edge, and on the rim of the ground. */
function round(u: number): { edge: V2; rim: V2 } {
  const q = (((u % 1) + 1) % 1) * 4;
  const side = Math.min(3, Math.floor(q));
  const a = 2 * (q - side) - 1;
  const [x, z] = ([[a, 1], [1, -a], [-a, -1], [-1, a]] as const)[side]!;
  const [back, front] = [LINTEL.front - 0.16, STAIR.from - 0.04];
  const wide = 0.95 + 0.05 * rolls(z * 3, 11, x);
  return { edge: [x * wide, (back + front) / 2 + (z * (front - back)) / 2 + 0.03 * rolls(x * 4, 12, z) * (z < 0 ? 1 : 0.4)], rim: [x * LONG, z * DEEP] };
}

/** The ground at a share `k` of the way from the mouth's edge to the rim. At the edge it lies up against the stones. */
function groundAt(u: number, k: number): V3 {
  const { edge, rim } = round(u);
  const [x, z] = [edge[0] + (rim[0] - edge[0]) * k, edge[1] + (rim[1] - edge[1]) * k];
  return [x, banked(x, z, edge) * ease(1, 0.86, k), z];
}
/** How high the ground is at `x` and `z`, which lies up against the stones at `edge`, wider in some places than in others. */
function banked(x: number, z: number, edge: V2): number {
  const stones = edge[1] < LINTEL.front ? LINTEL.top + 0.05 : slant(edge[1]) - 0.02;
  const near = ease(0.95 + 0.5 * rolls(x * 1.3, 41, z * 1.3), 0.06, Math.hypot(x - edge[0], z - edge[1]));
  return mound(x, z) * (1 - near) + stones * near;
}
/** The same in front of the mouth, for what lies on the ground there. */
const before = (x: number, z: number) => Math.max(0, banked(x, z, [Math.max(-0.95, Math.min(0.95, x)), Math.min(STAIR.from - 0.04, z)]));

/** Stones that have come off it: where each lies, how large it is, and what it is. */
const LOOSE: readonly [number, number, number, SurfaceId][] = [
  [1.42, 1.62, 0.25, "granite"], [1.85, 1.2, 0.17, "graniteRed"], [1.3, 2.16, 0.13, "fieldstone"], [2.45, 1.75, 0.2, "fieldstone"], [2.2, 2.35, 0.1, "granite"],
  [-1.36, 0.98, 0.19, "graniteRed"], [-1.55, 0.35, 0.16, "granite"], [-3.95, 2.7, 0.22, "granite"], [-2.35, 0.1, 0.12, "fieldstone"], [3.5, -0.4, 0.24, "graniteRed"],
];

function ground(): Drawn[] {
  const random = mulberry32(5151);
  const between = (a: number, b: number) => a + (b - a) * random();
  const out: Drawn[] = [];
  const ROWS = 40;
  out.push({ surface: "grass", geometry: sheet(224, ROWS + 2, (u, v) => {
    const row = Math.round(v * (ROWS + 2));
    // Folded down behind the stones at the mouth, and down at the rim.
    if (row === 0) {
      const [x, y, z] = groundAt(u, 0);
      return [x * 0.97, y - 0.13, z];
    }
    if (row === ROWS + 2) {
      const { rim } = round(u);
      return [rim[0] * (1 + 0.03 / LONG), -0.008, rim[1] * (1 + 0.03 / DEEP)];
    }
    return groundAt(u, ((row - 1) / ROWS) ** 1.45);
  }) });

  const tufts: BufferGeometry[] = [];
  for (let i = 0; i < 620; i++) {
    // Thick round the mouth and over the lintel, thin farther off, longest on the mound.
    const [x, y, z] = groundAt(random(), i < 240 ? between(0.004, 0.05) : random() ** 1.4 * 0.96);
    if (z > STAIR.from - 0.1 && Math.abs(x) < 0.8 && z < 2.4) continue;
    tufts.push(put(tuft(between(0.1, 0.2) + 0.09 * ease(0.3, 1, y), 6, i, 0.75), [x, y - 0.005, z]));
  }
  out.push({ surface: "grass", geometry: merged(tufts) });

  // The loose stones, sunk in the grass on both sides.
  const loose: Partial<Record<SurfaceId, BufferGeometry[]>> = { fieldstone: [], granite: [], graniteRed: [] };
  LOOSE.forEach(([x, z, r, surface], i) => loose[surface]!.push(put(boulder(r, [1.15, 0.78, 1], i + 60, 3), [x, mound(x, z) + r * 0.28, z], [0, i * 1.3, 0])));
  for (const [surface, parts] of Object.entries(loose)) out.push({ surface: surface as SurfaceId, geometry: merged(parts) });
  return out;
}

/** A great flat stone about its middle, `wide` along x, `long` along z: split off along its bed, its outline broken and its edges worn. */
function flag(wide: number, long: number, thick: number, seed: number, around = 96): BufferGeometry {
  const ROWS: readonly V2[] = [[0.001, 1], [0.35, 1], [0.7, 1], [0.92, 1], [0.965, 0.95], [0.99, 0.72], [1, 0.5], [0.975, 0.3], [0.985, -0.35], [0.965, -0.8], [0.9, -1], [0.001, -1]];
  return sheet(around, ROWS.length - 1, (u, v) => {
    const a = u * 2 * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [k, y] = ROWS[Math.round(v * (ROWS.length - 1))]!;
    // Between a rectangle and an oval, with a corner gone.
    const square = (Math.abs(c) ** 8 + Math.abs(s) ** 8) ** (-1 / 8);
    const gone = 0.15 * Math.exp(-(((((a - 0.785 - 1.571 * Math.floor(seed)) % 6.283) + 9.425) % 6.283 - 3.142) ** 2) / 0.06);
    const r = k * square * (1 - gone + 0.09 * rolls(c * 1.8 + seed, 1, s * 1.8) + 0.03 * rolls(c * 6 + seed, y * 1.4, s * 6) + 0.012 * rolls(c * 17 + seed, y * 2, s * 17));
    const [x, z] = [(c * r * wide) / 2, (s * r * long) / 2];
    // Its upper face comes off in a thin layer on one side.
    const layer = 0.16 * ease(0.02, 0.05, 0.12 * rolls(x * 1.1 + seed, 7, z * 1.1) + 0.05 * rolls(x * 4, 7, z * 4 + seed));
    return [x, (thick / 2) * y * (1 + (y > 0 ? 0.2 * rolls(x * 1.6 + seed, 9, z * 1.6) - layer : 0.15 * rolls(x * 2, 9, z * 2 + seed))), z];
  }, { flip: true });
}

/** The walls of the stair, the stones along its edges, the lintel, the steps and the roof. */
function mouth(): Drawn[] {
  const random = mulberry32(818);
  const between = (a: number, b: number) => a + (b - a) * random();
  const stones: Partial<Record<SurfaceId, BufferGeometry[]>> = { fieldstone: [], granite: [], graniteRed: [], fieldstoneDark: [] };
  const kinds: readonly SurfaceId[] = ["fieldstone", "granite", "fieldstoneDark", "fieldstone", "graniteRed", "granite"];
  let n = 0;
  const lay = (g: BufferGeometry) => stones[kinds[Math.floor(random() * kinds.length)]!]!.push(shaded(g, light));
  for (const side of [-1, 1]) {
    // Dry-laid, in courses that aren't quite level, from under the steps to the edge or the roof.
    for (let y = -2.5; y < 1; ) {
      const high = between(0.13, 0.25);
      for (let z = END - 0.1 + between(-0.2, 0); z < STAIR.from; ) {
        const long = between(0.22, 0.62);
        const mid = z + long / 2;
        const top = mid > LINTEL.front ? slant(mid) - 0.1 : roof(mid) + 0.12;
        if (y + high / 2 > stair(mid) - 0.3 && y + high / 2 < top) {
          const g = hewn(0.32, high * 0.99, long * 0.98, between(0.02, 0.045), between(0.012, 0.024));
          lay(put(g, [side * (HALF + 0.14 + between(-0.02, 0.025)), y + high / 2 + 0.03 * rolls(mid, y, side), mid], [between(-0.04, 0.04), between(-0.07, 0.07), 0]));
        }
        n++;
        z += long * 0.97;
      }
      y += high * 0.96;
    }
    // Flat ones along the edge, for the great stone to lie on.
    for (let z = LINTEL.front + 0.14; z < STAIR.from + 0.12; z += between(0.3, 0.38)) {
      lay(put(boulder(0.5, [between(0.5, 0.62), 0.17, 0.42], n + 200, 3), [side * (HALF + between(0.2, 0.26)), slant(z) - 0.045, z], [TILT + between(-0.05, 0.05), between(-0.2, 0.2), side * between(-0.03, 0.06)]));
      n++;
    }
    // One that holds up the lintel's end.
    lay(put(boulder(0.5, [0.46, 0.34, 0.5], n + 200, 3), [side * (HALF + 0.3), LINTEL.under - 0.13, LINTEL.front - 0.2]));
    n++;
  }
  const out: Drawn[] = Object.entries(stones).map(([surface, parts]) => ({ surface: surface as SurfaceId, geometry: merged(parts) }));

  // The lintel, and flat stones behind it, each a step lower.
  const thick = LINTEL.top - LINTEL.under;
  out.push({ surface: "granite", geometry: put(flag(1.95, 0.5, thick, 4, 72), [0, LINTEL.under + thick / 2, LINTEL.front - 0.23], [0, 0.02, 0.012]) });
  const over: BufferGeometry[] = [];
  for (let z = LINTEL.front - 0.62; z > END - 0.2; z -= 0.4) over.push(shaded(put(flag(1.5, 0.52, 0.2, z * 3, 32), [0, roof(z + 0.2) + 0.1, z], [0, 0, between(-0.03, 0.03)]), light));
  out.push({ surface: "fieldstoneDark", geometry: merged(over) });

  // The steps: worn flat stones, no two alike.
  const steps: BufferGeometry[] = [];
  const [rise, tread] = [STAIR.down / STAIR.steps, (STAIR.from - STAIR.to) / STAIR.steps];
  for (let i = 0; i < STAIR.steps; i++) {
    const g = hewn(2 * HALF + 0.14, rise + 0.06, tread + 0.12, 0.035, 0.022);
    steps.push(shaded(put(g, [between(-0.02, 0.02), -(i + 1) * rise - (rise + 0.06) / 2 + 0.01, STAIR.from - (i + 0.5) * tread - 0.03], [between(-0.012, 0.012), between(-0.03, 0.03), between(-0.02, 0.02)]), light));
  }
  out.push({ surface: "fieldstone", geometry: merged(steps) });
  // Earth behind the stones, where they gape.
  out.push({ surface: "earthDark", geometry: merged(
    [-1, 1].map((side) => shaded(sheet(24, 6, (u, v) => {
      const z = END + (STAIR.from - END) * u;
      const [low, high] = [stair(z) - 0.3, z > LINTEL.front ? slant(z) - 0.1 : roof(z) + 0.2];
      return [side * (HALF + 0.17), low + (high - low) * v, z];
    }, { flip: side > 0 }), (x, y, z) => 0.6 * light(x, y, z))),
  ) });
  // Nothing is to be seen past the last step.
  out.push({ surface: "dark", geometry: merged([
    put(block(2 * HALF + 0.5, 2.6, 0.06), [0, -1.4, END]),
    put(block(2 * HALF + 0.5, 0.06, STAIR.to - END + 0.1), [0, -STAIR.down - 0.03, (STAIR.to + END) / 2]),
  ]) });
  return out;
}

/** The great stone, and where it lies once it has been shoved off, to the left, with its edge up on the mound's foot. */
const STONE = { wide: 1.98, long: 2.06, thick: 0.21 };
const LAID: V3 = [0, slant(0.92) + STONE.thick / 2 + 0.035, 0.94];
const SHOVED: V3 = [-2.5, 0.2, 1.62];

/** Where it scraped, `u` along the way it went, from in front of the mouth to where it lies, and `v` across. */
const dragged = (u: number, v: number): V2 => {
  const x = 0.75 - 3.0 * u;
  const middle = 2.28 - 0.3 * ease(0.1, 1, u);
  const half = 0.5 * ease(-0.12, 0.16, u) * (1 + 0.16 * rolls(u * 5, 21, Math.sign(v - 0.5) * 3) + 0.07 * rolls(u * 19, 21, Math.sign(v - 0.5) * 3));
  return [x + 0.05 * rolls(v * 6, 23, 1), middle + (2 * v - 1) * half];
};

function stone(): Drawn[] {
  const random = mulberry32(64);
  const between = (a: number, b: number) => a + (b - a) * random();
  const out: Drawn[] = [{ part: "stone", surface: "granite", geometry: flag(STONE.wide, STONE.long, STONE.thick, 2.3, 120) }];
  // Moss on it, in the hollows of its upper face.
  const moss: BufferGeometry[] = [];
  for (const [x, z, r] of [[-0.5, -0.78, 0.22], [-0.14, -0.86, 0.13], [0.62, -0.7, 0.17], [-0.8, -0.1, 0.12], [0.36, 0.3, 0.07], [0.5, 0.42, 0.05], [-0.3, 0.12, 0.05], [0.78, 0.5, 0.08]] as const) {
    moss.push(shaded(sheet(40, 4, (u, v) => {
      const a = u * 2 * Math.PI;
      const k = Math.max(0.001, v) * r * (1 + 0.3 * rolls(Math.cos(a) * 1.5 + x * 9, 2, Math.sin(a) * 1.5) + 0.3 * rolls(Math.cos(a) * 9 + x * 9, 2, Math.sin(a) * 9));
      const [px, pz] = [x + Math.cos(a) * k * 1.5, z + Math.sin(a) * k];
      return [px, (STONE.thick / 2) * (1 + 0.2 * rolls(px * 1.6 + 2.3, 9, pz * 1.6)) + 0.008 - 0.024 * v ** 4, pz];
    }, { flip: true }), () => 0.8));
  }
  out.push({ part: "stone", surface: "moss", geometry: merged(moss) });

  // While it lies there, grass has grown up all round it and over its edges.
  const grown: BufferGeometry[] = [];
  const [c, s] = [Math.cos(TILT), Math.sin(TILT)];
  const laid = (x: number, y: number, z: number): V3 => [x, LAID[1] + y * c - z * s, LAID[2] + y * s + z * c];
  for (let i = 0; i < 300; i++) {
    const a = between(0, 6.283);
    const square = (Math.abs(Math.cos(a)) ** 4.5 + Math.abs(Math.sin(a)) ** 4.5) ** (-1 / 4.5);
    const [x, , z] = laid(((Math.cos(a) * square * STONE.wide) / 2) * between(1, 1.09), 0, ((Math.sin(a) * square * STONE.long) / 2) * between(1, 1.07));
    const y = z < LINTEL.front ? LINTEL.top + 0.04 : Math.max(slant(z) - 0.03, z > STAIR.from ? 0 : -1);
    grown.push(put(tuft(between(0.15, 0.32), 7, i + 900, 0.65), [x, y, z]));
  }
  out.push({ part: "grown", surface: "grass", geometry: merged(grown) });
  // Turf that has crept over its edge from above and from both sides.
  out.push({ part: "grown", surface: "grass", geometry: sheet(90, 6, (u, v) => {
    const t = 2 * u - 1;
    // Along one side, over the top, and down the other.
    const [ex, ez, nx, nz]: [number, number, number, number] = Math.abs(t) < 0.34 ? [(t / 0.34) * 1.0, -1.04, 0, -1] : [Math.sign(t), -1.04 + ((Math.abs(t) - 0.34) / 0.66) * 2.0, Math.sign(t), 0];
    const row = Math.round(v * 6);
    const reach = 0.1 + 0.09 * rolls(t * 7, 31, 1) + 0.05 * rolls(t * 23, 31, 1);
    const o = [-reach, -reach * 0.8, -0.03, 0.05, 0.13, 0.25, 0.36][row]!;
    const lift = STONE.thick / 2 + [-0.03, 0.022, 0.03, 0.0, -0.09, -0.19, -0.3][row]!;
    const [x, y, z] = laid(ex + nx * o * (row > 4 ? 1.4 : 1), lift, ez + nz * o);
    // Its outer edge goes down into the bank, however low that is.
    const bank = banked(x, z, [Math.max(-0.95, Math.min(0.95, x)), Math.max(LINTEL.front - 0.16, Math.min(STAIR.from - 0.04, z))]);
    return [x, row === 6 ? Math.min(y, bank - 0.04) : row === 5 ? Math.min(y, bank + 0.03) : y, z];
  }, { flip: true }) });

  // The scrape: turf torn off, the earth pushed up along both its sides, and grooves where it dragged.
  out.push({ part: "scrape", surface: "earthDark", geometry: shaded(sheet(80, 22, (u, v) => {
    const [x, z] = dragged(u, v);
    const off = Math.abs(2 * v - 1);
    const groove = 0.02 * Math.max(0, Math.sin(v * 31 + 0.8 * rolls(u * 3, 25, v * 2))) ** 2;
    const bank = 0.05 * Math.exp(-(((off - 0.86) / 0.09) ** 2)) * (0.6 + 0.8 * rolls(u * 11, 26, Math.sign(v - 0.5)) ** 2);
    const under = off > 0.99 || u < 0.001 ? 0.07 : 0;
    return [x, before(x, z) + 0.034 - groove + bank - under + 0.008 * rolls(x * 9, 27, z * 9), z];
  }, { flip: true }), (x, _, z) => 0.92 + 0.2 * rolls(x * 3, 28, z * 3)) });
  const clods: BufferGeometry[] = [];
  for (let i = 0; i < 34; i++) {
    const [x, z] = dragged(between(0.04, 0.92), i % 2 ? between(0.86, 1.16) : between(-0.14, 0.12));
    const r = between(0.02, 0.055);
    if (z > STAIR.from + 0.08 || Math.abs(x) > 1.1) clods.push(put(boulder(r, [1.1, 0.8, 1], i + 400, 1), [x, before(x, z) + 0.025 + r * 0.4, z], [0, i, 0]));
  }
  out.push({ part: "scrape", surface: "earthDark", geometry: merged(clods) });
  return out;
}

/** Steps under the mound, the mound's steep middle, which she can't climb, and its foot, which she can walk. */
function wayBody(): BodyBox[] {
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): BodyBox => ({ at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0] });
  /** A slope that falls from the height `high` to `low` over `run` metres from `from`. */
  const fall = (down: "+x" | "-x" | "+z" | "-z", from: number, run: number, high: number, low: number, a: number, b: number): BodyBox => {
    const thick = 0.3;
    const sign = down[0] === "+" ? 1 : -1;
    const drop = high - low;
    const long = Math.hypot(run, drop);
    const [y, o] = [(high + low) / 2 - (run / long) * (thick / 2), from + sign * (run / 2 - ((drop / long) * thick) / 2)];
    const slope = { down, degrees: (Math.atan2(drop, run) * 180) / Math.PI };
    return down[1] === "x" ? { at: [o, y, (a + b) / 2], size: [long, thick, b - a], slope } : { at: [(a + b) / 2, y, o], size: [b - a, thick, long], slope };
  };
  const LOW = -STAIR.down - 0.4;
  // Taller than it is drawn, so that she can't get up on the roof of the stair.
  const TALL = 2.4;
  return [
    // The ground round the stair.
    box(-LONG, -HALF, LOW, 0, -DEEP, DEEP),
    box(HALF, LONG, LOW, 0, -DEEP, DEEP),
    box(-HALF, HALF, LOW, 0, STAIR.from, DEEP),
    box(-HALF, HALF, LOW, 0, -DEEP, END),
    // The stair and where it ends.
    fall("-z", STAIR.from, STAIR.from - STAIR.to, 0, -STAIR.down, -HALF, HALF),
    box(-HALF, HALF, LOW, -STAIR.down, END, STAIR.to + 0.1),
    // The mound on both sides of the mouth and over the stair.
    box(-1.7, -HALF, 0, TALL, -2.6, 0.1),
    box(HALF, 1.7, 0, TALL, -2.6, 0.1),
    box(-1.3, -HALF, 0, TALL, 0.1, 1.0),
    box(HALF, 1.3, 0, TALL, 0.1, 1.0),
    box(-HALF, HALF, LINTEL.under, TALL, -2.6, LINTEL.front),
    // Its foot.
    fall("-x", -1.7, 1.3, 0.42, 0, -2.6, 0.1),
    fall("+x", 1.7, 1.3, 0.42, 0, -2.6, 0.1),
    fall("-x", -1.3, 0.75, 0.3, 0, 0.1, 1.0),
    fall("+x", 1.3, 0.75, 0.4, 0, 0.1, 1.0),
    fall("-z", -2.6, 1.5, 0.45, 0, -1.7, 1.7),
    fall("+z", 1.0, 0.85, 0.42, 0, -1.3, -HALF),
    fall("+z", 1.0, 0.85, 0.42, 0, HALF, 1.3),
    // The largest of the loose stones.
    ...LOOSE.filter(([, , size]) => size >= 0.2).map(([x, z, size]) => box(x - size, x + size, 0, size * 0.95, z - size * 0.85, z + size * 0.85)),
    // The stone: over the mouth, then on the ground.
    { ...box(-HALF, HALF, -0.3, TALL, LINTEL.front, 1.15), in: ["shut"] },
    { ...box(-HALF - 0.4, HALF + 0.4, -0.3, 0.32, 1.15, 1.86), in: ["shut"] },
    { ...box(SHOVED[0] - 0.98, SHOVED[0] + 0.98, 0, 0.3, SHOVED[2] - 1, SHOVED[2] + 1), in: ["moved"] },
  ];
}

const wayDown: MadeThing = {
  id: "way-down",
  name: "Way down under a stone",
  category: "terrain",
  settings: ["forest", "yard"],
  draw: () => [...ground(), ...mouth(), ...stone()],
  states: {
    shut: { label: "Shut", parts: { stone: { at: LAID, turn: [TILT, 0, 0] }, scrape: { hidden: true } } },
    moved: { label: "Moved", parts: { stone: { at: SHOVED, turn: [0.03, 0.42, 0.06] }, grown: { hidden: true } }, seconds: 1.6 },
  },
  body: wayBody(),
  references: [
    { title: "Kelder Aksi saarel", maker: "Ivo Kruusamägi", year: "2009", collection: "Wikimedia Commons", url: commons("Kelder_Aksi_saarel.JPG"), licence: "CC BY-SA 3.0", took: "A low mouth of rough dry-laid stones in a long grassy mound, its flat top stone, and boulders lying in the grass on both sides" },
    { title: "Kasti kelder", maker: "Marrx", year: "2011", collection: "Wikimedia Commons", url: commons("Kasti_kelder.jpg"), licence: "public domain", took: "Walls of flat stones in uneven courses, turf hanging over the edge, and how black it is inside" },
  ],
  changed: "The mouth slopes, so that a stone can lie over it, and its opening is spanned by one flat stone, not an arch. Steps begin in front of it. The mound is smaller and steeper in the middle.",
  guessed: "The great flat stone, how it lies and where it is shoved to. The stair, its twelve steps and how deep it goes: 2.4 m, to a dark end where the level takes over. She can walk up the mound's foot but not over its top, because the stair is under it: its body is taller than it is drawn.",
};

export default [wayDown];
