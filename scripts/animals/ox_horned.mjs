// An ox of the Estonian native breed, from Quaternius's bull: a castrated bull, tall in the legs, with a level back,
// a flat neck, high hip bones over a tucked flank, a long plain head with a broad forehead, and a thin tail. It has horns
// and the breed's old pattern: back, belly and legs white, with a coloured patch along each side that runs on into a
// coloured neck and head.

import { published } from "./kit/glb.mjs";
import { alive, attach, cattleDocument, chew, ear, flick, line, openCattle, share, standing, swung, walk, LEGS } from "./kit/cattle.mjs";
import { clamp, clip, keyed, smooth, wave } from "./kit/motion.mjs";
import { ball, body as shape, both, join, limb, mirrored, tube } from "./kit/shape.mjs";

const COLOURS = { coat: "#98603f", neck: "#824c2d", dark: "#5c321f", pale: "#b5815c", nose: "#7d5a52", hoof: "#33261f", eye: "#140d0a", white: "#e3d8c6", horn: "#d6c9ab" };

/** Metres, at 1.2 m to the withers, as ./kit/cattle.mjs `openCattle` takes them. */
const FORM = {
  along: [[-2.95, -0.77], [-2.66, -0.75], [-2.53, -0.715], [-2.25, -0.63], [-1.7, -0.5], [-1.25, -0.385], [-1, -0.3], [-0.6, -0.15], [0, 0.03], [0.5, 0.18], [1.04, 0.31], [1.45, 0.41], [1.93, 0.53], [2.2, 0.61], [2.45, 0.7], [2.63, 0.765], [3, 0.88], [3.5, 1.03], [4, 1.16]],
  // The bull's belly is higher than the cow's.
  under: [[-2.7, 2.05], [-1.9, 2.2], [-1.48, 2.42], [-1.05, 2.49], [-0.6, 2.34], [0, 2.29], [0.47, 2.06], [1.02, 2.01], [1.29, 2.08], [2.14, 2.07], [2.45, 2.13], [2.63, 2.35], [3.02, 2.6], [3.39, 2.86], [3.72, 2.94], [4.3, 2.95]],
  //       z     back   belly  half widths, from the belly up
  trunk: [
    [-0.75, 1.1, 0.645, [0.1, 0.115, 0.135, 0.13, 0.105, 0.04]],
    [-0.715, 1.145, 0.64, [0.1, 0.16, 0.19, 0.185, 0.155, 0.05]],
    [-0.63, 1.185, 0.635, [0.11, 0.185, 0.215, 0.21, 0.18, 0.065]],
    [-0.5, 1.205, 0.66, [0.11, 0.19, 0.225, 0.22, 0.21, 0.075]],
    [-0.385, 1.2, 0.65, [0.115, 0.185, 0.215, 0.215, 0.225, 0.07]],
    [-0.3, 1.185, 0.635, [0.12, 0.19, 0.21, 0.2, 0.165, 0.06]],
    [-0.15, 1.18, 0.615, [0.13, 0.21, 0.235, 0.215, 0.155, 0.058]],
    [0.03, 1.182, 0.592, [0.135, 0.22, 0.245, 0.225, 0.16, 0.058]],
    [0.18, 1.187, 0.576, [0.14, 0.226, 0.252, 0.232, 0.165, 0.06]],
    [0.3, 1.195, 0.555, [0.15, 0.24, 0.275, 0.255, 0.18, 0.066]],
    [0.42, 1.2, 0.538, [0.155, 0.25, 0.292, 0.27, 0.185, 0.068]],
    [0.55, 1.2, 0.53, [0.15, 0.25, 0.288, 0.262, 0.175, 0.066]],
    [0.68, 1.193, 0.53, [0.125, 0.215, 0.25, 0.228, 0.158, 0.06]],
    [0.765, 1.188, 0.555, [0.09, 0.165, 0.2, 0.19, 0.14, 0.058]],
    [0.86, 1.183, 0.61, [0.065, 0.13, 0.168, 0.168, 0.13, 0.057]],
    [1, 1.178, 0.695, [0.06, 0.115, 0.148, 0.15, 0.118, 0.056]],
    [1.15, 1.172, 0.76, [0.06, 0.11, 0.135, 0.135, 0.11, 0.056]],
  ],
  //      was  height  x      z    thick wide
  armpit: 2.06,
  front: [[-0.015, 0.001, 0.155, 0.53, 1.12, 1.12], [0.15, 0.06, 0.155, 0.52, 1.06, 1.08], [0.39, 0.13, 0.153, 0.5, 0.96, 1.04], [0.9, 0.28, 0.153, 0.497, 0.94, 1], [1.2, 0.41, 0.153, 0.507, 0.92, 0.9], [1.52, 0.495, 0.153, 0.49, 1.15, 1], [1.85, 0.565, 0.15, 0.48, 1.1, 0.9]],
  hind: [[-0.055, 0.001, 0.14, -0.69, 1.08, 1.08], [0.15, 0.06, 0.14, -0.7, 1.02, 1.05], [0.39, 0.13, 0.138, -0.722, 0.92, 1], [0.9, 0.295, 0.136, -0.735, 0.9, 0.95], [1.27, 0.435, 0.136, -0.735, 1.26, 1.24], [1.55, 0.515, 0.138, -0.7, 1.36, 1.24], [2.1, 0.655, 0.148, -0.63, 1.55, 1.35], [2.75, 0.8, 0.152, -0.59, 1.25, 1.15]],
  head: { poll: [1.165, 1.15], muzzle: [0.66, 1.465], mouth: [0.63, 1.405], deep: [[0, 1], [0.2, 1.1], [0.5, 1.3], [0.75, 1.35], [1, 1.4]], wide: [[0, 0.95], [0.3, 0.93], [0.6, 0.95], [0.9, 1.35], [1, 1.45]] },
  ear: { root: [0.125, 1.095, 1.13], tip: [0.285, 1.057, 1.092], size: [1.08, 0.87] },
  tail: { line: [[1.15, -0.715], [1.12, -0.775], [1.04, -0.805], [0.78, -0.81], [0.5, -0.825], [0.17, -0.845]], thick: [[0, 1.05], [0.3, 1], [0.55, 0.9], [0.65, 2.1], [0.72, 2.2], [0.78, 1]] },
  joints: {
    Body: [0, 0.9, -0.1], Back: [0, 1.04, -0.61], Torso: [0, 0.99, -0.43], Belly: [0, 0.86, 0], Torso2: [0, 0.94, 0], Torso3: [0, 0.92, 0.28], Neck1: [0, 0.94, 0.6], Neck2: [0, 0.97, 0.77], Neck3: [0, 1, 0.93], Head: [0, 1.04, 1.09], Jaw: [0, 0.9, 1.17], "Ear.L": [0.12, 1.095, 1.13],
    "FrontShoulder.L": [0.12, 1.05, 0.42], "FrontUpperLeg.L": [0.16, 0.81, 0.63], "FrontLowerLeg.L": [0.158, 0.625, 0.44], "IKFrontLeg.L": [0.153, 0.41, 0.508], "FF.L": [0.153, 0.125, 0.498],
    "BackLeg.L": [0.13, 0.92, -0.54], "BackUpperLeg.L": [0.155, 0.68, -0.45], "BackLowerLeg.L": [0.134, 0.46, -0.75], "IKBackLeg.L": [0.14, 0.125, -0.722],
    Tail2: [0, 1.13, -0.74], Tail3: [0, 1.03, -0.805], Tail4: [0, 0.88, -0.809], Tail5: [0, 0.74, -0.815], Tail6: [0, 0.61, -0.823], Tail7: [0, 0.48, -0.835],
  },
};

