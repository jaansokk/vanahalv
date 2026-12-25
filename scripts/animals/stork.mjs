// A white stork, Ciconia ciconia, 1.10 m to the crown: a long straight red bill, a long neck and long thin red
// legs, three lines from one oval body, and broad white wings with black flight feathers. It carries a bundle
// between its feet, which a level hangs from the bone `Load`.

import { Euler, Quaternion, Vector3 } from "three";
import { animalDocument } from "./kit/glb.mjs";
import { between, clip, keyed, lerp, smooth, wave } from "./kit/motion.mjs";
import { makeRig } from "./kit/rig.mjs";
import { ball, bead, body, both, join, leaf, limb, mirrored, tube, vec } from "./kit/shape.mjs";
import { makeTail, makeWing, mixWing, wingbeat } from "./kit/wing.mjs";

const COLOURS = {
  white: "#efece1", cream: "#dcd6c4", black: "#1d1e24", under: "#2c2d34",
  bill: "#c8402b", dark: "#a5321f", leg: "#c9493a", eye: "#17120f",
};

const RAD = Math.PI / 180;
// It stands with its body slanting up at 40 degrees. A place on it is `along` it to the breast and `up` to its back.
const SLANT = 40;
const [SIN, COS] = [Math.sin(SLANT * RAD), Math.cos(SLANT * RAD)];
const MIDDLE = [0.63, -0.03];
const on = (x, along, up) => [x, MIDDLE[0] + along * SIN + up * COS, MIDDLE[1] + along * COS - up * SIN];

const SECONDARIES = 10;
const PRIMARIES = 10;
const wing = makeWing({
  parent: "Chest", shoulder: on(0.094, 0.115, 0.05), lean: 90 - SLANT,
  arm: [0.16, 0.21, 0.14], thick: [0.034, 0.085], mantle: [0.34, 0.15],
  primaries: { count: PRIMARIES, length: 0.52, width: 0.078 },
  secondaries: { count: SECONDARIES, length: 0.33, width: 0.074 },
  pointed: 0.35, round: 0.7, curl: 0.05, coverts: 0.5, blade: 0.0045, stack: 0.0022,
  open: { arm: [-10, 12, -12] },
  shut: { arm: [-96, 64, -88], converge: 2, dip: -7, fan: 4, meet: -1, roll: [54, 70, 86], tuck: 22 },
  colours: { arm: "white", flight: "black", covert: "white", under: "under", underCovert: "white", wrist: "under" },
});

/** How many corners and faces one feather of the wing's mesh has. */
const [CORNERS, FACES] = [45, 21];
/**
 * The wings' mesh with its outer feathers narrowed from their middle on, so they part like fingers, and with the
 * feathers over the hand black: the wing's end is black to its front edge.
 */
function fingered({ vertices, faces }) {
  const out = vertices.map((v) => ({ ...v }));
  const painted = faces.map((f) => ({ ...f }));
  const hand = SECONDARIES + Math.round(SECONDARIES * 0.8);
  const covers = Math.round(PRIMARIES * 0.8);
  for (const side of [0, 1]) {
    const from = (side * vertices.length) / 2;
    for (let f = 4; f < PRIMARIES; f++) {
      const own = out.slice(from + (hand + f) * CORNERS, from + (hand + f + 1) * CORNERS);
      const root = own[1].p;
      const tip = own.reduce((far, v) => (vec.len(vec.sub(v.p, root)) > vec.len(vec.sub(far, root)) ? v.p : far), root);
      const long = vec.len(vec.sub(tip, root));
      const along = vec.unit(vec.sub(tip, root));
      for (const v of own) {
        const s = vec.dot(vec.sub(v.p, root), along);
        if (s > long * 0.5) v.p = vec.mix(vec.add(root, vec.mul(along, s)), v.p, s > long * 0.85 ? 0.4 : 0.5);
      }
    }
    // From below, the inner half of the arm's feathers is white, as the coverts over them are.
    for (const f of [...Array(SECONDARIES).keys(), hand]) {
      const own = out.slice(from + f * CORNERS, from + (f + 1) * CORNERS);
      const root = own[1].p;
      const tip = own.reduce((far, v) => (vec.len(vec.sub(v.p, root)) > vec.len(vec.sub(far, root)) ? v.p : far), root);
      const along = vec.sub(tip, root);
      const long = vec.dot(along, along);
      for (const v of own) {
        const s = vec.dot(vec.sub(v.p, root), along) / long;
        if (s > 0.2 && s < 0.6) v.p = vec.add(v.p, vec.mul(along, 0.14));
      }
      for (const i of [4, 5]) painted[(side * faces.length) / 2 + f * FACES + i].mat = "white";
    }
    const first = (side * faces.length) / 2 + (hand + PRIMARIES) * FACES;
    // The two innermost lie among the arm's, so they stay white on both sides.
    for (let i = 0; i < covers * FACES; i++) painted[first + i].mat = i < 2 * FACES ? "white" : painted[first + i].mat === "white" ? "black" : painted[first + i].mat;
  }
  // The covered hand is black too, but for the wrist, which shows in front of the shut wing.
  const wrist = (v) => vec.len(vec.sub(v.p, wing.bones[v.weights[0][0]].at));
  for (const f of painted) if (f.v.every((i) => /^Hand/.test(out[i].weights[0][0])) && f.v.some((i) => wrist(out[i]) > 0.06)) f.mat = "black";
  return { vertices: out, faces: painted };
}

