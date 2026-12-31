import { useGLTF } from "@react-three/drei";
import { createPortal, useThree } from "@react-three/fiber";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import {
  type BufferGeometry,
  type Object3D,
  AnimationAction,
  AnimationMixer,
  Color,
  DoubleSide,
  LoopOnce,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SkeletonHelper,
  SkinnedMesh,
  Vector3,
  Vector4,
  type AnimationClip,
} from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import bodyUrl from "../../assets/elli/elli-body.glb?url";
import clipsUrl from "../../assets/elli/elli-clips.glb?url";
import hairUrl from "../../assets/elli/elli-hair-buns.glb?url";
import type { Palm } from "../lib/level/gesture";
import type { SeatDef } from "../lib/level/contract";
import { BESIDE, besideHand } from "../lib/level/oneHand";
import type { Hanging } from "../lib/level/onArm";
import type { WorkPose } from "../lib/level/work";
import { legsOf, skirt as hungSkirt, type Gather } from "../lib/drape";
import { figureOf, type FigureId, type Weight } from "../lib/figure";
import { gaitClips } from "../lib/gait";
import { cutGown, type Pattern } from "../lib/gown";
import { restOf } from "../lib/limbs";
import { CLIPS, STAND_IN_CLIP, playbackRate, standInPitch, stepMotion, swimStretch, type ClipName, type MotionState, type StandIn } from "../lib/locomotion";
import { LOOK, damp, lookAngles, lookRotation, pickTarget, type LookTarget, type Vec3 } from "../lib/look";
import { GOWN, PAINT, booted, type Paint } from "../lib/outfit";
import { aimLimb, bendLeg, layHand, leanBone } from "../lib/pose";
import { GROWN_SCALE, applyReshape, reshape, shapeOf } from "../lib/reshape";
import { bindToSkeleton, bonesByName, clipGroundSpeed } from "../lib/rig";
import { childBody } from "../lib/sculpt";
import { sleeves } from "../lib/sleeves";
import { GLIDE_POSE, bodyGliding, shortSteps } from "../lib/icePose";
import { SLIDE_POSE, bodyOnSlide } from "../lib/slidePose";
import { ADULT, sized } from "../lib/traversal/body";
import { ICE } from "../lib/traversal/ice";
import { WELLIES, bootTop, wellies } from "../lib/wellies";
import { LEFT_ARM, armWithBasket, armsNow, bodyAtWork, handRound, handsAtWork, hemInHands } from "../lib/workPose";
import { ELLI_ORDER, elliBody, glowCopy } from "./glow";
import { hangOnArm, type Basket } from "./hangOnArm";

/** What the player controller tells the figure each frame. */
export interface ElliMotion {
  /** Measured horizontal speed in metres per second. */
  speed: number;
  /** In a level, whether she steps backwards. */
  backs?: boolean;
  /** In a level, whether she goes on short steps, as on ice. */
  short?: boolean;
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
  /** In a level, where each hand holds what she carries, on its sides, where that isn't her hold itself: for a body smaller than the grown Elli's, as hers is. */
  grips?: { l: Vec3; r: Vec3 } | null;
  /** In a level, a tool she carries by her side in her right hand, and how far she lifts it as she hesitates over it (../lib/level/oneHand.ts): it goes with that hand, wherever this puts it. */
  beside?: { lift: number } | null;
  /** In a level, the basket that hangs from her left elbow (../lib/level/onArm.ts): that arm is raised for it wherever nothing else needs it. */
  basket?: Basket | null;
  /** In a level, how her hands lie under a book she holds open at `grips`. */
  palms?: { l: Palm; r: Palm } | null;
  /** In a level, while she hangs or pulls up: how her hands hold on, and how her body goes with them. */
  grip?: Grip | null;
  /** In a level, while she slides: how steep the slope is under her, in radians. */
  slope?: number;
  /** In a level, while she swims: how far the water ahead of her middle is clear of a bank or a wall, in metres. */
  room?: number;
  /** In a level, how far her heels are up as she stands on her toes, in metres. */
  toes?: number;
  /** In a level, a point her right hand reaches towards as she acts on it, and how far, from 0 to 1. */
  reach?: { at: Vec3; weight: number } | null;
  /** In a level, a squat: how far her hips go down, in metres, with her feet kept where they stand, and how far she leans, in radians. */
  crouch?: { depth: number; lean: number } | null;
  /** In a level, how she stands and holds on as she strikes, heaves or bores (../lib/level/work.ts), or sits (../lib/level/sitting.ts). */
  work?: WorkPose | null;
  /** In a level, what she sits on, which her nightgown lies on. */
  seat?: SeatDef | null;
  /** In a level, a point to look at instead of the nearest target, as what she hesitates over. */
  look?: Vec3 | null;
}

/** A swing as it is drawn (`Grip.swing`). */
interface Swung {
  ahead: number;
  side: number;
  legsAhead: number;
  legsSide: number;
  drop: number;
  fold: number;
}

/** What she hangs from, as she is drawn on it. Lengths are in metres and angles in radians. */
export interface Grip {
  /** The point of the edge between her hands, a ledge's or the top of a bough's on her side, which they go over. */
  at: Vec3;
  /** How far the top goes on past that edge, in metres. */
  deep: number;
  /** Whether there is a face below the edge, which she hangs against, as a ledge's. */
  face: boolean;
  /** How firmly her hands are on it, from 1 down to 0 as she lets go of it to step in over the top. */
  weight: number;
  /** The way she faces on it, a unit direction on the ground. */
  facing: { x: number; z: number };
  /** The point of the edge so far to her right of `at`, round a corner where it has one. */
  point: (offset: number) => Vec3;
  /** How far to her right of its place beside her shoulder each hand is, and how high off the hold. */
  hands: { l: { along: number; up: number }; r: { along: number; up: number } };
  /** How far to her right of where the rules have her she hangs, her weight on one hand. */
  along: number;
  /**
   * How she swings from her hands: her body and her legs, each from straight down, towards what she
   * faces and to her right, how far above her arms' length she is, and how far her knees are folded,
   * her feet against a wall.
   */
  swing: Swung;
  /** How far she heaves herself up where there is no way up, from 0 to 1. */
  heave: number;
}

/** One moment of one clip, to hold her at: `at` is how far through the clip, from 0 at its start to 1 at its end. */
export interface Still {
  clip: ClipName;
  at: number;
}

export interface ElliHandle {
  update(dt: number, motion: ElliMotion): void;
  /** For the debug readout. */
  readonly clip: ClipName;
  readonly target: string | null;
  /** Her bones by their names, for what hangs from one. */
  readonly bones: ReadonlyMap<string, Object3D>;
}

