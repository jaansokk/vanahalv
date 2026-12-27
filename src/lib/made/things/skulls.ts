// Three bare skulls, of a horse, a cow and a rooster, which rise and gape at whoever sleeps in the
// house. Bone has no flat sides, so each is modelled as clay is: masses run together, hollows are
// pressed into them, and a skin is laid over what comes of it.

import { BufferAttribute, BufferGeometry, Euler, Matrix4, Vector3 } from "three";
import type { BodyBox, MadeState, MadeThing, PartPose, Reference } from "../contract";
import { ball, bent, hewn, own, put, smooth, type Drawn, type V3 } from "../kit";

// The clay.

/** How far a point is from a mass: below 0 inside it. Every skull is alike on both sides, so `x` is never below 0. */
type Mass = (x: number, y: number, z: number) => number;

/** Two masses run together, over `k` metres. */
const mix = (a: number, b: number, k: number) => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
const joined = (k: number, ...masses: readonly Mass[]): Mass => (x, y, z) => masses.reduce((d, m) => mix(d, m(x, y, z), k), 1);
/** A mass with others pressed out of it. */
const hollowed = (m: Mass, k: number, ...holes: readonly Mass[]): Mass => (x, y, z) => holes.reduce((d, h) => -mix(-d, h(x, y, z), k), m(x, y, z));
const egg = ([cx, cy, cz]: V3, [rx, ry, rz]: V3): Mass => (x, y, z) => (Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz) - 1) * Math.min(rx, ry, rz);

