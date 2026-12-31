// A level's traversal in the world: each frame, reads what the physics senses about Elli and what the
// player asks, steps the traversal rules (../lib/traversal/step.ts) and drives her body, her figure
// and the cues around her. The regular game doesn't use it. See ../lib/level/README.md.

import type { RapierCollider, RapierRigidBody, useRapier } from "@react-three/rapier";
import { Quaternion, Vector3, type Group, type Mesh, type MeshBasicMaterial } from "three";
import { SIDE_PLANE_Z, type View } from "../lib/controls";
import type { Area, Id, Restriction, SeatDef, SweepDef } from "../lib/level/contract";
import { MOVE, busy, gesturePose, gripsAt, handedAt, handedWeight, handsMeet, heldAt, hesitate, hurried, reachFor, readAt, stepApproach, stepDoing, stepGesture, type Approach, type CarriedThing, type Doing, type Gesture } from "../lib/level/gesture";
import { comesTo, elliHolds, hasHold, stepGoing, type Going, type Holder, type Short, type Stand } from "../lib/level/holding";
import { holdAt, inTakenHand, stepHaul, takenPlace, takenPose, type Hauling, type HaulNow, type Hold, type Taken } from "../lib/level/grapple";
import { stepLeaving, type Leaving } from "../lib/level/leaving";
import type { Hoop } from "../lib/level/onArm";
import { TIPTOE } from "../lib/level/reach";
import type { Water } from "../lib/level/melting";
import { sunkFalling } from "../lib/level/pulled";
import { stepHop, type Hop } from "../lib/level/onto";
import { handing, stepSetting, type Setting } from "../lib/level/setDown";
import { seatedAt, stepEating, stepSitting, takenAlong, type Eating, type Sitting } from "../lib/level/sitting";
import { atHandle, haftTool, workAt, type WorkPose } from "../lib/level/work";
import { bandVelocity, onLane, type Band } from "../lib/level/turns";
import { body as inPlay, sized, type Flat, type Vec3 } from "../lib/traversal/body";
import { handsOn, type SafeSpot } from "../lib/traversal/catch";
import { NO_INTENT, carryHeld, combine, keysIntent, type Held, type Pace } from "../lib/traversal/intent";
import { SWIM } from "../lib/locomotion";
import { pointAlong, handsAlong, swayAlong } from "../lib/traversal/shuffle";
import { CLIMB_TIME, START, restart, stepTraverse, whileHeld, type Pose, type Traverse } from "../lib/traversal/step";
import { clearAhead, groundBelow, waterAt, type Terrain } from "../lib/traversal/terrain";
import type { ElliHandle, Grip } from "./Elli";
import { playerState } from "./input";
import { presses, touchState } from "./touch";
import { ELLI_WALKS, feetOf, walks } from "./walks";

const basketAt = new Vector3();

/**
 * What the movement shows the player: what Elli is doing, whether a dive is possible, whether she is
 * by a bank she can climb out over or hangs where she can pull up, whether the deep holds her back with
 * her hands full, and whether she can move along what she hangs from.
 */
export interface PoseNote {
  pose: Pose;
  canDive: boolean;
  canClimb: boolean;
  tooDeep: boolean;
  canMove: boolean;
  /** The shape she hangs from, or null. */
  hangs: Id | null;
}

/** What Elli's hands hold, for a level's traversal: what it rules out, and whether there is anything. */
export interface Hands {
  /** What the thing she carries rules out, as a climb for a full bucket. */
  prevents: () => ReadonlySet<Restriction>;
  carrying: () => boolean;
  /**
   * Told that she has come into water too deep to stand in with her hands full, and lets go: the
   * level takes the thing from her and puts it back (../lib/level/state.ts `letGo`).
   */
  letGo?: () => void;
  /** How big the thing she carries is, for where she holds it (../lib/level/gesture.ts `holdOf`), or null with empty hands. */
  thing?: () => CarriedThing | null;
}

