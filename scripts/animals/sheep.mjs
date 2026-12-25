// The old Estonian sheep, a ewe of the Kihnu kind: a shaggy barrel of long wool that hangs in points, thin bare
// legs set well in under it, a narrow bare face carried forward, ears straight out to the sides, a short thin tail.
// 0.75 m to the top of its head, 0.62 m to the withers.

import { animalDocument } from "./kit/glb.mjs";
import { between, clip, gait, keyed, wave } from "./kit/motion.mjs";
import { makeRig } from "./kit/rig.mjs";
import { ball, bead, body, both, join, leaf, limb, mirrored, tube, vec } from "./kit/shape.mjs";

// The coat. A flock has white, grey, brown and black sheep together: change the three wools, and the skin with them.
const COLOURS = { wool: "#cfc9bc", light: "#ddd8cc", shade: "#b9b2a4", skin: "#a1978a", dark: "#2f2925", eye: "#15110f" };

const pair = (name, parent, [x, y, z]) => ({
  [`${name}.L`]: { parent: parent.replace("*", "L"), at: [x, y, z] },
  [`${name}.R`]: { parent: parent.replace("*", "R"), at: [-x, y, z] },
});

const BONES = {
  Hips: { parent: null, at: [0, 0.48, -0.23] },
  Spine: { parent: "Hips", at: [0, 0.49, -0.1] },
  Chest: { parent: "Spine", at: [0, 0.47, 0.08] },
  // The long wool along the belly and on the breast, which swings after the body.
  Fleece: { parent: "Spine", at: [0, 0.42, -0.05] },
  Ruff: { parent: "Chest", at: [0, 0.47, 0.24] },
  Neck: { parent: "Chest", at: [0, 0.51, 0.25] },
  Head: { parent: "Neck", at: [0, 0.655, 0.403] },
  Jaw: { parent: "Head", at: [0, 0.64, 0.453] },
  ...pair("Ear", "Head", [0.04, 0.695, 0.418]),
  Tail: { parent: "Hips", at: [0, 0.525, -0.38] },
  TailTip: { parent: "Tail", at: [0, 0.43, -0.437] },
  ...pair("Shoulder", "Chest", [0.06, 0.54, 0.11]),
  ...pair("Arm", "Shoulder.*", [0.075, 0.43, 0.165]),
  ...pair("Forearm", "Arm.*", [0.078, 0.325, 0.088]),
  ...pair("Cannon", "Forearm.*", [0.074, 0.175, 0.12]),
  ...pair("Hoof", "Cannon.*", [0.074, 0.06, 0.116]),
  ...pair("Thigh", "Hips", [0.07, 0.47, -0.215]),
  ...pair("Shin", "Thigh.*", [0.09, 0.325, -0.15]),
  ...pair("Hock", "Shin.*", [0.08, 0.205, -0.3]),
  ...pair("HindHoof", "Hock.*", [0.078, 0.06, -0.275]),
};
const at = (n) => BONES[n].at;

const LEGS = Object.fromEntries(["L", "R"].flatMap((s) => [
  [`F${s}`, { upper: `Arm.${s}`, lower: `Forearm.${s}`, ankle: `Cannon.${s}`, foot: `Hoof.${s}`, bend: -1 }],
  [`H${s}`, { upper: `Thigh.${s}`, lower: `Shin.${s}`, ankle: `Hock.${s}`, foot: `HindHoof.${s}`, bend: 1 }],
]));

/** A number from 0 to 1 that looks like chance but is always the same for `n`. */
const chance = (n) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};
/** One of the three wools, mostly the middle one. */
const wools = (n) => ["wool", "light", "wool", "shade", "wool", "light"][Math.floor(chance(n) * 6)];

