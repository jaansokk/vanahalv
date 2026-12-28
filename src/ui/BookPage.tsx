import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ModeId } from "../lib/language/modes";
import { uiPlain } from "../lib/language/text";
import { pageHeard, pagePhrases, type PassageView } from "../lib/level/passages";
import { AT_REST, chunksOf, linesOf, planTurn, turnTowards, turned, type PagePlan, type Phrase, type ReadingShown, type Side } from "../lib/level/reading";
import { useOverlay } from "./overlay";
import { puffPictures } from "./smoke";
import { Ui } from "./Words";

// A page of a book Elli reads, over the scene: the original's words come up one to three at a time, as
// if out of smoke, and nothing else is written there. A phrase, as far as a comma or its sentence's
// end, turns into its reading in the player's language while the pointer is over it, through the same
// smoke at the same pace, and back once the pointer has left. A tap turns one on a phone, and Tab moves
// from one to the next on the keys. Until the player has turned one, each page once it is up turns its
// first phrase by itself and back, since nothing written says that it can be done. Who made the reading, its review, its source and its credit are
// with the passage in the menu (./Passage.tsx).
//
// Each phrase keeps the room of both its languages from the start, so nothing moves as words come and
// turn, and only their opacity, their blur and their smoke's place change, for a phone's sake. Under
// reduced motion they only fade (../styles.css, .book-page).
//
// A screen reader hears the page's reading whole, once, as it is turned to, and none of the words as
// they come.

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
  /** When the original's words come up. */
  plan: PagePlan | null;
  /** How fast a phrase turns, as the book's words come. */
  pace?: number;
  mode: ModeId;
  /** Whether play is paused, which stops the words where they are. */
  paused: boolean;
  /** Closes the book, as Esc does. */
  onClose: () => void;
}

export function BookPage({ shown, words, view, plan, pace = 1, mode, paused, onClose }: BookPageProps) {
  const open = shown !== null && view !== null && plan !== null && (shown.phase === "reading" || shown.phase === "opening" || shown.phase === "closing");
  const heard = open && shown.phase === "reading" ? pageHeard(view) : null;
  return (
    <>
      {/* The live region stays, so a screen reader hears each page as its text is put in. */}
      <p className="unseen book-heard" role="status" aria-live="polite">
        {heard && <span lang={heard.lang}>{heard.text}</span>}
        {heard?.fallback && (
          <>
            {" ("}
            <Ui k="lang.untranslated" mode={mode} />)
          </>
        )}
      </p>
      {/* It darkens from when she reaches for the book until she shuts it, slower than either takes. */}
      <Shade on={shown !== null && shown.phase !== "closing" && shown.phase !== "putting"} paused={paused} />
      {open && <Page shown={shown} words={words} view={view} plan={plan} pace={pace} mode={mode} paused={paused} onClose={onClose} />}
    </>
  );
}

/** The dark behind the words, from nothing above her to its most at the top of the screen. */
function Shade({ on, paused }: { on: boolean; paused: boolean }) {
  const shade = useRef<HTMLDivElement>(null);
  usePaused(shade, paused);
  return <div ref={shade} className="book-shade" data-on={on} />;
}

/** What moves in `box`, its words' and their smoke's own animations included. */
const moving = (box: Element | null): Animation[] => box?.getAnimations?.({ subtree: true }) ?? [];

/** Holds what moves in `box` while play is paused: a transition, or an animation once turned back, doesn't listen to the style that pauses the rest. */
function usePaused(box: React.RefObject<Element>, paused: boolean) {
  useEffect(() => {
    if (!paused) return;
    const held = moving(box.current).filter((a) => a.playState === "running");
    for (const a of held) a.pause();
    return () => {
      for (const a of held) a.play();
    };
  }, [box, paused]);
}

interface PageProps {
  shown: ReadingShown;
  words: WordsUp;
  view: PassageView;
  plan: PagePlan;
  pace: number;
  mode: ModeId;
  paused: boolean;
  onClose: () => void;
}

