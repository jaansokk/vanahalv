// Builds the child Elli's own bodies, at 10, 8 and 6, from MakeHuman's CC0 base mesh into small GLBs
// in assets/elli/, bound to the rig of elli-body.glb so the same clips and the same hair fit them.
//
//   npm run models:child -- <dir holding MakeHuman's files>
//
// The files are not committed. They are seven plain-text files from
// github.com/makehumancommunity/makehuman, listed in assets/elli/CREDITS.md: base.obj,
// default.mhskel, default_weights.mhw and four age targets. Nothing in them is run: they are parsed
// as text and JSON.
//
// What it does, for each age: moves the base mesh's points by the age targets, keeps the body and
// leaves out the helpers, eyes, teeth, tongue, lashes and joint markers, scales her to her height,
// and skins her to our 65 bones with MakeHuman's own weights. Her joints are where MakeHuman has
// them. Each bone is bound turned as ours is at rest, and a limb then turned on to lie along her
// own limb: MakeHuman's body stands with its arms lowered and its legs apart, ours with its arms
// straight out, and a clip turns a bone to the same place on either. Bound this way, a clip made
// for our body poses hers as it poses ours.
//
// Her clothes are painted onto the body itself, which MakeHuman models bare, so the script also
// rounds her chest and evens the body between her legs. Each file carries her measures for the game
// (src/lib/childMesh.ts): her height and her hips', the lines her clothes are painted by, the
// nightgown's hoops, and how the hair fits her head. The same files give the same GLBs each time.

import { Document, NodeIO } from "@gltf-transform/core";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Matrix4, Quaternion, Vector3 } from "three";

const [dir] = process.argv.slice(2);
if (!dir) {
  console.error("Usage: npm run models:child -- <dir holding MakeHuman's files>");
  process.exit(1);
}
const OUT = fileURLToPath(new URL("../assets/elli/", import.meta.url));
const io = new NodeIO();

/**
 * The children. MakeHuman's child target is a girl of 10 and its baby target a girl of 1, and it
 * blends the two evenly by age between them. Her height is the median for girls of her age, as in
 * src/lib/figure.ts.
 */
const AGES = [
  { age: 10, height: 1.39, child: 1, baby: 0 },
  { age: 8, height: 1.27, child: 7 / 9, baby: 2 / 9 },
  { age: 6, height: 1.15, child: 5 / 9, baby: 4 / 9 },
];

// ── MakeHuman's files ───────────────────────────────────────────────────────────────────────────

/** The base mesh: its points, and its faces by group, each a list of point numbers. */
function readObj(path) {
  const points = [];
  const faces = new Map();
  let group = "";
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    if (line.startsWith("v ")) {
      const [, x, y, z] = line.split(/\s+/);
      points.push([Number(x), Number(y), Number(z)]);
    } else if (line.startsWith("g ")) {
      group = line.slice(2).trim();
    } else if (line.startsWith("f ")) {
      const corners = line.trim().split(/\s+/).slice(1).map((corner) => parseInt(corner, 10) - 1);
      if (!faces.has(group)) faces.set(group, []);
      faces.get(group).push(corners);
    }
  }
  return { points, faces };
}

/** A target: how far each point it names moves, as `[point, dx, dy, dz]`. */
function readTarget(path) {
  const moves = [];
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#")) continue;
    const [i, dx, dy, dz] = line.trim().split(/\s+/).map(Number);
    if (Number.isFinite(dz)) moves.push([i, dx, dy, dz]);
  }
  return moves;
}

/** The points with each target laid on at its weight. */
function morph(points, targets) {
  const moved = points.map((p) => [...p]);
  for (const [moves, weight] of targets) {
    if (!weight) continue;
    for (const [i, dx, dy, dz] of moves) {
      moved[i][0] += dx * weight;
      moved[i][1] += dy * weight;
      moved[i][2] += dz * weight;
    }
  }
  return moved;
}

const source = {
  obj: readObj(join(dir, "base.obj")),
  skeleton: JSON.parse(readFileSync(join(dir, "default.mhskel"), "utf8")),
  weights: JSON.parse(readFileSync(join(dir, "default_weights.mhw"), "utf8")).weights,
  child: [readTarget(join(dir, "caucasian-female-child.target")), readTarget(join(dir, "universal-female-child-averagemuscle-averageweight.target"))],
  baby: [readTarget(join(dir, "caucasian-female-baby.target")), readTarget(join(dir, "universal-female-baby-averagemuscle-averageweight.target"))],
};

// ── Our rig ─────────────────────────────────────────────────────────────────────────────────────

/**
 * The rig of elli-body.glb at rest: its bones in the skin's order, each with its parent's number,
 * where it is and how it is turned, in the model's frame. Also the grown body's points and how much
 * each follows her arms, to measure her head by.
 */
