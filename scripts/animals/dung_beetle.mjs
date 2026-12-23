// A dor beetle, Geotrupidae, the common dung beetle of the north, far larger than life: 0.20 m to the top of its back
// and 0.40 m long. A high round dome of ribbed wing cases, a smaller smooth dome in front of it, a flat shovel of a
// head, and six thick bent legs. It carries what a level hangs from the bone `Load`.

import { Euler, Quaternion, Vector3 } from "three";
import { animalDocument } from "./kit/glb.mjs";
import { between, clip, gait, keyed, lerp, wave } from "./kit/motion.mjs";
import { makeRig, poseOf } from "./kit/rig.mjs";
import { bead, join, mirrored, tube, vec } from "./kit/shape.mjs";

// It has no real gloss: the sheen is planes of blue, blue-green and violet among black ones, and paler edges.
const COLOURS = { black: "#12141a", blue: "#19213a", teal: "#182a35", violet: "#1f1c31", edge: "#2f3f58", club: "#59352a" };

const RAD = Math.PI / 180;

/** Where the body turns about. */
const MIDDLE = [0, 0.11, -0.045];
/** Each left leg's joints as it stands: its hip under the chest, its knee, its ankle, and its foot's tip on the ground. */
const LIMBS = {
  F: { hip: [0.04, 0.055, 0.098], knee: [0.122, 0.088, 0.146], ankle: [0.152, 0.013, 0.182], tip: [0.186, 0, 0.222] },
  M: { hip: [0.046, 0.051, 0.0], knee: [0.145, 0.09, -0.006], ankle: [0.19, 0.012, -0.036], tip: [0.238, 0, -0.066] },
  H: { hip: [0.046, 0.051, -0.058], knee: [0.136, 0.093, -0.128], ankle: [0.166, 0.012, -0.21], tip: [0.19, 0, -0.268] },
};
const FEELER = { root: [0.043, 0.094, 0.158], bend: [0.083, 0.116, 0.186], tip: [0.106, 0.128, 0.222] };

const pair = (name, parent, [x, y, z]) => ({
  [`${name}.L`]: { parent: parent.replace("*", "L"), at: [x, y, z] },
  [`${name}.R`]: { parent: parent.replace("*", "R"), at: [-x, y, z] },
});
const BONES = {
  Body: { parent: null, at: MIDDLE },
  Chest: { parent: "Body", at: [0, 0.1, 0.03] },
  Head: { parent: "Chest", at: [0, 0.092, 0.128] },
  ...pair("Feeler", "Head", FEELER.root),
  ...pair("Club", "Feeler.*", FEELER.bend),
  ...Object.assign({}, ...Object.entries(LIMBS).map(([n, l]) => ({
    ...pair(`${n}Thigh`, n === "F" ? "Chest" : "Body", l.hip),
    ...pair(`${n}Shin`, `${n}Thigh.*`, l.knee),
    ...pair(`${n}Foot`, `${n}Shin.*`, l.ankle),
  }))),
  // On top of the wing cases: what it carries stands here.
  Load: { parent: "Body", at: [0, 0.197, -0.06] },
};

/** Values through `[[at, value], …]`, straight from each to the next. */
const through = (keys) => (t) => {
  const i = Math.max(1, keys.findIndex(([k]) => k >= t));
  const [[a, v], [b, w]] = [keys[i - 1], keys[i]];
  return lerp(v, w, (t - a) / (b - a));
};

/**
 * A skin through `rings` of as many points each, every ring going round the same way, from the front one to the back
 * one. `paint(i, k)` gives the colour between ring i and the next, at the ring's k-th side. Both ends are closed.
 */
function shell(rings, bone, paint) {
  const count = rings[0].length;
  const vertices = [];
  const faces = [];
  const face = (corners, mat) => {
    const n = vec.cross(vec.sub(corners[1], corners[0]), vec.sub(corners[2], corners[0]));
    if (vec.len(n) < 1e-9) return;
    faces.push({ v: corners.map((p) => vertices.push({ p, n: vec.unit(n), weights: [[bone, 1]] }) - 1), mat });
  };
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < count; k++) {
      const j = (k + 1) % count;
      const [a, b, c, d] = [rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]];
      const mat = paint(i, k);
      // The two halves are cut along mirrored lines, so the left is the image of the right.
      if (k < count / 2) face([a, c, d], mat), face([a, b, c], mat);
      else face([a, b, d], mat), face([b, c, d], mat);
    }
  for (const [ring, front] of [[rings[0], true], [rings.at(-1), false]]) {
    const middle = vec.mul(ring.reduce((s, p) => vec.add(s, p), [0, 0, 0]), 1 / count);
    for (let k = 0; k < count; k++) {
      const [a, b] = [ring[k], ring[(k + 1) % count]];
      face(front ? [middle, b, a] : [middle, a, b], paint(front ? -1 : rings.length - 1, k));
    }
  }
  return { vertices, faces };
}
/** A whole ring from the points of its left half, which start at the top of the middle and end at the bottom of it. */
const ringOf = (half) => [...half, ...half.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])];
/** The side of the left half that side `k` of a ring of `half` points is the image of. */
const sideOf = (k, half) => (k < half - 1 ? k : 2 * (half - 1) - 1 - k);

