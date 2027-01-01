// What Elli does with her whole body, laid on her own bones as she stands: her hands stay on what
// they hold, her feet where they stand, and her arms and her tool clear of her body and her head.
import { readFileSync } from "node:fs";
import { Group, Vector3, type AnimationClip, type SkinnedMesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CHILD } from "./figure";
import { gaitClips, poser, rigOf, type Rig } from "./gait";
import type { SeatDef } from "./level/contract";
import { hurried, stepGesture, workFor, type Gesture, type Work } from "./level/gesture";
import { besideHand, inHand } from "./level/oneHand";
import { beforeSeat, EATS, seatedAt, stepEating, type Eating } from "./level/sitting";
import { WORK, shouldersAt, spanOf, toolOf, workAt, type Task, type WorkPose } from "./level/work";
import { CLIPS } from "./locomotion";
import { placeMade } from "./made/place";
import { reshape, shapeOf } from "./reshape";
import type { Vec3 } from "./traversal/body";
import { bodyAtWork, handNow, handRound, handsAtWork, MOUTH } from "./workPose";

const asset = (name: string) => new URL(`../../assets/elli/${name}`, import.meta.url);
function load(name: string): Promise<{ scene: Group; animations: AnimationClip[] }> {
  const data = readFileSync(asset(name));
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  return new Promise((resolve, reject) => new GLTFLoader().parse(buffer, "", resolve, reject));
}

const thing = { id: "tool", name: "tool", location: "yard", at: { x: 0, z: 0 } } as const;
const axe = toolOf({ ...thing, asset: "library:item_axe_hand", size: 0.45 });
const nail = toolOf({ ...thing, asset: "made:long-nail" });
const longAxe = toolOf(placeMade("small-axe", { ...thing }).object);
const TASKS: Readonly<Record<string, Task>> = {
  "an axe on a bench": { how: "strike", ahead: 0.44, height: 0.45, tool: axe },
  "an axe on a bench she stands against": { how: "strike", ahead: 0.3, height: 0.45, tool: axe },
  "an axe on a block on the ground": { how: "strike", ahead: 0.44, height: 0.15, tool: axe },
  "a long-handled axe on a bench": { how: "strike", ahead: 0.44, height: 0.45, tool: longAxe },
  "a long-handled axe on a log on a stump": { how: "strike", ahead: 0.44, height: 0.55, tool: longAxe },
  "a nail in the floor": { how: "strike", ahead: 0.44, height: 0.05, tool: nail },
  "a nail in something thicker": { how: "strike", ahead: 0.36, height: 0.16, tool: nail },
  "bare fists on a lid": { how: "strike", ahead: 0.44, height: 0.55, tool: null },
  "bare fists on the ground": { how: "strike", ahead: 0.44, height: 0, tool: null },
  "a heave at something low": { how: "heave", ahead: 0.3, height: 0.1, tool: null },
  "a heave at something at her hips": { how: "heave", ahead: 0.44, height: 0.5, tool: null },
  "a bore": { how: "bore", ahead: 0.25, height: 0.67, tool: null },
  "a mouthful from a low shrub": { how: "eat", ahead: 0.38, height: 0.3, tool: null },
  "a mouthful from a wall": { how: "eat", ahead: 0.45, height: 0.67, tool: null },
  "a mouthful from as high as her shoulders": { how: "eat", ahead: 0.36, height: 0.9, tool: null },
  "berries from a low shrub": { how: "pick", ahead: 0.51, height: 0.33, tool: null },
  "berries from a shrub she stands in": { how: "pick", ahead: 0.3, height: 0.28, tool: null },
  "a knock at a door": { how: "knock", ahead: 0.39, height: 1, tool: null },
  "a latch as high as her head": { how: "latch", ahead: 0.38, height: 1.05, tool: null },
  "a wave": { how: "beckon", ahead: 2, height: 1, tool: null },
  "her hem in both hands": { how: "hem", ahead: 0.8, height: 1, tool: null },
  "a rail that goes up": { how: "hoist", ahead: 0.25, height: 0.7, tool: null },
  "a rail that is too high for her": { how: "hoist", ahead: 0.25, height: 0.7, tool: null, sinks: true },
  "a rail that goes up from a stump": { how: "hoist", ahead: 0.25, height: 0.25, tool: null },
  "a scoop from a low heap": { how: "scoop", ahead: 0.36, height: 0.3, tool: null },
  "a scoop from a high heap": { how: "scoop", ahead: 0.42, height: 0.6, tool: null },
};
const STEP = 1 / 60;

