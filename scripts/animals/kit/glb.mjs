// Writing an animal as a .glb, and opening one of the library's to change it.

import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Matrix4, Quaternion, Vector3 } from "three";
import { Document, NodeIO } from "@gltf-transform/core";
import { dedup, prune, resample } from "@gltf-transform/functions";

const io = new NodeIO();
/** The name every animal's clips start with, as the library's packs have it. */
export const ARMATURE = "AnimalArmature";

/** `#rrggbb` as the linear numbers a .glb holds. */
export const linear = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));

function addMesh(doc, buffer, { vertices, faces }, joints, materials) {
  const mesh = doc.createMesh(`${ARMATURE}Skin`);
  const used = [...new Set(faces.map((f) => f.mat))];
  for (const mat of used) {
    if (!materials[mat]) throw new Error(`no colour for "${mat}"`);
    const to = new Map();
    const index = [];
    for (const f of faces.filter((f) => f.mat === mat))
      for (const v of f.v) {
        if (!to.has(v)) to.set(v, to.size);
        index.push(to.get(v));
      }
    const list = [...to.keys()].map((i) => vertices[i]);
    const J = new Uint8Array(list.length * 4);
    // Weights as bytes: a third of the file is skin. The four of a point add up to exactly 255.
    const W = new Uint8Array(list.length * 4);
    list.forEach((v, i) => {
      const four = [...v.weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = four.reduce((s, [, w]) => s + w, 0);
      if (!(sum > 0)) throw new Error("a point with no bone");
      four.forEach(([b, w], j) => {
        const at = joints.indexOf(b);
        if (at < 0) throw new Error(`no bone ${b}`);
        J[i * 4 + j] = at;
        W[i * 4 + j] = Math.round((w / sum) * 255);
      });
      W[i * 4] += 255 - (W[i * 4] + W[i * 4 + 1] + W[i * 4 + 2] + W[i * 4 + 3]);
    });
    const attribute = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    mesh.addPrimitive(
      doc.createPrimitive()
        .setAttribute("POSITION", attribute("VEC3", new Float32Array(list.flatMap((v) => v.p))))
        .setAttribute("NORMAL", attribute("VEC3", new Float32Array(list.flatMap((v) => v.n))))
        .setAttribute("JOINTS_0", attribute("VEC4", J))
        .setAttribute("WEIGHTS_0", attribute("VEC4", W).setNormalized(true))
        .setIndices(attribute("SCALAR", list.length > 65535 ? new Uint32Array(index) : new Uint16Array(index)))
        .setMaterial(materials[mat]),
    );
  }
  return mesh;
}

/** Adds clips made with ./motion.mjs `clip` to a document whose bones are its nodes, by name. */
export function addClips(doc, clips) {
  const buffer = doc.getRoot().listBuffers()[0];
  const nodes = new Map(doc.getRoot().listNodes().map((n) => [n.getName(), n]));
  if (nodes.size !== doc.getRoot().listNodes().length) throw new Error("two nodes have the same name, so a clip can't tell them apart");
  for (const c of clips) {
    const animation = doc.createAnimation(`${ARMATURE}|${c.name}`);
    const input = doc.createAccessor().setType("SCALAR").setArray(new Float32Array(c.times)).setBuffer(buffer);
    for (const { bone, path, values } of c.tracks) {
      const output = doc.createAccessor().setType(path === "rotation" ? "VEC4" : "VEC3").setArray(new Float32Array(values)).setBuffer(buffer);
      const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation("LINEAR");
      animation.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(nodes.get(bone)).setTargetPath(path).setSampler(sampler));
    }
  }
}

/** An animal made here, as a document: `mesh` from ./shape.mjs, `rig` from ./rig.mjs, `colours` `{ name: "#rrggbb" }`. */
export function animalDocument({ mesh, rig, colours, clips }) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const root = doc.createNode(ARMATURE);
  const nodes = {};
  for (const n of rig.names) {
    const r = rig.rest[n];
    nodes[n] = doc.createNode(n).setTranslation(r.t.toArray());
    (r.parent ? nodes[r.parent] : root).addChild(nodes[n]);
  }
  const inverse = new Float32Array(rig.names.flatMap((n) => new Matrix4().compose(rig.rest[n].wt, new Quaternion(), new Vector3(1, 1, 1)).invert().toArray()));
  const skin = doc.createSkin(ARMATURE).setInverseBindMatrices(doc.createAccessor().setType("MAT4").setArray(inverse).setBuffer(buffer));
  for (const n of rig.names) skin.addJoint(nodes[n]);
  const materials = Object.fromEntries(Object.entries(colours).map(([name, hex]) => [name, doc.createMaterial(name).setBaseColorFactor([...linear(hex), 1]).setRoughnessFactor(0.9).setMetallicFactor(0)]));
  root.addChild(doc.createNode(`${ARMATURE}Skin`).setMesh(addMesh(doc, buffer, mesh, rig.names, materials)).setSkin(skin));
  doc.createScene("Scene").addChild(root);
  addClips(doc, clips);
  return doc;
}

