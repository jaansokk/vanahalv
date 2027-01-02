import { Stats } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DREAM, live, presetFor, stepLive } from "./lib/atmosphere";
import { backdropUrl } from "./lib/assets";
import { DEFAULT_PLATE, isPlate, nextPlate, plateImage } from "./lib/backdrops";
import { aheadOf, momentOf, startMoment } from "./lib/blocks";
import { isTyping, type Mode, type View } from "./lib/controls";
import { keepLanguage, localStore, startLanguage } from "./lib/language/preference";
import type { ModeId } from "./lib/language/modes";
import { playerTimeOfDay } from "./lib/daylight";
import { devKey, readDevOptions } from "./lib/dev";
import { dialogueFor } from "./lib/dialogue";
import type { LookTarget } from "./lib/look";
import { Superseded, Trouble, fixtureDriver, liveDriver, type ArrivalRating, type Driver, type GameView } from "./lib/driver";
import { escapeAction, isMenuKey, leaveFor, opensOn, type Away, type MenuView } from "./lib/menu";
import { departureForGoal, departureFrom, landingOf, type Departure, type Landing } from "./lib/meter";
import { holdStep, moveLine, movesBetweenScenes, settleFor, untilDark, type Hold, type MoveCall } from "./lib/move";
import { PLATE_WAIT_MS, backdropImages, whenShown } from "./lib/readiness";
import { viewFor } from "./lib/sceneSpec";
import { stageFor } from "./lib/stage";
import { backdropOf, barrenOf, clearingsOf, lightOf, readStagePin, stageById, stagePickOf, type SceneStagePick } from "./lib/stages";
import { nextTime, readPin, type Moment, type TimeOfDay } from "./lib/timeOfDay";
import { UNREACHABLE, startText, type Call } from "./lib/trouble";
import { DialogueBar } from "./ui/DialogueBar";
import { GalleryShell } from "./ui/GalleryShell";
import { Hud } from "./ui/Hud";
import { Menu } from "./ui/Menu";
import { MoveVeil, type VeilSky } from "./ui/MoveVeil";
import { overlays } from "./ui/overlay";
import { ScenePanel } from "./ui/ScenePanel";
import type { TroubleState } from "./ui/TroubleNote";
import { gpu } from "./world/gpu/renderer";
import { AtmosphereDriver, Lights, Sky } from "./world/Atmosphere";
import { Backdrop } from "./world/Backdrop";
import { CameraRig } from "./world/CameraRig";
import { Effects } from "./world/Effects";
import { ElliPlayer } from "./world/ElliPlayer";
import { Fire } from "./world/Fire";
import { BENCH } from "./world/bench/mode";
import { FIRE_POSITION, Foreground, Forest, Grass, Ground } from "./world/Forest";
import { LANTERN_POSITION, Lantern } from "./world/Lantern";
import { LoadModels } from "./world/LoadModels";
import { Mist } from "./world/Mist";
import { Opening } from "./world/Opening";
import { Camp } from "./world/Props";
import { Rain } from "./world/Rain";
import { SceneStage, type BarHandle } from "./world/SceneStage";
import { StageScenery } from "./world/StageScenery";
import { WatchGraphics } from "./world/WatchGraphics";
import { WorldClock } from "./world/WorldClock";

const params = new URLSearchParams(window.location.search);
const initialMode: Mode = params.get("mode") === "scene" ? "scene" : "dream";
const initialView: View = params.get("view") === "side" ? "side" : "iso";
const backdropParam = params.get("backdrop");
const showStats = params.has("stats");
const debug = params.has("debug");
// The farmyard stands the heritage buildings and household props. ?heritage adds the textile rail
// with the patterns of Seto dress, pending review, off by default.
const showHeritage = params.has("heritage");
// ?stage=farmyard or ?stage=farmyard/sauna pins a scene's stage and variant, for screenshots.
const stagePin = readStagePin(window.location.search);
// A scene with no walk, as ?mode=scene opens, stands in the forest clearing unless a stage is pinned.
const NO_WALK: SceneStagePick = {
  stage: stageById(stagePin?.stage ?? "forest-clearing"),
  variant: stageById(stagePin?.stage ?? "forest-clearing").variants.find((v) => v.id === stagePin?.variant) ?? stageById(stagePin?.stage ?? "forest-clearing").variants[0]!,
  layout: { mirror: false, dx: 0, dz: 0 },
};
// ?backdrop picks the first scene's plate by hand; otherwise a pinned stage's first plate, or the clearing's.
const initialPlate = isPlate(backdropParam) ? backdropParam : stagePin ? NO_WALK.stage.backdrops[0]! : DEFAULT_PLATE;
// ?fixtures plays the invented scenes instead of the service, for development only.
const useFixtures = params.has("fixtures");
// ?dev shows the developer controls and their keys, and ?dev&gallery opens the asset gallery.
const devOptions = readDevOptions(window.location.search);
const dev = devOptions.dev;
// The time of day and its weather, which light a scene. A walk starts at the player's own time of
// day, from the browser's clock and time zone, and moves on in blocks of scenes (./lib/blocks).
// ?time and ?weather pin them for the whole walk instead, for development and screenshots.
const pin = readPin(window.location.search);
const startOfWalk = (): TimeOfDay => pin?.time ?? playerTimeOfDay();
const firstStart = startOfWalk();
const initialMoment = startMoment(firstStart, pin);
// Start in the opening screen's atmosphere rather than blending in from the dream.
stepLive(live, initialMode === "dream" ? DREAM : presetFor(initialMoment), 1);

