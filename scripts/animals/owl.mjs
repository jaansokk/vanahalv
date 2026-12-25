// A long-eared owl, Asio otus: slim and upright, with a round flat face, two long tufts and long soft wings.

import { animalDocument } from "./kit/glb.mjs";
import { between, clip, keyed, lerp, wave } from "./kit/motion.mjs";
import { makeRig } from "./kit/rig.mjs";
import { ball, bead, body, both, join, leaf, limb, mirrored, tube } from "./kit/shape.mjs";
import { makeTail, makeWing, mixWing, trailing, wingbeat } from "./kit/wing.mjs";

const COLOURS = {
  back: "#6b4f33", breast: "#b98a52", dark: "#33261b", face: "#cf9a5a", pale: "#e6d8bd",
  flight: "#8a6a44", under: "#d3bd94", eye: "#ef8a17", black: "#15100c",
};

// It stands leaning a little ahead of upright, feet to tufts 0.45 m.
const LEAN = 17;
const HEAD = [0, 0.322, 0.024];

const wing = makeWing({
  parent: "Chest", shoulder: [0.067, 0.24, -0.02], lean: LEAN,
  arm: [0.085, 0.1, 0.066], thick: [0.016, 0.036],
  primaries: { count: 9, length: 0.21, width: 0.036 },
  secondaries: { count: 8, length: 0.15, width: 0.036 },
  pointed: 0.35, round: 0.7, curl: 0.07,
  shut: { converge: 12, dip: -5 },
  colours: { arm: "back", flight: "flight", tip: "dark", under: "under", underCovert: "pale", wrist: "dark" },
});
const tail = makeTail({
  parent: "Hips", at: [0, 0.105, -0.044], lean: 22, count: 7, length: 0.105, width: 0.026,
  colours: { flight: "flight", tip: "dark", under: "under" },
});

const pair = (name, { parent, at }) => ({
  [`${name}.L`]: { parent, at },
  [`${name}.R`]: { parent: parent.replace(/\.L$/, ".R"), at: [-at[0], at[1], at[2]] },
});
const FOOT = [0.025, 0.02, 0.002];
const BONES = {
  Hips: { parent: null, at: [0, 0.135, -0.02] },
  Chest: { parent: "Hips", at: [0, 0.18, -0.006] },
  Neck: { parent: "Chest", at: [0, 0.257, 0.01] },
  Head: { parent: "Neck", at: [0, 0.29, 0.012] },
  Eyes: { parent: "Head", at: [0, HEAD[1] + 0.006, HEAD[2] + 0.056] },
  ...pair("Tuft", { parent: "Head", at: [0.026, HEAD[1] + 0.05, HEAD[2] + 0.008] }),
  ...wing.bones,
  ...tail.bones,
  ...pair("Thigh", { parent: "Hips", at: [0.023, 0.118, -0.022] }),
  ...pair("Shin", { parent: "Thigh.L", at: [0.026, 0.074, 0.02] }),
  ...pair("Foot", { parent: "Shin.L", at: FOOT }),
};

async function torso() {
  const parts = [
    ball("Chest", [0, 0.21, -0.002], [0.07, 0.066, 0.064], { k: 0.03 }),
    ball("Neck", [0, 0.26, 0.004], [0.068, 0.034, 0.056], { k: 0.03 }),
    ball("Hips", [0, 0.146, -0.006], [0.052, 0.066, 0.053], { k: 0.04 }),
    ball("Hips", [0, 0.09, -0.01], [0.036, 0.048, 0.04], { k: 0.04 }),
    limb("Hips", [0, 0.1, -0.034], [0, 0.056, -0.058], 0.026, 0.016, { k: 0.03 }),
    ...both(limb("Thigh.L", [0.018, 0.095, -0.008], [0.022, 0.06, 0.004], 0.027, 0.022, { k: 0.025 })),
    ...both(limb("Shin.L", [0.022, 0.06, 0.004], [0.025, 0.024, 0.002], 0.021, 0.0145, { k: 0.02 })),
  ];
  // The breast's colour runs back to the wing's edge.
  const front = (p) => p[2] - (p[1] - 0.06) * 0.27 + 0.056;
  return body(parts, BONES, {
    cell: 0.0075, triangles: 720, soft: 0.03,
    paint: (p) => (front(p) < 0 ? "back" : p[1] < 0.084 ? "pale" : "breast"),
  });
}

