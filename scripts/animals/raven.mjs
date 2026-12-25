// A raven, Corvus corax, made big enough to carry a grown man: a deep curved beak, a shaggy throat, long
// fingered wings and a tail like a wedge.

import { Euler, Quaternion } from "three";
import { animalDocument } from "./kit/glb.mjs";
import { between, clip, keyed, lerp, wave } from "./kit/motion.mjs";
import { makeRig } from "./kit/rig.mjs";
import { ball, bead, body, both, join, leaf, limb, mirrored, tube, vec } from "./kit/shape.mjs";
import { makeTail, makeWing, mixWing, wingbeat } from "./kit/wing.mjs";

const COLOURS = {
  black: "#1f2026", blue: "#242a3a", violet: "#2c2a3b", flight: "#22232f", under: "#383842",
  horn: "#474a51", eye: "#2b170d", light: "#f2efe6",
};

// It stands with its back at 40 degrees, 2 m to the crown, 2.7 m from beak to tail.
const LEAN = 50;

const wing = makeWing({
  parent: "Chest", shoulder: [0.27, 1.345, 0.085], lean: LEAN,
  arm: [0.27, 0.38, 0.35], thick: [0.08, 0.19], mantle: [0.8, 0.4],
  primaries: { count: 10, length: 1.72, width: 0.26 },
  secondaries: { count: 9, length: 0.95, width: 0.2 },
  pointed: 0.5, round: 0.85, curl: 0.05, blade: 0.012, stack: 0.006,
  open: { arm: [-12, 14, -17] },
  shut: { arm: [-96, 63, -88], converge: 2, dip: -9, fan: 4, meet: -2.5, roll: [56, 72, 88], tuck: 22 },
  colours: { arm: "blue", flight: "flight", covert: "black", under: "under", underCovert: "black", wrist: "black" },
});
/** How many corners one feather of the wing's mesh has. */
const BLADE = 45;
/**
 * The wings' mesh with its feathers' ends shaped: the five outermost narrow from their middle on, so they part
 * like fingers, and those by the body taper, so the closed wing thins out over the tail.
 */
function shaped({ vertices, faces }) {
  const out = vertices.map((v) => ({ ...v }));
  // The arm's feathers and their coverts come first, then the hand's.
  const hand = 9 + Math.round(9 * 0.8);
  const ends = [...[0, 1, 2, 3, 4].map((f) => [f, 0.6]), ...[5, 6, 7, 8, 9].map((f) => [hand + f, 0.42])];
  for (const from of [0, vertices.length / 2])
    for (const [f, narrow] of ends) {
      const own = out.slice(from + f * BLADE, from + (f + 1) * BLADE);
      const root = own[1].p;
      const tip = own.reduce((far, v) => (vec.len(vec.sub(v.p, root)) > vec.len(vec.sub(far, root)) ? v.p : far), root);
      const long = vec.len(vec.sub(tip, root));
      const along = vec.unit(vec.sub(tip, root));
      for (const v of own) {
        const s = vec.dot(vec.sub(v.p, root), along);
        if (s > long * 0.5) v.p = vec.mix(vec.add(root, vec.mul(along, s)), v.p, s > long * 0.85 ? narrow * 0.8 : narrow);
      }
    }
  return { vertices: out, faces };
}

const tail = makeTail({
  parent: "Hips", at: [0, 0.72, -0.68], lean: 63, count: 9, length: 1.09, width: 0.2, forked: -0.3, base: 0.16, arch: 32, round: 0.6, blade: 0.012, stack: 0.006,
  colours: { flight: "flight", under: "under" },
});

const pair = (name, { parent, at }) => ({
  [`${name}.L`]: { parent, at },
  [`${name}.R`]: { parent: parent.replace(/\.L$/, ".R"), at: [-at[0], at[1], at[2]] },
});
const FOOT = [0.17, 0.05, 0.06];
const BONES = {
  Hips: { parent: null, at: [0, 0.88, -0.3] },
  Chest: { parent: "Hips", at: [0, 1.08, -0.06] },
  Back: { parent: "Chest", at: [0, 1.34, -0.16] },
  Neck: { parent: "Chest", at: [0, 1.38, 0.24] },
  Nape: { parent: "Neck", at: [0, 1.58, 0.33] },
  Beard: { parent: "Nape", at: [0, 1.62, 0.5] },
  Head: { parent: "Nape", at: [0, 1.76, 0.38] },
  Jaw: { parent: "Head", at: [0, 1.755, 0.55] },
  Eyes: { parent: "Head", at: [0, 1.85, 0.53] },
  ...wing.bones,
  ...tail.bones,
  ...pair("Thigh", { parent: "Hips", at: [0.15, 0.76, -0.06] }),
  ...pair("Shin", { parent: "Thigh.L", at: [0.165, 0.37, -0.09] }),
  ...pair("Foot", { parent: "Shin.L", at: FOOT }),
};