let rig: Rig;
let stand: (seconds: number) => void;
const parent = new Group();
const FOOTING = { feet: { x: 0, y: 0, z: 0 }, ahead: new Vector3(0, 0, 1), across: new Vector3(1, 0, 0) };

beforeAll(async () => {
  const body = (await load("elli-body.glb")).scene;
  const clips = (await load("elli-clips.glb")).animations;
  const plan = reshape(clone(body) as Group, CHILD.height, shapeOf("child", "fuller"));
  rig = rigOf(body, plan);
  rig.model.scale.setScalar(plan.scale);
  parent.add(rig.model);
  stand = poser(gaitClips(clips, plan, body, false).find((c) => c.name === CLIPS.idle)!, rig);
});

const at = (bone: string) => rig.bones.get(bone)!.getWorldPosition(new Vector3());
/** Lays the pose of `task` at `t` on her as she stands. */
function pose(task: Task, t: number, kept?: number): WorkPose {
  rig.model.position.set(0, 0, 0);
  stand(0);
  parent.updateMatrixWorld(true);
  const p = workAt(task, t, kept);
  bodyAtWork(rig.model, rig.bones, p, FOOTING);
  handsAtWork(rig.bones, p, FOOTING);
  parent.updateMatrixWorld(true);
  return p;
}
/** Every frame of `task` while she is all the way in it. */
function* frames(task: Task): Generator<{ t: number; p: WorkPose }> {
  for (let t = 0; t < spanOf(task).s; t += STEP) {
    const p = pose(task, t);
    if (p.weight === 1) yield { t, p };
  }
}
/** How far `p` is from the line between `a` and `b`. */
function off(p: Vector3, a: Vector3, b: Vector3): number {
  const line = b.clone().sub(a);
  const u = Math.min(1, Math.max(0, p.clone().sub(a).dot(line) / line.lengthSq()));
  return p.distanceTo(line.multiplyScalar(u).add(a));
}
const SIDES = ["l", "r"] as const;

describe.each(Object.entries(TASKS))("%s", (_, task) => {
  it("is within her arms' reach all through: her hands are where the work has them", () => {
    let count = 0;
    for (const { p } of frames(task)) {
      count++;
      // One on its way to her mouth has its own test.
      for (const s of SIDES) if (!p.hands[s].mouth?.by) expect(at(`hand_${s}`).distanceTo(new Vector3(p.hands[s].wrist.x, p.hands[s].wrist.y, p.hands[s].wrist.z))).toBeLessThan(0.02);
    }
    expect(count).toBeGreaterThan(20);
  });

  it("has her shoulders where the rules reckon them, so her reach is worked out right", () => {
    for (const { p } of frames(task)) {
      const middle = at("upperarm_l").add(at("upperarm_r")).multiplyScalar(0.5);
      const [z, y] = shouldersAt(p.down, p.back, p.lean);
      expect(Math.abs(middle.z - z)).toBeLessThan(0.01);
      expect(Math.abs(middle.y - y - p.heels - p.shrug)).toBeLessThan(0.03);
    }
  });

  it("keeps her toes where she stands, and her feet above the ground", () => {
    pose(task, 0);
    const stood = SIDES.map((s) => at(`ball_${s}`));
    for (let t = 0; t < spanOf(task).s; t += STEP) {
      pose(task, t);
      SIDES.forEach((s, i) => {
        const ball = at(`ball_${s}`);
        expect(Math.hypot(ball.x - stood[i]!.x, ball.z - stood[i]!.z)).toBeLessThan(0.03);
        expect(Math.abs(ball.y - stood[i]!.y)).toBeLessThan(0.02);
      });
    }
  });

  it("keeps her elbows and hands out of her body, and her hands out of her head", () => {
    for (const { p } of frames(task)) {
      const [hips, neck, head] = [at("pelvis"), at("neck_01"), at("Head")];
      const crown = head.clone().add(head.clone().sub(neck).normalize().multiplyScalar(0.12));
      for (const s of SIDES) {
        expect(off(at(`lowerarm_${s}`), hips, neck), `elbow ${s}`).toBeGreaterThan(0.12);
        expect(off(at(`middle_01_${s}`), hips, neck), `hand ${s}`).toBeGreaterThan(0.12);
        expect(off(at(`middle_01_${s}`), head, crown), `hand ${s} at her head, ${p.down}`).toBeGreaterThan(0.08);
      }
    }
  });

  it("never jumps: no joint of her arms or back goes further than a blow does in one frame", () => {
    const joints = ["pelvis", "neck_01", "hand_l", "hand_r", "lowerarm_l", "lowerarm_r"];
    let was: Vector3[] | null = null;
    for (let t = 0; t <= spanOf(task).s; t += STEP) {
      pose(task, t);
      const now = joints.map(at);
      if (was) now.forEach((p, i) => expect(p.distanceTo(was![i]!), `${joints[i]} at ${t.toFixed(2)}`).toBeLessThan(0.155));
      was = now;
    }
  });

  it("begins and ends as the clips have her", () => {
    rig.model.position.set(0, 0, 0);
    stand(0);
    parent.updateMatrixWorld(true);
    const stood = ["pelvis", "Head", "hand_l", "hand_r"].map(at);
    for (const t of [0, spanOf(task).s]) {
      pose(task, t);
      ["pelvis", "Head", "hand_l", "hand_r"].map(at).forEach((p, i) => expect(p.distanceTo(stood[i]!)).toBeLessThan(1e-3));
    }
  });
});

