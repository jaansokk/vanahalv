import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { DoubleSide, Matrix4, MeshStandardMaterial, Vector3, type Group, type InstancedMesh, type Material, type Mesh, type PerspectiveCamera } from "three";
import { libraryUrl } from "../lib/assets";
import { bankingOf } from "../lib/banking";
import { FIGURES } from "../lib/casting";
import { figureClips } from "../lib/clips";
import { footingOf, type Carriage } from "../lib/footing";
import { clipMoves } from "../lib/moves";
import { bankOf, bendOf } from "../lib/turning";
import type { GuideDef, GuidanceStepDef, Id, LevelModule, LevelState, Spot } from "../lib/level/contract";
import { elliParts } from "../lib/level/bodies";
import { companyParts, type Company } from "../lib/level/companions";
import { cameraSees, GUIDE, guideSpeed, guideTurns, guideWay, hasLanded, runAt, type Camera, type Cue, type Guidance, type GuideRun } from "../lib/level/guidance";
import { moverParts, roundsAt, type Rounds } from "../lib/level/movers";
import type { Lifecycle } from "../lib/level/lifecycle";
import { alongPoints, SPECKS, speckAt } from "../lib/level/stirring";
import { useDetail } from "./detail";
import { ownCopies, prepareModel } from "./libraryModel";
import { playerState } from "./input";
import { feetPlace } from "./LevelWorld";
import { willWear } from "./gpu/standIns";
import { ModelBoundary } from "./ModelBoundary";

// What guidance shows: a stir of leaves near the relevant place and the guides that lead towards
// the target. The rules are in ../lib/level/guidance.ts; this only steps them each frame, while the
// frame loop runs, and draws what they decide. A guide is a library figure or rough boxes, moved by
// code along its way. The leaves are rough stand-ins. Nothing here makes a sound.

const DEG = Math.PI / 180;
/** A guide's tone: lighter than the muted cast, so a small animal reads against the ground, with a faint warmth for dusk. *Claude's choice, to revisit.* */
const GUIDE_COLOUR = "#b8a27e";
const GUIDE_GLOW = "#3a2a14";
/** How much of its own colours one drawn in them gives off, so that it still reads against the ground at night. */
const GUIDE_OWN = 0.2;
/** How many leaves a stir twirls, and their colour unless the level gives one. */
const LEAVES = 6;
const LEAF = "#d4a63a";
/** The colours of a stir of snow or sparks, unless the level gives one, and how much of it they give off. */
const SPECK = { snow: { colour: "#eef3fa", glows: 0.25 }, sparks: { colour: "#ff9b45", glows: 3 } } as const;

/** A figure drawn for a guide: its group, the materials it fades, and how to show it going or still. */
interface Figure {
  group: Group;
  materials: MeshStandardMaterial[];
  /** Takes it `dt` seconds on once it is where it goes, going or standing as `run` does, or standing without one. */
  draw?: (dt: number, run: GuideRun | null) => void;
}

/** Where each guide's figure was when its cue retired, fading out where it stood. */
interface Fading {
  at: Spot & { y: number; yaw: number };
  left: number;
}

const look = new Vector3();

/** The camera as it is, for what the player sees (../lib/level/guidance.ts `inFrame`). */
export function cameraNow(cam: PerspectiveCamera): Camera {
  cam.getWorldDirection(look);
  return { position: cam.position, target: { x: cam.position.x + look.x, y: cam.position.y + look.y, z: cam.position.z + look.z }, fov: cam.fov, aspect: cam.aspect };
}

const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** Sets a figure's materials to `opacity`, transparent only while it is below 1. */
export function fade(materials: MeshStandardMaterial[], opacity: number) {
  for (const m of materials) {
    if (m.opacity === opacity) continue;
    m.opacity = opacity;
    const transparent = opacity < 1;
    if (m.transparent !== transparent) {
      m.transparent = transparent;
      m.depthWrite = !transparent;
      m.needsUpdate = true;
    }
  }
}

/** What `fade` makes of a material that is now solid, or now see-through: the other of the two. */
export const fadedFrom = (m: Material): Material => Object.assign(m.clone(), { transparent: !m.transparent, depthWrite: m.transparent });

