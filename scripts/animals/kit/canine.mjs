// The wolf and the fox of one pack have the same skeleton. This opens either, shapes it, and gives it its clips.

import { Matrix4, Quaternion, Vector3 } from "three";
import { animalDocument } from "./glb.mjs";
import { clip, gait, keyed, lerp, smooth, wave } from "./motion.mjs";
import { cross, minus, openPacked, skinOf, warp } from "./pack.mjs";
import { makeRig, poseOf, worldOf } from "./rig.mjs";

const SIDES = ["L", "R"];
const sum = (list) => list.reduce((a, b) => a + b, 0);
/** Targets the pack's modelling program bent the legs with, which hold no point of the body, and all but one bone of each ear. */
const UNUSED = /^PoleTarget|^Ear[234]/;
/** In the pack the feet stood apart from the legs, and the ears hung from the neck. Here each hangs from what it moves with. */
const HELD_BY = Object.fromEntries(SIDES.flatMap((s) => [[`IKFrontLeg.${s}`, `FrontLowerLeg.${s}`], [`IKBackLeg.${s}`, `BackLowerLeg.${s}`], [`Ear1.${s}`, "Head"]]));

/**
 * An ear moves as one, and a front leg bends at the wrist, which the pack's didn't. The shoulder and the hip stand
 * further from the elbow and the knee than in the pack, so the legs can reach. `[y, z]`, in the pack's size.
 */
const JOINTS = { FrontShoulder: [1.47, 1.08], FrontUpperLeg: [1.47, 1.08], FrontLowerLeg: [1.1, 0.77], IKFrontLeg: [0.45, 0.955], FF: [0.2, 1.0], BackLeg: [1.8, -0.72], BackUpperLeg: [1.28, -0.34] };
function tieAnew({ points, bones }) {
  for (const s of SIDES) {
    const front = [`FrontLowerLeg.${s}`, `IKFrontLeg.${s}`, `FF.${s}`];
    for (const [n, at] of Object.entries(JOINTS)) bones[`${n}.${s}`].at = [bones[`${n}.${s}`].at[0], ...at];
    for (const q of points) {
      const w = q.weights;
      const tip = sum([2, 3, 4].map((i) => w[`Ear${i}.${s}`] ?? 0));
      const ear = tip + (w[`Ear1.${s}`] ?? 0);
      if (ear) {
        for (const i of [1, 2, 3, 4]) delete w[`Ear${i}.${s}`];
        const both = (w.Head ?? 0) + ear;
        const own = Math.min(1, tip * 2.2);
        w[`Ear1.${s}`] = both * own;
        w.Head = both * (1 - own);
      }
      const held = sum(front.map((n) => w[n] ?? 0));
      if (held > 0.6 && q.p[1] < 0.6) {
        const paw = q.p[1] < 0.25;
        const above = paw ? 0 : Math.min(1, Math.max(0, (q.p[1] - 0.32) / 0.36));
        q.weights = { [front[0]]: above, [front[1]]: paw ? 0 : 1 - above, [front[2]]: paw ? 1 : 0 };
      }
    }
  }
  // The top of a haunch stays with the hips and the top of a shoulder with its blade, or a bent leg would lift them.
  for (const [leg, to, from] of [["BackLeg", () => "Back", 1.45], ["BackUpperLeg", () => "Back", 1.4], ["FrontUpperLeg", (s) => `FrontShoulder.${s}`, 1.3]])
    for (const s of SIDES)
      for (const q of points) {
        const w = q.weights[`${leg}.${s}`];
        if (!w) continue;
        // The fold before the thigh most of all.
        const fold = leg !== "FrontUpperLeg" && q.p[2] > -0.45 ? 0.3 * smooth((q.p[2] + 0.45) / 0.25) : 0;
        const gone = w * smooth((q.p[1] - from + fold) / 0.4);
        q.weights[`${leg}.${s}`] = w - gone;
        q.weights[to(s)] = (q.weights[to(s)] ?? 0) + gone;
      }
  for (const q of points) for (const [n, w] of Object.entries(q.weights)) if (!(w > 0.004)) delete q.weights[n];
}

/** The legs, for ./rig.mjs `plant`. `FL` is the front left one. */
export const LEGS = Object.fromEntries(
  SIDES.flatMap((s) => [
    [`F${s}`, { upper: `FrontUpperLeg.${s}`, lower: `FrontLowerLeg.${s}`, ankle: `IKFrontLeg.${s}`, foot: `FF.${s}`, bend: -1 }],
    [`H${s}`, { upper: `BackLeg.${s}`, lower: `BackUpperLeg.${s}`, ankle: `BackLowerLeg.${s}`, foot: `IKBackLeg.${s}`, bend: 1 }],
  ]),
);

