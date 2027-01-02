// The level runtime: plays one level, launched directly with ?level=ID, and lists the levels with
// ?level alone. It needs no service and makes no request once a level has loaded. It keeps the
// playthrough on the device and resumes it after a reload or an interruption, shows each failure
// before play goes on from the checkpoint, and tells anything that follows play, such as guidance,
// what play is doing. The regular game (./App.tsx) is untouched by it. See src/lib/level/README.md.

import { Stats } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MutableRefObject } from "react";
import { flushSync } from "react-dom";
import type { WebGLRenderer } from "three";
import { analytics, useAnswer } from "./analytics";
import { canFullscreen, useAppLanguage } from "./installing";
import type { FrameSample } from "./lib/analytics/events";
import { live, presetFor, stepLiveMixed, withoutFog, type Part as LightPart, type Preset } from "./lib/atmosphere";
import { isTyping, type Vec3 } from "./lib/controls";
import { playerTimeOfDay } from "./lib/daylight";
import { campAddress, spokenAddress } from "./lib/journey/address";
import { readKept } from "./lib/journey/dream";
import { levelAgain, levelEnds, levelOpens } from "./lib/journey/follow";
import { MODES, type ModeId } from "./lib/language/modes";
import { keepLanguage, keepQuotes, localStore, startLanguage, startQuotes } from "./lib/language/preference";
import type { QuotesId } from "./lib/language/quotes";
import { plain } from "./lib/language/text";
import type { AssetRef, FailText, FailureKind, Id, LevelModule, LevelState, Place, Spot, TextKey, WorldState } from "./lib/level/contract";
import { closedOff, closedRoomAt, closedRooms, doorStates, heldShut, outsideOf, restartPlace, shownState } from "./lib/level/doors";
import { APPROACH_S, approach, beckoned, busy, createPressGate, doingNow, handover, hesitate, reachFor, readingWay, STEP_SPEED, walkUp, workFor, type Handover } from "./lib/level/gesture";
import { elliParts, figureParts, heldUp, type Part } from "./lib/level/bodies";
import { GLOWS_MS, keepControls, knownControls, PASSED_AFTER_MS } from "./lib/level/firstControls";
import { joltAt } from "./lib/level/bursts";
import { createGuidance, dueAt, timingOf } from "./lib/level/guidance";
import { eyesOpen, moverParts, restartRounds, roundsAt, type Rounds } from "./lib/level/movers";
import { fairFrom, gripOf, readSweeps, restartSweeps, sweptBy, takes, type Sweeps } from "./lib/level/sweeps";
import { NO_COMPANY, companyParts, gather, join, standsOf, type Company } from "./lib/level/companions";
import { setOff, wayOff } from "./lib/level/leaving";
import { createLifecycle, loading, readingNow, running, staging } from "./lib/level/lifecycle";
import { waterOf, whoMelts } from "./lib/level/melting";
import { givingWay, sunkBy } from "./lib/level/pulled";
import { asideFor, awayIn, carriedIn, darkIn, doesIn, glidingIn, heldIn, holdingIn, leavesIn, ontoIn, play, quoteIn, seatIn, settle, shakeIn, shownIn, stage, stagedState, waterIn, watched, type Staging } from "./lib/level/moments";
import { haulIn, haulSpot, takenIn } from "./lib/level/grapple";
import { ELLI, hasHold } from "./lib/level/holding";
import { goesUp, hoistedAt } from "./lib/level/hoisting";
import { ONTO, hopOnto, upTo, wayToStand, wayUpTo, type Hop } from "./lib/level/onto";
import { eatsIn, tableBefore, wayBeside, wayTo, wayToSeat } from "./lib/level/sitting";
import { aboveOf, airOf, lookOf } from "./lib/level/landscape/looks";
import { daylightOf, turning, turnTo, type Daylight } from "./lib/level/daylight";
import { lightAt, shade, type Lighting } from "./lib/level/light";
import { glowShares, roomsLit, roomsOf, shiningAt } from "./lib/level/roomLight";
import { hasFogSwitch, withFog, type LevelOptions } from "./lib/level/options";
import { createPassageShow } from "./lib/level/passageShow";
import { booksTurn, canTurn, experienced, newlyExperienced, pagePhrases, passageView, quoteView, showing, staysFor } from "./lib/level/passages";
import { failureTimeline, type Phase as ShowPhase, type Timeline } from "./lib/level/presentation";
import { bookRoom, layoutBook, wordsIn, type BookLayout, type BookLeaf, type BookRoom } from "./lib/level/bookLayout";
import { bookState, closeBook, openBook, planPage, pressReading, putBack, readingPrompt, sameShown, setAnew, shownOf, stepReading, taken, wordsUp, type PagePlan, type Pages, type Reading, type ReadingShown, type ReadingStep } from "./lib/level/reading";
import { ARM, PUT_AHEAD, STEP_MAX, carriedOf, preventsOf, reachPoint, stepToward, walkToward, worldTerrain } from "./lib/level/reach";
import { basketNow, hoopOf } from "./lib/level/onArm";
import { SETS, basketHanded, setsIn } from "./lib/level/setDown";
import { groundOf } from "./lib/level/ground";
import { groundDistance, locationAt } from "./lib/level/place";
import { levelSources, loadLevel, loadStep, type LevelSource } from "./lib/level/registry";
import { newPlaythrough, openPlaythrough, openStep, recordOf, sameState, writeSave, type Opened, type SavedPlaythrough } from "./lib/level/saves";
import {
  SLIPPED,
  arrivalAt,
  arrive,
  bookOf,
  checkpointPlace,
  commitStaged,
  encounterAt,
  failAttempt, failStaged,
  finishBook,
  hazardAt,
  interact,
  letGo,
  objective,
  offerAt,
  paceAt,
  reach,
  PUT_TO_READ,
  returnToCheckpoint,
  seePage,
  waitingIn,
  worldShown,
  type LevelEvent,
  type Offer,
  type HangsFrom,
  type Staged,
  type Step,
} from "./lib/level/state";
import { controlHint, textOf } from "./lib/level/text";
import { keepsTracks } from "./lib/level/tracks";
import { awayPose, bandOf, movementView, shotAt, shotAway, readingPose, shotPose } from "./lib/level/turns";
import { validateLevel, type LevelProblem, type LevelValidation } from "./lib/level/validate";
import { WORK_ARM, toolOf, topOf } from "./lib/level/work";
import type { LookTarget } from "./lib/look";
import { madeId } from "./lib/made/catalogue";
import { coversOf } from "./lib/made/cover";
import { escapeAction, isMenuKey, type MenuView } from "./lib/menu";
import type { TimeOfDay } from "./lib/timeOfDay";
import { body as inPlay, paced, sized } from "./lib/traversal/body";
import { groundBelow } from "./lib/traversal/terrain";
import { standing as standingNow } from "./lib/traversal/step";
import { phoneUpright, wantsTouch } from "./lib/touch";
import { leaveFor } from "./lost";
import { AskFirst } from "./ui/AskFirst";
import { BookPage, createWordsUp } from "./ui/BookPage";
import { ControlsCard, FirstControls } from "./ui/FirstControls";
import { LevelHud, LevelIndex, LevelProblems, LevelReadings, type LevelLine } from "./ui/LevelHud";
import { Menu } from "./ui/Menu";
import { NoteNews } from "./ui/NoteNews";
import { overlays } from "./ui/overlay";
import { serif, watchSerif } from "./ui/serif";
import { puffPictures } from "./ui/smoke";
import { TaleEnding } from "./ui/TaleEnding";
import { TouchControls } from "./ui/TouchControls";
import { TurnPhone } from "./ui/TurnPhone";
import { Words } from "./ui/Words";
import { saysUpright, screenNow, useScreen, watchScreen, watchTurn } from "./ui/screen";
import { gpu } from "./world/gpu/renderer";
import { ahead } from "./world/ahead";
import { AtmosphereDriver, Lights, Sky } from "./world/Atmosphere";
import { sampleBurst } from "./world/Burst";
import { CameraRig } from "./world/CameraRig";
import { Effects } from "./world/Effects";
import { ElliPlayer } from "./world/ElliPlayer";
import { FrameSamples } from "./world/FrameSamples";
import { countryOf, Landscape } from "./world/landscape/Landscape";
import { BENCH } from "./world/bench/mode";
import { DayClock } from "./world/DayClock";
import { setDetail } from "./world/detail";
import { LandscapeBackdrop } from "./world/landscape/LandscapeBackdrop";
import { glides } from "./world/glides";
import { elliTakes, playerState } from "./world/input";
import { RoomLight, feetNow } from "./world/RoomLight";
import { LevelSweeps, SweepClock } from "./world/LevelSweeps";
import { DeadEndStone, LevelActors, LevelMovers, LevelObjects, LevelShapes, LevelToCome, LevelWatcher, MoverClock, ObjectBody, Occlusion, assetUrl, concealedNow, facingNow, fadedShapes, feetPlace, hiddenShapes, levelModelUrls, type CloseView } from "./world/LevelWorld";
import { Bite } from "./world/Bite";
import { HandedThings } from "./world/HandedThings";
import { CompanyClock, LevelCompanions } from "./world/LevelCompanions";
import { Meltwater, sampleMeltwater, type Melts } from "./world/Meltwater";
import { LevelGuidance } from "./world/LevelGuidance";
import { LevelTracks } from "./world/LevelTracks";
import { sampleIce } from "./world/ice";
import { LoadModels } from "./world/LoadModels";
import { Mist } from "./world/Mist";
import { Rain } from "./world/Rain";
import { Shaking, type Blow } from "./world/Shaking";
import { ReadingClock, withBook } from "./world/Reading";
import { askForPhotos } from "./world/surface";
import { presses } from "./world/touch";
import { createTraversal, dropReach, type PoseNote, type TraversalSetup } from "./world/traverse";
import { Opening } from "./world/Opening";
import { WatchGraphics } from "./world/WatchGraphics";
import { WorldClock } from "./world/WorldClock";

const params = new URLSearchParams(window.location.search);
const debug = params.has("debug");
const showStats = params.has("stats");
/** Whether to show the touch controls: on a touch device, or with ?touch. */
const touch = wantsTouch({
  touchPoints: navigator.maxTouchPoints ?? 0,
  coarse: window.matchMedia?.("(pointer: coarse)").matches ?? false,
  param: params.get("touch"),
});
/**
 * Whether the player holds a phone upright. In play the page as it is laid out says so. While a level
 * loads, an iPhone may leave the page laid out sideways long after it was turned, and what the phone says
 * itself counts too.
 */
const isUpright = (open: boolean) => {
  const { width, height } = screenNow();
  return phoneUpright(touch, window.screen, height > width || (!open && saysUpright()));
};

/** How long a line stays, and a failure's reason, in milliseconds. */
const LINE_MS = 4000;
const FAIL_MS = 2500;
/** How far above her feet a spot lies that a moment has Elli watch and that gives no height, in metres. */
const WATCH_HEIGHT = 0.8;
/** The browser's local storage: the language preferences and, under keys of their own, the levels' saves. */
const store = BENCH ? BENCH.storage(localStore()) : localStore();
/** `?fresh` starts a new playthrough, as the player's choice, instead of resuming the one kept. */
const fresh = params.has("fresh");
/** What may come into a level's world that isn't in it as it opens, one of each kind. */
const comes = (module: LevelModule) => [sampleBurst(), ...(whoMelts(module).size > 0 ? [...sampleIce(), ...sampleMeltwater()] : [])];
/** Whether the player asks for reduced motion, read as each failure shows. */
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
/** How long the note that progress isn't being kept stays. */
const NOTE_MS = 6000;
/** How low a screen is a phone's held sideways, in px, as in styles.css, and how far the picture goes down there under a quote, in metres. */
const LOW_SCREEN = 480;
const QUOTE_LOWERS = -0.75;
const isFullscreen = () => document.fullscreenElement != null;
/** How long after a restore checkpoints and hazards wait, while Elli is put back. */
const RESTORE_HOLD_MS = 600;
/** The same each time, as the physics tells every body in the level of a new one. */
const GRAVITY: [x: number, y: number, z: number] = [0, -9.81, 0];
/** No room closed. */
const NONE: ReadonlySet<Id> = new Set();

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
  | { phase: "play"; module: LevelModule; opened: Opened; validation: LevelValidation; fogSwitch: boolean };

