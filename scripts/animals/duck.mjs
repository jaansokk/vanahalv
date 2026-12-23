// A mallard drake, Anas platyrhynchos, afloat: a long low boat of a body with a broad flat back, a slim neck in
// an S, a steep forehead, a flat bill that widens to its end, and a short tail tipped up with black curls on it.
// It is 0.45 m from the soles of its hanging feet to its crown, and children ride on it.

import { Euler, Quaternion, Vector3 } from "three";
import { animalDocument } from "./kit/glb.mjs";
import { between, clip, keyed, lerp, wave } from "./kit/motion.mjs";
import { makeRig } from "./kit/rig.mjs";
import { ball, bead, body, both, join, leaf, limb, mirrored, tube, vec } from "./kit/shape.mjs";
import { makeTail } from "./kit/wing.mjs";

/** How high over y = 0 the water's surface cuts it, in metres, at 0.45 m high. */
export const WATERLINE = 0.11;

const COLOURS = {
  green: "#1f4a36", white: "#ece8dc", breast: "#5b3427", grey: "#b3aea3", back: "#7d6b58", covert: "#94836f", flight: "#5a4c40",
  black: "#1e1d20", blue: "#3a55a0", bill: "#c9a932", orange: "#cf6a2c", eye: "#0d0b0a", light: "#f4f1e8",
};

const tail = makeTail({
  parent: "Rump", at: [0, 0.168, -0.262], lean: 112, count: 7, length: 0.155, width: 0.042, forked: -0.24, narrow: 8, base: 0.056, arch: 24, round: 0.3, blade: 0.0045, stack: 0.0014,
  colours: { flight: "flight", under: "flight" },
});

const pair = (name, { parent, at }) => ({
  [`${name}.L`]: { parent, at },
  [`${name}.R`]: { parent: parent.replace(/\.L$/, ".R"), at: [-at[0], at[1], at[2]] },
});
const HIP = [0.066, 0.105, -0.03];
const FOOT = [0.082, 0.0582, -0.075];
const RAD = Math.PI / 180;
const BONES = {
  Body: { parent: null, at: [0, 0.12, -0.02] },
  // A rider sits on `Back`. `Shoulders` holds the back's skin and the shut wings, and spreads.
  Back: { parent: "Body", at: [0, 0.236, 0.02] },
  Shoulders: { parent: "Body", at: [0, 0.13, -0.02] },
  Chest: { parent: "Body", at: [0, 0.14, 0.13] },
  Rump: { parent: "Body", at: [0, 0.155, -0.2] },
  Neck: { parent: "Chest", at: [0, 0.215, 0.235] },
  Throat: { parent: "Neck", at: [0, 0.264, 0.222] },
  Nape: { parent: "Throat", at: [0, 0.315, 0.209] },
  Head: { parent: "Nape", at: [0, 0.366, 0.226] },
  Eyes: { parent: "Head", at: [0, 0.402, 0.285] },
  "Wing.L": { parent: "Shoulders", at: [0.082, 0.216, 0.095] },
  "Wing.R": { parent: "Shoulders", at: [-0.082, 0.216, 0.095] },
  ...tail.bones,
  ...pair("Thigh", { parent: "Body", at: HIP }),
  ...pair("Shin", { parent: "Thigh.L", at: [0.077, 0.095, -0.115] }),
  ...pair("Foot", { parent: "Shin.L", at: FOOT }),
};