/** The height of its poll, which is flat. */
const POLL = 1.18;

const near = (p, c, r) => smooth(1 - Math.hypot(...p.map((v, i) => (v - c[i]) / r[i])));

/** Whether a point is one of the pack's front legs', up to `top` of the pack's height. */
const ofArm = ({ was: [x, y, z] }, top) => Math.abs(x) > 0.4 && y < top && z > 1.2 && z < 2.45;

/**
 * Takes the front legs off the trunk, closes it where they were, and hangs them in shoulders of their own: a blade, an
 * arm, an elbow and a thick forearm down to the knee. So a leg slides along the ribs and stretches no skin.
 */
async function freeArms(body) {
  const { points, faces, bones } = body;
  const arm = (f) => f.v.some((i) => ofArm(points[i], 2.05));
  const gone = faces.filter(arm);
  const edges = new Map(gone.flatMap((f) => f.v.map((i, k) => [`${i} ${f.v[(k + 1) % 3]}`, [i, f.v[(k + 1) % 3]]])));
  const rim = new Map([...edges.values()].filter(([a, b]) => !edges.has(`${b} ${a}`)));
  body.faces = [...faces.filter((f) => !arm(f)), ...gone.filter((f) => f.v.every((i) => ofArm(points[i], 1.3)))];
  for (const side of [1, -1]) {
    const loop = [[...rim.keys()].find((i) => points[i].p[0] * side > 0)];
    while (rim.get(loop.at(-1)) !== loop[0]) loop.push(rim.get(loop.at(-1)));
    const middle = [0, 1, 2].map((k) => loop.reduce((s, i) => s + points[i].p[k], 0) / loop.length);
    const c = points.push({ p: middle, weights: { Torso2: 1 }, ear: 0, tail: 0, was: [0, 2.1, 2] }) - 1;
    loop.forEach((i, k) => body.faces.push({ v: [i, loop[(k + 1) % loop.length], c], mat: "Main", flat: {} }));
  }
  for (const q of points) {
    const to = ofArm(q, 1.3) ? `FrontLowerLeg.${q.p[0] < 0 ? "R" : "L"}` : "Torso2";
    for (const n of Object.keys(q.weights)) {
      if (to === "Torso2" ? !/^Front/.test(n) : n !== "Torso2") continue;
      q.weights[to] = (q.weights[to] ?? 0) + q.weights[n];
      delete q.weights[n];
    }
  }
  const at = (n) => bones[n].at;
  const coat = { mat: "coat" };
  attach(body, await shape([
    ...both(ball("FrontShoulder.L", [0.15, 0.89, 0.5], [0.156, 0.27, 0.175], { ...coat, turn: [16, 0, 6], k: 0.1 })),
    ...both(limb("FrontUpperLeg.L", at("FrontUpperLeg.L"), at("FrontLowerLeg.L"), 0.11, 0.09, { ...coat, k: 0.08 })),
    ...both(ball("FrontLowerLeg.L", [0.185, 0.645, 0.405], [0.045, 0.06, 0.05], { ...coat, k: 0.05 })),
    ...both(limb("FrontLowerLeg.L", [0.183, 0.62, 0.455], [0.201, 0.418, 0.512], 0.092, 0.065, { ...coat, k: 0.06 })),
  ], bones, { cell: 0.026, triangles: 420, soft: 0.07 }));
}

