// Small forged things: a long nail, a heavy ladle and a coil of copper wire. The other groups borrow
// `loft` and `shell` for what a smith beats out of one piece.

import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import type { MadeThing } from "../contract";
import { bent, own, put, smooth, type Drawn, type V3 } from "../kit";

/** Faces and points as a piece, smooth but for edges sharper than `crease`, in radians, and turned outwards. */
function solid(points: readonly V3[], faces: number[], crease: number): BufferGeometry {
  // The volume is negative where the faces look inwards.
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let volume = 0;
  for (let i = 0; i < faces.length; i += 3) {
    a.set(...points[faces[i]!]!);
    b.set(...points[faces[i + 1]!]!);
    c.set(...points[faces[i + 2]!]!);
    volume += a.dot(b.cross(c));
  }
  if (volume < 0) for (let i = 0; i < faces.length; i += 3) [faces[i + 1], faces[i + 2]] = [faces[i + 2]!, faces[i + 1]!];
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points.flat()), 3));
  g.setIndex(faces);
  return own(toCreasedNormals(g, crease));
}

/** A solid through rings of points, each ring with as many: an axe head, a shank, a hewn beam that swells. Closed at both ends. */
export function loft(rings: readonly (readonly V3[])[], crease = 0.6): BufferGeometry {
  const n = rings[0]!.length;
  const points: V3[] = rings.flat();
  const faces: number[] = [];
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) {
    const [p, q, r, s] = [j * n + i, j * n + ((i + 1) % n), (j + 1) * n + i, (j + 1) * n + ((i + 1) % n)];
    faces.push(p, q, r, q, s, r);
  }
  for (const [j, out] of [[0, false], [rings.length - 1, true]] as const) {
    const ring = rings[j]!;
    const middle = points.push([0, 1, 2].map((k) => ring.reduce((t, p) => t + p[k]!, 0) / n) as unknown as V3) - 1;
    for (let i = 0; i < n; i++) {
      const [p, q] = [j * n + i, j * n + ((i + 1) % n)];
      if (out) faces.push(p, q, middle);
      else faces.push(q, p, middle);
    }
  }
  return solid(points, faces, crease);
}

/** A bent sheet `thick` metres through, square to itself everywhere: sheet iron, or stiff cloth. `at` is as the kit's `sheet` has it. */
export function shell(across: number, along: number, at: (u: number, v: number) => V3, thick: number, crease = 0.9): BufferGeometry {
  const w = across + 1;
  const top: V3[] = [];
  const faces: number[] = [];
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) top.push(at(i / across, j / along));
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) {
    const p = j * w + i;
    faces.push(p, p + w, p + 1, p + 1, p + w, p + w + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(top.flat()), 3));
  g.setIndex([...faces]);
  g.computeVertexNormals();
  const n = g.getAttribute("normal");
  const count = top.length;
  const under = top.map(([x, y, z], i): V3 => [x - n.getX(i) * thick, y - n.getY(i) * thick, z - n.getZ(i) * thick]);
  for (let i = 0, k = faces.length; i < k; i += 3) faces.push(faces[i]! + count, faces[i + 2]! + count, faces[i + 1]! + count);
  const edge = (p: number, q: number) => faces.push(p, q, p + count, q, q + count, p + count);
  for (let i = 0; i < across; i++) {
    edge(i, i + 1);
    edge(along * w + i + 1, along * w + i);
  }
  for (let j = 0; j < along; j++) {
    edge((j + 1) * w, j * w);
    edge(j * w + across, (j + 1) * w + across);
  }
  return solid([...top, ...under], faces, crease);
}

/** Lets pieces down, together, until the lowest point touches the ground, or lies `into` metres below it. */
export function settled(drawn: Drawn[], into = 0): Drawn[] {
  let low = Infinity;
  for (const d of drawn) {
    d.geometry.computeBoundingBox();
    low = Math.min(low, d.geometry.boundingBox!.min.y);
  }
  for (const d of drawn) d.geometry.translate(0, -low - into, 0);
  return drawn;
}

/** A ring of eight points for `loft`: a square of half-widths `a` and `b` with its corners off, across x at `x`, about `y` and `z`. */
export function squareRing(x: number, a: number, b: number, y = 0, z = 0, corner = 0.3): V3[] {
  const [p, q] = [a * (1 - corner), b * (1 - corner)];
  return [[x, y - a, z - q], [x, y - a, z + q], [x, y - p, z + b], [x, y + p, z + b], [x, y + a, z + q], [x, y + a, z - q], [x, y + p, z - b], [x, y - p, z - b]];
}

