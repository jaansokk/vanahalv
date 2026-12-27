import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { ModeId } from "../lib/language/modes";
import { uiPlain } from "../lib/language/text";
import { pageText, type PassageView } from "../lib/level/passages";
import type { PagePlan, ReadingShown } from "../lib/level/reading";
import { useOverlay } from "./overlay";
import { readingStatus } from "./Passage";
import { puffPictures } from "./smoke";
import { Ui, Words } from "./Words";

// A page of a book Elli reads, over the scene: the words of the passage's reading come up one to three
// at a time, as if out of smoke, with the original beside them as written, and who made the reading,
// whether it is reviewed, its source and its credit at the foot. The words are laid out from the start,
// so nothing moves as they come, and only their opacity, their blur and their smoke's place change, for
// a phone's sake. Under reduced motion they only fade in (../styles.css, .book-page).
//
// A screen reader hears the page whole, once, as it is turned to, and none of the words as they come.

/**
 * How many of a page's groups of words have come up. The words alone listen to it, so a few more of
 * them draw nothing else again, which a phone would feel.
 */
export interface WordsUp {
  get: () => number;
  set: (n: number) => void;
  subscribe: (heard: () => void) => () => void;
}

export function createWordsUp(): WordsUp {
  let up = 0;
  const listeners = new Set<() => void>();
  return {
    get: () => up,
    set: (n) => {
      if (n === up) return;
      up = n;
      for (const heard of listeners) heard();
    },
    subscribe: (heard) => {
      listeners.add(heard);
      return () => listeners.delete(heard);
    },
  };
}

interface BookPageProps {
  /** The page as it is shown, or null while she reads nothing. */
  shown: ReadingShown | null;
  words: WordsUp;
  /** Its passage in the player's language. */
  view: PassageView | null;
  plan: PagePlan | null;
  mode: ModeId;
  /** Whether play is paused, which stops the words where they are. */
  paused: boolean;
  /** Closes the book, as Esc does. */
  onClose: () => void;
}

export function BookPage({ shown, words, view, plan, mode, paused, onClose }: BookPageProps) {
  const open = shown !== null && view !== null && plan !== null && (shown.phase === "reading" || shown.phase === "opening" || shown.phase === "closing");
  const text = view && pageText(view);
  const heard = open && shown.phase === "reading" ? text : null;
  return (
    <>
      {/* The live region stays, so a screen reader hears each page as its text is put in. */}
      <p className="unseen book-heard" role="status" aria-live="polite" >
        {heard && <span lang={heard.lang}>{heard.text}</span>}
        {heard?.fallback && (
          <>
            {" ("}
            <Ui k="lang.untranslated" mode={mode} />)
          </>
        )}
      </p>
      {open && <Page shown={shown} words={words} view={view} plan={plan} mode={mode} paused={paused} onClose={onClose} />}
    </>
  );
}

function Page({ shown, words, view, plan, mode, paused, onClose }: { shown: ReadingShown; words: WordsUp; view: PassageView; plan: PagePlan; mode: ModeId; paused: boolean; onClose: () => void }) {
  useOverlay(onClose);
  const text = pageText(view);
  const status = readingStatus(view, mode);
  const beside = view.reading !== null && view.original !== null;
  // The longer the page, the smaller its words, so that the longest still fits a phone held sideways.
  const length = Math.max(text?.text.length ?? 0, beside ? view.original!.text.length : 0);
  return (
    <section className="book-page" data-phase={shown.phase} data-paused={paused} data-beside={beside} data-long={length > 170 ? "very" : length > 90} aria-label={uiPlain(mode, "reading.book")}>
      <div key={`${shown.passage}:${text?.lang}`} className="book-open">
        <div className="book-text">
          {beside && (
            <p className="book-original" lang={view.original!.lang}>
              {view.original!.text}
            </p>
          )}
          {text && <SmokeWords plan={plan} words={words} hurried={shown.hurried} lang={text.lang} />}
        </div>
        <footer className="book-foot">
          {text?.fallback && <Ui k="lang.untranslated" mode={mode} />}
          {view.invented && <Ui k="reading.invented" mode={mode} />}
          {view.noReading && <Ui k="reading.none" mode={mode} />}
          {status && (
            <span>
              <Words words={status.who} mode={mode} /> <Words words={status.review} mode={mode} />
            </span>
          )}
          <span>
            <Ui k="reading.source" mode={mode} />: {view.ref}
          </span>
          <span>
            <Ui k="reading.credit" mode={mode} />: {view.credit}
          </span>
          {shown.pages > 1 && <Ui k="reading.page" mode={mode} values={{ page: String(shown.page), pages: String(shown.pages) }} />}
        </footer>
      </div>
    </section>
  );
}

/**
 * A word's puffs of smoke: where each starts from, as shares of the word's width and in its letters'
 * size, how large it is against the word, and how much later than the word's first it comes.
 */
const PUFFS = [
  { x: -0.3, y: -0.35, size: 1.1, late: 0 },
  { x: 0.34, y: -0.1, size: 0.95, late: 0.1 },
  { x: 0.02, y: 0.4, size: 1.2, late: 0.05 },
] as const;
/** A puff's own width in the word's letters, before it is stretched over a word (../styles.css, .book-puff). */
const PUFF_WIDE = 4;
/** About how wide a letter is, and how far the smoke reaches past a word at both ends together, in the size of its letters. */
const LETTER_WIDE = 0.47;
const PAST = 1.8;
/** How many times as fast the words still in their smoke come once the player asks for the rest of the page. */
const HURRY = 4;

/** A page's words in their groups: those `words` counts have come up out of their smoke, and the rest wait, or with `hurried` have come at once. */
function SmokeWords({ plan, words, hurried, lang }: { plan: PagePlan; words: WordsUp; hurried: boolean; lang: string }) {
  // Each word's smoke comes from a side of its own, the same each time the page is read.
  const up = useSyncExternalStore(words.subscribe, words.get, words.get);
  const pictures = useMemo(puffPictures, []);
  const page = useRef<HTMLParagraphElement>(null);
  // Hurried, the words on their way out of their smoke come the rest of it quickly.
  useEffect(() => {
    if (!hurried) return;
    for (const a of page.current?.getAnimations?.({ subtree: true }) ?? []) a.updatePlaybackRate(HURRY);
  }, [hurried]);
  return (
    <p ref={page} className="book-words" lang={lang} aria-hidden="true">
      {plan.chunks.map((c, i) => (
        <span key={i} className="book-chunk" data-up={i < up ? "smoke" : hurried ? "once" : "no"}>
          {c.words.map((word, k) => {
            const [, before, bare, after] = /^(\s*)(\S*)(\s*)$/.exec(word)!;
            const letters = bare!.length * LETTER_WIDE;
            const wide = (letters + PAST) / PUFF_WIDE;
            const side = (i + k) % 2 === 0 ? 1 : -1;
            return (
              <span key={k}>
                {before}
                <span className="book-word" style={{ "--late": `${k * 0.11}s` } as React.CSSProperties}>
                  <span className="book-ink">{bare}</span>
                  {i >= up - 3 && i <= up && !(hurried && i === up) && pictures.map((picture, n) => {
                    const p = PUFFS[n]!;
                    const style = { backgroundImage: picture, "--x": `${side * p.x * letters}em`, "--y": `${side * p.y}em`, "--wide": wide * p.size, "--high": p.size, "--puff-late": `${p.late}s` };
                    return <i key={n} className="book-puff" style={style as React.CSSProperties} />;
                  })}
                </span>
                {after}
              </span>
            );
          })}
        </span>
      ))}
    </p>
  );
}