/**
 * A move between scenes under way, begun at `since`, by `performance.now()`, and in a quest where
 * it set out from, for the goal meter's constellation.
 */
interface Move {
  call: MoveCall;
  since: number;
  departure: Departure | null;
}

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const nextFrame = () => new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
// Waits `ms` of the page being shown: a player who switches to another tab while the veil holds a
// reading finds it still there on their return.
const waitShown = (ms: number) =>
  new Promise<void>((resolve) => {
    const shown = () => document.visibilityState === "visible";
    let hold: Hold = { left: ms, at: performance.now(), shown: shown() };
    const step = () => {
      hold = holdStep(hold, performance.now(), shown());
    };
    const tick = () => {
      step();
      if (hold.left > 0) {
        window.setTimeout(tick, Math.min(100, hold.left));
        return;
      }
      document.removeEventListener("visibilitychange", step);
      resolve();
    };
    document.addEventListener("visibilitychange", step);
    window.setTimeout(tick, Math.min(100, ms));
  });
// Whether the browser lets the page go fullscreen, as it doesn't on an iPhone, and whether it is.
const canFullscreen = document.fullscreenEnabled === true;
// The language of the menu and the hints: ?lang, or the player's earlier choice, or English. The
// scene text the service composes stays in English.
const store = localStore();
const firstLanguage = startLanguage(params.get("lang"), store, import.meta.env.DEV);
const isFullscreen = () => document.fullscreenElement != null;

/** What Elli turns to look at: the placeholder lantern and the fire. */
const TARGETS: LookTarget[] = [
  { id: "lantern", position: { x: LANTERN_POSITION[0], y: 0.2, z: LANTERN_POSITION[2] } },
  { id: "fire", position: { x: FIRE_POSITION[0], y: 0.35, z: FIRE_POSITION[2] } },
];

