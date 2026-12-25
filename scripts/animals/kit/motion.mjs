// Movement: a clip is a function from a moment to what the animal does then (./rig.mjs `poseOf`),
// sampled into keys. A gait works out where each foot is from how fast the animal goes, so a foot on
// the ground moves back exactly as fast as the ground does and doesn't slide.

import { poseOf } from "./rig.mjs";

const TAU = Math.PI * 2;
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
/** 0 to 1, easing in and out. */
export const smooth = (t) => { const u = clamp(t); return u * u * (3 - 2 * u); };
/** How far `t` has come from `a` to `b`, eased. */
export const between = (t, a, b) => smooth((t - a) / (b - a));
/** A wave over a cycle: `wave(p, 0.25)` is highest at p = 0.25. `times` waves in a cycle. */
export const wave = (p, peak = 0, times = 1) => Math.cos((p - peak) * times * TAU);

/**
 * Values through keys `[[time, value], …]`, eased from each to the next, and held before the first and
 * after the last. A value is a number, or a list of numbers. With `period` it wraps round smoothly.
 */
export function keyed(keys, period = null) {
  const at = (i) => {
    if (!period) return keys[clamp(i, 0, keys.length - 1)];
    const n = keys.length;
    const turn = Math.floor(i / n);
    const [t, v] = keys[((i % n) + n) % n];
    return [t + turn * period, v];
  };
  return (time) => {
    let t = time;
    if (period) t = ((time % period) + period) % period;
    if (!period && t <= keys[0][0]) return keys[0][1];
    if (!period && t >= keys[keys.length - 1][0]) return keys[keys.length - 1][1];
    let i = keys.findIndex(([k]) => k > t) - 1;
    if (i === -2) i = keys.length - 1;
    const [[t0, v0], [t1, v1], [ta, va], [tb, vb]] = [at(i), at(i + 1), at(i - 1), at(i + 2)];
    const u = (t - t0) / (t1 - t0);
    // Slopes that never overshoot a key, so an ear or a foot held still stays still.
    const slope = (p0, p1, p2, x0, x1, x2) => {
      const [m, n] = [(p1 - p0) / (x1 - x0 || 1), (p2 - p1) / (x2 - x1 || 1)];
      return m * n <= 0 ? 0 : (2 * m * n) / (m + n);
    };
    const one = (a, b, c, d) => {
      const m0 = slope(a, b, c, ta, t0, t1) * (t1 - t0);
      const m1 = slope(b, c, d, t0, t1, tb) * (t1 - t0);
      const [u2, u3] = [u * u, u * u * u];
      return (2 * u3 - 3 * u2 + 1) * b + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c + (u3 - u2) * m1;
    };
    return Array.isArray(v0) ? v0.map((_, k) => one(va[k], v0[k], v1[k], vb[k])) : one(va, v0, v1, vb);
  };
}

/** How far a foot's joint moves as it tips by `pitch` degrees over a point `[y, z]` from it. */
const rolled = ([y, z], pitch) => {
  const a = (pitch * Math.PI) / 180;
  return [y - (y * Math.cos(a) - z * Math.sin(a)), z - (y * Math.sin(a) + z * Math.cos(a))];
};

/**
 * A gait's feet: `feet(p)` gives every foot at `p`, 0 to 1 through the cycle, for a pose's `feet`.
 * - `period`: the cycle's length in seconds; `speed`: metres a second.
 * - `steps`: `{ leg: { home: [x, y, z], down, duty, lift, reach, roll } }`. `home` is where the foot's joint
 *   stands under the body at rest; `down` when in the cycle it lands; `duty` the share of the cycle
 *   it is on the ground; `lift` how high it is raised; `ahead` shifts its stride forward, in metres;
 *   `roll` `[land, leave]` how far its toes tip down, in degrees, as it lands and leaves: `[-8, 25]` lands on
 *   the heel and leaves from the toes; `toe` and `heel` `[y, z]`, where the sole ends ahead and behind, from the
 *   foot's joint, which it rolls over so neither scrapes; `ankle` a function of the stance's or the swing's
 *   share, `(share, onGround) => degrees`; `fold` how far the paw hangs in the swing, in degrees.
 */