/** A bar through `points`, as thick at each as `radii` says. */
const bar = (points: readonly V3[], radii: readonly number[]): Mass => (x, y, z) => {
  let d = 1;
  for (let i = 0; i + 1 < points.length; i++) {
    const [[ax, ay, az], [bx, by, bz]] = [points[i]!, points[i + 1]!];
    const [ux, uy, uz] = [bx - ax, by - ay, bz - az];
    const t = Math.min(1, Math.max(0, ((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / (ux * ux + uy * uy + uz * uz)));
    d = Math.min(d, Math.hypot(x - ax - ux * t, y - ay - uy * t, z - az - uz * t) - (radii[i]! + (radii[i + 1]! - radii[i]!) * t));
  }
  return d;
};

/** A ring about `at`, facing `way`: an eye socket's rim. */
const rim = (at: V3, way: V3, r: number, tube: number): Mass => {
  const n = new Vector3(...way).normalize();
  return (x, y, z) => {
    const [a, b, c] = [x - at[0], y - at[1], z - at[2]];
    const out = a * n.x + b * n.y + c * n.z;
    return Math.hypot(Math.sqrt(Math.max(0, a * a + b * b + c * c - out * out)) - r, out) - tube;
  };
};

/** Rows from front to back or back to front: how far along z, its top, its bottom, half its width, and how far from the middle it stands. */
type Row = readonly [z: number, top: number, bottom: number, half: number, away?: number];

/** A long mass given by its rows, as a skull is measured: `square` 2 is oval across, and more is boxier. */
function along(rows: readonly Row[], square = 2.4): Mass {
  const by = [...rows].sort((a, b) => a[0] - b[0]);
  const [first, last] = [by[0]![0], by.at(-1)![0]];
  return (x, y, z) => {
    const at = Math.min(last, Math.max(first, z));
    let i = 1;
    while (i < by.length - 1 && by[i]![0] < at) i++;
    const [p, q] = [by[i - 1]!, by[i]!];
    const t = (at - p[0]) / (q[0] - p[0]);
    const k = t * t * (3 - 2 * t) * 0.5 + t * 0.5;
    const v = (n: 1 | 2 | 3 | 4) => (p[n] ?? 0) + ((q[n] ?? 0) - (p[n] ?? 0)) * k;
    const [half, high] = [v(3), Math.max(0.002, (v(1) - v(2)) / 2)];
    const [u, w] = [Math.abs(x - v(4)) / half, Math.abs(y - (v(1) + v(2)) / 2) / high];
    const f = Math.max(1e-6, (u ** square + w ** square) ** (1 / square));
    // Over how steeply `f` grows here, so that a thin plate is measured as truly at its edge as on its side.
    const steep = Math.hypot((u / f) ** (square - 1) / half, (w / f) ** (square - 1) / high);
    const d = Math.max((f - 1) / steep, -Math.min(half, high));
    return z === at ? d : Math.hypot(Math.max(0, d), z - at);
  };
}

/** The skin over a mass, within a box from `low` to `high`, a net with a knot every `cell` metres. */
function skin(mass: Mass, low: V3, high: V3, cell: number, rough: number): BufferGeometry {
  const n = [0, 1, 2].map((k) => Math.ceil((high[k]! - low[k]!) / cell) + 1) as [number, number, number];
  const [nx, ny, nz] = n;
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const d = new Float32Array(nx * ny * nz).fill(1);
  const at = (i: number, j: number, k: number) => {
    const [x, y, z] = [low[0] + i * cell, low[1] + j * cell, low[2] + k * cell];
    const d = mass(Math.abs(x), y, z);
    return Math.abs(d) > cell * 2 ? d : d + (smooth(x * 34 + 9, y * 34, z * 34) - 0.5) * rough;
  };
  // Measured in blocks first, since most of the box is air.
  const B = 4;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const middle = at(i + 1.5, j + 1.5, k + 1.5);
    if (Math.abs(middle) > cell * 4.4) {
      if (middle < 0) for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) d.fill(-1, id(i, b, c), id(Math.min(nx, i + B), b, c));
      continue;
    }
    for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) d[id(a, b, c)] = at(a, b, c);
  }
  // A knot in every cell the surface goes through, in the middle of where it does.
  const knot = new Int32Array(nx * ny * nz).fill(-1);
  const points: number[] = [];
  const faces: number[] = [];
  for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    const v = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => d[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]!);
    const inside = v.filter((a) => a < 0).length;
    if (inside === 0 || inside === 8) continue;
    const sum: [number, number, number] = [0, 0, 0];
    let count = 0;
    for (let c = 0; c < 8; c++) for (const bit of [1, 2, 4]) {
      if (c & bit || v[c]! < 0 === v[c | bit]! < 0) continue;
      const t = Math.max(0, Math.min(1, v[c]! / (v[c]! - v[c | bit]!)));
      sum[0] += (c & 1) + (bit === 1 ? t : 0);
      sum[1] += ((c >> 1) & 1) + (bit === 2 ? t : 0);
      sum[2] += (c >> 2) + (bit === 4 ? t : 0);
      count++;
    }
    knot[id(i, j, k)] = points.length / 3;
    points.push(low[0] + (i + sum[0] / count) * cell, low[1] + (j + sum[1] / count) * cell, low[2] + (k + sum[2] / count) * cell);
  }
  // Four cells round every edge the surface crosses make a face.
  const step = [1, nx, nx * ny] as const;
  for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) {
    const here = id(i, j, k);
    for (const a of [0, 1, 2] as const) {
      const [p, q] = [d[here]! < 0, d[here + step[a]]! < 0];
      if (p === q) continue;
      const [u, v] = [step[(a + 1) % 3]!, step[(a + 2) % 3]!];
      const [w0, w1, w2, w3] = [knot[here]!, knot[here - u]!, knot[here - u - v]!, knot[here - v]!];
      if (Math.min(w0, w1, w2, w3) < 0) continue;
      if (p) faces.push(w0, w1, w2, w0, w2, w3);
      else faces.push(w0, w2, w1, w0, w3, w2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return own(g);
}

// What the three share.

/** A skull as it is modelled, its jaw shut, and how it is then set down. */
interface Skull {
  /** Modelled with its nose to +z: `part` is `skull` or `jaw`. */
  draw: () => Drawn[];
  /** What the jaw turns about, on the middle line. */
  hinge: V3;
  /** How far it is tipped, nose down, to rest on its jaw, and how far it then goes up. */
  tip: number;
  lift: number;
}

const settle = ({ tip, lift }: Skull) => new Matrix4().makeTranslation(0, lift, 0).multiply(new Matrix4().makeRotationX(tip));

function laidDown(s: Skull): Drawn[] {
  const m = settle(s);
  return s.draw().map((d) => ({ ...d, geometry: d.geometry.applyMatrix4(m) }));
}

/** The states of a skull that rises `up` metres, looks the way `look` turns it, and opens its jaw by `gape`, in radians. */
function rising(s: Skull, up: number, look: V3, gape: number): Record<string, MadeState> {
  const h = new Vector3(...s.hinge).applyMatrix4(settle(s));
  const about: V3 = [h.x, h.y, h.z];
  const at: V3 = [0, up, 0];
  const open = new Euler().setFromRotationMatrix(new Matrix4().makeRotationFromEuler(new Euler(...look)).multiply(new Matrix4().makeRotationX(gape)));
  const skull: PartPose = { at, turn: look, about };
  return {
    lying: { label: "Lying" },
    raised: { label: "Raised, looking", seconds: 0.9, parts: { skull, jaw: { at, turn: look, about } } },
    gaping: { label: "Gaping", seconds: 0.35, parts: { skull, jaw: { at, turn: [open.x, open.y, open.z], about } } },
  };
}

const both = [1, -1] as const;

/** A row of cheek teeth on both sides, from `a` to `b` in the middle of their crowns: ridged blocks, close together. */
function cheekTeeth(a: V3, b: V3, count: number, high: number, wide: number, part: string): Drawn[] {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]) / count;
  return both.flatMap((s) =>
    Array.from({ length: count }, (_, i): Drawn => {
      const t = (i + 0.5) / count;
      const at = [0, 1, 2].map((k) => a[k]! + (b[k]! - a[k]!) * t) as unknown as V3;
      return { surface: "tooth", part, geometry: put(hewn(wide * (0.9 + 0.2 * ((i * 7) % 3) * 0.5), high, long * 0.93, 0.0035, 0.0012), [s * at[0], at[1] + 0.0015 * Math.sin(i * 2.4), at[2]], [0, s * Math.atan2(b[0] - a[0], b[2] - a[2]), 0]) };
    }),
  );
}