/** A level's traversal: its terrain and rules, and where Elli's movement stands. */
export interface TraversalSetup {
  terrain: Terrain;
  /** The pace the level sets with her feet at `feet`. */
  pace: (feet: Vec3) => Pace | null;
  /** Whether a spot is safe to pull up onto. */
  safe: SafeSpot;
  /** Told when what she is doing changes, for the controls' hints. */
  onPose: (note: PoseNote) => void;
  /** Told how deep her head is under water, 0 above it, for the screen's tint. */
  onSubmerged: (depth: number) => void;
  /**
   * With her feet at `feet`, the view her movement follows and where she may stand across a side
   * lane (../lib/level/turns.ts). Without it she moves in the view she is given, held to the lane at
   * z = 0 in a side view.
   */
  steer?: (feet: Vec3) => { view: View; band: Band | null };
  /** Whether something is to happen as she lands at `feet`, before she can jump on. */
  lands?: (feet: Vec3) => boolean;
  /** Whether another character is in the way of her body, her feet going from one place to the next, for moving along what she hangs from. */
  blocked?: (from: Vec3, to: Vec3) => boolean;
  /** How far down what she hangs from has gone under her at a point of it, so many seconds after she caught it (../lib/level/pulled.ts), in metres. */
  sinks?: (shape: Id, at: Vec3, seconds: number) => number;
  /** How far under where she is she is drawn: as far as what she hangs from has sunk, and less and less as she falls from it. */
  sunk: number;
  /** As she let go of something that had sunk: how far, and how high she was above the ground. */
  letGoAt: { sunk: number; up: number } | null;
  /** The movement's state now. */
  state: Traverse;
  /** A direction held across a change of view, which carries on until it changes. */
  held: Held | null;
  /** What her hands hold, if the level lets her carry things. */
  hands?: Hands;
  /** A press's turn and short step towards what she acts on, until it is done or she moves. */
  approach: Approach | null;
  /**
   * The spot under what she is to jump for once the approach has brought her near, and how long ago she
   * jumped, in seconds: below 0 until then. What the player pushes waits until she holds it or is down
   * again. Null otherwise.
   */
  leaping: { to: Flat; at: number } | null;
  /** She walks up to what a press has her get up onto (../lib/level/onto.ts `wayUpTo`), and what she does once she is there. Any move of the player's own ends it. Null otherwise. */
  comes: { going: Leaving; then: () => void } | null;
  /** Her body's answer to Interact: a reach, work with her whole body, or a hesitation over what she carries. */
  gesture: Gesture | null;
  /** What a staged moment has her do where she stands (../lib/level/gesture.ts `doingNow`), or null. */
  does: Doing | null;
  /** What a reach does once her hand arrives (../lib/level/gesture.ts `handsMeet`), until then or until she is put back. */
  pending: (() => void) | null;
  /** The basket that hangs from her arm (../lib/level/onArm.ts), or null. With it she neither swims nor catches a ledge. */
  basket: Hoop | null;
  /** What a staged moment has her do with it (../lib/level/setDown.ts), set down or taken up, and how far she is with it, or null. */
  sets: Setting | null;
  /** How high she holds what she carries, eased: see ../lib/level/gesture.ts `gesturePose`. */
  lift: number;
  /** While she has an open book to read, the way she turns with it (../lib/level/gesture.ts `readingWay`), or null. */
  read: Flat | null;
  /** How far she has raised the book to read it, from 0 to 1, eased. */
  raised: number;
  /** What a staged moment has her watch (../lib/level/moments.ts `watched`), or null: she turns to it on the ground, and looks at it. */
  watch: Vec3 | null;
  /** How far what glides in a staged moment has taken her along (../lib/level/moments.ts `carriedIn`), or null, and where she stood as it set off. */
  carried: Vec3 | null;
  carriedFrom: Vec3 | null;
  /** The ground a staged moment has her step off (../lib/level/moments.ts `leavesIn`), or null, and how far she is with it. */
  leaves: Area | null;
  leaving: Leaving | null;
  /** What a staged moment has her sit on (../lib/level/moments.ts `seatIn`), or null, the corners she walks round to it, and how far she is with it. */
  seat: SeatDef | null;
  /** How far a staged moment has turned her to water (../lib/level/moments.ts `waterIn`), or null. She stays so under a failure, until she is put back. */
  water: Water | null;
  way: readonly Flat[];
  sitting: Sitting | null;
  /** The corners she walks round once she is up again, out from between the seat and its table. */
  aside: readonly Flat[];
  /** How far she is with getting up onto something in a staged moment (../lib/level/onto.ts), or null. */
  hop: Hop | null;
  /** Whether a staged moment has her eat there (../lib/level/sitting.ts `eatsIn`), the table she eats from, or null, and how far she is with it. */
  eats: boolean;
  table: Vec3 | null;
  eating: Eating | null;
  /** What a staged moment has her haul at (../lib/level/grapple.ts), and where she stands for it, or null, how far she is with it, and where she has hold of it. */
  haul: (HaulNow & { stand: Flat; face: Flat }) | null;
  hauling: Hauling | null;
  hold: { sweep: string; at: Hold } | null;
  /** What a staged moment has her take hold of with somebody (../lib/level/holding.ts): where she stands for it, and how, once she is there, or null. How far she is on her way there, and how far short of it she took hold. */
  holds: Stand | Holder | null;
  going: Going | null;
  short: Short | undefined;
  /** The sweep that has her, and how it carries her off, or null. */
  taken: { def: SweepDef; now: Taken } | null;
  /** Which way the player pushes now, and how far, from 0 to 1, though she is held where she is: how she walks away from a book. */
  push: { x: number; y: number };
  /** Puts her back on her feet, as a restore does. */
  reset(): void;
}

export function createTraversal(
  terrain: Terrain | (() => Terrain),
  pace: TraversalSetup["pace"],
  safe: SafeSpot,
  onPose: TraversalSetup["onPose"],
  onSubmerged: TraversalSetup["onSubmerged"],
  steer?: TraversalSetup["steer"],
  hands?: Hands,
  lands?: TraversalSetup["lands"],
  blocked?: TraversalSetup["blocked"],
  sinks?: TraversalSetup["sinks"],
): TraversalSetup {
  const terrainNow = typeof terrain === "function" ? terrain : () => terrain;
  const setup: TraversalSetup = {
    // A level's terrain as its world stands now, with its solid objects, such as a shut door.
    get terrain() {
      return terrainNow();
    },
    pace,
    safe,
    onPose,
    onSubmerged,
    steer,
    hands,
    lands,
    blocked,
    sinks,
    sunk: 0,
    letGoAt: null,
    state: START,
    held: null,
    approach: null,
    leaping: null,
    comes: null,
    gesture: null,
    does: null,
    pending: null,
    basket: null,
    sets: null,
    lift: 0,
    read: null,
    raised: 0,
    watch: null,
    carried: null,
    carriedFrom: null,
    leaves: null,
    leaving: null,
    seat: null,
    water: null,
    way: [],
    sitting: null,
    aside: [],
    hop: null,
    eats: false,
    table: null,
    eating: null,
    haul: null,
    hauling: null,
    hold: null,
    holds: null,
    going: null,
    short: undefined,
    taken: null,
    push: { x: 0, y: 0 },
    reset() {
      setup.state = restart(setup.state);
      setup.held = null;
      setup.approach = null;
      setup.leaping = null;
      setup.comes = null;
      setup.gesture = null;
      setup.does = null;
      setup.pending = null;
      setup.read = null;
      setup.watch = null;
      setup.sets = null;
      setup.carried = setup.carriedFrom = null;
      setup.leaves = setup.leaving = null;
      setup.seat = null;
      setup.water = null;
      setup.sunk = 0;
      setup.letGoAt = null;
      setup.sitting = null;
      setup.aside = [];
      setup.hop = null;
      setup.eats = false;
      setup.table = null;
      setup.eating = null;
      setup.haul = setup.hauling = setup.hold = setup.taken = null;
      setup.holds = setup.going = null;
      setup.short = undefined;
    },
  };
  return setup;
}

