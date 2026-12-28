import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MODES, type ModeId } from "../lib/language/modes";
import type { Words as WordRuns } from "../lib/language/text";
import type { PassageView } from "../lib/level/passages";
import type { LevelProblem } from "../lib/level/validate";
import type { LevelSource } from "../lib/level/registry";
import { MenuButton } from "./Hud";
import { useOverlay } from "./overlay";
import { Passage } from "./Passage";
import { Ui, Words } from "./Words";

// The level runtime's screens: what shows over a level in play, the list of levels, and why a
// level can't be played.

/** A line the level says, or why an attempt failed, by its text's key, so it follows a change of language. */
export interface LevelLine {
  text: string;
  /** The key of what the line names, as the thing she let go of, or null. */
  name?: string | null;
  failed: boolean;
  /** Tells one line from the next with the same text. */
  key: number;
}

interface LevelHudProps {
  /** The language the interface speaks. */
  language: ModeId;
  title: WordRuns;
  /** The name of Elli's location. */
  place: WordRuns;
  /** What Interact does here, or null. */
  prompt: WordRuns | null;
  /** The page of a book she reads, with whether all its words are up, or null. */
  reading?: { full: boolean } | null;
  /** The controls the player last used: the prompt names E on the keys. */
  input: "keys" | "touch";
  /** What the controls do in the moment, such as while Elli hangs, or null. */
  hint: WordRuns | null;
  /** The line shown, as words, with whether it says why an attempt failed and which line it is. */
  line: { words: WordRuns; failed: boolean; key: number } | null;
  /** The ending's text, once the level has ended. */
  ending: WordRuns | null;
  /** A note about the game itself, as that progress isn't being kept, or null. */
  note?: WordRuns | null;
  /** Whether she is seen from the side, with the sky over her: the lines go up there, clear of her and of what lies below her. */
  sky?: boolean;
  /** A passage just acted out, shown until closed or for a while, or null. */
  passage: PassageView | null;
  onClosePassage: () => void;
  onAgain: () => void;
  onMenu: () => void;
  /** A test level's fog switch, or null in a level without one. */
  fog?: { on: boolean; onChange: (on: boolean) => void } | null;
}