/** Dark streaks down the breast, thin diamonds laid on the skin's own faces: `[x, y, length]` each. */
function streaks(skin) {
  const at = (x, y) => {
    let best = null;
    for (const { v } of skin.faces) {
      const [a, b, c] = v.map((i) => skin.vertices[i]);
      const area = (b.p[0] - a.p[0]) * (c.p[1] - a.p[1]) - (c.p[0] - a.p[0]) * (b.p[1] - a.p[1]);
      if (Math.abs(area) < 1e-12) continue;
      const u = ((x - a.p[0]) * (c.p[1] - a.p[1]) - (c.p[0] - a.p[0]) * (y - a.p[1])) / area;
      const w = ((b.p[0] - a.p[0]) * (y - a.p[1]) - (x - a.p[0]) * (b.p[1] - a.p[1])) / area;
      if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue;
      const z = a.p[2] + u * (b.p[2] - a.p[2]) + w * (c.p[2] - a.p[2]);
      if (!best || z > best.p[2]) best = { p: [x, y, z + 0.0016], n: a.n, weights: a.weights };
    }
    return best;
  };
  const vertices = [];
  const faces = [];
  const rows = [[0.226, [0.018, 0.04]], [0.2, [0, 0.03, 0.055]], [0.176, [0.017, 0.048]], [0.147, [0, 0.032]], [0.12, [0.016, 0.038]]];
  for (const [y, xs] of rows)
    for (const x of xs.flatMap((v) => (v ? [v, -v] : [v]))) {
      const corners = [at(x, y + 0.015), at(x * 1.0 - 0.0052, y + 0.003), at(x * 0.97, y - 0.017), at(x + 0.0052, y + 0.003)];
      // None where the skin turns away too steeply for a flat one.
      if (corners.some((c) => !c) || Math.max(...corners.map((c) => c.p[2])) - Math.min(...corners.map((c) => c.p[2])) > 0.016) continue;
      const v = corners.map((c) => vertices.push(c) - 1);
      faces.push({ v: [v[0], v[1], v[2]], mat: "dark" }, { v: [v[0], v[2], v[3]], mat: "dark" });
    }
  return { vertices, faces };
}

/** The head stands on the neck as a piece of its own, so it can turn right round without wringing the skin. */
async function head() {
  const [, y, z] = HEAD;
  const parts = [
    ball("Head", [0, y, z - 0.004], [0.079, 0.064, 0.06], { k: 0.02 }),
    ball("Head", [0, y - 0.034, z - 0.002], [0.068, 0.034, 0.052], { k: 0.02 }),
    ball("Head", [0, y - 0.002, z + 0.02], [0.077, 0.066, 0.04], { k: 0.01 }),
  ];
  return body(parts, BONES, { cell: 0.0075, triangles: 260, paint: (p) => (p[1] > y + 0.03 && Math.abs(p[0]) < 0.034 ? "dark" : "back") });
}

/** A round dish facing ahead: `rings` are `[radius, z, colour from here in]`, each a share of `size`, [across, up]. */
function dish(bone, [cx, cy, cz], size, rings, sides = 14) {
  const vertices = [];
  const faces = [];
  const at = (r, z, s) => {
    const a = ((s + 0.5) / sides) * Math.PI * 2;
    // The face is heart shaped: a little drawn in at the crown, between the eyes.
    const notch = 1 - 0.1 * Math.max(0, Math.sin(a)) ** 6;
    return [cx + Math.cos(a) * r * size[0], cy + Math.sin(a) * r * size[1] * notch, cz + z];
  };
  const face = (pts, mat) => {
    const [a, b, c] = pts;
    const [u, v] = [b.map((x, i) => x - a[i]), c.map((x, i) => x - a[i])];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n);
    if (l < 1e-10) return;
    faces.push({ v: pts.map((p) => vertices.push({ p, n: n.map((x) => x / l), weights: [[bone, 1]] }) - 1), mat });
  };
  for (let i = 0; i + 1 < rings.length; i++)
    for (let s = 0; s < sides; s++) {
      const [[r0, z0, mat], [r1, z1]] = [rings[i], rings[i + 1]];
      face([at(r0, z0, s), at(r0, z0, s + 1), at(r1, z1, s + 1)], mat);
      face([at(r0, z0, s), at(r1, z1, s + 1), at(r1, z1, s)], mat);
    }
  return { vertices, faces };
}

