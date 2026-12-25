// A red fox: Quaternius's, set lower and longer, with upright ears, a pale throat and a thick brush.

import { published } from "./kit/glb.mjs";
import { alive, canineDocument, curled, firstOf, gallop, layTail, openCanine, packClip, sleep, startUp, walk } from "./kit/canine.mjs";
import { clamp, keyed, smooth, wave } from "./kit/motion.mjs";
import { settle, warp } from "./kit/pack.mjs";

const HEIGHT = 0.55;
const COLOURS = { coat: "#a5673c", white: "#d8d2c2", black: "#262322", eye: "#1d1712" };
const LEG = /Leg|^FF/;
const share = (weights, which) => Object.entries(weights).reduce((s, [n, w]) => s + (which.test(n) ? w : 0), 0);

export async function foxBody() {
  const body = await openCanine(published("animal_fox"));
  // The holes of the eyes keep to the head, so no slit opens round an eye.
  const seat = body.points.filter((q) => q.weights.Eyes).map((q) => q.p);
  for (const q of body.points) if (!q.weights.Eyes && seat.some((p) => Math.hypot(...p.map((v, i) => v - q.p[i])) < 1e-3)) q.weights = { Head: 1 };
  // The head a little higher, and the ears up rather than out.
  settle(body, { turn: { Neck1: [-9, 0, 0], Neck2: [-7, 0, 0], Head: [12, 0, 0], "Ear1.L": [0, 0, 6], "Ear1.R": [0, 0, -6] } });
  // The eyes stand a hair before their lids.
  for (const q of body.points) if (q.weights.Eyes) q.p[0] += Math.sign(q.p[0]) * 0.006;
  // About a metre high while it is shaped.
  warp(body, (p) => p.map((v) => v * 0.37));
  // Shorter legs under a longer trunk.
  const shorter = keyed([[0.08, 0], [0.5, 0.075], [0.55, 0.075]]);
  warp(body, ([x, y, z]) => [x, y - shorter(y), z + 0.2 * clamp(z, -0.24, 0.32)]);
  // Large ears.
  for (const s of ["L", "R"]) {
    const root = [...body.bones[`Ear1.${s}`].at];
    warp(body, (p, w) => p.map((v, i) => v + (v - root[i]) * share(w, new RegExp(`Ear1\\.${s}`)) * [0.2, 0.2, 0.35][i]));
  }
  // Fur on the chest and round the neck, and a belly that rises to the flank.
  const deeper = keyed([[-0.3, 0], [-0.1, 0.004], [0.15, 0.03], [0.32, 0.045], [0.46, 0.035], [0.6, 0.02], [0.72, 0]]);
  warp(body, ([x, y, z], w) => {
    const trunk = (1 - share(w, LEG)) * (share(w, /Head|Ear|^Tail/) > 0.5 ? 0 : 1);
    return [x * (1 + 0.12 * trunk * smooth((z - 0.3) / 0.15)), y - deeper(z) * trunk * smooth((0.68 - y) / 0.2), z];
  });
  // The brush: thin at its root, then as thick as the thigh, and held low and nearly level.
  const [a, b] = [body.bones.Tail1.at, body.bones.Tail2.at].map((p) => p.slice(1));
  b[0] -= 0.016;
  const from = ([y, z]) => [b[0] - y, b[1] - z];
  layTail(
    body,
    [a, b, ...[[0.055, 0.12], [0.13, 0.27], [0.205, 0.44], [0.255, 0.62], [0.265, 0.84]].map(from)],
    keyed([[0, 1], [0.12, 1.05], [0.3, 1.5], [0.55, 1.65], [0.78, 1.6], [1, 1.1]]),
    keyed([[0, 1], [0.12, 1.15], [0.3, 1.5], [0.55, 1.6], [0.78, 1.6], [1, 1.1]]),
  );
  const top = Math.max(...body.points.map((q) => q.p[1]));
  const low = Math.min(...body.points.map((q) => q.p[1]));
  warp(body, ([x, y, z]) => [x, y - low, z].map((v) => (v * HEIGHT) / (top - low)));
  // What lies under the root of the brush is rump, and stays when the brush lifts.
  for (const q of body.points) {
    const w = q.weights;
    const under = smooth((0.325 - q.p[1]) / 0.03) * smooth((-0.2 - q.p[2]) / 0.02);
    if (!(w.Tail1 > 0) || share(w, /^Tail[2-8]/) > 0.3 || !under) continue;
    w.Back = (w.Back ?? 0) + w.Tail1 * under * 0.8;
    w.Tail1 *= 1 - under * 0.8;
    q.p[2] += 0.02 * under * clamp((-0.2 - q.p[2]) / 0.05);
  }
  // What lies above the knee goes with the thigh.
  for (const { p, weights: w } of body.points)
    for (const s of ["L", "R"]) {
      const up = (w[`BackUpperLeg.${s}`] ?? 0) * 0.8 * smooth((p[1] - 0.19) / 0.05);
      if (!up) continue;
      w[`BackUpperLeg.${s}`] -= up;
      w[`BackLeg.${s}`] = (w[`BackLeg.${s}`] ?? 0) + up;
    }
  soften(body, ([, y, z]) => smooth((y - 0.17) / 0.05) * smooth(-z / 0.05), 6);
  // Ears that come to a point.
  for (const s of ["L", "R"]) {
    const ear = new RegExp(`Ear1\\.${s}`);
    const tip = body.points.filter((q) => share(q.weights, ear) > 0.9).sort((p, q) => q.p[1] - p.p[1])[0].p;
    const root = [...body.bones[`Ear1.${s}`].at];
    warp(body, (p, w) => {
      const up = clamp((p[1] - root[1]) / (tip[1] - root[1]));
      const k = share(w, ear) * smooth((up - 0.5) / 0.5) * 0.6;
      return [0, 1, 2].map((i) => p[i] + (i === 1 ? 0 : (root[i] + (tip[i] - root[i]) * up - p[i]) * k));
    });
  }
  return body;
}

