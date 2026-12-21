import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useRef, type MutableRefObject, type ReactNode } from "react";
import { Box3, type Group, type Mesh, type MeshStandardMaterial } from "three";
import { libraryUrl } from "../lib/assets";
import { ASSETS, FIGURES } from "../lib/casting";
import type { Box, FailureKind, Id, LevelModule, LevelState, MoverDef, ObjectDef, ObjectState, Place, ShapeDef, Spot, TextKey, WorldState } from "../lib/level/contract";
import { lightAt, lightingKey, type Lighting } from "../lib/level/light";
import { caughtBy, moverAt } from "../lib/level/movers";
import { FADED, blocksSight } from "../lib/level/occlusion";
import { groundDistance, locate, locationAt } from "../lib/level/place";
import { inSight, reachPoint, worldTerrain } from "../lib/level/reach";
import { encounterAt, footing, offerAt, offers as offersOf, type Offer } from "../lib/level/state";
import { movementView, shotAt } from "../lib/level/turns";
import { LOOK, type LookTarget } from "../lib/look";
import { isSolid, slopeRotation } from "../lib/traversal/terrain";
import { CastFigure } from "./CastFigure";
import { CastProp } from "./CastProp";
import { CENTER } from "./ElliPlayer";
import { playerState } from "./input";

// A level's world: its rough geometry, its objects and actors, and the watcher that tells the
// level where Elli is. The level's state lives in the runtime (../LevelApp.tsx); these only show it.

const DEG = Math.PI / 180;
const libraryId = (ref: string) => ref.replace(/^library:/, "");

/** The URL of every library model a level names, to load them all before play starts (./LoadModels.tsx). */
export function levelModelUrls(module: LevelModule): string[] {
  const refs = [...(module.actors ?? []).map((a) => a.asset), ...(module.objects ?? []).flatMap((o) => (o.asset ? [o.asset] : []))];
  const paths = new Set(refs.map((r) => ASSETS.find((a) => a.id === libraryId(r))!.path));
  return [...paths].map(libraryUrl);
}

/** The level's boxes that fade while they stand between the camera and Elli. */
const fading = new Set<Mesh>();

/**
 * A rough box. It fades while it stands between the camera and Elli, enough to see her through it,
 * and still blocks her and anyone's sight (see `Occlusion`).
 */
function BoxMesh({ box, visible = true }: { box: Box; visible?: boolean }) {
  const ref = useRef<Mesh>(null);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    fading.add(mesh);
    return () => {
      fading.delete(mesh);
    };
  }, []);
  return (
    <mesh ref={ref} position={[...box.at]} castShadow receiveShadow visible={visible}>
      <boxGeometry args={[...box.size]} />
      <meshStandardMaterial color={box.colour ?? "#6b6455"} roughness={0.95} />
    </mesh>
  );
}

const bounds = new Box3();

/** How many of the level's boxes are faded now, for checks. */
export function fadedBoxes(): number {
  let n = 0;
  for (const mesh of fading) if ((mesh.material as MeshStandardMaterial).opacity < 0.99) n += 1;
  return n;
}

/**
 * Each frame, fades the level's boxes that stand between the camera and Elli, such as a wall, a
 * large figure or the side of a hiding place, and brings them back once they don't. Only the boxes
 * in the way fade, to `FADED`, so their shape still reads. Nothing about play changes.
 */
export function Occlusion() {
  useFrame((state, rawDt) => {
    const k = 1 - Math.exp(-Math.min(rawDt, 1 / 20) * 10);
    const eye = state.camera.position;
    const to = playerState.position;
    for (const mesh of fading) {
      const material = mesh.material as MeshStandardMaterial;
      let goal = 1;
      if (mesh.visible) {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
        if (blocksSight(eye, to, bounds)) goal = FADED;
      }
      const opacity = Math.abs(goal - material.opacity) < 0.01 ? goal : material.opacity + (goal - material.opacity) * k;
      if (opacity === material.opacity) continue;
      material.opacity = opacity;
      // Transparent only while it fades, so the boxes otherwise draw as they always have. Changing
      // it needs the material's program changed too.
      const transparent = opacity < 1;
      if (material.transparent !== transparent) {
        material.transparent = transparent;
        material.depthWrite = !transparent;
        material.needsUpdate = true;
      }
    }
  });
  return null;
}

/** A shape's tilt, as a slope, for its mesh and its collider. */
const tiltOf = (s: ShapeDef): [number, number, number] => {
  if (!s.slope) return [0, 0, 0];
  const { rx, rz } = slopeRotation(s.slope);
  return [rx, 0, rz];
};

