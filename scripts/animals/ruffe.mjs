// The ruffe, Gymnocephalus cernua: a small stout fish of the bottom with a blunt, down-curved head, a very large
// dark eye, a slim tail stalk, and one long fin along its back, high and spiny in front, soft and low behind.
// 0.46 m long, three to four times life size, its spread belly fins just touching y = 0.

import { Quaternion, Vector3 } from "three";
import { animalDocument } from "./kit/glb.mjs";
import { clip, keyed, lerp, smooth, wave } from "./kit/motion.mjs";
import { makeRig } from "./kit/rig.mjs";
import { bead, join, mirrored, tube, vec } from "./kit/shape.mjs";

const COLOURS = {
  back: "#6a5a33", side: "#a68c50", belly: "#e3d9bf", blotch: "#3b3220", mottle: "#4b3f26", fin: "#b98f52", ray: "#7b5f35", spine: "#54432a",
  cheek: "#b79a5c", gill: "#8c4a3a", iris: "#6e4a34", eye: "#0c0f16", light: "#f2efe6",
};

const LENGTH = 0.46;
const NOSE = LENGTH / 2;
// The side view was measured on a drawing 1,324 steps long, nose at 84 and tail at 1,408, y down, the belly at 612.
const STEP = LENGTH / 1324;
/** How high the belly's lowest line is over y = 0, where the belly fins' tips are. */
const BELLY = 0.0375;
const Z = (px) => NOSE - (px - 84) * STEP;
const Y = (py) => BELLY + (612 - py) * STEP;
const at = (px, py, x = 0) => [x, Y(py), Z(px)];

/** The body at each place along it: `[place, top, bottom, half its width in mm, how far down it is widest]`. */
const PROFILE = [
  [84, 482, 532, 10, 0.5], [97, 453, 553, 18, 0.53], [125, 422, 564, 24, 0.57], [170, 390, 570, 29, 0.6], [220, 364, 577, 32.5, 0.6], [275, 348, 587, 35, 0.57],
  [340, 334, 596, 37, 0.54], [410, 325, 603, 37.5, 0.51], [500, 325, 611, 37, 0.49], [600, 336, 613, 34.5, 0.48], [700, 352, 609, 31, 0.48],
  [800, 372, 602, 26, 0.48], [890, 394, 588, 20.5, 0.48], [970, 417, 569, 15.5, 0.48], [1130, 440, 543, 8, 0.5], [1200, 435, 545, 5.5, 0.5], [1232, 440, 540, 2, 0.5],
];
const profile = keyed(PROFILE.map(([px, ...v]) => [px, v]));

/** A place on the skin, `angle` degrees round from the middle of the back to the left, and `out` metres off it. */
function onSkin(px, angle, out = 0) {
  const [top, bottom, w, low] = profile(px);
  const wide = lerp(top, bottom, low);
  const [s, c] = [Math.sin((angle * Math.PI) / 180), Math.cos((angle * Math.PI) / 180)];
  // The back is a rounded ridge, the belly fuller.
  const x = (w / 1000 + out) * Math.sign(s) * Math.abs(s) ** 0.9;
  const y = c > 0 ? Y(wide) + ((wide - top) * STEP + out) * c : Y(wide) + ((bottom - wide) * STEP + out) * Math.sign(c) * Math.abs(c) ** 0.85;
  return [x, y, Z(px)];
}

const BREAST = [432, 536];
const BONES = {
  Trunk: { parent: null, at: [0, Y(470), 0.075] },
  Head: { parent: "Trunk", at: [0, Y(470), 0.118] },
  Spine: { parent: "Trunk", at: [0, Y(470), 0.034] },
  Loin: { parent: "Spine", at: [0, Y(474), -0.032] },
  Stalk: { parent: "Loin", at: [0, Y(486), -0.092] },
  Tail: { parent: "Stalk", at: [0, Y(490), -0.15] },
  // The tips of the back fin's spines: they sink back and rise again, while its foot stays on the back.
  FinFront: { parent: "Trunk", at: at(560, 200) },
  FinRear: { parent: "Spine", at: at(740, 260) },
};
for (const [s, x] of [["L", 1], ["R", -1]]) {
  BONES[`Gill.${s}`] = { parent: "Head", at: at(300, 480, x * 0.034) };
  BONES[`Breast.${s}`] = { parent: "Trunk", at: at(...BREAST, x * 0.033) };
  BONES[`BreastTip.${s}`] = { parent: `Breast.${s}`, at: at(BREAST[0] + 70, BREAST[1] + 12, x * 0.056) };
  BONES[`Belly.${s}`] = { parent: "Trunk", at: at(525, 600, x * 0.014) };
}

