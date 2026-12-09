import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { castFigure, heightFor } from "../lib/casting";
import { CastFigure } from "./CastFigure";
import type { View } from "../lib/controls";
import { openExits, type SceneSpec } from "../lib/sceneSpec";
import { currentPlan, stageFor, step, type Placed, type Stage } from "../lib/stage";
import { shortVerb } from "../lib/verbs";
import { playerState } from "./input";

interface SceneStageProps {
  spec: SceneSpec;
  index: number;
  view: View;
  picks: string[];
  /** The exits the service says are open. */
  open: string[];
  /** Changes on every answer from the driver, including a refusal, to clear the guard. */
  nonce: number;
  onPick: (option: string) => void;
  onExit: (exit: string) => void;
  /** The menu or developer mode's gallery is open over the game: the scene takes no keys, triggers nothing and shows no picker. */
  paused: boolean;
}

const FIGURE_HEIGHT = 1.0;

/** The plain capsule a figure shows while its model loads. */
function Capsule() {
  return (
    <mesh position={[0, FIGURE_HEIGHT / 2 + 0.3, 0]} castShadow>
      <capsuleGeometry args={[0.3, FIGURE_HEIGHT, 6, 12]} />
      <meshStandardMaterial color="#2a2c33" roughness={0.9} />
    </mesh>
  );
}

/** A cast member, as the asset library's figure for it, or an item as a small box. */
function Figure({ placed, hint }: { placed: Placed; hint: string | null }) {
  const { x, z, label, member } = placed;
  const cast = member ? castFigure(member) : null;
  const height = cast && member ? heightFor(cast, member) : 0.4;
  return (
    <group position={[x, 0, z]}>
      {cast && member ? (
        <Suspense fallback={<Capsule />}>
          <CastFigure id={cast} kind={member.kind} height={height} />
        </Suspense>
      ) : (
        <mesh position={[0, 0.18, 0]} castShadow>
          <boxGeometry args={[0.32, 0.32, 0.32]} />
          <meshStandardMaterial color="#b98a52" emissive="#5a3510" emissiveIntensity={0.6} roughness={0.8} />
        </mesh>
      )}
      <Html position={[0, cast ? Math.max(height, 0.6) + 0.35 : 0.7, 0]} center className="stage-label" zIndexRange={[10, 0]}>
        <div>{label}</div>
        {hint && <div className="stage-hint">{hint}</div>}
      </Html>
    </group>
  );
}

function HidingPlace({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh scale={[1.1, 0.55, 0.8]} position={[0, 0.2, 0]} receiveShadow castShadow>
        <sphereGeometry args={[1, 16, 10]} />
        <meshStandardMaterial color="#1f2a1c" roughness={1} />
      </mesh>
      <Html position={[0, 1.1, 0]} center className="stage-label" zIndexRange={[10, 0]}>
        hiding place
      </Html>
    </group>
  );
}

/** An exit: a lit path on the ground that Elli walks onto. */
function ExitPath({ x, z, label }: { x: number; z: number; label: string }) {
  return (
    <group position={[x, 0.02, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.7, 1.2, 32]} />
        <meshBasicMaterial color="#ffb070" transparent opacity={0.55} />
      </mesh>
      <pointLight position={[0, 0.8, 0]} color="#ffb070" intensity={1.4} distance={4} decay={2} />
      <Html position={[0, 1.3, 0]} center className="stage-label stage-exit" zIndexRange={[10, 0]}>
        → {label}
      </Html>
    </group>
  );
}

/**
 * The scene in the clearing, built from the spec: the cast as capsules, the items, the hiding
 * place and the open exits. What Elli does among them picks options and takes exits.
 */
export function SceneStage({ spec, index, view, picks, open, nonce, onPick, onExit, paused }: SceneStageProps) {
  // Each answer from the service is a new spec object, so the stage and Elli's start follow the
  // scene's id and index, not the object: a pick mustn't send her back to the start.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stage: Stage = useMemo(() => stageFor(spec, view), [spec.id, index, view]);
  const [hint, setHint] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const state = useRef({ engaged: false, pending: false, e: false });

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

  // A new view from the service clears the guard against firing twice.
  useEffect(() => {
    state.current.pending = false;
    setPicker(false);
  }, [index, picks.length, open.length, nonce]);

  // A press of E waits for the next frame. Under the menu or the gallery none is taken, and one
  // taken just before it opened is dropped, so nothing fires when it closes.
  useEffect(() => {
    if (paused) {
      state.current.e = false;
      return;
    }
    const down = (e: KeyboardEvent) => {
      if (e.code === "KeyE") state.current.e = true;
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [paused]);

  const current = currentPlan(spec, picks);
  const subjectKey = current?.subject ?? null;
  const pickerOptions = current?.plan.kind === "pick" ? current.plan.options : [];

  useEffect(() => {
    if (!picker || paused) return;
    const down = (e: KeyboardEvent) => {
      const n = Number(e.key) - 1;
      const option = pickerOptions[n];
      if (option && !state.current.pending) {
        state.current.pending = true;
        onPick(option.id);
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [picker, paused, pickerOptions, onPick]);

  useFrame(() => {
    const s = state.current;
    const pressed = s.e;
    s.e = false;
    // A frame drawn while paused, as when the window changes size under the menu, triggers nothing.
    if (paused || s.pending || playerState.teleport) return;
    const p = playerState.position;
    const r = step(spec, stage, { chosen: picks, engaged: s.engaged }, open, { x: p.x, z: p.z }, pressed);
    s.engaged = r.engaged;
    if (r.hint !== hint) setHint(r.hint);
    if (!r.event) return;
    if (r.event.type === "picker") {
      setPicker(true);
      return;
    }
    s.pending = true;
    if (r.event.type === "pick") onPick(r.event.option);
    else onExit(r.event.id);
  });

  const exits = openExits(spec, picks).filter((e) => open.includes(e.id));
  const subjectSpot = subjectKey ? stage.spots[subjectKey] : null;

  return (
    <group>
      {stage.figures.map((f) => (
        <Figure key={f.key} placed={f} hint={f.key === subjectKey ? hint : null} />
      ))}
      {stage.hiding && current?.plan.kind === "verbs" && current.plan.byVerb.hide && <HidingPlace x={stage.hiding.x} z={stage.hiding.z} />}
      {exits.map((e) => {
        const spot = stage.exits.find((s) => s.id === e.id);
        return spot ? <ExitPath key={e.id} x={spot.x} z={spot.z} label={e.label_en} /> : null;
      })}
      {picker && !paused && subjectSpot && (
        <Html position={[subjectSpot.x, 2.6, subjectSpot.z]} center className="stage-picker" zIndexRange={[20, 0]}>
          {pickerOptions.map((o, i) => (
            <button
              key={o.id}
              onClick={() => {
                if (state.current.pending) return;
                state.current.pending = true;
                onPick(o.id);
              }}
            >
              <kbd>{i + 1}</kbd> {shortVerb(o)}
            </button>
          ))}
        </Html>
      )}
    </group>
  );
}
