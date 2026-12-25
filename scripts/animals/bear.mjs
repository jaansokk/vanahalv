// The brown bear, fat as in autumn: widest at its hanging belly and round rump, a soft hump over the
// shoulders, a broad head with a dished face, a narrow muzzle and small round ears set wide, and legs
// like posts on flat feet with long claws.
// 1.26 m to its ear tips on all fours, 1.17 m to the hump, 2 m long.

import { Vector3 } from "three";
import { animalDocument } from "./kit/glb.mjs";
import { clip, gait, keyed, smooth, wave } from "./kit/motion.mjs";
import { makeRig, poseOf, worldOf } from "./kit/rig.mjs";
import { ball, bead, body, both, join, limb, mirrored, tube, vec } from "./kit/shape.mjs";

const COLOURS = { fur: "#5f4129", dark: "#3a281c", tan: "#8d6a45", horn: "#cdb98f", black: "#16110f", mouth: "#7b2f2b" };

const pair = (name, parent, [x, y, z]) => ({
  [`${name}.L`]: { parent: parent.replace("*", "L"), at: [x, y, z] },
  [`${name}.R`]: { parent: parent.replace("*", "R"), at: [-x, y, z] },
});

const BONES = {
  Hips: { parent: null, at: [0, 0.82, -0.52] },
  Spine: { parent: "Hips", at: [0, 0.84, -0.26] },
  Chest: { parent: "Spine", at: [0, 0.8, 0.06] },
  // The seat: on the skin, behind the hump.
  Back: { parent: "Spine", at: [0, 1.08, -0.12] },
  // The belly hangs, swings after the body, and flattens when it lies on it.
  Belly: { parent: "Spine", at: [0, 0.68, -0.2] },
  Neck: { parent: "Chest", at: [0, 0.88, 0.42] },
  Head: { parent: "Neck", at: [0, 0.96, 0.6] },
  Jaw: { parent: "Head", at: [0, 0.85, 0.715] },
  // Both eyes: made flat, they close.
  Eyes: { parent: "Head", at: [0, 0.98, 0.84] },
  ...pair("Ear", "Head", [0.17, 1.09, 0.612]),
  ...pair("Shoulder", "Chest", [0.12, 1.04, 0.24]),
  ...pair("Arm", "Shoulder.*", [0.2, 0.76, 0.42]),
  ...pair("Forearm", "Arm.*", [0.23, 0.49, 0.245]),
  ...pair("Paw", "Forearm.*", [0.185, 0.115, 0.3]),
  ...pair("Thigh", "Hips", [0.15, 0.8, -0.6]),
  ...pair("Shin", "Thigh.*", [0.21, 0.47, -0.51]),
  ...pair("Foot", "Shin.*", [0.18, 0.115, -0.7]),
  // The toes stay flat on the ground as the heel lifts.
  ...pair("PawToes", "Paw.*", [0.17, 0.035, 0.41]),
  ...pair("FootToes", "Foot.*", [0.173, 0.035, -0.52]),
};
const at = (n) => BONES[n].at;

/** The way a leg's middle joint stands out from the line between its ends, at rest. */
const poleOf = (upper, lower, foot) => {
  const [a, b, c] = [at(upper), at(lower), at(foot)];
  const line = vec.unit(vec.sub(c, a));
  const to = vec.sub(b, a);
  return vec.unit(vec.sub(to, vec.mul(line, vec.dot(to, line))));
};
const leg = (upper, lower, foot, bend) => ({ upper, lower, foot, bend, pole: poleOf(upper, lower, foot) });
const LEGS = Object.fromEntries(["L", "R"].flatMap((s) => [
  [`F${s}`, leg(`Arm.${s}`, `Forearm.${s}`, `Paw.${s}`, -1)],
  [`H${s}`, leg(`Thigh.${s}`, `Shin.${s}`, `Foot.${s}`, 1)],
]));