async function readRig() {
  const doc = await io.read(join(OUT, "elli-body.glb"));
  const skin = doc.getRoot().listSkins()[0];
  const joints = skin.listJoints();
  const bones = joints.map((node, i) => {
    const parent = joints.indexOf(node.getParentNode());
    const offset = new Vector3(...node.getTranslation());
    const local = new Quaternion(...node.getRotation());
    return { name: node.getName(), index: i, parent, offset, local, at: new Vector3(), turned: new Quaternion() };
  });
  for (const bone of bones) {
    const parent = bones[bone.parent];
    if (parent && parent.index > bone.index) throw new Error(`${bone.name} comes before its parent in the skin`);
    bone.turned.copy(parent ? parent.turned : new Quaternion()).multiply(bone.local);
    bone.at.copy(bone.offset);
    if (parent) bone.at.applyQuaternion(parent.turned).add(parent.at);
  }
  const prim = doc.getRoot().listMeshes().find((mesh) => mesh.getName() === "Superhero_Female").listPrimitives()[0];
  const position = prim.getAttribute("POSITION");
  const joint = prim.getAttribute("JOINTS_0");
  const weight = prim.getAttribute("WEIGHTS_0");
  const points = [];
  const arm = [];
  for (let i = 0; i < position.getCount(); i++) {
    points.push(position.getElement(i, []));
    const j = joint.getElement(i, []);
    const w = weight.getElement(i, []);
    arm.push(j.reduce((sum, bone, k) => sum + (ARM.test(bones[bone].name) ? w[k] : 0), 0));
  }
  return { bones, byName: new Map(bones.map((b) => [b.name, b])), points, arm };
}

/** The bones of an arm below the shoulder, by our names. */
const ARM = /^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)_/;

// ── From MakeHuman's skeleton to ours ───────────────────────────────────────────────────────────

/** Our fingers, by MakeHuman's numbers. */
const FINGERS = { thumb: 1, index: 2, middle: 3, ring: 4, pinky: 5 };

/**
 * The MakeHuman joint each of our bones turns about, as the head of one of its bones, by our name
 * without its side. Our pelvis is midway between her hip joints, as it is in our rig, and the ball
 * of her foot is where her toes begin.
 */
const JOINT = {
  spine_01: "spine03",
  spine_02: "spine02",
  spine_03: "spine01",
  neck_01: "neck01",
  Head: "head",
  clavicle: "clavicle",
  upperarm: "upperarm01",
  lowerarm: "lowerarm01",
  hand: "wrist",
  thigh: "upperleg01",
  calf: "lowerleg01",
  foot: "foot",
};

/**
 * Which of our bones takes the weights of each of MakeHuman's, by its name without its side. Two
 * segments of one limb go to our one bone, the shoulder's own bone to our collarbone, the bones of
 * her palm to her hand and her toes to the ball of her foot. A bone not named here, such as one of
 * the face's, goes where the nearest bone above it goes.
 */
const WEIGHTS = {
  root: "pelvis",
  pelvis: "pelvis",
  spine05: "pelvis",
  spine04: "pelvis",
  spine03: "spine_01",
  spine02: "spine_02",
  spine01: "spine_03",
  neck01: "neck_01",
  neck02: "neck_01",
  neck03: "neck_01",
  head: "Head",
  clavicle: "clavicle",
  shoulder01: "clavicle",
  upperarm01: "upperarm",
  upperarm02: "upperarm",
  lowerarm01: "lowerarm",
  lowerarm02: "lowerarm",
  wrist: "hand",
  metacarpal1: "hand",
  metacarpal2: "hand",
  metacarpal3: "hand",
  metacarpal4: "hand",
  upperleg01: "thigh",
  upperleg02: "thigh",
  lowerleg01: "calf",
  lowerleg02: "calf",
  foot: "foot",
};

/** Our bones that have a left and a right. */
const SIDED = /^(clavicle|upperarm|lowerarm|hand|thigh|calf|foot|ball|index|middle|ring|pinky|thumb)/;

/** Our bone for one of MakeHuman's, and whether it was named or found from the bone above it. */
function boneFor(name) {
  const side = /\.([LR])$/.exec(name)?.[1]?.toLowerCase();
  const plain = name.replace(/\.[LR]$/, "");
  const sided = (ours) => (SIDED.test(ours) ? `${ours}_${side}` : ours);
  const finger = /^finger(\d)-(\d)$/.exec(plain);
  if (finger) return { bone: `${Object.keys(FINGERS).find((f) => FINGERS[f] === Number(finger[1]))}_0${finger[2]}_${side}`, named: true };
  if (/^toe\d-\d$/.test(plain)) return { bone: `ball_${side}`, named: true };
  if (plain in WEIGHTS) return { bone: sided(WEIGHTS[plain]), named: true };
  const parent = source.skeleton.bones[name]?.parent;
  if (!parent) throw new Error(`No bone of ours for ${name}`);
  return { bone: boneFor(parent).bone, named: false };
}