function face() {
  const [, y, z] = HEAD;
  const front = z + 0.05;
  const left = [
    bead("Head", [0.027, y + 0.008, front], [0.0185, 0.025, 0.004], { mat: "dark", rows: 4, sides: 8 }),
    // Eyes in dark sockets, under a pale brow that runs up from the beak.
    bead("Eyes", [0.031, y + 0.006, front + 0.004], [0.0175, 0.0175, 0.008], { mat: "eye", rows: 4, sides: 8 }),
    bead("Eyes", [0.0298, y + 0.006, front + 0.0105], [0.0095, 0.0095, 0.004], { mat: "black", rows: 4, sides: 6 }),
    leaf([
      { at: [0.003, y - 0.016, front + 0.012], w: 0.005, bone: "Head" },
      { at: [0.012, y + 0.02, front + 0.016], w: 0.0095, bone: "Head" },
      { at: [0.035, y + 0.046, front + 0.009], w: 0.008, bone: "Head" },
      { at: [0.05, y + 0.052, front + 0.001], w: 0.001, bone: "Head" },
    ], { face: [0, 0.1, 1], thick: 0.009, mat: "pale" }),
    leaf([
      { at: [0.026, y + 0.038, z + 0.012], w: 0.0245, bone: "Tuft.L" },
      { at: [0.037, y + 0.07, z + 0.006], w: 0.0215, bone: "Tuft.L" },
      { at: [0.048, y + 0.1, z - 0.004], w: 0.0135, bone: "Tuft.L" },
      { at: [0.056, y + 0.128, z - 0.018], w: 0, bone: "Tuft.L" },
    ], { face: [0.75, 0.1, 0.66], thick: 0.014, bend: 0.004, mat: "dark", back: "back" }),
  ];
  return join(
    dish("Head", [0, y - 0.004, front], [0.08, 0.071], [
      [0.88, -0.022, "dark"], [1.02, -0.007, "dark"], [0.95, 0.005, "pale"], [0.86, 0.004, "face"], [0.42, -0.001, "face"], [0, 0.002, "face"],
    ]),
    left, left.map(mirrored),
    tube([
      { at: [0, y - 0.006, front], r: [0.009, 0.01], bone: "Head" },
      { at: [0, y - 0.016, front + 0.016], r: [0.0075, 0.009], bone: "Head" },
      { at: [0, y - 0.036, front + 0.016], r: 0, bone: "Head" },
    ], { mat: "black", sides: 6, up: [0, 0, 1] }),
  );
}

function feet() {
  const [x, y, z] = FOOT;
  const toe = (dx, dz, long) => {
    const at = (s, h) => [x + dx * long * s, h, z + dz * long * s];
    return tube([
      { at: at(0, 0.012), r: 0.009, bone: "Foot.L" },
      { at: at(0.6, 0.009), r: 0.0085, bone: "Foot.L" },
      { at: at(1, 0.007), r: 0.006, bone: "Foot.L" },
      { at: at(1.35, 0.0015), r: 0, bone: "Foot.L" },
    ], { mat: "dark", sides: 5 });
  };
  const left = join(toe(-0.35, 0.94, 0.032), toe(0.12, 0.99, 0.036), toe(0.62, 0.78, 0.03), toe(0.1, -1, 0.02));
  return join(left, mirrored(left));
}

const LEGS = Object.fromEntries(["L", "R"].map((s) => [s, { upper: `Thigh.${s}`, lower: `Shin.${s}`, foot: `Foot.${s}`, bend: 1 }]));

/**
 * What the owl does at a moment, in numbers that can be eased from one to the next:
 * - `y`, `z`: how far its hips are from where they stand; `nod` how far its body leans ahead of its rest, `chest` the chest more than the hips;
 * - `look`: how far down it looks, whatever its body does; `yaw`, `tilt` its head's turn and lean;
 * - `flat`: how far its tufts lie back; `fan`, `tail`: its tail's spread and lift;
 * - `trail`: 1 with the tail drawn out behind, as it flies; perched, the rump's feathers cover half of it;
 * - `tuck`: 1 with its feet drawn up under the belly, `reach` 1 with them held out ahead, both 0 standing.
 */
