import { BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, IcosahedronGeometry, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, Vector3, type Material } from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { FITS, type Fringe, type PlantInLeaf } from "../../lib/level/landscape/planting";
import { ridged, rolls } from "../../lib/made/growing";
import { mulberry32 } from "../../lib/random";
import { foliageMaterial, leafCrown, leafTexture, needleTexture, spruceBranches } from "../foliage";
import { birchTrunk, rock, spruceFoliage, spruceTrunk } from "../geometry";
import { surfaceMaterial, surfaces } from "../surface";

// The landscape's plants: the game's own spruce, birch, bush and rock (../foliage.ts,
// ../geometry.ts), and a pine, an alder, tall grass, reeds and a fallen trunk made the same way. A
// plant is one or more parts, each a geometry and its material, drawn at every place that plant
// stands. Far off a tree is one light part, with its trunk painted on. A snowy land's are in
// ./winterPlants.ts.

export interface Part {
  geometry: BufferGeometry;
  material: Material;
  shadow: boolean;
  /** Whether its colour differs a little from one plant to the next. */
  toned: boolean;
}

export function merged(parts: BufferGeometry[]): BufferGeometry {
  const plain = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const g = mergeGeometries(plain);
  if (!g) throw new Error("Could not merge a plant's parts");
  return g;
}

/** Normals pointing outward from the axis and up, so that cards shade as one soft crown. */
export function soft(g: BufferGeometry, middle: number, up = 0.35): BufferGeometry {
  const p = g.attributes.position!;
  const n: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), (p.getY(i) - middle) * 0.35, p.getZ(i)];
    const r = Math.hypot(x, z) || 1;
    const long = Math.hypot(x / r, y / Math.max(r, 1) + up, z / r);
    n.push(x / r / long, (y / Math.max(r, 1) + up) / long, z / r / long);
  }
  g.setAttribute("normal", new Float32BufferAttribute(n, 3));
  return g;
}

/** A flat card along +x from the origin, turned about it, tilted up and turned about the trunk. */
export const card = (long: number, wide: number, roll: number, tilt: number, angle: number, at: readonly [number, number, number]) =>
  new PlaneGeometry(long, wide).translate(long / 2, 0, 0).rotateX(roll).rotateZ(tilt).rotateY(angle).translate(...at);

/**
 * A few twigs of leaves fanned out from the picture's foot, for an alder's crown and a bush: ragged,
 * where ../foliage.ts's cluster of leaves is round.
 */