/** Where one of MakeHuman's joints is in her mesh: the middle of the points that mark it. */
function jointAt(points, joint) {
  const marks = source.skeleton.joints[joint];
  if (!marks) throw new Error(`No joint ${joint}`);
  const at = new Vector3();
  for (const i of marks) at.add(new Vector3(...points[i]));
  return at.divideScalar(marks.length);
}

/** Where each of our bones' joints is in her, by our bone's name, from her points in our frame. */
function jointsOf(points, rig) {
  const head = (bone) => jointAt(points, source.skeleton.bones[bone].head);
  const tail = (bone) => jointAt(points, source.skeleton.bones[bone].tail);
  const at = new Map([["root", new Vector3()]]);
  at.set("pelvis", head("upperleg01.L").add(head("upperleg01.R")).multiplyScalar(0.5));
  for (const side of ["l", "r"]) {
    const mh = side.toUpperCase();
    for (const [finger, number] of Object.entries(FINGERS)) {
      for (const n of [1, 2, 3]) at.set(`${finger}_0${n}_${side}`, head(`finger${number}-${n}.${mh}`));
      at.set(`${finger}_04_leaf_${side}`, tail(`finger${number}-3.${mh}`));
    }
    const toes = [1, 2, 3, 4, 5].map((toe) => head(`toe${toe}-1.${mh}`));
    at.set(`ball_${side}`, toes.reduce((sum, toe) => sum.add(toe), new Vector3()).divideScalar(toes.length));
  }
  for (const bone of rig.bones) {
    if (at.has(bone.name)) continue;
    const side = /_([lr])$/.exec(bone.name)?.[1];
    const plain = side ? bone.name.slice(0, -2) : bone.name;
    if (plain in JOINT) at.set(bone.name, head(side ? `${JOINT[plain]}.${side.toUpperCase()}` : JOINT[plain]));
  }
  return at;
}

// ── Her skeleton ────────────────────────────────────────────────────────────────────────────────

/** Bones bound turned exactly as ours are at rest: her trunk, neck, head and collarbones, which stand in both bodies as they are modelled. */
const UPRIGHT = /^(root|pelvis|spine_0\d|neck_01|Head|clavicle_[lr])$/;
/** The joint each limb bone points to, by our name without its side. */
const TOWARDS = { upperarm: "lowerarm", lowerarm: "hand", hand: "middle_01", thigh: "calf", calf: "foot" };

const UP = new Vector3(0, 1, 0);

/** The joint our bone `name` points to, or null for a bone that ends a chain. */
function towards(name) {
  const side = name.slice(-2);
  const plain = name.slice(0, -2);
  if (plain in TOWARDS) return TOWARDS[plain] + side;
  const finger = /^(\w+)_0([123])$/.exec(plain);
  if (finger) return `${finger[1]}_0${Number(finger[2]) + 1}${finger[2] === "3" ? "_leaf" : ""}${side}`;
  return null;
}

/**
 * Her skeleton in the pose her mesh is modelled in: for each of our bones, where its joint is and
 * how it is turned there.
 *
 * A clip turns a bone to the same place on any skeleton with our bones, so a bone must be bound
 * where our rest pose has it for the clip to leave her as she is modelled. Her trunk is bound so.
 * A limb is not modelled where ours is: her arms hang lower and bend forward at the elbow, her legs
 * stand a little apart. So each limb bone takes the turn of the bone above it, and is then turned
 * by the smallest rotation that lays it along her own limb. Going down the limb joint by joint,
 * that leaves each joint bent as it is in her and never twisted, so her palm faces as ours does
 * when a clip brings her arm level. Her feet are flat on the ground in both bodies, so a foot is
 * only turned about the upright, to point where hers points.
 */
function bind(rig, joints, size) {
  const turns = new Map();
  const bound = rig.bones.map((bone) => ({ name: bone.name, parent: bone.parent, at: new Vector3(), turned: new Quaternion() }));
  for (const bone of rig.bones) {
    const parent = rig.bones[bone.parent];
    const above = (parent && turns.get(parent.name)) ?? new Quaternion();
    const turn = new Quaternion();
    const to = towards(bone.name);
    if (UPRIGHT.test(bone.name)) {
      // As ours.
    } else if (bone.name.startsWith("foot")) {
      const ours = rig.byName.get(`ball${bone.name.slice(-2)}`).at.clone().sub(bone.at);
      const hers = joints.get(`ball${bone.name.slice(-2)}`).clone().sub(joints.get(bone.name));
      turn.setFromAxisAngle(UP, Math.atan2(hers.x, hers.z) - Math.atan2(ours.x, ours.z));
    } else if (to) {
      const ours = rig.byName.get(to).at.clone().sub(bone.at).normalize().applyQuaternion(above);
      const hers = joints.get(to).clone().sub(joints.get(bone.name)).normalize();
      turn.setFromUnitVectors(ours, hers).multiply(above);
    } else {
      turn.copy(above);
    }
    turns.set(bone.name, turn);
    const b = bound[bone.index];
    b.turned.copy(turn).multiply(bone.turned);
    // A bone that ends a chain and has no joint of her own keeps our length, at her size.
    if (joints.has(bone.name)) b.at.copy(joints.get(bone.name));
    else b.at.copy(bone.at).sub(parent.at).multiplyScalar(size).applyQuaternion(turn).add(bound[parent.index].at);
  }
  return bound;
}

