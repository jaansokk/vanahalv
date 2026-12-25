// An Estonian native cow, from Quaternius's: lean and long, with a flat narrow back, a deep belly on thin legs,
// a bony rump, a thin neck, a long narrow head without horns, and a thin tail.

import { published } from "./kit/glb.mjs";
import { alive, attach, cattleDocument, eating, idle, openCattle, share, walk } from "./kit/cattle.mjs";
import { keyed, smooth } from "./kit/motion.mjs";
import { ball, bead, body as shape, both, join, tube } from "./kit/shape.mjs";

const COLOURS = { coat: "#ad7a56", pale: "#c69872", dark: "#77472f", nose: "#a17c77", hoof: "#3a2c25", eye: "#17100d" };

/** Metres, at 1.1 m to the withers. */
const FORM = {
  along: [[-2.95, -0.75], [-2.66, -0.73], [-2.53, -0.695], [-2.25, -0.62], [-1.7, -0.49], [-1.25, -0.375], [-1, -0.29], [-0.6, -0.15], [0, 0.03], [0.5, 0.17], [1.04, 0.29], [1.45, 0.38], [1.93, 0.49], [2.45, 0.655], [3, 0.79], [3.5, 0.93], [4, 1.05]],
  //       z     back   belly  half widths, from the belly up
  trunk: [
    [-0.73, 1.03, 0.5, [0.1, 0.11, 0.13, 0.12, 0.1, 0.04]],
    [-0.695, 1.065, 0.5, [0.1, 0.15, 0.175, 0.175, 0.15, 0.05]],
    [-0.62, 1.1, 0.5, [0.11, 0.17, 0.195, 0.195, 0.175, 0.065]],
    [-0.49, 1.115, 0.5, [0.12, 0.185, 0.21, 0.21, 0.205, 0.075]],
    [-0.375, 1.105, 0.49, [0.13, 0.19, 0.21, 0.215, 0.225, 0.07]],
    [-0.29, 1.09, 0.46, [0.14, 0.215, 0.235, 0.215, 0.17, 0.06]],
    [-0.15, 1.08, 0.425, [0.15, 0.24, 0.262, 0.235, 0.155, 0.055]],
    [0.03, 1.075, 0.412, [0.155, 0.25, 0.27, 0.24, 0.155, 0.055]],
    [0.17, 1.08, 0.43, [0.145, 0.235, 0.255, 0.23, 0.15, 0.052]],
    [0.29, 1.09, 0.465, [0.13, 0.2, 0.222, 0.205, 0.135, 0.05]],
    [0.38, 1.1, 0.49, [0.12, 0.185, 0.2, 0.185, 0.115, 0.045]],
    [0.49, 1.09, 0.5, [0.11, 0.175, 0.188, 0.165, 0.1, 0.042]],
    [0.655, 1.075, 0.525, [0.055, 0.125, 0.155, 0.138, 0.088, 0.036]],
    [0.71, 1.075, 0.575, [0.045, 0.1, 0.13, 0.118, 0.078, 0.034]],
    [0.79, 1.075, 0.655, [0.03, 0.068, 0.095, 0.095, 0.066, 0.032]],
    [0.93, 1.11, 0.78, [0.04, 0.07, 0.085, 0.085, 0.06, 0.035]],
    [1.05, 1.18, 0.83, [0.04, 0.07, 0.085, 0.085, 0.06, 0.035]],
  ],
  //      was  height  x      z    thick wide
  front: [[-0.015, 0.001, 0.132, 0.515, 1, 1], [0.15, 0.055, 0.132, 0.505, 0.95, 1], [0.39, 0.12, 0.13, 0.485, 0.85, 0.95], [0.9, 0.23, 0.13, 0.485, 0.73, 0.78], [1.2, 0.33, 0.13, 0.494, 1.02, 1], [1.52, 0.41, 0.132, 0.48, 0.88, 0.88], [1.85, 0.49, 0.137, 0.47, 1, 0.95], [2.25, 0.56, 0.14, 0.47, 1, 1]],
  hind: [[-0.055, 0.001, 0.132, -0.68, 1, 1], [0.15, 0.055, 0.132, -0.69, 0.95, 1], [0.39, 0.12, 0.13, -0.712, 0.85, 0.95], [0.9, 0.235, 0.128, -0.722, 0.72, 0.78], [1.27, 0.335, 0.126, -0.72, 1, 1], [1.55, 0.4, 0.126, -0.695, 0.98, 0.9], [2.1, 0.53, 0.135, -0.625, 1.12, 1], [2.75, 0.67, 0.14, -0.58, 1.05, 1]],
  head: { poll: [1.185, 1.045], muzzle: [0.8, 1.3], mouth: [0.775, 1.25], deep: [[0, 0.95], [0.5, 0.88], [1, 1.05]], wide: [[0, 0.75], [0.3, 0.72], [0.6, 0.7], [0.9, 0.95], [1, 1]] },
  ear: { root: [0.088, 1.125, 1.02], tip: [0.29, 1.125, 0.985], size: [1.5, 1.1] },
  tail: { line: [[1.06, -0.695], [1.03, -0.755], [0.95, -0.785], [0.74, -0.79], [0.53, -0.805], [0.3, -0.825]], thick: [[0, 0.95], [0.3, 0.9], [0.62, 0.8], [0.8, 1.7], [0.93, 1.6], [1, 0.8]] },
  joints: {
    Body: [0, 0.8, -0.1], Back: [0, 0.95, -0.6], Torso: [0, 0.9, -0.42], Belly: [0, 0.72, 0], Torso2: [0, 0.84, 0], Torso3: [0, 0.82, 0.28], Neck1: [0, 0.86, 0.55], Neck2: [0, 0.92, 0.71], Neck3: [0, 0.97, 0.85], Head: [0, 1.06, 0.99], Jaw: [0, 0.98, 1.05], "Ear.L": [0.085, 1.125, 1.02],
    "FrontShoulder.L": [0.1, 0.95, 0.4], "FrontUpperLeg.L": [0.13, 0.7, 0.6], "FrontLowerLeg.L": [0.135, 0.555, 0.43], "IKFrontLeg.L": [0.13, 0.33, 0.495], "FF.L": [0.13, 0.115, 0.483],
    "BackLeg.L": [0.12, 0.82, -0.53], "BackUpperLeg.L": [0.14, 0.555, -0.44], "BackLowerLeg.L": [0.127, 0.36, -0.735], "IKBackLeg.L": [0.13, 0.115, -0.71],
    Tail2: [0, 1.04, -0.72], Tail3: [0, 0.94, -0.785], Tail4: [0, 0.8, -0.789], Tail5: [0, 0.67, -0.795], Tail6: [0, 0.55, -0.803], Tail7: [0, 0.42, -0.815],
  },
};