function Page({ shown, words, view, plan, pace, mode, paused, onClose }: PageProps) {
  useOverlay(onClose);
  const phrases = useMemo(() => pagePhrases(view), [view]);
  // The longer the page, the smaller its words, so that the longest still fits a phone held sideways.
  const letters = Math.max(view.original?.text.length ?? 0, view.reading?.text.length ?? 0);
  const lines = linesOf(phrases);
  return (
    <section className="book-page" data-phase={shown.phase} data-paused={paused} data-long={letters > 170 || lines > 6 ? "very" : letters > 90 || lines > 4} aria-label={uiPlain(mode, "reading.book")}>
      <Phrases key={`${shown.passage}:${view.reading?.lang}`} phrases={phrases} view={view} plan={plan} pace={pace} words={words} hurried={shown.hurried} full={shown.full} paused={paused} />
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

/** Where a group of words stands: out of sight, coming up out of its smoke, come at once, in plain sight, or going back into the smoke. */
type Standing = "no" | "smoke" | "once" | "yes" | "gone";

/** One to three words that come and go together, the page's or the phrase's `n`th, `at` seconds after they are asked to, with their smoke if they are `smoky`. */
function Group({ words, n, up, at = 0, smoky }: { words: readonly string[]; n: number; up: Standing; at?: number; smoky: boolean }) {
  const pictures = useMemo(puffPictures, []);
  return (
    <span className="book-chunk" data-up={up}>
      {words.map((word, k) => {
        const [, before, bare, after] = /^(\s*)(\S*)(\s*)$/.exec(word)!;
        const letters = bare!.length * LETTER_WIDE;
        const wide = (letters + PAST) / PUFF_WIDE;
        // Each word's smoke comes from a side of its own, the same each time the page is read.
        const side = (n + k) % 2 === 0 ? 1 : -1;
        return (
          <span key={k}>
            {before}
            <span className="book-word" style={{ "--late": `${(at + k * 0.11).toFixed(2)}s` } as React.CSSProperties}>
              <span className="book-ink">{bare}</span>
              {smoky && pictures.map((picture, j) => {
                const p = PUFFS[j]!;
                const style = { backgroundImage: picture, "--x": `${side * p.x * letters}em`, "--y": `${side * p.y}em`, "--wide": wide * p.size, "--high": p.size, "--puff-late": `${p.late}s` };
                return <i key={j} className="book-puff" style={style as React.CSSProperties} />;
              })}
            </span>
            {after}
          </span>
        );
      })}
    </span>
  );
}

interface PhrasesProps {
  phrases: readonly Phrase[];
  view: PassageView;
  plan: PagePlan;
  pace: number;
  words: WordsUp;
  hurried: boolean;
  full: boolean;
  paused: boolean;
}

/**
 * When a page begins to turn its phrases by itself, one after another, after its last words are up, how
 * long each stays turned once its reading has come, and for each of its letters, and how long after it
 * the next one turns, in ms.
 */
export const SHOWS_HOW = Object.freeze({ after: 1400, stays: 1500, letter: 40, between: 1300 });
/** How long the last of a reading's words take to come out of their smoke, in ms (../styles.css, `book-ink`). */
const COMES = 1050;
/** Whether the player has turned a phrase since the game was opened, and needs no showing. */
const knows = { how: false };

/** A page's phrases: the original's words that `words` counts have come up out of their smoke, and the rest wait, or with `hurried` have come at once. The player turns one phrase at a time. */
function Phrases({ phrases, view, plan, pace, words, hurried, full, paused }: PhrasesProps) {
  const up = useSyncExternalStore(words.subscribe, words.get, words.get);
  const page = useRef<HTMLParagraphElement>(null);
  const [on, setOn] = useState<number | null>(null);
  usePaused(page, paused);
  // Hurried, the words on their way out of their smoke come the rest of it quickly.
  useEffect(() => {
    if (!hurried) return;
    for (const a of moving(page.current)) a.updatePlaybackRate(HURRY);
  }, [hurried]);
  // Which of the page's groups each phrase is.
  const groups = useMemo(() => {
    let first = 0;
    return phrases.map((p) => {
      const count = chunksOf(p.original).length;
      first += count;
      return { first: first - count, count };
    });
  }, [phrases]);
  const off = (i: number) => setOn((was) => (was === i ? null : was));
  // Turned by themselves, once down the page, until the player turns one: to show how, and so that nobody misses what the page says.
  const shows = useRef(false);
  const showing = useRef(0);
  useEffect(() => {
    if (!full || paused || knows.how) return;
    const stays = ({ original, reading }: Phrase) => 1000 * (planTurn(original, reading!, pace).to.at(-1)?.at ?? 0) + COMES + SHOWS_HOW.stays + SHOWS_HOW.letter * reading!.trim().length;
    let timer = 0;
    const show = () => {
      const i = phrases.findIndex((p, n) => n >= showing.current && p.reading !== null);
      if (i < 0 || knows.how) return;
      showing.current = i;
      shows.current = true;
      setOn(i);
      timer = window.setTimeout(() => {
        if (knows.how) return;
        shows.current = false;
        showing.current = i + 1;
        off(i);
        timer = window.setTimeout(show, SHOWS_HOW.between);
      }, stays(phrases[i]!));
    };
    timer = window.setTimeout(show, SHOWS_HOW.after);
    return () => window.clearTimeout(timer);
  }, [full, paused, phrases, pace]);
  /** The player's own turn: of phrase `i`, or of one back again by a second tap. */
  const turns = (i: number, tap = false) => {
    const own = !shows.current;
    shows.current = false;
    knows.how = true;
    setOn((was) => (tap && own && was === i ? null : i));
  };
  return (
    <p ref={page} className="book-words">
      {phrases.map((phrase, i) => {
        const { first, count } = groups[i]!;
        const standing = (n: number): Standing => (n < up ? "smoke" : hurried ? "once" : "no");
        const original = plan.chunks.slice(first, first + count).map((c, k) => {
          const n = first + k;
          return <Group key={n} words={c.words} n={n} up={standing(n)} smoky={n >= up - 3 && n <= up && !(hurried && n === up)} />;
        });
        const { reading } = phrase;
        // It can turn once its own words are there: the next group has begun, or the page is up.
        const ready = full || up > first + count;
        return (
          <span key={i} className="book-place">
            {reading === null ? (
              <span className="book-phrase" aria-hidden="true">
                <span className="book-side" lang={view.original!.lang}>
                  {original}
                </span>
              </span>
            ) : (
              <span
                className="book-phrase"
                role="note"
                tabIndex={0}
                aria-label={reading.trim()}
                lang={view.reading!.lang}
                // A pointer that moves over it, not one at rest where the words come up.
                onPointerMove={(e) => e.pointerType !== "touch" && turns(i)}
                onPointerLeave={(e) => e.pointerType !== "touch" && off(i)}
                onPointerUp={(e) => e.pointerType === "touch" && turns(i, true)}
                // Only the keys move the focus here, so a click leaves nothing turned.
                onMouseDown={(e) => e.preventDefault()}
                onFocus={() => turns(i)}
                onBlur={() => off(i)}
              >
                <Turning original={phrase.original} reading={reading} langs={{ original: view.original!.lang, reading: view.reading!.lang }} want={on === i && ready ? "reading" : "original"} pace={pace} paused={paused}>
                  {original}
                </Turning>
              </span>
            )}
            {/\n\s*$/.test(phrase.original) && <br />}
          </span>
        );
      })}
    </p>
  );
}

interface TurningProps {
  original: string;
  reading: string;
  langs: Record<Side, string>;
  /** The language the player wants to see. */
  want: Side;
  pace: number;
  paused: boolean;
  /** The original's words as they first come up. */
  children: React.ReactNode;
}

/** A phrase in both its languages, one in the other's place, which turns to the one the player wants. */
function Turning({ original, reading, langs, want, pace, paused, children }: TurningProps) {
  const box = useRef<HTMLSpanElement>(null);
  const [turn, setTurn] = useState(AT_REST);
  // Whether it has turned at all, since until then its words are the page's, coming up.
  const [fresh, setFresh] = useState(true);
  const back = useRef(false);
  const { face, to } = turn;
  useEffect(() => {
    if (paused) return;
    const next = turnTowards(turn, want);
    if (next !== turn) {
      setTurn(next);
      setFresh(false);
    }
  }, [turn, want, paused]);
  // Its words' own animations carry the turn, and run back from where they are if the player has gone.
  useLayoutEffect(() => {
    if (to === null) {
      back.current = false;
      return;
    }
    const all = moving(box.current);
    if (turn.back !== back.current) for (const a of all) a.reverse();
    back.current = turn.back;
    let here = true;
    Promise.all(all.map((a) => a.finished)).then(
      () => here && setTurn(turned),
      () => {},
    );
    return () => {
      here = false;
    };
  }, [to, turn.back]);
  const plan = useMemo(() => to && (to === "reading" ? planTurn(original, reading, pace) : planTurn(reading, original, pace)), [to, original, reading, pace]);
  const side = (which: Side) => {
    const text = which === "original" ? original : reading;
    const up: Standing = to === null ? (which === face ? "yes" : "no") : which === to ? "smoke" : "gone";
    const chunks = plan ? (which === to ? plan.to : plan.from) : chunksOf(text).map((words) => ({ words, at: 0 }));
    return (
      // New words for each turn, so that each one's animation starts afresh.
      <span key={`${which}:${up}`} className="book-side" lang={langs[which]} data-side={which} data-shown={up !== "no"} aria-hidden="true">
        {which === "original" && fresh ? children : chunks.map((c, n) => <Group key={n} words={c.words} n={n} up={up} at={c.at} smoky={up === "smoke"} />)}
      </span>
    );
  };
  return (
    <span ref={box} className="book-both">
      {side("original")}
      {side("reading")}
    </span>
  );
}
