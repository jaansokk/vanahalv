import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CapsuleCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { Quaternion, Vector3, type Group, type Mesh, type Object3D, type PerspectiveCamera } from "three";
import { libraryUrl } from "../lib/assets";
import { bankingOf } from "../lib/banking";
import { FIGURES } from "../lib/casting";
import { figureClips } from "../lib/clips";
import { inHandsOf, palmsOn } from "../lib/level/bearing";
import { BODY } from "../lib/level/bodies";
import { bodyAt, COMPANIONS, companionTurns, figureInFrame, gone, heightIn, onIce, stepCompany, type Company } from "../lib/level/companions";
import type { CompanionDef, Id, LevelModule, LevelState, WorldState } from "../lib/level/contract";
import { waterOf, whoMelts, type Water } from "../lib/level/melting";
import { countedOf } from "../lib/level/moments";
import { moverParts, roundsAt, type Rounds } from "../lib/level/movers";
import type { Treading } from "../lib/level/tracks";
import { doesSeated, stepSeated, UPRIGHT, type Seated } from "../lib/level/sitting";
import { footingOf, type Carriage } from "../lib/footing";
import { clipMoves, STANDS } from "../lib/moves";
import { findPerson, madeId } from "../lib/made/catalogue";
import type { MadeFigure } from "../lib/made/contract";
import { leanBone } from "../lib/pose";
import { between, LEAP, strideAt, strideOf } from "../lib/stride";
import { body as inPlay } from "../lib/traversal/body";
import { ICE } from "../lib/traversal/ice";
import { bankOf, bendOf, round, type Turns } from "../lib/turning";
import { useDetail } from "./detail";
import { elliNow, playerState } from "./input";
import { Icing, mayMelt } from "./ice";
import { bearers } from "./inHands";
import { willWear } from "./gpu/standIns";
import { cameraNow, fade, fadedFrom } from "./LevelGuidance";
import { PUT } from "./LevelWorld";
import { mutedFor, ownCopies, prepareModel } from "./libraryModel";
import { ModelBoundary } from "./ModelBoundary";
import { Person, type PersonMotion } from "./made/Person";
import { feetOf, walks } from "./walks";

// The level's companions: figures that go with Elli. The rules are in ../lib/level/companions.ts and
// ../lib/level/moments.ts; this only steps them each frame and draws where they are. A figure
// without clips of its own swings its limbs as a stand-in for a walk (../lib/stride.ts).

const DEG = Math.PI / 180;
const UP = new Vector3(0, 1, 0);

interface ClockProps {
  module: LevelModule;
  company: MutableRefObject<Company>;
  rounds: MutableRefObject<Rounds>;
  /** The playthrough as play shows it, with closed rooms' doors held shut. */
  state: () => LevelState;
  /** Whether play runs, and whether a staged moment does instead, with nothing else holding it. */
  running: () => boolean;
  staging: () => boolean;
  /** Whether Elli stands on the ground. */
  ground: () => boolean;
  /** Each frame's seconds of a staged moment, once its companions have acted them. */
  onStaged: (seconds: number) => void;
}

/**
 * Each frame that play runs, takes the companions on with Elli, or while a moment is staged, on in
 * what it has them do. Neither goes on while the menu, a hidden page or a failure holds play. Placed
 * with the movers' clock, before everything that reads where they stand.
 */
export function CompanyClock({ module, company, rounds, state, running, staging, ground, onStaged }: ClockProps) {
  // Whether the next frame is the first after a pause or a hidden page.
  const afresh = useRef(true);
  useEffect(() => {
    const note = () => void (afresh.current = true);
    document.addEventListener("visibilitychange", note);
    return () => document.removeEventListener("visibilitychange", note);
  }, []);
  useFrame((three, rawDt) => {
    const staged = staging();
    if (rawDt === 0 || (!staged && !running())) {
      afresh.current = true;
      return;
    }
    // A hidden tab can hand over a long frame: count no more than a short one. A moment holds Elli
    // for as long as it says, so there a slow frame counts in full, in short steps.
    const steps = staged ? countedOf(rawDt, afresh.current) : [Math.min(rawDt, 1 / 20)];
    afresh.current = false;
    const p = elliNow();
    const camera = cameraNow(three.camera as PerspectiveCamera);
    const around = {
      state: state(),
      elli: { feet: { x: p.x, y: p.y - inPlay.center, z: p.z }, going: playerState.going, held: playerState.held, ground: ground() },
      others: moverParts(module, roundsAt(module, rounds.current)),
      seen: (at: { x: number; y: number; z: number }, height: number) => figureInFrame(camera, at, height),
    };
    for (const dt of steps) {
      company.current = stepCompany(module, company.current, dt, around, staged);
      if (!staged) continue;
      onStaged(dt);
      if (!staging()) break;
    }
  });
  return null;
}

