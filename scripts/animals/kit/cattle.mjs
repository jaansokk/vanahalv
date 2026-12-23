// The cow and the bull of one pack have the same skeleton and nearly the same mesh. This opens either, gives it
// the outline and the legs it is told, ties them to their joints anew, and makes it stand, graze and walk.

import { Vector3 } from "three";
import { animalDocument } from "./glb.mjs";
import { clamp, clip, gait, keyed, lerp, smooth, wave } from "./motion.mjs";
import { openPacked, skinOf } from "./pack.mjs";
import { makeRig, poseOf, worldOf } from "./rig.mjs";

const SIDES = ["L", "R"];
const sum = (list) => list.reduce((a, b) => a + b, 0);
/** The share of a point's weights that the bones named by `which` hold. */
export const share = (weights, which) => sum(Object.entries(weights).filter(([n]) => which.test(n)).map(([, w]) => w));
/** Straight lines through keys `[[at, value], …]`, held beyond the ends. A value is a number or a list. */
export const line = (keys) => (at) => {
  const i = keys.findIndex(([k]) => k > at);
  if (i === 0) return keys[0][1];
  if (i < 0) return keys[keys.length - 1][1];
  const [[a, v], [b, w]] = [keys[i - 1], keys[i]];
  return lerp(v, w, (at - a) / (b - a));
};

/** Metres for one of the pack's units, at 1.1 m to the withers. The outline below sets the size, and this what it leaves as it was. */
const UNIT = 0.2412;
/** Targets the pack's modelling program bent the legs with, which hold no point of the body. */
const UNUSED = /^PoleTarget/;
/** In the pack the feet stood apart from the legs. */
const HELD_BY = Object.fromEntries(SIDES.flatMap((s) => [[`IKFrontLeg.${s}`, `FrontLowerLeg.${s}`], [`IKBackLeg.${s}`, `BackLowerLeg.${s}`]]));
/** The bones that become part of another. */
const JOINED = { FFB: "IKBackLeg", BackShoulder: "Back", Body: "Torso", Tail1: "Back" };
const FRONT = /^(Front|IKFront|FF\.)/;
const HIND = /^(Back(Upper|Lower)?Leg|IKBack)/;
const TAIL = /^Tail/;
export const TAILS = [2, 3, 4, 5, 6, 7].map((i) => `Tail${i}`);

// The pack's own outline, in its units: the line of its back, of its belly without the udder, and the middle of its legs, `[x, z]` by height.
const BACK = line([[-2.68, 3.95], [-2.5, 4.34], [-2.3, 4.42], [-1.67, 4.5], [-0.96, 4.47], [-0.54, 4.42], [0, 4.4], [0.46, 4.38], [1.15, 4.43], [1.44, 4.5], [1.68, 4.53], [2.04, 4.45], [2.33, 4.41], [2.98, 4.33], [3.46, 4.3], [3.6, 4.32], [4, 4.44]]);
const BELLY = line([[-2.7, 2], [-1.5, 2.05], [-0.8, 1.95], [0, 1.87], [0.47, 1.9], [1.02, 2.02], [1.29, 2.09], [2.14, 2.07], [2.45, 2.13], [2.63, 2.35], [3.02, 2.6], [3.39, 2.86], [3.72, 2.94], [4.3, 2.95]]);
const FRONT_LEG = line([[0, [0.61, 2.1]], [0.15, [0.61, 2.04]], [0.39, [0.61, 1.93]], [0.9, [0.61, 1.85]], [1.2, [0.61, 1.87]], [1.55, [0.64, 1.86]], [1.85, [0.68, 1.89]], [2.2, [0.68, 1.9]]]);
const HIND_LEG = line([[0, [0.58, -2.26]], [0.15, [0.58, -2.3]], [0.39, [0.58, -2.38]], [0.9, [0.56, -2.48]], [1.27, [0.55, -2.64]], [1.55, [0.54, -2.6]], [2.1, [0.55, -2.42]], [2.6, [0.56, -2.2]]]);
/** The heights a section's half widths are given at, as shares from the belly to the back. */
const LEVELS = [0.04, 0.2, 0.38, 0.6, 0.8, 0.97];