const wool = { mat: "wool" };
// The fleece under its locks: one closed trunk, from which the bare legs come out.
const NAPE = [[0, 0.485, 0.225], [0, 0.628, 0.363]];
const TRUNK = [
  ball("Hips", [0, 0.445, -0.245], [0.158, 0.158, 0.15], { ...wool, k: 0.06 }),
  ball("Spine", [0, 0.434, -0.05], [0.178, 0.182, 0.23], { ...wool, k: 0.06 }),
  ball("Chest", [0, 0.445, 0.135], [0.156, 0.178, 0.17], { ...wool, k: 0.06 }),
  ball("Chest", [0, 0.4, 0.258], [0.122, 0.138, 0.11], { ...wool, k: 0.05 }),
  limb("Neck", ...NAPE, 0.146, 0.09, { ...wool, k: 0.05 }),
  ...both(ball("Thigh.L", [0.085, 0.36, -0.255], [0.074, 0.125, 0.1], { ...wool, turn: [12, 0, 0], k: 0.05 })),
];

const skin = { mat: "skin" };
const HEAD = [
  ball("Head", [0, 0.682, 0.43], [0.05, 0.054, 0.06], { ...skin, k: 0.02 }),
  // The straight narrow face, a little deeper at the cheeks, blunt at the lips.
  limb("Head", [0, 0.672, 0.454], [0, 0.59, 0.539], 0.046, 0.032, { ...skin, k: 0.02 }),
  ...both(ball("Head", [0.022, 0.64, 0.442], [0.027, 0.048, 0.04], { ...skin, turn: [40, 0, 0], k: 0.015 })),
  // The brow over the eyes.
  ...both(ball("Head", [0.035, 0.692, 0.458], [0.016, 0.014, 0.024], { ...skin, turn: [38, 0, 0], k: 0.01 })),
];
const JAW = [limb("Jaw", [0, 0.625, 0.446], [0, 0.565, 0.512], 0.036, 0.0225, { ...skin, k: 0.01 })];

/** Where a line from `from` along `way` leaves a mesh: the place, the way the skin faces, and what holds it. */
function outOf({ vertices, faces }, from, way) {
  let best = null;
  for (const f of faces) {
    const [a, b, c] = f.v.map((i) => vertices[i]);
    const [e1, e2] = [vec.sub(b.p, a.p), vec.sub(c.p, a.p)];
    const h = vec.cross(way, e2);
    const det = vec.dot(e1, h);
    if (Math.abs(det) < 1e-12) continue;
    const s = vec.sub(from, a.p);
    const u = vec.dot(s, h) / det;
    const q = vec.cross(s, e1);
    const v = vec.dot(way, q) / det;
    const t = vec.dot(e2, q) / det;
    if (u < 0 || v < 0 || u + v > 1 || t < 0 || (best && best.t > t)) continue;
    const sum = new Map();
    for (const [p, share] of [[a, 1 - u - v], [b, u], [c, v]]) for (const [n, w] of p.weights) sum.set(n, (sum.get(n) ?? 0) + w * share);
    best = { t, p: vec.add(from, vec.mul(way, t)), n: vec.unit(vec.cross(e1, e2)), weights: [...sum] };
  }
  return best;
}

/** What holds a point: its skin's bones, and `by`, 0 to 1, the bone that swings the loose wool. */
const loose = (weights, bone, by) => (bone && by > 0 ? [...weights.map(([n, w]) => [n, w * (1 - by)]), [bone, by * weights.reduce((s, [, w]) => s + w, 0)]] : weights);

/** The middle of the trunk at `z`, from which its skin is found. */
const core = (z) => (z > 0.22 ? vec.mix(...NAPE, Math.min(1.1, (z - 0.22) / 0.165)) : [0, 0.44, Math.max(-0.24, z)]);

/**
 * A lock of wool: a broad tongue that comes out of the fleece at `spot`, follows the skin along `down` and ends in a
 * blunt point. `long` and `wide` in metres, `thick` how far its ridge stands out, `lift` its tip, `curl` how far that
 * leans aside, `hang` from 0, close to the skin, to 1, straight along `down`. `swing` is the bone its loose end follows.
 */
