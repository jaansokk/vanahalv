import { useFrame } from "@react-three/fiber";
import { CapsuleCollider, CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject, type ReactNode, type RefObject } from "react";
import { Box3, Quaternion, Vector3, type Group, type Mesh, type MeshStandardMaterial, type Object3D } from "three";
import { libraryUrl } from "../lib/assets";
import { ASSETS, FIGURES } from "../lib/casting";
import type { ActorDef, Box, FailText, FailureKind, Id, LevelModule, LevelState, MoverDef, ObjectDef, ObjectState, Place, ShapeDef, Spot, TextKey, WorldState } from "../lib/level/contract";
import { roomOfDoor } from "../lib/level/doors";
import { doorKey, goneBy, stepFades, wallsKey, type Fades } from "../lib/level/fading";
import { heldAt } from "../lib/level/gesture";
import { landShapes } from "../lib/level/landscape/land";
import { lightAt, lightingKey, type Lighting } from "../lib/level/light";
import { everBorne } from "../lib/level/bearing";
import { elliParts, figureRadius } from "../lib/level/bodies";
import { companyParts, type Company } from "../lib/level/companions";
import { caughtBy, eyesOpen, roundsAt, stepRounds, type Rounds } from "../lib/level/movers";
import { CONCEALMENT, SEEN, glowStrength, hiddenBy, occluders, stepConcealment, type Body, type Concealment, type Sight } from "../lib/level/occlusion";
import { HOISTS, endIn, hoistedTurn, noLower, partsOf } from "../lib/level/hoisting";
import { groundDistance, locate, locationAt } from "../lib/level/place";
import { blocksIn, boxesIn, inSight, reachPoint, worldTerrain } from "../lib/level/reach";
import { arrivalAt, dueFor, encounterAt, footing, offerAt, offersNear, type Due, type HangsFrom, type Offer, type Stands } from "../lib/level/state";
import { sweptBy, type Sweeps } from "../lib/level/sweeps";
import { leanOf } from "../lib/level/gliding";
import { glidersOf } from "../lib/level/moments";
import { movementView, shotAt, type Shot } from "../lib/level/turns";
import { LOOK, type LookTarget } from "../lib/look";
import { findThing, madeId } from "../lib/made/catalogue";
import { coversOf, madeCover } from "../lib/made/cover";
import { body as inPlay, type Vec3 } from "../lib/traversal/body";
import { isSolid, slopeRotation, type Solid } from "../lib/traversal/terrain";
import { ahead } from "./ahead";
import { Appearing, ghostOf, useAppeared } from "./Appearing";
import { BOX_COLOUR } from "./boxes";
import { BoxesMesh } from "./BoxesMesh";
import { CastFigure } from "./CastFigure";
import { CastProp } from "./CastProp";
import { layInHand, leaveThere } from "./besideHand";
import { useDetail } from "./detail";
import { faderOf, faders, fadeTo, unfade } from "./faders";
import { glides } from "./glides";
import { elliBody, glowNow, glowWith, inGlow, setGlow, shown, tuneGlow } from "./glow";
import { willWear } from "./gpu/standIns";
import { HANDS_LATE } from "./inHands";
import { elliNow, playerState } from "./input";
import { LevelBuildings } from "./LevelBuildings";
import { LevelIce } from "./LevelIce";
import { ModelBoundary } from "./ModelBoundary";
import { Made } from "./made/Made";
import { Person } from "./made/Person";
import { glowFor } from "./sourceGlow";
import { boxWater } from "./water";

// A level's world: its rough geometry, its objects and actors, and the watcher that tells the
// level where Elli is. The level's state lives in the runtime (../LevelApp.tsx); these only show it.

const DEG = Math.PI / 180;
const libraryId = (ref: string) => ref.replace(/^library:/, "");

/** The URL a library model, `library:ID`, loads from. */
export function assetUrl(ref: string): string {
  return libraryUrl(ASSETS.find((a) => a.id === libraryId(ref))!.path);
}

/** The URL of every library model a level names, rooms' needs included, to load them all before play starts (./LoadModels.tsx). */
export function levelModelUrls(module: LevelModule): string[] {
  const refs = [
    ...(module.actors ?? []).map((a) => a.asset),
    ...(module.companions ?? []).map((c) => c.asset),
    ...(module.objects ?? []).flatMap((o) => (o.asset ? [o.asset] : [])),
    ...module.locations.flatMap((l) => l.needs ?? []),
    ...(module.guidance?.guides ?? []).flatMap((g) => (g.asset ? [g.asset] : [])),
  ];
  // A made asset is built, not loaded.
  return [...new Set(refs.filter((r) => madeId(r) === null).map(assetUrl))];
}

/** Makes the meshes under `ref` fade together, as what `key` names does, with their shadows or without. Nothing without a `key`. */
export function useFader(ref: RefObject<Object3D | null>, key: string | undefined, withShadows = false) {
  useEffect(() => {
    const object = ref.current;
    if (!object || key === undefined) return;
    const fader = faderOf(object, key, withShadows);
    faders.add(fader);
    return () => {
      faders.delete(fader);
      unfade(fader);
    };
  }, [ref, key, withShadows]);
}

/** What isn't there while the walls `key` names are gone. It goes at once, half-way through their fade: its materials may be other things' too. */
interface Leaver {
  object: Object3D;
  key: string;
}
const leavers = new Set<Leaver>();

function useLeaves(ref: RefObject<Object3D | null>, key: string | undefined) {
  useEffect(() => {
    const object = ref.current;
    if (!object || key === undefined) return;
    const leaver = { object, key };
    leavers.add(leaver);
    return () => {
      leavers.delete(leaver);
    };
  }, [ref, key]);
}

/** The library models on show that can hide Elli. Each counts by the boxes around its parts. Figures and companions are none of them: she sits and stands among them. */
const hiders = new Set<Object3D>();

function useHider(ref: RefObject<Object3D | null>, hides: boolean) {
  useEffect(() => {
    const object = ref.current;
    if (!object || !hides) return;
    hiders.add(object);
    return () => {
      hiders.delete(object);
    };
  }, [ref, hides]);
}