const STILL = { y: 0, z: 0, nod: 0, chest: 0, look: 0, yaw: 0, tilt: 0, flat: 0, fan: 0, tail: 0, tuck: 0, reach: 0, lids: 0, trail: 0 };
const TUCKED = [0.021, 0.062, 0.016];
const TRAIL = [0, -0.04, -0.012];
const LEG = 0.1165;
const HELD = [0.03, 0.036, 0.05];

/** A place on the hips, wherever they are. */
function onHips([x, y, z], { y: up, z: on, nod }) {
  const [, hy, hz] = BONES.Hips.at;
  const a = (nod * Math.PI) / 180;
  const [dy, dz] = [y - hy, z - hz];
  return [x, hy + up + dy * Math.cos(a) - dz * Math.sin(a), hz + on + dy * Math.sin(a) + dz * Math.cos(a)];
}

function posed(state, left, right = left) {
  const s = { ...STILL, ...state };
  const lean = s.nod + s.chest;
  const foot = (side) => {
    const out = ([x, y, z]) => [side * x, y, z];
    const air = lerp(onHips(TUCKED, s), onHips(HELD, s), s.reach);
    const up = Math.max(s.tuck, s.reach);
    // A foot the leg can't hold to the ground any more comes up after the body, its toes last.
    const hip = onHips(BONES["Thigh.L"].at, s);
    const to = lerp(FOOT, air, up);
    const far = Math.hypot(...to.map((v, i) => v - hip[i]));
    const pull = Math.max(0, far - LEG);
    return { at: out(lerp(to, hip, pull / far)), pitch: lerp(0, lerp(s.nod + 85, s.nod - 5, s.reach), up) + Math.min(55, pull * 1400) * (1 - up) };
  };
  return {
    move: { Hips: [0, s.y, s.z], Tail: TRAIL.map((v) => v * s.trail) },
    turn: {
      Hips: [s.nod, 0, 0],
      Chest: [s.chest, s.yaw * 0.06, 0],
      Neck: [(s.look - lean) * 0.4, s.yaw * 0.34, s.tilt * 0.3],
      Head: [(s.look - lean) * 0.6, s.yaw * 0.6, s.tilt * 0.7],
      "Tuft.L": [-s.flat, 0, s.flat * 0.1],
      "Tuft.R": [-s.flat, 0, -s.flat * 0.1],
      ...wing.pose("L", left), ...wing.pose("R", right),
      ...tail.pose({ spread: s.fan, lift: s.tail }),
    },
    size: { Eyes: [1, 1 - 0.92 * s.lids, 1], "Tuft.L": 1 - 0.0035 * s.flat, "Tuft.R": 1 - 0.0035 * s.flat },
    feet: { L: foot(1), R: foot(-1) },
  };
}

/** Eases through `[[time, { … }], …]`, each naming only what it changes. */
function through(keys, start) {
  let now = start;
  const full = keys.map(([t, by]) => [t, (now = { ...now, ...by })]);
  const names = Object.keys(now);
  const run = keyed(full.map(([t, v]) => [t, names.map((n) => v[n] ?? start[n])]));
  return (t) => Object.fromEntries(run(t).map((v, i) => [names[i], v]));
}

/** The lids come down and up again about `at`. */
const blink = (t, at, long = 0.22) => between(t, at - long / 2, at - long * 0.1) - between(t, at + long * 0.1, at + long / 2);

const SHUT = { fold: 1, lift: 0, sweep: 0, twist: 0, tip: 0, tipTwist: 0, bend: 0, spread: 0.5, flex: 0 };

