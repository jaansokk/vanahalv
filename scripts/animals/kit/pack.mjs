// Opens an animal of the Quaternius pack so that it can be reshaped, its joints moved and its planes coloured anew.

import { Matrix4, Vector3 } from "three";
import { open } from "./glb.mjs";
import { makeRig, poseOf, worldOf } from "./rig.mjs";
import { otherSide } from "./shape.mjs";

const spot = (p) => p.map((v) => Math.round(v * 1e6) || 0).join();
const sum = (list) => list.reduce((a, b) => a + b, 0);
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const minus = (a, b) => a.map((v, i) => v - b[i]);

/**
 * Opens one of the pack's animals to be reshaped. Gives `points` `[{ p, weights: { bone: share } }]` and `faces`
 * `[{ v: [a, b, c], mat, flat }]` in the pack's own size, where faces with one `flat` are one plane of the body, `bones`
 * as ./rig.mjs `makeRig` takes them, and `turnsAt(clip, t)`, how each bone is turned in one of the pack's clips, as a
 * pose's `turn`. `unused` are bones to leave out, which must hold no point, and `heldBy` gives a bone another parent.
 */
export async function openPacked(bytes, { unused = /^$/, heldBy = {} } = {}) {
  const { doc, rig, clipAt } = await open(bytes);
  const node = doc.getRoot().listNodes().find((n) => n.getMesh() && n.getSkin());
  const skin = node.getSkin();
  const joints = skin.listJoints().map((j) => j.getName());
  // The pack's mesh was tied to its bones in another pose than it stands in, so each point is carried over.
  const carried = joints.map((n, i) => {
    const { wt, wq, ws } = rig.rest[n];
    return new Matrix4().compose(wt, wq, new Vector3(ws, ws, ws)).multiply(new Matrix4().fromArray(skin.getInverseBindMatrices().getElement(i, [])));
  });
  const points = [];
  const faces = [];
  const seen = new Map();
  const own = [];
  for (const prim of node.getMesh().listPrimitives()) {
    const [P, J, W] = ["POSITION", "JOINTS_0", "WEIGHTS_0"].map((n) => prim.getAttribute(n));
    const index = prim.getIndices().getArray();
    const at = Array.from({ length: P.getCount() }, (_, i) => {
      const [v, w] = [new Vector3(...P.getElement(i, [])), W.getElement(i, [])];
      const key = spot(v.toArray());
      if (!seen.has(key)) {
        const weights = {};
        const p = new Vector3();
        J.getElement(i, []).forEach((j, k) => {
          p.addScaledVector(v.clone().applyMatrix4(carried[j]), w[k] / sum(w));
          if (w[k] > 0.01) weights[joints[j]] = (weights[joints[j]] ?? 0) + w[k];
        });
        seen.set(key, points.length);
        points.push({ p: p.toArray(), weights });
        own.push(v.toArray());
      }
      return seen.get(key);
    });
    const planes = new Map();
    for (let i = 0; i < index.length; i += 3) {
      const corners = [index[i], index[i + 1], index[i + 2]];
      // Triangles of one plane share their corners in the file. Neighbours in different planes don't.
      const flat = corners.map((k) => planes.get(k)).find(Boolean) ?? {};
      for (const k of corners) planes.set(k, flat);
      const v = corners.map((k) => at[k]);
      if (new Set(v).size === 3) faces.push({ v, mat: prim.getMaterial().getName(), flat });
    }
  }
  const bones = {};
  const add = (n) => {
    if (bones[n] || unused.test(n)) return;
    const parent = heldBy[n] ?? rig.rest[n].parent;
    if (parent) add(parent);
    bones[n] = { parent, at: rig.rest[n].wt.toArray() };
  };
  rig.names.forEach(add);
  // It stands with its head a little to one side. Its mesh is a mirror of itself, or nearly, so it is set straight by that.
  const twin = own.map(([x, y, z]) => {
    const exact = seen.get(spot([-x, y, z]));
    if (exact !== undefined) return exact;
    const far = own.map((q) => Math.hypot(q[0] + x, q[1] - y, q[2] - z));
    return far.indexOf(Math.min(...far));
  });
  const straight = (a, b) => [(a[0] - b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const places = points.map(({ p }, i) => straight(p, points[twin[i]].p));
  const shares = points.map(({ weights }, i) => {
    const both = {};
    for (const [n, w] of Object.entries(weights)) both[n] = (both[n] ?? 0) + w / 2;
    for (const [n, w] of Object.entries(points[twin[i]].weights)) both[otherSide(n)] = (both[otherSide(n)] ?? 0) + w / 2;
    return both;
  });
  points.forEach((q, i) => Object.assign(q, { p: places[i], weights: shares[i] }));
  const stood = Object.fromEntries(Object.entries(bones).map(([n, b]) => [n, b.at]));
  for (const n of Object.keys(bones)) bones[n].at = straight(stood[n], stood[otherSide(n)]);
  const turnsAt = (clip, t) => {
    const pose = clipAt(clip, t);
    return Object.fromEntries(
      Object.keys(bones).filter((n) => rig.rest[n] && !heldBy[n]).map((n) => {
        const { q, wq } = rig.rest[n];
        return [n, wq.clone().multiply(q.clone().invert()).multiply(pose[n].q).multiply(wq.clone().invert())];
      }),
    );
  };
  return { points, faces, bones, turnsAt };
}

/** Makes a pose the way it stands at rest: moves its points and its joints there. `legs` as ./rig.mjs `plant` takes them, if the pose plants any. */
export function settle({ points, bones }, pose, legs = {}) {
  const rig = makeRig(bones);
  const world = worldOf(rig, poseOf(rig, legs, pose));
  for (const q of points) {
    const to = new Vector3();
    for (const [n, w] of Object.entries(q.weights)) to.addScaledVector(new Vector3(...q.p).sub(rig.rest[n].wt).applyMatrix4(world[n]), w / sum(Object.values(q.weights)));
    q.p = to.toArray();
  }
  for (const n of rig.names) bones[n].at = new Vector3().setFromMatrixPosition(world[n]).toArray();
}

/** Moves its points and its joints: `to(p, weights)` gives the new place of each. A joint has its own bone's weight, and the eyes the head's. */
export function warp({ points, bones }, to) {
  for (const q of points) q.p = to([...q.p], q.weights.Eyes ? { Head: 1 } : q.weights);
  for (const [n, b] of Object.entries(bones)) b.at = to([...b.at], { [n === "Eyes" ? "Head" : n]: 1 });
}

/**
 * Its skin for ./glb.mjs `animalDocument`. `paint({ at, n, mat, weights })` gives a plane's colour from its
 * middle, the way it faces, the pack's own colour for it and its bones' weights.
 */
export function skinOf({ points, faces }, paint) {
  const planes = new Map();
  for (const f of faces) {
    if (!planes.has(f.flat)) planes.set(f.flat, { faces: [], n: [0, 0, 0], at: [0, 0, 0], area: 0, weights: {} });
    const plane = planes.get(f.flat);
    const p = f.v.map((i) => points[i].p);
    const n = cross(minus(p[1], p[0]), minus(p[2], p[0]));
    const area = Math.hypot(...n);
    if (area < 1e-9) continue;
    plane.faces.push(f);
    plane.area += area;
    plane.n = plane.n.map((v, i) => v + n[i]);
    plane.at = plane.at.map((v, i) => v + (area * (p[0][i] + p[1][i] + p[2][i])) / 3);
    for (const i of f.v) for (const [b, w] of Object.entries(points[i].weights)) plane.weights[b] = (plane.weights[b] ?? 0) + (w * area) / 3;
  }
  const vertices = [];
  const out = [];
  for (const { faces: own, n, at, area, weights } of planes.values()) {
    if (!own.length) continue;
    const normal = n.map((v) => v / Math.hypot(...n));
    const mat = paint({ at: at.map((v) => v / area), n: normal, mat: own[0].mat, weights: Object.fromEntries(Object.entries(weights).map(([b, w]) => [b, w / area])) });
    const to = new Map();
    for (const f of own)
      out.push({
        mat,
        v: f.v.map((i) => {
          if (!to.has(i)) to.set(i, vertices.push({ p: points[i].p, n: normal, weights: Object.entries(points[i].weights) }) - 1);
          return to.get(i);
        }),
      });
  }
  return { vertices, faces: out };
}
