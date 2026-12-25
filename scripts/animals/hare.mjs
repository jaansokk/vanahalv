// The brown hare: ears longer than its head, a lean body with a deep chest, the rump higher than the
// shoulders, long hind legs on long feet. 0.62 m to its ear tips, standing on all fours.

import { Quaternion, Vector3 } from "three";
import { animalDocument } from "./kit/glb.mjs";
import { between, clip, gait, keyed, wave } from "./kit/motion.mjs";
import { makeRig, poseOf, worldOf } from "./kit/rig.mjs";
import { ball, bead, body, both, join, leaf, limb, mirrored, vec } from "./kit/shape.mjs";

const COLOURS = { fur: "#7d6549", rust: "#a0754a", pale: "#e4dac6", black: "#1d1916", amber: "#cf8b26" };

const pair = (name, parent, [x, y, z]) => ({
  [`${name}.L`]: { parent: parent.replace("*", "L"), at: [x, y, z] },
  [`${name}.R`]: { parent: parent.replace("*", "R"), at: [-x, y, z] },
});

const EAR = { base: [0.02, 0.448, 0.225], middle: [0.033, 0.532, 0.204], tip: [0.046, 0.62, 0.19] };
const BONES = {
  Hips: { parent: null, at: [0, 0.35, -0.13] },
  Spine: { parent: "Hips", at: [0, 0.36, -0.045] },
  Chest: { parent: "Spine", at: [0, 0.335, 0.06] },
  // The seat: on the skin, between the loins and the shoulders.
  Back: { parent: "Spine", at: [0, 0.408, 0.005] },
  Neck: { parent: "Chest", at: [0, 0.345, 0.165] },
  Head: { parent: "Neck", at: [0, 0.405, 0.218] },
  ...pair("Ear", "Head", EAR.base),
  ...pair("EarTip", "Ear.*", EAR.middle),
  Tail: { parent: "Hips", at: [0, 0.35, -0.215] },
  ...pair("Shoulder", "Chest", [0.044, 0.355, 0.1]),
  ...pair("Arm", "Shoulder.*", [0.053, 0.262, 0.165]),
  ...pair("Forearm", "Arm.*", [0.054, 0.198, 0.099]),
  ...pair("Paw", "Forearm.*", [0.042, 0.052, 0.15]),
  ...pair("Thigh", "Hips", [0.045, 0.3, -0.135]),
  ...pair("Shin", "Thigh.*", [0.062, 0.177, -0.08]),
  ...pair("Hock", "Shin.*", [0.056, 0.085, -0.205]),
  ...pair("Foot", "Hock.*", [0.058, 0.022, -0.12]),
};
const at = (n) => BONES[n].at;

const LEGS = Object.fromEntries(["L", "R"].flatMap((s) => [
  [`F${s}`, { upper: `Arm.${s}`, lower: `Forearm.${s}`, foot: `Paw.${s}`, bend: -1 }],
  [`H${s}`, { upper: `Thigh.${s}`, lower: `Shin.${s}`, ankle: `Hock.${s}`, foot: `Foot.${s}`, bend: 1 }],
]));

