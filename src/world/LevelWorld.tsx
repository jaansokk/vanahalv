import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useRef, type MutableRefObject, type ReactNode } from "react";
import type { Group } from "three";
import { libraryUrl } from "../lib/assets";
import { ASSETS, FIGURES } from "../lib/casting";
import type { Box, Id, LevelModule, LevelState, ObjectDef, ObjectState, Place, ShapeDef, TextKey } from "../lib/level/contract";
import { locate, locationAt, nearestOffer } from "../lib/level/place";
import { footing, type Offer } from "../lib/level/state";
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

function BoxMesh({ box, visible = true }: { box: Box; visible?: boolean }) {
  return (
    <mesh position={[...box.at]} castShadow receiveShadow visible={visible}>
      <boxGeometry args={[...box.size]} />
      <meshStandardMaterial color={box.colour ?? "#6b6455"} roughness={0.95} />
    </mesh>
  );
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

/** What Elli carries, held in front of her chest, towards both cameras. */
function Carried({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const p = playerState.position;
    ref.current?.position.set(p.x, p.y + 0.1, p.z + 0.3);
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

/** The level's objects, where the state puts them. */
export function LevelObjects({ module, state }: { module: LevelModule; state: LevelState }) {
  return (
    <>
      {(module.objects ?? []).map((def) => (
        <LevelObject key={def.id} def={def} state={state.world.objects[def.id]!} />
      ))}
    </>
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

interface WatcherProps {
  module: LevelModule;
  state: MutableRefObject<LevelState>;
  offers: MutableRefObject<Offer[]>;
  location: MutableRefObject<Id>;
  /** Until when, by `performance.now()`, to leave checkpoints and hazards alone, as just after a restore. */
  holdUntil: MutableRefObject<number>;
  /** False once the level has ended. */
  active: boolean;
  onLocation: (id: Id) => void;
  onReach: (checkpoint: Id) => void;
  /** A failed attempt, by a hazard or a fall out of the level. */
  onFail: (by: string, text: TextKey) => void;
  onOffer: (offer: Offer | null) => void;
}

/**
 * Each frame, tells the level where Elli is: the location that holds her, a hazard that catches her
 * or a fall out of the level, the checkpoint areas she walks into and the offer in her reach.
 */
export function LevelWatcher({ module, state, offers, location, holdUntil, active, onLocation, onReach, onFail, onOffer }: WatcherProps) {
  const inside = useRef<ReadonlySet<Id>>(new Set());
  const offered = useRef<string | null>(null);
  useFrame(() => {
    const at = feetPlace(module, location.current);
    const here = locate(module.locations, at, location.current);
    if (here !== location.current) onLocation(here);
    if (!active || performance.now() < holdUntil.current) return;
    const f = footing(module, state.current, at, inside.current);
    if (f.kind === "fail") {
      onFail(f.by, f.text);
      return;
    }
    inside.current = f.inside;
    for (const id of f.entered) onReach(id);
    const offer = nearestOffer(offers.current, at);
    if ((offer?.id ?? null) !== offered.current) {
      offered.current = offer?.id ?? null;
      onOffer(offer);
    }
  });
  return null;
}