/**
 * Colours what lies inside a marking, `[colour, the colours it covers, its cuts]`, and cuts the faces its edge crosses, so the edge is
 * clean. A face is cut along each line in turn, so the corners come out clean too.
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
      parts.forEach((p) => p.push(c));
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

async function torso() {
  const parts = [
    // The hull, widest at the shoulders and just over the water, narrowing and rising to the stern.
    ball("Body", [0, 0.132, 0.0], [0.122, 0.095, 0.21], { k: 0.05 }),
    ball("Body", [0, 0.145, -0.12], [0.098, 0.082, 0.17], { k: 0.06 }),
    ball("Chest", [0, 0.146, 0.19], [0.1, 0.1, 0.13], { k: 0.06 }),
    // The breast's and the flank's feathers lie over the front and the lower edge of the shut wing.
    ...both(ball("Chest", [0.072, 0.158, 0.13], [0.055, 0.055, 0.075], { k: 0.04 })),
    ...both(limb("Body", [0.092, 0.135, 0.06], [0.07, 0.135, -0.13], 0.043, 0.035, { k: 0.03 })),
    // The back is broad and flat, highest at the shoulders.
    ...both(limb("Shoulders", [0.056, 0.184, 0.11], [0.042, 0.17, -0.17], 0.043, 0.036, { k: 0.04 })),
    limb("Rump", [0, 0.152, -0.19], [0, 0.172, -0.3], 0.062, 0.03, { k: 0.05 }),
    // The neck goes up and a little back from the breast, and comes ahead again into the head.
    limb("Neck", [0, 0.195, 0.24], [0, 0.262, 0.222], 0.066, 0.043, { k: 0.05 }),
    limb("Throat", [0, 0.262, 0.222], [0, 0.315, 0.209], 0.041, 0.036, { k: 0.02 }),
    limb("Nape", [0, 0.315, 0.209], [0, 0.37, 0.222], 0.036, 0.04, { k: 0.02 }),
    ball("Head", [0, 0.3985, 0.243], [0.045, 0.0515, 0.062], { k: 0.015 }),
    // The forehead stands steep over the bill, and the cheeks are full.
    ball("Head", [0, 0.409, 0.272], [0.035, 0.037, 0.038], { k: 0.015 }),
    ball("Head", [0, 0.382, 0.266], [0.041, 0.033, 0.046], { k: 0.015 }),
  ];
  const skin = await body(parts, BONES, { cell: 0.0125, triangles: 1150, soft: 0.05, paint: () => "grey" });
  // All of the back goes flat together, also its middle.
  for (const v of skin.vertices) {
    const k = between(v.p[1], 0.17, 0.2);
    v.weights = v.weights.flatMap(([n, w]) => (n === "Body" ? [["Body", w * (1 - k)], ["Shoulders", w * k]] : [[n, w]])).filter(([, w]) => w > 1e-4)
      .reduce((sum, [n, w]) => (sum.some((h) => h[0] === n) ? sum.map((h) => (h[0] === n ? [n, h[1] + w] : h)) : [...sum, [n, w]]), []);
  }
  const ring = (p) => p[1] - 0.262 - 0.12 * (p[2] - 0.22);
  return [
    ["green", ["grey"], [(p) => ring(p) - 0.013, (p) => p[2] - 0.1]],
    ["white", ["grey"], [ring, (p) => p[2] - 0.1]],
    ["breast", ["grey"], [(p) => p[2] - 0.2 + 0.35 * (p[1] - 0.17)]],
    ["back", ["grey"], [(p) => p[1] - 0.19]],
    ["black", ["grey", "back"], [(p) => -0.215 - p[2] + 0.25 * (p[1] - 0.15)]],
    ["white", ["grey"], [(p) => -0.18 - p[2] + 0.25 * (p[1] - 0.15)]],
  ].reduce(marked, skin);
}

/** A skin through `sections`, each `{ bone, at: [[x, y, z], …] }` with its corners in the same order, closed at both ends. */
function loft(sections, mat) {
  const vertices = [];
  const faces = [];
  const middle = (pts) => vec.mul(pts.reduce((s, p) => vec.add(s, p), [0, 0, 0]), 1 / pts.length);
  const face = (corners, inside) => {
    let [a, b, c] = corners;
    let n = vec.cross(vec.sub(b, a), vec.sub(c, a));
    if (vec.len(n) < 1e-9) return;
    if (vec.dot(n, vec.sub(a, inside)) < 0) [b, c, n] = [c, b, vec.mul(n, -1)];
    faces.push({ v: [a, b, c].map((p) => vertices.push({ p, n: vec.unit(n), weights: [["Head", 1]] }) - 1), mat });
  };
  const count = sections[0].length;
  for (let i = 0; i + 1 < sections.length; i++) {
    const [s, t] = [sections[i], sections[i + 1]];
    const inside = middle([...s, ...t]);
    for (let k = 0; k < count; k++) {
      const j = (k + 1) % count;
      face([s[k], s[j], t[j]], inside);
      face([s[k], t[j], t[k]], inside);
    }
  }
  for (const [end, next] of [[sections[0], sections[1]], [sections.at(-1), sections.at(-2)]]) for (let k = 1; k + 1 < count; k++) face([end[0], end[k], end[k + 1]], middle(next));
  return { vertices, faces };
}

