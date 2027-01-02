import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { MODES, type ModeId } from "../lib/language/modes";
import { moveFocus } from "../lib/menu";
import { Ui } from "./Words";

export interface AskFirstProps {
  language: ModeId;
  onLanguage: (mode: ModeId) => void;
  /** Opens the language settings, which lead back here. */
  onSettings: () => void;
  onAnswer: (answer: "yes" | "no") => void;
  /** Closed without an answer, which counts as no for now. */
  onClose: () => void;
  /** Whether it opens on the whole notice, as from the menu. */
  whole?: boolean;
  /** The answer so far, which the notice from the menu tells. */
  answer?: "yes" | "no" | null;
  /** The ID that what is recorded now is stored under, for a player who wants it deleted later. */
  session?: string | null;
}

const KEPT = ["play", "device", "why", "who"] as const;
const NOTICE = ["what", "not", "where", "who", "stop", "notes"] as const;
/** Whom a player writes to about their data. */
const CONTACT = { name: "Jaan Sokk", address: "jaan.sokk@kirmus.ee" } as const;

/**
 * What a player is asked before anything is recorded: in which language, and whether what happens in
 * play may be kept. Its line about the language is in the other one, for whoever can't read the rest.
 * It stands over the page as the menu does. Esc puts it off until the next visit.
 */
export function AskFirst({ language, onLanguage, onSettings, onAnswer, onClose, whole = false, answer = null, session = null }: AskFirstProps) {
  const [reads, setReads] = useState(whole);
  const box = useRef<HTMLDivElement>(null);
  // As the menu does: what had the focus before gets it back.
  const [before] = useState(() => document.activeElement);
  useEffect(
    () => () => {
      if (before instanceof HTMLElement && before !== document.body && before.isConnected) before.focus();
    },
    [before],
  );
  const other: ModeId = language === "et" ? "en" : "et";
  useEffect(() => {
    // The heading, so that a screen reader begins there and Enter answers nothing by accident.
    box.current?.querySelector<HTMLElement>("h2")?.focus();
    if (box.current) box.current.scrollTop = 0;
  }, [reads]);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (reads && !whole) setReads(false);
      else onClose();
      return;
    }
    const buttons = [...(box.current?.querySelectorAll<HTMLElement>("button, a[href]") ?? [])];
    const next = moveFocus(e.key, buttons.indexOf(document.activeElement as HTMLElement), buttons.length, e.shiftKey);
    // Nor does any other key reach the game under it.
    e.stopPropagation();
    if (next === null) return;
    e.preventDefault();
    buttons[next]?.focus();
  };
  const answers = (
    <div className="ask-answers">
      <button type="button" className="ask-yes" onClick={() => onAnswer("yes")}>
        <Ui k="ask.yes" mode={language} />
      </button>
      <button type="button" onClick={() => onAnswer("no")}>
        <Ui k="ask.no" mode={language} />
      </button>
    </div>
  );
  return (
    <div className="menu ask" role="dialog" aria-modal="true" aria-labelledby="ask-title" lang={MODES[language].tag} tabIndex={-1} ref={box} onKeyDown={onKeyDown}>
      <section className="ask-card">
        <h2 id="ask-title" tabIndex={-1}>
          <Ui k={reads ? "ask.notice" : "ask.title"} mode={language} />
        </h2>
        {reads ? (
          <>
            <dl className="ask-notice">
              {NOTICE.map((k) => (
                <div key={k}>
                  <dt>
                    <Ui k={`ask.notice-${k}`} mode={language} />
                  </dt>
                  <dd>
                    <Ui k={`ask.notice-${k}-text`} mode={language} />
                  </dd>
                </div>
              ))}
              <div>
                <dt>
                  <Ui k="ask.notice-contact" mode={language} />
                </dt>
                <dd>
                  <Ui k="ask.notice-contact-text" mode={language} values={{ name: CONTACT.name }} />{" "}
                  <a className="ask-link" href={`mailto:${CONTACT.address}`}>
                    {CONTACT.address}
                  </a>
                  {session && (
                    <p className="ask-id">
                      <Ui k="ask.notice-id" mode={language} /> <code>{session}</code>
                    </p>
                  )}
                </dd>
              </div>
            </dl>
            {whole ? (
              <>
                {answer && (
                  <p>
                    <strong>
                      <Ui k={`ask.said-${answer}`} mode={language} />
                    </strong>
                  </p>
                )}
                {answers}
              </>
            ) : (
              <p className="ask-back">
                <button type="button" className="ask-link" onClick={() => setReads(false)}>
                  <Ui k="menu.back" mode={language} />
                </button>
              </p>
            )}
          </>
        ) : (
          <>
            <p className="ask-language" lang={MODES[other].tag}>
              <button type="button" className="ask-link" onClick={() => onLanguage(other)}>
                <Ui k="ask.switch" mode={other} />
              </button>{" "}
              <Ui k="ask.or" mode={other} />{" "}
              <button type="button" className="ask-link" onClick={onSettings}>
                <Ui k="ask.settings" mode={other} />
              </button>
              <Ui k="ask.needed" mode={other} />
            </p>
            <p>
              <Ui k="ask.then" mode={language} />
            </p>
            <ul>
              {KEPT.map((k) => (
                <li key={k}>
                  <strong>
                    <Ui k={`ask.${k}`} mode={language} />
                  </strong>{" "}
                  <Ui k={`ask.${k}-text`} mode={language} />
                </li>
              ))}
            </ul>
            <p className="ask-either">
              <Ui k="ask.either" mode={language} />{" "}
              <button type="button" className="ask-link" onClick={() => setReads(true)}>
                <Ui k="ask.more" mode={language} />
              </button>
            </p>
            {answers}
          </>
        )}
      </section>
    </div>
  );
}
