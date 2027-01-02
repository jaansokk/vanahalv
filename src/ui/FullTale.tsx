import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { MODES, SETO_TAG, type ModeId } from "../lib/language/modes";
import type { QuotesId } from "../lib/language/quotes";
import { uiPlain } from "../lib/language/text";
import type { FullTelling, Id } from "../lib/level/contract";
import { loadFull, sceneText } from "../lib/level/fullTelling";
import { keepTab } from "./dialog";
import { Mark } from "./Marks";
import { Original } from "./Original";
import { useOverlay } from "./overlay";
import { useScreen } from "./screen";
import { Ui } from "./Words";

/** From this size a tale that doesn't fit turns a page. On a smaller screen it scrolls. */
const TURNS = { width: 900, height: 540 } as const;
/** The choices of language, in the order they stand: the original, the player's own, and both. */
const CHOICES: readonly QuotesId[] = ["seto", "reading", "both"];

interface FullTaleProps {
  /** The level whose telling it is. */
  level: Id;
  language: ModeId;
  /** How the player has quotes shown, which it opens in. Another choice here doesn't change that. */
  quotes: QuotesId;
  /** Opens the form for a note, or undefined while nobody takes one. */
  onNote?: () => void;
  /** Whether a note has just been sent from here. */
  thanked: boolean;
  onClose: () => void;
}

type Loading = FullTelling | "loading" | "failed";

/** A level's whole telling, to read once it has ended, in the original, in the player's language or both. */
export function FullTale({ level, language, quotes, onNote, thanked, onClose }: FullTaleProps) {
  const box = useRef<HTMLDivElement>(null);
  const [tale, setTale] = useState<Loading>("loading");
  const [choice, setChoice] = useState<QuotesId>(MODES[language].reading === null ? "seto" : quotes);
  const [asked, setAsked] = useState(0);
  useOverlay(onClose);
  useEffect(() => {
    let current = true;
    loadFull(level).then(
      (full) => current && setTale(full),
      (e: unknown) => {
        console.error(`The whole telling of ${level} didn't load`, e);
        if (current) setTale("failed");
      },
    );
    return () => {
      current = false;
    };
  }, [level, asked]);
  const ready = typeof tale === "object";
  useEffect(() => box.current?.querySelector<HTMLElement>(ready ? ".tale-text" : ".tale-foot .pill")?.focus(), [ready]);
  return (
    <div className="tale" role="dialog" aria-modal="true" aria-labelledby="tale-title" lang={MODES[language].tag} ref={box} onKeyDown={(e) => keepTab(e, box.current)}>
      <header className="tale-head">
        <div>
          <h1 id="tale-title" lang={ready ? SETO_TAG : undefined}>
            {ready ? tale.title : <Ui k="end.read" mode={language} />}
          </h1>
          {ready && (
            <p>
              <Ui k="tale.told" mode={language} values={{ name: tale.teller }} /> · {tale.year}
            </p>
          )}
        </div>
        {ready && MODES[language].reading !== null && (
          <div className="tale-languages" role="group" aria-label={uiPlain(language, "tale.languages")}>
            {CHOICES.map((c) => (
              <button key={c} type="button" aria-pressed={c === choice} onClick={() => setChoice(c)}>
                {c === "both" ? <Ui k="tale.both" mode={language} /> : <span lang={MODES[c === "seto" ? "seto" : language].tag}>{MODES[c === "seto" ? "seto" : language].name}</span>}
              </button>
            ))}
          </div>
        )}
      </header>
      {ready ? (
        <Pages key={`${language}:${choice}`} tale={tale} language={language} choice={choice} onNote={onNote} thanked={thanked} onClose={onClose} />
      ) : (
        <>
          <div className="tale-text">
            <p className="tale-failed" role="alert">
              {tale === "failed" && <Ui k="tale.failed" mode={language} />}
            </p>
            {tale === "failed" && (
              <button
                type="button"
                className="pill"
                onClick={() => {
                  setTale("loading");
                  setAsked((n) => n + 1);
                }}
              >
                <Ui k="tale.retry" mode={language} />
              </button>
            )}
          </div>
          <footer className="tale-foot">
            <span />
            <button type="button" className="pill" onClick={onClose}>
              <Ui k="tale.back" mode={language} />
            </button>
          </footer>
        </>
      )}
    </div>
  );
}

interface PagesProps extends Pick<FullTaleProps, "language" | "onNote" | "thanked" | "onClose"> {
  tale: FullTelling;
  choice: QuotesId;
}

