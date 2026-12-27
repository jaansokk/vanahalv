// What the made assets are built from: pieces of simple geometry, each with the grain its surface
// follows. A piece is made in its own space, along +y where it is long, and only then turned and
// moved into place, so a board's grain runs along the board however it lies. Pure apart from
// three.js's own geometry, which needs no renderer, so every asset can be built in a test.

import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { hash3, mulberry32 } from "../random";
import type { SurfaceId } from "./surfaces";

export type V3 = readonly [number, number, number];
export type V2 = readonly [number, number];

/** One piece of a made asset: its shape, what it is made of, and the part of the asset it moves with. */
export interface Drawn {
  surface: SurfaceId;
  geometry: BufferGeometry;
  /** The part it belongs to, which a state can move or hide. The asset's still body by default. */
  part?: string;
}

const UP = new Vector3(0, 1, 0);
let pieces = 0;

/**
 * Gives a piece its grain: where each point is in the piece's own space, moved to a place of its own
 * in the noise, and how light or dark the piece is, so that boards beside each other differ. `seed`
 * keeps it the same on every load. A piece that has its grain keeps it.
 */
export function grained<T extends BufferGeometry>(g: T, seed = 0, spread = 0.12): T {
  if (g.getAttribute("grain")) return g;
  const random = mulberry32(7919 * (seed + 1));
  const [ox, oy, oz] = [random() * 40, random() * 40, random() * 40];
  const tone = 1 + (random() - 0.5) * 2 * spread;
  const at = g.getAttribute("position");
  const grain = new Float32Array(at.count * 4);
  for (let i = 0; i < at.count; i++) grain.set([at.getX(i) + ox, at.getY(i) + oy, at.getZ(i) + oz, tone], i * 4);
  g.setAttribute("grain", new BufferAttribute(grain, 4));
  return g;
}

/** Starts the pieces' seeds afresh, so an asset builds the same whatever was built before it. The catalogue calls it. */
export function freshSeeds(): void {
  pieces = 0;
}

/** A piece ready to place: with its grain, without indices or uvs, so that any pieces merge. */
function piece(g: BufferGeometry): BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(flat.attributes)) if (!["position", "normal", "grain"].includes(name)) flat.deleteAttribute(name);
  return grained(flat, pieces++);
}

/** A geometry of your own, made into a piece: give it points and faces, and normals unless `flat` or smooth ones are to be worked out. */
export function own(g: BufferGeometry): BufferGeometry {
  if (!g.getAttribute("normal")) g.computeVertexNormals();
  return piece(g);
}

/** Turns a piece, in radians about x, then y, then z as three's Euler has them, then moves it. Changes and returns it. */
export function put<T extends BufferGeometry>(g: T, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]): T {
  return g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1))) as T;
}

/**
 * Gives a direction to every normal without a length, as where a tip or a fold draws a triangle down to
 * nothing: up. The game's light divides by that length, and one such point blanks the whole picture.
 */
export function faced<T extends BufferGeometry>(g: T): T {
  const normal = g.getAttribute("normal");
  for (let i = 0; i < normal.count; i++) if (Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) < 1e-3) normal.setXYZ(i, 0, 1, 0);
  return g;
}

/** Many pieces as one. All of one surface and part are merged when the asset is drawn, so this is only for turning several together. */
export function merged(parts: readonly BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(parts as BufferGeometry[]);
  if (!g) throw new Error("These pieces can't be merged: each needs the same attributes, and none an index");
  return g;
}

/** Mirrors a copy of a piece across x, y or z, with its faces still outwards. */
export function mirrored(g: BufferGeometry, axis: "x" | "y" | "z"): BufferGeometry {
  const m = g.clone().applyMatrix4(new Matrix4().makeScale(axis === "x" ? -1 : 1, axis === "y" ? -1 : 1, axis === "z" ? -1 : 1));
  for (const attribute of Object.values(m.attributes) as BufferAttribute[]) {
    const n = attribute.itemSize;
    const a = attribute.array;
    for (let i = 0; i + 3 * n <= a.length; i += 3 * n) {
      for (let k = 0; k < n; k++) [a[i + n + k], a[i + 2 * n + k]] = [a[i + 2 * n + k]!, a[i + n + k]!];
    }
  }
  return m;
}