/** A shape: a block, a slope, or water, whose surface shows the depth below it. */
function ShapeMesh({ shape, visible }: { shape: ShapeDef; visible: boolean }) {
  if (shape.water) {
    return (
      <mesh position={[...shape.at]} visible={visible} renderOrder={1}>
        <boxGeometry args={[...shape.size]} />
        <meshStandardMaterial color={shape.colour ?? "#3f5a66"} roughness={0.2} transparent opacity={0.55} depthWrite={false} />
      </mesh>
    );
  }
  return (
    <group rotation={tiltOf(shape)} position={[...shape.at]}>
      <BoxMesh box={{ ...shape, at: [0, 0, 0] }} visible={visible} />
      {shape.grip === "ledge" && <EdgeMarks shape={shape} visible={visible} />}
    </group>
  );
}

/** Pale strips along a ledge's top edges, which show that they can be caught. */
function EdgeMarks({ shape, visible }: { shape: ShapeDef; visible: boolean }) {
  const [w, h, d] = shape.size;
  const t = 0.05;
  const strips: [number, number, number, number, number][] = [
    [0, h / 2, d / 2, w, t],
    [0, h / 2, -d / 2, w, t],
    [w / 2, h / 2, 0, t, d],
    [-w / 2, h / 2, 0, t, d],
  ];
  return (
    <>
      {strips.map(([x, y, z, sx, sz], i) => (
        <mesh key={i} position={[x, y + 0.005, z]} visible={visible}>
          <boxGeometry args={[sx + t, 0.03, sz + t]} />
          <meshStandardMaterial color="#d8cba4" roughness={0.8} />
        </mesh>
      ))}
    </>
  );
}

/**
 * The level's static geometry. A shape hidden from Elli's location, as a roof, still blocks her.
 * Water never does: the traversal (./traverse.ts) has her wade and swim in it.
 */
export function LevelShapes({ module, location }: { module: LevelModule; location: Id }) {
  const shapes = module.shapes ?? [];
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        {shapes.filter(isSolid).map((s) => (
          <CuboidCollider key={s.id} args={[s.size[0] / 2, s.size[1] / 2, s.size[2] / 2]} position={[...s.at]} rotation={tiltOf(s)} />
        ))}
      </RigidBody>
      {shapes.map((s) => (
        <ShapeMesh key={s.id} shape={s} visible={!s.hiddenFrom?.includes(location)} />
      ))}
    </>
  );
}

/** What Elli carries, in her hands in front of her chest, towards both cameras, raised or lowered as she holds it. */
function Carried({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const h = playerState.held;
    const p = playerState.position;
    if (h) ref.current?.position.set(h.x, h.y, h.z);
    else ref.current?.position.set(p.x, p.y + 0.1, p.z + 0.3);
  });
  return <group ref={ref}>{children}</group>;
}

function ObjectBody({ def }: { def: ObjectDef }) {
  if (def.asset) return <CastProp id={libraryId(def.asset)} size={def.size ?? 0.4} tone="item" />;
  return (
    <>
      {def.boxes!.map((b, i) => (
        <BoxMesh key={i} box={b} />
      ))}
    </>
  );
}

function LevelObject({ def, state }: { def: ObjectDef; state: ObjectState }) {
  if (state.place === "gone" || def.hiddenIn?.includes(state.state)) return null;
  if (state.place === "carried") {
    return (
      <Carried>
        <ObjectBody def={def} />
      </Carried>
    );
  }
  const { x, y = 0, z } = state.place;
  const rotation: [number, number, number] = [0, state.yaw * DEG, 0];
  const solid = def.boxes && def.solidIn?.includes(state.state);
  return (
    <>
      <group position={[x, y, z]} rotation={rotation}>
        <ObjectBody def={def} />
      </group>
      {solid && (
        // Keyed by where it stands, so a moved or changed object gets a new body.
        <RigidBody key={`${x},${y},${z},${state.yaw},${state.state}`} type="fixed" colliders={false} position={[x, y, z]} rotation={rotation}>
          {def.boxes!.map((b, i) => (
            <CuboidCollider key={i} args={[b.size[0] / 2, b.size[1] / 2, b.size[2] / 2]} position={[...b.at]} />
          ))}
        </RigidBody>
      )}
    </>
  );
}