/** Her lips as they are now, and as far as a hand of hers goes from its wrist. */
const mouth = () => rig.bones.get("Head")!.localToWorld(new Vector3(MOUTH.x, MOUTH.y, MOUTH.z));
const HAND = 0.105;
const HAND_BONES = SIDES.flatMap((s) => [`hand_${s}`, ...["index", "middle", "ring", "pinky", "thumb"].flatMap((f) => ["01", "02", "03", "04_leaf"].map((i) => `${f}_${i}_${s}`))]);
/** The points of her head's own skin, in its joint's space, as she stands. */
let skin: Vector3[] = [];
beforeAll(() => {
  rig.model.position.set(0, 0, 0);
  stand(0);
  parent.updateMatrixWorld(true);
  const head = rig.bones.get("Head")!;
  let mesh: SkinnedMesh | null = null;
  rig.model.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) mesh = o as SkinnedMesh;
  });
  const it = mesh! as SkinnedMesh;
  const v = new Vector3();
  skin = Array.from({ length: it.geometry.getAttribute("position").count }, (_, i) => head.worldToLocal(it.localToWorld(it.getVertexPosition(i, v)).clone())).filter((p) => p.y > -0.01 && p.y < 0.2 && p.z > 0);
});
/** How far the joints of her hands go into her face at most, or below 0. */
function inFace(): number {
  const head = rig.bones.get("Head")!;
  let deep = -Infinity;
  for (const bone of HAND_BONES) {
    const p = head.worldToLocal(at(bone));
    const before = skin.filter((v) => Math.abs(v.x - p.x) < 0.014 && Math.abs(v.y - p.y) < 0.014).map((v) => v.z);
    // Not one that is behind her head altogether.
    if (before.length > 0 && p.z > 0) deep = Math.max(deep, Math.max(...before) - p.z);
  }
  return deep;
}
/** How far a hand is bent from its forearm, in radians. */
const wristBend = (s: "l" | "r") => at(`middle_01_${s}`).sub(at(`hand_${s}`)).angleTo(at(`hand_${s}`).sub(at(`lowerarm_${s}`)));

