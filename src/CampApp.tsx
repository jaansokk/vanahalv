// The camp: where the game opens, and where Elli wakes between the levels of a dream. The player picks
// one of the paths, sees what it promises, and falls asleep into its levels one after another. It needs
// no service and makes no request but for its own files: the paths are in ./lib/journey/paths.ts, and
// the dream is kept on the device. The search walk, which does need the service, is ./App.tsx.

import { Stats } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { analytics, useAnswer } from "./analytics";
import { canFullscreen, useAppLanguage, visitor } from "./installing";
import { offersInstall } from "./lib/app/install";
import { DREAM, live, stepLive } from "./lib/atmosphere";
import { DEFAULT_PLATE } from "./lib/backdrops";
import { isTyping } from "./lib/controls";
import { installAddress, levelAddress, spokenAddress } from "./lib/journey/address";
import { beginDream, leaveDream, playAgain, readKept, type Changed } from "./lib/journey/dream";
import { commit, dreamId } from "./lib/journey/follow";
import type { Path, Telling } from "./lib/journey/paths";
import { campOf, reachedOf, type Reached } from "./lib/journey/stars";
import { lineText } from "./lib/journey/words";
import type { ModeId } from "./lib/language/modes";
import { keepLanguage, keepQuotes, localStore, startLanguage, startQuotes } from "./lib/language/preference";
import type { QuotesId } from "./lib/language/quotes";
import type { LookTarget } from "./lib/look";
import { escapeAction, isMenuKey, type MenuView } from "./lib/menu";
import { MOVE_FADE_MS } from "./lib/move";
import { wantsTouch } from "./lib/touch";
import { leaveFor } from "./lost";
import { AskFirst } from "./ui/AskFirst";
import { CampHud } from "./ui/CampHud";
import { ControlsCard } from "./ui/FirstControls";
import { Menu } from "./ui/Menu";
import { NoteNews } from "./ui/NoteNews";
import { overlays } from "./ui/overlay";
import { useScreen } from "./ui/screen";
import { Words } from "./ui/Words";
import { gpu } from "./world/gpu/renderer";
import { AtmosphereDriver, Lights, Sky } from "./world/Atmosphere";
import { Backdrop } from "./world/Backdrop";
import { CameraRig } from "./world/CameraRig";
import { Effects } from "./world/Effects";
import { ElliPlayer } from "./world/ElliPlayer";
import { Fire } from "./world/Fire";
import { FIRE_POSITION, Forest, Grass, Ground } from "./world/Forest";
import { LANTERN_POSITION, Lantern } from "./world/Lantern";
import { LoadModels } from "./world/LoadModels";
import { Mist } from "./world/Mist";
import { Opening } from "./world/Opening";
import { Camp } from "./world/Props";
import { WatchGraphics } from "./world/WatchGraphics";
import { WorldClock } from "./world/WorldClock";

const params = new URLSearchParams(window.location.search);
const showStats = params.has("stats");
const store = localStore();
const touch = wantsTouch({
  touchPoints: navigator.maxTouchPoints ?? 0,
  coarse: window.matchMedia?.("(pointer: coarse)").matches ?? false,
  param: params.get("touch"),
});
const offersApp = offersInstall(visitor());
const isFullscreen = () => document.fullscreenElement != null;

/** What Elli turns to look at: the lantern and the fire. */
const TARGETS: LookTarget[] = [
  { id: "lantern", position: { x: LANTERN_POSITION[0], y: 0.2, z: LANTERN_POSITION[2] } },
  { id: "fire", position: { x: FIRE_POSITION[0], y: 0.35, z: FIRE_POSITION[2] } },
];

