import { useFrame } from "@react-three/fiber";
import { CapsuleCollider, RigidBody, useRapier, type RapierCollider, type RapierRigidBody } from "@react-three/rapier";
import { SIDE_PLANE_Z, moveDirection, readInput, type View } from "../lib/controls";
import { playerState, useKeys } from "./input";
import { useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject, type ReactNode } from "react";
import type { Group, Mesh } from "three";
import { SPEED } from "../lib/locomotion";
import type { LookTarget } from "../lib/look";
import { body as inPlay, paced, sized } from "../lib/traversal/body";
import { Elli, type ElliHandle } from "./Elli";
import { glowWith } from "./glow";
import { restAt } from "./hangOnArm";
import { Icing, mayMelt } from "./ice";
import { traverseFrame, type TraversalSetup } from "./traverse";

/** The grown Elli's take-off speed, `paced` for Elli's body. */
const JUMP = 5.6;
// The capsule matches Elli's height of 1.15 m: see ../lib/traversal/body.ts. Its centre, which
// `playerState.position` follows, stands `center` of that body above her feet.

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
  /** In a level, asked each frame: whether she is held where she is, as while a moment is staged. Keys held down meanwhile move her again once she isn't. */
  held?: () => boolean;
  /** In a level, how far she has sat down, from 0 to 1, as on a stone at a dead end: a rough stand-in that lowers her. */
  seat?: MutableRefObject<{ seat: number }>;
  /** Hides her while the view is as through her eyes. */
  hidden?: boolean;
  /** In a level: a glow of her that shows through what fully hides her (./glow.ts). */
  glow?: boolean;
  /** In a level: whether a staged moment may turn her to water, so that what she wears then is ready. */
  melts?: boolean;
  /** In a level: what draws the basket that hangs from her arm (../lib/level/onArm.ts), or nothing. */
  basket?: ReactNode;
}

/** How far sitting lowers the grown Elli, in metres: `sized` for Elli's body. */
const SEAT_DROP = 0.42;

/** The player: Elli, moved by a Rapier capsule, walking by default and running with Shift. */
export function ElliPlayer({ view, active, paused, targets, debug, traversal, held, seat, hidden = false, glow = false, melts = false, basket }: ElliPlayerProps) {
  const body = useRef<RapierRigidBody>(null);
  const capsule = useRef<RapierCollider>(null);
  const shadow = useRef<Mesh>(null);
  const turn = useRef<Group>(null);
  const elli = useRef<ElliHandle>(null);
  const hung = useRef<Group>(null);
  const takesKeys = active && !paused;
  const keys = useKeys(takesKeys);
  const { rapier, world } = useRapier();
  const anim = useRef({ yaw: START_YAW, jumpHeld: false, airTime: 0, speed: 0 });
  const feet = useRef({ x: 0, y: 0, z: 0 });
  const seated = useRef(0);
  const icing = useMemo(() => new Icing(), []);
  useEffect(() => () => icing.step(null, () => null), [icing]);
  useEffect(() => (melts ? mayMelt(() => turn.current) : undefined), [melts]);
  // In development React's strict mode makes her body anew, and pictures may be drawn before it does: she is put there again.
  const put = useRef<typeof playerState.teleport>(null);
  useEffect(() => {
    playerState.teleport ??= put.current;
  }, []);

  // The basket she takes up is drawn before her arm is first worked out with it: where it stood until now.
  const hangs = basket !== undefined;
  useLayoutEffect(() => {
    const [g, from] = [hung.current, traversal?.gesture];
    if (g?.parent && from?.kind === "reach" && from.hands?.basket) restAt(g, from.hands.thing, from.hands.yaw);
  }, [hangs, traversal]);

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
  }, [view, traversal]);

  useFrame((_, rawDt) => {
    const b = body.current;
    // A frame in which no time passes, as the paused world's redraw, changes nothing: stepping her
    // with no keys there would drop a run she has gathered or a dive she is holding for.
    if (!b || rawDt === 0) return;
    // A hidden tab can hand over a long frame; don't let the animation leap.
    const dt = Math.min(rawDt, 1 / 20);
    const a = anim.current;
    // How far her middle, which the physics moves, stands above her feet.
    const center = inPlay.center;
    if (playerState.teleport) {
      const { x, z, y = 0, yaw } = playerState.teleport;
      // A level puts her on the lane itself; the walk's side view keeps her at z = 0.
      b.setTranslation({ x, y: y + center + 0.1, z: view === "side" && !traversal ? SIDE_PLANE_Z : z }, true);
      b.setLinvel({ x: 0, y: 0, z: 0 }, true);
      // In degrees. `?face` is for looking at her from a side.
      if (yaw !== undefined && !params.has("face")) a.yaw = (yaw * Math.PI) / 180;
      put.current = playerState.teleport;
      playerState.teleport = null;
      traversal?.reset();
    }
    if (traversal) {
      const pressed = !takesKeys ? NO_KEYS : HOLD.length ? new Set([...keys.current, ...HOLD]) : keys.current;
      traverseFrame({ traversal, body: b, capsule: capsule.current, shadow: shadow.current, elli: elli.current, turn: turn.current, hung: hung.current, anim: a, feet: feet.current, keys: pressed, takesKeys, still: held?.() === true, view, world, rapier, dt });
      if (hung.current) glowWith(hung.current);
      // A staged moment has her turn to water: she stands as she is, and there is less and less of her.
      icing.step(traversal.water, () => turn.current && { figure: turn.current, foot: { ...feet.current }, height: inPlay.height });
      if (seat && turn.current) {
        seated.current += ((seat.current.seat ?? 0) - seated.current) * (1 - Math.exp(-dt * 8));
        turn.current.position.y = -center - traversal.sunk - sized(SEAT_DROP) * seated.current;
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
      <RigidBody ref={body} colliders={false} position={[startX, inPlay.center + 0.1, startZ]} enabledRotations={[false, false, false]} canSleep={false}>
        <CapsuleCollider ref={capsule} args={[inPlay.half, inPlay.radius]} friction={0} />
        <group ref={turn} position={[0, -inPlay.center, 0]} visible={active && !hidden}>
          <Elli ref={elli} targets={targets} debug={debug} glow={glow} />
          {basket && <group ref={hung}>{basket}</group>}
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
