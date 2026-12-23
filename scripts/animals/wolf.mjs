// A grey wolf: Quaternius's, reshaped. Its neck is raised and has a ruff, its chest is deep and narrow,
// its feet are large and its tail hangs.

import { published } from "./kit/glb.mjs";
import { alive, canineDocument, curled, firstOf, gallop, layTail, openCanine, packClip, sleep, startUp, walk } from "./kit/canine.mjs";
import { clamp, keyed, smooth, wave } from "./kit/motion.mjs";
import { settle, warp } from "./kit/pack.mjs";

const HEIGHT = 1;
const COLOURS = { back: "#37342e", coat: "#6f6452", flank: "#8c7f68", pale: "#c4b698", eye: "#dca22a", nose: "#14110e" };
const LEG = /Leg|^FF/;
const share = (weights, which) => Object.entries(weights).reduce((s, [n, w]) => s + (which.test(n) ? w : 0), 0);

export async function wolfBody() {
  const body = await openCanine(published("animal_wolf"));
  settle(body, { turn: { Neck1: [-14, 0, 0], Neck2: [-14, 0, 0], Neck3: [-6, 0, 0], Head: [31, 0, 0] } });
  // Into metres.
  warp(body, (p) => p.map((v) => v * 0.345));
  // A longer trunk between the hips and the shoulders, and all of it narrower.
  warp(body, ([x, y, z], w) => [x * (share(w, /Head|Ear/) > 0.5 ? 1 : 0.84), y, z + 0.16 * clamp(z, -0.22, 0.3)]);
  // A deep chest that rises to the flank, and a level back.
  const deeper = keyed([[-0.3, 0], [-0.12, 0.01], [0.12, 0.055], [0.3, 0.07], [0.46, 0.05], [0.56, 0]]);
  const back = keyed([[-0.5, 0], [-0.3, 0], [0.05, 0.022], [0.3, 0.02], [0.45, 0.015], [0.6, 0]]);
  warp(body, ([x, y, z], w) => {
    const trunk = 1 - share(w, LEG);
    if (y > 0.9) return [x, y, z];
    return [x, y - deeper(z) * trunk * smooth((0.62 - y) / 0.2) + back(z) * smooth((y - 0.62) / 0.1), z];
  });
  // The ruff.
  const [a, b] = [body.bones.Neck1.at, body.bones.Head.at];
  const axis = [b[1] - a[1], b[2] - a[2]];
  const long = Math.hypot(...axis);
  warp(body, ([x, y, z], w) => {
    const along = ((y - a[1]) * axis[0] + (z - a[2]) * axis[1]) / long / long;
    const side = ((y - a[1]) * axis[1] - (z - a[2]) * axis[0]) / long;
    const k = keyed([[-0.5, 0], [0.1, 0.16], [0.5, 0.22], [0.8, 0.12], [1.05, 0]])(along) * (share(w, /Neck|Torso3|Head/) > 0.4 ? 1 : 0);
    return [x * (1 + k * 0.9), y + (axis[1] / long) * side * k, z - (axis[0] / long) * side * k];
  });
  // Large feet.
  for (const s of ["L", "R"])
    for (const [foot, reach] of [[`IKFrontLeg.${s}`, 1.14], [`IKBackLeg.${s}`, 1.12]]) {
      const at = [...body.bones[foot].at];
      warp(body, (p, w) => (share(w, foot.startsWith("IKF") ? new RegExp(`(IKFrontLeg|FF)\\.${s}`) : new RegExp(`(IKBackLeg|FFB)\\.${s}`)) > 0.5 ? [at[0] + (p[0] - at[0]) * reach, p[1], at[2] + (p[2] - at[2]) * reach] : p));
    }
  // The tail hangs to the hocks.
  layTail(
    body,
    [[0.69, -0.32], [0.63, -0.41], [0.53, -0.475], [0.42, -0.53], [0.3, -0.58], [0.18, -0.62]],
    keyed([[0, 1], [0.3, 0.85], [0.65, 0.9], [1, 0.9]]),
    keyed([[0, 1.1], [0.3, 1.35], [0.65, 1.7], [1, 1.2]]),
  );
  const top = Math.max(...body.points.map((q) => q.p[1]));
  const low = Math.min(...body.points.map((q) => q.p[1]));
  warp(body, ([x, y, z]) => [x, y - low, z].map((v) => (v * HEIGHT) / (top - low)));
  // Ears that come to a point.
  for (const s of ["L", "R"]) {
    const ear = new RegExp(`Ear1\\.${s}`);
    const tip = body.points.filter((q) => share(q.weights, ear) > 0.9).sort((p, q) => q.p[1] - p.p[1])[0].p;
    const root = [...body.bones[`Ear1.${s}`].at];
    warp(body, (p, w) => {
      const up = clamp((p[1] - root[1]) / (tip[1] - root[1]));
      const k = share(w, ear) * smooth((up - 0.4) / 0.6) * 0.6;
      return [0, 1, 2].map((i) => p[i] + (i === 1 ? 0 : (root[i] + (tip[i] - root[i]) * up - p[i]) * k));
    });
  }
  // The mane fills the dip between the head and the withers, and the flanks are less drawn in.
  const mane = keyed([[0.28, 0], [0.33, 0.012], [0.385, 0.05], [0.41, 0.064], [0.435, 0.05], [0.48, 0], [0.52, 0]]);
  const flank = keyed([[-0.3, 0], [-0.12, 0.1], [0.03, 0.2], [0.18, 0.1], [0.3, 0]]);
  warp(body, ([x, y, z], w) => [x * (1 + flank(z) * (1 - share(w, LEG))), y + mane(z) * smooth((y - 0.66) / 0.1), z]);
  claws(body);
  return body;
}

