import { useFrame } from "@react-three/fiber";
import { CapsuleCollider, RigidBody, useRapier, type RapierCollider, type RapierRigidBody } from "@react-three/rapier";
import { SIDE_PLANE_Z, moveDirection, readInput, type View } from "../lib/controls";
import { playerState, useKeys } from "./input";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import type { Group, Mesh } from "three";
import { SPEED } from "../lib/locomotion";
import type { LookTarget } from "../lib/look";
import { body as inPlay, paced, sized } from "../lib/traversal/body";
import { Elli, type ElliHandle } from "./Elli";
import { rebuilt, traverseFrame, type TraversalSetup } from "./traverse";
import { useFigure } from "./useFigure";

/** The grown Elli's take-off speed, `paced` for the figure in play. */
const JUMP = 5.6;
// The capsule matches the height of the figure in play, 1.66 m for the grown Elli: see
// ../lib/traversal/body.ts. Its centre, which `playerState.position` follows, stands `center` of
// that body above her feet.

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
  /**
   * A level's traversal: its terrain, paces and touch controls. Without it, as in the regular game,
   * Elli moves as she always has.
   */
  traversal?: TraversalSetup;
  /** In a level, how far she has sat down, from 0 to 1, as on a stone at a dead end: a rough stand-in that lowers her. */
  seat?: MutableRefObject<{ seat: number }>;
  /** Hides her while the view is as through her eyes. */
  hidden?: boolean;
  /** In a level: a glow of her that shows through what fully hides her (./glow.ts). */
  glow?: boolean;
}

/** How far sitting lowers the grown Elli, in metres: `sized` for the figure in play. */
const SEAT_DROP = 0.42;