const RIBS = 7;
/** Round a wing case from the seam to the rim: how many degrees from the top, and how deep a furrow lies there, as a share. */
const ACROSS = [[0, 0.05], [2.6, 0], [5.6, 0], ...Array.from({ length: RIBS * 2 }, (_, i) => [5.6 + (84.4 * (i + 1)) / (RIBS * 2), i % 2 || i === RIBS * 2 - 1 ? 0 : 0.036])];
/** The wing cases and the belly under them. */
function dome() {
  const [front, back] = [0.03, -0.2];
  const ROWS = [0, 0.03, 0.11, 0.25, 0.4, 0.54, 0.67, 0.79, 0.89, 0.96, 1];
  const wide = through([[0, 0.09], [0.03, 0.107], [0.11, 0.1155], [0.25, 0.119], [0.4, 0.12], [0.54, 0.117], [0.67, 0.108], [0.79, 0.091], [0.89, 0.066], [0.96, 0.038], [1, 0.012]]);
  const high = through([[0, 0.034], [0.03, 0.057], [0.11, 0.089], [0.25, 0.111], [0.4, 0.11644], [0.54, 0.113], [0.67, 0.1], [0.79, 0.079], [0.89, 0.052], [0.96, 0.026], [1, 0.006]]);
  const rim = through([[0, 0.084], [0.6, 0.0835], [1, 0.086]]);
  const belly = through([[0, 0.05], [0.11, 0.041], [0.4, 0.04], [0.67, 0.049], [0.89, 0.066], [1, 0.08]]);
  const deep = through([[0, 0], [0.03, 0.4], [0.11, 1], [0.79, 1], [0.96, 0.35], [1, 0]]);
  const half = (u) => {
    const [w, h, y0, z, low, d] = [wide(u), high(u), rim(u), lerp(front, back, u), belly(u), deep(u)];
    const points = [];
    ACROSS.forEach(([angle, groove]) => {
      const a = angle * RAD;
      const s = 1 - groove * d;
      points.push([w * Math.sin(a) ** 0.92 * s, y0 + h * Math.cos(a) ** 0.92 * s, z]);
    });
    const lip = 0.0035 * Math.min(1, w / 0.05);
    points.push([w + lip, y0 - 0.004, z], [w * 0.95, y0 - lerp(0.011, 0.002, u ** 3), z]);
    const under = y0 - 0.011;
    points.push([w * 0.8, lerp(under, low, 0.12), z], [w * 0.35, Math.min(low, under), z], [0, Math.min(low - 0.002, under), z]);
    return points;
  };
  const sides = half(0).length;
  const RIM = ACROSS.length - 1;
  return shell(ROWS.map((u) => ringOf(half(u))), "Body", (i, k) => {
    const s = sideOf(k, sides);
    if (s === RIM || s === RIM + 1) return i < 0 ? "black" : s === RIM ? "edge" : "blue";
    if (s > RIM) return i > 3 && i % 2 ? "violet" : "black";
    if (i < 1) return s < RIM && i === 0 ? "edge" : "black";
    // The seam: a dark cut between two pale edges.
    if (s < 2) return s === 1 && i < 9 ? "edge" : "black";
    // The sheen lies on the sides of the ribs that look up, over the shoulder, and turns violet low down and behind.
    if (s % 2 === 0) return "black";
    return i > 8 ? "black" : s > 12 || i > 6 ? "violet" : s === 3 ? "black" : s < 9 && i > 1 && i < 5 ? "teal" : "blue";
  });
}

/** Colours what lies inside a marking, above 0, on black or blue faces, cutting the faces its edge crosses so the edge is clean. */
function marked({ vertices, faces }, [colour, inside]) {
  const points = [...vertices];
  const out = [];
  for (const f of faces) {
    const d = f.v.map((i) => inside(points[i].p));
    if (!["black", "blue"].includes(f.mat) || f.mat === colour || d.every((x) => x <= 0)) {
      out.push(f);
      continue;
    }
    const parts = { in: [], out: [] };
    f.v.forEach((i, e) => {
      const j = (e + 1) % 3;
      parts[d[e] > 0 ? "in" : "out"].push(i);
      if (d[e] > 0 === d[j] > 0) return;
      const c = points.push({ ...points[i], p: vec.mix(points[i].p, points[f.v[j]].p, d[e] / (d[e] - d[j])) }) - 1;
      parts.in.push(c);
      parts.out.push(c);
    });
    for (const [side, mat] of [["in", colour], ["out", f.mat]]) for (let k = 1; k + 1 < parts[side].length; k++) out.push({ v: [parts[side][0], parts[side][k], parts[side][k + 1]], mat });
  }
  return { vertices: points, faces: out };
}

