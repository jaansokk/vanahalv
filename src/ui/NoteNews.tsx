import { useEffect, useSyncExternalStore } from "react";
import { MODES, type ModeId } from "../lib/language/modes";
import { useNotes } from "../notes";
import { Ui } from "./Words";

/** How long it stands there, in milliseconds. */
const SHOWS = 8000;
const nothing = () => () => {};

/**
 * Says how a note fared that was still on its way as the player closed its form, over whatever is on the
 * screen by then. A form that is open says it itself (./NoteForm.tsx).
 */
export function NoteNews({ language }: { language: ModeId }) {
  const notes = useNotes();
  const now = () => notes?.news ?? null;
  const news = useSyncExternalStore(notes?.subscribe ?? nothing, now, now);
  useEffect(() => {
    if (!news) return;
    const timer = window.setTimeout(() => notes?.heard(), SHOWS);
    return () => window.clearTimeout(timer);
  }, [news, notes]);
  // The live region is there before it says anything, so that a screen reader hears it.
  return (
    <p className="note-news" role="status" lang={MODES[language].tag}>
      {news && (
        <span>
          <Ui k={news === "sent" ? "note.arrived" : "note.failed"} mode={language} />
        </span>
      )}
    </p>
  );
}
