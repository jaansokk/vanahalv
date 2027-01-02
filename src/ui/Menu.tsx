import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { isDraft } from "../lib/language/catalogue";
import { MODES, OFFERED, type ModeId } from "../lib/language/modes";
import { QUOTES, type QuotesId } from "../lib/language/quotes";
import { isTyping } from "../lib/controls";
import { KEY_WORDS, controlsGuide, type GuideLine } from "../lib/dev";
import { uiPlain, type Words as WordRuns } from "../lib/language/text";
import { menuItems, moveFocus, type Leave, type MenuItem, type MenuView } from "../lib/menu";
import type { NoteAbout } from "../lib/notes/notes";
import { useNotes } from "../notes";
import { NoteForm } from "./NoteForm";
import { Ui, Words } from "./Words";

interface MenuProps {
  /** The level's title, which stands over the list, or undefined in the walk, which shows its own. */
  title?: WordRuns;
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
  /** How a level shows the telling's words, for the player to change, or undefined in the walk, which has no quotes. */
  quotes?: QuotesId;
  onQuotes?: (quotes: QuotesId) => void;
  /** A level's own controls, for the card of controls in place of the walk's. */
  controls?: ReactNode;
  /** A level's passages so far, for the menu's view of them, or undefined where there are none to have. */
  readings?: ReactNode;
  /** Takes a level back to its last checkpoint, or undefined where there is none to go back to. */
  onCheckpoint?: () => void;
  /** Goes back to the camp from a level played in a dream, which keeps its place, or undefined anywhere else. */
  onCamp?: () => void;
  /** Opens what is recorded of play, to change the answer, or undefined where nothing ever is. */
  onRecords?: () => void;
  /** Where the player is, which goes along with a note left from here, or undefined in the walk, which takes none. */
  noteAbout?: Omit<NoteAbout, "from">;
  /** Opens how the game is installed, or undefined anywhere but in a phone's browser. */
  onApp?: () => void;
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

/** What an item or an option is called. It turns bold under the mouse or the keyboard, and `text` holds the room for that, so that nothing moves. */
function Name({ text, children }: { text: string; children: ReactNode }) {
  return (
    <span className="menu-name" data-text={text}>
      <span>{children}</span>
    </span>
  );
}

interface ChoiceProps<T extends string> {
  /** The setting's name, or null where it is the card's only one and goes by the card's title. */
  title: string | null;
  mode: ModeId;
  options: readonly T[];
  chosen: T;
  /** Whether the card opens on this setting. */
  first?: boolean;
  onChoose: (option: T) => void;
  /** An option's name, with any note under it. */
  children: (option: T) => ReactNode;
}

/** A setting of the card of languages: its options under its name, with a bullet before the one chosen. */
function Choice<T extends string>({ title, mode, options, chosen, first = false, onChoose, children }: ChoiceProps<T>) {
  const id = useId();
  return (
    <div className="menu-choice" role="group" aria-labelledby={title === null ? "menu-title" : id}>
      {title !== null && (
        <h3 id={id}>
          <Ui k={title} mode={mode} />
        </h3>
      )}
      <ul className="menu-languages">
        {options.map((option) => (
          <li key={option}>
            <button type="button" aria-pressed={option === chosen} data-first={(first && option === chosen) || undefined} data-choice={option} onClick={() => onChoose(option)}>
              {children(option)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The menu, over the game, which stands still under it: a short list in the game's own serif, the
 * card of every key, the language settings, a level's passages, the form for a note, and the question
 * before dreaming again. The arrow keys and Tab go round its buttons, and Esc or P goes back a step. It opens on its
 * first button, and comes back to the item that led away from the list.
 */
export function Menu({ title, view, dev, leave, fullscreen, language, onLanguage, quotes, onQuotes, controls, readings, onCheckpoint, onCamp, onRecords, noteAbout, onApp, onView, onResume, onFullscreen, onLeave, restoreFocus }: MenuProps) {
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef<MenuView | null>(null);
  const taker = useNotes();
  const notes = noteAbout ? taker : null;
  const [thanked, setThanked] = useState(false);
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
    // The form for a note takes the focus by itself.
    if (view !== "note") (back ?? box.current?.querySelector<HTMLElement>("[data-first]") ?? box.current?.querySelector<HTMLElement>("button"))?.focus();
    shown.current = view;
  }, [view]);

  // Once a note has gone, its form makes way for the thanks and the way back.
  useEffect(() => {
    if (thanked) box.current?.querySelector<HTMLElement>("[data-first]")?.focus();
  }, [thanked]);

  const onKeyDown = (e: KeyboardEvent) => {
    // Where a note is written, every key but Tab moves in its words.
    if (e.key !== "Tab" && isTyping(e.target)) return;
    const buttons = [...(box.current?.querySelectorAll<HTMLElement>("button:not(:disabled), textarea") ?? [])];
    const next = moveFocus(e.key, buttons.indexOf(document.activeElement as HTMLElement), buttons.length, e.shiftKey);
    if (next === null) return;
    e.preventDefault();
    buttons[next]?.focus();
  };

  const act = (item: MenuItem) => {
    if (item === "resume") onResume();
    else if (item === "note") {
      setThanked(false);
      onView("note");
    } else if (item === "controls" || item === "language" || item === "readings") onView(item);
    else if (item === "fullscreen") onFullscreen();
    else if (item === "checkpoint") onCheckpoint?.();
    else if (item === "camp") onCamp?.();
    else if (item === "records") onRecords?.();
    else if (item === "app") onApp?.();
    else if (leave === "walk" || leave === "level") onView("leave");
    else onLeave();
  };

  // Entirely Seto shows no reading, so there it has nothing to choose.
  const choosesQuotes = quotes !== undefined && onQuotes !== undefined && MODES[language].reading !== null;

  const backButton = (first = false) => (
    <button type="button" data-first={first || undefined} onClick={() => onView("list")}>
      <Ui k="menu.back" mode={language} />
    </button>
  );

  return (
    <div className="menu" role="dialog" aria-modal="true" aria-labelledby="menu-title" lang={MODES[language].tag} ref={box} onKeyDown={onKeyDown}>
      {view === "list" && (
        <nav className="menu-list" aria-labelledby="menu-title">
          {title && (
            <h1>
              <Words words={title} mode={language} />
            </h1>
          )}
          <h2 id="menu-title">
            <Ui k="menu.title" mode={language} />
          </h2>
          <ul>
            {menuItems(leave, fullscreen !== null, { controls: true, readings: readings !== undefined, checkpoint: onCheckpoint !== undefined, camp: onCamp !== undefined, records: onRecords !== undefined, note: notes !== null, app: onApp !== undefined }).map((item) => (
              <li key={item}>
                <button type="button" data-item={item} onClick={() => act(item)}>
                  <Name text={uiPlain(language, label(item, leave, fullscreen))}>
                    <Ui k={label(item, leave, fullscreen)} mode={language} />
                  </Name>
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
          <div className="menu-choices">
            <Choice title={choosesQuotes ? "lang.game" : null} mode={language} options={OFFERED} chosen={language} first onChoose={onLanguage}>
              {(m) => (
                <>
                  <Name text={MODES[m].name}>
                    <span lang={MODES[m].tag}>{MODES[m].name}</span>
                  </Name>
                  {isDraft(m) && (
                    <span className="menu-language-note">
                      <Ui k="lang.draft" mode={language} />
                    </span>
                  )}
                </>
              )}
            </Choice>
            {choosesQuotes && (
              <Choice title="quotes.title" mode={language} options={QUOTES} chosen={quotes} onChoose={onQuotes}>
                {(q) => (
                  <Name text={uiPlain(language, `quotes.${q}`)}>
                    <Ui k={`quotes.${q}`} mode={language} />
                  </Name>
                )}
              </Choice>
            )}
          </div>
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
      {view === "note" && notes && noteAbout && !thanked && (
        <NoteForm notes={notes} about={{ from: "menu", ...noteAbout }} language={language} titleId="menu-title" onSent={() => setThanked(true)} onCancel={() => onView("list")} />
      )}
      {view === "note" && thanked && (
        <section className="menu-card">
          <h2 id="menu-title" role="status">
            <Ui k="note.thanks" mode={language} />
          </h2>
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