const part = new Box3();

/** The boxes around the parts of the library models on show, in the world, as they stand now. */
function hiderSolids(): Solid[] {
  const solids: Solid[] = [];
  for (const object of hiders) {
    if (!shown(object)) continue;
    object.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh || mesh.userData.glow || !mesh.visible) return;
      part.setFromObject(mesh);
      if (part.isEmpty()) return;
      solids.push({
        id: `${object.id}:${mesh.id}`,
        center: { x: (part.min.x + part.max.x) / 2, y: (part.min.y + part.max.y) / 2, z: (part.min.z + part.max.z) / 2 },
        half: { x: (part.max.x - part.min.x) / 2, y: (part.max.y - part.min.y) / 2, z: (part.max.z - part.min.z) / 2 },
        rx: 0,
        rz: 0,
      });
    });
  }
  return solids;
}

/** How brightly a box's `glow` shows: above 1, so the bloom picks it up, and untouched by tone mapping, so it reads by day and in the dark. */
export const GLOW = 2.4;

/** A box's material: its colour, or its glow, which isn't lit by anything and lights nothing. */
export function BoxMaterial({ box }: { box: Box }) {
  if (box.glow && box.glowsWith !== undefined) return <SourceGlow box={box} />;
  if (box.glow) return <meshStandardMaterial color={box.glow} emissive={box.glow} emissiveIntensity={GLOW} toneMapped={false} roughness={1} />;
  return <meshStandardMaterial color={box.colour ?? BOX_COLOUR} roughness={0.95} />;
}

/**
 * The glow of a box that glows with a light source, as a lamp's pane: as bright as its source
 * shines now, on every face, and while the source is out, its plain colour (./sourceGlow.ts).
 */
function SourceGlow({ box }: { box: Box }) {
  const ref = useRef<MeshStandardMaterial>(null);
  useFrame(() => {
    if (ref.current) ref.current.emissiveIntensity = glowFor(box, GLOW);
  });
  return <meshStandardMaterial ref={ref} color={box.colour ?? BOX_COLOUR} emissive={box.glow} emissiveIntensity={glowFor(box, GLOW)} toneMapped={false} roughness={1} />;
}

/** A rough box. What it hides of Elli shows as her glow (see `Occlusion`). */
function BoxMesh({ box }: { box: Box }) {
  return (
    <mesh position={[...box.at]} castShadow={!box.glow} receiveShadow={!box.glow}>
      <boxGeometry args={[...box.size]} />
      <BoxMaterial box={box} />
    </mesh>
  );
}

/** An object's boxes: those that glow each by itself, and the rest as one mesh. */
function ObjectBoxes({ boxes }: { boxes: readonly Box[] }) {
  const plain = useMemo(() => boxes.filter((b) => !b.glow), [boxes]);
  return (
    <>
      <BoxesMesh boxes={plain} />
      {boxes.map((b, i) => b.glow && <BoxMesh key={i} box={b} />)}
    </>
  );
}

/** A library model of the level's, which can hide Elli unless she carries it. It shows nothing if it can't be loaded. */
function LevelModel({ id, hides, children }: { id: string; hides: boolean; children: ReactNode }) {
  const ref = useRef<Group>(null);
  useHider(ref, hides);
  return (
    <group ref={ref}>
      <ModelBoundary key={id} id={id} fallback={null}>
        {children}
      </ModelBoundary>
    </group>
  );
}

/** How many shapes and doors are faded now, fully or partly, as a room's roof and walls over Elli, for checks. */
export function fadedShapes(): number {
  let n = 0;
  for (const f of faders) if (f.gone > 0) n += 1;
  return n;
}

/** How many are faded, as a room's roof and walls, for checks: fully, and partly. */
export function hiddenShapes(): { full: number; part: number } {
  let full = 0;
  let part = 0;
  for (const f of faders) {
    if (f.gone === 1) full += 1;
    else if (f.gone > 0) part += 1;
  }
  return { full, part };
}

/** How far Elli moves in a frame before it counts as being put somewhere, as by a restore, in metres. */
export const PUT = 1.5;
/** How fast her feet go, in metres a second, before she counts as moving rather than standing still. */
const MOVING = 0.3;


/** Whether Elli counts as concealed now, and the body and sight it was judged by, for checks. */
let concealment: { now: Concealment; body: Body | null; sight: Sight | null } = { now: SEEN, body: null, sight: null };

/**
 * Whether Elli is fully concealed now, how strongly her glow shows, from 0 to 1, and how many of the
 * points that stand for her body are hidden, for checks.
 */
export function concealedNow(): { concealed: boolean; glow: number; points: { hidden: number; of: number } } {
  const { now, body, sight } = concealment;
  const points = body?.points ?? [];
  const hidden = sight && body ? points.filter((p) => sight(body.eye, p)).length : 0;
  return { concealed: now.concealed, glow: glowNow(), points: { hidden, of: points.length } };
}

interface OcclusionProps {
  module: LevelModule;
  /** What the picture shows with her feet there: where she is, or what a staged moment leaves her for. */
  shot: (feet: Vec3) => Shot;
  /** The world on show, whose objects can hide Elli. */
  world: WorldState;
  /** The movers' rounds, for where they stand. */
  rounds: MutableRefObject<Rounds>;
  /** Whether a mistake is being shown, as branches closing over her, or the picture has left her: then what hides her is meant to. */
  lost: () => boolean;
}

/**
 * Each frame, fades out what is hidden from where Elli is, as a room's roof, the walls that face the
 * camera and its doors, and fades back in what no longer is, at the pace of
 * ../lib/level/fading.ts and not hers. Nothing else fades. Then it judges whether Elli is fully concealed from the
 * camera, by what is opaque now (../lib/level/occlusion.ts), and fades her glow in or out. Nothing
 * about play changes. After Elli is put somewhere, as at a restore, what is hidden from there is
 * hidden at once, and her glow starts afresh.
 */