const rust = { mat: "rust" };
const PARTS = [
  // The trunk: haunches, loins, the deep ribs and the breast.
  ball("Hips", [0, 0.339, -0.133], [0.066, 0.093, 0.099], { mat: "fur", turn: [-14, 0, 0], k: 0.05 }),
  ball("Spine", [0, 0.342, -0.03], [0.058, 0.074, 0.1], { mat: "fur", k: 0.05 }),
  ball("Chest", [0, 0.289, 0.083], [0.074, 0.105, 0.116], { mat: "fur", turn: [8, 0, 0], k: 0.05 }),
  ball("Chest", [0, 0.291, 0.165], [0.06, 0.08, 0.061], { mat: "fur", k: 0.04 }),
  // The neck and the head: a long face, full cheeks, a deep muzzle that ends blunt in full lips.
  limb("Neck", [0, 0.335, 0.165], [0, 0.402, 0.216], 0.056, 0.042, { mat: "fur", k: 0.03 }),
  ball("Head", [0, 0.413, 0.246], [0.038, 0.044, 0.05], { mat: "fur", turn: [24, 0, 0], k: 0.014 }),
  limb("Head", [0, 0.405, 0.27], [0, 0.374, 0.322], 0.0365, 0.031, { mat: "fur", k: 0.014 }),
  ...both(ball("Head", [0.011, 0.3695, 0.316], [0.02, 0.02, 0.028], { mat: "fur", turn: [20, 0, 0], k: 0.016 })),
  ...both(ball("Head", [0.02, 0.386, 0.262], [0.023, 0.031, 0.036], { mat: "fur", turn: [28, 0, 0], k: 0.008 })),
  // The tail.
  limb("Tail", [0, 0.345, -0.222], [0, 0.337, -0.277], 0.027, 0.017, { mat: "black", k: 0.012 }),
  // The hind legs.
  ...both(ball("Thigh.L", [0.05, 0.258, -0.122], [0.035, 0.095, 0.072], { mat: "fur", turn: [-20, 0, 0], k: 0.02 })),
  ...both(limb("Thigh.L", [0.052, 0.24, -0.11], at("Shin.L"), 0.045, 0.03, { mat: "fur", k: 0.015 })),
  ...both(limb("Shin.L", at("Shin.L"), at("Hock.L"), 0.031, 0.0185, { mat: "fur", k: 0.015 })),
  ...both(limb("Hock.L", at("Hock.L"), at("Foot.L"), 0.0195, 0.019, { ...rust, k: 0.008 })),
  ...both(ball("Foot.L", [0.059, 0.0185, -0.092], [0.023, 0.0185, 0.042], { ...rust, k: 0.01 })),
  // The front legs.
  ...both(ball("Shoulder.L", [0.052, 0.303, 0.13], [0.029, 0.075, 0.048], { mat: "fur", turn: [-28, 0, 0], k: 0.02 })),
  ...both(limb("Arm.L", at("Arm.L"), at("Forearm.L"), 0.036, 0.028, { ...rust, k: 0.018 })),
  ...both(limb("Forearm.L", at("Forearm.L"), at("Paw.L"), 0.025, 0.016, { ...rust, k: 0.012 })),
  ...both(limb("Paw.L", at("Paw.L"), [0.042, 0.019, 0.163], 0.016, 0.0175, { ...rust, k: 0.008 })),
  ...both(ball("Paw.L", [0.042, 0.0165, 0.175], [0.02, 0.0165, 0.027], { ...rust, k: 0.008 })),
];

