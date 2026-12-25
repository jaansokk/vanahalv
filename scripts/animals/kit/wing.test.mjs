import assert from "node:assert/strict";
import { Vector3 } from "three";
import { test } from "vitest";
import { makeRig, poseOf, restPose, worldOf } from "./rig.mjs";
import { makeWing, wingbeat } from "./wing.mjs";

// A pair of wings on a bird that stands bolt upright, its shoulders 0.05 m out from the middle.
const [ARM, PRIMARY, SECONDARY] = [[0.09, 0.1, 0.07], 0.2, 0.13];
const wing = makeWing({
  parent: "Chest", shoulder: [0.05, 0.4, 0], lean: 0, arm: ARM,
  primaries: { count: 9, length: PRIMARY, width: 0.034 }, secondaries: { count: 8, length: SECONDARY, width: 0.034 },
  colours: { arm: "a", flight: "b" },
});
const rig = makeRig({ Chest: { parent: null, at: [0, 0.35, 0] }, ...wing.bones });
const rest = worldOf(rig, restPose(rig));

/** Every point of both wings, `[x, y, z]`, with the bones turned by `turn`. */
function points(turn) {
  const world = worldOf(rig, poseOf(rig, {}, { turn }));
  const moved = Object.fromEntries(rig.names.map((n) => [n, world[n].clone().multiply(rest[n].clone().invert())]));
  return wing.mesh.vertices.map(({ p, weights }) => {
    const total = weights.reduce((sum, [, w]) => sum + w, 0);
    return weights.reduce((at, [bone, w]) => at.addScaledVector(new Vector3(...p).applyMatrix4(moved[bone]), w / total), new Vector3()).toArray();
  });
}
const range = (pts, axis) => [Math.min(...pts.map((p) => p[axis])), Math.max(...pts.map((p) => p[axis]))];
const apart = (a, b) => Math.max(...a.map((p, i) => Math.hypot(...p.map((v, k) => v - b[i][k]))));

test("a folded wing lies along the body in a slim box", () => {
  const all = points(wing.both({ fold: 1 }));
  assert.ok(apart(all, wing.mesh.vertices.map((v) => v.p)) < 1e-6, "the wings are drawn folded");
  const left = all.slice(0, all.length / 2);
  const [[x0, x1], [y0, y1], [z0, z1]] = [0, 1, 2].map((axis) => range(left, axis));
  // It stands out little from the shoulder, and turns in over the tail without crossing far past the middle.
  assert.ok(x1 < 0.05 + 0.04, `it stands out to ${x1}`);
  assert.ok(x0 > -0.03, `it turns in to ${x0}`);
  assert.ok(z1 - z0 < 0.17, `${z1 - z0} m from front to back`);
  assert.ok(y1 - y0 > 0.26 && y1 - y0 < 0.36, `${y1 - y0} m long`);
  // It hangs from the shoulder, not above it.
  assert.ok(y1 < 0.4 + 0.05, `its top is at ${y1}`);
});

test("an open wing reaches as far as its bones and feathers", () => {
  const all = points(wing.both({ fold: 0 }));
  const [x0, x1] = range(all, 0);
  const full = 2 * (0.05 + ARM[0] + ARM[1] + ARM[2] + PRIMARY);
  assert.ok(x1 - x0 > full * 0.88 && x1 - x0 < full * 1.02, `${x1 - x0} m of ${full}`);
  // It stands square to an upright body: thin from front to back, and as broad as its feathers from top to bottom.
  const inner = all.filter(([x]) => Math.abs(x) > 0.15 && Math.abs(x) < 0.23);
  const [low, high] = range(inner, 1);
  assert.ok(high - low > SECONDARY && high - low < SECONDARY * 1.5, `${high - low} m broad`);
});

test("left and right mirror each other, and each moves by itself", () => {
  const p = { fold: 0.3, lift: 35, sweep: -10, twist: 12, tip: 20, tipTwist: 8, bend: 0.4, spread: 0.8, flex: 5 };
  const all = points(wing.both(p));
  const [left, right] = [all.slice(0, all.length / 2), all.slice(all.length / 2)];
  assert.ok(apart(left, right.map(([x, y, z]) => [-x, y, z])) < 1e-6);
  const one = points(wing.pose("L", p));
  assert.ok(apart(left, one.slice(0, left.length)) < 1e-6, "the left is as before");
  assert.ok(apart(one.slice(left.length), wing.mesh.vertices.slice(left.length).map((v) => v.p)) < 1e-6, "the right stays shut");
});

test("a wingbeat closes its loop, without a jump on the way", () => {
  const at = (phase) => points(wing.both(wingbeat(phase, { up: 45, down: -35 })));
  const top = at(0);
  assert.ok(apart(top, at(1)) < 1e-6);
  const steps = 48;
  let last = top;
  for (let i = 1; i <= steps; i++) {
    const now = at(i / steps);
    assert.ok(apart(last, now) < 0.09, `a jump of ${apart(last, now)} m at ${i / steps}`);
    last = now;
  }
  // The bird stands upright, so the wings beat from behind its back to ahead of its breast.
  const [back, ahead] = [range(top, 2)[0], range(at(0.5), 2)[1]];
  assert.ok(back < -0.15 && ahead > 0.1, `from ${back} to ${ahead}`);
});

test("a wing without its lid still folds and opens", () => {
  const bare = makeWing({ shoulder: [0.05, 0.4, 0], mantle: null, primaries: { count: 5, length: 0.1, width: 0.03 }, secondaries: { count: 4, length: 0.08, width: 0.03 }, colours: { arm: "a", flight: "b" } });
  assert.ok(!("Mantle.L" in bare.bones));
  assert.deepEqual(Object.keys(bare.both({ fold: 0 })).sort(), Object.keys(bare.bones).sort());
});