export default function LevelApp({ options }: { options: LevelOptions }) {
  const [phase, setPhase] = useState<Phase>({ phase: "loading" });
  useEffect(() => {
    let current = true;
    const id = options.level;
    if (!id) {
      setPhase({ phase: "index", sources: levelSources() });
      return;
    }
    void loadLevel(id).then(async (loaded) => {
      if (!current) return;
      if (!loaded.ok) return setPhase({ phase: "problems", id, message: loaded.message, problems: [] });
      // They are large, so they come while the level is checked and made.
      if ((loaded.module as Partial<LevelModule> | null)?.landscape) askForPhotos();
      const validation = validateLevel(loaded.module, { file: id });
      if (!validation.ok) {
        console.error(`The level ${id} can't be played`, validation);
        return setPhase({ phase: "problems", id, message: null, problems: validation.problems });
      }
      const module = loaded.module as LevelModule;
      // Before the dream tells that it began.
      analytics?.at({ id: module.id, revision: module.revision });
      // Before anybody in it is drawn.
      setDetail(options.detail ?? module.detail === true);
      // On the dev server, ?step opens it at a step of its way through, and leaves what the device keeps alone.
      const name = import.meta.env.DEV ? params.get("step") : null;
      if (name) {
        const step = await loadStep(module, name);
        if (!current) return;
        if (!step.ok) return setPhase({ phase: "problems", id, message: step.message, problems: [] });
        return setPhase({ phase: "play", module, opened: openStep(step.state, new Date()), validation, fogSwitch: hasFogSwitch(loaded.source.origin, module) });
      }
      // The playthrough kept on the device resumes; otherwise a new one starts and is saved at once.
      // A level whose time follows the player's starts a new playthrough at their own time of day.
      // In a dream, a level the dream hasn't opened yet starts afresh too.
      const opened = BENCH?.place
        ? BENCH.open(module, BENCH.place, options.vary, new Date(), playerTimeOfDay())
        : openPlaythrough(store, module, options.vary, new Date(), (options.dream && levelOpens(store, id)) || fresh, playerTimeOfDay());
      if (!opened.ok) return setPhase({ phase: "problems", id, message: opened.message, problems: [] });
      const o = opened.opened;
      // An ending the dream didn't hear of, as when the page closed at that very moment.
      if (options.dream && o.state.world.ending !== null) levelEnds(store, id, o.state.world.ending);
      if (o.setAside) console.warn(`The save for ${id} couldn't be resumed and was ${o.setAside.kept ? "set aside" : "left as it was"}: ${o.setAside.message}`);
      if (o.how === "resumed" && Object.keys(options.vary).length > 0) console.info(`${id} resumes with the variations it was saved with; ?fresh starts a new playthrough with ?vary.`);
      // A reload resumes rather than starting afresh again.
      if (fresh) {
        const search = window.location.search.replace(/([?&])fresh(=[^&]*)?(&|$)/, (_, lead: string, _v, tail: string) => (tail ? lead : "")).replace(/^\?$/, "");
        window.history.replaceState(window.history.state, "", `${window.location.pathname}${search}${window.location.hash}`);
      }
      setPhase({ phase: "play", module, opened: o, validation, fogSwitch: hasFogSwitch(loaded.source.origin, module) });
    });
    return () => {
      current = false;
    };
  }, [options]);

  // Its end counts in the dream it is played in.
  useEffect(() => {
    if (!options.dream) return;
    const onEnd = (e: Event) => {
      const { level, ending } = (e as CustomEvent<LevelEnd>).detail;
      levelEnds(store, level, ending);
    };
    window.addEventListener(LEVEL_END_EVENT, onEnd);
    return () => window.removeEventListener(LEVEL_END_EVENT, onEnd);
  }, [options]);

  if (phase.phase === "index") return <LevelIndex sources={phase.sources} />;
  if (phase.phase === "problems") return <LevelProblems id={phase.id} message={phase.message} problems={phase.problems} />;
  if (phase.phase === "loading") return null;
  // The language: ?lang, or the player's earlier choice, or English. Entirely Seto only on the dev server.
  const language = startLanguage(options.lang, store, import.meta.env.DEV);
  return <LevelPlay module={phase.module} opened={phase.opened} firstLanguage={language} firstQuotes={startQuotes(options.quotes, store)} choices={options.vary} validation={phase.validation} fogSwitch={phase.fogSwitch} firstFog={options.fog} onCamp={options.dream ? toCamp : undefined} />;
}

/** From a level played in a dream back to the camp, which loads anew. */
const toCamp = () => leaveFor(campAddress(window.location));

interface LevelPlayProps {
  module: LevelModule;
  opened: Opened;
  firstLanguage: ModeId;
  firstQuotes: QuotesId;
  choices: Record<string, string>;
  validation: LevelValidation;
  /** Whether this test level shows a switch that clears its fog, and how it starts. */
  fogSwitch: boolean;
  firstFog: boolean;
  /** Leads back to the camp, for a level played in a dream. */
  onCamp?: () => void;
}

/** A failure being shown: its timeline, the phase it is in, the world on show until Elli is put back, and where she failed. */
interface Showing {
  timeline: Timeline;
  phase: ShowPhase;
  world: WorldState | null;
  at: Spot;
}

/** A failure's timing as measured in play, for checks: from the failure to the restore and to control. */
interface Timing {
  kind: FailureKind;
  repeat: boolean;
  restoreMs: number;
  controlMs: number;
}