/** A bone's place and turn as one matrix. */
const matrixOf = (at, turned) => new Matrix4().compose(at, turned, new Vector3(1, 1, 1));

/**
 * Her skeleton as a clip leaves it when it puts every bone where our rest pose has it: arms straight
 * out and legs straight down. Each bone's matrix, from the model's frame.
 */
function atRest(rig, bound) {
  const posed = [];
  for (const bone of rig.bones) {
    const b = bound[bone.index];
    const parent = bound[bone.parent];
    if (!parent) {
      posed.push({ at: b.at.clone(), turned: bone.turned });
      continue;
    }
    // Her own bone's length, carried from the pose she is bound in to the turn our rest gives its parent.
    const offset = b.at.clone().sub(parent.at).applyQuaternion(parent.turned.clone().invert()).applyQuaternion(rig.bones[bone.parent].turned);
    posed.push({ at: offset.add(posed[bone.parent].at), turned: bone.turned });
  }
  return posed.map((p, i) => matrixOf(p.at, p.turned).multiply(matrixOf(bound[i].at, bound[i].turned).invert()));
}

// ── Her mesh ────────────────────────────────────────────────────────────────────────────────────

/** The body's faces as triangles, each quad cut in two. */
function triangles(faces) {
  const index = [];
  for (const corners of faces) for (let k = 2; k < corners.length; k++) index.push(corners[0], corners[k - 1], corners[k]);
  return index;
}

/**
 * Each point's weights on our bones: MakeHuman's own, summed onto the bone of ours that takes each
 * of its bones, the four largest kept and made to add up to 1. Also says which of MakeHuman's bones
 * were not named in the table and went where the bone above them goes.
 */
function weightsOf(count, rig) {
  const perPoint = Array.from({ length: count }, () => new Map());
  const unnamed = new Map();
  for (const [name, pairs] of Object.entries(source.weights)) {
    const { bone, named } = boneFor(name);
    const index = rig.byName.get(bone)?.index;
    if (index === undefined) throw new Error(`${name} maps to ${bone}, which our rig lacks`);
    if (!named) unnamed.set(name, bone);
    for (const [point, weight] of pairs) {
      if (point >= count || weight <= 0) continue;
      perPoint[point].set(index, (perPoint[point].get(index) ?? 0) + weight);
    }
  }
  const weights = perPoint.map((map, point) => {
    const kept = [...map].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = kept.reduce((sum, [, w]) => sum + w, 0);
    if (!(total > 0)) throw new Error(`Point ${point} of the body follows no bone`);
    return kept.map(([bone, w]) => [bone, w / total]);
  });
  return { weights, unnamed };
}

/** Normals from the faces, shared by points at one place, as `smoothNormals` in src/lib/reshape.ts has them. */
function normalsOf(points, index) {
  const place = new Map();
  const group = points.map((p) => {
    const key = p.map((v) => Math.round(v * 1e4)).join(",");
    if (!place.has(key)) place.set(key, place.size);
    return place.get(key);
  });
  const sum = Array.from({ length: place.size }, () => new Vector3());
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < index.length; i += 3) {
    a.fromArray(points[index[i]]);
    b.fromArray(points[index[i + 1]]).sub(a);
    c.fromArray(points[index[i + 2]]).sub(a);
    // The cross product's length is twice the face's area, so a larger face counts for more.
    b.cross(c);
    for (let k = 0; k < 3; k++) sum[group[index[i + k]]].add(b);
  }
  return points.map((_, i) => sum[group[i]].clone().normalize().toArray());
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How many heights her chest is measured at, between her lower ribs and her collarbones. */
const CHEST_LEVELS = 9;

/**
 * Her points with the front of her chest rounded, as `childGeometry` in src/lib/reshape.ts rounds
 * the grown body's for the reshaped child. MakeHuman models a bare body, a girl's with the first of
 * a bust, and the clothes here are painted onto the body itself, so what a garment would hide has
 * to go from the mesh. At each height the front of her chest is brought onto one rounded front, an
 * ellipse seen from above, as wide as she is there and as deep as her breastbone stands out: what
 * stands out of it is drawn in, and what lies under it is filled. Each point moves towards or away
 * from the middle of her chest. Her back, her sides and her arms stay as they are. Where the
 * rounding starts and ends are trial values.
 */