// The bill: `[z, ridge, edge, under, half width]`. High and narrow at the root, then flat, and widest near its end.
const BILL = [[0.29, 0.412, 0.374, 0.354, 0.028], [0.318, 0.401, 0.371, 0.352, 0.026], [0.35, 0.384, 0.365, 0.35, 0.023], [0.385, 0.372, 0.36, 0.346, 0.028], [0.415, 0.368, 0.359, 0.347, 0.034], [0.436, 0.366, 0.359, 0.349, 0.028], [0.447, 0.361, 0.357, 0.352, 0.012]];

function face() {
  const bill = loft(BILL.map(([z, top, edge, under, w]) => [[0, top, z], [w * 0.6, lerp(top, edge, 0.3), z], [w, edge, z], [w * 0.6, under, z], [-w * 0.6, under, z], [-w, edge, z], [-w * 0.6, lerp(top, edge, 0.3), z]]), "bill");
  const left = [
    bead("Eyes", [0.036, 0.405, 0.285], [0.007, 0.009, 0.009], { rows: 4, sides: 7 }),
    bead("Eyes", [0.0415, 0.409, 0.2885], 0.0026, { mat: "light", rows: 3, sides: 5 }),
  ];
  return join(bill, left, left.map(mirrored));
}

/** Where the skin is: `out` metres outside it, at `z`, `angle` degrees round from the middle of the back. */
function onSkin({ vertices, faces }) {
  const tris = faces.map((f) => f.v.map((i) => vertices[i].p));
  return (z, angle, out = 0) => {
    const [from, way] = [[0, 0.15, z], [Math.sin(angle * RAD), Math.cos(angle * RAD), 0]];
    let far = 0;
    for (const [a, b, c] of tris) {
      const [e1, e2] = [vec.sub(b, a), vec.sub(c, a)];
      const h = vec.cross(way, e2);
      const det = vec.dot(e1, h);
      if (Math.abs(det) < 1e-12) continue;
      const s = vec.sub(from, a);
      const u = vec.dot(s, h) / det;
      const q = vec.cross(s, e1);
      const v = vec.dot(way, q) / det;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      far = Math.max(far, vec.dot(e2, q) / det);
    }
    return vec.add(from, vec.mul(way, far + out));
  };
}