/** The bones along the body from nose to tail, and the place where each alone holds the skin. */
const CHAIN = [["Head", 0.138], ["Trunk", 0.078], ["Spine", 0.001], ["Loin", -0.062], ["Stalk", -0.121], ["Tail", -0.182]];
/** What holds a point of the body at `z`: the two bones it lies between, so that the wave bends it evenly. */
function along(z) {
  if (z >= CHAIN[0][1]) return [["Head", 1]];
  for (let i = 0; i + 1 < CHAIN.length; i++) {
    const [[a, za], [b, zb]] = [CHAIN[i], CHAIN[i + 1]];
    if (z < zb) continue;
    const k = smooth((za - z) / (za - zb));
    return k < 0.004 ? [[a, 1]] : k > 0.996 ? [[b, 1]] : [[a, 1 - k], [b, k]];
  }
  return [["Tail", 1]];
}

/** A mesh put together face by face, each with corners of its own, which go round anticlockwise as seen from outside, or `clockwise`. */
function sheet(clockwise = false) {
  const [vertices, faces] = [[], []];
  /** `corners` are `{ p, w }`: a place, and what holds it. */
  const face = (corners, mat) => {
    if (clockwise) corners = [...corners].reverse();
    for (let k = 1; k + 1 < corners.length; k++) {
      const tri = [corners[0], corners[k], corners[k + 1]];
      const n = vec.cross(vec.sub(tri[1].p, tri[0].p), vec.sub(tri[2].p, tri[0].p));
      if (vec.len(n) < 1e-9) continue;
      faces.push({ v: tri.map((c) => vertices.push({ p: c.p, n: vec.unit(n), weights: c.w }) - 1), mat });
    }
  };
  return { vertices, faces, face };
}

/**
 * Colours what lies inside a marking, `[colour, the colours it covers, its cuts]`, and cuts the faces its edge crosses, so the
 * edge is clean. A face is cut along each line in turn, so the corners come out clean too.
 */
function marked({ vertices, faces }, [colour, over, cuts]) {
  const points = [...vertices];
  const out = [];
  const split = (poly, inside) => {
    const d = poly.map((i) => inside(points[i].p));
    const parts = [[], []];
    poly.forEach((i, e) => {
      const j = (e + 1) % poly.length;
      parts[d[e] > 0 ? 0 : 1].push(i);
      if (d[e] > 0 === d[j] > 0) return;
      const [a, b, t] = [points[i], points[poly[j]], d[e] / (d[e] - d[j])];
      if (t < 1e-4 || t > 1 - 1e-4) return parts[d[e] > 0 ? 1 : 0].push(t < 0.5 ? i : poly[j]);
      const held = new Map();
      for (const [q, k] of [[a, 1 - t], [b, t]]) for (const [n, w] of q.weights) held.set(n, (held.get(n) ?? 0) + w * k);
      const c = points.push({ p: vec.mix(a.p, b.p, t), n: a.n, weights: [...held] }) - 1;
      parts.forEach((q) => q.push(c));
    });
    return parts.map((p) => p.filter((i, k) => p[(k + 1) % p.length] !== i));
  };
  for (const f of faces) {
    let poly = f.v;
    const rest = [];
    if (over.includes(f.mat))
      for (const cut of cuts) {
        const [inside, outside] = split(poly, cut);
        poly = inside;
        if (outside.length > 2) rest.push(outside);
        if (poly.length < 3) break;
      }
    if (!over.includes(f.mat) || poly.length < 3) out.push(f);
    else for (const [p, mat] of [[poly, colour], ...rest.map((r) => [r, f.mat])]) for (let k = 1; k + 1 < p.length; k++) out.push({ v: [p[0], p[k], p[k + 1]], mat });
  }
  return { vertices: points, faces: out };
}