// The nail.

export const NAIL = 0.3;
const HEAD = 0.034;

/** The nail along x, its head at -x and its middle at the origin. */
export function nailAlong(): BufferGeometry[] {
  const shank = Array.from({ length: 15 }, (_, i) => {
    const t = i / 14;
    // Square, near even for its first half and then drawn out to a point, and struck a little bent.
    const r = 0.0125 * (1 - 0.18 * t) * (t < 0.55 ? 1 : 1 - 0.84 * ((t - 0.55) / 0.45) ** 1.15);
    const dents = (k: number) => 1 + (smooth(t * 11, k, 3) - 0.5) * 0.24;
    return squareRing(-NAIL / 2 + 0.008 + t * (NAIL - 0.008), r * dents(1), r * dents(2), 0, 0.007 * Math.sin(t * 2.6) - 0.003, 0.22);
  });
  // The head was hammered flat over the shank: not round, thin at its rim and domed in the middle.
  const rim = (x: number, r: number): V3[] =>
    Array.from({ length: 14 }, (_, i): V3 => {
      const a = (i / 14) * Math.PI * 2;
      const k = r * (1 + (smooth(Math.cos(a) * 1.7 + 5, Math.sin(a) * 1.7, 2) - 0.5) * 0.36);
      return [x, Math.sin(a) * k, Math.cos(a) * k];
    });
  const x = -NAIL / 2;
  const head = loft([rim(x - 0.007, HEAD * 0.42), rim(x - 0.004, HEAD * 0.8), rim(x + 0.001, HEAD), rim(x + 0.006, HEAD * 0.95), rim(x + 0.011, 0.014)], 0.75);
  return [loft(shank, 0.5), head];
}

/** It lies along x, propped on the edge of its head, with its point on the ground. */
function nail(): Drawn[] {
  const tilt = Math.asin(HEAD / NAIL);
  return settled(nailAlong().map((g) => ({ surface: "ironWorn", geometry: put(g, [0, HEAD / 2 + 0.001, 0], [0, 0, -tilt * 0.94]) })));
}

// The ladle.

/** Its bowl is a deep oval, longer along the handle, and is off to one side, so that the origin is on the handle, between two hands. */
const BOWL = { x: 0.446, long: 0.145, wide: 0.118, deep: 0.115, thick: 0.009 };

function ladle(): Drawn[] {
  const { x, long, wide, deep, thick } = BOWL;
  const around = 28;
  // The outside from the bottom up, over the rim, and down the inside.
  const rows: [number, number][] = [
    [0.3, 0], [0.55, 0.012], [0.76, 0.034], [0.9, 0.064], [0.98, 0.094], [1.02, deep],
    [0.965, deep + 0.002], [0.915, 0.094], [0.835, 0.066], [0.7, 0.04], [0.5, 0.021], [0.27, thick + 0.002],
  ];
  const rings = rows.map(([r, y]) =>
    Array.from({ length: around }, (_, i): V3 => {
      const a = (i / around) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const k = r * (1 + (smooth(c * 2 + 3, s * 2, 1) - 0.5) * 0.09);
      // The rim dips a little to a lip on one side, and runs up to the handle.
      const lift = (y / deep) ** 2 * (0.016 * Math.max(0, -c) ** 3 - 0.006 * Math.max(0, s) ** 2) + (smooth(c * 3, s * 3, 1) - 0.5) * 0.006 * (y / deep);
      return [x + c * k * long, y + lift, s * k * wide];
    }),
  );
  // The handle is as thick as a thumb, flat where it is welded to the bowl, and opens to a socket at its end.
  const line = (t: number): [number, number] => {
    const at = x - long * 0.93 - t * 0.615;
    // Down from the rim, level under the hands, and bent to the ground at its end.
    return [at, 0.072 + 0.046 * (1 - t) ** 5 - 0.05 * t ** 4 + 0.012 * Math.sin(t * Math.PI)];
  };
  const shaft = Array.from({ length: 23 }, (_, i) => {
    const t = (i / 22) ** 1.2;
    const [px, py] = line(t);
    const join = Math.max(0, 1 - t / 0.13);
    const end = Math.max(0, (t - 0.72) / 0.28);
    const dents = 1 + (smooth(t * 13, 1, 7) - 0.5) * 0.14;
    return squareRing(px, (0.0135 + 0.012 * end - 0.003 * join) * dents, (0.0135 + 0.014 * end + 0.028 * join ** 1.5) * dents, py, 0.006 * Math.sin(t * 3), 0.34);
  });
  // A tongue of the handle runs down the outside of the bowl, and holds it.
  const tongue = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const a = t * 1.05;
    const [out, y] = [Math.cos(a) ** 0.6, deep * (1 - Math.sin(a) * 0.98)];
    return squareRing(0, 0.007, 0.03 * (1 - 0.6 * t)).map(([, u, w]): V3 => [x - long * (0.99 * out + 0.012) + u, y + u * 0.4 + 0.004, w]);
  });
  const [ex, ey] = line(1);
  return settled([
    { surface: "ironWorn", geometry: loft(rings, 1.1) },
    { surface: "ironWorn", geometry: loft(shaft, 0.55) },
    { surface: "ironWorn", geometry: loft(tongue, 0.8) },
    // The dark of the empty socket.
    { surface: "dark", geometry: loft([squareRing(ex - 0.0012, 0.0165, 0.0185, ey, 0, 0.34), squareRing(ex + 0.004, 0.0165, 0.0185, ey, 0, 0.34)]) },
    ...([0.012, -0.012] as const).map((z): Drawn => ({ surface: "ironBright", geometry: loft([squareRing(x - long * 0.93 - 0.006, 0.001, 0.001, 0.126, z), squareRing(x - long * 0.93, 0.006, 0.006, 0.125, z), squareRing(x - long * 0.93 + 0.006, 0.001, 0.001, 0.126, z)], 1.5) })),
  ]);
}