interface ElliProps {
  targets: readonly LookTarget[];
  debug?: boolean;
  /**
   * In a level: she gets a glow of herself that shows through what hides her (./glow.ts), and writes
   * where her body is each frame, for whether she is concealed. The regular game has neither.
   */
  glow?: boolean;
  /** Who is drawn: Elli, the child, unless a scene or the line-up page asks for the grown Elli (../lib/figure.ts). The player is always the child. */
  who?: FigureId;
  /** The line-up page's only: the child at the slight build in place of hers, and with the kit's clips in place of her own. */
  weight?: Weight;
  kit?: boolean;
  /**
   * Holds her at one moment of a clip, for a still of her motion (../lib/strip.ts): each `update`
   * sets that pose again and nothing plays. A line-up's only: the game never passes it.
   */
  still?: Still;
}

/** The joints whose places stand for her body, for whether she is concealed: head, arms, hips, knees and feet. */
const BODY_JOINTS = ["Head", "upperarm_l", "upperarm_r", "lowerarm_l", "lowerarm_r", "hand_l", "hand_r", "thigh_l", "thigh_r", "calf_l", "calf_r", "foot_l", "foot_r", "ball_l", "ball_r"];
/** How far the top of the grown Elli's head, with her hair, is above her head's joint, in metres, along her neck. */
const CROWN = 0.2;

/** The child's hair's colour, which its own texture is darkened by: dark brown, near black in a dim scene. A trial value. */
const HAIR = new Color().setRGB(0.2, 0.15, 0.115);

/** A clothing material with the colours and lines it paints by, which `paint` changes in place. */
interface Clothing {
  material: MeshStandardMaterial;
  paint(to: Paint): void;
}

/**
 * Placeholder clothing, painted onto the bare base body by height in its rest pose: boots,
 * what covers her legs, a top with sleeves to the wrist, and bare hands and head (../lib/outfit.ts).
 * The dark outfit reads as a silhouette, like the other faceless figures. It has no face. Her cuffs
 * are painted by how far a point is from her middle, which is along her arm on a body modelled with
 * its arms straight out.
 */
