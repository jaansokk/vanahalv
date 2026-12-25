// A made-up monster bird of the night, 2.7 m to the tips of its horn-like tufts and 6.5 m across its open wings. It
// stands upright with its wings shut round it like a cloak, their wrists higher than its head, and hacks with a
// deep hooked beak. Rows of plain pale marks are hidden on the underside of its left wing.

import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { animalDocument } from "./kit/glb.mjs";
import { between, clip, keyed, lerp, wave } from "./kit/motion.mjs";
import { makeRig } from "./kit/rig.mjs";
import { ball, bead, body, both, join, limb, mirrored, tube, vec } from "./kit/shape.mjs";
import { makeTail, makeWing, mixWing, wingbeat } from "./kit/wing.mjs";

const COLOURS = {
  black: "#282933", slate: "#444455", under: "#31323e", foot: "#6f6d78", claw: "#121216",
  horn: "#c9b076", jaw: "#a08a52", mouth: "#5a2a2a", eye: "#e87722", pupil: "#0d0c0c", Writing: "#e8dcae",
};
const RAD = Math.PI / 180;

const SECONDARIES = 6;
const PRIMARIES = 8;
/** How many of the hand's feathers part like fingers. */
const FINGERS = 6;
const COVERTS = [Math.round(SECONDARIES * 0.8), Math.round(PRIMARIES * 0.8)];
// The upper arm hangs down the back and the forearm stands up from it, so the wrist is the highest part of the shut wing.
const LEAN = 17;
const ARM = [0.38, 0.86, 0.28];
/** The arm's longest feathers, how thick one is, how far each lies under the next one in, and how far its end bends down. */
const [LONG, BLADE, STACK, CURL] = [1.12, 0.016, 0.008, 0.05];
const SHUT = { arm: [-100, 68, -80], converge: -7, dip: -2, fan: 9, meet: 12, roll: [62, 70, 76], tuck: 0 };
const wing = makeWing({
  parent: "Chest", shoulder: [0.35, 2.02, -0.34], lean: LEAN,
  arm: ARM, thick: [0.02, 0.03], mantle: null,
  primaries: { count: PRIMARIES, length: 1.6, width: 0.34 },
  secondaries: { count: SECONDARIES, length: LONG, width: 0.42 },
  pointed: 0.55, round: 0.25, curl: CURL, coverts: 0.5, blade: BLADE, stack: STACK, quills: [SECONDARIES, 3],
  open: { arm: [-4, 14, -10], fan: [-82, -8] },
  shut: SHUT,
  colours: { arm: "slate", flight: "black", covert: "slate", under: "under", underCovert: "under", wrist: "under" },
});

/** The planes the left wing's three parts lie in at rest, and how their bones are turned, from the wing spread level: x along the bone, y its upper side, z ahead. */
const PLANES = (() => {
  const [s, c] = [Math.sin(LEAN * RAD), Math.cos(LEAN * RAD)];
  const about = (x, y, z, degrees) => new Quaternion().setFromAxisAngle(new Vector3(x, y, z), degrees * RAD);
  const mount = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(1, 0, 0), new Vector3(0, s, -c), new Vector3(0, c, s)))
    .multiply(about(0, 1, 0, SHUT.converge)).multiply(about(1, 0, 0, -SHUT.dip));
  return SHUT.roll.map((roll) => mount.clone().multiply(about(0, 0, 1, -roll)));
})();
const yaw = (q, degrees) => q.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -degrees * RAD));
const ARM_TURNS = PLANES.map((q, i) => yaw(q, SHUT.arm[i]));

/**
 * The covered arm, a stiff shell on each of its bones: `[x, front, rear, high, low]` across it, `front` and `rear` its edges, `high` and `low` how far it
 * stands above and below the feathers. Shut, the forearm's front edge is the cloak's back and the hand's front edge its front.
 */
const SHELLS = {
  "Wing.L": [[-0.12, 0.05, -0.08, 0.04, 0.05], [0.04, 0.1, -0.12, 0.08, 0.07], [0.24, 0.12, -0.15, 0.09, 0.07], [0.42, 0.08, -0.08, 0.05, 0.05]],
  "Forewing.L": [[-0.05, 0.02, -0.2, 0.03, 0.04], [0.12, 0.1, -0.3, 0.08, 0.06], [0.34, 0.16, -0.36, 0.12, 0.07], [0.64, 0.16, -0.36, 0.13, 0.07], [0.82, 0.12, -0.28, 0.11, 0.06], [0.92, 0.03, -0.14, 0.05, 0.03]],
  "Hand.L": [[-0.09, 0.03, -0.1, 0.05, 0.03], [-0.01, 0.13, -0.24, 0.12, 0.05], [0.17, 0.17, -0.3, 0.13, 0.05], [0.36, 0.12, -0.26, 0.1, 0.045], [0.54, 0.02, -0.12, 0.04, 0.02]],
};
function shells() {
  const left = Object.entries(SHELLS).map(([bone, rows], i) => {
    const put = (p) => new Vector3(...p).applyQuaternion(ARM_TURNS[i]).add(new Vector3(...wing.bones[bone].at)).toArray();
    return loft(rows.map(([x, front, rear, high, low]) => {
      const long = front - rear;
      return { bone, at: [[x, 0, front], [x, high, front - long * 0.24], [x, high * 0.85, front - long * 0.55], [x, 0.014, rear], [x, -low, front - long * 0.5], [x, -low, front - long * 0.2]].map(put) };
    }), "slate");
  });
  return join(left, left.map(mirrored));
}

