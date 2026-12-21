// A level's traversal in the world: each frame, reads what the physics senses about Elli and what the
// player asks, steps the traversal rules (../lib/traversal/step.ts) and drives her body, her figure
// and the cues around her. The regular game doesn't use it. See ../lib/level/README.md.

import type { RapierCollider, RapierRigidBody, useRapier } from "@react-three/rapier";
import type { Group, Mesh, MeshBasicMaterial } from "three";
import { SIDE_PLANE_Z, type View } from "../lib/controls";
import { bandVelocity, onLane, type Band } from "../lib/level/turns";
import { CENTER, type Vec3 } from "../lib/traversal/body";
import type { SafeSpot } from "../lib/traversal/catch";
import { NO_INTENT, carryHeld, combine, keysIntent, type Held, type Pace } from "../lib/traversal/intent";
import { START, restart, stepTraverse, type Pose, type Traverse } from "../lib/traversal/step";
import { groundBelow, waterAt, type Terrain } from "../lib/traversal/terrain";
import type { ElliHandle } from "./Elli";
import { playerState } from "./input";
import { presses, touchState } from "./touch";

/** What the movement shows the player: what Elli is doing, and whether a dive is possible. */
export interface PoseNote {
  pose: Pose;
  canDive: boolean;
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
  /** The movement's state now. */
  state: Traverse;
  /** A direction held across a change of view, which carries on until it changes. */
  held: Held | null;
  /** Puts her back on her feet, as a restore does. */
  reset(): void;
}

export function createTraversal(
  terrain: Terrain,
  pace: TraversalSetup["pace"],
  safe: SafeSpot,
  onPose: TraversalSetup["onPose"],
  onSubmerged: TraversalSetup["onSubmerged"],
  steer?: TraversalSetup["steer"],
): TraversalSetup {
  const setup: TraversalSetup = {
    terrain,
    pace,
    safe,
    onPose,
    onSubmerged,
    steer,
    state: START,
    held: null,
    reset() {
      setup.state = restart(setup.state);
      setup.held = null;
    },
  };
  return setup;
}

type Rapier = ReturnType<typeof useRapier>;

interface Frame {
  traversal: TraversalSetup;
  body: RapierRigidBody;
  capsule: RapierCollider | null;
  shadow: Mesh | null;
  elli: ElliHandle | null;
  turn: Group | null;
  anim: { yaw: number; speed: number };
  feet: Vec3;
  keys: ReadonlySet<string>;
  takesKeys: boolean;
  view: View;
  world: Rapier["world"];
  rapier: Rapier["rapier"];
  dt: number;
}

// What the frame last told the body and the page, so it changes them only when they change, and
// the lane her body is held to, if any.
const last = new WeakMap<TraversalSetup, { solid: boolean; note: string; depth: number; lane: number | null }>();

/** Where under her the ground is looked for: her middle and the rim of her feet. */
const FOOTPRINT = [
  [0, 0],
  [0.2, 0],
  [-0.2, 0],
  [0, 0.2],
  [0, -0.2],
] as const;

/** How high her head is above her feet, for whether it is under water. */
const HEAD = 1.55;

/** One frame of a level's traversal: the rules stepped, the body driven, the figure and cues updated. */
export function traverseFrame(f: Frame): void {
  const { traversal: tr, body: b, dt } = f;
  const t = b.translation();
  const steered = tr.steer?.({ x: t.x, y: t.y - CENTER, z: t.z });
  const view = steered?.view ?? f.view;
  // Without a level's own lanes, a side view holds her to the lane at z = 0, as it always has.
  const band: Band | null = steered ? steered.band : view === "side" ? { center: SIDE_PLANE_Z, half: 0 } : null;
  const v = b.linvel();
  // Ground under her middle or under the rim of her feet, so she stands, and can jump, on an edge.
  const ray = new f.rapier.Ray({ x: t.x, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 });
  let toi = Infinity;
  for (const [dx, dz] of FOOTPRINT) {
    ray.origin = { x: t.x + dx, y: t.y, z: t.z + dz };
    const hit = f.world.castRay(ray, CENTER + 0.4, true, undefined, undefined, undefined, b);
    if (hit) toi = Math.min(toi, (hit as unknown as { timeOfImpact?: number; toi?: number }).timeOfImpact ?? (hit as unknown as { toi: number }).toi);
  }
  const feet = { x: t.x, y: t.y - CENTER, z: t.z };
  const asked = f.takesKeys ? combine(keysIntent(f.keys), touchState.stick, touchState.jump || presses.jump) : NO_INTENT;
  presses.jump = false;
  // A direction held as the view changes carries on the way it was taking her.
  const carried = carryHeld(tr.held, asked, view);
  tr.held = carried.held;
  const intent = carried.intent;
  const sense = {
    feet,
    velocity: { x: v.x, y: v.y, z: v.z },
    grounded: toi < CENTER + 0.12,
    view,
    pace: tr.pace(feet),
    facing: { x: Math.sin(f.anim.yaw), z: Math.cos(f.anim.yaw) },
  };
  const { state, drive } = stepTraverse(tr.terrain, tr.state, intent, sense, tr.safe, dt);
  tr.state = state;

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
    b.setTranslation({ x: at.x, y: at.y + CENTER, z: at.z }, true);
    b.setLinvel({ x: drive.velocity.x, y: drive.velocity.y ?? 0, z: held !== null ? 0 : drive.velocity.z }, true);
  } else {
    const vz = held !== null ? 0 : bandVelocity(band, t.z, drive.velocity.z, dt);
    b.setLinvel({ x: drive.velocity.x, y: drive.velocity.y ?? v.y, z: vz }, true);
  }
  playerState.position.set(at.x, at.y + CENTER, at.z);

  // Turn: to what she holds or slides down, else towards where she goes.
  const a = f.anim;
  const going = Math.hypot(drive.velocity.x, drive.velocity.z) > 0.05 ? { x: drive.velocity.x, z: drive.velocity.z } : null;
  const face = drive.face ?? going;
  if (face) {
    let d = Math.atan2(face.x, face.z) - a.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    a.yaw += d * (1 - Math.exp(-dt * (drive.face ? 20 : 10)));
  }
  if (f.turn) f.turn.rotation.y = a.yaw;

  const measured = drive.place ? 0 : Math.hypot(v.x, v.z);
  a.speed += (measured - a.speed) * (1 - Math.exp(-dt * 12));
  f.feet.x = at.x;
  f.feet.y = at.y;
  f.feet.z = at.z;
  const vy = drive.place ? 0 : (drive.velocity.y ?? v.y);
  f.elli?.update(dt, {
    speed: drive.pose === "swim" || drive.pose === "dive" ? Math.hypot(drive.velocity.x, drive.velocity.z, drive.velocity.y ?? 0) : a.speed,
    grounded: sense.grounded,
    jumped: drive.jumped,
    airTime: state.airTime,
    facingYaw: a.yaw,
    position: f.feet,
    pose: drive.pose,
    heading: Math.atan2(vy, Math.hypot(drive.velocity.x, drive.velocity.z)),
  });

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
  const depth = water ? Math.max(0, water.surface - (at.y + HEAD)) : 0;
  const note = `${drive.pose}:${drive.canDive}`;
  if (note !== was.note) tr.onPose({ pose: drive.pose, canDive: drive.canDive });
  const deeper = Math.abs(depth - was.depth) > 0.02 || (depth === 0) !== (was.depth === 0);
  if (deeper) tr.onSubmerged(depth);
  last.set(tr, { solid: drive.solid, note, depth: deeper ? depth : was.depth, lane: held });
}