type Rapier = ReturnType<typeof useRapier>;
const DEG = Math.PI / 180;
/** A place in her own space, as `WorkPose` has it, in the level, with her feet at `feet` and facing `yaw`. */
const inFront = ({ x, y, z }: Vec3, feet: Vec3, yaw: number): Vec3 => ({ x: feet.x + Math.cos(yaw) * x + Math.sin(yaw) * z, y: feet.y + y, z: feet.z - Math.sin(yaw) * x + Math.cos(yaw) * z });

/**
 * A jump for what is over her: from how near the spot under it she jumps, in metres, how long she takes
 * to come in under it and how fast she goes at most, and the longest it can take. Trial values.
 */
const LEAP = { near: 0.7, over: 0.3, speed: 2.4, longest: 1.4 } as const;

interface Frame {
  traversal: TraversalSetup;
  body: RapierRigidBody;
  capsule: RapierCollider | null;
  shadow: Mesh | null;
  elli: ElliHandle | null;
  turn: Group | null;
  /** What draws the basket on her arm, where she has one. */
  hung: Group | null;
  anim: { yaw: number; speed: number };
  feet: Vec3;
  keys: ReadonlySet<string>;
  takesKeys: boolean;
  /** Whether she is held where she is, whatever the player asks for. */
  still: boolean;
  view: View;
  world: Rapier["world"];
  rapier: Rapier["rapier"];
  dt: number;
}

// What the frame last told the body and the page, so it changes them only when they change, and
// the lane her body is held to, if any.
/**
 * Drops what a reach was on its way to do, and what was changing hands with it, as a failure or a
 * restore does: the movement plays on with empty hands.
 */
export function dropReach(tr: TraversalSetup): void {
  tr.pending = null;
  const g = tr.gesture;
  if (g && g.kind !== "hesitate" && g.hands) tr.gesture = { ...g, hands: null };
}

/** Where the base of what she strikes with is, on its way from her hold at `hold` to where the work has it, she at `feet` facing `yaw`. */
function swungAt(hold: Vec3, { weight, tool }: WorkPose, feet: Vec3, yaw: number): Vec3 {
  const { x, y, z } = tool!.at;
  const [ahead, across] = [{ x: Math.sin(yaw), z: Math.cos(yaw) }, { x: Math.cos(yaw), z: -Math.sin(yaw) }];
  const to = { x: feet.x + across.x * x + ahead.x * z, y: feet.y + y, z: feet.z + across.z * x + ahead.z * z };
  return { x: hold.x + (to.x - hold.x) * weight, y: hold.y + (to.y - hold.y) * weight, z: hold.z + (to.z - hold.z) * weight };
}

/** The turn of what she strikes with, on its way from the way she faces to how the work has it. */
function swungTurn(yaw: number, { weight, tool }: WorkPose): Quaternion {
  const facing = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw);
  return facing.clone().slerp(facing.multiply(tool!.turn), weight);
}

/** The turn `w` of the way from `from` to `to`, the short way round, in radians. */
function turnToward(from: number, to: number, w: number): number {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + d * w;
}

const last = new WeakMap<TraversalSetup, { solid: boolean; note: string; depth: number; lane: number | null }>();

/** Where under her the ground is looked for: her middle and the rim of the grown Elli's feet, `sized` for the body in play. */
const FOOTPRINT = [
  [0, 0],
  [0.2, 0],
  [-0.2, 0],
  [0, 0.2],
  [0, -0.2],
] as const;

/** How high the grown Elli's head is above her feet, for whether it is under water: `sized` for the body in play. */
const HEAD = 1.55;

/** How high above a swimmer's feet the water ahead of her is looked along for a bank or a wall: by her hips and by her shoulders, the grown Elli's, `sized`. */
const SWIM_LINES = [0.95, 1.25] as const;
/** The share of a pull-up through which her hands stay on the edge, and by which they have let go of it. */
const CLIMB_HANDS = [0.5, 0.8] as const;

/** How much clear water a swimmer has ahead of her middle, the way she faces, up to as far as she reaches laid out. */
function swimRoom(terrain: Terrain, feet: Vec3, yaw: number): number {
  const dir = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
  return Math.min(...SWIM_LINES.map((h) => clearAhead(terrain, { x: feet.x, y: feet.y + sized(h), z: feet.z }, dir, sized(SWIM.reach))));
}

/** How steep the slope `id` is, in radians. */
const slopeOf = (terrain: Terrain, id: string): number => terrain.slopes.find((s) => s.id === id)?.angle ?? 0;

/** The share of a pull-up by which what is left of her swing has died down. */
const CLIMB_STILL = 0.4;

/**
 * Where her hands are on what she hangs from or pulls up over, how firmly, as they let go when she
 * steps in over the top, and how her body goes with them: how her weight shifts as she moves along,
 * how she swings, and how far she heaves (`heave`, 0 to 1) at a hold there is no way up from. Under her
 * weight it may have `sunk`, in metres.
 */