/** A box `w` by `h` by `d`, its middle at the origin, its grain along its longest side. */
export function box(w: number, h: number, d: number): BufferGeometry {
  // Made with its longest side along y, for the grain, and turned back.
  if (w >= h && w >= d) return put(piece(new BoxGeometry(h, w, d)), [0, 0, 0], [0, 0, -Math.PI / 2]);
  if (d >= h && d >= w) return put(piece(new BoxGeometry(w, d, h)), [0, 0, 0], [Math.PI / 2, 0, 0]);
  return piece(new BoxGeometry(w, h, d));
}

/**
 * A hewn or worn box: its edges taken off by `bevel` metres, and its faces a little out of true by
 * `rough` metres, so it catches the light as a thing made by hand does.
 */
export function hewn(w: number, h: number, d: number, bevel = 0.008, rough = 0.003): BufferGeometry {
  const long = Math.max(w, h, d);
  const turned: V3 = long === h ? [0, 0, 0] : long === w ? [0, 0, -Math.PI / 2] : [Math.PI / 2, 0, 0];
  const [x, y, z] = long === h ? [w, h, d] : long === w ? [h, w, d] : [w, d, h];
  const b = Math.min(bevel, x * 0.45, z * 0.45, y * 0.45);
  const s = new Shape();
  const [hx, hz] = [x / 2, z / 2];
  s.moveTo(-hx + b, -hz).lineTo(hx - b, -hz).lineTo(hx, -hz + b).lineTo(hx, hz - b).lineTo(hx - b, hz).lineTo(-hx + b, hz).lineTo(-hx, hz - b).lineTo(-hx, -hz + b).closePath();
  const steps = Math.max(1, Math.min(8, Math.round(y / 0.25)));
  const g = new ExtrudeGeometry(s, { depth: Math.max(1e-4, y - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: 0, bevelOffset: 0, bevelSegments: 1, steps, curveSegments: 1 });
  g.translate(0, 0, -(y - 2 * b) / 2);
  g.rotateX(-Math.PI / 2);
  uneven(g, rough, 5);
  g.computeVertexNormals();
  return put(piece(g), [0, 0, 0], turned);
}

/** Moves every point a little, points in one place together, so nothing opens. */
export function uneven<T extends BufferGeometry>(g: T, amount: number, scale = 3): T {
  if (amount <= 0) return g;
  const at = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const n = (k: number) => (hash3(x * scale + k, y * scale - k, z * scale + 2 * k) - 0.5) * 2 * amount;
    at.setXYZ(i, x + n(1.3), y + n(4.1) * 0.5, z + n(7.7));
  }
  at.needsUpdate = true;
  return g;
}

/** A round post between two points: a rod, a pole, a rung. `r1` is its radius at `to`. `rough` puts it a little out of true. */
export function rod(from: V3, to: V3, r0: number, r1 = r0, sides = 10, rough = 0): BufferGeometry {
  const a = new Vector3(...from);
  const b = new Vector3(...to);
  const length = a.distanceTo(b);
  const g = new CylinderGeometry(r1, r0, length, sides, Math.max(1, Math.min(10, Math.round(length / 0.2))));
  if (rough > 0) {
    uneven(g, rough, 4);
    g.computeVertexNormals();
  }
  const made = piece(g);
  const turn = new Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize());
  made.applyMatrix4(new Matrix4().compose(a.add(b).multiplyScalar(0.5), turn, new Vector3(1, 1, 1)));
  return made;
}