/** The telling on one page where it fits, else parted between two scenes onto two, and else on one that scrolls. */
function Pages({ tale, language, choice, onNote, thanked, onClose }: PagesProps) {
  const text = useRef<HTMLDivElement>(null);
  const article = useRef<HTMLElement>(null);
  const source = useRef<HTMLDivElement>(null);
  const { width, height } = useScreen();
  const scenes = sceneText(tale, language, choice);
  /** The scene the second page begins with, or null where there is one page. */
  const [turn, setTurn] = useState<number | null>(null);
  const [second, setSecond] = useState(false);
  const [lettered, setLettered] = useState(0);
  const last = scenes.length;

  // What is on the page is set on the page itself, since it has to be measured before it is drawn.
  const show = useCallback((from: number, to: number) => {
    [...article.current!.children].forEach((scene, i) => {
      (scene as HTMLElement).hidden = i < from || i >= to;
      scene.toggleAttribute("data-first", i === from);
    });
    source.current!.hidden = to < article.current!.children.length;
  }, []);
  // The letters may come after the page, in another width than those that stood in for them.
  useEffect(() => {
    let current = true;
    void document.fonts?.ready.then(() => current && setLettered(1));
    return () => {
      current = false;
    };
  }, []);
  useLayoutEffect(() => {
    const box = text.current!;
    /** How high the page is with those scenes, or null where they don't fit. */
    const high = (from: number, to: number) => {
      show(from, to);
      return box.scrollHeight <= box.clientHeight + 1 ? article.current!.offsetHeight : null;
    };
    let best: { at: number; high: number } | null = null;
    // Measured as it stands on a page. To scroll, one language alone goes into one column (../ending.css).
    article.current!.removeAttribute("data-scrolls");
    const whole = high(0, last) !== null;
    if (width >= TURNS.width && height >= TURNS.height && !whole) {
      for (let at = 1; at < last; at++) {
        const pages = [high(0, at), high(at, last)];
        if (pages.some((h) => h === null)) continue;
        const most = Math.max(...(pages as number[]));
        if (!best || most < best.high) best = { at, high: most };
      }
    }
    article.current!.toggleAttribute("data-scrolls", !whole && !best);
    setTurn(best?.at ?? null);
    if (!best) setSecond(false);
  }, [width, height, last, lettered, show]);
  useLayoutEffect(() => {
    show(second && turn !== null ? turn : 0, second || turn === null ? last : turn);
    text.current!.scrollTop = 0;
  }, [turn, second, last, width, height, lettered, show]);
  // The last line fades while more lies under it.
  useLayoutEffect(() => {
    const box = text.current!;
    const look = () => void (box.dataset.more = String(box.scrollHeight - box.clientHeight - box.scrollTop > 4));
    look();
    box.addEventListener("scroll", look, { passive: true });
    return () => box.removeEventListener("scroll", look);
  }, [turn, second, width, height, lettered]);
  const go = (on: boolean) => {
    if (turn === null || on === second) return;
    setSecond(on);
    // The button pressed is off now, and a focus on it would be lost.
    text.current?.focus();
  };
  return (
    <>
      <div
        className="tale-text"
        ref={text}
        role="region"
        aria-labelledby="tale-title"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(true);
          else if (e.key === "ArrowLeft") go(false);
        }}
      >
        <article ref={article} data-choice={choice}>
          {scenes.map((paragraphs, i) => (
            <section key={i}>
              {paragraphs.map((p) => (
                <p key={p.lang} lang={p.lang} data-reading={p.reading || undefined}>
                  {p.reading ? p.text : <Original text={p.text} />}
                </p>
              ))}
            </section>
          ))}
        </article>
        <div className="tale-source" ref={source}>
          {tale.credit}. {tale.ref}.
          {choice !== "seto" && (
            <>
              {" "}
              <Ui k={tale.by === "model" ? "reading.by-model" : "reading.by-person"} mode={language} />{" "}
              {tale.review.status === "reviewed" ? <Ui k="reading.reviewed" mode={language} values={{ name: tale.review.by, date: tale.review.on }} /> : <Ui k="reading.unreviewed" mode={language} />}
            </>
          )}
        </div>
      </div>
      <footer className="tale-foot">
        <span className="tale-note" role="status">
          {thanked ? (
            <Ui k="note.thanks" mode={language} />
          ) : (
            onNote && (
              <button type="button" className="link" data-note onClick={onNote}>
                <Ui k="menu.note" mode={language} />
              </button>
            )
          )}
        </span>
        {turn !== null && (
          <div className="tale-turn">
            <button type="button" aria-label={uiPlain(language, "tale.previous")} disabled={!second} onClick={() => go(false)}>
              <Mark of="back" />
            </button>
            <span aria-live="polite">
              <span aria-hidden="true">{second ? 2 : 1} / 2</span>
              <span className="unseen">
                <Ui k="tale.page" mode={language} values={{ n: second ? "2" : "1", all: "2" }} />
              </span>
            </span>
            <button type="button" aria-label={uiPlain(language, "tale.next")} disabled={second} onClick={() => go(true)}>
              <Mark of="on" />
            </button>
          </div>
        )}
        <button type="button" className="pill" onClick={onClose}>
          <Ui k="tale.back" mode={language} />
        </button>
      </footer>
    </>
  );
}