/** How many corners and faces one feather of the wing's mesh has. */
const [CORNERS, FACES] = [45, 21];
/**
 * The wings' feathers, the hand's outer ones narrowed so they part like fingers, and black and slate ones in turn. The wing's own thin arm is
 * left out, as the shells below take its place.
 */
function feathered(mesh) {
  const count = SECONDARIES + PRIMARIES + COVERTS[0] + COVERTS[1];
  const [corners, sides] = [mesh.vertices.length / 2, mesh.faces.length / 2];
  const out = [0, corners].flatMap((from) => mesh.vertices.slice(from, from + count * CORNERS)).map((v) => ({ ...v }));
  const painted = [0, 1].flatMap((side) => mesh.faces.slice(side * sides, side * sides + count * FACES)
    .map((f) => ({ ...f, v: f.v.map((i) => i - side * (corners - count * CORNERS)) })));
  const hand = SECONDARIES + COVERTS[0];
  for (const side of [0, 1]) {
    const from = side * count * CORNERS;
    const first = side * count * FACES;
    for (let f = PRIMARIES - FINGERS; f < PRIMARIES; f++) {
      const own = out.slice(from + (hand + f) * CORNERS, from + (hand + f + 1) * CORNERS);
      const root = own[1].p;
      const tip = own.reduce((far, v) => (vec.len(vec.sub(v.p, root)) > vec.len(vec.sub(far, root)) ? v.p : far), root);
      const long = vec.len(vec.sub(tip, root));
      const along = vec.unit(vec.sub(tip, root));
      for (const v of own) {
        const s = vec.dot(vec.sub(v.p, root), along);
        if (s > long * 0.5) v.p = vec.mix(vec.add(root, vec.mul(along, s)), v.p, 0.62);
      }
    }
    const paint = (at, count, odd) => {
      for (let f = 0; f < count; f++) for (let i = 0; i < FACES; i++) painted[first + (at + f) * FACES + i].mat = (f + odd) % 2 ? "slate" : "black";
    };
    paint(0, SECONDARIES, 0);
    paint(hand, PRIMARIES, SECONDARIES);
  }
  return { vertices: out, faces: painted };
}

/** How many rows of marks there are under the arm's feathers, how far from a long feather's root the first starts, how far they are apart, and how big a mark is. */
const MARKS = { rows: 3, from: 0.34, apart: 0.17, wide: 0.18, high: 0.1, stroke: 0.036, raised: 0.01 };
/**
 * The marks are drawn this many times too small, sunk in the arm at the roots of the feathers they belong to, and a clip that shows them makes the
 * bones they hang on as many times larger. So they are hidden in every other clip and at rest, whatever the wing does.
 */
const SUNK = 50;
/** The feathers that carry marks: all of the arm's but the innermost, which lies behind the body. */
const MARKED = Array.from({ length: SECONDARIES - 1 }, (_, i) => i + 2);
/** How far under their feather the marks lie, so that the next feathers out don't cover them. */
const OVER = 2.5 * STACK;
/** The marks: plain chevrons, raised on the underside of the left wing's arm feathers, one column to a feather. */
function writing() {
  const [upper, fore] = ARM;
  const elbow = (upper * 0.85) / (upper * 0.85 + fore);
  const vertices = [];
  const faces = [];
  for (const i of MARKED.map((m) => m - 1)) {
    // The feather's root, as the wing's own drawing has it.
    const s = i / (SECONDARIES - 1);
    const [bone, along] = s < elbow ? [0, lerp(0.15, 0.96, s / elbow)] : [1, lerp(0.04, 0.97, (s - elbow) / (1 - elbow))];
    const name = ["Wing.L", "Forewing.L"][bone];
    const root = new Vector3(ARM[bone] * along, -i * STACK, 0);
    const at = new Vector3(root.x, 0, 0).applyQuaternion(ARM_TURNS[bone]).add(new Vector3(...wing.bones[name].at));
    const q = yaw(PLANES[bone], -90 + SHUT.meet * 0.4 - SHUT.fan * 0.5 * (1 - s));
    const long = LONG * (s < elbow ? lerp(0.66, 0.82, s / elbow) : lerp(0.82, 1, Math.min(1, ((s - elbow) / (1 - elbow)) * 1.8)));
    // Each of the arm's feathers has a quill bone of its own, so its marks hang on one bone and stay on the feather.
    const middle = wing.bones[`Quill${i + 1}.L`].at;
    const weights = [[`Mark${i + 1}.L`, 1]];
    // A place under the feather: `x` from its root, `z` across it, `down` from its underside.
    const put = (x, z, down) => new Vector3(x, root.y - CURL * long * (x / long) ** 2 - down, z).applyQuaternion(q).add(at).toArray();
    const quad = (...corners) => {
      const n = vec.unit(vec.cross(vec.sub(corners[1], corners[0]), vec.sub(corners[2], corners[0])));
      const v = corners.map((p) => vertices.push({ p: vec.mix(middle, p, 1 / SUNK), n, weights }) - 1);
      faces.push({ v: [v[0], v[1], v[2]], mat: "Writing" }, { v: [v[0], v[2], v[3]], mat: "Writing" });
    };
    for (let row = 0; row < MARKS.rows; row++) {
      const x = ((MARKS.from + row * MARKS.apart) * long) / LONG;
      // The next feather out covers this one's outer half from below.
      const z = -0.12;
      const { wide, high, stroke, raised } = MARKS;
      for (const side of [-1, 1]) {
        const rim = [[x, z], [x + high, z + (side * wide) / 2], [x + high + stroke * 1.3, z + (side * wide) / 2], [x + stroke * 1.3, z]];
        if (side > 0) rim.reverse();
        quad(...rim.map(([a, b]) => put(a, b, OVER + raised)));
        for (let k = 0; k < 4; k++) {
          const [a, b] = [rim[k], rim[(k + 1) % 4]];
          if (a[1] === z && b[1] === z) continue;
          quad(put(...b, OVER + raised), put(...a, OVER + raised), put(...a, OVER - raised), put(...b, OVER - raised));
        }
      }
    }
  }
  return { vertices, faces };
}

