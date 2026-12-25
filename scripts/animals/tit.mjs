// A great tit, Parus major: a round body with a big round head set straight on it, a short strong bill, a
// white cheek framed in black, and a black stripe down a yellow breast. 0.28 m to the crown.

import { Euler, Quaternion } from "three";
import { animalDocument } from "./kit/glb.mjs";
import { between, clip, keyed, lerp, wave } from "./kit/motion.mjs";
import { makeRig } from "./kit/rig.mjs";
import { ball, bead, body, both, join, limb, mirrored, tube, vec } from "./kit/shape.mjs";
import { makeTail, makeWing, mixWing, wingbeat } from "./kit/wing.mjs";

const COLOURS = {
  black: "#1a1c22", white: "#f1efe6", yellow: "#d6b73c", green: "#7d8449", blue: "#64788a",
  flight: "#464f5a", under: "#a9adac", pale: "#d9d6bd", horn: "#5d6875", bill: "#3b3f47", eye: "#0b0a0a",
};

// Perched, its body slants up at 31 degrees. A place on it is `along` it to the head and `up` to its back.
const SLANT = 31;
const RAD = Math.PI / 180;
const [SIN, COS] = [Math.sin(SLANT * RAD), Math.cos(SLANT * RAD)];
const MIDDLE = [0.14, 0];
const on = (x, along, up) => [x, MIDDLE[0] + along * SIN + up * COS, MIDDLE[1] + along * COS - up * SIN];
const alongOf = ([, y, z]) => (y - MIDDLE[0]) * SIN + (z - MIDDLE[1]) * COS;
const upOf = ([, y, z]) => (y - MIDDLE[0]) * COS - (z - MIDDLE[1]) * SIN;
const HEAD = [0, 0.232, 0.074];

const wing = makeWing({
  parent: "Chest", shoulder: on(0.056, 0.042, 0.028), lean: 90 - SLANT,
  arm: [0.042, 0.052, 0.042], thick: [0.012, 0.028], mantle: [0.115, 0.06],
  primaries: { count: 9, length: 0.165, width: 0.033 },
  secondaries: { count: 7, length: 0.122, width: 0.034 },
  pointed: 0.25, round: 0.75, curl: 0.05, coverts: 0.5, blade: 0.0022, stack: 0.0011,
  open: { arm: [-10, 10, -10] },
  shut: { arm: [-96, 66, -88], converge: 6, dip: -3, fan: 4, roll: [52, 66, 80], tuck: 20 },
  colours: { arm: "blue", flight: "flight", covert: "blue", under: "under", underCovert: "pale", wrist: "under" },
});

const tail = makeTail({
  parent: "Hips", at: on(0, -0.1, 0.022), lean: 73, count: 7, length: 0.17, width: 0.024, forked: 0.03, base: 0.016, arch: 40, round: 0.6, blade: 0.0024, stack: 0.0011,
  colours: { flight: "flight", under: "flight" },
});

const pair = (name, { parent, at }) => ({
  [`${name}.L`]: { parent, at },
  [`${name}.R`]: { parent: parent.replace(/\.L$/, ".R"), at: [-at[0], at[1], at[2]] },
});
const FOOT = [0.036, 0.011, 0.006];
const BONES = {
  Hips: { parent: null, at: on(0, -0.03, 0) },
  Chest: { parent: "Hips", at: on(0, 0.01, 0) },
  Neck: { parent: "Chest", at: [0, 0.185, 0.05] },
  Head: { parent: "Neck", at: [0, 0.212, 0.064] },
  Eyes: { parent: "Head", at: [0, 0.239, 0.104] },
  ...wing.bones,
  ...tail.bones,
  ...pair("Thigh", { parent: "Hips", at: [0.025, 0.116, 0.004] }),
  ...pair("Shin", { parent: "Thigh.L", at: [0.032, 0.058, -0.026] }),
  ...pair("Foot", { parent: "Shin.L", at: FOOT }),
};

