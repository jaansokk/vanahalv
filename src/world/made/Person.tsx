import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Bone, DoubleSide, Matrix4, Skeleton, SkinnedMesh, Sphere, Vector3, type AnimationClip, type Box3, type Material, type MeshStandardMaterial, type Object3D } from "three";
import bodyUrl from "../../../assets/elli/elli-body.glb?url";
import clipsUrl from "../../../assets/elli/elli-clips.glb?url";
import { Bearing, type Palms } from "../../lib/figures/borne";
import { BONES, rigFor, sourceOf } from "../../lib/figures/frame";
import type { HangFrom } from "../../lib/figures/hang";
import { gatheredIn, takeUp } from "../../lib/figures/held";
import { layHeld } from "../../lib/figures/holds";
import { Performer, type Asked } from "../../lib/figures/performer";
import { makePerson, type Made } from "../../lib/figures/person";
import { reachOf } from "../../lib/figures/posture";
import { GATHERED, LIFTED_CLOTH, TRAILING, pose } from "../../lib/figures/tables";
import { shortSteps } from "../../lib/icePose";
import { ICE } from "../../lib/traversal/ice";
import { findPerson } from "../../lib/made/catalogue";
import type { MadeFigure } from "../../lib/made/contract";
import type { HoldNow } from "../../lib/level/holding";
import type { Water } from "../../lib/level/melting";
import { ahead } from "../ahead";
import type { Look } from "../GalleryPane";
import { willWear } from "../gpu/standIns";
import { Icing } from "../ice";
import { MUTED } from "../libraryModel";
import { materialOf } from "./materials";

// A made person: a mesh built in code from a description (../../lib/figures/person.ts), on a skeleton
// turned as the shared clips' is. Each copy has a skeleton of its own and shares the mesh, the
// surfaces and the tables of movements. A frame reads a pose, lays it on the skeleton and hangs the
// cloth for it, and makes nothing. In a level a person is one plain dark figure, as the library's
// people are, and one mesh with one material to draw, unless they are asked for in detail (../detail.ts).

/** What a person is doing now, read each frame. */
export interface PersonMotion {
  /** One of its movements, by name. `stand`, `walk` and `run` follow `speed` when it moves. */
  does: string;
  /** How fast it goes, in metres a second. */
  speed: number;
  /** It only walks, however fast it goes. */
  walks?: boolean;
  /** It goes on short steps, as on ice. */
  short?: boolean;
  /** How far it is into a leap's pose, from 0 to 1. */
  leaps?: number;
  /** How much of it shows as it fades in or out, from 0 to 1. All of it by default. */
  shown?: number;
  /** How far it has turned to water, or null: as it goes clear it slows, and as ice it stands still. */
  water?: Water | null;
  /** Whether its hat is off, and whether its stick is out of its hand. */
  bareheaded?: boolean;
  handsFree?: boolean;
  /** How it has its hat in its hands, if it does: by which of its movements it goes about with it, and what is in it. */
  hat?: Asked["hat"];
  /** What they bear before them: by which of their movements, where their palms go on it, and what is told where it is then, in the figure's own space, as soon as they are posed. */
  bears?: { by: string; palms: Palms; lays: (figure: Object3D, at: Matrix4) => void };
  /** What they have hold of with both hands, and how. */
  holds?: HoldNow;
  /** Holds it at one moment of the movement, from 0 to 1, for a still. */
  at?: number;
}

export interface PersonProps {
  id: string;
  look: Look;
  /** The game's tone for it, when it isn't its own kind's. */
  tone?: MadeFigure["kind"];
  /** How tall it stands here, in metres. */
  height: number;
  motion: () => PersonMotion;
  /** Told each frame of their bones as they are drawn, whose places `to` takes into the world. */
  drawn?: (bones: ReadonlyMap<string, Object3D>, to: Matrix4) => void;
}