const lower = (p: Vec3, sunk: number): Vec3 => (sunk === 0 ? p : { ...p, y: p.y - sunk });

function gripOf(state: Traverse, terrain: Terrain, view: View, heave: number, sunk: number): Grip | null {
  const mode = state.mode;
  if (mode.kind !== "hang" && mode.kind !== "climb") return null;
  const { hold } = mode;
  const u = mode.kind === "climb" ? mode.time / CLIMB_TIME : 0;
  const weight = Math.max(0, Math.min(1, (CLIMB_HANDS[1] - u) / (CLIMB_HANDS[1] - CLIMB_HANDS[0])));
  const [gone, stir] = mode.kind === "hang" ? [mode.gone, mode.stir] : [0, 0];
  const { ahead, side, legsAhead, legsSide, drop, fold } = mode.swing;
  const left = Math.max(0, 1 - u / CLIMB_STILL);
  const sway = swayAlong(gone, stir);
  return {
    at: lower(handsOn(hold), sunk),
    deep: hold.deep ?? Infinity,
    face: hold.kind === "ledge",
    weight,
    facing: hold.facing,
    point: (offset) => lower(pointAlong(terrain, hold, offset, view), sunk),
    hands: handsAlong(gone, stir),
    along: sway.along,
    swing: { ahead: ahead.at * left, side: (side.at + sway.lean) * left, legsAhead: legsAhead.at * left, legsSide: (legsSide.at + sway.legs) * left, drop: drop.at * left, fold: fold.at * left },
    heave,
  };
}

