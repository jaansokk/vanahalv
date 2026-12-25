// An animal's feet and spine as it turns, laid over its clip after the mixer has run. Its chest leads
// its hips and its head leads both. While it stands, each foot stays where it is planted, and steps
// to a new place once the body has come too far round over it: diagonal feet together, a hare's in
// hops, a beetle's three at a time. So nothing that stands on feet ever slides round. How far and how
// fast it turns is ./turning.ts's. Pure three.js, so it can be tested without a renderer.

import { Object3D, Quaternion, Vector3, type AnimationMixer } from "three";
import { bendLeg } from "./pose";
import { round } from "./turning";

/** The legs the library's animals have, from the joint that swings to the foot. Each packs' and kit's own names, without the side. */
const LEGS: readonly (readonly [top: string, knee: string, feet: readonly string[]])[] = [
  ["FrontUpperLeg", "FrontLowerLeg", ["IKFrontLeg"]],
  ["BackLeg", "BackUpperLeg", ["IKBackLeg"]],
  ["FrontUpLeg", "FrontLowLeg", ["FrontFoot"]],
  ["BackUpLeg", "BackLowLeg", ["BackFoot"]],
  ["Arm", "Forearm", ["Hoof", "Paw"]],
  ["Thigh", "Shin", ["HindHoof", "Foot"]],
  ["FThigh", "FShin", ["FFoot"]],
  ["MThigh", "MShin", ["MFoot"]],
  ["HThigh", "HShin", ["HFoot"]],
];

/** What bends: the trunk in front of the hips, and the neck with the head. */
const TRUNK = ["Torso", "Torso2", "Torso3", "Spine", "Chest"];
const NECK = ["Neck", "Neck1", "Neck2", "Neck3", "Nape", "Head"];

const UP = new Vector3(0, 1, 0);

/** How a step goes, by the length of the leg that takes it. */
const STEP = Object.freeze({
  /** How far a foot lets the body come over it before it steps. */
  reach: 0.2,
  /** How far off its place it may rest once the animal stands still. */
  rest: 0.03,
  /** How high it lifts, and from how high a foot is taken to be lifted by the clip itself. */
  lift: 0.16,
  own: 0.03,
  /** The longest and shortest step, in seconds, for a leg half a metre long. */
  slow: 0.3,
  quick: 0.13,
});

interface Leg {
  top: Object3D;
  knee: Object3D;
  foot: Object3D;
  /** The foot's place, carried by the shin. Some packs hang the foot apart from the leg. */
  end: Object3D;
  /** Whether the foot hangs from the leg. */
  hangs: boolean;
  length: number;
  /** Which feet may be in the air together. */
  group: number;
  /** Where the foot stands, and the way it points. */
  at: Vector3;
  yaw: number;
  /** Where the clip and the bend would have it, now and a frame ago. */
  home: Vector3;
  homeYaw: number;
  /** A step it is taking: from where, how far through, and how long. */
  step: { from: Vector3; yaw: number; t: number; seconds: number } | null;
  /** How high it is off the ground. */
  lift: number;
  /** How low the clip has it while it stands, above where the animal does, and whether the clip lifts it now, as a tit's idle does in a hop. */
  low: number;
  lifted: boolean;
  /** How far it still is from where the clip has it, once the animal walks off. */
  slack: Vector3;
}

/** What an animal does now, in degrees. */
export interface Carriage {
  /** The way its hips face in the world. */
  yaw: number;
  /** How far its chest is turned ahead of its hips, and its head looks from them. */
  bend: number;
  look: number;
  /** How far it leans into a turn on the wing, to its left when positive. */
  bank: number;
  /** Whether its clip carries it along, so its feet are the clip's. */
  walks: boolean;
}

/** What lays an animal's turning over its clips: its feet and spine here, or its lean on the wing (./banking.ts). */
export interface Carrier {
  /**
   * Takes the figure's clips on by `dt` seconds and lays the bend and the steps over their pose. It
   * takes off what it laid on last first: the mixer leaves alone a bone its clip holds still, so a
   * turn would add up there frame after frame.
   */
  carry(mixer: AnimationMixer, dt: number, how: Carriage): void;
}