/** The player: Elli, moved by a Rapier capsule, walking by default and running with Shift. */
export function ElliPlayer({ view, active, paused, targets, debug, traversal, seat, hidden = false, glow = false }: ElliPlayerProps) {
  const body = useRef<RapierRigidBody>(null);
  const capsule = useRef<RapierCollider>(null);
  const shadow = useRef<Mesh>(null);
  const turn = useRef<Group>(null);
  const elli = useRef<ElliHandle>(null);
  const takesKeys = active && !paused;
  const keys = useKeys(takesKeys);
  const { rapier, world } = useRapier();
  const anim = useRef({ yaw: START_YAW, jumpHeld: false, airTime: 0, speed: 0 });
  const feet = useRef({ x: 0, y: 0, z: 0 });
  const seated = useRef(0);
  // The figure in play. Her capsule is the size of her body, so for a figure of another size her body
  // is built anew (it is keyed by the figure), where she stood: on the same feet, facing the same way.
  // What she wears and how she is made change nothing here.
  const { figure } = useFigure();
  /** The size her body was last built for, and whether a frame has yet said where her feet are. */
  const built = useRef({ scale: inPlay.scale, stood: false });
  const spot = useMemo<[number, number, number]>(
    () => (built.current.stood ? [feet.current.x, feet.current.y + inPlay.center, feet.current.z] : [startX, inPlay.center + 0.1, startZ]),
    // Once for each figure: where her feet were as the figure changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [figure],
  );
  useEffect(() => {
    if (built.current.scale === inPlay.scale) return;
    built.current.scale = inPlay.scale;
    if (turn.current) turn.current.rotation.y = anim.current.yaw;
    if (traversal) rebuilt(traversal);
  }, [figure, traversal]);

  useEffect(() => {
    const b = body.current;
    // A level's traversal leads her onto a lane and holds her there itself (./traverse.ts).
    if (!b || traversal) return;
    if (view === "side") {
      const t = b.translation();
      b.setTranslation({ x: t.x, y: t.y, z: SIDE_PLANE_Z }, true);
      b.setEnabledTranslations(true, true, false, true);
    } else {
      b.setEnabledTranslations(true, true, true, true);
    }
    // A body built anew for another figure is held to the lane again.
  }, [view, traversal, figure]);

  useFrame((_, rawDt) => {
    const b = body.current;
    // A frame in which no time passes, as the paused world's redraw, changes nothing: stepping her
    // with no keys there would drop a run she has gathered or a dive she is holding for.
    if (!b || rawDt === 0) return;
    // Between a change of figure and her body being built anew for it, the rules would measure from a
    // body the physics doesn't have yet: nothing moves until it does.
    if (built.current.scale !== inPlay.scale) return;
    built.current.stood = true;
    // A hidden tab can hand over a long frame; don't let the animation leap.
    const dt = Math.min(rawDt, 1 / 20);
    const a = anim.current;
    // How far her middle, which the physics moves, stands above her feet.
    const center = inPlay.center;
    if (playerState.teleport) {
      const { x, z, y = 0 } = playerState.teleport;
      // A level puts her on the lane itself; the walk's side view keeps her at z = 0.
      b.setTranslation({ x, y: y + center + 0.1, z: view === "side" && !traversal ? SIDE_PLANE_Z : z }, true);
      b.setLinvel({ x: 0, y: 0, z: 0 }, true);
      playerState.teleport = null;
      traversal?.reset();
    }
    if (traversal) {
      const pressed = !takesKeys ? NO_KEYS : HOLD.length ? new Set([...keys.current, ...HOLD]) : keys.current;
      traverseFrame({ traversal, body: b, capsule: capsule.current, shadow: shadow.current, elli: elli.current, turn: turn.current, anim: a, feet: feet.current, keys: pressed, takesKeys, view, world, rapier, dt });
      if (seat && turn.current) {
        seated.current += ((seat.current.seat ?? 0) - seated.current) * (1 - Math.exp(-dt * 8));
        turn.current.position.y = -center - sized(SEAT_DROP) * seated.current;
      }
      if (debug && elli.current) {
        elliDebug.clip = elli.current.clip;
        elliDebug.target = elli.current.target ?? "";
        elliDebug.speed = a.speed;
      }
      return;
    }
    const pressed = !takesKeys ? NO_KEYS : HOLD.length ? new Set([...keys.current, ...HOLD]) : keys.current;
    const input = readInput(pressed);
    const running = pressed.has("ShiftLeft") || pressed.has("ShiftRight");
    const dir = moveDirection(input, view);
    const speed = paced(running ? SPEED.run : SPEED.walk);
    const v = b.linvel();
    b.setLinvel({ x: dir.x * speed, y: v.y, z: view === "side" ? 0 : dir.z * speed }, true);

    const t = b.translation();
    const ray = new rapier.Ray({ x: t.x, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 });
    const hit = world.castRay(ray, center + sized(0.4), true, undefined, undefined, undefined, b);
    const toi = hit ? ((hit as unknown as { timeOfImpact?: number; toi?: number }).timeOfImpact ?? (hit as unknown as { toi: number }).toi) : Infinity;
    const grounded = toi < center + sized(0.08);
    const jumped = input.jump && !a.jumpHeld && grounded;
    if (jumped) b.setLinvel({ x: dir.x * speed, y: paced(JUMP), z: view === "side" ? 0 : dir.z * speed }, true);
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
    feet.current.y = t.y - center;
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
    <>
      <RigidBody key={figure} ref={body} colliders={false} position={spot} enabledRotations={[false, false, false]} canSleep={false}>
        <CapsuleCollider ref={capsule} args={[inPlay.half, inPlay.radius]} friction={0} />
        <group ref={turn} position={[0, -inPlay.center, 0]} visible={active && !hidden}>
          <Elli ref={elli} targets={targets} debug={debug} glow={glow} />
        </group>
      </RigidBody>
      {traversal && (
        // A soft shadow on the ground straight under her while she is off it, to judge a jump by.
        <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={2}>
          <circleGeometry args={[sized(0.32), 24]} />
          <meshBasicMaterial color="#000" transparent opacity={0.35} depthWrite={false} />
        </mesh>
      )}
    </>
  );
}