const made = new Map<string, { of: MadeFigure; person: Made }>();
/** A person, made the first time it is asked for. */
function personOf(figure: MadeFigure, body: Object3D, clips: readonly AnimationClip[]): Made {
  const hit = made.get(figure.id);
  if (hit?.of === figure) return hit.person;
  const person = makePerson(figure.design, clips, sourceOf(body));
  made.set(figure.id, { of: figure, person });
  return person;
}

/** Works out each of a person's movements, one at a time: also as they go with it, and with their stick put down. */
const movementsOf = (person: Made): (() => void)[] =>
  [() => person.tables, ...(person.design.stick ? [person.handsFree] : [])].flatMap((tables) =>
    ["leap", ...Object.keys(person.design.moves)].map((name) => () => {
      tables().get(name);
      tables().going(name);
    }),
  );

/** The game's plain dark tone for a figure, seen from inside too, since a hem and a sleeve are open. */
const muted = new Map<MadeFigure["kind"], MeshStandardMaterial>();
function mutedCloth(kind: MadeFigure["kind"]): MeshStandardMaterial {
  const hit = muted.get(kind);
  if (hit) return hit;
  const m = MUTED[kind].clone();
  m.side = DoubleSide;
  muted.set(kind, m);
  return m;
}

/** The way a person faces in their own space, and how fast their steps shorten on ice, each second. */
const AHEAD = new Vector3(0, 0, 1);
const SHORTENS = 10;

/** One copy of a person: its skeleton, and what moves it. */
function standUp(person: Made) {
  const rig = rigFor(person.design.build, person.source);
  const net = person.net();
  // The net's joints and those of what is in the hands are bones too, whose places are written straight in.
  const held = person.held.map(() => new Matrix4());
  const trail = person.trail?.joints() ?? [];
  const hung = [...(net?.joints ?? []), ...held, ...trail].map((m) => {
    const bone = new Bone();
    bone.matrixAutoUpdate = false;
    bone.matrixWorldAutoUpdate = false;
    bone.matrixWorld = m;
    return bone;
  });
  const skeleton = new Skeleton([...BONES.map((n) => rig.bones.get(n)!), ...hung], person.inverses);
  const mesh = new SkinnedMesh(person.geometry);
  // Its bones are in no scene: their places are in the person's own space, wherever the person stands.
  mesh.bindMode = "detached";
  mesh.bind(skeleton, new Matrix4());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // Wide enough for any movement, lying down and leaping too.
  const { height } = person.design.build;
  mesh.boundingSphere = new Sphere(new Vector3(0, height * 0.5, 0), height * 1.25 + (person.design.trail?.long ?? 0));
  const performer = new Performer(person.tables, person.design.moves);
  const scale = person.design.scale ?? 1;
  const from: HangFrom = { bones: rig.bones, inverse: person.inverses[BONES.indexOf("pelvis")]!, legs: person.legs };
  const reach = reachOf(rig);
  const bearing = new Bearing();
  let stride = 1;
  const step = (dt: number, { holds, short, bears, ...asked }: Asked & Pick<PersonMotion, "holds" | "short" | "bears">, drawn: number) => {
    const fresh = performer.doing === "";
    stride += ((short ? ICE.share : 1) - stride) * (1 - Math.exp(-dt * SHORTENS));
    // Their steps are as much smaller as they are, and as much quicker on ice as they are short.
    performer.step(dt, { ...asked, bears, speed: asked.speed / scale / stride });
    const { waits } = performer;
    if (waits) {
      pose(rig, waits);
      takeUp(rig, performer, person.held, held);
    }
    pose(rig, performer.pose);
    if (stride < 0.99 && asked.speed > 0.1) shortSteps(rig.bones, AHEAD, stride);
    if (holds) layHeld(rig, person.design.build, reach, holds, performer.pose, drawn);
    bearing.lay(rig, bears?.palms ?? null, dt, performer.bears, performer.tips, drawn, fresh, Math.min(performer.pose[GATHERED]!, performer.pose[GATHERED + 1]!));
    bears?.lays(mesh, bearing.at);
    net?.hang(from, performer.seated, performer.seat, performer.pose[LIFTED_CLOTH], gatheredIn(rig, performer.pose));
    if (!waits) takeUp(rig, performer, person.held, held);
    person.trail?.lay(rig, performer.pose[TRAILING]!, performer.pose[TRAILING + 1]!, trail);
  };
  return { mesh, skeleton, bones: rig.bones, performer, step };
}

