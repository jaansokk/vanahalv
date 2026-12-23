// Wings and tails for the birds. A wing has three arm bones, `Wing`, `Forewing` and `Hand`, and a few quill
// bones that fan its feathers. Every feather is a stiff blade held by the two quills nearest it, so
// the feathers slide over one another as the wing folds instead of crumpling. It is drawn folded, as
// a bird stands at rest, and posed by a few numbers.
//
//   const wing = makeWing({ shoulder: [0.05, 0.25, 0], lean: 18, arm: [0.09, 0.1, 0.07], primaries: { count: 9, length: 0.2 }, … });
//   makeRig({ Chest: …, ...wing.bones });          // both wings' bones
//   join(torso, wing.mesh);                        // both wings' feathers
//   turn: { ...wing.pose("L", { fold: 0, lift: 30 }), ...wing.pose("R", { fold: 0.2 }) }   // in a clip's pose
//
// Folded, a smooth lid of shoulder feathers covers the bent arm, and the flight feathers come out from under it. The wing lies
// nearly flat, so a round body swallows it: make the body widest at the shoulder and narrow towards the tail, and put the shoulder
// at the skin. If the feathers still sink in, bring `shut.converge` down, below 0 for a round body, and `shut.dip` too. While a wing opens or folds,
// its long feathers swing down past the feet: raise it (`lift` 60 to 110 with `fold` between 0.9 and 0.5) or lean the body ahead.
//
// Inside, a wing is worked out as the left one spread level: x out along it, y up, z ahead.

import { Matrix4, Quaternion, Vector3 } from "three";
import { lerp, smooth } from "./motion.mjs";
import { join, mirrored, tube } from "./shape.mjs";

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) };
const about = (axis, degrees) => new Quaternion().setFromAxisAngle(AXES[axis], degrees * DEG);
const chain = (...turns) => turns.reduce((q, t) => q.multiply(t), new Quaternion());
const clamp01 = (t) => Math.min(1, Math.max(0, t));
/** Where the lid over the folded arm bends down round the side, a share of its breadth. */
const HINGE = 0.42;
const share = (i, n) => (n > 1 ? i / (n - 1) : 0);

/**
 * One feather lying along x from the origin, its flat side up: a low ridge above, flat below.
 * `front` and `rear` are its half widths ahead of and behind the shaft, `root` the share of them it starts with, `round` 0 to 1 how blunt its end is,
 * `curl` how far its tip bends down, in metres, `tip` `{ mat, from }` a colour from a share of its length on.
 */
function blade({ length, front, rear, thick, root = 0.45, round = 0.5, curl = 0, mat, under = mat, tip = null }) {
  const outline = [[0, root], [0.34, Math.max(root, 0.92)], [tip ? tip.from : 0.78, 1], [lerp(0.86, 0.95, round), lerp(0.55, 0.8, round)], [1, 0]];
  const rows = outline.map(([s, w]) => {
    const [x, y] = [s * length, -curl * s * s];
    return [[x, y, -rear * w], [x, y + thick * (s < 1 ? 1 - s * 0.6 : 0), 0], [x, y, front * w]];
  });
  const vertices = [];
  const faces = [];
  // Three or four corners, which share a normal, to keep the file small.
  const face = (m, ...corners) => {
    const [p, q, r] = corners.map((v) => new Vector3(...v));
    const n = q.clone().sub(p).cross(r.clone().sub(p)).normalize().toArray();
    const v = corners.map((at) => vertices.push({ p: at, n }) - 1);
    faces.push({ v: v.slice(0, 3), mat: m });
    if (v.length > 3) faces.push({ v: [v[0], v[2], v[3]], mat: m });
  };
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[a, b, c], [d, e, f]] = [rows[i], rows[i + 1]];
    const last = i + 2 === rows.length;
    const [over, below] = tip && outline[i][0] >= tip.from ? [tip.mat, tip.under ?? tip.mat] : [mat, under];
    if (last) {
      face(over, a, b, e);
      face(over, b, c, e);
      face(below, a, e, c);
    } else {
      face(over, a, b, e, d);
      face(over, b, c, f, e);
      face(below, a, d, f, c);
    }
  }
  return { vertices, faces };
}

