import { useEffect, useMemo, useRef } from "react";
import type { Screen } from "../lib/journey/page";
import type { Camp } from "../lib/journey/stars";
import { starsOf } from "../lib/journey/stars";
import type { Path, Telling } from "../lib/journey/paths";
import { lineText } from "../lib/journey/words";
import { MODES, type ModeId } from "../lib/language/modes";
import type { QuotesId } from "../lib/language/quotes";
import { quoteView } from "../lib/level/passages";
import { CampPage } from "./CampPage";
import { DreamStars } from "./DreamStars";
import { MenuButton } from "./Hud";
import { Logo } from "./Logo";
import { Ui, Words } from "./Words";

interface CampHudProps {
  camp: Camp;
  language: ModeId;
  /** How the promised passage shows: the original whose lines turn into its reading, or one of them alone. */
  quotes: QuotesId;
  screen: Screen;
  /** Whether the menu is open. */
  paused: boolean;
  /** Whether the device refused to keep the dream. */
  unsaved: boolean;
  onPath: (path: Path) => void;
  /** Goes to sleep: into the dream's next level. */
  onSleep: (telling: Telling) => void;
  /** Plays a level of the finished dream once more. */
  onAgain: (telling: Telling) => void;
  onMenu: () => void;
}

function Paths({ paths, language, onPath }: { paths: readonly Path[]; language: ModeId; onPath: (path: Path) => void }) {
  return (
    <div className="dream-choices">
      {paths.map((p) => (
        <button key={p.id} type="button" data-path={p.id} onClick={() => onPath(p)}>
          <Words words={lineText(p.name, language)} mode={language} />
        </button>
      ))}
    </div>
  );
}

/** What the camp says and offers over its night sky, for wherever the dream stands. */
export function CampHud({ camp, language, quotes, screen, paused, unsaved, onPath, onSleep, onAgain, onMenu }: CampHudProps) {
  // As one thing gives way to the next, the focus goes there, and a screen reader reads it. Not as the page opens.
  const box = useRef<HTMLElement>(null);
  const before = useRef(camp.show);
  useEffect(() => {
    if (before.current === camp.show) return;
    before.current = camp.show;
    box.current?.focus();
  }, [camp.show]);
  const promise = camp.show === "promise" ? camp.promised.promise : null;
  const view = useMemo(() => promise && quoteView(promise, language, quotes), [promise, language, quotes]);
  const stars = camp.show === "paths" ? null : starsOf(camp.dream);
  const sleep = (telling: Telling, k: string) => (
    <div className="dream-choices">
      <button type="button" className="camp-sleep" onClick={() => onSleep(telling)}>
        <Ui k={k} mode={language} />
      </button>
    </div>
  );
  return (
    <div className="hud" lang={MODES[language].tag}>
      <header className="hud-top">
        <div className="title">
          <Logo />
        </div>
        <div className="toggles">
          <MenuButton onMenu={onMenu} language={language} />
        </div>
      </header>
      <section key={camp.show} ref={box} tabIndex={-1} className="dream camp" data-show={camp.show} aria-labelledby="camp-line">
        <p id="camp-line" className="dream-line">
          <Ui k={camp.show === "between" ? (camp.unfinished ? "camp.unfinished" : camp.last ? "camp.last" : "camp.between") : `camp.${camp.show}`} mode={language} />
        </p>
        {view && <CampPage key={view.id} view={view} screen={screen} mode={language} paused={paused} />}
        {stars && (
          <>
            <DreamStars stars={stars} language={language} named={camp.show !== "over"} />
            <p className="unseen">
              <Ui k="camp.stars" mode={language} values={{ done: String(stars.filter((s) => s.kind === "done" || s.kind === "reached").length), all: String(stars.length) }} />
            </p>
          </>
        )}
        {camp.show === "paths" && <Paths paths={camp.paths} language={language} onPath={onPath} />}
        {camp.show === "promise" && sleep(camp.next, "camp.sleep")}
        {camp.show === "between" && sleep(camp.next, "camp.sleep-again")}
        {camp.show === "over" && (
          <>
            {/* Under the dream's stars, one to each. */}
            <div className="dream-choices camp-again" style={{ gridTemplateColumns: `repeat(${camp.played.length}, 1fr)` }}>
              {camp.played.map((t) => (
                <button key={t.id} type="button" data-again={t.id} onClick={() => onAgain(t)}>
                  <Words words={lineText(t.title, language)} mode={language} />
                </button>
              ))}
            </div>
            <p className="dream-note">
              <Ui k="camp.again" mode={language} />
            </p>
            {camp.paths.length > 0 && (
              <>
                <p className="dream-note">
                  <Ui k="camp.more" mode={language} />
                </p>
                <Paths paths={camp.paths} language={language} onPath={onPath} />
              </>
            )}
          </>
        )}
        {unsaved && (
          <p className="dream-note" role="status">
            <Ui k="@save-failed" mode={language} />
          </p>
        )}
      </section>
      {view && (
        <p className="camp-credit">
          {view.credit}. {view.ref}.
        </p>
      )}
    </div>
  );
}
