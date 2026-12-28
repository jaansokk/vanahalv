import { useEffect, useRef, useState } from "react";
import type { ModeId } from "../lib/language/modes";
import { CONTROLS_MOST_MS, PARTS, doneByKeys, doneByTouch, learnt, type ControlPart } from "../lib/level/firstControls";
import { elliTakes } from "../world/input";
import { touchState } from "../world/touch";
import { Ui } from "./Words";

// The controls over the first level a new player starts (../lib/level/firstControls.ts): on the keys a
// row of them at the foot of the screen, and on a touch device a few words by the stick and the
// buttons themselves. They take no key and no touch, so play goes on under them. Each fades once the
// player has done it, and the rest stay where they are. The menu keeps them all (`ControlsCard`).

type Input = "keys" | "touch";

/** How long the last of them takes to fade, in ms (../styles.css, .first-control). */
const FADES = 1600;

interface FirstControlsProps {
  /** Whether Elli can move now: they fade and wait meanwhile, as while she reads or the menu is open. */
  active: boolean;
  /** Whether Act has done something. */
  acted: boolean;
  input: Input;
  mode: ModeId;
  /** They have all been done, or have had their time. */
  onDone: () => void;
}

export function FirstControls({ active, acted, input, mode, onDone }: FirstControlsProps) {
  const [done, setDone] = useState<ReadonlySet<ControlPart>>(new Set());
  const [late, setLate] = useState(false);
  const spent = useRef(0);
  const add = (more: readonly ControlPart[]) => setDone((d) => learnt(d, more));

  useEffect(() => {
    if (acted) add(["act"]);
  }, [acted]);

  // What is held now, on the keys and on the touch controls, whichever the player uses.
  useEffect(() => {
    if (!active) return;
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
  }, [active]);

  // They go after a while even if they go unused. Only the time they are there counts.
  useEffect(() => {
    if (!active) return;
    const since = performance.now();
    const timer = window.setTimeout(() => setLate(true), Math.max(0, CONTROLS_MOST_MS - spent.current));
    return () => {
      window.clearTimeout(timer);
      spent.current += performance.now() - since;
    };
  }, [active]);

  const over = late || done.size === PARTS.length;
  const finish = useRef(onDone);
  finish.current = onDone;
  useEffect(() => {
    if (!over) return;
    const timer = window.setTimeout(() => finish.current(), FADES);
    return () => window.clearTimeout(timer);
  }, [over]);

  return (
    <ul className="first-controls" data-input={input} data-on={active && !late}>
      {PARTS.map((part) => (
        <li key={part} className="first-control" data-part={part} data-done={done.has(part)}>
          {input === "keys" ? (
            <>
              <Caps part={part} mode={mode} />
              <span>
                <Ui k={LABELS[part]} mode={mode} />
              </span>
            </>
          ) : (
            <span>
              <Ui k={`@${part}-touch`} mode={mode} />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

const LABELS: Readonly<Record<ControlPart, string>> = { move: "@move", run: "@run", jump: "@jump", act: "@interact" };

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
    </span>
  );
}

/** A level's controls for its menu, on the keys or by touch, whichever the player last used. */
export function ControlsCard({ input, mode }: { input: Input; mode: ModeId }) {
  return (
    <dl className="menu-keys menu-level-keys" data-input={input}>
      {PARTS.map((part) => (
        <div key={part}>
          <dt>{input === "keys" ? <Caps part={part} mode={mode} /> : <Ui k={TOUCHES[part]} mode={mode} />}</dt>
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
const TOUCHES: Readonly<Record<ControlPart, string>> = { move: "touch.stick", run: "touch.stick-far", jump: "touch.jump", act: "touch.act" };