// The copper wire.

const WIRE = 0.0048;

/** A coil as wound over a hand and dropped: seven turns that don't lie true, two more wound round them to hold it, and a loose end. */
function coil(): Drawn[] {
  const points: V3[] = [];
  const turns = 7;
  const each = 14;
  for (let i = 0; i <= turns * each; i++) {
    const a = (i / each) * Math.PI * 2;
    const turn = Math.floor(i / each);
    const w = i / each;
    const r = 0.083 + 0.0085 * Math.sin(w * 2.3 + 0.6) + 0.004 * Math.sin(a * 2 + turn);
    const y = WIRE + 0.0055 * w * 0.9 + 0.0045 * (1 + Math.sin(a + w * 1.9)) * Math.min(1, w);
    points.push([Math.cos(a) * r * 1.04, y, Math.sin(a) * r]);
  }
  // The loose end springs up off the coil, out and down to the ground.
  points.push([0.094, 0.052, 0.05], [0.104, 0.062, 0.098], [0.125, 0.045, 0.135], [0.158, 0.018, 0.148], [0.185, WIRE, 0.128], [0.196, WIRE + 0.004, 0.1]);
  const binding: V3[] = [];
  for (let i = 0; i <= 30; i++) {
    const a = (i / 12) * Math.PI * 2;
    binding.push([-0.086 + Math.cos(a) * 0.021, 0.0265 + Math.sin(a) * 0.0235, -0.012 + 0.0095 * (i / 12)]);
  }
  return [
    { surface: "copper", part: "coil", geometry: bent(points, WIRE, 6, Math.round(points.length * 2.6)) },
    { surface: "copper", part: "coil", geometry: bent(binding, WIRE * 0.9, 6, 60) },
  ];
}

/** The same wire wound tight five times round something as thick as a wrist, which isn't there, with its two ends twisted together. */
function binding(): Drawn[] {
  const inner = 0.045 + WIRE;
  const turns = 5;
  const each = 16;
  const points: V3[] = [];
  const [from, to] = [Math.PI / 2 + 0.2, Math.PI / 2 - 0.2 + turns * Math.PI * 2];
  for (let i = 0; i <= turns * each; i++) {
    const t = i / (turns * each);
    const a = from + (to - from) * t;
    const over = 0.0008 * Math.sin(a * 1.7 + 1);
    points.push([Math.cos(a) * (inner + Math.abs(over)), WIRE + t * turns * WIRE * 1.96 + over, Math.sin(a) * (inner + Math.abs(over))]);
  }
  // The ends meet in front, and are twisted into one tail that is bent aside.
  const tail = (side: 1 | -1): V3[] =>
    Array.from({ length: 19 }, (_, i): V3 => {
      const t = i / 18;
      const a = t * Math.PI * 5 + (side === 1 ? 0 : Math.PI);
      const r = WIRE * (1.05 + (t > 0.86 ? (t - 0.86) * 9 : 0));
      const middle: V3 = [0.022 * t ** 2, 0.03 + 0.03 * t ** 1.4, inner + 0.009 + 0.062 * t];
      return [middle[0] + Math.cos(a) * r, middle[1] + Math.sin(a) * r, middle[2]];
    });
  const [first, last] = [points[0]!, points[points.length - 1]!];
  return [
    { surface: "copper", part: "bound", geometry: bent([...tail(-1).reverse(), [first[0] - 0.004, 0.02, inner + 0.004], ...points, [last[0] + 0.004, 0.04, inner + 0.004], ...tail(1)], WIRE, 6, 220) },
  ];
}