function lock(trunk, spot, down, { long, wide, thick, lift, curl, hang, swing, mat }) {
  const side = vec.unit(vec.cross(down, spot.n));
  const on = (along, across, out, by) => {
    const free = vec.add(spot.p, vec.add(vec.mul(down, along * long), vec.mul(side, across * wide)));
    const c = core(free[2]);
    const skin = outOf(trunk, c, vec.unit(vec.sub(free, c))) ?? { p: free, n: spot.n, weights: spot.weights };
    const share = Math.max(0, along) * hang;
    // Each point is held as the skin under it is, so the fleece doesn't come through its locks as it bends.
    return { p: vec.add(vec.mix(skin.p, free, share), vec.mul(vec.unit(vec.mix(skin.n, spot.n, share)), out)), weights: loose(hang > 0.4 ? spot.weights : skin.weights, swing, by * 0.9) };
  };
  const points = [
    on(-0.1, 0, -0.004, 0), on(0.25, -1, -0.002, 0.1), on(0.75, -0.62 + curl * 0.5, lift * 0.5, 0.6), on(1, curl, lift, 1),
    on(0.75, 0.62 + curl * 0.5, lift * 0.5, 0.6), on(0.25, 1, -0.002, 0.1), on(0.5, curl * 0.4, thick, 0.4),
  ];
  const vertices = [];
  const faces = [[1, 0, 6], [2, 1, 6], [3, 2, 6], [4, 3, 6], [5, 4, 6], [0, 5, 6], [5, 1, 4], [4, 1, 2], [4, 2, 3]].map((f) => {
    const n = vec.unit(vec.cross(vec.sub(points[f[1]].p, points[f[0]].p), vec.sub(points[f[2]].p, points[f[0]].p)));
    return { v: f.map((i) => vertices.push({ ...points[i], n }) - 1), mat };
  });
  return { vertices, faces };
}

/** Cuts every edge longer than `most` metres in two, so that the skin bends evenly and its locks stay on it. */
function finer({ vertices, faces }, most) {
  const points = [...vertices];
  const out = [];
  for (const f of faces) {
    // Its three corners, and between them the middles of the long edges.
    const ring = f.v.flatMap((i, e) => {
      const [a, b] = [points[i], points[f.v[(e + 1) % 3]]];
      if (vec.len(vec.sub(a.p, b.p)) <= most) return [{ i }];
      const sum = new Map();
      for (const [n, w] of [...a.weights, ...b.weights]) sum.set(n, (sum.get(n) ?? 0) + w / 2);
      return [{ i }, { i: points.push({ p: vec.mix(a.p, b.p, 0.5), n: a.n, weights: [...sum] }) - 1, cut: true }];
    });
    const add = (...v) => out.push({ v: v.map((c) => c.i), mat: f.mat });
    const cuts = ring.filter((c) => c.cut).length;
    if (cuts === 3) {
      add(ring[1], ring[3], ring[5]);
      for (const k of [0, 2, 4]) add(ring[k], ring[k + 1], ring[(k + 5) % 6]);
    } else if (cuts) {
      // From a middle, so that no piece is flat.
      const from = ring.findIndex((c) => c.cut);
      const turned = [...ring.slice(from), ...ring.slice(0, from)];
      for (let k = 1; k + 1 < turned.length; k++) add(turned[0], turned[k], turned[k + 1]);
    } else add(...ring);
  }
  return { vertices: points, faces: out };
}