describe("eating", () => {
  it("knows where her mouth is: between her lips", () => {
    const near = skin.filter((p) => Math.abs(p.x) < 0.006 && Math.abs(p.y - MOUTH.y) < 0.012);
    // Her lips stand out over and under it, and it goes in between them.
    const [over, under] = [near.filter((p) => p.y > MOUTH.y + 0.004), near.filter((p) => p.y < MOUTH.y - 0.003)].map((side) => Math.max(...side.map((p) => p.z))) as [number, number];
    expect(Math.abs(over - MOUTH.z)).toBeLessThan(0.006);
    expect(Math.abs(under - MOUTH.z)).toBeLessThan(0.006);
    expect(Math.min(...near.filter((p) => Math.abs(p.y - MOUTH.y) < 0.003).map((p) => p.z))).toBeLessThan(MOUTH.z - 0.008);
  });

  it.each([0.3, 0.67, 0.9])("takes hold of what is %s m up, brings it to her mouth and away again, her hand never in her face", (height) => {
    const task: Task = { how: "eat", ahead: 0.38, height, tool: null };
    pose(task, WORK.eat.contact);
    expect(at("hand_r").distanceTo(new Vector3(0, height, 0.38))).toBeLessThan(HAND);
    let [bitten, deepest, bent] = [0, -1, 0];
    for (const { t } of frames(task)) {
      if (at("hand_r").distanceTo(mouth()) < HAND) bitten += STEP;
      deepest = Math.max(deepest, inFace());
      bent = Math.max(bent, wristBend("r"), wristBend("l"));
      if (t >= WORK.eat.free!) expect(at("hand_r").distanceTo(mouth())).toBeGreaterThan(1.5 * HAND);
    }
    console.log(`${height}: at her mouth ${bitten.toFixed(2)} s, ${(deepest * 100).toFixed(1)} cm in, wrist bent ${bent.toFixed(2)}`);
    expect(bitten).toBeGreaterThan(0.15);
    expect(deepest).toBeLessThan(0.005);
    expect(bent).toBeLessThan(1.3);
  });

  it("finds her mouth however her head is turned", () => {
    rig.model.position.set(0, 0, 0);
    stand(0);
    const p = workAt({ how: "eat", ahead: 0.4, height: 0.67, tool: null }, 1.15);
    for (const turn of [-0.9, 0.9]) {
      stand(0);
      bodyAtWork(rig.model, rig.bones, p, FOOTING);
      rig.bones.get("Head")!.rotateY(turn);
      handsAtWork(rig.bones, p, FOOTING);
      parent.updateMatrixWorld(true);
      expect(at("hand_r").distanceTo(mouth())).toBeLessThan(HAND);
      expect(inFace()).toBeLessThan(0.005);
    }
  });
});

describe("scooping", () => {
  it.each([0.3, 0.45, 0.6])("digs both hands into a heap %s m high, side by side, and lifts them to her chest, her palms up", (height) => {
    const task: Task = { how: "scoop", ahead: 0.4, height, tool: null };
    pose(task, 0.84);
    for (const s of SIDES) {
      expect(at(`middle_04_leaf_${s}`).y).toBeLessThan(height - 0.02);
      expect(Math.abs(at(`middle_01_${s}`).z - 0.4)).toBeLessThan(0.1);
    }
    pose(task, 1.5);
    const [l, r] = [at("middle_01_l"), at("middle_01_r")];
    expect(l.distanceTo(r)).toBeLessThan(0.1);
    expect(l.y).toBeGreaterThan(0.7);
    for (const s of SIDES) {
      const [wrist, first, last] = [at(`hand_${s}`), at(`index_01_${s}`), at(`pinky_01_${s}`)];
      const palm = first.sub(wrist).cross(last.sub(wrist)).multiplyScalar(s === "l" ? -1 : 1).normalize();
      expect(palm.y, s).toBeGreaterThan(0.6);
    }
    // And apart again, as it runs out.
    pose(task, WORK.scoop.out);
    expect(at("middle_01_l").distanceTo(at("middle_01_r"))).toBeGreaterThan(l.distanceTo(r) + 0.05);
    let bent = 0;
    for (const _ of frames(task)) bent = Math.max(bent, wristBend("l"), wristBend("r"));
    console.log(`${height}: wrists bent ${bent.toFixed(2)}`);
    expect(bent).toBeLessThan(1.3);
  });
});