/** A flat cut seen from the side, z to the right and y up: above 0 to the left of the line from one `[z, y]` to the next. */
const line = ([z0, y0], [z1, y1]) => ([, y, z]) => ((y - y0) * (z1 - z0) - (z - z0) * (y1 - y0)) / Math.hypot(z1 - z0, y1 - y0);
/** The cuts of a shape seen from the side, its corners `[z, y]` in turn, the inside on the left. */
const outline = (corners) => corners.map((c, i) => line(c, corners[(i + 1) % corners.length]));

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
  const lean = { turn: [-SLANT, 0, 0] };
  const parts = [
    ball("Chest", on(0, 0.026, 0.002), [0.062, 0.057, 0.07], { ...lean, k: 0.03 }),
    ball("Chest", on(0, 0.045, -0.014), [0.053, 0.046, 0.048], { ...lean, k: 0.03 }),
    ball("Hips", on(0, -0.024, -0.014), [0.054, 0.05, 0.068], { ...lean, k: 0.035 }),
    // The belly hangs round between the legs.
    ball("Hips", [0, 0.108, 0.016], [0.052, 0.043, 0.052], { k: 0.03 }),
    // The breast's feathers lie over the front of the shut wings.
    ...both(ball("Chest", on(0.043, 0.05, 0.004), [0.026, 0.03, 0.028], { ...lean, k: 0.025 })),
    limb("Hips", on(0, -0.065, 0.006), on(0, -0.118, 0.016), 0.034, 0.014, { k: 0.03 }),
    limb("Neck", on(0, 0.05, 0.018), [0, 0.212, 0.046], 0.05, 0.038, { k: 0.045 }),
    ...both(limb("Thigh.L", [0.022, 0.098, 0.008], [0.031, 0.068, -0.016], 0.021, 0.0095, { k: 0.012 })),
  ];
  const skin = await body(parts, BONES, { cell: 0.0062, triangles: 530, soft: 0.03, paint: () => "yellow" });
  const wide = (p, w) => w - Math.abs(p[0]);
  return [
    // The green of its back, down to the wings' edge, and grey on the rump.
    ["green", ["yellow"], [(p) => upOf(p) - 0.016 - 0.1 * (alongOf(p) - 0.05)]],
    ["blue", ["green", "yellow"], [(p) => -0.062 - alongOf(p), (p) => upOf(p) - 0.002]],
    // White under the tail and between the legs.
    ["pale", ["yellow"], [(p) => -0.05 - alongOf(p) - 0.4 * (upOf(p) + 0.04)]],
    // The bib, and the stripe it runs down in.
    ["black", ["yellow", "green"], [(p) => p[1] - 0.188 + 0.1 * (p[2] - 0.1), (p) => p[2] - 0.034 - 0.3 * (0.21 - p[1])]],
    ["black", ["yellow"], [(p) => wide(p, 0.012 + 0.55 * (p[1] - 0.15)), (p) => p[1] - 0.15, (p) => p[2]]],
    ["black", ["yellow", "pale"], [(p) => wide(p, 0.012), (p) => 0.151 - p[1], (p) => alongOf(p) + 0.055, (p) => -upOf(p)]],
  ].reduce(marked, skin);
}

/** The head is a piece of its own, so it can turn far without wringing the skin. */
async function head() {
  const [, y, z] = HEAD;
  const parts = [
    ball("Head", [0, y, z], [0.05, 0.048, 0.052], { k: 0.02 }),
    ball("Head", [0, y - 0.022, z - 0.008], [0.05, 0.034, 0.046], { k: 0.02 }),
    limb("Head", [0, y - 0.002, z + 0.02], [0, y - 0.009, z + 0.044], 0.036, 0.018, { k: 0.02 }),
    ...both(ball("Head", [0.024, y - 0.018, z], [0.032, 0.032, 0.04], { k: 0.01 })),
  ];
  const skin = await body(parts, BONES, { cell: 0.0062, triangles: 290, paint: () => "black" });
  const cheek = outline([[z + 0.048, y - 0.004], [z, y + 0.004], [z - 0.022, y + 0.011], [z - 0.035, y + 0.002], [z - 0.039, y - 0.024], [z - 0.024, y - 0.044], [z + 0.008, y - 0.046], [z + 0.035, y - 0.026]]);
  return marked(skin, ["white", ["black"], cheek]);
}