/** Shares each point's bones with its neighbours', as far as `where(p)` says, so a thigh that swings far folds the flank softly. */
function soften({ points, faces }, where, times) {
  const beside = points.map(() => new Set());
  for (const { v } of faces) for (const i of v) for (const j of v) if (i !== j) beside[i].add(j);
  for (let t = 0; t < times; t++) {
    const next = points.map(({ p, weights }, i) => {
      const k = beside[i].size ? 0.6 * where(p) : 0;
      if (!k) return weights;
      const own = Object.fromEntries(Object.entries(weights).map(([n, w]) => [n, w * (1 - k)]));
      for (const j of beside[i]) for (const [n, w] of Object.entries(points[j].weights)) own[n] = (own[n] ?? 0) + (w * k) / beside[i].size;
      return own;
    });
    // A point has four bones at most.
    points.forEach((q, i) => (q.weights = Object.fromEntries(Object.entries(next[i]).sort((a, b) => b[1] - a[1]).slice(0, 4))));
  }
}

/** The pack's own markings, with black backs to the ears and nothing pale at the root of the brush. */
function coat({ at: [, , z], n, mat, weights }) {
  if (share(weights, /Ear1/) > 0.45 && n[2] < 0.1) return "black";
  if (mat === "Main_Light" && z < -0.2 && z > -0.45) return "coat";
  return { Main: "coat", Main_Light: "white", Grey: "black", Black: "black", Eyes: "eye", Lid: "coat" }[mat];
}

/**
 * The pack's breathing, twice. It looks quickly to one side, tilts its head at a sound, its ears turn on their own,
 * and the end of the brush swings.
 */
function idle(it) {
  const glance = keyed([[0, 0], [0.2, 0], [0.245, 1], [0.44, 1], [0.49, -0.35], [0.62, -0.35], [0.68, 0], [1, 0]]);
  const listen = keyed([[0, 0], [0.7, 0], [0.735, 1], [0.86, 1], [0.92, 0], [1, 0]]);
  const flick = keyed([[0, 0], [0.12, 0], [0.13, 1], [0.15, 0.1], [0.165, 0.9], [0.19, 0], [0.27, 0], [0.29, 0.8], [0.42, 0.8], [0.46, 0], [1, 0]]);
  return packClip(it, "Idle", {
    seconds: 20 / 3,
    times: 2,
    more: (p) => {
      const [side, ear] = [glance(p), listen(p)];
      const late = (i) => wave(p, 0.2 + i * 0.05, 2) - wave(0, 0.2 + i * 0.05, 2);
      return {
        turn: {
          Neck1: [-3 * ear, 8 * side, 0],
          Neck2: [-2 * ear, 11 * side, 0],
          Neck3: [0, 8 * side, 3 * ear],
          Head: [4 * ear, 16 * side - 5 * ear, 4 * side + 11 * ear],
          "Ear1.L": [6 * ear, 0, -11 * flick(p)],
          "Ear1.R": [-7 * side, 0, 9 * flick((p + 0.45) % 1)],
          ...Object.fromEntries([3, 4, 5, 6, 7, 8].map((i) => [`Tail${i}`, [0, 0.55 * (i - 2) * late(i), 0]])),
        },
      };
    },
  });
}

export default async function fox() {
  const it = alive(await foxBody(), { size: HEIGHT });
  const stand = idle(it);
  const curl = curled(it, { sink: 0.024, sag: 0.24, back: [0, 42, 56, 52], neck: [44, 32, 16, 2], tail: [164, 142, 118, 98, 80, 62, 40, 12], upright: [16, 22, 40, 24], ear: 34, chin: 0.055 });
  const clips = [
    stand,
    walk(it, { period: 0.66, duty: 0.6, sink: 0.046, line: 0.3, round: 0.03, low: 24, nod: 10, tail: 18, swing: 6, tuck: 40 }),
    // Its back stays quiet, for it may carry a rider.
    gallop(it, { period: 0.4, speed: 3.5, duty: 0.17, sink: 0.08, bend: 10.5, rock: 5.5, bob: 0.7, line: 0.6, low: 26, tail: 20, tuck: 28 }),
    sleep(it, curl, { breath: 0.09 }),
    startUp(it, curl, firstOf(it, stand), { seconds: 1.2 }),
  ];
  return canineDocument(it, { paint: coat, colours: COLOURS, clips });
}