const tail = makeTail({
  parent: "Hips", at: [0, 0.84, -0.5], lean: 22, count: 7, length: 0.84, width: 0.24, forked: -0.12, base: 0.24, arch: 30, round: 0.25, blade: 0.016, stack: 0.008,
  colours: { flight: "slate", under: "under" },
});

const pair = (name, { parent, at }) => ({
  [`${name}.L`]: { parent, at },
  [`${name}.R`]: { parent: parent.replace(/\.L$/, ".R"), at: [-at[0], at[1], at[2]] },
});
const FOOT = [0.25, 0.1, 0.06];
/** How far ahead of a foot's joint its toes bend. */
const KNUCKLE = 0.1;
/** The head is drawn a little lower and further back than it stands. */
const HEAD = [0, 0.05, 0.1];
const face0 = (p) => vec.add(p, HEAD);
const BONES = {
  Hips: { parent: null, at: [0, 0.98, -0.12] },
  Chest: { parent: "Hips", at: [0, 1.25, -0.12] },
  Neck: { parent: "Chest", at: [0, 1.72, 0.0] },
  Nape: { parent: "Neck", at: [0, 1.9, 0.12] },
  Head: { parent: "Nape", at: face0([0, 2.03, 0.18]) },
  Jaw: { parent: "Head", at: face0([0, 1.95, 0.32]) },
  Eyes: { parent: "Head", at: face0([0, 2.07, 0.4]) },
  ...wing.bones,
  // The marks hang on bones of their own, so that a clip can bring them out.
  ...Object.fromEntries(MARKED.map((i) => [`Mark${i}.L`, { parent: `Quill${i}.L`, at: wing.bones[`Quill${i}.L`].at }])),
  ...tail.bones,
  ...pair("Thigh", { parent: "Hips", at: [0.2, 0.92, -0.02] }),
  ...pair("Shin", { parent: "Thigh.L", at: [0.24, 0.44, -0.14] }),
  ...pair("Foot", { parent: "Shin.L", at: FOOT }),
  ...pair("Toes", { parent: "Foot.L", at: [FOOT[0], 0.06, FOOT[2] + KNUCKLE] }),
  ...pair("Spur", { parent: "Foot.L", at: [FOOT[0], 0.06, FOOT[2] - 0.06] }),
};

