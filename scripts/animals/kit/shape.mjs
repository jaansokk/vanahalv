// Shapes for animals built in code: a body blended from balls and limbs, meshed, thinned and skinned
// to the bones it was drawn on, and the thin parts such as ears, feathers and fins that blending
// can't make. Metres, y up, facing +z, so the animal's left is +x.

import { MeshoptSimplifier } from "meshoptimizer";

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => mul(a, 1 / (len(a) || 1));
const mix = (a, b, t) => add(mul(a, 1 - t), mul(b, t));
export const vec = { sub, add, mul, dot, cross, len, unit, mix };

const DEG = Math.PI / 180;

/** The columns of a turn of `[x, y, z]` degrees, about x first, then y, then z. */
function axes([rx = 0, ry = 0, rz = 0]) {
  const [sx, cx, sy, cy, sz, cz] = [Math.sin(rx * DEG), Math.cos(rx * DEG), Math.sin(ry * DEG), Math.cos(ry * DEG), Math.sin(rz * DEG), Math.cos(rz * DEG)];
  const turn = ([x, y, z]) => {
    [y, z] = [y * cx - z * sx, y * sx + z * cx];
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];
    [x, y] = [x * cz - y * sz, x * sz + y * cz];
    return [x, y, z];
  };
  return [turn([1, 0, 0]), turn([0, 1, 0]), turn([0, 0, 1])];
}

/**
 * A ball or an egg, on `bone`, centred at `c`, its radii `r` along x, y and z, or one for all.
 * Options for every part: `mat`, its colour's name; `k`, how softly it blends into the rest, in
 * metres; `turn`, degrees about x, y and z; `carve`, to cut it away instead.
 */
export function ball(bone, c, r, { mat = "main", k, turn = [0, 0, 0], carve = false } = {}) {
  const radii = Array.isArray(r) ? r : [r, r, r];
  const ax = axes(turn);
  const least = Math.min(...radii);
  const distance = (p) => {
    const d = sub(p, c);
    const q = [dot(d, ax[0]), dot(d, ax[1]), dot(d, ax[2])];
    const a = Math.hypot(q[0] / radii[0], q[1] / radii[1], q[2] / radii[2]);
    if (a < 1e-6) return -least;
    const b = Math.hypot(q[0] / radii[0] ** 2, q[1] / radii[1] ** 2, q[2] / radii[2] ** 2);
    return (a * (a - 1)) / b;
  };
  const reach = Math.max(...radii);
  return { bone, mat, k: k ?? least * 0.6, carve, distance, box: [sub(c, [reach, reach, reach]), add(c, [reach, reach, reach])], spec: ["ball", bone, c, radii, { mat, k, turn, carve }] };
}

/** A limb: a round-ended cone on `bone` from `a` to `b`, of radius `ra` at `a` and `rb` at `b`. Options as `ball`'s. */
export function limb(bone, a, b, ra, rb = ra, { mat = "main", k, carve = false } = {}) {
  const ba = sub(b, a);
  const l2 = dot(ba, ba);
  const rr = ra - rb;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const distance = (p) => {
    const pa = sub(p, a);
    const y = dot(pa, ba);
    const z = y - l2;
    const w = sub(mul(pa, l2), mul(ba, y));
    const x2 = dot(w, w);
    const y2 = y * y * l2;
    const z2 = z * z * l2;
    const kk = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(z) * a2 * z2 > kk) return Math.sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(y) * a2 * y2 < kk) return Math.sqrt(x2 + y2) * il2 - ra;
    return (Math.sqrt(Math.max(0, x2 * a2 * il2)) + y * rr) * il2 - ra;
  };
  const reach = Math.max(ra, rb);
  const lo = a.map((v, i) => Math.min(v, b[i]) - reach);
  const hi = a.map((v, i) => Math.max(v, b[i]) + reach);
  return { bone, mat, k: k ?? Math.min(ra, rb) * 0.6, carve, distance, box: [lo, hi], spec: ["limb", bone, a, b, ra, rb, { mat, k, carve }] };
}