/** What a companion's figure shows now: how much of it, how fast it goes, how far it went in the last frame, and how far it is into a leap's pose, from 0 to 1. */
interface Gait {
  on: boolean;
  shown: number;
  speed: number;
  went: number;
  leaps: number;
  /** For an animal, the way it faces, how it bends or leans into a turn, and whether its clip carries it. */
  how: Carriage;
  /** Whether it steps round on the spot. */
  turning: boolean;
  /** Whether it is on ice, where its steps are short. */
  short: boolean;
  /** How far its figure is from where it stands, on its way to a seat or on it, and whether its body is on the seat. */
  seated: Seated;
  onSeat: boolean;
  /** What a moment has it do where it stands, or have hold of, and how far it has turned to water. */
  does: string | null;
  holds: PersonMotion["holds"];
  water: Water | null;
  /** Draws the figure `dt` seconds on, once it is where it goes: its feet stay where they stand on the ground. */
  draw: ((dt: number) => void) | null;
}

/** What of its own, that is an object of the level too, a companion hasn't on it now, and how it has its hat in its hands. */
interface Has {
  bareheaded: boolean;
  handsFree: boolean;
  hat: PersonMotion["hat"];
  bears: PersonMotion["bears"];
}
function hasOn(module: LevelModule, def: CompanionDef, world: WorldState): Has {
  const { hat, stick } = def;
  const of = (id: Id) => world.objects[id]!.state;
  const now = hat && of(hat.object);
  const by = hat?.brings?.[now!];
  return { bareheaded: hat !== undefined && !hat.worn.includes(now!), handsFree: stick !== undefined && !stick.held.includes(of(stick.object)), hat: by === undefined ? undefined : { by, full: hat!.full?.[now!] }, bears: bearsNow(module, def, world) };
}
/** What it bears before it, if anything, and by what. Where that is each frame is for who draws it (./HandedThings.tsx). */
function bearsNow(module: LevelModule, def: CompanionDef, world: WorldState): PersonMotion["bears"] {
  const has = inHandsOf(def, world);
  const palms = has && palmsOn(module.objects!.find((o) => o.id === has.object)!, world.objects[has.object]!.state);
  if (!palms) return undefined;
  const { object } = has;
  const lays: NonNullable<PersonMotion["bears"]>["lays"] = (figure, at) => {
    const b = bearers.get(def.id);
    if (b) Object.assign(b, { object, figure, at });
    else bearers.set(def.id, { object, figure, at, shown: 0 });
  };
  return { by: has.how, palms, lays };
}
/** What a person does now. How they do it with a hat in their hands is theirs (../lib/figures/performer.ts). */
const doesNow = ({ seated, does }: Gait, moves: MadeFigure["moves"] | undefined): string => doesSeated(seated.sits, does, (id) => moves?.[id]?.seat !== undefined);

/**
 * A companion where the rules have taken it, a body Elli can't walk through, as tall as it is. Put
 * somewhere, as by a restore, it is there at once and never swept there. One that leaves fades where
 * it stood.
 */