/** Front teeth in a bow about `at`, `count` of them, leaning out by `lean`. */
function frontTeeth(at: V3, r: number, count: number, size: V3, lean: number, part: string): Drawn[] {
  return Array.from({ length: count }, (_, i): Drawn => {
    const a = ((i + 0.5) / count - 0.5) * 2.1;
    return { surface: "tooth", part, geometry: put(put(hewn(...size, 0.002, 0.0008), [0, 0, 0], [lean, 0, 0]), [at[0] + Math.sin(a) * r, at[1], at[2] + (Math.cos(a) - 1) * r * 0.8], [0, a * 0.8, 0]) };
  });
}

/** The dark at the bottom of a socket or a nose, on both sides. */
const pits = (at: V3, r: V3): Drawn[] => (at[0] === 0 ? [1] : both).map((s): Drawn => ({ surface: "dark", part: "skull", geometry: put(ball(1, r, 0, 3), [s * at[0], at[1], at[2]]) }));

// The horse.

const HORSE: Skull = {
  hinge: [0, 0.26, -0.195],
  tip: 0.135,
  lift: -0.0145,
  draw: () => {
    const open = hollowed(
      joined(
        0.022,
        along([[-0.285, 0.312, 0.235, 0.034], [-0.25, 0.325, 0.222, 0.05], [-0.19, 0.331, 0.2, 0.058], [-0.13, 0.334, 0.19, 0.06], [-0.07, 0.332, 0.18, 0.066], [0, 0.308, 0.163, 0.07], [0.06, 0.274, 0.15, 0.06], [0.11, 0.249, 0.147, 0.049], [0.145, 0.232, 0.15, 0.042]], 2.7),
        bar([[0.034, 0.182, 0.12], [0.03, 0.158, 0.19], [0.019, 0.128, 0.255]], [0.014, 0.0115, 0.013]),
        along([[0.1, 0.17, 0.145, 0.042], [0.19, 0.147, 0.13, 0.027], [0.25, 0.132, 0.108, 0.027], [0.283, 0.121, 0.1, 0.03]], 2.4),
        // The ridges the cheek teeth stand in.
        bar([[0.041, 0.153, 0.13], [0.054, 0.155, -0.05]], [0.014, 0.014]),
        rim([0.084, 0.287, -0.076], [0.86, 0.22, 0.42], 0.041, 0.0115),
        bar([[0.035, 0.322, -0.085], [0.088, 0.322, -0.105]], [0.016, 0.012]),
        // The cheek's ridge, and the arch behind the eye.
        bar([[0.056, 0.2, 0.06], [0.08, 0.222, -0.01], [0.1, 0.243, -0.06], [0.106, 0.258, -0.12], [0.092, 0.269, -0.185], [0.055, 0.265, -0.215]], [0.012, 0.0145, 0.013, 0.012, 0.012, 0.015]),
        bar([[0, 0.319, -0.278], [0.045, 0.3, -0.272]], [0.014, 0.011]),
        egg([0.02, 0.246, -0.287], [0.018, 0.024, 0.02]),
        bar([[0.042, 0.25, -0.258], [0.045, 0.185, -0.268]], [0.013, 0.007]),
      ),
      0.012,
      egg([0.096, 0.288, -0.07], [0.047, 0.034, 0.034]),
      egg([0, 0.193, 0.15], [0.03, 0.027, 0.055]),
      // The hollow under the skull between the branches of the jaw.
      egg([0, 0.165, -0.14], [0.04, 0.03, 0.09]),
    );
    // The nose bones end in a point over the open nose.
    const cranium = joined(0.01, open, along([[0.08, 0.258, 0.228, 0.036], [0.17, 0.233, 0.211, 0.022], [0.225, 0.215, 0.2, 0.0135], [0.252, 0.205, 0.193, 0.0075]], 2));
    const jaw = joined(
      0.012,
      along([[-0.218, 0.25, 0.16, 0.008, 0.076], [-0.2, 0.262, 0.088, 0.0095, 0.076], [-0.17, 0.262, 0.032, 0.0095, 0.073], [-0.14, 0.285, 0.008, 0.0085, 0.07], [-0.115, 0.262, 0, 0.0085, 0.067], [-0.085, 0.17, 0.002, 0.0095, 0.064], [-0.05, 0.122, 0.011, 0.0115, 0.06], [0.03, 0.112, 0.024, 0.013, 0.05], [0.12, 0.108, 0.036, 0.013, 0.038], [0.16, 0.09, 0.039, 0.012, 0.03], [0.21, 0.084, 0.044, 0.013, 0.02], [0.255, 0.086, 0.052, 0.016, 0.014], [0.283, 0.088, 0.062, 0.016, 0.014]], 2.6),
      bar([[0.062, 0.26, -0.196], [0.088, 0.262, -0.196]], [0.012, 0.0115]),
    );
    return [
      { surface: "bone", part: "skull", geometry: skin(cranium, [-0.13, 0.07, -0.33], [0.13, 0.36, 0.33], 0.0073, 0.004) },
      ...pits([0.056, 0.287, -0.075], [0.014, 0.034, 0.034]),
      ...pits([0, 0.192, 0.104], [0.027, 0.023, 0.022]),
      ...cheekTeeth([0.043, 0.136, 0.138], [0.057, 0.134, -0.05], 6, 0.034, 0.024, "skull"),
      ...frontTeeth([0, 0.1, 0.295], 0.028, 6, [0.0105, 0.034, 0.013], -0.5, "skull"),
      { surface: "bone", part: "jaw", geometry: skin(jaw, [-0.12, -0.03, -0.25], [0.12, 0.31, 0.32], 0.0073, 0.003) },
      ...cheekTeeth([0.04, 0.111, 0.136], [0.056, 0.115, -0.045], 6, 0.026, 0.018, "jaw"),
      ...frontTeeth([0, 0.082, 0.296], 0.026, 6, [0.0095, 0.03, 0.012], 0.75, "jaw"),
    ];
  },
};

