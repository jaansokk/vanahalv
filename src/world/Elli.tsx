import { useGLTF } from "@react-three/drei";
import { createPortal, useThree } from "@react-three/fiber";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import {
  type Object3D,
  AnimationAction,
  AnimationMixer,
  LoopOnce,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SkeletonHelper,
  SkinnedMesh,
  Vector3,
  type AnimationClip,
} from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import bodyUrl from "../../assets/elli/elli-body.glb?url";
import clipsUrl from "../../assets/elli/elli-clips.glb?url";
import hairUrl from "../../assets/elli/elli-hair-buns.glb?url";
import { CLIPS, STAND_IN_CLIP, playbackRate, standInPitch, stepMotion, type ClipName, type MotionState, type StandIn } from "../lib/locomotion";
import { LOOK, damp, lookAngles, lookRotation, pickTarget, type LookTarget, type Vec3 } from "../lib/look";
import { aimLimb, bendLeg, leanBone } from "../lib/pose";
import { bindToSkeleton, bonesByName, clipGroundSpeed } from "../lib/rig";
import { ELLI_ORDER, elliBody, glowCopy } from "./glow";

/** The base body is 1.77 m tall. Elli stands about 1.66 m. */
export const ELLI_SCALE = 0.94;

/** What the player controller tells the figure each frame. */
export interface ElliMotion {
  /** Measured horizontal speed in metres per second. */
  speed: number;
  grounded: boolean;
  jumped: boolean;
  airTime: number;
  /** The way the figure faces, in the slice's yaw convention. */
  facingYaw: number;
  /** Where the feet are, in world space. */
  position: Vec3;
  /**
   * What a level's traversal has her doing. A movement she has no clip for borrows one and lays a
   * stand-in pose over it. Standing by default, as in the regular game.
   */
  pose?: StandIn | "stand" | "wade";
  /** A dive's angle of travel above the level, in radians. */
  heading?: number;
  /** In a level, where her hands hold what she carries, in world space, or null with empty hands. */
  hold?: Vec3 | null;
  /** In a level, a point her right hand reaches towards as she acts on it, and how far, from 0 to 1. */
  reach?: { at: Vec3; weight: number } | null;
  /** In a level, a squat: how far her hips go down, in metres, with her feet kept where they stand, and how far she leans, in radians. */
  crouch?: { depth: number; lean: number } | null;
  /** In a level, a point to look at instead of the nearest target, as what she hesitates over. */
  look?: Vec3 | null;
}

export interface ElliHandle {
  update(dt: number, motion: ElliMotion): void;
  /** For the debug readout. */
  readonly clip: ClipName;
  readonly target: string | null;
}

interface ElliProps {
  targets: readonly LookTarget[];
  debug?: boolean;
  /**
   * In a level: she gets a glow of herself that shows through what hides her (./glow.ts), and writes
   * where her body is each frame, for whether she is concealed. The regular game has neither.
   */
  glow?: boolean;
}

/** The joints whose places stand for her body, for whether she is concealed: head, arms, hips, knees and feet. */
const BODY_JOINTS = ["Head", "upperarm_l", "upperarm_r", "lowerarm_l", "lowerarm_r", "hand_l", "hand_r", "thigh_l", "thigh_r", "calf_l", "calf_r", "foot_l", "foot_r", "ball_l", "ball_r"];
/** How far the top of her head, with her hair, is above her head's joint, in metres, along her neck. */
const CROWN = 0.2;

/**
 * Placeholder clothing, painted onto the bare base body by height in its rest pose: boots,
 * trousers, a coat with sleeves to the wrist, and bare hands and head. The colours are dark,
 * so the figure reads as a silhouette, like the other faceless figures. It has no face.
 */
function clothingMaterial(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ roughness: 0.85 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vRest;
const vec3 COAT = vec3(0.105, 0.078, 0.052);
const vec3 TROUSERS = vec3(0.032, 0.031, 0.036);
const vec3 BOOTS = vec3(0.018, 0.014, 0.012);
const vec3 SKIN = vec3(0.56, 0.46, 0.39);`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float e = 0.012;
vec3 cloth = mix(TROUSERS, COAT, smoothstep(0.80 - e, 0.80 + e, vRest.y));
cloth = mix(BOOTS, cloth, smoothstep(0.17 - e, 0.17 + e, vRest.y));
float skin = max(smoothstep(1.475 - e, 1.475 + e, vRest.y), smoothstep(0.645 - e, 0.645 + e, abs(vRest.x)));
diffuseColor.rgb = mix(cloth, SKIN, skin);`,
      );
  };
  m.customProgramCacheKey = () => "elli-clothing";
  return m;
}