function face() {
  const [, y, z] = HEAD;
  // A short strong cone, deepest at the root, its ridge a little curved.
  const ring = (dz, dy, w, h) => ({ at: [0, y - 0.011 + dy, z + dz], r: [w, h], bone: "Head" });
  const bill = tube([ring(0.04, 0, 0.0145, 0.0148), ring(0.062, 0, 0.0125, 0.0132), ring(0.083, -0.001, 0.0075, 0.0088), ring(0.103, -0.005, 0, 0)], { mat: "bill", sides: 6 });
  const left = [
    bead("Eyes", [0.039, y + 0.0115, z + 0.031], [0.0065, 0.0075, 0.0075], { rows: 4, sides: 7 }),
    bead("Eyes", [0.0445, y + 0.0155, z + 0.034], 0.0021, { mat: "white", rows: 3, sides: 5 }),
  ];
  return join(bill, left, left.map(mirrored));
}

function legs() {
  const [x, , z] = FOOT;
  const toe = (dx, dz, long) => {
    const at = (s, h) => [x + dx * long * s, h, z + dz * long * s];
    return tube([
      { at: at(0, 0.0085), r: 0.0048, bone: "Foot.L" },
      { at: at(0.6, 0.0058), r: 0.0046, bone: "Foot.L" },
      { at: at(1, 0.007), r: 0.0036, bone: "Foot.L" },
      { at: at(1.28, 0.0008), r: 0, bone: "Foot.L" },
    ], { mat: "horn", sides: 5 });
  };
  const shank = tube([
    { at: [0.0315, 0.07, -0.0165], r: 0.0062, bone: "Thigh.L" },
    { at: [0.032, 0.058, -0.026], r: 0.0068, bone: [["Thigh.L", 0.5], ["Shin.L", 0.5]] },
    { at: [0.033, 0.046, -0.0185], r: 0.0052, bone: "Shin.L" },
    { at: [0.035, 0.02, 0.0005], r: 0.005, bone: "Shin.L" },
    { at: FOOT, r: 0.006, bone: "Foot.L" },
  ], { mat: "horn", sides: 6 });
  const left = join(shank, toe(-0.32, 0.95, 0.032), toe(0.1, 0.99, 0.038), toe(0.52, 0.85, 0.031), toe(-0.05, -1, 0.028));
  return join(left, mirrored(left));
}

/** How many corners one feather of the wing's mesh has, and the lid over the folded arm. */
const BLADE = 45;
const LID = 216;
/** The wings' feathers with a white bar: the ends of the arm's coverts, and across the lid that covers them when the wing is shut. */
function barred({ vertices, faces }) {
  const half = vertices.length / 2;
  const tabs = [];
  const coverts = Array.from({ length: 4 }, (_, i) => 9 + i);
  for (const i of coverts) {
    const own = vertices.slice(i * BLADE, (i + 1) * BLADE).map((v) => v.p);
    const root = own[1];
    const tip = own.reduce((far, p) => (vec.len(vec.sub(p, root)) > vec.len(vec.sub(far, root)) ? p : far), root);
    const along = vec.sub(tip, root);
    tabs.push([`covert ${i}`, (p) => vec.dot(vec.sub([Math.abs(p[0]), p[1], p[2]], root), along) / vec.dot(along, along) - 0.74]);
  }
  const named = faces.map((f) => {
    const at = f.v[0] % half;
    const i = Math.floor(at / BLADE);
    if (at >= half - LID) return f.mat === "blue" ? { ...f, mat: "lid" } : f;
    return coverts.includes(i) && f.mat === "blue" ? { ...f, mat: `covert ${i}` } : f;
  });
  const bar = (p) => alongOf(p) - 0.35 * (upOf(p) - 0.02);
  const mesh = [
    ...tabs.map(([name, cut]) => ["white", [name], [cut]]),
    ["white", ["lid"], [(p) => -0.022 - bar(p), (p) => bar(p) + 0.034]],
    ["flight", ["lid"], [(p) => -0.034 - bar(p)]],
  ].reduce(marked, { vertices, faces: named });
  return { ...mesh, faces: mesh.faces.map((f) => (/^(lid|covert)/.test(f.mat) ? { ...f, mat: "blue" } : f)) };
}