/** A bent rod through `points`: a handle, a branch, a rope. `radius` can be one for each share of the way, from 0 to 1. */
export function bent(points: readonly V3[], radius: number | ((t: number) => number), sides = 8, steps = 0, closed = false): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), closed, "centripetal");
  const n = steps || Math.max(6, points.length * 5);
  const g = new TubeGeometry(curve, n, 1, sides, closed);
  // The tube is made a metre thick round its line, and then given its own radius along the way.
  const at = g.getAttribute("position") as BufferAttribute;
  const middle = new Vector3();
  const p = new Vector3();
  const length = curve.getLength();
  const grain = new Float32Array(at.count * 4);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    curve.getPointAt(closed && i === n ? 0 : t, middle);
    const r = typeof radius === "number" ? radius : radius(t);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      p.fromBufferAttribute(at, k).sub(middle).multiplyScalar(r).add(middle);
      at.setXYZ(k, p.x, p.y, p.z);
      const a = (j / sides) * Math.PI * 2;
      grain.set([Math.cos(a) * r, t * length, Math.sin(a) * r, 1], k * 4);
    }
  }
  const parts: BufferGeometry[] = [];
  // Its grain runs along it, round every bend.
  const seed = pieces++;
  const random = mulberry32(7919 * (seed + 1));
  const [ox, oy, tone] = [random() * 40, random() * 40, 1 + (random() - 0.5) * 0.24];
  for (let i = 0; i < grain.length; i += 4) {
    grain[i]! += ox;
    grain[i + 1]! += oy;
    grain[i + 3] = tone;
  }
  g.setAttribute("grain", new BufferAttribute(grain, 4));
  g.computeVertexNormals();
  parts.push(piece(g));
  if (!closed) {
    for (const [t, out] of [[0, -1], [1, 1]] as const) {
      const r = typeof radius === "number" ? radius : radius(t);
      if (r < 1e-4) continue;
      const end = curve.getPointAt(t);
      const way = curve.getTangentAt(t).multiplyScalar(out);
      const cap = new SphereGeometry(r, sides, 4, 0, Math.PI * 2, 0, Math.PI / 2);
      cap.scale(1, 0.5, 1);
      const made = piece(cap);
      made.applyMatrix4(new Matrix4().compose(end, new Quaternion().setFromUnitVectors(UP, way), new Vector3(1, 1, 1)));
      parts.push(made);
    }
  }
  return merged(parts);
}

/** A thing turned on a lathe: `outline` is its radius and height from the bottom up, round the y axis. A bowl's outline goes up the outside and back down the inside. */
export function turned(outline: readonly V2[], sides = 24): BufferGeometry {
  const g = new LatheGeometry(outline.map(([r, y]) => new Vector2(Math.max(r, 1e-4), y)), sides);
  return piece(g);
}

/** A flat shape cut from a board: `outline` in x and y, `thick` along z, its middle at z 0. `holes` go through it. */
export function cut(outline: readonly V2[], thick: number, holes: readonly (readonly V2[])[] = [], bevel = 0): BufferGeometry {
  const s = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
  for (const h of holes) s.holes.push(new Shape(h.map(([x, y]) => new Vector2(x, y))));
  const g = new ExtrudeGeometry(s, { depth: thick - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 12 });
  g.translate(0, 0, -(thick - 2 * bevel) / 2);
  return piece(g);
}

/** A ball, squashed by `scale`, and lumpy by `lumps`, from 0 to about 0.5: a loaf, a stone, a bundle. */
export function ball(r: number, scale: V3 = [1, 1, 1], lumps = 0, detail = 3, bumpy = 1.7): BufferGeometry {
  const ico = new IcosahedronGeometry(1, detail);
  ico.deleteAttribute("normal");
  ico.deleteAttribute("uv");
  const g = mergeVertices(ico);
  const at = g.getAttribute("position") as BufferAttribute;
  const seed = pieces * 3.7;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const n = smooth(x * bumpy + seed, y * bumpy, z * bumpy) * 0.65 + smooth(x * bumpy * 2.3, y * bumpy * 2.3 + seed, z * bumpy * 2.3) * 0.35;
    const k = r * (1 + (n - 0.5) * 2 * lumps);
    at.setXYZ(i, x * k * scale[0], y * k * scale[1], z * k * scale[2]);
  }
  g.computeVertexNormals();
  return piece(g);
}