/** Cuts for what lies inside a convex outline, `[place, height]` on the drawing, going round either way. */
function inside(outline) {
  const pts = outline.map(([px, py]) => [Z(px), Y(py)]);
  const area = pts.reduce((s, [z, y], i) => s + z * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0);
  return pts.map(([z0, y0], i) => {
    const [z1, y1] = pts[(i + 1) % pts.length];
    const long = Math.hypot(z1 - z0, y1 - y0) * Math.sign(area);
    return ([, y, z]) => ((z1 - z0) * (y - y0) - (y1 - y0) * (z - z0)) / long;
  });
}
/** Puts the corners that a cut left on a neighbour's edge into that neighbour too, so no crack can open there. */
function sealed({ vertices, faces }) {
  const key = (p) => p.map((v) => Math.round(v * 1e6)).join();
  const places = new Map();
  for (const f of faces) for (const i of f.v) if (!places.has(key(vertices[i].p))) places.set(key(vertices[i].p), i);
  const all = [...places.values()];
  const out = [];
  for (const f of faces) {
    const poly = f.v.flatMap((i, e) => {
      const [a, b] = [vertices[i].p, vertices[f.v[(e + 1) % 3]].p];
      const way = vec.sub(b, a);
      const long = vec.dot(way, way);
      const on = [];
      for (const j of all) {
        const d = vec.sub(vertices[j].p, a);
        const t = vec.dot(d, way) / long;
        if (t > 1e-3 && t < 1 - 1e-3 && vec.len(vec.sub(d, vec.mul(way, t))) < 2e-6) on.push([t, j]);
      }
      return [i, ...on.sort((p, q) => p[0] - q[0]).map(([, j]) => j)];
    });
    // Cuts off the best shaped corner in turn.
    while (poly.length > 3) {
      let [best, which] = [-1, 0];
      poly.forEach((_, k) => {
        const rest = poly.filter((__, j) => j !== k);
        const left = Math.max(...rest.map((__, j) => shape(rest[j], rest[(j + 1) % rest.length], rest[(j + 2) % rest.length])));
        const own = shape(poly.at(k - 1), poly[k], poly[(k + 1) % poly.length]);
        if (left > 1e-4 && own > best) [best, which] = [own, k];
      });
      out.push({ v: [poly.at(which - 1), poly[which], poly[(which + 1) % poly.length]], mat: f.mat });
      poly.splice(which, 1);
    }
    out.push({ v: poly, mat: f.mat });
  }
  /** How far a triangle is from being a mere line. */
  function shape(...tri) {
    const [a, b, c] = tri.map((i) => vertices[i].p);
    const [ab, bc, ca] = [vec.sub(b, a), vec.sub(c, b), vec.sub(a, c)];
    return vec.len(vec.cross(ab, vec.mul(ca, -1))) / (vec.dot(ab, ab) + vec.dot(bc, bc) + vec.dot(ca, ca));
  }
  return { vertices, faces: out };
}