export default function CampApp() {
  const [kept, setKept] = useState(() => readKept(store));
  const [unsaved, setUnsaved] = useState(false);
  const camp = useMemo(() => campOf(kept), [kept]);
  // Whether the world is there to be seen, and the telling Elli is falling asleep into, under the veil.
  const [open, setOpen] = useState(false);
  const onOpen = useCallback(() => setOpen(true), []);
  const [asleep, setAsleep] = useState<Telling | null>(null);
  // The finished tale whose ending is open again, over the camp's sky.
  const [reached, setReached] = useState<Reached | null>(null);
  const [language, setLanguage] = useState<ModeId>(() => startLanguage(params.get("lang"), store, import.meta.env.DEV));
  const [quotes, setQuotes] = useState<QuotesId>(() => startQuotes(params.get("quotes"), store));
  useAppLanguage(language);
  const [menu, setMenu] = useState<MenuView | null>(null);
  const screen = useScreen();
  const [fullscreen, setFullscreen] = useState(() => canFullscreen && isFullscreen());
  // A first-time player is asked before anything is recorded, and anybody can change the answer from the menu.
  const { answer, inMenu, asks, putOff } = useAnswer(open && asleep === null);
  const [records, setRecords] = useState(false);
  const asking = menu === null && (asks || records);
  // The question leads to the language settings, and back from them is the question again.
  const fromQuestion = useRef(false);
  const backToList = useCallback(() => {
    setMenu(fromQuestion.current ? null : "list");
    fromQuestion.current = false;
  }, []);
  useEffect(() => analytics?.open({ screen: "camp", touch, language }, null, () => readKept(store).dream?.id ?? null), []);
  const covered = useRef<HTMLDivElement>(null);
  // Before a closing menu gives the focus back to the page.
  useLayoutEffect(() => {
    if (covered.current) covered.current.inert = menu !== null || asleep !== null || asking;
  }, [menu, asleep, asking]);
  useEffect(() => stepLive(live, DREAM, 1), []);

  const change = (changed: Changed) => {
    const { written } = commit(store, changed);
    setKept(changed.kept);
    setUnsaved(!written);
  };
  const onPath = (path: Path) => change(beginDream(kept, path, dreamId()));
  const sleep = (telling: Telling) => setAsleep(telling);
  const onAgain = (telling: Telling) => {
    change(playAgain(kept, telling.id));
    sleep(telling);
  };
  // The level's own page loads once the screen is dark.
  useEffect(() => {
    if (!asleep) return;
    const timer = window.setTimeout(() => leaveFor(levelAddress(asleep.level, window.location)), MOVE_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [asleep]);
  // The browser's Back can bring the page back as it was left, asleep and with an older dream.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setKept(readKept(store));
      setReached(null);
      setAsleep(null);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isMenuKey(e, isTyping(e.target), isFullscreen())) return;
      const action = escapeAction({ gallery: false, moving: asleep !== null, menu, overlay: overlays.open });
      if (action === "none") return;
      e.preventDefault();
      if (action === "close-overlay") overlays.closeNewest();
      else if (action === "resume") setMenu(null);
      else backToList();
    };
    const onFullscreen = () => setFullscreen(isFullscreen());
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [menu, asleep, backToList]);
  const chooseLanguage = (m: ModeId) => {
    setLanguage(m);
    keepLanguage(store, m);
    window.history.replaceState(window.history.state, "", spokenAddress(m, window.location));
  };
  const toggleFullscreen = () => {
    const change = isFullscreen() ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch((e: unknown) => console.error("Could not change fullscreen", e));
  };

  const under = camp.show === "promise" || camp.show === "between";
  return (
    <>
      <Canvas gl={gpu} shadows="percentage" flat dpr={[1, 2]} frameloop="never" camera={{ fov: 36, near: 0.1, far: 400, position: [6, 2, 9] }} className="level-world" data-open={open}>
        <WatchGraphics />
        <LoadModels urls={[]}>
          <AtmosphereDriver mode="dream" view="iso" target={DREAM} settling={false} />
          <Sky mode="dream" />
          <Backdrop mode="dream" plate={DEFAULT_PLATE} time="night" ahead={null} settling={false} />
          <Lights />
          <Physics gravity={[0, -9.81, 0]}>
            <Ground />
            <Forest />
            <Camp />
            <Lantern />
            <ElliPlayer view="iso" active={false} paused={menu !== null} targets={TARGETS} debug={false} />
          </Physics>
          <Grass />
          <Fire />
          <Mist />
          <CameraRig mode="dream" view="iso" settling={!open} />
          <Effects plays={menu === null} />
          <WorldClock redraw={menu !== null} />
          <Opening onOpen={onOpen} />
        </LoadModels>
        {showStats && <Stats />}
      </Canvas>
      <div ref={covered}>
        <CampHud camp={camp} language={language} quotes={quotes} screen={screen} paused={menu !== null} unsaved={unsaved} reached={reached} onPath={onPath} onSleep={sleep} onReached={(id) => setReached(kept.dream && reachedOf(kept.dream, id))} onBack={() => setReached(null)} onAgain={onAgain} onMenu={() => setMenu("list")} />
      </div>
      <NoteNews language={language} />
      {menu && (
        <Menu
          view={menu}
          dev={false}
          leave={under ? "walk" : null}
          fullscreen={canFullscreen ? fullscreen : null}
          language={language}
          onLanguage={chooseLanguage}
          onRecords={
            inMenu
              ? () => {
                  setMenu(null);
                  setRecords(true);
                }
              : undefined
          }
          noteAbout={{ level: reached?.telling.level ?? null, ending: reached?.ending ?? null, checkpoint: null }}
          onApp={offersApp ? () => leaveFor(installAddress(window.location)) : undefined}
          quotes={quotes}
          onQuotes={(q) => {
            setQuotes(q);
            keepQuotes(store, q);
          }}
          controls={<ControlsCard input={touch ? "touch" : "keys"} mode={language} turns />}
          onView={(v) => (v === "list" ? backToList() : setMenu(v))}
          onResume={() => setMenu(null)}
          onFullscreen={toggleFullscreen}
          onLeave={() => {
            setMenu(null);
            setReached(null);
            change(leaveDream(kept));
          }}
          restoreFocus
        />
      )}
      {asking && (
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
      <div className="move" data-on={asleep !== null} style={{ transitionDuration: `${MOVE_FADE_MS}ms` }}>
        {asleep && (
          <p className="dream-title">
            <Words words={lineText(asleep.title, language)} mode={language} />
          </p>
        )}
      </div>
    </>
  );
}
