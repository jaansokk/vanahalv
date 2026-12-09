import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { controlsGuide, type GuideLine } from "../lib/dev";
import { menuItems, moveFocus, type Leave, type MenuItem, type MenuView } from "../lib/menu";

interface MenuProps {
  view: MenuView;
  /** Developer mode, from ?dev, whose keys the card of controls lists too. */
  dev: boolean;
  /** The way back to the dream from a scene, or null on the dream and the ending. */
  leave: Leave | null;
  /** Whether the page is in fullscreen, or null where the browser offers none. */
  fullscreen: boolean | null;
  onView: (view: MenuView) => void;
  onResume: () => void;
  onFullscreen: () => void;
  /** Goes back to the dream: from a walk once the player has said so, or from a clearing with none. */
  onLeave: () => void;
  /**
   * Gives the focus back to what had it once the menu closes, as on the dream or the ending. In a
   * scene the keys go to Elli, so the focus goes to the page.
   */
  restoreFocus: boolean;
}

/** A line's keys, as the card of controls and the hints show them, such as "hold Shift". */
export function Keys({ line }: { line: GuideLine }) {
  return (
    <>
      {line.hold && "hold "}
      {line.keys.map((k, j) => (
        <span key={k}>
          {j > 0 && " or "}
          <kbd>{k}</kbd>
        </span>
      ))}
    </>
  );
}

function label(item: MenuItem, leave: Leave | null, fullscreen: boolean | null): string {
  if (item === "resume") return "Resume";
  if (item === "controls") return "Controls";
  if (item === "fullscreen") return fullscreen ? "Leave fullscreen" : "Fullscreen";
  return leave === "walk" ? "Dream again" : "Back to the dream";
}

/**
 * The menu, over the game, which stands still under it: a short list in the game's own serif, the
 * card of every key, and the question before dreaming again. The arrow keys and Tab go round its
 * buttons, and Esc or P goes back a step. It opens on its first button, and comes back to the item
 * that led away from the list.
 */
export function Menu({ view, dev, leave, fullscreen, onView, onResume, onFullscreen, onLeave, restoreFocus }: MenuProps) {
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef<MenuView | null>(null);
  // Read while rendering, before the page under the menu turns inert and lets go of its focus.
  const [before] = useState(() => document.activeElement);
  const restore = useRef(restoreFocus);
  useLayoutEffect(() => {
    restore.current = restoreFocus;
  });

  useEffect(
    () => () => {
      if (!restore.current || !(before instanceof HTMLElement) || before === document.body || !before.isConnected) return;
      if (!before.closest(".menu-button")) before.focus();
    },
    [before],
  );

  useEffect(() => {
    const back = shown.current && shown.current !== "list" && view === "list" ? box.current?.querySelector<HTMLElement>(`[data-item="${shown.current === "controls" ? "controls" : "leave"}"]`) : null;
    (back ?? box.current?.querySelector<HTMLElement>("[data-first]") ?? box.current?.querySelector<HTMLElement>("button"))?.focus();
    shown.current = view;
  }, [view]);

  const onKeyDown = (e: KeyboardEvent) => {
    const buttons = [...(box.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
    const next = moveFocus(e.key, buttons.indexOf(document.activeElement as HTMLButtonElement), buttons.length, e.shiftKey);
    if (next === null) return;
    e.preventDefault();
    buttons[next]?.focus();
  };

  const act = (item: MenuItem) => {
    if (item === "resume") onResume();
    else if (item === "controls") onView("controls");
    else if (item === "fullscreen") onFullscreen();
    else if (leave === "walk") onView("leave");
    else onLeave();
  };

  return (
    <div className="menu" role="dialog" aria-modal="true" aria-labelledby="menu-title" ref={box} onKeyDown={onKeyDown}>
      {view === "list" && (
        <nav className="menu-list" aria-labelledby="menu-title">
          <h2 id="menu-title">Paused</h2>
          <ul>
            {menuItems(leave, fullscreen !== null).map((item) => (
              <li key={item}>
                <button type="button" data-item={item} onClick={() => act(item)}>
                  {label(item, leave, fullscreen)}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {view === "controls" && (
        <section className="menu-card">
          <h2 id="menu-title">Controls</h2>
          <dl className="menu-keys">
            {controlsGuide(dev).map((line) => (
              <div key={line.id}>
                <dt>
                  <Keys line={line} />
                </dt>
                <dd>{line.action}</dd>
              </div>
            ))}
          </dl>
          <div className="menu-actions">
            <button type="button" onClick={() => onView("list")}>
              Back
            </button>
          </div>
        </section>
      )}
      {view === "leave" && (
        <section className="menu-card" aria-describedby="menu-leave-note">
          <h2 id="menu-title">Dream again?</h2>
          <p id="menu-leave-note" className="menu-note">
            This walk ends here, and a new dream begins by the fire.
          </p>
          <div className="menu-actions">
            <button type="button" className="menu-primary" onClick={onLeave}>
              Dream again
            </button>
            <button type="button" data-first onClick={() => onView("list")}>
              Back
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
