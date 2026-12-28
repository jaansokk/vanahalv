// What Elli does with her whole body, laid on her own bones as she stands: her hands stay on what
// they hold, her feet where they stand, and her arms and her tool clear of her body and her head.
import { readFileSync } from "node:fs";
import { Group, Vector3, type AnimationClip } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { beforeAll, describe, expect, it } from "vitest";
import { CHILD } from "./figure";
import { gaitClips, poser, rigOf, type Rig } from "./gait";
import { besideHand, inHand } from "./level/oneHand";
import { WORK, shouldersAt, toolOf, workAt, type Task, type WorkPose } from "./level/work";
import { CLIPS } from "./locomotion";
import { placeMade } from "./made/place";
import { reshape, shapeOf } from "./reshape";
import { bodyAtWork, handNow, handRound, handsAtWork } from "./workPose";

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
function pose(task: Task, t: number): WorkPose {
  rig.model.position.set(0, 0, 0);
  stand(0);
  parent.updateMatrixWorld(true);
  const p = workAt(task, t);
  bodyAtWork(rig.model, rig.bones, p, FOOTING);
  handsAtWork(rig.bones, p, FOOTING);
  parent.updateMatrixWorld(true);
  return p;
}
/** Every frame of `task` while she is all the way in it. */
function* frames(task: Task): Generator<{ t: number; p: WorkPose }> {
  for (let t = 0; t < WORK[task.how].s; t += STEP) {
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
      for (const s of SIDES) expect(at(`hand_${s}`).distanceTo(new Vector3(p.hands[s].wrist.x, p.hands[s].wrist.y, p.hands[s].wrist.z))).toBeLessThan(0.02);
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
    for (let t = 0; t < WORK[task.how].s; t += STEP) {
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
    for (let t = 0; t <= WORK[task.how].s; t += STEP) {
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
    for (const t of [0, WORK[task.how].s]) {
      pose(task, t);
      ["pelvis", "Head", "hand_l", "hand_r"].map(at).forEach((p, i) => expect(p.distanceTo(stood[i]!)).toBeLessThan(1e-3));
    }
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