/** `Leg.L` for `Leg.R` and the other way about; a bone in the middle keeps its name. */
export const otherSide = (name) => name.replace(/\.([LR])$/, (_, s) => (s === "L" ? ".R" : ".L"));
const flip = ([x, y, z]) => [-x, y, z];

/** A part drawn on the left with its mirror image on the right, as a list. */
export function both(part) {
  const [kind, bone, ...rest] = part.spec;
  if (kind === "ball") {
    const [c, r, o] = rest;
    return [part, ball(otherSide(bone), flip(c), r, { ...o, turn: [o.turn[0], -o.turn[1] || 0, -o.turn[2] || 0] })];
  }
  const [a, b, ra, rb, o] = rest;
  return [part, limb(otherSide(bone), flip(a), flip(b), ra, rb, o)];
}

/** The blend of two distances over `k` metres: the smaller, rounded where they meet. */
function blend(a, b, k) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** The body's distance at `p`: negative inside. */
function field(parts, p) {
  let d = Infinity;
  for (const q of parts) if (!q.carve) d = d === Infinity ? q.distance(p) : blend(d, q.distance(p), q.k);
  for (const q of parts) if (q.carve) d = -blend(-d, q.distance(p), q.k);
  return d;
}

/** Meshes where `f` is zero within `box`, in cells `cell` metres wide (surface nets). */
function net(f, [lo, hi], cell) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 3);
  const at = (i, j, k) => [lo[0] + (i - 1) * cell, lo[1] + (j - 1) * cell, lo[2] + (k - 1) * cell];
  const id = (i, j, k) => i + n[0] * (j + n[1] * k);
  const value = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) value[id(i, j, k)] = f(at(i, j, k));
  const vertex = new Int32Array(value.length).fill(-1);
  const points = [];
  const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1]);
  const EDGES = [];
  for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) EDGES.push([a, a | bit]);
  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        const v = CORNERS.map(([x, y, z]) => value[id(i + x, j + y, k + z)]);
        const inside = v.filter((x) => x < 0).length;
        if (inside === 0 || inside === 8) continue;
        let sum = [0, 0, 0];
        let count = 0;
        for (const [a, b] of EDGES) {
          if (v[a] < 0 === v[b] < 0) continue;
          sum = add(sum, mix(CORNERS[a], CORNERS[b], v[a] / (v[a] - v[b])));
          count++;
        }
        vertex[id(i, j, k)] = points.length;
        points.push(add(at(i, j, k), mul(sum, cell / count)));
      }
  const triangles = [];
  const quad = (a, b, c, d, turned) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    triangles.push(...(turned ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
  };
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++) {
        const here = value[id(i, j, k)] < 0;
        if (here !== value[id(i + 1, j, k)] < 0) quad(vertex[id(i, j - 1, k - 1)], vertex[id(i, j, k - 1)], vertex[id(i, j, k)], vertex[id(i, j - 1, k)], !here);
        if (here !== value[id(i, j + 1, k)] < 0) quad(vertex[id(i - 1, j, k - 1)], vertex[id(i - 1, j, k)], vertex[id(i, j, k)], vertex[id(i, j, k - 1)], !here);
        if (here !== value[id(i, j, k + 1)] < 0) quad(vertex[id(i - 1, j - 1, k)], vertex[id(i, j - 1, k)], vertex[id(i, j, k)], vertex[id(i - 1, j, k)], !here);
      }
  return { points, triangles };
}

/** Joins points that stand within a hair of each other and drops the triangles that leaves flat. */
function weld(points, triangles) {
  const seen = new Map();
  const out = [];
  const to = points.map((p) => {
    const key = p.map((v) => Math.round(v * 1e5)).join();
    if (!seen.has(key)) {
      seen.set(key, out.length);
      out.push(p);
    }
    return seen.get(key);
  });
  const kept = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [to[triangles[i]], to[triangles[i + 1]], to[triangles[i + 2]]];
    if (a !== b && b !== c && a !== c) kept.push(a, b, c);
  }
  return { points: out, triangles: kept };
}