/** Opens a pack's wolf or fox, as ./pack.mjs `openPacked` does, with its joints set anew and eyelids added, in the colour "Lid". */
export async function openCanine(bytes) {
  const { points, faces, bones, turnsAt } = await openPacked(bytes, { unused: UNUSED, heldBy: HELD_BY });
  tieAnew({ points, bones });
  // The eyes have a bone of their own, so they can shut.
  const eyes = new Set(faces.filter((f) => /Eyes/.test(f.mat)).flatMap((f) => f.v));
  const seat = [...eyes].map((i) => points[i].p);
  bones.Eyes = { parent: "Head", at: [0, sum(seat.map((p) => p[1])) / seat.length, sum(seat.map((p) => p[2])) / seat.length] };
  const eye = new Map([...eyes].map((i) => [i, points.push({ p: [...points[i].p], weights: { Eyes: 1 } }) - 1]));
  const sight = faces.filter((f) => /Eyes/.test(f.mat));
  // Behind each eye lies its lid, which shows when the eye sinks behind it. The pack's eyes sit in holes.
  const out = [1, -1].map((side) => {
    const n = [0, 0, 0];
    for (const f of sight) {
      const [p, q, r] = f.v.map((i) => points[i].p);
      if (p[0] * side > 0) cross(minus(q, p), minus(r, p)).forEach((v, i) => (n[i] += v));
    }
    return n.map((v) => v / Math.hypot(...n));
  });
  // A lid keeps to the rim of its hole, so it shuts it whole, and lies deeper within.
  const edges = sight.flatMap(({ v }) => v.map((a, i) => [a, v[(i + 1) % 3]].sort((x, y) => x - y).join()));
  const rim = new Set(edges.filter((e) => edges.indexOf(e) === edges.lastIndexOf(e)).flatMap((e) => e.split(",").map(Number)));
  const behind = new Map([...eyes].map((i) => [i, points.push({ p: points[i].p.map((v, k) => v - (rim.has(i) ? 0 : 0.012) * out[points[i].p[0] > 0 ? 0 : 1][k]), weights: { Head: 1 } }) - 1]));
  for (const f of sight) faces.push({ v: f.v.map((i) => behind.get(i)), mat: "Lid", flat: { lid: f.flat } });
  for (const f of sight) f.v = f.v.map((i) => eye.get(i));
  return { points, faces, bones, turnsAt };
}

const TAIL = /^Tail/;
export const TAILS = Array.from({ length: 8 }, (_, i) => `Tail${i + 1}`);

/** How far along a bent line `[y, z]…` the point nearest to `p` is, 0 to 1, and how far to its upper side `p` stands. */
function beside(line, p) {
  let best = null;
  const whole = sum(line.slice(1).map((b, i) => Math.hypot(b[0] - line[i][0], b[1] - line[i][1])));
  let gone = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const d = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(...d);
    let u = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (l * l);
    // Beyond the ends it goes on straight.
    u = Math.min(i === line.length - 1 ? Infinity : 1, Math.max(i === 1 ? -Infinity : 0, u));
    const off = [p[0] - a[0] - d[0] * u, p[1] - a[1] - d[1] * u];
    const far = Math.hypot(...off);
    if (!best || far < best.far) best = { far, along: (gone + l * u) / whole, side: (off[0] * -d[1] + off[1] * d[0]) / l };
    gone += l;
  }
  return best;
}

/** The point `along` a bent line, 0 to 1, and the way the line goes there. */
function onLine(line, along) {
  const lengths = line.slice(1).map((b, i) => Math.hypot(b[0] - line[i][0], b[1] - line[i][1]));
  let left = along * sum(lengths);
  let i = 0;
  while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
  const d = [0, 1].map((k) => (line[i + 1][k] - line[i][k]) / lengths[i]);
  return { at: [line[i][0] + d[0] * left, line[i][1] + d[1] * left], d };
}

/** Lays the tail along a new line `[y, z]…` from its root to its tip, `thick(along)` times as thick and `wide(along)` times as wide. */
export function layTail(canine, line, thick = () => 1, wide = thick) {
  const old = TAILS.map((n) => canine.bones[n].at.slice(1));
  // The last bone ends short of the tip.
  const tip = Math.min(...canine.points.filter((q) => q.weights.Tail8 > 0.5).map((q) => q.p[2]));
  old.push([old[7][0], tip]);
  warp(canine, (p, weights) => {
    const held = sum(Object.entries(weights).filter(([n]) => TAIL.test(n)).map(([, w]) => w)) / sum(Object.values(weights));
    if (!held) return p;
    const { along, side } = beside(old, p.slice(1));
    const { at, d } = onLine(line, along);
    const k = thick(along);
    const to = [p[0] * wide(along), at[0] - d[1] * side * k, at[1] + d[0] * side * k];
    return p.map((v, i) => v + (to[i] - v) * held);
  });
}