function roundChest(points, armWeight, joints, size) {
  const [hip, shoulder] = [joints.get("thigh_l").y, joints.get("upperarm_l").y];
  const height = (up) => hip + (shoulder - hip) * up;
  const [from, to] = [0.42, 1.02];
  const band = 0.012 * size;
  // At each level: the middle of her chest front to back, half her width, and how far her breastbone stands out of the middle.
  const levels = Array.from({ length: CHEST_LEVELS }, (_, i) => {
    const y = height(from + ((to - from) * i) / (CHEST_LEVELS - 1));
    const all = girth(points, y - band, y + band, (p) => armWeight[p] < 0.3);
    const mid = girth(points, y - band, y + band, (p) => Math.abs(points[p][0]) < 0.015 * size);
    const middle = (all.front - all.back) / 2;
    return { y, middle, half: all.side, front: mid.front - middle };
  });
  const at = (y) => {
    const i = Math.min(levels.length - 2, Math.max(0, levels.findIndex((level) => level.y > y) - 1));
    const [a, b] = [levels[i], levels[i + 1]];
    const t = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y)));
    return { middle: lerp(a.middle, b.middle, t), half: lerp(a.half, b.half, t), front: lerp(a.front, b.front, t) };
  };
  return points.map(([x, y, z], i) => {
    const up = (y - hip) / (shoulder - hip);
    const { middle, half, front } = at(y);
    if (z <= middle) return [x, y, z];
    const angle = Math.atan2(Math.abs(x), z - middle);
    const much = smooth(0.45, 0.58, up) * (1 - smooth(0.9, 1, up)) * (1 - smooth(1.15, 1.5, angle)) * (1 - Math.min(1, armWeight[i]));
    if (much <= 0) return [x, y, z];
    const round = 1 / Math.hypot(Math.sin(angle) / half, Math.cos(angle) / front);
    const out = Math.hypot(x, z - middle);
    const by = (out + much * (round - out)) / out;
    return [x * by, y, middle + (z - middle) * by];
  });
}

/** Each point's neighbours along the body's edges. */
function neighboursOf(count, faces) {
  const near = Array.from({ length: count }, () => new Set());
  for (const corners of faces) {
    corners.forEach((a, k) => {
      const b = corners[(k + 1) % corners.length];
      near[a].add(b);
      near[b].add(a);
    });
  }
  return near.map((set) => [...set]);
}

/**
 * Her points with her body evened out between her legs, front and back, for the same reason as her
 * chest: the trousers and the coat are painted onto a body modelled bare. Each point within a few
 * centimetres of her middle there moves towards the middle of its neighbours, over and over, which
 * closes the body's folds into one even surface. The reach, the passes and the step are trial values.
 */
function smoothSeat(points, faces, size, passes = 60) {
  const near = neighboursOf(points.length, faces);
  // The fork of her legs: the lowest of her body on her middle line.
  const fork = Math.min(...points.flatMap(([x, y]) => (Math.abs(x) < 0.004 * size && y > 0.25 * size ? [y] : [])));
  const much = points.map(([x, y]) => (1 - smooth(0.025 * size, 0.05 * size, Math.abs(x))) * (1 - smooth(0.09 * size, 0.14 * size, y - fork)));
  let now = points;
  for (let pass = 0; pass < passes; pass++) {
    now = now.map((p, i) => {
      if (much[i] <= 0) return p;
      const mid = [0, 0, 0];
      for (const n of near[i]) for (let k = 0; k < 3; k++) mid[k] += now[n][k] / near[i].length;
      return p.map((v, k) => v + (mid[k] - v) * 0.5 * much[i]);
    });
  }
  return now;
}

/** Her points as the bones' matrices leave them, each by its weights. */
function skinned(points, weights, matrices) {
  const v = new Vector3();
  return points.map((p, i) => {
    const out = new Vector3();
    for (const [bone, w] of weights[i]) out.addScaledVector(v.fromArray(p).applyMatrix4(matrices[bone]), w);
    return out.toArray();
  });
}

// ── What the game measures from her ─────────────────────────────────────────────────────────────

/** How far a body reaches to the side, in front and behind in a band of heights, over the points `counts` lets in. */
function girth(points, low, high, counts = () => true) {
  const reach = { side: 0, front: -Infinity, back: -Infinity };
  points.forEach(([x, y, z], i) => {
    if (y < low || y > high || !counts(i)) return;
    reach.side = Math.max(reach.side, Math.abs(x));
    reach.front = Math.max(reach.front, z);
    reach.back = Math.max(reach.back, -z);
  });
  if (!Number.isFinite(reach.front)) throw new Error(`No point of the body between ${low.toFixed(3)} and ${high.toFixed(3)}`);
  return reach;
}