/** Ties the neck's wool to the neck only from its root on, so that a turned head leaves the shoulders where they are. */
function collared(trunk) {
  const [root, end] = NAPE;
  const line = vec.sub(end, root);
  for (const v of trunk.vertices) {
    const held = v.weights.reduce((s, [, w]) => s + w, 0);
    const neck = v.weights.find(([n]) => n === "Neck");
    if (!neck) continue;
    const by = held * between(vec.dot(vec.sub(v.p, root), line) / vec.dot(line, line), 0.05, 0.85);
    const rest = held - neck[1];
    const others = rest > 1e-6 ? v.weights.filter(([n]) => n !== "Neck").map(([n, w]) => [n, (w / rest) * (held - by)]) : [["Chest", held - by]];
    v.weights = [...others, ["Neck", by]].filter(([, w]) => w > 1e-4);
  }
  return trunk;
}

/** The locks of the fleece, row by row over the trunk, no two alike and each side its own. */
function locks(trunk) {
  const out = [];
  let n = 0;
  const RAD = Math.PI / 180;
  const put = (from, way, fall, { long, wide, hang = 0, swing, lift = 0.008 }) => {
    n += 1;
    const spot = outOf(trunk, from, vec.unit(way));
    if (!spot) return;
    const by = (k, spread) => 1 + (chance(n * 7 + k) - 0.5) * spread;
    const g = vec.unit(vec.add(fall, [0, 0, (chance(n * 5) - 0.5) * 0.5]));
    const along = vec.unit(vec.sub(g, vec.mul(spot.n, vec.dot(g, spot.n))));
    // Wool on the flank lies along the skin, wool under the belly hangs.
    const down = vec.unit(vec.mix(along, g, hang));
    // Hanging locks turn their flat side out.
    if (hang > 0.4) spot.n = vec.unit(vec.mix(spot.n, vec.unit([spot.p[0], 0, spot.p[2] < -0.25 ? -0.1 : 0]), hang));
    out.push(lock(trunk, spot, down, { hang, swing, mat: wools(n * 3.3), long: long * by(1, hang > 0.4 ? 0.55 : 0.8), wide: wide * by(2, 0.5), thick: 0.02 * by(3, 0.7), lift: lift * by(4, 2), curl: (chance(n * 3 + 9) - 0.5) * 1.2 }));
  };
  for (const s of [1, -1]) {
    // Around the barrel, from beside the backbone down to the belly.
    const ROWS = [
      { a: 12, long: 0.13, wide: 0.056, lift: 0.004 }, { a: 40, long: 0.15, wide: 0.052 }, { a: 64, long: 0.16, wide: 0.05 },
      { a: 88, long: 0.16, wide: 0.05, hang: 0.1 }, { a: 112, long: 0.16, wide: 0.048, hang: 0.5, swing: "Fleece" },
      { a: 138, long: 0.15, wide: 0.048, hang: 0.85, swing: "Fleece" }, { a: 162, long: 0.13, wide: 0.042, hang: 0.9, swing: "Fleece" },
    ];
    // The longest wool hangs from the middle of the belly, and is short where the legs come out of it.
    const hanging = (r, z) => (r < 4 ? 1 : 0.98 - 2.4 * Math.max(0, Math.abs(z + 0.05) - 0.06));
    ROWS.forEach((row, r) => {
      const count = 6;
      for (let i = 0; i < count; i++) {
        const z = -0.26 + (0.5 * (i + (r % 2 ? 0.5 : 0) + (chance(n + 0.3) - 0.5) * 0.6)) / (count - 0.5);
        const a = (row.a + (chance(n + 0.6) - 0.5) * 16) * RAD;
        put(core(Math.min(z, 0.22)), [s * Math.sin(a), Math.cos(a), 0], [s * 0.3, -1, r ? -0.25 : -0.7], { ...row, long: row.long * hanging(r, z) });
      }
    });
    // The rump and the back of the thighs.
    for (const [x, y, long] of [[0.25, 0.75, 0.11], [0.8, 0.45, 0.13], [0.35, 0.15, 0.13], [0.95, 0, 0.14], [0.45, -0.45, 0.13], [0.9, -0.55, 0.12], [0.6, -1, 0.15], [0.95, -1.15, 0.13], [0.06, 0.4, 0.12], [0.06, -0.2, 0.12]])
      put([0, 0.45, -0.24], [s * x, y, -0.85], [s * 0.1, -1, -0.12], { long, wide: 0.05, hang: y < -0.4 ? 0.7 : 0.25 });
    // The breast and the neck.
    for (const [x, y, z, long] of [[0.3, -0.25, 1, 0.13], [0.8, -0.1, 0.9, 0.13], [0.3, -0.75, 0.75, 0.12], [0.85, -0.6, 0.7, 0.13]])
      put([0, 0.44, 0.2], [s * x, y, z], [0, -1, 0.05], { long, wide: 0.046, hang: 0.4, swing: "Ruff" });
    for (const [k, a, long] of [[0.12, 38, 0.13], [0.05, 68, 0.15], [0.15, 98, 0.15], [0.45, 35, 0.11], [0.5, 90, 0.12], [0.5, 145, 0.12], [0.72, 45, 0.1], [0.72, 118, 0.11], [0.95, 15, 0.09], [0.95, 62, 0.1], [0.95, 108, 0.1], [0.95, 155, 0.1]])
      put(vec.mix(...NAPE, k), vec.add([s * Math.sin(a * RAD), 0, 0], vec.mul([0, 0.76, -0.64], Math.cos(a * RAD))), [s * 0.1, -0.8, -0.5], { long, wide: 0.042, hang: 0.15 });
  }
  // The forelock on the poll, between the ears.
  for (const [x, to, wide, low] of [[0.004, 0.012, 0.022, 0], [0.026, 0.034, 0.02, 0.014], [-0.024, -0.03, 0.021, 0.009]])
    out.push(tube([
      { at: [x, 0.7, 0.385], r: [wide, 0.02], bone: "Head" },
      { at: [x * 1.1, 0.737 - low, 0.424], r: [wide, 0.014], bone: "Head" },
      { at: [to, 0.722 - low, 0.468], r: 0, bone: "Head" },
    ], { mat: x ? "wool" : "light", sides: 5 }));
  return out;
}