// Movement. Every clip below takes `it`, from `alive`: the shaped animal, its skeleton and its feet.

/**
 * Its skeleton, `rig`, and where each foot stands and what of its sole it rolls over, as ./motion.mjs `gait` takes them.
 * `size` is its height beside the wolf's, which is 1 m: the clips below give their distances for an animal of that height.
 */
export function alive(canine, { size = 1 } = {}) {
  const rig = makeRig(canine.bones);
  const feet = Object.fromEntries(
    Object.entries(LEGS).map(([leg, { foot }]) => {
      const at = canine.bones[foot].at;
      const sole = canine.points.filter((q) => (q.weights[foot] ?? 0) + (q.weights[foot.replace("IKBackLeg", "FFB")] ?? 0) > 0.6 && q.p[1] < 0.012 * size).map((q) => q.p[2] - at[2]);
      return [leg, { home: at, toe: [-at[1], Math.max(...sole)], heel: [-at[1], Math.min(...sole)] }];
    }),
  );
  // How high the middle of each part of the tail is when it lies on the ground.
  const tailRests = TAILS.map((n) => 0.95 * Math.max(...canine.points.filter((q) => (q.weights[n] ?? 0) > 0.4).map((q) => q.p[0])));
  return { ...canine, rig, feet, tailRests, size };
}

/** Its document, with its skin painted as `skinOf` takes it. */
export const canineDocument = (it, { paint, colours, clips }) => animalDocument({ mesh: skinOf(it, paint), rig: it.rig, colours, clips });

/** Where every foot stands at rest. */
export const standing = (it) => Object.fromEntries(Object.entries(it.feet).map(([leg, { home }]) => [leg, { at: home }]));

/** What to `move` a bone by so that it turns about `about` instead of its own joint. */
function round(it, bone, [nod, yaw = 0, tilt = 0], about) {
  const arm = new Vector3(...about).sub(it.rig.rest[bone].wt);
  const turned = arm.clone().applyMatrix4(new Matrix4().extractRotation(worldOf(it.rig, poseOf(it.rig, LEGS, { turn: { [bone]: [nod, yaw, tilt] } }))[bone]));
  return arm.sub(turned).toArray();
}

const STILL = new Quaternion();
/**
 * One of the pack's clips on this shape: its turns, with the feet where they stand. `times` runs it more than once
 * in the `seconds` of the whole. `less(bone)` is the share of a bone's turn to keep, and `more(p)` what to add.
 */
export function packClip(it, name, { as = name, seconds, times = 1, less = () => 1, more = () => ({}) }) {
  const once = seconds / times;
  return clip(it.rig, LEGS, {
    name: as,
    seconds,
    from: (t) => poseOf(it.rig, LEGS, { turn: Object.fromEntries(Object.entries(it.turnsAt(name, t % once)).map(([n, q]) => [n, STILL.clone().slerp(q, less(n))])) }),
    pose: (p) => ({ ...more(p), feet: standing(it) }),
  });
}

/** The size that draws the eyes in behind their lids, to be shut. */
const SHUT = 0.7;

/** The pose a clip starts in, to end another in it. */
export function firstOf(it, made) {
  const pose = poseOf(it.rig, LEGS, {});
  for (const { bone, path, values } of made.tracks) {
    if (path === "rotation") pose[bone].q.fromArray(values);
    else pose[bone][path === "translation" ? "t" : "s"].fromArray(values);
  }
  return pose;
}

/** Turns `side(1)` and `side(-1)` for a left and a right bone. */
const pair = (name, side) => ({ [`${name}.L`]: side(1), [`${name}.R`]: side(-1) });
const share = (duty) => (k, ground) => (ground ? k * duty : duty + k * (1 - duty));

/**
 * A walk: each foot in turn, a hind one landing where the front one of its side stood.
 * - `period`: seconds a cycle. The speed follows, since the hind foot lands in the front one's print.
 * - `low`: how far the neck sinks, in degrees. `nod`: how far the head's own tip follows it.
 * - `tail`: how far the tail is lifted from how it hangs, and `swing` how far it swings, in degrees.
 * - `line`: how far apart its feet go, as a share of how they stand. `round`: how far a foot swings out past the other.
 * - `tuck`: how far the hock folds as the hind foot comes forward, in degrees, for short legs, whose knee would rise into the flank.
 */