function LevelCompanion({ module, def, company, has }: { module: LevelModule; def: CompanionDef; company: MutableRefObject<Company>; has: Has }) {
  const group = useRef<Group>(null);
  const body = useRef<RapierRigidBody>(null);
  const solid = useRef(true);
  const gait = useRef<Gait>({ on: false, shown: 0, speed: 0, went: 0, leaps: 0, how: { yaw: 0, bend: 0, look: 0, bank: 0, walks: false }, turning: false, short: false, seated: UPRIGHT, onSeat: false, does: null, holds: undefined, water: null, draw: null });
  const figure = useRef<Group>(null);
  const height = heightIn(module, def.id);
  const made = madeId(def.asset);
  const detail = useDetail();
  const moves = made === null ? undefined : findPerson(made)?.moves;
  const seat = moves?.sit?.seat;
  const half = Math.max(0.01, height / 2 - BODY.figure);
  const turns = companionTurns(module, def.id);
  const melts = useMemo(() => whoMelts(module).has(def.id), [module, def]);
  useEffect(() => () => void bearers.delete(def.id), [def.id]);
  // What has no feet, or flies, leaves no prints.
  const footless = turns !== null && (turns.free || turns.air > 0);
  /** Their feet as a made person's bones have them: a frame behind, or none. */
  const feet = useRef<Treading["feet"]>(null);
  useFrame((_, rawDt) => {
    const g = group.current;
    const b = body.current;
    if (!g || !b || rawDt === 0) return;
    const dt = Math.min(rawDt, 1 / 20);
    const l = gait.current;
    const w = company.current.walkers.find((x) => x.id === def.id);
    const there = w !== undefined && !gone(w);
    if (there !== solid.current) {
      b.setEnabled(there);
      solid.current = there;
    }
    if (!w) {
      l.on = false;
      // One that has turned to water is gone: nothing of it is left to fade.
      l.shown = l.water && l.water.clear > 0 ? 0 : Math.max(0, l.shown - dt / COMPANIONS.appear);
      l.water = null;
      l.went = 0;
    } else {
      // Taken along on what glides, it takes no step of its own.
      const moved = Math.hypot(w.x - g.position.x, w.z - g.position.z);
      const went = w.ride || w.holds ? 0 : moved;
      const way = Math.atan2(w.x - g.position.x, w.z - g.position.z) / DEG;
      const put = !l.on || moved > PUT;
      const was = b.translation();
      // Seated for good, its body is on the seat with it, and is there at once.
      const at = bodyAt(w);
      const to = { x: at.x, y: at.y, z: at.z };
      if (Math.hypot(to.x - was.x, to.y - was.y, to.z - was.z) > PUT || l.onSeat !== (at !== w)) b.setTranslation(to, true);
      else b.setNextKinematicTranslation(to);
      l.onSeat = at !== w;
      l.on = true;
      l.shown = w.shown;
      l.does = w.does && (l.speed < 0.1 || moves?.[w.does]?.onTheGo) ? w.does : null;
      l.holds = w.holds?.now;
      l.water = waterOf(w.clear, w.melt);
      l.short = onIce(module, w);
      l.went = put ? 0 : went;
      l.speed = put ? 0 : l.speed + (went / dt - l.speed) * (1 - Math.exp(-dt * 12));
      l.leaps += ((w.leap ? 1 : 0) - l.leaps) * (1 - Math.exp(-dt * 12));
      // Up and down a step it eases, as its body doesn't.
      const y = put || w.leap || w.ride ? w.y : g.position.y + (w.y - g.position.y) * (1 - Math.exp(-dt * 14));
      g.position.set(w.x, y, w.z);
      g.rotation.set(0, w.yaw * DEG, 0);
      if (w.tilt) g.quaternion.premultiply(w.tilt);
      if (seat !== undefined && figure.current) {
        // Put there, as by a restore, it is on its seat at once.
        l.seated = put ? stepSeated(UPRIGHT, w, height, seat, Infinity) : stepSeated(l.seated, w, height, seat, dt);
        const { x, y, z } = l.seated.off;
        figure.current.position.set(x, y, z).applyAxisAngle(UP, -w.yaw * DEG);
      }
      if (turns) {
        l.how.yaw = w.yaw;
        l.how.look = w.look;
        l.how.bend = bendOf(w, l.speed, turns);
        l.how.bank = bankOf(w, l.speed, turns);
        // Its own steps take it forward. Made to a side, or round on the spot, it is stepped there.
        l.how.walks = l.leaps > 0.1 || (l.speed >= STANDS && !w.turning && (turns.free || went < 1e-4 || Math.abs(round(w.yaw, way)) < 60));
        l.turning = w.turning;
      }
    }
    g.visible = l.shown > 0.01;
    const bearer = bearers.get(def.id);
    if (bearer) bearer.shown = g.visible ? l.shown : 0;
    l.draw?.(dt);
    if (walks.asked && !footless) {
      const on = w !== undefined && l.on && l.shown > 0.5 && !w.ride && !l.water;
      walks.of.set(def.id, { at: { x: g.position.x, y: w?.y ?? 0, z: g.position.z }, yaw: g.rotation.y, height, walks: on, ground: !w?.leap, glides: false, feet: feet.current, paws: turns !== null });
    }
  });
  return (
    <>
      <RigidBody ref={body} type="kinematicPosition" colliders={false} position={[0, -50, 0]}>
        <CapsuleCollider args={[half, BODY.figure]} position={[0, half + BODY.figure, 0]} />
      </RigidBody>
      <group ref={group} visible={false}>
        <ModelBoundary key={def.asset} id={def.asset} fallback={null}>
          {made !== null ? (
            <group ref={figure}>
              <Person id={made} look={detail ? "own" : "game"} height={height} melts={melts} drawn={(bones, to) => void (feet.current = walks.asked ? feetOf(bones, group.current!.position.y, to) : null)} motion={() => ({ does: doesNow(gait.current, moves), holds: gait.current.holds, water: gait.current.water, speed: Math.max(gait.current.speed, gait.current.seated.speed), walks: def.walks === true || gait.current.short, short: gait.current.short, leaps: gait.current.leaps, shown: gait.current.shown, bareheaded: has.bareheaded, handsFree: has.handsFree, hat: has.hat, bears: has.bears })} />
            </group>
          ) : (
            <CompanionFigure def={def} height={height} gait={gait} turns={turns} melts={melts} />
          )}
        </ModelBoundary>
      </group>
    </>
  );
}