function clothingMaterial(): Clothing {
  const m = new MeshStandardMaterial({ roughness: 0.85 });
  const uniforms = {
    uTop: { value: new Color() },
    uLegs: { value: new Color() },
    uBoots: { value: new Color() },
    uSkin: { value: new Color() },
    /** The waist, the top of her boots, her neck and her wrists. */
    uLines: { value: new Vector4() },
    /** How far from her middle her neckline reaches. */
    uNeck: { value: 1e3 },
    /** Nothing of her is drawn below this height in her rest pose: her feet, inside real boots. */
    uHidden: { value: -1e3 },
  };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vRest;
uniform vec3 uTop;
uniform vec3 uLegs;
uniform vec3 uBoots;
uniform vec3 uSkin;
uniform vec4 uLines;
uniform float uNeck;
uniform float uHidden;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
if (vRest.y < uHidden) discard;
float e = 0.012;
vec3 cloth = mix(uLegs, uTop, smoothstep(uLines.x - e, uLines.x + e, vRest.y));
cloth = mix(uBoots, cloth, smoothstep(uLines.y - e, uLines.y + e, vRest.y));
float reach = abs(vRest.x);
float bare = smoothstep(uLines.z - e, uLines.z + e, vRest.y) * (1.0 - smoothstep(uNeck - e, uNeck + e, reach));
float skin = max(bare, smoothstep(uLines.w - e, uLines.w + e, reach));
diffuseColor.rgb = mix(cloth, uSkin, skin);`,
      );
  };
  m.customProgramCacheKey = () => "elli-clothing";
  return {
    material: m,
    paint(to) {
      uniforms.uTop.value.setRGB(...to.top);
      uniforms.uLegs.value.setRGB(...to.legs);
      uniforms.uBoots.value.setRGB(...to.boots);
      uniforms.uSkin.value.setRGB(...to.skin);
      uniforms.uLines.value.set(to.waist, to.bootTop, to.neck, to.wrist);
      uniforms.uNeck.value = to.neckWide ?? 1e3;
      uniforms.uHidden.value = to.hidden ?? -1e3;
    },
  };
}

/** The body's mesh with a child's lines (../lib/sculpt.ts), made once for each mesh and `shape`, the build, it is made from. `mesh` stands at rest, reshaped. */
const CHILD_MESH = new WeakMap<BufferGeometry, Map<string, BufferGeometry>>();
function childMesh(mesh: SkinnedMesh, shape: string): BufferGeometry {
  const made = CHILD_MESH.get(mesh.geometry) ?? new Map<string, BufferGeometry>();
  CHILD_MESH.set(mesh.geometry, made);
  let child = made.get(shape);
  if (!child) made.set(shape, (child = childBody(mesh)));
  return child;
}

/** What she wears over her painted body: its meshes, hung beside her body's, and what places the cloth for a pose, where cloth is placed. */
interface Worn {
  meshes: Mesh[];
  hang?: (seat?: SeatDef | null, gathered?: Gather | null) => void;
}

/** The nightgown's cloth: seen from both sides, since a skirt and a sleeve are open at their ends. */
function gownCloth(): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: new Color().setRGB(...GOWN), roughness: 0.9, side: DoubleSide });
}

/** Makes a mesh one of her clothes: it is drawn and lit with her, and glows with her in a level. */
function wear<T extends Mesh>(mesh: T, name: string): T {
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // Like her body's, its bounds don't follow the pose.
  mesh.frustumCulled = false;
  mesh.userData.worn = true;
  return mesh;
}

/** The body as it stands at rest: what holds a point there, by bone, and the nightgown cut to it (../lib/gown.ts). */
interface AtRest {
  rest: ReturnType<typeof restOf>;
  pattern: Pattern | null;
}

/**
 * The nightgown: cloth that hangs from her shoulders and is pushed out by her legs, placed afresh
 * for each pose (../lib/drape.ts), loose sleeves to the `wrist` her painted ones end at
 * (../lib/sleeves.ts), and wellington boots (../lib/wellies.ts).
 */
function nightgown(bodyMesh: SkinnedMesh, { rest, pattern }: AtRest, wrist: number): Worn | null {
  const boots = wellies(bodyMesh);
  const cloth = pattern && hungSkirt(bodyMesh, { pattern, rest, limbs: [...legsOf(bodyMesh, !boots), ...(boots?.limbs ?? [])] });
  if (!cloth) return null;
  // Its points are placed in the body mesh's own space, so it stands where that mesh does.
  const skirt = wear(new Mesh(cloth.geometry, gownCloth()), "gown");
  skirt.position.copy(bodyMesh.position);
  skirt.quaternion.copy(bodyMesh.quaternion);
  skirt.scale.copy(bodyMesh.scale);
  const meshes: Mesh[] = [skirt];
  const skinned = (geometry: BufferGeometry, material: MeshStandardMaterial, name: string) => {
    const mesh = wear(new SkinnedMesh(geometry, material), name);
    mesh.bind(bodyMesh.skeleton, bodyMesh.bindMatrix);
    meshes.push(mesh);
  };
  const arms = sleeves(bodyMesh, wrist);
  if (arms) skinned(arms.geometry, gownCloth(), "sleeves");
  // Rubber, in the colours its points carry: the boot, its sole and its dark inside.
  if (boots) skinned(boots.geometry, new MeshStandardMaterial({ vertexColors: true, roughness: WELLIES.roughness }), "wellies");
  return { meshes, hang: cloth.hang };
}

const headPos = new Vector3();
const crown = new Vector3();
const UP = new Vector3(0, 1, 0);
const aim = new Vector3();
const bodyQ = new Quaternion();
/** The grown Elli's hips' height above her feet, which a stand-in tips her about. */
const HIPS = 0.9;
/** How far below what she holds or reaches for her upper arm points, so her elbow bends: the grown Elli's, in metres. */
const HOLD_DROP = 0.35;
const REACH_DROP = 0.1;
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
const elbow = new Vector3();
const handSpot = new Vector3();
const lying = new Vector3();
const outward = new Vector3();
const point = new Vector3();
const facing = new Vector3();
const loose = new Quaternion();
const DOWN = new Vector3(0, -1, 0);
const before = [new Quaternion(), new Quaternion(), new Quaternion()];
/** How far short of straight an arm stays as it reaches for a hold, so its elbow keeps a bend. */
const ARM_STRAIGHT = 0.98;
/** How far out to a side a hand is from its shoulder at most as she hangs, of her arm's length: beyond it, she couldn't hang from it. A trial value. */
const ARM_OUT = 0.8;
/** How fast she follows her place on a hold, and comes back from it as she lets go, each second. A trial value. */
const HOLD_EASE = 14;
/**
 * How long she takes to her place on a hold from where she caught it, in seconds: her arms up to it,
 * to its side, as she tips into her swing, and up. Aside comes before up, so she doesn't come up
 * through a bough. Her hands come up `out` from its edge, the grown Elli's, `sized`, and are on it
 * after `over`. Trial values.
 */
const CATCHING = { arms: 0.18, aside: 0.18, up: 0.33, over: 0.26, out: 0.24 } as const;
/**
 * How far from the edge she holds the joint of her head hangs, the grown Elli's, `sized`: as far as her
 * hair reaches round it, 0.153 m for her, and a little, so that no turn of her head takes a bun into
 * what she hangs from. A trial value.
 */
const HANG_CLEAR = 0.24;
/** How far she hangs from her shoulders, which come up beside her ears, the grown Elli's, `sized`, and how far her head goes back between her arms, in radians. Trial values. */
const SHRUG = 0.05;
const HEAD_BACK = 0.3;
/** Where her wrist is as her hand lies over an edge: how far out from it and how far above its top, the grown Elli's, `sized`, with the thickness of her arm and her palm between. Trial values. */
const WRIST = { out: 0.05, up: 0.06 } as const;
/** How steeply her palm comes down from there to the top: how far for each metre ahead. A trial value. */
const PALM_DOWN = 0.35;
/** How fast she comes back under a bough from its side once she lets go, each second: slowly enough that she has dropped below it by then. A trial value. */
const LET_GO = 5;
const FINGERS = ["index", "middle", "ring", "pinky"] as const;
/** How fast her steps shorten as she comes onto ice, and lengthen again, each second. A trial value. */
const ICE_EASE = 10;
const gaits = (clip: ClipName) => clip === CLIPS.walk || clip === CLIPS.run;
/** How far her legs hang straight down from a ledge, of the way from the borrowed clip's bent knees. A trial value. */
const HANG_LEGS = 0.85;
/** How fast her arm follows its swing with a tool in her hand, each second: heavy, it comes a little after. A trial value. */
const BESIDE_EASE = 9;
/** How long her arm takes up to a basket that hangs from it once she is on her feet, and down again as she swims, slides or hangs, in seconds. A trial value. */
const BEARS_EASE = 0.3;
/**
 * How much of a swing away from what she holds her arms make, and not the rest of her about her
 * shoulders. Swinging in under it is all about her shoulders: her arms are over its edge, which stops
 * them, and her head stays on her side of it. A trial value.
 */
const ARMS_SWING = 0.5;

/** How high she heaves herself where there is no way up, the grown Elli's, `sized`. A trial value. */
const HEAVE = 0.12;
/** How much of what her legs lag behind her body her knees bend as well, where they bend that way. A trial value. */
const KNEES = 0.7;
/** How much further than her hips her knees bend as she folds against a wall, so that her feet stay by it. A trial value. */
const FOLD_KNEES = 1.7;
const SWUNG = ["ahead", "side", "legsAhead", "legsSide", "drop", "fold"] as const;
const pivot = new Vector3();
const toRight = new Vector3();
const toFace = new Vector3();
const axis = new Vector3();
const swingQ = new Quaternion();
const sideQ = new Quaternion();
const frameQ = new Quaternion();

/** Turns `model` by `by`, a turn in world space, about the world point `about`. */
function turnedAbout(model: Object3D, about: Vector3, by: Quaternion): void {
  if (!model.parent) return;
  model.getWorldPosition(point).sub(about).applyQuaternion(by).add(about);
  model.getWorldQuaternion(parentQ).premultiply(by);
  model.position.copy(model.parent.worldToLocal(point));
  model.quaternion.copy(model.parent.getWorldQuaternion(frameQ).invert().multiply(parentQ));
  model.updateMatrixWorld(true);
}

/** Swings `model` about her hands at `about` and about her shoulders (`ARMS_SWING`), and her legs, which lag behind her, about her hips and knees. */
function swingAbout(model: Object3D, bones: Map<string, Object3D>, about: Vector3, s: Swung & { facing: { x: number; z: number } }): void {
  if (!SWUNG.some((part) => part !== "drop" && s[part] !== 0)) return;
  toFace.set(s.facing.x, 0, s.facing.z);
  toRight.set(-s.facing.z, 0, s.facing.x);
  const arms = Math.min(0, s.ahead) * ARMS_SWING;
  swingQ.setFromAxisAngle(axis.crossVectors(DOWN, toFace), arms);
  turnedAbout(model, about, swingQ.premultiply(sideQ.setFromAxisAngle(axis.crossVectors(DOWN, toRight), s.side)));
  const [left, right] = [bones.get("upperarm_l"), bones.get("upperarm_r")];
  if (left && right) {
    left.getWorldPosition(shoulder).add(right.getWorldPosition(toward)).multiplyScalar(0.5);
    turnedAbout(model, shoulder, swingQ.setFromAxisAngle(axis.crossVectors(DOWN, toFace), s.ahead - arms));
  }
  for (const side of ["l", "r"] as const) {
    const [thigh, calf] = [bones.get(`thigh_${side}`), bones.get(`calf_${side}`)];
    if (!thigh || !calf) continue;
    leanBone(thigh, axis.crossVectors(DOWN, toRight), s.legsSide - s.side);
    leanBone(thigh, axis.crossVectors(DOWN, toFace), s.legsAhead - s.ahead + s.fold);
    leanBone(calf, axis.crossVectors(DOWN, toFace), Math.min(0, s.legsAhead - s.ahead) * KNEES - s.fold * FOLD_KNEES);
  }
}

/** Brings both shoulders up by `by` metres, as far as they go, while the rest of her stays. */
function shrug(bones: Map<string, Object3D>, across: Vector3, by: number): void {
  for (const side of ["l", "r"] as const) {
    const [collar, arm] = [bones.get(`clavicle_${side}`), bones.get(`upperarm_${side}`)];
    if (!collar || !arm) continue;
    const long = collar.getWorldPosition(shoulder).distanceTo(arm.getWorldPosition(toward));
    axis.copy(across).multiplyScalar(side === "l" ? 1 : -1).cross(UP);
    leanBone(collar, axis, Math.asin(Math.min(0.5, by / Math.max(long, 1e-3))));
  }
}

/** From 0 to 1 as `u` goes there, slowly at either end. */
const ease = (u: number) => {
  const k = Math.min(1, Math.max(0, u));
  return k * k * (3 - 2 * k);
};

/** Draws `model` further by `by`, in world space. */
function moved(model: Object3D, by: Vector3): void {
  if (!model.parent || by.lengthSq() < 1e-10) return;
  model.position.copy(model.parent.worldToLocal(model.getWorldPosition(point).add(by)));
  model.updateMatrixWorld(true);
}

/** Draws `model` `forward` metres along `ahead` and `up` metres higher than where it stands, in world space. */
function drawnAt(model: Object3D, ahead: Vector3, forward: number, up: number): void {
  if (!model.parent || (forward === 0 && up === 0)) return;
  model.getWorldPosition(point).addScaledVector(ahead, forward);
  point.y += up;
  model.position.copy(model.parent.worldToLocal(point));
  model.updateMatrixWorld(true);
}

/** An arm's three joints, or null where the rig lacks one. */
function armOf(bones: Map<string, Object3D>, side: "l" | "r") {
  const upper = bones.get(`upperarm_${side}`);
  const lower = bones.get(`lowerarm_${side}`);
  const hand = bones.get(`hand_${side}`);
  return upper && lower && hand ? { upper, lower, hand } : null;
}

/**
 * Puts a hand at the world point `to`, bending the elbow towards `bend`, `amount` of the way from
 * the pose the arm has: a stand-in for holding something by its side, or an edge she hangs from.
 * Where her arm doesn't reach, it points straight at it. `lay` then lays her hand.
 */
function placeHand(bones: Map<string, Object3D>, side: "l" | "r", to: Vector3, bend: Vector3, amount: number, lay?: (hand: Object3D) => void) {
  const arm = armOf(bones, side);
  if (!arm || amount <= 0) return;
  const parts = [arm.upper, arm.lower, arm.hand];
  parts.forEach((b, i) => before[i]!.copy(b.quaternion));
  bendLeg(arm.upper, arm.lower, arm.hand, to, bend);
  lay?.(arm.hand);
  if (amount < 1) parts.forEach((b, i) => b.quaternion.slerpQuaternions(before[i]!, b.quaternion.clone(), amount));
  arm.upper.updateWorldMatrix(false, true);
}

/** Lays a hand flat under a book she holds open: her palm and fingers against the board, and her thumb round its edge. */
function layUnder(bones: Map<string, Object3D>, side: "l" | "r", hand: Object3D, held: Palm) {
  const bone = (name: string) => bones.get(`${name}_${side}`);
  const [middle, first, little] = [bone("middle_01"), bone("index_01"), bone("pinky_01")];
  if (!middle || !first || !little) return;
  const along = lying.set(held.along.x, held.along.y, held.along.z);
  loose.copy(hand.quaternion);
  // With her fingers ahead and her little finger inwards, her palm is up.
  layHand(hand, middle, first, little, along, outward.set(-held.out.x, -held.out.y, -held.out.z));
  hand.quaternion.slerpQuaternions(loose, hand.quaternion.clone(), held.weight);
  hand.updateWorldMatrix(false, true);
  const aim = (name: string, way: (joint: number) => Vector3) => {
    for (let i = 1; i <= 3; i++) {
      const [joint, next] = [bone(`${name}_0${i}`), bone(i < 3 ? `${name}_0${i + 1}` : `${name}_04_leaf`)];
      if (joint && next) aimLimb(joint, next, way(i), held.weight);
    }
  };
  for (const finger of FINGERS) aim(finger, () => along);
  // Out from under it, up past the pages, and in over them.
  aim("thumb", (i) => point.set(held.along.x, held.along.y, held.along.z).multiplyScalar(0.5).addScaledVector(facing.set(held.up.x, held.up.y, held.up.z), [0.5, 1.2, 1][i - 1]!).addScaledVector(outward, [-1, -0.1, 0.8][i - 1]!));
}

/**
 * Lays a hand over the edge she hangs from: its palm down from her wrist to the top, and her fingers
 * flat on it, or bent down over the far side of a bough no deeper than they are long.
 */
function layOver(bones: Map<string, Object3D>, side: "l" | "r", hand: Object3D, held: Grip) {
  const bone = (name: string) => bones.get(`${name}_${side}`);
  const [middle, first, little] = [bone("middle_01"), bone("index_01"), bone("pinky_01")];
  if (!middle || !first || !little) return;
  const palm = lying.set(held.facing.x, -PALM_DOWN, held.facing.z);
  layHand(hand, middle, first, little, palm, outward.set(-held.facing.z, 0, held.facing.x).multiplyScalar(side === "l" ? -1 : 1));
  for (const finger of FINGERS) {
    const chain = [bone(`${finger}_01`), bone(`${finger}_02`), bone(`${finger}_03`), bone(`${finger}_04_leaf`)];
    for (let i = 0; i < 3; i++) {
      const [joint, next] = [chain[i], chain[i + 1]];
      if (!joint || !next) break;
      joint.getWorldPosition(point);
      const past = (point.x - held.at.x) * held.facing.x + (point.z - held.at.z) * held.facing.z > held.deep;
      aimLimb(joint, next, past ? DOWN : lying.set(held.facing.x, 0, held.facing.z), held.weight);
    }
  }
}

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

export const Elli = forwardRef<ElliHandle, ElliProps>(function Elli({ targets, debug, glow = false, who = "child", weight = "fuller", kit = false, still }, ref) {
  const body = useGLTF(bodyUrl);
  const hairGltf = useGLTF(hairUrl);
  const { animations } = useGLTF(clipsUrl);
  // Who is drawn and what she wears: the child in her nightgown, or the grown Elli in her dark clothes.
  const figure = figureOf(who);
  const outfit = figure.outfit;

  const clothing = useMemo(() => clothingMaterial(), []);

  // The body: the grown one, reshaped into the child's with her own proportions (../lib/reshape.ts).
  const { model, plan } = useMemo(() => {
    const shape = shapeOf(figure.id, weight);
    const m = clone(body.scene);
    const made = reshape(m, figure.height, shape);
    m.traverse((o) => {
      const mesh = o as SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      if (shape) mesh.geometry = childMesh(mesh, weight);
      mesh.material = clothing.material;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // Skinned bounds don't follow the pose; the figure is always near the camera's target.
      mesh.frustumCulled = false;
    });
    return { model: m, plan: made };
  }, [body.scene, clothing, figure, weight]);
  const bones = useMemo(() => bonesByName(model), [model]);
  // Her clothes' paint. With the nightgown she wears real boots, so none are painted and her feet
  // inside them are not drawn.
  useEffect(() => {
    const bodyMesh = model.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh | undefined;
    const top = outfit === "nightgown" && bodyMesh ? bootTop(bodyMesh) : null;
    clothing.paint(top === null ? PAINT[outfit] : booted(PAINT[outfit], top - WELLIES.hidden));
  }, [clothing, model, outfit]);
  // The clips, with her hips at the height her legs reach from, and the child's own idle, walk, run and jumps (../lib/gait.ts).
  const clips = useMemo(() => gaitClips(animations as AnimationClip[], plan, body.scene, kit), [animations, body.scene, kit, plan]);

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
    // Its own material, so darkening it leaves the model it was loaded from as it was.
    const mat = (hairMesh.material as MeshStandardMaterial).clone();
    mat.roughness = 0.75;
    if (figure.age !== null) mat.color.copy(HAIR);
    hairMesh.material = mat;
    hairMesh.castShadow = true;
    hairMesh.frustumCulled = false;
    bodyMesh.parent.add(hairMesh);
    return () => {
      hairMesh.removeFromParent();
      mat.dispose();
    };
  }, [hairGltf.scene, model, bones, figure]);

  // Her body at rest, which what she wears is cut to.
  const atRest = useMemo(() => {
    if (outfit !== "nightgown") return null;
    const spare = clone(body.scene);
    applyReshape(spare, plan);
    const rest = restOf(spare);
    const [mine, hers] = [spare, model].map((o) => o.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh | undefined);
    if (mine && hers) mine.geometry = hers.geometry;
    return { rest, pattern: cutGown(spare) };
  }, [body.scene, model, outfit, plan]);

  // What she wears with the nightgown, hung beside her body on its skeleton. Its cloth is placed
  // again for each pose, at the end of `update`.
  const hang = useRef<Worn["hang"] | null>(null);
  const gown = useRef<Mesh | null>(null);
  useEffect(() => {
    if (outfit !== "nightgown") return;
    const bodyMesh = model.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh | undefined;
    const parent = bodyMesh?.parent;
    if (!bodyMesh || !parent) return;
    model.updateMatrixWorld(true);
    const worn = atRest && nightgown(bodyMesh, atRest, PAINT.nightgown.wrist);
    if (!worn) return;
    for (const mesh of worn.meshes) parent.add(mesh);
    hang.current = worn.hang ?? null;
    gown.current = worn.hang ? worn.meshes[0]! : null;
    return () => {
      hang.current = null;
      gown.current = null;
      for (const mesh of worn.meshes) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        (mesh.material as MeshStandardMaterial).dispose();
      }
    };
  }, [model, outfit, atRest]);

  // In a level, a glow copy of her body and hair, drawn before them (./glow.ts). After the hair is
  // bound, so it has one too.
  useEffect(() => {
    if (!glow) return;
    const meshes: Mesh[] = [];
    model.traverse((o) => {
      if (((o as SkinnedMesh).isSkinnedMesh || o.userData.worn) && !o.userData.glow) meshes.push(o as Mesh);
    });
    const copies = meshes.map((mesh) => {
      mesh.renderOrder = ELLI_ORDER;
      const copy = glowCopy(mesh);
      mesh.parent?.add(copy);
      return copy;
    });
    elliBody.figure = model;
    elliBody.bones = bones;
    return () => {
      for (const copy of copies) copy.removeFromParent();
      for (const mesh of meshes) mesh.renderOrder = 0;
      if (elliBody.figure === model) {
        elliBody.figure = null;
        elliBody.bones = null;
        elliBody.points = [];
      }
    };
  }, [glow, hairGltf.scene, model, bones, figure, outfit]);
  const joints = useMemo(() => BODY_JOINTS.flatMap((name) => bones.get(name) ?? []), [bones]);

  const mixer = useMemo(() => new AnimationMixer(model), [model]);
  /** Each joint as the clips alone turn it, before any pose is laid over them. */
  const unposed = useMemo(() => [...bones.values()].map((bone) => ({ bone, turn: bone.quaternion.clone() })), [bones]);
  const actions = useMemo(() => {
    const map = new Map<ClipName, AnimationAction>();
    for (const clip of clips) {
      const action = mixer.clipAction(clip);
      if (clip.name === CLIPS.jumpStart || clip.name === CLIPS.jumpLand) {
        action.setLoop(LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      map.set(clip.name as ClipName, action);
    }
    return map;
  }, [clips, mixer]);

  // Each gait's own ground speed, measured on a spare copy, so playback can match the movement.
  const clipSpeed = useMemo(() => {
    const probe = clone(body.scene);
    applyReshape(probe, plan);
    const speeds = new Map<ClipName, number>();
    for (const name of [CLIPS.walk, CLIPS.run]) {
      const clip = clips.find((c) => c.name === name);
      if (clip) speeds.set(name, clipGroundSpeed(probe, clip) * plan.scale);
    }
    return speeds;
  }, [clips, body.scene, plan]);
  // How far the top of her head is above its joint: her head's own size, on her body's.
  const crownAbove = (CROWN * (plan.bones.get("Head")?.[1] ?? 1) * plan.scale) / GROWN_SCALE;

  const state = useRef<MotionState>({ clip: CLIPS.idle, time: 0 });
  const tip = useRef(0);
  /** How far above where the rules have her she is drawn, for her hands to be on what she hangs from, in metres. */
  const raised = useRef(0);
  /** How far towards the edge she holds she is drawn from where the rules have her, in metres: below zero at the side of a bough, which they have her under. */
  const nearer = useRef(0);
  /** How far she hangs from her shoulders, her head back between her arms, from 0 to 1. */
  const slung = useRef(0);
  /** How far she is in the pose of a slide, from 0 to 1, how long she has slid, and how steep the slope under her was. */
  const slid = useRef({ weight: 0, time: 0, slope: 0 });
  /** How far she is in the pose of a glide, from 0 to 1, how long she has glided, and how far her steps are shortened for ice, from 0 to 1. */
  const glided = useRef({ weight: 0, time: 0, short: 0 });
  /** How long ago she caught what she holds, and how far from her place on it she then was, from where her hips were drawn the frame before. */
  const besides = useRef<number | null>(null);
  /** How far her left arm is raised for the basket that hangs from it, from 0 to 1, how far her other arm swings then, and how it hangs. */
  const bears = useRef<{ weight: number; swing: number; hangs: Hanging | null }>({ weight: 0, swing: 0, hangs: null });
  const caught = useRef({ on: false, waited: false, time: 0, hips: null as Vector3 | null, from: new Vector3() });
  /** How she is drawn swinging from her hands (`Grip.swing`), how high above her feet they are, and the way she faces them. */
  const swung = useRef({ ahead: 0, side: 0, legsAhead: 0, legsSide: 0, drop: 0, fold: 0, hands: 0, facing: { x: 0, z: 1 } });
  // Where the model rests in its own frame, which a stand-in's tip adds to.
  const rest = useMemo(
    () => ({ x: model.position.x, y: model.position.y, z: model.position.z, rx: model.rotation.x, ry: model.rotation.y, rz: model.rotation.z }),
    [model],
  );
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
      bones,
      update(dt, m) {
        const pose = m.pose ?? "stand";
        const standIn = pose === "stand" || pose === "wade" ? null : pose;
        // Whatever her hands are at they are at as she glides too: she is on her feet.
        const stands = !standIn || standIn === "glide";
        const onIce = glided.current;
        onIce.short = m.short || standIn === "glide" ? damp(onIce.short, 1, ICE_EASE, dt) : damp(onIce.short, 0, ICE_EASE, dt);
        /** Her steps' share of their usual length: as much quicker they come, for her pace. */
        const stride = 1 - (1 - ICE.share) * onIce.short;
        const pace = m.speed / stride;
        // Back to the clips' own pose. The mixer writes a joint only when its turn in the clip changes,
        // so a pose laid over one it leaves alone would be laid over itself again, frame after frame.
        for (const u of unposed) u.bone.quaternion.copy(u.turn);
        if (still) {
          // A still: that clip alone, at that moment of it, set again each frame. No time passes.
          for (const [name, action] of actions) {
            if (name !== still.clip) action.stop();
            else {
              action.play().setEffectiveWeight(1);
              action.time = still.at * action.getClip().duration;
            }
          }
          state.current = { clip: still.clip, time: 0 };
          mixer.update(0);
        } else {
          // Choose the clip and crossfade to it.
          const prev = state.current;
          const next = standIn ? { clip: STAND_IN_CLIP[standIn], time: STAND_IN_CLIP[standIn] === prev.clip ? prev.time + dt : 0 } : stepMotion(prev, { ...m, speed: pace }, dt);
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
          // Backwards, her walk plays backwards.
          if (action) action.timeScale = (m.backs ? -1 : 1) * playbackRate(next.clip, pace, clipSpeed.get(next.clip), figure.height / ADULT.height);
          mixer.update(dt);
        }
        for (const u of unposed) u.turn.copy(u.bone.quaternion);

        // A stand-in, in a level's traversal only: tip her about her hips, and raise her arms
        // overhead or ahead of her.
        if (m.pose !== undefined) {
          tip.current = damp(tip.current, standInPitch(pose, m.heading, m.room), 8, dt);
          model.rotation.set(rest.rx + tip.current, rest.ry, rest.rz);
          const hips = sized(HIPS);
          model.position.set(rest.x, rest.y + hips * (1 - Math.cos(tip.current)), rest.z - hips * Math.sin(tip.current));
          model.updateMatrixWorld(true);
        }
        ahead.set(Math.sin(m.facingYaw), 0, Math.cos(m.facingYaw));
        // Her left, as she faces.
        across.crossVectors(UP, ahead);
        if (stride < 0.99 && !standIn && m.grounded && gaits(state.current.clip)) shortSteps(bones, ahead, stride);
        let handsAgain: (() => void) | null = null;
        // Her hands on what she hangs from: over the edge of a ledge or a bough, flat on its top. Her
        // body hangs as far below her hands as her arms are long, so where the rule has her feet lower
        // than that, she is drawn that much higher, and at the side of a bough which the rule has her
        // under. As she pulls up, her hands stay on the edge while her body rises past it, and let go
        // as she steps in over the top.
        const pelvis = bones.get("pelvis");
        const holds = (standIn === "hang" || standIn === "climb") && m.grip && m.grip.weight > 0 ? m.grip : null;
        // The rules put her at a hold at once, and what she is drawn in follows a frame later: until it
        // has, she is drawn as she was.
        const c = caught.current;
        const late = holds !== null && !c.on && model.parent !== null && model.parent.getWorldPosition(point).distanceTo(toward.set(m.position.x, m.position.y, m.position.z)) > 1e-3 && !c.waited;
        c.waited = late;
        const held = late ? null : holds;
        const fresh = held !== null && !c.on;
        c.time = held === null || fresh ? 0 : c.time + dt;
        /** How far her arms have come up to what she has caught. */
        const reached = ease((c.time + dt) / CATCHING.arms);
        if (standIn && standIn !== "slide" && standIn !== "glide") {
          model.getWorldQuaternion(bodyQ);
          // Held on an edge, her hands are on it: her arms rise only as far as her hold on it is firm.
          const firm = (standIn === "hang" || standIn === "climb") && m.grip ? m.grip.weight * reached : 1;
          // Swimming with a bank or a wall close ahead, her arms go out to her sides rather than into it.
          const laid = standIn === "swim" ? swimStretch(m.room) : 1;
          for (const side of ["l", "r"] as const) {
            const arm = armOf(bones, side);
            if (!arm) continue;
            const out = side === "l" ? 1 : -1;
            if (standIn === "swim" || standIn === "dive") {
              aim.set(out * 0.25, 1, 0.15).applyQuaternion(bodyQ);
              if (laid < 1) aim.lerp(handSpot.copy(across).multiplyScalar(out).addScaledVector(UP, -0.25).normalize(), 1 - laid);
            } else aim.set(out * 0.12, 1, 0.15).applyQuaternion(bodyQ).lerp(UP, 0.5);
            aimLimb(arm.upper, arm.lower, aim, 0.9 * firm);
            aimLimb(arm.lower, arm.hand, aim, 0.9 * firm);
          }
        }
        // Hanging from her shoulders, her head back between her arms.
        slung.current = m.pose === undefined ? 0 : damp(slung.current, held?.weight ?? 0, HOLD_EASE, dt);
        if (slung.current > 1e-3) {
          shrug(bones, across, sized(SHRUG) * slung.current);
          const neck = bones.get("neck_01");
          if (neck) leanBone(neck, across, -HEAD_BACK * slung.current);
        }
        if (held) {
          const [left, right] = [armOf(bones, "l"), armOf(bones, "r")];
          if (left && right) {
            toFace.set(held.facing.x, 0, held.facing.z);
            // Her head clear of what she holds, whichever way she turns it. Against a ledge's face her
            // legs hang down it.
            (bones.get("Head") ?? left.upper).getWorldPosition(shoulder);
            const near = ((held.at.x - shoulder.x) * toFace.x + (held.at.z - shoulder.z) * toFace.z - sized(HANG_CLEAR)) * held.weight;
            if (held.face) {
              for (const side of ["l", "r"] as const) {
                const [thigh, calf, foot] = [bones.get(`thigh_${side}`), bones.get(`calf_${side}`), bones.get(`foot_${side}`)];
                if (!thigh || !calf || !foot) continue;
                aimLimb(thigh, calf, DOWN, HANG_LEGS * held.weight);
                aimLimb(calf, foot, DOWN, HANG_LEGS * held.weight);
              }
            }
            nearer.current = fresh ? near : damp(nearer.current, near, HOLD_EASE, dt);
            drawnAt(model, toFace, nearer.current, 0);
            // Under the hand that has her weight, as she moves along.
            toRight.set(-held.facing.z, 0, held.facing.x);
            drawnAt(model, toRight, held.along * held.weight, 0);
            const half = left.upper.getWorldPosition(shoulder).distanceTo(right.upper.getWorldPosition(toward)) / 2;
            const spots = { l: held.at, r: held.at };
            /** Where her wrist is with her hand over the edge `offset` to her right. */
            const wrist = (offset: number): Vec3 => {
              const p = held.point(offset);
              return { x: p.x - held.facing.x * sized(WRIST.out), y: p.y + sized(WRIST.up), z: p.z - held.facing.z * sized(WRIST.out) };
            };
            let lift = 0;
            for (const side of ["l", "r"] as const) {
              const arm = side === "l" ? left : right;
              arm.upper.getWorldPosition(shoulder);
              const length = (shoulder.distanceTo(arm.lower.getWorldPosition(toward)) + toward.distanceTo(arm.hand.getWorldPosition(point))) * ARM_STRAIGHT;
              const offset = (side === "r" ? half : -half) + held.hands[side].along;
              const out = (at: Vec3) => Math.hypot(at.x - shoulder.x, at.z - shoulder.z);
              // As her body swings round a corner, a hand that stayed where it was would be too far
              // round it: it comes along the edge, as far as she can reach.
              let spot = wrist(offset);
              if (out(spot) > length * ARM_OUT) {
                let [near, far] = [0, 1];
                for (let i = 0; i < 8; i++) {
                  const k = (near + far) / 2;
                  if (out(wrist(offset * k)) > length * ARM_OUT) far = k;
                  else near = k;
                }
                spot = wrist(offset * near);
              }
              spots[side] = spot;
              const flat = Math.min(out(spot), length);
              lift = Math.max(lift, spot.y - Math.sqrt(length * length - flat * flat) - shoulder.y);
            }
            // Pulled up a little further while a hand is off the hold, so that it has the room, and as she heaves.
            const pull = Math.max(held.hands.l.up, held.hands.r.up) + sized(HEAVE) * held.heave;
            const higher = (Math.max(0, lift) + pull) * held.weight;
            raised.current = fresh ? higher : damp(raised.current, higher, HOLD_EASE, dt);
            const s = swung.current;
            const tipped = ease((c.time + dt) / CATCHING.aside);
            for (const part of SWUNG) s[part] = held.swing[part] * (part === "drop" ? 1 : tipped);
            s.hands = held.at.y - m.position.y;
            s.facing = held.facing;
            drawnAt(model, ahead, 0, raised.current + s.drop);
            swingAbout(model, bones, pivot.set(held.at.x, held.at.y, held.at.z), s);
            // Her shoulders come up towards her ears as her arms take her weight.
            if (s.drop < 0) shrug(bones, across, -s.drop);
            // As she catches it she is still where she was drawn the frame before, and comes to her
            // place on it over a moment, so she doesn't jump there.
            if (fresh && pelvis) c.from.copy(c.hips ?? pelvis.getWorldPosition(point)).sub(pelvis.getWorldPosition(point));
            const [aside, up] = [1 - ease(c.time / CATCHING.aside), 1 - ease(c.time / CATCHING.up)];
            moved(model, toward.set(c.from.x * aside, c.from.y * up, c.from.z * aside));
            const round = sized(CATCHING.out) * (1 - ease((c.time + dt) / CATCHING.over));
            const place = () => {
              for (const side of ["l", "r"] as const) {
                const away = side === "l" ? 1 : -1;
                // Her elbows out to her sides and back, away from the face she hangs against.
                elbow.copy(across).multiplyScalar(away).addScaledVector(ahead, -0.6);
                handSpot.set(spots[side].x, spots[side].y + held.hands[side].up, spots[side].z).addScaledVector(toFace.set(held.facing.x, 0, held.facing.z), -round);
                placeHand(bones, side, handSpot, elbow, held.weight * reached, (hand) => layOver(bones, side, hand, held));
              }
            };
            place();
            // Her chest turns as she looks at something, after this: her hands are put back on it then.
            handsAgain = place;
          }
        }
        c.on = held !== null;
        if (!held && m.pose !== undefined) {
          // Let go: she comes back to where the rules have her, over a moment, not at once.
          const s = swung.current;
          const back = (v: number) => (Math.abs(v) < 1e-3 ? 0 : damp(v, 0, HOLD_EASE, dt));
          raised.current = back(raised.current);
          nearer.current = Math.abs(nearer.current) < 1e-3 ? 0 : damp(nearer.current, 0, LET_GO, dt);
          for (const part of SWUNG) s[part] = back(s[part]);
          drawnAt(model, toFace.set(s.facing.x, 0, s.facing.z), nearer.current, raised.current + s.drop);
          swingAbout(model, bones, pivot.set(m.position.x, m.position.y + s.hands, m.position.z), s);
          c.hips = pelvis ? pelvis.getWorldPosition(c.hips ?? new Vector3()) : null;
        }
        // Sliding, on her feet, one before the other: into it and out of it over a moment.
        if (m.pose !== undefined) {
          const s = slid.current;
          if (standIn === "slide") Object.assign(s, { slope: m.slope ?? s.slope, time: s.weight === 0 ? 0 : s.time + dt });
          s.weight = damp(s.weight, standIn === "slide" ? 1 : 0, SLIDE_POSE.ease, dt);
          if (s.weight < 0.01) s.weight = 0;
          bodyOnSlide(model, bones, { feet: m.position, ahead, across }, s.slope, s.time, s.weight);
          // Gliding over ice, on both feet.
          const g = onIce;
          if (standIn === "glide") g.time = g.weight === 0 ? 0 : g.time + dt;
          g.weight = damp(g.weight, standIn === "glide" ? 1 : 0, GLIDE_POSE.ease, dt);
          if (g.weight < 0.01) g.weight = 0;
          bodyGliding(model, bones, { feet: m.position, ahead, across }, g.time, g.weight);
        }
        // In a level: a squat for something low, her hips lowered with her feet kept where they stand
        // and her knees forward, and a lean. A stand-in pose, until clips replace it.
        if (m.crouch && m.crouch.depth > 0 && !standIn) {
          // Where her feet stand, kept. Her hips tip forward a little, and her back the rest of the way.
          const sides = (["l", "r"] as const).flatMap((side) => {
            const [thigh, calf, foot] = ["thigh", "calf", "foot"].map((b) => bones.get(`${b}_${side}`));
            return thigh && calf && foot ? [{ thigh, calf, foot, ankle: foot.getWorldPosition(new Vector3()) }] : [];
          });
          if (pelvis) leanBone(pelvis, across, m.crouch.lean * 0.4);
          model.parent?.getWorldScale(scaleNow);
          model.position.y -= m.crouch.depth / (scaleNow.y || 1);
          model.updateMatrixWorld(true);
          for (const leg of sides) bendLeg(leg.thigh, leg.calf, leg.foot, leg.ankle, ahead);
          const spine = bones.get("spine_01");
          if (spine) leanBone(spine, across, m.crouch.lean * 0.6);
          model.updateMatrixWorld(true);
        }
        // In a level: at work with her whole body, her hips, legs and back first, and her hands below.
        const work = m.work && m.work.weight > 0 && !standIn ? m.work : null;
        if (work) bodyAtWork(model, bones, work, { feet: m.position, ahead, across });
        // In a level: on her toes for something a little above her reach. Her heels come up and her
        // body with them, her feet turned down about the balls of them, which stay on the ground. A
        // stand-in pose, until a clip replaces it.
        if (m.toes && m.toes > 0 && !standIn) {
          model.parent?.getWorldScale(scaleNow);
          model.position.y += m.toes / (scaleNow.y || 1);
          model.updateMatrixWorld(true);
          for (const side of ["l", "r"] as const) {
            const foot = bones.get(`foot_${side}`);
            const ball = bones.get(`ball_${side}`);
            if (!foot || !ball) continue;
            foot.getWorldPosition(shoulder);
            ball.getWorldPosition(toward).sub(shoulder);
            // How far ahead of her ankle the ball of her foot is, level: it comes down as much as her heel went up.
            const reach = Math.hypot(toward.x, toward.z);
            if (reach > 1e-4) leanBone(foot, across, Math.asin(Math.min(0.9, m.toes / reach)));
          }
          model.updateMatrixWorld(true);
        }
        // In a level: both hands hold what she carries where it is, and her right hand reaches
        // towards what she acts on. Stand-in poses, until clips replace them. Her hands
        // hold its sides, her elbows out and back.
        if (m.beside && stands) {
          // By her side in one hand: her arm hangs and swings a little of what the clip has it swing,
          // and she leans against the weight. She keeps it so in the air as well.
          const arm = armOf(bones, "r");
          const back = bones.get("spine_02");
          if (back) leanBone(back, ahead, -BESIDE.lean);
          if (arm) {
            arm.upper.getWorldPosition(shoulder);
            arm.hand.getWorldPosition(toward).sub(shoulder);
            const goes = m.grounded ? Math.atan2(toward.dot(ahead), Math.max(1e-3, -toward.y)) : 0;
            besides.current = besides.current === null ? goes : damp(besides.current, goes, BESIDE_EASE, dt);
            const from = shoulder.sub(handSpot.set(m.position.x, m.position.y, m.position.z));
            const at = { x: from.dot(across), y: from.y, z: from.dot(ahead) };
            handRound(bones, besideHand(at, besides.current, m.beside.lift), { feet: m.position, ahead, across });
          }
        } else besides.current = null;
        // Her left arm raised for the basket that hangs from it. What both her hands are at takes it from there, below.
        const b = bears.current;
        const raises = m.basket && stands ? 1 : 0;
        const step = dt / BEARS_EASE;
        b.weight = !m.basket ? 0 : b.hangs ? Math.min(b.weight + step, Math.max(b.weight - step, raises)) : raises;
        let bearsIt: (() => void) | null = null;
        if (b.weight > 0) {
          const other = armOf(bones, "r");
          if (other) {
            const swings = other.hand.getWorldPosition(toward).sub(other.upper.getWorldPosition(shoulder));
            // As far ahead as the clip has the other arm behind.
            b.swing = damp(b.swing, m.grounded ? -Math.atan2(swings.dot(ahead), Math.max(1e-3, -swings.y)) : 0, BESIDE_EASE, dt);
          }
          const arm = armsNow(bones, LEFT_ARM);
          bearsIt = () => {
            for (const { bone, was } of arm) bone.quaternion.copy(was);
            armWithBasket(bones, ease(b.weight), b.swing, { feet: m.position, ahead, across }, m.basket?.lift);
          };
          bearsIt();
        }
        if (m.hold && stands) {
          if (m.grips) {
            const { grips, palms } = m;
            const holds = () => {
              for (const side of ["l", "r"] as const) {
                const to = grips[side];
                elbow.copy(across).multiplyScalar(side === "l" ? 1 : -1).addScaledVector(ahead, -0.8).addScaledVector(DOWN, 0.5);
                const palm = palms?.[side];
                placeHand(bones, side, handSpot.set(to.x, to.y, to.z), elbow, 1, palm && ((hand) => layUnder(bones, side, hand, palm)));
              }
            };
            holds();
            // She bows over a book, which takes her shoulders with it, so her hands go back to it after.
            if (palms) handsAgain = holds;
          } else {
            aimArm(bones, "l", m.hold, 0.8, sized(HOLD_DROP));
            aimArm(bones, "r", m.hold, 0.8, sized(HOLD_DROP));
          }
        }
        if (m.reach && m.reach.weight > 0) aimArm(bones, "r", m.reach.at, 0.9 * m.reach.weight, sized(REACH_DROP));
        if (work) {
          const { hold, grips } = m;
          // On what she holds, and then on their way to where the work has them. Her chest turns as she
          // looks at it, after this: her hands are put back then, from how her arms were.
          const arms = armsNow(bones);
          const works = () => {
            for (const { bone, was } of arms) bone.quaternion.copy(was);
            bearsIt?.();
            if (hold && grips)
              for (const side of ["l", "r"] as const) {
                elbow.copy(across).multiplyScalar(side === "l" ? 1 : -1).addScaledVector(ahead, -0.8).addScaledVector(DOWN, 0.5);
                placeHand(bones, side, handSpot.set(grips[side].x, grips[side].y, grips[side].z), elbow, 1);
              }
            handsAtWork(bones, work, { feet: m.position, ahead, across });
          };
          works();
          handsAgain = works;
        }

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
        (handsAgain ?? bearsIt)?.();
        // Her pose is final: the cloth she wears is placed for it.
        hang.current?.(m.seat, m.work?.hem ? hemInHands(bones, m.work.hem * m.work.weight) : null);
        // And what hangs from her arm hangs clear of it.
        b.hangs = m.basket ? hangOnArm(b.hangs, m.basket, bones, gown.current, { feet: m.position, ahead, across }, dt) : null;
        // In a level, where her body is now, posed: her joints, and the top of her head along her neck.
        if (glow) {
          const points = elliBody.points;
          joints.forEach((bone, i) => bone.getWorldPosition((points[i] ??= new Vector3())));
          const neck = bones.get("neck_01");
          if (head && neck) {
            head.getWorldPosition(headPos);
            neck.getWorldPosition(crown);
            crown.subVectors(headPos, crown).normalize().multiplyScalar(crownAbove).add(headPos);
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
    [actions, bones, clipSpeed, crownAbove, figure, glow, joints, mixer, model, rest, still, targets, unposed],
  );

  // The debug helpers live in world space, outside the moving player body.
  const scene = useThree((s) => s.scene);
  const helper = useMemo(() => (debug ? new SkeletonHelper(model) : null), [debug, model]);

  return (
    <>
      <primitive object={model} scale={plan.scale} />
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