describe.each([
  ["eat", 0.3],
  ["eat", 0.67],
  ["scoop", 0.45],
  ["pick", 0.33],
] as const)("asked to go on as she plays %s, at %s m", (how, height) => {
  it("straightens from how she stands, without a jump, once her hands have what they came for", () => {
    const joints = ["pelvis", "neck_01", "Head", "hand_l", "hand_r", "lowerarm_l", "lowerarm_r"];
    const task: Task = { how, ahead: 0.38, height, tool: null };
    const { free, out, s } = WORK[how];
    for (const asked of [0.1, free! + 0.01, (free! + out) / 2, out - 0.02]) {
      let g: Gesture | null = workFor(how, { x: 0, y: height, z: 0.38 });
      let was: Vector3[] | null = null;
      let ran = 0;
      for (; g; ran += STEP) {
        if (ran >= asked) g = hurried(g)!;
        const { t, kept } = g as Work;
        pose(task, t, kept);
        const now = joints.map(at);
        if (was) now.forEach((p, i) => expect(p.distanceTo(was![i]!), `${joints[i]} at ${ran.toFixed(2)}, asked at ${asked.toFixed(2)}`).toBeLessThan(0.06));
        was = now;
        g = stepGesture(g, STEP);
      }
      expect(ran).toBeLessThan(Math.max(asked, free!) + s - out + 0.05);
    }
  });
});

describe("eating at a table", () => {
  const SEAT: SeatDef = { x: 0, y: 0.42, z: 0, yaw: 0 };
  const stands = beforeSeat(SEAT);
  const footing = { ...FOOTING, feet: { x: stands.x, y: 0, z: stands.z } };
  /** Her on her stool, eating from a table whose edge is so far from it. */
  function sat(eating: Eating | null, table: Vec3 | null, down = 1): WorkPose {
    rig.model.position.set(0, 0, 0);
    parent.position.set(stands.x, 0, stands.z);
    stand(0);
    parent.updateMatrixWorld(true);
    const p = seatedAt(SEAT, 0, down, eating, table);
    bodyAtWork(rig.model, rig.bones, p, footing);
    handsAtWork(rig.bones, p, footing);
    parent.updateMatrixWorld(true);
    return p;
  }
  afterAll(() => {
    parent.position.set(0, 0, 0);
  });
  const TABLES: Readonly<Record<string, Vec3 | null>> = { "before her knees": { x: 0, y: 0.75, z: 0.16 }, "she has to lean for": { x: 0, y: 0.75, z: 0.3 }, "that she can only just reach": { x: 0, y: 0.75, z: 0.495 }, "that isn't there": null };

  it.each(Object.entries(TABLES))("takes from one %s with one hand and then the other, and eats", (_, table) => {
    const [edge, top] = [table?.z ?? 0.16, table?.y ?? 0.75];
    const near = { l: [] as boolean[], r: [] as boolean[] };
    const took = { l: 0, r: 0 };
    let [deepest, bent, low] = [-1, 0, 1];
    for (let t = 0; t < EATS.round; t += STEP) {
      sat({ t, weight: 1 }, table);
      deepest = Math.max(deepest, inFace());
      for (const s of SIDES) {
        near[s].push(at(`hand_${s}`).distanceTo(mouth()) < HAND);
        took[s] = Math.max(took[s], at(`middle_03_${s}`).z - edge);
        bent = Math.max(bent, wristBend(s));
      }
      for (const b of HAND_BONES) if (at(b).z > edge) low = Math.min(low, at(b).y - top);
      // Her forearm too, where it goes in over the edge, in its sleeve.
      for (const s of SIDES) {
        const [elbow, hand] = [at(`lowerarm_${s}`), at(`hand_${s}`)];
        if (hand.z > edge) low = Math.min(low, elbow.lerp(hand, (edge - elbow.z) / (hand.z - elbow.z)).y - top - 0.03);
      }
    }
    console.log(`edge ${edge}: over it ${(took.l * 100).toFixed(1)} and ${(took.r * 100).toFixed(1)} cm, ${(low * 100).toFixed(1)} cm over its top, ${(deepest * 100).toFixed(1)} cm in her face, wrist bent ${bent.toFixed(2)}`);
    for (const s of SIDES) {
      expect(near[s].filter(Boolean).length * STEP).toBeGreaterThan(0.3);
      expect(took[s]).toBeGreaterThan(0.02);
    }
    expect(near.l.some((n, i) => n && near.r[i])).toBe(false);
    expect(deepest).toBeLessThan(0.005);
    expect(low).toBeGreaterThan(0.005);
    expect(bent).toBeLessThan(1.3);
  });

  it.each(Object.entries(TABLES))("begins and stops at any moment without a jump, her hands on her lap before and after, never through one %s", (_, table) => {
    const joints = ["pelvis", "neck_01", "Head", "hand_l", "hand_r", "lowerarm_l", "lowerarm_r", "middle_03_l", "middle_03_r"];
    const [edge, top] = [table?.z ?? 0.16, table?.y ?? 0.75];
    sat(null, table);
    const lap = joints.map(at);
    let [fastest, low] = [0, 1];
    for (let stops = 0.2; stops < 0.6 + EATS.round; stops += 0.23) {
      let eating: Eating | null = null;
      let was = lap;
      for (let t = 0; t < stops + 0.6; t += STEP) {
        eating = stepEating(eating, t < stops, STEP);
        sat(eating, table);
        const now = joints.map(at);
        now.forEach((p, i) => (fastest = Math.max(fastest, p.distanceTo(was[i]!))));
        for (const b of HAND_BONES) if (at(b).z > edge) low = Math.min(low, at(b).y - top);
        was = now;
      }
      expect(eating).toBeNull();
      was.forEach((p, i) => expect(p.distanceTo(lap[i]!)).toBeLessThan(1e-6));
    }
    console.log(`edge ${edge}: at most ${(fastest * 100).toFixed(1)} cm a frame, ${(low * 100).toFixed(1)} cm over its top`);
    expect(fastest).toBeLessThan(0.05);
    expect(low).toBeGreaterThan(0);
  });
});