export function Occlusion({ module, shot: shotNow, world, rounds, lost }: OcclusionProps) {
  const last = useRef<Vector3 | null>(null);
  const shownWorld = useRef(world);
  shownWorld.current = world;
  const cover = useMemo(() => madeCover(module, world), [module, world]);
  useEffect(() => ahead(...coversOf(module)), [module]);
  const now = useRef<Concealment>(SEEN);
  const fades = useRef<Fades | null>(null);
  useEffect(() => {
    tuneGlow(CONCEALMENT);
    return () => {
      setGlow(0);
      concealment = { now: SEEN, body: null, sight: null };
    };
  }, []);
  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const to = elliNow();
    const put = last.current === null || last.current.distanceTo(to) > PUT;
    (last.current ??= new Vector3()).copy(to);
    const shot = shotNow({ x: to.x, y: to.y - inPlay.center, z: to.z });
    // By the clock, not by `dt`, so a fade takes as long on a slow device.
    fades.current = stepFades(module, shownWorld.current, shot, put ? null : fades.current, rawDt);
    for (const l of leavers) l.object.visible = goneBy(fades.current, l.key) < 0.5;
    for (const f of faders) fadeTo(f, goneBy(fades.current, f.key));
    // Whether she is fully concealed: her body, and what she carries, against what is opaque now.
    const figure = elliBody.figure;
    const points: Vec3[] = figure && shown(figure) ? [...elliBody.points] : [];
    if (points.length > 0 && playerState.held) points.push(playerState.held);
    const body: Body = { eye: state.camera.position, points };
    const solids = [...occluders(module, shownWorld.current, fades.current, roundsAt(module, rounds.current)), ...hiderSolids()];
    const byBoxes = hiddenBy(solids);
    const sight: Sight = (eye, p) => byBoxes(eye, p) || cover(eye, p);
    now.current = put || points.length === 0 || lost() ? SEEN : stepConcealment(now.current, body, sight, dt);
    concealment = { now: now.current, body, sight };
    setGlow(glowStrength(now.current));
  });
  return null;
}

/** A shape's tilt, as a slope, for its mesh and its collider. */
const tiltOf = (s: ShapeDef): [number, number, number] => {
  if (!s.slope) return [0, 0, 0];
  const { rx, rz } = slopeRotation(s.slope);
  return [rx, 0, rz];
};

/** Only what shows that a ledge the landscape draws can be caught. */
function LedgeMarks({ shape }: { shape: ShapeDef }) {
  return (
    <group position={[...shape.at]}>
      <EdgeMarks shape={shape} />
    </group>
  );
}

/** A shape: a block, a slope, or water, whose surface shows the depth below it. */
function ShapeMesh({ shape, visible }: { shape: ShapeDef; visible: boolean }) {
  return shape.water ? <WaterShape shape={shape} visible={visible} /> : <SolidShape shape={shape} />;
}

/** A plain box of water, with the sun or the moon on its face (./water.ts). */
function WaterShape({ shape, visible }: { shape: ShapeDef; visible: boolean }) {
  const material = useMemo(() => boxWater(shape.colour), [shape]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <mesh position={[...shape.at]} visible={visible} renderOrder={1} material={material}>
      <boxGeometry args={[...shape.size]} />
    </mesh>
  );
}

/**
 * A block or a slope, with a ledge's marks. Hidden from where Elli is, it fades out rather than
 * vanishing, so it still shades what is under it, as a roof does a room.
 */
function SolidShape({ shape }: { shape: ShapeDef }) {
  const ref = useRef<Group>(null);
  useFader(ref, wallsKey(shape.hiddenFrom));
  return (
    <group ref={ref} rotation={tiltOf(shape)} position={[...shape.at]}>
      <mesh castShadow={!shape.glow} receiveShadow={!shape.glow}>
        <boxGeometry args={[...shape.size]} />
        <BoxMaterial box={shape} />
      </mesh>
      {shape.grip === "ledge" && <EdgeMarks shape={shape} />}
    </group>
  );
}

/** Pale strips along a ledge's top edges, which show that they can be caught. */
function EdgeMarks({ shape }: { shape: ShapeDef }) {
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
        <mesh key={i} position={[x, y + 0.005, z]}>
          <boxGeometry args={[sx + t, 0.03, sz + t]} />
          <meshStandardMaterial color="#d8cba4" roughness={0.8} />
        </mesh>
      ))}
    </>
  );
}

/**
 * The level's static geometry. A shape hidden from Elli's location, as a roof, still blocks her and
 * casts its shadow: `Occlusion` hides it. Water never blocks: the traversal (./traverse.ts) has her
 * wade and swim in it. Of it all, only the snow on a building's roofs goes by `world`.
 */
export function LevelShapes({ module, location, world }: { module: LevelModule; location: Id; world: WorldState }) {
  return (
    <>
      <StillShapes module={module} location={location} />
      {module.buildings && <LevelBuildings module={module} world={world} />}
    </>
  );
}

/** What of it `world` never changes. Kept, as all that is in a level is, unless it is given something new: a level has hundreds of shapes and objects, and whatever changes on the screen asks for the whole of it again. */
const StillShapes = memo(function StillShapes({ module, location }: { module: LevelModule; location: Id }) {
  const shapes = module.shapes ?? [];
  const land = landShapes(module);
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        {shapes.filter(isSolid).map((s) => (
          <CuboidCollider key={s.id} args={[s.size[0] / 2, s.size[1] / 2, s.size[2] / 2]} position={[...s.at]} rotation={tiltOf(s)} />
        ))}
      </RigidBody>
      {/* A shape that stands for a part of a building shows that part's own drawing, not its box, a made place draws its own ground, and a landscape its land (./landscape/). */}
      {shapes.filter((s) => s.of?.part === undefined && !s.undrawn && !s.ice && !land.has(s.id)).map((s) => (
        <ShapeMesh key={s.id} shape={s} visible={!s.hiddenFrom?.includes(location)} />
      ))}
      {shapes.filter((s) => land.has(s.id) && s.grip === "ledge").map((s) => (
        <LedgeMarks key={s.id} shape={s} />
      ))}
      <LevelIce module={module} />
    </>
  );
});