/** The tail with its outermost feather white on either side. */
function edged({ vertices, faces }) {
  const one = vertices.length / 7;
  return { vertices, faces: faces.map((f) => ([0, 6].includes(Math.floor(f.v[0] / one)) ? { ...f, mat: "white" } : f)) };
}

const LEGS = Object.fromEntries(["L", "R"].map((s) => [s, { upper: `Thigh.${s}`, lower: `Shin.${s}`, foot: `Foot.${s}`, bend: -1 }]));

/**
 * What the tit does at a moment, in numbers that can be eased from one to the next:
 * - `y`, `z`: how far its hips are from where they stand; `nod` how far its body leans ahead of its rest, `chest` the chest more than the hips;
 * - `turn`: which way its body faces, `stand` which way its feet do, `hop` how high they are off the ground;
 * - `look`, `yaw`, `tilt`: how far down its head looks, which way and how far it leans, whatever the body does;
 * - `fan`, `tail`: its tail's spread and lift; `lids`: 1 with its eyes shut;
 * - `tuck`: 1 with its feet drawn up into the belly, `reach` 1 with them held out ahead, both 0 standing.
 */
const STILL = { y: 0, z: 0, nod: 0, chest: 0, turn: 0, stand: 0, hop: 0, look: 0, yaw: 0, tilt: 0, fan: 0, tail: 0, lids: 0, tuck: 0, reach: 0 };
const TUCKED = on(0.02, -0.052, -0.034);
/** How far a leg reaches. */
const LEG = 0.119;
const HELD = [0.032, 0.07, 0.078];
const facing = (nod, yaw = 0, tilt = 0) => new Quaternion().setFromEuler(new Euler(nod * RAD, yaw * RAD, tilt * RAD, "YXZ"));

/** A place on the hips, wherever they are. */
function onHips([x, y, z], { y: up, z: ahead, nod }) {
  const [, hy, hz] = BONES.Hips.at;
  const [dy, dz, a] = [y - hy, z - hz, nod * RAD];
  return [x, hy + up + dy * Math.cos(a) - dz * Math.sin(a), hz + ahead + dy * Math.sin(a) + dz * Math.cos(a)];
}

