// The level runtime: plays one level, launched directly with ?level=ID, and lists the levels with
// ?level alone. It needs no service and makes no request once a level has loaded. The regular game
// (./App.tsx) is untouched by it. See src/lib/level/README.md.

import { Stats } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { live, presetFor, stepLive } from "./lib/atmosphere";
import { isTyping } from "./lib/controls";
import type { Id, LevelModule, LevelState, TextKey } from "./lib/level/contract";
import type { LevelOptions } from "./lib/level/options";
import { levelSources, loadLevel, type LevelSource } from "./lib/level/registry";
import { checkpointPlace, failAttempt, hazardAt, interact, offerAt, offers, paceAt, reach, startLevel, type Offer, type Step } from "./lib/level/state";
import { controlHint, languageOf, textOf } from "./lib/level/text";
import { validateLevel, type LevelProblem, type LevelValidation } from "./lib/level/validate";
import type { LookTarget } from "./lib/look";
import { isTimeOfDay, isWeather, type Moment } from "./lib/timeOfDay";
import { wantsTouch } from "./lib/touch";
import { terrainOf } from "./lib/traversal/terrain";
import { LevelHud, LevelIndex, LevelProblems, type LevelLine } from "./ui/LevelHud";
import { TouchControls } from "./ui/TouchControls";
import { AtmosphereDriver, Lights, Sky } from "./world/Atmosphere";
import { CameraRig } from "./world/CameraRig";
import { Effects } from "./world/Effects";
import { ElliPlayer } from "./world/ElliPlayer";
import { playerState } from "./world/input";
import { LevelActors, LevelObjects, LevelShapes, LevelWatcher, feetPlace, levelModelUrls } from "./world/LevelWorld";
import { LoadModels } from "./world/LoadModels";
import { Mist } from "./world/Mist";
import { Rain } from "./world/Rain";
import { presses } from "./world/touch";
import { createTraversal, type PoseNote } from "./world/traverse";

const params = new URLSearchParams(window.location.search);
const debug = params.has("debug");
const showStats = params.has("stats");
/** Whether to show the touch controls: on a touch device, or with ?touch. */
const touch = wantsTouch({
  touchPoints: navigator.maxTouchPoints ?? 0,
  coarse: window.matchMedia?.("(pointer: coarse)").matches ?? false,
  param: params.get("touch"),
});

/** How long a line stays, and a failure's reason, in milliseconds. */
const LINE_MS = 4000;
const FAIL_MS = 2500;
/** How long after a restore checkpoints and hazards wait, while Elli is put back. */
const RESTORE_HOLD_MS = 600;

/** The event a level's ending dispatches on `window`, for whatever launched it. */
export const LEVEL_END_EVENT = "vanahalv:level-end";
export interface LevelEnd {
  level: Id;
  revision: number;
  ending: Id;
}

type Phase =
  | { phase: "loading" }
  | { phase: "index"; sources: LevelSource[] }
  | { phase: "problems"; id: string; message: string | null; problems: LevelProblem[] }
  | { phase: "play"; module: LevelModule; start: LevelState; validation: LevelValidation };

export default function LevelApp({ options }: { options: LevelOptions }) {
  const [phase, setPhase] = useState<Phase>({ phase: "loading" });
  useEffect(() => {
    let current = true;
    const id = options.level;
    if (!id) {
      setPhase({ phase: "index", sources: levelSources() });
      return;
    }
    void loadLevel(id).then((loaded) => {
      if (!current) return;
      if (!loaded.ok) return setPhase({ phase: "problems", id, message: loaded.message, problems: [] });
      const validation = validateLevel(loaded.module, { file: id });
      if (!validation.ok) {
        console.error(`The level ${id} can't be played`, validation);
        return setPhase({ phase: "problems", id, message: null, problems: validation.problems });
      }
      const module = loaded.module as LevelModule;
      const started = startLevel(module, options.vary);
      if (!started.ok) return setPhase({ phase: "problems", id, message: started.message, problems: [] });
      setPhase({ phase: "play", module, start: started.state, validation });
    });
    return () => {
      current = false;
    };
  }, [options]);

  if (phase.phase === "index") return <LevelIndex sources={phase.sources} />;
  if (phase.phase === "problems") return <LevelProblems id={phase.id} message={phase.message} problems={phase.problems} />;
  if (phase.phase === "loading") return null;
  return <LevelPlay module={phase.module} start={phase.start} lang={languageOf(phase.module, options.lang)} choices={options.vary} validation={phase.validation} />;
}