export function walk(it, { period = 1, duty = 0.62, lift = 0.05, sink = 0.03, low = 54, nod = 20, tail = 4, swing = 5, line = 0.8, round = 0, tuck = 0 }) {
  const m = it.size;
  const ahead = { F: 0.01 * m, H: 0.03 * m };
  // The front foot lands a quarter of a cycle after the hind one of its side, which lands on its print three quarters later.
  const sole = ({ home, toe, heel }) => home[2] + (toe[1] + heel[1]) / 2;
  const speed = (sole(it.feet.FL) + ahead.F - sole(it.feet.HL) - ahead.H) / 0.75 / period;
  const wrist = keyed([[0, -24], [duty * 0.5, 0], [duty * 0.85, 26], [duty + 0.06, 52], [duty + 0.17, 54], [duty + 0.29, 0], [0.97, -26]], 1);
  const hock = keyed([[0, -14], [duty * 0.4, -2], [duty * 0.8, 24], [duty + 0.02, 38], [duty + 0.15, 26], [duty + 0.28, -4], [0.96, -15]], 1);
  const front = (down) => ({ down, duty, lift: lift * m, ahead: ahead.F, roll: [-10, 42], fold: 45, ankle: (k, g) => wrist(share(duty)(k, g)) });
  const hind = (down) => ({ down, duty, lift: lift * m * 0.8, ahead: ahead.H, roll: [-6, 38], fold: 14, ankle: (k, g) => hock(share(duty)(k, g)) - (g ? 0 : tuck * Math.sin(Math.PI * k)) });
  const steps = { HL: hind(0), FL: front(0.25), HR: hind(0.5), FR: front(0.75) };
  for (const leg of Object.keys(steps)) steps[leg] = { ...it.feet[leg], ...steps[leg], home: [it.feet[leg].home[0] * line, it.feet[leg].home[1], it.feet[leg].home[2]] };
  const steady = gait({ period, speed, steps });
  const feet = (p) => {
    const all = steady(p);
    if (round) for (const [leg, f] of Object.entries(all)) if (!f.down) f.at[0] += Math.sign(steps[leg].home[0]) * round * m * Math.sin((Math.PI * ((((p - steps[leg].down) % 1) + 1) % 1 - duty)) / (1 - duty)) ** 2;
    return all;
  };
  return clip(it.rig, LEGS, {
    name: "Walk",
    seconds: period,
    gait: { speed },
    pose: (p) => {
      const sway = (peak, by) => wave(p, peak) * by;
      return {
        move: {
          Body: [sway(0.3, 0.008 * m), (-sink + 0.007 * wave(p, 0.12, 2)) * m, 0],
          // The shoulder blades slide with the legs under them, and rise as they bear.
          "FrontShoulder.L": [0, sway(0.52, 0.012 * m), sway(0.22, 0.05 * m)],
          "FrontShoulder.R": [0, sway(0.02, 0.012 * m), sway(0.72, 0.05 * m)],
        },
        turn: {
          Back: [1.2 * wave(p, 0.05, 2), sway(0, -5), sway(0.3, 3)],
          Torso: [0, sway(0.02, 5), sway(0.3, -2)],
          Torso2: [-1 * wave(p, 0.1, 2), sway(0.05, 4), sway(0.3, -2)],
          Torso3: [low * 0.12, sway(0.1, -3), 0],
          Neck1: [low * 0.4 + 1.6 * wave(p, 0.2, 2), sway(0.12, -2), 0],
          Neck2: [low * 0.36, 0, 0],
          Neck3: [low * 0.12, 0, 0],
          Head: [nod - low + 2.2 * wave(p, 0.42, 2), sway(0.15, 1.5), 0],
          ...pair("Ear1", (s) => [-6 + 3 * wave(p, 0.55, 2), 0, 3 * s]),
          ...Object.fromEntries(TAILS.map((n, i) => [n, [(i < 2 ? tail / 2 : 0) + 0.8 * wave(p, 0.2 + i * 0.06, 2), sway(0.05 + i * 0.05, (swing * (i + 2)) / 9), 0]])),
        },
        feet: feet(p),
      };
    },
  });
}

/**
 * A gallop: the hind feet one after the other, a long reach, the front feet, then all four gathered under it in the air.
 * - `period`: seconds a cycle; `speed`: metres a second.
 * - `bend`: how far the back bends and stretches, in degrees; `rock`: how far the whole body tips;
 *   `bob`: how much of the wolf's rise and fall it has.
 * - `low`: how far the neck sinks; `tail`: how far the tail is lifted from how it hangs, both in degrees.
 * - `line`: how far apart its feet go, as a share of how they stand; `tuck`: as for the walk.
 */