export function Person({ id, ...how }: PersonProps) {
  const figure = findPerson(id);
  if (!figure) return null;
  return <Standing figure={figure} {...how} />;
}

const fadedOf = <M extends Material>(m: M): M => Object.assign(m.clone(), { transparent: true });

function Standing({ figure, look, tone = figure.kind, height, motion, drawn }: Omit<PersonProps, "id"> & { figure: MadeFigure }) {
  const body = useGLTF(bodyUrl);
  const { animations } = useGLTF(clipsUrl);
  const person = useMemo(() => personOf(figure, body.scene, animations as AnimationClip[]), [figure, body.scene, animations]);
  const ask = useRef(motion);
  ask.current = motion;
  const tell = useRef(drawn);
  tell.current = drawn;
  const size = (height / figure.height) * (figure.design.scale ?? 1);
  const copy = useMemo(() => {
    const c = standUp(person);
    // It stands as it is asked from the first, for whatever measures it before a frame is drawn.
    c.step(0, ask.current(), size);
    return c;
  }, [person]);
  useEffect(() => () => copy.skeleton.dispose(), [copy]);
  useEffect(() => ahead(...movementsOf(person)), [person]);

  // Its own surfaces, or the game's one tone. In a level it fades with a tone of its own, made when it first does.
  const material = useMemo(() => (look === "game" ? mutedCloth(tone) : person.surfaces.map((s) => materialOf(s, true, figure.design.scale))), [look, tone, figure, person]);
  const fading = useRef<MeshStandardMaterial[] | null>(null);
  const icing = useMemo(() => new Icing(), []);
  useEffect(() => {
    copy.mesh.material = material;
    willWear(copy.mesh, fadedOf);
    return () => {
      icing.step(null, () => null);
      for (const m of fading.current ?? []) m.dispose();
      fading.current = null;
    };
  }, [copy, icing, material]);

  useFrame((_, rawDt) => {
    const now = ask.current();
    const shown = now.shown ?? 1;
    const { mesh } = copy;
    const water = now.water ?? null;
    mesh.visible = shown > 0.01;
    mesh.geometry = (now.bareheaded ? person.bareheaded() : null) ?? person.geometry;
    if (!water || !mesh.visible) icing.step(null, () => null);
    // Who lies asleep as the level begins isn't seen to lie down.
    if (!mesh.visible) return copy.performer.unseen();
    copy.performer.takes(now.handsFree ? person.handsFree() : person.tables, now.handsFree === true);
    const was = copy.performer.doing;
    copy.step(Math.min(rawDt, 1 / 20) * (1 - (water?.clear ?? 0)), now, size);
    tell.current?.(copy.bones, mesh.matrixWorld);
    // Measured again for a new movement, by whatever asks for its bounds.
    if (was !== copy.performer.doing) mesh.boundingBox = null as unknown as Box3;
    if (water) {
      icing.step(water, () => ({ figure: mesh, foot: mesh.getWorldPosition(new Vector3()), height }));
      return;
    }
    if (shown < 1) {
      fading.current ??= [material].flat().map(fadedOf);
      for (const m of fading.current) m.opacity = shown;
      mesh.material = Array.isArray(material) ? fading.current : fading.current[0]!;
    } else mesh.material = material;
    // Half gone, it casts no shadow.
    mesh.castShadow = shown > 0.5;
  });
  return <primitive object={copy.mesh} scale={size} />;
}

useGLTF.preload(bodyUrl);
useGLTF.preload(clipsUrl);