function LevelPlay({ module, opened, firstLanguage, firstQuotes, choices, validation, fogSwitch, firstFog, onCamp }: LevelPlayProps) {
  const start = opened.state;
  const [state, setState] = useState(start);
  const stateRef = useRef(start);
  // The playthrough kept on the device: its record, the last one written, and whether writes are failing.
  const record = useRef<SavedPlaythrough>(opened.record);
  const written = useRef<SavedPlaythrough | null>(opened.how === "resumed" || opened.written?.ok ? opened.record : null);
  const writable = useRef(opened.writable);
  const [unsaved, setUnsaved] = useState(false);
  const unsavedRef = useRef(false);
  // What play is doing, for guidance and checks to follow.
  const life = useMemo(createLifecycle, []);
  // So does what is recorded of play, for a player who agreed to it: before anything begins. The dream is
  // read once, since the last level's end is the dream's as well.
  useEffect(() => {
    const dream = onCamp ? (readKept(store).dream?.id ?? null) : null;
    analytics?.open({ screen: "level", touch, language: firstLanguage }, { id: module.id, revision: module.revision }, () => dream);
    return analytics?.follow(life);
  }, [life, module, firstLanguage, onCamp]);
  // Guidance follows it: the cues that lead towards the current step, which it schedules itself.
  const guidance = useMemo(() => createGuidance(module), [module]);
  // The movers' rounds since they last restarted, which go on only while play runs.
  const rounds = useRef<Rounds>(restartRounds(module, start.checkpoint));
  // The level's sweeps, which go on as the movers do, and the one Elli's hand is on its way to, which waits for it.
  const sweeps = useRef<Sweeps>(restartSweeps(module, start));
  const gripped = useRef<Id | null>(null);
  /** The last blow that shook the place in a staged moment, and how long ago in seconds: what the picture jolts by. */
  const blow = useRef<{ hard: number; ago: number } | null>(null);
  const [shaken, setShaken] = useState<Blow | null>(null);
  /** Whether what is applied now is what a staged moment has just played. */
  const played = useRef(false);
  // Her companions where they stand since play last restarted. A save keeps only who is present and
  // where one waits, and each restart stands exactly those by her.
  const company = useRef<Company>(NO_COMPANY);
  // The moment being staged and the outcome held back until it ends, and for how much longer its line stays.
  const moment = useRef<{ held: Staged; staging: Staging; line: { key: number; left: number } | null } | null>(null);
  const [staged, setStaged] = useState(false);
  // The world as the moment has its objects show it, while one is staged: only drawn, never kept.
  const [acted, setActed] = useState<WorldState | null>(null);
  // Whether the moment has the picture dark now.
  const [dark, setDark] = useState(false);
  const actedRef = useRef<WorldState | null>(null);
  /** The beat she was last asked in whether she has to get up onto something. */
  const asked = useRef<string | null>(null);
  // The book Elli reads, from her reaching for it until it is back where it was, and what the screen
  // shows of it. It is play's own: a restore or a reload drops it, and the book lies where it lay.
  const reading = useRef<Reading | null>(null);
  const [page, setPage] = useState<ReadingShown | null>(null);
  const pageRef = useRef<ReadingShown | null>(null);
  const words = useMemo(createWordsUp, []);
  // The book as it is set on this screen, while she has it, and the language and the choice of quotes it
  // is set in, so that its lines and its words are always of one piece as the player changes either.
  const [spread, setSpread] = useState<{ layout: BookLayout; room: BookRoom; language: ModeId; quotes: QuotesId } | null>(null);
  const spreadRef = useRef(spread);
  // What she put down to have her hands free for a book, until she opens it or turns to something else.
  const laid = useRef<Id | null>(null);
  // A failure being shown, the close view and Elli's seat it moves, and the timings measured.
  const [shown, setShown] = useState<Showing | null>(null);
  const showingRef = useRef(false);
  // The world on show while a failure is shown, until Elli is put back, for what is read each frame.
  const failing = useRef<WorldState | null>(null);
  const timers = useRef<number[]>([]);
  const closeView = useRef<CloseView>({ weight: 0, seat: 0 });
  const timings = useRef<Timing[]>([]);
  const [location, setLocation] = useState(() => checkpointPlace(module, start.checkpoint).location);
  const locationRef = useRef(location);
  const [offer, setOffer] = useState<Offer | null>(null);
  // What can be done only at its moment, whose prompt is in sight before that too.
  const waiting = useMemo(() => waitingIn(module, state, location), [module, state, location]);
  const offerRef = useRef<Offer | null>(null);
  const [line, setLine] = useState<LevelLine | null>(null);
  // Whether the world is there to be seen. Until then the screen stays dark (./world/Opening.tsx).
  const [open, setOpen] = useState(false);
  const onOpen = useCallback(() => setOpen(true), []);
  const lineKey = useRef(0);
  const holdUntil = useRef(0);
  const ended = state.world.ending !== null;
  // The controls the player last used, so the hints name them.
  const [input, setInput] = useState<"keys" | "touch">(touch ? "touch" : "keys");
  // The controls, over the first level a new player starts, and whether Act has done something yet.
  const [known] = useState(() => knownControls(store));
  const [hasActed, setHasActed] = useState(false);
  const [translated, setTranslated] = useState(false);
  // Whether she has just gone past a book unread, the player's first: Act glows for a while.
  const [passed, setPassed] = useState(false);
  const byBook = useRef(false);
  const hasRead = useRef(known.has("translate"));
  const [pose, setPose] = useState<PoseNote>({ pose: "stand", canDive: false, canClimb: false, tooDeep: false, canMove: false, hangs: null });
  const underwater = useRef<HTMLDivElement>(null);
  // The renderer, for checks of what play keeps in memory.
  const glRef = useRef<WebGLRenderer | null>(null);
  // The language, which the menu changes during play. It is a preference, never part of the
  // playthrough: changing it re-renders the words and nothing else.
  const [language, setLanguage] = useState<ModeId>(firstLanguage);
  useAppLanguage(language);
  const languageRef = useRef(language);
  languageRef.current = language;
  // How quotes and books show the telling's words: a preference too, changed in the same place.
  const [quotes, setQuotes] = useState<QuotesId>(firstQuotes);
  const quotesRef = useRef(quotes);
  quotesRef.current = quotes;
  const t = useCallback((key: string, name: string | null = null) => textOf(module, language, key, name), [module, language]);
  // The menu, which pauses the level: the frame loop stops, Elli takes no keys and the page under it is inert.
  // A phone held upright pauses it too, and asks to be turned, unless the menu is open. Behind that the
  // level goes on loading, for which it has to be drawn.
  const [menu, setMenu] = useState<MenuView | null>(null);
  const [upright, setUpright] = useState(() => isUpright(false));
  const pageNow = useScreen();
  const asksToTurn = upright && menu === null;
  const asksRef = useRef(asksToTurn);
  // Whether to record what happens in play is asked at the camp, and here of who comes straight to the
  // level. Play waits for the answer from before the level is shown, so that all of it can be told.
  const { answer, inMenu, asks, putOff } = useAnswer(true);
  const [records, setRecords] = useState(false);
  const asking = menu === null && !asksToTurn && (asks || records);
  // The question leads to the language settings, and back from them is the question again.
  const fromQuestion = useRef(false);
  const backToList = useCallback(() => {
    setMenu(fromQuestion.current ? null : "list");
    fromQuestion.current = false;
  }, []);
  const paused = menu !== null || asksToTurn || asking;
  const still = menu !== null || ((asksToTurn || asking) && open);
  // Whether the player has had the level before them, open and with the phone the right way round.
  const [met, setMet] = useState(false);
  const metRef = useRef(false);
  useEffect(() => {
    if (!open || asksToTurn || asking) return;
    metRef.current = true;
    setMet(true);
  }, [open, asksToTurn, asking]);
  const pausedRef = useRef(false);
  const covered = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    pausedRef.current = paused;
    asksRef.current = asksToTurn;
    if (covered.current) covered.current.inert = paused;
  }, [paused, asksToTurn]);
  const [fullscreen, setFullscreen] = useState(() => canFullscreen && isFullscreen());
  // The passage just acted out that shows now, by id. They show one after another, each for a while.
  const [fresh, setFresh] = useState<Id | null>(null);
  const [passages] = useState(() =>
    createPassageShow(setFresh, (id) => {
      const passage = (module.passages ?? []).find((p) => p.id === id);
      return passage ? staysFor(quoteView(passage, languageRef.current, quotesRef.current), passage.longer) : 0;
    }),
  );
  useEffect(() => () => passages.clear(), [passages]);
  // What the moment that is staged, or was last, has spoken, and the last of it.
  const spokenIn = useRef(new Set<Id>());
  const [spoken, setSpoken] = useState<Id | null>(null);

  // The light: the playthrough's time and weather, changed at the level's story events and
  // landmarks. It starts as designed for the checkpoint rather than eased in. In play a shade eases
  // over about a second, and one time of day turns slowly into the next (./lib/level/daylight.ts). It
  // comes back as designed for the checkpoint under a failure's veil, since it is worked out from the
  // world and where Elli stands.
  const [lighting, setLighting] = useState<Lighting>(() => lightAt(module, start, checkpointPlace(module, start.checkpoint)));
  const lightingRef = useRef(lighting);
  // A test level's switch clears the fog. It is part of the page, never of the playthrough.
  const [fog, setFog] = useState(!fogSwitch || firstFog);
  const daylight = useRef<Daylight>(null as unknown as Daylight);
  daylight.current ??= daylightOf(lighting.time);
  // The times of day the light has any of now: one, or while it turns, those it goes between.
  const [times, setTimes] = useState<readonly TimeOfDay[]>([lighting.time]);
  // The light of a time of day here and now, in this place's air and shade.
  const presetOf = useMemo(() => {
    const made = new Map<TimeOfDay, Preset>();
    return (time: TimeOfDay): Preset => {
      let p = made.get(time);
      if (!p) {
        p = presetFor({ time, weather: lighting.weather }, airOf(module, location, shade(lighting.dim), time));
        if (!fog) p = withoutFog(p);
        made.set(time, p);
      }
      return p;
    };
  }, [module, location, lighting.weather, lighting.dim, fog]);
  const lightNow = useCallback(() => (Object.entries(daylight.current.shares) as [TimeOfDay, number][]).map(([time, share]): LightPart => [presetOf(time), share]), [presetOf]);
  const dayNow = useCallback(() => daylight.current.shares, []);
  const onFog = useCallback((on: boolean) => {
    setFog(on);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${withFog(window.location.search, on)}${window.location.hash}`);
  }, []);
  useState(() => stepLiveMixed(live, lightNow(), 1));
  const onLight = useCallback((l: Lighting) => {
    lightingRef.current = l;
    setLighting(l);
    daylight.current = turnTo(daylight.current, l.time, l.over);
    setTimes(Object.keys(turning(daylight.current) ? { ...daylight.current.shares, [l.time]: 0 } : daylight.current.shares) as TimeOfDay[]);
  }, []);
  const onTurned = useCallback(() => setTimes([daylight.current.to]), []);
  /** The light as designed for `s` at its checkpoint, at once: Elli is put there, so no time of day turns into another before her eyes. */
  const relight = useCallback(
    (s: LevelState) => {
      const l = lightAt(module, s, checkpointPlace(module, s.checkpoint));
      lightingRef.current = l;
      setLighting(l);
      daylight.current = daylightOf(l.time);
      setTimes([l.time]);
    },
    [module],
  );
  const view = module.locations.find((l) => l.id === location)!.view;
  /** What the moment being staged has the picture leave Elli for now, or null. */
  const awayNow = useCallback(() => awayIn(module, moment.current?.staging ?? null), [module]);
  /** What the picture shows, with her feet at `p`: where she is, unless a moment has it leave her. */
  const shotNow = useCallback(
    (p: Vec3) => {
      const away = awayNow();
      return away ? shotAway(module, away) : shotAt(module, locationRef.current, p);
    },
    [awayNow, module],
  );
  // The camera: the location's view, or through a turn a blend of two, following how far along Elli is.
  const cameraAt = useCallback(
    (p: Vec3) => {
      const away = awayNow();
      if (away) return awayPose(module, away);
      const pose = shotPose(shotAt(module, locationRef.current, p), p);
      return reading.current && bookState(reading.current) === "open" ? readingPose(pose, p.y) : pose;
    },
    [awayNow, module],
  );
  // On a low screen a quote at the foot would lie over her where she is seen from the side: the picture goes down, and she up it.
  const quoted = useRef(false);
  const asideNow = useCallback(() => ({ ...asideFor(module, awayNow() ? null : (moment.current?.staging ?? null), playerState.position), y: quoted.current ? QUOTE_LOWERS : 0 }), [awayNow, module]);
  // A landscape's backdrop and dark fringe, which turn with the camera, and what goes with Elli through a level longer than it reaches.
  const lookNow = useCallback(() => lookOf(module, shotNow(feetNow())), [module, shotNow]);
  /** How far a blow that shook the place throws the picture off now: not at all for a player who asks for less motion. */
  const joltNow = useCallback((dt: number) => {
    const b = blow.current;
    if (!b) return null;
    b.ago += Math.min(dt, 1 / 20);
    const off = reducedMotion() ? null : joltAt(b.ago, b.hard);
    if (!off) blow.current = null;
    return off;
  }, []);
  const aboveNow = useCallback(() => aboveOf(module, shotNow(feetNow())), [module, shotNow]);
  const follow = module.landscape ? feetNow : undefined;
  const indoorsNow = useCallback(() => module.locations.find((l) => l.id === locationRef.current)?.kind === "interior", [module]);
  const urls = useMemo(() => levelModelUrls(module), [module]);
  // What its land and its things are made of, while the models load.
  const meanwhile = useCallback(() => [...countryOf(module), ...coversOf(module)], [module]);
  // The smoke of the books' words, before the first is opened.
  useEffect(() => ahead(puffPictures), []);
  // Rooms closed because a model they need couldn't be loaded, and the playthrough as play shows it
  // then: their doors held shut, whatever the save says. The save itself is unchanged.
  const [closed, setClosed] = useState<ReadonlySet<Id>>(NONE);
  const closedRef = useRef<ReadonlySet<Id>>(NONE);
  const failedModels = useRef(new Set<AssetRef>());
  const seen = useCallback((s: LevelState) => shownState(module, s, closedRef.current), [module]);
  const withheld = useCallback((o: Offer) => closedOff(module, o, closedRef.current), [module]);
  const shownNow = useCallback(() => seen(stateRef.current), [seen]);
  // What is drawn: the playthrough, or a failure's world or a staged moment's for a moment. The rooms'
  // light and what glows with it follow it, as the objects do, so nothing shines from where a thing isn't.
  const drawnNow = useCallback(() => {
    const world = failing.current ?? actedRef.current;
    return world ? seen({ ...stateRef.current, world }) : shownNow();
  }, [seen, shownNow]);
  // What she has in her hands: what she carries, unless the moment being staged shows it gone from them.
  const inHands = useCallback(() => heldIn(module, stateRef.current.world, actedRef.current), [module]);
  // Guidance hears every transition, from the first: a layout effect runs before play begins.
  useLayoutEffect(() => life.subscribe((t, after) => guidance.transition(t, after, shownNow())), [life, guidance, shownNow]);

  // What happens when she comes into water too deep to stand in with her hands full: set once the
  // playthrough's steps can be applied, below.
  const letGoNow = useRef<() => void>(() => {});
  /** Sets `book` as the player wants to read it on the screen as it is now, and gives its pages. */
  const setBook = useCallback(
    (book: Id): Pages => {
      const { width, height, sides } = screenNow();
      const room = bookRoom(width, height, sides);
      const as = { language: languageRef.current, quotes: quotesRef.current };
      const texts = (bookOf(module, book)?.passages ?? []).flatMap((id) => {
        const passage = module.passages?.find((p) => p.id === id);
        return passage ? [{ passage: id, phrases: pagePhrases(quoteView(passage, as.language, as.quotes)) }] : [];
      });
      const next = { room, layout: layoutBook(texts, room, serif()), ...as };
      spreadRef.current = next;
      setSpread(next);
      return next.layout.leaves.map((leaf) => leaf.passages);
    },
    [module],
  );
  // A page's words and when they come up, worked out once for each page as it is set: the original's, or the reading's where the player reads that alone.
  const plans = useRef(new WeakMap<BookLeaf, PagePlan>());
  const planOf = useCallback(
    (r: Reading): PagePlan => {
      const leaf = spreadRef.current?.layout.leaves[r.page];
      if (!leaf) return planPage([]);
      let plan = plans.current.get(leaf);
      if (!plan) plans.current.set(leaf, (plan = planPage(leaf.units.flat().flatMap((u) => u.original), bookOf(module, r.book)?.pace)));
      return plan;
    },
    [module],
  );

  /** Shows the reading as it stands. Asked every frame, so it draws again only what the screen would show otherwise. */
  const showPage = useCallback(() => {
    const r = reading.current;
    words.set(r ? wordsUp(r, planOf(r)) : 0);
    const next = r && shownOf(r);
    if (sameShown(pageRef.current, next)) return;
    pageRef.current = next;
    setPage(next);
  }, [planOf, words]);
  // A screen turned round, another language, another choice of quotes or the typeface as it comes sets the book anew while she reads it.
  useEffect(() => {
    const again = () => {
      if (!reading.current) return;
      const was = spreadRef.current && wordsIn(spreadRef.current.layout);
      const pages = setBook(reading.current.book);
      reading.current = setAnew(reading.current, pages, wordsIn(spreadRef.current!.layout) !== was);
      showPage();
    };
    again();
    const unwatch = [watchScreen(again), watchSerif(again)];
    return () => unwatch.forEach((stop) => stop());
  }, [language, quotes, setBook, showPage]);

  // Traversal: the level's terrain, the pace it sets where Elli stands, and whether the top of a
  // ledge is safe to pull up onto, all read from the playthrough as it is.
  const traversal = useMemo(
    () =>
      createTraversal(
        // The level's shapes with its solid objects as they stand now, such as a shut door, so a catch
        // or a climb can't pass through one.
        () => worldTerrain(module, seen(stateRef.current).world),
        (feet) => paceAt(module, stateRef.current, feet),
        (feet) => hazardAt(module, stateRef.current, feet) === null,
        setPose,
        (depth) => {
          if (underwater.current) underwater.current.style.opacity = String(depth > 0 ? Math.min(1, 0.45 + depth / 3) : 0);
        },
        // The view her movement follows, and where she may stand across a lane, through turns too.
        (feet) => {
          const shot = shotAt(module, locationRef.current, feet);
          return { view: movementView(shot), band: bandOf(shot) };
        },
        // What she carries, and what it rules out.
        {
          prevents: () => preventsOf(module, stateRef.current.world),
          carrying: () => inHands() !== null || reading.current?.inHands === true,
          letGo: () => letGoNow.current(),
          thing: () => {
            const r = reading.current;
            const book = r?.inHands && module.objects?.find((o) => o.id === r.book);
            if (r && book) return carriedOf(book, bookState(r));
            const id = inHands();
            const carried = module.objects?.find((o) => o.id === id);
            return carried ? carriedOf(carried, stateRef.current.world.objects[carried.id]?.state) : null;
          },
        },
        // Somewhere something is to happen as she comes: she lands there before she jumps on.
        (feet) => !showingRef.current && !moment.current && arrivalAt(module, stateRef.current, { location: locationRef.current, ...feet }, true, null, standsOf(module, company.current)) !== null,
        // No one passes through anyone, as she goes along what she hangs from either.
        (from, to) => heldUp(elliParts(from), elliParts(to), [...figureParts(module), ...moverParts(module, roundsAt(module, rounds.current)), ...companyParts(module, company.current)]) !== null,
        (shape, at, seconds) => sunkBy(module, drawnNow().world, shape, at, seconds),
      ),
    [drawnNow, inHands, module, seen],
  );

  const toLocation = useCallback((id: Id) => {
    locationRef.current = id;
    setLocation(id);
  }, []);

  /** Where a restart at checkpoint `id` puts Elli: in its location, or outside the door of a closed room it lies in, and in a side view on its lane. */
  const putPlace = useCallback(
    (id: Id): Place => {
      const place = restartPlace(module, id, closedRef.current);
      const l = module.locations.find((x) => x.id === place.location)!;
      return l.view === "side" ? { ...place, z: l.lane ?? 0 } : place;
    },
    [module],
  );
  const putAt = useCallback(
    (id: Id) => {
      const place = putPlace(id);
      playerState.teleport = { x: place.x, z: place.z, y: place.y, yaw: module.checkpoints.find((c) => c.id === id)?.yaw };
      holdUntil.current = performance.now() + RESTORE_HOLD_MS;
      toLocation(place.location);
    },
    [module, putPlace, toLocation],
  );

  const showLine = useCallback((text: TextKey, failed: boolean, name: TextKey | null = null) => {
    lineKey.current += 1;
    setLine({ text, name, failed, key: lineKey.current });
    return lineKey.current;
  }, []);
  const clearLine = useCallback((key: number, ms = 0) => void window.setTimeout(() => setLine((l) => (l?.key === key ? null : l)), ms), []);
  const say = useCallback(
    (text: TextKey, failed: boolean, name: TextKey | null = null) => clearLine(showLine(text, failed, name), failed ? FAIL_MS : LINE_MS),
    [clearLine, showLine],
  );

  /** Shows what the staged moment has objects show and Elli watch and sit on, in the beat it is in, or, given null, nothing of it any more. Under an ending she stays as it left her. */
  const showBeat = useCallback(
    (now: Staging | null) => {
      actedRef.current = now && shownIn(module, stateRef.current.world, now);
      setActed(actedRef.current);
      setDark(now !== null && darkIn(module, now));
      const quote = now && quoteIn(module, now);
      if (quote && !spokenIn.current.has(quote)) {
        spokenIn.current.add(quote);
        setSpoken(quote);
        passages.speak(quote);
      }
      if (!now) traversal.carried = traversal.holds = traversal.going = null;
      if (!now && stateRef.current.world.ending !== null) return;
      traversal.sets = now && setsIn(module, stateRef.current, actedRef.current!, now, feetNow(), companyParts(module, company.current));
      traversal.holds = now && holdingIn(module, stateRef.current.world, now, ELLI, feetNow().y);
      if (traversal.holds && !hasHold(traversal.holds)) traversal.going = { way: wayTo(module, stagedState(module, stateRef.current, now), feetNow(), traversal.holds.place, companyParts(module, company.current), true), walked: 0 };
      const seat = now && seatIn(module, now);
      if (seat && seat !== traversal.seat) {
        traversal.way = wayToSeat(module, stateRef.current, feetNow(), seat, companyParts(module, company.current));
        // It stays hers until she has her hands back, also as play goes on.
        traversal.table = tableBefore(module, stateRef.current.world, seat);
      }
      // Up again, she steps out from between it and its table.
      if (!seat && traversal.seat) traversal.aside = wayBeside(module, stateRef.current, traversal.seat, feetNow().y, companyParts(module, company.current));
      traversal.seat = seat;
      const onto = now && ontoIn(module, now);
      const beat = now && `${now.moment} ${now.beat}`;
      const does = now && doesIn(module, now);
      if (now ? beat !== asked.current && (!does || does.since === now.beat) : traversal.does) {
        const next = doingNow(traversal.does, traversal.gesture, does?.how ?? null);
        // It goes on from what the press began, without letting go.
        if (next?.how === "hem" && traversal.gesture?.kind === "work" && traversal.gesture.how === "hem") traversal.gesture = null;
        traversal.does = next;
      }
      if (onto && beat !== asked.current) traversal.hop = hopOnto(onto, feetNow());
      asked.current = beat;
      traversal.eats = now !== null && eatsIn(module, now);
      // What she hauls at, held as the world on show has it, and what has caught her: carried off, she stays so until she is put back.
      const haul = now && haulIn(module, now);
      const hauled = haul && module.sweeps?.find((s) => s.id === haul.sweep);
      const lies = hauled && sweeps.current.going[hauled.id];
      traversal.haul = haul && hauled && lies?.held != null ? { ...haul, ...haulSpot(hauled, lies.held) } : null;
      const caught = now && takenIn(module, now);
      const by = caught && module.sweeps?.find((s) => s.id === caught.sweep);
      if (by && !traversal.taken) traversal.taken = { def: by, now: takes(by, sweeps.current.going[by.id]!, feetNow(), caught.seconds) };
      else if (!by && !showingRef.current) traversal.taken = null;
      // In its coils she looks up and out, away from where it takes her.
      const from = traversal.taken?.now.from;
      const spot = by && from ? { x: from.x + 2 * (from.x - by.root.x), y: from.y + 2.6, z: from.z + 2 * (from.z - by.root.z) } : now && watched(module, now);
      traversal.watch = spot && { x: spot.x, y: spot.y ?? feetNow().y + WATCH_HEIGHT, z: spot.z };
      const leaves = now && leavesIn(module, now);
      if (!leaves || seat) traversal.leaving = null;
      else if (leaves !== traversal.leaves) traversal.leaving = setOff(wayOff(module, stagedState(module, stateRef.current, now), feetNow(), leaves, traversal.watch, companyParts(module, company.current)), feetNow(), traversal.watch);
      traversal.leaves = leaves;
      const hard = now ? shakeIn(module, now) : 0;
      if (hard > 0) {
        blow.current = { hard, ago: 0 };
        const at = feetNow();
        setShaken((last) => ({ n: (last?.n ?? 0) + 1, hard, at }));
      }
    },
    [module, passages, traversal],
  );

  /**
   * Movers start their rounds again from where checkpoint `id` puts them, and wait through the
   * reaction window, as sweeps do in their roots unless the world holds them, and whoever the restored world has present stands by Elli at `place`. A moment
   * that was being staged is over, and nothing of it has happened.
   */
  const restartOthers = useCallback(
    (id: Id, place: Place) => {
      playerState.restartedAt = performance.now();
      if (moment.current) {
        if (moment.current.line) clearLine(moment.current.line.key);
        moment.current = null;
        setStaged(false);
        showBeat(null);
        life.emit({ kind: "release", why: "moment" });
      }
      // A book she was reading is where it lay, and she has read no more of it than she saw.
      if (reading.current) {
        reading.current = null;
        showPage();
        traversal.read = null;
        dropReach(traversal);
        life.emit({ kind: "release", why: "reading" });
      }
      rounds.current = restartRounds(module, id);
      sweeps.current = restartSweeps(module, shownNow());
      company.current = gather(module, shownNow(), place, id, moverParts(module, roundsAt(module, rounds.current)));
    },
    [clearLine, life, module, showBeat, showPage, shownNow, traversal],
  );

  /**
   * Whether the last write was kept, for the note that progress isn't being kept: it shows when
   * writes start failing, or with `again` whenever a write fails, as a new playthrough's first.
   */
  const noteWrite = (ok: boolean, again = false) => {
    if (!ok && (again || !unsavedRef.current)) setUnsaved(true);
    else if (ok && unsavedRef.current) setUnsaved(false);
    unsavedRef.current = !ok;
  };

  /**
   * Keeps the playthrough's last safe state on the device, if it changed. A write that fails leaves
   * the save before it, says so once, and is tried again at the next change.
   */
  const persist = useCallback((s: LevelState) => {
    if (!writable.current) return;
    const next = recordOf(s, record.current.playthrough, record.current.started, new Date());
    if (sameState(written.current, next) && !unsavedRef.current) return;
    const result = writeSave(store, next);
    if (result.ok) written.current = next;
    else console.warn(result.message);
    noteWrite(result.ok);
  }, []);

  const clearTimers = () => {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
  };

  /**
   * Shows a failure in `world`, then puts Elli back on the checkpoint and gives back control. The
   * state, `after`, is already restored, and saved, so an interruption meanwhile loses nothing. Play
   * is held throughout.
   */
  const present = useCallback(
    (e: Extract<LevelEvent, { kind: "failed" }>, world: WorldState, after: LevelState) => {
      clearTimers();
      const timeline = failureTimeline(e.as, e.repeat, reducedMotion(), played.current);
      const began = performance.now();
      const p = playerState.position;
      showingRef.current = true;
      failing.current = world;
      life.emit({ kind: "hold", why: "presentation" });
      life.emit({ kind: "failed", by: e.by, as: e.as, repeat: e.repeat, encounter: e.encounter, checkpoint: after.checkpoint, objective: objective(module, after) });
      setShown({ timeline, phase: timeline.phases[0]!.phase, world, at: { x: p.x, y: p.y - inPlay.center, z: p.z } });
      const later = (ms: number, then: () => void) => timers.current.push(window.setTimeout(then, ms));
      let at = 0;
      for (const { phase, ms } of timeline.phases) {
        if (at > 0) later(at, () => setShown((s) => s && { ...s, phase }));
        at += ms;
      }
      closeView.current = { weight: 0, seat: e.as === "dead-end" && !e.repeat ? 1 : 0 };
      later(timeline.restoreAt, () => {
        closeView.current.seat = 0;
        failing.current = null;
        putAt(after.checkpoint);
        restartOthers(after.checkpoint, putPlace(after.checkpoint));
        setShown((s) => s && { ...s, world: null });
        timings.current.push({ kind: e.as, repeat: e.repeat, restoreMs: Math.round(performance.now() - began), controlMs: 0 });
      });
      later(timeline.controlAt, () => {
        showingRef.current = false;
        setShown(null);
        life.emit({ kind: "release", why: "presentation" });
        const last = timings.current.at(-1);
        if (last) last.controlMs = Math.round(performance.now() - began);
      });
    },
    [life, module, putAt, putPlace, restartOthers],
  );

  /** Elli and the movers as they stand now, whom nobody a moment brings in comes in on. */
  const bodiesNow = useCallback((): Part[] => [...elliParts(feetNow(), playerState.held), ...moverParts(module, roundsAt(module, rounds.current))], [module]);

  /**
   * Stages the moment that `held` waits for: Elli stands still, play is held, and nothing it leads to
   * has happened yet. What her hand was on its way to do is dropped, so nothing else changes meanwhile.
   */
  const beginMoment = useCallback(
    (held: Staged) => {
      const first = stage(module, shownNow(), company.current, held.moment, bodiesNow());
      if (!first || moment.current) return;
      if (traversal.pending) dropReach(traversal);
      // What the last one spoke goes on over this one, if it is still up.
      spokenIn.current.clear();
      company.current = first.company;
      const text = first.say.at(-1);
      moment.current = { held, staging: first.staging, line: text === undefined ? null : { key: showLine(text, false), left: LINE_MS } };
      setStaged(true);
      analytics?.tell("staged", { moment: held.moment, by: held.by });
      showBeat(first.staging);
      life.emit({ kind: "hold", why: "moment" });
    },
    [bodiesNow, life, module, showBeat, showLine, shownNow, traversal],
  );

  /** Takes a step's state and shows what it caused, and any passage it enacted, tells what follows play, and saves. */
  const apply = useCallback(
    (step: Step) => {
      const before = stateRef.current;
      // Not what its moment has just spoken.
      const enacted = newlyExperienced(module, before, step.state).filter((p) => !spokenIn.current.has(p.id));
      stateRef.current = step.state;
      setState(step.state);
      company.current = join(company.current, step.events);
      const failure = step.events.some((e) => e.kind === "failed");
      // A failure, a restore or an ending drops what her hand was on its way to do, and what changes hands.
      if (step.events.some((e) => e.kind === "failed" || e.kind === "restored" || e.kind === "ended")) dropReach(traversal);
      const goal = objective(module, step.state);
      for (const e of step.events) {
        if (e.kind === "said") say(e.text, false);
        // She let go of what she carried to swim: the line says so, and where it is.
        else if (e.kind === "slipped") say(SLIPPED, false, module.objects?.find((o) => o.id === e.object)?.name ?? e.object);
        else if (e.kind === "failed") {
          if (e.text !== true) say(e.text, true);
          present(e, worldShown(before.world, step), step.state);
        } else if (e.kind === "staged") beginMoment(e.staged);
        else if (e.kind === "restored" && !failure) {
          putAt(e.checkpoint);
          relight(step.state);
          restartOthers(e.checkpoint, putPlace(e.checkpoint));
          life.emit({ kind: "returned", checkpoint: e.checkpoint, objective: goal });
        } else if (e.kind === "saved") life.emit({ kind: "checkpoint", checkpoint: e.checkpoint, objective: goal });
        else if (e.kind === "solved") life.emit({ kind: "solved", id: e.id, objective: goal });
        else if (e.kind === "ended") {
          life.emit({ kind: "ended", ending: e.ending });
          const detail: LevelEnd = { level: module.id, revision: module.revision, ending: e.ending };
          window.dispatchEvent(new CustomEvent(LEVEL_END_EVENT, { detail }));
        } else if (e.kind === "error") console.error(`The level ${module.id}: ${e.message}`);
      }
      passages.change((waiting) => showing(module, waiting, step.state, enacted, spokenIn.current));
      persist(step.state);
    },
    [beginMoment, life, module, persist, present, putAt, putPlace, relight, restartOthers, say, traversal],
  );

  /** Has the things that glide in the moment drawn where they are now, and takes Elli along on hers. */
  const glide = useCallback(
    (now: Staging) => {
      for (const [id, at] of Object.entries(glidingIn(module, stateRef.current.world, now))) glides.set(id, at);
      traversal.carried = carriedIn(module, stateRef.current.world, now);
      traversal.holds = holdingIn(module, stateRef.current.world, now, ELLI, feetNow().y);
    },
    [module, traversal],
  );
  // Back where the world has them only as that is drawn, so that nothing jumps for a frame.
  useLayoutEffect(() => {
    if (!acted) glides.clear();
  }, [acted]);

  /**
   * The staged moment `dt` seconds on, its companions already there. As it ends, everything it was
   * staged for happens at once, saved with it, and Elli is given back.
   */
  const onStaged = useCallback(
    (dt: number) => {
      const now = moment.current;
      if (!now) return;
      const next = play(module, shownNow(), company.current, now.staging, dt, bodiesNow(), traversal.sets?.done === false);
      company.current = next.company;
      if (next.staging.beat !== now.staging.beat && !next.over) showBeat(next.staging);
      now.staging = next.staging;
      if (!next.over) glide(now.staging);
      traversal.water = waterIn(module, now.staging);
      // Its lines keep the moment's time, so a pause keeps them too.
      const text = next.say.at(-1);
      if (text !== undefined) now.line = { key: showLine(text, false), left: LINE_MS };
      else if (now.line && (now.line.left -= dt * 1000) <= 0) {
        clearLine(now.line.key);
        now.line = null;
      }
      if (!next.over) return;
      moment.current = null;
      if (now.line) clearLine(now.line.key, now.line.left);
      company.current = settle(module, shownNow(), company.current);
      played.current = true;
      apply(commitStaged(module, stateRef.current, now.held, standsOf(module, company.current)));
      played.current = false;
      setStaged(false);
      showBeat(null);
      // Under a failure the water that took her stays closed over her, until she is put back.
      if (!showingRef.current) traversal.water = null;
      life.emit({ kind: "release", why: "moment" });
    },
    [apply, bodiesNow, clearLine, glide, life, module, showBeat, showLine, shownNow, traversal],
  );

  /** Everyone whose water runs now, companions and Elli, for what draws it. */
  const melts = useCallback((): Melts[] => {
    const all = company.current.walkers.flatMap((w): Melts[] => (w.melt ? [{ id: w.id, from: { x: w.x, y: w.y, z: w.z }, water: waterOf(w.clear, w.melt)! }] : []));
    return traversal.water?.to ? [...all, { id: "elli", from: feetNow(), water: traversal.water }] : all;
  }, [traversal]);

  /** Takes a step of the reading, and does what it asks: keeps a page seen, puts the book back, and gives Elli back with what the book's end does. */
  const takeReading = useCallback(
    (step: ReadingStep) => {
      const was = reading.current;
      if (!was) return;
      const r = step.reading;
      reading.current = r;
      const lies = stateRef.current.world.objects[was.book]!;
      const place = lies.place as Place;
      const feet = feetNow();
      const opens = r?.phase === "opening" || r?.phase === "reading";
      // She turns with the open book so that it is seen she reads, and back to its place once it is shut.
      if (opens && !traversal.read) {
        const p = playerState.position;
        const camera = cameraAt(p).position;
        traversal.read = readingWay({ x: camera.x - p.x, z: camera.z - p.z }, playerState.yaw);
      } else if (!opens && traversal.read) {
        traversal.read = null;
        traversal.approach = approach(feet, place, null);
      }
      for (const e of step.events) {
        if (e.kind === "seen") {
          const next = seePage(module, stateRef.current, e.passage);
          if (next === stateRef.current) continue;
          stateRef.current = next;
          setState(next);
          persist(next);
        } else if (e.kind === "put") {
          reachBook(traversal, "put", place, lies.yaw, feet);
          traversal.pending = () => {
            if (reading.current) reading.current = putBack(reading.current);
          };
        }
      }
      showPage();
      if (r) return;
      apply(finishBook(module, stateRef.current, was.book, feetPlace(module, locationRef.current), standsOf(module, company.current)));
      life.emit({ kind: "release", why: "reading" });
    },
    [apply, cameraAt, life, module, persist, showPage, traversal],
  );
  /** The reading `dt` seconds on. */
  const onReading = useCallback(
    (dt: number) => {
      const r = reading.current;
      if (r) takeReading(stepReading(r, dt, { seconds: planOf(r).seconds, push: traversal.push, reaching: busy(traversal.gesture) }));
    },
    [planOf, takeReading, traversal],
  );
  const onCloseBook = useCallback(() => {
    if (reading.current) takeReading({ reading: closeBook(reading.current), events: [] });
  }, [takeReading]);

  // In water too deep to stand in with her hands full, she lets go: the thing goes back to where she
  // picked it up, and she swims with empty hands. Not while a failure shows or she is being put back.
  useLayoutEffect(() => {
    letGoNow.current = () => {
      if (showingRef.current || moment.current || performance.now() < holdUntil.current) return;
      apply(letGo(module, stateRef.current));
    };
  }, [apply, module]);

  /** Begins play: Elli on the checkpoint, unless ?start has placed her for a check, and the objective told before any second counts. */
  const begin = useCallback(
    (s: LevelState, how: "new" | "resumed", place: Place | null = null) => {
      if (!place) putAt(s.checkpoint);
      restartOthers(s.checkpoint, place ?? putPlace(s.checkpoint));
      life.emit({ kind: "begin", how, checkpoint: s.checkpoint, objective: objective(module, s), ending: s.world.ending });
    },
    [life, module, putAt, putPlace, restartOthers],
  );

  // A dead end's close view, as through Elli's eyes, from the moment the view comes close until her
  // eyes open again at the checkpoint. The camera eases into it and back out.
  const closeUp = shown !== null && shown.timeline.phases.some((p) => p.phase === "look") && ["look", "close", "dark", "open"].includes(shown.phase);
  useEffect(() => {
    closeView.current.weight = closeUp ? 1 : 0;
  }, [closeUp]);

  // The playthrough begins or resumes. Progress that can't be kept is said.
  // Once, though development's strict mode runs effects twice.
  const begun = useRef(false);
  useEffect(() => {
    if (begun.current) return clearTimers;
    begun.current = true;
    const [x = NaN, z = NaN] = (params.get("start") ?? "").split(",").filter(Boolean).map(Number);
    begin(start, opened.how, Number.isFinite(x) && Number.isFinite(z) ? { location: locationAt(module.locations, { x, z }) ?? locationRef.current, x, z } : null);
    if (!opened.writable || opened.written?.ok === false) {
      unsavedRef.current = true;
      setUnsaved(true);
    }
    return clearTimers;
    // Once, for the playthrough the page opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // It says so on a resume, once there is something to see.
  useEffect(() => {
    if (met && opened.how === "resumed" && start.world.ending === null) say("@resumed", false);
    // Only as the player first sees the world.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [met]);

  // The note that progress isn't being kept stays a while each time it starts, once nothing covers it:
  // it isn't said again while writes go on failing.
  useEffect(() => {
    if (!unsaved || paused) return;
    const timer = window.setTimeout(() => setUnsaved(false), NOTE_MS);
    return () => window.clearTimeout(timer);
  }, [unsaved, paused]);

  // Interact, once a press: a key or a touch held down acts once, until it is let go. It acts on what
  // the prompt shows, asked again as the key or the touch button goes down from where Elli stands and
  // the way she faces, and on nothing while she is being put back, hangs or climbs, or still reaches
  // for what she last acted on. Then she turns to it, steps closer if it is beyond her hands and the
  // step is safe, and reaches, squatting for what is low. What she does takes effect as her hand
  // arrives, asked again of the world as it is then: until then nothing has changed hands, so the
  // prompt, what is drawn and what is kept agree, and a failure or a restore before then drops it.
  // An action that fails fails as her hand arrives, as giving the lamp away does; one that does
  // nothing says so at once, without a reach. With nothing to act on and something in her hands, as
  // in water or at an edge, she keeps it and shows why. While she reads, it brings up the rest of the
  // page, turns it, and closes the book.
  const gate = useMemo(createPressGate, []);
  const act = useCallback((beside = false): void => {
    if (pausedRef.current || loading(life.watch) || showingRef.current || moment.current || performance.now() < holdUntil.current) return;
    if (reading.current) return takeReading(pressReading(reading.current));
    const mode = traversal.state.mode.kind;
    if (mode === "hang" || mode === "climb" || busy(traversal.gesture)) return;
    const at = feetPlace(module, locationRef.current);
    const feet = { x: at.x, y: at.y ?? 0, z: at.z };
    const facing = facingNow(module, locationRef.current, at);
    const o = offerAt(module, seen(stateRef.current), at, { facing, current: offerRef.current?.id ?? null, withheld, standing: mode === "ground", laid: laid.current, swimming: mode === "swim" || mode === "dive", sweeps: sweeps.current, stands: standsOf(module, company.current) });
    if (!o?.place) {
      if (stateRef.current.world.carrying !== null) traversal.gesture = hesitate(traversal.gesture, "keep", { x: feet.x + facing.x * sized(PUT_AHEAD), y: feet.y, z: feet.z + facing.z * sized(PUT_AHEAD) });
      return;
    }
    setHasActed(true);
    // The step towards it crosses the world as it stood when she reached, so opening a door never
    // walks her through it: she crosses a sill only by moving.
    const before = worldTerrain(module, seen(stateRef.current).world);
    const safe = (p: { x: number; y: number; z: number }) => hazardAt(module, stateRef.current, p) === null && sweptBy(module, stateRef.current, p, sweeps.current) === null;
    const alongX = movementView(shotAt(module, locationRef.current, feet)) === "side";
    if (o.kind === "read") {
      hasRead.current = true;
      setPassed(false);
      const book = bookOf(module, o.object!);
      // She stops for a book, so only with her feet on the ground.
      if (!book || !standsNow(traversal)) return;
      reading.current = openBook(book, stateRef.current, setBook(book.object));
      analytics?.tell("acted", { act: o.id });
      laid.current = null;
      life.emit({ kind: "hold", why: "reading" });
      showPage();
      reachBook(traversal, "take", o.place, stateRef.current.world.objects[book.object]!.yaw, feet);
      traversal.pending = () => {
        if (reading.current) reading.current = taken(reading.current);
      };
      traversal.approach = approach(feet, o.place, stepToward(module, before, feet, o.place, safe, alongX));
      return;
    }
    // A jump for what is over her: she steps under it and jumps, and holding on does the rest.
    if (o.kind === "level" && module.interactions?.find((i) => i.id === o.id)?.jumps) {
      if (!standsNow(traversal)) return;
      // All the way under it, and up onto what she is to jump from, unless something she must keep out of lies between.
      const far = groundDistance(feet, o.place);
      const clear = [0.25, 0.5, 0.75, 1].every((k) => safe({ x: feet.x + (o.place!.x - feet.x) * k, y: feet.y, z: feet.z + (o.place!.z - feet.z) * k }));
      traversal.approach = { ...approach(feet, o.place, clear ? { x: o.place.x, z: o.place.z } : null), left: APPROACH_S + far / paced(STEP_SPEED) };
      traversal.leaping = { to: { x: o.place.x, z: o.place.z }, at: -1 };
      analytics?.tell("acted", { act: o.id });
      return;
    }
    // Up onto something first, or where she stands for it, from further off: she walks there, and the press counts once she has.
    const { onto, stands } = (mode === "ground" && o.kind === "level" && module.interactions?.find((i) => i.id === o.id)) || {};
    const ground = groundOf(module, seen(stateRef.current), inPlay.height);
    const way = onto ? wayUpTo(onto, ground, feet, safe) : stands && !beside ? wayToStand(stands, ground, feet, safe) : null;
    if (way?.length) {
      const going = beside ? null : setOff(way, feet, null);
      if (going) traversal.comes = { going, then: () => act(true) };
      return;
    }
    const put = o.kind === "put" ? o.place : undefined;
    const step = interact(module, stateRef.current, o.id, at, put, standsOf(module, company.current), sweeps.current);
    if (step.events.some((e) => e.kind === "ignored" || e.kind === "error")) {
      apply(step);
      return;
    }
    // What a moment has her take hold of with somebody she walks up to, and reaches for once she is there.
    const stages = step.events.find((e) => e.kind === "staged");
    if (stages && mode === "ground" && module.moments?.find((m) => m.id === stages.staged.moment)?.beats[0]?.holds?.elli) {
      analytics?.tell("acted", { act: o.id });
      return apply(step);
    }
    // What changes hands is told from the world she will see: a failure's, not the checkpoint's it restores.
    const world = stateRef.current.world;
    const handed = basketHanded(module, world, worldShown(world, step));
    const hands = handed?.hands ?? handover(world, worldShown(world, step), reachPoint(o.place), feet);
    const point = handed?.at ?? (hands?.way === "give" ? hands.thing : reachPoint(o.place));
    // With her whole body where the level says so: struck with what she carries, or taken hold of with empty hands.
    const how = o.kind === "level" ? module.interactions?.find((i) => i.id === o.id)?.gesture : undefined;
    const carried = module.objects?.find((x) => x.id === world.carrying);
    // Nor with a basket on her arm, where that needs both of them free.
    const works = how !== undefined && mode === "ground" && (how === "strike" || !carried) && !(traversal.basket && (how === "hem" || how === "hoist"));
    let hop: Hop | null = null;
    if (works) {
      const target = module.objects?.find((x) => x.id === o.object);
      const swept = module.sweeps?.find((x) => x.id === o.sweep);
      const top = target ? topOf(target, world.objects[target.id]!.state) : swept ? gripOf(swept, groundDistance(swept.root, o.place)) : 0;
      traversal.gesture = workFor(how, { x: o.place.x, y: (o.place.y ?? 0) + top, z: o.place.z }, carried && how === "strike" ? toolOf(carried, world.objects[carried.id]!.state) : null, hands);
      const bite = module.interactions?.find((i) => i.id === o.id)?.bite;
      if (bite) traversal.gesture = { ...traversal.gesture, bite };
      const calls = how === "beckon" ? beckoned(world, worldShown(world, step), standsOf(module, company.current), module.interactions?.find((i) => i.id === o.id)?.calls) : null;
      if (calls) traversal.gesture = { ...traversal.gesture, at: { x: calls.x, y: traversal.gesture.at.y, z: calls.z } };
      const hoists = how === "hoist" ? hoistedAt(module, world, traversal.gesture.at) : null;
      if (hoists !== null) traversal.gesture = { ...traversal.gesture, hoists, ...(!goesUp(module, world, hoists, worldShown(world, step), stages?.staged) && { sinks: true }) };
      // Up onto what she needs under her first, and then to work.
      hop = onto ? upTo(onto, feet, o.place, sized(WORK_ARM[how] ?? 0)) : null;
      if (hop) traversal.gesture = { ...traversal.gesture, t: -ONTO.s - ONTO.lands };
    } else {
      const { stays } = (o.kind === "level" && module.interactions?.find((i) => i.id === o.id)) || {};
      traversal.gesture = { ...reachFor(point, mode === "ground" ? feet : null, hands), ...(stays !== undefined && { stays }) };
    }
    gripped.current = o.sweep ?? null;
    traversal.pending = () => {
      const now = interact(module, stateRef.current, o.id, at, put, standsOf(module, company.current), sweeps.current);
      if (now.events.some((e) => e.kind === "ignored" || e.kind === "error")) dropReach(traversal);
      else analytics?.tell("acted", { act: o.id });
      if (o.prompt === PUT_TO_READ) laid.current = o.object ?? null;
      apply(now);
    };
    if (hop) {
      traversal.hop = hop;
      traversal.approach = null;
      return;
    }
    if (mode !== "ground") return;
    // All the way up to what a hand has to be right at, and only then the reach. With no clear way there, or somebody in it, she keeps what she has.
    const place = o.place;
    const beyond = (from: { x: number; z: number }) => groundDistance(from, place) > sized(ARM) + STEP_MAX;
    if (o.kind === "level" && module.interactions?.find((i) => i.id === o.id)?.walksUp && beyond(feet)) {
      const near = walkToward(module, before, feet, place, safe, alongX);
      const does = traversal.pending;
      if (!near) {
        dropReach(traversal);
        traversal.gesture = hesitate(null, "keep", reachPoint(place));
        return;
      }
      const up = walkUp(feet, place, near);
      traversal.pending = () => (beyond(feetPlace(module, locationRef.current)) ? dropReach(traversal) : does());
      traversal.gesture = { ...traversal.gesture, t: -up.before };
      traversal.approach = up.approach;
      return;
    }
    // Work she puts her weight to has her come nearer, where there is room.
    const arm = works ? WORK_ARM[how] : handed ? SETS.arm : undefined;
    const nearer = arm === undefined ? null : stepToward(module, before, feet, o.place, safe, alongX, sized(arm));
    // To show somebody something, or wave them in, she keeps off a little.
    const off = works && !nearer && (how === "hem" || how === "beckon");
    const to = o.kind === "put" || off ? null : (nearer ?? stepToward(module, before, feet, o.place, safe, alongX));
    traversal.approach = approach(feet, off && traversal.gesture?.kind === "work" ? traversal.gesture.at : o.place, to);
  }, [apply, life, module, setBook, showPage, takeReading, traversal, seen, withheld]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || pausedRef.current) return;
      setInput("keys");
      // Space on a button the keyboard focused presses the button, and doesn't make Elli jump too.
      if (!elliTakes(true, e)) return;
      if (e.code === "KeyE" && !e.repeat && gate.down("KeyE")) act();
      if (e.code === "Space" && !e.repeat) presses.jump = true;
    };
    const onUp = (e: KeyboardEvent) => gate.up(e.code);
    const onBlur = () => gate.clear();
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [act, gate]);

  const onOffer = useCallback((o: Offer | null) => {
    offerRef.current = o;
    if (o?.kind !== "read") laid.current = null;
    // Putting down what she carries is offered anywhere, so it says nothing.
    if (o && o.kind !== "put") analytics?.offered(o.id);
    setOffer(o);
  }, []);
  // The way to a book was offered, and she has gone on without it.
  useEffect(() => {
    if (hasRead.current) return;
    if (offer?.kind === "read") {
      byBook.current = true;
      return;
    }
    if (!byBook.current) return;
    const timer = window.setTimeout(() => {
      byBook.current = false;
      if (!hasRead.current) setPassed(true);
    }, PASSED_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [offer]);
  useEffect(() => {
    if (!passed) return;
    const timer = window.setTimeout(() => setPassed(false), GLOWS_MS);
    return () => window.clearTimeout(timer);
  }, [passed]);
  const onLineTurned = useCallback(() => setTranslated(true), []);
  // Where Elli looks: at what Interact would act on, or a glance at something she sees.
  const [look, setLook] = useState<LookTarget | null>(null);
  const onReach = useCallback((id: Id) => apply(reach(module, stateRef.current, id)), [apply, module]);
  /**
   * Elli reached an area where something happens. A moment it stages waits until she stands, so it
   * never holds her in the air, but for one that asks for her to hang there: she goes on hanging.
   */
  const onArrive = useCallback(
    (id: Id, at: Place) => {
      if (showingRef.current || moment.current) return;
      const def = module.arrivals?.find((a) => a.id === id);
      // Its time is up, but her hand is on its way already: what she does comes first.
      if (def?.after !== undefined && traversal.pending) return;
      const step = arrive(module, stateRef.current, id, at, standsOf(module, company.current));
      const hangs = def?.hangs !== undefined;
      if (step.events.some((e) => e.kind === "staged") && !hangs && !standsNow(traversal)) return;
      if (!step.events.some((e) => e.kind === "ignored" || e.kind === "error")) analytics?.tell("arrived", { arrival: id });
      apply(step);
    },
    [apply, module, traversal],
  );
  const onFail = useCallback(
    (by: string, text: FailText, as: FailureKind, stage?: Id) => {
      if (showingRef.current || moment.current) return;
      if (stage !== undefined) {
        apply(failStaged(stateRef.current, by, text, stage, feetPlace(module, locationRef.current), as));
        return;
      }
      const encounter = encounterAt(module, feetPlace(module, locationRef.current));
      apply(failAttempt(stateRef.current, by, text, { as, encounter, module }));
    },
    [apply, module],
  );
  const onEnter = useCallback((encounter: Id) => life.emit({ kind: "entered", encounter }), [life]);
  /** A watcher that only shows it saw Elli, somewhere safe to try a rule: its line, as a plain one. */
  const onSeen = useCallback((_by: Id, text: TextKey) => say(text, false), [say]);
  /** Elli walked into another location, as through a doorway: half a metre past its edge, once. */
  const onWalked = useCallback(
    (id: Id) => {
      const from = locationRef.current;
      toLocation(id);
      life.emit({ kind: "moved", from, to: id });
    },
    [life, toLocation],
  );

  /**
   * A model the level loads couldn't be. A room that needs it closes: its doors are held shut and
   * offer nothing, and if Elli is in it or about to be put there, as on a resume inside, she is put
   * outside its first door instead, before the first frame shows her. The save is untouched.
   */
  const onModelFailed = useCallback(
    (url: string) => {
      for (const ref of module.locations.flatMap((l) => l.needs ?? [])) if (madeId(ref) === null && assetUrl(ref) === url) failedModels.current.add(ref);
      const next = closedRooms(module, failedModels.current);
      if (next.size === closedRef.current.size) return;
      closedRef.current = next;
      setClosed(next);
      const p = playerState.teleport ?? playerState.position;
      const room = closedRoomAt(module, { x: p.x, z: p.z }, next);
      const out = room && outsideOf(module, room.id);
      if (!out) return;
      console.warn(`The room ${room.id} can't be entered, as a model it needs couldn't be loaded: Elli is put outside its door.`);
      playerState.teleport = { x: out.x, z: out.z, y: out.y };
      holdUntil.current = performance.now() + RESTORE_HOLD_MS;
      toLocation(out.location);
      restartOthers(stateRef.current.checkpoint, out);
    },
    [module, restartOthers, toLocation],
  );

  /** An explicit new playthrough, from the ending or the menu: saved at once, and begun afresh. */
  const again = () => {
    const local = playerTimeOfDay();
    let next = newPlaythrough(store, module, choices, record.current, new Date(), writable.current, local);
    // ?vary that no longer fits the level, as from an old address, gives way to its defaults.
    if (!next.ok && Object.keys(choices).length > 0) {
      console.warn(`${next.message} The new playthrough uses the level's defaults.`);
      next = newPlaythrough(store, module, {}, record.current, new Date(), writable.current, local);
    }
    if (!next.ok) return console.error(next.message);
    if (!next.written.ok) console.warn(next.written.message);
    noteWrite(next.written.ok, true);
    clearTimers();
    showingRef.current = false;
    failing.current = null;
    setShown(null);
    closeView.current = { weight: 0, seat: 0 };
    record.current = next.record;
    if (next.written.ok) written.current = next.record;
    setLine(null);
    passages.clear();
    setMenu(null);
    stateRef.current = next.state;
    setState(next.state);
    relight(next.state);
    begin(next.state, "new");
  };
  /** Back to the last checkpoint, chosen from the menu, as when a step can't be won from where Elli stands. */
  const backToCheckpoint = () => {
    setMenu(null);
    apply(returnToCheckpoint(stateRef.current));
  };

  // Esc and P, in layers: they close the passage shown, then open the menu, and in the menu go back a
  // step or resume. Leaving fullscreen, which Esc does there, opens the menu too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isMenuKey(e, isTyping(e.target), isFullscreen())) return;
      const action = escapeAction({ gallery: false, moving: showingRef.current, menu, overlay: overlays.open });
      if (action === "none") return;
      e.preventDefault();
      if (action === "close-overlay") overlays.closeNewest();
      else if (action === "resume") setMenu(null);
      else backToList();
    };
    const onFullscreen = () => {
      const on = isFullscreen();
      setFullscreen(on);
      if (!on) setMenu((m) => m ?? "list");
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [menu, backToList]);
  const toggleFullscreen = () => {
    const change = isFullscreen() ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch((e: unknown) => console.error("Could not change fullscreen", e));
  };
  // It may have been turned between the level's first being worked out and its being drawn, and while a
  // level loads a phone may not draw again for seconds.
  useLayoutEffect(() => setUpright(isUpright(open)), [open]);
  // Turned back in the middle of play, a phone finds the menu open, so that play waits for the player's
  // thumbs, as it does after another app. Held upright from the start, it goes straight on.
  useEffect(() => {
    const onTurn = () => {
      const now = isUpright(open);
      // As they were before the turn: drawing changes them.
      const inPlay = asksRef.current && metRef.current;
      // Drawn with the turn itself, before loading takes the page's time again, and both at once, so that
      // play isn't let go between the question and the menu.
      flushSync(() => {
        setUpright(now);
        if (!now && inPlay && stateRef.current.world.ending === null) setMenu((m) => m ?? "list");
      });
    };
    return watchTurn(onTurn);
  }, [open]);

  // Loading isn't play, though the playthrough has begun: nothing in it goes on before anybody sees it.
  useEffect(() => {
    life.emit(open ? { kind: "release", why: "loading" } : { kind: "hold", why: "loading" });
  }, [life, open]);

  // The menu holds play while it is open, and so does the question to turn the phone.
  useEffect(() => {
    life.emit(paused ? { kind: "hold", why: "menu" } : { kind: "release", why: "menu" });
  }, [life, paused]);

  // A hidden page, as when a phone switches to another app, holds play, keeps the save and opens the
  // menu, so play waits for the player on return. A page hidden in the back-forward cache comes back
  // the same way. Hidden is the last moment a phone reliably gives, and the save has been written at
  // each change already; this writes nothing unless something is still unwritten.
  useEffect(() => {
    const keep = () => persist(stateRef.current);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        life.emit({ kind: "hold", why: "hidden" });
        keep();
        // A phone that is asked to be turned waits already, and is asked again on return.
        if (stateRef.current.world.ending === null && !asksRef.current) setMenu((m) => m ?? "list");
      } else life.emit({ kind: "release", why: "hidden" });
    };
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted && document.visibilityState === "visible") life.emit({ kind: "release", why: "hidden" });
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", keep);
    window.addEventListener("pageshow", onShow);
    document.addEventListener("freeze", keep);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", keep);
      window.removeEventListener("pageshow", onShow);
      document.removeEventListener("freeze", keep);
    };
  }, [life, persist]);

  // Frames count from when the level is there to be seen, and not while the picture stands still.
  const sampledAt = useCallback(() => (metRef.current && !pausedRef.current && document.visibilityState === "visible" && analytics?.answer === "yes" ? locationRef.current : null), []);
  const onSample = useCallback((sample: FrameSample) => analytics?.tell("frames", sample), []);

  const chooseLanguage = (m: ModeId) => {
    setLanguage(m);
    keepLanguage(store, m);
    window.history.replaceState(window.history.state, "", spokenAddress(m, window.location));
  };
  const chooseQuotes = (q: QuotesId) => {
    setQuotes(q);
    keepQuotes(store, q);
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
      get hands() {
        return { held: playerState.held, yaw: playerState.yaw, gesture: traversal.gesture, pending: traversal.pending !== null, approach: traversal.approach, look };
      },
      get traversal() {
        return traversal.state;
      },
      get language() {
        return languageRef.current;
      },
      get quotes() {
        return quotesRef.current;
      },
      get passages() {
        return experienced(module, stateRef.current).map((p) => p.id);
      },
      get objective() {
        return objective(module, stateRef.current);
      },
      get lifecycle() {
        return { watch: life.watch, log: life.log, running: running(life.watch) };
      },
      get save() {
        return { record: record.current, written: written.current, writable: writable.current, unsaved: unsavedRef.current };
      },
      get showing() {
        return showingRef.current;
      },
      get timings() {
        return timings.current;
      },
      get movers() {
        const r = rounds.current;
        const spots = roundsAt(module, r);
        const eyes = Object.fromEntries((module.movers ?? []).filter((m) => m.eyes).map((m) => [m.id, eyesOpen(m, r.seconds)]));
        // How long each has stood waiting for its way to clear, in seconds.
        const waiting = Object.fromEntries(Object.entries(r.going).map(([id, g]) => [id, g.waited]));
        return { restart: r.restart, seconds: r.seconds, spots, eyes, waiting };
      },
      /** Where each sweep is now, for where Elli stands, and how far from its root it can catch her. */
      get sweeps() {
        const now = readSweeps(module, sweeps.current, feetPlace(module, locationRef.current));
        return { seconds: sweeps.current.seconds, now, going: sweeps.current.going, fair: Object.fromEntries((module.sweeps ?? []).map((s) => [s.id, fairFrom(s)])) };
      },
      /** The companions where they stand, in file and still to come in, and the moment being staged. */
      get companions() {
        const c = company.current;
        return { walkers: c.walkers.map(({ id, x, y, z, yaw, speed, doing, shown: s, hurries }) => ({ id, x, y, z, yaw, speed, doing, shown: s, hurries })), file: c.file, coming: c.coming.map((x) => x.id) };
      },
      get moment() {
        return moment.current && { ...moment.current.staging, by: moment.current.held.by };
      },
      /** The book being read, and what the screen shows of it. */
      get reading() {
        return reading.current && { ...reading.current, shown: { ...shownOf(reading.current), up: words.get() }, seconds: planOf(reading.current).seconds };
      },
      get shot() {
        const p = playerState.position;
        const feet = { x: p.x, y: p.y - inPlay.center, z: p.z };
        const shot = shotAt(module, locationRef.current, feet);
        return { ...shot, movement: movementView(shot), band: bandOf(shot), held: traversal.held, camera: shotPose(shot, p) };
      },
      get light() {
        return lightingRef.current;
      },
      /** The share each time of day has in the light now: two or three while one turns into another. */
      get day() {
        return { ...daylight.current.shares };
      },
      /** How dense the fog is now, which eases as the light does: 0 once a test level's switch has cleared it. */
      get fog() {
        return live.fogDensity;
      },
      /** The light sources shining now, where Elli stands, with each one's room's index or -1 outside. */
      get sources() {
        return shiningAt(module, drawnNow(), dayNow(), feetNow());
      },
      /** Each light source's share of its strength now, by id, as what glows with it shows it. */
      get glows() {
        return glowShares(module, drawnNow(), dayNow());
      },
      /** Each room: whether it has existing light, the best light the player could get in it, and why. */
      get rooms() {
        return roomsLit(module, drawnNow(), lightingRef.current.time);
      },
      get faded() {
        return fadedShapes();
      },
      get concealment() {
        return concealedNow();
      },
      get hidden() {
        return hiddenShapes();
      },
      get doors() {
        return doorStates(module, stateRef.current, closedRef.current);
      },
      get closed() {
        return [...closedRef.current];
      },
      get guidance() {
        const g = guidance.state;
        const timing = timingOf(module);
        return { ...g, due: g.step === null ? null : dueAt(g, timing), timing, log: guidance.log };
      },
      /** Moves the active clock on by `seconds`, as that much play would, for checks of guidance: only while play runs. */
      advance(seconds: number) {
        life.tick(seconds);
        return life.watch.active;
      },
      get render() {
        const gl = glRef.current;
        if (!gl) return null;
        return { geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, programs: gl.info.programs?.length ?? 0, calls: gl.info.render.calls, triangles: gl.info.render.triangles };
      },
    };
  }, [validation, traversal, module, life, look, guidance, planOf, words]);
  // What the objects show: the playthrough's world, or a failure's or a staged moment's for a moment, with closed rooms' doors held shut.
  // A book she reads is drawn in her hands, though it still lies where it lay for everything else.
  const resting = heldShut(module, shown?.world ?? acted ?? state.world, closed);
  const inHand = page?.inHands ? page.book : null;
  const openNow = page !== null && (page.phase === "opening" || page.phase === "reading");
  // What she hangs from may give under her, and what goes with it, for as long as she holds on.
  const objectsWorld = useMemo(() => givingWay(module, withBook(resting, inHand, openNow), pose.hangs), [module, resting, inHand, openNow, pose.hangs]);
  // The basket on her arm, as the world on show has it, so that a beat or an outcome fills it.
  const { object: basket, state: basketState } = basketNow(module, objectsWorld) ?? {};
  useLayoutEffect(() => {
    traversal.basket = basket && basketState !== undefined ? hoopOf(basket, basketState) : null;
  }, [traversal, basket, basketState]);

  useEffect(() => {
    document.title = `${plain(t(module.title))} · Vanahalv`;
  }, [module, t]);

  // What Elli turns to look at: what Interact would act on, or a glance.
  const targets = useMemo<LookTarget[]>(() => (look ? [look] : []), [look]);
  const where = module.locations.find((l) => l.id === location)!;
  // A passage just acted out would cover a book, a staged moment or the ending. See passageShow.ts.
  const putBy = page !== null || state.world.ending !== null;
  useEffect(() => passages.hold({ putBy, staged, paused }), [passages, putBy, staged, paused]);
  const freshPassage = putBy || paused || (staged && fresh !== spoken) ? null : ((module.passages ?? []).find((p) => p.id === fresh) ?? null);
  quoted.current = freshPassage !== null && where.view === "side" && pageNow.height <= LOW_SCREEN;
  const pagePassages = page?.passages;
  const pageViews = useMemo(
    () => (spread === null ? [] : (pagePassages ?? []).flatMap((id) => (module.passages ?? []).filter((p) => p.id === id).map((p) => quoteView(p, spread.language, spread.quotes)))),
    [pagePassages, module, spread],
  );
  const turns = page && reading.current && readingPrompt(reading.current);
  // Whether the controls say how to turn a line: only where the level has one that turns for this player.
  const linesTurn = useMemo(() => booksTurn(module, language, quotes), [module, language, quotes]);

  return (
    <>
      <Canvas gl={gpu} shadows="percentage" flat dpr={BENCH?.ratio.now ?? [1, 2]} frameloop="never" camera={{ fov: 36, near: 0.1, far: 400, position: [6, 2, 9] }} className="level-world" data-open={open}>
        <WatchGraphics />
        <LoadModels urls={urls} onFailed={onModelFailed} meanwhile={meanwhile}>
          <GlInfo into={glRef} />
          <DayClock daylight={daylight} settling={shown?.phase === "dark"} onTurned={onTurned} />
          <AtmosphereDriver mode="scene" view={view} target={lightNow} settling={shown?.phase === "dark"} above={module.landscape ? aboveNow : undefined} />
          <Sky mode="scene" />
          <Lights follow={follow} />
          {module.landscape && <LandscapeBackdrop module={module} times={times} day={dayNow} look={lookNow} settling={shown?.phase === "dark"} />}
          {(roomsOf(module).length > 0 || (module.sources?.length ?? 0) > 0) && <RoomLight module={module} state={drawnNow} day={dayNow} settling={shown?.phase === "dark"} />}
          <MoverClock module={module} rounds={rounds} running={() => running(life.watch)} world={() => seen(stateRef.current).world} company={company} />
          {module.sweeps?.length ? <SweepClock module={module} sweeps={sweeps} running={() => running(life.watch)} staging={() => moment.current !== null && staging(life.watch)} state={() => (actedRef.current ? drawnNow() : shownNow())} grip={() => (traversal.pending ? gripped.current : null)} elli={() => ({ hold: traversal.hold, taken: traversal.taken?.now })} /> : null}
          <CompanyClock module={module} company={company} rounds={rounds} state={() => stagedState(module, shownNow(), moment.current?.staging ?? null)} running={() => running(life.watch)} staging={() => moment.current !== null && staging(life.watch)} ground={() => standsNow(traversal)} onStaged={onStaged} />
          <ReadingClock reading={() => reading.current !== null && readingNow(life.watch)} onTick={onReading} />
          <Physics gravity={GRAVITY}>
            <LevelShapes module={module} location={location} world={objectsWorld} />
            <LevelObjects module={module} world={objectsWorld} stands={acted && !shown ? heldShut(module, state.world, closed) : undefined} />
            {!open && <LevelToCome module={module} world={objectsWorld} />}
            <LevelActors module={module} />
            <LevelMovers module={module} rounds={rounds} />
            <LevelSweeps module={module} sweeps={sweeps} />
            {shaken && <Shaking key={shaken.n} module={module} blow={shaken} />}
            <LevelCompanions module={module} company={company} world={objectsWorld} />
            <HandedThings module={module} world={objectsWorld} />
            <Bite module={module} gesture={() => traversal.gesture} />
            <Meltwater module={module} melts={melts} ground={(x, z, near) => groundBelow(traversal.terrain, x, z, near + 0.5)} />
            <ElliPlayer
              view={view}
              active
              paused={ended || paused || shown !== null}
              held={() => moment.current !== null || reading.current !== null || loading(life.watch)}
              targets={targets}
              debug={debug}
              traversal={traversal}
              seat={closeView}
              hidden={closeUp}
              glow
              melts={whoMelts(module).has("elli")}
              basket={basket && basketState !== undefined ? <ObjectBody def={basket} state={basketState} carried /> : undefined}
            />
            {BENCH && <BENCH.Steps />}
          </Physics>
          {shown?.timeline.kind === "dead-end" && !shown.timeline.repeat && shown.world !== null && <DeadEndStone at={shown.at} />}
          {keepsTracks(module) && <LevelTracks module={module} terrain={() => traversal.terrain} />}
          <LevelWatcher
            module={module}
            state={stateRef}
            location={locationRef}
            holdUntil={holdUntil}
            active={!ended && !paused && shown === null}
            running={() => running(life.watch)}
            rounds={rounds}
            sweeps={sweeps}
            onTick={(dt) => life.tick(dt)}
            onLocation={onWalked}
            onReach={onReach}
            onArrive={onArrive}
            onFail={onFail}
            onSeen={onSeen}
            onEnter={onEnter}
            onOffer={onOffer}
            laid={() => laid.current}
            onLook={setLook}
            hands={() => traversal.state.mode.kind !== "hang" && traversal.state.mode.kind !== "climb"}
            standing={() => traversal.state.mode.kind === "ground"}
            landed={() => standsNow(traversal)}
            hanging={() => hangsNow(traversal)}
            stands={() => standsOf(module, company.current)}
            swimming={() => traversal.state.mode.kind === "swim" || traversal.state.mode.kind === "dive"}
            onLight={onLight}
            shown={shown?.world ?? null}
            seen={seen}
            withheld={withheld}
          />
          <LevelGuidance module={module} guidance={guidance} life={life} state={shownNow} location={locationRef} closed={closedRef} rounds={rounds} company={company} />
          <Occlusion module={module} shot={shotNow} world={objectsWorld} rounds={rounds} lost={() => failing.current !== null || moment.current?.held.outcome.fail !== undefined || awayNow() !== null} />
          {module.landscape && <Landscape module={module} look={lookNow} />}
          <Mist follow={follow} indoors={indoorsNow} />
          <Rain />
          <CameraRig mode="scene" view={view} settling={shown?.phase === "dark"} close={closeView} pose={cameraAt} aside={asideNow} jolt={joltNow} />
          <Effects plays={!still} />
          <WorldClock redraw={still} />
          {answer === "yes" && <FrameSamples location={sampledAt} onSample={onSample} />}
          <Opening onOpen={onOpen} coming={() => comes(module)} />
        </LoadModels>
        {showStats && <Stats />}
        {BENCH && <BENCH.Probe />}
      </Canvas>
      {BENCH && <BENCH.Panel />}
      <div ref={underwater} className="level-underwater" />
      {shown && <FailureVeil showing={shown} />}
      {!shown && <div className="level-veil" aria-hidden="true" data-kind="fade" data-phase={dark ? "dark" : "look"} style={{ "--phase-ms": "450ms" } as CSSProperties} />}
      <div ref={covered} data-touch={touch}>
        {touch && open && !ended && !paused && !shown && (
          <TouchControls
            prompt={page ? turns && plain(t(turns)) : offer && !staged ? plain(t(offer.prompt, offer.name)) : null}
            reading={page !== null}
            glows={passed && page === null}
            interactLabel={<Words words={t("@interact")} mode={language} />}
            jumpLabel={<Words words={t("@jump")} mode={language} />}
            lang={MODES[language].tag}
            onInteract={(pointer) => {
              if (gate.down(`touch:${pointer}`)) act();
            }}
            onInteractEnd={(pointer) => (pointer === undefined ? gate.clear() : gate.up(`touch:${pointer}`))}
            onUse={() => setInput("touch")}
          />
        )}
        {state.world.ending !== null && (
          <TaleEnding
            level={module.id}
            ending={state.world.ending}
            title={t(module.title)}
            closing={t(module.endings.find((e) => e.id === state.world.ending)!.text)}
            language={language}
            quotes={quotes}
            onReplay={() => {
              if (onCamp) levelAgain(store, module.id);
              again();
            }}
            onCamp={onCamp}
          />
        )}
        <LevelHud
          language={language}
          prompt={page ? turns && t(turns) : !open || shown || staged ? null : offer ? t(offer.prompt, offer.name) : waiting && t(waiting.prompt)}
          moment={!page && waiting && (offer === null || offer.id === waiting.id) ? (offer ? "now" : "waits") : null}
          reading={page && { full: page.full }}
          input={input}
          hint={(() => {
            const key = controlHint(pose.pose, pose.canDive, input, pose.canClimb, pose.tooDeep, pose.canMove);
            return key && !ended ? t(key) : null;
          })()}
          line={line && !page ? { words: t(line.text, line.name ?? null), failed: line.failed, key: line.key } : null}
          note={unsaved ? t("@save-failed") : null}
          ended={ended}
          sky={where.view === "side"}
          passage={freshPassage && quoteView(freshPassage, language, quotes)}
          onClosePassage={passages.close}
          onMenu={() => setMenu("list")}
          fog={fogSwitch ? { on: fog, onChange: onFog } : null}
        />
        <FirstControls
          active={open && !ended && !paused && !shown && !staged}
          known={known}
          page={page === null ? "none" : page.full && pageViews.some(canTurn) ? "turns" : "plain"}
          books={linesTurn}
          acted={hasActed}
          translated={translated}
          passed={passed}
          offered={offer !== null}
          input={input}
          mode={language}
          onLearnt={(parts) => void keepControls(store, parts)}
        />
        <BookPage shown={page} words={words} views={pageViews} layout={spread?.layout ?? null} room={spread?.room ?? null} plan={reading.current && planOf(reading.current)} mode={language} paused={paused} onClose={onCloseBook} onTurned={onLineTurned} />
      </div>
      {asksToTurn && <TurnPhone mode={language} across={pageNow.width > pageNow.height ? Math.min(window.screen.width, window.screen.height) : undefined} />}
      {asking && open && (
        <AskFirst
          whole={records}
          answer={answer}
          session={analytics?.session}
          language={language}
          onLanguage={chooseLanguage}
          onSettings={() => {
            fromQuestion.current = true;
            setMenu("language");
          }}
          onAnswer={(said) => {
            setRecords(false);
            analytics?.say(said);
          }}
          onClose={() => (records ? setRecords(false) : putOff())}
        />
      )}
      <NoteNews language={language} />
      {menu && (
        <Menu
          title={t(module.title)}
          view={menu}
          dev={false}
          leave={ended ? null : "level"}
          fullscreen={canFullscreen ? fullscreen : null}
          language={language}
          onLanguage={chooseLanguage}
          quotes={quotes}
          onQuotes={chooseQuotes}
          controls={<ControlsCard input={input} mode={language} turns={linesTurn} />}
          readings={module.passages?.length ? <LevelReadings views={experienced(module, state).map((p) => passageView(p, language))} mode={language} /> : undefined}
          onCheckpoint={ended ? undefined : backToCheckpoint}
          onView={(v) => (v === "list" ? backToList() : setMenu(v))}
          onRecords={
            inMenu
              ? () => {
                  setMenu(null);
                  setRecords(true);
                }
              : undefined
          }
          noteAbout={{ level: module.id, ending: state.world.ending, checkpoint: ended ? null : state.checkpoint }}
          onResume={() => setMenu(null)}
          onFullscreen={toggleFullscreen}
          onLeave={again}
          onCamp={onCamp}
          restoreFocus={ended}
        />
      )}
    </>
  );
}