export function gallop(it, { period = 0.5, speed = 4.4, duty = 0.22, lift = 0.13, sink = 0.06, bend = 13, rock = 8, bob = 1, low = 38, tail = 34, line = 0.8, tuck = 0 }) {
  const m = it.size;
  const wrist = keyed([[0, -30], [duty * 0.5, 0], [duty * 0.9, 34], [duty + 0.1, 80], [duty + 0.33, 95], [duty + 0.52, 40], [0.94, -28]], 1);
  const hock = keyed([[0, -26], [duty * 0.5, 0], [duty * 0.9, 40], [duty + 0.1, 50], [duty + 0.3, 16], [duty + 0.5, -14], [0.95, -26]], 1);
  const front = (down) => ({ down, duty, lift: lift * m, ahead: -0.015 * m, roll: [-10, 50], fold: 60, ankle: (k, g) => wrist(share(duty)(k, g)) });
  const hind = (down) => ({ down, duty, lift: lift * m * 0.5, ahead: 0.02 * m, roll: [-6, 50], fold: 20, ankle: (k, g) => hock(share(duty)(k, g)) - (g ? 0 : tuck * Math.sin(Math.PI * k)) });
  const steps = { HL: hind(0), HR: hind(0.09), FL: front(0.43), FR: front(0.54) };
  for (const leg of Object.keys(steps)) steps[leg] = { ...it.feet[leg], ...steps[leg], home: [it.feet[leg].home[0] * line, it.feet[leg].home[1], it.feet[leg].home[2]] };
  const steady = gait({ period, speed, steps });
  // Off the ground the hind feet trail behind before they come under it.
  const trail = keyed([[0, 0], [duty, 0], [duty + 0.2, 1], [duty + 0.45, 0.25], [0.9, 0], [1, 0]], 1);
  const feet = (p) => {
    const all = steady(p);
    for (const leg of ["HL", "HR"]) {
      const t = trail(p - steps[leg].down);
      const [x, y, z] = all[leg].at;
      all[leg] = { ...all[leg], at: [x, y + 0.07 * m * t, z - 0.17 * m * t], ankle: all[leg].ankle + 25 * t, pitch: all[leg].pitch + 30 * t };
    }
    return all;
  };
  return clip(it.rig, LEGS, {
    name: "Gallop",
    seconds: period,
    fps: 60,
    gait: { speed },
    pose: (p) => {
      // Stretched as the hind feet leave, and gathered as they come under it again.
      const arch = bend * wave(p, 0.9);
      const tip = [rock * wave(p, 0.7), 0, 0];
      const by = round(it, "Body", tip, [0, 0.55 * m, 0.05 * m]);
      const drop = (-sink + 0.022 * bob * wave(p, 0.92) + 0.014 * bob * wave(p, 0.42, 2)) * m;
      return {
        move: {
          Body: [by[0], by[1] + drop, by[2]],
          ...pair("FrontShoulder", (s) => [0, 0, 0.05 * m * wave(p, s > 0 ? 0.4 : 0.5)]),
        },
        turn: {
          Body: tip,
          Back: [-arch * 0.9, 1.5 * wave(p, 0.1), 0],
          Torso: [arch * 0.9, 0, 0],
          Torso2: [arch * 0.7, 0, 0],
          Torso3: [-arch * 0.35 + low * 0.1, 0, 0],
          Neck1: [low * 0.45 - tip[0] * 0.5 - arch * 0.2, 0, 0],
          Neck2: [low * 0.35 - tip[0] * 0.2, 0, 0],
          Neck3: [low * 0.1, 0, 0],
          Head: [-low * 0.72 - 3 * wave(p, 0.6), 0, 0],
          ...pair("Ear1", (s) => [-28 - 5 * wave(p, 0.1), 0, 8 * s]),
          ...Object.fromEntries(TAILS.map((n, i) => [n, [(i < 4 ? tail * [0.2, 0.4, 0.3, 0.1][i] : -tail * 0.03) + (i ? 1 : 0) * (3.2 * wave(p, 0.72 + i * 0.045)), 1.5 * wave(p, 0.2 + i * 0.05), 0]])),
        },
        feet: feet(p),
      };
    },
  });
}