/**
 * What Elli carries, in her hands in front of her, turned with her so its front stays in front of
 * her, and raised or lowered as she holds it (../lib/level/gesture.ts `heldAt`), or tilted up to her as
 * a book she reads (`readAt`). A tool with a handle is in her right hand by her side instead, and
 * hangs from it (./besideHand.ts). It glows with her
 * while she is concealed, and is drawn after her glow, as she is (./glow.ts).
 */
function Carried({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null);
  const placed = useRef(false);
  // It is drawn before its first frame, so it is laid in her hands as it is mounted. Hung from her hand, it is no
  // longer where React put it, so it goes back there for React to take it away, or to mount it again as strict mode does.
  useLayoutEffect(() => {
    const g = ref.current!;
    const home = g.parent;
    placed.current = carry(g, false);
    return () => void home?.add(g);
  }, []);
  useFrame(() => {
    if (ref.current) placed.current = carry(ref.current, placed.current);
  });
  return <group ref={ref}>{children}</group>;
}

/** Puts `g` where Elli's hands have it now, unless they are just empty and it was `placed` there before. Gives whether it has been. */
export function carry(g: Group, placed: boolean): boolean {
  glowWith(g);
  if (playerState.beside && elliBody.bones && layInHand(g, elliBody.bones, playerState.beside.tool, playerState.beside.handing)) return true;
  // Put down, her hands are empty a frame or two before the world draws it where it rests: it
  // stays where her hand left it.
  if (!playerState.held && placed) {
    leaveThere(g);
    return true;
  }
  const p = playerState.position;
  const h = playerState.held ?? heldAt({ x: p.x, y: p.y - inPlay.center, z: p.z }, playerState.yaw, 0);
  g.position.set(h.x, h.y, h.z);
  if (playerState.held && playerState.heldTurn) g.quaternion.copy(playerState.heldTurn);
  else g.rotation.set(playerState.held ? -playerState.heldTilt : 0, playerState.held ? playerState.heldYaw : playerState.yaw, 0, "YXZ");
  return true;
}

/** An object's model or boxes. What Elli carries doesn't hide her: it is hers. */
export function ObjectBody({ def, state, carried = false }: { def: ObjectDef; state: string; carried?: boolean }) {
  const made = def.asset ? madeId(def.asset) : null;
  if (made !== null) return <Made thing={findThing(made)!} state={state} glowsWith={def.glowsWith} />;
  if (def.asset) {
    return (
      <LevelModel id={def.asset} hides={!carried}>
        <CastProp id={libraryId(def.asset)} size={def.size ?? 0.4} tone="item" />
      </LevelModel>
    );
  }
  return def.undrawn ? null : <ObjectBoxes boxes={boxesIn(def, state)} />;
}

/** A leaf of a room's door, which fades once it stands open. */
function DoorLeaf({ def, state }: { def: ObjectDef; state: string }) {
  const ref = useRef<Group>(null);
  useFader(ref, doorKey(def.id), true);
  return (
    <group ref={ref}>
      <ObjectBody def={def} state={state} />
    </group>
  );
}

/** Draws what is in it where a staged moment has it glide to, and tilted as that has it, in place of where it stands (./glides.ts): all of it, or the one part that goes. */
function Gliding({ id, at, yaw, children }: { id: Id; at: Vec3; yaw: number; children: ReactNode }) {
  const ref = useRef<Group>(null);
  const gone = useRef<Object3D | null>(null);
  const lay = () => {
    const now = glides.get(id);
    const goes = now && ref.current ? (now.part === undefined ? ref.current : (ref.current.getObjectByName(now.part) ?? null)) : null;
    if (gone.current && gone.current !== goes) gone.current.position.set(0, 0, 0), gone.current.quaternion.identity();
    gone.current = goes;
    if (!now || !goes) return;
    goes.quaternion.copy(leanOf(now.tilt, yaw));
    goes.position.set(now.x, now.y, now.z);
    if (now.part === undefined) goes.position.sub(tilted.set(at.x, at.y, at.z).applyQuaternion(goes.quaternion));
    else {
      // A part goes in the thing's own space, which stands where it stood and is turned as that is.
      const turn = facesNow.setFromAxisAngle(UP, yaw * DEG);
      goes.quaternion.multiply(turn);
      turn.invert();
      goes.quaternion.premultiply(turn);
      goes.position.sub(tilted.set(at.x, at.y, at.z)).applyQuaternion(turn);
    }
  };
  // Also as the world puts it elsewhere, as at the end of its way: it is drawn so before the next frame.
  useLayoutEffect(lay);
  useFrame(lay);
  return <group ref={ref}>{children}</group>;
}
/** Draws what is in it with its end between Elli's palms while she hoists that, turned about its pin, and from them on its way to where it lies once she lets go: all of it, or the parts that go (../lib/level/hoisting.ts). */
function Hoisted({ def, state, at, children }: { def: ObjectDef; state: ObjectState; at: Vec3; children: ReactNode }) {
  const ref = useRef<Group>(null);
  const lift = useRef<{ hands: Vector3; by: number; let: number; rest: Vector3 | null; state: string } | null>(null);
  const parts = useMemo(() => partsOf(def), [def]);
  useFrame((_, rawDt) => {
    const { pin, grip } = def.hoisted!;
    const [part] = parts;
    const g = part === undefined ? ref.current : ref.current?.getObjectByName(part);
    if (!g) return;
    const { hoists, restartedAt } = playerState;
    if (performance.now() - restartedAt < 300) lift.current = null;
    if (hoists?.object === def.id && !(lift.current && hoists.by < lift.current.by)) lift.current = { hands: (lift.current?.hands ?? new Vector3()).copy(hoists.at as Vector3), by: hoists.by, let: 0, rest: lift.current?.rest ?? null, state: state.state };
    else if (lift.current && ((lift.current.let += Math.min(rawDt, 1 / 20)) >= HOISTS.waits || lift.current.state !== state.state)) lift.current = null;
    const others = parts.slice(1).map((name) => ref.current!.getObjectByName(name));
    for (const o of [g, ...others]) o?.quaternion.identity(), o?.position.set(0, 0, 0);
    const own = lift.current && (part === undefined ? endIn(def, state.state) : pinned.fromArray(grip as readonly number[]).applyMatrix4((g.children[0]!.updateMatrix(), g.children[0]!.matrix)));
    if (!lift.current || !own) return;
    const u = Math.max(0, 1 - lift.current.let / HOISTS.lies);
    const by = lift.current.by * u * u * (3 - 2 * u);
    // All of it stands in the level, and a part in the thing's own space.
    const turn = facesNow.setFromAxisAngle(UP, state.yaw * DEG);
    const inLevel = (v: Vector3) => v.applyQuaternion(turn).add(at as Vector3);
    const from = tilted.set(...pin);
    const [end, hands, lies] = [own, lift.current.hands.clone(), endIn(def, state.state) ?? own.clone()];
    // Let go of, it is there once its own way there, which may be a longer one, has brought it as far.
    if (u === 0 && end.distanceTo(lies) < 0.01) return void (lift.current = null);
    if (part === undefined) inLevel(from), inLevel(end), inLevel(lies);
    else hands.sub(at as Vector3).applyQuaternion(turn.clone().invert());
    noLower(from, hands, (lift.current.rest ??= end.clone()));
    hoistedTurn(from, end, lies.lerp(hands, by), g.quaternion);
    g.position.copy(from).sub(pinned.copy(from).applyQuaternion(g.quaternion));
    for (const o of others) o?.quaternion.copy(g.quaternion), o?.position.copy(g.position);
  }, HANDS_LATE);
  return <group ref={ref}>{children}</group>;
}
const pinned = new Vector3();
const tilted = new Vector3();
const facesNow = new Quaternion();