const tail = makeTail({
  parent: "Hips", at: on(0, -0.2, 0.02), lean: 53, count: 7, length: 0.19, width: 0.06, forked: -0.12, base: 0.05, arch: 34, round: 0.8, blade: 0.011, stack: 0.002,
  colours: { flight: "white", under: "cream" },
});

const pair = (name, { parent, at }) => ({
  [`${name}.L`]: { parent, at },
  [`${name}.R`]: { parent: parent.replace(/\.L$/, ".R"), at: [-at[0], at[1], at[2]] },
});
const HIP = [0.052, 0.555, -0.012];
const HEEL = [0.057, 0.228, -0.018];
const FOOT = [0.06, 0.022, 0];
/** How far along the toes their joint is. */
const KNUCKLE = 0.034;
const HEAD = [0, 1.048, 0.22];
/** Where the bundle's top lies: on the ground under the bird. */
const LYING = [0, 0.2, 0];
const BONES = {
  Hips: { parent: null, at: on(0, -0.05, 0) },
  Chest: { parent: "Hips", at: on(0, 0.04, 0) },
  Neck: { parent: "Chest", at: [0, 0.75, 0.13] },
  Throat: { parent: "Neck", at: [0, 0.85, 0.185] },
  Nape: { parent: "Throat", at: [0, 0.945, 0.205] },
  Head: { parent: "Nape", at: HEAD },
  ...wing.bones,
  ...tail.bones,
  ...pair("Thigh", { parent: "Hips", at: HIP }),
  ...pair("Shin", { parent: "Thigh.L", at: HEEL }),
  ...pair("Foot", { parent: "Shin.L", at: FOOT }),
  ...pair("Toes", { parent: "Foot.L", at: [FOOT[0], 0.011, FOOT[2] + KNUCKLE] }),
  ...pair("Spur", { parent: "Foot.L", at: [FOOT[0], 0.012, FOOT[2] - 0.012] }),
  // It belongs to no part of the bird, so that it can lie on the ground and then follow the feet.
  Load: { parent: null, at: LYING },
};

async function torso() {
  const lean = { turn: [-SLANT, 0, 0] };
  const [throat, nape] = ["Throat", "Nape"].map((n) => BONES[n].at);
  const parts = [
    ball("Chest", on(0, 0.07, -0.005), [0.108, 0.115, 0.16], { ...lean, k: 0.05 }),
    ball("Hips", on(0, -0.07, -0.004), [0.096, 0.105, 0.18], { ...lean, k: 0.06 }),
    // The breast's feathers lie over the front of the shut wings.
    ...both(ball("Chest", on(0.066, 0.135, 0.02), [0.052, 0.07, 0.07], { ...lean, k: 0.05 })),
    ball("Chest", [0, 0.695, 0.125], [0.078, 0.09, 0.075], { k: 0.05 }),
    limb("Hips", on(0, -0.17, 0.004), on(0, -0.27, 0.01), 0.055, 0.026, { k: 0.05 }),
    limb("Neck", on(0, 0.12, 0.0), throat, 0.086, 0.05, { k: 0.06 }),
    limb("Throat", throat, nape, 0.05, 0.039, { k: 0.03 }),
    limb("Nape", nape, [0, 1.02, 0.212], 0.039, 0.036, { k: 0.03 }),
    ball("Head", [0, 1.054, 0.232], [0.043, 0.047, 0.062], { k: 0.025, turn: [14, 0, 0] }),
    limb("Head", [0, 1.045, 0.25], [0, 1.026, 0.292], 0.036, 0.024, { k: 0.02 }),
    ...both(limb("Thigh.L", [0.05, 0.54, -0.004], [0.057, 0.39, -0.01], 0.05, 0.018, { k: 0.05 })),
  ];
  return body(parts, BONES, { cell: 0.0125, triangles: 810, soft: 0.05, paint: () => "white" });
}