/** The half of a mesh with x of 0 or more, cut clean along the middle. */
function leftHalf({ points, triangles }) {
  const pts = points.map((p) => [...p]);
  const cut = new Map();
  const on = (a, b) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (!cut.has(key)) {
      const [p, q] = [points[a], points[b]];
      const m = mix(p, q, p[0] / (p[0] - q[0]));
      m[0] = 0;
      cut.set(key, pts.push(m) - 1);
    }
    return cut.get(key);
  };
  const out = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const tri = [triangles[i], triangles[i + 1], triangles[i + 2]];
    const poly = [];
    for (let e = 0; e < 3; e++) {
      const [a, b] = [tri[e], tri[(e + 1) % 3]];
      const [ia, ib] = [points[a][0] >= 0, points[b][0] >= 0];
      if (ia) poly.push(a);
      if (ia !== ib) poly.push(on(a, b));
    }
    for (let j = 1; j + 1 < poly.length; j++) out.push(poly[0], poly[j], poly[j + 1]);
  }
  return weld(pts, out);
}

/** Drops the points no triangle uses. */
function compact(points, triangles) {
  const to = new Map();
  const out = [];
  const tri = triangles.map((i) => {
    if (!to.has(i)) to.set(i, out.push(points[i]) - 1);
    return to.get(i);
  });
  return { points: out, triangles: tri };
}

/** The one that comes up most, the first of them in a tie. */
const mostOf = (names) => names.reduce((m, x) => (names.filter((y) => y === x).length > names.filter((y) => y === m).length ? x : m));

/**
 * Meshes and skins a body from `parts` (balls and limbs). `bones` is the rig's `{ name: { parent, at } }`.
 * - `cell`: how fine it is first meshed, in metres: about a third of the thinnest part.
 * - `triangles`: how many are left once it is thinned.
 * - `soft`: how far a bone's hold reaches past its joints, in metres.
 * - `paint(p, mat)`: the colour at a point, given its part's own: for a cap, a stripe or a pale belly.
 * - `facets`: true by default, flat faces with sharp edges, as the library's other animals have.
 * - `symmetric`: true by default. The left half is meshed and mirrored, so draw it with `both`.
 */
export async function body(parts, bones, { cell, triangles = 2000, soft = cell * 4, paint = (_, mat) => mat, facets = true, symmetric = true } = {}) {
  await MeshoptSimplifier.ready;
  const solid = parts.filter((p) => !p.carve);
  const pad = cell * 3;
  const lo = [0, 1, 2].map((i) => Math.min(...solid.map((p) => p.box[0][i])) - pad);
  const hi = [0, 1, 2].map((i) => Math.max(...solid.map((p) => p.box[1][i])) + pad);
  if (symmetric) lo[0] = -cell * 1.5;
  const f = (p) => field(parts, p);
  const slope = (p, e = cell * 0.2) => unit([0, 1, 2].map((i) => {
    const [a, b] = [[...p], [...p]];
    a[i] += e;
    b[i] -= e;
    return f(a) - f(b);
  }));
  let mesh = net(f, [lo, hi], cell);
  mesh.points = mesh.points.map((p) => sub(p, mul(slope(p), f(p))));
  mesh = symmetric ? leftHalf(mesh) : weld(mesh.points, mesh.triangles);
  const flat = new Float32Array(mesh.points.flat());
  const target = Math.floor((symmetric ? triangles / 2 : triangles)) * 3;
  const [thin] = MeshoptSimplifier.simplify(new Uint32Array(mesh.triangles), flat, 3, target, 1, symmetric ? ["LockBorder"] : []);
  mesh = compact(mesh.points, [...thin]);
  if (symmetric) {
    const count = mesh.points.length;
    const mirrored = mesh.triangles.map((i) => i + count);
    for (let i = 0; i < mirrored.length; i += 3) [mirrored[i], mirrored[i + 1]] = [mirrored[i + 1], mirrored[i]];
    mesh = weld([...mesh.points, ...mesh.points.map(flip)], [...mesh.triangles, ...mirrored]);
  }
  const near = (name) => {
    const set = new Set([name, bones[name].parent]);
    for (const [n, b] of Object.entries(bones)) if (b.parent === name) set.add(n);
    set.delete(null);
    set.delete(undefined);
    return set;
  };
  const vertices = mesh.points.map((p) => {
    const reach = new Map();
    let mat = "main";
    let best = Infinity;
    for (const q of solid) {
      const d = q.distance(p);
      if (d < (reach.get(q.bone) ?? Infinity)) reach.set(q.bone, d);
      if (d < best) [best, mat] = [d, q.mat];
    }
    const nearest = [...reach].sort((a, b) => a[1] - b[1])[0];
    const family = near(nearest[0]);
    const weights = [...reach]
      .filter(([n]) => family.has(n))
      .map(([n, d]) => [n, Math.max(0, 1 - (d - nearest[1]) / soft) ** 2])
      .filter(([, w]) => w > 0.02);
    return { p, n: slope(p), weights, mat };
  });
  const faces = [];
  for (let i = 0; i < mesh.triangles.length; i += 3) {
    const tri = mesh.triangles.slice(i, i + 3);
    const middle = mul(tri.reduce((s, v) => add(s, vertices[v].p), [0, 0, 0]), 1 / 3);
    const owner = mostOf(tri.map((v) => vertices[v].mat));
    faces.push({ v: tri, mat: paint(middle, owner) });
  }
  return facets ? faceted(vertices, faces) : { vertices, faces };
}