/**
 * Opens a pack's cow or bull as ./pack.mjs `openPacked` does and gives it the outline `form`, in metres, faces +z:
 * - `along` `[[pack's z, z], …]`: where each part of the trunk and the neck comes to stand.
 * - `trunk` `[[z, back, belly, [half widths]], …]`: its sections from the rump to the nape, the widths at `LEVELS`.
 * - `under` `[[pack's z, pack's height], …]`: the line of the pack's belly, where it isn't the cow's.
 * - `front` and `hind` `[[pack's height, height, x, z, thick, wide], …]`: each leg from the ground up: its middle and how
 *   much thicker and wider it is than the pack's.
 * - `armpit`: the pack's height from which the front leg goes over into the trunk, 2.25 by default.
 * - `head`: `poll` and `muzzle`, the ends of its face, and `mouth`, the front of its mouth, `[y, z]`, and `deep` and `wide`, `[[share of the way, times], …]`.
 * - `ear`: its `root` and its `tip`, and `size`, how much taller and thicker it is.
 * - `tail`: its middle line `[[y, z], …]`, and `thick`, `[[share, times], …]`.
 * - `joints`: `{ bone: [x, y, z] }`, with .L for the left one.
 * - `horns`: whether it keeps them.
 */
export async function openCattle(bytes, form) {
  const opened = await openPacked(bytes, { unused: UNUSED, heldBy: HELD_BY });
  const faces = opened.faces.filter((f) => form.horns || f.mat !== "Horns");
  const horned = new Set(faces.filter((f) => f.mat === "Horns").flatMap((f) => f.v));
  // Only the points that are left, and each bone that joins another gives it its hold.
  const kept = [...new Set(faces.flatMap((f) => f.v))];
  const to = new Map(kept.map((i, k) => [i, k]));
  const points = kept.map((i) => {
    const weights = {};
    for (const [n, w] of Object.entries(opened.points[i].weights)) {
      const [, name, side] = /^(.*?)(\.[LR])?$/.exec(n);
      const into = JOINED[name] ? JOINED[name] + (JOINED[name].startsWith("IK") ? side : "") : n;
      weights[into] = (weights[into] ?? 0) + w;
    }
    return { p: opened.points[i].p, weights, horn: horned.has(i) };
  });
  for (const f of faces) f.v = f.v.map((i) => to.get(i));

  const along = line(form.along);
  const below = form.under ? line(form.under) : BELLY;
  const trunk = line(form.trunk.map(([z, back, belly, wide]) => [z, [back, belly, ...wide]]));
  const girth = girthOf(points, faces);
  const head = headOf(form.head);
  const [front, hind] = [form.front, form.hind].map((keys) => line(keys.map(([y, ...rest]) => [y, rest])));
  const tail = tailOf(form.tail);
  const shaped = points.map(({ p: [x, y, z], weights, horn }) => {
    const [side, out] = [x < 0 ? -1 : 1, Math.abs(x)];
    // The trunk and the neck, section by section.
    const [under, over] = [below(z), BACK(z)];
    const up = (y - under) / (over - under);
    const at = along(z);
    const [back, belly, ...wide] = trunk(at);
    const own = girth(y, z) || out || 1;
    let to = [Math.min(1, out / own) * line(LEVELS.map((l, i) => [l, wide[i]]))(up), belly + clamp(up, 0, 1.02) * (back - belly), at];
    const leg = (keys, middle, k) => {
      if (k <= 0) return;
      const [height, lx, lz, thick, broad] = keys(y);
      const [mx, mz] = middle(y);
      to = lerp(to, [lx + (out - mx) * UNIT * broad, height, lz + (z - mz) * UNIT * thick], k);
    };
    if (out > 0.15 && share(weights, FRONT) > 0.3) leg(front, FRONT_LEG, smooth(((form.armpit ?? 2.25) - y) / 0.4));
    if (out > 0.15 && share(weights, HIND) > 0.3) leg(hind, HIND_LEG, smooth((2.75 - y) / 0.6) * smooth((-1.4 - z) / 0.45));
    const faced = horn ? 1 : smooth((z - 3.45) / 0.4);
    if (faced) to = lerp(to, head([out, y, z]), faced);
    const eared = !horn && z < 3.97 && y > 3.86 && z > 3.6 ? smooth((out - 0.54) / 0.1) : 0;
    if (eared) to = lerp(to, earAt(form.ear, [out, y, z]), eared);
    const hung = smooth((share(weights, TAIL) - 0.5) / 0.35);
    if (hung) to = lerp(to, tail([out, y, z]), hung);
    return { p: [side * to[0], to[1], to[2]], weights: { ...weights }, ear: eared, tail: hung, horn, was: [x, y, z] };
  });
  const bones = skeleton(form.joints);
  for (const q of shaped) tie(q, form);
  return { points: shaped, faces, bones };
}