/** Thins the clips' keys, drops what nothing uses and writes the file. */
export async function write(doc, path) {
  await doc.transform(resample({ tolerance: 1e-4 }), prune({ keepLeaves: true }), dedup());
  await io.write(path, doc);
  return statSync(path).size;
}

/** The last commit whose library held every pack's animal as its maker published it. */
const AS_PUBLISHED = "bd14483";

/**
 * The bytes of one of the library's animals as its pack published it, from this repository's history, since
 * the file in the library is what the build makes of it.
 */
export function published(id) {
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  try {
    return execFileSync("git", ["show", `${AS_PUBLISHED}:assets/library/models/characters/${id}.glb`], { cwd: root, maxBuffer: 1 << 26 });
  } catch {
    throw new Error(`${id} as published is in the commit ${AS_PUBLISHED}, which this clone doesn't have: git fetch --unshallow`);
  }
}

/**
 * Opens one of the library's animals to change it, from its path or its bytes. Gives its document and its skeleton as a rig, its
 * bones by their own names, so ./motion.mjs `clip` makes clips for it, and `clipAt(name, t)`, the pose one of its
 * own clips holds at `t` seconds, to start a new clip from.
 */
export async function open(from) {
  const doc = await io.readBinary(new Uint8Array(typeof from === "string" ? readFileSync(from) : from));
  const skin = doc.getRoot().listSkins()[0];
  const joints = new Set(skin.listJoints());
  const names = [];
  const rest = {};
  // What the whole skeleton hangs from, often scaled by 100.
  let outer = new Matrix4();
  const visit = (node, parent, above) => {
    const world = above.clone().multiply(new Matrix4().fromArray(node.getMatrix()));
    if (joints.has(node)) {
      if (!names.length) outer = above;
      const [wt, wq, ws] = [new Vector3(), new Quaternion(), new Vector3()];
      world.decompose(wt, wq, ws);
      names.push(node.getName());
      rest[node.getName()] = { parent, t: new Vector3(...node.getTranslation()), q: new Quaternion(...node.getRotation()), s: new Vector3(...node.getScale()), wt, wq, ws: ws.x };
    }
    for (const c of node.listChildren()) visit(c, joints.has(node) ? node.getName() : parent, world);
  };
  for (const n of doc.getRoot().listScenes()[0].listChildren()) visit(n, null, new Matrix4());
  const scale = new Vector3();
  outer.decompose(new Vector3(), new Quaternion(), scale);
  const rig = { names, rest, outer, outerScale: scale.x };
  const clipAt = (name, t) => {
    const animation = doc.getRoot().listAnimations().find((a) => a.getName().endsWith(`|${name}`));
    if (!animation) throw new Error(`no clip ${name}`);
    const pose = Object.fromEntries(names.map((n) => [n, { t: rest[n].t.clone(), q: rest[n].q.clone(), s: rest[n].s.clone() }]));
    for (const channel of animation.listChannels()) {
      const bone = pose[channel.getTargetNode()?.getName()];
      if (!bone) continue;
      const times = channel.getSampler().getInput().getArray();
      const out = channel.getSampler().getOutput();
      let i = 0;
      while (i < times.length - 2 && times[i + 1] <= t) i++;
      const u = times.length < 2 ? 0 : Math.min(1, Math.max(0, (t - times[i]) / (times[i + 1] - times[i])));
      const [a, b] = [out.getElement(i, []), out.getElement(Math.min(i + 1, times.length - 1), [])];
      const path = channel.getTargetPath();
      if (path === "rotation") bone.q.fromArray(a).slerp(new Quaternion().fromArray(b), u);
      else (path === "translation" ? bone.t : bone.s).fromArray(a.map((v, k) => v + (b[k] - v) * u));
    }
    return pose;
  };
  return { doc, rig, clipAt };
}

/**
 * Moves the points of an opened animal's mesh: `to(p, { mat, bones })` gives each point's new place, in the
 * mesh's own units as its skin binds it, given its colour's name and its bones' weights.
 */
export function reshape(doc, to) {
  const joints = doc.getRoot().listSkins()[0].listJoints().map((j) => j.getName());
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) {
      const [position, J, W] = ["POSITION", "JOINTS_0", "WEIGHTS_0"].map((n) => prim.getAttribute(n));
      for (let i = 0; i < position.getCount(); i++) {
        const [j, w] = [J.getElement(i, []), W.getElement(i, [])];
        const bones = {};
        j.forEach((b, k) => w[k] > 0 && (bones[joints[b]] = (bones[joints[b]] ?? 0) + w[k]));
        position.setElement(i, to(position.getElement(i, []), { mat: prim.getMaterial().getName(), bones }));
      }
    }
}

/** Gives an opened animal's colour a new one. */
export function recolour(doc, mat, hex) {
  const material = doc.getRoot().listMaterials().find((m) => m.getName() === mat);
  if (!material) throw new Error(`no colour ${mat}`);
  material.setBaseColorFactor([...linear(hex), 1]);
}

/** Takes away every part of an opened animal in one colour, as a cow's horns. */
export function removePart(doc, mat) {
  let gone = 0;
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives())
      if (prim.getMaterial().getName() === mat) {
        mesh.removePrimitive(prim);
        gone++;
      }
  if (!gone) throw new Error(`no part in ${mat}`);
}