const headPos = new Vector3();
const crown = new Vector3();
const UP = new Vector3(0, 1, 0);
const aim = new Vector3();
const bodyQ = new Quaternion();
/** Her hips' height above her feet, which a stand-in tips her about. */
const HIPS = 0.9;
const parentQ = new Quaternion();
const turn = new Quaternion();
const share = new Quaternion();
const IDENTITY = new Quaternion();
const shoulder = new Vector3();
const toward = new Vector3();
const GESTURE_LOOK = "@gesture";
const scaleNow = new Vector3();
const ahead = new Vector3();
const across = new Vector3();

/**
 * Aims an arm, upper then lower, towards the world point `at`, `amount` of the way: a stand-in pose
 * laid over the clip, for holding and reaching. The upper arm points a little below it, so the elbow
 * bends.
 */
function aimArm(bones: Map<string, Object3D>, side: "l" | "r", at: Vec3, amount: number, drop: number) {
  const upper = bones.get(`upperarm_${side}`);
  const lower = bones.get(`lowerarm_${side}`);
  const hand = bones.get(`hand_${side}`);
  if (!upper || !lower || !hand) return;
  upper.getWorldPosition(shoulder);
  toward.set(at.x - shoulder.x, at.y - drop - shoulder.y, at.z - shoulder.z);
  aimLimb(upper, lower, toward, amount);
  lower.getWorldPosition(shoulder);
  toward.set(at.x - shoulder.x, at.y - shoulder.y, at.z - shoulder.z);
  aimLimb(lower, hand, toward, amount);
}