/** How far out the body reaches at a height and a place along it, in the pack's units: `girth(y, z)`. */
function girthOf(points, faces) {
  const sides = faces.filter((f) => f.mat !== "Horns" && f.v.every((i) => points[i].p[0] > -1e-6 && share(points[i].weights, TAIL) < 0.5)).map((f) => f.v.map((i) => points[i].p));
  return (y, z) => {
    let most = 0;
    for (const [a, b, c] of sides) {
      const whole = (b[2] - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (b[1] - a[1]);
      if (Math.abs(whole) < 1e-9) continue;
      const v = ((z - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (y - a[1])) / whole;
      const w = ((b[2] - a[2]) * (y - a[1]) - (z - a[2]) * (b[1] - a[1])) / whole;
      if (v > -1e-4 && w > -1e-4 && v + w < 1.0001) most = Math.max(most, a[0] + (b[0] - a[0]) * v + (c[0] - a[0]) * w);
    }
    return most;
  };
}

/** The ends of the pack's face, `[y, z]`. */
const FACE = [[4.36, 3.97], [3.02, 5.02]];
const between = ([a, b]) => {
  const d = [b[0] - a[0], b[1] - a[1]];
  const long = Math.hypot(...d);
  return { long, d: d.map((v) => v / long) };
};
function headOf({ poll, muzzle, deep, wide }) {
  const [was, now] = [between(FACE), between([poll, muzzle])];
  const [depth, width] = [line(deep), line(wide)];
  return ([x, y, z]) => {
    const [dy, dz] = [y - FACE[0][0], z - FACE[0][1]];
    const a = (dy * was.d[0] + dz * was.d[1]) / was.long;
    // How far it stands out before the line of the face.
    const s = (dy * was.d[1] - dz * was.d[0]) * UNIT * depth(clamp(a));
    return [x * UNIT * width(clamp(a)), poll[0] + now.d[0] * now.long * a + now.d[1] * s, poll[1] + now.d[1] * now.long * a - now.d[0] * s];
  };
}

function earAt({ root, tip, size }, [x, y, z]) {
  const u = (x - 0.53) / 0.63;
  const middle = lerp(root, tip, u);
  return [middle[0], middle[1] + (y - 4.03 - 0.12 * u) * UNIT * size[0], middle[2] + (z - 3.83) * UNIT * size[1]];
}

/** The pack's tail, `[y, z]` from its root to its tip. */
const TAIL_LINE = [[4.13, -2.5], [3.96, -2.76], [3.56, -2.86], [2.9, -2.87], [2.2, -2.89], [1.71, -2.93]];
function tailOf({ line: laid, thick }) {
  const times = line(thick);
  const lengths = (l) => l.slice(1).map((b, i) => Math.hypot(b[0] - l[i][0], b[1] - l[i][1]));
  const [was, now] = [lengths(TAIL_LINE), lengths(laid)];
  return ([x, y, z]) => {
    let best = null;
    TAIL_LINE.slice(1).forEach((b, i) => {
      const a = TAIL_LINE[i];
      const d = [(b[0] - a[0]) / was[i], (b[1] - a[1]) / was[i]];
      const u = clamp((y - a[0]) * d[0] + (z - a[1]) * d[1], 0, was[i]);
      const off = [y - a[0] - d[0] * u, z - a[1] - d[1] * u];
      const far = Math.hypot(...off);
      if (!best || far < best.far - 1e-9) best = { far, along: (sum(was.slice(0, i)) + u) / sum(was), side: off[0] * -d[1] + off[1] * d[0] };
    });
    let left = best.along * sum(now);
    let i = 0;
    while (i < now.length - 1 && left > now[i]) left -= now[i++];
    const d = [0, 1].map((k) => (laid[i + 1][k] - laid[i][k]) / now[i]);
    const k = UNIT * times(best.along);
    return [x * k, laid[i][0] + d[0] * left - d[1] * best.side * k, laid[i][1] + d[1] * left + d[0] * best.side * k];
  };
}

/** Which bone holds which. `Belly` swells with the breath, and `Jaw` chews. */
const PARENTS = {
  Body: null, Back: "Body", Torso: "Back", Belly: "Torso", Torso2: "Torso", Torso3: "Torso2", Neck1: "Torso3", Neck2: "Neck1", Neck3: "Neck2", Head: "Neck3", Jaw: "Head", "Ear.L": "Head",
  "FrontShoulder.L": "Torso2", "FrontUpperLeg.L": "FrontShoulder.L", "FrontLowerLeg.L": "FrontUpperLeg.L", "IKFrontLeg.L": "FrontLowerLeg.L", "FF.L": "IKFrontLeg.L",
  "BackLeg.L": "Back", "BackUpperLeg.L": "BackLeg.L", "BackLowerLeg.L": "BackUpperLeg.L", "IKBackLeg.L": "BackLowerLeg.L",
  Tail2: "Back", Tail3: "Tail2", Tail4: "Tail3", Tail5: "Tail4", Tail6: "Tail5", Tail7: "Tail6",
};
function skeleton(joints) {
  const bones = {};
  for (const [n, parent] of Object.entries(PARENTS)) {
    if (!joints[n]) throw new Error(`no place for the joint ${n}`);
    bones[n] = { parent, at: joints[n] };
    if (n.endsWith(".L")) bones[n.replace(".L", ".R")] = { parent: parent.replace(".L", ".R"), at: [-joints[n][0], joints[n][1], joints[n][2]] };
  }
  return bones;
}

/** Ties a point to its bones anew, by where it stands now. */
function tie(q, { joints, head: { mouth } }) {
  const [x, y, z] = q.p;
  // The line of the mouth, from the jaw's joint: down and ahead.
  const chin = [joints.Jaw[1] - mouth[0], mouth[1] - joints.Jaw[2]];
  const long = Math.hypot(...chin);
  const s = x < 0 ? "R" : "L";
  const at = (n) => joints[`${n}.L`];
  /** 0 below joint `n` and 1 above it, over `soft` metres. */
  const above = (n, soft) => smooth((y - at(n)[1]) / soft + 0.5);
  const w = q.weights;
  const give = (from, to, k) => {
    const gone = (w[from] ?? 0) * k;
    if (!gone) return;
    w[from] -= gone;
    w[to] = (w[to] ?? 0) + gone;
  };
  if (q.tail > 0.5) {
    // Each part of the tail turns with the joint above it.
    const i = TAILS.findLastIndex((n) => joints[n][1] >= y - 0.012);
    const [n, next] = [TAILS[Math.max(0, i)], TAILS[i + 1]];
    const k = next ? smooth(((joints[n][1] - y) / (joints[n][1] - joints[next][1]) - 0.5) * 1.0) : 0;
    q.weights = next && i >= 0 ? { [n]: 1 - k, [next]: k } : { [n]: 1 };
  } else if (q.ear > 0) q.weights = { Head: 1 - q.ear, [`Ear.${s}`]: q.ear };
  else if (share(w, FRONT) > 0.3 && Math.abs(q.was[0]) > 0.15 && y < at("FrontLowerLeg")[1] + 0.06 && Math.abs(z - at("FrontLowerLeg")[2]) < 0.16) {
    const [foot, knee, elbow] = [above("FF", 0.05), above("IKFrontLeg", 0.1), above("FrontLowerLeg", 0.16)];
    q.weights = { [`FF.${s}`]: 1 - foot, [`IKFrontLeg.${s}`]: foot * (1 - knee), [`FrontLowerLeg.${s}`]: knee * (1 - elbow), [`FrontUpperLeg.${s}`]: knee * elbow };
    // The chest behind the elbow stays where it is.
    const chest = smooth((at("FrontLowerLeg")[2] - 0.01 - z) / 0.05) * smooth((y - at("FrontLowerLeg")[1] + 0.13) / 0.05);
    q.weights = { ...Object.fromEntries(Object.entries(q.weights).map(([n, v]) => [n, v * (1 - chest)])), Torso2: chest };
  } else if (share(w, HIND) > 0.3 && Math.abs(q.was[0]) > 0.15 && y < at("BackUpperLeg")[1] + 0.07 && z < at("BackUpperLeg")[2] + 0.02) {
    const [foot, hock, knee] = [above("IKBackLeg", 0.05), above("BackLowerLeg", 0.09), above("BackUpperLeg", 0.2)];
    q.weights = { [`IKBackLeg.${s}`]: 1 - foot, [`BackLowerLeg.${s}`]: foot * (1 - hock), [`BackUpperLeg.${s}`]: hock * (1 - knee), [`BackLeg.${s}`]: hock * knee };
  } else {
    // The top of a haunch stays with the hips and the top of a shoulder with its blade, or a bent leg would lift them.
    for (const side of SIDES) {
      give(`BackUpperLeg.${side}`, `BackLeg.${side}`, 1);
      give(`BackLeg.${side}`, z > at("BackUpperLeg")[2] - 0.02 ? "Torso" : "Back", smooth((y - at("BackUpperLeg")[1] - 0.065) / 0.24));
      give(`BackLeg.${side}`, "Torso", smooth((z - at("BackUpperLeg")[2] - 0.02) / 0.12));
      give(`FrontLowerLeg.${side}`, `FrontUpperLeg.${side}`, 1);
      give(`FrontUpperLeg.${side}`, `FrontShoulder.${side}`, smooth((y - at("FrontLowerLeg")[1] - 0.045) / 0.2));
      give(`FrontUpperLeg.${side}`, "Torso2", smooth((at("FrontLowerLeg")[2] - 0.02 - z) / 0.1));
      // The chest between the legs, and the brisket, don't swing with them.
      if (Math.abs(q.was[0]) < 0.15) give(`FrontUpperLeg.${side}`, "Torso2", 1), give(`FrontShoulder.${side}`, "Torso2", 1);
    }
  }
  // The flanks swell with the breath, least along the back.
  const breath = smooth(1 - Math.hypot((z - joints.Belly[2]) / 0.42, (y - joints.Belly[1]) / 0.36)) * 0.9;
  for (const n of ["Torso", "Torso2", "Torso3"]) if (q.weights[n]) give(n, "Belly", breath);
  // The lower jaw, from the corner of the mouth to the chin.
  if (q.weights.Head > 0.5 && !q.horn) {
    const [d, e] = [z - joints.Jaw[2], joints.Jaw[1] - y];
    const [ahead, below] = [(d * chin[1] + e * chin[0]) / long, (e * chin[1] - d * chin[0]) / long];
    give("Head", "Jaw", smooth(ahead / 0.1) * smooth((below + 0.012) / 0.03));
  }
  for (const [n, v] of Object.entries(q.weights)) if (!(v > 0.004)) delete q.weights[n];
}

/** Adds a mesh made with ./shape.mjs to an opened animal. */
export function attach({ points, faces }, { vertices, faces: added }) {
  const first = points.length;
  for (const v of vertices) points.push({ p: v.p, weights: Object.fromEntries(v.weights) });
  for (const f of added) faces.push({ v: f.v.map((i) => first + i), mat: f.mat, flat: {} });
}

/** The legs, for ./rig.mjs `plant`. `FL` is the front left one. */
export const LEGS = Object.fromEntries(
  SIDES.flatMap((s) => [
    [`F${s}`, { upper: `FrontUpperLeg.${s}`, lower: `FrontLowerLeg.${s}`, ankle: `IKFrontLeg.${s}`, foot: `FF.${s}`, bend: -1 }],
    [`H${s}`, { upper: `BackLeg.${s}`, lower: `BackUpperLeg.${s}`, ankle: `BackLowerLeg.${s}`, foot: `IKBackLeg.${s}`, bend: 1 }],
  ]),
);

/** Its skeleton, `rig`, and where each foot stands and what of its hoof it rolls over, as ./motion.mjs `gait` takes them. */
export function alive(body) {
  const rig = makeRig(body.bones);
  const feet = Object.fromEntries(
    Object.entries(LEGS).map(([leg, { foot }]) => {
      const at = body.bones[foot].at;
      const sole = body.points.filter((q) => (q.weights[foot] ?? 0) > 0.6 && q.p[1] < 0.015).map((q) => q.p[2] - at[2]);
      return [leg, { home: at, toe: [-at[1], Math.max(...sole)], heel: [-at[1], Math.min(...sole)] }];
    }),
  );
  return { ...body, rig, feet };
}

/**
 * Its document, with its skin painted as ./pack.mjs `skinOf` takes it. `marks` are then drawn on it with clean edges,
 * `[[colour, over, inside], …]`: what is `over` one of those colours and where `inside(p)` is above 0 takes the new one.
 */
export const cattleDocument = (it, { paint, colours, clips, marks = [] }) => animalDocument({ mesh: marks.reduce(marked, skinOf(it, paint)), rig: it.rig, colours, clips });

/** Cuts the faces along a marking's edge and colours what is inside it. */
function marked({ vertices, faces }, [colour, over, inside]) {
  const points = [...vertices];
  const out = [];
  for (const f of faces) {
    const d = f.v.map((i) => inside(points[i].p));
    if (!over.includes(f.mat) || d.every((v) => v <= 0)) {
      out.push(f);
      continue;
    }
    const parts = { in: [], out: [] };
    f.v.forEach((i, e) => {
      const j = (e + 1) % 3;
      parts[d[e] > 0 ? "in" : "out"].push(i);
      if (d[e] > 0 === d[j] > 0) return;
      const [a, b, t] = [points[i], points[f.v[j]], d[e] / (d[e] - d[j])];
      const held = {};
      for (const [q, k] of [[a, 1 - t], [b, t]]) for (const [n, w] of q.weights) held[n] = (held[n] ?? 0) + w * k;
      const c = points.push({ p: lerp(a.p, b.p, t), n: a.n, weights: Object.entries(held) }) - 1;
      parts.in.push(c);
      parts.out.push(c);
    });
    for (const [side, mat] of [["in", colour], ["out", f.mat]]) for (let k = 1; k + 1 < parts[side].length; k++) out.push({ v: [parts[side][0], parts[side][k], parts[side][k + 1]], mat });
  }
  return { vertices: points, faces: out };
}

/**
 * Where every foot stands at rest, or `[x, z]` metres from there: `{ FL: [0, 0.15] }`. A third number lifts it, in metres,
 * and a fourth tips it up on its toe, with a fifth for how far the bone above it leans, in degrees.
 */
export const standing = (it, moved = {}) =>
  Object.fromEntries(
    Object.entries(it.feet).map(([leg, { home: [x, y, z], toe }]) => {
      const [dx = 0, dz = 0, up = 0, pitch = 0, ankle = 0] = moved[leg] ?? [];
      const at = [x + dx, y, z + dz];
      if (!up && !pitch) return [leg, { at, ankle }];
      const [c, s] = [Math.cos((pitch * Math.PI) / 180), Math.sin((pitch * Math.PI) / 180)];
      return [leg, { at: [at[0], y + up + toe[0] - (toe[0] * c - toe[1] * s), at[2] + toe[1] - (toe[0] * s + toe[1] * c)], pitch, ankle }];
    }),
  );

/** A quick flick, there and back twice, from `at` on, and nothing for the rest of the cycle. */
export const flick = (at, long = 0.05) => keyed([[0, 0], [at, 0], [at + long * 0.2, 1], [at + long * 0.45, 0.15], [at + long * 0.65, 0.8], [at + long, 0], [1, 0]]);
/** An ear laid back and shaken: `side` is 1 for the left one. */
export const ear = (side, k, lie = 0) => [-14 * k, side * 24 * k, side * (-16 * k - lie)];
/** The jaw's round: down, to one side as it closes, and back. */
export const chew = (k, size = 1) => [size * 3.4 * (1 - wave(k)) * 0.5, size * 4.5 * wave(k, 0.6), 0];
/** The tail hanging and swinging: `[ahead, to its left]` in degrees for each of its bones, the lower ones later. */
export const swung = (by) => Object.fromEntries(TAILS.map((n, i) => { const [a, b] = by(i); return [n, [a, 0, b]]; }));

/**
 * Stands heavily and chews: its weight goes from one side to the other, its flanks breathe, one ear flicks and then
 * the other, and its tail swings once against flies.
 * - `chews`: how many in the whole; `breaths` likewise. `whip`: how far the tail swings, times.
 */
export function idle(it, { seconds = 6, chews = 7, breaths = 2, whip = 1 } = {}) {
  // It stops to swallow.
  const chewing = keyed([[0, 1], [0.56, 1], [0.6, 0], [0.7, 0], [0.75, 1], [1, 1]]);
  const swallow = keyed([[0, 0], [0.58, 0], [0.64, 1], [0.72, 0], [1, 0]]);
  const lean = keyed([[0, 0], [0.12, 0], [0.34, 1], [0.62, 1], [0.88, 0], [1, 0]]);
  const look = keyed([[0, 0], [0.24, 0], [0.4, 1], [0.6, 0.9], [0.8, 0], [1, 0]]);
  const [left, right] = [flick(0.16), flick(0.78)];
  // Out to one side, over to the other, and out in smaller swings.
  const swat = keyed([[0, 0], [0.36, 0], [0.41, -0.35], [0.48, 1], [0.56, -0.7], [0.65, 0.3], [0.75, -0.1], [0.84, 0], [1, 0]]);
  const breath = keyed([[0, 0], [0.42, 1], [0.52, 1], [0.95, 0], [1, 0]]);
  return clip(it.rig, LEGS, {
    name: "Idle",
    seconds,
    pose: (p) => {
      const full = breath((p * breaths) % 1);
      const [l, g] = [lean(p), look(p)];
      const bob = 0.5 - 0.5 * wave(p, 0, chews);
      return {
        move: { Body: [0.018 * l, -0.004 * l, 0] },
        size: { Belly: [1 + 0.05 * full, 1 + 0.018 * full, 1] },
        turn: {
          Back: [0, 0, 1.6 * l],
          Torso: [0, 0, -1.2 * l],
          Neck1: [1.5 * g - 0.5 * full, 4 * g, 0],
          Neck2: [1.5 * g - 2 * swallow(p), 4 * g, 0],
          Neck3: [0, 3 * g, 0],
          Head: [0.8 * bob * chewing(p) + 3.5 * swallow(p) - 2 * g, 4 * g, 1.5 * g],
          Jaw: chew(p * chews, chewing(p)),
          "Ear.L": ear(1, left(p)),
          "Ear.R": ear(-1, right(p)),
          ...swung((i) => { const k = whip * (swat(clamp(p - 0.012 * i)) || 0); return [-1.5 * Math.abs(k), k * [16, 14, 13, 12, 12, 14][i]]; }),
        },
        feet: standing(it),
      };
    },
  });
}

/**
 * Turns the neck down until the mouth is `height` above the ground: `poseAt(k)` is a pose whose neck is bent `k` times.
 * Returns that pose.
 */
function reach(it, poseAt, height) {
  const front = Math.max(...it.points.map((q) => q.p[2])) - 0.1;
  const mouth = it.points.filter((q) => (q.weights.Head ?? 0) + (q.weights.Jaw ?? 0) > 0.9 && q.p[2] > front);
  const lowest = (pose) => {
    const world = worldOf(it.rig, pose);
    const at = new Vector3();
    return Math.min(...mouth.map((q) => at.set(...q.p).sub(it.rig.rest.Head.wt).applyMatrix4(world.Head).y));
  };
  let [a, b] = [0.4, 1.6];
  for (let i = 0; i < 18; i++) {
    const k = (a + b) / 2;
    if (lowest(poseOf(it.rig, {}, poseAt(k))) > height) a = k;
    else b = k;
  }
  return poseAt((a + b) / 2);
}

/**
 * Grazes, one front foot a little ahead: it tears at the grass with small pulls to one side, moves its head to the next
 * tuft, and back to the first.
 * - `ahead`: how far each foot stands from its place, `[x, z]`. `neck`: how far each bone of the neck and the
 *   shoulders bends, and `face` how far its head stays up from them, in degrees. `lean`: how far it leans over its front feet.
 */
export function eating(it, { seconds = 5, ahead = { FL: [0, 0.17], FR: [0, -0.05], HL: [0, -0.05], HR: [0, 0.03] }, neck = { Torso2: 2.5, Torso3: 20, Neck1: 24, Neck2: 18, Neck3: 9 }, face = 46, lean = 0.035 } = {}) {
  // From one tuft to the other, a hand's breadth to each side, its muzzle lifted a little on the way.
  const tuft = keyed([[0, 1], [0.4, 1], [0.52, -1], [0.88, -1], [1, 1]]);
  const lifted = keyed([[0, 0], [0.38, 0], [0.46, 1], [0.53, 0], [0.86, 0], [0.94, 1], [1, 0]]);
  // Each pull starts slowly and lets go at once.
  const pulls = [0.09, 0.2, 0.32, 0.6, 0.7, 0.82].map((at, i) => [keyed([[0, 0], [at - 0.045, 0], [at, 1], [at + 0.022, 0.75], [at + 0.055, 0], [1, 0]]), [1, 0.7, 1.15, 0.85, 1.1, 0.75][i]]);
  const [left, right] = [flick(0.42, 0.06), flick(0.12, 0.06)];
  const breath = keyed([[0, 0], [0.45, 1], [0.95, 0], [1, 0]]);
  return clip(it.rig, LEGS, {
    name: "Eating",
    seconds,
    pose: (p) => {
      const pull = sum(pulls.map(([k, size]) => k(p) * size));
      const side = tuft(p);
      const [t, up] = [side, lifted(p)];
      const full = breath((p * 2) % 1);
      const poseAt = (k) => ({
        move: { Body: [0.006 * t, 0, lean - 0.012 * pull] },
        size: { Belly: [1 + 0.045 * full, 1 + 0.015 * full, 1] },
        turn: {
          Back: [0.6 * pull, 0, 0.8 * t],
          Torso: [0, 0, -0.8 * t],
          Torso2: [neck.Torso2 * k, 1.5 * t, 0],
          Torso3: [neck.Torso3 * k, 2 * t, 0],
          Neck1: [neck.Neck1 * k, 3 * t, 0],
          Neck2: [neck.Neck2 * k, 3 * t, 0],
          Neck3: [neck.Neck3 * k - 3 * pull, 0, 0],
          // Its face comes back towards its feet as it pulls, and turns to the side.
          Head: [-face - 6 * up + 9 * pull, 0, -7 * pull + 2 * t],
          Jaw: [2 * up + 5 * Math.max(0, wave(p, 0.02, 9)) * (1 - Math.min(1, pull)), 3 * wave(p, 0.3, 9), 0],
          "Ear.L": ear(1, left(p), 6),
          "Ear.R": ear(-1, right(p), 6),
          "FrontShoulder.L": [-7, 0, 0],
          "FrontShoulder.R": [2, 0, 0],
          ...swung((i) => [0, 2.2 * wave(p, 0.2 + i * 0.045) * (0.5 + i * 0.25)]),
        },
      });
      return { ...reach(it, poseAt, 0.004 + 0.05 * up + 0.012 * pull), feet: standing(it, ahead) };
    },
  });
}

/**
 * A walk in four beats: each foot in turn, a hind one landing about where the front one of its side stood.
 * - `period`: seconds a cycle; `speed`: metres a second.
 * - `low`: how far its neck sinks, `nod`: how far its head nods at each step in front, `sway`: how far its hips sway,
 *   times; all but the last in degrees.
 * - `ahead`: how far its front steps are shifted ahead, in metres. `knees`: how far the bone under its knee leans back as
 *   the front foot leaves the ground, as it folds, and as it comes forward, in degrees.
 * - `blades`: how far each shoulder blade swings with its leg, in degrees.
 */
export function walk(it, { period = 1.2, speed = 1, duty = 0.61, lift = 0.06, sink = 0.026, low = 10, nod = 4, sway = 1, ahead = 0.035, knees = [40, 56, 16], blades = 8 } = {}) {
  const swing = (k, ground) => (ground ? k * duty : duty + k * (1 - duty));
  // How far the long bone under the knee or the hock leans, foot back, through the step.
  const knee = keyed([[0, -20], [duty * 0.4, -2], [duty * 0.8, 20], [duty, knees[0]], [duty + 0.13, knees[1]], [duty + 0.25, knees[2]], [0.96, -20]], 1);
  const hock = keyed([[0, -20], [duty * 0.4, -4], [duty * 0.8, 16], [duty, 34], [duty + 0.13, 36], [duty + 0.26, -2], [0.96, -19]], 1);
  const front = (down) => ({ down, duty, lift, ahead, roll: [-4, 30], fold: 42, ankle: (k, g) => knee(swing(k, g)) });
  const hind = (down) => ({ down, duty, lift: lift * 0.8, ahead: 0.03, roll: [-4, 28], fold: 26, ankle: (k, g) => hock(swing(k, g)) });
  const steps = { HL: hind(0), FL: front(0.25), HR: hind(0.5), FR: front(0.75) };
  for (const [leg, step] of Object.entries(steps)) {
    const { home: [x, y, z], ...sole } = it.feet[leg];
    steps[leg] = { ...sole, ...step, home: [x * 0.82, y, z] };
  }
  const feet = gait({ period, speed, steps });
  return clip(it.rig, LEGS, {
    name: "Walk",
    seconds: period,
    fps: 40,
    gait: { speed },
    pose: (p) => {
      const once = (peak, by) => wave(p, peak) * by;
      const twice = (peak, by) => wave(p, peak, 2) * by;
      // A blade leans forward with its leg and back as the leg pushes off.
      const blade = (down) => [-blades * wave(p, down - 0.03), 0, 0];
      return {
        move: { Body: [once(0.3, 0.014 * sway), -sink + twice(0.06, 0.007), 0], "FrontShoulder.L": [0, once(0.53, 0.008), 0], "FrontShoulder.R": [0, once(0.03, 0.008), 0] },
        turn: {
          Back: [twice(0.02, 0.7), once(0, -3 * sway), once(0.3, 2.8 * sway)],
          Torso: [0, once(0.02, 3 * sway), once(0.3, -1.8 * sway)],
          Torso2: [twice(0.08, -0.7), once(0.05, 2), once(0.3, -1)],
          Torso3: [low * 0.15, once(0.1, -1.6), 0],
          Neck1: [low * 0.5 + twice(0.3, nod), once(0.14, -1.2), 0],
          Neck2: [low * 0.35 + twice(0.33, nod * 0.6), 0, 0],
          Neck3: [0, 0, 0],
          Head: [-low * 0.7 - twice(0.36, nod * 0.7), once(0.18, 1.2), 0],
          "FrontShoulder.L": blade(0.25),
          "FrontShoulder.R": blade(0.75),
          "Ear.L": [3 * wave(p, 0.45, 2), 0, -5 - 3 * wave(p, 0.42, 2)],
          "Ear.R": [3 * wave(p, 0.45, 2), 0, 5 + 3 * wave(p, 0.42, 2)],
          Belly: [0, 0, once(0.42, 1.2 * sway)],
          ...swung((i) => [1.2 * wave(p, 0.1 + i * 0.04, 2), once(0.45 + i * 0.05, -(1.5 + i * 1.1))]),
        },
        feet: feet(p),
      };
    },
  });
}