/** The skin: rings round the body at the places of the profile, flat faces between them. */
function trunk() {
  const m = sheet(true);
  const angles = [0, 28, 53, 77, 100, 121, 150, 180];
  const round = [...angles, ...angles.slice(1, -1).reverse().map((a) => -a)];
  const rings = PROFILE.map(([px]) => round.map((a) => ({ p: onSkin(px, a), w: along(Z(px)) })));
  const n = round.length;
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n;
      const [a, b, c, d] = [rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]];
      // The faces' diagonals turn about from place to place, the same on both sides.
      const turn = (i + (k < n / 2 ? k : n - 1 - k)) % 2 === 0;
      const left = k < n / 2;
      // The colours run along the rings' corners: brown back, golden flank, whitish belly.
      const row = left ? k : n - 1 - k;
      const mat = row < 3 ? "back" : row < 5 ? "side" : "belly";
      if (turn === left) m.face([a, d, c], mat), m.face([a, c, b], mat);
      else m.face([a, d, b], mat), m.face([b, d, c], mat);
    }
  const cap = (ring, front) => {
    const c = { p: vec.mul(ring.reduce((s, q) => vec.add(s, q.p), [0, 0, 0]), 1 / n), w: ring[0].w };
    if (front) c.p[2] += 0.0025;
    for (let k = 0; k < n; k++) m.face(front ? [c, ring[k], ring[(k + 1) % n]] : [c, ring[(k + 1) % n], ring[k]], "side");
  };
  cap(rings[0], true);
  cap(rings.at(-1), false);
  const spot = (...outline) => ["mottle", ["side", "back"], inside(outline)];
  return sealed([
    // Uneven blotches along the flank, over where the back's brown gives way to the gold, and saddles over the back.
    spot([398, 412], [470, 396], [512, 436], [486, 486], [430, 470]),
    spot([548, 462], [590, 440], [634, 474], [612, 520], [566, 512]),
    spot([640, 408], [738, 412], [764, 452], [716, 484], [664, 460]),
    spot([806, 462], [850, 450], [884, 478], [858, 520], [820, 508]),
    spot([896, 436], [980, 440], [1006, 470], [960, 494], [914, 476]),
    spot([1048, 474], [1100, 464], [1122, 492], [1090, 520], [1058, 508]),
    spot([1150, 450], [1200, 452], [1206, 488], [1166, 496]),
    spot([452, 300], [560, 300], [524, 384]),
    spot([628, 310], [724, 310], [664, 402]),
    spot([800, 330], [890, 330], [866, 424]),
    spot([974, 380], [1056, 380], [1010, 456]),
    // The mouth: small and low, its corners drawn down.
    ["blotch", ["side", "belly"], inside([[60, 525], [100, 528], [166, 550], [160, 558], [98, 538], [60, 535]])],
  ].reduce(marked, m));
}

/** A flat eye standing out of the head, looking along `way`: a dark pupil, wide open, in a brown ring. */
function eye() {
  const [px, py, r] = [226, 430, 0.0185];
  const way = vec.unit([1, 0.2, 0.3]);
  const [across, up] = [vec.unit(vec.cross([0, 1, 0], way)), [0, 0, 0]];
  up.splice(0, 3, ...vec.cross(way, across));
  const c = at(px, py, 0.0262);
  const m = sheet();
  const w = [["Head", 1]];
  const sides = 10;
  const ring = (share, high) => Array.from({ length: sides }, (_, i) => {
    const a = ((i + 0.5) / sides) * Math.PI * 2;
    return { p: vec.add(c, vec.add(vec.mul(way, high), vec.add(vec.mul(across, Math.cos(a) * r * share), vec.mul(up, Math.sin(a) * r * share)))), w };
  });
  const rings = [ring(1.02, -0.006), ring(1, 0.0025), ring(0.76, 0.0055), ring(0.42, 0.0078)];
  rings.forEach((a, i) => {
    const b = rings[i + 1];
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides;
      if (b) m.face([a[k], a[j], b[j], b[k]], i < 2 ? "iris" : "eye");
      else m.face([a[k], a[j], { p: vec.add(c, vec.mul(way, 0.0084)), w }], "eye");
    }
  });
  const glint = vec.add(c, vec.add(vec.mul(way, 0.0072), vec.add(vec.mul(across, -0.0045), vec.mul(up, 0.006))));
  return join(m, bead("Head", glint, 0.0024, { mat: "light", rows: 3, sides: 5 }));
}