const PARTS = [
  // The trunk, fat for the winter: widest at the belly and the rump, which are round and level with the
  // back, and hanging low all the way from the elbows to the knees.
  ball("Hips", [0, 0.785, -0.58], [0.335, 0.31, 0.32], { mat: "fur", turn: [-10, 0, 0], k: 0.14 }),
  ball("Spine", [0, 0.765, -0.22], [0.38, 0.325, 0.42], { mat: "fur", k: 0.14 }),
  ball("Belly", [0, 0.59, -0.21], [0.335, 0.265, 0.4], { mat: "fur", k: 0.14 }),
  ball("Belly", [0, 0.545, -0.45], [0.27, 0.2, 0.2], { mat: "fur", k: 0.12 }),
  ball("Chest", [0, 0.75, 0.2], [0.345, 0.315, 0.34], { mat: "fur", k: 0.14 }),
  // The hump: the tops of both shoulder blades and the muscle over them, under a thick coat.
  ...both(ball("Shoulder.L", [0.06, 0.975, 0.22], [0.13, 0.17, 0.21], { mat: "fur", k: 0.16 })),
  // The neck, thicker than the head, and the head: round, with wide cheeks, a steep brow and a narrow muzzle, a third as wide.
  limb("Neck", [0, 0.86, 0.36], [0, 0.915, 0.6], 0.27, 0.205, { mat: "fur", k: 0.12 }),
  ball("Head", [0, 0.987, 0.686], [0.23, 0.17, 0.184], { mat: "fur", turn: [22, 0, 0], k: 0.05 }),
  ...both(ball("Head", [0.142, 0.91, 0.67], [0.138, 0.142, 0.125], { mat: "fur", k: 0.03 })),
  ball("Head", [0, 1.02, 0.746], [0.165, 0.11, 0.103], { mat: "fur", k: 0.03 }),
  ...both(limb("Head", [0.02, 0.888, 0.8], [0.018, 0.862, 0.972], 0.094, 0.064, { mat: "fur", k: 0.045 })),
  // The hind legs.
  ...both(ball("Thigh.L", [0.18, 0.66, -0.62], [0.16, 0.28, 0.25], { mat: "fur", turn: [-6, 0, 0], k: 0.12 })),
  ...both(limb("Thigh.L", [0.185, 0.6, -0.57], at("Shin.L"), 0.18, 0.15, { mat: "fur", k: 0.09 })),
  ...both(limb("Shin.L", at("Shin.L"), at("Foot.L"), 0.14, 0.1, { mat: "fur", k: 0.05 })),
  ...both(limb("Foot.L", [0.18, 0.065, -0.73], [0.175, 0.058, -0.56], 0.07, 0.06, { mat: "fur", k: 0.03 })),
  ...both(ball("FootToes.L", [0.173, 0.048, -0.51], [0.096, 0.049, 0.08], { mat: "fur", turn: [0, -6, 0], k: 0.03 })),
];
/** The front legs, a shape of their own: each turns in the shoulder like a ball in its socket, so a raised arm
 * leaves the ribs behind and an armpit opens under it. */
const ARMS = [
  ...both(ball("Shoulder.L", [0.18, 0.79, 0.29], [0.145, 0.185, 0.175], { mat: "fur", turn: [-22, 0, 0], k: 0.12 })),
  ...both(limb("Arm.L", at("Arm.L"), at("Forearm.L"), 0.155, 0.145, { mat: "fur", k: 0.12 })),
  ...both(limb("Forearm.L", at("Forearm.L"), at("Paw.L"), 0.13, 0.102, { mat: "fur", k: 0.04 })),
  ...both(ball("Paw.L", [0.178, 0.062, 0.33], [0.1, 0.063, 0.115], { mat: "fur", turn: [0, -12, 0], k: 0.04 })),
  ...both(ball("PawToes.L", [0.168, 0.048, 0.43], [0.104, 0.049, 0.07], { mat: "fur", turn: [0, -12, 0], k: 0.03 })),
];
const JAW = both(limb("Jaw", [0.028, 0.832, 0.726], [0.014, 0.797, 0.955], 0.074, 0.042, { mat: "tan", k: 0.03 }));
/** Above 0 inside the mouth: under the muzzle, and on top of the jaw. */
const palate = ([x, y, z]) => Math.min(z - 0.79, 0.99 - z, 0.056 - Math.abs(x), 0.888 - (z - 0.8) * 0.151 - 0.034 - y);
const tongue = ([x, y, z]) => Math.min(z - 0.73, 0.98 - z, 0.075 - Math.abs(x), y - (0.832 - (z - 0.726) * 0.153 + 0.012));

/** A saw's edge along `v`, `deep` metres, a tooth every `wide`: where one colour of fur falls over another. */
const teeth = (v, wide, deep) => (Math.abs((((v / wide) % 1) + 1) % 1 - 0.5) * 2 - 0.5) * deep;
/** The fur's markings: where each is, above 0. */
const MARKS = [
  // Dark legs.
  ["dark", ["fur"], ([x, y, z]) => Math.min(0.4 - y + teeth(Math.atan2(z < -0.2 ? z + 0.55 : z - 0.27, Math.abs(x) - 0.21), Math.PI / 3, 0.07), Math.max(z - 0.08, -0.36 - z))],
  ["mouth", ["fur"], palate],
  // A lighter head, its fur falling back over the neck.
  ["tan", ["fur"], ([x, y, z]) => z - 0.6 - (0.95 - y) * 0.35 + teeth(Math.atan2(y - 0.9, Math.abs(x)) + 0.4, Math.PI / 4, 0.06)],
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
      const sum = new Map();
      for (const [n, w] of [...a.weights.map(([n, w]) => [n, w * (1 - t)]), ...b.weights.map(([n, w]) => [n, w * t])]) sum.set(n, (sum.get(n) ?? 0) + w);
      const c = points.push({ p: vec.mix(a.p, b.p, t), n: a.n, weights: [...sum] }) - 1;
      parts.in.push(c);
      parts.out.push(c);
    });
    for (const [side, mat] of [["in", colour], ["out", f.mat]]) for (let k = 1; k + 1 < parts[side].length; k++) out.push({ v: [parts[side][0], parts[side][k], parts[side][k + 1]], mat });
  }
  return { vertices: points, faces: out };
}