/**
 * The screen over a failure's showing: at a dead end met for the first time or again, eyelids that
 * close and open; for any other failure, or under reduced motion, a dip to dark and back. Silent, and
 * hidden from screen readers, which hear the failure's line instead.
 */
function FailureVeil({ showing }: { showing: Showing }) {
  const { timeline, phase } = showing;
  const ms = timeline.phases.find((p) => p.phase === phase)?.ms ?? 0;
  const lids = timeline.kind === "dead-end" && !timeline.reduced;
  return (
    <div className="level-veil" aria-hidden="true" data-kind={lids ? "lids" : "fade"} data-phase={phase} style={{ "--phase-ms": `${ms}ms` } as CSSProperties}>
      {lids && (
        <>
          <div className="level-lid level-lid-top" />
          <div className="level-lid level-lid-bottom" />
        </>
      )}
    </div>
  );
}

/** How high over where a book lies her hand goes to it: it is flat, so she squats all the way for one on the ground. */
const BOOK_LIFT = 0.05;

/** She reaches for a book where it lies at `place`, turned `yaw` degrees, to take it or to put it back. */
function reachBook(traversal: TraversalSetup, way: "take" | "put", place: Place, yaw: number, feet: Vec3): void {
  const thing = { x: place.x, y: place.y ?? 0, z: place.z };
  const hands: Handover = { way, thing, yaw: (yaw * Math.PI) / 180 };
  traversal.gesture = reachFor({ ...thing, y: thing.y + BOOK_LIFT }, feet, hands);
}

/** Whether Elli has her feet on the ground now, not still rising from a jump. */
const standsNow = ({ state }: TraversalSetup): boolean => standingNow(state);

/** What Elli hangs from now, for an arrival that names it, or null. */
const hangsNow = ({ state: { mode } }: TraversalSetup): HangsFrom | null => (mode.kind === "hang" ? { shape: mode.hold.shape, time: mode.time, still: mode.pace === 0 } : null);

/** Keeps the renderer where checks can read what it holds. */
function GlInfo({ into }: { into: MutableRefObject<WebGLRenderer | null> }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    into.current = gl;
  }, [gl, into]);
  return null;
}