/** A mesh drawn about the origin, turned by `q`, moved to `at` and held by `weights`. */
function placed({ vertices, faces }, q, at, weights) {
  const put = (v) => new Vector3(...v).applyQuaternion(q);
  return { vertices: vertices.map((v) => ({ p: put(v.p).add(at).toArray(), n: put(v.n).toArray(), weights })), faces };
}

/** The bones on either side of `at` in a row of `[bone, place]`, and how much each holds. */
function holders(row, at) {
  if (at <= row[0][1]) return [[row[0][0], 1]];
  for (let i = 0; i + 1 < row.length; i++) {
    const [[a, from], [b, to]] = [row[i], row[i + 1]];
    if (at <= to) {
      const w = (at - from) / (to - from);
      return [[a, 1 - w], [b, w]].filter(([, x]) => x > 0.001);
    }
  }
  return [[row.at(-1)[0], 1]];
}

/** What `pose` takes, and its numbers when left out. */
const FOLDED = { fold: 1, lift: 0, sweep: 0, twist: 0, tip: 0, tipTwist: 0, bend: 0, spread: 0.5, flex: 0 };

/**
 * A pair of wings. Lengths are metres and angles degrees. The left is described; the right is its mirror image.
 *
 * Where it sits:
 * - `parent`: the bone it hangs from. `shoulder`: `[x, y, z]` of the left shoulder at rest.
 * - `lean`: how far the body leans ahead of upright at rest: 0 an owl bolt upright, 90 a duck lying level.
 *   A folded wing lies along the body, and a spread one stands square to it.
 * Its size:
 * - `arm`: `[upper arm, forearm, hand]`, the lengths of the bones. `thick`: `[how thick, how broad]` the covered arm is.
 * - `mantle`: `[length, breadth]` of the lid of shoulder feathers. Folded it covers the arm; spread it lies over the wing's root. null leaves it out.
 * - `primaries`: the hand's feathers, the wingtip: `{ count, length, width }`, the longest one's length and a feather's full width.
 * - `secondaries`: the arm's feathers, the inner wing: the same. Their length is the wing's breadth.
 * - `pointed`: 0 a round, broad tip, as an owl's; 1 a sharp one, whose outermost feather is the longest, as a duck's.
 * - `round`: 0 to 1, how blunt each feather's end is. `curl`: how far a long feather bends down at its end, a share of its length.
 * - `coverts`: how far the feathers that cover the others reach, a share of their length; 0 leaves them out.
 * - `blade`: how thick a feather is. `stack`: how far each lies under the next one in.
 * - `quills`: `[arm, hand]`, how many bones fan each group. More bend more smoothly.
 * How it opens:
 * - `open`: `{ arm: [upper, fore, hand], fan: [first, last] }`: where the bones point when it is spread, degrees ahead of straight
 *   out, and where the hand's innermost and outermost feathers do, from the hand.
 * - `shut`: the same folded: `{ arm, roll, tuck, converge, dip, wrap, fan, meet }`. `roll`: `[upper arm, forearm, hand]`, how far each part turns down
 *   against the side: 0 lies on the back, 90 stands flat to the flank, and more turns in under the belly. `tuck`: how much more
 *   the lid's outer part turns in. `converge`: how far the tips turn in over the tail; `dip`: how far they drop to the belly, or
 *   below 0 rise over the tail; `wrap`: how far the innermost feathers turn over the back; `fan`: how far the feathers' tips stay apart; `meet`: how far the hand's feathers lean in to lie under the arm's.
 * Its colours, names of the animal's:
 * - `colours`: `{ arm, flight, tip, covert, under, underCovert, wrist }`: `arm` the covered arm and the lid; `tip` the ends of the flight feathers,
 *   but for the innermost, which lie on top when it is shut; `under` their underside; `wrist` the underside of the hand's coverts. Those left out
 *   take after the others.
 */