async function oxBody() {
  const body = await openCattle(published("animal_bull"), FORM);
  const dewlap = keyed([[0.62, 0], [0.74, 0.03], [0.9, 0.045], [1.05, 0.025], [1.15, 0]]);
  for (const q of body.points) {
    if (q.tail > 0.3 || q.ear > 0) continue;
    const [x, y, z] = q.p;
    const flat = [Math.abs(x), y, z];
    // The bones that show: high hips over a hollow flank, and the seat beside the tail.
    const hip = near(flat, [0.2, 1.11, -0.42], [0.12, 0.12, 0.12]);
    const seat = near(flat, [0.14, 1.06, -0.74], [0.09, 0.09, 0.09]);
    const flank = near(flat, [0.18, 1.05, -0.24], [0.14, 0.14, 0.14]);
    // The muscle of the thigh.
    const thigh = near(flat, [0.2, 0.86, -0.6], [0.16, 0.2, 0.17]);
    q.p = [x + Math.sign(x) * (0.045 * hip + 0.018 * seat - 0.032 * flank + 0.045 * thigh), y + 0.04 * hip + 0.012 * seat - 0.01 * flank, z - 0.02 * seat];
    // The seat falls away between the thighs, with no shelf.
    if (Math.abs(x) < 0.13 && z < -0.59 && y > 0.77 && y < 0.905) q.p = z < -0.7 ? [x, y, z + 0.055] : [x, y - 0.1, z];
    // The ribs give way under the shoulder that slides over them.
    q.p[0] -= Math.sign(x) * 0.03 * near(flat, [0.27, 0.8, 0.52], [0.14, 0.17, 0.17]);
    // The loose fold of skin down the throat.
    if (Math.abs(x) < 0.01 && y < 0.9) q.p[1] -= dewlap(z);
    // A flat poll.
    if (z > 1 && y > POLL) q.p[1] = POLL + (y - POLL) * 0.2;
  }
  await freeArms(body);
  return body;
}