/**
 * The top of a head, seen in the frame of its own joint: half its width, how far it reaches in front
 * of the joint and behind it, and how high its crown is above the joint. The part measured is as
 * deep below the crown as the head is wide there, which leaves the ears and the face out.
 */
function cranium(points, counts, joint) {
  const local = points.flatMap((p, i) => (counts(i) ? [[p[0] - joint.x, p[1] - joint.y, p[2] - joint.z]] : []));
  const crown = local.reduce((top, p) => Math.max(top, p[1]), -Infinity);
  let deep = 0.08;
  let box = { side: 0, front: 0, back: 0 };
  for (let pass = 0; pass < 4; pass++) {
    box = girth(local, crown - deep, crown);
    deep = box.side * 1.1;
  }
  return { ...box, crown };
}

/**
 * How the hair, made for the grown head, is laid on hers: a scale along each of the head bone's
 * axes and where the hair's own middle goes, both in that bone's frame. Her crown takes the grown
 * crown's place, and the hair is as wide and as deep as her head is. `EASE` lets it stand a little
 * off her scalp, so no skin shows through where her head is rounder than the grown one.
 */
const EASE = 1.04;
/** Her face is shorter under her brow than the grown one, so the hair is made this much shorter from her crown down, to keep her fringe off her eyes. A trial value. */
const FRINGE = 0.92;
function hairFit(rig, grown, hers) {
  const side = (hers.side / grown.side) * EASE;
  const depth = ((hers.front + hers.back) / (grown.front + grown.back)) * EASE;
  const scale = [side, ((side + depth) / 2) * FRINGE, depth];
  // In the model's frame: her crown and the middle of her head, front to back, where the grown ones go.
  const middle = (c) => (c.front - c.back) / 2;
  const offset = new Vector3(0, hers.crown - grown.crown * scale[1], middle(hers) - middle(grown) * scale[2]);
  // The head bone is turned the same in both, so its frame's axes are near the model's: the scale is
  // taken along them, and the offset is turned into the bone's frame.
  offset.applyQuaternion(rig.byName.get("Head").turned.clone().invert());
  return { scale: scale.map(round), offset: offset.toArray().map(round) };
}

const round = (v) => Math.round(v * 1e4) / 1e4;
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * The lines her clothes are painted by (src/lib/outfit.ts), at the same parts of her as the grown
 * body's lines are of it: the coat's hem a third of the way down her thigh, her boots a fifth or
 * half of the way up her shin, her collar under her neck and her cuff at her wrist.
 */
function paintLines(joints, wrist, size) {
  const y = (bone) => joints.get(bone).y;
  const waist = lerp(y("thigh_l"), y("calf_l"), 0.352);
  const shin = (share) => lerp(y("foot_l"), y("calf_l"), share);
  const collar = (share) => lerp(y("upperarm_l"), y("Head"), share);
  return {
    dark: { waist: round(waist), bootTop: round(shin(0.214)), neck: round(collar(0.433)), wrist: round(wrist + 0.004 * size) },
    nightgown: { waist: round(waist), bootTop: round(shin(0.494)), neck: round(collar(0.334)), wrist: round(wrist - 0.016 * size) },
  };
}

/**
 * Where each hoop of the nightgown's skirt hangs, as a share of the way between two of her joints:
 * the same parts of her as the grown body's hoops are of it, from under her arms to below her knees.
 */
const HOOPS_AT = [
  ["thigh_l", "upperarm_l", 0.9],
  ["thigh_l", "upperarm_l", 0.73],
  ["thigh_l", "upperarm_l", 0.5],
  ["thigh_l", "upperarm_l", 0.22],
  ["calf_l", "thigh_l", 0.89],
  ["calf_l", "thigh_l", 0.45],
  ["calf_l", "thigh_l", 0.06],
  ["calf_l", "foot_l", 0.2],
];
/**
 * The skirt's cut, as trial values, in metres on the grown body and so scaled to her: how far the
 * top hoop lies inside her chest, how far the next stands off it, how much the skirt widens at least
 * for each metre it falls, how far it stays off her body all the way down, and how much more room
 * her legs get for each metre below her hips, to stride in without coming through the cloth.
 */
const CUT = {
  inside: { side: 0.027, front: 0.014, back: 0.028 },
  off: { side: 0.017, front: 0.012, back: 0.016 },
  flare: { side: 0.155, front: 0.106, back: 0.125 },
  clear: 0.035,
  stride: { side: 0.1, front: 0.3, back: 0.25 },
};

/**
 * The skirt's hoops for her, from her own body with her arms left out: the top one just inside her
 * chest, the next just outside it, and from there down a flare that nowhere comes nearer her body
 * than `clear` and leaves her legs room to stride. Each hoop is an ellipse about the middle of her
 * body at its height, front to back: she does not stand centred over her feet as the grown body does.
 */