const near = (p, c, r) => smooth(1 - Math.hypot(...p.map((v, i) => v - c[i])) / r);

export async function cowBody() {
  const body = await openCattle(published("animal_cow"), FORM);
  // The bones that show: the hips stand out over a hollow flank, and the seat beside the tail.
  const fold = keyed([[0.45, 0], [0.62, 0.02], [0.76, 0.04], [0.88, 0.03], [0.97, 0]]);
  for (const q of body.points) {
    if (q.tail > 0.3) continue;
    const [x, y, z] = q.p;
    const side = Math.sign(x);
    const flat = [Math.abs(x), y, z];
    const hip = near(flat, [0.21, 1.0, -0.38], 0.1);
    const seat = near(flat, [0.13, 0.98, -0.725], 0.09);
    const flank = near(flat, [0.17, 0.98, -0.2], 0.14) + 0.7 * near(flat, [0.2, 0.97, -0.55], 0.12);
    q.p = [x + side * (0.022 * hip + 0.02 * seat - 0.022 * flank), y + 0.022 * hip + 0.012 * seat - 0.01 * flank, z - 0.02 * seat];
    // The seat falls away between the thighs, with no shelf over the udder.
    if (Math.abs(x) < 0.12 && z < -0.55 && y > 0.6 && y < 0.8) q.p = z < -0.66 ? [x, y, z + 0.055] : [x, y - 0.1, z];
    // The loose fold under the neck.
    if (Math.abs(x) < 0.01 && y < 0.9) q.p[1] -= fold(z);
  }
  attach(body, await udder());
  attach(body, tuft());
  return body;
}

/** A small udder with four teats, between the thighs. */
async function udder() {
  const bag = await shape(
    [ball("Torso", [0, 0.5, -0.43], [0.085, 0.075, 0.105], { mat: "nose" }), ...both(ball("Torso", [0.045, 0.462, -0.4], [0.045, 0.045, 0.05], { mat: "nose" })), ...both(ball("Torso", [0.045, 0.468, -0.475], [0.045, 0.045, 0.05], { mat: "nose" }))],
    { Torso: { parent: null, at: [0, 0, 0] } },
    { cell: 0.018, triangles: 130 },
  );
  const teats = [[0.045, 0.425, -0.385], [0.045, 0.43, -0.48]].flatMap(([x, y, z]) => [x, -x].map((x) => tube([{ at: [x, y + 0.012, z], r: 0.012, bone: "Torso" }, { at: [x * 1.1, y - 0.03, z + 0.004], r: 0.008, bone: "Torso" }], { mat: "nose", sides: 4 })));
  return join(bag, ...teats);
}

/** The tuft on its poll: a low cushion of curls, with short locks that lie down over the forehead. */
function tuft() {
  const lock = (x, tip) => tube([{ at: [x, 1.21, 1.015], r: [0.024, 0.016], bone: "Head" }, { at: [(x + tip[0]) / 2, 1.2, 1.065], r: [0.024, 0.014], bone: "Head" }, { at: tip, r: 0, bone: "Head" }], { mat: "dark", sides: 5 });
  return join(bead("Head", [0, 1.184, 1.018], [0.056, 0.043, 0.05], { mat: "dark", rows: 4, sides: 8 }), lock(0, [0.004, 1.14, 1.105]), lock(0.034, [0.05, 1.155, 1.085]), lock(-0.034, [-0.045, 1.16, 1.087]));
}

/** Pale red all over: paler below, inside the legs and round the muzzle, darker down the face. */
function coat({ at: [x, y, z], n, mat, weights }) {
  if (COLOURS[mat]) return mat;
  if (/^Eye/.test(mat)) return "eye";
  if (mat === "Hooves") return "hoof";
  if (mat === "Muzzle" && y > 0.7) return n[1] < -0.45 ? "pale" : "nose";
  if (share(weights, /^Tail/) > 0.6) return y < 0.53 ? "dark" : "coat";
  if (share(weights, /^Ear/) > 0.4) return mat === "Main_Light" ? "pale" : "coat";
  if (share(weights, /^(Head|Jaw)/) > 0.6) {
    if (n[2] > 0.4 && n[1] > 0 && z < 1.25 && Math.abs(n[0]) < 0.6) return "dark";
    return z > 1.2 ? "pale" : "coat";
  }
  if (y < (z > 0.6 ? 0 : 0.55) && n[0] * Math.sign(x) < -0.35) return "pale";
  return n[1] < -0.55 && y < 0.62 && z < 0.55 ? "pale" : "coat";
}

export default async function cow() {
  const it = alive(await cowBody());
  return cattleDocument(it, { paint: coat, colours: COLOURS, clips: [idle(it), eating(it), walk(it)] });
}