/** A skin through `sections`, each `{ bone, at: [[x, y, z], …] }` with its corners in the same order, closed at both ends. */
function loft(sections, mat) {
  const vertices = [];
  const faces = [];
  const middle = (pts) => vec.mul(pts.reduce((s, p) => vec.add(s, p), [0, 0, 0]), 1 / pts.length);
  const face = (corners, inside) => {
    let [a, b, c] = corners;
    let n = vec.cross(vec.sub(b.p, a.p), vec.sub(c.p, a.p));
    if (vec.len(n) < 1e-10) return;
    if (vec.dot(n, vec.sub(a.p, inside)) < 0) [b, c, n] = [c, b, vec.mul(n, -1)];
    faces.push({ v: [a, b, c].map(({ p, bone }) => vertices.push({ p, n: vec.unit(n), weights: [[bone, 1]] }) - 1), mat });
  };
  const count = sections[0].at.length;
  for (let i = 0; i + 1 < sections.length; i++) {
    const [s, t] = [sections[i], sections[i + 1]];
    const inside = middle([...s.at, ...t.at]);
    for (let k = 0; k < count; k++) {
      const j = (k + 1) % count;
      const [a, b, c, d] = [[s, k], [s, j], [t, j], [t, k]].map(([q, m]) => ({ p: q.at[m], bone: q.bone }));
      face([a, b, c], inside);
      face([a, c, d], inside);
    }
  }
  for (const [end, next] of [[sections[0], sections[1]], [sections.at(-1), sections.at(-2)]])
    for (let k = 1; k + 1 < count; k++) face([0, k, k + 1].map((m) => ({ p: end.at[m], bone: end.bone })), middle(next.at));
  return { vertices, faces };
}

// At rest the bill points this far down.
const BILL_DOWN = 28;
const BILL = 0.245;
function face() {
  const root = [0, 1.03, 0.278];
  const [s, c] = [Math.sin(BILL_DOWN * RAD), Math.cos(BILL_DOWN * RAD)];
  // A place on the bill: `out` along it, `up` from where its halves meet.
  const at = (x, out, up) => [x, root[1] - out * s + up * c, root[2] + out * c + up * s];
  const upper = ([out, high, w]) => ({ bone: "Head", at: [at(0, out, high), at(w * 0.7, out, high * 0.62), at(w, out, 0), at(-w, out, 0), at(-w * 0.7, out, high * 0.62)] });
  const lower = ([out, deep, w]) => ({ bone: "Head", at: [at(0, out, -deep), at(w * 0.7, out, -deep * 0.62), at(w, out, 0), at(-w, out, 0), at(-w * 0.7, out, -deep * 0.62)] });
  const left = [
    // The eye in its dark skin, which runs to a point ahead.
    leaf([
      { at: [0.0405, 1.068, 0.236], w: 0.004, bone: "Head" },
      { at: [0.0405, 1.062, 0.252], w: 0.011, bone: "Head" },
      { at: [0.034, 1.047, 0.278], w: 0.002, bone: "Head" },
    ], { face: [1, 0.12, 0.25], thick: 0.006, mat: "eye" }),
    bead("Head", [0.0405, 1.063, 0.25], [0.006, 0.0085, 0.0085], { mat: "eye", rows: 4, sides: 7 }),
  ];
  return join(
    // Inside the nape, it keeps the neck from thinning there as the head turns up from it.
    bead("Head", [0, 1.043, 0.217], [0.033, 0.033, 0.033], { mat: "white", rows: 5, sides: 8 }),
    loft([[0, 0.026, 0.0215], [0.08, 0.0215, 0.018], [0.165, 0.0125, 0.011], [BILL * 0.93, 0.0055, 0.005], [BILL, 0.0006, 0.0006]].map(upper), "bill"),
    loft([[0, 0.023, 0.0205], [0.08, 0.019, 0.017], [0.165, 0.011, 0.0104], [BILL * 0.93, 0.0045, 0.0047], [BILL * 0.995, 0.0005, 0.0005]].map(lower), "dark"),
    left, left.map(mirrored),
  );
}