/** A lock of shaggy fur: a flat wedge from inside the skin at `root` to a point at `tip`. `out` is the way its flat side looks. */
function lock(bone, root, tip, wide, out, mat = "fur") {
  return tube([
    { at: root, r: [wide, wide * 0.42], bone },
    { at: vec.mix(root, tip, 0.5), r: [wide * 0.6, wide * 0.3], bone },
    { at: tip, r: 0, bone },
  ], { mat, sides: 4, up: out });
}

/** Five long curved claws on a foot, fanned about its middle: `toe` is the middle claw's root. */
function claws(bone, toe, { yaw = 0, spread = 0.035, long = 0.075, r = 0.014 }) {
  return join([-2, -1, 0, 1, 2].map((i) => {
    const a = ((yaw + i * 9) * Math.PI) / 180;
    const out = [Math.sin(a), 0, Math.cos(a)];
    const root = [toe[0] + i * spread * Math.cos((yaw * Math.PI) / 180), toe[1], toe[2] - i * spread * Math.sin((yaw * Math.PI) / 180) - Math.abs(i) * 0.014];
    const on = (ahead, y) => vec.add(root, [out[0] * ahead, y, out[2] * ahead]);
    return tube([{ at: on(-0.03, 0), r, bone }, { at: on(long * 0.45, 0.006), r: r * 0.85, bone }, { at: on(long, -toe[1] + 0.006), r: 0, bone }], { mat: "horn", sides: 4 });
  }));
}

/** A small round ear, cupped, open ahead and a little to the side. */
function ear() {
  const [c, ahead] = [[0.172, 1.172, 0.603], vec.unit([0.42, 0.05, 0.9])];
  const ring = (z, r) => ({ at: vec.add(c, vec.mul(ahead, z)), r, bone: "Ear.L" });
  const cup = tube([ring(-0.055, 0.048), ring(-0.02, 0.088), ring(0.022, 0.082), ring(-0.004, 0.055)], { mat: "fur", sides: 8 });
  // The bottom of the cup is dark.
  for (const f of cup.faces) if (f.v.every((i) => Math.abs(vec.dot(vec.sub(cup.vertices[i].p, c), ahead) + 0.004) < 1e-4)) f.mat = "dark";
  return cup;
}

/** The same on the left and on the right. */
const two = (name, l, r = l) => ({ [`${name}.L`]: l, [`${name}.R`]: r });
/** Ribs that fill by `by`, a share of their size, with the neck, the shoulders and the rider's seat kept as they are. */
const breath = (by) => ({ Spine: 1 + by, Neck: 1 / (1 + by), Back: 1 / (1 + by), ...two("Shoulder", 1 / (1 + by)) });
/** All four feet where they stand at rest. */
const STAND = Object.fromEntries(Object.entries(LEGS).map(([n, l]) => [n, { at: at(l.foot) }]));

/** Stands heavily, breathes deep, leans from one side to the other and swings its low head, sniffing. Its first frame is the rest pose. */
function idling(rig) {
  const S = 7;
  // The head's nod and turn: down and across to the left, over to the right near the ground, up to scent, and back.
  const nose = keyed([[0, [0, 0]], [0.5, [2, 1]], [1.7, [15, 17]], [2.5, [17, 13]], [3.7, [14, -18]], [4.4, [5, -20]], [5.2, [-7, -8]], [5.9, [-5, -2]], [6.6, [0, 0]]], S);
  const weight = keyed([[0, 0], [1.6, 1], [2.4, 0.9], [4, -1], [4.9, -0.9], [6.3, 0]], S);
  const sniff = keyed([[0, 0], [1.7, 0], [1.9, 1], [2.5, 0.8], [2.7, 0], [5, 0], [5.2, 1], [5.8, 1], [6, 0]], S);
  const flick = keyed([[0, 0], [2.9, 0], [3, 1], [3.15, 0], [3.3, 0.7], [3.5, 0]], S);
  const blink = keyed([[0, 1], [1.2, 1], [1.28, 0.15], [1.4, 1], [4.3, 1], [4.38, 0.15], [4.5, 1]], S);
  const lungs = keyed([[0, 0], [0.42, 1], [0.5, 1]], 1);
  return clip(rig, LEGS, {
    name: "Idle", seconds: S,
    pose: (p, t) => {
      const [nod, yaw] = nose(t);
      const [late, follow] = nose(t - 0.25);
      const w = weight(t);
      const b = lungs((p * 2) % 1);
      const quiver = 1.3 * sniff(t) * Math.sin(t * Math.PI * 2 * 3.5);
      return {
        size: { ...breath(0.03 * b), Eyes: [1, blink(t), 1] },
        move: { Hips: [0.035 * w, -0.012 * Math.abs(w) - 0.004 * b, 0.012 * weight(t - 0.5)], ...two("Shoulder", [0, 0.018 * w, 0], [0, -0.018 * w, 0]) },
        turn: {
          Hips: [0, -1.5 * w, -2.6 * w], Spine: [0, 0.8 * w, 1.6 * w], Chest: [0.8 * b, 0.08 * follow, 2.2 * weight(t - 0.3)],
          Neck: [nod * 0.75 - 0.8 * b, yaw * 0.6, -0.5 * w], Head: [late * 0.35 + quiver, follow * 0.55, -0.12 * yaw],
          Jaw: [1.5 * sniff(t), 0, 0],
          "Ear.L": [0, 22 * flick(t), -8 * flick(t)], "Ear.R": [-4 * sniff(t), 0, 0],
        },
        feet: STAND,
      };
    },
  });
}