const LevelObject = memo(function LevelObject({ def, state, stands, door, glides, handed }: { def: ObjectDef; state: ObjectState; stands: ObjectState; door: boolean; glides: boolean; handed: boolean }) {
  const shown = handed ? null : <ObjectShown def={def} state={state} door={door} />;
  const at = typeof state.place === "object" ? { x: state.place.x, y: state.place.y ?? 0, z: state.place.z } : null;
  return (
    <>
      {glides && at ? <Gliding id={def.id} at={at} yaw={state.yaw}>{shown}</Gliding> : def.hoisted && at ? <Hoisted def={def} state={state} at={at}>{shown}</Hoisted> : shown}
      <ObjectSolid def={def} state={stands} />
    </>
  );
});

/** Whether an object isn't to be seen now: it is away, or hidden in its state. */
const isAway = (def: ObjectDef, { place, state }: ObjectState): boolean => place === "gone" || def.hiddenIn?.includes(state) === true;

/** Tells what an object under `g` will wear in play: it is see-through as it appears, and glows with Elli once she carries it. */
const wearsLater = (def: ObjectDef) => (g: Group | null) => {
  if (g) willWear(g, ...(def.appears ? [ghostOf] : []), ...(def.carry ? [inGlow] : []));
};

/**
 * What isn't in the level as it opens and may come into it: the objects that are away or hidden now, and a dead
 * end's stone. Mounted out of sight for as long as the level opens, so that their shaders are made with all the
 * others (./gpu/standIns.ts), and not as Elli first sees them. Their materials outlive them: the stand-ins wear
 * them, and keep the shaders by it.
 */
export function LevelToCome({ module, world }: { module: LevelModule; world: WorldState }) {
  return (
    <group visible={false} dispose={null}>
      {(module.objects ?? []).map((def) => {
        const state = world.objects[def.id]!;
        return (
          isAway(def, state) && (
            <group key={def.id} ref={wearsLater(def)}>
              <ObjectBody def={def} state={state.state} carried />
            </group>
          )
        );
      })}
      <DeadEndStone at={{ x: 0, z: 0 }} />
    </group>
  );
}

function ObjectShown({ def, state, door }: { def: ObjectDef; state: ObjectState; door: boolean }) {
  const hidden = isAway(def, state);
  const due = useAppeared(hidden);
  if (state.place === "gone" || hidden) return null;
  if (state.place === "carried") {
    return (
      <Carried>
        <ObjectBody def={def} state={state.state} carried />
      </Carried>
    );
  }
  const { x, y = 0, z } = state.place;
  const body = door ? <DoorLeaf def={def} state={state.state} /> : <ObjectBody def={def} state={state.state} />;
  return (
    <group ref={wearsLater(def)} position={[x, y, z]} rotation={[0, state.yaw * DEG, 0]}>
      <Outside def={def}>{def.appears ? <Appearing due={due} how={def.appears}>{body}</Appearing> : body}</Outside>
    </group>
  );
}

/** What leans on a wall outside goes while the wall does. */
function Outside({ def, children }: { def: ObjectDef; children: ReactNode }) {
  const ref = useRef<Group>(null);
  useLeaves(ref, wallsKey(def.hiddenFrom));
  return <group ref={ref}>{children}</group>;
}

/** What an object blocks with its boxes, as it stands, shown or not. */
function ObjectSolid({ def, state }: { def: ObjectDef; state: ObjectState }) {
  if (typeof state.place !== "object" || !def.boxes || !blocksIn(def, state.state)) return null;
  const { x, y = 0, z } = state.place;
  return (
    // Keyed by where it stands, so a moved or changed object gets a new body.
    <RigidBody key={`${x},${y},${z},${state.yaw},${state.state}`} type="fixed" colliders={false} position={[x, y, z]} rotation={[0, state.yaw * DEG, 0]}>
      {boxesIn(def, state.state).map((b, i) => (
        <CuboidCollider key={i} args={[b.size[0] / 2, b.size[1] / 2, b.size[2] / 2]} position={[...b.at]} />
      ))}
    </RigidBody>
  );
}