/** The smooth dome in front, and the breast under it, from which the front legs grow. */
function chest() {
  // z, half its width, the top of it, its rim and its underside.
  const ROWS = [
    [0.142, 0.05, 0.11, 0.087, 0.07], [0.137, 0.062, 0.121, 0.085, 0.06], [0.119, 0.085, 0.142, 0.083, 0.05], [0.094, 0.103, 0.159, 0.082, 0.046],
    [0.066, 0.112, 0.168, 0.082, 0.044], [0.042, 0.1135, 0.168, 0.083, 0.044], [0.032, 0.11, 0.157, 0.084, 0.046], [0.024, 0.098, 0.134, 0.085, 0.052],
  ];
  const COLUMNS = 6;
  const half = ([z, w, top, y0, low], i) => {
    const points = [];
    for (let j = 0; j <= COLUMNS; j++) {
      const a = (j / COLUMNS) * 90 * RAD;
      // Its front edge is hollowed for the head.
      const ahead = i < 3 ? 0.012 * Math.sin(a) ** 2 * (1 - i / 3) : 0;
      points.push([w * Math.sin(a) ** 0.9, y0 + (top - y0) * Math.cos(a) ** 0.9, z + ahead]);
    }
    points.push([w + 0.003, y0 - 0.005, z + (i < 3 ? 0.012 * (1 - i / 3) : 0)], [w * 0.92, y0 - 0.013, z], [w * 0.38, low + 0.002, z], [0, low, z]);
    return points;
  };
  const sides = half(ROWS[0], 0).length;
  const skin = shell(ROWS.map((r, i) => ringOf(half(r, i))), "Chest", (i, k) => {
    const s = sideOf(k, sides);
    return s > COLUMNS + 1 || i < 0 ? "black" : s === COLUMNS + 1 ? "blue" : s === COLUMNS || i === 0 || i > 5 ? "edge" : "black";
  });
  // The light on it runs along its curve on each side, broad behind and drawn to a point ahead: blue, with a
  // blue-green line outside it, and violet low along the rim.
  const wide = through(ROWS.map(([z, w]) => [z, w]).reverse());
  const band = ([x, y, z], middle, half, front) => (y < 0.09 || z < 0.03 ? -1 : half * (1 - ((z - 0.03) / (front - 0.03)) ** 2) - Math.abs(Math.abs(x) / wide(Math.min(z, 0.14)) - middle));
  const MARKS = [["violet", (p) => Math.min(0.106 - p[1] + (0.08 - p[2]) * 0.12, p[1] - 0.08)], ["blue", (p) => band(p, 0.45, 0.15, 0.128)], ["teal", (p) => band(p, 0.73, 0.055, 0.108)]];
  return MARKS.reduce(marked, skin);
}

/** The head: a flat shovel, broadest at the eyes, with the jaws showing past its edge. */
function head() {
  // z, half its width, its top, the top at its side, and its underside.
  const ROWS = [
    [0.205, 0.02, 0.0665, 0.065, 0.061], [0.196, 0.035, 0.073, 0.0685, 0.06], [0.178, 0.046, 0.083, 0.075, 0.057], [0.162, 0.051, 0.093, 0.083, 0.055],
    [0.146, 0.05, 0.101, 0.09, 0.056], [0.122, 0.042, 0.106, 0.093, 0.06],
  ];
  const half = ([z, w, top, side, low]) => [[0, top, z], [w * 0.55, lerp(side, top, 0.72), z], [w, side, z], [w * 0.9, side - 0.008, z], [w * 0.5, low, z], [0, low - 0.002, z]];
  const TOP = [["edge", "edge"], ["blue", "black"], ["black", "black"], ["black", "violet"], ["black", "black"]];
  const skull = shell(ROWS.map((r) => ringOf(half(r))), "Head", (i, k) => {
    const s = sideOf(k, 6);
    return i < 0 || i > 4 ? "edge" : s < 2 ? TOP[i][s] : s === 2 ? "edge" : "black";
  });
  const jaw = tube([
    { at: [0.021, 0.06, 0.188], r: [0.009, 0.006], bone: "Head" }, { at: [0.024, 0.057, 0.208], r: [0.0075, 0.005], bone: "Head" }, { at: [0.01, 0.055, 0.22], r: 0, bone: "Head" },
  ], { mat: "violet", sides: 4 });
  const eye = bead("Head", [0.046, 0.087, 0.153], [0.012, 0.0095, 0.012], { mat: "black", rows: 4, sides: 6 });
  const { root, bend, tip } = FEELER;
  const along = vec.unit(vec.sub(tip, bend));
  const feeler = tube([
    { at: root, r: 0.0055, bone: "Feeler.L" }, { at: vec.mix(root, bend, 0.45), r: 0.0042, bone: "Feeler.L" }, { at: bend, r: 0.0055, bone: "Feeler.L" },
    { at: vec.mix(bend, tip, 0.35), r: 0.0042, bone: "Club.L" }, { at: vec.mix(bend, tip, 0.6), r: 0.005, bone: "Club.L" },
  ], { mat: "blue", sides: 4 });
  // The club is three leaves, one on the other.
  const club = [-1, 0, 1].map((n) => {
    const at = (s, out) => vec.add(vec.mix(bend, tip, s), [out * 0.4, n * 0.0062 + out * 0.3, -out * 0.3]);
    return tube([{ at: at(0.5, 0), r: [0.004, 0.0026], bone: "Club.L" }, { at: vec.add(at(0.88, 0.004), vec.mul(along, 0.002 * n)), r: [0.011, 0.0034], bone: "Club.L" }, { at: at(1.18, 0.004), r: [0.008, 0.0026], bone: "Club.L" }], { mat: "club", sides: 6 });
  });
  const left = join(jaw, eye, feeler, club);
  return join(skull, left, mirrored(left));
}

