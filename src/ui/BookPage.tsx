import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ModeId } from "../lib/language/modes";
import { uiPlain } from "../lib/language/text";
import type { BookLayout, BookLeaf, BookRoom, Unit } from "../lib/level/bookLayout";
import { pageHeard, type PassageView } from "../lib/level/passages";
import { AT_REST, TURN_AFTER, chunksOf, turnTowards, turned, type PagePlan, type ReadingShown, type Side } from "../lib/level/reading";
import { useOverlay } from "./overlay";
import { puffPictures } from "./smoke";
import { Ui } from "./Words";

// A book Elli reads, over the scene: the whole of it at once, as large as it fits the top two thirds of
// the screen (../lib/level/bookLayout.ts). The original's words come up one to three at a time, as if
// out of smoke, and nothing else is written there. A line, or the few lines of one sentence, turns into
// its reading in the player's language while the pointer is over it, all its words at the same time and
// through the same smoke. Once the pointer has left the original comes back without any: it only blurs
// and clears, fading in as the reading fades out. A tap turns one on a phone, and Tab moves
// from one to the next on the keys. Until the player has turned one, each page once it is up turns its
// lines by itself, one after another and each back, since nothing written says that it can be done. Who
// made the reading, its review, its source and its credit are with the passage in the menu
// (./Passage.tsx).
//
// Nothing else stands on the lines that turn, and both languages are broken into as many, so nothing
// moves as words come and turn, and only their opacity, their blur and their smoke's place change, for
// a phone's sake. Under reduced motion they only fade (../styles.css, .book-page).
//
// A screen reader hears the page's reading whole, once, as it is turned to, and none of the words as
// they come.
//
// Where the player chose to read one language alone, its words come up in the same way and nothing turns.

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
  /** The page's passages as the player wants to read them, the same as `layout` is set in. */
  views: readonly PassageView[];
  /** The book as it is set, and the room it is set in. */
  layout: BookLayout | null;
  room: BookRoom | null;
  /** When the original's words come up. */
  plan: PagePlan | null;
  mode: ModeId;
  /** Whether play is paused, which stops the words where they are. */
  paused: boolean;
  /** Closes the book, as Esc does. */
  onClose: () => void;
  /** The player has turned a line. */
  onTurned?: () => void;
}

export function BookPage({ shown, words, views, layout, room, plan, mode, paused, onClose, onTurned }: BookPageProps) {
  const leaf = (shown && layout?.leaves[shown.page - 1]) ?? null;
  const open = shown !== null && leaf !== null && room !== null && plan !== null && (shown.phase === "reading" || shown.phase === "opening" || shown.phase === "closing");
  const heard = open && shown.phase === "reading" ? views.flatMap((view) => pageHeard(view) ?? []) : [];
  return (
    <>
      {/* The live region stays, so a screen reader hears each page as its text is put in. */}
      <p className="unseen book-heard" role="status" aria-live="polite">
        {heard.map((h, i) => (
          <span key={i}>
            {i > 0 && " "}
            <span lang={h.lang}>{h.text}</span>
            {h.fallback && (
              <>
                {" ("}
                <Ui k="lang.untranslated" mode={mode} />)
              </>
            )}
          </span>
        ))}
      </p>
      {/* It darkens from when she reaches for the book until she shuts it, slower than either takes. */}
      <Shade on={shown !== null && shown.phase !== "closing" && shown.phase !== "putting"} paused={paused} />
      {open && <Page key={shown.page} shown={shown} words={words} leaf={leaf} layout={layout!} room={room} views={views} plan={plan} mode={mode} paused={paused} onClose={onClose} onTurned={onTurned} />}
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

/** Whether `a` moves a puff of smoke, and not a word. */
const isSmoke = (a: Animation): boolean => (a.effect as KeyframeEffect | null)?.target?.classList.contains("book-puff") === true;

/** Lets the puff that `a` moves go from sight where it is. */
function thinOut(a: Animation): void {
  const puff = (a.effect as KeyframeEffect).target!;
  const { opacity, transform } = getComputedStyle(puff);
  a.cancel();
  (puff as HTMLElement).style.animation = "none";
  puff.animate([{ opacity, transform }, { opacity: 0, transform }], { duration: 250, easing: "ease-out" });
}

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
  leaf: BookLeaf;
  layout: BookLayout;
  room: BookRoom;
  views: readonly PassageView[];
  plan: PagePlan;
  mode: ModeId;
  paused: boolean;
  onClose: () => void;
  onTurned?: () => void;
}

