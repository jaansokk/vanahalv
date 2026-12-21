import { useEffect, useRef } from "react";
import type { LevelProblem } from "../lib/level/validate";
import type { LevelSource } from "../lib/level/registry";

// The level runtime's screens: what shows over a level in play, the list of levels, and why a
// level can't be played.

/** A line the level says, or why an attempt failed. */
export interface LevelLine {
  text: string;
  failed: boolean;
  /** Tells one line from the next with the same text. */
  key: number;
}

interface LevelHudProps {
  title: string;
  /** The name of Elli's location. */
  place: string;
  /** What Interact does here, or null. */
  prompt: string | null;
  /** The controls the player last used: the prompt names E on the keys. */
  input: "keys" | "touch";
  /** What the controls do in the moment, such as while Elli hangs, or null. */
  hint: string | null;
  line: LevelLine | null;
  /** The ending's text, once the level has ended. */
  ending: string | null;
  doneLabel: string;
  againLabel: string;
  onAgain: () => void;
}

export function LevelHud({ title, place, prompt, input, hint, line, ending, doneLabel, againLabel, onAgain }: LevelHudProps) {
  const again = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (ending !== null) again.current?.focus();
  }, [ending]);
  return (
    <div className="hud">
      <div className="hud-top">
        <div className="hud-corner">
          <div className="title">{title}</div>
          <div className="level-place">{place}</div>
        </div>
      </div>
      {/* The live region stays, so a screen reader hears each line; the line in it is new each time. */}
      <p className="level-line" role="status" aria-live="polite" data-failed={line?.failed ?? false}>
        {line && <span key={line.key}>{line.text}</span>}
      </p>
      {hint !== null && <p className="level-hint">{hint}</p>}
      {prompt !== null && ending === null && (
        <p className="level-prompt">
          {input === "keys" && <kbd>E</kbd>} {prompt}
        </p>
      )}
      {ending !== null && (
        <div className="level-ending" role="dialog" aria-labelledby="level-ending-title">
          <h2 id="level-ending-title">{doneLabel}</h2>
          <p>{ending}</p>
          <button ref={again} type="button" onClick={onAgain}>
            {againLabel}
          </button>
        </div>
      )}
    </div>
  );
}

/** The levels there are to play, from `?level` alone. */
export function LevelIndex({ sources }: { sources: LevelSource[] }) {
  return (
    <main className="level-page">
      <h1>Levels</h1>
      {sources.length === 0 ? (
        <p>There are no levels.</p>
      ) : (
        <ul>
          {sources.map((s) => (
            <li key={`${s.origin}:${s.file}`}>
              <a href={`?level=${encodeURIComponent(s.id)}`}>{s.id}</a> <span className="level-origin">{s.origin === "private" ? "private, on this machine" : "invented fixture"}</span>
            </li>
          ))}
        </ul>
      )}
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