/** What of `v` is square to `axis`, one long. */
const square = (v, axis) => vec.unit(vec.sub(v, vec.mul(axis, vec.dot(v, axis))));

/** A left leg: a thick thigh, a shin that broadens to its end, with teeth or spines, and a thin foot of beads with two claws. */
function leg(name) {
  const { hip, knee, ankle, tip } = LIMBS[name];
  const [thigh, shin, foot] = ["Thigh", "Shin", "Foot"].map((n) => `${name}${n}.L`);
  const digs = name === "F";
  const fat = { F: 1, M: 1, H: 1.12 }[name];
  const down = vec.unit(vec.sub(ankle, knee));
  // The way its teeth or its spines look: out, and ahead on the front leg.
  const outer = square(digs ? [0.75, 0.45, 0.55] : [0.7, 0.6, -0.35], down);
  const across = vec.cross(outer, down);
  const on = (s, out = 0, side = 0) => vec.add(vec.mix(knee, ankle, s), vec.add(vec.mul(outer, out), vec.mul(across, side)));
  const upper = tube([
    { at: vec.mix(hip, knee, -0.12), r: 0.012, bone: thigh }, { at: vec.mix(hip, knee, 0.2), r: [0.0155 * fat, 0.0185 * fat], bone: thigh },
    { at: vec.mix(hip, knee, 0.65), r: [0.014 * fat, 0.0175 * fat], bone: thigh }, { at: vec.mix(hip, knee, 0.97), r: [0.0105, 0.012], bone: thigh }, { at: vec.mix(hip, knee, 1.07), r: 0.005, bone: thigh },
  ], { mat: "black", sides: 6 });
  upper.faces.forEach((f, i) => i < 48 && Math.floor(i / 2) % 6 === 1 && (f.mat = "violet"));
  const blade = digs
    ? [[-0.09, 0.006, 0.006], [0.08, 0.0095, 0.0095], [0.45, 0.016, 0.0085], [0.85, 0.022, 0.008], [1.03, 0.018, 0.0065]]
    : [[-0.07, 0.006, 0.006], [0.07, 0.0095, 0.0095], [0.5, 0.0115, 0.0095], [0.9, 0.0155 * fat, 0.0115], [1.02, 0.0125, 0.0095]];
  const lower = tube(blade.map(([s, broad, thick]) => ({ at: on(s), r: [thick, broad], bone: shin })), { mat: "blue", sides: 6, up: outer });
  lower.faces.forEach((f, i) => i < 48 && (f.mat = ["blue", "blue", "black", "black", "black", "violet"][Math.floor(i / 2) % 6]));
  const spike = (s, side, long, wide, slant, out = 1, mat = "edge") => {
    const width = through(blade.map(([k, b]) => [k, b]))(s);
    return tube([{ at: on(s, out * width * 0.55, side * 0.004), r: [wide * 0.62, wide], bone: shin }, { at: vec.add(on(s, out * (width + long), side * 0.008), vec.mul(down, slant)), r: 0, bone: shin }], { mat, sides: 4, up: down });
  };
  const spikes = digs
    ? [[0.2, 0.007, 0.0055], [0.4, 0.0105, 0.0065], [0.6, 0.0135, 0.0075], [0.8, 0.0165, 0.0085], [0.94, 0.0195, 0.009]].map(([s, long, w]) => spike(s, 0, long, w, 0.004))
    : [spike(0.34, 1, 0.009, 0.0045, 0.009), spike(0.58, -1, 0.012, 0.0048, 0.011), spike(0.82, 1, 0.014, 0.005, 0.012), spike(0.34, 0, 0.007, 0.0042, 0.006, -1), spike(0.64, 0, 0.008, 0.0045, 0.006, -1)];
  // The foot lies along the ground.
  const flat = vec.sub(tip, ankle);
  const segment = (s, r) => ({ at: [ankle[0] + flat[0] * s, s < 0.05 ? ankle[1] : r, ankle[2] + flat[2] * s], r, bone: foot });
  const toes = tube([segment(-0.05, 0.006), segment(0.14, 0.0072), segment(0.24, 0.0045), segment(0.4, 0.0068), segment(0.5, 0.0042), segment(0.66, 0.0064), segment(0.75, 0.004), segment(0.92, 0.0056)], { mat: "black", sides: 4 });
  const side = vec.unit([flat[2], 0, -flat[0]]);
  const claws = [-1, 1].map((n) => tube([{ at: [ankle[0] + flat[0] * 0.88, 0.0055, ankle[2] + flat[2] * 0.88], r: 0.0038, bone: foot }, { at: vec.add([tip[0], 0.001, tip[2]], vec.mul(side, n * 0.0095)), r: 0, bone: foot }], { mat: "violet", sides: 3 }));
  return join(upper, lower, spikes, toes, claws);
}