export const Elli = forwardRef<ElliHandle, ElliProps>(function Elli({ targets, debug, glow = false }, ref) {
  const body = useGLTF(bodyUrl);
  const hairGltf = useGLTF(hairUrl);
  const { animations } = useGLTF(clipsUrl);

  const model = useMemo(() => {
    const m = clone(body.scene);
    m.traverse((o) => {
      const mesh = o as SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      mesh.material = clothingMaterial();
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // Skinned bounds don't follow the pose; the figure is always near the camera's target.
      mesh.frustumCulled = false;
    });
    return m;
  }, [body.scene]);
  const bones = useMemo(() => bonesByName(model), [model]);

  // Hair is a separate skinned part, rebound to the body's bones as clothing would be.
  useEffect(() => {
    const part = clone(hairGltf.scene);
    let mesh: SkinnedMesh | null = null;
    part.traverse((o) => {
      if ((o as SkinnedMesh).isSkinnedMesh) mesh = o as SkinnedMesh;
    });
    const bodyMesh = model.getObjectByProperty("isSkinnedMesh", true);
    if (!mesh || !bodyMesh?.parent) return;
    const hairMesh: SkinnedMesh = mesh;
    const missing = bindToSkeleton(hairMesh, bones);
    if (missing.length) console.warn("Hair bones missing from the body:", missing);
    const mat = hairMesh.material as MeshStandardMaterial;
    mat.roughness = 0.75;
    hairMesh.castShadow = true;
    hairMesh.frustumCulled = false;
    bodyMesh.parent.add(hairMesh);
    return () => {
      hairMesh.removeFromParent();
    };
  }, [hairGltf.scene, model, bones]);

  // In a level, a glow copy of her body and hair, drawn before them (./glow.ts). After the hair is
  // bound, so it has one too.
  useEffect(() => {
    if (!glow) return;
    const meshes: SkinnedMesh[] = [];
    model.traverse((o) => {
      if ((o as SkinnedMesh).isSkinnedMesh && !o.userData.glow) meshes.push(o as SkinnedMesh);
    });
    const copies = meshes.map((mesh) => {
      mesh.renderOrder = ELLI_ORDER;
      const copy = glowCopy(mesh);
      mesh.parent?.add(copy);
      return copy;
    });
    elliBody.figure = model;
    return () => {
      for (const copy of copies) copy.removeFromParent();
      for (const mesh of meshes) mesh.renderOrder = 0;
      if (elliBody.figure === model) {
        elliBody.figure = null;
        elliBody.points = [];
      }
    };
  }, [glow, hairGltf.scene, model, bones]);
  const joints = useMemo(() => BODY_JOINTS.flatMap((name) => bones.get(name) ?? []), [bones]);

  const mixer = useMemo(() => new AnimationMixer(model), [model]);
  const actions = useMemo(() => {
    const map = new Map<ClipName, AnimationAction>();
    for (const clip of animations as AnimationClip[]) {
      const action = mixer.clipAction(clip);
      if (clip.name === CLIPS.jumpStart || clip.name === CLIPS.jumpLand) {
        action.setLoop(LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      map.set(clip.name as ClipName, action);
    }
    return map;
  }, [animations, mixer]);

  // Each gait's own ground speed, measured on a spare copy, so playback can match the movement.
  const clipSpeed = useMemo(() => {
    const probe = clone(body.scene);
    const speeds = new Map<ClipName, number>();
    for (const name of [CLIPS.walk, CLIPS.run]) {
      const clip = (animations as AnimationClip[]).find((c) => c.name === name);
      if (clip) speeds.set(name, clipGroundSpeed(probe, clip) * ELLI_SCALE);
    }
    return speeds;
  }, [animations, body.scene]);

  const state = useRef<MotionState>({ clip: CLIPS.idle, time: 0 });
  const tip = useRef(0);
  // Where the model rests in its own frame, which a stand-in's tip adds to.
  const rest = useMemo(() => ({ x: model.position.x, y: model.position.y, z: model.position.z, rx: model.rotation.x }), [model]);
  const look = useRef({ id: null as string | null, yaw: 0, pitch: 0, weight: 0 });
  const marker = useRef<Mesh>(null);

  useEffect(() => {
    actions.get(CLIPS.idle)?.reset().play();
    return () => {
      mixer.stopAllAction();
    };
  }, [actions, mixer]);

  useImperativeHandle(
    ref,
    () => ({
      get clip() {
        return state.current.clip;
      },
      get target() {
        return look.current.weight > 0.05 ? look.current.id : null;
      },
      update(dt, m) {
        // Choose the clip and crossfade to it.
        const prev = state.current;
        const pose = m.pose ?? "stand";
        const standIn = pose === "stand" || pose === "wade" ? null : pose;
        const next = standIn ? { clip: STAND_IN_CLIP[standIn], time: STAND_IN_CLIP[standIn] === prev.clip ? prev.time + dt : 0 } : stepMotion(prev, m, dt);
        if (next.clip !== prev.clip) {
          const from = actions.get(prev.clip);
          const to = actions.get(next.clip);
          if (to) {
            const quick = next.clip === CLIPS.jumpStart || prev.clip === CLIPS.jumpLoop;
            to.reset().setEffectiveWeight(1).play();
            if (from) to.crossFadeFrom(from, quick ? 0.12 : 0.25, true);
          }
        }
        state.current = next;
        const action = actions.get(next.clip);
        if (action) action.timeScale = playbackRate(next.clip, m.speed, clipSpeed.get(next.clip));
        mixer.update(dt);

        // A stand-in, in a level's traversal only: tip her about her hips, and raise her arms
        // overhead or out to the sides.
        if (m.pose !== undefined) {
          tip.current = damp(tip.current, standInPitch(pose, m.heading), 8, dt);
          model.rotation.x = rest.rx + tip.current;
          model.position.set(rest.x, rest.y + HIPS * (1 - Math.cos(tip.current)), rest.z - HIPS * Math.sin(tip.current));
          model.updateMatrixWorld(true);
        }
        if (standIn) {
          model.getWorldQuaternion(bodyQ);
          for (const side of ["l", "r"] as const) {
            const upper = bones.get(`upperarm_${side}`);
            const lower = bones.get(`lowerarm_${side}`);
            const hand = bones.get(`hand_${side}`);
            if (!upper || !lower || !hand) continue;
            if (standIn === "slide") aim.set(side === "l" ? 1 : -1, -0.35, 0.2).applyQuaternion(bodyQ);
            else if (standIn === "swim" || standIn === "dive") aim.set(side === "l" ? 0.25 : -0.25, 1, 0.15).applyQuaternion(bodyQ);
            else aim.set(side === "l" ? 0.12 : -0.12, 1, 0.15).applyQuaternion(bodyQ).lerp(UP, 0.5);
            aimLimb(upper, lower, aim, 0.9);
            aimLimb(lower, hand, aim, 0.9);
          }
        }
        // In a level: a squat for something low, her hips lowered with her feet kept where they stand
        // and her knees forward, and a lean. A stand-in pose, until clips replace it.
        if (m.crouch && m.crouch.depth > 0 && !standIn) {
          // Where her feet stand, kept. Her hips tip forward a little, and her back the rest of the way.
          const sides = (["l", "r"] as const).flatMap((side) => {
            const [thigh, calf, foot] = ["thigh", "calf", "foot"].map((b) => bones.get(`${b}_${side}`));
            return thigh && calf && foot ? [{ thigh, calf, foot, ankle: foot.getWorldPosition(new Vector3()) }] : [];
          });
          ahead.set(Math.sin(m.facingYaw), 0, Math.cos(m.facingYaw));
          across.crossVectors(UP, ahead);
          const pelvis = bones.get("pelvis");
          if (pelvis) leanBone(pelvis, across, m.crouch.lean * 0.4);
          model.parent?.getWorldScale(scaleNow);
          model.position.y -= m.crouch.depth / (scaleNow.y || 1);
          model.updateMatrixWorld(true);
          for (const leg of sides) bendLeg(leg.thigh, leg.calf, leg.foot, leg.ankle, ahead);
          const spine = bones.get("spine_01");
          if (spine) leanBone(spine, across, m.crouch.lean * 0.6);
          model.updateMatrixWorld(true);
        }
        // In a level: both hands hold what she carries where it is, and her right hand reaches
        // towards what she acts on. Stand-in poses, until clips replace them.
        if (m.hold && (!standIn || standIn === "swim")) {
          aimArm(bones, "l", m.hold, 0.8, 0.35);
          aimArm(bones, "r", m.hold, 0.8, 0.35);
        }
        if (m.reach && m.reach.weight > 0) aimArm(bones, "r", m.reach.at, 0.9 * m.reach.weight, 0.1);

        // Look at the nearest target in range: a share of the turn for the chest, neck and head.
        model.updateMatrixWorld(true);
        const l = look.current;
        // A gesture's own point, as what she hesitates over, comes before the nearest target.
        const target = m.look ? { id: GESTURE_LOOK, position: m.look } : pickTarget(m.position, targets, l.id);
        const head = bones.get("Head");
        let goal = { yaw: 0, pitch: 0, weight: 0 };
        if (target && head) {
          head.getWorldPosition(headPos);
          goal = lookAngles(headPos, m.facingYaw, target.position);
          l.id = target.id;
        }
        l.weight = damp(l.weight, goal.weight, 4, dt);
        if (goal.weight > 0) {
          l.yaw = damp(l.yaw, goal.yaw, 5, dt);
          l.pitch = damp(l.pitch, goal.pitch, 5, dt);
        }
        if (l.weight < 0.002) {
          l.weight = 0;
          l.id = target?.id ?? null;
        } else {
          lookRotation(m.facingYaw, l.yaw, l.pitch, turn);
          for (const [name, part] of LOOK.chain) {
            const bone = bones.get(name);
            if (!bone?.parent) continue;
            bone.parent.getWorldQuaternion(parentQ);
            share.copy(IDENTITY).slerp(turn, part * l.weight);
            // world' = share · parent · local, so local' = parent⁻¹ · share · parent · local.
            bone.quaternion.premultiply(parentQ).premultiply(share).premultiply(parentQ.invert());
            bone.updateMatrixWorld(true);
          }
        }
        // In a level, where her body is now, posed: her joints, and the top of her head along her neck.
        if (glow) {
          const points = elliBody.points;
          joints.forEach((bone, i) => bone.getWorldPosition((points[i] ??= new Vector3())));
          const neck = bones.get("neck_01");
          if (head && neck) {
            head.getWorldPosition(headPos);
            neck.getWorldPosition(crown);
            crown.subVectors(headPos, crown).normalize().multiplyScalar(CROWN).add(headPos);
            (points[joints.length] ??= new Vector3()).copy(crown);
            points.length = joints.length + 1;
          } else points.length = joints.length;
        }
        if (marker.current) {
          marker.current.visible = !!target && l.weight > 0.05;
          if (target) marker.current.position.set(target.position.x, target.position.y, target.position.z);
        }
      },
    }),
    [actions, bones, clipSpeed, glow, joints, mixer, model, rest, targets],
  );

  // The debug helpers live in world space, outside the moving player body.
  const scene = useThree((s) => s.scene);
  const helper = useMemo(() => (debug ? new SkeletonHelper(model) : null), [debug, model]);

  return (
    <>
      <primitive object={model} scale={ELLI_SCALE} />
      {debug &&
        createPortal(
          <>
            {helper && <primitive object={helper} />}
            <DebugMarker ref={marker} />
          </>,
          scene,
        )}
    </>
  );
});

const DebugMarker = forwardRef<Mesh>(function DebugMarker(_, ref) {
  return (
    <mesh ref={ref} visible={false} renderOrder={10}>
      <sphereGeometry args={[0.06, 12, 8]} />
      <meshBasicMaterial color="#7cf" depthTest={false} transparent opacity={0.8} />
    </mesh>
  );
});

useGLTF.preload(bodyUrl);
useGLTF.preload(clipsUrl);
useGLTF.preload(hairUrl);