export function makeWing({
  parent = "Chest", shoulder, lean = 0,
  arm = [0.09, 0.1, 0.07], thick = [0.016, 0.036], mantle = [arm[0] * 1.9, arm[0]],
  primaries, secondaries, pointed = 0, round = 0.6, curl = 0.06, coverts = 0.55, blade: bladeThick = 0.0026, stack = 0.0014, quills = [3, 4],
  open = {}, shut = {}, colours,
}) {
  const spreadOut = { arm: [-9, 7, -6], fan: [-78, -14], ...open };
  const folded = { arm: [-96, 70, -88], roll: [62, 76, 94], converge: 10, dip: 0, wrap: 0, fan: 7, meet: 3, tuck: 20, ...shut };
  const c = { tip: null, covert: colours.arm, under: colours.flight, ...colours };
  c.underCovert ??= c.under;
  c.wrist ??= c.underCovert;
  const mount = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(
    new Vector3(1, 0, 0),
    new Vector3(0, Math.sin(lean * DEG), -Math.cos(lean * DEG)),
    new Vector3(0, Math.cos(lean * DEG), Math.sin(lean * DEG)),
  ));

  // A feather's or quill's root: which arm bone holds it, and how far along. `s` runs 0 to 1 in its group.
  const elbow = (arm[0] * 0.85) / (arm[0] * 0.85 + arm[1]);
  const armRoot = (s) => (s < elbow ? { bone: 0, along: lerp(0.15, 0.96, s / elbow) } : { bone: 1, along: lerp(0.04, 0.97, (s - elbow) / (1 - elbow)) });
  const handRoot = (s) => ({ bone: 2, along: lerp(0.04, 1, s) });
  const ARM = ["Wing", "Forewing", "Hand"];
  const armQuills = Array.from({ length: quills[0] }, (_, i) => ({ name: `Quill${i + 1}`, s: share(i, quills[0]), hand: false }));
  const handQuills = Array.from({ length: quills[1] }, (_, i) => ({ name: `Finger${i + 1}`, s: share(i, quills[1]), hand: true }));

  /** How every bone is turned and where it stands, with the left wing posed by `p`. */
  function frames(p) {
    const { fold, lift, sweep, twist, tip, tipTwist, bend, spread, flex } = { ...FOLDED, ...p };
    // Each part lies in a plane of its own. Folded, the planes turn one after another round the body's side, from the back to the belly.
    const plane = (roll, ...more) => chain(
      mount, about("y", folded.converge * fold), about("x", -folded.dip * fold),
      about("z", lift - roll * fold), about("y", -sweep), about("x", twist), ...more,
    );
    const [upper, fore, end] = folded.roll;
    const planes = [plane(upper), plane(fore, about("z", tip * 0.35)), plane(end, about("z", tip), about("x", tipTwist))];
    const angles = spreadOut.arm.map((a, i) => lerp(a, folded.arm[i], fold) + bend * (1 - fold) * [-14, 26, -52][i]);
    const out = {};
    let at = new Vector3(...shoulder);
    ARM.forEach((name, i) => {
      const q = chain(planes[i], about("y", -angles[i]));
      out[name] = { q, at: at.clone() };
      at = at.add(new Vector3(arm[i], 0, 0).applyQuaternion(q));
    });
    if (mantle) out.Mantle = { q: planes[0], at: new Vector3(...shoulder) };
    if (mantle) out.MantleEdge = { q: plane(end + folded.tuck), at: new Vector3(mantle[1] * HINGE, 0, 0).applyQuaternion(planes[0]).add(out.Mantle.at) };
    const feather = (s, hand) => {
      const root = hand ? handRoot(s) : armRoot(s);
      const held = out[ARM[root.bone]];
      let angle;
      if (hand) {
        const [from, to] = spreadOut.fan;
        // The fingers part most at the tip, and close as the wrist bends.
        const fan = lerp(to - (to - from) * (1 - s), -90 - folded.meet - angles[2] + (s - 0.5) * folded.fan, Math.max(fold, bend * 0.45)) + (spread - 0.5) * (1 - fold) * lerp(-14, 12, s);
        angle = angles[2] + fan;
      } else angle = lerp(lerp(-97, -86, s), -90 + folded.meet * 0.4 - folded.fan * 0.5 * (1 - s), fold);
      const roll = -folded.wrap * fold * (hand ? 0 : 1 - s) + 5 * (1 - fold);
      const q = chain(planes[root.bone], about("y", -angle), about("z", (flex - 3) * (1 - fold)), about("x", roll));
      return { q, at: held.at.clone().add(new Vector3(arm[root.bone] * root.along, 0, 0).applyQuaternion(held.q)), under: ARM[root.bone] };
    };
    for (const { name, s, hand } of [...armQuills, ...handQuills]) out[name] = feather(s, hand);
    return { out, feather };
  }

  const rest = frames(FOLDED);
  const names = Object.keys(rest.out);
  const parentOf = (n) => (n === "Wing" || n === "Mantle" ? null : n === "MantleEdge" ? "Mantle" : n === "Forewing" ? "Wing" : n === "Hand" ? "Forewing" : rest.out[n].under);
  const bones = {};
  for (const side of ["L", "R"])
    for (const n of names) {
      const { x, y, z } = rest.out[n].at;
      const above = parentOf(n);
      bones[`${n}.${side}`] = { parent: above ? `${above}.${side}` : parent, at: [side === "L" ? x : -x, y, z] };
    }

  // The feathers, drawn where they lie folded. The inner ones lie over the outer ones.
  const pieces = [];
  const all = primaries.count + secondaries.count;
  const lay = (s, hand, order, up, shape) => {
    const { q, at } = rest.feather(s, hand);
    const row = (hand ? handQuills : armQuills).map((b) => [`${b.name}.L`, b.s]);
    pieces.push(placed(blade({ thick: bladeThick, round, ...shape }), q, at.add(new Vector3(0, up - order * stack, 0).applyQuaternion(q)), holders(row, s)));
  };
  const handLength = (s) => {
    // The longest feather stands two thirds out in a round wing and outermost in a pointed one.
    const peak = lerp(0.62, 1, pointed);
    const off = s < peak ? (peak - s) / peak : (s - peak) / (1 - peak || 1);
    const inner = secondaries.length / primaries.length;
    return primaries.length * (s < peak ? lerp(1, Math.min(1, inner * 1.04), off ** 1.35) : 1 - 0.14 * off ** 1.5);
  };
  // The feathers by the body are the shortest, or they would stick out behind the elbow.
  const armLength = (s) => secondaries.length * (s < elbow ? lerp(0.66, 0.82, s / elbow) : lerp(0.82, 1, Math.min(1, ((s - elbow) / (1 - elbow)) * 1.8)));
  const tipOf = c.tip ? { mat: c.tip, from: 0.8 } : null;
  for (const [group, hand, lengthOf] of [[secondaries, false, armLength], [primaries, true, handLength]]) {
    for (let i = 0; i < group.count; i++) {
      const s = share(i, group.count);
      const order = hand ? secondaries.count + i : i;
      const length = lengthOf(s);
      // The outer feathers have a narrow vane ahead of the shaft, and cut the air with it.
      const ahead = hand ? lerp(0.5, 0.3, s) : 0.5;
      lay(s, hand, order, 0, { length, front: group.width * ahead, rear: group.width * (1 - ahead), curl: curl * length, mat: c.flight, under: c.under, tip: hand || s >= elbow ? tipOf : null });
    }
    if (!coverts) continue;
    const count = Math.max(2, Math.round(group.count * 0.8));
    // The hand's fan opens as it goes out, so its coverts must be broader to meet.
    const apart = (hand ? arm[2] + lengthOf(0.5) * coverts * 1.1 : arm[0] * 0.8 + arm[1]) / count;
    for (let i = 0; i < count; i++) {
      const s = share(i, count);
      const order = (hand ? secondaries.count : 0) + s * (group.count - 1);
      const width = apart * 1.8;
      const long = lengthOf(s);
      const reach = coverts * (hand ? lerp(1, 0.8, s) : 1);
      // It bends just as the feathers under it do, and so stays clear of them.
      lay(s, hand, order, bladeThick * 1.5, {
        length: long * reach, front: width * (hand ? lerp(0.5, 0.25, s) : 0.5), rear: width * (hand || s > elbow ? 0.5 : 0.3), curl: curl * long * reach * reach, root: 0.95,
        mat: c.covert, under: hand ? c.wrist : c.underCovert,
      });
    }
  }
  // The covered arm.
  ARM.forEach((name, i) => {
    const l = arm[i];
    const [broad, high] = [thick[1] / 2, thick[0] / 2];
    const [w0, w1] = [[1, 0.95], [0.95, 0.75], [0.75, 0.34]][i];
    const ring = (x, w, h) => ({ at: [x, 0, thick[0] * 0.7 - broad * w], r: [broad * w, high * h], bone: name });
    const [from, to] = [-broad * 0.25, l + broad * 0.2];
    const part = tube([ring(from, w0 * 0.5, 0.5), ring(0, w0, 1), ring(l, w1, 0.85), ring(to, w1 * 0.42, 0.35)], { mat: c.arm, sides: 6 });
    const { q, at } = rest.out[name];
    pieces.push(placed(part, q, at, [[`${name}.L`, 1]]));
  });
  if (mantle) pieces.push(lid());

  /** The shoulder's feathers as one smooth lid: a long drop, blunt by the neck, whose outer part bends down round the side. */
  function lid() {
    const [length, breadth] = mantle;
    const height = thick[0] * 0.5 + bladeThick * 2.5;
    // Along it: how far down it, and the inner and outer edges there, as shares of the breadth.
    const rows = [[0, 0, 0.62], [0.07, -0.22, 0.92], [0.19, -0.36, 1], [0.38, -0.44, 0.98], [0.6, -0.44, 0.76], [0.82, -0.4, 0.42], [1, -0.3, -0.06]];
    const across = [0, 0.35, 0.7, 1];
    const { Mantle, MantleEdge } = rest.out;
    const hinge = breadth * HINGE;
    const vertices = [], faces = [];
    const spot = (x, up, z) => {
      // Its far end bends down with the feathers under it.
      const y = up - curl * 1.3 * length * (z < 0 ? (z / length) ** 2 : 0);
      const inner = new Vector3(x, y, z).applyQuaternion(Mantle.q).add(Mantle.at);
      const outer = new Vector3(x - hinge, y, z).applyQuaternion(MantleEdge.q).add(MantleEdge.at);
      const w = clamp01((x / breadth - HINGE + 0.12) / 0.24);
      return { p: inner.lerp(outer, w), weights: [["Mantle.L", 1 - w], ["MantleEdge.L", w]].filter(([, k]) => k > 0.001) };
    };
    const grid = (up) => rows.map(([v, a, b], i) => across.map((u, k) => {
      const rim = i === 0 || i === rows.length - 1 || k === 0 || k === across.length - 1;
      const high = up && !rim ? height * lerp(1.15, 0.75, v) : bladeThick * (up ? 1.6 : 1.2);
      // It starts lower by the back and tucks in at the neck, so that no corner stands up off the shoulder.
      const back = breadth * 0.1 * (1 - u) ** 2 * (1 - v);
      return spot(lerp(a, b, u) * breadth, high - (i === 0 ? thick[0] * 0.35 : 0), breadth * 0.34 - back - v * length);
    }));
    const put = (mat, a, b, d) => {
      const n = b.p.clone().sub(a.p).cross(d.p.clone().sub(a.p)).normalize().toArray();
      faces.push({ mat, v: [a, b, d].map((x) => vertices.push({ p: x.p.toArray(), n, weights: x.weights }) - 1) });
    };
    for (const up of [true, false]) {
      const g = grid(up);
      for (let i = 0; i + 1 < g.length; i++)
        for (let k = 0; k + 1 < across.length; k++) {
          const [a, b, d, e] = [g[i][k], g[i][k + 1], g[i + 1][k], g[i + 1][k + 1]];
          if (up) { put(c.arm, a, b, d); put(c.arm, b, e, d); }
          else {
            // Its rim shows from ahead while it is shut, so it is the lid's own colour.
            const mat = i === 0 || k === across.length - 2 ? c.arm : c.underCovert;
            put(mat, a, d, b);
            put(mat, b, d, e);
          }
        }
    }
    return { vertices, faces };
  }
  const left = join(pieces);

  /**
   * The turns of one wing's bones, for a pose's `turn`. `side` is "L" or "R", and the numbers mean the same on both:
   * - `fold`: 1 shut against the body, 0 spread. - `lift`: the whole wing up, or down below 0.
   * - `sweep`: the whole wing ahead, or back below 0. - `twist`: its leading edge down, or up below 0.
   * - `tip`: the outer wing up from the inner one, or down below 0. - `tipTwist`: the hand's own twist on top of the wing's.
   * - `bend`: 0 to 1, the wrist drawn in and the hand turned back, as on the upstroke.
   * - `spread`: 0 to 1, how far the fingers part. - `flex`: the feathers' ends up, as the air presses them.
   */
  function pose(side, p) {
    const { out } = frames(p);
    const by = {};
    const turns = {};
    for (const n of names) {
      by[n] = out[n].q.clone().multiply(rest.out[n].q.clone().invert());
      const above = parentOf(n);
      const q = above ? by[above].clone().invert().multiply(by[n]) : by[n].clone();
      turns[`${n}.${side}`] = side === "L" ? q : new Quaternion(q.x, -q.y, -q.z, q.w);
    }
    return turns;
  }

  return { bones, mesh: join(left, mirrored(left)), pose, both: (p) => ({ ...pose("L", p), ...pose("R", p) }) };
}