const IDLE = 7;
function idle(p, t) {
  // The head goes far round, stops and looks, and dips as it swings: it never drifts.
  const yaw = keyed([[0, 0], [0.55, 0], [1.35, -78], [2.35, -78], [2.6, -66], [2.95, -66], [4.05, 80], [5.05, 80], [5.75, 14], [6.0, 12], [6.45, 0], [IDLE, 0]]);
  const look = keyed([[0, 0], [0.55, 0], [0.95, 7], [1.35, 2], [2.3, 3], [3.0, 1], [3.5, 9], [4.05, -3], [5.0, -2], [5.4, 6], [6.1, 0], [IDLE, 0]]);
  const tilt = keyed([[0, 0], [0.6, 0], [1.4, 7], [2.3, 7], [3.1, 0], [4.1, -9], [5.0, -9], [5.9, 0], [IDLE, 0]]);
  // The shoulders shrug and the wings settle, the left first.
  const settle = (at) => keyed([[0, 0], [at, 0], [at + 0.22, 1], [at + 0.42, 0.35], [at + 0.58, 0.7], [at + 0.95, 0], [IDLE, 0]])(t);
  const [l, r] = [settle(4.55), settle(4.68)];
  const breath = 0.5 - 0.5 * wave(p, 0, 3);
  const lean = Math.sin(((yaw(t - 0.12) * Math.PI) / 180) * 1.0);
  const open = (k) => ({ ...SHUT, fold: 1 - 0.07 * k, lift: 12 * k + 0.8 * breath, sweep: -5 * k });
  const pose = posed({
    y: 0.0016 * breath - 0.003 * Math.abs(lean) + 0.003 * l, nod: 4 * Math.max(l, r) - 0.8 * breath, chest: -1.2 * breath,
    look: look(t), yaw: yaw(t), tilt: tilt(t),
    flat: 5 * between(t, 0.7, 1.1) - 5 * between(t, 1.5, 2.1) + 9 * l,
    fan: 7 * settle(4.95), tail: 3 * settle(5.0),
    lids: blink(t, 0.95) + blink(t, 3.45, 0.26) + blink(t, 5.35),
  }, open(l), open(r));
  // Its weight goes a little to the side it looks to.
  pose.move.Hips[0] = 0.003 * lean;
  return pose;
}

const BEAT = 0.42;
const BEATS = 5;
const FLY = BEAT * BEATS;
/** A few slow beats, then a glide that takes the place of the fifth. */
function flying(p) {
  const phase = p * BEATS;
  const glide = between(p, 0.67, 0.77) - between(p, 0.87, 0.99);
  const beat = wingbeat(phase, { up: 42, down: -30, share: 0.52, lag: 0.13, bend: 0.55, twist: 9, tipTwist: 12, sweep: 6, flex: 9 });
  const flap = mixWing(beat, { fold: 0, lift: 9, tip: 5, sweep: 3, bend: 0.1, spread: 0.7, flex: 3 }, glide);
  // It rises as the wings go down and sinks as they come up; the head rides level.
  const heave = -wave(phase, 0.06) * (1 - glide * 0.8);
  return {
    wing: flap,
    state: {
      ...STILL, y: 0.1 + 0.009 * heave - 0.003 * glide, nod: 64 - 2.5 * wave(phase, 0.3) * (1 - glide), chest: 3 + 2 * wave(phase, 0.1) * (1 - glide),
      look: 4, flat: 100, trail: 1, fan: 9 + 6 * glide + 2 * wave(phase, 0.35), tail: 2 - 4 * wave(phase, 0.4) * (1 - glide), tuck: 1,
    },
  };
}
const ALOFT = flying(0);