const things: MadeThing[] = [
  {
    id: "long-nail",
    name: "Long forged nail",
    category: "prop",
    settings: ["house", "yard", "forest"],
    carry: true,
    hands: { l: [0.05, 0.01, 0], r: [-0.09, 0.03, 0] },
    draw: nail,
    body: [{ at: [0, 0.03, 0], size: [NAIL, 0.06, 0.06] }],
    references: [
      {
        title: "Sepanael (AM _ 23153 A 498:111)",
        maker: "maker not stated",
        year: "undated",
        collection: "Eesti Ajaloomuuseum",
        url: "https://www.muis.ee/museaalview/2321519",
        licence: "none stated",
        took: "The square tapering shank, the wide flat head beaten out over it, and how head and shank compare",
      },
      {
        title: "Sepanael (AM _ 23153 A 498:128)",
        maker: "maker not stated",
        year: "undated",
        collection: "Eesti Ajaloomuuseum",
        url: "https://www.muis.ee/museaalview/2320000",
        licence: "none stated",
        took: "The thin uneven rim of the head and the drawn-out point",
      },
    ],
    changed: "About three times as long as the nail with a scale, and a little thicker for its length, so that it shows. Black from the forge rather than rusted.",
    guessed: "How such a nail looked when new.",
  },
  {
    id: "iron-ladle",
    name: "Heavy iron ladle",
    category: "prop",
    settings: ["house", "yard", "underworld"],
    carry: true,
    hands: { l: [0.17, 0.09, 0], r: [-0.17, 0.07, 0] },
    draw: ladle,
    body: [{ at: [0.14, 0.065, 0], size: [0.9, 0.13, 0.2] }],
    references: [
      {
        title: "Kulp (AM _ 33014 A 808:484)",
        maker: "maker not stated",
        year: "undated",
        collection: "Eesti Ajaloomuuseum",
        url: "https://www.muis.ee/museaalview/2334206",
        licence: "public domain",
        took: "The iron, the handle forged in one piece with a flat join to the bowl, and its end opened to a socket",
      },
      {
        title: "kulp (AM _ 4801 E 741)",
        maker: "maker not stated",
        year: "1851–1900",
        collection: "Eesti Ajaloomuuseum",
        url: "https://www.muis.ee/museaalview/1975541",
        licence: "public domain",
        took: "The large, deep, oval bowl and the long curved handle",
      },
    ],
    changed: "A wooden ladle's shape in iron, more than twice as long, with a handle as thick as a thumb.",
    guessed: "The bowl, which is broken on the iron ladle, the tongue and rivets that hold it, and the size.",
  },
  {
    id: "copper-wire",
    name: "Copper wire",
    category: "prop",
    settings: ["house", "yard", "forest"],
    carry: true,
    hands: { l: [0.13, 0.03, 0], r: [-0.13, 0.03, 0] },
    draw: () => [...coil(), ...binding()],
    states: {
      coil: { label: "In a coil", parts: { bound: { hidden: true } } },
      bound: { label: "Bound round something", parts: { coil: { hidden: true } } },
    },
    body: [
      { at: [0.03, 0.035, 0.02], size: [0.24, 0.07, 0.24], in: ["coil"] },
      { at: [0, 0.03, 0.02], size: [0.12, 0.06, 0.16], in: ["bound"] },
    ],
    references: [
      {
        title: "Copper wire, 1 mm thick, 5.5 cm long.jpg",
        maker: "Hi-Res Images of Chemical Elements",
        year: "2010",
        collection: "Wikimedia Commons",
        url: "https://commons.wikimedia.org/wiki/File:Copper_wire,_1_mm_thick,_5.5_cm_long.jpg",
        licence: "CC BY 3.0",
        took: "The half-dulled colour, and how the wire keeps the soft kinks it was bent in",
      },
    ],
    changed: "About ten times as thick as the wire in the picture, so that it shows from afar.",
    guessed: "The coil, the turns that hold it together, and the binding with its twisted ends. What it is bound round is not drawn: it goes round something 9 cm thick that stands upright.",
  },
];

export default things;