/** Between two of a wing's poses: `a` at 0, `b` at 1. */
export function mixWing(a, b, t) {
  const [p, q] = [{ ...FOLDED, ...a }, { ...FOLDED, ...b }];
  return Object.fromEntries(Object.keys(FOLDED).map((k) => [k, lerp(p[k], q[k], t)]));
}

/**
 * Lets the outer wing follow the inner one late. `at(t)` gives a wing's pose at `t`, and the hand is
 * held where the arm was `lag` before: up behind a downstroke, and trailing down behind an upstroke. `much` scales it.
 */
export function trailing(at, t, lag, much = 1) {
  const [now, then] = [at(t), at(t - lag)];
  return { ...now, tip: (now.tip ?? 0) + ((then.lift ?? 0) - (now.lift ?? 0)) * much };
}

/**
 * A wing's pose in a steady beat, at `phase`, 0 to 1 and round again: 0 is the top, and the downstroke comes first.
 * - `up`, `down`: how high and how low the arm goes, in degrees. - `share`: the downstroke's share of the beat.
 * - `lag`: how late the outer wing follows, a share of the beat; `much` how strongly.
 * - `bend`: 0 to 1, how far the wrist is drawn in halfway up. - `twist`: degrees the leading edge tips down on the
 *   way down and up on the way up, the hand once more by `tipTwist`. - `sweep`: degrees it goes ahead at the bottom and back at the top.
 * - `flex`: degrees the feathers bend up on the way down.
 */
