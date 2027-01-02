import { useEffect, useMemo, useRef } from "react";
import type { Screen } from "../lib/journey/page";
import { starsOf, type Camp, type Reached } from "../lib/journey/stars";
import type { Path, Telling } from "../lib/journey/paths";
import { lineText } from "../lib/journey/words";
import { MODES, type ModeId } from "../lib/language/modes";
import type { QuotesId } from "../lib/language/quotes";
import type { Id } from "../lib/level/contract";
import { quoteView } from "../lib/level/passages";
import { CampPage } from "./CampPage";
import { DreamStars } from "./DreamStars";
import { MenuButton } from "./Hud";
import { Logo } from "./Logo";
import { TaleEnding } from "./TaleEnding";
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
  /** The finished tale whose ending is open again over the sky, or null. */
  reached: Reached | null;
  /** Opens how a finished tale ended. */
  onReached: (telling: Id) => void;
  /** From an ending back to the camp. */
  onBack: () => void;
  /** Plays a finished tale once more. */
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
export function CampHud({ camp, language, quotes, screen, paused, unsaved, reached, onPath, onSleep, onReached, onBack, onAgain, onMenu }: CampHudProps) {
  // As one thing gives way to the next, the focus goes there, and a screen reader reads it. Not as the page opens.
  const box = useRef<HTMLElement>(null);
  const before = useRef(camp.show);
  useEffect(() => {
    if (before.current === camp.show) return;
    before.current = camp.show;
    box.current?.focus();
  }, [camp.show]);
  // Back from an ending, the focus is on what led there.
  const from = useRef<Id | null>(null);
  useEffect(() => {
    if (reached) from.current = reached.telling.id;
    else if (from.current !== null) {
      box.current?.querySelector<HTMLElement>(`[data-again="${from.current}"], [data-reached="${from.current}"]:not([aria-hidden])`)?.focus();
      from.current = null;
    }
  }, [reached]);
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
      {reached && (
        <TaleEnding
          key={reached.telling.id}
          level={reached.telling.level}
          ending={reached.ending}
          title={lineText(reached.telling.title, language)}
          closing={lineText(reached.telling.closings[reached.ending]!, language)}
          language={language}
          quotes={quotes}
          onReplay={() => onAgain(reached.telling)}
          onCamp={onBack}
          atCamp
        />
      )}
      <section key={camp.show} ref={box} hidden={reached !== null} tabIndex={-1} className="dream camp" data-show={camp.show} aria-labelledby="camp-line">
        <p id="camp-line" className="dream-line">
          <Ui k={camp.show === "between" ? (camp.unfinished ? "camp.unfinished" : camp.last ? "camp.last" : "camp.between") : `camp.${camp.show}`} mode={language} />
        </p>
        {view && <CampPage key={view.id} view={view} screen={screen} mode={language} paused={paused} />}
        {stars && (
          <>
            <DreamStars stars={stars} language={language} named={camp.show !== "over"} onReached={onReached} />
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
                <button key={t.id} type="button" data-again={t.id} onClick={() => onReached(t.id)}>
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