/** About where the shaggy feathers of the breast and the lower neck start: `[x, y, z, length]`. */
const SHAG = [
  [0, 0.9, 0.25, 0.075], [0.026, 0.895, 0.24, 0.075], [0.012, 0.862, 0.25, 0.085], [0.044, 0.848, 0.22, 0.085],
  [0.028, 0.815, 0.24, 0.09], [0.066, 0.795, 0.2, 0.09], [0, 0.785, 0.245, 0.095], [0.046, 0.762, 0.22, 0.095],
  [0.02, 0.732, 0.235, 0.095], [0.074, 0.735, 0.18, 0.09],
];
/** Those feathers, each grown from the nearest corner of `skin` and held by the same bones, so it lies along the skin however the neck bends. */
function shag(skin) {
  const nearest = (p) => skin.vertices.reduce((best, v) => (vec.len(vec.sub(v.p, p)) < vec.len(vec.sub(best.p, p)) ? v : best));
  const one = ([x, y, z, long]) => {
    const near = nearest([x, y, z]);
    const middle = x === 0;
    const root = middle ? [0, near.p[1], near.p[2]] : near.p;
    // Down along the skin, standing off it a little more towards the end.
    const below = nearest([root[0] * 1.15, root[1] - long, root[2] - 0.02]).p;
    const down = vec.unit([middle ? 0 : below[0] - root[0], below[1] - root[1], below[2] - root[2]]);
    const off = vec.unit(vec.cross(vec.cross(down, [middle ? 0 : root[0] * 6, 0, 1]), down));
    const at = (s, out) => vec.add(root, vec.add(vec.mul(down, long * s - 0.012), vec.mul(off, out)));
    const bone = near.weights;
    return leaf([{ at: at(0, -0.004), w: 0.008, bone }, { at: at(0.3, 0.003), w: 0.019, bone }, { at: at(0.65, 0.006), w: 0.017, bone }, { at: at(1, 0.011), w: 0.001, bone }], { face: off, thick: 0.012, mat: "white" });
  };
  return join(SHAG.flatMap((r) => (r[0] ? [one(r), mirrored(one(r))] : [one(r)])));
}

function legs() {
  const [x, y, z] = FOOT;
  const toe = (angle, long, bone, joint) => {
    const [dx, dz] = [Math.sin(angle * RAD), Math.cos(angle * RAD)];
    const at = (d, h) => [x + dx * d, h, z + dz * d];
    return tube([
      { at: at(0, 0.017), r: 0.0088, bone: "Foot.L" },
      { at: at(joint, 0.0115), r: 0.0092, bone: [["Foot.L", 0.5], [bone, 0.5]] },
      { at: at(long * 0.86, 0.0085), r: 0.0066, bone },
      { at: at(long, 0), r: 0, bone },
    ], { mat: "leg", sides: 5 });
  };
  const shank = tube([
    { at: [0.0565, 0.4, -0.0085], r: 0.0125, bone: "Thigh.L" },
    { at: [0.0568, 0.256, -0.0165], r: 0.0108, bone: "Thigh.L" },
    { at: [HEEL[0], HEEL[1] + 0.004, HEEL[2] - 0.001], r: [0.0135, 0.0165], bone: [["Thigh.L", 0.5], ["Shin.L", 0.5]] },
    { at: [0.0575, 0.198, -0.0145], r: 0.0108, bone: "Shin.L" },
    { at: [0.0597, 0.05, -0.002], r: 0.0098, bone: "Shin.L" },
    { at: [x, y - 0.006, z], r: 0.0125, bone: "Foot.L" },
  ], { mat: "leg", sides: 6, up: [0, 0, 1] });
  const left = join(shank, toe(-32, 0.075, "Toes.L", KNUCKLE), toe(3, 0.086, "Toes.L", KNUCKLE), toe(38, 0.077, "Toes.L", KNUCKLE), toe(176, 0.045, "Spur.L", 0.014));
  return join(left, mirrored(left));
}

// The heel joint bends back under a leg that hangs, and up behind one that trails.
const LEGS = Object.fromEntries(["L", "R"].map((s) => [s, { upper: `Thigh.${s}`, lower: `Shin.${s}`, foot: `Foot.${s}`, bend: -1, pole: [0, 0.4, -1] }]));