function sprigTexture(): CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) throw new Error("No 2D canvas");
  const random = mulberry32(37);
  const greens = ["#3f4f24", "#4c5c2a", "#596930", "#687838", "#354420"];
  const twigs = Array.from({ length: 9 }, (_, i) => {
    const a = -Math.PI / 2 + ((i - 4) / 4) * 1.15 + (random() - 0.5) * 0.2;
    const long = 300 + 130 * random() - 34 * Math.abs(i - 4);
    return { a, long, bend: (random() - 0.5) * 90 };
  });
  const along = (t: { a: number; long: number; bend: number }, u: number) => [
    size / 2 + Math.cos(t.a) * t.long * u - Math.sin(t.a) * t.bend * u * u,
    size - 26 + Math.sin(t.a) * t.long * u + Math.cos(t.a) * t.bend * u * u,
  ];
  // A dark mass along each twig first, so that it still reads as leaves from far off.
  for (const t of twigs) {
    for (let u = 0.22; u < 1; u += 0.05) {
      const [x, y] = along(t, u);
      g.fillStyle = "#2b371b";
      g.beginPath();
      g.arc(x!, y!, 30 * Math.sin(Math.min(1, u * 1.15) * Math.PI) ** 0.6 + 6, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "#33291f";
    g.lineWidth = 4;
    g.beginPath();
    for (let u = 0; u <= 1; u += 0.1) g.lineTo(...(along(t, u) as [number, number]));
    g.stroke();
  }
  for (const t of twigs) {
    for (let i = 0; i < 95; i++) {
      const u = 0.18 + 0.84 * random();
      const [x, y] = along(t, u);
      const off = (random() - 0.5) * 84 * Math.sin(Math.min(1, u) * Math.PI * 0.86 + 0.25);
      g.save();
      g.translate(x! - Math.sin(t.a) * off, y! + Math.cos(t.a) * off);
      g.rotate(t.a + (off > 0 ? 0.7 : -0.7) + (random() - 0.5));
      g.fillStyle = greens[Math.floor(random() * greens.length)]!;
      g.beginPath();
      g.ellipse(0, 0, 13 + random() * 8, 8 + random() * 4, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A crown of leaves: upright cards at every turn, so that none lies flat and shows as a disc from the side. */
function leafy(seed: number, middle: readonly [number, number, number], radii: readonly [number, number, number], count: number, size: number): BufferGeometry {
  const random = mulberry32(seed);
  const parts = Array.from({ length: count }, () => {
    const u = random() * 2 - 1;
    const a = random() * Math.PI * 2;
    const r = random() ** 0.4;
    const s = Math.sqrt(1 - u * u);
    const k = size * (0.7 + 0.6 * random());
    return new PlaneGeometry(k, k)
      .rotateZ(random() * Math.PI * 2)
      .rotateX((random() - 0.5) * 1.5)
      .rotateY(random() * Math.PI * 2)
      .translate(middle[0] + Math.cos(a) * s * r * radii[0], middle[1] + u * r * radii[1], middle[2] + Math.sin(a) * s * r * radii[2]);
  });
  return soft(merged(parts), middle[1]);
}

/** Every point of `g` shown as one point of the picture: `u`, `v` where it is all bark, or all needles. */
export function painted(g: BufferGeometry, u: number, v: number): BufferGeometry {
  const uv = g.attributes.uv!;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u, v);
  return g;
}
/** On the needles' picture (../foliage.ts): the bough's stem, and the dark mass under its needles. */
export const STEM = [0.012, 0.5] as const;
export const MASS = [0.22, 0.42] as const;

function farSpruce(): BufferGeometry {
  const random = mulberry32(61);
  const parts: BufferGeometry[] = [painted(new CylinderGeometry(0.1, 0.2, 2.2, 5, 1, true).translate(0, 1.1, 0), ...STEM)];
  for (const [r, h, y] of [[0.85, 2.6, 2.2], [0.6, 2.6, 4], [0.34, 2.4, 5.8]] as const) parts.push(painted(new ConeGeometry(r, h, 6, 1, true).translate(0, y, 0), ...MASS));
  const whorls = 9;
  for (let i = 0; i < whorls; i++) {
    const t = i / (whorls - 1);
    const reach = 2.15 * (1 - t) ** 0.85 + 0.35;
    const count = Math.round(6 - 2 * t);
    for (let j = 0; j < count; j++) parts.push(card(reach * (0.85 + 0.3 * random()), 0.95 - 0.45 * t, Math.PI / 2 - 0.5 + random(), -0.3 + 0.35 * t, (j / count) * Math.PI * 2 + i * 0.8 + random() * 0.4, [0, 1.1 + 5.7 * t ** 0.92, 0]));
  }
  parts.push(card(0.9, 0.34, Math.PI / 2, Math.PI / 2, 0, [0, 6.6, 0]), card(0.9, 0.34, Math.PI / 2, Math.PI / 2, Math.PI / 2, [0, 6.6, 0]));
  return soft(merged(parts), 3.8);
}

/** A pine's crown: flat clouds of needles on a few crooked boughs, high on a bare trunk. */
export function pineClouds(random: () => number, cards: number) {
  const clouds: BufferGeometry[] = [];
  const boughs: BufferGeometry[] = [];
  const places: [number, number, number, number][] = [
    [0.15, 9, 0, 1.15],
    [0.95, 8.2, 0.35, 1.05],
    [-0.9, 7.9, -0.3, 1.05],
    [0.1, 7.5, -0.95, 0.95],
    [-0.35, 7, 0.95, 0.95],
    [1.05, 6.3, -0.4, 0.7],
  ];
  for (const [x, y, z, r] of places) {
    const [far, turn] = [Math.hypot(x, z), Math.atan2(-z, x)];
    boughs.push(new CylinderGeometry(0.03, 0.055, far + 0.5, 5, 1, true).translate(0, (far + 0.5) / 2, 0).rotateZ(-Math.PI / 2 + 0.5).rotateY(turn).translate(0, y - 0.6 - far * 0.25, 0));
    for (let i = 0; i < cards; i++) {
      const a = (i / cards) * Math.PI * 2 + random();
      const up = random() - 0.35;
      clouds.push(card(r * (0.8 + 0.4 * random()), r * 0.85, Math.PI / 2 - 0.7 + 1.4 * random(), 0.1 + up * 0.75, a, [x + Math.cos(a) * r * 0.12, y + up * 0.35, z - Math.sin(a) * r * 0.12]));
    }
  }
  return { clouds, boughs, places };
}
export const pineTrunk = () => {
  const g = new CylinderGeometry(0.09, 0.19, 8.6, 8, 4, true).translate(0, 4.3, 0);
  // A little crooked, as most are.
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.13 * Math.sin(p.getY(i) * 0.55));
  g.computeVertexNormals();
  return g;
};
const farPine = () => {
  const { clouds } = pineClouds(mulberry32(73), 6);
  return soft(merged([painted(new CylinderGeometry(0.09, 0.19, 8.6, 5, 1, true).translate(0, 4.3, 0), ...STEM), ...clouds]), 7.6, 0.5);
};

/** An alder: a few thin dark stems from one root, leaning apart. */
const alderStems = () => {
  const random = mulberry32(83);
  return merged(
    [0, 1, 2, 3].map((i) => {
      const high = 4.4 - i * 0.45;
      return new CylinderGeometry(0.035, 0.1 - i * 0.012, high, 6, 1, true)
        .translate(0, high / 2, 0)
        .rotateZ(0.1 + 0.13 * random())
        .rotateY((i / 4) * Math.PI * 2 + random())
        .translate(Math.cos(i * 1.6) * 0.16, -0.05, Math.sin(i * 1.6) * 0.16);
    }),
  );
};

/** A tuft of blades, dark at the root. `head` gives a share of them an ear. */
export function blades(seed: number, count: number, tall: number, wide: number, spread: number, lean: number, head = 0): BufferGeometry {
  const random = mulberry32(seed);
  const at: number[] = [];
  const colours: number[] = [];
  const normals: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2;
    const out = spread * Math.sqrt(random());
    const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
    const high = tall * (0.6 + 0.4 * random());
    const way = a + (random() - 0.5) * 2;
    const bend = lean * high * (0.4 + 0.8 * random());
    const face = random() * Math.PI;
    const [ux, uz] = [Math.cos(face) * wide * 0.5, Math.sin(face) * wide * 0.5];
    const eared = random() < head;
    const point = (t: number, side: number, w: number) => [x + Math.cos(way) * bend * t * t + ux * side * w, high * t * (1 - 0.12 * lean * t), z + Math.sin(way) * bend * t * t + uz * side * w];
    const strip = (from: number, to: number, w0: number, w1: number, c0: number[], c1: number[]) => {
      const [p, q, r, s] = [point(from, -1, w0), point(from, 1, w0), point(to, 1, w1), point(to, -1, w1)];
      at.push(...p, ...q, ...r);
      colours.push(...c0, ...c0, ...c1);
      // To a point, one triangle.
      if (w1 > 0) {
        at.push(...p, ...r, ...s);
        colours.push(...c0, ...c1, ...c1);
      }
      for (let k = 0; k < (w1 > 0 ? 6 : 3); k++) normals.push(Math.cos(way) * 0.3, 0.95, Math.sin(way) * 0.3);
    };
    const shade = (k: number) => [k, k, k * 0.97];
    if (eared) {
      strip(0, 0.72, 0.5, 0.35, shade(0.4), shade(0.95));
      strip(0.72, 0.86, 0.4, 1.5, [1.25, 1.02, 0.78], [1.3, 1.02, 0.74]);
      strip(0.86, 1, 1.5, 0, [1.3, 1.02, 0.74], [1.35, 1.08, 0.8]);
    } else {
      strip(0, 0.5, 1, 0.85, shade(0.35), shade(0.72));
      strip(0.5, 1, 0.85, 0, shade(0.72), shade(1.05));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  g.setAttribute("color", new Float32BufferAttribute(colours, 3));
  return g;
}

/** A fern: fronds that rise from one root and arch over, each with its leaflets in pairs, shorter towards its tip. */
function fronds(seed: number, count: number, tall: number, reach: number): BufferGeometry {
  const random = mulberry32(seed);
  const at: number[] = [];
  const colours: number[] = [];
  const normals: number[] = [];
  const pairs = 8;
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.6 * random()) / count) * Math.PI * 2;
    const [far, high] = [reach * (0.75 + 0.4 * random()), tall * (0.8 + 0.35 * random())];
    const [ux, uz] = [Math.cos(a), Math.sin(a)];
    const along = (t: number): [number, number, number] => [ux * far * t, high * Math.sin(0.15 + 2.35 * t), uz * far * t];
    for (let k = 0; k < pairs; k++) {
      const t = 0.16 + (0.84 * k) / pairs;
      const wide = reach * 0.3 * Math.sin(Math.PI * (0.2 + 0.75 * t)) ** 0.8;
      const light = 0.55 + 0.5 * t;
      for (const side of [-1, 1]) {
        const [p, q, tip] = [along(t - 0.05), along(t + 0.06), along(Math.min(1, t + 0.1))];
        at.push(...p, ...q, tip[0] - uz * side * wide, tip[1] - 0.12 * wide, tip[2] + ux * side * wide);
        colours.push(light * 0.8, light * 0.8, light * 0.8, light * 0.8, light * 0.8, light * 0.8, light * 1.15, light * 1.15, light * 1.1);
        for (let n = 0; n < 3; n++) normals.push(ux * 0.3, 0.95, uz * 0.3);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  g.setAttribute("color", new Float32BufferAttribute(colours, 3));
  return g;
}

/** A low shrub of a wood, as a blueberry's: thin stems from a few roots close together, with small leaves held up to the light. */
function shrub(seed: number, stems: number, tall: number, reach: number): BufferGeometry {
  const random = mulberry32(seed);
  const at: number[] = [];
  const colours: number[] = [];
  const normals: number[] = [];
  for (let i = 0; i < stems; i++) {
    const a = random() * Math.PI * 2;
    const root = reach * 0.75 * Math.sqrt(random());
    const [x, z] = [Math.cos(a) * root, Math.sin(a) * root];
    const high = tall * (0.65 + 0.4 * random()) * (1 - 0.35 * (root / reach));
    const [bx, bz] = [(random() - 0.5 + Math.cos(a) * 0.4) * reach * 0.5, (random() - 0.5 + Math.sin(a) * 0.4) * reach * 0.5];
    for (let k = 0; k < 6; k++) {
      const t = 0.42 + 0.58 * (k / 5);
      const way = random() * Math.PI * 2;
      const [ux, uz] = [Math.cos(way), Math.sin(way)];
      const [long, wide, up] = [0.075 * (0.8 + 0.5 * random()), 0.026 * (0.8 + 0.4 * random()), 0.1 + 0.5 * random()];
      const [px, py, pz] = [x + bx * t, high * t, z + bz * t];
      const tip = [px + ux * long, py + long * up, pz + uz * long];
      const [l, r] = [-1, 1].map((s) => [px + ux * long * 0.45 - uz * s * wide, py + long * up * 0.55, pz + uz * long * 0.45 + ux * s * wide]) as [number[], number[]];
      at.push(px, py, pz, ...r, ...tip, px, py, pz, ...tip, ...l);
      // Darker down among the stems, and one leaf in a few turned yellow.
      const tone = (0.45 + 0.55 * t) * (0.8 + 0.4 * random());
      const old = random() < 0.12 ? 1.35 : 1;
      for (let n = 0; n < 6; n++) {
        colours.push(tone * old, tone, tone * 0.95);
        normals.push(ux * 0.35, 0.93, uz * 0.35);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  g.setAttribute("color", new Float32BufferAttribute(colours, 3));
  return g;
}

/** Water lilies' leaves, flat on the water: round, each with its cleft, some over the edge of others. */
function pads(seed: number, count: number, reach: number): BufferGeometry {
  const random = mulberry32(seed);
  const at: number[] = [];
  const colours: number[] = [];
  const sides = 9;
  for (let i = 0; i < count; i++) {
    const [a, out, r, cleft] = [random() * 6.28, reach * Math.sqrt(random()), 0.1 + 0.07 * random(), random() * 6.28];
    const [x, y, z] = [Math.cos(a) * out, 0.004 * i, Math.sin(a) * out];
    const tone = 0.75 + 0.4 * random();
    for (let k = 0; k < sides; k++) {
      const [p, q] = [cleft + 0.22 + (5.84 * k) / sides, cleft + 0.22 + (5.84 * (k + 1)) / sides];
      at.push(x, y, z, x + Math.cos(q) * r, y + 0.003, z + Math.sin(q) * r, x + Math.cos(p) * r, y + 0.003, z + Math.sin(p) * r);
      colours.push(tone * 1.1, tone * 1.1, tone, tone, tone * 0.95, tone * 0.85, tone, tone * 0.95, tone * 0.85);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setAttribute("color", new Float32BufferAttribute(colours, 3));
  g.computeVertexNormals();
  return g;
}

/** A low cushion of moss, uneven, its edge level with the ground. */
function cushion(): BufferGeometry {
  const g = new SphereGeometry(1, 13, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const out = 0.36 * (1 + 0.28 * rolls(x * 1.3 + 4, 0, z * 1.3));
    p.setXYZ(i, x * out, 0.075 * y * (1 + 0.45 * rolls(x * 2.2, 3, z * 2.2)) - 0.012, z * out);
  }
  g.computeVertexNormals();
  // Soft, and as light as the moss it rises from: no dark rim where it meets the ground.
  const n = g.attributes.normal!;
  const v = new Vector3();
  for (let i = 0; i < n.count; i++) {
    v.fromBufferAttribute(n, i).multiplyScalar(0.45);
    v.y += 0.8;
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** Brought to the size a shape's box is measured against (`FITS`), standing on the ground. */
function fitted(g: BufferGeometry, [w, h, d]: readonly [number, number, number]): BufferGeometry {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  g.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2).scale(w / (max.x - min.x), h / (max.y - min.y), d / (max.z - min.z));
  g.computeVertexNormals();
  return g;
}

/** A boulder worn round, with a flat side or two where it split long ago. */
export function boulder(detail: number): BufferGeometry {
  const ico = new IcosahedronGeometry(1, detail);
  ico.deleteAttribute("normal");
  ico.deleteAttribute("uv");
  const g = mergeVertices(ico);
  const splits = ([[0.8, 0.5, 0.35], [-0.55, 0.7, -0.4], [-0.75, 0.1, 0.65], [0.3, 0.2, -0.95], [0.1, 0.99, 0.15]] as const).map(([x, y, z]) => ({ way: new Vector3(x, y, z).normalize(), far: 0.86 }));
  const p = g.attributes.position!;
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + 0.14 * rolls(v.x * 1.2, v.y * 1.2, v.z * 1.2) + 0.045 * rolls(v.x * 3.1 + 7, v.y * 3.1, v.z * 3.1) + 0.02 * rolls(v.x * 7, v.y * 7 + 3, v.z * 7));
    for (const { way, far } of splits) {
      const over = v.dot(way) - far;
      if (over > 0) v.addScaledVector(way, -over * 0.7);
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return fitted(g, FITS.stone);
}

/** A fallen trunk: its bark in long ridges, gone in places, its thin end broken off, and the stubs of its boughs. */
const log = () => {
  const [round, rows] = [18, 18];
  const trunk = new CylinderGeometry(1, 1, 1, round, rows).rotateZ(Math.PI / 2);
  const p = trunk.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    // From its thick end at -x to its thin one.
    const t = p.getX(i) + 0.5;
    const [y, z] = [p.getY(i), p.getZ(i)];
    const a = Math.atan2(z, y);
    const r = 0.2 - 0.065 * t + 0.03 * Math.exp(-t * 14) * (1 + Math.cos(a * 4));
    const bark = ridged(a, t * 3.8, 13, 6) - 0.5;
    const k = Math.hypot(y, z) * r * (1 + 0.13 * bark + 0.09 * rolls(t * 5, Math.cos(a) * 1.4, Math.sin(a) * 1.4));
    const jagged = t > 0.999 ? 0.12 * rolls(y * 4, z * 4, 5) : 0;
    p.setXYZ(i, (t - 0.5) * 3.8 + jagged, Math.cos(a) * k + 0.03 * Math.sin(t * 5 + 1), Math.sin(a) * k + 0.08 * Math.sin(t * 4.2 + 0.6));
  }
  const whole = fitted(trunk, FITS["fallen-wood"]);
  const stubs = ([[-1.1, 0.5, 0.3], [-0.3, -1.1, 0.16], [0.2, -0.7, 0.24], [0.75, 0.2, 0.2], [1.2, 0.9, 0.34]] as const).map(([x, a, long]) => new CylinderGeometry(0.014, 0.036, long, 7).translate(0, long / 2 + 0.1, 0).rotateX(a).rotateZ(-0.35).translate(x, 0.2, 0));
  return merged([whole, ...stubs]);
};

const time = { value: 0 };
const sway = { value: 1 };
/** Moves the grasses' wind on. Still under reduced motion. */
export function blow(seconds: number, still: boolean): void {
  time.value = seconds;
  sway.value = still ? 0 : 1;
}

/** Grass that sways, its tips the most. `by` is how far, as a share of its height. */
export function grassMaterial(colour: string, by: number): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: colour, vertexColors: true, side: DoubleSide, roughness: 1 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: time, uSway: sway, uSwayBy: { value: by } });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uSway;\nuniform float uSwayBy;").replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       {
         vec3 root = instanceMatrix[ 3 ].xyz;
         float gust = sin( uTime * 1.3 + root.x * 0.35 + root.z * 0.2 ) + 0.4 * sin( uTime * 2.7 + root.x );
         transformed.xz += vec2( 1.0, 0.35 ) * gust * uSway * uSwayBy * position.y * position.y;
       }`,
    );
    // A blade is as light from behind as from before, so that no tuft has black ones in it.
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal *= faceDirection;");
  };
  m.customProgramCacheKey = () => "sway";
  return m;
}

/** How far leaves turn up to the sky, against out of their crown, as a trial value: enough that the side away from the sun isn't black. */
const LEAVES_UP = 0.9;

/**
 * Leaves and needles on cards. Their normals point out of the whole crown, so that it shades as one, and
 * hold for a card's either side: turned with the side seen, as three does, half of every bush was black.
 */
export function leafMaterial(map: CanvasTexture, color?: string): MeshStandardMaterial {
  const m = foliageMaterial(map, color);
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>\nnormal = normalize( normal * faceDirection + ${LEAVES_UP.toFixed(2)} * ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );`);
    // No shine: at a grazing angle to a low light, a whole card of leaves would flash white.
    shader.fragmentShader = shader.fragmentShader.replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.specularColor = vec3( 0.0 );\nmaterial.specularF90 = 0.0;");
  };
  m.customProgramCacheKey = () => "leaves";
  return m;
}

/** Everything the plants are drawn with, made once for a level and disposed with it. */
export interface Nursery {
  /** Far off a simpler one, and `mossy` a stone or a trunk that moss has grown over. */
  parts(id: PlantInLeaf, far: boolean, mossy?: boolean): readonly Part[];
  /** One tuft of the meadows' short grass. */
  tuft: Part;
  /** Its drawn pictures, for others to share. */
  pictures: { leaves: CanvasTexture; needles: CanvasTexture; sprigs: CanvasTexture };
  dispose(): void;
}

export function nursery(): Nursery {
  const pictures = { needles: needleTexture(), leaves: leafTexture(), sprigs: sprigTexture() };
  const mats = {
    bark: surfaces.bark(),
    core: surfaces.needles(),
    birchBark: surfaces.birchBark(),
    needles: leafMaterial(pictures.needles),
    leaves: leafMaterial(pictures.leaves),
    stone: surfaces.fieldstone(),
    grass: grassMaterial("#59652f", 0.28),
    tall: grassMaterial("#7c7a48", 0.1),
    reeds: grassMaterial("#868252", 0.05),
    fern: grassMaterial("#4d612c", 0.16),
    shrub: grassMaterial("#3d5826", 0.12),
    sedge: grassMaterial("#6c7a3c", 0.12),
    pads: grassMaterial("#4a6236", 0),
    moss: surfaceMaterial({ colors: ["#5b672b", "#38441f", "#6d7434"], scale: 7, space: "world", bump: 0.012, accent: 0.25, accentScale: 1.7, roughness: [0.95, 1] }),
    mossyStone: surfaces.fieldstone({ mossy: true }),
    mossyBark: surfaces.bark({ mossy: true }),
  };
  const pine = leafMaterial(pictures.needles, "#c9d2b4");
  const alder = leafMaterial(pictures.sprigs, "#a3ad86");
  const bushes = leafMaterial(pictures.sprigs, "#a2a586");
  const { clouds, boughs } = pineClouds(mulberry32(71), 11);
  const birchCrown = leafCrown(41, [0, 5, 0], [1.8, 1.7, 1.8], 64, 1.35);
  const bush = leafy(53, [0, 0.45, 0], [0.78, 0.5, 0.78], 52, 0.56);
  const stone = boulder(4);
  const stoneFar = boulder(2);
  const trunk = log();
  const part = (geometry: BufferGeometry, material: Material, shadow = true, toned = true): Part => ({ geometry, material, shadow, toned });
  const birchFar = [part(new CylinderGeometry(0.08, 0.13, 5.2, 5, 1, true).translate(0, 2.6, 0), mats.birchBark, false, false), part(leafy(43, [0, 5, 0], [1.6, 1.9, 1.6], 44, 1.5), alder, false)];
  const near: Record<PlantInLeaf, readonly Part[]> = {
    spruce: [part(spruceTrunk(), mats.bark, true, false), part(spruceFoliage(0.42), mats.core), part(spruceBranches(), mats.needles)],
    pine: [part(merged([pineTrunk(), ...boughs]), mats.bark, true, false), part(soft(merged(clouds), 7.6, 0.5), pine)],
    birch: [part(birchTrunk(), mats.birchBark, true, false), part(birchCrown, mats.leaves)],
    alder: [part(alderStems(), mats.bark, true, false), part(leafy(87, [0, 3.3, 0], [1.6, 1.9, 1.6], 170, 0.85), alder)],
    bush: [part(bush, bushes, false)],
    "tall-grass": [part(blades(91, 22, 0.75, 0.013, 0.22, 0.32, 0.25), mats.tall, false)],
    reeds: [part(blades(97, 13, 1.5, 0.022, 0.22, 0.14, 0.3), mats.reeds, false)],
    stone: [part(stone, mats.stone, true, false)],
    "fallen-wood": [part(trunk, mats.bark, true, false)],
    "low-shrub": [part(shrub(113, 11, 0.25, 0.34), mats.shrub, false)],
    "moss-cushion": [part(cushion(), mats.moss, false)],
    fern: [part(fronds(127, 8, 0.42, 0.5), mats.fern, false)],
    sedge: [part(blades(131, 16, 0.5, 0.017, 0.13, 0.55, 0.06), mats.sedge, false)],
    "lily-pads": [part(pads(137, 8, 0.45), mats.pads, false)],
  };
  const overgrown: Partial<Record<PlantInLeaf, readonly Part[]>> = {
    stone: [part(stone, mats.mossyStone, true, false)],
    "fallen-wood": [part(trunk, mats.mossyBark, true, false)],
  };
  const far: Partial<Record<PlantInLeaf, readonly Part[]>> = {
    spruce: [part(farSpruce(), mats.needles, false)],
    pine: [part(farPine(), pine, false)],
    birch: birchFar,
    alder: [part(leafy(89, [0, 3, 0], [1.6, 2, 1.6], 44, 1.5), alder, false)],
    stone: [part(stoneFar, mats.stone, false, false)],
    // Fewer and wider blades.
    "tall-grass": [part(blades(91, 9, 0.75, 0.022, 0.22, 0.32, 0.25), mats.tall, false)],
    reeds: [part(blades(97, 7, 1.5, 0.032, 0.22, 0.14, 0.3), mats.reeds, false)],
  };
  const tuft = part(blades(101, 7, 0.24, 0.0145, 0.16, 0.5), mats.grass, false);
  const all = [...Object.values(near), ...Object.values(far), ...Object.values(overgrown)].flat();
  return {
    parts: (id, isFar, mossy) => (isFar ? far[id] : undefined) ?? (mossy ? overgrown[id] : undefined) ?? near[id],
    tuft,
    pictures,
    dispose() {
      for (const p of [...all, tuft]) {
        p.geometry.dispose();
        p.material.dispose();
      }
      pictures.needles.dispose();
      pictures.leaves.dispose();
      pictures.sprigs.dispose();
    },
  };
}

/** One dark shape of a side view's fringe. */
export interface Dark {
  geometry: BufferGeometry;
  material: Material;
}

/** The fringe's dark shapes, drawn `show` of their size, each about its own foot. `sprigs` and `needles` are the nursery's pictures. */
export function fringeParts({ sprigs, needles }: Nursery["pictures"]) {
  const show = { value: 1 };
  // Unlit, so that a low sun doesn't turn them red: they are only ever dark shapes in the fog.
  const shown = (m: MeshBasicMaterial): MeshBasicMaterial => {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uShow = show;
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float uShow;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed *= uShow;");
    };
    m.customProgramCacheKey = () => "fringe";
    return m;
  };
  const plain = shown(new MeshBasicMaterial({ color: "#0d0c0a", side: DoubleSide }));
  const darkLeaves = shown(new MeshBasicMaterial({ map: sprigs, color: "#2a2b22", alphaTest: 0.42, side: DoubleSide }));
  const darkNeedles = shown(new MeshBasicMaterial({ map: needles, color: "#2a2b22", alphaTest: 0.42, side: DoubleSide }));
  const shapes: Record<Fringe["id"], Dark> = {
    "tall-grass": { geometry: blades(109, 26, 0.75, 0.016, 0.34, 0.4, 0.3), material: plain },
    spruce: { geometry: farSpruce(), material: darkNeedles },
    bush: { geometry: leafy(107, [0, 0.42, 0], [0.85, 0.45, 0.85], 60, 0.5), material: darkLeaves },
    stone: { geometry: fitted(rock(2), [1.2, 0.5, 0.9]), material: plain },
  };
  return {
    show,
    shapes,
    dispose() {
      for (const s of Object.values(shapes)) s.geometry.dispose();
      for (const m of [plain, darkLeaves, darkNeedles]) m.dispose();
    },
  };
}

/** A plant's own shade of its colour, from -1 to 1. */
export const toneOf = (tone: number, into = new Color()): Color => into.setRGB(0.88 + 0.12 * tone, 0.88 + 0.1 * tone, 0.86 + 0.06 * tone);