/** Weights for a point: a bone's name, or `[[name, weight], …]`. */
const held = (bone) => (Array.isArray(bone) ? bone : [[bone, 1]]);

/** Gives each face its own corners, so its edges stay sharp. */
function faceted(points, faces, mat) {
  const vertices = [];
  const out = [];
  for (const f of faces) {
    const v = f.v ?? f;
    const n = unit(cross(sub(points[v[1]].p, points[v[0]].p), sub(points[v[2]].p, points[v[0]].p)));
    out.push({ v: v.map((i) => vertices.push({ ...points[i], n }) - 1), mat: f.mat ?? mat });
  }
  return { vertices, faces: out };
}

/**
 * A tube through `rings`, from its first to its last: a beak, a horn, a toe, a bird's leg. Each ring
 * is `{ at, r: [across, up] or one number, bone }`, square to the way the tube goes; `up` says which
 * way is up for a ring. A radius of 0 makes a point.
 */
export function tube(rings, { mat = "main", sides = 6, up = [0, 1, 0], smooth = false } = {}) {
  const points = [];
  const centre = [];
  rings.forEach((ring, i) => {
    const ahead = unit(sub(rings[Math.min(i + 1, rings.length - 1)].at, rings[Math.max(i - 1, 0)].at));
    let right = cross(ring.up ?? up, ahead);
    if (len(right) < 1e-4) right = cross([0, 0, 1], ahead);
    if (len(right) < 1e-4) right = [1, 0, 0];
    right = unit(right);
    const over = cross(ahead, right);
    const [rx, ry] = Array.isArray(ring.r) ? ring.r : [ring.r, ring.r];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const n = add(mul(right, Math.cos(a)), mul(over, Math.sin(a)));
      points.push({ p: add(ring.at, add(mul(right, Math.cos(a) * rx), mul(over, Math.sin(a) * ry))), n, weights: held(ring.bone) });
    }
    centre.push({ p: ring.at, ahead });
  });
  const faces = [];
  for (let i = 0; i + 1 < rings.length; i++)
    for (let s = 0; s < sides; s++) {
      const [a, b] = [i * sides + s, i * sides + ((s + 1) % sides)];
      faces.push([a, b, b + sides], [a, b + sides, a + sides]);
    }
  for (const [i, sign] of [[0, -1], [rings.length - 1, 1]]) {
    const c = points.push({ p: centre[i].p, n: mul(centre[i].ahead, sign), weights: held(rings[i].bone) }) - 1;
    for (let s = 0; s < sides; s++) {
      const [a, b] = [i * sides + s, i * sides + ((s + 1) % sides)];
      faces.push(sign > 0 ? [a, b, c] : [b, a, c]);
    }
  }
  const real = faces.filter((f) => len(cross(sub(points[f[1]].p, points[f[0]].p), sub(points[f[2]].p, points[f[0]].p))) > 1e-10);
  return smooth ? { vertices: points, faces: real.map((v) => ({ v, mat })) } : faceted(points, real, mat);
}