/** A leg's bare part and its cloven hoof, on the left. `line` is its middle, `[place, radii, bone]` from the top down. */
function shank(line, foot, hoof) {
  const rings = line.map(([p, r, bone]) => ({ at: p, r, bone }));
  const leg = tube(rings, { mat: "skin", sides: 6, up: [0, 0, 1] });
  const [x, , z] = hoof;
  const claw = (side) => {
    const mesh = tube([
      { at: [x + side * 0.012, 0.05, z], r: [0.0125, 0.0195], bone: foot },
      { at: [x + side * 0.0145, 0.0, z + 0.013], r: [0.0145, 0.026], bone: foot },
    ], { mat: "dark", sides: 5, up: [0, 0, 1] });
    // The sole is flat.
    for (const v of mesh.vertices) if (v.p[1] < 0.02) v.p[1] = 0;
    return mesh;
  };
  return join(leg, claw(1), claw(-1));
}
const half = (a, b) => [[a, 0.5], [b, 0.5]];

function legs() {
  const [elbow, knee, fet] = [at("Forearm.L"), at("Cannon.L"), at("Hoof.L")];
  const front = shank([
    [vec.mix(at("Arm.L"), elbow, 0.5), [0.035, 0.05], "Arm.L"],
    [elbow, [0.036, 0.046], half("Arm.L", "Forearm.L")],
    [vec.mix(elbow, knee, 0.5), [0.026, 0.031], "Forearm.L"],
    [vec.mix(elbow, knee, 0.88), [0.0235, 0.025], "Forearm.L"],
    [vec.add(knee, [0, -0.005, 0.002]), [0.024, 0.026], half("Forearm.L", "Cannon.L")],
    [vec.mix(knee, fet, 0.32), [0.0175, 0.0195], "Cannon.L"],
    [vec.mix(knee, fet, 0.75), [0.0175, 0.0195], "Cannon.L"],
    [fet, [0.0215, 0.024], half("Cannon.L", "Hoof.L")],
    [vec.add(fet, [0, -0.024, 0.013]), [0.0205, 0.021], "Hoof.L"],
  ], "Hoof.L", [fet[0], 0, fet[2] + 0.014]);
  const [stifle, hock, heel] = [at("Shin.L"), at("Hock.L"), at("HindHoof.L")];
  const hind = shank([
    [vec.mix(stifle, hock, 0.15), [0.04, 0.056], "Shin.L"],
    [vec.mix(stifle, hock, 0.6), [0.028, 0.036], "Shin.L"],
    [vec.mix(stifle, hock, 0.9), [0.0215, 0.029], "Shin.L"],
    [vec.add(hock, [0, -0.018, 0.004]), [0.022, 0.029], half("Shin.L", "Hock.L")],
    [vec.mix(hock, heel, 0.4), [0.0175, 0.021], "Hock.L"],
    [vec.mix(hock, heel, 0.78), [0.0175, 0.02], "Hock.L"],
    [heel, [0.0215, 0.024], half("Hock.L", "HindHoof.L")],
    [vec.add(heel, [0, -0.024, 0.013]), [0.0205, 0.021], "HindHoof.L"],
  ], "HindHoof.L", [heel[0], 0, heel[2] + 0.014]);
  return join(front, hind);
}