/** Where the points of its skin are in a pose. */
function skinIn(it, pose) {
  const world = worldOf(it.rig, pose);
  return it.points.map((q) => {
    const to = new Vector3();
    const whole = sum(Object.values(q.weights));
    for (const [n, w] of Object.entries(q.weights)) to.addScaledVector(new Vector3(...q.p).sub(it.rig.rest[n].wt).applyMatrix4(world[n]), w / whole);
    return to;
  });
}

/** Lowers or raises a pose until its lowest point is `by` above the ground, not counting what `but` holds. */
function settleDown(it, pose, by = 0, but = /^$/) {
  const counted = skinIn(it, pose).filter((_, i) => !Object.entries(it.points[i].weights).some(([n, w]) => w > 0.3 && but.test(n)));
  pose.Body.t.y += by - Math.min(...counted.map((p) => p.y));
  return pose;
}

/**
 * Curled asleep, its nose to its tail. It lies on its right side, rolled over by `lean` degrees, and its back, neck
 * and tail bend round to its left in the plane of the ground.
 * - `sink`: how far its weight presses its fur and flesh into the ground.
 * - `back`, `neck`: how far each bone of them bends; `tail`: which way each bone of it points, degrees from straight ahead to the left.
 *   An eighth angle turns the tip.
 * - `sag`: how much wider the waist gets as its weight spreads it.
 * - `upright`: how far the neck's last bones and the head turn from its side towards upright, the last how far the chin
 *   is drawn in; `ear`: how far the ears lie back; `chin`: how high its jaw lies.
 */
export function curled(it, { lean = 84, sink = 0.025, back = [0, 32, 44, 44], neck = [38, 32, 20, 12], tail = [140, 112, 98, 92, 88, 80, 62], upright = [14, 16, 24, 14], ear = 22, chin = 0.05, sag = 0 } = {}) {
  const press = sink * it.size;
  const about = (axis, by) => new Quaternion().setFromAxisAngle(new Vector3(...axis), (by * Math.PI) / 180);
  // The upright as the leaning body has it: turned about this, a bone bends along the ground.
  const bend = (by) => about([Math.sin((lean * Math.PI) / 180), Math.cos((lean * Math.PI) / 180), 0], by);
  const tilt = (by) => about([0, 0, 1], by);
  const nod = (by) => about([1, 0, 0], by);
  const turn = { Body: tilt(lean) };
  ["Back", "Torso", "Torso2", "Torso3"].forEach((n, i) => (turn[n] = bend(back[i])));
  ["Neck1", "Neck2", "Neck3", "Head"].forEach((n, i) => (turn[n] = bend(neck[i])));
  // The head comes half upright, to lie on its jaw.
  turn.Neck2.multiply(tilt(-upright[0]));
  turn.Neck3.multiply(tilt(-upright[1]));
  turn.Head.multiply(tilt(-upright[2])).multiply(nod(upright[3]));
  const arm = tilt(84 - lean).multiply(nod(25));
  for (const s of SIDES) {
    // The legs lie folded inside the curl, level with the ground.
    turn[`FrontUpperLeg.${s}`] = bend(30).multiply(arm);
    turn[`FrontLowerLeg.${s}`] = arm.clone().invert().multiply(bend(75)).multiply(arm).multiply(nod(-120));
    turn[`IKFrontLeg.${s}`] = nod(95);
    turn[`FF.${s}`] = nod(35);
    turn[`BackLeg.${s}`] = tilt(84 - lean).multiply(nod(-55));
    turn[`BackUpperLeg.${s}`] = nod(48);
    turn[`BackLowerLeg.${s}`] = nod(-78);
    turn[`IKBackLeg.${s}`] = nod(70);
    turn[`Ear1.${s}`] = nod(-ear);
  }
  const pose = settleDown(it, poseOf(it.rig, LEGS, { size: { Eyes: SHUT, ...(sag ? { Torso: [1 + sag, 1, 1], Torso2: [1 / (1 + sag), 1, 1] } : {}) }, turn }), -press, /^(?!Back$|BackShoulder|Torso$)/);
  // From the loins forward and from the hips back, each part lies down with its own weight.
  layAt(it, pose, "Torso", /^Torso2?$/, -press * 0.8);
  layAt(it, pose, "Torso2", /^(Torso3|FrontShoulder)/, -press);
  layAt(it, pose, "Neck1", /^Neck/, -press * 0.8);
  for (const [s, height] of [["R", -press * 0.7], ["L", 0.06 * it.size]]) {
    layAt(it, pose, `BackLeg.${s}`, new RegExp(`^(Back(Upper|Lower)|IKBack|FFB).*${s}$`), height);
    layAt(it, pose, `FrontUpperLeg.${s}`, new RegExp(`^(FrontLower|IKFront|FF\\.).*${s}$`), height);
  }
  layOnGround(it, pose, tail);
  layAt(it, pose, "Neck3", /^Head/, chin * it.size);
  return pose;
}

