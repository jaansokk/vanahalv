import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Box3, Vector3, type Group, type Mesh, type PerspectiveCamera } from "three";
import { libraryUrl } from "../lib/assets";
import { ISO_FOG, presetFor } from "../lib/atmosphere";
import { BUILDINGS } from "../lib/buildings";
import { mutedTone, mutes, type GalleryEntry } from "../lib/gallery";
import type { HeritageBuildingId, HeritagePatternId, HeritagePropId } from "../lib/heritage";
import { dugOf, findPerson, findThing } from "../lib/made/catalogue";
import { DEFAULT_MOMENT } from "../lib/timeOfDay";
import { Effects } from "./Effects";
import { HeritageBuilding } from "./HeritageBuildings";
import { PatternSwatch } from "./HeritagePatterns";
import { HeritageProp } from "./HeritageProps";
import { MUTED, prepareModel } from "./libraryModel";
import { Floor, type Dug } from "./made/Floor";
import { Made } from "./made/Made";
import { Person } from "./made/Person";

// One pane of developer mode's asset gallery: a model on a plain ground, seen through the
// gallery's shared orbit camera. "own" shows it in its own materials under a neutral light. "game"
// shows it in the cast's muted material, under the scene's light and fog, with the game's grade.

export type Look = "own" | "game";

/** What a pane reports once its model stands: its bounds, and the clips it carries. */
export interface Framed {
  id: string;
  box: Box3;
  clips: string[];
}

interface PaneProps {
  entry: GalleryEntry;
  look: Look;
  /** The gallery's orbit camera, which every pane's camera follows. */
  rig: PerspectiveCamera;
  /** The state or the movement a made asset shows, or null for its first. */
  show?: string | null;
  onFramed?: (framed: Framed) => void;
  onError: (id: string, error: unknown) => void;
}

// A scene's light at sunset in fog, the dusk the clearing was first lit for.
const SCENE = presetFor(DEFAULT_MOMENT);

/** The pane's camera takes the orbit camera's place each frame, so both panes turn together. */
function FollowRig({ rig }: { rig: PerspectiveCamera }) {
  useFrame(({ camera }) => {
    const c = camera as PerspectiveCamera;
    c.position.copy(rig.position);
    c.quaternion.copy(rig.quaternion);
    if (c.near !== rig.near || c.far !== rig.far || c.fov !== rig.fov) {
      c.near = rig.near;
      c.far = rig.far;
      c.fov = rig.fov;
      c.updateProjectionMatrix();
    }
  });
  return null;
}

/**
 * The ground and the key light, sized to the model so its shadow falls inside the light's frame.
 * The light aims at its default target, the origin, where the model stands.
 */
function Ground({ box, look, dug = false }: { box: Box3; look: Look; dug?: boolean }) {
  const { radius, center } = useMemo(() => {
    const size = box.getSize(new Vector3());
    return { radius: Math.max(size.length() / 2, 0.25), center: box.getCenter(new Vector3()) };
  }, [box]);
  const key = useMemo(() => {
    // The game's sun stands low behind the trees; the neutral light stands in front, to the right.
    const from = look === "game" ? new Vector3(...SCENE.keyPosition) : new Vector3(1.2, 2.2, 1.6);
    return from.normalize().multiplyScalar(radius * 6).add(center);
  }, [look, radius, center]);
  const extent = radius * 1.6;
  const hole = useMemo<Dug[]>(() => (dug ? [{ x: [box.min.x - center.x, box.max.x - center.x], z: [box.min.z - center.z, box.max.z - center.z] }] : []), [dug, box, center]);
  return (
    <>
      <directionalLight
        position={key}
        color={look === "game" ? SCENE.keyColor : "#ffffff"}
        intensity={look === "game" ? SCENE.keyIntensity : 2.4}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-extent}
        shadow-camera-right={extent}
        shadow-camera-top={extent}
        shadow-camera-bottom={-extent}
        shadow-camera-near={radius * 0.5}
        shadow-camera-far={radius * 12}
        shadow-bias={-0.0004}
        shadow-normalBias={radius * 0.01}
      />
      <group position={[center.x, 0, center.z]}>
        <Floor radius={radius * 5} colour={look === "game" ? "#3d382f" : "#8b8d91"} holes={hole} y={(dug ? 0 : box.min.y) - 0.001} />
      </group>
    </>
  );
}