export function wingbeat(phase, { up = 40, down = -30, share: part = 0.5, lag = 0.12, much = 1, bend = 0.6, twist = 10, tipTwist = 8, sweep = 5, flex = 8 } = {}) {
  const at = (raw) => {
    const p = ((raw % 1) + 1) % 1;
    // The turn of the beat, with the downstroke taking its share.
    const a = (p < part ? (p / part) * 0.5 : 0.5 + ((p - part) / (1 - part)) * 0.5) * TAU;
    return { lift: lerp(down, up, 0.5 + 0.5 * Math.cos(a)), down: Math.sin(a), low: 0.5 - 0.5 * Math.cos(a) };
  };
  const [now, late] = [at(phase), at(phase - lag * 0.6)];
  const rising = smooth(-late.down);
  return {
    ...trailing((t) => ({ fold: 0, lift: at(t).lift }), phase, lag, much),
    bend: bend * rising, twist: twist * now.down, tipTwist: tipTwist * late.down, sweep: sweep * (2 * now.low - 1),
    spread: 0.55 + 0.35 * Math.max(0, now.down) - 0.35 * rising, flex: flex * late.down,
  };
}

/**
 * A tail that spreads: three bones, `Tail` in the middle and `TailSide` left and right, and a fan of feathers held between them.
 * - `parent`, `at`: the bone it hangs from and where it starts. - `lean`: which way it points at rest, degrees up from straight down, behind.
 * - `count`, `length`, `width`: its feathers. - `forked`: how much longer the outer ones are than the middle one, a share; below 0 it is wedged.
 * - `narrow`: how far the outermost feathers stand from the middle at rest, in degrees. - `base`: how wide the feathers' roots stand, in metres.
 * - `arch`: how far its sides slope down like a roof while it is shut, in degrees, so it has depth from the side; it flattens as it spreads.
 * - `colours`: `{ flight, tip, under }`. `round`, `blade`, `stack` as a wing's.
 * `pose({ spread, lift, tilt })` gives its bones' turns: `spread` degrees the outer feathers go out from rest; `lift` degrees up; `tilt` degrees down on its left.
 */