/**
 * The level's objects, where `world` puts them: the playthrough's, or for a moment a failure's. While
 * a staged moment only shows them otherwise, `stands` is the world as it is, which says what is solid.
 */
export function LevelObjects({ module, world, stands = world }: { module: LevelModule; world: WorldState; stands?: WorldState }) {
  const gliders = useMemo(() => glidersOf(module), [module]);
  // What a companion ever bears is drawn apart, wherever it is (./HandedThings.tsx).
  const handed = useMemo(() => everBorne(module), [module]);
  return (
    <>
      {(module.objects ?? []).map((def) => (
        // A thing built in code is never a leaf alone: the house it stands for would go with its door.
        <LevelObject key={def.id} def={def} state={world.objects[def.id]!} stands={stands.objects[def.id]!} door={def.boxes !== undefined && !(def.asset && madeId(def.asset)) && roomOfDoor(module, def.id) !== null} glides={gliders.has(def.id)} handed={handed.has(def.id)} />
      ))}
    </>
  );
}

/** When, by `performance.now()`, each mover last saw Elli without catching her, so its eyes flare. */
const sawAt = new Map<Id, number>();
/** How long a mover's eyes flare when it sees Elli, and how long before a harmless one says so again, in milliseconds. */
const FLARE_MS = 700;
const SEEN_AGAIN_MS = 2500;

const UP = new Vector3(0, 1, 0);
const turned = new Quaternion();

/**
 * A mover where its rounds have taken it, a body Elli can't walk through: its boxes, and the same
 * boxes as a body that moves with it. A restart puts it where it starts at once.
 */
function LevelMover({ module, def, rounds }: { module: LevelModule; def: MoverDef; rounds: MutableRefObject<Rounds> }) {
  const ref = useRef<Group>(null);
  const eyes = useRef<Group>(null);
  const body = useRef<RapierRigidBody>(null);
  const first = roundsAt(module, rounds.current)[def.id]!;
  useFrame(() => {
    const at = roundsAt(module, rounds.current)[def.id]!;
    ref.current?.position.set(at.x, at.y ?? 0, at.z);
    ref.current?.rotation.set(0, at.yaw * DEG, 0);
    const b = body.current;
    if (b) {
      const was = b.translation();
      const to = { x: at.x, y: at.y ?? 0, z: at.z };
      turned.setFromAxisAngle(UP, at.yaw * DEG);
      // Put back at a restart rather than swept there, so it never sweeps through anything on its way.
      if (Math.hypot(to.x - was.x, to.z - was.z) > PUT) {
        b.setTranslation(to, true);
        b.setRotation(turned, true);
      } else {
        b.setNextKinematicTranslation(to);
        b.setNextKinematicRotation(turned);
      }
    }
    if (!eyes.current) return;
    // Its eyes show while they are open, and flare a moment when they see Elli.
    eyes.current.visible = eyesOpen(def, rounds.current.seconds);
    const since = performance.now() - (sawAt.get(def.id) ?? -Infinity);
    eyes.current.scale.setScalar(since < FLARE_MS ? 1 + 0.6 * (1 - since / FLARE_MS) : 1);
  });
  return (
    <>
      <RigidBody ref={body} type="kinematicPosition" colliders={false} position={[first.x, first.y ?? 0, first.z]} rotation={[0, first.yaw * DEG, 0]}>
        {def.boxes.map((b, i) => (
          <CuboidCollider key={i} args={[b.size[0] / 2, b.size[1] / 2, b.size[2] / 2]} position={[...b.at]} />
        ))}
      </RigidBody>
      <group ref={ref}>
        {def.boxes.map((b, i) => (
          <BoxMesh key={i} box={b} />
        ))}
        {def.eyes && (
          <group ref={eyes} visible={false}>
            {def.eyes.boxes.map((b, i) => (
              <mesh key={i} position={[...b.at]}>
                <boxGeometry args={[...b.size]} />
                <BoxMaterial box={b} />
              </mesh>
            ))}
          </group>
        )}
      </group>
    </>
  );
}

/** The level's movers, each where its rounds have taken it since play last restarted. Inside the physics, as bodies. */
export const LevelMovers = memo(function LevelMovers({ module, rounds }: { module: LevelModule; rounds: MutableRefObject<Rounds> }) {
  return (
    <>
      {(module.movers ?? []).map((def) => (
        <LevelMover key={def.id} module={module} def={def} rounds={rounds} />
      ))}
    </>
  );
});

/**
 * Each frame that play runs, takes the movers on round their ways (../lib/level/movers.ts
 * `stepRounds`), each stopping short of Elli, her companions, another character, anything solid in the
 * world on show and a thing put down. Placed before everything that reads where they stand, so all of it reads the
 * same frame's rounds.
 */
