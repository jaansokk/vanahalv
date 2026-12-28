import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { isDraft } from "../lib/language/catalogue";
import { MODES, OFFERED, type ModeId } from "../lib/language/modes";
import { KEY_WORDS, controlsGuide, type GuideLine } from "../lib/dev";
import { menuItems, moveFocus, type Leave, type MenuItem, type MenuView } from "../lib/menu";
import { Ui } from "./Words";

interface MenuProps {
  view: MenuView;
  /** Developer mode, from ?dev, whose keys the card of controls lists too. */
  dev: boolean;
  /** The way back to the dream from a scene, or null on the dream and the ending. */
  leave: Leave | null;
  /** Whether the page is in fullscreen, or null where the browser offers none. */
  fullscreen: boolean | null;
  /** The language the interface speaks, which the menu lets the player change. */
  language: ModeId;
  onLanguage: (mode: ModeId) => void;
  /** A level's own controls, for the card of controls in place of the walk's. */
  controls?: ReactNode;
  /** A level's passages so far, for the menu's view of them, or undefined where there are none to have. */
  readings?: ReactNode;
  /** Takes a level back to its last checkpoint, or undefined where there is none to go back to. */
  onCheckpoint?: () => void;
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
export function Keys({ line, mode }: { line: GuideLine; mode: ModeId }) {
  return (
    <>
      {line.hold && (
        <>
          <Ui k="key.hold" mode={mode} />{" "}
        </>
      )}
      {line.keys.map((k, j) => (
        <span key={k}>
          {j > 0 && (
            <>
              {" "}
              <Ui k="key.or" mode={mode} />{" "}
            </>
          )}
          <kbd>{KEY_WORDS[k] ? <Ui k={KEY_WORDS[k]} mode={mode} /> : k}</kbd>
        </span>
      ))}
    </>
  );
}

function label(item: MenuItem, leave: Leave | null, fullscreen: boolean | null): string {
  if (item === "fullscreen") return fullscreen ? "menu.leave-fullscreen" : "menu.fullscreen";
  if (item === "leave") return leave === "walk" ? "menu.dream-again" : leave === "level" ? "menu.start-over" : "menu.back-to-dream";
  return `menu.${item}`;
}

/**
 * The menu, over the game, which stands still under it: a short list in the game's own serif, the
 * card of every key, the choice of language, a level's passages, and the question before dreaming
 * again. The arrow keys and Tab go round its buttons, and Esc or P goes back a step. It opens on its
 * first button, and comes back to the item that led away from the list.
 */
export function Menu({ view, dev, leave, fullscreen, language, onLanguage, controls, readings, onCheckpoint, onView, onResume, onFullscreen, onLeave, restoreFocus }: MenuProps) {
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
    // Back on the list, the focus returns to the item that led away from it; each view is named for its item.
    const back = shown.current && shown.current !== "list" && view === "list" ? box.current?.querySelector<HTMLElement>(`[data-item="${shown.current}"]`) : null;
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
    else if (item === "controls" || item === "language" || item === "readings") onView(item);
    else if (item === "fullscreen") onFullscreen();
    else if (item === "checkpoint") onCheckpoint?.();
    else if (leave === "walk" || leave === "level") onView("leave");
    else onLeave();
  };

  const backButton = (first = false) => (
    <button type="button" data-first={first || undefined} onClick={() => onView("list")}>
      <Ui k="menu.back" mode={language} />
    </button>
  );

  return (
    <div className="menu" role="dialog" aria-modal="true" aria-labelledby="menu-title" lang={MODES[language].tag} ref={box} onKeyDown={onKeyDown}>
      {view === "list" && (
        <nav className="menu-list" aria-labelledby="menu-title">
          <h2 id="menu-title">
            <Ui k="menu.title" mode={language} />
          </h2>
          <ul>
            {menuItems(leave, fullscreen !== null, { controls: true, readings: readings !== undefined, checkpoint: onCheckpoint !== undefined }).map((item) => (
              <li key={item}>
                <button type="button" data-item={item} onClick={() => act(item)}>
                  <Ui k={label(item, leave, fullscreen)} mode={language} />
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {view === "controls" && (
        <section className="menu-card">
          <h2 id="menu-title">
            <Ui k="menu.controls" mode={language} />
          </h2>
          {controls ?? (
            <dl className="menu-keys">
              {controlsGuide(dev).map((line) => (
                <div key={line.id}>
                  <dt>
                    <Keys line={line} mode={language} />
                  </dt>
                  <dd>
                    <Ui k={`guide.${line.id}`} mode={language} />
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <div className="menu-actions">{backButton()}</div>
        </section>
      )}
      {view === "language" && (
        <section className="menu-card">
          <h2 id="menu-title">
            <Ui k="menu.language" mode={language} />
          </h2>
          <ul className="menu-languages">
            {OFFERED.map((m) => (
              <li key={m}>
                <button type="button" aria-pressed={m === language} data-first={m === language || undefined} data-mode={m} onClick={() => onLanguage(m)}>
                  <span lang={MODES[m].tag}>{MODES[m].name}</span>
                  {isDraft(m) && (
                    <span className="menu-language-note">
                      <Ui k="lang.draft" mode={language} />
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <div className="menu-actions">{backButton()}</div>
        </section>
      )}
      {view === "readings" && (
        <section className="menu-card menu-readings">
          <h2 id="menu-title">
            <Ui k="menu.readings" mode={language} />
          </h2>
          {readings}
          <div className="menu-actions">{backButton(true)}</div>
        </section>
      )}
      {view === "leave" && (
        <section className="menu-card" aria-describedby="menu-leave-note">
          <h2 id="menu-title">
            <Ui k={leave === "level" ? "menu.start-over-question" : "menu.leave-question"} mode={language} />
          </h2>
          <p id="menu-leave-note" className="menu-note">
            <Ui k={leave === "level" ? "menu.start-over-note" : "menu.leave-note"} mode={language} />
          </p>
          <div className="menu-actions">
            <button type="button" className="menu-primary" onClick={onLeave}>
              <Ui k={leave === "level" ? "menu.start-over" : "menu.dream-again"} mode={language} />
            </button>
            {backButton(true)}
          </div>
        </section>
      )}
    </div>
  );
}