/** The gill cover on the left: a plate hinged in front, its edge standing off the skin, with short sharp spines behind. */
function gill() {
  const m = sheet(true);
  const w = [["Gill.L", 1]];
  const rows = [[292, 0, 74, 140], [335, 0.0028, 68, 147], [378, 0.0042, 66, 150], [412, 0.0052, 78, 138]];
  const across = [0, 0.33, 0.67, 1];
  const top = rows.map(([px, out, a, b], i) => across.map((u, k) => ({ p: onSkin(px + (i === 3 && (k === 1 || k === 2) ? 14 : 0), lerp(a, b, u), out * (k === 0 || k === 3 ? 0.55 : 1) - (i === 0 ? 0.001 : 0)), w })));
  const under = rows.map(([px, , a, b], i) => across.map((u, k) => ({ p: onSkin(px + (i === 3 && (k === 1 || k === 2) ? 8 : 0), lerp(a, b, u), -0.004), w })));
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) {
      m.face([top[i][k], top[i + 1][k], top[i + 1][k + 1], top[i][k + 1]], "cheek");
      m.face([under[i][k + 1], under[i + 1][k + 1], under[i + 1][k], under[i][k]], "gill");
    }
    m.face([under[i][0], under[i + 1][0], top[i + 1][0], top[i][0]], "cheek");
    m.face([top[i][3], top[i + 1][3], under[i + 1][3], under[i][3]], "cheek");
  }
  for (let k = 0; k < 3; k++) m.face([under[0][k], top[0][k], top[0][k + 1], under[0][k + 1]], "cheek");
  for (let k = 0; k < 3; k++) m.face([top[3][k], under[3][k], under[3][k + 1], top[3][k + 1]], "gill");
  const thorn = (px, angle, long, drop, r = 0.0034) => {
    const root = onSkin(px, angle, 0.002);
    const tip = vec.add(root, [0.006, -drop, -long]);
    return tube([{ at: root, r, bone: "Gill.L" }, { at: vec.mix(root, tip, 0.5), r: r * 0.7, bone: "Gill.L" }, { at: tip, r: 0, bone: "Gill.L" }], { mat: "spine", sides: 4 });
  };
  return join(m, thorn(408, 95, 0.021, 0.001), thorn(350, 122, 0.012, 0.003, 0.0028), thorn(338, 137, 0.011, 0.004, 0.0026));
}

/**
 * A soft fin: rays with skin between them, a thin closed sheet. `rays` are `{ from, to }`; `held(p, share)` says what holds a point,
 * `share` of the way out; `rows` is how many lengths a ray is drawn in, dark and light in turn as its spots are.
 */
function softFin(rays, { rows = 3, thick = 0.0024, held, wide = 0.0044 }) {
  const m = sheet();
  const middle = rays.map((r) => vec.mix(r.from, r.to, 0.5));
  const face = vec.unit(vec.cross(vec.sub(middle.at(-1), middle[0]), vec.sub(rays[rays.length >> 1].to, rays[rays.length >> 1].from)));
  const columns = rays.flatMap(({ from, to }, i) => {
    const out = vec.unit(vec.sub(to, from));
    let over = vec.unit(vec.cross(out, face));
    if (vec.dot(over, vec.sub(middle.at(-1), middle[0])) > 0) over = vec.mul(over, -1);
    // Every other ray stands a little to one side, so the light finds the folds.
    const fold = (i % 2 ? 1 : -1) * thick * 0.22;
    return [1, -1].map((s) => Array.from({ length: rows + 1 }, (_, k) => {
      const v = k / rows;
      const p = vec.add(vec.mix(from, to, v), vec.mul(over, s * wide * lerp(0.4, 0.62, v)));
      const w = held(p, v);
      const half = thick * lerp(0.6, 0.3, v);
      return [1, -1].map((f) => ({ p: vec.add(p, vec.mul(face, f * half + fold * v)), w }));
    }));
  });
  // Which way the columns run decides which way each face looks.
  const [a, b] = [columns[0][0][0].p, columns.at(-1)[0][0].p];
  const flips = vec.dot(vec.cross(vec.sub(b, a), vec.sub(rays[0].to, rays[0].from)), face) < 0;
  const quad = (p, q, r, s, mat) => m.face(flips ? [s, r, q, p] : [p, q, r, s], mat);
  for (let c = 0; c + 1 < columns.length; c++)
    for (let k = 0; k < rows; k++) {
      const [l, r] = [columns[c], columns[c + 1]];
      const mat = c % 2 ? "fin" : k % 2 ? "ray" : "blotch";
      quad(l[k][0], r[k][0], r[k + 1][0], l[k + 1][0], mat);
      quad(r[k][1], l[k][1], l[k + 1][1], r[k + 1][1], mat);
      if (k === rows - 1) quad(l[rows][0], r[rows][0], r[rows][1], l[rows][1], mat);
      if (k === 0) quad(r[0][0], l[0][0], l[0][1], r[0][1], mat);
    }
  for (let k = 0; k < rows; k++) {
    const [l, r] = [columns[0], columns.at(-1)];
    quad(l[k][1], l[k][0], l[k + 1][0], l[k + 1][1], "spine");
    quad(r[k][0], r[k][1], r[k + 1][1], r[k + 1][0], "ray");
  }
  return m;
}