// The walk: the hind foot of a side lands, then the front foot of that side as the hind one takes the weight, then the
// same on the other side. Each hind foot comes down on the front one's print or a little past it.
const RAD = Math.PI / 180;
/** Where the toes' joint stands from the foot's, up and ahead. */
const TOE = { F: [-0.08, 0.11], H: [-0.08, 0.18] };
const WALK = { seconds: 1.2, speed: 1.1, duty: 0.66, down: { HL: 0, FL: 0.19, HR: 0.5, FR: 0.69 } };

function walking(rig) {
  const { seconds, speed, duty, down } = WALK;
  const side = (l) => (l.endsWith("L") ? 1 : -1);
  const steps = Object.fromEntries(Object.keys(LEGS).map((l) => [l, l[0] === "F"
    ? { home: [side(l) * 0.13, 0.115, 0.3], down: down[l], duty, lift: 0.14, ahead: 0.0, roll: [-5, 42], toe: TOE.F, heel: [-0.115, -0.03], fold: 26 }
    : { home: [side(l) * 0.16, 0.115, -0.68], down: down[l], duty, lift: 0.085, ahead: 0, roll: [-5, 40], toe: TOE.H, heel: [-0.115, -0.09], fold: 0 }]));
  const onGround = gait({ period: seconds, speed, steps });
  return clip(rig, LEGS, {
    name: "Walk", seconds, fps: 40, gait: { speed },
    pose: (p) => {
      const feet = onGround(p);
      const toes = {};
      for (const [l, f] of Object.entries(feet)) {
        const front = l[0] === "F";
        const k = ((((p - down[l]) % 1) + 1) % 1 - duty) / (1 - duty);
        // The front paws turn in, and further in as they swing through.
        f.yaw = -side(l) * (front ? 12 + (f.down ? 0 : 14 * Math.sin(Math.PI * k) ** 2) : 5);
        // A turned foot also rolls along the way it points.
        const [y, z] = f.pitch > 0 ? steps[l].toe : steps[l].heel;
        const [turn, a] = [f.yaw * RAD, f.pitch * RAD];
        const back = z - (y * Math.sin(a) + z * Math.cos(a));
        f.at = [f.at[0] + Math.sin(turn) * back, f.at[1], f.at[2] + (Math.cos(turn) - 1) * back];
        // The toes lie flat until they leave, hang in the air, and are lifted to land.
        toes[`${front ? "Paw" : "Foot"}Toes.${l[1]}`] = [f.down ? -f.pitch : -f.pitch * (1 - 0.7 * smooth(k / 0.3)) - 8 * Math.sin(Math.PI * smooth(k)), 0, 0];
      }
      // A shoulder blade slides up as its leg takes the weight, and swings with the leg.
      const blade = (l) => {
        const q = p - down[l];
        return { up: 0.034 * wave(q, 0.27) + 0.01 * wave(q, 0.2, 2), swing: -15 * wave(q, -0.02) };
      };
      const [l, r] = [blade("FL"), blade("FR")];
      return {
        move: { Hips: [0.028 * wave(p, 0.31), -0.045 + 0.012 * wave(p, 0.33, 2), 0], "Shoulder.L": [0, l.up, 0], "Shoulder.R": [0, r.up, 0] },
        turn: {
          Hips: [0.8 * wave(p, 0.1, 2), -6 * wave(p, 0.02), -3.2 * wave(p, 0.8)],
          Spine: [0.8 * wave(p, 0.2, 2), 5 * wave(p, 0.08), 2 * wave(p, 0.85)],
          Chest: [-1.6 * wave(p, 0.5, 2), -4 * wave(p, 0.3), -3 * wave(p, 0.02)],
          Belly: [1.5 * wave(p, 0.45, 2), 0, -5 * wave(p, 0.45)],
          Neck: [22 + 2.5 * wave(p, 0.3, 2), 8 * wave(p, 0.36), 2.5 * wave(p, 0.05)],
          Head: [-3 + 2 * wave(p, 0.42, 2), 5 * wave(p, 0.44), 2 * wave(p, 0.3)],
          "Shoulder.L": [l.swing, 0, 0], "Shoulder.R": [r.swing, 0, 0],
          // The seat keeps level: it takes half of the spine's roll.
          Back: [0, 0, 1 * wave(p, 0.8)],
          ...two("Ear", [3 * wave(p, 0.5, 2), 0, 0]),
          ...toes,
        },
        feet,
      };
    },
  });
}