/** The level's objects, where `world` puts them: the playthrough's, or for a moment a failure's. */
export function LevelObjects({ module, world }: { module: LevelModule; world: WorldState }) {
  return (
    <>
      {(module.objects ?? []).map((def) => (
        <LevelObject key={def.id} def={def} state={world.objects[def.id]!} />
      ))}
    </>
  );
}

function LevelMover({ def, restart, seconds }: { def: MoverDef; restart: MutableRefObject<Id>; seconds: MutableRefObject<number> }) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const at = moverAt(def, restart.current, seconds.current);
    ref.current?.position.set(at.x, at.y ?? 0, at.z);
    ref.current?.rotation.set(0, at.yaw * DEG, 0);
  });
  return (
    <group ref={ref}>
      {def.boxes.map((b, i) => (
        <BoxMesh key={i} box={b} />
      ))}
    </group>
  );
}

/** The level's movers, each where its rounds have taken it since play last restarted. */
export function LevelMovers({ module, restart, seconds }: { module: LevelModule; restart: MutableRefObject<Id>; seconds: MutableRefObject<number> }) {
  return (
    <>
      {(module.movers ?? []).map((def) => (
        <LevelMover key={def.id} def={def} restart={restart} seconds={seconds} />
      ))}
    </>
  );
}

/** The view close to Elli's eyes, from 0 (the play camera) to 1, and how far she has sat down, from 0 to 1. */
export interface CloseView {
  weight: number;
  seat: number;
}

/** The stone Elli sits on at a dead end: a rough stand-in. */
export function DeadEndStone({ at }: { at: Spot }) {
  return (
    <mesh position={[at.x - 0.25, (at.y ?? 0) + 0.22, at.z - 0.2]} castShadow receiveShadow>
      <dodecahedronGeometry args={[0.4, 0]} />
      <meshStandardMaterial color="#a8a497" roughness={1} />
    </mesh>
  );
}

/** The level's figures, each turning to face Elli. */
export function LevelActors({ module }: { module: LevelModule }) {
  return (
    <>
      {(module.actors ?? []).map((a) => {
        const id = libraryId(a.asset);
        const kind = FIGURES.find((f) => f.id === id)!.character_kinds[0] ?? "human";
        return (
          <group key={a.id} position={[a.at.x, a.at.y ?? 0, a.at.z]}>
            <CastFigure id={id} kind={kind} height={a.height ?? 1.6} />
          </group>
        );
      })}
    </>
  );
}

/**
 * Where Elli's feet are, in the location that holds them, or `fallback` outside them all, the
 * ground's height left out on flat ground. On a sill this is where she stands, which the camera's
 * location follows only half a metre later.
 */
export function feetPlace(module: LevelModule, fallback: Id): Place {
  const p = playerState.position;
  const y = p.y - CENTER;
  const location = locationAt(module.locations, p) ?? fallback;
  return Math.abs(y) < 0.05 ? { location, x: p.x, z: p.z } : { location, x: p.x, z: p.z, y };
}

/** The way Elli faces now, a unit direction on the ground. */
export function facingNow(module: LevelModule, location: Id, at: Place): { x: number; z: number } {
  const facing = { x: Math.sin(playerState.yaw), z: Math.cos(playerState.yaw) };
  // Seen from the side, only ahead or behind along the lane, so what she sets down stays on it.
  if (movementView(shotAt(module, location, { x: at.x, y: at.y ?? 0, z: at.z })) !== "side") return facing;
  return { x: facing.x < 0 ? -1 : 1, z: 0 };
}

interface WatcherProps {
  module: LevelModule;
  state: MutableRefObject<LevelState>;
  location: MutableRefObject<Id>;
  /** Until when, by `performance.now()`, to leave checkpoints and hazards alone, as just after a restore. */
  holdUntil: MutableRefObject<number>;
  /** False once the level has ended, and while the menu or a failure holds play. */
  active: boolean;
  /** Whether play runs, so that seconds of play pass. */
  running: () => boolean;
  /** Where movers restarted, and the seconds of play since, which the watcher counts. */
  restart: MutableRefObject<Id>;
  seconds: MutableRefObject<number>;
  /** Each frame's seconds, while play runs. */
  onTick: (seconds: number) => void;
  onLocation: (id: Id) => void;
  onReach: (checkpoint: Id) => void;
  /** A failed attempt, by a hazard, a fall out of the level or a mover's catch. */
  onFail: (by: string, text: TextKey, as: FailureKind) => void;
  /** Elli walked into an encounter. */
  onEnter: (encounter: Id) => void;
  onOffer: (offer: Offer | null) => void;
  /** Where Elli looks changed: at what Interact would act on, or else glancing at something she sees but can't reach, or nowhere. */
  onLook: (target: LookTarget | null) => void;
  /** Whether her hands are free to act, as they aren't while she hangs or climbs. */
  hands: () => boolean;
  /** The light changed, at a story event or a landmark. */
  onLight: (light: Lighting) => void;
  /** The world on show while a failure is shown, until Elli is put back, when it isn't the playthrough's. */
  shown?: WorldState | null;
}