/** An ear, a leaf straight out to the side and a little down, open ahead. */
function ear() {
  const bone = "Ear.L";
  return leaf([
    { at: [0.03, 0.694, 0.418], w: 0.012, bone: "Head" },
    { at: [0.064, 0.695, 0.419], w: 0.02, bone },
    { at: [0.106, 0.691, 0.412], w: 0.031, bone },
    { at: [0.146, 0.681, 0.403], w: 0.026, bone },
    { at: [0.18, 0.668, 0.394], w: 0.005, bone },
  ], { face: [0.2, 0.25, 0.95], thick: 0.016, bend: 0.012, mat: "skin" });
}

function tail() {
  return tube([
    { at: [0, 0.53, -0.36], r: 0.024, bone: "Tail" },
    { at: [0, 0.5, -0.415], r: 0.021, bone: "Tail" },
    { at: at("TailTip"), r: 0.017, bone: half("Tail", "TailTip") },
    { at: [0, 0.37, -0.436], r: 0.015, bone: "TailTip" },
    { at: [0, 0.325, -0.432], r: 0, bone: "TailTip" },
  ], { mat: "wool", sides: 5, up: [0, 0, 1] });
}

/** The same on the left and on the right. */
const two = (name, l, r = l) => ({ [`${name}.L`]: l, [`${name}.R`]: r });
const STAND = Object.fromEntries(Object.entries(LEGS).map(([n, l]) => [n, { at: at(l.foot) }]));

/** Ribs that fill by `by`, a share of their size, with the neck and the shoulders kept as they are. */
const breath = (by) => ({ Spine: 1 + by, Neck: 1 / (1 + by), ...two("Shoulder", 1 / (1 + by)) });