function Page({ shown, words, leaf, layout, room, views, plan, mode, paused, onClose, onTurned }: PageProps) {
  useOverlay(onClose);
  const set = { padding: `${room.top}px ${room.side}px ${room.foot}px`, fontSize: `${layout.size}px`, lineHeight: layout.lead, "--gap": `${layout.gap}em` };
  return (
    <section className="book-page" data-phase={shown.phase} data-paused={paused} style={set as React.CSSProperties} aria-label={uiPlain(mode, "reading.book")}>
      {/* Set in other words, it starts afresh. */}
      <Lines key={views.map((v) => `${v.id}:${v.original?.lang}:${v.reading?.lang}`).join()} leaf={leaf} views={views} plan={plan} words={words} hurried={shown.hurried} full={shown.full} paused={paused} onTurned={onTurned} />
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
/** How long a group of words is in its smoke, in seconds, with some to spare: after it, its puffs are gone from the page. */
const SMOKES = 1.6;
/** How many times as fast the words still in their smoke come once the player asks for the rest of the page. */
const HURRY = 4;

/** Where a group of words stands: out of sight, coming up out of its smoke, come at once, in plain sight, or going back into the smoke. */
type Standing = "no" | "smoke" | "once" | "yes" | "gone";

interface GroupProps {
  words: readonly string[];
  /** Which of the page's or the line's groups it is. */
  n: number;
  up: Standing;
  /** How long after they are asked to the words come or go, and how much later each than the one before it, in seconds. */
  at?: number;
  apart?: number;
  smoky: boolean;
}

/** One to three words that come and go together, with their smoke if they are `smoky`. */
function Group({ words, n, up, at = 0, apart = 0, smoky }: GroupProps) {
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
            <span className="book-word" style={{ "--late": `${(at + k * apart).toFixed(2)}s` } as React.CSSProperties}>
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

interface LinesProps {
  /** Whether the lines turn once by themselves, to show that they can. */
  shows?: boolean;
  leaf: BookLeaf;
  views: readonly PassageView[];
  plan: PagePlan;
  words: WordsUp;
  hurried: boolean;
  full: boolean;
  paused: boolean;
  onTurned?: () => void;
}

/**
 * When a page begins to turn its lines by itself, one unit after another, after its last words are up,
 * how long each stays turned once its reading has come, and for each of its letters, and how long after
 * it the next one turns, in ms.
 */
export const SHOWS_HOW = Object.freeze({ after: 900, stays: 1500, letter: 40, between: 700 });
/** How long a reading's words take to come out of their smoke once a unit turns, in ms (../styles.css, `book-ink`). */
const COMES = 1000 * TURN_AFTER + 1050;
/** Whether the player has turned a unit since the game was opened, and needs no showing. */
const knows = { how: false };

/** A unit's words in one language. */
const wordsOf = (lines: readonly string[]): string => lines.join("").trim().replace(/\s+/g, " ");

/** A unit on the page: whose passage it is of, and which of the page's groups of words its lines hold. */
interface Placed {
  unit: Unit;
  view: PassageView;
  /** Whether a passage before it ends, so that it stands a little lower. */
  apart: boolean;
  /** Each line's first group, and the first after the unit's last. */
  firsts: readonly number[];
  end: number;
}

function placed(leaf: BookLeaf, views: readonly PassageView[]): Placed[] {
  let n = 0;
  return leaf.units.flatMap((units, p) =>
    units.map((unit, i) => {
      const firsts = unit.original.map((line) => {
        n += chunksOf(line).length;
        return n - chunksOf(line).length;
      });
      return { unit, view: views[p]!, apart: p > 0 && i === 0, firsts, end: n };
    }),
  );
}

/** A page's lines: the original's words that `words` counts have come up out of their smoke, and the rest wait, or with `hurried` have come at once. The player turns one unit at a time. */
export function Lines({ shows: showsHow = true, leaf, views, plan, words, hurried, full, paused, onTurned }: LinesProps) {
  const up = useSyncExternalStore(words.subscribe, words.get, words.get);
  const page = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState<number | null>(null);
  usePaused(page, paused);
  // Hurried, the words on their way out of their smoke come the rest of it quickly.
  useEffect(() => {
    if (!hurried) return;
    for (const a of moving(page.current)) a.updatePlaybackRate(HURRY);
  }, [hurried]);
  const units = useMemo(() => placed(leaf, views), [leaf, views]);
  const off = (i: number) => setOn((was) => (was === i ? null : was));
  // Set anew, as when a phone is turned round, the same number is another unit.
  useEffect(() => setOn(null), [units]);
  // Turned by themselves, once down the page, until the player turns one: to show how, and so that nobody misses what the page says.
  const shows = useRef(false);
  const showing = useRef(0);
  useEffect(() => {
    if (!showsHow || !full || paused || knows.how) return;
    let timer = 0;
    const show = () => {
      const i = units.findIndex(({ unit }, n) => n >= showing.current && unit.reading !== null);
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
      }, COMES + SHOWS_HOW.stays + SHOWS_HOW.letter * wordsOf(units[i]!.unit.reading!).length);
    };
    timer = window.setTimeout(show, SHOWS_HOW.after);
    return () => window.clearTimeout(timer);
  }, [showsHow, full, paused, units]);
  /** The player's own turn: of unit `i`, or of one back again by a second tap. */
  const turns = (i: number, tap = false) => {
    const own = !shows.current;
    shows.current = false;
    knows.how = true;
    onTurned?.();
    setOn((was) => (tap && own && was === i ? null : i));
  };
  // How long ago each group began to come up tells which still have their smoke.
  const now = plan.chunks[Math.min(up, plan.chunks.length) - 1]?.at ?? 0;
  return (
    <div ref={page} className="book-words">
      {units.map(({ unit, view, apart, firsts, end }, i) => {
        const standing = (n: number): Standing => (n < up ? "smoke" : hurried ? "once" : "no");
        const original = unit.original.map((line, k) => (
          <span key={k} className="book-line">
            {chunksOf(line).map((group, j) => {
              const n = firsts[k]! + j;
              return <Group key={n} words={group} n={n} up={standing(n)} apart={0.11} smoky={n < up && now - (plan.chunks[n]?.at ?? 0) < SMOKES} />;
            })}
          </span>
        ));
        const lang = (view.original ?? view.reading!).lang;
        if (unit.reading === null)
          return (
            <div key={i} className="book-unit" data-apart={apart} aria-hidden="true">
              <span className="book-side" lang={lang}>
                {original}
              </span>
            </div>
          );
        // It can turn once its own words are there: the next group has begun, or the page is up.
        const ready = full || up > end;
        return (
          <div
            key={i}
            className="book-unit"
            data-apart={apart}
            role="note"
            tabIndex={0}
            aria-label={wordsOf(unit.reading)}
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
            <Turning original={unit.original} reading={unit.reading} langs={{ original: lang, reading: view.reading!.lang }} want={on === i && ready ? "reading" : "original"} paused={paused}>
              {original}
            </Turning>
          </div>
        );
      })}
    </div>
  );
}

interface TurningProps {
  original: readonly string[];
  reading: readonly string[];
  langs: Record<Side, string>;
  /** The language the player wants to see. */
  want: Side;
  paused: boolean;
  /** The original's lines as they first come up. */
  children: React.ReactNode;
}

/** A unit in both its languages, one in the other's place, which turns to the one the player wants, all its lines at the same time. */
function Turning({ original, reading, langs, want, paused, children }: TurningProps) {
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
    const [smoke, ink] = [all.filter(isSmoke), all.filter((a) => !isSmoke(a))];
    if (turn.back !== back.current) {
      for (const a of ink) a.reverse();
      // Only the reading comes out of smoke. On the way back what there is of it thins out where it is.
      if (turn.back) smoke.forEach(thinOut);
    }
    back.current = turn.back;
    let here = true;
    Promise.all(ink.map((a) => a.finished)).then(
      () => here && setTurn(turned),
      () => {},
    );
    return () => {
      here = false;
    };
  }, [to, turn.back]);
  const side = (which: Side) => {
    const up: Standing = to === null ? (which === face ? "yes" : "no") : which === to ? "smoke" : "gone";
    const lines = which === "original" ? original : reading;
    return (
      // New words for each turn, so that each one's animation starts afresh.
      <span key={`${which}:${up}`} className="book-side" lang={langs[which]} data-side={which} data-shown={up !== "no"} data-turns={!(which === "original" && fresh)} aria-hidden="true">
        {which === "original" && fresh
          ? children
          : lines.map((line, k) => (
              <span key={k} className="book-line">
                {chunksOf(line).map((words, n) => (
                  <Group key={n} words={words} n={n + k} up={up} at={up === "smoke" ? TURN_AFTER : 0} smoky={up === "smoke" && which === "reading"} />
                ))}
              </span>
            ))}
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