/** Lays the tail round on the ground: `headings` say which way each bone goes, degrees from straight ahead to the left. */
function layOnGround(it, pose, headings) {
  const tip = it.points.filter((q) => q.weights.Tail8 > 0.5).reduce((a, b) => (b.p[2] < a.p[2] ? b : a)).p;
  headings.forEach((heading, i) => {
    const world = worldOf(it.rig, pose);
    const [n, next] = [TAILS[i], TAILS[i + 1]];
    const at = new Vector3().setFromMatrixPosition(world[n]);
    // The last bone reaches to the tip of the skin.
    const end = next ? new Vector3().setFromMatrixPosition(world[next]) : new Vector3(...tip).sub(it.rig.rest[n].wt).applyMatrix4(world[n]);
    const now = end.sub(at);
    const long = now.length();
    // Down to the height of its own thickness, as steeply as it can bend.
    const fall = Math.max(-0.3, Math.min(0.8, (at.y - (it.tailRests[i + 1] ?? 0.01 * it.size)) / long));
    const flat = Math.sqrt(1 - fall * fall);
    const a = (heading * Math.PI) / 180;
    const want = new Vector3(Math.sin(a) * flat, -fall, Math.cos(a) * flat);
    const over = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(world[it.rig.rest[n].parent]));
    const turn = new Quaternion().setFromUnitVectors(now.normalize(), want);
    pose[n].q.copy(over.clone().invert().multiply(turn).multiply(over).multiply(pose[n].q));
  });
}

/** Turns bone `n` up or down until the lowest of what hangs from it, the points that `part` matches, is at `height`. */
function layAt(it, pose, n, part, height) {
  const own = it.points.map((q, i) => i).filter((i) => sum(Object.entries(it.points[i].weights).filter(([b]) => part.test(b)).map(([, w]) => w)) > 0.6);
  for (let i = 0; i < 8; i++) {
    const skin = skinIn(it, pose);
    const low = own.map((k) => skin[k]).reduce((a, b) => (b.y < a.y ? b : a));
    if (Math.abs(low.y - height) < 0.001) break;
    const world = worldOf(it.rig, pose);
    const out = low.clone().sub(new Vector3().setFromMatrixPosition(world[n]));
    const turn = new Quaternion().setFromUnitVectors(out.clone().normalize(), out.clone().setY(out.y + height - low.y).normalize());
    const over = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(world[it.rig.rest[n].parent]));
    pose[n].q.copy(over.clone().invert().multiply(turn).multiply(over).multiply(pose[n].q));
  }
}

/** Turns bone `n` up where what hangs from it would go into the ground, or deeper into it than `depth`. */
function liftOff(it, pose, n, part, depth = 0) {
  const lowest = Math.min(...skinIn(it, pose).filter((_, i) => sum(Object.entries(it.points[i].weights).filter(([b]) => part.test(b)).map(([, w]) => w)) > 0.6).map((p) => p.y));
  if (lowest < -depth - 0.002) layAt(it, pose, n, part, -depth);
}

/** Asleep in the pose `curl`, one slow breath a round, and an ear that twitches. */
export function sleep(it, curl, { seconds = 5, breath = 0.045 } = {}) {
  const chest = keyed([[0, 0], [0.08, 0], [0.4, 1], [0.48, 1], [0.86, 0], [1, 0]]);
  const twitch = keyed([[0, 0], [0.6, 0], [0.612, 1], [0.63, 0.1], [0.645, 0.8], [0.67, 0], [1, 0]]);
  return clip(it.rig, LEGS, {
    name: "Sleep",
    seconds,
    fps: 24,
    from: () => curl,
    pose: (p) => {
      const full = 1 + breath * chest(p);
      const late = chest((p + 0.97) % 1);
      return {
        move: { Body: [0, 0.004 * it.size * chest(p), 0] },
        // The ribs fill, and what hangs from them keeps its size.
        size: { Torso: full, Torso2: 1 / full },
        turn: { Torso3: [-1.2 * chest(p), 0, 0], Neck2: [1.4 * late, 0, 0], Head: [-0.8 * late, 0, 0], "Ear1.L": [0, 0, -14 * twitch(p)] },
      };
    },
  });
}

/**
 * Starts up from its sleep: the head first, then the front legs under it, then the hind ones.
 * It starts in the pose `curl` and ends in `end`, the first of the clip that follows.
 */
