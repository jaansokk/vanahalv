import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Vector3, type Camera, type Object3D } from "three";
import { madePerson, modelFor } from "../lib/casting";
import { hidingFor, hidingSize } from "../lib/hidingPlaces";
import { Awaited } from "./Awaited";
import { CastFigure } from "./CastFigure";
import { CastProp } from "./CastProp";
import { ModelBoundary } from "./ModelBoundary";
import type { View } from "../lib/controls";
import { EXIT_LABEL_WIDTH, keepOnScreen, type Point } from "../lib/labels";
import { nextInteraction, openExits, type SceneSpec } from "../lib/sceneSpec";
import { currentPlan, stageFor, step, subjectFigure, type Placed, type Stage } from "../lib/stage";
import type { Layout } from "../lib/stages";
import { playerState } from "./input";

const CastPerson = lazy(() => import("./CastPerson"));

/**
 * The open dialogue bar's way back into the scene, which the page's bar uses: a pick goes through the
 * scene's guard against firing twice, and Esc closes the bar. It names the interaction it was opened
 * for, so that the page never shows it for the next one, in the moment before the bar closes.
 */
export interface BarHandle {
  interaction: string;
  choose: (option: string) => void;
  close: () => void;
}

interface SceneStageProps {
  spec: SceneSpec;
  index: number;
  view: View;
  /** How the episode's layout mirrors and offsets the stage's spots (src/lib/stages.ts). */
  layout: Layout;
  picks: string[];
  /** The exits the service says are open. */
  open: string[];
  /** Changes on every answer from the driver, including a refusal, to clear the guard. */
  nonce: number;
  onPick: (option: string) => void;
  onExit: (exit: string) => void;
  /** Called with the bar's handle when E at the figure opens the dialogue bar, and with null when it closes. */
  onBar: (bar: BarHandle | null) => void;
  /** The menu or developer mode's gallery is open over the game: the scene takes no keys and triggers nothing. */
  paused: boolean;
}

/** The height of a label over a model whose top stands `top` metres up. */
const labelHeight = (top: number) => Math.max(top, 0.6) + 0.35;

/** A label over the stage, which a model's label and its fallback share. */
function StageLabel({ y, children }: { y: number; children: ReactNode }) {
  return (
    <Html position={[0, y, 0]} center className="stage-label" zIndexRange={[10, 0]}>
      {children}
    </Html>
  );
}

/** A label that stands alone only until its model comes. */
const withAwaited = (label: ReactNode) => (
  <>
    {label}
    <Awaited />
  </>
);

/**
 * A cast member or an item, as the asset library's model for it or a person built in code (`modelFor`). Its label is its name,
 * and E while Elli can open the dialogue bar there. The label shows alone while the model loads, so
 * a spot Elli can act at is never unmarked, and a model that can't be loaded leaves it alone, so the
 * scene stays playable. No box or capsule stands in for the model.
 */
function Figure({ placed, act }: { placed: Placed; act: boolean }) {
  const { x, z, label, member, item } = placed;
  const model = useMemo(() => modelFor({ member, item }), [member, item]);
  if (!model) return null;
  const person = madePerson(model.id);
  const text = (
    <>
      {label}
      {act && <kbd>E</kbd>}
    </>
  );
  const alone = <StageLabel y={labelHeight(model.as === "figure" ? model.height : 0.6)}>{text}</StageLabel>;
  const awaited = withAwaited(alone);
  return (
    <group position={[x, 0, z]}>
      <ModelBoundary key={model.id} id={model.id} fallback={alone}>
        <Suspense fallback={awaited}>
          {model.as === "figure" ? (
            <>
              {person === null ? <CastFigure id={model.id} kind={model.kind} height={model.height} /> : <CastPerson id={person} kind={model.kind} height={model.height} />}
              <StageLabel y={labelHeight(model.height)}>{text}</StageLabel>
            </>
          ) : (
            <CastProp id={model.id} size={model.size} tone="item">
              {(top) => <StageLabel y={labelHeight(top)}>{text}</StageLabel>}
            </CastProp>
          )}
        </Suspense>
      </ModelBoundary>
    </group>
  );
}

/** Over a tree or a house, the hiding place's label stays near eye level. */
const HIDING_LABEL_TOP = 2.2;

/**
 * The hiding place, as the prop its scene's hiding place stands as (`hidingFor`). Walking into it
 * picks the hide option, so its label shows alone while the prop loads, or if it can't be loaded.
 */
function HidingPlace({ id, x, z }: { id: string; x: number; z: number }) {
  const alone = <StageLabel y={1.1}>hiding place</StageLabel>;
  const awaited = withAwaited(alone);
  return (
    <group position={[x, 0, z]}>
      <ModelBoundary key={id} id={id} fallback={alone}>
        <Suspense fallback={awaited}>
          <CastProp id={id} size={hidingSize(id)} tone="prop">
            {(top) => <StageLabel y={labelHeight(Math.min(top, HIDING_LABEL_TOP))}>hiding place</StageLabel>}
          </CastProp>
        </Suspense>
      </ModelBoundary>
    </group>
  );
}

const anchor = new Vector3();

/**
 * An exit: a lit path on the ground that Elli walks onto. Its label wraps, hangs `lift` metres over it, and stays whole on screen near an edge.
 * Until it is `open` nothing of it shows, but its light is there, dark: with one light more, every lit shader would be put together anew in the middle of play.
 */