// The cow.

const COW: Skull = {
  hinge: [0, 0.155, -0.175],
  tip: 0.11,
  lift: -0.0105,
  draw: () => {
    const open = hollowed(
      joined(
        0.022,
        along([[-0.24, 0.247, 0.165, 0.07], [-0.21, 0.262, 0.15, 0.085], [-0.15, 0.264, 0.143, 0.09], [-0.1, 0.258, 0.137, 0.091], [-0.05, 0.243, 0.125, 0.08], [0, 0.227, 0.11, 0.066], [0.05, 0.211, 0.105, 0.054], [0.09, 0.2, 0.107, 0.045], [0.11, 0.194, 0.11, 0.04]], 2.9),
        // The front of its nose is a fork, without teeth.
        bar([[0.036, 0.14, 0.09], [0.029, 0.124, 0.16], [0.026, 0.115, 0.2], [0.027, 0.111, 0.235]], [0.013, 0.0105, 0.011, 0.011]),
        along([[0.07, 0.125, 0.105, 0.038], [0.16, 0.116, 0.104, 0.022], [0.19, 0.114, 0.106, 0.016]], 2.4),
        bar([[0.043, 0.112, 0.085], [0.053, 0.11, -0.045]], [0.013, 0.013]),
        bar([[0.055, 0.25, -0.1], [0.098, 0.238, -0.108]], [0.018, 0.013]),
        bar([[0.066, 0.143, 0], [0.093, 0.16, -0.075], [0.1, 0.17, -0.13], [0.08, 0.17, -0.185]], [0.013, 0.013, 0.0105, 0.013]),
        // What the horns stand on.
        bar([[0.06, 0.24, -0.208], [0.1, 0.243, -0.212]], [0.03, 0.027]),
        egg([0.022, 0.172, -0.242], [0.02, 0.022, 0.018]),
      ),
      0.012,
      egg([0.112, 0.203, -0.084], [0.047, 0.029, 0.029]),
      egg([0.11, 0.2, -0.172], [0.034, 0.022, 0.026]),
      egg([0, 0.158, 0.125], [0.028, 0.024, 0.05]),
      egg([0, 0.13, -0.12], [0.05, 0.03, 0.08]),
    );
    const cranium = joined(0.01, open, rim([0.1, 0.203, -0.09], [0.94, 0.1, 0.32], 0.034, 0.0115), along([[0.05, 0.212, 0.188, 0.036], [0.13, 0.196, 0.176, 0.024], [0.165, 0.188, 0.172, 0.016], [0.185, 0.181, 0.17, 0.0085]], 2));
    const jaw = joined(
      0.012,
      along([[-0.192, 0.148, 0.1, 0.008, 0.069], [-0.175, 0.157, 0.06, 0.0095, 0.069], [-0.15, 0.17, 0.028, 0.009, 0.066], [-0.135, 0.205, 0.014, 0.0085, 0.064], [-0.115, 0.17, 0.004, 0.009, 0.061], [-0.085, 0.098, 0, 0.01, 0.058], [-0.03, 0.082, 0.007, 0.012, 0.052], [0.04, 0.08, 0.022, 0.012, 0.043], [0.09, 0.076, 0.035, 0.011, 0.034], [0.14, 0.076, 0.05, 0.0095, 0.022], [0.19, 0.084, 0.062, 0.0125, 0.014], [0.225, 0.093, 0.075, 0.018, 0.016]], 2.6),
      bar([[0.055, 0.156, -0.176], [0.078, 0.156, -0.176]], [0.0115, 0.011]),
    );
    const out: Drawn[] = [
      { surface: "bone", part: "skull", geometry: skin(cranium, [-0.15, 0.07, -0.28], [0.15, 0.3, 0.27], 0.0065, 0.004) },
      ...pits([0.073, 0.203, -0.087], [0.014, 0.03, 0.03]),
      ...pits([0, 0.157, 0.083], [0.026, 0.021, 0.022]),
      ...cheekTeeth([0.044, 0.096, 0.09], [0.054, 0.092, -0.045], 6, 0.03, 0.02, "skull"),
      { surface: "bone", part: "jaw", geometry: skin(jaw, [-0.11, -0.03, -0.23], [0.11, 0.23, 0.27], 0.0065, 0.003) },
      ...cheekTeeth([0.041, 0.077, 0.088], [0.053, 0.079, -0.04], 6, 0.02, 0.015, "jaw"),
      ...frontTeeth([0, 0.1, 0.244], 0.03, 8, [0.0085, 0.021, 0.008], 0.6, "jaw"),
    ];
    for (const s of both) out.push({ surface: "horn", part: "skull", geometry: bent([[s * 0.092, 0.243, -0.212], [s * 0.13, 0.248, -0.216], [s * 0.172, 0.267, -0.202], [s * 0.194, 0.3, -0.172], [s * 0.192, 0.33, -0.142]], (t) => 0.0285 * (1 - t) ** 0.75 + 0.004, 12, 20) });
    return out;
  },
};