export function App() {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [view, setView] = useState<View>(initialView);
  const [plate, setPlate] = useState(initialPlate);
  // The time of day the walk starts in, taken from the clock again for each new quest. With the
  // session's seed and a scene's index, it gives the scene's time of day and weather.
  const [walkStart, setWalkStart] = useState<TimeOfDay>(firstStart);
  // A time of day or weather picked by hand with ?dev, which holds until the next scene.
  const [handMoment, setHandMoment] = useState<Moment | null>(null);
  // Scenes come from the live service. When it doesn't answer, the dream says so and offers to
  // try again: it never falls back to the invented fixtures, which play only with ?fixtures.
  const [driver] = useState<Driver>(() => (useFixtures ? fixtureDriver() : liveDriver()));
  const [game, setGame] = useState<GameView | null>(null);
  // What went wrong with the last call, in plain words, with a way on. Never the request or its status.
  const [trouble, setTrouble] = useState<TroubleState | null>(null);
  const [nonce, setNonce] = useState(0);
  // Why the quest couldn't start, in plain words, or null when it did or is still on its way.
  const [noStart, setNoStart] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // The arrival answer on its way, and whether one was given, kept with the quest rather than the
  // ending screen, which switching screens unmounts.
  const [arrival, setArrival] = useState({ sending: false, answered: false });
  // The move between scenes under way, if any. The screen fades to the night, Elli stands still
  // and nothing can be triggered, until the next scene is in place or the call comes back without
  // one. While the next scene settles under the veil, the world cuts to it rather than easing.
  const [move, setMove] = useState<Move | null>(null);
  const [settling, setSettling] = useState(false);
  // Where the move landed, once its answer is in place: the tale it reached and the meter's new
  // reading, which the constellation lights and shows before the veil lifts.
  const [landing, setLanding] = useState<Landing | null>(null);
  // The same move, for handlers that run between renders, such as a key held down.
  const moving = useRef<Move | null>(null);
  // The page under the veil. During a move it is inert, so the keyboard can't reach its buttons either.
  const covered = useRef<HTMLDivElement>(null);
  // Developer mode's asset gallery, open over the game, and the asset it shows. While it is open,
  // the game stands still: its world isn't drawn, Elli takes no keys and its page is inert.
  const [gallery, setGallery] = useState(devOptions.gallery);
  const [galleryAsset, setGalleryAsset] = useState(devOptions.asset);
  const closeGallery = useCallback(() => setGallery(false), []);
  // The menu, open over the game, and what it shows. Like the gallery, it pauses the game: the
  // world stands still, Elli and the scene take no keys, and the page under it is inert.
  const [menu, setMenu] = useState<MenuView | null>(null);
  const [fullscreen, setFullscreen] = useState(() => canFullscreen && isFullscreen());
  const [language, setLanguage] = useState<ModeId>(firstLanguage);
  const chooseLanguage = (m: ModeId) => {
    setLanguage(m);
    keepLanguage(store, m);
  };
  const paused = gallery || menu !== null;
  // Whether the world is there to be seen, how often it has been put together anew for another scene,
  // and what waits for that under the veil.
  const [open, setOpen] = useState(false);
  const [built, setBuilt] = useState(0);
  const opened = useRef(() => {});
  const onOpen = useCallback(() => {
    setOpen(true);
    opened.current();
  }, []);
  // The dialogue bar, which E at the figure opens, with the scene's way back in, or null while it is
  // closed. It hides under the menu and the gallery, keeping its place among the overlays that Esc
  // closes, and shows again when the game goes on.
  const [bar, setBar] = useState<BarHandle | null>(null);
  // Set before the browser paints, and before a closing menu gives the focus back to the page.
  useLayoutEffect(() => {
    if (covered.current) covered.current.inert = move !== null || paused;
  }, [move, paused]);

  useEffect(() => {
    let current = true;
    setNoStart(null);
    // The first quest starts at the time of day the page opened in, whose plates the dream loads.
    const start = attempt === 0 ? firstStart : startOfWalk();
    setWalkStart(start);
    setHandMoment(null);
    driver.start(start).then(
      (view) => {
        if (current) setGame(view);
      },
      (e: unknown) => {
        if (!current) return;
        console.error("Could not start a session", e);
        setNoStart(e instanceof Trouble ? startText(e.kind, e.wait) : UNREACHABLE);
      },
    );
    return () => {
      current = false;
    };
  }, [driver, attempt]);

  const endMove = (m: Move) => {
    if (moving.current !== m) return;
    moving.current = null;
    setMove(null);
    setSettling(false);
    setLanding(null);
  };

  /**
   * Applies the driver's answer to `call`, and resolves to it, or to null if there was none. Without
   * one, the player gets a plain message, and `again` sends the call again. The scene's guard against
   * firing twice stays up until then, so Elli standing on an exit doesn't send it over and over.
   * A goal or an exit moves between scenes: its answer is played once the screen is dark, and the
   * veil lifts once the world has settled, or, when the answer brings a new reading of the goal
   * meter, once the constellation has shown it long enough to read. `departure` is where the move
   * sets out from, in a quest. A call that gets no answer ends the move at once.
   */
  const apply = async (call: Call, run: (d: Driver) => Promise<GameView>, again: () => void, departure: Departure | null = null): Promise<GameView | null> => {
    const d = driver;
    let m: Move | null = null;
    if (movesBetweenScenes(call)) {
      m = { call, since: performance.now(), departure };
      moving.current = m;
      setMove(m);
      setLanding(null);
    }
    try {
      const next = await run(d);
      if (m) {
        await wait(untilDark(m.since, performance.now()));
        setSettling(true);
      }
      const landed = m?.departure ? landingOf(m.departure, next) : null;
      // The plate the next scene shows, in the side view, which frames it, at its time of day.
      const shows =
        next.phase === "scene"
          ? {
              plate: backdropOf(stagePickOf(next.spec, stagePin).stage, next.seed, next.index),
              time: momentOf(next.seed, walkStart, next.index, pin).time,
              side: viewFor(next.spec.episode.setting) === "side",
            }
          : null;
      const stands = m && new Promise<void>((resolve) => (opened.current = resolve));
      if (m) setBuilt((n) => n + 1);
      setTrouble(null);
      setGame(next);
      setLanding(landed);
      if (next.phase === "scene" && shows) {
        setPlate(shows.plate);
        // The next scene takes its time of day from its block, cut to under the veil.
        if (m) setHandMoment(null);
        setView(viewFor(next.spec.episode.setting));
        setMode("scene");
      } else {
        // The dream, or the end of the quest, which shows on the dream's sky.
        setMode("dream");
      }
      setNonce((n) => n + 1);
      if (m) {
        // Long enough for Elli to stand at the new start and the camera to cut to her, on a slow
        // machine too, and for a new reading to be read, counted only while the page is shown.
        await waitShown(settleFor(landed?.meter != null));
        // The veil waits for the side view's plate, which can still be loading on a slow connection,
        // as when the time of day has just moved on, but not for ever.
        if (shows?.side) {
          const image = plateImage(shows.plate, shows.time);
          const shown = await whenShown(backdropImages, image.url, image.painted ? backdropUrl(shows.plate) : null, PLATE_WAIT_MS);
          if (!shown) console.warn(`The backdrop ${image.url} wasn't ready when the veil lifted`);
        }
        // And for the scene's models and shaders, as the picture would stand still for them in play.
        await Promise.race([stands, wait(PLATE_WAIT_MS)]);
        await nextFrame();
        await nextFrame();
        endMove(m);
      }
      return next;
    } catch (e) {
      if (m) endMove(m);
      // An answer from the quest the player has left changes nothing.
      if (e instanceof Superseded) return null;
      console.error(`The ${call} call got no answer to play`, e);
      const retry = () => {
        setTrouble((t) => t && { ...t, retrying: true });
        again();
      };
      const { kind, wait } = e instanceof Trouble ? e : { kind: "failed" as const, wait: null };
      setTrouble({ kind, call, wait, retry, retrying: false });
      return null;
    }
  };

  const scene = game?.phase === "scene" ? game : null;
  const over = game?.phase === "over" ? game : null;
  // Where the scene stands: its stage, the variant its place name picks and its episode's layout,
  // which depend on the episode alone. Each answer is a new spec object, so it follows the episode.
  const spec = scene?.spec ?? null;
  const pick = useMemo(
    () => (spec ? stagePickOf(spec, stagePin) : NO_WALK),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spec?.id, spec?.episode.setting, spec?.episode.place_en, spec?.episode.record_id, spec?.episode.episode],
  );
  const { stage, variant } = pick;
  // The scene's time of day and weather, which follow from its index alone, so they change only when
  // a move brings the next scene, under the veil. In the dream and the ending, the walk's start, whose
  // plates the dream loads for the first scene. A hand-picked moment holds until the next scene.
  const seed = scene?.seed ?? null;
  const index = scene?.index ?? null;
  const walkMoment = useMemo(
    () => (seed !== null && index !== null ? momentOf(seed, walkStart, index, pin) : startMoment(walkStart, pin)),
    [seed, index, walkStart],
  );
  const moment = handMoment ?? walkMoment;
  // The next block's time of day, whose plates load during this block.
  const ahead = useMemo(() => (seed !== null && index !== null ? aheadOf(seed, walkStart, index, pin) : null), [seed, index, walkStart]);
  // The dream stands in the camp; a scene on its stage, which the forest makes room for.
  const inScene = mode === "scene";
  const clearings = useMemo(() => clearingsOf(stage, variant), [stage, variant]);
  const barren = useMemo(() => barrenOf(stage, variant), [stage, variant]);
  const water = useMemo(() => [...(variant.water ?? stage.water)], [stage, variant]);
  // A scene's light, which its stage adjusts, such as more mist on a lakeshore.
  const sceneLight = useMemo(() => presetFor(moment, lightOf(stage)), [moment, stage]);
  // What Elli turns to look at: in a scene, its figures; in the dream, the lantern and the fire.
  const sceneTargets = useMemo<LookTarget[]>(() => {
    if (!scene) return [];
    return stageFor(scene.spec, view, pick.layout).figures.map((f) => ({ id: f.key, position: { x: f.x, y: 1, z: f.z } }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec?.id, scene?.index, view, pick]);
  const sky = useMemo<VeilSky | null>(() => (move?.departure ? { departure: move.departure, landing } : null), [move, landing]);
  const dialogue = useMemo(() => (scene ? dialogueFor(scene.spec, scene.picks) : null), [scene]);
  const barOpen = mode === "scene" && bar !== null && dialogue !== null && bar.interaction === dialogue.interaction && move === null;
  const onGoal = (card: string) => {
    // A card pressed again from the keyboard, under the veil, while the first tale is on its way.
    if (moving.current) return;
    const label = game?.phase === "dream" ? game.cards.find((c) => c.card === card)?.label : undefined;
    void apply("goal", (d) => d.goal(card), () => onGoal(card), label ? departureForGoal(label) : null);
  };
  const onPick = useCallback(
    function pick(option: string) {
      if (scene) void apply("pick", (d) => d.pick(scene.index, option), () => pick(option));
    },
    [scene],
  );
  const onExit = useCallback(
    function exit(id: string) {
      if (scene) void apply("exit", (d) => d.exit(scene.index, id), () => exit(id), departureFrom(scene));
    },
    [scene],
  );
  const onArrive = async (answer: string | null, rating: ArrivalRating | null) => {
    if (over?.index == null) return;
    const index = over.index;
    setArrival({ sending: true, answered: false });
    const next = await apply("arrive", (d) => d.arrive(index, answer, rating), () => void onArrive(answer, rating));
    // Thanks only for an answer the service took, not one it refused since an earlier one closed the question.
    const taken = next?.phase === "over" && !next.recovered;
    setArrival({ sending: false, answered: taken && (answer !== null || rating !== null) });
  };
  // A fresh quest starts the way the first did, so an unreachable service gets the same offer to
  // retry. It can start while an arrival answer is still on its way: the driver drops that answer.
  const onDreamAgain = () => {
    setTrouble(null);
    setGame(null);
    setArrival({ sending: false, answered: false });
    setMode("dream");
    setAttempt((n) => n + 1);
  };

  // The developer keys, which do nothing without ?dev.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || moving.current || paused) return;
      const key = devKey(dev, e.code, mode);
      if (key === "view") setView((v) => (v === "iso" ? "side" : "iso"));
      if (key === "backdrop") setPlate((p) => nextPlate(p, e.shiftKey ? -1 : 1));
      if (key === "time") setHandMoment({ ...moment, time: nextTime(moment.time, e.shiftKey ? -1 : 1) });
      if (key === "screen") setMode((m) => (m === "dream" ? "scene" : "dream"));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, paused, moment]);

  // Esc and P, in layers: they close an overlay such as the excerpt, then open the menu, and in the
  // menu go back a step or resume. Over the gallery, which closes on Esc itself, and during a move,
  // they do nothing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isMenuKey(e, isTyping(e.target), isFullscreen())) return;
      const action = escapeAction({ gallery, moving: moving.current !== null, menu, overlay: overlays.open });
      if (action === "none") return;
      e.preventDefault();
      if (action === "close-overlay") overlays.closeNewest();
      else if (action === "resume") setMenu(null);
      else setMenu("list");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [gallery, menu]);

  // Leaving fullscreen opens the menu, as Esc would, since Esc is what leaves it. Switching to another
  // window or tab opens it in a scene, to pause the play.
  useEffect(() => {
    const away = (why: Away) => {
      if (opensOn(why, { gallery, moving: moving.current !== null, menu, overlay: overlays.open }, mode)) setMenu("list");
    };
    const onBlur = () => away("blur");
    const onVisibility = () => {
      if (document.visibilityState === "hidden") away("blur");
    };
    const onFullscreen = () => {
      const on = isFullscreen();
      setFullscreen(on);
      if (!on) away("fullscreen");
    };
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [gallery, menu, mode]);

  const toggleFullscreen = () => {
    const change = isFullscreen() ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch((e: unknown) => console.error("Could not change fullscreen", e));
  };
  // The menu's way back to the dream. From a walk, once the player has said so, the service ends it
  // and a new quest starts at once, without waiting: a walk the service couldn't end stays in its
  // log as it was. From a clearing with no walk, the dream is still where it was.
  const leave = leaveFor(mode, game?.phase ?? null);
  const onLeave = () => {
    setMenu(null);
    if (leave !== "walk") {
      setMode("dream");
      return;
    }
    driver.leave().catch((e: unknown) => console.error("Could not end the walk at the service", e));
    onDreamAgain();
  };

  return (
    <>
      <Canvas gl={gpu} shadows="percentage" flat dpr={BENCH?.ratio.now ?? [1, 2]} frameloop="never" camera={{ fov: 36, near: 0.1, far: 400, position: [6, 2, 9] }} className="level-world" data-open={open}>
        <WatchGraphics />
        <LoadModels urls={[]}>
          <AtmosphereDriver mode={mode} view={view} target={mode === "dream" ? DREAM : sceneLight} settling={settling} />
          <Sky mode={mode} />
          <Backdrop mode={mode} plate={plate} time={moment.time} ahead={ahead} settling={settling} />
          <Lights />
          <Physics gravity={[0, -9.81, 0]}>
            {inScene ? <Ground hearth={false} wear={stage.ground} water={water} /> : <Ground />}
            {inScene ? <Forest clear={clearings} trees={stage.forest.trees} bushes={stage.forest.bushes} dark={stage.forest.dark} /> : <Forest />}
            {inScene ? <StageScenery stage={stage} variant={variant} heritage={showHeritage} /> : <Camp />}
            {!inScene && <Lantern />}
            <ElliPlayer view={view} active={mode === "scene"} paused={move !== null || paused} targets={inScene ? sceneTargets : TARGETS} debug={debug} />
            {BENCH && <BENCH.Steps />}
          </Physics>
          {mode === "scene" && scene && (
            <SceneStage
              key={`${scene.spec.id}:${scene.index}`}
              spec={scene.spec}
              index={scene.index}
              view={view}
              layout={pick.layout}
              picks={scene.picks}
              open={scene.openExits}
              nonce={nonce}
              onPick={onPick}
              onExit={onExit}
              onBar={setBar}
              paused={paused}
            />
          )}
          {mode === "scene" && view === "side" && <Foreground />}
          {inScene ? <Grass clear={barren} hearth={false} /> : <Grass />}
          {!inScene && <Fire />}
          <Mist />
          <Rain />
          <CameraRig mode={mode} view={view} settling={settling} />
          <Effects plays={!paused} />
          <WorldClock redraw={menu !== null} />
          {/* The menu leads back to the camp with no veil, so its shaders stay made from the first time on. */}
          <Opening of={built} keeps={mode === "dream"} onOpen={onOpen} />
        </LoadModels>
        {showStats && <Stats />}
        {BENCH && <BENCH.Probe />}
      </Canvas>
      {BENCH && <BENCH.Panel />}
      <div ref={covered}>
        <Hud
          mode={mode}
          view={view}
          plate={plate}
          debug={debug}
          dev={dev}
          moment={moment}
          dream={game?.phase === "dream" ? game : null}
          source={driver.source}
          // A note from a call tried again gives way to the move; a new one shows if it fails again.
          trouble={move ? null : trouble}
          noStart={noStart}
          onRetry={() => setAttempt((n) => n + 1)}
          onMode={setMode}
          onView={setView}
          onPlate={setPlate}
          onMoment={setHandMoment}
          onGallery={() => setGallery(true)}
          onGoal={onGoal}
          ending={over}
          arrival={arrival}
          onArrive={onArrive}
          onDreamAgain={onDreamAgain}
          onMenu={() => setMenu("list")}
          // The hints give way to the dialogue bar, which takes the foot of the screen.
          hints={mode === "scene" && move === null && !paused && !barOpen}
          quest={scene?.goal ? { goal: scene.goal, meter: scene.meter } : null}
          language={language}
        />
        {mode === "scene" && scene && <ScenePanel key={`${scene.spec.id}:${scene.index}`} spec={scene.spec} picks={scene.picks} />}
        {barOpen && <DialogueBar dialogue={dialogue} paused={paused} onChoose={bar.choose} onClose={bar.close} />}
      </div>
      {gallery && <GalleryShell asset={galleryAsset} onSelect={setGalleryAsset} onClose={closeGallery} />}
      {menu && (
        <Menu
          view={menu}
          dev={dev}
          leave={leave}
          fullscreen={canFullscreen ? fullscreen : null}
          language={language}
          onLanguage={chooseLanguage}
          onView={setMenu}
          onResume={() => setMenu(null)}
          onFullscreen={toggleFullscreen}
          onLeave={onLeave}
          restoreFocus={mode !== "scene"}
        />
      )}
      <MoveVeil line={move ? moveLine(move.call) : null} sky={sky} />
    </>
  );
}