/** Stands and chews, looks round to its left and back, flicks an ear, leans from one side to the other. Its first frame is the rest pose. */
function idling(rig) {
  const S = 6;
  // The head's nod and turn. It stops chewing while it looks.
  const look = keyed([[0, [0, 0]], [1.5, [0, 0]], [2.05, [-5, 40]], [2.4, [-4, 44]], [3.5, [-3, 42]], [4.2, [3, -4]], [4.8, [1, -2]], [5.5, [0, 0]]], S);
  const chewing = keyed([[0, 0], [0.25, 1], [1.45, 1], [1.7, 0], [2.7, 0], [2.9, 1], [3.4, 1], [3.6, 0], [4.3, 0], [4.5, 1], [5.6, 1], [6, 0]]);
  const weight = keyed([[0, 0], [1.3, 1], [2.9, 0.8], [4.2, -0.9], [5.1, -0.7], [5.9, 0]], S);
  const flickR = keyed([[0, 0], [0.8, 0], [0.88, 1], [1.02, -0.2], [1.12, 0.8], [1.35, 0]], S);
  const flickL = keyed([[0, 0], [3.0, 0], [3.08, 1], [3.24, 0], [4.7, 0], [4.78, 0.8], [4.9, -0.1], [5, 0.5], [5.2, 0]], S);
  const swish = keyed([[0, 0], [3.7, 0], [3.85, 1], [4.05, -0.9], [4.25, 0.6], [4.6, 0]], S);
  const lungs = keyed([[0, 0], [0.42, 1], [0.5, 1]], 1);
  return clip(rig, LEGS, {
    name: "Idle", seconds: S,
    pose: (p, t) => {
      const [nod, yaw] = look(t);
      const [, follow] = look(t - 0.14);
      const [w, late] = [weight(t), weight(t - 0.3)];
      const b = lungs((p * 3) % 1);
      // The jaw goes round, down on one side and up on the other.
      const c = chewing(t);
      const round = t * Math.PI * 2 * 1.5;
      return {
        size: breath(0.02 * b),
        move: { Hips: [0.013 * w, -0.004 * Math.abs(w) - 0.002 * b, 0.005 * late] },
        turn: {
          Hips: [0, -1 * w, -2 * w], Spine: [0, 0.6 * w, 1.2 * w], Chest: [0.6 * b, 0.08 * follow, 1.2 * late],
          Neck: [nod * 0.6 - 0.8 * b, follow * 0.4, 0], Head: [nod * 0.5 + 0.9 * c * Math.sin(round + 1), yaw * 0.56, -0.06 * yaw],
          Jaw: [c * 3.2 * (1 - Math.cos(round)), c * 5 * Math.sin(round), 0],
          "Ear.L": [0, 26 * flickL(t) - 0.12 * yaw, -16 * flickL(t) + 1.5 * c * Math.sin(round)], "Ear.R": [0, -26 * flickR(t) - 0.12 * yaw, 16 * flickR(t) - 1.5 * c * Math.sin(round)],
          Fleece: [0, 0, -3 * (w - weight(t - 0.35))], Ruff: [0, -0.1 * (yaw - follow), 0],
          Tail: [0, 0, 9 * swish(t)], TailTip: [0, 0, 16 * swish(t - 0.09)],
        },
        feet: STAND,
      };
    },
  });
}

// The walk: the hind foot of a side lands, then the front foot of that side, then the same on the other side. Each hind
// foot comes down just behind where the front one lifts.
const WALK = { seconds: 0.66, speed: 0.9, duty: 0.6, down: { HL: 0, FL: 0.21, HR: 0.5, FR: 0.71 } };