export function makeTail({ parent = "Hips", at, lean = 20, count = 7, length = 0.12, width = 0.026, forked = 0, narrow = 3, base = 0.016, arch = 72, round = 0.7, blade: bladeThick = 0.003, stack = 0.0012, colours }) {
  const c = { tip: null, under: colours.flight, ...colours };
  const [s, k] = [Math.sin(lean * DEG), Math.cos(lean * DEG)];
  // The tail's own axes: x along it, y its upper side, behind, and z to the animal's right.
  const [along, over] = [new Vector3(0, -k, -s), new Vector3(0, s, -k)];
  const basis = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(along, over, along.clone().cross(over)));
  const row = [["TailSide.R", -1], ["Tail", 0], ["TailSide.L", 1]];
  const out = along.clone().cross(over).x > 0 ? 1 : -1;
  const pieces = [];
  for (let i = 0; i < count; i++) {
    const side = share(i, count) * 2 - 1;
    const q = chain(basis, about("y", -side * narrow * out), about("x", side * arch * out));
    const long = length * (1 + forked * Math.abs(side));
    const shape = { length: long, front: width / 2, rear: width / 2, thick: bladeThick, round, mat: c.flight, under: c.under, tip: c.tip ? { mat: c.tip, from: 0.82 } : null };
    const root = new Vector3(...at).add(new Vector3((side * base) / 2, 0, 0)).addScaledVector(over, -Math.abs(side) * ((count / 2) * stack + (width / 2) * Math.sin(arch * DEG)));
    pieces.push(placed(blade(shape), q, root, holders(row, side)));
  }
  const bones = {
    Tail: { parent, at },
    "TailSide.L": { parent: "Tail", at: [at[0] + base / 2, at[1], at[2]] },
    "TailSide.R": { parent: "Tail", at: [at[0] - base / 2, at[1], at[2]] },
  };
  const pose = ({ spread = 0, lift = 0, tilt = 0 }) => {
    const fan = (by, side) => new Quaternion().setFromAxisAngle(over, by * side * out * -DEG).multiply(new Quaternion().setFromAxisAngle(along, -arch * smooth(spread / 25) * side * out * DEG));
    // Up is away from the belly: the tail turns about the animal's left.
    const whole = new Quaternion().setFromAxisAngle(AXES.x, lift * DEG).multiply(new Quaternion().setFromAxisAngle(along, tilt * DEG));
    return { Tail: whole, "TailSide.L": fan(spread, 1), "TailSide.R": fan(spread, -1) };
  };
  return { bones, mesh: join(pieces), pose };
}