/** Feathers lying on the skin as one plate: `rows` of `[z, upper, lower]`, its edges there in degrees round the body, `high` metres thick. */
function plate(at, rows, high, mat) {
  const across = [0, 0.3, 0.68, 1];
  const grid = rows.map(([z, upper, lower], i) => across.map((u, k) => at(z, lerp(upper, lower, u), i === 0 ? 0.0005 : high * (i === 1 ? 0.45 : 1) * [0.4, 1.15, 1.1, 0.9][k])));
  const under = rows.map(([z, upper, lower]) => across.map((u) => at(z, lerp(upper, lower, u), -0.006)));
  const vertices = [];
  const faces = [];
  const put = (a, b, c) => {
    const n = vec.cross(vec.sub(b, a), vec.sub(c, a));
    if (vec.len(n) > 1e-9) faces.push({ v: [a, b, c].map((p) => vertices.push({ p, n: vec.unit(n), weights: [["Wing.L", 1]] }) - 1), mat });
  };
  const quad = (a, b, c, d) => { put(a, b, c); put(a, c, d); };
  const [n, m] = [rows.length - 1, across.length - 1];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < m; k++) quad(grid[i][k], grid[i][k + 1], grid[i + 1][k + 1], grid[i + 1][k]);
    quad(grid[i][m], under[i][m], under[i + 1][m], grid[i + 1][m]);
    quad(under[i][0], grid[i][0], grid[i + 1][0], under[i + 1][0]);
  }
  for (let k = 0; k < m; k++) {
    quad(under[0][k], under[0][k + 1], grid[0][k + 1], grid[0][k]);
    quad(grid[n][k], grid[n][k + 1], under[n][k + 1], under[n][k]);
  }
  return { vertices, faces };
}

/**
 * The shut wings, which never open: the shoulder's feathers over the arm's, with the blue patch and its white edges, and the
 * long feathers of the hand, whose points lie over the rump.
 */
function shutWings(skin) {
  const at = onSkin(skin);
  const slant = ([, y, z]) => z + 0.35 * (y - 0.18);
  const arm = [
    ["white", ["covert"], [(p) => slant(p) + 0.158, (p) => -0.072 - slant(p)]],
    ["blue", ["white"], [(p) => slant(p) + 0.146, (p) => -0.084 - slant(p)]],
  ].reduce(marked, plate(at, [[0.1, 58, 84], [0.05, 54, 94], [-0.02, 50, 95], [-0.08, 46, 92], [-0.13, 40, 86], [-0.175, 34, 76], [-0.205, 32, 58]], 0.007, "covert"));
  const shoulder = plate(at, [[0.155, 40, 58], [0.125, 25, 77], [0.07, 12, 81], [-0.01, 9, 73], [-0.08, 10, 62], [-0.14, 13, 45], [-0.178, 20, 27]], 0.0135, "back");
  const feather = (i) => {
    const [x, y, z] = [0.036 - i * 0.004, 0.223 - i * 0.004, -0.25 + i * 0.02];
    const root = at(-0.1, 36 + i * 8, 0.001);
    const face = [0.45 + i * 0.12, 1, -0.05];
    const along = (s) => vec.add(vec.mix(root, [x + 0.012 * i, y, z], s), [0.01 * Math.sin(Math.PI * s), 0.006 * Math.sin(Math.PI * s), 0]);
    return leaf([0, 0.45, 0.8, 1].map((s, k) => ({ at: along(s), w: [0.006, 0.017, 0.011, 0][k], bone: "Wing.L" })), { face, thick: 0.007, mat: "flight" });
  };
  const left = join(arm, shoulder, [0, 1, 2].map(feather));
  return join(left, mirrored(left));
}

/** The tail with its outer feathers white, and the drake's black curls over it. */
function sternWith() {
  const one = tail.mesh.vertices.length / 7;
  const fan = { vertices: tail.mesh.vertices, faces: tail.mesh.faces.map((f) => ([0, 1, 5, 6].includes(Math.floor(f.v[0] / one)) ? { ...f, mat: "white" } : f)) };
  // Side on, a curl goes up and back out of the rump and rolls over ahead.
  const curl = [[0.178, -0.25, 0.013], [0.2, -0.281, 0.0165], [0.221, -0.297, 0.0165], [0.242, -0.294, 0.0155], [0.254, -0.276, 0.0125], [0.248, -0.253, 0]];
  const left = tube(curl.map(([y, z, r], i) => ({ at: [0.01 + i * 0.0035, y, z], r: [r, r * 0.6], bone: i < 2 ? [["Rump", 0.5], ["Tail", 0.5]] : "Tail" })), { mat: "black", sides: 5, up: [1, 0, 0] });
  return join(fan, left, mirrored(left));
}

/** How far down from level the toes point at rest, in degrees. */
const HANG = 55;