async function torso() {
  const parts = [
    ball("Chest", [0, 1.13, 0.15], [0.31, 0.31, 0.42], { k: 0.12, turn: [-40, 0, 0] }),
    // Its back is broad and flat between the wings.
    ...both(limb("Chest", [0.13, 1.31, 0.06], [0.1, 1.03, -0.28], 0.165, 0.14, { k: 0.1 })),
    // The breast's feathers lie over the front of the closed wings.
    ...both(ball("Chest", [0.205, 1.32, 0.21], [0.135, 0.16, 0.17], { k: 0.12 })),
    ball("Hips", [0, 0.9, -0.22], [0.235, 0.28, 0.46], { k: 0.15, turn: [-40, 0, 0] }),
    limb("Hips", [0, 0.82, -0.42], [0, 0.69, -0.72], 0.13, 0.07, { k: 0.12 }),
    ball("Hips", [0, 0.72, -0.14], [0.22, 0.2, 0.28], { k: 0.12 }),
    limb("Neck", [0, 1.34, 0.24], [0, 1.58, 0.34], 0.24, 0.195, { k: 0.14 }),
    limb("Nape", [0, 1.58, 0.34], [0, 1.76, 0.38], 0.195, 0.17, { k: 0.1 }),
    ball("Head", [0, 1.84, 0.41], [0.15, 0.158, 0.21], { k: 0.08 }),
    limb("Head", [0, 1.85, 0.5], [0, 1.83, 0.64], 0.125, 0.085, { k: 0.06 }),
    ...both(limb("Thigh.L", [0.12, 0.76, 0], [0.165, 0.41, -0.07], 0.155, 0.075, { k: 0.14 })),
  ];
  return body(parts, BONES, {
    cell: 0.036, triangles: 900, soft: 0.14,
    paint: (p) => (p[2] > 0.4 && p[1] < 1.72 && p[1] > 1.22 ? "violet" : p[2] < 0.12 && p[1] > 1.02 - p[2] * 0.5 && p[2] > -0.46 && Math.abs(p[0]) < 0.22 ? "blue" : "black"),
  });
}