function walking(rig) {
  const { seconds, speed, duty, down } = WALK;
  const side = (l) => (l.endsWith("L") ? 1 : -1);
  // How far the long foot bone leans back from how it stands, through the step from landing to landing: under the body it
  // carries, straight as a post; in the air the knee and the hock fold and open again.
  const knee = keyed([[0, -17], [0.3, 1], [0.6, 26], [0.75, 46], [0.88, -6]], 1);
  const hock = keyed([[0, -12], [0.3, 4], [0.6, 36], [0.74, 52], [0.9, 4]], 1);
  const through = (lean) => (k, onGround) => lean(onGround ? k * duty : duty + k * (1 - duty));
  const steps = Object.fromEntries(Object.keys(LEGS).map((l) => {
    const [x, y, z] = at(LEGS[l].foot);
    const front = l[0] === "F";
    return [l, { home: [side(l) * (front ? 0.058 : 0.064), y, z], down: down[l], duty, lift: front ? 0.045 : 0.038, ahead: front ? 0.032 : 0.03, roll: [-4, 34], toe: [-y, 0.036], heel: [-y, -0.01], fold: front ? 26 : 16, ankle: through(front ? knee : hock) }];
  }));
  const feet = gait({ period: seconds, speed, steps });
  return clip(rig, LEGS, {
    name: "Walk", seconds, fps: 60, gait: { speed },
    pose: (p) => {
      // A shoulder blade slides up as its leg takes the weight, and swings with the leg.
      const blade = (l) => ({ up: 0.008 * wave(p - down[l], 0.3), swing: -11 * wave(p - down[l], -0.03) });
      const [l, r] = [blade("FL"), blade("FR")];
      return {
        move: {
          Hips: [0.007 * wave(p, 0.3), -0.016 + 0.006 * wave(p, 0.31, 2), 0], "Shoulder.L": [0, l.up, 0], "Shoulder.R": [0, r.up, 0],
          // The loose wool drops behind the body and is thrown up after it.
          Fleece: [0, 0.007 * wave(p, 0.46, 2), 0.004 * wave(p, 0.2, 2)], Ruff: [0, 0.006 * wave(p, 0.7, 2), 0],
        },
        turn: {
          Hips: [1 * wave(p, 0.08, 2), -4 * wave(p, 0), -2.2 * wave(p, 0.8)],
          Spine: [0.8 * wave(p, 0.2, 2), 3.5 * wave(p, 0.05), 1.4 * wave(p, 0.85)],
          Chest: [-1.4 * wave(p, 0.45, 2), -2.5 * wave(p, 0.25), -1.8 * wave(p, 0.02)],
          Neck: [5 + 3.2 * wave(p, 0.33, 2), 2 * wave(p, 0.32), 1 * wave(p, 0.05)],
          Head: [-2 - 1.6 * wave(p, 0.36, 2), 1.5 * wave(p, 0.4), 1 * wave(p, 0.2)],
          "Shoulder.L": [l.swing, 0, 0], "Shoulder.R": [r.swing, 0, 0],
          Fleece: [1.5 * wave(p, 0.4, 2), 0, -4.5 * wave(p, 0.42)], Ruff: [2.5 * wave(p, 0.5, 2), 0, -4 * wave(p, 0.6)],
          "Ear.L": [0, 3, -4 + 5 * wave(p, 0.5, 2)], "Ear.R": [0, -3, 4 - 5 * wave(p, 0.53, 2)],
          Tail: [-5 + 3 * wave(p, 0.3, 2), 0, 6 * wave(p, 0.45)], TailTip: [-3 + 3 * wave(p, 0.4, 2), 0, 9 * wave(p, 0.58)],
        },
        feet: feet(p),
      };
    },
  });
}

export default async function sheep() {
  const rig = makeRig(BONES);
  const trunk = collared(finer(await body(TRUNK, BONES, { cell: 0.022, triangles: 620, soft: 0.09, paint: (p) => wools(Math.round(p[0] * 40) + Math.round(p[1] * 40) * 3.7 + Math.round(p[2] * 40) * 9.1) }), 0.075));
  const left = join(
    ear(),
    bead("Head", [0.0455, 0.677, 0.466], [0.007, 0.011, 0.0125], { mat: "eye", rows: 4, sides: 6 }),
    // A nostril.
    bead("Head", [0.0165, 0.594, 0.562], [0.0055, 0.0065, 0.006], { mat: "eye", rows: 3, sides: 4 }),
    legs(),
  );
  const mesh = join(
    trunk, locks(trunk), tail(),
    await body(HEAD, BONES, { cell: 0.0085, triangles: 380, soft: 0.03 }),
    await body(JAW, BONES, { cell: 0.0085, triangles: 80, soft: 0.03 }),
    left, mirrored(left),
  );
  return animalDocument({ mesh, rig, colours: COLOURS, clips: [idling, walking].map((make) => make(rig)) });
}