function legs() {
  const [x, y, z] = FOOT;
  const shank = tube([
    { at: [0.073, 0.104, -0.095], r: 0.0125, bone: "Thigh.L" },
    { at: [0.077, 0.095, -0.115], r: 0.0125, bone: [["Thigh.L", 0.5], ["Shin.L", 0.5]] },
    { at: [0.08, 0.076, -0.095], r: 0.0095, bone: "Shin.L" },
    { at: FOOT, r: 0.0105, bone: "Foot.L" },
  ], { mat: "orange", sides: 5 });
  // Three toes with the web between them, drawn as they hang: down and back.
  const tip = (dx, long) => [x + dx * long, y - Math.sin(HANG * RAD) * long, z - Math.cos(HANG * RAD) * long];
  const toe = (dx, long) => tube([{ at: FOOT, r: 0.0085, bone: "Foot.L" }, { at: vec.mix(FOOT, tip(dx, long), 0.6), r: 0.0075, bone: "Foot.L" }, { at: tip(dx, long), r: 0.003, bone: "Foot.L" }], { mat: "orange", sides: 4 });
  const [inner, middle, outer] = [tip(-0.6, 0.058), tip(0.04, 0.069), tip(0.66, 0.06)];
  const web = [];
  for (const [a, b] of [[inner, middle], [middle, outer]]) {
    const notch = vec.mix(vec.mix(a, b, 0.5), FOOT, 0.12);
    web.push([FOOT, a, notch], [FOOT, notch, b]);
  }
  const vertices = [];
  const faces = [];
  for (const t of web)
    for (const f of [t, [t[0], t[2], t[1]]]) {
      const n = vec.unit(vec.cross(vec.sub(f[1], f[0]), vec.sub(f[2], f[0])));
      faces.push({ v: f.map((p) => vertices.push({ p: vec.add(p, vec.mul(n, 0.0015)), n, weights: [["Foot.L", 1]] }) - 1), mat: "orange" });
    }
  const left = join(shank, toe(-0.6, 0.058), toe(0.04, 0.069), toe(0.66, 0.06), { vertices, faces });
  return join(left, mirrored(left));
}

const LEGS = Object.fromEntries(["L", "R"].map((s) => [s, { upper: `Thigh.${s}`, lower: `Shin.${s}`, foot: `Foot.${s}`, bend: -1 }]));

/** Paddle strokes in the loop, and how long each foot's stroke takes. */
const STROKES = 2;
const STROKE = 0.8;
const SWIM = STROKES * STROKE;
/** The share of a stroke in which the open web pushes back. */
const PUSH = 0.42;

const facing = (nod, yaw = 0, tilt = 0) => new Quaternion().setFromEuler(new Euler(nod * RAD, yaw * RAD, tilt * RAD, "YXZ"));

// A foot through its stroke, from where the push starts: where its joint stands and how far its toes tip down
// from how they hang at rest. It goes back low and square to the way, and comes ahead high, its toes trailing.
const PATH = keyed([
  [0, [0.071, -0.012, -42]], [PUSH * 0.5, [0.0635, -0.07, -8]], [PUSH, [0.064, -0.135, 34]],
  [PUSH + 0.16, [0.071, -0.128, 52]], [PUSH + 0.36, [0.066, -0.06, 40]], [0.93, [0.068, -0.01, -14]],
], 1);
/** How far the web is open: 1 on the way back, and nearly shut on the way ahead. */
const WEB = keyed([[0, 0.92], [0.08, 1], [PUSH - 0.04, 1], [PUSH + 0.12, 0.34], [0.84, 0.32]], 1);

/** Where a foot hangs while the duck lies still: the left, and the right. */
const IDLE_FEET = [[0.071, -0.115, 40], [0.066, -0.06, 28]];