/** Stands a group on the ground at the origin, and gives its bounds once it is in place. Dug ground stays as deep as it is dug. */
function useStanding(group: RefObject<Group | null>, deps: unknown[], dug = false): Box3 | null {
  const [box, setBox] = useState<Box3 | null>(null);
  useLayoutEffect(() => {
    const g = group.current;
    if (!g) return;
    g.position.set(0, 0, 0);
    g.updateMatrixWorld(true);
    const b = new Box3().setFromObject(g);
    const c = b.getCenter(new Vector3());
    g.position.set(-c.x, dug ? 0 : -b.min.y, -c.z);
    setBox(b.clone().translate(g.position));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return box;
}

function LibraryModel({ entry, look, onFramed }: Omit<PaneProps, "rig" | "onError">) {
  const gltf = useGLTF(libraryUrl(entry.path!));
  const group = useRef<Group>(null);
  const { model, mixer } = useMemo(
    () => prepareModel(gltf.scene, gltf.animations, look === "game" ? MUTED[mutedTone(entry)] : null),
    [gltf, look, entry],
  );
  const box = useStanding(group, [model]);
  useEffect(() => () => void mixer.stopAllAction(), [mixer]);
  useEffect(() => {
    if (box) onFramed?.({ id: entry.id, box, clips: gltf.animations.map((a) => a.name) });
  }, [box, entry.id, gltf, onFramed]);
  useFrame((_, dt) => mixer.update(Math.min(dt, 1 / 20)));
  return (
    <>
      <group ref={group}>
        <primitive object={model} />
      </group>
      {box && <Ground box={box} look={look} />}
    </>
  );
}

/** A heritage asset as built: a prop, a building turned to show its entrance, or a pattern's swatch. */
function HeritageShape({ entry }: { entry: GalleryEntry }) {
  if (entry.category === "building") {
    const id = entry.id as HeritageBuildingId;
    return (
      <group rotation={[0, BUILDINGS[id].front, 0]}>
        <HeritageBuilding id={id} solid={false} />
      </group>
    );
  }
  if (entry.category === "pattern") return <PatternSwatch id={entry.id as HeritagePatternId} />;
  return <HeritageProp id={entry.id as HeritagePropId} />;
}

function HeritageModel({ entry, look, onFramed }: Omit<PaneProps, "rig" | "onError">) {
  const group = useRef<Group>(null);
  // The props and buildings are built in their own surfaces. In the game's look they take the
  // muted material, and a pattern keeps its own colours.
  useLayoutEffect(() => {
    group.current?.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      if (look === "game" && mutes(entry)) mesh.material = MUTED[mutedTone(entry)];
    });
  }, [entry, look]);
  const box = useStanding(group, [entry.id]);
  useEffect(() => {
    if (box) onFramed?.({ id: entry.id, box, clips: [] });
  }, [box, entry.id, onFramed]);
  return (
    <>
      <group ref={group}>
        <HeritageShape entry={entry} />
      </group>
      {box && <Ground box={box} look={look} />}
    </>
  );
}

/** A thing, a place or a person built in code for levels, in one of its states or doing one of its movements. */
function MadeModel({ entry, look, show = null, onFramed }: Omit<PaneProps, "rig" | "onError">) {
  const group = useRef<Group>(null);
  const [thing, person] = [findThing(entry.id), findPerson(entry.id)];
  const dug = thing !== null && dugOf(thing) !== null;
  const box = useStanding(group, [entry.id], dug);
  useEffect(() => {
    if (box) onFramed?.({ id: entry.id, box, clips: [] });
  }, [box, entry.id, onFramed]);
  return (
    <>
      <group ref={group}>
        {thing && <Made key={entry.id} thing={thing} state={show ?? undefined} />}
        {person && <Person key={entry.id} id={entry.id} look={look} height={person.height} motion={() => ({ does: show ?? "stand", speed: 0 })} />}
      </group>
      {box && <Ground box={box} look={look} dug={dug} />}
    </>
  );
}

/** Catches a model that fails to load, so one bad file leaves the rest of the gallery working. */
class PaneBoundary extends Component<{ id: string; onError: (id: string, error: unknown) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    this.props.onError(this.props.id, error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function GalleryPane({ entry, look, rig, show, onFramed, onError }: PaneProps) {
  const game = look === "game";
  return (
    <Canvas shadows="soft" flat={game} dpr={[1, 2]} camera={{ fov: rig.fov, near: rig.near, far: rig.far, position: [0, 1, 4] }}>
      <FollowRig rig={rig} />
      {game ? (
        <>
          <color attach="background" args={[SCENE.fogColor]} />
          <fogExp2 attach="fog" args={[SCENE.fogColor, SCENE.fogDensity * ISO_FOG]} />
          <hemisphereLight args={[SCENE.hemiSky, SCENE.hemiGround, SCENE.hemiIntensity]} />
        </>
      ) : (
        <>
          <color attach="background" args={["#64676d"]} />
          <hemisphereLight args={["#ffffff", "#5c5a55", 1.5]} />
        </>
      )}
      <PaneBoundary key={entry.id} id={entry.id} onError={onError}>
        <Suspense fallback={null}>
          {entry.collection === "heritage" ? (
            <HeritageModel entry={entry} look={look} onFramed={onFramed} />
          ) : entry.collection === "made" ? (
            <MadeModel entry={entry} look={look} show={show} onFramed={onFramed} />
          ) : (
            <LibraryModel entry={entry} look={look} onFramed={onFramed} />
          )}
        </Suspense>
      </PaneBoundary>
      {game && <Effects preset={SCENE} />}
    </Canvas>
  );
}