interface LevelPlayProps {
  module: LevelModule;
  start: LevelState;
  lang: string;
  choices: Record<string, string>;
  validation: LevelValidation;
}

function LevelPlay({ module, start, lang, choices, validation }: LevelPlayProps) {
  const [state, setState] = useState(start);
  const stateRef = useRef(start);
  const offersRef = useRef<Offer[]>(offers(module, start));
  const [location, setLocation] = useState(() => checkpointPlace(module, start.checkpoint).location);
  const locationRef = useRef(location);
  const [offer, setOffer] = useState<Offer | null>(null);
  const offerRef = useRef<Offer | null>(null);
  const [line, setLine] = useState<LevelLine | null>(null);
  const lineKey = useRef(0);
  const holdUntil = useRef(0);
  const ended = state.world.ending !== null;
  // The controls the player last used, so the hints name them.
  const [input, setInput] = useState<"keys" | "touch">(touch ? "touch" : "keys");
  const [pose, setPose] = useState<PoseNote>({ pose: "stand", canDive: false });
  const underwater = useRef<HTMLDivElement>(null);
  const t = useCallback((key: string, name: string | null = null) => textOf(module, lang, key, name), [module, lang]);

  // The light the playthrough's time and weather call for, from the start rather than eased in.
  const moment: Moment = {
    time: isTimeOfDay(state.variation.time) ? state.variation.time : "daytime",
    weather: isWeather(state.variation.weather) ? state.variation.weather : "fog",
  };
  const preset = useMemo(() => presetFor(moment), [moment.time, moment.weather]);
  useState(() => stepLive(live, preset, 1));
  const view = module.locations.find((l) => l.id === location)!.view;
  const urls = useMemo(() => levelModelUrls(module), [module]);

  // Traversal: the level's terrain, the pace it sets where Elli stands, and whether the top of a
  // ledge is safe to pull up onto, all read from the playthrough as it is.
  const traversal = useMemo(
    () =>
      createTraversal(
        terrainOf(module),
        (feet) => paceAt(module, stateRef.current, feet),
        (feet) => hazardAt(module, stateRef.current, feet) === null,
        setPose,
        (depth) => {
          if (underwater.current) underwater.current.style.opacity = String(depth > 0 ? Math.min(1, 0.45 + depth / 3) : 0);
        },
      ),
    [module],
  );

  const toLocation = useCallback((id: Id) => {
    locationRef.current = id;
    setLocation(id);
  }, []);

  /** Puts Elli on checkpoint `id`, in its location. */
  const putAt = useCallback(
    (id: Id) => {
      const place = checkpointPlace(module, id);
      playerState.teleport = { x: place.x, z: place.z, y: place.y };
      holdUntil.current = performance.now() + RESTORE_HOLD_MS;
      toLocation(place.location);
    },
    [module, toLocation],
  );

  const say = useCallback((text: string, failed: boolean) => {
    lineKey.current += 1;
    const key = lineKey.current;
    setLine({ text, failed, key });
    window.setTimeout(() => setLine((l) => (l?.key === key ? null : l)), failed ? FAIL_MS : LINE_MS);
  }, []);

  /** Takes a step's state and shows what it caused. */
  const apply = useCallback(
    (step: Step) => {
      stateRef.current = step.state;
      offersRef.current = offers(module, step.state);
      setState(step.state);
      for (const e of step.events) {
        if (e.kind === "said") say(t(e.text), false);
        else if (e.kind === "failed") say(t(e.text), true);
        else if (e.kind === "restored") putAt(e.checkpoint);
        else if (e.kind === "ended") {
          const detail: LevelEnd = { level: module.id, revision: module.revision, ending: e.ending };
          window.dispatchEvent(new CustomEvent(LEVEL_END_EVENT, { detail }));
        } else if (e.kind === "error") console.error(`The level ${module.id}: ${e.message}`);
      }
    },
    [module, putAt, say, t],
  );

  // The start, and Elli on it, unless ?start has placed her for a check.
  useEffect(() => {
    if (!params.has("start")) putAt(start.checkpoint);
  }, [putAt, start.checkpoint]);

  // Interact, once a press: a key held down acts once. It acts on what is in reach as the key or
  // the touch button goes down, which the prompt shows a frame later, and on nothing while Elli is
  // being put back.
  const act = useCallback(() => {
    if (performance.now() < holdUntil.current) return;
    const at = feetPlace(module, locationRef.current);
    const o = offerAt(module, stateRef.current, at);
    if (!o) return;
    apply(interact(module, stateRef.current, o.id, at));
  }, [apply, module]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      setInput("keys");
      if (e.code === "KeyE" && !e.repeat) act();
      if (e.code === "Space" && !e.repeat) presses.jump = true;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [act]);

  const onOffer = useCallback((o: Offer | null) => {
    offerRef.current = o;
    setOffer(o);
  }, []);
  const onReach = useCallback((id: Id) => apply(reach(module, stateRef.current, id)), [apply, module]);
  const onFail = useCallback((by: string, text: TextKey) => apply(failAttempt(stateRef.current, by, text)), [apply]);

  const again = () => {
    const fresh = startLevel(module, choices);
    if (!fresh.ok) return console.error(fresh.message);
    setLine(null);
    apply({ state: fresh.state, events: [] });
    putAt(fresh.state.checkpoint);
  };

  // With ?debug, checks in the browser can read the playthrough.
  useEffect(() => {
    if (!debug) return;
    (window as unknown as { vanahalvLevel: unknown }).vanahalvLevel = {
      validation,
      get state() {
        return stateRef.current;
      },
      get location() {
        return locationRef.current;
      },
      get offer() {
        return offerRef.current;
      },
      get traversal() {
        return traversal.state;
      },
    };
  }, [validation, traversal]);

  useEffect(() => {
    document.title = `${t(module.title)} · Vanahalv`;
  }, [module, t]);

  // What Elli turns to look at: the targets on offer.
  const targets = useMemo<LookTarget[]>(
    () => offers(module, state).flatMap((o) => (o.place ? [{ id: o.id, position: { x: o.place.x, y: (o.place.y ?? 0) + 0.8, z: o.place.z } }] : [])),
    [module, state],
  );
  const where = module.locations.find((l) => l.id === location)!;

  return (
    <>
      <Canvas shadows="soft" flat dpr={[1, 2]} camera={{ fov: 36, near: 0.1, far: 400, position: [6, 2, 9] }}>
        <Suspense fallback={null}>
          <LoadModels urls={urls} />
          <AtmosphereDriver mode="scene" view={view} target={preset} settling={false} />
          <Sky mode="scene" />
          <Lights />
          <Physics gravity={[0, -9.81, 0]}>
            <LevelShapes module={module} location={location} />
            <LevelObjects module={module} state={state} />
            <LevelActors module={module} />
            <ElliPlayer view={view} active paused={ended} targets={targets} debug={debug} traversal={traversal} />
          </Physics>
          <LevelWatcher
            module={module}
            state={stateRef}
            offers={offersRef}
            location={locationRef}
            holdUntil={holdUntil}
            active={!ended}
            onLocation={toLocation}
            onReach={onReach}
            onFail={onFail}
            onOffer={onOffer}
          />
          <Mist />
          <Rain />
          <CameraRig mode="scene" view={view} settling={false} />
          <Effects />
        </Suspense>
        {showStats && <Stats />}
      </Canvas>
      <div ref={underwater} className="level-underwater" />
      {touch && !ended && (
        <TouchControls
          prompt={offer ? t(offer.prompt, offer.name) : null}
          interactLabel={t("@interact")}
          jumpLabel={t("@jump")}
          onInteract={act}
          onUse={() => setInput("touch")}
        />
      )}
      <LevelHud
        title={t(module.title)}
        place={t(where.name)}
        prompt={offer ? t(offer.prompt, offer.name) : null}
        input={input}
        hint={(() => {
          const key = controlHint(pose.pose, pose.canDive, input);
          return key && !ended ? t(key) : null;
        })()}
        line={line}
        ending={state.world.ending ? t(module.endings.find((e) => e.id === state.world.ending)!.text) : null}
        doneLabel={t("@done")}
        againLabel={t("@again")}
        onAgain={again}
      />
    </>
  );
}