export function MoverClock({ module, rounds, running, world, company }: { module: LevelModule; rounds: MutableRefObject<Rounds>; running: () => boolean; world: () => WorldState; company: MutableRefObject<Company> }) {
  useFrame((_, rawDt) => {
    if (!running()) return;
    // A hidden tab can hand over a long frame: count no more than a short one.
    const dt = Math.min(rawDt, 1 / 20);
    const p = elliNow();
    rounds.current = stepRounds(module, rounds.current, dt, world(), [...elliParts({ x: p.x, y: p.y - inPlay.center, z: p.z }, playerState.held), ...companyParts(module, company.current)]);
  });
  return null;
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

/**
 * A figure where it stands, turning to face Elli, which shows nothing if it can't be loaded. It is a body, a rounded post as tall as it is (../lib/level/bodies.ts `figureRadius`), so
 * Elli can't walk through it, model or not.
 */
function LevelActor({ at, asset, id, kind, height }: { at: [number, number, number]; asset: string; id: string; kind: string; height: number }) {
  const r = figureRadius(height);
  const half = Math.max(0.01, height / 2 - r);
  return (
    <>
      <RigidBody type="fixed" colliders={false} position={at}>
        <CapsuleCollider args={[half, r]} position={[0, half + r, 0]} />
      </RigidBody>
      <group position={at}>
        <ModelBoundary key={asset} id={asset} fallback={null}>
          <CastFigure id={id} kind={kind} height={height} />
        </ModelBoundary>
      </group>
    </>
  );
}

/** A made person where it stands: a body as any figure is, or a low one where it lies, doing its movement, and turning to Elli unless the level says which way it faces. */
function MadeActor({ def, id }: { def: ActorDef; id: string }) {
  const detail = useDetail();
  const ref = useRef<Group>(null);
  const height = def.height ?? 1.6;
  const r = figureRadius(height);
  const half = Math.max(0.01, height / 2 - r);
  const at: [number, number, number] = [def.at.x, def.at.y ?? 0, def.at.z];
  const rotation: [number, number, number] = [0, (def.yaw ?? 0) * DEG, 0];
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g || def.yaw !== undefined || def.body) return;
    const target = Math.atan2(playerState.position.x - def.at.x, playerState.position.z - def.at.z);
    const d = target - g.rotation.y;
    g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-Math.min(dt, 1 / 20) * 3));
  });
  return (
    <>
      <RigidBody type="fixed" colliders={false} position={at} rotation={rotation}>
        {def.body ? (
          def.body.map((b, i) => <CuboidCollider key={i} args={[b.size[0] / 2, b.size[1] / 2, b.size[2] / 2]} position={[...b.at]} />)
        ) : (
          <CapsuleCollider args={[half, r]} position={[0, half + r, 0]} />
        )}
      </RigidBody>
      <group ref={ref} position={at} rotation={rotation}>
        <ModelBoundary key={def.asset} id={def.asset} fallback={null}>
          <Person id={id} look={detail ? "own" : "game"} height={height} motion={() => ({ does: def.does ?? "stand", speed: 0, ...(def.done ? { at: 1 } : {}) })} />
        </ModelBoundary>
      </group>
    </>
  );
}

/** The level's figures, each turning to face Elli. */
export const LevelActors = memo(function LevelActors({ module }: { module: LevelModule }) {
  return (
    <>
      {(module.actors ?? []).map((a) => {
        const made = madeId(a.asset);
        if (made !== null) return <MadeActor key={a.id} def={a} id={made} />;
        const id = libraryId(a.asset);
        const kind = FIGURES.find((f) => f.id === id)!.character_kinds[0] ?? "human";
        return <LevelActor key={a.id} at={[a.at.x, a.at.y ?? 0, a.at.z]} asset={a.asset} id={id} kind={kind} height={a.height ?? 1.6} />;
      })}
    </>
  );
});

/**
 * Where Elli's feet are, in the location that holds them, or `fallback` outside them all, the
 * ground's height left out on flat ground. On a sill this is where she stands, which the camera's
 * location follows only half a metre later. While she is being put somewhere, it is where she goes.
 */
export function feetPlace(module: LevelModule, fallback: Id): Place {
  const p = elliNow();
  const y = p.y - inPlay.center;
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
  /** The movers' rounds, which `MoverClock` steps, for whether one catches her. */
  rounds: MutableRefObject<Rounds>;
  /** Where the level's sweeps are, which `SweepClock` steps, for whether one touches her and what is offered on it. */
  sweeps?: MutableRefObject<Sweeps>;
  /** Each frame's seconds, while play runs. */
  onTick: (seconds: number) => void;
  onLocation: (id: Id) => void;
  onReach: (checkpoint: Id) => void;
  /** Elli reached an area where something happens (../lib/level/state.ts `arrivalAt`). It may wait, and is told again until it has happened. */
  onArrive: (arrival: Id, at: Place) => void;
  /** A failed attempt, by a hazard, a fall out of the level, a mover's catch or a sweep's touch. */
  /** `stage`: the moment to play first, before the attempt fails. */
  onFail: (by: string, text: FailText, as: FailureKind, stage?: Id) => void;
  /** A mover whose catch is harmless saw Elli: its line, at most once in a while. */
  onSeen?: (by: string, text: TextKey) => void;
  /** Elli walked into an encounter. */
  onEnter: (encounter: Id) => void;
  onOffer: (offer: Offer | null) => void;
  /** Where Elli looks changed: at what Interact would act on, or else glancing at something she sees but can't reach, or nowhere. */
  onLook: (target: LookTarget | null) => void;
  /** Whether her hands are free to act, as they aren't while she hangs or climbs. */
  hands: () => boolean;
  /** Whether she stands on the ground, where she may rise on her toes for a target (../lib/level/state.ts `Stance`): taken as standing without it. */
  standing?: () => boolean;
  /** Whether she has come down and stands, not still rising from a jump, for an arrival that waits for it. */
  landed: () => boolean;
  /** What she hangs from, for an arrival that names it: taken as nothing without it. */
  hanging?: () => HangsFrom | null;
  /** Where the companions stand, for a rule that asks for one: known of none without it. */
  stands?: () => Stands;
  /** What she put down to read, if she just did (../lib/level/state.ts `Stance`). */
  laid?: () => Id | null;
  /** Whether she swims or dives, when nothing is offered to pick up (../lib/level/state.ts `Stance`): taken as not without it. */
  swimming?: () => boolean;
  /** The light changed, at a story event or a landmark. */
  onLight: (light: Lighting) => void;
  /** The world on show while a failure is shown, until Elli is put back, when it isn't the playthrough's. */
  shown?: WorldState | null;
  /** The playthrough as play shows it, as with a closed room's doors held shut: what Interact and a glance read. */
  seen?: (s: LevelState) => LevelState;
  /** Offers play holds back, as those into a closed room. */
  withheld?: (offer: Offer) => boolean;
}

/**
 * Each frame, counts the seconds of play and tells the level where Elli is: the location that holds
 * her, a hazard, a fall out of the level, a mover or a sweep that catches her, the checkpoint areas,
 * arrivals and encounters she walks into, and the offer in her reach.
 */