const TAKEOFF = 1;
function takeOff(p, t) {
  const body = through([
    [0, {}],
    [0.12, { y: -0.006, z: -0.003, nod: 14, look: 5, flat: 10, tail: 8 }],
    [0.22, { y: -0.018, z: -0.004, nod: 32, look: 6, flat: 28, tail: 14 }],
    [0.32, { y: -0.03, z: 0, nod: 36, look: 2, flat: 50, tail: 6, fan: 10 }],
    [0.48, { y: 0.026, z: 0.014, nod: 40, look: -3, flat: 75, tail: -8, fan: 26, tuck: 0, trail: 0.7 }],
    [0.68, { y: 0.096, z: 0.01, nod: 52, tuck: 0.6, fan: 18, tail: 0 }],
    [TAKEOFF, ALOFT.state],
  ], STILL)(t);
  const at = through([
    [0, {}],
    // The elbows come up and out first, so the long feathers clear the ground.
    [0.07, { fold: 0.98, lift: 12, sweep: -6 }],
    [0.15, { fold: 0.93, lift: 76, sweep: -28 }],
    [0.23, { fold: 0.62, lift: 112, sweep: 4, bend: 0.1 }],
    [0.32, { fold: 0.22, lift: 60, sweep: 4, bend: 0.4 }],
    [0.42, { fold: 0, lift: 56, sweep: -4, bend: 0.1, spread: 0.8 }],
    [0.55, { lift: 10, sweep: 5, twist: 10, bend: 0, spread: 1, flex: 9 }],
    [0.68, { lift: -32, sweep: 10, twist: 2, flex: 4 }],
    [0.84, { lift: 4, sweep: 2, twist: -8, bend: 0.6, spread: 0.4, flex: -3 }],
    [TAKEOFF, { ...ALOFT.wing, tip: 0 }],
  ], SHUT);
  const flap = trailing(at, t, 0.055, 0.8 * between(t, 0.3, 0.45));
  flap.tip = lerp(flap.tip, ALOFT.wing.tip, between(t, 0.8, TAKEOFF));
  return posed(body, flap);
}

const LAND = 1.2;
function land(p, t) {
  const body = through([
    [0, {}],
    [0.2, { y: 0.108, nod: 36, look: 8, fan: 26, tail: -6, tuck: 0.5, reach: 0.35, flat: 70 }],
    [0.38, { y: 0.082, z: -0.012, nod: 0, look: 10, fan: 40, tail: -14, tuck: 0, reach: 1, flat: 50, trail: 0.9 }],
    [0.55, { y: 0.012, z: -0.012, nod: -4, look: 9, fan: 38, tail: 8, reach: 0, trail: 0.2 }],
    [0.7, { y: -0.022, z: 0.002, nod: 24, look: 7, fan: 24, tail: 14, flat: 35, trail: 0 }],
    [0.87, { y: 0.009, z: 0.001, nod: 16, look: 5, fan: 10, tail: 8, flat: 12 }],
    [1.03, { y: 0.002, z: 0, nod: 1.5, look: 2, fan: 2, tail: 1, flat: 3 }],
    [LAND, STILL],
  ], ALOFT.state)(t);
  const at = through([
    [0, { tip: 0 }],
    [0.17, { lift: 6, sweep: 4, twist: -6, spread: 1, flex: 8, bend: 0 }],
    [0.27, { lift: 2, sweep: 6, twist: -12 }],
    [0.4, { lift: 34, sweep: -2, twist: -6, bend: 0.25, spread: 0.8, flex: 2 }],
    [0.54, { lift: -12, sweep: 8, twist: 4, bend: 0, spread: 1, flex: 10 }],
    [0.67, { lift: 52, sweep: 0, twist: 0, bend: 0.4, spread: 0.5, flex: 0, fold: 0.1 }],
    [0.79, { lift: 112, sweep: 10, fold: 0.54 }],
    [0.91, { lift: 84, sweep: -28, fold: 0.91, bend: 0.1 }],
    [1.03, { lift: 13, sweep: -6, fold: 0.96, bend: 0 }],
    [1.11, { lift: 5, sweep: -2, fold: 0.975 }],
    [LAND, SHUT],
  ], ALOFT.wing);
  const flap = trailing(at, t, 0.055, 0.8 * (1 - between(t, 0.66, 0.85)));
  flap.tip = lerp(ALOFT.wing.tip, flap.tip, between(t, 0, 0.12));
  return posed(body, flap);
}

export default async function owl() {
  const rig = makeRig(BONES);
  const skin = await torso();
  const mesh = join(skin, streaks(skin), await head(), face(), feet(), wing.mesh, tail.mesh);
  const clips = [
    clip(rig, LEGS, { name: "Idle", seconds: IDLE, fps: 24, pose: idle }),
    clip(rig, LEGS, { name: "TakeOff", seconds: TAKEOFF, loop: false, pose: takeOff }),
    clip(rig, LEGS, { name: "Flying", seconds: FLY, pose: (p) => { const { state, wing: flap } = flying(p); return posed(state, flap); } }),
    clip(rig, LEGS, { name: "Land", seconds: LAND, loop: false, pose: land }),
  ];
  return animalDocument({ mesh, rig, colours: COLOURS, clips });
}
