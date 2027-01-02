import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ModeId } from "../lib/language/modes";
import { uiPlain } from "../lib/language/text";
import type { PassageView } from "../lib/level/passages";
import { Original } from "./Original";
import { useOverlay } from "./overlay";
import { screenNow, watchScreen } from "./screen";
import { Ui, Words } from "./Words";

// A passage of the tale the player has just acted out, at the foot of the screen, which play goes on
// over: the original and its reading, or the one the player chose to see, over a dark that comes from nothing at half the screen's height.
// It comes out of a blur and goes back into one by itself, and under reduced motion only fades. Where
// another follows at once, the dark stays and only the words change (../styles.css, .level-quote). What it is and who made its reading is with it in the menu
// (./Passage.tsx).

/** How long one takes to leave, in ms, before the next comes in its place (../styles.css, `quote-out`). */
const LEAVES = 1100;

interface QuoteProps {
  /** The passage to show now, or null. */
  view: PassageView | null;
  mode: ModeId;
  onClose: () => void;
}

export function Quote({ view, mode, onClose }: QuoteProps) {
  // The one on the screen, which stays until it has left.
  const [last, setLast] = useState(view);
  const latest = useRef(view);
  latest.current = view;
  const leaving = last !== null && last.id !== view?.id;
  useEffect(() => {
    if (!leaving) return setLast(latest.current);
    const timer = window.setTimeout(() => setLast(latest.current), LEAVES);
    return () => window.clearTimeout(timer);
  }, [leaving, view?.id]);
  const shown = leaving ? last : view;
  return shown && <Shown view={shown} mode={mode} leaving={leaving} followed={leaving && view !== null} onClose={onClose} />;
}

function Shown({ view, mode, leaving, followed, onClose }: { view: PassageView; mode: ModeId; leaving: boolean; followed: boolean; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  // What else stands at the foot, as what Act does, stands clear above it until it has gone (../styles.css, --foot).
  useLayoutEffect(() => {
    const screen = box.current?.closest<HTMLElement>(".hud")?.parentElement;
    if (!screen) return;
    const measure = () => screen.style.setProperty("--foot", `${Math.round(screenNow().height - box.current!.getBoundingClientRect().top)}px`);
    measure();
    const unwatch = watchScreen(measure);
    return () => {
      unwatch();
      screen.style.removeProperty("--foot");
    };
  }, [view.id, view.original?.lang, view.reading?.lang]);
  return (
    <aside className="level-quote" role="status" data-leaving={leaving} data-followed={followed} aria-label={uiPlain(mode, "reading.new")}>
      {!leaving && <Escapes onClose={onClose} />}
      {/* New with each quote, so that its words come in afresh over a dark that is there already. */}
      <div key={view.id} ref={box} className="level-quote-words">
        {view.original || view.reading ? (
          <>
            {/* The original as written: shown whole, with its spaces and line breaks. */}
            {view.original && (
              <p className="level-quote-original" lang={view.original.lang}>
                <Original text={view.original.text} />
              </p>
            )}
            {/* A reading alone stands where the original would, and as large. */}
            {view.reading && (
              <p className={view.original ? "level-quote-reading" : "level-quote-original"}>
                <Words words={[{ text: view.reading.text, lang: view.reading.lang, fallback: view.reading.fallback }]} mode={mode} />
              </p>
            )}
          </>
        ) : (
          <p className="level-quote-note">
            <Ui k="reading.unavailable" mode={mode} /> {view.ref}. {view.credit}
          </p>
        )}
        {(view.invented || view.noReading) && (
          <p className="level-quote-note">
            {view.noReading && <Ui k="reading.none" mode={mode} />} {view.invented && <Ui k="reading.invented" mode={mode} />}
          </p>
        )}
      </div>
    </aside>
  );
}

/** Esc puts the quote by, before it opens the menu. */
function Escapes({ onClose }: { onClose: () => void }) {
  useOverlay(onClose);
  return null;
}