/**
 * Each frame, counts the seconds of play and tells the level where Elli is: the location that holds
 * her, a hazard, a fall out of the level or a mover that catches her, the checkpoint areas and
 * encounters she walks into, and the offer in her reach.
 */
export function LevelWatcher({ module, state, location, holdUntil, active, running, restart, seconds, onTick, onLocation, onReach, onFail, onEnter, onOffer, onLook, hands, onLight, shown = null }: WatcherProps) {
  const inside = useRef<ReadonlySet<Id>>(new Set());
  const offered = useRef<string | null>(null);
  const looked = useRef<string | null>(null);
  const encounter = useRef<Id | null>(null);
  const light = useRef<string | null>(null);
  useFrame((_, rawDt) => {
    // A hidden tab can hand over a long frame: count no more than a short one.
    const dt = Math.min(rawDt, 1 / 20);
    if (running()) {
      seconds.current += dt;
      onTick(dt);
    }
    const at = feetPlace(module, location.current);
    const here = locate(module.locations, at, location.current);
    if (here !== location.current) onLocation(here);
    // The light the world on show and where she stands call for. While a failure is shown, that is
    // the world before it or its consequence, until Elli is put back under the veil, when the light
    // designed for the checkpoint comes back with its world.
    const lit = lightAt(module, shown ? { ...state.current, world: shown } : state.current, at);
    const key = lightingKey(lit);
    if (key !== light.current) {
      light.current = key;
      onLight(lit);
    }
    if (!active || performance.now() < holdUntil.current) return;
    const f = footing(module, state.current, at, inside.current);
    if (f.kind === "fail") {
      onFail(f.by, f.text, f.as);
      return;
    }
    const caught = caughtBy(module, state.current, at, restart.current, seconds.current);
    if (caught) {
      onFail(caught.by, caught.text, "capture");
      return;
    }
    inside.current = f.inside;
    for (const id of f.entered) onReach(id);
    const now = encounterAt(module, at);
    if (now !== encounter.current) {
      encounter.current = now;
      if (now !== null) onEnter(now);
    }
    // What Interact would act on, from the state as it is, where she stands and the way she faces:
    // the same question a press asks, so the prompt and the action agree.
    const offer = hands() ? offerAt(module, state.current, at, { facing: facingNow(module, here, at), current: offered.current }) : null;
    if ((offer?.id ?? null) !== offered.current) {
      offered.current = offer?.id ?? null;
      onOffer(offer);
    }
    // She looks at what Interact would act on. Putting down needs no look. With nothing to act on, she
    // may glance at the nearest thing on offer that she sees, which commits nothing.
    const look = offer?.kind === "put" ? null : offer?.place ? { id: offer.id, place: offer.place } : offer ? null : glanceAt(module, state.current, at);
    // Keyed by where it is too, so her eyes follow a target that is moved.
    const lookKey = look ? `${look.id}@${look.place.x},${look.place.y ?? 0},${look.place.z}` : null;
    if (lookKey !== looked.current) {
      looked.current = lookKey;
      onLook(look && { id: look.id, position: { x: look.place.x, y: (look.place.y ?? 0) + 0.8, z: look.place.z } });
    }
  });
  return null;
}

/** The nearest target on offer within a glance of Elli at `at`, that she sees, or null. */
function glanceAt(module: LevelModule, state: LevelState, at: Place): { id: string; place: Place } | null {
  const terrain = worldTerrain(module, state.world);
  const feet = { x: at.x, y: at.y ?? 0, z: at.z };
  let best: { id: string; place: Place } | null = null;
  let bestDistance = Infinity;
  for (const o of offersOf(module, state)) {
    if (!o.place) continue;
    const d = groundDistance(o.place, at);
    if (d > LOOK.range || d >= bestDistance || !inSight(terrain, feet, reachPoint(o.place), new Set(o.object ? [o.object] : []))) continue;
    best = { id: o.id, place: o.place };
    bestDistance = d;
  }
  return best;
}