/**
 * A thin leaf: a feather, an ear, a fin or a webbed toe. `spine` is its middle line, each point
 * `{ at, w, bone }` with `w` half its width there; `face` is the way its flat side looks; `thick` its
 * thickness at the middle, thinning to its edges. `bend` lifts its edges, in metres, for a cupped ear.
 */
export function leaf(spine, { face, thick = 0.004, bend = 0, mat = "main", back = mat } = {}) {
  const points = [];
  const faces = [];
  spine.forEach((s, i) => {
    const along = unit(sub(spine[Math.min(i + 1, spine.length - 1)].at, spine[Math.max(i - 1, 0)].at));
    const side = unit(cross(along, s.face ?? face));
    const n = cross(side, along);
    const weights = held(s.bone);
    const [wl, wr] = Array.isArray(s.w) ? s.w : [s.w, s.w];
    points.push(
      { p: add(add(s.at, mul(side, -wl)), mul(n, bend * (wl > 0 ? 1 : 0))), weights },
      { p: add(s.at, mul(n, thick / 2)), weights },
      { p: add(add(s.at, mul(side, wr)), mul(n, bend * (wr > 0 ? 1 : 0))), weights },
      { p: add(s.at, mul(n, -thick / 2)), weights },
    );
    if (i === 0) return;
    const [a, b] = [(i - 1) * 4, i * 4];
    const quad = (p, q, r, t, m) => {
      const tris = [[p, q, r], [p, r, t]];
      for (const f of tris) f.mat = m;
      faces.push(...tris);
    };
    quad(a, a + 1, b + 1, b, mat);
    quad(a + 1, a + 2, b + 2, b + 1, mat);
    quad(a + 2, a + 3, b + 3, b + 2, back);
    quad(a + 3, a, b, b + 3, back);
  });
  const real = faces.filter((f) => len(cross(sub(points[f[1]].p, points[f[0]].p), sub(points[f[2]].p, points[f[0]].p))) > 1e-12);
  return faceted(points, real, mat);
}

/** A small ball of its own, not blended: an eye. */
export function bead(bone, c, r, { mat = "eye", rows = 4, sides = 6 } = {}) {
  const radii = Array.isArray(r) ? r : [r, r, r];
  const vertices = [];
  const faces = [];
  for (let i = 0; i <= rows; i++)
    for (let s = 0; s < sides; s++) {
      const [v, u] = [(i / rows) * Math.PI, (s / sides) * Math.PI * 2];
      const n = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)];
      vertices.push({ p: add(c, n.map((x, a) => x * radii[a])), n: unit(n.map((x, a) => x / radii[a])), weights: held(bone) });
    }
  for (let i = 0; i < rows; i++)
    for (let s = 0; s < sides; s++) {
      const [a, b] = [i * sides + s, i * sides + ((s + 1) % sides)];
      if (i > 0) faces.push({ v: [a, b, b + sides], mat });
      if (i < rows - 1) faces.push({ v: [a, b + sides, a + sides], mat });
    }
  return { vertices, faces };
}

/** The mirror image of a mesh drawn on the left, on the right's bones. */
export function mirrored({ vertices, faces }) {
  return {
    vertices: vertices.map((v) => ({ p: flip(v.p), n: v.n && flip(v.n), weights: v.weights.map(([b, w]) => [otherSide(b), w]) })),
    faces: faces.map((f) => ({ v: [f.v[1], f.v[0], f.v[2]], mat: f.mat })),
  };
}

/** Several meshes as one. */
export function join(...meshes) {
  const vertices = [];
  const faces = [];
  for (const m of meshes.flat()) {
    const from = vertices.length;
    vertices.push(...m.vertices);
    faces.push(...m.faces.map((f) => ({ v: f.v.map((i) => i + from), mat: f.mat })));
  }
  return { vertices, faces };
}