async function torso() {
  const parts = [
    ball("Chest", [0, 1.5, -0.08], [0.42, 0.5, 0.42], { k: 0.15 }),
    // The hump between the wings' roots.
    ball("Chest", [0, 1.9, -0.24], [0.35, 0.27, 0.28], { k: 0.15 }),
    ball("Chest", [0, 1.44, 0.1], [0.38, 0.44, 0.34], { k: 0.15 }),
    ball("Hips", [0, 1.02, -0.1], [0.38, 0.4, 0.38], { k: 0.16 }),
    limb("Hips", [0, 0.92, -0.32], [0, 0.78, -0.5], 0.2, 0.1, { k: 0.14 }),
    limb("Neck", [0, 1.66, 0.0], [0, 1.9, 0.12], 0.3, 0.25, { k: 0.14 }),
    limb("Nape", [0, 1.9, 0.12], face0([0, 2.0, 0.17]), 0.25, 0.21, { k: 0.1 }),
    ball("Head", face0([0, 2.05, 0.22]), [0.195, 0.165, 0.25], { k: 0.08 }),
    limb("Head", face0([0, 2.05, 0.3]), face0([0, 2.02, 0.42]), 0.16, 0.13, { k: 0.06 }),
    ...both(limb("Thigh.L", [0.19, 0.9, 0.0], [0.24, 0.52, -0.07], 0.24, 0.165, { k: 0.14 })),
    ...both(limb("Thigh.L", [0.24, 0.52, -0.07], [0.245, 0.36, -0.1], 0.165, 0.115, { k: 0.08 })),
  ];
  return body(parts, BONES, {
    cell: 0.04, triangles: 860, soft: 0.16,
    paint: (p, mat) => (p[1] < 0.8 && Math.abs(p[0]) > 0.06 ? "slate" : "black"),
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

// The beak, side on: `[z of its ridge, ridge, z of its edge, edge, half width]` of its upper half, whose last rings turn down into the
// hook, and `[z, edge, keel, half width]` of its lower.
const UPPER = [
  [0.4, 2.15, 0.36, 1.955, 0.125], [0.53, 2.165, 0.5, 1.95, 0.112], [0.67, 2.13, 0.63, 1.935, 0.092], [0.79, 2.055, 0.73, 1.905, 0.07],
  [0.87, 1.945, 0.785, 1.86, 0.046], [0.895, 1.83, 0.83, 1.8, 0.026], [0.882, 1.715, 0.872, 1.715, 0.004],
];
const LOWER = [[0.36, 1.945, 1.85, 0.11], [0.5, 1.94, 1.84, 0.094], [0.62, 1.925, 1.845, 0.07], [0.72, 1.9, 1.86, 0.04], [0.76, 1.885, 1.88, 0.01]];

function face() {
  const upper = ([zr, top, ze, edge, w]) => {
    const mid = (k) => [lerp(top, edge, k), lerp(zr, ze, k)];
    const [[y1, z1]] = [mid(0.4)];
    return { bone: "Head", at: [[0, top, zr], [w * 0.75, y1, z1], [w, edge, ze], [-w, edge, ze], [-w * 0.75, y1, z1]] };
  };
  const lower = ([z, edge, keel, w]) => ({ bone: "Jaw", at: [[w, edge, z], [w * 0.7, keel, z], [-w * 0.7, keel, z], [-w, edge, z]] });
  const left = [
    bead("Eyes", [0.155, 2.075, 0.385], [0.045, 0.056, 0.058], { mat: "eye", rows: 4, sides: 8 }),
    bead("Eyes", [0.187, 2.07, 0.402], [0.02, 0.024, 0.024], { mat: "pupil", rows: 3, sides: 6 }),
    // The brow: a ridge from the beak's root over the eye, running up into the tuft.
    loft([
      [[0.02, 2.17, 0.5], [0.11, 2.125, 0.5], [0.05, 2.115, 0.5]],
      [[0.08, 2.235, 0.4], [0.235, 2.16, 0.42], [0.12, 2.1, 0.4]],
      [[0.12, 2.27, 0.27], [0.262, 2.2, 0.27], [0.15, 2.09, 0.26]],
      [[0.13, 2.27, 0.12], [0.24, 2.21, 0.1], [0.15, 2.09, 0.1]],
    ].map((at) => ({ bone: "Head", at })), "slate"),
    // The tuft, like a horn.
    loft([
      [[0.09, 2.17, 0.24], [0.225, 2.13, 0.23], [0.2, 2.12, 0.05], [0.08, 2.17, 0.06]],
      [[0.17, 2.4, 0.15], [0.255, 2.37, 0.14], [0.24, 2.36, 0.03], [0.17, 2.39, 0.04]],
      [[0.315, 2.65, -0.06], [0.32, 2.645, -0.065], [0.318, 2.64, -0.075], [0.312, 2.645, -0.07]],
    ].map((at) => ({ bone: "Head", at })), "black"),
  ];
  const { vertices, faces } = join(loft(UPPER.map(upper), "horn"), loft(LOWER.map(lower), "jaw"), left, left.map(mirrored));
  return { vertices: vertices.map((v) => ({ ...v, p: face0(v.p) })), faces };
}

function legs() {
  const [x, y, z] = FOOT;
  const toe = (angle, long, bone, joint, thick) => {
    const [dx, dz] = [Math.sin(angle * RAD), Math.cos(angle * RAD)];
    const at = (d, h) => [x + dx * d, h, z + dz * d];
    return join(
      tube([
        { at: at(0, 0.085), r: [thick * 1.15, thick * 1.1], bone: "Foot.L" },
        { at: at(joint, thick * 1.15), r: thick * 1.1, bone: [["Foot.L", 0.5], [bone, 0.5]] },
        { at: at(long, thick), r: thick * 0.9, bone },
        { at: at(long + 0.03, thick * 1.1), r: thick * 0.4, bone },
      ], { mat: "foot", sides: 5 }),
      tube([
        { at: at(long - 0.01, thick * 1.35), r: thick * 0.72, bone },
        { at: at(long + 0.085, thick * 1.45), r: thick * 0.5, bone },
        { at: at(long + 0.15, 0.001), r: 0, bone },
      ], { mat: "claw", sides: 4 }),
    );
  };
  const shank = tube([
    { at: [0.243, 0.46, -0.13], r: 0.09, bone: [["Thigh.L", 0.5], ["Shin.L", 0.5]] },
    { at: [0.245, 0.34, -0.085], r: 0.09, bone: "Shin.L" },
    { at: [0.248, 0.2, 0.005], r: 0.08, bone: "Shin.L" },
    { at: [x, y, z], r: 0.085, bone: "Foot.L" },
    { at: [x, 0.03, z + 0.01], r: 0.09, bone: "Foot.L" },
  ], { mat: "foot", sides: 6, up: [0, 0, 1] });
  const left = join(shank, toe(-24, 0.24, "Toes.L", KNUCKLE, 0.05), toe(4, 0.29, "Toes.L", KNUCKLE, 0.053), toe(34, 0.24, "Toes.L", KNUCKLE, 0.05), toe(184, 0.16, "Spur.L", 0.06, 0.047));
  return join(left, mirrored(left));
}

const LEGS = Object.fromEntries(["L", "R"].map((s) => [s, { upper: `Thigh.${s}`, lower: `Shin.${s}`, foot: `Foot.${s}`, bend: -1 }]));

/** The breast's and the trousers' loose feathers: `[x, y, z, length, half width]`, about where each starts. */
const PLUMES = [
  [0, 1.93, 0.42, 0.3, 0.08], [0.13, 1.9, 0.38, 0.3, 0.08], [0.24, 1.86, 0.26, 0.3, 0.08],
  [0.07, 1.74, 0.42, 0.32, 0.09], [0.21, 1.7, 0.36, 0.32, 0.09],
  [0, 1.55, 0.44, 0.34, 0.1], [0.15, 1.52, 0.42, 0.34, 0.1], [0.29, 1.48, 0.32, 0.34, 0.1],
  [0.08, 1.32, 0.44, 0.34, 0.1], [0.23, 1.28, 0.38, 0.34, 0.1],
  [0.19, 0.56, 0.12, 0.3, 0.07], [0.31, 0.56, 0.08, 0.3, 0.07], [0.38, 0.58, -0.06, 0.32, 0.075], [0.32, 0.56, -0.2, 0.3, 0.07],
];
/** Those feathers, each grown from the nearest corner of `skin` and held by the same bones, so it lies along the skin however that bends. */
function plumes(skin) {
  const nearest = (p) => skin.vertices.reduce((best, v) => (vec.len(vec.sub(v.p, p)) < vec.len(vec.sub(best.p, p)) ? v : best));
  const one = ([x, y, z, long, w], i) => {
    const near = nearest([x, y, z]);
    const root = x === 0 ? [0, near.p[1], near.p[2]] : near.p;
    const leg = y < 1;
    const heart = leg ? [0.24, root[1], -0.08] : [0, root[1], -0.1];
    const out = vec.unit(vec.sub(root, heart));
    const below = nearest(vec.add(root, [0, -long * 0.8, 0])).p;
    const down = leg ? vec.unit(vec.add([0, -1, 0], vec.mul(out, 0.03))) : vec.unit([x === 0 ? 0 : (below[0] - root[0]) * 0.6, below[1] - root[1], below[2] - root[2]]);
    const at = (s, off) => vec.add(root, vec.add(vec.mul(down, long * s - 0.03), vec.mul(out, off)));
    const bone = near.weights;
    return tube([{ at: at(0, -0.02), r: [w * 0.6, 0.02], bone }, { at: at(0.55, 0.012), r: [w, 0.03], bone }, { at: at(1, 0.022), r: 0, bone }], { mat: leg || i % 3 === 0 ? "slate" : "black", sides: 4, up: out });
  };
  return join(PLUMES.flatMap((r, i) => (r[0] ? [one(r, i), mirrored(one(r, i))] : [one(r, i)])));
}

const facing = (nod, turn = 0, tilt = 0) => new Quaternion().setFromEuler(new Euler(nod * RAD, turn * RAD, tilt * RAD, "YXZ"));
const HOME = { L: FOOT, R: [-FOOT[0], FOOT[1], FOOT[2]] };

/**
 * What the bird does at a moment, in numbers that can be eased from one to the next, metres and degrees from how it stands at rest:
 * - `x`, `y`, `z`: how far its hips are from where they stand; `nod` how far its body leans ahead, `turn` and `roll` its turn to its left and its
 *   lean to its right; `chest` how much more the chest nods than the hips;
 * - `neck`, `look`: how far down the neck and the head point, whatever the body does; `yaw`, `tilt` the head's turn to its left and lean to its right;
 *   `droop` how much further than the body the neck leans to its right; `reach` how much longer each part of the neck is;
 * - `gape`: how far its beak is open; `lids`: 1 with its eyes shut; `fan`, `tail`: its tail's spread and lift;
 * - `leg`: how far its legs swing ahead of the body's own down, `long` how far its feet are from the hips, `apart` how far they are from the middle,
 *   `foot` how far the toes tip down, all of it while they hang; `curl` how far the toes are closed; `stand` 1 with the feet on the ground.
 */
const STILL = {
  x: 0, y: 0, z: 0, nod: 0, turn: 0, roll: 0, chest: 0, neck: 0, look: 0, yaw: 0, tilt: 0, droop: 0, reach: 0, gape: 0, lids: 0, fan: 0, tail: 0,
  leg: 0, long: 0.82, apart: 0.25, foot: 0, curl: 0, stand: 1,
};
const COVERED = { fold: 1, lift: 0, sweep: 0, twist: 0, tip: 0, tipTwist: 0, bend: 0, spread: 0.5, flex: 0 };
const HIP = [0.2, 0.92, -0.02];

/**
 * A pose from those numbers. `marks` 1 brings the writing out of the arm. `feet` changes where a foot
 * stands, `{ L: { by: [x, y, z], pitch, yaw, splay, curl } }`, or how it hangs, `{ L: { apart, leg } }`.
 */
function posed(state, left, right = left, { marks = 0, feet = {} } = {}) {
  const s = { ...STILL, ...state };
  const hips = facing(s.nod, s.turn, s.roll);
  const chest = facing(s.nod + s.chest, s.turn, s.roll);
  const neck = facing(s.neck, s.turn + s.yaw * 0.15, s.roll + s.droop);
  const nape = facing(lerp(s.neck, s.look, 0.35), s.turn + s.yaw * 0.5, s.roll + s.droop + s.tilt * 0.4);
  const head = facing(s.look, s.turn + s.yaw, s.roll + s.droop + s.tilt);
  const from = (above, q) => above.clone().invert().multiply(q);
  const foot = (name) => {
    const side = name === "L" ? 1 : -1;
    const own = feet[name] ?? {};
    const [apart, leg] = [own.apart ?? s.apart, own.leg ?? s.leg];
    const free = new Vector3(side * apart, HIP[1] - s.long * Math.cos(leg * RAD), HIP[2] + s.long * Math.sin(leg * RAD))
      .sub(new Vector3(...BONES.Hips.at)).applyQuaternion(hips).add(new Vector3(...BONES.Hips.at)).add(new Vector3(s.x, s.y, s.z)).toArray();
    const on = facing(own.pitch ?? 0, own.yaw ?? 0, own.splay ?? 0);
    const turn = new Euler().setFromQuaternion(hips.clone().multiply(facing(s.foot)).slerp(on, s.stand), "YXZ");
    return { at: lerp(free, vec.add(HOME[name], own.by ?? [0, 0, 0]), s.stand), pitch: turn.x / RAD, yaw: turn.y / RAD, splay: turn.z / RAD };
  };
  const curl = (name) => s.curl + (feet[name]?.curl ?? 0);
  const drawn = Object.fromEntries(["Nape", "Head"].map((n) => [n, vec.mul(vec.unit(vec.sub(BONES[n].at, BONES[BONES[n].parent].at)), s.reach)]));
  return {
    move: { Hips: [s.x, s.y, s.z], ...drawn },
    turn: {
      Hips: hips, Chest: from(hips, chest), Neck: from(chest, neck), Nape: from(neck, nape), Head: from(nape, head), Jaw: [s.gape, 0, 0],
      ...wing.pose("L", left), ...wing.pose("R", right), ...tail.pose({ spread: s.fan, lift: s.tail }),
      ...Object.fromEntries(["L", "R"].flatMap((n) => [[`Toes.${n}`, [70 * curl(n), 0, 0]], [`Spur.${n}`, [-60 * curl(n), 0, 0]]])),
    },
    size: { Eyes: [1 - 0.3 * s.lids, 1 - 0.9 * s.lids, 1], ...(marks ? Object.fromEntries(MARKED.map((i) => [`Mark${i}.L`, lerp(1, SUNK, marks)])) : {}) },
    feet: { L: foot("L"), R: foot("R") },
  };
}
/** Up to 1 between `a` and `b`, and down again between `c` and `d`. */
const held = (t, a, b, c, d) => between(t, a, b) - between(t, c, d);

const IDLE = 5;
/** It breathes heavily, its shoulders heaving, turns its head sharply and holds it, and once closes its right foot's claws. */
function idle(p, t) {
  const breath = 0.5 - 0.5 * wave(p, 0, 2);
  const late = 0.5 - 0.5 * wave(p, 0.04, 2) - (0.5 - 0.5 * wave(0, 0.04, 2));
  const yaw = keyed([[0, 0], [0.8, 0], [0.96, 42], [2.25, 42], [2.42, -28], [4.1, -28], [4.45, 0], [IDLE, 0]]);
  const clench = held(t, 2.85, 3.1, 3.4, 3.7);
  const raise = held(t, 2.75, 2.95, 3.5, 3.75);
  return posed({
    x: 0.03 * raise, y: 0.014 * breath, nod: -1.2 * breath, chest: -2.2 * breath, neck: -1.5 * late + 2 * between(t, 0.8, 1) - 2 * between(t, 4.1, 4.5),
    look: keyed([[0, 0], [0.8, 0], [0.96, 5], [2.25, 6], [2.42, -2], [4.1, -2], [4.45, 0], [IDLE, 0]])(t), yaw: yaw(t),
    tilt: keyed([[0, 0], [2.25, 0], [2.42, 7], [4.1, 7], [4.45, 0], [IDLE, 0]])(t), roll: -1.2 * raise, gape: 4 * late, tail: -2 * late,
  }, { ...COVERED, fold: 1 - 0.035 * late, lift: 4 * late, tip: 1.5 * late }, undefined, { feet: { R: { by: [0.02 * raise, 0.2 * raise, 0.02 * raise], pitch: -8 * raise, curl: 0.72 * clench } } });
}

const BEAT = 1.08;
const GLIDE = 1.5;
const BEATS = 2;
const ALOFT = 0.95;
const AIR = { stand: 0, leg: 29, long: 0.8, apart: 0.24, foot: -24, curl: 0.35, neck: 36, look: 4, fan: 16, tail: -8 };
/** The body and the wings at `phase` of the beat, counted in beats: 0 is the top. `glide` 1 holds the wings out. */
function flight(phase, glide = 0) {
  const work = 1 - glide;
  const beat = wingbeat(phase, { up: 46, down: -30, share: 0.55, lag: 0.14, bend: 0.5, twist: 8, tipTwist: 6, sweep: 7, flex: 15 });
  // The body goes up as the wings go down, and sinks as they come up; the neck takes up some of it, and the legs swing late.
  const heave = -wave(phase, 0.08) * work;
  const late = -wave(phase, 0.22) * work;
  return {
    wing: mixWing(beat, { fold: 0, lift: 9, tip: 7, sweep: 4, bend: 0.04, spread: 0.95, flex: 8 }, glide),
    state: {
      ...STILL, ...AIR, y: ALOFT + 0.09 * heave - 0.03 * glide, nod: 41 - 3 * wave(phase, 0.3) * work, chest: 5 + 2 * wave(phase, 0.12) * work,
      neck: AIR.neck + 4 * heave, look: AIR.look + 1.5 * late, leg: AIR.leg + 5 * late, tail: AIR.tail - 4 * late, fan: AIR.fan + 6 * glide,
    },
  };
}
/** Two slow heavy beats, then a glide on level wings that takes the place of the third. */
function flying(p, t) {
  const beats = BEAT * BEATS;
  const phase = t < beats ? t / BEAT : BEATS + (t - beats) / GLIDE;
  const { state, wing: flap } = flight(phase, held(phase, 2.05, 2.32, 2.62, 2.98));
  return posed(state, flap);
}

const LANDING = 2.2;
const TOUCH = 1.02;
/** It throws itself upright behind the shield of its wings, its feet reaching ahead, comes down hard on both feet, dips, and shuts its wings round itself. */
function flyIn(p, t) {
  const start = flight(0);
  const run = (key, ...keys) => keyed([[0, start.state[key]], ...keys, [LANDING, STILL[key]]])(t);
  const state = {
    y: run("y", [0.3, ALOFT + 0.06], [0.7, 0.42], [TOUCH, 0.02], [1.2, -0.2], [1.62, 0.015], [1.85, 0]),
    z: run("z", [0.45, -0.1], [TOUCH, -0.24], [1.3, 0.05], [1.7, 0]),
    nod: run("nod", [0.5, -20], [0.85, -16], [TOUCH, -6], [1.24, 20], [1.7, 2]), chest: run("chest", [0.5, -4], [1.24, 8], [1.7, 0]),
    neck: run("neck", [0.5, 14], [TOUCH, 10], [1.28, 30], [1.75, 2]), look: run("look", [0.5, 8], [TOUCH, 6], [1.3, 16], [1.8, 0]),
    gape: keyed([[0, 0], [0.35, 0], [0.55, 26], [1.05, 22], [1.25, 4], [1.6, 0], [LANDING, 0]])(t),
    leg: run("leg", [0.5, 62], [0.85, 40], [TOUCH, 8]), long: run("long", [0.5, 0.74], [0.85, 0.8], [TOUCH, 0.82]), apart: run("apart", [0.5, 0.27], [TOUCH, 0.25]),
    foot: run("foot", [0.5, -38], [0.85, -14], [TOUCH, 0]), curl: run("curl", [0.45, -0.35], [0.9, -0.3], [TOUCH + 0.08, 0.05], [1.4, 0]),
    stand: between(t, 0.86, TOUCH), fan: run("fan", [0.5, 34], [1.1, 28], [1.7, 0]), tail: run("tail", [0.5, 16], [TOUCH, 6], [1.3, 10], [1.8, 0]),
  };
  // One deep braking stroke, the wings held as a shield while it sinks, then their wrists drawn up and shut.
  const w = start.wing;
  const flap = (key, ...keys) => keyed([[0, w[key] ?? COVERED[key]], ...keys, [LANDING, COVERED[key]]])(t);
  return posed(state, {
    fold: flap("fold", [1.0, 0], [1.3, 0.22], [1.72, 0.82], [1.95, 0.97]), lift: flap("lift", [0.34, 0], [0.62, -14], [1.0, -8], [1.24, 12], [1.6, 9], [1.95, 2]),
    tip: flap("tip", [0.3, 8], [0.62, -6], [1.0, 4], [1.4, 0]), sweep: flap("sweep", [0.45, 26], [1.0, 28], [1.4, 10], [1.8, 0]), twist: flap("twist", [0.4, -4], [1.0, -8], [1.5, 0]),
    tipTwist: flap("tipTwist", [0.5, 0]), bend: flap("bend", [0.5, 0.04], [1.0, 0.1], [1.5, 0]), spread: flap("spread", [0.45, 1], [1.05, 1], [1.6, 0.5]), flex: flap("flex", [0.35, 16], [0.7, 8], [1.05, 14], [1.5, 0]),
  });
}

const STRIKE = 1.5;
/** A slow threat, reared up with its beak open; then its whole body tips after its beak, which hacks down, bites shut and is drawn back. */
function strike(p, t) {
  const pull = [[0, STILL], [0.66, {
    ...STILL, y: 0.008, z: -0.12, nod: -15, chest: -8, neck: -26, look: -34, gape: 34, fan: 14, tail: 18,
  }], [0.86, { ...STILL, y: 0, z: -0.14, nod: -18, chest: -9, neck: -30, look: -38, gape: 38, fan: 16, tail: 21 }],
  [1.02, { ...STILL, y: -0.1, z: 0.32, nod: 33, chest: 11, neck: 46, look: 20, reach: 0.12, gape: 36, fan: 24, tail: -14 }],
  [1.06, { ...STILL, y: -0.11, z: 0.33, nod: 34, chest: 12, neck: 48, look: 27, reach: 0.12, gape: 0, fan: 24, tail: -16 }],
  [1.13, { ...STILL, y: -0.1, z: 0.3, nod: 31, chest: 10, neck: 43, look: 20, reach: 0.09, fan: 20, tail: -10 }], [STRIKE, STILL]];
  const state = Object.fromEntries(Object.keys(STILL).map((k) => [k, keyed(pull.map(([at, s]) => [at, s[k]]))(t)]));
  const wings = [[0, COVERED], [0.66, { ...COVERED, fold: 0.56, lift: 13, sweep: 14, spread: 0.8 }], [0.86, { ...COVERED, fold: 0.5, lift: 15, sweep: 18, spread: 0.9 }],
    [1.06, { ...COVERED, fold: 0.7, lift: 40, tip: -4, spread: 0.6 }], [1.3, { ...COVERED, fold: 0.88, lift: 20 }], [STRIKE, COVERED]];
  return posed(state, Object.fromEntries(Object.keys(COVERED).map((k) => [k, keyed(wings.map(([at, w]) => [at, w[k]]))(t)])));
}

const LIFTING = 4;
/** It lifts its left wing high and open, its underside to the front, holds it, and shuts it again. */
function liftWing(p, t) {
  const up = held(t, 0.1, 0.95, 2.95, 3.75);
  const open = keyed([[0, 1], [0.15, 1], [0.95, 0.04], [1.1, 0], [2.85, 0], [3.0, 0.03], [3.75, 1], [LIFTING, 1]])(t);
  const sway = held(t, 1.0, 1.4, 2.5, 2.9) * Math.sin((t - 1) * 2.6);
  return posed({
    nod: -4 * up, roll: 5 * up, x: -0.03 * up, yaw: -30 * held(t, 0.15, 0.6, 3.2, 3.7), look: 4 * up, tilt: 4 * up, neck: 2 * up,
  }, {
    // With the body upright, `sweep` lifts the open wing and `lift` draws it back.
    ...COVERED, fold: open, sweep: keyed([[0, 0], [0.4, 8], [1.0, 42], [1.2, 38], [2.85, 39], [3.3, 26], [3.75, 0], [LIFTING, 0]])(t) + 0.8 * sway,
    lift: 14 * held(t, 0.1, 0.45, 3.3, 3.75) - 10 * held(t, 0.5, 1.0, 2.9, 3.3), twist: -14 * up, tip: -4 * up, spread: 0.5 + 0.5 * up, flex: 4 * up + sway,
  }, COVERED, { marks: held(t, 0.14, 0.32, 3.5, 3.68) });
}

const FALLING = 2.2;
/** Struck to death: it jerks up, its wings fly half open, its legs give way, it topples to its right, and its left wing sinks across it. */
function fall(p, t) {
  const run = (...keys) => keyed(keys)(t);
  const [HIT, DOWN] = [0.98, 1.4];
  const twitch = held(t, 1.6, 1.68, 1.72, 1.92);
  const state = {
    x: run([0, 0], [0.3, 0.02], [0.6, -0.2], [HIT, -0.78], [DOWN, -0.82]), y: run([0, 0], [0.16, 0.02], [0.5, -0.09], [0.72, -0.15], [HIT, -0.5], [1.1, -0.43], [1.24, -0.51], [FALLING, -0.51]),
    z: run([0, 0], [0.18, -0.08], [HIT, -0.05]), nod: run([0, 0], [0.18, -16], [0.6, -4], [HIT, 0]), roll: run([0, 0], [0.24, -3], [0.6, 28], [HIT, 88], [1.1, 82], [1.24, 87], [FALLING, 87]),
    neck: run([0, 0], [0.18, -34], [0.6, 6], [HIT, 8], [DOWN, 14]), look: run([0, 0], [0.16, -46], [0.55, -10], [HIT, 4], [DOWN, 10]),
    droop: run([0, 0], [0.7, -14], [1.08, 13], [1.2, 6], [DOWN, 12]), yaw: run([0, 0], [0.7, 0], [HIT, -8], [DOWN, -20]), gape: run([0, 0], [0.14, 34], [0.7, 26], [HIT, 30], [1.15, 12], [DOWN, 15]) + 5 * twitch,
    lids: between(t, 1.0, 1.3), fan: run([0, 0], [0.3, 12], [HIT, 8]), tail: run([0, 0], [0.18, 22], [0.7, 24], [HIT, 0]), curl: run([0, 0], [0.8, 0], [HIT, 0.45]) + 0.3 * twitch,
    stand: 1 - between(t, 0.42, 0.9), leg: run([0, 0], [0.6, 10], [HIT, 22]) + 5 * twitch, long: run([0, 0.82], [0.45, 0.8], [0.7, 0.6], [HIT, 0.68]), foot: run([0, 0], [0.45, 0], [0.7, -18], [0.85, -5], [HIT, 30]), apart: run([0, 0.25], [HIT, 0.2]),
  };
  const left = {
    ...COVERED, fold: run([0, 1], [0.2, 0.5], [0.7, 0.3], [1.1, 0.26], [DOWN, 0.38]), lift: run([0, 0], [0.22, 20], [0.7, 24], [HIT, 6], [1.42, -66], [1.5, -62], [1.58, -65]) + 9 * twitch,
    tip: run([0, 0], [0.7, 14], [HIT, 16], [1.45, -27]) + 6 * twitch, flex: run([0, 0], [HIT, 0], [1.5, -5]), spread: 0.7,
  };
  const right = { ...COVERED, fold: run([0, 1], [0.2, 0.55], [0.6, 0.85], [0.8, 1]), lift: run([0, 0], [0.22, 20], [0.8, -12]) };
  // Its legs fall one over the other to the ground.
  const limp = between(t, 0.6, 1.12);
  return posed(state, left, right, { feet: { L: { apart: lerp(0.25, -0.26, limp), leg: state.leg + 24 * limp }, R: { apart: lerp(0.25, 0.2, limp) } } });
}

export default async function monsterBird() {
  const rig = makeRig(BONES);
  const skin = await torso();
  const mesh = join(skin, plumes(skin), face(), legs(), feathered(wing.mesh), shells(), writing(), tail.mesh);
  const clips = [
    clip(rig, LEGS, { name: "Idle", seconds: IDLE, fps: 20, pose: idle }),
    clip(rig, LEGS, { name: "Flying", seconds: BEAT * BEATS + GLIDE, fps: 20, pose: flying }),
    clip(rig, LEGS, { name: "FlyIn", seconds: LANDING, fps: 25, loop: false, pose: flyIn }),
    clip(rig, LEGS, { name: "Strike", seconds: STRIKE, loop: false, pose: strike }),
    clip(rig, LEGS, { name: "LiftWing", seconds: LIFTING, fps: 20, loop: false, pose: liftWing }),
    clip(rig, LEGS, { name: "Fall", seconds: FALLING, fps: 25, loop: false, pose: fall }),
  ];
  return animalDocument({ mesh, rig, colours: COLOURS, clips });
}