function ExitPath({ x, z, lift, label, open }: { x: number; z: number; lift: number; label: string; open: boolean }) {
  // Half the label's size, as it was last laid out, before it has been, or while it is hidden.
  const half = useRef<Point>({ x: EXIT_LABEL_WIDTH / 2, y: 16 });
  const observer = useRef<ResizeObserver | null>(null);
  const box = useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el) return;
    const measure = () => {
      if (el.offsetWidth > 0) half.current = { x: el.offsetWidth / 2, y: el.offsetHeight / 2 };
    };
    measure();
    observer.current = new ResizeObserver(measure);
    observer.current.observe(el);
  }, []);
  useEffect(() => () => observer.current?.disconnect(), []);
  const place = useCallback((el: Object3D, camera: Camera, size: { width: number; height: number }) => {
    anchor.setFromMatrixPosition(el.matrixWorld).project(camera);
    const at = keepOnScreen({ x: ((anchor.x + 1) / 2) * size.width, y: ((1 - anchor.y) / 2) * size.height }, half.current, size);
    return [at.x, at.y];
  }, []);
  return (
    <group position={[x, 0.02, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} visible={open}>
        <ringGeometry args={[0.7, 1.2, 32]} />
        <meshBasicMaterial color="#ffb070" transparent opacity={0.55} />
      </mesh>
      <pointLight position={[0, 0.8, 0]} color="#ffb070" intensity={open ? 1.4 : 0} distance={4} decay={2} />
      {open && (
        <Html ref={box} position={[0, lift, 0]} center className="stage-label stage-exit" zIndexRange={[10, 0]} calculatePosition={place}>
          → {label}
        </Html>
      )}
    </group>
  );
}

/**
 * The scene on its stage, built from the spec: the cast, the items and the hiding place, cast
 * from the asset library, and the open exits. What Elli does among them picks options and takes
 * exits. E at the subject opens the dialogue bar, which the page shows (`BarHandle`).
 */
export function SceneStage({ spec, index, view, layout, picks, open, nonce, onPick, onExit, onBar, paused }: SceneStageProps) {
  // Each answer from the service is a new spec object, so the stage and Elli's start follow the
  // scene's id and index, not the object: a pick mustn't send her back to the start.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stage: Stage = useMemo(() => stageFor(spec, view, layout), [spec.id, index, view, layout]);
  const [act, setAct] = useState(false);
  const [bar, setBar] = useState(false);
  const state = useRef({ engaged: false, pending: false, e: false, bar: false });
  const pick = useRef(onPick);
  useLayoutEffect(() => {
    pick.current = onPick;
  });

  // The open bar's way back in. A pick from it is guarded like one Elli makes in the world.
  const handle = useMemo<Omit<BarHandle, "interaction">>(
    () => ({
      choose(option) {
        if (state.current.pending) return;
        state.current.pending = true;
        pick.current(option);
      },
      close() {
        state.current.bar = false;
        setBar(false);
      },
    }),
    [],
  );
  const interaction = nextInteraction(spec, picks)?.id ?? null;
  useEffect(() => {
    if (!bar || !interaction) return;
    onBar({ ...handle, interaction });
    return () => onBar(null);
  }, [bar, handle, onBar, interaction]);

  // Each new scene places Elli at its start.
  useEffect(() => {
    playerState.teleport = { x: stage.start.x, z: stage.start.z };
    state.current.engaged = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec.id, index]);

  // With ?debug, checks in the browser can read where things stand.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("debug")) {
      (window as unknown as { vanahalvStage: unknown }).vanahalvStage = { stage, open, picks, subject: currentPlan(spec, picks)?.subject ?? null };
    }
  }, [stage, open, picks, spec]);

  // A new view from the service clears the guard against firing twice, and closes the bar.
  useEffect(() => {
    state.current.pending = false;
    state.current.bar = false;
    setBar(false);
  }, [index, picks.length, open.length, nonce]);

  // A press of E waits for the next frame. Under the menu or the gallery none is taken, and one
  // taken just before it opened is dropped, so nothing fires when it closes. E held down counts once,
  // so its repeats don't open the bar again after Esc has closed it.
  useEffect(() => {
    if (paused) {
      state.current.e = false;
      return;
    }
    const down = (e: KeyboardEvent) => {
      if (e.code === "KeyE" && !e.repeat) state.current.e = true;
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [paused]);

  const current = currentPlan(spec, picks);
  const actAt = current ? subjectFigure(stage, current.subject) : null;
  const hiding = hidingFor(spec).id;

  useFrame(() => {
    const s = state.current;
    const pressed = s.e;
    s.e = false;
    // A frame drawn while paused, as when the window changes size under the menu, triggers nothing.
    if (paused || playerState.teleport) return;
    const p = playerState.position;
    const r = step(spec, stage, { chosen: picks, engaged: s.engaged, bar: s.bar }, open, { x: p.x, z: p.z }, pressed);
    s.engaged = r.engaged;
    if (r.bar !== s.bar) {
      s.bar = r.bar;
      setBar(r.bar);
    }
    if (r.e !== act) setAct(r.e);
    // While a pick or an exit is on its way, or a note says it didn't go through, nothing fires again.
    if (!r.event || s.pending) return;
    s.pending = true;
    if (r.event.type === "pick") onPick(r.event.option);
    else onExit(r.event.id);
  });

  const exits = new Set(openExits(spec, picks).filter((e) => open.includes(e.id)).map((e) => e.id));

  return (
    <group>
      {stage.figures.map((f) => (
        <Figure key={f.key} placed={f} act={act && f.key === actAt} />
      ))}
      {/* A hide scene's hiding place stands throughout, also when the player is the seeker. */}
      {stage.hiding && <HidingPlace id={hiding} x={stage.hiding.x} z={stage.hiding.z} />}
      {spec.exits.map((e) => {
        const spot = stage.exits.find((s) => s.id === e.id);
        return spot ? <ExitPath key={e.id} x={spot.x} z={spot.z} lift={spot.lift} label={e.label_en} open={exits.has(e.id)} /> : null;
      })}
    </group>
  );
}