/** A skin through `sections`, each `{ bone, at: [[x, y, z], …] }` with its corners in the same order, closed at both ends. */
function loft(sections, mat) {
  const vertices = [];
  const faces = [];
  const middle = (pts) => vec.mul(pts.reduce((s, p) => vec.add(s, p), [0, 0, 0]), 1 / pts.length);
  const face = (corners, inside) => {
    let [a, b, c] = corners;
    let n = vec.cross(vec.sub(b.p, a.p), vec.sub(c.p, a.p));
    if (vec.len(n) < 1e-9) return;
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

// The beak, side on: `[z, ridge, edge, half width]` of its upper half, and `[z, edge, keel, half width]` of its lower.
const UPPER = [[0.56, 1.925, 1.765, 0.09], [0.67, 1.915, 1.765, 0.08], [0.79, 1.895, 1.765, 0.064], [0.9, 1.857, 1.76, 0.045], [0.98, 1.805, 1.745, 0.025], [1.02, 1.732, 1.722, 0.006]];
const LOWER = [[0.52, 1.763, 1.665, 0.08], [0.68, 1.763, 1.672, 0.066], [0.82, 1.763, 1.69, 0.05], [0.93, 1.758, 1.722, 0.03], [0.985, 1.746, 1.74, 0.008]];

function face() {
  const upper = (z, top, edge, w, bone = "Head") => ({ bone, at: [[0, top, z], [w * 0.62, top - (top - edge) * 0.3, z], [w, edge, z], [-w, edge, z], [-w * 0.62, top - (top - edge) * 0.3, z]] });
  const lower = (z, edge, keel, w) => ({ bone: "Jaw", at: [[w, edge, z], [w * 0.7, keel + (edge - keel) * 0.25, z], [0, keel, z], [-w * 0.7, keel + (edge - keel) * 0.25, z], [-w, edge, z]] });
  const left = [
    bead("Eyes", [0.108, 1.857, 0.565], [0.022, 0.032, 0.034], { mat: "eye", rows: 4, sides: 8 }),
    bead("Eyes", [0.126, 1.869, 0.578], 0.01, { mat: "light", rows: 3, sides: 5 }),
    // The bristles that lie over the beak's first half.
    leaf([
      { at: [0.075, 1.875, 0.56], w: 0.04, bone: "Head" },
      { at: [0.068, 1.858, 0.68], w: 0.034, bone: "Head" },
      { at: [0.05, 1.842, 0.79], w: 0, bone: "Head" },
    ], { face: [0.85, 0.5, 0], thick: 0.03, mat: "black" }),
  ];
  return join(loft(UPPER.map((r) => upper(...r)), "horn"), loft(LOWER.map((r) => lower(...r)), "horn"), left, left.map(mirrored));
}

/** The throat's long loose feathers: `[x, y, z, length]` where each starts. */
function beard() {
  const rows = [
    [0.045, 1.67, 0.575, 0.2], [0.1, 1.64, 0.53, 0.2],
    [0, 1.6, 0.56, 0.24], [0.08, 1.55, 0.535, 0.24], [0.15, 1.54, 0.46, 0.22],
    [0.045, 1.47, 0.525, 0.24], [0.125, 1.44, 0.48, 0.22],
  ];
  const one = ([x, y, z, long]) => {
    const out = [x * 0.35, -0.86, 0.3];
    const at = (s, off = 0) => [x + out[0] * long * s, y + out[1] * long * s, z + out[2] * long * s + off];
    return tube([
      { at: at(0, -0.03), r: [0.034, 0.02], bone: "Beard" }, { at: at(0.45, 0.008), r: [0.034, 0.018], bone: "Beard" }, { at: at(1, 0.02), r: 0, bone: "Beard" },
    ], { mat: "violet", sides: 4, up: [x * 4, 0.3, 1] });
  };
  return join(rows.flatMap((r) => (r[0] ? [one(r), mirrored(one(r))] : [one(r)])));
}

function legs() {
  const [x, y, z] = FOOT;
  const toe = (dx, dz, long) => {
    const at = (s, h) => [x + dx * long * s, h, z + dz * long * s];
    return tube([
      { at: at(0, 0.045), r: 0.034, bone: "Foot.L" },
      { at: at(0.55, 0.034), r: 0.032, bone: "Foot.L" },
      { at: at(1.08, 0.036), r: 0.023, bone: "Foot.L" },
      { at: at(1.38, 0.004), r: 0, bone: "Foot.L" },
    ], { mat: "horn", sides: 5 });
  };
  const shank = tube([
    { at: [0.165, 0.44, -0.08], r: 0.045, bone: "Thigh.L" },
    { at: [0.165, 0.37, -0.09], r: 0.048, bone: [["Thigh.L", 0.5], ["Shin.L", 0.5]] },
    { at: [0.167, 0.28, -0.045], r: 0.037, bone: "Shin.L" },
    { at: [0.169, 0.13, 0.025], r: 0.036, bone: "Shin.L" },
    { at: [x, y, z], r: 0.042, bone: "Foot.L" },
  ], { mat: "horn", sides: 6 });
  const left = join(shank, toe(-0.3, 0.95, 0.2), toe(0.12, 0.99, 0.24), toe(0.55, 0.83, 0.19), toe(-0.05, -1, 0.17));
  return join(left, mirrored(left));
}

const LEGS = Object.fromEntries(["L", "R"].flatMap((s) => {
  const leg = { upper: `Thigh.${s}`, lower: `Shin.${s}`, foot: `Foot.${s}`, bend: -1 };
  // In the air it lies back along the belly, its heel up among the feathers.
  return [[s, leg], [`${s} tucked`, { ...leg, pole: [0, 1, 0.1] }]];
}));

/**
 * What the raven does at a moment, in numbers that can be eased from one to the next:
 * - `x`, `y`, `z`: how far its hips are from where they stand; `nod` how far its body leans ahead of its rest, `chest` the chest more than the hips, `twist` the chest's turn;
 * - `neck`: how far its neck leans ahead of its rest, and `look` how far down the head looks, whatever the body does; `yaw`, `tilt` the head's turn and lean;
 * - `gape`: how far its beak is open; `beard`: how far its throat's feathers stand out; `lids`: 1 with its eyes shut;
 * - `fan`, `tail`: its tail's spread and lift; `flying`: 1 with its feet tucked up and a rider's seat level.
 */
const STILL = { x: 0, y: 0, z: 0, nod: 0, chest: 0, twist: 0, neck: 0, look: 0, yaw: 0, tilt: 0, gape: 0, beard: 0, lids: 0, fan: 0, tail: 0, tailTilt: 0, flying: 0 };
/** How far it leans ahead of its rest to fly level. */
const LEVEL = 40;
const TUCKED = [0.09, 0.51, -0.42];
const RAD = Math.PI / 180;
const facing = (nod, yaw = 0, tilt = 0) => new Quaternion().setFromEuler(new Euler(nod * RAD, yaw * RAD, tilt * RAD, "YXZ"));

/** A place on the hips, wherever they are. */
function onHips([x, y, z], { x: across, y: up, z: on, nod }) {
  const [, hy, hz] = BONES.Hips.at;
  const [dy, dz, a] = [y - hy, z - hz, nod * RAD];
  return [x + across, hy + up + dy * Math.cos(a) - dz * Math.sin(a), hz + on + dy * Math.sin(a) + dz * Math.cos(a)];
}

function posed(state, left, right = left) {
  const s = { ...STILL, ...state };
  // Which way each part faces, and so how far it turns from the one before.
  const hips = facing(s.nod);
  const chest = facing(s.nod + s.chest, s.twist);
  const neck = facing(s.neck, s.yaw * 0.3 + s.twist * 0.6, s.tilt * 0.2);
  const nape = facing(lerp(s.neck, s.look, 0.3), s.yaw * 0.62, s.tilt * 0.5);
  const head = facing(s.look, s.yaw, s.tilt);
  const from = (above, q) => above.clone().invert().multiply(q);
  const foot = (side) => (s.flying ? { at: onHips([side * TUCKED[0], TUCKED[1], TUCKED[2]], s), pitch: s.nod + 137 } : { at: [side * FOOT[0], FOOT[1], FOOT[2]] });
  const name = s.flying ? " tucked" : "";
  return {
    move: { Hips: [s.x, s.y, s.z] },
    turn: {
      Hips: hips, Chest: from(hips, chest), Neck: from(chest, neck), Nape: from(neck, nape), Head: from(nape, head),
      Back: from(chest, facing(s.nod + s.chest - LEVEL * s.flying, s.twist)),
      Jaw: [s.gape, 0, 0], Beard: [-s.beard, 0, 0],
      ...wing.pose("L", left), ...wing.pose("R", right),
      ...tail.pose({ spread: s.fan, lift: s.tail, tilt: s.tailTilt }),
    },
    size: { Eyes: [1, 1 - 0.92 * s.lids, 1] },
    feet: { [`L${name}`]: foot(1), [`R${name}`]: foot(-1) },
  };
}

/** The lids come down and up again about `at`. */
const blink = (t, at, long = 0.2) => between(t, at - long / 2, at - long * 0.1) - between(t, at + long * 0.1, at + long / 2);
/** Up to 1 between `a` and `b`, and down again between `c` and `d`. */
const held = (t, a, b, c, d) => between(t, a, b) - between(t, c, d);

const SHUT = { fold: 1, lift: 0, sweep: 0, twist: 0, tip: 0, tipTwist: 0, bend: 0, spread: 0.5, flex: 0 };

const IDLE = 6;
function idle(p, t) {
  // A raven looks about in jerks, and holds still between them.
  const yaw = keyed([[0, 0], [0.45, 0], [0.6, 30], [0.95, 30], [1.1, 64], [1.9, 64], [2.08, 14], [3.3, 14], [3.46, -34], [3.75, -34], [3.88, -68], [4.55, -68], [4.75, 0], [IDLE, 0]]);
  const look = keyed([[0, 0], [0.45, 0], [0.6, -5], [0.95, -5], [1.1, 7], [1.5, 7], [1.62, 1], [1.9, 1], [2.08, -4], [2.4, -4], [2.7, -11], [3.0, -11], [3.3, -2], [3.75, -2], [3.88, 9], [4.55, 9], [4.75, 0], [IDLE, 0]]);
  const tilt = keyed([[0, 0], [0.95, 0], [1.1, 9], [1.5, 9], [1.62, -6], [1.9, -6], [2.08, 0], [3.75, 0], [3.88, -13], [4.55, -13], [4.75, 0], [IDLE, 0]]);
  const settle = (at) => keyed([[0, 0], [at, 0], [at + 0.16, 1], [at + 0.32, 0.25], [at + 0.48, 0.75], [at + 0.8, 0], [IDLE, 0]])(t);
  const [l, r] = [settle(4.88), settle(5.0)];
  const both = Math.max(l, r);
  const breath = 0.5 - 0.5 * wave(p, 0, 2);
  const ruffled = held(t, 2.4, 2.75, 3.0, 3.45);
  const dip = held(t, 1.15, 1.35, 1.4, 1.75) + 0.6 * held(t, 5.35, 5.5, 5.55, 5.85);
  const open = (k) => ({ ...SHUT, fold: 1 - 0.09 * k, lift: 15 * k + 1.2 * breath, sweep: -5 * k });
  const round = yaw(t - 0.1);
  return posed({
    x: 0.012 * Math.sin(round * RAD), y: 0.008 * breath - 0.012 * both - 0.01 * ruffled, nod: 3 * both - 1.5 * ruffled + 1.5 * dip, chest: -1.2 * breath, twist: round * 0.07,
    neck: -0.6 * breath - 5 * ruffled + 4 * both, look: look(t), yaw: yaw(t), tilt: tilt(t),
    gape: 5 * ruffled, beard: 3 * breath + 30 * ruffled + 6 * both, fan: 5 * both + 3 * dip, tail: -10 * dip + 5 * both,
    lids: blink(t, 0.52) + blink(t, 2.0) + blink(t, 3.38) + blink(t, 4.66, 0.26),
  }, open(l), open(r));
}

const BEAT = 1.35;
const ALOFT = 0.86;
/** The body and the wings at `phase` of the beat, counted in beats: 0 is the top. `glide` 1 holds the wings out. */
function flight(phase, glide = 0) {
  const work = 1 - glide;
  const beat = wingbeat(phase, { up: 44, down: -31, share: 0.54, lag: 0.15, bend: 0.52, twist: 9, tipTwist: 6, sweep: 7, flex: 17 });
  const flap = mixWing(beat, { fold: 0, lift: 7, tip: 6, sweep: 4, bend: 0.05, spread: 0.85, flex: 7 }, glide);
  // The body goes up as the wings go down, and sinks as they come up; the neck takes up some of it.
  const heave = -wave(phase, 0.08) * work;
  return {
    wing: flap,
    state: {
      ...STILL, flying: 1, y: ALOFT + 0.075 * heave - 0.02 * glide, nod: LEVEL - 2 * wave(phase, 0.3) * work, chest: 1.5 * wave(phase, 0.12) * work,
      neck: 34 + 4 * heave, look: 3 + 1.5 * wave(phase, 0.35) * work, beard: 4 + 5 * wave(phase, 0.45) * work,
      fan: 20 + 5 * glide + 3 * wave(phase, 0.4) * work, tail: -14 - 5 * wave(phase, 0.45) * work,
    },
  };
}

const BEATS = 4;
/** Three heavy beats, then a glide that takes the place of the fourth. */
function flying(p) {
  const { state, wing: flap } = flight(p * BEATS, held(p, 0.79, 0.86, 0.91, 0.995));
  return posed(state, flap);
}

const ASKING = 2.6;
/** It looks back at the one it carries, holds its beak wide open for food, snaps it shut, swallows, and looks ahead again. */
function flyingOpenBeak(p, t) {
  // The second beat is a shallow one, so the wings don't rise between it and the man, nor hide the beak from the side.
  const { state, wing: flap } = flight(p * 2, 0.8 * held(t, 0.75, 1.15, 1.5, 2.05));
  const back = held(t, 0.1, 0.55, 1.95, 2.45);
  const gape = keyed([[0, 0], [0.34, 0], [0.54, 50], [0.75, 46], [1.6, 52], [1.71, 0], [ASKING, 0]])(t);
  const gulp = held(t, 1.76, 1.87, 1.9, 2.06);
  return posed({
    ...state, neck: lerp(state.neck, -16, back) + 7 * gulp, look: lerp(state.look, -20, back) - 10 * gulp, yaw: 142 * back, tilt: -6 * back,
    twist: 5 * back, gape, beard: state.beard + gape * 0.45 + 22 * gulp, lids: held(t, 1.66, 1.73, 1.8, 1.9),
  }, flap);
}

export default async function raven() {
  const rig = makeRig(BONES);
  const mesh = join(await torso(), face(), beard(), legs(), shaped(wing.mesh), tail.mesh);
  const clips = [
    clip(rig, LEGS, { name: "Idle", seconds: IDLE, pose: idle }),
    clip(rig, LEGS, { name: "Flying", seconds: BEAT * BEATS, fps: 24, pose: flying }),
    clip(rig, LEGS, { name: "FlyingOpenBeak", seconds: ASKING, loop: false, pose: flyingOpenBeak }),
  ];
  return animalDocument({ mesh, rig, colours: COLOURS, clips });
}