/** Smooth noise from 0 to 1, for lumps that roll rather than jag. */
export function smooth(x: number, y: number, z: number): number {
  // Called millions of times as things are built, so it makes no list and no function.
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const u = (x - i) * (x - i) * (3 - 2 * (x - i));
  const v = (y - j) * (y - j) * (3 - 2 * (y - j));
  const w = (z - k) * (z - k) * (3 - 2 * (z - k));
  const a = hash3(i, j, k);
  const b = hash3(i, j + 1, k);
  const c = hash3(i, j, k + 1);
  const d = hash3(i, j + 1, k + 1);
  const near = a + (hash3(i + 1, j, k) - a) * u;
  const above = b + (hash3(i + 1, j + 1, k) - b) * u;
  const far = c + (hash3(i + 1, j, k + 1) - c) * u;
  const both = d + (hash3(i + 1, j + 1, k + 1) - d) * u;
  const front = near + (above - near) * v;
  return front + (far + (both - far) * v - front) * w;
}

/** A ring lying flat, or a part of one: a hoop, a link, a shackle. */
export function ring(r: number, tube: number, sides = 8, round = 24, arc = Math.PI * 2): BufferGeometry {
  return put(piece(new TorusGeometry(r, tube, sides, round, arc)), [0, 0, 0], [Math.PI / 2, 0, 0]);
}

/**
 * A sheet over a grid of points: cloth, hide, water, ground, snow. `at` gives the point for a share
 * across, `u`, and along, `v`, each from 0 to 1. With `thick` it has a back and sides that far
 * below it, straight down or, with `along`, that way. It is seen from the side its normals face,
 * which `flip` turns round.
 */
export function sheet(across: number, along: number, at: (u: number, v: number) => V3, { thick = 0, way = [0, -1, 0] as V3, flip = false } = {}): BufferGeometry {
  const points: number[] = [];
  const faces: number[] = [];
  const w = across + 1;
  const layer = (dx: number, dy: number, dz: number) => {
    for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) {
      const [x, y, z] = at(i / across, j / along);
      points.push(x + dx, y + dy, z + dz);
    }
  };
  const grid = (base: number, turned: boolean) => {
    for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) {
      const [a, b, c, d] = [base + j * w + i, base + j * w + i + 1, base + (j + 1) * w + i, base + (j + 1) * w + i + 1];
      if (turned) faces.push(a, b, c, b, d, c);
      else faces.push(a, c, b, b, c, d);
    }
  };
  layer(0, 0, 0);
  grid(0, flip);
  const g = new BufferGeometry();
  if (thick > 0) {
    const n = w * (along + 1);
    layer(way[0] * thick, way[1] * thick, way[2] * thick);
    grid(n, !flip);
    const edge = (a: number, b: number) => {
      if (flip) faces.push(a, a + n, b, b, a + n, b + n);
      else faces.push(a, b, a + n, b, b + n, a + n);
    };
    for (let i = 0; i < across; i++) {
      edge(i, i + 1);
      edge(along * w + i + 1, along * w + i);
    }
    for (let j = 0; j < along; j++) {
      edge((j + 1) * w, j * w);
      edge(j * w + across, (j + 1) * w + across);
    }
  }
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return piece(g);
}

/** Points round a circle, or an oval, in x and y, for `cut`. */
export function circle(r: number, n = 20, ry = r, cx = 0, cy = 0): V2[] {
  return Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cy + Math.sin((i / n) * Math.PI * 2) * ry] as V2);
}

/** How many triangles pieces come to, for the budgets their tests hold them to. */
export function triangles(drawn: readonly Drawn[]): number {
  return drawn.reduce((n, d) => n + (d.geometry.index ? d.geometry.index.count : d.geometry.getAttribute("position").count) / 3, 0);
}