/** The level's companions, each where the rules have it, with their hats and what they bear as `world` shows them. Inside the physics, as bodies. */
export function LevelCompanions({ module, company, world }: { module: LevelModule; company: MutableRefObject<Company>; world: WorldState }) {
  return (
    <>
      {(module.companions ?? []).map((def) => (
        <LevelCompanion key={def.id} module={module} def={def} company={company} has={hasOn(module, def, world)} />
      ))}
    </>
  );
}

/** A companion's library figure, in the cast's muted tone, scaled to `height` with its feet on the ground, going as `gait` says. `melts` is whether it may turn to water. */
function CompanionFigure({ def, height, gait, turns, melts }: { def: CompanionDef; height: number; gait: MutableRefObject<Gait>; turns: Turns | null; melts: boolean }) {
  const figure = FIGURES.find((f) => `library:${f.id}` === def.asset)!;
  const gltf = useGLTF(libraryUrl(figure.path));
  const detail = useDetail();
  const { model, mixer, materials, meshes, moves, carrier } = useMemo(() => {
    // Materials of its own, so it fades without the rest of the cast.
    const muted = detail ? null : mutedFor(figure.character_kinds[0] ?? "human").clone();
    const { model, mixer, box } = prepareModel(gltf.scene, gltf.animations, muted);
    const materials = muted ? [muted] : ownCopies(model);
    const scale = height / (box.max.y - box.min.y || 1);
    const foot = -box.min.y * scale;
    model.scale.setScalar(scale);
    model.position.y = foot;
    const meshes: Mesh[] = [];
    model.traverse((o) => void ((o as Mesh).isMesh && meshes.push(o as Mesh)));
    willWear(model, fadedFrom);
    return { model, mixer, materials, meshes, carrier: !turns ? null : turns.air > 0 ? bankingOf(model) : turns.free ? null : footingOf(model), moves: clipMoves(mixer, gltf.animations, model, figureClips(gltf.animations.map((c) => c.name), height, figure.gaits), turns !== null) ?? limbsOf(model, foot, height) };
  }, [gltf, height, figure, turns, detail]);
  useEffect(
    () => () => {
      mixer.stopAllAction();
      for (const m of materials) m.dispose();
    },
    [mixer, materials],
  );
  useEffect(() => (melts ? mayMelt(() => model) : undefined), [model, melts]);
  useEffect(() => {
    const l = gait.current;
    const icing = new Icing();
    l.draw = (dt) => {
      if (!l.water || l.shown <= 0.01) icing.step(null, () => null);
      if (l.shown <= 0.01) return;
      if (l.water) {
        // It slows as it goes clear, and as ice it stands still.
        mixer.update(dt * (1 - l.water.clear));
        icing.step(l.water, () => ({ figure: model, foot: model.parent!.getWorldPosition(new Vector3()), height }));
        return;
      }
      fade(materials, l.shown);
      // Half gone, it casts no shadow.
      const casts = l.shown > 0.5;
      if (meshes[0] && meshes[0].castShadow !== casts) for (const m of meshes) m.castShadow = casts;
      // What has no feet to step round with, a snake, crawls as it turns.
      if (l.turning && !carrier) l.how.walks = true;
      moves(l);
      if (carrier) carrier.carry(mixer, dt, l.how);
      else mixer.update(dt);
    };
    return () => {
      icing.step(null, () => null);
      l.draw = null;
    };
  }, [gait, height, materials, meshes, mixer, model, moves, carrier]);
  return <primitive object={model} />;
}

const right = new Vector3();

/** The limbs of a figure without clips, swung by how far it has gone and set back to how it stands each time. */
function limbsOf(model: Object3D, foot: number, height: number): (gait: Gait) => void {
  const names = ["UpperLeg", "LowerLeg", "UpperArm"] as const;
  const bones = (["L", "R"] as const).map((side) => names.map((n) => model.getObjectByName(`${n}${side}`) ?? model.getObjectByName(`${n}.${side}`)));
  const stands = bones.map((of) => of.map((b) => b?.quaternion.clone() ?? new Quaternion()));
  let phase = 0;
  return ({ speed, went, leaps, short }) => {
    const share = short ? ICE.share : 1;
    phase = (phase + (went / (strideOf(speed, height) * share)) * 2 * Math.PI) % (2 * Math.PI);
    const pose = between(strideAt(phase, speed, height), LEAP, leaps);
    right.set(1, 0, 0).transformDirection(model.matrixWorld);
    [pose.left, pose.right].forEach((limbs, i) => {
      // Turned about its right, what hangs down goes back, so forward is the other way.
      [-limbs.thigh * share, limbs.knee, -limbs.arm * share].forEach((angle, j) => {
        const bone = bones[i]![j];
        if (!bone) return;
        bone.quaternion.copy(stands[i]![j]!);
        leanBone(bone, right, angle);
      });
    });
    model.position.y = foot - pose.drop * share * share;
  };
}