/**
 * What the duck does at a moment:
 * - `stroke`: how far its paddling has come, in strokes of one foot; `way`: how much its body answers them, 0 to 1;
 * - `y`: how far its body rises, `nod` how far it dips its bow, both from how it floats; `flat`: 1 with its back spread and flattened;
 * - `chest`: how far its breast dips more than the rest;
 * - `neck`, `throat`, `nape`: how far each part of its neck leans ahead of its rest, whatever the body does; `look` how far down its head looks,
 *   `yaw` which way, `tilt` how far it leans; `out` how far the head is thrust ahead, in metres;
 * - `tail`, `wag`, `fan`: its tail's lift, turn and spread; `breath` 0 to 1; `lids`: 1 with its eyes shut.
 */
const STILL = { stroke: 0, way: 1, y: 0, nod: 0, flat: 0, chest: 0, neck: 0, throat: 0, nape: 0, look: 0, yaw: 0, tilt: 0, out: 0, tail: 0, wag: 0, fan: 0, breath: 0, lids: 0 };

/** A place on the body, wherever that is. */
function onBody([x, y, z], up, nod, roll) {
  const [, by, bz] = BONES.Body.at;
  const p = facing(nod, 0, roll);
  const v = new Vector3(x, y - by, z - bz).applyQuaternion(p);
  return [v.x, by + up + v.y, bz + v.z];
}

function posed(state) {
  const s = { ...STILL, ...state };
  // Each push drives it on a little and leans it to the other side; two pushes to a stroke.
  const roll = 1.3 * s.way * wave(s.stroke, 0.27);
  const surge = 0.004 * s.way * wave(s.stroke, 0.4, 2);
  const nod = s.nod + 0.5 * s.way * wave(s.stroke, 0.18, 2);
  const y = s.y + 0.0016 * s.way * wave(s.stroke, 0.33, 2);
  const from = (above, q) => above.clone().invert().multiply(q);
  const hull = facing(nod, 0, roll);
  const chest = facing(nod + s.chest, 0, roll);
  // The neck takes up the body's roll, so the head stays level.
  const neck = facing(s.neck, s.yaw * 0.12, roll * 0.4 + s.tilt * 0.15);
  const throat = facing(s.throat, s.yaw * 0.34, s.tilt * 0.4);
  const nape = facing(s.nape, s.yaw * 0.64, s.tilt * 0.7);
  const head = facing(s.look, s.yaw, s.tilt);
  const feet = {};
  const size = { Eyes: [1, 1 - 0.92 * s.lids, 1], Shoulders: [1 + 0.13 * s.flat + 0.02 * s.breath, 1 - 0.27 * s.flat + 0.04 * s.breath, 1] };
  for (const [side, x, late] of [["L", 1, 0], ["R", -1, 0.5]]) {
    const [fy, fz, pitch] = lerp(IDLE_FEET[late ? 1 : 0], PATH(s.stroke + late), s.way);
    feet[side] = { at: vec.add(onBody([x * FOOT[0], fy, fz], y, nod, roll), [0, 0, surge]), pitch: pitch + nod };
    size[`Foot.${side}`] = [lerp(0.5, WEB(s.stroke + late), s.way), 1, 1];
  }
  const top = BONES.Back.at[1] - BONES.Shoulders.at[1];
  return {
    move: { Body: [0, y, surge], Back: [0, top * (size.Shoulders[1] - 1), 0], Neck: [0, -0.4 * s.out, s.out] },
    turn: {
      Body: hull, Chest: from(hull, chest), Neck: from(chest, neck), Throat: from(neck, throat), Nape: from(throat, nape), Head: from(nape, head),
      // The shut wings loosen as the back goes flat, so their points stay on top of the rump.
      "Wing.L": [6 * s.flat, -3 * s.flat, 0], "Wing.R": [6 * s.flat, 3 * s.flat, 0],
      ...tail.pose({ lift: s.tail, spread: s.fan }), Rump: [0, s.wag * 0.35, s.wag * 0.3],
    },
    size, feet,
  };
}