interface GuidanceProps {
  module: LevelModule;
  guidance: Guidance;
  life: Lifecycle;
  /** The playthrough as play shows it, with closed rooms' doors held shut. */
  state: () => LevelState;
  location: MutableRefObject<Id>;
  closed: MutableRefObject<ReadonlySet<Id>>;
  /** The movers' rounds: a guide keeps clear of the movers where they stand, as of Elli. */
  rounds: MutableRefObject<Rounds>;
  /** Her companions where they stand, which a guide keeps clear of too. */
  company: MutableRefObject<Company>;
}

/**
 * Each frame, steps guidance on by the seconds of active play since the last, and shows the cue it
 * runs: the stir's leaves, or a guide where its run has taken it, fading in as it appears and out as
 * it leaves. A cue retired early, by a solved step or a failure, fades where it stands and is gone.
 */
export function LevelGuidance({ module, guidance, life, state, location, closed, rounds, company }: GuidanceProps) {
  const figures = useRef(new Map<Id, Figure>());
  // Guides whose models couldn't load: guidance passes them over, and the rest of the level plays on.
  const missing = useRef(new Set<Id>());
  const fading = useRef(new Map<Id, Fading>());
  const leaves = useRef<Group>(null);
  const specks = useRef<InstancedMesh>(null);
  const stirFade = useRef(0);
  // How far a stir has gone from sight while play is held, as in a staged moment: it would hang in the air.
  const hushed = useRef(0);
  const reduced = useMemo(prefersReducedMotion, []);
  const steps = useMemo(() => new Map((module.guidance?.steps ?? []).map((s) => [s.id, s])), [module]);

  useFrame((three, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const elli = feetPlace(module, location.current);
    // What the player sees: what the camera frames, clear of its edges, with nothing shown in between.
    const level = state();
    const camera = cameraNow(three.camera as PerspectiveCamera);
    // A guide keeps clear of Elli, what she carries, her companions, the movers and the rest of what is in its way.
    const way = guideWay(module, level.world, [...elliParts({ x: elli.x, y: elli.y ?? 0, z: elli.z }, playerState.held), ...companyParts(module, company.current), ...moverParts(module, roundsAt(module, rounds.current))]);
    const events = guidance.frame(life.watch, level, elli, closed.current, cameraSees(module, level, elli, camera), missing.current, way);
    for (const e of events) {
      // A guide retired early fades where it stood.
      if (e.kind === "retired" && e.cue.run) fading.current.set(e.cue.run.guide, { at: runAt(e.cue.run, elli), left: GUIDE.fade });
      if (e.kind === "retired" && e.cue.kind === "stir") stirFade.current = 0.4;
    }
    const cue = guidance.state.cue;
    // The guides: the one running, and any fading out.
    for (const [id, figure] of figures.current) {
      const run = cue?.run?.guide === id ? cue.run : null;
      const going = fading.current.get(id);
      if (run && cue) {
        fading.current.delete(id);
        const at = runAt(run, elli);
        figure.group.visible = true;
        figure.group.position.set(at.x, at.y, at.z);
        figure.group.rotation.set(0, at.yaw * DEG, 0);
        const appear = Math.min(1, cue.ran / GUIDE.fade);
        const vanish = run.phase === "fade" ? 1 - run.waited / GUIDE.fade : 1;
        fade(figure.materials, Math.max(0, Math.min(appear, vanish)));
        figure.draw?.(dt, run);
      } else if (going) {
        going.left -= dt;
        if (going.left <= 0) {
          fading.current.delete(id);
          figure.group.visible = false;
          continue;
        }
        figure.group.visible = true;
        figure.group.position.set(going.at.x, going.at.y, going.at.z);
        fade(figure.materials, going.left / GUIDE.fade);
        figure.draw?.(dt, null);
      } else figure.group.visible = false;
    }
    // The stir: leaves twirling up near the relevant place, or one drifting along its way.
    const g = leaves.current;
    const s = specks.current;
    if (!g || !s) return;
    const step = cue?.kind === "stir" ? steps.get(cue.step) : undefined;
    if (!step || !cue) {
      if (stirFade.current > 0) {
        stirFade.current -= dt;
        for (const m of [...(g.children as Mesh[]), s]) fade([m.material as MeshStandardMaterial], Math.max(0, stirFade.current / 0.4));
      } else g.visible = s.visible = false;
      return;
    }
    s.visible = step.stir.of === "snow" || step.stir.of === "sparks";
    g.visible = !s.visible;
    if (s.visible) showSpecks(s, step, cue, reduced);
    else showStir(g, step, cue, reduced);
    hushed.current = Math.min(1, Math.max(0, hushed.current + (life.watch.held.length > 0 ? dt : -dt) / 0.4));
    if (hushed.current > 0) for (const m of [...(g.children as Mesh[]), s]) {
      const material = m.material as MeshStandardMaterial;
      material.opacity *= 1 - hushed.current;
    }
  });

  if (!module.guidance) return null;
  return (
    <>
      {module.guidance.guides.map((def) =>
        def.asset ? (
          <ModelBoundary key={def.id} id={def.asset} fallback={null} onError={() => missing.current.add(def.id)}>
            <LibraryGuide def={def} into={figures} />
          </ModelBoundary>
        ) : (
          <BoxGuide key={def.id} def={def} into={figures} />
        ),
      )}
      <group ref={leaves} visible={false}>
        {Array.from({ length: LEAVES }, (_, i) => (
          <mesh key={i}>
            <planeGeometry args={[0.3, 0.19]} />
            <meshStandardMaterial color={LEAF} emissive={LEAF} emissiveIntensity={0.35} side={DoubleSide} roughness={0.9} transparent />
          </mesh>
        ))}
      </group>
      <instancedMesh ref={specks} args={[undefined, undefined, SPECKS]} visible={false} frustumCulled={false}>
        <icosahedronGeometry args={[0.5, 0]} />
        <meshStandardMaterial roughness={0.9} transparent />
      </instancedMesh>
    </>
  );
}

