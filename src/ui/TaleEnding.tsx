import { useEffect, useRef, useState } from "react";
import { MODES, type ModeId } from "../lib/language/modes";
import type { QuotesId } from "../lib/language/quotes";
import type { Words as WordRuns } from "../lib/language/text";
import type { Id } from "../lib/level/contract";
import { hasFull, loadFull } from "../lib/level/fullTelling";
import { useNotes } from "../notes";
import { FullTale } from "./FullTale";
import { Mark } from "./Marks";
import { NoteDialog } from "./NoteForm";
import { useOverlay } from "./overlay";
import { Ui, Words } from "./Words";

interface TaleEndingProps {
  /** The level that has ended, and which of its endings it came to. */
  level: Id;
  ending: Id;
  title: WordRuns;
  /** The sentence that closes the tale. */
  closing: WordRuns;
  language: ModeId;
  quotes: QuotesId;
  onReplay: () => void;
  /** The way back to the camp, or undefined for a level played outside a dream. */
  onCamp?: () => void;
  /** Whether the camp shows it over its own sky, where Esc leads back from it. */
  atCamp?: boolean;
}

/** The camp's own star, as it shines once its tale has been played. */
function Shining() {
  return (
    <svg className="end-star" viewBox="-28 -28 56 56" aria-hidden="true">
      <defs>
        <radialGradient id="end-glow">
          <stop offset="0" stopColor="#fff" stopOpacity="0.7" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle r="28" fill="url(#end-glow)" />
      <circle r="6" fill="#fff" />
    </svg>
  );
}

/** Closes what is open over the game on Esc, where it stands in the page. */
function Closes({ on }: { on: () => void }) {
  useOverlay(on);
  return null;
}

/**
 * How a tale ends, over the whole screen: its closing sentence, the whole telling to read, the way to
 * play it once more, the way back to the camp, and at the foot a note to leave. The level shows it over
 * its own last view, and the camp over its sky, for a tale the dream has finished.
 */
export function TaleEnding({ level, ending, title, closing, language, quotes, onReplay, onCamp, atCamp = false }: TaleEndingProps) {
  const notes = useNotes();
  const end = useRef<HTMLDivElement>(null);
  const [reads, setReads] = useState(false);
  const [asksNote, setAsksNote] = useState(false);
  const [thanked, setThanked] = useState(false);
  const whole = hasFull(level);
  // The ending itself takes the focus, and not a button, or a key still held down as it comes would press one.
  useEffect(() => end.current?.focus(), []);
  // Fetched as the ending comes, so that it opens at once. Where that fails, the reader says so.
  useEffect(() => {
    if (whole) loadFull(level).catch(() => {});
  }, [whole, level]);
  // What led away from here has the focus again on the way back.
  const back = useRef<string | null>(null);
  useEffect(() => {
    if (asksNote || back.current === null) return;
    end.current?.parentElement?.querySelector<HTMLElement>(back.current)?.focus();
    back.current = null;
  });
  const noting = asksNote && notes !== null;
  const note = () => setAsksNote(true);
  const onNote = notes ? note : undefined;
  const closeNote = (sent: boolean) => {
    back.current = sent ? (reads ? ".tale-text" : ".end") : "[data-note]";
    if (sent) setThanked(true);
    setAsksNote(false);
  };
  return (
    <div className="ending-screens" data-at-camp={atCamp}>
      {atCamp && onCamp && <Closes on={onCamp} />}
      <div ref={end} className="end" role="dialog" aria-labelledby="end-closing" aria-describedby="end-title" lang={MODES[language].tag} tabIndex={-1} inert={reads || noting}>
        <div className="end-close">
          <Shining />
          <p id="end-title" className="end-title">
            <Words words={title} mode={language} />
          </p>
          <h1 id="end-closing">
            <Words words={closing} mode={language} />
          </h1>
        </div>
        <div className="end-ways">
          {whole && (
            <button type="button" className="pill pill-first" data-read onClick={() => setReads(true)}>
              <Mark of="book" />
              <Ui k="end.read" mode={language} />
            </button>
          )}
          <button type="button" className="pill" data-replay onClick={onReplay}>
            <Mark of="round" />
            <Ui k="end.replay" mode={language} />
          </button>
          {onCamp && (
            <button type="button" className="pill" data-camp onClick={onCamp}>
              <Mark of="flame" />
              <Ui k="@camp" mode={language} />
            </button>
          )}
        </div>
        <p className="end-ask" role="status">
          {thanked ? (
            <Ui k="note.thanks" mode={language} />
          ) : (
            onNote && (
              <>
                <span>
                  <Ui k="note.question" mode={language} />
                </span>{" "}
                <button type="button" className="link" data-note={!reads || undefined} onClick={onNote}>
                  <Ui k="menu.note" mode={language} />
                </button>
              </>
            )
          )}
        </p>
      </div>
      {reads && (
        <div inert={noting}>
          <FullTale
            level={level}
            language={language}
            quotes={quotes}
            onNote={onNote}
            thanked={thanked}
            onClose={() => {
              back.current = "[data-read]";
              setReads(false);
            }}
          />
        </div>
      )}
      {noting && <NoteDialog notes={notes} about={{ from: reads ? "tale" : "ending", level, ending, checkpoint: null }} language={language} onSent={() => closeNote(true)} onCancel={() => closeNote(false)} />}
    </div>
  );
}