/** A small three-cornered plate where the two wing cases and the front dome meet. */
const plate = () => tube([{ at: [0, 0.139, 0.0215], r: [0.016, 0.006], bone: "Body" }, { at: [0, 0.175, -0.002], r: [0.0005, 0.006], bone: "Body" }], { mat: "edge", sides: 4 });

const SIDES = { L: 1, R: -1 };
const FEET = Object.keys(LIMBS).flatMap((n) => Object.keys(SIDES).map((s) => n + s));
/** The way each knee stands out from the line between hip and foot: up and out, clear of the dome. */
const KNEE = { F: [0.6, 1, 0.25], M: [0.7, 1, 0.1], H: [1.1, 1, 0] };
const at = (foot, joint) => { const [x, y, z] = LIMBS[foot[0]][joint]; return [x * SIDES[foot[1]], y, z]; };
const legsWith = (poles) => Object.fromEntries(FEET.map((f) => {
  const [x, y, z] = poles[f[0]];
  return [f, { upper: `${f[0]}Thigh.${f[1]}`, lower: `${f[0]}Shin.${f[1]}`, foot: `${f[0]}Foot.${f[1]}`, pole: [x * SIDES[f[1]], y, z] }];
}));

const facing = (nod, yaw = 0, tilt = 0) => new Quaternion().setFromEuler(new Euler(nod * RAD, yaw * RAD, tilt * RAD, "YXZ"));
const NONE = new Quaternion();
const spun = (q, v) => new Vector3(...v).applyQuaternion(q).toArray();

/**
 * The legs' turns for feet given in the body's own space, each `{ at, turn }`, so that they can be told where to be
 * whichever way up the body is. `poles` say where the knees point, in the same space.
 */
function legTurns(rig, chest, feet, poles = KNEE) {
  const short = [];
  const said = Object.fromEntries(Object.entries(feet).map(([f, { at, turn }]) => {
    const e = new Euler().setFromQuaternion(turn, "YXZ");
    return [f, { at, pitch: e.x / RAD, yaw: e.y / RAD, splay: e.z / RAD }];
  }));
  const pose = poseOf(rig, legsWith(poles), { turn: { Chest: chest }, feet: said }, null, (f, by) => short.push([f, by]));
  const turns = Object.fromEntries(FEET.flatMap((f) => ["Thigh", "Shin", "Foot"].map((n) => `${f[0]}${n}.${f[1]}`)).map((n) => [n, pose[n].q]));
  return { turns, short };
}
/** A place and a turn of the world as the body, standing at `body` `{ move, turn }`, has them. */
const within = (body, place, turn = NONE) => {
  const back = body.turn.clone().invert();
  return { at: vec.add(MIDDLE, spun(back, vec.sub(vec.sub(place, MIDDLE), body.move))), turn: back.multiply(turn) };
};