/** Its legs, with middle joints that a clip can swing out to any side: `poles` sets where they point. */
function free() {
  const legs = Object.fromEntries(Object.entries(LEGS).map(([n, l]) => [n, { ...l }]));
  return { legs, poles: (by) => Object.entries(by).forEach(([n, pole]) => (legs[n].pole = pole)) };
}
/** Rows of keys, `{ group: { name: keys } }`, as a function of time that gives every row's value. */
const rows = (all) => {
  const run = Object.entries(all).map(([group, of]) => [group, Object.entries(of).map(([n, keys]) => [n, keyed(keys)])]);
  return (t) => Object.fromEntries(run.map(([group, of]) => [group, Object.fromEntries(of.map(([n, f]) => [n, f(t)]))]));
};
const REST = Object.fromEntries(Object.entries(LEGS).map(([n, l]) => [n, { at: at(l.foot), face: [0, 0, 0], pole: l.pole }]));

/** Asleep: where everything lies. It rests on its belly, a little bent, its chin on its front paws. */
const LAID = {
  // The neck sinks between the shoulders, so the nape makes one line with the hump.
  nape: 0.8,
  move: { Hips: [0, -0.43, 0], "Shoulder.L": [0, -0.015, 0], "Shoulder.R": [0, -0.015, 0], "Ear.L": [-0.025, -0.045, 0.03], "Ear.R": [0.02, -0.03, 0.02] },
  turn: {
    Hips: [-4, 14, 3], Spine: [2, -10, -1], Chest: [6, -14, -1], Belly: [0, 0, -2],
    Neck: [40, -14, 0], Head: [-48, -4, 4], "Ear.L": [-14, 0, -8], "Ear.R": [-14, 0, 8],
  },
  size: { Belly: [1.08, 0.69, 1.03], Eyes: [1, 0.2, 1] },
  at: { FL: [0.2, 0.105, 0.7], FR: [-0.12, 0.105, 0.7], HL: [0.24, 0.115, -0.72], HR: [-0.33, 0.115, -0.66] },
  face: { FL: [0, -24, 0], FR: [0, 30, 0], HL: [0, 14, 0], HR: [0, -8, 0] },
  pole: { FL: [1, 0.1, -0.5], FR: [-1, 0.15, -0.5], HL: [0.9, -0.1, 1], HR: [-0.9, -0.1, 1] },
  head: [0.12, 0.36, 0.6],
};

/** What `LAID` says as a pose, `b` of a breath in, and how far the head's joint must move to lie where it is told. */
function lying(rig, b = 0) {
  const { legs, poles } = free();
  poles(LAID.pole);
  const feet = Object.fromEntries(Object.entries(LAID.at).map(([n, p]) => [n, { at: p, pitch: LAID.face[n][0], yaw: LAID.face[n][1], splay: LAID.face[n][2] }]));
  const by = 0.08 * b;
  const [bx, high, bz] = LAID.size.Belly;
  const said = {
    size: { ...breath(by), Neck: LAID.nape / (1 + by), Head: 1 / LAID.nape, Belly: [bx, high / (1 + by), bz], Eyes: LAID.size.Eyes },
    move: { ...LAID.move, Hips: [0, LAID.move.Hips[1] + 0.03 * b, 0] },
    turn: { ...LAID.turn, Chest: [LAID.turn.Chest[0] - 1.5 * b, LAID.turn.Chest[1], LAID.turn.Chest[2]] },
    feet,
  };
  // The head lies still while the body behind it rises and falls.
  const neck = worldOf(rig, poseOf(rig, legs, said)).Neck;
  said.move.Head = new Vector3(...LAID.head).applyMatrix4(neck.invert()).sub(rig.rest.Head.t).toArray();
  return { said, legs };
}

/** Sleeps, one deep slow breath to a round; an ear twitches. */
function sleeping(rig) {
  const S = 6;
  const lungs = keyed([[0, 0], [2.3, 1], [2.7, 1], [5, 0.04]], S);
  const twitch = keyed([[0, 0], [3.4, 0], [3.5, 1], [3.65, 0.1], [3.78, 0.7], [4, 0]], S);
  return clip(rig, lying(rig).legs, {
    name: "Sleep", seconds: S,
    pose: (_, t) => {
      const { said } = lying(rig, lungs(t));
      const [x, y, z] = LAID.turn["Ear.L"];
      return { ...said, turn: { ...said.turn, "Ear.L": [x - 10 * twitch(t), y + 14 * twitch(t), z] } };
    },
  });
}