/** Two dark claws on each foot, held by the foot. */
function claws(body) {
  for (const s of ["L", "R"])
    for (const foot of ["FF", "FFB"]) {
      const bone = `${foot}.${s}`;
      const sole = body.points.filter((q) => (q.weights[bone] ?? 0) > 0.5);
      const toe = Math.max(...sole.map((q) => q.p[2]));
      const middle = (Math.max(...sole.map((q) => q.p[0])) + Math.min(...sole.map((q) => q.p[0]))) / 2;
      for (const side of [-1, 1]) {
        const x = middle + side * 0.015;
        const first = body.points.length;
        for (const p of [[x - 0.007, 0.012, toe - 0.006], [x + 0.007, 0.012, toe - 0.006], [x, 0.032, toe - 0.012], [x, 0.011, toe + 0.012]]) body.points.push({ p, weights: { [bone]: 1 } });
        for (const v of [[0, 1, 3], [1, 2, 3], [2, 0, 3]]) body.faces.push({ v: v.map((i) => first + i), mat: "Claw", flat: {} });
      }
    }
}

/** The coat: a dark saddle from the nape to the tail, grey-brown sides, and pale cheeks, throat, belly and legs. */
function coat({ at: [, y, z], n, mat, weights }) {
  if (mat === "Eyes_Black") return "eye";
  if (mat === "Nose" || mat === "Claw") return "nose";
  if (mat === "Lid") return "coat";
  if (share(weights, /^Tail/) > 0.5) return y < 0.3 || (n[2] < -0.5 && y > 0.45) || (n[1] > 0.3 && y > 0.5) ? "back" : y < 0.42 || mat === "Main" ? "coat" : "flank";
  if (share(weights, /Ear1/) > 0.45) return n[2] > 0.35 ? "flank" : "back";
  if (share(weights, /Head/) > 0.5) return mat === "Main_Light" || n[1] < -0.2 ? "pale" : z < 0.56 ? "back" : "coat";
  if (share(weights, LEG) > 0.5 && y < 0.4) return n[2] * (z > 0 ? 1 : -1) < -0.2 || y < 0.32 ? "pale" : "flank";
  if (n[1] < -0.45 && y < 0.5 && share(weights, LEG) < 0.3) return "pale";
  const saddle = keyed([[-0.4, 0.68], [-0.2, 0.7], [0, 0.66], [0.2, 0.6], [0.32, 0.6], [0.42, 0.7], [0.5, 0.8]])(z);
  if (y > saddle) return "back";
  if (z > 0.52 && n[2] > 0.3) return "pale";
  return y < 0.5 ? "flank" : "coat";
}

const TAIL = /^Tail/;
/** The pack's breathing, twice, with a glance to one side, an ear turned after a sound, and a slow tail. */
function idle(it) {
  const glance = keyed([[0, 0], [0.36, 0], [0.45, 1], [0.66, 1], [0.76, 0], [1, 0]]);
  const flick = keyed([[0, 0], [0.18, 0], [0.2, 1], [0.225, 0.1], [0.25, 0.9], [0.28, 0], [0.4, 0], [0.43, 0.8], [0.62, 0.8], [0.7, 0], [1, 0]]);
  return packClip(it, "Idle", {
    seconds: 20 / 3,
    times: 2,
    more: (p) => ({
      turn: {
        Neck1: [2 * glance(p), 6 * glance(p), 0],
        Neck2: [0, 8 * glance(p), 0],
        Neck3: [0, 6 * glance(p), 0],
        Head: [1.5 * glance(p), 12 * glance(p), 3 * glance(p)],
        "Ear1.L": [0, 0, -9 * flick(p)],
        "Ear1.R": [-5 * glance(p), 0, 7 * flick((p + 0.47) % 1)],
        ...Object.fromEntries([2, 3, 4, 5, 6, 7, 8].map((i) => [`Tail${i}`, [0, 0.35 * i * (wave(p, 0.2 + i * 0.03) - wave(0, 0.2 + i * 0.03)), 0]])),
      },
    }),
  });
}

/** The pack's eating, brought down to the ground, for it stands higher here. */
function eating(it) {
  const down = keyed([[0, 0], [0.14, 1], [0.36, 1], [0.5, 0.35], [0.62, 1], [0.78, 1], [0.93, 0], [1, 0]]);
  return packClip(it, "Eating", {
    seconds: 4,
    less: (n) => (TAIL.test(n) ? 0.25 : 1),
    more: (p) => {
      const d = down(p);
      return {
        move: { Body: [0, -0.06 * d, 0] },
        turn: { Back: [5 * d, 0, 0], Torso3: [7 * d, 0, 0], Neck1: [16 * d, 0, 0], Neck2: [11 * d, 0, 0], Neck3: [-6 * d, 0, 0], Head: [-32 * d, 0, 0] },
      };
    },
  });
}

export default async function wolf() {
  const it = alive(await wolfBody());
  const [stand, curl] = [idle(it), curled(it)];
  const clips = [stand, eating(it), walk(it, {}), gallop(it, {}), sleep(it, curl), startUp(it, curl, firstOf(it, stand))];
  return canineDocument(it, { paint: coat, colours: COLOURS, clips });
}
