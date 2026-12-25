import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { test } from "vitest";
import { animalDocument, open, write } from "./glb.mjs";
import { load, measureClip } from "./measure.mjs";
import { clip, gait, keyed, wave } from "./motion.mjs";
import { makeRig } from "./rig.mjs";
import { ball, body, both, limb } from "./shape.mjs";

// A toy on four legs, enough to try the kit: 1 m high.
const pair = (name, bone) => ({ [`${name}.L`]: bone, [`${name}.R`]: { parent: bone.parent.replace(/\.L$/, ".R"), at: [-bone.at[0], bone.at[1], bone.at[2]] } });
const BONES = {
  Hips: { parent: null, at: [0, 0.6, -0.3] },
  Chest: { parent: "Hips", at: [0, 0.62, 0.3] },
  Head: { parent: "Chest", at: [0, 0.8, 0.5] },
  ...pair("Arm", { parent: "Chest", at: [0.12, 0.55, 0.3] }),
  ...pair("Forearm", { parent: "Arm.L", at: [0.12, 0.3, 0.27] }),
  ...pair("Paw", { parent: "Forearm.L", at: [0.12, 0.05, 0.3] }),
  ...pair("Thigh", { parent: "Hips", at: [0.12, 0.55, -0.3] }),
  ...pair("Shin", { parent: "Thigh.L", at: [0.12, 0.33, -0.22] }),
  ...pair("Hock", { parent: "Shin.L", at: [0.12, 0.2, -0.38] }),
  ...pair("Foot", { parent: "Hock.L", at: [0.12, 0.05, -0.33] }),
};
const LEGS = Object.fromEntries(["L", "R"].flatMap((s) => [
  [`F${s}`, { upper: `Arm.${s}`, lower: `Forearm.${s}`, foot: `Paw.${s}`, bend: -1 }],
  [`H${s}`, { upper: `Thigh.${s}`, lower: `Shin.${s}`, ankle: `Hock.${s}`, foot: `Foot.${s}`, bend: 1 }],
]));
const PARTS = [
  limb("Hips", [0, 0.6, -0.3], [0, 0.62, 0], 0.15, 0.15),
  limb("Chest", [0, 0.62, 0], [0, 0.62, 0.3], 0.15, 0.16),
  ball("Head", [0, 0.86, 0.55], [0.1, 0.12, 0.14]),
  ...["Arm", "Forearm", "Thigh", "Shin", "Hock"].flatMap((n, i) => both(limb(`${n}.L`, BONES[`${n}.L`].at, BONES[`${["Forearm", "Paw", "Shin", "Hock", "Foot"][i]}.L`].at, 0.05, 0.04))),
  ...both(ball("Paw.L", [0.12, 0.04, 0.33], [0.04, 0.04, 0.07])),
  ...both(ball("Foot.L", [0.12, 0.04, -0.3], [0.04, 0.04, 0.07])),
];

async function toy(clips, triangles = 1500) {
  const dir = mkdtempSync(path(tmpdir(), "animal-kit-"));
  const file = path(dir, "toy.glb");
  try {
    const rig = makeRig(BONES);
    await write(animalDocument({ mesh: await body(PARTS, BONES, { cell: 0.025, triangles }), rig, colours: { main: "#806040" }, clips: clips(rig) }), file);
    return { model: await load(file), opened: await open(file) };
  } finally {
    rmSync(dir, { recursive: true });
  }
}

const SPEED = 0.7;
const walk = (rig) => {
  const step = (leg, down) => ({ home: BONES[LEGS[leg].foot].at, down, duty: 0.65, lift: 0.08, roll: [-8, 25], toe: [-0.05, 0.1], heel: [-0.05, -0.04] });
  const feet = gait({ period: 1, speed: SPEED, steps: { HL: step("HL", 0), FL: step("FL", 0.25), HR: step("HR", 0.5), FR: step("FR", 0.75) } });
  return clip(rig, LEGS, { name: "Walk", seconds: 1, pose: (p) => ({ move: { Hips: [0, -0.06 + 0.01 * wave(p, 0, 2), 0] }, feet: feet(p) }) });
};

test("a body is closed, mirrored left to right, thinned as asked and held by its bones", async () => {
  const { vertices, faces } = await body(PARTS, BONES, { cell: 0.025, triangles: 1500 });
  assert.ok(faces.length > 900 && faces.length < 1700, `${faces.length} triangles`);
  // Every edge has a face on each side of it.
  const spot = new Map();
  const at = vertices.map((v) => {
    const key = v.p.map((x) => Math.round(x * 1e5) || 0).join();
    return spot.has(key) ? spot.get(key) : (spot.set(key, spot.size), spot.size - 1);
  });
  const edges = new Map();
  for (const { v } of faces) v.forEach((a, i) => edges.set(`${at[a]},${at[v[(i + 1) % 3]]}`, true));
  for (const key of edges.keys()) assert.ok(edges.has(key.split(",").reverse().join()), `an open edge ${key}`);
  const has = new Set(vertices.map((v) => v.p.map((x) => x.toFixed(4)).join().replace("-0.0000", "0.0000")));
  for (const v of vertices) assert.ok(has.has([-v.p[0], v.p[1], v.p[2]].map((x) => x.toFixed(4)).join().replace("-0.0000", "0.0000")), "a point with no mirror image");
  for (const v of vertices) assert.ok(v.weights.length > 0);
  // Faces look outward: the volume is positive.
  const volume = faces.reduce((s, { v: [a, b, c] }) => {
    const [p, q, r] = [a, b, c].map((i) => vertices[i].p);
    return s + (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
  }, 0);
  assert.ok(volume > 0.03, `volume ${volume}`);
});

test("a gait's feet stay put at its speed, stay on the ground and loop", async () => {
  const { model } = await toy((rig) => [walk(rig)]);
  const r = measureClip(model, model.clips[0]);
  assert.ok(Math.abs(r.speed * model.height - SPEED) < 0.03, `speed ${r.speed * model.height}`);
  assert.ok(r.slide < 0.05, `slide ${r.slide}`);
  assert.ok(r.seam < 0.005, `seam ${r.seam}`);
  assert.ok(r.low > -0.03, `goes to ${r.low}`);
});

test("an opened animal takes a new clip that starts from one of its own", async () => {
  const { opened } = await toy((rig) => [walk(rig)]);
  const { rig, clipAt } = opened;
  assert.deepEqual([...rig.names].sort(), Object.keys(BONES).sort());
  const c = clip(rig, LEGS, { name: "Nod", seconds: 1, loop: false, from: () => clipAt("Walk", 0), pose: (p) => ({ turn: { Head: [40 * p, 0, 0] } }) });
  const head = c.tracks.find((t) => t.bone === "Head" && t.path === "rotation").values;
  // Its last key nods by 40 degrees: a quarter turn's half-angle sine on x.
  assert.ok(Math.abs(head.at(-4) - Math.sin((20 * Math.PI) / 180)) < 1e-3, `${head.at(-4)}`);
});

test("keyed values pass through their keys, hold a still stretch and wrap", () => {
  const v = keyed([[0, 0], [1, 2], [2, 2], [3, 0]]);
  assert.deepEqual([v(-1), v(0), v(1), v(1.5), v(2), v(9)], [0, 0, 2, 2, 2, 0]);
  const w = keyed([[0, 1], [0.5, -1]], 1);
  assert.ok(Math.abs(w(0) - 1) < 1e-9 && Math.abs(w(1) - 1) < 1e-9 && Math.abs(w(-0.5) + 1) < 1e-9);
});