/** Starts awake: the head comes up, the front legs push up, the rump heaves up after, and it stands, looks and listens. */
function startingUp(rig) {
  const { said } = lying(rig);
  const [L, T] = [LAID, LAID.turn];
  const step = (l, from, to, high) => [[from, L.at[l]], [(from + to) / 2, REST[l].at.map((v, i) => (v + L.at[l][i]) / 2 + (i === 1 ? high : 0))], [to, REST[l].at]];
  const turned = (l, from, to) => [[from, L.face[l]], [(from + to) / 2, [8, L.face[l][1] / 2, 0]], [to, [0, 0, 0]]];
  const at0 = rows({
    move: {
      Hips: [[0.2, L.move.Hips], [0.75, [0.02, -0.36, -0.08]], [0.95, [0.02, -0.32, -0.07]], [1.3, [0, 0.012, 0.02]], [1.5, [0, -0.012, 0]], [1.8, [0, 0, 0]]],
      Head: [[0, said.move.Head], [0.3, [0, 0, 0]]],
      "Ear.L": [[0, L.move["Ear.L"]], [0.2, [0, 0, 0]]],
      "Ear.R": [[0, L.move["Ear.R"]], [0.2, [0, 0, 0]]],
      ...two("Shoulder", [[0.2, L.move["Shoulder.L"]], [0.7, [0, 0.02, 0]], [1.4, [0, 0, 0]]]),
    },
    turn: {
      Hips: [[0.2, T.Hips], [0.8, [-17, 7, 4]], [0.95, [-15, 5, 3]], [1.3, [4, 0, 0]], [1.5, [-1, 0, 0]], [1.8, [0, 0, 0]]],
      Spine: [[0.2, T.Spine], [0.75, [-7, -5, -2]], [1.35, [0, 0, 0]]],
      Chest: [[0.1, T.Chest], [0.65, [-5, -5, 0]], [1.3, [2, 0, 0]], [1.6, [0, 0, 0]]],
      Belly: [[0.3, T.Belly], [1.1, [0, 0, 4]], [1.4, [0, 0, -3]], [1.7, [0, 0, 0]]],
      Neck: [[0, T.Neck], [0.28, [-14, -4, 0]], [0.7, [2, 6, 0]], [1.05, [4, 2, 0]], [1.4, [-14, 0, 0]], [1.62, [-8, 0, 0]], [1.8, [0, 0, 0]]],
      Head: [[0.02, T.Head], [0.3, [-12, -10, 0]], [0.55, [4, 12, 0]], [0.95, [6, 8, 0]], [1.4, [6, -4, 0]], [1.8, [0, 0, 0]]],
      Jaw: [[0.1, [0, 0, 0]], [0.35, [9, 0, 0]], [0.9, [5, 0, 0]], [1.2, [0, 0, 0]]],
      "Ear.L": [[0, T["Ear.L"]], [0.15, [10, 0, 0]], [0.6, [0, -14, 0]], [1.2, [0, 0, 0]]],
      "Ear.R": [[0, T["Ear.R"]], [0.18, [10, 0, 0]], [0.5, [0, 0, 0]], [0.8, [0, 14, 0]], [1.3, [0, 0, 0]]],
    },
    size: { Belly: [[0.3, L.size.Belly], [1, [1, 1, 1]]], Eyes: [[0.02, L.size.Eyes], [0.14, [1, 1, 1]]], Neck: [[0, L.nape], [0.4, 1]], Head: [[0, 1 / L.nape], [0.4, 1]] },
    at: { FL: step("FL", 0.24, 0.52, 0.07), FR: step("FR", 0.38, 0.66, 0.07), HL: step("HL", 0.8, 1.08, 0.06), HR: step("HR", 0.92, 1.2, 0.06) },
    face: { FL: turned("FL", 0.24, 0.52), FR: turned("FR", 0.38, 0.66), HL: turned("HL", 0.8, 1.08), HR: turned("HR", 0.92, 1.2) },
    pole: Object.fromEntries(Object.keys(LEGS).map((l) => [l, l[0] === "F" ? [[0.25, L.pole[l]], [0.8, REST[l].pole]] : [[0.75, L.pole[l]], [1.25, REST[l].pole]]])),
  });
  return acting(rig, "StartUp", 1.8, at0);
}

/** A clip that plays through once, from rows of keys: `move`, `turn` and `size` as a pose has them, and the feet's `at`, `face` and `pole`. */
function acting(rig, name, seconds, said) {
  const { legs, poles } = free();
  return clip(rig, legs, {
    name, seconds, loop: false,
    pose: (_, t) => {
      const { move, turn, size = {}, at: where, face, pole } = said(t);
      poles(pole);
      return { move, turn, size, feet: Object.fromEntries(Object.entries(where).map(([n, p]) => [n, { at: p, pitch: face[n][0], yaw: face[n][1], splay: face[n][2] }])) };
    },
  });
}

/** Leans back, heaves itself up on its hind legs, stands with its paws out and its jaws open, strikes down across itself with
 * its right paw and then its left, and drops back onto all fours. */
