// The camp: where the game opens, and where Elli wakes between the levels of a dream. The player picks
// one of the paths, sees what it promises, and falls asleep into its levels one after another. It needs
// no service and makes no request but for its own files: the paths are in ./lib/journey/paths.ts, and
// the dream is kept on the device. The search walk, which does need the service, is ./App.tsx.

import { Stats } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DREAM, live, stepLive } from "./lib/atmosphere";
import { DEFAULT_PLATE } from "./lib/backdrops";
import { isTyping } from "./lib/controls";
import { levelAddress } from "./lib/journey/address";
import { beginDream, leaveDream, playAgain, readKept, type Changed } from "./lib/journey/dream";
import { commit, dreamId } from "./lib/journey/follow";
import type { Path, Telling } from "./lib/journey/paths";
import { campOf } from "./lib/journey/stars";
import { lineText } from "./lib/journey/words";
import type { ModeId } from "./lib/language/modes";
import { keepLanguage, keepQuotes, localStore, startLanguage, startQuotes } from "./lib/language/preference";
import type { QuotesId } from "./lib/language/quotes";
import type { LookTarget } from "./lib/look";
import { escapeAction, isMenuKey, type MenuView } from "./lib/menu";
import { MOVE_FADE_MS } from "./lib/move";
import { wantsTouch } from "./lib/touch";
import { CampHud } from "./ui/CampHud";
import { ControlsCard } from "./ui/FirstControls";
import { Menu } from "./ui/Menu";
import { overlays } from "./ui/overlay";
import { Words } from "./ui/Words";
import { AtmosphereDriver, Lights, Sky } from "./world/Atmosphere";
import { Backdrop } from "./world/Backdrop";
import { CameraRig } from "./world/CameraRig";
import { Effects } from "./world/Effects";
import { ElliPlayer } from "./world/ElliPlayer";
import { Fire } from "./world/Fire";
import { FIRE_POSITION, Forest, Grass, Ground } from "./world/Forest";
import { LANTERN_POSITION, Lantern } from "./world/Lantern";
import { Mist } from "./world/Mist";
import { Opening } from "./world/Opening";
import { Camp } from "./world/Props";
import { WorldClock } from "./world/WorldClock";

const params = new URLSearchParams(window.location.search);
const showStats = params.has("stats");
const store = localStore();
const touch = wantsTouch({
  touchPoints: navigator.maxTouchPoints ?? 0,
  coarse: window.matchMedia?.("(pointer: coarse)").matches ?? false,
  param: params.get("touch"),
});
const canFullscreen = document.fullscreenEnabled === true;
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
  const [language, setLanguage] = useState<ModeId>(() => startLanguage(params.get("lang"), store, import.meta.env.DEV));
  const [quotes, setQuotes] = useState<QuotesId>(() => startQuotes(params.get("quotes"), store));
  const [menu, setMenu] = useState<MenuView | null>(null);
  const [screen, setScreen] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  useEffect(() => {
    const onResize = () => setScreen({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const [fullscreen, setFullscreen] = useState(() => canFullscreen && isFullscreen());
  const covered = useRef<HTMLDivElement>(null);
  // Before a closing menu gives the focus back to the page.
  useLayoutEffect(() => {
    if (covered.current) covered.current.inert = menu !== null || asleep !== null;
  }, [menu, asleep]);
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
    const timer = window.setTimeout(() => window.location.assign(levelAddress(asleep.level, window.location)), MOVE_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [asleep]);
  // The browser's Back can bring the page back as it was left, asleep and with an older dream.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setKept(readKept(store));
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
      else setMenu("list");
    };
    const onFullscreen = () => setFullscreen(isFullscreen());
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [menu, asleep]);
  const toggleFullscreen = () => {
    const change = isFullscreen() ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch((e: unknown) => console.error("Could not change fullscreen", e));
  };

  const under = camp.show === "promise" || camp.show === "between";
  return (
    <>
      <Canvas shadows="soft" flat dpr={[1, 2]} frameloop={menu !== null ? "never" : "always"} camera={{ fov: 36, near: 0.1, far: 400, position: [6, 2, 9] }} className="level-world" data-open={open}>
        <Suspense fallback={null}>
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
          <Effects />
          <WorldClock redraw={menu !== null} />
          <Opening onOpen={onOpen} />
        </Suspense>
        {showStats && <Stats />}
      </Canvas>
      <div ref={covered}>
        <CampHud camp={camp} language={language} quotes={quotes} screen={screen} paused={menu !== null} unsaved={unsaved} onPath={onPath} onSleep={sleep} onAgain={onAgain} onMenu={() => setMenu("list")} />
      </div>
      {menu && (
        <Menu
          view={menu}
          dev={false}
          leave={under ? "walk" : null}
          fullscreen={canFullscreen ? fullscreen : null}
          language={language}
          onLanguage={(m) => {
            setLanguage(m);
            keepLanguage(store, m);
          }}
          quotes={quotes}
          onQuotes={(q) => {
            setQuotes(q);
            keepQuotes(store, q);
          }}
          controls={<ControlsCard input={touch ? "touch" : "keys"} mode={language} turns />}
          onView={setMenu}
          onResume={() => setMenu(null)}
          onFullscreen={toggleFullscreen}
          onLeave={() => {
            setMenu(null);
            change(leaveDream(kept));
          }}
          restoreFocus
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