/** How far ahead of the line from `a` up to `b`, each `[y, z]`, a point is, in metres. */
const past = ([, y, z], a, b) => ((z - a[1]) * (b[0] - a[0]) - (y - a[0]) * (b[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The fur's markings, later ones over earlier: where each is, above 0, on faces of the colours it covers. */
const MARKS = [
  // Rust on the neck, the breast, the shoulders and low along the flank, but not on the crown or the face.
  ["rust", ["fur"], (p) => Math.min(p[2] - 0.03, past(p, [0.24, 0.045], [0.405, 0.165]), past(p, [0.36, 0.268], [0.45, 0.212]) * -1)],
  // White under the chin, and along the belly from behind the elbows to between the hind legs.
  ["pale", ["fur"], (p) => Math.min(p[2] - 0.24, 0.362 - (p[2] - 0.33) * 0.25 - p[1])],
  ["pale", ["fur", "rust"], (p) => Math.min(0.228 - p[1] + Math.max(0, 0.05 - p[2]) * 0.3, 0.244 - p[1] + Math.max(0, 0.05 - p[2]) * 0.16, 0.048 + Math.max(0, p[2]) * 0.2 - Math.abs(p[0]), 0.066 - p[2], p[1] - 0.17)],
  // The tail, black above and white below.
  ["pale", ["black"], (p) => 0.343 + (p[2] + 0.222) * 0.15 - p[1]],
];

/** Colours what lies inside a marking, cutting the faces its edge crosses so the edge is clean. */
function marked({ vertices, faces }, [colour, over, inside]) {
  const points = [...vertices];
  const out = [];
  for (const f of faces) {
    const d = f.v.map((i) => inside(points[i].p));
    if (!over.includes(f.mat) || d.every((x) => x <= 0)) {
      out.push(f);
      continue;
    }
    const parts = { in: [], out: [] };
    f.v.forEach((i, e) => {
      const j = (e + 1) % 3;
      parts[d[e] > 0 ? "in" : "out"].push(i);
      if (d[e] > 0 === d[j] > 0) return;
      const [a, b, t] = [points[i], points[f.v[j]], d[e] / (d[e] - d[j])];
      const weights = [...a.weights.map(([n, w]) => [n, w * (1 - t)]), ...b.weights.map(([n, w]) => [n, w * t])];
      const sum = new Map();
      for (const [n, w] of weights) sum.set(n, (sum.get(n) ?? 0) + w);
      const c = points.push({ p: vec.mix(a.p, b.p, t), n: a.n, weights: [...sum] }) - 1;
      parts.in.push(c);
      parts.out.push(c);
    });
    for (const [side, mat] of [["in", colour], ["out", f.mat]]) for (let k = 1; k + 1 < parts[side].length; k++) out.push({ v: [parts[side][0], parts[side][k], parts[side][k + 1]], mat });
  }
  return { vertices: points, faces: out };
}

/** An ear: a cupped leaf that opens ahead and to the side, black at its tip. */
function ear() {
  const { base, middle, tip } = EAR;
  const face = [0.76, 0.1, 0.64];
  const spine = [
    { at: vec.mix(base, middle, -0.12), w: 0.013, bone: "Head" },
    { at: vec.mix(base, middle, 0.2), w: 0.018, bone: "Ear.L" },
    { at: vec.mix(base, middle, 0.65), w: 0.027, bone: "Ear.L" },
    { at: vec.mix(middle, tip, 0.05), w: 0.031, bone: [["Ear.L", 0.5], ["EarTip.L", 0.5]] },
    { at: vec.mix(middle, tip, 0.5), w: 0.027, bone: "EarTip.L" },
    { at: vec.mix(middle, tip, 0.82), w: 0.016, bone: "EarTip.L" },
    { at: tip, w: 0.003, bone: "EarTip.L" },
  ];
  const mesh = leaf(spine, { face, thick: 0.019, bend: 0.016, mat: "pale", back: "fur" });
  // The leaf keeps its thickness to the end, so its tip is drawn to a point.
  for (const v of mesh.vertices) {
    const d = vec.len(vec.sub(v.p, tip));
    if (d < 0.02) v.p = vec.mix(tip, v.p, 0.35);
  }
  for (const f of mesh.faces) if (f.v.reduce((s, v) => s + mesh.vertices[v].p[1], 0) / 3 > middle[1] + 0.03) f.mat = "black";
  return mesh;
}

/** The same on the left and on the right. */
const two = (name, l, r = l) => ({ [`${name}.L`]: l, [`${name}.R`]: r });
/** Ribs that fill by `by`, a share of their size, with the neck and the shoulders kept as they are. */
const breath = (by) => ({ Spine: 1 + by, Neck: 1 / (1 + by), ...two("Shoulder", 1 / (1 + by)) });
/** All four feet where they stand at rest. */
const STAND = Object.fromEntries(Object.entries(LEGS).map(([n, l]) => [n, { at: at(l.foot) }]));

// The bound: the front feet land one just after the other, the back arches as the hind feet swing past them
// on the outside, both hind feet land together well ahead of where the front ones stood, and the back opens
// as they push off. It is off the ground twice, gathered and then stretched.
const BOUND = { seconds: 0.4, stride: 1.6 };
const FORE = { duty: 0.2, down: { FL: 0, FR: 0.075 } };
const HIND = { duty: 0.275, down: { HL: 0.45, HR: 0.45 } };

function bounding(rig) {
  const speed = BOUND.stride / BOUND.seconds;
  const side = (leg) => (leg.endsWith("L") ? 1 : -1);
  const fore = (leg) => ({ home: [side(leg) * 0.034, 0.052, 0.15], down: FORE.down[leg], duty: FORE.duty, ahead: -0.032, roll: [-14, 48], toe: [-0.05, 0.03], heel: [-0.05, 0] });
  const hind = (leg) => ({ home: [side(leg) * 0.07, 0.022, -0.12], down: HIND.down[leg], duty: HIND.duty, ahead: 0.05, roll: [-4, 30], toe: [-0.02, 0.05], heel: [-0.02, -0.01], ankle: keyed([[0, -14], [0.4, -4], [1, 52]]) });
  const steps = { FL: fore("FL"), FR: fore("FR"), HL: hind("HL"), HR: hind("HR") };
  const onGround = gait({ period: BOUND.seconds, speed, steps });
  // Where a foot goes in the air, between where it leaves and where it lands: the share of the swing, how high,
  // how far ahead, how far its toes tip down and its long bone leans.
  const AIR = {
    F: [[0.14, 0.115, -0.07, 85, 0], [0.4, 0.13, 0.05, 88, 0], [0.68, 0.17, 0.2, 40, 0], [0.88, 0.132, 0.265, -4, 0]],
    H: [[0.13, 0.092, -0.375, 80, 80], [0.36, 0.135, -0.375, 100, 92], [0.58, 0.15, -0.25, 85, 70], [0.78, 0.115, -0.02, 35, 26], [0.92, 0.06, 0.135, 0, -8]],
  };
  const swings = Object.fromEntries(Object.entries(steps).map(([leg, s]) => {
    const ends = [s.down + s.duty - 1e-6, s.down].map((p) => onGround(p)[leg]);
    const row = (f) => [f.at[1], f.at[2], f.pitch, f.ankle];
    // It leaves still going back, and is picked up at once.
    const [y, z, pitch, ankle] = row(ends[0]);
    return [leg, keyed([[0, [y, z, pitch, ankle]], [0.045, [y + 0.022, z - 0.03, pitch + 8, ankle + 6]], ...AIR[leg[0]].map(([k, ...v]) => [k, v]), [1, row(ends[1])]])];
  }));
  const feet = (p) => {
    const all = onGround(p);
    for (const [leg, s] of Object.entries(steps)) {
      if (all[leg].down) continue;
      const k = ((((p - s.down) % 1) + 1) % 1 - s.duty) / (1 - s.duty);
      const [y, z, pitch, ankle] = swings[leg](k);
      all[leg] = { at: [s.home[0], y, z], pitch, ankle };
    }
    return all;
  };
  // The back: the hips, the loins and the ribs nod by these, so the whole tips and the back bends.
  const back = keyed([
    [0.0, [9, 1, 1]],
    [0.13, [7, -1, 0]],
    [0.27, [1, 7, 7]],
    [0.39, [-13, 16, 14]],
    [0.5, [-17, 13, 9]],
    [0.62, [-12, 4, 0]],
    [0.74, [-3, -6, -6]],
    [0.87, [3, -7, -6]],
  ], 1);
  // The seat's own path: it falls and rises like something thrown, twice a bound.
  const seat = keyed([[0.03, -0.006], [0.36, 0.022], [0.56, -0.022], [0.82, 0.042]], 1);
  const sway = keyed([[0.1, -0.006], [0.6, 0.006]], 1);
  const shoulder = keyed([[0, -34], [0.12, 0], [0.25, 22], [0.5, 8], [0.85, -28]], 1);
  const rest = at("Back");
  // The elbows stand out a little, clear of the ribs they are drawn back along.
  const legs = { ...LEGS, FL: { ...LEGS.FL, out: -14 }, FR: { ...LEGS.FR, out: 14 } };
  return clip(rig, legs, {
    name: "Run", seconds: BOUND.seconds, fps: 100, gait: { speed },
    pose: (p) => {
      const [hips, spine, chest] = back(p);
      const late = back(p - 0.05);
      const tip = late[0] + late[1] + late[2];
      const turn = {
        Hips: [hips, 0, 0], Spine: [spine, 0, 0], Chest: [chest, 0, 0],
        Neck: [6 - tip * 0.5, 0, 0], Head: [-2 - tip * 0.38, 0, 0],
        // The seat tips by half of what the back does.
        Back: [-(hips + spine) * 0.5, 0, 0],
        ...two("Shoulder", [shoulder(p), 0, 0], [shoulder(p - 0.075), 0, 0]),
        ...two("Ear", [-22 + 8 * wave(p, 0.95), 0, -3], [-26 + 8 * wave(p, 0.99), 0, 3]),
        ...two("EarTip", [-7 + 9 * wave(p, 0.1), 0, 0], [-7 + 9 * wave(p, 0.14), 0, 0]),
        Tail: [-14 + 16 * wave(p, 0.5), 0, 0],
      };
      const now = worldOf(rig, poseOf(rig, LEGS, { turn })).Back.elements;
      return { turn, move: { Hips: [0, rest[1] + seat(p) - now[13], rest[2] + sway(p) - now[14]] }, feet: feet(p) };
    },
  });
}

/** Stands and listens: breathes, turns one ear and then the other, lifts its nose. Its first frame is the rest pose. */
function idling(rig) {
  const S = 6;
  const nose = keyed([[0, [0, 0]], [0.9, [0, 0]], [1.4, [-9, 12]], [2.7, [-7, 16]], [3.3, [4, -5]], [4.4, [2, -13]], [5.2, [0, 0]]], S);
  const left = keyed([[0, 0], [0.5, 0], [0.75, 38], [1.9, 34], [2.2, 0], [4.8, 0], [4.95, 12], [5.1, 0]], S);
  const right = keyed([[0, 0], [2.5, 0], [2.8, -42], [3.9, -36], [4.3, 0]], S);
  const sniff = keyed([[0, 0], [1.4, 0], [1.6, 1], [2.5, 1], [2.8, 0]], S);
  const weight = keyed([[0, 0], [1.5, 1], [3.5, -0.6], [4.8, 0.2], [5.4, 0]], S);
  return clip(rig, LEGS, {
    name: "Idle", seconds: S,
    pose: (p, t) => {
      const [nod, yaw] = nose(t);
      const [, ahead] = nose(t - 0.12);
      const lungs = (1 - wave(p, 0, 4)) / 2;
      return {
        size: breath(0.022 * lungs),
        move: { Hips: [0.004 * weight(t), -0.002 * lungs, 0.003 * weight(t - 0.4)] },
        turn: {
          Chest: [-0.8 * lungs, yaw * 0.12, 0],
          Neck: [nod * 0.5 + 0.8 * lungs, ahead * 0.45, 0],
          Head: [nod * 0.6 + 1.6 * sniff(t) * Math.sin(t * Math.PI * 2 * 4), yaw * 0.55, 0],
          ...two("Ear", [-Math.abs(left(t)) * 0.12, left(t), 0], [-Math.abs(right(t)) * 0.12, right(t), 0]),
          ...two("EarTip", [-Math.abs(left(t - 0.08)) * 0.1, left(t - 0.08) * 0.25, 0], [-Math.abs(right(t - 0.08)) * 0.1, right(t - 0.08) * 0.25, 0]),
          Tail: [2 * (wave(p, 0.3, 2) - wave(0, 0.3, 2)), 0, 0],
        },
        feet: STAND,
      };
    },
  });
}

/** Crouches with its nose on the ground and nibbles, then looks up a moment, still chewing. */
function eating(rig) {
  const S = 4;
  const up = keyed([[0, 0], [2.3, 0], [2.65, 1], [3.3, 1], [3.75, 0]], S);
  const creep = keyed([[0, 0], [0.7, 1], [1.4, -0.6], [2.1, 0.5]], S);
  const chew = keyed([[0, 1], [0.6, 1], [0.75, 0.2], [0.95, 1], [1.6, 1], [1.75, 0.2], [2, 1], [2.3, 0.5], [2.8, 0.7], [3.4, 0.7]], S);
  return clip(rig, LEGS, {
    name: "Eat", seconds: S,
    pose: (p, t) => {
      const u = up(t);
      const late = up(t - 0.1);
      const jaw = chew(t) * Math.sin(t * Math.PI * 2 * 4);
      const flick = between(t, 1.0, 1.08) - between(t, 1.12, 1.3);
      return {
        size: breath(0.015 * (1 - wave(p, 0, 3)) / 2),
        move: { Hips: [0, -0.078 + 0.012 * u, 0.012], Head: [0, -0.018 * (1 - u), 0.019 * (1 - u)] },
        turn: {
          Hips: [4 - 2 * u, 0, 0], Spine: [8 - 4 * u, 0, 0], Chest: [10 - 7 * u, 2 * creep(t), 0],
          Neck: [64 - 58 * u, 4 * creep(t) * (1 - u), 0],
          Head: [-46 + 38 * late + (1 - 0.4 * u) * 2 * jaw, 6 * creep(t - 0.15) * (1 - u) + 10 * late, 0],
          ...two("Shoulder", [12 - 4 * u, 0, 0]),
          ...two("Ear", [-46 + 16 * late - 0.8 * jaw + 16 * flick, 12 * late, 0], [-52 + 18 * up(t - 0.16) + 0.8 * jaw, -5, 0]),
          ...two("EarTip", [-10 + 5 * late - 1.5 * jaw, 0, 0], [-10 + 5 * late + 1.5 * jaw, 0, 0]),
          Tail: [8, 0, 0],
        },
        feet: { ...STAND, FL: { at: [0.042, 0.052, 0.128] }, FR: { at: [-0.042, 0.052, 0.112] } },
      };
    },
  });
}

const about = (axis, by) => new Quaternion().setFromAxisAngle(new Vector3(...axis), (by * Math.PI) / 180);
/** An ear's turn as it is rolled about its own length, laid back, and swung out to its side, in degrees. */
const laid = (back, roll, out) => about([0, 1, 0], out).multiply(about([1, 0, 0], -back)).multiply(about([0, 1, 0], roll));

/** Lies low, its feet under it, its chin on the ground and its ears along its back, breathing slowly. */
function sleeping(rig) {
  const S = 5;
  // The elbows bend out, square to the folded foreleg, so they keep still as it breathes.
  const lying = { ...LEGS, HL: { ...LEGS.HL, pole: [0.22, 0.3, 1] }, HR: { ...LEGS.HR, pole: [-0.22, 0.3, 1] }, FL: { ...LEGS.FL, pole: [1, 0.1, 0] }, FR: { ...LEGS.FR, pole: [-1, 0.1, 0] } };
  const foot = (x, y, z, more) => ({ at: [x, y, z], ...more });
  const feet = {
    HL: foot(0.085, 0.022, -0.055, { ankle: -30, yaw: 8 }), HR: foot(-0.085, 0.022, -0.055, { ankle: -30, yaw: -8 }),
    FL: foot(0.034, 0.033, 0.172, { pitch: -62 }), FR: foot(-0.034, 0.033, 0.164, { pitch: -62 }),
  };
  const HEAD = [0, 0.063, 0.232];
  return clip(rig, lying, {
    name: "Sleep", seconds: S,
    pose: (p) => {
      // Two slow breaths, in quicker than out.
      const b = keyed([[0, 0], [0.42, 1], [0.5, 1]], 1)((p * 2) % 1);
      const late = keyed([[0, 0], [0.42, 1], [0.5, 1]], 1)((p * 2 - 0.08 + 1) % 1);
      const said = {
        size: breath(0.06 * b),
        // The deep chest gives a little against the ground: up to 12 mm of it is below.
        // The shoulder blades slide up and back, so the forelegs fold in under the chest.
        move: { Hips: [0, -0.217 + 0.009 * b, 0], ...two("Shoulder", [0, 0.03, -0.004]) },
        turn: {
          Hips: [-7, 0, 0], Spine: [0, 0, 0], Chest: [11 - 1.5 * b, 0, 0],
          Neck: [76 + 1.5 * b, 0, 0], Head: [-84, 0, 0],
          ...two("Shoulder", [36, 0, 0]),
          "Ear.L": laid(48 - 5 * late, 40, -39), "Ear.R": laid(45 - 5 * late, -40, 39), ...two("EarTip", [-20, 0, 0]),
          Tail: [14, 0, 0],
        },
        feet,
      };
      // The head lies still on the ground while the body behind it rises and falls.
      const neck = worldOf(rig, poseOf(rig, lying, said)).Neck;
      const head = new Vector3(...HEAD).applyMatrix4(neck.invert()).sub(rig.rest.Head.t);
      return { ...said, move: { ...said.move, Head: head.toArray() } };
    },
  });
}

/** Stops, rises a little, turns its neck and head back over its right shoulder, holds, and turns ahead
 * again. The muzzle is lifted clear of the back, so the look shows in outline from either side. */
function lookingBack(rig) {
  const S = 2.5;
  const turned = (from, to) => (t) => between(t, from, from + 0.42) - between(t, to, to + 0.45);
  const [head, neck, chest] = [turned(0.18, 1.72), turned(0.26, 1.78), turned(0.32, 1.84)];
  const tall = (t) => between(t, 0.08, 0.5) - between(t, 1.85, 2.4);
  const ears = keyed([[0, 0], [0.2, 0], [0.42, -16], [0.72, 7], [0.95, 0], [1.72, 0], [1.92, -12], [2.12, 4], [2.34, 0]]);
  return clip(rig, LEGS, {
    name: "LookBack", seconds: S, loop: false,
    pose: (_, t) => {
      const [h, n, c, up] = [head(t), neck(t), chest(t), tall(t)];
      const still = 1.2 * Math.sin((t - 0.9) * Math.PI * 2 * 1.4) * between(t, 0.8, 1) * (1 - between(t, 1.5, 1.7));
      return {
        move: { Hips: [0.006 * c, -0.012 * up, -0.012 * up] },
        turn: {
          Hips: [-3.5 * up, -3 * c, 0], Spine: [-3 * up, -7 * c, 0], Chest: [-3 * up, -14 * c, 0],
          Neck: [-26 * up, -58 * n, 0], Head: [-7 * n + still, -68 * h, 0],
          ...two("Ear", [ears(t) + 8 * h, 0, 0], [ears(t - 0.05) + 8 * h, 0, 0]),
          ...two("EarTip", [ears(t - 0.1) * 0.8, 0, 0], [ears(t - 0.14) * 0.8, 0, 0]),
          Tail: [-8 * up, 0, 0],
        },
        feet: STAND,
      };
    },
  });
}

export default async function hare() {
  const rig = makeRig(BONES);
  const eye = join(
    bead("Head", [0.0315, 0.418, 0.268], [0.008, 0.0185, 0.0195], { mat: "pale", rows: 4, sides: 8 }),
    bead("Head", [0.035, 0.418, 0.269], [0.0085, 0.014, 0.0145], { mat: "amber", rows: 4, sides: 8 }),
    bead("Head", [0.0405, 0.418, 0.27], [0.005, 0.0082, 0.0085], { mat: "black", rows: 4, sides: 6 }),
  );
  const nose = bead("Head", [0, 0.385, 0.35], [0.0105, 0.008, 0.007], { mat: "black", rows: 4, sides: 6 });
  const left = join(eye, ear());
  const mesh = join(MARKS.reduce(marked, await body(PARTS, BONES, { cell: 0.0065, triangles: 2500, soft: 0.03 })), nose, left, mirrored(left));
  return animalDocument({ mesh, rig, colours: COLOURS, clips: [idling, eating, bounding, sleeping, lookingBack].map((make) => make(rig)) });
}