// The rooster, two and a half times as large as life.

const ROOSTER: Skull = {
  hinge: [0, 0.029, -0.062],
  tip: -0.11,
  lift: -0.0103,
  draw: () => {
    const cranium = hollowed(
      joined(
        0.007,
        along([[-0.094, 0.076, 0.05, 0.013], [-0.082, 0.096, 0.036, 0.027], [-0.057, 0.11, 0.032, 0.034], [-0.03, 0.1135, 0.045, 0.0335], [0, 0.107, 0.058, 0.024], [0.02, 0.094, 0.055, 0.0165], [0.032, 0.083, 0.053, 0.012], [0.042, 0.074, 0.052, 0.009]], 2.2),
        // The thin bar of its cheek, and the little bone the jaw hangs from.
        bar([[0.0115, 0.051, 0.035], [0.024, 0.04, -0.015], [0.028, 0.035, -0.06]], [0.0045, 0.0042, 0.005]),
        bar([[0.021, 0.056, -0.058], [0.0265, 0.036, -0.063]], [0.008, 0.0068]),
        bar([[0.029, 0.09, -0.043], [0.034, 0.064, -0.044]], [0.006, 0.0042]),
        bar([[0.013, 0.094, 0.012], [0.017, 0.07, 0.022]], [0.0055, 0.0045]),
      ),
      0.004,
      egg([0.038, 0.077, -0.012], [0.033, 0.0265, 0.027]),
    );
    const beak = hollowed(
      along([[0.027, 0.0905, 0.042, 0.0176], [0.045, 0.0805, 0.037, 0.0152], [0.063, 0.068, 0.0285, 0.0118], [0.08, 0.05, 0.0165, 0.0078], [0.09, 0.035, 0.0095, 0.0048], [0.095, 0.024, 0.0075, 0.0028]], 1.9),
      0.003,
      egg([0.018, 0.063, 0.048], [0.0105, 0.0055, 0.0105]),
    );
    const branch = (rows: readonly Row[]) => along(rows, 2.2);
    const jaw = branch([[-0.074, 0.032, 0.02, 0.005, 0.027], [-0.055, 0.036, 0.018, 0.0055, 0.0265], [-0.02, 0.038, 0.022, 0.0045, 0.022], [0.015, 0.038, 0.019, 0.0045, 0.0155], [0.036, 0.034, 0.0165, 0.0035, 0.0105]]);
    const under = branch([[0.028, 0.0395, 0.0145, 0.006, 0.012], [0.05, 0.0325, 0.009, 0.0062, 0.0065], [0.068, 0.0225, 0.0035, 0.006, 0.002], [0.079, 0.0145, 0.0015, 0.0042, 0], [0.086, 0.0085, 0.001, 0.0022, 0]]);
    return [
      { surface: "bone", part: "skull", geometry: skin(cranium, [-0.045, 0.02, -0.105], [0.045, 0.125, 0.055], 0.0029, 0.001) },
      ...pits([0.0085, 0.0795, -0.012], [0.0065, 0.0195, 0.0215]),
      { surface: "tooth", part: "skull", geometry: skin(beak, [-0.025, 0.004, 0.022], [0.025, 0.098, 0.106], 0.0027, 0.0008) },
      ...pits([0.0095, 0.063, 0.048], [0.0035, 0.0045, 0.0085]),
      { surface: "bone", part: "jaw", geometry: skin(jaw, [-0.042, 0.005, -0.09], [0.042, 0.05, 0.048], 0.0027, 0.0008) },
      { surface: "tooth", part: "jaw", geometry: skin(under, [-0.026, -0.01, 0.02], [0.026, 0.045, 0.094], 0.0027, 0.0008) },
    ];
  },
};