const facing = (nod, yaw = 0, tilt = 0) => new Quaternion().setFromEuler(new Euler(nod * RAD, yaw * RAD, tilt * RAD, "YXZ"));
/** How far the feet stand over the bundle's top, and how far from its middle. */
const GRIP = [0.066, 0.02, 0];
/** From the hip to a foot when the leg is drawn taut. */
const TAUT = 0.531;

/** The neck drawn out by `reach` metres at each of its joints. */
const drawn = (reach) => Object.fromEntries(["Throat", "Nape", "Head"].map((n) => [n, vec.mul(vec.unit(vec.sub(BONES[n].at, BONES[BONES[n].parent].at)), reach)]));

/** Where the middle between the hips' joints is, for a body moved by `y` and `z` and leaning by `nod`. */
function hipOf({ y, z, nod }) {
  const [, hy, hz] = BONES.Hips.at;
  const [dy, dz, a] = [HIP[1] - hy, HIP[2] - hz, nod * RAD];
  return [0, hy + y + dy * Math.cos(a) - dz * Math.sin(a), hz + z + dy * Math.sin(a) + dz * Math.cos(a)];
}

/**
 * What the stork does at a moment, in numbers that can be eased from one to the next, angles in degrees from the rest pose:
 * - `y`, `z`: how far its hips are from where they stand; `nod` how far its body leans ahead, `chest` the chest more than the hips;
 * - `neck`: how far each of the neck's three parts leans ahead, and `look` how far down the head looks, whatever the body does;
 * - `reach`: how much longer each part of the neck is, as its curve is drawn out;
 * - `leg`: how far the legs point back from straight down, `long` how far the feet are from the hips, `apart` how far from the middle,
 *   `foot` how far the toes tip down, `out` how far they turn out;
 * - `curl`: how far the toes are closed, 1 round the bundle's edge; - `fan`, `tail`: its tail's spread and lift.
 * - `grip`: 1 with the feet on the bundle at `load`, `{ at, swing }`.
 */
function posed(s, flap, load = { at: LYING, swing: 0 }) {
  const hips = facing(s.nod);
  const chest = facing(s.nod + s.chest);
  const [neck, throat, nape] = s.neck.map((n) => facing(n));
  const from = (above, q) => above.clone().invert().multiply(q);
  const hip = hipOf(s);
  const swing = facing(load.swing);
  const foot = (side) => {
    const free = [side * s.apart, hip[1] - s.long * Math.cos(s.leg * RAD), hip[2] - s.long * Math.sin(s.leg * RAD)];
    const hold = new Vector3(side * GRIP[0], GRIP[1], GRIP[2]).applyQuaternion(swing).toArray();
    const turn = new Euler().setFromQuaternion(facing(load.swing * s.grip).multiply(facing(s.foot, side * s.out)), "YXZ");
    return { at: lerp(free, vec.add(load.at, hold), s.grip), pitch: turn.x / RAD, yaw: turn.y / RAD, splay: turn.z / RAD };
  };
  return {
    move: { Hips: [0, s.y, s.z], ...drawn(s.reach), Load: vec.sub(load.at, LYING) },
    turn: {
      Hips: hips, Chest: from(hips, chest), Neck: from(chest, neck), Throat: from(neck, throat), Nape: from(throat, nape), Head: from(nape, facing(s.look)),
      ...wing.both(flap),
      ...tail.pose({ spread: s.fan, lift: s.tail }),
      Load: swing,
      "Toes.L": [84 * s.curl, 0, 0], "Toes.R": [84 * s.curl, 0, 0],
      "Spur.L": [-14 * s.curl, 0, 0], "Spur.R": [-14 * s.curl, 0, 0],
    },
    feet: { L: foot(1), R: foot(-1) },
  };
}

/** Up to 1 between `a` and `b`, and down again between `c` and `d`. */
const held = (t, a, b, c, d) => between(t, a, b) - between(t, c, d);