describe("a tool by her side in one hand", () => {
  const FINGERS = ["index", "middle", "ring", "pinky"] as const;
  /** Her as she stands, her arm `swing` radians ahead with the axe in it, and where the axe lies in her hand. */
  function holds(swing: number, lift = 0) {
    rig.model.position.set(0, 0, 0);
    stand(0);
    parent.updateMatrixWorld(true);
    const hand = besideHand(at("upperarm_r"), swing, lift);
    handRound(rig.bones, hand, FOOTING);
    parent.updateMatrixWorld(true);
    const now = handNow(rig.bones)!;
    const { at: base, turn } = inHand(longAxe, now);
    const point = (p: { x: number; y: number; z: number }) => new Vector3(p.x, p.y, p.z).applyQuaternion(turn).add(new Vector3(base.x, base.y, base.z));
    return { hand, now, handle: [point(longAxe.grips.l), point({ ...longAxe.lands, z: 0 })] as const, head: point(longAxe.lands) };
  }

  it("is where the rules have her hand, within her arm's reach", () => {
    for (const swing of [-1, 0, 1]) {
      const { hand, now } = holds(swing);
      for (const k of ["wrist", "along", "across"] as const) expect(new Vector3(now[k].x, now[k].y, now[k].z).distanceTo(new Vector3(hand[k].x, hand[k].y, hand[k].z)), k).toBeLessThan(0.03);
    }
  });

  it("has her fingers closed round the handle, on all sides of it", () => {
    const { handle } = holds(0);
    const [a, b] = handle;
    const line = b.clone().sub(a).normalize();
    // Which way out from the handle's middle each joint of a finger is.
    const round = (bone: string) => {
      const p = at(bone).sub(a);
      return p.addScaledVector(line, -p.dot(line));
    };
    for (const finger of FINGERS) {
      const joints = [1, 2, 3].map((i) => round(`${finger}_0${i}_r`));
      const tip = round(`${finger}_04_leaf_r`);
      for (const j of [...joints, tip]) expect(j.length(), finger).toBeLessThan(0.055);
      // The knuckle and the fingertip are on two sides of it.
      expect(joints[0]!.angleTo(joints[2]!), finger).toBeGreaterThan(1.6);
    }
  });

  it("keeps the axe clear of her legs and of the ground as her arm swings", () => {
    for (const swing of [-1, -0.5, 0, 0.5, 1]) {
      const { handle, head } = holds(swing);
      expect(head.y).toBeGreaterThan(0.06);
      for (const side of SIDES)
        for (let u = 0; u <= 1; u += 0.1) expect(off(handle[0].clone().lerp(handle[1], u), at(`thigh_${side}`), at(`foot_${side}`))).toBeGreaterThan(0.07);
    }
  });
});
