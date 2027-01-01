import { useEffect, useRef, useState } from "react";
import type { ModeId } from "../lib/language/modes";
import { CONTROLS_MOST_MS, HERS, PARTS, doneByKeys, doneByTouch, learnt, shows, type ControlPart, type Showing } from "../lib/level/firstControls";
import { elliTakes } from "../world/input";
import { touchState } from "../world/touch";
import { Ui } from "./Words";

// The controls over the first level a new player starts (../lib/level/firstControls.ts): on the keys a
// row of them at the foot of the screen, and on a touch device a few words by the stick and the
// buttons themselves. They take no key and no touch, so play goes on under them. Each fades once the
// player has done it, and the rest stay where they are. While she reads, how to turn a line stands there
// alone, and when she has gone past a book unread, Act glows. The menu keeps them all (`ControlsCard`).

type Input = "keys" | "touch";

interface FirstControlsProps {
  /** Whether Elli can move now, or reads: they fade and wait otherwise, as while the menu is open. */
  active: boolean;
  /** What the player knew when the page opened. */
  known: ReadonlySet<ControlPart>;
  /** Whether a book's page is up, and whether any of its lines turns. */
  page: Showing["page"];
  /** Whether the level has books with lines to turn, as none do where the player reads one language alone. */
  books: boolean;
  /** Whether Act has done something, whether the player has turned a line, and whether she has gone past a book unread. */
  acted: boolean;
  translated: boolean;
  passed: boolean;
  /** Whether Act would do something where she stands. */
  offered: boolean;
  input: Input;
  mode: ModeId;
  /** The player has learnt these, or has been shown them long enough. */
  onLearnt: (parts: readonly ControlPart[]) => void;
}

export function FirstControls({ active, known, page, books, acted, translated, passed, offered, input, mode, onLearnt }: FirstControlsProps) {
  const [done, setDone] = useState(known);
  const [late, setLate] = useState(false);
  const spent = useRef(0);
  const add = (more: readonly ControlPart[]) => setDone((d) => learnt(d, more));
  const plays = active && page === "none";

  useEffect(() => {
    if (acted) add(["act"]);
  }, [acted]);
  useEffect(() => {
    if (translated) add(["translate"]);
  }, [translated]);

  // What is held now, on the keys and on the touch controls, whichever the player uses.
  useEffect(() => {
    if (!plays) return;
    const held = new Set<string>();
    const down = (e: KeyboardEvent) => {
      if (!elliTakes(true, e)) return;
      held.add(e.code);
      add(doneByKeys(held));
    };
    const up = (e: KeyboardEvent) => held.delete(e.code);
    const blur = () => held.clear();
    const touched = () => add(doneByTouch(touchState.stick, touchState.jump));
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    window.addEventListener("pointerdown", touched);
    window.addEventListener("pointermove", touched);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      window.removeEventListener("pointerdown", touched);
      window.removeEventListener("pointermove", touched);
    };
  }, [plays]);

  // They go after a while even if they go unused. Only the time they are there counts.
  useEffect(() => {
    if (!plays) return;
    const since = performance.now();
    const timer = window.setTimeout(() => setLate(true), Math.max(0, CONTROLS_MOST_MS - spent.current));
    return () => {
      window.clearTimeout(timer);
      spent.current += performance.now() - since;
    };
  }, [plays]);

  // Her own are known all together, so that a player who comes back in the middle still finds the rest of the row.
  const hers = late || HERS.every((p) => done.has(p));
  const tell = useRef(onLearnt);
  tell.current = onLearnt;
  useEffect(() => {
    if (hers) tell.current(HERS);
  }, [hers]);
  useEffect(() => {
    if (translated) tell.current(["translate"]);
  }, [translated]);

  const now: Showing = { done, late, page, passed, input };
  return (
    <ul className="first-controls" data-input={input} data-page={page} data-on={active}>
      {PARTS.filter((part) => books || part !== "translate").map((part) => (
        <li key={part} className="first-control" data-part={part} data-done={!shows(part, now)} data-glows={part === "act" && passed && page === "none"}>
          {input === "keys" ? (
            <>
              <Caps part={part} mode={mode} />
              <span>
                <Ui k={LABELS[part]} mode={mode} />
              </span>
            </>
          ) : (
            <span>
              {/* A button that glows asks for a tap, which does nothing until she is back at the book. */}
              <Ui k={part === "act" && passed && !offered ? "@act-touch-passed" : `@${part}-touch`} mode={mode} />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

const LABELS: Readonly<Record<ControlPart, string>> = { move: "@move", run: "@run", jump: "@jump", act: "@interact", translate: "@translate" };

/** Four keys as they lie on the keyboard: one over three. */
function Four({ keys }: { keys: readonly [string, string, string, string] }) {
  return (
    <span className="keys-four">
      {keys.map((k) => (
        <kbd key={k}>{k}</kbd>
      ))}
    </span>
  );
}

/** The pointer, drawn as it is over a line. */
function Pointer() {
  return (
    <svg className="key-pointer" viewBox="0 0 16 22" width="16" height="22" aria-hidden="true">
      <path d="M2 1.5v15.2l3.6-3.4 2.4 6.2 2.7-1.1-2.4-6h5z" />
    </svg>
  );
}

/** A part's keys, drawn as they lie. */
function Caps({ part, mode }: { part: ControlPart; mode: ModeId }) {
  return (
    <span className="keys">
      {part === "move" && (
        <>
          <Four keys={["W", "A", "S", "D"]} />
          <small>
            <Ui k="key.or" mode={mode} />
          </small>
          <Four keys={["↑", "←", "↓", "→"]} />
        </>
      )}
      {part === "run" && (
        <>
          <small>
            <Ui k="key.hold" mode={mode} />
          </small>
          <kbd>Shift</kbd>
        </>
      )}
      {part === "jump" && (
        <kbd className="key-wide">
          <Ui k="key.space" mode={mode} />
        </kbd>
      )}
      {part === "act" && <kbd>E</kbd>}
      {part === "translate" && <Pointer />}
    </span>
  );
}

/** A level's controls for its menu, on the keys or by touch, whichever the player last used, with how to turn a book's line only where lines turn. */
export function ControlsCard({ input, mode, turns }: { input: Input; mode: ModeId; turns: boolean }) {
  return (
    <dl className="menu-keys menu-level-keys" data-input={input}>
      {PARTS.filter((part) => turns || part !== "translate").map((part) => (
        <div key={part}>
          <dt>{input === "touch" ? <Ui k={TOUCHES[part]} mode={mode} /> : part === "translate" ? <Ui k="key.pointer" mode={mode} /> : <Caps part={part} mode={mode} />}</dt>
          <dd>
            <Ui k={`guide.${part === "move" ? "walk" : part}`} mode={mode} />
          </dd>
        </div>
      ))}
      {input === "keys" && (
        <div>
          <dt>
            <kbd>Esc</kbd> <Ui k="key.or" mode={mode} /> <kbd>P</kbd>
          </dt>
          <dd>
            <Ui k="guide.menu" mode={mode} />
          </dd>
        </div>
      )}
    </dl>
  );
}

/** What each part is done with by touch. */
const TOUCHES: Readonly<Record<ControlPart, string>> = { move: "touch.stick", run: "touch.stick-far", jump: "touch.jump", act: "touch.act", translate: "touch.line" };