// The crawl: front and hind leg of one side with the middle leg of the other, then the other three.
const SPEED = 0.35;
const CYCLE = 0.66;
const CYCLES = 3;
const DUTY = 0.58;
/** Where the middle of each foot's step is, and how high it is lifted. */
const STEP = { F: { home: [0.15, 0.013, 0.17], lift: 0.036, fold: 16 }, M: { home: [0.19, 0.012, -0.014], lift: 0.032, fold: 0 }, H: { home: [0.166, 0.012, -0.19], lift: 0.03, fold: -16 } };
const step = gait({
  period: CYCLE, speed: SPEED,
  steps: Object.fromEntries(FEET.map((f) => {
    const { home: [x, y, z], ...more } = STEP[f[0]];
    const first = (f[0] === "M") === (f[1] === "R");
    // At the loop's start all six are down.
    return [f, { home: [x * SIDES[f[1]], y, z], down: (first ? 0 : 0.5) - 0.04, duty: DUTY, ...more }];
  })),
});

/** What the beetle does at `t` seconds of its crawl. */
function crawl(t) {
  const p = (((t / CYCLE) % 1) + 1) % 1;
  const long = t / (CYCLE * CYCLES);
  // It leans over the side that has only its middle leg down, sinks as the weight comes on, and turns a little with each push.
  const lean = wave(p, 0.27);
  const body = { move: [-0.005 * lean, -0.003 - 0.0032 * wave(p, 0.12, 2), 0.003 * wave(p, 0.3, 2)], turn: facing(-1 + 0.9 * wave(p, 0.2, 2), 2.4 * wave(p, 0.02), 4 * lean) };
  const chest = facing(1.2 * wave(p, 0.32, 2), -2.6 * wave(p, 0.08), -1.4 * wave(p, 0.35));
  const feet = Object.fromEntries(Object.entries(step(p)).map(([f, s]) => [f, { at: s.at, turn: facing(s.pitch) }]));
  const feel = (peak, times) => wave(long, peak, times);
  return {
    body, chest, feet,
    head: facing(2 + 1.6 * wave(p, 0.42, 2) + 2 * feel(0.1, 1), 3 * feel(0.3, 1) + 1.5 * wave(p, 0.2), -1.5 * lean),
    // The feelers feel ahead, each in its own time.
    feelers: {
      "Feeler.L": facing(4 + 13 * feel(0.05, 4), 9 * feel(0.2, 3), 0), "Feeler.R": facing(2 + 13 * feel(0.2, 5), -9 * feel(0.45, 2), 0),
      "Club.L": facing(5 + 16 * feel(0.12, 4), 7 * feel(0.3, 3), 0), "Club.R": facing(5 + 16 * feel(0.26, 5), -7 * feel(0.55, 2), 0),
    },
  };
}

const complain = (name, short) => short.forEach(([f, by]) => console.warn(`  ${name}: ${f} can't reach, short by ${(by * 100).toFixed(1)} cm`));

function crawling(rig) {
  return clip(rig, {}, {
    name: "Crawl", seconds: CYCLE * CYCLES, fps: 60, gait: { speed: SPEED },
    pose: (_, t) => {
      const { body, chest, head, feelers, feet } = crawl(t);
      const { turns, short } = legTurns(rig, chest, Object.fromEntries(Object.entries(feet).map(([f, s]) => [f, within(body, s.at, s.turn)])));
      complain("Crawl", short);
      return { move: { Body: body.move }, turn: { Body: body.turn, Chest: chest, Head: head, ...feelers, ...turns } };
    },
  });
}

// The fall: when it has lost its hold with every foot and is in the air, and when its back meets the ground.
const FALLING = 1.4;
const LANDS = 0.6;
/** How it lies in the end: this far over, in degrees, with its head where its tail was. */
const OVER = -183;
/** The legs' places in the body's own space: spread in the air, and folded over the belly, and where each foot points then. */
const SPREAD = { F: { at: [0.15, 0.035, 0.195], to: [0.7, -0.35, 0.6] }, M: { at: [0.203, 0.03, -0.012], to: [0.9, -0.45, -0.1] }, H: { at: [0.165, 0.02, -0.19], to: [0.6, -0.45, -0.7] } };
const FOLDED = { F: { at: [0.06, 0.012, 0.115], to: [-0.7, -0.2, -0.5] }, M: { at: [0.07, 0.01, 0.022], to: [-0.8, -0.2, 0.35] }, H: { at: [0.068, 0.008, -0.095], to: [-0.7, -0.2, 0.4] } };
const FOLDED_KNEE = { F: [0.75, -0.6, 0.6], M: [0.95, -0.62, -0.2], H: [0.75, -0.55, -0.8] };
/** When each leg lets go, how it kicks (its beat a second and where in the beat it starts), and when it folds in. */
const LETS_GO = { FL: 0.05, FR: 0.02, ML: 0.17, MR: 0.14, HL: 0.27, HR: 0.23 };
const KICKS = { FL: [5, 0], FR: [5.4, 0.5], ML: [4.6, 0.3], MR: [4.9, 0.8], HL: [4.2, 0.6], HR: [4.5, 0.1] };
const FOLDS = { FL: 0.86, FR: 0.76, ML: 0.8, MR: 0.9, HL: 0.94, HR: 0.84 };