// The back fin's spines: where each stands on the back, and where its point is.
const SPINES = [[456, 467, 232], [478, 500, 140], [514, 562, 104], [558, 620, 116], [602, 670, 136], [648, 720, 160], [692, 764, 188], [736, 804, 218], [778, 838, 248], [818, 868, 276], [856, 893, 304]];
const TALLEST = Math.max(...SPINES.map(([px, , tip]) => profile(px)[0] - tip));

function spinyFin() {
  const m = sheet(true);
  const spines = SPINES.map(([px, tx, ty]) => {
    const top = profile(px)[0];
    const [from, to] = [at(px, top + 14), at(tx, ty)];
    const tall = (top - ty) / TALLEST;
    // The point goes with the fin's own bones, the foot with the back.
    const held = (v) => {
      const z = vec.mix(from, to, v)[2];
      const share = v * tall * Math.min(1, (900 - px) / 120);
      const rear = smooth((Z(500) - z) / (Z(500) - Z(800)));
      return [...along(z).map(([b, w]) => [b, w * (1 - share)]), ["FinFront", share * (1 - rear)], ["FinRear", share * rear]].filter(([, w]) => w > 0.003);
    };
    return { on: (v) => ({ p: vec.mix(from, to, v), w: held(v) }) };
  });
  const mid = (a, b, t) => {
    const sum = new Map();
    for (const [q, k] of [[a, 1 - t], [b, t]]) for (const [n, w] of q.w) sum.set(n, (sum.get(n) ?? 0) + w * k);
    return { p: vec.mix(a.p, b.p, t), w: [...sum] };
  };
  const HALF = 0.0011;
  const off = (c, s) => ({ p: [c.p[0] + s * HALF, c.p[1], c.p[2]], w: c.w });
  /** A flat piece seen from both sides, its corners going up the front, along the top and down behind. */
  const piece = (corners, mat) => {
    m.face(corners.map((c) => off(c, 1)), mat);
    m.face([...corners].reverse().map((c) => off(c, -1)), mat);
  };
  // The skin leaves each spine near its point and meets the next one lower down: a saw's edge. Dark spots in rows between.
  const HIGH = 0.9;
  const LOW = 0.62;
  for (let i = 0; i + 1 < spines.length; i++) {
    const [f, r] = [spines[i], spines[i + 1]];
    const rows = i < 1 ? 1 : i < 6 ? 3 : 2;
    const high = i === spines.length - 2 ? 0.95 : HIGH;
    const low = i === 0 ? 0.5 : i === spines.length - 2 ? 0.8 : LOW;
    const cut = (k) => [f.on(lerp(0, high, k / rows)), r.on(lerp(0, low, k / rows))];
    for (let k = 0; k < rows; k++) {
      const [[a, d], [b, c]] = [cut(k), cut(k + 1)];
      const grid = (u, v) => mid(mid(a, d, u), mid(b, c, u), v);
      const [n, e, s, w] = [grid(0.5, 0.74), grid(0.76, 0.5), grid(0.5, 0.26), grid(0.24, 0.5)];
      piece([w, n, e, s], "blotch");
      piece([a, b, n, w], "fin");
      piece([b, c, e, n], "fin");
      piece([c, d, s, e], "fin");
      piece([d, a, w, s], "fin");
    }
    const [e0, e1] = cut(rows);
    m.face([off(e0, 1), off(e0, -1), off(e1, -1), off(e1, 1)], "fin");
  }
  const thorns = spines.map((s, i) => {
    const r = i === 0 ? 0.0021 : 0.0027;
    return tube([0, 0.55, 0.86, 1].map((v, k) => ({ at: s.on(v).p, r: r * [1.1, 0.95, 0.7, 0][k], bone: s.on(v).w })), { mat: "spine", sides: 4, up: [1, 0, 0] });
  });
  return join(m, thorns);
}