function striking(rig) {
  const still = (v) => [[0, v]];
  const [FL, FR] = [REST.FL, REST.FR];
  const other = ([x, y, z]) => [-x, y, z];
  const turn = ([p, y, s]) => [p, -y, -s];
  // The left paw's places, the right's are their mirror: held up and out, drawn back, on its way, struck through.
  const UP = { at: [0.6, 1.76, 0.04], face: [-74, 0, -24], pole: [0.7, -1, -0.35] };
  const BACK = { at: [0.62, 2.02, -0.16], face: [-100, 0, -34], pole: [0.9, -0.5, -0.5] };
  const HIT = { at: [0.22, 1.7, 0.32], face: [-10, -14, 0], pole: [1, -0.1, 0.1] };
  const THROUGH = { at: [-0.06, 1.18, 0.18], face: [66, -30, 10], pole: [1, 0.2, 0.2] };
  const right = (k) => ({ at: other(k.at), face: turn(k.face), pole: other(k.pole) });
  const paw = (what, ground, left, strike) => {
    const of = (k) => (left ? k : right(k))[what];
    const side = left ? 1 : -1;
    const off = { at: [side * 0.22, 0.42, 0.29], face: [35, 0, 0], pole: ground.pole };
    const lift = { at: [side * 0.34, 0.92, 0.27], face: [35, 0, 0], pole: ground.pole };
    return [
      [0, ground[what]], [0.44, ground[what]], [0.6, off[what]], [0.77, lift[what]], [1.08, of(UP)], [strike - 0.24, of(UP)], [strike - 0.06, of(BACK)], [strike + 0.06, of(HIT)], [strike + 0.15, of(THROUGH)],
      ...(left ? [] : [[strike + 0.2, of(THROUGH)], [strike + 0.5, of(UP)]]),
      [2.32, what === "at" ? [side * 0.24, 0.95, 0.42] : what === "face" ? [-12, 0, 0] : ground.pole], [2.52, ground[what]],
    ];
  };
  const [ONE, TWO] = [1.5, 1.92];
  const paws = (what) => ({ FL: paw(what, FL, true, TWO), FR: paw(what, FR, false, ONE), HL: still(REST.HL[what]), HR: still(REST.HR[what]) });
  return acting(rig, "RearAndStrike", 3, rows({
    move: {
      Hips: [[0, [0, 0, 0]], [0.36, [0, -0.1, -0.12]], [0.7, [0, -0.1, -0.15]], [1.06, [0, 0.0, -0.13]], [1.22, [0, -0.02, -0.14]], [ONE - 0.06, [-0.03, -0.01, -0.15]], [ONE + 0.14, [0.03, -0.06, -0.1]],
        [TWO - 0.06, [0.03, -0.02, -0.14]], [TWO + 0.14, [-0.02, -0.07, -0.1]], [2.2, [0, -0.06, -0.12]], [2.52, [0, -0.03, 0]], [2.62, [0, -0.08, 0.02]], [3, [0, 0, 0]]],
      ...two("Shoulder", [[2.42, [0, 0, 0]], [2.6, [0, 0.05, 0]], [2.85, [0, 0, 0]]]),
    },
    turn: {
      Hips: [[0, [0, 0, 0]], [0.36, [-3, 0, 0]], [0.62, [-24, 0, 0]], [1.06, [-68, 0, 0]], [1.2, [-65, 0, 0]], [ONE - 0.08, [-68, 3, -8]], [ONE + 0.1, [-59, -3, 10]], [TWO - 0.08, [-66, -3, 9]], [TWO + 0.1, [-56, 3, -10]],
        [2.2, [-46, 0, -4]], [2.52, [0, 0, 0]], [2.64, [4, 0, 0]], [3, [0, 0, 0]]],
      Spine: [[0, [0, 0, 0]], [0.36, [4, 0, 0]], [0.7, [-7, 0, 0]], [1.06, [-9, 0, 0]], [ONE - 0.06, [-10, 2, -8]], [ONE + 0.12, [-2, -3, 13]], [TWO - 0.06, [-9, -2, 11]], [TWO + 0.12, [0, 3, -13]], [2.25, [-5, 0, 0]], [2.55, [2, 0, 0]], [3, [0, 0, 0]]],
      Chest: [[0, [0, 0, 0]], [0.36, [4, 0, 0]], [0.7, [-5, 0, 0]], [1.06, [-6, 0, 0]], [ONE - 0.05, [-8, 3, -12]], [ONE + 0.13, [2, -4, 19]], [TWO - 0.05, [-7, -3, 16]], [TWO + 0.13, [4, 4, -19]], [2.25, [-3, 0, 0]], [2.6, [3, 0, 0]], [3, [0, 0, 0]]],
      Belly: [[0.4, [0, 0, 0]], [1.1, [-8, 0, 0]], [2.3, [-6, 0, 0]], [2.65, [5, 0, 0]], [2.85, [-2, 0, 0]], [3, [0, 0, 0]]],
      Neck: [[0, [0, 0, 0]], [0.36, [16, 0, 0]], [0.7, [8, 0, 0]], [1.1, [42, 0, 0]], [ONE - 0.1, [36, 0, 12]], [ONE + 0.12, [46, 0, -18]], [TWO - 0.1, [36, 0, -16]], [TWO + 0.12, [48, 0, 18]], [2.25, [36, 0, 0]], [2.58, [10, 0, 0]], [3, [0, 0, 0]]],
      Head: [[0, [0, 0, 0]], [0.36, [4, 0, 0]], [0.75, [8, 0, 0]], [1.1, [32, 0, 0]], [ONE - 0.1, [28, 8, 0]], [ONE + 0.14, [32, -12, 0]], [TWO - 0.1, [28, -10, 0]], [TWO + 0.14, [30, 12, 0]], [2.25, [20, 0, 0]], [2.62, [6, 0, 0]], [3, [0, 0, 0]]],
      Jaw: [[0.5, [0, 0, 0]], [1.05, [38, 0, 0]], [1.3, [33, 0, 0]], [ONE, [42, 0, 0]], [1.7, [32, 0, 0]], [TWO, [42, 0, 0]], [2.3, [22, 0, 0]], [2.7, [0, 0, 0]]],
      ...two("Ear", [[0.2, [0, 0, 0]], [0.8, [-26, 0, 0]], [2.4, [-26, 0, 0]], [2.9, [0, 0, 0]]]),
      // The shoulder blades swing up and out with the arms.
      "Shoulder.L": [[0.55, [0, 0, 0]], [1.08, [-12, 0, 8]], [TWO - 0.24, [-12, 0, 8]], [TWO - 0.06, [-20, 0, 8]], [TWO + 0.12, [-14, 0, -4]], [2.45, [0, 0, 0]]],
      "Shoulder.R": [[0.55, [0, 0, 0]], [1.08, [-12, 0, -8]], [ONE - 0.24, [-12, 0, -8]], [ONE - 0.06, [-20, 0, -8]], [ONE + 0.12, [-14, 0, 4]], [ONE + 0.5, [-12, 0, -6]], [2.45, [0, 0, 0]]],
      ...two("PawToes", [[0.5, [0, 0, 0]], [1, [26, 0, 0]], [2.2, [20, 0, 0]], [2.42, [0, 0, 0]]]),
    },
    // Upright, the belly hangs and spreads.
    size: { Belly: [[0.5, [1, 1, 1]], [1.15, [1.34, 1.14, 1]], [2.2, [1.34, 1.14, 1]], [2.6, [1.05, 1.06, 1]], [2.9, [1, 1, 1]]] },
    at: paws("at"), face: paws("face"), pole: paws("pole"),
  }));
}