const BEAT = 0.8;
const GLIDE = 1.45;
const BEATS = 3;
const ALOFT = 1.08 - BONES.Hips.at[1];
const EASY = { up: 56, down: -34, share: 0.55, lag: 0.13, bend: 0.5, twist: 9, tipTwist: 6, sweep: 6, flex: 15 };
/** The body and the wings at `phase` of an easy beat, counted in beats: 0 is the top. `glide` 1 holds the wings out. */
function easy(phase, glide = 0) {
  const work = 1 - glide;
  // The body goes up as the wings go down, and sinks as they come up; the neck and the legs answer late.
  const heave = -wave(phase, 0.06) * work;
  const late = -wave(phase, 0.2) * work;
  return {
    wing: mixWing(wingbeat(phase, EASY), { fold: 0, lift: 5, tip: 5, sweep: 3, bend: 0.04, spread: 0.9, flex: 8 }, glide),
    state: {
      y: ALOFT + 0.032 * heave - 0.012 * glide, z: 0, nod: 37 - 1.8 * wave(phase, 0.3) * work, chest: 1.6 * wave(phase, 0.12) * work,
      neck: [57 + 3 * heave, 79 + 3.5 * late, 88 + 3 * late], reach: 0.024, look: -23 + 1.5 * late,
      leg: 87 - 2.5 * late, long: 0.5325, apart: 0.034, foot: 166 - 4 * late, out: 0, curl: 0.12, grip: 0,
      fan: 7 + 3 * glide + 2 * wave(phase, 0.4) * work, tail: -4 - 3 * wave(phase, 0.45) * work,
    },
  };
}

/** Three deep beats, then a glide on level wings that takes the place of the fourth. */
function flying(p, t) {
  const beats = BEAT * BEATS;
  const phase = t < beats ? t / BEAT : BEATS + (t - beats) / GLIDE;
  const { state, wing: flap } = easy(phase, held(phase, 3.05, 3.3, 3.62, 3.98));
  return posed(state, flap);
}

const LABOUR = 0.68;
const LADEN = 1.2 - BONES.Hips.at[1];
const HARD = { up: 58, down: -42, share: 0.56, lag: 0.13, bend: 0.62, twist: 13, tipTwist: 7, sweep: 9, flex: 19 };
/** The bundle hanging from a body in `state` by legs drawn taut, swung back by `swing` degrees. */
function hanging(state, swing) {
  const [, y, z] = hipOf(state);
  const down = TAUT + GRIP[1];
  return { at: [0, y - down * Math.cos(swing * RAD), z - down * Math.sin(swing * RAD)], swing };
}
/** The same for the hard beat with a load. `sway` is the slow swing over several beats, -1 to 1. */
function laden(phase, sway = 0) {
  const heave = -wave(phase, 0.06);
  const late = -wave(phase, 0.2);
  const state = {
    y: LADEN + 0.045 * heave, z: 0, nod: 13 - 2.6 * wave(phase, 0.3), chest: 2.4 * wave(phase, 0.12),
    neck: [44 + 4 * heave, 70 + 5 * late, 83 + 4 * late], reach: 0.018, look: -20 + 2 * late,
    leg: 0, long: TAUT, apart: GRIP[0], foot: 0, out: 78, curl: 1, grip: 1,
    fan: 10 + 3 * wave(phase, 0.4), tail: -7 - 5 * wave(phase, 0.45),
  };
  return { wing: wingbeat(phase, HARD), state, load: hanging(state, 5 + 3.5 * wave(phase, 0.45) + 1.5 * sway) };
}

const LADEN_BEATS = 4;
function flyingCarrying(p) {
  const { state, wing: flap, load } = laden(p * LADEN_BEATS, Math.sin(p * Math.PI * 2));
  return posed(state, flap, load);
}