/** One frame of a level's traversal: the rules stepped, the body driven, the figure and cues updated. */
export function traverseFrame(f: Frame): void {
  const { traversal: tr, body: b, dt } = f;
  const t = b.translation();
  // How far her middle, which the physics moves, stands above her feet, which the rules read.
  const center = inPlay.center;
  const steered = tr.steer?.({ x: t.x, y: t.y - center, z: t.z });
  const view = steered?.view ?? f.view;
  // Without a level's own lanes, a side view holds her to the lane at z = 0, as it always has.
  const band: Band | null = steered ? steered.band : view === "side" ? { center: SIDE_PLANE_Z, half: 0 } : null;
  const v = b.linvel();
  // Ground under her middle or under the rim of her feet, so she stands, and can jump, on an edge.
  const ray = new f.rapier.Ray({ x: t.x, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 });
  let toi = Infinity;
  for (const [dx, dz] of FOOTPRINT) {
    ray.origin = { x: t.x + sized(dx), y: t.y, z: t.z + sized(dz) };
    const hit = f.world.castRay(ray, center + sized(0.4), true, undefined, undefined, undefined, b);
    if (hit) toi = Math.min(toi, (hit as unknown as { timeOfImpact?: number; toi?: number }).timeOfImpact ?? (hit as unknown as { toi: number }).toi);
  }
  const feet = { x: t.x, y: t.y - center, z: t.z };
  const told = f.takesKeys ? combine(keysIntent(f.keys), touchState.stick, touchState.jump || presses.jump) : NO_INTENT;
  // At work with her whole body she stands where she is, and asked to go on, straightens as soon as it is done.
  if (told.x !== 0 || told.y !== 0 || told.jump) tr.gesture = hurried(tr.gesture);
  // Stepped up to under what is over her, she jumps for it, and is held to it until she has it or is down again.
  let leaps = false;
  if (tr.leaping) {
    const { kind } = tr.state.mode;
    const { to, at } = tr.leaping;
    const over = at > 0.2 ? kind !== "air" : at < 0 && kind !== "ground";
    if (f.still || over || at > LEAP.longest) tr.leaping = null;
    else if (at >= 0) tr.leaping = { to, at: at + dt };
    else if (!tr.approach?.to || Math.hypot(to.x - feet.x, to.z - feet.z) < LEAP.near) {
      tr.approach = null;
      tr.leaping = { to, at: 0 };
      leaps = true;
    }
  }
  const still = f.still || tr.gesture?.kind === "work" || handing(tr.gesture) !== null || tr.leaping !== null;
  const asked = still ? (leaps ? { ...NO_INTENT, jump: true } : NO_INTENT) : told;
  if (still) tr.state = whileHeld(tr.state, told);
  tr.push = { x: told.x, y: told.y };
  presses.jump = false;
  // A direction held as the view changes carries on the way it was taking her.
  const across = view === "side" && band !== null && band.half > 0;
  const carried = carryHeld(tr.held, asked, view, across);
  tr.held = carried.held;
  const intent = carried.intent;
  const sense = {
    feet,
    velocity: { x: v.x, y: v.y, z: v.z },
    // What glides under her in a staged moment is only drawn there, and holds her all the same.
    grounded: tr.carried !== null || toi < center + sized(0.12),
    view,
    across,
    pace: tr.pace(feet),
    facing: { x: Math.sin(f.anim.yaw), z: Math.cos(f.anim.yaw) },
    prevents: tr.hands?.prevents(),
    laden: tr.hands?.carrying() === true,
    basket: tr.basket !== null,
    busy: still || tr.approach !== null || busy(tr.gesture),
    lands: tr.lands?.(feet),
    blocked: tr.blocked,
  };
  const stepped = stepTraverse(tr.terrain, tr.state, intent, sense, tr.safe, dt);
  const state = still ? whileHeld(stepped.state, told) : stepped.state;
  let drive = stepped.drive;
  tr.state = state;
  // A press's approach: a turn towards what she acts on, and a short step if one was safe. Movement
  // the player asks for, or leaving the ground, ends it.
  if (tr.approach && (intent.x !== 0 || intent.y !== 0 || state.mode.kind !== "ground")) tr.approach = null;
  if (tr.approach) {
    const a = stepApproach(tr.approach, feet, dt);
    tr.approach = a.next;
    drive = { ...drive, velocity: { x: a.velocity.x, y: drive.velocity.y, z: a.velocity.z }, face: a.face ?? drive.face };
  }
  // The same for the few steps up to what she is to get up onto. Once she stands beside it, she does.
  if (tr.comes && (still || intent.x !== 0 || intent.y !== 0 || state.mode.kind !== "ground")) tr.comes = null;
  if (tr.comes) {
    const { going, then } = tr.comes;
    const { next, velocity, face } = stepLeaving(going, feet, f.anim.yaw, null, dt);
    tr.comes = next && { going: next, then };
    drive = { ...drive, velocity: { ...(velocity ?? { x: 0, z: 0 }), y: drive.velocity.y }, face };
    if (!next) then();
  }
  // In the air she comes in under it, however far from it she jumped.
  if (tr.leaping && tr.leaping.at >= 0 && state.mode.kind === "air") {
    const [dx, dz] = [tr.leaping.to.x - feet.x, tr.leaping.to.z - feet.z];
    const d = Math.hypot(dx, dz);
    const speed = Math.min(LEAP.speed, d / Math.max(dt, LEAP.over - tr.leaping.at));
    drive = { ...drive, velocity: { x: d < 0.01 ? 0 : (dx / d) * speed, y: drive.velocity.y, z: d < 0.01 ? 0 : (dz / d) * speed } };
  }
  // A book in her hands: she turns so that it is seen that she reads.
  const reads = tr.read !== null && state.mode.kind === "ground";
  if (reads) drive = { ...drive, face: tr.read! };
  // A staged moment has her watch something: once she is done with what she was doing, she turns to it.
  const watches = tr.watch !== null && !busy(tr.gesture);
  const aside = watches ? { x: tr.watch!.x - feet.x, z: tr.watch!.z - feet.z } : null;
  const turns = aside !== null && !tr.holds && state.mode.kind === "ground" && !tr.approach && Math.hypot(aside.x, aside.z) > 0.1;
  if (turns) drive = { ...drive, face: aside! };
  // Or has her step off ground that is needed, backwards where she can: once her hands are done too.
  const leaves = tr.leaving && state.mode.kind === "ground" && !tr.approach && !busy(tr.gesture) ? stepLeaving(tr.leaving, feet, f.anim.yaw, tr.watch, dt) : null;
  if (leaves) tr.leaving = leaves.next;
  if (leaves?.velocity) drive = { ...drive, velocity: { ...leaves.velocity, y: drive.velocity.y }, face: leaves.face };
  tr.carriedFrom = tr.carried ? (tr.carriedFrom ?? { ...feet }) : null;
  if (tr.carriedFrom) tr.sitting = takenAlong(tr.sitting, tr.carriedFrom);
  // Or has her set her basket down, or take it up: she walks to where she does that, and stretches out her arm.
  if (tr.sets && !tr.sets.done && state.mode.kind === "ground" && !tr.approach && !busy(tr.gesture)) {
    const { next, velocity, face, reaches } = stepSetting(tr.sets, feet, f.anim.yaw, dt);
    tr.sets = next;
    drive = { ...drive, velocity: { ...velocity, y: drive.velocity.y }, face };
    if (reaches) {
      tr.gesture = reachFor(next.at, null, next.hands);
      tr.pending = () => {
        if (tr.sets) tr.sets = { ...tr.sets, done: true };
      };
    }
  }
  // Or has her sit down: she walks to before the seat, and stays there while she is drawn on it, out of everyone's way.
  const sat = state.mode.kind === "ground" && !tr.approach && !busy(tr.gesture) ? stepSitting(tr.sitting, tr.seat, feet, f.anim.yaw, dt, tr.way, intent.x !== 0 || intent.y !== 0 ? [] : tr.aside) : null;
  tr.sitting = sat?.next ?? null;
  // And eat there, from when she sits.
  tr.eating = sat?.next ? stepEating(tr.eating, tr.eats && sat.down === 1, dt) : null;
  if (sat?.velocity) drive = { ...drive, velocity: { ...sat.velocity, y: drive.velocity.y }, face: sat.face };
  if (sat?.place) drive = { ...drive, place: sat.place, velocity: { x: 0, y: 0, z: 0 }, gravity: 0, solid: false };
  // Or has her get up onto something: a hop, with nothing to stop her on the way.
  if (tr.hop) {
    const { next, place, face } = stepHop(tr.hop, dt);
    tr.hop = next;
    // Up there for what she is to do, she turns to that on the way.
    const at = tr.gesture?.kind === "work" ? tr.gesture.at : null;
    drive = { ...drive, place, velocity: { x: 0, y: 0, z: 0 }, gravity: 0, solid: false, face: at ? { x: at.x - place.x, z: at.z - place.z } : face };
  }
  // Or takes her along on something that glides, seated or standing, through whatever is in the way.
  const along = <T extends Vec3>(p: T): T => (tr.carried ? { ...p, x: p.x + tr.carried.x, y: p.y + tr.carried.y, z: p.z + tr.carried.z } : p);
  if (tr.carried) drive = { ...drive, place: along(sat?.place ?? tr.carriedFrom!), velocity: { x: 0, y: 0, z: 0 }, gravity: 0, solid: false };
  // Or has her haul at a sweep that is held: she steps up to it, and leans back on it with all her weight.
  const hauls = state.mode.kind === "ground" && !tr.approach && !busy(tr.gesture) && !tr.sitting ? stepHaul(tr.hauling, tr.haul, feet, f.anim.yaw, dt) : null;
  tr.hauling = hauls?.next ?? null;
  if (hauls?.velocity) drive = { ...drive, velocity: { ...hauls.velocity, y: drive.velocity.y }, face: hauls.face };
  tr.hold = hauls?.pose && hauls.next ? { sweep: hauls.next.now.sweep, at: holdAt(hauls.pose, hauls.next, feet, f.anim.yaw) } : null;
  // Or has her take hold of something with somebody: she walks to it, and from then on goes with it, her feet where the rules have them.
  const stands = state.mode.kind === "ground" && !tr.approach && !busy(tr.gesture) ? tr.holds : null;
  const holds = stands && hasHold(stands) ? comesTo(stands, { x: feet.x, z: feet.z, yaw: f.anim.yaw / DEG }, tr.short) : null;
  tr.short = holds?.short;
  if (stands && !holds) {
    const { next, velocity } = stepGoing(tr.going ?? { way: [], walked: 0 }, stands.place, feet, dt);
    tr.going = next;
    const ahead = { x: Math.sin(stands.yaw * DEG), z: Math.cos(stands.yaw * DEG) };
    drive = { ...drive, velocity: { ...(velocity ?? { x: 0, z: 0 }), y: drive.velocity.y }, face: velocity ? null : ahead };
  }
  if (holds) {
    drive = { ...drive, place: { ...holds.place, y: feet.y }, velocity: { x: 0, y: 0, z: 0 }, gravity: 0, solid: false, face: null };
    f.anim.yaw = holds.yaw * DEG;
  }
  // Or a sweep has caught her, and she goes where it takes her, through whatever is in the way.
  if (tr.taken) tr.taken = { ...tr.taken, now: { ...tr.taken.now, u: Math.min(1, tr.taken.now.u + dt / tr.taken.now.seconds) } };
  const taken = tr.taken && { ...takenPlace(tr.taken.def, tr.taken.now), pose: takenPose(tr.taken.now) };
  if (taken) drive = { ...drive, place: taken.feet, velocity: { x: 0, y: 0, z: 0 }, gravity: 0, solid: false, face: { x: Math.sin(taken.yaw), z: Math.cos(taken.yaw) } };
  // Something she carries, or the basket on her arm, ruled a move out: she hesitates over it, which shows why.
  // Where there is no way up from where she hangs, she looks up at what is over her.
  const over = drive.refused === "room" && state.mode.kind === "hang" ? { ...state.mode.hold.top, y: state.mode.hold.grip + sized(0.6) } : null;
  if (drive.refused) tr.gesture = hesitate(tr.gesture, drive.refused, over);
  // In water too deep to stand in with her hands full, she lets go of what she carries at once, and
  // of whatever she was doing with it.
  if (drive.letsGo && tr.hands?.carrying()) {
    dropReach(tr);
    if (tr.gesture?.kind === "hesitate") tr.gesture = null;
    tr.hands.letGo?.();
  }
  // As her hand arrives, the thing changes hands and what she does takes effect, once.
  const meets = handsMeet(tr.gesture, dt);
  tr.gesture = stepGesture(tr.gesture, dt);
  if (!tr.gesture) tr.does = stepDoing(tr.does, dt);
  if (meets) {
    const pending = tr.pending;
    tr.pending = null;
    pending?.();
  }
  const gesture = gesturePose(tr.gesture);

  // The body: collisions off while she is held in place, gravity as the rules say, and a place or a velocity.
  const was = last.get(tr) ?? { solid: true, note: "", depth: 0, lane: null };
  // Her capsule has no friction, and keeps none against a wall's, so she doesn't stick to a wall she
  // jumps into: she slides down it to the edge she can catch.
  if (!last.has(tr) && f.capsule) f.capsule.setFrictionCombineRule(f.rapier.CoefficientCombineRule.Min);
  if (f.capsule && drive.solid !== was.solid) f.capsule.setSolverGroups(drive.solid ? 0xffffffff : 0);
  if (b.gravityScale() !== drive.gravity) b.setGravityScale(drive.gravity, true);
  // Across the lane: held on it once she is on it, and otherwise led towards it, never put there.
  const held = onLane(band, t.z) ? band!.center : null;
  if (held !== was.lane) {
    if (held !== null) b.setTranslation({ x: t.x, y: t.y, z: held }, true);
    b.setEnabledTranslations(true, true, held === null, true);
  }
  const z = (value: number) => held ?? value;
  let at = feet;
  if (drive.place) {
    at = { ...drive.place, z: z(drive.place.z) };
    b.setTranslation({ x: at.x, y: at.y + center, z: at.z }, true);
    b.setLinvel({ x: drive.velocity.x, y: drive.velocity.y ?? 0, z: held !== null ? 0 : drive.velocity.z }, true);
  } else {
    const vz = held !== null ? 0 : bandVelocity(band, t.z, drive.velocity.z, dt);
    b.setLinvel({ x: drive.velocity.x, y: drive.velocity.y ?? v.y, z: vz }, true);
  }
  // What she hangs from gives under her, and she goes down with it: she is drawn as much lower, and as
  // she lets go falls from there. Where she is for the rules stays where she caught it.
  if (state.mode.kind === "hang") {
    tr.sunk = tr.sinks?.(state.mode.hold.shape, handsOn(state.mode.hold), state.mode.time) ?? 0;
    tr.letGoAt = null;
  } else if (tr.sunk > 0) {
    const up = at.y - groundBelow(tr.terrain, at.x, at.z, at.y + 0.05);
    tr.letGoAt ??= { sunk: tr.sunk, up: Math.max(up, 0.01) };
    tr.sunk = Number.isFinite(up) && !sense.grounded && up > 0.02 ? sunkFalling(tr.letGoAt.sunk, tr.letGoAt.up, up) : 0;
  }
  if (f.turn) f.turn.position.y = -center - tr.sunk;
  playerState.position.set(at.x, at.y + center, at.z);
  playerState.going = { x: drive.velocity.x, z: held !== null ? 0 : drive.velocity.z };

  // Turn: to what she holds or slides down, else towards where she goes.
  const a = f.anim;
  const going = Math.hypot(drive.velocity.x, drive.velocity.z) > 0.05 ? { x: drive.velocity.x, z: drive.velocity.z } : null;
  const face = drive.face ?? going;
  if (face) {
    let d = Math.atan2(face.x, face.z) - a.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    a.yaw += d * (1 - Math.exp(-dt * (reads || turns || taken || leaves?.face || sat?.face || hauls?.face || stands ? 6 : drive.face ? 20 : 10)));
  }
  if (f.turn) f.turn.rotation.y = a.yaw;

  const measured = drive.place ? 0 : Math.hypot(v.x, v.z);
  a.speed += (measured - a.speed) * (1 - Math.exp(-dt * 12));
  f.feet.x = at.x;
  f.feet.y = at.y;
  f.feet.z = at.z;
  playerState.yaw = a.yaw;
  // What she carries, in her hands in front of her, turned with her: raised as she hesitates over
  // it, lowered as she keeps it, and on its way from where it rested, or to where it will rest, while
  // it changes hands.
  const carrying = tr.hands?.carrying() === true;
  const swimming = drive.pose === "swim";
  const lift = Math.max(-0.5, Math.min(1, gesture.lift));
  tr.lift += (lift - tr.lift) * (1 - Math.exp(-dt * 10));
  const thing = carrying ? (tr.hands?.thing?.() ?? null) : null;
  const carriedAt = heldAt(at, a.yaw, tr.lift, thing);
  tr.raised += ((reads ? 1 : 0) - tr.raised) * (1 - Math.exp(-dt * 7));
  if (!carrying) tr.raised = 0;
  const book = thing && tr.raised > 0.001 ? readAt(carriedAt, gripsAt(carriedAt, at, a.yaw, thing), at, a.yaw, tr.raised, thing) : null;
  const base = book?.hold ?? carriedAt;
  // What she strikes with goes with her hands: up from her hold, down as it lands, and back.
  const work = tr.gesture?.kind === "work" && state.mode.kind === "ground" ? tr.gesture : null;
  const pose = work && workAt({ how: work.how, ahead: Math.hypot(work.at.x - at.x, work.at.z - at.z), height: work.at.y - at.y, tool: work.tool, basket: tr.basket, sinks: work.sinks }, work.t, work.kept);
  // What a staged moment has her do where she stands, once her hands are done with what she was doing.
  const does = tr.does && !tr.gesture && state.mode.kind === "ground" && !carrying && !(tr.basket && tr.does.how === "hem") ? workAt({ how: tr.does.how, ahead: 0, height: 0, tool: null, basket: tr.basket }, tr.does.t) : null;
  // Her arm stretched out to where her basket stands, or is to stand.
  const hands = state.mode.kind === "ground" ? handing(tr.gesture) : null;
  const sets = hands && tr.gesture?.kind === "reach" && tr.gesture.hands ? { ...hands, at: tr.gesture.hands.thing, yaw: tr.gesture.hands.yaw } : null;
  const handle = sets && tr.gesture?.kind === "reach" ? { x: tr.gesture.at.x - at.x, y: tr.gesture.at.y - at.y, z: tr.gesture.at.z - at.z } : null;
  const reaches = sets && handle ? atHandle({ x: Math.cos(a.yaw) * handle.x - Math.sin(a.yaw) * handle.z, y: handle.y, z: Math.sin(a.yaw) * handle.x + Math.cos(a.yaw) * handle.z }, sets) : null;
  // What she lifts by its end goes up between her palms.
  playerState.hoists = work?.hoists !== undefined && pose?.hoists ? { object: work.hoists, by: pose.hoists.by * pose.weight, at: inFront(pose.hoists.at, at, a.yaw) } : null;
  playerState.bores = work?.how === "bore" ? { t: work.t, at: work.at } : null;
  // A tool with a handle lies in her right hand all the while, wherever that goes, a blow included.
  const beside = thing?.haft ? haftTool(thing.haft) : null;
  const swung = pose?.tool && carrying && !beside && work?.hands?.way !== "take" ? pose : null;
  const hold = carrying ? (taken ? inTakenHand(taken.pose, at, a.yaw) : swung ? swungAt(base, swung, at, a.yaw) : (handedAt(tr.gesture, base) ?? base)) : null;
  playerState.held = hold;
  playerState.heldTurn = swung ? swungTurn(a.yaw, swung) : null;
  playerState.heldTilt = (book?.tilt ?? 0) * (handedWeight(tr.gesture) ?? 1);
  const handed = handedWeight(tr.gesture);
  const restYaw = tr.gesture && tr.gesture.kind !== "hesitate" ? tr.gesture.hands?.yaw : undefined;
  playerState.heldYaw = handed === null || restYaw === undefined || Number.isNaN(restYaw) ? a.yaw : turnToward(restYaw, a.yaw, handed);
  const g = tr.gesture;
  playerState.beside = beside && { tool: beside, handing: handed === null ? null : { weight: handed, at: (held) => handedAt(g, held) ?? held, yaw: restYaw === undefined || Number.isNaN(restYaw) ? a.yaw : restYaw } };
  const seated = sat && tr.sitting && sat.down > 0 ? seatedAt(along(tr.sitting.seat), at.y, sat.down, tr.eating, tr.table, tr.basket !== null) : null;
  // What her work has her look at, as what is in her hands, or else its place, and the table as she eats with nothing to watch.
  const before = (v: Vec3): Vec3 => inFront(v, at, a.yaw);
  const kept = hold ?? (tr.basket && f.hung ? f.hung.getWorldPosition(basketAt) : null);
  const look = gesture.look === "held" ? kept : reads && gesture.look === null ? hold : gesture.look === "point" && g ? (pose?.look ? before(pose.look) : g.at) : watches ? tr.watch : does?.look ? before(does.look) : seated?.look ? before(seated.look) : null;
  const vy = drive.place ? 0 : (drive.velocity.y ?? v.y);
  // As she goes clear she slows, and as ice she stands still.
  f.elli?.update(dt * (1 - (tr.water?.clear ?? 0)), {
    speed: drive.pose === "swim" || drive.pose === "dive" ? Math.hypot(drive.velocity.x, drive.velocity.z, drive.velocity.y ?? 0) : a.speed,
    backs: leaves?.backs,
    short: drive.short,
    grounded: sense.grounded || taken !== null,
    jumped: drive.jumped,
    airTime: state.airTime,
    facingYaw: a.yaw,
    position: lower(f.feet, tr.sunk),
    pose: drive.pose,
    heading: Math.atan2(vy, Math.hypot(drive.velocity.x, drive.velocity.z)),
    hold: beside || taken ? null : hold,
    beside: beside && !taken && state.mode.kind !== "hang" && state.mode.kind !== "climb" ? { lift: tr.lift } : null,
    grips: hold && !taken ? (book && hold === base ? book.grips : gripsAt(swung ? base : hold, at, a.yaw, thing)) : null,
    basket: tr.basket && f.hung ? { hoop: tr.basket, drawn: f.hung, floor: groundBelow(tr.terrain, at.x, at.z, at.y + 0.05), lift: carrying ? 0 : Math.max(0, tr.lift), handed: sets } : null,
    palms: book && hold === base ? book.palms : null,
    grip: gripOf(state, tr.terrain, view, gesture.heave, tr.sunk),
    slope: state.mode.kind === "slide" ? slopeOf(tr.terrain, state.mode.slope) : undefined,
    room: swimming ? swimRoom(tr.terrain, at, a.yaw) : undefined,
    toes: sized(TIPTOE.heels) * gesture.toes,
    reach: g?.kind === "reach" && gesture.reach > 0 ? { at: g.at, weight: gesture.reach } : null,
    crouch: gesture.crouch > 0 ? { depth: sized(MOVE.squat.depth) * gesture.crouch, lean: MOVE.squat.lean * gesture.crouch } : null,
    work: pose ?? reaches ?? taken?.pose ?? (holds ? elliHolds(holds.now) : null) ?? hauls?.pose ?? seated ?? does,
    seat: tr.sitting?.from ? along(tr.sitting.seat) : null,
    look,
  });

  // How she walks now, for the prints she leaves in snow.
  if (walks.asked && f.elli) {
    const ground = state.mode.kind === "ground";
    walks.of.set(ELLI_WALKS, { at: { x: at.x, y: at.y, z: at.z }, yaw: a.yaw, height: inPlay.height, walks: !taken && !sat?.down && !tr.carriedFrom && (tr.water?.clear ?? 0) === 0, ground: ground && sense.grounded, glides: drive.pose === "glide", feet: feetOf(f.elli.bones, at.y), paws: false });
  }

  // The shadow under her while she is off the ground, on the ground or the water below.
  const water = waterAt(tr.terrain, at);
  if (f.shadow) {
    const ground = groundBelow(tr.terrain, at.x, at.z, at.y + 0.05);
    const surface = tr.terrain.water.find((w) => at.x >= w.min.x && at.x <= w.max.x && at.z >= w.min.z && at.z <= w.max.z && w.max.y <= at.y + 0.05)?.max.y;
    const floor = Math.max(ground, surface ?? -Infinity);
    const height = at.y - floor;
    const show = Number.isFinite(floor) && height > 0.15 && height < 12 && drive.pose !== "swim" && drive.pose !== "dive";
    f.shadow.visible = show;
    if (show) {
      f.shadow.position.set(at.x, floor + 0.02, at.z);
      (f.shadow.material as MeshBasicMaterial).opacity = 0.45 * Math.max(0.3, 1 - height / 6);
    }
  }

  // What the page shows: the controls' hint, and the tint under water.
  const depth = water ? Math.max(0, water.surface - (at.y + sized(HEAD))) : 0;
  const hangs = state.mode.kind === "hang" ? state.mode.hold.shape : null;
  const note = `${drive.pose}:${drive.canDive}:${drive.canClimb}:${drive.tooDeep}:${drive.canMove}:${hangs ?? ""}`;
  if (note !== was.note) tr.onPose({ pose: drive.pose, canDive: drive.canDive, canClimb: drive.canClimb, tooDeep: drive.tooDeep, canMove: drive.canMove, hangs });
  const deeper = Math.abs(depth - was.depth) > 0.02 || (depth === 0) !== (was.depth === 0);
  if (deeper) tr.onSubmerged(depth);
  last.set(tr, { solid: drive.solid, note, depth: deeper ? depth : was.depth, lane: held });
}