function posed(state, left, right = left) {
  const s = { ...STILL, ...state };
  // Which way each part faces, and so how far it turns from the one before.
  const hips = facing(s.nod, s.turn);
  const chest = facing(s.nod + s.chest, s.turn);
  const neck = facing(lerp(s.nod + s.chest, s.look, 0.45), lerp(s.turn, s.yaw, 0.35), s.tilt * 0.3);
  const head = facing(s.look, s.yaw, s.tilt);
  const from = (above, q) => above.clone().invert().multiply(q);
  const foot = (side) => {
    const a = s.stand * RAD;
    const [x, z] = [side * FOOT[0], FOOT[2]];
    const ground = [x * Math.cos(a) + z * Math.sin(a), FOOT[1] + s.hop, z * Math.cos(a) - x * Math.sin(a)];
    const air = lerp(onHips(TUCKED, s), onHips(HELD, s), s.reach);
    air[0] *= side;
    const up = Math.max(s.tuck, s.reach);
    // A foot the leg can't hold to the ground any more comes up after the body.
    const hip = onHips([side * BONES["Thigh.L"].at[0], ...BONES["Thigh.L"].at.slice(1)], s);
    const to = lerp(ground, air, up);
    const far = vec.len(vec.sub(to, hip));
    return { at: vec.mix(to, hip, Math.max(0, far - LEG) / far), yaw: s.stand * (1 - up), pitch: lerp(s.hop * 900, lerp(s.nod + 130, s.nod - 30, s.reach), up) };
  };
  return {
    move: { Hips: [0, s.y, s.z] },
    turn: {
      Hips: hips, Chest: from(hips, chest), Neck: from(chest, neck), Head: from(neck, head),
      ...wing.pose("L", left), ...wing.pose("R", right),
      ...tail.pose({ spread: s.fan, lift: s.tail }),
    },
    size: { Eyes: [1, 1 - 0.92 * s.lids, 1] },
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
/** Holds still, and goes to each value in a jerk that starts at its time. */
const jerks = (list, long = 0.075) => keyed(list.flatMap(([t, v], i) => (i ? [[t, list[i - 1][1]], [t + long, v]] : [[t, v]])));
/** Up to 1 about `at`, and down again, `long` in all. */
const flick = (t, at, long, peak = 0.4) => between(t, at, at + long * peak) - between(t, at + long * peak, at + long);
const blink = (t, at) => flick(t, at, 0.14, 0.45);

const SHUT = { fold: 1, lift: 0, sweep: 0, twist: 0, tip: 0, tipTwist: 0, bend: 0, spread: 0.5, flex: 0 };

const IDLE = 6;
/** Two hops of both feet, there and back: when each starts, and which way it turns to. */
const HOPS = [[2.36, 0, 40], [4.52, 40, 0]];
const HOP = 0.17;
function idle(p, t) {
  // The head goes in jerks and is still between them. It turns first, and the body after it.
  const yaw = jerks([[0, 0], [0.3, 38], [0.82, -14], [1.08, -46], [1.92, 8], [2.24, 52], [2.92, 14], [3.22, 84], [3.62, 40], [4.38, -6], [4.98, -40], [5.3, 24], [5.68, 0]]);
  const look = jerks([[0, 0], [0.3, -5], [0.82, 3], [1.08, 12], [1.34, -4], [1.92, 0], [2.92, 24], [3.22, -6], [3.62, 0], [4.98, 8], [5.3, -6], [5.68, 0]]);
  const tilt = jerks([[0, 0], [0.56, 13], [0.82, 0], [1.34, -12], [1.92, 0], [3.4, 14], [3.62, 0], [5.3, -10], [5.5, 9], [5.68, 0]]);
  const s = { ...STILL, yaw: yaw(t), look: look(t), tilt: tilt(t) };
  const breath = 0.5 - 0.5 * wave(p, 0, 5);
  // One quick bob on its legs, the tail going up against it.
  const bob = flick(t, 1.56, 0.24);
  s.y += -0.015 * bob + 0.0008 * breath;
  s.nod += 11 * bob - 0.8 * breath;
  s.tail += 13 * flick(t, 1.6, 0.26) + 15 * flick(t, 3.84, 0.2) + 11 * flick(t, 4.06, 0.18) + 9 * flick(t, 5.36, 0.2);
  for (const [at, a, b] of HOPS) {
    const down = flick(t, at - 0.1, 0.16, 0.6);
    const u = Math.min(1, Math.max(0, (t - at) / HOP));
    const land = flick(t, at + HOP - 0.02, 0.2, 0.35);
    if (t >= at + HOP) s.turn = b;
    else if (t >= at) s.turn = lerp(a, b, between(u, 0, 0.95));
    else if (at === HOPS[1][0] && t > HOPS[0][0] + HOP) s.turn = a;
    if (t >= at + HOP) s.stand = b;
    else if (t >= at) s.stand = lerp(a, b, between(u, 0.12, 0.95));
    const high = 4 * u * (1 - u);
    s.hop += 0.026 * high;
    s.y += 0.034 * high - 0.011 * down - 0.013 * land;
    s.nod += 6 * down - 5 * high + 7 * land;
    s.tail += -8 * high + 10 * land;
    s.fan += 8 * high;
  }
  s.lids = blink(t, 0.3) + blink(t, 1.9) + blink(t, 3.2) + blink(t, 4.96);
  // The wings flick, twice by themselves and a little at each landing.
  const wings = (late) => flick(t, 1.98 + late, 0.15) + 0.7 * flick(t, 2.12 + late, 0.14) + 0.8 * flick(t, 5.42 + late, 0.15) + HOPS.reduce((sum, [at]) => sum + 0.8 * flick(t, at + 0.02 + late, 0.24), 0);
  const open = (k) => ({ ...SHUT, fold: 1 - 0.1 * k, lift: 17 * k, sweep: -6 * k });
  return posed(s, open(wings(0)), open(wings(0.015)));
}

const BEAT = 0.09;
const FLY = 1.08;
const ALOFT = 0.145;
/** Four and a half beats that carry it up, then the wings shut and it sinks in an arc until the next. */
function flying(p) {
  const t = p * FLY;
  const [beat, top] = [Math.min(t / BEAT, 4.7), 0].map((phase) => wingbeat(phase, { up: 54, down: -36, share: 0.52, lag: 0.12, bend: 0.6, twist: 10, tipTwist: 8, sweep: 9, flex: 12 }));
  const [close, open] = [between(t, 0.4, 0.49), between(t, 0.94, FLY)];
  const shut = close - open;
  const flap = open > 0 ? mixWing(SHUT, top, open) : mixWing(beat, SHUT, close);
  flap.lift += 34 * Math.sin(Math.PI * open);
  const path = keyed([[0.05, -0.028], [0.27, 0], [0.52, 0.026], [0.8, 0.005]], FLY)(t);
  const nod = keyed([[0.1, 17], [0.42, 20], [0.62, 28], [0.86, 34], [1.02, 26]], FLY)(t);
  return {
    wing: flap,
    state: {
      ...STILL, tuck: 1, y: ALOFT + path - 0.004 * wave(t / BEAT, 0.1) * (1 - shut), nod: nod - 1.5 * wave(t / BEAT, 0.3) * (1 - shut), chest: 2,
      look: 2 + 0.2 * (nod - 22), fan: 12 * (1 - shut), tail: -6 - 3 * wave(t / BEAT, 0.4) * (1 - shut),
    },
  };
}
const FIRST = flying(0);

const LAND = 0.6;
function land(p, t) {
  const body = through([
    [0, {}],
    [0.09, { y: 0.13, z: -0.004, nod: -8, look: 6, fan: 34, tail: -10, tuck: 0.3, reach: 0.55 }],
    [0.16, { y: 0.096, z: -0.012, nod: -30, look: 10, fan: 52, tail: -4, tuck: 0, reach: 1 }],
    [0.24, { y: 0.04, z: -0.012, nod: -22, look: 10, fan: 50, tail: 12, reach: 0.45 }],
    [0.3, { y: 0.005, z: -0.008, nod: -7, look: 9, fan: 40, tail: 16, reach: 0 }],
    [0.37, { y: -0.02, z: 0, nod: 13, look: 6, fan: 22, tail: 20 }],
    [0.47, { y: 0.003, nod: 3, look: 2, fan: 0, tail: 3 }],
    [0.54, { y: 0.001, nod: 0.5, look: 0, tail: -2 }],
    [LAND, STILL],
  ], FIRST.state)(t);
  const flap = through([
    [0, {}],
    [0.06, { lift: 4, tip: 4, sweep: 12, twist: -6, spread: 1, flex: 12, bend: 0 }],
    [0.11, { lift: -14, tip: 0, sweep: 26, twist: -14, flex: 6 }],
    [0.17, { lift: 42, tip: -6, sweep: 2, twist: -12, bend: 0.35, spread: 0.7, flex: -2 }],
    [0.24, { lift: 6, tip: 6, sweep: 24, twist: -16, bend: 0, spread: 1, flex: 12 }],
    [0.31, { lift: 50, tip: 0, sweep: 4, twist: -4, bend: 0.4, spread: 0.5, flex: 0, fold: 0.12 }],
    [0.37, { lift: 92, sweep: 4, twist: 0, fold: 0.6 }],
    [0.43, { lift: 52, sweep: -18, fold: 0.93, bend: 0 }],
    [0.48, { lift: 3, sweep: -2, fold: 0.99 }],
    [0.53, { lift: 14, sweep: -5, fold: 0.92 }],
    [LAND, SHUT],
  ], FIRST.wing)(t);
  return posed(body, flap);
}

export default async function tit() {
  const rig = makeRig(BONES);
  const mesh = join(await torso(), await head(), face(), legs(), barred(wing.mesh), edged(tail.mesh));
  const clips = [
    clip(rig, LEGS, { name: "Idle", seconds: IDLE, fps: 48, pose: idle }),
    clip(rig, LEGS, { name: "Flying", seconds: FLY, fps: 120, pose: (p) => { const { state, wing: flap } = flying(p); return posed(state, flap); } }),
    clip(rig, LEGS, { name: "Land", seconds: LAND, fps: 90, loop: false, pose: land }),
  ];
  return animalDocument({ mesh, rig, colours: COLOURS, clips });
}
