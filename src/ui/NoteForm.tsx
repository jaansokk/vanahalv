import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { MODES, type ModeId } from "../lib/language/modes";
import { uiPlain } from "../lib/language/text";
import { MOST, type NoteAbout, type Notes } from "../lib/notes/notes";
import { keepTab } from "./dialog";
import { useOverlay } from "./overlay";
import { Ui } from "./Words";

interface NoteFormProps {
  notes: Notes;
  about: NoteAbout;
  language: ModeId;
  /** The heading's id, by which its dialog is called. */
  titleId: string;
  /** Once the service has the note. */
  onSent: () => void;
  onCancel: () => void;
}

/** Whether the fingers type, on a keyboard that would cover the form as it opens. */
const byTouch = () => window.matchMedia?.("(pointer: coarse)").matches === true;

/**
 * A note to the game's makers: one box for the words, and under it what goes along with them and for how
 * long they are kept. Words that weren't sent stay in the box, also after it has been closed.
 */
export function NoteForm({ notes, about, language, titleId, onSent, onCancel }: NoteFormProps) {
  const [words, setWords] = useState(notes.draft);
  const [state, setState] = useState<"writing" | "sending" | "failed">("writing");
  const keptId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const there = useRef(true);
  useEffect(() => {
    there.current = true;
    (byTouch() ? heading.current : box.current)?.focus();
    return () => {
      there.current = false;
    };
  }, []);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (state === "sending" || words.trim() === "") return;
    setState("sending");
    const sent = await notes.send(about, language);
    if (!there.current) return;
    if (sent) return onSent();
    setState("failed");
    box.current?.focus();
  };
  return (
    <form className="menu-card note-card" onSubmit={(e) => void send(e)}>
      <h2 id={titleId} ref={heading} tabIndex={-1}>
        <Ui k="note.question" mode={language} />
      </h2>
      <p>
        <Ui k="note.few" mode={language} />
      </p>
      <textarea
        ref={box}
        rows={4}
        maxLength={MOST}
        value={words}
        readOnly={state === "sending"}
        aria-label={uiPlain(language, "note.question")}
        aria-describedby={keptId}
        onChange={(e) => {
          notes.draft = e.target.value;
          setWords(e.target.value);
        }}
      />
      <p id={keptId} className="note-kept">
        <Ui k="note.kept" mode={language} />
      </p>
      {/* The live region stays, so that a screen reader hears it. */}
      <p className="note-failed" role="alert">
        {state === "failed" && <Ui k="note.failed" mode={language} />}
      </p>
      <div className="note-ways">
        <button type="button" className="pill" onClick={onCancel}>
          <Ui k="note.cancel" mode={language} />
        </button>
        <button type="submit" className="pill pill-first" disabled={words.trim() === "" || state === "sending"}>
          <Ui k={state === "sending" ? "note.sending" : "note.send"} mode={language} />
        </button>
      </div>
    </form>
  );
}

/** The form over a tale's ending or the whole tale. Esc closes it, and the words stay. */
export function NoteDialog(props: Omit<NoteFormProps, "titleId">) {
  const box = useRef<HTMLDivElement>(null);
  useOverlay(props.onCancel);
  return (
    <div className="menu note" role="dialog" aria-modal="true" aria-labelledby="note-title" lang={MODES[props.language].tag} ref={box} onKeyDown={(e) => keepTab(e, box.current)}>
      <NoteForm {...props} titleId="note-title" />
    </div>
  );
}