export default async function bear() {
  const rig = makeRig(BONES);
  const left = join(
    ear(),
    bead("Eyes", [0.09, 0.98, 0.848], [0.019, 0.022, 0.015], { mat: "black", rows: 4, sides: 6 }),
    // Eye teeth, hidden in the closed mouth.
    tube([{ at: [0.045, 0.83, 0.94], r: 0.014, bone: "Head" }, { at: [0.042, 0.77, 0.936], r: 0, bone: "Head" }], { mat: "horn", sides: 4 }),
    tube([{ at: [0.036, 0.8, 0.965], r: 0.013, bone: "Jaw" }, { at: [0.036, 0.862, 0.965], r: 0, bone: "Jaw" }], { mat: "horn", sides: 4 }),
    claws("PawToes.L", [0.147, 0.045, 0.475], { yaw: -12 }),
    claws("FootToes.L", [0.168, 0.04, -0.45], { yaw: -6, long: 0.055, spread: 0.035 }),
    // Shaggy fur: the cheeks, behind the elbows, low on the belly and down the back of the haunches.
    lock("Head", [0.195, 0.95, 0.695], [0.27, 0.79, 0.52], 0.12, [1, 0.2, 0.2], "tan"),
    lock("Head", [0.115, 0.86, 0.715], [0.155, 0.67, 0.585], 0.11, [0.7, -0.3, 0.5], "tan"),
    lock("Arm.L", [0.25, 0.6, 0.17], [0.252, 0.44, 0.065], 0.08, [1, 0, 0]),
    lock("Belly", [0.09, 0.455, 0], [0.1, 0.372, -0.22], 0.08, [0.4, -1, 0]),
    lock("Belly", [0.11, 0.455, -0.2], [0.11, 0.405, -0.42], 0.08, [0.5, -1, 0]),
    lock("Thigh.L", [0.18, 0.74, -0.79], [0.22, 0.53, -0.875], 0.13, [0.4, 0, -1]),
    lock("Thigh.L", [0.22, 0.56, -0.7], [0.215, 0.4, -0.8], 0.09, [0.4, 0, -1]),
  );
  const mesh = join(
    MARKS.reduce(marked, join(await body(PARTS, BONES, { cell: 0.026, triangles: 1280, soft: 0.11 }), await body(ARMS, BONES, { cell: 0.024, triangles: 680, soft: 0.09 }))),
    marked(await body(JAW, BONES, { cell: 0.016, triangles: 240, soft: 0.05 }), ["mouth", ["tan"], tongue]),
    bead("Head", [0, 0.888, 1.03], [0.043, 0.035, 0.026], { mat: "black", rows: 4, sides: 6 }),
    lock("Hips", [0, 0.86, -0.82], [0, 0.7, -0.93], 0.055, [0, 0, -1]),
    left, mirrored(left),
  );
  return animalDocument({ mesh, rig, colours: COLOURS, clips: [idling, walking, sleeping, startingUp, striking].map((make) => make(rig)) });
}