/** Reddish brown all over, darker on the neck, darkest down the face. */
function coat({ at: [x, y, z], n, mat, weights }) {
  if (/^Eye/.test(mat)) return "eye";
  if (mat === "Hooves") return "hoof";
  // What was attached has colours of its own.
  if (/^[a-z]/.test(mat)) return mat;
  if (mat === "Muzzle" && y > 0.7) return "nose";
  if (share(weights, /^Tail/) > 0.6) return y < 0.64 ? "dark" : "coat";
  if (share(weights, /^Ear/) > 0.4) return mat === "Main_Light" ? "coat" : "neck";
  if (share(weights, /^(Head|Jaw)/) > 0.6) return n[2] > 0.35 && n[1] > 0 ? "dark" : "neck";
  return "coat";
}

/**
 * Stands heavily and patiently: its weight goes slowly from its left hind leg to its right one, and the left one rests on
 * its toe. It chews, lowers its head a little and lifts it again, flicks an ear and turns the other, and swings its tail once.
 */
function idle(it) {
  const over = keyed([[0, 0], [0.12, 0], [0.32, 1], [0.7, 1], [0.9, 0], [1, 0]]);
  // The resting leg is taken off the ground for a moment as it goes and as it comes back.
  const step = keyed([[0, 0], [0.27, 0], [0.33, 1], [0.7, 1], [0.76, 0], [1, 0]]);
  const lifted = keyed([[0, 0], [0.27, 0], [0.3, 1], [0.335, 0], [0.695, 0], [0.73, 1], [0.765, 0], [1, 0]]);
  const low = keyed([[0, 0], [0.34, 0], [0.54, 1], [0.66, 0.9], [0.86, -0.12], [1, 0]]);
  const chewing = keyed([[0, 1], [0.42, 1], [0.46, 0], [0.56, 0], [0.6, 1], [1, 1]]);
  const swallow = keyed([[0, 0], [0.45, 0], [0.5, 1], [0.57, 0], [1, 0]]);
  const swing = keyed([[0, 0], [0.74, 0], [0.8, -0.3], [0.86, 1], [0.92, -0.35], [0.97, 0.08], [1, 0]]);
  const breath = keyed([[0, 0], [0.45, 1], [0.55, 1], [0.96, 0], [1, 0]]);
  const flicked = flick(0.17, 0.045);
  const listens = keyed([[0, 0], [0.58, 0], [0.63, 1], [0.76, 1], [0.84, 0], [1, 0]]);
  return clip(it.rig, LEGS, {
    name: "Idle",
    seconds: 7,
    pose: (p) => {
      const [w, d, s, full] = [over(p), low(p), step(p), breath((p * 2) % 1)];
      const jaw = chewing(p);
      return {
        move: { Body: [-0.032 * w, -0.008 * w, 0] },
        size: { Belly: [1 + 0.045 * full, 1 + 0.016 * full, 1] },
        turn: {
          Back: [0, 1.2 * w, -3 * w],
          Torso: [0, -0.8 * w, 2 * w],
          Torso2: [0, 0, 1 * w],
          Torso3: [1.5 * d, 0, 0],
          Neck1: [5 * d - 0.5 * full, 1.5 * w, 0],
          Neck2: [5 * d - 2 * swallow(p), 2 * w, 0],
          Neck3: [2 * d, 1.5 * w, 0],
          Head: [-4 * d + 4 * swallow(p) + 0.8 * jaw * (0.5 - 0.5 * wave(p, 0, 7)), 1.5 * w, -1.5 * d],
          Jaw: chew(p * 7, 1.25 * jaw),
          "Ear.L": [-6 * listens(p), 26 * listens(p), -6 * listens(p)],
          "Ear.R": ear(-1, flicked(p)),
          ...swung((i) => { const k = swing(clamp(p - 0.008 * i)); return [-1.5 * Math.abs(k), k * [22, 18, 15, 14, 14, 16][i] + (i ? 0 : 3 * w)]; }),
        },
        feet: standing(it, { HL: [0.005 * s, 0.05 * s, 0.022 * lifted(p), 26 * s, 9 * s] }),
      };
    },
  });
}