export function LevelWatcher({ module, state, location, holdUntil, active, running, rounds, sweeps, onTick, onLocation, onReach, onArrive, onFail, onSeen, onEnter, onOffer, onLook, hands, standing, landed, hanging, stands, laid, swimming, onLight, shown = null, seen, withheld }: WatcherProps) {
  const inside = useRef<ReadonlySet<Id>>(new Set());
  const last = useRef<Place | null>(null);
  const offered = useRef<string | null>(null);
  const prompted = useRef<TextKey | null>(null);
  const looked = useRef<string | null>(null);
  const encounter = useRef<Id | null>(null);
  const light = useRef<string | null>(null);
  /** How long what waits a while before it happens has been due. */
  const due = useRef<Due>({});
  useFrame((_, rawDt) => {
    // A hidden tab can hand over a long frame: count no more than a short one.
    const dt = Math.min(rawDt, 1 / 20);
    if (running()) onTick(dt);
    const at = feetPlace(module, location.current);
    // Whether she moves, from how far her feet went this frame: a watcher that sees only movement reads it.
    const went = last.current ? groundDistance(last.current, at) : 0;
    last.current = at;
    const moving = rawDt > 0 && went < PUT && went / rawDt > MOVING;
    const here = locate(module.locations, at, location.current, module.turns);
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
    // What was offered before a failure isn't when she is put back.
    if (shown && offered.current !== null) {
      offered.current = prompted.current = null;
      onOffer(null);
    }
    if (!active || !running() || performance.now() < holdUntil.current) return;
    const f = footing(module, state.current, at, inside.current);
    if (f.kind === "fail") {
      onFail(f.by, f.text, f.as, f.stage);
      return;
    }
    // Held up, or on her feet, she is out of the reach of what is too low for her. In a jump she isn't.
    const aloft = !hands() || (standing?.() ?? true);
    const caught = caughtBy(module, state.current, at, rounds.current, moving, aloft);
    if (caught?.harmless) {
      // A watcher that only shows it saw her: its eyes flare and it says so, now and then.
      const now = performance.now();
      if (now - (sawAt.get(caught.by) ?? -Infinity) > SEEN_AGAIN_MS) {
        sawAt.set(caught.by, now);
        if (caught.text !== true) onSeen?.(caught.by, caught.text);
      }
    } else if (caught) {
      onFail(caught.by, caught.text, "capture");
      return;
    }
    const swept = sweeps && sweptBy(module, state.current, at, sweeps.current);
    if (swept) {
      onFail(swept.by, swept.text, "capture", swept.stage);
      return;
    }
    inside.current = f.inside;
    for (const id of f.entered) onReach(id);
    const people = module.companions?.length ? stands?.() : undefined;
    due.current = dueFor(module, state.current, at, landed(), due.current, dt, people);
    const arrival = arrivalAt(module, state.current, at, landed(), hanging?.(), people, due.current);
    if (arrival) {
      onArrive(arrival.id, at);
      // It failed the attempt, or a moment is staged.
      if (!running()) return;
    }
    const now = encounterAt(module, at);
    if (now !== encounter.current) {
      encounter.current = now;
      if (now !== null) onEnter(now);
    }
    // What Interact would act on, from the state as it is, where she stands and the way she faces:
    // the same question a press asks, so the prompt and the action agree.
    const shownAs = seen ? seen(state.current) : state.current;
    const offer = hands() ? offerAt(module, shownAs, at, { facing: facingNow(module, here, at), current: offered.current, withheld, standing: standing?.() ?? true, laid: laid?.() ?? null, swimming: swimming?.() ?? false, sweeps: sweeps?.current, stands: people }) : null;
    // The same offer can come to say more, as putting something down does by a book.
    if ((offer?.id ?? null) !== offered.current || (offer?.prompt ?? null) !== prompted.current) {
      offered.current = offer?.id ?? null;
      prompted.current = offer?.prompt ?? null;
      onOffer(offer);
    }
    // She looks at what Interact would act on. Putting down needs no look. With nothing to act on, she
    // may glance at the nearest thing on offer that she sees, which commits nothing.
    const look = offer?.kind === "put" ? null : offer?.place ? { id: offer.id, place: offer.place, sweep: offer.sweep } : offer ? null : glanceAt(module, shownAs, at, withheld, sweeps?.current, people);
    // Keyed by where it is too, so her eyes follow a target that is moved: one on a sweep, as she
    // moves along it, by tenths of a metre.
    const lookKey = look ? (look.sweep === undefined ? `${look.id}@${look.place.x},${look.place.y ?? 0},${look.place.z}` : `${look.id}@${look.place.x.toFixed(1)},${look.place.z.toFixed(1)}`) : null;
    if (lookKey !== looked.current) {
      looked.current = lookKey;
      // A sweep lies on the ground, and there she looks.
      onLook(look && { id: look.id, position: { x: look.place.x, y: (look.place.y ?? 0) + (look.sweep === undefined ? 0.8 : 0.1), z: look.place.z } });
    }
  });
  return null;
}

/** The nearest target on offer within a glance of Elli at `at`, that she sees and play doesn't hold back, or null. */
function glanceAt(module: LevelModule, state: LevelState, at: Place, withheld?: (offer: Offer) => boolean, sweeps?: Sweeps, stands?: Stands): { id: string; place: Place; sweep?: Id } | null {
  const terrain = worldTerrain(module, state.world);
  const feet = { x: at.x, y: at.y ?? 0, z: at.z };
  let best: { id: string; place: Place; sweep?: Id } | null = null;
  let bestDistance = Infinity;
  for (const o of offersNear(module, state, at, sweeps, stands)) {
    if (!o.place || withheld?.(o)) continue;
    const d = groundDistance(o.place, at);
    if (d > LOOK.range || d >= bestDistance || !inSight(terrain, feet, reachPoint(o.place), new Set(o.object ? [o.object] : []))) continue;
    best = { id: o.id, place: o.place, sweep: o.sweep };
    bestDistance = d;
  }
  return best;
}