/** The fins in the middle: the back's soft part, which grows out of the last spine, the tail and the one behind the vent. */
function middleFins() {
  const ray = ([bx, by, tx, ty]) => ({ from: at(bx, by), to: at(tx, ty) });
  const held = (p) => along(p[2]);
  const soft = [[858, 400, 893, 312], [888, 406, 936, 300], [920, 414, 982, 292], [950, 424, 1022, 304], [980, 434, 1052, 334], [1008, 442, 1072, 374], [1036, 448, 1082, 418]];
  const tail = [[1196, 446, 1392, 330], [1200, 456, 1408, 366], [1203, 466, 1392, 408], [1205, 477, 1366, 448], [1206, 488, 1352, 482], [1205, 500, 1366, 518], [1203, 511, 1392, 556], [1200, 521, 1408, 592], [1196, 531, 1392, 622]];
  const vent = [[866, 586, 944, 672], [900, 580, 996, 676], [936, 570, 1034, 658], [972, 560, 1056, 626], [1006, 550, 1064, 590]];
  return join(softFin(soft.map(ray), { held }), softFin(tail.map(ray), { held, rows: 4 }), softFin(vent.map(ray), { held }));
}

/** The paired fins on the left: the breast's fan behind the gill cover, and the belly's, well forward. */
function pairedFins() {
  const [root, elbow] = [BONES["Breast.L"].at, BONES["BreastTip.L"].at];
  const fan = [];
  for (let i = 0; i < 7; i++) {
    const u = i / 6 - 0.5;
    const long = 0.071 * (1 - 0.75 * u * u) * (1 - 0.1 * u);
    const angle = (-6 - u * 74) * (Math.PI / 180);
    // It stands out and back, its upper rays the higher.
    const way = vec.unit([0.74 * Math.cos(angle), -Math.sin(angle) * -1, -0.67 * Math.cos(angle)]);
    const from = vec.add(root, [-0.004, -u * 0.019, 0.002]);
    fan.push({ from, to: vec.add(from, vec.mul(way, long)) });
  }
  const reach = vec.len(vec.sub(elbow, root));
  const breast = softFin(fan, {
    held: (p) => {
      const k = smooth((vec.len(vec.sub(p, root)) - reach * 0.5) / reach);
      return k < 0.004 ? [["Breast.L", 1]] : k > 0.996 ? [["BreastTip.L", 1]] : [["Breast.L", 1 - k], ["BreastTip.L", k]];
    },
  });
  const [bx, , bz] = BONES["Belly.L"].at;
  const rays = [[0.008, 0.033, 0, -0.018], [0.004, 0.0365, 0.0012, -0.032], [0, 0.0365, 0.006, -0.043], [-0.004, 0.033, 0.0135, -0.047], [-0.008, 0.027, 0.0225, -0.045]].map(([dz, dx, y, tz]) => ({ from: [bx, BELLY + 0.006, bz + dz], to: [bx + dx, y + 0.0013, bz + tz] }));
  const belly = softFin(rays, { held: () => [["Belly.L", 1]] });
  return join(breast, belly);
}

// ---- Swimming ----

/** Tail strokes in the loop, there and back each, and how long one takes. */
const STROKES = 2;
const STROKE = 0.8;
const SWIM = STROKES * STROKE;