export interface Footing extends Carrier {
  /** Where each foot stands now, for a check. */
  readonly feet: readonly { name: string; knee: string; at: Vector3; stands: boolean }[];
}

const DEG = Math.PI / 180;
const turnQ = new Quaternion();
const worldQ = new Quaternion();
const parentQ = new Quaternion();
const footQ = new Quaternion();
const a = new Vector3();
const b = new Vector3();
const c = new Vector3();
const forward = new Vector3();
const target = new Vector3();

/** Turns a bone about the world's upright axis, whatever its parent's turn. */
export function swivel(bone: Object3D, degrees: number): void {
  if (!bone.parent || Math.abs(degrees) < 1e-3) return;
  bone.parent.updateWorldMatrix(true, false);
  bone.getWorldQuaternion(worldQ);
  bone.parent.getWorldQuaternion(parentQ).invert();
  bone.quaternion.copy(parentQ.multiply(turnQ.setFromAxisAngle(UP, degrees * DEG).multiply(worldQ)));
}

/** The feet and spine of `model`, or null where it has no legs this knows. */
export function footingOf(model: Object3D): Footing | null {
  model.updateWorldMatrix(true, true);
  // The loader drops the dot from names such as Paw.L.
  const bone = (name: string, side = "") => model.getObjectByName(`${name}${side}`) ?? model.getObjectByName(`${name}.${side}`);
  const hops = bone("Paw", "L") !== undefined && bone("EarTip", "L") !== undefined;
  const legs: Leg[] = [];
  LEGS.forEach(([top, knee, feet]) => {
    ["L", "R"].forEach((side, i) => {
      const [t, k] = [bone(top, side), bone(knee, side)];
      const f = feet.map((n) => bone(n, side)).find((x) => x !== undefined);
      if (!t || !k || !f) return;
      const end = new Object3D();
      k.add(end);
      let hangs = false;
      for (let p = f.parent; p; p = p.parent) if (p === k) hangs = true;
      const length = t.getWorldPosition(a).distanceTo(k.getWorldPosition(b)) + b.distanceTo(f.getWorldPosition(c));
      // A front leg goes with the hind leg across from it, a beetle's middle one with the two across; a hare's two together.
      const front = ["FrontUpperLeg", "FrontUpLeg", "Arm", "FThigh", "HThigh"].includes(top) ? 0 : 1;
      legs.push({ top: t, knee: k, foot: f, end, hangs, length, group: hops ? front : (front + i) % 2, at: new Vector3(), yaw: 0, home: new Vector3(), homeYaw: 0, step: null, lift: 0, low: 0, lifted: false, slack: new Vector3() });
    });
  });
  if (legs.length < 2) return null;

  const trunk = TRUNK.map((n) => bone(n)).filter((x) => x !== undefined);
  const neck = NECK.map((n) => bone(n)).filter((x) => x !== undefined);
  // Which legs the chest carries round with it.
  const carried = legs.map((l) => {
    for (let p = l.top.parent; p; p = p.parent) if (trunk.includes(p)) return true;
    return false;
  });
  let planted = false;
  const speeds = legs.map(() => new Vector3());
  const needs = legs.map(() => 0);
  // The bones that carry its legs, the hips and, where the chest hangs apart from them, it too.
  const inside = (o: Object3D, all: readonly Object3D[]) => {
    for (let p = o.parent; p; p = p.parent) if (all.includes(p)) return true;
    return false;
  };
  const roots = [...new Set(legs.map((l) => l.top.parent!))].filter((o, _, all) => !inside(o, all));
  // What it lays a pose over, and how the clip has it.
  const laid = [...new Set([...roots, ...trunk, ...neck, ...legs.flatMap((l) => [l.top, l.knee, l.foot])])].map((o) => ({ o, turn: o.quaternion.clone(), at: o.position.clone() }));

  /** Bends a leg so its foot is at `to`, pointing `turned` degrees from where the clip has it. */
  const reachTo = (l: Leg, to: Vector3, turned: number) => {
    l.foot.getWorldQuaternion(worldQ);
    footQ.setFromAxisAngle(UP, turned * DEG).multiply(worldQ);
    // The knee keeps to the side it bends to.
    l.top.getWorldPosition(a);
    l.knee.getWorldPosition(b);
    c.copy(l.home).sub(a).normalize();
    forward.copy(b).sub(a);
    forward.addScaledVector(c, -forward.dot(c));
    if (forward.lengthSq() < 1e-8) forward.set(0, 0, 1).applyQuaternion(model.getWorldQuaternion(parentQ));
    forward.normalize();
    bendLeg(l.top, l.knee, l.end, to, forward);
    if (!l.foot.parent) return;
    if (!l.hangs) l.foot.position.copy(l.foot.parent.worldToLocal(a.copy(to)));
    l.foot.parent.getWorldQuaternion(parentQ).invert();
    l.foot.quaternion.copy(parentQ.multiply(footQ));
    l.foot.updateWorldMatrix(false, true);
  };

  return {
    feet: legs.map((l) => ({
      name: l.foot.name,
      knee: l.knee.name,
      at: l.at,
      get stands() {
        return planted && l.step === null && !l.lifted;
      },
    })),
    carry(mixer, dt, how) {
      for (const l of laid) {
        l.o.quaternion.copy(l.turn);
        l.o.position.copy(l.at);
      }
      mixer.update(dt);
      for (const l of laid) {
        l.turn.copy(l.o.quaternion);
        l.at.copy(l.o.position);
      }
      model.updateWorldMatrix(true, true);
      // Where the foot is on its leg, before the chest takes the leg round and leaves behind a foot that hangs apart from it.
      for (const l of legs) l.end.position.copy(l.knee.worldToLocal(l.foot.getWorldPosition(a)));
      for (const t of trunk) swivel(t, how.bend / trunk.length);
      const looks = trunk.length > 0 ? how.look - how.bend : how.look;
      for (const n of neck) swivel(n, looks / neck.length);
      model.updateWorldMatrix(true, true);
      if (how.walks) {
        // Off its feet and into the clip's own steps, over a moment.
        const k = Math.exp(-dt / 0.06);
        legs.forEach((l, i) => {
          if (planted) l.slack.copy(l.at).sub(l.home);
          l.slack.multiplyScalar(k);
          l.end.getWorldPosition(l.home);
          const apart = !l.hangs && carried[i] ? how.bend : 0;
          if (l.slack.lengthSq() < 1e-6 && apart === 0) return;
          reachTo(l, target.copy(l.home).add(l.slack), apart);
        });
        planted = false;
        return;
      }
      // Put somewhere else, it stands there at once.
      const afresh = !planted || legs.some((l) => l.end.getWorldPosition(a).distanceTo(l.at) > 2 * l.length);
      planted = true;
      const base = model.matrixWorld.elements[13]!;
      // While it steps round, its clip lifts no foot of its own: too few would be left on the ground.
      const busy = legs.some((l, i) => l.step !== null || needs[i]! > 1);
      legs.forEach((l, i) => {
        l.end.getWorldPosition(a);
        const v = speeds[i]!;
        if (afresh || dt <= 0) v.set(0, 0, 0);
        else v.lerp(b.copy(a).sub(l.home).divideScalar(dt).setY(0), 1 - Math.exp(-dt * 20));
        l.home.copy(a);
        l.homeYaw = how.yaw + (carried[i] ? how.bend : 0);
        l.low = afresh ? a.y - base : Math.min(l.low, a.y - base);
        const was = l.lifted;
        l.lifted = !afresh && !busy && a.y - base - l.low > STEP.own * l.length;
        // It comes down as from the middle of a step.
        if (was && !l.lifted && busy && !l.step) l.step = { from: l.at.clone(), yaw: l.yaw, t: 0.5, seconds: STEP.quick * Math.sqrt(l.length / 0.5) * 2 };
        if (l.lifted) {
          const k = 1 - Math.exp(-dt / 0.03);
          l.at.lerp(a, k);
          l.yaw += round(l.yaw, l.homeYaw) * k;
        }
        if (!afresh) return;
        l.at.copy(a);
        l.yaw = l.homeYaw;
        l.step = null;
      });
      // Whose turn it is: the group in the air, or the one whose foot is furthest behind.
      const behind = (l: Leg, i: number) => {
        if (l.lifted) return 0;
        const far = Math.hypot(l.home.x - l.at.x, l.home.z - l.at.z) / l.length;
        const askew = Math.abs(round(l.yaw, l.homeYaw));
        const still = speeds[i]!.length() < 0.02 * l.length;
        return Math.max(far / (still ? STEP.rest : STEP.reach), askew / (still ? 4 : 22));
      };
      const up = legs.find((l) => l.step !== null);
      let most = 0;
      legs.forEach((l, i) => {
        needs[i] = behind(l, i);
        if (needs[i]! > needs[most]!) most = i;
      });
      const turn = up ? up.group : legs[most]!.group;
      const started = up ? up.step!.t < 0.35 : true;
      let sinks = 0;
      legs.forEach((l, i) => {
        if (l.step === null && l.group === turn && started && needs[i]! > (up || i === most ? 1 : 0.6) && needs[most]! > 1) {
          const size = Math.sqrt(l.length / 0.5);
          const speed = speeds[i]!.length();
          const seconds = Math.min(STEP.slow * size, Math.max(STEP.quick * size, speed > 1e-3 ? (1.5 * STEP.reach * l.length) / speed : Infinity));
          l.step = { from: l.at.clone(), yaw: l.yaw, t: 0, seconds };
        }
        const s = l.step;
        l.lift = 0;
        if (s) {
          s.t = Math.min(1, s.t + dt / s.seconds);
          // To where its place will be halfway through its next stand.
          target.copy(speeds[i]!).multiplyScalar(s.seconds * (1 - s.t) + s.seconds * 0.5).clampLength(0, STEP.reach * l.length).add(l.home);
          const k = s.t * s.t * (3 - 2 * s.t);
          l.at.lerpVectors(s.from, target, k);
          l.yaw = s.yaw + round(s.yaw, l.homeYaw) * k;
          l.lift = Math.sin(Math.PI * s.t) * STEP.lift * l.length * Math.min(1, 0.35 + s.from.distanceTo(target) / (STEP.reach * l.length));
          if (s.t >= 1) l.step = null;
        }
        l.at.y = l.lifted ? l.home.y : base + l.low;
        // How much lower its hip has to be for it to reach that far.
        l.top.getWorldPosition(a);
        const long = a.distanceTo(l.knee.getWorldPosition(b)) + b.distanceTo(l.home) - 1e-4;
        const out = Math.hypot(l.at.x - a.x, l.at.z - a.z);
        sinks = Math.max(sinks, a.y - l.at.y - l.lift - Math.sqrt(Math.max(0, long * long - out * out)));
      });
      if (sinks > 1e-4) {
        for (const o of roots) o.position.copy(o.parent!.worldToLocal(o.getWorldPosition(a).setY(a.y - sinks)));
        model.updateWorldMatrix(true, true);
      }
      legs.forEach((l, i) => {
        const turned = l.yaw - l.homeYaw + (!l.hangs && carried[i] ? how.bend : 0);
        // As the clip has it.
        if (sinks <= 1e-4 && l.lift === 0 && Math.abs(l.at.y - l.home.y) < 1e-4 && Math.hypot(l.at.x - l.home.x, l.at.z - l.home.z) < 1e-5 && Math.abs(turned) < 0.01) return;
        reachTo(l, target.set(l.at.x, l.at.y + l.lift, l.at.z), turned);
      });
    },
  };
}