/** Above 0 past a line across it, `at` metres along `[y, z]`. */
const past = (dy, dz, at, uneven = () => 0) => ([x, y, z]) => y * dy + z * dz - at + uneven(x, y);
/** The pale ring above the nose, and the neck, darker from the shoulder on. */
const RING = ["pale", ["dark", "neck"], past(-0.8, 0.6, 0.185)];
const NECK = ["neck", ["coat"], past(0.25, 0.97, 0.98, (x, y) => 0.02 * Math.sin(y * 21 + 3 * Math.sign(x)))];

/** The left horn: out from the poll, then ahead and up, `[at, thickness]`. */
const HORN = [[[0.055, 1.15, 1.13], 0.042], [[0.145, 1.172, 1.137], 0.04], [[0.23, 1.197, 1.165], 0.035], [[0.28, 1.24, 1.21], 0.028], [[0.297, 1.29, 1.245], 0.02], [[0.293, 1.347, 1.268], 0]];
const rings = (from, to) => HORN.slice(from, to).map(([at, r]) => ({ at, r, bone: "Head" }));

/** The upper and the lower edge of the patch along the body. */
const TOP = line([[-0.7, 0.98], [-0.5, 1.06], [-0.2, 1.09], [0.2, 1.08], [0.42, 1.1], [0.6, 1.3]]);
const BOTTOM = line([[-0.7, 0.9], [-0.5, 0.86], [-0.25, 0.75], [0.15, 0.71], [0.4, 0.76], [0.62, 0.76], [0.8, 0.7], [0.95, 0.5]]);

/** Above 0 where it is white. */
function white([x, y, z]) {
  const s = x < 0 ? 2 : 0;
  const uneven = 0.02 * Math.sin(z * 17 + s) + 0.014 * Math.sin(z * 39 + 2 * s);
  return Math.max(y - TOP(z) + uneven, BOTTOM(z) - y + 0.8 * Math.sin(3 * s + 1) * uneven, -0.63 - z + 0.03 * Math.sin(y * 19 + s));
}

export default async function ox_horned() {
  const body = await oxBody();
  const horn = join(tube(rings(0, 5), { mat: "horn", sides: 6 }), tube(rings(4, 6), { mat: "hoof", sides: 6 }));
  for (const mesh of [horn, mirrored(horn)]) attach(body, mesh);
  const it = alive(body);
  return cattleDocument(it, { paint: coat, colours: COLOURS, marks: [["white", ["coat", "dark"], white], NECK, RING], clips: [idle(it), walk(it, { period: 1.55, speed: 0.9, duty: 0.64, lift: 0.063, low: 10, nod: 5.5, sink: 0.032, ahead: 0, knees: [40, 52, 2], blades: 13 })] });
}