export function LevelHud({ language, title, place, prompt, reading = null, input, hint, line, ending, note = null, sky = false, passage, onClosePassage, onAgain, onMenu, fog = null }: LevelHudProps) {
  // The ending itself takes the focus, not its button, or a jump still being pressed as it comes would start the level over.
  // Once, as it comes: its words are new at every render, and taking it again would take it from the button.
  const end = useRef<HTMLDivElement>(null);
  const ended = ending !== null;
  useEffect(() => {
    if (ended) end.current?.focus();
  }, [ended]);
  return (
    <div className="hud" lang={MODES[language].tag} data-reading={reading !== null} data-sky={sky} data-passage={passage !== null}>
      <div className="hud-top">
        <div className="hud-corner">
          <div className="title">
            <Words words={title} mode={language} />
          </div>
          <div className="level-place">
            <Words words={place} mode={language} />
          </div>
        </div>
        <div className="toggles">
          {/* For whoever checks a building, so in English only, like the list of levels. */}
          {fog && (
            <button type="button" className="fog-switch" role="switch" lang="en" aria-checked={fog.on} onClick={() => fog.onChange(!fog.on)}>
              Fog {fog.on ? "on" : "off"}
            </button>
          )}
          <MenuButton onMenu={onMenu} language={language} />
        </div>
      </div>
      {passage && <PassageNote key={passage.id} view={passage} mode={language} onClose={onClosePassage} />}
      {/* The live region stays, so a screen reader hears each line; the line in it is new each time. */}
      <p className="level-line" role="status" aria-live="polite" data-failed={line?.failed ?? false}>
        {line && (
          <span key={line.key}>
            <Words words={line.words} mode={language} />
          </span>
        )}
      </p>
      {note !== null && (
        <p className="level-note" role="status">
          <Words words={note} mode={language} />
        </p>
      )}
      {hint !== null && (
        <p className="level-hint">
          <Words words={hint} mode={language} />
        </p>
      )}
      {/* Over a page nothing is written but the page: the key alone, once its words are up. */}
      {reading && prompt !== null && input === "keys" && (
        <p className="level-prompt level-prompt-key" data-ready={reading.full}>
          <kbd aria-hidden="true">E</kbd>
          <span className="unseen">
            E: <Words words={prompt} mode={language} />
          </span>
        </p>
      )}
      {!reading && prompt !== null && ending === null && (
        <p className="level-prompt">
          {input === "keys" && <kbd>E</kbd>} <Words words={prompt} mode={language} />
        </p>
      )}
      {ending !== null && (
        <div ref={end} tabIndex={-1} className="level-ending" role="dialog" aria-labelledby="level-ending-title">
          <h2 id="level-ending-title">
            <Ui k="@done" mode={language} />
          </h2>
          <p>
            <Words words={ending} mode={language} />
          </p>
          <button type="button" onClick={onAgain}>
            <Ui k="@again" mode={language} />
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * A passage the player has just acted out, at the side of the screen, which play goes on beside. It
 * closes with its button, with Esc before the menu opens, or by itself after a while. The menu keeps
 * every passage so far.
 */
function PassageNote({ view, mode, onClose }: { view: PassageView; mode: ModeId; onClose: () => void }) {
  useOverlay(onClose);
  // Whether the screen cuts it short, so it fades at the foot rather than ending abruptly.
  const box = useRef<HTMLElement>(null);
  const [clipped, setClipped] = useState(false);
  useLayoutEffect(() => {
    const measure = () => setClipped(box.current !== null && box.current.scrollHeight > box.current.clientHeight + 1);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [view, mode]);
  return (
    <aside ref={box} className="level-passage" role="status" data-clipped={clipped}>
      <div className="level-passage-head">
        <span>
          <Ui k="reading.new" mode={mode} />
        </span>
        <button type="button" className="level-passage-close" onClick={onClose}>
          <Ui k="reading.close" mode={mode} />
        </button>
      </div>
      <Passage view={view} mode={mode} />
    </aside>
  );
}

/** A level's passages so far, for the menu, or a note that there are none yet. */
export function LevelReadings({ views, mode }: { views: PassageView[]; mode: ModeId }) {
  if (views.length === 0)
    return (
      <p className="menu-note">
        <Ui k="reading.empty" mode={mode} />
      </p>
    );
  return (
    <div className="menu-passages">
      {views.map((v) => (
        <Passage key={v.id} view={v} mode={mode} />
      ))}
    </div>
  );
}

const ORIGINS: Record<LevelSource["origin"], string> = { telling: "made from a telling", fixture: "invented fixture", private: "private, on this machine" };

function LevelList({ sources }: { sources: LevelSource[] }) {
  return (
    <ul>
      {sources.map((s) => (
        <li key={`${s.origin}:${s.file}`}>
          <a href={`?level=${encodeURIComponent(s.id)}`}>{s.id}</a> <span className="level-origin">{ORIGINS[s.origin]}</span>
        </li>
      ))}
    </ul>
  );
}

/** The levels there are to play, from `?level` alone: those made from tellings first, under a heading of their own. */
export function LevelIndex({ sources }: { sources: LevelSource[] }) {
  const tellings = sources.filter((s) => s.origin === "telling");
  const others = sources.filter((s) => s.origin !== "telling");
  return (
    <main className="level-page">
      <h1>Levels</h1>
      {sources.length === 0 && <p>There are no levels.</p>}
      {tellings.length > 0 && (
        <>
          <h2>Made from tellings</h2>
          <LevelList sources={tellings} />
          {others.length > 0 && <h2>To try things out</h2>}
        </>
      )}
      {others.length > 0 && <LevelList sources={others} />}
    </main>
  );
}

/** Why a level can't be played: the message, or each problem with where it is. */
export function LevelProblems({ id, message, problems }: { id: string; message: string | null; problems: LevelProblem[] }) {
  return (
    <main className="level-page">
      <h1>The level “{id}” can’t be played</h1>
      {message && <p>{message}</p>}
      {problems.length > 0 && (
        <ul>
          {problems.map((p, i) => (
            <li key={i}>
              <code>{p.path || "module"}</code> <span className="level-origin">{p.code}</span> {p.message}
            </li>
          ))}
        </ul>
      )}
      <p>
        <a href="?level">All levels</a>
      </p>
    </main>
  );
}