const placed = new Matrix4();
/** Places a stir's snow or sparks for `cue`. */
function showSpecks(m: InstancedMesh, { stir }: GuidanceStepDef, cue: Cue, reduced: boolean) {
  const kind = SPECK[stir.of === "sparks" ? "sparks" : "snow"];
  const material = m.material as MeshStandardMaterial;
  material.color.set(stir.colour ?? kind.colour);
  material.emissive.set(stir.colour ?? kind.colour);
  material.emissiveIntensity = kind.glows;
  material.opacity = 1;
  for (let i = 0; i < SPECKS; i++) {
    const p = speckAt(stir, i, cue.ran / GUIDE.stir, reduced);
    m.setMatrixAt(i, placed.makeScale(p.size, p.size, p.size).setPosition(p.x, p.y, p.z));
  }
  m.instanceMatrix.needsUpdate = true;
}

/** Places a stir's leaves for `cue`: twirling up and settling at its spot, or one leaf drifting along its way. Under reduced motion they rise and fall without spinning. */
function showStir(g: Group, step: GuidanceStepDef, cue: Cue, reduced: boolean) {
  const stir = step.stir;
  const t = cue.ran / GUIDE.stir;
  // In over a fifth of a second, out over the last fifth.
  const opacity = Math.max(0, Math.min(1, cue.ran / 0.3, (1 - t) / 0.2));
  const meshes = g.children as Mesh[];
  meshes.forEach((m, i) => {
    const material = m.material as MeshStandardMaterial;
    if (stir.colour) {
      material.color.set(stir.colour);
      material.emissive.set(stir.colour);
    }
    material.opacity = opacity;
    if (stir.drift) {
      m.visible = i === 0;
      if (i > 0) return;
      const p = alongPoints([stir.at, ...stir.drift], t);
      m.position.set(p.x, (p.y ?? 0) + 0.5 + 0.12 * Math.sin(cue.ran * 4), p.z);
      m.rotation.set(-0.9 + 0.3 * Math.sin(cue.ran * 2), reduced ? 0.5 : cue.ran * 2.5, 0.3 * Math.sin(cue.ran * 3));
      return;
    }
    m.visible = true;
    const turn = (i / LEAVES) * Math.PI * 2 + (reduced ? 0 : cue.ran * 3.2);
    const rise = Math.sin(Math.PI * t) * (reduced ? 0.6 : 1.1);
    const radius = 0.25 + 0.15 * Math.sin(t * Math.PI);
    m.position.set(stir.at.x + Math.cos(turn) * radius, (stir.at.y ?? 0) + 0.08 + rise * (0.7 + 0.3 * ((i * 37) % 10) / 10), stir.at.z + Math.sin(turn) * radius);
    m.rotation.set(-0.9 + 0.35 * Math.sin(cue.ran * (2 + i * 0.3)), reduced ? turn : cue.ran * 4 + i, 0.3 * Math.sin(cue.ran * 3 + i));
  });
}