const LIFTING = 3.35;
// When the toes touch the bundle, when they have closed, and when the first hard stroke starts.
const [TOUCH, CLOSED, HEAVE] = [1.12, 1.36, 1.6];
// How far its hips are then from where they stand at rest.
const LOW = 0.748 - BONES.Hips.at[1];
/** It brakes, sinks to the bundle, closes its toes round the top of it, and climbs away with it in three hard strokes. */
function pickUp(p, t) {
  const start = easy(0);
  const end = laden(0);
  // Short quick beats while it brakes and holds, then three long ones.
  const phase = keyed([[0, 0], [0.62, 1], [1.12, 2], [HEAVE, 3], [2.18, 4], [2.76, 5], [LIFTING, 6]])(t);
  const beat = keyed([
    [0, [EASY.up, EASY.down]], [0.5, [64, 8]], [HEAVE - 0.1, [62, 4]], [HEAVE + 0.2, [64, -44]], [LIFTING - 0.3, [HARD.up, HARD.down]],
  ])(t);
  // While it brakes it keeps its wings wide on the way up too.
  const bend = keyed([[0, EASY.bend], [0.45, 0.18], [HEAVE - 0.1, 0.22], [HEAVE + 0.4, HARD.bend], [LIFTING, HARD.bend]])(t);
  const hard = between(t, HEAVE - 0.2, LIFTING - 0.4);
  const flap = wingbeat(phase, { ...Object.fromEntries(Object.keys(EASY).map((k) => [k, lerp(EASY[k], HARD[k], hard)])), up: beat[0], down: beat[1], bend });
  const run = (key, ...keys) => keyed([[0, start.state[key]], ...keys, [LIFTING, end.state[key]]])(t);
  // What the body does with each beat, on top of the way it goes.
  const heave = -wave(phase, 0.06) + wave(0, 0.06);
  const late = -wave(phase, 0.2) + wave(0, 0.2);
  const strong = keyed([[0, 0.032], [0.5, 0.012], [HEAVE, 0.01], [HEAVE + 0.4, 0.04], [LIFTING, 0.045]])(t);
  const state = {
    y: run("y", [0.3, ALOFT + 0.02], [TOUCH, LOW], [HEAVE - 0.02, LOW + 0.004], [2.2, LOW + 0.17], [2.8, LADEN - 0.09]) + strong * heave,
    z: run("z", [0.6, -0.04], [TOUCH, 0], [HEAVE, 0]),
    nod: run("nod", [0.6, -16], [TOUCH, -6], [HEAVE - 0.1, 2], [2.0, 23], [2.7, 18]) - 2 * wave(phase, 0.3) + 2 * wave(0, 0.3),
    chest: run("chest", [0.6, -4], [HEAVE, 3]),
    neck: run("neck", [0.6, [18, 50, 72]], [TOUCH, [20, 62, 92]], [HEAVE - 0.1, [24, 64, 92]], [2.0, [50, 76, 86]]).map((n) => n + 3 * late * strong * 20),
    reach: run("reach", [0.6, 0.012], [HEAVE, 0.012]), look: run("look", [0.6, 8], [TOUCH - 0.1, 40], [HEAVE - 0.15, 38], [2.0, -16]),
    leg: run("leg", [0.22, 74], [0.72, -16], [TOUCH, 0]), long: run("long", [0.45, 0.44], [0.75, 0.49], [TOUCH, 0.49]),
    apart: run("apart", [0.6, 0.06], [TOUCH, GRIP[0]]), foot: run("foot", [0.22, 145], [0.75, 6], [TOUCH - 0.08, 0]),
    out: run("out", [0.4, 0], [TOUCH, 78]),
    curl: run("curl", [0.5, -0.2], [TOUCH, -0.22], [CLOSED, 1]), grip: between(t, 0.78, TOUCH),
    fan: run("fan", [0.6, 32], [HEAVE, 24], [2.4, 14]), tail: run("tail", [0.6, 14], [HEAVE, 4]),
  };
  // The bundle lies still until the legs are drawn taut, then hangs from them and swings.
  const swing = end.load.swing * between(t, 2.4, LIFTING) + 7 * held(t, HEAVE + 0.3, 2.15, 2.2, 2.75);
  const hung = hanging(state, swing);
  const free = smooth((hung.at[1] - LYING[1] + 0.03) / 0.09) * between(t, CLOSED, CLOSED + 0.05);
  const soft = 0.02;
  const up = hung.at[1] - LYING[1];
  const load = t < CLOSED ? { at: LYING, swing: 0 } : { at: [0, LYING[1] + (t > 2.6 ? up : ((up + Math.hypot(up, soft)) / 2) * between(t, CLOSED + 0.12, HEAVE + 0.15)), lerp(LYING[2], hung.at[2], free)], swing: swing * free };
  return posed(state, flap, load);
}

export default async function stork() {
  const rig = makeRig(BONES);
  const skin = await torso();
  const mesh = join(skin, face(), shag(skin), legs(), fingered(wing.mesh), tail.mesh);
  const clips = [
    clip(rig, LEGS, { name: "Flying", seconds: BEAT * BEATS + GLIDE, pose: flying }),
    clip(rig, LEGS, { name: "PickUp", seconds: LIFTING, loop: false, pose: pickUp }),
    clip(rig, LEGS, { name: "FlyingCarrying", seconds: LABOUR * LADEN_BEATS, pose: flyingCarrying }),
  ];
  return animalDocument({ mesh, rig, colours: COLOURS, clips });
}
