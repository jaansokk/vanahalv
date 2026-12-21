import { useFrame } from "@react-three/fiber";
import { CapsuleCollider, RigidBody, useRapier, type RapierRigidBody } from "@react-three/rapier";
import { SIDE_PLANE_Z, moveDirection, readInput, type View } from "../lib/controls";
import { playerState, useKeys } from "./input";
import { useEffect, useRef } from "react";
import type { Group } from "three";
import { SPEED } from "../lib/locomotion";
import type { LookTarget } from "../lib/look";
import { Elli, type ElliHandle } from "./Elli";

const JUMP = 5.6;
const RADIUS = 0.28;
// The capsule matches Elli's height of about 1.66 m.
const HALF = 0.55;
/** How far the capsule's centre, which `playerState.position` follows, stands above Elli's feet. */
export const CENTER = HALF + RADIUS;

/** Read by the HUD's debug readout. */
export const elliDebug = { clip: "", target: "", speed: 0 };

// For screenshots and checks without a keyboard: ?start=x,z places Elli, ?face=degrees turns
// her, and ?hold=KeyD,ShiftLeft holds keys down from the start.
const params = new URLSearchParams(window.location.search);
const [startX = -3, startZ = 1.5] = (params.get("start") ?? "").split(",").filter(Boolean).map(Number);
const START_YAW = params.has("face") ? (Number(params.get("face")) * Math.PI) / 180 : Math.PI / 2;
const HOLD = (params.get("hold") ?? "").split(",").filter(Boolean);
const NO_KEYS: ReadonlySet<string> = new Set();

interface ElliPlayerProps {
  view: View;
  /** False in the dream, where Elli is hidden and takes no input. */
  active: boolean;
  /** True during a move between scenes, when Elli stays in view but stands still and takes no keys. */
  paused: boolean;
  targets: readonly LookTarget[];
  debug: boolean;
}

/** The player: Elli, moved by a Rapier capsule, walking by default and running with Shift. */
export function ElliPlayer({ view, active, paused, targets, debug }: ElliPlayerProps) {
  const body = useRef<RapierRigidBody>(null);
  const turn = useRef<Group>(null);
  const elli = useRef<ElliHandle>(null);
  const takesKeys = active && !paused;
  const keys = useKeys(takesKeys);
  const { rapier, world } = useRapier();
  const anim = useRef({ yaw: START_YAW, jumpHeld: false, airTime: 0, speed: 0 });
  const feet = useRef({ x: 0, y: 0, z: 0 });

  useEffect(() => {
    const b = body.current;
    if (!b) return;
    if (view === "side") {
      const t = b.translation();
      b.setTranslation({ x: t.x, y: t.y, z: SIDE_PLANE_Z }, true);
      b.setEnabledTranslations(true, true, false, true);
    } else {
      b.setEnabledTranslations(true, true, true, true);
    }
  }, [view]);

  useFrame((_, rawDt) => {
    const b = body.current;
    if (!b) return;
    // A hidden tab can hand over a long frame; don't let the animation leap.
    const dt = Math.min(rawDt, 1 / 20);
    const a = anim.current;
    if (playerState.teleport) {
      const { x, z, y = 0 } = playerState.teleport;
      b.setTranslation({ x, y: y + CENTER + 0.1, z: view === "side" ? SIDE_PLANE_Z : z }, true);
      b.setLinvel({ x: 0, y: 0, z: 0 }, true);
      playerState.teleport = null;
    }
    const pressed = !takesKeys ? NO_KEYS : HOLD.length ? new Set([...keys.current, ...HOLD]) : keys.current;
    const input = readInput(pressed);
    const running = pressed.has("ShiftLeft") || pressed.has("ShiftRight");
    const dir = moveDirection(input, view);
    const speed = running ? SPEED.run : SPEED.walk;
    const v = b.linvel();
    b.setLinvel({ x: dir.x * speed, y: v.y, z: view === "side" ? 0 : dir.z * speed }, true);

    const t = b.translation();
    const ray = new rapier.Ray({ x: t.x, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 });
    const hit = world.castRay(ray, CENTER + 0.4, true, undefined, undefined, undefined, b);
    const toi = hit ? ((hit as unknown as { timeOfImpact?: number; toi?: number }).timeOfImpact ?? (hit as unknown as { toi: number }).toi) : Infinity;
    const grounded = toi < CENTER + 0.08;
    const jumped = input.jump && !a.jumpHeld && grounded;
    if (jumped) b.setLinvel({ x: dir.x * speed, y: JUMP, z: view === "side" ? 0 : dir.z * speed }, true);
    a.jumpHeld = input.jump;
    a.airTime = grounded ? 0 : a.airTime + dt;
    playerState.position.set(t.x, t.y, t.z);

    // Turn towards the direction of travel.
    if (Math.hypot(dir.x, dir.z) > 0) {
      let d = Math.atan2(dir.x, dir.z) - a.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      a.yaw += d * (1 - Math.exp(-dt * 10));
    }
    if (turn.current) turn.current.rotation.y = a.yaw;

    // The speed the body actually moves at, so a walk into a rock doesn't stride in place.
    const measured = Math.hypot(v.x, v.z);
    a.speed += (measured - a.speed) * (1 - Math.exp(-dt * 12));
    feet.current.x = t.x;
    feet.current.y = t.y - CENTER;
    feet.current.z = t.z;
    elli.current?.update(dt, {
      speed: a.speed,
      grounded,
      jumped,
      airTime: a.airTime,
      facingYaw: a.yaw,
      position: feet.current,
    });
    if (debug && elli.current) {
      elliDebug.clip = elli.current.clip;
      elliDebug.target = elli.current.target ?? "";
      elliDebug.speed = a.speed;
    }
  });

  return (
    <RigidBody ref={body} colliders={false} position={[startX, CENTER + 0.1, startZ]} enabledRotations={[false, false, false]} canSleep={false}>
      <CapsuleCollider args={[HALF, RADIUS]} friction={0} />
      <group ref={turn} position={[0, -CENTER, 0]} visible={active}>
        <Elli ref={elli} targets={targets} debug={debug} />
      </group>
    </RigidBody>
  );
}