export function startUp(it, curl, end, { seconds = 1.4, crouch = 0.19, rear = 16 } = {}) {
  const { rig, size: m } = it;
  // Halfway: its chest is up on straight front legs and its haunches are still down.
  const half = poseOf(rig, LEGS, { move: { Body: [0, -crouch * m, 0.02 * m] }, turn: { Body: [-rear, 0, 0] } });
  // When each part leaves the curl and when it is where it stands. The spine and the tail unbend along the ground, before the body rolls up.
  const when = (n) => {
    if (/^E/.test(n)) return [0, 0.1];
    if (n === "Head") return [0.02, 0.26];
    if (/^Neck/.test(n)) return [0.02, 0.28];
    if (/^Tail/.test(n)) return [0.08 + 0.015 * Number(n.slice(4)), 0.42 + 0.02 * Number(n.slice(4))];
    if (n === "Torso3") return [0.05, 0.32];
    if (n === "Torso2") return [0.07, 0.36];
    return [0.1, 0.42];
  };
  // When each leg unfolds, and when its foot stands where it stays.
  const steps = { FL: [0.1, 0.42], FR: [0.05, 0.38], HL: [0.14, 0.4], HR: [0.18, 0.44] };
  const part = (p, [a, b]) => smooth((p - a) / (b - a));
  /** The body at a share of the way, its legs aside. */
  const bodyAt = (p) => {
    const base = Object.fromEntries(rig.names.map((n) => {
      const k = part(p, when(n));
      return [n, { t: curl[n].t.clone().lerp(end[n].t, k), q: curl[n].q.clone().slerp(end[n].q, k), s: curl[n].s.clone().lerp(end[n].s, k) }];
    }));
    const [up, on] = [part(p, [0.14, 0.5]), part(p, [0.5, 0.88])];
    base.Body.t.copy(curl.Body.t).lerp(half.Body.t, up).lerp(end.Body.t, on);
    base.Body.q.copy(curl.Body.q).slerp(half.Body.q, up).slerp(end.Body.q, on);
    // The head comes up fast, over a body that still lies, and it springs a little past its stand.
    const look = keyed([[0, 0], [0.16, 1], [0.34, 0.75], [0.6, 0.2], [0.85, 0], [1, 0]])(p);
    // On its side it lifts them sideways, and the chest after them.
    const side = 1 - part(p, [0.16, 0.46]);
    const [lift, chest] = [side * part(p, [0.02, 0.18]), side * part(p, [0.08, 0.26])];
    const spring = keyed([[0, 0], [0.7, 0], [0.88, 1], [1, 0]])(p);
    return poseOf(rig, LEGS, {
      move: { Body: [0, 0.012 * m * spring, 0] },
      turn: {
        Torso2: [0, 16 * chest, 0],
        Torso3: [-8 * look, 16 * chest, 0],
        Neck1: [-20 * look, 26 * lift, -12 * look],
        Neck2: [-12 * look, 18 * lift, -8 * look],
        Neck3: [-3 * spring, 0, 0],
        Head: [18 * look - 3 * spring, -28 * lift - 28 * chest, -40 * lift],
      },
    }, base);
  };
  /** The same body with its feet where they stand. */
  const stoodAt = (p) => poseOf(rig, LEGS, {
    feet: Object.fromEntries(Object.keys(LEGS).map((leg) => [leg, { at: it.feet[leg].home, ankle: leg[0] === "H" ? -30 * (1 - part(p, [0.55, 0.9])) : 0 }])),
  }, bodyAt(p));
  const landed = Object.fromEntries(Object.entries(steps).map(([leg, [, b]]) => [leg, stoodAt(b)]));
  return clip(rig, LEGS, {
    name: "StartUp",
    seconds,
    loop: false,
    fps: 60,
    pose: () => ({}),
    from: (t) => {
      const p = t / seconds;
      const pose = stoodAt(p);
      // What was pressed into the ground comes out of it as the weight goes.
      const depth = 0.025 * m * (1 - part(p, [0, 0.25]));
      for (const [leg, l] of Object.entries(LEGS))
        if (p < steps[leg][1]) {
          for (const n of [l.upper, l.lower, l.ankle, l.foot]) pose[n].q.copy(curl[n].q).slerp(landed[leg][n].q, part(p, steps[leg]));
          if (p > 0) liftOff(it, pose, l.upper, leg[0] === "F" ? new RegExp(`^(FrontLower|IKFront|FF\\.).*${leg[1]}$`) : new RegExp(`^(BackLower|IKBack|FFB).*${leg[1]}$`), depth);
        }
      if (p > 0) liftOff(it, pose, "Tail2", TAIL, depth);
      return pose;
    },
  });
}