/** A guide drawn as a library figure, running or flying while it moves and idling while it waits. One that flies waits in the air, on the wing, unless it lands. */
function LibraryGuide({ def, into }: { def: GuideDef; into: MutableRefObject<Map<Id, Figure>> }) {
  const figure = FIGURES.find((f) => `library:${f.id}` === def.asset)!;
  const gltf = useGLTF(libraryUrl(figure.path));
  const group = useRef<Group>(null);
  const detail = useDetail();
  const { model, mixer, materials, draw } = useMemo(() => {
    const plain = detail ? null : new MeshStandardMaterial({ color: GUIDE_COLOUR, emissive: GUIDE_GLOW, emissiveIntensity: 0.6, roughness: 0.9 });
    const { model, mixer, box } = prepareModel(gltf.scene, gltf.animations, plain);
    // Copies of its own, so it fades and glows without any other of its kind.
    const materials = plain ? [plain] : ownCopies(model);
    if (!plain)
      for (const m of materials) {
        m.emissive.copy(m.color);
        m.emissiveMap = m.map;
        m.emissiveIntensity = GUIDE_OWN;
      }
    const size = box.max.y - box.min.y || 1;
    const height = def.height ?? GUIDE.height;
    const scale = height / size;
    model.scale.setScalar(scale);
    model.position.y = -box.min.y * scale;
    const turns = guideTurns(def);
    const carrier = !turns ? null : turns.air > 0 ? bankingOf(model) : turns.free ? null : footingOf(model);
    const clips = figureClips(gltf.animations.map((c) => c.name), height, figure.gaits);
    const moves = clipMoves(mixer, gltf.animations, model, turns && turns.air > 0 && clips.run && !def.lands ? { ...clips, idle: clips.run.name } : clips, turns !== null);
    const how: Carriage = { yaw: 0, bend: 0, look: 0, bank: 0, walks: false };
    const draw = (dt: number, run: GuideRun | null) => {
      const speed = run ? guideSpeed(run) : 0;
      // A bird that lands is on the wing until it stands, also where it turns in the air. As it fades it stays as it was.
      if (!def.lands) how.walks = speed > 0;
      else if (run) how.walks = !hasLanded(run);
      const h = run?.heading;
      if (h && turns) {
        how.yaw = h.yaw;
        how.look = h.look;
        how.bend = bendOf(h, how.walks ? run.speed : 0, turns);
        how.bank = run && hasLanded(run) ? 0 : bankOf(h, speed, turns);
        // What has no feet to step round with, a snake, crawls as it turns.
        if (h.turning && !carrier && !turns.free) how.walks = true;
      }
      moves?.({ speed, how });
      if (carrier) carrier.carry(mixer, dt, how);
      else mixer.update(dt);
    };
    willWear(model, fadedFrom);
    return { model, mixer, materials, draw };
  }, [gltf, def, figure, detail]);
  useEffect(() => {
    const g = group.current;
    if (!g) return;
    into.current.set(def.id, { group: g, materials, draw });
    return () => {
      into.current.delete(def.id);
      mixer.stopAllAction();
      for (const m of materials) m.dispose();
    };
  }, [def.id, into, materials, mixer, draw]);
  return (
    <group ref={group} visible={false}>
      <primitive object={model} />
    </group>
  );
}

/** A guide drawn as rough boxes, a stand-in. */
function BoxGuide({ def, into }: { def: GuideDef; into: MutableRefObject<Map<Id, Figure>> }) {
  const group = useRef<Group>(null);
  const materials = useMemo(() => def.boxes!.map((b) => new MeshStandardMaterial({ color: b.colour ?? GUIDE_COLOUR, roughness: 0.9 })), [def.boxes]);
  useEffect(() => {
    const g = group.current;
    if (!g) return;
    into.current.set(def.id, { group: g, materials });
    return () => {
      into.current.delete(def.id);
      for (const m of materials) m.dispose();
    };
  }, [def.id, into, materials]);
  return (
    <group ref={group} visible={false}>
      {def.boxes!.map((b, i) => (
        <mesh key={i} position={[...b.at]} material={materials[i]} castShadow>
          <boxGeometry args={[...b.size]} />
        </mesh>
      ))}
    </group>
  );
}