export function gait({ period, speed, steps }) {
  return (p) =>
    Object.fromEntries(
      Object.entries(steps).map(([leg, s]) => {
        const { home, down = 0, duty = 0.6, lift = 0.05, ahead = 0, roll = [0, 0], toe = [-s.home[1], 0], heel = [-s.home[1], 0], ankle = () => 0, fold = 0 } = s;
        // The foot turns over its toes as it leaves and over its heel as it lands, so its joint moves.
        const foot = (x, y, z, pitch) => {
          const [dy, dz] = rolled(pitch > 0 ? toe : heel, pitch);
          return [x, y + dy, z + dz];
        };
        const stride = speed * period * duty;
        const u = (((p - down) % 1) + 1) % 1;
        const front = home[2] + ahead + stride / 2;
        if (u < duty) {
          const k = u / duty;
          // On the ground the toes stay flat but for the first and the last of the step.
          const pitch = roll[0] * (1 - smooth(k / 0.2)) + roll[1] * smooth((k - 0.7) / 0.3);
          return [leg, { at: foot(home[0], home[1], front - stride * k, pitch), pitch, ankle: ankle(k, true), down: true }];
        }
        const k = (u - duty) / (1 - duty);
        // In the air it leaves and lands going back as fast as the ground, so nothing jerks.
        const swing = (1 - duty) * period;
        const m = -speed * swing;
        const [k2, k3] = [k * k, k * k * k];
        const z = (2 * k3 - 3 * k2 + 1) * (front - stride) + (k3 - 2 * k2 + k) * m + (-2 * k3 + 3 * k2) * front + (k3 - k2) * m;
        const y = home[1] + lift * Math.sin(Math.PI * k) ** 1.2;
        const pitch = lerp(roll[1], roll[0], smooth(k)) + fold * Math.sin(Math.PI * k);
        return [leg, { at: foot(home[0], y, z, pitch), pitch, ankle: ankle(k, false), down: false }];
      }),
    );
}

/**
 * Samples a clip. `pose(p, t)` says what the animal does `t` seconds in, a share `p` of the whole;
 * `loop` makes its last key its first. `from(t)` gives the pose it starts from, as a pack's own clip's.
 * Returns the keys of each bone, only those that move or stand away from rest.
 */
export function clip(rig, legs, { name, seconds, fps = 30, loop = true, pose, from = null, gait: set = null }) {
  const count = Math.max(2, Math.round(seconds * fps)) + 1;
  const times = Array.from({ length: count }, (_, i) => (i / (count - 1)) * seconds);
  const short = {};
  const frames = times.map((t, i) => {
    const p = loop && i === count - 1 ? 0 : i / (count - 1);
    return poseOf(rig, legs, pose(p, p * seconds), from?.(p * seconds), (leg, by) => (short[leg] = Math.max(short[leg] ?? 0, by)));
  });
  for (const [leg, by] of Object.entries(short)) console.warn(`  ${name}: ${leg} can't reach, short by ${(by * 100).toFixed(1)} cm at worst`);
  const tracks = [];
  for (const n of rig.names) {
    const rest = rig.rest[n];
    const last = frames[0][n].q.clone();
    for (const f of frames) {
      // Neighbouring keys on the same side, so a turn goes the short way.
      if (last.dot(f[n].q) < 0) f[n].q.set(-f[n].q.x, -f[n].q.y, -f[n].q.z, -f[n].q.w);
      last.copy(f[n].q);
    }
    const track = (path, values, still, eps) => {
      if (values.some((v) => v.some((x, i) => Math.abs(x - still[i]) > eps))) tracks.push({ bone: n, path, values: values.flat() });
    };
    track("rotation", frames.map((f) => f[n].q.toArray()), rest.q.toArray(), 1e-5);
    track("translation", frames.map((f) => f[n].t.toArray()), rest.t.toArray(), 1e-6);
    track("scale", frames.map((f) => f[n].s.toArray()), rest.s.toArray(), 1e-5);
  }
  return { name, times, tracks, speed: set?.speed ?? null };
}