/**
 * How far aside the middle of the body is at `z`, `s` strokes in, in metres. The wave runs back from the nose, one
 * of it on the body at a time. As in a saithe swimming steadily it is small at the head, least behind the gills, and largest at the
 * tail, and here a little smaller all along, since the ruffe is a calm fish.
 */
function aside(z, s) {
  const u = (NOSE - z) / LENGTH;
  const size = LENGTH * 0.86 * (0.02 - 0.0825 * u + 0.1625 * u * u);
  return size * Math.sin((s - u) * Math.PI * 2);
}
/** The ends of each bone along the body, from the front. */
const ENDS = { Head: [NOSE, 0.118], Trunk: [0.118, 0.034], Spine: [0.034, -0.032], Loin: [-0.032, -0.092], Stalk: [-0.092, -0.15], Tail: [-0.15, -NOSE] };

const about = (axis, by) => new Quaternion().setFromAxisAngle(new Vector3(...axis).normalize(), (by * Math.PI) / 180);

// A breast fin through its stroke: how far it is swept back from its rest, how far its blade is laid flat, and how far
// its edge trails. It pushes back broad and comes ahead flat and slowly.
const SCULL = keyed([[0, [-14, 0, 0]], [0.16, [2, -8, -14]], [0.36, [24, 0, -5]], [0.5, [26, 22, 5]], [0.72, [6, 34, 13]], [0.9, [-12, 14, 7]]], 1);
/** The gill covers: quickly open, slowly shut. */
const GASP = keyed([[0, 0], [0.34, 1], [0.48, 0.92], [0.85, 0]], 1);
/** The back fin: up, sinking slowly, and up again. */
const SINK = keyed([[0, 0], [0.14, 0], [0.52, 1], [0.62, 1], [0.9, 0]], 1);

function swimming(p, t) {
  const s = t / STROKE;
  const yaw = Object.fromEntries(Object.entries(ENDS).map(([n, [f, b]]) => [n, (Math.atan2(aside(f, s) - aside(b, s), f - b) * 180) / Math.PI]));
  const turn = {};
  for (const n of Object.keys(ENDS)) turn[n] = [0, yaw[n] - (BONES[n].parent ? yaw[BONES[n].parent] : 0), 0];
  // The tail fin gives, so it bends less at its root than the wave would have it.
  turn.Tail[1] *= 0.72;
  // It leans a little against each stroke of the tail.
  turn.Trunk[2] = 1.1 * Math.sin((s - 0.9) * Math.PI * 2);
  turn.Head[2] = -turn.Trunk[2] * 0.7;
  const sink = SINK(p);
  const late = SINK(p - 0.05);
  const z = BONES.Trunk.at[2];
  for (const [side, x, when] of [["L", 1, 0.1], ["R", -1, 0.6]]) {
    const [back, flat, trail] = SCULL(p - when);
    const out = [x * 0.74, -0.08, -0.67];
    turn[`Breast.${side}`] = about([0, 1, 0], x * back).multiply(about(out, x * -flat));
    turn[`BreastTip.${side}`] = about([0, 1, 0], x * trail);
    turn[`Gill.${side}`] = [0, x * -9 * GASP(2 * p - 0.2), 0];
    // The belly fins hang loose and give a little with each stroke.
    turn[`Belly.${side}`] = [0, 0, x * (3 + 2.5 * wave(s, 0.3 + (x > 0 ? 0 : 0.5)))];
  }
  return {
    move: { Trunk: [aside(z, s), 0.0012 * wave(p, 0.3), 0], FinFront: [0, -0.013 * sink, -0.024 * sink], FinRear: [0, -0.012 * late, -0.022 * late] },
    turn,
  };
}

export default async function ruffe() {
  const rig = makeRig(BONES);
  const left = join(eye(), gill(), pairedFins());
  const mesh = join(trunk(), spinyFin(), middleFins(), left, mirrored(left));
  return animalDocument({ mesh, rig, colours: COLOURS, clips: [clip(rig, {}, { name: "Swim", seconds: SWIM, pose: swimming })] });
}