const COMMONS = "https://commons.wikimedia.org/wiki/File:";
const plate = (title: string, file: string, maker: string, year: string, licence: string, took: string): Reference => ({ title, maker, year, collection: "Wikimedia Commons", url: COMMONS + file, licence, took });
const DESIGN = "That they are clean bone, how they rise and how wide they gape. ";

/** A skull's body: where it lies, and where it is once it has risen. */
const boxes = (low: BodyBox, high: BodyBox): BodyBox[] => [{ ...low, in: ["lying"] }, { ...high, in: ["raised", "gaping"] }];

const things: MadeThing[] = [
  {
    id: "horse-skull",
    name: "Horse's skull",
    category: "prop",
    settings: ["house", "forest", "underworld"],
    draw: () => laidDown(HORSE),
    states: rising(HORSE, 0.72, [0.12, -0.5, -0.12], 0.62),
    body: boxes({ at: [0, 0.17, 0], size: [0.23, 0.34, 0.6] }, { at: [-0.08, 0.79, -0.06], size: [0.39, 0.58, 0.57] }),
    references: [
      plate("Crâne cheval.jpg", "Cr%C3%A2ne_cheval.jpg", "Vassil", "2007", "public domain", "The side view: the long face, the gap between front and cheek teeth, the eye's ring, the deep jaw"),
      plate("Description iconographique comparée du squelette et du système dentaire des mammifères récents et fossiles (Equus ferus caballus skull).jpg", "Description_iconographique_compar%C3%A9e_du_squelette_et_du_syst%C3%A8me_dentaire_des_mammif%C3%A8res_r%C3%A9cents_et_fossiles_(Equus_ferus_caballus_skull).jpg", "Henri-Marie Ducrotay de Blainville", "1839", "public domain", "How wide it is from above, and the arch behind the eye"),
    ],
    changed: "Thin edges are thicker than in bone, small openings and seams are left out, and the sockets are dark.",
    guessed: DESIGN + "Its measures are a middling horse's.",
  },
  {
    id: "cow-skull",
    name: "Cow's skull",
    category: "prop",
    settings: ["house", "forest", "underworld"],
    draw: () => laidDown(COW),
    states: rising(COW, 0.7, [0.18, -0.34, -0.12], 0.6),
    body: boxes({ at: [0, 0.16, 0], size: [0.38, 0.32, 0.5] }, { at: [0.01, 0.78, -0.02], size: [0.4, 0.56, 0.48] }),
    references: [
      plate("Bos taurus skull.png", "Bos_taurus_skull.png", "unknown, F. A. Brockhaus", "before 1911", "public domain", "The side view: jaw, teeth, eye, and how the horn stands at the back"),
      plate("Bos primigenius f. taurus - cranium 3.jpg", "Bos_primigenius_f._taurus_-_cranium_3.jpg", "MAKY.OREL", "2019", "CC0", "The broad flat forehead, the eyes at its sides, and the forked front of the nose"),
    ],
    changed: "Short horns, set on. Thin edges are thicker than in bone, small openings and seams are left out, and the sockets are dark.",
    guessed: DESIGN + "The shape of the horns: Estonian cows of the time had horns or none. The measures are a small cow's.",
  },
  {
    id: "rooster-skull",
    name: "Rooster's skull",
    category: "prop",
    settings: ["house", "forest", "underworld"],
    draw: () => laidDown(ROOSTER),
    states: rising(ROOSTER, 0.78, [0.24, -0.5, 0.2], 0.62),
    body: boxes({ at: [0, 0.06, 0], size: [0.08, 0.12, 0.2] }, { at: [-0.02, 0.775, -0.01], size: [0.12, 0.2, 0.17] }),
    references: [plate("BirdSkull.png", "BirdSkull.png", "C. William Beebe", "1906", "public domain", "A fowl's skull from the side: the great eye, the round braincase, the thin bar of the cheek, the beak and the lower jaw")],
    changed: "Two and a half times as large as life, so that it can be seen. The thin bones are thicker, the nostril is smaller and the beak keeps its horn. A comb is not bone, so there is none.",
    guessed: DESIGN + "How wide it is: the drawing shows only its side.",
  },
];

export default things;