function hoopsOf(points, trunk, joints, size) {
  const band = 0.02 * size;
  const sides = ["side", "front", "back"];
  const hips = joints.get("thigh_l").y;
  const edges = [];
  HOOPS_AT.forEach(([from, to, share], i) => {
    const y = lerp(joints.get(from).y, joints.get(to).y, share);
    const body = girth(points, y - band, y + band, trunk);
    const above = edges[i - 1];
    const edge = { y };
    for (const s of sides) {
      if (i === 0) edge[s] = body[s] - CUT.inside[s] * size;
      else if (i === 1) edge[s] = body[s] + CUT.off[s] * size;
      else edge[s] = Math.max(above[s] + CUT.flare[s] * (above.y - y), body[s] + CUT.clear * size + CUT.stride[s] * Math.max(0, hips - y));
    }
    edges.push(edge);
  });
  return edges.map(({ y, side, front, back }) => ({ y: round(y), side: round(side), front: round((front + back) / 2), back: round((front + back) / 2), middle: round((front - back) / 2) }));
}

// ── One child ───────────────────────────────────────────────────────────────────────────────────

async function build(rig, grownHead, { age, height, child, baby }) {
  const morphed = morph(source.obj.points, [
    [source.child[0], child],
    [source.child[1], child],
    [source.baby[0], baby],
    [source.baby[1], baby],
  ]);
  const faces = source.obj.faces.get("body");
  const index = triangles(faces);
  const count = Math.max(...index) + 1;
  if (new Set(index).size !== count) throw new Error("The body's points are not the first of the mesh");

  // MakeHuman's frame is ours but for its size and where it stands: decimetres, with her middle at
  // the origin. Bring her to her height in metres, her soles at 0.
  const body = morphed.slice(0, count);
  const low = Math.min(...body.map((p) => p[1]));
  const high = Math.max(...body.map((p) => p[1]));
  const scale = height / (high - low);
  const size = height / GROWN_HEIGHT;
  const placed = (z0) => morphed.map(([x, y, z]) => [x * scale, (y - low) * scale, (z - z0) * scale]);

  const { weights, unnamed } = weightsOf(count, rig);
  const pelvis = rig.byName.get("pelvis");
  // How high a clip must hold her hips for her soles to be on the ground, as a share of the height it
  // holds ours at. With every bone where our rest pose has it her legs are straight down, and reach
  // a little lower than they do apart, as she is modelled.
  const hipsOf = (all) => {
    const joints = jointsOf(all, rig);
    const rest = skinned(all.slice(0, count), weights, atRest(rig, bind(rig, joints, size)));
    return { hips: (joints.get("pelvis").y - Math.min(...rest.map((p) => p[1]))) / pelvis.at.y, z: joints.get("pelvis").z };
  };
  // Her hips go where the clips will put them, front to back, so she stands over the same spot bound and posed.
  const first = hipsOf(placed(0));
  const hips = first.hips;
  const all = placed((first.z - pelvis.at.z * hips) / scale);
  const joints = jointsOf(all, rig);
  const armWeight = weights.map((w) => w.reduce((sum, [bone, share]) => sum + (ARM.test(rig.bones[bone].name) ? share : 0), 0));
  const bare = all.slice(0, count);
  const points = smoothSeat(roundChest(bare, armWeight, joints, size), faces, size);
  const bound = bind(rig, joints, size);
  const restMatrices = atRest(rig, bound);
  const rest = skinned(points, weights, restMatrices);
  const normals = normalsOf(points, index);

  // Her arms at rest, to say how level a clip will hold them.
  const restJoint = (name) => joints.get(name).clone().applyMatrix4(restMatrices[rig.byName.get(name).index]);
  const arm = restJoint("hand_l").sub(restJoint("upperarm_l"));
  const drop = (Math.atan2(-arm.y, Math.hypot(arm.x, arm.z)) * 180) / Math.PI;
  const modelled = joints.get("lowerarm_l").clone().sub(joints.get("upperarm_l"));
  const lowered = (Math.atan2(-modelled.y, Math.hypot(modelled.x, modelled.z)) * 180) / Math.PI;

  const trunk = (i) => armWeight[i] < 0.3;
  const headJoint = joints.get("Head");
  const hersHead = cranium(points, trunk, headJoint);
  const wrist = Math.abs(restJoint("hand_l").x);
  const paint = paintLines(joints, wrist, size);
  // The clothes are painted by height in the pose she is bound in, where her hands hang low: her
  // sleeves must still be above the coat's hem there, or the hem's line would cut them.
  const sleeveLow = Math.min(...points.flatMap((p, i) => (armWeight[i] > 0.5 && Math.abs(rest[i][0]) < paint.dark.wrist ? [p[1]] : [])));
  if (sleeveLow < paint.dark.waist + 0.01) throw new Error(`Her sleeves hang to ${sleeveLow.toFixed(3)}, below the hem at ${paint.dark.waist}`);

  const measures = {
    height,
    hips: round(hips),
    hipHeight: round(joints.get("pelvis").y),
    head: round(headJoint.y),
    crown: round(headJoint.y + hersHead.crown),
    paint,
    hoops: hoopsOf(points, trunk, joints, size),
    between: round(BETWEEN * (joints.get("thigh_l").x / rig.byName.get("thigh_l").at.x)),
    hair: hairFit(rig, grownHead, hersHead),
  };

  // The file: one skinned mesh on our bones, in our order, with what the game measures in the scene's extras.
  const doc = new Document();
  doc.getRoot().getAsset().generator = "vanahalv scripts/build-child-models.mjs";
  const buffer = doc.createBuffer();
  const accessor = (name, type, array) => doc.createAccessor(name).setType(type).setArray(array).setBuffer(buffer);
  const joint4 = new Uint8Array(count * 4);
  const weight4 = new Uint16Array(count * 4);
  weights.forEach((kept, i) => {
    // As shares of 65535 that add up to it exactly: what rounding leaves over goes to the largest.
    const shares = kept.map(([, w]) => Math.round(w * 65535));
    shares[0] += 65535 - shares.reduce((sum, s) => sum + s, 0);
    kept.forEach(([bone], k) => {
      joint4[i * 4 + k] = bone;
      weight4[i * 4 + k] = shares[k];
    });
  });
  const prim = doc
    .createPrimitive()
    .setAttribute("POSITION", accessor("position", "VEC3", new Float32Array(points.flat())))
    .setAttribute("NORMAL", accessor("normal", "VEC3", new Float32Array(normals.flat())))
    .setAttribute("JOINTS_0", accessor("joints", "VEC4", joint4))
    .setAttribute("WEIGHTS_0", accessor("weights", "VEC4", weight4).setNormalized(true))
    // How far each point is from her middle with her arms straight out, which her cuffs are painted by.
    .setAttribute("_REACH", accessor("reach", "SCALAR", new Float32Array(rest.map((p) => Math.abs(p[0])))))
    .setIndices(accessor("index", "SCALAR", new Uint16Array(index)))
    .setMaterial(doc.createMaterial("skin").setRoughnessFactor(0.85).setMetallicFactor(0));
  const nodes = bound.map((b) => doc.createNode(b.name));
  bound.forEach((b, i) => {
    const parent = bound[b.parent];
    const back = parent ? parent.turned.clone().invert() : new Quaternion();
    nodes[i].setTranslation(b.at.clone().sub(parent ? parent.at : new Vector3()).applyQuaternion(back).toArray());
    nodes[i].setRotation(back.multiply(b.turned).toArray());
    if (parent) nodes[b.parent].addChild(nodes[i]);
  });
  const skin = doc.createSkin("child");
  for (const node of nodes) skin.addJoint(node);
  skin.setSkeleton(nodes[0]);
  skin.setInverseBindMatrices(accessor("bind", "MAT4", new Float32Array(bound.flatMap((b) => matrixOf(b.at, b.turned).invert().toArray()))));
  const name = `Child_${age}`;
  const armature = doc
    .createNode("Armature")
    .addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)).setSkin(skin))
    .addChild(nodes[0]);
  doc.getRoot().setDefaultScene(doc.createScene("Scene").addChild(armature).setExtras({ measures }));

  const file = `elli-child-${age}.glb`;
  await io.write(join(OUT, file), doc);
  console.log(`${file}: ${(statSync(join(OUT, file)).size / 1024).toFixed(0)} KB, ${count} points, ${index.length / 3} triangles`);
  console.log(`  modelled with her arms ${lowered.toFixed(1)}° below level; a clip's rest pose holds them ${Math.abs(drop).toFixed(2)}° off level`);
  console.log(`  ${JSON.stringify(measures)}`);
  return unnamed;
}

/** The grown body's height in its own file, which the cut of the skirt and a leaf bone's length are scaled from. */
const GROWN_HEIGHT = 1.77;
/** How far either side of the grown body's middle the skirt goes from following one thigh to the other, as in src/lib/outfit.ts. */
const BETWEEN = 0.07;

const rig = await readRig();
const grownHead = cranium(rig.points, (i) => rig.arm[i] < 0.3, rig.byName.get("Head").at);
console.log(`Reading MakeHuman's files from ${dir}`);
let unnamed = new Map();
for (const age of AGES) unnamed = await build(rig, grownHead, age);
console.log(`MakeHuman bones given to the bone above them: ${[...unnamed].map(([from, to]) => `${from} → ${to}`).join(", ")}`);
