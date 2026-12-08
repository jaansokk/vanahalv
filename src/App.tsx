import { Stats } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Suspense, useCallback, useEffect, useState } from "react";
import { PRESETS, live, stepLive } from "./lib/atmosphere";
import { DEFAULT_PLATE, isPlate, nextPlate } from "./lib/backdrops";
import type { Mode, View } from "./lib/controls";
import type { LookTarget } from "./lib/look";
import { fixtureDriver, liveDriver, type Driver, type GameView } from "./lib/driver";
import { plateForScene, viewFor } from "./lib/sceneSpec";
import { Hud } from "./ui/Hud";
import { ScenePanel } from "./ui/ScenePanel";
import { AtmosphereDriver, Lights, Sky } from "./world/Atmosphere";
import { Backdrop } from "./world/Backdrop";
import { CameraRig } from "./world/CameraRig";
import { Effects } from "./world/Effects";
import { ElliPlayer } from "./world/ElliPlayer";
import { Fire } from "./world/Fire";
import { HeritageProps } from "./world/HeritageProps";
import { FIRE_POSITION, Foreground, Forest, Grass, Ground } from "./world/Forest";
import { LANTERN_POSITION, Lantern } from "./world/Lantern";
import { Mist } from "./world/Mist";
import { Props } from "./world/Props";
import { SceneStage } from "./world/SceneStage";

const params = new URLSearchParams(window.location.search);
const initialMode: Mode = params.get("mode") === "scene" ? "scene" : "dream";
const initialView: View = params.get("view") === "side" ? "side" : "iso";
const backdropParam = params.get("backdrop");
const initialPlate = isPlate(backdropParam) ? backdropParam : DEFAULT_PLATE;
const showStats = params.has("stats");
const debug = params.has("debug");
// Household props for Seto scenes (#38), pending review, off by default.
const showHeritage = params.has("heritage");
// ?fixtures plays the invented scenes instead of the service, for development only.
const useFixtures = params.has("fixtures");
// Start in the opening screen's atmosphere rather than blending in from the dream.
stepLive(live, PRESETS[initialMode], 1);

/** What Elli turns to look at: the placeholder lantern and the fire. */
const TARGETS: LookTarget[] = [
  { id: "lantern", position: { x: LANTERN_POSITION[0], y: 0.2, z: LANTERN_POSITION[2] } },
  { id: "fire", position: { x: FIRE_POSITION[0], y: 0.35, z: FIRE_POSITION[2] } },
];

export function App() {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [view, setView] = useState<View>(initialView);
  const [plate, setPlate] = useState(initialPlate);
  // Scenes come from the live service. When it doesn't answer, the dream says so and offers to
  // try again: it never falls back to the invented fixtures, which play only with ?fixtures.
  const [driver] = useState<Driver>(() => (useFixtures ? fixtureDriver() : liveDriver()));
  const [game, setGame] = useState<GameView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [unreachable, setUnreachable] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setUnreachable(false);
    driver.start().then(
      (view) => {
        if (current) setGame(view);
      },
      (e: unknown) => {
        if (!current) return;
        console.error("Could not start a session", e);
        setUnreachable(true);
      },
    );
    return () => {
      current = false;
    };
  }, [driver, attempt]);

  const apply = async (call: (d: Driver) => Promise<GameView>) => {
    const d = driver;
    try {
      const next = await call(d);
      setError(null);
      setGame(next);
      if (next.phase === "scene") {
        setPlate(plateForScene(next.spec));
        setView(viewFor(next.spec.episode.setting));
        setMode("scene");
      } else {
        setMode("dream");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setNonce((n) => n + 1);
    }
  };

  const scene = game?.phase === "scene" ? game : null;
  const onGoal = (card: string) => apply((d) => d.goal(card));
  const onPick = useCallback((option: string) => scene && apply((d) => d.pick(scene.index, option)), [scene]);
  const onExit = useCallback((exit: string) => scene && apply((d) => d.exit(scene.index, exit)), [scene]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "KeyV" && mode === "scene") setView((v) => (v === "iso" ? "side" : "iso"));
      if (e.code === "KeyB" && mode === "scene") setPlate((p) => nextPlate(p, e.shiftKey ? -1 : 1));
      if (e.code === "KeyM") setMode((m) => (m === "dream" ? "scene" : "dream"));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode]);

  return (
    <>
      <Canvas shadows="soft" flat dpr={[1, 2]} camera={{ fov: 36, near: 0.1, far: 400, position: [6, 2, 9] }}>
        <Suspense fallback={null}>
          <AtmosphereDriver mode={mode} view={view} />
          <Sky />
          <Backdrop mode={mode} plate={plate} />
          <Lights />
          <Physics gravity={[0, -9.81, 0]}>
            <Ground />
            <Forest />
            <Props />
            {showHeritage && <HeritageProps />}
            <Lantern />
            <ElliPlayer view={view} active={mode === "scene"} targets={TARGETS} debug={debug} />
          </Physics>
          {mode === "scene" && scene && (
            <SceneStage
              key={`${scene.spec.id}:${scene.index}`}
              spec={scene.spec}
              index={scene.index}
              view={view}
              picks={scene.picks}
              open={scene.openExits}
              nonce={nonce}
              onPick={onPick}
              onExit={onExit}
            />
          )}
          {mode === "scene" && view === "side" && <Foreground />}
          <Grass />
          <Fire />
          <Mist />
          <CameraRig mode={mode} view={view} />
          <Effects mode={mode} />
        </Suspense>
        {showStats && <Stats />}
      </Canvas>
      <Hud
        mode={mode}
        view={view}
        plate={plate}
        debug={debug}
        dream={game?.phase === "dream" ? game : null}
        source={driver.source}
        error={error}
        unreachable={unreachable}
        onRetry={() => setAttempt((n) => n + 1)}
        onMode={setMode}
        onView={setView}
        onPlate={setPlate}
        onGoal={onGoal}
      />
      {mode === "scene" && scene && <ScenePanel key={`${scene.spec.id}:${scene.index}`} spec={scene.spec} picks={scene.picks} />}
    </>
  );
}