/** The numbers of the swimming duck `t` seconds in, with `stroke` strokes done. */
function swimming(t, stroke = t / STROKE, way = 1) {
  // The head goes ahead with each foot's push and is let back slowly.
  const thrust = keyed([[0.2, 0], [0.55, 1]], 1)(stroke);
  const p = t / SWIM;
  return {
    ...STILL, stroke, way, out: 0.009 * way * thrust, neck: 4 * way * thrust, throat: -1.5 * way * thrust, look: 1.2 * way * wave(p, 0.3), yaw: 2.5 * way * wave(p, 0.6), breath: 0.12 - 0.12 * wave(p, 0),
    tail: 1.5 * way * wave(stroke, 0.55, 2), wag: 3 * way * wave(stroke, 0.35),
  };
}

const LOWER = 4;
/** How long the paddling takes to die down, and to start again. */
const EASE = STROKE;
/** It sinks by the stern, spreads its back, lays its neck out low and looks round at whoever climbs on, holds still, and comes up again with a shake of the tail. */
function lowerBack(p, t) {
  // Half a stroke while the feet slow down, and the other half as they take up their beat again.
  const slowing = (u) => u - u ** 3 + u ** 4 / 2;
  const [off, on] = [Math.min(1, t / EASE), Math.max(0, (t - (LOWER - EASE)) / EASE)];
  const stroke = ((slowing(off) + 0.5 - slowing(1 - on)) * EASE) / STROKE;
  const base = swimming(0, stroke, 1 - between(off, 0, 1) + between(on, 0, 1));
  const key = (...keys) => keyed(keys)(t);
  // The neck leads, the body follows it down, and the head turns last.
  const y = key([0, 0], [0.25, 0.003], [1.1, -0.051], [2.78, -0.051], [3.35, 0.006], [3.65, -0.0025], [LOWER, 0]);
  const nod = key([0, 0], [0.28, 1.6], [1.15, -5.6], [2.78, -5.6], [3.32, 1.8], [3.62, -0.8], [LOWER, 0]);
  const flat = key([0, 0], [0.3, 0], [1.2, 1], [2.72, 1], [3.3, 0], [LOWER, 0]);
  const laid = key([0, 0], [0.18, -0.05], [0.95, 1], [2.82, 1], [3.42, -0.03], [3.7, 0], [LOWER, 0]);
  const yaw = key([0, 0], [0.6, 0], [1.22, 122], [2.76, 122], [3.2, 0], [LOWER, 0]);
  const still = between(t, 1.1, 1.35) - between(t, 2.65, 2.8);
  const breath = still * (0.5 - 0.5 * wave((t - 1.25) / 1.5));
  const shake = (between(t, 3.18, 3.3) - between(t, 3.5, 3.86)) * Math.sin((t - 3.18) * Math.PI * 2 * 6);
  const blink = (at) => between(t, at - 0.1, at - 0.02) - between(t, at + 0.02, at + 0.12);
  return posed({
    ...base, y: y + 0.003 * breath, nod, flat, breath,
    chest: 9 * laid, neck: base.neck + 50 * laid, throat: base.throat + 84 * laid, nape: 78 * laid, look: base.look + 7 * laid, yaw: base.yaw + yaw, tilt: -7 * (yaw / 122), out: base.out + 0.006 * laid,
    tail: base.tail + 12 * flat + 5 * Math.abs(shake), wag: base.wag + 13 * shake, fan: 9 * flat, lids: blink(0.92) + blink(2.98),
  });
}

export default async function duck() {
  const rig = makeRig(BONES);
  const skin = await torso();
  const mesh = join(skin, face(), legs(), shutWings(skin), sternWith());
  const clips = [
    clip(rig, LEGS, { name: "Swim", seconds: SWIM, pose: (p, t) => posed(swimming(t)) }),
    clip(rig, LEGS, { name: "LowerBack", seconds: LOWER, fps: 36, loop: false, pose: lowerBack }),
  ];
  return animalDocument({ mesh, rig, colours: COLOURS, clips });
}