/** The turn that points a foot along `to`, given for the left. */
function pointing(foot, to) {
  const flat = vec.sub(at(foot, "tip"), at(foot, "ankle"));
  return new Quaternion().setFromUnitVectors(new Vector3(...flat).normalize(), new Vector3(to[0] * SIDES[foot[1]], to[1], to[2]).normalize());
}

/**
 * It loses its hold: the front feet slip and grab at nothing, it tips over backwards and to its left, turns over in the
 * air, lands on its back, rocks on its dome, and folds its legs. `hull` are the points it can lie on.
 */
function falling(rig, hull) {
  const start = crawl(0);
  const e = new Euler().setFromQuaternion(start.body.turn, "YXZ");
  const [nod0, yaw0, tilt0] = [e.x / RAD, e.y / RAD, e.z / RAD];
  const nod = keyed([[0, nod0], [0.09, 2.5], [0.2, -9], [0.3, -42], [0.4, -92], [0.5, -140], [LANDS, -176], [0.71, OVER - 11], [0.84, OVER + 14], [0.97, OVER - 7], [1.1, OVER + 4], [1.22, OVER]]);
  const tilt = keyed([[0, tilt0], [0.12, 5], [0.3, -17], [0.46, -15], [LANDS, -7], [0.76, 8], [0.92, -5.5], [1.08, 2.5], [1.22, 0]]);
  const yaw = keyed([[0, yaw0], [0.3, 4], [LANDS, 13], [0.8, 17], [1.1, 16]]);
  // Its middle, over where it stood: flung up a little, then falling freely.
  const [x0, y0, z0] = start.body.move;
  const [TOP, PEAK] = [0.43, 0.125];
  const rise = keyed([[0, y0], [0.1, -0.009], [0.2, 0.004], [0.3, 0.062], [TOP, PEAK], [1, PEAK]]);
  const aside = keyed([[0, x0], [0.12, 0.004], [0.3, -0.006], [LANDS, -0.036], [0.75, -0.04]]);
  const back = keyed([[0, z0], [0.1, -0.006], [0.3, -0.03], [LANDS, 0.0], [0.75, 0.004]]);
  const bodyAt = (t) => {
    const turn = facing(nod(t), yaw(t), tilt(t));
    const low = hull.reduce((m, p) => Math.min(m, spun(turn, vec.sub(p, MIDDLE))[1]), Infinity);
    const flying = rise(t) - (t > TOP ? 4.9 * (t - TOP) ** 2 : 0);
    // Rocking, it rolls on its dome instead of turning on one spot.
    const rolls = between(t, LANDS - 0.06, LANDS + 0.04);
    return { turn, move: [aside(t) + 0.1 * tilt(t) * RAD * rolls, Math.max(flying, -low - MIDDLE[1]), back(t) + 0.12 * (nod(t) - OVER) * RAD * rolls] };
  };
  // What it carries slides off its tail to the left and drops beside it, a little askew.
  const load0 = BONES.Load.at;
  const dropped = keyed([[0.2, [0.02, 0.21, -0.1]], [0.3, [0.1, 0.225, -0.16]], [0.4, [0.21, 0.16, -0.2]], [0.5, [0.29, 0.05, -0.19]], [0.55, [0.305, 0, -0.18]], [0.61, [0.311, 0.007, -0.174]], [0.67, [0.315, 0, -0.17]]]);
  const askew = keyed([[0.2, [-14, 2, -14]], [0.3, [-28, 8, -34]], [0.4, [-22, 14, -34]], [0.5, [-6, 18, -16]], [0.55, [3, 20, -5]], [0.61, [2, 21, 3]], [0.67, [0, 22, 0]]]);
  const loadAt = (t, body) => {
    const slid = between(t, 0.1, 0.34);
    const free = between(t, 0.18, 0.34);
    const riding = vec.add(vec.add(MIDDLE, body.move), spun(body.turn, vec.sub(vec.add(load0, [0.05 * slid, 0, -0.07 * slid]), MIDDLE)));
    const [n, y, z] = askew(t);
    const place = vec.mix(riding, dropped(t), free);
    // Tilted, it stands on its lower edge.
    const edge = 0.15 * Math.abs(Math.sin(n * RAD)) + 0.08 * Math.abs(Math.sin(z * RAD));
    place[1] = lerp(place[1], Math.max(place[1], edge), free);
    const own = within(body, place, body.turn.clone().slerp(facing(n, y, z), free));
    return { move: vec.sub(own.at, load0), turn: own.turn };
  };

  const footAt = (f, t, body) => {
    const [n, s] = [f[0], SIDES[f[1]]];
    const stood = start.feet[f];
    // Slipping, a front foot shoots ahead and out before it leaves the ground.
    const slip = n === "F" ? between(t, 0, 0.12) : 0;
    const ground = within(body, vec.add(stood.at, [0.012 * s * slip, 0.008 * slip, 0.018 * slip]), stood.turn);
    const gone = between(t, LETS_GO[f], LETS_GO[f] + (n === "F" ? 0.12 : 0.1));
    const [beat, first] = KICKS[f];
    const [k, late] = [first, first - 0.22].map((q) => Math.sin((t * beat + q) * Math.PI * 2));
    const strong = between(t, 0.1, 0.25) * (1 - between(t, FOLDS[f] - 0.08, FOLDS[f] + 0.26));
    const fold = between(t, FOLDS[f], FOLDS[f] + 0.36);
    // The front ones reach up and claw at first.
    const claw = n === "F" ? between(t, 0.06, 0.18) * (1 - between(t, 0.36, 0.52)) : 0;
    const kick = { F: [-0.022, 0.032, 0.03], M: [-0.03, 0.034, 0.03], H: [-0.03, 0.028, 0.036] }[n].map((v, a) => v * (a === 1 ? late : k) * strong);
    const aloft = vec.add(vec.add(SPREAD[n].at, [-0.03 * claw, 0.045 * claw, 0.012 * claw]), [Math.min(kick[0], 0), kick[1], n === "H" ? Math.max(kick[2], -0.004) : n === "F" ? Math.min(kick[2], 0.004) : kick[2]]);
    const own = vec.mix(aloft, FOLDED[n].at, fold);
    const bend = vec.mix(vec.add(SPREAD[n].to, [0, -0.5 * k * strong, 0]), FOLDED[n].to, fold);
    const place = vec.mix(ground.at, [own[0] * s, own[1], own[2]], gone);
    const turn = ground.turn.slerp(pointing(f, bend), gone);
    // Neither its ankle nor its tip goes into the ground.
    const long = spun(turn, vec.sub(at(f, "tip"), at(f, "ankle")));
    const lowest = Math.min(...[[place, 0.012 + 0.012 * gone], [vec.add(place, long), 0.009 * gone]].map(([q, off]) => vec.add(vec.add(MIDDLE, body.move), spun(body.turn, vec.sub(q, MIDDLE)))[1] - off));
    return { at: vec.add(place, spun(body.turn.clone().invert(), [0, Math.max(0, -lowest), 0])), turn, fold };
  };

  return clip(rig, {}, {
    name: "Fall", seconds: FALLING, fps: 60, loop: false,
    pose: (_, t) => {
      const body = bodyAt(t);
      const load = loadAt(t, body);
      const gone = between(t, 0.02, 0.2);
      const still = 1 - between(t, 0.8, 1.25);
      const chest = start.chest.clone().slerp(facing(lerp(-6, 0, between(t, 0.3, 0.55)) + 2.5 * Math.sin(t * 24) * still, 3 * Math.sin(t * 17) * still, 0), gone);
      const head = start.head.clone().slerp(facing(-7 + 6 * Math.sin(t * 21) * still, 5 * Math.sin(t * 15 + 1) * still, 0), gone);
      const feet = Object.fromEntries(FEET.map((f) => [f, footAt(f, t, body)]));
      const folds = Object.fromEntries(Object.entries(KNEE).map(([n, up]) => [n, vec.mix(up, FOLDED_KNEE[n], Math.max(feet[`${n}L`].fold, 0))]));
      const { turns, short } = legTurns(rig, chest, feet, folds);
      complain(`Fall ${t.toFixed(2)}`, short);
      const feel = (n, beat, side) => start.feelers[n].clone().slerp(facing(-4 + 24 * between(t, 0.4, LANDS) + 15 * Math.sin(t * beat) * still, side * (6 + 12 * Math.sin(t * beat * 0.7 + 1) * still), 0), gone);
      return {
        move: { Body: body.move, Load: load.move },
        turn: {
          Body: body.turn, Load: load.turn, Chest: chest, Head: head, ...turns,
          "Feeler.L": feel("Feeler.L", 19, 1), "Feeler.R": feel("Feeler.R", 23, -1), "Club.L": feel("Club.L", 16, 1), "Club.R": feel("Club.R", 20, -1),
        },
      };
    },
  });
}

export default async function dungBeetle() {
  const rig = makeRig(BONES);
  const [cases, breast] = [dome(), chest()];
  const left = join(leg("F"), leg("M"), leg("H"));
  const mesh = join(cases, breast, head(), plate(), left, mirrored(left));
  return animalDocument({ mesh, rig, colours: COLOURS, clips: [crawling(rig), falling(rig, [...cases.vertices, ...breast.vertices].map((v) => v.p))] });
}
